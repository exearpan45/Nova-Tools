import React, { useState, useMemo } from 'react';
import {
  ShieldCheck, KeyRound, Key, ShieldAlert, Fingerprint, Lock,
  FileCheck, Shield, Link, CheckCircle, RefreshCw, Copy, Check
} from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';

interface SecurityProps {
  toolSlug: string;
}

export const SecurityTools: React.FC<SecurityProps> = ({ toolSlug }) => {
  const [copied, setCopied] = useState<boolean>(false);

  // Password Generator states
  const [passLength, setPassLength] = useState<number>(18);
  const [includeUpper, setIncludeUpper] = useState<boolean>(true);
  const [includeLower, setIncludeLower] = useState<boolean>(true);
  const [includeNums, setIncludeNums] = useState<boolean>(true);
  const [includeSymbols, setIncludeSymbols] = useState<boolean>(true);
  const [generatedPassword, setGeneratedPassword] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');

  // Memorable passphrase states
  const [wordCount, setWordCount] = useState<number>(4);
  const [separator, setSeparator] = useState<string>('-');
  const [passphrase, setPassphrase] = useState<string>('');

  // Password Strength Checker input
  const [testPassword, setTestPassword] = useState<string>('');

  // Checksum comparison
  const [expectedHash, setExpectedHash] = useState<string>('');
  const [actualInput, setActualInput] = useState<string>('Verify file authenticity');
  const [computedSha256, setComputedSha256] = useState<string>('');

  // Text Encryption / Decryption states
  const [cryptoText, setCryptoText] = useState<string>('');
  const [cryptoPassword, setCryptoPassword] = useState<string>('');
  const [cryptoMode, setCryptoMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [cryptoResult, setCryptoResult] = useState<string>('');
  const [cryptoError, setCryptoError] = useState<string>('');

  const handleEncryptDecrypt = async () => {
    setCryptoError('');
    if (!cryptoPassword) {
      setCryptoError('Please enter a secret passphrase.');
      return;
    }
    try {
      const enc = new TextEncoder();
      const dec = new TextDecoder();
      const header = new Uint8Array([78, 79, 86, 65, 49]); // NOVA1
      const legacySalt = new Uint8Array([110, 111, 118, 97, 95, 115, 101, 99, 117, 114, 101, 95, 115, 97, 108, 116]);
      let salt: Uint8Array<ArrayBuffer>;
      let iv: Uint8Array<ArrayBuffer>;
      let encryptedBytes: Uint8Array<ArrayBuffer> = new Uint8Array(0);
      let iterations = 310000;

      if (cryptoMode === 'encrypt') {
        salt = crypto.getRandomValues(new Uint8Array(16));
        iv = crypto.getRandomValues(new Uint8Array(12));
      } else {
        const raw = atob(cryptoText.trim());
        const combined = Uint8Array.from(raw, (char) => char.charCodeAt(0));
        const isVersioned = combined.length >= 5 + 16 + 12 + 16 &&
          header.every((byte, index) => combined[index] === byte);
        if (isVersioned) {
          salt = combined.slice(5, 21);
          iv = combined.slice(21, 33);
          encryptedBytes = combined.slice(33);
        } else {
          // Backward compatibility for ciphertext created by the previous fixed-salt format.
          if (combined.length < 13) throw new Error('Ciphertext is too short or malformed.');
          salt = legacySalt;
          iv = combined.slice(0, 12);
          encryptedBytes = combined.slice(12);
          iterations = 100000;
        }
      }

      const passKey = await crypto.subtle.importKey(
        'raw',
        enc.encode(cryptoPassword),
        { name: 'PBKDF2' },
        false,
        ['deriveKey']
      );
      const key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
        passKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );

      if (cryptoMode === 'encrypt') {
        const encrypted = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv },
          key,
          enc.encode(cryptoText)
        );
        const payload = new Uint8Array(header.length + salt.length + iv.length + encrypted.byteLength);
        payload.set(header, 0);
        payload.set(salt, header.length);
        payload.set(iv, header.length + salt.length);
        payload.set(new Uint8Array(encrypted), header.length + salt.length + iv.length);
        const binary = Array.from(payload, (byte) => String.fromCharCode(byte)).join('');
        setCryptoResult(btoa(binary));
      } else {
        const decrypted = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv },
          key,
          encryptedBytes
        );
        setCryptoResult(dec.decode(decrypted));
      }
    } catch (err: any) {
      setCryptoError(cryptoMode === 'decrypt' ? 'Decryption failed. Incorrect password or corrupted ciphertext.' : err.message || 'Encryption error');
      setCryptoResult('');
    }
  };

  // Rejection sampling avoids modulo bias when choosing a random index.
  const secureRandomIndex = (max: number): number => {
    if (!Number.isSafeInteger(max) || max < 1 || max > 0x100000000) {
      throw new Error('Invalid random selection range.');
    }
    const range = 0x100000000;
    const limit = Math.floor(range / max) * max;
    const value = new Uint32Array(1);
    do {
      crypto.getRandomValues(value);
    } while (value[0] >= limit);
    return value[0] % max;
  };

  // Generate a password that includes at least one character from every selected set.
  const generateNewPassword = () => {
    const pools = [
      includeUpper ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '',
      includeLower ? 'abcdefghijklmnopqrstuvwxyz' : '',
      includeNums ? '0123456789' : '',
      includeSymbols ? '!@#$%^&*()_+-=[]{}|;:,.<>?' : '',
    ].filter(Boolean);

    if (pools.length === 0) {
      setGeneratedPassword('');
      setPasswordError('Select at least one character type.');
      return;
    }

    setPasswordError('');
    const charset = pools.join('');
    const characters = pools.map((pool) => pool[secureRandomIndex(pool.length)]);
    while (characters.length < passLength) {
      characters.push(charset[secureRandomIndex(charset.length)]);
    }

    // Secure Fisher-Yates shuffle prevents required character positions being predictable.
    for (let index = characters.length - 1; index > 0; index -= 1) {
      const swapIndex = secureRandomIndex(index + 1);
      [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
    }

    setGeneratedPassword(characters.join(''));
  };

  // Generate memorable passphrase
  const generatePassphrase = (count = wordCount, joiner = separator) => {
    const dictionary = [
      'apple', 'beacon', 'breeze', 'canvas', 'castle', 'clover', 'cosmic', 'dragon',
      'echo', 'falcon', 'galaxy', 'harbor', 'island', 'jungle', 'knight', 'legend',
      'matrix', 'nebula', 'ocean', 'planet', 'quantum', 'river', 'shadow', 'timber',
      'voyage', 'whisper', 'zenith', 'autumn', 'horizon', 'glacier', 'meteor', 'spark'
    ];
    const chosen = Array.from({ length: count }, () => dictionary[secureRandomIndex(dictionary.length)]);
    setPassphrase(chosen.join(joiner));
  };

  React.useEffect(() => {
    generateNewPassword();
    generatePassphrase();
  }, []);

  // Compute checksum for checksum-generator
  React.useEffect(() => {
    const calc = async () => {
      const data = new TextEncoder().encode(actualInput);
      const hashBuf = await crypto.subtle.digest('SHA-256', data);
      const hex = Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setComputedSha256(hex);
    };
    calc();
  }, [actualInput]);

  // Password Entropy & Strength Evaluator
  const strengthResult = useMemo(() => {
    const pwd = testPassword;
    let pool = 0;
    if (/[a-z]/.test(pwd)) pool += 26;
    if (/[A-Z]/.test(pwd)) pool += 26;
    if (/[0-9]/.test(pwd)) pool += 10;
    if (/[^a-zA-Z0-9]/.test(pwd)) pool += 33;

    const entropy = pool > 0 ? Math.round(pwd.length * Math.log2(pool)) : 0;
    let status = 'Weak';
    let color = 'text-rose-500';
    let crackTime = 'A few seconds';

    if (entropy > 80) {
      status = 'Very Strong';
      color = 'text-emerald-500';
      crackTime = 'Several centuries';
    } else if (entropy > 60) {
      status = 'Strong';
      color = 'text-teal-500';
      crackTime = 'Several years';
    } else if (entropy > 40) {
      status = 'Moderate';
      color = 'text-amber-500';
      crackTime = 'A few days';
    }

    return { entropy, status, color, crackTime };
  }, [testPassword]);

  const handleCopy = (text: string) => {
    copyToClipboard(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Password Generator */}
      {toolSlug === 'password-generator' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-6">
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="font-mono text-lg font-bold text-slate-900 dark:text-white break-all">
              {generatedPassword}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => handleCopy(generatedPassword)}
                className="p-2 rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors"
                title="Copy Password"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
              <button
                onClick={generateNewPassword}
                className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                title="Regenerate"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Password Length</span>
              <span className="font-mono font-bold text-red-500">{passLength} characters</span>
            </div>
            <input
              type="range"
              min="8"
              max="64"
              value={passLength}
              onChange={(e) => setPassLength(Number(e.target.value))}
              className="w-full accent-red-500"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeUpper}
                  onChange={(e) => setIncludeUpper(e.target.checked)}
                  className="rounded text-red-500"
                />
                Uppercase (A-Z)
              </label>
              <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLower}
                  onChange={(e) => setIncludeLower(e.target.checked)}
                  className="rounded text-red-500"
                />
                Lowercase (a-z)
              </label>
              <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeNums}
                  onChange={(e) => setIncludeNums(e.target.checked)}
                  className="rounded text-red-500"
                />
                Numbers (0-9)
              </label>
              <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSymbols}
                  onChange={(e) => setIncludeSymbols(e.target.checked)}
                  className="rounded text-red-500"
                />
                Symbols (!@#$)
              </label>
            </div>
            {passwordError && <p role="alert" className="text-xs text-rose-500">{passwordError}</p>}
          </div>
        </div>
      )}

      {/* Memorable Passphrase */}
      {toolSlug === 'random-password' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-6">
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="font-mono text-lg font-bold text-red-600 dark:text-red-400 break-all">
              {passphrase}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => handleCopy(passphrase)}
                className="p-2 rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
              <button
                onClick={() => generatePassphrase()}
                className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Number of Words ({wordCount})</label>
              <input
                type="range"
                min="3"
                max="8"
                value={wordCount}
                onChange={(e) => {
                  const nextCount = Number(e.target.value);
                  setWordCount(nextCount);
                  generatePassphrase(nextCount, separator);
                }}
                className="w-full accent-red-500"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Separator</label>
              <div className="flex gap-2">
                {['-', '.', '_', ' '].map((sep) => (
                  <button
                    key={sep}
                    onClick={() => {
                      setSeparator(sep);
                      generatePassphrase(wordCount, sep);
                    }}
                    className={`px-4 py-1.5 rounded-lg text-xs font-mono font-bold ${
                      separator === sep ? 'bg-red-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    {sep === ' ' ? 'space' : sep}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Password Strength Checker */}
      {toolSlug === 'password-strength-checker' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-6">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Enter Password to Evaluate
            </label>
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={testPassword}
              onChange={(e) => setTestPassword(e.target.value)}
              className="w-full px-4 py-2.5 text-base font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-400 block mb-1">Strength Rating</span>
              <span className={`text-2xl font-bold font-mono ${strengthResult.color}`}>
                {strengthResult.status}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-400 block mb-1">Entropy</span>
              <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                ~{strengthResult.entropy} bits
              </span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-400 block mb-1">Estimated Crack Time</span>
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
                {strengthResult.crackTime}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Checksum Generator & Validator */}
      {toolSlug === 'checksum-generator' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-4">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Data String
            </label>
            <input
              type="text"
              value={actualInput}
              onChange={(e) => setActualInput(e.target.value)}
              className="w-full px-4 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div>
            <span className="text-xs text-slate-400 block mb-1">Computed SHA-256 Checksum:</span>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-red-500 break-all">
              {computedSha256}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Expected Hash (To Verify Integrity)
            </label>
            <input
              type="text"
              value={expectedHash}
              onChange={(e) => setExpectedHash(e.target.value.trim().toLowerCase())}
              placeholder="Paste checksum to compare..."
              className="w-full px-4 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          {expectedHash && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                expectedHash === computedSha256
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
              }`}
            >
              {expectedHash === computedSha256
                ? '✓ Checksums match perfectly. File integrity verified.'
                : '✕ Checksums do NOT match. File or data has been modified.'}
            </div>
          )}
        </div>
      )}
      {/* Text Encryption & Decryption (AES-GCM Web Crypto) */}
      {toolSlug === 'text-encrypt-decrypt' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-5">
          <div className="flex gap-2">
            <button
              onClick={() => { setCryptoMode('encrypt'); setCryptoResult(''); setCryptoError(''); }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                cryptoMode === 'encrypt'
                  ? 'bg-red-600 text-white shadow-md'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Encrypt (AES-GCM 256-bit)
            </button>
            <button
              onClick={() => { setCryptoMode('decrypt'); setCryptoResult(''); setCryptoError(''); }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                cryptoMode === 'decrypt'
                  ? 'bg-red-600 text-white shadow-md'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Decrypt
            </button>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              {cryptoMode === 'encrypt' ? 'Plaintext to Encrypt' : 'Base64 Ciphertext to Decrypt'}
            </label>
            <textarea
              rows={4}
              value={cryptoText}
              onChange={(e) => setCryptoText(e.target.value)}
              className="w-full p-3 font-mono text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Secret Passphrase (Key Derivation)
            </label>
            <input
              type="password"
              value={cryptoPassword}
              onChange={(e) => setCryptoPassword(e.target.value)}
              className="w-full px-4 py-2.5 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>

          <button
            onClick={handleEncryptDecrypt}
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs shadow-md transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" />
            <span>{cryptoMode === 'encrypt' ? 'Encrypt Text Locally' : 'Decrypt Ciphertext'}</span>
          </button>

          {cryptoError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold">
              {cryptoError}
            </div>
          )}

          {cryptoResult && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {cryptoMode === 'encrypt' ? 'Encrypted Output (Base64)' : 'Decrypted Plaintext'}
                </span>
                <button
                  onClick={() => handleCopy(cryptoResult)}
                  className="text-xs flex items-center gap-1.5 text-red-500 hover:underline font-medium"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <textarea
                readOnly
                rows={3}
                value={cryptoResult}
                className="w-full p-2.5 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
