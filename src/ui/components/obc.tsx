import { useEffect, useRef, type ReactNode } from 'react';
import '@oicl/openbridge-webcomponents/dist/components/button/button.js';
import '@oicl/openbridge-webcomponents/dist/components/toggle-switch/toggle-switch.js';

/** Thin React wrappers for the two OpenBridge (Apache-2.0, v1.0.1) components we use. */
type El = React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'obc-button': El & { variant?: string; disabled?: boolean };
      'obc-toggle-switch': El & { label?: string };
    }
  }
}

export function ObcButton(p: { children: ReactNode; onClick: () => void; variant?: 'normal' | 'raised' | 'flat'; disabled?: boolean; title?: string; pressed?: boolean }) {
  return (
    <obc-button
      variant={p.variant ?? 'normal'}
      disabled={p.disabled || undefined}
      title={p.title}
      aria-pressed={p.pressed}
      onClick={() => !p.disabled && p.onClick()}
    >
      {p.children}
    </obc-button>
  );
}

export function ObcToggle(p: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const ref = useRef<HTMLElement & { checked: boolean }>(null);
  const cb = useRef(p.onChange);
  cb.current = p.onChange;
  useEffect(() => {
    if (ref.current) ref.current.checked = p.checked;
  }, [p.checked]);
  useEffect(() => {
    const el = ref.current;
    const h = (ev: Event) => cb.current((ev as CustomEvent<{ checked: boolean }>).detail.checked);
    el?.addEventListener('input', h);
    return () => el?.removeEventListener('input', h);
  }, []);
  return <obc-toggle-switch ref={ref} label={p.label} />;
}
