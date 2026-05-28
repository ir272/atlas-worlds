import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '../store';
import { useParamRef } from '../lib/useParam';

const TREE_COUNT = 220;
const MAX_BIRDS = 200;
const GROUND_SIZE = 60;

/* ----- TERRAIN ---------------------------------------------------------- */

function Terrain() {
  const dayRef = useParamRef('jungle', 'dayTime', 0.55);
  const matRef = useRef<THREE.ShaderMaterial>(null!);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(GROUND_SIZE * 2, GROUND_SIZE * 2, 128, 128);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const h = Math.sin(x * 0.07) * Math.cos(y * 0.09) * 0.4 + Math.sin(x * 0.3 + y * 0.2) * 0.18;
      pos.setZ(i, h);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useFrame((state) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
      matRef.current.uniforms.uDay.value = dayRef.current;
    }
  });
  return (
    <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <shaderMaterial
        ref={matRef}
        uniforms={{ uTime: { value: 0 }, uDay: { value: 0.5 } }}
        vertexShader={`
          varying vec2 vUv;
          varying vec3 vPos;
          void main() {
            vUv = uv;
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          precision highp float;
          varying vec2 vUv;
          varying vec3 vPos;
          uniform float uTime;
          uniform float uDay;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            float a = hash(i);
            float b = hash(i + vec2(1.0, 0.0));
            float c = hash(i + vec2(0.0, 1.0));
            float d = hash(i + vec2(1.0, 1.0));
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
          }
          void main() {
            float n = noise(vUv * 60.0) * 0.4 + noise(vUv * 16.0) * 0.6;
            vec3 mossA = vec3(0.10, 0.20, 0.09);
            vec3 mossB = vec3(0.16, 0.30, 0.14);
            vec3 dirt  = vec3(0.22, 0.18, 0.10);
            vec3 col = mix(mossA, mossB, n);
            col = mix(col, dirt, smoothstep(0.7, 0.95, n));
            // Day brightens; night darkens but stays readable
            float dayAmt = smoothstep(0.0, 1.0, sin((uDay - 0.25) * 6.2831) * 0.5 + 0.5);
            col *= mix(0.45, 1.25, dayAmt);
            // Distance fade
            float r = length(vPos.xy) / 60.0;
            col *= 1.0 - smoothstep(0.55, 1.0, r);
            gl_FragColor = vec4(col, 1.0);
          }
        `}
      />
    </mesh>
  );
}

/* ----- TREES (instanced) ------------------------------------------------- */

interface TreeInst {
  x: number;
  z: number;
  scale: number;
  trunkColor: THREE.Color;
  canopyColor: THREE.Color;
  bioluminescent: boolean;
}

function generateTrees(seed = 1): TreeInst[] {
  const arr: TreeInst[] = [];
  let s = seed * 9301;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < TREE_COUNT; i++) {
    const r = 6 + rand() * 24;
    const theta = rand() * Math.PI * 2;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    const scale = 0.7 + rand() * 1.4;
    const bio = rand() < 0.18;
    arr.push({
      x,
      z,
      scale,
      trunkColor: new THREE.Color().setHSL(0.07, 0.35, 0.16 + rand() * 0.08),
      canopyColor: bio
        ? new THREE.Color().setHSL(0.42, 0.75, 0.62)
        : new THREE.Color().setHSL(0.3 + rand() * 0.06, 0.55, 0.28 + rand() * 0.08),
      bioluminescent: bio,
    });
  }
  return arr;
}

function Trees({ onPick }: { onPick: (idx: number, tree: TreeInst) => void }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null!);
  const canopyRef = useRef<THREE.InstancedMesh>(null!);
  const trees = useMemo(() => generateTrees(7), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const windRef = useParamRef('jungle', 'windSpeed', 0.45);

  useFrame((state) => {
    if (!trunkRef.current || !canopyRef.current) return;
    const t = state.clock.elapsedTime;
    const w = windRef.current;
    for (let i = 0; i < trees.length; i++) {
      const tree = trees[i];
      const sway = Math.sin(t * 0.5 + i * 0.3) * 0.06 * w;
      // Trunk
      dummy.position.set(tree.x, 1.4 * tree.scale, tree.z);
      dummy.rotation.set(0, i, sway);
      dummy.scale.set(0.18 * tree.scale, 1.6 * tree.scale, 0.18 * tree.scale);
      dummy.updateMatrix();
      trunkRef.current.setMatrixAt(i, dummy.matrix);
      trunkRef.current.setColorAt(i, tree.trunkColor);
      // Canopy — slight sway
      dummy.position.set(tree.x + Math.sin(t + i) * 0.05 * w, 3.0 * tree.scale, tree.z + Math.cos(t + i) * 0.05 * w);
      dummy.rotation.set(sway * 0.5, i, sway);
      const cs = 1.4 * tree.scale;
      dummy.scale.set(cs, cs * 0.9, cs);
      dummy.updateMatrix();
      canopyRef.current.setMatrixAt(i, dummy.matrix);
      canopyRef.current.setColorAt(i, tree.canopyColor);
    }
    trunkRef.current.instanceMatrix.needsUpdate = true;
    canopyRef.current.instanceMatrix.needsUpdate = true;
    if (trunkRef.current.instanceColor) trunkRef.current.instanceColor.needsUpdate = true;
    if (canopyRef.current.instanceColor) canopyRef.current.instanceColor.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, trees.length]}
        onClick={(e) => {
          e.stopPropagation();
          if (e.instanceId != null) onPick(e.instanceId, trees[e.instanceId]);
        }}
      >
        <cylinderGeometry args={[1, 1.1, 1, 8]} />
        <meshStandardMaterial roughness={0.85} metalness={0.05} />
      </instancedMesh>
      <instancedMesh
        ref={canopyRef}
        args={[undefined, undefined, trees.length]}
        onClick={(e) => {
          e.stopPropagation();
          if (e.instanceId != null) onPick(e.instanceId, trees[e.instanceId]);
        }}
      >
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.75} metalness={0} flatShading />
      </instancedMesh>
    </>
  );
}

