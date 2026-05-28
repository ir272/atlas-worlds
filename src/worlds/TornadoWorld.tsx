import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useApp } from '../store';
import { useParamRef } from '../lib/useParam';

const MAX_FUNNEL = 4500;
const MAX_DEBRIS = 80;

/* ----- GROUND ----------------------------------------------------------- */

function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[120, 120]} />
      <meshStandardMaterial color="#0a0d12" roughness={0.95} />
    </mesh>
  );
}

/* ----- SKY -------------------------------------------------------------- */

function Sky() {
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[200, 32, 16]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={{}}
        vertexShader={`
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          precision highp float;
          varying vec3 vPos;
          void main() {
            float h = normalize(vPos).y;
            // Bruise-purple supercell sky
            vec3 horizon = vec3(0.10, 0.07, 0.14);
            vec3 zenith = vec3(0.02, 0.02, 0.07);
            float t = pow(max(h, 0.0), 0.5);
            gl_FragColor = vec4(mix(horizon, zenith, t), 1.0);
          }
        `}
      />
    </mesh>
  );
}

/* ----- VORTEX (the funnel) --------------------------------------------- */

// Funnel: cone from y=0 (base) to y=18 (cloud). Radius grows with height.
const FUNNEL_HEIGHT = 18;

interface FunnelParticle {
  baseY: number; // initial y to scatter for variety
  y: number;
  angle: number;
  r: number; // current radius from axis
  speed: number;
  drift: number;
}

