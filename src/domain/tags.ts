/**
 * Illustrative OPC UA address space, "EUROMAP 84 (OPC 40084)-inspired".
 *
 * Taken from the OPC 40084 series (checked against reference.opcfoundation.org):
 *  - component instances under `Machines`, named `<Type>_<Manufacturer>_<SerialNumber>`
 *    (e.g. Extruder_<Mfr>_<Nr>, ExtrusionLine_<Mfr>_<Nr>)
 *  - Extruder children `MainDrive`, `Throughput`, `Feeders/Feeder_<Nr>`, `TemperatureZones/TemperatureZone_<Nr>`,
 *    `MeltTemperatureZones/MeltTemperatureZone_<Nr>`, `MeltPressureZones/MeltPressureZone_<Nr>`,
 *    `ControllerOutput` on a temperature zone.
 * Illustrative (NOT from the spec): leaf variable names such as ActualValue/SetValue/Speed/Torque
 * (the spec puts these in OPC 40083 MonitoredParameter types, not modelled here), and the
 * PreTreatment / SoftSensor / Supervisory folders, which no extrusion companion spec covers.
 */
export type DataType = 'Double' | 'Boolean';
export type Basis = 'OPC 40084 naming' | 'custom';

interface TagDef {
  key: string;
  path: string; // relative to Objects/Machines
  unit: string;
  decimals: number;
  access: 'Read' | 'ReadWrite';
  samplingMs: number;
  plc: string; // TwinCAT-style symbol
  basis: Basis;
  description: string;
  dataType?: DataType;
}

const EX = 'Extruder_PolyTwin_001';
const PT = 'PreTreatment_PolyTwin_001';
const SS = 'SoftSensor_PolyTwin_001';
const tz = (n: number) => `${EX}/TemperatureZones/TemperatureZone_00${n}`;

