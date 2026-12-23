// The place: a sky that changes with the song's parts, the white salt plain that can tear open and fold up, the long cracks in which molten gold
// stands up band by band (the equalizer), slabs of salt that lift, and the small things that show how large he is.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

export const BANDS = 18;
const ARMS = 11;

// sun: where it stands (degrees round, degrees up); night: how much the gold shines by itself
export const MOODS = {
  dawn: {top: 0x2c4670, low: 0xd9a9a4, sun: 0xffe2c4, at: [-35, 13], power: 2.9, sky: 0x9db8e8, ground: 0x9a8a92, cloud: 0xf2c9c0, amount: 0.35, rim: 0xaecbff, night: 0.05, bolt: 0},
  violet: {top: 0x0d0822, low: 0x5b3784, sun: 0xd2c2ff, at: [40, 30], power: 2.6, sky: 0x7a62c0, ground: 0x2c1e48, cloud: 0x9a6fd0, amount: 0.8, rim: 0xc08cff, night: 0.45, bolt: 0.5},
  // the night keeps a bright band along the earth, so the black bull always stands clear of what is behind him
  night: {top: 0x071230, low: 0x4a72b8, sun: 0xbcd4ff, at: [-55, 38], power: 1.7, sky: 0x4a6cb0, ground: 0x141c34, cloud: 0x3a5294, amount: 0.45, rim: 0x8fb8ff, night: 1, bolt: 0},
  red: {top: 0x1c1030, low: 0xb04c2c, sun: 0xffb070, at: [30, 11], power: 2.4, sky: 0x5a6cb8, ground: 0x241c30, cloud: 0x7a2a1c, amount: 0.6, rim: 0x86a8ff, night: 0.2, bolt: 0},
  green: {top: 0x03101c, low: 0x17503f, sun: 0xd8f4e8, at: [-25, 34], power: 1.7, sky: 0x5a86a0, ground: 0x101c26, cloud: 0x2f7a62, amount: 0.75, rim: 0x6fffc4, night: 0.5, bolt: 1},
  blue: {top: 0x0b1c4c, low: 0x6f86c4, sun: 0xffb08a, at: [62, 8], power: 2.4, sky: 0x6f8fe0, ground: 0x2a3560, cloud: 0x9a8fc4, amount: 0.45, rim: 0x7fb0ff, night: 0.35, bolt: 0},
  storm: {top: 0x161004, low: 0x8a7008, sun: 0xffd870, at: [10, 25], power: 1.5, sky: 0x66581c, ground: 0x241a06, cloud: 0x7a6410, amount: 0.9, rim: 0xfff090, night: 0.15, bolt: 1},
  rift: {top: 0x140000, low: 0xc41c02, sun: 0xff7a30, at: [30, 9], power: 2.0, sky: 0x902810, ground: 0x200400, cloud: 0x3a0400, amount: 0.85, rim: 0xffa060, night: 0.45, bolt: 0},
  rush: {top: 0x16021c, low: 0xc01870, sun: 0xffd8f4, at: [-25, 30], power: 1.9, sky: 0x8a3a90, ground: 0x200620, cloud: 0x701458, amount: 0.8, rim: 0xff70d0, night: 0.5, bolt: 1},
  gold: {top: 0x3a6aab, low: 0xffc98a, sun: 0xffc77a, at: [38, 12], power: 3.2, sky: 0xbfd2ff, ground: 0xb98a5a, cloud: 0xffdcae, amount: 0.4, rim: 0xffd9a0, night: 0.04, bolt: 0},
};
const KEYS = ["top", "low", "sun", "sky", "ground", "cloud", "rim"];

const NOISE = `
  float wHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 wHash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  float wSoft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), f.x), f.y); }
  float wCloud(vec2 p) { return wSoft(p) * 0.5 + wSoft(p * 2.13) * 0.27 + wSoft(p * 4.4) * 0.15 + wSoft(p * 9.1) * 0.08; }`;

// Where the abyss has its two edges (side -1 behind him, 1 before him), as x along him, at `wz` across him: close under his
// belly, so that he bridges it from one spur of rock to the other, and far apart away from him
const RIFT = `uniform float uOpen, uFar;
  float riftEdge(float wz, float side) {
    float wide = smoothstep(2.2, 13.0, abs(wz));
    float jag = (wCloud(vec2(wz * 0.16, side)) * 3.2 + wCloud(vec2(wz * 0.8, side + 3.0)) * 1.3 - 2.1) * (0.3 + wide * 1.6);
    return -1.0 + (side > 0.0 ? 3.6 : -3.8) * uOpen + side * (wide * uFar + jag) * uOpen;
  }`;
const clamp01 = (value) => Math.min(1, Math.max(0, value));

export function readMood(name) {
  const mood = MOODS[name];
  const out = {...mood};
  for (const key of KEYS) out[key] = new THREE.Color(mood[key]);
  const [round, up] = mood.at.map((angle) => (angle * Math.PI) / 180);
  out.way = new THREE.Vector3(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up));

  return out;
}

export function mixMood(from, to, share) {
  const out = {};
  for (const [key, value] of Object.entries(from)) {
    if (value?.isColor) out[key] = value.clone().lerp(to[key], share);
    else if (value?.isVector3) out[key] = value.clone().lerp(to[key], share).normalize();
    else if (typeof value === "number") out[key] = mix(value, to[key], share);
  }

  return out;
}

