import { useEffect, useMemo } from 'react';
import { useApp } from './store';
import { WORLDS } from './worlds';

export default function Hub() {
  const setWorld = useApp((s) => s.setWorld);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '5') {
        const w = WORLDS[parseInt(e.key, 10) - 1];
        if (w) setWorld(w.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setWorld]);

  const stars = useMemo(() => {
    return Array.from({ length: 80 }, () => ({
      x: Math.random() * 100,
      y: Math.random() * 100,
      r: Math.random() * 1.2 + 0.2,
      a: 0.2 + Math.random() * 0.6,
    }));
  }, []);

  return (
    <div className="hub">
      <svg className="hub__stars" preserveAspectRatio="xMidYMid slice" viewBox="0 0 100 100">
        {stars.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r * 0.18} fill="#f4ecd8" opacity={s.a} />
        ))}
      </svg>

      <header className="hub__head">
        <div className="hub__brand">
          ATLAS
          <small>FIVE WORLDS, FIVE FORCES</small>
        </div>
        <div className="hub__instr">CHOOSE A WORLD · PRESS <kbd>1</kbd>–<kbd>5</kbd></div>
      </header>

      <ul className="worlds">
        {WORLDS.map((w, i) => (
          <li key={w.id}>
            <button
              type="button"
              className="world-card"
              style={{ '--accent': w.accent } as React.CSSProperties}
              onClick={() => setWorld(w.id)}
            >
              <span className="world-card__num">{(i + 1).toString().padStart(2, '0')}</span>
              <svg
                className="world-card__icon"
                viewBox="0 0 80 80"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: w.preview }}
              />
              <span className="world-card__name">{w.name}</span>
              <span className="world-card__tagline">{w.tagline}</span>
              <span className="world-card__blurb">{w.blurb}</span>
              <span className="world-card__enter">ENTER →</span>
            </button>
          </li>
        ))}
      </ul>

      <footer className="hub__foot">
        <span>An interactive thesis on scale, force, and form.</span>
        <span>Built with Three.js + R3F + custom GLSL.</span>
      </footer>
    </div>
  );
}
