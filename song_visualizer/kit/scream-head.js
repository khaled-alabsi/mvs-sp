// The colossus of `scream`: a woman's head, long neck and shoulders, a statue of white marble and clear crystal, made from the free human form in
// `assets/` (see human.js) and reshaped to a woman's face. In the parts of see-through rose and violet crystal light moves. A jaw turns at its
// joint, the whole face screams with it, behind the lips lies a wet ridged throat; lashes of thin glass, a mohawk of clear glass blades, and in
// the first verse a thin skin of glass over her lips that cracks and bursts. Her bust ends below the collar bones in rough broken stone.
// Everything is in the units of the human form (a head is 0.25 high); it looks to +z.
import * as THREE from "three";
import {buildPart} from "./human.js";
import {NOISE} from "./scream-glsl.js";
import {STORM} from "./scream-sky.js";
import {clamp, mix, smooth} from "./song.js";

const PIVOT = new THREE.Vector3(0, 1.752, 0.062);    // of the jaw, below the ears
const MOUTH_Y = 1.7055;
const OPEN_MOST = 0.47;                              // radians of the jaw in the widest scream
const NECK_LONGER = 0.024;                           // the shoulders are set so much lower, which makes her neck longer
export const MOUTH_AT = new THREE.Vector3(0, 1.69, 0.165);
export const CRACK_STEPS = 5;