export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, low: {value: new THREE.Color()}, sun: {value: new THREE.Color()}, cloud: {value: new THREE.Color()}, way: {value: new THREE.Vector3(0, 1, 0)},
                    amount: {value: 0.4}, night: {value: 0}, now: {value: 0}, flash: {value: 0}, front: {value: 2}, below: {value: new THREE.Color()}, freshTop: {value: new THREE.Color()}, freshLow: {value: new THREE.Color()}, vortex: {value: 0}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), new THREE.ShaderMaterial({uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way_; void main() { way_ = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, low, sun, cloud, way, below, freshTop, freshLow; uniform float amount, night, now, flash, front, vortex; varying vec3 way_; ${NOISE}
      void main() {
        vec3 d = normalize(way_);
        float high = clamp(d.y, 0.0, 1.0);
        vec3 colour = mix(low, top, pow(high, 0.45));
        float near = max(dot(d, way), 0.0);
        colour += sun * (pow(near, 900.0) * 3.0 + pow(near, 40.0) * 0.28 + pow(near, 5.0) * 0.14) * (1.0 - amount * 0.4);
        // long banks of cloud, lit on the side of the sun
        vec2 spot = d.xz / (high + 0.14);
        vec2 warp = vec2(wCloud(spot * 0.7 + now * 0.01), wCloud(spot * 0.7 + 9.0));
        float mass = wCloud(spot * vec2(0.75, 1.25) + warp * 1.7 + vec2(now * 0.025, 0.0));
        // the edge of what the roar has swept clear, ragged, with the clouds rolled up thick before it
        float edge = front + (wCloud(normalize(d.xz + 1e-5) * 5.0 + now * 1.5) - 0.5) * 0.16;
        float swept = smoothstep(edge - 0.02, edge + 0.03, d.y);
        float bank = front < 1.5 ? exp(-pow((d.y - edge + 0.045) / 0.045, 2.0)) : 0.0;
        float body = clamp(smoothstep(0.72 - amount * 0.38, 0.95 - amount * 0.25, mass) * smoothstep(-0.01, 0.12, d.y) * (1.0 - swept) + bank * (0.55 + mass * 0.7), 0.0, 1.0);
        colour = mix(colour, mix(freshLow, freshTop, pow(high, 0.45)), swept);
        float thin = wCloud(spot * vec2(0.75, 1.25) + warp * 1.7 + vec2(now * 0.025, 0.0) + way.xz * 0.2);
        vec3 lit = cloud * (0.32 + clamp((mass - thin) * 5.0 + 0.45, 0.0, 1.0) * 0.8) + sun * pow(near, 8.0) * (1.0 - body) * 0.6;
        colour = mix(colour, lit, body * 0.92);
        colour += vec3(0.75, 0.66, 0.6) * bank * 0.45;
        colour += cloud * flash * (body + 0.1) * 0.45;
        if (night > 0.01) {
          vec2 star = d.xz / (abs(d.y) + 0.35) * 160.0;
          colour += vec3(0.75, 0.82, 1.0) * step(0.985, wHash(floor(star))) * smoothstep(0.45, 0.0, length(fract(star) - 0.5)) * night * (1.0 - body) * smoothstep(0.03, 0.2, d.y);
        }
        // the storm: the whole sky wound into a wheeling spiral of sulphur over black
        if (vortex > 0.0) {
          float a = length(spot) * 1.15 - now * 1.4;
          vec2 wound = mat2(cos(a), -sin(a), sin(a), cos(a)) * spot;
          float arm = wCloud(wound * 1.4 + wCloud(wound * 0.8) * 1.6);
          vec3 wild = mix(vec3(0.01, 0.006, 0.001), vec3(0.42, 0.27, 0.006), smoothstep(0.42, 0.66, arm));
          wild += vec3(0.9, 0.65, 0.1) * pow(smoothstep(0.58, 0.82, arm), 3.0) * (0.7 + flash);
          colour = mix(colour, wild, vortex * (1.0 - swept) * smoothstep(-0.02, 0.07, d.y));
        }
        // far mountains: two thin ridges in the haze
        vec2 turn = normalize(d.xz + 1e-5);      // round the horizon with no seam
        for (int i = 0; i < 2; i++) {
          float k = float(i);
          float ridge = 0.006 + 0.04 * pow(wCloud(turn * (5.0 + k * 3.0) + k * 17.0), 2.0) * (1.0 - k * 0.45);
          if (d.y < ridge) colour = mix(colour, mix(top, low, 0.45 + k * 0.25) * (0.55 + k * 0.15), 0.85);
        }
        if (d.y < 0.0) colour = mix(mix(low, below, 0.5), below, clamp(-d.y * 5.0, 0.0, 1.0));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  // `roll` 0 to 1: how far the wave has driven the clouds down from over him; `fresh`: the mood of the sky it leaves
  const show = (mood, t, flash, roll = 0, fresh = mood, vortex = 0) => {
    uniforms.vortex.value = vortex;
    for (const key of ["top", "low", "sun", "cloud"]) uniforms[key].value.copy(mood[key]);
    uniforms.below.value.copy(mood.ground);
    uniforms.way.value.copy(mood.way);
    uniforms.amount.value = mood.amount;
    uniforms.night.value = mood.night;
    uniforms.now.value = t;
    uniforms.flash.value = flash;
    uniforms.front.value = roll > 0 ? 0.95 - roll * 0.99 : 2;
    uniforms.freshTop.value.copy(fresh.top);
    uniforms.freshLow.value.copy(fresh.low);
  };

  return {dome, show};
}

// The salt: flat plates with raised rims, a little wet between, sparkling against the sun. `uOpen` and `uFar` tear it across him
export function buildPlain() {
  const uniforms = {uOpen: {value: 0}, uFar: {value: 0}, uHole: {value: 0}, uBeat: {value: 0}, uNow: {value: 0}, uDull: {value: 0}, uLow: {value: new THREE.Color()}, uTop: {value: new THREE.Color()},
    uRings: {value: Array.from({length: 4}, () => new THREE.Vector4(0, 0, -1, 0))}};
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const shape = new THREE.PlaneGeometry(700, 1400, 140, 180).rotateX(-Math.PI / 2).translate(side * 350, 0, 0);
    const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.55, metalness: 0.0, side: THREE.DoubleSide});
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, {uSide: {value: side}});
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFlat;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          vFlat = position;`);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
          uniform float uSide, uHole, uBeat, uNow, uDull; uniform vec4 uRings[4]; uniform vec3 uLow, uTop; varying vec3 vFlat; ${NOISE} ${RIFT}
          float gRidge = 0.0, gHigh = 0.0, gEdge = 0.0, gWater = 0.0;
          // broken cells: x how far to the nearest rim, y the plate's own tone
          vec2 wPlates(vec2 q) {
            vec2 i = floor(q), f = fract(q), one = vec2(0), two = vec2(0);
            float first = 9.0, second = 9.0, own = 0.0;
            for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
              vec2 g = vec2(x, y), s = g + 0.02 + wHash2(i + g) * 0.96;
              float d = dot(s - f, s - f);
              if (d < first) { second = first; two = one; first = d; one = s; own = wHash(i + g + 5.0); } else if (d < second) { second = d; two = s; }
            }
            return vec2(dot((one + two) * 0.5 - f, normalize(two - one + 1e-5)), own);
          }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
          vec2 p = vFlat.xz;
          if (uOpen > 0.0) {
            // the plain is turned a quarter: p.y runs along him, -p.x across
            float past = max(riftEdge(-p.x, -1.0) - p.y, p.y - riftEdge(-p.x, 1.0));
            if (past < 0.0 && abs(p.x) < 250.0) discard;
            gEdge = (1.0 - smoothstep(0.0, 1.2, past)) * step(abs(p.x), 250.0);
          }
          float fade = 1.0 - smoothstep(60.0, 260.0, length(vViewPosition));
          float grain = wSoft(p * 7.0) * 0.6 + wSoft(p * 2.3) * 0.4;
          // the floor changes from place to place: small broken cells, great cracked plates, wind drifts, ridges, shallow water
          float pool = wCloud(p * 0.028 + 11.0);
          gWater = smoothstep(0.575, 0.595, pool);
          float shore = (1.0 - smoothstep(0.0, 0.022, abs(pool - 0.57))) * (1.0 - gWater);
          float drift = smoothstep(0.53, 0.63, wCloud(p * 0.034 + 23.0)) * (1.0 - gWater);
          float great = smoothstep(0.47, 0.53, wCloud(p * 0.021 + 41.0));
          vec2 warp = (vec2(wCloud(p * 0.09), wCloud(p * 0.09 + 7.0)) - 0.5) * 6.0 + (vec2(wSoft(p * 0.8), wSoft(p * 0.8 + 4.0)) - 0.5) * 0.55;
          vec2 small_ = wPlates((p + warp) * 0.27);
          vec2 large = wPlates((p + warp * 1.6) * 0.075 + 5.0);
          float own = mix(small_.y, large.y, great);
          float edge = mix(small_.x / 0.27, large.x / 0.075, great);                 // to the nearest crack, in units of the plain
          float wide = fwidth(p.x) + fwidth(p.y);
          // a rim is not everywhere the same: here high, there gone
          float kept = smoothstep(0.3, 0.55, wSoft(p * 0.21 + 3.0));
          gRidge = (1.0 - smoothstep(0.05, 0.42 + wide, edge)) * (1.0 - great) * kept * fade * (1.0 - drift) * (1.0 - gWater);
          float split_ = (1.0 - smoothstep(0.03 + wSoft(p * 1.7) * 0.22, 0.3 + wide, edge)) * great * fade * (1.0 - gWater);
          float lip = (1.0 - smoothstep(0.1, 1.5, edge)) * great * (1.0 - split_) * (1.0 - gWater);
          float press = (1.0 - smoothstep(0.0, 0.03, abs(wCloud(p * vec2(0.045, 0.017) + wCloud(p * 0.06) * 1.4) - 0.5))) * (1.0 - gWater) * fade;
          float ripple = sin(dot(p, vec2(0.8, 0.6)) * 2.3 + wCloud(p * 0.22) * 11.0);
          // the tracks he left: two toes to a print, in two lines behind him
          float behind = -p.y - 22.0;
          float print_ = 0.0;
          if (behind > 0.0 && behind < 130.0) {
            float side = sign(-p.x);
            float along = mod(behind + (side > 0.0 ? 1.6 : 0.0), 3.3) - 1.65;
            vec2 at_ = vec2(abs(abs(p.x + (wSoft(vec2(behind * 0.07, 2.0)) - 0.5) * 5.0) - 1.9), along);
            float toe = length((at_ - vec2(0.27, 0.0)) / vec2(0.26, 0.62));
            print_ = (1.0 - smoothstep(0.75, 1.1, toe)) * (1.0 - smoothstep(90.0, 130.0, behind));
          }
          gHigh = gRidge * (0.16 + wSoft(p * 3.0) * 0.2) + lip * (0.12 + wSoft(p * 1.4) * 0.14) - split_ * 0.2
                + press * (0.25 + wSoft(p * 1.3) * 0.75) + drift * ripple * 0.085 * fade + grain * 0.03 * fade - print_ * 0.22;
          gHigh *= 1.0 - gWater;
          float damp = smoothstep(0.55, 0.75, wCloud(p * 0.035));
          vec3 salt = mix(vec3(0.6, 0.6, 0.62), vec3(0.84, 0.8, 0.77), own);
          salt = mix(salt, vec3(0.95, 0.94, 0.92), max(max(gRidge, press), max(drift * (0.6 + ripple * 0.4), shore)));
          salt *= 0.86 + grain * 0.24;
          salt = mix(salt, salt * vec3(0.52, 0.55, 0.6), damp * (1.0 - gRidge) * (1.0 - drift));
          salt = mix(salt, vec3(0.13, 0.11, 0.11), split_ * 0.85);
          salt *= 1.0 - print_ * 0.42;
          // seen through it the salt floor still shows, so from above it is shallow water and no hole
          salt = mix(salt, salt * vec3(0.3, 0.42, 0.5) * (0.8 + wSoft(p * 0.8) * 0.4), gWater);
          salt *= 1.0 - gEdge * 0.45;
          diffuseColor.rgb = salt;`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(0.62, 0.3, damp * (1.0 - gRidge)), mix(0.04, 0.5, uDull), gWater);      // dulled, the water gives no glaring spot of the sun")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          {
            vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
            vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
            float det = dot(sx, r1);
            normal = normalize(abs(det) * normal - sign(det) * (dFdx(gHigh) * r1 + dFdy(gHigh) * r2));
          }`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          {
            // the light of the hits runs over the salt as rings
            for (int i = 0; i < 4; i++) {
              vec4 ring = uRings[i];
              if (ring.z < 0.0) continue;
              float reach = length(vFlat.xz - ring.xy) - ring.z * 60.0;
              totalEmissiveRadiance += vec3(1.0, 0.62, 0.2) * exp(-reach * reach * 0.25) * exp(-ring.z * 2.6) * ring.w * (0.25 + gRidge * 1.4);
            }
            totalEmissiveRadiance += vec3(1.0, 0.42, 0.06) * gEdge * gEdge * (0.55 + uBeat);
            if (gWater > 0.0) {
              // still water holds the sky: the bright horizon, darker overhead, small moving creases
              vec3 look = normalize(vViewPosition);
              float crease = (wSoft(vFlat.xz * 0.9 + uNow * 0.3) - 0.5) * 0.06 + (wSoft(vFlat.xz * 3.1 - uNow * 0.5) - 0.5) * 0.03;
              float facing = clamp(abs(dot(look, normalize(vNormal))) + crease, 0.0, 1.0);
              float shine = 0.3 + pow(1.0 - facing, 3.0) * 0.65;
              float hills = step(0.035 + wSoft(vec2(vFlat.x * 0.05 - vFlat.z * 0.03, 1.0)) * 0.05, facing + crease);
              totalEmissiveRadiance += gWater * mix(uLow, uTop, smoothstep(0.03, 0.55, facing)) * shine * (0.55 + 0.45 * hills);
            }
          }`);
    };
    material.customProgramCacheKey = () => "bull-salt";
    const mesh = new THREE.Mesh(shape, material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  return {group, uniforms};
}

