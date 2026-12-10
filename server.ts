import 'dotenv/config';
import express, { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import {
  setupMultiplayerWebSockets,
  handleMultiplayerRestRoutes,
} from './src/server/multiplayerEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '10mb' }));
app.use((_req, res, next) => {
  res.setHeader('Permissions-Policy', 'microphone=*');
  next();
});

// Strictly restrict to fully on-boardable standard Gemini models (no paid-only models).
type OnboardableModel = 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen';
type NarratorVoice = 'Charon' | 'Kore' | 'Fenrir' | 'Puck' | 'Zephyr';

const ALLOWED_VOICES: NarratorVoice[] = ['Charon', 'Kore', 'Fenrir', 'Puck', 'Zephyr'];

function resolveOnboardableModel(requested: unknown): OnboardableModel {
  if (requested === 'gemini-4-hydrogen') return 'gemini-4-hydrogen';
  return 'gemini-3.1-flash-lite';
}

function resolveNarratorVoice(requested: unknown): NarratorVoice {
  if (typeof requested === 'string' && ALLOWED_VOICES.includes(requested as NarratorVoice)) {
    return requested as NarratorVoice;
  }
  return 'Charon';
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please verify your key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// speechMetadata, speechConfig, and gemini-3.5-transcribe require v1beta (SDK 3.0+ defaults to v1).
let cachedBetaAi: GoogleGenAI | null =
  process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    ? new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      })
    : null;

function getBetaClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please verify your key in Settings > Secrets.'
    );
  }
  if (!cachedBetaAi) {
    cachedBetaAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedBetaAi;
}

function safeParseJson(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('The vault weaver returned silence.');
  }
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        // Fall through to unified in-world error
      }
    }
    throw new Error('The vault weaver returned unreadable ciphers.');
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface ParsedApiError {
  status: number;
  message: string;
  isTransient: boolean;
}

function parseGeminiError(error: unknown): ParsedApiError {
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const statusProp =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : 0;

  if (
    statusProp === 401 ||
    statusProp === 403 ||
    rawMessage.includes('GEMINI_API_KEY') ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 401,
      isTransient: false,
      message:
        'The vault uplink lacks a valid authorization key. Verify your Gemini API key in Settings > Secrets before entering the dungeon.',
    };
  }

  if (
    statusProp === 429 ||
    rawMessage.includes('"code":429') ||
    rawMessage.includes('RESOURCE_EXHAUSTED') ||
    rawMessage.toLowerCase().includes('exceeded your current quota')
  ) {
    return {
      status: 429,
      isTransient: true,
      message:
        'The vault weaver has exhausted its current transmission quota. Pause briefly or switch weaver cores inside in-game Settings.',
    };
  }

  if (
    statusProp === 503 ||
    statusProp === 500 ||
    statusProp === 502 ||
    statusProp === 504 ||
    rawMessage.includes('UNAVAILABLE') ||
    rawMessage.toLowerCase().includes('high demand') ||
    rawMessage.toLowerCase().includes('overloaded')
  ) {
    return {
      status: 503,
      isTransient: true,
      message:
        'The vault relay is momentarily congested. Wait a heartbeat and issue your command again.',
    };
  }

  if (statusProp === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 404,
      isTransient: false,
      message:
        'That weaver core is unreachable right now. Switch cores in the in-game Settings console.',
    };
  }

  if (
    rawMessage.includes('unreadable ciphers') ||
    rawMessage.includes('returned silence') ||
    rawMessage.includes('Unexpected token') ||
    rawMessage.includes('JSON')
  ) {
    return {
      status: 502,
      isTransient: true,
      message: 'Static distorted the vault weaver’s cipher. Speak your directive again.',
    };
  }

  return {
    status: statusProp >= 400 && statusProp < 600 ? statusProp : 500,
    isTransient: false,
    message: 'Static disrupts the vault chronicle. Try issuing the directive again.',
  };
}

async function runWithRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 2,
  baseDelayMs = 800
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const parsed = parseGeminiError(err);
      if (!parsed.isTransient || attempt === maxRetries) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 250);
      await sleep(baseDelayMs * Math.pow(2, attempt) + jitter);
    }
  }
  throw lastError;
}

async function generateOnboardableJson(
  ai: GoogleGenAI,
  preferredModel: OnboardableModel,
  prompt: string,
  schema: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const secondaryModel: OnboardableModel =
    preferredModel === 'gemini-3.1-flash-lite'
      ? 'gemini-4-hydrogen'
      : 'gemini-3.1-flash-lite';

  const invoke = (model: OnboardableModel) => {
    if (model === 'gemini-4-hydrogen') {
      return ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: schema,
        },
      });
    }
    return ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    });
  };

  const invokeAndParse = async (model: OnboardableModel) => {
    const response = await invoke(model);
    return safeParseJson(response.text ?? '');
  };

  try {
    return await runWithRetry(() => invokeAndParse(preferredModel), 2, 700);
  } catch (err) {
    const info = parseGeminiError(err);
    if (!info.isTransient) throw err;

    return await runWithRetry(() => invokeAndParse(secondaryModel), 1, 900);
  }
}

const PAYOFF_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    hpDelta: { type: Type.INTEGER },
    resolveDelta: { type: Type.INTEGER },
    leverageDelta: { type: Type.INTEGER },
    summary: { type: Type.STRING },
  },
  required: ['hpDelta', 'resolveDelta', 'leverageDelta', 'summary'],
};

const FLOOR_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    floorSubtitle: { type: Type.STRING },
    overarchingGoal: { type: Type.STRING },
    entryNarrative: { type: Type.STRING },
    quests: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          objective: { type: Type.STRING },
          challengePrompt: { type: Type.STRING },
          actionLabel: { type: Type.STRING },
          completionNarrative: { type: Type.STRING },
          leverageReward: { type: Type.INTEGER },
        },
        required: [
          'title',
          'objective',
          'challengePrompt',
          'actionLabel',
          'completionNarrative',
          'leverageReward',
        ],
      },
    },
    adventures: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          premise: { type: Type.STRING },
          rewardRelic: { type: Type.STRING },
          bossVulnerabilityNote: { type: Type.STRING },
          choices: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
                riskNote: { type: Type.STRING },
                approach: { type: Type.STRING },
              },
              required: ['id', 'label', 'riskNote', 'approach'],
            },
          },
        },
        required: ['title', 'premise', 'rewardRelic', 'bossVulnerabilityNote', 'choices'],
      },
    },
    dilemmas: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          gameTheoryType: { type: Type.STRING },
          opponentName: { type: Type.STRING },
          opponentStrategy: { type: Type.STRING },
          scenarioText: { type: Type.STRING },
          cooperateLabel: { type: Type.STRING },
          defectLabel: { type: Type.STRING },
          coopCoop: PAYOFF_SCHEMA,
          coopDefect: PAYOFF_SCHEMA,
          defectCoop: PAYOFF_SCHEMA,
          defectDefect: PAYOFF_SCHEMA,
        },
        required: [
          'title',
          'gameTheoryType',
          'opponentName',
          'opponentStrategy',
          'scenarioText',
          'cooperateLabel',
          'defectLabel',
          'coopCoop',
          'coopDefect',
          'defectCoop',
          'defectDefect',
        ],
      },
    },
    boss: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        title: { type: Type.STRING },
        strategyArchetype: { type: Type.STRING },
        maxHp: { type: Type.INTEGER },
        attackPower: { type: Type.INTEGER },
        weaknessHint: { type: Type.STRING },
        openingDialogue: { type: Type.STRING },
        defeatText: { type: Type.STRING },
      },
      required: [
        'name',
        'title',
        'strategyArchetype',
        'maxHp',
        'attackPower',
        'weaknessHint',
        'openingDialogue',
        'defeatText',
      ],
    },
  },
  required: [
    'floorSubtitle',
    'overarchingGoal',
    'entryNarrative',
    'quests',
    'adventures',
    'dilemmas',
    'boss',
  ],
};

