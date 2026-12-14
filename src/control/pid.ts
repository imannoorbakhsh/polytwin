export interface PiParams {
  kp: number;
  ti: number; // s
  outMin: number;
  outMax: number;
}

/** PI with conditional-integration anti-windup: the integrator stops while the output is saturated in the error's direction. */
export function piStep(p: PiParams, integral: number, sp: number, pv: number, dt: number): { out: number; integral: number } {
  const e = sp - pv;
  const raw = p.kp * e + integral;
  const out = Math.min(p.outMax, Math.max(p.outMin, raw));
  const saturated = (raw > p.outMax && e > 0) || (raw < p.outMin && e < 0);
  return { out, integral: saturated ? integral : integral + ((p.kp * dt) / p.ti) * e };
}

export const ZONE_PI: PiParams = { kp: 4, ti: 40, outMin: 0, outMax: 100 };
