import { User } from 'firebase/auth';
import { useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { AuthScreen } from './components/AuthScreen';
import { HUD } from './components/HUD';
import { LobbyOverlay } from './components/LobbyOverlay';
import { MatchShopModal } from './components/MatchShopModal';
import { MobileHudEditor } from './components/MobileHudEditor';
import { ResultOverlay } from './components/ResultOverlay';
import { SettingsModal } from './components/SettingsModal';
import { SocialPanel } from './components/SocialPanel';
import {
  acceptFriendRequest,
  createUserAccount,
  formatFirebaseAuthError,
  removeFriendship,
  resolveOrProvisionGoogleAccount,
  searchPlayerAccounts,
  sendDirectMessageToFirestore,
  sendFriendRequest,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeAuth,
  subscribeDirectMessages,
  subscribeFriendships,
  syncUserAccountUpdate,
} from './firebase';
import { soundEngine } from './game/audio';
import { GameEngine } from './game/GameEngine';
import {
  CameraMode,
  CASE_DUPLICATE_REFUND,
  CASE_WEAPON_SKIN_PRICE,
  CHAR_SKIN_PRICE,
  CHARACTER_SKINS,
  CharacterId,
  CharacterSkinId,
  CustomMatchConfig,
  DEFAULT_FREE_WEAPON_SKINS,
  DirectMessageDoc,
  FloatingDamage,
  FriendshipDoc,
  GameSettings,
  getWeaponUpgradeCost,
  HudSnapshot,
  isLinkedVipGoogleEmail,
  isVip2016Tag,
  LINKED_VIP_DISPLAY_NAME,
  LINKED_VIP_TAG,
  loadGameSettings,
  MapId,
  MAX_WEAPON_LEVEL,
  PartyRoomState,
  QueueType,
  resolveAccountOwnedCharSkins,
  resolveAccountOwnedWeaponSkins,
  resolveAccountWeaponLevels,
  rollWeaponSkinCase,
  saveGameSettings,
  TeamMode,
  UserAccount,
  VIP_2016_GOLD,
  WEAPON_SKINS,
  WeaponId,
  WeaponSkinId,
} from './game/types';
import {
  DuelInviteEvent,
  LiveDmEvent,
  onlineClient,
  OnlineMatchStartEvent,
  OnlineUserPresence,
  QueueStatus,
} from './network/onlineClient';

const LOCAL_ACCOUNTS_KEY = 'firezone_local_accounts_v1';
const ACTIVE_LOCAL_TAG_KEY = 'firezone_active_local_tag_v1';
const EXPLICIT_SIGNOUT_KEY = 'firezone_explicit_signout_v1';
const CLIENT_ID_KEY = 'firezone_client_id_v1';

function getBrowserClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const created = `c${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
    localStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return `c${Date.now().toString(36)}`;
  }
}

function makeLocalAccountKey(tag: string, displayName: string): string {
  return `${tag}::${displayName.trim().toLowerCase()}`;
}

function loadSavedLocalAccount(tag: string, displayName: string): UserAccount | undefined {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Record<string, UserAccount>;
    if (!parsed || typeof parsed !== 'object') return undefined;
    const key = makeLocalAccountKey(tag, displayName);
    if (parsed[key]) return parsed[key];
    const legacy = parsed[tag];
    if (
      legacy &&
      typeof legacy.displayName === 'string' &&
      legacy.displayName.trim().toLowerCase() === displayName.trim().toLowerCase()
    ) {
      return legacy;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function saveLocalAccountRecord(acc: UserAccount): void {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    const map: Record<string, UserAccount> = raw ? (JSON.parse(raw) as Record<string, UserAccount>) : {};
    map[makeLocalAccountKey(acc.tag, acc.displayName)] = acc;
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(map));
    localStorage.setItem(ACTIVE_LOCAL_TAG_KEY, acc.tag);
    localStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
  } catch {
    // ignore storage failures
  }
}

function buildLocalTagAccount(tagInput: string, nameInput: string): UserAccount {
  const cleanTag = tagInput.replace(/[^0-9]/g, '').slice(0, 6) || '1001';
  const displayName = (nameInput.trim() || `ChiếnBinh${cleanTag}`).slice(0, 24);
  const saved = loadSavedLocalAccount(cleanTag, displayName);
  const resolvedLevels = resolveAccountWeaponLevels(displayName, cleanTag, saved?.weaponLevels);
  const baseGold = isVip2016Tag(cleanTag)
    ? Math.max(VIP_2016_GOLD, saved?.gold ?? VIP_2016_GOLD)
    : saved?.gold ?? 800;

  return {
    uid: saved?.uid || `local_${cleanTag}_${getBrowserClientId()}`,
    displayName,
    tag: cleanTag,
    avatarColor: saved?.avatarColor || '#F59E0B',
    selectedChar: saved?.selectedChar || 'striker',
    charSkinId: saved?.charSkinId || 'default',
    ownedCharSkins: resolveAccountOwnedCharSkins(cleanTag, saved?.ownedCharSkins),
    weaponSkinId: saved?.weaponSkinId || 'standard',
    ownedWeaponSkins: resolveAccountOwnedWeaponSkins(cleanTag, saved?.ownedWeaponSkins),
    gold: baseGold,
    rankPoints: saved?.rankPoints ?? 1000,
    kills: saved?.kills ?? 0,
    wins: saved?.wins ?? 0,
    matchesPlayed: saved?.matchesPlayed ?? 0,
    weaponLevels: resolvedLevels,
  };
}

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // Auth & Profile state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Match configuration & UI modals
  const [selectedChar, setSelectedChar] = useState<CharacterId>('striker');
  const [cameraMode, setCameraMode] = useState<CameraMode>('fpp');
  const [teamMode, setTeamMode] = useState<TeamMode>('10v10');
  const [customConfig, setCustomConfig] = useState<CustomMatchConfig>({
    teamASize: 2,
    teamBSize: 10,
    allowAi: true,
    startStyle: 'plane',
    startingArmor: 0,
  });
  const [queueType, setQueueType] = useState<QueueType>('classic');
  const [mapId, setMapId] = useState<MapId>('bermuda');
  const [charSkinId, setCharSkinId] = useState<CharacterSkinId>('default');
  const [weaponSkinId, setWeaponSkinId] = useState<WeaponSkinId>('standard');
  const [muted, setMuted] = useState(false);
  const [mobileMode, setMobileMode] = useState<boolean>(() => {
    try {
      return window.matchMedia('(pointer: coarse)').matches;
    } catch {
      return false;
    }
  });

  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [showHudEditor, setShowHudEditor] = useState(false);
  const [showArmory, setShowArmory] = useState(false);
  const [showMatchShop, setShowMatchShop] = useState(false);
  const [socialTab, setSocialTab] = useState<'friends' | 'chat' | 'party' | 'duel' | null>(null);

  // Live game HUD state
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [damagePops, setDamagePops] = useState<FloatingDamage[]>([]);
  const [lastGoldEarned, setLastGoldEarned] = useState(0);
  const lastPhaseRef = useRef<string>('lobby');

  // Online, Friends, Party & Chat state
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUserPresence[]>([]);
  const [friendships, setFriendships] = useState<FriendshipDoc[]>([]);
  const [selectedFriendUid, setSelectedFriendUid] = useState<string | null>(null);
  const [dmMessages, setDmMessages] = useState<DirectMessageDoc[]>([]);
  const [liveDms, setLiveDms] = useState<LiveDmEvent[]>([]);
  const [party, setParty] = useState<PartyRoomState | null>(null);
  const [queueStatus, setQueueStatus] = useState<QueueStatus | null>(null);
  const [activeDuelCode, setActiveDuelCode] = useState<string | null>(null);
  const [incomingPartyInvite, setIncomingPartyInvite] = useState<{
    code: string;
    fromName: string;
    teamMode: TeamMode;
    queueType: QueueType;
    mapId: MapId;
  } | null>(null);
  const [incomingDuelInvite, setIncomingDuelInvite] = useState<DuelInviteEvent | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  // Initialize Three.js GameEngine once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new GameEngine(
      host,
      (snapshot) => {
        setHud(snapshot);
      },
      (pop) => {
        setDamagePops((prev) => [...prev.slice(-8), pop]);
        window.setTimeout(() => {
          setDamagePops((prev) => prev.filter((item) => item.id !== pop.id));
        }, 760);
      }
    );
    engineRef.current = engine;
    engine.setSettings(settings);
    engine.setMobileMode(mobileMode);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync GameSettings -> Three.js GameEngine & localStorage
  useEffect(() => {
    saveGameSettings(settings);
    engineRef.current?.setSettings(settings);
  }, [settings]);

  // Sync mobileMode -> Three.js GameEngine (Auto Aim & Auto Fire only run on Mobile)
  useEffect(() => {
    engineRef.current?.setMobileMode(mobileMode);
  }, [mobileMode]);

  // Subscribe to Firebase Auth; when not signed in, show clean login screen with Name & Tag inputs
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsGuest(false);
        setAuthLoading(true);
        try {
          const localFallback = isLinkedVipGoogleEmail(user.email)
            ? loadSavedLocalAccount(LINKED_VIP_TAG, LINKED_VIP_DISPLAY_NAME)
            : undefined;
          const resolved = await resolveOrProvisionGoogleAccount(user, localFallback);
          if (resolved) {
            setAccount(resolved);
            setAuthError(null);
            try {
              localStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
            } catch {
              // ignore
            }
          } else {
            setAccount(null);
          }
        } catch (err) {
          console.error(err);
          setAuthError(formatFirebaseAuthError(err));
        } finally {
          setAuthLoading(false);
          setAuthReady(true);
        }
      } else {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Sync account config -> Three.js GameEngine & WebSocket onlineClient
  useEffect(() => {
    if (!account) return;
    setSelectedChar(account.selectedChar);
    setCharSkinId(account.charSkinId);
    setWeaponSkinId(account.weaponSkinId);
    engineRef.current?.setCharacter(account.selectedChar);
    engineRef.current?.setMatchConfig({
      charSkinId: account.charSkinId,
      weaponSkinId: account.weaponSkinId,
      weaponLevels: account.weaponLevels,
      rankPoints: account.rankPoints,
      infiniteGrenades: isVip2016Tag(account.tag),
    });
    onlineClient.connect(account);
  }, [account]);

  // Subscribe to Firestore Friendships (when logged in with Google)
  useEffect(() => {
    if (!account || isGuest) {
      setFriendships([]);
      return;
    }
    const unsub = subscribeFriendships(account.uid, (list) => {
      setFriendships(list);
    });
    return unsub;
  }, [account, isGuest]);

  // Subscribe to 1v1 Direct Messages with selected friend
  useEffect(() => {
    if (!account || isGuest || !selectedFriendUid) {
      setDmMessages([]);
      return;
    }
    const unsub = subscribeDirectMessages(account.uid, selectedFriendUid, (msgs) => {
      setDmMessages(msgs);
    });
    return unsub;
  }, [account, isGuest, selectedFriendUid]);

  // Subscribe to WebSocket Multiplayer, Presence, Party, Duel & Live Relay events
  useEffect(() => {
    const unsubs = [
      onlineClient.on('ws:connection', (p: { connected: boolean }) => {
        setWsConnected(p.connected);
      }),
      onlineClient.on('presence:list', (p: { users: OnlineUserPresence[] }) => {
        setOnlineUsers(p.users || []);
      }),
      onlineClient.on('chat:dm', (evt: LiveDmEvent) => {
        setLiveDms((prev) => [...prev.slice(-80), evt]);
      }),
      onlineClient.on('friend:notify', (evt: { fromName: string; kind: string }) => {
        showToast(
          evt.kind === 'accepted'
            ? `${evt.fromName} đã đồng ý lời mời kết bạn!`
            : `${evt.fromName} đã gửi lời mời kết bạn cho bạn!`
        );
      }),
      onlineClient.on('party:state', (p: PartyRoomState | null) => {
        setParty(p);
      }),
      onlineClient.on('party:invited', (inv: { code: string; fromName: string; teamMode: TeamMode; queueType: QueueType; mapId: MapId }) => {
        setIncomingPartyInvite(inv);
      }),
      onlineClient.on('queue:status', (qs: QueueStatus) => {
        setQueueStatus(qs.active ? qs : null);
      }),
      onlineClient.on('duel:code_created', (d: { code: string }) => {
        setActiveDuelCode(d.code);
      }),
      onlineClient.on('duel:invited', (inv: DuelInviteEvent) => {
        setIncomingDuelInvite(inv);
      }),
      onlineClient.on('toast:error', (d: { message: string }) => {
        showToast(d.message);
      }),
      onlineClient.on('match:start', (evt: OnlineMatchStartEvent) => {
        setShowArmory(false);
        setSocialTab(null);
        setIncomingPartyInvite(null);
        setIncomingDuelInvite(null);
        setActiveDuelCode(null);
        setQueueStatus(null);
        setMapId(evt.mapId);
        setTeamMode(evt.teamMode);
        setQueueType(evt.queueType);
        engineRef.current?.startOnlineMatch(evt, {
          onState: (s) => onlineClient.send('match:state', s as unknown as Record<string, unknown>),
          onFire: (f) => onlineClient.send('match:fire', f as unknown as Record<string, unknown>),
          onGloo: (g) => onlineClient.send('match:gloo', g as unknown as Record<string, unknown>),
          onGrenade: (gr) => onlineClient.send('match:grenade', gr as unknown as Record<string, unknown>),
        });
      }),
      onlineClient.on('match:remote_state', (s) => {
        engineRef.current?.syncRemotePlayerState(s);
      }),
      onlineClient.on('match:remote_shot', (s) => {
        engineRef.current?.spawnRemoteShot(s);
      }),
      onlineClient.on('match:damaged', (d) => {
        engineRef.current?.applyRemoteDamage(d);
      }),
      onlineClient.on('match:killed', (k) => {
        engineRef.current?.handleRemoteKilled(k);
      }),
      onlineClient.on('match:duel_victory', (v: { winnerUid: string }) => {
        engineRef.current?.handleDuelVictory(v.winnerUid);
      }),
      onlineClient.on('match:remote_gloo', (g) => {
        engineRef.current?.spawnRemoteGloo(g);
      }),
      onlineClient.on('match:remote_grenade', (gr) => {
        engineRef.current?.spawnRemoteGrenade(gr);
      }),
      onlineClient.on('match:player_left', (p: { uid: string }) => {
        engineRef.current?.removeRemotePlayer(p.uid);
      }),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, []);

  // Auto-close In-Match Shop when leaving combat
  useEffect(() => {
    if (hud?.phase !== 'combat') {
      setShowMatchShop(false);
    }
  }, [hud?.phase]);

  // Toggle In-Match Shop with 'B' key during combat
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'KeyB') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (hud?.phase !== 'combat') return;
      e.preventDefault();
      setShowMatchShop((prev) => {
        const next = !prev;
        if (next) {
          engineRef.current?.releasePointerLock();
        } else if (!mobileMode) {
          engineRef.current?.requestPointerLock();
        }
        return next;
      });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud?.phase, mobileMode]);

  // Persist post-match Gold, Rank, Kills & Wins
  useEffect(() => {
    if (!hud) return;
    const prev = lastPhaseRef.current;
    lastPhaseRef.current = hud.phase;
    if (
      (hud.phase === 'victory' || hud.phase === 'eliminated') &&
      prev !== 'victory' &&
      prev !== 'eliminated'
    ) {
      const isVictory = hud.phase === 'victory';
      const goldEarned = (isVictory ? 180 : 60) + hud.kills * 25 + hud.headshots * 15;
      setLastGoldEarned(goldEarned);

      setAccount((curr) => {
        if (!curr) return curr;
        const updated: UserAccount = {
          ...curr,
          gold: curr.gold + goldEarned,
          rankPoints: hud.rankPoints,
          kills: curr.kills + hud.kills,
          wins: curr.wins + (isVictory ? 1 : 0),
          matchesPlayed: curr.matchesPlayed + 1,
        };
        if (isGuest) {
          saveLocalAccountRecord(updated);
        } else {
          void syncUserAccountUpdate(updated);
        }
        return updated;
      });
    }
  }, [hud, isGuest]);

  const persistAccountPatch = (patch: Partial<UserAccount>) => {
    setAccount((curr) => {
      if (!curr) return curr;
      const updated = { ...curr, ...patch };
      if (isGuest) {
        saveLocalAccountRecord(updated);
      } else {
        void syncUserAccountUpdate(updated);
      }
      return updated;
    });
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const user = await signInWithGoogleAccount();
      const localFallback = isLinkedVipGoogleEmail(user.email)
        ? loadSavedLocalAccount(LINKED_VIP_TAG, LINKED_VIP_DISPLAY_NAME)
        : undefined;
      const resolved = await resolveOrProvisionGoogleAccount(user, localFallback);
      if (resolved) {
        setAccount(resolved);
        setIsGuest(false);
        try {
          localStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
        } catch {
          // ignore
        }
        showToast(`Đã đăng nhập Google: ${resolved.displayName} #${resolved.tag}!`);
      }
    } catch (err) {
      console.error(err);
      const formatted = formatFirebaseAuthError(err);
      setAuthError(formatted);
      showToast(formatted);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleTagLogin = (tagInput: string, displayNameInput: string) => {
    setAuthError(null);
    const localAcc = buildLocalTagAccount(tagInput, displayNameInput);
    saveLocalAccountRecord(localAcc);
    setIsGuest(true);
    setAccount(localAcc);
    showToast(`Đã đăng nhập ${localAcc.displayName} #${localAcc.tag}!`);
  };

  const handleCreateProfile = async (input: {
    displayName: string;
    tag: string;
    avatarColor: string;
    selectedChar: CharacterId;
  }) => {
    if (!firebaseUser) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const created = await createUserAccount(firebaseUser, input);
      setAccount(created);
      setIsGuest(false);
      try {
        localStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
      } catch {
        // ignore
      }
    } catch (err) {
      console.error(err);
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePlayGuest = (input: {
    displayName: string;
    tag: string;
    avatarColor: string;
    selectedChar: CharacterId;
  }) => {
    const cleanTag = input.tag.replace(/[^0-9]/g, '').slice(0, 6) || '1001';
    const guestProfile: UserAccount = {
      uid: `local_${cleanTag}_${getBrowserClientId()}`,
      displayName: input.displayName,
      tag: cleanTag,
      avatarColor: input.avatarColor,
      selectedChar: input.selectedChar,
      charSkinId: 'default',
      ownedCharSkins: resolveAccountOwnedCharSkins(cleanTag),
      weaponSkinId: 'standard',
      ownedWeaponSkins: resolveAccountOwnedWeaponSkins(cleanTag),
      gold: isVip2016Tag(cleanTag) ? VIP_2016_GOLD : 800,
      rankPoints: 1000,
      kills: 0,
      wins: 0,
      matchesPlayed: 0,
      weaponLevels: resolveAccountWeaponLevels(input.displayName, cleanTag),
    };
    saveLocalAccountRecord(guestProfile);
    setIsGuest(true);
    setAccount(guestProfile);
  };

  const handleSignOut = async () => {
    onlineClient.disconnect();
    setParty(null);
    setQueueStatus(null);
    try {
      localStorage.setItem(EXPLICIT_SIGNOUT_KEY, '1');
      localStorage.removeItem(ACTIVE_LOCAL_TAG_KEY);
    } catch {
      // ignore
    }
    if (firebaseUser) {
      await signOutAccount();
    }
    setAccount(null);
    setIsGuest(false);
    engineRef.current?.setMatchConfig({ infiniteGrenades: false });
  };

  const handleSelectChar = (charId: CharacterId) => {
    setSelectedChar(charId);
    engineRef.current?.setCharacter(charId);
    persistAccountPatch({ selectedChar: charId });
  };

  const handleCameraModeChange = (mode: CameraMode) => {
    setCameraMode(mode);
    engineRef.current?.setMatchConfig({ cameraMode: mode });
  };

  const handleTeamModeChange = (mode: TeamMode) => {
    setTeamMode(mode);
    engineRef.current?.setMatchConfig({ teamMode: mode });
  };

  const handleCustomConfigChange = (next: CustomMatchConfig) => {
    setCustomConfig(next);
    engineRef.current?.setMatchConfig({ customConfig: next });
  };

  const handleQueueTypeChange = (queue: QueueType) => {
    setQueueType(queue);
    engineRef.current?.setMatchConfig({ queueType: queue });
  };

  const handleMapChange = (nextMap: MapId) => {
    setMapId(nextMap);
    engineRef.current?.setMatchConfig({ mapId: nextMap });
  };

  const handleCharSkinChange = (skin: CharacterSkinId) => {
    if (!account) return;
    const owned = account.ownedCharSkins || ['default'];
    const skinSpec = CHARACTER_SKINS.find((s) => s.id === skin);
    const price = skinSpec?.price ?? CHAR_SKIN_PRICE;

    if (price > 0 && !owned.includes(skin)) {
      if (account.gold < price) {
        showToast(`Cần ${price} Vàng để mua skin ${skinSpec?.name || skin}!`);
        return;
      }
      const nextOwned = [...owned, skin];
      setCharSkinId(skin);
      engineRef.current?.setMatchConfig({ charSkinId: skin });
      persistAccountPatch({
        gold: account.gold - price,
        ownedCharSkins: nextOwned,
        charSkinId: skin,
      });
      soundEngine.playPickup();
      showToast(`Đã mua và trang bị skin ${skinSpec?.name || skin}!`);
      return;
    }

    setCharSkinId(skin);
    engineRef.current?.setMatchConfig({ charSkinId: skin });
    persistAccountPatch({ charSkinId: skin });
  };

  const handleWeaponSkinChange = (skin: WeaponSkinId, knownOwnedSkin?: WeaponSkinId) => {
    if (!account) return;
    const skinSpec = WEAPON_SKINS.find((s) => s.id === skin);
    if (skinSpec?.requiresMaxLevel) {
      const hasMax = Object.values(account.weaponLevels).some((lv) => lv >= MAX_WEAPON_LEVEL);
      if (!hasMax && !isVip2016Tag(account.tag)) {
        showToast(`Cần nâng ít nhất 1 vũ khí lên Lv.${MAX_WEAPON_LEVEL} để dùng skin chuyển động!`);
        return;
      }
    }
    if (skinSpec?.requiresCase) {
      const owned = account.ownedWeaponSkins || DEFAULT_FREE_WEAPON_SKINS;
      if (!owned.includes(skin) && skin !== knownOwnedSkin) {
        showToast(`Mở Hòm Skin (${CASE_WEAPON_SKIN_PRICE.toLocaleString()} Vàng) trong Kho Súng để sở hữu diện mạo này!`);
        return;
      }
    }
    setWeaponSkinId(skin);
    engineRef.current?.setMatchConfig({ weaponSkinId: skin });
    persistAccountPatch({ weaponSkinId: skin });
  };

  const handleOpenWeaponSkinCase = () => {
    if (!account) return null;
    if (account.gold < CASE_WEAPON_SKIN_PRICE) {
      showToast(`Cần ${CASE_WEAPON_SKIN_PRICE.toLocaleString()} Vàng để mở Hòm Skin!`);
      return null;
    }
    const rolled = rollWeaponSkinCase();
    const currOwned = account.ownedWeaponSkins || [...DEFAULT_FREE_WEAPON_SKINS];
    const isNew = !currOwned.includes(rolled.id);
    const refund = isNew ? 0 : CASE_DUPLICATE_REFUND;
    const nextGold = account.gold - CASE_WEAPON_SKIN_PRICE + refund;
    const nextOwned = isNew ? [...currOwned, rolled.id] : currOwned;
    persistAccountPatch({
      gold: nextGold,
      ownedWeaponSkins: nextOwned,
    });
    return { skin: rolled, isNew, refund };
  };

  const handleUpgradeWeapon = (weaponId: WeaponId) => {
    if (!account) return;
    const currentLv = account.weaponLevels[weaponId] ?? 1;
    if (currentLv >= MAX_WEAPON_LEVEL) return;
    const cost = getWeaponUpgradeCost(currentLv);
    if (account.gold < cost) {
      showToast('Không đủ Vàng để nâng cấp vũ khí này.');
      return;
    }
    const nextLevels = {
      ...account.weaponLevels,
      [weaponId]: currentLv + 1,
    };
    engineRef.current?.setMatchConfig({ weaponLevels: nextLevels });
    persistAccountPatch({
      gold: account.gold - cost,
      weaponLevels: nextLevels,
    });
    soundEngine.playPickup();
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleExitMatch = () => {
    if (hud?.isOnlineMatch) {
      onlineClient.leaveMatch();
    }
    engineRef.current?.returnToLobby();
  };

  const handlePlayAgain = () => {
    if (hud?.isOnlineMatch) {
      onlineClient.leaveMatch();
      engineRef.current?.returnToLobby();
      onlineClient.joinQueue(
        teamMode,
        queueType,
        mapId,
        teamMode === 'custom'
          ? { teamASize: customConfig.teamASize, teamBSize: customConfig.teamBSize }
          : undefined
      );
    } else {
      engineRef.current?.startMatch();
    }
  };

  const pendingFriendCount = account
    ? friendships.filter((f) => f.status === 'pending' && f.recipientId === account.uid).length
    : 0;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0B0E14]">
      {/* Dedicated empty Three.js WebGL mount container */}
      <div ref={canvasHostRef} className="absolute inset-0 h-full w-full" />

      {/* Global Toast Notice */}
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-xl border border-amber-400/60 bg-[#0B0E14]/95 px-5 py-2.5 text-xs font-bold text-amber-300 shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* Startup Account / Login Screen */}
      {authReady && !account && (
        <AuthScreen
          mode={firebaseUser ? 'create_profile' : 'login'}
          googleDefaultName={firebaseUser?.displayName || undefined}
          googleEmail={firebaseUser?.email || undefined}
          loading={authLoading}
          errorMsg={authError}
          onGoogleLogin={() => void handleGoogleLogin()}
          onTagLogin={handleTagLogin}
          onCreateProfile={(input) => void handleCreateProfile(input)}
          onPlayGuest={handlePlayGuest}
          onCancelGoogleProfile={() => void handleSignOut()}
        />
      )}

      {/* Lobby UI */}
      {account && hud?.phase === 'lobby' && (
        <LobbyOverlay
          account={account}
          isGuest={isGuest}
          authLoading={authLoading}
          onLinkGoogle={() => void handleGoogleLogin()}
          onSignOut={() => void handleSignOut()}
          selectedChar={selectedChar}
          onSelectChar={handleSelectChar}
          cameraMode={hud.cameraMode ?? cameraMode}
          onSelectCameraMode={handleCameraModeChange}
          teamMode={teamMode}
          onSelectTeamMode={handleTeamModeChange}
          customConfig={customConfig}
          onChangeCustomConfig={handleCustomConfigChange}
          queueType={queueType}
          onSelectQueueType={handleQueueTypeChange}
          mapId={mapId}
          onSelectMap={handleMapChange}
          charSkinId={charSkinId}
          onSelectCharSkin={handleCharSkinChange}
          weaponSkinId={weaponSkinId}
          onSelectWeaponSkin={handleWeaponSkinChange}
          rankPoints={hud.rankPoints}
          mobileMode={mobileMode}
          onToggleMobileMode={() => setMobileMode((v) => !v)}
          wsConnected={wsConnected}
          queueStatus={queueStatus}
          party={party}
          pendingFriendCount={pendingFriendCount}
          incomingPartyInvite={incomingPartyInvite}
          incomingDuelInvite={incomingDuelInvite}
          onAcceptPartyInvite={(code) => {
            onlineClient.joinParty(code);
            setIncomingPartyInvite(null);
            setSocialTab('party');
          }}
          onDismissPartyInvite={() => setIncomingPartyInvite(null)}
          onAcceptDuelInvite={(code) => {
            onlineClient.acceptDuel(code);
            setIncomingDuelInvite(null);
          }}
          onDeclineDuelInvite={(code) => {
            onlineClient.declineDuel(code);
            setIncomingDuelInvite(null);
          }}
          onOpenArmory={() => setShowArmory(true)}
          onOpenSocial={(tab = 'friends') => setSocialTab(tab)}
          onJoinOnlineQueue={() =>
            onlineClient.joinQueue(
              teamMode,
              queueType,
              mapId,
              teamMode === 'custom'
                ? { teamASize: customConfig.teamASize, teamBSize: customConfig.teamBSize }
                : undefined
            )
          }
          onCancelQueue={() => onlineClient.cancelQueue()}
          onStartQueueNow={() => onlineClient.startQueueNow()}
          onStartMatch={() => engineRef.current?.startMatch()}
          onOpenSettings={() => setShowSettings(true)}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Armory & Weapon Levels Modal */}
      {account && showArmory && hud?.phase === 'lobby' && (
        <ArmoryModal
          gold={account.gold}
          weaponSkinId={weaponSkinId}
          ownedWeaponSkins={account.ownedWeaponSkins || DEFAULT_FREE_WEAPON_SKINS}
          weaponLevels={account.weaponLevels}
          onSelectWeaponSkin={handleWeaponSkinChange}
          onOpenWeaponCase={handleOpenWeaponSkinCase}
          onUpgradeWeapon={handleUpgradeWeapon}
          onClose={() => setShowArmory(false)}
        />
      )}

      {/* Social, Friend Search, Chat, Party & 1v1 Duel Modal */}
      {account && socialTab && hud?.phase === 'lobby' && (
        <SocialPanel
          initialTab={socialTab}
          account={account}
          isGuest={isGuest}
          wsConnected={wsConnected}
          onlineUsers={onlineUsers}
          friendships={friendships}
          selectedFriendUid={selectedFriendUid}
          dmMessages={dmMessages}
          liveDms={liveDms}
          party={party}
          activeDuelCode={activeDuelCode}
          selectedMap={mapId}
          onSelectFriendChat={(uid) => setSelectedFriendUid(uid)}
          onSearchPlayers={(kw) => searchPlayerAccounts(kw, account.uid)}
          onSendFriendRequest={async (target) => {
            await sendFriendRequest(
              { uid: account.uid, displayName: account.displayName },
              { uid: target.uid, displayName: target.displayName }
            );
            onlineClient.notifyFriend(target.uid, 'request');
            showToast(`Đã gửi lời mời kết bạn tới ${target.displayName}`);
          }}
          onAcceptFriend={async (pairId, requesterUid) => {
            await acceptFriendRequest(pairId);
            onlineClient.notifyFriend(requesterUid, 'accepted');
          }}
          onRemoveFriend={async (pairId) => {
            await removeFriendship(pairId);
          }}
          onSendDm={async (recipientUid, text) => {
            onlineClient.sendDm(recipientUid, text);
            if (!isGuest) {
              await sendDirectMessageToFirestore(
                { uid: account.uid, displayName: account.displayName },
                recipientUid,
                text
              );
            }
          }}
          onCreateParty={(tMode, qType, mId, custom) => onlineClient.createParty(tMode, qType, mId, custom)}
          onJoinParty={(code) => onlineClient.joinParty(code)}
          onLeaveParty={() => onlineClient.leaveParty()}
          onSwitchPartyTeam={(side, targetUid) => onlineClient.switchPartyTeam(side, targetUid)}
          onInviteToParty={(toUid) => {
            onlineClient.inviteToParty(toUid);
            showToast('Đã gửi lời mời vào phòng đội!');
          }}
          onUpdatePartyConfig={(cfg) => onlineClient.updatePartyConfig(cfg)}
          onSendPartyChat={(text) => onlineClient.sendPartyChat(text)}
          onLaunchPartyMatch={() => onlineClient.launchPartyMatch()}
          onChallengeDuel={(toUid, mId) => onlineClient.challengeDuel(toUid, mId)}
          onJoinDuelCode={(code) => onlineClient.acceptDuel(code)}
          onClose={() => setSocialTab(null)}
        />
      )}

      {/* In-Game HUD */}
      {hud && (hud.phase === 'plane' || hud.phase === 'parachute' || hud.phase === 'combat') && (
        <HUD
          hud={hud}
          damagePops={damagePops}
          muted={muted}
          mobileMode={mobileMode}
          settings={settings}
          onToggleMobileMode={() => setMobileMode((v) => !v)}
          onOpenSettings={() => {
            engineRef.current?.releasePointerLock();
            setShowSettings(true);
          }}
          onToggleMute={handleToggleMute}
          onJumpPlane={() => engineRef.current?.jumpFromPlane()}
          onJump={() => engineRef.current?.triggerJump()}
          onMobileMove={(x, y) => engineRef.current?.setMobileMove(x, y)}
          onMobileLook={(dx, dy) => engineRef.current?.addMobileLook(dx, dy)}
          onSelectSlot={(slot) => engineRef.current?.triggerSlot(slot)}
          onReload={() => engineRef.current?.triggerReload()}
          onHeal={() => engineRef.current?.triggerHeal()}
          onGloo={() => engineRef.current?.triggerGlooWall()}
          onClearGloo={() => engineRef.current?.triggerClearGlooWalls()}
          onThrowGrenade={() => engineRef.current?.triggerThrowGrenade()}
          onInspectWeapon={() => engineRef.current?.triggerInspectWeapon()}
          onToggleCameraMode={() => engineRef.current?.toggleCameraMode()}
          onPickup={() => engineRef.current?.triggerPickup()}
          onToggleAds={() => engineRef.current?.toggleAds()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onFireTouch={(firing) => engineRef.current?.triggerFire(firing)}
          onOpenShop={() => {
            engineRef.current?.releasePointerLock();
            setShowMatchShop(true);
          }}
          onExitMatch={handleExitMatch}
          onLockPointer={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {/* In-Match Weapon & Gear Shop */}
      {hud && hud.phase === 'combat' && showMatchShop && (
        <MatchShopModal
          matchCash={hud.matchCash}
          weaponLevels={hud.weaponLevels}
          onBuyItem={(itemId) => {
            const res = engineRef.current?.buyShopItem(itemId);
            if (res) {
              showToast(res.message);
            }
          }}
          onClose={() => {
            setShowMatchShop(false);
            if (!mobileMode) {
              engineRef.current?.requestPointerLock();
            }
          }}
        />
      )}

      {/* Game & Free Fire Mobile Settings Modal */}
      {showSettings && !showHudEditor && (
        <SettingsModal
          settings={settings}
          mobileMode={mobileMode}
          onToggleMobileMode={() => setMobileMode((v) => !v)}
          onChangeSettings={(next) => setSettings(next)}
          onOpenHudEditor={() => setShowHudEditor(true)}
          onClose={() => {
            setShowSettings(false);
            if (hud?.phase === 'combat' && !mobileMode) {
              engineRef.current?.requestPointerLock();
            }
          }}
        />
      )}

      {/* Interactive Free Fire Mobile Custom HUD Editor */}
      {showHudEditor && (
        <MobileHudEditor
          settings={settings}
          onSave={(next) => {
            setSettings(next);
            setMobileMode(true);
            setShowHudEditor(false);
            showToast('Đã lưu bố cục nút Mobile!');
          }}
          onCancel={() => setShowHudEditor(false)}
        />
      )}

      {/* Post-Match Result Overlay */}
      {hud && (hud.phase === 'victory' || hud.phase === 'eliminated') && (
        <ResultOverlay
          hud={hud}
          goldEarned={lastGoldEarned}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleExitMatch}
        />
      )}
    </div>
  );
}
