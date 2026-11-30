export type WeaponId =
  | 'scar'
  | 'ak47'
  | 'groza'
  | 'm4a1'
  | 'famas'
  | 'woodpecker'
  | 'mp40'
  | 'vector'
  | 'ump'
  | 'p90'
  | 'thompson'
  | 'm1887'
  | 'm1014'
  | 'spas12'
  | 'awm'
  | 'barrett'
  | 'svd'
  | 'minigun'
  | 'desert_eagle'
  | 'karambit'
  | 'katana'
  | 'machete'
  | 'pan';

export type GamePhase = 'lobby' | 'plane' | 'parachute' | 'combat' | 'victory' | 'eliminated';

export type MapId = 'bermuda' | 'kalahari' | 'alpine';

export interface MapPreset {
  id: MapId;
  name: string;
  subtitle: string;
  accent: string;
  biomeGround: string;
  biomeRoad: string;
  biomeWater: string;
  skyHex: number;
}

export const MAP_PRESETS: MapPreset[] = [
  {
    id: 'bermuda',
    name: 'Đảo Quân Sự',
    subtitle: 'Tháp Đồng Hồ & Khu Dân Cư',
    accent: '#65A30D',
    biomeGround: '#3e5932',
    biomeRoad: '#475569',
    biomeWater: '#0c2d48',
    skyHex: 0x7dd3fc,
  },
  {
    id: 'kalahari',
    name: 'Sa Mạc Kalahari',
    subtitle: 'Hẻm Núi Đỏ & Nhà Máy Dầu',
    accent: '#F59E0B',
    biomeGround: '#b4783e',
    biomeRoad: '#6b4f3a',
    biomeWater: '#8a5a32',
    skyHex: 0xfbd38d,
  },
  {
    id: 'alpine',
    name: 'Đỉnh Tuyết Sơn',
    subtitle: 'Trạm Tuyết & Rừng Thông Băng',
    accent: '#38BDF8',
    biomeGround: '#cbd5e1',
    biomeRoad: '#475569',
    biomeWater: '#1e3a5f',
    skyHex: 0xcbe4f9,
  },
];

export type CharacterId = 'striker' | 'sprinter' | 'vanguard' | 'assassin' | 'medic' | 'marksman';
export type CameraMode = 'fpp' | 'tps';
export type TeamMode = 'solo' | '2v2' | 'squad' | '5v5' | '10v10' | '2v10' | '1v500' | '500v500' | 'custom';
export type QueueType = 'classic' | 'ranked';
export type MatchStartStyle = 'plane' | 'arena';

export interface CustomMatchConfig {
  teamASize: number; // 1..500
  teamBSize: number; // 1..500
  allowAi: boolean;
  startStyle: MatchStartStyle;
  startingArmor: 0 | 1 | 2 | 3;
}

export function getPresetTeamSizes(
  mode: TeamMode,
  custom?: Pick<CustomMatchConfig, 'teamASize' | 'teamBSize'>
): { teamASize: number; teamBSize: number } {
  if (mode === '2v2') return { teamASize: 2, teamBSize: 2 };
  if (mode === 'squad') return { teamASize: 4, teamBSize: 4 };
  if (mode === '5v5') return { teamASize: 5, teamBSize: 5 };
  if (mode === '10v10') return { teamASize: 10, teamBSize: 10 };
  if (mode === '2v10') return { teamASize: 2, teamBSize: 10 };
  if (mode === '1v500') return { teamASize: 1, teamBSize: 500 };
  if (mode === '500v500') return { teamASize: 500, teamBSize: 500 };
  if (mode === 'custom') {
    const a = Math.max(1, Math.min(500, Math.round(custom?.teamASize ?? 4)));
    const b = Math.max(1, Math.min(500, Math.round(custom?.teamBSize ?? 4)));
    return { teamASize: a, teamBSize: b };
  }
  return { teamASize: 1, teamBSize: 19 };
}

export function isTwoTeamGameMode(mode: TeamMode): boolean {
  return (
    mode === '2v2' ||
    mode === '5v5' ||
    mode === '10v10' ||
    mode === '2v10' ||
    mode === '1v500' ||
    mode === '500v500' ||
    mode === 'custom'
  );
}

export function getTeamModeLabel(
  mode: TeamMode,
  teamASize?: number,
  teamBSize?: number
): string {
  if (mode === 'solo') return 'Đấu Đơn';
  if (mode === '2v2') return 'Đội 2v2';
  if (mode === 'squad') return 'Đội 4v4';
  if (mode === '5v5') return 'Đội 5v5';
  if (mode === '10v10') return 'Đội 10v10';
  if (mode === '2v10') return 'Đội 2v10';
  if (mode === '1v500') return 'Sinh Tồn 1v500';
  if (mode === '500v500') return 'Đại Chiến 500v500';
  const a = Math.max(1, Math.min(500, Math.round(teamASize ?? 4)));
  const b = Math.max(1, Math.min(500, Math.round(teamBSize ?? 4)));
  return `Tùy Chỉnh ${a}v${b}`;
}
export type CharacterSkinId =
  | 'default'
  | 'male_1'
  | 'male_2'
  | 'male_3'
  | 'male_4'
  | 'male_5'
  | 'male_6'
  | 'male_7'
  | 'male_8'
  | 'male_9'
  | 'male_10'
  | 'female_1'
  | 'female_2'
  | 'female_3'
  | 'female_4'
  | 'female_5'
  | 'female_6'
  | 'female_7'
  | 'female_8'
  | 'female_9'
  | 'female_10';

export type WeaponSkinId =
  | 'standard'
  | 'crimson_dragon'
  | 'titan_gold'
  | 'cyber_frost'
  | 'obsidian_rose'
  | 'emerald_viper'
  | 'neon_void'
  | 'solar_flare'
  | 'evo_dragon_flame'
  | 'evo_cyber_matrix'
  | 'evo_galaxy_prism'
  | 'evo_void_lightning'
  | 'evo_solar_phoenix'
  | 'case_hyper_beast'
  | 'case_asiimov'
  | 'case_blood_sport'
  | 'case_printstream'
  | 'case_dragon_lore'
  | 'case_oni_taiji'
  | 'case_cyber_katana'
  | 'case_void_reaper'
  | 'case_jade_emperor'
  | 'case_celestial_gold';

export interface CharacterSkinPreset {
  id: CharacterSkinId;
  name: string;
  gender: 'unisex' | 'male' | 'female';
  price: number;
  swatch: string;
  suitColor?: number;
  accentColor?: number;
  hairColor?: number;
  skinTone?: number;
}

export const CHAR_SKIN_PRICE = 500;

