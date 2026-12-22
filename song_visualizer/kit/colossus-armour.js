// The giant of the song "Bury Me Standing": a knight in blackened, battle-worn iron with no face, buried to the belt, his great sword planted before
// him. Broad breast over a narrow waist, shoulders, two arms with their own plates, a neck, a great helm, a torn cape. Every plate is a thick
// curved sheet with a rolled rim and rivets; the iron has dents, scratches, rust, sand that lies on what looks up, and edges worn bright. Nothing
// of a film or game: the helmet, the sign on the banner and the sword are of our own design.
//
// Places are the giant's own: y = 0 is the surface of the sand at his belt, +z is in front of him.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

const UPPER_LONG = 8.3;
const FORE_LONG = 9;
const SHOULDER = [8.4, 13.3, 0];
const UP = new THREE.Vector3(0, 1, 0);
const BLADE_LONG = 15.5;
const LOW_HAND = 1.85;                              // heights above the guard: the gauntlet that holds the grip,
const POMMEL_HIGH = 4.6;                            // the flat disc of the pommel,
const TOP_HAND = 6.45;                              // and the gauntlet that rests over it
export const GRIP_HIGH = 3;                         // the middle of the grip above the guard

export const NOISE3 = `
  float chance3(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.37, 0.73)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float soft3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(chance3(i), chance3(i + vec3(1,0,0)), f.x), mix(chance3(i + vec3(0,1,0)), chance3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(chance3(i + vec3(0,0,1)), chance3(i + vec3(1,0,1)), f.x), mix(chance3(i + vec3(0,1,1)), chance3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

const BUMP = `
  vec3 bumpBy(vec3 spot, vec3 side, float high) {
    vec3 dx = dFdx(spot), dy = dFdy(spot);
    vec3 r1 = cross(dy, side), r2 = cross(side, dx);
    float det = dot(dx, r1);
    vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
    vec3 bent = abs(det) * side - slope;
    float long_ = length(bent);
    return long_ > 1e-7 ? bent / long_ : side;
  }`;

// Blackened iron. `aEdge` of the geometry says how near a spot is to an edge: there the black is worn off to bright steel.
// `uniforms.heat` lights embers in the deepest dirt, `uniforms.clock` moves them. `sandy`: how much sand lies on it.
export function buildIron(uniforms, {colour = 0x3b3d42, roughness = 0.6, metalness = 0.76, grain = 1, wear = 1, sandy = 1, dull = 0} = {}) {
  // `dull` 1: the knight's own iron, with 30 parts in 100 less shine, more scratches and sand packed into its hollows
  const material = new THREE.MeshStandardMaterial({color: colour, roughness, metalness});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {grain: {value: grain}, wear: {value: wear}, sandy: {value: sandy}, dull: {value: dull}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aEdge; varying vec3 vSpot; varying float vEdge;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position; vEdge = aEdge;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float heat, clock, grain, wear, sandy, dull; varying vec3 vSpot; varying float vEdge;
        ${NOISE3}${BUMP}
        float ironHigh, bare, rust, soot, scratch;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vSpot * grain;
        float fine = length(fwidth(p));
        float fade = clamp(1.3 - fine * 3.0, 0.0, 1.0);
        float cloud = soft3(p * 0.65) * 0.6 + soft3(p * 1.9) * 0.4;
        rust = smoothstep(0.52, 0.72, soft3(p * 0.8 + 7.0) * 0.62 + soft3(p * 3.7) * 0.38) * wear;
        soot = smoothstep(0.55, 0.85, soft3(vec3(p.x * 3.6, p.y * 0.3, p.z * 3.6))) * wear;
        float lineOne = abs(soft3(vec3(p.x * 1.1 + p.y * 0.8, (p.y - p.x * 0.75) * 11.0, p.z * 1.2)) - 0.5);
        float lineTwo = abs(soft3(vec3((p.x + p.y * 0.55) * 10.0, p.y * 1.3 - p.x * 0.4, p.z * 9.0)) - 0.5);
        scratch = max((1.0 - smoothstep(0.012, 0.05, lineOne)) * smoothstep(0.45 - dull * 0.14, 0.68 - dull * 0.14, soft3(p * 1.4 + 3.0)),
                      (1.0 - smoothstep(0.01, 0.04, lineTwo)) * smoothstep(0.52 - dull * 0.14, 0.72 - dull * 0.14, soft3(p * 1.1 + 13.0))) * fade * wear;
        float chip = soft3(p * 4.5) * 0.6 + soft3(p * 11.0) * 0.4;
        bare = clamp(smoothstep(0.46, 0.95, vEdge + (chip - 0.5) * 1.25) * wear + scratch * 0.75, 0.0, 1.0);
        float dent = smoothstep(0.6, 0.84, soft3(p * 1.35 + 11.0));
        float pit = smoothstep(0.64, 0.8, soft3(p * 6.5)) * fade;
        ironHigh = (soft3(p * 3.0) * 0.045 + soft3(p * 11.0) * 0.022 * fade - dent * 0.13 - pit * 0.03 - scratch * 0.014) / grain;
        vec3 tint = mix(vec3(0.7, 0.78, 0.94), vec3(1.14, 0.99, 0.84), smoothstep(0.3, 0.7, cloud));
        diffuseColor.rgb *= tint * (0.62 + cloud * 0.76);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.055, 0.03) * (0.6 + chip), rust * 0.6);
        diffuseColor.rgb *= 1.0 - soot * 0.55 - pit * 0.4;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.35, 0.38) * (0.7 + chip * 0.6), bare * 0.85);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(mix(roughness + (cloud - 0.5) * 0.3 + rust * 0.35 + soot * 0.2, 0.46, bare) + dull * 0.18, 0.34 + dull * 0.2, 1.0);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = clamp(mix(metalness * (1.0 - rust * 0.7), 0.92, bare), 0.0, 1.0) * (1.0 - dull * 0.2);`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = bumpBy(-vViewPosition, normal, ironHigh);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        // sand lies on all that looks up, and in a crust round the belt
        float upward = inverseTransformDirection(normal, viewMatrix).y;
        float grit = soft3(p * 8.0) * 0.6 + soft3(p * 23.0) * 0.4;
        float dust = smoothstep(0.72, 1.15, upward + (soft3(p * 1.7) - 0.5) * 0.8 + (grit - 0.5) * 0.9) * sandy;
        // sand packed into the hollows and joints, whichever way they look
        float packed = smoothstep(0.55, 0.74, soft3(p * 1.15 + 21.0)) * smoothstep(0.3, 0.75, grit) * (1.0 - bare) * dull;
        dust = max(dust, packed);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.11, 0.055) * (0.55 + grit * 0.9), dust * 0.72);
        roughnessFactor = mix(roughnessFactor, 0.96, dust);
        metalnessFactor = mix(metalnessFactor, 0.05, dust);
        float ember = smoothstep(0.66, 0.9, soft3(p * 1.4 + vec3(0.0, -clock * 0.9, 0.0))) * smoothstep(0.55, 0.78, soft3(p * 0.5 + 4.0)) * (1.0 - bare) * (1.0 - dust);
        totalEmissiveRadiance += vec3(1.3, 0.28, 0.02) * ember * heat * (0.15 + rust * 0.8) * fade;`);
  };
  material.customProgramCacheKey = () => "colossus iron";

  return material;
}

// ---- Building blocks of plates ----

const [e1, e2, e3, e4] = Array.from({length: 4}, () => new THREE.Vector3());

function pushTriangle(list, points, normals, edges) {
  e1.subVectors(points[1], points[0]);
  e2.subVectors(points[2], points[0]);
  e3.crossVectors(e1, e2);
  e4.copy(normals[0]).add(normals[1]).add(normals[2]);
  const order = e3.dot(e4) < 0 ? [0, 2, 1] : [0, 1, 2];
  for (const corner of order) {
    list.position.push(points[corner].x, points[corner].y, points[corner].z);
    list.normal.push(normals[corner].x, normals[corner].y, normals[corner].z);
    list.aEdge.push(edges[corner]);
  }
}

function buildGeometry(list) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(list.position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(list.normal, 3));
  geometry.setAttribute("aEdge", new THREE.Float32BufferAttribute(list.aEdge, 1));

  return geometry;
}

// Any geometry of three.js made to fit beside the plates
export function asPlate(geometry, edge = 0.2) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute("uv");
  flat.setAttribute("aEdge", new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count).fill(edge), 1));

  return flat;
}

export const buildRivet = (spot, size) => asPlate(new THREE.IcosahedronGeometry(size, 1), 0.55).translate(spot.x, spot.y, spot.z);

const buildRod = (pointList, thick, isClosed, edge = 0.8) =>
  asPlate(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pointList, isClosed, "centripetal"), pointList.length * 2, thick, 7, isClosed), edge);

// A curved sheet of iron `thick` deep. `at(u, v)` gives a spot of its outer face, `middle(spot)` a point inside, from which the face looks away.
// `ring`: the sheet closes on itself in u. It gets a rolled rim along its open sides and `rivets` along the first and last row.
export function buildSheet(at, {nu = 24, nv = 8, thick = 0.3, rim = 0.13, rivets = 0, rivetSize = 0.17, ring = false, middle = (spot) => e4.set(0, spot.y, 0), edgeWide = 0.45} = {}) {
  const spotList = [];
  const normalList = [];
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) spotList.push(at(i / nu, j / nv).clone());
  }
  const spotAt = (i, j) => spotList[j * (nu + 1) + i];
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      const left = ring && i === 0 ? nu - 1 : Math.max(i - 1, 0);
      const right = ring && i === nu ? 1 : Math.min(i + 1, nu);
      du.subVectors(spotAt(right, j), spotAt(left, j));
      dv.subVectors(spotAt(i, Math.min(j + 1, nv)), spotAt(i, Math.max(j - 1, 0)));
      const normal = new THREE.Vector3().crossVectors(du, dv);
      const out = spotAt(i, j).clone().sub(middle(spotAt(i, j)));
      if (normal.lengthSq() < 1e-10) normal.copy(out);                // a pole, where the sheet ends in a point
      normal.normalize();
      if (normal.dot(out) < 0) normal.negate();
      normalList.push(normal);
    }
  }
  const normalAt = (i, j) => normalList[j * (nu + 1) + i];

  // How far each spot is from an open side, along the sheet
  const walk = (i, j, di, dj) => {
    let way = 0;
    while (i + di >= 0 && i + di <= nu && j + dj >= 0 && j + dj <= nv) {
      way += spotAt(i, j).distanceTo(spotAt(i + di, j + dj));
      i += di;
      j += dj;
    }
    return way;
  };
  const edgeList = [];
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      const near = Math.min(walk(i, j, 0, -1), walk(i, j, 0, 1), ring ? 99 : walk(i, j, -1, 0), ring ? 99 : walk(i, j, 1, 0));
      edgeList.push(clamp(1 - near / edgeWide) * 0.85);
    }
  }
  const edgeAt = (i, j) => edgeList[j * (nu + 1) + i];

  const list = {position: [], normal: [], aEdge: []};
  const inner = spotList.map((spot, number) => spot.clone().addScaledVector(normalList[number], -thick));
  const backs = normalList.map((normal) => normal.clone().negate());
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      for (const corners of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) {
        pushTriangle(list, corners.map(([x, y]) => spotAt(x, y)), corners.map(([x, y]) => normalAt(x, y)), corners.map(([x, y]) => edgeAt(x, y)));
        const places = corners.map(([x, y]) => y * (nu + 1) + x);
        pushTriangle(list, places.map((place) => inner[place]), places.map((place) => backs[place]), [0, 0, 0]);
      }
    }
  }
  const partList = [buildGeometry(list)];

  const row = (j) => Array.from({length: nu + (ring ? 0 : 1)}, (_, i) => spotAt(i, j).clone().addScaledVector(normalAt(i, j), -thick * 0.4));
  const column = (i) => Array.from({length: nv + 1}, (_, j) => spotAt(i, j).clone().addScaledVector(normalAt(i, j), -thick * 0.4));
  if (rim > 0) {
    for (const j of [0, nv]) {
      const points = row(j);
      if (points[0].distanceTo(points[Math.floor(points.length / 2)]) > 0.3) partList.push(buildRod(points, rim, ring));
    }
    if (!ring) for (const i of [0, nu]) partList.push(buildRod(column(i), rim, false));
  }
  if (rivets > 0) {
    for (const [from, to] of [[0, 1], [nv, nv - 1]]) {
      for (let number = 0; number < rivets; number += 1) {
        const i = Math.round(((number + 0.5) / rivets) * nu);
        const step = spotAt(i, from).distanceTo(spotAt(i, to));
        const spot = spotAt(i, from).clone().lerp(spotAt(i, to), clamp(0.42 / Math.max(step, 0.01)));
        partList.push(buildRivet(spot.addScaledVector(normalAt(i, from), 0.03), rivetSize));
      }
    }
  }

  return mergeGeometries(partList);
}

const spot = new THREE.Vector3();
const power = (value, e) => Math.sign(value) * Math.abs(value) ** e;

// A band round the body from the height y0 to y1: `wide` and `deep` as half sizes for a share v of the way up, `from` and `to` the angle of the
// part of the round that it covers (0 is the front), `keel` a sharp ridge down the front
export const buildBand = ({y0, y1, wide, deep, from = -Math.PI, to = Math.PI, keel = 0, square = 0.85, z = 0, dip = 0}, options) => {
  const ring = to - from > Math.PI * 1.99;

  return buildSheet((u, v) => {
    const angle = mix(from, to, u);
    const front = Math.max(0, Math.cos(angle));
    return spot.set(power(Math.sin(angle), square) * wide(v), mix(y0, y1, v) - dip * front ** 6 * (1 - v), z + power(Math.cos(angle), square) * deep(v) + keel * front ** 7);
  }, {ring, middle: (at) => e4.set(0, at.y, z), ...options});
};

const lerpList = (list) => (v) => {
  const at = clamp(v) * (list.length - 1);
  const low = Math.floor(at);
  return mix(list[low], list[Math.min(low + 1, list.length - 1)], at - low);
};

const toPoints = (list) => list.map((p) => new THREE.Vector3(...p));

function buildSolid(partList, material) {
  const mesh = new THREE.Mesh(mergeGeometries(partList), material);
  mesh.castShadow = mesh.receiveShadow = true;

  return mesh;
}

// ---- Chain mail ----

function paintMail() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 256, height: 256});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#0b0b0d";
  pen.fillRect(0, 0, 256, 256);
  pen.lineWidth = 6;
  for (let row = -1; row < 13; row += 1) {
    for (let place = -1; place < 9; place += 1) {
      const x = place * 32 + (row % 2 ? 16 : 0);
      const y = row * 21.34;
      pen.strokeStyle = "#2c2e34";
      pen.beginPath();
      pen.ellipse(x, y, 15, 15, 0, 0, Math.PI * 2);
      pen.stroke();
      pen.strokeStyle = "#8d8984";
      pen.lineWidth = 3;
      pen.beginPath();
      pen.ellipse(x, y - 1, 15, 15, 0, 0.3, Math.PI - 0.3);
      pen.stroke();
      pen.lineWidth = 6;
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;

  return texture;
}

function buildMail(texture, wideRepeat, highRepeat) {
  const map = texture.clone();
  map.repeat.set(wideRepeat, highRepeat);
  map.needsUpdate = true;

  return new THREE.MeshStandardMaterial({map, bumpMap: map, bumpScale: 6, metalness: 0.7, roughness: 0.6, side: THREE.DoubleSide});
}

// ---- The body ----

// Broad at the breast, narrow at the belt, which lies just above the sand
function buildTorso(iron) {
  const partList = [];
  const add = (geometry) => partList.push(geometry);

  // Hips and belt
  add(buildBand({y0: -3, y1: 0.5, wide: lerpList([3.9, 3.6]), deep: lerpList([3, 2.8])}, {nu: 40, nv: 4, rivets: 20}));
  add(buildBand({y0: 0.6, y1: 2.1, wide: lerpList([3.85, 3.7]), deep: lerpList([3.05, 2.95])}, {nu: 48, nv: 3, rim: 0.22}));
  for (let stud = 0; stud < 18; stud += 1) {
    const angle = (stud / 18) * Math.PI * 2;
    add(buildRivet(spot.set(Math.sin(angle) * 3.85, 1.35, Math.cos(angle) * 3.1), 0.27));
  }
  add(asPlate(new THREE.OctahedronGeometry(1.25, 0), 0.55).scale(1, 0.95, 0.45).translate(0, 1.35, 3.3));
  // Short plates that hang from the belt over the hips
  for (const [middle, half, low] of [[-0.5, 0.36, -3.4], [0.5, 0.36, -3.4], [-1.35, 0.4, -2.6], [1.35, 0.4, -2.6], [-2.35, 0.46, -2.6], [2.35, 0.46, -2.6]]) {
    for (const [top, bottom, out] of [[1, -1, 0.3], [-0.5, low, 0.55]]) {
      add(buildSheet((u, v) => {
        const angle = middle + (u - 0.5) * 2 * half;
        const far = out + (1 - v) * 0.5;
        const point = Math.max(0, 1 - Math.abs(u - 0.5) * 2) * (1 - v) * 0.8;
        return spot.set(Math.sin(angle) * (3.75 + far), mix(bottom, top, v) - point, Math.cos(angle) * (2.95 + far));
      }, {nu: 9, nv: 4, rivets: 3}));
    }
  }
  // Belly lames, each wider than the one below
  for (const [number, y] of [2.15, 3.45, 4.75, 6.05].entries()) {
    add(buildBand({y0: y, y1: y + 1.6, wide: lerpList([3.55 + number * 0.34, 3.4 + number * 0.36]), deep: lerpList([2.95 + number * 0.17, 2.75 + number * 0.19]), keel: 0.4, dip: 0.5},
                  {nu: 48, nv: 4, rivets: 10}));
  }
  // Breast and back
  add(buildBand({y0: 7.3, y1: 16.2, wide: lerpList([4.7, 5.8, 7, 7.35, 6.4, 3.8]), deep: lerpList([3.5, 4.3, 4.75, 4.5, 3.5, 2.5]), keel: 1, square: 0.8, dip: 0.7},
                {nu: 64, nv: 22, thick: 0.4, rim: 0.22}));
  // The line of each half of the breast, and the collar
  for (const half of [-1, 1]) {
    add(buildRod(toPoints([[0.15, 8, 5.4], [half * 2.4, 9.2, 5.25], [half * 5, 11, 4.2], [half * 6.6, 13.2, 3]]), 0.19, false, 0.95));
    add(buildRod(toPoints([[half * 0.6, 14.9, 4.6], [half * 2.9, 14, 4.7], [half * 4.9, 14.6, 3.4]]), 0.17, false, 0.9));
    for (let number = 0; number < 6; number += 1) add(buildRivet(spot.set(half * (1 + number * 0.8), 15.35 - Math.sin((number / 5) * Math.PI) * 0.45, 4.2 - (number / 5) ** 2 * 1.4), 0.2));
  }
  // Gorget: the neck guard in two rings
  add(buildBand({y0: 15.7, y1: 17, wide: lerpList([4.2, 3]), deep: lerpList([3.25, 2.6]), keel: 0.4, dip: 0.8}, {nu: 40, nv: 3, rivets: 12, rivetSize: 0.14}));
  add(buildBand({y0: 16.9, y1: 17.9, wide: lerpList([2.75, 2.25]), deep: lerpList([2.45, 2.15]), keel: 0.2}, {nu: 40, nv: 3}));

  return buildSolid(partList, iron);
}

// One leg below the sand, seen only when he rises out of it: thigh, the cop of the knee, and the greave going down
function buildLeg(iron, side) {
  const group = new THREE.Group();
  const bone = (from, to, radius) => {
    const way = new THREE.Vector3().subVectors(to, from);
    const long = way.length();
    const partList = [asPlate(new THREE.CylinderGeometry(radius * 0.62, radius * 0.7, long, 16).translate(0, long / 2, 0), 0.05)];
    for (let number = 0; number < 4; number += 1) {
      partList.push(buildBand({y0: long * number * 0.23 + 0.3, y1: long * number * 0.23 + long * 0.27, wide: lerpList([radius, radius * 0.86]), deep: lerpList([radius, radius * 0.86]), keel: 0.35},
                              {nu: 28, nv: 3, rivets: 8, rivetSize: 0.13}));
    }
    const mesh = buildSolid(partList, iron);
    mesh.position.copy(from);
    mesh.quaternion.setFromUnitVectors(UP, way.normalize());
    return mesh;
  };
  const hip = new THREE.Vector3(side * 2.2, -1.5, 0);
  const knee = new THREE.Vector3(side * 3.4, -9.5, 3.4);
  const foot = new THREE.Vector3(side * 3.8, -19, 1.2);
  const cop = buildSolid([asPlate(new THREE.SphereGeometry(1.9, 24, 16), 0.2).scale(1, 1.1, 0.9).translate(knee.x, knee.y, knee.z + 0.5),
                          asPlate(new THREE.TorusGeometry(1.75, 0.28, 8, 28), 0.8).translate(knee.x, knee.y, knee.z + 1),
                          asPlate(new THREE.ConeGeometry(0.65, 2, 6), 0.55).rotateX(Math.PI / 2).translate(knee.x, knee.y, knee.z + 2.9)], iron);
  group.add(bone(hip, knee, 2.2), bone(knee, foot, 1.9), cop);

  return group;
}

// The shoulder: a low round cop with three lames below it and a tall guard at the neck side
function buildPauldron(iron, side) {
  const partList = [];
  const centre = new THREE.Vector3(side * 8.3, 14, 0);
  const middle = () => e4.copy(centre);
  // `lean`: how far from the middle of the body down the shoulder, as an angle from the top
  const shell = (from, to, radius, deep) => buildSheet((u, v) => {
    const lean = mix(to, from, v);
    const round = (u - 0.5) * Math.PI * 1.3;
    const flare = 1 + (1 - v) ** 3 * 0.12;
    return spot.set(centre.x + side * Math.sin(lean) * radius * flare, centre.y + Math.cos(lean) * radius * flare * Math.cos(round * 0.75), centre.z + Math.sin(round) * deep * flare);
  }, {nu: 30, nv: 7, thick: 0.35, rim: 0.2, rivets: 7, rivetSize: 0.2, middle});
  partList.push(shell(-0.55, 0.85, 3.7, 4.2), shell(0.6, 1.3, 3.55, 3.9), shell(1.1, 1.75, 3.35, 3.55), shell(1.55, 2.15, 3.1, 3.1));
  // What is seen from below the lames: a closed cap of dark iron
  partList.push(asPlate(new THREE.SphereGeometry(2.75, 28, 18), 0).translate(centre.x, centre.y - 0.2, centre.z));
  // Spikes along the ridge
  for (let number = 0; number < 3; number += 1) {
    const lean = 0.15 + number * 0.32;
    const out = new THREE.Vector3(side * Math.sin(lean), Math.cos(lean), 0);
    const long = 2.6 - number * 0.45;
    const cone = asPlate(new THREE.ConeGeometry(0.52 - number * 0.07, long, 6).translate(0, long / 2, 0), 0.45);
    cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, out));
    partList.push(cone.translate(centre.x + out.x * 3.6, centre.y + out.y * 3.6, -0.2), buildRivet(spot.copy(centre).addScaledVector(out, 3.75).setZ(-0.2), 0.5));
  }
  const geometry = mergeGeometries(partList).translate(-centre.x, -centre.y, -centre.z).scale(1.06, 0.84, 1).translate(centre.x, centre.y, centre.z);
  // the raised guard against cuts at the neck
  const guard = buildSheet((u, v) => {
    const z = (u - 0.5) * 5.4;
    const high = 1.8 * Math.sin(u * Math.PI) ** 0.6;
    return spot.set(side * (5.6 + v * 0.5 + (z * z) * 0.03), 15.9 + v * high - (z * z) * 0.14, z);
  }, {nu: 20, nv: 5, thick: 0.3, rim: 0.18, middle: (at) => e4.set(0, at.y, at.z)});

  return buildSolid([geometry, guard], iron);
}

function buildHelmet(iron, uniforms) {
  const partList = [];
  const slitY = 19.05;
  // Chin and mouth guard with a beak-like ridge
  partList.push(buildBand({y0: 16.05, y1: slitY - 0.22, wide: lerpList([2.35, 2.75, 2.85]), deep: lerpList([2.5, 2.95, 3.05]), keel: 1.05, square: 0.9}, {nu: 48, nv: 10, thick: 0.3, rim: 0.14}));
  // Skull: from the brow to the pointed top
  partList.push(buildBand({y0: slitY + 0.25, y1: 22.9, wide: (v) => 2.98 * Math.cos(v * 1.5) ** 0.62, deep: (v) => 3.15 * Math.cos(v * 1.5) ** 0.62, keel: 0.35, square: 0.92}, {nu: 48, nv: 12, thick: 0.3, rim: 0}));
  // The brow that juts over the eyes
  partList.push(buildBand({y0: slitY + 0.2, y1: slitY + 0.85, wide: lerpList([3.2, 3.02]), deep: lerpList([3.45, 3.15]), keel: 0.75, square: 0.92}, {nu: 48, nv: 3, thick: 0.25, rim: 0.15, rivets: 18, rivetSize: 0.11}));
  // Back and sides of the slit are closed
  partList.push(buildBand({y0: slitY - 0.3, y1: slitY + 0.3, wide: () => 2.85, deep: () => 3, from: 1.15, to: Math.PI * 2 - 1.15, square: 0.92}, {nu: 30, nv: 2, rim: 0.08}));
  // Nose bar between the eyes
  partList.push(buildRod(toPoints([[0, 20, 3.85], [0, 19.1, 3.95], [0, 18.1, 4.15], [0, 17, 3.9]]), 0.2, false, 0.95));
  // Breaths: rows of rods on both cheeks
  for (const half of [-1, 1]) {
    for (let number = 0; number < 5; number += 1) {
      const angle = half * (0.3 + number * 0.14);
      const at = (y) => new THREE.Vector3(Math.sin(angle) * 2.85, y, Math.cos(angle) * 3.02 + 1.05 * Math.cos(angle) ** 7);
      partList.push(buildRod([at(16.7), at(17.2), at(17.8 - number * 0.07)], 0.1, false, 0.75));
    }
    partList.push(buildRivet(spot.set(half * 2.93, slitY, 0.9), 0.55), buildRivet(spot.set(half * 3.1, slitY, 0.9), 0.25));
    // Swept side wings of three blades each
    for (let number = 0; number < 3; number += 1) {
      partList.push(buildSheet((u, v) => {
        const long = 5.4 - number * 1.15;
        const thin = (1 - u) * (1.15 - number * 0.18);
        return spot.set(half * (2.85 + u * (1.5 - number * 0.3) + u * u * 0.7), 19.8 - number * 0.72 + u * (2.3 - number * 0.7) + (v - 0.5) * thin, 0.9 - u * long);
      }, {nu: 14, nv: 3, thick: 0.16, rim: 0.09, middle: (at) => e4.set(0, at.y, at.z)}));
    }
  }
  // The crest: a jagged iron comb from brow to nape
  const crest = new THREE.Shape();
  const skull = (z) => 19.3 + 3.55 * Math.sqrt(Math.max(0, 1 - (z / 3.3) ** 2)) ** 0.7;
  crest.moveTo(2.9, skull(2.9) - 0.2);
  for (let tooth = 0; tooth < 9; tooth += 1) {
    const z = 2.6 - tooth * 0.64;
    crest.lineTo(z - 0.55, skull(z) + 1.25 + Math.sin((tooth / 8) * Math.PI) * 0.95);
    crest.lineTo(z - 0.52, skull(z - 0.52) + 0.35);
  }
  crest.lineTo(-3.3, skull(-3.2) - 0.4);
  crest.lineTo(0, 21.6);
  partList.push(asPlate(new THREE.ExtrudeGeometry(crest, {depth: 0.24, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 1}), 0.35).rotateY(-Math.PI / 2).translate(0.12, 0, 0));
  const group = new THREE.Group();

  // The dark inside and the two embers that look out of it
  const dark = new THREE.Mesh(new THREE.SphereGeometry(2.55, 24, 16).scale(1, 1.15, 1.05).translate(0, 19, 0), new THREE.MeshBasicMaterial({color: 0x020101}));
  const fire = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {clock: uniforms.clock, rage: uniforms.rage},
    vertexShader: "varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float clock, rage; varying vec2 at; ${NOISE3}
      void main() {
        float flick = soft3(vec3(at.x * 3.0, at.y * 2.0 - clock * 5.0, clock));
        float core = exp(-dot(at * vec2(2.2, 3.4), at * vec2(2.2, 3.4)));
        float halo = exp(-dot(at * vec2(1.3, 1.6), at * vec2(1.3, 1.6)) * 1.5) * smoothstep(1.0, 0.6, length(at)) * flick;
        vec3 colour = vec3(3.6, 1.25, 0.2) * core + vec3(1.3, 0.22, 0.02) * halo;
        gl_FragColor = vec4(colour * (0.55 + rage), 1.0);
      }`,
  });
  group.add(buildSolid(partList, iron), dark);
  for (const half of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.1), fire);
    eye.position.set(half * 1.05, slitY, 3.02);
    eye.rotation.set(0, half * 0.3, half * 0.1);
    group.add(eye);
  }
  const light = new THREE.PointLight(0xff7a22, 12, 9, 1.4);
  light.position.set(0, slitY - 0.4, 5);
  group.add(light);

  return {group, light};
}

