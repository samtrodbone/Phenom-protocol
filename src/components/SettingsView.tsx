import React, { useEffect, useState } from 'react';
import { GameSettings, NarratorVoice, OnboardableModel } from '../types/phenom';
import {
  MicDiagnosticResult,
  diagnoseMicPermission,
  voiceEngine,
} from '../utils/voiceEngine';
import { soundFx } from '../utils/soundFx';

const VOICE_OPTIONS: Array<{ id: NarratorVoice; label: string; note: string }> = [
  { id: 'Charon', label: 'Charon', note: 'Deep, measured chronicler' },
  { id: 'Kore', label: 'Kore', note: 'Clear, calm witness cadence' },
  { id: 'Fenrir', label: 'Fenrir', note: 'Gravelled veteran register' },
  { id: 'Puck', label: 'Puck', note: 'Quick, keen companion tone' },
  { id: 'Zephyr', label: 'Zephyr', note: 'Soft, resonant dawn register' },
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
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);

  useEffect(() => {
    return voiceEngine.subscribeStatus(setVoiceStatus);
  }, []);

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
            Zero-API Local Architecture
          </div>
          <h2 className="text-2xl font-semibold text-slate-100 tracking-tight mt-0.5">
            Onboard Cognition &amp; Chronicle Settings
          </h2>
          <p className="text-sm text-slate-300 mt-1 leading-relaxed">
            Every map, Bicameral Encounter, spoken reply, and emergent reflection in ARIA runs through your small onboard cognition and language model directly on this device—no external APIs or quotas.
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

      {/* Onboard Small Cognition & Language Engine */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-100">
            01. Onboard Small Language &amp; Cognition Model
          </h3>
          <p className="text-sm text-slate-400 mt-1 leading-relaxed">
            Choose the onboard model profile driving Alpha’s game-theory evaluation, Beta’s Hero’s Journey prose, and local trigram semantic intent decoding.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setModel('lazarus-bicameral-slm')}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              settings.model === 'lazarus-bicameral-slm'
                ? 'border-emerald-500 bg-emerald-950/30'
                : 'border-slate-800 bg-slate-950 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-100">
                Lazarus Bicameral SLM (Rich)
              </span>
              <span className="text-xs font-mono text-emerald-400">
                {settings.model === 'lazarus-bicameral-slm' ? 'ACTIVE' : 'SELECT'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Full onboard Markov narrative synthesis trained continuously on Alpha’s Shadow Log and Beta’s Dream Journal with zero network calls.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setModel('lazarus-micro-slm')}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              settings.model === 'lazarus-micro-slm'
                ? 'border-emerald-500 bg-emerald-950/30'
                : 'border-slate-800 bg-slate-950 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-100">
                Lazarus Micro SLM (Brisk)
              </span>
              <span className="text-xs font-mono text-emerald-400">
                {settings.model === 'lazarus-micro-slm' ? 'ACTIVE' : 'SELECT'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Compact, ultra-fast onboard intent &amp; story weaving tuned for tight tactical turns and minimal narration length.
            </p>
          </button>
        </div>
      </section>

      {/* Onboard Voice & Microphone */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              02. Onboard Spoken Voice &amp; Local Microphone
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Speaks aloud via your device’s built-in speech synthesizer and listens through your browser’s local speech recognizer with zero cloud transmission.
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
            Chronicler Cadence Register (Onboard Synth)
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
              Stops listening automatically once you finish speaking a phrase, or switch to manual toggle.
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
              Automatically re-opens local speech recognition after each spoken reply.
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
                Microphone Check
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Verifies whether your browser grants local microphone access inside this tab.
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
            </div>
          )}
        </div>
      </section>

      {/* Sensory & Chronicle Preferences */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 divide-y divide-slate-800">
        <div className="pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              03. Audio Output
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Mutes or restores chimes, ambient score, and spoken narration.
            </p>
            {voiceStatus && (
              <p className="text-xs font-mono text-emerald-400 mt-1">
                {voiceStatus}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (settings.muted) {
                  onUpdateSettings({
                    ...settings,
                    muted: false,
                    voiceNarration: true,
                    ambientMusic: true,
                  });
                }
                voiceEngine.prime();
                soundFx.setMuted(false);
                soundFx.playUnlock();
                if (settings.ambientMusic) {
                  soundFx.setMusicEnabled(true);
                  soundFx.startAmbientMusic();
                }
                voiceEngine.enqueueSpeech(
                  'The Testament of Want awaits. Can you hear the chronicler?',
                  settings.narratorVoice,
                  true,
                  settings.voiceEngineMode
                );
              }}
              className="px-3 py-2 text-xs font-mono font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Test Voice &amp; Sound
            </button>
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
        </div>

        <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              04. Atmospheric Score
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Plays a low, ominous repetitive motif synthesized locally, softening when the narrator speaks.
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
              05. Alpha Equilibrium Counsel
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Displays Alpha’s game-theory reading inside Bicameral Encounters before you commit.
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
              06. Chronicle Auto-Scroll
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Automatically keeps the newest chronicle entry in view.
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

      {/* Local Memory */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            07. Local Chronicle Memory
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            {hasSavedRun
              ? 'Your current expedition and ARIA’s emergent memories are saved in browser storage.'
              : 'No active expedition is currently stored.'}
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
