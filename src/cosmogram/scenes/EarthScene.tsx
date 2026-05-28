import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  atmosphereFragment,
  atmosphereVertex,
  earthFragment,
  earthVertex,
} from '../shaders/atmosphere';
import { useApp } from '../../store';

const SUN_DIR = new THREE.Vector3(1.2, 0.55, 0.8).normalize();

function StarBackdrop() {
  const points = useMemo(() => {
    const count = 1200;
    const positions = new Float32Array(count * 3);
    const r = 60;
    for (let i = 0; i < count; i++) {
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
      <pointsMaterial size={0.1} color="#e6e0c8" sizeAttenuation transparent opacity={0.5} />
    </points>
  );
}

function Moon() {
  const ref = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.18;
    if (ref.current) {
      ref.current.position.set(Math.cos(t) * 5.2, Math.sin(t * 0.3) * 0.3, Math.sin(t) * 5.2);
      ref.current.rotation.y += 0.003;
    }
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.42, 24, 24]} />
      <meshStandardMaterial color="#cdc6b6" roughness={0.95} metalness={0.0} />
    </mesh>
  );
}

export default function EarthScene({ localT }: { localT: number }) {
  const earthRef = useRef<THREE.Mesh>(null!);
  const earthMat = useRef<THREE.ShaderMaterial>(null!);
  const atmoMat = useRef<THREE.ShaderMaterial>(null!);
  const outerAtmoMat = useRef<THREE.ShaderMaterial>(null!);
  const group = useRef<THREE.Group>(null!);

  useFrame((state, dt) => {
    if (earthMat.current) earthMat.current.uniforms.uTime.value = state.clock.elapsedTime;
    if (earthRef.current) earthRef.current.rotation.y += dt * 0.04;
    if (group.current) {
      group.current.rotation.y += dt * 0.005;
      group.current.position.z = -0.5 + localT * 0.8;
    }
  });

  return (
    <group ref={group}>
      <StarBackdrop />
      <ambientLight intensity={0.18} />
      <directionalLight position={SUN_DIR.toArray()} intensity={1.6} color="#fff4d6" />

      {/* Earth surface */}
      <mesh
        ref={earthRef}
        onClick={(e) => {
          e.stopPropagation();
          useApp.getState().setInspect({
            world: 'cosmogram',
            subtitle: 'OUR PLANET',
            title: 'Earth',
            body:
              'A spinning ball of iron, silicate, water, and air. Three-quarters of its surface is ocean. The atmosphere — the rim glow you see — is 100 km thick. That is the entire breathable layer protecting every life form ever known.',
            facts: [
              { label: 'Diameter', value: '12 742 km' },
              { label: 'Atmosphere', value: '~ 100 km thick' },
              { label: 'Surface water', value: '71%' },
              { label: 'Magnetic field', value: '~ 25 – 65 µT' },
            ],
          });
        }}
      >
        <sphereGeometry args={[2.0, 96, 96]} />
        <shaderMaterial
          ref={earthMat}
          vertexShader={earthVertex}
          fragmentShader={earthFragment}
          uniforms={{
            uSunDir: { value: SUN_DIR },
            uTime: { value: 0 },
          }}
        />
      </mesh>

      {/* Inner atmosphere — tight rim */}
      <mesh scale={2.06}>
        <sphereGeometry args={[1, 64, 64]} />
        <shaderMaterial
          ref={atmoMat}
          vertexShader={atmosphereVertex}
          fragmentShader={atmosphereFragment}
          uniforms={{
            uColor: { value: new THREE.Color('#86baff') },
            uPower: { value: 3.2 },
          }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Outer atmosphere — wider halo */}
      <mesh scale={2.32}>
        <sphereGeometry args={[1, 48, 48]} />
        <shaderMaterial
          ref={outerAtmoMat}
          vertexShader={atmosphereVertex}
          fragmentShader={atmosphereFragment}
          uniforms={{
            uColor: { value: new THREE.Color('#4b88e0') },
            uPower: { value: 5.5 },
          }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <Moon />
    </group>
  );
}
