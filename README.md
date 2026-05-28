# ATLAS

> A hub of five fully-interactive 3D worlds. Each world is hand-tuned, clickable, and live-tweakable. No videos, no pre-baked images — every pixel is rendered on the GPU each frame.

![hub](screenshots/hub.png)

## The worlds

| #   | Name        | What it is                                                       | Physics / shader headline                                      |
| --- | ----------- | ---------------------------------------------------------------- | -------------------------------------------------------------- |
| 01  | Cosmogram   | Five-scale scroll-zoom: galaxy → solar system → Earth → cell → DNA | 25 000 instanced stars, custom galaxy / sun / Earth shaders    |
| 02  | Canopy      | A living jungle at any hour of day or night                      | Hand-rolled **boids physics** on up to 200 birds               |
| 03  | Pelagic     | Open ocean under a moving sky                                    | GPU **Gerstner waves** (5 superposed) + procedural sky shader  |
| 04  | Singularity | A supermassive black hole                                        | Shader accretion disk + 4 000 particles on inverse-square gravity |
| 05  | Cyclone     | A tornado on the plains, just after the sirens                   | 4 500 vortex particles + 80 debris rigid bodies + lightning    |

## Interaction

- **Hub:** click any card or press `1`–`5` to enter a world.
- **In any world:**
  - Click an object to open an inspect card with real information (event horizon, base pair, blue whale, mesocyclone, etc.).
  - The **PARAMETERS** panel in the bottom-right has live sliders that change the simulation in real time. Push tornado rotation to 2× and watch debris fly. Drag the ocean's **hour** to swing the sun across the sky.
  - Press `Esc` to close an inspect card or return to the hub.

## Stack

- **Vite + React 19 + TypeScript**
- **three.js** via **@react-three/fiber** + **@react-three/drei**
- **Zustand** for global app state + scroll-progress state
- **GSAP** for tweens
- Hand-rolled **GLSL** for the galaxy core, sun + corona, Earth surface + atmosphere, cell membrane, Gerstner ocean, accretion disk, sky gradients, and turbulence cloud ceiling
- Hand-rolled physics: boids (jungle), orbital gravity (blackhole), vortex velocity field with debris drag (tornado)

No physics engine, no model files, no API keys. Every asset is generated procedurally on first load.

## Running

```bash
npm install
npm run dev      # http://localhost:5173 (or :5174 if taken)
npm run build    # → dist/, ~1.1 MB unsplit · 315 KB gzipped
```

To capture verification screenshots:

```bash
npx playwright install chromium    # one-time
node verify.mjs
```

## File map

```
src/
├── main.tsx                  entry
├── App.tsx                   routes hub ↔ active world
├── styles.css                hub / frame / params / inspect / cosmogram HUD
├── store.ts                  global zustand — activeWorld, inspect, params
├── worlds.ts                 world registry (id, name, params, component)
├── Hub.tsx                   landing world picker
├── WorldFrame.tsx            Esc-back wrapper + title chip + params + inspect overlay
├── lib/
│   ├── InspectCard.tsx       modal info card
│   ├── ParamPanel.tsx        right-bottom slider stack
│   └── useParam.ts           ref-based parameter subscription (no re-renders in useFrame)
├── cosmogram/                world 01
│   ├── CosmogramWorld.tsx
│   ├── ScrollDriver.tsx
│   ├── ScaleHUD.tsx
│   ├── scrollStore.ts
│   ├── scales.ts
│   ├── shaders/              4 GLSL modules
│   └── scenes/               5 hand-tuned scenes
└── worlds/                   worlds 02-05
    ├── JungleWorld.tsx       canopy + boids + fireflies + day/night
    ├── OceanWorld.tsx        Gerstner waves + sky + whale + sun
    ├── BlackholeWorld.tsx    accretion shader + photon sphere + infalling particles
    └── TornadoWorld.tsx      funnel + debris physics + lightning
```

## Physics notes

**Jungle boids** — each frame, every active bird sums three forces against its neighbours within 4.5 m:
- separation (repel from neighbours within 1.4 m, weighted by inverse-squared distance)
- alignment (steer toward average heading of neighbours)
- cohesion (steer toward centroid of neighbours)
Plus a wind force and a soft boundary that pulls them back when they drift past r = 18.

**Blackhole gravity** — Newtonian inverse-square. Each particle has position and velocity; acceleration is `(−1.5 × mass / r²) × r̂`. Light drag is added so orbits gradually decay inward; when r < 1 × mass the particle is "swallowed" and respawned at the outer edge with a fresh tangential velocity for a circular orbit.

**Tornado** — combination of:
- tangential velocity: magnitude `(3.5 × rotation) / max(0.6, r·0.3)` — faster as you approach the axis
- radial pull inward
- vertical lift `1.4 / max(0.5, r·0.3)` — stronger close to the centre, drops to zero with distance
Per-frame drag (0.92) keeps debris from spiralling out forever. When debris goes too high, too low, or too far it respawns at the base.

**Ocean (vertex shader)** — sum of five Gerstner waves, each with its own direction, frequency, steepness, and phase. The vertex shader returns the displaced position; normal is approximated by finite differences of the dominant wave.

## Provenance

ATLAS extends COSMOGRAM (originally five scales of the universe, scroll-driven) into a full thesis on scale, force, and form. The original cosmogram is intact as the first world.

The hub + WorldFrame + InspectCard + ParamPanel infrastructure is a small generic system: any new world becomes a single React component that reads parameters via `useParamRef` and calls `useApp.getState().setInspect()` from click handlers.

## What I would do next

- Per-world ambient drones via WebAudio (oscillator pads per world)
- Code-split per world via `React.lazy` to drop the initial bundle
- Mobile pinch / drag camera controls
- Bookmarkable URLs (route per world)
- A sixth world: a desert at dusk, with a star-blanketed sky and a single dune dynamically reshaped by wind
