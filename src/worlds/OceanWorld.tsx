import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '../store';
import { useParamRef } from '../lib/useParam';

const OCEAN_SIZE = 200;

/* ----- GERSTNER WAVE OCEAN ---------------------------------------------- */

const oceanVertex = /* glsl */ `
  uniform float uTime;
  uniform float uAmplitude;
  uniform float uWind;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vHeight;

  // Sum of Gerstner waves — direction, frequency, phase, steepness baked in.
  vec3 gerstner(vec3 p, vec2 dir, float freq, float steep, float phase, float t) {
    float w = dot(dir, p.xz) * freq + phase * t;
    float a = (1.0 / freq) * steep;
    vec3 result;
    result.x = -dir.x * a * sin(w);
    result.z = -dir.y * a * sin(w);
    result.y = a * cos(w);
    return result;
  }

  void main() {
    vec3 p = position;
    float amp = uAmplitude * mix(0.6, 2.0, uWind * 0.5);
    vec3 offset = vec3(0.0);
    offset += gerstner(p, normalize(vec2(1.0, 0.6)), 0.16, 0.16 * amp, 0.9, uTime);
    offset += gerstner(p, normalize(vec2(0.7, -0.7)), 0.27, 0.12 * amp, 1.1, uTime);
    offset += gerstner(p, normalize(vec2(-0.3, 1.0)), 0.42, 0.08 * amp, 1.6, uTime);
    offset += gerstner(p, normalize(vec2(-1.0, -0.2)), 0.85, 0.04 * amp, 2.5, uTime);
    offset += gerstner(p, normalize(vec2(0.2, 0.4)), 1.7, 0.02 * amp, 4.1, uTime);

    p.y += offset.y;
    p.x += offset.x;
    p.z += offset.z;

    // Approximate normal by neighbour finite differences
    float dx = gerstner(position + vec3(0.5, 0.0, 0.0), normalize(vec2(1.0, 0.6)), 0.16, 0.16 * amp, 0.9, uTime).y - offset.y;
    float dz = gerstner(position + vec3(0.0, 0.0, 0.5), normalize(vec2(1.0, 0.6)), 0.16, 0.16 * amp, 0.9, uTime).y - offset.y;
    vec3 n = normalize(vec3(-dx * 2.0, 1.0, -dz * 2.0));

    vWorldPos = (modelMatrix * vec4(p, 1.0)).xyz;
    vNormal = normalMatrix * n;
    vHeight = offset.y;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const oceanFragment = /* glsl */ `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vHeight;
  uniform float uTime;
  uniform float uDay;
  uniform vec3 uSunDir;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    // Day -> palette
    vec3 deep = mix(vec3(0.0, 0.06, 0.12), vec3(0.01, 0.10, 0.25), uDay);
    vec3 shallow = mix(vec3(0.05, 0.20, 0.40), vec3(0.10, 0.45, 0.60), uDay);
    vec3 base = mix(deep, shallow, smoothstep(-0.5, 1.2, vHeight));

    // Specular sun reflection
    vec3 h = normalize(uSunDir + viewDir);
    float spec = pow(max(dot(n, h), 0.0), 64.0);
    vec3 sunCol = mix(vec3(1.0, 0.55, 0.3), vec3(1.0, 0.95, 0.85), smoothstep(0.2, 0.6, uDay));
    base += sunCol * spec * (0.8 + uDay * 0.3);

    // Fresnel rim — more reflective at glancing angles
    float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
    vec3 sky = mix(vec3(0.04, 0.04, 0.08), vec3(0.55, 0.7, 0.95), uDay);
    base = mix(base, sky, fres * 0.7);

    // Foam at peaks
    float foam = smoothstep(0.55, 0.95, vHeight);
    base = mix(base, vec3(0.92, 0.92, 0.9), foam * 0.8);

    gl_FragColor = vec4(base, 1.0);
  }
