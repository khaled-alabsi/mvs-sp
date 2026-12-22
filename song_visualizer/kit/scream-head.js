// The colossus of `scream`: a woman's head and shoulders of black obsidian, made from the free human form in `assets/` (see human.js),
// reshaped to a statue's face and cut into flakes of glass with veins of light. It has a jaw that turns at its joint, a throat with ridges,
// teeth, a tongue, eyes, iron bands over the mouth that burst, a mohawk of broken glass and a studded collar.
// Everything is in the units of the human form (a head is 0.25 high); it looks to +z.
import * as THREE from "three";
import {buildPart} from "./human.js";
import {NOISE} from "./scream-glsl.js";
import {clamp, mix, smooth} from "./song.js";

const PIVOT = new THREE.Vector3(0, 1.752, 0.062);    // of the jaw, below the ears
const MOUTH_Y = 1.7055;
const OPEN_MOST = 0.43;                              // radians of the jaw in the widest scream
export const MOUTH_AT = new THREE.Vector3(0, 1.69, 0.165);

const bump = (p, x, y, z, wide) => Math.exp(-((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2) / (wide * wide));
const sideBump = (p, x, y, z, wide) => bump(p, x, y, z, wide) + bump(p, -x, y, z, wide);

// From the man's form to a woman of stone: a narrow jaw, high cheekbones, a fine nose, full lips, strong brows, a long neck
function shapeFace(p) {
  const lower = smooth(1.74, 1.69, p.y) * smooth(0.03, 0.09, p.z);
  p.x *= 1 - 0.1 * lower;
  const cheek = sideBump(p, 0.052, 1.752, 0.125, 0.022);
  p.x += Math.sign(p.x) * cheek * 0.0055;
  p.z += cheek * 0.004;
  const hollow = sideBump(p, 0.048, 1.718, 0.125, 0.017);
  p.x -= Math.sign(p.x) * hollow * 0.004;
  p.z -= hollow * 0.004;
  const nose = bump(p, 0, 1.748, 0.185, 0.026);
  p.x *= 1 - 0.2 * nose;
  p.z -= bump(p, 0, 1.737, 0.19, 0.014) * 0.002;
  p.z += bump(p, 0, 1.772, 0.17, 0.014) * 0.002;
  const lip = Math.exp(-(p.x * p.x) / 0.00045 - ((p.z - 0.17) ** 2) / 0.0006);
  p.z += lip * (Math.exp(-((p.y - 1.713) ** 2) / 0.000028) * 0.0055 + Math.exp(-((p.y - 1.697) ** 2) / 0.00003) * 0.006 - Math.exp(-((p.y - 1.684) ** 2) / 0.000014) * 0.002);
  const along = clamp(Math.abs(p.x) / 0.06);
  const browY = 1.794 + 0.012 * Math.sin(along * 2.2) - 0.004 * (1 - along);
  const brow = Math.exp(-((p.y - browY) ** 2) / 0.00004) * smooth(0.075, 0.05, Math.abs(p.x)) * smooth(0.1, 0.14, p.z);
  p.z += brow * 0.0065;
  const eyes = sideBump(p, 0.034, 1.779, 0.155, 0.018);
  const ex = Math.sign(p.x) * 0.034;
  p.x = ex + (p.x - ex) * (1 + 0.14 * eyes);
  p.y = 1.779 + (p.y - 1.779) * (1 + 0.2 * eyes);
  const chin = bump(p, 0, 1.672, 0.162, 0.022);
  p.z += chin * 0.003;
  p.y -= chin * 0.003;
  const neck = smooth(1.70, 1.66, p.y) * smooth(1.45, 1.56, p.y);
  p.x *= 1 - 0.16 * neck * smooth(0.11, 0.07, Math.abs(p.x));
  p.z = 0.02 + (p.z - 0.02) * (1 - 0.1 * neck * smooth(0.11, 0.07, Math.abs(p.x)));
  return p;
}

// The two strong muscles of the neck, the collar bones and the pit between them
function shapeBust(p) {
  const front = smooth(-0.02, 0.05, p.z);
  const way = clamp((1.695 - p.y) / 0.135);            // from behind the ear (0) to the breast bone (1)
  const sx = mix(0.058, 0.014, way), sz = mix(0.035, 0.085, way);
  const muscle = Math.exp(-(((Math.abs(p.x) - sx) ** 2) + ((p.z - sz) ** 2) * 0.6) / 0.00019) * smooth(1.53, 1.56, p.y) * smooth(1.71, 1.68, p.y);
  const bone = Math.exp(-((p.y - (1.545 + Math.abs(p.x) * 0.16 - 0.012 * Math.sin(Math.abs(p.x) * 30))) ** 2) / 0.00005) * smooth(0.012, 0.03, Math.abs(p.x)) * smooth(0.19, 0.14, Math.abs(p.x)) * front;
  const pit = bump(p, 0, 1.56, 0.075, 0.018);
  const out = new THREE.Vector3(p.x, 0, p.z - 0.01).normalize();
  p.addScaledVector(out, muscle * 0.01 + bone * 0.009 - pit * 0.008);
  p.x *= 1 - 0.14 * smooth(0.09, 0.2, Math.abs(p.x));
  return p;
}

// Welds points at the same place and gives {points, triangles}
function weld(geometry, keep = () => true) {
  const from = geometry.attributes.position, index = geometry.index.array;
  const found = new Map(), points = [], triangles = [], number = new Int32Array(from.count).fill(-1);
  for (let corner = 0; corner < index.length; corner += 3) {
    const three = [index[corner], index[corner + 1], index[corner + 2]];
    if (!three.every((i) => keep(from.getX(i), from.getY(i), from.getZ(i)))) continue;
    for (const i of three) {
      if (number[i] < 0) {
        const key = `${Math.round(from.getX(i) * 1e4)},${Math.round(from.getY(i) * 1e4)},${Math.round(from.getZ(i) * 1e4)}`;
        if (!found.has(key)) {
          found.set(key, points.length);
          points.push(new THREE.Vector3(-from.getX(i), from.getY(i), -from.getZ(i)));      // turned round: she looks to +z
        }
        number[i] = found.get(key);
      }
      triangles.push(number[i]);
    }
  }
  return {points, triangles};
}

// One round of Loop's subdivision; `extra` is a number per point carried along
function subdivide({points, triangles, extra}) {
  const edges = new Map(), near = points.map(() => new Set()), border = points.map(() => []);
  const keyOf = (a, b) => (a < b ? a * 1048576 + b : b * 1048576 + a);
  for (let i = 0; i < triangles.length; i += 3) for (let c = 0; c < 3; c += 1) {
    const a = triangles[i + c], b = triangles[i + (c + 1) % 3], o = triangles[i + (c + 2) % 3];
    const key = keyOf(a, b);
    if (!edges.has(key)) edges.set(key, {a, b, others: []});
    edges.get(key).others.push(o);
    near[a].add(b);
    near[b].add(a);
  }
  for (const {a, b, others} of edges.values()) if (others.length === 1) { border[a].push(b); border[b].push(a); }
  const out = points.map((p, i) => {
    if (border[i].length >= 2) return p.clone().multiplyScalar(0.75).addScaledVector(points[border[i][0]], 0.125).addScaledVector(points[border[i][1]], 0.125);
    const n = near[i].size;
    const beta = n === 3 ? 0.1875 : 3 / (8 * n);
    const sum = new THREE.Vector3();
    for (const j of near[i]) sum.add(points[j]);
    return p.clone().multiplyScalar(1 - n * beta).addScaledVector(sum, beta);
  });
  const outExtra = [...extra];
  for (const edge of edges.values()) {
    const {a, b, others} = edge;
    const middle = points[a].clone().add(points[b]);
    if (others.length === 2) middle.multiplyScalar(0.375).addScaledVector(points[others[0]], 0.125).addScaledVector(points[others[1]], 0.125);
    else middle.multiplyScalar(0.5);
    edge.number = out.length;
    out.push(middle);
    outExtra.push((extra[a] + extra[b]) / 2);
  }
  const outTriangles = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [triangles[i], triangles[i + 1], triangles[i + 2]];
    const ab = edges.get(keyOf(a, b)).number, bc = edges.get(keyOf(b, c)).number, ca = edges.get(keyOf(c, a)).number;
    outTriangles.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return {points: out, triangles: outTriangles, extra: outExtra};
}

const borderLoops = ({points, triangles}) => {
  const count = new Map();
  const keyOf = (a, b) => (a < b ? a * 1048576 + b : b * 1048576 + a);
  for (let i = 0; i < triangles.length; i += 3) for (let c = 0; c < 3; c += 1) {
    const a = triangles[i + c], b = triangles[i + (c + 1) % 3], key = keyOf(a, b);
    count.set(key, count.has(key) ? null : [a, b]);
  }
  const next = new Map();
  for (const edge of count.values()) if (edge) next.set(edge[0], edge[1]);
  const loops = [], seen = new Set();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    for (let at = start; at !== undefined && !seen.has(at); at = next.get(at)) { seen.add(at); loop.push(at); }
    loops.push(loop);
  }
  return loops;
};

