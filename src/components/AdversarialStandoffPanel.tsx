import React, { useState } from 'react';
import {
  Swords,
  Shield,
  HeartHandshake,
  Ghost,
  ShieldAlert,
  Flame,
  CheckCircle,
} from 'lucide-react';
import { AdversarialStandoff, AdversarialMove, MultiplayerPeer } from '../types/phenom';
import { multiplayerClient } from '../utils/multiplayerClient';

interface AdversarialStandoffPanelProps {
  standoff: AdversarialStandoff;
  activePeerId: string;
  players: MultiplayerPeer[];
}

export function AdversarialStandoffPanel({
  standoff,
  activePeerId,
  players,
}: AdversarialStandoffPanelProps) {
  const [selectedMove, setSelectedMove] = useState<AdversarialMove | null>(null);

  const isP1 = activePeerId === standoff.p1Id;
  const isP2 = activePeerId === standoff.p2Id;
  const mySubmittedMove = isP1 ? standoff.p1Move : isP2 ? standoff.p2Move : undefined;
  const oppSubmittedMove = isP1 ? standoff.p2Move : isP2 ? standoff.p1Move : undefined;

  const me = players.find((p) => p.id === activePeerId);
  const opponent = players.find((p) => p.id !== activePeerId);

  const handleSelectMove = (move: AdversarialMove) => {
    setSelectedMove(move);
    multiplayerClient.sendAdversarialMove(move);
  };

  const MOVES: Array<{
    id: AdversarialMove;
    name: string;
    icon: React.ReactNode;
    color: string;
    description: string;
    counterNote: string;
  }> = [
    {
      id: 'recognize',
      name: 'Speak Recognition',
      icon: <HeartHandshake className="h-4 w-4 text-emerald-400" />,
      color: 'border-emerald-700/60 bg-emerald-950/30 hover:border-emerald-500',
      description: 'Extend an open palm and name their hidden sorrow.',
      counterNote: 'Pierces Endure (Compassion melts shields); Vulnerable to Strike.',
    },
    {
      id: 'strike',
      name: 'Strike with Iron',
      icon: <Swords className="h-4 w-4 text-rose-400" />,
      color: 'border-rose-700/60 bg-rose-950/30 hover:border-rose-500',
      description: 'Lunge with desire-forged blades to claim supremacy.',
      counterNote: 'Overcomes Recognize; Parried and punished by Deceive.',
    },
    {
      id: 'deceive',
      name: 'Weave Mirage',
      icon: <Ghost className="h-4 w-4 text-purple-400" />,
      color: 'border-purple-700/60 bg-purple-950/30 hover:border-purple-500',
      description: 'Slip into phantom smoke, diverting incoming wrath.',
      counterNote: 'Counters Strike; Dispelled effortlessly by Endure.',
    },
    {
      id: 'endure',
      name: 'Endure as Granite',
      icon: <ShieldAlert className="h-4 w-4 text-amber-400" />,
      color: 'border-amber-700/60 bg-amber-950/30 hover:border-amber-500',
      description: 'Plant heels in salt earth and absorb all trickery.',
      counterNote: 'Nullifies Deceive; Pierced directly by Recognition.',
    },
  ];

  return (
    <div className="rounded-2xl border border-rose-900/60 bg-gradient-to-b from-stone-950 via-stone-900/90 to-stone-950 p-5 shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-rose-900/40 pb-3">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-rose-950/70 p-2 text-rose-300 ring-1 ring-rose-700/40">
            <Swords className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-serif text-base font-bold text-rose-200">
              Confrontation of Ideologies • Round {standoff.round}
            </h3>
            <p className="text-xs text-stone-400">
              Two wills clash upon the salt earth. Weigh your strategic commitment.
            </p>
          </div>
        </div>
        <div className="text-right text-xs">
          <span className="font-mono text-stone-400">Score: </span>
          <span className="font-bold text-emerald-400">
            {me?.name}: {me?.score || 0}
          </span>
          <span className="mx-1 text-stone-500">|</span>
          <span className="font-bold text-rose-400">
            {opponent?.name}: {opponent?.score || 0}
          </span>
        </div>
      </div>

      {/* Opponent Status */}
      <div className="my-3 flex items-center justify-between rounded-xl bg-stone-900/60 px-4 py-2 text-xs">
        <span className="text-stone-300">
          Rival <strong className="text-amber-200">{opponent?.name || 'Rival'}</strong> (
          {opponent?.playerClass.toUpperCase()}):
        </span>
        <span className="flex items-center gap-1 font-medium text-amber-300">
          {oppSubmittedMove ? (
            <span className="flex items-center gap-1 text-emerald-400">
              <CheckCircle className="h-3.5 w-3.5" /> Stance Chosen
            </span>
          ) : (
            <span className="animate-pulse text-stone-400">Weighing commitment...</span>
          )}
        </span>
      </div>

      {/* 4-way Choices */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {MOVES.map((m) => {
          const isChosen = mySubmittedMove === m.id || selectedMove === m.id;
          return (
            <button
              key={m.id}
              onClick={() => handleSelectMove(m.id)}
              disabled={Boolean(mySubmittedMove)}
              className={`flex flex-col rounded-xl border p-3 text-left transition-all ${
                isChosen
                  ? 'border-amber-400 bg-amber-950/40 ring-1 ring-amber-400'
                  : m.color
              } ${mySubmittedMove ? 'cursor-default opacity-80' : 'hover:scale-[1.01]'}`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-serif text-sm font-semibold text-stone-100">
                  {m.icon}
                  {m.name}
                </span>
                {isChosen && (
                  <span className="text-[10px] font-bold text-amber-300">COMMITTED</span>
                )}
              </div>
              <p className="mt-1 text-xs text-stone-300">{m.description}</p>
              <span className="mt-1.5 text-[10px] text-stone-400">{m.counterNote}</span>
            </button>
          );
        })}
      </div>

      {/* History Log */}
      {standoff.history.length > 0 && (
        <div className="mt-4 border-t border-stone-800 pt-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Recent Clash History
          </span>
          <div className="mt-1.5 max-h-24 space-y-1 overflow-y-auto text-xs text-stone-300">
            {standoff.history.slice(-3).map((h, i) => (
              <div key={i} className="rounded bg-stone-900/50 px-2 py-1">
                <span className="text-amber-400">R{h.round}: </span>
                {h.outcome}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