export const CHARACTER_SKINS: CharacterSkinPreset[] = [
  { id: 'default', name: 'Mặc Định', gender: 'unisex', price: 0, swatch: '#64748B' },
  // 10 Skin Nam (500 Vàng mỗi skin)
  { id: 'male_1', name: 'Bóng Đêm Nam', gender: 'male', price: 500, swatch: '#EF4444', suitColor: 0x18181b, accentColor: 0xef4444, hairColor: 0x111827 },
  { id: 'male_2', name: 'Băng Long Nam', gender: 'male', price: 500, swatch: '#38BDF8', suitColor: 0xe2e8f0, accentColor: 0x0ea5e9, hairColor: 0x1e293b },
  { id: 'male_3', name: 'Hoàng Đế Kim', gender: 'male', price: 500, swatch: '#FACC15', suitColor: 0x111827, accentColor: 0xfacc15, hairColor: 0x78350f },
  { id: 'male_4', name: 'Đặc Nhiệm Rừng', gender: 'male', price: 500, swatch: '#22C55E', suitColor: 0x143326, accentColor: 0x22c55e, hairColor: 0x1c1917 },
  { id: 'male_5', name: 'Cyber Samurai', gender: 'male', price: 500, swatch: '#A855F7', suitColor: 0x1e1b4b, accentColor: 0xa855f7, hairColor: 0xe2e8f0 },
  { id: 'male_6', name: 'Hỏa Diệm Vương', gender: 'male', price: 500, swatch: '#F97316', suitColor: 0x2a1208, accentColor: 0xf97316, hairColor: 0x18181b },
  { id: 'male_7', name: 'Hải Tặc Thép', gender: 'male', price: 500, swatch: '#06B6D4', suitColor: 0x0f172a, accentColor: 0x06b6d4, hairColor: 0x334155 },
  { id: 'male_8', name: 'Sát Thủ Huyết', gender: 'male', price: 500, swatch: '#E11D48', suitColor: 0x27272a, accentColor: 0xe11d48, hairColor: 0x09090b },
  { id: 'male_9', name: 'Bạch Hổ Chiến', gender: 'male', price: 500, swatch: '#F8FAFC', suitColor: 0xdbeafe, accentColor: 0x2563eb, hairColor: 0x0f172a },
  { id: 'male_10', name: 'Đô Đốc Độc Dược', gender: 'male', price: 500, swatch: '#84CC16', suitColor: 0x1a2e05, accentColor: 0x84cc16, hairColor: 0x27272a },
  // 10 Skin Nữ (500 Vàng mỗi skin)
  { id: 'female_1', name: 'Nữ Thần Lửa', gender: 'female', price: 500, swatch: '#FB7185', suitColor: 0x2a1019, accentColor: 0xfb7185, hairColor: 0x7f1d1d },
  { id: 'female_2', name: 'Băng Giá Nữ Vương', gender: 'female', price: 500, swatch: '#7DD3FC', suitColor: 0xe0f2fe, accentColor: 0x0284c7, hairColor: 0xf8fafc },
  { id: 'female_3', name: 'Hồ Ly Hoàng Kim', gender: 'female', price: 500, swatch: '#FDE047', suitColor: 0x292524, accentColor: 0xfacc15, hairColor: 0xb45309 },
  { id: 'female_4', name: 'Neon Valkyrie', gender: 'female', price: 500, swatch: '#E879F9', suitColor: 0x2e1065, accentColor: 0xe879f9, hairColor: 0xf5d0fe },
  { id: 'female_5', name: 'Lục Bảo Đặc Vụ', gender: 'female', price: 500, swatch: '#34D399', suitColor: 0x064e3b, accentColor: 0x34d399, hairColor: 0x0f172a },
  { id: 'female_6', name: 'Bướm Đêm Tím', gender: 'female', price: 500, swatch: '#C084FC', suitColor: 0x1e1b4b, accentColor: 0xc084fc, hairColor: 0x4c1d95 },
  { id: 'female_7', name: 'Hoa Anh Đào', gender: 'female', price: 500, swatch: '#F472B6', suitColor: 0xfce7f3, accentColor: 0xec4899, hairColor: 0x9d174d },
  { id: 'female_8', name: 'Phượng Hoàng Đỏ', gender: 'female', price: 500, swatch: '#F87171', suitColor: 0x450a0a, accentColor: 0xfef08a, hairColor: 0x1c1917 },
  { id: 'female_9', name: 'Bạch Kim Xạ Thủ', gender: 'female', price: 500, swatch: '#CBD5E1', suitColor: 0x1e293b, accentColor: 0x38bdf8, hairColor: 0xe2e8f0 },
  { id: 'female_10', name: 'Hoàng Hôn Cam', gender: 'female', price: 500, swatch: '#FB923C', suitColor: 0x431407, accentColor: 0xfb923c, hairColor: 0x9a3412 },
];

export type AnimatedWeaponEffect = 'flame' | 'matrix' | 'prism' | 'lightning' | 'phoenix';
export type WeaponSkinRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type WeaponSkinPattern =
  | 'beast'
  | 'asiimov'
  | 'racing'
  | 'pearl'
  | 'dragon'
  | 'oni'
  | 'circuit'
  | 'void'
  | 'jade'
  | 'celestial';

export interface WeaponSkinPreset {
  id: WeaponSkinId;
  name: string;
  swatch: string;
  accentColor?: number;
  bodyColor?: number;
  trimColor?: number;
  emissiveColor?: number;
  requiresMaxLevel?: boolean;
  animatedEffect?: AnimatedWeaponEffect;
  requiresCase?: boolean;
  rarity?: WeaponSkinRarity;
  dropWeight?: number;
  pattern?: WeaponSkinPattern;
  desc?: string;
}

export const CASE_WEAPON_SKIN_PRICE = 1000;
export const CASE_DUPLICATE_REFUND = 400;

export const DEFAULT_FREE_WEAPON_SKINS: WeaponSkinId[] = [
  'standard',
  'crimson_dragon',
  'titan_gold',
  'cyber_frost',
  'obsidian_rose',
  'emerald_viper',
  'neon_void',
  'solar_flare',
];

