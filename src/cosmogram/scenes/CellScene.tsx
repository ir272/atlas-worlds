import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { membraneFragment, membraneVertex } from '../shaders/membrane';
import { useApp } from '../../store';

const MITOCHONDRIA_COUNT = 14;

function generateMitochondriaTransforms() {
  const arr: { pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3; phase: number }[] = [];
  for (let i = 0; i < MITOCHONDRIA_COUNT; i++) {
    // Distribute around the cell volume, avoiding nucleus
    let pos: THREE.Vector3;
    let radius;
    do {
      pos = new THREE.Vector3(
        (Math.random() - 0.5) * 5.4,
        (Math.random() - 0.5) * 5.4,
        (Math.random() - 0.5) * 5.4,
      );
      radius = pos.length();
    } while (radius < 1.3 || radius > 3.0);

    arr.push({
      pos,
      rot: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI),
      scale: new THREE.Vector3(
        0.11 + Math.random() * 0.05,
        0.28 + Math.random() * 0.1,
        0.11 + Math.random() * 0.05,
      ),
      phase: Math.random() * Math.PI * 2,
    });
  }
  return arr;
}

function Mitochondria() {
  const transforms = useMemo(generateMitochondriaTransforms, []);
  const refs = useRef<THREE.Mesh[]>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    refs.current.forEach((mesh, i) => {
      if (!mesh) return;
      const m = transforms[i];
      mesh.position.set(
        m.pos.x + Math.sin(t * 0.4 + m.phase) * 0.06,
        m.pos.y + Math.cos(t * 0.5 + m.phase * 1.2) * 0.06,
        m.pos.z + Math.sin(t * 0.45 + m.phase * 0.7) * 0.06,
      );
      mesh.rotation.x = m.rot.x + Math.sin(t * 0.3 + m.phase) * 0.1;
      mesh.rotation.y = m.rot.y + t * 0.05;
    });
  });
  return (
    <>
      {transforms.map((m, i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) refs.current[i] = el;
          }}
          position={m.pos}
          rotation={m.rot}
          scale={m.scale}
        >
          <capsuleGeometry args={[1, 0.8, 8, 16]} />
          <meshStandardMaterial
            color="#c25a3a"
            emissive="#5b1206"
            emissiveIntensity={0.55}
            roughness={0.6}
            metalness={0.05}
          />
        </mesh>
      ))}
    </>
  );
}