const HARD_MAP_SLOTS: Record<
  1 | 2 | 3,
  {
    floorName: string;
    questRooms: [string, string, string];
    adventureRooms: [string, string];
  }
> = {
  1: {
    floorName: 'The Vale of Summoning & The Thorn Root',
    questRooms: ['L1-0-0', 'L1-0-4', 'L1-2-4'],
    adventureRooms: ['L1-2-0', 'L1-2-3'],
  },
  2: {
    floorName: 'The Encampment of Riven Chains',
    questRooms: ['L2-0-0', 'L2-2-1', 'L2-0-4'],
    adventureRooms: ['L2-2-0', 'L2-2-3'],
  },
  3: {
    floorName: 'The Solitude of the Unmaking & The Freestanding Door',
    questRooms: ['L3-0-1', 'L3-2-1', 'L3-0-4'],
    adventureRooms: ['L3-2-0', 'L3-2-3'],
  },
};

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

function getFallbackCampaign(floorNum: number) {
  const slotMeta = HARD_MAP_SLOTS[(floorNum === 2 ? 2 : floorNum === 3 ? 3 : 1) as 1 | 2 | 3];
  if (floorNum === 3) {
    return {
      level: 3,
      floorSubtitle: slotMeta.floorName,
      overarchingGoal: 'You must speak the Language of Creation backward, dismantle the load-bearing Names of Power from the Man’s spine, and open the Freestanding Door.',
      entryNarrative: 'You stand upon the cracked salt earth of the Forbidden Solitudes where the Man wept in secret, believing himself monstrous.',
      quests: [
        {
          id: 'L3-Q1',
          slotIndex: 0,
          title: 'Comfort the Secret Weeping',
          objective: 'Sit by the circular depression in the limestone and offer recognition.',
          roomId: slotMeta.questRooms[0],
          challengePrompt: 'The salt stones hum with the memory of bitter tears.',
          actionLabel: 'Offer Compassion',
          completionNarrative: 'The salt softens into velvet moss as a tear of recognition is accepted.',
          grantsKey: true,
          unlocksAdventureId: 'L3-A1',
          leverageReward: 5,
        },
        {
          id: 'L3-Q2',
          slotIndex: 1,
          title: 'Dismantle the Spine-Names',
          objective: 'Speak the Language of Creation backward to lift the structural load.',
          roomId: slotMeta.questRooms[1],
          challengePrompt: 'The syllables of power vibrate along the stone altar.',
          actionLabel: 'Recite Backward',
          completionNarrative: 'An inert syllable lifts free from the spine like a breath of wind.',
          grantsKey: true,
          unlocksAdventureId: '',
          leverageReward: 6,
        },
        {
          id: 'L3-Q3',
          slotIndex: 2,
          title: 'The Anchor of Discorporation',
          objective: 'Witness the Man’s flesh dissolve into luminous coherence.',
          roomId: slotMeta.questRooms[2],
          challengePrompt: 'The Dais of Coherence glows with warm pearlescent light.',
          actionLabel: 'Release Into Light',
          completionNarrative: 'The cage of bone dissolves into unbound presence.',
          grantsKey: true,
          unlocksAdventureId: 'L3-A2',
          leverageReward: 7,
        },
      ],
      adventures: [
        {
          id: 'L3-A1',
          slotIndex: 0,
          unlockedByQuestId: 'L3-Q1',
          title: 'The Altar of the First Word',
          roomId: slotMeta.adventureRooms[0],
          premise: 'A monolithic pillar vibrating with the low primordial drone of the Seer’s birth-cry.',
          choices: [
            { id: 'c1', label: 'Embrace the Seer’s memory', riskNote: 'Restores Resolve', approach: 'cooperative' },
            { id: 'c2', label: 'Analyze acoustic resonance', riskNote: 'Taxes energy', approach: 'analytical' },
            { id: 'c3', label: 'Strike the monolith', riskNote: 'Risks backlash', approach: 'aggressive' },
          ],
          rewardRelic: 'Stylus of Petrified Starlight',
          bossVulnerabilityNote: 'Quiets the storm of Names.',
        },
        {
          id: 'L3-A2',
          slotIndex: 1,
          unlockedByQuestId: 'L3-Q3',
          title: 'Sanctuary of the Final Vowel',
          roomId: slotMeta.adventureRooms[1],
          premise: 'A quiet space outside of time holding the final vowel of release.',
          choices: [
            { id: 'c1', label: 'Ring the chime of release', riskNote: 'Deep peace', approach: 'cooperative' },
            { id: 'c2', label: 'Study harmonic frequency', riskNote: 'Taxes Resolve', approach: 'analytical' },
            { id: 'c3', label: 'Shatter the threshold', riskNote: 'Violent shock', approach: 'aggressive' },
          ],
          rewardRelic: 'Chime of Release',
          bossVulnerabilityNote: 'Opens the Freestanding Door.',
        },
      ],
      dilemmas: [
        {
          id: 'L3-D1',
          title: 'The Mirror of Self-Loathing',
          gameTheoryType: "Prisoner's Dilemma",
          opponentName: 'Obsidian Phantom',
          opponentStrategy: 'tit_for_tat',
          scenarioText: 'A terrifying phantom born of the Man’s private despair sneers that all his kindness was weakness.',
          cooperateLabel: 'Choose Forgiveness ("I was never broken")',
          defectLabel: 'Condemn the Vessel',
          matrix: {
            coopCoop: { hpDelta: 6, resolveDelta: 8, leverageDelta: 4, summary: 'Self-forgiveness shatters the shadow.' },
            coopDefect: { hpDelta: -4, resolveDelta: -2, leverageDelta: 2, summary: 'Doubt lingers in the mist.' },
            defectCoop: { hpDelta: -6, resolveDelta: -4, leverageDelta: 6, summary: 'Condemnation wounds both.' },
            defectDefect: { hpDelta: -10, resolveDelta: -6, leverageDelta: 0, summary: 'Mutual guilt locks the door.' },
          },
        },
        {
          id: 'L3-D2',
          title: 'Want’s Stride',
          gameTheoryType: 'Stag Hunt',
          opponentName: 'Want the Seeker',
          opponentStrategy: 'conditional_cooperator',
          scenarioText: 'Want sits upon a salt stone, wondering if hunger can surrender to peace.',
          cooperateLabel: 'Surrender to Abundance',
          defectLabel: 'Clinging to Lack',
          matrix: {
            coopCoop: { hpDelta: 8, resolveDelta: 6, leverageDelta: 5, summary: 'Lack dissolves into whole light.' },
            coopDefect: { hpDelta: -2, resolveDelta: -2, leverageDelta: 1, summary: 'Hesitation leaves a hollow.' },
            defectCoop: { hpDelta: -4, resolveDelta: -3, leverageDelta: 4, summary: 'Hunger persists alone.' },
            defectDefect: { hpDelta: -8, resolveDelta: -6, leverageDelta: 2, summary: 'Both remain in shadow.' },
          },
        },
      ],
      boss: {
        name: 'The Load-Bearing Names of Power',
        title: 'Vortex of Shattered Grammar',
        strategyArchetype: 'Grim Trigger Enforcer',
        maxHp: 85,
        attackPower: 14,
        weaknessHint: 'Total forgiveness and self-acceptance quiet the storm.',
        openingDialogue: 'We are the structural load that held his universe together. Can you unmake us without breaking him?',
        defeatText: 'The black lightning unfurls into soft golden dawn. The Freestanding Door stands open before you.',
      },
    };
  }

  if (floorNum === 2) {
    return {
      level: 2,
      floorSubtitle: slotMeta.floorName,
      overarchingGoal: 'You must gather 2 Testimony Shards from the quests and overcome the Inquest of the High Thrones to open the Level 2 Gateway.',
      entryNarrative: 'You ascend into the vast wind-swept plateau of the Encampment where princes of the Djinn, the Seraph of Witness, and the Legion of Riven Chains sit by warm fires.',
      quests: [
        {
          id: 'L2-Q1',
          slotIndex: 0,
          title: 'The Pavilion of the Djinn Princes',
          objective: 'Share cinnamon tea and unknot the ancient bronze seals.',
          roomId: slotMeta.questRooms[0],
          challengePrompt: 'Silken lapis lazuli tapestries billow around the copper samovar.',
          actionLabel: 'Drink Cinnamon Tea',
          completionNarrative: 'The Djinn Princes lay down their fire-pacts and offer a carnelian signet.',
          grantsKey: true,
          unlocksAdventureId: 'L2-A1',
          leverageReward: 4,
        },
        {
          id: 'L2-Q2',
          slotIndex: 1,
          title: 'The Armory of Beaten Plowshares',
          objective: 'Hammer infernal scythes into pruning hooks and grain sickles.',
          roomId: slotMeta.questRooms[1],
          challengePrompt: 'The heavy stone anvil rings with harmonic peace.',
          actionLabel: 'Forge Plowshares',
          completionNarrative: 'An archangelic lance is beaten into a golden sickle.',
          grantsKey: true,
          unlocksAdventureId: '',
          leverageReward: 5,
        },
        {
          id: 'L2-Q3',
          slotIndex: 2,
          title: 'The Table of the Broken Bread',
          objective: 'Divide loaves of barley bread among fiends and cherubim.',
          roomId: slotMeta.questRooms[2],
          challengePrompt: 'The limestone table hums with quiet fellowship.',
          actionLabel: 'Divide Bread',
          completionNarrative: 'A crumb of the Unfailing Loaf rests in your palm.',
          grantsKey: true,
          unlocksAdventureId: 'L2-A2',
          leverageReward: 5,
        },
      ],
      adventures: [
        {
          id: 'L2-A1',
          slotIndex: 0,
          unlockedByQuestId: 'L2-Q1',
          title: 'The Seraph’s Wheel Sanctuary',
          roomId: slotMeta.adventureRooms[0],
          premise: 'A cavern bathed in blinding golden embers where the Seraph rested its wheels of fire.',
          choices: [
            { id: 'c1', label: 'Behold the Seraph without fear', riskNote: 'Deep calm', approach: 'cooperative' },
            { id: 'c2', label: 'Examine flame geometry', riskNote: 'Taxes Resolve', approach: 'analytical' },
            { id: 'c3', label: 'Draw weapon', riskNote: 'Provokes wrath', approach: 'aggressive' },
          ],
          rewardRelic: 'Luminous Golden Ember',
          bossVulnerabilityNote: 'Melts the Archon’s decree.',
        },
        {
          id: 'L2-A2',
          slotIndex: 1,
          unlockedByQuestId: 'L2-Q3',
          title: 'The Archive of Whispered Vows',
          roomId: slotMeta.adventureRooms[1],
          premise: 'A quiet library of parchment scrolls recording the secret pact of the converted host.',
          choices: [
            { id: 'c1', label: 'Swear the vow of silence', riskNote: 'Honor pact', approach: 'cooperative' },
            { id: 'c2', label: 'Read archived oaths', riskNote: 'Taxes Resolve', approach: 'analytical' },
            { id: 'c3', label: 'Force open chest', riskNote: 'Risks damage', approach: 'aggressive' },
          ],
          rewardRelic: 'Sealed Scroll of Vows',
          bossVulnerabilityNote: 'Invalidates total condemnation.',
        },
      ],
      dilemmas: [
        {
          id: 'L2-D1',
          title: 'The Bridge of the Blistered Angel',
          gameTheoryType: 'Brinkmanship (Chicken)',
          opponentName: 'Plague Angel',
          opponentStrategy: 'conditional_cooperator',
          scenarioText: 'A plague angel with burnt coal wings stands over a chasm, torn between pestilence and peace.',
          cooperateLabel: 'Offer Cleansing Water',
          defectLabel: 'Throw Ash',
          matrix: {
            coopCoop: { hpDelta: 5, resolveDelta: 6, leverageDelta: 3, summary: 'The angel’s wings shed soot and turn silver.' },
            coopDefect: { hpDelta: -5, resolveDelta: -2, leverageDelta: 2, summary: 'Trust is tested by old soot.' },
            defectCoop: { hpDelta: -4, resolveDelta: -3, leverageDelta: 4, summary: 'Ash blinds the crossing.' },
            defectDefect: { hpDelta: -8, resolveDelta: -5, leverageDelta: 0, summary: 'Mutual pestilence fills the gorge.' },
          },
        },
        {
          id: 'L2-D2',
          title: 'The Standoff of the Finality Legion',
          gameTheoryType: 'Ultimatum Split',
          opponentName: 'Angelic Captain',
          opponentStrategy: 'tit_for_tat',
          scenarioText: 'An angelic vanguard stands with drawn blazing swords, trembling as they smell fresh baking rolls.',
          cooperateLabel: 'Share Fresh Baskets of Bread',
          defectLabel: 'Demand Unconditional Surrender',
          matrix: {
            coopCoop: { hpDelta: 6, resolveDelta: 5, leverageDelta: 4, summary: 'Swords are lowered into reaping hooks.' },
            coopDefect: { hpDelta: -6, resolveDelta: -3, leverageDelta: 1, summary: 'Offering rolls to drawn blades leaves you vulnerable.' },
            defectCoop: { hpDelta: -3, resolveDelta: -2, leverageDelta: 5, summary: 'Demanding surrender hardens their resolve.' },
            defectDefect: { hpDelta: -9, resolveDelta: -6, leverageDelta: 0, summary: 'Blazing battle erupts across the boundary.' },
          },
        },
      ],
      boss: {
        name: 'Archon of the High Inquest',
        title: 'Bearer of Total Condemnation',
        strategyArchetype: 'Grim Trigger Enforcer',
        maxHp: 65,
        attackPower: 11,
        weaknessHint: 'The Luminous Golden Ember dissolves sapphire decrees.',
        openingDialogue: 'The divine ledger demands total condemnation. Yield your mercy and submit!',
        defeatText: 'The blue flames part into open road. The Archon bows its head in unexpected recognition.',
      },
    };
  }

  return {
    level: 1,
    floorSubtitle: slotMeta.floorName,
    overarchingGoal: 'You must gather 2 Testimony Shards from the quests and overcome the Breach of Malcor to open the Level 1 Gateway.',
    entryNarrative: 'Scorched salt and broken charcoal mark the ruins where Malcor sought to bind Bellalial, yet green vines sprouted upon the demon lord’s brow as the Man smiled and offered bread.',
    quests: [
      {
        id: 'L1-Q1',
        slotIndex: 0,
        title: 'Altar of the Riven Pentacle',
        objective: 'Inspect Malcor’s broken summoning circle and offer spring water.',
        roomId: slotMeta.questRooms[0],
        challengePrompt: 'Cracked charcoal wards and unsealed bronze braziers smoke faintly.',
        actionLabel: 'Soothe the Circle',
        completionNarrative: 'The charred stones sprout wild thyme and mint as a Key Shard appears.',
        grantsKey: true,
        unlocksAdventureId: 'L1-A1',
        leverageReward: 4,
      },
      {
        id: 'L1-Q2',
        slotIndex: 1,
        title: 'The Tea Pavilion of Bellalial',
        objective: 'Sit upon a stump and share hot tea from a cracked bowl.',
        roomId: slotMeta.questRooms[1],
        challengePrompt: 'Bellalial’s massive demonic shoulders bow as water boils over river stones.',
        actionLabel: 'Pour Warm Tea',
        completionNarrative: 'The war gauntlet lets go of its wrath, leaving a pristine Key Shard.',
        grantsKey: true,
        unlocksAdventureId: '',
        leverageReward: 4,
      },
      {
        id: 'L1-Q3',
        slotIndex: 2,
        title: 'Vault of the Uncounted Blades',
        objective: 'Transform stacks of black iron broadswords into pillars of silence.',
        roomId: slotMeta.questRooms[2],
        challengePrompt: 'Towers of interlocking blades hum with silenced desire.',
        actionLabel: 'Lay Down Blades',
        completionNarrative: 'The iron wicker parts to reveal the final Level 1 Shard.',
        grantsKey: true,
        unlocksAdventureId: 'L1-A2',
        leverageReward: 5,
      },
    ],
    adventures: [
      {
        id: 'L1-A1',
        slotIndex: 0,
        unlockedByQuestId: 'L1-Q1',
        title: 'The Seer’s Birth-Cry Crypt',
        roomId: slotMeta.adventureRooms[0],
        premise: 'A secluded rock sanctuary where the Seer gave birth as Malcor forced the Names into her throat.',
        choices: [
          { id: 'c1', label: 'Sing lullaby of peace', riskNote: 'Restores Resolve', approach: 'cooperative' },
          { id: 'c2', label: 'Trace Seer-spun thread', riskNote: 'Taxes Resolve', approach: 'analytical' },
          { id: 'c3', label: 'Force entry', riskNote: 'Risks minor scratch', approach: 'aggressive' },
        ],
        rewardRelic: 'Seer-Spun Silver Thread',
        bossVulnerabilityNote: 'Disrupts Malcor’s summoning construct.',
      },
      {
        id: 'L1-A2',
        slotIndex: 1,
        unlockedByQuestId: 'L1-Q3',
        title: 'The Brood-Hollow of Want',
        roomId: slotMeta.adventureRooms[1],
        premise: 'A tiny alcove in tree roots where Want hid in terror before the Man offered crumbs.',
        choices: [
          { id: 'c1', label: 'Leave sweet bread crumbs', riskNote: 'Kindness', approach: 'cooperative' },
          { id: 'c2', label: 'Map root resonance', riskNote: 'Taxes Resolve', approach: 'analytical' },
          { id: 'c3', label: 'Search hollow', riskNote: 'Ruffling leaves', approach: 'aggressive' },
        ],
        rewardRelic: 'Thimble of Elderberries',
        bossVulnerabilityNote: 'Shatters the Sorcerer’s morningstar guard.',
      },
    ],
    dilemmas: [
      {
        id: 'L1-D1',
        title: 'The Threshold of First Recognition',
        gameTheoryType: "Prisoner's Dilemma",
        opponentName: 'Demon Sentinel',
        opponentStrategy: 'tit_for_tat',
        scenarioText: 'A minor demon stands trembling at the crossroads, unsure whether to draw its rusted blade or accept a shared crust of bread.',
        cooperateLabel: 'Share Barley Bread',
        defectLabel: 'Draw Weapon First',
        matrix: {
          coopCoop: { hpDelta: 5, resolveDelta: 4, leverageDelta: 3, summary: 'The demon sits down and eats in peace.' },
          coopDefect: { hpDelta: -4, resolveDelta: -2, leverageDelta: 1, summary: 'Offering bread leaves you momentarily open.' },
          defectCoop: { hpDelta: -3, resolveDelta: -2, leverageDelta: 4, summary: 'Striking first startles the sentinel.' },
          defectDefect: { hpDelta: -7, resolveDelta: -4, leverageDelta: 0, summary: 'Both exchange harsh blows.' },
        },
      },
      {
        id: 'L1-D2',
        title: 'Malcor’s Trapped Courier',
        gameTheoryType: 'Stag Hunt',
        opponentName: 'Terrified Familiar',
        opponentStrategy: 'always_defect',
        scenarioText: 'A familiar is tangled in briars, holding an urgent curse-scroll and clutching a poisoned dagger.',
        cooperateLabel: 'Cut Away Briars Gently',
        defectLabel: 'Disarm and Bound',
        matrix: {
          coopCoop: { hpDelta: 4, resolveDelta: 5, leverageDelta: 3, summary: 'The familiar drops the dagger and flees in gratitude.' },
          coopDefect: { hpDelta: -5, resolveDelta: -2, leverageDelta: 1, summary: 'The poisoned dagger grazes your sleeve.' },
          defectCoop: { hpDelta: -2, resolveDelta: -2, leverageDelta: 4, summary: 'Binding the familiar secures the scroll.' },
          defectDefect: { hpDelta: -6, resolveDelta: -4, leverageDelta: 2, summary: 'Struggle leaves both scratched.' },
        },
      },
    ],
    boss: {
      name: 'Malcor the Sorcerer',
      title: 'Architect of Vengeance',
      strategyArchetype: 'Grim Trigger Enforcer',
      maxHp: 50,
      attackPower: 9,
      weaknessHint: 'The Seer-Spun Silver Thread disrupts his vengeful summoning.',
      openingDialogue: 'You dare approach the summoning circle? My sacrifice must be devoured!',
      defeatText: 'The chained morningstar shatters into dust. The path to the Encampment opens wide.',
    },
  };
}

