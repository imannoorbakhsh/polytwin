import type { FaultId } from '../../domain/types';
import { FAULT_INFO, type ActiveFault } from '../../sim/faults';
import { fmt } from '../../domain/units';

const ORDER: FaultId[] = ['dryer', 'sorting', 'screen', 'grade'];

export function FaultPanel(p: { faults: ActiveFault[]; t: number; screenLoad: number; onFault: (id: FaultId) => void; onScreenChange: () => void; onReset: () => void }) {
  return (
    <section className="panel" aria-label="Fault injection">
      <h2 className="panel-title">
        Fault injection <span className="muted">simulated upsets</span>
      </h2>
      <ul className="faults">
        {ORDER.map((id, i) => {
          const f = p.faults.find((x) => x.id === id);
          return (
            <li key={id}>
              <button onClick={() => p.onFault(id)} aria-pressed={!!f} title={FAULT_INFO[id].detail}>
                {i + 1} {FAULT_INFO[id].label}
              </button>
              <span className="xs muted">{f ? `active ${fmt(p.t - f.start, 0)} s` : FAULT_INFO[id].detail}</span>
            </li>
          );
        })}
      </ul>
      <div className="row">
        <button onClick={p.onScreenChange}>Screen change</button>
        <span className="xs muted">
          screen load <span className="num">{fmt(p.screenLoad, 1)}</span> bar
        </span>
        <button onClick={p.onReset} style={{ marginLeft: 'auto' }}>
          Reset all
        </button>
      </div>
    </section>
  );
}
