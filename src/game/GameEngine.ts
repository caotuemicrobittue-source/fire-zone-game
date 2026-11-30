import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  animateWeaponSkinGroup,
  CharacterRig,
  createAirdropCrateModel,
  createCharacterModel,
  createFirstPersonHands,
  createGlooWallModel,
  createGrenadeModel,
  createPlaneModel,
  createPlayerNameplateSprite,
  createWeaponModel,
  FirstPersonRig,
} from './models';
import { createContactShadowTexture, createGlooTexture } from './textures';
import {
  CameraMode,
  CHARACTER_PRESETS,
  CHARACTER_SKINS,
  CharacterId,
  CharacterSkinId,
  computeRankDelta,
  createDefaultWeaponLevels,
  CustomMatchConfig,
  FloatingDamage,
  GamePhase,
  GameSettings,
  getPresetTeamSizes,
  getTeamModeLabel,
  getWeaponInspectLabel,
  getWeaponLevelDamageMult,
  getWeaponLevelReloadMult,
  HudSnapshot,
  isTwoTeamGameMode,
  KillFeedItem,
  loadGameSettings,
  loadRankPoints,
  LootType,
  MAP_PRESETS,
  MapId,
  MATCH_SHOP_ITEMS,
  MatchStartStyle,
  MAX_WEAPON_LEVEL,
  MinimapBlip,
  QueueType,
  RemoteHumanSeed,
  RemotePlayerSync,
  saveRankPoints,
  TeammateStatus,
  TeamMode,
  WEAPONS,
  WeaponId,
  WeaponSkinId,
  WeaponSlotState,
} from './types';
import { buildWorld, groundHeightAt, ISLAND_RADIUS, WorldData } from './world';

export interface OnlineMatchStartConfig {
  roomId: string;
  teamMode: TeamMode;
  queueType: QueueType;
  mapId: MapId;
  isDuel: boolean;
  isCustomRoom?: boolean;
  teamASize?: number;
  teamBSize?: number;
  allyAiCount?: number;
  enemyAiCount?: number;
  allowAi?: boolean;
  startStyle?: MatchStartStyle;
  startingArmor?: 0 | 1 | 2 | 3;
  localUid: string;
  localTeamId: number;
  aiBotCount: number;
  humans: RemoteHumanSeed[];
}

export interface OnlineMatchCallbacks {
  onState: (state: RemotePlayerSync) => void;
  onFire: (evt: {
    weaponId: WeaponId;
    from: [number, number, number];
    to: [number, number, number];
    targetUid: string | null;
    damage: number;
    headshot: boolean;
    weaponName: string;
  }) => void;
  onGloo: (evt: { x: number; y: number; z: number; yaw: number }) => void;
  onGrenade: (evt: { pos: [number, number, number]; vel: [number, number, number] }) => void;
}

interface RemotePlayerActor {
  uid: string;
  displayName: string;
  teamId: number; // 0 = ally, non-zero = enemy
  rig: CharacterRig;
  weaponMesh: THREE.Group;
  equippedWeaponId: WeaponId;
  nameplate: THREE.Sprite;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  walkCycle: number;
}

interface LootDrop {
  id: number;
  type: LootType;
  weaponId?: WeaponId;
  level?: number;
  amount?: number;
  label: string;
  position: THREE.Vector3;
  mesh: THREE.Group;
  collected: boolean;
}

interface BotActor {
  id: string;
  name: string;
  teamId: number;
  rig: CharacterRig;
  hp: number;
  maxHp: number;
  vestLevel: number;
  vestDurability: number;
  helmetLevel: number;
  helmetDurability: number;
  weaponId: WeaponId;
  alive: boolean;
  parachuting: boolean;
  position: THREE.Vector3;
  velocityY: number;
  yaw: number;
  fireCooldown: number;
  lastFiredAt: number;
  moveTarget: THREE.Vector3;
  repathTimer: number;
  strafeDir: number;
  walkCycle: number;
  glooCooldown: number;
  spottedPlayer: boolean;
  playerMemoryTimer: number;
  reactionTimer: number;
  hadLosLastFrame: boolean;
  equippedVisualId: WeaponId;
  weaponMesh: THREE.Group;
  meleeSwingTimer: number;
  medkits: number;
  isHealing: boolean;
  healTimer: number;
  placedGlooIds: { id: number; timer: number }[];
}

const BOT_VISION_RANGE = 36;
const BOT_CLOSE_AWARENESS_RANGE = 5.5;
const BOT_GUNSHOT_HEAR_RANGE = 26;
const BOT_VISION_COS_HALF_FOV = 0.54; // ~114° forward vision cone
const BOT_MEMORY_SECONDS = 3.2;
const BOT_TURN_SPEED = 4.6; // rad/s smooth turning instead of instant aimbot snap

interface BulletTracer {
  line: THREE.Line;
  life: number;
}

interface HeadshotBurst {
  group: THREE.Group;
  ring: THREE.Mesh;
  sparks: { mesh: THREE.Mesh; vel: THREE.Vector3 }[];
  life: number;
  maxLife: number;
}

const TEAMMATE_NAMES = [
  'TuấnKiệt', 'MinhThư', 'BảoLong', 'GiaHuy', 'KhánhVy',
  'HoàngNam', 'NgọcÁnh', 'ĐứcAnh', 'ThảoMy',
];

const SQUAD_WING_OFFSETS: [number, number][] = [
  [-2.0, -1.4],
  [2.0, -1.4],
  [0, -2.4],
  [-3.8, -2.5],
  [3.8, -2.5],
  [-1.9, -3.7],
  [1.9, -3.7],
  [-4.9, -4.1],
  [4.9, -4.1],
];

interface ZonePhaseConfig {
  waitSeconds: number;
  shrinkSeconds: number;
  targetRadius: number;
  damagePerSec: number;
}

const ZONE_PHASES: ZonePhaseConfig[] = [
  { waitSeconds: 18, shrinkSeconds: 22, targetRadius: 96, damagePerSec: 3 },
  { waitSeconds: 14, shrinkSeconds: 20, targetRadius: 58, damagePerSec: 6 },
  { waitSeconds: 12, shrinkSeconds: 18, targetRadius: 28, damagePerSec: 11 },
  { waitSeconds: 10, shrinkSeconds: 16, targetRadius: 10, damagePerSec: 18 },
];

const BOT_NAMES = [
  'SátThủ99', 'BácGấuFF', 'LãoHạcSniper', 'MèoBéo_VN', 'HùngBáĐạo',
  'TrùmBomKeo', 'QuânKéoTâm', 'TíNịPro', 'RồngĐen_SG', 'VyXinhGái',
  'KẻHủyDiệt', 'CậuVàng_AWM', 'ThánhHeadshot', 'BóngMa_Đêm', 'PhongVũ_77',
  'SóiCôĐộc', 'ĐạtVilla_FF', 'LinhĐộtKích', 'TùngSàiGòn',
];

