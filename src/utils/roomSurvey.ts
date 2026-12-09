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

function getDoorwayNoun(kind: RoomKind, locked: boolean): string {
  switch (kind) {
    case 'adventure':
      return locked ? 'cipher-sealed steel bulkhead' : 'unsealed steel bulkhead';
    case 'boss':
      return 'armored rotunda blast doors';
    case 'gateway':
      return 'biometric elevator doorway';
    case 'shrine':
      return 'diagnostic alcove doorway';
    case 'dilemma':
      return 'toll checkpoint archway';
    case 'quest':
      return 'fortified terminal doorway';
    case 'start':
      return 'airlock threshold passage';
    case 'corridor':
    default:
      return 'steel corridor passage';
  }
}

export function buildRoomSurvey(ctx: RoomSurveyContext): RoomSurveyData {
  const {
    floorMap,
    room,
    campaign,
    player,
    completedQuestIds,
    unlockedAdventureIds,
    completedAdventureIds,
    resolvedDilemmaIds,
    takenRoomItems,
    shrineUsed,
    bossDefeated,
    combat,
  } = ctx;

  const usableItems: string[] = [];

  if (room.kind === 'quest' && room.questSlot !== undefined) {
    const quest = campaign.quests[room.questSlot];
    if (quest) {
      if (completedQuestIds.includes(quest.id)) {
        usableItems.push(`the spent "${quest.title}" terminal (Key Shard already claimed)`);
      } else {
        usableItems.push(
          `the active "${quest.title}" terminal ready to "${quest.actionLabel}"`
        );
      }
    }
  }

  if (room.kind === 'dilemma' && room.dilemmaSlot !== undefined) {
    const dilemma = campaign.dilemmas[room.dilemmaSlot];
    if (dilemma) {
      if (resolvedDilemmaIds.includes(dilemma.id)) {
        usableItems.push(`the settled ${dilemma.gameTheoryType} console`);
      } else {
        usableItems.push(
          `the active ${dilemma.gameTheoryType} console facing ${dilemma.opponentName} (choose to cooperate or defect)`
        );
      }
    }
  }

  if (room.kind === 'shrine') {
    if (shrineUsed) {
      usableItems.push('an empty Calibration Dispenser whose restorative mist is spent');
    } else {
      usableItems.push(
        'an active Calibration Dispenser ready to restore vitality and resolve'
      );
    }
  }

  if (room.kind === 'adventure' && room.adventureSlot !== undefined) {
    const adv = campaign.adventures[room.adventureSlot];
    if (adv) {
      if (completedAdventureIds.includes(adv.id)) {
        usableItems.push(`the cleared "${adv.title}" cache (${adv.rewardRelic} already taken)`);
      } else {
        usableItems.push(
          `the unsealed "${adv.title}" console offering three tactical approaches for ${adv.rewardRelic}`
        );
      }
    }
  }

  if (room.kind === 'boss') {
    if (combat) {
      usableItems.push(
        `your tactical options against ${combat.bossName} (strike, analyze its shield with Resolve, spend Leverage, or guard)`
      );
    } else if (bossDefeated) {
      usableItems.push(`the silent wreckage of ${campaign.boss.name}`);
    }
  }

  if (room.kind === 'gateway') {
    const ready = bossDefeated && player.keysOnFloor >= floorMap.requiredKeysForGateway;
    if (ready) {
      usableItems.push(
        floorMap.level === 3
          ? 'the unsealed Surface Extraction Gate ready to open'
          : `the powered Descent Gateway lift ready to drop to Level ${floorMap.level + 1}`
      );
    } else {
      usableItems.push(
        `two Gateway Key Sockets (holding ${player.keysOnFloor} of ${floorMap.requiredKeysForGateway} Key Shards; Arbiter ${bossDefeated ? 'defeated' : 'still standing'})`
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
      : 'bare steel plating and faint floor telemetry';

  const pathways: PathwayDetail[] = room.exits
    .map((dir): PathwayDetail | null => {
      const adj = getAdjacentRoom(floorMap, room, dir);
      if (!adj) return null;

      let locked = false;
      let lockNote: string | undefined;

      if (adj.kind === 'adventure' && adj.adventureSlot !== undefined) {
        const adv = campaign.adventures[adj.adventureSlot];
        if (adv && !unlockedAdventureIds.includes(adv.id)) {
          locked = true;
          const reqQuest = campaign.quests.find((q) => q.id === adv.unlockedByQuestId);
          lockNote = `sealed until "${reqQuest?.title || 'the floor quest'}" unlocks it`;
        }
      }

      return {
        direction: dir,
        directionWord: DIRECTION_WORDS[dir],
        doorwayNoun: getDoorwayNoun(adj.kind, locked),
        targetName: adj.name,
        targetCode: adj.code,
        locked,
        lockNote,
      };
    })
    .filter((item): item is PathwayDetail => item !== null);

  let pathwaysSummary = '';
  if (pathways.length === 0) {
    pathwaysSummary = 'No open doorways lead out of this chamber.';
  } else {
    const pathwayClauses = pathways.map((p) => {
      const base = `${p.directionWord} through the ${p.doorwayNoun} to ${p.targetName}`;
      return p.locked && p.lockNote ? `${base} (${p.lockNote})` : base;
    });
    pathwaysSummary = combat
      ? `Exits barred during combat—visible doorways lead ${pathwayClauses.join('; ')}.`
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

  // Strip any partial/old pathway tail the model may have improvised so the ending is exact and never duplicated.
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
