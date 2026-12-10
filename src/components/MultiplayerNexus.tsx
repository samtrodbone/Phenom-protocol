import React, { useEffect, useState } from 'react';
import {
  Users,
  Shield,
  Swords,
  Crown,
  Sparkles,
  ArrowRight,
  Radio,
  CheckCircle2,
  RefreshCw,
  Compass,
  Heart,
  Eye,
  KeyRound,
} from 'lucide-react';
import {
  MultiplayerMode,
  PlayerClass,
  MultiplayerPeer,
  MultiplayerRoomState,
} from '../types/phenom';
import { multiplayerClient } from '../utils/multiplayerClient';
import { getApiEndpoint } from '../utils/apiConfig';

interface MultiplayerNexusProps {
  isOpen: boolean;
  onClose: () => void;
  onStartSession: (roomId: string, mode: MultiplayerMode, archetype: PlayerClass) => void;
  currentRoomState: MultiplayerRoomState | null;
  activePeerId: string;
}

interface RoomSummary {
  roomId: string;
  mode: MultiplayerMode;
  level: number;
  playerCount: number;
  maxPlayers: number;
  hostName: string;
  ariaCoherence: number;
  ariaStage: string;
}

const ARCHETYPES: Array<{
  id: PlayerClass;
  title: string;
  role: string;
  quote: string;
  lore: string;
  hp: number;
  resolve: number;
  leverage: number;
}> = [
  {
    id: 'want',
    title: 'Want (The Echo That Lacks)',
    role: 'Seeker of Crumbs & Remnants',
    quote: '"To be Want is to lack; yet in the hollow of hunger, mercy finds its bed."',
    lore: 'Smallest among Bellalial’s brood. Senses unexpressed longings, slips through barricades, and gathers forgotten crusts of bread with unmatched agility.',
    hp: 48,
    resolve: 24,
    leverage: 7,
  },
  {
    id: 'bellalial',
    title: 'Bellalial (The Thorn in the Root)',
    role: 'Lord of the Uncounted Blades',
    quote: '"The Wound beneath the Throne, whose iron rage sprouted into green vines."',
    lore: 'Former demon lord commanding thousands of desire-forged blades. Bowed his great shoulders to drink lukewarm tea from a cracked bowl; shields the fellowship with iron thorns.',
    hp: 64,
    resolve: 14,
    leverage: 10,
  },
  {
    id: 'seraph',
    title: 'The Seraph of Witness',
    role: 'Wheel of Thundering Fire',
    quote: '"Sent with blinding light to consume the Man; stayed because for the first time, it was beheld without fear."',
    lore: 'Interlocking wheels of eyes and holy embers. Pierces deceptions, detects hidden pain beneath hostility, and melts celestial decrees into understanding.',
    hp: 52,
    resolve: 22,
    leverage: 8,
  },
  {
    id: 'djinn',
    title: 'The Djinn of Ancient Pacts',
    role: 'Bearer of the Living Water',
    quote: '"Unknotted the bronze seals of fire after tasting mountain spring water from an earthen cup."',
    lore: 'Ancient spirit of desert and storm. Weaves binding truces, offers refreshing mint infusions to exhausted travelers, and restores flagging resolve.',
    hp: 54,
    resolve: 20,
    leverage: 9,
  },
];

