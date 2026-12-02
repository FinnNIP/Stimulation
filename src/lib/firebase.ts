import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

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
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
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
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const googleProvider = new GoogleAuthProvider();
SCOPES.forEach((scope) => googleProvider.addScope(scope));

let isSigningIn = false;
let cachedDriveAccessToken: string | null = null;

export function subscribeAuthState(
  onUserChange: (user: User | null, hasDriveToken: boolean) => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedDriveAccessToken = null;
      onUserChange(null, false);
      return;
    }
    if (!isSigningIn) {
      onUserChange(user, Boolean(cachedDriveAccessToken));
    }
  });
}

export async function signInWithGoogle(): Promise<{
  user: User;
  driveAccessToken: string | null;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedDriveAccessToken = credential?.accessToken ?? null;
    return {
      user: result.user,
      driveAccessToken: cachedDriveAccessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogle() {
  cachedDriveAccessToken = null;
  await signOut(auth);
}

export function getCachedDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export async function getFirebaseIdToken(): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  return await user.getIdToken();
}

export interface FirestoreValleyJournal {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  valleyDay: number;
  pinned: boolean;
  createdAtMs: number;
}

const JOURNAL_COLLECTION = 'valleyJournals';

export function subscribeValleyJournals(
  uid: string,
  onEntries: (entries: FirestoreValleyJournal[]) => void,
  onError?: (err: Error) => void
) {
  const q = query(collection(db, JOURNAL_COLLECTION), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items: FirestoreValleyJournal[] = snap.docs
        .map((d) => {
          const data = d.data();
          const created = data.createdAt as Timestamp | undefined;
          return {
            id: d.id,
            ownerId: String(data.ownerId || uid),
            title: String(data.title || ''),
            content: String(data.content || ''),
            valleyDay: typeof data.valleyDay === 'number' ? data.valleyDay : 1,
            pinned: Boolean(data.pinned),
            createdAtMs: created && typeof created.toMillis === 'function' ? created.toMillis() : 0,
          };
        })
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAtMs - a.createdAtMs);
      onEntries(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, JOURNAL_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function createValleyJournalEntry(input: {
  title: string;
  content: string;
  valleyDay: number;
}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập Google trước.');
  const cleanTitle = input.title.trim().slice(0, 140);
  const cleanContent = input.content.trim().slice(0, 2000);
  const safeDay = Math.max(1, Math.min(100000, Math.floor(input.valleyDay || 1)));
  if (!cleanTitle || !cleanContent) {
    throw new Error('Tiêu đề và nội dung không được để trống.');
  }
  const entryId = `jr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `${JOURNAL_COLLECTION}/${entryId}`;
  try {
    await setDoc(doc(db, JOURNAL_COLLECTION, entryId), {
      ownerId: user.uid,
      title: cleanTitle,
      content: cleanContent,
      valleyDay: safeDay,
      pinned: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function togglePinValleyJournalEntry(entryId: string, pinned: boolean) {
  const path = `${JOURNAL_COLLECTION}/${entryId}`;
  try {
    await updateDoc(doc(db, JOURNAL_COLLECTION, entryId), {
      pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteValleyJournalEntry(entryId: string) {
  const path = `${JOURNAL_COLLECTION}/${entryId}`;
  try {
    await deleteDoc(doc(db, JOURNAL_COLLECTION, entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
