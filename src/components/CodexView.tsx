import React from 'react';

interface CodexViewProps {
  onBack?: () => void;
}

export const CodexView: React.FC<CodexViewProps> = ({ onBack }) => {
  const entries = [
    {
      title: "Prisoner's Dilemma",
      subtitle: 'Mutual Pact vs. Private Temptation',
      body: 'Walking away with the spoils of betrayal tempts every operator in isolation. Yet against sentinels wired for Tit-for-Tat, keeping faith builds steady Leverage while sudden treachery invites harsh reprisal down the corridor.',
    },
    {
      title: 'Stag Hunt',
      subtitle: 'Shared Harvest vs. Solitary Caution',
      body: 'When you and a vault guardian commit together, both walk away richer. Yet if doubt drives your partner to defect, standing alone leaves you bruised—read the payoff numbers carefully before you pledge.',
    },
    {
      title: 'Grim Trigger & The Phenom Ledger',
      subtitle: 'Memory Etched in Steel',
      body: 'The Phenom Protocol claims an unbroken memory across floors. Sentinels bound by Grim Trigger honor peace until a single betrayal stains your Alignment ledger, after which they strike without mercy.',
    },
    {
      title: 'Brinkmanship & Nash Shields',
      subtitle: 'Breaking Deadlock Under Fire',
      body: 'Floor Arbiters raise Nash Shields that blunt ordinary blows. Spend Resolve to expose a flaw in their equilibrium, invoke Leverage to stun them outright, or recover a Relic from an unlocked Adventure branch first.',
    },
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-emerald-400">
            Chronicler&apos;s Field Notes
          </div>
          <h2 className="text-2xl font-semibold text-slate-100 tracking-tight mt-0.5">
            Codex of Equilibria
          </h2>
          <p className="text-sm text-slate-300 mt-1 leading-relaxed">
            Every locked toll, crooked bargain, and armored arbiter inside these vaults obeys strict strategic laws. Study them well before you commit your word.
          </p>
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {entries.map((entry) => (
          <div
            key={entry.title}
            className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-2"
          >
            <div className="text-xs font-mono text-amber-400">{entry.subtitle}</div>
            <h3 className="text-base font-semibold text-slate-100">{entry.title}</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{entry.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
