import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported, type Analytics } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

/**
 * JobShield AI — Firebase Configuration
 *
 * Connected to live Firebase project `jobshield-ai-ffea9`.
 * Environment variables (VITE_FIREBASE_*) still take precedence if provided.
 */
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCKtylEXK_950yi8GmI6dMdlDMN87DTdmw',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'jobshield-ai-ffea9.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'jobshield-ai-ffea9',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'jobshield-ai-ffea9.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '936033217357',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:936033217357:web:6fcd5faa60057630d8e504',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-2M7J02354R',
};

/**
 * Email addresses granted Admin Dashboard access in the client UI.
 * Keep this allowlist synchronized with `firestore.rules`
 * (or migrate to Firebase Auth custom claims for larger teams).
 */
export const ADMIN_EMAILS: string[] = [
  'jhadharmendra7777@gmail.com',
];

function isPlaceholder(value: string | undefined): boolean {
  if (!value || !value.trim()) return true;
  return (
    value.includes('YOUR_') ||
    value.includes('REPLACE_') ||
    value === 'demo' ||
    value === 'placeholder'
  );
}

export const isFirebaseConfigured: boolean =
  !isPlaceholder(firebaseConfig.apiKey) &&
  !isPlaceholder(firebaseConfig.authDomain) &&
  !isPlaceholder(firebaseConfig.projectId) &&
  !isPlaceholder(firebaseConfig.appId);

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return ADMIN_EMAILS.some((admin) => admin.trim().toLowerCase() === normalized);
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;
let analyticsInstance: Analytics | null = null;

if (isFirebaseConfigured) {
  try {
    appInstance = initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
    googleProviderInstance = new GoogleAuthProvider();
    googleProviderInstance.setCustomParameters({ prompt: 'select_account' });

    if (typeof window !== 'undefined' && firebaseConfig.measurementId) {
      void isAnalyticsSupported()
        .then((supported) => {
          if (supported && appInstance) {
            analyticsInstance = getAnalytics(appInstance);
          }
        })
        .catch(() => {
          // Ignore analytics errors when blocked by browser privacy extensions.
        });
    }
  } catch (err) {
    console.warn('[JobShield Firebase] Failed to initialize live SDK, falling back to Local Demo Mode:', err);
    appInstance = null;
    authInstance = null;
    dbInstance = null;
    googleProviderInstance = null;
    analyticsInstance = null;
  }
}

export const firebaseApp = appInstance;
export const firebaseAuth = authInstance;
export const firebaseDb = dbInstance;
export const googleAuthProvider = googleProviderInstance;
export const getFirebaseAnalytics = (): Analytics | null => analyticsInstance;

export const isLiveFirebaseActive = Boolean(firebaseAuth && firebaseDb);

/**
 * Translates Firebase Auth & Firestore error codes into plain-language guidance.
 */
export function formatFirebaseError(error: unknown): string {
  const errObj = error as { code?: string; message?: string };
  const code = errObj?.code || '';
  const msg = errObj?.message || '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google Sign-In. Add your app domain under Firebase Console > Authentication > Settings > Authorized domains.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before finishing. Please try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups for this site and retry.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Double-check your credentials or create an account.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email address. Switch to Sign In instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is disabled. Enable it in Firebase Console > Authentication > Sign-in method.';
    case 'permission-denied':
      return `Permission denied by Firestore security rules for project "${firebaseConfig.projectId}". Publish firestore.rules under Firebase Console > Firestore Database > Rules and confirm you are signed in with the right account.`;
    case 'unavailable':
      return 'Cloud Firestore is temporarily unreachable. Check your internet connection and try again.';
    default:
      if (/permission[-_ ]denied/i.test(msg)) {
        return `Permission denied by Firestore security rules for project "${firebaseConfig.projectId}". Publish firestore.rules under Firebase Console > Firestore Database > Rules and verify your account role.`;
      }
      if (/unauthorized[-_ ]domain/i.test(msg)) {
        return 'This domain is not listed under Firebase Console > Authentication > Settings > Authorized domains.';
      }
      return msg || 'An unexpected authentication or database error occurred.';
  }
}
