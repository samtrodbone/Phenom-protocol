import React from 'react';
import { Shield, Swords, Zap, HeartPulse } from 'lucide-react';
import { ActiveCombatState, PlayerStats } from '../types/phenom';

interface CombatPanelProps {
  combat: ActiveCombatState;
  player: PlayerStats;
  strategyArchetype: string;
  weaknessHint: string;
  onAction: (
    action: 'strike' | 'analyze' | 'leverage' | 'guard'
  ) => void;
}

export const CombatPanel: React.FC<CombatPanelProps> = ({
  combat,
  player,
  strategyArchetype,
  weaknessHint,
  onAction,
}) => {
  const hpPct = Math.max(0, Math.min(100, Math.round((combat.hp / combat.maxHp) * 100)));

  const intentText =
    combat.telegraphedIntent === 'heavy_strike'
      ? `Heavy Strike (~${combat.attackPower + 4} DMG)`
      : combat.telegraphedIntent === 'logic_trap'
        ? 'Counterfactual Trap (Drains Resolve + Light DMG)'
        : 'Nash Shield Posture (Reduces incoming physical hits)';

  return (
    <div className="bg-slate-900 border border-rose-900/60 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-slate-800">
        <div>
          <div className="text-xs font-mono text-rose-400">
            Boss Engagement · {strategyArchetype}
          </div>
          <h3 className="text-lg font-semibold text-slate-100 mt-0.5">
            {combat.bossName}
          </h3>
          <p className="text-xs text-slate-400">{combat.bossTitle}</p>
        </div>

        <div className="text-right font-mono tabular-nums">
          <div className="text-xs text-slate-400">
            HP {combat.hp}/{combat.maxHp} ·{' '}
            <span className={combat.nashShieldActive ? 'text-amber-400' : 'text-emerald-400'}>
              {combat.nashShieldActive ? 'NASH SHIELD UP' : 'SHIELD BROKEN'}
            </span>
          </div>
          <div className="w-44 h-2 bg-slate-800 rounded-full overflow-hidden mt-1.5 ml-auto">
            <div
              className="h-full bg-rose-500 transition-all duration-200"
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-slate-400 font-mono">Telegraphed Next Move</div>
          <div className="text-amber-300 font-medium mt-1">{intentText}</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-slate-400 font-mono">Tactical Vulnerability</div>
          <div className="text-slate-200 mt-1">{weaknessHint}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => onAction('strike')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Swords className="w-4 h-4" />
          <span>Strike</span>
        </button>

        <button
          type="button"
          disabled={player.resolve < 4}
          onClick={() => onAction('analyze')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Zap className="w-4 h-4 text-amber-400" />
          <span>Exploit Pattern (4 Res)</span>
        </button>

        <button
          type="button"
          disabled={player.leverage < 5}
          onClick={() => onAction('leverage')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Shield className="w-4 h-4" />
          <span>Invoke Leverage (5 Lev)</span>
        </button>

        <button
          type="button"
          onClick={() => onAction('guard')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <HeartPulse className="w-4 h-4 text-emerald-400" />
          <span>Brace & Recover</span>
        </button>
      </div>
    </div>
  );
};
