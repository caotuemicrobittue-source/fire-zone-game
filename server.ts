import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;

interface OnlinePlayerProfile {
  uid: string;
  displayName: string;
  tag: string;
  avatarColor: string;
  selectedChar: string;
  charSkinId: string;
  weaponSkinId: string;
  rankPoints: number;
}

interface ClientSession {
  id: string;
  ws: WebSocket;
  profile: OnlinePlayerProfile | null;
  status: 'lobby' | 'queue' | 'in_match';
  partyCode: string | null;
  roomId: string | null;
}

type TeamMode = 'solo' | '2v2' | 'squad' | '5v5' | '10v10' | '2v10' | '1v500' | '500v500' | 'custom';
type MatchStartStyle = 'plane' | 'arena';

interface PartyMember {
  uid: string;
  displayName: string;
  tag: string;
  avatarColor: string;
  selectedChar: string;
  charSkinId: string;
  weaponSkinId: string;
  rankPoints: number;
  ready: boolean;
  teamSide: 0 | 1;
}

interface PartyRoom {
  code: string;
  leaderUid: string;
  teamMode: TeamMode;
  queueType: 'classic' | 'ranked';
  mapId: 'bermuda' | 'kalahari' | 'alpine';
  teamASize: number;
  teamBSize: number;
  allowAi: boolean;
  startStyle: MatchStartStyle;
  startingArmor: 0 | 1 | 2 | 3;
  members: PartyMember[];
  messages: { id: string; senderName: string; text: string; ts: number }[];
}

interface QueueBucket {
  key: string;
  teamMode: TeamMode;
  queueType: 'classic' | 'ranked';
  mapId: 'bermuda' | 'kalahari' | 'alpine';
  teamASize: number;
  teamBSize: number;
  entries: { uid: string; partyCode: string | null }[];
  countdown: number;
  timer: NodeJS.Timeout | null;
}

interface DuelInvite {
  id: string;
  code: string;
  fromUid: string;
  fromName: string;
  toUid: string | null;
  mapId: 'bermuda' | 'kalahari' | 'alpine';
  createdAt: number;
}

interface MatchHuman {
  uid: string;
  displayName: string;
  teamId: number;
  selectedChar: string;
  charSkinId: string;
  weaponSkinId: string;
  spawnIndex: number;
  hp: number;
  maxHp: number;
  alive: boolean;
}

interface MatchRoom {
  id: string;
  teamMode: TeamMode;
  queueType: 'classic' | 'ranked';
  mapId: 'bermuda' | 'kalahari' | 'alpine';
  isDuel: boolean;
  aiBotCount: number;
  humans: Map<string, MatchHuman>;
}

const sessionsByWs = new Map<WebSocket, ClientSession>();
const sessionByUid = new Map<string, ClientSession>();
const parties = new Map<string, PartyRoom>();
const queueBuckets = new Map<string, QueueBucket>();
const duelInvitesByCode = new Map<string, DuelInvite>();
const matchRooms = new Map<string, MatchRoom>();

function sendJson(ws: WebSocket, type: string, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }));
  }
}

function sendToUid(uid: string, type: string, payload: unknown) {
  const s = sessionByUid.get(uid);
  if (s) sendJson(s.ws, type, payload);
}

function broadcastPresence() {
  const onlineList = Array.from(sessionByUid.values())
    .filter((s) => s.profile)
    .map((s) => ({
      uid: s.profile!.uid,
      displayName: s.profile!.displayName,
      tag: s.profile!.tag,
      rankPoints: s.profile!.rankPoints,
      status: s.status,
      partyCode: s.partyCode,
    }));
  for (const s of sessionsByWs.values()) {
    if (s.profile) {
      sendJson(s.ws, 'presence:list', { users: onlineList });
    }
  }
}

