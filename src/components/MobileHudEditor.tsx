import {
  Crosshair,
  Eye,
  Flame,
  Heart,
  Move,
  RotateCcw,
  Save,
  Shield,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  GameSettings,
  getMobileHudPreset,
  MOBILE_HUD_ELEMENT_LABELS,
  MobileHudElementId,
  MobileHudItemConfig,
  MobileHudPresetId,
} from '../game/types';

interface MobileHudEditorProps {
  settings: GameSettings;
  onSave: (next: GameSettings) => void;
  onCancel: () => void;
}

const PRESET_LABELS: { id: MobileHudPresetId; label: string }[] = [
  { id: 'ff_2finger', label: '2 Ngón FF' },
  { id: 'ff_3finger', label: '3 Ngón' },
  { id: 'ff_4finger', label: '4 Ngón Pro' },
];

export function MobileHudEditor({ settings, onSave, onCancel }: MobileHudEditorProps) {
  const [draft, setDraft] = useState<GameSettings>(() => ({
    ...settings,
    hudLayout: { ...settings.hudLayout },
  }));
  const [selectedId, setSelectedId] = useState<MobileHudElementId>('fire');
  const dragRef = useRef<{
    id: MobileHudElementId;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const selectedCfg = draft.hudLayout[selectedId];

  const updateItem = (id: MobileHudElementId, patch: Partial<MobileHudItemConfig>) => {
    setDraft((prev) => ({
      ...prev,
      hudLayout: {
        ...prev.hudLayout,
        [id]: {
          ...prev.hudLayout[id],
          ...patch,
        },
      },
    }));
  };

  const applyPreset = (presetId: MobileHudPresetId) => {
    setDraft((prev) => ({
      ...prev,
      mobilePreset: presetId,
      showLeftFire: presetId === 'ff_2finger' ? prev.showLeftFire : true,
      hudLayout: getMobileHudPreset(presetId),
    }));
  };

  const handleElementPointerDown = (id: MobileHudElementId, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setSelectedId(id);
    dragRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      origX: draft.hudLayout[id].x,
      origY: draft.hudLayout[id].y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleElementPointerMove = (id: MobileHudElementId, e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== id) return;
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const dxPct = ((e.clientX - drag.startX) / vw) * 100;
    const dyPct = ((e.clientY - drag.startY) / vh) * 100;
    updateItem(id, {
      x: Math.min(95, Math.max(5, Number((drag.origX + dxPct).toFixed(1)))),
      y: Math.min(95, Math.max(8, Number((drag.origY + dyPct).toFixed(1)))),
    });
  };

  const handleElementPointerUp = (id: MobileHudElementId) => {
    if (dragRef.current?.id === id) {
      dragRef.current = null;
    }
  };

  const allElements = (Object.keys(draft.hudLayout) as MobileHudElementId[]).filter(
    (id) => id !== 'leftFire' || draft.showLeftFire
  );

  const renderElementPreview = (id: MobileHudElementId) => {
    switch (id) {
      case 'joystick':
        return (
          <div className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/50 bg-[#0B0E14]/70">
            <div className="h-11 w-11 rounded-full border-2 border-amber-300 bg-amber-500/80" />
          </div>
        );
      case 'fire':
        return (
          <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-red-300 bg-red-600/90 text-white shadow-lg">
            <Crosshair className="h-6 w-6" />
            <span className="text-[9px] font-bold">BẮN</span>
          </div>
        );
      case 'leftFire':
        return (
          <div className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-amber-300 bg-red-600/85 text-white">
            <Crosshair className="h-5 w-5" />
            <span className="text-[8px] font-bold">TRÁI</span>
          </div>
        );
      case 'ads':
        return (
          <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-300/70 bg-[#0B0E14]/85 text-[11px] font-bold text-amber-200">
            Ngắm
          </div>
        );
      case 'jump':
        return (
          <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-sky-400/70 bg-[#0B0E14]/85 text-[11px] font-bold text-sky-300">
            Nhảy
          </div>
        );
      case 'crouch':
        return (
          <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/40 bg-[#0B0E14]/85 text-[11px] font-bold text-slate-200">
            Ngồi
          </div>
        );
      case 'reload':
        return (
          <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/40 bg-[#0B0E14]/85 text-[11px] font-bold text-slate-200">
            Nạp
          </div>
        );
      case 'gloo':
        return (
          <div className="flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-sky-400/80 bg-sky-500/25 text-[10px] font-bold text-sky-200">
            <Shield className="h-4 w-4" />
            <span>Keo</span>
          </div>
        );
      case 'medkit':
        return (
          <div className="flex h-11 w-11 flex-col items-center justify-center rounded-full border-2 border-emerald-400/70 bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
            <Heart className="h-4 w-4" />
            <span>Máu</span>
          </div>
        );
      case 'grenade':
        return (
          <div className="flex h-11 w-11 flex-col items-center justify-center rounded-full border-2 border-orange-400/70 bg-orange-500/20 text-[10px] font-bold text-orange-300">
            <Flame className="h-4 w-4" />
            <span>Nổ</span>
          </div>
        );
      case 'shop':
        return (
          <div className="flex h-11 w-14 flex-col items-center justify-center rounded-xl border-2 border-emerald-400/70 bg-emerald-500/25 text-[10px] font-bold text-emerald-200">
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Shop</span>
          </div>
        );
      case 'camera':
        return (
          <div className="flex h-11 w-12 flex-col items-center justify-center rounded-xl border border-white/35 bg-[#0B0E14]/85 text-[10px] font-bold text-emerald-300">
            <Eye className="h-3.5 w-3.5" />
            <span>FPS</span>
          </div>
        );
      case 'inspect':
        return (
          <div className="flex h-11 w-12 flex-col items-center justify-center rounded-xl border border-amber-400/50 bg-[#0B0E14]/85 text-[10px] font-bold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Soi</span>
          </div>
        );
      case 'pickup':
        return (
          <div className="flex h-11 min-w-[100px] items-center justify-center rounded-xl border border-amber-400/70 bg-[#0B0E14]/90 px-3 text-xs font-bold text-amber-300">
            Nhặt Đồ
          </div>
        );
      case 'weapons':
        return (
          <div className="flex items-center gap-1 rounded-xl border border-white/30 bg-[#0B0E14]/90 px-2 py-1.5 text-[10px] font-bold text-slate-200">
            <span className="rounded bg-amber-500/30 px-2 py-1 text-amber-200">Súng 1</span>
            <span className="rounded bg-white/10 px-2 py-1">Súng 2</span>
            <span className="rounded bg-white/10 px-2 py-1">Dao</span>
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 select-none touch-none bg-[#0B0E14]/78 backdrop-blur-xs">
      {/* Grid Guide Lines */}
      <div className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top Floating Customizer Bar */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[94vw] max-w-2xl rounded-2xl border border-white/15 bg-[#111622]/96 p-3 shadow-2xl space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Move className="h-4 w-4 text-amber-400 shrink-0" />
            <span className="font-display text-sm font-bold text-white">
              TÙY CHỈNH NÚT HUD (KÉO THẢ & TO/NHỎ)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {PRESET_LABELS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  draft.mobilePreset === p.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Button Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-white/10 pt-2.5">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-300 truncate">
                Đang chọn: {MOBILE_HUD_ELEMENT_LABELS[selectedId]}
              </span>
              <span className="font-mono-hud text-white">{Math.round(selectedCfg.scale * 100)}%</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  updateItem(selectedId, { scale: Math.max(0.6, Number((selectedCfg.scale - 0.1).toFixed(2))) })
                }
                className="h-8 w-8 rounded-lg border border-white/15 bg-white/5 text-sm font-bold text-white hover:bg-white/15 cursor-pointer"
              >
                -
              </button>
              <input
                type="range"
                min={0.6}
                max={1.75}
                step={0.05}
                value={selectedCfg.scale}
                onChange={(e) => updateItem(selectedId, { scale: Number(e.target.value) })}
                className="flex-1 accent-amber-400 cursor-pointer"
              />
              <button
                type="button"
                onClick={() =>
                  updateItem(selectedId, { scale: Math.min(1.75, Number((selectedCfg.scale + 0.1).toFixed(2))) })
                }
                className="h-8 w-8 rounded-lg border border-white/15 bg-white/5 text-sm font-bold text-white hover:bg-white/15 cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">Độ trong suốt</span>
              <span className="font-mono-hud text-white">{Math.round(selectedCfg.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={1}
              step={0.05}
              value={selectedCfg.opacity}
              onChange={(e) => updateItem(selectedId, { opacity: Number(e.target.value) })}
              className="w-full accent-sky-400 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showLeftFire}
              onChange={(e) => setDraft((prev) => ({ ...prev, showLeftFire: e.target.checked }))}
              className="accent-amber-400"
            />
            <span>Hiện Nút Bắn Trái</span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset(draft.mobilePreset)}
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Đặt Lại</span>
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="h-3.5 w-3.5" />
              <span>Hủy</span>
            </button>
            <button
              type="button"
              onClick={() => onSave(draft)}
              className="flex items-center gap-1 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Lưu Bố Cục</span>
            </button>
          </div>
        </div>
      </div>

      {/* Draggable Button Canvas */}
      {allElements.map((id) => {
        const cfg = draft.hudLayout[id];
        const active = selectedId === id;
        return (
          <div
            key={id}
            onPointerDown={(e) => handleElementPointerDown(id, e)}
            onPointerMove={(e) => handleElementPointerMove(id, e)}
            onPointerUp={() => handleElementPointerUp(id)}
            onPointerCancel={() => handleElementPointerUp(id)}
            className={`absolute cursor-grab active:cursor-grabbing rounded-2xl transition-shadow ${
              active ? 'ring-2 ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.45)] z-30' : 'z-20'
            }`}
            style={{
              left: `${cfg.x}%`,
              top: `${cfg.y}%`,
              transform: `translate(-50%, -50%) scale(${cfg.scale})`,
              opacity: cfg.opacity,
            }}
          >
            {renderElementPreview(id)}
          </div>
        );
      })}
    </div>
  );
}
