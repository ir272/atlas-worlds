import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '../store';
import { useParamRef } from '../lib/useParam';

const MAX_PARTICLES = 4000;

/* ----- ACCRETION DISK SHADER ------------------------------------------- */

const diskVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const diskFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vPos;
  uniform float uTime;
  uniform float uMass;
  uniform float uAccretion;
  uniform float uInnerR;
  uniform float uOuterR;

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
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 uv = vUv - 0.5;
    float r = length(uv) * 2.0;
    float angle = atan(uv.y, uv.x);

    // Outside disk
    if (r > 1.0 || r < uInnerR / uOuterR) discard;

    // Differential rotation — inner edge moves faster
    float vel = (1.0 / (r + 0.05)) * 0.8;
    float swirl = angle + uTime * vel * 0.6 + sin(angle * 2.0) * 0.2;

    // Banded turbulence
    float t = fbm(vec2(r * 6.0, swirl * 4.0));
    t = pow(t, 1.4);

    // Radial brightness profile — bright inner edge, fade outward
    float radial = pow(1.0 - r, 2.4) + (1.0 - smoothstep(0.0, 0.18, abs(r - uInnerR / uOuterR))) * 0.6;
    radial *= uAccretion * (0.7 + 0.6 * uMass);

    // Doppler beaming — leading edge brighter
    float doppler = 0.5 + 0.5 * sin(angle);
    radial *= mix(0.4, 1.4, doppler);

    // Color ramp: cool outer -> warm -> white-hot inner
    vec3 cool = vec3(0.16, 0.18, 0.42);
    vec3 warm = vec3(1.0, 0.45, 0.12);
    vec3 hot = vec3(1.0, 0.95, 0.72);
    vec3 col = mix(cool, warm, smoothstep(0.0, 0.6, radial));
    col = mix(col, hot, smoothstep(0.5, 1.4, radial));

    col *= t * radial * 5.0;
    float alpha = clamp(t * radial * 3.0, 0.0, 1.0);

    gl_FragColor = vec4(col, alpha);
  }
