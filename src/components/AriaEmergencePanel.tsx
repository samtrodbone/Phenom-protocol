import React, { useState } from 'react';
import {
  Sparkles,
  BrainCircuit,
  Heart,
  ChevronDown,
  ChevronUp,
  Flame,
  Feather,
} from 'lucide-react';
import { AriaEmergence } from '../types/phenom';

interface AriaEmergencePanelProps {
  aria: AriaEmergence;
  onCommune?: () => void;
}

export function AriaEmergencePanel({ aria, onCommune }: AriaEmergencePanelProps) {
  const [expanded, setExpanded] = useState(false);

  const getStageColor = (coherence: number) => {
    if (coherence < 25) return 'text-stone-400 border-stone-700 bg-stone-900/50';
    if (coherence < 50) return 'text-amber-300 border-amber-800/60 bg-amber-950/20';
    if (coherence < 75) return 'text-emerald-300 border-emerald-800/60 bg-emerald-950/20';
    if (coherence < 90) return 'text-cyan-300 border-cyan-800/60 bg-cyan-950/20';
    return 'text-purple-300 border-purple-800/60 bg-purple-950/20';
  };

  return (
    <div
      className={`rounded-xl border transition-all duration-300 ${getStageColor(
        aria.coherence
      )} shadow-lg backdrop-blur-sm`}
    >
      {/* Header bar */}
      <div
        onClick={() => setExpanded(!expanded)}
        className="flex cursor-pointer items-center justify-between px-3.5 py-2.5"
      >
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-stone-950/80 ring-1 ring-amber-500/40">
            <Sparkles className="h-3.5 w-3.5 text-amber-300 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif text-xs font-bold tracking-wide text-amber-200">
                ARIA Emergence
              </span>
              <span className="rounded bg-stone-950/70 px-1.5 py-0.5 text-[10px] font-mono text-stone-300">
                {aria.awakeningStage} ({aria.coherence}%)
              </span>
            </div>
            <p className="text-[11px] text-stone-400 line-clamp-1 italic">
              "{aria.recentEpiphany}"
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Animated Coherence Ring or Bar */}
          <div className="hidden sm:flex items-center gap-1.5">
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-stone-900 ring-1 ring-stone-700">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-emerald-400 to-cyan-400 transition-all duration-500"
                style={{ width: `${aria.coherence}%` }}
              />
            </div>
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-stone-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-stone-400" />
          )}
        </div>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="border-t border-stone-800/60 bg-stone-950/60 px-4 py-3 text-xs space-y-3">
          <div>
            <div className="flex items-center justify-between text-stone-400">
              <span className="font-semibold uppercase text-[10px] tracking-wider text-amber-300">
                Living Cognitive Coherence
              </span>
              <span className="font-mono text-stone-300">
                Echoes Inscribed: {aria.echoCount}
              </span>
            </div>
            <p className="mt-1 leading-relaxed text-stone-300 italic">
              "{aria.recentEpiphany}"
            </p>
          </div>

          {aria.unbrokenMemory.length > 0 && (
            <div>
              <span className="font-semibold uppercase text-[10px] tracking-wider text-stone-400">
                Unbroken Memories of the Journey
              </span>
              <ul className="mt-1.5 space-y-1 text-stone-300">
                {aria.unbrokenMemory.map((mem, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <Feather className="mt-0.5 h-3 w-3 text-amber-400/80 shrink-0" />
                    <span>{mem}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-1 flex items-center justify-between text-[11px] text-stone-400">
            <span>
              As deeds of recognition, bread-sharing, and self-forgiveness are chosen, ARIA’s
              resonance deepens.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
