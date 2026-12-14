export type Mode = 'A' | 'B';
export type FaultId = 'dryer' | 'sorting' | 'screen' | 'grade';
export type Priority = 1 | 2 | 3 | 4;
export type Zone4 = [number, number, number, number];

/** Mass fractions in % (moisture in wt-%). */
export interface Composition {
  moisture: number;
  pet: number;
  pvc: number;
  other: number;
}

/** Flat live values, one per OPC UA tag. Keys are defined in tags.ts. */
export type Values = Record<import('./tags').TagKey, number>;
