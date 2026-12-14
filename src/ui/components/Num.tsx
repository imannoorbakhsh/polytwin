import { fmt } from '../../domain/units';

/** Monospace tabular value with fixed decimals and unit. */
export function Num({ v, d, unit, big }: { v: number | undefined; d: number; unit?: string; big?: boolean }) {
  return (
    <span className="num" style={big ? { fontSize: 'var(--fs-xl)' } : undefined}>
      {fmt(v, d)}
      {unit ? <span className="unit">{unit}</span> : null}
    </span>
  );
}
