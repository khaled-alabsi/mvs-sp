// The air of The Mountain Turns in Its Sleep: blue snow light before dawn, a grey green morning full of mist, golden larches at noon and a red gold sunrise over rows of far peaks. The
// valley lies under a sea of mist that rises and sinks with the giant's breath. `shadow`: up to which height the giant's own shadow lies; above it the sun is on the rock.
import * as THREE from "three";

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

// `airAt`: the sky in a direction, with three rows of peaks at its foot; `lightIt` lights a surface; `throughIt`: the light that comes through a thin leaf; `intoAir` lays the haze and the sea
// of mist over it; `sunOn`: whether the sun reaches a height
export const AIR = `
  uniform vec3 skyTop, skyLow, mistColour, cloudColour, sunColour, sunWay; uniform float time, beat, murk, clouds, stars, wind, shadow, mistHigh, mistMuch, disc, snow;
  float peakAt(float way, float r) { float one = 1.0 - abs(noise2(vec2(way * 1.35, r * 9.0 + 2.0)) * 2.0 - 1.0), two = 1.0 - abs(noise2(vec2(way * 3.1 + 4.0, r * 5.0 + 7.0)) * 2.0 - 1.0), three = noise2(vec2(way * 9.0, r * 3.0)), four = noise2(vec2(way * 31.0, r * 3.0 + 1.0)) * 0.6 + 0.4 * noise2(vec2(way * 83.0, r * 3.0 + 2.0)); return 0.012 + (0.030 + 0.030 * r) * (one * one * 1.25 + 0.42 * two + 0.14 * three + (0.05 + 0.09 * one * one) * four); }
  vec3 airAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), round_ = atan(w.x, -w.z), toSun = max(dot(w, sunWay), 0.0); vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.72, pow(h, 0.78)));
    colour += sunColour * (0.22 * pow(toSun, 5.0) + 0.40 * pow(toSun, 50.0)) + mix(sunColour, vec3(1.0, 0.95, 0.80), 0.6) * disc * (0.55 * pow(toSun, 420.0) + 0.9 * pow(toSun, 2600.0));
    if (stars > 0.0) { float up_ = asin(clamp(w.y, 0.0, 1.0)); vec2 at = vec2(round_ * 36.0, up_ * 36.0), cell = floor(at); float own = hash2(cell); vec2 off = fract(at) - 0.5 - 0.6 * (vec2(fract(own * 31.0), fract(own * 57.0)) - 0.5); colour += vec3(0.90, 0.95, 1.0) * stars * smoothstep(0.035 + 0.08 * pow(fract(own * 73.0), 3.0), 0.0, length(off * vec2(cos(up_), 1.0))) * step(0.66, own) * (0.7 + 0.3 * sin(time * 1.7 + own * 90.0)) * smoothstep(0.05, 0.30, h); }
    // the sun itself: a small round that is never darker than its sky
    float round2 = smoothstep(0.99930, 0.99945, toSun); colour = mix(colour, max(colour, vec3(2.6, 2.4, 1.9)), round2 * disc * fine);
    // thin clouds in long rows
    vec2 q = vec2(round_ * 1.5 + time * 0.003, h * 7.0); float heap = fbm2(q * vec2(1.4, 1.7) + 4.0) * 0.68 + fbm2(q * vec2(5.0, 4.6) + 9.0) * 0.32, cover = smoothstep(0.62 - 0.20 * clouds, 0.80 - 0.20 * clouds, heap) * smoothstep(0.06, 0.18, h) * smoothstep(0.98, 0.35, h); colour = mix(colour, cloudColour * (0.80 + 0.20 * heap) + sunColour * (0.15 + 0.75 * pow(toSun, 4.0)), cover * 0.72);
    // far peaks: snow on the side that looks at the light, blue rock on the other, and mist at their feet
    for (int row = 0; row < 3; row++) {
      float r = float(2 - row), way = round_ * (1.9 + 0.35 * r) + r * 5.1, ridge = peakAt(way, r), lean = (peakAt(way + 0.06, r) - peakAt(way - 0.06, r)) * 9.0;
      // ribs of rock and gullies run down both flanks, each size finer than the last
      vec2 rib = vec2(way * 15.0 + 1.6 * noise2(vec2(way * 5.0, w.y * 40.0)), w.y * 34.0 + r * 7.0); float fold = 0.50 * noise2(rib) + 0.30 * noise2(rib * vec2(2.7, 2.2) + 5.0) + 0.20 * noise2(rib * vec2(7.1, 4.6) + 9.0); fold = clamp(0.5 + 1.7 * (fold - 0.5), 0.0, 1.0); float side_ = clamp(0.5 + lean * -sign(sunWay.x + 0.001) * 0.9 + 0.80 * (fold - 0.5), 0.0, 1.0);
      vec3 rock = mix(vec3(0.16, 0.19, 0.25), vec3(0.34, 0.35, 0.38), fold), white = vec3(0.86, 0.90, 0.96); vec3 own = mix(rock, white, smoothstep(0.42 - 0.30 * snow, 0.62 - 0.30 * snow, side_ * 0.6 + 0.55 * w.y / max(ridge, 0.01) - 0.15 * fold)); vec3 lit_ = own * (mix(skyLow, skyTop, 0.5) * 0.72 + sunColour * (0.10 + 0.75 * side_));
      colour = mix(colour, mix(lit_, mistColour, 0.30 + 0.17 * r + 0.45 * smoothstep(0.030, 0.0, w.y)), smoothstep(ridge + 0.0009, ridge - 0.0009, w.y));
    }
    return colour;
  }
  float sunOn(vec3 p) { return smoothstep(shadow - 7.0, shadow + 7.0, p.y + 6.0 * (noise2(p.xz * 0.05) - 0.5)); }
  vec3 lightIt(vec3 own, vec3 n, vec3 world) { return own * (mix(skyLow, skyTop, 0.45 + 0.35 * n.y) * (0.50 + 0.28 * n.y) + sunColour * sunOn(world) * (0.10 + 1.25 * max(dot(n, sunWay), 0.0)) + mistColour * 0.10 * max(-n.y, 0.0)); }
  vec3 throughIt(vec3 own, vec3 n, vec3 world) { return own * sunColour * sunOn(world) * (0.14 + 1.0 * max(-dot(n, sunWay), 0.0)); }
  vec3 intoAir(vec3 colour, vec3 world) {
    vec3 to = world - cameraPosition; float away = length(to), warm = pow(max(dot(to / max(away, 0.001), sunWay), 0.0), 6.0); vec3 air_ = mistColour + sunColour * 0.22 * warm; colour = mix(air_, colour, exp(-away * murk));
    // the sea of mist: thick below its surface, and only away from the open hand
    float from = length(world.xz), top = mistHigh + 5.0 * (fbm2(world.xz * 0.022 + vec2(time * 0.018, -time * 0.007)) - 0.5) * 2.0; top = min(top, mix(-2.8, top, smoothstep(40.0, 74.0, from))); float deep = smoothstep(top + 3.0, top - 7.0, world.y) * smoothstep(26.0, 40.0, from) * mistMuch; return clamp(mix(colour, air_ * (0.92 + 0.16 * noise2(world.xz * 0.06 - time * 0.03)), deep * 0.94), 0.0, 4.0); }`;

export function buildAir() {
  const colour = () => ({value: new THREE.Color(0x888888)}), number = (value) => ({value});

  // `turned`: from lying on his side (0) to rolled over (1); `breathing`: how far his chest is lifted; `gold`: seconds since the first larch turned golden; `named`: how white the letters are
  return {time: number(0), beat: number(0), murk: number(0.003), clouds: number(0.4), stars: number(0), wind: number(0.5), shadow: number(30), mistHigh: number(0), mistMuch: number(1), disc: number(0), snow: number(0.8), turned: number(0), breathing: number(0), gold: number(-100), named: number(0),
    skyTop: colour(), skyLow: colour(), mistColour: colour(), cloudColour: colour(), sunColour: colour(), sunWay: {value: new THREE.Vector3(-0.1, 0.36, -0.93).normalize()}, landHigh: {value: null}, landSlope: {value: null}, letters: {value: null}};
}

export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 32), new THREE.ShaderMaterial({uniforms: air, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }", fragmentShader: `${NOISE} ${AIR} varying vec3 vWay; void main() { gl_FragColor = vec4(airAt(normalize(vWay), 1.0), 1.0); }`}));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  return mesh;
}