function Funnel() {
  const ref = useRef<THREE.Points>(null!);
  const baseColors = useMemo(() => new Float32Array(MAX_FUNNEL * 3), []);
  const positions = useMemo(() => new Float32Array(MAX_FUNNEL * 3), []);
  const colors = useMemo(() => new Float32Array(MAX_FUNNEL * 3), []);
  const particles = useMemo<FunnelParticle[]>(() => {
    return Array.from({ length: MAX_FUNNEL }, () => ({
      baseY: Math.random() * FUNNEL_HEIGHT,
      y: Math.random() * FUNNEL_HEIGHT,
      angle: Math.random() * Math.PI * 2,
      r: 0,
      speed: 0.5 + Math.random() * 1.5,
      drift: (Math.random() - 0.5) * 0.4,
    }));
  }, []);
  const rotRef = useParamRef('tornado', 'rotationSpeed', 1.0);
  const baseRef = useParamRef('tornado', 'baseRadius', 1.0);

  useFrame((_, dt) => {
    const rot = rotRef.current;
    const baseR = baseRef.current;
    for (let i = 0; i < MAX_FUNNEL; i++) {
      const p = particles[i];
      p.angle += dt * p.speed * rot * 1.6;
      p.y += dt * (0.8 + p.drift) * rot;
      if (p.y > FUNNEL_HEIGHT) p.y -= FUNNEL_HEIGHT;
      const t = p.y / FUNNEL_HEIGHT; // 0 base -> 1 cloud
      // Funnel radius profile — narrow at base, wider higher, plus subtle perturbation
      const profile = baseR * (0.3 + Math.pow(t, 1.4) * 4.0);
      p.r = profile + Math.sin(p.y * 1.2 + p.angle * 2.0) * 0.18 * profile;
      const x = Math.cos(p.angle) * p.r;
      const z = Math.sin(p.angle) * p.r;
      positions[i * 3 + 0] = x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = z;
      // Color: dark at base, lighter toward cloud
      const shade = 0.18 + t * 0.55;
      colors[i * 3 + 0] = baseColors[i * 3 + 0] || (shade * 0.85);
      colors[i * 3 + 1] = baseColors[i * 3 + 1] || (shade * 0.85);
      colors[i * 3 + 2] = baseColors[i * 3 + 2] || (shade * 0.92);
    }
    if (ref.current) {
      const g = ref.current.geometry;
      (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.16}
        sizeAttenuation
        vertexColors
        transparent
        opacity={0.78}
        depthWrite={false}
      />
    </points>
  );
}

/* ----- CLOUD CEILING --------------------------------------------------- */

function CloudCeiling() {
  const ref = useRef<THREE.Mesh>(null!);
  const matRef = useRef<THREE.ShaderMaterial>(null!);
  useFrame((state) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
    if (ref.current) {
      ref.current.rotation.z = state.clock.elapsedTime * 0.04;
    }
  });
  return (
    <mesh ref={ref} position={[0, FUNNEL_HEIGHT + 1.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[40, 64]} />
      <shaderMaterial
        ref={matRef}
        transparent
        depthWrite={false}
        uniforms={{ uTime: { value: 0 } }}
        vertexShader={`
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          precision highp float;
          varying vec2 vUv;
          uniform float uTime;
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
          float fbm(vec2 p) {
            float v = 0.0; float a = 0.5;
            for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
            return v;
          }
          void main() {
            vec2 uv = vUv - 0.5;
            float r = length(uv) * 2.0;
            float n = fbm(uv * 6.0 + uTime * 0.04);
            vec3 col = mix(vec3(0.06, 0.05, 0.10), vec3(0.30, 0.27, 0.36), n);
            float alpha = smoothstep(1.0, 0.0, r) * (0.7 + 0.3 * n);
            gl_FragColor = vec4(col, alpha);
          }
        `}
      />
    </mesh>
  );
}

/* ----- DEBRIS (chaotic flying objects, hand-rolled physics) ------------ */

interface Debris {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  rot: THREE.Euler;
  scale: THREE.Vector3;
  color: string;
}

function Debris() {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const items = useMemo<Debris[]>(() => {
    return Array.from({ length: MAX_DEBRIS }, () => {
      const theta = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 8;
      const y = 1 + Math.random() * 14;
      return {
        pos: new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r),
        vel: new THREE.Vector3(0, 0, 0),
        angVel: new THREE.Vector3(
          (Math.random() - 0.5) * 5,
          (Math.random() - 0.5) * 5,
          (Math.random() - 0.5) * 5,
        ),
        rot: new THREE.Euler(),
        scale: new THREE.Vector3(0.1 + Math.random() * 0.15, 0.04 + Math.random() * 0.08, 0.3 + Math.random() * 0.5),
        color: ['#3a2a1a', '#52382a', '#6a4830', '#4a4036', '#856450'][Math.floor(Math.random() * 5)],
      };
    });
  }, []);
  const countRef = useParamRef('tornado', 'debrisCount', 0.6);
  const rotRef = useParamRef('tornado', 'rotationSpeed', 1.0);

  useFrame((_, dt) => {
    if (!ref.current) return;
    const live = Math.max(0, Math.min(MAX_DEBRIS, Math.round(MAX_DEBRIS * countRef.current)));
    const rot = rotRef.current;
    for (let i = 0; i < live; i++) {
      const d = items[i];
      // Radial distance & angle from axis
      const dx = d.pos.x;
      const dz = d.pos.z;
      const r = Math.sqrt(dx * dx + dz * dz);
      const ang = Math.atan2(dz, dx);
      // Tangential velocity (rotation around y-axis), magnitude ∝ 1/r (vortex)
      const tangSpeed = (3.5 * rot) / Math.max(0.6, r * 0.3);
      const tx = -Math.sin(ang) * tangSpeed;
      const tz = Math.cos(ang) * tangSpeed;
      // Inward radial pull
      const inPull = 0.6 * rot;
      const ix = -(dx / Math.max(0.001, r)) * inPull;
      const iz = -(dz / Math.max(0.001, r)) * inPull;
      // Vertical lift (function of how close to axis — closer = stronger updraft)
      const lift = 1.4 / Math.max(0.5, r * 0.3);
      // Drag
      d.vel.x = d.vel.x * 0.92 + (tx + ix) * dt * 6;
      d.vel.z = d.vel.z * 0.92 + (tz + iz) * dt * 6;
      d.vel.y = d.vel.y * 0.96 + (lift - 0.4) * dt * 4 * rot;
      d.pos.addScaledVector(d.vel, dt);
      // If thrown too high or too low or too far, respawn at base
      if (d.pos.y > 17 || d.pos.y < -0.3 || r > 14) {
        const theta = Math.random() * Math.PI * 2;
        const r0 = 6 + Math.random() * 4;
        d.pos.set(Math.cos(theta) * r0, 0.5 + Math.random() * 2, Math.sin(theta) * r0);
        d.vel.set(0, 0, 0);
      }
      // Spin
      d.rot.x += d.angVel.x * dt;
      d.rot.y += d.angVel.y * dt;
      d.rot.z += d.angVel.z * dt;
      dummy.position.copy(d.pos);
      dummy.rotation.copy(d.rot);
      dummy.scale.copy(d.scale);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
      ref.current.setColorAt(i, new THREE.Color(d.color));
    }
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    for (let i = live; i < MAX_DEBRIS; i++) {
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, MAX_DEBRIS]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.85} />
    </instancedMesh>
  );
}

/* ----- LIGHTNING --------------------------------------------------- */

function Lightning() {
  const lightRef = useRef<THREE.PointLight>(null!);
  const meshRef = useRef<THREE.Mesh>(null!);
  const lastFlash = useRef(0);
  const flashUntil = useRef(0);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (t > flashUntil.current && t - lastFlash.current > 1.6 && Math.random() < 0.012) {
      lastFlash.current = t;
      flashUntil.current = t + 0.18;
      if (meshRef.current) {
        meshRef.current.position.set(
          (Math.random() - 0.5) * 30,
          12 + Math.random() * 4,
          (Math.random() - 0.5) * 30,
        );
      }
    }
    const active = t < flashUntil.current;
    if (lightRef.current) lightRef.current.intensity = active ? 18 : 0;
    if (meshRef.current) {
      const mat = meshRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = active ? (Math.random() > 0.5 ? 0.95 : 0.7) : 0;
    }
  });
  return (
    <>
      <pointLight ref={lightRef} color="#e8e2ff" intensity={0} position={[0, 14, 0]} distance={60} />
      <mesh ref={meshRef} position={[0, 14, 0]}>
        <sphereGeometry args={[0.4, 8, 8]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0} toneMapped={false} />
      </mesh>
    </>
  );
}

