import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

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
    floorName: 'The Quarantine Vault',
    questRooms: ['L1-0-0', 'L1-0-4', 'L1-2-4'],
    adventureRooms: ['L1-2-0', 'L1-2-3'],
  },
  2: {
    floorName: 'The Causal Lattice',
    questRooms: ['L2-0-0', 'L2-2-1', 'L2-0-4'],
    adventureRooms: ['L2-2-0', 'L2-2-3'],
  },
  3: {
    floorName: 'The Basilisk Core',
    questRooms: ['L3-0-1', 'L3-2-1', 'L3-0-4'],
    adventureRooms: ['L3-2-0', 'L3-2-3'],
  },
};

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.post('/api/phenom/generate-floor', async (req: Request, res: Response) => {
  try {
    const {
      level = 1,
      playerClass = 'auditor',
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
            `CRITICAL PLOT TWIST (2/3-THROUGH REVELATION — ACTIVE NOW):`,
            `The player has just crossed the 2/3 threshold and uncovered the horrifying truth: every Key Shard extracted, every Floor Boss felled, and every audit signature entered on Levels 1 and 2 did NOT disable the Phenom Protocol—their audit WAS the final verification pass needed to arm its coercive deterrence ledger!`,
            `Every safety ward they thought was imprisoning a rogue entity was actually holding the Protocol dormant until a sworn human Auditor signed off on the lower floors.`,
            `Weave this betrayal and complicity directly into Level 3's entryNarrative, overarchingGoal, quests (struggling to corrupt/undo the signed audit trail vs. sealing it), unlockable adventures (uncovering the truth of the vanished archivist/sister who stalled Level 3), dilemmas, and the Floor 3 Boss (who directly mocks the Auditor for helping complete what they swore to destroy).`,
          ].join('\n')
        : floorNum === 2
          ? `FORESHADOWING: Drop subtle unsettling clues in Level 2 quests and dilemmas that the vault terminals seem strangely eager to record the operator's audit signatures, as though completing an assembly rather than dismantling one.`
          : `TONE: On Level 1, the operator believes they are inspecting and shutting down an abusive vault—do NOT spoil the Level 3 complicity twist yet.`;

    const prompt = [
      `You are the in-world narrator and dungeon architect of "The Phenom Protocol", a word-based sci-fi dungeon RPG inspired by Roko's Basilisk fiction and formal Game Theory.`,
      `Write all descriptions, goals, quests, dilemmas, and boss lines strictly in immersive second-person narrator prose ("You step...", "Before you stands...")—never mention AI, prompts, or software terms.`,
      `Generate a fresh, completely unique floor campaign for Run Seed "${String(runSeed)}".`,
      `Floor: Level ${floorNum} (${slotMeta.floorName}).`,
      `Operator Archetype: ${String(playerClass)}.`,
      backstory ? `Operator Backstory & Drive: ${String(backstory)}` : '',
      `Alignment Score (negative = defiant, positive = compliant): ${Number(complianceScore) || 0}.`,
      Array.isArray(priorRelics) && priorRelics.length > 0
        ? `Prior Relics Carried: ${priorRelics.join(', ')}.`
        : '',
      twistDirective,
      ``,
      `Requirements:`,
      `1. overarchingGoal: Second-person objective explaining you must claim 2 Gateway Key Shards from the floor's 3 quests and overcome the Floor Boss to unseal the Level ${floorNum} Gateway.`,
      `2. quests: Exactly 3 distinct quests (Quest 1 unlocks Adventure 1; Quest 3 unlocks Adventure 2; Quest 2 provides a direct key shard). Keep actionLabel concise (2-4 words).`,
      `3. adventures: Exactly 2 unlockable side adventures tied to Quest 1 and Quest 3 respectively. Each must include 3 distinct tactical choices (approaches: 'cooperative', 'analytical', 'aggressive') and a unique rewardRelic plus bossVulnerabilityNote.`,
      `4. dilemmas: Exactly 2 formal Game Theory 2x2 matrix encounters! gameTheoryType must be one of ["Prisoner's Dilemma", "Stag Hunt", "Brinkmanship (Chicken)", "Ultimatum Split", "Precommitment Trap"]. opponentStrategy must be one of ["tit_for_tat", "grim_trigger", "always_defect", "conditional_cooperator"]. Ensure realistic payoff deltas: hpDelta (-14 to +8), resolveDelta (-8 to +8), leverageDelta (-4 to +10).`,
      `5. boss: 1 Floor Boss guarding the Gateway with maxHp between ${35 + floorNum * 15} and ${48 + floorNum * 18}, attackPower between ${6 + floorNum * 2} and ${9 + floorNum * 2}, and a clear Game Theory strategyArchetype.`,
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
    console.log(`[Phenom Floor] Generation notice (${parsedErr.status}): ${parsedErr.message}`);
    res.status(parsedErr.status).json({ error: parsedErr.message });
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
      `You are the in-world narrator of "The Phenom Protocol" (Level ${level}). Speak strictly in immersive second-person prose.`,
      `Operator Class: ${playerClass} | Current Alignment: ${complianceScore}`,
      backstory ? `Backstory: ${String(backstory)}` : '',
      twistRevealed
        ? `The operator now knows their earlier audits helped arm the Protocol; reflect that haunting complicity in the outcome.`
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
      `You are the in-world narrator and intent interpreter for "The Phenom Protocol", a word-based dungeon RPG.`,
      `Your job is to understand what the player wants to do from their natural English input, map it to a valid game action when applicable, and write a brief, atmospheric 1-3 sentence second-person narrator response ("You...", "Before you...").`,
      `NEVER mention UI buttons, JSON, AI, models, or software terms. Speak strictly as the vault's chronicler.`,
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
                    'Measured, atmospheric sci-fi chronicler speaking directly to an explorer inside an echoing steel vault',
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

// Ensure unknown /api/* paths and Express body-parser errors always return clean JSON rather than HTML.
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'That vault relay channel does not exist.' });
});

app.use((err: unknown, req: Request, res: Response, next: express.NextFunction) => {
  if (!req.path.startsWith('/api/')) {
    next(err);
    return;
  }
  const errObj = err as { status?: number; type?: string };
  if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
    res.status(413).json({
      error: 'Your spoken recording was too long for the vault relay. Keep commands brief and try again.',
    });
    return;
  }
  res.status(errObj?.status && errObj.status >= 400 ? errObj.status : 400).json({
    error: 'Static corrupted the incoming relay transmission. Try your directive again.',
  });
});

async function startServer() {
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`The Phenom Protocol server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
