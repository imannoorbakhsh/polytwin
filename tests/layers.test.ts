import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/sim/rng';
import { createTransport, pushTransport, readTransport } from '../src/sim/transport';
import { faultEffects, pruneFaults } from '../src/sim/faults';
import { nirFeatures, spectrum } from '../src/sim/nir';
import { piStep, ZONE_PI } from '../src/control/pid';
import { createSup, supervisoryStep, SUP } from '../src/control/supervisory';
import { anomalyStep, createAnomaly } from '../src/analytics/anomaly';
import { ackAlarm, evaluateAlarms, visibleAlarms } from '../src/alarms/evaluate';
import { ALARMS, type AlarmDef } from '../src/domain/limits';
import { TAGS } from '../src/domain/tags';
import { Ring } from '../src/runtime/ring';

describe('rng', () => {
  it('is deterministic per seed', () => {
    const a = mulberry32(7), b = mulberry32(7);
    expect([a.next(), a.normal()]).toEqual([b.next(), b.normal()]);
  });
});

describe('transport', () => {
  it('delays samples by the requested age', () => {
    const tr = createTransport(0.1, { moisture: 0, pet: 0, pvc: 0, other: 0 });
    for (let i = 1; i <= 100; i++) pushTransport(tr, { moisture: i, pet: 0, pvc: 0, other: 0 });
    expect(readTransport(tr, 0).moisture).toBe(100);
    expect(readTransport(tr, 3).moisture).toBe(70);
  });
});

describe('faults', () => {
  it('dryer ramps over 10 s and expires after ramp+hold+ramp', () => {
    const f = [{ id: 'dryer' as const, start: 0 }];
    expect(faultEffects(f, 5).moistureAdd).toBeCloseTo(0.525);
    expect(faultEffects(f, 30).moistureAdd).toBeCloseTo(1.05);
    expect(pruneFaults(f, 81)).toHaveLength(0);
  });
  it('screen loading adds 40 bar total then stays', () => {
    const f = [{ id: 'screen' as const, start: 0 }];
    expect(faultEffects(f, 20).screenRate).toBe(1);
    expect(faultEffects(f, 50).screenRate).toBe(0);
    expect(pruneFaults(f, 500)).toHaveLength(1);
  });
});

describe('nir', () => {
  it('features track moisture and contaminants', () => {
    const rng = mulberry32(1);
    const dry = nirFeatures(spectrum({ moisture: 0.15, pet: 0.8, pvc: 0.2, other: 0.5 }, rng));
    const wet = nirFeatures(spectrum({ moisture: 1.2, pet: 3.8, pvc: 1.7, other: 1.5 }, rng));
    expect(wet.moistureIndex - dry.moistureIndex).toBeGreaterThan(0.6);
    expect(wet.contaminantIndex - dry.contaminantIndex).toBeGreaterThan(3);
  });
});

describe('pid', () => {
  it('stops integrating while saturated (anti-windup)', () => {
    const r = piStep(ZONE_PI, 100, 300, 100, 0.1);
    expect(r.out).toBe(100);
    expect(r.integral).toBe(100);
  });
});

describe('supervisory', () => {
  it('lowers SP when predicted MFI is high, rate limited', () => {
    let s = createSup();
    for (let i = 0; i < 10; i++) s = supervisoryStep(s, { t: i * 0.1, mode: 'B', mfiPred: 20, confident: true }, 0.1);
    expect(s.u).toBeLessThan(0);
    expect(SUP.zoneBase - s.zoneSP).toBeLessThanOrEqual(SUP.zoneRate * 1 + 1e-9);
  });
  it('freezes (holds) output when not confident', () => {
    let s = createSup();
    s = supervisoryStep(s, { t: 0, mode: 'B', mfiPred: 20, confident: true }, 0.1);
    const u = s.u;
    s = supervisoryStep(s, { t: 2, mode: 'B', mfiPred: 25, confident: false }, 0.1);
    expect(s.frozen).toBe(true);
    expect(s.u).toBe(u);
  });
});