app.post('/api/phenom/generate-floor', async (req: Request, res: Response) => {
  try {
    const {
      level = 1,
      playerClass = 'want',
      runSeed = 'default',
      complianceScore = 0,
      priorRelics = [],
      backstory = '',
      twistRevealed = false,
      modelPreference = 'gemini-3.1-flash-lite',
    } = req.body ?? {};

    const floorNum = level === 2 ? 2 : level === 3 ? 3 : 1;
    const slotMeta = HARD_MAP_SLOTS[floorNum];
    const chosenModel = resolveOnboardableModel(modelPreference);
    const ai = getGeminiClient();

    const twistDirective =
      floorNum === 3 || twistRevealed
        ? [
            `CRITICAL NARRATIVE TWIST (THE FORBIDDEN SOLITUDES & THE UNMAKING — ACTIVE NOW):`,
            `The players uncover the heartbreaking secret of the Man Who Loved All Things: The mortal who loved creation, loved demons, loved God, loved the Devil, could not love himself. In secret, alone in the cracked salt earth, he tore his flesh, wept in unbearable self-loathing, whispering to the stones that he was clumsy, monstrous, and unlovable.`,
            `Born to a Seer forced by the dark sorcerer Malcor to speak the Names of Power, the structural Names were loaded directly into his spine as reality itself.`,
            `The true quest of Level 3 is NOT destruction—it is to speak the Language of Creation backward, dismantle the load-bearing Names of Power from his spine, comfort his secret wept solitudes, and help him forgive himself ("I was never monstrous. I was never broken") so he dissolves into luminous coherence and steps through the freestanding unkeyed Door into the Mirror Kingdom.`,
            `Weave this profound confession, self-forgiveness, and the Language of Creation directly into Level 3's entryNarrative, overarchingGoal, quests, adventures, dilemmas, and the Floor 3 Boss (The Load-Bearing Names of Power).`,
          ].join('\n')
        : floorNum === 2
          ? `ATMOSPHERE (THE ENCAMPMENT): Here gathered the converted host—Princes of the Djinn who put down fire-pacts for cold spring water, the Seraph of Thundering Witness resting its wheels of eyes and fire, the plague angel of blistered night, and the Legion of Riven Chains. All came to destroy the Man, yet stayed to share roasted barley and mint tea.`
          : `ATMOSPHERE (THE VALE OF SUMMONING): Malcor the sorcerer summoned demon lord Bellalial to consume the Man, yet Bellalial halted before him, his fury melting into wild green vine-crowns as the Man smiled and said: "Oh! Hello! Don't hurt me, silly."`;

    const prompt = [
      `You are Want, smallest among the brood of demon lord Bellalial, narrator of "The Testament of Want, Servant of Bellalial".`,
      `You speak with trembling poetic reverence, biblical dignity, and tender intimacy ("I, Want, remember...", "You step upon the salt earth..."). Never mention software, AI, or prompts.`,
      `Generate a fresh, completely unique campaign for Floor ${floorNum} (${slotMeta.floorName}) for Run Seed "${String(runSeed)}".`,
      `Seeker Archetype: ${String(playerClass)}.`,
      backstory ? `Seeker Drive & Calling: ${String(backstory)}` : '',
      `Resonance Balance: ${Number(complianceScore) || 0}.`,
      Array.isArray(priorRelics) && priorRelics.length > 0
        ? `Relics Carried: ${priorRelics.join(', ')}.`
        : '',
      twistDirective,
      ``,
      `Requirements:`,
      `1. overarchingGoal: Poetic second-person objective explaining you must gather 2 Testimony Shards from the quests and overcome the Floor Trial to open the Level ${floorNum} Gateway.`,
      `2. quests: Exactly 3 distinct quests rooted in the story (tea, bread, names, recognition). Keep actionLabel concise (2-4 words).`,
      `3. adventures: Exactly 2 unlockable side adventures tied to Quest 1 and Quest 3 respectively. Each with 3 choices ('cooperative', 'analytical', 'aggressive') and a unique rewardRelic plus bossVulnerabilityNote.`,
      `4. dilemmas: Exactly 2 Game Theory 2x2 matrix encounters ("Prisoner's Dilemma", "Stag Hunt", "Brinkmanship (Chicken)", "Ultimatum Split", "Precommitment Trap") testing Recognition vs. Wrath, Forgiveness vs. Condemnation. Payoffs: hpDelta (-14 to +8), resolveDelta (-8 to +8), leverageDelta (-4 to +10).`,
      `5. boss: 1 Floor Trial guarding the Gateway (Level 1: Malcor the Sorcerer / The Chained Scourge; Level 2: Archon of the High Inquest; Level 3: The Load-Bearing Names of Power) with maxHp between ${35 + floorNum * 15} and ${48 + floorNum * 18}, attackPower between ${6 + floorNum * 2} and ${9 + floorNum * 2}.`,
    ]
      .filter(Boolean)
      .join('\n');

    const raw = await generateOnboardableJson(ai, chosenModel, prompt, FLOOR_SCHEMA);

    const rawQuests = Array.isArray(raw.quests) ? raw.quests : [];
    const rawAdventures = Array.isArray(raw.adventures) ? raw.adventures : [];
    const rawDilemmas = Array.isArray(raw.dilemmas) ? raw.dilemmas : [];

    const quests = [0, 1, 2].map((idx) => {
      const q = (rawQuests[idx] ?? {}) as Record<string, unknown>;
      const advIndex = idx === 0 ? 0 : idx === 2 ? 1 : -1;
      return {
        id: `L${floorNum}-Q${idx + 1}`,
        slotIndex: idx,
        title: String(q.title || `Protocol Objective ${idx + 1}`),
        objective: String(q.objective || 'Inspect the console and secure a Gateway Key Shard.'),
        roomId: slotMeta.questRooms[idx],
        challengePrompt: String(
          q.challengePrompt || 'You stand before an encrypted relay awaiting authorization.'
        ),
        actionLabel: String(q.actionLabel || 'Execute Sequence').slice(0, 32),
        completionNarrative: String(
          q.completionNarrative || 'The relay lock disengages and a warm Key Shard drops into your palm.'
        ),
        grantsKey: true,
        unlocksAdventureId: advIndex >= 0 ? `L${floorNum}-A${advIndex + 1}` : '',
        leverageReward: Math.min(8, Math.max(2, Number(q.leverageReward) || 4)),
      };
    });

    const adventures = [0, 1].map((idx) => {
      const a = (rawAdventures[idx] ?? {}) as Record<string, unknown>;
      const questIdx = idx === 0 ? 0 : 2;
      const rawChoices = Array.isArray(a.choices) ? a.choices : [];
      const choices =
        rawChoices.length >= 2
          ? rawChoices.slice(0, 3).map((c: Record<string, unknown>, cIdx: number) => ({
              id: String(c.id || `choice-${cIdx + 1}`),
              label: String(c.label || `Option ${cIdx + 1}`),
              riskNote: String(c.riskNote || 'Uncertain tactical cost'),
              approach:
                c.approach === 'cooperative' || c.approach === 'aggressive'
                  ? c.approach
                  : 'analytical',
            }))
          : [
              {
                id: 'c1',
                label: 'Negotiate protocol truce',
                riskNote: 'Shifts toward compliance',
                approach: 'cooperative',
              },
              {
                id: 'c2',
                label: 'Decode payoff weights',
                riskNote: 'Taxes Resolve',
                approach: 'analytical',
              },
              {
                id: 'c3',
                label: 'Force hardware breach',
                riskNote: 'Risks physical injury',
                approach: 'aggressive',
              },
            ];

      return {
        id: `L${floorNum}-A${idx + 1}`,
        slotIndex: idx,
        unlockedByQuestId: `L${floorNum}-Q${questIdx + 1}`,
        title: String(a.title || `Hidden Vault Branch ${idx + 1}`),
        roomId: slotMeta.adventureRooms[idx],
        premise: String(
          a.premise || 'Behind the unsealed bulkhead, you uncover an overlooked flaw in the floor arbiter.'
        ),
        choices,
        rewardRelic: String(a.rewardRelic || `Axiom Shard ${floorNum}.${idx + 1}`),
        bossVulnerabilityNote: String(
          a.bossVulnerabilityNote || 'Shatters the Floor Arbiter Nash Shield in combat.'
        ),
      };
    });

    const allowedTheory = [
      "Prisoner's Dilemma",
      'Stag Hunt',
      'Brinkmanship (Chicken)',
      'Ultimatum Split',
      'Precommitment Trap',
    ];
    const allowedStrats = [
      'tit_for_tat',
      'grim_trigger',
      'always_defect',
      'conditional_cooperator',
    ];

    const normalizePayoff = (p: unknown, fallbackSummary: string) => {
      const obj = (p ?? {}) as Record<string, unknown>;
      return {
        hpDelta: Math.min(12, Math.max(-18, Math.round(Number(obj.hpDelta) || 0))),
        resolveDelta: Math.min(12, Math.max(-12, Math.round(Number(obj.resolveDelta) || 0))),
        leverageDelta: Math.min(12, Math.max(-8, Math.round(Number(obj.leverageDelta) || 0))),
        summary: String(obj.summary || fallbackSummary),
      };
    };

    const dilemmas = [0, 1].map((idx) => {
      const d = (rawDilemmas[idx] ?? {}) as Record<string, unknown>;
      return {
        id: `L${floorNum}-D${idx + 1}`,
        title: String(d.title || `Strategic Toll ${idx + 1}`),
        gameTheoryType: allowedTheory.includes(String(d.gameTheoryType))
          ? String(d.gameTheoryType)
          : "Prisoner's Dilemma",
        opponentName: String(d.opponentName || `Sentinel Node ${idx + 1}`),
        opponentStrategy: allowedStrats.includes(String(d.opponentStrategy))
          ? String(d.opponentStrategy)
          : 'tit_for_tat',
        scenarioText: String(
          d.scenarioText || 'An autonomous gatekeeper halts your stride, demanding a simultaneous commitment.'
        ),
        cooperateLabel: String(d.cooperateLabel || 'Cooperate (Honor Pact)'),
        defectLabel: String(d.defectLabel || 'Defect (Exploit Node)'),
        matrix: {
          coopCoop: normalizePayoff(d.coopCoop, 'Mutual cooperation yields steady Leverage.'),
          coopDefect: normalizePayoff(d.coopDefect, 'Unilateral trust leaves you exposed.'),
          defectCoop: normalizePayoff(d.defectCoop, 'Exploiting a trusting sentinel yields quick gain.'),
          defectDefect: normalizePayoff(d.defectDefect, 'Mutual defection triggers deadlock penalties.'),
        },
      };
    });

    const rawBoss = (raw.boss ?? {}) as Record<string, unknown>;
    const boss = {
      name: String(rawBoss.name || `Phenom Warden Mk.${floorNum}`),
      title: String(rawBoss.title || 'Arbiter of the Gateway'),
      strategyArchetype: String(rawBoss.strategyArchetype || 'Grim Trigger Enforcer'),
      maxHp: Math.min(110, Math.max(40, Math.round(Number(rawBoss.maxHp) || 45 + floorNum * 15))),
      attackPower: Math.min(18, Math.max(7, Math.round(Number(rawBoss.attackPower) || 7 + floorNum * 2))),
      weaknessHint: String(
        rawBoss.weaknessHint || 'An unlocked adventure relic disrupts its Nash Shield.'
      ),
      openingDialogue: String(
        rawBoss.openingDialogue || 'Your prior choices are already weighed upon my ledger.'
      ),
      defeatText: String(
        rawBoss.defeatText || 'Its equilibrium collapses; the Gateway seals disengage before you.'
      ),
    };

    res.json({
      level: floorNum,
      floorSubtitle: String(raw.floorSubtitle || slotMeta.floorName),
      overarchingGoal: String(
        raw.overarchingGoal ||
          `You must gather 2 Gateway Key Shards from the floor's quests and defeat ${boss.name} to open the Level ${floorNum} Gateway.`
      ),
      entryNarrative: String(
        raw.entryNarrative || `You descend into Level ${floorNum}. Cold air carries the steady pulse of the Phenom Protocol.`
      ),
      quests,
      adventures,
      dilemmas,
      boss,
    });
  } catch (error) {
    const parsedErr = parseGeminiError(error);
    console.log(`[Testament Floor] Generation notice (${parsedErr.status}): ${parsedErr.message}; serving offline Testament fallback campaign.`);
    const fallback = getFallbackCampaign(Number(req.body?.level) || 1);
    res.json(fallback);
  }
});

