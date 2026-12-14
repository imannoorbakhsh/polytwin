import type { FaultId, Mode } from '../domain/types';
import { MFI_TARGET } from '../domain/limits';
import type { SoftSensorModel } from '../analytics/softSensor';
import { createEngine, injectFault, screenChange, tickEngine } from './engine';

/**
 * Headless check: mean |MFI − target| (simulated truth) over 4 min after a fault, per mode, same seed.
 * The simulated operator changes the screen on an unacknowledged P1 pressure alarm in both modes.
 */
export function meanAbsDev(model: SoftSensorModel, mode: Mode, fault: FaultId, seed: number): number {
  const e = createEngine(model, seed);
  e.mode = mode;
  for (let i = 0; i < 600; i++) tickEngine(e);
  injectFault(e, fault);
  let sum = 0;
  const n = 2400;
  for (let i = 0; i < n; i++) {
    tickEngine(e);
    if (e.alarms.PRESS_HIHI?.state === 'active-unacked') screenChange(e);
    sum += Math.abs(e.line.mfiTrue - MFI_TARGET);
  }
  return sum / n;
}

export function compareModes(model: SoftSensorModel, seeds = [11, 12, 13]): { fault: FaultId; a: number; b: number }[] {
  return (['dryer', 'sorting', 'grade'] as const).map((fault) => {
    const avg = (m: Mode) => seeds.reduce((s, seed) => s + meanAbsDev(model, m, fault, seed), 0) / seeds.length;
    return { fault, a: avg('A'), b: avg('B') };
  });
}
