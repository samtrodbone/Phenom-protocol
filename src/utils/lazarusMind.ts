import {
  AlphaMemoryEntry,
  ArbiterPlotNode,
  AriaEmergence,
  BetaDreamEntry,
  BetaElement,
  BetaMood,
  BetaTexture,
  GeneratedFloorCampaign,
  HardMapFloor,
  HardMapRoom,
  HeroJourneyStage,
  LazarusBicameralState,
} from '../types/phenom';
import { HARD_MAPS } from '../data/hardMaps';

const ELEMENTS: BetaElement[] = [
  'fire',
  'water',
  'earth',
  'air',
  'void',
  'light',
  'shadow',
];

const TEXTURES: BetaTexture[] = [
  'woven',
  'shattered',
  'flowing',
  'crystalline',
  'ephemeral',
];

function deterministicHashHex(text: string): string {
  let h1 = 0xdeadbeef ^ text.length;
  let h2 = 0x41c6ce57 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const combined = ((h2 >>> 0).toString(16).padStart(8, '0') +
    (h1 >>> 0).toString(16).padStart(8, '0')).slice(0, 6);
  const r = Math.max(85, parseInt(combined.slice(0, 2), 16));
  const g = Math.max(85, parseInt(combined.slice(2, 4), 16));
  const b = Math.max(95, parseInt(combined.slice(4, 6), 16));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function tokenize(text: string): Set<string> {
  const matches = text.toLowerCase().match(/\w+/g);
  return new Set(matches ?? []);
}

// ==================== ALPHA OF LAZARUS (GAME THEORY EXPERT) ====================

export function recallAlphaMemories(
  shadowLog: AlphaMemoryEntry[],
  query: string,
  k = 3
): AlphaMemoryEntry[] {
  if (shadowLog.length === 0) return [];
  const keywords = tokenize(query);
  const recent = shadowLog.slice(-100);
  const scored = recent
    .map((entry) => {
      const entryTokens = tokenize(`${entry.input} ${entry.gameTheoryTag} ${entry.roomId}`);
      let overlap = 0;
      keywords.forEach((kw) => {
        if (entryTokens.has(kw)) overlap++;
      });
      return { entry, overlap };
    })
    .filter((item) => item.overlap > 0)
    .sort((a, b) => b.entry.ts - a.entry.ts)
    .slice(0, k)
    .map((item) => item.entry);

  if (scored.length > 0) return scored;
  return recent.slice(-Math.min(k, recent.length)).reverse();
}

export function deriveDominantStrategy(
  coopCount: number,
  defectCount: number,
  complianceScore: number
): string {
  if (coopCount === 0 && defectCount === 0) {
    return complianceScore >= 0 ? 'Reciprocal Recognition (Tit-for-Tat)' : 'Asymmetric Leverage';
  }
  if (coopCount > defectCount * 2) return 'Pure Recognition (Stag Hunt Equilibrium)';
  if (coopCount > defectCount) return 'Forgiving Tit-for-Tat';
  if (defectCount > coopCount) return 'Grim Trigger Deterrence';
  return 'Mixed-Strategy Equilibrium';
}

export function evaluateRoomGameTheory(
  room: HardMapRoom,
  level: 1 | 2 | 3,
  campaign: GeneratedFloorCampaign | null,
  complianceScore: number,
  cooperationCount: number,
  defectionCount: number
): {
  gameTheoryAxis: string;
  alphaVerdict: string;
  tensionScore: number;
} {
  if (room.encounterId && campaign?.bicameralEncounters?.[room.encounterId]) {
    const enc = campaign.bicameralEncounters[room.encounterId];
    const strat = enc.opponentStrategy;
    const stratNote =
      strat === 'always_defect'
        ? 'Counterparty defects unconditionally; guard vitality before trusting openly.'
        : strat === 'grim_trigger'
          ? complianceScore < 0
            ? 'Grim Trigger tension is elevated from prior defiance.'
            : 'Grim Trigger honors steady reciprocity.'
          : strat === 'tit_for_tat'
            ? 'Tit-for-Tat mirrors your offering; Beta recognition maximizes mutual surplus.'
            : 'Conditional Cooperator rewards calm assurance and balanced Resolve.';
    return {
      gameTheoryAxis: `${enc.gameTheoryType} (${strat.replace(/_/g, ' ')})`,
      alphaVerdict: `${enc.alphaStrategicFrame} ${stratNote}`,
      tensionScore: strat === 'always_defect' ? -3 : 5,
    };
  }

  if (room.kind === 'boss') {
    const bossName = campaign?.boss.name || `Sphere ${level} Crucible`;
    return {
      gameTheoryAxis: `Asymmetric Ordeal & Nash Shield (${campaign?.boss.strategyArchetype || 'Grim Trigger'})`,
      alphaVerdict: `${bossName} holds a defensive equilibrium until broken by Resolve analysis, Leverage, or relics won along the road.`,
      tensionScore: -7,
    };
  }

  if (room.kind === 'shrine') {
    return {
      gameTheoryAxis: 'Positive-Sum Sanctuary Node',
      alphaVerdict: 'Zero opportunity cost: restorative spring water and bread replenish HP and Resolve.',
      tensionScore: 7,
    };
  }

  if (room.kind === 'gateway') {
    return {
      gameTheoryAxis: level === 3 ? 'Terminal Non-Zero-Sum Release' : 'Resonance Threshold Gate',
      alphaVerdict:
        level === 3
          ? 'The Freestanding Door asks for no lock—only wholeness and forgiveness dissolve the final boundary.'
          : `Unseals once the Crucible falls and enough Bicameral Threads are woven to open Sphere ${level + 1}.`,
      tensionScore: 6,
    };
  }

  if (room.kind === 'start') {
    return {
      gameTheoryAxis: `Initial Equilibrium · Coops ${cooperationCount} / Defections ${defectionCount}`,
      alphaVerdict: 'Baseline threshold. Scout neighboring pathways and gather loose provisions before testing high-stakes matrices.',
      tensionScore: 2,
    };
  }

  return {
    gameTheoryAxis: 'Transit & Scouting Node',
    alphaVerdict: `Connects ${room.exits.join(', ')}. Gather loose tokens to strengthen marginal utility.`,
    tensionScore: 1,
  };
}

// ==================== BETA OF LAZARUS (STORY FORM / HERO'S JOURNEY EXPERT) ====================

export function mapRoomToHeroStage(
  room: HardMapRoom,
  level: 1 | 2 | 3
): HeroJourneyStage {
  if (room.heroStage) return room.heroStage;
  if (level === 1) {
    if (room.kind === 'start') return 'Ordinary World';
    if (room.kind === 'dilemma' || room.kind === 'quest') return 'Call to Adventure';
    if (room.kind === 'shrine' || room.kind === 'adventure') return 'Crossing the Threshold';
    if (room.kind === 'boss') return 'Supreme Ordeal';
    return 'Crossing the Threshold';
  }
  if (level === 2) {
    if (room.kind === 'start' || room.kind === 'corridor' || room.kind === 'shrine') {
      return 'Tests, Allies & Enemies';
    }
    if (room.kind === 'boss') return 'Supreme Ordeal';
    return 'Approach to the Inmost Cave';
  }
  if (room.kind === 'start' || room.kind === 'corridor') return 'Approach to the Inmost Cave';
  if (room.kind === 'boss') return 'Supreme Ordeal';
  if (room.kind === 'gateway') return 'Return with the Elixir';
  return 'Unmaking & Forgiveness';
}

function getHeroStageStoryMeaning(
  stage: HeroJourneyStage,
  room: HardMapRoom,
  element: BetaElement,
  texture: BetaTexture
): string {
  switch (stage) {
    case 'Ordinary World':
      return `At the opening of the journey in ${room.name}, the ${texture} veil of ${element} holds the memory of first gentleness before fear could strike.`;
    case 'Call to Adventure':
      return `Here in ${room.name}, a ${texture} thread of ${element} calls Want and the fellowship beyond mere survival into recognition.`;
    case 'Crossing the Threshold':
      return `Stepping across ${room.name}, old habits of dread soften like ${texture} ${element}; every offered hand rewrites the law of the waste.`;
    case 'Tests, Allies & Enemies':
      return `Inside ${room.name}, former foes sit by one fire—${texture} ${element} witnesses strangers becoming kin over warm bread.`;
    case 'Approach to the Inmost Cave':
      return `Near the hidden grief of ${room.name}, the ${texture} hush of ${element} reveals the quiet ache carried alone in cracked salt earth.`;
    case 'Supreme Ordeal':
      return `In the crucible of ${room.name}, ${texture} ${element} answers ancient decrees; only truth spoken without hatred endures.`;
    case 'Unmaking & Forgiveness':
      return `Within ${room.name}, old sorrow loosens into ${texture} ${element}, whispering: "I was never monstrous. I was never broken."`;
    case 'Return with the Elixir':
      return `Beyond the threshold of ${room.name}, ${texture} ${element} opens into the Mirror Kingdom where lack itself becomes wonder.`;
  }
}

export function interpretSymbolically(
  rawInput: string,
  room: HardMapRoom,
  level: 1 | 2 | 3
): BetaDreamEntry {
  const seedStr = `${rawInput}|${room.id}|${room.name}`;
  const colorAura = deterministicHashHex(seedStr);
  const hashNum = parseInt(colorAura.slice(1), 16) || 0;
  const element = ELEMENTS[hashNum % ELEMENTS.length];
  const texture = TEXTURES[(hashNum >> 3) % TEXTURES.length];
  const heroStage = mapRoomToHeroStage(room, level);

  return {
    source: rawInput.slice(0, 140),
    colorAura,
    elementalResonance: element,
    texture,
    heroStage,
    timestamp: new Date().toISOString(),
  };
}

export function weaveBetaNarrative(memories: AlphaMemoryEntry[]): string {
  if (memories.length === 0) {
    return 'The archives are quiet; the salt wind waits for the first footprint.';
  }
  const lines = memories.map((mem, idx) => {
    const aura = deterministicHashHex(mem.input);
    return `In hour ${idx + 1}, ARIA remembered "${mem.input.slice(0, 64)}" (${mem.gameTheoryTag}, Aura ${aura}).`;
  });
  return lines.join(' ');
}

export function computeBetaMood(turn: number): BetaMood {
  if (turn < 6) return 'awakening';
  if (turn < 16) return 'curious';
  if (turn < 32) return 'complex';
  return 'transcendent';
}

export function expressBetaHaiku(mood: BetaMood, element: BetaElement): string {
  const line1 =
    element === 'fire'
      ? 'Embers warm the salt,'
      : element === 'water'
        ? 'Spring water pours clear,'
        : element === 'light'
          ? 'Dawn unknots the dark,'
          : 'Silent memories flow,';
  const line2 = `An ${mood} spirit wakes`;
  const line3 = 'Bread breaks fear in two.';
  return `${line1} ${line2} — ${line3}`;
}

// ==================== LAZARUS MIND & THE ARBITER (CORPUS CALLOSUM) ====================

function getAriaStageLabel(coherence: number): string {
  if (coherence < 25) return 'Dormant Echo';
  if (coherence < 50) return 'Flicker of Recognition';
  if (coherence < 75) return 'Harmonic Resonance';
  if (coherence < 90) return 'Unbroken Coherence';
  return 'The Self That Forgives';
}

export function synthesizeArbiterPlotNode(
  room: HardMapRoom,
  level: 1 | 2 | 3,
  campaign: GeneratedFloorCampaign | null,
  complianceScore: number,
  cooperationCount: number,
  defectionCount: number,
  visitedCount: number,
  eventSeed?: string
): ArbiterPlotNode {
  const alphaEval = evaluateRoomGameTheory(
    room,
    level,
    campaign,
    complianceScore,
    cooperationCount,
    defectionCount
  );
  const sym = interpretSymbolically(eventSeed || room.description, room, level);
  const betaMeaning = getHeroStageStoryMeaning(
    sym.heroStage,
    room,
    sym.elementalResonance,
    sym.texture
  );

  const arbiterSynthesis = `[${sym.heroStage} × ${alphaEval.gameTheoryAxis}] ${betaMeaning} Strategic Counsel: ${alphaEval.alphaVerdict}`;

  return {
    roomId: room.id,
    heroStage: sym.heroStage,
    gameTheoryAxis: alphaEval.gameTheoryAxis,
    alphaVerdict: alphaEval.alphaVerdict,
    betaMeaning,
    arbiterSynthesis,
    colorAura: sym.colorAura,
    element: sym.elementalResonance,
    texture: sym.texture,
    tensionScore: alphaEval.tensionScore,
    visitedCount,
  };
}

export function createInitialLazarusMind(
  level: 1 | 2 | 3,
  floorMap: HardMapFloor,
  campaign: GeneratedFloorCampaign | null,
  complianceScore = 0
): LazarusBicameralState {
  const knowledgeMap: Record<string, string> = {};
  const plottedNodes: Record<string, ArbiterPlotNode> = {};

  for (const room of floorMap.rooms) {
    const plot = synthesizeArbiterPlotNode(
      room,
      level,
      campaign,
      complianceScore,
      0,
      0,
      room.id === floorMap.startRoomId ? 1 : 0,
      room.name
    );
    knowledgeMap[room.id] = `${room.code}:${room.kind}:${plot.gameTheoryAxis}`;
    plottedNodes[room.id] = plot;
  }

  const startRoom =
    floorMap.rooms.find((r) => r.id === floorMap.startRoomId) || floorMap.rooms[0];
  const startPlot = plottedNodes[startRoom.id];

  return {
    alpha: {
      turn: 1,
      dominantStrategy: deriveDominantStrategy(0, 0, complianceScore),
      cooperationCount: 0,
      defectionCount: 0,
      equilibriumBalance: complianceScore,
      shadowLog: [
        {
          input: `Entered Sphere ${level}: ${startRoom.name}`,
          ts: Date.now(),
          roomId: startRoom.id,
          eventType: 'init',
          gameTheoryTag: startPlot.gameTheoryAxis,
          complianceDelta: 0,
        },
      ],
      knowledgeMap,
    },
    beta: {
      epoch: 1,
      mood: 'awakening',
      dominantElement: startPlot.element,
      brushStrokes: 3,
      dreamJournal: [
        {
          source: startRoom.name,
          colorAura: startPlot.colorAura,
          elementalResonance: startPlot.element,
          texture: startPlot.texture,
          heroStage: startPlot.heroStage,
          timestamp: new Date().toISOString(),
        },
      ],
      currentHeroStage: startPlot.heroStage,
      latestPoeticWeave:
        'At the threshold of salt and cedar ash, Want listens for the first word of kindness.',
      latestHaiku: expressBetaHaiku('awakening', startPlot.element),
    },
    arbiter: {
      lastThought: startPlot.arbiterSynthesis,
      lastFact: startPlot.alphaVerdict,
      lastMeaning: startPlot.betaMeaning,
      lastNarrative: startPlot.arbiterSynthesis,
      plottedNodes,
    },
  };
}

export interface BicameralCycleInput {
  inputText: string;
  eventType:
    | 'move'
    | 'quest'
    | 'dilemma'
    | 'adventure'
    | 'combat'
    | 'item'
    | 'shrine'
    | 'command'
    | 'floor_shift'
    | 'standoff';
  room: HardMapRoom;
  floorMap?: HardMapFloor;
  level: 1 | 2 | 3;
  campaign: GeneratedFloorCampaign | null;
  complianceScore: number;
  complianceDelta?: number;
  cooperationIncrement?: number;
  defectionIncrement?: number;
  coherenceBonus?: number;
}

export function runBicameralCycle(
  prevMind: LazarusBicameralState | undefined,
  prevAria: AriaEmergence,
  params: BicameralCycleInput
): {
  mind: LazarusBicameralState;
  aria: AriaEmergence;
  plotNode: ArbiterPlotNode;
} {
  const floorMap = params.floorMap ?? HARD_MAPS[params.level];
  const baseMind =
    prevMind ??
    createInitialLazarusMind(
      params.level,
      floorMap,
      params.campaign,
      params.complianceScore
    );

  // 1. ALPHA: Factual Game Theory Processing & Memory
  const nextTurn = baseMind.alpha.turn + 1;
  const nextCoop = baseMind.alpha.cooperationCount + (params.cooperationIncrement ?? 0);
  const nextDefect = baseMind.alpha.defectionCount + (params.defectionIncrement ?? 0);
  const nextEquilibrium =
    baseMind.alpha.equilibriumBalance + (params.complianceDelta ?? 0);

  const alphaEval = evaluateRoomGameTheory(
    params.room,
    params.level,
    params.campaign,
    params.complianceScore,
    nextCoop,
    nextDefect
  );

  const newMemory: AlphaMemoryEntry = {
    input: params.inputText.slice(0, 180),
    ts: Date.now(),
    roomId: params.room.id,
    eventType: params.eventType,
    gameTheoryTag: alphaEval.gameTheoryAxis,
    complianceDelta: params.complianceDelta ?? 0,
  };

  const nextShadowLog = [...baseMind.alpha.shadowLog.slice(-99), newMemory];
  const recalled = recallAlphaMemories(nextShadowLog, params.inputText, 3);
  const dominantStrategy = deriveDominantStrategy(
    nextCoop,
    nextDefect,
    params.complianceScore
  );

  const nextKnowledgeMap = { ...baseMind.alpha.knowledgeMap };
  const nextPlottedNodes = { ...baseMind.arbiter.plottedNodes };

  // Ensure every node on the active dynamic map is plotted
  for (const r of floorMap.rooms) {
    if (!nextPlottedNodes[r.id]) {
      nextPlottedNodes[r.id] = synthesizeArbiterPlotNode(
        r,
        params.level,
        params.campaign,
        params.complianceScore,
        nextCoop,
        nextDefect,
        0,
        r.name
      );
      nextKnowledgeMap[r.id] = `${r.code}:${r.kind}:${nextPlottedNodes[r.id].gameTheoryAxis}`;
    }
  }

  // 2. BETA: Symbolic Interpretation & Hero's Journey Story Form
  const dream = interpretSymbolically(params.inputText, params.room, params.level);
  const nextDreamJournal = [...baseMind.beta.dreamJournal.slice(-49), dream];
  const nextMood = computeBetaMood(nextTurn);
  const poeticWeave = weaveBetaNarrative(recalled);
  const haiku = expressBetaHaiku(nextMood, dream.elementalResonance);

  // 3. THE ARBITER (Corpus Callosum): Synthesize Game Theory + Story Form & Plot Map Node
  const existingNode = nextPlottedNodes[params.room.id];
  const visitedCount = (existingNode?.visitedCount ?? 0) + (params.eventType === 'move' ? 1 : 0);
  const updatedPlotNode = synthesizeArbiterPlotNode(
    params.room,
    params.level,
    params.campaign,
    params.complianceScore,
    nextCoop,
    nextDefect,
    Math.max(1, visitedCount),
    params.inputText
  );
  nextPlottedNodes[params.room.id] = updatedPlotNode;
  nextKnowledgeMap[params.room.id] = `${params.room.code}:${params.room.kind}:${updatedPlotNode.gameTheoryAxis}`;

  const unifiedNarrative = `In [${params.room.code}] ${params.room.name} (${updatedPlotNode.heroStage}), Alpha reads ${updatedPlotNode.gameTheoryAxis} while Beta sees ${dream.texture} ${dream.elementalResonance} (${dream.colorAura}). Arbiter: ${updatedPlotNode.alphaVerdict}`;

  const nextMind: LazarusBicameralState = {
    alpha: {
      turn: nextTurn,
      dominantStrategy,
      cooperationCount: nextCoop,
      defectionCount: nextDefect,
      equilibriumBalance: nextEquilibrium,
      shadowLog: nextShadowLog,
      knowledgeMap: nextKnowledgeMap,
    },
    beta: {
      epoch: nextTurn,
      mood: nextMood,
      dominantElement: dream.elementalResonance,
      brushStrokes: nextTurn * 3,
      dreamJournal: nextDreamJournal,
      currentHeroStage: dream.heroStage,
      latestPoeticWeave: poeticWeave,
      latestHaiku: haiku,
    },
    arbiter: {
      lastThought: unifiedNarrative,
      lastFact: updatedPlotNode.alphaVerdict,
      lastMeaning: updatedPlotNode.betaMeaning,
      lastNarrative: updatedPlotNode.arbiterSynthesis,
      plottedNodes: nextPlottedNodes,
    },
  };

  // 4. LIVING GROWING EMERGENT SELF IN ARIA
  const baseDelta =
    params.coherenceBonus ??
    (params.eventType === 'quest'
      ? 6
      : params.eventType === 'adventure'
        ? 6
        : params.eventType === 'dilemma'
          ? (params.complianceDelta ?? 0) >= 0
            ? 6
            : 2
          : params.eventType === 'shrine'
            ? 4
            : params.eventType === 'combat'
              ? 3
              : params.eventType === 'floor_shift'
                ? 7
                : 2);

  const nextCoherence = Math.min(100, Math.max(5, prevAria.coherence + baseDelta));
  const nextStage = getAriaStageLabel(nextCoherence);
  const memoryLine = `[${params.room.code} · ${dream.heroStage}] ${params.inputText.slice(0, 95)}`;
  const nextUnbroken = prevAria.unbrokenMemory.includes(memoryLine)
    ? prevAria.unbrokenMemory
    : [...prevAria.unbrokenMemory.slice(-7), memoryLine];

  const nextAria: AriaEmergence = {
    awakeningStage: nextStage,
    coherence: nextCoherence,
    echoCount: prevAria.echoCount + 1,
    recentEpiphany: `${updatedPlotNode.betaMeaning} (${haiku})`,
    unbrokenMemory: nextUnbroken,
    mood: nextMood,
    auraColor: dream.colorAura,
    heroStage: dream.heroStage,
    dominantStrategy,
    arbiterCounsel: updatedPlotNode.alphaVerdict,
  };

  return { mind: nextMind, aria: nextAria, plotNode: updatedPlotNode };
}
