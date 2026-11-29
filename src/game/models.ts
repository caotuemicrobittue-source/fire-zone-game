import * as THREE from 'three';
import {
  AnimatedWeaponEffect,
  MAX_WEAPON_LEVEL,
  WEAPON_SKINS,
  WEAPONS,
  WeaponId,
  WeaponSkinId,
  WeaponSkinPattern,
  WeaponSkinPreset,
} from './types';

const patternTexCache = new Map<string, THREE.CanvasTexture>();

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function getWeaponPatternTexture(skin: WeaponSkinPreset): THREE.CanvasTexture | null {
  if (!skin.pattern) return null;
  const key = skin.id;
  const cached = patternTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const body = hexToCss(skin.bodyColor ?? 0x1e293b);
  const accent = hexToCss(skin.accentColor ?? 0xf59e0b);
  const trim = hexToCss(skin.trimColor ?? 0xffffff);

  ctx.fillStyle = body;
  ctx.fillRect(0, 0, 256, 256);

  const p: WeaponSkinPattern = skin.pattern;
  if (p === 'asiimov') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, 180);
    ctx.lineTo(256, 70);
    ctx.lineTo(256, 130);
    ctx.lineTo(0, 240);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, 40);
    ctx.lineTo(256, 0);
    ctx.lineTo(256, 56);
    ctx.lineTo(0, 110);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(24, 188, 90, 16);
  } else if (p === 'beast') {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, accent);
    grad.addColorStop(0.5, '#7c3aed');
    grad.addColorStop(1, trim);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 14;
    for (let i = -2; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 48, 0);
      ctx.bezierCurveTo(i * 48 + 40, 90, i * 48 - 30, 170, i * 48 + 50, 256);
      ctx.stroke();
    }
    ctx.fillStyle = trim;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(20 + i * 38, 120);
      ctx.lineTo(36 + i * 38, 160);
      ctx.lineTo(52 + i * 38, 120);
      ctx.fill();
    }
  } else if (p === 'racing') {
    ctx.fillStyle = '#27272a';
    for (let y = 0; y < 256; y += 16) {
      for (let x = (y % 32 === 0 ? 0 : 8); x < 256; x += 16) {
        ctx.fillRect(x, y, 7, 7);
      }
    }
    ctx.fillStyle = accent;
    ctx.fillRect(0, 92, 256, 34);
    ctx.fillStyle = trim;
    ctx.fillRect(0, 132, 256, 12);
  } else if (p === 'pearl') {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.35, '#e0e7ff');
    grad.addColorStop(0.65, '#f5d0fe');
    grad.addColorStop(1, '#cffafe');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, 220, 220);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 200, 256, 28);
  } else if (p === 'dragon') {
    ctx.fillStyle = accent;
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        const cx = col * 28 + (row % 2) * 14;
        const cy = row * 28;
        ctx.beginPath();
        ctx.arc(cx, cy, 13, 0, Math.PI, false);
        ctx.lineWidth = 3;
        ctx.strokeStyle = accent;
        ctx.stroke();
      }
    }
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(128, 40);
    ctx.lineTo(156, 128);
    ctx.lineTo(128, 216);
    ctx.lineTo(100, 128);
    ctx.closePath();
    ctx.fill();
  } else if (p === 'oni') {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 0);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 256);
    ctx.lineTo(256, 0);
    ctx.stroke();
  } else if (p === 'circuit') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const y = 20 + i * 30;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(90 + (i % 3) * 35, y);
      ctx.lineTo(130 + (i % 3) * 35, y + 18);
      ctx.lineTo(256, y + 18);
      ctx.stroke();
      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.arc(130 + (i % 3) * 35, y + 18, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p === 'void') {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 140);
    grad.addColorStop(0, accent);
    grad.addColorStop(0.5, '#3b0764');
    grad.addColorStop(1, body);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * 256, Math.random() * 256);
      ctx.lineTo(Math.random() * 256, Math.random() * 256);
      ctx.stroke();
    }
  } else if (p === 'jade') {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#047857');
    grad.addColorStop(0.5, '#10b981');
    grad.addColorStop(1, '#064e3b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = trim;
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, 228, 228);
    ctx.strokeRect(36, 36, 184, 184);
  } else if (p === 'celestial') {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#fef08a');
    grad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 128, 72, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  patternTexCache.set(key, tex);
  return tex;
}

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  weaponMount: THREE.Group;
  vestMesh: THREE.Mesh;
  helmetMesh: THREE.Mesh;
  parachuteGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  headHitMesh: THREE.Mesh;
  bodyHitMesh: THREE.Mesh;
}

export interface FirstPersonRig {
  root: THREE.Group;
  weaponPivot: THREE.Group;
  weaponHolder: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  muzzlePoint: THREE.Object3D;
}

