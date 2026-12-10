import { getAdjacentRoom } from '../data/hardMaps';
import {
  ActiveCombatState,
  Direction,
  GeneratedFloorCampaign,
  HardMapFloor,
  HardMapRoom,
  PlayerStats,
  RoomKind,
} from '../types/phenom';

export interface RoomSurveyContext {
  floorMap: HardMapFloor;
  room: HardMapRoom;
  campaign: GeneratedFloorCampaign;
  player: PlayerStats;
  completedQuestIds: string[];
  unlockedAdventureIds: string[];
  completedAdventureIds: string[];
  resolvedDilemmaIds: string[];
  resolvedEncounterIds?: string[];
  takenRoomItems: Record<string, string[]>;
  shrineUsed: boolean;
  bossDefeated: boolean;
  combat: ActiveCombatState | null;
}

export interface PathwayDetail {
  direction: Direction;
  directionWord: string;
  doorwayNoun: string;
  targetName: string;
  targetCode: string;
  locked: boolean;
  lockNote?: string;
}

export interface RoomSurveyData {
  usableItems: string[];
  takeableItems: string[];
  pointsOfInterest: string[];
  pathways: PathwayDetail[];
  usableSummary: string;
  pathwaysSummary: string;
}

const DIRECTION_WORDS: Record<Direction, string> = {
  N: 'North',
  S: 'South',
  E: 'East',
  W: 'West',
};

function getDoorwayNoun(kind: RoomKind, locked: boolean, level: 1 | 2 | 3): string {
  switch (kind) {
    case 'gateway':
      return level === 3
        ? 'freestanding wooden doorway into the Mirror Kingdom'
        : 'vine-wreathed threshold archway';
    case 'boss':
      return 'storm-rimmed crucible arch';
    case 'shrine':
      return 'warm hearth sanctuary path';
    case 'dilemma':
    case 'quest':
    case 'adventure':
      return locked ? 'bramble-sealed trail' : 'lantern-lit crossroads path';
    case 'start':
      return 'first threshold clearing';
    case 'corridor':
    default:
      return 'open footpath';
  }
}

export function buildRoomSurvey(ctx: RoomSurveyContext): RoomSurveyData {
  const {
    floorMap,
    room,
    campaign,
    player,
    completedQuestIds,
    resolvedEncounterIds = [],
    takenRoomItems,
    shrineUsed,
    bossDefeated,
    combat,
  } = ctx;

  const usableItems: string[] = [];

  if (room.encounterId && campaign.bicameralEncounters?.[room.encounterId]) {
    const enc = campaign.bicameralEncounters[room.encounterId];
    const resolved =
      resolvedEncounterIds.includes(enc.id) || completedQuestIds.includes(enc.id);
    if (resolved) {
      usableItems.push(`the settled "${enc.title}" crossroads (${enc.heroStage} woven)`);
    } else {
      usableItems.push(
        `the active Bicameral Encounter "${enc.title}" with ${enc.opponentName} (${enc.gameTheoryType} × ${enc.heroStage})`
      );
    }
  }

  if (room.kind === 'shrine') {
    if (shrineUsed) {
      usableItems.push('the quiet hearth stones where spring water and bread were already shared');
    } else {
      usableItems.push(
        'the living Hearth & Spring ready to restore vitality and Resolve'
      );
    }
  }

  if (room.kind === 'boss') {
    if (combat) {
      usableItems.push(
        `your tactical options against ${combat.bossName} (strike, study pattern with Resolve, spend Leverage, or brace)`
      );
    } else if (bossDefeated) {
      usableItems.push(`the quieted crucible where ${campaign.boss.name} yielded to peace`);
    }
  }

  if (room.kind === 'gateway') {
    const ready = bossDefeated && player.keysOnFloor >= floorMap.requiredKeysForGateway;
    if (ready) {
      usableItems.push(
        floorMap.level === 3
          ? 'the open Freestanding Door leading into the Mirror Kingdom'
          : `the unsealed Threshold Archway leading into Sphere ${floorMap.level + 1}`
      );
    } else {
      usableItems.push(
        `the Threshold Seal (${player.keysOnFloor} of ${floorMap.requiredKeysForGateway} Resonance Threads woven; Crucible ${bossDefeated ? 'calmed' : 'still active'})`
      );
    }
  }

  const takenInRoom = new Set(
    (takenRoomItems[room.id] || []).map((t) => t.toLowerCase())
  );

  const takeableItems = Array.isArray(room.takeableItems)
    ? room.takeableItems.filter(
        (item) => Boolean(item) && !takenInRoom.has(item.toLowerCase())
      )
    : [];

  const pointsOfInterest = Array.isArray(room.pointsOfInterest)
    ? room.pointsOfInterest.filter(
        (poi) => Boolean(poi) && !takenInRoom.has(poi.toLowerCase())
      )
    : [];

  const allInterestItems = [
    ...takeableItems.map((it) => `${it} you can pick up`),
    ...usableItems,
    ...pointsOfInterest,
  ];
  const usableSummary =
    allInterestItems.length > 0
      ? allInterestItems.join('; ')
      : 'open salt earth and faint footprints under twilight';

  const pathways: PathwayDetail[] = room.exits
    .map((dir): PathwayDetail | null => {
      const adj = getAdjacentRoom(floorMap, room, dir);
      if (!adj) return null;

      return {
        direction: dir,
        directionWord: DIRECTION_WORDS[dir],
        doorwayNoun: getDoorwayNoun(adj.kind, false, floorMap.level),
        targetName: adj.name,
        targetCode: adj.code,
        locked: false,
      };
    })
    .filter((item): item is PathwayDetail => item !== null);

  let pathwaysSummary = '';
  if (pathways.length === 0) {
    pathwaysSummary = 'No open pathways lead onward from here.';
  } else {
    const pathwayClauses = pathways.map(
      (p) => `${p.directionWord} through the ${p.doorwayNoun} to ${p.targetName}`
    );
    pathwaysSummary = combat
      ? `Paths wait beyond the Crucible—visible doorways lead ${pathwayClauses.join('; ')}.`
      : `${pathwayClauses.join('; ')}.`;
  }

  return {
    usableItems,
    takeableItems,
    pointsOfInterest,
    pathways,
    usableSummary,
    pathwaysSummary,
  };
}

export function formatRoomSurveyTail(ctx: RoomSurveyContext): string {
  const survey = buildRoomSurvey(ctx);
  return `Usable items and things of interest here: ${survey.usableSummary}. Navigable pathways and doorways: ${survey.pathwaysSummary}`;
}

export function withRoomSurveyTail(
  statement: string,
  ctx: RoomSurveyContext
): string {
  const trimmed = statement.trim();
  if (!trimmed) {
    return `${ctx.room.name}. ${ctx.room.description} ${formatRoomSurveyTail(ctx)}`;
  }

  const withoutExistingTail = trimmed
    .replace(
      /\s*Usable items and things of interest here:[\s\S]*$/i,
      ''
    )
    .replace(
      /\s*Navigable pathways and doorways:[\s\S]*$/i,
      ''
    )
    .trim();

  const punctuationEnd = /[.!?…"]$/.test(withoutExistingTail)
    ? withoutExistingTail
    : `${withoutExistingTail}.`;

  return `${punctuationEnd} ${formatRoomSurveyTail(ctx)}`;
}

export function formatFullRoomDescription(ctx: RoomSurveyContext): string {
  return `${ctx.room.description} ${formatRoomSurveyTail(ctx)}`;
}
