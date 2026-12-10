import { WebSocketServer, WebSocket } from 'ws';
import express, { Request, Response } from 'express';
import {
  MultiplayerPeer,
  MultiplayerRoomState,
  MultiplayerMode,
  AdversarialMove,
  AdversarialStandoff,
  ChronicleEntry,
  HardMapFloor,
} from '../types/phenom';
import { HARD_MAPS, getRoomById } from '../data/hardMaps';
import {
  createInitialLazarusMind,
  runBicameralCycle,
  BicameralCycleInput,
} from '../utils/lazarusMind';

const rooms = new Map<string, MultiplayerRoomState>();
const socketToPlayer = new Map<WebSocket, { roomId: string; playerId: string }>();
const playerToSocket = new Map<string, WebSocket>();

function processRoomBicameralAction(
  room: MultiplayerRoomState,
  roomIdStr: string,
  eventType: BicameralCycleInput['eventType'],
  inputText: string,
  opts?: {
    complianceDelta?: number;
    cooperationIncrement?: number;
    defectionIncrement?: number;
    coherenceBonus?: number;
  }
) {
  const floorMap = room.floorMap || HARD_MAPS[room.level || 1];
  const targetRoom =
    getRoomById(floorMap, roomIdStr) ||
    getRoomById(floorMap, floorMap.startRoomId) ||
    floorMap.rooms[0];
  const complianceScore = room.lazarusMind?.alpha.equilibriumBalance ?? 0;

  const result = runBicameralCycle(room.lazarusMind, room.ariaResonance, {
    inputText,
    eventType,
    room: targetRoom,
    level: room.level || 1,
    floorMap,
    campaign: room.campaign,
    complianceScore,
    complianceDelta: opts?.complianceDelta,
    cooperationIncrement: opts?.cooperationIncrement,
    defectionIncrement: opts?.defectionIncrement,
    coherenceBonus: opts?.coherenceBonus,
  });

  room.lazarusMind = result.mind;
  room.ariaResonance = result.aria;
}

export function createInitialRoom(
  roomId: string,
  mode: MultiplayerMode = 'cooperative',
  level: 1 | 2 | 3 = 1
): MultiplayerRoomState {
  const floorMap = HARD_MAPS[level];
  const initialMind = createInitialLazarusMind(level, floorMap, null, 0);
  return {
    roomId,
    mode,
    level,
    floorMap,
    campaign: null,
    players: [],
    completedQuestIds: [],
    unlockedAdventureIds: [],
    completedAdventureIds: [],
    resolvedDilemmaIds: [],
    resolvedEncounterIds: [],
    takenRoomItems: {},
    bossDefeated: false,
    activeCombat: null,
    standoff: null,
    dilemmaVotes: {},
    chronicle: [
      {
        id: `init-${Date.now()}`,
        turn: 1,
        kind: 'system',
        text: `The chronicle of Want opens for Chamber ${roomId} (${mode.toUpperCase()} MODE).`,
      },
    ],
    ariaResonance: {
      awakeningStage: 'Dormant Echo',
      coherence: 15,
      echoCount: 1,
      recentEpiphany:
        'Want gazes at the two travelers upon the salt earth, wondering if lack can turn to fellowship.',
      unbrokenMemory: ['The first bread was divided upon salt earth.'],
      mood: initialMind.beta.mood,
      auraColor: initialMind.beta.dreamJournal[0]?.colorAura,
      heroStage: initialMind.beta.currentHeroStage,
      dominantStrategy: initialMind.alpha.dominantStrategy,
      arbiterCounsel: initialMind.arbiter.lastFact,
    },
    lazarusMind: initialMind,
  };
}

export function getOrCreateRoom(
  roomId: string,
  mode: MultiplayerMode = 'cooperative',
  level: 1 | 2 | 3 = 1
): MultiplayerRoomState {
  const cleanId = roomId.trim().toUpperCase();
  let room = rooms.get(cleanId);
  if (!room) {
    room = createInitialRoom(cleanId, mode, level);
    rooms.set(cleanId, room);
  }
  return room;
}

