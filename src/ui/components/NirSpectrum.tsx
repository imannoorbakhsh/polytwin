import { WAVELENGTHS } from '../../sim/nir';
import { Num } from './Num';
import { useWidth } from './useWidth';

const BANDS = [
  { wl: 1210, label: 'C–H' },
  { wl: 1408, label: 'C–H' },
  { wl: 1450, label: 'H₂O', dy: 11 },
  { wl: 1660, label: 'PET' },
  { wl: 1700, label: 'PVC', dy: 11 },
];

export function NirSpectrum({ spectrum, moistureIndex, contaminantIndex }: { spectrum: number[]; moistureIndex: number; contaminantIndex: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(300);
  const W = Math.max(200, width);
  const h = 150;
  const m = { l: 30, r: 14, t: 30, b: 18 };
  const x = (wl: number) => m.l + ((wl - 900) / 800) * (W - m.l - m.r);
  const y = (a: number) => m.t + (1 - Math.min(1, Math.max(0, a / 0.9))) * (h - m.t - m.b);
  const pts = spectrum.map((a, i) => `${x(WAVELENGTHS[i] ?? 900).toFixed(1)},${y(a).toFixed(1)}`).join(' ');
  return (
    <section className="panel nir" aria-label="Simulated inline NIR spectrum">
      <h2 className="panel-title">
        Simulated inline NIR (illustrative) <span className="muted">at feeder · 40 pts</span>
      </h2>
      <div ref={ref}>
        <svg width={W} height={h} role="img" aria-label={`NIR absorbance spectrum 900 to 1700 nm, moisture index ${moistureIndex.toFixed(2)}, contaminant index ${contaminantIndex.toFixed(2)}`}>
          {[0, 0.3, 0.6, 0.9].map((a) => (
            <g key={a}>
              <line x1={m.l} x2={W - m.r} y1={y(a)} y2={y(a)} stroke="var(--band-normal)" />
              <text x={m.l - 4} y={y(a) + 4} textAnchor="end" className="svg-label">
                {a.toFixed(1)}
              </text>
            </g>
          ))}
          {BANDS.map((b) => (
            <g key={b.wl}>
              <line x1={x(b.wl)} x2={x(b.wl)} y1={m.t - 2} y2={h - m.b} stroke="var(--text-muted)" strokeDasharray="2 3" strokeWidth={0.75} />
              <text x={x(b.wl)} y={m.t - 18 + (b.dy ?? 0)} textAnchor="middle" className="svg-label">
                {b.label}
              </text>
            </g>
          ))}
          {[900, 1100, 1300, 1500, 1700].map((wl) => (
            <text key={wl} x={x(wl)} y={h - 4} textAnchor={wl === 900 ? 'start' : wl === 1700 ? 'end' : 'middle'} className="svg-label">
              {wl}
              {wl === 1700 ? ' nm' : ''}
            </text>
          ))}
          <polyline points={pts} fill="none" stroke="var(--text)" strokeWidth={1.5} />
        </svg>
      </div>
      <div className="kv small">
        <span>Moisture index</span>
        <Num v={moistureIndex} d={2} />
        <span>Contaminant index</span>
        <Num v={contaminantIndex} d={2} />
      </div>
      <p className="xs muted note">NIR can&apos;t classify black (carbon-black filled) flakes: they absorb across the whole band.</p>
    </section>
  );
}
