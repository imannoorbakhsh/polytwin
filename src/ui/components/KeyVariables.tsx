import type { Snapshot } from '../../runtime/useSimulation';
import type { TagKey } from '../../domain/tags';
import { TAG_BY_KEY } from '../../domain/tags';
import { RANGES } from '../../domain/limits';
import { AnalogBar } from './AnalogBar';
import { Sparkline } from './Sparkline';
import { Num } from './Num';
import { AlarmIcon } from './AlarmIcon';

const KEYS: { k: TagKey; label: string; minSpan: number; sp?: TagKey }[] = [
  { k: 'meltPressure', label: 'Melt pressure', minSpan: 4 },
  { k: 'meltTemp', label: 'Melt temp.', minSpan: 2 },
  { k: 'torque', label: 'Torque', minSpan: 3 },
  { k: 'sme', label: 'SME', minSpan: 0.02 },
  { k: 'screwSpeed', label: 'Screw speed', minSpan: 10, sp: 'screwSpeedSP' },
  { k: 'moisture', label: 'Moisture', minSpan: 0.1 },
  { k: 'purity', label: 'Purity', minSpan: 1 },
];

/** ISA-101 key-variable panel: analog bar with normal band + limits, value, 60 s sparkline. */
export function KeyVariables({ snap }: { snap: Snapshot }) {
  const recent = snap.rows.slice(-600).filter((r) => Math.round(r.t * 10) % 5 === 0);
  return (
    <section className="panel" aria-label="Key variables">
      <h2 className="panel-title">
        Key variables <span className="muted">band = normal · tick = limit · 60 s</span>
      </h2>
      <div className="keyvars">
        {KEYS.map(({ k, label, minSpan, sp }) => {
          const tag = TAG_BY_KEY[k];
          const r = RANGES[k] ?? { min: 0, max: 100 };
          const alarm = snap.alarms.find((a) => a.def.key === k);
          return (
            <div key={k} className="keyvar">
              <span className="small">{label}</span>
              <span className="kv-icon">{alarm && <AlarmIcon p={alarm.def.priority} unacked={alarm.rec.state !== 'active-acked'} size={14} />}</span>
              <Num v={snap.values[k]} d={tag.decimals} unit={tag.unit} />
              <AnalogBar value={snap.values[k]} min={r.min} max={r.max} lo={r.lo} hi={r.hi} sp={sp ? snap.values[sp] : undefined} label={label} abnormal={!!alarm} decimals={tag.decimals} w={90} />
              <Sparkline data={recent.map((row) => row[k])} minSpan={minSpan} label={label} w={56} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