// Module-scope reusable math temporaries (Zero-GC render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _camOffset = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _ndc = new THREE.Vector2();

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;

  private world!: WorldData;
  private shadowTex!: THREE.Texture;
  private glooTex!: THREE.Texture;
  private maxAnisotropy = 1;

  // Callbacks to React UI
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onDamagePop: (pop: FloatingDamage) => void;
  private hudSyncAccum = 0;

  // Game phase, mode, map, rank & skins
  private phase: GamePhase = 'lobby';
  private mapId: MapId = 'bermuda';
  private cameraMode: CameraMode = 'fpp';
  private teamMode: TeamMode = '10v10';
  private customConfig: CustomMatchConfig = {
    teamASize: 2,
    teamBSize: 10,
    allowAi: true,
    startStyle: 'plane',
    startingArmor: 0,
  };
  private queueType: QueueType = 'classic';
  private selectedCharId: CharacterId = 'striker';
  private charSkinId: CharacterSkinId = 'default';
  private weaponSkinId: WeaponSkinId = 'standard';
  private weaponLevels: Record<string, number> = createDefaultWeaponLevels();
  private settings: GameSettings = loadGameSettings();
  private mobileMode = false;
  private rankPoints = loadRankPoints();
  private lastRankDelta = 0;
  private rankFinalized = false;
  private isOnlineMatch = false;
  private isDuelMatch = false;
  private isCustomRoomMatch = false;
  private activeTeamASize = 10;
  private activeTeamBSize = 10;
  private localUid = 'local';
  private onlineHumanCount = 1;
  private aiBotCount = 19;
  private onlineCallbacks: OnlineMatchCallbacks | null = null;
  private onlineStateAccum = 0;
  private remotePlayers = new Map<string, RemotePlayerActor>();
  private playerRig!: CharacterRig;
  private playerWeaponMesh: THREE.Group | null = null;
  private fpsRig!: FirstPersonRig;
  private fpsWeaponMesh: THREE.Group | null = null;
  private lobbyTeammateRigs: THREE.Group[] = [];
  private planeGroup!: THREE.Group;

  // Player state
  private playerPos = new THREE.Vector3(0, 1.5, 16);
  private playerVelY = 0;
  private playerGrounded = true;
  private playerYaw = Math.PI;
  private cameraPitch = 0.08;
  private hp = 200;
  private maxHp = 200;
  private ep = 50;
  private maxEp = 200;
  private vestLevel = 0;
  private vestDurability = 0;
  private helmetLevel = 0;
  private helmetDurability = 0;
  private medkits = 2;
  private glooWalls = 2;
  private grenades = 2;
  private infiniteGrenades = false;
  private matchCash = 1200;
  private kills = 0;
  private damageDealt = 0;
  private headshots = 0;
  private survivalSeconds = 0;
  private eliminatedBy: string | null = null;
  private placement = 20;

  // Weapons & actions
  private slots: [WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState | null] = [
    null,
    null,
    null,
    { id: 'karambit', ammoInMag: 0, ammoReserve: 0 },
  ];
  private activeSlot: 0 | 1 | 2 | 3 = 3;
  private lastPlayerGunshotAt = -100;
  private fireCooldown = 0;
  private meleeSwingTimer = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.5;
  private isHealing = false;
  private healTimer = 0;
  private isAds = false;
  private adsBlend = 0;
  private isCrouching = false;
  private isSprinting = false;
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideDir = new THREE.Vector3();
  private inspectTimer = 0;
  private inspectDuration = 2.65;
  private inspectIsSpecial = false;
  private karambitPulloutTimer = 0;
  private recoilOffset = 0;
  private walkCycle = 0;
  private hitMarker: 'none' | 'body' | 'head' = 'none';
  private hitMarkerTimer = 0;
  private comboCount = 0;
  private comboResetTimer = 0;
  private comboLabel: string | null = null;

  // Plane & parachute state
  private planeProgress = 0;
  private planeStart = new THREE.Vector3(-125, 56, -105);
  private planeEnd = new THREE.Vector3(125, 56, 105);
  private planePos = new THREE.Vector3();

  // Safe Zone ("Vòng Bo")
  private zonePhase = 0;
  private zoneTimer = 18;
  private zoneShrinking = false;
  private zoneCenter = new THREE.Vector2(0, 0);
  private zoneRadius = 148;
  private startZoneCenter = new THREE.Vector2(0, 0);
  private startZoneRadius = 148;
  private nextZoneCenter = new THREE.Vector2(8, -6);
  private nextZoneRadius = 96;
  private zoneMesh!: THREE.Mesh;
  private zoneTickAccum = 0;

  // Entities
  private bots: BotActor[] = [];
  private pendingEnemyReserves = 0;
  private enemyReserveSpawnIdx = 0;
  private maxActiveEnemies = 36;
  private lootDrops: LootDrop[] = [];
  private tracers: BulletTracer[] = [];
  private headshotBursts: HeadshotBurst[] = [];
  private activeGrenades: { mesh: THREE.Group; pos: THREE.Vector3; vel: THREE.Vector3; fuse: number }[] = [];
  private explosionBursts: { mesh: THREE.Mesh; life: number; maxLife: number }[] = [];
  private airdropCrates: { mesh: THREE.Group; pos: THREE.Vector3; opened: boolean }[] = [];
  private airdropTimer = 14;
  private killFeed: KillFeedItem[] = [];
  private nextIdCounter = 1;
  private announcement: string | null = null;
  private announcementTimer = 0;
  private headshotBanner: { label: string; count: number; seq: number } | null = null;
  private headshotBannerTimer = 0;
  private headshotSeq = 0;
  private muzzleLight!: THREE.PointLight;
  private muzzleLightTimer = 0;

  // Input state
  private keys: Record<string, boolean> = {};
  private isFiring = false;
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mobileMoveVec = { x: 0, y: 0 };
  private raycaster = new THREE.Raycaster();

  // Bound event listeners for cleanup
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: (e: MouseEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundPointerLockChange: () => void;
  private boundResize: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void,
    onDamagePop: (pop: FloatingDamage) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onDamagePop = onDamagePop;

    // 1. Software WebGL Guard
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    container.appendChild(this.renderer.domElement);

    // WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    // 3. Scene, Sky, Horizon Fog & Studio Environment Reflection
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87b8d4);
    this.scene.fog = new THREE.FogExp2(0x9bc4da, 0.0042);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(
      65,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.06,
      550
    );
    this.scene.add(this.camera);

    // 4. Warm Key Sun + Cool Hemisphere Fill + Rim Light
    const hemi = new THREE.HemisphereLight(0xcbe8ff, 0x4b5d3b, 0.72);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sun.position.set(65, 95, 45);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 260;
    const d = 120;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rim.position.set(-55, 38, -60);
    this.scene.add(rim);

    this.muzzleLight = new THREE.PointLight(0xffb703, 0, 8, 2);
    this.scene.add(this.muzzleLight);

    // 5. Textures & World
    this.shadowTex = createContactShadowTexture();
    this.glooTex = createGlooTexture(this.maxAnisotropy);
    this.world = buildWorld(this.scene, this.maxAnisotropy, this.mapId);

    // 6. Safe Zone Translucent Wall Cylinder
    const zoneGeo = new THREE.CylinderGeometry(1, 1, 80, 64, 1, true);
    const zoneMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
    this.zoneMesh.position.y = 35;
    this.zoneMesh.visible = false;
    this.scene.add(this.zoneMesh);

    // 7. Transport Plane
    this.planeGroup = createPlaneModel();
    this.planeGroup.visible = false;
    this.scene.add(this.planeGroup);

    // 8. Build initial Lobby Player Rig
    this.rebuildPlayerRig();
    this.setupLobbyPose();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 9. Input Listeners
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundMouseMove = this.handleMouseMove.bind(this);
    this.boundMouseDown = this.handleMouseDown.bind(this);
    this.boundMouseUp = this.handleMouseUp.bind(this);
    this.boundWheel = this.handleWheel.bind(this);
    this.boundContextMenu = (e: MouseEvent) => e.preventDefault();
    this.boundPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      this.emitHud();
    };
    this.boundResize = this.handleResize.bind(this);

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.addEventListener('wheel', this.boundWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.boundContextMenu);
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    window.addEventListener('resize', this.boundResize);

    // Start loop
    this.clock.start();
    this.tick();
    this.emitHud();
  }

  public setCharacter(charId: CharacterId) {
    this.selectedCharId = charId;
    if (this.phase === 'lobby') {
      this.rebuildPlayerRig();
      this.setupLobbyPose();
    }
  }

  public setMatchConfig(config: {
    mapId?: MapId;
    teamMode?: TeamMode;
    customConfig?: CustomMatchConfig;
    queueType?: QueueType;
    charSkinId?: CharacterSkinId;
    weaponSkinId?: WeaponSkinId;
    cameraMode?: CameraMode;
    weaponLevels?: Record<string, number>;
    rankPoints?: number;
    infiniteGrenades?: boolean;
  }) {
    let visualChanged = false;
    if (config.cameraMode) {
      this.cameraMode = config.cameraMode;
    }
    if (config.mapId && config.mapId !== this.mapId) {
      this.rebuildWorld(config.mapId);
      visualChanged = true;
    }
    if (config.teamMode && config.teamMode !== this.teamMode) {
      this.teamMode = config.teamMode;
      visualChanged = true;
    }
    if (config.customConfig) {
      this.customConfig = { ...config.customConfig };
      if (this.teamMode === 'custom') {
        visualChanged = true;
      }
    }
    if (config.queueType) this.queueType = config.queueType;
    if (config.charSkinId && config.charSkinId !== this.charSkinId) {
      this.charSkinId = config.charSkinId;
      visualChanged = true;
    }
    if (config.weaponSkinId && config.weaponSkinId !== this.weaponSkinId) {
      this.weaponSkinId = config.weaponSkinId;
      visualChanged = true;
    }
    if (config.weaponLevels) {
      this.weaponLevels = { ...this.weaponLevels, ...config.weaponLevels };
      visualChanged = true;
    }
    if (typeof config.rankPoints === 'number' && Number.isFinite(config.rankPoints)) {
      this.rankPoints = Math.max(0, Math.round(config.rankPoints));
    }
    if (typeof config.infiniteGrenades === 'boolean') {
      this.infiniteGrenades = config.infiniteGrenades;
    }
    if (visualChanged && this.phase === 'lobby') {
      this.rebuildPlayerRig();
      this.setupLobbyPose();
    } else if (visualChanged) {
      this.equipWeaponVisual(this.getActiveWeaponId() || 'karambit');
    }
    this.emitHud();
  }

  private isTwoTeamMode(): boolean {
    return this.isCustomRoomMatch || isTwoTeamGameMode(this.teamMode);
  }

  public setSettings(next: GameSettings) {
    this.settings = next;
  }

  public setMobileMode(enabled: boolean) {
    this.mobileMode = enabled;
  }

  private rebuildWorld(mapId: MapId) {
    this.mapId = mapId;
    if (this.world?.worldGroup) {
      this.scene.remove(this.world.worldGroup);
      this.world.worldGroup.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
    }
    this.world = buildWorld(this.scene, this.maxAnisotropy, mapId);
    const preset = MAP_PRESETS.find((m) => m.id === mapId) || MAP_PRESETS[0];
    this.scene.background = new THREE.Color(preset.skyHex);
    const fogHex = mapId === 'kalahari' ? 0xe8c594 : mapId === 'alpine' ? 0xd5e9fa : 0x9bc4da;
    this.scene.fog = new THREE.FogExp2(fogHex, mapId === 'kalahari' ? 0.0046 : 0.004);
  }

  public toggleCameraMode() {
    this.cameraMode = this.cameraMode === 'fpp' ? 'tps' : 'fpp';
    this.setAnnouncement(
      this.cameraMode === 'fpp' ? 'GÓC NHÌN THỨ NHẤT (FPS)' : 'GÓC NHÌN THỨ BA (TPS)'
    );
    this.emitHud();
  }

  private clearLobbyTeammates() {
    for (const r of this.lobbyTeammateRigs) {
      this.scene.remove(r);
    }
    this.lobbyTeammateRigs = [];
  }

  private rebuildPlayerRig() {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    if (this.fpsRig) {
      this.camera.remove(this.fpsRig.root);
    }
    const preset = CHARACTER_PRESETS.find((c) => c.id === this.selectedCharId) || CHARACTER_PRESETS[0];
    const skin = CHARACTER_SKINS.find((s) => s.id === this.charSkinId);
    const suitColor = skin?.suitColor ?? preset.suitColor;
    const accentColor = skin?.accentColor ?? preset.accentColor;
    const skinTone = skin?.skinTone ?? preset.skinTone;
    const gender = skin?.gender ?? 'unisex';
    const hairColor = skin?.hairColor ?? 0x111827;
    this.playerRig = createCharacterModel(suitColor, accentColor, skinTone, this.shadowTex, 'player', false, gender, hairColor);
    this.scene.add(this.playerRig.root);

    this.fpsRig = createFirstPersonHands(suitColor, accentColor, skinTone);
    this.fpsRig.root.visible = false;
    this.camera.add(this.fpsRig.root);

    this.equipWeaponVisual(this.getActiveWeaponId() || 'karambit');
  }

  private equipWeaponVisual(weaponId: WeaponId) {
    if (!this.playerRig) return;
    const lv = this.weaponLevels[weaponId] ?? 1;
    if (this.playerWeaponMesh) {
      this.playerRig.weaponMount.remove(this.playerWeaponMesh);
    }
    this.playerWeaponMesh = createWeaponModel(weaponId, this.weaponSkinId, lv);
    this.playerRig.weaponMount.add(this.playerWeaponMesh);

    if (this.fpsRig) {
      if (this.fpsWeaponMesh) {
        this.fpsRig.weaponHolder.remove(this.fpsWeaponMesh);
      }
      this.fpsWeaponMesh = createWeaponModel(weaponId, this.weaponSkinId, lv);
      this.fpsRig.weaponHolder.add(this.fpsWeaponMesh);
      const spec = WEAPONS[weaponId];
      this.fpsRig.leftArm.visible = !(spec.isMelee || spec.category === 'HG');
      this.fpsRig.muzzlePoint.position.set(
        0,
        0.03,
        weaponId === 'barrett'
          ? -1.12
          : weaponId === 'awm'
          ? -0.92
          : weaponId === 'svd'
          ? -0.84
          : weaponId === 'woodpecker'
          ? -0.74
          : spec.isMelee
          ? -0.35
          : -0.56
      );
    }
  }

  private setupLobbyPose() {
    this.phase = 'lobby';
    this.clearLobbyTeammates();
    const y = groundHeightAt(0, 14, this.mapId);
    this.playerPos.set(0, y, 14);
    this.playerRig.root.visible = true;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = 0;
    this.playerRig.parachuteGroup.visible = false;
    this.playerRig.vestMesh.visible = true;
    this.playerRig.helmetMesh.visible = false;
    if (this.fpsRig) this.fpsRig.root.visible = false;
    this.equipWeaponVisual('karambit');
    this.zoneMesh.visible = false;
    this.planeGroup.visible = false;

    if (this.teamMode !== 'solo') {
      const sizes = getPresetTeamSizes(this.teamMode, this.customConfig);
      const lobbyCount = Math.max(0, Math.min(9, sizes.teamASize - 1));
      const lobbyWeapons: WeaponId[] = ['scar', 'groza', 'mp40', 'ak47', 'vector', 'm1887', 'minigun', 'awm', 'm1014'];
      for (let idx = 0; idx < lobbyCount; idx++) {
        const [ox, oz] = SQUAD_WING_OFFSETS[idx];
        const lx = ox * 0.72;
        const lz = 14 + oz * 0.72;
        const wId = lobbyWeapons[idx % lobbyWeapons.length];
        const tmRig = createCharacterModel(0x0f172a, 0x38bdf8, 0xd9a077, this.shadowTex, `lobby_tm_${idx}`, true);
        const wMesh = createWeaponModel(wId);
        tmRig.weaponMount.add(wMesh);
        tmRig.vestMesh.visible = true;
        tmRig.helmetMesh.visible = true;
        tmRig.root.position.set(lx, groundHeightAt(lx, lz, this.mapId), lz);
        tmRig.root.rotation.y = Math.atan2(-lx, 18 - lz);
        this.scene.add(tmRig.root);
        this.lobbyTeammateRigs.push(tmRig.root);
      }
    }
  }

  public startMatch() {
    this.isOnlineMatch = false;
    this.isDuelMatch = false;
    this.isCustomRoomMatch = false;
    this.onlineCallbacks = null;
    this.onlineHumanCount = 1;
    const sizes = getPresetTeamSizes(this.teamMode, this.customConfig);
    this.activeTeamASize = sizes.teamASize;
    this.activeTeamBSize = sizes.teamBSize;
    const botCount =
      this.teamMode === 'solo'
        ? 19
        : this.teamMode === 'squad'
        ? 19
        : Math.max(1, sizes.teamASize - 1 + sizes.teamBSize);
    this.aiBotCount = botCount;
    this.startMatchInternal(botCount, null);
  }

  public startOnlineMatch(config: OnlineMatchStartConfig, callbacks: OnlineMatchCallbacks) {
    if (config.mapId !== this.mapId) {
      this.rebuildWorld(config.mapId);
    }
    this.teamMode = config.teamMode;
    this.queueType = config.queueType;
    this.isOnlineMatch = true;
    this.isDuelMatch = config.isDuel;
    this.isCustomRoomMatch = Boolean(config.isCustomRoom);
    const fallbackSizes = getPresetTeamSizes(config.teamMode, this.customConfig);
    this.activeTeamASize = config.teamASize ?? fallbackSizes.teamASize;
    this.activeTeamBSize = config.teamBSize ?? fallbackSizes.teamBSize;
    this.localUid = config.localUid;
    this.onlineCallbacks = callbacks;
    this.onlineHumanCount = config.humans.length;
    this.aiBotCount = config.aiBotCount;
    this.startMatchInternal(config.aiBotCount, config);
  }

  private startMatchInternal(botCount: number, onlineConfig: OnlineMatchStartConfig | null) {
    this.clearLobbyTeammates();
    this.clearMatchEntities();

    const isSwarmMode = this.teamMode === '1v500' || this.activeTeamBSize >= 100;
    const preset = CHARACTER_PRESETS.find((c) => c.id === this.selectedCharId) || CHARACTER_PRESETS[0];
    this.maxHp = 200 + preset.maxHpBonus;
    this.hp = this.maxHp;
    this.ep = isSwarmMode ? 100 : 40;
    const baseArmorLv = onlineConfig?.startingArmor ?? (onlineConfig?.isDuel ? 2 : 0);
    const armorLv = isSwarmMode ? (Math.max(baseArmorLv, 3) as 0 | 1 | 2 | 3) : baseArmorLv;
    this.vestLevel = armorLv;
    this.vestDurability = armorLv === 3 ? 200 : armorLv === 2 ? 140 : armorLv === 1 ? 80 : 0;
    this.helmetLevel = armorLv;
    this.helmetDurability = armorLv === 3 ? 160 : armorLv === 2 ? 110 : armorLv === 1 ? 65 : 0;
    this.medkits = isSwarmMode ? 5 : this.selectedCharId === 'medic' ? 4 : 2;
    this.glooWalls = isSwarmMode ? 5 : 2;
    this.grenades = this.infiniteGrenades ? 999 : isSwarmMode ? 8 : 2;
    this.matchCash = isSwarmMode ? 3500 : 1200;
    this.kills = 0;
    this.damageDealt = 0;
    this.headshots = 0;
    this.survivalSeconds = 0;
    this.eliminatedBy = null;
    this.placement = onlineConfig?.isDuel
      ? 2
      : this.isTwoTeamMode()
      ? 2
      : this.teamMode === 'squad'
      ? 5
      : 20;
    this.lastRankDelta = 0;
    this.rankFinalized = false;
    this.headshotBanner = null;
    this.headshotBannerTimer = 0;
    this.comboCount = 0;
    this.comboResetTimer = 0;
    this.comboLabel = null;
    this.airdropTimer = 14;

    // Start with ONLY Karambit in Melee slot 4 (or starter AR+SMG in 1v500 Swarm Survival)
    this.slots = isSwarmMode
      ? [
          { id: 'scar', ammoInMag: WEAPONS.scar.magSize, ammoReserve: 180 },
          { id: 'mp40', ammoInMag: WEAPONS.mp40.magSize, ammoReserve: 192 },
          null,
          { id: 'karambit', ammoInMag: 0, ammoReserve: 0 },
        ]
      : [
          null,
          null,
          null,
          { id: 'karambit', ammoInMag: 0, ammoReserve: 0 },
        ];
    this.activeSlot = isSwarmMode ? 0 : 3;
    this.lastPlayerGunshotAt = -100;
    this.meleeSwingTimer = 0;
    this.inspectTimer = 0;
    this.karambitPulloutTimer = 0;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.adsBlend = 0;
    this.isReloading = false;
    this.isHealing = false;
    this.isAds = false;
    this.isCrouching = false;

    this.rebuildPlayerRig();
    this.playerRig.vestMesh.visible = this.vestLevel > 0;
    this.playerRig.helmetMesh.visible = this.helmetLevel > 0;
    this.equipWeaponVisual(isSwarmMode ? 'scar' : 'karambit');

    const isArenaStart = Boolean(
      onlineConfig?.isDuel ||
        onlineConfig?.startStyle === 'arena' ||
        (!onlineConfig &&
          (isSwarmMode || (this.teamMode === 'custom' && this.customConfig.startStyle === 'arena')))
    );

    // Zone reset
    this.zonePhase = 0;
    this.zoneTimer = ZONE_PHASES[0].waitSeconds;
    this.zoneShrinking = false;
    this.zoneCenter.set(0, 0);
    this.zoneRadius = onlineConfig?.isDuel ? 82 : isSwarmMode ? 128 : isArenaStart ? 105 : 150;
    this.startZoneCenter.set(0, 0);
    this.startZoneRadius = this.zoneRadius;
    this.nextZoneCenter.set(THREE.MathUtils.randFloat(-26, 26), THREE.MathUtils.randFloat(-26, 26));
    this.nextZoneRadius = onlineConfig?.isDuel ? 34 : isSwarmMode ? 64 : isArenaStart ? 42 : ZONE_PHASES[0].targetRadius;
    this.zoneMesh.visible = true;
    this.updateZoneMesh();

    // Spawn remote human players if online
    if (onlineConfig) {
      for (const h of onlineConfig.humans) {
        if (h.uid === onlineConfig.localUid) continue;
        this.spawnRemoteHumanActor(h, h.teamId === onlineConfig.localTeamId);
      }
    }

    // Spawn island loot & AI bots (0 bots in 1v1 duels or no-AI custom rooms)
    this.spawnIslandLoot();
    const sizes = getPresetTeamSizes(this.teamMode, this.customConfig);
    const localAllyHumans = onlineConfig
      ? onlineConfig.humans.filter((h) => h.uid !== onlineConfig.localUid && h.teamId === onlineConfig.localTeamId).length
      : 0;
    const allyAiCount =
      onlineConfig?.allyAiCount !== undefined
        ? onlineConfig.allyAiCount
        : this.teamMode === 'solo'
        ? 0
        : this.teamMode === 'squad'
        ? Math.max(0, Math.min(botCount, 3 - localAllyHumans))
        : Math.max(0, Math.min(botCount, sizes.teamASize - 1 - localAllyHumans));
    const enemyAiCount =
      onlineConfig?.enemyAiCount !== undefined
        ? onlineConfig.enemyAiCount
        : Math.max(0, botCount - allyAiCount);

    if (botCount > 0) {
      this.spawnBots(botCount, allyAiCount, enemyAiCount, isArenaStart);
    }

    if (isArenaStart) {
      let sx = -24;
      let sz = 0;
      if (onlineConfig) {
        const localSeed = onlineConfig.humans.find((h) => h.uid === onlineConfig.localUid);
        const localTeam = onlineConfig.localTeamId;
        const sideSlot = onlineConfig.humans
          .filter((h) => h.teamId === localTeam)
          .findIndex((h) => h.uid === onlineConfig.localUid);
        const slot = Math.max(0, sideSlot);
        sx = onlineConfig.isDuel
          ? (localSeed?.spawnIndex ?? 0) === 0
            ? -24
            : 24
          : localTeam === 0
          ? -34 - (slot % 2) * 3.5
          : 34 + (slot % 2) * 3.5;
        sz = onlineConfig.isDuel
          ? (localSeed?.spawnIndex ?? 0) === 0
            ? -6
            : 6
          : (slot - 2) * 3.8;
      } else if (isSwarmMode) {
        sx = 0;
        sz = 0;
      } else {
        sx = -34;
        sz = 0;
      }
      const sy = groundHeightAt(sx, sz, this.mapId);
      this.playerPos.set(sx, sy, sz);
      this.playerVelY = 0;
      this.playerGrounded = true;
      this.playerYaw = isSwarmMode ? 0 : Math.atan2(-sx, -sz);
      this.cameraPitch = 0;
      this.planeGroup.visible = false;
      this.playerRig.parachuteGroup.visible = false;
      this.phase = 'combat';
      const title = onlineConfig?.isDuel
        ? 'SOLO 1V1 VỚI BẠN — CHIẾN ĐẤU NGAY!'
        : isSwarmMode
        ? `${getTeamModeLabel(this.teamMode, this.activeTeamASize, this.activeTeamBSize).toUpperCase()} — TIÊU DIỆT ${this.activeTeamBSize} KẺ ĐỊCH!`
        : `${getTeamModeLabel(this.teamMode, this.activeTeamASize, this.activeTeamBSize).toUpperCase()} — CHIẾN ĐẤU NGAY!`;
      this.setAnnouncement(title);
      this.requestPointerLock();
      this.emitHud();
      return;
    }

    // Start Plane Drop phase
    this.phase = 'plane';
    this.planeProgress = 0.08;
    const angle = Math.random() * Math.PI * 2;
    this.planeStart.set(Math.cos(angle) * -130, 56, Math.sin(angle) * -130);
    this.planeEnd.set(Math.cos(angle) * 130, 56, Math.sin(angle) * 130);
    this.planePos.lerpVectors(this.planeStart, this.planeEnd, this.planeProgress);
    this.planeGroup.position.copy(this.planePos);
    this.planeGroup.lookAt(this.planeEnd);
    this.planeGroup.visible = true;
    this.playerRig.root.visible = false;

    const modeTag = getTeamModeLabel(this.teamMode, this.activeTeamASize, this.activeTeamBSize).toUpperCase();
    const rankTag = this.queueType === 'ranked' ? ' · ĐẤU HẠNG' : '';
    const onlineTag = onlineConfig
      ? onlineConfig.aiBotCount === 0
        ? ` · ${onlineConfig.humans.length} NGƯỜI (KHÔNG AI)`
        : ` · ONLINE (${onlineConfig.humans.length} NGƯỜI + ${onlineConfig.aiBotCount} AI)`
      : '';
    this.setAnnouncement(`${modeTag}${rankTag}${onlineTag} — NHẤN SPACE ĐỂ NHẢY DÙ!`);
    this.emitHud();
  }

  public jumpFromPlane() {
    if (this.phase === 'plane') {
      this.phase = 'parachute';
      this.playerPos.copy(this.planePos);
      this.playerPos.y -= 3;
      this.playerVelY = -6.5;
      this.playerGrounded = false;
      this.playerRig.root.visible = true;
      this.playerRig.parachuteGroup.visible = true;

      // Teammates jump out and disperse toward independent landing sectors around the island
      let tmIdx = 0;
      const totalTeammates = Math.max(1, this.bots.filter((b) => b.teamId === 0).length);
      for (const bot of this.bots) {
        if (bot.teamId !== 0) continue;
        const spreadAng =
          (tmIdx / totalTeammates) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
        const dropDist = 20 + (tmIdx % 3) * 14 + Math.random() * 14;
        const dropX = THREE.MathUtils.clamp(
          this.playerPos.x + Math.cos(spreadAng) * dropDist,
          -ISLAND_RADIUS + 20,
          ISLAND_RADIUS - 20
        );
        const dropZ = THREE.MathUtils.clamp(
          this.playerPos.z + Math.sin(spreadAng) * dropDist,
          -ISLAND_RADIUS + 20,
          ISLAND_RADIUS - 20
        );
        bot.position.set(
          this.playerPos.x + Math.cos(spreadAng) * (3 + (tmIdx % 4) * 1.5),
          this.playerPos.y + (tmIdx % 3) * 1.2,
          this.playerPos.z + Math.sin(spreadAng) * (3 + (tmIdx % 4) * 1.5)
        );
        bot.moveTarget.set(dropX, 0, dropZ);
        bot.repathTimer = 0.4 + Math.random() * 1.4;
        bot.velocityY = -6.2 - Math.random() * 2.2;
        bot.parachuting = true;
        bot.rig.root.visible = true;
        bot.rig.parachuteGroup.visible = true;
        bot.rig.root.position.copy(bot.position);
        tmIdx += 1;
      }

      this.setAnnouncement('ĐANG NHẢY DÙ — DÙNG WASD ĐỂ LÁI HƯỚNG ĐÁP!');
      this.requestPointerLock();
      this.emitHud();
    } else if (this.phase === 'parachute') {
      // Quick dive / cut chute for local player only
      this.playerVelY = -18;
    }
  }

  public returnToLobby() {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.clearMatchEntities();
    this.rebuildPlayerRig();
    this.setupLobbyPose();
    this.emitHud();
  }

  public requestPointerLock() {
    if (this.phase === 'combat' || this.phase === 'parachute') {
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Fallback drag look remains active
      }
    }
  }

  public setMobileMove(x: number, y: number) {
    this.mobileMoveVec.x = x;
    this.mobileMoveVec.y = y;
  }

  public addMobileLook(dx: number, dy: number) {
    if (this.phase !== 'combat' && this.phase !== 'parachute' && this.phase !== 'plane') return;
    const baseSens = 0.0034 * this.settings.mobileSensitivity;
    const sens = this.isAds ? baseSens * 0.58 * this.settings.adsSensitivity : baseSens;
    this.playerYaw -= dx * sens;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * sens, -0.65, 0.78);
  }

  public triggerJump() {
    if (this.phase === 'plane' || this.phase === 'parachute') {
      this.jumpFromPlane();
      return;
    }
    if (this.phase === 'combat' && this.playerGrounded) {
      this.playerVelY = 7.4;
      this.playerGrounded = false;
      this.isCrouching = false;
    }
  }

  public triggerFire(firing: boolean) {
    this.isFiring = firing;
    if (firing && this.phase === 'combat') {
      this.tryPlayerShoot();
    }
  }

  public triggerSlot(slot: 0 | 1 | 2 | 3) {
    if (this.phase !== 'combat') return;
    if (!this.slots[slot] || this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.isReloading = false;
    this.isAds = false;
    this.inspectTimer = 0;
    this.karambitPulloutTimer = this.slots[slot]!.id === 'karambit' ? 0.46 : 0;
    this.equipWeaponVisual(this.slots[slot]!.id);
    soundEngine.playPickup();
    this.emitHud();
  }

  public triggerReload() {
    if (this.phase !== 'combat' || this.isReloading) return;
    const slot = this.slots[this.activeSlot];
    if (!slot) return;
    const spec = WEAPONS[slot.id];
    if (spec.isMelee || slot.ammoInMag >= spec.magSize || slot.ammoReserve <= 0) return;

    const preset = CHARACTER_PRESETS.find((c) => c.id === this.selectedCharId) || CHARACTER_PRESETS[0];
    const lvMult = getWeaponLevelReloadMult(this.weaponLevels[slot.id] ?? 1);
    this.isReloading = true;
    this.isHealing = false;
    this.isAds = false;
    this.inspectTimer = 0;
    this.reloadDuration = spec.reloadTime * preset.reloadBonus * lvMult;
    this.reloadTimer = this.reloadDuration;
    soundEngine.playReload();
    this.emitHud();
  }

  public triggerHeal() {
    if (this.phase !== 'combat' || this.isHealing) return;
    if (this.medkits <= 0 || this.hp >= this.maxHp) return;
    this.isHealing = true;
    this.isReloading = false;
    this.isAds = false;
    this.inspectTimer = 0;
    this.healTimer = this.selectedCharId === 'medic' ? 1.32 : 2.2;
    this.emitHud();
  }

  public triggerInspectWeapon() {
    if (this.phase !== 'combat' || this.isReloading || this.isHealing) return;
    const activeId = this.getActiveWeaponId();
    if (!activeId) return;
    const lv = this.weaponLevels[activeId] ?? 1;
    const isSpecial = lv >= MAX_WEAPON_LEVEL;
    this.isAds = false;
    this.karambitPulloutTimer = 0;
    this.inspectIsSpecial = isSpecial;
    this.inspectDuration =
      activeId === 'karambit'
        ? isSpecial
          ? 3.8
          : 2.65
        : isSpecial
        ? 3.25
        : 2.4;
    this.inspectTimer = this.inspectDuration;
    if (activeId === 'karambit') {
      if (isSpecial) {
        soundEngine.playKarambitSpinLv7();
      } else {
        soundEngine.playKarambitSpin();
      }
    } else if (isSpecial) {
      soundEngine.playSpecialGunInspect(activeId);
    } else {
      soundEngine.playInspect();
    }
    this.emitHud();
  }

  public triggerThrowGrenade() {
    if (this.phase !== 'combat' || (!this.infiniteGrenades && this.grenades <= 0)) return;
    if (!this.infiniteGrenades) {
      this.grenades -= 1;
    }
    this.inspectTimer = 0;
    this.isAds = false;

    const mesh = createGrenadeModel();
    const eyeY = this.playerPos.y + (this.isCrouching ? 1.15 : 1.52);
    const sinY = Math.sin(this.playerYaw);
    const cosY = Math.cos(this.playerYaw);
    const cosP = Math.cos(this.cameraPitch);
    const sinP = -Math.sin(this.cameraPitch);
    const pos = new THREE.Vector3(this.playerPos.x + sinY * 0.6, eyeY, this.playerPos.z + cosY * 0.6);
    const vel = new THREE.Vector3(sinY * cosP * 19, sinP * 14 + 5.8, cosY * cosP * 19);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.activeGrenades.push({ mesh, pos, vel, fuse: 1.75 });
    soundEngine.playGrenadeThrow();
    if (this.isOnlineMatch) {
      this.onlineCallbacks?.onGrenade({
        pos: [pos.x, pos.y, pos.z],
        vel: [vel.x, vel.y, vel.z],
      });
    }
    this.emitHud();
  }

  public triggerGlooWall() {
    if (this.phase !== 'combat') return;

    const forwardX = Math.sin(this.playerYaw);
    const forwardZ = Math.cos(this.playerYaw);
    const gx = this.playerPos.x + forwardX * 2.8;
    const gz = this.playerPos.z + forwardZ * 2.8;
    const gy = groundHeightAt(gx, gz, this.mapId);

    this.placeGlooWallAt(gx, gy, gz, this.playerYaw);
    if (this.isOnlineMatch) {
      this.onlineCallbacks?.onGloo({ x: gx, y: gy, z: gz, yaw: this.playerYaw });
    }
    soundEngine.playGlooDeploy();
    this.emitHud();
  }

  private placeGlooWallAt(gx: number, gy: number, gz: number, yaw: number) {
    const mesh = createGlooWallModel(this.glooTex);
    mesh.position.set(gx, gy, gz);
    mesh.rotation.y = yaw;
    this.scene.add(mesh);

    const id = this.nextIdCounter++;
    mesh.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.userData = { glooId: id };
      }
    });
    this.world.glooColliders.push({
      id,
      x: gx,
      z: gz,
      yaw,
      halfW: 1.15,
      halfD: 0.14,
      maxY: gy + 1.88,
      mesh,
      hp: 420,
    });
  }

  public triggerClearGlooWalls() {
    if (this.phase !== 'combat' || this.world.glooColliders.length === 0) return;
    for (const gloo of this.world.glooColliders) {
      this.scene.remove(gloo.mesh);
    }
    this.world.glooColliders = [];
    soundEngine.playGlooClear();
    this.emitHud();
  }

  public toggleAds() {
    if (this.phase !== 'combat') return;
    const activeId = this.getActiveWeaponId();
    if (activeId && WEAPONS[activeId].isMelee) return;
    this.isAds = !this.isAds;
    if (this.isAds) this.inspectTimer = 0;
    this.emitHud();
  }

  public toggleCrouch() {
    if (this.phase !== 'combat') return;
    if (this.isSprinting && !this.isCrouching && this.slideCooldown <= 0 && this.playerGrounded) {
      this.slideTimer = 0.48;
      this.slideCooldown = 1.25;
      this.slideDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
      this.isCrouching = true;
      soundEngine.playSlide();
      this.emitHud();
      return;
    }
    this.isCrouching = !this.isCrouching;
    this.emitHud();
  }

  public triggerPickup() {
    if (this.phase !== 'combat') return;
    // Check nearby airdrop crates first
    for (const crate of this.airdropCrates) {
      if (crate.opened) continue;
      if (crate.pos.distanceTo(this.playerPos) < 3.4) {
        this.openAirdropCrate(crate);
        return;
      }
    }
    let nearest: LootDrop | null = null;
    let bestDist = 3.2;
    for (const drop of this.lootDrops) {
      if (drop.collected) continue;
      const d = drop.position.distanceTo(this.playerPos);
      if (d < bestDist) {
        bestDist = d;
        nearest = drop;
      }
    }
    if (nearest) {
      this.collectLootDrop(nearest, true);
    }
  }

  public releasePointerLock() {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.isFiring = false;
    this.isAds = false;
  }

  public buyShopItem(itemId: string): { ok: boolean; message: string } {
    if (this.phase !== 'combat') {
      return { ok: false, message: 'Chỉ có thể mua vũ khí khi đang chiến đấu!' };
    }
    const item = MATCH_SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) {
      return { ok: false, message: 'Vật phẩm không tồn tại.' };
    }
    if (this.matchCash < item.price) {
      return { ok: false, message: `Không đủ tiền! Cần $${item.price.toLocaleString()}.` };
    }

    if (item.kind === 'weapon' && item.weaponId) {
      const wId = item.weaponId;
      const spec = WEAPONS[wId];
      this.matchCash -= item.price;
      if (spec.isMelee) {
        this.slots[3] = { id: wId, ammoInMag: 0, ammoReserve: 0 };
        this.triggerSlot(3);
      } else {
        const existingIdx = this.slots.findIndex((s) => s?.id === wId);
        if (existingIdx !== -1 && this.slots[existingIdx]) {
          this.slots[existingIdx]!.ammoReserve += spec.magSize * 3;
          this.triggerSlot(existingIdx as 0 | 1 | 2);
        } else if (!this.slots[0]) {
          this.slots[0] = { id: wId, ammoInMag: spec.magSize, ammoReserve: spec.ammoReserveInit };
          this.triggerSlot(0);
        } else if (!this.slots[1]) {
          this.slots[1] = { id: wId, ammoInMag: spec.magSize, ammoReserve: spec.ammoReserveInit };
          this.triggerSlot(1);
        } else if (!this.slots[2]) {
          this.slots[2] = { id: wId, ammoInMag: spec.magSize, ammoReserve: spec.ammoReserveInit };
          this.triggerSlot(2);
        } else {
          const replaceSlot = (this.activeSlot < 3 ? this.activeSlot : 0) as 0 | 1 | 2;
          this.slots[replaceSlot] = { id: wId, ammoInMag: spec.magSize, ammoReserve: spec.ammoReserveInit };
          this.triggerSlot(replaceSlot);
        }
      }
      soundEngine.playPickup();
      this.setAnnouncement(`ĐÃ MUA: ${item.name.toUpperCase()}`);
      this.emitHud();
      return { ok: true, message: `Đã mua ${item.name}` };
    }

    if (item.kind === 'medkit') {
      this.matchCash -= item.price;
      this.medkits += 2;
    } else if (item.kind === 'gloo') {
      this.matchCash -= item.price;
      this.glooWalls += 2;
    } else if (item.kind === 'grenade') {
      this.matchCash -= item.price;
      this.grenades += 2;
    } else if (item.kind === 'ammo') {
      this.matchCash -= item.price;
      for (let i = 0; i < 3; i++) {
        const s = this.slots[i];
        if (s) {
          const sp = WEAPONS[s.id];
          s.ammoInMag = sp.magSize;
          s.ammoReserve = Math.max(s.ammoReserve, sp.ammoReserveInit * 2);
        }
      }
    } else if (item.kind === 'vest2' || item.kind === 'vest3') {
      const targetLv = item.kind === 'vest3' ? 3 : 2;
      if (this.vestLevel >= targetLv && this.vestDurability >= targetLv * 65) {
        return { ok: false, message: `Bạn đã có Giáp Lv.${this.vestLevel} đầy đủ.` };
      }
      this.matchCash -= item.price;
      this.vestLevel = targetLv;
      this.vestDurability = targetLv * 70;
      this.playerRig.vestMesh.visible = true;
      (this.playerRig.vestMesh.material as THREE.MeshStandardMaterial).color.setHex(
        targetLv === 3 ? 0xf59e0b : 0x3b82f6
      );
    } else if (item.kind === 'helmet2' || item.kind === 'helmet3') {
      const targetLv = item.kind === 'helmet3' ? 3 : 2;
      if (this.helmetLevel >= targetLv && this.helmetDurability >= targetLv * 50) {
        return { ok: false, message: `Bạn đã có Mũ Lv.${this.helmetLevel} đầy đủ.` };
      }
      this.matchCash -= item.price;
      this.helmetLevel = targetLv;
      this.helmetDurability = targetLv * 55;
      this.playerRig.helmetMesh.visible = true;
      (this.playerRig.helmetMesh.material as THREE.MeshStandardMaterial).color.setHex(
        targetLv === 3 ? 0xf59e0b : 0x3b82f6
      );
    }

    soundEngine.playPickup();
    this.setAnnouncement(`ĐÃ MUA: ${item.name.toUpperCase()}`);
    this.emitHud();
    return { ok: true, message: `Đã mua ${item.name}` };
  }

  private openAirdropCrate(crate: { mesh: THREE.Group; pos: THREE.Vector3; opened: boolean }) {
    if (crate.opened) return;
    crate.opened = true;
    this.scene.remove(crate.mesh);
    const highTier: WeaponId[] = ['barrett', 'svd', 'groza', 'awm', 'woodpecker', 'minigun', 'famas'];
    const wId = highTier[Math.floor(Math.random() * highTier.length)];
    const ly = groundHeightAt(crate.pos.x, crate.pos.z, this.mapId);
    this.createLootDrop('weapon', new THREE.Vector3(crate.pos.x - 0.8, ly, crate.pos.z), wId, 1, 0);
    this.createLootDrop('vest', new THREE.Vector3(crate.pos.x + 0.8, ly, crate.pos.z), undefined, 3, 1);
    this.createLootDrop('helmet', new THREE.Vector3(crate.pos.x, ly, crate.pos.z + 0.8), undefined, 3, 1);
    this.medkits += 2;
    this.grenades += 2;
    this.matchCash += 250;
    soundEngine.playHealComplete();
    this.setAnnouncement(`ĐÃ MỞ THÙNG THÍNH (+$250) — ${WEAPONS[wId].name.toUpperCase()} & GIÁP 3!`);
    this.emitHud();
  }

  private clearMatchEntities() {
    for (const rp of this.remotePlayers.values()) {
      this.scene.remove(rp.rig.root);
    }
    this.remotePlayers.clear();
    for (const bot of this.bots) {
      this.scene.remove(bot.rig.root);
    }
    this.bots = [];
    this.pendingEnemyReserves = 0;
    this.enemyReserveSpawnIdx = 0;
    this.maxActiveEnemies = 36;
    for (const drop of this.lootDrops) {
      this.scene.remove(drop.mesh);
    }
    this.lootDrops = [];
    for (const gloo of this.world.glooColliders) {
      this.scene.remove(gloo.mesh);
    }
    this.world.glooColliders = [];
    for (const tr of this.tracers) {
      this.scene.remove(tr.line);
      tr.line.geometry.dispose();
    }
    this.tracers = [];
    for (const hb of this.headshotBursts) {
      this.scene.remove(hb.group);
    }
    this.headshotBursts = [];
    for (const g of this.activeGrenades) {
      this.scene.remove(g.mesh);
    }
    this.activeGrenades = [];
    for (const ex of this.explosionBursts) {
      this.scene.remove(ex.mesh);
      ex.mesh.geometry.dispose();
      (ex.mesh.material as THREE.Material).dispose();
    }
    this.explosionBursts = [];
    for (const c of this.airdropCrates) {
      this.scene.remove(c.mesh);
    }
    this.airdropCrates = [];
    this.killFeed = [];
  }

  private spawnIslandLoot() {
    const weaponPool: WeaponId[] = [
      'ak47',
      'groza',
      'm4a1',
      'famas',
      'woodpecker',
      'mp40',
      'vector',
      'ump',
      'p90',
      'thompson',
      'm1887',
      'm1014',
      'spas12',
      'awm',
      'barrett',
      'svd',
      'minigun',
      'desert_eagle',
      'katana',
      'machete',
      'pan',
      'scar',
      'karambit',
    ];
    const spots: [number, number][] = [
      [0, 6], [6, 0], [-6, 0], [0, -6], [-18, -14], [18, 16], [58, -32], [54, -14],
      [-52, -40], [-46, -24], [-18, 62], [52, 54], [24, -22], [-22, 18], [34, 34],
    ];
    for (let i = 0; i < 46; i++) {
      const ang = i * 2.15;
      const r = 16 + ((i * 29) % 102);
      spots.push([Math.cos(ang) * r, Math.sin(ang) * r]);
    }

    spots.forEach(([lx, lz], idx) => {
      const ly = groundHeightAt(lx, lz, this.mapId);
      if (ly < 0.4) return;
      const roll = idx % 6;
      if (roll === 0 || roll === 1) {
        const wId = weaponPool[idx % weaponPool.length];
        this.createLootDrop('weapon', new THREE.Vector3(lx, ly, lz), wId, 1, 0);
      } else if (roll === 2 || roll === 3) {
        this.createLootDrop('medkit', new THREE.Vector3(lx, ly, lz), undefined, 1, 1);
      } else if (roll === 4) {
        this.createLootDrop('grenade', new THREE.Vector3(lx, ly, lz), undefined, 1, 1);
      } else {
        const isVest = idx % 2 === 0;
        const lv = (idx % 3) + 1;
        this.createLootDrop(isVest ? 'vest' : 'helmet', new THREE.Vector3(lx, ly, lz), undefined, lv, 1);
      }
    });
  }

  private createLootDrop(
    type: LootType,
    pos: THREE.Vector3,
    weaponId?: WeaponId,
    level = 1,
    amount = 1
  ) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const glowColors: Record<LootType, number> = {
      weapon: 0xf59e0b,
      medkit: 0x10b981,
      gloo: 0x38bdf8,
      vest: 0x6366f1,
      helmet: 0x8b5cf6,
      ammo: 0xeab308,
      grenade: 0xef4444,
    };

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 20),
      new THREE.MeshBasicMaterial({ color: glowColors[type], side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    let label = '';
    if (type === 'weapon' && weaponId) {
      const gun = createWeaponModel(weaponId);
      gun.scale.setScalar(1.25);
      gun.position.y = 0.48;
      gun.rotation.z = 0.25;
      group.add(gun);
      label = WEAPONS[weaponId].name;
    } else if (type === 'medkit') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.28, 0.36),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
      );
      const cross = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.3, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.2 })
      );
      box.position.y = 0.42;
      cross.position.y = 0.42;
      group.add(box, cross);
      label = 'Túi Cứu Thương';
    } else if (type === 'grenade') {
      const gren = createGrenadeModel();
      gren.scale.setScalar(1.7);
      gren.position.y = 0.46;
      group.add(gren);
      label = 'Lựu Đạn Nổ';
    } else if (type === 'gloo') {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.2 })
      );
      orb.position.y = 0.48;
      group.add(orb);
      label = 'Bom Keo x2';
    } else if (type === 'vest') {
      const vest = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.44, 0.24),
        new THREE.MeshStandardMaterial({ color: level === 3 ? 0xf59e0b : level === 2 ? 0x3b82f6 : 0x64748b, roughness: 0.4, metalness: 0.5 })
      );
      vest.position.y = 0.46;
      group.add(vest);
      label = `Giáp Cấp ${level}`;
    } else if (type === 'helmet') {
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
        new THREE.MeshStandardMaterial({ color: level === 3 ? 0xf59e0b : level === 2 ? 0x3b82f6 : 0x64748b, roughness: 0.35, metalness: 0.6 })
      );
      helm.position.y = 0.44;
      group.add(helm);
      label = `Mũ Cấp ${level}`;
    } else {
      const ammoBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.24, 0.26),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5, metalness: 0.4 })
      );
      ammoBox.position.y = 0.35;
      group.add(ammoBox);
      label = 'Hộp Đạn';
    }

    this.scene.add(group);
    this.lootDrops.push({
      id: this.nextIdCounter++,
      type,
      weaponId,
      level,
      amount,
      label,
      position: pos.clone(),
      mesh: group,
      collected: false,
    });
  }

  private spawnRemoteHumanActor(seed: RemoteHumanSeed, isAlly: boolean) {
    const preset = CHARACTER_PRESETS.find((c) => c.id === seed.selectedChar) || CHARACTER_PRESETS[0];
    const skin = CHARACTER_SKINS.find((s) => s.id === seed.charSkinId);
    const suitColor = skin?.suitColor ?? preset.suitColor;
    const accentColor = skin?.accentColor ?? preset.accentColor;
    const rig = createCharacterModel(suitColor, accentColor, preset.skinTone, this.shadowTex, seed.uid, isAlly);
    const weaponMesh = createWeaponModel('scar', seed.weaponSkinId, 1);
    rig.weaponMount.add(weaponMesh);
    const nameplate = createPlayerNameplateSprite(seed.displayName, isAlly);
    rig.root.add(nameplate);

    const sx = seed.teamId === 0 ? -34 - (seed.spawnIndex % 3) * 3 : 34 + (seed.spawnIndex % 3) * 3;
    const sz = ((seed.spawnIndex % 6) - 2.5) * 3.8;
    const sy = groundHeightAt(sx, sz, this.mapId);
    rig.root.position.set(sx, sy, sz);
    rig.headHitMesh.userData = { entityId: seed.uid, remoteUid: seed.uid, hitbox: 'head' };
    rig.bodyHitMesh.userData = { entityId: seed.uid, remoteUid: seed.uid, hitbox: 'body' };
    this.scene.add(rig.root);

    const maxHp = 200 + preset.maxHpBonus;
    this.remotePlayers.set(seed.uid, {
      uid: seed.uid,
      displayName: seed.displayName,
      teamId: isAlly ? 0 : 10 + seed.teamId,
      rig,
      weaponMesh,
      equippedWeaponId: 'scar',
      nameplate,
      pos: new THREE.Vector3(sx, sy, sz),
      targetPos: new THREE.Vector3(sx, sy, sz),
      yaw: Math.atan2(-sx, -sz),
      targetYaw: Math.atan2(-sx, -sz),
      hp: maxHp,
      maxHp,
      alive: true,
      isCrouching: false,
      isSprinting: false,
      walkCycle: 0,
    });
  }

  private spawnBots(count: number, allyAiCount = 0, enemyAiCount?: number, arenaStart = false) {
    const botWeapons: WeaponId[] = ['scar', 'ak47', 'groza', 'm4a1', 'famas', 'woodpecker', 'mp40', 'vector', 'ump', 'p90', 'thompson', 'm1887', 'spas12', 'minigun', 'desert_eagle'];
    const suitColors = [0x334155, 0x3f3f46, 0x1e3a5f, 0x4c1d95, 0x365314, 0x7f1d1d];
    const accentColors = [0xef4444, 0xf97316, 0x14b8a6, 0xa855f7, 0xeab308];
    const teammateWeapons: WeaponId[] = ['scar', 'groza', 'm4a1', 'famas', 'mp40', 'ak47', 'vector', 'thompson', 'barrett'];
    const twoTeam = this.isTwoTeamMode();
    const teammateCount = Math.max(0, Math.min(count, allyAiCount));
    const requestedEnemies =
      enemyAiCount !== undefined ? Math.max(0, enemyAiCount) : Math.max(0, count - teammateCount);
    const MAX_ACTIVE_ENEMIES = 36;
    const activeEnemyCount = Math.min(requestedEnemies, MAX_ACTIVE_ENEMIES);
    this.maxActiveEnemies = MAX_ACTIVE_ENEMIES;
    this.pendingEnemyReserves = Math.max(0, requestedEnemies - activeEnemyCount);
    this.enemyReserveSpawnIdx = activeEnemyCount;
    const totalToSpawn = teammateCount + activeEnemyCount;
    const isSwarmRing = requestedEnemies >= 40;

    // Precompute shared drop anchors and synchronized altitudes per enemy team
    const teamAnchors = new Map<number, { x: number; z: number; startY: number; yaw: number }>();
    const teamMemberCounts = new Map<number, number>();
    if (twoTeam || this.teamMode === 'squad') {
      const baseAngle = Math.random() * Math.PI * 2;
      const numEnemyTeams = twoTeam ? 1 : 4;
      for (let t = 1; t <= numEnemyTeams; t++) {
        const ang = twoTeam
          ? baseAngle
          : baseAngle + ((t - 1) / numEnemyTeams) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const dist = twoTeam ? 54 + Math.random() * 24 : 48 + Math.random() * 34;
        teamAnchors.set(t, {
          x: arenaStart ? 34 : Math.cos(ang) * dist,
          z: arenaStart ? 0 : Math.sin(ang) * dist,
          startY: 36 + (t % 3) * 2.5,
          yaw: arenaStart ? -Math.PI / 2 : ang + Math.PI,
        });
      }
    }

    for (let i = 0; i < totalToSpawn; i++) {
      const isTeammate = i < teammateCount;
      let teamId = i + 1;
      if (isTeammate) {
        teamId = 0;
      } else if (twoTeam) {
        teamId = 1;
      } else if (this.teamMode === 'squad') {
        teamId = Math.floor((i - teammateCount) / 4) + 1;
      }

      const teamSlot = teamMemberCounts.get(teamId) ?? 0;
      teamMemberCounts.set(teamId, teamSlot + 1);

      const id = `bot_${i}`;
      const name = isTeammate ? `[ĐỘI] ${TEAMMATE_NAMES[i % TEAMMATE_NAMES.length]}` : BOT_NAMES[i % BOT_NAMES.length];

      let bx: number;
      let bz: number;
      let startY: number;
      let initialYaw = Math.random() * Math.PI * 2;

      if (arenaStart && isSwarmRing && !isTeammate) {
        const ringAng = (teamSlot / Math.max(1, activeEnemyCount)) * Math.PI * 2 + Math.random() * 0.35;
        const ringDist = 34 + (teamSlot % 4) * 14 + Math.random() * 10;
        bx = THREE.MathUtils.clamp(Math.cos(ringAng) * ringDist, -ISLAND_RADIUS + 14, ISLAND_RADIUS - 14);
        bz = THREE.MathUtils.clamp(Math.sin(ringAng) * ringDist, -ISLAND_RADIUS + 14, ISLAND_RADIUS - 14);
        startY = groundHeightAt(bx, bz, this.mapId);
        initialYaw = Math.atan2(-bx, -bz);
      } else if (arenaStart) {
        bx = isTeammate ? -34 - (teamSlot % 3) * 3.5 : 34 + (teamSlot % 3) * 3.5;
        bz = ((teamSlot % 8) - 3.5) * 3.8;
        startY = groundHeightAt(bx, bz, this.mapId);
        initialYaw = Math.atan2(-bx, -bz);
      } else if (isTeammate) {
        const ang = (i / Math.max(1, teammateCount)) * Math.PI * 2;
        const dist = 6 + (i % 4) * 2;
        bx = Math.cos(ang) * dist;
        bz = Math.sin(ang) * dist;
        startY = 34 + Math.random() * 18;
      } else if ((twoTeam || this.teamMode === 'squad') && teamAnchors.has(teamId)) {
        const anchor = teamAnchors.get(teamId)!;
        const spreadAng = (teamSlot / Math.max(1, totalToSpawn)) * Math.PI * 2 + Math.random() * 0.9;
        const spreadDist = 14 + (teamSlot % 4) * 11 + Math.random() * 14;
        bx = THREE.MathUtils.clamp(
          anchor.x + Math.cos(spreadAng) * spreadDist,
          -ISLAND_RADIUS + 14,
          ISLAND_RADIUS - 14
        );
        bz = THREE.MathUtils.clamp(
          anchor.z + Math.sin(spreadAng) * spreadDist,
          -ISLAND_RADIUS + 14,
          ISLAND_RADIUS - 14
        );
        startY = anchor.startY + (teamSlot % 4) * 2.2;
        initialYaw = Math.atan2(-bx, -bz) + (Math.random() - 0.5) * 0.8;
      } else {
        const ang = (i / Math.max(1, totalToSpawn)) * Math.PI * 2 + Math.random() * 0.55;
        const dist = 30 + Math.random() * 78;
        bx = Math.cos(ang) * dist;
        bz = Math.sin(ang) * dist;
        startY = 34 + Math.random() * 18;
      }

      const rig = createCharacterModel(
        isTeammate
          ? 0x0f172a
          : twoTeam
            ? 0x450a0a
            : suitColors[(this.teamMode === 'squad' ? teamId : i) % suitColors.length],
        isTeammate
          ? 0x38bdf8
          : twoTeam
            ? 0xef4444
            : accentColors[(this.teamMode === 'squad' ? teamId : i) % accentColors.length],
        0xd9a077,
        this.shadowTex,
        id,
        isTeammate
      );
      const wId = isTeammate ? teammateWeapons[i % teammateWeapons.length] : botWeapons[i % botWeapons.length];
      const wMesh = createWeaponModel(wId);
      rig.weaponMount.add(wMesh);
      rig.parachuteGroup.visible = !arenaStart;

      const vestLv = isTeammate ? 2 : i % 3 === 0 ? 2 : i % 2 === 0 ? 1 : 0;
      rig.vestMesh.visible = vestLv > 0;
      rig.helmetMesh.visible = isTeammate || i % 3 === 0;

      rig.root.position.set(bx, startY, bz);
      if (isTeammate && !arenaStart) {
        rig.root.visible = false;
      }
      this.scene.add(rig.root);

      this.bots.push({
        id,
        name,
        teamId,
        rig,
        hp: isTeammate ? 200 : 165,
        maxHp: isTeammate ? 200 : 165,
        vestLevel: vestLv,
        vestDurability: vestLv * 65,
        helmetLevel: isTeammate || i % 3 === 0 ? 1 : 0,
        helmetDurability: isTeammate || i % 3 === 0 ? 50 : 0,
        weaponId: wId,
        alive: true,
        parachuting: !arenaStart,
        position: new THREE.Vector3(bx, startY, bz),
        velocityY: arenaStart ? 0 : !isTeammate && (twoTeam || this.teamMode === 'squad') ? -8.5 : -7 - Math.random() * 3,
        yaw: initialYaw,
        fireCooldown: 0.8 + Math.random() * 1.2,
        lastFiredAt: -10,
        moveTarget: arenaStart
          ? new THREE.Vector3(
              isTeammate ? -2 + Math.random() * 28 : 2 - Math.random() * 28,
              0,
              ((teamSlot % 7) - 3) * 14 + (Math.random() - 0.5) * 12
            )
          : new THREE.Vector3(
              THREE.MathUtils.clamp(bx + (Math.random() - 0.5) * 45, -ISLAND_RADIUS + 18, ISLAND_RADIUS - 18),
              0,
              THREE.MathUtils.clamp(bz + (Math.random() - 0.5) * 45, -ISLAND_RADIUS + 18, ISLAND_RADIUS - 18)
            ),
        repathTimer: arenaStart ? 0.4 + Math.random() * 1.4 : 1 + Math.random() * 2,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        walkCycle: Math.random() * 6,
        glooCooldown: 0,
        spottedPlayer: false,
        playerMemoryTimer: 0,
        reactionTimer: 0,
        hadLosLastFrame: false,
        equippedVisualId: wId,
        weaponMesh: wMesh,
        meleeSwingTimer: 0,
        medkits: isTeammate ? 3 : 1,
        isHealing: false,
        healTimer: 0,
        placedGlooIds: [],
      });
    }
  }

  private getActiveWeaponId(): WeaponId | null {
    return this.slots[this.activeSlot]?.id ?? null;
  }

  private handleKeyDown(e: KeyboardEvent) {
    this.keys[e.code] = true;
    if (this.phase === 'plane' && (e.code === 'Space' || e.code === 'KeyF')) {
      e.preventDefault();
      this.jumpFromPlane();
      return;
    }
    if (this.phase === 'parachute' && e.code === 'Space') {
      e.preventDefault();
      this.jumpFromPlane();
      return;
    }
    if (this.phase !== 'combat') return;

    if (e.code === 'Digit1') this.triggerSlot(0);
    else if (e.code === 'Digit2') this.triggerSlot(1);
    else if (e.code === 'Digit3') this.triggerSlot(2);
    else if (e.code === 'Digit4') this.triggerSlot(3);
    else if (e.code === 'Digit5' || e.code === 'KeyH') this.triggerHeal();
    else if (e.code === 'KeyR') this.triggerReload();
    else if (e.code === 'KeyG' || e.code === 'KeyQ') this.triggerGlooWall();
    else if (e.code === 'KeyT') this.triggerClearGlooWalls();
    else if (e.code === 'KeyV') this.triggerInspectWeapon();
    else if (e.code === 'KeyX') this.toggleCameraMode();
    else if (e.code === 'KeyZ') this.triggerThrowGrenade();
    else if (e.code === 'KeyC') this.toggleCrouch();
    else if (e.code === 'KeyE') this.toggleAds();
    else if (e.code === 'KeyF') this.triggerPickup();
    else if (e.code === 'Space' && this.playerGrounded) {
      e.preventDefault();
      this.playerVelY = 7.4;
      this.playerGrounded = false;
      this.isCrouching = false;
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys[e.code] = false;
  }

  private handleMouseDown(e: MouseEvent) {
    if (this.phase === 'lobby' || this.phase === 'victory' || this.phase === 'eliminated') return;

    if (e.button === 0) {
      if (!this.pointerLocked && (this.phase === 'combat' || this.phase === 'parachute')) {
        this.requestPointerLock();
      }
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.isFiring = true;
      if (this.phase === 'combat') {
        this.tryPlayerShoot();
      }
    } else if (e.button === 2 && this.phase === 'combat') {
      this.isAds = true;
      this.emitHud();
    }
  }

  private handleMouseUp(e: MouseEvent) {
    if (e.button === 0) {
      this.isFiring = false;
      this.isDraggingLook = false;
    } else if (e.button === 2) {
      this.isAds = false;
      this.emitHud();
    }
  }

  private handleMouseMove(e: MouseEvent) {
    if (this.phase !== 'combat' && this.phase !== 'parachute' && this.phase !== 'plane') return;
    const sens = this.isAds ? 0.0014 : 0.0024;
    if (this.pointerLocked) {
      this.playerYaw -= e.movementX * sens;
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + e.movementY * sens, -0.65, 0.78);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.playerYaw -= dx * sens * 1.3;
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * sens * 1.3, -0.65, 0.78);
    }
  }

  private handleWheel(e: WheelEvent) {
    if (this.phase !== 'combat') return;
    const dir = e.deltaY > 0 ? 1 : -1;
    for (let step = 1; step <= 4; step++) {
      const next = (((this.activeSlot + dir * step) % 4) + 4) % 4 as 0 | 1 | 2 | 3;
      if (this.slots[next]) {
        this.triggerSlot(next);
        break;
      }
    }
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private tryPlayerShoot() {
    if (this.phase !== 'combat' || this.fireCooldown > 0 || this.isReloading) return;
    const slot = this.slots[this.activeSlot];
    if (!slot) return;
    const spec = WEAPONS[slot.id];

    // Cancel inspect animation when attacking
    this.inspectTimer = 0;

    // Melee Attack (Karambit / Katana / Machete / Pan)
    if (spec.isMelee) {
      this.isHealing = false;
      this.fireCooldown = 1 / spec.fireRate;
      this.meleeSwingTimer = 0.26;
      soundEngine.playMeleeSlash(slot.id === 'pan');

      const dmgMult = getWeaponLevelDamageMult(this.weaponLevels[slot.id] ?? 1);
      const fwdX = Math.sin(this.playerYaw);
      const fwdZ = Math.cos(this.playerYaw);
      let bestBot: BotActor | null = null;
      let bestRemote: RemotePlayerActor | null = null;
      let bestDist = spec.range;

      for (const bot of this.bots) {
        if (!bot.alive || bot.teamId === 0) continue;
        const dx = bot.position.x - this.playerPos.x;
        const dz = bot.position.z - this.playerPos.z;
        const dy = Math.abs(bot.position.y - this.playerPos.y);
        if (dy > 2.4) continue;
        const dist = Math.hypot(dx, dz);
        if (dist > bestDist) continue;
        const dirDot = dist > 0.01 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1;
        if (dirDot > 0.05 || dist < 1.85) {
          bestDist = dist;
          bestBot = bot;
          bestRemote = null;
        }
      }

      for (const rp of this.remotePlayers.values()) {
        if (!rp.alive || rp.teamId === 0) continue;
        const dx = rp.pos.x - this.playerPos.x;
        const dz = rp.pos.z - this.playerPos.z;
        const dy = Math.abs(rp.pos.y - this.playerPos.y);
        if (dy > 2.4) continue;
        const dist = Math.hypot(dx, dz);
        if (dist > bestDist) continue;
        const dirDot = dist > 0.01 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1;
        if (dirDot > 0.05 || dist < 1.85) {
          bestDist = dist;
          bestRemote = rp;
          bestBot = null;
        }
      }

      if (bestRemote) {
        const dx = bestRemote.pos.x - this.playerPos.x;
        const dz = bestRemote.pos.z - this.playerPos.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        const backstabDot = Math.sin(bestRemote.yaw) * (dx / dist) + Math.cos(bestRemote.yaw) * (dz / dist);
        const isBackstab = Boolean(spec.backstabHeadshot && backstabDot > -0.2);
        const isHeadHit = isBackstab || this.cameraPitch < -0.14;
        const meleeDamage = Math.round(
          (this.selectedCharId === 'assassin' ? spec.damage * 1.35 : spec.damage) * dmgMult * (isHeadHit ? spec.headshotMult : 1)
        );
        _v2.set(bestRemote.pos.x, bestRemote.pos.y + (isHeadHit ? 1.65 : 1.15), bestRemote.pos.z);
        this.applyRemoteHitVisual(bestRemote, meleeDamage, isHeadHit, _v2, isBackstab);
        this.onlineCallbacks?.onFire({
          weaponId: slot.id,
          from: [this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z],
          to: [_v2.x, _v2.y, _v2.z],
          targetUid: bestRemote.uid,
          damage: meleeDamage,
          headshot: isHeadHit,
          weaponName: spec.name,
        });
      } else if (bestBot) {
        const dx = bestBot.position.x - this.playerPos.x;
        const dz = bestBot.position.z - this.playerPos.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        const toBotX = dx / dist;
        const toBotZ = dz / dist;
        const botFaceX = Math.sin(bestBot.yaw);
        const botFaceZ = Math.cos(bestBot.yaw);
        const backstabDot = botFaceX * toBotX + botFaceZ * toBotZ;
        const isBackstab = Boolean(spec.backstabHeadshot && backstabDot > -0.2);
        const isHeadHit = isBackstab || this.cameraPitch < -0.14;
        const meleeDamage = (this.selectedCharId === 'assassin' ? spec.damage * 1.35 : spec.damage) * dmgMult;

        _v2.set(
          bestBot.position.x,
          bestBot.position.y + (isHeadHit ? 1.65 : 1.15),
          bestBot.position.z
        );
        if (isBackstab) {
          this.setAnnouncement(`ĐÂM LÉN HEADSHOT — ${spec.name.toUpperCase()}!`);
        }
        this.applyDamageToBot(bestBot, meleeDamage, isHeadHit, spec.headshotMult, spec.name, _v2, isBackstab);
      }

      this.emitHud();
      return;
    }

    if (slot.ammoInMag <= 0) {
      this.triggerReload();
      return;
    }

    // Cancel healing if shooting
    this.isHealing = false;

    const recoilMult = this.selectedCharId === 'marksman' ? 0.7 : 1.0;
    const headMult = this.selectedCharId === 'marksman' ? spec.headshotMult * 1.18 : spec.headshotMult;
    const weaponDmgMult = getWeaponLevelDamageMult(this.weaponLevels[slot.id] ?? 1);
    const scaledDamage = spec.damage * weaponDmgMult;

    slot.ammoInMag -= 1;
    this.lastPlayerGunshotAt = this.clock.elapsedTime;
    this.fireCooldown = 1 / spec.fireRate;
    this.recoilOffset = Math.min(0.14, this.recoilOffset + spec.recoil * recoilMult);
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch - spec.recoil * 0.42 * recoilMult, -0.65, 0.78);
    soundEngine.playGunshot(slot.id, 1.0);

    // Muzzle flash light
    if (this.cameraMode === 'fpp' && this.fpsRig) {
      this.fpsRig.muzzlePoint.getWorldPosition(_v1);
    } else {
      this.playerRig.muzzlePoint.getWorldPosition(_v1);
    }
    this.muzzleLight.position.copy(_v1);
    this.muzzleLight.intensity = 6.5;
    this.muzzleLightTimer = 0.045;

    // Collect raycast targets (world + gloo walls + alive enemy bots + alive enemy remote players)
    const actorHitMeshes: THREE.Object3D[] = [];
    for (const bot of this.bots) {
      if (bot.alive && bot.teamId !== 0) {
        actorHitMeshes.push(bot.rig.headHitMesh, bot.rig.bodyHitMesh);
      }
    }
    for (const rp of this.remotePlayers.values()) {
      if (rp.alive && rp.teamId !== 0) {
        actorHitMeshes.push(rp.rig.headHitMesh, rp.rig.bodyHitMesh);
      }
    }
    const glooMeshes = this.world.glooColliders.map((g) => g.mesh);

    const spread = (this.isAds ? spec.adsSpread * recoilMult : spec.spread + (this.isSprinting ? 0.025 : 0));

    for (let p = 0; p < spec.pellets; p++) {
      _ndc.set((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread);
      this.raycaster.setFromCamera(_ndc, this.camera);
      this.raycaster.far = spec.range;

      const envHits = this.raycaster.intersectObjects([...this.world.raycastMeshes, ...glooMeshes], true);
      const envDist = envHits.length > 0 ? envHits[0].distance : spec.range;

      const actorHits = this.raycaster.intersectObjects(actorHitMeshes, false);
      let hitPoint = _v2.copy(this.raycaster.ray.origin).addScaledVector(this.raycaster.ray.direction, envDist);
      let remoteHitUid: string | null = null;
      let remoteHitDmg = 0;
      let remoteHeadshot = false;

      if (actorHits.length > 0 && actorHits[0].distance < envDist) {
        const hit = actorHits[0];
        hitPoint = hit.point;
        const { entityId, remoteUid, hitbox } = hit.object.userData as {
          entityId: string;
          remoteUid?: string;
          hitbox: 'head' | 'body';
        };
        if (remoteUid) {
          const rp = this.remotePlayers.get(remoteUid);
          if (rp && rp.alive && rp.teamId !== 0) {
            remoteHitUid = remoteUid;
            remoteHeadshot = hitbox === 'head';
            remoteHitDmg =
              slot.id === 'barrett'
                ? Math.max(rp.hp + 50, Math.round(scaledDamage))
                : Math.max(1, Math.round(scaledDamage * (remoteHeadshot ? headMult : 1)));
            this.applyRemoteHitVisual(rp, remoteHitDmg, remoteHeadshot, hit.point, false);
          }
        } else {
          const targetBot = this.bots.find((b) => b.id === entityId && b.alive);
          if (targetBot) {
            this.applyDamageToBot(
              targetBot,
              scaledDamage,
              hitbox === 'head',
              headMult,
              spec.name,
              hit.point,
              false,
              slot.id === 'barrett'
            );
          }
        }
      } else if (envHits.length > 0 && envHits[0].object.userData.glooId) {
        const gId = envHits[0].object.userData.glooId as number;
        this.damageGlooWall(gId, scaledDamage);
      }

      this.spawnTracer(_v1, hitPoint, slot.id === 'awm' || slot.id === 'barrett' || slot.id === 'svd' ? 0x38bdf8 : 0xfbbf24);
      if (this.isOnlineMatch && (p === 0 || remoteHitUid)) {
        this.onlineCallbacks?.onFire({
          weaponId: slot.id,
          from: [_v1.x, _v1.y, _v1.z],
          to: [hitPoint.x, hitPoint.y, hitPoint.z],
          targetUid: remoteHitUid,
          damage: remoteHitDmg,
          headshot: remoteHeadshot,
          weaponName: spec.name,
        });
      }
    }

    if (slot.ammoInMag === 0 && slot.ammoReserve > 0) {
      this.triggerReload();
    }
    this.emitHud();
  }

  private applyRemoteHitVisual(
    rp: RemotePlayerActor,
    dmg: number,
    isHeadshot: boolean,
    hitWorldPos: THREE.Vector3,
    isBackstab: boolean
  ) {
    this.damageDealt += dmg;
    this.hitMarker = isHeadshot ? 'head' : 'body';
    this.hitMarkerTimer = isHeadshot ? 0.28 : 0.2;
    soundEngine.playHitmarker(isHeadshot);

    if (isHeadshot) {
      this.spawnHeadshotEffect(hitWorldPos);
      this.headshotSeq += 1;
      this.headshotBanner = {
        label: isBackstab ? 'ĐÂM LÉN HEADSHOT!' : 'HEADSHOT!',
        count: this.headshots + 1,
        seq: this.headshotSeq,
      };
      this.headshotBannerTimer = 0.78;
    }

    _projVec.copy(hitWorldPos).project(this.camera);
    if (_projVec.z < 1) {
      const sx = ((_projVec.x + 1) / 2) * (this.container.clientWidth || window.innerWidth);
      const sy = ((-_projVec.y + 1) / 2) * (this.container.clientHeight || window.innerHeight);
      this.onDamagePop({
        id: this.nextIdCounter++,
        x: sx + (Math.random() - 0.5) * 18,
        y: sy - 12,
        amount: dmg,
        headshot: isHeadshot,
        armorHit: false,
        createdAt: performance.now(),
      });
    }
  }

  private applyDamageToBot(
    bot: BotActor,
    baseDamage: number,
    isHeadshot: boolean,
    headMult: number,
    weaponName: string,
    hitWorldPos: THREE.Vector3,
    isBackstab = false,
    armorPierceOneShot = false
  ) {
    let dmg = baseDamage * (isHeadshot ? headMult : 1);
    let armorHit = false;

    if (armorPierceOneShot) {
      // M82B Barrett pierces vest/helmet completely for guaranteed 1-shot elimination
      dmg = Math.max(dmg, bot.hp + 50);
    } else if (isHeadshot && bot.helmetLevel > 0 && bot.helmetDurability > 0) {
      const reduction = bot.helmetLevel === 3 ? 0.45 : bot.helmetLevel === 2 ? 0.32 : 0.2;
      const absorbed = dmg * reduction;
      dmg -= absorbed;
      bot.helmetDurability = Math.max(0, bot.helmetDurability - absorbed);
      if (bot.helmetDurability === 0) bot.rig.helmetMesh.visible = false;
      armorHit = true;
    } else if (!isHeadshot && bot.vestLevel > 0 && bot.vestDurability > 0) {
      const reduction = bot.vestLevel === 3 ? 0.42 : bot.vestLevel === 2 ? 0.3 : 0.18;
      const absorbed = dmg * reduction;
      dmg -= absorbed;
      bot.vestDurability = Math.max(0, bot.vestDurability - absorbed);
      if (bot.vestDurability === 0) bot.rig.vestMesh.visible = false;
      armorHit = true;
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    bot.hp -= finalDmg;
    bot.spottedPlayer = true;
    bot.playerMemoryTimer = BOT_MEMORY_SECONDS;
    bot.reactionTimer = Math.min(bot.reactionTimer, 0.25);
    this.damageDealt += finalDmg;
    this.matchCash += Math.max(1, Math.floor(finalDmg / 3));

    this.hitMarker = isHeadshot ? 'head' : 'body';
    this.hitMarkerTimer = isHeadshot ? 0.28 : 0.2;
    soundEngine.playHitmarker(isHeadshot);

    if (isHeadshot) {
      this.spawnHeadshotEffect(hitWorldPos);
      this.headshotSeq += 1;
      this.headshotBanner = {
        label: isBackstab ? 'ĐÂM LÉN HEADSHOT!' : 'HEADSHOT!',
        count: this.headshots + (bot.hp <= 0 ? 1 : 0),
        seq: this.headshotSeq,
      };
      this.headshotBannerTimer = 0.78;
    }

    // Project 3D hit point to screen coordinates for floating damage popup
    _projVec.copy(hitWorldPos).project(this.camera);
    if (_projVec.z < 1) {
      const sx = ((_projVec.x + 1) / 2) * (this.container.clientWidth || window.innerWidth);
      const sy = ((-_projVec.y + 1) / 2) * (this.container.clientHeight || window.innerHeight);
      this.onDamagePop({
        id: this.nextIdCounter++,
        x: sx + (Math.random() - 0.5) * 18,
        y: sy - 12,
        amount: finalDmg,
        headshot: isHeadshot,
        armorHit,
        createdAt: performance.now(),
      });
    }

    if (bot.hp <= 0) {
      this.killBot(bot, 'Bạn', weaponName, isHeadshot, true);
    }
  }

  private killBot(bot: BotActor, killerName: string, weaponName: string, isHeadshot: boolean, byPlayer: boolean) {
    if (!bot.alive) return;
    bot.alive = false;
    bot.rig.root.visible = false;

    // Prune excess ground loot in large swarm modes (1v500) to keep 60 FPS
    if (this.lootDrops.length > 55) {
      let pruned = 0;
      this.lootDrops = this.lootDrops.filter((drop) => {
        if (drop.collected || pruned < 8) {
          this.scene.remove(drop.mesh);
          pruned += 1;
          return false;
        }
        return true;
      });
    }

    // Drop bot's loot on the ground
    const ly = groundHeightAt(bot.position.x, bot.position.z, this.mapId);
    this.createLootDrop('weapon', new THREE.Vector3(bot.position.x, ly, bot.position.z), bot.weaponId);
    this.createLootDrop('medkit', new THREE.Vector3(bot.position.x + 0.8, ly, bot.position.z + 0.4));
    if (Math.random() < 0.45) {
      this.createLootDrop('grenade', new THREE.Vector3(bot.position.x - 0.7, ly, bot.position.z + 0.5));
    }

    if (byPlayer) {
      this.kills += 1;
      if (isHeadshot) this.headshots += 1;
      this.matchCash += 450 + (isHeadshot ? 150 : 0);
      this.comboCount += 1;
      this.comboResetTimer = 5.5;
      if (this.comboCount >= 2) {
        this.comboLabel =
          this.comboCount === 2
            ? 'DOUBLE KILL!'
            : this.comboCount === 3
            ? 'TRIPLE KILL!'
            : this.comboCount === 4
            ? 'LIÊN SÁT x4!'
            : `HUYỀN THOẠI x${this.comboCount}!`;
        soundEngine.playComboKill(this.comboCount);
      } else {
        this.comboLabel = null;
      }
      // Character perk: Khang Bão Táp heals EP/HP on kill
      if (this.selectedCharId === 'striker') {
        this.ep = Math.min(this.maxEp, this.ep + 25);
        this.hp = Math.min(this.maxHp, this.hp + 20);
      }
      // Swarm survival sustain in 1v500: restore HP/EP & reserve ammo on kill
      if (this.activeTeamBSize >= 100) {
        this.hp = Math.min(this.maxHp, this.hp + 22);
        this.ep = Math.min(this.maxEp, this.ep + 20);
        const activeSlotObj = this.slots[this.activeSlot];
        if (activeSlotObj && !WEAPONS[activeSlotObj.id].isMelee) {
          activeSlotObj.ammoReserve += 24;
        }
      }
    }

    this.pushKillFeed({
      id: this.nextIdCounter++,
      killer: killerName,
      victim: bot.name,
      weapon: weaponName,
      headshot: isHeadshot,
      isPlayerInvolved: byPlayer || bot.teamId === 0,
      timestamp: Date.now(),
    });

    this.refillEnemyWaveIfNeeded();
    this.checkVictoryCondition();
  }

  private refillEnemyWaveIfNeeded() {
    if (this.pendingEnemyReserves <= 0 || this.phase !== 'combat') return;
    let aliveEnemies = 0;
    for (const b of this.bots) {
      if (b.alive && b.teamId !== 0) aliveEnemies += 1;
    }
    let guard = 0;
    while (aliveEnemies < this.maxActiveEnemies && this.pendingEnemyReserves > 0 && guard < 8) {
      const deadBot = this.bots.find((b) => !b.alive && b.teamId !== 0);
      if (!deadBot) break;
      guard += 1;
      this.pendingEnemyReserves -= 1;
      this.enemyReserveSpawnIdx += 1;
      aliveEnemies += 1;

      // Spawn reinforcement parachuting into safe zone at least 26m away from player
      let sx = 0;
      let sz = 0;
      for (let attempt = 0; attempt < 6; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = (0.42 + Math.random() * 0.4) * Math.min(this.zoneRadius, 118);
        sx = THREE.MathUtils.clamp(this.zoneCenter.x + Math.cos(ang) * rad, -ISLAND_RADIUS + 14, ISLAND_RADIUS - 14);
        sz = THREE.MathUtils.clamp(this.zoneCenter.y + Math.sin(ang) * rad, -ISLAND_RADIUS + 14, ISLAND_RADIUS - 14);
        if (Math.hypot(sx - this.playerPos.x, sz - this.playerPos.z) >= 26) break;
      }

      const startY = 24 + Math.random() * 10;
      deadBot.alive = true;
      deadBot.hp = 135;
      deadBot.maxHp = 135;
      deadBot.isHealing = false;
      deadBot.healTimer = 0;
      deadBot.medkits = 1;
      deadBot.spottedPlayer = false;
      deadBot.playerMemoryTimer = 0;
      deadBot.hadLosLastFrame = false;
      deadBot.parachuting = true;
      deadBot.velocityY = -9.5;
      deadBot.position.set(sx, startY, sz);
      deadBot.moveTarget.set(
        THREE.MathUtils.clamp(sx + (Math.random() - 0.5) * 28, -ISLAND_RADIUS + 14, ISLAND_RADIUS - 14),
        0,
        THREE.MathUtils.clamp(sz + (Math.random() - 0.5) * 28, -ISLAND_RADIUS + 14, ISLAND_RADIUS - 14)
      );
      deadBot.repathTimer = 1.5 + Math.random() * 2;
      deadBot.name = `${BOT_NAMES[this.enemyReserveSpawnIdx % BOT_NAMES.length]} #${this.enemyReserveSpawnIdx + 1}`;
      deadBot.rig.parachuteGroup.visible = true;
      deadBot.rig.root.visible = true;
      deadBot.rig.root.position.copy(deadBot.position);
      deadBot.yaw = Math.atan2(this.playerPos.x - sx, this.playerPos.z - sz);
      deadBot.rig.root.rotation.y = deadBot.yaw;
    }
  }

  private checkVictoryCondition() {
    if (this.phase !== 'combat') return;
    const aliveEnemyBots = this.bots.filter((b) => b.alive && b.teamId !== 0).length;
    let aliveEnemyHumans = 0;
    for (const rp of this.remotePlayers.values()) {
      if (rp.alive && rp.teamId !== 0) aliveEnemyHumans += 1;
    }
    if (aliveEnemyBots === 0 && aliveEnemyHumans === 0 && this.pendingEnemyReserves === 0) {
      this.phase = 'victory';
      this.placement = 1;
      this.finalizeMatchRank(true);
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      soundEngine.playBooyah();
      this.emitHud();
    }
  }

  private finalizeMatchRank(isVictory: boolean) {
    if (this.rankFinalized) return;
    this.rankFinalized = true;
    if (this.queueType !== 'ranked') {
      this.lastRankDelta = 0;
      return;
    }
    const delta = computeRankDelta(this.placement, this.teamMode, this.kills, this.headshots, isVictory);
    this.lastRankDelta = delta;
    this.rankPoints = Math.max(0, this.rankPoints + delta);
    saveRankPoints(this.rankPoints);
  }

  private spawnHeadshotEffect(pos: THREE.Vector3) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.24, 18), ringMat);
    ring.lookAt(this.camera.position);
    group.add(ring);

    const sparks: { mesh: THREE.Mesh; vel: THREE.Vector3 }[] = [];
    const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.16);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xef4444 : 0xfacc15,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      const theta = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      const up = 1.6 + Math.random() * 3.0;
      const spd = 3.2 + Math.random() * 3.5;
      const vel = new THREE.Vector3(Math.cos(theta) * spd, up, Math.sin(theta) * spd);
      mesh.lookAt(vel);
      group.add(mesh);
      sparks.push({ mesh, vel });
    }

    this.scene.add(group);
    this.headshotBursts.push({ group, ring, sparks, life: 0.42, maxLife: 0.42 });
  }

  private damageGlooWall(glooId: number, dmg: number) {
    const idx = this.world.glooColliders.findIndex((g) => g.id === glooId);
    if (idx === -1) return;
    const gloo = this.world.glooColliders[idx];
    gloo.hp -= dmg;
    if (gloo.hp <= 0) {
      this.scene.remove(gloo.mesh);
      this.world.glooColliders.splice(idx, 1);
    }
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.075 });
  }

  private pushKillFeed(item: KillFeedItem) {
    this.killFeed.unshift(item);
    if (this.killFeed.length > 4) this.killFeed.pop();
  }

  private setAnnouncement(text: string) {
    this.announcement = text;
    this.announcementTimer = 4.2;
  }

  private tick = () => {
    if (this.disposed) return;
    const dt = Math.min(0.05, this.clock.getDelta());

    this.updateScene(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateScene(dt: number) {
    const elapsed = this.clock.getElapsedTime();

    // Update muzzle light & tracers
    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0) this.muzzleLight.intensity = 0;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) {
        this.scene.remove(this.tracers[i].line);
        this.tracers[i].line.geometry.dispose();
        (this.tracers[i].line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.headshotBannerTimer > 0) {
      this.headshotBannerTimer -= dt;
      if (this.headshotBannerTimer <= 0) this.headshotBanner = null;
    }
    for (let i = this.headshotBursts.length - 1; i >= 0; i--) {
      const hb = this.headshotBursts[i];
      hb.life -= dt;
      if (hb.life <= 0) {
        this.scene.remove(hb.group);
        this.headshotBursts.splice(i, 1);
        continue;
      }
      const p = 1 - hb.life / hb.maxLife;
      const scale = 1 + p * 3.8;
      hb.ring.scale.setScalar(scale);
      hb.ring.lookAt(this.camera.position);
      (hb.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p * 1.15);
      for (const sp of hb.sparks) {
        sp.vel.y -= 9.8 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        (sp.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p * 1.1);
      }
    }
    if (this.announcementTimer > 0) {
      this.announcementTimer -= dt;
      if (this.announcementTimer <= 0) this.announcement = null;
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) {
        this.comboCount = 0;
        this.comboLabel = null;
      }
    }

    // Update active thrown grenades & explosion shockwaves
    for (let i = this.activeGrenades.length - 1; i >= 0; i--) {
      const g = this.activeGrenades[i];
      g.fuse -= dt;
      g.vel.y -= 18 * dt;
      g.pos.addScaledVector(g.vel, dt);
      const gy = groundHeightAt(g.pos.x, g.pos.z, this.mapId) + 0.14;
      if (g.pos.y <= gy) {
        g.pos.y = gy;
        g.vel.y *= -0.35;
        g.vel.x *= 0.65;
        g.vel.z *= 0.65;
      }
      g.mesh.position.copy(g.pos);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;
      if (g.fuse <= 0) {
        this.detonateGrenade(g.pos);
        this.scene.remove(g.mesh);
        this.activeGrenades.splice(i, 1);
      }
    }

    for (let i = this.explosionBursts.length - 1; i >= 0; i--) {
      const ex = this.explosionBursts[i];
      ex.life -= dt;
      if (ex.life <= 0) {
        this.scene.remove(ex.mesh);
        ex.mesh.geometry.dispose();
        (ex.mesh.material as THREE.Material).dispose();
        this.explosionBursts.splice(i, 1);
        continue;
      }
      const p = 1 - ex.life / ex.maxLife;
      ex.mesh.scale.setScalar(1 + p * 7.5);
      (ex.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - p));
    }

    // Periodic Tactical Airdrop ("Thùng Thính") during combat
    if (this.phase === 'combat' && !this.isDuelMatch && this.airdropCrates.length < 3) {
      this.airdropTimer -= dt;
      if (this.airdropTimer <= 0) {
        this.airdropTimer = 26;
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * Math.max(12, this.zoneRadius * 0.55);
        const ax = THREE.MathUtils.clamp(this.zoneCenter.x + Math.cos(ang) * rad, -ISLAND_RADIUS + 18, ISLAND_RADIUS - 18);
        const az = THREE.MathUtils.clamp(this.zoneCenter.y + Math.sin(ang) * rad, -ISLAND_RADIUS + 18, ISLAND_RADIUS - 18);
        const ay = groundHeightAt(ax, az, this.mapId);
        const crateMesh = createAirdropCrateModel();
        crateMesh.position.set(ax, ay, az);
        this.scene.add(crateMesh);
        this.airdropCrates.push({ mesh: crateMesh, pos: new THREE.Vector3(ax, ay, az), opened: false });
        this.setAnnouncement('THÙNG THÍNH ĐÃ RƠI XUỐNG ĐẢO — KIỂM TRA BẢN ĐỒ!');
      }
    }

    // Rotate loot drops gently
    for (const drop of this.lootDrops) {
      if (!drop.collected) {
        drop.mesh.rotation.y += dt * 1.4;
      }
    }

    // Animate Lv.7 dynamic weapon skins in both FPP and TPS/Lobby
    animateWeaponSkinGroup(this.fpsWeaponMesh, elapsed);
    animateWeaponSkinGroup(this.playerWeaponMesh, elapsed);

    if (this.phase === 'lobby') {
      if (this.fpsRig) this.fpsRig.root.visible = false;
      this.playerRig.root.rotation.y = Math.sin(elapsed * 0.35) * 0.35;
      _lookTarget.set(0, this.playerPos.y + 1.35, 14);
      _camOffset.set(Math.sin(elapsed * 0.2) * 0.65, this.playerPos.y + 1.85, 14 + 3.8);
      this.camera.position.lerp(_camOffset, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(_lookTarget);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 6, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.phase === 'plane') {
      if (this.fpsRig) this.fpsRig.root.visible = false;
      this.planeProgress += dt * 0.055;
      this.planePos.lerpVectors(this.planeStart, this.planeEnd, Math.min(1, this.planeProgress));
      this.planeGroup.position.copy(this.planePos);
      this.playerPos.copy(this.planePos);

      // Camera behind transport plane looking over the island
      _v1.subVectors(this.planeEnd, this.planeStart).normalize();
      _camOffset.copy(this.planePos).addScaledVector(_v1, -22).add(new THREE.Vector3(0, 8, 0));
      this.camera.position.lerp(_camOffset, 1 - Math.exp(-8 * dt));
      this.camera.lookAt(this.planePos.x, this.planePos.y - 6, this.planePos.z);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 68, 6, dt);
      this.camera.updateProjectionMatrix();

      if (this.planeProgress >= 0.92) {
        this.jumpFromPlane();
      }
    } else if (this.phase === 'parachute') {
      this.updateParachuteMovement(dt);
    } else if (this.phase === 'combat') {
      this.survivalSeconds += dt;
      this.updatePlayerCombat(dt);
    }

    if (this.phase === 'plane' || this.phase === 'parachute' || this.phase === 'combat') {
      this.updateZone(dt);
      this.updateBots(dt);
      if (this.isOnlineMatch) {
        this.updateRemotePlayers(dt);
        this.onlineStateAccum += dt;
        if (this.onlineStateAccum >= 0.05) {
          this.onlineStateAccum = 0;
          const activeId = this.getActiveWeaponId() ?? 'karambit';
          this.onlineCallbacks?.onState({
            uid: this.localUid,
            x: this.playerPos.x,
            y: this.playerPos.y,
            z: this.playerPos.z,
            yaw: this.playerYaw,
            pitch: this.cameraPitch,
            hp: Math.max(0, Math.ceil(this.hp)),
            maxHp: this.maxHp,
            alive: this.hp > 0,
            weaponId: activeId,
            weaponSkinId: this.weaponSkinId,
            isCrouching: this.isCrouching,
            isSprinting: this.isSprinting,
            isSliding: this.slideTimer > 0,
          });
        }
      }
    }

    // Periodic HUD sync (~20Hz)
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.05) {
      this.hudSyncAccum = 0;
      this.emitHud();
    }
  }

  private updateParachuteMovement(dt: number) {
    const moveFwd = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) + this.mobileMoveVec.y;
    const moveStrafe = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) + this.mobileMoveVec.x;

    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    const rightX = -Math.cos(this.playerYaw);
    const rightZ = Math.sin(this.playerYaw);

    const glideSpeed = 16;
    this.playerPos.x += (fwdX * moveFwd + rightX * moveStrafe) * glideSpeed * dt;
    this.playerPos.z += (fwdZ * moveFwd + rightZ * moveStrafe) * glideSpeed * dt;
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -ISLAND_RADIUS + 8, ISLAND_RADIUS - 8);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -ISLAND_RADIUS + 8, ISLAND_RADIUS - 8);

    this.playerPos.y += this.playerVelY * dt;
    const floorY = groundHeightAt(this.playerPos.x, this.playerPos.z, this.mapId);
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVelY = 0;
      this.playerGrounded = true;
      this.playerRig.parachuteGroup.visible = false;
      this.planeGroup.visible = false;
      this.phase = 'combat';
      this.setAnnouncement('ĐÃ TIẾP ĐẤT — NHẶT VŨ KHÍ VÀ SINH TỒN!');
      this.emitHud();
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.updateThirdPersonCamera(dt, 4.6, 2.2, 68);
  }

  private detonateGrenade(pos: THREE.Vector3) {
    soundEngine.playExplosion();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
    );
    sphere.position.copy(pos);
    this.scene.add(sphere);
    this.explosionBursts.push({ mesh: sphere, life: 0.38, maxLife: 0.38 });

    const blastRadius = 9.0;
    for (const bot of this.bots) {
      if (!bot.alive || bot.teamId === 0) continue;
      const dist = bot.position.distanceTo(pos);
      if (dist <= blastRadius) {
        const falloff = 1 - (dist / blastRadius) * 0.6;
        const dmg = Math.round(160 * falloff);
        this.applyDamageToBot(bot, dmg, false, 1, 'Lựu Đạn Nổ', bot.position.clone().setY(bot.position.y + 1.1));
      }
    }

    if (this.isOnlineMatch) {
      for (const rp of this.remotePlayers.values()) {
        if (!rp.alive || rp.teamId === 0) continue;
        const dist = rp.pos.distanceTo(pos);
        if (dist <= blastRadius) {
          const falloff = 1 - (dist / blastRadius) * 0.6;
          const dmg = Math.round(160 * falloff);
          const hitPos = rp.pos.clone().setY(rp.pos.y + 1.1);
          this.applyRemoteHitVisual(rp, dmg, false, hitPos, false);
          this.onlineCallbacks?.onFire({
            weaponId: 'scar',
            from: [pos.x, pos.y + 0.3, pos.z],
            to: [hitPos.x, hitPos.y, hitPos.z],
            targetUid: rp.uid,
            damage: dmg,
            headshot: false,
            weaponName: 'Lựu Đạn Nổ',
          });
        }
      }
    }

    for (let i = this.world.glooColliders.length - 1; i >= 0; i--) {
      const gloo = this.world.glooColliders[i];
      const gd = Math.hypot(gloo.x - pos.x, gloo.z - pos.z);
      if (gd < 6.0) {
        this.damageGlooWall(gloo.id, 300);
      }
    }
  }

  private updatePlayerCombat(dt: number) {
    const preset = CHARACTER_PRESETS.find((c) => c.id === this.selectedCharId) || CHARACTER_PRESETS[0];

    // Cooldowns & Timers
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.slideCooldown > 0) this.slideCooldown -= dt;
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      if (this.slideTimer === 0) this.isCrouching = false;
    }
    if (this.inspectTimer > 0) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
    }
    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 14, dt);
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, this.isAds ? 1 : 0, 16, dt);

    // Reloading
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const slot = this.slots[this.activeSlot];
        if (slot) {
          const spec = WEAPONS[slot.id];
          const needed = spec.magSize - slot.ammoInMag;
          const take = Math.min(needed, slot.ammoReserve);
          slot.ammoInMag += take;
          slot.ammoReserve -= take;
        }
      }
    }

    // Healing
    if (this.isHealing) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.isHealing = false;
        if (this.medkits > 0) {
          this.medkits -= 1;
          const healAmount = this.selectedCharId === 'medic' ? 105 : 80;
          this.hp = Math.min(this.maxHp, this.hp + healAmount);
          soundEngine.playHealComplete();
        }
      }
    }

    // EP passive conversion to HP
    if (this.ep > 0 && this.hp < this.maxHp) {
      const convert = Math.min(this.ep, 2.5 * dt, this.maxHp - this.hp);
      this.ep -= convert;
      this.hp += convert;
    }

    // Continuous auto-fire
    const activeId = this.getActiveWeaponId();
    if (this.isFiring && activeId && WEAPONS[activeId].auto) {
      this.tryPlayerShoot();
    }

    // Movement
    const moveFwd = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) + this.mobileMoveVec.y;
    const moveStrafe = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) + this.mobileMoveVec.x;

    const wantsMove = Math.abs(moveFwd) > 0.05 || Math.abs(moveStrafe) > 0.05;
    this.isSprinting = wantsMove && (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || moveFwd > 0.85) && !this.isAds && !this.isCrouching && this.slideTimer <= 0;

    const assassinMeleeSpeed =
      this.selectedCharId === 'assassin' && activeId && WEAPONS[activeId].isMelee ? 1.16 : 1.0;
    let speed =
      6.2 *
      preset.speedBonus *
      assassinMeleeSpeed *
      (activeId && WEAPONS[activeId].moveSpeedBonus ? WEAPONS[activeId].moveSpeedBonus! : 1);
    if (this.slideTimer > 0) speed *= 1.85;
    else if (this.isCrouching) speed *= 0.56;
    else if (this.isAds) speed *= 0.65;
    else if (this.isSprinting) speed *= 1.38;
    if (this.isHealing) speed *= 0.45;

    // Melee swing / Inspect animation on third-person rig arms
    if (this.meleeSwingTimer > 0) {
      this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);
      const swingP = Math.sin((this.meleeSwingTimer / 0.26) * Math.PI);
      this.playerRig.rightArm.rotation.x = -swingP * 1.15;
      this.playerRig.rightArm.rotation.y = swingP * 0.85;
    } else if (this.inspectTimer > 0) {
      const p = 1 - this.inspectTimer / this.inspectDuration;
      const sway = Math.sin(p * Math.PI * 2);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, -0.55, 12, dt);
      this.playerRig.rightArm.rotation.y = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.y, 0.45 + sway * 0.35, 12, dt);
    } else {
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 16, dt);
      this.playerRig.rightArm.rotation.y = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.y, 0, 16, dt);
    }

    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    const rightX = -Math.cos(this.playerYaw);
    const rightZ = Math.sin(this.playerYaw);

    if (this.slideTimer > 0) {
      _v1.copy(this.slideDir);
    } else {
      _v1.set(fwdX * moveFwd + rightX * moveStrafe, 0, fwdZ * moveFwd + rightZ * moveStrafe);
      if (_v1.lengthSq() > 1) _v1.normalize();
    }

    const nextX = this.playerPos.x + _v1.x * speed * dt;
    const nextZ = this.playerPos.z + _v1.z * speed * dt;
    const resolved = this.resolveCollisions(nextX, nextZ, this.playerPos.y, 0.45);
    this.playerPos.x = THREE.MathUtils.clamp(resolved.x, -ISLAND_RADIUS + 4, ISLAND_RADIUS - 4);
    this.playerPos.z = THREE.MathUtils.clamp(resolved.z, -ISLAND_RADIUS + 4, ISLAND_RADIUS - 4);

    // Gravity & Grounding
    this.playerVelY -= 19.5 * dt;
    this.playerPos.y += this.playerVelY * dt;
    const floorY = groundHeightAt(this.playerPos.x, this.playerPos.z, this.mapId);
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVelY = 0;
      this.playerGrounded = true;
    }

    // Character animation
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    const targetCrouchY = this.slideTimer > 0 ? -0.48 : this.isCrouching ? -0.32 : 0;
    this.playerRig.bodyGroup.position.y = THREE.MathUtils.damp(this.playerRig.bodyGroup.position.y, targetCrouchY, 12, dt);

    if (wantsMove && this.playerGrounded && this.slideTimer <= 0) {
      this.walkCycle += dt * (this.isSprinting ? 13 : 9);
      this.playerRig.leftLeg.rotation.x = Math.sin(this.walkCycle) * 0.58;
      this.playerRig.rightLeg.rotation.x = -Math.sin(this.walkCycle) * 0.58;
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, dt);
    }

    // Auto-loot nearby items (ammo, medkits, gloo, grenades, upgraded armor)
    for (const drop of this.lootDrops) {
      if (drop.collected) continue;
      if (drop.position.distanceTo(this.playerPos) < 2.2) {
        if (drop.type !== 'weapon' || !this.slots[0] || !this.slots[1] || !this.slots[2]) {
          this.collectLootDrop(drop, false);
        }
      }
    }
    for (const crate of this.airdropCrates) {
      if (!crate.opened && crate.pos.distanceTo(this.playerPos) < 2.4) {
        this.openAirdropCrate(crate);
      }
    }

    // Auto-Aim assist (smoothly locks onto visible enemies near the crosshair)
    this.updateAutoAim(dt);

    // Camera & Viewmodel update (FPP vs TPS)
    const spec = activeId ? WEAPONS[activeId] : null;
    const baseFov = this.cameraMode === 'fpp' ? 74 : 63;
    const sprintFov = this.cameraMode === 'fpp' ? 80 : 69;
    const targetFov = spec
      ? THREE.MathUtils.lerp(this.isSprinting ? sprintFov : baseFov, spec.adsFov, this.adsBlend)
      : baseFov;

    if (this.cameraMode === 'fpp') {
      this.playerRig.root.visible = false;
      this.updateFirstPersonCameraAndViewmodel(dt, wantsMove, activeId, targetFov);
    } else {
      this.playerRig.root.visible = true;
      if (this.fpsRig) this.fpsRig.root.visible = false;
      const dist = THREE.MathUtils.lerp(3.25, 1.75, this.adsBlend);
      const height = this.slideTimer > 0 ? 1.18 : this.isCrouching ? 1.48 : 1.78;
      this.updateThirdPersonCamera(dt, dist, height, targetFov);
    }

    // Auto-Fire when crosshair is directly aimed on a visible enemy
    this.tryAutoFireOnTarget();
  }

  private updateAutoAim(dt: number) {
    if (!this.mobileMode || !this.settings.autoAim || this.phase !== 'combat' || this.inspectTimer > 0 || this.isHealing) {
      return;
    }
    const activeId = this.getActiveWeaponId();
    const spec = activeId ? WEAPONS[activeId] : null;
    const maxRange = spec?.isMelee ? 7.5 : Math.min(115, spec?.range ?? 95);
    const minDot = this.isAds || this.isFiring ? 0.88 : 0.92;

    const eyeY = this.playerPos.y + (this.slideTimer > 0 ? 1.02 : this.isCrouching ? 1.24 : 1.62);
    const originX = this.playerPos.x;
    const originY = eyeY;
    const originZ = this.playerPos.z;

    const cosP = Math.cos(this.cameraPitch);
    const fwdX = Math.sin(this.playerYaw) * cosP;
    const fwdY = -Math.sin(this.cameraPitch);
    const fwdZ = Math.cos(this.playerYaw) * cosP;

    const glooMeshes = this.world.glooColliders.map((g) => g.mesh);
    const aimOffsetY = this.isAds ? 1.54 : 1.38;

    let bestScore = -Infinity;
    let bestTarget: THREE.Vector3 | null = null;

    const evaluateCandidate = (px: number, py: number, pz: number) => {
      const tx = px;
      const ty = py + aimOffsetY;
      const tz = pz;
      const dx = tx - originX;
      const dy = ty - originY;
      const dz = tz - originZ;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.4 || dist > maxRange) return;

      const ndx = dx / dist;
      const ndy = dy / dist;
      const ndz = dz / dist;
      const dot = ndx * fwdX + ndy * fwdY + ndz * fwdZ;
      if (dot < minDot) return;

      // Line-of-sight verification
      _rayOrigin.set(originX, originY, originZ);
      _rayDir.set(ndx, ndy, ndz);
      this.raycaster.set(_rayOrigin, _rayDir);
      this.raycaster.far = dist;
      const wallHits = this.raycaster.intersectObjects([...this.world.raycastMeshes, ...glooMeshes], true);
      if (wallHits.length > 0 && wallHits[0].distance < dist - 0.65) return;

      const score = dot * 10 - dist * 0.008;
      if (score > bestScore) {
        bestScore = score;
        bestTarget = _v3.set(tx, ty, tz).clone();
      }
    };

    for (const bot of this.bots) {
      if (!bot.alive || bot.parachuting || bot.teamId === 0) continue;
      evaluateCandidate(bot.position.x, bot.position.y, bot.position.z);
    }
    for (const rp of this.remotePlayers.values()) {
      if (!rp.alive || rp.teamId === 0) continue;
      evaluateCandidate(rp.pos.x, rp.pos.y, rp.pos.z);
    }

    if (!bestTarget) return;
    const tPos = bestTarget as THREE.Vector3;
    const dx = tPos.x - originX;
    const dy = tPos.y - originY;
    const dz = tPos.z - originZ;
    const dist3D = Math.max(0.01, Math.hypot(dx, dy, dz));
    const desiredYaw = Math.atan2(dx, dz);
    const desiredPitch = -Math.asin(THREE.MathUtils.clamp(dy / dist3D, -0.92, 0.92));

    const yawDiff = Math.atan2(Math.sin(desiredYaw - this.playerYaw), Math.cos(desiredYaw - this.playerYaw));
    const pitchDiff = desiredPitch - this.cameraPitch;
    const strength = THREE.MathUtils.clamp(this.settings.autoAimStrength, 0.3, 1.0);
    const pullSpeed = (this.isAds || this.isFiring ? 11.5 : 6.2) * strength;
    const alpha = 1 - Math.exp(-pullSpeed * dt);

    this.playerYaw += yawDiff * alpha;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + pitchDiff * alpha, -0.65, 0.78);
  }

  private tryAutoFireOnTarget() {
    if (
      !this.mobileMode ||
      !this.settings.autoFireOnTarget ||
      this.phase !== 'combat' ||
      this.fireCooldown > 0 ||
      this.isReloading ||
      this.isHealing
    ) {
      return;
    }
    const slot = this.slots[this.activeSlot];
    if (!slot) return;
    const spec = WEAPONS[slot.id];

    if (spec.isMelee) {
      const fwdX = Math.sin(this.playerYaw);
      const fwdZ = Math.cos(this.playerYaw);
      for (const bot of this.bots) {
        if (!bot.alive || bot.teamId === 0) continue;
        const dx = bot.position.x - this.playerPos.x;
        const dz = bot.position.z - this.playerPos.z;
        const dy = Math.abs(bot.position.y - this.playerPos.y);
        const dist = Math.hypot(dx, dz);
        if (dy <= 2.2 && dist <= spec.range) {
          const dot = dist > 0.01 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1;
          if (dot > 0.72) {
            this.tryPlayerShoot();
            return;
          }
        }
      }
      for (const rp of this.remotePlayers.values()) {
        if (!rp.alive || rp.teamId === 0) continue;
        const dx = rp.pos.x - this.playerPos.x;
        const dz = rp.pos.z - this.playerPos.z;
        const dy = Math.abs(rp.pos.y - this.playerPos.y);
        const dist = Math.hypot(dx, dz);
        if (dy <= 2.2 && dist <= spec.range) {
          const dot = dist > 0.01 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1;
          if (dot > 0.72) {
            this.tryPlayerShoot();
            return;
          }
        }
      }
      return;
    }

    if (slot.ammoInMag <= 0) return;

    const actorHitMeshes: THREE.Object3D[] = [];
    for (const bot of this.bots) {
      if (bot.alive && bot.teamId !== 0) {
        actorHitMeshes.push(bot.rig.headHitMesh, bot.rig.bodyHitMesh);
      }
    }
    for (const rp of this.remotePlayers.values()) {
      if (rp.alive && rp.teamId !== 0) {
        actorHitMeshes.push(rp.rig.headHitMesh, rp.rig.bodyHitMesh);
      }
    }
    if (actorHitMeshes.length === 0) return;

    this.camera.updateMatrixWorld();
    _ndc.set(0, 0);
    this.raycaster.setFromCamera(_ndc, this.camera);
    this.raycaster.far = spec.range;

    const actorHits = this.raycaster.intersectObjects(actorHitMeshes, false);
    if (actorHits.length === 0) return;

    const glooMeshes = this.world.glooColliders.map((g) => g.mesh);
    const envHits = this.raycaster.intersectObjects([...this.world.raycastMeshes, ...glooMeshes], true);
    const envDist = envHits.length > 0 ? envHits[0].distance : spec.range;

    if (actorHits[0].distance < envDist) {
      this.tryPlayerShoot();
    }
  }

  private updateFirstPersonCameraAndViewmodel(
    dt: number,
    wantsMove: boolean,
    activeId: WeaponId | null,
    targetFov: number
  ) {
    const eyeHeight = this.slideTimer > 0 ? 1.02 : this.isCrouching ? 1.24 : 1.62;
    const sinY = Math.sin(this.playerYaw);
    const cosY = Math.cos(this.playerYaw);
    const cosP = Math.cos(this.cameraPitch);
    const sinP = -Math.sin(this.cameraPitch);

    this.camera.position.set(this.playerPos.x, this.playerPos.y + eyeHeight, this.playerPos.z);
    _lookTarget.set(
      this.camera.position.x + sinY * cosP * 14,
      this.camera.position.y + sinP * 14,
      this.camera.position.z + cosY * cosP * 14
    );
    this.camera.lookAt(_lookTarget);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 15, dt);
    this.camera.updateProjectionMatrix();

    if (!this.fpsRig) return;

    const isSniperScoped = (activeId === 'awm' || activeId === 'barrett' || activeId === 'svd') && this.adsBlend > 0.72;
    this.fpsRig.root.visible = !isSniperScoped;

    const pivot = this.fpsRig.weaponPivot;
    const holder = this.fpsRig.weaponHolder;
    const leftArm = this.fpsRig.leftArm;
    const rightArm = this.fpsRig.rightArm;
    const spec = activeId ? WEAPONS[activeId] : null;

    if (this.karambitPulloutTimer > 0) {
      this.karambitPulloutTimer = Math.max(0, this.karambitPulloutTimer - dt);
    }

    // Reset per-frame local transforms for arms & weaponHolder
    holder.position.set(0, 0, 0);
    holder.rotation.order = 'YXZ';
    holder.rotation.set(0, Math.PI, 0);
    rightArm.position.set(0, 0, 0);
    rightArm.rotation.set(0, 0, 0);
    if (spec?.isMelee) {
      // Tuck off-hand cleanly out of weapon center when holding one-handed melee
      leftArm.position.set(-0.08, -0.18, 0.15);
      leftArm.rotation.set(-0.22, 0.25, 0.15);
    } else {
      leftArm.position.set(0, 0, 0);
      leftArm.rotation.set(0, 0, 0);
    }

    // 1. Base Hip-Fire vs ADS Aim Target Pose
    const hipX = activeId === 'karambit' ? 0.22 : spec?.isMelee ? 0.24 : 0.25;
    const hipY = activeId === 'karambit' ? -0.19 : spec?.isMelee ? -0.22 : -0.21;
    const hipZ = activeId === 'karambit' ? -0.35 : spec?.isMelee ? -0.38 : -0.44;

    const adsY =
      activeId === 'minigun'
        ? -0.135
        : activeId === 'desert_eagle' || activeId === 'ump' || activeId === 'mp40'
        ? -0.095
        : activeId === 'p90'
        ? -0.145
        : -0.115;
    const adsZ = activeId === 'desert_eagle' ? -0.34 : -0.33;

    let tx = THREE.MathUtils.lerp(hipX, 0.0, this.adsBlend);
    let ty = THREE.MathUtils.lerp(hipY, adsY, this.adsBlend);
    let tz = THREE.MathUtils.lerp(hipZ, adsZ, this.adsBlend);
    let rx = activeId === 'karambit' ? 0.1 : 0;
    let ry = THREE.MathUtils.lerp(activeId === 'karambit' ? 0.26 : 0.04, 0.0, this.adsBlend);
    let rz = activeId === 'karambit' ? 0.34 : 0;

    // 2. Sprint / Slide Tilt
    if (this.isSprinting && this.adsBlend < 0.15 && this.inspectTimer <= 0 && !this.isReloading) {
      tx = 0.14;
      ty = -0.27;
      tz = -0.36;
      rx = -0.16;
      ry = 0.56;
      rz = 0.28;
    }

    // 3. Reload Tilt Animation
    if (this.isReloading) {
      const rp = Math.sin((this.reloadTimer / Math.max(0.1, this.reloadDuration)) * Math.PI);
      ty -= 0.16 * rp;
      rx -= 0.55 * rp;
      rz -= 0.36 * rp;
    }

    // 4. Melee Slash Arc in First-Person
    if (this.meleeSwingTimer > 0) {
      const sp = Math.sin((this.meleeSwingTimer / 0.26) * Math.PI);
      tx -= sp * 0.28;
      ty += sp * 0.08;
      tz -= sp * 0.12;
      rx -= sp * 0.85;
      ry += sp * 1.15;
      rz += sp * 0.65;
    }

    // 4b. Crisp single finger-ring pullout flip when drawing Karambit
    if (activeId === 'karambit' && this.karambitPulloutTimer > 0 && this.inspectTimer <= 0) {
      const kp = 1 - this.karambitPulloutTimer / 0.46;
      const flipAngle = (1 - Math.pow(1 - kp, 3)) * Math.PI * 2;
      const rDist = 0.065;
      holder.rotation.set(flipAngle, Math.PI, 0);
      holder.position.set(0, -rDist * Math.sin(flipAngle), rDist * (1 - Math.cos(flipAngle)));
      ry += Math.sin(kp * Math.PI) * 0.18;
      rz += Math.sin(kp * Math.PI) * 0.22;
    }

    // Reset dynamic weapon sub-part effects every frame
    const trailData = this.fpsWeaponMesh?.userData?.karambitTrail as
      | { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }
      | undefined;
    if (trailData) {
      trailData.mesh.visible = false;
      trailData.mat.opacity = 0;
    }
    const minigunBarrels = this.fpsWeaponMesh?.userData?.minigunBarrels as THREE.Group | undefined;
    if (minigunBarrels && activeId === 'minigun' && this.isFiring && this.inspectTimer <= 0) {
      minigunBarrels.rotation.z += dt * 24;
    }

    // 5. Weapon Inspect Animation ('V' key)
    if (this.inspectTimer > 0) {
      const p = Math.min(1, Math.max(0, 1 - this.inspectTimer / Math.max(0.1, this.inspectDuration)));
      const raiseEnv = Math.sin(Math.min(1, p * 5.2) * (Math.PI / 2)) * (p > 0.86 ? (1 - p) / 0.14 : 1);
      const isSpecial = this.inspectIsSpecial;

      if (activeId === 'karambit' && isSpecial) {
        // LV.7 KARAMBIT: "Vũ Điệu Huyết Long" — 4-stage ultra-cool dual-hand corkscrew + energy trail + infinity wrist-roll
        const exitEnv = p > 0.9 ? (1 - p) / 0.1 : 1;
        const enterEnv = Math.sin(Math.min(1, p / 0.08) * (Math.PI / 2));
        const poseEnv = enterEnv * exitEnv;

        tx = THREE.MathUtils.lerp(tx, 0.015, poseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.095, poseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.305, poseEnv);
        rx = THREE.MathUtils.lerp(rx, 0.16, poseEnv);
        ry = THREE.MathUtils.lerp(ry, 0.36, poseEnv);
        rz = THREE.MathUtils.lerp(rz, 0.42, poseEnv);

        if (trailData) {
          trailData.mesh.visible = true;
          trailData.mesh.rotation.x += dt * 16;
          trailData.mat.opacity = poseEnv * (0.48 + 0.32 * Math.sin(p * Math.PI * 10));
        }

        const rDist = 0.068;
        if (p < 0.28) {
          // Stage 1: Blazing 4.5-revolution finger-ring vortex spin -> reverse grip snap
          const t = p / 0.28;
          const smoothT = t * t * (3 - 2 * t);
          const spinAngle = smoothT * Math.PI * 9;
          holder.rotation.set(spinAngle, Math.PI, Math.sin(t * Math.PI) * 0.35);
          holder.position.set(0, -rDist * Math.sin(spinAngle), rDist * (1 - Math.cos(spinAngle)));

          rightArm.rotation.set(
            poseEnv * (0.16 + Math.sin(spinAngle) * 0.08),
            poseEnv * -0.14,
            poseEnv * (-0.28 + Math.cos(spinAngle) * 0.07)
          );
          rightArm.position.set(0, poseEnv * Math.sin(spinAngle) * 0.008, 0);
          leftArm.position.set(-0.08, -0.16 + 0.05 * t, 0.12);
          leftArm.rotation.set(-0.18 + 0.15 * t, 0.28, 0.18);
          this.camera.rotation.z += Math.sin(t * Math.PI) * 0.025;
        } else if (p < 0.56) {
          // Stage 2: High diagonal corkscrew toss across view + left hand reaches up to backhand-deflect!
          const u = (p - 0.28) / 0.28;
          const arc = Math.sin(u * Math.PI);
          const tossX = THREE.MathUtils.lerp(0.02, -0.18, Math.sin(u * Math.PI * 0.5)) * (1 - Math.max(0, u - 0.65) * 2.2);
          const tossY = 0.29 * arc;
          const tossZ = 0.04 * (1 - u) - 0.06 * arc;

          holder.position.set(tossX, tossY, tossZ);
          holder.rotation.set(Math.PI * 9 + u * Math.PI * 4.5, Math.PI + u * Math.PI * 2, u * Math.PI * 3);

          // Right hand flicks and stays poised; left hand rises dramatically to intercept at apex!
          const slapWindow = Math.sin(Math.max(0, Math.min(1, (u - 0.32) / 0.45)) * Math.PI);
          rightArm.position.set(0.02 * arc, -0.04 * arc, 0.02 * arc);
          rightArm.rotation.set(0.18 - 0.32 * arc, -0.12, -0.26 + 0.16 * arc);

          leftArm.position.set(-0.02 + 0.08 * slapWindow, -0.09 + 0.16 * slapWindow, 0.04 - 0.09 * slapWindow);
          leftArm.rotation.set(0.18 * slapWindow, 0.38 * slapWindow, -0.35 * slapWindow);

          this.camera.rotation.x += arc * 0.03;
          this.camera.rotation.z -= arc * 0.028;
        } else if (p < 0.8) {
          // Stage 3: Up-close figure-8 infinity wrist-roll right in front of the camera
          const w = (p - 0.56) / 0.24;
          const inf = Math.sin(w * Math.PI * 2);
          tx = THREE.MathUtils.lerp(tx, -0.015, poseEnv);
          ty = THREE.MathUtils.lerp(ty, -0.07, poseEnv);
          tz = THREE.MathUtils.lerp(tz, -0.255, poseEnv);
          ry = THREE.MathUtils.lerp(ry, 0.12 + inf * 0.55, poseEnv);
          rz = THREE.MathUtils.lerp(rz, 0.55 + Math.cos(w * Math.PI * 2) * 0.38, poseEnv);

          const rollAngle = w * Math.PI * 4;
          holder.rotation.set(rollAngle, Math.PI + Math.sin(w * Math.PI * 2) * 0.45, Math.sin(w * Math.PI) * 0.4);
          holder.position.set(inf * 0.03, -rDist * Math.sin(rollAngle) * 0.65, rDist * (1 - Math.cos(rollAngle)) * 0.65);

          rightArm.position.set(inf * 0.015, 0.01, -0.02);
          rightArm.rotation.set(0.14, -0.08 + inf * 0.14, -0.2 + Math.cos(w * Math.PI * 2) * 0.12);
          leftArm.position.set(-0.07, -0.17, 0.14);
          leftArm.rotation.set(-0.2, 0.25, 0.15);
          this.camera.rotation.z += inf * 0.018;
        } else {
          // Stage 4: Crisp reverse-grip catch recoil + micro-slash flourish & lock snap
          const c = (p - 0.8) / 0.2;
          const catchDip = Math.sin(Math.min(1, c / 0.35) * Math.PI);
          const slashCurve = Math.sin(Math.max(0, Math.min(1, (c - 0.28) / 0.52)) * Math.PI);
          tx -= 0.08 * slashCurve;
          ty -= 0.05 * catchDip;
          rx -= 0.22 * catchDip + 0.18 * slashCurve;
          ry += 0.36 * slashCurve;

          const finishSpin = Math.min(1, c / 0.65) * Math.PI * 2;
          holder.rotation.set(finishSpin, Math.PI, 0);
          holder.position.set(0, -rDist * Math.sin(finishSpin), rDist * (1 - Math.cos(finishSpin)));
          rightArm.position.set(-0.02 * slashCurve, -0.02 * catchDip, 0);
          rightArm.rotation.set(poseEnv * (0.12 - 0.18 * catchDip), poseEnv * -0.1, poseEnv * -0.24);
          this.camera.rotation.x -= catchDip * 0.018;
        }
      } else if (activeId === 'karambit') {
        // Standard Karambit inspect: finger-ring spin -> upward mid-air toss & flip -> tactile catch
        const exitEnv = p > 0.88 ? (1 - p) / 0.12 : 1;
        const enterEnv = Math.sin(Math.min(1, p / 0.1) * (Math.PI / 2));
        const poseEnv = enterEnv * exitEnv;

        tx = THREE.MathUtils.lerp(tx, 0.04, poseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.105, poseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.32, poseEnv);
        rx = THREE.MathUtils.lerp(rx, 0.14, poseEnv);
        ry = THREE.MathUtils.lerp(ry, 0.34, poseEnv);
        rz = THREE.MathUtils.lerp(rz, 0.48, poseEnv);

        if (trailData) {
          trailData.mesh.visible = true;
          trailData.mesh.rotation.x += dt * 11;
          trailData.mat.opacity = poseEnv * 0.26;
        }

        const rDist = 0.065;
        if (p < 0.42) {
          const t = p / 0.42;
          const smoothT = t * t * (3 - 2 * t);
          const spinAngle = smoothT * Math.PI * 5;
          holder.rotation.set(spinAngle, Math.PI, 0);
          holder.position.set(0, -rDist * Math.sin(spinAngle), rDist * (1 - Math.cos(spinAngle)));

          rightArm.rotation.set(
            poseEnv * (0.12 + Math.sin(spinAngle) * 0.06),
            poseEnv * -0.12,
            poseEnv * (-0.24 + Math.cos(spinAngle) * 0.045)
          );
          rightArm.position.set(0, poseEnv * Math.sin(spinAngle) * 0.005, 0);
        } else if (p < 0.76) {
          const u = (p - 0.42) / 0.34;
          const arc = Math.sin(u * Math.PI);
          const releaseZ = rDist * 2;
          const tossX = -0.025 * arc;
          const tossY = 0.25 * arc;
          const tossZ = THREE.MathUtils.lerp(releaseZ, 0, u) - 0.04 * arc;

          holder.position.set(tossX, tossY, tossZ);
          holder.rotation.set(Math.PI * 5 + u * Math.PI * 3, Math.PI, u * Math.PI * 2);

          const flickUp = u < 0.18 ? Math.sin((u / 0.18) * Math.PI) * 0.035 : 0;
          rightArm.position.set(0, flickUp - 0.032 * arc, 0.015 * arc);
          rightArm.rotation.set(0.18 - 0.28 * arc, -0.1, -0.26 + 0.14 * arc);
          this.camera.rotation.x += arc * 0.022;
        } else {
          const c = (p - 0.76) / 0.24;
          const catchDip = Math.sin(Math.min(1, c / 0.35) * Math.PI);
          ty -= 0.045 * catchDip;
          rx -= 0.15 * catchDip;

          const finishT = Math.min(1, Math.max(0, (c - 0.18) / 0.52));
          const spinAngle = (0.5 - 0.5 * Math.cos(finishT * Math.PI)) * Math.PI * 2;
          holder.rotation.set(spinAngle, Math.PI, 0);
          holder.position.set(0, -rDist * Math.sin(spinAngle), rDist * (1 - Math.cos(spinAngle)));

          rightArm.position.set(0, -0.018 * catchDip, 0);
          rightArm.rotation.set(
            poseEnv * (0.12 - 0.14 * catchDip),
            poseEnv * -0.1,
            poseEnv * -0.22
          );
          this.camera.rotation.x -= catchDip * 0.014;
        }
      } else if (isSpecial && activeId === 'katana') {
        // LV.7 KATANA: Iaido horizontal draw sweep -> reverse one-handed wrist twirl -> blade glint showcase
        tx = THREE.MathUtils.lerp(tx, 0.0, raiseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.09, raiseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.31, raiseEnv);
        if (p < 0.32) {
          const t = p / 0.32;
          const sweep = Math.sin(t * Math.PI * 0.5);
          tx -= 0.16 * sweep;
          ry += 1.25 * sweep;
          rz -= 0.55 * sweep;
          leftArm.position.set(0.05 * sweep, 0.03 * sweep, -0.08 * sweep);
          leftArm.rotation.set(0.12, 0.35 * sweep, -0.2);
        } else if (p < 0.72) {
          const u = (p - 0.32) / 0.4;
          const twirl = u * Math.PI * 2;
          holder.rotation.set(0, Math.PI + twirl * 0.25, twirl);
          ry += 0.95 - u * 0.65;
          rx += 0.24 * Math.sin(u * Math.PI);
          leftArm.position.set(-0.06, -0.14, 0.12);
          leftArm.rotation.set(-0.18, 0.2, 0.14);
        } else {
          const c = (p - 0.72) / 0.28;
          const snap = Math.sin(c * Math.PI);
          ry += 0.3 * (1 - c);
          rz += 0.75 * snap;
          rx -= 0.18 * snap;
          this.camera.rotation.z -= snap * 0.018;
        }
      } else if (isSpecial && (activeId === 'machete' || activeId === 'pan')) {
        // LV.7 MACHETE (720° heavy chopper flip) / PAN (360° shield spin + left-hand clang)
        tx = THREE.MathUtils.lerp(tx, 0.02, raiseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.1, raiseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.32, raiseEnv);
        if (activeId === 'pan') {
          const spin = p < 0.48 ? (p / 0.48) * Math.PI * 2 : Math.PI * 2;
          holder.rotation.set(0, Math.PI, spin);
          ry += raiseEnv * 0.35;
          rx += raiseEnv * 0.25;
          if (p >= 0.48 && p < 0.85) {
            const tap = Math.sin(((p - 0.48) / 0.37) * Math.PI * 2);
            const tapEnv = Math.max(0, tap);
            leftArm.position.set(0.08 * tapEnv, 0.06 * tapEnv, -0.1 * tapEnv);
            leftArm.rotation.set(0.2 * tapEnv, 0.32 * tapEnv, -0.25 * tapEnv);
            tz += 0.02 * tapEnv;
          }
        } else {
          const flipT = Math.min(1, p / 0.68);
          const easeFlip = flipT * flipT * (3 - 2 * flipT);
          holder.rotation.set(easeFlip * Math.PI * 4, Math.PI, Math.sin(flipT * Math.PI) * 0.5);
          holder.position.set(0, 0.14 * Math.sin(flipT * Math.PI), 0);
          ry += raiseEnv * (0.55 + Math.sin(p * Math.PI) * 0.45);
          rx += raiseEnv * 0.22;
        }
      } else if (isSpecial && activeId === 'minigun') {
        // LV.7 MINIGUN: Dramatic 6-barrel cluster spin-up + turbine shake + left-hand drum slap
        if (minigunBarrels) {
          const spinRate = p < 0.78 ? 28 * Math.sin((p / 0.78) * Math.PI * 0.85 + 0.2) : 6;
          minigunBarrels.rotation.z += dt * spinRate;
        }
        const vib = p < 0.75 ? Math.sin(p * 65) * 0.005 : 0;
        tx = THREE.MathUtils.lerp(tx, 0.04 + vib, raiseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.15 + vib, raiseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.35, raiseEnv);
        ry += raiseEnv * (0.68 + Math.sin(p * Math.PI) * 0.28);
        rx += raiseEnv * 0.18;
        rz += raiseEnv * -0.18;
        const slap = p > 0.35 && p < 0.68 ? Math.sin(((p - 0.35) / 0.33) * Math.PI) : 0;
        leftArm.position.set(0.05 * slap, -0.05 * slap, 0.03 * slap);
        leftArm.rotation.set(-0.22 * slap, 0.3 * slap, 0);
        this.camera.rotation.z += vib * 1.4;
      } else if (isSpecial && activeId === 'desert_eagle') {
        // LV.7 DESERT EAGLE: 720° gunslinger trigger-guard spin + left-hand slide press-check
        tx = THREE.MathUtils.lerp(tx, 0.01, raiseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.105, raiseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.31, raiseEnv);
        if (p < 0.46) {
          const t = p / 0.46;
          const easeT = t * t * (3 - 2 * t);
          holder.rotation.set(easeT * Math.PI * 4, Math.PI, Math.sin(t * Math.PI) * 0.28);
          holder.position.set(0, 0.06 * Math.sin(t * Math.PI), 0);
          ry += raiseEnv * 0.35;
          rz += raiseEnv * 0.25;
        } else {
          const c = (p - 0.46) / 0.54;
          const check = Math.sin(c * Math.PI);
          ry += raiseEnv * 0.72 * Math.sin(c * Math.PI);
          rz += raiseEnv * -0.38 * check;
          rx += raiseEnv * 0.16;
          leftArm.position.set(0.07 * check, 0.05 * check, -0.08 * check);
          leftArm.rotation.set(0.18 * check, 0.28 * check, -0.22 * check);
        }
      } else if (isSpecial && (activeId === 'm1887' || activeId === 'spas12' || activeId === 'm1014')) {
        // LV.7 SHOTGUNS: M1887 Terminator 360° lever flip / SPAS12 & M1014 heavy pump + shell check
        tx = THREE.MathUtils.lerp(tx, 0.0, raiseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.115, raiseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.33, raiseEnv);
        if (activeId === 'm1887') {
          if (p < 0.5) {
            const t = p / 0.5;
            const flip = (t * t * (3 - 2 * t)) * Math.PI * 2;
            holder.rotation.set(flip, Math.PI, 0);
            holder.position.set(0, 0.08 * Math.sin(t * Math.PI), 0);
            rx += raiseEnv * 0.25;
            rightArm.rotation.set(0.22 * Math.sin(t * Math.PI), 0, -0.18 * Math.sin(t * Math.PI));
          } else {
            const c = (p - 0.5) / 0.5;
            const tilt = Math.sin(c * Math.PI);
            ry += raiseEnv * 0.75 * tilt;
            rz += raiseEnv * -0.45 * tilt;
            leftArm.position.set(0.04 * tilt, 0.04 * tilt, 0.06 * tilt);
          }
        } else {
          const tilt = Math.sin(p * Math.PI);
          ry += raiseEnv * (0.78 * tilt);
          rz += raiseEnv * (p < 0.5 ? 0.42 * tilt : -0.42 * tilt);
          rx += raiseEnv * 0.18;
          // Left hand rapid pump rack
          const pump = p > 0.35 && p < 0.78 ? Math.sin(((p - 0.35) / 0.43) * Math.PI * 2) : 0;
          leftArm.position.set(0.03 * tilt, 0.02 * tilt, 0.08 * pump);
          tz += 0.015 * Math.abs(pump);
        }
      } else if (isSpecial && (activeId === 'awm' || activeId === 'barrett' || activeId === 'svd')) {
        // LV.7 SNIPERS: Heavy bolt rack + close-up scope crystal inspection + sweeping long barrel showcase
        tx = THREE.MathUtils.lerp(tx, -0.01, raiseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.12, raiseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.34, raiseEnv);
        if (p < 0.38) {
          const t = p / 0.38;
          const bolt = Math.sin(t * Math.PI);
          ry += raiseEnv * 0.45 * bolt;
          rz += raiseEnv * -0.32 * bolt;
          leftArm.position.set(0.11 * bolt, 0.08 * bolt, 0.06 * bolt);
          leftArm.rotation.set(0.24 * bolt, -0.25 * bolt, -0.28 * bolt);
        } else if (p < 0.74) {
          const u = (p - 0.38) / 0.36;
          const scopeInspect = Math.sin(u * Math.PI);
          tx = THREE.MathUtils.lerp(tx, -0.03, scopeInspect * 0.7);
          ty = THREE.MathUtils.lerp(ty, -0.09, scopeInspect * 0.7);
          tz = THREE.MathUtils.lerp(tz, -0.26, scopeInspect * 0.7);
          ry += raiseEnv * (0.25 - 0.95 * scopeInspect);
          rz += raiseEnv * 0.48 * scopeInspect;
          rx += raiseEnv * 0.18 * scopeInspect;
        } else {
          const c = (p - 0.74) / 0.26;
          const settle = Math.sin(c * Math.PI);
          ry += raiseEnv * 0.35 * (1 - c);
          rx -= 0.1 * settle;
        }
      } else if (isSpecial && (activeId === 'mp40' || activeId === 'vector' || activeId === 'ump' || activeId === 'p90' || activeId === 'thompson')) {
        // LV.7 SMGs: Signature tactical flourish (P90 top-mag, Thompson drum-slap, Vector twin-twist, UMP/MP40 HK-slap)
        tx = THREE.MathUtils.lerp(tx, -0.01, raiseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.115, raiseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.32, raiseEnv);
        if (activeId === 'vector') {
          const twist = Math.sin(p * Math.PI * 2);
          holder.rotation.set(0, Math.PI, Math.sin(p * Math.PI) * 0.55);
          ry += raiseEnv * (0.85 * Math.sin(p * Math.PI));
          rz += raiseEnv * (0.65 * twist);
          rx += raiseEnv * 0.22;
        } else if (activeId === 'p90') {
          const lift = p > 0.28 && p < 0.72 ? Math.sin(((p - 0.28) / 0.44) * Math.PI) : 0;
          ry += raiseEnv * 0.65 * Math.sin(p * Math.PI);
          rz += raiseEnv * -0.52 * Math.sin(p * Math.PI);
          leftArm.position.set(0.06 * lift, 0.1 * lift, -0.03 * lift);
          leftArm.rotation.set(0.18 * lift, 0.24 * lift, -0.24 * lift);
        } else if (activeId === 'thompson') {
          const slap = p > 0.32 && p < 0.72 ? Math.sin(((p - 0.32) / 0.4) * Math.PI * 2) : 0;
          const slapPos = Math.max(0, slap);
          ry += raiseEnv * 0.78 * Math.sin(p * Math.PI);
          rz += raiseEnv * 0.38 * Math.sin(p * Math.PI);
          leftArm.position.set(0.05 * slapPos, -0.06 * slapPos, 0.04 * slapPos);
          leftArm.rotation.set(-0.22 * slapPos, 0.32 * slapPos, 0);
        } else {
          // UMP / MP40: 360° trigger-guard flip + HK slap!
          if (p < 0.42) {
            const t = p / 0.42;
            holder.rotation.set((t * t * (3 - 2 * t)) * Math.PI * 2, Math.PI, 0);
            ry += raiseEnv * 0.48 * Math.sin(t * Math.PI);
          } else {
            const c = (p - 0.42) / 0.58;
            const slap = Math.sin(c * Math.PI);
            ry += raiseEnv * 0.75 * slap;
            rz += raiseEnv * -0.42 * slap;
            const hit = c > 0.32 && c < 0.65 ? Math.sin(((c - 0.32) / 0.33) * Math.PI) : 0;
            leftArm.position.set(0.08 * hit, 0.09 * hit, -0.06 * hit);
            leftArm.rotation.set(0.22 * hit, 0.28 * hit, -0.26 * hit);
          }
        }
      } else if (isSpecial) {
        // LV.7 ASSAULT RIFLES (SCAR, AK47, M4A1, GROZA, FAMAS, WOODPECKER):
        // Mag pull check -> chamber tilt -> firm mag/charging-handle slap
        const isBullpup = activeId === 'groza' || activeId === 'famas';
        tx = THREE.MathUtils.lerp(tx, -0.02, raiseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.115, raiseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.32, raiseEnv);
        if (p < 0.36) {
          const t = p / 0.36;
          const pull = Math.sin(t * Math.PI);
          ry += raiseEnv * 0.72 * pull;
          rz += raiseEnv * 0.45 * pull;
          rx += raiseEnv * 0.16;
          leftArm.position.set(0.04 * pull, -0.09 * pull, (isBullpup ? 0.13 : 0.04) * pull);
          leftArm.rotation.set(-0.24 * pull, 0.28 * pull, 0.1 * pull);
        } else if (p < 0.72) {
          const u = (p - 0.36) / 0.36;
          const chamber = Math.sin(u * Math.PI);
          ry += raiseEnv * -0.78 * chamber;
          rz += raiseEnv * -0.52 * chamber;
          rx += raiseEnv * (0.22 + 0.1 * chamber);
          leftArm.position.set(0.06 * chamber, 0.05 * chamber, -0.02 * chamber);
        } else {
          const c = (p - 0.72) / 0.28;
          const rack = Math.sin(c * Math.PI);
          ry += raiseEnv * 0.38 * rack;
          rx -= 0.14 * rack;
          leftArm.position.set(0.09 * rack, 0.07 * rack, 0.05 * rack);
          leftArm.rotation.set(0.2 * rack, -0.15 * rack, -0.22 * rack);
          this.camera.rotation.x -= 0.012 * rack;
        }
      } else if (spec?.isMelee) {
        tx = THREE.MathUtils.lerp(tx, 0.02, raiseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.11, raiseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.34, raiseEnv);
        ry += raiseEnv * (0.65 + Math.sin(p * Math.PI * 2) * 0.65);
        rz += raiseEnv * (0.45 + p * Math.PI * 2);
        rx += raiseEnv * 0.28;
      } else {
        const inspectSpin = p < 0.5 ? Math.sin((p / 0.5) * Math.PI * 0.5) * 0.92 : Math.cos(((p - 0.5) / 0.5) * Math.PI) * -0.78;
        tx = THREE.MathUtils.lerp(tx, -0.03, raiseEnv);
        ty = THREE.MathUtils.lerp(ty, -0.13, raiseEnv);
        tz = THREE.MathUtils.lerp(tz, -0.35, raiseEnv);
        ry += raiseEnv * inspectSpin;
        rx += raiseEnv * (0.22 + Math.sin(p * Math.PI * 2) * 0.12);
        rz += raiseEnv * (0.34 * Math.sin(p * Math.PI * 2));
      }
    }

    // 6. Subtle Walking Bob + Recoil Kickback
    const bobScale = (wantsMove && this.playerGrounded ? 1 : 0.15) * (1 - this.adsBlend * 0.85);
    const bobT = wantsMove ? this.walkCycle : this.clock.getElapsedTime() * 1.8;
    const bobX = Math.cos(bobT * 0.5) * 0.012 * bobScale;
    const bobY = Math.abs(Math.sin(bobT)) * -0.014 * bobScale;
    const recoilKickZ = this.recoilOffset * (1 - this.adsBlend * 0.45) * 0.7;
    const recoilKickX = this.recoilOffset * 1.65;

    pivot.position.x = THREE.MathUtils.damp(pivot.position.x, tx + bobX, 18, dt);
    pivot.position.y = THREE.MathUtils.damp(pivot.position.y, ty + bobY, 18, dt);
    pivot.position.z = THREE.MathUtils.damp(pivot.position.z, tz + recoilKickZ, 18, dt);
    pivot.rotation.x = THREE.MathUtils.damp(pivot.rotation.x, rx + recoilKickX, 18, dt);
    pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y, ry, 16, dt);
    pivot.rotation.z = THREE.MathUtils.damp(pivot.rotation.z, rz, 16, dt);
  }

  private collectLootDrop(drop: LootDrop, manualWeaponSwap: boolean) {
    if (drop.collected) return;
    if (drop.type === 'weapon' && drop.weaponId) {
      const wId = drop.weaponId;
      const spec = WEAPONS[wId];
      if (spec.isMelee) {
        if (manualWeaponSwap || !this.slots[3]) {
          this.slots[3] = { id: wId, ammoInMag: 0, ammoReserve: 0 };
          this.triggerSlot(3);
        } else {
          return;
        }
      } else {
        // Check if player already has this weapon -> add ammo
        const existingIdx = this.slots.findIndex((s) => s?.id === wId);
        if (existingIdx !== -1 && this.slots[existingIdx]) {
          this.slots[existingIdx]!.ammoReserve += spec.magSize * 2;
        } else if (!this.slots[0]) {
          this.slots[0] = { id: wId, ammoInMag: spec.magSize, ammoReserve: spec.ammoReserveInit };
          this.triggerSlot(0);
        } else if (!this.slots[1]) {
          this.slots[1] = { id: wId, ammoInMag: spec.magSize, ammoReserve: spec.ammoReserveInit };
          this.triggerSlot(1);
        } else if (!this.slots[2]) {
          this.slots[2] = { id: wId, ammoInMag: spec.magSize, ammoReserve: spec.ammoReserveInit };
          this.triggerSlot(2);
        } else if (manualWeaponSwap) {
          const replaceSlot = this.activeSlot < 3 ? this.activeSlot : 0;
          this.slots[replaceSlot] = { id: wId, ammoInMag: spec.magSize, ammoReserve: spec.ammoReserveInit };
          this.triggerSlot(replaceSlot as 0 | 1 | 2);
        } else {
          return;
        }
      }
    } else if (drop.type === 'medkit') {
      this.medkits += 1;
    } else if (drop.type === 'grenade') {
      this.grenades += 1;
    } else if (drop.type === 'gloo') {
      this.glooWalls += 2;
    } else if (drop.type === 'vest' && drop.level && drop.level >= this.vestLevel) {
      this.vestLevel = drop.level;
      this.vestDurability = drop.level * 70;
      this.playerRig.vestMesh.visible = true;
      (this.playerRig.vestMesh.material as THREE.MeshStandardMaterial).color.setHex(
        drop.level === 3 ? 0xf59e0b : drop.level === 2 ? 0x3b82f6 : 0x475569
      );
    } else if (drop.type === 'helmet' && drop.level && drop.level >= this.helmetLevel) {
      this.helmetLevel = drop.level;
      this.helmetDurability = drop.level * 55;
      this.playerRig.helmetMesh.visible = true;
      (this.playerRig.helmetMesh.material as THREE.MeshStandardMaterial).color.setHex(
        drop.level === 3 ? 0xf59e0b : drop.level === 2 ? 0x3b82f6 : 0x475569
      );
    } else {
      return;
    }

    drop.collected = true;
    this.scene.remove(drop.mesh);
    soundEngine.playPickup();
    this.emitHud();
  }

  private updateThirdPersonCamera(dt: number, dist: number, height: number, targetFov: number) {
    const sinY = Math.sin(this.playerYaw);
    const cosY = Math.cos(this.playerYaw);
    const rightX = -cosY;
    const rightZ = sinY;
    const shoulderOffset = this.isAds ? 0.58 : 0.72;

    // Look ahead point
    _lookTarget.set(
      this.playerPos.x + rightX * shoulderOffset + sinY * 14,
      this.playerPos.y + height - Math.sin(this.cameraPitch) * 14,
      this.playerPos.z + rightZ * shoulderOffset + cosY * 14
    );

    // Desired camera behind right shoulder
    _camOffset.set(
      this.playerPos.x + rightX * shoulderOffset - sinY * Math.cos(this.cameraPitch) * dist,
      this.playerPos.y + height + Math.sin(this.cameraPitch) * dist + this.recoilOffset * 0.4,
      this.playerPos.z + rightZ * shoulderOffset - cosY * Math.cos(this.cameraPitch) * dist
    );

    const floorAtCam = groundHeightAt(_camOffset.x, _camOffset.z, this.mapId) + 0.55;
    if (_camOffset.y < floorAtCam) _camOffset.y = floorAtCam;

    this.camera.position.lerp(_camOffset, 1 - Math.exp(-18 * dt));
    this.camera.lookAt(_lookTarget);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
    this.camera.updateProjectionMatrix();
  }

  private resolveCollisions(nx: number, nz: number, py: number, radius: number): { x: number; z: number } {
    let rx = nx;
    let rz = nz;

    for (const box of this.world.colliders) {
      if (py > box.maxY) continue;
      const closestX = THREE.MathUtils.clamp(rx, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, box.minZ, box.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      }
    }

    // Tight rotated OBB collision for Bom Keo (zero diagonal bloat)
    for (const gloo of this.world.glooColliders) {
      if (py > gloo.maxY) continue;
      const dx = rx - gloo.x;
      const dz = rz - gloo.z;
      const cos = Math.cos(gloo.yaw);
      const sin = Math.sin(gloo.yaw);
      const localX = dx * cos - dz * sin;
      const localZ = dx * sin + dz * cos;
      const cx = THREE.MathUtils.clamp(localX, -gloo.halfW, gloo.halfW);
      const cz = THREE.MathUtils.clamp(localZ, -gloo.halfD, gloo.halfD);
      const lx = localX - cx;
      const lz = localZ - cz;
      const distSq = lx * lx + lz * lz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = radius - dist;
        const pushLocalX = (lx / dist) * push;
        const pushLocalZ = (lz / dist) * push;
        rx += pushLocalX * cos + pushLocalZ * sin;
        rz += -pushLocalX * sin + pushLocalZ * cos;
      }
    }

    return { x: rx, z: rz };
  }

  private updateZone(dt: number) {
    if (this.zonePhase >= ZONE_PHASES.length) return;
    const cfg = ZONE_PHASES[this.zonePhase];
    const zoneStep = this.activeTeamBSize >= 100 ? dt * 0.35 : dt;
    this.zoneTimer -= zoneStep;

    if (!this.zoneShrinking && this.zoneTimer <= 0) {
      this.zoneShrinking = true;
      this.zoneTimer = cfg.shrinkSeconds;
      this.startZoneCenter.copy(this.zoneCenter);
      this.startZoneRadius = this.zoneRadius;
      this.setAnnouncement(`VÒNG BO ${this.zonePhase + 1} ĐANG THU HẸP!`);
    } else if (this.zoneShrinking) {
      const t = 1 - Math.max(0, this.zoneTimer) / cfg.shrinkSeconds;
      this.zoneCenter.lerpVectors(this.startZoneCenter, this.nextZoneCenter, t);
      this.zoneRadius = THREE.MathUtils.lerp(this.startZoneRadius, this.nextZoneRadius, t);

      if (this.zoneTimer <= 0) {
        this.zoneShrinking = false;
        this.zonePhase += 1;
        if (this.zonePhase < ZONE_PHASES.length) {
          const nextCfg = ZONE_PHASES[this.zonePhase];
          this.zoneTimer = nextCfg.waitSeconds;
          this.nextZoneCenter.set(
            this.zoneCenter.x + THREE.MathUtils.randFloat(-14, 14),
            this.zoneCenter.y + THREE.MathUtils.randFloat(-14, 14)
          );
          this.nextZoneRadius = nextCfg.targetRadius;
        }
      }
    }

    this.updateZoneMesh();

    // Apply outside-zone damage every 1 second
    this.zoneTickAccum += dt;
    if (this.zoneTickAccum >= 1.0) {
      this.zoneTickAccum = 0;
      const phaseIdx = Math.min(this.zonePhase, ZONE_PHASES.length - 1);
      const dmg = ZONE_PHASES[phaseIdx].damagePerSec;

      if (this.phase === 'combat') {
        const pDist = Math.hypot(this.playerPos.x - this.zoneCenter.x, this.playerPos.z - this.zoneCenter.y);
        if (pDist > this.zoneRadius) {
          const mult = this.selectedCharId === 'vanguard' ? 0.78 : 1.0;
          this.damagePlayer(dmg * mult, 'Vòng Bo', 'Vòng Bo Tử Thần');
        }
      }

      for (const bot of this.bots) {
        if (!bot.alive || bot.parachuting) continue;
        const bDist = Math.hypot(bot.position.x - this.zoneCenter.x, bot.position.z - this.zoneCenter.y);
        if (bDist > this.zoneRadius) {
          bot.hp -= dmg;
          if (bot.hp <= 0) {
            this.killBot(bot, 'Vòng Bo', 'Ngoài Bo', false, false);
          }
        }
      }
    }
  }

  private updateZoneMesh() {
    this.zoneMesh.position.x = this.zoneCenter.x;
    this.zoneMesh.position.z = this.zoneCenter.y;
    this.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
  }

  private swapBotWeaponVisual(bot: BotActor, targetWeaponId: WeaponId) {
    if (bot.equippedVisualId === targetWeaponId) return;
    bot.rig.weaponMount.remove(bot.weaponMesh);
    bot.weaponMesh = createWeaponModel(targetWeaponId);
    bot.rig.weaponMount.add(bot.weaponMesh);
    bot.equippedVisualId = targetWeaponId;
  }

  private placeBotGlooWall(bot: BotActor, faceYaw: number) {
    if (bot.glooCooldown > 0) return;
    const gx = bot.position.x + Math.sin(faceYaw) * 2.2;
    const gz = bot.position.z + Math.cos(faceYaw) * 2.2;
    const gy = groundHeightAt(gx, gz, this.mapId);
    const mesh = createGlooWallModel(this.glooTex);
    mesh.position.set(gx, gy, gz);
    mesh.rotation.y = faceYaw;
    this.scene.add(mesh);

    const id = this.nextIdCounter++;
    mesh.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.userData = { glooId: id };
      }
    });
    this.world.glooColliders.push({
      id,
      x: gx,
      z: gz,
      yaw: faceYaw,
      halfW: 1.15,
      halfD: 0.14,
      maxY: gy + 1.88,
      mesh,
      hp: 420,
    });
    bot.placedGlooIds.push({ id, timer: 4.5 });
    bot.glooCooldown = 7.0;
    if (bot.position.distanceTo(this.playerPos) < 40) {
      soundEngine.playGlooDeploy();
    }
  }

  private removeBotGlooWall(bot: BotActor, glooId: number) {
    const idx = this.world.glooColliders.findIndex((g) => g.id === glooId);
    if (idx !== -1) {
      this.scene.remove(this.world.glooColliders[idx].mesh);
      this.world.glooColliders.splice(idx, 1);
      if (bot.position.distanceTo(this.playerPos) < 40) {
        soundEngine.playGlooClear();
      }
    }
    bot.placedGlooIds = bot.placedGlooIds.filter((g) => g.id !== glooId);
  }

  private updateBots(dt: number) {
    const now = this.clock.getElapsedTime();
    const glooMeshes = this.world.glooColliders.map((g) => g.mesh);

    for (const bot of this.bots) {
      if (!bot.alive) continue;

      const isTeammate = bot.teamId === 0;

      if (bot.parachuting) {
        if (isTeammate && this.phase === 'plane') {
          bot.position.copy(this.planePos);
          bot.rig.root.visible = false;
          continue;
        }
        const dx = bot.moveTarget.x - bot.position.x;
        const dz = bot.moveTarget.z - bot.position.z;
        const dHoriz = Math.hypot(dx, dz);
        if (dHoriz > 1.2) {
          const glideSpeed = Math.min(9.5, dHoriz * 1.2);
          bot.position.x += (dx / dHoriz) * glideSpeed * dt;
          bot.position.z += (dz / dHoriz) * glideSpeed * dt;
          bot.yaw = Math.atan2(dx, dz);
        }
        bot.position.y += bot.velocityY * dt;
        const floorY = groundHeightAt(bot.position.x, bot.position.z, this.mapId);
        if (bot.position.y <= floorY) {
          bot.position.y = floorY;
          bot.parachuting = false;
          bot.rig.parachuteGroup.visible = false;
        }
        bot.rig.root.visible = true;
        bot.rig.root.position.copy(bot.position);
        bot.rig.root.rotation.y = bot.yaw;
        continue;
      }

      if (bot.fireCooldown > 0) bot.fireCooldown -= dt;
      if (bot.glooCooldown > 0) bot.glooCooldown -= dt;

      // Auto-clear expired bot gloo walls
      for (let gi = bot.placedGlooIds.length - 1; gi >= 0; gi--) {
        bot.placedGlooIds[gi].timer -= dt;
        if (bot.placedGlooIds[gi].timer <= 0) {
          this.removeBotGlooWall(bot, bot.placedGlooIds[gi].id);
        }
      }

      // Melee arm swing animation
      if (bot.meleeSwingTimer > 0) {
        bot.meleeSwingTimer = Math.max(0, bot.meleeSwingTimer - dt);
        const swingP = Math.sin((bot.meleeSwingTimer / 0.25) * Math.PI);
        bot.rig.rightArm.rotation.x = -swingP * 1.15;
        bot.rig.rightArm.rotation.y = swingP * 0.85;
      } else {
        bot.rig.rightArm.rotation.x = THREE.MathUtils.damp(bot.rig.rightArm.rotation.x, 0, 14, dt);
        bot.rig.rightArm.rotation.y = THREE.MathUtils.damp(bot.rig.rightArm.rotation.y, 0, 14, dt);
      }

      if (bot.reactionTimer > 0) bot.reactionTimer = Math.max(0, bot.reactionTimer - dt);

      // Normal human-like observation (forward FOV cone + real LOS + gunshot hearing + close proximity)
      if (this.phase === 'combat' && !isTeammate) {
        const dpToPlayer = bot.position.distanceTo(this.playerPos);
        const closeRange = this.selectedCharId === 'assassin' ? BOT_CLOSE_AWARENESS_RANGE * 0.72 : BOT_CLOSE_AWARENESS_RANGE;
        const heardGunshot = dpToPlayer <= BOT_GUNSHOT_HEAR_RANGE && (now - this.lastPlayerGunshotAt) < 1.2;

        let inFrontFov = false;
        if (dpToPlayer > 0.01) {
          const toPx = (this.playerPos.x - bot.position.x) / dpToPlayer;
          const toPz = (this.playerPos.z - bot.position.z) / dpToPlayer;
          inFrontFov = Math.sin(bot.yaw) * toPx + Math.cos(bot.yaw) * toPz >= BOT_VISION_COS_HALF_FOV;
        } else {
          inFrontFov = true;
        }

        let playerLos = false;
        if (dpToPlayer <= BOT_VISION_RANGE && (inFrontFov || dpToPlayer <= closeRange || heardGunshot || bot.spottedPlayer)) {
          _rayOrigin.set(bot.position.x, bot.position.y + 1.45, bot.position.z);
          _v3.set(this.playerPos.x, this.playerPos.y + 1.25, this.playerPos.z);
          _rayDir.subVectors(_v3, _rayOrigin).normalize();
          this.raycaster.set(_rayOrigin, _rayDir);
          this.raycaster.far = dpToPlayer;
          const sightHits = this.raycaster.intersectObjects([...this.world.raycastMeshes, ...glooMeshes], true);
          playerLos = sightHits.length === 0;
        }

        const newlySpotted =
          (playerLos && ((dpToPlayer <= BOT_VISION_RANGE && inFrontFov) || dpToPlayer <= closeRange)) ||
          heardGunshot;

        if (newlySpotted || (bot.spottedPlayer && playerLos && dpToPlayer <= BOT_VISION_RANGE)) {
          if (!bot.spottedPlayer) {
            bot.spottedPlayer = true;
            bot.reactionTimer = 0.36 + Math.random() * 0.24;
          }
          bot.playerMemoryTimer = BOT_MEMORY_SECONDS;
        } else if (bot.playerMemoryTimer > 0) {
          bot.playerMemoryTimer = Math.max(0, bot.playerMemoryTimer - dt);
          if (bot.playerMemoryTimer <= 0) {
            bot.spottedPlayer = false;
          }
        }
      }

      // Find nearest hostile target within normal visual perception
      let targetPos: THREE.Vector3 | null = null;
      let targetIsPlayer = false;
      let targetBot: BotActor | null = null;
      let bestDist = isTeammate ? 42 : BOT_VISION_RANGE + 2;

      if (this.phase === 'combat' && !isTeammate && bot.spottedPlayer && bot.playerMemoryTimer > 0) {
        const dp = bot.position.distanceTo(this.playerPos);
        if (dp < bestDist) {
          bestDist = dp;
          targetPos = this.playerPos;
          targetIsPlayer = true;
        }
      }

      for (const other of this.bots) {
        if (!other.alive || other.parachuting || other.teamId === bot.teamId) continue;
        const d = bot.position.distanceTo(other.position);
        if (d >= bestDist) continue;
        if (!isTeammate && d > 13) {
          const toOx = (other.position.x - bot.position.x) / Math.max(0.01, d);
          const toOz = (other.position.z - bot.position.z) / Math.max(0.01, d);
          const dot = Math.sin(bot.yaw) * toOx + Math.cos(bot.yaw) * toOz;
          if (dot < BOT_VISION_COS_HALF_FOV) continue;
        }
        bestDist = d;
        targetPos = other.position;
        targetIsPlayer = false;
        targetBot = other;
      }

      // Check line of sight to target
      let hasLos = false;
      if (targetPos) {
        _rayOrigin.set(bot.position.x, bot.position.y + 1.45, bot.position.z);
        _v3.set(targetPos.x, targetPos.y + 1.3, targetPos.z);
        _rayDir.subVectors(_v3, _rayOrigin).normalize();
        this.raycaster.set(_rayOrigin, _rayDir);
        this.raycaster.far = bestDist;
        const hits = this.raycaster.intersectObjects([...this.world.raycastMeshes, ...glooMeshes], true);
        hasLos = hits.length === 0;
      }

      if (hasLos && !bot.hadLosLastFrame) {
        bot.reactionTimer = Math.max(bot.reactionTimer, isTeammate ? 0.18 : 0.34 + Math.random() * 0.22);
      }
      bot.hadLosLastFrame = hasLos;

      // Tactical Healing & Bom Keo cover for both teammates and enemies
      if (this.phase === 'combat') {
        const healThreshold = isTeammate ? 0.58 : 0.48;
        if (!bot.isHealing && bot.medkits > 0 && bot.hp < bot.maxHp * healThreshold) {
          if (bot.glooCooldown <= 0) {
            const coverYaw = targetPos
              ? Math.atan2(targetPos.x - bot.position.x, targetPos.z - bot.position.z)
              : bot.yaw;
            this.placeBotGlooWall(bot, coverYaw);
          }
          bot.isHealing = true;
          bot.healTimer = isTeammate ? 2.1 : 2.5;
        } else if (!bot.isHealing && bot.hp < bot.maxHp * 0.7 && hasLos && targetPos && bot.glooCooldown <= 0) {
          const coverYaw = Math.atan2(targetPos.x - bot.position.x, targetPos.z - bot.position.z);
          this.placeBotGlooWall(bot, coverYaw);
        }

        if (bot.isHealing) {
          bot.healTimer -= dt;
          bot.rig.bodyGroup.position.y = THREE.MathUtils.damp(bot.rig.bodyGroup.position.y, -0.25, 10, dt);
          if (bot.healTimer <= 0) {
            bot.isHealing = false;
            bot.medkits -= 1;
            bot.hp = Math.min(bot.maxHp, bot.hp + (isTeammate ? 85 : 65));
            for (const g of bot.placedGlooIds) {
              g.timer = Math.min(g.timer, 0.55);
            }
          }
        } else {
          bot.rig.bodyGroup.position.y = THREE.MathUtils.damp(bot.rig.bodyGroup.position.y, 0, 10, dt);
        }
      }

      // Movement AI: prioritize Safe Zone -> Healing cover -> Karambit CQC -> Ranged Firefight -> Autonomous Tactical Roaming
      const distFromZone = Math.hypot(bot.position.x - this.zoneCenter.x, bot.position.z - this.zoneCenter.y);
      let moveVecX = 0;
      let moveVecZ = 0;
      let botSpeed = isTeammate ? 5.6 : 4.9;

      if (distFromZone > this.zoneRadius * 0.85) {
        this.swapBotWeaponVisual(bot, bot.weaponId);
        const ang = Math.atan2(this.zoneCenter.x - bot.position.x, this.zoneCenter.y - bot.position.z);
        bot.yaw = ang;
        moveVecX = Math.sin(ang);
        moveVecZ = Math.cos(ang);
      } else if (bot.isHealing) {
        // Hold behind Bom Keo cover while healing
        botSpeed = 0;
      } else if (isTeammate && targetBot && bestDist <= 8.0) {
        // Smart Karambit CQC rush & backstab headshot!
        this.swapBotWeaponVisual(bot, 'karambit');
        botSpeed = 7.4;
        const desiredYaw = Math.atan2(targetBot.position.x - bot.position.x, targetBot.position.z - bot.position.z);
        bot.yaw = desiredYaw;
        if (bestDist > 2.0) {
          moveVecX = Math.sin(desiredYaw);
          moveVecZ = Math.cos(desiredYaw);
        }

        if (bestDist <= 3.6 && bot.fireCooldown <= 0) {
          bot.fireCooldown = 0.45;
          bot.meleeSwingTimer = 0.25;
          bot.lastFiredAt = now;
          if (bot.position.distanceTo(this.playerPos) < 35) {
            soundEngine.playMeleeSlash();
          }

          const toBotX = (targetBot.position.x - bot.position.x) / Math.max(0.01, bestDist);
          const toBotZ = (targetBot.position.z - bot.position.z) / Math.max(0.01, bestDist);
          const enemyFaceX = Math.sin(targetBot.yaw);
          const enemyFaceZ = Math.cos(targetBot.yaw);
          const isBackstab = enemyFaceX * toBotX + enemyFaceZ * toBotZ > -0.2;
          const meleeDmg = isBackstab ? 260 : 115;

          if (isBackstab) {
            _v2.set(targetBot.position.x, targetBot.position.y + 1.65, targetBot.position.z);
            this.spawnHeadshotEffect(_v2);
          }

          targetBot.hp -= meleeDmg;
          if (targetBot.hp <= 0) {
            this.killBot(targetBot, bot.name, 'Karambit Huyết Ảnh', isBackstab, false);
          }
        }
      } else if (targetPos && hasLos) {
        this.swapBotWeaponVisual(bot, bot.weaponId);
        // Smooth turn toward target (no instant aimbot snap) & tactical strafe
        const desiredYaw = Math.atan2(targetPos.x - bot.position.x, targetPos.z - bot.position.z);
        const yawDiff = Math.atan2(Math.sin(desiredYaw - bot.yaw), Math.cos(desiredYaw - bot.yaw));
        const maxTurn = (isTeammate ? BOT_TURN_SPEED * 1.4 : BOT_TURN_SPEED) * dt;
        bot.yaw += THREE.MathUtils.clamp(yawDiff, -maxTurn, maxTurn);

        if (bestDist > 20) {
          moveVecX = Math.sin(desiredYaw) * 0.7 + Math.cos(desiredYaw) * 0.5 * bot.strafeDir;
          moveVecZ = Math.cos(desiredYaw) * 0.7 - Math.sin(desiredYaw) * 0.5 * bot.strafeDir;
        } else {
          moveVecX = Math.cos(desiredYaw) * bot.strafeDir;
          moveVecZ = -Math.sin(desiredYaw) * bot.strafeDir;
        }

        // Only fire when finished turning toward target and reaction time elapsed
        const facingTargetDot = Math.cos(yawDiff);
        if (bot.fireCooldown <= 0 && bot.reactionTimer <= 0 && facingTargetDot > 0.88) {
          const spec = WEAPONS[bot.weaponId];
          bot.fireCooldown = isTeammate
            ? (1 / spec.fireRate) * 2.2 + Math.random() * 0.28
            : (1 / spec.fireRate) * 2.55 + Math.random() * 0.42;
          bot.lastFiredAt = now;

          if (bot.position.distanceTo(this.playerPos) < 65) {
            soundEngine.playGunshot(bot.weaponId, 0.35);
          }

          bot.rig.muzzlePoint.getWorldPosition(_v1);
          const accuracySpread = isTeammate ? 0.075 : 0.145 + Math.min(0.06, bestDist * 0.0015);
          const aimX = _rayDir.x + (Math.random() - 0.5) * accuracySpread;
          const aimY = _rayDir.y + (Math.random() - 0.5) * accuracySpread;
          const aimZ = _rayDir.z + (Math.random() - 0.5) * accuracySpread;
          _v2.set(aimX, aimY, aimZ).normalize();

          this.raycaster.set(_rayOrigin, _v2);
          this.raycaster.far = Math.min(spec.range, 55);
          const blockHits = this.raycaster.intersectObjects([...this.world.raycastMeshes, ...glooMeshes], true);
          const blockDist = blockHits.length > 0 ? blockHits[0].distance : 55;

          const tracerEnd = _v3.copy(_v1).addScaledVector(_v2, Math.min(bestDist, blockDist));
          this.spawnTracer(_v1, tracerEnd, isTeammate ? 0x38bdf8 : 0xf87171);

          // Hit evaluation (check angle tolerance to player or bot)
          const hitDot = _v2.dot(_rayDir);
          if (bestDist < blockDist && hitDot > 0.994) {
            const baseBotDmg = spec.id === 'barrett' ? 95 : spec.damage;
            const enemyMult = this.activeTeamBSize >= 100 ? 0.34 : 0.48;
            const rawDmg = baseBotDmg * (isTeammate ? 0.72 : enemyMult);
            if (targetIsPlayer) {
              this.damagePlayer(rawDmg, bot.name, spec.name);
            } else if (targetBot) {
              targetBot.hp -= rawDmg;
              if (targetBot.hp <= 0) {
                this.killBot(targetBot, bot.name, spec.name, Math.random() < 0.22, false);
              }
            }
          }
        }
      } else {
        this.swapBotWeaponVisual(bot, bot.weaponId);
        if (bot.placedGlooIds.length > 0 && !bot.isHealing) {
          this.removeBotGlooWall(bot, bot.placedGlooIds[0].id);
        }

        // Autonomous tactical roaming & flanking for both allies and enemies
        bot.repathTimer -= dt;
        const tooCloseToPlayer =
          isTeammate &&
          Math.hypot(bot.moveTarget.x - this.playerPos.x, bot.moveTarget.z - this.playerPos.z) < 14;
        if (bot.repathTimer <= 0 || bot.position.distanceTo(bot.moveTarget) < 2.8 || tooCloseToPlayer) {
          bot.repathTimer = 3.0 + Math.random() * 3.8;
          bot.strafeDir *= -1;

          // Pick either a flank route near an enemy sector or a spread-out safe zone waypoint
          const hostilePositions: THREE.Vector3[] = [];
          for (const other of this.bots) {
            if (other.alive && !other.parachuting && other.teamId !== bot.teamId) {
              hostilePositions.push(other.position);
            }
          }
          if (!isTeammate && this.phase === 'combat' && this.hp > 0) {
            hostilePositions.push(this.playerPos);
          }

          let chosenX = this.zoneCenter.x;
          let chosenZ = this.zoneCenter.y;
          let pickedFlank = false;

          if (hostilePositions.length > 0 && Math.random() < 0.62) {
            const pick = hostilePositions[Math.floor(Math.random() * hostilePositions.length)];
            const flankAng = Math.random() * Math.PI * 2;
            const flankOffset = 20 + Math.random() * 26;
            chosenX = pick.x + Math.cos(flankAng) * flankOffset;
            chosenZ = pick.z + Math.sin(flankAng) * flankOffset;
            // Keep waypoint inside safe zone
            const dZone = Math.hypot(chosenX - this.zoneCenter.x, chosenZ - this.zoneCenter.y);
            if (dZone > this.zoneRadius * 0.82) {
              const scale = (this.zoneRadius * 0.78) / Math.max(1, dZone);
              chosenX = this.zoneCenter.x + (chosenX - this.zoneCenter.x) * scale;
              chosenZ = this.zoneCenter.y + (chosenZ - this.zoneCenter.y) * scale;
            }
            pickedFlank = !isTeammate || Math.hypot(chosenX - this.playerPos.x, chosenZ - this.playerPos.z) >= 14;
          }

          if (!pickedFlank) {
            for (let attempt = 0; attempt < 5; attempt++) {
              const ang = Math.random() * Math.PI * 2;
              const rad = (0.18 + Math.random() * 0.66) * Math.min(this.zoneRadius, 112);
              chosenX = this.zoneCenter.x + Math.cos(ang) * rad;
              chosenZ = this.zoneCenter.y + Math.sin(ang) * rad;
              if (!isTeammate || Math.hypot(chosenX - this.playerPos.x, chosenZ - this.playerPos.z) >= 16) {
                break;
              }
            }
          }

          bot.moveTarget.set(
            THREE.MathUtils.clamp(chosenX, -ISLAND_RADIUS + 14, ISLAND_RADIUS - 14),
            0,
            THREE.MathUtils.clamp(chosenZ, -ISLAND_RADIUS + 14, ISLAND_RADIUS - 14)
          );
        }

        const toTargetX = bot.moveTarget.x - bot.position.x;
        const toTargetZ = bot.moveTarget.z - bot.position.z;
        const tLen = Math.max(0.01, Math.hypot(toTargetX, toTargetZ));
        moveVecX = toTargetX / tLen;
        moveVecZ = toTargetZ / tLen;

        // Personal-space separation from local player & nearby bots so both teams fan out naturally
        if (isTeammate && this.phase === 'combat') {
          const dxP = bot.position.x - this.playerPos.x;
          const dzP = bot.position.z - this.playerPos.z;
          const distP = Math.hypot(dxP, dzP);
          if (distP > 0.01 && distP < 9.5) {
            const push = (9.5 - distP) / 9.5;
            moveVecX += (dxP / distP) * push * 1.65;
            moveVecZ += (dzP / distP) * push * 1.65;
          }
        }
        for (const other of this.bots) {
          if (other === bot || !other.alive || other.parachuting) continue;
          const sameTeam = other.teamId === bot.teamId;
          const sepRadius = sameTeam ? 5.8 : 3.2;
          const dxO = bot.position.x - other.position.x;
          const dzO = bot.position.z - other.position.z;
          const dO = Math.hypot(dxO, dzO);
          if (dO > 0.01 && dO < sepRadius) {
            const push = (sepRadius - dO) / sepRadius;
            moveVecX += (dxO / dO) * push * (sameTeam ? 1.25 : 0.85);
            moveVecZ += (dzO / dO) * push * (sameTeam ? 1.25 : 0.85);
          }
        }

        const moveLen = Math.hypot(moveVecX, moveVecZ);
        if (moveLen > 0.01) {
          moveVecX /= moveLen;
          moveVecZ /= moveLen;
          const desiredYaw = Math.atan2(moveVecX, moveVecZ);
          const yawDiff = Math.atan2(Math.sin(desiredYaw - bot.yaw), Math.cos(desiredYaw - bot.yaw));
          bot.yaw += THREE.MathUtils.clamp(yawDiff, -BOT_TURN_SPEED * 1.2 * dt, BOT_TURN_SPEED * 1.2 * dt);
        }
      }

      const nx = bot.position.x + moveVecX * botSpeed * dt;
      const nz = bot.position.z + moveVecZ * botSpeed * dt;
      const resolved = this.resolveCollisions(nx, nz, bot.position.y, 0.45);
      bot.position.x = THREE.MathUtils.clamp(resolved.x, -ISLAND_RADIUS + 6, ISLAND_RADIUS - 6);
      bot.position.z = THREE.MathUtils.clamp(resolved.z, -ISLAND_RADIUS + 6, ISLAND_RADIUS - 6);
      bot.position.y = groundHeightAt(bot.position.x, bot.position.z, this.mapId);

      bot.rig.root.position.copy(bot.position);
      bot.rig.root.rotation.y = bot.yaw;
      if (Math.abs(moveVecX) > 0.05 || Math.abs(moveVecZ) > 0.05) {
        bot.walkCycle += dt * (botSpeed > 6 ? 12 : 8.5);
        bot.rig.leftLeg.rotation.x = Math.sin(bot.walkCycle) * 0.5;
        bot.rig.rightLeg.rotation.x = -Math.sin(bot.walkCycle) * 0.5;
      } else {
        bot.rig.leftLeg.rotation.x = THREE.MathUtils.damp(bot.rig.leftLeg.rotation.x, 0, 12, dt);
        bot.rig.rightLeg.rotation.x = THREE.MathUtils.damp(bot.rig.rightLeg.rotation.x, 0, 12, dt);
      }
    }
  }

  private damagePlayer(amount: number, attackerName: string, weaponName: string) {
    if (this.phase !== 'combat') return;
    let dmg = amount;
    if (this.vestLevel > 0 && this.vestDurability > 0 && attackerName !== 'Vòng Bo') {
      const red = this.vestLevel === 3 ? 0.42 : this.vestLevel === 2 ? 0.3 : 0.18;
      const absorbed = dmg * red;
      dmg -= absorbed;
      this.vestDurability = Math.max(0, this.vestDurability - absorbed);
      if (this.vestDurability === 0) this.playerRig.vestMesh.visible = false;
    }
    this.hp = Math.max(0, this.hp - dmg);

    if (this.hp <= 0) {
      this.phase = 'eliminated';
      this.eliminatedBy = attackerName;
      if (this.isDuelMatch || this.isTwoTeamMode()) {
        this.placement = 2;
      } else if (this.teamMode === 'squad') {
        const aliveEnemyTeams = new Set(this.bots.filter((b) => b.alive && b.teamId !== 0).map((b) => b.teamId));
        for (const rp of this.remotePlayers.values()) {
          if (rp.alive && rp.teamId !== 0) aliveEnemyTeams.add(rp.teamId);
        }
        this.placement = aliveEnemyTeams.size + 1;
      } else {
        let aliveEnemies = this.bots.filter((b) => b.alive).length;
        for (const rp of this.remotePlayers.values()) {
          if (rp.alive && rp.teamId !== 0) aliveEnemies += 1;
        }
        this.placement = aliveEnemies + 1;
      }
      this.finalizeMatchRank(false);
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.pushKillFeed({
        id: this.nextIdCounter++,
        killer: attackerName,
        victim: 'Bạn',
        weapon: weaponName,
        headshot: false,
        isPlayerInvolved: true,
        timestamp: Date.now(),
      });
      this.emitHud();
    }
  }

  private updateRemotePlayers(dt: number) {
    for (const rp of this.remotePlayers.values()) {
      if (!rp.alive) continue;
      rp.pos.lerp(rp.targetPos, 1 - Math.exp(-16 * dt));
      const diffYaw = Math.atan2(Math.sin(rp.targetYaw - rp.yaw), Math.cos(rp.targetYaw - rp.yaw));
      rp.yaw += diffYaw * (1 - Math.exp(-16 * dt));
      rp.rig.root.position.copy(rp.pos);
      rp.rig.root.rotation.y = rp.yaw;
      rp.rig.bodyGroup.position.y = THREE.MathUtils.damp(rp.rig.bodyGroup.position.y, rp.isCrouching ? -0.32 : 0, 12, dt);

      const moveSpeed = rp.pos.distanceTo(rp.targetPos);
      if (moveSpeed > 0.04 || rp.isSprinting) {
        rp.walkCycle += dt * (rp.isSprinting ? 13 : 9);
        rp.rig.leftLeg.rotation.x = Math.sin(rp.walkCycle) * 0.55;
        rp.rig.rightLeg.rotation.x = -Math.sin(rp.walkCycle) * 0.55;
      } else {
        rp.rig.leftLeg.rotation.x = THREE.MathUtils.damp(rp.rig.leftLeg.rotation.x, 0, 12, dt);
        rp.rig.rightLeg.rotation.x = THREE.MathUtils.damp(rp.rig.rightLeg.rotation.x, 0, 12, dt);
      }
    }
  }

  public syncRemotePlayerState(s: RemotePlayerSync) {
    const rp = this.remotePlayers.get(s.uid);
    if (!rp) return;
    rp.targetPos.set(s.x, s.y, s.z);
    rp.targetYaw = s.yaw;
    rp.hp = s.hp;
    rp.maxHp = s.maxHp;
    rp.alive = s.alive;
    rp.rig.root.visible = s.alive;
    rp.isCrouching = s.isCrouching;
    rp.isSprinting = s.isSprinting;
    if (s.weaponId && rp.equippedWeaponId !== s.weaponId) {
      rp.rig.weaponMount.remove(rp.weaponMesh);
      rp.weaponMesh = createWeaponModel(s.weaponId, s.weaponSkinId || 'standard', 1);
      rp.rig.weaponMount.add(rp.weaponMesh);
      rp.equippedWeaponId = s.weaponId;
    }
  }

  public spawnRemoteShot(evt: { uid: string; weaponId: WeaponId; from: [number, number, number]; to: [number, number, number] }) {
    const fromVec = new THREE.Vector3(evt.from[0], evt.from[1], evt.from[2]);
    const toVec = new THREE.Vector3(evt.to[0], evt.to[1], evt.to[2]);
    const rp = this.remotePlayers.get(evt.uid);
    const color = rp?.teamId === 0 ? 0x38bdf8 : 0xf87171;
    this.spawnTracer(fromVec, toVec, color);
    if (fromVec.distanceTo(this.playerPos) < 65) {
      soundEngine.playGunshot(evt.weaponId, 0.48);
    }
  }

  public applyRemoteDamage(evt: { attackerName: string; damage: number; headshot: boolean; weaponName: string }) {
    this.damagePlayer(evt.damage, evt.attackerName, evt.weaponName);
  }

  public handleRemoteKilled(evt: {
    killerUid: string;
    killerName: string;
    victimUid: string;
    victimName: string;
    weaponName: string;
    headshot: boolean;
  }) {
    const rp = this.remotePlayers.get(evt.victimUid);
    if (rp) {
      rp.alive = false;
      rp.hp = 0;
      rp.rig.root.visible = false;
    }

    if (evt.killerUid === this.localUid) {
      this.kills += 1;
      if (evt.headshot) this.headshots += 1;
      this.matchCash += 450 + (evt.headshot ? 150 : 0);
      this.comboCount += 1;
      this.comboResetTimer = 5.5;
      if (this.comboCount >= 2) {
        this.comboLabel =
          this.comboCount === 2
            ? 'DOUBLE KILL!'
            : this.comboCount === 3
            ? 'TRIPLE KILL!'
            : this.comboCount === 4
            ? 'LIÊN SÁT x4!'
            : `HUYỀN THOẠI x${this.comboCount}!`;
        soundEngine.playComboKill(this.comboCount);
      }
      if (this.selectedCharId === 'striker') {
        this.ep = Math.min(this.maxEp, this.ep + 25);
        this.hp = Math.min(this.maxHp, this.hp + 20);
      }
    }

    this.pushKillFeed({
      id: this.nextIdCounter++,
      killer: evt.killerUid === this.localUid ? 'Bạn' : evt.killerName,
      victim: evt.victimUid === this.localUid ? 'Bạn' : evt.victimName,
      weapon: evt.weaponName,
      headshot: evt.headshot,
      isPlayerInvolved: evt.killerUid === this.localUid || evt.victimUid === this.localUid,
      timestamp: Date.now(),
    });

    this.checkVictoryCondition();
    this.emitHud();
  }

  public handleDuelVictory(winnerUid: string) {
    if (winnerUid === this.localUid && this.phase === 'combat') {
      this.phase = 'victory';
      this.placement = 1;
      this.finalizeMatchRank(true);
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      soundEngine.playBooyah();
      this.emitHud();
    }
  }

  public spawnRemoteGloo(evt: { x: number; y: number; z: number; yaw: number }) {
    this.placeGlooWallAt(evt.x, evt.y, evt.z, evt.yaw);
    if (Math.hypot(evt.x - this.playerPos.x, evt.z - this.playerPos.z) < 42) {
      soundEngine.playGlooDeploy();
    }
  }

  public spawnRemoteGrenade(evt: { pos: [number, number, number]; vel: [number, number, number] }) {
    const mesh = createGrenadeModel();
    const pos = new THREE.Vector3(evt.pos[0], evt.pos[1], evt.pos[2]);
    const vel = new THREE.Vector3(evt.vel[0], evt.vel[1], evt.vel[2]);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.activeGrenades.push({ mesh, pos, vel, fuse: 1.75 });
  }

  public removeRemotePlayer(uid: string) {
    const rp = this.remotePlayers.get(uid);
    if (!rp) return;
    rp.alive = false;
    this.scene.remove(rp.rig.root);
    this.remotePlayers.delete(uid);
    this.checkVictoryCondition();
    this.emitHud();
  }

  private emitHud() {
    const aliveBots = this.bots.filter((b) => b.alive).length;
    const activeId = this.getActiveWeaponId();
    const spec = activeId ? WEAPONS[activeId] : null;
    const now = this.clock.getElapsedTime();

    // Find nearby loot or airdrop crate label
    let nearbyLootLabel: string | null = null;
    if (this.phase === 'combat') {
      for (const crate of this.airdropCrates) {
        if (!crate.opened && crate.pos.distanceTo(this.playerPos) < 3.4) {
          nearbyLootLabel = 'Thùng Thính Tiếp Tế';
          break;
        }
      }
      if (!nearbyLootLabel) {
        let bestDist = 3.2;
        for (const drop of this.lootDrops) {
          if (drop.collected) continue;
          const d = drop.position.distanceTo(this.playerPos);
          if (d < bestDist) {
            bestDist = d;
            nearbyLootLabel = drop.label;
          }
        }
      }
    }

    // Minimap blips (friendly teammates + nearby firing enemies + active airdrops) & Teammate HUD status
    const minimapBlips: MinimapBlip[] = [];
    for (const crate of this.airdropCrates) {
      if (!crate.opened) {
        minimapBlips.push({ x: crate.pos.x, z: crate.pos.z, type: 'airdrop' });
      }
    }
    const teammates: TeammateStatus[] = [];
    for (const rp of this.remotePlayers.values()) {
      if (rp.teamId === 0) {
        teammates.push({
          id: rp.uid,
          name: rp.displayName,
          hp: Math.max(0, Math.ceil(rp.hp)),
          maxHp: rp.maxHp,
          alive: rp.alive,
        });
        if (rp.alive) {
          minimapBlips.push({ x: rp.pos.x, z: rp.pos.z, type: 'teammate' });
        }
      }
    }
    for (const bot of this.bots) {
      if (bot.teamId === 0) {
        teammates.push({
          id: bot.id,
          name: bot.name.replace('[ĐỘI] ', ''),
          hp: Math.max(0, Math.ceil(bot.hp)),
          maxHp: bot.maxHp,
          alive: bot.alive,
        });
        if (bot.alive) {
          minimapBlips.push({ x: bot.position.x, z: bot.position.z, type: 'teammate' });
        }
      } else if (bot.alive && now - bot.lastFiredAt < 2.0) {
        minimapBlips.push({ x: bot.position.x, z: bot.position.z, type: 'enemy-firing' });
      }
    }

    const pDist = Math.hypot(this.playerPos.x - this.zoneCenter.x, this.playerPos.z - this.zoneCenter.y);
    const floorY = groundHeightAt(this.playerPos.x, this.playerPos.z, this.mapId);

    let remoteAliveAllies = 0;
    let remoteAliveEnemies = 0;
    for (const rp of this.remotePlayers.values()) {
      if (!rp.alive) continue;
      if (rp.teamId === 0) remoteAliveAllies += 1;
      else remoteAliveEnemies += 1;
    }

    const aliveAllies = (this.hp > 0 ? 1 : 0) + remoteAliveAllies + this.bots.filter((b) => b.alive && b.teamId === 0).length;
    const aliveEnemies =
      remoteAliveEnemies +
      this.bots.filter((b) => b.alive && b.teamId !== 0).length +
      this.pendingEnemyReserves;
    const healDuration = this.selectedCharId === 'medic' ? 1.32 : 2.2;
    const totalMatchPlayers = this.isDuelMatch
      ? 2
      : this.isOnlineMatch
      ? this.onlineHumanCount + this.aiBotCount
      : this.teamMode === 'solo' || this.teamMode === 'squad'
      ? 20
      : this.activeTeamASize + this.activeTeamBSize;

    this.onHudUpdate({
      phase: this.phase,
      mapId: this.mapId,
      cameraMode: this.cameraMode,
      teamMode: this.teamMode,
      queueType: this.queueType,
      isOnlineMatch: this.isOnlineMatch,
      isDuelMatch: this.isDuelMatch,
      isCustomRoomMatch: this.isCustomRoomMatch,
      teamASize: this.activeTeamASize,
      teamBSize: this.activeTeamBSize,
      onlineHumanCount: this.onlineHumanCount,
      aiBotCount: this.aiBotCount,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      ep: Math.floor(this.ep),
      maxEp: this.maxEp,
      vestLevel: this.vestLevel,
      vestDurability: Math.ceil(this.vestDurability),
      helmetLevel: this.helmetLevel,
      helmetDurability: Math.ceil(this.helmetDurability),
      medkits: this.medkits,
      glooWalls: this.glooWalls,
      grenades: this.grenades,
      infiniteGrenades: this.infiniteGrenades,
      activeGlooCount: this.world.glooColliders.length,
      aliveCount: aliveBots + remoteAliveAllies + remoteAliveEnemies + (this.hp > 0 ? 1 : 0),
      allyAliveCount: aliveAllies,
      enemyAliveCount: aliveEnemies,
      totalCount: totalMatchPlayers,
      kills: this.kills,
      damageDealt: this.damageDealt,
      headshots: this.headshots,
      survivalSeconds: Math.floor(this.survivalSeconds),
      activeSlot: this.activeSlot,
      slots: this.slots.map((s) => (s ? { ...s } : null)) as HudSnapshot['slots'],
      weaponLevels: { ...this.weaponLevels },
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - this.reloadTimer / this.reloadDuration : 0,
      isHealing: this.isHealing,
      healProgress: this.isHealing ? 1 - this.healTimer / healDuration : 0,
      isAds: this.isAds,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      isSliding: this.slideTimer > 0,
      isInspecting: this.inspectTimer > 0,
      isSpecialInspect: this.inspectTimer > 0 && this.inspectIsSpecial,
      inspectWeaponName:
        this.inspectTimer > 0 && activeId
          ? getWeaponInspectLabel(
              activeId,
              this.inspectIsSpecial ? MAX_WEAPON_LEVEL : (this.weaponLevels[activeId] ?? 1)
            )
          : null,
      isOutsideZone: this.phase === 'combat' && pDist > this.zoneRadius,
      zonePhase: this.zonePhase + 1,
      zoneTimer: Math.max(0, Math.ceil(this.zoneTimer)),
      zoneShrinking: this.zoneShrinking,
      zoneCenter: { x: this.zoneCenter.x, z: this.zoneCenter.y },
      zoneRadius: this.zoneRadius,
      nextZoneCenter: { x: this.nextZoneCenter.x, z: this.nextZoneCenter.y },
      nextZoneRadius: this.nextZoneRadius,
      playerPos: { x: this.playerPos.x, z: this.playerPos.z, yaw: this.playerYaw },
      planePos: this.phase === 'plane' ? { x: this.planePos.x, z: this.planePos.z, progress: this.planeProgress } : null,
      altitude: Math.max(0, Math.round(this.playerPos.y - floorY)),
      nearbyLootLabel,
      hitMarker: this.hitMarker,
      crosshairSpread: spec ? (this.isAds ? spec.adsSpread : spec.spread) + this.recoilOffset * 0.5 : 0.03,
      pointerLocked: this.pointerLocked,
      placement: this.placement,
      eliminatedBy: this.eliminatedBy,
      killFeed: [...this.killFeed],
      minimapBlips,
      teammates,
      announcement: this.announcement,
      headshotBanner: this.headshotBanner,
      comboCount: this.comboCount,
      comboLabel: this.comboLabel,
      rankPoints: this.rankPoints,
      rankDelta: this.lastRankDelta,
      matchCash: this.matchCash,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.removeEventListener('wheel', this.boundWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.boundContextMenu);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    window.removeEventListener('resize', this.boundResize);
    this.clearMatchEntities();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