// One bone of an arm from 0 to `long` along +y: chain mail inside, plates round it
function buildUpperArm(iron, mail) {
  const group = new THREE.Group();
  const under = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.4, UPPER_LONG, 24, 1, true).translate(0, UPPER_LONG / 2, 0), mail);
  const partList = [];
  for (const [y0, y1, low, high] of [[2.2, 4.2, 1.72, 1.6], [4, 6, 1.66, 1.48], [5.8, 7.4, 1.54, 1.34]]) {
    partList.push(buildBand({y0, y1, wide: lerpList([high, low]), deep: lerpList([high, low]), keel: 0.3, square: 0.92}, {nu: 32, nv: 4, rivets: 9, rivetSize: 0.13}));
  }
  group.add(under, buildSolid(partList, iron));
  group.traverse((part) => { part.castShadow = part.receiveShadow = true; });

  return group;
}

function buildForeArm(iron, mail) {
  const group = new THREE.Group();
  const under = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, FORE_LONG, 24, 1, false).translate(0, FORE_LONG / 2, 0), mail);
  const partList = [];
  partList.push(buildBand({y0: 1.7, y1: 6.8, wide: lerpList([1.5, 1.75, 1.15]), deep: lerpList([1.5, 1.75, 1.15]), keel: 0.45, square: 0.92}, {nu: 36, nv: 10, rivets: 10, rivetSize: 0.14}));
  for (const y of [2.6, 5.7]) partList.push(buildBand({y0: y, y1: y + 0.4, wide: () => 1.74, deep: () => 1.74, keel: 0.45, square: 0.92}, {nu: 36, nv: 2, thick: 0.18, rim: 0.09}));
  // The cuff of the gauntlet, flared and closed round the wrist
  partList.push(buildBand({y0: 6.7, y1: 8.5, wide: lerpList([1.2, 1.75]), deep: lerpList([1.2, 1.75]), square: 0.92}, {nu: 36, nv: 4, rim: 0.18, rivets: 12, rivetSize: 0.13}));
  partList.push(asPlate(new THREE.SphereGeometry(1.25, 20, 12), 0.15).translate(0, 8.35, 0));
  // The cop of the elbow: a dome with a fan behind it
  partList.push(buildSheet((u, v) => {
    const round = u * Math.PI * 2;
    const far = v * 2.3;
    return spot.set(Math.sin(round) * far, Math.cos(round) * far * 0.9 + 0.3, -2.4 + v * v * 1.3);
  }, {nu: 30, nv: 6, ring: true, rim: 0.19, middle: () => e4.set(0, 0.3, 0)}));
  partList.push(asPlate(new THREE.ConeGeometry(0.5, 1.7, 6), 0.55).rotateX(-Math.PI / 2).translate(0, 0.3, -3.1), asPlate(new THREE.SphereGeometry(1.45, 20, 14), 0.2));
  for (let number = 0; number < 6; number += 1) {
    const round = (number / 6) * Math.PI * 2;
    partList.push(buildRivet(spot.set(Math.sin(round) * 1.3, Math.cos(round) * 1.2 + 0.3, -1.95), 0.17));
  }
  group.add(under, buildSolid(partList, iron));
  group.traverse((part) => { part.castShadow = part.receiveShadow = true; });

  return group;
}

