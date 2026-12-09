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
  unlockedAdventureIds: string[];
  completedAdventureIds: string[];
  bossDefeated: boolean;
  twistRevealed: boolean;
  onBack?: () => void;
}

export const QuestsView: React.FC<QuestsViewProps> = ({
  floor,
  campaign,
  player,
  completedQuestIds,
  unlockedAdventureIds,
  completedAdventureIds,
  bossDefeated,
  twistRevealed,
  onBack,
}) => {
  return (
    <div className="space-y-6">
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-amber-400">
              Operator Dossier &amp; Satchel · {player.name}
            </div>
            <div className="text-xs font-mono text-slate-400 mt-0.5">
              {twistRevealed ? 'Audit Truth Uncovered' : 'Meridian Oversight Mandate'}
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
          <span className="font-semibold text-slate-100">Your Drive: </span>
          {player.drive}
        </div>
        {twistRevealed && (
          <div className="bg-rose-950/35 border border-rose-800/70 rounded-lg p-4 space-y-1.5">
            <div className="text-xs font-mono text-rose-300">
              Truth of the Audit
            </div>
            <p className="text-xs text-rose-100/90 leading-relaxed">
              Every Key Shard you claimed and every Warden you silenced on Levels 1 and 2 stamped your sworn Oversight cipher onto the Phenom Protocol&apos;s deterrence ledger. Your descent was never a rescue—it was the final verification pass arming the entity, and Elena sabotaged the Core Vault to keep any Auditor from finishing the seal.
            </p>
          </div>
        )}
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <div className="text-xs font-mono text-emerald-400">
          Your Charge on Level {floor.level}
        </div>
        <h2 className="text-xl font-semibold text-slate-100 mt-1">
          {campaign.floorSubtitle}
        </h2>
        <p className="text-sm text-slate-300 mt-2 leading-relaxed">
          {campaign.overarchingGoal}
        </p>
        <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap gap-6 text-xs font-mono tabular-nums text-slate-300">
          <span>
            Key Shards Held: {player.keysOnFloor}/{floor.requiredKeysForGateway}
          </span>
          <span>
            {campaign.boss.name}: {bossDefeated ? 'VANQUISHED' : 'STANDING GUARD'}
          </span>
          <span>
            Descent Gateway:{' '}
            {bossDefeated && player.keysOnFloor >= floor.requiredKeysForGateway
              ? 'UNSEALED'
              : 'SEALED'}
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-100">
            Floor Quests ({completedQuestIds.length}/3)
          </h3>
          <div className="divide-y divide-slate-800">
            {campaign.quests.map((q) => {
              const done = completedQuestIds.includes(q.id);
              const room = floor.rooms.find((r) => r.id === q.roomId);
              const unlockedAdv = campaign.adventures.find(
                (a) => a.id === q.unlocksAdventureId
              );
              return (
                <div key={q.id} className="py-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-100">
                      {q.title}
                    </span>
                    <span
                      className={`text-xs font-mono ${
                        done ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {done ? 'FULFILLED' : 'OPEN'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {q.objective}
                  </p>
                  <div className="text-xs font-mono text-slate-400">
                    Chamber [{room?.code}] {room?.name} · Spoils: Key Shard +{' '}
                    {q.leverageReward} Lev
                    {unlockedAdv ? ` · Unseals: ${unlockedAdv.title}` : ''}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-100">
            Hidden Adventures ({unlockedAdventureIds.length}/2 unsealed)
          </h3>
          <div className="divide-y divide-slate-800">
            {campaign.adventures.map((adv) => {
              const unlocked = unlockedAdventureIds.includes(adv.id);
              const done = completedAdventureIds.includes(adv.id);
              const room = floor.rooms.find((r) => r.id === adv.roomId);
              const parentQuest = campaign.quests.find(
                (q) => q.id === adv.unlockedByQuestId
              );

              return (
                <div key={adv.id} className="py-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-100">
                      {unlocked ? adv.title : 'Sealed Vault Branch'}
                    </span>
                    <span
                      className={`text-xs font-mono ${
                        done
                          ? 'text-emerald-400'
                          : unlocked
                            ? 'text-amber-400'
                            : 'text-slate-500'
                      }`}
                    >
                      {done ? 'CLEARED' : unlocked ? 'UNSEALED' : 'SEALED'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {unlocked
                      ? adv.premise
                      : `Fulfill "${parentQuest?.title || adv.unlockedByQuestId}" to break the seal on chamber [${room?.code}].`}
                  </p>
                  <div className="text-xs font-mono text-slate-400">
                    Chamber [{room?.code}] {room?.name} · Relic:{' '}
                    {unlocked ? adv.rewardRelic : 'Unknown'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
        <div>
          <h3 className="text-base font-semibold text-slate-100 mb-2">
            Relics in Your Satchel
          </h3>
          {player.relics.length === 0 ? (
            <p className="text-xs text-slate-400">
              Your satchel carries no relics yet. Unseal hidden adventures by completing quests to claim artifacts capable of breaking each arbiter&apos;s Nash Shield.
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
            Carried Field Items ({player.inventory.length})
          </h3>
          {player.inventory.length === 0 ? (
            <p className="text-xs text-slate-400">
              No loose vault items stowed yet. Ask to pick up portable objects you spot across the chambers to carry them in your satchel.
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
