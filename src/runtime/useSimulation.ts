import { useEffect, useMemo, useRef, useState } from 'react';
import type { FaultId, Mode, Values } from '../domain/types';
import { ALARMS } from '../domain/limits';
import { visibleAlarms, type AlarmRec } from '../alarms/evaluate';
import type { AlarmDef } from '../domain/limits';
import type { SoftSensorOut } from '../analytics/softSensor';
import type { SupState } from '../control/supervisory';
import type { ActiveFault } from '../sim/faults';
import { readTransport, TOTAL_DELAY } from '../sim/transport';
import { BASE_COMP } from '../sim/line';
import { DEMO, type DemoStep } from '../demo/script';
import { MODEL } from './model';
import {
  ack,
  ackEverything,
  createEngine,
  DT,
  demoTime,
  demoView,
  injectFault,
  kpis,
  resetAll,
  screenChange,
  setMode,
  startDemo,
  tickEngine,
  type Counters,
  type Engine,
  type Row,
} from './engine';
import { toCsv } from './csv';

export interface Snapshot {
  t: number;
  running: boolean;
  mode: Mode;
  values: Values;
  spectrum: number[];
  ss: SoftSensorOut;
  lowConf: boolean;
  anomalyFlag: boolean;
  anomalyZ: number;
  sup: SupState;
  alarms: { def: AlarmDef; rec: AlarmRec }[];
  faults: ActiveFault[];
  screenLoad: number;
  kpi: { inSpecPct: number; meanSme: number };
  counters: Counters;
  slug: number[]; // contamination severity 0–1 per second of transport age (sorter → screen)
  rows: Row[];
  lab: { t: number; mfi: number }[];
  demo: { t: number; index: number; step: DemoStep; caption: string; last: boolean } | null;
}

/** Contamination severity along the transport line: 1 = full fault size. */
function slugProfile(e: Engine): number[] {
  return Array.from({ length: TOTAL_DELAY + 1 }, (_, age) => {
    const c = readTransport(e.line.transport, age);
    const sev = Math.max((c.pet - BASE_COMP.pet) / 3, (c.pvc - BASE_COMP.pvc) / 1.5, (c.moisture - BASE_COMP.moisture) / 1.05);
    return Math.min(1, Math.max(0, sev));
  });
}

function snapshot(e: Engine, running: boolean): Snapshot {
  const dt = demoTime(e);
  let demo: Snapshot['demo'] = null;
  if (e.demo && dt !== null) {
    const index = Math.max(0, e.demo.next - 1);
    const step = DEMO[index]!;
    demo = { t: dt, index, step, caption: step.caption(demoView(e)), last: index === DEMO.length - 1 };
  }
  return {
    t: e.line.t,
    running,
    mode: e.mode,
    values: { ...e.values },
    spectrum: e.nirSpectrum,
    ss: e.ss,
    lowConf: e.lowConf,
    anomalyFlag: e.anomalyFlag,
    anomalyZ: e.anomalyZ,
    sup: e.sup,
    alarms: visibleAlarms(ALARMS, e.alarms),
    faults: e.faults,
    screenLoad: e.line.screenLoad,
    kpi: kpis(e),
    counters: { ...e.counters },
    slug: slugProfile(e),
    rows: e.history.toArray(),
    lab: e.lab,
    demo,
  };
}

export interface SimActions {
  setRunning(r: boolean): void;
  setMode(m: Mode): void;
  fault(id: FaultId): void;
  screenChange(): void;
  resetAll(): void;
  ack(id: string): void;
  ackAll(): void;
  playDemo(): void;
  skipDemo(): void;
  exitDemo(): void;
  exportCsv(): void;
}

export function useSimulation(): { snap: Snapshot; act: SimActions } {
  const ref = useRef<Engine | null>(null);
  if (!ref.current) {
    const e = createEngine(MODEL);
    for (let i = 0; i < 300; i++) tickEngine(e); // 30 s pre-roll so trends aren't empty on load
    ref.current = e;
  }
  const e = ref.current;
  const [running, setRunning] = useState(true);
  const [snap, setSnap] = useState(() => snapshot(e, true));
  const runningRef = useRef(running);
  runningRef.current = running;

  useEffect(() => {
    if (!running) return;
    // sim at 10 Hz, UI snapshot at 5 Hz
    const id = setInterval(() => {
      tickEngine(e);
      if (e.tick % 2 === 0) setSnap(snapshot(e, true));
    }, DT * 1000);
    return () => clearInterval(id);
  }, [running, e]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    // Dev-only check that mode B beats mode A (same seeds); never shown in the UI.
    const id = setTimeout(() => {
      void import('./compare').then(({ compareModes }) => {
        console.info('[PolyTwin dev] mean |MFI−18| over 4 min after fault (simulated truth):');
        console.table(compareModes(MODEL).map((r) => ({ fault: r.fault, modeA: +r.a.toFixed(3), modeB: +r.b.toFixed(3) })));
      });
    }, 1500);
    return () => clearTimeout(id);
  }, []);

  const act = useMemo<SimActions>(() => {
    const refresh = () => setSnap(snapshot(e, runningRef.current));
    const wrap =
      <A extends unknown[]>(f: (...a: A) => void) =>
      (...a: A) => {
        f(...a);
        refresh();
      };
    return {
      setRunning: (r) => {
        setRunning(r);
        setSnap(snapshot(e, r));
      },
      setMode: wrap((m: Mode) => setMode(e, m)),
      fault: wrap((id: FaultId) => injectFault(e, id)),
      screenChange: wrap(() => screenChange(e)),
      resetAll: wrap(() => resetAll(e)),
      ack: wrap((id: string) => ack(e, id)),
      ackAll: wrap(() => ackEverything(e)),
      playDemo: wrap(() => {
        startDemo(e);
        runningRef.current = true; // so the immediate refresh already shows "running"
        setRunning(true);
      }),
      skipDemo: wrap(() => {
        // fast-forward the simulation to the next demo step (sim keeps its physics, it just runs faster)
        const next = e.demo ? DEMO[e.demo.next] : undefined;
        if (!e.demo || !next) return;
        while (e.demo && (demoTime(e) ?? 0) < next.at) tickEngine(e);
        tickEngine(e);
      }),
      exitDemo: wrap(() => {
        e.demo = null;
      }),
      exportCsv: () => {
        const blob = new Blob([toCsv(e.history.toArray())], { type: 'text/csv' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `polytwin-simulated-${new Date().toISOString().slice(0, 19).replaceAll(':', '')}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      },
    };
  }, [e]);

  return { snap, act };
}
