// Sun surface shader — domain-warped fbm to suggest convective plasma + bright limb.
export const sunVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const sunFragment = /* glsl */ `
  precision highp float;
  varying vec3 vNormal;
  varying vec3 vPos;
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
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 p = normalize(vPos);
    float t = uTime * 0.05;

    // Domain warp for swirly plasma
    vec3 q = vec3(fbm(p * 2.4 + vec3(t)), fbm(p * 2.4 + vec3(t + 4.1)), fbm(p * 2.4 + vec3(t + 9.2)));
    float n = fbm(p * 3.2 + q * 2.2 + vec3(0.0, t * 1.4, 0.0));

    vec3 hot = vec3(1.0, 0.95, 0.55);   // bright yellow-white
    vec3 mid = vec3(1.0, 0.55, 0.18);   // orange
    vec3 cool = vec3(0.62, 0.18, 0.08); // crimson cells

    vec3 col = mix(cool, mid, smoothstep(0.3, 0.65, n));
    col = mix(col, hot, smoothstep(0.65, 0.95, n));

    // Limb brightening — light up the edge facing the camera so the disc reads as a sun
    float fres = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0), 2.2);
    col += vec3(1.0, 0.6, 0.2) * fres * 0.55;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Soft outer corona — additive shell.
export const coronaVertex = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
export const coronaFragment = /* glsl */ `
  precision highp float;
  varying vec3 vNormal;
  void main() {
    float fres = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0), 3.0);
    vec3 col = mix(vec3(1.0, 0.5, 0.15), vec3(1.0, 0.85, 0.5), fres);
    gl_FragColor = vec4(col, fres * 0.85);
  }
`;
