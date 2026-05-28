import { useEffect, useRef } from 'react';
import { useCosmogram } from './scrollStore';

const STEP = 0.0009;
const KEY_STEP = 0.03;

export default function ScrollDriver() {
  const setProgress = useCosmogram((s) => s.setProgress);
  const noteInteraction = useCosmogram((s) => s.noteInteraction);
  const touchStart = useRef<number | null>(null);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      noteInteraction();
      const delta = e.deltaY * STEP;
      setProgress((p) => p + delta);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        noteInteraction();
        setProgress((p) => p + KEY_STEP);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        noteInteraction();
        setProgress((p) => p - KEY_STEP);
      } else if (e.key === 'Home') {
        setProgress(0);
        noteInteraction();
      } else if (e.key === 'End') {
        setProgress(1);
        noteInteraction();
      } else if (e.key >= '1' && e.key <= '5') {
        const i = parseInt(e.key, 10) - 1;
        setProgress((i + 0.5) / 5);
        noteInteraction();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStart.current = e.touches[0]?.clientY ?? null;
    };

    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY;
      if (y == null || touchStart.current == null) return;
      const delta = (touchStart.current - y) * STEP * 4;
      touchStart.current = y;
      noteInteraction();
      setProgress((p) => p + delta);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [setProgress, noteInteraction]);

  return null;
}
