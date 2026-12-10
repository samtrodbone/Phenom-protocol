import {
  MultiplayerPeer,
  MultiplayerRoomState,
  MultiplayerMode,
  AdversarialMove,
} from '../types/phenom';
import { getApiEndpoint } from './apiConfig';

type RoomListener = (room: MultiplayerRoomState, yourPeerId: string) => void;
type StatusListener = (connected: boolean, error?: string) => void;

class MultiplayerClient {
  private socket: WebSocket | null = null;
  private currentRoomId: string = '';
  private currentPeer: Partial<MultiplayerPeer> | null = null;
  private currentMode: MultiplayerMode = 'cooperative';
  private roomListeners = new Set<RoomListener>();
  private statusListeners = new Set<StatusListener>();
  private myPeerId: string = '';
  private cachedRoom: MultiplayerRoomState | null = null;
  private reconnectTimer: any = null;
  private pingInterval: any = null;

  constructor() {
    this.myPeerId = `peer-${Math.floor(100000 + Math.random() * 900000)}`;
  }

  public getPeerId(): string {
    return this.myPeerId;
  }

  public getCachedRoom(): MultiplayerRoomState | null {
    return this.cachedRoom;
  }

  public subscribeRoom(listener: RoomListener): () => void {
    this.roomListeners.add(listener);
    if (this.cachedRoom) {
      listener(this.cachedRoom, this.myPeerId);
    }
    return () => this.roomListeners.delete(listener);
  }

  public subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.isConnected());
    return () => this.statusListeners.delete(listener);
  }

  public isConnected(): boolean {
    return Boolean(this.socket && this.socket.readyState === WebSocket.OPEN);
  }

  public connect(
    roomId: string,
    player: Partial<MultiplayerPeer>,
    mode: MultiplayerMode = 'cooperative'
  ) {
    this.currentRoomId = roomId.trim().toUpperCase();
    this.currentPeer = { ...player, id: this.myPeerId };
    this.currentMode = mode;

    if (this.socket) {
      try {
        this.socket.close();
      } catch {
        // Safe close
      }
      this.socket = null;
    }

    clearInterval(this.pingInterval);
    clearTimeout(this.reconnectTimer);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    // Resolve host: in dev/prod with Cloud Run, uses current host
    const wsUrl = `${protocol}//${window.location.host}/ws/multiplayer`;

    try {
      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        this.notifyStatus(true);
        // Send join message
        this.send({
          type: 'join_room',
          roomId: this.currentRoomId,
          mode: this.currentMode,
          player: this.currentPeer,
        });

        this.pingInterval = setInterval(() => {
          if (this.isConnected()) {
            this.send({ type: 'ping' });
          }
        }, 15000);
      };

      this.socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'room_sync' && data.room) {
            this.cachedRoom = data.room;
            if (data.yourPeerId) {
              this.myPeerId = data.yourPeerId;
            }
            this.notifyRoom(data.room);
          }
        } catch {
          // Ignore malformed packet
        }
      };

      this.socket.onerror = () => {
        this.notifyStatus(false, 'WebSocket connection error');
      };

      this.socket.onclose = () => {
        this.notifyStatus(false);
        // Attempt auto-reconnect after 3 seconds if active
        if (this.currentRoomId) {
          this.reconnectTimer = setTimeout(() => {
            if (this.currentRoomId && this.currentPeer) {
              this.connect(this.currentRoomId, this.currentPeer, this.currentMode);
            }
          }, 3000);
        }
      };
    } catch (err: any) {
      this.notifyStatus(false, err?.message || 'Failed to establish connection');
    }
  }

  public disconnect() {
    this.currentRoomId = '';
    this.currentPeer = null;
    clearTimeout(this.reconnectTimer);
    clearInterval(this.pingInterval);
    if (this.socket) {
      try {
        this.socket.close();
      } catch {
        // Safe close
      }
      this.socket = null;
    }
    this.cachedRoom = null;
    this.notifyStatus(false);
  }

  public send(payload: Record<string, unknown>) {
    if (this.isConnected() && this.socket) {
      this.socket.send(JSON.stringify(payload));
    }
  }

  public sendAction(type: string, payload?: Record<string, unknown>) {
    if (this.isConnected()) {
      this.send({
        type: 'action',
        action: { type, payload },
      });
    } else if (this.currentRoomId) {
      // Fallback via HTTP REST
      fetch(getApiEndpoint('/api/multiplayer/action'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: this.currentRoomId,
          playerId: this.myPeerId,
          action: { type, payload },
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.ok && data.room) {
            this.cachedRoom = data.room;
            this.notifyRoom(data.room);
          }
        })
        .catch(() => {});
    }
  }

  public sendMove(targetRoomId: string, direction: string) {
    this.sendAction('move', { targetRoomId, direction });
  }

  public sendTakeItem(roomCode: string, item: string) {
    this.sendAction('take_item', { roomCode, item });
  }

  public sendCompleteQuest(questId: string, unlocksAdventureId?: string) {
    this.sendAction('complete_quest', { questId, unlocksAdventureId });
  }

  public sendCompleteAdventure(adventureId: string, relic: string) {
    this.sendAction('complete_adventure', { adventureId, relic });
  }

  public sendDilemmaVote(dilemmaId: string, choice: 'cooperate' | 'defect') {
    this.sendAction('dilemma_vote', { dilemmaId, choice });
  }

  public sendAdversarialMove(move: AdversarialMove) {
    this.sendAction('adversarial_move', { move });
  }

  public sendBossAction(combatAction: string) {
    this.sendAction('combat_boss', { combatAction });
  }

  public sendBossDefeated() {
    this.sendAction('boss_defeated');
  }

  public sendResolveEncounter(
    encounterId: string,
    choiceLabel: string,
    approach: string,
    relic?: string,
    coherenceDelta?: number
  ) {
    this.sendAction('resolve_encounter', {
      encounterId,
      choiceLabel,
      approach,
      relic,
      coherenceDelta,
    });
  }

  public sendSyncCampaign(campaign: any, level: number, floorMap?: any) {
    this.sendAction('sync_campaign', { campaign, level, floorMap });
  }

  public sendChat(text: string) {
    this.sendAction('chat', { text });
  }

  private notifyRoom(room: MultiplayerRoomState) {
    this.roomListeners.forEach((fn) => {
      try {
        fn(room, this.myPeerId);
      } catch {
        // Safe dispatch
      }
    });
  }

  private notifyStatus(connected: boolean, error?: string) {
    this.statusListeners.forEach((fn) => {
      try {
        fn(connected, error);
      } catch {
        // Safe dispatch
      }
    });
  }
}

export const multiplayerClient = new MultiplayerClient();
