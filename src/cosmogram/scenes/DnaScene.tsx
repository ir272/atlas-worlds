import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../../store';

const HELIX_TURNS = 3.5;
const HELIX_HEIGHT = 8;
const HELIX_RADIUS = 0.9;
const RUNGS = 36;

function helixCurve(offsetPhase: number) {
  const pts: THREE.Vector3[] = [];
  const segments = 256;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = (t - 0.5) * HELIX_HEIGHT;
    const theta = t * Math.PI * 2 * HELIX_TURNS + offsetPhase;
    pts.push(new THREE.Vector3(Math.cos(theta) * HELIX_RADIUS, y, Math.sin(theta) * HELIX_RADIUS));
  }
  return new THREE.CatmullRomCurve3(pts);
}

const BASE_COLORS = [
  new THREE.Color('#ffb09a'), // A — soft coral
  new THREE.Color('#9be8d6'), // T — pale teal
  new THREE.Color('#ffd28a'), // G — soft gold
  new THREE.Color('#bca6ff'), // C — soft violet
];

function BasePairs() {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorAttr = useMemo(() => {
    const colors = new Float32Array(RUNGS * 3);
    for (let i = 0; i < RUNGS; i++) {
      const pair = Math.floor(Math.random() * 4);
      const c = BASE_COLORS[pair];
      colors[i * 3 + 0] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    return new THREE.InstancedBufferAttribute(colors, 3);
  }, []);

  useMemo(() => {
    if (!ref.current) return;
  }, []);

  useFrame(() => {
    if (!ref.current) return;
    for (let i = 0; i < RUNGS; i++) {
      const t = i / (RUNGS - 1);
      const y = (t - 0.5) * HELIX_HEIGHT;
      const theta = t * Math.PI * 2 * HELIX_TURNS;
      // Place at midpoint between the two backbones (the second backbone is at theta + PI)
      dummy.position.set(0, y, 0);
      // Cylinder geometry is tall along Y. We want it horizontal between the two backbones,
      // rotating around Y by theta to align with the helix phase. Rotate Z by 90deg to lay it
      // on its side, *then* yaw by theta. Order: rotation.set(x, y, z) applies as XYZ Euler,
      // so we put the lay-down on Z and the yaw on Y.
      dummy.rotation.set(0, theta, Math.PI / 2);
      // After Z=π/2 rotation the geometry's local Y points along world X. Scale Y to be long,
      // X and Z stay thin (rung radius).
      dummy.scale.set(0.085, HELIX_RADIUS * 2 - 0.18, 0.085);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    // Apply colors only once
    if (!(ref.current.geometry as THREE.InstancedBufferGeometry).getAttribute('color')) {
      ref.current.geometry.setAttribute('color', colorAttr);
    }
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, RUNGS]}>
      <cylinderGeometry args={[0.5, 0.5, 1, 14]} />
      <meshBasicMaterial vertexColors toneMapped={false} />
    </instancedMesh>
  );
}

function Backbone({ offset, color }: { offset: number; color: string }) {
  const geom = useMemo(() => {
    const curve = helixCurve(offset);
    return new THREE.TubeGeometry(curve, 256, 0.1, 14, false);
  }, [offset]);
  return (
    <mesh geometry={geom}>
      <meshStandardMaterial color={color} metalness={0.4} roughness={0.35} />
    </mesh>
  );
}

function SugarBeads({ offset, color }: { offset: number; color: string }) {
  // Small spheres at each base-pair attachment for visual richness
  const ref = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    if (!ref.current) return;
    for (let i = 0; i < RUNGS; i++) {
      const t = i / (RUNGS - 1);
      const y = (t - 0.5) * HELIX_HEIGHT;
      const theta = t * Math.PI * 2 * HELIX_TURNS + offset;
      dummy.position.set(Math.cos(theta) * HELIX_RADIUS, y, Math.sin(theta) * HELIX_RADIUS);
      dummy.scale.setScalar(0.16);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, RUNGS]}>
      <sphereGeometry args={[1, 16, 16]} />
      <meshStandardMaterial color={color} metalness={0.3} roughness={0.4} emissive={color} emissiveIntensity={0.18} />
    </instancedMesh>
  );
}

function StarBackdrop() {
  const points = useMemo(() => {
    const count = 700;
    const positions = new Float32Array(count * 3);
    const r = 40;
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
      <pointsMaterial size={0.05} color="#d4cab4" transparent opacity={0.5} />
    </points>
  );
}

export default function DnaScene({ localT }: { localT: number }) {
  const group = useRef<THREE.Group>(null!);
  useFrame((_state, dt) => {
    if (group.current) {
      group.current.rotation.y += dt * 0.2;
      group.current.position.y = -localT * 0.4;
    }
  });

  return (
    <group ref={group}>
      <StarBackdrop />
      <ambientLight intensity={0.35} />
      <pointLight position={[5, 3, 6]} intensity={1.6} color="#ffe7c2" />
      <pointLight position={[-4, -4, -3]} intensity={1.0} color="#88a8ff" />

      <Backbone offset={0} color="#5b9eff" />
      <Backbone offset={Math.PI} color="#ff8fb5" />
      <SugarBeads offset={0} color="#88c4ff" />
      <SugarBeads offset={Math.PI} color="#ffb5d1" />
      <BasePairs />

      {/* Click target — invisible cylinder wraps the helix */}
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          useApp.getState().setInspect({
            world: 'cosmogram',
            subtitle: 'DOUBLE HELIX',
            title: 'DNA — deoxyribonucleic acid',
            body:
              'Two sugar-phosphate backbones, antiparallel, wound into a right-handed helix and held together by base pairs: adenine with thymine, guanine with cytosine. The information density is around two bits per base pair — and the entire human genome fits in less than a gram of material.',
            facts: [
              { label: 'Width', value: '2 nm' },
              { label: 'Pitch', value: '3.4 nm per turn' },
              { label: 'Base pairs per turn', value: '~ 10.5' },
              { label: 'Genome size (human)', value: '3.2 × 10⁹ bp' },
            ],
          });
        }}
      >
        <cylinderGeometry args={[1.4, 1.4, 9, 12, 1, true]} />
        <meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
