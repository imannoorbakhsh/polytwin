import { describe, expect, it } from 'vitest';
import { MODEL as M } from '../src/runtime/model';
import { createEngine, injectFault, screenChange, tickEngine, type Engine } from '../src/runtime/engine';
import { compareModes } from '../src/runtime/compare';

const run = (e: Engine, seconds: number, each?: (e: Engine) => void) => {
  for (let i = 0; i < seconds * 10; i++) {
    tickEngine(e);
    each?.(e);
  }
};

describe('engine at nominal', () => {
  it('stays near nominal operating point', () => {
    const e = createEngine(M, 1);
    run(e, 120);
    expect(e.values.meltPressure).toBeGreaterThan(55);
    expect(e.values.meltPressure).toBeLessThan(65);
    expect(e.values.meltTemp).toBeGreaterThan(214);
    expect(e.values.meltTemp).toBeLessThan(222);
    expect(Math.abs(e.line.mfiTrue - 18)).toBeLessThan(1);
    expect(e.values.torque).toBeGreaterThan(48);
    expect(e.values.torque).toBeLessThan(62);
  });
});

describe('faults act in the right direction', () => {
  it('dryer: moisture up, pressure oscillates', () => {
    const e = createEngine(M, 2);
    run(e, 30);
    injectFault(e, 'dryer');
    run(e, 20);
    expect(e.values.moisture).toBeGreaterThan(1);
    let pmin = Infinity, pmax = -Infinity;
    run(e, 40, (x) => ((pmin = Math.min(pmin, x.values.meltPressure)), (pmax = Math.max(pmax, x.values.meltPressure))));
    expect(pmax - pmin).toBeGreaterThan(10);
  });
  it('sorting: purity drops at feeder only after transport delay; screen loads from PET', () => {
    const e = createEngine(M, 3);
    run(e, 30);
    injectFault(e, 'sorting');
    run(e, 20);
    expect(e.values.purity).toBeGreaterThan(97.5); // still in transit
    run(e, 20);
    expect(e.values.purity).toBeLessThan(94.5);
    run(e, 30);
    expect(e.line.screenLoad).toBeGreaterThan(5);
  });
  it('screen: +40 bar, reset by screen change', () => {
    const e = createEngine(M, 4);
    run(e, 30);
    injectFault(e, 'screen');
    run(e, 50);
    expect(e.values.meltPressure).toBeGreaterThan(95);
    screenChange(e);
    run(e, 15);
    expect(e.values.meltPressure).toBeLessThan(66);
  });
  it('grade: true MFI rises in mode A', () => {
    const e = createEngine(M, 5);
    e.mode = 'A';
    run(e, 30);
    injectFault(e, 'grade');
    run(e, 60);
    expect(e.line.mfiTrue).toBeGreaterThan(19.6);
  });
});

describe('mode B vs mode A', () => {
  const trained = M.generated_at !== 'placeholder';
  it.skipIf(!trained)('B keeps MFI closer to target than A for faults 1, 2, 4', () => {
    for (const { fault, a, b } of compareModes(M)) {
      console.log(`[A/B] ${fault}: mean |MFI-18| A=${a.toFixed(3)} B=${b.toFixed(3)}`);
      expect(b).toBeLessThan(a);
    }
  });
});

describe('guided demo storyline', () => {
  it('raises Purity LO after the NIR sees the slug and P2 before the screen change', async () => {
    const { startDemo, demoTime } = await import('../src/runtime/engine');
    const e = createEngine(M, 42);
    run(e, 60);
    startDemo(e);
    let purityAt = NaN;
    let p2BeforeChange = false;
    while ((demoTime(e) ?? 0) < 79) {
      tickEngine(e);
      const t = demoTime(e) ?? 0;
      if (Number.isNaN(purityAt) && e.alarms.PURITY_LO?.state === 'active-unacked') purityAt = t;
      if (t > 78.5 && e.alarms.PRESS_HI?.state.startsWith('active')) p2BeforeChange = true;
    }
    expect(purityAt).toBeGreaterThan(40);
    expect(purityAt).toBeLessThan(50);
    expect(p2BeforeChange).toBe(true);
  });
});
