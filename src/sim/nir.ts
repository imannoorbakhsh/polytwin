import type { Composition } from '../domain/types';
import type { Rng } from './rng';

/**
 * Simulated inline NIR (illustrative), 40 points 900–1700 nm, absorbance units.
 * Bands: polyolefin C–H 2nd overtone ~1210 nm and C–H combination ~1395/1420 nm,
 * water ~1450 nm scaled by moisture, weak PET aromatic C–H ~1660 nm and PVC ~1700 nm.
 * Carbon-black (black) flakes absorb across the NIR range, so a real NIR sorter can't classify them.
 * python/generate_and_fit.py mirrors these equations exactly.
 */
export const NIR_N = 40;
export const WAVELENGTHS: readonly number[] = Array.from({ length: NIR_N }, (_, i) => 900 + (i * 800) / (NIR_N - 1));

const g = (wl: number, c: number, w: number) => Math.exp(-((wl - c) ** 2) / (2 * w * w));

function clean(wl: number, c: Composition): number {
  return (
    0.15 +
    0.0001 * (wl - 900) +
    0.45 * g(wl, 1210, 25) +
    0.3 * g(wl, 1395, 20) +
    0.28 * g(wl, 1420, 20) +
    0.22 * c.moisture * g(wl, 1450, 35) +
    0.03 * c.pet * g(wl, 1660, 20) +
    0.03 * c.pvc * g(wl, 1700, 20)
  );
}

export function spectrum(c: Composition, rng: Rng): number[] {
  return WAVELENGTHS.map((wl) => clean(wl, c) + 0.003 * rng.normal());
}

const idx = (wl: number) => Math.floor((wl - 900) / (800 / (NIR_N - 1)) + 0.5);
const I_W = idx(1450), I_WREF = idx(1300), I_PET = idx(1660), I_PVC = idx(1700), I_CREF = idx(1600);
const ZERO: Composition = { moisture: 0, pet: 0, pvc: 0, other: 0 };
const at = (s: readonly number[], i: number) => s[i] ?? 0;
const rawM = (s: readonly number[]) => at(s, I_W) - at(s, I_WREF);
const rawC = (s: readonly number[]) => at(s, I_PET) + at(s, I_PVC) - 2 * at(s, I_CREF);
const CLEAN = WAVELENGTHS.map((wl) => clean(wl, ZERO));
const REF_M = rawM(CLEAN);
const REF_C = rawC(CLEAN);

/** Band-difference indices, scaled so they read roughly in wt-% (moisture) and %-contaminant. */
export function nirFeatures(s: readonly number[]): { moistureIndex: number; contaminantIndex: number } {
  return { moistureIndex: (rawM(s) - REF_M) / 0.22, contaminantIndex: (rawC(s) - REF_C) / 0.03 };
}
