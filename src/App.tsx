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
  AriaEmergence,
  BicameralChoice,
  BicameralEncounter,
  ChronicleEntry,
  Direction,
  GameSettings,
  GameState,
  GeneratedFloorCampaign,
  HardMapFloor,
  LazarusBicameralState,
  MultiplayerRoomState,
  NarratorVoice,
  PlayerClass,
  PlayerStats,
} from './types/phenom';
import { soundFx } from './utils/soundFx';
import {
  MicCaptureController,
  startOnboardSpeechRecognition,
  voiceEngine,
} from './utils/voiceEngine';
import {
  buildRoomSurvey,
  formatFullRoomDescription,
  RoomSurveyContext,
  withRoomSurveyTail,
} from './utils/roomSurvey';
import {
  BicameralCycleInput,
  createInitialLazarusMind,
  runBicameralCycle,
} from './utils/lazarusMind';
import {
  generateBicameralSphere,
  interpretWithOnboardModel,
} from './utils/onboardModel';
import { HardMapGrid } from './components/HardMapGrid';
import { BicameralEncounterPanel } from './components/BicameralEncounterPanel';
import { CombatPanel } from './components/CombatPanel';
import { QuestsView } from './components/QuestsView';
import { CodexView } from './components/CodexView';
import { SettingsView } from './components/SettingsView';
import { MultiplayerNexus } from './components/MultiplayerNexus';
import { MultiplayerHud } from './components/MultiplayerHud';
import { AdversarialStandoffPanel } from './components/AdversarialStandoffPanel';
import { AriaEmergencePanel } from './components/AriaEmergencePanel';
import { multiplayerClient } from './utils/multiplayerClient';

type WorkspaceTab = 'dungeon' | 'quests' | 'codex' | 'settings';

const STORAGE_KEY = 'testament_want_bicameral_v2';
const SETTINGS_KEY = 'testament_want_settings_v2';

const VALID_VOICES: NarratorVoice[] = ['Charon', 'Kore', 'Fenrir', 'Puck', 'Zephyr'];

const DEFAULT_SETTINGS: GameSettings = {
  model: 'lazarus-bicameral-slm',
  muted: false,
  ambientMusic: true,
  showStrategyHints: true,
  autoScrollChronicle: true,
  voiceNarration: true,
  voiceEngineMode: 'browser',
  narratorVoice: 'Charon',
  autoStopMic: true,
  handsFreeVoice: false,
};

const PRIMARY_CLASSES: PlayerClass[] = ['want', 'bellalial', 'seraph', 'djinn'];

