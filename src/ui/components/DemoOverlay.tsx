import { DEMO, DEMO_LENGTH } from '../../demo/script';
import type { Snapshot } from '../../runtime/useSimulation';
import { ObcButton } from './obc';

export function DemoOverlay(p: { demo: NonNullable<Snapshot['demo']>; running: boolean; onPause: () => void; onSkip: () => void; onExit: () => void }) {
  const { demo } = p;
  const pct = Math.min(100, (demo.t / DEMO_LENGTH) * 100);
  return (
    <aside className="demo" aria-label="Guided demo">
      <div className="demo-progress" role="progressbar" aria-valuemin={0} aria-valuemax={DEMO_LENGTH} aria-valuenow={Math.round(Math.min(demo.t, DEMO_LENGTH))} aria-label="Demo progress">
        <div style={{ width: `${pct}%` }} />
        {DEMO.map((s) => (
          <span key={s.at} className="demo-tick" style={{ left: `${(s.at / DEMO_LENGTH) * 100}%` }} />
        ))}
      </div>
      <div className="demo-body">
        <div className="demo-text">
          <div className="small">
            <span className="num muted">{Math.min(DEMO_LENGTH, Math.floor(demo.t))} s</span> <strong aria-live="polite">{demo.step.title}</strong>
          </div>
          <p className="demo-caption">{demo.caption}</p>
        </div>
        <div className="demo-ctrl">
          <ObcButton onClick={p.onPause}>{p.running ? 'Pause' : 'Resume'}</ObcButton>
          <ObcButton onClick={p.onSkip} disabled={demo.last}>
            Skip ›
          </ObcButton>
          <ObcButton onClick={p.onExit}>Exit demo</ObcButton>
        </div>
      </div>
    </aside>
  );
}
