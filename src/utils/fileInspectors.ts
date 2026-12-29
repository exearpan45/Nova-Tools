/**
 * Pure helpers for the three local file utilities: File Hash Checker, File Size
 * Checker and File Type Detector. Kept free of React and DOM APIs (apart from
 * Web Crypto, available in browsers and Node) so scripts/test-file-tools.ts can
 * verify every rule directly.
 */

export type DigestId = 'SHA-256' | 'SHA-1' | 'SHA-384' | 'SHA-512';

export interface DigestAlgorithmInfo {
  id: DigestId;
  /** Suffix for checkbox ids: file-hash-alg-<key>. */
  key: 'sha256' | 'sha1' | 'sha384' | 'sha512';
  /** Label shown in the results list (canonical browser QA looks for the first two). */
  label: string;
  short: DigestId;
  bits: number;
  hexLength: number;
  note: string;
  legacy: boolean;
  defaultOn: boolean;
}

export const DIGEST_ALGORITHMS: readonly DigestAlgorithmInfo[] = [
  {
    id: 'SHA-256', key: 'sha256', label: 'SHA-256 (Standard)', short: 'SHA-256', bits: 256, hexLength: 64,
    note: 'Recommended for checksums and file integrity comparisons.', legacy: false, defaultOn: true,
  },
  {
    id: 'SHA-1', key: 'sha1', label: 'SHA-1 (Legacy)', short: 'SHA-1', bits: 160, hexLength: 40,
    note: 'Legacy only. Practical collisions exist, so do not rely on it for security.', legacy: true, defaultOn: true,
  },
  {
    id: 'SHA-384', key: 'sha384', label: 'SHA-384', short: 'SHA-384', bits: 384, hexLength: 96,
    note: 'Truncated SHA-512 variant used in some government and finance profiles.', legacy: false, defaultOn: false,
  },
  {
    id: 'SHA-512', key: 'sha512', label: 'SHA-512', short: 'SHA-512', bits: 512, hexLength: 128,
    note: 'The largest digest here; slower to compute and longer to compare by hand.', legacy: false, defaultOn: false,
  },
];

export type DigestAlgorithmKey = DigestAlgorithmInfo['key'];

export const DEFAULT_DIGEST_KEYS: DigestAlgorithmKey[] = DIGEST_ALGORITHMS.filter((item) => item.defaultOn).map((item) => item.key);

/** The checkbox-style label for a digest id, e.g. "SHA-256 (Standard)". */
export function digestLabel(id: DigestId): string {
  return DIGEST_ALGORITHMS.find((item) => item.id === id)?.label ?? id;
}

/** True when Web Crypto digest is available in this context (secure contexts only in browsers). */
export function canUseWebCrypto(): boolean {
  return typeof crypto !== 'undefined' && !!crypto?.subtle && typeof crypto.subtle.digest === 'function';
}

/** Lower-case hex string of a byte buffer. */
export function toHex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let out = '';
  for (const value of bytes) out += value.toString(16).padStart(2, '0');
  return out;
}

/** Real Web Crypto digest: SHA-1, SHA-256, SHA-384 or SHA-512. No hand-rolled algorithms. */
export async function computeDigest(id: DigestId, bytes: ArrayBuffer): Promise<string> {
  if (!canUseWebCrypto()) throw new Error('Web Crypto is not available in this browser context.');
  const digest = await crypto.subtle.digest(id, bytes);
  return toHex(digest);
}

export type ExpectedDigest =
  | { ok: true; hex: string; algorithm: DigestId; hexLength: number }
  | { ok: false; reason: 'empty' | 'chars' | 'length'; message: string };

/**
 * Reads a digest pasted from a checksum file or another tool: accepts upper or
 * lower case, spaces, colons and dashes between bytes, and an optional
 * "sha256:" style prefix. The algorithm is inferred from the hex length.
 */