export function createWeaponModel(
  weaponId: WeaponId,
  weaponSkinId: WeaponSkinId = 'standard',
  weaponLevel = 1
): THREE.Group {
  const group = new THREE.Group();
  const rawSkinPreset = WEAPON_SKINS.find((s) => s.id === weaponSkinId);
  const animUnlocked = !rawSkinPreset?.requiresMaxLevel || weaponLevel >= MAX_WEAPON_LEVEL;
  const skinPreset = animUnlocked ? rawSkinPreset : WEAPON_SKINS[0];
  const hasCustomSkin = Boolean(skinPreset && skinPreset.id !== 'standard');
  const isAnimatedSkin = Boolean(skinPreset?.animatedEffect && weaponLevel >= MAX_WEAPON_LEVEL);
  const patternTex = skinPreset ? getWeaponPatternTexture(skinPreset) : null;
  const upgradeGlow = weaponLevel >= 5 ? 0.25 + (weaponLevel - 5) * 0.12 : 0;

  const gunMetal = new THREE.MeshStandardMaterial({
    color: patternTex ? 0xffffff : hasCustomSkin && skinPreset?.bodyColor ? skinPreset.bodyColor : 0x262b33,
    map: patternTex ?? null,
    roughness: skinPreset?.pattern === 'pearl' || skinPreset?.pattern === 'celestial' ? 0.14 : hasCustomSkin ? 0.24 : 0.32,
    metalness: skinPreset?.pattern === 'asiimov' ? 0.45 : hasCustomSkin ? 0.9 : 0.85,
  });
  const darkPolymer = new THREE.MeshStandardMaterial({
    color: hasCustomSkin && skinPreset?.trimColor
      ? skinPreset.trimColor
      : hasCustomSkin && skinPreset?.bodyColor
      ? skinPreset.bodyColor
      : 0x16191f,
    roughness: hasCustomSkin ? 0.42 : 0.72,
    metalness: hasCustomSkin ? 0.45 : 0.15,
  });
  const accentColors: Record<WeaponId, number> = {
    scar: 0xd97706,
    ak47: 0xb91c1c,
    groza: 0x059669,
    m4a1: 0x2563eb,
    famas: 0x0ea5e9,
    woodpecker: 0xf59e0b,
    mp40: 0x0891b2,
    vector: 0x06b6d4,
    ump: 0x4f46e5,
    p90: 0xdb2777,
    thompson: 0xd97706,
    m1887: 0xb91c1c,
    m1014: 0xe11d48,
    spas12: 0xea580c,
    awm: 0x15803d,
    barrett: 0xdc2626,
    svd: 0xef4444,
    minigun: 0xea580c,
    desert_eagle: 0xeab308,
    karambit: 0xf43f5e,
    katana: 0x38bdf8,
    machete: 0xf59e0b,
    pan: 0x94a3b8,
  };
  const resolvedAccent = hasCustomSkin && skinPreset?.accentColor ? skinPreset.accentColor : accentColors[weaponId];
  const accentMat = new THREE.MeshStandardMaterial({
    color: patternTex && skinPreset?.requiresCase ? 0xffffff : resolvedAccent,
    map: patternTex && skinPreset?.requiresCase ? patternTex : null,
    emissive: hasCustomSkin && skinPreset?.emissiveColor ? skinPreset.emissiveColor : weaponLevel >= 5 ? resolvedAccent : 0x000000,
    emissiveIntensity: (isAnimatedSkin ? 0.65 : skinPreset?.requiresCase ? 0.42 : hasCustomSkin ? 0.35 : 0) + upgradeGlow,
    roughness: hasCustomSkin ? 0.2 : 0.35,
    metalness: hasCustomSkin ? 0.85 : 0.55,
  });

  if (weaponId === 'scar') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.44), accentMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.38, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.38);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.22), darkPolymer);
    stock.position.set(0, -0.01, -0.3);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.07), gunMetal);
    mag.position.set(0, -0.11, 0.06);
    mag.rotation.x = 0.18;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.05), darkPolymer);
    grip.position.set(0, -0.09, -0.12);
    grip.rotation.x = -0.22;
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 10), gunMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.085, 0.02);
    group.add(receiver, barrel, stock, mag, grip, scope);
  } else if (weaponId === 'mp40') {
    const receiver = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.38, 10), darkPolymer);
    receiver.rotation.x = Math.PI / 2;
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.22), accentMat);
    shroud.position.set(0, 0.01, 0.05);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.01, 0.28);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.045), gunMetal);
    mag.position.set(0, -0.13, 0.14);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.09, 0.045), darkPolymer);
    grip.position.set(0, -0.07, -0.1);
    grip.rotation.x = -0.2;
    group.add(receiver, shroud, barrel, mag, grip);
  } else if (weaponId === 'm1887') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.34), accentMat);
    const barrelTop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 10), gunMetal);
    barrelTop.rotation.x = Math.PI / 2;
    barrelTop.position.set(0, 0.03, 0.42);
    const tubeUnder = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.46, 10), gunMetal);
    tubeUnder.rotation.x = Math.PI / 2;
    tubeUnder.position.set(0, -0.005, 0.37);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.65, metalness: 0.08 });
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.24), woodMat);
    stock.position.set(0, -0.03, -0.25);
    stock.rotation.x = 0.12;
    const lever = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12), gunMetal);
    lever.rotation.y = Math.PI / 2;
    lever.position.set(0, -0.06, -0.06);
    group.add(body, barrelTop, tubeUnder, stock, lever);
  } else if (weaponId === 'awm') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.58), accentMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.72, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, 0.6);
    const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.09), gunMetal);
    muzzleBrake.position.set(0, 0.025, 0.96);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.28, 12), darkPolymer);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.095, 0.06);
    const scopeLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.028, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.1, metalness: 0.9 })
    );
    scopeLens.rotation.x = Math.PI / 2;
    scopeLens.position.set(0, 0.095, 0.21);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.28), darkPolymer);
    stock.position.set(0, -0.02, -0.4);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.09), gunMetal);
    mag.position.set(0, -0.08, 0.08);
    group.add(chassis, barrel, muzzleBrake, scopeTube, scopeLens, stock, mag);
  } else if (weaponId === 'minigun') {
    // Minigun Gatling (6-barrel rotary cluster + drum mag + top handle)
    const motorHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.32, 12), accentMat);
    motorHousing.rotation.x = Math.PI / 2;
    motorHousing.position.set(0, -0.02, -0.02);

    const drumMag = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.16, 14), darkPolymer);
    drumMag.rotation.z = Math.PI / 2;
    drumMag.position.set(0.07, -0.11, 0.02);

    const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.07, 0.18), darkPolymer);
    handleTop.position.set(0, 0.095, 0.02);

    const barrelPivot = new THREE.Group();
    barrelPivot.position.set(0, -0.02, 0);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.54, 8), gunMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(Math.cos(ang) * 0.042, Math.sin(ang) * 0.042, 0.4);
      barrelPivot.add(barrel);
    }

    const clampMid = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 12), darkPolymer);
    clampMid.rotation.x = Math.PI / 2;
    clampMid.position.set(0, 0, 0.34);

    const clampTip = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 12), accentMat);
    clampTip.rotation.x = Math.PI / 2;
    clampTip.position.set(0, 0, 0.61);

    barrelPivot.add(clampMid, clampTip);
    group.userData.minigunBarrels = barrelPivot;
    group.add(motorHousing, drumMag, handleTop, barrelPivot);
  } else if (weaponId === 'ak47') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.68, metalness: 0.08 });
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.1, 0.42), accentMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.44, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.42);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.075, 0.2), woodMat);
    handguard.position.set(0, 0.01, 0.24);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.095, 0.26), woodMat);
    stock.position.set(0, -0.02, -0.32);
    stock.rotation.x = 0.1;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.19, 0.07), gunMetal);
    mag.position.set(0, -0.12, 0.08);
    mag.rotation.x = 0.32;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.1, 0.048), woodMat);
    grip.position.set(0, -0.09, -0.12);
    grip.rotation.x = -0.24;
    group.add(receiver, barrel, handguard, stock, mag, grip);
  } else if (weaponId === 'groza') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.11, 0.46), darkPolymer);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.045, 0.32), accentMat);
    rail.position.set(0, 0.08, 0.02);
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 10), gunMetal);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.02, 0.34);
    const rearMag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.17, 0.068), accentMat);
    rearMag.position.set(0, -0.11, -0.14);
    rearMag.rotation.x = 0.16;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.1, 0.048), darkPolymer);
    grip.position.set(0, -0.09, 0.08);
    grip.rotation.x = -0.2;
    group.add(body, rail, suppressor, rearMag, grip);
  } else if (weaponId === 'vector') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.12, 0.34), darkPolymer);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.08, 0.2), accentMat);
    shroud.position.set(0, 0.01, 0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.28);
    const extMag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.23, 0.045), gunMetal);
    extMag.position.set(0, -0.15, 0.1);
    extMag.rotation.x = 0.15;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.075, 0.2), darkPolymer);
    stock.position.set(0, 0, -0.25);
    group.add(chassis, shroud, barrel, extMag, stock);
  } else if (weaponId === 'm1014') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.36), accentMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.02, 0.56, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, 0.42);
    const underTube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.48, 10), gunMetal);
    underTube.rotation.x = Math.PI / 2;
    underTube.position.set(0, -0.008, 0.38);
    const forend = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.22), darkPolymer);
    forend.position.set(0, -0.01, 0.26);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.1, 0.26), darkPolymer);
    stock.position.set(0, -0.02, -0.28);
    group.add(receiver, barrel, underTube, forend, stock);
  } else if (weaponId === 'desert_eagle') {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.9 });
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.28), goldMat);
    slide.position.set(0, 0.025, 0.06);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.045, 0.24), gunMetal);
    frame.position.set(0, -0.015, 0.04);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.11, 0.062), darkPolymer);
    grip.position.set(0, -0.075, -0.05);
    grip.rotation.x = -0.24;
    group.add(slide, frame, grip);
  } else if (weaponId === 'karambit') {
    // Iconic curved claw Karambit with bevelled finger ring at (0, 0, -0.065), dorsal teeth & energy inspect trail
    const bladeMat = new THREE.MeshStandardMaterial({
      color: patternTex ? 0xffffff : hasCustomSkin && skinPreset?.bodyColor ? skinPreset.bodyColor : 0xe2e8f0,
      map: patternTex ?? null,
      roughness: 0.14,
      metalness: 0.95,
    });
    const edgeColor = hasCustomSkin && skinPreset?.accentColor ? skinPreset.accentColor : 0xf43f5e;
    const edgeEmissive = hasCustomSkin && skinPreset?.emissiveColor ? skinPreset.emissiveColor : 0xe11d48;
    const edgeMat = new THREE.MeshStandardMaterial({
      color: edgeColor,
      emissive: edgeEmissive,
      emissiveIntensity: 0.65 + upgradeGlow,
      roughness: 0.18,
      metalness: 0.72,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0095, 12, 24), accentMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(0, 0, -0.065);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 8, 20), edgeMat);
    innerRing.rotation.y = Math.PI / 2;
    innerRing.position.set(0, 0, -0.065);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.048, 0.145), darkPolymer);
    grip.position.set(0, -0.004, 0.032);
    grip.rotation.x = 0.08;

    const gripSpine = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.13), edgeMat);
    gripSpine.position.set(0, 0.022, 0.03);
    gripSpine.rotation.x = 0.08;

    const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.058, 0.036), accentMat);
    bolster.position.set(0, -0.012, 0.108);
    bolster.rotation.x = 0.22;

    const bladeSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.058, 0.105), bladeMat);
    bladeSeg1.position.set(0, -0.028, 0.162);
    bladeSeg1.rotation.x = 0.44;

    const edgeSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.017, 0.106), edgeMat);
    edgeSeg1.position.set(0, -0.052, 0.152);
    edgeSeg1.rotation.x = 0.44;

    const bladeSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.046, 0.098), bladeMat);
    bladeSeg2.position.set(0, -0.075, 0.222);
    bladeSeg2.rotation.x = 0.92;

    const edgeSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.014, 0.098), edgeMat);
    edgeSeg2.position.set(0, -0.095, 0.205);
    edgeSeg2.rotation.x = 0.92;

    const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.023, 0.118, 4), edgeMat);
    bladeTip.position.set(0, -0.135, 0.252);
    bladeTip.rotation.x = 2.48;

    // Serrated dorsal teeth along curved spine
    for (let t = 0; t < 3; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.022, 4), edgeMat);
      tooth.position.set(0, 0.006 - t * 0.018, 0.138 + t * 0.03);
      tooth.rotation.x = 0.35 + t * 0.18;
      group.add(tooth);
    }

    // Dynamic energy trail halo (hidden unless inspecting Karambit!)
    const trailMat = new THREE.MeshBasicMaterial({
      color: edgeColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const trailRing = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.165, 28, 1, 0, Math.PI * 1.45), trailMat);
    trailRing.rotation.y = Math.PI / 2;
    trailRing.position.set(0, -0.03, 0.08);
    trailRing.visible = false;
    group.userData.karambitTrail = { mesh: trailRing, mat: trailMat };

    group.add(
      ring,
      innerRing,
      grip,
      gripSpine,
      bolster,
      bladeSeg1,
      edgeSeg1,
      bladeSeg2,
      edgeSeg2,
      bladeTip,
      trailRing
    );
  } else if (weaponId === 'katana') {
    // Katana Lôi Kiếm
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.95 });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 8), darkPolymer);
    tsuka.rotation.x = Math.PI / 2;
    tsuka.position.set(0, 0, -0.06);
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 12), accentMat);
    tsuba.rotation.x = Math.PI / 2;
    tsuba.position.set(0, 0, 0.08);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.048, 0.86), bladeMat);
    blade.position.set(0, 0.008, 0.52);
    const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.85), edgeMat);
    edgeGlow.position.set(0, -0.016, 0.52);
    group.add(tsuka, tsuba, blade, edgeGlow);
  } else if (weaponId === 'm4a1') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.1, 0.42), accentMat);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.08, 0.24), darkPolymer);
    handguard.position.set(0, 0.01, 0.31);
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10), gunMetal);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.02, 0.52);
    const holoSight = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.09), gunMetal);
    holoSight.position.set(0, 0.08, 0.02);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.095, 0.22), darkPolymer);
    stock.position.set(0, -0.01, -0.3);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.17, 0.065), gunMetal);
    mag.position.set(0, -0.11, 0.07);
    mag.rotation.x = 0.22;
    group.add(receiver, handguard, suppressor, holoSight, stock, mag);
  } else if (weaponId === 'ump') {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.095, 0.38), accentMat);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 0.18), darkPolymer);
    shroud.position.set(0, 0.015, 0.22);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.015, 0.36);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.21, 0.05), gunMetal);
    mag.position.set(0, -0.13, 0.1);
    mag.rotation.x = 0.14;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.07, 0.2), darkPolymer);
    stock.position.set(0, 0, -0.26);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.065), accentMat);
    sight.position.set(0, 0.072, 0.02);
    group.add(upper, shroud, barrel, mag, stock, sight);
  } else if (weaponId === 'p90') {
    const bullpup = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.12, 0.44), darkPolymer);
    const topMag = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.042, 0.34), accentMat);
    topMag.position.set(0, 0.075, 0.04);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.08), gunMetal);
    sight.position.set(0, 0.115, 0.12);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.015, 0.28);
    const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12), darkPolymer);
    gripRing.rotation.y = Math.PI / 2;
    gripRing.position.set(0, -0.05, 0.02);
    group.add(bullpup, topMag, sight, barrel, gripRing);
  } else if (weaponId === 'spas12') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.1, 0.36), accentMat);
    const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.055, 0.38), darkPolymer);
    heatShield.position.set(0, 0.045, 0.32);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.52, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, 0.44);
    const underTube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.45, 10), gunMetal);
    underTube.rotation.x = Math.PI / 2;
    underTube.position.set(0, -0.012, 0.38);
    const foldStock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.28), gunMetal);
    foldStock.position.set(0, 0.075, -0.14);
    group.add(receiver, heatShield, barrel, underTube, foldStock);
  } else if (weaponId === 'barrett') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.115, 0.68), accentMat);
    const heavyBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.84, 12), gunMetal);
    heavyBarrel.rotation.x = Math.PI / 2;
    heavyBarrel.position.set(0, 0.03, 0.72);
    const tankBrake = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.12), accentMat);
    tankBrake.position.set(0, 0.03, 1.16);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 12), darkPolymer);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.115, 0.08);
    const scopeLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.032, 0.07, 12),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.9 })
    );
    scopeLens.rotation.x = Math.PI / 2;
    scopeLens.position.set(0, 0.115, 0.25);
    const boxMag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.13), gunMetal);
    boxMag.position.set(0, -0.1, 0.12);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.115, 0.3), darkPolymer);
    stock.position.set(0, -0.02, -0.46);
    group.add(chassis, heavyBarrel, tankBrake, scopeTube, scopeLens, boxMag, stock);
  } else if (weaponId === 'machete') {
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.22, metalness: 0.9 });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.052, 0.18), darkPolymer);
    grip.position.set(0, 0, -0.02);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.026), accentMat);
    guard.position.set(0, 0.01, 0.08);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.082, 0.54), bladeMat);
    blade.position.set(0, 0.018, 0.36);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.53), edgeMat);
    edge.position.set(0, -0.022, 0.36);
    group.add(grip, guard, blade, edge);
  } else if (weaponId === 'famas') {
    const bullpup = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.105, 0.46), darkPolymer);
    const carryHandle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.055, 0.32), accentMat);
    carryHandle.position.set(0, 0.08, -0.02);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.34, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.36);
    const rearMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.065), accentMat);
    rearMag.position.set(0, -0.11, -0.15);
    rearMag.rotation.x = 0.15;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.095, 0.05), darkPolymer);
    grip.position.set(0, -0.09, 0.08);
    group.add(bullpup, carryHandle, barrel, rearMag, grip);
  } else if (weaponId === 'woodpecker') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.48), accentMat);
    const longBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.54, 10), gunMetal);
    longBarrel.rotation.x = Math.PI / 2;
    longBarrel.position.set(0, 0.022, 0.48);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10), darkPolymer);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.088, 0.03);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.095, 0.26), darkPolymer);
    stock.position.set(0, -0.015, -0.34);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.065), gunMetal);
    mag.position.set(0, -0.1, 0.07);
    group.add(receiver, longBarrel, scope, stock, mag);
  } else if (weaponId === 'thompson') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.65, metalness: 0.08 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.09, 0.4), accentMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.34);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.075, 16), gunMetal);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.09, 0.11);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.09, 0.26), woodMat);
    stock.position.set(0, -0.02, -0.31);
    const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.05), woodMat);
    foregrip.position.set(0, -0.07, 0.24);
    group.add(body, barrel, drum, stock, foregrip);
  } else if (weaponId === 'svd') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.095, 0.56), accentMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.68, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, 0.58);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.26, 12), darkPolymer);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.095, 0.04);
    const skeletonStock = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.09, 0.28), darkPolymer);
    skeletonStock.position.set(0, -0.02, -0.38);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.12, 0.08), gunMetal);
    mag.position.set(0, -0.08, 0.06);
    group.add(chassis, barrel, scope, skeletonStock, mag);
  } else if (weaponId === 'pan') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 8), darkPolymer);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0, 0.02);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.045, 18), gunMetal);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(0, 0.02, 0.3);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 18), accentMat);
    plate.rotation.z = Math.PI / 2;
    plate.position.set(0, 0.02, 0.3);
    group.add(handle, rim, plate);
  } else {
    // Fallback katana / melee
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.95 });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 8), darkPolymer);
    tsuka.rotation.x = Math.PI / 2;
    tsuka.position.set(0, 0, -0.06);
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 12), accentMat);
    tsuba.rotation.x = Math.PI / 2;
    tsuba.position.set(0, 0, 0.08);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.048, 0.86), bladeMat);
    blade.position.set(0, 0.008, 0.52);
    const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.85), edgeMat);
    edgeGlow.position.set(0, -0.016, 0.52);
    group.add(tsuka, tsuba, blade, edgeGlow);
  }

  // Distinct 3D silhouette attachments for Case Weapon Skins
  if (skinPreset?.requiresCase) {
    const spec = WEAPONS[weaponId];
    const isMelee = Boolean(spec?.isMelee);
    const attachZ = weaponId === 'karambit' ? 0.11 : isMelee ? 0.22 : 0.12;
    const trimMat = new THREE.MeshStandardMaterial({
      color: skinPreset.trimColor ?? resolvedAccent,
      emissive: skinPreset.emissiveColor ?? resolvedAccent,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.88,
    });

    if (skinPreset.pattern === 'beast' || skinPreset.pattern === 'dragon' || skinPreset.pattern === 'oni') {
      // Swept predator / dragon / demon side-fins
      const finL = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 4), trimMat);
      finL.position.set(-0.046, 0.032, attachZ);
      finL.rotation.set(-0.9, 0, 0.45);
      const finR = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 4), trimMat);
      finR.position.set(0.046, 0.032, attachZ);
      finR.rotation.set(-0.9, 0, -0.45);
      group.add(finL, finR);
    } else if (skinPreset.pattern === 'asiimov' || skinPreset.pattern === 'racing' || skinPreset.pattern === 'circuit') {
      // Sci-Fi / Racing dual stabilizer rails
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, isMelee ? 0.14 : 0.28), trimMat);
      railL.position.set(-0.048, 0.02, attachZ);
      const railR = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, isMelee ? 0.14 : 0.28), trimMat);
      railR.position.set(0.048, 0.02, attachZ);
      group.add(railL, railR);
    } else if (skinPreset.pattern === 'void' || skinPreset.pattern === 'pearl') {
      // Crystal spikes along dorsal spine
      for (let i = 0; i < 3; i++) {
        const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.017, 0), trimMat);
        spike.position.set(0, 0.065, attachZ - 0.06 + i * 0.075);
        spike.rotation.z = Math.PI / 4;
        group.add(spike);
      }
    } else if (skinPreset.pattern === 'jade' || skinPreset.pattern === 'celestial') {
      // Orbiting celestial / imperial jade halo ring
      const halo = new THREE.Mesh(new THREE.TorusGeometry(isMelee ? 0.068 : 0.088, 0.007, 8, 24), trimMat);
      halo.position.set(0, 0.015, attachZ);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), accentMat);
      gem.position.set(0, 0.08, attachZ);
      group.add(halo, gem);
      group.userData.caseHalo = halo;
    }
  }

  if (isAnimatedSkin && skinPreset?.animatedEffect) {
    const spec = WEAPONS[weaponId];
    const centerZ = spec?.isMelee ? 0.14 : 0.16;
    const radius = spec?.isMelee ? 0.072 : 0.095;
    const coreMat = new THREE.MeshStandardMaterial({
      color: resolvedAccent,
      emissive: resolvedAccent,
      emissiveIntensity: 0.9,
      roughness: 0.12,
      metalness: 0.9,
      transparent: true,
      opacity: 0.92,
    });

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0065, 8, 24), coreMat);
    ring1.position.set(0, 0.01, centerZ);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.18, 0.005, 8, 24), coreMat);
    ring2.position.set(0, 0.01, centerZ);
    ring2.rotation.x = Math.PI / 3;

    const orbPivot = new THREE.Group();
    orbPivot.position.set(0, 0.01, centerZ);
    const shardGeo = new THREE.OctahedronGeometry(0.015, 0);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const shard = new THREE.Mesh(shardGeo, coreMat);
      shard.position.set(Math.cos(ang) * (radius * 1.32), Math.sin(ang) * (radius * 1.32), 0);
      orbPivot.add(shard);
    }

    group.add(ring1, ring2, orbPivot);
    group.userData.animSkin = {
      effect: skinPreset.animatedEffect as AnimatedWeaponEffect,
      ring1,
      ring2,
      orbPivot,
      coreMat,
      accentMat,
      baseAccentHex: resolvedAccent,
    };
  }

  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
    }
  });
  return group;
}

