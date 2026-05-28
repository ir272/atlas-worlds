import type { ComponentType } from 'react';
import type { ParamDef, WorldId } from './store';
import CosmogramWorld from './cosmogram/CosmogramWorld';
import JungleWorld from './worlds/JungleWorld';
import OceanWorld from './worlds/OceanWorld';
import BlackholeWorld from './worlds/BlackholeWorld';
import TornadoWorld from './worlds/TornadoWorld';

export interface WorldDef {
  id: Exclude<WorldId, 'hub'>;
  name: string;
  tagline: string;
  blurb: string;
  accent: string;
  component: ComponentType;
  params: ParamDef[];
  preview: string; // SVG markup for the hub card icon
}

const num = (v: number, suffix = '') => `${v.toFixed(2)}${suffix}`;

export const WORLDS: WorldDef[] = [
  {
    id: 'cosmogram',
    name: 'Cosmogram',
    tagline: 'Five scales of the real',
    blurb: 'Galaxy → solar system → Earth → cell → DNA. Scroll to traverse thirty orders of magnitude.',
    accent: '#ffd28a',
    component: CosmogramWorld,
    params: [],
    preview: `<g stroke="#ffd28a" stroke-width="1.2" fill="none" opacity="0.85">
      <ellipse cx="40" cy="40" rx="32" ry="9"/>
      <ellipse cx="40" cy="40" rx="22" ry="6" transform="rotate(35 40 40)"/>
      <circle cx="40" cy="40" r="4" fill="#ffd28a"/>
    </g>`,
  },
  {
    id: 'jungle',
    name: 'Canopy',
    tagline: 'A living jungle, after sundown',
    blurb: 'Walk a procedural canopy of bioluminescent trees. Flocks of birds drift on hand-rolled boids physics; tune the wind and the night.',
    accent: '#7fe6a4',
    component: JungleWorld,
    params: [
      { key: 'birdCount', label: 'flock size', min: 0, max: 200, step: 1, default: 80, format: (v) => `${Math.round(v)} birds` },
      { key: 'windSpeed', label: 'wind', min: 0, max: 2, step: 0.01, default: 0.45, format: (v) => num(v) },
      { key: 'dayTime', label: 'hour', min: 0, max: 1, step: 0.001, default: 0.55, format: (v) => `${Math.round(v * 24).toString().padStart(2, '0')}:00` },
    ],
    preview: `<g stroke="#7fe6a4" stroke-width="1.2" fill="none">
      <path d="M14 60 Q22 32 30 60 Q38 28 46 60 Q54 36 62 60 Q66 44 70 60" />
      <path d="M14 60 L14 70 M30 60 L30 70 M46 60 L46 70 M62 60 L62 70" />
      <circle cx="56" cy="22" r="1.5" fill="#7fe6a4"/>
      <circle cx="62" cy="18" r="1" fill="#7fe6a4"/>
      <circle cx="50" cy="14" r="1" fill="#7fe6a4"/>
    </g>`,
  },
  {
    id: 'ocean',
    name: 'Pelagic',
    tagline: 'Open ocean under a moving sky',
    blurb: 'A Gerstner-wave sea with a whale crossing the foreground. Push the wind up and watch the geometry respond in real time.',
    accent: '#7ec1ff',
    component: OceanWorld,
    params: [
      { key: 'waveAmplitude', label: 'swell', min: 0.05, max: 1.6, step: 0.01, default: 0.55, format: (v) => num(v, ' m') },
      { key: 'windSpeed', label: 'wind', min: 0, max: 2, step: 0.01, default: 0.7, format: (v) => num(v) },
      { key: 'dayTime', label: 'hour', min: 0, max: 1, step: 0.001, default: 0.4, format: (v) => `${Math.round(v * 24).toString().padStart(2, '0')}:00` },
    ],
    preview: `<g stroke="#7ec1ff" stroke-width="1.2" fill="none">
      <path d="M8 45 Q20 38 32 45 T56 45 T72 45"/>
      <path d="M8 52 Q20 45 32 52 T56 52 T72 52" opacity="0.65"/>
      <path d="M8 59 Q20 52 32 59 T56 59 T72 59" opacity="0.45"/>
      <circle cx="56" cy="22" r="6" fill="#7ec1ff" opacity="0.6"/>
    </g>`,
  },
  {
    id: 'blackhole',
    name: 'Singularity',
    tagline: 'A spinning supermassive black hole',
    blurb: 'An accretion disk with shader-warped emission. Particles orbit on Keplerian paths and spiral inward. Crank the mass — watch the disk tighten.',
    accent: '#ff8f5a',
    component: BlackholeWorld,
    params: [
      { key: 'mass', label: 'mass', min: 0.3, max: 2.5, step: 0.01, default: 1.0, format: (v) => `${num(v)} M☉` },
      { key: 'accretionRate', label: 'accretion', min: 0, max: 1.5, step: 0.01, default: 0.6, format: (v) => num(v) },
      { key: 'particleCount', label: 'particles', min: 0.2, max: 1.5, step: 0.01, default: 1.0, format: (v) => `${Math.round(v * 100)}%` },
    ],
    preview: `<g stroke="#ff8f5a" stroke-width="1.2" fill="none">
      <ellipse cx="40" cy="40" rx="30" ry="8"/>
      <ellipse cx="40" cy="40" rx="20" ry="5" opacity="0.7"/>
      <circle cx="40" cy="40" r="8" fill="#000"/>
      <circle cx="40" cy="40" r="9" stroke="#ff8f5a" opacity="0.8"/>
    </g>`,
  },
  {
    id: 'tornado',
    name: 'Cyclone',
    tagline: 'A funnel on the plains, just after the sirens',
    blurb: 'A vortex of 4 000 particles with debris on hand-rolled physics: tangential rotation, inward pull, vertical lift. Lightning when you slow it down.',
    accent: '#e0d4ff',
    component: TornadoWorld,
    params: [
      { key: 'rotationSpeed', label: 'rotation', min: 0.2, max: 2.5, step: 0.01, default: 1.0, format: (v) => num(v, '×') },
      { key: 'debrisCount', label: 'debris', min: 0, max: 1.2, step: 0.01, default: 0.6, format: (v) => `${Math.round(v * 100)}%` },
      { key: 'baseRadius', label: 'base radius', min: 0.4, max: 2.5, step: 0.01, default: 1.0, format: (v) => num(v, ' m') },
    ],
    preview: `<g stroke="#e0d4ff" stroke-width="1.2" fill="none">
      <path d="M20 14 Q40 16 60 14 Q56 30 44 36 Q40 50 36 60 Q34 66 32 70"/>
      <path d="M22 18 Q40 22 58 18"/>
      <path d="M28 30 Q40 34 52 30"/>
      <path d="M32 44 Q40 46 48 44"/>
    </g>`,
  },
];

export const worldById = (id: WorldId): WorldDef | undefined =>
  id === 'hub' ? undefined : WORLDS.find((w) => w.id === id);
