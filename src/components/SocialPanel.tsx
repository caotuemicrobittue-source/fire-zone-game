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
  DirectMessageDoc,
  FriendshipDoc,
  MAP_PRESETS,
  MapId,
  PartyRoomState,
  PublicPlayer,
  QueueType,
  TeamMode,
  UserAccount,
  getRankInfo,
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
  onCreateParty: (teamMode: TeamMode, queueType: QueueType, mapId: MapId) => void;
  onJoinParty: (code: string) => void;
  onLeaveParty: () => void;
  onInviteToParty: (toUid: string) => void;
  onUpdatePartyConfig: (cfg: Partial<Pick<PartyRoomState, 'teamMode' | 'queueType' | 'mapId'>>) => void;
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
              <span>Lập Đội (Bù AI)</span>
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

          {/* TAB 3: PARTY WITH AI BACKFILL */}
          {tab === 'party' && (
            <div className="space-y-4">
              {!party ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-white/12 bg-[#0B0E14] p-5 space-y-3">
                    <h3 className="font-display text-base font-bold text-white">
                      TẠO PHÒNG ĐỘI MỚI
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Lập đội 4v4 hoặc 10v10 cùng bạn bè. Nếu phòng thiếu người thật, hệ thống sẽ tự động thêm đồng đội AI và đối thủ AI để đủ quân số!
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onCreateParty('squad', 'classic', selectedMap)}
                        className="rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                      >
                        Tạo Đội 4v4
                      </button>
                      <button
                        type="button"
                        onClick={() => onCreateParty('10v10', 'classic', selectedMap)}
                        className="rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
                      >
                        Tạo Đội 10v10
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/12 bg-[#0B0E14] p-5 space-y-3">
                    <h3 className="font-display text-base font-bold text-white">
                      THAM GIA BẰNG MÃ PHÒNG
                    </h3>
                    <p className="text-xs text-slate-400">
                      Nhập mã phòng đội từ bạn bè (ví dụ: FZ-1234) để vào chung tổ đội.
                    </p>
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
                        Vào Đội
                      </button>
                    </form>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Party Details & Controls */}
                  <div className="rounded-xl border border-white/12 bg-[#0B0E14] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-slate-400">MÃ PHÒNG ĐỘI</div>
                        <div className="font-display text-xl font-bold text-amber-400">{party.code}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyCode(party.code)}
                          className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:border-amber-400/60 cursor-pointer"
                        >
                          {copiedText === party.code ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{copiedText === party.code ? 'Đã chép' : 'Sao chép'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={onLeaveParty}
                          className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer"
                        >
                          Rời Đội
                        </button>
                      </div>
                    </div>

                    {party.leaderUid === account.uid && (
                      <div className="space-y-2 border-t border-white/10 pt-3">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdatePartyConfig({ teamMode: 'squad' })}
                            className={`rounded-lg border py-1.5 text-xs font-bold cursor-pointer ${
                              party.teamMode === 'squad'
                                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                                : 'border-white/10 bg-white/5 text-slate-300'
                            }`}
                          >
                            Đội 4v4
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdatePartyConfig({ teamMode: '10v10' })}
                            className={`rounded-lg border py-1.5 text-xs font-bold cursor-pointer ${
                              party.teamMode === '10v10'
                                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                                : 'border-white/10 bg-white/5 text-slate-300'
                            }`}
                          >
                            Đội 10v10
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdatePartyConfig({ queueType: 'classic' })}
                            className={`rounded-lg border py-1.5 text-xs font-bold cursor-pointer ${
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
                            className={`rounded-lg border py-1.5 text-xs font-bold cursor-pointer ${
                              party.queueType === 'ranked'
                                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                : 'border-white/10 bg-white/5 text-slate-300'
                            }`}
                          >
                            Đấu Hạng
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          {MAP_PRESETS.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => onUpdatePartyConfig({ mapId: m.id })}
                              className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold truncate cursor-pointer ${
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
                    )}

                    <div className="space-y-1.5 border-t border-white/10 pt-3">
                      <div className="text-xs font-bold text-slate-300">
                        THÀNH VIÊN ({party.members.length}) · SẼ BÙ AI NẾU THIẾU
                      </div>
                      {party.members.map((m) => (
                        <div
                          key={m.uid}
                          className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs"
                        >
                          <span className="font-bold text-white truncate">
                            {m.displayName} <span className="text-amber-400 font-mono-hud">#{m.tag}</span>
                          </span>
                          <span className="text-[11px] text-sky-300 shrink-0">
                            {m.uid === party.leaderUid ? 'Đội Trưởng' : 'Thành Viên'}
                          </span>
                        </div>
                      ))}
                    </div>

                    {party.leaderUid === account.uid ? (
                      <button
                        type="button"
                        onClick={onLaunchPartyMatch}
                        className="w-full rounded-xl bg-amber-500 py-3 font-display text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                      >
                        BẮT ĐẦU TÌM TRẬN (TỰ BÙ AI KHI THIẾU)
                      </button>
                    ) : (
                      <div className="rounded-xl border border-white/10 bg-white/5 py-2.5 text-center text-xs text-slate-300">
                        Đang chờ Đội Trưởng bắt đầu trận đấu...
                      </div>
                    )}
                  </div>

                  {/* Party Chat */}
                  <div className="flex flex-col rounded-xl border border-white/12 bg-[#0B0E14] h-[340px] overflow-hidden">
                    <div className="border-b border-white/10 px-4 py-2.5 text-xs font-bold text-white">
                      Trò Chuyện Tổ Đội
                    </div>
                    <div className="flex-1 overflow-y-auto p-3 space-y-2">
                      {party.messages.length === 0 ? (
                        <div className="text-center text-xs text-slate-500 mt-8">
                          Nhắn tin chiến thuật cho đồng đội tại đây...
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
                      className="flex gap-2 border-t border-white/10 p-2.5"
                    >
                      <input
                        type="text"
                        maxLength={240}
                        value={partyChatInput}
                        onChange={(e) => setPartyChatInput(e.target.value)}
                        placeholder="Nhắn tin đội..."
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
