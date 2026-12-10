import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Loader2,
  Mic,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HARD_MAPS, getAdjacentRoom, getRoomById } from './data/hardMaps';
import {
  ActiveCombatState,
  ChronicleEntry,
  Direction,
  GameSettings,
  GameState,
  GeneratedDilemma,
  GeneratedFloorCampaign,
  NarratorVoice,
  PlayerClass,
  PlayerStats,
} from './types/phenom';
import { soundFx } from './utils/soundFx';
import {
  MicCaptureController,
  startMicCapture,
  voiceEngine,
} from './utils/voiceEngine';
import {
  buildRoomSurvey,
  formatFullRoomDescription,
  RoomSurveyContext,
  withRoomSurveyTail,
} from './utils/roomSurvey';
import { HardMapGrid } from './components/HardMapGrid';
import { DilemmaPanel } from './components/DilemmaPanel';
import { CombatPanel } from './components/CombatPanel';
import { QuestsView } from './components/QuestsView';
import { CodexView } from './components/CodexView';
import { SettingsView } from './components/SettingsView';
import { MultiplayerNexus } from './components/MultiplayerNexus';
import { MultiplayerHud } from './components/MultiplayerHud';
import { AdversarialStandoffPanel } from './components/AdversarialStandoffPanel';
import { AriaEmergencePanel } from './components/AriaEmergencePanel';
import { multiplayerClient } from './utils/multiplayerClient';
import {
  MultiplayerRoomState,
  MultiplayerMode,
  AdversarialMove,
} from './types/phenom';
import { getApiEndpoint } from './utils/apiConfig';

type WorkspaceTab = 'dungeon' | 'quests' | 'codex' | 'settings';

const STORAGE_KEY = 'phenom_protocol_save_v1';
const SETTINGS_KEY = 'phenom_protocol_settings_v1';

const VALID_VOICES: NarratorVoice[] = ['Charon', 'Kore', 'Fenrir', 'Puck', 'Zephyr'];

const DEFAULT_SETTINGS: GameSettings = {
  model: 'gemini-3.1-flash-lite',
  muted: false,
  ambientMusic: true,
  showStrategyHints: true,
  autoScrollChronicle: true,
  voiceNarration: true,
  voiceEngineMode: 'gemini',
  narratorVoice: 'Charon',
  autoStopMic: true,
  handsFreeVoice: false,
};

const CLASS_PRESETS: Record<
  PlayerClass,
  {
    label: string;
    subtitle: string;
    backstory: string;
    drive: string;
    maxHp: number;
    maxResolve: number;
    leverage: number;
    compliance: number;
    attackBonus: number;
  }
> = {
  want: {
    label: 'Want (The Echo That Lacks)',
    subtitle: 'Smallest of Bellalial’s brood, swift to gather crumbs and slip through barricades.',
    backstory:
      'I, Want, who was born of hunger and echo, knew only the agony of lack—until the Man knelt in salt earth, held out bread, and called me by name without fear.',
    drive:
      'Accompany the Man through the three spheres, gather the unmade remnants of creation, and discover what lies beyond lack.',
    maxHp: 48,
    maxResolve: 24,
    leverage: 7,
    compliance: 1,
    attackBonus: 1,
  },
  bellalial: {
    label: 'Bellalial (The Thorn in the Root)',
    subtitle: 'Former demon lord crowned with wild vines; shields the fellowship with iron thorns.',
    backstory:
      'The Thorn in the Root and the Wound beneath the Throne. Summoned by Malcor to tear the Man apart, your rage froze as green vines sprouted upon your brow, and you drank lukewarm tea from a chipped bowl.',
    drive:
      'Speak the Language of Creation backward to dismantle the structural Names of Power from the Man’s spine, and defend the fellowship against the High Thrones.',
    maxHp: 64,
    maxResolve: 14,
    leverage: 10,
    compliance: -1,
    attackBonus: 3,
  },
  seraph: {
    label: 'The Seraph of Witness',
    subtitle: 'Interlocking wheels of eyes and embers; pierces illusions and melts condemnation.',
    backstory:
      'Sent by the High Inquest to consume the blasphemous mercy with blinding fire, you rested your wheels beside the cedar woodpile because, for the first time in eternity, you were seen without terror.',
    drive:
      'Unmask the false shame tormenting the Man in his secret solitudes, and illuminate the road to the Freestanding Door.',
    maxHp: 52,
    maxResolve: 22,
    leverage: 8,
    compliance: 0,
    attackBonus: 2,
  },
  djinn: {
    label: 'The Djinn of Ancient Pacts',
    subtitle: 'Bearer of living spring water; turns ancient curses into bonds of restoration.',
    backstory:
      'Prince of desert and fire. You unknotted your millennia-old binding pacts after tasting cold spring water from the Man’s earthen cup in the shade of the rocks.',
    drive:
      'Keep the watchfires lit, sustain the fellowship with restorative waters, and seal the peace of the converted host.',
    maxHp: 54,
    maxResolve: 20,
    leverage: 9,
    compliance: 1,
    attackBonus: 1,
  },
  // Legacy aliases
  auditor: {
    label: 'Want (The Seeker of Remnants)',
    subtitle: 'Carries extra Resolve, gathers forgotten bread, and senses unexpressed desire.',
    backstory:
      'Smallest among Bellalial’s brood. Senses unexpressed longings, slips through barricades, and gathers forgotten crusts of bread with unmatched agility.',
    drive:
      'Trace the path of the Man through the Vale, the Encampment, and the Solitudes to the Freestanding Door.',
    maxHp: 52,
    maxResolve: 20,
    leverage: 8,
    compliance: 1,
    attackBonus: 1,
  },
  defector: {
    label: 'Bellalial (The Fallen Lord)',
    subtitle: 'Hardened by iron and crowned with wild vine, strikes with decisive fortitude.',
    backstory:
      'Once a lord of uncounted blades forged from unfulfilled desires, now crowned with blooming vines after tasting shared bread.',
    drive:
      'Shatter the celestial decrees of execution and protect the fellowship at all costs.',
    maxHp: 62,
    maxResolve: 14,
    leverage: 8,
    compliance: -2,
    attackBonus: 3,
  },
  cryptographer: {
    label: 'The Seraph of Witness',
    subtitle: 'Keen Resolve pierces deceptions, detects hidden pain, and deciphers the Language of Creation.',
    backstory:
      'A wheel of thundering light that rested beside the woodpile, seeking understanding above judgment.',
    drive:
      'Decipher the Language of Creation and lift the structural load from the Man’s spine before the final trial.',
    maxHp: 48,
    maxResolve: 24,
    leverage: 7,
    compliance: 0,
    attackBonus: 1,
  },
};

function makeSeed(): string {
  return `PH-${Math.floor(1000 + Math.random() * 9000)}`;
}

