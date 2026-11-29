import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Unsubscribe,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  CHARACTER_SKINS,
  CharacterId,
  CharacterSkinId,
  DEFAULT_FREE_WEAPON_SKINS,
  DirectMessageDoc,
  FriendshipDoc,
  LINKED_VIP_DISPLAY_NAME,
  LINKED_VIP_TAG,
  MAX_WEAPON_LEVEL,
  PublicPlayer,
  UserAccount,
  VIP_2016_GOLD,
  WEAPON_SKINS,
  WEAPONS,
  WeaponId,
  WeaponSkinId,
  isLinkedVipGoogleEmail,
  isMaxAllWeaponsAccount,
  isVip2016Tag,
  resolveAccountOwnedCharSkins,
  resolveAccountOwnedWeaponSkins,
  resolveAccountWeaponLevels,
} from './game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeAuth(cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogleAccount(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error || '');
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/popup-blocked') {
    return 'Trình duyệt đã chặn cửa sổ đăng nhập Google (auth/popup-blocked). Hãy cho phép popup hoặc đăng nhập bằng Tên & #Tag ở trên.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Cửa sổ đăng nhập Google đã bị đóng trước khi hoàn tất. Bạn có thể thử lại hoặc đăng nhập bằng Tên & #Tag.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `Tên miền "${host || 'hiện tại'}" chưa được cấp phép Google Auth (auth/unauthorized-domain). Hãy thêm tên miền này trong Firebase Console > Authentication > Settings > Authorized domains, hoặc dùng Tên & #Tag ở trên.`;
  }
  if (code === 'auth/network-request-failed') {
    return 'Lỗi kết nối mạng khi xác thực Google (auth/network-request-failed).';
  }
  if (msg.includes('Missing or insufficient permissions') || code === 'permission-denied') {
    return 'Không đủ quyền truy cập Firestore (permission-denied). Hãy thử đăng nhập lại bằng Google hoặc Tên & #Tag.';
  }
  if (code) {
    return `Lỗi đăng nhập Google (${code}). Bạn có thể thử lại hoặc dùng Tên & #Tag ở trên.`;
  }
  return 'Đăng nhập Google thất bại. Bạn có thể thử lại hoặc dùng Tên & #Tag ở trên.';
}

function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  return cleaned.length >= 2 ? cleaned : 'Chiến Binh';
}

function sanitizeTag(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '').slice(0, 6);
  if (digits.length >= 4) return digits;
  return String(Math.floor(1000 + Math.random() * 9000));
}

function sanitizeColor(hex: string): string {
  return /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : '#F59E0B';
}

function sanitizeCharSkinId(raw: unknown): CharacterSkinId {
  if (typeof raw === 'string' && CHARACTER_SKINS.some((s) => s.id === raw)) {
    return raw as CharacterSkinId;
  }
  return 'default';
}

function sanitizeOwnedCharSkins(raw: unknown, currentSkin: CharacterSkinId): CharacterSkinId[] {
  const validIds = new Set(CHARACTER_SKINS.map((s) => s.id));
  const out = new Set<CharacterSkinId>(['default']);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && validIds.has(item as CharacterSkinId)) {
        out.add(item as CharacterSkinId);
      }
    }
  }
  if (validIds.has(currentSkin)) {
    out.add(currentSkin);
  }
  return Array.from(out).slice(0, 30);
}

function sanitizeWeaponSkinId(raw: unknown): WeaponSkinId {
  if (typeof raw === 'string' && WEAPON_SKINS.some((s) => s.id === raw)) {
    return raw as WeaponSkinId;
  }
  return 'standard';
}

function sanitizeOwnedWeaponSkins(raw: unknown, currentSkin: WeaponSkinId): WeaponSkinId[] {
  const validIds = new Set(WEAPON_SKINS.map((s) => s.id));
  const out = new Set<WeaponSkinId>(DEFAULT_FREE_WEAPON_SKINS);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && validIds.has(item as WeaponSkinId)) {
        out.add(item as WeaponSkinId);
      }
    }
  }
  if (validIds.has(currentSkin)) {
    out.add(currentSkin);
  }
  return Array.from(out).slice(0, 40);
}

