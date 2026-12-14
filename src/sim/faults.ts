import type { FaultId } from '../domain/types';

export interface ActiveFault {
  id: FaultId;
  start: number; // sim time, s
  hold?: number; // s, overrides the default hold for dryer/sorting
}

export interface FaultEffects {
  moistureAdd: number; // wt-%
  petAdd: number;
  pvcAdd: number;
  otherAdd: number;
  rejectDrop: number; // % points
  screenRate: number; // bar/s added to screen load
  mfiBaseAdd: number; // g/10 min
}

export const FAULT_INFO: Record<FaultId, { label: string; detail: string }> = {
  dryer: { label: 'Dryer upset', detail: 'Moisture 0.15→1.2 % over 10 s, hold 60 s' },
  sorting: { label: 'Sorting miss', detail: 'Purity 98.5→93 %, PET +3, PVC +1.5, hold 60 s' },
  screen: { label: 'Screen pack loading', detail: '+40 bar over 40 s, until screen change' },
  grade: { label: 'Feedstock grade shift', detail: 'Base MFI +2.5 until reset' },
};

const DEFAULT_HOLD = { dryer: 60, sorting: 60 } as const;
const RAMP = 10;

export const NO_EFFECTS: FaultEffects = { moistureAdd: 0, petAdd: 0, pvcAdd: 0, otherAdd: 0, rejectDrop: 0, screenRate: 0, mfiBaseAdd: 0 };

export function faultEffects(faults: readonly ActiveFault[], t: number): FaultEffects {
  const e = { ...NO_EFFECTS };
  for (const f of faults) {
    const age = t - f.start;
    if (age < 0) continue;
    switch (f.id) {
      case 'dryer': {
        const hold = f.hold ?? DEFAULT_HOLD.dryer;
        // ramp up 10 s, hold, ramp down 10 s
        const k = Math.max(0, Math.min(1, age / RAMP, (RAMP + hold + RAMP - age) / RAMP));
        e.moistureAdd += 1.05 * k;
        break;
      }
      case 'sorting':
        if (age <= (f.hold ?? DEFAULT_HOLD.sorting)) {
          e.petAdd += 3;
          e.pvcAdd += 1.5;
          e.otherAdd += 1; // purity 98.5 → 93
          e.rejectDrop += 2.5; // contaminants pass instead of being ejected
        }
        break;
      case 'screen':
        if (age <= 40) e.screenRate += 1; // 40 bar over 40 s, then stays loaded
        break;
      case 'grade':
        e.mfiBaseAdd += 2.5;
        break;
    }
  }
  return e;
}

/** Faults with a finite duration drop out once their effect is over; screen & grade stay until cleared. */
export function pruneFaults(faults: readonly ActiveFault[], t: number): ActiveFault[] {
  return faults.filter((f) => {
    if (f.id === 'dryer') return t - f.start <= 2 * RAMP + (f.hold ?? DEFAULT_HOLD.dryer);
    if (f.id === 'sorting') return t - f.start <= (f.hold ?? DEFAULT_HOLD.sorting);
    return true;
  });
}
