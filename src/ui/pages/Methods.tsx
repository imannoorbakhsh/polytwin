import script from '../../../python/generate_and_fit.py?raw';
import { MODEL } from '../../runtime/model';
import { SUP } from '../../control/supervisory';

export default function Methods() {
  const m = MODEL;
  return (
    <main className="page">
      <h2>Methods</h2>
      <p>
        <strong>Process model.</strong> A simplified recycled-PP line: dryer, NIR sorter, feeder, twin-screw extruder with four barrel zones, screen and die, stepped at 10 Hz with first-order lags and
        seeded noise. Melt flow index (MFI) is the hidden truth. It rises with melt temperature and specific energy (chain scission) and with PVC degradation. Moisture causes pressure oscillation
        but no hydrolysis. Unmelted PET loads the screen. Material is tracked with transport delays (sorter→feeder 30 s, feeder→screen 15 s, shortened for the demo).
      </p>
      <p>
        <strong>Soft sensor.</strong> PLS regression on ten process, drive and NIR inputs, fitted offline in Python
        on {m.n_train.toLocaleString('en-US')} one-second samples from runs of the same simulator. {m.n_components} components chosen by 5-fold grouped CV: RMSE<sub>CV</sub>{' '}
        {m.rmse_cv.toFixed(2)} g/10 min; held-out runs RMSE {m.rmse_test.toFixed(2)}, R² {m.r2_test.toFixed(2)}. Lab samples every 60 s update a bias
        term, except during low-confidence periods.
      </p>
      <p>
        <strong>Supervisory control (mode B).</strong> Every {SUP.period} s a slow PI on (predicted MFI − 18.0) moves zone 3/4 setpoints ({SUP.zoneMin}–{SUP.zoneMax} °C, {SUP.zoneRate} °C/s) and
        screw speed ({SUP.speedMin}–{SUP.speedMax} rpm, {SUP.speedRate} rpm/s). If an EWMA z-score on pressure fluctuation flags an anomaly or any input leaves the training range, the output is
        frozen and a P4 alarm raised. Mode A keeps fixed setpoints. Zone temperatures are always held by local PI loops with anti-windup.
      </p>
      <p>
        <strong>OPC UA and data.</strong> The tag address space follows the OPC 40084 (EUROMAP 84) extrusion companion specification for component and zone names
        (Extruder, TemperatureZones, MeltPressureZones). Each tag carries a TwinCAT-style symbol, a Siemens S7 address, sampling interval and access level. The tag inspector includes an asyncua subscription example.
      </p>
      <p>
        <strong>Alarms.</strong> ISA-18.2-style priorities with distinct shapes, 2 s on-delay, deadband and acknowledge states.
      </p>
      <p>
        <strong>Design system.</strong> ISA-101 high-performance HMI principles set the rules: grey process graphics, colour only for abnormal states, analog bars with normal bands. Proportions
        (28 px rows, 12 px control labels, 1 px borders, flat panels) were measured from the Beckhoff TwinCAT HMI framework&apos;s base theme and rebuilt in PolyTwin&apos;s own CSS; no Beckhoff code,
        styles or assets are used. Buttons and the mode toggle are OpenBridge web components (day palette).
      </p>
      <p>
        <strong>Limitations.</strong> All data is simulated. Physics is simplified and not validated against a real line. The model is trained on the same simulator it predicts. PLC symbols and S7
        addresses are illustrative. There is no live OPC UA connection.
      </p>
      <h2>Credits</h2>
      <p className="small">
        UI controls (buttons, toggle) use{' '}
        <a href="https://github.com/Ocean-Industries-Concept-Lab/openbridge-webcomponents" target="_blank" rel="noreferrer">
          OpenBridge web components
        </a>{' '}
        v1.0.1 by Ocean Industries Concept Lab, Apache License 2.0, unmodified. See <a href="/THIRD_PARTY_NOTICES.txt">third-party notices</a>.
      </p>
      <details>
        <summary className="small">python/generate_and_fit.py (offline training script, not deployed)</summary>
        <pre>{script}</pre>
      </details>
      <p className="xs muted">model.json generated {m.generated_at}: {m.note}.</p>
    </main>
  );
}