const bump = (p, x, y, z, wide) => Math.exp(-((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2) / (wide * wide));
const sideBump = (p, x, y, z, wide) => bump(p, x, y, z, wide) + bump(p, -x, y, z, wide);

// From the man's form to a woman: a fine jaw and a small chin, high cheekbones, a small nose, full lips, large eyes, a smooth brow, a long slim neck
function shapeFace(p) {
  const front = smooth(0.03, 0.09, p.z);
  const lower = smooth(1.752, 1.695, p.y) * front * smooth(1.625, 1.668, p.y);
  p.x *= 1 - 0.15 * lower;
  const chinZone = smooth(1.71, 1.672, p.y) * smooth(0.09, 0.15, p.z) * smooth(1.64, 1.665, p.y);
  p.x *= 1 - 0.12 * chinZone;
  p.y += (1.70 - p.y) * 0.1 * chinZone;                                  // a shorter lower face
  const cheek = sideBump(p, 0.05, 1.761, 0.128, 0.02);
  p.x += Math.sign(p.x) * cheek * 0.006;
  p.z += cheek * 0.0055;
  const hollow = sideBump(p, 0.046, 1.72, 0.122, 0.019);
  p.x -= Math.sign(p.x) * hollow * 0.0045;
  p.z -= hollow * 0.003;
  const nose = bump(p, 0, 1.746, 0.186, 0.028);
  p.x *= 1 - 0.3 * nose;
  p.z -= nose * 0.0038;
  p.y += bump(p, 0, 1.737, 0.188, 0.016) * 0.0022;                       // the tip a little up
  const lip = Math.exp(-(p.x * p.x) / 0.0004 - ((p.z - 0.17) ** 2) / 0.0007);
  p.z += lip * (Math.exp(-((p.y - 1.7135) ** 2) / 0.000034) * 0.0046 + Math.exp(-((p.y - 1.696) ** 2) / 0.000038) * 0.0045 - Math.exp(-((p.y - 1.682) ** 2) / 0.000018) * 0.0022);
  p.y += lip * (Math.exp(-((p.y - 1.715) ** 2) / 0.000028) * 0.0022 - Math.exp(-((p.y - 1.694) ** 2) / 0.000028) * 0.0022);
  const brow = Math.exp(-((p.y - 1.798) ** 2) / 0.00012) * smooth(0.075, 0.045, Math.abs(p.x)) * smooth(0.1, 0.14, p.z);
  p.z -= brow * 0.0042;                                                  // the man's brow ridge is taken away
  p.z += bump(p, 0, 1.83, 0.14, 0.035) * 0.0028;                         // a rounder forehead
  const eyes = sideBump(p, 0.034, 1.7795, 0.155, 0.0185);
  const ex = Math.sign(p.x) * 0.0345;
  p.x = ex + (p.x - ex) * (1 + 0.2 * eyes);
  p.y = 1.7795 + (p.y - 1.7795) * (1 + 0.42 * eyes);
  p.y += eyes * smooth(0.038, 0.056, Math.abs(p.x)) * 0.0022;            // the outer corners rise
  const chin = bump(p, 0, 1.678, 0.162, 0.016);
  p.z += chin * 0.0025;
  const slim = smooth(1.70, 1.655, p.y) * smooth(1.45, 1.55, p.y) * smooth(0.115, 0.075, Math.abs(p.x));
  p.x *= 1 - 0.25 * slim;
  p.z = 0.025 + (p.z - 0.025) * (1 - 0.17 * slim);
  p.y -= NECK_LONGER * smooth(1.66, 1.56, p.y);
  return p;
}

// Narrow sloping shoulders, the two muscles of the neck, fine collar bones and the pit between them
function shapeBust(p) {
  const front = smooth(-0.02, 0.05, p.z);
  const muscle = neckString(p) * 0.0036;
  const bone = Math.exp(-((p.y - (1.522 + Math.abs(p.x) * 0.1 - 0.011 * Math.sin(Math.abs(p.x) * 34))) ** 2) / 0.000035) * smooth(0.012, 0.028, Math.abs(p.x)) * smooth(0.17, 0.12, Math.abs(p.x)) * front;
  const pit = bump(p, 0, 1.536, 0.07, 0.015);
  const out = new THREE.Vector3(p.x, 0, p.z - 0.01).normalize();
  p.addScaledVector(out, muscle + bone * 0.0085 - pit * 0.0085);
  const wide = Math.abs(p.x);
  p.x *= 1 - 0.3 * smooth(0.055, 0.19, wide);
  p.y -= Math.max(0, wide - 0.05) * 0.24 * smooth(1.48, 1.6, p.y);
  return p;
}

// How much a place lies on one of the two strings of the neck, from behind the ear to the breast bone
function neckString(p) {
  const way = clamp((1.695 - p.y) / 0.155);
  const sx = mix(0.047, 0.012, way), sz = mix(0.035, 0.074, way);
  return Math.exp(-(((Math.abs(p.x) - sx) ** 2) + ((p.z - sz) ** 2) * 0.6) / 0.00009) * smooth(1.52, 1.545, p.y) * smooth(1.70, 1.665, p.y);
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

// The statue's stuff. White marble, soft, with fine grey veins and small chips; where `crystal` says so it is see-through rose and violet
// crystal cut in facets, with the storm seen through it and light that moves inside
export function buildMarble(live, {key, crystal = true, rose = false, side = THREE.FrontSide} = {}) {
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.55, metalness: 0.0, sheen: 0.4, sheenRoughness: 0.5,
                                                   sheenColor: new THREE.Color(0.55, 0.45, 0.6), specularIntensity: 0.55, envMapIntensity: 0.55, side});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aRest; varying vec3 vRest; varying vec3 vOwnX, vOwnY, vOwnZ;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vRest = aRest;
        vOwnX = normalize(mat3(modelViewMatrix) * vec3(1, 0, 0)); vOwnY = normalize(mat3(modelViewMatrix) * vec3(0, 1, 0)); vOwnZ = normalize(mat3(modelViewMatrix) * vec3(0, 0, 1));`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float glow, bass, wake; varying vec3 vRest; varying vec3 vOwnX, vOwnY, vOwnZ;
        ${NOISE}
        ${STORM}
        float gem, gemEdge, veinDark, faceLine; vec3 facet, facetNear, chip, chipNear;
        // below 0 inside one of the parts of crystal: a cheek, a brow, half of the skull, a shoulder
        float crystalAway(vec3 p) {
          vec3 q = p + (vec3(noise3(p * 75.0), noise3(p * 75.0 + 5.0), noise3(p * 75.0 + 9.0)) - 0.5) * 0.02;
          float cheek = length((q - vec3(-0.052, 1.742, 0.125)) * vec3(1.0, 0.9, 0.8)) - 0.024;
          float brow = length((q - vec3(0.047, 1.812, 0.135)) * vec3(0.8, 1.25, 0.8)) - 0.022;
          float skull = max(max(-q.x + 0.012, 1.79 - q.y), q.z - 0.095 - (q.y - 1.84) * 0.7);
          float shoulder = max(q.x + 0.066 + (q.y - 1.51) * 0.55, q.y - 1.585);
          return min(min(cheek, brow), min(skull, shoulder));
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 warp = vec3(noise3(vRest * 23.0), noise3(vRest * 23.0 + 5.0), noise3(vRest * 23.0 + 11.0)) - 0.5;
        float wide = length(fwidth(vRest));
        float one = abs(noise3(vRest * 19.0 + warp * 2.6) - 0.5), two = abs(noise3(vRest * 52.0 + warp * 3.4 + 20.0) - 0.5);
        veinDark = smoothstep(0.009 + wide * 7.0, 0.0, one) * smoothstep(0.36, 0.66, noise3(vRest * 12.0 + 4.0))
                 + smoothstep(0.008 + wide * 14.0, 0.0, two) * 0.45 * smoothstep(0.46, 0.7, noise3(vRest * 17.0 + 30.0));
        float cloud = fbm3(vRest * 30.0 + warp);
        diffuseColor.rgb = mix(vec3(0.42, 0.43, 0.48), vec3(0.57, 0.565, 0.585), smoothstep(0.3, 0.7, cloud));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.3, 0.37), clamp(veinDark, 0.0, 1.0) * 0.5 + smoothstep(0.09, 0.0, one) * 0.1);
        diffuseColor.rgb *= 0.94 + 0.12 * noise3(vRest * 420.0);
        chip = cells((vRest + warp * 0.008) * 95.0, chipNear);
        ${rose ? "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.44, 0.07, 0.2), 0.86);" : `{
          // a fine arched line over each eye
          float ax = abs(vRest.x), along = clamp((ax - 0.012) / 0.047, 0.0, 1.0);
          float browY = 1.7985 + 0.0095 * sin(along * 2.3) - 0.004 * smoothstep(0.75, 1.0, along);
          float thick = mix(0.0019, 0.0006, along);
          faceLine = smoothstep(thick, thick * 0.3, abs(vRest.y - browY)) * step(0.011, ax) * step(ax, 0.06) * smoothstep(0.1, 0.13, vRest.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.11, 0.2), faceLine * 0.75);
          // full rose lips with a bow, painted on the stone so that they stay whole however the mouth moves
          float lx = ax / 0.0305, taper = max(0.0, 1.0 - lx * lx);
          float top = 1.7062 + taper * (0.0112 - 0.0028 * exp(-vRest.x * vRest.x / 0.000016));
          float bottom = 1.7048 - taper * 0.0142;
          float lip = smoothstep(top + 0.0007, top - 0.0007, vRest.y) * smoothstep(bottom - 0.0007, bottom + 0.0007, vRest.y) * step(lx, 1.0) * smoothstep(0.125, 0.14, vRest.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.4, 0.06, 0.18), lip * 0.9);
        }`}
        float away = ${crystal ? "crystalAway(vRest)" : "1.0"};
        gem = smoothstep(0.0007, -0.0007, away);
        gemEdge = smoothstep(0.0022, 0.0004, abs(away));
        if (gem > 0.0) {
          facet = cells((vRest + warp * 0.005) * vec3(30.0, 24.0, 30.0), facetNear);
          vec3 tint = mix(vec3(0.42, 0.1, 0.34), vec3(0.2, 0.09, 0.5), smoothstep(0.35, 0.65, noise3(vRest * 16.0 + 2.0)));
          diffuseColor.rgb = mix(diffuseColor.rgb, tint * 0.2, gem);
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(clamp(0.44 + (fbm3(vRest * 48.0) - 0.5) * 0.4 + veinDark * 0.1, 0.34, 0.72), 0.09, gem);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec3 n = (vec3(noise3(vRest * 640.0), noise3(vRest * 640.0 + 4.0), noise3(vRest * 640.0 + 8.0)) - 0.5) * 0.045 * smoothstep(0.0011, 0.0003, length(fwidth(vRest)));
          float chipped = smoothstep(0.66, 0.8, noise3(vRest * 36.0 + 9.0)) * (1.0 - smoothstep(0.1, 0.14, vRest.z) * step(1.66, vRest.y) * (1.0 - step(1.84, vRest.y)));
          n += (hash33(vec3(chip.z * 73.0, 1.0, 5.0)) - 0.5) * 0.42 * max(chipped, gemEdge);
          if (gem > 0.0) n += ((hash33(vec3(facet.z * 91.0, 3.0, 7.0)) - 0.5) * 0.55 + facetNear * 0.12) * gem;
          normal = normalize(normal + vOwnX * n.x + vOwnY * n.y + vOwnZ * n.z);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          // light sinks into the stone and comes out again, warmer where the form turns away
          float turn = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.035, 0.03, 0.045), toneA * 0.12, pow(turn, 2.0)) * (1.0 - gem);
          float line = smoothstep(0.012, 0.0, abs(noise3(vRest * 19.0 + (vec3(noise3(vRest * 23.0), noise3(vRest * 23.0 + 5.0), noise3(vRest * 23.0 + 11.0)) - 0.5) * 2.6) - 0.5));
          float run = length(vRest - vec3(0.0, 1.69, 0.1));
          float wave = pow(0.5 + 0.5 * sin(run * 70.0 - now * 7.0), 8.0);
          totalEmissiveRadiance += mix(toneA, toneB, smoothstep(0.4, 0.6, noise3(vRest * 9.0))) * line * wave * (0.25 * beat + 0.55 * glow) * wake * smoothstep(0.35, 0.65, noise3(vRest * 12.0 + 4.0)) * (1.0 - gem);
          if (gem > 0.0) {
            vec3 look = normalize(-vViewPosition);
            vec3 bent = refract(look, normal, 0.78);
            vec3 world = normalize((vec4(bent, 0.0) * viewMatrix).xyz);
            vec3 tint = mix(vec3(1.0, 0.42, 0.72), vec3(0.52, 0.34, 1.0), smoothstep(0.35, 0.65, noise3(vRest * 16.0 + 2.0)));
            vec3 through = storm(normalize(vec3(world.x, abs(world.y) * 0.6 + 0.05, world.z))) * tint * 1.25;
            // light that drifts at two depths under the surface
            vec3 local = vec3(dot(bent - look * 0.4, vOwnX), dot(bent - look * 0.4, vOwnY), dot(bent - look * 0.4, vOwnZ));
            float inner = 0.0;
            for (int i = 1; i <= 3; i++) {
              vec3 at = vRest + local * 0.009 * float(i);
              float flow = noise3(at * vec3(46.0, 9.0, 46.0) + vec3(0.0, -now * 0.9, now * 0.4));
              inner += pow(flow, 5.0) * 2.2 / float(i);
            }
            vec3 lit = mix(toneA, toneB, smoothstep(0.35, 0.65, noise3(vRest * 21.0 + now * 0.3))) * inner * (0.22 + 0.5 * glow + 0.45 * beat) * wake;
            float ridge = smoothstep(0.045, 0.0, facet.y);
            totalEmissiveRadiance += gem * (through * (0.55 + 0.55 * facet.z) + lit + tint * ridge * 0.22 + tint * pow(turn, 3.0) * 0.45 + tint * 0.035);
          }
          totalEmissiveRadiance += mix(vec3(1.0, 0.9, 1.0), toneA, 0.35) * gemEdge * (0.2 + 0.45 * beat * glow) * wake;
        }`);
  };
  material.customProgramCacheKey = () => `scream marble ${key}`;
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

