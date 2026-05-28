# COSMOGRAM

> A scroll-driven journey across thirty orders of magnitude — from the spiral arms of our galaxy down to the four-letter alphabet of life.

![galaxy](screenshots/0-galaxy.png)

## What it is

A single-page WebGL experience. The viewer scrolls (or presses `↑`/`↓`/`1-5`) and the camera traverses five hand-tuned 3D scenes:

| #   | Scale  | Scene        | Highlight                                                |
| --- | ------ | ------------ | -------------------------------------------------------- |
| I   | 10²¹ m | Milky Way    | 25 000 instanced stars, custom galactic-core glow shader |
| II  | 10¹³ m | Solar System | Sun with domain-warped plasma shader, 8 orbiting planets |
| III | 10⁷ m  | Earth        | Procedural surface shader, fresnel atmosphere, moon      |
| IV  | 10⁻⁵ m | Animal cell  | Iridescent membrane shader, mitochondria, nucleus, ER    |
| V   | 10⁻⁹ m | DNA          | Double helix with 36 colour-coded base pairs             |

A vertical rail on the right tracks where you are. The HUD names the scale in metres and reads a short passage about what you're looking at.

## Stack

- **Vite + React 19 + TypeScript**
- **three.js** via **@react-three/fiber** + **@react-three/drei**
- **Zustand** for scroll-progress state
- **GSAP** (loaded but kept light — most easing is `Vector3.lerp` inside `useFrame`)
- **Custom GLSL** for galaxy core, sun + corona, Earth surface, atmosphere, and cell membrane

## Running it

```bash
npm install
npm run dev      # http://localhost:5173 (or :5174 if taken)
npm run build    # → dist/
```

To capture verification screenshots into `screenshots/` while the dev server is running:

```bash
npx playwright install chromium    # one-time
node verify.mjs
```

## File map

```
src/
├── main.tsx            entry
├── App.tsx             roots Cosmogram + HUD + ScrollDriver
├── styles.css          monospace + serif HUD type, dark theme
├── store.ts            zustand: progress 0..1, hasInteracted
├── scales.ts           the five scale definitions (label, bg colour, caption)
├── ScrollDriver.tsx    wheel/key/touch → progress
├── ScaleHUD.tsx        title, scale label, caption, rail, intro overlay
├── Cosmogram.tsx       <Canvas>, background lerp, camera dolly, active-scene router
├── shaders/
│   ├── galaxyCore.ts   radial gradient + animated dust + spiral hint
│   ├── sunCorona.ts    fbm domain-warped plasma + additive corona shell
│   ├── atmosphere.ts   fresnel rim glow + procedural Earth surface
│   └── membrane.ts     cosine-palette iridescence
└── scenes/
    ├── GalaxyScene.tsx
    ├── SolarSystemScene.tsx
    ├── EarthScene.tsx
    ├── CellScene.tsx
    └── DnaScene.tsx
```

## Performance notes

- Galaxy stars: a single `<points>` with 25 000 instances — one draw call, additive blending, vertex colour.
- Cytoplasm "molecules" in the cell: `<instancedMesh>` of 220 spheres updated each frame via shared `Object3D` dummy.
- DNA base pairs: `<instancedMesh>` of 36 cylinders re-laid out each frame with per-instance colour.
- Only the active scene is mounted; the previous scene is unmounted on transition. Cross-scene continuity comes from the background-colour lerp + camera-Z lerp.

## Provenance

Built in a single autonomous session after deep research into:

- **LearningCell** (GordenSun) — biology-on-the-web pattern: Vite + React + R3F + drei + streaming model loader.
- **image-blaster** (neilsonnn) — image-to-world pipeline with World Labs Marble + Hunyuan + ElevenLabs (inspiration, not a dependency).
- **Codrops weather visualisation** (Sept 2025) — instanced particles, portal scenes, performance-tier scaling.
- **DilumSanjaya's portfolio** — CodePen demos: generative landscapes, animated periodic table, "Lost At Sea."
- **sanghel's interactive 3D solar system** — shader-driven sun glow, orbital mechanics.

The unifying idea: take every technique these creators use independently — instanced particles, custom fragment shaders, scroll-driven cameras, procedural surfaces, biology models — and aim them at one continuous experience that crosses thirty orders of magnitude.