const DEFAULT_ARIA: AriaEmergence = {
  awakeningStage: 'Dormant Echo',
  coherence: 18,
  echoCount: 1,
  recentEpiphany:
    'Want watches from the shadow of the root, discovering that lack is not a curse, but the hollow into which mercy pours.',
  unbrokenMemory: ['The first bread was divided upon salt earth.'],
  mood: 'awakening',
  auraColor: '#a3b18a',
  heroStage: 'Ordinary World',
  dominantStrategy: 'Reciprocal Recognition (Tit-for-Tat)',
  arbiterCounsel:
    'Explore branching paths before committing Leverage in high-variance nodes.',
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
      'Speak the Language of Creation backward to release every accusing Name of Power, and defend the fellowship against the High Thrones.',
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
      'Decipher the Language of Creation and unmake the structural dread before the final trial.',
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
            parsed.model === 'lazarus-micro-slm'
              ? 'lazarus-micro-slm'
              : 'lazarus-bicameral-slm',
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
          voiceEngineMode: 'browser',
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
    name: CLASS_PRESETS.want.label,
    playerClass: 'want',
    backstory: CLASS_PRESETS.want.backstory,
    drive: CLASS_PRESETS.want.drive,
    hp: CLASS_PRESETS.want.maxHp,
    maxHp: CLASS_PRESETS.want.maxHp,
    resolve: CLASS_PRESETS.want.maxResolve,
    maxResolve: CLASS_PRESETS.want.maxResolve,
    leverage: CLASS_PRESETS.want.leverage,
    complianceScore: CLASS_PRESETS.want.compliance,
    relics: [],
    inventory: [],
    keysOnFloor: 0,
  });

  const [floorMap, setFloorMap] = useState<HardMapFloor>(() => HARD_MAPS[1]);
  const [currentRoomId, setCurrentRoomId] = useState<string>(HARD_MAPS[1].startRoomId);
  const [visitedRoomIds, setVisitedRoomIds] = useState<string[]>([HARD_MAPS[1].startRoomId]);
  const [completedQuestIds, setCompletedQuestIds] = useState<string[]>([]);
  const [unlockedAdventureIds, setUnlockedAdventureIds] = useState<string[]>([]);
  const [completedAdventureIds, setCompletedAdventureIds] = useState<string[]>([]);
  const [resolvedDilemmaIds, setResolvedDilemmaIds] = useState<string[]>([]);
  const [resolvedEncounterIds, setResolvedEncounterIds] = useState<string[]>([]);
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

  // Bicameral LazarusMind & Living ARIA State (single-player + fallback)
  const [localAria, setLocalAria] = useState<AriaEmergence>(DEFAULT_ARIA);
  const [lazarusMind, setLazarusMind] = useState<LazarusBicameralState | null>(null);
  const localAriaRef = useRef<AriaEmergence>(DEFAULT_ARIA);
  localAriaRef.current = localAria;
  const lazarusMindRef = useRef<LazarusBicameralState | null>(null);
  lazarusMindRef.current = lazarusMind;

  // Multiplayer State
  const [multiplayerRoom, setMultiplayerRoom] = useState<MultiplayerRoomState | null>(null);
  const [showNexusModal, setShowNexusModal] = useState(false);
  const activePeerId = multiplayerClient.getPeerId();

  const effectiveMind = multiplayerRoom?.lazarusMind ?? lazarusMind;
  const effectiveAria = multiplayerRoom?.ariaResonance ?? localAria;

  const triggerBicameralPulse = useCallback((params: BicameralCycleInput) => {
    const res = runBicameralCycle(
      lazarusMindRef.current ?? undefined,
      localAriaRef.current,
      params
    );
    lazarusMindRef.current = res.mind;
    localAriaRef.current = res.aria;
    setLazarusMind(res.mind);
    setLocalAria(res.aria);
    return res;
  }, []);

  useEffect(() => {
    const unsub = multiplayerClient.subscribeRoom((room) => {
      setMultiplayerRoom(room);
      if (room.lazarusMind) {
        lazarusMindRef.current = room.lazarusMind;
        setLazarusMind(room.lazarusMind);
      }
      if (room.ariaResonance) {
        localAriaRef.current = room.ariaResonance;
        setLocalAria(room.ariaResonance);
      }
      if (room.floorMap) {
        setFloorMap(room.floorMap);
      }
      if (Array.isArray(room.resolvedEncounterIds)) {
        setResolvedEncounterIds(room.resolvedEncounterIds);
      }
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
      void soundFx.unlock().then((running) => {
        if (running) {
          soundFx.startAmbientMusic();
        }
      });
    };
    window.addEventListener('pointerdown', resumeOnGesture);
    window.addEventListener('touchstart', resumeOnGesture, { passive: true });
    window.addEventListener('touchend', resumeOnGesture, { passive: true });
    window.addEventListener('click', resumeOnGesture);
    window.addEventListener('keydown', resumeOnGesture);
    return () => {
      window.removeEventListener('pointerdown', resumeOnGesture);
      window.removeEventListener('touchstart', resumeOnGesture);
      window.removeEventListener('touchend', resumeOnGesture);
      window.removeEventListener('click', resumeOnGesture);
      window.removeEventListener('keydown', resumeOnGesture);
    };
  }, [gameState, settings.ambientMusic, settings.muted]);

  // Restore saved active run if present
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          parsed &&
          parsed.gameState === 'PLAYING' &&
          parsed.campaign &&
          parsed.floorMap &&
          parsed.campaign.bicameralEncounters
        ) {
          const savedClass: PlayerClass =
            parsed.player?.playerClass && parsed.player.playerClass in CLASS_PRESETS
              ? parsed.player.playerClass
              : 'want';
          const fallbackPreset = CLASS_PRESETS[savedClass];
          const restoredLevel = (parsed.currentLevel || 1) as 1 | 2 | 3;
          const restoredFloorMap: HardMapFloor = parsed.floorMap;
          setHasSavedRun(true);
          setGameState(parsed.gameState);
          setCurrentLevel(restoredLevel);
          setFloorMap(restoredFloorMap);
          setCampaign(parsed.campaign);
          setPlayer({
            ...parsed.player,
            backstory: parsed.player?.backstory || fallbackPreset.backstory,
            drive: parsed.player?.drive || fallbackPreset.drive,
            inventory: Array.isArray(parsed.player?.inventory)
              ? parsed.player.inventory
              : [],
          });
          setCurrentRoomId(parsed.currentRoomId || restoredFloorMap.startRoomId);
          setVisitedRoomIds(parsed.visitedRoomIds || [restoredFloorMap.startRoomId]);
          setCompletedQuestIds(parsed.completedQuestIds || []);
          setUnlockedAdventureIds(parsed.unlockedAdventureIds || []);
          setCompletedAdventureIds(parsed.completedAdventureIds || []);
          setResolvedDilemmaIds(parsed.resolvedDilemmaIds || []);
          setResolvedEncounterIds(parsed.resolvedEncounterIds || []);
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
          const restoredMind: LazarusBicameralState =
            parsed.lazarusMind ||
            createInitialLazarusMind(
              restoredLevel,
              restoredFloorMap,
              parsed.campaign,
              parsed.player?.complianceScore ?? 0
            );
          const restoredAria: AriaEmergence = parsed.localAria || DEFAULT_ARIA;
          lazarusMindRef.current = restoredMind;
          localAriaRef.current = restoredAria;
          setLazarusMind(restoredMind);
          setLocalAria(restoredAria);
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
          floorMap,
          campaign,
          player,
          currentRoomId,
          visitedRoomIds,
          completedQuestIds,
          unlockedAdventureIds,
          completedAdventureIds,
          resolvedDilemmaIds,
          resolvedEncounterIds,
          takenRoomItems,
          shrineUsed,
          bossDefeated,
          twistRevealed,
          combat,
          turnCounter,
          chronicle: chronicle.slice(-40),
          lazarusMind,
          localAria,
        })
      );
      setHasSavedRun(true);
    } catch {
      // Ignore storage quota errors
    }
  }, [
    gameState,
    currentLevel,
    floorMap,
    campaign,
    player,
    currentRoomId,
    visitedRoomIds,
    completedQuestIds,
    unlockedAdventureIds,
    completedAdventureIds,
    resolvedDilemmaIds,
    resolvedEncounterIds,
    takenRoomItems,
    shrineUsed,
    bossDefeated,
    twistRevealed,
    combat,
    turnCounter,
    chronicle,
    lazarusMind,
    localAria,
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
        resolvedEncounterIds: overrides?.resolvedEncounterIds ?? resolvedEncounterIds,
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
      resolvedEncounterIds,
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

  const handleStartNewRun = async (
    e?: React.FormEvent,
    overrideClass?: PlayerClass
  ) => {
    if (e) e.preventDefault();
    if (loadingFloor) return;
    voiceEngine.prime();
    setLoadingFloor(true);
    setApiError(null);

    const activeClass = overrideClass ?? selectedClass;
    const preset = CLASS_PRESETS[activeClass];
    const seedToUse = runSeed.trim() || makeSeed();

    try {
      const { floorMap: genFloorMap, campaign: floorCampaign } =
        generateBicameralSphere(
          1,
          activeClass,
          seedToUse,
          preset.compliance,
          settings.model,
          []
        );

      if (multiplayerClient.isConnected()) {
        multiplayerClient.sendSyncCampaign(floorCampaign, 1, genFloorMap);
      }

      const initialRoom = genFloorMap.startRoomId;
      const startRoomObj =
        getRoomById(genFloorMap, initialRoom) || genFloorMap.rooms[0];
      const nextPlayerState: PlayerStats = {
        name: preset.label,
        playerClass: activeClass,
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
        floorMap: genFloorMap,
        room: startRoomObj,
        campaign: floorCampaign,
        player: nextPlayerState,
        completedQuestIds: [],
        unlockedAdventureIds: [],
        completedAdventureIds: [],
        resolvedDilemmaIds: [],
        resolvedEncounterIds: [],
        takenRoomItems: {},
        shrineUsed: false,
        bossDefeated: false,
        combat: null,
      };
      const startRoomFull = formatFullRoomDescription(startCtx);

      const initMind = createInitialLazarusMind(
        1,
        genFloorMap,
        floorCampaign,
        preset.compliance
      );
      const initPlot = initMind.arbiter.plottedNodes[startRoomObj.id];
      const initAria: AriaEmergence = {
        ...DEFAULT_ARIA,
        awakeningStage: 'Dormant Echo',
        coherence: 20,
        echoCount: 1,
        mood: initMind.beta.mood,
        auraColor: initPlot?.colorAura ?? '#a3b18a',
        heroStage: initPlot?.heroStage ?? 'Ordinary World',
        dominantStrategy: initMind.alpha.dominantStrategy,
        arbiterCounsel: initPlot?.alphaVerdict ?? DEFAULT_ARIA.arbiterCounsel,
        recentEpiphany: initPlot?.betaMeaning ?? DEFAULT_ARIA.recentEpiphany,
        unbrokenMemory: [
          `[${startRoomObj.code} · ${initPlot?.heroStage ?? 'Ordinary World'}] Entered Sphere 1 as ${preset.label}`,
        ],
      };
      lazarusMindRef.current = initMind;
      localAriaRef.current = initAria;
      setLazarusMind(initMind);
      setLocalAria(initAria);

      setCurrentLevel(1);
      setFloorMap(genFloorMap);
      setCampaign(floorCampaign);
      setPlayer(nextPlayerState);
      setCurrentRoomId(initialRoom);
      setVisitedRoomIds([initialRoom]);
      setCompletedQuestIds([]);
      setUnlockedAdventureIds([]);
      setCompletedAdventureIds([]);
      setResolvedDilemmaIds([]);
      setResolvedEncounterIds([]);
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
          text: `Testament woven locally under cipher ${seedToUse} · You walk the spheres as ${preset.label}.`,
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
          text: `${floorCampaign.entryNarrative}${initPlot ? ` The Arbiter maps ${startRoomObj.name} as ${initPlot.heroStage}: ${initPlot.alphaVerdict}` : ''}`,
        },
        {
          id: 'init-3',
          turn: 1,
          kind: 'quest',
          text: withRoomSurveyTail(
            `Your charge in Sphere 1: ${floorCampaign.overarchingGoal} You stand inside ${startRoomObj.name}. ${startRoomFull}`,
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
          `${preset.backstory} ${floorCampaign.entryNarrative} Your charge in Sphere 1: ${floorCampaign.overarchingGoal} You stand inside ${startRoomObj.name}. ${startRoomObj.description}`,
          startCtx
        ),
        true
      );
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'The threshold gates remain fast.'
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
    setFloorMap(HARD_MAPS[1]);
    setResolvedEncounterIds([]);
    lazarusMindRef.current = null;
    localAriaRef.current = DEFAULT_ARIA;
    setLazarusMind(null);
    setLocalAria(DEFAULT_ARIA);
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
        const baseMsg = `Boulders and brambles close off the ${dir} side of ${currentRoom.name}.`;
        const msg = currentCtx ? withRoomSurveyTail(baseMsg, currentCtx) : baseMsg;
        appendLog('system', msg);
        speakNarration(msg, true);
        return;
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
        const hasFloorRelic = player.relics.length > 0;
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

      const pulse = triggerBicameralPulse({
        inputText: `Moved ${dir} into ${nextRoom.name}`,
        eventType: 'move',
        room: nextRoom,
        level: currentLevel,
        floorMap,
        campaign,
        complianceScore: player.complianceScore,
      });

      const nextCtx = getSurveyContext({ room: nextRoom, combat: nextCombat });
      const rawStepLine = `You stride ${dir} into [${nextRoom.code}] ${nextRoom.name}. ${nextRoom.description} [Arbiter · ${pulse.plotNode.heroStage}: ${pulse.plotNode.alphaVerdict}]`;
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
      currentLevel,
      player.complianceScore,
      player.relics.length,
      bossDefeated,
      getSurveyContext,
      triggerBicameralPulse,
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

  const handleResolveBicameralEncounter = (
    encounter: BicameralEncounter,
    choice: BicameralChoice
  ) => {
    if (resolvedEncounterIds.includes(encounter.id) || resolvingAdventure) return;

    const newHp = Math.min(player.maxHp, Math.max(0, player.hp + choice.hpDelta));
    const newResolve = Math.min(
      player.maxResolve,
      Math.max(0, player.resolve + choice.resolveDelta)
    );
    const newLeverage = Math.max(0, player.leverage + choice.leverageDelta);
    const newRelics =
      choice.rewardRelic && !player.relics.includes(choice.rewardRelic)
        ? [...player.relics, choice.rewardRelic]
        : player.relics;
    const nextKeys = choice.grantsThread ? player.keysOnFloor + 1 : player.keysOnFloor;

    const nextPlayer: PlayerStats = {
      ...player,
      hp: newHp,
      resolve: newResolve,
      leverage: newLeverage,
      complianceScore: player.complianceScore + choice.complianceDelta,
      relics: newRelics,
      keysOnFloor: nextKeys,
    };

    const nextResolved = [...resolvedEncounterIds, encounter.id];
    const nextCompletedQuests = completedQuestIds.includes(encounter.id)
      ? completedQuestIds
      : [...completedQuestIds, encounter.id];

    setPlayer(nextPlayer);
    setResolvedEncounterIds(nextResolved);
    setCompletedQuestIds(nextCompletedQuests);

    if (multiplayerClient.isConnected()) {
      multiplayerClient.sendResolveEncounter(
        encounter.id,
        choice.label,
        choice.approach,
        choice.rewardRelic,
        choice.coherenceDelta
      );
    }

    triggerBicameralPulse({
      inputText: `Bicameral Encounter "${encounter.title}": chose "${choice.label}" (${choice.approach})`,
      eventType: 'adventure',
      room: currentRoom,
      level: currentLevel,
      floorMap,
      campaign,
      complianceScore: nextPlayer.complianceScore,
      complianceDelta: choice.complianceDelta,
      cooperationIncrement: choice.approach === 'cooperative' ? 1 : 0,
      defectionIncrement: choice.approach === 'defiant' ? 1 : 0,
      coherenceBonus: choice.coherenceDelta,
    });

    if (choice.hpDelta < 0) soundFx.playHit();
    else soundFx.playUnlock();

    const relicText = choice.rewardRelic
      ? ` You receive ${choice.rewardRelic}.`
      : '';
    const threadText = choice.grantsThread ? ' (+1 Resonance Thread)' : '';
    const rawMsg = `${encounter.title} — ${choice.outcomeText}${relicText}${threadText}`;
    const updatedCtx = getSurveyContext({
      player: nextPlayer,
      resolvedEncounterIds: nextResolved,
      completedQuestIds: nextCompletedQuests,
    });
    const fullMsg = updatedCtx ? withRoomSurveyTail(rawMsg, updatedCtx) : rawMsg;
    appendLog('quest', fullMsg);
    speakNarration(fullMsg, true);

    if (newHp <= 0) {
      setGameState('GAME_OVER');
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
    triggerBicameralPulse({
      inputText: `Drank restorative spring water at ${currentRoom.name}`,
      eventType: 'shrine',
      room: currentRoom,
      level: currentLevel,
      floorMap,
      campaign,
      complianceScore: player.complianceScore,
      cooperationIncrement: 1,
    });
    const updatedCtx = getSurveyContext({ shrineUsed: true });
    const rawShrineMsg =
      'Cool water and quiet breath settle over your wounds, restoring 18 HP and 10 Resolve.';
    const rawShrineSpoken =
      'Cool water and quiet breath settle over your wounds, restoring eighteen vitality and ten resolve.';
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
    triggerBicameralPulse({
      inputText: `Gathered ${matchedItem} in ${currentRoom.name}`,
      eventType: 'item',
      room: currentRoom,
      level: currentLevel,
      floorMap,
      campaign,
      complianceScore: player.complianceScore,
    });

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

    if (multiplayerClient.isConnected()) {
      multiplayerClient.sendBossAction(action);
    }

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
      const dmg =
        11 +
        (player.playerClass === 'seraph' || player.playerClass === 'cryptographer'
          ? 5
          : 2);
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
      if (multiplayerClient.isConnected()) {
        multiplayerClient.sendBossDefeated();
      }
      triggerBicameralPulse({
        inputText: `Overcame ${combat.bossName} with ${action}`,
        eventType: 'combat',
        room: currentRoom,
        level: currentLevel,
        floorMap,
        campaign,
        complianceScore: player.complianceScore,
        coherenceBonus: 8,
      });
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
    triggerBicameralPulse({
      inputText: `Duel turn (${action}) against ${combat.bossName}`,
      eventType: 'combat',
      room: currentRoom,
      level: currentLevel,
      floorMap,
      campaign,
      complianceScore: player.complianceScore,
      coherenceBonus: 3,
    });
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
          ? 'The storm of accusing decrees shatters into wild green vines and golden embers. Taking Want by the hand, you step through the Freestanding Door into the Mirror Kingdom.'
          : 'You speak the Language of Creation backward until every heavy syllable lifts like dawn, whisper that you were never broken, and step beside Want through the Freestanding Door into the Mirror Kingdom.',
        true
      );
      return;
    }

    const nextLevel = (currentLevel + 1) as 2 | 3;
    setLoadingFloor(true);
    setApiError(null);

    try {
      const shadowMemories = (lazarusMindRef.current?.alpha.shadowLog ?? []).map(
        (m) => m.input
      );
      const { floorMap: nextFloorMap, campaign: nextCampaign } =
        generateBicameralSphere(
          nextLevel,
          player.playerClass,
          runSeed,
          player.complianceScore,
          settings.model,
          shadowMemories
        );

      if (multiplayerClient.isConnected()) {
        multiplayerClient.sendSyncCampaign(nextCampaign, nextLevel, nextFloorMap);
      }

      const nextStart = nextFloorMap.startRoomId;
      const nextStartRoom =
        getRoomById(nextFloorMap, nextStart) || nextFloorMap.rooms[0];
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
        resolvedEncounterIds: [],
        takenRoomItems,
        shrineUsed: false,
        bossDefeated: false,
        combat: null,
      };

      const floorMind = createInitialLazarusMind(
        nextLevel,
        nextFloorMap,
        nextCampaign,
        nextFloorPlayer.complianceScore
      );
      lazarusMindRef.current = {
        ...floorMind,
        alpha: {
          ...floorMind.alpha,
          turn: (lazarusMindRef.current?.alpha.turn ?? 1) + 1,
          cooperationCount: lazarusMindRef.current?.alpha.cooperationCount ?? 0,
          defectionCount: lazarusMindRef.current?.alpha.defectionCount ?? 0,
          shadowLog: [
            ...(lazarusMindRef.current?.alpha.shadowLog ?? []).slice(-95),
            ...floorMind.alpha.shadowLog,
          ],
        },
      };
      setLazarusMind(lazarusMindRef.current);
      triggerBicameralPulse({
        inputText: `Crossed into Sphere ${nextLevel}: ${nextStartRoom.name}`,
        eventType: 'floor_shift',
        room: nextStartRoom,
        level: nextLevel,
        floorMap: nextFloorMap,
        campaign: nextCampaign,
        complianceScore: nextFloorPlayer.complianceScore,
        coherenceBonus: 8,
      });

      setCurrentLevel(nextLevel);
      setFloorMap(nextFloorMap);
      setCampaign(nextCampaign);
      setPlayer(nextFloorPlayer);
      setCurrentRoomId(nextStart);
      setVisitedRoomIds([nextStart]);
      setCompletedQuestIds([]);
      setUnlockedAdventureIds([]);
      setCompletedAdventureIds([]);
      setResolvedDilemmaIds([]);
      setResolvedEncounterIds([]);
      setShrineUsed(false);
      setBossDefeated(false);
      setCombat(null);
      if (nextLevel === 3) {
        setTwistRevealed(true);
        setShowTwistBanner(true);
      }
      soundFx.playUnlock();
      const twistLine =
        'Beyond the Encampment, the air grows thin and crystalline over cracked salt earth. Here in the Forbidden Solitudes, the Man wept in secret—believing himself monstrous even while sharing bread with fiends and angels alike. Speak the Language of Creation backward, comfort his hidden sorrow, and open the Freestanding Door.';
      if (nextLevel === 3) {
        appendLog('dilemma', twistLine);
      }
      appendLog(
        'narrative',
        `You cross the threshold into Sphere ${nextLevel}. ${nextCampaign.entryNarrative} You step into [${nextStartRoom.code}] ${nextStartRoom.name}. ${nextStartRoom.description}`
      );
      appendLog(
        'quest',
        withRoomSurveyTail(
          `Your charge in Sphere ${nextLevel}: ${nextCampaign.overarchingGoal}`,
          nextFloorCtx
        )
      );
      speakNarration(
        withRoomSurveyTail(
          nextLevel === 3
            ? `${twistLine} ${nextCampaign.entryNarrative} Your charge in Sphere 3: ${nextCampaign.overarchingGoal} You stand in ${nextStartRoom.name}. ${nextStartRoom.description}`
            : `You enter Sphere ${nextLevel}. ${nextCampaign.entryNarrative} Your charge: ${nextCampaign.overarchingGoal} You stand in ${nextStartRoom.name}. ${nextStartRoom.description}`,
          nextFloorCtx
        ),
        true
      );
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'The threshold gate refuses to yield.'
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

    const pulse = triggerBicameralPulse({
      inputText: raw,
      eventType: 'command',
      room: currentRoom,
      level: currentLevel,
      floorMap,
      campaign,
      complianceScore: player.complianceScore,
    });

    try {
      const currentCtx = getSurveyContext();
      const liveSurvey = currentCtx ? buildRoomSurvey(currentCtx) : null;
      const roomEncounter =
        currentRoom.encounterId && campaign.bicameralEncounters
          ? campaign.bicameralEncounters[currentRoom.encounterId]
          : undefined;
      const encounterResolved = Boolean(
        roomEncounter && resolvedEncounterIds.includes(roomEncounter.id)
      );
      const gatewayIsReady =
        currentRoom.kind === 'gateway' &&
        bossDefeated &&
        player.keysOnFloor >= floorMap.requiredKeysForGateway;

      const parsed = interpretWithOnboardModel({
        playerInput: raw,
        model: settings.model,
        activeTab,
        level: currentLevel,
        room: currentRoom,
        encounter: roomEncounter,
        encounterResolved,
        combat,
        player,
        aria: pulse.aria,
        lazarusMind: pulse.mind,
        shrineAvailable: currentRoom.kind === 'shrine' && !shrineUsed,
        gatewayReady: gatewayIsReady,
        takeableItems: liveSurvey?.takeableItems ?? [],
      });

      const narration = currentCtx
        ? withRoomSurveyTail(parsed.narratorResponse, currentCtx)
        : parsed.narratorResponse;

      if (parsed.intent === 'move' && parsed.direction) {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        if (combat) {
          const baseBlocked = `${combat.bossName} blocks every exit until the ordeal is settled.`;
          const blockedMsg = currentCtx
            ? withRoomSurveyTail(baseBlocked, currentCtx)
            : baseBlocked;
          appendLog('combat', blockedMsg);
          speakNarration(blockedMsg, true);
        } else {
          moveDirection(parsed.direction);
        }
      } else if (parsed.intent === 'take_item') {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        handleTakeRoomItem(parsed.takenItem || raw);
      } else if (
        parsed.intent === 'resolve_encounter' &&
        roomEncounter &&
        !encounterResolved
      ) {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        const idx = Math.min(
          roomEncounter.choices.length - 1,
          Math.max(0, parsed.choiceIndex ?? 0)
        );
        handleResolveBicameralEncounter(roomEncounter, roomEncounter.choices[idx]);
      } else if (
        parsed.intent === 'use_shrine' &&
        currentRoom.kind === 'shrine' &&
        !shrineUsed
      ) {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        handleUseShrine();
      } else if (parsed.intent === 'combat_action' && combat && parsed.combatAction) {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        handleCombatAction(parsed.combatAction);
      } else if (parsed.intent === 'use_gateway' && currentRoom.kind === 'gateway') {
        if (activeTab !== 'dungeon') setActiveTab('dungeon');
        await handleUseGateway();
      } else if (parsed.intent === 'open_tab' && parsed.tab) {
        if (narration) {
          appendLog('narrative', narration);
          speakNarration(narration, true);
        }
        setActiveTab(parsed.tab);
      } else if (narration) {
        appendLog('narrative', narration);
        speakNarration(narration, true);
      }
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

    const controller = await startOnboardSpeechRecognition({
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
      onTranscript: async (transcript) => {
        setIsListening(false);
        setMicLevel(0);
        micControllerRef.current = null;
        if (transcript.trim()) {
          await submitCommandRef.current(transcript);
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

  const nexusModal = (
    <MultiplayerNexus
      isOpen={showNexusModal}
      onClose={() => setShowNexusModal(false)}
      onStartSession={(_roomId, _mode, archetype) => {
        setSelectedClass(archetype);
        setShowNexusModal(false);
        if (!campaign || gameState !== 'PLAYING') {
          void handleStartNewRun(undefined, archetype);
        }
      }}
      currentRoomState={multiplayerRoom}
      activePeerId={activePeerId}
    />
  );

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
              The Testament of Want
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
                onClick={() => setShowNexusModal(true)}
                className="py-5 border-b-2 border-transparent text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Online Communion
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
                  Three Spheres · Alpha Game Theory × Beta Story Form · Co-op &amp; Versus
                </div>
                <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-50 text-balance">
                  Walk the Waste Beside Want Until Lack Opens Into the Mirror Kingdom
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Journey from the Vale of Summoning through the Encampment of Riven Chains into the Forbidden Solitudes. Alpha calculates every Prisoner&apos;s Dilemma and Nash Shield, Beta maps each chamber along the Hero&apos;s Journey, and The Arbiter plots their synthesis onto the living map as ARIA awakens beside you.
                </p>
                <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-mono text-amber-400">
                    Testimony · {CLASS_PRESETS[selectedClass].label}
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {CLASS_PRESETS[selectedClass].backstory}
                  </p>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    <span className="text-slate-200 font-medium">Vow: </span>
                    {CLASS_PRESETS[selectedClass].drive}
                  </p>
                </div>
              </div>

              <form
                onSubmit={(e) => void handleStartNewRun(e)}
                className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5"
              >
                <div>
                  <h2 className="text-base font-semibold text-slate-100">
                    Choose Your Vessel
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Begin alone or enter Cooperative &amp; Adversarial multiplayer through Online Communion.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {PRIMARY_CLASSES.map((cls) => {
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
                    Cipher Seed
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="submit"
                    disabled={loadingFloor}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 rounded-lg transition-colors cursor-pointer"
                  >
                    {loadingFloor && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>
                      {loadingFloor ? 'Unsealing Sphere 1...' : 'Start Game'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNexusModal(true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold bg-amber-950/60 hover:bg-amber-900/60 border border-amber-700/60 text-amber-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <span>Online Multiplayer</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
        {nexusModal}
      </div>
    );
  }

  // ==================== VICTORY / GAME OVER ====================
  if (gameState === 'VICTORY' || gameState === 'GAME_OVER') {
    const won = gameState === 'VICTORY';
    const defiantEnding = player.complianceScore < 0;
    const victoryTitle = defiantEnding
      ? 'Vines Shatter the Iron Decrees'
      : 'The Freestanding Door Stands Open';
    const victoryBody = defiantEnding
      ? `Through wild defiance and thorns, you shattered the accusing decrees with ${player.relics.length} salvaged relics. Taking Want by the hand, you step out of hunger into the Mirror Kingdom.`
      : `Speaking the Language of Creation backward, you lifted every heavy decree into golden dawn with ${player.relics.length} relics intact. Whispering "I was never broken," you and Want step through the Freestanding Door into the Mirror Kingdom.`;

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
                ? 'THORN RELEASE · MIRROR KINGDOM'
                : 'TESTIMONY OF WANT · MIRROR KINGDOM'
              : 'CHRONICLE SEVERED'}
          </div>
          <h1 className="text-2xl font-semibold text-slate-50">
            {won ? victoryTitle : 'Silence Claims the Waste'}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {won
              ? victoryBody
              : `Your strength gave out in Sphere ${currentLevel}. Should mercy call you back across the threshold, freshly woven spheres and encounters await.`}
          </p>

          <div className="grid grid-cols-3 gap-3 py-4 border-y border-slate-800 font-mono text-xs tabular-nums">
            <div>
              <div className="text-slate-400">Sphere Reached</div>
              <div className="text-base font-semibold text-slate-100 mt-0.5">
                Sphere {currentLevel}/3
              </div>
            </div>
            <div>
              <div className="text-slate-400">ARIA Coherence</div>
              <div className="text-base font-semibold text-cyan-300 mt-0.5">
                {effectiveAria.coherence}%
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

  const activeEncounter: BicameralEncounter | undefined =
    currentRoom.encounterId && campaign.bicameralEncounters
      ? campaign.bicameralEncounters[currentRoom.encounterId]
      : undefined;
  const activeEncounterResolved = Boolean(
    activeEncounter && resolvedEncounterIds.includes(activeEncounter.id)
  );
  const floorEncounters = Object.values(campaign.bicameralEncounters || {});

  const gatewayReady =
    bossDefeated && player.keysOnFloor >= floorMap.requiredKeysForGateway;
  const currentRoomPlot = effectiveMind?.arbiter.plottedNodes[currentRoom.id];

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
            The Testament of Want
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
              onClick={() => {
                voiceEngine.prime();
                setSettings((s) => ({ ...s, muted: !s.muted }));
              }}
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
                resolvedEncounterIds={resolvedEncounterIds}
                bossDefeated={bossDefeated}
                keysOnFloor={player.keysOnFloor}
                disabled={Boolean(combat) || resolvingAdventure || loadingFloor}
                onMoveToAdjacent={moveDirection}
                lazarusMind={effectiveMind}
                peers={multiplayerRoom?.players ?? []}
                activePeerId={activePeerId}
              />

              {/* Directional Movement Pad */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="text-xs text-slate-400 space-y-1">
                  <div className="font-medium text-slate-200">Wayfinding</div>
                  <p>Step onto linked clearings, steer with WASD or arrows, or speak a direction below.</p>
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

              {/* Dynamic Bicameral Encounters Checklist */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-200">
                    Sphere {currentLevel} Encounters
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
                  {floorEncounters.map((enc) => {
                    const done = resolvedEncounterIds.includes(enc.id);
                    const room = getRoomById(floorMap, enc.roomId);
                    return (
                      <div key={enc.id} className="py-2 flex items-center justify-between gap-2">
                        <span className={done ? 'text-slate-500 line-through' : 'text-slate-200'}>
                          [{room?.code}] {enc.title}
                        </span>
                        <span className={`font-mono ${done ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {done ? 'WOVEN' : 'OPEN'}
                        </span>
                      </div>
                    );
                  })}
                  <div className="py-2 flex items-center justify-between gap-2">
                    <span className={bossDefeated ? 'text-slate-500 line-through' : 'text-slate-200'}>
                      [C] {campaign.boss.name}
                    </span>
                    <span className={`font-mono ${bossDefeated ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {bossDefeated ? 'CALMED' : 'GUARDING'}
                    </span>
                  </div>
                </div>
              </div>
            </aside>

            {/* Right Main Column */}
            <div className="lg:col-span-8 space-y-5">
              <AriaEmergencePanel aria={effectiveAria} lazarusMind={effectiveMind} />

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
                      The Solitudes of the Unmaking · Sphere 3 Revelation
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
                    Here in the Forbidden Solitudes, the Man wept in secret—believing himself monstrous while feeding fiends and seraphim alike. The black storm overhead is the tempest of Unforgiven Decrees. Speak the Language of Creation backward, comfort his hidden sorrow, and walk beside Want through the Freestanding Door.
                  </p>
                </section>
              )}

              {/* Current Chamber Card */}
              <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-mono text-emerald-400">
                    Clearing [{currentRoom.code}] · Passages: {currentRoom.exits.join(', ')}
                  </div>
                  <div className="text-xs font-mono text-slate-400">
                    Threads {player.keysOnFloor}/{floorMap.requiredKeysForGateway} · Crucible{' '}
                    {bossDefeated ? 'Calmed' : 'Active'}
                  </div>
                </div>
                <h2 className="text-xl font-semibold text-slate-50">
                  {currentRoom.name}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {currentRoom.description}
                </p>

                {currentRoomPlot && (
                  <div className="rounded-lg border border-slate-800 bg-slate-950/75 px-3.5 py-2.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-purple-300">
                        Beta Story Form: {currentRoomPlot.heroStage}
                      </span>
                      <span className="text-sky-300">
                        Alpha Axis: {currentRoomPlot.gameTheoryAxis}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      <span className="text-emerald-400 font-mono">Arbiter: </span>
                      {currentRoomPlot.arbiterSynthesis}
                    </p>
                  </div>
                )}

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
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Settled Bicameral Encounter badge */}
                {activeEncounter && activeEncounterResolved && (
                  <div className="pt-3 border-t border-slate-800 text-xs font-mono text-emerald-400">
                    Bicameral Crossroads Settled · {activeEncounter.title} ({activeEncounter.heroStage} × {activeEncounter.gameTheoryType})
                  </div>
                )}

                {/* Hearth / Shrine Trigger */}
                {currentRoom.kind === 'shrine' && (
                  <div className="pt-3 border-t border-slate-800">
                    {shrineUsed ? (
                      <div className="text-xs font-mono text-slate-400">
                        The hearth coals glow softly; spring water and bread have already been shared here.
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleUseShrine}
                        className="px-4 py-2 text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Share Hearth Water &amp; Bread (+18 HP, +10 Resolve)
                      </button>
                    )}
                  </div>
                )}

                {/* Threshold Door Trigger */}
                {currentRoom.kind === 'gateway' && (
                  <div className="pt-3 border-t border-slate-800 space-y-3">
                    <div className="text-xs font-mono text-slate-300">
                      Threshold Seal: {gatewayReady ? 'OPEN' : 'SEALED'} · Resonance Threads{' '}
                      {player.keysOnFloor}/{floorMap.requiredKeysForGateway} · Crucible{' '}
                      {bossDefeated ? 'Calmed' : 'Active'}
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
                            ? 'Step Through the Freestanding Door'
                            : loadingFloor
                              ? `Weaving Sphere ${currentLevel + 1}...`
                              : `Cross Into Sphere ${currentLevel + 1}`}
                        </span>
                      </button>
                    ) : (
                      <p className="text-xs text-amber-300">
                        Weave {floorMap.requiredKeysForGateway} Resonance Threads from Bicameral Encounters and calm {campaign.boss.name} before this threshold opens.
                      </p>
                    )}
                  </div>
                )}
              </section>

              {/* Active Unified Bicameral Encounter Panel */}
              {activeEncounter && !activeEncounterResolved && (
                <BicameralEncounterPanel
                  encounter={activeEncounter}
                  showHints={settings.showStrategyHints}
                  onChoose={(choice) =>
                    handleResolveBicameralEncounter(activeEncounter, choice)
                  }
                />
              )}

              {/* Active Crucible Combat */}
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
            resolvedEncounterIds={resolvedEncounterIds}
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

      {nexusModal}
    </div>
  );
}
