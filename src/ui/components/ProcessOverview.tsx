import type { Priority, Values } from '../../domain/types';
import type { TagKey } from '../../domain/tags';
import { TAG_BY_KEY } from '../../domain/tags';
import { fmt } from '../../domain/units';
import type { Snapshot } from '../../runtime/useSimulation';
import { DELAY, TOTAL_DELAY } from '../../sim/transport';
import { AlarmIcon } from './AlarmIcon';

/** Material path for the slug overlay: [x, y, transport age in s]. Sorter outlet → conveyor → hopper → barrel → screen. */
const PATH: [number, number, number][] = [
  [412, 92, 0],
  [600, 92, DELAY.sorterToFeeder * 0.8],
  [600, 140, DELAY.sorterToFeeder],
  [604, 227, DELAY.sorterToFeeder + 1],
  [902, 227, TOTAL_DELAY],
];

function at(age: number): [number, number] {
  for (let i = 1; i < PATH.length; i++) {
    const [x0, y0, a0] = PATH[i - 1]!;
    const [x1, y1, a1] = PATH[i]!;
    if (age <= a1) {
      const k = (age - a0) / (a1 - a0 || 1);
      return [x0 + k * (x1 - x0), y0 + k * (y1 - y0)];
    }
  }
  const last = PATH[PATH.length - 1]!;
  return [last[0], last[1]];
}

function Callout(p: { x: number; y: number; k: TagKey; v: Values; label?: string; alarm?: Priority; unacked?: boolean; anchor?: 'start' | 'end' }) {
  const tag = TAG_BY_KEY[p.k];
  const anchor = p.anchor ?? 'start';
  return (
    <g>
      <text x={p.x} y={p.y} className="svg-label" textAnchor={anchor}>
        {p.label ?? tag.description}
      </text>
      <text x={p.x} y={p.y + 15} className="svg-value" textAnchor={anchor}>
        {fmt(p.v[p.k], tag.decimals)}
        <tspan className="svg-unit"> {tag.unit}</tspan>
      </text>
      {p.alarm && <AlarmIcon p={p.alarm} x={anchor === 'start' ? p.x - 19 : p.x + 3} y={p.y + 3} size={15} unacked={p.unacked} />}
    </g>
  );
}

