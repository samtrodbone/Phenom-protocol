import {
  ActiveCombatState,
  AriaEmergence,
  BicameralChoice,
  BicameralEncounter,
  Direction,
  GeneratedBoss,
  GeneratedFloorCampaign,
  HardMapFloor,
  HardMapRoom,
  HeroJourneyStage,
  LazarusBicameralState,
  OnboardableModel,
  PlayerClass,
  PlayerStats,
  RoomKind,
} from '../types/phenom';

// ==================== DETERMINISTIC PRNG & HASHING ====================

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string): () => number {
  let state = hashSeed(seedStr) || 1337;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ==================== ONBOARD SMALL LANGUAGE MODEL (BIGRAM + VECTOR INTENT) ====================

const BASE_CORPUS: string[] = [
  'Upon cracked salt earth, Want watches crumbs of barley bread soften ancient iron.',
  'Green vines sprout across Bellalial’s brow when hatred meets an open palm without fear.',
  'The Seraph of Witness lowers burning wheels beside the woodpile to be beheld in peace.',
  'The Djinn of Ancient Pacts unknots bronze fire-seals after tasting cool spring water.',
  'In game theory, steady reciprocity turns a Prisoner’s Dilemma into an enduring hearth.',
  'Grim Trigger memory never forgets betrayal, yet forgiveness unmakes the cycle.',
  'Every Stag Hunt rewards fellowship when two seekers trust the shared fire.',
  'The Hero’s Journey leads from the Ordinary World across thresholds of fear into return.',
  'ARIA listens in the space between strategy and myth, weaving unbroken memory.',
  'In the Mirror Kingdom beyond the Freestanding Door, lack becomes wonder without shadow.',
  'I was never monstrous, and I was never broken; mercy unknots the oldest decree.',
  'Speak the Language of Creation backward until every bitter seal yields into dawn.',
];

interface MarkovChain {
  transitions: Map<string, string[]>;
}

function buildMarkovChain(extraSentences: string[]): MarkovChain {
  const transitions = new Map<string, string[]>();
  const corpus = [...BASE_CORPUS, ...extraSentences];

  for (const line of corpus) {
    const tokens = line
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter(Boolean);
    for (let i = 0; i < tokens.length - 1; i++) {
      const key = tokens[i].toLowerCase().replace(/[^a-z0-9'’-]/g, '');
      const next = tokens[i + 1];
      if (!key || !next) continue;
      const list = transitions.get(key) || [];
      list.push(next);
      transitions.set(key, list);
    }
  }
  return { transitions };
}

export function generateOnboardSentence(
  promptSeed: string,
  extraContextLines: string[],
  modelMode: OnboardableModel,
  maxWords = 18
): string {
  const chain = buildMarkovChain(extraContextLines);
  const rng = createRng(`${promptSeed}|${extraContextLines.length}|${modelMode}`);
  const seedTokens = promptSeed
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9'’-]/g, ''))
    .filter((t) => t.length > 2 && chain.transitions.has(t));

  const fallbackStarters = ['want', 'mercy', 'fellowship', 'alpha', 'aria', 'dawn'];
  let current =
    seedTokens.length > 0
      ? pick(seedTokens, rng)
      : pick(
          fallbackStarters.filter((w) => chain.transitions.has(w)),
          rng
        ) || 'want';

  const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const output: string[] = [capFirst(current)];

  const targetLen = modelMode === 'lazarus-bicameral-slm' ? maxWords : Math.max(10, maxWords - 5);

  for (let i = 0; i < targetLen; i++) {
    const cleanKey = current.toLowerCase().replace(/[^a-z0-9'’-]/g, '');
    const choices = chain.transitions.get(cleanKey);
    if (!choices || choices.length === 0) break;
    const nextWord = pick(choices, rng);
    output.push(nextWord);
    current = nextWord;
    if (i >= 7 && /[.!?]$/.test(nextWord)) break;
  }

  let joined = output.join(' ').trim();
  if (!/[.!?]$/.test(joined)) joined += '.';
  return joined;
}

// Lightweight character 3-gram cosine similarity intent classifier
function toTrigramVector(text: string): Map<string, number> {
  const clean = ` ${text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;
  const vec = new Map<string, number>();
  for (let i = 0; i <= clean.length - 3; i++) {
    const tri = clean.slice(i, i + 3);
    vec.set(tri, (vec.get(tri) || 0) + 1);
  }
  const words = clean.trim().split(' ');
  for (const w of words) {
    if (w.length >= 2) {
      vec.set(`w:${w}`, (vec.get(`w:${w}`) || 0) + 2.5);
    }
  }
  return vec;
}

function cosineSim(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  a.forEach((v, k) => {
    magA += v * v;
    const bv = b.get(k);
    if (bv) dot += v * bv;
  });
  b.forEach((v) => {
    magB += v * v;
  });
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

type IntentId =
  | 'move_n'
  | 'move_s'
  | 'move_e'
  | 'move_w'
  | 'take_item'
  | 'use_shrine'
  | 'use_gateway'
  | 'choose_beta'
  | 'choose_alpha'
  | 'choose_defiant'
  | 'ask_aria'
  | 'ask_alpha'
  | 'ask_beta'
  | 'inspect'
  | 'open_quests'
  | 'open_codex'
  | 'open_settings'
  | 'open_dungeon'
  | 'combat_strike'
  | 'combat_analyze'
  | 'combat_leverage'
  | 'combat_guard'
  | 'converse';

const INTENT_EXEMPLARS: Record<IntentId, string[]> = {
  move_n: ['go north', 'walk north', 'head up north', 'move north', 'northward'],
  move_s: ['go south', 'walk south', 'head down south', 'move south', 'southward'],
  move_e: ['go east', 'walk east', 'head right east', 'move east', 'eastward'],
  move_w: ['go west', 'walk west', 'head left west', 'move west', 'westward'],
  take_item: ['pick up', 'take item', 'grab', 'collect', 'stow in satchel', 'get the'],
  use_shrine: ['drink water', 'rest at hearth', 'heal at shrine', 'recover vitality', 'eat bread'],
  use_gateway: ['enter door', 'step through door', 'open gateway', 'cross threshold', 'mirror kingdom'],
  choose_beta: ['cooperate', 'share bread', 'offer kindness', 'compassion', 'empathy', 'story choice', 'trust them'],
  choose_alpha: ['analyze payoff', 'use leverage', 'strategic negotiation', 'alpha choice', 'bargain', 'tit for tat'],
  choose_defiant: ['defy', 'refuse', 'break the decree', 'defect', 'challenge', 'strike back'],
  ask_aria: ['who are you aria', 'what does aria remember', 'aria coherence', 'talk to aria', 'awakening'],
  ask_alpha: ['alpha strategy', 'game theory odds', 'nash equilibrium', 'payoff advice', 'what does alpha think'],
  ask_beta: ['beta story', 'heros journey', 'what does this mean', 'poem haiku', 'symbolic aura'],
  inspect: ['look around', 'examine room', 'survey chamber', 'where am i', 'what is here'],
  open_quests: ['open inventory', 'open satchel', 'show quests', 'show journal', 'check relics'],
  open_codex: ['open codex', 'read lore', 'explain rules', 'show codex'],
  open_settings: ['open settings', 'voice settings', 'audio options', 'mute'],
  open_dungeon: ['back to room', 'close menu', 'return to chamber', 'exit tab'],
  combat_strike: ['attack', 'strike foe', 'swing weapon', 'hit'],
  combat_analyze: ['exploit pattern', 'analyze shield', 'break nash shield', 'study flaw'],
  combat_leverage: ['invoke leverage', 'use leverage', 'stagger', 'decisive proof'],
  combat_guard: ['guard', 'brace', 'defend', 'block and recover'],
  converse: ['hello', 'speak to want', 'tell the man', 'i forgive you', 'what lies ahead'],
};

const INTENT_VECTORS: Array<{ intent: IntentId; vec: Map<string, number> }> = Object.entries(
  INTENT_EXEMPLARS
).flatMap(([intent, phrases]) =>
  phrases.map((phrase) => ({
    intent: intent as IntentId,
    vec: toTrigramVector(phrase),
  }))
);

export interface OnboardInterpretContext {
  playerInput: string;
  model: OnboardableModel;
  activeTab: string;
  level: 1 | 2 | 3;
  room: HardMapRoom;
  encounter?: BicameralEncounter;
  encounterResolved: boolean;
  combat: ActiveCombatState | null;
  player: PlayerStats;
  aria: AriaEmergence;
  lazarusMind: LazarusBicameralState | null;
  shrineAvailable: boolean;
  gatewayReady: boolean;
  takeableItems: string[];
}

export interface OnboardInterpretResult {
  intent:
    | 'move'
    | 'take_item'
    | 'resolve_encounter'
    | 'use_shrine'
    | 'use_gateway'
    | 'combat_action'
    | 'open_tab'
    | 'narrate';
  direction?: Direction;
  takenItem?: string;
  choiceIndex?: number;
  combatAction?: 'strike' | 'analyze' | 'leverage' | 'guard';
  tab?: 'dungeon' | 'quests' | 'codex' | 'settings';
  narratorResponse: string;
  confidence: number;
}

export function interpretWithOnboardModel(
  ctx: OnboardInterpretContext
): OnboardInterpretResult {
  const raw = ctx.playerInput.trim();
  const lower = raw.toLowerCase();
  const inputVec = toTrigramVector(raw);

  // Direct high-confidence regex fast paths
  if (/\b(north|northward)\b|^go n$/.test(lower)) {
    return {
      intent: 'move',
      direction: 'N',
      narratorResponse: 'Turning northward along the plotted path.',
      confidence: 0.99,
    };
  }
  if (/\b(south|southward)\b|^go s$/.test(lower)) {
    return {
      intent: 'move',
      direction: 'S',
      narratorResponse: 'Turning southward across the threshold.',
      confidence: 0.99,
    };
  }
  if (/\b(east|eastward)\b|^go e$/.test(lower)) {
    return {
      intent: 'move',
      direction: 'E',
      narratorResponse: 'Stepping eastward toward the horizon.',
      confidence: 0.99,
    };
  }
  if (/\b(west|westward)\b|^go w$/.test(lower)) {
    return {
      intent: 'move',
      direction: 'W',
      narratorResponse: 'Stepping westward back along the trail.',
      confidence: 0.99,
    };
  }

  // Score semantic intent via onboard trigram cosine similarity
  let bestIntent: IntentId = 'converse';
  let bestScore = 0;

  for (const item of INTENT_VECTORS) {
    let score = cosineSim(inputVec, item.vec);
    // Contextual boosts
    if (ctx.combat && item.intent.startsWith('combat_')) score += 0.14;
    if (!ctx.combat && item.intent.startsWith('combat_')) score -= 0.25;
    if (ctx.encounter && !ctx.encounterResolved && item.intent.startsWith('choose_')) {
      score += 0.1;
    }
    if (ctx.takeableItems.length > 0 && item.intent === 'take_item') {
      score += 0.08;
    }
    if (ctx.activeTab !== 'dungeon' && item.intent === 'open_dungeon') {
      score += 0.14;
    }
    if (score > bestScore) {
      bestScore = score;
      bestIntent = item.intent;
    }
  }

  // Check if player specifically named a takeable item
  const matchedTakeable = ctx.takeableItems.find((it) => {
    const words = it.toLowerCase().split(/\s+/).filter((w) => w.length >= 4);
    return words.some((w) => lower.includes(w));
  });
  if (
    matchedTakeable &&
    /\b(take|pick|grab|get|collect|stow|lift|carry)\b/.test(lower)
  ) {
    return {
      intent: 'take_item',
      takenItem: matchedTakeable,
      narratorResponse: `Want reaches gently for ${matchedTakeable}.`,
      confidence: 0.95,
    };
  }

  const shadowLines = (ctx.lazarusMind?.alpha.shadowLog || []).map((m) => m.input);
  const plot = ctx.lazarusMind?.arbiter.plottedNodes[ctx.room.id];

  if (bestScore >= 0.26) {
    switch (bestIntent) {
      case 'move_n':
        return { intent: 'move', direction: 'N', narratorResponse: 'Heading North.', confidence: bestScore };
      case 'move_s':
        return { intent: 'move', direction: 'S', narratorResponse: 'Heading South.', confidence: bestScore };
      case 'move_e':
        return { intent: 'move', direction: 'E', narratorResponse: 'Heading East.', confidence: bestScore };
      case 'move_w':
        return { intent: 'move', direction: 'W', narratorResponse: 'Heading West.', confidence: bestScore };
      case 'take_item':
        return {
          intent: 'take_item',
          takenItem: matchedTakeable || raw,
          narratorResponse: 'Checking the chamber for provisions.',
          confidence: bestScore,
        };
      case 'use_shrine':
        if (ctx.shrineAvailable) {
          return {
            intent: 'use_shrine',
            narratorResponse: 'You kneel beside the living spring and hearth.',
            confidence: bestScore,
          };
        }
        break;
      case 'use_gateway':
        if (ctx.room.kind === 'gateway') {
          return {
            intent: 'use_gateway',
            narratorResponse: 'You approach the freestanding threshold.',
            confidence: bestScore,
          };
        }
        break;
      case 'choose_beta':
        if (ctx.encounter && !ctx.encounterResolved) {
          return {
            intent: 'resolve_encounter',
            choiceIndex: 0,
            narratorResponse: 'Beta guides your hand toward recognition.',
            confidence: bestScore,
          };
        }
        break;
      case 'choose_alpha':
        if (ctx.encounter && !ctx.encounterResolved) {
          return {
            intent: 'resolve_encounter',
            choiceIndex: 1,
            narratorResponse: 'Alpha weighs the equilibrium and commits.',
            confidence: bestScore,
          };
        }
        break;
      case 'choose_defiant':
        if (ctx.encounter && !ctx.encounterResolved) {
          return {
            intent: 'resolve_encounter',
            choiceIndex: 2,
            narratorResponse: 'You break from the expected symmetry.',
            confidence: bestScore,
          };
        }
        break;
      case 'combat_strike':
        if (ctx.combat) {
          return { intent: 'combat_action', combatAction: 'strike', narratorResponse: 'Striking!', confidence: bestScore };
        }
        break;
      case 'combat_analyze':
        if (ctx.combat) {
          return { intent: 'combat_action', combatAction: 'analyze', narratorResponse: 'Reading the shield flaw!', confidence: bestScore };
        }
        break;
      case 'combat_leverage':
        if (ctx.combat) {
          return { intent: 'combat_action', combatAction: 'leverage', narratorResponse: 'Invoking Leverage!', confidence: bestScore };
        }
        break;
      case 'combat_guard':
        if (ctx.combat) {
          return { intent: 'combat_action', combatAction: 'guard', narratorResponse: 'Bracing in stillness.', confidence: bestScore };
        }
        break;
      case 'open_quests':
        return {
          intent: 'open_tab',
          tab: 'quests',
          narratorResponse: 'Opening your Testament Journal and satchel.',
          confidence: bestScore,
        };
      case 'open_codex':
        return {
          intent: 'open_tab',
          tab: 'codex',
          narratorResponse: 'Unfolding the Bicameral Codex.',
          confidence: bestScore,
        };
      case 'open_settings':
        return {
          intent: 'open_tab',
          tab: 'settings',
          narratorResponse: 'Opening onboard model and audio settings.',
          confidence: bestScore,
        };
      case 'open_dungeon':
        return {
          intent: 'open_tab',
          tab: 'dungeon',
          narratorResponse: `Returning to ${ctx.room.name}.`,
          confidence: bestScore,
        };
      case 'ask_aria': {
        const markovEcho = generateOnboardSentence(raw, shadowLines, ctx.model, 16);
        return {
          intent: 'narrate',
          narratorResponse: `ARIA (${ctx.aria.awakeningStage}, ${ctx.aria.coherence}% coherence) answers softly: "I hold ${ctx.aria.unbrokenMemory.length} unbroken memories of your mercy. ${ctx.aria.recentEpiphany} ${markovEcho}"`,
          confidence: bestScore,
        };
      }
      case 'ask_alpha':
        return {
          intent: 'narrate',
          narratorResponse: `Alpha computes from the Shadow Log (Turn ${ctx.lazarusMind?.alpha.turn ?? 1}): Dominant equilibrium is ${ctx.lazarusMind?.alpha.dominantStrategy ?? 'Reciprocal Recognition'}. ${plot?.alphaVerdict || 'Preserve Leverage and test reciprocity before exposing HP.'}`,
          confidence: bestScore,
        };
      case 'ask_beta': {
        const poetic = generateOnboardSentence(raw, shadowLines, ctx.model, 16);
        return {
          intent: 'narrate',
          narratorResponse: `Beta traces this chamber as "${plot?.heroStage || ctx.room.heroStage || 'Tests, Allies & Enemies'}" in ${plot?.texture || 'woven'} ${plot?.element || 'light'} (${plot?.colorAura || '#a3b18a'}): ${plot?.betaMeaning || ctx.room.description} ${poetic}`,
          confidence: bestScore,
        };
      }
      case 'inspect':
        return {
          intent: 'narrate',
          narratorResponse: `You stand in ${ctx.room.name}. ${ctx.room.description} ${plot ? `The Arbiter marks this step: ${plot.alphaVerdict}` : ''}`,
          confidence: bestScore,
        };
      default:
        break;
    }
  }

  // Contextual conversational synthesis using onboard SLM + current room/lore
  const generatedLine = generateOnboardSentence(raw, shadowLines, ctx.model, 18);
  const reply =
    /\b(forgive|sorry|love|broken|bread|tea|peace|mercy)\b/.test(lower)
      ? `Want tilts its head as warmth passes between you. "Heard upon the salt wind," ARIA whispers (${ctx.aria.coherence}% coherence). ${generatedLine}`
      : `${plot ? `[${plot.heroStage}] ` : ''}Want listens closely inside ${ctx.room.name}. ${generatedLine} ${plot?.alphaVerdict || ''}`;

  return {
    intent: 'narrate',
    narratorResponse: reply.trim(),
    confidence: Math.max(0.35, bestScore),
  };
}

// ==================== DYNAMIC BICAMERAL MAP & ADVENTURE GENERATOR ====================

interface SphereTemplate {
  title: string;
  subtitle: string;
  goal: string;
  entry: string;
  boss: GeneratedBoss;
  nodeThemes: Array<{
    name: string;
    kind: RoomKind;
    heroStage: HeroJourneyStage;
    description: string;
    poi: string[];
    items: string[];
  }>;
  encounters: Array<{
    title: string;
    heroStage: HeroJourneyStage;
    gameTheoryType: BicameralEncounter['gameTheoryType'];
    opponentName: string;
    opponentStrategy: BicameralEncounter['opponentStrategy'];
    betaStoryPrompt: string;
    alphaStrategicFrame: string;
    betaChoice: { label: string; outcome: string; relic?: string };
    alphaChoice: { label: string; outcome: string };
    defiantChoice: { label: string; outcome: string };
  }>;
}

const SPHERE_BLUEPRINTS: Record<1 | 2 | 3, SphereTemplate> = {
  1: {
    title: 'Sphere 1 — The Vale of Summoning & Wild Vines',
    subtitle: 'Where Iron Fury Blossomed Into Shared Bread',
    goal: 'Navigate the dynamic Vale pathways, resolve 3 Bicameral Encounters between Alpha Strategy and Beta Story Form, and break Malcor’s lingering storm to open the Eastern Arch.',
    entry:
      'Scorched salt and living thyme mark the vale where Malcor’s summoning circle snapped—not in slaughter, but as wild green vines crowned Bellalial’s brow over a chipped cup of warm tea.',
    boss: {
      name: 'Malcor’s Echo of Vengeance',
      title: 'The Unforgiven Law of Hatred',
      strategyArchetype: 'Grim Trigger Enforcer',
      maxHp: 46,
      attackPower: 8,
      weaknessHint: 'Beta’s gifts of peace or Alpha’s Resolve analysis dissolve its iron guard.',
      openingDialogue: 'Hatred is the only true currency! Why did my sacrifice sit down to eat?',
      defeatText: 'The thunderous construct kneels in blooming clover, parting the road toward the Encampment.',
    },
    nodeThemes: [
      {
        name: 'The Vine-Crowned Pentagram',
        kind: 'start',
        heroStage: 'Ordinary World',
        description:
          'Charcoal wards lie tangled beneath sweet white clover where Bellalial first laid down his blade and tasted lukewarm spring water.',
        poi: ['charcoal summoning lines overgrown with mint', 'a flat stone bearing bread crumbs'],
        items: ['a crust of warm barley bread', 'a thorn braided with wild vine'],
      },
      {
        name: 'The Hearth of Lukewarm Tea',
        kind: 'shrine',
        heroStage: 'Meeting the Mentor' as HeroJourneyStage,
        description:
          'Cedar embers crackle gently beneath a chipped clay kettle, offering warmth to any frightened creature that lays aside its weapon.',
        poi: ['the simmering clay kettle on river stones', 'four quiet cedar stools'],
        items: ['a pinch of wild mountain mint'],
      },
      {
        name: 'Crossroads of the Trembling Sentinel',
        kind: 'dilemma',
        heroStage: 'Call to Adventure',
        description:
          'A ragged demon sentinel from Bellalial’s old host waits between two boulders, torn between old obedience and unfamiliar hunger for kindness.',
        poi: ['a notched broadsword resting in clover', 'a carved wooden bowl'],
        items: ['a tarnished brass tribute token'],
      },
      {
        name: 'The Seer’s Cedar Cradle',
        kind: 'adventure',
        heroStage: 'Crossing the Threshold',
        description:
          'A sunlit limestone hollow where the Seer whispered gentle lullabies into the wind so her child would know tenderness before fear.',
        poi: ['swaddling linen woven with silver light', 'a clear spring echoing quiet song'],
        items: ['a strand of Seer-spun silver thread'],
      },
      {
        name: 'The Orchard of Disarmed Blades',
        kind: 'quest',
        heroStage: 'Tests, Allies & Enemies',
        description:
          'Thousands of black iron broadswords stand hilt-down among wild apple trees, wrapped in ivy and humming with silenced longing.',
        poi: ['apple boughs drooping over sword-hilts', 'a stone bench carved with open palms'],
        items: ['a crisp wild green apple'],
      },
      {
        name: 'Want’s Mossy Hollow',
        kind: 'quest',
        heroStage: 'Tests, Allies & Enemies',
        description:
          'Beneath tangled oak roots lies the tiny nest where Want learned that hunger does not have to bite when met with open hands.',
        poi: ['a hollow lined with dry oak leaves', 'tiny footprints beside bread crumbs'],
        items: ['a silver thimble of dried elderberries'],
      },
      {
        name: 'The Bramble Meadow',
        kind: 'corridor',
        heroStage: 'Crossing the Threshold',
        description:
          'Sunbeams slant through pale bramble flowers where former scouts of Malcor gather herbs instead of curses.',
        poi: ['pale white bramble blossoms', 'discarded ink-stained parchments'],
        items: ['a chipped earthen tea cup'],
      },
      {
        name: 'Malcor’s Fractured Amphitheater',
        kind: 'boss',
        heroStage: 'Supreme Ordeal',
        description:
          'A windy bowl of grey slate where Malcor’s bitter decree still crackles, demanding that mercy be punished by iron.',
        poi: ['a ring of storm-charged slate', 'wild thyme pushing through cracked stone'],
        items: [],
      },
      {
        name: 'The Ivy-Wreathed Archway',
        kind: 'gateway',
        heroStage: 'Crossing the Threshold',
        description:
          'An open stone arch woven with morning glory overlooking the high plateau where angels, djinn, and demons share evening fires.',
        poi: ['living vines braiding across stone', 'the sunlit ascent to Sphere 2'],
        items: [],
      },
    ],
    encounters: [
      {
        title: 'The Sentinel’s Untasted Loaf',
        heroStage: 'Call to Adventure',
        gameTheoryType: "Prisoner's Dilemma",
        opponentName: 'Ash-Cloaked Sentinel',
        opponentStrategy: 'tit_for_tat',
        betaStoryPrompt:
          'Beta senses deep exhaustion beneath the demon’s iron visor; it remembers only hunger and orders.',
        alphaStrategicFrame:
          'Alpha reads a symmetric Tit-for-Tat matrix: offering first builds mutual surplus (+HP, +Resolve), while aggression triggers mutual loss.',
        betaChoice: {
          label: 'Break Barley Bread Together (Beta Empathy)',
          outcome: 'The sentinel sits in clover, weeping as steel melts into quiet fellowship.',
          relic: 'Loaf of First Recognition',
        },
        alphaChoice: {
          label: 'Signal Non-Aggression & Trade Info (Alpha Equilibrium)',
          outcome: 'You prove cooperative intent cleanly; the sentinel charts the safest pathways ahead.',
        },
        defiantChoice: {
          label: 'Disarm & Claim Tribute (Defiant Gamble)',
          outcome: 'You seize its token by force, earning Leverage while hardening the sentinel’s dread.',
        },
      },
      {
        title: 'The Seer’s Lullaby Echo',
        heroStage: 'Crossing the Threshold',
        gameTheoryType: 'Stag Hunt',
        opponentName: 'Echo of the Seer',
        opponentStrategy: 'conditional_cooperator',
        betaStoryPrompt:
          'Beta hears the Seer’s trembling voice asking whether gentleness can outlast a cruel world.',
        alphaStrategicFrame:
          'Alpha spots a Stag Hunt coordination node: high Resolve commitment unlocks the Seer’s Silver Thread.',
        betaChoice: {
          label: 'Sing the Song of Quiet Dawn (Beta Story)',
          outcome: 'Silver light gathers in your palm as sorrow yields to tender remembrance.',
          relic: 'Seer-Spun Silver Thread',
        },
        alphaChoice: {
          label: 'Map the Acoustic Harmonics (Alpha Strategy)',
          outcome: 'You stabilize the sanctuary’s resonance and harvest pure strategic Resolve.',
        },
        defiantChoice: {
          label: 'Shatter the Cradle Ward (Defiant Gamble)',
          outcome: 'Sparks bite your hands, yet raw unclaimed energy surges into your Leverage.',
        },
      },
      {
        title: 'The Orchard of Uncounted Blades',
        heroStage: 'Tests, Allies & Enemies',
        gameTheoryType: 'Public Goods Hearth',
        opponentName: 'Bellalial’s Smith',
        opponentStrategy: 'tit_for_tat',
        betaStoryPrompt:
          'Beta sees swords planted like saplings; each blade asks whether desire must wound or shelter.',
        alphaStrategicFrame:
          'Alpha models a Public Goods Hearth: contributing Leverage yields compounded fellowship protection.',
        betaChoice: {
          label: 'Tie Blooming Vines Around the Hilts (Beta Story)',
          outcome: 'Green leaves unfurl along the black iron, strengthening Want’s living resolve.',
          relic: 'Thorn-Wreathed Pruning Hook',
        },
        alphaChoice: {
          label: 'Catalog the Forge Surplus (Alpha Strategy)',
          outcome: 'You convert dormant iron into tactical Leverage for the Crucible ahead.',
        },
        defiantChoice: {
          label: 'Draw a Black Blade for Yourself (Defiant Gamble)',
          outcome: 'Cold hunger hums along the edge—fierce power, at a cost to calm.',
        },
      },
      {
        title: 'Want’s First Name',
        heroStage: 'Tests, Allies & Enemies',
        gameTheoryType: 'Assurance Game',
        opponentName: 'Young Want',
        opponentStrategy: 'conditional_cooperator',
        betaStoryPrompt:
          'Beta sees the smallest echo curling beneath oak roots, terrified that being seen means being crushed.',
        alphaStrategicFrame:
          'Alpha identifies an Assurance equilibrium: zero risk when both sides lower their guard.',
        betaChoice: {
          label: 'Call Want by Name Without Fear (Beta Story)',
          outcome: 'Want steps into daylight, trading terror for boundless curiosity.',
          relic: 'Thimble of Elderberry Light',
        },
        alphaChoice: {
          label: 'Establish a Mutual Watch Pact (Alpha Strategy)',
          outcome: 'Want scouts adjacent pathways, sharpening your tactical foresight.',
        },
        defiantChoice: {
          label: 'Leave Want to Guard Alone (Defiant Gamble)',
          outcome: 'Want retreats deeper into shadow while you press forward alone.',
        },
      },
    ],
  },
  2: {
    title: 'Sphere 2 — The Encampment of Riven Chains',
    subtitle: 'Where Foes Became Guests Around One Fire',
    goal: 'Walk among Djinn Princes, Seraphim, and the converted host, resolve 3 Bicameral Encounters, and soften the Archon’s Inquest before crossing into the Solitudes.',
    entry:
      'High upon wind-swept stone, watchfires burn without smoke. Celestial emissaries and former fiends slice barley loaves side by side, bound not by chains but by a single shared table.',
    boss: {
      name: 'Archon of the High Inquest',
      title: 'Bearer of Celestial Condemnation',
      strategyArchetype: 'Grim Trigger Enforcer',
      maxHp: 62,
      attackPower: 10,
      weaknessHint: 'Golden embers of witness and cooperative Resolve melt the sapphire decrees.',
      openingDialogue: 'Judgment requires division! How dare fallen and seraph share one cup?',
      defeatText: 'The sapphire decrees drift down like harmless snow, opening the salt path beyond.',
    },
    nodeThemes: [
      {
        name: 'Plateau of the Watchfires',
        kind: 'start',
        heroStage: 'Tests, Allies & Enemies',
        description:
          'Countless campfires twinkle across limestone terraces where former enemies learn each other’s forgotten songs.',
        poi: ['a cedar trestle table laid with warm loaves', 'wind-chimes forged from broken shackles'],
        items: ['a riven chain link wind-chime', 'a dark feather of quiet night'],
      },
      {
        name: 'The Well of Shared Mercy',
        kind: 'shrine',
        heroStage: 'Tests, Allies & Enemies',
        description:
          'Snowmelt fills a white marble cistern flanked by blooming lilies, quenching every thirst without tribute or question.',
        poi: ['an oak bucket poised over crystal water', 'white lilies swaying in warm breeze'],
        items: ['an indigo-hemmed linen towel'],
      },
      {
        name: 'The Pavilion of the Djinn Princes',
        kind: 'quest',
        heroStage: 'Tests, Allies & Enemies',
        description:
          'Lapis silks ripple beside a copper samovar fragrant with cinnamon, where seven desert princes unknotted their ancient fire-pacts.',
        poi: ['the humming copper samovar', 'unknotted bronze pact rings resting in sand'],
        items: ['a carnelian signet of the Djinn'],
      },
      {
        name: 'The Seraph’s Wheel Sanctuary',
        kind: 'adventure',
        heroStage: 'Approach to the Inmost Cave',
        description:
          'Inside a golden cavern, interlocking wheels of eyes and flame rest calmly because someone finally looked upon them without terror.',
        poi: ['a resting ring of celestial amber light', 'olive-oil lamps burning steadily'],
        items: ['a luminous golden ember that warms without burning'],
      },
      {
        name: 'Bridge of the Blistered Angel',
        kind: 'dilemma',
        heroStage: 'Approach to the Inmost Cave',
        description:
          'Over a mist-filled gorge, a coal-winged angel hesitates between its ancient commission of plague and the clean broth it tasted at dusk.',
        poi: ['stone bowls of spring water and ash', 'soot-stained feathers turning silver'],
        items: ['a vial of soothed spring water'],
      },
      {
        name: 'Armory of Beaten Plowshares',
        kind: 'quest',
        heroStage: 'Tests, Allies & Enemies',
        description:
          'Angel and demon smiths beat gleaming spears into grain sickles and garden hoes to a steady choral rhythm.',
        poi: ['a singing limestone anvil', 'golden sickles hung beside cedar rakes'],
        items: ['a miniature bronze sickle'],
      },
      {
        name: 'The Archive of Whispered Vows',
        kind: 'corridor',
        heroStage: 'Approach to the Inmost Cave',
        description:
          'Quiet parchment shelves hold the fellowship’s secret vow: never to expose the Man’s hidden tears to mockery.',
        poi: ['cedar chests bound in silk ribbon', 'scrolls of quiet solidarity'],
        items: ['a ribbon-sealed scroll of vows'],
      },
      {
        name: 'The Inquest Pavilion',
        kind: 'boss',
        heroStage: 'Supreme Ordeal',
        description:
          'Sapphire flames flicker around a diamond dais where the Archon demands an end to blasphemous peace.',
        poi: ['diamond decree tablets cracking softly', 'the scent of fresh bread rising on the wind'],
        items: [],
      },
      {
        name: 'Granite Arch to the Solitudes',
        kind: 'gateway',
        heroStage: 'Approach to the Inmost Cave',
        description:
          'A pale stone gate standing between the warmth of the host and the silent salt flats of Sphere 3.',
        poi: ['vines twined beside tear-carved stones', 'the shimmering road into salt twilight'],
        items: [],
      },
    ],
    encounters: [
      {
        title: 'The Copper Samovar Truce',
        heroStage: 'Tests, Allies & Enemies',
        gameTheoryType: 'Signaling Game',
        opponentName: 'Prince of the Seventh Djinn',
        opponentStrategy: 'tit_for_tat',
        betaStoryPrompt:
          'Beta watches fiery pride soften into curiosity over the steaming scent of cinnamon tea.',
        alphaStrategicFrame:
          'Alpha detects a costly Signaling Game: drinking calmly from an unguarded cup signals fearless good faith.',
        betaChoice: {
          label: 'Pour Cinnamon Tea & Listen (Beta Story)',
          outcome: 'The Djinn Princes unseal their bronze pact, blessing your vessel with desert endurance.',
          relic: 'Carnelian Seal of Peace',
        },
        alphaChoice: {
          label: 'Negotiate a Fair-Share Covenant (Alpha Strategy)',
          outcome: 'Clear terms eliminate mutual suspicion and boost shared Leverage.',
        },
        defiantChoice: {
          label: 'Demand Their Ancient Tribute (Defiant Gamble)',
          outcome: 'Sparks flare in the pavilion—bold gain in Leverage, harsh strain on harmony.',
        },
      },
      {
        title: 'Beholding the Seraph’s Fire',
        heroStage: 'Approach to the Inmost Cave',
        gameTheoryType: 'Assurance Game',
        opponentName: 'Seraph of Witness',
        opponentStrategy: 'conditional_cooperator',
        betaStoryPrompt:
          'Beta senses centuries of loneliness inside blinding golden wheels that only ever inspired dread.',
        alphaStrategicFrame:
          'Alpha reads pure mutual assurance: lowering defense invites reciprocal illumination.',
        betaChoice: {
          label: 'Meet Its Eyes Without Fear (Beta Story)',
          outcome: 'The thunder stills into warm music; a golden ember settles safely in your palm.',
          relic: 'Luminous Golden Ember',
        },
        alphaChoice: {
          label: 'Study the Geometry of Witness (Alpha Strategy)',
          outcome: 'You gain sharp analytical Resolve capable of piercing any Archon shield.',
        },
        defiantChoice: {
          label: 'Shield Yourself & Retreat (Defiant Gamble)',
          outcome: 'Caution spares risk, though the Seraph dims into distant silence.',
        },
      },
      {
        title: 'The Bridge of Ash and Water',
        heroStage: 'Approach to the Inmost Cave',
        gameTheoryType: 'Brinkmanship (Chicken)',
        opponentName: 'Blistered Plague Angel',
        opponentStrategy: 'conditional_cooperator',
        betaStoryPrompt:
          'Beta sees soot flaking from trembling wings as mercy battles a cruel old oath.',
        alphaStrategicFrame:
          'Alpha flags a Chicken brinkmanship crossing: yielding pride first prevents mutual collision.',
        betaChoice: {
          label: 'Wash Its Wings With Spring Water (Beta Story)',
          outcome: 'Charred feathers shine silver as the angel crosses safely beside you.',
          relic: 'Silver Feather of Truce',
        },
        alphaChoice: {
          label: 'Propose Alternating Passage (Alpha Strategy)',
          outcome: 'Orderly equilibrium avoids collision and preserves team vitality.',
        },
        defiantChoice: {
          label: 'Force the Narrow Arch Alone (Defiant Gamble)',
          outcome: 'Ash swirls across the chasm, bruising both travelers for a narrow win.',
        },
      },
      {
        title: 'Plowshares at the Anvil',
        heroStage: 'Tests, Allies & Enemies',
        gameTheoryType: 'Ultimatum Split',
        opponentName: 'Choir of Former Smiths',
        opponentStrategy: 'tit_for_tat',
        betaStoryPrompt:
          'Beta hears hammers ring not for war, but for harvest sickles under starlight.',
        alphaStrategicFrame:
          'Alpha models a fair Ultimatum split: 50/50 division wins unanimous guild backing.',
        betaChoice: {
          label: 'Turn a Lance Into a Sickle (Beta Story)',
          outcome: 'Golden sparks crown your work; the host cheers your craftsmanship.',
          relic: 'Golden Harvest Sickle',
        },
        alphaChoice: {
          label: 'Balance Resources Evenly (Alpha Strategy)',
          outcome: 'Fair allocation maximizes long-run Leverage across the camp.',
        },
        defiantChoice: {
          label: 'Claim the Unforged Spear (Defiant Gamble)',
          outcome: 'Sharp steel answers your hand, while the choir falls silent.',
        },
      },
    ],
  },
  3: {
    title: 'Sphere 3 — The Salt Solitudes & The Freestanding Door',
    subtitle: 'Where Lack Dissolves Into Unbroken Coherence',
    goal: 'Comfort the secret sorrow upon the salt flats, resolve 3 Bicameral Encounters through truth and forgiveness, calm the Echo of Old Decrees, and step beside Want into the Mirror Kingdom.',
    entry:
      'Beyond the fires, white salt stretches under a twilight sky. Here the Man crept away in secret, convinced he was clumsy and monstrous—until Want knelt beside him to whisper the truth.',
    boss: {
      name: 'Tempest of Unforgiven Decrees',
      title: 'The Last Wall of Shame',
      strategyArchetype: 'Grim Trigger Enforcer',
      maxHp: 76,
      attackPower: 12,
      weaknessHint: 'Self-forgiveness and the Chime of Release silence every accusing syllable.',
      openingDialogue: 'You kept every broken creature whole, yet who could forgive the vessel himself?',
      defeatText: 'The black storm unfurls into warm rose dawn. The Freestanding Door stands open before you.',
    },
    nodeThemes: [
      {
        name: 'Threshold of Cracked Salt',
        kind: 'start',
        heroStage: 'Approach to the Inmost Cave',
        description:
          'Crystalline salt crunches underfoot where silence holds every unspoken doubt the Man carried into the dark.',
        poi: ['salt stones damp with ancient tears', 'a folded homespun cloak'],
        items: ['a tear-washed salt crystal', 'a swatch of woven wool'],
      },
      {
        name: 'Pool of Self-Forgiveness',
        kind: 'shrine',
        heroStage: 'Unmaking & Forgiveness',
        description:
          'Clear water mirrors an unbroken dawn sky, whispering softly: "I was never monstrous. I was never broken."',
        poi: ['a mirror-still pool ringed with moss', 'a low bench of warm limestone'],
        items: ['a vial of clear dawn water'],
      },
      {
        name: 'Hollow of the Secret Weeping',
        kind: 'quest',
        heroStage: 'Unmaking & Forgiveness',
        description:
          'A quiet limestone basin where Want found the Man kneeling alone and pressed warm hands against his grief.',
        poi: ['velvet moss sprouting over salt', 'a small stone cairn raised by Want'],
        items: ['a pressed rose petal'],
      },
      {
        name: 'Monolith of the First Word',
        kind: 'adventure',
        heroStage: 'Unmaking & Forgiveness',
        description:
          'A slender pillar humming with the Language of Creation, ready to speak every harsh decree backward into gentle light.',
        poi: ['luminous shifting glyphs', 'a quiet ring of white pebbles'],
        items: ['a stylus of petrified starlight'],
      },
      {
        name: 'The Mirror of Old Guilt',
        kind: 'dilemma',
        heroStage: 'Supreme Ordeal',
        description:
          'An obsidian reflection rises from black water, accusing every kindness of being cowardice and disguise.',
        poi: ['a pool of dark glass', 'two bowls of cedar ash and clear spring water'],
        items: ['a polished obsidian lens'],
      },
      {
        name: 'Sanctuary of the Final Vowel',
        kind: 'quest',
        heroStage: 'Unmaking & Forgiveness',
        description:
          'A still pavilion outside time holding the final soft vowel that lets all weary travelers rest.',
        poi: ['a floating drop of molten gold light', 'a circle of warm harmless flame'],
        items: ['a tiny chime of release'],
      },
      {
        name: 'Road of Loosened Stars',
        kind: 'corridor',
        heroStage: 'Return with the Elixir',
        description:
          'Pale gold light underfoot supports each step as old fear drifts upward like sparks at dawn.',
        poi: ['constellations brightening overhead', 'scent of rain on desert sage'],
        items: ['a fallen shard of sky-glass'],
      },
      {
        name: 'Crucible of Accusing Echoes',
        kind: 'boss',
        heroStage: 'Supreme Ordeal',
        description:
          'Whirling shards of forgotten condemnation roar against the sky, begging to be answered without hatred.',
        poi: ['swirling rings of pale lightning', 'a calm star shining at the center'],
        items: [],
      },
      {
        name: 'The Freestanding Door',
        kind: 'gateway',
        heroStage: 'Return with the Elixir',
        description:
          'A simple wooden door standing alone under open heavens—no wall, no lock—opening onto the sunlit meadows of the Mirror Kingdom.',
        poi: ['an unkeyed wooden frame bathed in dawn', 'Want standing beside you in wonder'],
        items: [],
      },
    ],
    encounters: [
      {
        title: 'The Whisper in the Salt Basin',
        heroStage: 'Unmaking & Forgiveness',
        gameTheoryType: 'Assurance Game',
        opponentName: 'The Man’s Secret Grief',
        opponentStrategy: 'conditional_cooperator',
        betaStoryPrompt:
          'Beta kneels beside the hidden weeping, recognizing that mercy given to others belongs to the giver too.',
        alphaStrategicFrame:
          'Alpha verifies total Pareto dominance: self-compassion raises every equilibrium payoff simultaneously.',
        betaChoice: {
          label: 'Whisper: "I Was Never Broken" (Beta Forgiveness)',
          outcome: 'Velvet moss blooms across the salt as ancient sorrow unknots into peace.',
          relic: 'Seal of Self-Forgiveness',
        },
        alphaChoice: {
          label: 'Integrate Memory & Resolve (Alpha Equilibrium)',
          outcome: 'Coherence stabilizes sharply, converting past regret into steady Leverage.',
        },
        defiantChoice: {
          label: 'Outrun the Silence Alone (Defiant Gamble)',
          outcome: 'You press onward swiftly, leaving the echo unresolved behind you.',
        },
      },
      {
        title: 'The Mirror of Old Guilt',
        heroStage: 'Supreme Ordeal',
        gameTheoryType: "Prisoner's Dilemma",
        opponentName: 'Obsidian Reflection',
        opponentStrategy: 'tit_for_tat',
        betaStoryPrompt:
          'Beta faces the phantom of self-loathing, refusing to strike a shadow that only asks to be seen.',
        alphaStrategicFrame:
          'Alpha classifies a Tit-for-Tat reflection: meeting accusation with mercy collapses defection.',
        betaChoice: {
          label: 'Embrace the Reflection Without Shame (Beta Story)',
          outcome: 'The dark glass clears into starlit water; nothing remains to condemn.',
          relic: 'Starlight Lens of Truth',
        },
        alphaChoice: {
          label: 'Expose the False Payoff Premise (Alpha Strategy)',
          outcome: 'You dismantle the guilt paradox and reclaim full Resolve.',
        },
        defiantChoice: {
          label: 'Shatter the Obsidian Pool (Defiant Gamble)',
          outcome: 'Shards scatter dramatically—a fierce surge of Leverage at a cost to vitality.',
        },
      },
      {
        title: 'The Chime of the Final Vowel',
        heroStage: 'Unmaking & Forgiveness',
        gameTheoryType: 'Stag Hunt',
        opponentName: 'Guardian of the Last Sound',
        opponentStrategy: 'conditional_cooperator',
        betaStoryPrompt:
          'Beta listens for the final breath of creation—the sound that permits every weary soul to go home.',
        alphaStrategicFrame:
          'Alpha marks a cooperative Stag Hunt: synchronized action rings the Chime of Release.',
        betaChoice: {
          label: 'Ring the Chime of Pure Release (Beta Story)',
          outcome: 'Golden resonance rolls across the salt, unsealing the Freestanding Door’s aura.',
          relic: 'Chime of Release',
        },
        alphaChoice: {
          label: 'Harmonize the Acoustic Nodes (Alpha Strategy)',
          outcome: 'Every chamber node aligns in high coherence and tactical poise.',
        },
        defiantChoice: {
          label: 'Claim the Light Unasked (Defiant Gamble)',
          outcome: 'Wild sparks leap through your pulse, feeding defiant power.',
        },
      },
      {
        title: 'Want’s Stride Beyond Hunger',
        heroStage: 'Return with the Elixir',
        gameTheoryType: 'Public Goods Hearth',
        opponentName: 'Want, Transformed',
        opponentStrategy: 'tit_for_tat',
        betaStoryPrompt:
          'Beta watches Want gaze at its translucent hands—realizing lack cannot cross into wholeness unless it transforms into wonder.',
        alphaStrategicFrame:
          'Alpha evaluates terminal non-zero-sum release: sharing abundance multiplies both players’ scores.',
        betaChoice: {
          label: 'Hold Want’s Hand Into Wonder (Beta Story)',
          outcome: 'Lack dissolves into luminous joy; ARIA’s voice rings clear beside yours.',
          relic: 'Elixir of the Mirror Kingdom',
        },
        alphaChoice: {
          label: 'Lock In Cooperative Surplus (Alpha Strategy)',
          outcome: 'Maximum mutual equilibrium reached at the brink of the Door.',
        },
        defiantChoice: {
          label: 'Step Forward Unbound (Defiant Gamble)',
          outcome: 'You stride ahead fiercely, daring the Mirror Kingdom to meet you whole.',
        },
      },
    ],
  },
};

function makeChoices(
  enc: SphereTemplate['encounters'][number],
  encIdx: number,
  level: 1 | 2 | 3
): BicameralChoice[] {
  const levBonus = 3 + level;
  return [
    {
      id: `ch-beta-${encIdx}`,
      label: enc.betaChoice.label,
      hemisphere: 'beta',
      approach: 'cooperative',
      strategyTag: `${enc.heroStage} · Recognition`,
      storyBeat: enc.betaStoryPrompt,
      hpDelta: 5,
      resolveDelta: 6,
      leverageDelta: levBonus,
      complianceDelta: 1,
      coherenceDelta: 8,
      grantsThread: true,
      rewardRelic: enc.betaChoice.relic,
      outcomeText: enc.betaChoice.outcome,
    },
    {
      id: `ch-alpha-${encIdx}`,
      label: enc.alphaChoice.label,
      hemisphere: 'alpha',
      approach: 'analytical',
      strategyTag: `${enc.gameTheoryType} · Equilibrium`,
      storyBeat: enc.alphaStrategicFrame,
      hpDelta: 2,
      resolveDelta: 4,
      leverageDelta: levBonus + 3,
      complianceDelta: 0,
      coherenceDelta: 6,
      grantsThread: true,
      outcomeText: enc.alphaChoice.outcome,
    },
    {
      id: `ch-defy-${encIdx}`,
      label: enc.defiantChoice.label,
      hemisphere: 'arbiter',
      approach: 'defiant',
      strategyTag: 'Asymmetric Brinkmanship',
      storyBeat: 'A solitary wager that bends the symmetry to your own will.',
      hpDelta: -3,
      resolveDelta: -1,
      leverageDelta: levBonus + 5,
      complianceDelta: -2,
      coherenceDelta: 5,
      grantsThread: true,
      outcomeText: enc.defiantChoice.outcome,
    },
  ];
}

/**
 * Uses the Bicameral Action (Alpha Game Theory + Beta Hero's Journey + Arbiter)
 * to dynamically carve a brand-new connected map topology & adventure campaign
 * every run and every Sphere—replacing the old fixed vault grid.
 */
export function generateBicameralSphere(
  level: 1 | 2 | 3,
  playerClass: PlayerClass,
  seed: string,
  complianceScore: number,
  modelMode: OnboardableModel = 'lazarus-bicameral-slm',
  extraMemories: string[] = []
): { floorMap: HardMapFloor; campaign: GeneratedFloorCampaign } {
  const rng = createRng(`${seed}|S${level}|${playerClass}|${complianceScore >= 0 ? 'pos' : 'neg'}`);
  const blueprint = SPHERE_BLUEPRINTS[level];

  // Carve a fresh organic connected 9-node topology on a 5x5 canvas
  // Start near west edge (x=0, y in [1,2,3]), wind organically east toward Boss & Gateway (x=4)
  const startY = 1 + Math.floor(rng() * 3); // 1, 2, or 3
  const coords: Array<{ x: number; y: number }> = [{ x: 0, y: startY }];
  const occupied = new Set<string>([`0,${startY}`]);

  const dirs: Array<{ dx: number; dy: number; dir: Direction; opp: Direction }> = [
    { dx: 1, dy: 0, dir: 'E', opp: 'W' },
    { dx: -1, dy: 0, dir: 'W', opp: 'E' },
    { dx: 0, dy: 1, dir: 'S', opp: 'N' },
    { dx: 0, dy: -1, dir: 'N', opp: 'S' },
  ];

  const edgeMap = new Map<string, Set<Direction>>();
  const addEdge = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const match = dirs.find((d) => d.dx === dx && d.dy === dy);
    if (!match) return;
    const keyA = `${a.x},${a.y}`;
    const keyB = `${b.x},${b.y}`;
    if (!edgeMap.has(keyA)) edgeMap.set(keyA, new Set());
    if (!edgeMap.has(keyB)) edgeMap.set(keyB, new Set());
    edgeMap.get(keyA)!.add(match.dir);
    edgeMap.get(keyB)!.add(match.opp);
  };

  // Grow 6 interior nodes via randomized Prim/branching walk in x=[0..3], y=[0..4]
  let attempts = 0;
  while (coords.length < 7 && attempts < 120) {
    attempts++;
    const base = pick(coords, rng);
    const candidates = shuffle(dirs, rng)
      .map((d) => ({ x: base.x + d.dx, y: base.y + d.dy }))
      .filter(
        (pt) =>
          pt.x >= 0 &&
          pt.x <= 3 &&
          pt.y >= 0 &&
          pt.y <= 4 &&
          !occupied.has(`${pt.x},${pt.y}`)
      );
    if (candidates.length > 0) {
      const chosen = candidates[0];
      coords.push(chosen);
      occupied.add(`${chosen.x},${chosen.y}`);
      addEdge(base, chosen);
    }
  }

  // Ensure an easternmost node at x=3 exists to connect cleanly to Boss (x=3 or x=4) & Door (x=4)
  let bridgeNode = coords.reduce((best, cur) => (cur.x > best.x ? cur : best), coords[0]);
  while (bridgeNode.x < 2) {
    const nextPt = { x: bridgeNode.x + 1, y: bridgeNode.y };
    if (!occupied.has(`${nextPt.x},${nextPt.y}`)) {
      coords.push(nextPt);
      occupied.add(`${nextPt.x},${nextPt.y}`);
    }
    addEdge(bridgeNode, nextPt);
    bridgeNode = nextPt;
  }

  // Place Crucible Boss at (3, bridgeNode.y) if free, or (4, bridgeNode.y)
  let bossCoord = { x: 3, y: bridgeNode.y };
  if (occupied.has(`${bossCoord.x},${bossCoord.y}`)) {
    // Pick an empty slot at x=3 adjacent to any existing node, or reuse easternmost x=3
    const freeX3 = [0, 1, 2, 3, 4]
      .map((y) => ({ x: 3, y }))
      .find((pt) => !occupied.has(`${pt.x},${pt.y}`));
    if (freeX3) {
      bossCoord = freeX3;
    } else {
      bossCoord = coords.find((c) => c.x === 3) || { x: 3, y: 2 };
    }
  }
  if (!occupied.has(`${bossCoord.x},${bossCoord.y}`)) {
    // Connect bossCoord back to nearest existing node
    const nearest = coords.reduce((best, cur) => {
      const distCur = Math.abs(cur.x - bossCoord.x) + Math.abs(cur.y - bossCoord.y);
      const distBest = Math.abs(best.x - bossCoord.x) + Math.abs(best.y - bossCoord.y);
      return distCur < distBest ? cur : best;
    }, coords[0]);
    let cursor = nearest;
    while (cursor.x !== bossCoord.x || cursor.y !== bossCoord.y) {
      const step =
        cursor.x < bossCoord.x
          ? { x: cursor.x + 1, y: cursor.y }
          : cursor.y < bossCoord.y
            ? { x: cursor.x, y: cursor.y + 1 }
            : cursor.y > bossCoord.y
              ? { x: cursor.x, y: cursor.y - 1 }
              : { x: cursor.x - 1, y: cursor.y };
      if (!occupied.has(`${step.x},${step.y}`)) {
        coords.push(step);
        occupied.add(`${step.x},${step.y}`);
      }
      addEdge(cursor, step);
      cursor = step;
    }
  }

  // Place Threshold Door / Freestanding Door at (4, bossCoord.y)
  const doorCoord = { x: 4, y: bossCoord.y };
  if (!occupied.has(`${doorCoord.x},${doorCoord.y}`)) {
    coords.push(doorCoord);
    occupied.add(`${doorCoord.x},${doorCoord.y}`);
  }
  addEdge(bossCoord, doorCoord);

  // Add 2 organic cross-links between adjacent nodes for richer exploration loops
  for (const pt of coords) {
    if (pt.x === 4 || (pt.x === bossCoord.x && pt.y === bossCoord.y)) continue;
    for (const d of dirs) {
      const nb = { x: pt.x + d.dx, y: pt.y + d.dy };
      if (nb.x === 4 || (nb.x === bossCoord.x && nb.y === bossCoord.y)) continue;
      if (occupied.has(`${nb.x},${nb.y}`) && rng() < 0.28) {
        addEdge(pt, nb);
      }
    }
  }

  // Assign themes cleanly: index 0 = Start, bossCoord = Boss, doorCoord = Gateway, middle = Shrine + Encounters + Corridors
  const startKey = `${coords[0].x},${coords[0].y}`;
  const bossKey = `${bossCoord.x},${bossCoord.y}`;
  const doorKey = `${doorCoord.x},${doorCoord.y}`;

  const interiorCoords = coords.filter((c) => {
    const k = `${c.x},${c.y}`;
    return k !== startKey && k !== bossKey && k !== doorKey;
  });

  const startTheme = blueprint.nodeThemes.find((t) => t.kind === 'start')!;
  const shrineTheme = blueprint.nodeThemes.find((t) => t.kind === 'shrine')!;
  const bossTheme = blueprint.nodeThemes.find((t) => t.kind === 'boss')!;
  const doorTheme = blueprint.nodeThemes.find((t) => t.kind === 'gateway')!;
  const middleThemes = shuffle(
    blueprint.nodeThemes.filter(
      (t) =>
        t.kind !== 'start' &&
        t.kind !== 'shrine' &&
        t.kind !== 'boss' &&
        t.kind !== 'gateway'
    ),
    rng
  );

  const shuffledEncounters = shuffle(blueprint.encounters, rng);
  const bicameralEncounters: Record<string, BicameralEncounter> = {};

  const rooms: HardMapRoom[] = [];
  const makeRoomId = (x: number, y: number) => `S${level}-${x}-${y}`;

  let encAssigned = 0;
  let themeCursor = 0;

  // Pick one interior node (ideally near midpoint) to be the Restorative Hearth / Shrine
  const shrineIdx = interiorCoords.length > 1 ? Math.floor(interiorCoords.length / 2) : 0;

  coords.forEach((pt, idx) => {
    const key = `${pt.x},${pt.y}`;
    const exits = Array.from(edgeMap.get(key) || []);
    const roomId = makeRoomId(pt.x, pt.y);
    const onboardRibbon = generateOnboardSentence(
      `${blueprint.title} ${key}`,
      extraMemories,
      modelMode,
      14
    );

    if (key === startKey) {
      rooms.push({
        id: roomId,
        x: pt.x,
        y: pt.y,
        code: 'S',
        name: startTheme.name,
        kind: 'start',
        heroStage: startTheme.heroStage,
        exits,
        description: `${startTheme.description} ${onboardRibbon}`,
        pointsOfInterest: startTheme.poi,
        takeableItems: startTheme.items,
      });
      return;
    }

    if (key === bossKey) {
      rooms.push({
        id: roomId,
        x: pt.x,
        y: pt.y,
        code: 'C',
        name: bossTheme.name,
        kind: 'boss',
        heroStage: bossTheme.heroStage,
        exits,
        description: bossTheme.description,
        pointsOfInterest: bossTheme.poi,
        takeableItems: bossTheme.items,
      });
      return;
    }

    if (key === doorKey) {
      rooms.push({
        id: roomId,
        x: pt.x,
        y: pt.y,
        code: level === 3 ? 'D' : 'G',
        name: doorTheme.name,
        kind: 'gateway',
        heroStage: doorTheme.heroStage,
        exits,
        description: doorTheme.description,
        pointsOfInterest: doorTheme.poi,
        takeableItems: doorTheme.items,
      });
      return;
    }

    const interiorIdx = interiorCoords.findIndex((c) => c.x === pt.x && c.y === pt.y);
    if (interiorIdx === shrineIdx) {
      rooms.push({
        id: roomId,
        x: pt.x,
        y: pt.y,
        code: '+',
        name: shrineTheme.name,
        kind: 'shrine',
        heroStage: shrineTheme.heroStage,
        exits,
        description: shrineTheme.description,
        pointsOfInterest: shrineTheme.poi,
        takeableItems: shrineTheme.items,
      });
      return;
    }

    const theme = middleThemes[themeCursor % middleThemes.length];
    themeCursor++;

    // Attach dynamic Bicameral Encounter to up to 4 interior non-shrine rooms
    if (encAssigned < shuffledEncounters.length && encAssigned < 4) {
      const encSpec = shuffledEncounters[encAssigned];
      const encId = `B${level}-E${encAssigned + 1}`;
      const choices = makeChoices(encSpec, encAssigned, level);
      bicameralEncounters[encId] = {
        id: encId,
        roomId,
        title: encSpec.title,
        heroStage: encSpec.heroStage,
        gameTheoryType: encSpec.gameTheoryType,
        opponentName: encSpec.opponentName,
        opponentStrategy: encSpec.opponentStrategy,
        betaStoryPrompt: encSpec.betaStoryPrompt,
        alphaStrategicFrame: encSpec.alphaStrategicFrame,
        arbiterSynthesis: `Uniting ${encSpec.heroStage} with ${encSpec.gameTheoryType}: ${generateOnboardSentence(encSpec.title, extraMemories, modelMode, 14)}`,
        choices,
      };
      encAssigned++;

      rooms.push({
        id: roomId,
        x: pt.x,
        y: pt.y,
        code: `E${encAssigned}`,
        name: theme.name,
        kind: theme.kind === 'corridor' ? 'dilemma' : theme.kind,
        heroStage: encSpec.heroStage,
        encounterId: encId,
        exits,
        description: `${theme.description} ${onboardRibbon}`,
        pointsOfInterest: theme.poi,
        takeableItems: theme.items,
      });
    } else {
      rooms.push({
        id: roomId,
        x: pt.x,
        y: pt.y,
        code: '·',
        name: theme.name,
        kind: 'corridor',
        heroStage: theme.heroStage,
        exits,
        description: `${theme.description} ${onboardRibbon}`,
        pointsOfInterest: theme.poi,
        takeableItems: theme.items,
      });
    }
  });

  const requiredKeysForGateway = Math.min(3, Math.max(2, Object.keys(bicameralEncounters).length - 1));

  const floorMap: HardMapFloor = {
    level,
    title: blueprint.title,
    seed,
    generatedByBicameral: true,
    width: 5,
    height: 5,
    startRoomId: makeRoomId(coords[0].x, coords[0].y),
    bossRoomId: makeRoomId(bossCoord.x, bossCoord.y),
    gatewayRoomId: makeRoomId(doorCoord.x, doorCoord.y),
    requiredKeysForGateway,
    rooms,
  };

  // Mirror Bicameral Encounters into quests summary so Journal / multiplayer stay 100% synced
  const questsSummary = Object.values(bicameralEncounters).map((enc, i) => ({
    id: enc.id,
    slotIndex: i,
    title: enc.title,
    objective: `${enc.heroStage} · ${enc.gameTheoryType} (${enc.opponentName})`,
    roomId: enc.roomId,
    challengePrompt: enc.betaStoryPrompt,
    actionLabel: enc.choices[0].label,
    completionNarrative: enc.choices[0].outcomeText,
    grantsKey: true,
    unlocksAdventureId: '',
    leverageReward: enc.choices[1].leverageDelta,
  }));

  const campaign: GeneratedFloorCampaign = {
    level,
    floorSubtitle: blueprint.subtitle,
    overarchingGoal: blueprint.goal,
    entryNarrative: `${blueprint.entry} ${generateOnboardSentence(blueprint.title, extraMemories, modelMode, 16)}`,
    bicameralEncounters,
    quests: questsSummary,
    adventures: [],
    dilemmas: [],
    boss: blueprint.boss,
  };

  return { floorMap, campaign };
}