const _animColor = new THREE.Color();

export function animateWeaponSkinGroup(weaponMesh: THREE.Group | null, elapsed: number): void {
  if (!weaponMesh) return;
  const caseHalo = weaponMesh.userData.caseHalo as THREE.Mesh | undefined;
  if (caseHalo) {
    caseHalo.rotation.z = elapsed * 1.8;
    caseHalo.rotation.y = Math.sin(elapsed * 1.4) * 0.35;
  }
  const anim = weaponMesh.userData.animSkin as
    | {
        effect: AnimatedWeaponEffect;
        ring1: THREE.Mesh;
        ring2: THREE.Mesh;
        orbPivot: THREE.Group;
        coreMat: THREE.MeshStandardMaterial;
        accentMat: THREE.MeshStandardMaterial;
        baseAccentHex: number;
      }
    | undefined;
  if (!anim) return;

  const { effect, ring1, ring2, orbPivot, coreMat, accentMat } = anim;
  if (effect === 'flame') {
    ring1.rotation.z = elapsed * 2.4;
    ring1.rotation.y = Math.sin(elapsed * 2.0) * 0.4;
    ring2.rotation.z = -elapsed * 3.1;
    ring2.rotation.x = Math.PI / 3 + Math.cos(elapsed * 2.4) * 0.35;
    orbPivot.rotation.z = elapsed * 2.8;
    const pulse = 0.75 + 0.65 * Math.sin(elapsed * 7.2);
    coreMat.emissiveIntensity = pulse;
    accentMat.emissiveIntensity = 0.5 + 0.45 * Math.sin(elapsed * 7.2);
    _animColor.setHSL(0.05 + Math.sin(elapsed * 4) * 0.03, 0.95, 0.52);
    coreMat.emissive.copy(_animColor);
  } else if (effect === 'matrix') {
    ring1.rotation.z = elapsed * 1.8;
    ring1.rotation.x = Math.sin(elapsed * 1.5) * 0.6;
    ring2.rotation.y = elapsed * 2.5;
    orbPivot.rotation.z = -elapsed * 2.2;
    orbPivot.position.z = 0.16 + Math.sin(elapsed * 3.6) * 0.04;
    const scan = 0.6 + 0.6 * Math.sin(elapsed * 5.5);
    coreMat.emissiveIntensity = scan;
    accentMat.emissiveIntensity = 0.45 + 0.45 * Math.cos(elapsed * 5.5);
  } else if (effect === 'prism') {
    ring1.rotation.z = elapsed * 2.2;
    ring1.rotation.y = elapsed * 1.1;
    ring2.rotation.z = -elapsed * 2.7;
    ring2.rotation.x = elapsed * 1.4;
    orbPivot.rotation.z = elapsed * 3.0;
    const hue = (elapsed * 0.28) % 1;
    _animColor.setHSL(hue, 0.92, 0.6);
    coreMat.color.copy(_animColor);
    coreMat.emissive.copy(_animColor);
    accentMat.emissive.copy(_animColor);
    coreMat.emissiveIntensity = 1.05;
    accentMat.emissiveIntensity = 0.75;
  } else if (effect === 'lightning') {
    ring1.rotation.z = elapsed * 4.5;
    ring2.rotation.z = -elapsed * 5.2;
    ring2.rotation.y = Math.sin(elapsed * 8) * 0.5;
    orbPivot.rotation.z = elapsed * 6.0;
    const zap = 0.55 + 1.15 * Math.pow(Math.abs(Math.sin(elapsed * 13)), 3);
    coreMat.emissiveIntensity = zap;
    accentMat.emissiveIntensity = 0.4 + zap * 0.45;
  } else if (effect === 'phoenix') {
    ring1.rotation.z = elapsed * 2.0;
    ring1.rotation.x = Math.sin(elapsed * 3.2) * 0.55;
    ring2.rotation.z = -elapsed * 2.4;
    ring2.rotation.y = Math.cos(elapsed * 3.2) * 0.55;
    orbPivot.rotation.z = elapsed * 3.6;
    const wingScale = 1 + Math.sin(elapsed * 4.5) * 0.14;
    ring2.scale.setScalar(wingScale);
    coreMat.emissiveIntensity = 0.8 + 0.55 * Math.sin(elapsed * 4.8);
    accentMat.emissiveIntensity = 0.6 + 0.4 * Math.sin(elapsed * 4.8);
  }
}

