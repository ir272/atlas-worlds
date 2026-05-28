import { create } from 'zustand';

export type WorldId = 'hub' | 'cosmogram' | 'jungle' | 'ocean' | 'blackhole' | 'tornado';

export interface InspectInfo {
  world: WorldId;
  title: string;
  subtitle?: string;
  body: string;
  facts?: { label: string; value: string }[];
}

export interface ParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  format?: (v: number) => string;
}

interface AppState {
  activeWorld: WorldId;
  inspect: InspectInfo | null;
  params: Record<string, Record<string, number>>;
  setWorld: (w: WorldId) => void;
  setInspect: (i: InspectInfo | null) => void;
  setParam: (world: WorldId, key: string, value: number) => void;
}

const DEFAULTS: Record<string, Record<string, number>> = {
  cosmogram: {},
  jungle: { birdCount: 80, windSpeed: 0.45, dayTime: 0.55 },
  ocean: { waveAmplitude: 0.55, windSpeed: 0.7, dayTime: 0.4 },
  blackhole: { mass: 1.0, accretionRate: 0.6, particleCount: 1.0 },
  tornado: { rotationSpeed: 1.0, debrisCount: 0.6, baseRadius: 1.0 },
};

export const useApp = create<AppState>((set) => ({
  activeWorld: 'hub',
  inspect: null,
  params: structuredClone(DEFAULTS),
  setWorld: (w) => set({ activeWorld: w, inspect: null }),
  setInspect: (i) => set({ inspect: i }),
  setParam: (world, key, value) =>
    set((s) => ({
      params: { ...s.params, [world]: { ...(s.params[world] ?? {}), [key]: value } },
    })),
}));

export function paramOf(world: WorldId, key: string, fallback: number): number {
  return useApp.getState().params[world]?.[key] ?? fallback;
}
