// The air of Old Carousel, Slow Stars: a faded green evening, deep blue night with stars that turn slowly round one point and draw short trails, rose dust as on Mars, and a pale morning.
// `lanternAt`: where the one old lantern hangs, and how brightly it burns. `spin` is how far the carousel has turned; `lamps` how brightly its bulbs burn; `roof` how far its cloth has opened (0 shut, 1 open).
import * as THREE from "three";

export const FLOOR = 33;                                       // the radius of the carousel's round floor
export const RIM = 17.4;                                      // how high the edge of its roof lies

export const NOISE = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return noise2(p) * 0.52 + noise2(p * 2.07 + 3.7) * 0.27 + noise2(p * 4.3 + 9.1) * 0.14 + noise2(p * 8.9 + 1.3) * 0.07; }`;

// Takes a point or a way from the carousel's own measure into the world: everything on it turns together
export const TURNED = "uniform float spin; vec2 withCarousel(vec2 p) { float c = cos(spin), s = sin(spin); return vec2(c * p.x + s * p.y, -s * p.x + c * p.y); }";

// `airAt`: the sky in a direction; `lightIt` lights a surface by the sky, by the low sun (under the roof hardly) and by the ring of bulbs; `throughIt`: the light through a thin leaf;
// `intoAir`: haze; `isInFloor`: whether the eye sees a point below the floor through the wet boards
export const AIR = `
  uniform vec3 skyTop, skyLow, edgeColour, hazeColour, sunColour, sunWay; uniform vec4 lanternAt; uniform float time, beat, murk, stars, wind, disc, lamps, roof, trail, moons;
  vec3 starsRound(vec3 w, float rings, float most, float big) {
    // each star lies in its own piece of a ring round the pole, and its trail runs along that ring
    const vec3 POLE = vec3(-0.262, 0.602, -0.754); vec3 a = normalize(cross(POLE, vec3(0.0, 1.0, 0.0))), b = cross(POLE, a); float r = acos(clamp(dot(w, POLE), -1.0, 1.0)) * rings, ring = floor(r), pieces = max(6.0, floor(6.28318 * sin((ring + 0.5) / rings) * rings * 0.62)), way = (atan(dot(w, a), dot(w, b)) - time * 0.0105 * trail) / 6.28318 * pieces, piece = floor(way), own = hash2(vec2(mod(piece, pieces), ring));
    float wide = 0.055 + 0.15 * pow(fract(own * 73.0), 7.0), long_ = clamp(trail, 0.0, 1.0) * (0.10 + 0.32 * fract(own * 41.0)), along = fract(way) - 0.52, across = (fract(r) - 0.35 - 0.3 * fract(own * 31.0)); float near = length(vec2(max(abs(along + long_ * 0.5) - long_ * 0.5, 0.0) * 1.6, across)), fade = mix(1.0, smoothstep(-long_ - 0.05, 0.02, along), clamp(trail, 0.0, 1.0));
    return mix(vec3(0.70, 0.82, 1.0), vec3(1.0, 0.86, 0.66), fract(own * 17.0)) * smoothstep(wide * big, wide * big * 0.25, near) * fade * step(1.0 - most, own) * (0.45 + 0.75 * pow(fract(own * 73.0), 3.0)) * (0.80 + 0.20 * sin(time * (0.7 + fract(own * 57.0)) + own * 90.0));
  }
  vec3 airAt(vec3 w, float fine) {
    float h = max(w.y, 0.0), toSun = max(dot(w, sunWay), 0.0); vec3 colour = mix(skyLow, skyTop, smoothstep(0.0, 0.66, pow(h, 0.62))); colour = mix(colour, edgeColour, 0.60 * smoothstep(0.02, 0.10, h) * smoothstep(0.38, 0.10, h));
    // thin long clouds near the horizon, lit from the side of the sun
    float veil = smoothstep(0.46, 0.76, fbm2(vec2(atan(w.x, -w.z) * 2.6 + time * 0.004, h * 15.0 + 2.0))) * smoothstep(0.015, 0.07, h) * smoothstep(0.42, 0.12, h); colour = mix(colour, mix(edgeColour, sunColour, 0.35 + 0.5 * pow(toSun, 3.0)), veil * 0.42);
    colour += sunColour * (0.20 * pow(toSun, 5.0) + 0.32 * pow(toSun, 60.0)); float round_ = smoothstep(0.99880, 0.99905, toSun); colour = mix(colour, max(colour, sunColour * 1.3 + 0.5), round_ * disc * fine);
    if (stars > 0.0) { float clear = smoothstep(0.02, 0.20, h) * (1.0 - 0.7 * veil); colour += stars * clear * (starsRound(w, 26.0, 0.30, 0.62) * 1.35 + starsRound(w, 58.0, 0.42, 1.2) * 0.62 * fine); }
    // over the red dust stand two small moons
    if (moons > 0.0) for (int one = 0; one < 2; one++) { vec3 to = one < 1 ? normalize(vec3(-0.20, 0.27, -0.94)) : normalize(vec3(0.30, 0.34, -0.89)); float big = one < 1 ? 0.052 : 0.026, away = length(w - to) / big; if (away < 1.4 && dot(w, to) > 0.0) { vec3 side = normalize(cross(to, vec3(0.0, 1.0, 0.0))); vec2 q = vec2(dot(w, side), dot(w - to, cross(side, to))) / big; float ball = sqrt(max(1.0 - dot(q, q), 0.0)), lit_ = clamp(dot(vec3(q, ball), normalize(vec3(0.7, 0.35, 0.45))), 0.0, 1.0), pit = fbm2(q * 2.4 + float(one) * 5.0); colour = mix(colour, mix(hazeColour * 0.6, vec3(1.0, 0.86, 0.74), lit_) * (0.70 + 0.45 * pit), smoothstep(1.03, 0.97, length(q)) * moons); } }
    return colour;
  }
  vec3 lightIt(vec3 own, vec3 n, vec3 world) {
    float far = length(world.xz), under = smoothstep(${(FLOOR + 1).toFixed(1)}, ${(FLOOR - 5).toFixed(1)}, far) * smoothstep(27.0, 15.0, world.y) * (1.0 - roof); vec2 out_ = world.xz / max(far, 0.01); float gap = (${FLOOR.toFixed(1)} - far) / 13.0, near_ = 1.0 / (1.0 + gap * gap + pow((world.y - ${RIM.toFixed(1)}) / 13.0, 2.0)), toRim = 0.42 + 0.34 * dot(n.xz, out_) * sign(${FLOOR.toFixed(1)} - far) + 0.34 * n.y * sign(${RIM.toFixed(1)} - world.y);
    vec3 to = lanternAt.xyz - world; float off = dot(to, to);
    return own * (vec3(1.0, 0.60, 0.26) * lanternAt.w * 52.0 / (16.0 + off) * (0.25 + 0.75 * max(dot(n, to * inversesqrt(max(off, 0.01))), 0.0)) + mix(skyLow, skyTop, 0.45 + 0.35 * n.y) * (0.52 + 0.30 * n.y) * (1.0 - 0.34 * under) + sunColour * (0.06 + 1.05 * max(dot(n, sunWay), 0.0)) * (1.0 - 0.62 * under) + vec3(1.0, 0.63, 0.30) * lamps * max(toRim, 0.05) * near_ * 1.55);
  }
  vec3 throughIt(vec3 own, vec3 n, vec3 world) { return own * (sunColour * (0.12 + 0.95 * max(-dot(n, sunWay), 0.0)) + vec3(1.0, 0.63, 0.30) * lamps * 0.16); }
  vec3 intoAir(vec3 colour, vec3 world) { vec3 to = world - cameraPosition; float away = length(to), warm = pow(max(dot(to / max(away, 0.001), sunWay), 0.0), 5.0); return clamp(mix(hazeColour + sunColour * 0.25 * warm, colour, exp(-away * murk)), 0.0, 4.0); }
  bool isInFloor(vec3 world) { if (world.y > 0.0 || cameraPosition.y < 0.0) return false; vec2 on = mix(cameraPosition.xz, world.xz, cameraPosition.y / (cameraPosition.y - world.y)); return length(on) < ${(FLOOR - 0.1).toFixed(1)}; }`;
// What lies in the mirror shows only through the floor, and what lies upright below the floor only beside it
export const HIDE = "if (isInFloor(vWorld) != (flip < 0.0)) discard;";

export function buildAir() {
  const colour = () => ({value: new THREE.Color(0x888888)}), number = (value) => ({value});

  return {lanternAt: {value: new THREE.Vector4(0, 0, 0, 0)}, time: number(0), beat: number(0), murk: number(0.002), stars: number(0), wind: number(0.5), disc: number(0), lamps: number(0), roof: number(0), trail: number(1), moons: number(0), spin: number(0),
    skyTop: colour(), skyLow: colour(), edgeColour: colour(), hazeColour: colour(), sunColour: colour(), sunWay: {value: new THREE.Vector3(-0.6, 0.2, -0.7).normalize()}};
}

export function buildSky(air) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), new THREE.ShaderMaterial({uniforms: air, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }", fragmentShader: `${NOISE} ${AIR} varying vec3 vWay; void main() { gl_FragColor = vec4(airAt(normalize(vWay), 1.0), 1.0); }`}));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  return mesh;
}
