import { useEffect, useState } from 'react';
import { SCALES } from './scales';
import { useCosmogram, useCurrentScale } from './scrollStore';

export default function ScaleHUD() {
  const { scale, index } = useCurrentScale();
  const progress = useCosmogram((s) => s.progress);
  const hasInteracted = useCosmogram((s) => s.hasInteracted);
  const [introHidden, setIntroHidden] = useState(false);

  useEffect(() => {
    if (hasInteracted) {
      const t = setTimeout(() => setIntroHidden(true), 600);
      return () => clearTimeout(t);
    }
  }, [hasInteracted]);

  const railHeight = 280;
  const cursorTop = progress * railHeight;

  return (
    <>
      <div className={`intro ${introHidden ? 'hidden' : ''}`}>
        <div>
          <h1>COSMOGRAM</h1>
          <p>SCROLL TO BEGIN</p>
        </div>
      </div>

      <div className="hud">
        <div className="hud__brand">
          COSMOGRAM<small>FIVE SCALES OF THE REAL</small>
        </div>

        <div className="hud__scale">
          <span className="meters">{scale.meters}</span>
          {scale.exponent}
          <span className="scene-name">{scale.name}</span>
        </div>

        <div className="hud__caption">
          <span className="label">{scale.caption_label}</span>
          {scale.caption}
        </div>

        <div className="hud__hint">
          <kbd>↑</kbd>
          <kbd>↓</kbd> or <kbd>scroll</kbd>
          <br />
          <kbd>1</kbd>-<kbd>5</kbd> to jump
        </div>

        <div className="rail">
          {SCALES.map((s, i) => {
            const tickTop = (i / (SCALES.length - 1)) * railHeight;
            return (
              <div
                key={s.id}
                className={`rail__tick ${i === index ? 'active' : ''}`}
                style={{ top: `${tickTop}px` }}
              >
                <span className="tick-label">{s.name}</span>
              </div>
            );
          })}
          <div className="rail__cursor" style={{ top: `${cursorTop}px` }} />
        </div>
      </div>
    </>
  );
}