export function createCharacterModel(
  suitColor: number,
  accentColor: number,
  skinTone: number,
  shadowTex: THREE.Texture,
  entityId: string,
  isTeammate = false,
  gender: 'unisex' | 'male' | 'female' = 'unisex',
  hairColor = 0x111827
): CharacterRig {
  const root = new THREE.Group();

  // Contact shadow disc grounded at y = 0.015
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const suitMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.72, metalness: 0.12 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.45 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5, metalness: 0.25 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinTone, roughness: 0.68, metalness: 0.02 });

  // Left & Right Legs (hip pivot at y = 0.84)
  const buildLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.84, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.2), suitMat);
    thigh.position.y = -0.21;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.17), suitMat);
    shin.position.y = -0.56;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.26), bootMat);
    boot.position.set(0, -0.77, 0.04);
    legPivot.add(thigh, shin, boot);
    return legPivot;
  };
  const leftLeg = buildLeg(-0.14);
  const rightLeg = buildLeg(0.14);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso (starts at y = 0.84 up to y = 1.44)
  const isFemale = gender === 'female';
  const torsoW = isFemale ? 0.42 : 0.49;
  const pelvisW = isFemale ? 0.39 : 0.44;
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(pelvisW, 0.14, 0.24), bootMat);
  pelvis.position.y = 0.91;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.46, 0.25), suitMat);
  chest.position.y = 1.2;
  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(torsoW + 0.02, 0.1, 0.265), accentMat);
  chestStripe.position.y = 1.32;

  if (gender === 'male') {
    const padL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.24), accentMat);
    padL.position.set(-0.29, 1.4, 0);
    const padR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.24), accentMat);
    padR.position.set(0.29, 1.4, 0);
    bodyGroup.add(padL, padR);
  }

  // Tactical Armor Vest (initially hidden unless vestLevel > 0)
  const vestMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.38, 0.31),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 })
  );
  vestMesh.position.y = 1.19;
  vestMesh.visible = false;

  // Backpack
  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.36, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.78, metalness: 0.1 })
  );
  backpack.position.set(0, 1.22, -0.2);

  // Invisible body hit proxy for accurate raycasting
  const bodyHitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 1.38, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bodyHitMesh.position.y = 0.76;
  bodyHitMesh.userData = { entityId, hitbox: 'body' };

  bodyGroup.add(pelvis, chest, chestStripe, vestMesh, backpack, bodyHitMesh);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.36, 0);
  const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.14), suitMat);
  lUpper.position.set(0, -0.18, 0.12);
  lUpper.rotation.x = -0.85;
  const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.12), bootMat);
  lGlove.position.set(0.06, -0.29, 0.32);
  leftArm.add(lUpper, lGlove);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.36, 0);
  const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.14), suitMat);
  rUpper.position.set(0, -0.16, 0.14);
  rUpper.rotation.x = -1.05;
  const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.12), bootMat);
  rGlove.position.set(-0.04, -0.22, 0.34);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.04, -0.2, 0.42);
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.03, 0.62);
  weaponMount.add(muzzlePoint);

  rightArm.add(rUpper, rGlove, weaponMount);
  bodyGroup.add(leftArm, rightArm);

  // Head Group (y = 1.54)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 8), skinMat);
  neck.position.y = -0.02;
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.27, 0.26), skinMat);
  cranium.position.y = 0.14;
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.78 });
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.28), hairMat);
  hair.position.set(0, 0.25, -0.01);
  if (isFemale) {
    const ponytail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.12), hairMat);
    ponytail.position.set(0, 0.12, -0.18);
    ponytail.rotation.x = 0.22;
    const bangsL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.1), hairMat);
    bangsL.position.set(-0.13, 0.16, 0.06);
    const bangsR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.1), hairMat);
    bangsR.position.set(0.13, 0.16, 0.06);
    headGroup.add(ponytail, bangsL, bangsR);
  } else if (gender === 'male') {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.22), hairMat);
    crest.position.set(0, 0.31, 0.02);
    headGroup.add(crest);
  }
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.27, 0.065, 0.06),
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.15, metalness: 0.85, emissive: accentColor, emissiveIntensity: 0.25 })
  );
  visor.position.set(0, 0.17, 0.12);

  // Tactical Helmet (toggled when helmetLevel > 0)
  const helmetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.195, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.65 })
  );
  helmetMesh.position.y = 0.17;
  helmetMesh.visible = false;

  // Head hitbox proxy
  const headHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  headHitMesh.position.y = 0.15;
  headHitMesh.userData = { entityId, hitbox: 'head' };

  headGroup.add(neck, cranium, hair, visor, helmetMesh, headHitMesh);
  bodyGroup.add(headGroup);

  // Parachute Group
  const parachuteGroup = new THREE.Group();
  parachuteGroup.position.set(0, 2.5, 0);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.6, side: THREE.DoubleSide })
  );
  canopy.scale.set(1.25, 0.85, 0.9);
  canopy.position.y = 0.6;
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  [[-1.1, -0.4], [1.1, -0.4], [-1.1, 0.4], [1.1, 0.4]].forEach(([cx, cz]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.9, 4), cordMat);
    cord.position.set(cx * 0.5, -0.1, cz * 0.5);
    cord.lookAt(cx, 0.8, cz);
    cord.rotateX(Math.PI / 2);
    parachuteGroup.add(cord);
  });
  parachuteGroup.add(canopy);
  parachuteGroup.visible = false;
  root.add(parachuteGroup);

  if (isTeammate) {
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    marker.position.set(0, 2.18, 0);
    marker.scale.set(0.8, 1.35, 0.8);
    root.add(marker);
  }

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && (obj as THREE.Mesh).material && ((obj as THREE.Mesh).material as THREE.Material).visible !== false) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    weaponMount,
    vestMesh,
    helmetMesh,
    parachuteGroup,
    muzzlePoint,
    headHitMesh,
    bodyHitMesh,
  };
}

