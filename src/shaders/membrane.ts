// Iridescent cell-membrane shell — view-dependent hue shift, soft fresnel.
export const membraneVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
export const membraneFragment = /* glsl */ `
  precision highp float;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  uniform float uTime;

  // Smooth hue palette — cycles magenta -> cyan -> amber
  vec3 palette(float t) {
    vec3 a = vec3(0.5, 0.5, 0.5);
    vec3 b = vec3(0.5, 0.5, 0.5);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.0, 0.33, 0.67);
    return a + b * cos(6.2831 * (c * t + d));
  }

  void main() {
    float fres = 1.0 - max(dot(normalize(vNormal), vViewDir), 0.0);
    float bands = pow(fres, 1.6);
    vec3 col = palette(bands * 0.7 + uTime * 0.03);
    // Tame the saturation by mixing toward a neutral pearl tone
    col = mix(vec3(0.85, 0.82, 0.78), col, 0.55);
    // Strong rim, mostly invisible interior
    float alpha = pow(fres, 3.2) * 0.62;
    gl_FragColor = vec4(col, alpha);
  }
`;
