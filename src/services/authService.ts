import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  firebaseAuth,
  firebaseDb,
  formatFirebaseError,
  googleAuthProvider,
  isAdminEmail,
  isLiveFirebaseActive,
} from '../lib/firebase';
import type { AccountStatus, AppUser } from '../types/auth';
import {
  mergeLoginProfilePreserveStatus,
  normalizeAccountStatus,
} from '../utils/userManagement';

const DEMO_USER_STORAGE_KEY = 'jobshield_ai_demo_user_v1';

function mapFirebaseUser(
  fbUser: FirebaseUser,
  joinedAtFallback?: string,
  status: AccountStatus = 'active'
): AppUser {
  const email = fbUser.email || '';
  const providerId = fbUser.providerData[0]?.providerId || 'password';
  return {
    uid: fbUser.uid,
    email,
    displayName: fbUser.displayName || email.split('@')[0] || 'JobShield User',
    photoURL: fbUser.photoURL || undefined,
    role: isAdminEmail(email) ? 'admin' : 'user',
    status,
    provider: providerId.includes('google') ? 'google' : 'password',
    joinedAt: joinedAtFallback || fbUser.metadata.creationTime || new Date().toISOString(),
    isDemo: false,
  };
}

function readDemoUser(): AppUser | null {
  try {
    const raw = localStorage.getItem(DEMO_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppUser;
    if (!parsed?.uid || !parsed?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeDemoUser(user: AppUser | null): void {
  try {
    if (!user) {
      localStorage.removeItem(DEMO_USER_STORAGE_KEY);
    } else {
      localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(user));
    }
  } catch {
    // ignore storage errors
  }
}

async function upsertUserProfileInFirestore(
  user: AppUser
): Promise<{ joinedAt: string; status: AccountStatus }> {
  if (!firebaseDb) return { joinedAt: user.joinedAt, status: 'active' };
  const userRef = doc(firebaseDb, 'users', user.uid);
  const nowIso = new Date().toISOString();

  try {
    const existingSnap = await getDoc(userRef);
    const existingData = existingSnap.exists()
      ? (existingSnap.data() as Record<string, unknown>)
      : null;

    const merged = mergeLoginProfilePreserveStatus(existingData, {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      role: isAdminEmail(user.email) ? 'admin' : 'user',
      provider: user.provider,
      nowIso,
      fallbackCreatedAt: user.joinedAt,
    });

    await setDoc(
      userRef,
      {
        ...merged,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    return { joinedAt: merged.createdAt, status: merged.status };
  } catch (err) {
    console.warn('[JobShield Profile Sync]', formatFirebaseError(err));
    return { joinedAt: user.joinedAt, status: user.status ?? 'active' };
  }
}

export function subscribeToAuth(onChange: (user: AppUser | null) => void): () => void {
  if (isLiveFirebaseActive && firebaseAuth) {
    return onAuthStateChanged(firebaseAuth, async (fbUser) => {
      if (!fbUser) {
        onChange(null);
        return;
      }
      const mapped = mapFirebaseUser(fbUser);
      const { joinedAt, status } = await upsertUserProfileInFirestore(mapped);
      onChange({ ...mapped, joinedAt, status });
    });
  }

  // Local Demo Mode
  onChange(readDemoUser());
  return () => {
    // no-op unsubscribe
  };
}

/**
 * Listens in real time to `users/{uid}` so account suspension takes effect immediately.
 */
export function subscribeToUserAccountStatus(
  uid: string,
  onStatusChange: (status: AccountStatus) => void
): () => void {
  if (!isLiveFirebaseActive || !firebaseDb || !uid) {
    return () => {
      // no-op unsubscribe
    };
  }
  const userRef = doc(firebaseDb, 'users', uid);
  return onSnapshot(
    userRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        return;
      }
      const data = snapshot.data() as Record<string, unknown>;
      onStatusChange(normalizeAccountStatus(data.status));
    },
    (err) => {
      console.warn('[JobShield Status Watch]', formatFirebaseError(err));
    }
  );
}

export async function signInWithGoogle(): Promise<AppUser> {
  if (isLiveFirebaseActive && firebaseAuth && googleAuthProvider) {
    try {
      const cred = await signInWithPopup(firebaseAuth, googleAuthProvider);
      const user = mapFirebaseUser(cred.user);
      const { joinedAt, status } = await upsertUserProfileInFirestore(user);
      return { ...user, joinedAt, status };
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  // Demo fallback when placeholders remain in firebase.ts
  const demoUser: AppUser = {
    uid: 'demo-user-001',
    email: 'alex.student@example.edu',
    displayName: 'Alex Rivera',
    role: 'user',
    provider: 'demo-user',
    joinedAt: '2026-11-15T10:00:00.000Z',
    isDemo: true,
  };
  writeDemoUser(demoUser);
  return demoUser;
}

export async function signInWithEmail(email: string, password: string): Promise<AppUser> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    throw new Error('Enter a valid email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  if (isLiveFirebaseActive && firebaseAuth) {
    try {
      const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, password);
      const user = mapFirebaseUser(cred.user);
      const { joinedAt, status } = await upsertUserProfileInFirestore(user);
      return { ...user, joinedAt, status };
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  // Demo fallback
  const adminRole = isAdminEmail(cleanEmail);
  const demoUser: AppUser = {
    uid: adminRole ? 'demo-admin-001' : `demo-user-${cleanEmail.replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
    email: cleanEmail,
    displayName: adminRole ? 'Security Admin' : cleanEmail.split('@')[0] || 'Demo User',
    role: adminRole ? 'admin' : 'user',
    provider: adminRole ? 'demo-admin' : 'demo-user',
    joinedAt: '2026-12-01T09:00:00.000Z',
    isDemo: true,
  };
  writeDemoUser(demoUser);
  return demoUser;
}

export async function signUpWithEmail(
  displayName: string,
  email: string,
  password: string
): Promise<AppUser> {
  const cleanName = displayName.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (cleanName.length < 2) {
    throw new Error('Enter your name (at least 2 characters).');
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    throw new Error('Enter a valid email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  if (isLiveFirebaseActive && firebaseAuth) {
    try {
      const cred = await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      const user = mapFirebaseUser({ ...cred.user, displayName: cleanName } as FirebaseUser);
      const { joinedAt, status } = await upsertUserProfileInFirestore(user);
      return { ...user, joinedAt, status };
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  // Demo fallback
  const adminRole = isAdminEmail(cleanEmail);
  const demoUser: AppUser = {
    uid: adminRole ? 'demo-admin-001' : `demo-user-${cleanEmail.replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
    email: cleanEmail,
    displayName: cleanName,
    role: adminRole ? 'admin' : 'user',
    provider: adminRole ? 'demo-admin' : 'demo-user',
    joinedAt: new Date().toISOString(),
    isDemo: true,
  };
  writeDemoUser(demoUser);
  return demoUser;
}

export async function signInAsDemoRole(role: 'user' | 'admin'): Promise<AppUser> {
  const demoUser: AppUser =
    role === 'admin'
      ? {
          uid: 'demo-admin-001',
          email: 'admin@jobshield.ai',
          displayName: 'Elena Vance (Admin)',
          role: 'admin',
          provider: 'demo-admin',
          joinedAt: '2026-10-02T08:30:00.000Z',
          isDemo: true,
        }
      : {
          uid: 'demo-user-001',
          email: 'alex.student@example.edu',
          displayName: 'Alex Rivera',
          role: 'user',
          provider: 'demo-user',
          joinedAt: '2026-11-15T10:00:00.000Z',
          isDemo: true,
        };
  writeDemoUser(demoUser);
  return demoUser;
}

export async function signOutUser(): Promise<void> {
  if (isLiveFirebaseActive && firebaseAuth) {
    try {
      await firebaseSignOut(firebaseAuth);
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }
  writeDemoUser(null);
}
