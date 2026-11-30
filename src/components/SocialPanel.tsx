import {
  Check,
  Copy,
  MessageSquare,
  Search,
  Send,
  Swords,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CustomMatchConfig,
  DirectMessageDoc,
  FriendshipDoc,
  MAP_PRESETS,
  MapId,
  MatchStartStyle,
  PartyRoomState,
  PublicPlayer,
  QueueType,
  TeamMode,
  UserAccount,
  getPresetTeamSizes,
  getRankInfo,
  getTeamModeLabel,
} from '../game/types';
import { LiveDmEvent, OnlineUserPresence } from '../network/onlineClient';

interface SocialPanelProps {
  initialTab?: 'friends' | 'chat' | 'party' | 'duel';
  account: UserAccount;
  isGuest: boolean;
  wsConnected: boolean;
  onlineUsers: OnlineUserPresence[];
  friendships: FriendshipDoc[];
  selectedFriendUid: string | null;
  dmMessages: DirectMessageDoc[];
  liveDms: LiveDmEvent[];
  party: PartyRoomState | null;
  activeDuelCode: string | null;
  selectedMap: MapId;
  onSelectFriendChat: (uid: string) => void;
  onSearchPlayers: (keyword: string) => Promise<PublicPlayer[]>;
  onSendFriendRequest: (target: PublicPlayer) => Promise<void>;
  onAcceptFriend: (pairId: string, requesterUid: string) => Promise<void>;
  onRemoveFriend: (pairId: string) => Promise<void>;
  onSendDm: (recipientUid: string, text: string) => Promise<void>;
  onCreateParty: (
    teamMode: TeamMode,
    queueType: QueueType,
    mapId: MapId,
    custom?: Partial<CustomMatchConfig>
  ) => void;
  onJoinParty: (code: string) => void;
  onLeaveParty: () => void;
  onSwitchPartyTeam: (teamSide: 0 | 1, targetUid?: string) => void;
  onInviteToParty: (toUid: string) => void;
  onUpdatePartyConfig: (
    cfg: Partial<
      Pick<
        PartyRoomState,
        'teamMode' | 'queueType' | 'mapId' | 'teamASize' | 'teamBSize' | 'allowAi' | 'startStyle' | 'startingArmor'
      >
    >
  ) => void;
  onSendPartyChat: (text: string) => void;
  onLaunchPartyMatch: () => void;
  onChallengeDuel: (toUid: string | null, mapId: MapId) => void;
  onJoinDuelCode: (code: string) => void;
  onClose: () => void;
}