// ---- The sword ----

// The flat of the blade looks to +z, the guard is at y = 0, the tip at -BLADE_LONG, the grip goes up
function buildBladeShape() {
  const list = {position: [], normal: [], aEdge: []};
  // broad at the guard, drawn in above the middle, swelling again before the long point: a leaf of a blade, not a plank
  const wideAt = (share) => {
    const body = 2.35 - Math.sin(clamp(share / 0.6) * Math.PI * 0.62) * 0.85 + smooth(0.34, 0.66, share) * 0.32;
    return (share < 0.66 ? body : body * Math.max(0, 1 - (share - 0.66) / 0.34) ** 0.85) + (share > 0.06 && share < 0.1 ? 0.35 * (1 - Math.abs(share - 0.08) / 0.02) : 0);
  };
  const section = (share) => {
    const wide = wideAt(share);
    const deep = 0.45 * (share < 0.87 ? 1 : (1 - share) / 0.13);
    const y = -share * BLADE_LONG;
    return [[-wide, 0, 1], [-wide * 0.64, deep, 0.15], [wide * 0.64, deep, 0.15], [wide, 0, 1], [wide * 0.64, -deep, 0.15], [-wide * 0.64, -deep, 0.15]]
      .map(([x, z, edge]) => ({point: new THREE.Vector3(x, y, z), edge}));
  };
  const steps = 60;
  for (let step = 0; step < steps; step += 1) {
    const [upper, lower] = [section(step / steps), section((step + 1) / steps)];
    for (let side = 0; side < 6; side += 1) {
      const next = (side + 1) % 6;
      for (const corners of [[upper[side], upper[next], lower[next]], [upper[side], lower[next], lower[side]]]) {
        const normal = new THREE.Vector3().subVectors(corners[1].point, corners[0].point).cross(e1.subVectors(corners[2].point, corners[0].point)).normalize();
        const out = e2.copy(corners[0].point).add(corners[1].point).add(corners[2].point).multiplyScalar(1 / 3).setY(0);
        if (normal.dot(out) < 0) normal.negate();
        if (Number.isFinite(normal.x) && normal.lengthSq() > 0.5) pushTriangle(list, corners.map((corner) => corner.point), [normal, normal, normal], corners.map((corner) => corner.edge));
      }
    }
  }

  return buildGeometry(list);
}

