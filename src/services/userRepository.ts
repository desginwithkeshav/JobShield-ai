import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  firebaseDb,
  formatFirebaseError,
  isAdminEmail,
  isLiveFirebaseActive,
} from '../lib/firebase';
import type { AccountStatus, AuthProviderType, ManagedUserRecord, UserRole } from '../types/auth';
import { canModifyUserAccount, normalizeAccountStatus } from '../utils/userManagement';

const DEMO_USERS_KEY = 'jobshield_ai_demo_users_registry_v1';

const SEEDED_DEMO_USERS: ManagedUserRecord[] = [
  {
    uid: 'demo-admin-001',
    email: 'jhadharmendra7777@gmail.com',
    displayName: 'Admin User',
    role: 'admin',
    status: 'active',
    provider: 'demo-admin',
    createdAt: '2026-10-02T08:30:00.000Z',
    lastLoginAt: '2027-01-01T11:45:00.000Z',
  },
  {
    uid: 'demo-user-001',
    email: 'alex.student@example.edu',
    displayName: 'Alex Rivera',
    role: 'user',
    status: 'active',
    provider: 'demo-user',
    createdAt: '2026-11-15T10:00:00.000Z',
    lastLoginAt: '2026-12-30T16:12:00.000Z',
  },
];

function readDemoUsers(): ManagedUserRecord[] {
  try {
    const raw = localStorage.getItem(DEMO_USERS_KEY);
    if (!raw) {
      localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(SEEDED_DEMO_USERS));
      return [...SEEDED_DEMO_USERS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [...SEEDED_DEMO_USERS];
  }
}

function writeDemoUsers(users: ManagedUserRecord[]): void {
  localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(users));
}

function mapFirestoreUserDoc(id: string, data: Record<string, unknown>): ManagedUserRecord {
  const email = typeof data.email === 'string' ? data.email : '';
  const roleRaw = data.role;
  const role: UserRole =
    roleRaw === 'admin' || roleRaw === 'user'
      ? roleRaw
      : isAdminEmail(email)
      ? 'admin'
      : 'user';

  const createdAt =
    typeof data.createdAt === 'string' && data.createdAt
      ? data.createdAt
      : typeof data.joinedAt === 'string' && data.joinedAt
      ? data.joinedAt
      : '';

  const lastLoginAt =
    typeof data.lastLoginAt === 'string' && data.lastLoginAt
      ? data.lastLoginAt
      : createdAt;

  return {
    uid: typeof data.uid === 'string' && data.uid ? data.uid : id,
    email,
    displayName:
      typeof data.displayName === 'string' && data.displayName
        ? data.displayName
        : email.split('@')[0] || 'Unnamed User',
    photoURL: typeof data.photoURL === 'string' && data.photoURL ? data.photoURL : undefined,
    role,
    status: normalizeAccountStatus(data.status),
    provider: typeof data.provider === 'string' ? (data.provider as AuthProviderType) : undefined,
    createdAt,
    lastLoginAt,
  };
}

export async function listAllUsers(): Promise<ManagedUserRecord[]> {
  if (isLiveFirebaseActive && firebaseDb) {
    try {
      const snap = await getDocs(query(collection(firebaseDb, 'users'), limit(300)));
      const users = snap.docs.map((d) =>
        mapFirestoreUserDoc(d.id, d.data() as Record<string, unknown>)
      );
      return users.sort((a, b) => {
        const ta = a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0;
        const tb = b.lastLoginAt ? new Date(b.lastLoginAt).getTime() : 0;
        return tb - ta;
      });
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  return [...readDemoUsers()].sort(
    (a, b) => new Date(b.lastLoginAt).getTime() - new Date(a.lastLoginAt).getTime()
  );
}

export async function setUserAccountStatus(
  targetUid: string,
  nextStatus: AccountStatus,
  currentAdminUid: string
): Promise<void> {
  if (!canModifyUserAccount(targetUid, currentAdminUid)) {
    throw new Error('You cannot suspend or modify your own admin account.');
  }

  if (isLiveFirebaseActive && firebaseDb) {
    try {
      await updateDoc(doc(firebaseDb, 'users', targetUid), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  writeDemoUsers(
    readDemoUsers().map((u) => (u.uid === targetUid ? { ...u, status: nextStatus } : u))
  );
}

/**
 * Deletes all documents under `users/{targetUid}/scans` in bounded batches,
 * then removes the `users/{targetUid}` profile document.
 */
export async function deleteUserAndScans(
  targetUid: string,
  currentAdminUid: string
): Promise<void> {
  if (!canModifyUserAccount(targetUid, currentAdminUid)) {
    throw new Error('You cannot delete your own admin account.');
  }

  if (isLiveFirebaseActive && firebaseDb) {
    try {
      const scansCol = collection(firebaseDb, 'users', targetUid, 'scans');
      // Delete subcollection documents in safe batches of up to 400.
      while (true) {
        const snap = await getDocs(query(scansCol, limit(400)));
        if (snap.empty) break;
        const batch = writeBatch(firebaseDb);
        for (const d of snap.docs) {
          batch.delete(d.ref);
        }
        await batch.commit();
        if (snap.size < 400) break;
      }

      await deleteDoc(doc(firebaseDb, 'users', targetUid));
      return;
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  writeDemoUsers(readDemoUsers().filter((u) => u.uid !== targetUid));
}
