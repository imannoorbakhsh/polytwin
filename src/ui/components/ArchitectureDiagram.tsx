import type { Mode } from '../../domain/types';
import type { Counters } from '../../runtime/engine';

interface Box {
  id: string;
  x: number;
  y: number;
  title: string;
  sub: string;
}

const W = 150;
const H = 64;
const BOXES: Box[] = [
  { id: 'plc', x: 20, y: 150, title: 'PLC', sub: 'TwinCAT / S7 · 10 Hz scan' },
  { id: 'opc', x: 280, y: 150, title: 'OPC UA server', sub: 'EUROMAP 84-inspired' },
  { id: 'hist', x: 540, y: 150, title: 'Historian', sub: 'time-series DB' },
  { id: 'ml', x: 800, y: 150, title: 'Soft sensor / ML', sub: 'PLS · 1 Hz' },
  { id: 'sup', x: 800, y: 320, title: 'Supervisory control', sub: 'PI on MFI · 2 s' },
  { id: 'lims', x: 540, y: 20, title: 'Lab LIMS', sub: 'MFI sample · 60 s' },
  { id: 'train', x: 800, y: 20, title: 'Model retraining', sub: 'offline · Python' },
];
const B = Object.fromEntries(BOXES.map((b) => [b.id, b])) as Record<string, Box>;

function Arrow({ d, label, count, x, y }: { d: string; label: string; count?: number | string; x: number; y: number }) {
  return (
    <g>
      <path d={d} fill="none" stroke="var(--process-line)" strokeWidth={2} markerEnd="url(#a-arrow)" />
      <text x={x} y={y} textAnchor="middle" className="svg-label">
        {label}
      </text>
      {count !== undefined && (
        <text x={x} y={y + 16} textAnchor="middle" className="svg-value small">
          {typeof count === 'number' ? count.toLocaleString('en-US') : count}
        </text>
      )}
    </g>
  );
}

export function ArchitectureDiagram({ counters: c, mode, frozen }: { counters: Counters; mode: Mode; frozen: boolean }) {
  const right = (b: Box) => b.x + W;
  const cy = (b: Box) => b.y + H / 2;
  const writeState = mode === 'A' ? 'mode A: no write-back' : frozen ? 'FROZEN' : 'active';
  return (
    <svg viewBox="0 0 980 420" style={{ width: '100%', maxWidth: 1200, background: 'var(--panel)', border: 'var(--border)' }} role="img" aria-label="Data architecture: PLC to OPC UA server to historian to soft sensor to supervisory write-back to PLC, plus lab LIMS feeding model retraining, with live simulated message counters">
      <defs>
        <marker id="a-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill="var(--process-line)" />
        </marker>
      </defs>
      <Arrow d={`M${right(B.plc!)},${cy(B.plc!)} H${B.opc!.x - 2}`} label="PLC scans" count={c.plcScans} x={(right(B.plc!) + B.opc!.x) / 2} y={cy(B.plc!) - 26} />
      <Arrow d={`M${right(B.opc!)},${cy(B.opc!)} H${B.hist!.x - 2}`} label="OPC UA notif." count={c.opcuaNotifications} x={(right(B.opc!) + B.hist!.x) / 2} y={cy(B.opc!) - 26} />
      <Arrow d={`M${right(B.hist!)},${cy(B.hist!)} H${B.ml!.x - 2}`} label="historian writes" count={c.historianWrites} x={(right(B.hist!) + B.ml!.x) / 2} y={cy(B.hist!) - 26} />
      <Arrow d={`M${B.ml!.x + W / 2},${B.ml!.y + H} V${B.sup!.y - 2}`} label="predictions" count={c.softSensorEvals} x={B.ml!.x + W / 2 + 60} y={(B.ml!.y + H + B.sup!.y) / 2} />
      <Arrow d={`M${B.sup!.x},${cy(B.sup!)} H${B.plc!.x + W / 2} V${B.plc!.y + H + 2}`} label={`setpoint write-back (${writeState})`} count={c.setpointWrites} x={480} y={cy(B.sup!) - 22} />
      <Arrow d={`M${right(B.lims!)},${cy(B.lims!)} H${B.train!.x - 2}`} label="lab results" count={c.labSamples} x={(right(B.lims!) + B.train!.x) / 2} y={cy(B.lims!) - 26} />
      <Arrow d={`M${B.train!.x + W / 2},${B.train!.y + H} V${B.ml!.y - 2}`} label="model.json" count="offline" x={B.train!.x + W / 2 + 50} y={(B.train!.y + H + B.ml!.y) / 2} />
      <Arrow d={`M${B.lims!.x + W / 2},${B.lims!.y + H} V${B.ml!.y - 8} H${B.ml!.x - 2}`} label="bias update" x={B.lims!.x + W / 2 + 44} y={B.lims!.y + H + 26} />
      {BOXES.map((b) => (
        <g key={b.id}>
          <rect x={b.x} y={b.y} width={W} height={H} fill="var(--equipment-fill)" stroke="var(--equipment)" strokeWidth={1.5} rx={2} />
          <text x={b.x + W / 2} y={b.y + 27} textAnchor="middle" style={{ fontSize: 14, fontWeight: 600 }}>
            {b.title}
          </text>
          <text x={b.x + W / 2} y={b.y + 46} textAnchor="middle" className="svg-label">
            {b.sub}
          </text>
        </g>
      ))}
      <text x={20} y={410} className="svg-label">
        Illustrative. Counters come from the running browser simulation (since page load). No real PLC, OPC UA server, historian or LIMS is connected.
      </text>
    </svg>
  );
}
