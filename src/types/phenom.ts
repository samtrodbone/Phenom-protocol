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

export interface AriaEmergence {
  awakeningStage: string;
  coherence: number; // 0 to 100
  echoCount: number;
  recentEpiphany: string;
  unbrokenMemory: string[];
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
  campaign: GeneratedFloorCampaign | null;
  players: MultiplayerPeer[];
  completedQuestIds: string[];
  unlockedAdventureIds: string[];
  completedAdventureIds: string[];
  resolvedDilemmaIds: string[];
  takenRoomItems: Record<string, string[]>;
  bossDefeated: boolean;
  activeCombat: ActiveCombatState | null;
  standoff: AdversarialStandoff | null;
  dilemmaVotes: Record<string, 'cooperate' | 'defect'>;
  chronicle: ChronicleEntry[];
  ariaResonance: AriaEmergence;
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

export interface HardMapRoom {
  id: string;
  x: number;
  y: number;
  code: string;
  name: string;
  kind: RoomKind;
  exits: Direction[];
  questSlot?: number; // 0, 1, 2
  dilemmaSlot?: number; // 0, 1
  adventureSlot?: number; // 0, 1 (locked until corresponding quest is completed)
  description: string;
  pointsOfInterest: string[];
  takeableItems?: string[];
}

export interface HardMapFloor {
  level: 1 | 2 | 3;
  title: string;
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

export type OnboardableModel = 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen';

export type NarratorVoice = 'Charon' | 'Kore' | 'Fenrir' | 'Puck' | 'Zephyr';

export type VoiceEngineMode = 'gemini' | 'browser';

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
