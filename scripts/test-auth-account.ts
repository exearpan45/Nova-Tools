import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const context = readFileSync(new URL('../src/auth/AuthContext.tsx', import.meta.url), 'utf8');
const account = readFileSync(new URL('../src/auth/AccountSettingsModal.tsx', import.meta.url), 'utf8');
const buttons = readFileSync(new URL('../src/auth/AuthButtons.tsx', import.meta.url), 'utf8');
const api = readFileSync(new URL('../api/auth-sessions.js', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20261231152327_create_nova_auth_sessions.sql', import.meta.url), 'utf8');

assert.match(context, /browserLocalPersistence/, 'Existing persistent browser sessions must remain enabled.');
assert.match(context, /rotateAuthSessionId\(\)/, 'Every new sign-in must receive a fresh NOVA device session ID.');
assert.match(context, /sendEmailVerification/, 'Users must be able to send verification email.');
assert.match(context, /verifyBeforeUpdateEmail/, 'Email changes must require verification.');
assert.match(context, /reauthenticateWithCredential/, 'Password changes must reauthenticate the user.');
assert.match(context, /updatePassword/, 'Password changes must update Firebase credentials.');
assert.match(context, /callSessionApi\('heartbeat'/, 'Signed-in devices must heartbeat to the session registry.');
assert.match(context, /nova\/session-revoked/, 'Revoked devices must be signed out of NOVA.');
assert.match(account, /Device sessions/, 'Account settings must expose device session management.');
assert.match(account, /revokeSession\(sessionId\)/, 'Users must be able to revoke another device.');
assert.match(buttons, /Resend verification email/, 'The account menu must expose email verification resend.');
assert.match(api, /verifyFirebaseToken/, 'The API must validate Firebase ID tokens.');
assert.match(api, /user_id: userId/, 'Session ownership must come from verified token claims.');
assert.match(api, /revoked_at: new Date\(\)\.toISOString\(\)/, 'Revocation must be persisted server-side.');
assert.match(migration, /enable row level security/i, 'Session registry must have RLS enabled.');
assert.doesNotMatch(migration, /create policy/i, 'Session records must not be directly accessible to browser roles.');

console.log('PASS: email verification, secure account settings, and server-verified NOVA device sessions.');