// How much each point of the head goes with the jaw: 1 the chin and the lower lip, 0 the upper face, in between stretched like skin
function jawWeights({points, triangles}, mouthLoop) {
  const near = points.map(() => new Set());
  for (let i = 0; i < triangles.length; i += 3) for (let c = 0; c < 3; c += 1) {
    near[triangles[i + c]].add(triangles[i + (c + 1) % 3]);
    near[triangles[i + (c + 1) % 3]].add(triangles[i + c]);
  }
  const fixed = new Int8Array(points.length).fill(-1);
  const weight = new Float32Array(points.length);
  points.forEach((p, i) => {
    const ax = Math.abs(p.x);
    const jawLine = mix(1.678, 1.712, smooth(0.015, 0.07, ax));             // the lower border of the face, from chin to jaw corner
    const isChin = p.y < 1.694 && p.y > jawLine - 0.014 && p.z > mix(0.135, 0.075, smooth(0.01, 0.065, ax)) && ax < 0.06;
    const isStill = p.y > 1.728 || p.z < 0.055 || (p.y < 1.664 && p.z < 0.115) || p.y < 1.642 || (p.y < jawLine - 0.028) || ax > 0.078;
    if (isStill) fixed[i] = 0;
    else if (isChin) fixed[i] = 1;
  });
  // The two lips: each one's surface runs from the mouth's border forward and over its crest, so the upper lip's neighbours lie below it
  const inLoop = new Set(mouthLoop);
  const corners = [mouthLoop.reduce((best, i) => (points[i].x < points[best].x ? i : best)), mouthLoop.reduce((best, i) => (points[i].x > points[best].x ? i : best))];
  const from = mouthLoop.indexOf(corners[0]), to = mouthLoop.indexOf(corners[1]);
  const arc = (a, b) => { const list = []; for (let i = a; ; i = (i + 1) % mouthLoop.length) { list.push(mouthLoop[i]); if (i === b) break; } return list; };
  const one = arc(from, to), two = arc(to, from);
  const height = (list) => list.reduce((sum, i) => sum + [...near[i]].filter((j) => !inLoop.has(j)).reduce((s, j) => s + points[j].y - points[i].y, 0), 0) / list.length;
  const isOneUpper = height(one) < height(two);
  const upper = new Set(isOneUpper ? one : two);
  for (const i of mouthLoop) fixed[i] = corners.includes(i) ? -1 : upper.has(i) ? 0 : 1;
  points.forEach((_, i) => { weight[i] = fixed[i] >= 0 ? fixed[i] : 0.4; });
  for (let round = 0; round < 260; round += 1) for (let i = 0; i < points.length; i += 1) {
    if (fixed[i] >= 0 || !near[i].size) continue;
    let sum = 0;
    for (const j of near[i]) sum += weight[j];
    weight[i] = sum / near[i].size;
  }
  return {weight, upper, corners};
}

