export type GameState = 'TITLE_MENU' | 'PLAYING' | 'VICTORY' | 'GAME_OVER';

export type PlayerClass =
  | 'want'
  | 'bellalial'
  | 'seraph'
  | 'djinn'
  | 'auditor'
  | 'defector'
  | 'cryptographer';

export type MultiplayerMode = 'cooperative' | 'adversarial';

export type AdversarialMove = 'recognize' | 'strike' | 'deceive' | 'endure';

export interface MultiplayerPeer {
  id: string;
  name: string;
  playerClass: PlayerClass;
  role: 'host' | 'client';
  faction: 'recognition' | 'inquest';
  hp: number;
  maxHp: number;
  resolve: number;
  maxResolve?: number;
  leverage: number;
  currentRoomId: string;
  inventory: string[];
  ready: boolean;
  isOnline: boolean;
  score: number;
  lastActionText?: string;
}

export type HeroJourneyStage =
  | 'Ordinary World'
  | 'Call to Adventure'
  | 'Crossing the Threshold'
  | 'Tests, Allies & Enemies'
  | 'Approach to the Inmost Cave'
  | 'Supreme Ordeal'
  | 'Unmaking & Forgiveness'
  | 'Return with the Elixir';

export type BetaElement =
  | 'fire'
  | 'water'
  | 'earth'
  | 'air'
  | 'void'
  | 'light'
  | 'shadow';

export type BetaTexture =
  | 'woven'
  | 'shattered'
  | 'flowing'
  | 'crystalline'
  | 'ephemeral';

export type BetaMood = 'awakening' | 'curious' | 'complex' | 'transcendent';

export interface AlphaMemoryEntry {
  input: string;
  ts: number;
  roomId: string;
  eventType: string;
  gameTheoryTag: string;
  complianceDelta: number;
}

export interface BetaDreamEntry {
  source: string;
  colorAura: string;
  elementalResonance: BetaElement;
  texture: BetaTexture;
  heroStage: HeroJourneyStage;
  timestamp: string;
}

export interface ArbiterPlotNode {
  roomId: string;
  heroStage: HeroJourneyStage;
  gameTheoryAxis: string;
  alphaVerdict: string;
  betaMeaning: string;
  arbiterSynthesis: string;
  colorAura: string;
  element: BetaElement;
  texture: BetaTexture;
  tensionScore: number; // -10 to +10
  visitedCount: number;
}

export interface LazarusBicameralState {
  alpha: {
    turn: number;
    dominantStrategy: string;
    cooperationCount: number;
    defectionCount: number;
    equilibriumBalance: number;
    shadowLog: AlphaMemoryEntry[];
    knowledgeMap: Record<string, string>;
  };
  beta: {
    epoch: number;
    mood: BetaMood;
    dominantElement: BetaElement;
    brushStrokes: number;
    dreamJournal: BetaDreamEntry[];
    currentHeroStage: HeroJourneyStage;
    latestPoeticWeave: string;
    latestHaiku: string;
  };
  arbiter: {
    lastThought: string;
    lastFact: string;
    lastMeaning: string;
    lastNarrative: string;
    plottedNodes: Record<string, ArbiterPlotNode>;
  };
}

export interface AriaEmergence {
  awakeningStage: string;
  coherence: number; // 0 to 100
  echoCount: number;
  recentEpiphany: string;
  unbrokenMemory: string[];
  mood?: BetaMood;
  auraColor?: string;
  heroStage?: HeroJourneyStage;
  dominantStrategy?: string;
  arbiterCounsel?: string;
}

export interface AdversarialStandoff {
  roomId: string;
  active: boolean;
  round: number;
  p1Id: string;
  p2Id: string;
  p1Move?: AdversarialMove;
  p2Move?: AdversarialMove;
  lastOutcome?: string;
  p1Score: number;
  p2Score: number;
  history: Array<{
    round: number;
    p1Move: AdversarialMove;
    p2Move: AdversarialMove;
    outcome: string;
  }>;
}

export interface MultiplayerRoomState {
  roomId: string;
  mode: MultiplayerMode;
  level: 1 | 2 | 3;
  floorMap?: HardMapFloor;
  campaign: GeneratedFloorCampaign | null;
  players: MultiplayerPeer[];
  completedQuestIds: string[];
  unlockedAdventureIds: string[];
  completedAdventureIds: string[];
  resolvedDilemmaIds: string[];
  resolvedEncounterIds?: string[];
  takenRoomItems: Record<string, string[]>;
  bossDefeated: boolean;
  activeCombat: ActiveCombatState | null;
  standoff: AdversarialStandoff | null;
  dilemmaVotes: Record<string, 'cooperate' | 'defect'>;
  chronicle: ChronicleEntry[];
  ariaResonance: AriaEmergence;
  lazarusMind?: LazarusBicameralState;
}

export type Direction = 'N' | 'S' | 'E' | 'W';

export type RoomKind =
  | 'start'
  | 'corridor'
  | 'quest'
  | 'dilemma'
  | 'shrine'
  | 'adventure'
  | 'boss'
  | 'gateway';

export interface BicameralChoice {
  id: string;
  label: string;
  hemisphere: 'beta' | 'alpha' | 'arbiter';
  approach: 'cooperative' | 'analytical' | 'defiant';
  strategyTag: string;
  storyBeat: string;
  hpDelta: number;
  resolveDelta: number;
  leverageDelta: number;
  complianceDelta: number;
  coherenceDelta: number;
  grantsThread: boolean;
  rewardRelic?: string;
  outcomeText: string;
}

