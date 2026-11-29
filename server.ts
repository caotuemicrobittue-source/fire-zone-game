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
}

interface PartyRoom {
  code: string;
  leaderUid: string;
  teamMode: 'solo' | 'squad' | '10v10';
  queueType: 'classic' | 'ranked';
  mapId: 'bermuda' | 'kalahari' | 'alpine';
  members: PartyMember[];
  messages: { id: string; senderName: string; text: string; ts: number }[];
}

interface QueueBucket {
  key: string;
  teamMode: 'solo' | 'squad' | '10v10';
  queueType: 'classic' | 'ranked';
  mapId: 'bermuda' | 'kalahari' | 'alpine';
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
  teamMode: 'solo' | 'squad' | '10v10';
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

function targetTotalForMode(mode: 'solo' | 'squad' | '10v10'): number {
  if (mode === '10v10') return 20;
  if (mode === 'squad') return 16;
  return 20;
}

function notifyBucketStatus(bucket: QueueBucket) {
  const targetTotal = targetTotalForMode(bucket.teamMode);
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
  const targetTotal = targetTotalForMode(bucket.teamMode);
  const humansMap = new Map<string, MatchHuman>();

  // Group by partyCode so party friends share teamId=0 (or opposing teams if two parties queue)
  const partyTeamMap = new Map<string, number>();
  let nextSoloTeam = 0;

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
      teamId = nextSoloTeam % 2;
      nextSoloTeam += 1;
    }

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
        const teamMode = p.teamMode === '10v10' || p.teamMode === 'squad' || p.teamMode === 'solo' ? p.teamMode : 'squad';
        const queueType = p.queueType === 'ranked' ? 'ranked' : 'classic';
        const mapId = p.mapId === 'kalahari' || p.mapId === 'alpine' ? p.mapId : 'bermuda';
        const party: PartyRoom = {
          code,
          leaderUid: myUid,
          teamMode: teamMode === 'solo' ? 'squad' : teamMode,
          queueType,
          mapId,
          members: [
            {
              ...sess.profile,
              ready: true,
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
          sendJson(ws, 'toast:error', { message: 'Không tìm thấy mã phòng đội này.' });
          return;
        }
        const maxSize = party.teamMode === '10v10' ? 10 : 4;
        if (party.members.length >= maxSize && !party.members.some((m) => m.uid === myUid)) {
          sendJson(ws, 'toast:error', { message: 'Đội đã đủ người.' });
          return;
        }
        removeFromParty(myUid);
        sess.partyCode = code;
        if (!party.members.some((m) => m.uid === myUid)) {
          party.members.push({ ...sess.profile, ready: true });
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
        if (p.teamMode === 'squad' || p.teamMode === '10v10') party.teamMode = p.teamMode;
        if (p.queueType === 'classic' || p.queueType === 'ranked') party.queueType = p.queueType;
        if (p.mapId === 'bermuda' || p.mapId === 'kalahari' || p.mapId === 'alpine') party.mapId = p.mapId;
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

      if (type === 'party:launch' || type === 'queue:join') {
        const isPartyLaunch = type === 'party:launch';
        const party = sess.partyCode ? parties.get(sess.partyCode) : null;
        if (isPartyLaunch && (!party || party.leaderUid !== myUid)) return;

        const teamMode = party
          ? party.teamMode
          : p.teamMode === '10v10' || p.teamMode === 'squad' || p.teamMode === 'solo'
          ? p.teamMode
          : '10v10';
        const queueType = party ? party.queueType : p.queueType === 'ranked' ? 'ranked' : 'classic';
        const mapId = party ? party.mapId : p.mapId === 'kalahari' || p.mapId === 'alpine' ? p.mapId : 'bermuda';

        const entriesToAdd = party
          ? party.members.map((m) => ({ uid: m.uid, partyCode: party.code }))
          : [{ uid: myUid, partyCode: null }];

        entriesToAdd.forEach((e) => removeUidFromQueues(e.uid));

        const key = `${teamMode}:${queueType}:${mapId}`;
        let bucket = queueBuckets.get(key);
        if (!bucket) {
          bucket = {
            key,
            teamMode,
            queueType,
            mapId,
            entries: [],
            countdown: 5,
            timer: null,
          };
          queueBuckets.set(key, bucket);
        }

        for (const e of entriesToAdd) {
          bucket.entries.push(e);
          const s = sessionByUid.get(e.uid);
          if (s) s.status = 'queue';
        }

        if (!bucket.timer) {
          bucket.timer = setInterval(() => {
            if (!queueBuckets.has(key)) return;
            bucket!.countdown -= 1;
            if (bucket!.countdown <= 0 || bucket!.entries.length >= targetTotalForMode(bucket!.teamMode)) {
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
          if (target && target.alive) {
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
