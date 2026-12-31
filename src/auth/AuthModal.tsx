import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Mail, Lock, User as UserIcon, Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { friendlyAuthError, useAuth, type AuthMode } from './AuthContext';

const TITLES: Record<AuthMode, { title: string; sub: string }> = {
  login: { title: 'Welcome back', sub: 'Log in to your NOVA account.' },
  signup: { title: 'Create your account', sub: 'Free forever. No spam.' },
  reset: { title: 'Reset password', sub: 'We will email you a reset link.' },
};

const GoogleMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.5-4.1 7-10.2 7-17.6z" />
    <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
  </svg>
);

export const AuthModal: React.FC = () => {
  const { modalOpen, closeAuth, mode, setMode, configured, signInWithEmail, signUpWithEmail, signInWithGoogle, sendResetEmail } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const firstField = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  // Reset transient state whenever the window opens or the mode changes.
  useEffect(() => {
    if (!modalOpen) return;
    setError('');
    setNotice('');
    setBusy(false);
    const t = window.setTimeout(() => firstField.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [modalOpen, mode]);

  // Escape closes, and the page behind does not scroll.
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) closeAuth();
      if (e.key === 'Tab') {
        const items = dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)');
        if (!items?.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [modalOpen, closeAuth]);

  if (!modalOpen) return null;

  const run = async (fn: () => Promise<void>, done?: () => void) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await fn();
      done?.();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleanEmail = email.trim();
    if (!cleanEmail) return setError('Enter your email address to continue.');
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(cleanEmail)) return setError('Check the email address and try again.');
    if (mode === 'login') {
      if (!password) return setError('Enter your password to log in.');
      return void run(() => signInWithEmail(cleanEmail, password), closeAuth);
    }
    if (mode === 'signup') {
      if (!name.trim()) return setError('Add your name so we know what to call you.');
      if (password.length < 6) return setError('Use at least 6 characters for your password.');
      return void run(() => signUpWithEmail(name.trim(), cleanEmail, password), closeAuth);
    }
    return void run(() => sendResetEmail(cleanEmail), () => setNotice('If that email has an account, a reset link is on its way.'));
  };

  const head = TITLES[mode];
  const score = password.length < 6 ? 0 : 1 + Number(password.length >= 10) + Number(/\d/.test(password) && /[^A-Za-z0-9]/.test(password));

  return createPortal(
    <div
      className="nova-auth-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) closeAuth();
      }}
    >
      <div ref={dialogRef} className="nova-auth-card" role="dialog" aria-modal="true" aria-labelledby="nova-auth-title">
        <aside className="nova-auth-side" aria-hidden="true">
          <i className="nova-auth-orb one" /><i className="nova-auth-orb two" />
          <strong>NOVA Tools</strong>
          <h3>Simple tools.{' '}<br />Done well.</h3>
          <ul>
            <li><CheckCircle2 size={16} /> Free to use</li>
            <li><CheckCircle2 size={16} /> Tools run in your browser</li>
            <li><CheckCircle2 size={16} /> Account is optional</li>
          </ul>
        </aside>
        <div className="nova-auth-main">
        <button type="button" className="nova-auth-close" onClick={() => { if (!busy) closeAuth(); }} disabled={busy} aria-label="Close">
          <X size={18} aria-hidden="true" />
        </button>

        <div className="nova-auth-head">
          <h2 id="nova-auth-title">{head.title}</h2>
          <p>{head.sub}</p>
        </div>

        {mode !== 'reset' && (
          <div className={`nova-auth-tabs is-${mode}`}>
            <button type="button" aria-pressed={mode === 'login'} disabled={busy} onClick={() => setMode('login')}>Log in</button>
            <button type="button" aria-pressed={mode === 'signup'} disabled={busy} onClick={() => setMode('signup')}>Sign up</button>
          </div>
        )}

        {!configured && (
          <div className="nova-auth-alert is-warn" role="status">
            <AlertCircle size={16} aria-hidden="true" />
            <span>Authentication is not configured yet. Add your Firebase values in <code>src/auth/firebaseConfig.ts</code>.</span>
          </div>
        )}

        {mode !== 'reset' && (
          <>
            <button type="button" className="nova-auth-google" disabled={busy || !configured} onClick={() => run(signInWithGoogle, closeAuth)}>
              {busy ? <Loader2 size={16} className="nova-auth-spin" aria-hidden="true" /> : <GoogleMark />}
              <span>{busy ? "Connecting to Google…" : "Continue with Google"}</span>
            </button>
            <div className="nova-auth-or"><span>or use email</span></div>
          </>
        )}

        <form onSubmit={onSubmit} className="nova-auth-form" noValidate>
          {mode === 'signup' && (
            <label className="nova-auth-field">
              <span>Name</span>
              <div>
                <UserIcon size={16} aria-hidden="true" />
                <input ref={firstField} type="text" autoComplete="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoCapitalize="words" />
              </div>
            </label>
          )}

          <label className="nova-auth-field">
            <span>Email</span>
            <div>
              <Mail size={16} aria-hidden="true" />
              <input
                ref={mode === 'signup' ? undefined : firstField}
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setEmail((value) => value.trim())}
                required
              />
            </div>
          </label>

          {mode !== 'reset' && (
            <label className="nova-auth-field">
              <span>Password</span>
              <div>
                <Lock size={16} aria-hidden="true" />
                <input
                  type={showPw ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button type="button" className="nova-auth-eye" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'}>
                  {showPw ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
            </label>
          )}

          {mode === 'signup' && password && (
            <div className={`nova-auth-meter s${score}`}>
              <i /><i /><i />
              <span>{['Too short', 'Getting there', 'Good', 'Strong'][score]}</span>
            </div>
          )}

          {mode === 'login' && (
            <button type="button" className="nova-auth-link nova-auth-forgot" onClick={() => setMode('reset')}>
              Forgot password?
            </button>
          )}

          {error && (
            <div className="nova-auth-alert is-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" /> <span>{error}</span>
              {mode === "signup" && /already exists/i.test(error) && <button type="button" className="nova-auth-link" onClick={() => setMode("login")}>Log in instead</button>}
              {mode === "login" && /Incorrect email or password/i.test(error) && <button type="button" className="nova-auth-link" onClick={() => setMode("reset")}>Reset password</button>}
            </div>
          )}
          {notice && (
            <div className="nova-auth-alert is-ok" role="status">
              <CheckCircle2 size={16} aria-hidden="true" /> <span>{notice}</span>
            </div>
          )}

          <button type="submit" className="nova-auth-submit" disabled={busy || !configured}>
            {busy && <Loader2 size={16} className="nova-auth-spin" aria-hidden="true" />}
            <span>{mode === 'login' ? 'Log in' : mode === 'signup' ? 'Create account' : 'Send reset link'}</span>
          </button>
        </form>

        <p className="nova-auth-switch">
          {mode === 'login' && (
            <>New to NOVA? <button type="button" className="nova-auth-link" onClick={() => setMode('signup')}>Sign up</button></>
          )}
          {mode === 'signup' && (
            <>Already have an account? <button type="button" className="nova-auth-link" onClick={() => setMode('login')}>Log in</button></>
          )}
          {mode === 'reset' && (
            <button type="button" className="nova-auth-link" onClick={() => setMode('login')}>Back to log in</button>
          )}
        </p>
        </div>
      </div>
    </div>,
    document.body,
  );
};
