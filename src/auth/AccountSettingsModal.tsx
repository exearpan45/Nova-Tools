import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, UserRound, Mail, Lock, CheckCircle2, AlertCircle, Loader2, MonitorSmartphone, RefreshCw, ShieldCheck } from 'lucide-react';
import { friendlyAuthError, useAuth } from './AuthContext';

export const AccountSettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { user, updateDisplayName, requestEmailChange, changePassword, listSessions, revokeSession } = useAuth();
  const [name, setName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sessions, setSessions] = useState<Awaited<ReturnType<typeof listSessions>>>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState('');
  const [revokingId, setRevokingId] = useState('');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const loadSessions = async () => {
    setSessionsLoading(true); setSessionsError('');
    try { setSessions(await listSessions()); }
    catch (reason) { setSessionsError(reason instanceof Error ? reason.message : 'Could not load device sessions.'); }
    finally { setSessionsLoading(false); }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadSessions(); }, 700);
    return () => window.clearTimeout(timer);
  }, []);

  const handleRevoke = async (sessionId: string) => {
    setRevokingId(sessionId); setSessionsError('');
    try { await revokeSession(sessionId); await loadSessions(); }
    catch (reason) { setSessionsError(reason instanceof Error ? reason.message : 'Could not revoke this device session.'); }
    finally { setRevokingId(''); }
  };

  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true); setError(''); setNotice('');
    try { await action(); setNotice(success); }
    catch (reason) { setError(friendlyAuthError(reason)); }
    finally { setBusy(false); }
  };

  if (!user) return null;
  const hasPasswordProvider = user.providerIds.includes('password');

  return createPortal(
    <div className="nova-account-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="nova-account-card" role="dialog" aria-modal="true" aria-labelledby="nova-account-title">
        <button className="nova-account-close" type="button" onClick={onClose} disabled={busy} aria-label="Close account settings"><X size={18} /></button>
        <header className="nova-account-header">
          <span className="nova-account-mark"><UserRound size={20} /></span>
          <h2 id="nova-account-title">Account settings</h2>
          <p>Manage your NOVA profile and sign-in details.</p>
        </header>

        <form className="nova-account-section" onSubmit={(event) => { event.preventDefault(); void run(() => updateDisplayName(name), 'Your profile name has been updated.'); }}>
          <h3>Profile</h3>
          <label><span>Display name</span><div><UserRound size={16} /><input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required /></div></label>
          <button type="submit" disabled={busy || !name.trim() || name.trim() === (user.displayName || '')}>Save name</button>
        </form>

        <form className="nova-account-section" onSubmit={(event) => { event.preventDefault(); void run(() => requestEmailChange(email), 'Verification link sent to your new email address. Your sign-in email changes after you verify it.'); }}>
          <h3>Email address</h3>
          <p className="nova-account-hint">Current email: {user.email || 'Not available'}</p>
          <label><span>New email address</span><div><Mail size={16} /><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></div></label>
          <button type="submit" disabled={busy || !email.trim() || email.trim().toLowerCase() === (user.email || '').toLowerCase()}>Send verification link</button>
        </form>

        {hasPasswordProvider && (
          <form className="nova-account-section" onSubmit={(event) => { event.preventDefault(); if (newPassword.length < 6) { setError('Choose a password with at least 6 characters.'); return; } void run(async () => { await changePassword(currentPassword, newPassword); setCurrentPassword(''); setNewPassword(''); }, 'Your password has been updated.'); }}>
            <h3>Change password</h3>
            <label><span>Current password</span><div><Lock size={16} /><input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required /></div></label>
            <label><span>New password</span><div><Lock size={16} /><input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" minLength={6} required /></div></label>
            <button type="submit" disabled={busy || !currentPassword || newPassword.length < 6}>Update password</button>
          </form>
        )}
        {!hasPasswordProvider && <p className="nova-account-hint">This account uses Google sign-in. Password changes are managed by your Google account.</p>}

        <section className="nova-account-section nova-account-devices">
          <div className="nova-account-device-heading"><div><h3><ShieldCheck size={16} /> Device sessions</h3><p className="nova-account-hint">Devices recently signed in to your NOVA account. Revoked devices are signed out of NOVA at their next security check (within about one minute).</p></div><button type="button" className="nova-account-refresh" onClick={() => { void loadSessions(); }} disabled={sessionsLoading} aria-label="Refresh device sessions"><RefreshCw size={15} /></button></div>
          {sessionsLoading && <p className="nova-account-busy"><Loader2 size={15} /> Loading devices…</p>}
          {!sessionsLoading && sessions.length === 0 && !sessionsError && <p className="nova-account-hint">No device sessions are registered yet. This device will appear shortly.</p>}
          {sessions.map((session) => {
            const recent = Date.now() - new Date(session.last_seen_at).getTime() < 5 * 60 * 1000;
            return <div className="nova-account-device" key={session.session_id}>
              <span className="nova-account-device-icon"><MonitorSmartphone size={18} /></span>
              <div className="nova-account-device-copy"><strong>{session.device_label}{session.isCurrent ? ' · This device' : ''}</strong><small>{recent ? 'Recently active' : 'Last active'} · {new Date(session.last_seen_at).toLocaleString()}</small></div>
              {session.isCurrent ? <span className="nova-account-current">Current</span> : <button type="button" className="nova-account-revoke" disabled={Boolean(revokingId)} onClick={() => { void handleRevoke(session.session_id); }}>{revokingId === session.session_id ? 'Revoking…' : 'Sign out'}</button>}
            </div>;
          })}
          {sessionsError && <p className="nova-account-message is-error" role="alert"><AlertCircle size={15} />{sessionsError}</p>}
        </section>

        {error && <p className="nova-account-message is-error" role="alert"><AlertCircle size={16} />{error}</p>}
        {notice && <p className="nova-account-message is-ok" role="status"><CheckCircle2 size={16} />{notice}</p>}
        {busy && <p className="nova-account-busy"><Loader2 size={15} /> Saving securely…</p>}
      </section>
    </div>,
    document.body,
  );
};
