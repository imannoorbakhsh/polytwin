import type { Snapshot } from '../../runtime/useSimulation';
import { fmt } from '../../domain/units';
import { TAG_BY_KEY } from '../../domain/tags';
import { AlarmIcon } from './AlarmIcon';
import { simTime } from './time';

/** Top banner: up to 3 most important alarms (priority, then newest) + totals + Ack all. */
export function AlarmBanner({ alarms, onAckAll }: { alarms: Snapshot['alarms']; onAckAll: () => void }) {
  const unacked = alarms.filter((a) => a.rec.state !== 'active-acked').length;
  return (
    <section className="banner" aria-label="Alarm banner">
      {alarms.length === 0 ? (
        <span className="muted small">No active alarms</span>
      ) : (
        alarms.slice(0, 3).map(({ def, rec }) => (
          <span key={def.id} className="banner-item small">
            <AlarmIcon p={def.priority} unacked={rec.state !== 'active-acked'} />
            <span className="num muted">{simTime(rec.since)}</span>
            <strong>{def.label}</strong>
            <span className="num">
              {fmt(rec.value, TAG_BY_KEY[def.key].decimals)}
              <span className="unit">{TAG_BY_KEY[def.key].unit}</span>
            </span>
            {rec.state === 'cleared-unacked' && <span className="muted xs">(cleared)</span>}
          </span>
        ))
      )}
      <span className="banner-right small">
        <span className="muted" aria-live="polite">
          {alarms.length} alarm{alarms.length === 1 ? '' : 's'}, {unacked} unacknowledged
        </span>
        <button onClick={onAckAll} disabled={unacked === 0}>
          Ack all
        </button>
      </span>
    </section>
  );
}
