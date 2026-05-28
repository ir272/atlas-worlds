export const galaxyCoreVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const galaxyCoreFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uColorHot;
  uniform vec3 uColorWarm;
  uniform vec3 uColorOuter;

  // 2D hash + value noise — cheap, good enough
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
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 uv = vUv - 0.5;
    float r = length(uv) * 2.0;

    // Core radial gradient
    float core = smoothstep(1.0, 0.0, r);
    core = pow(core, 2.2);

    // Soft halo
    float halo = smoothstep(1.0, 0.4, r) * 0.4;
    halo *= halo;

    // Animated dust / spiral hint
    float angle = atan(uv.y, uv.x);
    float spiral = sin(angle * 2.0 + log(max(r, 0.04)) * 6.0 + uTime * 0.06);
    float dust = fbm(uv * 6.0 + vec2(uTime * 0.03, 0.0));
    dust = dust * 0.6 + 0.4;

    float brightness = core + halo * dust;
    brightness *= mix(0.85, 1.15, 0.5 + 0.5 * spiral);

    // Color ramp: hot core -> warm mid -> outer cool
    vec3 col = mix(uColorOuter, uColorWarm, smoothstep(0.0, 0.4, brightness));
    col = mix(col, uColorHot, smoothstep(0.5, 1.2, brightness));

    float alpha = smoothstep(1.0, 0.0, r);
    alpha *= alpha;
    gl_FragColor = vec4(col * brightness, alpha);
  }
`;
