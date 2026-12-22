// What the parts of the forge effect share: its measures, the colours of its levels, its noise, its iron and rock, and helpers that merge shapes.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

export const SHAFT = 42;                // the radius of the shaft
export const TIER = 18;                 // one storey of the wall, from ring to ring
export const CHUNK_TIERS = 4;
export const BANDS = 32;                // frequencies the gauges and the furnace doors follow

// The six levels from the top: fog, the light from above and below, the key light, the iron, the rock, and what glows
export const LEVELS = [
  // The iron stays near neutral in every level: the colour is in the light, with a second light of another colour beside it
  {name: "daylight", fog: 0x4a5c6c, sky: 0xbcd8ff, ground: 0x2a2826, key: 0xcfe4ff, keyPower: 3.4, hemi: 1.25, iron: 0x656a72, rust: 0x6a4a36, rock: 0x4c4e52, glow: 0xbfdcff, second: 0xffa860},
  {name: "hammers", fog: 0x222c3c, sky: 0x8a9cc0, ground: 0x3a2414, key: 0xffb468, keyPower: 2.6, hemi: 0.9, iron: 0x4a4c56, rust: 0x74401f, rock: 0x343234, glow: 0xff8a30, second: 0x5a86d8},
  {name: "wheels", fog: 0x1a302e, sky: 0x78b8a8, ground: 0x32261a, key: 0x9ce8d4, keyPower: 2.4, hemi: 0.9, iron: 0x474a48, rust: 0x336a58, rock: 0x2e3230, glow: 0xffc460, second: 0xd88a40},
  {name: "rivers", fog: 0x2a1c1a, sky: 0x8a90a8, ground: 0x80360c, key: 0xff9a50, keyPower: 2.4, hemi: 0.95, iron: 0x46444a, rust: 0x702c12, rock: 0x282426, glow: 0xff6a14, second: 0x4090b0},
  {name: "bones", fog: 0x221e2e, sky: 0x9890bc, ground: 0x34241c, key: 0xd8ccf0, keyPower: 2.4, hemi: 0.9, iron: 0x48464e, rust: 0x684038, rock: 0x34302e, glow: 0xa070e0, second: 0xf09040},
  {name: "grave", fog: 0x141c2c, sky: 0x8aa8d8, ground: 0x3a1c10, key: 0xbcd4ff, keyPower: 2.6, hemi: 0.8, iron: 0x42444e, rust: 0x54342c, rock: 0x2a2a30, glow: 0xffd2a0, second: 0xff7a28},
];

// Only what stands near the main thing of a view is in full light; further round it falls into shadow. `place` is in the camera's measure
export const FOCUS_UNIFORMS = {focusPlace: {value: new THREE.Vector3()}, focusWide: {value: 1000}, focusDim: {value: 0.4}};
export const FOCUS_GLSL = `uniform vec3 focusPlace; uniform float focusWide, focusDim;
  float focusShade(vec3 seen) { return mix(1.0, focusDim, smoothstep(focusWide, focusWide * 2.4, distance(seen, focusPlace))); }`;

export const NOISE_GLSL = `
  float fChance(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float fNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(fChance(i), fChance(i + vec3(1,0,0)), f.x), mix(fChance(i + vec3(0,1,0)), fChance(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(fChance(i + vec3(0,0,1)), fChance(i + vec3(1,0,1)), f.x), mix(fChance(i + vec3(0,1,1)), fChance(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fCloud(vec3 p) { return fNoise(p) * 0.55 + fNoise(p * 2.7 + 7.0) * 0.3 + fNoise(p * 7.1) * 0.15; }`;

// Bends a normal by a height; only a fragment shader can use it
export const BUMP_GLSL = `
  vec3 fBump(vec3 spot, vec3 side, float high) {
    vec3 dx = dFdx(spot), dy = dFdy(spot);
    vec3 r1 = cross(dy, side), r2 = cross(side, dx);
    float det = dot(dx, r1);
    vec3 bent = abs(det) * side - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
    float long_ = length(bent);
    return long_ > 1e-7 ? bent / long_ : side;
  }`;

// The fog of the custom materials, changed by the scene as the camera sinks
export const HAZE_UNIFORMS = {hazeColour: {value: new THREE.Color(LEVELS[0].fog)}, hazeThick: {value: 0.006}};
export const HAZE_GLSL = `uniform vec3 hazeColour; uniform float hazeThick;
  vec3 haze(vec3 colour, float far_) { float h = 1.0 - exp(-hazeThick * hazeThick * far_ * far_); return mix(colour, hazeColour, clamp(h, 0.0, 1.0)); }`;