export function parseExpectedDigest(input: string): ExpectedDigest {
  const cleaned = (input || '')
    .trim()
    .toLowerCase()
    .replace(/^(sha-?256|sha-?1|sha-?384|sha-?512)\s*[:=]\s*/, '')
    .replace(/[\s:_-]+/g, '');
  if (!cleaned) return { ok: false, reason: 'empty', message: '' };
  if (!/^[0-9a-f]+$/.test(cleaned)) {
    return { ok: false, reason: 'chars', message: 'A digest only contains hex characters (0–9 and a–f). Remove any words or symbols.' };
  }
  const match = DIGEST_ALGORITHMS.find((item) => item.hexLength === cleaned.length);
  if (!match) {
    return {
      ok: false, reason: 'length',
      message: `A hex digest is 40 (SHA-1), 64 (SHA-256), 96 (SHA-384) or 128 (SHA-512) characters long. This one has ${cleaned.length}.`,
    };
  }
  return { ok: true, hex: cleaned, algorithm: match.id, hexLength: cleaned.length };
}

/** Compares two hex digests without short-circuiting on the first difference. */
export function digestsMatch(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.toLowerCase().charCodeAt(index) ^ b.toLowerCase().charCodeAt(index);
  }
  return diff === 0;
}

/** Binary-prefix size used in report cards elsewhere on the site: 1 KB = 1024 B. */
export function formatBytesExact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 ** 3)).toFixed(2)} GB`;
}

export interface SizeUnitRow {
  unit: string;
  system: 'Decimal (1,000)' | 'Binary (1,024)';
  value: string;
}

function scaled(value: number): string {
  if (value === 0) return '0';
  const digits = value >= 100 ? 2 : value >= 1 ? 3 : 6;
  return value.toLocaleString('en-US', { maximumFractionDigits: digits });
}

/** The same byte count expressed in decimal (KB/MB/GB) and binary (KiB/MiB/GiB) units. */
export function sizeUnits(bytes: number): SizeUnitRow[] {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  const decimal: [string, number][] = [['KB', 1e3], ['MB', 1e6], ['GB', 1e9]];
  const binary: [string, number][] = [['KiB', 1024], ['MiB', 1024 ** 2], ['GiB', 1024 ** 3]];
  return [
    ...decimal.map(([unit, base]) => ({ unit, system: 'Decimal (1,000)' as const, value: scaled(safe / base) })),
    ...binary.map(([unit, base]) => ({ unit, system: 'Binary (1,024)' as const, value: scaled(safe / base) })),
  ];
}

/** One decimal place for human summaries. */
export function humanSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1e6) return `${(bytes / 1e3).toFixed(1)} KB`;
  if (bytes < 1e9) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${(bytes / 1e9).toFixed(1)} GB`;
}

export interface TransferTier {
  label: string;
  mbps: number;
}

export const TRANSFER_TIERS: readonly TransferTier[] = [
  { label: 'Slow mobile / 3G', mbps: 1 },
  { label: 'Typical 4G or broadband', mbps: 25 },
  { label: 'Fast broadband', mbps: 100 },
  { label: 'Gigabit fibre', mbps: 1000 },
];

export interface TransferEstimate extends TransferTier {
  speed: string;
  seconds: number;
  display: string;
}

/** Formats a duration in seconds as a compact human string. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  if (seconds === 0) return '0 s';
  if (seconds < 1) return 'under 1 s';
  const total = Math.round(seconds);
  if (total < 60) return `${total} s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes} min ${total % 60} s`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${minutes % 60} min`;
}

/** Theoretical upload/download time at each speed tier (bits per second / 8). */
export function transferEstimates(bytes: number): TransferEstimate[] {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  return TRANSFER_TIERS.map((tier) => {
    const seconds = (safe * 8) / (tier.mbps * 1e6);
    return { ...tier, speed: tier.mbps >= 1000 ? '1 Gbps' : `${tier.mbps} Mbps`, seconds, display: formatDuration(seconds) };
  });
}

/** Typical 4 KiB filesystem blocks needed to store the file (approximate). */
export function diskBlocks(bytes: number, blockBytes = 4096): number {
  if (!Number.isFinite(bytes) || bytes <= 0) return 0;
  return Math.ceil(bytes / blockBytes);
}