export function createGlooWallModel(glooTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    map: glooTex,
    color: 0x7dd3fc,
    roughness: 0.22,
    metalness: 0.2,
    clearcoat: 0.8,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.7 });

  // Compact three-segment tactical shield arc
  const segWidths = [0.96, 1.24, 0.96];
  const segPositions = [
    { x: -0.98, z: 0.22, ry: 0.42 },
    { x: 0, z: 0, ry: 0 },
    { x: 0.98, z: 0.22, ry: -0.42 },
  ];

  segPositions.forEach((cfg, idx) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(segWidths[idx], 1.88, 0.15), mat);
    panel.position.set(cfg.x, 0.94, cfg.z);
    panel.rotation.y = cfg.ry;
    panel.castShadow = true;
    panel.receiveShadow = true;
    group.add(panel);

    const baseRim = new THREE.Mesh(new THREE.BoxGeometry(segWidths[idx] + 0.03, 0.12, 0.2), trimMat);
    baseRim.position.set(cfg.x, 0.06, cfg.z);
    baseRim.rotation.y = cfg.ry;
    group.add(baseRim);
  });

  return group;
}

export function createPlaneModel(): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.5 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 16, 12), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.2, 12), stripeMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 9.6;

  const wing = new THREE.Mesh(new THREE.BoxGeometry(19, 0.3, 3.4), bodyMat);
  wing.position.set(0, 0.5, 1.2);
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.25, 1.8), stripeMat);
  tailWing.position.set(0, 0.8, -6.8);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, 2.4), stripeMat);
  tailFin.position.set(0, 2.1, -6.6);

  [-5.2, -2.8, 2.8, 5.2].forEach((x) => {
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 1.8, 8), darkMat);
    engine.rotation.x = Math.PI / 2;
    engine.position.set(x, 0.15, 2.1);
    group.add(engine);
  });

  group.add(fuselage, nose, wing, tailWing, tailFin);
  return group;
}

