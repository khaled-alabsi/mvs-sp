// The colossus of `scream`: a wolf. Under his fur lies a wolf's skull and body, lofted from cross sections along a spine and hung on joints:
// a long snout with a stop, a jaw that opens at its joint far back, lips drawn back over canines, a tongue, a wet nose, slanting eyes under
// the brow, ears that turn, a broad neck, forelegs with paws, a brush of a tail. The fur is thousands of blades of clear and smoky glass
// with edges of dark steel, laid the way a wolf's fur grows; they stand up ring by ring from the neck down, and light runs between them.
// He is built in his own units, feet at y = 0, looking to +z.
import * as THREE from "three";
import {NOISE} from "./scream-glsl.js";
import {STORM} from "./scream-sky.js";
import {clamp, mix, smooth} from "./song.js";

export const OPEN_MOST = 0.68;                 // radians of the jaw in the widest howl
export const RINGS_OF_FUR = 8;                 // from the head (0) to the tail (7): the mane as an equalizer
const HINGE = new THREE.Vector3(0, -2.2, 1);   // of the jaw, in the head
const BEHIND = new THREE.Vector3();

const vec = (list) => new THREE.Vector3(...list);

// A form of cross sections along a path. A station is [x, y, z, half width, half height above, half height below].
export function loft(stations, {around = 28, steps = 5} = {}) {
  const curveOf = (from) => new THREE.CatmullRomCurve3(stations.map((s) => new THREE.Vector3(s[from], s[from + 1] ?? 0, s[from + 2] ?? 0)), false, "centripetal");
  const path = curveOf(0);
  const rows = (stations.length - 1) * steps;
  const sizeAt = (u, place) => {
    const at = u * (stations.length - 1), i = Math.min(stations.length - 2, Math.floor(at)), share = at - i;
    return mix(stations[i][place], stations[i + 1][place], share);
  };
  const frameAt = (u) => {
    const at = u * (stations.length - 1), i = Math.min(stations.length - 2, Math.floor(at)), share = at - i;
    const centre = vec(stations[i].slice(0, 3)).lerp(vec(stations[i + 1].slice(0, 3)), share);
    const along = path.getTangent(Math.min(0.999, Math.max(0.001, u))).normalize();
    const reference = Math.abs(along.y) > 0.75 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(reference, along).normalize();
    return {centre, along, side, up: new THREE.Vector3().crossVectors(along, side)};
  };
  const point = (u, turn) => {
    const {centre, side, up} = frameAt(u);
    const high = Math.sin(turn) > 0 ? sizeAt(u, 4) : sizeAt(u, 5);
    return centre.addScaledVector(side, Math.cos(turn) * sizeAt(u, 3)).addScaledVector(up, Math.sin(turn) * high);
  };
  const position = [], index = [];
  for (let row = 0; row <= rows; row += 1) for (let k = 0; k <= around; k += 1) position.push(...point(row / rows, (k / around) * Math.PI * 2).toArray());
  for (let row = 0; row < rows; row += 1) for (let k = 0; k < around; k += 1) {
    const a = row * (around + 1) + k, b = a + 1, c = a + around + 1, d = c + 1;
    index.push(a, b, c, b, d, c);
  }
  // the two ends are closed
  for (const [row, order] of [[0, false], [rows, true]]) {
    const centre = frameAt(row / rows).centre, middle = position.length / 3;
    position.push(...centre.toArray());
    for (let k = 0; k < around; k += 1) {
      const a = row * (around + 1) + k;
      index.push(middle, ...(order ? [a, a + 1] : [a + 1, a]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const normal = (u, turn) => {
    const e = 0.012;
    const du = point(Math.min(1, u + e), turn).sub(point(Math.max(0, u - e), turn));
    const dv = point(u, turn + 0.05).sub(point(u, turn - 0.05));
    return dv.cross(du).normalize();
  };
  const area = () => {
    let sum = 0;
    for (let i = 0; i < 12; i += 1) sum += (sizeAt((i + 0.5) / 12, 3) + (sizeAt((i + 0.5) / 12, 4) + sizeAt((i + 0.5) / 12, 5)) / 2) * Math.PI;
    return (sum / 12) * path.getLength();
  };
  return {geometry, point, normal, along: (u) => frameAt(u).along, area: area()};
}

// ---- the fur ----

// One blade, 1 long (+y) and 1 wide (x), with a raised ridge; `aEdge` is 1 at its two edges
function bladeShape(outline, curve) {
  const position = [], edge = [];
  const at = ([y, half], x, z) => [x * half, y, z - curve * y * y];
  for (let i = 0; i < outline.length - 1; i += 1) {
    const one = outline[i], two = outline[i + 1];
    for (const side of [-1, 1]) {
      const a = at(one, side, 0), b = at(two, side, 0), c = at(one, 0, 0.3 * (1 - one[0])), d = at(two, 0, 0.3 * (1 - two[0]));
      for (const [p, e] of [[a, 1], [b, 1], [c, 0], [c, 0], [b, 1], [d, 0]]) { position.push(...p); edge.push(e); }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  geometry.computeVertexNormals();
  return geometry;
}

const SHAPES = [
  [[[0, 0.34], [0.22, 0.5], [0.68, 0.24], [1, 0]], 0.05],
  [[[0, 0.42], [0.34, 0.56], [0.52, 0.28], [0.6, 0.4], [1, 0]], 0.0],
  [[[0, 0.36], [0.3, 0.46], [0.62, 0.3], [0.84, 0.15], [1, 0]], 0.3],
  [[[0, 0.3], [0.5, 0.18], [1, 0]], 0.12],
];

export function buildFurMaterial(live) {
  // glass: the thin edges and tips let the light behind through, by the samples of the picture
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.08, metalness: 0.55, envMapIntensity: 1.9, side: THREE.DoubleSide, flatShading: true, alphaToCoverage: true});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
        attribute float aEdge; attribute vec2 aFur; uniform float raise[${RINGS_OF_FUR}], shake, now;
        varying float vEdge, vAlong, vKind, vRing; varying vec3 vRoot;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        {
          float long_ = length(instanceMatrix[1].xyz), thick = max(0.001, length(instanceMatrix[2].xyz));
          vec3 root = instanceMatrix[3].xyz;
          float own = fract(sin(dot(root, vec3(12.9, 78.2, 37.7))) * 43758.5);
          float lift = raise[int(aFur.x + 0.5)] * (0.6 + 0.7 * own) + shake * 0.7 * sin(now * 34.0 + own * 40.0);
          transformed.z += position.y * lift * long_ / thick;
          transformed.y *= 1.0 - min(0.4, lift * lift * 0.4);
          transformed.x += position.y * shake * 1.6 * sin(now * 27.0 + own * 23.0);
          vEdge = aEdge; vAlong = position.y; vKind = aFur.y; vRing = aFur.x; vRoot = root;
        }`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float glow, bass, wake; uniform float raise[${RINGS_OF_FUR}]; varying float vEdge, vAlong, vKind, vRing; varying vec3 vRoot;
        ${NOISE}
        ${STORM}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float steel = smoothstep(0.62, 0.95, vEdge);
        vec3 pane = vKind < 0.5 ? vec3(0.36, 0.43, 0.58) : vKind < 0.8 ? vec3(0.1, 0.12, 0.2) : vec3(0.74, 0.78, 0.88);
        diffuseColor.rgb = mix(pane * (0.45 + 0.75 * vAlong), vec3(0.06, 0.07, 0.1), steel * 0.6);
        float bare = smoothstep(0.35, 0.9, vAlong);
        diffuseColor.a = mix(1.0, 0.45, bare * (1.0 - smoothstep(0.8, 0.98, vEdge)));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          vec3 n = normalize(normal), look = normalize(-vViewPosition);
          float turn = pow(1.0 - abs(dot(n, look)), 2.5);
          vec3 world = normalize((vec4(look, 0.0) * viewMatrix).xyz);
          vec3 tone = mix(toneA, toneB, smoothstep(0.35, 0.65, noise3(vRoot * 0.11 + vec3(0.0, now * 0.35, 0.0))));
          // the light from deep inside: strongest at the roots, running down him in waves
          float run = pow(0.5 + 0.5 * sin(vRing * 1.7 - now * 6.0 + noise3(vRoot * 0.3) * 4.0), 3.0);
          float deep = pow(1.0 - vAlong, 2.2) * (0.16 + 0.5 * run + 0.7 * glow + 0.5 * beat * loud) * wake;
          float level = raise[int(vRing + 0.5)];
          totalEmissiveRadiance += tone * deep * 0.9 + tone * turn * (0.22 + 0.5 * level) * (1.0 - steel);
          totalEmissiveRadiance += storm(normalize(vec3(world.x, abs(world.y) * 0.5 + 0.08, world.z))) * (vKind < 0.5 ? 0.3 : 0.12) * (1.0 - steel);
          totalEmissiveRadiance += mix(vec3(0.85, 0.92, 1.0), tone, 0.4) * smoothstep(0.55, 1.0, vAlong) * smoothstep(0.3, 0.75, vEdge) * (1.0 - steel) * (0.16 + 0.3 * level);
          // a sharp band of light that runs out along each blade with the music, brightest on its edges
          float band = pow(0.5 + 0.5 * sin(vAlong * 4.0 - now * 7.5 + vRoot.z * 0.33 + vRoot.y * 0.2), 22.0);
          float glint = pow(max(0.0, dot(reflect(look, n), normalize(vec3(sin(now * 1.3) * 0.7, 0.55, 0.45)))), 30.0);
          totalEmissiveRadiance += mix(vec3(0.82, 0.92, 1.0), tone, 0.3) * (band * (0.2 + 0.9 * level + 0.7 * beat) + glint * (0.5 + 0.8 * beat)) * (0.3 + 0.9 * smoothstep(0.4, 0.9, vEdge));
          // lightning goes into the glass and lights it from inside
          totalEmissiveRadiance += vec3(0.35, 0.52, 1.0) * flash * (0.05 + 0.9 * pow(1.0 - vAlong, 2.0)) * (vKind < 0.8 ? 0.6 : 0.25);
        }`);
  };
  material.customProgramCacheKey = () => "scream fur";
  return material;
}

// Blades over a loft: `flow` +1 the fur lies along the path, -1 against it. `choose(p, n, u)` gives [length, width, kind] or null
function furOn(random, form, {count, flow, ring, choose, flat = 0.3}) {
  const lists = SHAPES.map(() => []);
  const basis = new THREE.Matrix4(), down = new THREE.Vector3(0, -1, 0);
  for (let i = 0, tries = 0; i < count && tries < count * 4; tries += 1) {
    const u = random(), turn = random() * Math.PI * 2;
    const p = form.point(u, turn), n = form.normal(u, turn);
    const chosen = choose(p, n, u);
    if (!chosen) continue;
    i += 1;
    const [long, wide, kind] = chosen;
    const way = form.along(u).multiplyScalar(flow).addScaledVector(down, 0.3);
    way.addScaledVector(n, -way.dot(n)).normalize();
    const lie = flat + random() * 0.25;
    const up = way.clone().multiplyScalar(Math.cos(lie)).addScaledVector(n, Math.sin(lie)).normalize();
    up.addScaledVector(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5), 0.24).normalize();
    const out = n.clone().addScaledVector(up, -n.dot(up)).normalize();
    const across = new THREE.Vector3().crossVectors(up, out);
    basis.makeBasis(across.multiplyScalar(wide), up.multiplyScalar(long), out.multiplyScalar(wide));
    basis.setPosition(p.addScaledVector(n, -0.15));
    // a wolf's coat: a dark saddle along the back and crown, pale throat, chest, cheeks and legs, clear glass between
    const coat = n.y > 0.55 ? (random() < 0.75 ? 0.6 : 0.2) : n.y < -0.15 ? (random() < 0.7 ? 0.9 : 0.2) : kind;
    lists[Math.floor(random() * SHAPES.length)].push({matrix: basis.clone(), ring: typeof ring === "function" ? ring(p) : ring, kind: coat});
  }
  return lists;
}

function buildFur(shapes, material) {
  return (parent, lists) => {
    lists.forEach((list, shape) => {
      if (!list.length) return;
      const geometry = shapes[shape].clone();
      const data = new Float32Array(list.length * 2);
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach(({matrix, ring, kind}, i) => { mesh.setMatrixAt(i, matrix); data.set([ring, kind], i * 2); });
      geometry.setAttribute("aFur", new THREE.InstancedBufferAttribute(data, 2));
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
    });
  };
}

// ---- the stuff of his body ----

function buildHide(live, veins = 1) {
  const material = new THREE.MeshStandardMaterial({color: 0x3d445c, roughness: 0.55, metalness: 0.3, envMapIntensity: 0.6});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOwn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOwn = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float now, beat, glow, wake; uniform vec3 toneA, toneB; varying vec3 vOwn;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float hair = noise3(vOwn * vec3(2.6, 2.6, 0.7));
        diffuseColor.rgb *= 0.6 + 0.8 * hair;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float line = smoothstep(0.045, 0.0, abs(noise3(vOwn * 0.55 + vec3(0.0, 0.0, now * 0.5)) - 0.5));
        totalEmissiveRadiance += mix(toneA, toneB, noise3(vOwn * 0.16)) * line * (0.1 + 0.55 * glow + 0.35 * beat) * wake * ${veins.toFixed(2)};`);
  };
  material.customProgramCacheKey = () => `scream hide ${veins}`;
  return material;
}

// The inside of his mouth: wet, dark rose, with a little of the light from deep down
function buildFlesh(live, colour, rough, deep, extra = {}, folds = 1) {
  const material = new THREE.MeshPhysicalMaterial({color: colour, roughness: rough, metalness: 0, envMapIntensity: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.18, side: THREE.DoubleSide, ...extra});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOwn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOwn = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float glow, beat; uniform vec3 toneA, toneB; varying vec3 vOwn;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float grain = noise3(vOwn * 3.4);
        diffuseColor.rgb *= 0.7 + 0.6 * grain;
        // the cross ridges of the palate and the folds of the throat, dark in their valleys
        float ridge = sin(vOwn.z * 3.1 + abs(vOwn.x) * 1.6 + noise3(vOwn * 1.3) * 1.4);
        diffuseColor.rgb *= mix(1.0, 0.45 + 0.8 * smoothstep(-0.7, 0.9, ridge), ${folds.toFixed(2)});`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (noise3(vOwn * 5.0) - 0.55) * 0.5, 0.3, 0.9);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          // small bumps and creases, and the groove down the middle of tongue and palate
          vec3 bumps = vec3(noise3(vOwn * 4.2), noise3(vOwn * 4.2 + 5.0), noise3(vOwn * 4.2 + 9.0)) - 0.5;
          normal = normalize(normal + bumps * 0.75);
          diffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.34, 0.0, abs(vOwn.x)) * step(0.0, vOwn.z);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * 0.12 +mix(toneA, toneB, 0.5) * smoothstep(2.0, -6.0, vOwn.z) * (0.05 + 0.4 * glow + 0.2 * beat) * ${deep.toFixed(2)};`);
  };
  material.customProgramCacheKey = () => `scream flesh ${colour} ${deep} ${folds} ${Boolean(extra.vertexColors)}`;
  return material;
}

// ---- the head ----

//            z,    y of the middle, half width, above, below
// a long narrow muzzle before a broad skull, and a slim jaw that closes flush under it
const SKULL = [[-3.5, 0.6, 2.8, 3.0, 2.8], [-1.5, 0.4, 5.4, 5.4, 3.3], [1.5, 0.7, 6.4, 5.7, 3.5], [4.0, 0.8, 6.2, 5.6, 3.6], [6.5, 0.4, 4.7, 4.6, 3.2], [8.6, -0.4, 3.2, 2.9, 2.3],
               [10.5, -0.6, 2.55, 2.45, 1.95], [13.5, -0.75, 2.15, 2.15, 1.85], [16.5, -0.85, 1.85, 1.9, 1.75], [18.8, -0.9, 1.55, 1.65, 1.55], [19.8, -1.1, 0.7, 0.8, 0.8]];
const JAW = [[0.0, -3.9, 3.4, 1.2, 3.0], [3.5, -3.9, 3.0, 1.25, 3.0], [7.0, -3.75, 2.3, 1.1, 2.4], [10.0, -3.65, 1.85, 1.0, 2.0], [13.2, -3.55, 1.6, 0.9, 1.75], [16.0, -3.4, 1.4, 0.75, 1.45],
             [18.0, -3.2, 0.9, 0.55, 0.9], [18.8, -3.1, 0.3, 0.25, 0.3]];
const rowAt = (table, z) => Math.max(0, Math.min(table.length - 2, table.findIndex((row) => row[0] > z) - 1 + (z >= table.at(-1)[0] ? table.length : 0)));
const shareAt = (table, z, i) => clamp((z - table[i][0]) / (table[i + 1][0] - table[i][0]));
// column `from` of the table at `z`: 1 middle, 2 half width, 3 above, 4 below
const sizeOf = (table, z, from) => { const i = rowAt(table, z); return mix(table[i][from], table[i + 1][from], shareAt(table, z, i)); };
const widthAt = (table, z) => sizeOf(table, z, 2);
// the point of the loft of `table` at `z`, `turn` radians round it
const onForm = (table, form, z, turn) => { const i = rowAt(table, z); return form.point((i + shareAt(table, z, i)) / (table.length - 1), turn); };
const asStations = (table) => table.map(([z, y, w, above, below]) => [0, y, z, w, above, below]);
const EYE_AT = (side) => new THREE.Vector3(side * 2.66, 1.4, 8.55);

// A curved tooth that ends in a point, darker at its root
function fang(long, thick, bend, material) {
  const RINGS = 12, AROUND = 10, position = [], tint = [], index = [];
  const root = new THREE.Color(0xa98a68), tip = new THREE.Color(0xf2ecdc), colour = new THREE.Color();
  for (let i = 0; i <= RINGS; i += 1) {
    const share = i / RINGS, radius = thick * (1 - share) ** 0.7 * (1 + 0.12 * Math.max(0, 1 - share * 5));
    colour.copy(root).lerp(tip, smooth(0.05, 0.5, share));
    for (let k = 0; k <= AROUND; k += 1) {
      const turn = (k / AROUND) * Math.PI * 2;
      position.push(Math.cos(turn) * radius * 0.78, share * long, Math.sin(turn) * radius - bend * long * share * share);
      tint.push(colour.r, colour.g, colour.b);
    }
  }
  for (let i = 0; i < RINGS; i += 1) for (let k = 0; k < AROUND; k += 1) {
    const a = i * (AROUND + 1) + k, c = a + AROUND + 1;
    index.push(a, c, a + 1, a + 1, c, c + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function tooth(long, thick, material) {
  const geometry = new THREE.ConeGeometry(thick, long, 9, 6).translate(0, long / 2, 0);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const share = p.getY(i) / long;
    p.setZ(i, p.getZ(i) - share * share * long * 0.22);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// A sheet across the mouth: rounded cross ribs with dark grooves between them, and a seam down the middle
function ribbed(table, heightAt, depth, material) {
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 200);
  const p = geometry.attributes.position, tint = [];
  const crest = new THREE.Color(1.5, 1.15, 1.1), groove = new THREE.Color(0.18, 0.12, 0.16), colour = new THREE.Color();
  for (let i = 0; i < p.count; i += 1) {
    const share = p.getY(i) + 0.5, z = mix(0.8, table.at(-1)[0] - 0.5, share), x = p.getX(i) * 2;
    const wide = widthAt(table, z) * 0.6;
    const rib = Math.abs(Math.sin(z * 1.75 + x * x * 1.9)) ** 0.6 * smooth(0.02, 0.14, Math.abs(x)) * (1 - x * x * 0.6);
    p.setXYZ(i, x * wide, heightAt(z) + rib * depth - Math.abs(x) ** 3 * Math.sign(depth) * 0.25, z);
    colour.copy(groove).lerp(crest, rib ** 1.5);
    tint.push(colour.r, colour.g, colour.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// A thin black lip that lies on the muzzle or the jaw
function lipLine(table, form, turn, material, thick) {
  const group = new THREE.Group();
  const end = table.at(-1)[0];
  for (const side of [-1, 1]) {
    const at = side > 0 ? turn : Math.PI - turn;
    const points = [1.2, 3.5, 6, 8.5, 11, 13.5, 16, end - 1.2].map((z) => onForm(table, form, z, at));
    points.push(onForm(table, form, end - 0.35, side > 0 ? turn : Math.PI - turn), new THREE.Vector3(0, points.at(-1).y, end + 0.05));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 60, thick, 8), material));
  }
  return group;
}

// The web of clear ice over his shut snout: plates that crack and fall on the five moments
function buildIce(live, random) {
  const group = new THREE.Group();
  const material = (uniforms) => new THREE.ShaderMaterial({
    uniforms: {...live, ...uniforms}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "attribute vec3 aBary; varying vec3 vBary, vN, vSeen, vOwn; void main() { vBary = aBary; vOwn = position; vN = normalMatrix * normal; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float grown, fade, beat; uniform vec3 toneA; varying vec3 vBary, vN, vSeen, vOwn; ${NOISE}
      void main() {
        float glance = pow(1.0 - abs(dot(normalize(vN), normalize(vSeen))), 2.0);
        float frost = smoothstep(0.55, 0.85, fbm3(vOwn * 2.2));
        // a thread of ice along every side, thin and uneven, and finer veins of frost
        float edge = smoothstep(0.035, 0.0, min(vBary.x, min(vBary.y, vBary.z))) * (0.35 + 0.65 * smoothstep(0.3, 0.6, noise3(vOwn * 1.7)));
        float vein = smoothstep(0.022, 0.0, abs(noise3(vOwn * 1.9 + 7.0) - 0.5));
        // a thick clouded sheet first of all; the threads show only as the light of the cracks runs into them
        float cloud = smoothstep(0.35, 0.75, fbm3(vOwn * 0.8 + 3.0));
        // only broken stretches of the sides are lit: cracks running through ice, never a net drawn round every plate
        // vOwn is each plate's own place from its middle; the same stretch is lit every time
        edge *= smoothstep(0.62, 0.8, noise3(vOwn * 1.1 + 11.0));
        vec3 colour = vec3(0.55, 0.78, 1.0) * (0.45 + glance + cloud * 0.4) + vec3(0.92, 0.97, 1.0) * (edge * 0.15 + vein * 0.25 + frost * 0.45);
        colour += mix(vec3(1.0), toneA, 0.45) * (edge + vein) * grown * (0.9 + beat * 1.2);
        gl_FragColor = vec4(colour * 0.85, clamp(0.03 + glance * 0.34 + frost * 0.16 + cloud * 0.08 + edge * (0.06 + 0.7 * grown) + vein * (0.2 + 0.6 * grown), 0.0, 1.0) * fade);
      }`,
  });
  const SLICES = 7, SECTORS = 14;
  const shell = (z, turn) => {
    const lumpy = 0.94 + random() * 0.24;              // thicker here, thinner there: ice, and no cage
    const w = (widthAt(SKULL, z) + 0.55) * lumpy, y = -1.0;
    const c = Math.cos(turn), s = Math.sin(turn) * lumpy;
    return new THREE.Vector3(c * w, y + s * (s > 0 ? (z < 9.5 ? 3.3 : 2.9 - (z - 9.5) * 0.08) : 5.2 - (z - 9) * 0.13), z);
  };
  // the corners are shaken out of their rows, so that no square and no bar is left in it
  const knots = Array.from({length: SLICES + 1}, (_, a) => Array.from({length: SECTORS}, (__, b) => {
    const edge = a === 0 || a === SLICES;
    return shell(mix(9.4, 19.6, a / SLICES) + (random() - 0.5) * (edge ? 0.9 : 1.6),((b + (random() - 0.5) * 0.85) / SECTORS) * Math.PI * 2);
  }));
  const cells = [];
  for (let a = 0; a < SLICES; a += 1) for (let b = 0; b < SECTORS; b += 1) {
    const four = [knots[a][b], knots[a][(b + 1) % SECTORS], knots[a + 1][b], knots[a + 1][(b + 1) % SECTORS]];
    for (const three of random() < 0.5 ? [[0, 2, 1], [1, 2, 3]] : [[0, 2, 3], [0, 3, 1]]) {
      const corners = three.map((i) => four[i]);
      const centre = corners.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(1 / 3);
      const geometry = new THREE.BufferGeometry().setFromPoints(corners.map((p) => p.clone().sub(centre)));
      geometry.setAttribute("aBary", new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1], 3));
      // shaded as one rounded body, so that the plates do not show before they break
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(corners.flatMap((p) => new THREE.Vector3(p.x, p.y + 1, 0).normalize().toArray()), 3));
      const uniforms = {grown: {value: 0}, fade: {value: 1}};
      const mesh = new THREE.Mesh(geometry, material(uniforms));
      mesh.renderOrder = 5;
      group.add(mesh);
      // the plates at the tip go first, the last ones with the burst
      cells.push({mesh, uniforms, centre, step: a >= 2 && random() < 0.75 ? 1 + Math.floor(random() * 4) : 9, luck: [random() - 0.5, random() - 0.5, random()]});
    }
  }
  // icicles hang from under his chin and lips; they go with the burst
  const icicle = material({grown: {value: 0}, fade: {value: 1}});
  for (let i = 0; i < 26; i += 1) {
    const z = 9.5 + random() * 9.5, x = (random() - 0.5) * 2 * widthAt(SKULL, z);
    const long = 1 + random() ** 2 * 3.6;
    const geometry = new THREE.ConeGeometry(0.2 + long * 0.07, long, 3, 1).rotateX(Math.PI).translate(0, -long / 2, 0).toNonIndexed();
    geometry.setAttribute("aBary", new THREE.Float32BufferAttribute(Array.from({length: geometry.attributes.position.count}, (_, k) => [k % 3 === 0, k % 3 === 1, k % 3 === 2].map(Number)).flat(), 3));
    const mesh = new THREE.Mesh(geometry, icicle);
    mesh.position.set(x, -5.2 + (z - 9) * 0.13, z);
    mesh.renderOrder = 5;
    group.add(mesh);
    cells.push({mesh, uniforms: icicle.uniforms, centre: mesh.position.clone(), step: 9, luck: [random() - 0.5, random() - 0.5, random()]});
  }
  return {group, show(t, cracks, burst) {
    group.visible = t < burst + 1.4;
    if (!group.visible) return;
    const steps = cracks.reduce((sum, at) => sum + smooth(at - 0.05, at + 0.3, t), 0);
    for (const {mesh, uniforms, centre, step, luck} of cells) {
      const age = t - (step < 9 ? Math.min(cracks[step] ?? burst, burst) + 0.1 : burst);
      mesh.position.copy(centre);
      mesh.rotation.set(0, 0, 0);
      uniforms.grown.value = clamp(steps / 5 * 1.3 - (19.6 - centre.z) / 10 * 0.3);
      uniforms.fade.value = 1;
      if (age <= 0) continue;
      mesh.position.x += (centre.x * 1.8 + luck[0] * 6) * age;
      mesh.position.y += ((centre.y + 1.1) * 1.8 + 3) * age - age * age * 16;
      mesh.position.z += (luck[2] * 9 + (t >= burst ? 8 : 0)) * age;
      mesh.rotation.set(age * 7 * luck[0], age * 6 * luck[1], age * 4);
      uniforms.fade.value = 1 - smooth(0.6, 1.3, age);
    }
  }};
}

