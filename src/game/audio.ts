import { WeaponId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playGunshot(weaponId: WeaponId, volumeScale = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Noise burst for propellant blast
    const duration =
      weaponId === 'awm' || weaponId === 'barrett' || weaponId === 'svd'
        ? 0.36
        : weaponId === 'm1887' || weaponId === 'm1014' || weaponId === 'spas12'
        ? 0.27
        : weaponId === 'minigun' || weaponId === 'vector' || weaponId === 'p90'
        ? 0.075
        : weaponId === 'mp40' || weaponId === 'ump' || weaponId === 'thompson'
        ? 0.095
        : 0.14;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(
        1 - i / bufferSize,
        weaponId === 'mp40' || weaponId === 'minigun' || weaponId === 'vector' || weaponId === 'p90' || weaponId === 'thompson' ? 2.4 : 1.6
      );
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      weaponId === 'barrett'
        ? 720
        : weaponId === 'awm' || weaponId === 'svd'
        ? 900
        : weaponId === 'm1887' || weaponId === 'm1014' || weaponId === 'spas12'
        ? 620
        : weaponId === 'ak47' || weaponId === 'desert_eagle' || weaponId === 'woodpecker'
        ? 1050
        : weaponId === 'minigun'
        ? 1450
        : weaponId === 'mp40' || weaponId === 'vector' || weaponId === 'p90' || weaponId === 'thompson'
        ? 1850
        : weaponId === 'ump' || weaponId === 'm4a1' || weaponId === 'famas'
        ? 1350
        : 1250,
      now
    );
    filter.Q.value = weaponId === 'awm' || weaponId === 'barrett' || weaponId === 'svd' ? 0.7 : 1.1;

    const gain = ctx.createGain();
    const vol = Math.min(
      0.48,
      (weaponId === 'minigun' || weaponId === 'vector' || weaponId === 'p90' ? 0.22 : weaponId === 'barrett' ? 0.38 : 0.32) * volumeScale
    );
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Punchy low-frequency thump
    const osc = ctx.createOscillator();
    osc.type = weaponId === 'awm' || weaponId === 'barrett' || weaponId === 'svd' || weaponId === 'minigun' || weaponId === 'ak47' ? 'sawtooth' : 'triangle';
    const startFreq =
      weaponId === 'barrett'
        ? 125
        : weaponId === 'm1887' || weaponId === 'm1014' || weaponId === 'spas12'
        ? 150
        : weaponId === 'awm' || weaponId === 'desert_eagle' || weaponId === 'svd' || weaponId === 'woodpecker'
        ? 190
        : weaponId === 'minigun'
        ? 165
        : weaponId === 'mp40' || weaponId === 'vector' || weaponId === 'p90' || weaponId === 'thompson'
        ? 240
        : 180;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.1);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(vol * 0.85, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playHitmarker(headshot: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = headshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 1480 : 760, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2350 : 420, now + (headshot ? 0.12 : 0.05));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(headshot ? 0.28 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (headshot ? 0.14 : 0.055));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    if (headshot) {
      const chime = ctx.createOscillator();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(2680, now + 0.03);
      chime.frequency.exponentialRampToValueAtTime(3280, now + 0.16);
      const chimeGain = ctx.createGain();
      chimeGain.gain.setValueAtTime(0.2, now + 0.03);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      chime.connect(chimeGain);
      chimeGain.connect(ctx.destination);
      chime.start(now + 0.03);
      chime.stop(now + 0.19);
    }
  }

  public playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 480 : 720, now + offset);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.05);
    });
  }

  public playGlooDeploy() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playGlooClear() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playMeleeSlash(isPan = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.14;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(750, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    if (isPan) {
      const clang = ctx.createOscillator();
      clang.type = 'triangle';
      clang.frequency.setValueAtTime(940, now);
      clang.frequency.exponentialRampToValueAtTime(520, now + 0.18);
      const clangGain = ctx.createGain();
      clangGain.gain.setValueAtTime(0.22, now);
      clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      clang.connect(clangGain);
      clangGain.connect(ctx.destination);
      clang.start(now);
      clang.stop(now + 0.2);
    }
  }

  public playPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playHealComplete() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.22);
    });
  }

  public playBooyah() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.1);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, now + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.1);
      osc.stop(now + i * 0.1 + 0.48);
    });
  }

  public playInspect() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [680, 960, 1240].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.075);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.075, now + idx * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.1);
    });
  }

  public playKarambitSpin() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Stage 1: Quick finger-ring spins (0.05s, 0.38s, 0.72s)
    [0.05, 0.38, 0.72].forEach((offset, idx) => {
      const dur = 0.14;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufSize) * Math.PI);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1650 + idx * 180, now + offset);
      filter.Q.value = 2.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.11, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now + offset);

      const tick = ctx.createOscillator();
      tick.type = 'sine';
      tick.frequency.setValueAtTime(1200 + idx * 90, now + offset);
      const tickGain = ctx.createGain();
      tickGain.gain.setValueAtTime(0.05, now + offset);
      tickGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
      tick.connect(tickGain);
      tickGain.connect(ctx.destination);
      tick.start(now + offset);
      tick.stop(now + offset + 0.05);
    });

    // Stage 2: Mid-air toss whoosh (~1.14s)
    {
      const offset = 1.14;
      const dur = 0.24;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufSize) * Math.PI);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now + offset);
      filter.frequency.exponentialRampToValueAtTime(2400, now + offset + dur);
      filter.Q.value = 1.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now + offset);
    }

    // Stage 3: Snappy palm catch + final ring click (~2.02s & 2.25s)
    [2.02, 2.25].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 320 : 1560, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 110 : 1120, now + offset + 0.07);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(idx === 0 ? 0.16 : 0.075, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    });
  }

  public playKarambitSpinLv7() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Stage 1: Rapid 4-beat vortex ring spin (0.04s, 0.24s, 0.44s, 0.68s)
    [0.04, 0.24, 0.44, 0.68].forEach((offset, idx) => {
      const dur = 0.13;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufSize) * Math.PI);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1700 + idx * 240, now + offset);
      filter.Q.value = 3.2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now + offset);

      const chime = ctx.createOscillator();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(1320 + idx * 140, now + offset);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.06, now + offset);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);
      chime.connect(cGain);
      cGain.connect(ctx.destination);
      chime.start(now + offset);
      chime.stop(now + offset + 0.06);
    });

    // Stage 2 & 3: Twin aerial corkscrew toss + hand-to-hand slap (1.05s, 1.85s, 2.45s)
    [1.05, 1.85, 2.45].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(idx === 1 ? 380 : 1100 + idx * 260, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 1 ? 140 : 2100, now + offset + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(idx === 1 ? 0.18 : 0.12, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.19);
    });

    // Stage 4: Final dramatic blade lock & shimmer (3.12s, 3.35s)
    [3.12, 3.35].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 280 : 1880, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 85 : 1380, now + offset + 0.12);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(idx === 0 ? 0.2 : 0.09, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.14);
    });
  }

  public playSpecialGunInspect(weaponId: WeaponId) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (weaponId === 'minigun') {
      // Turbine spin-up & drum slap
      const rev = ctx.createOscillator();
      rev.type = 'sawtooth';
      rev.frequency.setValueAtTime(110, now + 0.15);
      rev.frequency.exponentialRampToValueAtTime(340, now + 1.35);
      rev.frequency.exponentialRampToValueAtTime(140, now + 2.4);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + 0.15);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.9);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
      rev.connect(gain);
      gain.connect(ctx.destination);
      rev.start(now + 0.15);
      rev.stop(now + 2.55);
      return;
    }

    if (weaponId === 'pan') {
      [0.45, 1.55, 2.45].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx === 1 ? 980 : 720, now + offset);
        osc.frequency.exponentialRampToValueAtTime(420, now + offset + 0.22);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.18, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.25);
      });
      return;
    }

    // Multi-beat tactical click / mag-eject / slap / bolt-rack
    const beats = [
      { t: 0.22, f1: 520, f2: 340, type: 'square' as OscillatorType },
      { t: 1.05, f1: 280, f2: 120, type: 'triangle' as OscillatorType },
      { t: 1.92, f1: 860, f2: 1320, type: 'square' as OscillatorType },
      { t: 2.55, f1: 680, f2: 460, type: 'triangle' as OscillatorType },
    ];
    beats.forEach((b) => {
      const osc = ctx.createOscillator();
      osc.type = b.type;
      osc.frequency.setValueAtTime(b.f1, now + b.t);
      osc.frequency.exponentialRampToValueAtTime(b.f2, now + b.t + 0.08);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.1, now + b.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + b.t + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + b.t);
      osc.stop(now + b.t + 0.1);
    });
  }

  public playCaseTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.03);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playCaseWin(isHighTier: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isHighTier ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.15, now + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.38);
    });
  }

  public playSlide() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.22;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.7;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playGrenadeThrow() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playExplosion() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.55;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.35);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.35, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.46);
  }

  public playComboKill(streak: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 440 + Math.min(4, streak) * 70;
    [base, base * 1.25, base * 1.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.24);
    });
  }
}

export const soundEngine = new SoundEngine();
