/**
 * EWMA z-score detector on the first difference of melt pressure. Differencing ignores slow ramps
 * and steps (handled by limit alarms) and reacts to oscillation, e.g. vapour bubbles from wet flakes.
 * The baseline (mean/variance) adapts slowly and is frozen while flagged so an upset can't teach itself normal.
 */
export interface AnomalyState {
  prev: number;
  mean: number;
  var: number;
  score: number; // EWMA of z²
  n: number;
}

export const ANOMALY = { lambdaBase: 0.002, lambdaScore: 0.05, threshold: 2.5, warmup: 200 } as const;

export const createAnomaly = (): AnomalyState => ({ prev: NaN, mean: 0, var: 0, score: 1, n: 0 });

export function anomalyStep(s: AnomalyState, x: number): { state: AnomalyState; z: number; flag: boolean } {
  if (Number.isNaN(s.prev)) return { state: { ...s, prev: x }, z: 0, flag: false };
  const d = x - s.prev;
  const n = s.n + 1;
  const sd = Math.sqrt(s.var) || 1;
  const z = n > ANOMALY.warmup ? (d - s.mean) / sd : 0;
  const score = s.score + ANOMALY.lambdaScore * (z * z - s.score);
  const flag = n > ANOMALY.warmup && Math.sqrt(score) > ANOMALY.threshold;
  // warm-up uses a running mean (λ = 1/n), afterwards a slow EWMA
  const lam = n <= ANOMALY.warmup ? 1 / n : ANOMALY.lambdaBase;
  const keep = flag ? { mean: s.mean, var: s.var } : { mean: s.mean + lam * (d - s.mean), var: s.var + lam * ((d - s.mean) ** 2 - s.var) };
  return { state: { prev: x, n, score, ...keep }, z: Math.sqrt(score), flag };
}
