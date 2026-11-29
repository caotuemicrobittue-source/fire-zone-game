import {
  CustomMatchConfig,
  MapId,
  MatchStartStyle,
  PartyRoomState,
  QueueType,
  RemoteHumanSeed,
  TeamMode,
  UserAccount,
} from '../game/types';

export interface OnlineUserPresence {
  uid: string;
  displayName: string;
  tag: string;
  rankPoints: number;
  status: 'lobby' | 'queue' | 'in_match';
  partyCode: string | null;
}

export interface QueueStatus {
  active: boolean;
  teamMode?: TeamMode;
  queueType?: QueueType;
  mapId?: MapId;
  countdown?: number;
  humanCount?: number;
  aiCount?: number;
  targetTotal?: number;
}

export interface DuelInviteEvent {
  id: string;
  code: string;
  fromUid: string;
  fromName: string;
  toUid: string | null;
  mapId: MapId;
  createdAt: number;
}

export interface OnlineMatchStartEvent {
  roomId: string;
  teamMode: TeamMode;
  queueType: QueueType;
  mapId: MapId;
  isDuel: boolean;
  isCustomRoom?: boolean;
  teamASize?: number;
  teamBSize?: number;
  allyAiCount?: number;
  enemyAiCount?: number;
  allowAi?: boolean;
  startStyle?: MatchStartStyle;
  startingArmor?: 0 | 1 | 2 | 3;
  localUid: string;
  localTeamId: number;
  aiBotCount: number;
  humans: RemoteHumanSeed[];
}

export interface LiveDmEvent {
  id: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  text: string;
  ts: number;
}

type Listener = (payload: any) => void;

class OnlineClient {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<Listener>>();
  private identifiedProfile: UserAccount | null = null;
  private reconnectTimer: number | null = null;
  private connected = false;

  public connect(profile: UserAccount) {
    this.identifiedProfile = profile;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send('auth:identify', {
          uid: profile.uid,
          displayName: profile.displayName,
          tag: profile.tag,
          avatarColor: profile.avatarColor,
          selectedChar: profile.selectedChar,
          charSkinId: profile.charSkinId,
          weaponSkinId: profile.weaponSkinId,
          rankPoints: profile.rankPoints,
        });
      }
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.emit('ws:connection', { connected: true });
      if (this.identifiedProfile) {
        this.send('auth:identify', {
          uid: this.identifiedProfile.uid,
          displayName: this.identifiedProfile.displayName,
          tag: this.identifiedProfile.tag,
          avatarColor: this.identifiedProfile.avatarColor,
          selectedChar: this.identifiedProfile.selectedChar,
          charSkinId: this.identifiedProfile.charSkinId,
          weaponSkinId: this.identifiedProfile.weaponSkinId,
          rankPoints: this.identifiedProfile.rankPoints,
        });
      }
    };

    ws.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as { type?: string; payload?: unknown };
        if (parsed.type) {
          this.emit(parsed.type, parsed.payload);
        }
      } catch {
        // ignore invalid frames
      }
    };

    ws.onclose = () => {
      this.connected = false;
      this.emit('ws:connection', { connected: false });
      this.ws = null;
      if (this.identifiedProfile && this.reconnectTimer === null) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          if (this.identifiedProfile) {
            this.connect(this.identifiedProfile);
          }
        }, 2000);
      }
    };
  }

  public disconnect() {
    this.identifiedProfile = null;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }

  public isConnected(): boolean {
    return this.connected && this.ws?.readyState === WebSocket.OPEN;
  }

  public send(type: string, payload: Record<string, unknown> = {}) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }));
    }
  }

  public on(type: string, fn: Listener): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
    return () => {
      set?.delete(fn);
    };
  }

  private emit(type: string, payload: unknown) {
    const set = this.listeners.get(type);
    if (!set) return;
    set.forEach((fn) => fn(payload));
  }

  // Convenience action methods
  public sendDm(toUid: string, text: string) {
    this.send('chat:dm', { toUid, text });
  }

  public notifyFriend(toUid: string, kind: 'request' | 'accepted') {
    this.send('friend:notify', { toUid, kind });
  }

  public createParty(
    teamMode: TeamMode,
    queueType: QueueType,
    mapId: MapId,
    custom?: Partial<CustomMatchConfig>
  ) {
    this.send('party:create', { teamMode, queueType, mapId, ...custom });
  }

  public joinParty(code: string) {
    this.send('party:join', { code });
  }

  public leaveParty() {
    this.send('party:leave', {});
  }

  public switchPartyTeam(teamSide: 0 | 1, targetUid?: string) {
    this.send('party:switch_team', { teamSide, targetUid });
  }

  public inviteToParty(toUid: string) {
    this.send('party:invite', { toUid });
  }

  public updatePartyConfig(
    cfg: Partial<
      Pick<
        PartyRoomState,
        'teamMode' | 'queueType' | 'mapId' | 'teamASize' | 'teamBSize' | 'allowAi' | 'startStyle' | 'startingArmor'
      >
    >
  ) {
    this.send('party:config', cfg as Record<string, unknown>);
  }

  public sendPartyChat(text: string) {
    this.send('party:chat', { text });
  }

  public launchPartyMatch() {
    this.send('party:launch', {});
  }

  public joinQueue(
    teamMode: TeamMode,
    queueType: QueueType,
    mapId: MapId,
    custom?: Partial<Pick<CustomMatchConfig, 'teamASize' | 'teamBSize'>>
  ) {
    this.send('queue:join', { teamMode, queueType, mapId, ...custom });
  }

  public cancelQueue() {
    this.send('queue:cancel', {});
  }

  public startQueueNow() {
    this.send('queue:start_now', {});
  }

  public challengeDuel(toUid: string | null, mapId: MapId) {
    this.send(toUid ? 'duel:challenge' : 'duel:create_code', { toUid, mapId });
  }

  public acceptDuel(code: string) {
    this.send('duel:accept', { code });
  }

  public declineDuel(code: string) {
    this.send('duel:decline', { code });
  }

  public leaveMatch() {
    this.send('match:leave', {});
  }
}

export const onlineClient = new OnlineClient();
