export type DeviceTier = 'low' | 'mid' | 'high';

export interface DeviceHints {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  userAgent?: string;
  saveData?: boolean;
  downlink?: number;
}

export interface DeviceProfile {
  tier: DeviceTier;
  /** Safe number of parallel heavy jobs (PDF image encoding, batch workers). */
  workerCount: number;
  /** Largest raster page count the device can verify without a memory spike. */
  maxRasterPages: number;
  /** Largest pixel area for one rendered page. */
  maxRasterMegapixels: number;
  /** Upper bound for rendered page DPI in raster mode. */
  rasterDpiCap: number;
  /** Input guard used by the PDF compressor upload control. */
  maxInputBytes: number;
  /** Human-readable reasons for the chosen tier. */
  reasons: string[];
}

export const LOW_END_MAX_RASTER_PAGES = 40;
export const MID_RANGE_MAX_RASTER_PAGES = 80;
export const HIGH_END_MAX_RASTER_PAGES = 150;

/**
 * Read capability hints without relying on any single API.
 * `navigator.deviceMemory` is unavailable in Safari and Firefox, so CPU count,
 * save-data mode and the user agent fill the gaps.
 */
export function getDeviceHints(): DeviceHints {
  if (typeof navigator === 'undefined') return {};
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; downlink?: number };
  };
  return {
    deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    hardwareConcurrency: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    userAgent: typeof nav.userAgent === 'string' ? nav.userAgent : undefined,
    saveData: nav.connection?.saveData,
    downlink: typeof nav.connection?.downlink === 'number' ? nav.connection.downlink : undefined,
  };
}

/**
 * Turn capability hints into conservative processing limits.
 * The rules are intentionally simple so they can be unit tested and explained.
 */
export function detectDeviceProfile(hints: DeviceHints = {}): DeviceProfile {
  const memory = hints.deviceMemory;
  const cores = hints.hardwareConcurrency;
  const ua = (hints.userAgent || '').toLowerCase();
  const isMobile = /android|iphone|ipad|ipod|mobile|silk/.test(ua);
  const isAndroid = /android/.test(ua);
  const reasons: string[] = [];

  let tier: DeviceTier = 'high';

  if (hints.saveData) {
    tier = 'low';
    reasons.push('data-saver mode is on');
  } else if (typeof memory === 'number' && memory <= 2) {
    tier = 'low';
    reasons.push(`device reports ${memory} GB memory`);
  } else if (typeof cores === 'number' && cores <= 2) {
    tier = 'low';
    reasons.push(`device reports ${cores} CPU cores`);
  } else if (isAndroid && typeof memory === 'number' && memory <= 4) {
    tier = 'low';
    reasons.push('Android device with 4 GB memory or less');
  } else if (typeof memory === 'number' && memory <= 4) {
    tier = 'mid';
    reasons.push(`device reports ${memory} GB memory`);
  } else if (typeof cores === 'number' && cores <= 4) {
    tier = 'mid';
    reasons.push(`device reports ${cores} CPU cores`);
  } else if (isMobile) {
    tier = 'mid';
    reasons.push('mobile or tablet browser');
  } else {
    reasons.push('desktop-class device');
  }

  if (tier === 'low') {
    return {
      tier,
      workerCount: 1,
      maxRasterPages: LOW_END_MAX_RASTER_PAGES,
      maxRasterMegapixels: 4,
      rasterDpiCap: 110,
      maxInputBytes: 60 * 1024 * 1024,
      reasons,
    };
  }

  if (tier === 'mid') {
    return {
      tier,
      workerCount: 1,
      maxRasterPages: MID_RANGE_MAX_RASTER_PAGES,
      maxRasterMegapixels: 8,
      rasterDpiCap: 150,
      maxInputBytes: 120 * 1024 * 1024,
      reasons,
    };
  }

  return {
    tier,
    workerCount: 2,
    maxRasterPages: HIGH_END_MAX_RASTER_PAGES,
    maxRasterMegapixels: 16,
    rasterDpiCap: 200,
    maxInputBytes: 200 * 1024 * 1024,
    reasons,
  };
}