export const WEAPON_SKINS: WeaponSkinPreset[] = [
  { id: 'standard', name: 'Nguyên Bản', swatch: '#64748B' },
  { id: 'crimson_dragon', name: 'Rồng Lửa', swatch: '#EF4444', accentColor: 0xdc2626, bodyColor: 0x1f1416, emissiveColor: 0x991b1b },
  { id: 'titan_gold', name: 'Hoàng Kim', swatch: '#FACC15', accentColor: 0xfacc15, bodyColor: 0x1c1917, emissiveColor: 0x854d0e },
  { id: 'cyber_frost', name: 'Băng Lôi', swatch: '#38BDF8', accentColor: 0x38bdf8, bodyColor: 0x0f172a, emissiveColor: 0x0284c7 },
  { id: 'obsidian_rose', name: 'Huyết Ảnh', swatch: '#FB7185', accentColor: 0xf43f5e, bodyColor: 0x18181b, emissiveColor: 0x9f1239 },
  { id: 'emerald_viper', name: 'Mãng Xà Lục', swatch: '#10B981', accentColor: 0x10b981, bodyColor: 0x091914, emissiveColor: 0x047857 },
  { id: 'neon_void', name: 'Tử Thần Tím', swatch: '#A855F7', accentColor: 0xc084fc, bodyColor: 0x170f26, emissiveColor: 0x7e22ce },
  { id: 'solar_flare', name: 'Nhật Thực', swatch: '#F97316', accentColor: 0xfb923c, bodyColor: 0x1c120c, emissiveColor: 0xc2410c },
  // 5 Skin Chuyển Động mở khóa khi súng đạt Lv.7
  {
    id: 'evo_dragon_flame',
    name: 'Hỏa Long Chuyển Động',
    swatch: '#F97316',
    accentColor: 0xf97316,
    bodyColor: 0x1a0b07,
    emissiveColor: 0xea580c,
    requiresMaxLevel: true,
    animatedEffect: 'flame',
  },
  {
    id: 'evo_cyber_matrix',
    name: 'Ma Trận Lượng Tử',
    swatch: '#22D3EE',
    accentColor: 0x22d3ee,
    bodyColor: 0x061523,
    emissiveColor: 0x06b6d4,
    requiresMaxLevel: true,
    animatedEffect: 'matrix',
  },
  {
    id: 'evo_galaxy_prism',
    name: 'Thiên Hà Ngũ Sắc',
    swatch: '#E879F9',
    accentColor: 0xe879f9,
    bodyColor: 0x140a24,
    emissiveColor: 0xc026d3,
    requiresMaxLevel: true,
    animatedEffect: 'prism',
  },
  {
    id: 'evo_void_lightning',
    name: 'Lôi Thần Hư Không',
    swatch: '#818CF8',
    accentColor: 0x818cf8,
    bodyColor: 0x0c0e24,
    emissiveColor: 0x6366f1,
    requiresMaxLevel: true,
    animatedEffect: 'lightning',
  },
  {
    id: 'evo_solar_phoenix',
    name: 'Phượng Hoàng Thái Dương',
    swatch: '#FACC15',
    accentColor: 0xfacc15,
    bodyColor: 0x1f1407,
    emissiveColor: 0xca8a04,
    requiresMaxLevel: true,
    animatedEffect: 'phoenix',
  },
  // 10 Skin Case (Mua Hòm 1.000 Vàng với diện mạo & phụ kiện đặc biệt cho vũ khí)
  {
    id: 'case_hyper_beast',
    name: 'Quái Thú Neon',
    swatch: '#EC4899',
    accentColor: 0xec4899,
    bodyColor: 0x17142b,
    trimColor: 0x22d3ee,
    emissiveColor: 0xdb2777,
    requiresCase: true,
    rarity: 'rare',
    dropWeight: 18,
    pattern: 'beast',
    desc: 'Họa tiết nanh thú Neon + vây tản nhiệt sắc bén',
  },
  {
    id: 'case_asiimov',
    name: 'Chiến Giáp Trắng Cam',
    swatch: '#F97316',
    accentColor: 0xf97316,
    bodyColor: 0xf1f5f9,
    trimColor: 0x0f172a,
    emissiveColor: 0xea580c,
    requiresCase: true,
    rarity: 'rare',
    dropWeight: 18,
    pattern: 'asiimov',
    desc: 'Thân giáp trắng tinh phối sọc cam Sci-Fi + nẹp thép',
  },
  {
    id: 'case_blood_sport',
    name: 'Siêu Xe Đỏ Đen',
    swatch: '#EF4444',
    accentColor: 0xef4444,
    bodyColor: 0x18181b,
    trimColor: 0xf8fafc,
    emissiveColor: 0xb91c1c,
    requiresCase: true,
    rarity: 'rare',
    dropWeight: 16,
    pattern: 'racing',
    desc: 'Vân carbon đen + sọc thể thao đỏ trắng + khe tản gió',
  },
  {
    id: 'case_printstream',
    name: 'Ngọc Trai Ảo Ảnh',
    swatch: '#E2E8F0',
    accentColor: 0xc084fc,
    bodyColor: 0xf8fafc,
    trimColor: 0x38bdf8,
    emissiveColor: 0xa855f7,
    requiresCase: true,
    rarity: 'epic',
    dropWeight: 12,
    pattern: 'pearl',
    desc: 'Bề mặt ngọc trai phản quang bảy sắc + viền tím điện',
  },
  {
    id: 'case_dragon_lore',
    name: 'Hoàng Long Cổ Đại',
    swatch: '#F59E0B',
    accentColor: 0xfacc15,
    bodyColor: 0x451a03,
    trimColor: 0x10b981,
    emissiveColor: 0xd97706,
    requiresCase: true,
    rarity: 'epic',
    dropWeight: 11,
    pattern: 'dragon',
    desc: 'Vảy rồng hoàng kim chạm khắc + ngọc lục bảo phát sáng',
  },
  {
    id: 'case_oni_taiji',
    name: 'Ác Quỷ Bạch Hắc',
    swatch: '#FB7185',
    accentColor: 0xe11d48,
    bodyColor: 0xe2e8f0,
    trimColor: 0x111827,
    emissiveColor: 0xbe123c,
    requiresCase: true,
    rarity: 'epic',
    dropWeight: 10,
    pattern: 'oni',
    desc: 'Mặt nạ Oni Âm Dương + cặp sừng quỷ trên thân vũ khí',
  },
  {
    id: 'case_cyber_katana',
    name: 'Mạch Lượng Tử',
    swatch: '#22D3EE',
    accentColor: 0x22d3ee,
    bodyColor: 0x091526,
    trimColor: 0x38bdf8,
    emissiveColor: 0x06b6d4,
    requiresCase: true,
    rarity: 'legendary',
    dropWeight: 6,
    pattern: 'circuit',
    desc: 'Mạch điện quang học + 2 cánh ổn định năng lượng xanh',
  },
  {
    id: 'case_void_reaper',
    name: 'Tinh Thể Hư Vô',
    swatch: '#A855F7',
    accentColor: 0xa855f7,
    bodyColor: 0x0b0714,
    trimColor: 0xf43f5e,
    emissiveColor: 0x9333ea,
    requiresCase: true,
    rarity: 'legendary',
    dropWeight: 5,
    pattern: 'void',
    desc: 'Kim loại hắc ám + gai tinh thể thạch anh tím nổi',
  },
  {
    id: 'case_jade_emperor',
    name: 'Ngọc Bích Đế Vương',
    swatch: '#10B981',
    accentColor: 0x10b981,
    bodyColor: 0x062c22,
    trimColor: 0xfacc15,
    emissiveColor: 0x059669,
    requiresCase: true,
    rarity: 'legendary',
    dropWeight: 3,
    pattern: 'jade',
    desc: 'Thân ngọc phỉ thúy bọc vàng ròng + vòng hào quang ngọc',
  },
  {
    id: 'case_celestial_gold',
    name: 'Thiên Thần Tối Thượng',
    swatch: '#FDE047',
    accentColor: 0xfde047,
    bodyColor: 0xf8fafc,
    trimColor: 0x38bdf8,
    emissiveColor: 0xeab308,
    requiresCase: true,
    rarity: 'mythic',
    dropWeight: 1.5,
    pattern: 'celestial',
    desc: 'Áo giáp thánh quang vàng trắng + vòng hào quang thiên thần',
  },
];

export const CASE_RARITY_LABELS: Record<WeaponSkinRarity, { label: string; color: string; bg: string }> = {
  common: { label: 'Thường', color: '#94A3B8', bg: 'rgba(148,163,184,0.16)' },
  rare: { label: 'Hiếm', color: '#38BDF8', bg: 'rgba(56,189,248,0.18)' },
  epic: { label: 'Sử Thi', color: '#C084FC', bg: 'rgba(192,132,252,0.18)' },
  legendary: { label: 'Huyền Thoại', color: '#F59E0B', bg: 'rgba(245,158,11,0.2)' },
  mythic: { label: 'Thần Thoại', color: '#F43F5E', bg: 'rgba(244,63,94,0.22)' },
};

export function getCaseWeaponSkins(): WeaponSkinPreset[] {
  return WEAPON_SKINS.filter((s) => s.requiresCase);
}

export function rollWeaponSkinCase(): WeaponSkinPreset {
  const pool = getCaseWeaponSkins();
  const totalWeight = pool.reduce((acc, s) => acc + (s.dropWeight ?? 10), 0);
  let r = Math.random() * totalWeight;
  for (const skin of pool) {
    r -= skin.dropWeight ?? 10;
    if (r <= 0) return skin;
  }
  return pool[0];
}

export type MatchShopCategory = 'AR' | 'SMG_SG' | 'SR_MG' | 'GEAR';

export interface MatchShopItem {
  id: string;
  name: string;
  subtitle: string;
  category: MatchShopCategory;
  price: number;
  kind: 'weapon' | 'medkit' | 'gloo' | 'grenade' | 'vest2' | 'vest3' | 'helmet2' | 'helmet3' | 'ammo';
  weaponId?: WeaponId;
}