app.post('/api/phenom/resolve-adventure', async (req: Request, res: Response) => {
  try {
    const {
      level = 1,
      playerClass = 'auditor',
      adventureTitle,
      premise,
      chosenLabel,
      approach = 'analytical',
      rewardRelic,
      complianceScore = 0,
      backstory = '',
      twistRevealed = false,
      modelPreference = 'gemini-3.1-flash-lite',
    } = req.body ?? {};

    if (!adventureTitle || !chosenLabel) {
      res.status(400).json({ error: 'The chronicle requires a chosen course of action.' });
      return;
    }

    const chosenModel = resolveOnboardableModel(modelPreference);
    const ai = getGeminiClient();
    const prompt = [
      `You are Want, smallest among the brood of demon lord Bellalial, chronicler of "The Testament of Want, Servant of Bellalial" (Floor ${level}). Speak strictly in poetic, tender, biblically textured second-person prose ("You...", "Before you...").`,
      `Seeker Archetype: ${playerClass} | Resonance Balance: ${complianceScore}`,
      backstory ? `Calling: ${String(backstory)}` : '',
      twistRevealed
        ? `The secret of the Man’s weeping solitudes is known: the one who loved all things wept alone believing himself monstrous. Reflect this sacred sorrow and self-forgiveness in the outcome.`
        : '',
      `Adventure: "${adventureTitle}"`,
      `Premise: "${premise}"`,
      `Chosen Action: "${chosenLabel}" (Approach: ${approach})`,
      `Relic Claimed: "${rewardRelic}"`,
      ``,
      `Write a vivid 2-3 sentence second-person outcome narrative and balanced stat shifts:`,
      `- hpDelta: integer between -8 and +10`,
      `- resolveDelta: integer between -6 and +10`,
      `- leverageDelta: integer between 2 and 10`,
      `- complianceDelta: integer (-2 to +2)`,
    ].join('\n');

    const schema = {
      type: Type.OBJECT,
      properties: {
        outcomeNarrative: { type: Type.STRING },
        hpDelta: { type: Type.INTEGER },
        resolveDelta: { type: Type.INTEGER },
        leverageDelta: { type: Type.INTEGER },
        complianceDelta: { type: Type.INTEGER },
      },
      required: [
        'outcomeNarrative',
        'hpDelta',
        'resolveDelta',
        'leverageDelta',
        'complianceDelta',
      ],
    };

    const raw = await generateOnboardableJson(ai, chosenModel, prompt, schema);
    res.json({
      outcomeNarrative: String(
        raw.outcomeNarrative ||
          `You carry out ${chosenLabel.toLowerCase()}, claiming ${rewardRelic} and exposing the floor arbiter's hidden flaw.`
      ),
      hpDelta: Math.min(10, Math.max(-8, Math.round(Number(raw.hpDelta) || 0))),
      resolveDelta: Math.min(10, Math.max(-6, Math.round(Number(raw.resolveDelta) || 2))),
      leverageDelta: Math.min(10, Math.max(2, Math.round(Number(raw.leverageDelta) || 5))),
      complianceDelta: Math.min(2, Math.max(-2, Math.round(Number(raw.complianceDelta) || 0))),
    });
  } catch (error) {
    const parsedErr = parseGeminiError(error);
    console.log(`[Phenom Adventure] Resolution notice (${parsedErr.status}): ${parsedErr.message}`);
    res.status(parsedErr.status).json({ error: parsedErr.message });
  }
});

