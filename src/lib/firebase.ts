import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  type Auth,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';

/** Firebase web configuration, supplied via Vite env vars. */
export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

function readFirebaseConfig(): FirebaseConfig | null {
  if (typeof import.meta.env === 'undefined') return null;
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
  const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;
  const measurementId = import.meta.env.VITE_FIREBASE_MEASUREMENT_ID;

  if (!apiKey || !authDomain || !projectId || !appId) return null;

  return { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId, measurementId };
}

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;

/** Returns the Firebase Auth instance, initializing the app lazily on first use. */
export function getFirebaseAuth(): Auth | null {
  const config = readFirebaseConfig();
  if (!config) return null;

  firebaseApp = getApps().find((app) => app.name === '[DEFAULT]') ?? initializeApp(config);

  if (!firebaseAuth) {
    firebaseAuth = getAuth(firebaseApp!);
  }
  return firebaseAuth;
}

/** Sign in with email and password via Firebase. Returns the user's ID token. */
export async function firebaseSignInWithEmailPassword(
  email: string,
  password: string,
): Promise<string> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase is not configured.');
  }
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user.getIdToken();
}

/** Sign in with Google via a popup via Firebase. Returns the user's ID token. */
export async function firebaseSignInWithGoogle(): Promise<string> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase is not configured.');
  }
  const provider = new GoogleAuthProvider();
  const userCredential = await signInWithPopup(auth, provider);
  return userCredential.user.getIdToken();
}

/** Returns the currently signed-in Firebase user, if any. */
export function getFirebaseUser(): User | null {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  return auth.currentUser;
}

export async function firebaseRegister(email: string, password: string, displayName: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error('Firebase is not configured.');
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  try {
    await updateProfile(credential.user, { displayName });
    await sendEmailVerification(credential.user);
  } finally {
    await signOut(auth);
  }
}

export async function firebaseResetPassword(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error('Firebase is not configured.');
  await sendPasswordResetEmail(auth, email);
}

export async function firebaseResendVerification(email: string, password: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error('Firebase is not configured.');
  const credential = await signInWithEmailAndPassword(auth, email, password);
  try {
    await sendEmailVerification(credential.user);
  } finally {
    await signOut(auth);
  }
}

export async function firebaseSignOut(): Promise<void> {
  const auth = getFirebaseAuth();
  if (auth) await signOut(auth);
}