// The light that runs up the blade from its point on each stroke: along both edges, down the middle, and a bright front
function buildSurge(shape) {
  const uniforms = {front: {value: -BLADE_LONG}, surge: {value: 0}, hold: {value: 0}, tint: {value: new THREE.Color(1, 0.42, 0.08)}};
  const mesh = new THREE.Mesh(shape.clone().scale(1.025, 1, 1.12), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: "attribute float aEdge; varying float edge; varying vec3 spot; void main() { edge = aEdge; spot = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float front, surge, hold; uniform vec3 tint; varying float edge; varying vec3 spot;
      void main() {
        float rim = smoothstep(0.66, 1.0, edge);
        float middle = smoothstep(0.17, 0.05, abs(spot.x));
        float behind = smoothstep(front + 1.4, front - 0.4, spot.y);
        float head = exp(-pow((spot.y - front) / 1.1, 2.0));
        float much = (rim * 1.3 + middle * 0.16) * (behind * surge + hold) + head * surge * (0.4 + rim * 2.0);
        vec3 cold = vec3(0.34, 0.46, 0.66) * pow(rim, 3.0);          // a steady pale line on both edges parts the blade from the black iron behind it
        gl_FragColor = vec4(tint * much * 1.6 + vec3(0.9, 0.8, 0.5) * head * surge * rim + cold, 1.0);
      }`}));

  return {mesh, uniforms};
}

// PJ ABSI cut into the flat of the blade, read from the guard down, between lines of knotwork: dark grooves with embers in them
function buildEngraving() {
  const [wide, high] = [1024, 256];
  const paint = (fill, stroke, strokeWide) => {
    const canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high});
    const pen = canvas.getContext("2d");
    pen.font = "bold 132px Georgia, 'Times New Roman', serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.lineJoin = "round";
    pen.letterSpacing = "12px";
    if (stroke) {
      pen.strokeStyle = stroke;
      pen.lineWidth = strokeWide;
      pen.strokeText("PJ ABSI", wide / 2, high / 2 + 6);
    }
    pen.fillStyle = fill;
    pen.fillText("PJ ABSI", wide / 2, high / 2 + 6);
    // a short run of knotwork before and after the name
    pen.strokeStyle = stroke || "rgba(255,255,255,0.3)";
    pen.lineWidth = 6;
    for (const [from, to] of [[20, 196], [wide - 196, wide - 20]]) {
      for (const shift of [0, 1]) {
        pen.beginPath();
        for (let x = from; x <= to; x += 4) pen.lineTo(x, high / 2 + Math.sin((x - from) * 0.072 + shift * Math.PI) * 34 * Math.sin(((x - from) / (to - from)) * Math.PI));
        pen.stroke();
      }
    }
    pen.fillStyle = stroke || fill;
    for (const x of [216, wide - 216]) {
      pen.beginPath();
      for (const [dx, dy] of [[0, -22], [18, 0], [0, 22], [-18, 0]]) pen.lineTo(x + dx, high / 2 + dy);
      pen.fill();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 16;
    return texture;
  };
  const colour = paint("#e0701c", "#140b07", 20);          // hot letters in a dark cut, readable on the pale steel
  colour.colorSpace = THREE.SRGBColorSpace;
  const glow = paint("#ffffff", null, 0);
  const material = new THREE.MeshStandardMaterial({map: colour, emissive: 0xff7a1a, emissiveMap: glow, emissiveIntensity: 0.85, metalness: 0.5, roughness: 0.5, transparent: true,
                                                   depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 1.7).rotateZ(-Math.PI / 2), material);
  mesh.position.set(0, -4.3, 0.47);                        // high enough that the sand never covers its end

  return mesh;
}

// Three claw cuts chiselled into the flat of the pommel
function buildPommelMark() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 256, height: 256});
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  for (const [width, colour, shift] of [[20, "#0a0807", 0], [6, "#8d877d", 7]]) {
    pen.lineWidth = width;
    pen.strokeStyle = colour;
    for (const x of [-48, 0, 48]) {
      pen.beginPath();
      pen.moveTo(156 + x + shift, 62);
      pen.quadraticCurveTo(128 + x + shift, 120, 92 + x + shift, 196);
      pen.stroke();
    }
    pen.beginPath();
    pen.arc(128, 128, 112 - shift, 0, Math.PI * 2);
    pen.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  return new THREE.Mesh(new THREE.CircleGeometry(1.2, 40), new THREE.MeshStandardMaterial({map: texture, transparent: true, roughness: 0.8, metalness: 0.3, depthWrite: false}));
}

// `iron` is the old bronze of its guard, so the hilt stands out against the black of his armour; the pommel is a flat disc of `dark` iron
function buildSword(iron, steel, leather, dark) {
  const group = new THREE.Group();
  const shape = buildBladeShape();
  const blade = new THREE.Mesh(shape, steel);
  const surge = buildSurge(shape);
  const engraving = buildEngraving();
  const partList = [];
  // Guard: a heavy bar that curves down to two hooks, with a round boss
  for (const half of [-1, 1]) {
    // two wings that sweep down from the boss and turn up again at their points
    partList.push(buildRod(toPoints([[0, 0.3, 0], [half * 2.4, 0.15, 0], [half * 4.6, -0.8, 0], [half * 6.1, -1.3, 0], [half * 6.9, -0.4, 0]]), 0.66, false, 0.45));
    partList.push(buildRivet(spot.set(half * 6.95, -0.15, 0), 0.62), buildRivet(spot.set(half * 2.6, 0.12, 0.62), 0.28), buildRivet(spot.set(half * 4.4, -0.72, 0.6), 0.23));
    for (const [along, down, long] of [[2.7, -0.95, 2.2], [4.4, -1.7, 1.6]]) partList.push(asPlate(new THREE.ConeGeometry(0.4, long, 6), 0.55).rotateZ(Math.PI - half * 0.3).translate(half * along, down, 0));
  }
  partList.push(asPlate(new THREE.CylinderGeometry(1.5, 1.5, 1.35, 8).rotateX(Math.PI / 2).scale(1.15, 0.85, 1), 0.3), asPlate(new THREE.TorusGeometry(1.15, 0.22, 8, 28), 0.8).translate(0, 0, 0.7),
                asPlate(new THREE.OctahedronGeometry(0.62, 0), 0.6).translate(0, 0, 0.85));
  for (const angle of [0, 1, 2, 3, 4, 5, 6, 7]) partList.push(buildRivet(spot.set(Math.cos(angle * 0.785) * 1.45, Math.sin(angle * 0.785) * 1.08, 0.66), 0.15));
  const fittings = buildSolid(partList, iron);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, 3, 16).translate(0, 2, 0), leather);
  const wrap = [];
  for (let turn = 0; turn < 9; turn += 1) wrap.push(new THREE.TorusGeometry(0.6 - turn * 0.004, 0.1, 6, 20).rotateX(Math.PI / 2 + 0.22).translate(0, 0.75 + turn * 0.3, 0));
  // Pommel: a flat disc with a rolled rim and a cut sign on its face
  const pommel = buildSolid([asPlate(new THREE.CylinderGeometry(1.45, 1.45, 0.6, 36).rotateX(Math.PI / 2), 0.12).translate(0, POMMEL_HIGH, 0),
                             asPlate(new THREE.TorusGeometry(1.45, 0.17, 8, 36), 0.55).translate(0, POMMEL_HIGH, 0.26),
                             asPlate(new THREE.CylinderGeometry(0.62, 0.72, 0.5, 12), 0.5).translate(0, 3.35, 0)], dark);
  const mark = buildPommelMark();
  mark.position.set(0, POMMEL_HIGH, 0.33);
  group.add(blade, surge.mesh, engraving, fittings, grip, new THREE.Mesh(mergeGeometries(wrap), leather), pommel, mark);
  group.traverse((part) => { part.castShadow = part !== engraving && part !== surge.mesh && part !== mark; part.receiveShadow = true; });
  surge.mesh.receiveShadow = false;

  return {group, surge: surge.uniforms, blade: shape};
}

// A gauntlet that holds the grip at the height `y` of the sword: the back of the hand on the side `side`, four fingers with their three bones
// closed round the front, and the thumb laid along the grip, upwards (`thumb` 1) or downwards (-1)
function buildHand(iron, side, isOnTop) {
  const partList = [];
  const at = (x, high, z) => new THREE.Vector3(x * side, high, z);          // x > 0 is towards the arm of this hand
  const bone = (from, to, thickFrom, thickTo) => {
    const way = new THREE.Vector3().subVectors(to, from);
    const long = way.length();
    const tube = asPlate(new THREE.CylinderGeometry(thickTo, thickFrom, long * 0.94, 10).translate(0, long / 2, 0), 0.16);
    const collar = asPlate(new THREE.TorusGeometry(thickFrom * 0.96, 0.055, 6, 14).rotateX(Math.PI / 2).translate(0, long * 0.14, 0), 0.9);
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, way.normalize());
    for (const shape of [tube, collar]) partList.push(shape.applyQuaternion(turn).translate(from.x, from.y, from.z));
  };
  const finger = (pointList, thick) => {
    pointList.slice(1).forEach((point, number) => bone(pointList[number], point, thick * (1 - number * 0.13), thick * (0.87 - number * 0.13)));
    pointList.forEach((point, number) => partList.push(buildRivet(point, thick * (number === 0 ? 1.3 : 1.03 - number * 0.14))));
  };
  // the back of the hand: a flat broad plate turned to the front
  const plate = (from, to, spotAt) => buildSheet((u, v) => spotAt(mix(from, to, u), v),
    {nu: 12, nv: 8, thick: 0.34, rim: 0.12, rivets: 3, rivetSize: 0.13, middle: (place) => e4.set(place.x, place.y - (isOnTop ? 1.6 : 0), place.z - 2)});
  if (isOnTop) {
    // It lies over the pommel: the plate slants from behind the disc's top down to its front, the fingers go sideways across and hang over the
    // far side, one below the other, and the thumb goes down the near side.
    partList.push(plate(0.3, 2.35, (x, v) => spot.set(x * side, mix(TOP_HAND + 0.95, TOP_HAND - 0.85, v), mix(-0.2, 1.3, v ** 0.7) + Math.sin(v * Math.PI) * 0.2)));
    [[0.65, -0.1], [0.22, 0.5], [-0.22, 0.95], [-0.66, 1.15]].forEach(([up, deep], number) => {
      const high = TOP_HAND + up;
      finger([at(0.3, high + 0.04, deep + 0.15), at(-0.6, high + 0.04, deep + 0.25), at(-1.35, high - 0.3, deep + 0.15), at(-1.68, high - 0.95, deep - 0.05)], number === 3 ? 0.19 : 0.215);
    });
    finger([at(1.9, TOP_HAND - 0.6, 0.7), at(1.82, TOP_HAND - 1.5, 0.85), at(1.3, TOP_HAND - 2.2, 0.75)], 0.32);
  } else {
    // It holds the grip: the knuckles stand in a line beyond the grip, the fingers go on sideways round it, the thumb lies across the top
    partList.push(plate(-0.05, 2.2, (x, v) => spot.set(x * side, LOW_HAND + (v - 0.5) * 2.3, 1.1 + Math.sin(v * Math.PI) * 0.18 + Math.sin(clamp(x / 2.2) * Math.PI) * 0.22)));
    for (let number = 0; number < 4; number += 1) {
      const high = LOW_HAND - 0.87 + number * 0.58;
      finger([at(-0.12, high, 1.2), at(-0.85, high - 0.04, 0.95), at(-1.12, high - 0.09, 0.05), at(-0.6, high - 0.14, -0.8)], number === 0 ? 0.19 : 0.225);
    }
    finger([at(1.75, LOW_HAND + 0.95, 0.9), at(0.85, LOW_HAND + 1.4, 1.25), at(-0.05, LOW_HAND + 1.45, 1.25), at(-0.85, LOW_HAND + 1.28, 0.8)], 0.3);
  }

  return buildSolid(partList, iron);
}

// ---- The torn banner and the torn cape on his back ----

function paintCloth(wide, high, paint) {
  const canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high});
  const pen = canvas.getContext("2d");
  paint(pen);
  for (let stain = 0; stain < 2200; stain += 1) {
    const x = (Math.sin(stain * 91.7) * 0.5 + 0.5) * wide;
    const y = (Math.sin(stain * 47.3 + 1) * 0.5 + 0.5) * high;
    pen.globalCompositeOperation = "source-atop";
    pen.fillStyle = stain % 3 ? "rgba(8,3,3,0.2)" : "rgba(210,150,100,0.07)";
    pen.fillRect(x, y, 3 + (stain % 7), 8 + (stain % 29));
  }
  // Torn: long rags at the foot, slits and holes
  pen.globalCompositeOperation = "destination-out";
  pen.beginPath();
  pen.moveTo(0, high);
  for (let tooth = 0; tooth <= 16; tooth += 1) pen.lineTo((tooth * wide) / 16, high - (tooth % 2 ? high * 0.2 + Math.sin(tooth * 7) * high * 0.14 : 20 + Math.sin(tooth * 3) * 18));
  pen.lineTo(wide, high);
  pen.fill();
  for (const [x, y, rx, ry] of [[0.19, 0.2, 14, 46], [0.79, 0.58, 30, 18], [0.33, 0.71, 12, 60], [0.66, 0.34, 9, 40], [0.01, 0.52, 34, 80], [0.99, 0.3, 26, 90], [0.55, 0.62, 7, 50]]) {
    pen.beginPath();
    pen.ellipse(x * wide, y * high, rx, ry, 0.3, 0, Math.PI * 2);
    pen.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return texture;
}

function buildCloth(texture, uniforms, key, shake, glow) {
  const cloth = new THREE.MeshStandardMaterial({map: texture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95, emissive: glow, emissiveMap: texture, emissiveIntensity: 1});
  cloth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {clock: uniforms.clock, gale: uniforms.gale});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float clock, gale;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${shake}`);
  };
  cloth.customProgramCacheKey = () => key;

  return cloth;
}

