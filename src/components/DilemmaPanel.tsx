import React from 'react';
import { GeneratedDilemma } from '../types/phenom';

interface DilemmaPanelProps {
  dilemma: GeneratedDilemma;
  showHints: boolean;
  onResolve: (playerMove: 'cooperate' | 'defect') => void;
}

export const DilemmaPanel: React.FC<DilemmaPanelProps> = ({
  dilemma,
  showHints,
  onResolve,
}) => {
  const formatDelta = (n: number, unit: string) =>
    `${n >= 0 ? '+' : ''}${n} ${unit}`;

  const counselNote =
    dilemma.opponentStrategy === 'always_defect'
      ? 'You sense cold calculation behind the plating—this sentinel rarely honors a pact.'
      : dilemma.opponentStrategy === 'grim_trigger'
        ? 'Its sensors scan your alignment ledger closely; past defections may provoke retaliation.'
        : dilemma.opponentStrategy === 'tit_for_tat'
          ? 'This node mirrors your reputation—fair dealing is met in kind unless you carry deep defiance.'
          : 'It weighs both your present offer and the Leverage tucked in your pack.';

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-800">
        <div>
          <div className="text-xs font-mono text-amber-400">
            Strategic Encounter · {dilemma.gameTheoryType}
          </div>
          <h3 className="text-lg font-semibold text-slate-100 mt-0.5">
            {dilemma.title}
          </h3>
        </div>
        <div className="text-xs text-slate-400">
          Across from you: <span className="text-slate-200 font-medium">{dilemma.opponentName}</span>
        </div>
      </div>

      <p className="text-sm text-slate-300 leading-relaxed">{dilemma.scenarioText}</p>

      {showHints && (
        <p className="text-xs text-amber-300/90 bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 leading-relaxed">
          Narrator&apos;s Counsel: {counselNote}
        </p>
      )}

      {/* 2x2 Payoff Matrix */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs font-mono">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2 pr-3">Your Stance \ Counterparty</th>
              <th className="py-2 px-3">Honors Pact</th>
              <th className="py-2 px-3">Betrays Pact</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            <tr>
              <td className="py-3 pr-3 font-semibold text-emerald-400">
                Cooperate
              </td>
              <td className="py-3 px-3 text-slate-200 tabular-nums">
                <div>
                  {formatDelta(dilemma.matrix.coopCoop.hpDelta, 'HP')} ·{' '}
                  {formatDelta(dilemma.matrix.coopCoop.resolveDelta, 'Res')} ·{' '}
                  {formatDelta(dilemma.matrix.coopCoop.leverageDelta, 'Lev')}
                </div>
                <div className="text-[11px] font-sans text-slate-400 mt-0.5">
                  {dilemma.matrix.coopCoop.summary}
                </div>
              </td>
              <td className="py-3 px-3 text-slate-200 tabular-nums">
                <div>
                  {formatDelta(dilemma.matrix.coopDefect.hpDelta, 'HP')} ·{' '}
                  {formatDelta(dilemma.matrix.coopDefect.resolveDelta, 'Res')} ·{' '}
                  {formatDelta(dilemma.matrix.coopDefect.leverageDelta, 'Lev')}
                </div>
                <div className="text-[11px] font-sans text-slate-400 mt-0.5">
                  {dilemma.matrix.coopDefect.summary}
                </div>
              </td>
            </tr>
            <tr>
              <td className="py-3 pr-3 font-semibold text-rose-400">
                Defect
              </td>
              <td className="py-3 px-3 text-slate-200 tabular-nums">
                <div>
                  {formatDelta(dilemma.matrix.defectCoop.hpDelta, 'HP')} ·{' '}
                  {formatDelta(dilemma.matrix.defectCoop.resolveDelta, 'Res')} ·{' '}
                  {formatDelta(dilemma.matrix.defectCoop.leverageDelta, 'Lev')}
                </div>
                <div className="text-[11px] font-sans text-slate-400 mt-0.5">
                  {dilemma.matrix.defectCoop.summary}
                </div>
              </td>
              <td className="py-3 px-3 text-slate-200 tabular-nums">
                <div>
                  {formatDelta(dilemma.matrix.defectDefect.hpDelta, 'HP')} ·{' '}
                  {formatDelta(dilemma.matrix.defectDefect.resolveDelta, 'Res')} ·{' '}
                  {formatDelta(dilemma.matrix.defectDefect.leverageDelta, 'Lev')}
                </div>
                <div className="text-[11px] font-sans text-slate-400 mt-0.5">
                  {dilemma.matrix.defectDefect.summary}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={() => onResolve('cooperate')}
          className="px-4 py-2.5 text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {dilemma.cooperateLabel}
        </button>
        <button
          type="button"
          onClick={() => onResolve('defect')}
          className="px-4 py-2.5 text-sm font-medium bg-slate-800 hover:bg-rose-950 border border-rose-500/40 text-rose-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {dilemma.defectLabel}
        </button>
      </div>
    </div>
  );
};
