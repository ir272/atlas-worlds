import { useEffect, useRef } from 'react';
import { useApp, type WorldId } from '../store';

/** Subscribe to a parameter and keep a ref synced — usable inside useFrame without re-renders. */
export function useParamRef(world: WorldId, key: string, fallback: number) {
  const ref = useRef(fallback);
  useEffect(() => {
    const unsub = useApp.subscribe((s) => {
      const v = s.params[world]?.[key];
      if (typeof v === 'number') ref.current = v;
    });
    const initial = useApp.getState().params[world]?.[key];
    if (typeof initial === 'number') ref.current = initial;
    return unsub;
  }, [world, key]);
  return ref;
}