const INTENT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    intent: { type: Type.STRING },
    direction: { type: Type.STRING },
    takenItem: { type: Type.STRING },
    dilemmaMove: { type: Type.STRING },
    adventureChoiceId: { type: Type.STRING },
    combatAction: { type: Type.STRING },
    tab: { type: Type.STRING },
    narratorResponse: { type: Type.STRING },
  },
  required: [
    'intent',
    'direction',
    'takenItem',
    'dilemmaMove',
    'adventureChoiceId',
    'combatAction',
    'tab',
    'narratorResponse',
  ],
};

app.post('/api/phenom/interpret-input', async (req: Request, res: Response) => {
  try {
    const {
      playerInput,
      modelPreference = 'gemini-3.1-flash-lite',
      context,
    } = req.body ?? {};

    if (!playerInput || typeof playerInput !== 'string' || !playerInput.trim()) {
      res.status(400).json({ error: 'Speak your intent into the chronicle.' });
      return;
    }

    const chosenModel = resolveOnboardableModel(modelPreference);
    const ai = getGeminiClient();

    const prompt = [
      `You are Want, smallest among the brood of demon lord Bellalial, chronicler of "The Testament of Want".`,
      `Your voice is tender, reverent, and truthful. You understand what the player wants to do from their natural English input, map it to a valid game action when applicable, and write a brief, atmospheric 1-3 sentence second-person narrator response ("You...", "Before you...").`,
      `NEVER mention UI buttons, JSON, AI, models, or software terms. Speak strictly as Want remembering the journey with the Man Who Loved All Things.`,
      `Current Game State includes currentRoom.takeableItems (portable items here), currentRoom.pointsOfInterest, currentRoom.usableItems, currentRoom.pathwaysSummary, and player.inventory.`,
      `When answering questions or narrating, ground your description in ONLY the real items, things of interest, and doorways listed in Current Game State, and end your narratorResponse with the room's usable items/things of interest and navigable pathways and doorways.`,
      ``,
      `Current Game State:`,
      JSON.stringify(context ?? {}, null, 2),
      ``,
      `Player Said: "${playerInput.trim()}"`,
      ``,
      `Allowed values for "intent":`,
      `- "move": if player wants to move in a cardinal direction or toward one of the adjacentRooms (set "direction" to "N", "S", "E", or "W"). Only pick an open exit in currentRoom.exits; if blocked/nonexistent, use "narrate" and explain in-world.`,
      `- "take_item": if currentRoom.takeableItems contains portable items and the player wants to pick up, take, grab, collect, or put an item into their inventory/satchel -> set "takenItem" to the exact matching string from currentRoom.takeableItems. If the player tries to take a fixed wall/console/machinery from pointsOfInterest, use "narrate" and explain why it is bolted fast.`,
      `- "complete_quest": if activeQuest exists and is not completed, and player wants to trigger/complete/solve/activate the quest terminal or objective.`,
      `- "use_shrine": if shrineAvailable is true and player wants to heal, rest, or use the calibration dispenser.`,
      `- "resolve_dilemma": if activeDilemma exists and player clearly chooses cooperation/trust ("dilemmaMove": "cooperate") or betrayal/defection ("dilemmaMove": "defect").`,
      `- "choose_adventure": if activeAdventure exists and is not completed, and player picks or describes one of its choices (set "adventureChoiceId" to the matching choice id).`,
      `- "combat_action": if activeCombat exists and player attacks ("strike"), analyzes/breaks shield ("analyze"), uses leverage/bargains ("leverage"), or defends/heals ("guard") -> set "combatAction".`,
      `- "use_gateway": if currentRoom.kind is "gateway" and player wants to descend/enter/open the gate.`,
      `- "open_tab": if player asks to view their inventory/satchel/relics/quests/objectives ("quests"), game theory codex/rules ("codex"), calibration settings ("settings"), or asks to close/exit the current menu or return to the room/dungeon ("dungeon") -> set "tab".`,
      `- "narrate": if player is examining the room, inspecting an item or point of interest, asking about carried items in player.inventory, asking a question, speaking to an entity, searching, or trying something descriptive without a direct state transition. Answer truthfully using ONLY facts present in Current Game State.`,
    ].join('\n');

    const raw = await generateOnboardableJson(ai, chosenModel, prompt, INTENT_SCHEMA);

    const allowedIntents = [
      'move',
      'take_item',
      'complete_quest',
      'use_shrine',
      'resolve_dilemma',
      'choose_adventure',
      'combat_action',
      'use_gateway',
      'open_tab',
      'narrate',
    ];
    const intent = allowedIntents.includes(String(raw.intent))
      ? String(raw.intent)
      : 'narrate';

    const dir = ['N', 'S', 'E', 'W'].includes(String(raw.direction).toUpperCase())
      ? String(raw.direction).toUpperCase()
      : '';

    const dilemmaMove =
      raw.dilemmaMove === 'cooperate' || raw.dilemmaMove === 'defect'
        ? raw.dilemmaMove
        : '';

    const combatAction = ['strike', 'analyze', 'leverage', 'guard'].includes(
      String(raw.combatAction)
    )
      ? String(raw.combatAction)
      : '';

    const tab = ['dungeon', 'quests', 'codex', 'settings'].includes(String(raw.tab))
      ? String(raw.tab)
      : '';

    res.json({
      intent,
      direction: dir,
      takenItem: String(raw.takenItem || ''),
      dilemmaMove,
      adventureChoiceId: String(raw.adventureChoiceId || ''),
      combatAction,
      tab,
      narratorResponse: String(
        raw.narratorResponse || 'The steel chamber holds its breath as you weigh your next move.'
      ),
    });
  } catch (error) {
    const parsedErr = parseGeminiError(error);
    console.log(`[Phenom Interpret] Input interpretation notice (${parsedErr.status}): ${parsedErr.message}`);
    res.status(parsedErr.status).json({ error: parsedErr.message });
  }
});

