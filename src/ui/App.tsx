import { lazy, Suspense, useEffect, useState } from 'react';
import '@oicl/openbridge-webcomponents/dist/openbridge.css';
import './tokens.css';
import './app.css';
import { useSimulation } from '../runtime/useSimulation';
import { HeaderBar, PAGES, type Page } from './components/HeaderBar';
import { AlarmBanner } from './components/AlarmBanner';
import { DemoOverlay } from './components/DemoOverlay';
import { Overview } from './pages/Overview';

const Architecture = lazy(() => import('./pages/Architecture'));
const Methods = lazy(() => import('./pages/Methods'));
const About = lazy(() => import('./pages/About'));
const TagInspectorDrawer = lazy(() => import('./components/TagInspectorDrawer'));

const pageFromHash = (): Page => {
  const h = window.location.hash.replace('#/', '');
  return PAGES.some((p) => p.id === h) ? (h as Page) : 'overview';
};

function useReducedMotion(): boolean {
  const q = '(prefers-reduced-motion: reduce)';
  const [r, setR] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const h = () => setR(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  return r;
}

export function App() {
  const { snap, act } = useSimulation();
  const [page, setPage] = useState<Page>(pageFromHash);
  const [tagsOpen, setTagsOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const h = () => setPage(pageFromHash());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  const nav = (p: Page) => {
    window.location.hash = `#/${p}`;
    setPage(p);
  };

  return (
    <div className="app">
      <div className="narrow-notice" role="note">
        PolyTwin is an operator-style HMI laid out for screens 1280 px and wider. Please use a desktop browser.
      </div>
      <HeaderBar
        page={page}
        onNav={nav}
        mode={snap.mode}
        onMode={act.setMode}
        running={snap.running}
        onRunning={act.setRunning}
        demoActive={!!snap.demo}
        onDemo={() => {
          nav('overview');
          act.playDemo();
        }}
        onTags={() => setTagsOpen(true)}
        onExport={act.exportCsv}
      />
      <AlarmBanner alarms={snap.alarms} onAckAll={act.ackAll} />
      <Suspense fallback={<main className="page">Loading…</main>}>
        {page === 'overview' && <Overview snap={snap} act={act} reducedMotion={reducedMotion} />}
        {page === 'architecture' && <Architecture snap={snap} />}
        {page === 'methods' && <Methods />}
        {page === 'about' && <About />}
      </Suspense>
      <Suspense fallback={null}>{tagsOpen && <TagInspectorDrawer snap={snap} onClose={() => setTagsOpen(false)} />}</Suspense>
      {snap.demo && <DemoOverlay demo={snap.demo} running={snap.running} onPause={() => act.setRunning(!snap.running)} onSkip={act.skipDemo} onExit={act.exitDemo} />}
    </div>
  );
}
