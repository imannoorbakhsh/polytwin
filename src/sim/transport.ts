import type { Composition } from '../domain/types';

/**
 * Plug-flow material tracking from the NIR sorter outlet to the screen/die.
 * One sample per sim tick; read(age) returns what entered `age` seconds ago.
 * Delays are shortened vs. a real line so the story fits a 90 s demo.
 * Simplification: the dryer sits right before the sorter, so dryer moisture enters here too (dryer→sorter delay neglected).
 */
export const DELAY = {
  sorterToFeeder: 30, // s, conveying + hopper
  feederToScreen: 15, // s, extruder melt transit to screen (residence shortened from ~60 s)
} as const;
export const TOTAL_DELAY = DELAY.sorterToFeeder + DELAY.feederToScreen;

export interface Transport {
  buf: Composition[];
  head: number; // index of newest sample
  dt: number;
}

export function createTransport(dt: number, init: Composition): Transport {
  const n = Math.round(TOTAL_DELAY / dt) + 1;
  return { buf: Array.from({ length: n }, () => ({ ...init })), head: 0, dt };
}

export function pushTransport(tr: Transport, c: Composition): void {
  tr.head = (tr.head + 1) % tr.buf.length;
  tr.buf[tr.head] = { ...c };
}

export function readTransport(tr: Transport, ageS: number): Composition {
  const n = tr.buf.length;
  const k = Math.min(n - 1, Math.max(0, Math.round(ageS / tr.dt)));
  return tr.buf[(tr.head - k + n) % n]!;
}