// A blade of clear glass: a jagged outline with a raised middle, standing on y = 0, tip up, its flat side in the x-y plane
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

// Clear glass: the storm seen through it, a reflection, and pink and yellow light along its edges
function buildGlass(live) {
  return new THREE.ShaderMaterial({
    uniforms: live, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float aEdge; varying float vEdge; varying vec3 vAt, vWorld, vSide;
      void main() {
        vEdge = aEdge; vec4 own = instanceMatrix * vec4(position, 1.0); vAt = own.xyz;
        vec4 world = modelMatrix * own; vWorld = world.xyz; vSide = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float glow, wake; varying float vEdge; varying vec3 vAt, vWorld, vSide; ${NOISE} ${STORM}
      void main() {
        vec3 look = normalize(vWorld - cameraPosition), n = normalize(vSide);
        if (dot(n, look) > 0.0) n = -n;
        float turn = pow(1.0 - abs(dot(n, look)), 2.0);
        vec3 back = reflect(look, n);
        vec3 colour = storm(normalize(vec3(look.x, abs(look.y) * 0.5 + 0.1, look.z))) * vec3(1.15, 1.2, 1.5) + storm(normalize(vec3(back.x, abs(back.y), back.z))) * turn * 1.3;
        float rim = smoothstep(0.68, 0.97, vEdge);
        vec3 tint = mix(toneA, toneB, smoothstep(0.35, 0.65, noise3(vAt * 30.0 + vec3(0.0, -now * 0.8, 0.0))));
        colour += tint * (rim * (0.6 + 0.55 * beat * glow) +smoothstep(0.02, 0.0, abs(noise3(vAt * 55.0) - 0.5)) * 0.35 * glow) * (0.45 + 0.55 * wake);
        colour += vec3(0.9, 0.95, 1.0) * pow(max(0.0, dot(back, normalize(vec3(-0.4, 0.7, 0.6)))), 30.0) * 1.2;
        colour += tint * (0.16 + 0.22 * (1.0 - vEdge)) * (0.6 + 0.4 * wake) + vec3(0.09, 0.1, 0.14);
        gl_FragColor = vec4(colour, clamp(0.55 + turn * 0.3 + rim * 0.45, 0.0, 1.0));
      }`,
  });
}

// The thin skin of glass over her frozen lips: pieces of it, each with the step at which it falls, the last ones with the burst
function buildLipGlass(live, head, headNormals, random) {
  const inside = (p) => (p.x / 0.043) ** 2 + ((p.y - 1.702) / 0.028) ** 2 < 1 && p.z > 0.11;
  const seeds = [];
  for (let ring = 0; ring < 3; ring += 1) for (let k = 0; k < [3, 8, 12][ring]; k += 1) {
    const turn = (k / [3, 8, 12][ring]) * Math.PI * 2 + random() * 0.5;
    seeds.push({x: Math.cos(turn) * [0.009, 0.022, 0.035][ring] + (random() - 0.5) * 0.005, y: 1.702 + Math.sin(turn) * [0.004, 0.013, 0.022][ring] + (random() - 0.5) * 0.004,
                falls: ring === 2 ? 1 + Math.floor((k / 12) * 4) : ring === 1 ? (k % 3 === 0 ? 4 : 5) : 9, luck: [random(), random(), random()]});
  }
  const position = [], center = [], info = [], luck = [], normal = [];
  const lifted = (i) => {
    const p = head.points[i], n = headNormals[i];
    const out = p.clone().addScaledVector(n, 0.0012);
    out.z += Math.exp(-(p.x * p.x) / 0.00055 - ((p.y - MOUTH_Y) ** 2) / 0.00016) * 0.0038;       // over the lips' rim
    return out;
  };
  for (let i = 0; i < head.triangles.length; i += 3) {
    const three = [head.triangles[i], head.triangles[i + 1], head.triangles[i + 2]];
    if (!three.every((k) => inside(head.points[k]))) continue;
    const x = three.reduce((sum, k) => sum + head.points[k].x, 0) / 3, y = three.reduce((sum, k) => sum + head.points[k].y, 0) / 3;
    const seed = seeds.reduce((best, s) => (Math.hypot(s.x - x, (s.y - y) * 1.5) < Math.hypot(best.x - x, (best.y - y) * 1.5) ? s : best));
    for (const k of three) {
      const p = head.points[k], at = lifted(k);
      position.push(at.x, at.y, at.z);
      normal.push(headNormals[k].x, headNormals[k].y, headNormals[k].z);
      center.push(seed.x, seed.y, 0.178);
      const list = seeds.map((s) => Math.hypot(s.x - p.x, (s.y - p.y) * 1.5)).sort((a, b) => a - b);
      info.push(list[1] - list[0], seed.falls, Math.hypot(p.x, (p.y - MOUTH_Y) * 1.5));
      luck.push(...seed.luck);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list] of [["position", position], ["normal", normal], ["aCenter", center], ["aInfo", info], ["aLuck", luck]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  const uniforms = {...live, step_: {value: 0}, fallen: {value: new Array(10).fill(-1)}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aCenter, aInfo, aLuck; uniform float fallen[10]; varying vec3 vInfo, vSide, vSeen, vAt; varying float vAge;
      vec3 spin(vec3 v, vec3 axis, float angle) { return v * cos(angle) + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - cos(angle)); }
      void main() {
        vInfo = aInfo; vAt = position;
        float age = max(0.0, fallen[int(aInfo.y + 0.5)]); vAge = age;
        vec3 axis = normalize(aLuck * 2.0 - 1.0 + vec3(0.001)), place = position, side = normal;
        if (age > 0.0) {
          place = aCenter + spin(position - aCenter, axis, age * (3.0 + 5.0 * aLuck.x));
          side = spin(normal, axis, age * (3.0 + 5.0 * aLuck.x));
          vec3 out_ = normalize(vec3((aCenter.x) * 14.0 + aLuck.x - 0.5, (aCenter.y - ${MOUTH_Y}) * 16.0 + 0.2, 0.9));
          place += out_ * age * (0.06 + 0.11 * aLuck.y);
          place.y -= age * age * 0.11;
        }
        vec4 seen = modelViewMatrix * vec4(place, 1.0); vSeen = seen.xyz; vSide = normalMatrix * side;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float step_, glow; varying vec3 vInfo, vSide, vSeen, vAt; varying float vAge; ${NOISE} ${STORM}
      void main() {
        vec3 n = normalize(vSide), look = normalize(vSeen);
        if (dot(n, look) > 0.0) n = -n;
        float turn = pow(1.0 - abs(dot(n, look)), 1.6);
        vec3 back = normalize((vec4(reflect(look, n), 0.0) * viewMatrix).xyz);
        vec3 colour = storm(normalize(vec3(back.x, abs(back.y) + 0.05, back.z))) * 0.9 + vec3(0.75, 0.6, 0.8) * 0.1;
        float shine = pow(max(0.0, dot(back, normalize(vec3(-0.3, 0.55, 0.75)))), 24.0);
        colour += vec3(1.0) * shine * 1.1;
        float frost = smoothstep(0.55, 0.8, fbm3(vAt * 190.0));
        // cracks of light that have run so far out from the lips
        vec3 near;
        float fine = cells(vAt * 150.0, near).y;
        float reach = step_ * 0.0105;
        float grown = smoothstep(reach, reach - 0.006, vInfo.z) * step(0.02, step_);
        float line = max(smoothstep(0.0014, 0.0002, vInfo.x), smoothstep(0.07, 0.01, fine) * 0.55) * grown;
        line += smoothstep(0.0016, 0.0002, abs(vInfo.x - 0.0006)) * step(0.001, vAge);
        vec3 light = mix(vec3(1.0, 0.95, 1.0), toneA, 0.35) * line * (1.6 + 1.4 * beat);
        float fade = 1.0 - smoothstep(0.6, 1.2, vAge);
        float alpha = (0.04 + turn * 0.3 + frost * 0.07 + shine * 0.5 + step(0.001, vAge) * 0.35) * fade;
        gl_FragColor = vec4(colour + light / max(alpha, 0.12) * 0.55, clamp(alpha + line * 0.8, 0.0, 1.0) * fade);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return {mesh, uniforms};
}

export function buildColossa(random, sky) {
  const live = {...sky, glow: {value: 0}, bass: {value: 0}, wake: {value: 1}};
  const group = new THREE.Group();

  // 1. The head: welded, subdivided, shaped into a woman's face
  let head = weld(buildPart("skin"));
  const coarseLoops = borderLoops(head);
  const isMouth = (mesh, loop) => loop.every((i) => mesh.points[i].z > 0.13 && mesh.points[i].y < 1.73 && mesh.points[i].y > 1.68);
  const coarseMouth = coarseLoops.find((loop) => isMouth(head, loop));
  const {weight: coarseWeight} = jawWeights(head, coarseMouth);
  head = subdivide({...head, extra: Array.from(coarseWeight)});
  head.points.forEach(shapeFace);
  const loops = borderLoops(head);
  const mouthLoop = loops.find((loop) => isMouth(head, loop));
  const eyeLoops = loops.filter((loop) => loop.every((i) => head.points[i].z > 0.12 && head.points[i].y > 1.76 && head.points[i].y < 1.80));
  const headWeight = Float32Array.from(head.extra);
  const headGeometry = toGeometry(head.points, head.triangles);
  const rest = headGeometry.attributes.position.array.slice();
  const stone = buildMarble(live, {key: "face", side: THREE.DoubleSide});
  const headMesh = new THREE.Mesh(headGeometry, stone);
  headMesh.castShadow = headMesh.receiveShadow = true;
  headMesh.frustumCulled = false;
  group.add(headMesh);
  const restNormals = [];
  for (let i = 0; i < head.points.length; i += 1) restNormals.push(new THREE.Vector3().fromBufferAttribute(headGeometry.attributes.normal, i));

  // 2. The neck and shoulders, from the body's surface, down to a broken edge below the collar bones
  const body = weld(buildPart("suit"), (x, y) => y > 1.475 && y < 1.72 && Math.abs(x) < 0.25);
  const lowHead = head.points.filter((p) => p.y < 1.712);
  for (const p of body.points) {
    const keepInside = smooth(1.645, 1.668, p.y);
    const out = new THREE.Vector3(p.x, 0, p.z - 0.01).normalize();
    p.addScaledVector(out, -0.0052 * keepInside - 0.0035);
    shapeBust(shapeFace(p));
    // where the two surfaces overlap, the lower one is laid just under the upper one, so no step and no seam shows
    const join = smooth(1.632, 1.655, p.y);
    if (join > 0) {
      let best = null, least = 0.022 ** 2;
      for (const q of lowHead) {
        const far = q.distanceToSquared(p);
        if (far < least) { least = far; best = q; }
      }
      if (best) p.lerp(out.set(best.x, 0, best.z - 0.025).normalize().multiplyScalar(-0.0011).add(best), join);
    }
    // the edge is broken stone: ragged along the chest and at the shoulders
    const jag = Math.sin(p.x * 151 + p.z * 67) * 0.005 + Math.sin(p.x * 61 - p.z * 113) * 0.007 + Math.sin(p.x * 353 + p.z * 211) * 0.0022;
    const floor = 1.478 + jag + Math.max(0, Math.abs(p.x) - 0.1) * 0.12;
    if (p.y < floor) { p.y = floor; p.x *= 0.965; p.z = 0.01 + (p.z - 0.01) * 0.93; }
  }
  const bustGeometry = toGeometry(body.points, body.triangles);
  const bustRest = bustGeometry.attributes.position.array.slice();
  const bustNormal = bustGeometry.attributes.normal.array.slice();
  const bust = new THREE.Mesh(bustGeometry, buildMarble(live, {key: "bust", side: THREE.DoubleSide}));
  bust.castShadow = bust.receiveShadow = true;
  bust.frustumCulled = false;
  group.add(bust);

  const restPoints = head.points.map((p) => p.clone());
  const reach = buildReach([restPoints, body.points]);

  // under the ears the two surfaces do not quite meet: a sleeve of the same stone lies just inside, open to the front
  {
    const ROWS = 12, TURNS = 48, points = [], triangles = [];
    for (let row = 0; row <= ROWS; row += 1) for (let k = 0; k <= TURNS; k += 1) {
      const y = mix(1.645, 1.722, row / ROWS), turn = mix(1.15, Math.PI * 2 - 1.15, k / TURNS);
      const far = reach(y, turn) - 0.0045;
      points.push(new THREE.Vector3(Math.sin(turn) * far, y, 0.06 + Math.cos(turn) * far));
    }
    for (let row = 0; row < ROWS; row += 1) for (let k = 0; k < TURNS; k += 1) {
      const a = row * (TURNS + 1) + k, c = a + TURNS + 1;
      triangles.push(a, a + 1, c, c, a + 1, c + 1);
    }
    group.add(new THREE.Mesh(toGeometry(points, triangles), buildMarble(live, {key: "sleeve", side: THREE.DoubleSide})));
  }

  // 3. The inside of the mouth: rings from the lips back into a throat of smooth wet ridges and folds, with light far inside
  const RINGS = 110, AROUND = mouthLoop.length;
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
  const mouthDeep = new Float32Array((RINGS + 1) * (AROUND + 1) * 2);
  const mouthIndex = [];
  for (let ring = 0; ring <= RINGS; ring += 1) for (let k = 0; k <= AROUND; k += 1) mouthDeep.set([ring / RINGS, turnList[k % AROUND]], (ring * (AROUND + 1) + k) * 2);
  for (let ring = 0; ring < RINGS; ring += 1) for (let k = 0; k < AROUND; k += 1) {
    const a = ring * (AROUND + 1) + k, b = a + 1, c = a + AROUND + 1, d = c + 1;
    mouthIndex.push(a, c, b, b, c, d);
  }
  const mouthGeometry = new THREE.BufferGeometry();
  mouthGeometry.setAttribute("position", new THREE.BufferAttribute(mouthPoints, 3));
  mouthGeometry.setAttribute("aDeep", new THREE.BufferAttribute(mouthDeep, 2));
  mouthGeometry.setIndex(mouthIndex);
  const mouthMaterial = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.3, metalness: 0.0, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.3, side: THREE.DoubleSide});
  mouthMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aDeep; varying vec2 vDeep; varying vec3 vAt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDeep = aDeep; vAt = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float now, beat, glow, wake; uniform vec3 toneA, toneB; varying vec2 vDeep; varying vec3 vAt;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float soft = noise3(vAt * 70.0);
        diffuseColor.rgb = mix(vec3(0.22, 0.045, 0.14), vec3(0.05, 0.014, 0.075), smoothstep(0.0, 0.5, vDeep.x)) * (0.75 + 0.5 * soft);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        // soft rings and long folds; the light lies in the valleys between them and comes from deep inside
        float ring = 0.5 + 0.5 * sin(vDeep.x * 46.0 + soft * 1.6 + sin(vDeep.y * 3.0) * 0.8);
        float fold = 0.5 + 0.5 * sin(vDeep.y * 11.0 + noise3(vAt * 36.0) * 4.0 + vDeep.x * 9.0);
        float far = smoothstep(0.05, 0.85, vDeep.x);
        vec3 tint = mix(mix(toneA, vec3(0.6, 0.15, 0.8), 0.35), toneB, smoothstep(0.55, 0.95, vDeep.x));
        float pulse = 0.65 + 0.35 * sin(vDeep.x * 30.0 - now * 13.0);
        totalEmissiveRadiance += tint * far * (0.22 + 0.9 * glow + 0.5 * beat) * (pow(1.0 - ring, 4.0) * pulse * 0.8 + pow(fold, 6.0) * 0.05 + 0.03);
        totalEmissiveRadiance += mix(toneB, vec3(1.0), 0.6) * smoothstep(0.84, 1.0, vDeep.x) * (0.6 + 2.0 * glow) * (0.6 + noise3(vAt * 60.0 - now * 3.0));`);
  };
  const mouth = new THREE.Mesh(mouthGeometry, mouthMaterial);
  mouth.frustumCulled = false;
  group.add(mouth);
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 4), new THREE.ShaderMaterial({
    uniforms: live, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, beat, glow; uniform vec3 toneA, toneB; varying vec3 vAt; ${NOISE}
      void main() { float n = fbm3(vAt * 120.0 + vec3(0.0, 0.0, now * 2.5)); vec3 colour = mix(toneA * 0.8, mix(toneB, vec3(1.0), 0.5), smoothstep(0.4, 0.68, n));
        gl_FragColor = vec4(colour * (0.3 + 1.4 * glow + 0.6 * beat) * (0.35 + n), 1.0); }`}));
  group.add(heart);

  // the lips: a full rose rim that follows the mouth's border
  const SIDES = 10;
  const lipPoints = new Float32Array((AROUND + 1) * (SIDES + 1) * 3), lipRest = new Float32Array((AROUND + 1) * (SIDES + 1) * 3), lipIndex = [];
  for (let k = 0; k < AROUND; k += 1) for (let side = 0; side < SIDES; side += 1) {
    const a = k * (SIDES + 1) + side, b = a + 1, c = a + SIDES + 1, d = c + 1;
    lipIndex.push(a, c, b, b, c, d);
  }
  const lipGeometry = new THREE.BufferGeometry();
  lipGeometry.setAttribute("position", new THREE.BufferAttribute(lipPoints, 3));
  lipGeometry.setAttribute("aRest", new THREE.BufferAttribute(lipRest, 3));
  lipGeometry.setIndex(lipIndex);
  const lips = new THREE.Mesh(lipGeometry, buildMarble(live, {key: "lips", rose: true, crystal: false, side: THREE.DoubleSide}));
  lips.frustumCulled = false;
  group.add(lips);

  // 4. Teeth of pearl and a tongue of rose stone
  const pearl = new THREE.MeshPhysicalMaterial({color: 0xcfc6d4, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.6, emissive: 0x140a18});
  const upperTeeth = new THREE.Group(), lowerTeeth = new THREE.Group();
  const toothShape = (long, wide) => {
    const geometry = new THREE.BoxGeometry(wide, long, 0.0042, 5, 8, 3);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const share = clamp(p.getY(i) / long + 0.5);                  // 0 the root, 1 the edge
      const x = p.getX(i) / (wide / 2), z = p.getZ(i) / 0.0021;
      p.setXYZ(i, p.getX(i) * mix(0.84, 1, smooth(0, 0.6, share)) * (1 - 0.12 * z * z), p.getY(i) - 0.0009 * x ** 4 * smooth(0.6, 1, share), p.getZ(i) * (1 - 0.35 * x * x) * mix(1, 0.5, share));
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const toothList = [[0.0031, 0.0059, 0.0098], [0.0089, 0.0048, 0.0088], [0.0137, 0.0045, 0.0096], [0.0181, 0.0044, 0.0075], [0.0222, 0.0046, 0.0068]];
  for (const half of [-1, 1]) for (const [x, wide, long] of toothList) {
    for (const [holder, isTop] of [[upperTeeth, true], [lowerTeeth, false]]) {
      const size = isTop ? 1 : 0.82;
      const tooth = new THREE.Mesh(toothShape(long * size, wide * size), pearl);
      const bend = x * (isTop ? 1 : 0.92);
      tooth.position.set(half * bend, isTop ? MOUTH_Y + 0.0082 - long * 0.45 : MOUTH_Y - 0.0095 + long * 0.36, (isTop ? 0.1625 : 0.159) - (bend / 0.0228) ** 2 * 0.0165);
      tooth.rotation.set(0, half * Math.atan(bend * 48), isTop ? Math.PI : 0);
      tooth.castShadow = true;
      holder.add(tooth);
    }
  }
  const gumStone = new THREE.MeshPhysicalMaterial({color: 0x56163a, roughness: 0.3, clearcoat: 0.6});
  for (const [holder, y, z] of [[upperTeeth, MOUTH_Y + 0.0095, 0.1595], [lowerTeeth, MOUTH_Y - 0.0105, 0.156]]) {
    const curve = new THREE.CatmullRomCurve3(Array.from({length: 9}, (_, k) => {
      const x = mix(-0.026, 0.026, k / 8);
      return new THREE.Vector3(x, y, z - (x / 0.0228) ** 2 * 0.0165);
    }));
    holder.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.004, 8), gumStone));
  }
  const tongueGeometry = new THREE.SphereGeometry(1, 72, 48);
  {
    const p = tongueGeometry.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const groove = y > 0 ? Math.exp(-(x * x) / 0.02) * 0.4 : 0;
      p.setXYZ(i, x * 0.0175 * (1 - 0.35 * smooth(0.2, 1, z)), (y - groove) * 0.0052 + z * z * 0.0012, z * 0.028);
    }
    tongueGeometry.computeVertexNormals();
  }
  const tongue = new THREE.Mesh(tongueGeometry, new THREE.MeshPhysicalMaterial({color: 0x6b1f4c, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.3, envMapIntensity: 0.3, emissive: 0x170616}));
  lowerTeeth.add(tongue);
  group.add(upperTeeth, lowerTeeth);

  // 5. Eyes: pale crystal balls with a violet iris; a dark line along each upper lid and long lashes of thin glass
  const eyeMaterial = new THREE.ShaderMaterial({
    uniforms: live,
    vertexShader: "varying vec3 vAt, vNormal_, vSeen; void main() { vAt = position; vNormal_ = normalize(normalMatrix * normal); vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float now, beat, glow, wake; uniform vec3 toneA, toneB; varying vec3 vAt, vNormal_, vSeen; ${NOISE}
      void main() {
        vec3 d = normalize(vAt);
        float r = length(d.xy);
        float ray = noise3(vec3(atan(d.y, d.x) * 9.0, r * 9.0, now * 0.7));
        float iris = smoothstep(0.55, 0.51, r) * step(0.0, d.z);
        vec3 colour = vec3(0.5, 0.48, 0.56) * (0.8 + 0.3 * noise3(d * 9.0)) * (0.55 + 0.45 * clamp(vNormal_.z, 0.0, 1.0));
        vec3 ring = mix(vec3(0.16, 0.04, 0.34), vec3(0.62, 0.22, 0.9), smoothstep(0.2, 0.42, r)) * (0.55 + ray);
        ring = mix(ring, toneB * (0.5 + ray), clamp(glow * 0.45 * wake, 0.0, 0.55));
        ring *= smoothstep(0.1, 0.16, r) * 0.9 + 0.1;
        colour = mix(colour, ring * (1.0 + 0.25 * glow + 0.2 * beat * glow), iris);
        colour *= 1.0 - 0.85 * smoothstep(0.17, 0.12, r) * step(0.0, d.z);       // the pupil
        float shine = max(0.0, dot(reflect(-normalize(vSeen), normalize(vNormal_)), normalize(vec3(-0.4, 0.6, 0.7))));
        colour += pow(shine, 60.0) * vec3(1.1);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  for (const half of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0148, 40, 30), eyeMaterial);
    eye.position.set(half * 0.0345, 1.7795, 0.1362);
    eye.rotation.y = half * 0.05;
    group.add(eye);
  }
  const lidInk = new THREE.MeshPhysicalMaterial({color: 0x2b1240, roughness: 0.25, clearcoat: 1});
  const lashGlass = new THREE.MeshPhysicalMaterial({color: 0x6a50a8, roughness: 0.1, metalness: 0.3, clearcoat: 1, transparent: true, opacity: 0.92, emissive: 0x24104a, side: THREE.DoubleSide});
  // each upper lid: the points of the eye's border that lie over its corners' line, from one corner to the other
  const lids = eyeLoops.map((loop) => {
    const sorted = [...loop].sort((a, b) => head.points[a].x - head.points[b].x);
    const lowest = head.points[sorted[0]], highest = head.points[sorted.at(-1)];
    const upper = sorted.filter((i) => head.points[i].y >= mix(lowest.y, highest.y, (head.points[i].x - lowest.x) / (highest.x - lowest.x)) - 0.0002);
    const outward = Math.sign((lowest.x + highest.x) / 2);
    if (outward < 0) upper.reverse();                                  // from the inner corner to the outer one
    const line = new THREE.Mesh(new THREE.BufferGeometry(), lidInk);
    const LASHES = 30, lashPoints = new Float32Array(LASHES * 4 * 3 * 3);
    const lashGeometry = new THREE.BufferGeometry();
    lashGeometry.setAttribute("position", new THREE.BufferAttribute(lashPoints, 3));
    const lashes = new THREE.Mesh(lashGeometry, lashGlass);
    line.frustumCulled = lashes.frustumCulled = false;
    group.add(line, lashes);
    return {upper, outward, line, lashGeometry, lashPoints, LASHES};
  });

  // 6. The thin skin of glass over her lips
  const lipGlass = buildLipGlass(live, head, restNormals, random);
  group.add(lipGlass.mesh);

  // 7. The mohawk of clear glass blades along the middle of the skull, and short ones beside it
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
  const addBlade = (angle, side, long, wide, yaw, splay) => {
    const {at, out} = spot(angle, side);
    const mesh = new THREE.InstancedMesh(buildShard(random, long, wide), glass, 1);
    const place = new THREE.Object3D();
    place.position.copy(at).addScaledVector(out, -0.012);
    // up along the normal, leaning back; the flat side turned by `yaw` out of the middle plane so it shows from ahead
    const up = out.clone().add(new THREE.Vector3(0, 0, -0.22)).normalize();
    place.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    place.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2 + yaw, splay)));
    place.updateMatrix();
    mesh.setMatrixAt(0, place.matrix);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    group.add(mesh);
  };
  for (let number = 0; number < 19; number += 1) {
    const share = number / 18;
    const angle = mix(0.8, 3.05, share);
    const long = 0.05 + 0.078 * Math.sin(Math.PI * clamp(share * 0.85 + 0.08)) + random() * 0.02;
    addBlade(angle, (random() - 0.5) * 0.08, long, 0.033 + random() * 0.012, (number % 2 ? 0.95 : -0.95) + (random() - 0.5) * 0.3, (random() - 0.5) * 0.16);
  }
  for (let number = 0; number < 22; number += 1) {
    const share = number / 21;
    const side = number % 2 ? 1 : -1;
    addBlade(mix(0.85, 3.1, share), side * (0.17 + random() * 0.08), 0.022 + random() * 0.028, 0.017 + random() * 0.008, side * (0.5 + random() * 0.6), side * 0.2);
  }

  // 8. How she stands at a moment
  const position = headGeometry.attributes.position;
  const bustPosition = bustGeometry.attributes.position;
  let shown = "";
  const rotate = (y, z, angle) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const dy = y - PIVOT.y, dz = z - PIVOT.z;
    return [PIVOT.y + dy * c - dz * s, PIVOT.z + dy * s + dz * c];
  };
  function pose(jaw, cry) {
    const key = `${jaw.toFixed(4)} ${cry.toFixed(3)}`;
    if (key === shown) return;
    shown = key;
    const angle = jaw * OPEN_MOST;
    for (let i = 0; i < position.count; i += 1) {
      let x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
      const w = headWeight[i];
      if (y > 1.62 && y < 1.85 && z > 0.04) {
        const dy = y - MOUTH_Y;
        const around = Math.exp(-(x * x) / 0.0016 - (dy * dy) / 0.0009);
        x *= 1 + around * (jaw * 0.3 + cry * 0.2);                  // the corners are pulled far apart
        z -= Math.exp(-((Math.abs(x) - 0.031) ** 2 + dy * dy) / 0.00025) * jaw * 0.006;
        const side = Math.abs(x), ahead = smooth(0.11, 0.15, z);
        const up = Math.exp(-(x * x) / 0.0007 - ((y - 1.718) ** 2) / 0.00025) * ahead * (1 - w);
        y += up * (cry * 0.0058 + jaw * 0.0035);
        const nostril = Math.exp(-((side - 0.013) ** 2 + (y - 1.743) ** 2) / 0.00012) * smooth(0.14, 0.17, z);
        x *= 1 + nostril * cry * 0.16;
        y += nostril * cry * 0.003;
        // the nose wrinkles: three short folds across its bridge
        const bridge = Math.exp(-(x * x) / 0.0003 - ((y - 1.764) ** 2) / 0.00011) * ahead;
        z += bridge * cry * 0.0022 * Math.sin((y - 1.764 + side * 0.35) * 800);
        // the eyes narrow: the lids come towards the eye's middle line, the lower one pushed up by the cheek
        const lid = Math.exp(-((side - 0.0345) ** 2) / 0.00035 - ((y - 1.7795) ** 2) / 0.00017) * ahead;
        y += (1.7805 - y) * lid * (y > 1.7795 ? 0.26 + cry * 0.18 : 0.04 + cry * 0.46);       // at rest the upper lid lies low: a calm look
        const cheek = Math.exp(-((side - 0.042) ** 2 + (y - 1.752) ** 2) / 0.00035) * ahead;
        y += cheek * cry * 0.005;
        z += cheek * cry * 0.0025;
        const brow = Math.exp(-((y - 1.799) ** 2) / 0.00014) * ahead;
        y -= brow * cry * 0.0072 * Math.exp(-(side * side) / 0.0005);
        y += brow * cry * 0.0025 * Math.exp(-((side - 0.047) ** 2) / 0.0003);
        z += brow * cry * 0.0022 * Math.exp(-(side * side) / 0.0006);
      }
      if (y < 1.70) {
        const string = neckString({x, y, z}) * cry * 0.0048;
        const len = Math.hypot(x, z - 0.02) || 1;
        x += (x / len) * string;
        z += ((z - 0.02) / len) * string;
      }
      if (w > 0.001) [y, z] = rotate(y, z, angle * w);
      position.array[i * 3] = x;
      position.array[i * 3 + 1] = y;
      position.array[i * 3 + 2] = z;
    }
    position.needsUpdate = true;
    headGeometry.computeVertexNormals();
    // the two strings of the neck stand out, with a hollow between them
    for (let i = 0; i < bustPosition.count; i += 1) {
      const x = bustRest[i * 3], y = bustRest[i * 3 + 1], z = bustRest[i * 3 + 2];
      const string = y > 1.51 ? (neckString({x, y, z}) * 0.0058 - Math.exp(-(x * x) / 0.00018 - ((y - 1.565) ** 2) / 0.0009) * 0.004) * cry : 0;
      bustPosition.array[i * 3] = x + bustNormal[i * 3] * string;
      bustPosition.array[i * 3 + 1] = y;
      bustPosition.array[i * 3 + 2] = z + bustNormal[i * 3 + 2] * string;
    }
    bustPosition.needsUpdate = true;
    bustGeometry.computeVertexNormals();

    // the throat follows the lips
    const loop = mouthLoop.map((i) => new THREE.Vector3().fromBufferAttribute(position, i));
    const middleTop = MOUTH_Y + 0.004 * jaw, [bottomY] = rotate(MOUTH_Y, 0.165, angle);
    const open = (middleTop - bottomY);
    for (let ring = 0; ring <= RINGS; ring += 1) {
      const share = ring / RINGS;
      const depth = share * 0.135;
      const center = new THREE.Vector3(0, mix((middleTop + bottomY) / 2, 1.704, smooth(0, 0.4, share)) - 0.022 * smooth(0.4, 1, share), 0.15 - depth);
      const wide = mix(mix(0.036, 0.027, smooth(0.05, 0.3, share)), 0.016, smooth(0.3, 0.75, share));
      const high = mix(mix(0.006 + open * 0.62, 0.012 + open * 0.34, smooth(0.05, 0.35, share)), 0.013, smooth(0.35, 0.75, share));
      const blend = smooth(0.0, 0.3, share);
      for (let k = 0; k <= AROUND; k += 1) {
        const n = k % AROUND;
        const turn = turnList[n];
        const ridge = 1 - smooth(0.1, 0.3, share) * (0.15 * Math.pow(0.5 + 0.5 * Math.sin(share * 76 + Math.sin(turn * 3) * 0.8), 2.5) + 0.045 * Math.sin(turn * 11 + share * 9) * smooth(0.2, 0.5, share));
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
      const full = smooth(0.0, 0.4, Math.abs(Math.sin(turnList[n])));
      // the upper lip has a bow in its middle, the lower one is the fuller
      const bow = isUpper[n] ? 1 - 0.28 * Math.exp(-(loop[n].x * loop[n].x) / 0.000012) + 0.14 * Math.exp(-((Math.abs(loop[n].x) - 0.008) ** 2) / 0.00002) : 1.28;
      const thick = 0.0011 + 0.0017 * full * bow;
      for (let side = 0; side <= SIDES; side += 1) {
        const a = (side / SIDES) * Math.PI * 2;
        const point = loop[n].clone().addScaledVector(away, Math.cos(a) * thick + thick * 0.55).addScaledVector(ahead, Math.sin(a) * thick * 0.85 + 0.0012);
        point.toArray(lipPoints, (k * (SIDES + 1) + side) * 3);
        lipRest[(k * (SIDES + 1) + side) * 3] = loop[n].x + Math.cos(a) * 0.004;
        lipRest[(k * (SIDES + 1) + side) * 3 + 1] = MOUTH_Y + Math.sin(a) * 0.004;
        lipRest[(k * (SIDES + 1) + side) * 3 + 2] = 0.168;
      }
    }
    lipGeometry.attributes.position.needsUpdate = true;
    lipGeometry.attributes.aRest.needsUpdate = true;
    lipGeometry.computeVertexNormals();
    // the lids' line and the lashes follow the lids
    for (const {upper, outward, line, lashGeometry, lashPoints, LASHES} of lids) {
      const curve = new THREE.CatmullRomCurve3(upper.map((i) => new THREE.Vector3().fromBufferAttribute(position, i).add(new THREE.Vector3(0, 0.0004, 0.0009))));
      const tip = curve.getPoint(1), wing = tip.clone().add(new THREE.Vector3(outward * 0.0075, 0.0036, -0.0035));
      line.geometry.dispose();
      line.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...curve.getSpacedPoints(14), wing]), 40, 0.0016, 6);
      for (let lash = 0; lash < LASHES; lash += 1) {
        const share = (lash + 0.5) / LASHES;
        const root = curve.getPoint(share);
        const long = 0.0055 + 0.0085 * smooth(0.1, 0.9, share) - 0.002 * smooth(0.92, 1, share) + 0.0016 * Math.sin(lash * 7.3);
        const fan = outward * mix(-0.25, 1.0, share);
        const middle = root.clone().add(new THREE.Vector3(fan * long * 0.3, long * 0.24, long * 0.62));
        const end = root.clone().add(new THREE.Vector3(fan * long * 0.66, long * 0.72, long * 0.8));
        const wide = new THREE.Vector3(0.0009, 0, 0);
        const corner = [root.clone().sub(wide), root.clone().add(wide), middle.clone().sub(wide.clone().multiplyScalar(0.6)), middle.clone().add(wide.clone().multiplyScalar(0.6))];
        const tris = [corner[0], corner[1], corner[2], corner[2], corner[1], corner[3], corner[2], corner[3], end, corner[2], end, end];
        tris.forEach((v, k) => v.toArray(lashPoints, (lash * 12 + k) * 3));
      }
      lashGeometry.attributes.position.needsUpdate = true;
      lashGeometry.computeVertexNormals();
    }
    heart.position.set(0, 1.684, 0.018);
    heart.scale.set(0.38, 0.38, 0.2);
    lowerTeeth.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
    lowerTeeth.position.copy(PIVOT).sub(PIVOT.clone().applyQuaternion(lowerTeeth.quaternion));
    tongue.position.set(0, MOUTH_Y - 0.0148, 0.128 + jaw * 0.006);
    tongue.rotation.x = -jaw * 0.05;
  }
  pose(0, 0);

  return {group, live,
    // `jaw` 0 to 1, `cry`: how much the whole face screams, `cracks`: the five seconds at which the glass cracks on, `burst`: when it goes
    show({t, jaw, cry, cracks, burst, bass, glow, wake}) {
      live.bass.value = bass;
      live.glow.value = glow;
      live.wake.value = wake;
      pose(jaw, cry);
      let step = 0;
      cracks.forEach((at) => { step += smooth(at - 0.05, at + 0.35, t); });
      lipGlass.uniforms.step_.value = step;
      const fallen = lipGlass.uniforms.fallen.value;
      for (let k = 1; k < 10; k += 1) fallen[k] = k <= CRACK_STEPS && t > cracks[k - 1] + 0.1 && k < 5 ? t - cracks[k - 1] - 0.1 : t - burst;
      lipGlass.mesh.visible = t < burst + 1.4;
    },
  };
}
