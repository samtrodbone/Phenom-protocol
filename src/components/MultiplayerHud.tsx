import React, { useState } from 'react';
import {
  Users,
  Copy,
  Check,
  Send,
  MessageSquare,
  Shield,
  Swords,
  Heart,
  Eye,
  Radio,
} from 'lucide-react';
import { MultiplayerRoomState, MultiplayerPeer } from '../types/phenom';
import { multiplayerClient } from '../utils/multiplayerClient';

interface MultiplayerHudProps {
  roomState: MultiplayerRoomState | null;
  activePeerId: string;
  onOpenNexus: () => void;
  currentRoomId: string;
}

export function MultiplayerHud({
  roomState,
  activePeerId,
  onOpenNexus,
  currentRoomId,
}: MultiplayerHudProps) {
  const [copied, setCopied] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState('');

  if (!roomState) {
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={onOpenNexus}
          className="flex items-center gap-1.5 rounded-lg border border-amber-900/60 bg-stone-900/80 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-stone-800 transition-colors"
        >
          <Users className="h-3.5 w-3.5 text-amber-400" />
          <span>Online Communion</span>
        </button>
      </div>
    );
  }

  const copyRoomCode = () => {
    navigator.clipboard?.writeText(roomState.roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim()) return;
    multiplayerClient.sendChat(chatMessage.trim());
    setChatMessage('');
  };

  const otherPlayers = roomState.players.filter((p) => p.id !== activePeerId);
  const me = roomState.players.find((p) => p.id === activePeerId);

  return (
    <div className="relative flex flex-wrap items-center gap-2 text-xs">
      {/* Room Badge */}
      <div className="flex items-center rounded-lg border border-amber-900/50 bg-stone-900/90 pl-2 pr-1 py-0.5">
        <button
          onClick={onOpenNexus}
          className="flex items-center gap-1.5 font-mono font-bold text-amber-300 hover:text-amber-200"
          title="Open Communion Hub"
        >
          {roomState.mode === 'cooperative' ? (
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Swords className="h-3.5 w-3.5 text-rose-400" />
          )}
          <span>{roomState.roomId}</span>
        </button>
        <button
          onClick={copyRoomCode}
          className="ml-1 p-1 text-stone-400 hover:text-stone-200"
          title="Copy Room Code to Invite"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
        </button>
      </div>

      {/* Other Players Status */}
      {otherPlayers.map((peer) => {
        const isHere = peer.currentRoomId === currentRoomId;
        return (
          <div
            key={peer.id}
            className={`flex items-center gap-1.5 rounded-lg border px-2 py-0.5 transition-colors ${
              isHere
                ? 'border-emerald-600/80 bg-emerald-950/40 text-emerald-200'
                : 'border-stone-800 bg-stone-900/60 text-stone-300'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                peer.isOnline ? (isHere ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400') : 'bg-stone-500'
              }`}
            />
            <span className="font-medium">{peer.name}</span>
            <span className="text-[10px] text-stone-400">
              {isHere ? 'In Room' : peer.currentRoomId}
            </span>
            <span className="flex items-center text-[10px] text-rose-400">
              <Heart className="mr-0.5 h-2.5 w-2.5" />
              {peer.hp}
            </span>
          </div>
        );
      })}

      {/* Quick Chat Toggle */}
      <button
        onClick={() => setChatOpen(!chatOpen)}
        className="flex items-center gap-1 rounded-lg border border-stone-800 bg-stone-900/80 px-2 py-1 text-stone-300 hover:text-amber-300"
        title="Open Fellowship Chat"
      >
        <MessageSquare className="h-3 w-3" />
        <span className="hidden sm:inline">Commune</span>
      </button>

      {/* In-game Chat Popover */}
      {chatOpen && (
        <div className="absolute right-0 top-full mt-2 z-50 w-72 rounded-xl border border-stone-800 bg-stone-950 p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between border-b border-stone-800 pb-1.5 text-stone-300">
            <span className="font-serif text-xs font-semibold text-amber-200">
              Whispers of the Fellowship
            </span>
            <button
              onClick={() => setChatOpen(false)}
              className="text-stone-500 hover:text-stone-300 text-xs"
            >
              ✕
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto space-y-1 mb-2 text-[11px] text-stone-400">
            {roomState.chronicle
              .filter((c) => c.text.startsWith('['))
              .slice(-6)
              .map((c) => (
                <div key={c.id} className="leading-snug">
                  <span className="text-stone-200">{c.text}</span>
                </div>
              ))}
            {roomState.chronicle.filter((c) => c.text.startsWith('[')).length === 0 && (
              <div className="italic text-stone-600 text-center py-2">
                No whispers spoken yet.
              </div>
            )}
          </div>
          <form onSubmit={handleSendChat} className="flex gap-1.5">
            <input
              type="text"
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              placeholder="Speak to your companions..."
              className="flex-1 rounded-lg border border-stone-800 bg-stone-900 px-2 py-1 text-xs text-stone-100 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-amber-600 px-2.5 py-1 text-stone-950 hover:bg-amber-500"
            >
              <Send className="h-3 w-3" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