export async function fetchUserAccount(uid: string): Promise<UserAccount | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    const displayName = String(d.displayName || 'Chiến Binh');
    const tag = String(d.tag || '1001');
    const storedLevels = (d.weaponLevels as Record<string, number>) || {};
    const weaponLevels = resolveAccountWeaponLevels(displayName, tag, storedLevels);
    const charSkinId = sanitizeCharSkinId(d.charSkinId);
    const sanitizedCharSkins = sanitizeOwnedCharSkins(d.ownedCharSkins, charSkinId);
    const ownedCharSkins = resolveAccountOwnedCharSkins(tag, sanitizedCharSkins);
    const weaponSkinId = sanitizeWeaponSkinId(d.weaponSkinId);
    const sanitizedWeaponSkins = sanitizeOwnedWeaponSkins(d.ownedWeaponSkins, weaponSkinId);
    const ownedWeaponSkins = resolveAccountOwnedWeaponSkins(tag, sanitizedWeaponSkins);

    if (isVip2016Tag(tag)) {
      const missingSkins =
        ownedCharSkins.length !== sanitizedCharSkins.length ||
        ownedWeaponSkins.length !== sanitizedWeaponSkins.length;
      if (missingSkins) {
        void updateDoc(doc(db, 'users', uid), {
          ownedCharSkins,
          ownedWeaponSkins,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
    }

    if (isMaxAllWeaponsAccount(displayName, tag)) {
      const needsSync = (Object.keys(WEAPONS) as WeaponId[]).some(
        (id) => storedLevels[id] !== MAX_WEAPON_LEVEL
      );
      if (needsSync) {
        void updateDoc(doc(db, 'users', uid), {
          weaponLevels,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
    }

    let gold = Math.max(0, Math.round(Number(d.gold ?? 500)));
    if (isVip2016Tag(tag)) {
      const grantedKey = `fz_2016_gold_v1_${uid}`;
      let alreadyGranted = false;
      try {
        alreadyGranted = localStorage.getItem(grantedKey) === '1';
      } catch {
        alreadyGranted = false;
      }
      if (!alreadyGranted && gold < VIP_2016_GOLD) {
        gold = VIP_2016_GOLD;
        void updateDoc(doc(db, 'users', uid), {
          gold,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
      if (gold >= VIP_2016_GOLD) {
        try {
          localStorage.setItem(grantedKey, '1');
        } catch {
          // ignore
        }
      }
    }

    return {
      uid: String(d.uid || uid),
      email: typeof d.email === 'string' ? d.email : undefined,
      displayName,
      tag,
      avatarColor: String(d.avatarColor || '#F59E0B'),
      selectedChar: (d.selectedChar as CharacterId) || 'striker',
      charSkinId,
      ownedCharSkins,
      weaponSkinId,
      ownedWeaponSkins,
      gold,
      rankPoints: Number(d.rankPoints ?? 1000),
      kills: Number(d.kills ?? 0),
      wins: Number(d.wins ?? 0),
      matchesPlayed: Number(d.matchesPlayed ?? 0),
      weaponLevels,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserAccount(
  user: User,
  input: {
    displayName: string;
    tag: string;
    avatarColor: string;
    selectedChar: CharacterId;
  }
): Promise<UserAccount> {
  const uid = user.uid;
  const displayName = sanitizeDisplayName(input.displayName);
  const tag = sanitizeTag(input.tag);
  const avatarColor = sanitizeColor(input.avatarColor);
  const weaponLevels = resolveAccountWeaponLevels(displayName, tag);
  const initialGold = isVip2016Tag(tag) ? VIP_2016_GOLD : 600;
  const initialOwnedCharSkins = resolveAccountOwnedCharSkins(tag);
  const initialOwnedWeaponSkins = resolveAccountOwnedWeaponSkins(tag);

  const userPayload: Record<string, unknown> = {
    uid,
    displayName,
    tag,
    avatarColor,
    selectedChar: input.selectedChar,
    charSkinId: 'default',
    ownedCharSkins: initialOwnedCharSkins,
    weaponSkinId: 'standard',
    ownedWeaponSkins: initialOwnedWeaponSkins,
    gold: initialGold,
    rankPoints: 1000,
    kills: 0,
    wins: 0,
    matchesPlayed: 0,
    weaponLevels,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (user.email) {
    userPayload.email = user.email.slice(0, 160);
  }

  const publicPayload = {
    uid,
    displayName,
    searchName: displayName.toLowerCase().slice(0, 32),
    tag,
    avatarColor,
    selectedChar: input.selectedChar,
    rankPoints: 1000,
    kills: 0,
    wins: 0,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid), userPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }

  try {
    await setDoc(doc(db, 'publicPlayers', uid), publicPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `publicPlayers/${uid}`);
  }

  return {
    uid,
    email: user.email ?? undefined,
    displayName,
    tag,
    avatarColor,
    selectedChar: input.selectedChar,
    charSkinId: 'default',
    ownedCharSkins: initialOwnedCharSkins,
    weaponSkinId: 'standard',
    ownedWeaponSkins: initialOwnedWeaponSkins,
    gold: initialGold,
    rankPoints: 1000,
    kills: 0,
    wins: 0,
    matchesPlayed: 0,
    weaponLevels,
  };
}

const inFlightGoogleAccountResolution = new Map<string, Promise<UserAccount | null>>();

export function resolveOrProvisionGoogleAccount(
  user: User,
  localFallback?: UserAccount
): Promise<UserAccount | null> {
  const existingTask = inFlightGoogleAccountResolution.get(user.uid);
  if (existingTask) return existingTask;

  const task = (async (): Promise<UserAccount | null> => {
    const existing = await fetchUserAccount(user.uid);
    const isLinkedVip = Boolean(user.emailVerified) && isLinkedVipGoogleEmail(user.email);

    if (!isLinkedVip) {
      return existing;
    }

    if (!existing) {
      const created = await createUserAccount(user, {
        displayName: LINKED_VIP_DISPLAY_NAME,
        tag: LINKED_VIP_TAG,
        avatarColor: localFallback?.avatarColor || '#F59E0B',
        selectedChar: localFallback?.selectedChar || 'striker',
      });

      if (localFallback) {
        const merged: UserAccount = {
          ...created,
          charSkinId: localFallback.charSkinId || created.charSkinId,
          weaponSkinId: localFallback.weaponSkinId || created.weaponSkinId,
          gold: Math.max(created.gold, localFallback.gold ?? 0),
          rankPoints: Math.max(created.rankPoints, localFallback.rankPoints ?? 1000),
          kills: Math.max(created.kills, localFallback.kills ?? 0),
          wins: Math.max(created.wins, localFallback.wins ?? 0),
          matchesPlayed: Math.max(created.matchesPlayed, localFallback.matchesPlayed ?? 0),
          ownedCharSkins: resolveAccountOwnedCharSkins(LINKED_VIP_TAG, localFallback.ownedCharSkins),
          ownedWeaponSkins: resolveAccountOwnedWeaponSkins(LINKED_VIP_TAG, localFallback.ownedWeaponSkins),
          weaponLevels: resolveAccountWeaponLevels(LINKED_VIP_DISPLAY_NAME, LINKED_VIP_TAG, localFallback.weaponLevels),
        };
        await syncUserAccountUpdate(merged);
        return merged;
      }

      return created;
    }

    const needsIdentitySync =
      existing.displayName !== LINKED_VIP_DISPLAY_NAME || existing.tag !== LINKED_VIP_TAG;
    const upgradedCharSkins = resolveAccountOwnedCharSkins(LINKED_VIP_TAG, existing.ownedCharSkins);
    const upgradedWeaponSkins = resolveAccountOwnedWeaponSkins(LINKED_VIP_TAG, existing.ownedWeaponSkins);
    const upgradedWeaponLevels = resolveAccountWeaponLevels(
      LINKED_VIP_DISPLAY_NAME,
      LINKED_VIP_TAG,
      existing.weaponLevels
    );
    const needsUpgradeSync =
      needsIdentitySync ||
      existing.gold < VIP_2016_GOLD ||
      upgradedCharSkins.length !== (existing.ownedCharSkins?.length ?? 0) ||
      upgradedWeaponSkins.length !== (existing.ownedWeaponSkins?.length ?? 0);

    if (!needsUpgradeSync) {
      return existing;
    }

    const upgraded: UserAccount = {
      ...existing,
      displayName: LINKED_VIP_DISPLAY_NAME,
      tag: LINKED_VIP_TAG,
      gold: Math.max(
        existing.gold,
        needsIdentitySync ? localFallback?.gold ?? 0 : 0,
        VIP_2016_GOLD
      ),
      rankPoints: needsIdentitySync
        ? Math.max(existing.rankPoints, localFallback?.rankPoints ?? 1000)
        : existing.rankPoints,
      kills: needsIdentitySync
        ? Math.max(existing.kills, localFallback?.kills ?? 0)
        : existing.kills,
      wins: needsIdentitySync
        ? Math.max(existing.wins, localFallback?.wins ?? 0)
        : existing.wins,
      matchesPlayed: needsIdentitySync
        ? Math.max(existing.matchesPlayed, localFallback?.matchesPlayed ?? 0)
        : existing.matchesPlayed,
      charSkinId:
        needsIdentitySync && existing.charSkinId === 'default' && localFallback?.charSkinId
          ? localFallback.charSkinId
          : existing.charSkinId,
      weaponSkinId:
        needsIdentitySync && existing.weaponSkinId === 'standard' && localFallback?.weaponSkinId
          ? localFallback.weaponSkinId
          : existing.weaponSkinId,
      ownedCharSkins: upgradedCharSkins,
      ownedWeaponSkins: upgradedWeaponSkins,
      weaponLevels: upgradedWeaponLevels,
    };

    await syncUserAccountUpdate(upgraded);
    return upgraded;
  })().finally(() => {
    inFlightGoogleAccountResolution.delete(user.uid);
  });

  inFlightGoogleAccountResolution.set(user.uid, task);
  return task;
}

export async function syncUserAccountUpdate(account: UserAccount): Promise<void> {
  const uid = account.uid;
  const displayName = sanitizeDisplayName(account.displayName);
  const tag = sanitizeTag(account.tag);
  const avatarColor = sanitizeColor(account.avatarColor);

  const weaponLevels = resolveAccountWeaponLevels(displayName, tag, account.weaponLevels);
  const charSkinId = sanitizeCharSkinId(account.charSkinId);
  const ownedCharSkins = resolveAccountOwnedCharSkins(
    tag,
    sanitizeOwnedCharSkins(account.ownedCharSkins, charSkinId)
  );
  const weaponSkinId = sanitizeWeaponSkinId(account.weaponSkinId);
  const ownedWeaponSkins = resolveAccountOwnedWeaponSkins(
    tag,
    sanitizeOwnedWeaponSkins(account.ownedWeaponSkins, weaponSkinId)
  );

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName,
      tag,
      avatarColor,
      selectedChar: account.selectedChar,
      charSkinId,
      ownedCharSkins,
      weaponSkinId,
      ownedWeaponSkins,
      gold: Math.max(0, Math.round(account.gold)),
      rankPoints: Math.max(0, Math.round(account.rankPoints)),
      kills: Math.max(0, Math.round(account.kills)),
      wins: Math.max(0, Math.round(account.wins)),
      matchesPlayed: Math.max(0, Math.round(account.matchesPlayed)),
      weaponLevels,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  try {
    await setDoc(
      doc(db, 'publicPlayers', uid),
      {
        uid,
        displayName,
        searchName: displayName.toLowerCase().slice(0, 32),
        tag,
        avatarColor,
        selectedChar: account.selectedChar,
        rankPoints: Math.max(0, Math.round(account.rankPoints)),
        kills: Math.max(0, Math.round(account.kills)),
        wins: Math.max(0, Math.round(account.wins)),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicPlayers/${uid}`);
  }
}

export async function searchPlayerAccounts(keyword: string, excludeUid?: string): Promise<PublicPlayer[]> {
  const path = 'publicPlayers';
  const clean = keyword.trim().toLowerCase();
  try {
    let docsSnap;
    if (clean.startsWith('#') && clean.slice(1).length >= 4) {
      const tagQ = clean.slice(1).replace(/[^0-9]/g, '');
      docsSnap = await getDocs(query(collection(db, path), where('tag', '==', tagQ), limit(20)));
    } else {
      docsSnap = await getDocs(query(collection(db, path), orderBy('rankPoints', 'desc'), limit(40)));
    }
    const results: PublicPlayer[] = [];
    docsSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (excludeUid && d.uid === excludeUid) return;
      const p: PublicPlayer = {
        uid: String(d.uid),
        displayName: String(d.displayName),
        searchName: String(d.searchName || ''),
        tag: String(d.tag || '0000'),
        avatarColor: String(d.avatarColor || '#F59E0B'),
        selectedChar: (d.selectedChar as CharacterId) || 'striker',
        rankPoints: Number(d.rankPoints ?? 1000),
        kills: Number(d.kills ?? 0),
        wins: Number(d.wins ?? 0),
      };
      if (!clean) {
        results.push(p);
      } else {
        const needle = clean.replace(/^#/, '');
        if (p.searchName.includes(needle) || p.tag.includes(needle) || p.uid.toLowerCase().includes(needle)) {
          results.push(p);
        }
      }
    });
    return results.slice(0, 20);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function getPairId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export async function sendFriendRequest(
  me: { uid: string; displayName: string },
  target: { uid: string; displayName: string }
): Promise<void> {
  if (me.uid === target.uid) return;
  const pairId = getPairId(me.uid, target.uid);
  const path = `friendships/${pairId}`;
  const users = me.uid < target.uid ? [me.uid, target.uid] : [target.uid, me.uid];
  try {
    const existingSnap = await getDoc(doc(db, 'friendships', pairId));
    if (existingSnap.exists()) return;
    await setDoc(doc(db, 'friendships', pairId), {
      users,
      requesterId: me.uid,
      recipientId: target.uid,
      requesterName: sanitizeDisplayName(me.displayName),
      recipientName: sanitizeDisplayName(target.displayName),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptFriendRequest(pairId: string): Promise<void> {
  const path = `friendships/${pairId}`;
  try {
    await updateDoc(doc(db, 'friendships', pairId), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeFriendship(pairId: string): Promise<void> {
  const path = `friendships/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendships', pairId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeFriendships(
  uid: string,
  cb: (list: FriendshipDoc[]) => void
): Unsubscribe {
  const path = 'friendships';
  const q = query(collection(db, path), where('users', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: FriendshipDoc[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          users: Array.isArray(d.users) ? d.users.map(String) : [],
          requesterId: String(d.requesterId),
          recipientId: String(d.recipientId),
          requesterName: String(d.requesterName),
          recipientName: String(d.recipientName),
          status: d.status === 'accepted' ? 'accepted' : 'pending',
        });
      });
      cb(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function sendDirectMessageToFirestore(
  me: { uid: string; displayName: string },
  friendUid: string,
  text: string
): Promise<void> {
  const cleanText = text.trim().slice(0, 300);
  if (!cleanText) return;
  const path = 'directMessages';
  const participants = me.uid < friendUid ? [me.uid, friendUid] : [friendUid, me.uid];
  const roomKey = getPairId(me.uid, friendUid);
  try {
    await addDoc(collection(db, path), {
      participants,
      roomKey,
      senderId: me.uid,
      recipientId: friendUid,
      senderName: sanitizeDisplayName(me.displayName),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeDirectMessages(
  myUid: string,
  friendUid: string,
  cb: (msgs: DirectMessageDoc[]) => void
): Unsubscribe {
  const path = 'directMessages';
  const roomKey = getPairId(myUid, friendUid);
  const q = query(
    collection(db, path),
    where('participants', 'array-contains', myUid),
    where('roomKey', '==', roomKey),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: DirectMessageDoc[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const ts = d.createdAt && typeof d.createdAt.toMillis === 'function' ? d.createdAt.toMillis() : Date.now();
        msgs.push({
          id: docSnap.id,
          participants: Array.isArray(d.participants) ? d.participants.map(String) : [],
          roomKey: String(d.roomKey),
          senderId: String(d.senderId),
          recipientId: String(d.recipientId),
          senderName: String(d.senderName),
          text: String(d.text),
          createdAtMs: ts,
        });
      });
      msgs.sort((a, b) => a.createdAtMs - b.createdAtMs);
      cb(msgs);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
