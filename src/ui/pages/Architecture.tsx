import type { Snapshot } from '../../runtime/useSimulation';
import { ArchitectureDiagram } from '../components/ArchitectureDiagram';

export default function Architecture({ snap }: { snap: Snapshot }) {
  return (
    <main className="page" style={{ maxWidth: 1300 }}>
      <h2>AI-ready data architecture (illustrative)</h2>
      <p className="small muted">
        How the pieces would connect on a real pilot line. Counters are live message counts from this browser simulation, not from real systems.
      </p>
      <ArchitectureDiagram counters={snap.counters} mode={snap.mode} frozen={snap.sup.frozen} />
      <ul className="small">
        <li>PLC (TwinCAT or S7) runs the fast loops: zone PI control, interlocks, drives. It stays in charge if anything above it fails.</li>
        <li>An OPC UA server exposes a structured address space (here EUROMAP 84-inspired), so clients browse tags by meaning instead of PLC memory addresses.</li>
        <li>A historian (time-series DB) stores every notification. It is the training data source and the audit trail.</li>
        <li>The soft sensor and supervisory layer run slowly (1 s / 2 s) and write bounded, rate-limited setpoints back. They freeze when confidence is low.</li>
        <li>Lab results (LIMS) correct the soft-sensor bias online and are queued for offline retraining (python/generate_and_fit.py in this demo).</li>
      </ul>
    </main>
  );
}