function ERTubes() {
  // A few catmull-rom tube curves to suggest endoplasmic reticulum
  const tubes = useMemo(() => {
    const result: THREE.TubeGeometry[] = [];
    for (let t = 0; t < 5; t++) {
      const pts: THREE.Vector3[] = [];
      let pos = new THREE.Vector3((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      pts.push(pos.clone().multiplyScalar(1.3));
      for (let i = 0; i < 10; i++) {
        pos.add(dir.clone().multiplyScalar(0.45));
        // turn the direction a bit
        dir.x += (Math.random() - 0.5) * 0.5;
        dir.y += (Math.random() - 0.5) * 0.5;
        dir.z += (Math.random() - 0.5) * 0.5;
        dir.normalize();
        // keep within bounds
        if (pos.length() > 2.6) pos.multiplyScalar(2.4 / pos.length());
        pts.push(pos.clone());
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      result.push(new THREE.TubeGeometry(curve, 64, 0.05, 8, false));
    }
    return result;
  }, []);
  return (
    <>
      {tubes.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial
            color="#dfa1ff"
            emissive="#6e2a99"
            emissiveIntensity={0.35}
            roughness={0.45}
            metalness={0.1}
          />
        </mesh>
      ))}
    </>
  );
}

function FloatingMolecules() {
  // Small floating dots to suggest cytoplasm activity
  const count = 220;
  const refs = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const initial = useMemo(() => {
    return new Array(count).fill(null).map(() => ({
      pos: new THREE.Vector3(
        (Math.random() - 0.5) * 5.6,
        (Math.random() - 0.5) * 5.6,
        (Math.random() - 0.5) * 5.6,
      ),
      phase: Math.random() * Math.PI * 2,
      drift: 0.15 + Math.random() * 0.2,
    }));
  }, []);

  useFrame((state) => {
    if (!refs.current) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const m = initial[i];
      dummy.position.set(
        m.pos.x + Math.sin(t * m.drift + m.phase) * 0.18,
        m.pos.y + Math.cos(t * m.drift * 1.2 + m.phase) * 0.18,
        m.pos.z + Math.sin(t * m.drift * 0.8 + m.phase * 1.3) * 0.18,
      );
      dummy.scale.setScalar(0.035 + Math.sin(t * 1.5 + m.phase) * 0.005);
      dummy.updateMatrix();
      refs.current.setMatrixAt(i, dummy.matrix);
    }
    refs.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={refs} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color="#ffd28a" transparent opacity={0.75} />
    </instancedMesh>
  );
}

export default function CellScene({ localT }: { localT: number }) {
  const membraneMat = useRef<THREE.ShaderMaterial>(null!);
  const group = useRef<THREE.Group>(null!);
  const nucleus = useRef<THREE.Mesh>(null!);

  useFrame((state, dt) => {
    if (membraneMat.current) membraneMat.current.uniforms.uTime.value = state.clock.elapsedTime;
    if (group.current) {
      group.current.rotation.y += dt * 0.06;
      group.current.rotation.x = 0.15 + Math.sin(state.clock.elapsedTime * 0.15) * 0.04;
    }
    if (nucleus.current) {
      nucleus.current.rotation.y -= dt * 0.05;
      nucleus.current.scale.setScalar(1 + Math.sin(state.clock.elapsedTime * 0.6) * 0.012);
    }
  });

  return (
    <group ref={group} scale={1 + localT * 0.05}>
      <ambientLight intensity={0.45} color="#ffe7d0" />
      <directionalLight position={[5, 6, 8]} intensity={1.2} color="#fff0d6" />
      <pointLight position={[-4, -2, -5]} intensity={0.55} color="#88aaff" />
      <pointLight position={[3, -3, 3]} intensity={0.4} color="#ffaa88" />

      {/* Outer membrane — iridescent shell. FrontSide only so we don't double-render the rim. */}
      <mesh>
        <sphereGeometry args={[3.0, 96, 96]} />
        <shaderMaterial
          ref={membraneMat}
          vertexShader={membraneVertex}
          fragmentShader={membraneFragment}
          uniforms={{ uTime: { value: 0 } }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Nucleus */}
      <mesh
        ref={nucleus}
        onClick={(e) => {
          e.stopPropagation();
          useApp.getState().setInspect({
            world: 'cosmogram',
            subtitle: 'NUCLEUS',
            title: 'The library of the cell',
            body:
              'Inside this sphere, two metres of double-stranded DNA are coiled into 46 chromosomes. The total instruction set for building a human is 3 billion base pairs long. The same instructions sit in every nucleus of every cell in your body — over 30 trillion copies.',
            facts: [
              { label: 'Diameter', value: '~ 6 µm' },
              { label: 'DNA length', value: '~ 2 metres uncoiled' },
              { label: 'Chromosomes', value: '46 (human)' },
              { label: 'Base pairs', value: '~ 3 × 10⁹' },
            ],
          });
        }}
      >
        <sphereGeometry args={[1.0, 48, 48]} />
        <meshStandardMaterial
          color="#3a2b6a"
          emissive="#6038a8"
          emissiveIntensity={0.45}
          roughness={0.55}
          metalness={0.05}
        />
      </mesh>
      {/* Nucleolus */}
      <mesh position={[0.3, 0.1, 0.2]}>
        <sphereGeometry args={[0.32, 24, 24]} />
        <meshStandardMaterial
          color="#ffd28a"
          emissive="#ff7340"
          emissiveIntensity={0.7}
          roughness={0.4}
        />
      </mesh>

      <Mitochondria />
      <ERTubes />
      <FloatingMolecules />
    </group>
  );
}
