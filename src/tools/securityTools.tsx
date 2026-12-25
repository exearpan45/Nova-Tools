import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck, KeyRound, ShieldAlert, Fingerprint, Lock, Copy, Check, RefreshCw
} from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import {
  PASSWORD_POOLS, analyzePassword, compareChecksum, decryptText, encryptText, generatePassphrase, generatePassword,
} from '../utils/security';

interface SecurityProps {
  toolSlug: string;
}

const CARD = 'p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-5';
const BOX = 'p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800';
const ERROR_BOX = 'rounded-xl border border-rose-300/50 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-300';
const NOTE = 'text-xs text-slate-500 dark:text-slate-400';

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
  const [passphraseBits, setPassphraseBits] = useState<number>(0);
  const [passphraseError, setPassphraseError] = useState<string>('');

  // Password Strength Checker input
  const [testPassword, setTestPassword] = useState<string>('');

  // Checksum comparison
  const [expectedHash, setExpectedHash] = useState<string>('');
  const [actualInput, setActualInput] = useState<string>('Verify file authenticity');
  const [computedSha256, setComputedSha256] = useState<string>('');
  const [checksumMatch, setChecksumMatch] = useState<boolean | null>(null);
  const [checksumError, setChecksumError] = useState<string>('');

  // Text Encryption / Decryption states
  const [cryptoText, setCryptoText] = useState<string>('');
  const [cryptoPassword, setCryptoPassword] = useState<string>('');
  const [cryptoMode, setCryptoMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [cryptoResult, setCryptoResult] = useState<string>('');
  const [cryptoError, setCryptoError] = useState<string>('');
  const [cryptoBusy, setCryptoBusy] = useState<boolean>(false);

  const generateNewPassword = () => {
    try {
      setGeneratedPassword(generatePassword({
        length: passLength, upper: includeUpper, lower: includeLower, numbers: includeNums, symbols: includeSymbols,
      }));
      setPasswordError('');
    } catch (error) {
      setGeneratedPassword('');
      setPasswordError(error instanceof Error ? error.message : 'The password could not be generated.');
    }
  };

  const makePassphrase = (count = wordCount, joiner = separator) => {
    try {
      const result = generatePassphrase(count, joiner, false);
      setPassphrase(result.phrase);
      setPassphraseBits(result.entropyBits);
      setPassphraseError('');
    } catch (error) {
      setPassphrase('');
      setPassphraseBits(0);
      setPassphraseError(error instanceof Error ? error.message : 'The passphrase could not be generated.');
    }
  };

  const generateInitial = React.useRef(false);
  useEffect(() => {
    if (generateInitial.current) return;
    generateInitial.current = true;
    generateNewPassword();
    makePassphrase();
  }, []);

  // The selected sets can change; regenerate so the shown password always matches the options.
  useEffect(() => {
    if (!generateInitial.current) return;
    generateNewPassword();
  }, [passLength, includeUpper, includeLower, includeNums, includeSymbols]);

  // Compute the SHA-256 checksum and compare it with the expected hash.
  useEffect(() => {
    let cancelled = false;
    const calc = async () => {
      try {
        const result = await compareChecksum(actualInput, expectedHash);
        if (cancelled) return;
        setComputedSha256(result.hash);
        setChecksumMatch(result.matches);
        setChecksumError('');
      } catch (error) {
        if (cancelled) return;
        setComputedSha256('');
        setChecksumMatch(null);
        setChecksumError(error instanceof Error ? error.message : 'The checksum could not be computed.');
      }
    };
    calc();
    return () => { cancelled = true; };
  }, [actualInput, expectedHash]);

  const [cryptoCheck, setCryptoCheck] = useState<{ label: string; pass: boolean }[]>([]);

  const handleEncryptDecrypt = async () => {
    setCryptoError('');
    setCryptoResult('');
    setCryptoCheck([]);
    setCryptoBusy(true);
    try {
      if (cryptoMode === 'encrypt') {
        setCryptoResult(await encryptText(cryptoText, cryptoPassword));
      } else {
        setCryptoResult(await decryptText(cryptoText, cryptoPassword));
      }
    } catch (error) {
      setCryptoError(error instanceof Error ? error.message : 'The text could not be processed.');
    } finally {
      setCryptoBusy(false);
    }
  };

  const strengthResult = useMemo(() => analyzePassword(testPassword), [testPassword]);

  const poolSize = (includeUpper ? PASSWORD_POOLS.upper.length : 0) + (includeLower ? PASSWORD_POOLS.lower.length : 0) + (includeNums ? PASSWORD_POOLS.numbers.length : 0) + (includeSymbols ? PASSWORD_POOLS.symbols.length : 0);
  const passwordBits = poolSize > 0 ? Math.round(passLength * Math.log2(poolSize)) : 0;

  const handleCopy = (text: string) => {
    copyToClipboard(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Password Generator */}
      {toolSlug === 'password-generator' && (
        <div className={CARD}>
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="font-mono text-lg font-bold text-slate-900 dark:text-white break-all">
              {generatedPassword || 'Select at least one character type.'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(generatedPassword)}
                disabled={!generatedPassword}
                className="p-2 rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors disabled:opacity-40"
                title="Copy Password"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
              <button
                type="button"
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
              aria-label="Password length"
              value={passLength}
              onChange={(e) => setPassLength(Number(e.target.value))}
              className="w-full accent-red-500"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                <input type="checkbox" checked={includeUpper} onChange={(e) => setIncludeUpper(e.target.checked)} className="rounded text-red-500" />
                Uppercase (A-Z)
              </label>
              <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                <input type="checkbox" checked={includeLower} onChange={(e) => setIncludeLower(e.target.checked)} className="rounded text-red-500" />
                Lowercase (a-z)
              </label>
              <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                <input type="checkbox" checked={includeNums} onChange={(e) => setIncludeNums(e.target.checked)} className="rounded text-red-500" />
                Numbers (0-9)
              </label>
              <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                <input type="checkbox" checked={includeSymbols} onChange={(e) => setIncludeSymbols(e.target.checked)} className="rounded text-red-500" />
                Symbols (!@#$)
              </label>
            </div>
            {passwordError && <p role="alert" className="text-xs text-rose-500">{passwordError}</p>}
            {!passwordError && generatedPassword && (
              <p className={NOTE}>
                Uses {PASSWORD_POOLS.upper.length + PASSWORD_POOLS.lower.length + PASSWORD_POOLS.numbers.length + PASSWORD_POOLS.symbols.length > 0 ? poolSize : 0} possible characters. Estimated entropy: {passwordBits} bits. The password is made in your browser with secure random numbers.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Memorable Passphrase */}
      {toolSlug === 'random-password' && (
        <div className={CARD}>
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="font-mono text-lg font-bold text-red-600 dark:text-red-400 break-all">
              {passphrase}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(passphrase)}
                disabled={!passphrase}
                className="p-2 rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors disabled:opacity-40"
                title="Copy passphrase"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => makePassphrase()}
                className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                title="Generate a new passphrase"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-slate-400 block mb-1" htmlFor="passphrase-words">Number of Words ({wordCount})</label>
              <input
                id="passphrase-words"
                type="range"
                min="3"
                max="8"
                value={wordCount}
                onChange={(e) => {
                  const nextCount = Number(e.target.value);
                  setWordCount(nextCount);
                  makePassphrase(nextCount, separator);
                }}
                className="w-full accent-red-500"
              />
            </div>
            <div>
              <span className="text-xs text-slate-400 block mb-1">Separator</span>
              <div className="flex gap-2">
                {['-', '.', '_', ' '].map((sep) => (
                  <button
                    key={sep}
                    type="button"
                    onClick={() => {
                      setSeparator(sep);
                      makePassphrase(wordCount, sep);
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
          {passphraseError && <p role="alert" className={ERROR_BOX}>{passphraseError}</p>}
          {passphrase && (
            <p className={NOTE}>
              Estimated entropy: {passphraseBits} bits. {wordCount} words are picked from a list of 64 with secure random numbers. Use it as a passphrase, not as a site password.
            </p>
          )}
        </div>
      )}

      {/* Password Strength Checker */}
      {toolSlug === 'password-strength-checker' && (
        <div className={CARD}>
          <div>
            <label htmlFor="strength-input" className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Enter Password to Evaluate
            </label>
            <input
              id="strength-input"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={testPassword}
              onChange={(e) => setTestPassword(e.target.value)}
              placeholder="Type a password to check..."
              className="w-full px-4 py-2.5 text-base font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          {strengthResult.empty ? (
            <p role="status" className={BOX + ' text-xs text-slate-500 dark:text-slate-400'}>
              Type a password above. The text stays in this browser tab and is not sent anywhere.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-xs text-slate-400 block mb-1">Strength Rating</span>
                  <span className={`text-2xl font-bold font-mono ${strengthResult.status === 'Very Strong' ? 'text-emerald-500' : strengthResult.status === 'Strong' ? 'text-teal-500' : strengthResult.status === 'Moderate' ? 'text-amber-500' : 'text-rose-500'}`}>
                    {strengthResult.status}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-xs text-slate-400 block mb-1">Entropy (upper bound)</span>
                  <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                    ~{strengthResult.entropyBits} bits
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-xs text-slate-400 block mb-1">Offline guess estimate</span>
                  <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
                    {strengthResult.guessEstimate}
                  </span>
                </div>
              </div>

              {strengthResult.warnings.length > 0 && (
                <div role="alert" className={ERROR_BOX + ' space-y-1'}>
                  {strengthResult.warnings.map((line) => <p key={line}>{line}</p>)}
                </div>
              )}

              <div className={BOX + ' space-y-1.5'}>
                {strengthResult.checks.map((item) => (
                  <p key={item.label} className={`text-xs ${item.pass ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
                    {item.pass ? 'Pass' : 'Fail'} — {item.label}
                  </p>
                ))}
              </div>
              <p className={NOTE}>
                Entropy is an upper bound from the character sets used and the password length. It does not know every weak pattern. A password manager and long unique passwords are safer.
              </p>
            </>
          )}
        </div>
      )}

      {/* Checksum Generator & Validator */}
      {toolSlug === 'checksum-generator' && (
        <div className={CARD}>
          <div>
            <label htmlFor="checksum-data" className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Data String
            </label>
            <input
              id="checksum-data"
              type="text"
              value={actualInput}
              onChange={(e) => setActualInput(e.target.value)}
              placeholder="Type or paste the text to hash..."
              className="w-full px-4 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          {actualInput ? (
            <div>
              <span className="text-xs text-slate-400 block mb-1">Computed SHA-256 Checksum:</span>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-red-500 break-all">
                {computedSha256}
              </div>
            </div>
          ) : (
            <p role="status" className={BOX + ' text-xs text-slate-500 dark:text-slate-400'}>
              Enter text above to see its SHA-256 checksum. NOVA does not show a checksum for empty text.
            </p>
          )}

          <div>
            <label htmlFor="checksum-expected" className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Expected Hash (To Verify Integrity)
            </label>
            <input
              id="checksum-expected"
              type="text"
              value={expectedHash}
              onChange={(e) => setExpectedHash(e.target.value)}
              placeholder="Paste checksum to compare..."
              className="w-full px-4 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
            />
            <p className={NOTE + ' mt-1'}>Letters can be upper or lower case. Spaces at the ends are ignored.</p>
          </div>

          {checksumError && <p role="alert" className={ERROR_BOX}>{checksumError}</p>}

          {!checksumError && checksumMatch !== null && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                checksumMatch
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              }`}
            >
              {checksumMatch
                ? '✓ Checksums match perfectly. The text has not changed.'
                : '✕ Checksums do NOT match. The text or the expected hash is different.'}
            </div>
          )}
        </div>
      )}

      {/* Text Encryption & Decryption (AES-GCM Web Crypto) */}
      {toolSlug === 'text-encrypt-decrypt' && (
        <div className={CARD}>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setCryptoMode('encrypt'); setCryptoResult(''); setCryptoError(''); }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                cryptoMode === 'encrypt' ? 'bg-red-600 text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Encrypt (AES-GCM 256-bit)
            </button>
            <button
              type="button"
              onClick={() => { setCryptoMode('decrypt'); setCryptoResult(''); setCryptoError(''); }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                cryptoMode === 'decrypt' ? 'bg-red-600 text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Decrypt
            </button>
          </div>

          <div>
            <label htmlFor="crypto-text" className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              {cryptoMode === 'encrypt' ? 'Plaintext to Encrypt' : 'Base64 Ciphertext to Decrypt'}
            </label>
            <textarea
              id="crypto-text"
              rows={4}
              value={cryptoText}
              onChange={(e) => setCryptoText(e.target.value)}
              placeholder={cryptoMode === 'encrypt' ? 'Type the text to encrypt...' : 'Paste the Base64 text from the Encrypt step...'}
              className="w-full p-3 font-mono text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="crypto-password" className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Secret Passphrase (Key Derivation)
            </label>
            <input
              id="crypto-password"
              type="password"
              autoComplete="off"
              value={cryptoPassword}
              onChange={(e) => setCryptoPassword(e.target.value)}
              placeholder="Enter a long passphrase..."
              className="w-full px-4 py-2.5 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <p className={NOTE + ' mt-1'}>NOVA derives a key with PBKDF2 (310,000 rounds) and encrypts with AES-GCM in this tab. There is no password recovery. If you forget the passphrase, the text cannot be read again.</p>
          </div>

          <button
            type="button"
            data-action="primary"
            onClick={handleEncryptDecrypt}
            disabled={cryptoBusy}
            aria-busy={cryptoBusy || undefined}
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" />
            <span>{cryptoBusy ? 'Working...' : cryptoMode === 'encrypt' ? 'Encrypt Text Locally' : 'Decrypt Ciphertext'}</span>
          </button>

          {cryptoError && <p role="alert" className={ERROR_BOX}>{cryptoError}</p>}

          {cryptoResult && (
            <div className={BOX + ' space-y-2'}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {cryptoMode === 'encrypt' ? 'Encrypted Output (Base64)' : 'Decrypted Plaintext'}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(cryptoResult)}
                  className="text-xs flex items-center gap-1.5 text-red-500 hover:underline font-medium"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <textarea
                readOnly
                data-action="output"
                aria-live="polite"
                aria-label="Encryption or decryption result"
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
