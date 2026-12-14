/** Minimal trend line, auto-scaled to the data with a small floor on the span so noise isn't magnified. */
export function Sparkline({ data, w = 80, h = 20, minSpan = 1, label }: { data: number[]; w?: number; h?: number; minSpan?: number; label: string }) {
  if (data.length < 2) return <svg width={w} height={h} aria-hidden />;
  let lo = Math.min(...data);
  let hi = Math.max(...data);
  if (hi - lo < minSpan) {
    const mid = (hi + lo) / 2;
    lo = mid - minSpan / 2;
    hi = mid + minSpan / 2;
  }
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 1 - ((v - lo) / (hi - lo)) * (h - 2)).toFixed(1)}`).join(' ');
  return (
    <svg width={w} height={h} role="img" aria-label={`${label} trend, last 60 s`}>
      <polyline points={pts} fill="none" stroke="var(--process-line)" strokeWidth={1} />
    </svg>
  );
}
