// Noise that the shaders of the `scream` effect share.
export const NOISE = `
  float hash13(vec3 p) { p = fract(p * vec3(0.1031, 0.1137, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  vec3 hash33(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise3(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
  // x: distance to the nearest seed, y: how far the border is, z: a number of the cell; "near" returns the seed's direction
  vec3 cells(vec3 p, out vec3 near) {
    vec3 i = floor(p), f = fract(p); float one = 8.0, two = 8.0, id = 0.0; near = vec3(0.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z)), o = g + hash33(i + g) * 0.9 - f;
      float d = dot(o, o);
      if (d < one) { two = one; one = d; id = hash13(i + g + 11.0); near = o; } else if (d < two) two = d;
    }
    return vec3(sqrt(one), sqrt(two) - sqrt(one), id);
  }
`;
