import { create } from 'zustand';
import { SCALES, scaleFromProgress } from './scales';

interface CosmogramState {
  progress: number;
  hasInteracted: boolean;
  setProgress: (p: number | ((prev: number) => number)) => void;
  noteInteraction: () => void;
}

export const useCosmogram = create<CosmogramState>((set) => ({
  progress: 0,
  hasInteracted: false,
  setProgress: (p) =>
    set((state) => {
      const next = typeof p === 'function' ? (p as (prev: number) => number)(state.progress) : p;
      const clamped = Math.max(0, Math.min(1, next));
      return {
        progress: clamped,
        hasInteracted: state.hasInteracted || clamped > 0.0001,
      };
    }),
  noteInteraction: () => set({ hasInteracted: true }),
}));

export const useCurrentScale = () => {
  const p = useCosmogram((s) => s.progress);
  const { index, localT } = scaleFromProgress(p);
  return { scale: SCALES[index], index, localT };
};
