// The large grown forms of the hive: thick rolls of wax, hanging pieces of comb with rounded lobes and tongues and a heavy rim,
// pillars sheathed in comb, and cells that glow as lamps.
import * as THREE from "three";
import {buildComb, waxed} from "./honey-comb.js";
import {TAU, buildTube, vec} from "./honey-common.js";
import {buildRandom, mix, smooth} from "./song.js";

// A thick roll of wax along a way: for rims, arches and tongues. `point(s, out)` and `radius(s)` as for a tube
export function waxTube(material, point, radius, {tone = 0.8, steps = 160, sides = 16} = {}) {
  const tube = buildTube(material, steps, sides);
  tube.layers.set(0);
  tube.set(point, radius);
  waxed(tube.geometry, {tone});

  return tube;
}

/**
 * A piece of comb as it grows: rounded above, its lower edge hanging in tongues, a thick rim of wax all round.
 * `wide` by `high`, centred; `bend(x, y)` gives how far the piece stands out at a point of it.
 */
export function buildGrownComb(shared, material, {wide = 30, high = 30, cell = 1.5, seed = 1, tone = 1, honey = 0.14, capped = 0.14,
  bend = (x, y) => Math.cos(x / wide * 2.6) * wide * 0.14 - wide * 0.09 + Math.sin(y * 0.3 + seed) * 0.6} = {}) {
  const top = (u) => high / 2 * Math.sqrt(Math.max(0, 1 - u ** 4));
  const chance = buildRandom(seed + 301);
  const phase = chance() * TAU;
  // three tongues of comb, no two of one length or width, each with a round end
  const tongueList = [-0.56, 0.02, 0.57].map((at) => ({at: at + (chance() - 0.5) * 0.2, long: 0.2 + chance() * 0.5, broad: 0.16 + chance() * 0.1}));
  const hang = (u) => Math.min(1, 0.45 + tongueList.reduce((sum, {at, long, broad}) => sum + long * Math.exp(-(((u - at) / broad) ** 2)), 0));
  const bottom = (u) => -high / 2 * Math.sqrt(Math.max(0, 1 - u ** 4)) * hang(u);
  const surface = (x, y) => vec(x, y, bend(x, y));
  const cut = (scale) => (x, y) => Math.abs(x) < wide / 2 && y < top(x / (wide / 2)) - cell * 0.4 && y > bottom(x / (wide / 2)) * scale + cell * 0.4;
  const group = buildComb(shared, material, {wide: wide + cell * 2, high: high + cell * 2, cell, seed, tone, toneSpread: 0.7, honey, capped, ragged: false, surface,
    keep: cut(1)});
  // a second curtain behind the first, shorter, so the piece has a body
  group.add(buildComb(shared, material, {wide: wide + cell * 2, high: high + cell * 2, cell, seed: seed + 40, tone: tone + 0.5, toneSpread: 0.6, honey: 0, capped: 0.3,
    ragged: false, surface: (x, y) => vec(x * 0.93, y * 0.95 + cell, bend(x, y) - cell * 2.2), keep: cut(0.85)}));
  group.add(waxTube(material, (s, out) => {
    // once round: along the top from left to right, and back along the lower edge
    const u = Math.cos(Math.PI * (s < 0.5 ? 1 - s * 2 : s * 2 - 1));
    const [x, y] = group.warp(u * wide / 2, s < 0.5 ? top(u) : bottom(u));
    return out.copy(surface(x, y)).setZ(bend(x, y) - cell * 0.6);
  }, (s) => {
    // the wax is thin above and gathers in heavy beads where it hangs lowest
    const u = Math.cos(Math.PI * (s < 0.5 ? 1 - s * 2 : s * 2 - 1));
    const low = s < 0.5 ? 0 : smooth(0.6, 0.95, hang(u));
    return cell * (0.3 + low * 1.0) * (1 + 0.2 * Math.sin(s * 47 + phase) + 0.14 * Math.sin(s * 113));
  }, {tone: Math.min(0.9, tone * 0.5), steps: 320}));

  return group;
}