// for those who look at the head from outside
export {HINGE};

// ---- the whole wolf ----

// `thin` is how much of the fur he gets and `swell` how broad its blades are: the pack is baked from a thin wolf with broad ones
export function buildWolf(random, sky, {thin = 1, swell = 1} = {}) {
  const live = {...sky, glow: {value: 0}, bass: {value: 0}, wake: {value: 1}, shake: {value: 0}, raise: {value: new Array(RINGS_OF_FUR).fill(0)}};
  const hide = buildHide(live);
  const addFur = buildFur(SHAPES.map(([outline, curve]) => bladeShape(outline, curve)), buildFurMaterial(live));
  const solid = (parent, geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  const joint = (parent, at) => {
    const group = new THREE.Group();
    group.position.set(...at);
    parent.add(group);
    return group;
  };
  // the length of a blade and its width, and which glass it is: clear, smoky or bright
  const blade = (long, wide = 0.2) => [long * (0.65 + random() * 0.75), swell * long * wide * (0.8 + random() * 0.5),random() < 0.55 ? 0.2 : random() < 0.75 ? 0.6 : 0.9];
  const clothe = (parent, stations, {density, flow, ring, choose, flat, material = hide, around, steps}) => {
    const form = loft(stations, {around, steps});
    solid(parent, form.geometry, material);
    if (density) addFur(parent, furOn(random, form, {count: Math.round(form.area * density * thin), flow, ring, choose, flat}));
    return form;
  };

  const group = new THREE.Group();
  const body = joint(group, [0, 0, 0]);

  // the torso: deep chest, tucked waist, broad haunches; the shoulder blades stand a little proud
  clothe(body, [[0, 30, -25, 1.8, 1.8, 2], [0, 30, -22.5, 5.6, 6, 6.6], [0, 30, -17, 7.4, 7.8, 8.4], [0, 31, -9, 6.0, 6.8, 5.8], [0, 30.4, -1, 7.8, 8.6, 9.6], [0, 30, 6, 9.0, 10.6, 12.2], [0, 32, 11.5, 8.0, 9.4, 11.4], [0, 34.5, 15, 4.6, 5.4, 8]], {
    density: 0.42, flow: -1, ring: (p) => (p.z > 6 ? 3 : p.z > -4 ? 4 : p.z > -15 ? 5 : 6), flat: 0.22,
    choose: (p, n) => blade(p.z > 5 ? mix(5.2, 7.2, clamp(-n.y + 0.3)) : n.y < -0.5 ? 3.6 : 3.4, 0.22),
  });
  for (const side of [-1, 1]) clothe(body, [[side * 4.6, 40.5, 1, 1.4, 1.5, 1.5], [side * 6.4, 37, 6, 3.4, 2.6, 2.6], [side * 7, 31, 9, 2.6, 2.4, 2.4]], {density: 0.55, flow: 1, ring: 3, choose: () => blade(3.6, 0.2)});

  // the neck, two joints of it, with the mane
  const mane = (nearHead) => (p, n) => blade(n.y < -0.25 ? (nearHead ? 3.4 : 6) : n.y > 0.45 ? (nearHead ? 5 : 6.4) : (nearHead ? 4 : 5.4), 0.19);
  const neckLow = joint(body, [0, 34.5, 10]);
  clothe(neckLow, [[0, -2.5, -3, 6.5, 7, 8], [0, 1, 1, 8.2, 8.2, 9.6], [0, 5, 5.4, 6.4, 6.8, 7.4], [0, 6.5, 7, 4.6, 5, 5.4]], {density: 0.95, flow: -1, ring: 2, choose: mane(false), flat: 0.3});
  const neckHigh = joint(neckLow, [0, 5.2, 5.6]);
  clothe(neckHigh, [[0, -1.6, -2, 6, 6.2, 7], [0, 1.6, 1.7, 6.3, 6.2, 6.8], [0, 4.6, 5.2, 5.2, 5, 5], [0, 5.6, 6.4, 3.6, 3.6, 3.6]], {density: 0.95, flow: -1, ring: 1, choose: mane(true), flat: 0.3});

  // the head
  const head = joint(neckHigh, [0, 4.8, 5.4]);
  const skull = clothe(head, asStations(SKULL), {
    density: 2.3, flow: -1, ring: 0, flat: 0.1, around: 34, steps: 6, material: buildHide(live, 0.18),
    choose: (p, n) => {
      if (p.z > 18.6 || (n.y < -0.55 && p.z > 0.5) || p.distanceTo(EYE_AT(Math.sign(p.x) || 1)) < 1.6) return null;
      if (p.z > 8) return random() < 0.8 ? blade(mix(1.5, 0.7, smooth(9, 17, p.z)), 0.17) : null;
      // the ruff at the cheeks, long and down and back
      if (p.z < 4.5 && n.y < 0.2) return blade(3.9, 0.18);
      return blade(p.z > 5.5 ? 1.7 : 3, 0.2);
    },
  });
  // the brows stand over the eyes
  for (const side of [-1, 1]) {
    clothe(head, [[side * 0.75, 1.7, 10.7, 0.28, 0.3, 0.3], [side * 2.35, 2.65, 9.45, 0.8, 0.75, 0.55], [side * 4.0, 3.4, 7.7, 0.95, 0.85, 0.6], [side * 5.1, 3.4, 4.8, 0.5, 0.5, 0.5]], {density: 1.6, flow: 1, ring: 0, choose: () => blade(1.9, 0.15), flat: 0.12, around: 12});
  }

  // eyes: slanting, deep under the brow, glowing
  const eyeMaterial = new THREE.ShaderMaterial({
    uniforms: live,
    vertexShader: "varying vec3 vAt, vN, vSeen; void main() { vAt = position; vN = normalize(normalMatrix * normal); vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float beat, glow, loud; uniform vec3 toneB; varying vec3 vAt, vN, vSeen;
      void main() {
        vec3 d = normalize(vAt);
        float r = length(d.xy - vec2(0.0, 0.0));
        vec3 colour = mix(vec3(1.0, 0.62, 0.04), toneB, loud * 0.7) * (1.5 + 1.1 * glow + 0.6 * beat) * (1.0 - 0.55 * smoothstep(0.35, 0.95, r));
        colour = mix(vec3(0.02, 0.01, 0.01), colour, smoothstep(0.13, 0.2, length(d.xy * vec2(1.7, 0.9))) + step(d.z, 0.0));
        colour += pow(max(0.0, dot(reflect(-normalize(vSeen), normalize(vN)), normalize(vec3(-0.4, 0.6, 0.7)))), 60.0) * 1.2;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const rimStuff = new THREE.MeshStandardMaterial({color: 0x07070c, roughness: 0.25, metalness: 0.2});
  for (const side of [-1, 1]) {
    const eye = joint(head, EYE_AT(side).toArray());
    // set forward, the outer corner high
    eye.rotation.set(0, side * 0.42, side * 0.42, "YZX");
    solid(eye, new THREE.SphereGeometry(1, 30, 22).scale(1.05, 0.5, 0.62), eyeMaterial);
    for (const [y, turn] of [[0.5, 0], [-0.5, Math.PI]]) {
      const lid = solid(eye, new THREE.TorusGeometry(1.08, 0.2, 8, 28, Math.PI).scale(1, 0.5, 1), rimStuff);
      lid.position.set(0, y * 0.1, 0.48);
      lid.rotation.z = turn;
    }
    // the black line from the inner corner down the muzzle
    solid(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(side * 1.8, 1.0, 9.35), new THREE.Vector3(side * 1.75, 0.35, 10.4), new THREE.Vector3(side * 2.1, -0.4, 11.4)]), 14, 0.14, 6), rimStuff);
  }

  // the nose: broad, wet, with two nostrils
  const wet = new THREE.MeshPhysicalMaterial({color: 0x0b0b12, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.9});
  const noseShape = new THREE.SphereGeometry(1, 36, 24);
  {
    const p = noseShape.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const hole = z > 0 ? Math.exp(-((Math.abs(x) - 0.55) ** 2 + (y + 0.05) ** 2) / 0.04) * 0.45 : 0;
      p.setXYZ(i, x * 1.35 * (1 - 0.3 * Math.max(0, -y)), y * 0.95, (z - hole) * 1.05);
    }
    noseShape.computeVertexNormals();
  }
  solid(head, noseShape, wet).position.set(0, -0.35, 19.55);

  // ears: cupped, pointed, they turn
  const ears = [-1, 1].map((side) => {
    const ear = joint(head, [side * 4.1, 3.7, 0.6]);
    const shape = new THREE.ConeGeometry(3.4, 8.2, 20, 8, true).translate(0, 4.1, 0);
    const p = shape.attributes.position;
    for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) > 0 ? -p.getZ(i) * 0.25 : p.getZ(i) * 0.55);
    shape.computeVertexNormals();
    solid(ear, shape, hide).material.side = THREE.DoubleSide;
    for (const edge of [-1, 1]) for (let k = 0; k < 9; k += 1) {
      const share = k / 9;
      addFur(ear, [[{matrix: new THREE.Matrix4().compose(new THREE.Vector3(edge * 3.4 * (1 - share), share * 8.2, -0.1),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0, -edge * 0.12)), new THREE.Vector3(0.75, 2.4 - share, 0.75)), ring: 0, kind: k % 3 ? 0.2 : 0.9}], [], [], []]);
    }
    return {ear, side};
  });

  // the upper jaw's inside, its teeth and lips
  const gum = buildFlesh(live, 0x57182c, 0.4, 0.6);
  const palate = buildFlesh(live, 0x6a2038, 0.45, 1, {vertexColors: true});
  const lipStuff = new THREE.MeshPhysicalMaterial({color: 0x0a070d, roughness: 0.35, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.2});
  const ivory = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.22, metalness: 0, emissive: 0x17130f, clearcoat: 1, clearcoatRoughness: 0.06});
  head.add(ribbed(SKULL, (z) => sizeOf(SKULL, z, 1) - sizeOf(SKULL, z, 4) - 0.1, -0.5, palate));
  head.add(lipLine(SKULL, skull, -0.76, lipStuff, 0.24));
  // teeth: `way` -1 they hang from above, 1 they stand on the jaw; each in its own bulb of gum
  const addTeeth = (parent, table, form, way) => {
    const onRow = (side, z) => onForm(table, form, z, side > 0 ? way * 1.08 : Math.PI - way * 1.08);
    const add = (side, at, long, thick, bend, lean) => {
      const one = fang(long, thick, bend, ivory);
      one.position.copy(at).y -= way * 0.25;
      // the points curve back, and the canines splay a little outward
      one.rotation.set(way < 0 ? Math.PI : 0, 0, side * way * -lean);
      // turned over, its bend would point forward: mirrored back
      if (way < 0) one.scale.z = -1;
      one.castShadow = true;
      parent.add(one);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(thick * 0.9, thick * 1.1, thick * 1.2), gum);
      bulb.position.copy(at);
      parent.add(bulb);
    };
    for (const side of [-1, 1]) {
      // the two canines, the longest, and a smaller one behind each
      add(side, onRow(side, way < 0 ? 16.9 : 17.8), way < 0 ? 2.8 : 2.2, way < 0 ? 0.56 : 0.46, 0.34, 0.2);
      [14.4, 12.6, 10.8, 9.0, 7.2].forEach((z, i) => add(side, onRow(side, z), [0.6, 0.95, 1.35, 1.05, 0.7][i] * (way < 0 ? 1.1 : 0.9), [0.28, 0.34, 0.45, 0.38, 0.3][i], 0.34, 0.03));
      const tip = table.at(-1)[0];
      [0.22, 0.6, 0.98].forEach((x, i) => add(side, new THREE.Vector3(side * x * (way < 0 ? 0.95 : 0.75), sizeOf(table, tip - 1.1, 1) + way * sizeOf(table, tip - 1.1, way < 0 ? 4 : 3) * 0.72, tip - 0.75 - i * 0.3),
        0.62 + i * 0.16, 0.17, 0.2, 0.05));
    }
    // the gums they stand in
    for (const side of [-1, 1]) {
      const points = [3, 6, 9, 12, 15, 17.8].map((z) => onRow(side, z));
      parent.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, 0.2, 8), gum));
    }
  };
  addTeeth(head, SKULL, skull, -1);

  // the lower jaw
  const jaw = joint(head, HINGE.toArray());
  const low = joint(jaw, HINGE.clone().negate().toArray());
  const chin = clothe(low, asStations(JAW), {density: 3.6, flow: -1, ring: 0, flat: 0.1, material: buildHide(live, 0.18), choose: (p, n) => (n.y > 0.25 || p.z > 17.4 ? null : blade(p.z < 5 ? 2.7 : p.z < 11 ? 1.4 : 0.9, 0.18))});
  low.add(ribbed(JAW, (z) => sizeOf(JAW, z, 1) + sizeOf(JAW, z, 3) + 0.04, 0.05, buildFlesh(live, 0x4c152a, 0.35, 0.6, {vertexColors: true}, 0.3)));
  low.add(lipLine(JAW, chin, 0.95, lipStuff, 0.3));
  addTeeth(low, JAW, chin, 1);
  const tongueStuff = buildFlesh(live, 0xb8516a, 0.3, 0.3, {}, 0);
  clothe(low, [[0, -3.5, 1.2, 1.5, 0.7, 0.6], [0, -2.75, 5.5, 1.05, 0.55, 0.4], [0, -2.7, 10, 0.75, 0.42, 0.3], [0, -2.75, 13.8, 0.62, 0.34, 0.28], [0, -2.6, 16, 0.5, 0.24, 0.2], [0, -2.15, 17.3, 0.2, 0.12, 0.12]], {density: 0, material: tongueStuff, steps: 8});

  // the cheeks: skin from the upper lip to the lower one, from the hinge to the corner of the mouth; it stretches as he opens
  const turnedDown = (at, angle) => {
    const y = at.y - HINGE.y, z = at.z - HINGE.z, c = Math.cos(angle), s = Math.sin(angle);
    return new THREE.Vector3(at.x, HINGE.y + y * c - z * s, HINGE.z + y * s + z * c);
  };
  const CHEEK = 10, SPAN = 6;
  const cheeks = [-1, 1].map((side) => {
    const upper = [], lower = [];
    for (let i = 0; i <= CHEEK; i += 1) {
      const z = mix(1.0, 9.2, i / CHEEK);
      upper.push(onForm(SKULL, skull, z, side > 0 ? -0.72 : Math.PI + 0.72));
      lower.push(onForm(JAW, chin, z, side > 0 ? 0.72 : Math.PI - 0.72));
    }
    const geometry = new THREE.PlaneGeometry(1, 1, CHEEK, SPAN);
    solid(head, geometry, hide).material.side = THREE.DoubleSide;
    return {side, upper, lower, geometry};
  });
  // the strings of spit between the jaws
  const spitStuff = new THREE.MeshPhysicalMaterial({color: 0xcfd8ee, roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.42, depthWrite: false, emissive: 0x20242c});
  const strings = [[-1.15, 16.2, -0.95, 16.6, 0.12], [1.2, 15.6, 0.8, 14.8, 0.09], [-1.3, 11.6, -1.05, 11, 0.1], [1.5, 9.2, 1.25, 9.8, 0.08], [0.5, 7, -0.2, 8.4, 0.11], [1.05, 17.4, 0.9, 17.9, 0.07]].map(([x, z, lx, lz, thick], i) => {
    const geometry = new THREE.CylinderGeometry(1, 1, 1, 6, 16, true);
    const mesh = new THREE.Mesh(geometry, spitStuff);
    mesh.frustumCulled = false;
    mesh.userData.skip = true;
    head.add(mesh);
    return {mesh, geometry, base: geometry.attributes.position.array.slice(), thick, phase: i * 1.9,
            from: new THREE.Vector3(x, sizeOf(SKULL, z, 1) - sizeOf(SKULL, z, 4) * 0.95, z), to: new THREE.Vector3(lx, sizeOf(JAW, lz, 1) + sizeOf(JAW, lz, 3) * 0.95, lz)};
  });
  function openMouth(angle) {
    for (const {side, upper, lower, geometry} of cheeks) {
      const p = geometry.attributes.position;
      let n = 0;
      for (let row = 0; row <= SPAN; row += 1) for (let i = 0; i <= CHEEK; i += 1, n += 1) {
        const share = row / SPAN, along = i / CHEEK;
        const at = turnedDown(lower[i], angle).lerp(upper[i], 1 - share);
        const slack = Math.sin(share * Math.PI);
        at.x += side * slack * (0.35 - along * 0.2);
        // the front of the cheek hangs back in a curve toward the corner of the mouth
        at.z -= slack * along * along * (0.5 + angle * 5.5);
        p.setXYZ(n, at.x, at.y, at.z);
      }
      p.needsUpdate = true;
      geometry.computeVertexNormals();
    }
    for (const {mesh, geometry, base, thick, phase, from, to} of strings) {
      mesh.visible = angle > 0.12;
      const end = turnedDown(to, angle), p = geometry.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        const share = base[i * 3 + 1] + 0.5, sag = Math.sin(share * Math.PI);
        const radius = thick * (0.3 + 2.2 * Math.abs(share - 0.5) ** 2 + 0.5 * Math.max(0, Math.sin(share * 17 + phase)) ** 12);
        p.setXYZ(i, mix(from.x, end.x, share) + base[i * 3] * radius + sag * Math.sin(phase) * 0.3, mix(from.y, end.y, share) - sag * 0.55, mix(from.z, end.z, share) + base[i * 3 + 2] * radius);
      }
      p.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  }

  // the throat: from the mouth's corners back into the dark, round folds, open as far as the jaw is
  const THROAT_ROWS = 26, THROAT_AROUND = 40;
  const throatGeometry = new THREE.PlaneGeometry(1, 1, THROAT_AROUND, THROAT_ROWS);
  const throatStuff = buildFlesh(live, 0x431024, 0.65, 1.6);
  const throat = solid(head, throatGeometry, throatStuff);
  throat.castShadow = throat.receiveShadow = false;
  function openThroat(angle) {
    const p = throatGeometry.attributes.position;
    const c = Math.cos(angle), s = Math.sin(angle);
    const floor = HINGE.y - 0.45 * c - (4.2 - HINGE.z) * s;
    let i = 0;
    for (let row = 0; row <= THROAT_ROWS; row += 1) for (let k = 0; k <= THROAT_AROUND; k += 1, i += 1) {
      const share = row / THROAT_ROWS, front = smooth(0.35, 1, share);
      const turn = (k / THROAT_AROUND) * Math.PI * 2;
      const fold = 1 - 0.16 * (1 - front) * (0.5 + 0.5 * Math.sin(share * 34 + Math.sin(turn * 3) * 0.7)) ** 3 - 0.06 * Math.sin(turn * 9) * (1 - front);
      const top = mix(-1.4, -2.72, front), bottom = mix(-4.6, floor, front);
      const middle = (top + bottom) / 2, half = (top - bottom) / 2;
      const wide = mix(1.2, 2.7, smooth(0.1, 0.8, share));
      p.setXYZ(i, Math.cos(turn) * wide * fold, middle + Math.sin(turn) * half * fold, mix(-8, 4.2, share));
    }
    p.needsUpdate = true;
    throatGeometry.computeVertexNormals();
  }

  const ice = buildIce(live, random);
  head.add(ice.group);

  // legs: shoulder, elbow and wrist in front, hip, knee and hock behind, with paws and claws
  const claw = new THREE.MeshStandardMaterial({color: 0x0c0d14, roughness: 0.25, metalness: 0.7});
  const paw = (parent) => {
    clothe(parent, [[0, 0.6, -1.4, 2.2, 1.3, 1.3], [0, -0.3, 1, 2.8, 1.8, 1.4], [0, -0.6, 3, 2.3, 1.2, 0.9]], {density: 0.8, flow: 1, ring: 6, choose: () => blade(1.5, 0.22), flat: 0.1});
    for (const x of [-1.6, -0.55, 0.55, 1.6]) {
      clothe(parent, [[x, -0.2, 1.8, 0.62, 0.6, 0.55], [x * 1.12, -0.55, 3.9, 0.66, 0.62, 0.5], [x * 1.15, -0.85, 4.6, 0.3, 0.3, 0.25]], {density: 0, around: 12});
      const nail = tooth(1.7, 0.34, claw);
      nail.position.set(x * 1.15, -0.7, 4.5);
      nail.rotation.x = 1.9;
      parent.add(nail);
    }
  };
  const legFur = (long, ring) => ({density: 0.6, flow: 1, ring, flat: 0.12, choose: (p, n) => blade(n.z < -0.4 ? long * 1.7 : long, 0.2)});
  const front = [-1, 1].map((side) => {
    const shoulder = joint(body, [side * 6.6, 29.5, 8]);
    clothe(shoulder, [[0, 3, 1, 2.4, 3, 3], [0, -1, -0.4, 3.4, 3.6, 3.8], [0, -10.5, -2.6, 2.0, 2.1, 2.4]], legFur(3.6, 4));
    const elbow = joint(shoulder, [side * 0.1, -10.5, -2.6]);
    clothe(elbow, [[0, 0.6, 0, 2.1, 2.3, 2.6], [0, -5, 0.6, 1.55, 1.7, 1.8], [0, -13.4, 1.4, 1.45, 1.5, 1.5], [0, -15, 1.9, 1.5, 1.4, 1.4]], legFur(2.6, 5));
    const wrist = joint(elbow, [0, -15.2, 2]);
    wrist.position.y = -16;
    paw(wrist);
    return {side, shoulder, elbow, wrist};
  });
  const hind = [-1, 1].map((side) => {
    const hip = joint(body, [side * 5.8, 29.5, -18]);
    clothe(hip, [[0, 3, -1, 2.6, 3, 3], [0, -2, 1, 4.0, 4.8, 4.6], [0, -10.5, 5, 2.2, 2.4, 2.4]], legFur(4, 6));
    const knee = joint(hip, [side * 0.2, -10.5, 5]);
    clothe(knee, [[0, 0.4, 0, 2.3, 2.4, 2.4], [0, -5, -3.4, 1.5, 1.7, 1.9], [0, -10, -6.4, 1.2, 1.4, 1.6]], legFur(2.8, 6));
    const hock = joint(knee, [0, -10, -6.4]);
    clothe(hock, [[0, 0.3, 0, 1.3, 1.6, 1.6], [0, -4, 0.8, 1.2, 1.3, 1.3], [0, -7.4, 1.8, 1.4, 1.4, 1.4]], legFur(2, 6));
    const foot = joint(hock, [0, -7.8, 2]);
    paw(foot);
    return {side, hip, knee, hock, foot};
  });

  // the brush of a tail, four joints
  const tail = [];
  let parent = joint(body, [0, 31, -23.5]);
  for (let k = 0; k < 4; k += 1) {
    const here = parent;
    const wide = [2.6, 3.4, 3.2, 2.2][k], after = [3.4, 3.2, 2.2, 0.5][k];
    clothe(here, [[0, 0, 0.8, wide, wide, wide], [0, 0, -3, (wide + after) / 2 + 0.4, (wide + after) / 2 + 0.4, (wide + after) / 2 + 0.4], [0, 0, -6.6, after, after, after]], {density: 1, flow: 1, ring: 7, flat: 0.28, choose: () => blade([5, 6.6, 7, 6][k], 0.2)});
    tail.push(here);
    parent = joint(here, [0, 0, -6]);
  }

  let shownJaw = -1;
  return {group, body, head, live, joints: {neckLow, jaw, front, hind, tail},
    unbaked: [ice.group, throat],                // what the pack goes without
    // `howl` 0 to 1 throws the head back, `lie` 0 to 1 lays him down, `jaw` 0 to 1, `yaw` turns neck and head, `step` the phase of his
    // walk and `stride` how much of it, `raise` the eight rings of fur, `shake` the mane
    show({t, howl, lie, jaw: open, yaw, step, stride, shake, raise, glow, bass, wake, cracks, burst}) {
      live.glow.value = glow;
      live.bass.value = bass;
      live.wake.value = wake;
      live.shake.value = shake;
      for (let i = 0; i < RINGS_OF_FUR; i += 1) live.raise.value[i] = raise[i];
      const breath = Math.sin(t * 2.1) * 0.012;
      body.position.y = -15.5 * lie;
      body.rotation.x = -howl * 0.06;
      const wag = Math.sin(t * 31) * shake;
      // lying, he holds his head up over his paws
      neckLow.rotation.set(-0.24 * lie - 0.29 * howl + breath, yaw * 0.34, wag * 0.14, "YXZ");
      neckHigh.rotation.set(-0.08 * lie - 0.25 * howl, yaw * 0.33, wag * 0.2, "YXZ");
      head.rotation.set(0.3 * lie - 0.4 * howl - breath, yaw * 0.33, wag * 0.3 + Math.sin(t * 0.7) * 0.02, "YXZ");
      jaw.rotation.x = open * OPEN_MOST;
      // rebuilt on every change of the jaw, so that a moment looks the same whatever was drawn before it
      if (open !== shownJaw) { shownJaw = open; openThroat(open * OPEN_MOST); openMouth(open * OPEN_MOST); }
      throat.visible = open > 0.04;
      for (const {ear, side} of ears) ear.rotation.set(-0.1 + howl * 0.55 - open * 0.05 + Math.max(0, Math.sin(t * 1.7 + side * 2)) ** 8 * 0.3, side * (0.35 + Math.sin(t * 0.9 + side) * 0.2), -side * 0.3);
      for (const {side, shoulder, elbow, wrist} of front) {
        const swing = Math.sin(step + (side > 0 ? 0 : Math.PI)) * stride;
        const up = Math.max(0, Math.cos(step + (side > 0 ? 0 : Math.PI))) * stride;
        shoulder.rotation.x = -swing * 0.3 + lie * 0.75;
        elbow.rotation.x = -up * 0.35 - lie * 2.25;
        wrist.rotation.x = swing * 0.2 + up * 0.7 + lie * 1.5;
      }
      for (const {side, hip, knee, hock, foot} of hind) {
        const swing = Math.sin(step + (side > 0 ? Math.PI : 0)) * stride;
        const up = Math.max(0, Math.cos(step + (side > 0 ? Math.PI : 0))) * stride;
        hip.rotation.x = -swing * 0.26 - lie * 0.85;
        knee.rotation.x = up * 0.4 + lie * 1.45;
        hock.rotation.x = -up * 0.4 - lie * 1.55;
        foot.rotation.x = swing * 0.26 + lie * 0.95;
      }
      tail.forEach((part, k) => part.rotation.set(k ? 0.04 + howl * 0.05 - lie * 0.05 : -0.75 + howl * 0.25 + lie * 0.5, Math.sin(t * 1.6 - k * 0.8) * (0.09 + howl * 0.06) + lie * 0.38, 0));
      ice.show(t, cracks, burst);
    },
  };
}