export const MATCH_SHOP_ITEMS: MatchShopItem[] = [
  // AR
  { id: 'shop_famas', name: 'FAMAS-X Siêu Thanh', subtitle: 'AR · Tốc bắn nhanh', category: 'AR', price: 1200, kind: 'weapon', weaponId: 'famas' },
  { id: 'shop_m4a1', name: 'M4A1 Chiến Binh', subtitle: 'AR · Ổn định cao', category: 'AR', price: 1350, kind: 'weapon', weaponId: 'm4a1' },
  { id: 'shop_scar', name: 'SCAR-L Titan', subtitle: 'AR · Cân bằng toàn diện', category: 'AR', price: 1500, kind: 'weapon', weaponId: 'scar' },
  { id: 'shop_ak47', name: 'AK-47 Rồng Lửa', subtitle: 'AR · Sát thương mạnh', category: 'AR', price: 1650, kind: 'weapon', weaponId: 'ak47' },
  { id: 'shop_woodpecker', name: 'M21 Gõ Kiến', subtitle: 'AR · Bắn tỉa bán tự động', category: 'AR', price: 1850, kind: 'weapon', weaponId: 'woodpecker' },
  { id: 'shop_groza', name: 'Groza Siêu Cấp', subtitle: 'AR · Hỏa lực cực mạnh', category: 'AR', price: 2100, kind: 'weapon', weaponId: 'groza' },
  // SMG & Shotgun
  { id: 'shop_ump', name: 'UMP Lôi Phong', subtitle: 'SMG · Linh hoạt', category: 'SMG_SG', price: 850, kind: 'weapon', weaponId: 'ump' },
  { id: 'shop_mp40', name: 'MP40 Mãng Xà', subtitle: 'SMG · Xả đạn siêu tốc', category: 'SMG_SG', price: 950, kind: 'weapon', weaponId: 'mp40' },
  { id: 'shop_thompson', name: 'Thompson Cổ Điển', subtitle: 'SMG · Băng đạn 42 viên', category: 'SMG_SG', price: 1000, kind: 'weapon', weaponId: 'thompson' },
  { id: 'shop_vector', name: 'Vector Đôi', subtitle: 'SMG · Cận chiến cực gắt', category: 'SMG_SG', price: 1100, kind: 'weapon', weaponId: 'vector' },
  { id: 'shop_p90', name: 'P90 Siêu Đạn', subtitle: 'SMG · 50 viên/băng', category: 'SMG_SG', price: 1150, kind: 'weapon', weaponId: 'p90' },
  { id: 'shop_spas12', name: 'SPAS-12 Hỏa Long', subtitle: 'SG · Áp sát mạnh', category: 'SMG_SG', price: 1000, kind: 'weapon', weaponId: 'spas12' },
  { id: 'shop_m1014', name: 'M1014 Địa Ngục', subtitle: 'SG · Liên thanh tầm gần', category: 'SMG_SG', price: 1150, kind: 'weapon', weaponId: 'm1014' },
  { id: 'shop_m1887', name: 'M1887 Hai Nòng', subtitle: 'SG · Sốc sát thương 1-shot', category: 'SMG_SG', price: 1300, kind: 'weapon', weaponId: 'm1887' },
  // Sniper, Pistol & Heavy
  { id: 'shop_deagle', name: 'Lục Bạc Hoàng Kim', subtitle: 'HG · Sát thương đầu cao', category: 'SR_MG', price: 450, kind: 'weapon', weaponId: 'desert_eagle' },
  { id: 'shop_svd', name: 'SVD Rồng Đỏ', subtitle: 'SR · Bắn tỉa bán tự động', category: 'SR_MG', price: 2000, kind: 'weapon', weaponId: 'svd' },
  { id: 'shop_awm', name: 'AWM Tử Thần', subtitle: 'SR · Xuyên mũ tầm xa', category: 'SR_MG', price: 2400, kind: 'weapon', weaponId: 'awm' },
  { id: 'shop_minigun', name: 'Gatling Minigun', subtitle: 'MG · 6 nòng 150 viên', category: 'SR_MG', price: 2700, kind: 'weapon', weaponId: 'minigun' },
  { id: 'shop_barrett', name: 'M82B Phá Giáp', subtitle: 'SR · Bắn phát chết luôn', category: 'SR_MG', price: 3000, kind: 'weapon', weaponId: 'barrett' },
  // Melee & Gear
  { id: 'shop_katana', name: 'Katana Lôi Kiếm', subtitle: 'MELEE · Tầm chém xa', category: 'GEAR', price: 500, kind: 'weapon', weaponId: 'katana' },
  { id: 'shop_machete', name: 'Mã Tấu Hắc Long', subtitle: 'MELEE · Đâm lén Headshot', category: 'GEAR', price: 500, kind: 'weapon', weaponId: 'machete' },
  { id: 'shop_pan', name: 'Chảo Chống Đạn', subtitle: 'MELEE · Đập cực thốn', category: 'GEAR', price: 450, kind: 'weapon', weaponId: 'pan' },
  { id: 'shop_medkit', name: 'Túi Cứu Thương x2', subtitle: 'Hồi máu khẩn cấp', category: 'GEAR', price: 250, kind: 'medkit' },
  { id: 'shop_gloo', name: 'Bom Keo x2', subtitle: 'Dựng khiên chắn tức thì', category: 'GEAR', price: 300, kind: 'gloo' },
  { id: 'shop_grenade', name: 'Lựu Đạn Nổ x2', subtitle: 'Phá vỡ bom keo & đội hình', category: 'GEAR', price: 300, kind: 'grenade' },
  { id: 'shop_ammo', name: 'Tiếp Tế Đạn Full', subtitle: 'Nạp đầy đạn dự trữ các súng', category: 'GEAR', price: 200, kind: 'ammo' },
  { id: 'shop_vest2', name: 'Giáp Chống Đạn Lv.2', subtitle: 'Giảm 30% sát thương thân', category: 'GEAR', price: 450, kind: 'vest2' },
  { id: 'shop_vest3', name: 'Giáp Chống Đạn Lv.3', subtitle: 'Giảm 42% sát thương thân', category: 'GEAR', price: 850, kind: 'vest3' },
  { id: 'shop_helmet2', name: 'Mũ Bảo Hộ Lv.2', subtitle: 'Giảm 32% sát thương đầu', category: 'GEAR', price: 350, kind: 'helmet2' },
  { id: 'shop_helmet3', name: 'Mũ Bảo Hộ Lv.3', subtitle: 'Giảm 45% sát thương đầu', category: 'GEAR', price: 700, kind: 'helmet3' },
];

export interface RankInfo {
  points: number;
  tierName: string;
  division: string;
  color: string;
  minPoints: number;
  nextPoints: number;
  progress: number;
}

const RANK_TIERS = [
  { name: 'Đồng', min: 0, max: 500, color: '#D97706', hasDivisions: true },
  { name: 'Bạc', min: 500, max: 1000, color: '#CBD5E1', hasDivisions: true },
  { name: 'Vàng', min: 1000, max: 1500, color: '#F59E0B', hasDivisions: true },
  { name: 'Bạch Kim', min: 1500, max: 2100, color: '#22D3EE', hasDivisions: true },
  { name: 'Kim Cương', min: 2100, max: 2800, color: '#A855F7', hasDivisions: true },
  { name: 'Huyền Thoại', min: 2800, max: 3500, color: '#EF4444', hasDivisions: false },
  { name: 'Thách Đấu', min: 3500, max: 5000, color: '#FACC15', hasDivisions: false },
];

export function getRankInfo(points: number): RankInfo {
  const safePts = Math.max(0, Math.round(points));
  const tier = RANK_TIERS.find((t) => safePts < t.max) || RANK_TIERS[RANK_TIERS.length - 1];
  const span = Math.max(1, tier.max - tier.min);
  const ratio = Math.min(1, Math.max(0, (safePts - tier.min) / span));
  let division = '';
  if (tier.hasDivisions) {
    const idx = Math.min(3, Math.floor(ratio * 4));
    division = ['IV', 'III', 'II', 'I'][idx];
  }
  return {
    points: safePts,
    tierName: tier.name,
    division,
    color: tier.color,
    minPoints: tier.min,
    nextPoints: tier.max,
    progress: safePts >= 3500 ? 1 : ratio,
  };
}

export function computeRankDelta(
  placement: number,
  teamMode: TeamMode,
  kills: number,
  headshots: number,
  isVictory: boolean
): number {
  let placeBonus = 0;
  if (isVictory || placement === 1) {
    placeBonus = 45;
  } else if (isTwoTeamGameMode(teamMode)) {
    placeBonus = -10;
  } else if (teamMode === 'squad') {
    if (placement === 2) placeBonus = 24;
    else if (placement === 3) placeBonus = 8;
    else placeBonus = -12;
  } else {
    if (placement <= 3) placeBonus = 28;
    else if (placement <= 6) placeBonus = 14;
    else if (placement <= 10) placeBonus = 4;
    else placeBonus = -14;
  }
  return placeBonus + kills * 4 + headshots * 2;
}

const RANK_STORAGE_KEY = 'firezone_rank_points_v1';

export function loadRankPoints(): number {
  try {
    const raw = localStorage.getItem(RANK_STORAGE_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0) return Math.round(parsed);
    }
  } catch {
    // ignore storage failures
  }
  return 1000;
}

export function saveRankPoints(points: number): void {
  try {
    localStorage.setItem(RANK_STORAGE_KEY, String(Math.max(0, Math.round(points))));
  } catch {
    // ignore storage failures
  }
}

