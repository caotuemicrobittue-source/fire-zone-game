import { Coins, Shield, ShoppingBag, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { MATCH_SHOP_ITEMS, MatchShopCategory, MAX_WEAPON_LEVEL, WEAPONS } from '../game/types';

interface MatchShopModalProps {
  matchCash: number;
  weaponLevels: Record<string, number>;
  onBuyItem: (itemId: string) => void;
  onClose: () => void;
}

const SHOP_TABS: Array<{ id: 'ALL' | MatchShopCategory; label: string }> = [
  { id: 'ALL', label: 'Tất Cả' },
  { id: 'AR', label: 'Súng Trường' },
  { id: 'SMG_SG', label: 'SMG & Shotgun' },
  { id: 'SR_MG', label: 'Sniper & Hạng Nặng' },
  { id: 'GEAR', label: 'Cận Chiến & Trang Bị' },
];

export function MatchShopModal({
  matchCash,
  weaponLevels,
  onBuyItem,
  onClose,
}: MatchShopModalProps) {
  const [tab, setTab] = useState<'ALL' | MatchShopCategory>('ALL');

  const items = MATCH_SHOP_ITEMS.filter((item) => (tab === 'ALL' ? true : item.category === tab));

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0B0E14]/88 p-4">
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col rounded-2xl border border-amber-400/35 bg-[#111622] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white">
                CỬA HÀNG VŨ KHÍ TRONG TRẬN (B)
              </h2>
              <p className="text-xs text-slate-400">
                Tiêu diệt địch, gây sát thương và mở thùng thính để nhận thêm tiền mua trang bị
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3.5 py-2 font-mono-hud text-sm font-bold text-emerald-300 whitespace-nowrap shrink-0">
              <Coins className="h-4 w-4 text-emerald-400" />
              <span>${matchCash.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-300 hover:border-white/30 hover:text-white cursor-pointer"
              aria-label="Đóng Cửa Hàng"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 bg-[#0B0E14]/60 px-5 py-3">
          {SHOP_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                tab === t.id
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-white/12 bg-white/5 text-slate-300 hover:border-white/25'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Item Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((item) => {
              const canAfford = matchCash >= item.price;
              const wSpec = item.weaponId ? WEAPONS[item.weaponId] : null;
              const wLv = item.weaponId ? weaponLevels[item.weaponId] ?? 1 : 0;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-white/12 bg-[#0B0E14]/90 p-3.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {item.subtitle}
                        </div>
                      </div>
                      {item.weaponId ? (
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono-hud text-[10px] font-bold shrink-0 ${
                            wLv >= MAX_WEAPON_LEVEL
                              ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                              : 'border-white/15 bg-white/5 text-slate-300'
                          }`}
                        >
                          Lv.{wLv}
                        </span>
                      ) : (
                        <Shield className="h-4 w-4 text-sky-400 shrink-0" />
                      )}
                    </div>

                    {wSpec && (
                      <div className="mt-2.5 flex items-center gap-3 font-mono-hud text-[11px] text-slate-300">
                        <span>ST: <strong className="text-amber-300">{wSpec.damage}</strong></span>
                        {!wSpec.isMelee && (
                          <span>Đạn: <strong className="text-sky-300">{wSpec.magSize}/{wSpec.ammoReserveInit}</strong></span>
                        )}
                        {wLv >= MAX_WEAPON_LEVEL && (
                          <span className="inline-flex items-center gap-0.5 text-amber-300">
                            <Sparkles className="h-3 w-3" />
                            <span>Max</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onBuyItem(item.id)}
                    disabled={!canAfford}
                    className={`mt-3 flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                      canAfford
                        ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                        : 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <span>{canAfford ? 'MUA NGAY' : 'CHƯA ĐỦ TIỀN'}</span>
                    <span className="font-mono-hud">${item.price.toLocaleString()}</span>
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
