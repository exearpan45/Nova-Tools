import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { firebaseConfig, isFirebaseConfigured } from './firebaseConfig';

/**
 * Firebase is loaded lazily (dynamic import) so visitors who never open the
 * login window do not download the SDK, and the prerender/SEO build never
 * touches it.
 */
type FirebaseAuthModule = typeof import('firebase/auth');

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerIds: string[];
}

export interface AuthDeviceSession {
  session_id: string;
  device_label: string;
  created_at: string;
  last_seen_at: string;
  isCurrent: boolean;
}

let fallbackSessionId = '';
function rotateAuthSessionId(): string {
  if (typeof window === 'undefined') return '';
  const next = window.crypto.randomUUID();
  try {
    window.localStorage.setItem('nova.auth.session.v1', next);
  } catch {
    fallbackSessionId = next;
  }
  return next;
}
function getAuthSessionId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem('nova.auth.session.v1');
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
    const next = window.crypto.randomUUID();
    window.localStorage.setItem('nova.auth.session.v1', next);
    return next;
  } catch {
    if (!fallbackSessionId) fallbackSessionId = window.crypto.randomUUID();
    return fallbackSessionId;
  }
}

export type AuthMode = 'login' | 'signup' | 'reset';

interface AuthContextValue {
  user: AuthUser | null;
  /** true while Firebase is checking for an existing session */
  loading: boolean;
  configured: boolean;
  modalOpen: boolean;
  mode: AuthMode;
  openAuth: (mode?: AuthMode) => void;
  closeAuth: () => void;
  setMode: (mode: AuthMode) => void;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  requestEmailChange: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  listSessions: () => Promise<AuthDeviceSession[]>;
  revokeSession: (sessionId: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const toAuthUser = (u: import('firebase/auth').User | null): AuthUser | null =>
  u
    ? {
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        photoURL: u.photoURL,
        emailVerified: u.emailVerified,
        providerIds: u.providerData.map((provider) => provider.providerId),
      }
    : null;

/** Turn Firebase error codes into short, human sentences. */
export function friendlyAuthError(error: unknown): string {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/requires-recent-login':
      return 'For security, log out and sign back in before making this account change.';
    case 'auth/invalid-email':
      return 'That email address does not look right.';
    case 'auth/missing-password':
    case 'auth/weak-password':
      return 'Please choose a password with at least 6 characters.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try logging in instead.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return 'Incorrect email or password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network problem. Check your connection and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'The Google window was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google pop-up. Allow pop-ups for this site and retry.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled yet in the Firebase console.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorised in Firebase. Add it under Authentication > Settings > Authorized domains.';
    case 'auth/api-key-not-valid':
    case 'auth/invalid-api-key':
      return 'The Firebase API key is not valid. Check src/auth/firebaseConfig.ts.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');

  const authRef = useRef<{ mod: FirebaseAuthModule; auth: import('firebase/auth').Auth } | null>(null);
  const initRef = useRef<Promise<NonNullable<typeof authRef.current>> | null>(null);

  const init = useCallback(async () => {
    if (!isFirebaseConfigured) throw Object.assign(new Error('not-configured'), { code: 'nova/not-configured' });
    if (!initRef.current) {
      initRef.current = (async () => {
        const [{ initializeApp, getApps, getApp }, authMod] = await Promise.all([
          import('firebase/app'),
          import('firebase/auth'),
        ]);
        const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
        const auth = authMod.getAuth(app);
        // Keep browser sessions across refreshes and browser restarts. Firebase
        // synchronizes this persisted auth state across tabs automatically.
        await authMod.setPersistence(auth, authMod.browserLocalPersistence);
        authRef.current = { mod: authMod, auth };
        return authRef.current;
      })();
    }
    return initRef.current;
  }, []);

  // Restore an existing session on page load (only when configured).
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    const start = () => {
      init()
        .then(({ mod, auth }) => {
          if (cancelled) return;
          unsubscribe = mod.onAuthStateChanged(
            auth,
            (u) => {
              setUser(toAuthUser(u));
              setLoading(false);
            },
            () => setLoading(false),
          );
        })
        .catch(() => setLoading(false));
    };
    // Wait for the browser to be idle so the first paint and Core Web Vitals are untouched.
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const handle = ric ? ric(start, { timeout: 2500 }) : window.setTimeout(start, 800);
    return () => {
      cancelled = true;
      unsubscribe?.();
      const cic = (window as unknown as { cancelIdleCallback?: (h: number) => void }).cancelIdleCallback;
      if (ric && cic) cic(handle as number);
      else window.clearTimeout(handle as number);
    };
  }, [init]);

  const openAuth = useCallback((next: AuthMode = 'login') => {
    setMode(next);
    setModalOpen(true);
  }, []);
  const closeAuth = useCallback(() => setModalOpen(false), []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const { mod, auth } = await init();
      rotateAuthSessionId();
      const cred = await mod.createUserWithEmailAndPassword(auth, email.trim(), password);
      const displayName = name.trim();
      if (displayName) await mod.updateProfile(cred.user, { displayName });
      // Best-effort verification email; never block sign up if it fails.
      mod.sendEmailVerification(cred.user).catch(() => undefined);
      setUser(toAuthUser(auth.currentUser));
    },
    [init],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const { mod, auth } = await init();
      rotateAuthSessionId();
      await mod.signInWithEmailAndPassword(auth, email.trim(), password);
    },
    [init],
  );

  const signInWithGoogle = useCallback(async () => {
    const { mod, auth } = await init();
    rotateAuthSessionId();
    const provider = new mod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await mod.signInWithPopup(auth, provider);
  }, [init]);

  const sendResetEmail = useCallback(
    async (email: string) => {
      const { mod, auth } = await init();
      await mod.sendPasswordResetEmail(auth, email.trim());
    },
    [init],
  );


  const refreshUser = useCallback(async () => {
    const { mod, auth } = await init();
    if (!auth.currentUser) throw new Error('Please log in again to continue.');
    await mod.reload(auth.currentUser);
    setUser(toAuthUser(auth.currentUser));
  }, [init]);

  const resendVerificationEmail = useCallback(async () => {
    const { mod, auth } = await init();
    if (!auth.currentUser) throw new Error('Please log in again to continue.');
    await mod.sendEmailVerification(auth.currentUser);
    await mod.reload(auth.currentUser);
    setUser(toAuthUser(auth.currentUser));
  }, [init]);

  const updateDisplayName = useCallback(async (name: string) => {
    const { mod, auth } = await init();
    if (!auth.currentUser) throw new Error('Please log in again to continue.');
    await mod.updateProfile(auth.currentUser, { displayName: name.trim() });
    setUser(toAuthUser(auth.currentUser));
  }, [init]);

  const requestEmailChange = useCallback(async (email: string) => {
    const { mod, auth } = await init();
    if (!auth.currentUser) throw new Error('Please log in again to continue.');
    await mod.verifyBeforeUpdateEmail(auth.currentUser, email.trim());
  }, [init]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const { mod, auth } = await init();
    const current = auth.currentUser;
    if (!current || !current.email) throw new Error('Please log in again to continue.');
    const credential = mod.EmailAuthProvider.credential(current.email, currentPassword);
    await mod.reauthenticateWithCredential(current, credential);
    await mod.updatePassword(current, newPassword);
    setUser(toAuthUser(current));
  }, [init]);


  const callSessionApi = useCallback(async (action: string, extra: Record<string, string> = {}) => {
    const { auth } = await init();
    const current = auth.currentUser;
    if (!current) throw new Error('Please log in again to continue.');
    const token = await current.getIdToken();
    const response = await fetch('/api/auth-sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ action, ...extra }),
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = Object.assign(new Error(payload.error || 'Device session service is unavailable.'), {
        code: response.status === 403 ? 'nova/session-revoked' : 'nova/session-api-error',
      });
      throw error;
    }
    return payload;
  }, [init]);

  const listSessions = useCallback(async (): Promise<AuthDeviceSession[]> => {
    const payload = await callSessionApi('list', { currentSessionId: getAuthSessionId() });
    return Array.isArray(payload.sessions) ? payload.sessions as AuthDeviceSession[] : [];
  }, [callSessionApi]);

  const revokeSession = useCallback(async (sessionId: string) => {
    await callSessionApi('revoke', { sessionId, currentSessionId: getAuthSessionId() });
  }, [callSessionApi]);

  useEffect(() => {
    if (!user?.uid || !isFirebaseConfigured) return;
    let active = true;
    const heartbeat = async () => {
      try {
        await callSessionApi('heartbeat', { sessionId: getAuthSessionId() });
      } catch (error) {
        if (active && typeof error === 'object' && error && 'code' in error && (error as { code: string }).code === 'nova/session-revoked') {
          const ready = authRef.current;
          if (ready) await ready.mod.signOut(ready.auth).catch(() => undefined);
          if (active) setUser(null);
        }
      }
    };
    void heartbeat();
    const timer = window.setInterval(() => { void heartbeat(); }, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user?.uid, callSessionApi]);

  const signOut = useCallback(async () => {
    const ready = authRef.current ?? (await init());
    await ready.mod.signOut(ready.auth);
    setUser(null);
  }, [init]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      configured: isFirebaseConfigured,
      modalOpen,
      mode,
      openAuth,
      closeAuth,
      setMode,
      signUpWithEmail,
      signInWithEmail,
      signInWithGoogle,
      sendResetEmail,
      resendVerificationEmail,
      refreshUser,
      updateDisplayName,
      requestEmailChange,
      changePassword,
      listSessions,
      revokeSession,
      signOut,
    }),
    [user, loading, modalOpen, mode, openAuth, closeAuth, signUpWithEmail, signInWithEmail, signInWithGoogle, sendResetEmail, resendVerificationEmail, refreshUser, updateDisplayName, requestEmailChange, changePassword, listSessions, revokeSession, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}