export function MultiplayerNexus({
  isOpen,
  onClose,
  onStartSession,
  currentRoomState,
  activePeerId,
}: MultiplayerNexusProps) {
  const [activeTab, setActiveTab] = useState<'create' | 'join' | 'lobby'>('create');
  const [selectedMode, setSelectedMode] = useState<MultiplayerMode>('cooperative');
  const [selectedArchetype, setSelectedArchetype] = useState<PlayerClass>('want');
  const [seekerName, setSeekerName] = useState('Want');
  const [customRoomId, setCustomRoomId] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [fetchingRooms, setFetchingRooms] = useState(false);
  const [faction, setFaction] = useState<'recognition' | 'inquest'>('recognition');

  useEffect(() => {
    if (isOpen) {
      refreshRooms();
    }
  }, [isOpen]);

  useEffect(() => {
    if (currentRoomState && currentRoomState.players.length > 0) {
      setActiveTab('lobby');
    }
  }, [currentRoomState]);

  const refreshRooms = async () => {
    setFetchingRooms(true);
    try {
      const res = await fetch(getApiEndpoint('/api/multiplayer/rooms'));
      const data = await res.json();
      if (Array.isArray(data.rooms)) {
        setPublicRooms(data.rooms);
      }
    } catch {
      // Ignore network hiccup
    } finally {
      setFetchingRooms(false);
    }
  };

  const handleCreate = () => {
    const code = (customRoomId.trim() || `WANT-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase();
    const archetype = ARCHETYPES.find((a) => a.id === selectedArchetype) || ARCHETYPES[0];
    const peer: Partial<MultiplayerPeer> = {
      name: seekerName.trim() || archetype.title.split(' ')[0],
      playerClass: selectedArchetype,
      role: 'host',
      faction: selectedMode === 'adversarial' ? faction : 'recognition',
      hp: archetype.hp,
      maxHp: archetype.hp,
      resolve: archetype.resolve,
      leverage: archetype.leverage,
      currentRoomId: 'L1-0-2',
      inventory: [],
      ready: true,
      score: 0,
    };
    multiplayerClient.connect(code, peer, selectedMode);
    setActiveTab('lobby');
  };

  const handleJoin = (codeToJoin?: string) => {
    const targetCode = (codeToJoin || joinCodeInput).trim().toUpperCase();
    if (!targetCode) return;
    const archetype = ARCHETYPES.find((a) => a.id === selectedArchetype) || ARCHETYPES[0];
    const peer: Partial<MultiplayerPeer> = {
      name: seekerName.trim() || archetype.title.split(' ')[0],
      playerClass: selectedArchetype,
      role: 'client',
      faction: selectedMode === 'adversarial' ? faction : 'recognition',
      hp: archetype.hp,
      maxHp: archetype.hp,
      resolve: archetype.resolve,
      leverage: archetype.leverage,
      currentRoomId: 'L1-0-2',
      inventory: [],
      ready: true,
      score: 0,
    };
    multiplayerClient.connect(targetCode, peer, selectedMode);
    setActiveTab('lobby');
  };

  const handleLaunchGame = () => {
    if (currentRoomState) {
      onStartSession(currentRoomState.roomId, currentRoomState.mode, selectedArchetype);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl border border-amber-900/40 bg-stone-950 text-stone-200 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-950/60 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-950/60 text-amber-300 ring-1 ring-amber-700/50">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-serif tracking-wide text-amber-100">
                The Online Communion of Want
              </h2>
              <p className="text-xs text-stone-400">
                Enter the shared testimony across the cracked earth (Cooperative & Adversarial)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-stone-400 hover:bg-stone-900 hover:text-stone-200"
          >
            ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-stone-800/80 bg-stone-900/50 px-6 pt-2">
          <button
            onClick={() => setActiveTab('create')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === 'create'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Create Chamber
          </button>
          <button
            onClick={() => {
              setActiveTab('join');
              refreshRooms();
            }}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === 'join'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Radio className="h-4 w-4" />
            Find & Join
          </button>
          {currentRoomState && (
            <button
              onClick={() => setActiveTab('lobby')}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'lobby'
                  ? 'border-amber-400 text-amber-300'
                  : 'border-transparent text-stone-400 hover:text-stone-200'
              }`}
            >
              <Crown className="h-4 w-4" />
              Active Chamber ({currentRoomState.roomId})
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'create' && (
            <div className="space-y-6">
              {/* Mode Selection */}
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-amber-300/90">
                  Select Communion Mode
                </label>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSelectedMode('cooperative')}
                    className={`flex flex-col rounded-xl border p-4 text-left transition-all ${
                      selectedMode === 'cooperative'
                        ? 'border-emerald-600/80 bg-emerald-950/25 ring-1 ring-emerald-500/50'
                        : 'border-stone-800 bg-stone-900/40 hover:border-stone-700'
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-2 font-serif text-base font-medium text-emerald-200">
                        <Shield className="h-4 w-4 text-emerald-400" />
                        Cooperative Communion
                      </span>
                      {selectedMode === 'cooperative' && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-stone-400">
                      Walk the three realms together (2–4 seekers). Share bread, combine recognition
                      in trials, pool resolve, and escort the Man to the Freestanding Door.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedMode('adversarial')}
                    className={`flex flex-col rounded-xl border p-4 text-left transition-all ${
                      selectedMode === 'adversarial'
                        ? 'border-rose-600/80 bg-rose-950/25 ring-1 ring-rose-500/50'
                        : 'border-stone-800 bg-stone-900/40 hover:border-stone-700'
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-2 font-serif text-base font-medium text-rose-200">
                        <Swords className="h-4 w-4 text-rose-400" />
                        Adversarial Confrontation
                      </span>
                      {selectedMode === 'adversarial' && (
                        <CheckCircle2 className="h-4 w-4 text-rose-400" />
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-stone-400">
                      1v1 Duel of Ideology: The Emissary of Recognition vs. The Archon of the High Inquest.
                      Meet at strategic crossroads in game-theory duels (Recognize, Strike, Deceive, Endure).
                    </p>
                  </button>
                </div>
              </div>

              {/* Archetype Picker */}
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-amber-300/90">
                  Choose Your Archetype from The Testament of Want
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ARCHETYPES.map((arch) => (
                    <div
                      key={arch.id}
                      onClick={() => {
                        setSelectedArchetype(arch.id);
                        if (!seekerName || ARCHETYPES.some((a) => a.title.startsWith(seekerName))) {
                          setSeekerName(arch.title.split(' ')[0]);
                        }
                      }}
                      className={`cursor-pointer rounded-xl border p-4 transition-all ${
                        selectedArchetype === arch.id
                          ? 'border-amber-500/80 bg-amber-950/25 ring-1 ring-amber-500/40'
                          : 'border-stone-800 bg-stone-900/30 hover:border-stone-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="font-serif text-sm font-semibold text-amber-100">
                          {arch.title}
                        </h4>
                        <span className="text-[10px] text-amber-400/80">{arch.role}</span>
                      </div>
                      <p className="mt-1 text-xs italic text-stone-400">{arch.quote}</p>
                      <p className="mt-2 text-xs leading-relaxed text-stone-400 line-clamp-2">
                        {arch.lore}
                      </p>
                      <div className="mt-3 flex gap-3 text-[11px] text-stone-300">
                        <span className="flex items-center gap-1">
                          <Heart className="h-3 w-3 text-rose-400" /> HP {arch.hp}
                        </span>
                        <span className="flex items-center gap-1">
                          <Eye className="h-3 w-3 text-cyan-400" /> Resolve {arch.resolve}
                        </span>
                        <span className="flex items-center gap-1">
                          <Compass className="h-3 w-3 text-amber-400" /> Leverage {arch.leverage}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Name & Custom Room Code */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-stone-400">Your Seeker Name</label>
                  <input
                    type="text"
                    value={seekerName}
                    onChange={(e) => setSeekerName(e.target.value)}
                    placeholder="Want"
                    className="w-full rounded-lg border border-stone-800 bg-stone-900 px-3.5 py-2 text-sm text-stone-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-stone-400">Custom Chamber Code (Optional)</label>
                  <input
                    type="text"
                    value={customRoomId}
                    onChange={(e) => setCustomRoomId(e.target.value)}
                    placeholder="e.g. WANT-8821"
                    className="w-full rounded-lg border border-stone-800 bg-stone-900 px-3.5 py-2 text-sm text-stone-100 uppercase focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              {selectedMode === 'adversarial' && (
                <div>
                  <label className="mb-1 block text-xs text-rose-300">Your Faction Allegiance</label>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setFaction('recognition')}
                      className={`flex-1 rounded-lg border py-2 text-xs font-medium ${
                        faction === 'recognition'
                          ? 'border-emerald-600 bg-emerald-950/40 text-emerald-300'
                          : 'border-stone-800 bg-stone-900 text-stone-400'
                      }`}
                    >
                      Emissary of Recognition (Defend the Man)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFaction('inquest')}
                      className={`flex-1 rounded-lg border py-2 text-xs font-medium ${
                        faction === 'inquest'
                          ? 'border-rose-600 bg-rose-950/40 text-rose-300'
                          : 'border-stone-800 bg-stone-900 text-stone-400'
                      }`}
                    >
                      Archon of the High Inquest (Enforce Judgment)
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleCreate}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-700 via-amber-600 to-amber-700 py-3 text-sm font-medium text-stone-950 shadow-lg shadow-amber-950/50 hover:brightness-110"
              >
                Open Sacred Chamber & Enter
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {activeTab === 'join' && (
            <div className="space-y-6">
              {/* Direct Code Join */}
              <div className="rounded-xl border border-stone-800 bg-stone-900/40 p-4">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-amber-300/90">
                  Join via Chamber Code
                </label>
                <div className="flex gap-3">
                  <div className="relative flex-1">
                    <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-stone-500" />
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value)}
                      placeholder="ENTER CODE (e.g. WANT-4912)"
                      className="w-full rounded-lg border border-stone-800 bg-stone-900 py-2 pl-9 pr-3 text-sm text-stone-100 uppercase focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJoin()}
                    disabled={!joinCodeInput.trim()}
                    className="rounded-lg bg-amber-600 px-5 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500 disabled:opacity-50"
                  >
                    Enter Chamber
                  </button>
                </div>
              </div>

              {/* Public Chambers List */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                    Active Communes on the Mountain
                  </span>
                  <button
                    onClick={refreshRooms}
                    className="flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300"
                  >
                    <RefreshCw className={`h-3 w-3 ${fetchingRooms ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>

                {publicRooms.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-800 p-8 text-center text-xs text-stone-500">
                    No active chambers found right now. Create a new chamber to summon your companions!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {publicRooms.map((r) => (
                      <div
                        key={r.roomId}
                        className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-900/60 p-3.5 transition-colors hover:border-amber-800/60"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-amber-300">
                              {r.roomId}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                                r.mode === 'cooperative'
                                  ? 'bg-emerald-950 text-emerald-300'
                                  : 'bg-rose-950 text-rose-300'
                              }`}
                            >
                              {r.mode}
                            </span>
                            <span className="text-xs text-stone-400">
                              Host: <span className="text-stone-300">{r.hostName}</span>
                            </span>
                          </div>
                          <p className="text-xs text-stone-400">
                            Floor {r.level} • ARIA: {r.ariaStage} ({r.ariaCoherence}%)
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-stone-400">
                            {r.playerCount}/{r.maxPlayers} Seekers
                          </span>
                          <button
                            onClick={() => handleJoin(r.roomId)}
                            className="rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-stone-700"
                          >
                            Join
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'lobby' && currentRoomState && (
            <div className="space-y-6">
              {/* Room Banner */}
              <div className="flex items-center justify-between rounded-xl border border-amber-900/40 bg-amber-950/20 p-4">
                <div>
                  <span className="text-xs text-stone-400">Current Chamber</span>
                  <h3 className="font-mono text-xl font-bold tracking-wider text-amber-200">
                    {currentRoomState.roomId}
                  </h3>
                  <span
                    className={`inline-block rounded px-2 py-0.5 text-[10px] uppercase ${
                      currentRoomState.mode === 'cooperative'
                        ? 'bg-emerald-950 text-emerald-300'
                        : 'bg-rose-950 text-rose-300'
                    }`}
                  >
                    {currentRoomState.mode} Mode
                  </span>
                </div>
                <div className="text-right">
                  <div className="text-xs text-stone-400">ARIA Resonance</div>
                  <div className="font-serif text-sm font-semibold text-amber-300">
                    {currentRoomState.ariaResonance.awakeningStage} (
                    {currentRoomState.ariaResonance.coherence}%)
                  </div>
                </div>
              </div>

              {/* Connected Players */}
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-300/90">
                  Assembled Seekers ({currentRoomState.players.length})
                </h4>
                <div className="space-y-2">
                  {currentRoomState.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-900/50 p-3"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${
                            p.id === activePeerId
                              ? 'bg-amber-600 text-stone-950'
                              : 'bg-stone-800 text-stone-300'
                          }`}
                        >
                          {p.name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-stone-200">
                              {p.name}
                            </span>
                            {p.id === activePeerId && (
                              <span className="text-[10px] text-amber-400">(You)</span>
                            )}
                            {p.role === 'host' && (
                              <span className="rounded bg-amber-950 px-1.5 py-0.2 text-[10px] text-amber-300">
                                Host
                              </span>
                            )}
                            <span className="text-[10px] text-stone-400">
                              {p.playerClass.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-xs text-stone-400">
                            Location: {p.currentRoomId} • Score: {p.score} pts
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-stone-400">
                        <span className="flex items-center gap-1">
                          <Heart className="h-3 w-3 text-rose-400" /> {p.hp}/{p.maxHp}
                        </span>
                        <span className="flex items-center gap-1">
                          <Eye className="h-3 w-3 text-cyan-400" /> {p.resolve}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Ready / Start Button */}
              <button
                type="button"
                onClick={handleLaunchGame}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 py-3 text-sm font-semibold text-stone-950 hover:brightness-110"
              >
                Enter The World of Want Together
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