// Three claw cuts on red
function buildBanner(iron, uniforms) {
  const texture = paintCloth(512, 896, (pen) => {
    const fade = pen.createLinearGradient(0, 0, 0, 896);
    for (const [at, tint] of [[0, "#8c1f14"], [0.55, "#6a1510"], [1, "#241012"]]) fade.addColorStop(at, tint);
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 512, 896);
    pen.fillStyle = "#d9c59a";
    for (const [shift, late, thick] of [[-105, 40, 34], [10, 0, 46], [125, 30, 30]]) {
      pen.beginPath();
      pen.moveTo(345 + shift, 140 + late);
      pen.quadraticCurveTo(275 + shift + thick, 350 + late, 150 + shift, 630 + late);
      pen.quadraticCurveTo(265 + shift - thick, 330 + late, 345 + shift, 140 + late);
      pen.fill();
    }
  });
  const cloth = buildCloth(texture, uniforms, "colossus banner", `
    float far = uv.x;
    transformed.z += (sin(position.x * 0.8 - clock * (3.2 + gale) + position.y * 0.35) * 0.85 + sin(position.x * 1.9 - clock * 5.3) * 0.3) * far * (1.0 + gale * 0.7);
    transformed.y += sin(position.x * 0.55 - clock * 2.6) * far * 0.6 - far * far * 0.8 * (1.0 - gale * 0.6);`, 0x2a0602);
  const group = new THREE.Group();
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(7, 12, 30, 24).translate(3.5, -6, 0), cloth);
  flag.position.set(0, 27.2, 0);
  flag.castShadow = true;
  const pole = buildSolid([asPlate(new THREE.CylinderGeometry(0.28, 0.34, 28, 10), 0.3).translate(0, 15, 0), asPlate(new THREE.CylinderGeometry(0.2, 0.2, 7.6, 8), 0.3).rotateZ(Math.PI / 2).translate(3.4, 27.4, 0),
                           asPlate(new THREE.ConeGeometry(0.55, 2.2, 4), 0.7).translate(0, 30, 0), buildRivet(spot.set(0, 28.9, 0), 0.5)], iron);
  group.add(flag, pole);
  group.position.set(8.8, 0, -6.5);
  group.rotation.set(-0.04, -0.12, -0.13);

  return group;
}

