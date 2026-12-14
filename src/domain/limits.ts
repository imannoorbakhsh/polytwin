import type { Priority } from './types';
import type { TagKey } from './tags';

export const MFI_TARGET = 18.0;
export const MFI_SPEC = 1.5;

export type AlarmKind = 'HI' | 'LO' | 'DEV';

export interface AlarmDef {
  id: string;
  label: string;
  priority: Priority;
  key: TagKey;
  kind: AlarmKind;
  limit: number; // for DEV: allowed |value - target|
  deadband: number;
  target?: number;
}

/** ISA-18.2-style alarm list. All alarms share a 2 s on-delay (alarms/evaluate.ts). */
export const ALARMS: readonly AlarmDef[] = [
  { id: 'PRESS_HIHI', label: 'Melt pressure HIHI', priority: 1, key: 'meltPressure', kind: 'HI', limit: 90, deadband: 2 },
  { id: 'PRESS_HI', label: 'Melt pressure HI', priority: 2, key: 'meltPressure', kind: 'HI', limit: 75, deadband: 2 },
  { id: 'MELT_T_HI', label: 'Melt temperature HI', priority: 2, key: 'meltTemp', kind: 'HI', limit: 235, deadband: 1 },
  { id: 'TORQUE_HI', label: 'Torque HI', priority: 2, key: 'torque', kind: 'HI', limit: 85, deadband: 2 },
  { id: 'MFI_OOS', label: 'Predicted MFI out of spec', priority: 3, key: 'mfiPred', kind: 'DEV', limit: MFI_SPEC, deadband: 0.2, target: MFI_TARGET },
  { id: 'MOIST_HI', label: 'Dryer moisture HI', priority: 3, key: 'moisture', kind: 'HI', limit: 0.5, deadband: 0.05 },
  { id: 'PURITY_LO', label: 'Polyolefin purity LO', priority: 3, key: 'purity', kind: 'LO', limit: 96, deadband: 0.3 },
  { id: 'SS_LOWCONF', label: 'Soft sensor low confidence', priority: 4, key: 'ssLowConf', kind: 'HI', limit: 0.5, deadband: 0 },
];

/** Normal operating ranges for analog bars (ISA-101: grey band = normal, limits as ticks). */
export const RANGES: Partial<Record<TagKey, { min: number; max: number; lo?: number; hi?: number }>> = {
  meltPressure: { min: 0, max: 120, hi: 75 },
  meltTemp: { min: 180, max: 250, hi: 235 },
  torque: { min: 0, max: 100, hi: 85 },
  moisture: { min: 0, max: 1.5, hi: 0.5 },
  purity: { min: 90, max: 100, lo: 96 },
  sme: { min: 0, max: 0.4 },
  screwSpeed: { min: 0, max: 400 },
  feed: { min: 0, max: 40 },
};
