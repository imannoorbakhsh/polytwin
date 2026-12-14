import type { Composition, Zone4 } from '../domain/types';
import type { FaultEffects } from './faults';
import type { Rng } from './rng';
import { createTransport, DELAY, pushTransport, readTransport, type Transport } from './transport';

/**
 * Recycled-PP pre-treatment + twin-screw extrusion line. First-order lags + seeded noise.
 * Units: %, kg/h, rpm, °C, bar, kWh/kg, g/10 min. python/generate_and_fit.py mirrors these equations exactly;
 * change both together.
 */
export interface LineInputs {
  feed: number;
  screwSpeed: number;
  heater: Zone4; // 0–100 %
  fx: FaultEffects;
  screenChange: boolean;
}

export interface LineState {
  t: number;
  moistureDryer: number;
  rejectRate: number;
  sorterOut: Composition;
  feederComp: Composition; // at inline NIR / feeder
  barrelComp: Composition; // at screen
  zonePV: Zone4;
  meltTemp: number;
  pLag: number;
  meltPressure: number;
  torque: number;
  sme: number;
  screenLoad: number; // bar
  oscPhase: number;
  mfiLag: number;
  mfiScatter: number;
  mfiTrue: number; // hidden truth
  degradationRisk: number;
  transport: Transport;
}

export const NOMINAL = { feed: 25, screwSpeed: 300, zoneSP: [180, 200, 210, 210] as Zone4, mfiBase: 18 };
export const BASE_COMP: Composition = { moisture: 0.15, pet: 0.8, pvc: 0.2, other: 0.5 }; // purity 98.5 %
const T_AMB = 25;
const HEATER_GAIN = 2.6; // °C per % heater at steady state
const SHEAR = [0, 2, 4, 6]; // °C viscous heating per zone at 300 rpm
const T_MELT_NOM = 218;

export const zoneSteadyState = (heater: number, zone: number, n: number) => T_AMB + HEATER_GAIN * heater + (SHEAR[zone] ?? 0) * (n / 300);
export const heaterForSP = (sp: number, zone: number, n: number) => (sp - T_AMB - (SHEAR[zone] ?? 0) * (n / 300)) / HEATER_GAIN;

export function createLine(dt: number): LineState {
  return {
    t: 0,
    moistureDryer: BASE_COMP.moisture,
    rejectRate: 4,
    sorterOut: { ...BASE_COMP },
    feederComp: { ...BASE_COMP },
    barrelComp: { ...BASE_COMP },
    zonePV: [...NOMINAL.zoneSP],
    meltTemp: T_MELT_NOM,
    pLag: 60,
    meltPressure: 60,
    torque: 55,
    sme: 0.242,
    screenLoad: 0,
    oscPhase: 0,
    mfiLag: 18,
    mfiScatter: 0,
    mfiTrue: 18,
    degradationRisk: 0.2,
    transport: createTransport(dt, BASE_COMP),
  };
}

const lag = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);

/** Advances the line one tick in place. */
export function stepLine(s: LineState, u: LineInputs, dt: number, rng: Rng): LineState {
  const { fx } = u;
  const F = u.feed;
  const N = u.screwSpeed;
  s.t += dt;

  // --- pre-treatment
  s.moistureDryer += lag(dt, 5) * (BASE_COMP.moisture + fx.moistureAdd + 0.01 * rng.normal() - s.moistureDryer);
  s.rejectRate += lag(dt, 2) * (4 - fx.rejectDrop + 0.1 * rng.normal() - s.rejectRate);
  const so = s.sorterOut;
  const a2 = lag(dt, 2);
  so.moisture = s.moistureDryer;
  so.pet += a2 * (BASE_COMP.pet + fx.petAdd + 0.03 * rng.normal() - so.pet);
  so.pvc += a2 * (BASE_COMP.pvc + fx.pvcAdd + 0.01 * rng.normal() - so.pvc);
  so.other += a2 * (BASE_COMP.other + fx.otherAdd - so.other);
  pushTransport(s.transport, so);
  s.feederComp = readTransport(s.transport, DELAY.sorterToFeeder);
  s.barrelComp = readTransport(s.transport, DELAY.sorterToFeeder + DELAY.feederToScreen);
  const m = s.barrelComp.moisture;
  const pet = s.barrelComp.pet;
  const pvc = s.barrelComp.pvc;

  // --- barrel zones: thermal lag towards heater steady state
  for (let i = 0; i < 4; i++) {
    s.zonePV[i]! += lag(dt, 30) * (zoneSteadyState(u.heater[i]!, i, N) - s.zonePV[i]!);
  }

  // --- melt temperature: die-end zones + shear heating (higher rpm) − residence (higher feed) − evaporative cooling (moisture)
  const tmSS = 0.3 * s.zonePV[2]! + 0.7 * s.zonePV[3]! + 8 + 0.06 * (N - 300) - 0.2 * (F - 25) - 4 * m;
  s.meltTemp += lag(dt, 8) * (tmSS + 0.2 * rng.normal() - s.meltTemp);
  const dT = s.meltTemp - T_MELT_NOM;

  // --- relative melt viscosity: thinner when hotter or when the feedstock MFI is higher
  const visc = Math.exp(-0.012 * dT) * (18 / s.mfiLag) ** 0.35;

  // --- drive: torque falls with rpm (shear thinning) and slightly with moisture (vapour lubricates/voids)
  const torqueSS = 55 * (F / 25) ** 0.8 * (300 / N) ** 0.6 * visc * (1 - 0.04 * m);
  s.torque += lag(dt, 2) * (torqueSS + 0.4 * rng.normal() - s.torque);
  s.sme = ((s.torque / 100) * 22 * (N / 600)) / F; // 22 kW rated drive at 600 rpm

  // --- screen: PET doesn't melt at ~210 °C, unmelted flakes blind the screen pack
  s.screenLoad = u.screenChange ? 0 : s.screenLoad + (fx.screenRate + 0.35 * Math.max(0, pet - BASE_COMP.pet)) * dt;

  // --- melt pressure before screen; moisture → vapour bubbles → pressure oscillation (no hydrolysis in polyolefins)
  const pSS = 45 * (F / 25) ** 0.8 * visc * (N / 300) ** 0.1 + 15 + s.screenLoad;
  s.pLag += lag(dt, 3) * (pSS - s.pLag);
  s.oscPhase = (s.oscPhase + 2 * Math.PI * 0.3 * dt) % (2 * Math.PI);
  const osc = 10 * Math.max(0, m - 0.2) * Math.sin(s.oscPhase) * (0.8 + 0.4 * rng.next());
  s.meltPressure = s.pLag + osc + 0.3 * rng.normal();

  // --- MFI (hidden truth): PP chain scission ↑ with melt temp and SME; PVC degrades → acid-catalysed scission ↑;
  //     unmelted PET adds scatter. Moisture has no direct effect (polyolefins don't hydrolyse).
  const mfiBase = NOMINAL.mfiBase + fx.mfiBaseAdd;
  const mfiSS = mfiBase + 0.12 * dT + 10 * (s.sme - 0.242) + 0.6 * (pvc - BASE_COMP.pvc) * Math.exp(0.03 * dT);
  s.mfiLag += lag(dt, 5) * (mfiSS - s.mfiLag);
  const sd = 0.05 + 0.12 * pet;
  s.mfiScatter = 0.98 * s.mfiScatter + sd * Math.sqrt(1 - 0.98 ** 2) * rng.normal();
  s.mfiTrue = s.mfiLag + s.mfiScatter;
  s.degradationRisk = pvc * Math.exp(0.05 * dT);
  return s;
}
