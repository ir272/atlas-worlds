import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useApp } from './store';
import { worldById } from './worlds';
import InspectCard from './lib/InspectCard';
import ParamPanel from './lib/ParamPanel';

export default function WorldFrame({ children }: { children: ReactNode }) {
  const activeWorld = useApp((s) => s.activeWorld);
  const inspect = useApp((s) => s.inspect);
  const setWorld = useApp((s) => s.setWorld);
  const setInspect = useApp((s) => s.setInspect);
  const def = worldById(activeWorld);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (useApp.getState().inspect) {
          setInspect(null);
        } else {
          setWorld('hub');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setWorld, setInspect]);

  if (!def) return null;

  return (
    <>
      {children}

      <div className="frame">
        <button
          type="button"
          className="frame__back"
          onClick={() => setWorld('hub')}
          aria-label="Back to hub"
        >
          <span aria-hidden="true">←</span> ATLAS
        </button>
        <div className="frame__title" style={{ '--accent': def.accent } as React.CSSProperties}>
          <span className="frame__title-num">{String(1 + WORLDS_INDEX[def.id]).padStart(2, '0')}</span>
          <span className="frame__title-name">{def.name}</span>
          <span className="frame__title-tag">{def.tagline}</span>
        </div>
        <div className="frame__hint">
          <kbd>Esc</kbd> back
        </div>
      </div>

      {def.params.length > 0 && <ParamPanel world={def} />}
      {inspect && inspect.world === activeWorld && <InspectCard info={inspect} onClose={() => setInspect(null)} />}
    </>
  );
}

import { WORLDS } from './worlds';
const WORLDS_INDEX = Object.fromEntries(WORLDS.map((w, i) => [w.id, i])) as Record<string, number>;