function randomCode(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${out}`;
}

function broadcastParty(party: PartyRoom) {
  for (const m of party.members) {
    sendToUid(m.uid, 'party:state', party);
  }
}

function removeFromParty(uid: string) {
  const sess = sessionByUid.get(uid);
  if (!sess || !sess.partyCode) return;
  const party = parties.get(sess.partyCode);
  sess.partyCode = null;
  if (!party) return;

  party.members = party.members.filter((m) => m.uid !== uid);
  sendToUid(uid, 'party:state', null);

  if (party.members.length === 0) {
    parties.delete(party.code);
    return;
  }
  if (party.leaderUid === uid) {
    party.leaderUid = party.members[0].uid;
  }
  broadcastParty(party);
}

function removeUidFromQueues(uid: string) {
  for (const [key, bucket] of queueBuckets.entries()) {
    const before = bucket.entries.length;
    bucket.entries = bucket.entries.filter((e) => e.uid !== uid);
    if (bucket.entries.length !== before) {
      const s = sessionByUid.get(uid);
      if (s && s.status === 'queue') s.status = 'lobby';
      sendToUid(uid, 'queue:status', { active: false });
      if (bucket.entries.length === 0) {
        if (bucket.timer) clearInterval(bucket.timer);
        queueBuckets.delete(key);
      } else {
        notifyBucketStatus(bucket);
      }
    }
  }
}

function parseTeamMode(raw: unknown, fallback: TeamMode = '10v10'): TeamMode {
  if (
    raw === 'solo' ||
    raw === '2v2' ||
    raw === 'squad' ||
    raw === '5v5' ||
    raw === '10v10' ||
    raw === '2v10' ||
    raw === '1v500' ||
    raw === '500v500' ||
    raw === 'custom'
  ) {
    return raw;
  }
  return fallback;
}

function clampSideSize(raw: unknown, fallback: number, max = 500): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(max, n));
}

function normalizeTeamSizes(
  mode: TeamMode,
  rawA?: unknown,
  rawB?: unknown
): { teamASize: number; teamBSize: number } {
  if (mode === '2v2') return { teamASize: 2, teamBSize: 2 };
  if (mode === 'squad') return { teamASize: 4, teamBSize: 4 };
  if (mode === '5v5') return { teamASize: 5, teamBSize: 5 };
  if (mode === '10v10') return { teamASize: 10, teamBSize: 10 };
  if (mode === '2v10') return { teamASize: 2, teamBSize: 10 };
  if (mode === '1v500') return { teamASize: 1, teamBSize: 500 };
  if (mode === '500v500') return { teamASize: 500, teamBSize: 500 };
  if (mode === 'custom') {
    return {
      teamASize: clampSideSize(rawA, 4, 500),
      teamBSize: clampSideSize(rawB, 4, 500),
    };
  }
  return { teamASize: 1, teamBSize: 19 };
}

function targetTotalForBucket(bucket: Pick<QueueBucket, 'teamMode' | 'teamASize' | 'teamBSize'>): number {
  if (bucket.teamMode === 'solo') return 20;
  if (bucket.teamMode === 'squad') return 20;
  return bucket.teamASize + bucket.teamBSize;
}

function notifyBucketStatus(bucket: QueueBucket) {
  const targetTotal = targetTotalForBucket(bucket);
  const humanCount = bucket.entries.length;
  const aiCount = Math.max(0, targetTotal - humanCount);
  for (const entry of bucket.entries) {
    sendToUid(entry.uid, 'queue:status', {
      active: true,
      teamMode: bucket.teamMode,
      queueType: bucket.queueType,
      mapId: bucket.mapId,
      countdown: bucket.countdown,
      humanCount,
      aiCount,
      targetTotal,
    });
  }
}

function launchMatchFromBucket(bucket: QueueBucket) {
  if (bucket.timer) {
    clearInterval(bucket.timer);
    bucket.timer = null;
  }
  queueBuckets.delete(bucket.key);

  if (bucket.entries.length === 0) return;

  const roomId = `room_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const targetTotal = targetTotalForBucket(bucket);
  const humansMap = new Map<string, MatchHuman>();

  const partyTeamMap = new Map<string, number>();
  let team0Humans = 0;
  let team1Humans = 0;

  bucket.entries.forEach((entry, idx) => {
    const sess = sessionByUid.get(entry.uid);
    if (!sess || !sess.profile) return;
    let teamId = 0;
    if (bucket.teamMode === 'solo') {
      teamId = 100 + idx;
    } else if (entry.partyCode) {
      if (!partyTeamMap.has(entry.partyCode)) {
        partyTeamMap.set(entry.partyCode, partyTeamMap.size % 2);
      }
      teamId = partyTeamMap.get(entry.partyCode)!;
    } else {
      if (team0Humans < bucket.teamASize && (team0Humans <= team1Humans || team1Humans >= bucket.teamBSize)) {
        teamId = 0;
      } else {
        teamId = 1;
      }
    }

    if (teamId === 0) team0Humans += 1;
    else if (teamId === 1) team1Humans += 1;

    const maxHp = sess.profile.selectedChar === 'vanguard' ? 230 : sess.profile.selectedChar === 'medic' ? 210 : 200;
    humansMap.set(entry.uid, {
      uid: entry.uid,
      displayName: sess.profile.displayName,
      teamId,
      selectedChar: sess.profile.selectedChar,
      charSkinId: sess.profile.charSkinId,
      weaponSkinId: sess.profile.weaponSkinId,
      spawnIndex: idx,
      hp: maxHp,
      maxHp,
      alive: true,
    });
  });

  const humanCount = humansMap.size;
  const aiBotCount = Math.max(0, targetTotal - humanCount);

  const room: MatchRoom = {
    id: roomId,
    teamMode: bucket.teamMode,
    queueType: bucket.queueType,
    mapId: bucket.mapId,
    isDuel: false,
    aiBotCount,
    humans: humansMap,
  };
  matchRooms.set(roomId, room);

  const humanSeeds = Array.from(humansMap.values()).map((h) => ({
    uid: h.uid,
    displayName: h.displayName,
    teamId: h.teamId,
    selectedChar: h.selectedChar,
    charSkinId: h.charSkinId,
    weaponSkinId: h.weaponSkinId,
    spawnIndex: h.spawnIndex,
  }));

  const isTwoTeam = bucket.teamMode !== 'solo' && bucket.teamMode !== 'squad';
  const teamAAi = isTwoTeam ? Math.max(0, bucket.teamASize - team0Humans) : Math.max(0, 3 - team0Humans);
  const teamBAi = isTwoTeam ? Math.max(0, bucket.teamBSize - team1Humans) : Math.max(0, aiBotCount - teamAAi);

  for (const h of humansMap.values()) {
    const sess = sessionByUid.get(h.uid);
    if (!sess) continue;
    sess.status = 'in_match';
    sess.roomId = roomId;
    sendToUid(h.uid, 'queue:status', { active: false });
    sendToUid(h.uid, 'match:start', {
      roomId,
      teamMode: room.teamMode,
      queueType: room.queueType,
      mapId: room.mapId,
      isDuel: false,
      teamASize: bucket.teamASize,
      teamBSize: bucket.teamBSize,
      allyAiCount: h.teamId === 0 ? teamAAi : teamBAi,
      enemyAiCount: h.teamId === 0 ? teamBAi : teamAAi,
      localUid: h.uid,
      localTeamId: h.teamId,
      aiBotCount,
      humans: humanSeeds,
    });
  }
  broadcastPresence();
}