// The surface of the statue: black glass cut into flakes, each at its own tilt, with worn edges, chips and two kinds of veins of light
export function buildObsidian(live, {flake = 1, vein = 1, key = "head", side = THREE.FrontSide} = {}) {
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.3, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.18, ior: 1.6,
                                                   specularIntensity: 1, specularColor: new THREE.Color(0.9, 0.92, 1.0), side});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live, {flakeAmount: {value: flake}, veinAmount: {value: vein}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aRest; varying vec3 vRest; varying vec3 vOwnX, vOwnY, vOwnZ;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vRest = aRest;
        vOwnX = normalize(mat3(modelViewMatrix) * vec3(1, 0, 0)); vOwnY = normalize(mat3(modelViewMatrix) * vec3(0, 1, 0)); vOwnZ = normalize(mat3(modelViewMatrix) * vec3(0, 0, 1));`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float now, beat, glow, bass, flakeAmount, veinAmount, wake; uniform vec3 pink, gold;
        varying vec3 vRest; varying vec3 vOwnX, vOwnY, vOwnZ;
        ${NOISE}
        vec3 flakeNear, chipNear; vec3 flakeCell, chipCell;
        float veinLine(vec3 p, float wide) {                     // a crack: the border between two broken cells
          vec3 warp = vec3(noise3(p * 2.3 + 3.0), noise3(p * 2.3 + 9.0), noise3(p * 2.3 + 17.0)) - 0.5;
          vec3 unused;
          float v = cells(p + warp * 0.8, unused).y;
          float aa = max(fwidth(v), 1e-5);
          return smoothstep(wide + aa, max(wide - aa, 0.0), v) * min(1.0, wide / aa * 1.4);
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 warped = vRest + (vec3(noise3(vRest * 60.0), noise3(vRest * 60.0 + 5.0), noise3(vRest * 60.0 + 11.0)) - 0.5) * 0.012;
        flakeCell = cells(warped * vec3(62.0, 48.0, 62.0), flakeNear);
        chipCell = cells(warped * 210.0, chipNear);
        float near_ = smoothstep(0.0011, 0.0003, length(fwidth(vRest)));
        float edge = smoothstep(0.07, 0.0, flakeCell.y) * flakeAmount;
        float tone = mix(0.55, 1.5, flakeCell.z) * (0.85 + 0.3 * chipCell.z * near_);
        diffuseColor.rgb = vec3(0.012, 0.011, 0.019) * tone;
        float dust = smoothstep(0.45, 0.8, fbm3(vRest * 38.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.055, 0.07), dust * 0.45);
        diffuseColor.rgb += edge * vec3(0.07, 0.08, 0.11) * smoothstep(0.3, 0.7, noise3(vRest * 90.0));`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(mix(0.16, 0.5, smoothstep(0.35, 0.85, fbm3(vRest * 55.0))) + (flakeCell.z - 0.5) * 0.16 + edge * 0.2 + dust * 0.15, 0.1, 0.75);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec3 tilt = hash33(vec3(flakeCell.z * 91.0, 3.0, 7.0)) - 0.5;
          vec3 scoop = flakeNear;          // a flake scar is a shallow bowl with ripples
          vec3 small = hash33(vec3(chipCell.z * 73.0, 1.0, 5.0)) - 0.5;
          vec3 n = tilt * 0.34 + scoop * (0.11 + 0.05 * sin(flakeCell.x * 34.0)) + small * 0.16 * near_ * smoothstep(0.45, 0.75, noise3(vRest * 44.0));
          n += (vec3(noise3(vRest * 640.0), noise3(vRest * 640.0 + 4.0), noise3(vRest * 640.0 + 8.0)) - 0.5) * 0.09 * near_;
          normal = normalize(normal + (vOwnX * n.x + vOwnY * n.y + vOwnZ * n.z) * flakeAmount);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          float wide = 0.022 + 0.014 * bass;
          float where = smoothstep(0.47, 0.64, noise3(vRest * 19.0 + 2.0));
          float one = veinLine(vRest * 27.0, wide) * where;
          float two = veinLine(vRest * 34.0 + 40.0, wide * 0.8) * smoothstep(0.53, 0.7, noise3(vRest * 16.0 + 8.0));
          float run = length(vRest - vec3(0.0, 1.69, 0.1));
          float wave = pow(0.5 + 0.5 * sin(run * 75.0 - now * 7.0), 6.0);
          float power = (0.25 + 0.55 * glow + wave * (0.6 * beat + 0.5 * glow)) * wake;
          totalEmissiveRadiance += (pink * one * 2.6 + gold * two * 2.0) * power * veinAmount;
          totalEmissiveRadiance += pink * edge * beat * glow * 0.04;
          ${key === "face" ? `{                                     // a stroke of war paint: a wing from each eye up to the temple
            float ax = abs(vRest.x);
            float along = clamp((ax - 0.018) / 0.056, 0.0, 1.0);
            float lineY = 1.7875 + 0.019 * along * along - 0.003 * sin(along * 3.14);
            float thick = mix(0.0014, 0.0052, smoothstep(0.1, 0.75, along)) * (1.0 - smoothstep(0.8, 1.0, along));
            float rough = (noise3(vRest * 700.0) - 0.5) * 0.0026;
            float paint = smoothstep(thick, thick * 0.55, abs(vRest.y - lineY + rough)) * step(0.018, ax) * step(ax, 0.074) * smoothstep(0.07, 0.1, vRest.z);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35, 0.0, 0.1), paint);
            totalEmissiveRadiance += pink * paint * (0.16 + 0.22 * beat) * (0.5 + 0.5 * wake);
          }` : ""}
        }`);
  };
  material.customProgramCacheKey = () => `scream stone ${key}`;
  return material;
}

const toGeometry = (points, triangles) => {
  const geometry = new THREE.BufferGeometry();
  const position = new Float32Array(points.length * 3);
  points.forEach((p, i) => p.toArray(position, i * 3));
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("aRest", new THREE.BufferAttribute(position.slice(), 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
};

// How far the form reaches from its axis at a height and a turn (0 is ahead, to +z), found from its points
function buildReach(lists, axisZ = 0.06) {
  const HIGH = 0.006, TURNS = 90, table = new Map();
  for (const list of lists) for (const p of list) {
    const row = Math.round(p.y / HIGH), column = Math.round((Math.atan2(p.x, p.z - axisZ) / (Math.PI * 2)) * TURNS + TURNS) % TURNS;
    const key = row * TURNS + column;
    table.set(key, Math.max(table.get(key) ?? 0, Math.hypot(p.x, p.z - axisZ)));
  }
  const read = (row, column) => {
    let most = 0;
    for (let r = -1; r <= 1; r += 1) for (let c = -1; c <= 1; c += 1) most = Math.max(most, table.get((row + r) * TURNS + ((column + c + TURNS) % TURNS)) ?? 0);
    return most;
  };
  return (y, turn) => {
    const column = ((turn / (Math.PI * 2)) * TURNS + TURNS) % TURNS, row = y / HIGH;
    const c = Math.floor(column), r = Math.floor(row);
    return mix(mix(read(r, c), read(r, c + 1), column - c), mix(read(r + 1, c), read(r + 1, c + 1), column - c), row - r);
  };
}

// A strip of iron round the face: `path(turn)` gives its height; it stands a little off the form
function buildStrip(reach, path, from, to, wide, material, rivetMaterial, lift = 0.0035) {
  const group = new THREE.Group();
  const STEPS = 48, points = [], triangles = [];
  const spot = (turn, up, out) => {
    const y = path(turn) + up;
    const far = reach(y, turn) + lift + out;
    return new THREE.Vector3(Math.sin(turn) * far, y, 0.06 + Math.cos(turn) * far);
  };
  const profile = [[-0.5, 0], [-0.42, 0.0026], [0.42, 0.0026], [0.5, 0], [0.5, -0.0015], [-0.5, -0.0015]];
  for (let step = 0; step <= STEPS; step += 1) {
    const turn = mix(from, to, step / STEPS);
    for (const [up, out] of profile) points.push(spot(turn, up * wide, out));
  }
  const n = profile.length;
  for (let step = 0; step < STEPS; step += 1) for (let side = 0; side < n; side += 1) {
    const a = step * n + side, b = step * n + (side + 1) % n;
    triangles.push(a, a + n, b, b, a + n, b + n);
  }
  const geometry = toGeometry(points, triangles).toNonIndexed();
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  const rivet = new THREE.SphereGeometry(0.0022, 8, 6);
  for (let step = 1; step < 12; step += 1) {
    const turn = mix(from, to, step / 12);
    const bolt = new THREE.Mesh(rivet, rivetMaterial);
    bolt.position.copy(spot(turn, 0, 0.003));
    group.add(bolt);
  }
  return group;
}

// A blade of broken glass: a jagged outline with a raised middle, standing on y = 0, tip up, its flat side in the x-y plane
function buildShard(random, long, wide) {
  const outline = [[-0.5, 0], [-0.46, 0.22], [-0.32, 0.3], [-0.36, 0.5], [-0.12, 0.74], [0.04 + (random() - 0.5) * 0.3, 1], [0.12, 0.78], [0.3, 0.62], [0.24, 0.46], [0.42, 0.28], [0.5, 0]]
    .map(([x, y]) => [(x + (random() - 0.5) * 0.12) * wide, (y + (y > 0 && y < 1 ? (random() - 0.5) * 0.08 : 0)) * long]);
  const position = [], edge = [];
  const push = (p, e) => { position.push(...p); edge.push(e); };
  const ridge = outline.map(([x, y]) => [x * 0.25 + (random() - 0.5) * wide * 0.15, y * 0.82 + long * 0.04]);
  for (const side of [-1, 1]) for (let i = 0; i < outline.length - 1; i += 1) {
    const thick = side * wide * 0.11;
    const [a, b] = [[...outline[i], 0], [...outline[i + 1], 0]];
    const [c, d] = [[...ridge[i], thick], [...ridge[i + 1], thick]];
    for (const [p, e] of side > 0 ? [[a, 1], [b, 1], [c, 0], [c, 0], [b, 1], [d, 0]] : [[a, 1], [c, 0], [b, 1], [c, 0], [d, 0], [b, 1]]) push(p, e);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  geometry.computeVertexNormals();
  return geometry;
}

function buildGlass(live) {
  const material = new THREE.MeshPhysicalMaterial({color: 0x0c0a16, roughness: 0.08, metalness: 0.0, clearcoat: 1, ior: 1.7, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aEdge; varying float vEdge; varying vec3 vAt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvEdge = aEdge; vAt = (instanceMatrix * vec4(position, 1.0)).xyz;")
      .replace("#include <project_vertex>", "#include <project_vertex>");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float now, beat, glow, wake; uniform vec3 pink, gold; varying float vEdge; varying vec3 vAt;\n${NOISE}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float rim = smoothstep(0.86, 0.99, vEdge);
        float tip = smoothstep(1.78, 1.98, vAt.y);
        vec3 tint = mix(pink, gold, smoothstep(0.35, 0.65, noise3(vAt * 30.0 + vec3(0.0, -now * 0.8, 0.0))));
        totalEmissiveRadiance += tint * (rim * (0.55 + 1.3 * beat * glow) + pow(1.0 - vEdge, 3.0) * 0.015 + rim * tip * 0.9) * (0.35 + 0.65 * wake);
        totalEmissiveRadiance += tint * smoothstep(0.012, 0.0, abs(noise3(vAt * 55.0) - 0.5)) * 0.5 * glow;`);
  };
  material.customProgramCacheKey = () => "scream glass";
  return material;
}

