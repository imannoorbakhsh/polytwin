import type { Snapshot } from '../../runtime/useSimulation';
import { Num } from './Num';

export function KpiStrip({ snap }: { snap: Snapshot }) {
  return (
    <section className="kpi-strip" aria-label="Key performance indicators (simulated)">
      <div className="kpi">
        <span className="xs muted">MFI in spec, last 5 min (simulated truth)</span>
        <Num v={snap.kpi.inSpecPct} d={0} unit="%" />
      </div>
      <div className="kpi">
        <span className="xs muted">Mean SME, last 5 min (simulated)</span>
        <Num v={snap.kpi.meanSme} d={3} unit="kWh/kg" />
      </div>
      <div className="kpi">
        <span className="xs muted">Supervisory Δ zone 3/4 SP</span>
        <Num v={snap.values.supDeltaZone} d={1} unit="°C" />
      </div>
      <div className="kpi">
        <span className="xs muted">Supervisory Δ screw speed</span>
        <Num v={snap.values.supDeltaSpeed} d={0} unit="rpm" />
      </div>
      <div className="kpi">
        <span className="xs muted">Control mode</span>
        <strong className="small">{snap.mode === 'B' ? 'B: soft-sensor supervisory' : 'A: baseline, fixed SP'}</strong>
      </div>
    </section>
  );
}