export function createFirstPersonHands(
  suitColor: number,
  accentColor: number,
  skinTone: number
): FirstPersonRig {
  const root = new THREE.Group();
  const weaponPivot = new THREE.Group();
  root.add(weaponPivot);

  const weaponHolder = new THREE.Group();
  weaponHolder.rotation.y = Math.PI;
  weaponPivot.add(weaponHolder);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.03, -0.56);
  weaponPivot.add(muzzlePoint);

  const sleeveMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.72, metalness: 0.14 });
  const trimMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.5 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.25 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinTone, roughness: 0.65, metalness: 0.02 });

  // Left Support Forearm & Hand
  const leftArm = new THREE.Group();
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.34), sleeveMat);
  lSleeve.position.set(-0.18, -0.15, 0.06);
  lSleeve.rotation.set(0.32, 0.52, -0.15);
  const lCuff = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.045), trimMat);
  lCuff.position.set(-0.11, -0.1, -0.05);
  lCuff.rotation.set(0.32, 0.52, -0.15);
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.072, 0.095), gloveMat);
  lHand.position.set(-0.04, -0.055, -0.13);
  const lFingers = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.042, 0.04), skinMat);
  lFingers.position.set(-0.015, -0.04, -0.15);
  leftArm.add(lSleeve, lCuff, lHand, lFingers);

  // Right Trigger Forearm & Hand
  const rightArm = new THREE.Group();
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.32), sleeveMat);
  rSleeve.position.set(0.11, -0.14, 0.22);
  rSleeve.rotation.set(0.24, -0.28, 0.08);
  const rCuff = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.045), trimMat);
  rCuff.position.set(0.06, -0.1, 0.11);
  rCuff.rotation.set(0.24, -0.28, 0.08);
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.078, 0.09), gloveMat);
  rHand.position.set(0.01, -0.065, 0.05);
  rightArm.add(rSleeve, rCuff, rHand);

  weaponPivot.add(leftArm, rightArm);

  return {
    root,
    weaponPivot,
    weaponHolder,
    leftArm,
    rightArm,
    muzzlePoint,
  };
}

export function createGrenadeModel(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.48, metalness: 0.45 })
  );
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.134, 0.134, 0.036, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.5, roughness: 0.3 })
  );
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.05, 0.07, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 })
  );
  cap.position.y = 0.13;
  group.add(body, band, cap);
  return group;
}

export function createAirdropCrateModel(): THREE.Group {
  const group = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.35 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.7 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 1.35), crateMat);
  box.position.y = 0.58;
  box.castShadow = true;
  box.receiveShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.22, 1.44), lidMat);
  lid.position.y = 1.22;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 1.4), frameMat);
  band.position.y = 0.58;

  // Vertical sky beacon beam
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.35, 28, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
  );
  beacon.position.y = 15;

  group.add(box, lid, band, beacon);
  return group;
}

export function createPlayerNameplateSprite(name: string, isAlly: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isAlly ? 'rgba(14, 116, 144, 0.88)' : 'rgba(153, 27, 27, 0.88)';
  ctx.beginPath();
  ctx.roundRect(12, 12, 232, 40, 12);
  ctx.fill();
  ctx.strokeStyle = isAlly ? '#38bdf8' : '#f87171';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 16), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.6, 0.4, 1);
  sprite.position.set(0, 2.28, 0);
  return sprite;
}