function launchMatchFromParty(party: PartyRoom, requesterUid: string) {
  const teamAMembers = party.members.filter((m) => m.teamSide === 0);
  const teamBMembers = party.members.filter((m) => m.teamSide === 1);

  if (!party.allowAi && (teamAMembers.length === 0 || teamBMembers.length === 0)) {
    sendToUid(requesterUid, 'toast:error', {
      message: 'Chế độ Không AI cần ít nhất 1 người ở Đội A và 1 người ở Đội B (hoặc bật Bù AI)!',
    });
    return;
  }

  party.members.forEach((m) => removeUidFromQueues(m.uid));

  const roomId = `custom_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const humansMap = new Map<string, MatchHuman>();

  party.members.forEach((m, idx) => {
    const sess = sessionByUid.get(m.uid);
    const profile = sess?.profile;
    const selectedChar = profile?.selectedChar || m.selectedChar;
    const maxHp = selectedChar === 'vanguard' ? 230 : selectedChar === 'medic' ? 210 : 200;
    humansMap.set(m.uid, {
      uid: m.uid,
      displayName: profile?.displayName || m.displayName,
      teamId: m.teamSide,
      selectedChar,
      charSkinId: profile?.charSkinId || m.charSkinId,
      weaponSkinId: profile?.weaponSkinId || m.weaponSkinId,
      spawnIndex: idx,
      hp: maxHp,
      maxHp,
      alive: true,
    });
  });

  const teamAAi = party.allowAi ? Math.max(0, party.teamASize - teamAMembers.length) : 0;
  const teamBAi = party.allowAi ? Math.max(0, party.teamBSize - teamBMembers.length) : 0;
  const aiBotCount = teamAAi + teamBAi;

  const room: MatchRoom = {
    id: roomId,
    teamMode: party.teamMode,
    queueType: party.queueType,
    mapId: party.mapId,
    isDuel: false,
    aiBotCount,
    humans: humansMap,
  };
  matchRooms.set(roomId, room);

  const humanSeeds = Array.from(humansMap.values()).map((h) => ({
    uid: h.uid,
    displayName: h.displayName,
    teamId: h.teamId,
    selectedChar: h.selectedChar,
    charSkinId: h.charSkinId,
    weaponSkinId: h.weaponSkinId,
    spawnIndex: h.spawnIndex,
  }));

  for (const h of humansMap.values()) {
    const sess = sessionByUid.get(h.uid);
    if (!sess) continue;
    sess.status = 'in_match';
    sess.roomId = roomId;
    sendToUid(h.uid, 'queue:status', { active: false });
    sendToUid(h.uid, 'match:start', {
      roomId,
      teamMode: room.teamMode,
      queueType: room.queueType,
      mapId: room.mapId,
      isDuel: false,
      isCustomRoom: true,
      teamASize: party.teamASize,
      teamBSize: party.teamBSize,
      allyAiCount: h.teamId === 0 ? teamAAi : teamBAi,
      enemyAiCount: h.teamId === 0 ? teamBAi : teamAAi,
      allowAi: party.allowAi,
      startStyle: party.startStyle,
      startingArmor: party.startingArmor,
      localUid: h.uid,
      localTeamId: h.teamId,
      aiBotCount,
      humans: humanSeeds,
    });
  }
  broadcastPresence();
}

function launchDuelRoom(
  uidA: string,
  uidB: string,
  mapId: 'bermuda' | 'kalahari' | 'alpine'
) {
  const sA = sessionByUid.get(uidA);
  const sB = sessionByUid.get(uidB);
  if (!sA?.profile || !sB?.profile) return;

  removeUidFromQueues(uidA);
  removeUidFromQueues(uidB);

  const roomId = `duel_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const humansMap = new Map<string, MatchHuman>();

  [sA, sB].forEach((sess, idx) => {
    const p = sess.profile!;
    const maxHp = p.selectedChar === 'vanguard' ? 230 : p.selectedChar === 'medic' ? 210 : 200;
    humansMap.set(p.uid, {
      uid: p.uid,
      displayName: p.displayName,
      teamId: idx,
      selectedChar: p.selectedChar,
      charSkinId: p.charSkinId,
      weaponSkinId: p.weaponSkinId,
      spawnIndex: idx,
      hp: maxHp,
      maxHp,
      alive: true,
    });
  });

  const room: MatchRoom = {
    id: roomId,
    teamMode: 'solo',
    queueType: 'classic',
    mapId,
    isDuel: true,
    aiBotCount: 0,
    humans: humansMap,
  };
  matchRooms.set(roomId, room);

  const humanSeeds = Array.from(humansMap.values()).map((h) => ({
    uid: h.uid,
    displayName: h.displayName,
    teamId: h.teamId,
    selectedChar: h.selectedChar,
    charSkinId: h.charSkinId,
    weaponSkinId: h.weaponSkinId,
    spawnIndex: h.spawnIndex,
  }));

  for (const h of humansMap.values()) {
    const sess = sessionByUid.get(h.uid);
    if (!sess) continue;
    sess.status = 'in_match';
    sess.roomId = roomId;
    sendToUid(h.uid, 'match:start', {
      roomId,
      teamMode: 'solo',
      queueType: 'classic',
      mapId,
      isDuel: true,
      localUid: h.uid,
      localTeamId: h.teamId,
      aiBotCount: 0,
      humans: humanSeeds,
    });
  }
  broadcastPresence();
}

