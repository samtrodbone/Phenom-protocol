import React, { useState } from 'react';
import { Compass, Eye, Sparkles } from 'lucide-react';
import {
  ArbiterPlotNode,
  Direction,
  GeneratedFloorCampaign,
  HardMapFloor,
  HardMapRoom,
  LazarusBicameralState,
  MultiplayerPeer,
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
  resolvedEncounterIds?: string[];
  bossDefeated: boolean;
  keysOnFloor: number;
  disabled: boolean;
  onMoveToAdjacent: (dir: Direction) => void;
  lazarusMind?: LazarusBicameralState | null;
  peers?: MultiplayerPeer[];
  activePeerId?: string;
}

export const HardMapGrid: React.FC<HardMapGridProps> = ({
  floor,
  campaign,
  currentRoomId,
  visitedRoomIds,
  completedQuestIds,
  resolvedEncounterIds = [],
  bossDefeated,
  keysOnFloor,
  disabled,
  onMoveToAdjacent,
  lazarusMind,
  peers = [],
  activePeerId,
}) => {
  const [inspectedRoomId, setInspectedRoomId] = useState<string | null>(null);
  const [showArbiterOverlay, setShowArbiterOverlay] = useState(true);

  const currentRoom = floor.rooms.find((r) => r.id === currentRoomId);
  const inspectedRoom =
    (inspectedRoomId && floor.rooms.find((r) => r.id === inspectedRoomId)) ||
    currentRoom;
  const inspectedPlot: ArbiterPlotNode | undefined =
    inspectedRoom && lazarusMind?.arbiter.plottedNodes[inspectedRoom.id];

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

  const isRoomDone = (room: HardMapRoom): boolean => {
    if (room.encounterId) {
      return (
        resolvedEncounterIds.includes(room.encounterId) ||
        completedQuestIds.includes(room.encounterId)
      );
    }
    if (room.kind === 'boss') {
      return bossDefeated;
    }
    return false;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3 gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Bicameral Atlas · Sphere {floor.level}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">{campaign.floorSubtitle}</p>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <span className="text-xs font-mono tabular-nums text-emerald-400">
            {visitedRoomIds.length}/{floor.rooms.length} woven
          </span>
          {lazarusMind && (
            <button
              type="button"
              onClick={() => setShowArbiterOverlay((v) => !v)}
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                showArbiterOverlay
                  ? 'border-purple-500/60 bg-purple-950/40 text-purple-200'
                  : 'border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {showArbiterOverlay ? 'Arbiter Plot: ON' : 'Arbiter Plot: OFF'}
            </button>
          )}
        </div>
      </div>

      {/* Dynamic Procedural Bicameral Map Topology */}
      <div
        className="grid grid-cols-5 gap-2"
        role="grid"
        aria-label={`Dynamic bicameral atlas for sphere ${floor.level}`}
      >
        {Array.from({ length: floor.height }).map((_, y) =>
          Array.from({ length: floor.width }).map((__, x) => {
            const room = getRoomAt(x, y);
            if (!room) {
              return (
                <div
                  key={`void-${x}-${y}`}
                  className="min-h-[54px] rounded-lg bg-slate-950/35 border border-slate-900/60 flex items-center justify-center text-slate-800/60 font-mono text-[10px] select-none"
                  aria-hidden="true"
                >
                  ·
                </div>
              );
            }

            const isHere = room.id === currentRoomId;
            const isVisited = visitedRoomIds.includes(room.id);
            const adjDir = getDirectionTo(room);
            const done = isRoomDone(room);
            const canMove = !disabled && adjDir !== null;
            const plotNode = lazarusMind?.arbiter.plottedNodes[room.id];
            const gatewayLocked =
              room.kind === 'gateway' &&
              (!bossDefeated || keysOnFloor < floor.requiredKeysForGateway);
            const peersHere = peers.filter(
              (p) => p.isOnline && p.id !== activePeerId && p.currentRoomId === room.id
            );

            let borderClass = 'border-slate-800 bg-slate-950 text-slate-400';
            if (isHere) {
              borderClass = 'border-emerald-500 bg-emerald-950/50 text-emerald-300';
            } else if (canMove) {
              borderClass =
                'border-amber-500/60 bg-slate-900 text-slate-200 hover:border-amber-400 hover:bg-slate-800/80';
            } else if (isVisited) {
              borderClass = 'border-slate-700 bg-slate-900/70 text-slate-300';
            }

            return (
              <button
                key={room.id}
                type="button"
                onMouseEnter={() => setInspectedRoomId(room.id)}
                onClick={() => {
                  setInspectedRoomId(room.id);
                  if (canMove && adjDir) {
                    onMoveToAdjacent(adjDir);
                  }
                }}
                title={`${room.name}${plotNode ? ` · ${plotNode.heroStage}` : ''}${adjDir ? ` — Step ${adjDir}` : ''}`}
                className={`relative min-h-[54px] rounded-lg border p-1 flex flex-col items-center justify-center transition-colors font-mono ${borderClass} ${
                  canMove ? 'cursor-pointer' : 'cursor-help'
                }`}
              >
                {/* Directional bridge indicators showing organic topology */}
                {room.exits.includes('N') && (
                  <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-1 h-2 bg-emerald-500/50 rounded-full" />
                )}
                {room.exits.includes('S') && (
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-2 bg-emerald-500/50 rounded-full" />
                )}
                {room.exits.includes('E') && (
                  <span className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-2 h-1 bg-emerald-500/50 rounded-full" />
                )}
                {room.exits.includes('W') && (
                  <span className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-2 h-1 bg-emerald-500/50 rounded-full" />
                )}

                {/* Beta Aura Dot */}
                {showArbiterOverlay && plotNode && (
                  <span
                    className="absolute top-1 left-1 w-2 h-2 rounded-full ring-1 ring-slate-950"
                    style={{ backgroundColor: plotNode.colorAura }}
                    aria-hidden="true"
                  />
                )}

                <span className="text-xs font-semibold leading-none">
                  {isHere ? '@' : room.code}
                </span>
                <span className="text-[10px] mt-1 leading-none opacity-80">
                  {isHere
                    ? 'YOU'
                    : gatewayLocked
                      ? 'SEAL'
                      : done
                        ? 'WOVEN'
                        : adjDir
                          ? `→${adjDir}`
                          : showArbiterOverlay && plotNode
                            ? plotNode.element.slice(0, 3).toUpperCase()
                            : ''}
                </span>

                {peersHere.length > 0 && (
                  <span className="absolute bottom-0.5 right-1 text-[9px] font-bold text-cyan-300">
                    +{peersHere.length}P
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Arbiter Bicameral Plot Card */}
      {showArbiterOverlay && inspectedRoom && inspectedPlot && (
        <div className="rounded-lg border border-slate-800 bg-slate-950/90 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-slate-200 truncate">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: inspectedPlot.colorAura }}
              />
              <span className="truncate">
                [{inspectedRoom.code}] {inspectedRoom.name}
              </span>
            </div>
            <span className="font-mono text-[10px] text-purple-300 shrink-0">
              {inspectedPlot.heroStage}
            </span>
          </div>

          <div className="space-y-1 text-[11px] leading-relaxed">
            <div className="flex items-start gap-1.5 text-sky-300">
              <Compass className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-400" />
              <span>
                <strong className="font-mono text-[10px]">ALPHA (Game Theory):</strong>{' '}
                {inspectedPlot.gameTheoryAxis} — {inspectedPlot.alphaVerdict}
              </span>
            </div>
            <div className="flex items-start gap-1.5 text-fuchsia-300">
              <Eye className="w-3.5 h-3.5 shrink-0 mt-0.5 text-fuchsia-400" />
              <span>
                <strong className="font-mono text-[10px]">BETA (Story Form):</strong>{' '}
                {inspectedPlot.betaMeaning}
              </span>
            </div>
            <div className="flex items-start gap-1.5 text-emerald-300 pt-1 border-t border-slate-800/70">
              <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
              <span>
                <strong className="font-mono text-[10px]">ARBITER PLOT:</strong>{' '}
                {inspectedPlot.texture} {inspectedPlot.element} ({inspectedPlot.colorAura})
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Concise Legend */}
      <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-y-1 text-[11px] font-mono text-slate-400">
        <span>@ = Current Clearing</span>
        <span>E1–E4 = Bicameral Node</span>
        <span>+ = Hearth &amp; Spring</span>
        <span>C = Crucible Ordeal</span>
        <span>G / D = Threshold Door</span>
        <span>Dots = Live Path Links</span>
      </div>
    </div>
  );
};
