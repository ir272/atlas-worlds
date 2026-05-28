// Earth atmosphere — fresnel rim glow on an inverted-normal shell.
export const atmosphereVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
export const atmosphereFragment = /* glsl */ `
  precision highp float;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  uniform vec3 uColor;
  uniform float uPower;
  void main() {
    float f = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), uPower);
    gl_FragColor = vec4(uColor, f);
  }
`;

// Earth surface — procedural noise → land / ocean color, lit by sun direction.
export const earthVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
export const earthFragment = /* glsl */ `
  precision highp float;
  varying vec3 vNormal;
  varying vec3 vPos;
  uniform vec3 uSunDir;
  uniform float uTime;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), u.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), u.x), u.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), u.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), u.x), u.y), u.z);
  }
  float fbm(vec3 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 p = normalize(vPos);
    float continent = fbm(p * 1.6);
    float detail = fbm(p * 5.0) * 0.35;
    float land = continent + detail;

    vec3 ocean = mix(vec3(0.02, 0.07, 0.18), vec3(0.05, 0.18, 0.38), smoothstep(0.35, 0.6, land));
    vec3 coast = vec3(0.85, 0.78, 0.55);
    vec3 forest = vec3(0.08, 0.22, 0.09);
    vec3 mountain = vec3(0.30, 0.27, 0.22);
    vec3 ice = vec3(0.92, 0.95, 0.98);

    vec3 surface = ocean;
    surface = mix(surface, coast, smoothstep(0.58, 0.62, land));
    surface = mix(surface, forest, smoothstep(0.62, 0.70, land));
    surface = mix(surface, mountain, smoothstep(0.78, 0.88, land));

    // Polar ice based on latitude
    float lat = abs(p.y);
    surface = mix(surface, ice, smoothstep(0.78, 0.94, lat) * step(0.4, land + lat * 0.2));

    // Slow drifting cloud layer
    float cloud = smoothstep(0.55, 0.85, fbm(p * 3.8 + vec3(uTime * 0.02, 0.0, 0.0)));
    surface = mix(surface, vec3(1.0), cloud * 0.55);

    // Lighting
    float ndl = max(dot(normalize(vNormal), normalize(uSunDir)), 0.0);
    float terminator = smoothstep(0.0, 0.18, ndl);
    vec3 night = surface * 0.05 + vec3(0.02, 0.015, 0.04);
    vec3 lit = surface * (0.18 + terminator * 1.05);
    vec3 col = mix(night, lit, terminator);

    gl_FragColor = vec4(col, 1.0);
  }
`;