export function broadcastToRoom(
  roomId: string,
  message: Record<string, unknown>,
  excludeSocket?: WebSocket
) {
  const room = rooms.get(roomId);
  if (!room) return;
  const payload = JSON.stringify(message);
  for (const p of room.players) {
    const ws = playerToSocket.get(p.id);
    if (ws && ws.readyState === WebSocket.OPEN && ws !== excludeSocket) {
      try {
        ws.send(payload);
      } catch {
        // Socket send failure handled gracefully
      }
    }
  }
}

function resolveAdversarialClash(
  p1: MultiplayerPeer,
  p2: MultiplayerPeer,
  move1: AdversarialMove,
  move2: AdversarialMove
): { outcome: string; p1Delta: number; p2Delta: number } {
  // recognize beats endure (compassion pierces defense)
  // strike beats recognize (violence exploits openness)
  // deceive beats strike (guile counters aggression)
  // endure beats deceive (patience dispels trickery)
  if (move1 === move2) {
    return {
      outcome: `Both seekers held the stance of ${move1.toUpperCase()}. Tension hums like a plucked harp; neither yielded nor fell.`,
      p1Delta: 1,
      p2Delta: 1,
    };
  }

  if (move1 === 'recognize' && move2 === 'endure') {
    return {
      outcome: `${p1.name} spoke words of true recognition. ${p2.name}’s iron guard softened beneath genuine compassion.`,
      p1Delta: 3,
      p2Delta: 1,
    };
  }
  if (move1 === 'endure' && move2 === 'recognize') {
    return {
      outcome: `${p2.name} spoke words of true recognition, piercing ${p1.name}’s defensive posture with tender grace.`,
      p1Delta: 1,
      p2Delta: 3,
    };
  }

  if (move1 === 'strike' && move2 === 'recognize') {
    return {
      outcome: `${p1.name} struck with blade-iron while ${p2.name} extended an open hand. Blood touched the salt earth.`,
      p1Delta: 4,
      p2Delta: -1,
    };
  }
  if (move1 === 'recognize' && move2 === 'strike') {
    return {
      outcome: `${p2.name} struck while ${p1.name} offered recognition. An agonizing wound stains the testimony.`,
      p1Delta: -1,
      p2Delta: 4,
    };
  }

  if (move1 === 'deceive' && move2 === 'strike') {
    return {
      outcome: `${p1.name} cast a shadow-phantom; ${p2.name}’s heavy blow severed empty air and left them exposed.`,
      p1Delta: 3,
      p2Delta: 0,
    };
  }
  if (move1 === 'strike' && move2 === 'deceive') {
    return {
      outcome: `${p2.name} feinted into the mist; ${p1.name}’s furious strike landed upon barren stone.`,
      p1Delta: 0,
      p2Delta: 3,
    };
  }

  if (move1 === 'endure' && move2 === 'deceive') {
    return {
      outcome: `${p1.name} stood immovable as ancient granite. ${p2.name}’s illusions dissipated into harmless fog.`,
      p1Delta: 3,
      p2Delta: 0,
    };
  }
  if (move1 === 'deceive' && move2 === 'endure') {
    return {
      outcome: `${p2.name} held their ground in patient stillness. ${p1.name}’s cunning trickery found no purchase.`,
      p1Delta: 0,
      p2Delta: 3,
    };
  }

  return {
    outcome: `The clash between ${move1} and ${move2} sent sparks across the stone.`,
    p1Delta: 1,
    p2Delta: 1,
  };
}