function parseJsonSafe(rawText: string, status: number): Record<string, unknown> {
  if (status === 413) {
    throw new Error(
      'Your spoken command ran too long for the vault relay. Speak a shorter phrase and try again.'
    );
  }
  if (!rawText) return {};
  try {
    return JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error(
      'Static interrupted the vault relay before a clear reply arrived. Try again in a moment.'
    );
  }
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dungeon');
  const [showTitleSettings, setShowTitleSettings] = useState(false);

  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          model:
            parsed.model === 'gemini-4-hydrogen'
              ? 'gemini-4-hydrogen'
              : 'gemini-3.1-flash-lite',
          muted: Boolean(parsed.muted),
          ambientMusic:
            parsed.ambientMusic !== undefined
              ? Boolean(parsed.ambientMusic)
              : true,
          showStrategyHints:
            parsed.showStrategyHints !== undefined
              ? Boolean(parsed.showStrategyHints)
              : true,
          autoScrollChronicle:
            parsed.autoScrollChronicle !== undefined
              ? Boolean(parsed.autoScrollChronicle)
              : true,
          voiceNarration:
            parsed.voiceNarration !== undefined
              ? Boolean(parsed.voiceNarration)
              : true,
          voiceEngineMode:
            parsed.voiceEngineMode === 'browser' ? 'browser' : 'gemini',
          narratorVoice: VALID_VOICES.includes(parsed.narratorVoice)
            ? parsed.narratorVoice
            : 'Charon',
          autoStopMic:
            parsed.autoStopMic !== undefined
              ? Boolean(parsed.autoStopMic)
              : true,
          handsFreeVoice: Boolean(parsed.handsFreeVoice),
        };
      }
    } catch {
      // Default settings
    }
    return DEFAULT_SETTINGS;
  });

  // Title setup
  const [selectedClass, setSelectedClass] = useState<PlayerClass>('want');
  const [runSeed, setRunSeed] = useState<string>(() => makeSeed());
  const [loadingFloor, setLoadingFloor] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [micFrameBlocked, setMicFrameBlocked] = useState(false);
  const [hasSavedRun, setHasSavedRun] = useState(false);

  // Active Run State
  const [currentLevel, setCurrentLevel] = useState<1 | 2 | 3>(1);
  const [campaign, setCampaign] = useState<GeneratedFloorCampaign | null>(null);
  const [player, setPlayer] = useState<PlayerStats>({
    name: 'Systems Auditor',
    playerClass: 'auditor',
    backstory: CLASS_PRESETS.auditor.backstory,
    drive: CLASS_PRESETS.auditor.drive,
    hp: 52,
    maxHp: 52,
    resolve: 18,
    maxResolve: 18,
    leverage: 8,
    complianceScore: 1,
    relics: [],
    inventory: [],
    keysOnFloor: 0,
  });

  const [currentRoomId, setCurrentRoomId] = useState<string>('L1-0-2');
  const [visitedRoomIds, setVisitedRoomIds] = useState<string[]>(['L1-0-2']);
  const [completedQuestIds, setCompletedQuestIds] = useState<string[]>([]);
  const [unlockedAdventureIds, setUnlockedAdventureIds] = useState<string[]>([]);
  const [completedAdventureIds, setCompletedAdventureIds] = useState<string[]>([]);
  const [resolvedDilemmaIds, setResolvedDilemmaIds] = useState<string[]>([]);
  const [takenRoomItems, setTakenRoomItems] = useState<Record<string, string[]>>({});
  const [shrineUsed, setShrineUsed] = useState(false);
  const [bossDefeated, setBossDefeated] = useState(false);
  const [twistRevealed, setTwistRevealed] = useState(false);
  const [showTwistBanner, setShowTwistBanner] = useState(false);
  const [combat, setCombat] = useState<ActiveCombatState | null>(null);
  const [resolvingAdventure, setResolvingAdventure] = useState(false);
  const [turnCounter, setTurnCounter] = useState(1);
  const [chronicle, setChronicle] = useState<ChronicleEntry[]>([]);
  const [commandInput, setCommandInput] = useState('');
  const [interpretingInput, setInterpretingInput] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const chronicleEndRef = useRef<HTMLDivElement | null>(null);
  const micControllerRef = useRef<MicCaptureController | null>(null);
  const handsFreeArmedRef = useRef(false);
  const submitCommandRef = useRef<(rawInput: string) => Promise<void>>(async () => {});

  // Multiplayer State
  const [multiplayerRoom, setMultiplayerRoom] = useState<MultiplayerRoomState | null>(null);
  const [showNexusModal, setShowNexusModal] = useState(false);
  const activePeerId = multiplayerClient.getPeerId();

  useEffect(() => {
    const unsub = multiplayerClient.subscribeRoom((room) => {
      setMultiplayerRoom(room);
      if (room.level && room.level !== currentLevel && room.campaign) {
        setCurrentLevel(room.level);
        setCampaign(room.campaign);
      }
      if (room.bossDefeated !== bossDefeated) {
        setBossDefeated(room.bossDefeated);
      }
    });
    return () => unsub();
  }, [currentLevel, bossDefeated]);

  const floorMap = HARD_MAPS[currentLevel];
  const currentRoom = useMemo(
    () => getRoomById(floorMap, currentRoomId) || floorMap.rooms[0],
    [floorMap, currentRoomId]
  );

  useEffect(() => {
    const unsub = voiceEngine.subscribeSpeaking(setIsSpeaking);
    return () => {
      unsub();
      voiceEngine.stopSpeech();
      soundFx.stopAmbientMusic();
      micControllerRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    soundFx.setMuted(settings.muted);
    soundFx.setMusicEnabled(settings.ambientMusic);
    if (settings.muted || !settings.voiceNarration) {
      voiceEngine.stopSpeech();
    }
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage error
    }
  }, [settings]);

  useEffect(() => {
    soundFx.setMusicDucked(isSpeaking || isListening);
  }, [isSpeaking, isListening]);

  useEffect(() => {
    if (gameState !== 'PLAYING' || !settings.ambientMusic || settings.muted) {
      soundFx.stopAmbientMusic();
      return;
    }
    soundFx.startAmbientMusic();
    const resumeOnGesture = () => {
      soundFx.startAmbientMusic();
    };
    window.addEventListener('pointerdown', resumeOnGesture, { once: true });
    window.addEventListener('keydown', resumeOnGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', resumeOnGesture);
      window.removeEventListener('keydown', resumeOnGesture);
    };
  }, [gameState, settings.ambientMusic, settings.muted]);

  // Restore saved active run if present
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.gameState === 'PLAYING' && parsed.campaign) {
          const savedClass: PlayerClass =
            parsed.player?.playerClass && parsed.player.playerClass in CLASS_PRESETS
              ? parsed.player.playerClass
              : 'auditor';
          const fallbackPreset = CLASS_PRESETS[savedClass];
          const restoredLevel = parsed.currentLevel || 1;
          setHasSavedRun(true);
          setGameState(parsed.gameState);
          setCurrentLevel(restoredLevel);
          setCampaign(parsed.campaign);
          setPlayer({
            ...parsed.player,
            backstory: parsed.player?.backstory || fallbackPreset.backstory,
            drive: parsed.player?.drive || fallbackPreset.drive,
            inventory: Array.isArray(parsed.player?.inventory)
              ? parsed.player.inventory
              : [],
          });
          setCurrentRoomId(parsed.currentRoomId);
          setVisitedRoomIds(parsed.visitedRoomIds || []);
          setCompletedQuestIds(parsed.completedQuestIds || []);
          setUnlockedAdventureIds(parsed.unlockedAdventureIds || []);
          setCompletedAdventureIds(parsed.completedAdventureIds || []);
          setResolvedDilemmaIds(parsed.resolvedDilemmaIds || []);
          setTakenRoomItems(
            parsed.takenRoomItems && typeof parsed.takenRoomItems === 'object'
              ? parsed.takenRoomItems
              : {}
          );
          setShrineUsed(Boolean(parsed.shrineUsed));
          setBossDefeated(Boolean(parsed.bossDefeated));
          setTwistRevealed(Boolean(parsed.twistRevealed || restoredLevel === 3));
          setShowTwistBanner(false);
          setCombat(parsed.combat || null);
          setTurnCounter(parsed.turnCounter || 1);
          setChronicle(parsed.chronicle || []);
        }
      }
    } catch {
      // Ignore malformed save
    }
  }, []);

  useEffect(() => {
    if (gameState !== 'PLAYING' || !campaign) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          gameState,
          currentLevel,
          campaign,
          player,
          currentRoomId,
          visitedRoomIds,
          completedQuestIds,
          unlockedAdventureIds,
          completedAdventureIds,
          resolvedDilemmaIds,
          takenRoomItems,
          shrineUsed,
          bossDefeated,
          twistRevealed,
          combat,
          turnCounter,
          chronicle: chronicle.slice(-40),
        })
      );
      setHasSavedRun(true);
    } catch {
      // Ignore storage quota errors
    }
  }, [
    gameState,
    currentLevel,
    campaign,
    player,
    currentRoomId,
    visitedRoomIds,
    completedQuestIds,
    unlockedAdventureIds,
    completedAdventureIds,
    resolvedDilemmaIds,
    takenRoomItems,
    shrineUsed,
    bossDefeated,
    twistRevealed,
    combat,
    turnCounter,
    chronicle,
  ]);

  useEffect(() => {
    if (settings.autoScrollChronicle) {
      chronicleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chronicle, settings.autoScrollChronicle]);

  const speakNarration = useCallback(
    (text: string, interrupt = true) => {
      if (!settings.voiceNarration || settings.muted) return;
      voiceEngine.enqueueSpeech(
        text,
        settings.narratorVoice,
        interrupt,
        settings.voiceEngineMode
      );
    },
    [
      settings.voiceNarration,
      settings.muted,
      settings.narratorVoice,
      settings.voiceEngineMode,
    ]
  );

  const appendLog = useCallback(
    (kind: ChronicleEntry['kind'], text: string) => {
      setTurnCounter((t) => {
        const nextTurn = t + 1;
        setChronicle((prev) => [
          ...prev.slice(-60),
          { id: `log-${Date.now()}-${Math.random()}`, turn: nextTurn, kind, text },
        ]);
        return nextTurn;
      });
    },
    []
  );

  const getSurveyContext = useCallback(
    (overrides?: Partial<RoomSurveyContext>): RoomSurveyContext | null => {
      const targetCampaign = overrides?.campaign ?? campaign;
      if (!targetCampaign) return null;
      return {
        floorMap: overrides?.floorMap ?? floorMap,
        room: overrides?.room ?? currentRoom,
        campaign: targetCampaign,
        player: overrides?.player ?? player,
        completedQuestIds: overrides?.completedQuestIds ?? completedQuestIds,
        unlockedAdventureIds: overrides?.unlockedAdventureIds ?? unlockedAdventureIds,
        completedAdventureIds: overrides?.completedAdventureIds ?? completedAdventureIds,
        resolvedDilemmaIds: overrides?.resolvedDilemmaIds ?? resolvedDilemmaIds,
        takenRoomItems: overrides?.takenRoomItems ?? takenRoomItems,
        shrineUsed: overrides?.shrineUsed ?? shrineUsed,
        bossDefeated: overrides?.bossDefeated ?? bossDefeated,
        combat: overrides && 'combat' in overrides ? (overrides.combat ?? null) : combat,
      };
    },
    [
      campaign,
      floorMap,
      currentRoom,
      player,
      completedQuestIds,
      unlockedAdventureIds,
      completedAdventureIds,
      resolvedDilemmaIds,
      takenRoomItems,
      shrineUsed,
      bossDefeated,
      combat,
    ]
  );

  const currentRoomSurvey = useMemo(() => {
    const ctx = getSurveyContext();
    return ctx ? buildRoomSurvey(ctx) : null;
  }, [getSurveyContext]);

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

  const getFallbackCampaign = (floorNum: number): GeneratedFloorCampaign => {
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
  };

  const fetchFloorCampaign = async (
    level: 1 | 2 | 3,
    pClass: PlayerClass,
    seed: string,
    complianceScore: number,
    relics: string[],
    backstory: string,
    isTwistRevealed: boolean
  ): Promise<GeneratedFloorCampaign> => {
    try {
      const response = await fetch(getApiEndpoint('/api/phenom/generate-floor'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level,
          playerClass: pClass,
          runSeed: seed,
          complianceScore,
          priorRelics: relics,
          backstory,
          twistRevealed: isTwistRevealed,
          modelPreference: settings.model,
        }),
      });
      const rawText = await response.text();
      const data = parseJsonSafe(rawText, response.status);
      if (!response.ok || !data || typeof data !== 'object' || !('quests' in data)) {
        return getFallbackCampaign(level);
      }
      return data as unknown as GeneratedFloorCampaign;
    } catch {
      return getFallbackCampaign(level);
    }
  };

  const handleStartNewRun = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (loadingFloor) return;
    setLoadingFloor(true);
    setApiError(null);

    const preset = CLASS_PRESETS[selectedClass];
    const seedToUse = runSeed.trim() || makeSeed();

    try {
      const floorCampaign = await fetchFloorCampaign(
        1,
        selectedClass,
        seedToUse,
        preset.compliance,
        [],
        preset.backstory,
        false
      );

      if (multiplayerClient.isConnected()) {
        multiplayerClient.sendSyncCampaign(floorCampaign, 1);
      }

      const initialRoom = HARD_MAPS[1].startRoomId;
      const startRoomObj = getRoomById(HARD_MAPS[1], initialRoom) || HARD_MAPS[1].rooms[0];
      const nextPlayerState: PlayerStats = {
        name: preset.label,
        playerClass: selectedClass,
        backstory: preset.backstory,
        drive: preset.drive,
        hp: preset.maxHp,
        maxHp: preset.maxHp,
        resolve: preset.maxResolve,
        maxResolve: preset.maxResolve,
        leverage: preset.leverage,
        complianceScore: preset.compliance,
        relics: [],
        inventory: [],
        keysOnFloor: 0,
      };
      const startCtx: RoomSurveyContext = {
        floorMap: HARD_MAPS[1],
        room: startRoomObj,
        campaign: floorCampaign,
        player: nextPlayerState,
        completedQuestIds: [],
        unlockedAdventureIds: [],
        completedAdventureIds: [],
        resolvedDilemmaIds: [],
        takenRoomItems: {},
        shrineUsed: false,
        bossDefeated: false,
        combat: null,
      };
      const startRoomFull = formatFullRoomDescription(startCtx);

      setCurrentLevel(1);
      setCampaign(floorCampaign);
      setPlayer(nextPlayerState);
      setCurrentRoomId(initialRoom);
      setVisitedRoomIds([initialRoom]);
      setCompletedQuestIds([]);
      setUnlockedAdventureIds([]);
      setCompletedAdventureIds([]);
      setResolvedDilemmaIds([]);
      setTakenRoomItems({});
      setShrineUsed(false);
      setBossDefeated(false);
      setTwistRevealed(false);
      setShowTwistBanner(false);
      setCombat(null);
      setTurnCounter(1);
      setChronicle([
        {
          id: 'init-1',
          turn: 1,
          kind: 'system',
          text: `Chronicle opened under cipher ${seedToUse} · You walk the vault as a ${preset.label}.`,
        },
        {
          id: 'init-drive',
          turn: 1,
          kind: 'narrative',
          text: `${preset.backstory} One vow holds you steady: ${preset.drive}`,
        },
        {
          id: 'init-2',
          turn: 1,
          kind: 'narrative',
          text: floorCampaign.entryNarrative,
        },
        {
          id: 'init-3',
          turn: 1,
          kind: 'quest',
          text: withRoomSurveyTail(
            `Your charge on Level 1: ${floorCampaign.overarchingGoal} You stand inside ${startRoomObj.name}. ${startRoomFull}`,
            startCtx
          ),
        },
      ]);
      setActiveTab('dungeon');
      setShowTitleSettings(false);
      setGameState('PLAYING');
      soundFx.playUnlock();
      if (settings.ambientMusic && !settings.muted) {
        soundFx.startAmbientMusic();
      }
      speakNarration(
        withRoomSurveyTail(
          `${preset.backstory} ${floorCampaign.entryNarrative} Your charge on Level 1: ${floorCampaign.overarchingGoal} You stand inside ${startRoomObj.name}. ${startRoomObj.description}`,
          startCtx
        ),
        true
      );
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'The vault doors remain fast.'
      );
    } finally {
      setLoadingFloor(false);
    }
  };

  const handleClearSavedRun = () => {
    voiceEngine.stopSpeech();
    soundFx.stopAmbientMusic();
    micControllerRef.current?.stop();
    localStorage.removeItem(STORAGE_KEY);
    setHasSavedRun(false);
    setTakenRoomItems({});
    setCombat(null);
    setCampaign(null);
    setTwistRevealed(false);
    setShowTwistBanner(false);
    setApiError(null);
    setRunSeed(makeSeed());
    setActiveTab('dungeon');
    setGameState('TITLE_MENU');
  };

  const moveDirection = useCallback(
    (dir: Direction) => {
      if (gameState !== 'PLAYING' || !campaign || combat || resolvingAdventure || loadingFloor) {
        return;
      }
      const currentCtx = getSurveyContext();
      const nextRoom = getAdjacentRoom(floorMap, currentRoom, dir);
      if (!nextRoom) {
        const baseMsg = `Solid plating blocks your path to the ${dir} out of ${currentRoom.name}.`;
        const msg = currentCtx ? withRoomSurveyTail(baseMsg, currentCtx) : baseMsg;
        appendLog('system', msg);
        speakNarration(msg, true);
        return;
      }

      if (nextRoom.kind === 'adventure' && nextRoom.adventureSlot !== undefined) {
        const adv = campaign.adventures[nextRoom.adventureSlot];
        if (adv && !unlockedAdventureIds.includes(adv.id)) {
          const reqQuest = campaign.quests.find((q) => q.id === adv.unlockedByQuestId);
          const baseMsg = `You press against the bulkhead to ${nextRoom.name}, yet its cipher holds fast. Fulfill "${reqQuest?.title || adv.unlockedByQuestId}" to break the seal.`;
          const msg = currentCtx ? withRoomSurveyTail(baseMsg, currentCtx) : baseMsg;
          appendLog('system', msg);
          speakNarration(msg, true);
          return;
        }
      }

      soundFx.playStep();
      setCurrentRoomId(nextRoom.id);
      multiplayerClient.sendMove(nextRoom.id, dir);
      setVisitedRoomIds((prev) =>
        prev.includes(nextRoom.id) ? prev : [...prev, nextRoom.id]
      );

      let nextCombat: ActiveCombatState | null = null;
      let bossMsg = '';
      if (nextRoom.kind === 'boss' && !bossDefeated) {
        const hasFloorRelic = campaign.adventures.some((a) =>
          completedAdventureIds.includes(a.id)
        );
        nextCombat = {
          bossName: campaign.boss.name,
          bossTitle: campaign.boss.title,
          hp: campaign.boss.maxHp,
          maxHp: campaign.boss.maxHp,
          attackPower: campaign.boss.attackPower,
          telegraphedIntent: 'heavy_strike',
          nashShieldActive: !hasFloorRelic,
          turnCount: 1,
        };
        setCombat(nextCombat);
        bossMsg = `${campaign.boss.name} bars your passage: "${campaign.boss.openingDialogue}"${
          hasFloorRelic
            ? ' The relic at your belt hums, shattering its Nash Shield before the first blow falls.'
            : ''
        }`;
        soundFx.playHit();
      }

      const nextCtx = getSurveyContext({ room: nextRoom, combat: nextCombat });
      const rawStepLine = `You stride ${dir} into [${nextRoom.code}] ${nextRoom.name}. ${nextRoom.description}`;
      const rawSpokenLine = `${nextRoom.name}. ${nextRoom.description}`;

      if (nextCombat && bossMsg) {
        appendLog('action', rawStepLine);
        const bossWithTail = nextCtx ? withRoomSurveyTail(bossMsg, nextCtx) : bossMsg;
        appendLog('combat', bossWithTail);
        const fullSpoken = nextCtx
          ? withRoomSurveyTail(`${rawSpokenLine} ${bossMsg}`, nextCtx)
          : `${rawSpokenLine} ${bossMsg}`;
        speakNarration(fullSpoken, true);
      } else {
        const stepWithTail = nextCtx ? withRoomSurveyTail(rawStepLine, nextCtx) : rawStepLine;
        const spokenWithTail = nextCtx
          ? withRoomSurveyTail(rawSpokenLine, nextCtx)
          : rawSpokenLine;
        appendLog('action', stepWithTail);
        speakNarration(spokenWithTail, true);
      }
    },
    [
      gameState,
      campaign,
      combat,
      resolvingAdventure,
      loadingFloor,
      floorMap,
      currentRoom,
      unlockedAdventureIds,
      bossDefeated,
      completedAdventureIds,
      getSurveyContext,
      appendLog,
      speakNarration,
    ]
  );

  // Keyboard navigation (Arrows / WASD on dungeon; V to toggle Mic; Escape to return to dungeon)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') return;
      if (e.key === 'Escape' && activeTab !== 'dungeon') {
        e.preventDefault();
        setActiveTab('dungeon');
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        void handleToggleMicRef.current();
        return;
      }
      if (activeTab !== 'dungeon') return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        moveDirection('N');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        moveDirection('S');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        moveDirection('E');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        moveDirection('W');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, activeTab, moveDirection]);

  const handleCompleteQuest = (questSlot: number) => {
    if (!campaign) return;
    const quest = campaign.quests[questSlot];
    if (!quest || completedQuestIds.includes(quest.id)) return;

    const nextCompleted = [...completedQuestIds, quest.id];
    const nextUnlocked =
      quest.unlocksAdventureId && !unlockedAdventureIds.includes(quest.unlocksAdventureId)
        ? [...unlockedAdventureIds, quest.unlocksAdventureId]
        : unlockedAdventureIds;

    setCompletedQuestIds(nextCompleted);
    multiplayerClient.sendCompleteQuest(quest.id, quest.unlocksAdventureId);
    setPlayer((p) => ({
      ...p,
      keysOnFloor: p.keysOnFloor + 1,
      leverage: p.leverage + quest.leverageReward,
    }));

    let unlockMsg = '';
    if (quest.unlocksAdventureId) {
      setUnlockedAdventureIds(nextUnlocked);
      const adv = campaign.adventures.find((a) => a.id === quest.unlocksAdventureId);
      if (adv) {
        const advRoom = getRoomById(floorMap, adv.roomId);
        unlockMsg = ` Farther down the vault, chamber [${advRoom?.code}] unseals, opening the path to "${adv.title}".`;
      }
    }

    soundFx.playUnlock();
    const rawQuestMsg = `${quest.title} fulfilled: ${quest.completionNarrative} You claim a Key Shard and gain ${quest.leverageReward} Leverage.${unlockMsg}`;
    const updatedCtx = getSurveyContext({
      completedQuestIds: nextCompleted,
      unlockedAdventureIds: nextUnlocked,
    });
    const questMsg = updatedCtx
      ? withRoomSurveyTail(rawQuestMsg, updatedCtx)
      : rawQuestMsg;
    appendLog('quest', questMsg);
    speakNarration(questMsg, true);
  };

  const handleResolveDilemma = (
    dilemma: GeneratedDilemma,
    playerMove: 'cooperate' | 'defect'
  ) => {
    if (resolvedDilemmaIds.includes(dilemma.id)) return;

    let entityMove: 'cooperate' | 'defect' = 'cooperate';
    if (dilemma.opponentStrategy === 'always_defect') {
      entityMove = 'defect';
    } else if (dilemma.opponentStrategy === 'grim_trigger') {
      entityMove = player.complianceScore < 0 ? 'defect' : 'cooperate';
    } else if (dilemma.opponentStrategy === 'tit_for_tat') {
      entityMove = player.complianceScore <= -2 ? 'defect' : 'cooperate';
    } else {
      entityMove =
        playerMove === 'cooperate' || player.leverage >= 6 ? 'cooperate' : 'defect';
    }

    const cell =
      playerMove === 'cooperate' && entityMove === 'cooperate'
        ? dilemma.matrix.coopCoop
        : playerMove === 'cooperate' && entityMove === 'defect'
          ? dilemma.matrix.coopDefect
          : playerMove === 'defect' && entityMove === 'cooperate'
            ? dilemma.matrix.defectCoop
            : dilemma.matrix.defectDefect;

    const newHp = Math.min(player.maxHp, Math.max(0, player.hp + cell.hpDelta));
    const newResolve = Math.min(
      player.maxResolve,
      Math.max(0, player.resolve + cell.resolveDelta)
    );
    const newLeverage = Math.max(0, player.leverage + cell.leverageDelta);
    const complianceShift = playerMove === 'cooperate' ? 1 : -1;

    setPlayer((p) => ({
      ...p,
      hp: newHp,
      resolve: newResolve,
      leverage: newLeverage,
      complianceScore: p.complianceScore + complianceShift,
    }));
    const nextResolved = [...resolvedDilemmaIds, dilemma.id];
    setResolvedDilemmaIds(nextResolved);

    if (cell.hpDelta < 0) soundFx.playHit();
    else soundFx.playUnlock();

    const rawDilemmaSpoken = `At ${dilemma.title}, you choose to ${playerMove}, while ${dilemma.opponentName} chooses to ${entityMove}. ${cell.summary}`;
    const rawDilemmaLog = `${rawDilemmaSpoken} (${cell.hpDelta >= 0 ? '+' : ''}${cell.hpDelta} HP, ${cell.resolveDelta >= 0 ? '+' : ''}${cell.resolveDelta} Resolve, ${cell.leverageDelta >= 0 ? '+' : ''}${cell.leverageDelta} Leverage).`;
    const updatedCtx = getSurveyContext({ resolvedDilemmaIds: nextResolved });
    const dilemmaSpoken = updatedCtx
      ? withRoomSurveyTail(rawDilemmaSpoken, updatedCtx)
      : rawDilemmaSpoken;
    const dilemmaLog = updatedCtx
      ? withRoomSurveyTail(rawDilemmaLog, updatedCtx)
      : rawDilemmaLog;

    appendLog('dilemma', dilemmaLog);
    speakNarration(dilemmaSpoken, true);

    if (newHp <= 0) {
      setGameState('GAME_OVER');
    }
  };

  const handleAdventureChoice = async (
    adventureSlot: number,
    choiceId: string
  ) => {
    if (!campaign || resolvingAdventure) return;
    const adv = campaign.adventures[adventureSlot];
    const choice = adv?.choices.find((c) => c.id === choiceId);
    if (!adv || !choice || completedAdventureIds.includes(adv.id)) return;

    setResolvingAdventure(true);
    setApiError(null);

    try {
      const response = await fetch(getApiEndpoint('/api/phenom/resolve-adventure'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: currentLevel,
          playerClass: player.playerClass,
          adventureTitle: adv.title,
          premise: adv.premise,
          chosenLabel: choice.label,
          approach: choice.approach,
          rewardRelic: adv.rewardRelic,
          complianceScore: player.complianceScore,
          backstory: player.backstory,
          twistRevealed,
          modelPreference: settings.model,
        }),
      });
      const rawText = await response.text();
      const data = parseJsonSafe(rawText, response.status);
      if (!response.ok) {
        throw new Error(
          typeof data.error === 'string'
            ? data.error
            : 'The hidden chamber resists your attempt.'
        );
      }

      const hpDelta = Number(data.hpDelta) || 0;
      const resolveDelta = Number(data.resolveDelta) || 0;
      const leverageDelta = Number(data.leverageDelta) || 4;
      const complianceDelta = Number(data.complianceDelta) || 0;

      const nextHp = Math.min(player.maxHp, Math.max(1, player.hp + hpDelta));
      setPlayer((p) => ({
        ...p,
        hp: nextHp,
        resolve: Math.min(p.maxResolve, Math.max(0, p.resolve + resolveDelta)),
        leverage: Math.max(0, p.leverage + leverageDelta),
        complianceScore: p.complianceScore + complianceDelta,
        relics: p.relics.includes(adv.rewardRelic)
          ? p.relics
          : [...p.relics, adv.rewardRelic],
      }));
      const nextCompletedAdvs = [...completedAdventureIds, adv.id];
      setCompletedAdventureIds(nextCompletedAdvs);
      soundFx.playUnlock();

      const rawAdvMsg = `${adv.title}: ${data.outcomeNarrative} You stow ${adv.rewardRelic} in your satchel—${adv.bossVulnerabilityNote}`;
      const updatedCtx = getSurveyContext({ completedAdventureIds: nextCompletedAdvs });
      const advMsg = updatedCtx ? withRoomSurveyTail(rawAdvMsg, updatedCtx) : rawAdvMsg;
      appendLog('quest', advMsg);
      speakNarration(advMsg, true);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'The chamber stays silent.'
      );
    } finally {
      setResolvingAdventure(false);
    }
  };

  const handleUseShrine = () => {
    if (shrineUsed) return;
    setShrineUsed(true);
    setPlayer((p) => ({
      ...p,
      hp: Math.min(p.maxHp, p.hp + 18),
      resolve: Math.min(p.maxResolve, p.resolve + 10),
    }));
    soundFx.playUnlock();
    const updatedCtx = getSurveyContext({ shrineUsed: true });
    const rawShrineMsg =
      'Coolant mists settle over your wounds as the Calibration Dispenser restores 18 HP and 10 Resolve.';
    const rawShrineSpoken =
      'Coolant mists settle over your wounds as the Calibration Dispenser restores eighteen vitality and ten resolve.';
    appendLog(
      'action',
      updatedCtx ? withRoomSurveyTail(rawShrineMsg, updatedCtx) : rawShrineMsg
    );
    speakNarration(
      updatedCtx ? withRoomSurveyTail(rawShrineSpoken, updatedCtx) : rawShrineSpoken,
      true
    );
  };

  const handleTakeRoomItem = (requestedItem: string) => {
    if (!campaign) return;
    const takenForRoom = takenRoomItems[currentRoom.id] || [];
    const takenSet = new Set(takenForRoom.map((t) => t.toLowerCase()));
    const availableItems = (currentRoom.takeableItems || []).filter(
      (item) => Boolean(item) && !takenSet.has(item.toLowerCase())
    );

    const needle = requestedItem.trim().toLowerCase();
    let matchedItem = availableItems.find((item) => item.toLowerCase() === needle);

    if (!matchedItem && needle) {
      matchedItem = availableItems.find(
        (item) =>
          item.toLowerCase().includes(needle) || needle.includes(item.toLowerCase())
      );
    }

    if (!matchedItem && needle) {
      const stopWords = new Set([
        'a',
        'an',
        'the',
        'my',
        'in',
        'into',
        'to',
        'of',
        'on',
        'pick',
        'up',
        'take',
        'grab',
        'get',
        'put',
        'collect',
        'stow',
        'inventory',
        'satchel',
        'item',
        'it',
        'that',
        'this',
      ]);
      const queryTokens = needle
        .split(/[^a-z0-9]+/)
        .filter((tok) => tok.length >= 2 && !stopWords.has(tok));
      if (queryTokens.length > 0) {
        matchedItem = availableItems.find((item) => {
          const itemLower = item.toLowerCase();
          return queryTokens.some((tok) => itemLower.includes(tok));
        });
      } else if (availableItems.length === 1) {
        matchedItem = availableItems[0];
      }
    } else if (!matchedItem && availableItems.length === 1) {
      matchedItem = availableItems[0];
    }

    if (!matchedItem) {
      const currentCtx = getSurveyContext();
      const baseMsg =
        availableItems.length === 0 && takenForRoom.length > 0
          ? 'You have already gathered every portable item from this chamber into your satchel.'
          : 'There is no loose item matching that here that you can stow in your satchel.';
      const msg = currentCtx ? withRoomSurveyTail(baseMsg, currentCtx) : baseMsg;
      appendLog('system', msg);
      speakNarration(msg, true);
      return;
    }

    const nextTakenMap: Record<string, string[]> = {
      ...takenRoomItems,
      [currentRoom.id]: [...takenForRoom, matchedItem],
    };
    const nextInventory = player.inventory.includes(matchedItem)
      ? player.inventory
      : [...player.inventory, matchedItem];
    const nextPlayer: PlayerStats = {
      ...player,
      inventory: nextInventory,
    };

    setTakenRoomItems(nextTakenMap);
    setPlayer(nextPlayer);
    multiplayerClient.sendTakeItem(currentRoom.code, matchedItem);
    soundFx.playUnlock();

    const updatedCtx = getSurveyContext({
      takenRoomItems: nextTakenMap,
      player: nextPlayer,
    });
    const baseMsg = `You pick up ${matchedItem} and stow it in your satchel.`;
    const takeMsg = updatedCtx ? withRoomSurveyTail(baseMsg, updatedCtx) : baseMsg;
    appendLog('action', takeMsg);
    speakNarration(takeMsg, true);
  };

  const handleCombatAction = (
    action: 'strike' | 'analyze' | 'leverage' | 'guard'
  ) => {
    if (!combat || !campaign) return;

    const preset = CLASS_PRESETS[player.playerClass];
    let bossHp = combat.hp;
    let shieldUp = combat.nashShieldActive;
    let playerHp = player.hp;
    let playerResolve = player.resolve;
    let playerLeverage = player.leverage;
    let stunned = false;
    let guarding = false;

    const logParts: string[] = [];

    if (action === 'strike') {
      const baseDmg = 9 + preset.attackBonus + Math.floor(Math.random() * 4);
      const finalDmg = shieldUp ? Math.max(4, Math.floor(baseDmg * 0.6)) : baseDmg;
      bossHp = Math.max(0, bossHp - finalDmg);
      logParts.push(
        `You strike ${combat.bossName} for ${finalDmg} damage${
          shieldUp ? ', though its Nash Shield blunts the impact' : ''
        }.`
      );
    } else if (action === 'analyze') {
      if (playerResolve < 4) return;
      playerResolve -= 4;
      const dmg = 11 + (player.playerClass === 'cryptographer' ? 5 : 2);
      bossHp = Math.max(0, bossHp - dmg);
      shieldUp = false;
      logParts.push(
        `You spend 4 Resolve to read its payoff flaw—shattering its Nash Shield and dealing ${dmg} damage.`
      );
    } else if (action === 'leverage') {
      if (playerLeverage < 5) return;
      playerLeverage -= 5;
      const dmg = 15 + preset.attackBonus;
      bossHp = Math.max(0, bossHp - dmg);
      shieldUp = false;
      stunned = true;
      logParts.push(
        `You call in 5 Leverage! ${combat.bossName}'s commitment buckles for ${dmg} piercing damage, leaving it stunned.`
      );
    } else if (action === 'guard') {
      guarding = true;
      playerHp = Math.min(player.maxHp, playerHp + 7);
      playerResolve = Math.min(player.maxResolve, playerResolve + 4);
      logParts.push(
        'You steady your stance and catch your breath (+7 HP, +4 Resolve, bracing against the coming blow).'
      );
    }

    if (bossHp <= 0) {
      setPlayer((p) => ({
        ...p,
        hp: playerHp,
        resolve: playerResolve,
        leverage: playerLeverage + 6,
      }));
      setCombat(null);
      setBossDefeated(true);
      soundFx.playVictory();
      const rawBossKillMsg = `${logParts.join(' ')} ${combat.bossName} falls silent! ${campaign.boss.defeatText} You salvage 6 Leverage from its core.`;
      const updatedCtx = getSurveyContext({ combat: null, bossDefeated: true });
      const bossKillMsg = updatedCtx
        ? withRoomSurveyTail(rawBossKillMsg, updatedCtx)
        : rawBossKillMsg;
      appendLog('combat', bossKillMsg);
      speakNarration(bossKillMsg, true);
      return;
    }

    if (stunned) {
      logParts.push(`${combat.bossName} reels in silence, unable to strike back.`);
    } else {
      let incoming = combat.attackPower;
      if (combat.telegraphedIntent === 'heavy_strike') {
        incoming += 4;
      } else if (combat.telegraphedIntent === 'logic_trap') {
        incoming = Math.max(4, incoming - 2);
        playerResolve = Math.max(0, playerResolve - 3);
      } else {
        incoming = Math.max(3, incoming - 3);
        shieldUp = true;
      }

      if (guarding) {
        incoming = Math.max(2, Math.floor(incoming * 0.45));
      }

      playerHp = Math.max(0, playerHp - incoming);
      logParts.push(
        `${combat.bossName} answers with a ${combat.telegraphedIntent.replace(/_/g, ' ')} for ${incoming} damage.`
      );
    }

    const intents: Array<ActiveCombatState['telegraphedIntent']> = [
      'heavy_strike',
      'logic_trap',
      'guard_matrix',
    ];
    const nextIntent = intents[(combat.turnCount + 1) % intents.length];
    const nextCombatState: ActiveCombatState = {
      ...combat,
      hp: bossHp,
      nashShieldActive: shieldUp,
      telegraphedIntent: nextIntent,
      turnCount: combat.turnCount + 1,
    };

    setPlayer((p) => ({
      ...p,
      hp: playerHp,
      resolve: playerResolve,
      leverage: playerLeverage,
    }));
    setCombat(nextCombatState);
    soundFx.playHit();
    const rawCombatTurnMsg = logParts.join(' ');
    const updatedCtx = getSurveyContext({ combat: nextCombatState });
    const combatTurnMsg = updatedCtx
      ? withRoomSurveyTail(rawCombatTurnMsg, updatedCtx)
      : rawCombatTurnMsg;
    appendLog('combat', combatTurnMsg);
    speakNarration(combatTurnMsg, true);

    if (playerHp <= 0) {
      setGameState('GAME_OVER');
    }
  };

  const handleUseGateway = async () => {
    if (!campaign || !bossDefeated || player.keysOnFloor < floorMap.requiredKeysForGateway) {
      return;
    }

    if (currentLevel === 3) {
      soundFx.playVictory();
      localStorage.removeItem(STORAGE_KEY);
      setHasSavedRun(false);
      setGameState('VICTORY');
      const defiant = player.complianceScore < 0;
      speakNarration(
        defiant
          ? 'You shatter your own audit key inside the Core, crippling the Phenom Protocol and carrying Elena’s final records back into open air.'
          : 'You hold the equilibrium path across the Extraction Gate, emerging with Elena’s archive intact as the silent ledger ticks beneath your boots.',
        true
      );
      return;
    }

    const nextLevel = (currentLevel + 1) as 2 | 3;
    const willRevealTwist = twistRevealed || nextLevel === 3;
    setLoadingFloor(true);
    setApiError(null);

    try {
      const nextCampaign = await fetchFloorCampaign(
        nextLevel,
        player.playerClass,
        runSeed,
        player.complianceScore,
        player.relics,
        player.backstory,
        willRevealTwist
      );
      const nextFloorMap = HARD_MAPS[nextLevel];
      const nextStart = nextFloorMap.startRoomId;
      const nextStartRoom = getRoomById(nextFloorMap, nextStart) || nextFloorMap.rooms[0];
      const nextFloorPlayer = { ...player, keysOnFloor: 0 };
      const nextFloorCtx: RoomSurveyContext = {
        floorMap: nextFloorMap,
        room: nextStartRoom,
        campaign: nextCampaign,
        player: nextFloorPlayer,
        completedQuestIds: [],
        unlockedAdventureIds: [],
        completedAdventureIds: [],
        resolvedDilemmaIds: [],
        takenRoomItems,
        shrineUsed: false,
        bossDefeated: false,
        combat: null,
      };

      setCurrentLevel(nextLevel);
      setCampaign(nextCampaign);
      setPlayer(nextFloorPlayer);
      setCurrentRoomId(nextStart);
      setVisitedRoomIds([nextStart]);
      setCompletedQuestIds([]);
      setUnlockedAdventureIds([]);
      setCompletedAdventureIds([]);
      setResolvedDilemmaIds([]);
      setShrineUsed(false);
      setBossDefeated(false);
      setCombat(null);
      if (nextLevel === 3) {
        setTwistRevealed(true);
        setShowTwistBanner(true);
      }
      soundFx.playUnlock();
      const twistLine =
        'As the Level 2 seal parts and the lift drops into the Core, the vault manifest unspools across the bulkhead glass. Every Key Shard you claimed and every Warden you silenced on Levels 1 and 2 stamped your sworn Oversight cipher onto the Phenom Protocol’s deterrence ledger. You were never dismantling the machine—your descent was the final verification pass arming it, and Elena sabotaged Level 3 specifically to stop an Auditor from completing the seal.';
      if (nextLevel === 3) {
        appendLog('dilemma', twistLine);
      }
      appendLog(
        'narrative',
        `The gateway elevator lowers you onto Level ${nextLevel}. ${nextCampaign.entryNarrative} You step into [${nextStartRoom.code}] ${nextStartRoom.name}. ${nextStartRoom.description}`
      );
      appendLog(
        'quest',
        withRoomSurveyTail(
          `Your charge on Level ${nextLevel}: ${nextCampaign.overarchingGoal}`,
          nextFloorCtx
        )
      );
      speakNarration(
        withRoomSurveyTail(
          nextLevel === 3
            ? `${twistLine} ${nextCampaign.entryNarrative} Your charge on Level 3: ${nextCampaign.overarchingGoal} You stand in ${nextStartRoom.name}. ${nextStartRoom.description}`
            : `You descend to Level ${nextLevel}. ${nextCampaign.entryNarrative} Your charge: ${nextCampaign.overarchingGoal} You stand in ${nextStartRoom.name}. ${nextStartRoom.description}`,
          nextFloorCtx
        ),
        true
      );
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'The descent shaft refuses to open.'
      );
    } finally {
      setLoadingFloor(false);
    }
  };

  const submitPlayerCommand = async (rawInput: string) => {
    const raw = rawInput.trim();
    if (!raw || interpretingInput || !campaign) return;
    setCommandInput('');
    setApiError(null);

    const lower = raw.toLowerCase();
    if (
      activeTab !== 'dungeon' &&
      ['back', 'return', 'exit', 'close', 'leave'].includes(lower)
    ) {
      setActiveTab('dungeon');
      const currentCtx = getSurveyContext();
      const baseMsg = `You return your focus to ${currentRoom.name}.`;
      const msg = currentCtx ? withRoomSurveyTail(baseMsg, currentCtx) : baseMsg;
      appendLog('action', msg);
      speakNarration(msg, true);
      return;
    }
    // Instant single-letter compass shortcuts for brisk movement
    if (lower === 'n') {
      if (activeTab !== 'dungeon') setActiveTab('dungeon');
      moveDirection('N');
      return;
    }
    if (lower === 's') {
      if (activeTab !== 'dungeon') setActiveTab('dungeon');
      moveDirection('S');
      return;
    }
    if (lower === 'e') {
      if (activeTab !== 'dungeon') setActiveTab('dungeon');
      moveDirection('E');
      return;
    }
    if (lower === 'w') {
      if (activeTab !== 'dungeon') setActiveTab('dungeon');
      moveDirection('W');
      return;
    }

    appendLog('system', `You say: "${raw}"`);
    setInterpretingInput(true);

    try {
      const adjacentRooms = (['N', 'S', 'E', 'W'] as Direction[])
        .map((dir) => {
          const adj = getAdjacentRoom(floorMap, currentRoom, dir);
          if (!adj) return null;
          let locked = false;
          if (adj.kind === 'adventure' && adj.adventureSlot !== undefined) {
            const adv = campaign.adventures[adj.adventureSlot];
            locked = adv ? !unlockedAdventureIds.includes(adv.id) : true;
          } else if (adj.kind === 'gateway') {
            locked = !bossDefeated || player.keysOnFloor < floorMap.requiredKeysForGateway;
          }
          return {
            direction: dir,
            code: adj.code,
            name: adj.name,
            kind: adj.kind,
            locked,
          };
        })
        .filter(Boolean);

      const activeQuestObj =
        currentRoom.kind === 'quest' && currentRoom.questSlot !== undefined
          ? campaign.quests[currentRoom.questSlot]
          : null;
      const activeDilemmaObj =
        currentRoom.kind === 'dilemma' &&
        currentRoom.dilemmaSlot !== undefined &&
        !resolvedDilemmaIds.includes(campaign.dilemmas[currentRoom.dilemmaSlot]?.id || '')
          ? campaign.dilemmas[currentRoom.dilemmaSlot]
          : null;
      const activeAdventureObj =
        currentRoom.kind === 'adventure' && currentRoom.adventureSlot !== undefined
          ? campaign.adventures[currentRoom.adventureSlot]
          : null;

      const currentCtx = getSurveyContext();
      const liveSurvey = currentCtx ? buildRoomSurvey(currentCtx) : null;

      const response = await fetch(getApiEndpoint('/api/phenom/interpret-input'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerInput: raw,
          modelPreference: settings.model,
          context: {
            activeTab,
            level: currentLevel,
            floorSubtitle: campaign.floorSubtitle,
            overarchingGoal: campaign.overarchingGoal,
            currentRoom: {
              id: currentRoom.id,
              code: currentRoom.code,
              name: currentRoom.name,
              kind: currentRoom.kind,
              description: currentRoom.description,
              takeableItems: liveSurvey?.takeableItems ?? [],
              pointsOfInterest:
                liveSurvey?.pointsOfInterest ?? currentRoom.pointsOfInterest,
              usableItems: liveSurvey?.usableItems ?? [],
              pathwaysSummary: liveSurvey?.pathwaysSummary ?? '',
              exits: currentRoom.exits,
              adjacentRooms,
            },
            player: {
              name: player.name,
              backstory: player.backstory,
              drive: player.drive,
              hp: player.hp,
              maxHp: player.maxHp,
              resolve: player.resolve,
              maxResolve: player.maxResolve,
              leverage: player.leverage,
              keysOnFloor: player.keysOnFloor,
              requiredKeys: floorMap.requiredKeysForGateway,
              complianceScore: player.complianceScore,
              relics: player.relics,
              inventory: player.inventory,
            },
            twistRevealed,
            activeQuest: activeQuestObj
              ? {
                  title: activeQuestObj.title,
                  objective: activeQuestObj.objective,
                  challengePrompt: activeQuestObj.challengePrompt,
                  actionLabel: activeQuestObj.actionLabel,
                  completed: completedQuestIds.includes(activeQuestObj.id),
                }
              : null,
            activeDilemma: activeDilemmaObj
              ? {
                  title: activeDilemmaObj.title,
                  gameTheoryType: activeDilemmaObj.gameTheoryType,
                  opponentName: activeDilemmaObj.opponentName,
                  scenarioText: activeDilemmaObj.scenarioText,
                  cooperateLabel: activeDilemmaObj.cooperateLabel,
                  defectLabel: activeDilemmaObj.defectLabel,
                }
              : null,
            activeAdventure: activeAdventureObj
              ? {
                  title: activeAdventureObj.title,
                  premise: activeAdventureObj.premise,
                  choices: activeAdventureObj.choices,
                  completed: completedAdventureIds.includes(activeAdventureObj.id),
                }
              : null,
            activeCombat: combat
              ? {
                  bossName: combat.bossName,
                  hp: combat.hp,
                  maxHp: combat.maxHp,
                  nashShieldActive: combat.nashShieldActive,
                  telegraphedIntent: combat.telegraphedIntent,
                }
              : null,
            shrineAvailable: currentRoom.kind === 'shrine' && !shrineUsed,
            gatewayReady:
              currentRoom.kind === 'gateway' &&
              bossDefeated &&
              player.keysOnFloor >= floorMap.requiredKeysForGateway,
            bossDefeated,
            recentChronicle: chronicle.slice(-4).map((c) => c.text),
          },
        }),
      });

      const rawText = await response.text();
      const parsed = parseJsonSafe(rawText, response.status);
      if (!response.ok) {
        throw new Error(
          typeof parsed.error === 'string'
            ? parsed.error
            : 'The chronicle stirs but cannot decipher your intent.'
        );
      }

      const intent = String(parsed.intent || 'narrate');
      const rawNarration = String(parsed.narratorResponse || '');
      const narration = currentCtx
        ? withRoomSurveyTail(
            rawNarration || `You pause inside ${currentRoom.name} and take stock of the chamber.`,
            currentCtx
          )
        : rawNarration;
      const parsedDirection = String(parsed.direction || '').toUpperCase();
      const parsedCombatAction = String(parsed.combatAction || '');
      const parsedTab = String(parsed.tab || '');

      if (intent === 'move' && ['N', 'S', 'E', 'W'].includes(parsedDirection)) {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        if (combat) {
          const baseBlocked = `${combat.bossName} blocks every exit until the duel is settled.`;
          const blockedMsg = currentCtx
            ? withRoomSurveyTail(baseBlocked, currentCtx)
            : baseBlocked;
          appendLog('combat', blockedMsg);
          speakNarration(blockedMsg, true);
        } else {
          moveDirection(parsedDirection as Direction);
        }
      } else if (intent === 'take_item') {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        handleTakeRoomItem(String(parsed.takenItem || raw));
      } else if (
        intent === 'complete_quest' &&
        activeQuestObj &&
        !completedQuestIds.includes(activeQuestObj.id)
      ) {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        handleCompleteQuest(activeQuestObj.slotIndex);
      } else if (intent === 'use_shrine' && currentRoom.kind === 'shrine' && !shrineUsed) {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        handleUseShrine();
      } else if (
        intent === 'resolve_dilemma' &&
        activeDilemmaObj &&
        (parsed.dilemmaMove === 'cooperate' || parsed.dilemmaMove === 'defect')
      ) {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        handleResolveDilemma(activeDilemmaObj, parsed.dilemmaMove);
      } else if (
        intent === 'choose_adventure' &&
        activeAdventureObj &&
        !completedAdventureIds.includes(activeAdventureObj.id)
      ) {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        const matchedChoice =
          activeAdventureObj.choices.find((c) => c.id === parsed.adventureChoiceId) ||
          activeAdventureObj.choices[0];
        if (matchedChoice) {
          await handleAdventureChoice(activeAdventureObj.slotIndex, matchedChoice.id);
        } else if (narration) {
          appendLog('narrative', narration);
          speakNarration(narration, true);
        }
      } else if (
        intent === 'combat_action' &&
        combat &&
        ['strike', 'analyze', 'leverage', 'guard'].includes(parsedCombatAction)
      ) {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        handleCombatAction(
          parsedCombatAction as 'strike' | 'analyze' | 'leverage' | 'guard'
        );
      } else if (intent === 'use_gateway' && currentRoom.kind === 'gateway') {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        await handleUseGateway();
      } else if (
        intent === 'open_tab' &&
        ['dungeon', 'quests', 'codex', 'settings'].includes(parsedTab)
      ) {
        if (narration) {
          appendLog('narrative', narration);
          speakNarration(narration, true);
        }
        setActiveTab(parsedTab as WorkspaceTab);
      } else if (narration) {
        appendLog('narrative', narration);
        speakNarration(narration, true);
      }
    } catch (err) {
      const baseErr =
        err instanceof Error ? err.message : 'Static clouds the vault chronicle.';
      const currentCtx = getSurveyContext();
      const errMsg = currentCtx ? withRoomSurveyTail(baseErr, currentCtx) : baseErr;
      appendLog('system', errMsg);
      speakNarration(errMsg, true);
    } finally {
      setInterpretingInput(false);
    }
  };

  submitCommandRef.current = submitPlayerCommand;

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitPlayerCommand(commandInput);
  };

  const openMicrophone = useCallback(async () => {
    if (
      micControllerRef.current ||
      isListening ||
      transcribingVoice ||
      interpretingInput
    ) {
      return;
    }

    voiceEngine.stopSpeech();
    setApiError(null);
    setMicFrameBlocked(false);

    const controller = await startMicCapture({
      autoStopOnSilence: settings.autoStopMic || settings.handsFreeVoice,
      onLevel: (lvl) => setMicLevel(lvl),
      onError: (msg, blockedByFramePolicy) => {
        setIsListening(false);
        setMicLevel(0);
        micControllerRef.current = null;
        handsFreeArmedRef.current = false;
        setMicFrameBlocked(Boolean(blockedByFramePolicy));
        setApiError(msg);
        appendLog('system', msg);
      },
      onAudioCaptured: async (audioBase64, mimeType) => {
        setIsListening(false);
        setMicLevel(0);
        micControllerRef.current = null;
        setTranscribingVoice(true);

        try {
          const response = await fetch(getApiEndpoint('/api/phenom/transcribe'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64, mimeType }),
          });
          const rawText = await response.text();
          const data = parseJsonSafe(rawText, response.status);
          if (!response.ok) {
            throw new Error(
              typeof data.error === 'string'
                ? data.error
                : 'The vault microphone caught only silence.'
            );
          }
          if (typeof data.transcript === 'string' && data.transcript.trim()) {
            await submitCommandRef.current(data.transcript);
          }
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'The vault microphone could not discern your words.';
          setApiError(msg);
          appendLog('system', msg);
        } finally {
          setTranscribingVoice(false);
        }
      },
    });

    if (controller) {
      micControllerRef.current = controller;
      setIsListening(true);
    }
  }, [
    isListening,
    transcribingVoice,
    interpretingInput,
    settings.autoStopMic,
    settings.handsFreeVoice,
    appendLog,
  ]);

  const handleToggleMic = useCallback(async () => {
    if (transcribingVoice || interpretingInput) return;

    if (isListening) {
      handsFreeArmedRef.current = false;
      micControllerRef.current?.stop();
      micControllerRef.current = null;
      return;
    }

    if (settings.handsFreeVoice) {
      handsFreeArmedRef.current = true;
    }
    await openMicrophone();
  }, [
    transcribingVoice,
    interpretingInput,
    isListening,
    settings.handsFreeVoice,
    openMicrophone,
  ]);

  const handleToggleMicRef = useRef(handleToggleMic);
  handleToggleMicRef.current = handleToggleMic;

  const handleToggleHandsFree = () => {
    const next = !settings.handsFreeVoice;
    setSettings((s) => ({ ...s, handsFreeVoice: next }));
    if (next) {
      handsFreeArmedRef.current = true;
      if (!isSpeaking && !isListening && !transcribingVoice && !interpretingInput) {
        void openMicrophone();
      }
    } else {
      handsFreeArmedRef.current = false;
      if (isListening) {
        micControllerRef.current?.stop();
        micControllerRef.current = null;
      }
    }
  };

  // Continuous hands-free loop: after the narrator finishes speaking, re-open the mic
  useEffect(() => {
    if (
      !settings.handsFreeVoice ||
      !handsFreeArmedRef.current ||
      gameState !== 'PLAYING' ||
      isSpeaking ||
      isListening ||
      transcribingVoice ||
      interpretingInput ||
      loadingFloor ||
      resolvingAdventure
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void openMicrophone();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [
    settings.handsFreeVoice,
    gameState,
    isSpeaking,
    isListening,
    transcribingVoice,
    interpretingInput,
    loadingFloor,
    resolvingAdventure,
    openMicrophone,
  ]);

  const handleReadLatestAloud = () => {
    if (isSpeaking) {
      voiceEngine.stopSpeech();
      return;
    }
    const latestSpoken = [...chronicle]
      .reverse()
      .find((c) => c.kind !== 'system' || !c.text.startsWith('You say:'));
    const currentCtx = getSurveyContext();
    const baseText =
      latestSpoken?.text ||
      (currentCtx
        ? `${currentRoom.name}. ${formatFullRoomDescription(currentCtx)}`
        : `${currentRoom.name}. ${currentRoom.description}`);
    const textToRead = currentCtx ? withRoomSurveyTail(baseText, currentCtx) : baseText;
    if (settings.muted) {
      setSettings((s) => ({ ...s, muted: false, voiceNarration: true }));
    } else if (!settings.voiceNarration) {
      setSettings((s) => ({ ...s, voiceNarration: true }));
    }
    voiceEngine.enqueueSpeech(
      textToRead,
      settings.narratorVoice,
      true,
      settings.voiceEngineMode
    );
  };

  const alignmentLabel =
    player.complianceScore >= 2
      ? 'Compliant'
      : player.complianceScore <= -2
        ? 'Defiant'
        : 'Balanced';

  // ==================== TITLE MENU ====================
  if (gameState === 'TITLE_MENU') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <header className="border-b border-slate-800 bg-slate-950">
          <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setShowTitleSettings(false)}
              className="text-lg font-display font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            >
              The Phenom Protocol
            </button>

            <nav className="flex items-center gap-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => setShowTitleSettings(false)}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !showTitleSettings
                    ? 'border-emerald-400 text-slate-50'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                Threshold
              </button>
              <button
                type="button"
                onClick={() => setShowTitleSettings(true)}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showTitleSettings
                    ? 'border-emerald-400 text-slate-50'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                Settings
              </button>
            </nav>
          </div>
        </header>

        <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-12 flex items-center">
          {showTitleSettings ? (
            <div className="w-full">
              <SettingsView
                settings={settings}
                hasSavedRun={hasSavedRun}
                onUpdateSettings={setSettings}
                onClearSavedRun={handleClearSavedRun}
                onBack={() => setShowTitleSettings(false)}
              />
            </div>
          ) : (
            <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-5">
                <div className="text-xs font-mono text-emerald-400">
                  Three Sealed Vaults · Shifting Ciphers
                </div>
                <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-50 text-balance">
                  Walk the Hard Maps Before the Phenom Protocol Closes Its Ledger
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">
                  You stand above three locked underground levels carved into fixed steel chambers. Every descent weaves new quests, sealed side adventures, strategic dilemmas, and guardians bartering for your compliance. Claim two Key Shards on each floor, break the Arbiter guarding the Gateway, and surface with the truth.
                </p>
                <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-mono text-amber-400">
                    Dossier · {CLASS_PRESETS[selectedClass].label}
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {CLASS_PRESETS[selectedClass].backstory}
                  </p>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    <span className="text-slate-200 font-medium">Drive: </span>
                    {CLASS_PRESETS[selectedClass].drive}
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleStartNewRun}
                className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5"
              >
                <div>
                  <h2 className="text-base font-semibold text-slate-100">
                    Choose Your Mantle
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Select how you step across the airlock threshold, or tune your vault core in Settings.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {(Object.keys(CLASS_PRESETS) as PlayerClass[]).map((cls) => {
                    const info = CLASS_PRESETS[cls];
                    const active = selectedClass === cls;
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => setSelectedClass(cls)}
                        className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-950/30'
                            : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-sm font-medium text-slate-100">
                          <span>{info.label}</span>
                          <span className="text-xs font-mono tabular-nums text-slate-400">
                            HP {info.maxHp} · Res {info.maxResolve} · Lev {info.leverage}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{info.subtitle}</p>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label
                    htmlFor="run-seed"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Vault Cipher Seed
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="run-seed"
                      type="text"
                      value={runSeed}
                      onChange={(e) => setRunSeed(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm font-mono bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setRunSeed(makeSeed())}
                      className="px-3 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Randomize
                    </button>
                  </div>
                </div>

                {apiError && (
                  <div className="flex items-start gap-2.5 text-xs text-rose-200 bg-rose-950/60 border border-rose-800 rounded-lg p-3">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{apiError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loadingFloor}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 rounded-lg transition-colors cursor-pointer"
                >
                  {loadingFloor && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {loadingFloor ? 'Unsealing Level 1...' : 'Start Game'}
                  </span>
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    );
  }

  // ==================== VICTORY / GAME OVER ====================
  if (gameState === 'VICTORY' || gameState === 'GAME_OVER') {
    const won = gameState === 'VICTORY';
    const defiantEnding = player.complianceScore < 0;
    const victoryTitle = defiantEnding
      ? 'You Shatter Your Own Audit Key'
      : 'You Emerge as the Ledger’s Living Witness';
    const victoryBody = defiantEnding
      ? `Even after learning your earlier Key Shards helped arm the Phenom Protocol, you refused the trap—burning your Oversight cipher inside the Core with ${player.relics.length} salvaged relics and carrying Elena's final records back into open air.`
      : `Even after discovering your own audit sealed the Phenom Protocol's terms, you held an equilibrium path—crossing the Extraction Gate with ${player.relics.length} relics and Elena's archive intact while the silent ledger ticks beneath your boots.`;

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-6">
        <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-xl p-8 space-y-5">
          <div
            className={`text-xs font-mono ${
              won ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {won
              ? defiantEnding
                ? 'DEFIANT SEVERANCE COMPLETE'
                : 'COMPLIANT EXTRACTION COMPLETE'
              : 'CHRONICLE SEVERED'}
          </div>
          <h1 className="text-2xl font-semibold text-slate-50">
            {won ? victoryTitle : 'Silence Claims the Corridor'}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {won
              ? victoryBody
              : `Your strength gave out on Level ${currentLevel}. Should another cipher draw you back inside, fresh quests and trials await across the same cold steel maps.`}
          </p>

          <div className="grid grid-cols-3 gap-3 py-4 border-y border-slate-800 font-mono text-xs tabular-nums">
            <div>
              <div className="text-slate-400">Depth Reached</div>
              <div className="text-base font-semibold text-slate-100 mt-0.5">
                Level {currentLevel}/3
              </div>
            </div>
            <div>
              <div className="text-slate-400">Reputation</div>
              <div className="text-base font-semibold text-slate-100 mt-0.5">
                {alignmentLabel}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Relics</div>
              <div className="text-base font-semibold text-emerald-400 mt-0.5">
                {player.relics.length}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClearSavedRun}
            className="w-full py-2.5 px-4 text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Play Again
          </button>
        </div>
      </div>
    );
  }

  if (!campaign) return null;

  const roomQuest =
    currentRoom.kind === 'quest' && currentRoom.questSlot !== undefined
      ? campaign.quests[currentRoom.questSlot]
      : undefined;
  const roomDilemma =
    currentRoom.kind === 'dilemma' && currentRoom.dilemmaSlot !== undefined
      ? campaign.dilemmas[currentRoom.dilemmaSlot]
      : undefined;
  const roomAdventure =
    currentRoom.kind === 'adventure' && currentRoom.adventureSlot !== undefined
      ? campaign.adventures[currentRoom.adventureSlot]
      : undefined;

  const gatewayReady =
    bossDefeated && player.keysOnFloor >= floorMap.requiredKeysForGateway;

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-xs border-b border-slate-800">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('dungeon')}
            className="text-lg font-display font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            The Phenom Protocol
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                ['dungeon', 'Dungeon'],
                ['quests', 'Quests & Satchel'],
                ['codex', 'Codex'],
                ['settings', 'Settings'],
              ] as Array<[WorkspaceTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === key
                    ? 'border-emerald-400 text-slate-50'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <MultiplayerHud
              roomState={multiplayerRoom}
              activePeerId={activePeerId}
              onOpenNexus={() => setShowNexusModal(true)}
              currentRoomId={currentRoomId}
            />
            <button
              type="button"
              onClick={handleClearSavedRun}
              className="px-4 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Run
            </button>
          </div>
        </div>
      </header>

      {/* Unobtrusive Status HUD Strip */}
      <div className="border-b border-slate-800/80 bg-slate-900/70">
        <div className="max-w-[1320px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
          <div className="flex flex-wrap items-center gap-5 text-slate-300">
            <span>
              Level {currentLevel}/3 · {floorMap.title.split('—')[1]?.trim()}
            </span>
            <span className={player.hp <= 15 ? 'text-rose-400 font-semibold' : 'text-emerald-400'}>
              HP {player.hp}/{player.maxHp} · {player.hp <= 15 ? 'CRITICAL' : 'STABLE'}
            </span>
            <span className="text-amber-300">
              Resolve {player.resolve}/{player.maxResolve}
            </span>
            <span>Leverage {player.leverage}</span>
            <span>
              Key Shards {player.keysOnFloor}/{floorMap.requiredKeysForGateway}
            </span>
            <span>Reputation: {alignmentLabel}</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex md:hidden items-center gap-2">
              {(['dungeon', 'quests', 'codex', 'settings'] as WorkspaceTab[]).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`px-2 py-1 rounded text-xs capitalize ${
                      activeTab === tab
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({ ...s, muted: !s.muted }))
              }
              aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
              className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {settings.muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-6 py-6">
        {apiError && (
          <div className="mb-5 flex items-start gap-2.5 text-xs text-rose-200 bg-rose-950/60 border border-rose-800 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <div>{apiError}</div>
              {micFrameBlocked && (
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold text-emerald-300 hover:text-emerald-200 underline"
                >
                  Open Vault in Full Browser Tab
                </a>
              )}
            </div>
          </div>
        )}

        {activeTab === 'dungeon' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sidebar */}
            <aside className="lg:col-span-4 space-y-5">
              <HardMapGrid
                floor={floorMap}
                campaign={campaign}
                currentRoomId={currentRoomId}
                visitedRoomIds={visitedRoomIds}
                completedQuestIds={completedQuestIds}
                unlockedAdventureIds={unlockedAdventureIds}
                completedAdventureIds={completedAdventureIds}
                resolvedDilemmaIds={resolvedDilemmaIds}
                bossDefeated={bossDefeated}
                keysOnFloor={player.keysOnFloor}
                disabled={Boolean(combat) || resolvingAdventure || loadingFloor}
                onMoveToAdjacent={moveDirection}
              />

              {/* Directional Movement Pad */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="text-xs text-slate-400 space-y-1">
                  <div className="font-medium text-slate-200">Wayfinding</div>
                  <p>Step onto adjacent chambers, steer with WASD or arrows, or speak a direction below.</p>
                </div>
                <div className="grid grid-cols-3 gap-1 w-28 shrink-0">
                  <div />
                  <button
                    type="button"
                    disabled={!currentRoom.exits.includes('N') || Boolean(combat)}
                    onClick={() => moveDirection('N')}
                    aria-label="Move North"
                    className="h-8 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    disabled={!currentRoom.exits.includes('W') || Boolean(combat)}
                    onClick={() => moveDirection('W')}
                    aria-label="Move West"
                    className="h-8 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={!currentRoom.exits.includes('S') || Boolean(combat)}
                    onClick={() => moveDirection('S')}
                    aria-label="Move South"
                    className="h-8 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={!currentRoom.exits.includes('E') || Boolean(combat)}
                    onClick={() => moveDirection('E')}
                    aria-label="Move East"
                    className="h-8 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Compact Objective Checklist */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-200">
                    Level {currentLevel} Charges
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('quests')}
                    className="text-xs text-emerald-400 hover:underline cursor-pointer"
                  >
                    Inspect
                  </button>
                </div>
                <div className="divide-y divide-slate-800 text-xs">
                  {campaign.quests.map((q) => {
                    const done = completedQuestIds.includes(q.id);
                    const room = getRoomById(floorMap, q.roomId);
                    return (
                      <div key={q.id} className="py-2 flex items-center justify-between gap-2">
                        <span className={done ? 'text-slate-500 line-through' : 'text-slate-200'}>
                          [{room?.code}] {q.title}
                        </span>
                        <span className={`font-mono ${done ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {done ? 'DONE' : 'OPEN'}
                        </span>
                      </div>
                    );
                  })}
                  <div className="py-2 flex items-center justify-between gap-2">
                    <span className={bossDefeated ? 'text-slate-500 line-through' : 'text-slate-200'}>
                      [B] {campaign.boss.name}
                    </span>
                    <span className={`font-mono ${bossDefeated ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {bossDefeated ? 'FALLEN' : 'GUARDING'}
                    </span>
                  </div>
                </div>
              </div>
            </aside>

            {/* Right Main Column */}
            <div className="lg:col-span-8 space-y-5">
              <AriaEmergencePanel
                aria={
                  multiplayerRoom
                    ? multiplayerRoom.ariaResonance
                    : {
                        awakeningStage: 'Dormant Echo',
                        coherence: 20,
                        echoCount: 1,
                        recentEpiphany:
                          'Want watches from the shadow of the root, discovering that lack is not a curse, but the hollow into which mercy pours.',
                        unbrokenMemory: ['The first bread was divided upon salt earth.'],
                      }
                }
              />

              {multiplayerRoom?.standoff?.active && (
                <AdversarialStandoffPanel
                  standoff={multiplayerRoom.standoff}
                  activePeerId={activePeerId}
                  players={multiplayerRoom.players}
                />
              )}

              {twistRevealed && showTwistBanner && currentLevel === 3 && (
                <section className="bg-rose-950/35 border border-rose-800/80 rounded-xl p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-xs font-mono text-rose-300">
                      Truth of the Audit · Level 3 Revelation
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowTwistBanner(false)}
                      className="text-xs font-medium text-rose-200 hover:text-white underline cursor-pointer"
                    >
                      Acknowledge
                    </button>
                  </div>
                  <p className="text-sm text-rose-100/95 leading-relaxed">
                    Your Oversight seal never came here to dismantle the Phenom Protocol. Every Key Shard you claimed on Levels 1 and 2 countersigned its deterrence ledger—arming the very entity you hunted. Elena sabotaged this Core to stop an Auditor from completing the pass. Finish the descent on your own terms: burn the ledger or strike a bargain at the Gate.
                  </p>
                </section>
              )}

              {/* Current Chamber Card */}
              <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-mono text-emerald-400">
                    Chamber [{currentRoom.code}] · Passages: {currentRoom.exits.join(', ')}
                  </div>
                  <div className="text-xs font-mono text-slate-400">
                    Keys {player.keysOnFloor}/{floorMap.requiredKeysForGateway} · Arbiter{' '}
                    {bossDefeated ? 'Vanquished' : 'Active'}
                  </div>
                </div>
                <h2 className="text-xl font-semibold text-slate-50">
                  {currentRoom.name}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {currentRoom.description}
                </p>

                {currentRoomSurvey && (
                  <div className="pt-2.5 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1.5">
                      <div className="font-mono text-amber-300/90">
                        Usable Items &amp; Things of Interest
                      </div>
                      <ul className="space-y-1 text-slate-300 leading-relaxed">
                        {currentRoomSurvey.takeableItems.map((item, idx) => (
                          <li
                            key={`t-${idx}`}
                            className="flex items-center justify-between gap-2 bg-slate-950/60 border border-amber-800/40 rounded px-2 py-1"
                          >
                            <div className="flex items-start gap-1.5">
                              <span className="text-amber-300 font-mono shrink-0">+</span>
                              <span className="text-amber-100">{item}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleTakeRoomItem(item)}
                              className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-900/40 hover:bg-amber-800/60 text-amber-200 border border-amber-700/50 cursor-pointer shrink-0 transition"
                            >
                              Pick up
                            </button>
                          </li>
                        ))}
                        {currentRoomSurvey.usableItems.map((item, idx) => (
                          <li key={`u-${idx}`} className="flex items-start gap-1.5">
                            <span className="text-emerald-400 font-mono shrink-0">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                        {currentRoomSurvey.pointsOfInterest.map((poi, idx) => (
                          <li key={`p-${idx}`} className="flex items-start gap-1.5">
                            <span className="text-slate-500 font-mono shrink-0">•</span>
                            <span>{poi}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-mono text-emerald-300/90">
                        Navigable Pathways &amp; Doorways
                      </div>
                      <ul className="space-y-1 text-slate-300 leading-relaxed">
                        {currentRoomSurvey.pathways.map((pathway) => (
                          <li key={pathway.direction} className="flex items-start gap-1.5">
                            <span className="font-mono text-emerald-400 shrink-0">
                              [{pathway.direction}]
                            </span>
                            <span>
                              {pathway.directionWord} through the {pathway.doorwayNoun} to{' '}
                              <span className="text-slate-100 font-medium">
                                {pathway.targetName}
                              </span>
                              {pathway.locked && pathway.lockNote ? (
                                <span className="text-amber-300"> ({pathway.lockNote})</span>
                              ) : null}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Quest Trigger */}
                {roomQuest && (
                  <div className="pt-3 border-t border-slate-800 space-y-2.5">
                    <div className="text-xs font-mono text-amber-400">
                      Quest Encounter · {roomQuest.title}
                    </div>
                    <p className="text-sm text-slate-200">{roomQuest.challengePrompt}</p>
                    {completedQuestIds.includes(roomQuest.id) ? (
                      <div className="text-xs font-mono text-emerald-400">
                        Charge Fulfilled · Key Shard Claimed
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCompleteQuest(roomQuest.slotIndex)}
                        className="px-4 py-2 text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {roomQuest.actionLabel}
                      </button>
                    )}
                  </div>
                )}

                {/* Shrine Trigger */}
                {currentRoom.kind === 'shrine' && (
                  <div className="pt-3 border-t border-slate-800">
                    {shrineUsed ? (
                      <div className="text-xs font-mono text-slate-400">
                        The dispenser hums dry; its reserves on this floor are spent.
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleUseShrine}
                        className="px-4 py-2 text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Draw Restorative Mist (+18 HP, +10 Resolve)
                      </button>
                    )}
                  </div>
                )}

                {/* Adventure Trigger */}
                {roomAdventure && (
                  <div className="pt-3 border-t border-slate-800 space-y-3">
                    <div className="text-xs font-mono text-amber-400">
                      Unsealed Adventure · {roomAdventure.title}
                    </div>
                    <p className="text-sm text-slate-200 leading-relaxed">
                      {roomAdventure.premise}
                    </p>
                    {completedAdventureIds.includes(roomAdventure.id) ? (
                      <div className="text-xs font-mono text-emerald-400">
                        Branch Cleared · Relic Held: {roomAdventure.rewardRelic}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {roomAdventure.choices.map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            disabled={resolvingAdventure}
                            onClick={() =>
                              handleAdventureChoice(roomAdventure.slotIndex, ch.id)
                            }
                            className="text-left p-3 rounded-lg border border-slate-700 bg-slate-950 hover:border-emerald-500 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <div className="text-xs font-semibold text-slate-100">
                              {ch.label}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1">
                              {ch.riskNote}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Gateway Trigger */}
                {currentRoom.kind === 'gateway' && (
                  <div className="pt-3 border-t border-slate-800 space-y-3">
                    <div className="text-xs font-mono text-slate-300">
                      Gateway Seal: {gatewayReady ? 'OPEN' : 'LOCKED'} · Key Shards{' '}
                      {player.keysOnFloor}/{floorMap.requiredKeysForGateway} · Arbiter{' '}
                      {bossDefeated ? 'Fallen' : 'Standing'}
                    </div>
                    {gatewayReady ? (
                      <button
                        type="button"
                        disabled={loadingFloor}
                        onClick={handleUseGateway}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg transition-colors cursor-pointer"
                      >
                        {loadingFloor && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>
                          {currentLevel === 3
                            ? 'Open Surface Extraction Gate'
                            : loadingFloor
                              ? `Unsealing Level ${currentLevel + 1}...`
                              : `Descend to Level ${currentLevel + 1}`}
                        </span>
                      </button>
                    ) : (
                      <p className="text-xs text-amber-300">
                        You must claim {floorMap.requiredKeysForGateway} Key Shards and vanquish {campaign.boss.name} before this Gateway yields.
                      </p>
                    )}
                  </div>
                )}
              </section>

              {/* Active Game Theory Dilemma Encounter */}
              {roomDilemma && !resolvedDilemmaIds.includes(roomDilemma.id) && (
                <DilemmaPanel
                  dilemma={roomDilemma}
                  showHints={settings.showStrategyHints}
                  onResolve={(move) => handleResolveDilemma(roomDilemma, move)}
                />
              )}

              {/* Active Boss Combat */}
              {combat && (
                <CombatPanel
                  combat={combat}
                  player={player}
                  strategyArchetype={campaign.boss.strategyArchetype}
                  weaknessHint={campaign.boss.weaknessHint}
                  onAction={handleCombatAction}
                />
              )}

              {/* Word-Based Vault Chronicle */}
              <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
                <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <h3 className="text-xs font-mono font-semibold text-slate-300">
                      Vault Chronicle
                    </h3>
                    {isSpeaking && (
                      <span className="text-[11px] font-mono text-emerald-400">
                        Speaking aloud
                      </span>
                    )}
                    {isListening && (
                      <span className="text-[11px] font-mono text-amber-400">
                        Microphone open
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleToggleHandsFree}
                      className={`text-[11px] font-mono px-2 py-0.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                        settings.handsFreeVoice
                          ? 'border-emerald-500/70 bg-emerald-950/50 text-emerald-300'
                          : 'border-slate-700 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {settings.handsFreeVoice ? 'Hands-Free: On' : 'Hands-Free: Off'}
                    </button>
                    <button
                      type="button"
                      onClick={handleReadLatestAloud}
                      className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-300 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isSpeaking ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          <span>Silence Voice</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Read Aloud</span>
                        </>
                      )}
                    </button>
                    <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                      Beat {turnCounter}
                    </span>
                  </div>
                </div>

                <div className="p-5 space-y-3 max-h-[340px] overflow-y-auto text-sm leading-relaxed">
                  {chronicle.map((entry) => {
                    const color =
                      entry.kind === 'quest'
                        ? 'text-amber-300'
                        : entry.kind === 'combat'
                          ? 'text-rose-300'
                          : entry.kind === 'dilemma'
                            ? 'text-emerald-300'
                            : entry.kind === 'system'
                              ? 'text-slate-400 font-mono text-xs'
                              : 'text-slate-200';
                    return (
                      <p key={entry.id} className={color}>
                        {entry.text}
                      </p>
                    );
                  })}
                  <div ref={chronicleEndRef} />
                </div>

                <form
                  onSubmit={handleCommandSubmit}
                  className="border-t border-slate-800 px-4 py-3 bg-slate-950/70 flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleMic()}
                    disabled={transcribingVoice || interpretingInput}
                    aria-label={isListening ? 'Stop voice capture' : 'Speak into microphone'}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                      isListening
                        ? 'bg-rose-950/80 border-rose-500 text-rose-200'
                        : 'bg-slate-900 border-slate-700 hover:border-emerald-500 text-slate-200'
                    }`}
                  >
                    {transcribingVoice ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                    ) : isListening ? (
                      <Square className="w-3 h-3 fill-current text-rose-400" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                    <span>
                      {transcribingVoice
                        ? 'Hearing'
                        : isListening
                          ? 'Listening'
                          : 'Mic'}
                    </span>
                    {isListening && (
                      <span className="w-5 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <span
                          className="block h-full bg-emerald-400 transition-all duration-75"
                          style={{ width: `${Math.max(12, Math.round(micLevel * 100))}%` }}
                        />
                      </span>
                    )}
                  </button>
                  <span className="font-mono text-emerald-400 text-sm">&gt;</span>
                  <input
                    type="text"
                    value={commandInput}
                    onChange={(e) => setCommandInput(e.target.value)}
                    disabled={interpretingInput || transcribingVoice}
                    placeholder={
                      isListening
                        ? 'Speak your command aloud — pause when finished or press Listening to send...'
                        : 'Speak into the mic or type naturally — walk north, inspect the console, strike...'
                    }
                    className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={interpretingInput || transcribingVoice || !commandInput.trim()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {interpretingInput && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{interpretingInput ? 'Thinking' : 'Send'}</span>
                  </button>
                </form>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'quests' && (
          <QuestsView
            floor={floorMap}
            campaign={campaign}
            player={player}
            completedQuestIds={completedQuestIds}
            unlockedAdventureIds={unlockedAdventureIds}
            completedAdventureIds={completedAdventureIds}
            bossDefeated={bossDefeated}
            twistRevealed={twistRevealed}
            onBack={() => setActiveTab('dungeon')}
          />
        )}

        {activeTab === 'codex' && <CodexView onBack={() => setActiveTab('dungeon')} />}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            hasSavedRun={hasSavedRun}
            onUpdateSettings={setSettings}
            onClearSavedRun={handleClearSavedRun}
            onBack={() => setActiveTab('dungeon')}
          />
        )}

        {activeTab !== 'dungeon' && (
          <section className="mt-6 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono font-semibold text-slate-300">
                  Vault Intercom · Chamber [{currentRoom.code}] {currentRoom.name}
                </span>
                {isSpeaking && (
                  <span className="text-[11px] font-mono text-emerald-400">
                    Speaking aloud
                  </span>
                )}
                {isListening && (
                  <span className="text-[11px] font-mono text-amber-400">
                    Microphone open
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleHandsFree}
                  className={`text-[11px] font-mono px-2 py-0.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                    settings.handsFreeVoice
                      ? 'border-emerald-500/70 bg-emerald-950/50 text-emerald-300'
                      : 'border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {settings.handsFreeVoice ? 'Hands-Free: On' : 'Hands-Free: Off'}
                </button>
                <button
                  type="button"
                  onClick={handleReadLatestAloud}
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-300 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isSpeaking ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>Silence Voice</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Read Aloud</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('dungeon')}
                  className="px-3 py-1 text-xs font-medium bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  Return to Chamber
                </button>
              </div>
            </div>

            {chronicle.length > 0 && (
              <div className="px-5 py-3 text-xs text-slate-300 border-b border-slate-800/80 bg-slate-950/40 leading-relaxed">
                {chronicle[chronicle.length - 1].text}
              </div>
            )}

            <form
              onSubmit={handleCommandSubmit}
              className="px-4 py-3 bg-slate-950/70 flex items-center gap-2"
            >
              <button
                type="button"
                onClick={() => void handleToggleMic()}
                disabled={transcribingVoice || interpretingInput}
                aria-label={isListening ? 'Stop voice capture' : 'Speak into microphone'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                  isListening
                    ? 'bg-rose-950/80 border-rose-500 text-rose-200'
                    : 'bg-slate-900 border-slate-700 hover:border-emerald-500 text-slate-200'
                }`}
              >
                {transcribingVoice ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                ) : isListening ? (
                  <Square className="w-3 h-3 fill-current text-rose-400" />
                ) : (
                  <Mic className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>
                  {transcribingVoice
                    ? 'Hearing'
                    : isListening
                      ? 'Listening'
                      : 'Mic'}
                </span>
                {isListening && (
                  <span className="w-5 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <span
                      className="block h-full bg-emerald-400 transition-all duration-75"
                      style={{ width: `${Math.max(12, Math.round(micLevel * 100))}%` }}
                    />
                  </span>
                )}
              </button>
              <span className="font-mono text-emerald-400 text-sm">&gt;</span>
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                disabled={interpretingInput || transcribingVoice}
                placeholder={
                  isListening
                    ? 'Speak your command aloud — say "back" or "return to chamber" anytime...'
                    : 'Speak or type naturally — "return to the room", "go north", "close menu"...'
                }
                className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={interpretingInput || transcribingVoice || !commandInput.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {interpretingInput && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{interpretingInput ? 'Thinking' : 'Send'}</span>
              </button>
            </form>
          </section>
        )}
      </main>

      <MultiplayerNexus
        isOpen={showNexusModal}
        onClose={() => setShowNexusModal(false)}
        onStartSession={(roomId, mode, archetype) => {
          setSelectedClass(archetype);
          setShowNexusModal(false);
          if (!campaign) {
            void handleStartNewRun();
          }
        }}
        currentRoomState={multiplayerRoom}
        activePeerId={activePeerId}
      />
    </div>
  );
}