export function ProcessOverview({ snap, reducedMotion }: { snap: Snapshot; reducedMotion: boolean }) {
  const v = snap.values;
  // highest-priority visible alarm per tag → shown next to its value (shape + number)
  const alarmOf = (k: TagKey) => snap.alarms.find((a) => a.def.key === k);
  // plain helper (not a component) so callouts keep their identity and the unacked blink isn't restarted every render
  const C = (p: Omit<Parameters<typeof Callout>[0], 'v' | 'alarm' | 'unacked'>) => {
    const a = alarmOf(p.k);
    return <Callout {...p} v={v} alarm={a?.def.priority} unacked={a ? a.rec.state !== 'active-acked' : undefined} />;
  };

  const severe = snap.slug.map((s) => s > 0.15);
  const anySlug = severe.some(Boolean);
  // label sits at the middle of the contaminated stretch so it never collides with end-of-line labels
  const mid = Math.round((severe.indexOf(true) + severe.lastIndexOf(true)) / 2);
  const inConveyor = severe.slice(0, DELAY.sorterToFeeder + 1).some(Boolean);
  const inBarrel = severe.slice(DELAY.sorterToFeeder).some(Boolean);

  return (
    <section className="panel process" aria-label="Process overview">
      <h2 className="panel-title">
        Process overview <span className="muted">silo → washer → dryer → NIR sorter → feeder → twin-screw extruder → screen → die → pelletiser</span>
        {anySlug && (
          <span className="right xs" style={{ color: 'var(--slug)' }}>
            ■ contaminated material {reducedMotion ? '(highlighted)' : 'tracked'}
          </span>
        )}
      </h2>
      <svg viewBox="0 0 1080 290" role="img" aria-label="Process diagram of the simulated pilot line with live values" className="process-svg">
        <defs>
          <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="var(--process-line)" />
          </marker>
        </defs>

        {/* process lines */}
        <g className="pline">
          <path d="M48,92 H110" markerEnd="url(#arrow)" />
          <path d="M190,92 H230" markerEnd="url(#arrow)" />
          <path d="M280,92 H320" markerEnd="url(#arrow)" />
          <path d="M410,92 H600 V138" markerEnd="url(#arrow)" />
          <path d="M365,117 V146" markerEnd="url(#arrow)" />
          <path d="M600,196 V208" markerEnd="url(#arrow)" />
          <path d="M580,227 H600" />
          <path d="M940,227 H988" markerEnd="url(#arrow)" />
        </g>

        {/* equipment (ISA-101: dark grey outlines, light fill, no colour in normal state) */}
        <g className="equip">
          <rect x={20} y={20} width={56} height={52} />
          <polygon points="20,72 76,72 52,92 44,92" />
          <rect x={110} y={67} width={80} height={50} />
          <rect x={230} y={52} width={50} height={80} />
          <rect x={320} y={67} width={90} height={50} />
          <rect x={350} y={148} width={30} height={16} />
          <polygon points="572,140 628,140 612,176 588,176" />
          <rect x={586} y={176} width={28} height={20} />
          <rect x={520} y={212} width={60} height={30} />
          <rect x={600} y={210} width={300} height={34} />
          <rect x={900} y={204} width={14} height={46} />
          <polygon points="914,212 940,220 940,234 914,242" />
          <circle cx={1006} cy={227} r={18} />
          <circle cx={640} cy={160} r={7} />
        </g>
        <g className="equip-lines">
          {[675, 750, 825].map((x) => (
            <line key={x} x1={x} x2={x} y1={210} y2={244} />
          ))}
          <path d="M993,214 L1019,240 M1019,214 L993,240" />
          <circle cx={550} cy={227} r={10} />
          <line x1={633} y1={155} x2={612} y2={150} />
        </g>
        {/* slug overlay on top of equipment, semi-transparent (demo highlight colour only) */}
        {anySlug && !reducedMotion && (
          <g aria-hidden>
            {severe.map((on, age) => {
              if (!on || age === 0 || !severe[age - 1]) return null;
              const [x0, y0] = at(age - 1);
              const [x1, y1] = at(age);
              const s = Math.max(snap.slug[age] ?? 0, 0.3);
              return <line key={age} x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--slug)" strokeWidth={9} strokeOpacity={0.25 + 0.55 * s} strokeLinecap="round" />;
            })}
            {anySlug && (
              <text x={at(mid)[0]} y={at(mid)[1] - 12} textAnchor="middle" className="svg-label" fill="var(--slug)" style={{ fill: 'var(--slug)' }}>
                slug
              </text>
            )}
          </g>
        )}
        {anySlug && reducedMotion && (
          <g aria-hidden fill="none" stroke="var(--slug)" strokeWidth={3}>
            {inConveyor && <rect x={405} y={80} width={210} height={70} />}
            {inBarrel && <rect x={592} y={200} width={318} height={54} />}
          </g>
        )}

        <g className="svg-name">
          <text x={48} y={50} textAnchor="middle">Silo</text>
          <text x={150} y={96} textAnchor="middle">Washer</text>
          <text x={255} y={96} textAnchor="middle">Dryer</text>
          <text x={365} y={89} textAnchor="middle">NIR flake</text>
          <text x={365} y={102} textAnchor="middle">sorter</text>
          <text x={365} y={177} textAnchor="middle" className="svg-label">reject</text>
          <text x={550} y={231} textAnchor="middle">M</text>
          <text x={560} y={136} textAnchor="end" className="svg-label">gravimetric feeder</text>
          <text x={651} y={164} className="svg-label">inline NIR</text>
          <text x={750} y={205} textAnchor="middle" className="svg-label">twin-screw extruder</text>
          <text x={907} y={198} textAnchor="middle" className="svg-label">screen</text>
          <text x={927} y={260} textAnchor="middle" className="svg-label">die</text>
          <text x={1006} y={260} textAnchor="middle" className="svg-label">pelletiser</text>
        </g>

        {/* live value callouts */}
        {C({ x: 190, y: 142, k: "moisture", label: "Moisture after dryer" })}
        {C({ x: 390, y: 150, k: "rejectRate", label: "Sorter reject rate" })}
        {C({ x: 430, y: 20, k: "purity", label: "Purity at feeder" })}
        {C({ x: 430, y: 56, k: "nirContaminantIndex", label: "NIR contaminant idx" })}
        {C({ x: 560, y: 20, k: "nirMoistureIndex", label: "NIR moisture idx" })}
        {C({ x: 560, y: 56, k: "pvc", label: "PVC at feeder" })}
        {C({ x: 690, y: 20, k: "pet", label: "PET at feeder" })}
        {C({ x: 510, y: 160, k: "feed", label: "Feed", anchor: "end" })}
        {C({ x: 505, y: 258, k: "screwSpeed", label: "Screw speed", anchor: "end" })}
        {C({ x: 505, y: 210, k: "torque", label: "Torque", anchor: "end" })}
        {[1, 2, 3, 4].map((n) => {
          const pv = v[`zone${n}PV` as TagKey];
          const sp = v[`zone${n}SP` as TagKey];
          const x = 600 + (n - 1) * 75 + 6;
          return (
            <g key={n}>
              <text x={x} y={232} className="svg-label">Z{n}</text>
              <text x={x} y={262} className="svg-label">PV / SP °C</text>
              <text x={x} y={278} className="svg-value small" style={{ fontSize: 11 }}>
                {fmt(pv, 1)}
                <tspan className="svg-unit"> / {fmt(sp, 1)}</tspan>
              </text>
            </g>
          );
        })}
        {C({ x: 850, y: 120, k: "meltPressure", label: "Melt pressure" })}
        {C({ x: 850, y: 156, k: "meltTemp", label: "Melt temperature" })}
        {C({ x: 960, y: 120, k: "mfiPred", label: "MFI (soft sensor)" })}
        {C({ x: 960, y: 156, k: "degradationRisk", label: "PVC degr. risk" })}
      </svg>
    </section>
  );
}
