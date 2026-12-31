/**
 * NOVA Tools - Firebase configuration
 * ------------------------------------------------------------------
 * THIS IS THE ONLY PLACE YOU NEED TO EDIT.
 *
 * 1. Open https://console.firebase.google.com and select your project.
 * 2. Project settings (gear icon) -> General -> "Your apps" -> Web app (</>).
 *    Copy the config values and paste them below. (Or put them in a .env
 *    file / Vercel Environment Variables - see .env.example. Env values win.)
 * 3. Build -> Authentication -> Get started -> Sign-in method:
 *    enable "Email/Password" and "Google".
 * 4. Authentication -> Settings -> Authorized domains:
 *    add nova-tools-dun.vercel.app (localhost is already allowed).
 *
 * Until the values are filled in, the Login / Sign up button still opens,
 * but shows a friendly "authentication is not configured yet" notice
 * instead of breaking the site.
 *
 * These values are public by design (they identify your project, they are
 * not secrets). Security comes from Firebase Auth rules + authorized domains.
 */
const env = import.meta.env as Record<string, string | undefined>;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyAqsy9b4I3rnjTFGJX9xFwqZAmugpSraFo',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'nova-tools-ca82d.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'nova-tools-ca82d',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'nova-tools-ca82d.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1060912351310',
  appId: env.VITE_FIREBASE_APP_ID || '1:1060912351310:web:3ffbfc11664b4f4c8a5b1f',
};

/** True only once real values replace the PASTE_ placeholders. */
export const isFirebaseConfigured =
  !!firebaseConfig.apiKey &&
  !!firebaseConfig.projectId &&
  !!firebaseConfig.appId &&
  !firebaseConfig.apiKey.startsWith('PASTE_') &&
  !firebaseConfig.projectId.startsWith('PASTE_') &&
  !firebaseConfig.appId.startsWith('PASTE_');
