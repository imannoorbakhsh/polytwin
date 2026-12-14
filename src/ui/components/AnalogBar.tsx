/**
 * ISA-101 analog indicator: grey track, darker normal band, limit ticks, dark value pointer, optional setpoint.
 * Proportions after the TwinCAT linear gauge (2 px setpoint line overshooting the track).
 */
export function AnalogBar(p: { value: number; min: number; max: number; lo?: number; hi?: number; sp?: number; w?: number; label: string; abnormal?: boolean; decimals?: number }) {
  const w = p.w ?? 140;
  const h = 18;
  const x = (v: number) => Math.max(0, Math.min(w, ((v - p.min) / (p.max - p.min)) * w));
  const bandLo = x(p.lo ?? p.min);
  const bandHi = x(p.hi ?? p.max);
  const xv = x(p.value);
  return (
    <svg width={w} height={h} role="img" aria-label={`${p.label} ${p.value.toFixed(p.decimals ?? 1)} on scale ${p.min} to ${p.max}`}>
      <rect x={0} y={5} width={w} height={8} fill="var(--band-warn)" />
      <rect x={bandLo} y={5} width={bandHi - bandLo} height={8} fill="var(--band-normal)" />
      {[p.lo, p.hi].map((l, i) => (l === undefined ? null : <line key={i} x1={x(l)} x2={x(l)} y1={3} y2={15} stroke="var(--text)" strokeWidth={1} />))}
      {p.sp !== undefined && <line x1={x(p.sp)} x2={x(p.sp)} y1={1} y2={17} stroke="var(--setpoint)" strokeWidth={2} strokeDasharray="2 1" />}
      <path d={`M${xv},13 l-5,5 h10 Z M${xv - 1},4 h2 v9 h-2 Z`} fill={p.abnormal ? 'var(--p2)' : 'var(--equipment)'} stroke={p.abnormal ? 'var(--text)' : 'none'} strokeWidth={0.75} />
    </svg>
  );
}