export function handleMultiplayerAction(
  roomId: string,
  playerId: string,
  action: {
    type: string;
    payload?: Record<string, unknown>;
  }
): { ok: boolean; room: MultiplayerRoomState; error?: string } {
  const room = rooms.get(roomId);
  if (!room) {
    return { ok: false, room: createInitialRoom(roomId), error: 'Chamber not found.' };
  }

  const peer = room.players.find((p) => p.id === playerId);
  const now = Date.now();

  switch (action.type) {
    case 'sync_campaign': {
      if (action.payload?.campaign) {
        room.campaign = action.payload.campaign as any;
        if (action.payload.level) {
          room.level = action.payload.level as 1 | 2 | 3;
        }
        if (action.payload.floorMap) {
          room.floorMap = action.payload.floorMap as HardMapFloor;
        } else {
          room.floorMap = HARD_MAPS[room.level || 1];
        }
        room.completedQuestIds = [];
        room.unlockedAdventureIds = [];
        room.completedAdventureIds = [];
        room.resolvedDilemmaIds = [];
        room.resolvedEncounterIds = [];
        room.bossDefeated = false;
        room.chronicle.push({
          id: `sync-${now}`,
          turn: room.chronicle.length + 1,
          kind: 'system',
          text: `The dynamic Sphere ${room.level} chronicle was woven by ${peer ? peer.name : 'the host'}.`,
        });
        const floorMap = room.floorMap || HARD_MAPS[room.level || 1];
        room.lazarusMind = createInitialLazarusMind(room.level || 1, floorMap, room.campaign, 0);
        processRoomBicameralAction(
          room,
          floorMap.startRoomId,
          'floor_shift',
          'The shared bicameral sphere is plotted onto the living map.',
          { coherenceBonus: 5 }
        );
      }
      break;
    }

    case 'resolve_encounter': {
      const encounterId = String(action.payload?.encounterId || '');
      const choiceLabel = String(action.payload?.choiceLabel || 'Chosen Path');
      const approach = String(action.payload?.approach || 'cooperative');
      const relic = String(action.payload?.relic || '');
      const coherenceDelta = Number(action.payload?.coherenceDelta ?? 6);
      if (encounterId) {
        if (!room.resolvedEncounterIds) room.resolvedEncounterIds = [];
        if (!room.resolvedEncounterIds.includes(encounterId)) {
          room.resolvedEncounterIds.push(encounterId);
        }
        if (!room.completedQuestIds.includes(encounterId)) {
          room.completedQuestIds.push(encounterId);
        }
        if (peer) {
          peer.leverage = Math.min(20, peer.leverage + 4);
          peer.score += 5;
          if (relic && !peer.inventory.includes(relic)) {
            peer.inventory.push(relic);
          }
        }
        room.chronicle.push({
          id: `enc-${now}`,
          turn: room.chronicle.length + 1,
          kind: 'quest',
          text: `BICAMERAL CROSSROADS: ${peer ? peer.name : 'The fellowship'} chose "${choiceLabel}" (${encounterId})${relic ? `, receiving ${relic}` : ''}.`,
        });
        processRoomBicameralAction(
          room,
          peer?.currentRoomId || (room.floorMap || HARD_MAPS[room.level || 1]).startRoomId,
          'adventure',
          `Resolved Bicameral Encounter ${encounterId} via "${choiceLabel}" (${approach}).`,
          {
            cooperationIncrement: approach === 'cooperative' ? 1 : 0,
            defectionIncrement: approach === 'defiant' ? 1 : 0,
            complianceDelta: approach === 'cooperative' ? 1 : approach === 'defiant' ? -1 : 0,
            coherenceBonus: coherenceDelta,
          }
        );
      }
      break;
    }

    case 'move': {
      const targetRoomId = String(action.payload?.targetRoomId || '');
      const direction = String(action.payload?.direction || '');
      if (peer && targetRoomId) {
        peer.currentRoomId = targetRoomId;
        peer.lastActionText = `Moved ${direction} into ${targetRoomId}`;

        processRoomBicameralAction(
          room,
          targetRoomId,
          'move',
          `${peer.name} stepped ${direction} into ${targetRoomId}.`,
          { coherenceBonus: 2 }
        );

        // In adversarial mode, check if opponents have converged into the same room
        if (room.mode === 'adversarial' && room.players.length >= 2) {
          const opponent = room.players.find((p) => p.id !== peer.id);
          if (opponent && opponent.currentRoomId === targetRoomId) {
            room.standoff = {
              roomId: targetRoomId,
              active: true,
              round: (room.standoff?.round || 0) + 1,
              p1Id: room.players[0].id,
              p2Id: room.players[1].id,
              p1Score: room.standoff?.p1Score || 0,
              p2Score: room.standoff?.p2Score || 0,
              history: room.standoff?.history || [],
            };
            room.chronicle.push({
              id: `standoff-${now}`,
              turn: room.chronicle.length + 1,
              kind: 'dilemma',
              text: `CONFRONTATION: ${peer.name} and ${opponent.name} have met face to face in chamber ${targetRoomId}! Weigh your stance: Recognize, Strike, Deceive, or Endure.`,
            });
            processRoomBicameralAction(
              room,
              targetRoomId,
              'standoff',
              'Two paths converge upon a single stone. Will blood or recognition prevail?',
              { coherenceBonus: 1 }
            );
          }
        }
      }
      break;
    }

    case 'take_item': {
      const roomCode = String(action.payload?.roomCode || '');
      const item = String(action.payload?.item || '');
      if (peer && roomCode && item) {
        const taken = room.takenRoomItems[roomCode] || [];
        if (!taken.includes(item)) {
          room.takenRoomItems[roomCode] = [...taken, item];
          peer.inventory.push(item);
          room.chronicle.push({
            id: `item-${now}`,
            turn: room.chronicle.length + 1,
            kind: 'action',
            text: `${peer.name} retrieved "${item}" from chamber ${roomCode}.`,
          });
          processRoomBicameralAction(
            room,
            peer.currentRoomId,
            'item',
            `The relic "${item}" was claimed and carried with care.`,
            { coherenceBonus: 3 }
          );
        }
      }
      break;
    }

    case 'complete_quest': {
      const questId = String(action.payload?.questId || '');
      const unlocksAdvId = String(action.payload?.unlocksAdventureId || '');
      if (questId && !room.completedQuestIds.includes(questId)) {
        room.completedQuestIds.push(questId);
        if (unlocksAdvId && !room.unlockedAdventureIds.includes(unlocksAdvId)) {
          room.unlockedAdventureIds.push(unlocksAdvId);
        }
        if (peer) {
          peer.leverage = Math.min(20, peer.leverage + 4);
          peer.score += 5;
        }
        room.chronicle.push({
          id: `quest-${now}`,
          turn: room.chronicle.length + 1,
          kind: 'quest',
          text: `TESTIMONY FULFILLED: ${peer ? peer.name : 'The fellowship'} completed quest ${questId}, gaining a Gateway Key Shard!`,
        });
        processRoomBicameralAction(
          room,
          peer?.currentRoomId || 'L1-0-2',
          'quest',
          `A holy testimony (${questId}) was fulfilled in truth.`,
          { cooperationIncrement: 1, complianceDelta: 1, coherenceBonus: 6 }
        );
      }
      break;
    }

    case 'complete_adventure': {
      const advId = String(action.payload?.adventureId || '');
      const relic = String(action.payload?.relic || '');
      if (advId && !room.completedAdventureIds.includes(advId)) {
        room.completedAdventureIds.push(advId);
        if (peer && relic) {
          peer.inventory.push(relic);
          peer.score += 7;
        }
        room.chronicle.push({
          id: `adv-${now}`,
          turn: room.chronicle.length + 1,
          kind: 'quest',
          text: `SACRED SECRET UNLOCKED: ${peer ? peer.name : 'The fellowship'} walked the hidden branch, claiming relic "${relic}".`,
        });
        processRoomBicameralAction(
          room,
          peer?.currentRoomId || 'L1-0-2',
          'adventure',
          `The secret branch revealed the truth of the Man’s weeping (${relic}).`,
          { coherenceBonus: 5 }
        );
      }
      break;
    }

    case 'dilemma_vote': {
      const dilemmaId = String(action.payload?.dilemmaId || '');
      const choice = action.payload?.choice === 'defect' ? 'defect' : 'cooperate';
      if (peer && dilemmaId) {
        room.dilemmaVotes[peer.id] = choice;

        // If cooperative, check if resolved or all voted
        if (!room.resolvedDilemmaIds.includes(dilemmaId)) {
          room.resolvedDilemmaIds.push(dilemmaId);
          if (choice === 'cooperate') {
            peer.resolve = Math.min(peer.maxResolve ?? 24, peer.resolve + 4);
            peer.leverage = Math.min(20, peer.leverage + 3);
            peer.score += 4;
            room.chronicle.push({
              id: `dil-${now}`,
              turn: room.chronicle.length + 1,
              kind: 'dilemma',
              text: `${peer.name} honored the ancient pact with trust and offered bread. The sentinel lowered its spears.`,
            });
            processRoomBicameralAction(
              room,
              peer.currentRoomId,
              'dilemma',
              'Trust was chosen over fear. The cage loosened.',
              { cooperationIncrement: 1, complianceDelta: 1, coherenceBonus: 7 }
            );
          } else {
            peer.hp = Math.max(1, peer.hp - 6);
            peer.leverage = Math.min(20, peer.leverage + 5);
            peer.score += 2;
            room.chronicle.push({
              id: `dil-${now}`,
              turn: room.chronicle.length + 1,
              kind: 'dilemma',
              text: `${peer.name} chose defection and seized leverage by force. Deadlock penalties tax the chamber.`,
            });
            processRoomBicameralAction(
              room,
              peer.currentRoomId,
              'dilemma',
              'Defection was sown; the earth grew cold.',
              { defectionIncrement: 1, complianceDelta: -1, coherenceBonus: -3 }
            );
          }
        }
      }
      break;
    }

    case 'adversarial_move': {
      const move = action.payload?.move as AdversarialMove;
      if (room.standoff && peer && ['recognize', 'strike', 'deceive', 'endure'].includes(move)) {
        if (peer.id === room.standoff.p1Id) {
          room.standoff.p1Move = move;
        } else if (peer.id === room.standoff.p2Id) {
          room.standoff.p2Move = move;
        }

        // When both submitted, evaluate clash
        if (room.standoff.p1Move && room.standoff.p2Move) {
          const p1 = room.players.find((p) => p.id === room.standoff!.p1Id)!;
          const p2 = room.players.find((p) => p.id === room.standoff!.p2Id)!;
          const res = resolveAdversarialClash(
            p1,
            p2,
            room.standoff.p1Move,
            room.standoff.p2Move
          );

          room.standoff.p1Score += res.p1Delta;
          room.standoff.p2Score += res.p2Delta;
          p1.score += res.p1Delta;
          p2.score += res.p2Delta;
          room.standoff.lastOutcome = res.outcome;

          room.standoff.history.push({
            round: room.standoff.round,
            p1Move: room.standoff.p1Move,
            p2Move: room.standoff.p2Move,
            outcome: res.outcome,
          });

          room.chronicle.push({
            id: `clash-${now}`,
            turn: room.chronicle.length + 1,
            kind: 'combat',
            text: `DUEL ROUND ${room.standoff.round}: ${res.outcome} [${p1.name}: ${room.standoff.p1Score} pts | ${p2.name}: ${room.standoff.p2Score} pts]`,
          });

          // Reset moves for next potential round
          room.standoff.p1Move = undefined;
          room.standoff.p2Move = undefined;

          // Check if resolved or peace achieved
          if (res.outcome.includes('recognition')) {
            processRoomBicameralAction(
              room,
              room.standoff.roomId,
              'standoff',
              'In the midst of duel, recognition was spoken.',
              { cooperationIncrement: 1, complianceDelta: 1, coherenceBonus: 8 }
            );
          } else {
            processRoomBicameralAction(
              room,
              room.standoff.roomId,
              'standoff',
              res.outcome,
              { defectionIncrement: 1, coherenceBonus: 1 }
            );
          }
        }
      }
      break;
    }

    case 'chat': {
      const text = String(action.payload?.text || '').trim();
      if (peer && text) {
        room.chronicle.push({
          id: `chat-${now}`,
          turn: room.chronicle.length + 1,
          kind: 'action',
          text: `[${peer.name}]: ${text}`,
        });
        processRoomBicameralAction(
          room,
          peer.currentRoomId,
          'command',
          `${peer.name} whispered: "${text}"`,
          { coherenceBonus: 2 }
        );
      }
      break;
    }

    case 'combat_boss': {
      const cAction = String(action.payload?.combatAction || 'strike');
      if (peer) {
        if (cAction === 'strike') {
          peer.score += 3;
          room.chronicle.push({
            id: `boss-${now}`,
            turn: room.chronicle.length + 1,
            kind: 'combat',
            text: `${peer.name} lunged forward, directing a focused blow at the Floor Trial!`,
          });
          processRoomBicameralAction(
            room,
            peer.currentRoomId,
            'combat',
            `${peer.name} struck the Floor Trial.`,
            { coherenceBonus: 2 }
          );
        } else if (cAction === 'leverage' || cAction === 'recognize') {
          peer.resolve = Math.min(peer.maxResolve ?? 24, peer.resolve + 3);
          peer.score += 4;
          room.chronicle.push({
            id: `boss-${now}`,
            turn: room.chronicle.length + 1,
            kind: 'combat',
            text: `${peer.name} called upon the testimony of tea and bread, weakening the foe’s wrath.`,
          });
          processRoomBicameralAction(
            room,
            peer.currentRoomId,
            'combat',
            'Compassion was spoken before the roaring trial.',
            { cooperationIncrement: 1, coherenceBonus: 4 }
          );
        } else {
          peer.hp = Math.min(peer.maxHp, peer.hp + 6);
          room.chronicle.push({
            id: `boss-${now}`,
            turn: room.chronicle.length + 1,
            kind: 'combat',
            text: `${peer.name} held their ground in patient stillness, guarding their fellowship.`,
          });
          processRoomBicameralAction(
            room,
            peer.currentRoomId,
            'combat',
            `${peer.name} guarded the fellowship in stillness.`,
            { coherenceBonus: 2 }
          );
        }
      }
      break;
    }

    case 'boss_defeated': {
      room.bossDefeated = true;
      room.chronicle.push({
        id: `boss-def-${now}`,
        turn: room.chronicle.length + 1,
        kind: 'system',
        text: `TRIUMPH: The trial has subsided; the seals of the Threshold Door disengage!`,
      });
      const floorMap = room.floorMap || HARD_MAPS[room.level || 1];
      processRoomBicameralAction(
        room,
        floorMap.bossRoomId,
        'combat',
        'The trial was overcome through patient endurance.',
        { coherenceBonus: 10 }
      );
      break;
    }
  }

  broadcastToRoom(roomId, {
    type: 'room_sync',
    room,
  });

  return { ok: true, room };
}