function TornadoCamera() {
  const { camera } = useThree();
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.04;
    camera.position.set(Math.sin(t) * 16, 6, Math.cos(t) * 16);
    camera.lookAt(0, 8, 0);
  });
  return null;
}

/* ----- WORLD ROOT ----------------------------------------------------- */

export default function TornadoWorld() {
  const setInspect = useApp((s) => s.setInspect);
  const [_funnelHover, setFunnelHover] = useState(false);

  return (
    <Canvas
      style={{ position: 'fixed', inset: 0 }}
      dpr={[1, 2]}
      camera={{ position: [0, 6, 16], fov: 50, near: 0.1, far: 300 }}
      gl={{ antialias: true }}
      onCreated={({ gl }) => gl.setClearColor('#06070b', 1)}
    >
      <fog attach="fog" args={['#0a0b12', 12, 40]} />
      <ambientLight intensity={0.25} color="#7e88a0" />
      <directionalLight position={[8, 14, 4]} intensity={0.45} color="#b9c2d6" />
      <Sky />
      <Ground />
      <CloudCeiling />
      <Funnel />
      <Debris />
      <Lightning />

      {/* Click-target around the funnel (large cylinder so user can click any height) */}
      <mesh
        position={[0, 9, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setInspect({
            world: 'tornado',
            subtitle: 'VORTEX',
            title: 'The funnel itself',
            body:
              'A tornado is not a thing — it is a region of low pressure. Air rushes inward and is forced to rotate; conservation of angular momentum makes it spin faster as the radius shrinks. The visible funnel is condensed water vapour, drawn into the cold low-pressure throat.',
            facts: [
              { label: 'Particle count', value: '4 500 (active)' },
              { label: 'Radius profile', value: 'r ∝ base × t^1.4' },
              { label: 'Rotation', value: 'differential — inner rim much faster' },
            ],
          });
        }}
        onPointerOver={() => setFunnelHover(true)}
        onPointerOut={() => setFunnelHover(false)}
      >
        <cylinderGeometry args={[2.5, 0.5, 18, 16, 1, true]} />
        <meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>

      {/* Click target for debris (the air around) */}
      <mesh
        position={[5, 3, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setInspect({
            world: 'tornado',
            subtitle: 'DEBRIS',
            title: 'Things the wind picked up',
            body:
              'Each debris fragment is a tiny rigid body. The forces are hand-rolled: a tangential velocity around the axis, an inward radial pull, and a vertical updraft that scales with proximity to the centre. Crank the rotation up and watch them get yanked into the throat.',
            facts: [
              { label: 'Bodies', value: 'up to 80 active' },
              { label: 'Forces', value: 'tangent + radial + vertical lift' },
              { label: 'Drag coefficient', value: '0.92 per frame' },
            ],
          });
        }}
      >
        <sphereGeometry args={[3.5, 8, 8]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      {/* Cloud ceiling — click for lightning info */}
      <mesh
        position={[0, FUNNEL_HEIGHT + 1.2, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setInspect({
            world: 'tornado',
            subtitle: 'SUPERCELL',
            title: 'The mesocyclone',
            body:
              'The mother of a tornado: a rotating thunderstorm twelve kilometres across. Cold air aloft, warm humid air below, and wind shear that twists them into a spinning column. Lightning fires when charge separation across the cloud exceeds the dielectric strength of air — about 3 million volts per metre.',
            facts: [
              { label: 'Cloud diameter', value: '~ 12 km' },
              { label: 'Lightning discharge', value: '~ 300 million volts' },
              { label: 'Charge transferred', value: '~ 15 coulombs' },
            ],
          });
        }}
      >
        <circleGeometry args={[20, 24]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      <TornadoCamera />
    </Canvas>
  );
}
