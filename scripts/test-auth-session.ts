/**
 * Regression checks for NOVA's persistent Firebase browser sessions.
 * These source-level checks protect the persistence setup and its UI contract.
 * Run: npx tsx scripts/test-auth-session.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const authContext = readFileSync(new URL('../src/auth/AuthContext.tsx', import.meta.url), 'utf8');
const authButtons = readFileSync(new URL('../src/auth/AuthButtons.tsx', import.meta.url), 'utf8');

assert.match(
  authContext,
  /await authMod\.setPersistence\(auth,\s*authMod\.browserLocalPersistence\)/,
  'Firebase must explicitly use browser-local persistence.',
);
assert.match(authContext, /mod\.onAuthStateChanged\(/, 'Saved sessions must be restored from Firebase auth state.');
assert.match(authContext, /ready\.mod\.signOut\(ready\.auth\)/, 'Logout must revoke the current Firebase session.');
assert.match(authButtons, /Restoring account session/, 'The navbar must avoid showing signed-out actions during session restoration.');
assert.match(authButtons, /session saved in this browser/, 'The account menu must explain that the session is persisted.');
assert.match(authButtons, /handleSignOut/, 'Logout UI must handle sign-out failures.');

console.log('PASS: persistent browser sessions, session restoration, account status and logout handling.');
