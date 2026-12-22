// Skeletons for the graveyard: real bone shapes, torn cloth and rusty armour, one rig for a whole army drawn with instancing, and the
// rough surface (stains, cracks, bumps) that the bones, stones, wood and iron share. Everything is a formula of the time.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildJawShape, buildSkullShape} from "./skulls.js";
import {clamp, mix, smooth} from "./song.js";

// ------------------------------------------------------------------------------------------------ noise
const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const ease = (value) => value * value * (3 - 2 * value);
export function noise3(x, y, z) {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [ease(x - ix), ease(y - iy), ease(z - iz)];
  const at = (dx, dy, dz) => hash(ix + dx, iy + dy, iz + dz);
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), fx), mix(at(0, 1, 0), at(1, 1, 0), fx), fy),
             mix(mix(at(0, 0, 1), at(1, 0, 1), fx), mix(at(0, 1, 1), at(1, 1, 1), fx), fy), fz);
}

export const GLSL_NOISE = `
  float nHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float nSoft(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(nHash(i), nHash(i + vec3(1,0,0)), f.x), mix(nHash(i + vec3(0,1,0)), nHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(nHash(i + vec3(0,0,1)), nHash(i + vec3(1,0,1)), f.x), mix(nHash(i + vec3(0,1,1)), nHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float nFbm(vec3 p) { return nSoft(p) * 0.5 + nSoft(p * 2.1 + 3.1) * 0.27 + nSoft(p * 4.3 + 7.7) * 0.15 + nSoft(p * 9.1 + 1.3) * 0.08; }`;

