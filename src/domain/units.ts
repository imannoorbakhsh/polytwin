/** Fixed-decimal formatting; non-finite values show as dashes so the HMI never prints NaN. */
export function fmt(v: number | undefined, decimals: number): string {
  if (v === undefined || !Number.isFinite(v)) return '–'.repeat(3);
  const out = v.toFixed(decimals);
  return /^-0(\.0+)?$/.test(out) ? out.slice(1) : out; // no "-0.0" for tiny negatives
}

