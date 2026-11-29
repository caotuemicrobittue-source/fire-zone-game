import { Chrome, Hash, LogIn, Shield, Sparkles, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { CHARACTER_PRESETS, CharacterId } from '../game/types';

interface AuthScreenProps {
  mode: 'login' | 'create_profile';
  googleDefaultName?: string;
  googleEmail?: string;
  loading: boolean;
  errorMsg: string | null;
  onGoogleLogin: () => void;
  onTagLogin: (tag: string, displayName: string) => void;
  onCreateProfile: (input: {
    displayName: string;
    tag: string;
    avatarColor: string;
    selectedChar: CharacterId;
  }) => void;
  onPlayGuest: (input: {
    displayName: string;
    tag: string;
    avatarColor: string;
    selectedChar: CharacterId;
  }) => void;
  onCancelGoogleProfile?: () => void;
}

const AVATAR_COLORS = ['#F59E0B', '#38BDF8', '#10B981', '#EF4444', '#A855F7', '#EC4899'];

export function AuthScreen({
  mode,
  googleDefaultName,
  googleEmail,
  loading,
  errorMsg,
  onGoogleLogin,
  onTagLogin,
  onCreateProfile,
  onPlayGuest,
  onCancelGoogleProfile,
}: AuthScreenProps) {
  const [guestCreator, setGuestCreator] = useState(false);
  const [tagNameInput, setTagNameInput] = useState('');
  const [tagLoginInput, setTagLoginInput] = useState('');
  const [displayName, setDisplayName] = useState(
    googleDefaultName?.trim().slice(0, 20) || ''
  );
  const [tag, setTag] = useState('');
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [selectedChar, setSelectedChar] = useState<CharacterId>('striker');

  const showProfileForm = mode === 'create_profile' || guestCreator;

  const cleanTagPreview = tagLoginInput.replace(/[^0-9]/g, '').slice(0, 6);
  const cleanNamePreview = tagNameInput.trim();

  const handleTagSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cleanNamePreview.length < 2 || cleanTagPreview.length < 4) return;
    onTagLogin(cleanTagPreview, cleanNamePreview);
  };

  const handleSubmitProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = displayName.trim();
    const cleanedTag = tag.replace(/[^0-9]/g, '').slice(0, 6);
    if (cleanedName.length < 2 || cleanedTag.length < 4) return;
    const payload = {
      displayName: cleanedName,
      tag: cleanedTag,
      avatarColor,
      selectedChar,
    };
    if (mode === 'create_profile') {
      onCreateProfile(payload);
    } else {
      onPlayGuest(payload);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0E14]/94 p-4 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-white/15 bg-[#111622] p-6 sm:p-7 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="text-xs font-semibold tracking-wider text-amber-400">
              FIRE ZONE · ĐẢO SINH TỒN
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-wide text-white">
              {showProfileForm ? 'TẠO TÀI KHOẢN CHIẾN BINH' : 'ĐĂNG NHẬP & BẮT ĐẦU'}
            </h1>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15">
            <Shield className="h-6 w-6 text-amber-400" />
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-red-500/50 bg-red-500/12 px-4 py-2.5 text-xs font-medium text-red-300">
            {errorMsg}
          </div>
        )}

        {!showProfileForm ? (
          <div className="mt-5 space-y-4">
            {/* Login with Display Name + Tag */}
            <form
              onSubmit={handleTagSubmit}
              className="rounded-xl border border-amber-400/35 bg-amber-500/8 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <Hash className="h-4 w-4" />
                <span>ĐĂNG NHẬP BẰNG TÊN &amp; SỐ TAG</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Nhập Tên
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={24}
                    value={tagNameInput}
                    onChange={(e) => setTagNameInput(e.target.value)}
                    placeholder="Nhập tên nhân vật..."
                    className="w-full rounded-xl border border-white/15 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Nhập Số Tag
                  </label>
                  <div className="flex items-center rounded-xl border border-white/15 bg-[#0B0E14] px-3 py-2.5 focus-within:border-amber-400">
                    <span className="font-mono-hud text-sm text-amber-400 mr-1">#</span>
                    <input
                      type="text"
                      required
                      minLength={4}
                      maxLength={6}
                      value={tagLoginInput}
                      onChange={(e) => setTagLoginInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                      placeholder="1234"
                      className="w-full bg-transparent font-mono-hud text-sm font-bold text-white outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || cleanNamePreview.length < 2 || cleanTagPreview.length < 4}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 font-display text-sm font-bold tracking-wide text-slate-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="h-4 w-4" />
                <span>ĐĂNG NHẬP</span>
              </button>
            </form>

            <div className="relative flex items-center py-0.5">
              <div className="flex-1 border-t border-white/10" />
              <span className="px-3 text-xs text-slate-500">HOẶC</span>
              <div className="flex-1 border-t border-white/10" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onGoogleLogin}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/8 px-4 py-3 font-display text-sm font-bold tracking-wide text-white hover:border-amber-400/60 hover:bg-white/12 disabled:opacity-60 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Chrome className="h-4 w-4 text-amber-400" />
                <span>{loading ? 'ĐANG KẾT NỐI...' : 'ĐĂNG NHẬP GOOGLE'}</span>
              </button>

              <button
                type="button"
                onClick={() => setGuestCreator(true)}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-display text-sm font-bold text-slate-200 hover:border-sky-400/60 hover:text-white cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="h-4 w-4 text-sky-400" />
                <span>TẠO TÀI KHOẢN MỚI</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitProfile} className="mt-5 space-y-4">
            {googleEmail && mode === 'create_profile' && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                Đã xác thực Google: <strong className="font-mono-hud">{googleEmail}</strong>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Tên Nhân Vật (Hiển thị trong trận)
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={24}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Nhập tên nhân vật..."
                  className="w-full rounded-xl border border-white/15 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Mã Định Danh (#Tag)
                </label>
                <div className="flex items-center rounded-xl border border-white/15 bg-[#0B0E14] px-3 py-2.5 focus-within:border-amber-400">
                  <span className="font-mono-hud text-sm text-amber-400 mr-1">#</span>
                  <input
                    type="text"
                    required
                    minLength={4}
                    maxLength={6}
                    value={tag}
                    onChange={(e) => setTag(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                    placeholder="1234"
                    className="w-full bg-transparent font-mono-hud text-sm text-white outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Màu Huy Hiệu Hồ Sơ
              </label>
              <div className="flex items-center gap-2.5">
                {AVATAR_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAvatarColor(hex)}
                    className={`h-8 w-8 rounded-lg border-2 cursor-pointer transition-transform ${
                      avatarColor === hex ? 'border-white scale-110' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Chọn màu ${hex}`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Chọn Nhân Vật Khởi Đầu
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CHARACTER_PRESETS.map((char) => {
                  const active = char.id === selectedChar;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => setSelectedChar(char.id)}
                      className={`rounded-xl border px-3 py-2 text-left cursor-pointer transition-colors ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-display text-xs font-bold truncate">{char.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">{char.role}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              {guestCreator && mode !== 'create_profile' ? (
                <button
                  type="button"
                  onClick={() => setGuestCreator(false)}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  Quay Lại
                </button>
              ) : (
                mode === 'create_profile' &&
                onCancelGoogleProfile && (
                  <button
                    type="button"
                    onClick={onCancelGoogleProfile}
                    className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Quay Lại
                  </button>
                )
              )}
              <button
                type="submit"
                disabled={loading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 font-display text-base font-bold tracking-wide text-slate-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                {mode === 'create_profile' ? <Sparkles className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                <span>
                  {loading
                    ? 'ĐANG LƯU HỒ SƠ...'
                    : mode === 'create_profile'
                    ? 'HOÀN TẤT & VÀO SẢNH CHỜ'
                    : 'VÀO GAME NGAY'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