export function SocialPanel({
  initialTab = 'friends',
  account,
  isGuest,
  wsConnected,
  onlineUsers,
  friendships,
  selectedFriendUid,
  dmMessages,
  liveDms,
  party,
  activeDuelCode,
  selectedMap,
  onSelectFriendChat,
  onSearchPlayers,
  onSendFriendRequest,
  onAcceptFriend,
  onRemoveFriend,
  onSendDm,
  onCreateParty,
  onJoinParty,
  onLeaveParty,
  onSwitchPartyTeam,
  onInviteToParty,
  onUpdatePartyConfig,
  onSendPartyChat,
  onLaunchPartyMatch,
  onChallengeDuel,
  onJoinDuelCode,
  onClose,
}: SocialPanelProps) {
  const [tab, setTab] = useState<'friends' | 'chat' | 'party' | 'duel'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PublicPlayer[]>([]);
  const [searching, setSearching] = useState(false);
  const [dmInput, setDmInput] = useState('');
  const [partyJoinCode, setPartyJoinCode] = useState('');
  const [partyChatInput, setPartyChatInput] = useState('');
  const [duelMapId, setDuelMapId] = useState<MapId>(selectedMap);
  const [duelJoinCode, setDuelJoinCode] = useState('');
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Pre-creation Custom Room builder state
  const [draftTeamMode, setDraftTeamMode] = useState<TeamMode>('10v10');
  const [draftTeamA, setDraftTeamA] = useState<number>(10);
  const [draftTeamB, setDraftTeamB] = useState<number>(10);
  const [draftAllowAi, setDraftAllowAi] = useState<boolean>(false);
  const [draftStartStyle, setDraftStartStyle] = useState<MatchStartStyle>('arena');
  const [draftStartingArmor, setDraftStartingArmor] = useState<0 | 1 | 2 | 3>(2);
  const [draftMapId, setDraftMapId] = useState<MapId>(selectedMap);
  const [draftQueueType, setDraftQueueType] = useState<QueueType>('classic');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!isGuest && tab === 'friends' && searchResults.length === 0) {
      void handleSearch('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const handleSearch = async (kw: string) => {
    if (isGuest) return;
    setSearching(true);
    try {
      const list = await onSearchPlayers(kw);
      setSearchResults(list);
    } finally {
      setSearching(false);
    }
  };

  const acceptedFriends = friendships
    .filter((f) => f.status === 'accepted')
    .map((f) => {
      const otherUid = f.users.find((u) => u !== account.uid) || '';
      const otherName = f.requesterId === account.uid ? f.recipientName : f.requesterName;
      const presence = onlineUsers.find((u) => u.uid === otherUid) || null;
      return { pairId: f.id, uid: otherUid, name: otherName, presence };
    });

  const pendingIncoming = friendships.filter(
    (f) => f.status === 'pending' && f.recipientId === account.uid
  );
  const pendingOutgoing = friendships.filter(
    (f) => f.status === 'pending' && f.requesterId === account.uid
  );

  const selectedFriend = acceptedFriends.find((f) => f.uid === selectedFriendUid) || null;

  // Combine Firestore messages & instant WebSocket DMs for selected friend
  const combinedDms = (() => {
    if (!selectedFriendUid) return [];
    const seen = new Set<string>();
    const merged: { id: string; senderId: string; senderName: string; text: string; ts: number }[] = [];
    for (const m of dmMessages) {
      seen.add(`${m.senderId}:${m.text}`);
      merged.push({
        id: m.id,
        senderId: m.senderId,
        senderName: m.senderName,
        text: m.text,
        ts: m.createdAtMs,
      });
    }
    for (const l of liveDms) {
      const isRelevant =
        (l.senderId === account.uid && l.recipientId === selectedFriendUid) ||
        (l.senderId === selectedFriendUid && l.recipientId === account.uid);
      if (!isRelevant) continue;
      const key = `${l.senderId}:${l.text}`;
      if (!seen.has(key)) {
        merged.push({
          id: l.id,
          senderId: l.senderId,
          senderName: l.senderName,
          text: l.text,
          ts: l.ts,
        });
      }
    }
    return merged.sort((a, b) => a.ts - b.ts);
  })();

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedText(code);
    window.setTimeout(() => setCopiedText(null), 1500);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0E14]/90 p-4">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-2xl border border-white/15 bg-[#111622] shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('friends')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'friends' ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Tìm Bạn & Bạn Bè ({acceptedFriends.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('chat')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'chat' ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Trò Chuyện</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('party')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'party' ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Phòng Tùy Chỉnh / Đội</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('duel')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'duel' ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <Swords className="h-3.5 w-3.5" />
              <span>Solo 1v1 Bạn Bè</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Đóng Bảng Xã Hội"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {!wsConnected && (
            <div className="mb-4 rounded-xl border border-amber-400/40 bg-amber-500/12 px-4 py-2 text-xs text-amber-200">
              Đang kết nối máy chủ trực tuyến... Tính năng Lập Đội, Solo 1v1 và Trò Chuyện Thời Gian Thực sẽ sẵn sàng ngay khi kết nối hoàn tất.
            </div>
          )}

          {/* TAB 1: SEARCH & FRIENDS */}
          {tab === 'friends' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Left: Search Accounts */}
              <div className="space-y-3">
                <div className="text-xs font-bold tracking-wide text-slate-300">
                  TÌM KIẾM TÀI KHOẢN (THEO TÊN HOẶC #TAG)
                </div>

                {isGuest ? (
                  <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-4 text-xs text-slate-400">
                    Bạn đang dùng tài khoản Khách. Đăng nhập bằng Google để tìm kiếm, kết bạn và lưu danh sách bạn bè dài lâu.
                  </div>
                ) : (
                  <>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSearch(searchQuery);
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Nhập tên hoặc #1234..."
                        className="flex-1 rounded-xl border border-white/15 bg-[#0B0E14] px-3.5 py-2 text-xs text-white outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        disabled={searching}
                        className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {searching ? 'Đang tìm...' : 'Tìm Kiếm'}
                      </button>
                    </form>

                    <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                      {searchResults.length === 0 ? (
                        <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-4 text-center text-xs text-slate-400">
                          Chưa có người chơi nào khớp từ khóa.
                        </div>
                      ) : (
                        searchResults.map((player) => {
                          const existing = friendships.find((f) => f.users.includes(player.uid));
                          const rank = getRankInfo(player.rankPoints);
                          return (
                            <div
                              key={player.uid}
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B0E14]/90 p-3"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="h-8 w-8 shrink-0 rounded-lg border border-white/20"
                                  style={{ backgroundColor: player.avatarColor }}
                                />
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-bold text-white">
                                    {player.displayName}{' '}
                                    <span className="font-mono-hud text-amber-400">#{player.tag}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {rank.tierName} {rank.division} · {player.wins} Thắng
                                  </div>
                                </div>
                              </div>

                              {existing ? (
                                <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 whitespace-nowrap shrink-0">
                                  {existing.status === 'accepted' ? 'Đã Kết Bạn' : 'Đang Chờ'}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void onSendFriendRequest(player)}
                                  className="flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  <UserPlus className="h-3.5 w-3.5" />
                                  <span>Kết Bạn</span>
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Right: Pending + Accepted Friends + Online Players */}
              <div className="space-y-4">
                {pendingIncoming.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-amber-400">
                      LỜI MỜI KẾT BẠN ({pendingIncoming.length})
                    </div>
                    {pendingIncoming.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3"
                      >
                        <span className="text-xs font-bold text-white truncate">{req.requesterName}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void onAcceptFriend(req.id, req.requesterId)}
                            className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                          >
                            Đồng Ý
                          </button>
                          <button
                            type="button"
                            onClick={() => void onRemoveFriend(req.id)}
                            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                          >
                            Từ Chối
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {pendingOutgoing.length > 0 && (
                  <div className="text-[11px] text-slate-400">
                    Đang chờ phản hồi: {pendingOutgoing.map((f) => f.recipientName).join(', ')}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-300">
                    DANH SÁCH BẠN BÈ ({acceptedFriends.length})
                  </div>
                  {acceptedFriends.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-4 text-xs text-slate-400">
                      Chưa có bạn bè nào. Hãy tìm kiếm người chơi bên trái để kết bạn!
                    </div>
                  ) : (
                    acceptedFriends.map((f) => (
                      <div
                        key={f.uid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B0E14]/90 p-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-white truncate">
                            <UserCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            <span className="truncate">{f.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {f.presence
                              ? f.presence.status === 'in_match'
                                ? 'Đang Trong Trận'
                                : f.presence.status === 'queue'
                                ? 'Đang Tìm Trận'
                                : 'Đang Trực Tuyến'
                              : 'Ngoại Tuyến'}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectFriendChat(f.uid);
                              setTab('chat');
                            }}
                            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400/60 cursor-pointer whitespace-nowrap"
                          >
                            Nhắn Tin
                          </button>
                          {f.presence && (
                            <>
                              <button
                                type="button"
                                onClick={() => onInviteToParty(f.uid)}
                                className="rounded-lg bg-sky-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
                              >
                                Mời Đội
                              </button>
                              <button
                                type="button"
                                onClick={() => onChallengeDuel(f.uid, duelMapId)}
                                className="rounded-lg bg-rose-500 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-400 cursor-pointer whitespace-nowrap"
                              >
                                1v1
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Live Lobby Presence for Quick Party / Duel */}
                {onlineUsers.filter((u) => u.uid !== account.uid).length > 0 && (
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <div className="text-xs font-bold text-sky-300">
                      NGƯỜI CHƠI ĐANG ONLINE ({onlineUsers.filter((u) => u.uid !== account.uid).length})
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {onlineUsers
                        .filter((u) => u.uid !== account.uid)
                        .map((u) => (
                          <div
                            key={u.uid}
                            className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0B0E14]/70 px-3 py-2 text-xs"
                          >
                            <span className="truncate font-semibold text-slate-200">
                              {u.displayName} <span className="text-amber-400 font-mono-hud">#{u.tag}</span>
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onInviteToParty(u.uid)}
                                className="rounded-md bg-sky-500/20 border border-sky-400/40 px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/30 cursor-pointer"
                              >
                                Mời Đội
                              </button>
                              <button
                                type="button"
                                onClick={() => onChallengeDuel(u.uid, duelMapId)}
                                className="rounded-md bg-rose-500/20 border border-rose-400/40 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                              >
                                Solo 1v1
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: 1V1 CHAT */}
          {tab === 'chat' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[400px]">
              <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-3 space-y-2 overflow-y-auto">
                <div className="text-xs font-bold text-slate-400">CHỌN BẠN ĐỂ NHẮN</div>
                {acceptedFriends.length === 0 ? (
                  <div className="text-xs text-slate-500">Chưa có bạn bè.</div>
                ) : (
                  acceptedFriends.map((f) => (
                    <button
                      key={f.uid}
                      type="button"
                      onClick={() => onSelectFriendChat(f.uid)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold cursor-pointer ${
                        selectedFriendUid === f.uid
                          ? 'border-amber-400 bg-amber-500/18 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span className="truncate">{f.name}</span>
                      <span className="text-[10px] text-emerald-400 shrink-0">
                        {f.presence ? 'Online' : 'Offline'}
                      </span>
                    </button>
                  ))
                )}
              </div>

              <div className="md:col-span-2 flex flex-col rounded-xl border border-white/10 bg-[#0B0E14] overflow-hidden">
                <div className="border-b border-white/10 px-4 py-2.5 text-xs font-bold text-white">
                  {selectedFriend ? `Trò chuyện với ${selectedFriend.name}` : 'Chọn một người bạn bên trái'}
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                  {!selectedFriend ? (
                    <div className="text-center text-xs text-slate-500 mt-12">
                      Hãy chọn bạn bè để bắt đầu trò chuyện.
                    </div>
                  ) : combinedDms.length === 0 ? (
                    <div className="text-center text-xs text-slate-500 mt-12">
                      Chưa có tin nhắn nào. Gửi lời chào ngay!
                    </div>
                  ) : (
                    combinedDms.map((m) => {
                      const isMe = m.senderId === account.uid;
                      return (
                        <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                          <div
                            className={`max-w-[78%] rounded-xl px-3 py-2 text-xs ${
                              isMe
                                ? 'bg-amber-500 text-slate-950 font-medium'
                                : 'bg-white/10 text-slate-100'
                            }`}
                          >
                            {m.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {selectedFriend && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!dmInput.trim()) return;
                      void onSendDm(selectedFriend.uid, dmInput);
                      setDmInput('');
                    }}
                    className="flex gap-2 border-t border-white/10 p-3"
                  >
                    <input
                      type="text"
                      maxLength={280}
                      value={dmInput}
                      onChange={(e) => setDmInput(e.target.value)}
                      placeholder="Nhập tin nhắn..."
                      className="flex-1 rounded-xl border border-white/15 bg-[#111622] px-3.5 py-2 text-xs text-white outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Gửi</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: CUSTOM TEAM ROOM & PARTY */}
          {tab === 'party' && (
            <div className="space-y-4">
              {!party ? (
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                  {/* Left: Quick Presets + Full Custom Match Builder */}
                  <div className="lg:col-span-3 rounded-xl border border-white/12 bg-[#0B0E14] p-4 space-y-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        TẠO PHÒNG ĐẤU ĐỘI & TÙY CHỈNH
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        Tạo phòng riêng để đấu 10v10 không AI, thử thách 2v10, hoặc tự chỉnh số người hai phe (1–10 người/phe) và chọn đội A / B tự do.
                      </p>
                    </div>

                    {/* Quick Launch Presets */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-amber-300">TẠO NHANH CHẾ ĐỘ PHỔ BIẾN</div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onCreateParty('10v10', 'classic', draftMapId, {
                              teamASize: 10,
                              teamBSize: 10,
                              allowAi: false,
                              startStyle: 'arena',
                              startingArmor: 2,
                            })
                          }
                          className="rounded-xl border border-rose-400/50 bg-rose-500/18 px-3 py-2 text-left hover:bg-rose-500/28 cursor-pointer"
                        >
                          <div className="text-xs font-bold text-white">10v10 (Không AI)</div>
                          <div className="text-[10px] text-rose-200">Chỉ người thật đấu nhau</div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateParty('10v10', 'classic', draftMapId, {
                              teamASize: 10,
                              teamBSize: 10,
                              allowAi: true,
                              startStyle: 'plane',
                              startingArmor: 0,
                            })
                          }
                          className="rounded-xl border border-sky-400/50 bg-sky-500/18 px-3 py-2 text-left hover:bg-sky-500/28 cursor-pointer"
                        >
                          <div className="text-xs font-bold text-white">10v10 (+AI Bù)</div>
                          <div className="text-[10px] text-sky-200">Đủ 20 người cả Bot</div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateParty('2v10', 'classic', draftMapId, {
                              teamASize: 2,
                              teamBSize: 10,
                              allowAi: true,
                              startStyle: 'arena',
                              startingArmor: 2,
                            })
                          }
                          className="rounded-xl border border-amber-400/50 bg-amber-500/18 px-3 py-2 text-left hover:bg-amber-500/28 cursor-pointer"
                        >
                          <div className="text-xs font-bold text-white">Thử Thách 2v10</div>
                          <div className="text-[10px] text-amber-200">2 người chấp 10 địch</div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateParty('5v5', 'classic', draftMapId, {
                              teamASize: 5,
                              teamBSize: 5,
                              allowAi: true,
                              startStyle: 'arena',
                              startingArmor: 1,
                            })
                          }
                          className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-left hover:border-amber-400/50 cursor-pointer"
                        >
                          <div className="text-xs font-bold text-white">Đấu Đội 5v5</div>
                          <div className="text-[10px] text-slate-400">Đấu trường 5 vs 5</div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateParty('squad', 'classic', draftMapId, {
                              teamASize: 4,
                              teamBSize: 4,
                              allowAi: true,
                              startStyle: 'arena',
                              startingArmor: 1,
                            })
                          }
                          className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-left hover:border-amber-400/50 cursor-pointer"
                        >
                          <div className="text-xs font-bold text-white">Đấu Đội 4v4</div>
                          <div className="text-[10px] text-slate-400">Tử chiến 4 vs 4</div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateParty('1v500', 'classic', draftMapId, {
                              teamASize: 1,
                              teamBSize: 500,
                              allowAi: true,
                              startStyle: 'arena',
                              startingArmor: 3,
                            })
                          }
                          className="rounded-xl border border-rose-500/70 bg-rose-600/25 px-3 py-2 text-left hover:bg-rose-600/35 cursor-pointer"
                        >
                          <div className="text-xs font-bold text-white">Sinh Tồn 1v500</div>
                          <div className="text-[10px] text-rose-200">1 mình cân 500 địch!</div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateParty('500v500', 'classic', draftMapId, {
                              teamASize: 500,
                              teamBSize: 500,
                              allowAi: true,
                              startStyle: 'arena',
                              startingArmor: 3,
                            })
                          }
                          className="rounded-xl border border-amber-400/75 bg-gradient-to-br from-sky-600/30 via-slate-900/60 to-rose-600/30 px-3 py-2 text-left hover:brightness-125 cursor-pointer"
                        >
                          <div className="text-xs font-bold text-white">Đại Chiến 500v500</div>
                          <div className="text-[10px] text-amber-200">1.000 chiến binh cùng lúc!</div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateParty('2v2', 'classic', draftMapId, {
                              teamASize: 2,
                              teamBSize: 2,
                              allowAi: false,
                              startStyle: 'arena',
                              startingArmor: 2,
                            })
                          }
                          className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-left hover:border-amber-400/50 cursor-pointer"
                        >
                          <div className="text-xs font-bold text-white">2v2 (Không AI)</div>
                          <div className="text-[10px] text-slate-400">2 đấu 2 người thật</div>
                        </button>
                      </div>
                    </div>

                    {/* Custom Configurator before creating */}
                    <div className="border-t border-white/10 pt-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-300">
                          TÙY CHỈNH THÔNG SỐ PHÒNG RIÊNG
                        </span>
                        <span className="text-[11px] font-bold text-amber-400">
                          {getTeamModeLabel(draftTeamMode, draftTeamA, draftTeamB)}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1">
                        {(
                          [
                            { id: '2v2', label: '2v2' },
                            { id: 'squad', label: '4v4' },
                            { id: '5v5', label: '5v5' },
                            { id: '10v10', label: '10v10' },
                            { id: '2v10', label: '2v10' },
                            { id: '1v500', label: '1v500' },
                            { id: '500v500', label: '500v500' },
                            { id: 'custom', label: 'Tự' },
                          ] as { id: TeamMode; label: string }[]
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setDraftTeamMode(m.id);
                              if (m.id !== 'custom') {
                                const sz = getPresetTeamSizes(m.id);
                                setDraftTeamA(sz.teamASize);
                                setDraftTeamB(sz.teamBSize);
                                if (m.id === '1v500' || m.id === '500v500') {
                                  setDraftAllowAi(true);
                                  setDraftStartStyle('arena');
                                  setDraftStartingArmor(3);
                                }
                              }
                            }}
                            className={`rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                              draftTeamMode === m.id
                                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                                : 'border-white/10 bg-white/5 text-slate-300'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center justify-between rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-2">
                          <span className="text-xs font-bold text-sky-300">Quân Đội A</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setDraftTeamMode('custom');
                                setDraftTeamA((v) => Math.max(1, v - (v > 20 ? 10 : 1)));
                              }}
                              className="h-6 w-6 rounded bg-white/10 font-bold text-white hover:bg-white/20 cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-8 text-center font-mono-hud text-sm font-bold text-white">
                              {draftTeamA}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setDraftTeamMode('custom');
                                setDraftTeamA((v) => Math.min(500, v + (v >= 20 ? 10 : 1)));
                              }}
                              className="h-6 w-6 rounded bg-white/10 font-bold text-white hover:bg-white/20 cursor-pointer"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDraftTeamMode('custom');
                                setDraftTeamA(500);
                              }}
                              className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/40 cursor-pointer"
                            >
                              500
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2">
                          <span className="text-xs font-bold text-rose-300">Quân Đội B</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setDraftTeamMode('custom');
                                setDraftTeamB((v) => Math.max(1, v - (v > 20 ? 10 : 1)));
                              }}
                              className="h-6 w-6 rounded bg-white/10 font-bold text-white hover:bg-white/20 cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-8 text-center font-mono-hud text-sm font-bold text-white">
                              {draftTeamB}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setDraftTeamMode('custom');
                                setDraftTeamB((v) => Math.min(500, v + (v >= 20 ? 10 : 1)));
                              }}
                              className="h-6 w-6 rounded bg-white/10 font-bold text-white hover:bg-white/20 cursor-pointer"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDraftTeamMode('custom');
                                setDraftTeamB(500);
                              }}
                              className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/40 cursor-pointer"
                            >
                              500
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setDraftAllowAi((v) => !v)}
                          className={`rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                            !draftAllowAi
                              ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                              : 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {!draftAllowAi ? 'Không AI (Chỉ người thật)' : 'Có AI (Tự bù đủ quân)'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftStartStyle((s) => (s === 'arena' ? 'plane' : 'arena'))
                          }
                          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/50 cursor-pointer"
                        >
                          {draftStartStyle === 'arena' ? 'Vào Đấu Trường Ngay' : 'Nhảy Dù Từ Máy Bay'}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-1">
                          {([0, 1, 2, 3] as const).map((lv) => (
                            <button
                              key={lv}
                              type="button"
                              onClick={() => setDraftStartingArmor(lv)}
                              className={`flex-1 rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                                draftStartingArmor === lv
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                  : 'border-white/10 bg-white/5 text-slate-300'
                              }`}
                            >
                              {lv === 0 ? 'Ko Giáp' : `Giáp ${lv}`}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDraftQueueType('classic')}
                            className={`flex-1 rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                              draftQueueType === 'classic'
                                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                : 'border-white/10 bg-white/5 text-slate-300'
                            }`}
                          >
                            Thường
                          </button>
                          <button
                            type="button"
                            onClick={() => setDraftQueueType('ranked')}
                            className={`flex-1 rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                              draftQueueType === 'ranked'
                                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                : 'border-white/10 bg-white/5 text-slate-300'
                            }`}
                          >
                            Hạng
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {MAP_PRESETS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setDraftMapId(m.id)}
                            className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold truncate cursor-pointer ${
                              draftMapId === m.id
                                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                                : 'border-white/10 bg-white/5 text-slate-300'
                            }`}
                          >
                            {m.name}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onCreateParty(draftTeamMode, draftQueueType, draftMapId, {
                            teamASize: draftTeamA,
                            teamBSize: draftTeamB,
                            allowAi: draftAllowAi,
                            startStyle: draftStartStyle,
                            startingArmor: draftStartingArmor,
                          })
                        }
                        className="w-full rounded-xl bg-amber-500 py-3 font-display text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                      >
                        TẠO PHÒNG {draftTeamA}v{draftTeamB}{' '}
                        {draftAllowAi ? '(CÓ BÙ AI)' : '(KHÔNG AI)'}
                      </button>
                    </div>
                  </div>

                  {/* Right: Join Room by Code */}
                  <div className="lg:col-span-2 rounded-xl border border-white/12 bg-[#0B0E14] p-5 space-y-4">
                    <div className="space-y-2">
                      <h3 className="font-display text-base font-bold text-white">
                        THAM GIA PHÒNG BẰNG MÃ
                      </h3>
                      <p className="text-xs text-slate-400">
                        Nhập mã phòng (ví dụ: FZ-1234) để vào chung phòng với bạn bè và chọn phe Đội A hoặc Đội B.
                      </p>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!partyJoinCode.trim()) return;
                        onJoinParty(partyJoinCode.trim());
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={partyJoinCode}
                        onChange={(e) => setPartyJoinCode(e.target.value.toUpperCase())}
                        placeholder="FZ-1234"
                        className="flex-1 rounded-xl border border-white/15 bg-[#111622] px-3.5 py-2.5 font-mono-hud text-sm text-white outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Vào Phòng
                      </button>
                    </form>

                    <div className="rounded-xl border border-white/10 bg-[#111622]/80 p-3.5 text-xs text-slate-300 space-y-1.5">
                      <div className="font-bold text-amber-300">Mẹo chơi nhiều người:</div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        • Khi tắt AI, phòng sẽ chỉ dùng người thật — cần ít nhất 1 người ở Đội A và 1 người ở Đội B để bắt đầu trận.
                      </p>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        • Bạn có thể chuyển phe qua lại giữa Đội A và Đội B hoặc mời người chơi đang online vào ngay trong phòng!
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                (() => {
                  const isLeader = party.leaderUid === account.uid;
                  const teamAMembers = party.members.filter((m) => (m.teamSide ?? 0) === 0);
                  const teamBMembers = party.members.filter((m) => (m.teamSide ?? 0) === 1);
                  const myMember = party.members.find((m) => m.uid === account.uid);
                  const mySide = myMember?.teamSide ?? 0;
                  const teamAAi = party.allowAi ? Math.max(0, party.teamASize - teamAMembers.length) : 0;
                  const teamBAi = party.allowAi ? Math.max(0, party.teamBSize - teamBMembers.length) : 0;
                  const cannotLaunchNoAi = !party.allowAi && (teamAMembers.length === 0 || teamBMembers.length === 0);

                  return (
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                      {/* Left: Room Info + Leader Custom Controls */}
                      <div className="lg:col-span-2 rounded-xl border border-white/12 bg-[#0B0E14] p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[11px] text-slate-400">
                              PHÒNG {party.teamASize}v{party.teamBSize} ·{' '}
                              <span className={party.allowAi ? 'text-emerald-300' : 'text-rose-300'}>
                                {party.allowAi ? 'CÓ BÙ AI' : 'KHÔNG AI'}
                              </span>
                            </div>
                            <div className="font-display text-xl font-bold text-amber-400">{party.code}</div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copyCode(party.code)}
                              className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:border-amber-400/60 cursor-pointer"
                            >
                              {copiedText === party.code ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>{copiedText === party.code ? 'Đã chép' : 'Chép'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={onLeaveParty}
                              className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer"
                            >
                              Rời
                            </button>
                          </div>
                        </div>

                        {isLeader ? (
                          <div className="space-y-2.5 border-t border-white/10 pt-3">
                            <div className="grid grid-cols-4 gap-1">
                              {(
                                [
                                  { id: '2v2', label: '2v2' },
                                  { id: 'squad', label: '4v4' },
                                  { id: '5v5', label: '5v5' },
                                  { id: '10v10', label: '10v10' },
                                  { id: '2v10', label: '2v10' },
                                  { id: '1v500', label: '1v500' },
                                  { id: '500v500', label: '500v500' },
                                  { id: 'custom', label: 'Tự' },
                                ] as { id: TeamMode; label: string }[]
                              ).map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => onUpdatePartyConfig({ teamMode: m.id })}
                                  className={`rounded-lg border py-1 text-[10px] font-bold cursor-pointer ${
                                    party.teamMode === m.id
                                      ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                                      : 'border-white/10 bg-white/5 text-slate-300'
                                  }`}
                                >
                                  {m.label}
                                </button>
                              ))}
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                              <div className="flex items-center justify-between rounded-lg border border-sky-400/30 bg-sky-500/10 px-2 py-1.5">
                                <span className="text-[11px] font-bold text-sky-300">Đội A</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdatePartyConfig({
                                        teamMode: 'custom',
                                        teamASize: Math.max(1, party.teamASize - (party.teamASize > 20 ? 10 : 1)),
                                        teamBSize: party.teamBSize,
                                      })
                                    }
                                    className="h-5 w-5 rounded bg-white/10 text-xs font-bold text-white cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="w-7 text-center font-mono-hud text-xs font-bold text-white">
                                    {party.teamASize}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdatePartyConfig({
                                        teamMode: 'custom',
                                        teamASize: Math.min(500, party.teamASize + (party.teamASize >= 20 ? 10 : 1)),
                                        teamBSize: party.teamBSize,
                                      })
                                    }
                                    className="h-5 w-5 rounded bg-white/10 text-xs font-bold text-white cursor-pointer"
                                  >
                                    +
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdatePartyConfig({
                                        teamMode: 'custom',
                                        teamASize: 500,
                                        teamBSize: party.teamBSize,
                                      })
                                    }
                                    className="rounded bg-sky-500/25 px-1 py-0.5 text-[9px] font-bold text-sky-200 cursor-pointer"
                                  >
                                    500
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center justify-between rounded-lg border border-rose-400/30 bg-rose-500/10 px-2 py-1.5">
                                <span className="text-[11px] font-bold text-rose-300">Đội B</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdatePartyConfig({
                                        teamMode: 'custom',
                                        teamASize: party.teamASize,
                                        teamBSize: Math.max(1, party.teamBSize - (party.teamBSize > 20 ? 10 : 1)),
                                      })
                                    }
                                    className="h-5 w-5 rounded bg-white/10 text-xs font-bold text-white cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="w-7 text-center font-mono-hud text-xs font-bold text-white">
                                    {party.teamBSize}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdatePartyConfig({
                                        teamMode: 'custom',
                                        teamASize: party.teamASize,
                                        teamBSize: Math.min(500, party.teamBSize + (party.teamBSize >= 20 ? 10 : 1)),
                                      })
                                    }
                                    className="h-5 w-5 rounded bg-white/10 text-xs font-bold text-white cursor-pointer"
                                  >
                                    +
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdatePartyConfig({
                                        teamMode: 'custom',
                                        teamASize: party.teamASize,
                                        teamBSize: 500,
                                      })
                                    }
                                    className="rounded bg-rose-500/25 px-1 py-0.5 text-[9px] font-bold text-rose-200 cursor-pointer"
                                  >
                                    500
                                  </button>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => onUpdatePartyConfig({ allowAi: !party.allowAi })}
                                className={`rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                                  !party.allowAi
                                    ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                                    : 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                {!party.allowAi ? 'Không AI (0 Bot)' : 'Bù AI Đủ Quân'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdatePartyConfig({
                                    startStyle: party.startStyle === 'arena' ? 'plane' : 'arena',
                                  })
                                }
                                className="rounded-lg border border-white/15 bg-white/5 py-1.5 text-[11px] font-bold text-slate-200 cursor-pointer"
                              >
                                {party.startStyle === 'arena' ? 'Đấu Trường' : 'Nhảy Dù'}
                              </button>
                            </div>

                            <div className="grid grid-cols-4 gap-1">
                              {([0, 1, 2, 3] as const).map((lv) => (
                                <button
                                  key={lv}
                                  type="button"
                                  onClick={() => onUpdatePartyConfig({ startingArmor: lv })}
                                  className={`rounded-lg border py-1 text-[10px] font-bold cursor-pointer ${
                                    party.startingArmor === lv
                                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                      : 'border-white/10 bg-white/5 text-slate-300'
                                  }`}
                                >
                                  {lv === 0 ? 'Ko Giáp' : `Giáp Lv.${lv}`}
                                </button>
                              ))}
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => onUpdatePartyConfig({ queueType: 'classic' })}
                                className={`rounded-lg border py-1 text-[11px] font-bold cursor-pointer ${
                                  party.queueType === 'classic'
                                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                    : 'border-white/10 bg-white/5 text-slate-300'
                                }`}
                              >
                                Đấu Thường
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdatePartyConfig({ queueType: 'ranked' })}
                                className={`rounded-lg border py-1 text-[11px] font-bold cursor-pointer ${
                                  party.queueType === 'ranked'
                                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                    : 'border-white/10 bg-white/5 text-slate-300'
                                }`}
                              >
                                Đấu Hạng
                              </button>
                            </div>

                            <div className="grid grid-cols-3 gap-1">
                              {MAP_PRESETS.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => onUpdatePartyConfig({ mapId: m.id })}
                                  className={`rounded-lg border px-1.5 py-1 text-[10px] font-semibold truncate cursor-pointer ${
                                    party.mapId === m.id
                                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                                      : 'border-white/10 bg-white/5 text-slate-300'
                                  }`}
                                >
                                  {m.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-[11px] text-slate-300 space-y-1">
                            <div>
                              Chế độ:{' '}
                              <span className="font-bold text-white">
                                {party.teamASize}v{party.teamBSize} ({party.allowAi ? 'Có bù AI' : 'Không AI'})
                              </span>
                            </div>
                            <div>
                              Kiểu vào:{' '}
                              <span className="font-bold text-amber-300">
                                {party.startStyle === 'arena' ? 'Đấu Trường' : 'Nhảy Dù'}
                              </span>{' '}
                              · Giáp Lv.{party.startingArmor}
                            </div>
                          </div>
                        )}

                        {isLeader ? (
                          <div className="space-y-1.5">
                            <button
                              type="button"
                              onClick={onLaunchPartyMatch}
                              disabled={cannotLaunchNoAi}
                              className={`w-full rounded-xl py-3 font-display text-sm font-bold cursor-pointer ${
                                cannotLaunchNoAi
                                  ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              }`}
                            >
                              {party.allowAi
                                ? `BẮT ĐẦU ${party.teamASize}v${party.teamBSize} (+${teamAAi + teamBAi} AI)`
                                : `BẮT ĐẦU ${party.teamASize}v${party.teamBSize} (KHÔNG AI)`}
                            </button>
                            {cannotLaunchNoAi && (
                              <div className="text-center text-[11px] text-rose-300">
                                Cần ít nhất 1 người ở Đội A và 1 người ở Đội B để đấu Không AI!
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-white/10 bg-white/5 py-2.5 text-center text-xs text-slate-300">
                            Đang chờ Chủ Phòng bắt đầu trận...
                          </div>
                        )}
                      </div>

                      {/* Right: 2-Team Roster (Đội A vs Đội B) + Invites + Room Chat */}
                      <div className="lg:col-span-3 space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          {/* Team A Column */}
                          <div className="rounded-xl border border-sky-400/35 bg-[#0B0E14] p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-sky-300">
                                  ĐỘI A ({teamAMembers.length}/{party.teamASize})
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {party.allowAi ? `+${teamAAi} AI bù thiếu` : 'Chỉ người thật'}
                                </div>
                              </div>
                              {mySide !== 0 && teamAMembers.length < party.teamASize && (
                                <button
                                  type="button"
                                  onClick={() => onSwitchPartyTeam(0)}
                                  className="rounded-lg bg-sky-500 px-2 py-1 text-[10px] font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                                >
                                  Vào Đội A
                                </button>
                              )}
                            </div>
                            <div className="space-y-1 max-h-36 overflow-y-auto">
                              {teamAMembers.length === 0 ? (
                                <div className="rounded-lg border border-dashed border-white/10 py-3 text-center text-[11px] text-slate-500">
                                  Trống
                                </div>
                              ) : (
                                teamAMembers.map((m) => (
                                  <div
                                    key={m.uid}
                                    className="flex items-center justify-between gap-1 rounded-lg border border-sky-400/20 bg-sky-500/8 px-2.5 py-1.5 text-[11px]"
                                  >
                                    <span className="truncate font-bold text-white">
                                      {m.displayName}
                                      {m.uid === party.leaderUid ? ' ★' : ''}
                                    </span>
                                    {isLeader && teamBMembers.length < party.teamBSize && (
                                      <button
                                        type="button"
                                        title="Chuyển sang Đội B"
                                        onClick={() => onSwitchPartyTeam(1, m.uid)}
                                        className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-rose-500/40 cursor-pointer shrink-0"
                                      >
                                        → B
                                      </button>
                                    )}
                                  </div>
                                ))
                              )}
                            </div>
                          </div>

                          {/* Team B Column */}
                          <div className="rounded-xl border border-rose-400/35 bg-[#0B0E14] p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-rose-300">
                                  ĐỘI B ({teamBMembers.length}/{party.teamBSize})
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {party.allowAi ? `+${teamBAi} AI bù thiếu` : 'Chỉ người thật'}
                                </div>
                              </div>
                              {mySide !== 1 && teamBMembers.length < party.teamBSize && (
                                <button
                                  type="button"
                                  onClick={() => onSwitchPartyTeam(1)}
                                  className="rounded-lg bg-rose-500 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-400 cursor-pointer"
                                >
                                  Vào Đội B
                                </button>
                              )}
                            </div>
                            <div className="space-y-1 max-h-36 overflow-y-auto">
                              {teamBMembers.length === 0 ? (
                                <div className="rounded-lg border border-dashed border-white/10 py-3 text-center text-[11px] text-slate-500">
                                  Trống
                                </div>
                              ) : (
                                teamBMembers.map((m) => (
                                  <div
                                    key={m.uid}
                                    className="flex items-center justify-between gap-1 rounded-lg border border-rose-400/20 bg-rose-500/8 px-2.5 py-1.5 text-[11px]"
                                  >
                                    <span className="truncate font-bold text-white">
                                      {m.displayName}
                                      {m.uid === party.leaderUid ? ' ★' : ''}
                                    </span>
                                    {isLeader && teamAMembers.length < party.teamASize && (
                                      <button
                                        type="button"
                                        title="Chuyển sang Đội A"
                                        onClick={() => onSwitchPartyTeam(0, m.uid)}
                                        className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-sky-500/40 cursor-pointer shrink-0"
                                      >
                                        A ←
                                      </button>
                                    )}
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Quick Invite Online Players inside room */}
                        {onlineUsers.filter(
                          (u) => u.uid !== account.uid && !party.members.some((m) => m.uid === u.uid)
                        ).length > 0 && (
                          <div className="rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-2">
                            <div className="mb-1.5 text-[10px] font-bold text-sky-300">
                              MỜI NHANH NGƯỜI CHƠI ONLINE VÀO PHÒNG
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {onlineUsers
                                .filter(
                                  (u) => u.uid !== account.uid && !party.members.some((m) => m.uid === u.uid)
                                )
                                .slice(0, 8)
                                .map((u) => (
                                  <button
                                    key={u.uid}
                                    type="button"
                                    onClick={() => onInviteToParty(u.uid)}
                                    className="flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                                  >
                                    <UserPlus className="h-3 w-3" />
                                    <span>{u.displayName}</span>
                                  </button>
                                ))}
                            </div>
                          </div>
                        )}

                        {/* Room Chat */}
                        <div className="flex flex-col rounded-xl border border-white/12 bg-[#0B0E14] h-[185px] overflow-hidden">
                          <div className="border-b border-white/10 px-3 py-2 text-[11px] font-bold text-white">
                            Trò Chuyện Phòng
                          </div>
                          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                            {party.messages.length === 0 ? (
                              <div className="text-center text-[11px] text-slate-500 mt-4">
                                Nhắn tin hoặc chia phe Đội A / Đội B tại đây...
                              </div>
                            ) : (
                              party.messages.map((msg) => (
                                <div key={msg.id} className="text-xs">
                                  <span className="font-bold text-amber-400">{msg.senderName}: </span>
                                  <span className="text-slate-200">{msg.text}</span>
                                </div>
                              ))
                            )}
                          </div>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!partyChatInput.trim()) return;
                              onSendPartyChat(partyChatInput);
                              setPartyChatInput('');
                            }}
                            className="flex gap-2 border-t border-white/10 p-2"
                          >
                            <input
                              type="text"
                              maxLength={240}
                              value={partyChatInput}
                              onChange={(e) => setPartyChatInput(e.target.value)}
                              placeholder="Nhắn tin phòng..."
                              className="flex-1 rounded-lg border border-white/15 bg-[#111622] px-3 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                            />
                            <button
                              type="submit"
                              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                            >
                              Gửi
                            </button>
                          </form>
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          )}

          {/* TAB 4: SOLO 1V1 WITH FRIEND */}
          {tab === 'duel' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-4">
                <div className="mb-2 text-xs font-bold text-slate-300">CHỌN BẢN ĐỒ SOLO 1V1</div>
                <div className="grid grid-cols-3 gap-2">
                  {MAP_PRESETS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDuelMapId(m.id)}
                      className={`rounded-xl border p-2.5 text-left cursor-pointer ${
                        duelMapId === m.id
                          ? 'border-rose-400 bg-rose-500/18 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-display text-xs font-bold">{m.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">{m.subtitle}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-white/12 bg-[#0B0E14] p-4 space-y-3">
                  <div className="font-display text-sm font-bold text-white">
                    TẠO MÃ PHÒNG SOLO 1V1
                  </div>
                  <p className="text-xs text-slate-400">
                    Đấu tay đôi không có AI, đối mặt trực tiếp ngay tại trung tâm bản đồ!
                  </p>
                  <button
                    type="button"
                    onClick={() => onChallengeDuel(null, duelMapId)}
                    className="w-full rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                  >
                    Tạo Mã Phòng 1v1
                  </button>
                  {activeDuelCode && (
                    <div className="flex items-center justify-between rounded-xl border border-rose-400/40 bg-rose-500/12 px-3.5 py-2.5">
                      <div>
                        <div className="text-[10px] text-rose-300">MÃ SOLO CỦA BẠN</div>
                        <div className="font-display text-lg font-bold text-white">{activeDuelCode}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyCode(activeDuelCode)}
                        className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white cursor-pointer"
                      >
                        {copiedText === activeDuelCode ? 'Đã Chép' : 'Chép Mã'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-white/12 bg-[#0B0E14] p-4 space-y-3">
                  <div className="font-display text-sm font-bold text-white">
                    NHẬP MÃ SOLO 1V1 CỦA BẠN BÈ
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!duelJoinCode.trim()) return;
                      onJoinDuelCode(duelJoinCode.trim().toUpperCase());
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={duelJoinCode}
                      onChange={(e) => setDuelJoinCode(e.target.value.toUpperCase())}
                      placeholder="1V1-1234"
                      className="flex-1 rounded-xl border border-white/15 bg-[#111622] px-3.5 py-2.5 font-mono-hud text-sm text-white outline-none focus:border-rose-400"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Vào Đấu
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
