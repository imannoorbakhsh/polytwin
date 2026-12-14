import type { Snapshot } from '../../runtime/useSimulation';
import { fmt } from '../../domain/units';
import { TAG_BY_KEY } from '../../domain/tags';
import { AlarmIcon } from './AlarmIcon';
import { simTime } from './time';

const STATE_TEXT = { 'active-unacked': 'Active, unacked', 'active-acked': 'Active, acked', 'cleared-unacked': 'Cleared, unacked', normal: 'Normal' } as const;

export function AlarmList({ alarms, onAck }: { alarms: Snapshot['alarms']; onAck: (id: string) => void }) {
  return (
    <section className="panel alarm-list" aria-label="Alarm list">
      <h2 className="panel-title">
        Alarm list <span className="muted">ISA-18.2 style · 2 s on-delay · deadband · sorted by priority, then time</span>
      </h2>
      <div className="scroll">
        <table className="grid">
          <thead>
            <tr>
              <th scope="col">Pri</th>
              <th scope="col">Time</th>
              <th scope="col">Alarm</th>
              <th scope="col">PLC symbol (illustrative)</th>
              <th scope="col">Value</th>
              <th scope="col">Limit</th>
              <th scope="col">State</th>
              <th scope="col">
                <span className="sr-only">Acknowledge</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {alarms.length === 0 && (
              <tr>
                <td colSpan={8} className="muted">
                  No alarms
                </td>
              </tr>
            )}
            {alarms.map(({ def, rec }) => {
              const tag = TAG_BY_KEY[def.key];
              return (
                <tr key={def.id}>
                  <td>
                    <AlarmIcon p={def.priority} unacked={rec.state !== 'active-acked'} />
                  </td>
                  <td className="num">{simTime(rec.since)}</td>
                  <td>{def.label}</td>
                  <td className="num xs">{tag.plc}</td>
                  <td className="num">
                    {fmt(rec.value, tag.decimals)}
                    <span className="unit">{tag.unit}</span>
                  </td>
                  <td className="num">{def.kind === 'DEV' ? `${def.target} ± ${def.limit}` : `${def.kind} ${def.limit}`}</td>
                  <td>{STATE_TEXT[rec.state]}</td>
                  <td>
                    <button onClick={() => onAck(def.id)} disabled={rec.state === 'active-acked'} aria-label={`Acknowledge ${def.label}`}>
                      Ack
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
