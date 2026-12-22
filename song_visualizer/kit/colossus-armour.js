// The giant of the song "Bury Me Standing": a suit of blackened, battle-worn iron with no face, buried to the waist, his sword planted before
// him. Every plate is a thick curved sheet with a rolled rim and rivets; the iron has dents, scratches, rust and edges worn bright; chain mail
// fills the joints. Nothing of a film or game: the helmet, the sigil and the sword are of our own design.
//
// Places are the giant's own: y = 0 is the surface of the sand at his waist, +z is in front of him.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix} from "./song.js";

const UPPER_LONG = 7;
const FORE_LONG = 7.4;
const SHOULDER = [7.3, 12.8, 0.3];
const UP = new THREE.Vector3(0, 1, 0);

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
// `uniforms.heat` lights embers in the deepest dirt, `uniforms.clock` moves them.
export function buildIron(uniforms, {colour = 0x3a3d45, roughness = 0.42, metalness = 0.88, grain = 1, wear = 1} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness, metalness});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {grain: {value: grain}, wear: {value: wear}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aEdge; varying vec3 vSpot; varying float vEdge;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position; vEdge = aEdge;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float heat, clock, grain, wear; varying vec3 vSpot; varying float vEdge;
        ${NOISE3}${BUMP}
        float ironHigh, bare, rust, soot, scratch;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vSpot * grain;
        float fine = length(fwidth(p));
        float fade = clamp(1.3 - fine * 3.5, 0.0, 1.0);
        float cloud = soft3(p * 0.65) * 0.6 + soft3(p * 1.9) * 0.4;
        rust = smoothstep(0.56, 0.74, soft3(p * 0.8 + 7.0) * 0.62 + soft3(p * 3.7) * 0.38) * wear;
        soot = smoothstep(0.55, 0.85, soft3(vec3(p.x * 3.6, p.y * 0.3, p.z * 3.6))) * wear;
        float lineOne = abs(soft3(vec3(p.x * 1.1 + p.y * 0.8, (p.y - p.x * 0.75) * 11.0, p.z * 1.2)) - 0.5);
        float lineTwo = abs(soft3(vec3((p.x + p.y * 0.55) * 10.0, p.y * 1.3 - p.x * 0.4, p.z * 9.0)) - 0.5);
        scratch = max((1.0 - smoothstep(0.008, 0.035, lineOne)) * smoothstep(0.55, 0.75, soft3(p * 1.4 + 3.0)),
                      (1.0 - smoothstep(0.006, 0.025, lineTwo)) * smoothstep(0.62, 0.8, soft3(p * 1.1 + 13.0))) * fade * wear;
        float chip = soft3(p * 4.5) * 0.6 + soft3(p * 11.0) * 0.4;
        bare = clamp(smoothstep(0.42, 0.95, vEdge + (chip - 0.5) * 1.25) * wear + scratch * 0.8, 0.0, 1.0);
        float dent = smoothstep(0.62, 0.86, soft3(p * 1.35 + 11.0));
        float pit = smoothstep(0.66, 0.82, soft3(p * 6.5)) * fade;
        ironHigh = (soft3(p * 3.0) * 0.035 + soft3(p * 9.0) * 0.012 * fade - dent * 0.11 - pit * 0.022 - scratch * 0.012) / grain;
        vec3 tint = mix(vec3(0.62, 0.7, 0.92), vec3(1.15, 0.98, 0.82), smoothstep(0.3, 0.7, cloud));
        diffuseColor.rgb *= tint * (0.65 + cloud * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.065, 0.028) * (0.6 + chip), rust * 0.8);
        diffuseColor.rgb *= 1.0 - soot * 0.55 - pit * 0.35;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.37, 0.4) * (0.7 + chip * 0.6), bare * 0.85);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(mix(roughness + (cloud - 0.5) * 0.35 + rust * 0.4 + soot * 0.25, 0.27, bare), 0.16, 1.0);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = clamp(mix(metalness * (1.0 - rust * 0.6), 1.0, bare), 0.0, 1.0);`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = bumpBy(-vViewPosition, normal, ironHigh);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float ember = smoothstep(0.66, 0.9, soft3(p * 1.4 + vec3(0.0, -clock * 0.9, 0.0))) * smoothstep(0.55, 0.78, soft3(p * 0.5 + 4.0)) * (1.0 - bare);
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
      pen.strokeStyle = "#a7a39c";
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

  return new THREE.MeshStandardMaterial({map, bumpMap: map, bumpScale: 6, metalness: 0.85, roughness: 0.45, side: THREE.DoubleSide});
}

// ---- The giant ----

function buildTorso(iron) {
  const partList = [];
  const add = (geometry) => partList.push(geometry);

  // Hips and belt
  add(buildBand({y0: 0.4, y1: 2.9, wide: lerpList([5.3, 4.9]), deep: lerpList([3.7, 3.4])}, {nu: 48, nv: 4, rivets: 26}));
  add(buildBand({y0: 2.75, y1: 3.9, wide: lerpList([5.1, 4.95]), deep: lerpList([3.65, 3.55])}, {nu: 48, nv: 3, rim: 0.2}));
  for (let stud = 0; stud < 22; stud += 1) {
    const angle = (stud / 22) * Math.PI * 2;
    add(buildRivet(spot.set(Math.sin(angle) * 5.15, 3.33, Math.cos(angle) * 3.72), 0.27));
  }
  // The plates that hang from the belt over the hips
  for (const [middle, half, low] of [[-0.55, 0.36, -2.4], [0.55, 0.36, -2.4], [-1.35, 0.38, -1.8], [1.35, 0.38, -1.8], [-2.3, 0.45, -1.8], [2.3, 0.45, -1.8]]) {
    for (const [top, bottom, out] of [[2.9, 1, 0.45], [1.45, low, 0.75]]) {
      add(buildSheet((u, v) => {
        const angle = middle + (u - 0.5) * 2 * half;
        const far = out + (1 - v) * 0.7;
        const point = Math.max(0, 1 - Math.abs(u - 0.5) * 2) * (1 - v) * 0.8;
        return spot.set(Math.sin(angle) * (5.05 + far), mix(bottom, top, v) - point, Math.cos(angle) * (3.6 + far));
      }, {nu: 10, nv: 5, rivets: 4}));
    }
  }
  // Belly lames, each over the one below
  for (const [number, y] of [3.8, 5.05, 6.3].entries()) {
    add(buildBand({y0: y, y1: y + 1.55, wide: lerpList([4.75 + number * 0.22, 4.4 + number * 0.28]), deep: lerpList([3.55 + number * 0.14, 3.25 + number * 0.14]), keel: 0.45, dip: 0.55},
                  {nu: 56, nv: 4, rivets: 14}));
  }
  // Breast and back
  add(buildBand({y0: 7.55, y1: 15, wide: lerpList([5.1, 5.9, 6.65, 6.55, 5.3, 3.4]), deep: lerpList([3.75, 4.3, 4.6, 4.3, 3.4, 2.4]), keel: 0.95, square: 0.8, dip: 0.5}, {nu: 64, nv: 22, thick: 0.4, rim: 0.2}));
  // A raised collar line and a raised seam on the breast
  for (const half of [-1, 1]) {
    add(buildRod([[0.15, 8.3, 5.5], [half * 2.2, 9, 5.05], [half * 4.5, 10.6, 3.85], [half * 5.4, 12.6, 2.9]].map((p) => new THREE.Vector3(...p)), 0.16, false, 0.95));
    add(buildRod([[half * 0.7, 13.9, 4.35], [half * 2.6, 13.2, 4.3], [half * 4.2, 13.6, 3.2]].map((p) => new THREE.Vector3(...p)), 0.14, false, 0.9));
    for (let number = 0; number < 6; number += 1) add(buildRivet(spot.set(half * (1 + number * 0.72), 14.15 - Math.sin((number / 5) * Math.PI) * 0.45, 4.15 - (number / 5) ** 2 * 1.2), 0.19));
  }
  // Gorget: the neck guard in two rings
  add(buildBand({y0: 14.5, y1: 15.7, wide: lerpList([3.9, 3.1]), deep: lerpList([3.2, 2.7]), keel: 0.3, dip: 0.6}, {nu: 40, nv: 3, rivets: 14, rivetSize: 0.14}));
  add(buildBand({y0: 15.5, y1: 16.5, wide: lerpList([3.05, 2.6]), deep: lerpList([2.75, 2.45]), keel: 0.2}, {nu: 40, nv: 3}));

  const mesh = new THREE.Mesh(mergeGeometries(partList), iron);
  mesh.castShadow = mesh.receiveShadow = true;

  return mesh;
}

// The shoulder: a round cop with three lames below it and a tall guard at the neck side
function buildPauldron(iron, side) {
  const partList = [];
  const centre = new THREE.Vector3(side * 7.5, 12.6, 0.1);
  const middle = () => e4.copy(centre);
  // `out`: how far from the middle of the body down the shoulder, as an angle from the top
  const shell = (from, to, radius, deep) => buildSheet((u, v) => {
    const lean = mix(to, from, v);
    const round = (u - 0.5) * Math.PI * 1.35;
    const flare = 1 + (1 - v) ** 3 * 0.1;
    return spot.set(centre.x + side * Math.sin(lean) * radius * flare, centre.y + Math.cos(lean) * radius * flare * Math.cos(round * 0.75), centre.z + Math.sin(round) * deep * flare);
  }, {nu: 30, nv: 7, thick: 0.35, rim: 0.19, rivets: 7, rivetSize: 0.2, middle});
  partList.push(shell(-0.55, 0.85, 3.9, 4.3), shell(0.6, 1.3, 3.75, 4.05), shell(1.1, 1.75, 3.55, 3.75), shell(1.55, 2.2, 3.35, 3.4));
  // The raised guard against cuts at the neck
  partList.push(buildSheet((u, v) => {
    const z = (u - 0.5) * 5.6;
    const high = 1.9 * Math.sin(u * Math.PI) ** 0.6;
    return spot.set(side * (5.05 + v * 0.45 + (z * z) * 0.03), 15 + v * high - (z * z) * 0.14, z);
  }, {nu: 20, nv: 5, thick: 0.3, rim: 0.17, middle: (at) => e4.set(0, at.y, at.z)}));
  // What is seen from below the lames: a closed cap of dark iron
  partList.push(asPlate(new THREE.SphereGeometry(3.05, 28, 18), 0).scale(1, 0.92, 1.05).translate(centre.x + side * 0.1, centre.y - 0.1, centre.z));
  // Spikes along the ridge
  for (let number = 0; number < 3; number += 1) {
    const lean = 0.1 + number * 0.28;
    const out = new THREE.Vector3(side * Math.sin(lean), Math.cos(lean), 0);
    const long = 2.7 - number * 0.45;
    const cone = asPlate(new THREE.ConeGeometry(0.5 - number * 0.07, long, 6).translate(0, long / 2, 0), 0.45);
    cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, out));
    partList.push(cone.translate(centre.x + out.x * 3.8, centre.y + out.y * 3.8, -0.2), buildRivet(spot.copy(centre).addScaledVector(out, 3.95).setZ(-0.2), 0.52));
  }
  const mesh = new THREE.Mesh(mergeGeometries(partList), iron);
  mesh.castShadow = mesh.receiveShadow = true;

  return mesh;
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
  partList.push(buildRod([[0, 20, 3.85], [0, 19.1, 3.95], [0, 18.1, 4.15], [0, 17, 3.9]].map((p) => new THREE.Vector3(...p)), 0.2, false, 0.95));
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
  const mesh = new THREE.Mesh(mergeGeometries(partList), iron);
  mesh.castShadow = mesh.receiveShadow = true;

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
  group.add(mesh, dark);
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
  const under = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.55, UPPER_LONG, 24, 1, true).translate(0, UPPER_LONG / 2, 0), mail);
  const partList = [];
  for (const [y0, y1, low, high] of [[1.2, 3, 1.85, 1.75], [2.8, 4.6, 1.78, 1.62], [4.4, 6.1, 1.66, 1.5]]) {
    partList.push(buildBand({y0, y1, wide: lerpList([high, low]), deep: lerpList([high, low]), keel: 0.3, square: 0.92}, {nu: 32, nv: 4, rivets: 9, rivetSize: 0.13}));
  }
  const plates = new THREE.Mesh(mergeGeometries(partList), iron);
  group.add(under, plates);
  group.traverse((part) => { part.castShadow = part.receiveShadow = true; });

  return group;
}

function buildForeArm(iron, mail) {
  const group = new THREE.Group();
  const under = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, FORE_LONG, 24, 1, false).translate(0, FORE_LONG / 2, 0), mail);
  const partList = [];
  partList.push(buildBand({y0: 0.9, y1: 5.2, wide: lerpList([1.6, 1.7, 1.28]), deep: lerpList([1.6, 1.7, 1.28]), keel: 0.45, square: 0.92}, {nu: 36, nv: 10, rivets: 10, rivetSize: 0.14}));
  for (const y of [1.6, 4.3]) partList.push(buildBand({y0: y, y1: y + 0.45, wide: () => 1.8, deep: () => 1.8, keel: 0.45, square: 0.92}, {nu: 36, nv: 2, thick: 0.18, rim: 0.09}));
  // The cuff of the gauntlet, flared and closed round the wrist
  partList.push(buildBand({y0: 5.1, y1: 6.8, wide: lerpList([1.32, 1.72]), deep: lerpList([1.32, 1.72]), square: 0.92}, {nu: 36, nv: 4, rim: 0.17, rivets: 12, rivetSize: 0.13}));
  partList.push(asPlate(new THREE.SphereGeometry(1.35, 20, 12), 0.15).scale(1, 0.75, 1).translate(0, 6.5, 0));
  // The cop of the elbow: a dome with a fan behind it
  partList.push(buildSheet((u, v) => {
    const round = u * Math.PI * 2;
    const far = v * 2.1;
    return spot.set(Math.sin(round) * far, Math.cos(round) * far * 0.9 + 0.2, -2.45 + v * v * 1.25);
  }, {nu: 30, nv: 6, ring: true, rim: 0.17, middle: () => e4.set(0, 0.2, 0)}));
  partList.push(buildRivet(spot.set(0, 0.2, -2.5), 0.5));
  for (let number = 0; number < 6; number += 1) {
    const round = (number / 6) * Math.PI * 2;
    partList.push(buildRivet(spot.set(Math.sin(round) * 1.2, Math.cos(round) * 1.1 + 0.2, -2.05), 0.16));
  }
  const plates = new THREE.Mesh(mergeGeometries(partList), iron);
  group.add(under, plates);
  group.traverse((part) => { part.castShadow = part.receiveShadow = true; });

  return group;
}

// ---- The sword ----

// The flat of the blade looks to +z, the guard is at y = 0, the tip at -long, the grip goes up
const BLADE_LONG = 19;
export const GRIP_HIGH = 2.6;                       // the middle of the grip above the guard

function buildBlade(iron) {
  const list = {position: [], normal: [], aEdge: []};
  const wideAt = (share) => 1.75 * (share < 0.8 ? 1 - share * 0.18 : (1 - 0.8 * 0.18) * Math.max(0, 1 - (share - 0.8) / 0.2) ** 0.75);
  const section = (share) => {
    const wide = wideAt(share);
    const deep = 0.34 * (share < 0.88 ? 1 : (1 - share) / 0.12);
    const y = -share * BLADE_LONG;
    return [[-wide, 0, 1], [-wide * 0.66, deep, 0.15], [wide * 0.66, deep, 0.15], [wide, 0, 1], [wide * 0.66, -deep, 0.15], [-wide * 0.66, -deep, 0.15]]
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

  return new THREE.Mesh(buildGeometry(list), iron);
}

// PJ ABSI cut into the flat of the blade, read from the guard down: dark grooves with embers in them
function buildEngraving() {
  const [wide, high] = [1024, 192];
  const paint = (fill, stroke, strokeWide) => {
    const canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high});
    const pen = canvas.getContext("2d");
    pen.font = "bold 128px Georgia, 'Times New Roman', serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.lineJoin = "round";
    pen.letterSpacing = "14px";
    if (stroke) {
      pen.strokeStyle = stroke;
      pen.lineWidth = strokeWide;
      pen.strokeText("PJ ABSI", wide / 2, high / 2 + 6);
    }
    pen.fillStyle = fill;
    pen.fillText("PJ ABSI", wide / 2, high / 2 + 6);
    // thin lines with diamond ends frame the name
    pen.fillStyle = stroke || fill;
    for (const y of [20, high - 20]) pen.fillRect(130, y, wide - 260, 6);
    for (const x of [88, wide - 88]) {
      pen.beginPath();
      for (const [dx, dy] of [[0, -44], [30, 0], [0, 44], [-30, 0]]) pen.lineTo(x + dx, high / 2 + dy);
      pen.fill();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 16;
    return texture;
  };
  const colour = paint("#0a0605", "#c9c2b6", 12);
  colour.colorSpace = THREE.SRGBColorSpace;
  const glow = paint("#ffffff", null, 0);
  const material = new THREE.MeshStandardMaterial({map: colour, emissive: 0xff7a1a, emissiveMap: glow, emissiveIntensity: 1.6, metalness: 0.7, roughness: 0.35, transparent: true,
                                                   depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.72).rotateZ(-Math.PI / 2), material);
  mesh.position.set(0, -6.3, 0.355);

  return mesh;
}

function buildSword(iron, steel, leather) {
  const group = new THREE.Group();
  const blade = buildBlade(steel);
  const engraving = buildEngraving();
  const partList = [];
  // Guard: a heavy bar that curves down to two hooks
  for (const half of [-1, 1]) {
    partList.push(buildRod([[0, 0.1, 0], [half * 1.8, 0.25, 0], [half * 3.3, -0.05, 0], [half * 4.2, -0.9, 0]].map((p) => new THREE.Vector3(...p)), 0.46, false, 0.35));
    partList.push(buildRivet(spot.set(half * 4.25, -1.05, 0), 0.6), buildRivet(spot.set(half * 2.3, 0.2, 0.44), 0.2));
    const hook = asPlate(new THREE.ConeGeometry(0.34, 1.6, 6), 0.55).rotateZ(Math.PI).translate(half * 1.95, -0.9, 0);
    partList.push(hook);
  }
  partList.push(asPlate(new THREE.CylinderGeometry(1.05, 1.05, 1.1, 8).rotateX(Math.PI / 2).scale(1.15, 0.85, 1), 0.5));
  for (const angle of [0, 1, 2, 3, 4, 5, 6, 7]) partList.push(buildRivet(spot.set(Math.cos(angle * 0.785) * 0.82, Math.sin(angle * 0.785) * 0.62, 0.58), 0.13));
  // Pommel: a faceted knob with a ring round it
  partList.push(asPlate(new THREE.OctahedronGeometry(1.05, 0), 0.5).scale(1, 1.1, 0.8).translate(0, 5.75, 0), asPlate(new THREE.TorusGeometry(0.66, 0.2, 8, 20), 0.6).translate(0, 4.75, 0));
  const fittings = new THREE.Mesh(mergeGeometries(partList), iron);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 4.4, 16).translate(0, 2.5, 0), leather);
  const wrap = [];
  for (let turn = 0; turn < 13; turn += 1) wrap.push(new THREE.TorusGeometry(0.57 - turn * 0.004, 0.1, 6, 20).rotateX(Math.PI / 2 + 0.22).translate(0, 0.6 + turn * 0.31, 0));
  group.add(blade, engraving, fittings, grip, new THREE.Mesh(mergeGeometries(wrap), leather));
  group.traverse((part) => { part.castShadow = part !== engraving; part.receiveShadow = true; });

  return {group, engraving};
}

// A gauntlet that holds the grip at the height `y` of the sword: the hand comes from the side `side`, the fingers close round the front
function buildHand(iron, side, y) {
  const partList = [];
  // The back of the hand: a curved plate behind and beside the grip
  partList.push(buildSheet((u, v) => {
    const angle = side * mix(0.7, 2.5, u);
    return spot.set(Math.sin(angle) * (1.25 + Math.sin(v * Math.PI) * 0.16), y + (v - 0.5) * 2, Math.cos(angle) * (1.25 + Math.sin(v * Math.PI) * 0.16));
  }, {nu: 12, nv: 6, thick: 0.38, rim: 0.12, rivets: 4, rivetSize: 0.12, middle: (at) => e4.set(0, at.y, 0)}));
  for (let finger = 0; finger < 4; finger += 1) {
    const high = y - 0.75 + finger * 0.5;
    for (let joint = 0; joint < 3; joint += 1) {
      partList.push(buildSheet((u, v) => {
        const angle = side * (0.78 - (joint + u * 1.08) * 0.68);
        const out = 1.14 - joint * 0.09 + Math.sin(v * Math.PI) * 0.17;
        return spot.set(Math.sin(angle) * out, high + (v - 0.5) * 0.3 - (joint + u) * 0.07, Math.cos(angle) * out);
      }, {nu: 5, nv: 3, thick: 0.3, rim: 0.045, edgeWide: 0.12, middle: (at) => e4.set(0, at.y, 0)}));
    }
    // the pointed knuckle
    const knuckle = asPlate(new THREE.ConeGeometry(0.2, 0.62, 5).translate(0, 0.3, 0), 0.6).rotateX(Math.PI / 2).rotateY(side * 0.74);
    partList.push(knuckle.translate(Math.sin(side * 0.74) * 1.2, high, Math.cos(side * 0.74) * 1.2), buildRivet(spot.set(Math.sin(side * 0.1) * 1.33, high - 0.09, Math.cos(side * 0.1) * 1.33), 0.13));
  }
  // The thumb over the other side
  for (let joint = 0; joint < 2; joint += 1) {
    partList.push(buildSheet((u, v) => {
      const angle = side * (2.5 + (joint + u * 1.1) * 0.65);
      const out = 1.08 - joint * 0.1 + Math.sin(v * Math.PI) * 0.15;
      return spot.set(Math.sin(angle) * out, y + 0.75 - (joint + u) * 0.18 + (v - 0.5) * 0.6, Math.cos(angle) * out);
    }, {nu: 5, nv: 3, thick: 0.28, rim: 0.06, edgeWide: 0.16, middle: (at) => e4.set(0, at.y, 0)}));
  }
  const mesh = new THREE.Mesh(mergeGeometries(partList), iron);
  mesh.scale.set(1.28, 1.08, 1.28);                 // the fists are heavy
  mesh.position.y = -y * 0.08;
  mesh.castShadow = mesh.receiveShadow = true;

  return mesh;
}

// ---- The torn banner on his back ----

function buildBanner(iron, uniforms) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 896});
  const pen = canvas.getContext("2d");
  const fade = pen.createLinearGradient(0, 0, 0, 896);
  for (const [at, tint] of [[0, "#8c1f14"], [0.55, "#6a1510"], [1, "#241012"]]) fade.addColorStop(at, tint);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 512, 896);
  // Our own sigil: a sword standing in a half sun
  pen.strokeStyle = pen.fillStyle = "#d9c59a";
  pen.lineWidth = 22;
  pen.beginPath();
  pen.arc(256, 400, 120, Math.PI, Math.PI * 2);
  pen.stroke();
  for (let ray = 0; ray < 7; ray += 1) {
    const angle = Math.PI * (1.08 + ray * 0.14);
    pen.beginPath();
    pen.moveTo(256 + Math.cos(angle) * 148, 400 + Math.sin(angle) * 148);
    pen.lineTo(256 + Math.cos(angle) * 205, 400 + Math.sin(angle) * 205);
    pen.stroke();
  }
  pen.fillRect(238, 230, 36, 360);
  pen.fillRect(166, 290, 180, 30);
  pen.beginPath();
  pen.moveTo(238, 590);
  pen.lineTo(274, 590);
  pen.lineTo(256, 660);
  pen.fill();
  pen.fillRect(96, 420, 320, 20);
  for (let stain = 0; stain < 1400; stain += 1) {
    const x = (Math.sin(stain * 91.7) * 0.5 + 0.5) * 512;
    const y = (Math.sin(stain * 47.3 + 1) * 0.5 + 0.5) * 896;
    pen.fillStyle = stain % 3 ? "rgba(10,4,4,0.16)" : "rgba(230,190,130,0.08)";
    pen.fillRect(x, y, 3 + (stain % 7), 8 + (stain % 23));
  }
  // Torn: long rags at the foot, slits and holes
  pen.globalCompositeOperation = "destination-out";
  pen.beginPath();
  pen.moveTo(0, 896);
  for (let tooth = 0; tooth <= 16; tooth += 1) pen.lineTo(tooth * 32, 896 - (tooth % 2 ? 190 + Math.sin(tooth * 7) * 130 : 20 + Math.sin(tooth * 3) * 18));
  pen.lineTo(512, 896);
  pen.fill();
  for (const [x, y, rx, ry] of [[96, 180, 14, 46], [404, 520, 30, 18], [170, 640, 12, 60], [330, 110, 9, 34], [8, 470, 34, 80], [505, 280, 26, 90]]) {
    pen.beginPath();
    pen.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2);
    pen.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const cloth = new THREE.MeshStandardMaterial({map: texture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.92, emissive: 0x2a0602, emissiveMap: texture, emissiveIntensity: 1.2});
  cloth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {clock: uniforms.clock, gale: uniforms.gale});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float clock, gale;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float far = uv.x;
        transformed.z += (sin(position.x * 0.8 - clock * (3.2 + gale) + position.y * 0.35) * 0.85 + sin(position.x * 1.9 - clock * 5.3) * 0.3) * far * (1.0 + gale * 0.7);
        transformed.y += sin(position.x * 0.55 - clock * 2.6) * far * 0.6 - far * far * 0.8 * (1.0 - gale * 0.6);`);
  };
  cloth.customProgramCacheKey = () => "colossus banner";
  const group = new THREE.Group();
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 13, 30, 24).translate(3.75, -6.5, 0), cloth);
  flag.position.set(0, 27.2, 0);
  flag.castShadow = true;
  const partList = [asPlate(new THREE.CylinderGeometry(0.28, 0.34, 26, 10), 0.3).translate(0, 16, 0), asPlate(new THREE.CylinderGeometry(0.2, 0.2, 8, 8), 0.3).rotateZ(Math.PI / 2).translate(3.6, 27.4, 0),
                    asPlate(new THREE.ConeGeometry(0.55, 2.2, 4), 0.7).translate(0, 30, 0), buildRivet(spot.set(0, 28.9, 0), 0.5)];
  const pole = new THREE.Mesh(mergeGeometries(partList), iron);
  pole.castShadow = true;
  group.add(flag, pole);
  group.position.set(6.4, 0, -4.8);
  group.rotation.set(-0.04, -0.12, -0.14);

  return group;
}

