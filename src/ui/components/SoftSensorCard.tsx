import type { Snapshot } from '../../runtime/useSimulation';
import { MODEL } from '../../runtime/model';
import { MFI_SPEC, MFI_TARGET } from '../../domain/limits';
import { AlarmIcon } from './AlarmIcon';
import { Num } from './Num';

export function SoftSensorCard({ snap }: { snap: Snapshot }) {
  const v = snap.values;
  const half = 1.96 * MODEL.rmse_cv;
  const lastLab = snap.lab[snap.lab.length - 1];
  const oos = Math.abs(v.mfiPred - MFI_TARGET) > MFI_SPEC;
  const status = snap.mode === 'A' ? 'off (mode A: fixed setpoints)' : snap.sup.frozen ? 'FROZEN – holding last output' : 'active, every 2 s';
  return (
    <section className="panel" aria-label="Soft sensor">
      <h2 className="panel-title">
        Soft sensor: MFI <span className="muted">PLS, {MODEL.n_components} comp. · trained on simulated data</span>
      </h2>
      <div className="ss-main">
        <Num v={v.mfiPred} d={2} unit="g/10 min" big />
        {oos && <AlarmIcon p={3} />}
      </div>
      <div className="kv small">
        <span>95 % interval</span>
        <span className="num">
          {(v.mfiPred - half).toFixed(2)} – {(v.mfiPred + half).toFixed(2)}
        </span>
        <span>Spec</span>
        <span className="num">
          {MFI_TARGET - MFI_SPEC} – {MFI_TARGET + MFI_SPEC}
        </span>
        <span>Last lab sample</span>
        <span className="num">{lastLab ? `${lastLab.mfi.toFixed(2)} (${Math.round(snap.t - lastLab.t)} s ago)` : '–––'}</span>
        <span>Inputs in training range</span>
        <span>{snap.ss.inRange ? 'yes' : 'NO'}</span>
        <span>Pressure anomaly (EWMA z)</span>
        <span className="num">
          {snap.anomalyZ.toFixed(1)} {snap.anomalyFlag ? '> 2.5 FLAG' : ''}
        </span>
      </div>
      <div className={`sup-status small${snap.sup.frozen && snap.mode === 'B' ? ' frozen' : ''}`} role="status">
        {snap.sup.frozen && snap.mode === 'B' && <AlarmIcon p={4} />}
        <span>
          Supervisory: <strong>{status}</strong>
        </span>
      </div>
    </section>
  );
}
