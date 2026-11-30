import {
  Award,
  Box,
  Chrome,
  Coins,
  Crosshair,
  Eye,
  Heart,
  Lock,
  LogOut,
  Map as MapIcon,
  Palette,
  Play,
  Settings,
  Shield,
  Skull,
  Smartphone,
  Sparkles,
  Swords,
  Target,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import {
  CameraMode,
  CASE_RARITY_LABELS,
  CHAR_SKIN_PRICE,
  CHARACTER_PRESETS,
  CHARACTER_SKINS,
  CharacterId,
  CharacterSkinId,
  CustomMatchConfig,
  DEFAULT_FREE_WEAPON_SKINS,
  getCaseWeaponSkins,
  getRankInfo,
  getTeamModeLabel,
  isVip2016Tag,
  MAP_PRESETS,
  MapId,
  MAX_WEAPON_LEVEL,
  PartyRoomState,
  QueueType,
  TeamMode,
  UserAccount,
  WEAPON_SKINS,
  WeaponSkinId,
} from '../game/types';
import { DuelInviteEvent, QueueStatus } from '../network/onlineClient';

interface LobbyOverlayProps {
  account: UserAccount;
  isGuest: boolean;
  authLoading?: boolean;
  onLinkGoogle?: () => void;
  onSignOut: () => void;
  selectedChar: CharacterId;
  onSelectChar: (id: CharacterId) => void;
  cameraMode: CameraMode;
  onSelectCameraMode: (mode: CameraMode) => void;
  teamMode: TeamMode;
  onSelectTeamMode: (mode: TeamMode) => void;
  customConfig: CustomMatchConfig;
  onChangeCustomConfig: (next: CustomMatchConfig) => void;
  queueType: QueueType;
  onSelectQueueType: (queue: QueueType) => void;
  mapId: MapId;
  onSelectMap: (map: MapId) => void;
  charSkinId: CharacterSkinId;
  onSelectCharSkin: (skin: CharacterSkinId) => void;
  weaponSkinId: WeaponSkinId;
  onSelectWeaponSkin: (skin: WeaponSkinId) => void;
  rankPoints: number;
  mobileMode: boolean;
  onToggleMobileMode: () => void;
  wsConnected: boolean;
  queueStatus: QueueStatus | null;
  party: PartyRoomState | null;
  pendingFriendCount: number;
  incomingPartyInvite: { code: string; fromName: string; teamMode: TeamMode; queueType: QueueType; mapId: MapId } | null;
  incomingDuelInvite: DuelInviteEvent | null;
  onAcceptPartyInvite: (code: string) => void;
  onDismissPartyInvite: () => void;
  onAcceptDuelInvite: (code: string) => void;
  onDeclineDuelInvite: (code: string) => void;
  onOpenArmory: () => void;
  onOpenSocial: (tab?: 'friends' | 'chat' | 'party' | 'duel') => void;
  onJoinOnlineQueue: () => void;
  onCancelQueue: () => void;
  onStartQueueNow: () => void;
  onStartMatch: () => void;
  onOpenSettings: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export function LobbyOverlay({
  account,
  isGuest,
  authLoading = false,
  onLinkGoogle,
  onSignOut,
  selectedChar,
  onSelectChar,
  cameraMode,
  onSelectCameraMode,
  teamMode,
  onSelectTeamMode,
  customConfig,
  onChangeCustomConfig,
  queueType,
  onSelectQueueType,
  mapId,
  onSelectMap,
  charSkinId,
  onSelectCharSkin,
  weaponSkinId,
  onSelectWeaponSkin,
  rankPoints,
  mobileMode,
  onToggleMobileMode,
  wsConnected,
  queueStatus,
  party,
  pendingFriendCount,
  incomingPartyInvite,
  incomingDuelInvite,
  onAcceptPartyInvite,
  onDismissPartyInvite,
  onAcceptDuelInvite,
  onDeclineDuelInvite,
  onOpenArmory,
  onOpenSocial,
  onJoinOnlineQueue,
  onCancelQueue,
  onStartQueueNow,
  onStartMatch,
  onOpenSettings,
  muted,
  onToggleMute,
}: LobbyOverlayProps) {
  const [leftTab, setLeftTab] = useState<'character' | 'skin' | 'map'>('character');
  const [charSkinGender, setCharSkinGender] = useState<'all' | 'male' | 'female'>('all');
  const activePreset = CHARACTER_PRESETS.find((c) => c.id === selectedChar) || CHARACTER_PRESETS[0];
  const activeMap = MAP_PRESETS.find((m) => m.id === mapId) || MAP_PRESETS[0];
  const rank = getRankInfo(rankPoints);
  const ownedCharSkins = account.ownedCharSkins || ['default'];
  const ownedWeaponSkins = account.ownedWeaponSkins || DEFAULT_FREE_WEAPON_SKINS;
  const hasAnyMaxWeapon =
    Object.values(account.weaponLevels).some((lv) => lv >= MAX_WEAPON_LEVEL) ||
    isVip2016Tag(account.tag);
  const filteredCharSkins = CHARACTER_SKINS.filter((s) =>
    charSkinGender === 'all' ? true : s.gender === charSkinGender
  );
  const standardWeaponSkins = WEAPON_SKINS.filter((s) => !s.requiresMaxLevel && !s.requiresCase);
  const animatedWeaponSkins = WEAPON_SKINS.filter((s) => s.requiresMaxLevel);
  const caseWeaponSkins = getCaseWeaponSkins();

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 md:p-7">
      {/* Top Bar */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="font-display text-2xl font-bold tracking-wider text-amber-400 whitespace-nowrap shrink-0">
            FIRE ZONE
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/12 bg-[#0B0E14]/90 px-3 py-1.5">
            <span
              className="h-5 w-5 rounded-md border border-white/25 shrink-0"
              style={{ backgroundColor: account.avatarColor }}
            />
            <span className="text-xs font-bold text-white truncate max-w-[130px]">
              {account.displayName}
            </span>
            <span className="font-mono-hud text-[11px] text-amber-400">#{account.tag}</span>
            {isGuest && (
              <>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                  Khách
                </span>
                {onLinkGoogle && (
                  <button
                    type="button"
                    onClick={onLinkGoogle}
                    disabled={authLoading}
                    title="Đăng nhập / liên kết tài khoản Google"
                    className="flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Chrome className="h-3 w-3" />
                    <span>{authLoading ? '...' : 'Google'}</span>
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              onClick={onSignOut}
              title="Đổi tài khoản / Đăng xuất"
              className="ml-1 text-slate-400 hover:text-red-400 cursor-pointer"
              aria-label="Đăng xuất"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-3 text-xs text-slate-300">
          <span className="font-semibold text-white">{activeMap.name}</span>
          <span aria-hidden="true">·</span>
          <span>
            {getTeamModeLabel(teamMode, customConfig.teamASize, customConfig.teamBSize)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{queueType === 'ranked' ? 'Đấu Hạng' : 'Đấu Thường'}</span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-300">{cameraMode === 'fpp' ? 'FPS' : 'TPS'}</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-[#0B0E14]/90 px-3 py-2 font-mono-hud text-xs font-bold text-amber-300 whitespace-nowrap shrink-0">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span>{account.gold.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={onToggleMobileMode}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              mobileMode
                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                : 'border-white/15 bg-[#0B0E14]/90 text-slate-200 hover:border-white/30'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span>{mobileMode ? 'Mobile: BẬT' : 'Mobile'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-[#0B0E14]/90 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/18 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5 shrink-0" />
            <span>Cài Đặt</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B0E14]/90 px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
            <span className="hidden sm:inline">{muted ? 'Tắt Tiếng' : 'Âm Thanh'}</span>
          </button>
        </div>
      </header>

      {/* Bottom Dock (Center 3D character stays unobstructed) */}
      <div className="flex flex-col md:flex-row items-stretch md:items-end justify-between gap-4">
        {/* Left Panel: Character, Skins & Maps */}
        <section className="pointer-events-auto w-full md:max-w-md rounded-xl border border-white/12 bg-[#0B0E14]/90 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
              <button
                type="button"
                onClick={() => setLeftTab('character')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  leftTab === 'character'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Nhân Vật
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('skin')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  leftTab === 'skin'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                <span>Skin</span>
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('map')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  leftTab === 'map'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>Bản Đồ</span>
              </button>
            </div>
            <span className="text-[11px] text-slate-400 truncate">
              {leftTab === 'character' ? activePreset.role : leftTab === 'map' ? activeMap.name : 'Trang phục & Súng'}
            </span>
          </div>

          {leftTab === 'character' && (
            <>
              <div className="grid grid-cols-3 gap-1.5 mb-3">
                {CHARACTER_PRESETS.map((char) => {
                  const active = char.id === selectedChar;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => onSelectChar(char.id)}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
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

              <div className="border-t border-white/10 pt-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                  {selectedChar === 'striker' && <Zap className="h-3.5 w-3.5 shrink-0" />}
                  {selectedChar === 'sprinter' && <Crosshair className="h-3.5 w-3.5 shrink-0" />}
                  {selectedChar === 'vanguard' && <Shield className="h-3.5 w-3.5 shrink-0" />}
                  {selectedChar === 'assassin' && <Skull className="h-3.5 w-3.5 shrink-0" />}
                  {selectedChar === 'medic' && <Heart className="h-3.5 w-3.5 shrink-0" />}
                  {selectedChar === 'marksman' && <Target className="h-3.5 w-3.5 shrink-0" />}
                  <span>Kỹ năng: {activePreset.perkName}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {activePreset.perkDesc}
                </p>
              </div>
            </>
          )}

          {leftTab === 'skin' && (
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Skin Nhân Vật ({CHAR_SKIN_PRICE} Vàng/Skin)
                  </span>
                  <div className="flex items-center gap-1">
                    {([
                      { id: 'all', label: 'Tất Cả' },
                      { id: 'male', label: 'Nam (10)' },
                      { id: 'female', label: 'Nữ (10)' },
                    ] as const).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setCharSkinGender(g.id)}
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                          charSkinGender === g.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/8 text-slate-300 hover:text-white'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="max-h-36 overflow-y-auto pr-1 grid grid-cols-3 gap-1.5">
                  {filteredCharSkins.map((skin) => {
                    const owned = skin.price === 0 || ownedCharSkins.includes(skin.id);
                    const active = skin.id === charSkinId;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => onSelectCharSkin(skin.id)}
                        className={`flex flex-col gap-0.5 rounded-lg border px-2 py-1.5 text-left text-[10px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-400 bg-amber-500/18 text-white'
                            : owned
                            ? 'border-white/15 bg-white/5 text-slate-200 hover:border-white/30'
                            : 'border-white/10 bg-[#07090e]/80 text-slate-300 hover:border-amber-400/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="h-3 w-3 shrink-0 rounded-sm border border-white/25"
                            style={{ backgroundColor: skin.swatch }}
                          />
                          <span className="truncate font-semibold flex-1">{skin.name}</span>
                          {!owned && <Lock className="h-2.5 w-2.5 shrink-0 text-amber-400" />}
                        </div>
                        <div className="flex items-center justify-between text-[9px]">
                          <span className={skin.gender === 'female' ? 'text-pink-300' : skin.gender === 'male' ? 'text-sky-300' : 'text-slate-400'}>
                            {skin.gender === 'female' ? 'Nữ' : skin.gender === 'male' ? 'Nam' : 'Gốc'}
                          </span>
                          <span className={active ? 'text-amber-300 font-bold' : owned ? 'text-emerald-400' : 'text-amber-300 font-bold'}>
                            {active ? 'Đang mặc' : owned ? 'Đã có' : `${skin.price} Vàng`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-white/10 pt-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Skin Súng Thường ({standardWeaponSkins.length})
                  </span>
                  <button
                    type="button"
                    onClick={onOpenArmory}
                    className="text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    Nâng Cấp Súng →
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {standardWeaponSkins.map((skin) => {
                    const active = skin.id === weaponSkinId;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => onSelectWeaponSkin(skin.id)}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-white'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span className="h-3 w-3 shrink-0 rounded-sm border border-white/25" style={{ backgroundColor: skin.swatch }} />
                        <span className="truncate">{skin.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                      <Sparkles className="h-3 w-3" />
                      <span>5 Skin Chuyển Động (Mở Khóa Lv.7)</span>
                    </span>
                    {!hasAnyMaxWeapon && (
                      <span className="text-[10px] text-slate-400">Chưa có súng Lv.7</span>
                    )}
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {animatedWeaponSkins.map((skin) => {
                      const active = skin.id === weaponSkinId;
                      return (
                        <button
                          key={skin.id}
                          type="button"
                          onClick={() => onSelectWeaponSkin(skin.id)}
                          className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-1.5 text-[9px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-white'
                              : hasAnyMaxWeapon
                              ? 'border-amber-400/35 bg-amber-500/8 text-amber-200 hover:border-amber-400/70'
                              : 'border-white/10 bg-white/5 text-slate-500'
                          }`}
                        >
                          <div className="flex items-center gap-1">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/40"
                              style={{ backgroundColor: skin.swatch }}
                            />
                            {!hasAnyMaxWeapon && <Lock className="h-2.5 w-2.5 text-slate-400" />}
                          </div>
                          <span className="truncate w-full text-center">{skin.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                      <Box className="h-3 w-3" />
                      <span>Skin Hòm 1.000 Vàng ({caseWeaponSkins.filter((s) => ownedWeaponSkins.includes(s.id)).length}/{caseWeaponSkins.length})</span>
                    </span>
                    <button
                      type="button"
                      onClick={onOpenArmory}
                      className="text-[10px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      Mở Hòm 1k →
                    </button>
                  </div>
                  <div className="max-h-24 overflow-y-auto pr-1 grid grid-cols-5 gap-1">
                    {caseWeaponSkins.map((skin) => {
                      const owned = ownedWeaponSkins.includes(skin.id);
                      const active = skin.id === weaponSkinId;
                      const rar = CASE_RARITY_LABELS[skin.rarity || 'rare'];
                      return (
                        <button
                          key={skin.id}
                          type="button"
                          onClick={() => (owned ? onSelectWeaponSkin(skin.id) : onOpenArmory())}
                          className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-1.5 text-[9px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-white'
                              : owned
                              ? 'bg-white/6 text-slate-200 hover:border-white/35'
                              : 'border-white/10 bg-[#07090e]/80 text-slate-500 hover:border-amber-400/40'
                          }`}
                          style={owned && !active ? { borderColor: `${rar.color}66` } : undefined}
                        >
                          <div className="flex items-center gap-1">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/40"
                              style={{ backgroundColor: skin.swatch }}
                            />
                            {!owned && <Lock className="h-2.5 w-2.5 text-slate-500" />}
                          </div>
                          <span className="truncate w-full text-center">{skin.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {leftTab === 'map' && (
            <div className="space-y-2">
              {MAP_PRESETS.map((m) => {
                const active = m.id === mapId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMap(m.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/15 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold">{m.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">{m.subtitle}</div>
                    </div>
                    <span
                      className="h-4 w-4 shrink-0 rounded-md border border-white/25"
                      style={{ backgroundColor: m.accent }}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Action Zone */}
        <div className="pointer-events-auto flex flex-col items-stretch md:items-end gap-2">
          {/* Incoming Invites */}
          {incomingPartyInvite && (
            <div className="w-full md:w-80 rounded-xl border border-sky-400/50 bg-[#0B0E14]/95 p-3 text-xs space-y-2">
              <div className="font-bold text-sky-300">
                {incomingPartyInvite.fromName} mời vào phòng {getTeamModeLabel(incomingPartyInvite.teamMode)} ({incomingPartyInvite.code})
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onAcceptPartyInvite(incomingPartyInvite.code)}
                  className="flex-1 rounded-lg bg-sky-500 py-1.5 font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  Vào Đội
                </button>
                <button
                  type="button"
                  onClick={onDismissPartyInvite}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-slate-300 cursor-pointer"
                >
                  Bỏ Qua
                </button>
              </div>
            </div>
          )}

          {incomingDuelInvite && (
            <div className="w-full md:w-80 rounded-xl border border-rose-400/60 bg-[#0B0E14]/95 p-3 text-xs space-y-2">
              <div className="font-bold text-rose-300">
                {incomingDuelInvite.fromName} thách đấu Solo 1v1!
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onAcceptDuelInvite(incomingDuelInvite.code)}
                  className="flex-1 rounded-lg bg-rose-600 py-1.5 font-bold text-white hover:bg-rose-500 cursor-pointer"
                >
                  Chấp Nhận 1v1
                </button>
                <button
                  type="button"
                  onClick={() => onDeclineDuelInvite(incomingDuelInvite.code)}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-slate-300 cursor-pointer"
                >
                  Từ Chối
                </button>
              </div>
            </div>
          )}

          {/* Armory & Social Hub Buttons */}
          <div className="w-full md:w-80 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenArmory}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-[#0B0E14]/90 px-3 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-500/15 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>Kho Súng & Cấp</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenSocial('friends')}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-[#0B0E14]/90 px-3 py-2.5 text-xs font-bold text-sky-300 hover:bg-sky-500/15 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Bạn Bè · Đội · 1v1</span>
              {pendingFriendCount > 0 && (
                <span className="rounded bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {pendingFriendCount}
                </span>
              )}
            </button>
          </div>

          {/* Rank Status Card */}
          <div className="w-full md:w-80 rounded-xl border border-white/12 bg-[#0B0E14]/90 px-4 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 shrink-0" style={{ color: rank.color }} />
                <span className="font-display text-sm font-bold text-white">
                  {rank.tierName} {rank.division}
                </span>
              </div>
              <span className="font-mono-hud text-xs font-bold" style={{ color: rank.color }}>
                {rank.points} RP
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full transition-all"
                style={{ width: `${Math.round(rank.progress * 100)}%`, backgroundColor: rank.color }}
              />
            </div>
          </div>

          {/* Mode & Queue Controls */}
          <div className="w-full md:w-80 rounded-xl border border-white/12 bg-[#0B0E14]/90 p-2.5 space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onSelectQueueType('classic')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  queueType === 'classic'
                    ? 'border-amber-400 bg-amber-500/18 text-amber-300'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                }`}
              >
                Đấu Thường
              </button>
              <button
                type="button"
                onClick={() => onSelectQueueType('ranked')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  queueType === 'ranked'
                    ? 'border-amber-400 bg-amber-500/18 text-amber-300'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                <span>Đấu Hạng</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'solo', label: 'Đơn' },
                  { id: '2v2', label: '2v2' },
                  { id: 'squad', label: '4v4' },
                  { id: '5v5', label: '5v5' },
                  { id: '10v10', label: '10v10' },
                  { id: '2v10', label: '2v10' },
                  { id: '1v500', label: '1v500' },
                  { id: '500v500', label: '500v500' },
                  { id: 'custom', label: 'Tùy Chỉnh' },
                ] as { id: TeamMode; label: string }[]
              ).map((m) => {
                const isMassMode = m.id === '1v500' || m.id === '500v500';
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectTeamMode(m.id)}
                    className={`rounded-lg border px-1.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      teamMode === m.id
                        ? isMassMode
                          ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                          : 'border-sky-400 bg-sky-500/20 text-sky-300'
                        : isMassMode
                        ? 'border-rose-400/35 bg-rose-500/10 text-rose-300 hover:border-rose-400/70'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {teamMode === 'custom' && (
              <div className="rounded-lg border border-sky-400/30 bg-sky-500/8 px-2.5 py-2 space-y-1.5">
                <div className="flex items-center justify-between gap-1.5 text-[11px]">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-sky-300">Đội A:</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeCustomConfig({
                          ...customConfig,
                          teamASize: Math.max(1, customConfig.teamASize - (customConfig.teamASize > 20 ? 10 : 1)),
                        })
                      }
                      className="h-5 w-5 rounded bg-white/10 font-bold text-white hover:bg-white/20 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-7 text-center font-mono-hud font-bold text-white">
                      {customConfig.teamASize}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeCustomConfig({
                          ...customConfig,
                          teamASize: Math.min(500, customConfig.teamASize + (customConfig.teamASize >= 20 ? 10 : 1)),
                        })
                      }
                      className="h-5 w-5 rounded bg-white/10 font-bold text-white hover:bg-white/20 cursor-pointer"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeCustomConfig({
                          ...customConfig,
                          teamASize: 500,
                        })
                      }
                      className="rounded bg-sky-500/25 px-1 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/40 cursor-pointer"
                    >
                      500
                    </button>
                  </div>
                  <span className="font-bold text-slate-400">vs</span>
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-rose-300">Đội B:</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeCustomConfig({
                          ...customConfig,
                          teamBSize: Math.max(1, customConfig.teamBSize - (customConfig.teamBSize > 20 ? 10 : 1)),
                        })
                      }
                      className="h-5 w-5 rounded bg-white/10 font-bold text-white hover:bg-white/20 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-7 text-center font-mono-hud font-bold text-white">
                      {customConfig.teamBSize}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeCustomConfig({
                          ...customConfig,
                          teamBSize: Math.min(500, customConfig.teamBSize + (customConfig.teamBSize >= 20 ? 10 : 1)),
                        })
                      }
                      className="h-5 w-5 rounded bg-white/10 font-bold text-white hover:bg-white/20 cursor-pointer"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeCustomConfig({
                          ...customConfig,
                          teamBSize: 500,
                        })
                      }
                      className="rounded bg-rose-500/25 px-1 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/40 cursor-pointer"
                    >
                      500
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeCustomConfig({ ...customConfig, allowAi: !customConfig.allowAi })
                    }
                    className={`rounded border px-2 py-0.5 font-semibold cursor-pointer ${
                      customConfig.allowAi
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                        : 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {customConfig.allowAi ? 'Offline: Có AI' : 'Offline: Ít AI'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeCustomConfig({
                        ...customConfig,
                        startStyle: customConfig.startStyle === 'plane' ? 'arena' : 'plane',
                      })
                    }
                    className="rounded border border-white/15 bg-white/5 px-2 py-0.5 font-semibold text-slate-200 hover:border-white/30 cursor-pointer"
                  >
                    {customConfig.startStyle === 'arena' ? 'Đấu Trường Ngay' : 'Nhảy Dù'}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenSocial('party')}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/12 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-amber-500/20 cursor-pointer"
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>Phòng Tùy Chỉnh (500v500 · 1v500 · 10v10)</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onSelectCameraMode('fpp')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraMode === 'fpp'
                    ? 'border-emerald-400 bg-emerald-500/18 text-emerald-300'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                }`}
              >
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span>FPS (Thứ 1)</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectCameraMode('tps')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraMode === 'tps'
                    ? 'border-emerald-400 bg-emerald-500/18 text-emerald-300'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                }`}
              >
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span>TPS (Thứ 3)</span>
              </button>
            </div>
          </div>

          {/* Matchmaking Queue Status or Play CTAs */}
          {queueStatus?.active ? (
            <div className="w-full md:w-80 rounded-xl border border-amber-400/50 bg-[#0B0E14]/95 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-300">
                  Đang ghép {queueStatus.queueType === 'ranked' ? 'Đấu Hạng' : 'Online'}...
                </span>
                <span className="font-mono-hud font-bold text-white">{queueStatus.countdown}s</span>
              </div>
              <div className="text-[11px] text-slate-300">
                {queueStatus.humanCount} Người thật + {queueStatus.aiCount} AI bù thiếu
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onStartQueueNow}
                  className="flex-1 rounded-lg bg-amber-500 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  Vào Trận Ngay
                </button>
                <button
                  type="button"
                  onClick={onCancelQueue}
                  className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full md:w-80 space-y-2">
              {party ? (
                <button
                  type="button"
                  onClick={() => onOpenSocial('party')}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 font-display text-sm font-bold tracking-wider text-slate-950 hover:bg-sky-400 cursor-pointer shadow-lg whitespace-nowrap shrink-0"
                >
                  <Users className="h-4 w-4" />
                  <span>
                    PHÒNG {party.code} · {party.teamASize}v{party.teamBSize} ({party.members.length} NGƯỜI)
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={wsConnected ? onJoinOnlineQueue : onStartMatch}
                  className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-6 py-3.5 font-display text-base font-bold tracking-wider text-slate-950 hover:bg-amber-400 active:scale-[0.99] transition-all cursor-pointer shadow-lg whitespace-nowrap shrink-0"
                >
                  <Play className="h-5 w-5 fill-slate-950" />
                  <span>
                    {wsConnected
                      ? queueType === 'ranked'
                        ? 'ĐẤU HẠNG ONLINE (BÙ AI)'
                        : 'CHƠI ONLINE (BÙ AI)'
                      : 'BẮT ĐẦU TRẬN'}
                  </span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="rounded-xl border border-white/15 bg-[#0B0E14]/90 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Luyện Tập Offline
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSocial('duel')}
                  className="flex items-center justify-center gap-1 rounded-xl border border-rose-400/40 bg-[#0B0E14]/90 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Swords className="h-3.5 w-3.5" />
                  <span>Solo 1v1 Bạn</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
