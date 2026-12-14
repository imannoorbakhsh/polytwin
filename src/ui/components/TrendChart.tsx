import { useState } from 'react';
import type { Row } from '../../runtime/engine';
import { MFI_SPEC, MFI_TARGET } from '../../domain/limits';
import { useWidth } from './useWidth';

const SPAN = 300; // s
const Y_MIN = 14;
const Y_MAX = 23;

/** Predicted MFI with ±1.96·RMSE_CV band, lab samples as dots, spec limits, and low-confidence (frozen) intervals. */
export function TrendChart({ rows, lab, ciHalf, now }: { rows: Row[]; lab: { t: number; mfi: number }[]; ciHalf: number; now: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [showTruth, setShowTruth] = useState(false);
  const h = 196;
  const m = { l: 34, r: 8, t: 8, b: 20 };
  const W = Math.max(200, width);
  const iw = W - m.l - m.r;
  const ih = h - m.t - m.b;
  const t0 = now - SPAN;
  const x = (t: number) => m.l + ((t - t0) / SPAN) * iw;
  const y = (v: number) => m.t + (1 - (Math.min(Y_MAX, Math.max(Y_MIN, v)) - Y_MIN) / (Y_MAX - Y_MIN)) * ih;
  // 2 Hz is plenty for 5 min; decimate on sim time so points don't shift as the ring buffer scrolls
  const pts = rows.filter((r, i) => Math.round(r.t * 10) % 5 === 0 || i === rows.length - 1);
  const line = (f: (r: Row) => number) => pts.map((r) => `${x(r.t).toFixed(1)},${y(f(r)).toFixed(1)}`).join(' ');
  const band = pts.length ? `${line((r) => r.mfiPred + ciHalf)} ${[...pts].reverse().map((r) => `${x(r.t).toFixed(1)},${y(r.mfiPred - ciHalf).toFixed(1)}`).join(' ')}` : '';

  // contiguous low-confidence intervals
  const frozen: [number, number][] = [];
  for (const r of pts) {
    const last = frozen[frozen.length - 1];
    if (r.ssLowConf) {
      if (last && r.t - last[1] < 1) last[1] = r.t;
      else frozen.push([r.t, r.t]);
    }
  }
  const visibleLab = lab.filter((l) => l.t >= t0);

  return (
    <section className="panel trend" aria-label="MFI trend">
      <h2 className="panel-title">
        MFI trend, last 5 min <span className="muted">g/10 min · 230 °C/2.16 kg · simulated</span>
      </h2>
      <label className="xs muted trend-truth">
        <input type="checkbox" name="showTruth" checked={showTruth} onChange={(e) => setShowTruth(e.target.checked)} /> show simulated truth
      </label>
      <div ref={ref}>
        <svg width={W} height={h} role="img" aria-label={`Predicted MFI trend with confidence band, ${visibleLab.length} lab samples and spec limits ${MFI_TARGET - MFI_SPEC} to ${MFI_TARGET + MFI_SPEC}`}>
          {frozen.map(([a, b], i) => (
            <g key={i}>
              <rect x={x(a)} y={m.t} width={Math.max(2, x(b) - x(a))} height={4} fill="var(--p4)" />
              <rect x={x(a)} y={m.t} width={Math.max(2, x(b) - x(a))} height={ih} fill="var(--p4)" opacity={0.06} />
            </g>
          ))}
          {[15, 17, 19, 21, 23].map((v) => (
            <g key={v}>
              <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--band-normal)" />
              <text x={m.l - 4} y={y(v) + 4} textAnchor="end" className="svg-label">
                {v}
              </text>
            </g>
          ))}
          {[0, 60, 120, 180, 240, 300].map((s) => (
            <text key={s} x={x(now - SPAN + s)} y={h - 5} textAnchor={s === 0 ? 'start' : s === 300 ? 'end' : 'middle'} className="svg-label">
              {s === 300 ? 'now' : `−${(SPAN - s) / 60} min`}
            </text>
          ))}
          <polygon points={band} fill="var(--band-normal)" opacity={0.8} />
          {[MFI_TARGET - MFI_SPEC, MFI_TARGET + MFI_SPEC].map((v) => (
            <line key={v} x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--text)" strokeDasharray="5 3" />
          ))}
          <line x1={m.l} x2={W - m.r} y1={y(MFI_TARGET)} y2={y(MFI_TARGET)} stroke="var(--text-muted)" strokeWidth={0.75} />
          {showTruth && <polyline points={line((r) => r.mfiTrue)} fill="none" stroke="var(--text-muted)" strokeWidth={1} strokeDasharray="2 2" />}
          <polyline points={line((r) => r.mfiPred)} fill="none" stroke="var(--text)" strokeWidth={1.5} />
          {visibleLab.map((l) => (
            <circle key={l.t} cx={x(l.t)} cy={y(l.mfi)} r={4.5} fill="var(--panel)" stroke="var(--text)" strokeWidth={2}>
              <title>{`Lab MFI ${l.mfi.toFixed(2)} g/10 min`}</title>
            </circle>
          ))}
        </svg>
      </div>
      <div className="legend xs muted">
        <span>
          <svg width="18" height="8" aria-hidden><line x1="0" x2="18" y1="4" y2="4" stroke="var(--text)" strokeWidth="1.5" /></svg> predicted
        </span>
        <span>
          <svg width="18" height="8" aria-hidden><rect width="18" height="8" fill="var(--band-normal)" /></svg> 95 % band (±1.96·RMSE<sub>CV</sub>)
        </span>
        <span>
          <svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="3.5" fill="var(--panel)" stroke="var(--text)" strokeWidth="2" /></svg> lab sample (every 60 s)
        </span>
        <span>
          <svg width="18" height="8" aria-hidden><line x1="0" x2="18" y1="4" y2="4" stroke="var(--text)" strokeDasharray="5 3" /></svg> spec 16.5–19.5
        </span>
        <span>
          <svg width="18" height="8" aria-hidden><rect width="18" height="4" fill="var(--p4)" /></svg> low confidence: supervisory frozen
        </span>
      </div>
    </section>
  );
}