describe('anomaly', () => {
  it('flags oscillation but not a slow ramp', () => {
    const rng = mulberry32(3);
    let s = createAnomaly();
    let flagged = false;
    for (let i = 0; i < 600; i++) {
      const r = anomalyStep(s, 60 + i * 0.05 + 0.3 * rng.normal());
      s = r.state;
      flagged ||= r.flag;
    }
    expect(flagged).toBe(false);
    for (let i = 0; i < 100; i++) {
      const r = anomalyStep(s, 60 + 10 * Math.sin(2 * Math.PI * 0.3 * i * 0.1) + 0.3 * rng.normal());
      s = r.state;
      flagged ||= r.flag;
    }
    expect(flagged).toBe(true);
  });
});

describe('alarms', () => {
  const def: AlarmDef = { id: 'X', label: 'x', priority: 2, key: 'meltPressure', kind: 'HI', limit: 75, deadband: 2 };
  it('needs 2 s on-delay, clears with deadband, and follows ack states', () => {
    let a = evaluateAlarms([def], {}, { meltPressure: 80 }, 0);
    a = evaluateAlarms([def], a, { meltPressure: 80 }, 1.9);
    expect(a.X!.state).toBe('normal');
    a = evaluateAlarms([def], a, { meltPressure: 80 }, 2.0);
    expect(a.X!.state).toBe('active-unacked');
    a = evaluateAlarms([def], a, { meltPressure: 74 }, 3); // inside deadband → stays active
    expect(a.X!.state).toBe('active-unacked');
    a = ackAlarm(a, 'X', 3.5);
    expect(a.X!.state).toBe('active-acked');
    a = evaluateAlarms([def], a, { meltPressure: 72 }, 4);
    expect(a.X!.state).toBe('normal'); // acked + cleared → gone
  });
  it('cleared before ack stays visible until acked; list sorts by priority', () => {
    let a = evaluateAlarms(ALARMS, {}, { meltPressure: 100, moisture: 1 }, 0);
    a = evaluateAlarms(ALARMS, a, { meltPressure: 100, moisture: 1 }, 2);
    expect(visibleAlarms(ALARMS, a).map((x) => x.def.id)).toEqual(['PRESS_HIHI', 'PRESS_HI', 'MOIST_HI']);
    a = evaluateAlarms(ALARMS, a, { meltPressure: 60, moisture: 0.1 }, 3);
    expect(a.MOIST_HI!.state).toBe('cleared-unacked');
    a = ackAlarm(a, 'MOIST_HI', 4);
    expect(a.MOIST_HI!.state).toBe('normal');
  });
});

describe('tags', () => {
  it('have unique nodeIds and Siemens addresses', () => {
    expect(new Set(TAGS.map((t) => t.nodeId)).size).toBe(TAGS.length);
    expect(new Set(TAGS.map((t) => t.siemens)).size).toBe(TAGS.length);
  });
});

describe('ring', () => {
  it('keeps the newest N in order', () => {
    const r = new Ring<number>(3);
    [1, 2, 3, 4, 5].forEach((x) => r.push(x));
    expect(r.toArray()).toEqual([3, 4, 5]);
  });
});

describe('csv', () => {
  it('has ISO timestamps and units in headers', async () => {
    const { toCsv } = await import('../src/runtime/csv');
    const { MODEL } = await import('../src/runtime/model');
    const { createEngine, tickEngine } = await import('../src/runtime/engine');
    const e = createEngine(MODEL, 1);
    e.clock = () => Date.UTC(2026, 0, 1);
    tickEngine(e);
    const lines = toCsv(e.history.toArray()).split('\n');
    expect(lines[1]).toContain('meltPressure [bar]');
    expect(lines[2]).toMatch(/^2026-01-01T00:00:00\.000Z,0\.1,/);
  });
});

describe('fmt', () => {
  it('never prints negative zero', async () => {
    const { fmt } = await import('../src/domain/units');
    expect(fmt(-0.04, 1)).toBe('0.0');
    expect(fmt(-0.4, 0)).toBe('0');
    expect(fmt(-1.25, 1)).toBe('-1.3');
    expect(fmt(NaN, 2)).toBe('–––');
  });
});
