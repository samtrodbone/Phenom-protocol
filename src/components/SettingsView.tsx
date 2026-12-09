import React, { useState } from 'react';
import { GameSettings, NarratorVoice, OnboardableModel } from '../types/phenom';
import {
  MicDiagnosticResult,
  diagnoseMicPermission,
} from '../utils/voiceEngine';

const VOICE_OPTIONS: Array<{ id: NarratorVoice; label: string; note: string }> = [
  { id: 'Charon', label: 'Charon', note: 'Deep, measured vault chronicler' },
  { id: 'Kore', label: 'Kore', note: 'Clear, calm sentinel cadence' },
  { id: 'Fenrir', label: 'Fenrir', note: 'Gravelled veteran register' },
  { id: 'Puck', label: 'Puck', note: 'Quick, sharp-witted courier' },
  { id: 'Zephyr', label: 'Zephyr', note: 'Soft, resonant relay tone' },
];

interface SettingsViewProps {
  settings: GameSettings;
  hasSavedRun: boolean;
  onUpdateSettings: (next: GameSettings) => void;
  onClearSavedRun: () => void;
  onBack?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  hasSavedRun,
  onUpdateSettings,
  onClearSavedRun,
  onBack,
}) => {
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [testingMic, setTestingMic] = useState(false);
  const [micDiag, setMicDiag] = useState<MicDiagnosticResult | null>(null);

  const handleTestMic = async () => {
    setTestingMic(true);
    const result = await diagnoseMicPermission();
    setMicDiag(result);
    setTestingMic(false);
  };

  const setModel = (model: OnboardableModel) => {
    onUpdateSettings({ ...settings, model });
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-emerald-400">
            In-Vault Calibration Console
          </div>
          <h2 className="text-2xl font-semibold text-slate-100 tracking-tight mt-0.5">
            Operator & Protocol Settings
          </h2>
          <p className="text-sm text-slate-300 mt-1 leading-relaxed">
            You kneel beside the brass calibration console. Every rule governing how the vault weaves new chambers, speaks aloud through its intercoms, and records your chronicle is tuned right here.
          </p>
        </div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Return
          </button>
        )}
      </div>

      {/* Weaver Engine Selection (Strictly On-Boardable Models) */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-100">
            01. Vault Weaver Core
          </h3>
          <p className="text-sm text-slate-400 mt-1 leading-relaxed">
            Choose which fully on-boardable synthesis core shapes unseen floors, quests, and side adventures. Changes take effect on the next floor you generate or when you begin a new descent.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setModel('gemini-3.1-flash-lite')}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              settings.model === 'gemini-3.1-flash-lite'
                ? 'border-emerald-500 bg-emerald-950/30'
                : 'border-slate-800 bg-slate-950 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-100">
                Swift Weaver (Flash-Lite)
              </span>
              <span className="text-xs font-mono text-emerald-400">
                {settings.model === 'gemini-3.1-flash-lite' ? 'ACTIVE' : 'SELECT'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              A nimble, lightweight core built for rapid floor weaving and steady throughput across long expeditions.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setModel('gemini-4-hydrogen')}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              settings.model === 'gemini-4-hydrogen'
                ? 'border-emerald-500 bg-emerald-950/30'
                : 'border-slate-800 bg-slate-950 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-100">
                Hydrogen Core (Standard)
              </span>
              <span className="text-xs font-mono text-emerald-400">
                {settings.model === 'gemini-4-hydrogen' ? 'ACTIVE' : 'SELECT'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              The standard vault architect—weaving slightly richer strategic framing while remaining fully on-boardable.
            </p>
          </button>
        </div>
      </section>

      {/* Voice Link & Acoustic Intercom */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              02. Spoken Chronicle & Microphone Link
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              When active, the vault intercom speaks every chamber description, discovery, and narrator reply aloud while listening to your voice through the microphone button below the chronicle.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                voiceNarration: !settings.voiceNarration,
              })
            }
            className={`px-4 py-2 text-xs font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.voiceNarration
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {settings.voiceNarration ? 'VOICE ON' : 'VOICE OFF'}
          </button>
        </div>

        <div className="pt-4 border-t border-slate-800 space-y-2.5">
          <div className="text-xs font-medium text-slate-200">
            Intercom Voice Source
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ ...settings, voiceEngineMode: 'gemini' })
              }
              className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                settings.voiceEngineMode === 'gemini'
                  ? 'border-emerald-500 bg-emerald-950/30'
                  : 'border-slate-800 bg-slate-950 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100">
                  Vault Intercom (Gemini Voice)
                </span>
                <span className="text-[11px] font-mono text-emerald-400">
                  {settings.voiceEngineMode === 'gemini' ? 'ACTIVE' : 'SELECT'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Rich dramatic narration with selectable voice registers; shifts smoothly to local terminal speech if quota pauses.
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ ...settings, voiceEngineMode: 'browser' })
              }
              className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                settings.voiceEngineMode === 'browser'
                  ? 'border-emerald-500 bg-emerald-950/30'
                  : 'border-slate-800 bg-slate-950 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100">
                  Terminal Synth (Local Browser)
                </span>
                <span className="text-[11px] font-mono text-emerald-400">
                  {settings.voiceEngineMode === 'browser' ? 'ACTIVE' : 'SELECT'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Speaks instantly through your device&apos;s own synthesizer with zero transmission quota limits.
              </p>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 space-y-2.5">
          <div className="text-xs font-medium text-slate-200">
            Chronicler Voice Register
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {VOICE_OPTIONS.map((v) => {
              const selected = settings.narratorVoice === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, narratorVoice: v.id })
                  }
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    selected
                      ? 'border-emerald-500 bg-emerald-950/30'
                      : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-100">
                    {v.label}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    {v.note}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-slate-100">
              Auto-Send Mic After Pause
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Stops listening automatically once you finish speaking a command, or switch off to tap the microphone manually when done.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                autoStopMic: !settings.autoStopMic,
              })
            }
            className={`px-4 py-2 text-xs font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.autoStopMic
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {settings.autoStopMic ? 'AUTO-PAUSE ON' : 'MANUAL STOP'}
          </button>
        </div>

        <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-slate-100">
              Hands-Free Listening Loop
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Once you open the microphone, automatically re-opens the channel after each spoken narrator reply so you can converse continuously.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                handsFreeVoice: !settings.handsFreeVoice,
              })
            }
            className={`px-4 py-2 text-xs font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.handsFreeVoice
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {settings.handsFreeVoice ? 'HANDS-FREE ON' : 'PUSH TO TALK'}
          </button>
        </div>

        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-slate-100">
                Microphone Seal Check
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Tests whether this viewing frame permits microphone access and prompts your browser if needed.
              </p>
            </div>
            <button
              type="button"
              disabled={testingMic}
              onClick={handleTestMic}
              className="px-4 py-2 text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {testingMic ? 'Testing...' : 'Test Microphone'}
            </button>
          </div>

          {micDiag && (
            <div
              className={`rounded-lg border p-3 text-xs space-y-2 ${
                micDiag.ok
                  ? 'border-emerald-800 bg-emerald-950/30 text-emerald-200'
                  : 'border-rose-800 bg-rose-950/40 text-rose-200'
              }`}
            >
              <p>{micDiag.message}</p>
              {micDiag.blockedByFramePolicy && (
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold text-emerald-300 hover:text-emerald-200 underline"
                >
                  Open Vault in Full Browser Tab
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Sensory & Chronicle Preferences */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 divide-y divide-slate-800">
        <div className="pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              03. Acoustic Telemetry Signals
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Mutes or restores both synthesized chamber chimes and spoken intercom narration.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ ...settings, muted: !settings.muted })
            }
            className={`px-4 py-2 text-xs font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !settings.muted
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {settings.muted ? 'MUTED' : 'ACTIVE'}
          </button>
        </div>

        <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              04. Ominous Vault Score
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Plays a low, repetitive atmospheric drone and motif through the steel chambers, softening automatically when the chronicler speaks.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                ambientMusic: !settings.ambientMusic,
              })
            }
            className={`px-4 py-2 text-xs font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.ambientMusic
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {settings.ambientMusic ? 'SCORE ON' : 'SCORE OFF'}
          </button>
        </div>

        <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              05. Narrator Equilibrium Counsel
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              When active, the chronicler whispers a brief reading of your counterparty&apos;s likely strategy before you commit inside Dilemma rooms.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                showStrategyHints: !settings.showStrategyHints,
              })
            }
            className={`px-4 py-2 text-xs font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.showStrategyHints
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {settings.showStrategyHints ? 'COUNSEL SHOWN' : 'COUNSEL HIDDEN'}
          </button>
        </div>

        <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              06. Chronicle Scroll Lock
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Automatically advances the chronicle parchment to the newest entry whenever you act.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                autoScrollChronicle: !settings.autoScrollChronicle,
              })
            }
            className={`px-4 py-2 text-xs font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.autoScrollChronicle
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {settings.autoScrollChronicle ? 'AUTO-SCROLL ON' : 'MANUAL SCROLL'}
          </button>
        </div>
      </section>

      {/* Vault Memory */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            07. Vault Memory Ledger
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            {hasSavedRun
              ? 'Your current expedition is etched into local vault memory so you can resume without losing progress.'
              : 'No active expedition is currently stored in local vault memory.'}
          </p>
        </div>

        {hasSavedRun && !confirmPurge && (
          <button
            type="button"
            onClick={() => setConfirmPurge(true)}
            className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-rose-950 border border-rose-500/40 text-rose-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear Saved Run
          </button>
        )}

        {hasSavedRun && confirmPurge && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClearSavedRun();
                setConfirmPurge(false);
              }}
              className="px-3 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Confirm Wipe
            </button>
            <button
              type="button"
              onClick={() => setConfirmPurge(false)}
              className="px-3 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