// Towers of crystal salt, in groups far out on the plain: stacked broken layers, each a little aside of the one under it.
// None stands in the way he charges or close to him.
export function buildSaltTowers(random) {
  const layer = new THREE.CylinderGeometry(0.8, 1, 1, 9, 2);
  const spots = layer.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const rough = 1 + 0.3 * Math.sin(x * 7.3 + y * 5) * Math.sin(z * 6.1 + 2) + 0.16 * Math.sin(x * 13 + z * 11);
    spots.setXYZ(index, x * rough, y + 0.12 * Math.sin(x * 9 + z * 7), z * rough);
  }
  const pieceList = [];
  for (let group = 0; group < 34; group += 1) {
    const turn = (group / 34) * Math.PI * 2 + random() * 0.15;
    const far = 62 + random() ** 1.3 * 170;
    for (let number = 0; number < 2 + Math.floor(random() * 4); number += 1) {
      let [x, z] = [Math.cos(turn) * far + (random() - 0.5) * 16, Math.sin(turn) * far + (random() - 0.5) * 16];
      if (Math.abs(z) < 34) z = z < 0 ? z - 34 : z + 34;
      const high = 2 + random() ** 2 * 15;
      let wide = 0.7 + random() * 1.3 + high * 0.09;
      for (let y = 0; y < high; y += wide * 0.55) {
        pieceList.push({x: x + (random() - 0.5) * wide * 0.4, y: y + wide * 0.28, z: z + (random() - 0.5) * wide * 0.4, wide, high: wide * (0.5 + random() * 0.35), turn: random() * 6});
        wide *= 0.86;
        if (wide < 0.35) break;
      }
    }
  }
  const mesh = new THREE.InstancedMesh(layer, new THREE.MeshStandardMaterial({color: 0xd9d2cd, roughness: 0.4, flatShading: true}), pieceList.length);
  const place = new THREE.Object3D();
  pieceList.forEach((piece, index) => {
    place.position.set(piece.x, piece.y, piece.z);
    place.rotation.set(Math.sin(piece.turn) * 0.1, piece.turn, Math.cos(piece.turn) * 0.1);
    place.scale.set(piece.wide, piece.high, piece.wide);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  });
  mesh.frustumCulled = false;

  return mesh;
}

