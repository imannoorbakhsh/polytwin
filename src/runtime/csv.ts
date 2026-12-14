import { TAGS } from '../domain/tags';
import type { Row } from './engine';

/** CSV with ISO-8601 timestamps (wall clock when each row was simulated) and units in the headers. */
export function toCsv(rows: readonly Row[]): string {
  const head = ['timestamp_iso', 'sim_time [s]', ...TAGS.map((t) => (t.unit ? `${t.key} [${t.unit}]` : t.key)), 'mfiTrue_simulated [g/10 min]'];
  const lines = rows.map((r) =>
    [new Date(r.wall).toISOString(), r.t.toFixed(1), ...TAGS.map((t) => (Number.isFinite(r[t.key]) ? r[t.key].toFixed(Math.max(t.decimals, 2)) : '')), r.mfiTrue.toFixed(3)].join(','),
  );
  return ['# PolyTwin simulated data - not real plant data', head.join(','), ...lines].join('\n');
}
