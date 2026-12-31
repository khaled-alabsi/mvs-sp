// The air of Grass in the Clocks: a pale brass morning, a green noon, a honey afternoon and a blue hour over soft green downs with single round trees. One low sun lights everything.
import * as THREE from "three";

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

// The dial that she dances on: a round glass of this half width, whose rim is brass. The height of the water on it is 0
export const DIAL = 15.0;

// `airAt`: the sky in a direction, with the downs at its foot; `lightIt` lights a surface; `throughIt`: the light that comes through a thin leaf; `intoAir` lays the haze over it;
// `shadeAt`: the soft shadow of the large things on the ground
export const AIR = `
  uniform vec3 skyTop, skyLow, mistColour, sunColour, cloudColour, sunWay; uniform float time, beat, murk, clouds, stars, wind; uniform vec4 heavy[6];
  vec3 airAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), round_ = atan(w.x, -w.z), toSun = max(dot(w, sunWay), 0.0); vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.70, pow(h, 0.80)));
    colour += sunColour * (0.22 * pow(toSun, 6.0) + 0.45 * pow(toSun, 60.0) + fine * 2.4 * smoothstep(0.99955, 0.99975, toSun));
    if (stars > 0.0) { float up_ = asin(clamp(w.y, 0.0, 1.0)); vec2 at = vec2(round_ * 34.0, up_ * 34.0), cell = floor(at); float own = hash2(cell); vec2 off = fract(at) - 0.5 - 0.6 * (vec2(fract(own * 31.0), fract(own * 57.0)) - 0.5); colour += vec3(1.0, 0.94, 0.84) * stars * smoothstep(0.035 + 0.09 * pow(fract(own * 73.0), 3.0), 0.0, length(off * vec2(cos(up_), 1.0))) * step(0.70, own) * (0.7 + 0.3 * sin(time * 2.0 + own * 90.0)) * smoothstep(0.08, 0.35, h); }
    // long combed clouds, high up, which all run to one point of the horizon
    vec2 on = w.xz / (h + 0.10); float comb = fbm2(vec2(on.x * 0.55 + 0.25 * on.y, on.y * 2.4 + 0.5 * sin(on.x * 0.7)) + vec2(time * 0.012, 3.0)), body = fbm2(on * 0.42 + vec2(time * 0.008, 7.0)), cloud = smoothstep(0.60 - 0.22 * clouds, 0.92 - 0.22 * clouds, comb * 0.55 + body * 0.62) * smoothstep(0.02, 0.20, h);
    colour = mix(colour, cloudColour * (0.78 + 0.22 * comb) + sunColour * 0.40 * pow(toSun, 5.0), cloud * 0.72);
    // four rows of round downs, each paler than the one before it, with hedges and single trees on their backs
    for (int row = 0; row < 4; row++) {
      float r = float(3 - row), way = round_ + r * 1.7, ridge = 0.010 + 0.020 * r + (0.020 + 0.012 * r) * sin(way * (2.1 + r * 0.7)) * 0.6 + 0.020 * noise2(vec2(way * 1.6, r * 5.0)), seat = way * (15.0 - r * 1.5), own = hash2(vec2(floor(seat), r)), tree = step(0.62, own) * sqrt(max(0.0, 1.0 - pow((fract(seat) - 0.5) / (0.10 + 0.16 * fract(own * 9.0)), 2.0))) * (0.013 - 0.0018 * r) * (0.8 + 0.2 * noise2(vec2(way * 260.0, w.y * 500.0)));
      float field = noise2(vec2(way * 5.0 + w.y * 24.0, r * 3.0 + w.y * 40.0)), isTree = step(ridge, w.y); vec3 grass = mix(vec3(0.24, 0.36, 0.13), vec3(0.50, 0.50, 0.20), smoothstep(0.35, 0.65, field)); grass = mix(grass, vec3(0.10, 0.19, 0.08), isTree); vec3 lit_ = grass * (skyLow * 0.60 + sunColour * 0.75 * (0.6 + 0.4 * toSun));
      colour = mix(colour, mix(lit_, mistColour, 0.18 + r * 0.19), smoothstep(ridge + tree + 0.0012, ridge + tree - 0.0012, w.y));
    }
    return colour;
  }
  float shadeAt(vec3 p) { float dark = 1.0; for (int n = 0; n < 6; n++) { vec4 one = heavy[n]; if (one.w <= 0.0) continue; vec2 off = p.xz - one.xy; vec2 run = -normalize(sunWay.xz); float along = clamp(dot(off, run), 0.0, one.z * 2.2), away = length(off - run * along); dark *= 1.0 - 0.50 * smoothstep(one.w * 1.15, one.w * 0.45, away) * smoothstep(one.z * 2.4, one.z * 0.4, along) * smoothstep(one.z, 0.0, p.y); } return dark; }
  vec3 lightIt(vec3 own, vec3 n, vec3 world) { float dark = shadeAt(world); return own * (mix(skyLow, skyTop, 0.4) * (0.42 + 0.26 * n.y) * (0.6 + 0.4 * dark) + sunColour * dark * (0.16 + 1.30 * max(dot(n, sunWay), 0.0)) + vec3(0.16, 0.22, 0.08) * skyLow * max(-n.y, 0.0)); }
  vec3 throughIt(vec3 own, vec3 n, vec3 world) { return own * sunColour * shadeAt(world) * (0.15 + 1.05 * max(-dot(n, sunWay), 0.0)); }
  vec3 intoAir(vec3 colour, vec3 world) { vec3 to = world - cameraPosition; float away = length(to), warm = pow(max(dot(to / max(away, 0.001), sunWay), 0.0), 6.0); return clamp(mix(mistColour + sunColour * 0.25 * warm, colour, exp(-away * murk)), 0.0, 4.0); }`;

// A mirror image shows only where the eye looks through the wet glass
export const THROUGH_GLASS = `
  bool isInGlass(vec3 world) { if (world.y > 0.0 || cameraPosition.y < 0.0) return false; vec2 on = mix(cameraPosition.xz, world.xz, cameraPosition.y / (cameraPosition.y - world.y)); return length(on) < ${(DIAL - 0.55).toFixed(2)}; }`;

export function buildAir() {
  const colour = () => ({value: new THREE.Color(0x888888)}), number = (value) => ({value});

  // `heavy`: the large things that throw a shadow, as (x, z, height, half width)
  return {time: number(0), beat: number(0), murk: number(0.003), clouds: number(0.4), stars: number(0), wind: number(0.5), wild: number(0), wet: number(1), named: number(0), skyTop: colour(), skyLow: colour(), mistColour: colour(), sunColour: colour(), cloudColour: colour(),
    sunWay: {value: new THREE.Vector3(-0.5, 0.35, -0.8).normalize()}, heavy: {value: Array.from({length: 6}, () => new THREE.Vector4(0, 0, 0, 0))}};
}

export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({uniforms: air, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }", fragmentShader: `${NOISE} ${AIR} varying vec3 vWay; void main() { gl_FragColor = vec4(airAt(normalize(vWay), 1.0), 1.0); }`}));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  return mesh;
}
