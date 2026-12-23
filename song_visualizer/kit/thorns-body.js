// Shapes of living things, made once: round cones melted into one skin, woven thorn vines on it, and the weights that bend both with the bones.
import * as THREE from "three";

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => scale(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
export const vec = {add, sub, scale, dot, cross, unit};

// A field of round cones: `partList` holds {a, b, ra, rb, wide} - `wide` under 1 makes a part flat from side to side
export function buildField(partList, blend = 0.45) {
  const list = partList.map((part) => ({...part, ab: sub(part.b, part.a), wide: part.wide ?? 1, k: part.blend ?? blend}));
  const readPart = (part, x, y, z) => {
    const {a, ab, ra, rb, wide} = part;
    const middle = a[2];
    const px = x - a[0], py = y - a[1], pz = (z - middle) / wide + middle - a[2];
    const long = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1;
    const t = Math.max(0, Math.min(1, (px * ab[0] + py * ab[1] + pz * ab[2]) / long));
    const dx = px - ab[0] * t, dy = py - ab[1] * t, dz = pz - ab[2] * t;
    return (Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t)) * Math.min(1, wide + 0.2);
  };
  const read = (x, y, z) => {
    let value = 1e9;
    for (const part of list) {
      const other = readPart(part, x, y, z);
      const share = Math.max(0, Math.min(1, 0.5 + 0.5 * (value - other) / part.k));
      value = value + (other - value) * share - part.k * share * (1 - share);
    }
    return value;
  };
  const slope = (p, e = 0.04) => unit([read(p[0] + e, p[1], p[2]) - read(p[0] - e, p[1], p[2]),
                                       read(p[0], p[1] + e, p[2]) - read(p[0], p[1] - e, p[2]),
                                       read(p[0], p[1], p[2] + e) - read(p[0], p[1], p[2] - e)]);
  const findAxis = (p) => {
    let best = list[0], least = 1e9;
    for (const part of list) {
      const value = readPart(part, p[0], p[1], p[2]);
      if (value < least) { least = value; best = part; }
    }
    return unit(best.ab);
  };

  return {read, slope, findAxis};
}

// The skin of a field as triangles: one point in every cell the surface runs through (surface nets)
export function buildSkinShape(field, low, high, cell) {
  const count = low.map((value, axis) => Math.ceil((high[axis] - value) / cell) + 1);
  const [nx, ny, nz] = count;
  const valueList = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k += 1) for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) valueList[i + nx * (j + ny * k)] = field.read(low[0] + i * cell, low[1] + j * cell, low[2] + k * cell);
  const indexList = new Int32Array(nx * ny * nz).fill(-1);
  const positionList = [];
  const cornerList = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edgeList = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const corner = new Float32Array(8);
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    let mask = 0;
    cornerList.forEach(([x, y, z], number) => {
      corner[number] = valueList[i + x + nx * (j + y + ny * (k + z))];
      if (corner[number] < 0) mask |= 1 << number;
    });
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, found = 0;
    for (const [one, two] of edgeList) {
      if ((corner[one] < 0) === (corner[two] < 0)) continue;
      const share = corner[one] / (corner[one] - corner[two]);
      sx += cornerList[one][0] + (cornerList[two][0] - cornerList[one][0]) * share;
      sy += cornerList[one][1] + (cornerList[two][1] - cornerList[one][1]) * share;
      sz += cornerList[one][2] + (cornerList[two][2] - cornerList[one][2]) * share;
      found += 1;
    }
    indexList[i + nx * (j + ny * k)] = positionList.length / 3;
    positionList.push(low[0] + (i + sx / found) * cell, low[1] + (j + sy / found) * cell, low[2] + (k + sz / found) * cell);
  }
  const faceList = [];
  const stepList = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const at = i + nx * (j + ny * k);
    for (let axis = 0; axis < 3; axis += 1) {
      const inside = valueList[at] < 0;
      if (inside === (valueList[at + stepList[axis]] < 0)) continue;
      const u = stepList[(axis + 1) % 3], v = stepList[(axis + 2) % 3];
      const [a, b, c, d] = [at - u - v, at - v, at, at - u].map((place) => indexList[place]);
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if (inside) faceList.push(a, b, c, a, c, d);
      else faceList.push(a, c, b, a, d, c);
    }
  }
  const normalList = [];
  for (let place = 0; place < positionList.length; place += 3) normalList.push(...field.slope(positionList.slice(place, place + 3)));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normalList, 3));
  geometry.setIndex(faceList);

  return geometry;
}

