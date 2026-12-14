import type { Priority } from '../../domain/types';

/** ISA-18.2-style priority shapes: shape + number, so colour is never the only cue. */
const SHAPE: Record<Priority, { fill: string; shape: string; ink: string; name: string }> = {
  1: { fill: 'var(--p1)', shape: 'M1,1 H15 V15 H1 Z', ink: '#fff', name: 'Priority 1' },
  2: { fill: 'var(--p2)', shape: 'M8,0.5 L15.5,15 H0.5 Z', ink: '#000', name: 'Priority 2' },
  3: { fill: 'var(--p3)', shape: 'M0.5,1 H15.5 L8,15.5 Z', ink: '#000', name: 'Priority 3' },
  4: { fill: 'var(--p4)', shape: 'M8,0.5 L15.5,8 L8,15.5 L0.5,8 Z', ink: '#fff', name: 'Priority 4' },
};
const TEXT_Y: Record<Priority, number> = { 1: 12, 2: 13.5, 3: 9.5, 4: 11.5 };

export function AlarmIcon({ p, size = 16, unacked, x, y }: { p: Priority; size?: number; unacked?: boolean; x?: number; y?: number }) {
  const s = SHAPE[p];
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 16 16" role="img" aria-label={s.name} className={unacked ? 'unacked' : undefined} style={{ flex: 'none', verticalAlign: 'middle' }}>
      <path d={s.shape} fill={s.fill} stroke="#1e1e1e" strokeWidth={0.75} />
      <text x={8} y={TEXT_Y[p]} textAnchor="middle" fontSize={9} fontWeight={700} fill={s.ink} fontFamily="var(--font)">
        {p}
      </text>
    </svg>
  );
}
