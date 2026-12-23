// The metal the beast of "Devour" is built from: armour plates lofted over a form, saw blades, excavator teeth, pistons, gears, chains, and the
// material that makes them read as worn steel and chipped paint. Every part is gathered into one mesh per moving piece of the body.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {clamp, mix} from "./song.js";

export const UP = new THREE.Vector3(0, 1, 0);

// colour and whether it is paint (1) or bare metal (0)
export const TONES = {
  steel: [0x9aa3ad, 0], bright: [0xd3dbe2, 0], iron: [0x565d66, 0], dark: [0x23262c, 0], brass: [0xa07a3c, 0], rubber: [0x101012, 1],
  red: [0x8e1d12, 1], yellow: [0xc88f14, 1], blue: [0x1b4670, 1], cream: [0xb8b39c, 1], green: [0x33513f, 1], orange: [0xb4500f, 1], rust: [0x5a2a14, 1],
};
const PLATES = ["steel", "steel", "steel", "iron", "iron", "iron", "iron", "dark", "bright", "red", "yellow", "blue", "cream", "green", "steel", "iron"];
export const pickPlate = (random) => PLATES[Math.floor(random() * PLATES.length)];

const colour = new THREE.Color();

// One shared material for the whole beast and its trophies. `uniforms.seam` lights the gaps between the plates, `uniforms.seamColour` says how
export function buildMetalMaterial(uniforms) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, metalness: 0.8, roughness: 0.4});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.uniforms.rimColour ??= {value: new THREE.Color(0, 0, 0)};   // a line of light along the outline: set for the legs
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
      attribute float aPaint, aEdge; varying float vPaint, vEdge; varying vec3 vWear;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
      vPaint = aPaint; vEdge = aEdge; vWear = position;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform float seam; uniform vec3 seamColour, rimColour;
      varying float vPaint, vEdge; varying vec3 vWear;
      float wh(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float wn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(wh(i), wh(i + vec3(1, 0, 0)), f.x), mix(wh(i + vec3(0, 1, 0)), wh(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(wh(i + vec3(0, 0, 1)), wh(i + vec3(1, 0, 1)), f.x), mix(wh(i + vec3(0, 1, 1)), wh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      float broad = wn(vWear * 1.1) * 0.6 + wn(vWear * 2.9) * 0.4;
      float fine = wn(vWear * 9.0);
      float chip = vPaint * smoothstep(0.62, 0.66, broad * 0.75 + fine * 0.25);                 // paint worn through to the steel
      float rust = smoothstep(0.66, 0.8, wn(vWear * 0.8 + 17.0) * 0.7 + fine * 0.3) * (1.0 - chip);
      float scratch = smoothstep(0.86, 0.97, wn(vec3(vWear.x * 2.0, vWear.y * 26.0, vWear.z * 2.0) + wn(vWear * 0.7) * 6.0));
      float streak = smoothstep(0.5, 0.9, wn(vec3(vWear.x * 5.0, vWear.y * 0.5, vWear.z * 5.0)));   // dirt that ran down
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.44, 0.47), chip);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.055, 0.018), rust * 0.75);
      diffuseColor.rgb *= (0.72 + broad * 0.55) * (1.0 - streak * 0.28);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.77, 0.8), scratch * 0.5 * (1.0 - rust));
      float wearPaint = vPaint * (1.0 - chip), wearRust = rust, wearScratch = scratch;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      roughnessFactor = clamp(mix(0.3, 0.46, wearPaint) + wearRust * 0.4 - wearScratch * 0.15 + (fine - 0.5) * 0.14 + (broad - 0.5) * 0.2, 0.12, 0.95);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
      metalnessFactor = clamp(mix(0.92, 0.28, wearPaint) - wearRust * 0.6, 0.0, 1.0);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      totalEmissiveRadiance += seamColour * seam * vEdge * (0.7 + 0.6 * wn(vWear * 2.0));
      float grazing = 1.0 - abs(dot(normalize(normal + vec3(1e-6)), normalize(vViewPosition)));
      totalEmissiveRadiance += rimColour * pow(grazing, 2.2) * (0.6 + 0.8 * wn(vWear * 3.0));`);
  };
  material.customProgramCacheKey = () => "maw-metal";
  material.side = THREE.DoubleSide;

  return material;
}

// Gathers geometries with their colours; `finish` merges them into one mesh
export function buildPile() {
  const list = [];
  const add = (geometry, tone, {at, turn, size, matrix, edge = 0, shade = 1} = {}) => {
    const one = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(one.attributes)) if (!["position", "normal", "aEdge"].includes(name)) one.deleteAttribute(name);
    if (matrix) one.applyMatrix4(matrix);
    else if (at || turn || size) {
      one.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(turn ?? [0, 0, 0]))),
        new THREE.Vector3(...(typeof size === "number" ? [size, size, size] : size ?? [1, 1, 1]))));
    }
    const [hex, paint] = TONES[tone];
    const count = one.attributes.position.count;
    const colours = new Float32Array(count * 3);
    colour.set(hex).multiplyScalar(shade);
    for (let i = 0; i < count; i += 1) colours.set([colour.r, colour.g, colour.b], i * 3);
    one.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    one.setAttribute("aPaint", new THREE.BufferAttribute(new Float32Array(count).fill(paint), 1));
    if (!one.attributes.aEdge) one.setAttribute("aEdge", new THREE.BufferAttribute(new Float32Array(count).fill(edge), 1));
    list.push(one);
  };
  const finish = (material, {shadow = true} = {}) => {
    const mesh = new THREE.Mesh(list.length ? mergeGeometries(list) : new THREE.BufferGeometry(), material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    mesh.frustumCulled = false;
    return mesh;
  };

  return {add, finish};
}

// A plate lying on a form. `surface(u, v, into)` gives a point of the form; the plate covers u0..u1 and v0..v1, stands `lift` above it and is
// `thick`; `tilt` raises its far end so plates overlap like scales. Its side walls carry aEdge 1, the gaps that light up in the last scenes
export function buildPlate(surface, u0, u1, v0, v1, {thick = 0.16, lift = 0, tilt = 0, nu = 5, nv = 5, out = 1} = {}) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3();
  const inner = [], outer = [];
  for (let i = 0; i <= nu; i += 1) {
    for (let j = 0; j <= nv; j += 1) {
      const u = mix(u0, u1, i / nu), v = mix(v0, v1, j / nv);
      surface(u + 0.01, v, a); surface(u - 0.01, v, b); surface(u, v + 0.01, c); surface(u, v - 0.01, d);
      n.crossVectors(a.sub(b), c.sub(d)).normalize().multiplyScalar(out);
      if (!Number.isFinite(n.x)) n.set(0, 1, 0);
      const p = surface(u, v, new THREE.Vector3());
      const high = lift + tilt * (i / nu);
      const rim = i === 0 || i === nu || j === 0 || j === nv ? 0.55 : 1;        // the plate's edge is turned down a little
      inner.push(p.clone().addScaledVector(n, high));
      outer.push(p.addScaledVector(n, high + thick * rim));
    }
  }
  const position = [], edge = [];
  const at = (i, j) => i * (nv + 1) + j;
  const quad = (p, q, r, s, value) => {
    for (const point of [p, q, r, p, r, s]) {
      position.push(point.x, point.y, point.z);
      edge.push(value);
    }
  };
  const smoothCount = nu * nv * 6;
  for (let i = 0; i < nu; i += 1) for (let j = 0; j < nv; j += 1) quad(outer[at(i, j)], outer[at(i + 1, j)], outer[at(i + 1, j + 1)], outer[at(i, j + 1)], 0);
  for (let i = 0; i < nu; i += 1) {
    quad(inner[at(i, 0)], inner[at(i + 1, 0)], outer[at(i + 1, 0)], outer[at(i, 0)], 1);
    quad(outer[at(i, nv)], outer[at(i + 1, nv)], inner[at(i + 1, nv)], inner[at(i, nv)], 1);
  }
  for (let j = 0; j < nv; j += 1) {
    quad(outer[at(0, j)], outer[at(0, j + 1)], inner[at(0, j + 1)], inner[at(0, j)], 1);
    quad(inner[at(nu, j)], inner[at(nu, j + 1)], outer[at(nu, j + 1)], outer[at(nu, j)], 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  // smooth across the outer face, so the plate reads as one bent sheet
  const normal = geometry.attributes.normal;
  const sum = new Map();
  const key = (i) => `${position[i * 3].toFixed(4)} ${position[i * 3 + 1].toFixed(4)} ${position[i * 3 + 2].toFixed(4)}`;
  for (let i = 0; i < smoothCount; i += 1) {
    const k = key(i);
    if (!sum.has(k)) sum.set(k, new THREE.Vector3());
    sum.get(k).add(n.fromBufferAttribute(normal, i));
  }
  for (let i = 0; i < smoothCount; i += 1) {
    n.copy(sum.get(key(i))).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  geometry.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));

  return geometry;
}

// A form given by cross sections along z: {z, w: half width, y: middle height, top, bot}. `surface(z, angle)`: angle 0 is +x, a quarter turn is up
export function buildForm(sectionList, square = 0.78) {
  const read = (z, name) => {
    let i = 0;
    while (i < sectionList.length - 2 && z > sectionList[i + 1].z) i += 1;
    const p0 = sectionList[Math.max(0, i - 1)], p1 = sectionList[i], p2 = sectionList[i + 1], p3 = sectionList[Math.min(sectionList.length - 1, i + 2)];
    const t = clamp((z - p1.z) / (p2.z - p1.z));
    const t2 = t * t, t3 = t2 * t;
    const value = 0.5 * (2 * p1[name] + (p2[name] - p0[name]) * t + (2 * p0[name] - 5 * p1[name] + 4 * p2[name] - p3[name]) * t2 + (3 * p1[name] - p0[name] - 3 * p2[name] + p3[name]) * t3);
    return name === "y" ? value : Math.max(0.02, value);
  };
  const power = (value) => Math.sign(value) * Math.abs(value) ** square;
  const surface = (z, angle, into) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    return into.set(read(z, "w") * power(c), read(z, "y") + (s > 0 ? read(z, "top") : read(z, "bot")) * power(s), z);
  };

  return {read, surface, from: sectionList[0].z, to: sectionList.at(-1).z};
}

// Covers a form with overlapping plates of scrap: `rows` along z, `around` over the angles a0..a1
export function addScrapSkin(pile, form, random, {z0 = form.from, z1 = form.to, a0 = 0, a1 = Math.PI * 2, rows = 6, around = 8, thick = 0.18, lift = 0.02, tone, bolts = true, skip} = {}) {
  const step = (z1 - z0) / rows;
  const turn = (a1 - a0) / around;
  const bolt = new THREE.CylinderGeometry(0.07, 0.085, 0.07, 6);
  const point = new THREE.Vector3();
  for (let row = 0; row < rows; row += 1) {
    const shift = (row % 2) * 0.5 * turn;
    for (let column = 0; column < around; column += 1) {
      const u0 = z0 + row * step - step * (0.12 + random() * 0.18);
      const u1 = z0 + (row + 1) * step + step * (random() * 0.14);
      const v0 = a0 + column * turn + shift + turn * (random() * 0.08);
      const v1 = Math.min(a1 + turn * 0.3, v0 + turn * (0.92 + random() * 0.22));
      const chosen = tone?.(row, column) ?? pickPlate(random);
      if (skip?.((u0 + u1) / 2, (v0 + v1) / 2)) continue;
      const own = lift + random() * 0.12;
      pile.add(buildPlate(form.surface, Math.max(form.from, u0), Math.min(form.to, u1), v0, v1, {thick: thick * (0.75 + random() * 0.6), lift: own, tilt: 0.14 + random() * 0.1}), chosen, {shade: 0.8 + random() * 0.4});
      if (bolts) {
        for (const [a, b] of [[0.14, 0.18], [0.14, 0.82]]) {
          form.surface(clamp(mix(u0, u1, a), form.from, form.to), mix(v0, v1, b), point);
          const middle = new THREE.Vector3(0, form.read(point.z, "y"), point.z);
          const outward = point.clone().sub(middle).normalize();
          point.addScaledVector(outward, own + thick * 0.8);
          pile.add(bolt, "iron", {matrix: new THREE.Matrix4().compose(point, new THREE.Quaternion().setFromUnitVectors(UP, outward), new THREE.Vector3(1, 1, 1))});
        }
      }
    }
  }
}

// A disc of a circular saw: `teeth` hooked teeth, a hub, four slots
export function buildSaw(radius, {teeth = 18, deep = 0.2, thick = 0.14} = {}) {
  const shape = new THREE.Shape();
  for (let k = 0; k < teeth; k += 1) {
    const at = (k / teeth) * Math.PI * 2;
    const next = ((k + 1) / teeth) * Math.PI * 2;
    const tip = [Math.cos(at + 0.04) * radius, Math.sin(at + 0.04) * radius];
    if (!k) shape.moveTo(...tip); else shape.lineTo(...tip);
    shape.quadraticCurveTo(Math.cos(at + 0.1) * radius * (1 - deep * 1.4), Math.sin(at + 0.1) * radius * (1 - deep * 1.4),
      Math.cos(next - 0.12) * radius * (1 - deep), Math.sin(next - 0.12) * radius * (1 - deep));
    shape.lineTo(Math.cos(next + 0.04) * radius, Math.sin(next + 0.04) * radius);
  }
  const hole = new THREE.Path().absarc(0, 0, radius * 0.14, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  for (let k = 0; k < 4; k += 1) {
    const at = (k / 4) * Math.PI * 2 + 0.4;
    shape.holes.push(new THREE.Path().absarc(Math.cos(at) * radius * 0.47, Math.sin(at) * radius * 0.47, radius * 0.13, 0, Math.PI * 2, true));
  }

  return new THREE.ExtrudeGeometry(shape, {depth: thick, bevelEnabled: true, bevelThickness: thick * 0.3, bevelSize: radius * 0.02, bevelSegments: 1, curveSegments: 4}).translate(0, 0, -thick / 2);
}

export function buildGear(radius, thick, teeth = 14) {
  const shape = new THREE.Shape();
  for (let k = 0; k < teeth * 4; k += 1) {
    const at = (k / (teeth * 4)) * Math.PI * 2;
    const far = radius * (k % 4 < 2 ? 1 : 0.84);
    if (!k) shape.moveTo(Math.cos(at) * far, Math.sin(at) * far); else shape.lineTo(Math.cos(at) * far, Math.sin(at) * far);
  }
  shape.holes.push(new THREE.Path().absarc(0, 0, radius * 0.3, 0, Math.PI * 2, true));

  return new THREE.ExtrudeGeometry(shape, {depth: thick, bevelEnabled: true, bevelThickness: thick * 0.15, bevelSize: radius * 0.03, bevelSegments: 1}).translate(0, 0, -thick / 2);
}

// A tooth of an excavator bucket: points to +y, hooks toward +z, flat from side to side
export function buildTooth(long, wide, {hook = 0.35, flat = 0.6, sides = 8, steps = 6} = {}) {
  const position = [];
  const ring = (i) => {
    const s = i / steps;
    const radius = wide * (1 - s ** 1.6 * 0.97);
    return Array.from({length: sides}, (_, j) => {
      const at = (j / sides) * Math.PI * 2 + Math.PI / 4;
      return new THREE.Vector3(Math.cos(at) * radius * flat, s * long, Math.sin(at) * radius + hook * long * s * s);
    });
  };
  for (let i = 0; i < steps; i += 1) {
    const low = ring(i), high = ring(i + 1);
    for (let j = 0; j < sides; j += 1) {
      const k = (j + 1) % sides;
      for (const p of [low[j], high[j], high[k], low[j], high[k], low[k]]) position.push(p.x, p.y, p.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();

  return geometry;
}

const between = new THREE.Vector3();
const middle = new THREE.Vector3();
const turn = new THREE.Quaternion();

// The matrix that lays a part of unit length along y from `one` to `two`
export function span(one, two, wide = 1, deep = wide, long = true) {
  between.subVectors(two, one);
  const far = between.length() || 1e-6;
  turn.setFromUnitVectors(UP, between.divideScalar(far));
  return new THREE.Matrix4().compose(middle.addVectors(one, two).multiplyScalar(0.5), turn, new THREE.Vector3(wide, long ? far : 1, deep));
}

const rodShape = new THREE.CylinderGeometry(1, 1, 1, 10);
const vec = (p) => (p.isVector3 ? p : new THREE.Vector3(...p));

export function addRod(pile, one, two, radius, tone, more = {}) {
  pile.add(rodShape, tone, {matrix: span(vec(one), vec(two), radius), ...more});
}

// A hydraulic ram: a thick dark sleeve, a bright thinner piston, an eye at each end
export function addRam(pile, one, two, radius) {
  const a = vec(one), b = vec(two);
  const half = a.clone().lerp(b, 0.55);
  addRod(pile, a, half, radius, "dark");
  addRod(pile, half, b, radius * 0.55, "bright");
  addRod(pile, a.clone().lerp(b, 0.5), a.clone().lerp(b, 0.58), radius * 1.25, "brass");
  const eye = new THREE.SphereGeometry(radius * 1.35, 10, 8);
  for (const p of [a, b]) pile.add(eye, "iron", {at: [p.x, p.y, p.z]});
}

// A cable hanging between two points
export function addCable(pile, one, two, sag, radius, tone = "rubber") {
  const a = vec(one), b = vec(two);
  const low = a.clone().lerp(b, 0.5);
  low.y -= sag;
  pile.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, low, b), 14, radius, 7), tone);
}

// Links of a heavy chain from one point to another, hanging
export function addChain(pile, one, two, sag, size) {
  const a = vec(one), b = vec(two);
  const low = a.clone().lerp(b, 0.5);
  low.y -= sag * 2;
  const curve = new THREE.QuadraticBezierCurve3(a, low, b);
  const count = Math.max(2, Math.round(curve.getLength() / (size * 1.45)));
  const link = new THREE.TorusGeometry(size, size * 0.28, 6, 12).scale(1, 1.45, 1);
  for (let k = 0; k < count; k += 1) {
    const at = curve.getPoint((k + 0.5) / count), way = curve.getTangent((k + 0.5) / count);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, way).multiply(new THREE.Quaternion().setFromAxisAngle(UP, k % 2 ? Math.PI / 2 : 0));
    pile.add(link, "iron", {matrix: new THREE.Matrix4().compose(at, q, new THREE.Vector3(1, 1, 1))});
  }
}

export const box = (w, h, d, r = 0.12) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