const DEFS = [
  { key: 'moisture', path: `${PT}/Dryer/OutletMoisture/ActualValue`, unit: '%', decimals: 2, access: 'Read', samplingMs: 1000, plc: 'GVL_PreTreat.fDryerMoisture', basis: 'custom', description: 'Flake moisture after dryer (inline sensor)' },
  { key: 'rejectRate', path: `${PT}/NirSorter/RejectRate`, unit: '%', decimals: 1, access: 'Read', samplingMs: 1000, plc: 'GVL_PreTreat.fSorterRejectRate', basis: 'custom', description: 'NIR flake sorter reject rate' },
  { key: 'purity', path: `${PT}/FeedHopper/PolyolefinPurity`, unit: '%', decimals: 1, access: 'Read', samplingMs: 1000, plc: 'GVL_PreTreat.fPurity', basis: 'custom', description: 'Polyolefin purity of flakes reaching the feeder' },
  { key: 'pet', path: `${PT}/FeedHopper/PetFraction`, unit: '%', decimals: 2, access: 'Read', samplingMs: 1000, plc: 'GVL_PreTreat.fPet', basis: 'custom', description: 'PET fraction at feeder' },
  { key: 'pvc', path: `${PT}/FeedHopper/PvcFraction`, unit: '%', decimals: 2, access: 'Read', samplingMs: 1000, plc: 'GVL_PreTreat.fPvc', basis: 'custom', description: 'PVC fraction at feeder' },
  { key: 'nirMoistureIndex', path: `${PT}/InlineNir/MoistureIndex`, unit: '–', decimals: 2, access: 'Read', samplingMs: 1000, plc: 'GVL_Nir.fMoistureIndex', basis: 'custom', description: 'Inline NIR water-band index at feeder' },
  { key: 'nirContaminantIndex', path: `${PT}/InlineNir/ContaminantIndex`, unit: '–', decimals: 2, access: 'Read', samplingMs: 1000, plc: 'GVL_Nir.fContaminantIndex', basis: 'custom', description: 'Inline NIR PET/PVC band index at feeder' },
  { key: 'feed', path: `${EX}/Feeders/Feeder_001/Throughput/ActualValue`, unit: 'kg/h', decimals: 1, access: 'Read', samplingMs: 500, plc: 'GVL_Extruder.fFeedRate', basis: 'OPC 40084 naming', description: 'Gravimetric feeder throughput' },
  { key: 'screwSpeed', path: `${EX}/MainDrive/Speed/ActualValue`, unit: 'rpm', decimals: 0, access: 'Read', samplingMs: 100, plc: 'GVL_Extruder.fScrewSpeed', basis: 'OPC 40084 naming', description: 'Screw speed (main drive)' },
  { key: 'screwSpeedSP', path: `${EX}/MainDrive/Speed/SetValue`, unit: 'rpm', decimals: 0, access: 'ReadWrite', samplingMs: 100, plc: 'GVL_Extruder.fScrewSpeedSP', basis: 'OPC 40084 naming', description: 'Screw speed setpoint (supervisory write target)' },
  { key: 'torque', path: `${EX}/MainDrive/Torque/ActualValue`, unit: '%', decimals: 1, access: 'Read', samplingMs: 100, plc: 'GVL_Extruder.fTorque', basis: 'OPC 40084 naming', description: 'Main drive torque, % of rated' },
  ...([1, 2, 3, 4] as const).flatMap((n) => [
    { key: `zone${n}PV` as const, path: `${tz(n)}/Temperature/ActualValue`, unit: '°C', decimals: 1, access: 'Read', samplingMs: 500, plc: `GVL_Extruder.aZone[${n}].fPV`, basis: 'OPC 40084 naming', description: `Barrel zone ${n} temperature` },
    { key: `zone${n}SP` as const, path: `${tz(n)}/Temperature/SetValue`, unit: '°C', decimals: 1, access: 'ReadWrite', samplingMs: 500, plc: `GVL_Extruder.aZone[${n}].fSP`, basis: 'OPC 40084 naming', description: `Barrel zone ${n} setpoint` },
    { key: `heater${n}` as const, path: `${tz(n)}/ControllerOutput`, unit: '%', decimals: 0, access: 'Read', samplingMs: 500, plc: `GVL_Extruder.aZone[${n}].fOut`, basis: 'OPC 40084 naming', description: `Zone ${n} PI heater output` },
  ] as const),
  { key: 'meltTemp', path: `${EX}/MeltTemperatureZones/MeltTemperatureZone_001/ActualValue`, unit: '°C', decimals: 1, access: 'Read', samplingMs: 100, plc: 'GVL_Extruder.fMeltTemp', basis: 'OPC 40084 naming', description: 'Melt temperature before screen' },
  { key: 'meltPressure', path: `${EX}/MeltPressureZones/MeltPressureZone_001/ActualValue`, unit: 'bar', decimals: 1, access: 'Read', samplingMs: 100, plc: 'GVL_Extruder.fMeltPressure', basis: 'OPC 40084 naming', description: 'Melt pressure before screen changer' },
  { key: 'sme', path: `${EX}/SpecificEnergy`, unit: 'kWh/kg', decimals: 3, access: 'Read', samplingMs: 500, plc: 'GVL_Extruder.fSME', basis: 'custom', description: 'Specific mechanical energy' },
  { key: 'degradationRisk', path: `${EX}/DegradationRiskIndex`, unit: '–', decimals: 2, access: 'Read', samplingMs: 1000, plc: 'GVL_Extruder.fDegradationRisk', basis: 'custom', description: 'PVC degradation-risk index (PVC × temperature factor)' },
  { key: 'mfiPred', path: `${SS}/MFI/Predicted`, unit: 'g/10 min', decimals: 2, access: 'Read', samplingMs: 1000, plc: 'GVL_SoftSensor.fMfiPred', basis: 'custom', description: 'Soft-sensor MFI prediction (230 °C / 2.16 kg)' },
  { key: 'mfiLab', path: `${SS}/MFI/LastLabValue`, unit: 'g/10 min', decimals: 2, access: 'Read', samplingMs: 1000, plc: 'GVL_SoftSensor.fMfiLab', basis: 'custom', description: 'Last simulated lab MFI (LIMS)' },
  { key: 'ssLowConf', path: `${SS}/LowConfidence`, unit: '', decimals: 0, access: 'Read', samplingMs: 1000, plc: 'GVL_SoftSensor.bLowConfidence', basis: 'custom', description: 'Soft sensor low confidence (anomaly or out of training range)', dataType: 'Boolean' },
  { key: 'supDeltaZone', path: `${SS}/Supervisory/DeltaZoneSP`, unit: '°C', decimals: 1, access: 'Read', samplingMs: 1000, plc: 'GVL_Supervisory.fDeltaZone34', basis: 'custom', description: 'Supervisory offset on zone 3/4 setpoints' },
  { key: 'supDeltaSpeed', path: `${SS}/Supervisory/DeltaScrewSpeed`, unit: 'rpm', decimals: 0, access: 'Read', samplingMs: 1000, plc: 'GVL_Supervisory.fDeltaSpeed', basis: 'custom', description: 'Supervisory offset on screw speed' },
] as const satisfies readonly TagDef[];

export type TagKey = (typeof DEFS)[number]['key'];

export interface Tag extends TagDef {
  key: TagKey;
  nodeId: string;
  browsePath: string;
  dataType: DataType;
  siemens: string;
}

/** Siemens-style address: consecutive REALs (4 bytes) in DB10, bools in DB11. */
let realOffset = 0;
let boolOffset = 0;
export const TAGS: readonly Tag[] = DEFS.map((d: TagDef) => {
  const dataType = d.dataType ?? 'Double';
  const siemens = dataType === 'Boolean' ? `DB11.DBX${Math.floor(boolOffset / 8)}.${boolOffset++ % 8}` : `DB10.DBD${(realOffset += 4) - 4}`;
  return {
    ...d,
    key: d.key as TagKey,
    dataType,
    siemens,
    nodeId: `ns=2;s=Machines.${d.path.replaceAll('/', '.')}`,
    browsePath: `/Objects/Machines/${d.path}`,
  };
});

export const TAG_KEYS: readonly TagKey[] = TAGS.map((t) => t.key);
export const TAG_BY_KEY = Object.fromEntries(TAGS.map((t) => [t.key, t])) as Record<TagKey, Tag>;