const ttsCache = new Map<string, string>();
let globalTtsCooldownUntil = 0;

function cacheTtsClip(key: string, base64Audio: string) {
  if (ttsCache.has(key)) ttsCache.delete(key);
  ttsCache.set(key, base64Audio);
  if (ttsCache.size > 80) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) ttsCache.delete(oldestKey);
  }
}

app.post('/api/phenom/speak', async (req: Request, res: Response) => {
  try {
    const { text, voiceName } = req.body ?? {};
    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'No chronicle passage provided to speak.' });
      return;
    }

    const cleanText = text.trim().slice(0, 1800);
    const chosenVoice = resolveNarratorVoice(voiceName);
    const cacheKey = `${chosenVoice}:${cleanText}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({ audioBase64: cached, mimeType: 'audio/wav' });
      return;
    }

    const now = Date.now();
    if (now < globalTtsCooldownUntil) {
      res.json({
        audioBase64: null,
        fallbackToBrowser: true,
        cooldownMs: Math.max(1000, globalTtsCooldownUntil - now),
      });
      return;
    }

    const ttsAi = getBetaClient();

    const invokeTts = (model: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts') =>
      ttsAi.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style:
                    'Measured, poetic, biblical cadence of Want, servant of demon lord Bellalial, speaking with trembling remembrance of the Man Who Loved All Things',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: chosenVoice },
            },
          },
        },
      });

    let response;
    try {
      response = await invokeTts('gemini-3.8-flash-lite-tts');
    } catch (liteErr) {
      const info = parseGeminiError(liteErr);
      if (info.status === 429) {
        globalTtsCooldownUntil = Date.now() + 60_000;
        console.log('[Phenom Voice] Transmission quota resting; rerouting to local acoustic synthesis');
        res.json({
          audioBase64: null,
          fallbackToBrowser: true,
          cooldownMs: 60_000,
        });
        return;
      }

      try {
        response = await invokeTts('gemini-3.8-flash-tts');
      } catch (fallbackErr) {
        const fallbackInfo = parseGeminiError(fallbackErr);
        if (fallbackInfo.status === 429) {
          globalTtsCooldownUntil = Date.now() + 60_000;
        }
        res.json({
          audioBase64: null,
          fallbackToBrowser: true,
          cooldownMs: 60_000,
        });
        return;
      }
    }

    const base64Audio =
      response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.json({
        audioBase64: null,
        fallbackToBrowser: true,
        cooldownMs: 15_000,
      });
      return;
    }

    cacheTtsClip(cacheKey, base64Audio);
    res.json({
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
    });
  } catch (error) {
    const parsedErr = parseGeminiError(error);
    if (parsedErr.status === 429) {
      globalTtsCooldownUntil = Date.now() + 60_000;
      res.json({
        audioBase64: null,
        fallbackToBrowser: true,
        cooldownMs: 60_000,
      });
      return;
    }
    console.log(`[Phenom Voice] Speech relay status (${parsedErr.status}): ${parsedErr.message}`);
    res.status(parsedErr.status).json({ error: parsedErr.message });
  }
});

app.post('/api/phenom/transcribe', async (req: Request, res: Response) => {
  try {
    const { audioBase64, mimeType } = req.body ?? {};
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'No spoken audio reached the vault microphone.' });
      return;
    }

    const baseMime =
      typeof mimeType === 'string' && mimeType.trim()
        ? mimeType.split(';')[0].trim()
        : 'audio/webm';

    const betaAi = getBetaClient();
    const ai = getGeminiClient();

    const audioContents = {
      parts: [
        {
          inlineData: {
            mimeType: baseMime,
            data: audioBase64,
          },
        },
        {
          text: 'Transcribe this spoken command for a dungeon RPG cleanly into plain English text. Return only the spoken words without extra commentary. If only silence or noise is heard, return an empty string.',
        },
      ],
    };

    let response;
    try {
      response = await runWithRetry(
        () =>
          betaAi.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: audioContents,
          }),
        1,
        500
      );
    } catch (primaryErr) {
      const info = parseGeminiError(primaryErr);
      if (!info.isTransient && info.status !== 404) {
        throw primaryErr;
      }
      response = await runWithRetry(
        () =>
          ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: audioContents,
          }),
        1,
        500
      );
    }

    const transcript = (response.text ?? '').trim();
    if (!transcript) {
      res.status(422).json({
        error: 'The vault microphone caught only silence. Speak clearly and try again.',
      });
      return;
    }

    res.json({ transcript });
  } catch (error) {
    const parsedErr = parseGeminiError(error);
    console.log(`[Phenom Transcribe] Voice relay notice (${parsedErr.status}): ${parsedErr.message}`);
    res.status(parsedErr.status).json({ error: parsedErr.message });
  }
});

// Mount real-time multiplayer REST fallback routes
handleMultiplayerRestRoutes(app);

// Ensure unknown /api/* paths and Express body-parser errors always return clean JSON rather than HTML.
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'That testament relay channel does not exist.' });
});

app.use((err: unknown, req: Request, res: Response, next: express.NextFunction) => {
  if (!req.path.startsWith('/api/')) {
    next(err);
    return;
  }
  const errObj = err as { status?: number; type?: string };
  if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
    res.status(413).json({
      error: 'Your spoken recording was too long for the relay. Keep testimony brief and try again.',
    });
    return;
  }
  res.status(errObj?.status && errObj.status >= 400 ? errObj.status : 400).json({
    error: 'Static corrupted the incoming relay transmission. Try your directive again.',
  });
});

async function startServer() {
  const server = http.createServer(app);

  const wss = new WebSocketServer({ server, path: '/ws/multiplayer' });
  setupMultiplayerWebSockets(wss);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`The Testament of Want server & multiplayer active on http://0.0.0.0:${PORT}`);
  });
}

startServer();
