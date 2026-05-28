import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SCALES, scaleFromProgress } from './scales';
import { useCosmogram } from './scrollStore';
import GalaxyScene from './scenes/GalaxyScene';
import SolarSystemScene from './scenes/SolarSystemScene';
import EarthScene from './scenes/EarthScene';
import CellScene from './scenes/CellScene';
import DnaScene from './scenes/DnaScene';
import ScaleHUD from './ScaleHUD';
import ScrollDriver from './ScrollDriver';

const SCENES = [GalaxyScene, SolarSystemScene, EarthScene, CellScene, DnaScene] as const;

// Camera dolly per scene — relative z distance for the active scene.
const CAMERA_Z: Record<number, number> = {
  0: 65, // galaxy — pull way back
  1: 28, // solar system
  2: 8, // earth
  3: 9, // cell
  4: 6, // dna
};

function BackgroundLerper() {
  const { gl } = useThree();
  const target = useMemo(() => new THREE.Color(), []);
  const current = useMemo(() => new THREE.Color(SCALES[0].bg[0], SCALES[0].bg[1], SCALES[0].bg[2]), []);

  useFrame(() => {
    const p = useCosmogram.getState().progress;
    const { index, localT } = scaleFromProgress(p);
    const a = SCALES[index].bg;
    const b = SCALES[Math.min(SCALES.length - 1, index + 1)].bg;
    target.setRGB(
      a[0] + (b[0] - a[0]) * localT,
      a[1] + (b[1] - a[1]) * localT,
      a[2] + (b[2] - a[2]) * localT,
    );
    current.lerp(target, 0.04);
    gl.setClearColor(current, 1);
  });
  return null;
}

function CameraRig() {
  const { camera } = useThree();
  const lerpTarget = useRef(new THREE.Vector3(0, 0, 65));

  useFrame(() => {
    const p = useCosmogram.getState().progress;
    const { index, localT } = scaleFromProgress(p);
    const zA = CAMERA_Z[index];
    const zB = CAMERA_Z[Math.min(SCALES.length - 1, index + 1)];
    const z = zA + (zB - zA) * localT;

    // Slight parallax — drift the camera sideways with progress for life
    lerpTarget.current.set(
      Math.sin(p * Math.PI * 2) * 0.3,
      Math.cos(p * Math.PI * 3) * 0.2,
      z,
    );
    camera.position.lerp(lerpTarget.current, 0.06);
    camera.lookAt(0, 0, 0);
  });
  return null;
}

function ActiveScene() {
  const progress = useCosmogram((s) => s.progress);
  const { index, localT } = scaleFromProgress(progress);

  // For smooth transitions: when localT > 0.85 also render next scene; when < 0.15 also render previous.
  // Both are rendered with opacity-driven fades via group scale (cheap "fake" fade — actually we use
  // visibility, since each scene is large enough that overlap looks bad with shaders blended additively).
  // Simpler & effective: only render active scene; the background-lerp + scale label transition + camera dolly
  // covers the visual handoff.
  const SceneComponent = SCENES[index];

  return <SceneComponent localT={localT} />;
}

export default function CosmogramWorld() {
  return (
    <>
      <Canvas
        style={{ position: 'fixed', inset: 0 }}
        dpr={[1, 2]}
        camera={{ position: [0, 0, 65], fov: 45, near: 0.1, far: 500 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <BackgroundLerper />
        <CameraRig />
        <ActiveScene />
      </Canvas>
      <ScaleHUD />
      <ScrollDriver />
    </>
  );
}
