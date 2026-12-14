import type { FaultId, Mode, Values, Zone4 } from '../domain/types';
import { ALARMS, MFI_SPEC, MFI_TARGET } from '../domain/limits';
import { TAG_KEYS, TAGS } from '../domain/tags';
import { mulberry32, type Rng } from '../sim/rng';
import { createLine, heaterForSP, NOMINAL, stepLine, type LineState } from '../sim/line';
import { faultEffects, pruneFaults, type ActiveFault } from '../sim/faults';
import { nirFeatures, spectrum } from '../sim/nir';
import { piStep, ZONE_PI } from '../control/pid';
import { createSup, supervisoryStep, type SupState } from '../control/supervisory';
import { predictMfi, updateBias, type SoftSensorModel, type SoftSensorOut } from '../analytics/softSensor';
import { anomalyStep, createAnomaly, type AnomalyState } from '../analytics/anomaly';
import { ackAlarm, ackAll, evaluateAlarms, type AlarmTable } from '../alarms/evaluate';
import { DEMO, type DemoAction, type DemoView } from '../demo/script';
import { Ring } from './ring';

/** Plain-TS engine: one call to tickEngine() = one 0.1 s sim step. useSimulation wraps it for React. */
export const DT = 0.1;
export const HISTORY = 3000; // 5 min at 10 Hz
const LAB_PERIOD = 60;

export type Row = Values & { t: number; mfiTrue: number; wall: number };

export interface Counters {
  plcScans: number;
  opcuaNotifications: number;
  historianWrites: number;
  softSensorEvals: number;
  setpointWrites: number;
  labSamples: number;
}

export interface Engine {
  tick: number;
  rng: Rng;
  model: SoftSensorModel;
  mode: Mode;
  line: LineState;
  zoneI: Zone4;
  sup: SupState;
  faults: ActiveFault[];
  screenChangePending: boolean;
  nirSpectrum: number[];
  ss: SoftSensorOut;
  mfiFilt: number;
  bias: number;
  anomaly: AnomalyState;
  anomalyZ: number;
  anomalyFlag: boolean;
  lowConf: boolean;
  alarms: AlarmTable;
  values: Values;
  lab: { t: number; mfi: number }[];
  nextLab: number;
  history: Ring<Row>;
  counters: Counters;
  demo: { t0: number; next: number } | null;
  clock: () => number; // wall clock for CSV timestamps (injectable for tests)
}

export function createEngine(model: SoftSensorModel, seed = 42): Engine {
  const line = createLine(DT);
  const e: Engine = {
    tick: 0,
    rng: mulberry32(seed),
    model,
    mode: 'B',
    line,
    zoneI: NOMINAL.zoneSP.map((sp, i) => heaterForSP(sp, i, NOMINAL.screwSpeed)) as Zone4,
    sup: createSup(),
    faults: [],
    screenChangePending: false,
    nirSpectrum: [],
    ss: { mfi: MFI_TARGET, ciLow: MFI_TARGET - 1.96 * model.rmse_cv, ciHigh: MFI_TARGET + 1.96 * model.rmse_cv, inRange: true },
    mfiFilt: MFI_TARGET,
    bias: 0,
    anomaly: createAnomaly(),
    anomalyZ: 0,
    anomalyFlag: false,
    lowConf: false,
    alarms: {},
    values: Object.fromEntries(TAG_KEYS.map((k) => [k, 0])) as Values,
    lab: [],
    nextLab: LAB_PERIOD,
    history: new Ring<Row>(HISTORY),
    counters: { plcScans: 0, opcuaNotifications: 0, historianWrites: 0, softSensorEvals: 0, setpointWrites: 0, labSamples: 0 },
    demo: null,
    clock: Date.now,
  };
  e.values.mfiLab = NaN; // no lab result yet
  return e;
}

const t = (e: Engine) => e.line.t;

export function injectFault(e: Engine, id: FaultId, hold?: number): void {
  e.faults = [...e.faults.filter((f) => f.id !== id), { id, start: t(e), hold }];
}

export function resetAll(e: Engine): void {
  e.faults = [];
  e.screenChangePending = true;
}

export function screenChange(e: Engine): void {
  e.faults = e.faults.filter((f) => f.id !== 'screen');
  e.screenChangePending = true;
}

export function takeLabSample(e: Engine): void {
  const mfi = e.line.mfiTrue + 0.15 * e.rng.normal(); // lab repeatability
  e.lab = [...e.lab.filter((l) => t(e) - l.t < HISTORY * DT), { t: t(e), mfi }];
  if (!e.lowConf) e.bias = updateBias(e.bias, mfi, e.mfiFilt); // samples from abnormal operation don't retune the bias
  e.counters.labSamples++;
  e.values.mfiLab = mfi;
}

export const ack = (e: Engine, id: string) => void (e.alarms = ackAlarm(e.alarms, id, t(e)));
export const ackEverything = (e: Engine) => void (e.alarms = ackAll(e.alarms, t(e)));

export function startDemo(e: Engine): void {
  e.demo = { t0: t(e), next: 0 };
}

function applyDemoAction(e: Engine, a: DemoAction): void {
  if (a.type === 'reset') resetAll(e);
  else if (a.type === 'mode') e.mode = a.mode;
  else if (a.type === 'fault') injectFault(e, a.id, a.hold);
  else if (a.type === 'screenChange') screenChange(e);
  else takeLabSample(e);
}

export function demoTime(e: Engine): number | null {
  return e.demo ? t(e) - e.demo.t0 : null;
}

