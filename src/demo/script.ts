import type { FaultId, Mode } from '../domain/types';
import { fmt } from '../domain/units';

/** Guided 90-second demo. Pure data: the runtime interprets actions; captions read live simulated values. */
export type DemoAction =
  | { type: 'reset' }
  | { type: 'mode'; mode: Mode }
  | { type: 'fault'; id: FaultId; hold?: number }
  | { type: 'screenChange' }
  | { type: 'labSample' };

export interface DemoView {
  mfiPred: number;
  ciHalf: number;
  mfiLab: number;
  rejectRate: number;
  purity: number;
  nirContaminantIndex: number;
  meltPressure: number;
  zoneSP: number;
  speedSP: number;
  frozen: boolean;
  inSpecPct: number;
}

export interface DemoStep {
  at: number; // s from demo start
  actions?: DemoAction[];
  title: string;
  caption: (v: DemoView) => string;
}

export const DEMO_LENGTH = 90;
const inSpec = (x: number) => Math.abs(x - 18) <= 1.5;

export const DEMO: readonly DemoStep[] = [
  {
    at: 0,
    actions: [{ type: 'reset' }, { type: 'mode', mode: 'B' }],
    title: 'Normal operation',
    caption: (v) => `Mode B on: the soft sensor estimates MFI every second (now ${fmt(v.mfiPred, 2)} g/10 min) and slowly trims zone 3/4 setpoints and screw speed.`,
  },
  {
    at: 10,
    actions: [{ type: 'fault', id: 'sorting', hold: 25 }],
    title: 'Sorting miss at the NIR sorter',
    caption: (v) => `PET and PVC flakes slip through the sorter (reject rate ${fmt(v.rejectRate, 1)} %). The contaminated slug (blue) is now on its way to the feeder, about 30 s away.`,
  },
  {
    at: 25,
    title: 'Slug in transit',
    caption: (v) => `Nothing downstream has changed yet: purity at the feeder still ${fmt(v.purity, 1)} %. A delay like this is why lab-only quality control reacts late.`,
  },
  {
    at: 40,
    title: 'Inline NIR sees the slug',
    caption: (v) =>
      `The slug reaches the inline NIR at the feeder: contaminant index ${fmt(v.nirContaminantIndex, 2)}, purity ${fmt(v.purity, 1)} %. Below 96 % purity, a P3 Purity LO alarm follows after its 2 s on-delay.`,
  },
  {
    at: 50,
    title: 'Soft sensor reacts first',
    caption: (v) =>
      `The NIR indices feed the soft sensor, so its MFI estimate moves before the melt does: now ${fmt(v.mfiPred, 2)} ± ${fmt(v.ciHalf, 2)} g/10 min, between lab samples. Supervisory trims zone 3/4 to ${fmt(v.zoneSP, 1)} °C and screw speed to ${fmt(v.speedSP, 0)} rpm${v.frozen ? ' (frozen: low confidence)' : ''}.`,
  },
  {
    at: 60,
    title: 'PET loads the screen',
    caption: (v) => `PET doesn't melt at 210 °C. Unmelted flakes collect on the screen pack and melt pressure climbs: ${fmt(v.meltPressure, 1)} bar now, HI alarm (P2) at 75 bar.`,
  },
  {
    at: 79,
    actions: [{ type: 'screenChange' }],
    title: 'Screen change',
    caption: (v) => `The operator changes the screen pack. Melt pressure is ${fmt(v.meltPressure, 1)} bar and falling; the last of the slug still loads the fresh screen a little.`,
  },
  {
    at: 84,
    title: 'Slug has passed',
    caption: (v) =>
      `The slug has left the screen. Predicted MFI ${fmt(v.mfiPred, 2)} g/10 min (${inSpec(v.mfiPred) ? 'in' : 'outside'} spec 16.5–19.5); supervisory eases back toward baseline as the estimate falls (zone 3/4 now ${fmt(v.zoneSP, 1)} °C).`,
  },
  {
    at: 87,
    actions: [{ type: 'labSample' }],
    title: 'Lab check',
    caption: (v) => `Lab sample: ${fmt(v.mfiLab, 2)} g/10 min (${inSpec(v.mfiLab) ? 'in spec' : 'out of spec'}). Each lab result also corrects the soft-sensor bias.`,
  },
  {
    at: DEMO_LENGTH,
    title: 'Summary',
    caption: (v) =>
      `The contamination was tracked from sorter to screen, seen by the inline NIR about 15 s before it reached the melt, and the soft sensor raised its estimate between lab samples. MFI (simulated truth) was in spec ${fmt(v.inSpecPct, 0)} % of the last 5 min. All values are simulated.`,
  },
];