/* ----- BIRDS (boids physics) -------------------------------------------- */

interface Bird {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
}

function Birds({ onPick }: { onPick: () => void }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const birds = useMemo<Bird[]>(() => {
    return Array.from({ length: MAX_BIRDS }, () => ({
      pos: new THREE.Vector3((Math.random() - 0.5) * 20, 8 + Math.random() * 6, (Math.random() - 0.5) * 20),
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 0, (Math.random() - 0.5) * 1.5),
    }));
  }, []);
  const countRef = useParamRef('jungle', 'birdCount', 80);
  const windRef = useParamRef('jungle', 'windSpeed', 0.45);

  useFrame((_, dt) => {
    if (!ref.current) return;
    const liveCount = Math.max(0, Math.min(MAX_BIRDS, Math.round(countRef.current)));
    const w = windRef.current;
    const sepDist = 1.4;
    const neighDist = 4.5;
    const tmp = new THREE.Vector3();
    const sep = new THREE.Vector3();
    const ali = new THREE.Vector3();
    const coh = new THREE.Vector3();
    for (let i = 0; i < liveCount; i++) {
      const b = birds[i];
      sep.set(0, 0, 0);
      ali.set(0, 0, 0);
      coh.set(0, 0, 0);
      let sepN = 0;
      let aliN = 0;
      let cohN = 0;
      for (let j = 0; j < liveCount; j++) {
        if (i === j) continue;
        const other = birds[j];
        tmp.copy(b.pos).sub(other.pos);
        const d2 = tmp.lengthSq();
        if (d2 < sepDist * sepDist) {
          sep.add(tmp.normalize().divideScalar(Math.max(0.1, d2)));
          sepN++;
        }
        if (d2 < neighDist * neighDist) {
          ali.add(other.vel);
          aliN++;
          coh.add(other.pos);
          cohN++;
        }
      }
      if (sepN > 0) sep.multiplyScalar(2.4 / sepN);
      if (aliN > 0) ali.divideScalar(aliN).sub(b.vel).multiplyScalar(0.6);
      if (cohN > 0) coh.divideScalar(cohN).sub(b.pos).multiplyScalar(0.15);
      const wind = tmp.set(w * 0.5, 0, w * 0.2);
      b.vel.add(sep.add(ali).add(coh).add(wind).multiplyScalar(dt * 4.5));
      // Soft boundary — pull back toward center if drifting too far
      const radial = tmp.copy(b.pos).setY(0);
      if (radial.length() > 18) b.vel.add(radial.normalize().multiplyScalar(-0.25));
      // Vertical band: keep between y=5 and y=14
      if (b.pos.y < 6) b.vel.y += 0.3 * dt;
      if (b.pos.y > 13) b.vel.y -= 0.3 * dt;
      const sp = b.vel.length();
      const maxSp = 6.5;
      if (sp > maxSp) b.vel.multiplyScalar(maxSp / sp);
      const minSp = 1.6;
      if (sp < minSp && sp > 0) b.vel.multiplyScalar(minSp / sp);
      b.pos.addScaledVector(b.vel, dt);

      // Orient cone toward velocity
      dummy.position.copy(b.pos);
      const dir = tmp.copy(b.vel).normalize();
      dummy.lookAt(b.pos.x + dir.x, b.pos.y + dir.y, b.pos.z + dir.z);
      dummy.rotateX(Math.PI / 2);
      dummy.scale.set(0.14, 0.32, 0.14);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    // Hide unused instances by scaling to zero
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    for (let i = liveCount; i < MAX_BIRDS; i++) {
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, MAX_BIRDS]}
      onClick={(e) => {
        e.stopPropagation();
        onPick();
      }}
    >
      <coneGeometry args={[1, 1, 6]} />
      <meshStandardMaterial color="#2a1a14" roughness={0.6} />
    </instancedMesh>
  );
}

/* ----- FIREFLIES (mood) ------------------------------------------------- */