// It hangs from his shoulders to the sand, bellies out behind him, and the wind drags its foot to one side
function buildCape(uniforms) {
  const texture = paintCloth(640, 896, (pen) => {
    const fade = pen.createLinearGradient(0, 0, 0, 896);
    for (const [at, tint] of [[0, "#2e4650"], [0.5, "#263a44"], [1, "#35201c"]]) fade.addColorStop(at, tint);
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 640, 896);
    // folds of uneven width that wander, and patches of wear
    for (let fold = 0; fold < 15; fold += 1) {
      const x = fold * 44 + Math.sin(fold * 7.7) * 30;
      pen.strokeStyle = fold % 2 ? "rgba(110,150,160,0.09)" : "rgba(0,0,0,0.26)";
      pen.lineWidth = 12 + Math.abs(Math.sin(fold * 3.1)) * 30;
      pen.beginPath();
      pen.moveTo(320 + (x - 320) * 0.6, 0);
      pen.bezierCurveTo(x + 40 * Math.sin(fold), 300, x - 50 * Math.cos(fold * 2), 600, x + Math.sin(fold * 5) * 60, 896);
      pen.stroke();
    }
    for (let patch = 0; patch < 60; patch += 1) {
      pen.fillStyle = patch % 2 ? "rgba(120,80,50,0.07)" : "rgba(0,0,0,0.09)";
      pen.beginPath();
      pen.ellipse((Math.sin(patch * 13.3) * 0.5 + 0.5) * 640, (Math.sin(patch * 5.9 + 2) * 0.5 + 0.5) * 896, 12 + (patch % 5) * 9, 20 + (patch % 7) * 11, patch, 0, Math.PI * 2);
      pen.fill();
    }
    pen.fillStyle = "#2c2a24";
    for (const x of [14, 610]) pen.fillRect(x, 0, 14, 896);
    pen.fillRect(0, 26, 640, 14);
    // burnt holes, thick towards the foot, and a foot eaten into long tongues: each with a charred brown rim
    const burn = (draw) => {
      draw();
      pen.strokeStyle = "#1c0c06";
      pen.lineWidth = 14;
      pen.stroke();
      draw();
      pen.strokeStyle = "#030201";
      pen.lineWidth = 6;
      pen.stroke();
      pen.globalCompositeOperation = "destination-out";
      draw();
      pen.fill();
      pen.globalCompositeOperation = "source-over";
    };
    const chance = (number) => Math.abs(Math.sin(number * 127.1 + 3.7) * 43758.5453) % 1;
    for (let hole = 0; hole < 26; hole += 1) {
      const [x, y] = [40 + chance(hole) * 560, 896 * (0.25 + chance(hole + 40) ** 0.6 * 0.68)];
      const size = 6 + chance(hole + 80) ** 2 * 34;
      burn(() => {
        pen.beginPath();
        for (let corner = 0; corner <= 11; corner += 1) {
          const [angle, far] = [(corner / 11) * Math.PI * 2, size * (0.45 + chance(hole * 13 + corner % 11) * 1.1)];
          pen.lineTo(x + Math.cos(angle) * far * 0.7, y + Math.sin(angle) * far * 1.4);
        }
        pen.closePath();
      });
    }
    burn(() => {
      pen.beginPath();
      pen.moveTo(-40, 940);
      for (let tooth = 0; tooth <= 28; tooth += 1) pen.lineTo((tooth * 640) / 28 + (chance(tooth) - 0.5) * 18, tooth % 2 ? 560 + chance(tooth + 7) * 230 : 810 + chance(tooth + 9) * 70);
      pen.lineTo(680, 940);
      pen.closePath();
    });
  });
  // deep folds, and flat faces so each fold catches the side light
  const cloth = buildCloth(texture, uniforms, "colossus cape", `
    float low = 1.0 - uv.y;
    float wind = 1.0 + gale * 0.8;
    transformed.x *= 0.82 + low * 0.55;
    transformed.x -= low * low * (2.2 + gale * 3.0) + sin(clock * 2.6 + position.y * 0.4) * low * (1.1 + gale);
    transformed.z -= low * 3.4 * wind + (sin(position.x * 1.5 + sin(position.y * 0.31) * 1.6 - clock * 2.4 * wind) * 1.15 + sin(position.x * 0.62 - position.y * 0.55 + clock * 3.3) * 0.9
                     + sin(position.x * 3.1 + position.y * 0.8 - clock * 5.0) * 0.22) * (0.3 + low);
    transformed.y += sin(position.x * 0.9 + clock * 3.0) * low * low * 1.2;`, 0x05090c);
  cloth.flatShading = true;
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(13, 21, 56, 64).translate(0, -10.5, 0), cloth);
  cape.position.set(0, 16, -4.4);
  cape.castShadow = true;

  return cape;
}