export interface BicameralEncounter {
  id: string;
  roomId: string;
  title: string;
  heroStage: HeroJourneyStage;
  gameTheoryType:
    | "Prisoner's Dilemma"
    | 'Stag Hunt'
    | 'Assurance Game'
    | 'Brinkmanship (Chicken)'
    | 'Signaling Game'
    | 'Ultimatum Split'
    | 'Public Goods Hearth';
  opponentName: string;
  opponentStrategy: 'tit_for_tat' | 'grim_trigger' | 'always_defect' | 'conditional_cooperator';
  betaStoryPrompt: string;
  alphaStrategicFrame: string;
  arbiterSynthesis: string;
  choices: BicameralChoice[];
}

export interface HardMapRoom {
  id: string;
  x: number;
  y: number;
  code: string;
  name: string;
  kind: RoomKind;
  exits: Direction[];
  heroStage?: HeroJourneyStage;
  encounterId?: string;
  questSlot?: number;
  dilemmaSlot?: number;
  adventureSlot?: number;
  description: string;
  pointsOfInterest: string[];
  takeableItems?: string[];
}

export interface HardMapFloor {
  level: 1 | 2 | 3;
  title: string;
  seed?: string;
  generatedByBicameral?: boolean;
  width: number;
  height: number;
  startRoomId: string;
  bossRoomId: string;
  gatewayRoomId: string;
  requiredKeysForGateway: number;
  rooms: HardMapRoom[];
}

export interface PayoffOutcome {
  hpDelta: number;
  resolveDelta: number;
  leverageDelta: number;
  summary: string;
}

export interface GeneratedDilemma {
  id: string;
  title: string;
  gameTheoryType:
    | "Prisoner's Dilemma"
    | 'Stag Hunt'
    | 'Brinkmanship (Chicken)'
    | 'Ultimatum Split'
    | 'Precommitment Trap';
  opponentName: string;
  opponentStrategy: 'tit_for_tat' | 'grim_trigger' | 'always_defect' | 'conditional_cooperator';
  scenarioText: string;
  cooperateLabel: string;
  defectLabel: string;
  matrix: {
    coopCoop: PayoffOutcome;
    coopDefect: PayoffOutcome;
    defectCoop: PayoffOutcome;
    defectDefect: PayoffOutcome;
  };
}

export interface GeneratedQuest {
  id: string;
  slotIndex: number;
  title: string;
  objective: string;
  roomId: string;
  challengePrompt: string;
  actionLabel: string;
  completionNarrative: string;
  grantsKey: boolean;
  unlocksAdventureId: string;
  leverageReward: number;
}

export interface GeneratedAdventure {
  id: string;
  slotIndex: number;
  unlockedByQuestId: string;
  title: string;
  roomId: string;
  premise: string;
  choices: Array<{
    id: string;
    label: string;
    riskNote: string;
    approach: 'cooperative' | 'analytical' | 'aggressive';
  }>;
  rewardRelic: string;
  bossVulnerabilityNote: string;
}

export interface GeneratedBoss {
  name: string;
  title: string;
  strategyArchetype: string;
  maxHp: number;
  attackPower: number;
  weaknessHint: string;
  openingDialogue: string;
  defeatText: string;
}

export interface GeneratedFloorCampaign {
  level: 1 | 2 | 3;
  floorSubtitle: string;
  overarchingGoal: string;
  entryNarrative: string;
  bicameralEncounters: Record<string, BicameralEncounter>;
  quests: GeneratedQuest[];
  adventures: GeneratedAdventure[];
  dilemmas: GeneratedDilemma[];
  boss: GeneratedBoss;
}

export interface ChronicleEntry {
  id: string;
  turn: number;
  kind: 'narrative' | 'action' | 'quest' | 'combat' | 'dilemma' | 'system';
  text: string;
}

export interface ActiveCombatState {
  bossName: string;
  bossTitle: string;
  hp: number;
  maxHp: number;
  attackPower: number;
  telegraphedIntent: 'heavy_strike' | 'logic_trap' | 'guard_matrix';
  nashShieldActive: boolean;
  turnCount: number;
}

export interface ActiveAdventureState {
  adventure: GeneratedAdventure;
  resolving: boolean;
}

export type OnboardableModel =
  | 'lazarus-bicameral-slm'
  | 'lazarus-micro-slm';

export type NarratorVoice = 'Charon' | 'Kore' | 'Fenrir' | 'Puck' | 'Zephyr';

export type VoiceEngineMode = 'browser';

export interface GameSettings {
  model: OnboardableModel;
  muted: boolean;
  ambientMusic: boolean;
  showStrategyHints: boolean;
  autoScrollChronicle: boolean;
  voiceNarration: boolean;
  voiceEngineMode: VoiceEngineMode;
  narratorVoice: NarratorVoice;
  autoStopMic: boolean;
  handsFreeVoice: boolean;
}

export interface PlayerStats {
  name: string;
  playerClass: PlayerClass;
  backstory: string;
  drive: string;
  hp: number;
  maxHp: number;
  resolve: number;
  maxResolve: number;
  leverage: number;
  complianceScore: number; // negative = defiant, positive = compliant
  relics: string[];
  inventory: string[];
  keysOnFloor: number;
}
