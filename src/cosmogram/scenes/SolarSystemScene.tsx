import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  coronaFragment,
  coronaVertex,
  sunFragment,
  sunVertex,
} from '../shaders/sunCorona';
import { useApp } from '../../store';

interface PlanetSpec {
  name: string;
  color: string;
  radius: number;
  orbit: number;
  speed: number;
  tilt: number;
}

const PLANETS: PlanetSpec[] = [
  { name: 'Mercury', color: '#b0978c', radius: 0.18, orbit: 4.2, speed: 1.1, tilt: 0.02 },
  { name: 'Venus', color: '#e7c08a', radius: 0.34, orbit: 5.6, speed: 0.85, tilt: 0.04 },
  { name: 'Earth', color: '#5e9ad8', radius: 0.36, orbit: 7.4, speed: 0.7, tilt: 0.05 },
  { name: 'Mars', color: '#c66a3c', radius: 0.24, orbit: 9.2, speed: 0.6, tilt: 0.06 },
  { name: 'Jupiter', color: '#d4a47a', radius: 1.1, orbit: 12.4, speed: 0.35, tilt: 0.03 },
  { name: 'Saturn', color: '#e0c483', radius: 0.94, orbit: 15.8, speed: 0.28, tilt: 0.1 },
  { name: 'Uranus', color: '#9bc8d0', radius: 0.62, orbit: 18.8, speed: 0.22, tilt: 0.6 },
  { name: 'Neptune', color: '#4a6cc4', radius: 0.6, orbit: 22.0, speed: 0.18, tilt: 0.08 },
];

function StarBackdrop() {
  const points = useMemo(() => {
    const count = 1800;
    const positions = new Float32Array(count * 3);
    const r = 90;
    for (let i = 0; i < count; i++) {
      // points on a large sphere shell
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);
  return (
    <points geometry={points}>
      <pointsMaterial
        size={0.12}
        color="#f8f4e6"
        sizeAttenuation
        transparent
        opacity={0.7}
        depthWrite={false}
      />
    </points>
  );
}

function OrbitRing({ radius }: { radius: number }) {
  const geo = useMemo(() => {
    const segments = 256;
    const positions = new Float32Array(segments * 3);
    for (let i = 0; i < segments; i++) {
      const t = (i / segments) * Math.PI * 2;
      positions[i * 3 + 0] = Math.cos(t) * radius;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = Math.sin(t) * radius;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, [radius]);
  return (
    <lineLoop geometry={geo}>
      <lineBasicMaterial color="#3a3a4a" transparent opacity={0.32} />
    </lineLoop>
  );
}

function SaturnRing() {
  // Instanced ring particles
  const count = 1200;
  const geo = useMemo(() => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 1.4 + Math.random() * 0.8;
      const t = Math.random() * Math.PI * 2;
      positions[i * 3 + 0] = Math.cos(t) * r;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 0.03;
      positions[i * 3 + 2] = Math.sin(t) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);
  return (
    <points geometry={geo} rotation={[0.5, 0, 0.1]}>
      <pointsMaterial size={0.025} color="#cba26a" transparent opacity={0.85} depthWrite={false} />
    </points>
  );
}

function Planet({ spec, time }: { spec: PlanetSpec; time: React.MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    time.current += dt;
    if (group.current) {
      const angle = time.current * spec.speed * 0.4 + spec.orbit;
      group.current.position.set(
        Math.cos(angle) * spec.orbit,
        Math.sin(angle * 0.3) * 0.18,
        Math.sin(angle) * spec.orbit,
      );
      group.current.rotation.y += dt * 0.4;
    }
  });
  return (
    <group ref={group}>
      <mesh rotation={[spec.tilt, 0, 0]}>
        <sphereGeometry args={[spec.radius, 28, 28]} />
        <meshStandardMaterial
          color={spec.color}
          emissive={spec.color}
          emissiveIntensity={0.22}
          roughness={0.78}
          metalness={0.06}
        />
      </mesh>
      {spec.name === 'Saturn' && <SaturnRing />}
    </group>
  );
}

export default function SolarSystemScene({ localT }: { localT: number }) {
  const sunMat = useRef<THREE.ShaderMaterial>(null!);
  const coronaMat = useRef<THREE.ShaderMaterial>(null!);
  const planetClock = useRef<number>(0);
  const group = useRef<THREE.Group>(null!);

  useFrame((state, dt) => {
    if (sunMat.current) sunMat.current.uniforms.uTime.value = state.clock.elapsedTime;
    if (coronaMat.current) coronaMat.current.uniforms.uTime.value = state.clock.elapsedTime;
    if (group.current) {
      group.current.rotation.y += dt * 0.02;
      // gentle tilt that breathes with localT
      group.current.rotation.x = -0.42 + localT * 0.08;
    }
  });

  return (
    <group ref={group}>
      <StarBackdrop />

      {/* Sun */}
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          useApp.getState().setInspect({
            world: 'cosmogram',
            subtitle: 'G-TYPE MAIN SEQUENCE',
            title: 'Sol',
            body:
              'A perfectly ordinary star — and our entire ecosystem depends on it. Hydrogen fuses to helium in its core at fifteen million degrees. Every second, four million tonnes of mass become pure light. About one and a half billion of those tonnes worth of energy strike Earth.',
            facts: [
              { label: 'Mass', value: '1.989 × 10³⁰ kg' },
              { label: 'Core temperature', value: '15 × 10⁶ K' },
              { label: 'Energy output', value: '3.8 × 10²⁶ W' },
              { label: 'Light reach', value: '8 min 20 s to Earth' },
            ],
          });
        }}
      >
        <sphereGeometry args={[1.6, 64, 64]} />
        <shaderMaterial
          ref={sunMat}
          vertexShader={sunVertex}
          fragmentShader={sunFragment}
          uniforms={{ uTime: { value: 0 } }}
        />
      </mesh>
      {/* Corona */}
      <mesh>
        <sphereGeometry args={[2.4, 48, 48]} />
        <shaderMaterial
          ref={coronaMat}
          vertexShader={coronaVertex}
          fragmentShader={coronaFragment}
          uniforms={{ uTime: { value: 0 } }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.BackSide}
        />
      </mesh>
      <pointLight position={[0, 0, 0]} intensity={6} distance={120} decay={1.2} color="#ffd9a0" />
      <ambientLight intensity={0.55} color="#26314a" />
      <hemisphereLight args={['#fff0c2', '#1a1e36', 0.45]} />

      {/* Orbit lines + planets */}
      {PLANETS.map((p) => (
        <OrbitRing key={p.name + '-ring'} radius={p.orbit} />
      ))}
      {PLANETS.map((p) => (
        <Planet key={p.name} spec={p} time={planetClock} />
      ))}
    </group>
  );
}