`;

function Ocean() {
  const matRef = useRef<THREE.ShaderMaterial>(null!);
  const ampRef = useParamRef('ocean', 'waveAmplitude', 0.55);
  const windRef = useParamRef('ocean', 'windSpeed', 0.7);
  const dayRef = useParamRef('ocean', 'dayTime', 0.4);

  useFrame((state) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
      matRef.current.uniforms.uAmplitude.value = ampRef.current;
      matRef.current.uniforms.uWind.value = windRef.current;
      matRef.current.uniforms.uDay.value = dayRef.current;
      // Sun direction follows time of day — rises east, sets west
      const angle = (dayRef.current - 0.25) * Math.PI * 2;
      matRef.current.uniforms.uSunDir.value.set(Math.cos(angle), Math.max(0.1, Math.sin(angle)), 0.4).normalize();
    }
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
      <planeGeometry args={[OCEAN_SIZE, OCEAN_SIZE, 256, 256]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={oceanVertex}
        fragmentShader={oceanFragment}
        uniforms={{
          uTime: { value: 0 },
          uAmplitude: { value: 0.55 },
          uWind: { value: 0.7 },
          uDay: { value: 0.4 },
          uSunDir: { value: new THREE.Vector3(0.6, 0.3, 0.4).normalize() },
        }}
      />
    </mesh>
  );
}

/* ----- SKY (gradient sphere shader) ------------------------------------- */

function Sky() {
  const matRef = useRef<THREE.ShaderMaterial>(null!);
  const dayRef = useParamRef('ocean', 'dayTime', 0.4);
  useFrame(() => {
    if (matRef.current) {
      matRef.current.uniforms.uDay.value = dayRef.current;
    }
  });
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[180, 32, 16]} />
      <shaderMaterial
        ref={matRef}
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={{ uDay: { value: 0.4 } }}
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
          uniform float uDay;
          void main() {
            float h = normalize(vPos).y;
            // Day palette
            vec3 zenithDay = vec3(0.18, 0.42, 0.68);
            vec3 horizonDay = vec3(0.85, 0.78, 0.62);
            // Night palette
            vec3 zenithNight = vec3(0.01, 0.02, 0.06);
            vec3 horizonNight = vec3(0.10, 0.08, 0.22);
            // Sunset blend
            float sunset = 1.0 - smoothstep(0.18, 0.32, uDay) * smoothstep(0.85, 0.65, uDay);
            vec3 zenith = mix(zenithNight, zenithDay, smoothstep(0.2, 0.45, uDay));
            vec3 horizon = mix(horizonNight, horizonDay, smoothstep(0.2, 0.45, uDay));
            // Sunset tint
            horizon = mix(horizon, vec3(1.0, 0.35, 0.18), pow(sunset, 4.0) * smoothstep(0.05, 0.3, uDay) * smoothstep(0.9, 0.6, uDay));
            float t = pow(max(h, 0.0), 0.6);
            gl_FragColor = vec4(mix(horizon, zenith, t), 1.0);
          }
        `}
      />
    </mesh>
  );
}

/* ----- SUN/MOON DISC --------------------------------------------------- */

function SunDisc({ onPick }: { onPick: () => void }) {
  const ref = useRef<THREE.Mesh>(null!);
  const dayRef = useParamRef('ocean', 'dayTime', 0.4);
  useFrame(() => {
    if (!ref.current) return;
    const angle = (dayRef.current - 0.25) * Math.PI * 2;
    const r = 100;
    ref.current.position.set(Math.cos(angle) * r, Math.max(-15, Math.sin(angle) * r), -40);
    const isNight = dayRef.current < 0.22 || dayRef.current > 0.78;
    const mat = ref.current.material as THREE.MeshBasicMaterial;
    mat.color.set(isNight ? '#e6e9f0' : '#ffe9b3');
  });
  return (
    <mesh
      ref={ref}
      onClick={(e) => {
        e.stopPropagation();
        onPick();
      }}
    >
      <sphereGeometry args={[6, 32, 32]} />
      <meshBasicMaterial color="#ffe9b3" toneMapped={false} />
    </mesh>
  );
}

/* ----- WHALE (animated) ------------------------------------------------ */