// The abyss under a torn plain: rock in layers that falls 900 units into a river of fire, and pieces of the plain dropping
// into it. `uniforms` are the plain's own, so both tear along the same edge.
export function buildChasm(shared, random) {
  const uniforms = {now: {value: 0}, beat: {value: 0}, uOpen: shared.uOpen, uFar: shared.uFar};
  const group = new THREE.Group();
  const paint = (isRiver, side = 1) => new THREE.ShaderMaterial({uniforms: {...uniforms, side_: {value: side}}, side: THREE.DoubleSide,
    vertexShader: isRiver
      ? "varying vec3 at; void main() { at = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0); }"
      : `uniform float side_; varying vec3 at; ${NOISE} ${RIFT}
        void main() {
          float wz = position.x, share = 1.0 - uv.y;
          float deep = share * share * share * 900.0;
          // ledges and buttresses, the rock drawing back as it goes down
          float ledge = (wCloud(vec2(wz * 0.22, deep * 0.035)) - 0.45) * 7.0 + (wSoft(vec2(wz * 0.7, floor(deep * 0.22))) - 0.3) * 2.2 + (wCloud(vec2(wz * 1.3, deep * 0.6)) - 0.5) * 2.4;
          float x = riftEdge(wz, side_) + side_ * (ledge * min(deep * 0.25, 1.0) + min(deep * 0.03, 6.0));
          at = vec3(x, -deep, wz);
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
        }`,
    fragmentShader: `uniform float now, beat; varying vec3 at; ${NOISE}
      void main() {
        ${isRiver ? `
        vec2 p = at.xz * 0.025 + vec2(now * 0.06, 0.0);
        float flow = wCloud(p + wCloud(p * 1.7 - now * 0.05) * 2.0);
        vec3 colour = mix(vec3(0.12, 0.012, 0.0), vec3(1.0, 0.33, 0.02), smoothstep(0.3, 0.62, flow));
        colour = mix(colour, vec3(1.9, 1.3, 0.45), smoothstep(0.62, 0.85, flow)) * (0.8 + beat * 0.6);` : `
        vec3 face = normalize(cross(dFdx(at), dFdy(at)));
        if (dot(face, cameraPosition - at) < 0.0) face = -face;
        float deep = -at.y;
        // broken stone: the light falls on many small faces, not on the mesh's large ones
        vec3 lump = vec3(wCloud(at.zy * 0.8) , wCloud(at.xz * 0.8 + 5.0), wCloud(at.xy * 0.8 + 9.0)) - 0.5;
        face = normalize(face + lump * 1.7 * (1.0 - smoothstep(20.0, 90.0, deep)));
        float bed =deep * 0.55 + wCloud(vec2(at.z * 0.05, deep * 0.02)) * 5.0;
        float tone = wSoft(vec2(floor(bed), 3.0));
        vec3 rock = mix(vec3(0.16, 0.07, 0.045), vec3(0.55, 0.3, 0.16), tone);
        rock = mix(rock, vec3(0.66, 0.55, 0.46), step(0.82, wSoft(vec2(floor(bed), 9.0))));
        rock = mix(vec3(0.85, 0.83, 0.82), rock, smoothstep(0.5, 1.4, deep));      // the crust of salt on top
        float crack = smoothstep(0.02, 0.0, abs(wCloud(vec2(at.z * 0.5 + at.x * 0.3, deep * 0.04)) - 0.5));
        rock *= (0.65 + wCloud(vec2(at.z + at.x, at.y) * 0.9) * 0.7) * (1.0 - crack * 0.6) * (0.55 + 0.45 * smoothstep(0.0, 0.22, fract(bed)));
        float sun = max(dot(face, normalize(vec3(-0.5, 0.6, 0.62))), 0.0);
        vec3 colour = rock * (0.22 + sun * 1.0 + max(face.y, 0.0) * 0.4);
        float glow = smoothstep(60.0, 800.0, deep);
        colour *= 1.0 - smoothstep(4.0, 130.0, deep) * 0.82;
        colour = mix(colour, vec3(0.05, 0.035, 0.09), smoothstep(30.0, 260.0, deep) * 0.85);      // the haze of the depth
        colour += vec3(0.9, 0.24, 0.02) * glow * glow * (0.6 + beat * 0.5) * (0.5 + max(-face.y, 0.3));
        colour += vec3(1.0, 0.4, 0.05) * crack * smoothstep(12.0, 120.0, deep) * (0.5 + beat);`}
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const river = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), paint(true));
  river.position.y = -900;
  group.add(river);
  for (const side of [-1, 1]) {
    // u across him, v down
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(500, 1, 420, 110).translate(0, -3000, 0), paint(false, side));
    wall.frustumCulled = false;
    group.add(wall);
  }

  // blocks of the crust that break from the edges and tumble down, again and again
  const PIECES = 320;
  const pieceList = Array.from({length: PIECES}, (_, number) => {
    const wz = (number % 2 ? 1 : -1) * (3.5 + random() ** 1.7 * 85);
    return {side: number % 4 < 2 ? -1 : 1, wz, period: 2.6 + random() * 4.5, phase: random(), size: (0.25 + random() ** 3 * 2.8) * (Math.abs(wz) < 9 ? 0.45 : 1),
            out: 0.5 + random() * 3.5, flat: 0.35 + random() * 0.5, tumble: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), spin: 0.5 + random() * 2.5};
  });
  const lump = new THREE.IcosahedronGeometry(1, 2);
  const corners = lump.attributes.position;
  for (let index = 0; index < corners.count; index += 1) {
    const [x, y, z] = [corners.getX(index), corners.getY(index), corners.getZ(index)];
    const rough = 1 + 0.42 * Math.sin(x * 5.1 + 1) * Math.sin(y * 4.3 + 2) * Math.sin(z * 4.7) + 0.2 * Math.sin(x * 11 + y * 9 + z * 8);
    corners.setXYZ(index, x * rough, Math.max(-0.55, Math.min(0.55, y * rough)), z * rough);      // flat above and below, as a piece of crust is
  }
  const pieces = new THREE.InstancedMesh(lump, new THREE.MeshStandardMaterial({color: 0x8d8078, roughness: 0.85, flatShading: true}), PIECES);
  pieces.frustumCulled = false;
  group.add(pieces);
  const place = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const spot = new THREE.Vector3();
  const scale = new THREE.Vector3();

  // `from` is when the earth tears
  return {group, show(t, {open, far, beat, from, eye}) {
    group.visible = open > 0.01;
    shared.uOpen.value = open;
    shared.uFar.value = far;
    uniforms.now.value = t;
    uniforms.beat.value = beat;
    if (!group.visible) return;
    pieceList.forEach((piece, number) => {
      const since = Math.max(0, t - from - 0.4);
      const age = (since + piece.phase * piece.period) % piece.period;
      const wide = clamp01((Math.abs(piece.wz) - 2.2) / 10.8);
      const edge = -1 + ((piece.side > 0 ? 3.6 : 3.8)) * open * piece.side + piece.side * wide * wide * (3 - 2 * wide) * far * open;
      spot.set(edge - piece.side * Math.min(piece.out * (0.4 + age), 9), 0.3 - age * age * 7, piece.wz);
      turn.setFromAxisAngle(piece.tumble, t * piece.spin);
      const size = since > 0 && !(since + piece.phase * piece.period < piece.period && age < piece.phase * piece.period) && spot.distanceTo(eye) > 7 + piece.size * 2 ? piece.size * open : 0;
      place.compose(spot, turn, scale.set(size, size * piece.flat, size * 0.8));
      pieces.setMatrixAt(number, place);
    });
    pieces.instanceMatrix.needsUpdate = true;
  }};
}

// Walls of molten metal, one slab to a band: their height is the loudness of that band, their top splashes, streaks run up them
function buildWalls(armList, uniforms, random) {
  const [ALONG, HIGH_STEPS] = [8, 8];
  const spotList = [];
  const upList = [];
  const dataList = [];
  const sideList = [];
  const indexList = [];
  armList.forEach((arm, number) => {
    for (let band = 0; band < BANDS; band += 1) {
      const own = 0.75 + random() * 0.5;
      const readSpot = (share) => {
        const at = 1 + (band + share) * 1.45;
        return arm.spotList[Math.floor(at)].clone().lerp(arm.spotList[Math.floor(at) + 1], at % 1);
      };
      // two faces that meet at the top and at the ends
      for (const face of [-1, 1]) {
        const first = spotList.length / 3;
        for (let i = 0; i <= ALONG; i += 1) {
          const spot = readSpot(i / ALONG);
          const way = readSpot(Math.min(1, i / ALONG + 0.05)).sub(readSpot(Math.max(0, i / ALONG - 0.05))).normalize();
          for (let j = 0; j <= HIGH_STEPS; j += 1) {
            // the raw shape lies under the ground: the contact shading draws it without this shader and would shade it as boards
            spotList.push(spot.x, -6, spot.y);
            upList.push(j / HIGH_STEPS);
            dataList.push(band, i / ALONG, own, (number * 3.7 + band) % 17);
            sideList.push(way.y * face, -way.x * face);
          }
        }
        for (let i = 0; i < ALONG; i += 1) for (let j = 0; j < HIGH_STEPS; j += 1) {
          const a = first + i * (HIGH_STEPS + 1) + j;
          const b = a + HIGH_STEPS + 1;
          indexList.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  shape.setAttribute("aData", new THREE.Float32BufferAttribute(dataList, 4));
  shape.setAttribute("aSide", new THREE.Float32BufferAttribute(sideList, 2));
  shape.setAttribute("aUp", new THREE.Float32BufferAttribute(upList, 1));
  shape.setIndex(indexList);
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aData; attribute vec2 aSide; attribute float aUp; uniform float now, reach, uHigh[${BANDS}]; varying vec3 at, side; varying float up, high, seed, along; ${NOISE}
      void main() {
        int band = int(aData.x);
        float seedOwn = aData.w, share = aData.y;
        float tall = uHigh[band] * aData.z * step(aData.x / ${BANDS}.0, reach);
        float ends = 0.8 + 0.2 * pow(sin(clamp(share, 0.01, 0.99) * 3.14159), 0.3);      // round shoulders, the bands run into one another
        high = tall * (0.93 + 0.07 * sin(share * 8.0 + seedOwn * 2.0 + now * 3.0)) * ends;
        // a wall between the camera and him stays low, so it never hides him
        float facing = dot(normalize(position.xz), normalize(cameraPosition.xz + 0.001));
        float before = smoothstep(0.72, 0.94, facing) * step(length(position.xz), length(cameraPosition.xz) + 6.0) * step(cameraPosition.y, 45.0);
        high *= 1.0 - before * 0.78;
        up = aUp;
        float thick = (0.2 + aData.x * 0.014 + 0.5 * pow(1.0 - up, 5.0)) * (1.0 - up * up * 0.6) * ends * step(0.2, tall);
        thick *= 1.0 + 0.4 * sin(share * 17.0 + seedOwn * 3.0 + sin(up * 3.0 - now * 2.0) * 1.6);      // the folds of a pouring metal
        vec3 place = vec3(position.x + aSide.x * thick, up * high - 0.05, position.z + aSide.y * thick);
        at = place; seed = seedOwn; along = share;
        side = normalize(vec3(aSide.x, 0.35, aSide.y));
        gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: `uniform float now, night, shine; varying vec3 at, side; varying float up, high, seed, along; ${NOISE}
      void main() {
        if (high < 0.9) discard;
        // a skin of liquid metal: smooth folds that mirror a light sky above and a dark floor below
        vec3 lengthways = normalize(vec3(-side.z, 0.0, side.x));
        float fold = cos(along * 17.0 + seed * 3.0 + sin(up * 3.0 - now * 2.0) * 1.6);
        float swell = cos(along * 6.0 - up * 4.0 + now * 2.5 + seed);
        vec3 normal_ = normalize(side + lengthways * (fold * 0.85 + swell * 0.35) + vec3(0.0, swell * 0.45, 0.0));
        vec3 look = normalize(cameraPosition - at);
        if (dot(normal_, look) < 0.0) normal_ = reflect(normal_, look);
        vec3 mirrored = reflect(-look, normal_);
        vec3 lamp = normalize(vec3(0.4, 0.65, 0.65));
        vec3 colour = vec3(0.42, 0.17, 0.008) * (0.55 + 0.45 * max(dot(normal_, lamp), 0.0));
        colour += mix(vec3(0.14, 0.045, 0.0), vec3(0.8, 0.52, 0.11), smoothstep(-0.45, 0.6, mirrored.y)) * 0.55;
        colour += vec3(1.3, 1.02, 0.55) * pow(max(dot(mirrored, lamp), 0.0), 36.0);
        colour += vec3(0.55, 0.17, 0.0) * smoothstep(0.42, 0.0, up);
        // drips run down from the crest, each ending in a round bead
        float column = floor(along * 5.0 + seed);
        float aside = fract(along * 5.0 + seed) - 0.5;
        float chance = wHash(vec2(column, seed));
        float low = 0.78 - chance * 0.55 - 0.06 * sin(now * 2.0 + chance * 9.0);
        float run = (1.0 - smoothstep(0.05, 0.13, abs(aside))) * step(low, up) * step(0.35, chance);
        float bead = (1.0 - smoothstep(0.11, 0.17, length(vec2(aside * 1.4, (up - low) * high * 0.7)))) * step(0.35, chance);
        colour = mix(colour, vec3(0.95, 0.56, 0.07) * (0.75 + 0.5 * (0.5 - abs(aside))), max(run * 0.75, bead));
        // a low wall is still molten: it glows from within instead of standing as a dull board
        colour += vec3(1.1, 0.6, 0.08) * (1.0 - smoothstep(0.9, 4.5, high)) * (0.6 + 0.4 * fold);
        // and the thin edge of the crest glows
        colour += vec3(1.25, 0.82, 0.25) * (smoothstep(0.93, 0.985, up) + bead * 0.25);
        gl_FragColor = vec4(colour * shine * (0.82 + night * 0.18), 1.0);
      }`}));
  mesh.frustumCulled = false;

  return mesh;
}

// Where the long cracks run: from his hooves to the far plain, never two the same
export function planArms(random) {
  return Array.from({length: ARMS}, (_, number) => {
    let turn = ((number + (random() - 0.5) * 0.65) / ARMS) * Math.PI * 2 + 0.2;
    const spotList = [new THREE.Vector2(Math.cos(turn) * (8 + random() * 3), Math.sin(turn) * (6 + random() * 2))];
    let bend = 0;
    for (let step = 0; step < 34; step += 1) {
      bend = bend * 0.55 + (random() - 0.5) * 0.75;
      const long = 3 + step * 0.42;
      const last = spotList.at(-1);
      spotList.push(new THREE.Vector2(last.x + Math.cos(turn + bend) * long, last.y + Math.sin(turn + bend) * long));
      turn += (random() - 0.5) * 0.08;
    }
    return {spotList, seed: random()};
  });
}

export function buildCracks(random) {
  const armList = planArms(random);
  const uniforms = {now: {value: 0}, night: {value: 0}, shine: {value: 1}, reach: {value: 0}, uHigh: {value: new Array(BANDS).fill(0)}};
  const group = new THREE.Group();

  // 1. The cracks themselves: a dark lip and a running gold bed
  const placeList = [];
  const dataList = [];
  const indexList = [];
  for (const {spotList} of armList) {
    spotList.forEach((spot, step) => {
      const next = spotList[Math.min(step + 1, spotList.length - 1)];
      const last = spotList[Math.max(step - 1, 0)];
      const across = new THREE.Vector2(next.y - last.y, last.x - next.x).normalize();
      const wide = mix(0.85, 0.35, step / spotList.length) * (0.45 + random() * 1.1) * (step === spotList.length - 1 ? 0.05 : 1) * (step ? 1 : 0.15);
      const first = placeList.length / 3;
      for (const edge of [-1, 1]) {
        placeList.push(spot.x + across.x * wide * edge, 0.16, spot.y + across.y * wide * edge);
        dataList.push(edge, step / (spotList.length - 1));
      }
      if (step) indexList.push(first - 2, first, first - 1, first - 1, first, first + 1);
    });
    // side twigs that only crack
    for (let step = 2; step < 24; step += 3) {
      const from = spotList[step];
      let turn = Math.atan2(spotList[step + 1].y - from.y, spotList[step + 1].x - from.x) + (random() < 0.5 ? -1 : 1) * (0.7 + random() * 0.5);
      let spot = from.clone();
      for (let part = 0; part < 4; part += 1) {
        const next = spot.clone().add(new THREE.Vector2(Math.cos(turn), Math.sin(turn)).multiplyScalar(2 + random() * 2));
        const across = new THREE.Vector2(next.y - spot.y, spot.x - next.x).normalize();
        const first = placeList.length / 3;
        for (const [at, wide] of [[spot, 0.42 * (1 - part / 4)], [next, 0.42 * (1 - (part + 1) / 4)]]) for (const edge of [-1, 1]) {
          placeList.push(at.x + across.x * wide * edge, 0.155, at.y + across.y * wide * edge);
          dataList.push(edge, step / spotList.length + part * 0.03);
        }
        indexList.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
        spot = next;
        turn += (random() - 0.5) * 1.1;
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  shape.setAttribute("aData", new THREE.Float32BufferAttribute(dataList, 2));
  shape.setIndex(indexList);
  const bed = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: "attribute vec2 aData; varying vec2 data; varying vec3 at; void main() { data = aData; at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, night, shine, reach; varying vec2 data; varying vec3 at; ${NOISE}
      void main() {
        if (data.y > reach) discard;
        float across = abs(data.x) + (wSoft(at.xz * 1.3) - 0.5) * 0.45;
        float flow = wCloud(at.xz * 0.45 + vec2(wSoft(at.xz * 0.2), 0.0) * 2.0 - normalize(at.xz) * now * 1.6);
        vec3 gold = mix(vec3(0.55, 0.17, 0.0), vec3(1.5, 0.95, 0.28), smoothstep(0.38, 0.7, flow)) * shine;
        vec3 colour = mix(gold, vec3(0.09, 0.06, 0.05), smoothstep(0.52, 0.72, across));
        gl_FragColor = vec4(colour, 1.0 - smoothstep(0.85, 1.0, across));
      }`}));
  bed.renderOrder = 1;
  bed.frustumCulled = false;
  group.add(bed);

  // 2. The molten gold that stands up out of them: near him the lowest sounds, far out the highest
  group.add(buildWalls(armList, uniforms, random));
  const dropCount = armList.length * BANDS;
  const dropList = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({color: new THREE.Color(1.7, 0.95, 0.22)}), dropCount);
  dropList.frustumCulled = false;
  group.add(dropList);
  const place = new THREE.Object3D();
  const sizeList = Array.from({length: dropCount}, () => [random(), random(), random()]);

  return {group, armList, uniforms,
    // `levelAt(band)` 0 to 1 the loudness of a band; `high` how tall a full one is; `beat` {age, power} of the last beat
    show(t, {levelAt, high, beat, night, reach, eye}) {
      uniforms.now.value = t;
      uniforms.night.value = night;
      uniforms.shine.value = 0.82 + beat.power * Math.exp(-beat.age * 5) * 0.5;
      uniforms.reach.value = reach;
      group.visible = reach > 0;
      for (let band = 0; band < BANDS; band += 1) uniforms.uHigh.value[band] = high * clamp(levelAt(band / (BANDS - 1))) ** 1.45 * (0.55 + band * 0.05);
      // drops thrown off the tops on each beat
      sizeList.forEach(([one, two, three], index) => {
        const [band, arm] = [index % BANDS, armList[Math.floor(index / BANDS)]];
        const at = 1 + (band + 0.2 + one * 0.6) * 1.45;
        const spot = arm.spotList[Math.floor(at)];
        const tall = band / BANDS < reach ? uniforms.uHigh.value[band] : 0;
        const fly = beat.age * (1.2 + two * 0.6);
        const up = tall * (0.9 + fly * 1.5) - fly * fly * (5 + tall * 0.9);
        place.position.set(spot.x + (two - 0.5) * fly * 5, up, spot.y + (three - 0.5) * fly * 5);
        place.rotation.set(one * 6, fly * 4, 0);
        // a drop before the lens would fill the picture with a flat disc
        const size = tall > 1 && up > 0 && (!eye || eye.distanceTo(place.position) > 14) ? 0.1 + three * 0.16 : 0;
        place.scale.set(size, size * 1.8, size);
        place.updateMatrix();
        dropList.setMatrixAt(index, place.matrix);
      });
      dropList.instanceMatrix.needsUpdate = true;
    },
  };
}