function Fireflies() {
  const ref = useRef<THREE.Points>(null!);
  const positions = useMemo(() => {
    const arr = new Float32Array(400 * 3);
    for (let i = 0; i < 400; i++) {
      arr[i * 3 + 0] = (Math.random() - 0.5) * 36;
      arr[i * 3 + 1] = 0.4 + Math.random() * 6;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    return arr;
  }, []);
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    const arr = ref.current.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < 400; i++) {
      arr[i * 3 + 1] += Math.sin(t * 0.8 + i) * 0.004;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#bbeec0" size={0.08} transparent opacity={0.85} depthWrite={false} />
    </points>
  );
}

/* ----- LIGHTING ---------------------------------------------------------- */

function JungleLights() {
  const dirRef = useRef<THREE.DirectionalLight>(null!);
  const ambRef = useRef<THREE.AmbientLight>(null!);
  const dayRef = useParamRef('jungle', 'dayTime', 0.55);
  useFrame(() => {
    const d = dayRef.current; // 0..1, where 0 = midnight, 0.5 = noon
    const sunPhase = (d - 0.25) * Math.PI * 2;
    const sunHeight = Math.sin(sunPhase); // -1 at midnight, +1 at noon
    const day = Math.max(0, sunHeight);
    const ambIntensity = 0.35 + day * 0.55;
    const dirIntensity = day * 1.8 + 0.15;
    if (ambRef.current) {
      ambRef.current.intensity = ambIntensity;
      ambRef.current.color.setHSL(0.32 + (1 - day) * 0.2, 0.4, 0.55);
    }
    if (dirRef.current) {
      dirRef.current.intensity = dirIntensity;
      dirRef.current.position.set(Math.cos(sunPhase) * 8, Math.max(3, sunHeight * 12), Math.sin(sunPhase) * 4);
      dirRef.current.color.setHSL(0.08 + (1 - day) * 0.05, 0.45, 0.58);
    }
  });
  return (
    <>
      <ambientLight ref={ambRef} intensity={0.6} color="#7da18a" />
      <directionalLight ref={dirRef} intensity={1.4} position={[8, 12, 4]} color="#fff0c8" />
      <hemisphereLight args={['#7ec698', '#1a1f12', 0.6]} />
    </>
  );
}

function JungleCamera() {
  const { camera } = useThree();
  const target = useRef(new THREE.Vector3(0, 6, 0));
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.06;
    camera.position.set(Math.sin(t) * 18, 7, Math.cos(t) * 18);
    camera.lookAt(target.current);
  });
  return null;
}

/* ----- WORLD ROOT -------------------------------------------------------- */

export default function JungleWorld() {
  const setInspect = useApp((s) => s.setInspect);

  return (
    <Canvas
      style={{ position: 'fixed', inset: 0 }}
      dpr={[1, 2]}
      camera={{ position: [0, 7, 18], fov: 50, near: 0.1, far: 200 }}
      gl={{ antialias: true }}
      onCreated={({ gl }) => gl.setClearColor('#0d1a12', 1)}
    >
      <fog attach="fog" args={['#0d1a12', 24, 60]} />
      <JungleCamera />
      <JungleLights />
      <Terrain />
      <Trees
        onPick={(_idx, tree) =>
          setInspect({
            world: 'jungle',
            subtitle: 'TREE',
            title: tree.bioluminescent ? 'Bioluminescent emergent' : 'Canopy tree',
            body: tree.bioluminescent
              ? 'Some plants in the deep canopy host symbiotic fungi that emit a soft green glow at night. The light is dim — about 1/40th the brightness of a full moon — but enough for nocturnal pollinators to find the flowers.'
              : 'A representative canopy tree. The canopy in a true tropical rainforest is so dense that less than 2% of sunlight reaches the forest floor; everything below evolved for shade.',
            facts: [
              { label: 'Height', value: `${(28 * tree.scale).toFixed(1)} m` },
              { label: 'Glow', value: tree.bioluminescent ? '530 nm green' : 'none' },
              { label: 'Wind response', value: 'leaves first, branches second' },
            ],
          })
        }
      />
      <Birds
        onPick={() =>
          setInspect({
            world: 'jungle',
            subtitle: 'FLOCK',
            title: 'Roosting starlings',
            body:
              'These birds follow three rules that produce every flock you have ever seen: stay close to your neighbours, head where they head, and never collide. Three lines of math, infinite variety.',
            facts: [
              { label: 'Algorithm', value: 'Reynolds boids · separation + alignment + cohesion' },
              { label: 'Max speed', value: '6.5 m/s' },
              { label: 'Neighborhood', value: '4.5 m radius' },
            ],
          })
        }
      />
      <Fireflies />
      <mesh
        position={[0, 0.01, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setInspect({
            world: 'jungle',
            subtitle: 'FOREST FLOOR',
            title: 'The understory',
            body:
              'A layer almost no sunlight ever reaches. Decomposers — fungi, beetles, bacteria — recycle every fallen leaf in weeks. The soil is surprisingly thin: most nutrients live in the living biomass above.',
            facts: [
              { label: 'Light reaching floor', value: '< 2%' },
              { label: 'Topsoil depth', value: '~5 cm' },
              { label: 'Species per hectare', value: '> 1 000' },
            ],
          });
        }}
      >
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
    </Canvas>
  );
}
