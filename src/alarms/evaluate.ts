import type { AlarmDef } from '../domain/limits';

export const ON_DELAY = 2; // s

export type AlarmState = 'normal' | 'active-unacked' | 'active-acked' | 'cleared-unacked';

export interface AlarmRec {
  id: string;
  state: AlarmState;
  pendingSince: number | null; // condition true but on-delay not yet elapsed
  since: number; // time of last state change
  value: number;
}

export type AlarmTable = Record<string, AlarmRec>;

const isActive = (s: AlarmState) => s === 'active-unacked' || s === 'active-acked';

/** Condition with deadband: an active alarm only clears once the value is back inside limit ∓ deadband. */
function condition(d: AlarmDef, v: number, active: boolean): boolean {
  const db = active ? d.deadband : 0;
  if (d.kind === 'HI') return v > d.limit - db;
  if (d.kind === 'LO') return v < d.limit + db;
  return Math.abs(v - (d.target ?? 0)) > d.limit - db;
}

export function evaluateAlarms(defs: readonly AlarmDef[], prev: AlarmTable, values: Readonly<Record<string, number>>, t: number): AlarmTable {
  const next: AlarmTable = {};
  for (const d of defs) {
    const p = prev[d.id] ?? { id: d.id, state: 'normal', pendingSince: null, since: t, value: NaN };
    const v = values[d.key] ?? NaN;
    const r: AlarmRec = { ...p, value: v };
    const cond = Number.isFinite(v) && condition(d, v, isActive(p.state));
    if (isActive(p.state)) {
      if (!cond) {
        r.state = p.state === 'active-unacked' ? 'cleared-unacked' : 'normal';
        r.since = t;
      }
    } else if (cond) {
      r.pendingSince = p.pendingSince ?? t;
      if (t - r.pendingSince >= ON_DELAY) {
        r.state = 'active-unacked';
        r.pendingSince = null;
        r.since = t;
      }
    } else {
      r.pendingSince = null;
    }
    next[d.id] = r;
  }
  return next;
}

export function ackAlarm(table: AlarmTable, id: string, t: number): AlarmTable {
  const r = table[id];
  if (!r) return table;
  if (r.state === 'active-unacked') return { ...table, [id]: { ...r, state: 'active-acked', since: t } };
  if (r.state === 'cleared-unacked') return { ...table, [id]: { ...r, state: 'normal', since: t } };
  return table;
}

export const ackAll = (table: AlarmTable, t: number): AlarmTable => Object.keys(table).reduce((acc, id) => ackAlarm(acc, id, t), table);

/** Visible alarms sorted by priority, then newest first (banner + list order). */
export function visibleAlarms(defs: readonly AlarmDef[], table: AlarmTable): { def: AlarmDef; rec: AlarmRec }[] {
  return defs
    .flatMap((def) => {
      const rec = table[def.id];
      return rec && rec.state !== 'normal' ? [{ def, rec }] : [];
    })
    .sort((a, b) => a.def.priority - b.def.priority || b.rec.since - a.rec.since);
}
