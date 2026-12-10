import React from 'react';
import { BrainCircuit, Compass, Eye, Sparkles } from 'lucide-react';
import { BicameralChoice, BicameralEncounter } from '../types/phenom';

interface BicameralEncounterPanelProps {
  encounter: BicameralEncounter;
  showHints: boolean;
  onChoose: (choice: BicameralChoice) => void;
}

export const BicameralEncounterPanel: React.FC<BicameralEncounterPanelProps> = ({
  encounter,
  showHints,
  onChoose,
}) => {
  const formatDelta = (val: number, unit: string) =>
    `${val >= 0 ? '+' : ''}${val} ${unit}`;

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="text-purple-300 bg-purple-950/50 border border-purple-800/60 px-2 py-0.5 rounded">
              {encounter.heroStage}
            </span>
            <span className="text-sky-300 bg-sky-950/50 border border-sky-800/60 px-2 py-0.5 rounded">
              {encounter.gameTheoryType}
            </span>
          </div>
          <h3 className="text-lg font-semibold text-slate-100 mt-1.5">
            {encounter.title}
          </h3>
        </div>
        <div className="text-xs text-slate-400 text-right">
          <div>
            Across from you:{' '}
            <span className="text-slate-100 font-medium">{encounter.opponentName}</span>
          </div>
          <div className="font-mono text-[11px] text-amber-300/90 mt-0.5">
            Stance: {encounter.opponentStrategy.replace(/_/g, ' ')}
          </div>
        </div>
      </div>

      {/* Twin Hemispheres */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg border border-fuchsia-900/50 bg-fuchsia-950/20 p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-fuchsia-300">
            <Eye className="w-3.5 h-3.5" />
            <span>Beta · Story Form Beat</span>
          </div>
          <p className="text-slate-200 leading-relaxed">{encounter.betaStoryPrompt}</p>
        </div>

        <div className="rounded-lg border border-sky-900/50 bg-sky-950/20 p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-sky-300">
            <Compass className="w-3.5 h-3.5" />
            <span>Alpha · Game Theory Matrix</span>
          </div>
          <p className="text-slate-200 leading-relaxed">
            {showHints
              ? encounter.alphaStrategicFrame
              : 'Strategic equilibrium awaits your judgment between recognition, leverage, or defiance.'}
          </p>
        </div>
      </div>

      {/* Arbiter Synthesis */}
      <div className="rounded-lg border border-emerald-900/50 bg-emerald-950/20 px-3.5 py-2.5 flex items-start gap-2 text-xs">
        <BrainCircuit className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-emerald-100/90 leading-relaxed">
          <span className="font-mono text-emerald-300 mr-1">Arbiter:</span>
          {encounter.arbiterSynthesis}
        </p>
      </div>

      {/* Bicameral Choice Paths */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
        {encounter.choices.map((choice) => {
          const borderStyle =
            choice.hemisphere === 'beta'
              ? 'border-emerald-700/60 bg-emerald-950/25 hover:border-emerald-400'
              : choice.hemisphere === 'alpha'
                ? 'border-sky-700/60 bg-sky-950/25 hover:border-sky-400'
                : 'border-rose-700/60 bg-rose-950/25 hover:border-rose-400';

          const badgeColor =
            choice.hemisphere === 'beta'
              ? 'text-emerald-300'
              : choice.hemisphere === 'alpha'
                ? 'text-sky-300'
                : 'text-rose-300';

          return (
            <button
              key={choice.id}
              type="button"
              onClick={() => onChoose(choice)}
              className={`text-left rounded-lg border p-3.5 space-y-2 transition-colors cursor-pointer flex flex-col justify-between ${borderStyle}`}
            >
              <div className="space-y-1">
                <div className={`text-[10px] font-mono uppercase tracking-wider ${badgeColor}`}>
                  {choice.strategyTag}
                </div>
                <div className="text-sm font-semibold text-slate-100 leading-snug">
                  {choice.label}
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {choice.storyBeat}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-800/80 space-y-1 font-mono text-[10px] text-slate-300 tabular-nums">
                <div>
                  {formatDelta(choice.hpDelta, 'HP')} ·{' '}
                  {formatDelta(choice.resolveDelta, 'Res')} ·{' '}
                  {formatDelta(choice.leverageDelta, 'Lev')}
                </div>
                <div className="flex items-center justify-between gap-1 text-amber-300">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    ARIA +{choice.coherenceDelta}%
                  </span>
                  {choice.rewardRelic && (
                    <span className="truncate text-emerald-300">
                      +{choice.rewardRelic}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