export interface CharacterPreset {
  id: CharacterId;
  name: string;
  role: string;
  perkName: string;
  perkDesc: string;
  suitColor: number;
  accentColor: number;
  skinTone: number;
  speedBonus: number;
  maxHpBonus: number;
  reloadBonus: number;
}

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: 'striker',
    name: 'Khang Bão Táp',
    role: 'Xung Kích',
    perkName: 'Nhịp Đập Sinh Tồn',
    perkDesc: '+12% tốc độ di chuyển và hồi 25 EP + 20 HP mỗi lần hạ gục.',
    suitColor: 0x1e293b,
    accentColor: 0xf59e0b,
    skinTone: 0xd9a077,
    speedBonus: 1.12,
    maxHpBonus: 0,
    reloadBonus: 1.0,
  },
  {
    id: 'sprinter',
    name: 'Linh Tia Chớp',
    role: 'Đột Kích',
    perkName: 'Nạp Đạn Thần Tốc',
    perkDesc: 'Nạp đạn nhanh hơn 25% và tăng tốc độ chạy nước rút +18%.',
    suitColor: 0x27272a,
    accentColor: 0x06b6d4,
    skinTone: 0xe8b896,
    speedBonus: 1.18,
    maxHpBonus: 0,
    reloadBonus: 0.75,
  },
  {
    id: 'vanguard',
    name: 'Hải Thiết Giáp',
    role: 'Hộ Vệ',
    perkName: 'Khung Xương Thép',
    perkDesc: '+30 Máu tối đa (230 HP) và giảm 22% sát thương vòng bo.',
    suitColor: 0x1f2937,
    accentColor: 0xef4444,
    skinTone: 0xc88d65,
    speedBonus: 1.0,
    maxHpBonus: 30,
    reloadBonus: 1.0,
  },
  {
    id: 'assassin',
    name: 'Huy Ảnh Kiếm',
    role: 'Sát Thủ',
    perkName: 'Bước Chân Bóng Tối',
    perkDesc: '+35% sát thương cận chiến, tầm phát hiện của địch giảm 25%.',
    suitColor: 0x18181b,
    accentColor: 0xf43f5e,
    skinTone: 0xd9a077,
    speedBonus: 1.14,
    maxHpBonus: 0,
    reloadBonus: 0.92,
  },
  {
    id: 'medic',
    name: 'Ngọc Thiên Sứ',
    role: 'Quân Y',
    perkName: 'Phục Hồi Cấp Tốc',
    perkDesc: 'Khởi đầu có 4 Túi Cứu Thương, hồi máu nhanh hơn 40% (+25 HP).',
    suitColor: 0x0f172a,
    accentColor: 0x10b981,
    skinTone: 0xeec4a4,
    speedBonus: 1.05,
    maxHpBonus: 10,
    reloadBonus: 0.95,
  },
  {
    id: 'marksman',
    name: 'Long Thần Tiễn',
    role: 'Xạ Thủ',
    perkName: 'Mắt Diều Hâu',
    perkDesc: '+18% sát thương Headshot và giảm 30% độ giật khi ngắm bắn.',
    suitColor: 0x172554,
    accentColor: 0xa855f7,
    skinTone: 0xd19870,
    speedBonus: 1.02,
    maxHpBonus: 0,
    reloadBonus: 0.88,
  },
];

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: 'AR' | 'SMG' | 'SG' | 'SR' | 'MG' | 'HG' | 'MELEE';
  damage: number;
  headshotMult: number;
  fireRate: number; // shots or swings per second
  magSize: number;
  reloadTime: number; // seconds
  range: number;
  spread: number;
  adsSpread: number;
  pellets: number;
  auto: boolean;
  recoil: number;
  adsFov: number;
  ammoReserveInit: number;
  color: string;
  isMelee?: boolean;
  backstabHeadshot?: boolean;
  moveSpeedBonus?: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  scar: {
    id: 'scar',
    name: 'SCAR-L Titan',
    category: 'AR',
    damage: 28,
    headshotMult: 2.3,
    fireRate: 7.5,
    magSize: 30,
    reloadTime: 1.8,
    range: 145,
    spread: 0.026,
    adsSpread: 0.008,
    pellets: 1,
    auto: true,
    recoil: 0.016,
    adsFov: 44,
    ammoReserveInit: 90,
    color: '#F59E0B',
  },
  mp40: {
    id: 'mp40',
    name: 'MP40 Mãng Xà',
    category: 'SMG',
    damage: 21,
    headshotMult: 2.0,
    fireRate: 12.5,
    magSize: 32,
    reloadTime: 1.5,
    range: 80,
    spread: 0.042,
    adsSpread: 0.018,
    pellets: 1,
    auto: true,
    recoil: 0.011,
    adsFov: 50,
    ammoReserveInit: 120,
    color: '#06B6D4',
  },
  m1887: {
    id: 'm1887',
    name: 'M1887 Hủy Diệt',
    category: 'SG',
    damage: 19, // x8 pellets = 152 max close range!
    headshotMult: 1.8,
    fireRate: 1.4,
    magSize: 2,
    reloadTime: 1.7,
    range: 36,
    spread: 0.095,
    adsSpread: 0.068,
    pellets: 8,
    auto: false,
    recoil: 0.052,
    adsFov: 52,
    ammoReserveInit: 24,
    color: '#EF4444',
  },
  awm: {
    id: 'awm',
    name: 'AWM Long Kích',
    category: 'SR',
    damage: 115,
    headshotMult: 2.8,
    fireRate: 0.72,
    magSize: 5,
    reloadTime: 2.4,
    range: 240,
    spread: 0.055,
    adsSpread: 0.001,
    pellets: 1,
    auto: false,
    recoil: 0.068,
    adsFov: 22,
    ammoReserveInit: 20,
    color: '#A855F7',
  },
  minigun: {
    id: 'minigun',
    name: 'Minigun Gatling',
    category: 'MG',
    damage: 18,
    headshotMult: 1.8,
    fireRate: 18,
    magSize: 100,
    reloadTime: 2.5,
    range: 115,
    spread: 0.046,
    adsSpread: 0.024,
    pellets: 1,
    auto: true,
    recoil: 0.009,
    adsFov: 52,
    ammoReserveInit: 200,
    color: '#F97316',
  },
  ak47: {
    id: 'ak47',
    name: 'AK47 Rồng Lửa',
    category: 'AR',
    damage: 36,
    headshotMult: 2.4,
    fireRate: 6.0,
    magSize: 30,
    reloadTime: 2.0,
    range: 150,
    spread: 0.032,
    adsSpread: 0.011,
    pellets: 1,
    auto: true,
    recoil: 0.024,
    adsFov: 44,
    ammoReserveInit: 90,
    color: '#DC2626',
  },
  groza: {
    id: 'groza',
    name: 'Groza Chiến Thần',
    category: 'AR',
    damage: 32,
    headshotMult: 2.35,
    fireRate: 8.4,
    magSize: 30,
    reloadTime: 1.75,
    range: 160,
    spread: 0.018,
    adsSpread: 0.005,
    pellets: 1,
    auto: true,
    recoil: 0.013,
    adsFov: 42,
    ammoReserveInit: 90,
    color: '#10B981',
  },
  vector: {
    id: 'vector',
    name: 'Vector Siêu Thanh',
    category: 'SMG',
    damage: 17,
    headshotMult: 2.0,
    fireRate: 15.5,
    magSize: 28,
    reloadTime: 1.35,
    range: 72,
    spread: 0.036,
    adsSpread: 0.016,
    pellets: 1,
    auto: true,
    recoil: 0.009,
    adsFov: 50,
    ammoReserveInit: 140,
    color: '#22D3EE',
  },
  m1014: {
    id: 'm1014',
    name: 'M1014 Thợ Săn',
    category: 'SG',
    damage: 16,
    headshotMult: 1.85,
    fireRate: 2.6,
    magSize: 6,
    reloadTime: 2.1,
    range: 34,
    spread: 0.1,
    adsSpread: 0.072,
    pellets: 6,
    auto: false,
    recoil: 0.044,
    adsFov: 52,
    ammoReserveInit: 30,
    color: '#F43F5E',
  },
  desert_eagle: {
    id: 'desert_eagle',
    name: 'Desert Eagle Vàng',
    category: 'HG',
    damage: 52,
    headshotMult: 2.6,
    fireRate: 3.1,
    magSize: 7,
    reloadTime: 1.4,
    range: 95,
    spread: 0.024,
    adsSpread: 0.006,
    pellets: 1,
    auto: false,
    recoil: 0.034,
    adsFov: 48,
    ammoReserveInit: 42,
    color: '#FACC15',
  },
  karambit: {
    id: 'karambit',
    name: 'Karambit Huyết Ảnh',
    category: 'MELEE',
    damage: 115,
    headshotMult: 3.0,
    fireRate: 2.5,
    magSize: 0,
    reloadTime: 0,
    range: 4.2,
    spread: 0,
    adsSpread: 0,
    pellets: 1,
    auto: false,
    recoil: 0,
    adsFov: 60,
    ammoReserveInit: 0,
    color: '#FB7185',
    isMelee: true,
    backstabHeadshot: true,
    moveSpeedBonus: 1.14,
  },
  katana: {
    id: 'katana',
    name: 'Katana Lôi Kiếm',
    category: 'MELEE',
    damage: 105,
    headshotMult: 2.2,
    fireRate: 1.8,
    magSize: 0,
    reloadTime: 0,
    range: 4.3,
    spread: 0,
    adsSpread: 0,
    pellets: 1,
    auto: false,
    recoil: 0,
    adsFov: 60,
    ammoReserveInit: 0,
    color: '#38BDF8',
    isMelee: true,
    backstabHeadshot: false,
    moveSpeedBonus: 1.1,
  },
  m4a1: {
    id: 'm4a1',
    name: 'M4A1 Chiến Binh',
    category: 'AR',
    damage: 29,
    headshotMult: 2.25,
    fireRate: 8.0,
    magSize: 32,
    reloadTime: 1.65,
    range: 155,
    spread: 0.02,
    adsSpread: 0.005,
    pellets: 1,
    auto: true,
    recoil: 0.013,
    adsFov: 44,
    ammoReserveInit: 96,
    color: '#3B82F6',
  },
  ump: {
    id: 'ump',
    name: 'UMP Lôi Phong',
    category: 'SMG',
    damage: 24,
    headshotMult: 2.1,
    fireRate: 10.5,
    magSize: 30,
    reloadTime: 1.45,
    range: 92,
    spread: 0.028,
    adsSpread: 0.011,
    pellets: 1,
    auto: true,
    recoil: 0.011,
    adsFov: 48,
    ammoReserveInit: 120,
    color: '#6366F1',
  },
  p90: {
    id: 'p90',
    name: 'P90 Siêu Đạn',
    category: 'SMG',
    damage: 19,
    headshotMult: 2.0,
    fireRate: 14.5,
    magSize: 50,
    reloadTime: 1.75,
    range: 84,
    spread: 0.036,
    adsSpread: 0.016,
    pellets: 1,
    auto: true,
    recoil: 0.009,
    adsFov: 50,
    ammoReserveInit: 150,
    color: '#EC4899',
  },
  spas12: {
    id: 'spas12',
    name: 'SPAS-12 Hỏa Long',
    category: 'SG',
    damage: 17,
    headshotMult: 1.9,
    fireRate: 2.3,
    magSize: 8,
    reloadTime: 2.0,
    range: 36,
    spread: 0.09,
    adsSpread: 0.062,
    pellets: 7,
    auto: false,
    recoil: 0.045,
    adsFov: 52,
    ammoReserveInit: 32,
    color: '#F97316',
  },
  barrett: {
    id: 'barrett',
    name: 'M82B Phá Giáp',
    category: 'SR',
    damage: 450,
    headshotMult: 2.5,
    fireRate: 0.58,
    magSize: 6,
    reloadTime: 2.6,
    range: 260,
    spread: 0.06,
    adsSpread: 0.0008,
    pellets: 1,
    auto: false,
    recoil: 0.078,
    adsFov: 18,
    ammoReserveInit: 24,
    color: '#EF4444',
  },
  machete: {
    id: 'machete',
    name: 'Mã Tấu Hắc Long',
    category: 'MELEE',
    damage: 125,
    headshotMult: 2.4,
    fireRate: 1.95,
    magSize: 0,
    reloadTime: 0,
    range: 4.4,
    spread: 0,
    adsSpread: 0,
    pellets: 1,
    auto: false,
    recoil: 0,
    adsFov: 60,
    ammoReserveInit: 0,
    color: '#F59E0B',
    isMelee: true,
    backstabHeadshot: true,
    moveSpeedBonus: 1.12,
  },
  famas: {
    id: 'famas',
    name: 'FAMAS-X Siêu Thanh',
    category: 'AR',
    damage: 30,
    headshotMult: 2.35,
    fireRate: 9.2,
    magSize: 30,
    reloadTime: 1.6,
    range: 155,
    spread: 0.02,
    adsSpread: 0.005,
    pellets: 1,
    auto: true,
    recoil: 0.012,
    adsFov: 44,
    ammoReserveInit: 90,
    color: '#0EA5E9',
  },
  woodpecker: {
    id: 'woodpecker',
    name: 'M21 Gõ Kiến',
    category: 'AR',
    damage: 64,
    headshotMult: 2.75,
    fireRate: 3.3,
    magSize: 16,
    reloadTime: 1.85,
    range: 185,
    spread: 0.018,
    adsSpread: 0.003,
    pellets: 1,
    auto: false,
    recoil: 0.028,
    adsFov: 36,
    ammoReserveInit: 64,
    color: '#F59E0B',
  },
  thompson: {
    id: 'thompson',
    name: 'Thompson Cổ Điển',
    category: 'SMG',
    damage: 23,
    headshotMult: 2.05,
    fireRate: 11.8,
    magSize: 42,
    reloadTime: 1.65,
    range: 88,
    spread: 0.032,
    adsSpread: 0.013,
    pellets: 1,
    auto: true,
    recoil: 0.011,
    adsFov: 50,
    ammoReserveInit: 126,
    color: '#D97706',
  },
  svd: {
    id: 'svd',
    name: 'SVD Rồng Đỏ',
    category: 'SR',
    damage: 98,
    headshotMult: 2.65,
    fireRate: 1.9,
    magSize: 10,
    reloadTime: 2.1,
    range: 225,
    spread: 0.038,
    adsSpread: 0.0015,
    pellets: 1,
    auto: false,
    recoil: 0.046,
    adsFov: 24,
    ammoReserveInit: 30,
    color: '#EF4444',
  },
  pan: {
    id: 'pan',
    name: 'Chảo Chống Đạn',
    category: 'MELEE',
    damage: 135,
    headshotMult: 2.5,
    fireRate: 1.85,
    magSize: 0,
    reloadTime: 0,
    range: 4.3,
    spread: 0,
    adsSpread: 0,
    pellets: 1,
    auto: false,
    recoil: 0,
    adsFov: 60,
    ammoReserveInit: 0,
    color: '#94A3B8',
    isMelee: true,
    backstabHeadshot: true,
    moveSpeedBonus: 1.1,
  },
};