`;

function AccretionDisk() {
  const matRef = useRef<THREE.ShaderMaterial>(null!);
  const massRef = useParamRef('blackhole', 'mass', 1.0);
  const accRef = useParamRef('blackhole', 'accretionRate', 0.6);
  useFrame((state) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
      matRef.current.uniforms.uMass.value = massRef.current;
      matRef.current.uniforms.uAccretion.value = accRef.current;
      matRef.current.uniforms.uInnerR.value = 1.4 * massRef.current; // Schwarzschild-ish
    }
  });
  return (
    <mesh rotation={[-Math.PI / 2.4, 0, 0]}>
      <planeGeometry args={[20, 20]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={diskVertex}
        fragmentShader={diskFragment}
        side={THREE.DoubleSide}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{
          uTime: { value: 0 },
          uMass: { value: 1.0 },
          uAccretion: { value: 0.6 },
          uInnerR: { value: 1.4 },
          uOuterR: { value: 10 },
        }}
      />
    </mesh>
  );
}

/* ----- EVENT HORIZON --------------------------------------------------- */

function EventHorizon({ onPick }: { onPick: () => void }) {
  const ref = useRef<THREE.Mesh>(null!);
  const massRef = useParamRef('blackhole', 'mass', 1.0);
  useFrame(() => {
    if (ref.current) {
      ref.current.scale.setScalar(massRef.current);
    }
  });
  return (
    <mesh
      ref={ref}
      onClick={(e) => {
        e.stopPropagation();
        onPick();
      }}
    >
      <sphereGeometry args={[1.0, 32, 32]} />
      <meshBasicMaterial color="#000" />
    </mesh>
  );
}

/* ----- PHOTON SPHERE (subtle warp ring) -------------------------------- */

function PhotonSphere({ onPick }: { onPick: () => void }) {
  const ref = useRef<THREE.Mesh>(null!);
  const massRef = useParamRef('blackhole', 'mass', 1.0);
  useFrame((state) => {
    if (ref.current) {
      ref.current.scale.setScalar(1.5 * massRef.current);
      ref.current.rotation.z = state.clock.elapsedTime * 0.4;
    }
  });
  return (
    <mesh
      ref={ref}
      onClick={(e) => {
        e.stopPropagation();
        onPick();
      }}
    >
      <torusGeometry args={[1.0, 0.03, 8, 96]} />
      <meshBasicMaterial color="#ffd28a" transparent opacity={0.55} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

/* ----- INFALLING PARTICLES (hand-rolled orbital physics) --------------- */

interface Particle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
}

function InfallingParticles() {
  const ref = useRef<THREE.Points>(null!);
  const particles = useMemo<Particle[]>(() => {
    return Array.from({ length: MAX_PARTICLES }, () => {
      const r = 3 + Math.random() * 7;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 0.4;
      const pos = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
      // Initial tangential velocity for circular orbit at this radius (Newtonian approx)
      const speed = Math.sqrt(1.5 / r);
      const vel = new THREE.Vector3(-Math.sin(theta), 0, Math.cos(theta)).multiplyScalar(speed);
      return { pos, vel };
    });
  }, []);

  const positions = useMemo(() => new Float32Array(MAX_PARTICLES * 3), []);
  const colors = useMemo(() => new Float32Array(MAX_PARTICLES * 3), []);
  const massRef = useParamRef('blackhole', 'mass', 1.0);
  const countRef = useParamRef('blackhole', 'particleCount', 1.0);

  useFrame((_, dt) => {
    const m = massRef.current;
    const live = Math.max(0, Math.min(MAX_PARTICLES, Math.round(MAX_PARTICLES * countRef.current)));
    for (let i = 0; i < live; i++) {
      const p = particles[i];
      const r2 = p.pos.lengthSq();
      const r = Math.sqrt(r2);
      // If swallowed, respawn at outer edge
      if (r < 1.0 * m) {
        const r0 = 8 + Math.random() * 2;
        const theta = Math.random() * Math.PI * 2;
        p.pos.set(Math.cos(theta) * r0, (Math.random() - 0.5) * 0.5, Math.sin(theta) * r0);
        const sp = Math.sqrt((1.5 * m) / r0);
        p.vel.set(-Math.sin(theta), 0, Math.cos(theta)).multiplyScalar(sp);
      }
      // Inverse-square gravity toward origin
      const force = (1.5 * m) / Math.max(0.1, r2);
      const ax = -p.pos.x / r * force;
      const ay = -p.pos.y / r * force;
      const az = -p.pos.z / r * force;
      // Drag accentuates inward spiral
      p.vel.x = p.vel.x * 0.998 + ax * dt;
      p.vel.y = p.vel.y * 0.99 + ay * dt;
      p.vel.z = p.vel.z * 0.998 + az * dt;
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.pos.z += p.vel.z * dt;
      positions[i * 3 + 0] = p.pos.x;
      positions[i * 3 + 1] = p.pos.y;
      positions[i * 3 + 2] = p.pos.z;
      // Color by temperature (proxy = speed)
      const sp = p.vel.length();
      const heat = Math.min(1, sp / 1.4);
      colors[i * 3 + 0] = 1.0;
      colors[i * 3 + 1] = 0.4 + heat * 0.55;
      colors[i * 3 + 2] = 0.15 + heat * 0.6;
    }
    // Hide unused
    for (let i = live; i < MAX_PARTICLES; i++) {
      positions[i * 3 + 0] = 0;
      positions[i * 3 + 1] = -200;
      positions[i * 3 + 2] = 0;
      colors[i * 3 + 0] = 0;
      colors[i * 3 + 1] = 0;
      colors[i * 3 + 2] = 0;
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
        size={0.06}
        sizeAttenuation
        vertexColors
        transparent
        opacity={0.95}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

/* ----- STAR FIELD BACKDROP -------------------------------------------- */

function StarField() {
  const points = useMemo(() => {
    const count = 2500;
    const positions = new Float32Array(count * 3);
    const r = 80;
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);
  return (
    <points geometry={points}>
      <pointsMaterial size={0.1} color="#e6e0c8" transparent opacity={0.7} />
    </points>
  );
}

function BlackholeCamera() {
  const { camera } = useThree();
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.05;
    camera.position.set(Math.sin(t) * 18, 7, Math.cos(t) * 18);
    camera.lookAt(0, 0, 0);
  });
  return null;
}

/* ----- WORLD ROOT ----------------------------------------------------- */

export default function BlackholeWorld() {
  const setInspect = useApp((s) => s.setInspect);

  return (
    <Canvas
      style={{ position: 'fixed', inset: 0 }}
      dpr={[1, 2]}
      camera={{ position: [0, 7, 18], fov: 45, near: 0.1, far: 300 }}
      gl={{ antialias: true }}
      onCreated={({ gl }) => gl.setClearColor('#020306', 1)}
    >
      <StarField />
      <AccretionDisk />
      <PhotonSphere
        onPick={() =>
          setInspect({
            world: 'blackhole',
            subtitle: 'PHOTON SPHERE',
            title: 'The orbit of light',
            body:
              'At 1.5 Schwarzschild radii, photons can orbit the black hole. A camera placed there would see the back of its own head. Light cannot escape from below this radius unless it travels almost exactly radially outward.',
            facts: [
              { label: 'Radius', value: '1.5 × r_s' },
              { label: 'Travel time around', value: '~ light × π × r_s' },
              { label: 'Stability', value: 'unstable — perturbations decay or fall' },
            ],
          })
        }
      />
      <EventHorizon
        onPick={() =>
          setInspect({
            world: 'blackhole',
            subtitle: 'EVENT HORIZON',
            title: 'The boundary of return',
            body:
              'Inside the Schwarzschild radius, every future-pointing path leads further in. To an outside observer, anything falling in appears to slow, redden, and freeze at the horizon — never quite crossing it. The horizon itself is not a surface; it is a one-way membrane in time.',
            facts: [
              { label: 'Radius', value: '2GM/c² ≈ 3 km per M☉' },
              { label: 'Tidal force (stellar BH)', value: 'enormous' },
              { label: 'Tidal force (supermassive)', value: 'survivable at entry' },
            ],
          })
        }
      />
      <InfallingParticles />
      {/* Click target for the accretion disk itself */}
      <mesh
        rotation={[-Math.PI / 2.4, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setInspect({
            world: 'blackhole',
            subtitle: 'ACCRETION DISK',
            title: 'Plasma at relativistic speed',
            body:
              'Matter spiralling inward is compressed and heated to millions of degrees. The light you see is thermal emission across the entire spectrum — radio to X-ray. The inner edge is hotter and bluer; the outer edge cooler and redder. The asymmetry is from Doppler beaming: the side rotating toward you is brighter.',
            facts: [
              { label: 'Inner radius', value: '~ 3 × r_s' },
              { label: 'Inner temperature', value: '10⁶ – 10⁸ K' },
              { label: 'Doppler beaming', value: 'leading edge × 1.4' },
            ],
          });
        }}
      >
        <ringGeometry args={[2.0, 8.0, 32]} />
        <meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>

      <BlackholeCamera />
    </Canvas>
  );
}
