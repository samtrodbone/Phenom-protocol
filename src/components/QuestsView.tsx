import React from 'react';
import {
  GeneratedFloorCampaign,
  HardMapFloor,
  PlayerStats,
} from '../types/phenom';

interface QuestsViewProps {
  floor: HardMapFloor;
  campaign: GeneratedFloorCampaign;
  player: PlayerStats;
  completedQuestIds: string[];
  resolvedEncounterIds?: string[];
  bossDefeated: boolean;
  twistRevealed: boolean;
  onBack?: () => void;
}

export const QuestsView: React.FC<QuestsViewProps> = ({
  floor,
  campaign,
  player,
  completedQuestIds,
  resolvedEncounterIds = [],
  bossDefeated,
  twistRevealed,
  onBack,
}) => {
  const encounters = Object.values(campaign.bicameralEncounters || {});
  const resolvedCount = encounters.filter(
    (e) => resolvedEncounterIds.includes(e.id) || completedQuestIds.includes(e.id)
  ).length;

  return (
    <div className="space-y-6">
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-amber-400">
              Testament Journal &amp; Satchel · {player.name}
            </div>
            <div className="text-xs font-mono text-slate-400 mt-0.5">
              {twistRevealed ? 'The Solitudes Revealed' : `Sphere ${floor.level} Pilgrimage`}
            </div>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Return to Chamber
            </button>
          )}
        </div>
        <p className="text-sm text-slate-200 leading-relaxed">
          {player.backstory}
        </p>
        <div className="text-xs text-slate-300 border-t border-slate-800 pt-3 leading-relaxed">
          <span className="font-semibold text-slate-100">Your Vow: </span>
          {player.drive}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <div className="text-xs font-mono text-emerald-400">
          Bicameral Arc · Sphere {floor.level}
        </div>
        <h2 className="text-xl font-semibold text-slate-100 mt-1">
          {campaign.floorSubtitle}
        </h2>
        <p className="text-sm text-slate-300 mt-2 leading-relaxed">
          {campaign.overarchingGoal}
        </p>
        <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap gap-6 text-xs font-mono tabular-nums text-slate-300">
          <span>
            Resonance Threads: {player.keysOnFloor}/{floor.requiredKeysForGateway}
          </span>
          <span>
            {campaign.boss.name}: {bossDefeated ? 'CALMED' : 'ACTIVE'}
          </span>
          <span>
            Threshold Door:{' '}
            {bossDefeated && player.keysOnFloor >= floor.requiredKeysForGateway
              ? 'OPEN'
              : 'SEALED'}
          </span>
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-100">
          Bicameral Encounters on This Sphere ({resolvedCount}/{encounters.length})
        </h3>
        <div className="divide-y divide-slate-800">
          {encounters.map((enc) => {
            const done =
              resolvedEncounterIds.includes(enc.id) || completedQuestIds.includes(enc.id);
            const room = floor.rooms.find((r) => r.id === enc.roomId);
            return (
              <div key={enc.id} className="py-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100">
                    {enc.title}
                  </span>
                  <span
                    className={`text-xs font-mono ${
                      done ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {done ? 'WOVEN' : 'AWAITING'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {enc.betaStoryPrompt}
                </p>
                <div className="text-xs font-mono text-slate-400">
                  [{room?.code}] {room?.name} · {enc.heroStage} × {enc.gameTheoryType}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
        <div>
          <h3 className="text-base font-semibold text-slate-100 mb-2">
            Relics of Witness ({player.relics.length})
          </h3>
          {player.relics.length === 0 ? (
            <p className="text-xs text-slate-400">
              No relics woven yet. Choose recognition paths inside Bicameral Encounters to carry artifacts into the Crucible.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mt-3">
              {player.relics.map((relic) => (
                <div
                  key={relic}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 text-sm font-medium text-emerald-300"
                >
                  {relic}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-800">
          <h3 className="text-base font-semibold text-slate-100 mb-2">
            Carried Provisions &amp; Tokens ({player.inventory.length})
          </h3>
          {player.inventory.length === 0 ? (
            <p className="text-xs text-slate-400">
              Your satchel is empty. Pick up portable bread, herbs, threads, or tokens from any clearing to carry them along the road.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mt-3">
              {player.inventory.map((item) => (
                <div
                  key={item}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 text-sm text-amber-200"
                >
                  {item}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