export const MAX_WEAPON_LEVEL = 7;

export function getWeaponLevelDamageMult(level: number): number {
  const lv = Math.max(1, Math.min(MAX_WEAPON_LEVEL, level));
  return 1 + (lv - 1) * 0.05; // Lv.7 = +30% damage
}

export function getWeaponLevelReloadMult(level: number): number {
  const lv = Math.max(1, Math.min(MAX_WEAPON_LEVEL, level));
  return Math.max(0.72, 1 - (lv - 1) * 0.04); // Lv.7 = 24% faster reload
}

export function getWeaponUpgradeCost(currentLevel: number): number {
  return 180 * Math.max(1, currentLevel);
}

export const VIP_2016_GOLD = 100000;
export const LINKED_VIP_GOOGLE_EMAIL = 'caotuemicrobittue@gmail.com';
export const LINKED_VIP_DISPLAY_NAME = 'caotuedz';
export const LINKED_VIP_TAG = '2016';

export function isLinkedVipGoogleEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === LINKED_VIP_GOOGLE_EMAIL;
}

export function isVip2016Tag(tag: string): boolean {
  return tag.replace(/^#/, '').trim() === LINKED_VIP_TAG;
}

export function isMaxAllWeaponsAccount(displayName: string, tag: string): boolean {
  return displayName.trim().toLowerCase() === LINKED_VIP_DISPLAY_NAME && isVip2016Tag(tag);
}

export function createDefaultWeaponLevels(defaultLevel = 1): Record<string, number> {
  const lv = Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.round(defaultLevel)));
  const map: Record<string, number> = {};
  (Object.keys(WEAPONS) as WeaponId[]).forEach((id) => {
    map[id] = lv;
  });
  return map;
}

export function resolveAccountWeaponLevels(
  displayName: string,
  tag: string,
  existing?: Record<string, number>
): Record<string, number> {
  const maxAll = isMaxAllWeaponsAccount(displayName, tag);
  const map = createDefaultWeaponLevels(maxAll ? MAX_WEAPON_LEVEL : 1);
  if (!maxAll && existing) {
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      if (typeof existing[id] === 'number' && Number.isFinite(existing[id])) {
        map[id] = Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.round(existing[id])));
      }
    }
  }
  return map;
}

export const ALL_CHARACTER_SKIN_IDS: CharacterSkinId[] = CHARACTER_SKINS.map((s) => s.id);
export const ALL_WEAPON_SKIN_IDS: WeaponSkinId[] = WEAPON_SKINS.map((s) => s.id);

export function resolveAccountOwnedCharSkins(
  tag: string,
  existing?: CharacterSkinId[]
): CharacterSkinId[] {
  if (isVip2016Tag(tag)) {
    return [...ALL_CHARACTER_SKIN_IDS];
  }
  const valid = new Set<CharacterSkinId>(ALL_CHARACTER_SKIN_IDS);
  const out = new Set<CharacterSkinId>(['default']);
  if (Array.isArray(existing)) {
    for (const id of existing) {
      if (valid.has(id)) out.add(id);
    }
  }
  return Array.from(out);
}

