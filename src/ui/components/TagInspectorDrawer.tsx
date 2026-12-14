import { useEffect, useRef, useState } from 'react';
import type { Snapshot } from '../../runtime/useSimulation';
import { TAGS } from '../../domain/tags';
import { fmt } from '../../domain/units';

const SNIPPET = `# Illustrative read-only OPC UA client (asyncua). NOT connected to this demo.
import asyncio
from asyncua import Client

URL = "opc.tcp://pilot-line.example:4840"   # placeholder endpoint
NODES = [
    "ns=2;s=Machines.Extruder_PolyTwin_001.MeltPressureZones.MeltPressureZone_001.ActualValue",
    "ns=2;s=Machines.Extruder_PolyTwin_001.MeltTemperatureZones.MeltTemperatureZone_001.ActualValue",
]

class Handler:
    def datachange_notification(self, node, val, data):
        print(node, val, data.monitored_item.Value.SourceTimestamp)

async def main():
    async with Client(url=URL) as client:
        sub = await client.create_subscription(500, Handler())   # 500 ms publishing interval
        await sub.subscribe_data_change([client.get_node(n) for n in NODES])
        await asyncio.sleep(3600)

asyncio.run(main())`;

export default function TagInspectorDrawer({ snap, onClose }: { snap: Snapshot; onClose: () => void }) {
  const [q, setQ] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // Mount-only: focus Close, trap Tab inside the dialog, Esc closes, restore focus to the opener on unmount.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const f = dialogRef.current.querySelectorAll<HTMLElement>('button, input, summary, [tabindex]:not([tabindex="-1"])');
      const first = f[0];
      const last = f[f.length - 1];
      if (!first || !last) return;
      if (!dialogRef.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', h);
    return () => {
      window.removeEventListener('keydown', h);
      opener?.focus();
    };
  }, []);
  const ts = new Date().toISOString();
  const rows = TAGS.filter((t) => `${t.nodeId} ${t.description} ${t.plc}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <aside ref={dialogRef} className="drawer" role="dialog" aria-modal="true" aria-label="OPC UA tag inspector">
      <div className="row">
        <h2 className="panel-title" style={{ margin: 0 }}>
          OPC UA tag inspector <span className="muted">EUROMAP 84 (OPC 40084)-inspired address space · illustrative</span>
        </h2>
        <button ref={closeRef} onClick={onClose} style={{ marginLeft: 'auto' }}>
          Close (Esc)
        </button>
      </div>
      <p className="xs muted" style={{ margin: 0 }}>
        Illustrative address space. In a real deployment this client would subscribe via OPC UA (e.g. asyncua in Python). Component and zone names (Machines, Extruder_&lt;Mfr&gt;_&lt;Nr&gt;,
        TemperatureZones/TemperatureZone_00n, MeltPressureZones, MainDrive, Feeders, ControllerOutput) follow OPC 40084-1/-3. Leaf variable names, the PreTreatment and SoftSensor objects, and
        all PLC symbols and S7 addresses are made up for this demo.
      </p>
      <input type="search" name="tagFilter" placeholder="Filter tags…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter tags" style={{ height: 28, maxWidth: 320 }} />
      <div className="scroll">
        <table className="grid xs">
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col">NodeId (browse path on hover)</th>
              <th scope="col">Value</th>
              <th scope="col">Quality</th>
              <th scope="col">Source timestamp</th>
              <th scope="col">Type</th>
              <th scope="col">Access</th>
              <th scope="col">Sampling</th>
              <th scope="col">TwinCAT symbol</th>
              <th scope="col">S7 address</th>
              <th scope="col">Naming</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.key}>
                <td>{t.description}</td>
                <td className="num" title={t.browsePath}>
                  {t.nodeId}
                </td>
                <td className="num">
                  {t.dataType === 'Boolean' ? (snap.values[t.key] ? 'true' : 'false') : fmt(snap.values[t.key], t.decimals)}
                  <span className="unit">{t.unit}</span>
                </td>
                <td>Good</td>
                <td className="num">{ts}</td>
                <td>{t.dataType}</td>
                <td>{t.access}</td>
                <td className="num">{t.samplingMs} ms</td>
                <td className="num">{t.plc}</td>
                <td className="num">{t.siemens}</td>
                <td>{t.basis}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary className="small">Read-only asyncua subscription snippet (Python)</summary>
        <pre>{SNIPPET}</pre>
      </details>
    </aside>
  );
}