// A pillar of the nave, waisted, sheathed in comb all round, with a wide foot and head
export function buildPillar(shared, material, {radius = 4, high = 46, cell = 1.25, seed = 1, tone = 0.8} = {}) {
  const step = Math.sqrt(3) * cell;
  const count = Math.round(TAU * radius / step);
  const wide = count * step, round = wide / TAU;
  const swell = (y) => 0.82 + 0.75 * Math.pow(Math.abs(y) / (high / 2), 5) + 0.07 * Math.sin(y * 0.24 + seed);

  return buildComb(shared, material, {wide, high, cell, seed, tone, toneSpread: 0.6, honey: 0.12, capped: 0.2, ragged: false, around: true,
    surface: (x, y) => vec(Math.sin(x / round) * round * swell(y), y, Math.cos(x / round) * round * swell(y))});
}

// Lamps: capped cells with a light inside, their thin wax glowing cream and amber, ringed by the edge of the cell
export function buildGlowCells(shared, material, placeList, {size = 1.4} = {}) {
  const group = new THREE.Group();
  const dome = new THREE.SphereGeometry(size, 40, 16, 0, TAU, 0, Math.PI * 0.42).rotateX(Math.PI / 2).scale(1, 1, 0.5).translate(0, 0, -size * 0.12);
  const rim = waxed(new THREE.TorusGeometry(size * 1.02, size * 0.13, 10, 6), {tone: 0.6});
  const glows = placeList.map((at, k) => {
    const glow = new THREE.ShaderMaterial({
      uniforms: {...shared, uShine: {value: 1}, uPhase: {value: k * 1.7}},
      vertexShader: `varying vec3 vN, vV, vLocal; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -seen.xyz;
        vLocal = position; gl_Position = projectionMatrix * seen; }`,
      fragmentShader: `uniform float uShine, uPhase, uTime; uniform vec3 uMoonCol; varying vec3 vN, vV, vLocal;
        float grain(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          #define H(o) fract(sin(dot(i + o, vec3(12.9, 78.2, 37.7))) * 43758.5)
          return mix(mix(mix(H(vec3(0, 0, 0)), H(vec3(1, 0, 0)), f.x), mix(H(vec3(0, 1, 0)), H(vec3(1, 1, 0)), f.x), f.y),
                     mix(mix(H(vec3(0, 0, 1)), H(vec3(1, 0, 1)), f.x), mix(H(vec3(0, 1, 1)), H(vec3(1, 1, 1)), f.x), f.y), f.z); }
        void main() {
          float facing = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
          float skin = 0.65 + 0.7 * grain(vLocal * 3.2 + uPhase) * grain(vLocal * 9.0);
          // the wick of light stands low in the cell, so the wax is brightest there and thins to amber at the edge
          float near = exp(-dot(vLocal.xy - vec2(0.0, -0.3), vLocal.xy - vec2(0.0, -0.3)) * 1.1);
          vec3 colour = (mix(vec3(0.3, 0.09, 0.004), vec3(0.95, 0.56, 0.18), pow(facing, 2.0)) + vec3(1.5, 1.2, 0.7) * near) * skin * uShine
            * (0.9 + 0.1 * sin(uTime * 3.0 + uPhase));
          colour += vec3(0.1, 0.18, 0.45) * pow(1.0 - facing, 3.0);
          gl_FragColor = vec4(colour, 1.0);
        }`});
    const cap = new THREE.Mesh(dome, glow);
    cap.position.copy(at);
    const ring = new THREE.Mesh(rim, material);
    ring.position.copy(at);
    ring.rotation.z = k * 0.4;
    group.add(cap, ring);
    return glow;
  });
  group.show = (shine = 1) => {
    for (const [k, glow] of glows.entries()) glow.uniforms.uShine.value = shine * mix(0.75, 1.15, (k * 0.618) % 1);
  };

  return group;
}
