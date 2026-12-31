import React, { useEffect, useRef, useState } from 'react';
import { LogIn, LogOut, ChevronDown } from 'lucide-react';
import { useAuth } from './AuthContext';

/** Navbar control: Log in + Sign up when signed out, avatar menu when signed in. */
export const AuthButtons: React.FC = () => {
  const { user, loading, openAuth, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const ref = useRef<HTMLDivElement | null>(null);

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
            </div>
            {signOutError && <p className="nova-auth-session-error" role="alert">{signOutError}</p>}
            <button type="button" role="menuitem" className="atlas-menu-item" onClick={() => { void handleSignOut(); }}>
              <span><LogOut className="h-4 w-4" aria-hidden="true" /> Log out</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="nova-auth-actions">
      <button type="button" className="nova-auth-login" onClick={() => openAuth('login')}>
        <LogIn className="h-4 w-4" aria-hidden="true" />
        <span>Log in</span>
      </button>
      <button type="button" className="nova-auth-signup" onClick={() => openAuth('signup')}>
        Sign up
      </button>
    </div>
  );
};