// Gives a standard material a surface: stains of `stain` colour, dark cracks, bumps and patches of other roughness, all fixed to the object.
// `freq`: how fine, in units of the object. `moss`: a colour that grows on what looks up. `body`: more GLSL for the colour, `glow` for emissive;
// `vertexHead` and `vertex` for the vertex shader, `head` for the fragment shader.
export function roughen(material, {freq = 14, bump = 0.02, crack = 0.6, stain = 0x3a2a18, much = 0.6, moss = null, rust = null, head = "", vertexHead = "", vertex = "", body = "", glow = "", uniforms = {}} = {}) {
  const colour = (value) => `vec3(${new THREE.Color(value).toArray().map((part) => part.toFixed(4)).join(", ")})`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vObj; varying vec3 vObjNormal; varying vec3 vWorld; flat varying float vOne;\n${vertexHead}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vObj = position; vObjNormal = normal;
        #ifdef USE_INSTANCING
          vOne = fract(float(gl_InstanceID) * 0.6180339);
          vWorld = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vOne = 0.37;
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif
        ${vertex}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vObj; varying vec3 vObjNormal; varying vec3 vWorld; flat varying float vOne;\n${GLSL_NOISE}\n${head}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 q = vObj * ${freq.toFixed(3)} + vOne * 37.0;
        float fine = nFbm(q);
        float wide = nFbm(q * 0.23 + 11.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${colour(stain)} * 3.0, smoothstep(0.42, 0.72, wide) * ${much.toFixed(3)});
        diffuseColor.rgb *= 0.62 + fine * 0.78;
        float ridge = abs(nSoft(q * 0.55 + wide * 2.0) - 0.5);
        float line = (1.0 - smoothstep(0.0, 0.022, ridge)) * smoothstep(0.44, 0.6, nSoft(q * 0.19 + 5.0));
        diffuseColor.rgb *= 1.0 - line * ${crack.toFixed(3)};
        ${rust ? `diffuseColor.rgb = mix(diffuseColor.rgb, ${colour(rust)} * (0.35 + nSoft(q * 3.0) * 1.2), smoothstep(0.46, 0.6, nFbm(q * 0.6 + 4.0)));` : ""}
        ${moss ? `float mossy = smoothstep(0.52, 0.66, nFbm(q * 0.35 + 2.0) + normalize(vObjNormal).y * 0.2);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${colour(moss)} * (0.3 + nSoft(q * 2.7) * 1.5), mossy);` : ""}
        ${body}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (fine - 0.5) * 0.45, 0.28, 1.0);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          float high = fine * 0.7 + nSoft(q * 3.7) * 0.3 - line * 0.35;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
          vec3 bent = abs(det) * normal - grad * ${bump.toFixed(4)};
          float longness = length(bent);
          if (longness > 1e-12) normal = bent / longness;
          if (!(dot(normal, normal) > 0.5)) normal = vec3(0.0, 0.0, 1.0);    // a fold without a normal of its own would turn the whole picture black
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${glow}`);
  };
  material.customProgramCacheKey = () => `rough|${freq}|${bump}|${crack}|${stain}|${much}|${moss}|${rust}|${head}|${body}|${glow}|${vertexHead}|${vertex}`;

  return material;
}

// ------------------------------------------------------------------------------------------------ shapes
// A tube through `points` whose thickness follows `radius(share)`, closed at both ends
export function tube(points, radius, sides = 6, segments = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), false, "centripetal");
  const frames = curve.computeFrenetFrames(segments);
  const spots = [];
  const indices = [];
  const at = new THREE.Vector3();
  for (let ring = 0; ring <= segments; ring += 1) {
    const share = ring / segments;
    curve.getPointAt(share, at);
    const wide = radius(share);
    for (let side = 0; side <= sides; side += 1) {
      const turn = (side / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
      spots.push(at.x + frames.normals[ring].x * c + frames.binormals[ring].x * s, at.y + frames.normals[ring].y * c + frames.binormals[ring].y * s,
                 at.z + frames.normals[ring].z * c + frames.binormals[ring].z * s);
    }
  }
  const row = sides + 1;
  for (let ring = 0; ring < segments; ring += 1) for (let side = 0; side < sides; side += 1) {
    const a = ring * row + side;
    indices.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
  }
  for (const [ring, share, flip] of [[0, 0, true], [segments, 1, false]]) {
    curve.getPointAt(share, at);
    const centre = spots.length / 3;
    spots.push(at.x, at.y, at.z);
    for (let side = 0; side < sides; side += 1) indices.push(centre, ring * row + side + (flip ? 1 : 0), ring * row + side + (flip ? 0 : 1));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
}

// Parts into one geometry with a colour at every vertex; `colour` paints those that have none
export function join(parts, colour = 0xffffff) {
  const isIndexed = parts.every((part) => part.index);
  const tint = new THREE.Color(colour);
  const list = parts.map((part) => {
    const one = !isIndexed && part.index ? part.toNonIndexed() : part;
    const count = one.attributes.position.count;
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", one.attributes.position);
    if (!one.attributes.normal) one.computeVertexNormals();
    result.setAttribute("normal", one.attributes.normal);
    let colours = one.attributes.color;
    if (!colours) {
      const data = new Float32Array(count * 3);
      for (let index = 0; index < count; index += 1) tint.toArray(data, index * 3);
      colours = new THREE.BufferAttribute(data, 3);
    }
    result.setAttribute("color", colours);
    if (parts.every((other) => other.attributes.aTear)) result.setAttribute("aTear", one.attributes.aTear);
    if (isIndexed) result.setIndex(one.index);
    return result;
  });

  return mergeGeometries(list);
}

export function dent(geometry, much, freq) {         // moves every vertex a little along its normal, so nothing stays smooth
  const spots = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const push = (noise3(x * freq + 7, y * freq + 3, z * freq + 5) - 0.5) * 2 * much;
    spots.setXYZ(index, x + normals.getX(index) * push, y + normals.getY(index) * push, z + normals.getZ(index) * push);
  }

  return geometry;
}

const BONE = new THREE.Color(0xc9bd97);
const BONE_DARK = new THREE.Color(0x6b5430);

function paintBone(geometry, freq = 18) {
  const spots = geometry.attributes.position;
  const data = new Float32Array(spots.count * 3);
  const colour = new THREE.Color();
  for (let index = 0; index < spots.count; index += 1) {
    const share = smooth(0.42, 0.72, noise3(spots.getX(index) * freq, spots.getY(index) * freq, spots.getZ(index) * freq));
    colour.copy(BONE).lerp(BONE_DARK, share * 0.8).toArray(data, index * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(data, 3));

  return geometry;
}

// A long bone from `from` to `to`: thick joints at both ends, a waist between
function limb(from, to, thick, knob, sides, segments = 10) {
  const middle = from.map((value, axis) => (value + to[axis]) / 2 + (axis === 2 ? thick * 0.5 : 0));
  return tube([from, middle, to], (share) => {
    const end = Math.min(share, 1 - share);
    return thick * (1 + (knob - 1) * Math.exp(-(((end - 0.06) / 0.09) ** 2))) * (end < 0.01 ? 0.5 : 1);
  }, sides, segments);
}

const ball = (x, y, z, size, sides, scale = [1, 1, 1]) => new THREE.SphereGeometry(size, sides, Math.max(4, sides - 2)).scale(...scale).translate(x, y, z);

// Spine, ribs, breast bone, collar bones and shoulder blades. Its origin is the low end of the back
function buildTorso(isFine) {
  const sides = isFine ? 8 : 4;
  const parts = [];
  const count = isFine ? 14 : 9;
  for (let number = 0; number < count; number += 1) {
    const y = 0.02 + (number / (count - 1)) * 0.55;
    const z = -0.045 - Math.sin((number / (count - 1)) * Math.PI) * 0.02;
    parts.push(new THREE.CylinderGeometry(0.031, 0.034, (0.55 / count) * 0.74, isFine ? 12 : 6).translate(0, y, z));
    parts.push(tube([[0, y, z - 0.02], [0, y - 0.02, z - 0.075]], (share) => 0.012 * (1 - share * 0.7), sides, 2));
    parts.push(tube([[-0.058, y, z - 0.018], [0, y + 0.006, z], [0.058, y, z - 0.018]], () => 0.009, sides, 4));
  }
  const ribs = isFine ? 9 : 6;
  for (let number = 0; number < ribs; number += 1) {
    const share = number / (ribs - 1);                       // from the top down
    const y = 0.53 - share * 0.33;
    const wide = 0.1 + Math.sin(clamp(share * 0.8 + 0.12) * Math.PI) * 0.062;
    const isFree = number >= ribs - 2;
    for (const half of [-1, 1]) {
      parts.push(tube([[half * 0.022, y, -0.07], [half * wide * 0.85, y - 0.012, -0.075], [half * wide, y - 0.042, 0.005], [half * wide * 0.66, y - 0.072, 0.082],
                       isFree ? [half * wide * 0.55, y - 0.085, 0.09] : [half * 0.02, y - 0.055, 0.108]], (s) => 0.0125 - s * 0.004, sides, isFine ? 22 : 9));
    }
  }
  parts.push(tube([[0, 0.5, 0.098], [0, 0.4, 0.112], [0, 0.26, 0.108]], (s) => 0.022 - s * 0.009, sides, 6));
  for (const half of [-1, 1]) {
    parts.push(tube([[half * 0.015, 0.52, 0.09], [half * 0.09, 0.545, 0.065], [half * 0.2, 0.53, -0.005]], (s) => 0.015 + 0.006 * Math.abs(s - 0.5), sides, 10));
    parts.push(new THREE.SphereGeometry(1, isFine ? 16 : 7, isFine ? 10 : 5).scale(0.065, 0.1, 0.012).rotateZ(half * 0.35).rotateY(-half * 0.3).translate(half * 0.098, 0.43, -0.098));
    parts.push(tube([[half * 0.05, 0.48, -0.11], [half * 0.19, 0.53, -0.04]], () => 0.012, sides, 3));
    parts.push(ball(half * 0.205, 0.515, -0.008, 0.03, isFine ? 12 : 6));
  }
  parts.push(tube([[0, 0.55, -0.045], [0, 0.62, -0.025]], () => 0.026, sides, 3));      // neck

  return join(parts.map((part) => paintBone(part)));
}

function buildPelvis(isFine) {
  const sides = isFine ? 9 : 5;
  const parts = [new THREE.CylinderGeometry(0.05, 0.02, 0.11, sides).scale(1, 1, 0.6).translate(0, 0.0, -0.06)];
  for (const half of [-1, 1]) {
    const wing = new THREE.SphereGeometry(1, isFine ? 26 : 10, isFine ? 18 : 7);
    const spots = wing.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
      const thin = 0.014 + 0.012 * Math.max(Math.abs(y), Math.abs(z)) ** 3;
      spots.setXYZ(index, x * thin - (y * y) * 0.02 * -half, y * 0.085 + Math.max(0, y) * Math.abs(z) * 0.012, z * 0.072);
    }
    wing.computeVertexNormals();
    parts.push(wing.rotateY(half * 0.62).rotateZ(-half * 0.32).translate(half * 0.093, 0.028, -0.028));
    parts.push(tube([[half * 0.1, -0.005, -0.02], [half * 0.075, -0.07, 0.03], [half * 0.012, -0.068, 0.058]], () => 0.017, sides, 8));
    parts.push(tube([[half * 0.1, -0.02, -0.035], [half * 0.06, -0.1, -0.03], [half * 0.025, -0.075, 0.03]], () => 0.014, sides, 8));
    parts.push(ball(half * 0.105, -0.022, 0, 0.036, isFine ? 12 : 6));
  }

  return join(parts.map((part) => paintBone(part)));
}

function buildUpperArm(isFine) {
  const sides = isFine ? 10 : 5;
  return join([limb([0, -0.008, 0], [0, -0.305, 0], 0.019, 1.7, sides, isFine ? 16 : 6), ball(0, -0.006, 0, 0.033, isFine ? 12 : 6)].map((part) => paintBone(part)));
}

function buildForearm(isFine) {      // with the hand
  const sides = isFine ? 8 : 4;
  const long = isFine ? 14 : 5;
  const parts = [limb([-0.018, 0, 0], [-0.026, -0.262, 0.004], 0.0115, 1.9, sides, long), limb([0.018, 0, -0.006], [0.022, -0.26, -0.004], 0.0105, 1.8, sides, long),
                 ball(0, 0, -0.008, 0.028, isFine ? 10 : 6), ball(0, -0.278, 0, 0.024, isFine ? 10 : 6, [1.4, 0.8, 0.8])];
  const count = isFine ? 4 : 3;
  for (let finger = 0; finger < count; finger += 1) {
    const x = (finger - (count - 1) / 2) * (isFine ? 0.019 : 0.026);
    const knuckle = [x * 1.5, -0.33, 0.004];
    parts.push(limb([x * 0.7, -0.285, 0], knuckle, isFine ? 0.0062 : 0.0085, 1.6, sides, isFine ? 8 : 3));
    parts.push(limb(knuckle, [x * 1.75, -0.366, 0.024], isFine ? 0.0052 : 0.0075, 1.6, sides, isFine ? 8 : 3));
    parts.push(tube([[x * 1.75, -0.366, 0.024], [x * 1.85, -0.385, 0.052], [x * 1.9, -0.387, 0.07]], (s) => 0.006 * (1 - s * 0.85), sides, 4));
  }
  parts.push(limb([-0.02, -0.28, 0.01], [-0.055, -0.318, 0.036], 0.0065, 1.5, sides, 4));
  parts.push(tube([[-0.055, -0.318, 0.036], [-0.062, -0.345, 0.062]], (s) => 0.0062 * (1 - s * 0.8), sides, 3));

  return join(parts.map((part) => paintBone(part, 30)));
}

function buildThigh(isFine) {
  const sides = isFine ? 10 : 5;
  return join([limb([0, -0.018, 0], [0, -0.43, 0], 0.025, 1.75, sides, isFine ? 18 : 6), ball(0, 0, 0, 0.034, isFine ? 12 : 6),
               ball(-0.015, -0.43, 0, 0.03, isFine ? 10 : 5), ball(0.017, -0.43, 0, 0.03, isFine ? 10 : 5)].map((part) => paintBone(part)));
}

function buildShin(isFine) {         // with the knee cap and the foot
  const sides = isFine ? 9 : 4;
  const long = isFine ? 14 : 5;
  const parts = [limb([-0.008, -0.01, 0], [-0.006, -0.415, 0], 0.019, 1.75, sides, long), limb([0.03, -0.04, -0.012], [0.026, -0.42, -0.008], 0.008, 1.8, sides, long),
                 ball(0, 0, 0.038, 0.026, isFine ? 12 : 6, [1, 1.15, 0.6]), ball(0, -0.438, -0.022, 0.03, isFine ? 10 : 6, [1, 0.85, 1.25])];
  const toes = isFine ? 5 : 3;
  for (let toe = 0; toe < toes; toe += 1) {
    const x = (toe - (toes - 1) / 2) * (isFine ? 0.017 : 0.027);
    parts.push(limb([x * 0.5, -0.438, 0], [x * 1.4, -0.458, 0.085], isFine ? 0.0075 : 0.011, 1.4, sides, isFine ? 8 : 3));
    parts.push(tube([[x * 1.4, -0.458, 0.085], [x * 1.6, -0.466, 0.138]], (s) => 0.007 * (1 - s * 0.7), sides, 3));
  }

  return join(parts.map((part) => paintBone(part, 26)));
}

// ------------------------------------------------------------------------------------------------ cloth and armour
// A piece of cloth: `place(u, v)` gives its points. Its ragged hem, holes and threads are torn out of it by its material (`aTear`)
function rag(place, wide, high, seed) {
  const spots = [];
  const tears = [];
  const indices = [];
  for (let row = 0; row <= high; row += 1) for (let column = 0; column <= wide; column += 1) {
    spots.push(...place(column / wide, row / high));
    tears.push(column / wide, row / high, 1 + seed);
  }
  for (let row = 0; row < high; row += 1) for (let column = 0; column < wide; column += 1) {
    const a = row * (wide + 1) + column;
    indices.push(a, a + wide + 1, a + 1, a + 1, a + wide + 1, a + wide + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("aTear", new THREE.Float32BufferAttribute(tears, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
}

// deep folds that open toward the hem
const fold = (u, v, phase) => (Math.sin(u * 29 + phase + v * 2) * 0.014 + Math.sin(u * 13 + phase * 2 - v * 3) * 0.012) * (0.35 + v * 1.4);

const buildTabard = (isFine) => join([
  // narrow at the collar, cut into a V that shows the breastbone, hanging askew
  rag((u, v) => [(u - 0.5) * (0.2 + Math.min(1, v * 3) * 0.06 + v * 0.1) + (v * v) * 0.02, 0.5 - v * 0.78 - Math.max(0, 0.11 - Math.abs(u - 0.5) * 0.45) * (1 - v) ** 3 + (u - 0.5) * 0.05,
                  0.128 + fold(u, v, 0) * 1.4 + v * 0.035 - Math.abs(u - 0.5) * 0.09], isFine ? 30 : 10, isFine ? 24 : 9, 2),
  rag((u, v) => [(u - 0.5) * (0.3 + v * 0.14), 0.53 - v * 1.02, -0.145 - v * 0.09 + fold(u, v, 2) * 1.5 + Math.abs(u - 0.5) * 0.08], isFine ? 30 : 10, isFine ? 28 : 9, 7)]);

const buildSkirt = (isFine) => join([rag((u, v) => {
  const turn = u * Math.PI * 2;
  const wide = 0.14 + v * 0.08 + Math.sin(turn * 9 + v * 3) * 0.018 * (v + 0.2) + Math.sin(turn * 5) * 0.012 * v;
  return [Math.sin(turn) * wide, 0.05 - v * 0.43, Math.cos(turn) * wide * 0.72 - 0.01];
}, isFine ? 72 : 22, isFine ? 16 : 6, 11)]);

// The tearing, for any cloth that has `aTear`: a ragged hem that ends in threads, and holes with frayed edges
const TEAR = {
  vertexHead: "attribute vec3 aTear; varying vec3 vTear;",
  vertex: "vTear = aTear;",
  head: "varying vec3 vTear;",
  body: `
    if (vTear.z > 0.5) {
      vec3 tearAt = vec3(vTear.x * 8.0, vTear.y * 6.0, vTear.z * 5.3);
      float torn = nFbm(tearAt * 1.25);
      float thread = nSoft(vec3(vTear.x * 130.0, vTear.y * 5.0, vTear.z));
      float hem = vTear.y + (torn - 0.5) * 0.75 + (nSoft(vec3(vTear.x * 27.0, vTear.z, 1.0)) - 0.5) * 0.2;
      if (hem > 0.82 && thread < 0.42 + (hem - 0.82) * 2.6) discard;
      float hole = torn + (thread - 0.5) * 0.09 + (nSoft(tearAt * 5.0) - 0.5) * 0.1;
      if (hole < 0.34 && vTear.y > 0.18) discard;
      // a tabard's sides are frayed too
      if ((abs(vTear.z - 3.0) < 0.2 || abs(vTear.z - 8.0) < 0.2) && abs(vTear.x - 0.5) * 2.0 + (torn - 0.5) * 0.9 + (thread - 0.5) * 0.15 > 0.86) discard;
      diffuseColor.rgb *= mix(0.45, 1.0, smoothstep(0.34, 0.43, hole)) * mix(0.6, 1.0, smoothstep(0.82, 0.7, hem)) * (0.8 + thread * 0.4);
    }`,
};

function buildHelmet(isFine) {
  const sides = isFine ? 36 : 14;
  const dome = new THREE.SphereGeometry(0.124, sides, sides / 2, 0, Math.PI * 2, 0, Math.PI * 0.46).scale(1, 1.08, 1.18);
  dent(dome, 0.006, 30);
  const parts = [dome.translate(0, 0.108, 0.006), new THREE.TorusGeometry(0.123, 0.011, 6, sides).rotateX(Math.PI / 2).scale(1, 1, 1.18).translate(0, 0.124, 0.006),
                 tube([[0, 0.245, -0.02], [0, 0.22, 0.11], [0, 0.13, 0.155], [0, 0.06, 0.15]], (s) => 0.012 - s * 0.004, 5, 10),
                 tube([[0, 0.23, -0.02], [0, 0.305, -0.01]], (s) => 0.02 * (1 - s), 6, 3)];
  for (const half of [-1, 1]) parts.push(tube([[half * 0.11, 0.15, 0], [half * 0.19, 0.185, -0.01], [half * 0.215, 0.27, 0.02]], (s) => 0.026 * (1 - s) + 0.002, isFine ? 10 : 5, isFine ? 12 : 5));

  return join(parts);
}

function buildArmour(isFine) {       // one shoulder plate with spikes, half a breast plate and a belt
  const sides = isFine ? 24 : 10;
  const parts = [];
  for (let plate = 0; plate < 3; plate += 1) {
    const shell = new THREE.SphereGeometry(0.098 - plate * 0.008, sides, sides / 2, 0, Math.PI * 2, 0, Math.PI * 0.42);
    dent(shell, 0.007, 28);
    parts.push(shell.scale(1.05, 0.85, 1.15).rotateZ(-0.35 - plate * 0.28).translate(0.205 + plate * 0.028, 0.5 - plate * 0.035, -0.01));
  }
  for (let spike = 0; spike < 3; spike += 1) parts.push(new THREE.ConeGeometry(0.02, 0.1, 6).translate(0, 0.05, 0).rotateZ(-0.55).translate(0.23, 0.565, -0.07 + spike * 0.06));
  const breast = new THREE.CylinderGeometry(0.17, 0.14, 0.24, sides, isFine ? 8 : 4, true, -1.15, 1.75);
  dent(breast, 0.009, 22);
  parts.push(breast.scale(1, 1, 0.8).translate(0, 0.37, 0.005));
  parts.push(new THREE.TorusGeometry(0.135, 0.016, 5, sides).rotateX(Math.PI / 2).scale(1, 1, 0.75).translate(0, 0.08, 0));
  parts.push(tube([[0.15, 0.53, 0.05], [0, 0.34, 0.15], [-0.13, 0.12, 0.09]], () => 0.012, 4, 10));

  return join(parts);
}

// ------------------------------------------------------------------------------------------------ the rig
export const POSE_REST = () => ({y: 0, lean: 0, roll: 0, twist: 0, bow: 0, turn: 0, tilt: 0, nod: 0, look: 0, cock: 0, jaw: 0.12,
                                 armL: [0, 0.18, 0.2], armR: [0, 0.18, 0.2], legL: [0, 0.06, 0.04], legR: [0, 0.06, 0.04]});   // arm: forward(-), out, elbow; leg: forward(-), out, knee

const PARTS = ["torso", "pelvis", "skull", "jaw", "eyes", "upperArm", "forearm", "thigh", "shin", "tabard", "skirt", "helmet", "armour"];
const TWICE = new Set(["upperArm", "forearm", "thigh", "shin"]);
const shapeCache = new Map();

function readShapes(detail) {
  if (!shapeCache.has(detail)) {
    const isFine = detail > 0;
    // a small ember deep in each socket
    const eyes = join([-0.038, 0.038].map((x) => new THREE.SphereGeometry(isFine ? 0.0055 : 0.01, isFine ? 12 : 6, isFine ? 9 : 4).translate(x, 0.076, isFine ? 0.083 : 0.095)));
    shapeCache.set(detail, {torso: buildTorso(isFine), pelvis: buildPelvis(isFine), skull: buildSkullShape(detail), jaw: buildJawShape(detail), eyes, upperArm: buildUpperArm(isFine),
                            forearm: buildForearm(isFine), thigh: buildThigh(isFine), shin: buildShin(isFine), tabard: buildTabard(isFine), skirt: buildSkirt(isFine),
                            helmet: buildHelmet(isFine), armour: buildArmour(isFine)});
  }
  return shapeCache.get(detail);
}

// the forearm and hand alone, the elbow at its origin and the fingers downward
export const readForearm = (detail = 1) => readShapes(detail).forearm;

// `fine` sets how fine the surface is: a giant needs more stains on each unit of its own
export function buildBoneMaterials({fine = 1} = {}) {
  const bone = roughen(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.68}), {freq: 26 * fine, bump: 0.011 / fine, crack: 0.75, stain: 0x5a4424, much: 0.75});
  const cloth = roughen(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.95, side: THREE.DoubleSide}), {freq: 40 * fine, bump: 0.008 / fine, crack: 0.2, stain: 0x2a2418, much: 0.8, ...TEAR});
  const metal = roughen(new THREE.MeshStandardMaterial({color: 0x6e7670, roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide}), {freq: 22 * fine, bump: 0.012 / fine, crack: 0.5, stain: 0x241a10, much: 0.7, rust: 0x6a2c0c});
  const eyes = new THREE.MeshBasicMaterial({color: 0xffffff, fog: false});

  return {bone, cloth, metal, eyes};
}

const scratch = {part: new THREE.Matrix4(), root: new THREE.Matrix4(), body: new THREE.Matrix4(), torso: new THREE.Matrix4(), skull: new THREE.Matrix4(), limb: new THREE.Matrix4(),
                 low: new THREE.Matrix4(), local: new THREE.Matrix4(), turn: new THREE.Quaternion(), euler: new THREE.Euler(), place: new THREE.Vector3(), one: new THREE.Vector3(1, 1, 1),
                 size: new THREE.Vector3(), colour: new THREE.Color(), broad: new THREE.Matrix4()};
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

function local(x, y, z, rx, ry, rz, order = "XYZ", size = 1) {
  scratch.euler.set(rx, ry, rz, order);
  scratch.turn.setFromEuler(scratch.euler);
  return scratch.local.compose(scratch.place.set(x, y, z), scratch.turn, size === 1 ? scratch.one : scratch.size.set(size, size, size));
}

// `count` skeletons. `dress(number)` says what each wears and how it is built: {tabard, skirt, helmet, armour, cloth, size, skullSize, chest,
// thick, hand}. `detail`: 0 for the army, 1 for one seen close, 2 for a giant
export function buildSkeletons(count, {materials, isFine = false, detail = isFine ? 1 : 0, dress = () => ({}), shadows = true}) {
  const shapes = readShapes(detail);
  const group = new THREE.Group();
  const meshes = {};
  const materialOf = (name) => (name === "eyes" ? materials.eyes : name === "tabard" || name === "skirt" ? materials.cloth : name === "helmet" || name === "armour" ? materials.metal : materials.bone);
  for (const name of PARTS) {
    const mesh = new THREE.InstancedMesh(shapes[name], materialOf(name), count * (TWICE.has(name) ? 2 : 1));
    mesh.frustumCulled = false;
    mesh.castShadow = shadows && name !== "eyes";
    mesh.receiveShadow = shadows && name !== "eyes";
    meshes[name] = mesh;
    group.add(mesh);
  }
  const wearList = Array.from({length: count}, (_, number) => ({size: 1, skullSize: 1.12, chest: 1, thick: 1, hand: 1, ...dress(number)}));
  const white = new THREE.Color(1, 1, 1);
  wearList.forEach((wear, number) => {
    for (const name of PARTS) {
      const isCloth = name === "tabard" || name === "skirt";
      const colour = isCloth ? scratch.colour.set(wear.cloth ?? 0x2c3a30) : name === "eyes" ? scratch.colour.setRGB(4, 1.3, 0.12) : scratch.colour.copy(white).multiplyScalar(wear.shade ?? 1);
      if (TWICE.has(name)) { meshes[name].setColorAt(number * 2, colour); meshes[name].setColorAt(number * 2 + 1, colour); } else meshes[name].setColorAt(number, colour);
    }
  });
  const put = (name, index, matrix) => meshes[name].setMatrixAt(index, matrix);

  group.hide = (number) => {
    for (const name of PARTS) {
      if (TWICE.has(name)) { put(name, number * 2, HIDDEN); put(name, number * 2 + 1, HIDDEN); } else put(name, number, HIDDEN);
    }
  };
  // `where`: {x, y, z, yaw}; `pose` as POSE_REST gives it
  // a part drawn broader than its bone, without stretching what hangs from it
  const broad = (matrix, wide, deep = wide, high = 1) => scratch.broad.copy(matrix).scale(scratch.size.set(wide, high, deep));
  group.set = (number, where, pose, eyeShine = 1) => {
    const wear = wearList[number];
    const {root, body, torso, skull, limb: upper, low, part} = scratch;
    const {chest, thick, hand} = wear;
    root.copy(local(where.x, where.y, where.z, where.pitch ?? 0, where.yaw, 0, "YXZ", wear.size));
    body.multiplyMatrices(root, local(0, 0.93 + pose.y, 0, pose.lean, 0, pose.roll));
    put("pelvis", number, broad(body, (chest + 1) / 2));
    put("skirt", number, wear.skirt ? broad(body, (chest + 1) / 2) : HIDDEN);
    torso.multiplyMatrices(body, local(0, 0.04, 0, pose.bow, pose.twist, pose.tilt));
    put("torso", number, broad(torso, chest, 1 + (chest - 1) * 0.8));
    put("tabard", number, wear.tabard ? broad(torso, chest) : HIDDEN);
    put("armour", number, wear.armour ? broad(torso, chest) : HIDDEN);
    skull.multiplyMatrices(torso, local(0, 0.615, -0.01, pose.nod, pose.look, pose.cock, "YXZ", wear.skullSize));
    put("skull", number, skull);
    put("eyes", number, skull);
    put("helmet", number, wear.helmet ? skull : HIDDEN);
    put("jaw", number, part.multiplyMatrices(skull, local(0, 0.036, 0.004, 0.09 + pose.jaw * 0.85, 0, 0)));
    for (const [at, side, arm, leg] of [[0, -1, pose.armL, pose.legL], [1, 1, pose.armR, pose.legR]]) {
      upper.multiplyMatrices(torso, local(side * 0.228 * chest, 0.51, -0.01, arm[0], 0, side * arm[1], "ZXY"));
      put("upperArm", number * 2 + at, broad(upper, thick));
      low.multiplyMatrices(upper, local(0, -0.31, 0, -arm[2], side * (arm[3] ?? 0), 0));
      put("forearm", number * 2 + at, broad(low, hand, hand, 1 + (hand - 1) * 0.35));
      upper.multiplyMatrices(body, local(side * 0.105 * (chest + 1) / 2, -0.022, 0, leg[0], 0, side * leg[1], "ZXY"));
      put("thigh", number * 2 + at, broad(upper, thick));
      low.multiplyMatrices(upper, local(0, -0.44, 0, leg[2], 0, 0));
      put("shin", number * 2 + at, broad(low, thick));
    }
    scratch.colour.setRGB(3.2 * eyeShine, 0.82 * eyeShine, 0.05 * eyeShine);
    meshes.eyes.setColorAt(number, scratch.colour);
  };
  group.finish = () => {
    for (const mesh of Object.values(meshes)) mesh.instanceMatrix.needsUpdate = true;
    meshes.eyes.instanceColor.needsUpdate = true;
  };
  group.meshes = meshes;

  return group;
}

// ------------------------------------------------------------------------------------------------ what a skeleton does
// `beat`: {number, share, power} of the steady beat; `own`: a number 0 to 1 that makes each one a little different
export function buildPose(action, t, own, beat, more = 0) {
  const p = POSE_REST();
  const half = own > 0.5 ? 1 : -1;
  const bang = (0.5 + 0.5 * Math.cos(beat.share * Math.PI * 2)) ** 2;          // full on the beat
  if (action === "stand") {
    const sway = Math.sin(t * 1.3 + own * 40);
    p.roll = sway * 0.05;
    p.bow = 0.12 + Math.sin(t * 0.9 + own * 9) * 0.06;
    p.look = Math.sin(t * 0.5 + own * 17) * 0.5;
    p.cock = half * 0.12 + sway * 0.1;
    p.nod = bang * 0.22 * beat.power;
    p.jaw = 0.08 + bang * 0.4 * beat.power;
    p.armL = [-0.15 - sway * 0.1, 0.2, 0.35];
    p.armR = [-0.1 + sway * 0.1, 0.16, 0.25];
    p.y = -bang * 0.035 * beat.power;
    p.legL = [-bang * 0.08, 0.08, bang * 0.15];
    p.legR = [-bang * 0.08, 0.08, bang * 0.15];
  } else if (action === "walk") {
    const go = (beat.number + beat.share) * Math.PI * 0.5 + own * 6;
    const [s, c] = [Math.sin(go), Math.cos(go)];
    p.lean = 0.14;
    p.bow = 0.18 + Math.abs(c) * 0.06;
    p.roll = c * 0.1;
    p.cock = -c * 0.22 + half * 0.15;
    p.look = Math.sin(go * 0.5) * 0.3;
    p.nod = -0.2;
    p.jaw = 0.15 + bang * 0.35;
    p.y = -0.05 + Math.abs(c) * 0.05;
    p.legL = [s * 0.55 - 0.1, 0.05, 0.15 + Math.max(0, -c) * 0.9];
    p.legR = [-s * 0.55 - 0.1, 0.05, 0.15 + Math.max(0, c) * 0.9];
    p.armL = own < 0.7 ? [-1.35 + s * 0.2, 0.12, 0.25 + bang * 0.2] : [s * 0.4, 0.2, 0.3];
    p.armR = own > 0.3 ? [-1.35 - s * 0.25, 0.1, 0.4] : [-s * 0.4, 0.2, 0.3];
  } else if (action === "run") {
    const go = (beat.number + beat.share) * Math.PI + own * 0.9 + (own > 0.5 ? Math.PI : 0);
    const [s, c] = [Math.sin(go), Math.cos(go)];
    p.lean = 0.42;
    p.bow = 0.16;
    p.twist = s * 0.22;
    p.nod = -0.45;
    p.cock = s * 0.08;
    p.jaw = 0.35 + bang * 0.3;
    p.y = -0.06 + Math.abs(c) * 0.13;
    p.legL = [s * 1.0 - 0.45, 0.04, 0.35 + Math.max(0, -c) * 1.45];
    p.legR = [-s * 1.0 - 0.45, 0.04, 0.35 + Math.max(0, c) * 1.45];
    p.armL = [-s * 1.1 - 0.2, 0.25, 1.35];
    p.armR = own > 0.82 ? [-2.7 + s * 0.3, 0.3, 0.5] : [s * 1.1 - 0.2, 0.25, 1.35];
  } else if (action === "crawl") {
    const go = (beat.number + beat.share) * Math.PI * 0.6 + own * 6;
    const [s, c] = [Math.sin(go), Math.cos(go)];
    p.y = -0.56 + Math.abs(c) * 0.04;
    p.lean = 1.15;
    p.bow = 0.22;
    p.roll = c * 0.12;
    p.twist = s * 0.2;
    p.nod = -1.05 + bang * 0.2;
    p.cock = half * 0.2;
    p.jaw = 0.3 + bang * 0.4;
    p.armL = [-1.75 + s * 0.6, 0.3, 0.45 + Math.max(0, c) * 0.5];
    p.armR = [-1.75 - s * 0.6, 0.3, 0.45 + Math.max(0, -c) * 0.5];
    p.legL = [-0.95 - s * 0.35, 0.14, 1.85];
    p.legR = [-0.95 + s * 0.35, 0.14, 1.85];
  } else if (action === "bang") {
    const kind = Math.floor(own * 4);
    p.y = -0.1 * bang;
    p.lean = 0.08 + bang * 0.18;
    p.bow = 0.02 + bang * 0.55 * beat.power;
    p.nod = -0.25 + bang * 0.75;
    p.jaw = 0.55 - bang * 0.4;
    p.legL = [-0.25 * bang - 0.08, 0.2, 0.45 * bang + 0.1];
    p.legR = [-0.25 * bang - 0.08, 0.2, 0.45 * bang + 0.1];
    if (kind === 0) { p.armL = [-2.75 + bang * 0.55, 0.3, 0.35]; p.armR = [-2.75 + bang * 0.55, 0.3, 0.35]; }
    else if (kind === 1) { p.armR = [-2.5 + bang * 0.9, 0.2, 0.4 + bang]; p.armL = [-0.7, 0.35, 1.6]; }
    else if (kind === 2) { p.armL = [-0.8 + bang * 0.3, 0.3, 1.5]; p.armR = [-0.9 - bang * 0.4, 0.2, 1.7]; p.twist = Math.sin((beat.number + beat.share) * Math.PI) * 0.35; }
    else { p.armL = [-2.6, 0.55 + bang * 0.2, 0.2]; p.armR = [-0.5 - bang * 0.6, 0.4, 1.0]; }
  } else if (action === "jump") {
    const up = Math.sin(beat.share * Math.PI);
    p.y = up * 0.62 * (0.6 + beat.power * 0.5) - 0.12 * bang;
    p.bow = -0.14 * up + 0.25 * bang;
    p.nod = -0.3 * up + 0.3 * bang;
    p.jaw = 0.15 + up * 0.45;
    p.legL = [-0.7 * up - 0.3 * bang, 0.14 + up * 0.1, 1.25 * up + 0.55 * bang];
    p.legR = [-0.35 * up - 0.3 * bang, 0.14 + up * 0.1, 1.5 * up + 0.55 * bang];
    p.armL = [-2.9 + bang * 0.9, 0.45, 0.25 + bang * 0.4];
    p.armR = own > 0.4 ? [-2.9 + bang * 0.9, 0.45, 0.25 + bang * 0.4] : [-0.4, 0.6, 0.6];
  } else if (action === "raise") {
    p.bow = -0.18 - bang * 0.08;
    p.nod = -0.45 - bang * 0.15;
    p.jaw = 0.25 + bang * 0.4;
    p.armL = [-2.55 - bang * 0.25, 0.55 + Math.sin(t * 1.7 + own * 30) * 0.1, 0.2];
    p.armR = [-2.55 - bang * 0.25, 0.55 - Math.sin(t * 1.5 + own * 20) * 0.1, 0.2];
    p.legL = [-0.05, 0.18, 0.08];
    p.legR = [-0.05, 0.18, 0.08];
  } else if (action === "climb") {              // `more`: 0 deep in the grave, 1 out of it
    const u = clamp(more);
    const flail = Math.sin(t * 9 + own * 20) * (1 - u) * 0.35;
    p.y = -1.5 * (1 - ease(u));
    p.lean = Math.sin(u * Math.PI) * 0.55;
    p.bow = Math.sin(u * Math.PI) * 0.25 - (1 - u) * 0.15;
    p.nod = -0.55 * (1 - u) + Math.sin(u * Math.PI) * -0.2;
    p.cock = flail;
    p.jaw = 0.55 * (1 - u * 0.6) + bang * 0.2;
    const reach = smooth(0.25, 0.55, u);
    p.armL = [mix(-2.95 + flail, -1.25, reach) * (1 - smooth(0.75, 1, u)) - 0.15 * smooth(0.75, 1, u), 0.3 + reach * 0.3, 0.35 + Math.abs(flail)];
    p.armR = [mix(-2.55 - flail, -1.1, reach) * (1 - smooth(0.8, 1, u)) - 0.1 * smooth(0.8, 1, u), 0.25 + reach * 0.35, 0.55];
    p.legL = [-Math.sin(u * Math.PI) * 1.35, 0.15, Math.sin(u * Math.PI) * 1.7];
    p.legR = [-Math.sin(u * Math.PI) * 0.25, 0.1, Math.sin(u * Math.PI) * 0.9];
  }

  return p;
}

// Two poses blended, so a change of what it does is not a jump
export function blendPose(from, to, share) {
  if (share >= 1) return to;
  const result = {};
  for (const key of Object.keys(to)) result[key] = Array.isArray(to[key]) ? to[key].map((value, index) => mix(from[key][index] ?? 0, value, share)) : mix(from[key], to[key], share);
  return result;
}
