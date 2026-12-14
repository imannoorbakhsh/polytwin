import type { Mode } from '../../domain/types';
import { ObcButton, ObcToggle } from './obc';

export type Page = 'overview' | 'architecture' | 'methods' | 'about';
export const PAGES: { id: Page; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'methods', label: 'Methods' },
  { id: 'about', label: 'About' },
];

export function HeaderBar(p: {
  page: Page;
  onNav: (p: Page) => void;
  mode: Mode;
  onMode: (m: Mode) => void;
  running: boolean;
  onRunning: (r: boolean) => void;
  demoActive: boolean;
  onDemo: () => void;
  onTags: () => void;
  onExport: () => void;
}) {
  return (
    <header className="header">
      <h1 className="header-title">
        PolyTwin <span className="header-sub">– simulated recycling + extrusion pilot line</span> <span className="badge">SIMULATED</span>
      </h1>
      <nav aria-label="Pages" className="header-nav">
        {PAGES.map((x) => (
          <button key={x.id} aria-current={p.page === x.id ? 'page' : undefined} onClick={() => p.onNav(x.id)}>
            {x.label}
          </button>
        ))}
      </nav>
      <div className="header-actions">
        <ObcToggle label="Mode B" checked={p.mode === 'B'} onChange={(v) => p.onMode(v ? 'B' : 'A')} />
        <ObcButton onClick={() => p.onRunning(!p.running)} title="Pause or resume the simulation">
          {p.running ? 'Pause' : 'Run'}
        </ObcButton>
        <ObcButton variant="raised" onClick={p.onDemo} disabled={p.demoActive} title="Guided 90-second demo">
          Play 90-second demo
        </ObcButton>
        <ObcButton onClick={p.onTags} title="Open the OPC UA tag inspector">
          Tags
        </ObcButton>
        <ObcButton onClick={p.onExport} title="Download the last 5 min as CSV">
          CSV
        </ObcButton>
      </div>
    </header>
  );
}