export function setupMultiplayerWebSockets(wss: WebSocketServer) {
  wss.on('connection', (ws: WebSocket) => {
    let currentRoomId = '';
    let currentPeerId = '';

    ws.on('message', (raw: string) => {
      try {
        const msg = JSON.parse(String(raw));
        const { type, roomId, player, action } = msg;

        if (type === 'join_room') {
          const cleanRoomId = String(roomId || 'WANT-1001').trim().toUpperCase();
          const p = player as Partial<MultiplayerPeer>;
          const cleanPlayerId = String(p.id || `peer-${Date.now()}`);
          currentRoomId = cleanRoomId;
          currentPeerId = cleanPlayerId;

          const room = getOrCreateRoom(cleanRoomId, p.role === 'host' ? msg.mode || 'cooperative' : 'cooperative');

          socketToPlayer.set(ws, { roomId: cleanRoomId, playerId: cleanPlayerId });
          playerToSocket.set(cleanPlayerId, ws);

          let existingPeer = room.players.find((pl) => pl.id === cleanPlayerId);
          if (!existingPeer) {
            existingPeer = {
              id: cleanPlayerId,
              name: String(p.name || 'Seeker'),
              playerClass: (p.playerClass as any) || 'want',
              role: room.players.length === 0 ? 'host' : 'client',
              faction: p.faction || (room.players.length % 2 === 0 ? 'recognition' : 'inquest'),
              hp: Number(p.hp) || 52,
              maxHp: Number(p.maxHp) || 52,
              resolve: Number(p.resolve) || 18,
              leverage: Number(p.leverage) || 8,
              currentRoomId: String(
                p.currentRoomId || (room.floorMap || HARD_MAPS[room.level || 1]).startRoomId
              ),
              inventory: Array.isArray(p.inventory) ? p.inventory : [],
              ready: true,
              isOnline: true,
              score: 0,
            };
            room.players.push(existingPeer);
            room.chronicle.push({
              id: `join-${Date.now()}`,
              turn: room.chronicle.length + 1,
              kind: 'system',
              text: `${existingPeer.name} (${existingPeer.playerClass.toUpperCase()}) entered Chamber ${cleanRoomId}.`,
            });
            processRoomBicameralAction(
              room,
              existingPeer.currentRoomId,
              'move',
              `${existingPeer.name} joined Chamber ${cleanRoomId}.`,
              { coherenceBonus: 3 }
            );
          } else {
            existingPeer.isOnline = true;
          }

          // Send immediate sync to connecting client
          ws.send(JSON.stringify({ type: 'room_sync', room, yourPeerId: cleanPlayerId }));

          // Broadcast to everyone else
          broadcastToRoom(cleanRoomId, { type: 'room_sync', room }, ws);
          return;
        }

        if (type === 'action' && currentRoomId && currentPeerId) {
          handleMultiplayerAction(currentRoomId, currentPeerId, action);
          return;
        }

        if (type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
          return;
        }
      } catch (err) {
        console.log('[Multiplayer WS] Error parsing message:', err);
      }
    });

    ws.on('close', () => {
      if (currentRoomId && currentPeerId) {
        const room = rooms.get(currentRoomId);
        if (room) {
          const peer = room.players.find((p) => p.id === currentPeerId);
          if (peer) {
            peer.isOnline = false;
            room.chronicle.push({
              id: `leave-${Date.now()}`,
              turn: room.chronicle.length + 1,
              kind: 'system',
              text: `${peer.name} stepped away into the shadows.`,
            });
            broadcastToRoom(currentRoomId, { type: 'room_sync', room });
          }
        }
        socketToPlayer.delete(ws);
        playerToSocket.delete(currentPeerId);
      }
    });
  });
}