// Old iron: plates of colour, rust that runs down, bright worn spots and pits. Everything comes from the place on the part
export function buildIron(colour, {rust = 0x8a4420, much = 0.5, roughness = 0.62, metalness = 0.55, grain = 1, emissive = 0x000000} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness, metalness, emissive});
  const uniforms = {rustColour: {value: new THREE.Color(rust)}, rustMuch: {value: much}, grain: {value: grain}};
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, FOCUS_UNIFORMS);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 ironSpot;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        ironSpot = position;
        #ifdef USE_INSTANCING
          ironSpot += vec3(instanceMatrix[3].xyz) * 0.37;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 ironSpot; uniform vec3 rustColour; uniform float rustMuch, grain; float ironRust, ironHigh, ironBare;\n${NOISE_GLSL}\n${BUMP_GLSL}\n${FOCUS_GLSL}`)
      .replace("#include <fog_fragment>", "gl_FragColor.rgb *= focusShade(-vViewPosition);\n#include <fog_fragment>")
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 at = ironSpot * grain;
        float patch_ = fCloud(at * 0.42);
        float drip = fNoise(vec3(at.x * 2.3, at.y * 0.22, at.z * 2.3));
        ironRust = smoothstep(0.68 - rustMuch * 0.28, 0.88 - rustMuch * 0.2, patch_ * 0.72 + drip * 0.34) * 0.85;
        float fine = fNoise(at * 9.0);
        float pit = smoothstep(0.62, 0.8, fNoise(at * 4.1));
        ironBare = smoothstep(0.68, 0.82, fNoise(at * 1.9 + 11.0)) * (1.0 - ironRust);
        ironHigh = fine * 0.03 + ironRust * 0.05 - pit * 0.04 + fCloud(at * 1.3) * 0.08;
        diffuseColor.rgb *= 0.65 + fCloud(at * 0.9 + 3.0) * 0.7;
        diffuseColor.rgb = mix(diffuseColor.rgb, rustColour * (0.45 + fine * 0.9), ironRust);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 2.1 + 0.05, ironBare * 0.6);
        diffuseColor.rgb *= 1.0 - pit * 0.35;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + ironRust * 0.3 - ironBare * 0.25, 0.3, 1.0);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - ironRust * 0.8;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = fBump(-vViewPosition, normal, ironHigh);");
  };
  material.customProgramCacheKey = () => "forge iron";

  return material;
}

// A material that only glows, brighter than white so the glow takes it
export const buildGlow = (colour, power = 2) => new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power)});

// Shapes of one material made into one, so they are drawn at once
export function weld(shapeList) {
  const list = shapeList.map((shape) => (shape.index ? shape.toNonIndexed() : shape));
  for (const shape of list) for (const name of Object.keys(shape.attributes)) if (!["position", "normal", "uv"].includes(name)) shape.deleteAttribute(name);

  return mergeGeometries(list);
}

export const box = (wide, high, deep, x = 0, y = 0, z = 0, round = 0) =>
  (round > 0 ? new RoundedBoxGeometry(wide, high, deep, 2, round) : new THREE.BoxGeometry(wide, high, deep)).translate(x, y, z);
export const drum = (top, bottom, high, sides, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(top, bottom, high, sides).translate(x, y, z);

// Rows of rivet heads from one place to another
export function rivetRow(from, to, count, size = 0.18) {
  return Array.from({length: count}, (_, number) => {
    const share = count === 1 ? 0.5 : number / (count - 1);
    return new THREE.SphereGeometry(size, 6, 4).translate(from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share);
  });
}

// A gear wheel lying in the x-y plane: teeth, a rim, spokes with holes between them, a hub
export function buildGear(radius, {teeth = 24, deep = radius * 0.16, spokes = 5} = {}) {
  const outline = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const inner = radius * 0.87;
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    for (const [share, far] of [[0, inner], [0.2, radius], [0.55, radius], [0.75, inner]]) {
      const turn = (tooth + share) * step;
      const spot = [Math.cos(turn) * far, Math.sin(turn) * far];
      if (tooth === 0 && share === 0) outline.moveTo(...spot);
      else outline.lineTo(...spot);
    }
  }
  const [rim, hub] = [radius * 0.66, radius * 0.24];
  for (let spoke = 0; spoke < spokes; spoke += 1) {
    const from = (spoke / spokes) * Math.PI * 2 + 0.16;
    const to = ((spoke + 1) / spokes) * Math.PI * 2 - 0.16;
    const hole = new THREE.Path();
    hole.absarc(0, 0, rim, from, to, false);
    hole.absarc(0, 0, hub * 1.5, to - 0.1, from + 0.1, true);
    outline.holes.push(hole);
  }
  const wheel = new THREE.ExtrudeGeometry(outline, {depth: deep, bevelEnabled: true, bevelThickness: radius * 0.02, bevelSize: radius * 0.015, bevelSegments: 1, curveSegments: 10})
    .translate(0, 0, -deep / 2);

  return weld([wheel, drum(hub, hub, deep * 2.1, 20).rotateX(Math.PI / 2), drum(hub * 0.45, hub * 0.45, deep * 2.8, 10).rotateX(Math.PI / 2),
               new THREE.TorusGeometry(rim * 1.06, radius * 0.03, 6, 48).translate(0, 0, deep / 2),
               ...Array.from({length: spokes * 3}, (_, number) => {
                 const turn = (number / (spokes * 3)) * Math.PI * 2;
                 return new THREE.SphereGeometry(radius * 0.022, 6, 4).translate(Math.cos(turn) * radius * 0.76, Math.sin(turn) * radius * 0.76, deep / 2 + radius * 0.02);
               })]);
}

// A chain of thick links hanging from (0,0,0) down, `long` units; one link is `size` long
export function buildChainGeometry(long, size = 3.4) {
  const step = size * 0.66;
  const link = new THREE.TorusGeometry(size * 0.3, size * 0.1, 8, 14).scale(1, 1.55, 1);

  return weld(Array.from({length: Math.ceil(long / step)}, (_, number) => link.clone().rotateY(number % 2 ? Math.PI / 2 : 0).translate(0, -number * step, 0)));
}
