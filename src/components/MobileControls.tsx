import { Crosshair, Eye, Flame, Heart, Shield, ShoppingBag, Sparkles } from 'lucide-react';
import { useRef, useState } from 'react';
import { GameSettings, HudSnapshot, WEAPONS } from '../game/types';

interface MobileControlsProps {
  hud: HudSnapshot;
  settings: GameSettings;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onJump: () => void;
  onFireTouch: (firing: boolean) => void;
  onToggleAds: () => void;
  onToggleCrouch: () => void;
  onReload: () => void;
  onInspectWeapon: () => void;
  onGloo: () => void;
  onThrowGrenade: () => void;
  onHeal: () => void;
  onPickup: () => void;
  onToggleCameraMode: () => void;
  onSelectSlot: (slot: 0 | 1 | 2 | 3) => void;
  onOpenShop: () => void;
}

export function MobileControls({
  hud,
  settings,
  onMove,
  onLook,
  onJump,
  onFireTouch,
  onToggleAds,
  onToggleCrouch,
  onReload,
  onInspectWeapon,
  onGloo,
  onThrowGrenade,
  onHeal,
  onPickup,
  onToggleCameraMode,
  onSelectSlot,
  onOpenShop,
}: MobileControlsProps) {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const firePointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastFirePos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintLocked, setSprintLocked] = useState(false);

  const layout = settings.hudLayout;

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    const ny = -dy / maxRadius;
    setSprintLocked(ny > 0.85);
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / maxRadius, ny);
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setSprintLocked(false);
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const posStyle = (id: keyof typeof layout) => {
    const cfg = layout[id];
    return {
      left: `${cfg.x}%`,
      top: `${cfg.y}%`,
      transform: `translate(-50%, -50%) scale(${cfg.scale})`,
      opacity: cfg.opacity,
    };
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none touch-none">
      {/* Full-Right & Center Drag-Look Surface */}
      <div
        className="pointer-events-auto fixed inset-y-0 right-0 left-[32%]"
        onPointerDown={(e) => {
          if (lookPointerId.current !== null) return;
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLookPos.current.x;
          const dy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          onLook(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
        }}
      />

      {/* FF-Style Virtual Joystick with Sprint Indicator */}
      <div
        ref={joyRef}
        style={posStyle('joystick')}
        className={`pointer-events-auto fixed h-28 w-28 rounded-full border-2 bg-[#0B0E14]/50 flex items-center justify-center transition-colors ${
          sprintLocked ? 'border-amber-400' : 'border-white/25'
        }`}
        onPointerDown={(e) => {
          e.stopPropagation();
          joyPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoystick();
        }}
        onPointerCancel={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoystick();
        }}
      >
        <span
          className={`pointer-events-none absolute -top-5 rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wider ${
            sprintLocked ? 'bg-amber-500 text-slate-950' : 'text-white/55'
          }`}
        >
          CHẠY
        </span>
        <div
          className="h-11 w-11 rounded-full border-2 border-amber-300 bg-amber-500/85 shadow-lg"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Left Fire Button (FF 3/4-finger or quick gloo) */}
      {hud.phase === 'combat' && settings.showLeftFire && (
        <button
          type="button"
          style={posStyle('leftFire')}
          onPointerDown={(e) => {
            e.stopPropagation();
            onFireTouch(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onFireTouch(false);
          }}
          onPointerCancel={() => onFireTouch(false)}
          onPointerLeave={() => onFireTouch(false)}
          className="pointer-events-auto fixed flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-amber-300/80 bg-red-600/85 text-white shadow-lg active:scale-90"
        >
          <Crosshair className="h-5 w-5" />
          <span className="text-[8px] font-bold">BẮN</span>
        </button>
      )}

      {/* Combat Tactical Circular Buttons (Medkit, Gloo, Grenade) */}
      {hud.phase === 'combat' && (
        <>
          <button
            type="button"
            style={posStyle('medkit')}
            onClick={(e) => {
              e.stopPropagation();
              onHeal();
            }}
            disabled={hud.medkits <= 0 || hud.hp >= hud.maxHp}
            className="pointer-events-auto fixed flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-emerald-400/65 bg-[#0B0E14]/82 text-[10px] font-bold text-emerald-300 disabled:opacity-40 active:scale-95"
          >
            <Heart className="h-4 w-4" />
            <span>{hud.medkits}</span>
          </button>

          <button
            type="button"
            style={posStyle('gloo')}
            onClick={(e) => {
              e.stopPropagation();
              onGloo();
            }}
            className="pointer-events-auto fixed flex h-13 w-13 flex-col items-center justify-center rounded-full border-2 border-sky-400/80 bg-sky-500/20 text-[10px] font-bold text-sky-200 shadow-md active:scale-90"
          >
            <Shield className="h-4 w-4" />
            <span>Keo</span>
          </button>

          <button
            type="button"
            style={posStyle('grenade')}
            onClick={(e) => {
              e.stopPropagation();
              onThrowGrenade();
            }}
            disabled={!hud.infiniteGrenades && hud.grenades <= 0}
            className="pointer-events-auto fixed flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-orange-400/65 bg-[#0B0E14]/82 text-[10px] font-bold text-orange-300 disabled:opacity-40 active:scale-95"
          >
            <Flame className="h-4 w-4" />
            <span>{hud.infiniteGrenades ? '∞' : hud.grenades}</span>
          </button>
        </>
      )}

      {/* Nearby Loot Quick Tap */}
      {hud.nearbyLootLabel && hud.phase === 'combat' && (
        <button
          type="button"
          style={posStyle('pickup')}
          onClick={(e) => {
            e.stopPropagation();
            onPickup();
          }}
          className="pointer-events-auto fixed min-h-[44px] rounded-xl border border-amber-400/80 bg-[#0B0E14]/92 px-4 py-2 text-xs font-bold text-amber-300 shadow-lg active:scale-95 whitespace-nowrap"
        >
          Nhặt: {hud.nearbyLootLabel}
        </button>
      )}

      {/* Right FF Action Buttons */}
      {hud.phase === 'combat' && (
        <button
          type="button"
          style={posStyle('shop')}
          onClick={(e) => {
            e.stopPropagation();
            onOpenShop();
          }}
          className="pointer-events-auto fixed flex h-11 min-w-[56px] items-center justify-center gap-1 rounded-xl border border-emerald-400/65 bg-emerald-500/20 px-2.5 text-[11px] font-bold text-emerald-200 active:scale-95"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          <span>${hud.matchCash}</span>
        </button>
      )}

      <button
        type="button"
        style={posStyle('camera')}
        onClick={(e) => {
          e.stopPropagation();
          onToggleCameraMode();
        }}
        className="pointer-events-auto fixed flex h-11 w-12 flex-col items-center justify-center rounded-xl border border-white/25 bg-[#0B0E14]/82 text-[10px] font-bold text-emerald-300 active:scale-95"
      >
        <Eye className="h-3.5 w-3.5" />
        <span>{hud.cameraMode.toUpperCase()}</span>
      </button>

      <button
        type="button"
        style={posStyle('inspect')}
        onClick={(e) => {
          e.stopPropagation();
          onInspectWeapon();
        }}
        className="pointer-events-auto fixed flex h-11 w-12 flex-col items-center justify-center rounded-xl border border-amber-400/45 bg-[#0B0E14]/82 text-[10px] font-bold text-amber-300 active:scale-95"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>Soi</span>
      </button>

      <button
        type="button"
        style={posStyle('reload')}
        onClick={(e) => {
          e.stopPropagation();
          onReload();
        }}
        className="pointer-events-auto fixed flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/30 bg-[#0B0E14]/82 text-[11px] font-bold text-slate-100 active:scale-90"
      >
        Nạp
      </button>

      <button
        type="button"
        style={posStyle('crouch')}
        onClick={(e) => {
          e.stopPropagation();
          onToggleCrouch();
        }}
        className={`pointer-events-auto fixed flex h-12 w-12 items-center justify-center rounded-full border-2 text-[11px] font-bold active:scale-90 ${
          hud.isCrouching
            ? 'border-amber-400 bg-amber-500/35 text-amber-100'
            : 'border-white/30 bg-[#0B0E14]/82 text-slate-100'
        }`}
      >
        Ngồi
      </button>

      <button
        type="button"
        style={posStyle('ads')}
        onClick={(e) => {
          e.stopPropagation();
          onToggleAds();
        }}
        className={`pointer-events-auto fixed flex h-13 w-13 items-center justify-center rounded-full border-2 text-[11px] font-bold active:scale-90 ${
          hud.isAds
            ? 'border-amber-400 bg-amber-500/35 text-amber-100'
            : 'border-amber-300/55 bg-[#0B0E14]/82 text-amber-200'
        }`}
      >
        Ngắm
      </button>

      <button
        type="button"
        style={posStyle('jump')}
        onClick={(e) => {
          e.stopPropagation();
          onJump();
        }}
        className="pointer-events-auto fixed flex h-13 w-13 items-center justify-center rounded-full border-2 border-sky-400/65 bg-[#0B0E14]/82 text-[11px] font-bold text-sky-200 active:scale-90"
      >
        {hud.phase === 'plane' ? 'Nhảy' : hud.phase === 'parachute' ? 'Lao' : 'Nhảy'}
      </button>

      {/* Main FF Circular Fire Button with Drag-to-Aim (Vuốt tâm headshot) */}
      {hud.phase === 'combat' && (
        <button
          type="button"
          style={posStyle('fire')}
          onPointerDown={(e) => {
            e.stopPropagation();
            firePointerId.current = e.pointerId;
            lastFirePos.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
            onFireTouch(true);
          }}
          onPointerMove={(e) => {
            if (firePointerId.current !== e.pointerId) return;
            const dx = e.clientX - lastFirePos.current.x;
            const dy = e.clientY - lastFirePos.current.y;
            lastFirePos.current = { x: e.clientX, y: e.clientY };
            onLook(dx, dy);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            if (firePointerId.current === e.pointerId) firePointerId.current = null;
            onFireTouch(false);
          }}
          onPointerCancel={(e) => {
            if (firePointerId.current === e.pointerId) firePointerId.current = null;
            onFireTouch(false);
          }}
          className="pointer-events-auto fixed flex h-16 w-16 flex-col items-center justify-center rounded-full border-[3px] border-red-300/85 bg-gradient-to-b from-red-500/95 to-red-700/95 font-display text-white shadow-[0_0_24px_rgba(239,68,68,0.5)] active:scale-90"
        >
          <Crosshair className="h-6 w-6" />
          <span className="text-[9px] font-bold tracking-wider">BẮN</span>
        </button>
      )}

      {/* Bottom FF Weapon Switcher Strip */}
      {hud.phase === 'combat' && (
        <div
          style={posStyle('weapons')}
          className="pointer-events-auto fixed flex items-center gap-1.5"
        >
          {([0, 1, 2, 3] as const).map((idx) => {
            const slot = hud.slots[idx];
            const spec = slot ? WEAPONS[slot.id] : null;
            const active = hud.activeSlot === idx;
            return (
              <button
                key={idx}
                type="button"
                disabled={!slot}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSlot(idx);
                }}
                className={`min-h-[44px] min-w-[70px] rounded-xl border px-2 py-1 text-left disabled:opacity-35 ${
                  active
                    ? 'border-amber-400 bg-amber-500/25 text-white'
                    : 'border-white/15 bg-[#0B0E14]/90 text-slate-300'
                }`}
              >
                <div className="truncate font-display text-[11px] font-bold">
                  {spec ? spec.name.split(' ')[0] : 'Trống'}
                </div>
                {slot && spec && (
                  <div className="font-mono-hud text-[10px] text-amber-300">
                    {spec.isMelee ? 'Melee' : `${slot.ammoInMag}/${slot.ammoReserve}`}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