// Gathers tubes and spikes into one geometry
export function buildGather() {
  const position = [], normal = [], colour = [], along = [], index = [];
  const addPoint = (p, n, c, a) => {
    position.push(...p);
    normal.push(...n);
    colour.push(...c);
    along.push(a);
    return position.length / 3 - 1;
  };
  // A round tube along `pointList`; `radiusAt(share)` gives its thickness. `ridge` cuts `ridges` grooves along it, a little twisted
  const tube = (pointList, radiusAt, sides, tint, ridge = 0, ridges = 6) => {
    let side = null;
    let lastRing = null;
    for (let place = 0; place < pointList.length; place += 1) {
      const share = place / (pointList.length - 1);
      const way = unit(sub(pointList[Math.min(place + 1, pointList.length - 1)], pointList[Math.max(place - 1, 0)]));
      if (!side) side = unit(cross(way, Math.abs(way[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      side = unit(sub(side, scale(way, dot(side, way))));
      const other = cross(way, side);
      const radius = radiusAt(share);
      const ring = [];
      for (let number = 0; number <= sides; number += 1) {
        const turn = (number / sides) * Math.PI * 2;
        const out = add(scale(side, Math.cos(turn)), scale(other, Math.sin(turn)));
        const wave = turn * ridges + share * 5;
        const deep = 1 + ridge * Math.cos(wave);
        const round = add(scale(other, Math.cos(turn)), scale(side, -Math.sin(turn)));
        const lean = ridge ? unit(add(out, scale(round, (ridge * ridges * Math.sin(wave)) / deep))) : out;
        ring.push(addPoint(add(pointList[place], scale(out, radius * deep)), lean, tint(share).map((part) => part * (1 + ridge * (Math.cos(wave) - 0.4) * 1.6)), share));
      }
      if (lastRing) for (let number = 0; number < sides; number += 1) index.push(lastRing[number], lastRing[number + 1], ring[number + 1], lastRing[number], ring[number + 1], ring[number]);
      lastRing = ring;
    }
  };
  // A thorn: a curved spike from `foot` towards `way`
  const thorn = (foot, way, bend, long, wide, tint, at = 0) => {
    const out = unit(way);
    const side = unit(cross(out, bend));
    const other = cross(out, side);
    const tip = add(foot, add(scale(out, long), scale(unit(bend), long * 0.35)));
    const ringList = [0, 1, 2, 3].map((number) => {
      const turn = (number / 4) * Math.PI * 2;
      const n = add(scale(side, Math.cos(turn)), scale(other, Math.sin(turn)));
      return addPoint(add(foot, scale(n, wide)), n, tint(0), at);
    });
    const end = addPoint(tip, out, tint(1), at);
    for (let number = 0; number < 4; number += 1) index.push(ringList[number], ringList[(number + 1) % 4], end);
  };
  const finish = () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
    geometry.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 1));
    geometry.setIndex(index);
    return geometry;
  };

  return {tube, thorn, finish};
}

// A vine that creeps over the skin of a field from `start`, winding round the part it lies on
export function walkSkin(field, start, random, {steps = 16, step = 0.32, lift = 0.08, wind = 0.9}) {
  const pointList = [], normalList = [];
  let p = start;
  let before = null;
  const turn = (random() < 0.5 ? -1 : 1) * (0.35 + random() * wind);
  for (let number = 0; number < steps; number += 1) {
    for (let again = 0; again < 2; again += 1) p = sub(p, scale(field.slope(p), field.read(...p)));
    const n = field.slope(p);
    const axis = field.findAxis(p);
    const along = unit(sub(axis, scale(n, dot(axis, n))));
    const round = cross(n, along);
    let way = unit(add(scale(along, Math.cos(turn)), scale(round, Math.sin(turn))));
    if (before && dot(way, before) < 0) way = scale(way, -1);
    if (before) way = unit(add(before, way));
    pointList.push(add(p, scale(n, lift + Math.sin(number * 1.7 + turn * 9) * lift * 0.6)));
    normalList.push(n);
    before = way;
    p = add(p, scale(way, step));
  }

  return {pointList, normalList};
}

// How much each point follows each bone: the nearest bones share it. `boneList` holds {a, b, radius} in the order of the skeleton
export function addSkinWeights(geometry, boneList, sharp = 4.5) {
  const position = geometry.attributes.position;
  const indexList = new Uint16Array(position.count * 4);
  const weightList = new Float32Array(position.count * 4);
  const segmentList = boneList.map(({a, b, radius}) => ({a, ab: sub(b, a), long: dot(sub(b, a), sub(b, a)) || 1, radius}));
  const far = new Float32Array(boneList.length);
  for (let place = 0; place < position.count; place += 1) {
    const x = position.getX(place), y = position.getY(place), z = position.getZ(place);
    let least = 1e9;
    segmentList.forEach(({a, ab, long, radius}, number) => {
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      const t = Math.max(0, Math.min(1, (px * ab[0] + py * ab[1] + pz * ab[2]) / long));
      far[number] = Math.hypot(px - ab[0] * t, py - ab[1] * t, pz - ab[2] * t) - radius;
      least = Math.min(least, far[number]);
    });
    const best = [[0, 0], [0, 0], [0, 0], [0, 0]];
    for (let number = 0; number < far.length; number += 1) {
      const weight = Math.exp(-(far[number] - least) * sharp);
      let slot = 3;
      if (weight <= best[3][1]) continue;
      while (slot > 0 && weight > best[slot - 1][1]) { best[slot] = best[slot - 1]; slot -= 1; }
      best[slot] = [number, weight];
    }
    const total = best.reduce((sum, [, weight]) => sum + weight, 0);
    best.forEach(([bone, weight], slot) => {
      indexList[place * 4 + slot] = bone;
      weightList[place * 4 + slot] = weight / total;
    });
  }
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(indexList, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(weightList, 4));

  return geometry;
}

// A rough grain on a material, for bark and horn: furrows drawn out along y that catch the light and lie darker in their bottoms
export function addGrain(material, {across = 6, along = 1.2, depth = 0.12, shade = 1.15} = {}) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGrain;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvGrain = position * vec3(${across.toFixed(2)}, ${along.toFixed(2)}, ${across.toFixed(2)});`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vGrain;
      float grainHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float grainNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(grainHash(i), grainHash(i + vec3(1, 0, 0)), f.x), mix(grainHash(i + vec3(0, 1, 0)), grainHash(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(grainHash(i + vec3(0, 0, 1)), grainHash(i + vec3(1, 0, 1)), f.x), mix(grainHash(i + vec3(0, 1, 1)), grainHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float grainAt(vec3 p) { return grainNoise(p) * 0.65 + grainNoise(p * 2.7) * 0.35; }`)
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat grain = grainAt(vGrain);\ndiffuseColor.rgb *= " + (1.0 - shade * 0.5).toFixed(3) + " + smoothstep(0.25, 0.75, grain) * " + shade.toFixed(3) + ";")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 one = cross(sy, normal), two = cross(normal, sx);
          float det = dot(sx, one);
          float high = grain * ${depth.toFixed(3)};
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(high) * one + dFdy(high) * two)); }`);
  };
  material.customProgramCacheKey = () => `grain${across}${along}${depth}${shade}${key}`;

  return material;
}

// Noise for shaders: value noise in three measures and its sum over four scales
export const NOISE_GLSL = `
float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm3(vec3 p) { return noise3(p) * 0.53 + noise3(p * 2.03) * 0.27 + noise3(p * 4.1) * 0.13 + noise3(p * 8.3) * 0.07; }`;