export function buildColossa(random) {
  const live = {now: {value: 0}, beat: {value: 0}, glow: {value: 0}, bass: {value: 0}, wake: {value: 1},
                pink: {value: new THREE.Color(1.0, 0.06, 0.4)}, gold: {value: new THREE.Color(1.0, 0.72, 0.03)}};
  const group = new THREE.Group();

  // 1. The head: welded, subdivided, shaped into the statue's face
  let head = weld(buildPart("skin"));
  const coarseLoops = borderLoops(head);
  const isMouth = (mesh, loop) => loop.every((i) => mesh.points[i].z > 0.13 && mesh.points[i].y < 1.73 && mesh.points[i].y > 1.68);
  const coarseMouth = coarseLoops.find((loop) => isMouth(head, loop));
  const {weight: coarseWeight} = jawWeights(head, coarseMouth);
  head = subdivide({...head, extra: Array.from(coarseWeight)});
  head.points.forEach(shapeFace);
  const mouthLoop = borderLoops(head).find((loop) => isMouth(head, loop));
  const headWeight = Float32Array.from(head.extra);
  const headGeometry = toGeometry(head.points, head.triangles);
  const rest = headGeometry.attributes.position.array.slice();
  const stone = buildObsidian(live, {flake: 0.62, vein: 0.8, key: "face", side: THREE.DoubleSide});
  const headMesh = new THREE.Mesh(headGeometry, stone);
  headMesh.castShadow = headMesh.receiveShadow = true;
  headMesh.frustumCulled = false;
  group.add(headMesh);

  // 2. Shoulders and breast, from the body's surface, down to a broken edge
  const body = weld(buildPart("suit"), (x, y) => y > 1.385 && y < 1.72 && Math.abs(x) < 0.3);
  for (const p of body.points) {
    const keepInside = smooth(1.645, 1.668, p.y);
    const out = new THREE.Vector3(p.x, 0, p.z - 0.01).normalize();
    p.addScaledVector(out, -0.0052 * keepInside - 0.0035);
    shapeBust(shapeFace(p));
    // the edges are broken stone: jagged at the chest and the arms
    const jag = Math.sin(p.x * 131 + p.z * 57) * 0.006 + Math.sin(p.x * 47 - p.z * 93) * 0.009;
    p.y = Math.max(p.y, 1.43 + jag + Math.max(0, Math.abs(p.x) - 0.2) * 0.9);
  }
  const bustGeometry = toGeometry(body.points, body.triangles);
  const bust = new THREE.Mesh(bustGeometry, buildObsidian(live, {flake: 0.82, vein: 0.17, key: "bust", side: THREE.DoubleSide}));
  bust.castShadow = bust.receiveShadow = true;
  group.add(bust);

  const restPoints = head.points.map((p) => p.clone());
  const reach = buildReach([restPoints, body.points]);

  // under the ears the head's surface and the shoulders' do not quite meet: a sleeve of the same stone lies just inside, open to the front
  {
    const ROWS = 12, TURNS = 48, points = [], triangles = [];
    for (let row = 0; row <= ROWS; row += 1) for (let k = 0; k <= TURNS; k += 1) {
      const y = mix(1.655, 1.722, row / ROWS), turn = mix(1.05, Math.PI * 2 - 1.05, k / TURNS);
      const far = reach(y, turn) - 0.0035;
      points.push(new THREE.Vector3(Math.sin(turn) * far, y, 0.06 + Math.cos(turn) * far));
    }
    for (let row = 0; row < ROWS; row += 1) for (let k = 0; k < TURNS; k += 1) {
      const a = row * (TURNS + 1) + k, c = a + TURNS + 1;
      triangles.push(a, a + 1, c, c, a + 1, c + 1);
    }
    group.add(new THREE.Mesh(toGeometry(points, triangles), buildObsidian(live, {flake: 0.6, vein: 0.4, key: "sleeve", side: THREE.DoubleSide})));
  }

  // 3. The inside of the mouth: rings from the lips back into a ridged throat with light far inside
  const RINGS = 96, AROUND = mouthLoop.length;
  const corners = [mouthLoop.reduce((best, i) => (head.points[i].x < head.points[best].x ? i : best)), mouthLoop.reduce((best, i) => (head.points[i].x > head.points[best].x ? i : best))];
  const left = mouthLoop.indexOf(corners[0]), right = mouthLoop.indexOf(corners[1]);
  const isUpper = new Array(AROUND), turnList = new Array(AROUND);
  {
    const oneCount = (right - left + AROUND) % AROUND, twoCount = AROUND - oneCount;
    const oneWeight = Array.from({length: oneCount - 1}, (_, k) => headWeight[mouthLoop[(left + k + 1) % AROUND]]).reduce((a, b) => a + b, 0) / Math.max(1, oneCount - 1);
    const isOneUpper = oneWeight < 0.5;
    for (let k = 0; k < AROUND; k += 1) {
      const i = (left + k) % AROUND;
      const onOne = k <= oneCount;
      const share = onOne ? k / oneCount : (k - oneCount) / twoCount;
      const up = onOne ? isOneUpper : !isOneUpper;
      isUpper[i] = up;
      // the angle runs from the left corner (pi) to the right (0), over the top or under it
      const angle = onOne ? Math.PI * (1 - share) : Math.PI * share;
      turnList[i] = up ? angle : -angle;
    }
  }
  const mouthPoints = new Float32Array((RINGS + 1) * (AROUND + 1) * 3);
  const mouthDeep = new Float32Array((RINGS + 1) * (AROUND + 1));
  const mouthIndex = [];
  for (let ring = 0; ring <= RINGS; ring += 1) for (let k = 0; k <= AROUND; k += 1) mouthDeep[ring * (AROUND + 1) + k] = ring / RINGS;
  for (let ring = 0; ring < RINGS; ring += 1) for (let k = 0; k < AROUND; k += 1) {
    const a = ring * (AROUND + 1) + k, b = a + 1, c = a + AROUND + 1, d = c + 1;
    mouthIndex.push(a, c, b, b, c, d);
  }
  const mouthGeometry = new THREE.BufferGeometry();
  mouthGeometry.setAttribute("position", new THREE.BufferAttribute(mouthPoints, 3));
  mouthGeometry.setAttribute("aDeep", new THREE.BufferAttribute(mouthDeep, 1));
  mouthGeometry.setIndex(mouthIndex);
  const mouthMaterial = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.35, metalness: 0.0, side: THREE.DoubleSide});
  mouthMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aDeep; varying float vDeep; varying vec3 vAt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDeep = aDeep; vAt = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float now, beat, glow, wake; uniform vec3 pink, gold; varying float vDeep; varying vec3 vAt;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float grain = fbm3(vAt * 190.0);
        vec3 lumpNear;
        vec3 lump = cells(vAt * vec3(260.0, 260.0, 170.0), lumpNear);
        diffuseColor.rgb = mix(vec3(0.085, 0.01, 0.032), vec3(0.022, 0.005, 0.018), smoothstep(0.0, 0.4, vDeep)) * (0.5 + grain) * (0.85 + lump.y * 0.3);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float size = dot(dx, r1);
          float high = (smoothstep(0.0, 0.55, lump.y) * 0.3 + noise3(vAt * 420.0) * 0.09) * 0.05;
          vec3 slope = sign(size) * (dFdx(high) * r1 + dFdy(high) * r2);
          normal = normalize(abs(size) * normal - slope + normal * 1e-6);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float ridge = pow(max(0.0, sin(vDeep * 78.0 + grain * 2.0)), 6.0);
        float vein = smoothstep(0.035, 0.0, abs(noise3(vAt * vec3(120.0, 120.0, 45.0) + vec3(0.0, 0.0, now * 1.6)) - 0.5));
        float far = smoothstep(0.08, 0.75, vDeep);
        vec3 tint = mix(pink, gold, smoothstep(0.45, 0.9, vDeep));
        float pulse = 0.6 + 0.4 * sin(vDeep * 34.0 - now * 14.0);
        totalEmissiveRadiance += tint * far * (0.35 + 1.8 * glow + beat) * (ridge * pulse * 1.6 + vein * 0.5 + 0.012);
        totalEmissiveRadiance += vec3(1.0, 0.85, 0.55) * smoothstep(0.82, 1.0, vDeep) * (0.6 + 2.5 * glow) * (0.5 + noise3(vAt * 70.0 - now * 3.0));`);
  };
  const mouth = new THREE.Mesh(mouthGeometry, mouthMaterial);
  mouth.frustumCulled = false;
  group.add(mouth);
  // the end of the throat: a small knot of light behind a last ridge
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 4), new THREE.ShaderMaterial({
    uniforms: live, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, beat, glow; uniform vec3 pink, gold; varying vec3 vAt; ${NOISE}
      void main() { float n = fbm3(vAt * 150.0 + vec3(0.0, 0.0, now * 2.5)); vec3 colour = mix(pink * 0.8, vec3(1.0, 0.8, 0.35), smoothstep(0.4, 0.68, n));
        gl_FragColor = vec4(colour * (0.35 + 1.6 * glow + 0.7 * beat) * (0.35 + n), 1.0); }`}));
  group.add(heart);

  // The lips: a full rim that follows the mouth's border
  const SIDES = 8;
  const lipPoints = new Float32Array((AROUND + 1) * (SIDES + 1) * 3), lipRest = new Float32Array((AROUND + 1) * (SIDES + 1) * 3), lipIndex = [];
  for (let k = 0; k < AROUND; k += 1) for (let side = 0; side < SIDES; side += 1) {
    const a = k * (SIDES + 1) + side, b = a + 1, c = a + SIDES + 1, d = c + 1;
    lipIndex.push(a, c, b, b, c, d);
  }
  const lipGeometry = new THREE.BufferGeometry();
  lipGeometry.setAttribute("position", new THREE.BufferAttribute(lipPoints, 3));
  lipGeometry.setAttribute("aRest", new THREE.BufferAttribute(lipRest, 3));
  lipGeometry.setIndex(lipIndex);
  const lips = new THREE.Mesh(lipGeometry, buildObsidian(live, {flake: 0.25, vein: 0, key: "lips", side: THREE.DoubleSide}));
  lips.material.color.set(0xffffff);
  lips.material.clearcoat = 1;
  lips.frustumCulled = false;
  group.add(lips);

  // 4. Teeth and tongue
  const toothStone = new THREE.MeshPhysicalMaterial({color: 0x8d8694, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12, emissive: 0x1a0812});
  const upperTeeth = new THREE.Group(), lowerTeeth = new THREE.Group();
  const toothShape = (long, wide, sharp) => {
    const geometry = new THREE.BoxGeometry(wide, long, 0.0042, 4, 8, 3);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const share = clamp(p.getY(i) / long + 0.5);                  // 0 the root, 1 the tip
      const x = p.getX(i) / (wide / 2), z = p.getZ(i) / 0.0021;
      const narrow = mix(1, sharp ? 0.15 : 0.82, smooth(0.45, 1, share)) * (1 - 0.14 * x * x * z * z);
      p.setXYZ(i, p.getX(i) * narrow * (1 - 0.12 * z * z), p.getY(i) - (sharp ? 0 : 0.0006 * x * x * smooth(0.75, 1, share)), p.getZ(i) * (1 - 0.35 * x * x) * mix(1, 0.45, share));
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const toothList = [[0.00325, 0.0062, 0.0115, false], [0.0092, 0.005, 0.01, false], [0.0142, 0.0046, 0.0125, true], [0.0186, 0.0046, 0.0085, false], [0.0228, 0.005, 0.008, false]];
  for (const half of [-1, 1]) for (const [x, wide, long, sharp] of toothList) {
    for (const [holder, isTop] of [[upperTeeth, true], [lowerTeeth, false]]) {
      const size = isTop ? 1 : 0.82;
      const tooth = new THREE.Mesh(toothShape(long * size, wide * size, sharp), toothStone);
      const bend = x * (isTop ? 1 : 0.92);
      tooth.position.set(half * bend, isTop ? MOUTH_Y + 0.0085 - long * 0.5 : MOUTH_Y - 0.0095 + long * 0.4, (isTop ? 0.1635 : 0.16) - (bend / 0.0228) ** 2 * 0.0165);
      tooth.rotation.set(0, half * Math.atan(bend * 48), isTop ? Math.PI : 0);
      tooth.castShadow = true;
      holder.add(tooth);
    }
  }
  for (const [holder, y, z] of [[upperTeeth, MOUTH_Y + 0.0095, 0.1605], [lowerTeeth, MOUTH_Y - 0.0105, 0.157]]) {      // the gums
    const curve = new THREE.CatmullRomCurve3(Array.from({length: 9}, (_, k) => {
      const x = mix(-0.026, 0.026, k / 8);
      return new THREE.Vector3(x, y, z - (x / 0.0228) ** 2 * 0.0165);
    }));
    holder.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.0042, 8), new THREE.MeshStandardMaterial({color: 0x3a0a20, roughness: 0.3})));
  }
  const tongueGeometry = new THREE.SphereGeometry(1, 90, 60);
  {
    const p = tongueGeometry.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const groove = y > 0 ? Math.exp(-(x * x) / 0.02) * 0.45 : 0;
      const bumps = y > 0 ? Math.sin(x * 38) * Math.sin(z * 55) * 0.07 + Math.sin(x * 71 + 1) * Math.sin(z * 89 + 2) * 0.045 : 0;
      p.setXYZ(i, x * 0.0185 * (1 - 0.35 * smooth(0.2, 1, z)), (y - groove + bumps) * 0.0055 + z * z * 0.0012, z * 0.028);
    }
    tongueGeometry.computeVertexNormals();
  }
  const tongue = new THREE.Mesh(tongueGeometry, new THREE.MeshPhysicalMaterial({color: 0x4a0822, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.45, emissive: 0x12020a}));
  lowerTeeth.add(tongue);
  tongue.position.set(0, MOUTH_Y - 0.012, 0.128);
  group.add(upperTeeth, lowerTeeth);

  // 5. Eyes: carved balls with a burning ring and a dark slit
  const eyeMaterial = new THREE.ShaderMaterial({
    uniforms: {...live, open: {value: 1}},
    vertexShader: "varying vec3 vAt, vNormal_, vSeen; void main() { vAt = position; vNormal_ = normalize(normalMatrix * normal); vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float now, beat, glow, wake, open; uniform vec3 pink, gold; varying vec3 vAt, vNormal_, vSeen; ${NOISE}
      void main() {
        vec3 d = normalize(vAt);
        float r = length(d.xy);
        float ray = noise3(vec3(atan(d.y, d.x) * 7.0, r * 9.0, now * 0.7));
        float iris = smoothstep(0.5, 0.45, r) * step(0.0, d.z);
        float ring = smoothstep(0.14, 0.2, r) * iris;
        float shine = max(0.0, dot(reflect(-normalize(vSeen), normalize(vNormal_)), normalize(vec3(-0.4, 0.6, 0.7))));
        vec3 colour = vec3(0.045, 0.04, 0.06) * (0.6 + noise3(d * 9.0));
        colour = mix(colour, mix(gold, pink, smoothstep(0.3, 0.48, r)) * (0.5 + ray) * (0.15 + 1.7 * glow + 0.8 * beat * glow) * wake, ring);
        colour += pow(shine, 40.0) * vec3(1.2);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  for (const half of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0138, 32, 24), eyeMaterial);
    eye.position.set(half * 0.0338, 1.779, 0.1385);
    eye.rotation.y = half * 0.05;
    group.add(eye);
  }

  // 6. Iron bands over the mouth, each in two halves that fly apart when it bursts
  const iron = new THREE.MeshStandardMaterial({color: 0x45414a, metalness: 0.92, roughness: 0.42});
  iron.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vAt;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nfloat rust = smoothstep(0.45, 0.72, fbm3(vAt * 130.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.055, 0.025), rust);
        diffuseColor.rgb *= 0.7 + 0.6 * noise3(vAt * 900.0);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + rust * 0.3, 0.2, 0.9);");
  };
  const brass = new THREE.MeshStandardMaterial({color: 0x9a7b40, metalness: 1, roughness: 0.3});
  const BANDS = [[(turn) => 1.7265 + 0.006 * turn * turn, 0.0105], [(turn) => 1.7065 + 0.012 * Math.sin(turn * 1.2), 0.009], [(turn) => 1.689 - 0.002 * turn * turn, 0.011],
                 [(turn) => 1.6715 + 0.016 * turn * turn, 0.0105], [(turn) => 1.701 + 0.03 * turn, 0.0075]];
  const bandList = BANDS.map(([path, wide], number) => {
    const lift = number === 4 ? 0.0075 : 0.004;
    return {number, path, halves: [-1, 1].map((half) => {
      const strip = buildStrip(reach, path, half < 0 ? -1.75 : 0.004, half < 0 ? -0.004 : 1.75, wide, iron, brass, lift);
      const holder = new THREE.Group();
      holder.add(strip);
      group.add(holder);
      return {holder, strip, half};
    })};
  });
  const lock = new THREE.Group();
  {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.006, 8), iron);
    plate.rotation.x = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0022, 10, 28), brass);
    ring.position.set(0, -0.013, 0.004);
    lock.add(plate, ring);
    for (const half of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.074, 0.0035), iron);
      bar.position.set(half * 0.0085, -0.004, -0.0005);
      bar.rotation.z = half * 0.06;
      lock.add(bar);
    }
  }
  group.add(lock);
  const lockHome = new THREE.Vector3(0, 1.699, 0.06 + reach(1.699, 0) + 0.0095);

  // 7. The mohawk of glass blades along the middle of the skull, and short ones beside it
  const glass = buildGlass(live);
  const spot = (angle, side) => {                                        // on the skull: angle 0 is ahead, pi / 2 the crown, pi the back
    const ray = new THREE.Vector3(side, Math.sin(angle), Math.cos(angle));
    let best = 0;
    for (const p of restPoints) {
      const d = new THREE.Vector3(p.x, p.y - 1.795, p.z - 0.062);
      const len = d.length();
      if (d.dot(ray) / (len * ray.length()) > 0.993) best = Math.max(best, len);
    }
    ray.normalize();
    return {at: new THREE.Vector3(0, 1.795, 0.062).addScaledVector(ray, best || 0.1), out: ray};
  };
  const bladeList = [];
  const addBlade = (angle, side, long, wide, yaw, splay) => {
    const {at, out} = spot(angle, side);
    const shard = buildShard(random, long, wide);
    const mesh = new THREE.InstancedMesh(shard, glass, 1);
    const place = new THREE.Object3D();
    place.position.copy(at).addScaledVector(out, -0.012);
    // up along the normal, leaning back; the flat side turned by `yaw` out of the middle plane so it shows from ahead
    const up = out.clone().add(new THREE.Vector3(0, 0, -0.22)).normalize();
    place.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    place.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2 + yaw, splay)));
    place.updateMatrix();
    mesh.setMatrixAt(0, place.matrix);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    bladeList.push(mesh);
  };
  for (let number = 0; number < 17; number += 1) {
    const share = number / 16;
    const angle = mix(0.72, 3.05, share);
    const long = 0.052 + 0.075 * Math.sin(Math.PI * clamp(share * 0.85 + 0.08)) + random() * 0.02;
    addBlade(angle, (random() - 0.5) * 0.08, long, 0.035 + random() * 0.012, (number % 2 ? 0.62 : -0.62) + (random() - 0.5) * 0.3, (random() - 0.5) * 0.16);
  }
  for (let number = 0; number < 22; number += 1) {
    const share = number / 21;
    const side = number % 2 ? 1 : -1;
    addBlade(mix(0.75, 3.1, share), side * (0.17 + random() * 0.08), 0.022 + random() * 0.028, 0.018 + random() * 0.008, side * (0.5 + random() * 0.6), side * 0.2);
  }

  // 8. A collar of stone and iron with spikes, and rings in her ears
  const collar = new THREE.Group();
  const leather = new THREE.MeshPhysicalMaterial({color: 0x100d14, roughness: 0.55, clearcoat: 0.3});
  const collarPath = (turn) => 1.648 - 0.012 * Math.cos(turn);
  collar.add(buildStrip(reach, collarPath, -Math.PI, Math.PI, 0.03, leather, brass, 0.002));
  collar.add(buildStrip(reach, (turn) => collarPath(turn) + 0.017, -Math.PI, Math.PI, 0.004, brass, brass, 0.004));
  collar.add(buildStrip(reach, (turn) => collarPath(turn) - 0.017, -Math.PI, Math.PI, 0.004, brass, brass, 0.004));
  const studGeometry = new THREE.ConeGeometry(0.0065, 0.026, 6);
  const steel = new THREE.MeshStandardMaterial({color: 0xb9bac6, metalness: 1, roughness: 0.28, flatShading: true});
  for (let number = 0; number < 30; number += 1) {
    const turn = (number / 30) * Math.PI * 2 - Math.PI;
    const y = collarPath(turn);
    const far = reach(y, turn) + 0.014;
    const stud = new THREE.Mesh(studGeometry, steel);
    stud.position.set(Math.sin(turn) * far, y, 0.06 + Math.cos(turn) * far);
    stud.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)));
    stud.castShadow = true;
    collar.add(stud);
  }
  group.add(collar);
  for (const half of [-1, 1]) {
    const turn = half * 1.62;
    for (const [y, size] of [[1.728, 0.016], [1.75, 0.0075]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(size, size * 0.14, 10, 30), brass);
      ring.position.set(half * (reach(y + 0.012, turn) + 0.002), y, 0.06 + Math.cos(turn) * 0.08);
      ring.rotation.y = 1.2;
      group.add(ring);
    }
  }

  // 9. How she stands at a moment
  const position = headGeometry.attributes.position;
  const restArray = rest;
  let shown = "";
  const rotate = (y, z, angle) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const dy = y - PIVOT.y, dz = z - PIVOT.z;
    return [PIVOT.y + dy * c - dz * s, PIVOT.z + dy * s + dz * c];
  };
  function pose(jaw, sneer) {
    const key = `${jaw.toFixed(4)} ${sneer.toFixed(3)}`;
    if (key === shown) return;
    shown = key;
    const angle = jaw * OPEN_MOST;
    for (let i = 0; i < position.count; i += 1) {
      let x = restArray[i * 3], y = restArray[i * 3 + 1], z = restArray[i * 3 + 2];
      const w = headWeight[i];
      if (y > 1.62 && y < 1.84 && z > 0.04) {
        const dy = y - MOUTH_Y;
        const around = Math.exp(-(x * x) / 0.0016 - (dy * dy) / 0.0009);
        x *= 1 + around * jaw * 0.22;                               // the corners are pulled apart
        z -= Math.exp(-((Math.abs(x) - 0.033) ** 2 + dy * dy) / 0.00025) * jaw * 0.006;
        const up = Math.exp(-(x * x) / 0.0007 - ((y - 1.718) ** 2) / 0.00025) * smooth(0.12, 0.16, z) * (1 - w);
        y += up * (sneer * 0.0065 + jaw * 0.004);
        const side = Math.abs(x);
        const nostril = Math.exp(-((side - 0.014) ** 2 + (y - 1.743) ** 2) / 0.00012) * smooth(0.14, 0.17, z);
        x *= 1 + nostril * sneer * 0.12;
        const brow = Math.exp(-((y - 1.797) ** 2) / 0.00012) * smooth(0.11, 0.15, z);
        y -= brow * sneer * 0.0065 * Math.exp(-(side * side) / 0.0005);
        y += brow * sneer * 0.004 * Math.exp(-((side - 0.047) ** 2) / 0.0003);
        z += brow * sneer * 0.002 * Math.exp(-(side * side) / 0.001);
      }
      if (w > 0.001) [y, z] = rotate(y, z, angle * w);
      position.array[i * 3] = x;
      position.array[i * 3 + 1] = y;
      position.array[i * 3 + 2] = z;
    }
    position.needsUpdate = true;
    headGeometry.computeVertexNormals();

    // the throat follows the lips
    const loop = mouthLoop.map((i) => new THREE.Vector3().fromBufferAttribute(position, i));
    const middleTop = MOUTH_Y + 0.004 * jaw, [bottomY, bottomZ] = rotate(MOUTH_Y, 0.165, angle);
    const open = (middleTop - bottomY);
    for (let ring = 0; ring <= RINGS; ring += 1) {
      const share = ring / RINGS;
      const depth = share * 0.165;
      const center = new THREE.Vector3(0, mix((middleTop + bottomY) / 2, 1.704, smooth(0, 0.4, share)) - 0.022 * smooth(0.4, 1, share), 0.15 - depth);
      const wide = mix(mix(0.031, 0.023, smooth(0.05, 0.3, share)), 0.015, smooth(0.3, 0.75, share));
      const high = mix(mix(0.006 + open * 0.62, 0.012 + open * 0.34, smooth(0.05, 0.35, share)), 0.013, smooth(0.35, 0.75, share));
      const ridge = 1 - 0.17 * Math.pow(Math.max(0, Math.sin(share * 78)), 3) * smooth(0.08, 0.3, share);
      const blend = smooth(0.0, 0.3, share);
      for (let k = 0; k <= AROUND; k += 1) {
        const n = k % AROUND;
        const turn = turnList[n];
        const below = Math.sin(turn) < 0 ? 1 - 0.45 * smooth(0.12, 0.45, share) : 1;       // the floor of the mouth stays inside the chin
        const own = new THREE.Vector3(center.x + Math.cos(turn) * wide * ridge, center.y + Math.sin(turn) * high * ridge * below, center.z + (Math.abs(Math.cos(turn))) * -0.006);
        const lip = loop[n];
        const near_ = new THREE.Vector3(lip.x * (1 - share * 0.3), lip.y + (isUpper[n] ? 0.002 : -0.002) * smooth(0, 0.08, share), lip.z - share * 0.12);
        near_.lerp(own, blend);
        near_.toArray(mouthPoints, (ring * (AROUND + 1) + k) * 3);
      }
    }
    mouthGeometry.attributes.position.needsUpdate = true;
    mouthGeometry.computeVertexNormals();
    for (let k = 0; k <= AROUND; k += 1) {
      const n = k % AROUND;
      const along = loop[(n + 2) % AROUND].clone().sub(loop[(n - 2 + AROUND) % AROUND]).normalize();
      const ahead = new THREE.Vector3(0, 0, 1).addScaledVector(along, -along.z).normalize();
      const away = new THREE.Vector3().crossVectors(along, ahead).normalize();
      if (away.y * (isUpper[n] ? 1 : -1) < 0) away.negate();
      const full = smooth(0.0, 0.35, Math.abs(Math.sin(turnList[n]))) * (isUpper[n] ? 0.9 : 1.1);
      const thick = 0.0014 + 0.0028 * full;
      for (let side = 0; side <= SIDES; side += 1) {
        const a = (side / SIDES) * Math.PI * 2;
        const point = loop[n].clone().addScaledVector(away, Math.cos(a) * thick + thick * 0.45).addScaledVector(ahead, Math.sin(a) * thick * 0.85 + 0.0008);
        point.toArray(lipPoints, (k * (SIDES + 1) + side) * 3);
        lipRest[(k * (SIDES + 1) + side) * 3] = loop[n].x + Math.cos(a) * 0.004;
        lipRest[(k * (SIDES + 1) + side) * 3 + 1] = MOUTH_Y + Math.sin(a) * 0.004;
        lipRest[(k * (SIDES + 1) + side) * 3 + 2] = 0.168;
      }
    }
    lipGeometry.attributes.position.needsUpdate = true;
    lipGeometry.attributes.aRest.needsUpdate = true;
    lipGeometry.computeVertexNormals();
    heart.position.set(0, 1.683, -0.012);
    heart.scale.set(0.72, 0.72, 0.35);
    lowerTeeth.position.set(0, 0, 0);
    lowerTeeth.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
    lowerTeeth.position.copy(PIVOT).sub(PIVOT.clone().applyQuaternion(lowerTeeth.quaternion));
    tongue.position.set(0, MOUTH_Y - 0.015, 0.128 + jaw * 0.006);
    tongue.rotation.x = -jaw * 0.05;
  }
  pose(0, 0);

  const flight = new THREE.Vector3();
  return {group, live, reach,
    // `jaw` 0 to 1, `bands`: the second each band bursts, `wake`: how much her light is on
    show({t, jaw, sneer, bands, beat, bass, glow, wake}) {
      live.now.value = t;
      live.beat.value = beat;
      live.bass.value = bass;
      live.glow.value = glow;
      live.wake.value = wake;
      pose(jaw, sneer);
      for (const {number, halves, path} of bandList) {
        const burst = bands[number];
        const age = t - burst;
        const strain = clamp(1 - (burst - t) / 1.6) * (age < 0 ? 1 : 0);
        for (const {holder, half} of halves) {
          holder.visible = age < 2.2;
          if (age < 0) {
            holder.position.set(0, Math.sin(t * 61 + number) * 0.0007 * strain, strain * strain * 0.0016 * (1 + beat * 2));
            holder.rotation.set(0, 0, 0);
            continue;
          }
          // the halves swing open from their ends at the sides of the head, then tumble down
          const endX = half * reach(path(half * 1.75), half * 1.75) * 0.98;
          const hinge = flight.set(endX, path(half * 1.75), 0.046);
          const swing = half * Math.min(2.2, age * 4.2);
          holder.quaternion.setFromEuler(new THREE.Euler(age * 0.8 * (number % 2 ? 1 : -1), swing, half * age * (0.3 + number * 0.12)));
          holder.position.copy(hinge).sub(hinge.clone().applyQuaternion(holder.quaternion));
          holder.position.x += half * age * 0.09;
          holder.position.y += age * 0.05 * (2 - number * 0.5) - age * age * 0.21;
          holder.position.z += age * 0.11;
        }
      }
      const age = t - bands[0];
      lock.visible = age < 2.5;
      lock.position.copy(lockHome);
      lock.rotation.set(0, 0, 0);
      if (age > 0) {
        lock.position.add(flight.set(age * 0.03, age * 0.06 - age * age * 0.19, age * 0.12));
        lock.rotation.set(age * 3, age * 1.4, age * 2);
      } else lock.position.z += Math.sin(t * 47) * 0.0008 * clamp(1 + age / 1.5);
    },
    // where the lips' middle is now, in the units of the form
    mouthAt: (into) => into.set(0, mix(MOUTH_Y, 1.68, live.glow.value), 0.165),
  };
}