const smoothstep01 = (share) => share * share * (3 - 2 * share);

// The whole giant. `pose({grip, pitch, yaw, breathe, nod, turn, lean})`: where the sword's grip is, how far the blade has swung up from
// pointing into the sand (pitch: a quarter turn is straight ahead, a half turn straight up) and round to a side (yaw), and how he breathes.
// Gives the spots of the joints.
export function buildGiant() {
  const uniforms = {heat: {value: 0.5}, clock: {value: 0}, rage: {value: 0.2}, gale: {value: 0}};
  const iron = buildIron(uniforms);
  const steel = buildIron(uniforms, {colour: 0x6c727c, roughness: 0.3, metalness: 0.95, grain: 0.85, wear: 0.75});
  const leather = new THREE.MeshStandardMaterial({color: 0x2b130a, roughness: 0.75, metalness: 0.1});
  const texture = paintMail();

  const group = new THREE.Group();                 // all that stands still in the sand
  const body = new THREE.Group();                  // what breathes and turns: everything but the sword
  const torso = buildTorso(iron);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 5.6, 7, 48, 1, true).scale(1, 1, 0.73).translate(0, -0.6, 0), buildMail(texture, 20, 6));
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.5, 11, 32, 1, true).scale(1, 1, 0.75).translate(0, 8.5, 0), buildMail(texture, 16, 9));
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 3, 32, 1, true).translate(0, 15.7, 0), buildMail(texture, 12, 3));
  const helmet = buildHelmet(iron, uniforms);
  const neckSpot = new THREE.Group();              // the helmet turns about the neck
  neckSpot.position.set(0, 16.2, 0);
  helmet.group.position.set(0, -16.2, 0);
  neckSpot.add(helmet.group);
  body.add(torso, skirt, chest, neck, neckSpot, buildBanner(iron, uniforms));
  group.add(body);

  const sword = buildSword(iron, steel, leather);
  group.add(sword.group);
  const handList = [buildHand(iron, -1, GRIP_HIGH + 0.85), buildHand(iron, 1, GRIP_HIGH - 0.85)];
  sword.group.add(...handList);

  const armList = [-1, 1].map((side) => {
    const pauldron = buildPauldron(iron, side);
    const upper = buildUpperArm(iron, buildMail(texture, 10, 7));
    const fore = buildForeArm(iron, buildMail(texture, 9, 7));
    body.add(pauldron);
    group.add(upper, fore);
    return {side, upper, fore, hand: handList[side < 0 ? 0 : 1], shoulder: new THREE.Vector3(), elbow: new THREE.Vector3(), wrist: new THREE.Vector3()};
  });

  const right = new THREE.Vector3(1, 0, 0);
  const reach = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const turnGrip = new THREE.Quaternion();
  const roll = new THREE.Quaternion();
  const jointList = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  return {group, sword: sword.group, uniforms, jointList, eyeLight: helmet.light,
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

      armList.forEach((arm) => {
        const {side, upper, fore, hand, shoulder, elbow, wrist} = arm;
        shoulder.set(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]).applyMatrix4(body.matrix);
        // The wrist: at the outer back of the hand
        const at = hand === handList[0] ? GRIP_HIGH + 0.85 : GRIP_HIGH - 0.85;
        wrist.set(side * 1.9, at, -0.3).applyMatrix4(sword.group.matrix);
        reach.subVectors(wrist, shoulder);
        const far = clamp(reach.length(), 1.5, UPPER_LONG + FORE_LONG - 0.05);
        reach.normalize();
        const along1 = (UPPER_LONG ** 2 - FORE_LONG ** 2 + far ** 2) / (2 * far);
        const out = Math.sqrt(Math.max(0, UPPER_LONG ** 2 - along1 ** 2));
        pole.set(side, -0.85, -0.55);
        pole.addScaledVector(reach, -pole.dot(reach)).normalize();
        elbow.copy(shoulder).addScaledVector(reach, along1).addScaledVector(pole, out);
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
        const angle = Math.atan2(e3.crossVectors(flip, want).dot(reach), flip.dot(want));
        fore.quaternion.premultiply(roll.setFromAxisAngle(reach, angle * smoothstep01(1)));
      });
      jointList[0].copy(armList[0].elbow);
      jointList[1].copy(armList[1].elbow);
      jointList[2].copy(armList[0].shoulder).setY(armList[0].shoulder.y - 2);
      jointList[3].copy(armList[1].shoulder).setY(armList[1].shoulder.y - 2);

      return jointList;
    }};
}