function Whale({ onPick }: { onPick: () => void }) {
  const group = useRef<THREE.Group>(null!);
  const tailRef = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (group.current) {
      const r = 28;
      group.current.position.set(Math.cos(t * 0.08) * r, Math.sin(t * 0.4) * 0.6 - 1.4, Math.sin(t * 0.08) * r - 12);
      group.current.rotation.y = -t * 0.08 + Math.PI / 2;
    }
    if (tailRef.current) {
      tailRef.current.rotation.x = Math.sin(t * 1.4) * 0.35;
    }
  });
  return (
    <group
      ref={group}
      onClick={(e) => {
        e.stopPropagation();
        onPick();
      }}
    >
      {/* Body */}
      <mesh>
        <sphereGeometry args={[1.4, 24, 16]} />
        <meshStandardMaterial color="#1a2638" roughness={0.6} />
      </mesh>
      {/* Body elongated */}
      <mesh scale={[3.2, 1, 1]} position={[1.0, 0, 0]}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial color="#1a2638" roughness={0.6} />
      </mesh>
      {/* Tail stalk */}
      <mesh ref={tailRef} position={[3.4, 0, 0]}>
        <coneGeometry args={[0.5, 1.6, 12]} />
        <meshStandardMaterial color="#162032" roughness={0.7} />
      </mesh>
      {/* Tail fluke */}
      <mesh position={[3.6, 0.4, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.18, 1.4, 8]} />
        <meshStandardMaterial color="#0d1422" />
      </mesh>
      {/* Pectoral fin */}
      <mesh position={[0.4, -0.4, 0.9]} rotation={[0, 0, 0.6]}>
        <coneGeometry args={[0.18, 1.2, 8]} />
        <meshStandardMaterial color="#0d1422" />
      </mesh>
      {/* Eye */}
      <mesh position={[-0.9, 0.3, 0.9]}>
        <sphereGeometry args={[0.07, 8, 8]} />
        <meshBasicMaterial color="#000" />
      </mesh>
    </group>
  );
}

/* ----- CAMERA ----------------------------------------------------------- */

function OceanCamera() {
  const { camera } = useThree();
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.04;
    camera.position.set(Math.sin(t) * 4, 4.5, 18 + Math.cos(t) * 2);
    camera.lookAt(0, 1.5, 0);
  });
  return null;
}

/* ----- WORLD ROOT ------------------------------------------------------ */

export default function OceanWorld() {
  const setInspect = useApp((s) => s.setInspect);

  return (
    <Canvas
      style={{ position: 'fixed', inset: 0 }}
      dpr={[1, 2]}
      camera={{ position: [0, 4.5, 18], fov: 55, near: 0.1, far: 400 }}
      gl={{ antialias: true }}
    >
      <fog attach="fog" args={['#0d1a2a', 60, 180]} />
      <ambientLight intensity={0.35} color="#a8c0d4" />
      <directionalLight intensity={1.2} position={[5, 8, 2]} color="#fff5d6" />
      <Sky />
      <SunDisc
        onPick={() =>
          setInspect({
            world: 'ocean',
            subtitle: 'CELESTIAL',
            title: 'The sun (or moon)',
            body:
              'Move the hour slider to send the sun across the sky. The reflection on the wave crests is recalculated every frame from the half-vector between camera and sun direction — a single line of math in the fragment shader.',
            facts: [
              { label: 'Shader path', value: 'Blinn-Phong specular' },
              { label: 'Sun travel', value: 'one revolution per hour-slider cycle' },
              { label: 'Atmospheric blend', value: 'horizon → zenith gradient + sunset tint' },
            ],
          })
        }
      />
      <Ocean />
      <Whale
        onPick={() =>
          setInspect({
            world: 'ocean',
            subtitle: 'CETACEAN',
            title: 'Blue whale',
            body:
              'The largest animal that has ever lived on Earth — bigger than any known dinosaur. Their songs travel for over a thousand kilometres through the open ocean. They eat almost exclusively krill, filtered from sea water through baleen plates.',
            facts: [
              { label: 'Length', value: 'up to 30 m' },
              { label: 'Mass', value: 'up to 180 tonnes' },
              { label: 'Heart rate', value: '2 bpm at depth' },
              { label: 'Vocal range', value: '10-40 Hz' },
            ],
          })
        }
      />

      {/* Invisible click-target plane for wave inspection */}
      <mesh
        position={[0, 0.5, 5]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setInspect({
            world: 'ocean',
            subtitle: 'WAVES',
            title: 'A Gerstner wave field',
            body:
              'These waves are not images — every vertex is repositioned on the GPU each frame by a sum of five Gerstner waves. Each wave is described by a direction, frequency, and steepness. Tune the swell and watch the geometry itself stretch and crest.',
            facts: [
              { label: 'Wave count', value: '5 superposed' },
              { label: 'Mesh resolution', value: '256 × 256 vertices' },
              { label: 'Foam threshold', value: 'crest height > 0.55' },
            ],
          });
        }}
      >
        <planeGeometry args={[8, 8]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      <OceanCamera />
    </Canvas>
  );
}