export function handleMultiplayerRestRoutes(app: express.Express) {
  app.get('/api/multiplayer/rooms', (_req: Request, res: Response) => {
    const list = Array.from(rooms.values()).map((r) => ({
      roomId: r.roomId,
      mode: r.mode,
      level: r.level,
      playerCount: r.players.filter((p) => p.isOnline).length,
      maxPlayers: r.mode === 'adversarial' ? 2 : 4,
      hostName: r.players[0]?.name || 'Unknown',
      ariaCoherence: r.ariaResonance.coherence,
      ariaStage: r.ariaResonance.awakeningStage,
    }));
    res.json({ rooms: list });
  });

  app.get('/api/multiplayer/room/:roomId', (req: Request, res: Response) => {
    const rId = String(req.params.roomId).trim().toUpperCase();
    const room = rooms.get(rId);
    if (!room) {
      res.status(404).json({ error: 'Chamber not found.' });
      return;
    }
    res.json({ room });
  });

  app.post('/api/multiplayer/create', (req: Request, res: Response) => {
    const { roomId, mode = 'cooperative', level = 1, hostPlayer } = req.body ?? {};
    const code = String(roomId || `WANT-${Math.floor(1000 + Math.random() * 9000)}`)
      .trim()
      .toUpperCase();
    const room = getOrCreateRoom(code, mode, level);
    if (hostPlayer && typeof hostPlayer === 'object') {
      const p = hostPlayer as Partial<MultiplayerPeer>;
      const existing = room.players.find((pl) => pl.id === p.id);
      if (!existing && p.id) {
        room.players.push({
          id: String(p.id),
          name: String(p.name || 'Seeker'),
          playerClass: (p.playerClass as any) || 'want',
          role: 'host',
          faction: 'recognition',
          hp: Number(p.hp) || 52,
          maxHp: Number(p.maxHp) || 52,
          resolve: Number(p.resolve) || 18,
          leverage: Number(p.leverage) || 8,
          currentRoomId: String(
            p.currentRoomId || (room.floorMap || HARD_MAPS[room.level || 1]).startRoomId
          ),
          inventory: Array.isArray(p.inventory) ? p.inventory : [],
          ready: true,
          isOnline: true,
          score: 0,
        });
      }
    }
    res.json({ ok: true, roomId: code, room });
  });

  app.post('/api/multiplayer/action', (req: Request, res: Response) => {
    const { roomId, playerId, action } = req.body ?? {};
    if (!roomId || !playerId || !action) {
      res.status(400).json({ error: 'Missing roomId, playerId, or action.' });
      return;
    }
    const result = handleMultiplayerAction(String(roomId).toUpperCase(), String(playerId), action);
    res.json(result);
  });
}