function leaveMatchRoom(uid: string) {
  const sess = sessionByUid.get(uid);
  if (!sess) return;
  const roomId = sess.roomId;
  sess.roomId = null;
  sess.status = 'lobby';
  if (!roomId) {
    broadcastPresence();
    return;
  }

  const room = matchRooms.get(roomId);
  if (!room) {
    broadcastPresence();
    return;
  }

  const human = room.humans.get(uid);
  if (human) {
    human.alive = false;
  }

  // Notify remaining humans
  for (const other of room.humans.values()) {
    if (other.uid !== uid) {
      sendToUid(other.uid, 'match:player_left', { uid });
    }
  }

  // If 1v1 duel and opponent left, award victory to remaining player
  if (room.isDuel) {
    const aliveList = Array.from(room.humans.values()).filter((h) => h.alive);
    if (aliveList.length === 1) {
      sendToUid(aliveList[0].uid, 'match:duel_victory', { winnerUid: aliveList[0].uid });
    }
  }

  // Clean up room if no connected sessions remain inside
  const anyStillInRoom = Array.from(room.humans.keys()).some((hUid) => sessionByUid.get(hUid)?.roomId === roomId);
  if (!anyStillInRoom) {
    matchRooms.delete(roomId);
  }
  broadcastPresence();
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      onlineUsers: sessionByUid.size,
      activeRooms: matchRooms.size,
      activeParties: parties.size,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const sess: ClientSession = {
      id: `ws_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      ws,
      profile: null,
      status: 'lobby',
      partyCode: null,
      roomId: null,
    };
    sessionsByWs.set(ws, sess);

    ws.on('message', (raw) => {
      let msg: { type?: string; payload?: Record<string, unknown> };
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = String(msg.type || '');
      const p = (msg.payload || {}) as Record<string, unknown>;

      if (type === 'auth:identify') {
        const uid = String(p.uid || '').slice(0, 128);
        if (!uid) return;
        const prev = sessionByUid.get(uid);
        if (prev && prev.ws !== ws) {
          sessionsByWs.delete(prev.ws);
          try {
            prev.ws.close();
          } catch {
            // ignore
          }
        }
        sess.profile = {
          uid,
          displayName: String(p.displayName || 'Chiến Binh').slice(0, 24),
          tag: String(p.tag || '1001').slice(0, 6),
          avatarColor: String(p.avatarColor || '#F59E0B').slice(0, 16),
          selectedChar: String(p.selectedChar || 'striker'),
          charSkinId: String(p.charSkinId || 'default'),
          weaponSkinId: String(p.weaponSkinId || 'standard'),
          rankPoints: Number(p.rankPoints ?? 1000),
        };
        sessionByUid.set(uid, sess);
        sendJson(ws, 'auth:identified', { ok: true, uid });
        broadcastPresence();
        return;
      }

      if (!sess.profile) return;
      const myUid = sess.profile.uid;

      if (type === 'chat:dm') {
        const toUid = String(p.toUid || '');
        const text = String(p.text || '').trim().slice(0, 300);
        if (!toUid || !text) return;
        const evt = {
          id: `dm_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          senderId: myUid,
          recipientId: toUid,
          senderName: sess.profile.displayName,
          text,
          ts: Date.now(),
        };
        sendToUid(toUid, 'chat:dm', evt);
        sendToUid(myUid, 'chat:dm', evt);
        return;
      }

      if (type === 'friend:notify') {
        const toUid = String(p.toUid || '');
        const kind = String(p.kind || 'request');
        if (!toUid) return;
        sendToUid(toUid, 'friend:notify', {
          fromUid: myUid,
          fromName: sess.profile.displayName,
          kind,
        });
        return;
      }

      if (type === 'party:create') {
        removeFromParty(myUid);
        const code = randomCode('FZ');
        const requestedMode = parseTeamMode(p.teamMode, '10v10');
        const partyMode: TeamMode = requestedMode === 'solo' ? 'squad' : requestedMode;
        const sizes = normalizeTeamSizes(partyMode, p.teamASize, p.teamBSize);
        const queueType = p.queueType === 'ranked' ? 'ranked' : 'classic';
        const mapId = p.mapId === 'kalahari' || p.mapId === 'alpine' ? p.mapId : 'bermuda';
        const allowAi = typeof p.allowAi === 'boolean' ? p.allowAi : true;
        const startStyle: MatchStartStyle = p.startStyle === 'arena' ? 'arena' : 'plane';
        const armorNum = Math.round(Number(p.startingArmor ?? 0));
        const startingArmor = (armorNum === 1 || armorNum === 2 || armorNum === 3 ? armorNum : 0) as 0 | 1 | 2 | 3;

        const party: PartyRoom = {
          code,
          leaderUid: myUid,
          teamMode: partyMode,
          queueType,
          mapId,
          teamASize: sizes.teamASize,
          teamBSize: sizes.teamBSize,
          allowAi,
          startStyle,
          startingArmor,
          members: [
            {
              ...sess.profile,
              ready: true,
              teamSide: 0,
            },
          ],
          messages: [],
        };
        parties.set(code, party);
        sess.partyCode = code;
        broadcastParty(party);
        broadcastPresence();
        return;
      }

      if (type === 'party:join') {
        const code = String(p.code || '').trim().toUpperCase();
        const party = parties.get(code);
        if (!party) {
          sendJson(ws, 'toast:error', { message: 'Không tìm thấy mã phòng này.' });
          return;
        }
        const maxRoomSize = party.teamASize + party.teamBSize;
        if (party.members.length >= maxRoomSize && !party.members.some((m) => m.uid === myUid)) {
          sendJson(ws, 'toast:error', { message: `Phòng đã đủ ${maxRoomSize} người.` });
          return;
        }
        removeFromParty(myUid);
        sess.partyCode = code;
        if (!party.members.some((m) => m.uid === myUid)) {
          const teamACount = party.members.filter((m) => m.teamSide === 0).length;
          const teamBCount = party.members.filter((m) => m.teamSide === 1).length;
          let assignedSide: 0 | 1 = 0;
          if (!party.allowAi) {
            if (teamBCount < party.teamBSize && (teamACount >= party.teamASize || teamBCount < teamACount)) {
              assignedSide = 1;
            } else if (teamACount < party.teamASize) {
              assignedSide = 0;
            } else {
              assignedSide = 1;
            }
          } else {
            assignedSide = teamACount < party.teamASize ? 0 : 1;
          }
          party.members.push({ ...sess.profile, ready: true, teamSide: assignedSide });
        }
        broadcastParty(party);
        broadcastPresence();
        return;
      }

      if (type === 'party:leave') {
        removeFromParty(myUid);
        broadcastPresence();
        return;
      }

      if (type === 'party:switch_team') {
        if (!sess.partyCode) return;
        const party = parties.get(sess.partyCode);
        if (!party) return;
        const desiredSide: 0 | 1 = p.teamSide === 1 ? 1 : 0;
        const targetUid = typeof p.targetUid === 'string' && p.targetUid ? p.targetUid : myUid;
        if (targetUid !== myUid && party.leaderUid !== myUid) {
          sendJson(ws, 'toast:error', { message: 'Chỉ chủ phòng mới có thể chuyển đội người khác.' });
          return;
        }
        const member = party.members.find((m) => m.uid === targetUid);
        if (!member || member.teamSide === desiredSide) return;
        const targetCount = party.members.filter((m) => m.teamSide === desiredSide).length;
        const limit = desiredSide === 0 ? party.teamASize : party.teamBSize;
        if (targetCount >= limit) {
          sendJson(ws, 'toast:error', {
            message: `Đội ${desiredSide === 0 ? 'A' : 'B'} đã đủ ${limit} người.`,
          });
          return;
        }
        member.teamSide = desiredSide;
        broadcastParty(party);
        return;
      }

      if (type === 'party:invite') {
        const toUid = String(p.toUid || '');
        if (!toUid || !sess.partyCode) return;
        const party = parties.get(sess.partyCode);
        if (!party) return;
        sendToUid(toUid, 'party:invited', {
          code: party.code,
          fromUid: myUid,
          fromName: sess.profile.displayName,
          teamMode: party.teamMode,
          queueType: party.queueType,
          mapId: party.mapId,
        });
        return;
      }

      if (type === 'party:config') {
        if (!sess.partyCode) return;
        const party = parties.get(sess.partyCode);
        if (!party || party.leaderUid !== myUid) return;

        if (p.teamMode !== undefined) {
          const nextMode = parseTeamMode(p.teamMode, party.teamMode);
          party.teamMode = nextMode === 'solo' ? 'squad' : nextMode;
          if (party.teamMode !== 'custom') {
            const sizes = normalizeTeamSizes(party.teamMode);
            party.teamASize = sizes.teamASize;
            party.teamBSize = sizes.teamBSize;
          }
        }
        if (p.teamASize !== undefined || p.teamBSize !== undefined) {
          if (p.teamMode === undefined || p.teamMode === 'custom') {
            party.teamMode = 'custom';
          }
          if (p.teamASize !== undefined) party.teamASize = clampSideSize(p.teamASize, party.teamASize, 500);
          if (p.teamBSize !== undefined) party.teamBSize = clampSideSize(p.teamBSize, party.teamBSize, 500);
        }
        if (typeof p.allowAi === 'boolean') party.allowAi = p.allowAi;
        if (p.startStyle === 'plane' || p.startStyle === 'arena') party.startStyle = p.startStyle;
        if (p.startingArmor !== undefined) {
          const armorNum = Math.round(Number(p.startingArmor));
          if (armorNum === 0 || armorNum === 1 || armorNum === 2 || armorNum === 3) {
            party.startingArmor = armorNum;
          }
        }
        if (p.queueType === 'classic' || p.queueType === 'ranked') party.queueType = p.queueType;
        if (p.mapId === 'bermuda' || p.mapId === 'kalahari' || p.mapId === 'alpine') party.mapId = p.mapId;

        // Rebalance excess members if a side cap was lowered
        let teamA = party.members.filter((m) => m.teamSide === 0);
        let teamB = party.members.filter((m) => m.teamSide === 1);
        while (teamA.length > party.teamASize && teamB.length < party.teamBSize) {
          const moved = teamA.pop();
          if (moved) {
            moved.teamSide = 1;
            teamB.push(moved);
          }
        }
        while (teamB.length > party.teamBSize && teamA.length < party.teamASize) {
          const moved = teamB.pop();
          if (moved) {
            moved.teamSide = 0;
            teamA.push(moved);
          }
        }
        if (teamA.length > party.teamASize) party.teamASize = Math.min(500, teamA.length);
        if (teamB.length > party.teamBSize) party.teamBSize = Math.min(500, teamB.length);

        broadcastParty(party);
        return;
      }

      if (type === 'party:chat') {
        if (!sess.partyCode) return;
        const party = parties.get(sess.partyCode);
        if (!party) return;
        const text = String(p.text || '').trim().slice(0, 220);
        if (!text) return;
        party.messages.push({
          id: `pm_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          senderName: sess.profile.displayName,
          text,
          ts: Date.now(),
        });
        if (party.messages.length > 40) party.messages = party.messages.slice(-40);
        broadcastParty(party);
        return;
      }

      if (type === 'party:launch') {
        const party = sess.partyCode ? parties.get(sess.partyCode) : null;
        if (!party || party.leaderUid !== myUid) return;
        launchMatchFromParty(party, myUid);
        return;
      }

      if (type === 'queue:join') {
        const teamMode = parseTeamMode(p.teamMode, '10v10');
        const sizes = normalizeTeamSizes(teamMode, p.teamASize, p.teamBSize);
        const queueType = p.queueType === 'ranked' ? 'ranked' : 'classic';
        const mapId = p.mapId === 'kalahari' || p.mapId === 'alpine' ? p.mapId : 'bermuda';

        removeUidFromQueues(myUid);

        const key = `${teamMode}:${sizes.teamASize}v${sizes.teamBSize}:${queueType}:${mapId}`;
        let bucket = queueBuckets.get(key);
        if (!bucket) {
          bucket = {
            key,
            teamMode,
            queueType,
            mapId,
            teamASize: sizes.teamASize,
            teamBSize: sizes.teamBSize,
            entries: [],
            countdown: 5,
            timer: null,
          };
          queueBuckets.set(key, bucket);
        }

        bucket.entries.push({ uid: myUid, partyCode: null });
        const s = sessionByUid.get(myUid);
        if (s) s.status = 'queue';

        if (!bucket.timer) {
          bucket.timer = setInterval(() => {
            if (!queueBuckets.has(key)) return;
            bucket!.countdown -= 1;
            if (bucket!.countdown <= 0 || bucket!.entries.length >= targetTotalForBucket(bucket!)) {
              launchMatchFromBucket(bucket!);
            } else {
              notifyBucketStatus(bucket!);
            }
          }, 1000);
        }

        notifyBucketStatus(bucket);
        broadcastPresence();
        return;
      }

      if (type === 'queue:cancel') {
        if (sess.partyCode) {
          const party = parties.get(sess.partyCode);
          if (party) {
            party.members.forEach((m) => removeUidFromQueues(m.uid));
          }
        } else {
          removeUidFromQueues(myUid);
        }
        broadcastPresence();
        return;
      }

      if (type === 'queue:start_now') {
        for (const bucket of queueBuckets.values()) {
          if (bucket.entries.some((e) => e.uid === myUid)) {
            launchMatchFromBucket(bucket);
            break;
          }
        }
        return;
      }

      if (type === 'duel:challenge' || type === 'duel:create_code') {
        const toUid = type === 'duel:challenge' ? String(p.toUid || '') : null;
        const mapId = p.mapId === 'kalahari' || p.mapId === 'alpine' ? p.mapId : 'bermuda';
        const code = randomCode('1V1');
        const invite: DuelInvite = {
          id: `duel_inv_${Date.now()}`,
          code,
          fromUid: myUid,
          fromName: sess.profile.displayName,
          toUid,
          mapId,
          createdAt: Date.now(),
        };
        duelInvitesByCode.set(code, invite);
        sendJson(ws, 'duel:code_created', { code, mapId });
        if (toUid) {
          sendToUid(toUid, 'duel:invited', invite);
        }
        return;
      }

      if (type === 'duel:accept' || type === 'duel:join_code') {
        const code = String(p.code || '').trim().toUpperCase();
        const invite = duelInvitesByCode.get(code);
        if (!invite) {
          sendJson(ws, 'toast:error', { message: 'Mã solo 1v1 không tồn tại hoặc đã hết hạn.' });
          return;
        }
        if (invite.fromUid === myUid) {
          sendJson(ws, 'toast:error', { message: 'Không thể tự solo với chính mình.' });
          return;
        }
        duelInvitesByCode.delete(code);
        launchDuelRoom(invite.fromUid, myUid, invite.mapId);
        return;
      }

      if (type === 'duel:decline') {
        const code = String(p.code || '').trim().toUpperCase();
        const invite = duelInvitesByCode.get(code);
        if (invite) {
          duelInvitesByCode.delete(code);
          sendToUid(invite.fromUid, 'toast:error', {
            message: `${sess.profile.displayName} đã từ chối lời mời Solo 1v1.`,
          });
        }
        return;
      }

      if (type === 'match:leave') {
        leaveMatchRoom(myUid);
        return;
      }

      // In-Match Real-Time Relay
      if (!sess.roomId) return;
      const room = matchRooms.get(sess.roomId);
      if (!room) return;

      if (type === 'match:state') {
        const me = room.humans.get(myUid);
        if (me) {
          me.hp = Number(p.hp ?? me.hp);
          me.alive = Boolean(p.alive ?? me.alive);
        }
        for (const other of room.humans.values()) {
          if (other.uid !== myUid) {
            sendToUid(other.uid, 'match:remote_state', {
              uid: myUid,
              x: Number(p.x ?? 0),
              y: Number(p.y ?? 0),
              z: Number(p.z ?? 0),
              yaw: Number(p.yaw ?? 0),
              pitch: Number(p.pitch ?? 0),
              hp: Number(p.hp ?? 200),
              maxHp: Number(p.maxHp ?? 200),
              alive: Boolean(p.alive ?? true),
              weaponId: String(p.weaponId || 'scar'),
              weaponSkinId: String(p.weaponSkinId || 'standard'),
              isCrouching: Boolean(p.isCrouching),
              isSprinting: Boolean(p.isSprinting),
              isSliding: Boolean(p.isSliding),
            });
          }
        }
        return;
      }

      if (type === 'match:fire') {
        const targetUid = typeof p.targetUid === 'string' ? p.targetUid : null;
        const damage = Math.max(0, Math.min(800, Number(p.damage ?? 0)));
        const headshot = Boolean(p.headshot);
        const weaponName = String(p.weaponName || 'Súng');

        for (const other of room.humans.values()) {
          if (other.uid !== myUid) {
            sendToUid(other.uid, 'match:remote_shot', {
              uid: myUid,
              weaponId: String(p.weaponId || 'scar'),
              from: p.from,
              to: p.to,
            });
          }
        }

        if (targetUid && damage > 0) {
          const target = room.humans.get(targetUid);
          const attacker = room.humans.get(myUid);
          if (target && target.alive && (!attacker || target.teamId !== attacker.teamId)) {
            target.hp = Math.max(0, target.hp - damage);
            sendToUid(targetUid, 'match:damaged', {
              attackerUid: myUid,
              attackerName: sess.profile.displayName,
              damage,
              headshot,
              weaponName,
              newHp: target.hp,
            });
            if (target.hp <= 0) {
              target.alive = false;
              for (const h of room.humans.values()) {
                sendToUid(h.uid, 'match:killed', {
                  killerUid: myUid,
                  killerName: sess.profile.displayName,
                  victimUid: targetUid,
                  victimName: target.displayName,
                  weaponName,
                  headshot,
                });
              }
              if (room.isDuel) {
                sendToUid(myUid, 'match:duel_victory', { winnerUid: myUid });
              }
            }
          }
        }
        return;
      }

      if (type === 'match:gloo') {
        for (const other of room.humans.values()) {
          if (other.uid !== myUid) {
            sendToUid(other.uid, 'match:remote_gloo', {
              x: Number(p.x ?? 0),
              y: Number(p.y ?? 0),
              z: Number(p.z ?? 0),
              yaw: Number(p.yaw ?? 0),
            });
          }
        }
        return;
      }

      if (type === 'match:grenade') {
        for (const other of room.humans.values()) {
          if (other.uid !== myUid) {
            sendToUid(other.uid, 'match:remote_grenade', {
              pos: p.pos,
              vel: p.vel,
            });
          }
        }
      }
    });

    ws.on('close', () => {
      sessionsByWs.delete(ws);
      if (sess.profile) {
        const uid = sess.profile.uid;
        if (sessionByUid.get(uid)?.ws === ws) {
          sessionByUid.delete(uid);
          removeUidFromQueues(uid);
          removeFromParty(uid);
          leaveMatchRoom(uid);
          broadcastPresence();
        }
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Fire Zone server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
