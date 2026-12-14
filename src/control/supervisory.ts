import type { Mode } from '../domain/types';
import { MFI_TARGET } from '../domain/limits';

/**
 * Mode B: slow PI on (predicted MFI − target) every 2 s. One output u (°C) moves zone 3/4 SP by u and
 * screw speed by SPEED_PER_U·u, both rate-limited. MFI rises with melt temperature and SME, so u is
 * negative when MFI is high. When the soft sensor is not confident the output is frozen (held), not reset.
 */
export const SUP = {
  period: 2,
  kp: 2.0, // °C per g/10 min; kp ≥ 3 limit-cycles against the ~50 s process lag (swept offline)
  ti: 30, // s
  zoneBase: 210,
  zoneMin: 195,
  zoneMax: 225,
  speedBase: 300,
  speedMin: 250,
  speedMax: 350,
  speedPerU: 50 / 15, // full zone authority (±15 °C) ↔ full speed authority (±50 rpm)
  zoneRate: 0.5, // °C/s
  speedRate: 2, // rpm/s
} as const;

export interface SupState {
  integral: number; // ∫e dt
  u: number;
  frozen: boolean;
  nextEval: number;
  zoneSP: number; // rate-limited zone 3/4 SP
  speedSP: number; // rate-limited screw speed SP
  writes: number; // setpoint writes issued (for architecture counters)
}

export const createSup = (): SupState => ({ integral: 0, u: 0, frozen: false, nextEval: 0, zoneSP: SUP.zoneBase, speedSP: SUP.speedBase, writes: 0 });

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const toward = (v: number, target: number, maxStep: number) => v + clamp(target - v, -maxStep, maxStep);
const U_MAX = SUP.zoneMax - SUP.zoneBase;
const U_MIN = SUP.zoneMin - SUP.zoneBase;

export function supervisoryStep(s: SupState, inp: { t: number; mode: Mode; mfiPred: number; confident: boolean }, dt: number): SupState {
  const n = { ...s };
  if (inp.mode === 'A') {
    n.integral = 0;
    n.u = 0;
    n.frozen = false;
  } else if (inp.t >= s.nextEval) {
    n.nextEval = inp.t + SUP.period;
    n.frozen = !inp.confident;
    if (!n.frozen) {
      const e = inp.mfiPred - MFI_TARGET;
      const integral = s.integral + e * SUP.period;
      const raw = -SUP.kp * (e + integral / SUP.ti);
      n.u = clamp(raw, U_MIN, U_MAX);
      // anti-windup: keep integrating only while unsaturated
      if (raw === n.u) n.integral = integral;
      n.writes++;
    }
  }
  const zoneTarget = clamp(SUP.zoneBase + n.u, SUP.zoneMin, SUP.zoneMax);
  const speedTarget = clamp(SUP.speedBase + SUP.speedPerU * n.u, SUP.speedMin, SUP.speedMax);
  n.zoneSP = toward(s.zoneSP, zoneTarget, SUP.zoneRate * dt);
  n.speedSP = toward(s.speedSP, speedTarget, SUP.speedRate * dt);
  return n;
}
