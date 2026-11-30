import { Crosshair, Eye, LogOut, Settings, Shield, ShoppingBag, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import {
  FloatingDamage,
  GameSettings,
  getTeamModeLabel,
  HudSnapshot,
  isTwoTeamGameMode,
  MAP_PRESETS,
  WEAPONS,
} from '../game/types';
import { ISLAND_RADIUS } from '../game/world';
import { MobileControls } from './MobileControls';

interface HUDProps {
  hud: HudSnapshot;
  damagePops: FloatingDamage[];
  muted: boolean;
  mobileMode: boolean;
  settings: GameSettings;
  onToggleMobileMode: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onJumpPlane: () => void;
  onJump: () => void;
  onMobileMove: (x: number, y: number) => void;
  onMobileLook: (dx: number, dy: number) => void;
  onSelectSlot: (slot: 0 | 1 | 2 | 3) => void;
  onReload: () => void;
  onHeal: () => void;
  onGloo: () => void;
  onClearGloo: () => void;
  onThrowGrenade: () => void;
  onInspectWeapon: () => void;
  onToggleCameraMode: () => void;
  onPickup: () => void;
  onToggleAds: () => void;
  onToggleCrouch: () => void;
  onFireTouch: (firing: boolean) => void;
  onOpenShop: () => void;
  onExitMatch: () => void;
  onLockPointer: () => void;
}

export function HUD({
  hud,
  damagePops,
  muted,
  mobileMode,
  settings,
  onToggleMobileMode,
  onOpenSettings,
  onToggleMute,
  onJumpPlane,
  onJump,
  onMobileMove,
  onMobileLook,
  onSelectSlot,
  onReload,
  onHeal,
  onGloo,
  onClearGloo,
  onThrowGrenade,
  onInspectWeapon,
  onToggleCameraMode,
  onPickup,
  onToggleAds,
  onToggleCrouch,
  onFireTouch,
  onOpenShop,
  onExitMatch,
  onLockPointer,
}: HUDProps) {
  const [showControls, setShowControls] = useState(false);

  const mapSize = 136;
  const worldToMap = (wx: number, wz: number) => {
    const scale = mapSize / (ISLAND_RADIUS * 2.2);
    return {
      x: mapSize / 2 + wx * scale,
      y: mapSize / 2 + wz * scale,
      scale,
    };
  };

  const pMap = worldToMap(hud.playerPos.x, hud.playerPos.z);
  const zMap = worldToMap(hud.zoneCenter.x, hud.zoneCenter.z);
  const nzMap = worldToMap(hud.nextZoneCenter.x, hud.nextZoneCenter.z);
  const planeMap = hud.planePos ? worldToMap(hud.planePos.x, hud.planePos.z) : null;
  const mapPreset = MAP_PRESETS.find((m) => m.id === hud.mapId) || MAP_PRESETS[0];

  const activeSlotObj = hud.slots[hud.activeSlot];
  const activeWeapon = activeSlotObj ? WEAPONS[activeSlotObj.id] : null;
  const spreadPx = Math.min(34, Math.max(5, Math.round(hud.crosshairSpread * 380)));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Blue Zone Screen Vignette Warning */}
      {hud.isOutsideZone && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 90px rgba(14, 165, 233, 0.55)',
          }}
        />
      )}

      {/* Sniper Scope Vignette (AWM, Barrett M82B, SVD) */}
      {hud.isAds && (activeWeapon?.id === 'awm' || activeWeapon?.id === 'barrett' || activeWeapon?.id === 'svd') && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="h-[78vmin] w-[78vmin] rounded-full border-[3px] border-black/90 shadow-[0_0_0_100vmax_rgba(5,8,14,0.9)] relative">
            <div className="absolute inset-x-0 top-1/2 h-[1px] bg-black/70" />
            <div className="absolute inset-y-0 left-1/2 w-[1px] bg-black/70" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full border border-red-500/80" />
          </div>
        </div>
      )}

      {/* Top HUD Row */}
      <div className="relative z-20 flex items-start justify-between p-4 gap-4">
        {/* Top-Left: Live Tactical Minimap + Zone Timer */}
        <div className="pointer-events-auto flex flex-col gap-2">
          <div
            className="relative overflow-hidden rounded-xl border border-white/15 bg-[#0B0E14]/90"
            style={{ width: mapSize, height: mapSize }}
          >
            <svg width={mapSize} height={mapSize} viewBox={`0 0 ${mapSize} ${mapSize}`}>
              {/* Ocean & Island silhouette */}
              <rect width={mapSize} height={mapSize} fill={mapPreset.biomeWater} />
              <circle
                cx={mapSize / 2}
                cy={mapSize / 2}
                r={ISLAND_RADIUS * pMap.scale}
                fill={mapPreset.biomeGround}
                stroke="#bfa775"
                strokeWidth="2"
              />
              {/* Roads */}
              <line x1={mapSize / 2} y1={12} x2={mapSize / 2} y2={mapSize - 12} stroke={mapPreset.biomeRoad} strokeWidth="2.5" />
              <line x1={12} y1={mapSize / 2} x2={mapSize - 12} y2={mapSize / 2} stroke={mapPreset.biomeRoad} strokeWidth="2.5" />

              {/* Next Safe Zone (White dashed) */}
              <circle
                cx={nzMap.x}
                cy={nzMap.y}
                r={Math.max(3, hud.nextZoneRadius * nzMap.scale)}
                fill="none"
                stroke="#f8fafc"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />

              {/* Current Blue Zone */}
              <circle
                cx={zMap.x}
                cy={zMap.y}
                r={Math.max(3, hud.zoneRadius * zMap.scale)}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.8"
              />

              {/* Firing enemy, teammate & airdrop blips */}
              {hud.minimapBlips.map((b, i) => {
                const bm = worldToMap(b.x, b.z);
                if (b.type === 'airdrop') {
                  return (
                    <rect
                      key={i}
                      x={bm.x - 3.5}
                      y={bm.y - 3.5}
                      width={7}
                      height={7}
                      fill="#facc15"
                      stroke="#0B0E14"
                      strokeWidth={1}
                    />
                  );
                }
                return (
                  <circle
                    key={i}
                    cx={bm.x}
                    cy={bm.y}
                    r={b.type === 'teammate' ? 3.2 : 3}
                    fill={b.type === 'teammate' ? '#38bdf8' : '#ef4444'}
                  />
                );
              })}

              {/* Transport Plane */}
              {planeMap && (
                <circle cx={planeMap.x} cy={planeMap.y} r={4} fill="#f59e0b" />
              )}

              {/* Player Marker + Facing Cone */}
              <g transform={`translate(${pMap.x}, ${pMap.y}) rotate(${(-hud.playerPos.yaw * 180) / Math.PI})`}>
                <polygon points="0,-6 4,4 0,2 -4,4" fill="#facc15" />
              </g>
            </svg>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0B0E14]/88 px-2.5 py-1.5 text-[11px] font-mono-hud">
            <span className={hud.zoneShrinking ? 'text-sky-400 font-semibold' : 'text-slate-300'}>
              {hud.zoneShrinking ? `BO ${hud.zonePhase} THU` : `BO ${hud.zonePhase}`}
            </span>
            <span className="text-white font-bold">{hud.zoneTimer}s</span>
          </div>

          {/* Teammate Live HP List */}
          {hud.teamMode !== 'solo' && hud.teammates.length > 0 && (
            <div
              className={`rounded-lg border border-white/12 bg-[#0B0E14]/88 p-2 ${
                hud.teammates.length > 3 ? 'w-[216px] grid grid-cols-2 gap-x-2 gap-y-1.5' : 'w-[136px] space-y-1.5'
              }`}
            >
              {hud.teammates.map((tm) => (
                <div key={tm.id} className={tm.alive ? '' : 'opacity-45'}>
                  <div className="flex items-center justify-between text-[10px] font-medium gap-1">
                    <span className="truncate text-sky-300">{tm.name}</span>
                    <span className="font-mono-hud text-slate-300 shrink-0">{tm.alive ? tm.hp : 'KO'}</span>
                  </div>
                  <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-sky-400"
                      style={{ width: `${Math.min(100, Math.round((tm.hp / tm.maxHp) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
              {hud.allyAliveCount - 1 > hud.teammates.length && (
                <div className="col-span-2 text-center text-[10px] font-semibold text-sky-300/85 pt-0.5 border-t border-white/10">
                  +{hud.allyAliveCount - 1 - hud.teammates.length} đồng đội khác đang chiến đấu
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Alive / Team Score / Kills Counter + Announcements */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-4 rounded-xl border border-white/15 bg-[#0B0E14]/88 px-5 py-2 font-mono-hud text-sm">
            {hud.isCustomRoomMatch || isTwoTeamGameMode(hud.teamMode) ? (
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="text-sky-300 text-xs font-semibold">PHE TA</span>
                <span className="font-display text-lg font-bold text-sky-400">{hud.allyAliveCount}</span>
                <span className="text-slate-500 text-xs">vs</span>
                <span className="font-display text-lg font-bold text-rose-400">{hud.enemyAliveCount}</span>
                <span className="text-rose-300 text-xs font-semibold">ĐỊCH</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="text-slate-400 text-xs">CÒN LẠI</span>
                <span className="font-display text-lg font-bold text-white">{hud.aliveCount}</span>
              </div>
            )}
            <span className="text-white/20">|</span>
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-slate-400 text-xs">HẠ GỤC</span>
              <span className="font-display text-lg font-bold text-amber-400">{hud.kills}</span>
            </div>
            {(hud.teamMode !== 'solo' || hud.queueType === 'ranked' || hud.isOnlineMatch || hud.isDuelMatch) && (
              <>
                <span className="text-white/20">|</span>
                <span className="text-xs font-semibold text-sky-300 whitespace-nowrap">
                  {hud.isDuelMatch
                    ? 'SOLO 1V1'
                    : [
                        hud.teamMode !== 'solo'
                          ? getTeamModeLabel(hud.teamMode, hud.teamASize, hud.teamBSize).toUpperCase()
                          : null,
                        hud.queueType === 'ranked' ? 'HẠNG' : null,
                        hud.isOnlineMatch
                          ? hud.aiBotCount === 0
                            ? `${hud.onlineHumanCount} Người · Không AI`
                            : `${hud.onlineHumanCount} Người · ${hud.aiBotCount} AI`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                </span>
              </>
            )}
          </div>

          {hud.announcement && (
            <div className="rounded-lg border border-amber-400/40 bg-[#0B0E14]/92 px-4 py-1.5 font-display text-xs md:text-sm font-bold tracking-wide text-amber-300 text-center">
              {hud.announcement}
            </div>
          )}

          {hud.comboLabel && hud.phase === 'combat' && (
            <div className="rounded-lg border border-rose-500/70 bg-[#0B0E14]/94 px-4 py-1 font-display text-sm font-bold tracking-wider text-amber-300 shadow-lg">
              {hud.comboLabel}
            </div>
          )}

          {!mobileMode && !hud.pointerLocked && hud.phase === 'combat' && (
            <button
              type="button"
              onClick={onLockPointer}
              className="pointer-events-auto rounded-lg border border-amber-400/50 bg-[#0B0E14]/90 px-3 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/20 cursor-pointer"
            >
              Nhấp vào màn hình để khóa tâm ngắm chuột
            </button>
          )}
        </div>

        {/* Top-Right: Killfeed & Quick System Actions */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            {hud.phase === 'combat' && !mobileMode && (
              <button
                type="button"
                onClick={onOpenShop}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                <span>Cửa Hàng (B) · ${hud.matchCash.toLocaleString()}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMobileMode}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                mobileMode
                  ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                  : 'border-white/15 bg-[#0B0E14]/88 text-slate-300 hover:border-white/30'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span>{mobileMode ? 'Cảm Ứng: BẬT' : 'Mobile'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleCameraMode}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B0E14]/88 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:border-emerald-400/60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span>{hud.cameraMode === 'fpp' ? 'FPS (X)' : 'TPS (X)'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowControls((v) => !v)}
              className="rounded-lg border border-white/15 bg-[#0B0E14]/88 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-white/30 cursor-pointer whitespace-nowrap shrink-0"
            >
              {showControls ? 'Ẩn Phím' : 'Phím Tắt'}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-[#0B0E14]/90 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Cài đặt"
            >
              <Settings className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Cài Đặt</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="rounded-lg border border-white/15 bg-[#0B0E14]/88 p-2 text-slate-200 hover:border-white/30 cursor-pointer"
              aria-label="Âm thanh"
            >
              {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
            </button>
            <button
              type="button"
              onClick={onExitMatch}
              className="rounded-lg border border-white/15 bg-[#0B0E14]/88 p-2 text-slate-300 hover:border-red-400/60 hover:text-red-400 cursor-pointer"
              aria-label="Thoát trận"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          {showControls && (
            <div className="pointer-events-auto w-64 rounded-xl border border-white/15 bg-[#0B0E14]/95 p-3 text-xs text-slate-300 space-y-1">
              <div className="flex justify-between"><span>Di chuyển</span><strong className="text-white">W A S D</strong></div>
              <div className="flex justify-between"><span>Bắn / Chém Melee</span><strong className="text-white">Chuột Trái</strong></div>
              <div className="flex justify-between"><span>Ngắm / Nạp / Nhặt</span><strong className="text-white">E / R / F</strong></div>
              <div className="flex justify-between"><span>Mở Cửa Hàng Vũ Khí</span><strong className="text-emerald-300">B</strong></div>
              <div className="flex justify-between"><span>Đổi Súng / Melee</span><strong className="text-amber-400">1 2 3 / 4</strong></div>
              <div className="flex justify-between"><span>Soi / Kiểm Tra Súng</span><strong className="text-amber-300">V</strong></div>
              <div className="flex justify-between"><span>Đổi Góc Nhìn (FPS/TPS)</span><strong className="text-emerald-300">X</strong></div>
              <div className="flex justify-between"><span>Đặt / Xóa Bom Keo</span><strong className="text-sky-400">G / T</strong></div>
              <div className="flex justify-between"><span>Ném Lựu Đạn</span><strong className="text-orange-400">Z</strong></div>
              <div className="flex justify-between"><span>Túi Cứu Thương</span><strong className="text-emerald-400">5 hoặc H</strong></div>
              <div className="flex justify-between"><span>Nhảy / Ngồi / Lướt</span><strong className="text-white">Space / C / Shift+C</strong></div>
            </div>
          )}

          {/* Killfeed */}
          <div className="flex flex-col items-end gap-1.5 mt-1">
            {hud.killFeed.map((item) => (
              <div
                key={item.id}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                  item.isPlayerInvolved
                    ? 'border-amber-400/40 bg-[#0B0E14]/92 text-white'
                    : 'border-white/10 bg-[#0B0E14]/82 text-slate-300'
                }`}
              >
                <span className={item.killer === 'Bạn' ? 'text-amber-400 font-bold' : ''}>{item.killer}</span>
                <span className="mx-1.5 text-slate-500">[{item.weapon}{item.headshot ? ' HS' : ''}]</span>
                <span className={item.victim === 'Bạn' ? 'text-red-400 font-bold' : ''}>{item.victim}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Center Crosshair + Hitmarker + Headshot Effect (Combat Only) */}
      {hud.phase === 'combat' && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="relative h-0 w-0">
            {/* Center dot */}
            <div className="absolute -left-[2px] -top-[2px] h-1 w-1 rounded-full bg-white" />
            {/* 4 Dynamic ticks */}
            <div className="absolute -left-[1px] w-[2px] h-2.5 bg-white/90" style={{ top: -(spreadPx + 10) }} />
            <div className="absolute -left-[1px] w-[2px] h-2.5 bg-white/90" style={{ top: spreadPx }} />
            <div className="absolute -top-[1px] h-[2px] w-2.5 bg-white/90" style={{ left: -(spreadPx + 10) }} />
            <div className="absolute -top-[1px] h-[2px] w-2.5 bg-white/90" style={{ left: spreadPx }} />

            {/* Hitmarker X (Double-ring crimson glow on Headshot) */}
            {hud.hitMarker !== 'none' && (
              <div
                className={`absolute -left-3.5 -top-3.5 h-7 w-7 ${
                  hud.hitMarker === 'head' ? 'text-red-500 scale-125' : 'text-amber-300'
                }`}
              >
                {hud.hitMarker === 'head' && (
                  <div className="absolute inset-0 rounded-full border-2 border-amber-400/90" />
                )}
                <svg viewBox="0 0 24 24" className="h-7 w-7 stroke-current" strokeWidth={hud.hitMarker === 'head' ? 3 : 2.5}>
                  <line x1="4" y1="4" x2="9" y2="9" />
                  <line x1="20" y1="4" x2="15" y2="9" />
                  <line x1="4" y1="20" x2="9" y2="15" />
                  <line x1="20" y1="20" x2="15" y2="15" />
                </svg>
              </div>
            )}

            {/* Center Headshot Banner Callout */}
            {hud.headshotBanner && (
              <div
                key={hud.headshotBanner.seq}
                className="headshot-pop absolute left-0 -top-24 whitespace-nowrap rounded-lg border border-red-500/70 bg-[#0B0E14]/92 px-3.5 py-1 font-display text-sm font-bold tracking-wider text-red-400 shadow-lg"
              >
                <span className="text-amber-300 mr-1.5">★</span>
                {hud.headshotBanner.label}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Damage Popups */}
      {damagePops.map((pop) => (
        <div
          key={pop.id}
          className={`damage-pop pointer-events-none fixed font-display text-lg font-bold ${
            pop.headshot ? 'text-red-500 text-2xl' : pop.armorHit ? 'text-amber-300' : 'text-white'
          }`}
          style={{ left: pop.x, top: pop.y, textShadow: '0 2px 6px rgba(0,0,0,0.9)' }}
        >
          {pop.headshot ? `${pop.amount}!` : pop.amount}
        </div>
      ))}

      {/* Plane / Parachute Prompt */}
      {(hud.phase === 'plane' || hud.phase === 'parachute') && (
        <div className="pointer-events-auto fixed bottom-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3">
          {hud.phase === 'parachute' && (
            <div className="rounded-lg border border-white/15 bg-[#0B0E14]/90 px-4 py-1.5 font-mono-hud text-xs text-slate-200">
              Độ cao: <strong className="text-amber-400">{hud.altitude}m</strong>
            </div>
          )}
          <button
            type="button"
            onClick={onJumpPlane}
            className="rounded-xl bg-amber-500 px-7 py-3 font-display text-base font-bold tracking-wider text-slate-950 hover:bg-amber-400 cursor-pointer shadow-lg"
          >
            {hud.phase === 'plane' ? 'NHẢY DÙ NGAY (SPACE)' : 'TĂNG TỐC HẠ CÁNH (SPACE)'}
          </button>
        </div>
      )}

      {/* Channel Progress Bar (Reload / Medkit) */}
      {(hud.isReloading || hud.isHealing) && (
        <div className="fixed bottom-36 left-1/2 -translate-x-1/2 w-52 rounded-lg border border-white/15 bg-[#0B0E14]/92 p-2">
          <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-200">
            <span>{hud.isHealing ? 'Đang dùng Túi Cứu Thương' : 'Đang nạp đạn'}</span>
            <span className="font-mono-hud">
              {Math.round((hud.isHealing ? hud.healProgress : hud.reloadProgress) * 100)}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full ${hud.isHealing ? 'bg-emerald-400' : 'bg-amber-400'}`}
              style={{ width: `${Math.round((hud.isHealing ? hud.healProgress : hud.reloadProgress) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Nearby Loot Prompt (Desktop) */}
      {!mobileMode && hud.nearbyLootLabel && hud.phase === 'combat' && (
        <button
          type="button"
          onClick={onPickup}
          className="pointer-events-auto fixed bottom-32 left-1/2 -translate-x-1/2 rounded-lg border border-amber-400/50 bg-[#0B0E14]/92 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer"
        >
          Nhấn F để nhặt: {hud.nearbyLootLabel}
        </button>
      )}

      {/* Weapon Inspect Badge */}
      {hud.isInspecting && hud.inspectWeaponName && hud.phase === 'combat' && (
        <div
          className={`fixed bottom-24 left-1/2 -translate-x-1/2 rounded-lg border px-4 py-1.5 font-display text-xs font-bold tracking-wider whitespace-nowrap shadow-xl ${
            hud.isSpecialInspect
              ? 'border-rose-400/80 bg-gradient-to-r from-amber-500/25 via-[#0B0E14]/95 to-rose-500/25 text-amber-200'
              : 'border-amber-400/50 bg-[#0B0E14]/90 text-amber-300'
          }`}
        >
          {hud.isSpecialInspect ? '★ KIỂM TRA ĐẶC BIỆT LV.7 · ' : 'ĐANG KIỂM TRA: '}
          {hud.inspectWeaponName}
        </div>
      )}

      {/* Mobile Touch Controls */}
      {mobileMode && (
        <>
          <MobileControls
            hud={hud}
            settings={settings}
            onMove={onMobileMove}
            onLook={onMobileLook}
            onJump={onJump}
            onFireTouch={onFireTouch}
            onToggleAds={onToggleAds}
            onToggleCrouch={onToggleCrouch}
            onReload={onReload}
            onInspectWeapon={onInspectWeapon}
            onGloo={onGloo}
            onThrowGrenade={onThrowGrenade}
            onHeal={onHeal}
            onPickup={onPickup}
            onToggleCameraMode={onToggleCameraMode}
            onSelectSlot={onSelectSlot}
            onOpenShop={onOpenShop}
          />
          {hud.phase === 'combat' && (
            <div className="pointer-events-none fixed bottom-[17%] left-1/2 -translate-x-1/2 w-52 rounded-xl border border-white/15 bg-[#0B0E14]/88 px-3 py-1.5">
              <div className="mb-1 flex items-center justify-between font-mono-hud text-[11px]">
                <span className="text-amber-400">EP {hud.ep}</span>
                <span className="font-bold text-white">HP {hud.hp}/{hud.maxHp}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className={`h-full transition-all ${hud.hp < 60 ? 'bg-red-500' : 'bg-slate-100'}`}
                  style={{ width: `${Math.min(100, (hud.hp / hud.maxHp) * 100)}%` }}
                />
              </div>
            </div>
          )}
        </>
      )}

      {/* Desktop Bottom Combat HUD Dock */}
      {!mobileMode && hud.phase === 'combat' && (
        <div className="fixed bottom-4 inset-x-4 flex items-end justify-between gap-4">
          {/* Bottom-Left: Utility Items (Medkit, Gloo Wall, Grenade, Inspect) + Armor */}
          <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={onHeal}
              disabled={hud.medkits <= 0 || hud.hp >= hud.maxHp}
              className="flex flex-col items-center rounded-xl border border-white/15 bg-[#0B0E14]/88 px-2.5 py-2 text-xs hover:border-emerald-400/60 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="font-bold text-emerald-400">HỒI MÁU (H)</span>
              <span className="font-mono-hud text-white">x{hud.medkits}</span>
            </button>

            <button
              type="button"
              onClick={onGloo}
              className="flex flex-col items-center rounded-xl border border-white/15 bg-[#0B0E14]/88 px-2.5 py-2 text-xs hover:border-sky-400/60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="font-bold text-sky-400">BOM KEO (G)</span>
              <span className="font-mono-hud text-white">∞</span>
            </button>

            <button
              type="button"
              onClick={onClearGloo}
              disabled={hud.activeGlooCount === 0}
              className="flex flex-col items-center rounded-xl border border-white/15 bg-[#0B0E14]/88 px-2.5 py-2 text-xs hover:border-rose-400/60 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="font-bold text-rose-400">XÓA KEO (T)</span>
              <span className="font-mono-hud text-white">{hud.activeGlooCount}</span>
            </button>

            <button
              type="button"
              onClick={onThrowGrenade}
              disabled={!hud.infiniteGrenades && hud.grenades <= 0}
              className="flex flex-col items-center rounded-xl border border-white/15 bg-[#0B0E14]/88 px-2.5 py-2 text-xs hover:border-orange-400/60 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="font-bold text-orange-400">LỰU ĐẠN (Z)</span>
              <span className="font-mono-hud text-white">{hud.infiniteGrenades ? '∞' : `x${hud.grenades}`}</span>
            </button>

            <button
              type="button"
              onClick={onInspectWeapon}
              className={`flex flex-col items-center rounded-xl border px-2.5 py-2 text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                hud.isInspecting
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                  : 'border-white/15 bg-[#0B0E14]/88 text-slate-200 hover:border-amber-400/60'
              }`}
            >
              <span className="font-bold text-amber-300">SOI (V)</span>
              <span className="font-mono-hud text-slate-300">Vũ Khí</span>
            </button>

            <button
              type="button"
              onClick={onOpenShop}
              className="flex flex-col items-center rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-2 text-xs hover:bg-emerald-500/25 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="font-bold text-emerald-300">SHOP (B)</span>
              <span className="font-mono-hud text-white">${hud.matchCash.toLocaleString()}</span>
            </button>

            <div className="hidden xl:flex items-center gap-2 rounded-xl border border-white/12 bg-[#0B0E14]/88 px-3 py-2 text-xs text-slate-300 whitespace-nowrap shrink-0">
              <Shield className="h-4 w-4 text-indigo-400" />
              <div className="font-mono-hud">
                <div>Mũ Lv.{hud.helmetLevel}</div>
                <div>Giáp Lv.{hud.vestLevel}</div>
              </div>
            </div>
          </div>

          {/* Bottom-Center: HP & EP Bars */}
          <div className="w-64 md:w-80 rounded-xl border border-white/15 bg-[#0B0E14]/90 px-4 py-2.5">
            <div className="mb-1 flex items-center justify-between font-mono-hud text-xs">
              <span className="text-amber-400">EP {hud.ep}/{hud.maxEp}</span>
              <span className="font-bold text-white">HP {hud.hp}/{hud.maxHp}</span>
            </div>
            <div className="mb-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${Math.min(100, (hud.ep / hud.maxEp) * 100)}%` }}
              />
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full transition-all ${hud.hp < 60 ? 'bg-red-500' : 'bg-slate-100'}`}
                style={{ width: `${Math.min(100, (hud.hp / hud.maxHp) * 100)}%` }}
              />
            </div>
          </div>

          {/* Bottom-Right: Weapon Slots + Action Buttons */}
          <div className="pointer-events-auto flex items-end gap-2">
            <div className="flex flex-col gap-1.5 mr-1">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={onToggleAds}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    hud.isAds
                      ? 'border-amber-400 bg-amber-500/25 text-amber-300'
                      : 'border-white/15 bg-[#0B0E14]/88 text-slate-300'
                  }`}
                >
                  Ngắm (E)
                </button>
                <button
                  type="button"
                  onClick={onToggleCrouch}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    hud.isCrouching
                      ? 'border-amber-400 bg-amber-500/25 text-amber-300'
                      : 'border-white/15 bg-[#0B0E14]/88 text-slate-300'
                  }`}
                >
                  Ngồi (C)
                </button>
                <button
                  type="button"
                  onClick={onReload}
                  className="rounded-lg border border-white/15 bg-[#0B0E14]/88 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 cursor-pointer"
                >
                  Nạp (R)
                </button>
              </div>
              <button
                type="button"
                onMouseDown={() => onFireTouch(true)}
                onMouseUp={() => onFireTouch(false)}
                onMouseLeave={() => onFireTouch(false)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  onFireTouch(true);
                }}
                onTouchEnd={() => onFireTouch(false)}
                className="flex md:hidden items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 font-display text-sm font-bold text-white active:bg-red-500"
              >
                <Crosshair className="h-4 w-4" />
                <span>BẮN</span>
              </button>
            </div>

            <div className="flex gap-1.5">
              {([0, 1, 2, 3] as const).map((idx) => {
                const slot = hud.slots[idx];
                const spec = slot ? WEAPONS[slot.id] : null;
                const lv = slot ? hud.weaponLevels[slot.id] ?? 1 : 1;
                const active = hud.activeSlot === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSelectSlot(idx)}
                    disabled={!slot}
                    className={`min-w-[82px] rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer disabled:opacity-40 ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-white'
                        : 'border-white/15 bg-[#0B0E14]/88 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>[{idx + 1}]</span>
                      <span>
                        {spec ? `${spec.category} Lv.${lv}` : idx === 3 ? 'MELEE' : 'TRỐNG'}
                      </span>
                    </div>
                    <div className="font-display text-xs font-bold truncate mt-0.5">
                      {spec ? spec.name : 'Chưa có'}
                    </div>
                    {slot && spec && (
                      <div className="font-mono-hud text-xs text-amber-300 mt-0.5">
                        {spec.isMelee ? (spec.backstabHeadshot ? 'Đâm lén HS' : 'Cận chiến') : `${slot.ammoInMag}/${slot.ammoReserve}`}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
