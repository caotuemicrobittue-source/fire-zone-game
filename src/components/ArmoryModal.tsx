import { ArrowUpCircle, Box, Check, Coins, Lock, Palette, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import {
  CASE_DUPLICATE_REFUND,
  CASE_RARITY_LABELS,
  CASE_WEAPON_SKIN_PRICE,
  DEFAULT_FREE_WEAPON_SKINS,
  getCaseWeaponSkins,
  getWeaponLevelDamageMult,
  getWeaponLevelReloadMult,
  getWeaponUpgradeCost,
  LV7_SPECIAL_INSPECT_TITLES,
  MAX_WEAPON_LEVEL,
  WEAPON_SKINS,
  WEAPONS,
  WeaponId,
  WeaponSkinId,
  WeaponSkinPreset,
} from '../game/types';

export interface CaseOpenResult {
  skin: WeaponSkinPreset;
  isNew: boolean;
  refund: number;
}

interface ArmoryModalProps {
  gold: number;
  weaponSkinId: WeaponSkinId;
  ownedWeaponSkins: WeaponSkinId[];
  weaponLevels: Record<string, number>;
  onSelectWeaponSkin: (skin: WeaponSkinId, knownOwnedSkin?: WeaponSkinId) => void;
  onOpenWeaponCase: () => CaseOpenResult | null;
  onUpgradeWeapon: (weaponId: WeaponId) => void;
  onClose: () => void;
}

const CATEGORIES: Array<'ALL' | 'AR' | 'SMG' | 'SG' | 'SR' | 'MG' | 'HG' | 'MELEE'> = [
  'ALL',
  'AR',
  'SMG',
  'SG',
  'SR',
  'MG',
  'HG',
  'MELEE',
];

const WIN_SLOT_INDEX = 23;
const STRIP_LEN = 29;
const CARD_STEP_PX = 148;

export function ArmoryModal({
  gold,
  weaponSkinId,
  ownedWeaponSkins,
  weaponLevels,
  onSelectWeaponSkin,
  onOpenWeaponCase,
  onUpgradeWeapon,
  onClose,
}: ArmoryModalProps) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('ALL');
  const [rolling, setRolling] = useState(false);
  const [stripSkins, setStripSkins] = useState<WeaponSkinPreset[]>([]);
  const [stripShiftPx, setStripShiftPx] = useState(0);
  const [caseResult, setCaseResult] = useState<CaseOpenResult | null>(null);

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const standardSkins = WEAPON_SKINS.filter((s) => !s.requiresMaxLevel && !s.requiresCase);
  const animatedSkins = WEAPON_SKINS.filter((s) => s.requiresMaxLevel);
  const caseSkins = getCaseWeaponSkins();

  const effectiveOwned = ownedWeaponSkins?.length ? ownedWeaponSkins : DEFAULT_FREE_WEAPON_SKINS;
  const hasAnyMaxWeapon =
    Object.values(weaponLevels).some((lv) => lv >= MAX_WEAPON_LEVEL) ||
    animatedSkins.every((s) => effectiveOwned.includes(s.id));
  const ownedCaseCount = caseSkins.filter((s) => effectiveOwned.includes(s.id)).length;

  const weaponList = Object.values(WEAPONS).filter((w) =>
    category === 'ALL' ? true : w.category === category
  );

  const handleOpenCase = () => {
    if (rolling || gold < CASE_WEAPON_SKIN_PRICE) return;
    const result = onOpenWeaponCase();
    if (!result) return;

    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    const strip: WeaponSkinPreset[] = [];
    for (let i = 0; i < STRIP_LEN; i++) {
      if (i === WIN_SLOT_INDEX) {
        strip.push(result.skin);
      } else {
        strip.push(caseSkins[Math.floor(Math.random() * caseSkins.length)]);
      }
    }

    setCaseResult(null);
    setStripSkins(strip);
    setStripShiftPx(0);
    setRolling(true);

    // Trigger slide after mount of 0px position
    const jitter = Math.round((Math.random() - 0.5) * 44);
    const targetShift = WIN_SLOT_INDEX * CARD_STEP_PX + jitter;
    const startTimer = window.setTimeout(() => {
      setStripShiftPx(targetShift);
    }, 35);
    timersRef.current.push(startTimer);

    // Sound ticks accelerating/decelerating smoothly
    const tickTimes = [80, 170, 270, 385, 515, 665, 835, 1025, 1245, 1495, 1775, 2085, 2410];
    tickTimes.forEach((ms) => {
      const tid = window.setTimeout(() => soundEngine.playCaseTick(), ms);
      timersRef.current.push(tid);
    });

    const endTimer = window.setTimeout(() => {
      setRolling(false);
      setCaseResult(result);
      const isHigh = result.skin.rarity === 'legendary' || result.skin.rarity === 'mythic';
      soundEngine.playCaseWin(isHigh);
    }, 2800);
    timersRef.current.push(endTimer);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0E14]/90 p-4">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl border border-white/15 bg-[#111622] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-white">
              KHO VŨ KHÍ, HÒM SKIN & NÂNG CẤP LV.{MAX_WEAPON_LEVEL}
            </h2>
            <p className="text-xs text-slate-400">
              Mở Hòm 1.000 Vàng để sở hữu 10 Diện Mạo Đặc Biệt & nâng cấp Lv.{MAX_WEAPON_LEVEL} mở khóa Kiểm Tra Đặc Biệt cho từng khẩu!
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/12 px-3.5 py-2 font-mono-hud text-sm font-bold text-amber-300 whitespace-nowrap shrink-0">
              <Coins className="h-4 w-4 text-amber-400" />
              <span>{gold.toLocaleString()} Vàng</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-300 hover:border-white/30 hover:text-white cursor-pointer"
              aria-label="Đóng Kho Súng"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1,000-Gold Weapon Skin Case Section */}
          <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-[#161b2c] via-[#0e1320] to-[#1a1323] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Box className="h-5 w-5 text-amber-400" />
                  <h3 className="font-display text-base font-bold tracking-wide text-amber-300">
                    HÒM DIỆN MẠO VŨ KHÍ ĐẶC BIỆT
                  </h3>
                  <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono-hud text-[11px] font-bold text-amber-200">
                    {ownedCaseCount}/{caseSkins.length} ĐÃ CÓ
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-300">
                  Mở ra 1 trong 10 diện mạo 3D kèm phụ kiện (vây tản nhiệt, sừng quỷ, gai tinh thể, vòng hào quang). Trùng hoàn {CASE_DUPLICATE_REFUND} Vàng.
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenCase}
                disabled={rolling || gold < CASE_WEAPON_SKIN_PRICE}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 ${
                  rolling
                    ? 'border border-amber-400/40 bg-amber-500/20 text-amber-200 cursor-wait'
                    : gold >= CASE_WEAPON_SKIN_PRICE
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer shadow-lg shadow-amber-500/20'
                    : 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Box className="h-4 w-4" />
                <span>
                  {rolling
                    ? 'ĐANG MỞ HÒM...'
                    : `MỞ HÒM · ${CASE_WEAPON_SKIN_PRICE.toLocaleString()} VÀNG`}
                </span>
              </button>
            </div>

            {/* Rarity Odds Row */}
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-slate-400 font-medium">Tỉ lệ:</span>
              {(['rare', 'epic', 'legendary', 'mythic'] as const).map((rar) => {
                const info = CASE_RARITY_LABELS[rar];
                const pct = rar === 'rare' ? '52%' : rar === 'epic' ? '33%' : rar === 'legendary' ? '13.5%' : '1.5%';
                return (
                  <span
                    key={rar}
                    className="rounded-md border px-2 py-0.5 font-semibold"
                    style={{
                      color: info.color,
                      backgroundColor: info.bg,
                      borderColor: `${info.color}55`,
                    }}
                  >
                    {info.label} · {pct}
                  </span>
                );
              })}
            </div>

            {/* Case Spinner Strip */}
            {(rolling || stripSkins.length > 0) && (
              <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#070a11] py-3">
                {/* Center Selector Needle */}
                <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-0.5 -translate-x-1/2 bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
                <div
                  className="flex items-center gap-2"
                  style={{
                    paddingLeft: 'calc(50% - 70px)',
                    transform: `translateX(-${stripShiftPx}px)`,
                    transition: rolling ? 'transform 2.7s cubic-bezier(0.12, 0.85, 0.18, 1)' : 'none',
                  }}
                >
                  {stripSkins.map((skin, idx) => {
                    const rar = CASE_RARITY_LABELS[skin.rarity || 'rare'];
                    return (
                      <div
                        key={`${skin.id}_${idx}`}
                        className="flex w-[140px] shrink-0 flex-col items-center gap-1.5 rounded-lg border p-2.5 text-center"
                        style={{
                          borderColor: `${rar.color}66`,
                          backgroundColor: rar.bg,
                        }}
                      >
                        <span
                          className="h-6 w-12 rounded-md border border-white/30"
                          style={{ backgroundColor: skin.swatch }}
                        />
                        <div className="w-full truncate text-[11px] font-bold text-white">
                          {skin.name}
                        </div>
                        <span className="text-[10px] font-semibold" style={{ color: rar.color }}>
                          {rar.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Case Win Reveal Card */}
            {caseResult && !rolling && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5"
                style={{
                  borderColor: `${CASE_RARITY_LABELS[caseResult.skin.rarity || 'rare'].color}88`,
                  backgroundColor: CASE_RARITY_LABELS[caseResult.skin.rarity || 'rare'].bg,
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="h-10 w-10 shrink-0 rounded-lg border-2 border-white/40"
                    style={{ backgroundColor: caseResult.skin.swatch }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          color: CASE_RARITY_LABELS[caseResult.skin.rarity || 'rare'].color,
                          backgroundColor: '#0B0E14CC',
                        }}
                      >
                        {CASE_RARITY_LABELS[caseResult.skin.rarity || 'rare'].label}
                      </span>
                      <span className="text-xs font-bold text-emerald-300">
                        {caseResult.isNew
                          ? 'MỞ KHÓA DIỆN MẠO MỚI!'
                          : `ĐÃ SỞ HỮU · HOÀN +${caseResult.refund} VÀNG`}
                      </span>
                    </div>
                    <div className="font-display text-base font-bold text-white truncate">
                      {caseResult.skin.name}
                    </div>
                    <p className="text-[11px] text-slate-300 truncate">{caseResult.skin.desc}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectWeaponSkin(caseResult.skin.id, caseResult.skin.id)}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer shrink-0"
                >
                  <Check className="h-4 w-4" />
                  <span>TRANG BỊ NGAY</span>
                </button>
              </div>
            )}

            {/* 10 Case Weapon Skins Collection */}
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                BỘ SƯU TẬP 10 DIỆN MẠO HÒM SKIN
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {caseSkins.map((skin) => {
                  const owned = effectiveOwned.includes(skin.id);
                  const active = skin.id === weaponSkinId;
                  const rar = CASE_RARITY_LABELS[skin.rarity || 'rare'];
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => onSelectWeaponSkin(skin.id)}
                      className={`flex flex-col justify-between gap-1.5 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 text-white'
                          : owned
                          ? 'border-white/15 bg-white/5 text-slate-200 hover:border-white/35'
                          : 'border-white/8 bg-[#070a12]/80 text-slate-400 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-sm border border-white/35"
                            style={{ backgroundColor: skin.swatch }}
                          />
                          <span className="truncate text-xs font-bold">{skin.name}</span>
                        </div>
                        {!owned && <Lock className="h-3 w-3 shrink-0 text-slate-500" />}
                      </div>
                      <p className="text-[10px] leading-snug text-slate-400 line-clamp-2">
                        {skin.desc}
                      </p>
                      <div className="flex items-center justify-between text-[10px] font-semibold">
                        <span style={{ color: rar.color }}>{rar.label}</span>
                        <span className={active ? 'text-amber-300' : owned ? 'text-emerald-400' : 'text-slate-500'}>
                          {active ? 'Đang dùng' : owned ? 'Đã mở khóa' : 'Từ Hòm 1k'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Standard & Lv.7 Animated Skin Strip */}
          <div className="rounded-xl border border-white/10 bg-[#0B0E14]/85 p-4 space-y-3">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Palette className="h-4 w-4 text-amber-400" />
                <span>SKIN SÚNG THƯỜNG ({standardSkins.length} MẪU)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
                {standardSkins.map((skin) => {
                  const active = skin.id === weaponSkinId;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => onSelectWeaponSkin(skin.id)}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                        active
                          ? 'border-amber-400 bg-amber-500/18 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-sm border border-white/30"
                        style={{ backgroundColor: skin.swatch }}
                      />
                      <span className="truncate">{skin.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/10 pt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <span>5 SKIN CHUYỂN ĐỘNG ĐẶC BIỆT (MỞ KHÓA Ở LV.{MAX_WEAPON_LEVEL})</span>
                </div>
                {!hasAnyMaxWeapon && (
                  <span className="text-[11px] text-slate-400">
                    Nâng 1 khẩu bất kỳ lên Lv.{MAX_WEAPON_LEVEL} để mở khóa
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {animatedSkins.map((skin) => {
                  const active = skin.id === weaponSkinId;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => onSelectWeaponSkin(skin.id)}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 text-white'
                          : hasAnyMaxWeapon
                          ? 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:border-amber-400/70'
                          : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-sm border border-white/40"
                          style={{ backgroundColor: skin.swatch }}
                        />
                        <span className="truncate">{skin.name}</span>
                      </div>
                      {!hasAnyMaxWeapon && <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  category === cat
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-white/12 bg-white/5 text-slate-300 hover:border-white/25'
                }`}
              >
                {cat === 'ALL' ? 'Tất Cả' : cat}
              </button>
            ))}
          </div>

          {/* Weapons Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {weaponList.map((w) => {
              const lv = weaponLevels[w.id] ?? 1;
              const isMax = lv >= MAX_WEAPON_LEVEL;
              const cost = getWeaponUpgradeCost(lv);
              const canAfford = !isMax && gold >= cost;
              const dmgMult = getWeaponLevelDamageMult(lv);
              const reloadMult = getWeaponLevelReloadMult(lv);
              const scaledDamage = Math.round(w.damage * dmgMult);
              const scaledReload = (w.reloadTime * reloadMult).toFixed(2);
              const specialInspectTitle = LV7_SPECIAL_INSPECT_TITLES[w.id];

              return (
                <div
                  key={w.id}
                  className="flex flex-col justify-between rounded-xl border border-white/12 bg-[#0B0E14]/90 p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold tracking-wider text-slate-400">
                          {w.category}
                        </span>
                        <h3 className="font-display text-base font-bold text-white">
                          {w.name}
                        </h3>
                      </div>
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono-hud text-xs font-bold whitespace-nowrap shrink-0 ${
                          lv >= 5
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                            : 'border-white/15 bg-white/5 text-slate-200'
                        }`}
                      >
                        Lv.{lv}/{MAX_WEAPON_LEVEL}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 font-mono-hud text-xs">
                      <div className="rounded-lg bg-white/5 px-2.5 py-1.5">
                        <span className="text-slate-400">Sát thương: </span>
                        <strong className="text-amber-300">{scaledDamage}</strong>
                      </div>
                      <div className="rounded-lg bg-white/5 px-2.5 py-1.5">
                        <span className="text-slate-400">
                          {w.isMelee ? 'Tốc độ: ' : 'Nạp đạn: '}
                        </span>
                        <strong className="text-sky-300">
                          {w.isMelee ? `${w.fireRate}/s` : `${scaledReload}s`}
                        </strong>
                      </div>
                    </div>

                    <div
                      className={`mt-2.5 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                        isMax
                          ? 'border-amber-400/45 bg-amber-500/12 text-amber-200'
                          : 'border-white/8 bg-white/4 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-1 font-semibold">
                        <Sparkles className={`h-3 w-3 shrink-0 ${isMax ? 'text-amber-400' : 'text-slate-500'}`} />
                        <span>{isMax ? 'Kiểm Tra Đặc Biệt Lv.7 (Đã Mở):' : 'Mở Khóa Lv.7 (Phím V):'}</span>
                      </div>
                      <div className="mt-0.5 truncate font-medium">
                        {specialInspectTitle}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onUpgradeWeapon(w.id)}
                    disabled={!canAfford}
                    className={`mt-4 flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      isMax
                        ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300 cursor-default'
                        : canAfford
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                        : 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <ArrowUpCircle className="h-4 w-4" />
                    <span>
                      {isMax ? 'ĐÃ ĐẠT CẤP TỐI ĐA' : `NÂNG CẤP LV.${lv + 1} (${cost} Vàng)`}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
