import React from 'react';
import { Lock } from 'lucide-react';
import {
  Direction,
  GeneratedFloorCampaign,
  HardMapFloor,
  HardMapRoom,
} from '../types/phenom';

interface HardMapGridProps {
  floor: HardMapFloor;
  campaign: GeneratedFloorCampaign;
  currentRoomId: string;
  visitedRoomIds: string[];
  completedQuestIds: string[];
  unlockedAdventureIds: string[];
  completedAdventureIds: string[];
  resolvedDilemmaIds: string[];
  bossDefeated: boolean;
  keysOnFloor: number;
  disabled: boolean;
  onMoveToAdjacent: (dir: Direction) => void;
}

export const HardMapGrid: React.FC<HardMapGridProps> = ({
  floor,
  campaign,
  currentRoomId,
  visitedRoomIds,
  completedQuestIds,
  unlockedAdventureIds,
  completedAdventureIds,
  resolvedDilemmaIds,
  bossDefeated,
  keysOnFloor,
  disabled,
  onMoveToAdjacent,
}) => {
  const currentRoom = floor.rooms.find((r) => r.id === currentRoomId);

  const getRoomAt = (x: number, y: number): HardMapRoom | undefined =>
    floor.rooms.find((r) => r.x === x && r.y === y);

  const getDirectionTo = (target: HardMapRoom): Direction | null => {
    if (!currentRoom) return null;
    const dx = target.x - currentRoom.x;
    const dy = target.y - currentRoom.y;
    if (dx === 1 && dy === 0 && currentRoom.exits.includes('E')) return 'E';
    if (dx === -1 && dy === 0 && currentRoom.exits.includes('W')) return 'W';
    if (dx === 0 && dy === 1 && currentRoom.exits.includes('S')) return 'S';
    if (dx === 0 && dy === -1 && currentRoom.exits.includes('N')) return 'N';
    return null;
  };

  const isRoomLocked = (room: HardMapRoom): boolean => {
    if (room.kind === 'adventure' && room.adventureSlot !== undefined) {
      const adv = campaign.adventures[room.adventureSlot];
      return adv ? !unlockedAdventureIds.includes(adv.id) : true;
    }
    if (room.kind === 'gateway') {
      return !bossDefeated || keysOnFloor < floor.requiredKeysForGateway;
    }
    return false;
  };

  const isRoomDone = (room: HardMapRoom): boolean => {
    if (room.kind === 'quest' && room.questSlot !== undefined) {
      const q = campaign.quests[room.questSlot];
      return q ? completedQuestIds.includes(q.id) : false;
    }
    if (room.kind === 'adventure' && room.adventureSlot !== undefined) {
      const adv = campaign.adventures[room.adventureSlot];
      return adv ? completedAdventureIds.includes(adv.id) : false;
    }
    if (room.kind === 'dilemma' && room.dilemmaSlot !== undefined) {
      const d = campaign.dilemmas[room.dilemmaSlot];
      return d ? resolvedDilemmaIds.includes(d.id) : false;
    }
    if (room.kind === 'boss') {
      return bossDefeated;
    }
    return false;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Vault Chart · Level {floor.level}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">{campaign.floorSubtitle}</p>
        </div>
        <span className="text-xs font-mono tabular-nums text-emerald-400">
          {visitedRoomIds.length}/{floor.rooms.length} charted
        </span>
      </div>

      {/* Deterministic 5x5 Grid */}
      <div
        className="grid grid-cols-5 gap-1.5"
        role="grid"
        aria-label={`Hard map grid for level ${floor.level}`}
      >
        {Array.from({ length: floor.height }).map((_, y) =>
          Array.from({ length: floor.width }).map((__, x) => {
            const room = getRoomAt(x, y);
            if (!room) {
              return (
                <div
                  key={`void-${x}-${y}`}
                  className="min-h-[52px] rounded-lg bg-slate-950/60 border border-slate-900 flex items-center justify-center text-slate-800 font-mono text-xs select-none"
                  aria-hidden="true"
                >
                  #
                </div>
              );
            }

            const isHere = room.id === currentRoomId;
            const isVisited = visitedRoomIds.includes(room.id);
            const adjDir = getDirectionTo(room);
            const locked = isRoomLocked(room);
            const done = isRoomDone(room);
            const canClick = !disabled && adjDir !== null;

            let borderClass = 'border-slate-800 bg-slate-950 text-slate-400';
            if (isHere) {
              borderClass = 'border-emerald-500 bg-emerald-950/50 text-emerald-300';
            } else if (canClick && !locked) {
              borderClass =
                'border-amber-500/60 bg-slate-900 text-slate-200 hover:border-amber-400 hover:bg-slate-800/80';
            } else if (isVisited) {
              borderClass = 'border-slate-700 bg-slate-900/70 text-slate-300';
            }

            return (
              <button
                key={room.id}
                type="button"
                disabled={!canClick}
                onClick={() => adjDir && onMoveToAdjacent(adjDir)}
                title={`${room.name}${locked ? ' (Locked)' : ''}${adjDir ? ` — Move ${adjDir}` : ''}`}
                className={`relative min-h-[52px] rounded-lg border p-1 flex flex-col items-center justify-center transition-colors font-mono ${borderClass} ${
                  canClick ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                <span className="text-xs font-semibold leading-none">
                  {isHere ? '@' : room.code}
                </span>
                <span className="text-[10px] mt-1 leading-none opacity-80">
                  {isHere
                    ? 'YOU'
                    : locked
                      ? 'LOCK'
                      : done
                        ? 'DONE'
                        : adjDir
                          ? `→${adjDir}`
                          : ''}
                </span>
                {locked && !isHere && (
                  <Lock className="w-2.5 h-2.5 text-amber-500/80 absolute top-1 right-1" />
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Concise Legend */}
      <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-y-1 text-[11px] font-mono text-slate-400">
        <span>@ = Current Node</span>
        <span>Q1–Q3 = Quests</span>
        <span>Δ1–Δ2 = Game Theory</span>
        <span>A1–A2 = Adventures</span>
        <span>+ = Calibration Shrine</span>
        <span>B / G = Boss / Gateway</span>
      </div>
    </div>
  );
};
