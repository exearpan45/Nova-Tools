import React, { useEffect, useRef, useState } from 'react';
import { LogIn, LogOut, ChevronDown, CheckCircle2, UserRound } from 'lucide-react';
import { useAuth } from './AuthContext';
import { AccountSettingsModal } from './AccountSettingsModal';

/** Navbar control: Log in + Sign up when signed out, avatar menu when signed in. */
export const AuthButtons: React.FC = () => {
  const { user, loading, openAuth, signOut, resendVerificationEmail, refreshUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [verificationBusy, setVerificationBusy] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState('');
  const [signOutError, setSignOutError] = useState('');
  const [authNotice, setAuthNotice] = useState<{ title: string; detail: string } | null>(null);
  const previousUserId = useRef<string | null | undefined>(undefined);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (loading) return;
    const nextUserId = user?.uid ?? null;
    if (previousUserId.current === undefined) {
      previousUserId.current = nextUserId;
      return;
    }
    if (previousUserId.current !== nextUserId) {
      previousUserId.current = nextUserId;
      setAuthNotice(nextUserId
        ? { title: 'You’re logged in', detail: `Welcome${user?.displayName ? `, ${user.displayName}` : ' to NOVA Tools'}!` }
        : { title: 'You’re logged out', detail: 'Your NOVA account has been signed out on this browser.' });
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      noticeTimer.current = setTimeout(() => setAuthNotice(null), 4200);
    }
  }, [loading, user?.uid, user?.displayName]);

  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleSignOut = async () => {
    setSignOutError('');
    try {
      await signOut();
      setOpen(false);
    } catch {
      setSignOutError('Could not log out. Check your connection and try again.');
    }
  };

  // Avoid briefly showing signed-out actions while Firebase restores a saved session.
  if (loading) {
    return <div className="nova-auth-session-loading" role="status" aria-label="Restoring account session"><span aria-hidden="true" /></div>;
  }

  if (user) {
    const label = user.displayName || user.email || 'Account';
    const initial = label.trim().charAt(0).toUpperCase() || 'N';
    return (
      <>
      {authNotice && (
        <div className="nova-auth-toast" role="status" aria-live="polite">
          <CheckCircle2 size={20} aria-hidden="true" />
          <span><strong>{authNotice.title}</strong><small>{authNotice.detail}</small></span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setAuthNotice(null)}>×</button>
        </div>
      )}
      <div className="nova-auth-user" ref={ref}>
        <button type="button" className="nova-auth-avatar-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Account menu">
          {user.photoURL ? (
            <img src={user.photoURL} alt="" referrerPolicy="no-referrer" width={26} height={26} />
          ) : (
            <span className="nova-auth-initial">{initial}</span>
          )}
          <ChevronDown size={14} aria-hidden="true" />
        </button>
        {open && (
          <div className="atlas-menu nova-auth-menu" role="menu">
            <div className="nova-auth-menu-id">
              <strong>{user.displayName || 'NOVA user'}</strong>
              <small>{user.email}</small>
              <small className="nova-auth-session-note"><span aria-hidden="true" /> Signed in · session saved in this browser</small>
            {!user.emailVerified && user.email && <div className="nova-auth-verify-box"><strong>Email not verified</strong><small>Verify your email to help protect your account.</small><button type="button" disabled={verificationBusy} onClick={async () => { setVerificationBusy(true); setVerificationMessage(''); try { await resendVerificationEmail(); setVerificationMessage('Verification email sent.'); } catch { setVerificationMessage('Could not send the email. Please try again shortly.'); } finally { setVerificationBusy(false); } }}> {verificationBusy ? 'Sending…' : 'Resend verification email'}</button><button type="button" onClick={async () => { setVerificationMessage(''); try { await refreshUser(); setVerificationMessage('Verification status refreshed.'); } catch { setVerificationMessage('Could not refresh account status.'); } }}>I’ve verified — refresh</button>{verificationMessage && <small role="status">{verificationMessage}</small>}</div>}
            </div>
            {signOutError && <p className="nova-auth-session-error" role="alert">{signOutError}</p>}
            <button type="button" role="menuitem" className="atlas-menu-item" onClick={() => { setSettingsOpen(true); setOpen(false); }}><span><UserRound size={16} aria-hidden="true" /> Account settings</span></button>
            <button type="button" role="menuitem" className="atlas-menu-item" onClick={() => { void handleSignOut(); }}>
              <span><LogOut className="h-4 w-4" aria-hidden="true" /> Log out</span>
            </button>
          </div>
        )}
      </div>
      {settingsOpen && <AccountSettingsModal onClose={() => setSettingsOpen(false)} />}
      </>
    );
  }

  return (
    <>
    {authNotice && (
      <div className="nova-auth-toast" role="status" aria-live="polite">
        <CheckCircle2 size={20} aria-hidden="true" />
        <span><strong>{authNotice.title}</strong><small>{authNotice.detail}</small></span>
        <button type="button" aria-label="Dismiss notification" onClick={() => setAuthNotice(null)}>×</button>
      </div>
    )}
    <div className="nova-auth-actions">
      <button type="button" className="nova-auth-login" onClick={() => openAuth('login')}>
        <LogIn className="h-4 w-4" aria-hidden="true" />
        <span>Log in</span>
      </button>
      <button type="button" className="nova-auth-signup" onClick={() => openAuth('signup')}>
        Sign up
      </button>
    </div>
    </>
  );
};
