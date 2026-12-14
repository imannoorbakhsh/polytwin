import { describe, expect, it } from 'vitest';
import reference from '../src/model/reference.json';
import { MODEL } from '../src/runtime/model';
import { predictMfi, updateBias } from '../src/analytics/softSensor';

describe('soft sensor parity with python', () => {
  it('matches sklearn predictions within 1e-6', () => {
    expect(reference.rows.length).toBe(5);
    reference.rows.forEach((row, i) => {
      expect(Math.abs(predictMfi(MODEL, row).mfi - reference.expected[i]!)).toBeLessThan(1e-6);
    });
  });
  it('CI is ±1.96·rmse_cv and out-of-range inputs are flagged', () => {
    const row = reference.rows[0]!;
    const r = predictMfi(MODEL, row);
    expect(r.ciHigh - r.mfi).toBeCloseTo(1.96 * MODEL.rmse_cv, 9);
    expect(r.inRange).toBe(true);
    expect(predictMfi(MODEL, { ...row, meltPressure: 500 }).inRange).toBe(false);
  });
  it('bias update moves toward the lab residual', () => {
    expect(updateBias(0, 19, 18, 0.3)).toBeCloseTo(0.3);
  });
});
