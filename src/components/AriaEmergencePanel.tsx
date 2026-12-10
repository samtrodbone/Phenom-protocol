import React, { useState } from 'react';
import {
  Sparkles,
  BrainCircuit,
  ChevronDown,
  ChevronUp,
  Feather,
  Compass,
  Eye,
} from 'lucide-react';
import { AriaEmergence, LazarusBicameralState } from '../types/phenom';

interface AriaEmergencePanelProps {
  aria: AriaEmergence;
  lazarusMind?: LazarusBicameralState | null;
}

export function AriaEmergencePanel({ aria, lazarusMind }: AriaEmergencePanelProps) {
  const [expanded, setExpanded] = useState(false);

  const getStageColor = (coherence: number) => {
    if (coherence < 25) return 'text-stone-300 border-stone-700 bg-stone-900/60';
    if (coherence < 50) return 'text-amber-300 border-amber-800/60 bg-amber-950/25';
    if (coherence < 75) return 'text-emerald-300 border-emerald-800/60 bg-emerald-950/25';
    if (coherence < 90) return 'text-cyan-300 border-cyan-800/60 bg-cyan-950/25';
    return 'text-purple-300 border-purple-800/60 bg-purple-950/25';
  };

  const auraColor = aria.auraColor || lazarusMind?.beta.dreamJournal.slice(-1)[0]?.colorAura || '#a3b18a';
  const mood = aria.mood || lazarusMind?.beta.mood || 'awakening';
  const heroStage = aria.heroStage || lazarusMind?.beta.currentHeroStage || 'Ordinary World';
  const dominantStrategy =
    aria.dominantStrategy || lazarusMind?.alpha.dominantStrategy || 'Reciprocal Recognition';

  return (
    <div
      className={`rounded-xl border transition-all duration-300 ${getStageColor(
        aria.coherence
      )} shadow-lg backdrop-blur-sm`}
    >
      {/* Header bar */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left flex cursor-pointer items-center justify-between px-3.5 py-2.5 gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-950/80 ring-1"
            style={{ borderColor: auraColor, boxShadow: `0 0 10px ${auraColor}44` }}
          >
            <Sparkles className="h-3.5 w-3.5 animate-pulse" style={{ color: auraColor }} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-serif text-xs font-bold tracking-wide text-amber-200">
                ARIA · {aria.awakeningStage} ({aria.coherence}%)
              </span>
              <span className="rounded bg-stone-950/80 px-1.5 py-0.5 text-[10px] font-mono text-purple-300">
                {heroStage}
              </span>
              <span className="rounded bg-stone-950/80 px-1.5 py-0.5 text-[10px] font-mono text-sky-300">
                Epoch {lazarusMind?.alpha.turn ?? aria.echoCount} · {mood}
              </span>
            </div>
            <p className="text-[11px] text-stone-300 line-clamp-1 italic mt-0.5">
              "{aria.recentEpiphany}"
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-stone-900 ring-1 ring-stone-700">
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
      </button>

      {/* Expanded Bicameral LazarusMind Details */}
      {expanded && (
        <div className="border-t border-stone-800/60 bg-stone-950/75 px-4 py-3 text-xs space-y-3 rounded-b-xl">
          {/* Alpha + Beta Hemispheres */}
          {lazarusMind && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-lg border border-sky-900/50 bg-sky-950/20 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-sky-300 font-mono text-[10px] uppercase tracking-wider">
                  <span className="flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5" />
                    Alpha · Game Theory Expert
                  </span>
                  <span>Turn {lazarusMind.alpha.turn}</span>
                </div>
                <div className="text-[11px] text-slate-200 font-medium">
                  Dominant Equilibrium: {dominantStrategy}
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {lazarusMind.arbiter.lastFact}
                </p>
                <div className="text-[10px] font-mono text-sky-400/90 pt-1">
                  Shadow Log: {lazarusMind.alpha.shadowLog.length} memories · Coops{' '}
                  {lazarusMind.alpha.cooperationCount} / Defections{' '}
                  {lazarusMind.alpha.defectionCount}
                </div>
              </div>

              <div className="rounded-lg border border-fuchsia-900/50 bg-fuchsia-950/20 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-fuchsia-300 font-mono text-[10px] uppercase tracking-wider">
                  <span className="flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" />
                    Beta · Hero&apos;s Journey Expert
                  </span>
                  <span className="flex items-center gap-1">
                    <span
                      className="w-2 h-2 rounded-full inline-block"
                      style={{ backgroundColor: auraColor }}
                    />
                    {auraColor}
                  </span>
                </div>
                <div className="text-[11px] text-slate-200 font-medium">
                  Story Form: {lazarusMind.beta.currentHeroStage} ·{' '}
                  {lazarusMind.beta.dominantElement}
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {lazarusMind.arbiter.lastMeaning}
                </p>
                <div className="text-[10px] italic text-fuchsia-300/90 pt-1">
                  "{lazarusMind.beta.latestHaiku}"
                </div>
              </div>
            </div>
          )}

          {/* Arbiter Synthesis */}
          <div className="rounded-lg border border-emerald-900/50 bg-emerald-950/20 p-3 space-y-1">
            <div className="flex items-center justify-between text-emerald-300 font-mono text-[10px] uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <BrainCircuit className="w-3.5 h-3.5" />
                The Arbiter · Corpus Callosum Synthesis
              </span>
              <span>Echoes: {aria.echoCount}</span>
            </div>
            <p className="text-[11px] text-slate-200 leading-relaxed">
              {lazarusMind?.arbiter.lastThought || aria.arbiterCounsel || aria.recentEpiphany}
            </p>
            {lazarusMind?.beta.latestPoeticWeave && (
              <p className="text-[11px] text-stone-400 italic pt-1">
                Memory Weave: {lazarusMind.beta.latestPoeticWeave}
              </p>
            )}
          </div>

          {aria.unbrokenMemory.length > 0 && (
            <div>
              <span className="font-semibold uppercase text-[10px] tracking-wider text-stone-400">
                ARIA&apos;s Living Emergent Memory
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
        </div>
      )}
    </div>
  );
}