export function resolveAccountOwnedWeaponSkins(
  tag: string,
  existing?: WeaponSkinId[]
): WeaponSkinId[] {
  if (isVip2016Tag(tag)) {
    return [...ALL_WEAPON_SKIN_IDS];
  }
  const valid = new Set<WeaponSkinId>(ALL_WEAPON_SKIN_IDS);
  const out = new Set<WeaponSkinId>(DEFAULT_FREE_WEAPON_SKINS);
  if (Array.isArray(existing)) {
    for (const id of existing) {
      if (valid.has(id)) out.add(id);
    }
  }
  return Array.from(out);
}

export const LV7_SPECIAL_INSPECT_TITLES: Record<WeaponId, string> = {
  karambit: 'Vũ Điệu Huyết Long (Tung Kép & Xoay Vô Cực)',
  katana: 'Thuật Rút Kiếm Ánh Sáng (Iaido)',
  machete: 'Quay Đao Hắc Long 720°',
  pan: 'Xoay Chảo Đỡ Đạn & Đập Vang',
  scar: 'Tháo Băng & Soi Khóa Nòng Titan',
  ak47: 'Nghiêng Thân & Lên Quy-Lát Rồng',
  groza: 'Kiểm Tra Băng Sau Bullpup',
  m4a1: 'Vỗ Băng Đạn & Kéo Khóa Chiến Thuật',
  famas: 'Đảo Băng Siêu Thanh Bullpup',
  woodpecker: 'Soi Kính Ngắm & Bật Khóa Xạ Thủ',
  mp40: 'Xoay Cò & Đập Khóa Mãng Xà',
  vector: 'Xoay Vòng Kép Super-V',
  ump: 'HK Slap — Vỗ Khóa Nòng Lôi Phong',
  p90: 'Tháo Băng Đạn Trên Nóc P90',
  thompson: 'Vỗ Trống Đạn Cổ Điển',
  m1887: 'Xoay Đòn Bẩy Terminator 360°',
  m1014: 'Nạp Đạn Nhanh & Nâng Nòng Thợ Săn',
  spas12: 'Gập Báng & Lên Đạn Hỏa Long',
  awm: 'Lên Quy-Lát & Soi Tâm Bắn Tỉa',
  barrett: 'Kiểm Tra Nòng Phá Giáp .50 Cal',
  svd: 'Kéo Khóa & Ngắm Nhanh Rồng Đỏ',
  minigun: 'Quay 6 Nòng Siêu Thanh & Vỗ Trống',
  desert_eagle: 'Tung Súng 720° & Kéo Nòng Vàng',
};

export function getWeaponInspectLabel(weaponId: WeaponId, level: number): string {
  const spec = WEAPONS[weaponId];
  if (level >= MAX_WEAPON_LEVEL) {
    return `${spec.name} · ${LV7_SPECIAL_INSPECT_TITLES[weaponId]}`;
  }
  return spec.name;
}

export type LootType = 'weapon' | 'medkit' | 'gloo' | 'vest' | 'helmet' | 'ammo' | 'grenade';

export interface WeaponSlotState {
  id: WeaponId;
  ammoInMag: number;
  ammoReserve: number;
}

export interface KillFeedItem {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  isPlayerInvolved: boolean;
  timestamp: number;
}

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  amount: number;
  headshot: boolean;
  armorHit: boolean;
  createdAt: number;
}

export interface MinimapBlip {
  x: number;
  z: number;
  type: 'enemy-firing' | 'teammate' | 'airdrop' | 'loot';
}

export interface TeammateStatus {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  alive: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mapId: MapId;
  cameraMode: CameraMode;
  teamMode: TeamMode;
  queueType: QueueType;
  isOnlineMatch: boolean;
  isDuelMatch: boolean;
  isCustomRoomMatch?: boolean;
  teamASize?: number;
  teamBSize?: number;
  onlineHumanCount: number;
  aiBotCount: number;
  hp: number;
  maxHp: number;
  ep: number;
  maxEp: number;
  vestLevel: number; // 0-3
  vestDurability: number;
  helmetLevel: number; // 0-3
  helmetDurability: number;
  medkits: number;
  glooWalls: number;
  grenades: number;
  infiniteGrenades: boolean;
  activeGlooCount: number;
  aliveCount: number;
  allyAliveCount: number;
  enemyAliveCount: number;
  totalCount: number;
  kills: number;
  damageDealt: number;
  headshots: number;
  survivalSeconds: number;
  activeSlot: 0 | 1 | 2 | 3;
  slots: [WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState | null];
  weaponLevels: Record<string, number>;
  isReloading: boolean;
  reloadProgress: number;
  isHealing: boolean;
  healProgress: number;
  isAds: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  isSliding: boolean;
  isInspecting: boolean;
  isSpecialInspect: boolean;
  inspectWeaponName: string | null;
  isOutsideZone: boolean;
  zonePhase: number;
  zoneTimer: number;
  zoneShrinking: boolean;
  zoneCenter: { x: number; z: number };
  zoneRadius: number;
  nextZoneCenter: { x: number; z: number };
  nextZoneRadius: number;
  playerPos: { x: number; z: number; yaw: number };
  planePos: { x: number; z: number; progress: number } | null;
  altitude: number;
  nearbyLootLabel: string | null;
  hitMarker: 'none' | 'body' | 'head';
  crosshairSpread: number;
  pointerLocked: boolean;
  placement: number;
  eliminatedBy: string | null;
  killFeed: KillFeedItem[];
  minimapBlips: MinimapBlip[];
  teammates: TeammateStatus[];
  announcement: string | null;
  headshotBanner: { label: string; count: number; seq: number } | null;
  comboCount: number;
  comboLabel: string | null;
  rankPoints: number;
  rankDelta: number;
  matchCash: number;
}

export interface UserAccount {
  uid: string;
  email?: string;
  displayName: string;
  tag: string;
  avatarColor: string;
  selectedChar: CharacterId;
  charSkinId: CharacterSkinId;
  ownedCharSkins: CharacterSkinId[];
  weaponSkinId: WeaponSkinId;
  ownedWeaponSkins: WeaponSkinId[];
  gold: number;
  rankPoints: number;
  kills: number;
  wins: number;
  matchesPlayed: number;
  weaponLevels: Record<string, number>;
}

export interface PublicPlayer {
  uid: string;
  displayName: string;
  searchName: string;
  tag: string;
  avatarColor: string;
  selectedChar: CharacterId;
  rankPoints: number;
  kills: number;
  wins: number;
}

export interface FriendshipDoc {
  id: string;
  users: string[];
  requesterId: string;
  recipientId: string;
  requesterName: string;
  recipientName: string;
  status: 'pending' | 'accepted';
}

export interface DirectMessageDoc {
  id: string;
  participants: string[];
  roomKey: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  text: string;
  createdAtMs: number;
}

export interface PartyMemberInfo {
  uid: string;
  displayName: string;
  tag: string;
  avatarColor: string;
  selectedChar: CharacterId;
  charSkinId: CharacterSkinId;
  weaponSkinId: WeaponSkinId;
  rankPoints: number;
  ready: boolean;
  teamSide: 0 | 1;
}

export interface PartyRoomState {
  code: string;
  leaderUid: string;
  teamMode: TeamMode;
  queueType: QueueType;
  mapId: MapId;
  teamASize: number;
  teamBSize: number;
  allowAi: boolean;
  startStyle: MatchStartStyle;
  startingArmor: 0 | 1 | 2 | 3;
  members: PartyMemberInfo[];
  messages: { id: string; senderName: string; text: string; ts: number }[];
}

export interface RemoteHumanSeed {
  uid: string;
  displayName: string;
  teamId: number;
  selectedChar: CharacterId;
  charSkinId: CharacterSkinId;
  weaponSkinId: WeaponSkinId;
  spawnIndex: number;
}

export interface RemotePlayerSync {
  uid: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  weaponId: WeaponId;
  weaponSkinId: WeaponSkinId;
  isCrouching: boolean;
  isSprinting: boolean;
  isSliding: boolean;
}

export type MobileHudPresetId = 'ff_2finger' | 'ff_3finger' | 'ff_4finger';

export type MobileHudElementId =
  | 'joystick'
  | 'fire'
  | 'leftFire'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'gloo'
  | 'medkit'
  | 'grenade'
  | 'shop'
  | 'camera'
  | 'inspect'
  | 'pickup'
  | 'weapons';