/** Percentage of the last 5 min the (simulated) true MFI was in spec, and the mean SME. */
export function kpis(e: Engine): { inSpecPct: number; meanSme: number } {
  const rows = e.history.toArray();
  if (!rows.length) return { inSpecPct: NaN, meanSme: NaN };
  let inSpec = 0;
  let sme = 0;
  for (const r of rows) {
    if (Math.abs(r.mfiTrue - MFI_TARGET) <= MFI_SPEC) inSpec++;
    sme += r.sme;
  }
  return { inSpecPct: (100 * inSpec) / rows.length, meanSme: sme / rows.length };
}

export function demoView(e: Engine): DemoView {
  return {
    mfiPred: e.values.mfiPred,
    ciHalf: 1.96 * e.model.rmse_cv,
    mfiLab: e.values.mfiLab,
    rejectRate: e.values.rejectRate,
    purity: e.values.purity,
    nirContaminantIndex: e.values.nirContaminantIndex,
    meltPressure: e.values.meltPressure,
    zoneSP: e.sup.zoneSP,
    speedSP: e.sup.speedSP,
    frozen: e.sup.frozen,
    inSpecPct: kpis(e).inSpecPct,
  };
}

export function tickEngine(e: Engine): void {
  e.tick++;
  const now = t(e) + DT;

  // demo timeline
  if (e.demo) {
    const step = DEMO[e.demo.next];
    if (step && now - e.demo.t0 >= step.at) {
      step.actions?.forEach((a) => applyDemoAction(e, a));
      e.demo.next++;
    }
  }

  // supervisory (mode B) → rate-limited setpoints
  e.sup = supervisoryStep(e.sup, { t: now, mode: e.mode, mfiPred: e.mfiFilt, confident: !e.lowConf }, DT);
  e.counters.setpointWrites = e.sup.writes;
  const zoneSP: Zone4 = [NOMINAL.zoneSP[0], NOMINAL.zoneSP[1], e.sup.zoneSP, e.sup.zoneSP];
  const screwSpeed = e.sup.speedSP + 0.3 * e.rng.normal();

  // zone PI loops
  const heater = [0, 0, 0, 0] as Zone4;
  for (let i = 0; i < 4; i++) {
    const r = piStep(ZONE_PI, e.zoneI[i]!, zoneSP[i]!, e.line.zonePV[i]!, DT);
    heater[i] = r.out;
    e.zoneI[i] = r.integral;
  }

  e.faults = pruneFaults(e.faults, now);
  const feed = NOMINAL.feed + 0.1 * e.rng.normal(); // gravimetric feeder noise
  stepLine(e.line, { feed, screwSpeed, heater, fx: faultEffects(e.faults, now), screenChange: e.screenChangePending }, DT, e.rng);
  e.screenChangePending = false;
  const L = e.line;

  // inline NIR at the feeder
  e.nirSpectrum = spectrum(L.feederComp, e.rng);
  const nir = nirFeatures(e.nirSpectrum);

  const v = e.values;
  const fc = L.feederComp;
  Object.assign(v, {
    moisture: L.moistureDryer,
    rejectRate: L.rejectRate,
    purity: 100 - fc.pet - fc.pvc - fc.other,
    pet: fc.pet,
    pvc: fc.pvc,
    nirMoistureIndex: nir.moistureIndex,
    nirContaminantIndex: nir.contaminantIndex,
    feed,
    screwSpeed,
    screwSpeedSP: e.sup.speedSP,
    torque: L.torque,
    meltTemp: L.meltTemp,
    meltPressure: L.meltPressure,
    sme: L.sme,
    degradationRisk: L.degradationRisk,
    supDeltaZone: e.sup.zoneSP - NOMINAL.zoneSP[3],
    supDeltaSpeed: e.sup.speedSP - NOMINAL.screwSpeed,
  } satisfies Partial<Values>);
  for (let i = 0; i < 4; i++) {
    v[`zone${i + 1}PV` as 'zone1PV'] = L.zonePV[i]!;
    v[`zone${i + 1}SP` as 'zone1SP'] = zoneSP[i]!;
    v[`heater${i + 1}` as 'heater1'] = heater[i]!;
  }

  // anomaly detector every tick (needs 10 Hz to see oscillation)
  const an = anomalyStep(e.anomaly, L.meltPressure);
  e.anomaly = an.state;
  e.anomalyZ = an.z;
  e.anomalyFlag = an.flag;

  // soft sensor at 1 Hz, lightly filtered
  if (e.tick % 10 === 0) {
    e.ss = predictMfi(e.model, v, e.bias);
    e.mfiFilt += 0.15 * (e.ss.mfi - e.mfiFilt); // ~6 s EWMA: control must not chase sensor noise
    e.counters.softSensorEvals++;
  }
  e.lowConf = e.anomalyFlag || !e.ss.inRange;
  v.mfiPred = e.mfiFilt;
  v.ssLowConf = e.lowConf ? 1 : 0;

  if (now >= e.nextLab) {
    takeLabSample(e);
    e.nextLab = now + LAB_PERIOD;
  }

  e.alarms = evaluateAlarms(ALARMS, e.alarms, v, now);

  // illustrative data-flow counters: PLC scan every tick, OPC UA notification per tag sampling interval
  e.counters.plcScans++;
  for (const tag of TAGS) {
    if (e.tick % Math.max(1, Math.round(tag.samplingMs / 100)) === 0) {
      e.counters.opcuaNotifications++;
      e.counters.historianWrites++;
    }
  }

  e.history.push({ ...v, t: now, mfiTrue: L.mfiTrue, wall: e.clock() });

}

export function setMode(e: Engine, m: Mode): void {
  e.mode = m;
}
