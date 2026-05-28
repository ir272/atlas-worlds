import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { galaxyCoreFragment, galaxyCoreVertex } from '../shaders/galaxyCore';
import { useApp } from '../../store';

const STAR_COUNT = 25_000;
const ARMS = 4;
const RADIUS = 36;
const ARM_SPREAD = 0.18;
const CORE_HOT = new THREE.Color('#fff2c2');
const CORE_WARM = new THREE.Color('#ffaa66');
const CORE_OUTER = new THREE.Color('#3a1a3f');

function generateStars() {
  const positions = new Float32Array(STAR_COUNT * 3);
  const colors = new Float32Array(STAR_COUNT * 3);
  const sizes = new Float32Array(STAR_COUNT);

  const arm = new THREE.Color();
  const blueWhite = new THREE.Color('#a8c5ff');
  const yellow = new THREE.Color('#ffd07a');
  const red = new THREE.Color('#ff7b58');
  const white = new THREE.Color('#ffffff');

  for (let i = 0; i < STAR_COUNT; i++) {
    // Pick a position along a log spiral arm with jitter
    const armIndex = i % ARMS;
    const t = Math.pow(Math.random(), 0.55); // bias toward center
    const r = t * RADIUS;
    const armAngle = (armIndex / ARMS) * Math.PI * 2;
    // Tightness of spiral
    const theta = armAngle + r * 0.32;
    // Jitter — wider on the outside
    const jitter = (Math.random() - 0.5) * ARM_SPREAD * (r + 4);
    const tangent = (Math.random() - 0.5) * 0.6;
    const x = Math.cos(theta) * r + Math.cos(theta + Math.PI / 2) * jitter + tangent;
    const z = Math.sin(theta) * r + Math.sin(theta + Math.PI / 2) * jitter + tangent;
    // Disc thickness — much flatter at edges
    const thickness = (1.0 - t * 0.85) * 4.0;
    const y = (Math.random() - 0.5) * thickness;

    positions[i * 3 + 0] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    // Color by radius — warmer near core, bluer outside, occasional red giants
    const dist = Math.sqrt(x * x + z * z) / RADIUS;
    const rand = Math.random();
    if (rand < 0.04) arm.copy(red);
    else if (rand < 0.15) arm.copy(yellow);
    else arm.copy(blueWhite).lerp(white, 0.4 - dist * 0.4);
    if (dist < 0.18) arm.lerp(yellow, 0.5);
    colors[i * 3 + 0] = arm.r;
    colors[i * 3 + 1] = arm.g;
    colors[i * 3 + 2] = arm.b;

    // Size — small with a few standouts
    sizes[i] = Math.pow(Math.random(), 8) * 0.6 + 0.04;
  }

  return { positions, colors, sizes };
}

function generateDust() {
  // A few thousand soft dust particles for arm depth
  const count = 5000;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const dustColor = new THREE.Color('#2a0a3a');
  for (let i = 0; i < count; i++) {
    const t = Math.pow(Math.random(), 0.6);
    const r = t * RADIUS * 1.1;
    const armIndex = i % ARMS;
    const armAngle = (armIndex / ARMS) * Math.PI * 2;
    const theta = armAngle + r * 0.32 + (Math.random() - 0.5) * 0.4;
    const jitter = (Math.random() - 0.5) * ARM_SPREAD * (r + 8) * 1.4;
    const x = Math.cos(theta) * r + Math.cos(theta + Math.PI / 2) * jitter;
    const z = Math.sin(theta) * r + Math.sin(theta + Math.PI / 2) * jitter;
    const y = (Math.random() - 0.5) * 5.5;
    positions[i * 3 + 0] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    colors[i * 3 + 0] = dustColor.r;
    colors[i * 3 + 1] = dustColor.g;
    colors[i * 3 + 2] = dustColor.b;
  }
  return { positions, colors };
}

export default function GalaxyScene({ localT }: { localT: number }) {
  const group = useRef<THREE.Group>(null!);
  const coreMat = useRef<THREE.ShaderMaterial>(null!);
  const starsGeo = useMemo(() => {
    const { positions, colors, sizes } = generateStars();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    return geo;
  }, []);
  const dustGeo = useMemo(() => {
    const { positions, colors } = generateDust();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

  useFrame((state, dt) => {
    if (group.current) {
      group.current.rotation.y += dt * 0.03;
      // Subtle tilt sway with progress
      group.current.rotation.x = -0.45 + Math.sin(state.clock.elapsedTime * 0.1) * 0.02;
    }
    if (coreMat.current) {
      coreMat.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <group ref={group}>
      {/* Background dust */}
      <points geometry={dustGeo}>
        <pointsMaterial
          size={0.7}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.35}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Stars */}
      <points geometry={starsGeo}>
        <pointsMaterial
          size={0.16}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.95}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Galactic core sprite */}
      <mesh
        position={[0, 0, 0]}
        scale={1 + localT * 0.5}
        onClick={(e) => {
          e.stopPropagation();
          useApp.getState().setInspect({
            world: 'cosmogram',
            subtitle: 'GALACTIC CORE',
            title: 'Sagittarius A*',
            body:
              'A supermassive black hole sits at the heart of the Milky Way. Its mass is about 4.1 million suns; its Schwarzschild radius would fit inside the orbit of Mercury. Stars at the core orbit it on Keplerian paths — one, called S2, completes a revolution every 16 years.',
            facts: [
              { label: 'Distance', value: '~ 26 000 light-years' },
              { label: 'Mass', value: '4.1 × 10⁶ M☉' },
              { label: 'Stars in galaxy', value: '~ 200 billion' },
            ],
          });
        }}
      >
        <planeGeometry args={[22, 22]} />
        <shaderMaterial
          ref={coreMat}
          vertexShader={galaxyCoreVertex}
          fragmentShader={galaxyCoreFragment}
          uniforms={{
            uTime: { value: 0 },
            uColorHot: { value: CORE_HOT },
            uColorWarm: { value: CORE_WARM },
            uColorOuter: { value: CORE_OUTER },
          }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Camera-facing core haze backdrop */}
      <mesh position={[0, 0, -1]} scale={3.6}>
        <planeGeometry args={[22, 22]} />
        <shaderMaterial
          vertexShader={galaxyCoreVertex}
          fragmentShader={galaxyCoreFragment}
          uniforms={{
            uTime: { value: 0 },
            uColorHot: { value: new THREE.Color('#3a1f4f') },
            uColorWarm: { value: new THREE.Color('#1a0b30') },
            uColorOuter: { value: new THREE.Color('#000005') },
          }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