export interface MobileHudItemConfig {
  x: number; // viewport % (0..100)
  y: number; // viewport % (0..100)
  scale: number; // 0.6..1.75
  opacity: number; // 0.3..1.0
}

export interface GameSettings {
  autoAim: boolean;
  autoAimStrength: number; // 0.3..1.0
  autoFireOnTarget: boolean;
  mobilePreset: MobileHudPresetId;
  showLeftFire: boolean;
  mobileSensitivity: number; // 0.5..2.5
  adsSensitivity: number; // 0.4..2.0
  hudLayout: Record<MobileHudElementId, MobileHudItemConfig>;
}

export const MOBILE_HUD_ELEMENT_LABELS: Record<MobileHudElementId, string> = {
  joystick: 'Cần Di Chuyển',
  fire: 'Nút Bắn Chính',
  leftFire: 'Nút Bắn Trái',
  ads: 'Mở Ngắm (Scope)',
  jump: 'Nút Nhảy',
  crouch: 'Nút Ngồi',
  reload: 'Nạp Đạn',
  gloo: 'Bom Keo',
  medkit: 'Túi Máu',
  grenade: 'Lựu Đạn',
  shop: 'Cửa Hàng ($)',
  camera: 'Đổi Góc Nhìn',
  inspect: 'Soi Vũ Khí',
  pickup: 'Nhặt Đồ',
  weapons: 'Thanh Đổi Súng',
};

export function getMobileHudPreset(preset: MobileHudPresetId): Record<MobileHudElementId, MobileHudItemConfig> {
  if (preset === 'ff_3finger') {
    return {
      joystick: { x: 14, y: 74, scale: 1.0, opacity: 0.88 },
      leftFire: { x: 14, y: 27, scale: 1.15, opacity: 0.92 },
      medkit: { x: 7, y: 49, scale: 0.95, opacity: 0.9 },
      grenade: { x: 16, y: 49, scale: 0.95, opacity: 0.9 },
      gloo: { x: 74, y: 63, scale: 1.05, opacity: 0.94 },
      fire: { x: 87, y: 73, scale: 1.2, opacity: 0.92 },
      ads: { x: 90, y: 46, scale: 1.0, opacity: 0.92 },
      jump: { x: 77, y: 48, scale: 1.0, opacity: 0.92 },
      crouch: { x: 74, y: 79, scale: 0.95, opacity: 0.9 },
      reload: { x: 82, y: 31, scale: 0.9, opacity: 0.88 },
      shop: { x: 68, y: 31, scale: 0.9, opacity: 0.9 },
      camera: { x: 92, y: 27, scale: 0.85, opacity: 0.86 },
      inspect: { x: 60, y: 20, scale: 0.85, opacity: 0.85 },
      pickup: { x: 50, y: 62, scale: 1.0, opacity: 0.95 },
      weapons: { x: 50, y: 90, scale: 1.0, opacity: 0.94 },
    };
  }
  if (preset === 'ff_4finger') {
    return {
      joystick: { x: 14, y: 75, scale: 1.0, opacity: 0.88 },
      leftFire: { x: 16, y: 24, scale: 1.22, opacity: 0.94 },
      medkit: { x: 8, y: 50, scale: 0.95, opacity: 0.9 },
      grenade: { x: 17, y: 50, scale: 0.95, opacity: 0.9 },
      gloo: { x: 75, y: 60, scale: 1.08, opacity: 0.94 },
      fire: { x: 88, y: 74, scale: 1.12, opacity: 0.88 },
      ads: { x: 85, y: 24, scale: 1.1, opacity: 0.94 },
      jump: { x: 73, y: 24, scale: 1.05, opacity: 0.92 },
      crouch: { x: 91, y: 44, scale: 1.0, opacity: 0.92 },
      reload: { x: 76, y: 41, scale: 0.92, opacity: 0.9 },
      shop: { x: 64, y: 24, scale: 0.88, opacity: 0.9 },
      camera: { x: 93, y: 24, scale: 0.85, opacity: 0.86 },
      inspect: { x: 63, y: 41, scale: 0.85, opacity: 0.85 },
      pickup: { x: 50, y: 62, scale: 1.0, opacity: 0.95 },
      weapons: { x: 50, y: 90, scale: 1.0, opacity: 0.94 },
    };
  }
  // ff_2finger (Default Free Fire 2-thumb ergonomic preset)
  return {
    joystick: { x: 13, y: 74, scale: 1.0, opacity: 0.88 },
    leftFire: { x: 13, y: 36, scale: 0.95, opacity: 0.88 },
    medkit: { x: 7, y: 51, scale: 0.95, opacity: 0.9 },
    gloo: { x: 16, y: 51, scale: 1.02, opacity: 0.94 },
    grenade: { x: 25, y: 51, scale: 0.95, opacity: 0.9 },
    fire: { x: 86, y: 72, scale: 1.25, opacity: 0.94 },
    ads: { x: 91, y: 46, scale: 1.0, opacity: 0.92 },
    jump: { x: 77, y: 54, scale: 1.0, opacity: 0.92 },
    crouch: { x: 73, y: 78, scale: 0.96, opacity: 0.92 },
    reload: { x: 79, y: 36, scale: 0.92, opacity: 0.88 },
    shop: { x: 67, y: 36, scale: 0.9, opacity: 0.9 },
    camera: { x: 91, y: 28, scale: 0.85, opacity: 0.86 },
    inspect: { x: 80, y: 22, scale: 0.85, opacity: 0.85 },
    pickup: { x: 50, y: 62, scale: 1.0, opacity: 0.95 },
    weapons: { x: 50, y: 90, scale: 1.0, opacity: 0.94 },
  };
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  autoAim: true,
  autoAimStrength: 0.78,
  autoFireOnTarget: false,
  mobilePreset: 'ff_2finger',
  showLeftFire: true,
  mobileSensitivity: 1.15,
  adsSensitivity: 0.78,
  hudLayout: getMobileHudPreset('ff_2finger'),
};

const SETTINGS_STORAGE_KEY = 'firezone_settings_v1';

export function loadGameSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_GAME_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const preset: MobileHudPresetId =
      parsed.mobilePreset === 'ff_3finger' || parsed.mobilePreset === 'ff_4finger'
        ? parsed.mobilePreset
        : 'ff_2finger';
    const baseLayout = getMobileHudPreset(preset);
    const mergedLayout = { ...baseLayout };
    if (parsed.hudLayout && typeof parsed.hudLayout === 'object') {
      for (const key of Object.keys(baseLayout) as MobileHudElementId[]) {
        const item = parsed.hudLayout[key];
        if (item && typeof item.x === 'number' && typeof item.y === 'number') {
          mergedLayout[key] = {
            x: Math.min(95, Math.max(5, item.x)),
            y: Math.min(95, Math.max(8, item.y)),
            scale: Math.min(1.75, Math.max(0.6, Number(item.scale) || 1)),
            opacity: Math.min(1, Math.max(0.3, Number(item.opacity) || 0.9)),
          };
        }
      }
    }
    return {
      autoAim: typeof parsed.autoAim === 'boolean' ? parsed.autoAim : DEFAULT_GAME_SETTINGS.autoAim,
      autoAimStrength:
        typeof parsed.autoAimStrength === 'number'
          ? Math.min(1, Math.max(0.3, parsed.autoAimStrength))
          : DEFAULT_GAME_SETTINGS.autoAimStrength,
      autoFireOnTarget:
        typeof parsed.autoFireOnTarget === 'boolean'
          ? parsed.autoFireOnTarget
          : DEFAULT_GAME_SETTINGS.autoFireOnTarget,
      mobilePreset: preset,
      showLeftFire:
        typeof parsed.showLeftFire === 'boolean'
          ? parsed.showLeftFire
          : DEFAULT_GAME_SETTINGS.showLeftFire,
      mobileSensitivity:
        typeof parsed.mobileSensitivity === 'number'
          ? Math.min(2.5, Math.max(0.5, parsed.mobileSensitivity))
          : DEFAULT_GAME_SETTINGS.mobileSensitivity,
      adsSensitivity:
        typeof parsed.adsSensitivity === 'number'
          ? Math.min(2.0, Math.max(0.4, parsed.adsSensitivity))
          : DEFAULT_GAME_SETTINGS.adsSensitivity,
      hudLayout: mergedLayout,
    };
  } catch {
    return DEFAULT_GAME_SETTINGS;
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}
