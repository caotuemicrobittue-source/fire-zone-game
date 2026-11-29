import { Crosshair, Move, Sliders, Smartphone, Target, X } from 'lucide-react';
import { useState } from 'react';
import { GameSettings, getMobileHudPreset, MobileHudPresetId } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  mobileMode: boolean;
  onToggleMobileMode: () => void;
  onChangeSettings: (next: GameSettings) => void;
  onOpenHudEditor: () => void;
  onClose: () => void;
}

const MOBILE_PRESETS: { id: MobileHudPresetId; title: string; desc: string }[] = [
  { id: 'ff_2finger', title: '2 Ngón FF Chuẩn', desc: 'Cân bằng, dễ làm quen cho mọi màn hình' },
  { id: 'ff_3finger', title: '3 Ngón Chiến Thuật', desc: 'Nút bắn trái trên cao, đặt keo siêu nhanh' },
  { id: 'ff_4finger', title: '4 Ngón Pro Claw', desc: 'Tối ưu nhảy + ngắm + bắn cùng lúc' },
];

export function SettingsModal({
  settings,
  mobileMode,
  onToggleMobileMode,
  onChangeSettings,
  onOpenHudEditor,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'aim' | 'mobile'>('aim');

  const update = (patch: Partial<GameSettings>) => {
    onChangeSettings({
      ...settings,
      ...patch,
    });
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0B0E14]/88 p-4">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-white/15 bg-[#111622] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white">
                CÀI ĐẶT CHIẾN ĐẤU & MOBILE (FF)
              </h2>
              <p className="text-xs text-slate-400">
                Tùy chỉnh Auto Aim, Auto Bắn khi ngắm trúng và bố cục nút cảm ứng giống Free Fire
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-300 hover:border-white/30 hover:text-white cursor-pointer"
            aria-label="Đóng Cài Đặt"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-white/10 bg-[#0B0E14]/60 px-5 py-3">
          <button
            type="button"
            onClick={() => setTab('aim')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              tab === 'aim'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>Hỗ Trợ Ngắm Mobile</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('mobile')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              tab === 'mobile'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Giao Diện Mobile (FF)</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'aim' ? (
            <>
              {/* Mobile-only requirement notice */}
              <div
                className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                  mobileMode
                    ? 'border-sky-400/35 bg-sky-500/10'
                    : 'border-amber-400/45 bg-amber-500/12'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <Smartphone className={`h-4 w-4 shrink-0 mt-0.5 ${mobileMode ? 'text-sky-300' : 'text-amber-300'}`} />
                  <div className="text-xs">
                    <div className={`font-bold ${mobileMode ? 'text-sky-200' : 'text-amber-200'}`}>
                      {mobileMode
                        ? 'Chế Độ Mobile Đang Bật — Hỗ trợ Auto Aim & Auto Bắn đang hoạt động'
                        : 'Auto Aim & Auto Bắn Chỉ Dành Riêng Cho Chế Độ Mobile'}
                    </div>
                    <div className="text-slate-300 mt-0.5">
                      {mobileMode
                        ? 'Các tùy chọn bên dưới chỉ áp dụng khi bạn chơi bằng điều khiển cảm ứng Mobile.'
                        : 'Trên PC chuột/phím sẽ không dùng Auto Aim & Auto Bắn. Bật Chế Độ Mobile để sử dụng.'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleMobileMode}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                    mobileMode
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  }`}
                >
                  {mobileMode ? 'ĐANG BẬT' : 'Bật Mobile'}
                </button>
              </div>

              {/* Auto Aim Toggle (Mobile Only) */}
              <div
                className={`rounded-xl border border-white/12 bg-[#0B0E14]/88 p-4 space-y-3 transition-opacity ${
                  mobileMode ? '' : 'opacity-55'
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Target className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-white">Auto Aim (Tự Động Bám Tâm)</span>
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                          CHỈ MOBILE
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Tự động hút nhẹ tâm ngắm vào kẻ địch trong tầm nhìn khi vuốt cảm ứng hoặc mở ống ngắm trên Mobile.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!mobileMode}
                    onClick={() => update({ autoAim: !settings.autoAim })}
                    className={`min-w-[76px] rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                      !mobileMode
                        ? 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                        : settings.autoAim
                        ? 'bg-emerald-500 text-slate-950 cursor-pointer'
                        : 'border border-white/15 bg-white/5 text-slate-300 cursor-pointer'
                    }`}
                  >
                    {settings.autoAim ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                  </button>
                </div>

                {settings.autoAim && (
                  <div className="border-t border-white/10 pt-3">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-slate-300 font-medium">Độ mạnh bám tâm (Mobile)</span>
                      <span className="font-mono-hud font-bold text-amber-300">
                        {Math.round(settings.autoAimStrength * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={1}
                      step={0.05}
                      disabled={!mobileMode}
                      value={settings.autoAimStrength}
                      onChange={(e) => update({ autoAimStrength: Number(e.target.value) })}
                      className="w-full accent-amber-400 cursor-pointer disabled:cursor-not-allowed"
                    />
                  </div>
                )}
              </div>

              {/* Auto Fire on Target Toggle (Mobile Only) */}
              <div
                className={`rounded-xl border border-white/12 bg-[#0B0E14]/88 p-4 transition-opacity ${
                  mobileMode ? '' : 'opacity-55'
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Crosshair className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-white">
                          Chỉ Cần Đưa Tâm Vô Là Auto Bắn
                        </span>
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                          CHỈ MOBILE
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Khi chơi Mobile và đưa hồng tâm trúng người địch, vũ khí sẽ tự động khai hỏa ngay mà không cần nhấn nút Bắn.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!mobileMode}
                    onClick={() => update({ autoFireOnTarget: !settings.autoFireOnTarget })}
                    className={`min-w-[76px] rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                      !mobileMode
                        ? 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                        : settings.autoFireOnTarget
                        ? 'bg-rose-500 text-white cursor-pointer'
                        : 'border border-white/15 bg-white/5 text-slate-300 cursor-pointer'
                    }`}
                  >
                    {settings.autoFireOnTarget ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                  </button>
                </div>
              </div>

              {/* Sensitivity Controls */}
              <div className="rounded-xl border border-white/12 bg-[#0B0E14]/88 p-4 space-y-3">
                <div className="text-sm font-bold text-white">Độ Nhạy Cảm Ứng / Vuốt Tâm (Mobile)</div>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-slate-300">Nhìn Xung Quanh (Mobile)</span>
                    <span className="font-mono-hud text-sky-300">{Math.round(settings.mobileSensitivity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.5}
                    step={0.05}
                    value={settings.mobileSensitivity}
                    onChange={(e) => update({ mobileSensitivity: Number(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-slate-300">Ống Ngắm (Scope / ADS)</span>
                    <span className="font-mono-hud text-amber-300">{Math.round(settings.adsSensitivity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={2.0}
                    step={0.05}
                    value={settings.adsSensitivity}
                    onChange={(e) => update({ adsSensitivity: Number(e.target.value) })}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Mobile Mode Master Toggle */}
              <div className="rounded-xl border border-white/12 bg-[#0B0E14]/88 p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-white">Chế Độ Mobile / Cảm Ứng</div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Hiển thị cần điều khiển, nút bắn, bom keo và thanh đổi súng giống Free Fire
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleMobileMode}
                  className={`min-w-[84px] rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                    mobileMode
                      ? 'bg-sky-500 text-slate-950'
                      : 'border border-white/15 bg-white/5 text-slate-300'
                  }`}
                >
                  {mobileMode ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                </button>
              </div>

              {/* Mobile Layout Presets */}
              <div className="rounded-xl border border-white/12 bg-[#0B0E14]/88 p-4 space-y-3">
                <div className="text-sm font-bold text-white">Chọn Kiểu Điều Khiển Mobile (Nhiều Lựa Chọn)</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {MOBILE_PRESETS.map((p) => {
                    const active = settings.mobilePreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          update({
                            mobilePreset: p.id,
                            showLeftFire: p.id === 'ff_2finger' ? settings.showLeftFire : true,
                            hudLayout: getMobileHudPreset(p.id),
                          })
                        }
                        className={`rounded-xl border p-3 text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500/18 text-white'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="font-display text-xs font-bold">{p.title}</div>
                        <div className="mt-1 text-[11px] text-slate-400 leading-snug">{p.desc}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-3">
                  <div>
                    <div className="text-xs font-bold text-white">Nút Bắn Bên Trái (Kiểu Free Fire)</div>
                    <div className="text-[11px] text-slate-400">Hỗ trợ vừa bắn vừa đặt bom keo bằng tay phải</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => update({ showLeftFire: !settings.showLeftFire })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                      settings.showLeftFire
                        ? 'bg-emerald-500 text-slate-950'
                        : 'border border-white/15 bg-white/5 text-slate-300'
                    }`}
                  >
                    {settings.showLeftFire ? 'BẬT' : 'TẮT'}
                  </button>
                </div>
              </div>

              {/* Open Custom HUD Editor */}
              <button
                type="button"
                onClick={onOpenHudEditor}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 font-display text-sm font-bold tracking-wide text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                <Move className="h-4 w-4" />
                <span>TÙY CHỈNH VỊ TRÍ & TO/NHỎ TỪNG NÚT HUD</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