// The whole knight. `pose({grip, pitch, yaw, breathe, nod, turn, lean})`: where the sword's grip is, how far the blade has swung up from
// pointing into the sand (pitch: a quarter turn is straight ahead, a half turn straight up) and round to a side (yaw), and how he breathes.
// Gives the spots of the joints.
export function buildGiant() {
  const uniforms = {heat: {value: 0.5}, clock: {value: 0}, rage: {value: 0.2}, gale: {value: 0}};
  const iron = buildIron(uniforms, {dull: 1});
  const steel = buildIron(uniforms, {colour: 0x4c5563, roughness: 0.4, metalness: 0.86, grain: 0.85, wear: 0.9, sandy: 0.15});
  const bronze = buildIron(uniforms, {colour: 0x8e6432,roughness: 0.45, metalness: 0.85, grain: 1.2, wear: 0.6, sandy: 0.2, dull: 1});
  const leather = new THREE.MeshStandardMaterial({color: 0x2b130a, roughness: 0.75, metalness: 0.1});
  const texture = paintMail();

  const group = new THREE.Group();                 // all that stands in the sand
  const body = new THREE.Group();                  // what breathes and turns: everything but the sword and the legs
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.1, 7, 48, 1, true).scale(1, 1, 0.78).translate(0, -1.6, 0), buildMail(texture, 16, 6));
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.3, 11, 32, 1, true).scale(1, 1, 0.82).translate(0, 8, 0), buildMail(texture, 14, 9));
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.3, 3.6, 32, 1, true).translate(0, 18, 0), buildMail(texture, 10, 4));
  const helmet = buildHelmet(iron, uniforms);
  const neckSpot = new THREE.Group();              // the helmet turns about the neck
  neckSpot.position.set(0, 17.7, 0);
  helmet.group.scale.setScalar(1.17);
  helmet.group.position.set(0, -16.2 * 1.17, 0);
  neckSpot.add(helmet.group);
  body.add(buildTorso(iron), skirt, chest, neck, neckSpot, buildBanner(iron, uniforms), buildCape(uniforms));
  const legs = new THREE.Group();
  legs.add(buildLeg(iron, -1), buildLeg(iron, 1));
  group.add(body, legs);

  // the great blade is of paler steel than all his armour, so it reads as a sword of its own against his body
  const bladeSteel = buildIron(uniforms, {colour: 0x8793a6, roughness: 0.44, metalness: 0.84, grain: 0.85, wear: 0.9, sandy: 0.1, dull: 0.5});
  const sword = buildSword(bronze, bladeSteel, leather, iron);
  group.add(sword.group);
  // the point of the blade alone, to stick out of the sand while he lies buried
  const point = new THREE.Mesh(sword.blade, bladeSteel);
  point.castShadow = true;
  point.visible = false;
  // the gauntlets are of brighter steel than the arms, so their fingers are told apart
  const handSteel = buildIron(uniforms, {colour: 0x6a6e78, roughness: 0.46, metalness: 0.82, grain: 1.2, sandy: 0.3, dull: 1});
  const handList = [buildHand(handSteel, -1, true), buildHand(handSteel, 1, false)];
  sword.group.add(...handList);

  const armList = [-1, 1].map((side) => {
    const upper = buildUpperArm(iron, buildMail(texture, 9, 8));
    const fore = buildForeArm(iron, buildMail(texture, 8, 8));
    body.add(buildPauldron(iron, side));
    group.add(upper, fore);
    return {side, upper, fore, at: side < 0 ? TOP_HAND : LOW_HAND, shoulder: new THREE.Vector3(), elbow: new THREE.Vector3(), wrist: new THREE.Vector3()};
  });

  const right = new THREE.Vector3(1, 0, 0);
  const reach = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const turnGrip = new THREE.Quaternion();
  const roll = new THREE.Quaternion();
  const jointList = Array.from({length: 4}, () => new THREE.Vector3());

  return {group, sword: sword.group, surge: sword.surge, rowSteel: steel, point, legs, uniforms, jointList, eyeLight: helmet.light,
    pose({grip, pitch = 0, yaw = 0, breathe = 0, nod = 0, turn = 0, lean = 0}) {
      body.position.set(0, breathe * 0.22, 0);
      body.rotation.set(lean, turn * 0.35, 0);
      body.scale.set(1 + breathe * 0.008, 1, 1 + breathe * 0.012);
      neckSpot.rotation.set(nod, turn * 0.65, 0);
      body.updateMatrix();

      turnGrip.setFromAxisAngle(right, -pitch);
      sword.group.quaternion.setFromAxisAngle(UP, yaw).multiply(turnGrip);
      sword.group.position.set(0, GRIP_HIGH, 0).applyQuaternion(sword.group.quaternion).negate().add(grip);
      sword.group.updateMatrix();

      armList.forEach(({side, upper, fore, at, shoulder, elbow, wrist}, number) => {
        shoulder.set(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]).applyMatrix4(body.matrix);
        // The wrist: at the outer back of the hand
        wrist.set(side * 2.55, at, 0.45).applyMatrix4(sword.group.matrix);
        reach.subVectors(wrist, shoulder);
        const far = clamp(reach.length(), 1.5, UPPER_LONG + FORE_LONG - 0.05);
        reach.normalize();
        const along = (UPPER_LONG ** 2 - FORE_LONG ** 2 + far ** 2) / (2 * far);
        const out = Math.sqrt(Math.max(0, UPPER_LONG ** 2 - along ** 2));
        pole.set(side, -0.62, -0.2);                                   // the elbows stand out to the sides
        pole.addScaledVector(reach, -pole.dot(reach)).normalize();
        elbow.copy(shoulder).addScaledVector(reach, along).addScaledVector(pole, out);
        upper.position.copy(shoulder);
        upper.quaternion.setFromUnitVectors(UP, reach.subVectors(elbow, shoulder).normalize());
        fore.position.copy(elbow);
        reach.subVectors(wrist, elbow);
        const long = reach.length();
        fore.scale.set(1, clamp(long / FORE_LONG, 0.6, 1.6), 1);
        fore.quaternion.setFromUnitVectors(UP, reach.normalize());
        // The elbow's cop looks away from the body
        const flip = e1.set(0, 0, -1).applyQuaternion(fore.quaternion);
        const want = e2.set(side, -0.3, 0.2).addScaledVector(reach, -e2.dot(reach)).normalize();
        fore.quaternion.premultiply(roll.setFromAxisAngle(reach, Math.atan2(e3.crossVectors(flip, want).dot(reach), flip.dot(want))));
        jointList[number].copy(elbow);
        jointList[number + 2].copy(shoulder).y -= 2;
      });

      return jointList;
    }};
}