// A second equalizer: thick slabs of salt around him that lift with the bands, gold light under each
export function buildSlabs(random) {
  const count = 72;
  // a broken crust: layer over layer, each set in or out, its top edge in points of crystal
  const shape = new THREE.CylinderGeometry(1, 0.92, 1, 11, 9).translate(0, -0.5, 0);
  const spots = shape.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const turn = Math.atan2(z, x);
    const layer = Math.round(-y * 9);
    const out = 1 + Math.sin(layer * 4.7) * 0.11 + Math.sin(turn * 5 + layer * 2.3) * 0.09 + Math.sin(turn * 3 + 1) * 0.12;
    const point = y > -0.01 && Math.hypot(x, z) > 0.5 ? (Math.sin(turn * 11 + 2) * 0.5 + Math.sin(turn * 4)) * 0.11 : 0;
    spots.setXYZ(index, x * out, y + point, z * out);
  }
  const salt = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.42, flatShading: true});
  salt.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vCrust;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCrust = (instanceMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vCrust; ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float bed = vCrust.y * 2.1 + wSoft(vCrust.xz * 1.3) * 0.9;
        float own = wHash(vec2(floor(bed), 3.0));
        vec3 crust = mix(mix(vec3(0.38, 0.33, 0.33), vec3(0.62, 0.5, 0.47), step(0.45, own)), vec3(0.86, 0.84, 0.82), step(0.72, own));
        crust *= 0.55 + 0.45 * smoothstep(0.0, 0.16, fract(bed));      // the dark seam under each bed
        crust = mix(crust, vec3(0.93, 0.92, 0.9), step(0.8, wSoft(vCrust.xz * 4.0 + vCrust.y)));
        diffuseColor.rgb = crust;`);
  };
  salt.customProgramCacheKey = () => "bull-crust";
  const slabs = new THREE.InstancedMesh(shape, salt, count);
  const glows = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 0.8, 1, 9, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({color: new THREE.Color(0.85, 0.3, 0.03)}), count);
  const group = new THREE.Group();
  for (const mesh of [slabs, glows]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  slabs.castShadow = slabs.receiveShadow = true;
  const slabList = Array.from({length: count}, (_, number) => {
    const turn = (number / count) * Math.PI * 4 + random() * 0.1;
    const far = (number < count / 2 ? 25 : 36) + random() * 5;
    return {x: Math.cos(turn) * far, z: Math.sin(turn) * far, band: Math.abs(((number / count) * 4) % 2 - 1), wide: 1.6 + random() * 1.3, turn: random() * 6};
  });
  const place = new THREE.Object3D();

  // `eye`: slabs this near the camera stay down, so none stands like a wall before the lens
  return {group, show(levelAt, amount, eye) {
    group.visible = amount > 0.01;
    if (!group.visible) return;
    slabList.forEach((item, index) => {
      const level = clamp(levelAt(item.band));
      const near = clamp((Math.hypot(item.x - eye.x, item.z - eye.z) - 12) / 14);
      const up = amount * level ** 1.6 * 9 * near;
      // a block of salt that stands up out of the floor, gold light round its foot
      place.position.set(item.x, up + 0.25, item.z);
      place.rotation.set(Math.sin(item.turn) * 0.012 * up, item.turn, Math.cos(item.turn) * 0.012 * up);
      // a slab that is down is not there at all: its flat top would cut through the cracks
      const stands = clamp(up / 0.8);
      place.scale.set(item.wide * 1.15 * stands, up + 0.4, item.wide * 1.15 * stands);
      place.updateMatrix();
      slabs.setMatrixAt(index, place.matrix);
      place.position.set(item.x, 0, item.z);
      place.rotation.set(0, item.turn, 0);
      place.scale.set(item.wide * 1.7 * stands, Math.min(up * 0.12 + 0.02, 0.45), item.wide * 1.7 * stands);
      place.updateMatrix();
      glows.setMatrixAt(index, place.matrix);
    });
    slabs.instanceMatrix.needsUpdate = true;
    glows.instanceMatrix.needsUpdate = true;
  }};
}

// Small things that show how large he is: a line of old power poles, the wreck of a crane, and heaps of broken iron
export function buildLeftovers(random) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({color: 0x4a3a30, roughness: 0.9});
  const rust = new THREE.MeshStandardMaterial({color: 0x7a3f24, roughness: 0.6, metalness: 0.6, flatShading: true});
  const wire = new THREE.LineBasicMaterial({color: 0x22201f});
  const solid = (shape, paint, x, y, z, parent = group) => {
    const mesh = new THREE.Mesh(shape, paint);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const poleShape = new THREE.CylinderGeometry(0.1, 0.16, 6, 6);
  const armShape = new THREE.BoxGeometry(0.14, 0.14, 2);
  let last = null;
  for (let number = 0; number < 26; number += 1) {
    const x = -190 + number * 17 + random() * 2;
    const z = -78 - number * 1.6 + random() * 2;
    const pole = new THREE.Group();
    pole.position.set(x, 0, z);
    pole.rotation.set((random() - 0.5) * 0.14, random() * 0.3, (random() - 0.5) * 0.14);
    solid(poleShape, wood, 0, 3, 0, pole);
    solid(armShape, wood, 0, 5.6, 0, pole);
    group.add(pole);
    const top = [-0.8, 0.8].map((side) => new THREE.Vector3(x, 5.7, z + side));
    if (last) top.forEach((spot, side) => {
      const middle = spot.clone().add(last[side]).multiplyScalar(0.5);
      middle.y -= 1.4;
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(last[side], middle, spot).getPoints(12)), wire));
    });
    last = top;
  }
  // the crane: a lattice mast and a jib that hangs broken
  const lattice = (from, to, wide) => {
    const beam = new THREE.Group();
    const way = to.clone().sub(from);
    const long = way.length();
    const step = wide * 1.6;
    const chord = new THREE.BoxGeometry(0.22, long, 0.22);
    for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) solid(chord, rust, (u * wide) / 2, long / 2, (w * wide) / 2, beam);
    for (let high = 0; high < long - step; high += step) for (const [turn, shift] of [[0, 1], [Math.PI / 2, 1], [0, -1], [Math.PI / 2, -1]]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12, Math.hypot(wide, step), 0.12), rust);
      brace.position.set(turn ? (shift * wide) / 2 : 0, high + step / 2, turn ? 0 : (shift * wide) / 2);
      brace.rotation.set(turn ? Math.atan2(wide, step) : 0, 0, turn ? 0 : Math.atan2(wide, step));
      beam.add(brace);
    }
    beam.position.copy(from);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
    group.add(beam);
  };
  // it lies broken in two, far off: the mast's stump leans and the jib rests on the ground
  lattice(new THREE.Vector3(-72, 0, -52), new THREE.Vector3(-66, 17, -52), 2.6);
  lattice(new THREE.Vector3(-66, 17, -52), new THREE.Vector3(-38, 1.2, -44), 1.8);
  const junk = [new THREE.BoxGeometry(1.6, 0.25, 0.4), new THREE.TetrahedronGeometry(0.8), new THREE.CylinderGeometry(0.4, 0.4, 1.4, 8), new THREE.TorusGeometry(0.7, 0.18, 6, 12)];
  for (const [x, z, count] of [[-70, -50, 34], [-38, -45, 16], [47, -40, 22], [-44, 49, 14], [55, 38, 16]]) for (let number = 0; number < count; number += 1) {
    const mesh = solid(junk[number % junk.length], rust, x + (random() - 0.5) * 9, random() * 0.9, z + (random() - 0.5) * 9);
    mesh.rotation.set(random() * 6, random() * 6, random() * 6);
  }

  return group;
}

// What stands near the camera in a view from far off, so the floor before him is not empty: a leaning pole with its torn wire, and wreckage
export function buildForeground(random) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({color: 0x3a2c24, roughness: 0.9});
  const rust = new THREE.MeshStandardMaterial({color: 0x6e3822, roughness: 0.55, metalness: 0.65, flatShading: true});
  const solid = (parent, shape, paint, x, y, z) => {
    const mesh = new THREE.Mesh(shape, paint);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const pole = new THREE.Group();
  solid(pole, new THREE.CylinderGeometry(0.13, 0.22, 6.4, 8), wood, 0, 3.1, 0);
  solid(pole, new THREE.BoxGeometry(0.18, 0.18, 2.4), wood, 0, 5.8, 0);
  for (const z of [-0.95, 0.95]) solid(pole, new THREE.SphereGeometry(0.13, 8, 6), rust, 0, 6.0, z);
  pole.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 6, 0.95), new THREE.Vector3(1.2, 0.6, 2.4), new THREE.Vector3(4.5, 0.15, 3.0)).getPoints(30)),
                          new THREE.LineBasicMaterial({color: 0x1c1a19})));
  pole.rotation.z = 0.13;
  const wreck = new THREE.Group();
  const junk = [new THREE.BoxGeometry(2.2, 0.28, 0.45), new THREE.TetrahedronGeometry(0.8), new THREE.CylinderGeometry(0.34, 0.34, 1.9, 10), new THREE.TorusGeometry(0.9, 0.22, 8, 16), new THREE.BoxGeometry(0.9, 0.7, 1.1)];
  for (let number = 0; number < 34; number += 1) {
    const mesh = solid(wreck, junk[number % junk.length], rust, (random() - 0.5) * 5.5, random() ** 2 * 1.5 + 0.1, (random() - 0.5) * 3);
    mesh.rotation.set(random() * 6, random() * 6, random() * 6);
  }
  group.add(pole, wreck);

  // `before` gives a place on the camera's way to him
  return {group, show(seen, before, side) {
    group.visible = seen;
    if (!seen) return;
    before(0.4, -side * 0.72, pole.position);
    before(0.3, side * 0.6, wreck.position);
  }};
}

// The calm views' guests, one at a time: white birds that land on his back, dust devils, a lone tree of salt, rain
export function buildGuests(random) {
  const group = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({color: 0xf4f2ee, roughness: 0.6, side: THREE.DoubleSide});
  // one body from tail to beak, turned on the lathe; each wing in two parts, the outer one bending a little behind the inner
  const bodyShape = new THREE.LatheGeometry([[0.001, -0.66], [0.05, -0.5], [0.11, -0.28], [0.17, -0.02], [0.16, 0.18], [0.1, 0.3], [0.085, 0.36], [0.1, 0.43], [0.085, 0.5], [0.03, 0.55], [0.001, 0.68]].map(([x, y]) => new THREE.Vector2(x, y)), 12).rotateZ(-Math.PI / 2);
  const fanShape = new THREE.BufferGeometry();
  fanShape.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, -0.95, 0, 0.2, -0.95, 0, -0.2], 3));
  fanShape.computeVertexNormals();
  const flat = (cornerList) => {
    const shape = new THREE.BufferGeometry();
    const placeList = [];
    for (let number = 1; number < cornerList.length - 1; number += 1) for (const [x, z] of [cornerList[0], cornerList[number], cornerList[number + 1]]) placeList.push(x, 0, z);
    shape.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
    shape.computeVertexNormals();
    return shape;
  };
  const innerShape = flat([[0.24, 0], [0.26, 0.45], [0.14, 0.85], [-0.3, 0.8], [-0.34, 0.4], [-0.24, 0]]);
  const outerShape = flat([[0.14, 0], [-0.04, 0.5], [-0.42, 1.05], [-0.34, 0.55], [-0.4, 0.4], [-0.3, 0.25], [-0.3, 0]]);
  const feather = new THREE.MeshStandardMaterial({color: 0x8c8e96, roughness: 0.7, side: THREE.DoubleSide});
  const birdList = Array.from({length: 26}, () => {
    const bird = new THREE.Group();
    const body = new THREE.Mesh(bodyShape, white);
    const tail = new THREE.Mesh(fanShape, white);
    const wings = [-1, 1].map((side) => {
      const wing = new THREE.Group();
      const outer = new THREE.Mesh(outerShape, feather);
      outer.position.z = 0.83;
      wing.add(new THREE.Mesh(innerShape, white), outer);
      wing.scale.z = side;
      return wing;
    });
    body.castShadow = true;
    bird.add(body, tail, ...wings);
    group.add(bird);
    return {bird, wings, seed: random(), where: random(), side: random()};
  });

  const devilCount = 1400;
  const devilShape = new THREE.BufferGeometry();
  const dataList = new Float32Array(devilCount * 3);
  for (let index = 0; index < devilCount; index += 1) dataList.set([random(), random(), random()], index * 3);
  devilShape.setAttribute("position", new THREE.BufferAttribute(dataList, 3));
  const devilUniforms = {now: {value: 0}, shine: {value: 0}, tint: {value: new THREE.Color(0x8c6f62)}, feet: {value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]}};
  const devils = new THREE.Points(devilShape, new THREE.ShaderMaterial({uniforms: devilUniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float now; uniform vec3 feet[3]; varying float soft;
      void main() {
        int which = int(floor(position.z * 3.0));
        float high = fract(position.x + now * (0.12 + position.y * 0.1));
        float turn = position.y * 20.0 + now * (5.0 - high * 2.0), wide = 0.35 + high * high * 2.6 + position.y * 0.5;
        vec3 place = feet[which] + vec3(cos(turn) * wide + sin(now * 0.7 + float(which)) * 1.5 + high * 1.2, high * 10.0, sin(turn) * wide);
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        soft = (1.0 - high * 0.8) * smoothstep(0.0, 0.05, high);
        gl_Position = projectionMatrix * seen; gl_PointSize = clamp((150.0 + position.y * 200.0) / -seen.z, 1.0, 18.0);
      }`,
    fragmentShader: "uniform float shine; uniform vec3 tint; varying float soft; void main() { float away = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(tint, smoothstep(1.0, 0.1, away) * soft * 0.55 * shine); }"}));
  devils.frustumCulled = false;
  group.add(devils);

  // a lone dead tree, white with salt
  const tree = new THREE.Group();
  const salt = new THREE.MeshStandardMaterial({color: 0xcfc8c2, roughness: 0.75, flatShading: true});
  const grow = (from, way, long, thick, depth) => {
    const to = from.clone().addScaledVector(way, long);
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(thick * 0.62, thick, long, 7), salt);
    twig.position.copy(from).add(to).multiplyScalar(0.5);
    twig.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
    twig.castShadow = true;
    tree.add(twig);
    if (depth > 4) return;
    for (let number = 0; number < (depth < 2 ? 3 : 2); number += 1) {
      const next = way.clone().add(new THREE.Vector3(random() - 0.5, random() * 0.5 - 0.1, random() - 0.5).multiplyScalar(1.5)).normalize();
      grow(from.clone().addScaledVector(way, long * (number ? 0.7 + random() * 0.3 : 1)), next, long * (0.62 + random() * 0.18), thick * 0.58, depth + 1);
    }
  };
  grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 1, 0).normalize(), 3.4, 0.55, 0);
  tree.position.set(17, 0, -15);
  group.add(tree);

  const drops = 1800;
  const rainShape = new THREE.BufferGeometry();
  const rainList = new Float32Array(drops * 6);
  for (let index = 0; index < drops; index += 1) {
    const [x, y, z] = [(random() - 0.5) * 90, random() * 40, (random() - 0.5) * 90];
    rainList.set([x, y, z, x + 0.12, y + 1.1, z], index * 6);
  }
  rainShape.setAttribute("position", new THREE.BufferAttribute(rainList, 3));
  const rainUniforms = {now: {value: 0}, shine: {value: 0}};
  const rain = new THREE.LineSegments(rainShape, new THREE.ShaderMaterial({uniforms: rainUniforms, transparent: true, depthWrite: false,
    vertexShader: "uniform float now; void main() { vec3 p = position; float fall = mod(position.y - mod(float(gl_VertexID / 2) * 7.31, 40.0), 1.2); p.y = mod(position.y - fall - now * 34.0, 40.0) + fall; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
    fragmentShader: "uniform float shine; void main() { gl_FragColor = vec4(0.75, 0.84, 1.0, shine * 0.17); }"}));
  rain.frustumCulled = false;
  group.add(rain);

  const spot = new THREE.Vector3();
  const offset = new THREE.Vector3();

  // `backAt(share)` gives a place on his back; `before` a place on the camera's way to him; `age` seconds since the view began
  return {group, show(t, guest, {age, backAt, beat, before, eye, isDistant, opening}) {
    devils.visible = guest === "devils";
    if (devils.visible) devilUniforms.feet.value.forEach((foot, number) => before([0.55, 0.7, 1.35][number], [-0.55, 0.6, 0.35][number], foot));
    devilUniforms.shine.value = smooth(0, 1, age);
    devilUniforms.now.value = t;
    tree.visible = guest === "tree";
    rain.visible = guest === "rain";
    rainUniforms.now.value = t;
    rainUniforms.shine.value = smooth(0, 0.8, age);
    birdList.forEach(({bird, wings, seed, where, side}, number) => {
      bird.visible = guest === "birds" || guest === "tree" && number < 5;
      if (!bird.visible) return;
      const lands = 1.2 + seed * 3.2;                       // seconds into the view
      const isLander = guest === "birds" && number < 14;
      const isCrosser = guest === "birds" && isDistant && number >= 14 && number < 22;      // in a view from far off a few cross close before the camera
      const flies = !isLander || age < lands;
      // where it is, `later` seconds from now
      const placeAt = (later, into) => {
        const when = t + later;
        if (isLander) {
          backAt(number / 14 * 0.8 + where * 0.05, side - 0.5, into);
          return into.addScaledVector(offset.set(Math.sin(seed * 40) * 14, 9 + where * 6, 10 + side * 9), clamp((lands - age - later) / lands) ** 1.5);
        }
        if (isCrosser && opening) {
          // the first picture: a skein of them crosses the sky over him, near enough to be seen as birds
          before(0.46 + where * 0.14, (((seed * 3 + t * 0.09) % 1) - 0.5 + later * 0.09) * 1.9, into);
          const far = Math.hypot(into.x - eye.x, into.z - eye.z);
          into.y = eye.y + far * (0.04 + side * 0.16) + Math.sin(when * 2 + seed * 9) * 0.4;
          return into;
        }
        if (isCrosser) {
          const pace = 0.05 + where * 0.04;
          before(0.22 + where * 0.22, (((seed * 3 + t * pace) % 1) - 0.5 + later * pace) * 2.2, into);
          into.y = 1.2 + side * eye.y * 0.65 + Math.sin(when * 2 + seed * 9) * 0.5;
          return into;
        }
        const turn = seed * 30 + when * 0.35;
        return into.set(Math.cos(turn) * (10 + where * 9), 13 + side * 8 + Math.sin(when * 2 + seed * 9) * 0.6, Math.sin(turn) * (8 + where * 8));
      };
      placeAt(0, bird.position);
      // it flies where its beak points: the heading is read from its own way, never worked out apart from it
      placeAt(0.05, spot).sub(bird.position);
      bird.rotation.y = flies ? Math.atan2(-spot.z, spot.x) : seed * 6;
      wings.forEach((wing, half) => {
        const flap = flies ? Math.sin(t * 11 + seed * 20) * 0.75 + 0.1 : -1.2 + beat * 0.5;
        wing.rotation.x = (half ? -1 : 1) * flap;
        wing.children[1].rotation.x = flies ? -Math.sin(t * 11 + seed * 20 - 1.2) * 0.65 : 0.1;
        wing.scale.z = (half ? 1 : -1) * (flies ? 1 : 0.55);
      });
      bird.scale.setScalar(isCrosser ? (opening ? 1.7 : 1.25) : guest === "birds" && opening && number >= 14 ? 1.6 : 0.85);
    });
  }};
}
