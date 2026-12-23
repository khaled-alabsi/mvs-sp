// The city the race runs through: houses built part by part (kit/burnout-build.js), loudspeakers in frames on some fronts, pavements with
// railings, covered cars and steam, cables and bridges across the street, lamps, signs, fire bowls, burning fountains and flame bars on the
// kerbs. It is dark at first: each thing lights on the beat at which the riders pass it, and stays lit.
import * as THREE from "three";
import {BANDS, buildHouse, buildHouseMaterials, placeHouses} from "./burnout-build.js";
import {NOISE, buildFlames, buildSmoke, glowing} from "./burnout-fire.js";
import {HALF} from "./burnout-road.js";
import {buildLoft} from "./burnout-shapes.js";

export {BANDS};
const FRONT = 13.8;                  // from the middle of the road to the fronts of the houses
const CHUNK = 220;                   // of ground, in which houses are drawn or left out together
const KINDS = ["brick", "brick", "brick", "stone", "stone", "flats", "flats", "works", "sound", "sound", "glass", "glass", "glass"];

const FOG = `uniform vec3 fogColour; uniform float thick; vec3 hazed(vec3 colour, float far) { return mix(fogColour, colour, exp(-pow(far * thick, 1.6))); }`;

// One loudspeaker: a rim, a ring of light, a cone and a dome that pump with the kick. It looks along +z
function buildSpeakers(list, shared) {
  const profile = [[0, 0.1], [0.2, 0.08], [0.28, 0.0], [0.36, -0.02], [0.75, 0.12], [0.82, 0.19], [0.9, 0.21], [0.97, 0.16], [1.0, 0.1], [1.12, 0.13], [1.17, 0.02], [1.17, -0.1]];
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 32).rotateX(Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aTone; uniform float kick, level[${BANDS}]; varying vec3 vSpot, vSide, vTone; varying float vFar, vPush;
      void main() {
        float far = length(position.xy);
        float push = (kick * 0.5 + pow(level[int(aTone.y * ${BANDS - 1}.0)], 2.0) * 0.3) * smoothstep(0.9, 0.2, far);
        vec3 spot = position + vec3(0.0, 0.0, push);
        vSpot = position; vSide = normalize(mat3(instanceMatrix) * normal); vTone = aTone; vPush = push;
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(spot, 1.0); vFar = -seen.z;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float now, beat; uniform vec3 tint, other, skylight; varying vec3 vSpot, vSide, vTone; varying float vFar, vPush;
      ${FOG}
      void main() {
        float far = length(vSpot.xy), lit = step(vTone.z, now);
        float side = 0.45 + 0.55 * abs(dot(normalize(vSide), normalize(vec3(0.3, 0.7, 0.5))));
        vec3 colour = (far > 1.0 ? vec3(0.16, 0.16, 0.18) : far > 0.8 ? vec3(0.02) : vec3(0.06, 0.055, 0.06)) * side + skylight * 0.04 * side;
        colour += skylight * pow(max(0.0, 1.0 - abs(far - 0.55) * 3.0), 3.0) * 0.1;
        colour += mix(tint, other, vTone.x) * smoothstep(0.035, 0.0, abs(far - 1.1)) * (0.05 + lit * (0.4 + beat * 2.0));
        colour += mix(tint, other, vTone.x) * smoothstep(0.3, 0.0, far) * vPush * lit * 1.4;
        gl_FragColor = vec4(hazed(colour, vFar), 1.0);
      }`,
  }), Math.max(1, list.length));
  const holder = new THREE.Object3D();
  const toneList = new Float32Array(Math.max(1, list.length) * 3);
  list.forEach(({x, y, z, size, turn, seed, band, from}, index) => {
    holder.position.set(x, y, z);
    holder.rotation.set(0, turn, 0);
    holder.scale.setScalar(size);
    holder.updateMatrix();
    mesh.setMatrixAt(index, holder.matrix);
    toneList.set([seed, band, from], index * 3);
  });
  mesh.count = list.length;
  geometry.setAttribute("aTone", new THREE.InstancedBufferAttribute(toneList, 3));
  mesh.frustumCulled = false;

  return mesh;
}

// Signs that stand out from the fronts: a dark board with a plain shape of light: 0 ring, 1 triangle, 2 chevrons, 3 wave lines, 4 half rings
function buildSigns(list, shared) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aTone; varying vec3 vTone; varying vec2 vUv; varying float vFar;
      void main() { vUv = uv; vTone = aTone; vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vFar = -seen.z; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float now, beat, festival; varying vec3 vTone; varying vec2 vUv; varying float vFar;
      ${FOG}
      void main() {
        vec2 at = vUv * 2.0 - 1.0;
        float kind = floor(vTone.x * 4.99), far;
        if (kind < 0.5) far = abs(length(at) - 0.55);
        else if (kind < 1.5) far = abs(max(abs(at.x) * 0.87 + at.y * 0.5, -at.y) - 0.34);
        else if (kind < 2.5) far = abs(fract((at.y + abs(at.x)) * 1.4) - 0.5) * 0.5 + step(0.72, abs(at.x)) + step(0.72, abs(at.y));
        else if (kind < 3.5) far = abs(fract((at.y + sin(at.x * 5.0 + now * 4.0) * 0.16) * 1.6) - 0.5) * 0.45 + step(0.75, abs(at.x)) + step(0.6, abs(at.y));
        else far = min(abs(length(at - vec2(0.0, -0.35)) - 0.42), abs(length(at - vec2(0.0, -0.35)) - 0.72)) + step(at.y, -0.35);
        float since = now - vTone.z, lit = max(step(0.0, since), step(vTone.x, festival * 1.3 - 0.2));
        since = max(since, lit * 9.0 * step(since, 0.0));
        float flicker = 1.0 - 0.8 * step(since, 0.35) * step(0.5, fract(since * 13.0));
        vec3 ink = fract(vTone.y * 3.0) < 0.34 ? vec3(1.0, 0.1, 0.5) : fract(vTone.y * 3.0) < 0.67 ? vec3(0.1, 0.75, 1.0) : vec3(1.0, 0.45, 0.05);
        float tube = smoothstep(0.075, 0.03, far), halo = exp(-far * 9.0);
        vec3 colour = vec3(0.012, 0.012, 0.018) + ink * mix(0.035 * tube, (tube * 1.8 + halo * 0.3) * flicker * (0.8 + beat * 0.8), lit);
        colour = mix(colour, vec3(0.08, 0.08, 0.1), step(0.92, max(abs(at.x), abs(at.y))));
        gl_FragColor = vec4(hazed(colour, vFar), 1.0);
      }`,
  }), list.length);
  const holder = new THREE.Object3D();
  const toneList = new Float32Array(list.length * 3);
  list.forEach(({x, y, z, size, turn, shape, colour, from}, index) => {
    holder.position.set(x, y, z);
    holder.rotation.set(0, turn, 0);
    holder.scale.set(size, size * 1.25, 1);
    holder.updateMatrix();
    mesh.setMatrixAt(index, holder.matrix);
    toneList.set([shape, colour, from], index * 3);
  });
  geometry.setAttribute("aTone", new THREE.InstancedBufferAttribute(toneList, 3));
  mesh.frustumCulled = false;

  return mesh;
}

// Street lamps: a curved pole over the road, a head, and light that comes on with a flare
function buildLamps(list, shared) {
  const group = new THREE.Group();
  const pole = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -1, 0], [0, 4, 0], [0, 6.2, 0.3], [0, 6.9, 1.2], [0, 6.8, 2.1]].map((spot) => new THREE.Vector3(...spot))), 24, 0.09, 8, false);
  const poles = new THREE.InstancedMesh(pole, new THREE.MeshStandardMaterial({color: 0x3a3d46, metalness: 0.8, roughness: 0.3}), list.length);
  const heads = new THREE.InstancedMesh(buildLoft([[1.75, 6.8, 0.06, 0.05], [2.0, 6.82, 0.2, 0.11, 3, 2], [2.5, 6.78, 0.22, 0.09, 3, 2], [2.8, 6.74, 0.08, 0.03]], {round: 16}), poles.material, list.length);
  const holder = new THREE.Object3D();
  const glowSpot = [];
  const whenList = [];
  list.forEach(({x, y, z, turn, from}, index) => {
    holder.position.set(x, y, z);
    holder.rotation.set(0, turn, 0);
    holder.updateMatrix();
    poles.setMatrixAt(index, holder.matrix);
    heads.setMatrixAt(index, holder.matrix);
    const spot = new THREE.Vector3(0, 6.66, 2.3).applyMatrix4(holder.matrix);
    glowSpot.push(spot.x, spot.y, spot.z);
    whenList.push(from);
  });
  const glowShape = new THREE.BufferGeometry();
  glowShape.setAttribute("position", new THREE.Float32BufferAttribute(glowSpot, 3));
  glowShape.setAttribute("aFrom", new THREE.Float32BufferAttribute(whenList, 1));
  const points = new THREE.Points(glowShape, glowing({
    uniforms: shared,
    vertexShader: `attribute float aFrom; uniform float now, beat, high, festival; varying float vShine;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        float since = now - aFrom;
        if (since < 0.0 && festival > 0.4) since = 9.0;
        vShine = since < 0.0 ? 0.0 : (0.85 + beat * 0.5 + 2.0 * exp(-since * 4.0)) * (1.0 + festival * 0.6) * smoothstep(300.0, 60.0, -seen.z) * smoothstep(2.0, 9.0, -seen.z);
        gl_Position = projectionMatrix * seen; gl_PointSize = clamp(high * 2.1 / -seen.z, 2.0, high * 0.17);
      }`,
    fragmentShader: `uniform vec3 lampColour; varying float vShine;
      void main() { float far = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(lampColour * vShine * (smoothstep(0.22, 0.05, far) * 1.8 + pow(max(0.0, 1.0 - far), 3.0) * 0.55), 1.0); }`,
  }));
  for (const part of [poles, heads, points]) part.frustumCulled = false;
  group.add(poles, heads, points);

  return group;
}

// Many of one shape, each at its place; `list`: [{x, y, z, turn, scale}]
function scatter(geometry, material, list) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, list.length));
  const holder = new THREE.Object3D();
  list.forEach(({x, y, z, turn = 0, wide = 1, high = 1, long = 1}, index) => {
    holder.position.set(x, y, z);
    holder.rotation.set(0, turn, 0);
    holder.scale.set(wide, high, long);
    holder.updateMatrix();
    mesh.setMatrixAt(index, holder.matrix);
  });
  mesh.count = list.length;
  mesh.frustumCulled = false;

  return mesh;
}

// The pavements: wet slabs from the road to the houses, on the ground also where the road is lifted over it
function buildPavements(course, shared) {
  const material = new THREE.MeshStandardMaterial({color: 0x2e2d33, roughness: 0.55, metalness: 0.15});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vSlab;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSlab = uv;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vSlab;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 slab = vSlab / vec2(1.3, 1.1); slab.x += 0.5 * mod(floor(slab.y), 2.0);
        vec2 edge = abs(fract(slab) - 0.5);
        float fine_ = clamp(1.0 - fwidth(vSlab.y) * 3.0, 0.0, 1.0);
        diffuseColor.rgb *= (0.7 + torn(vSlab * 0.4) * 0.6 + (chance2(floor(slab)) - 0.5) * 0.25 * fine_) * (1.0 - smoothstep(0.46, 0.49, max(edge.x, edge.y)) * 0.5 * fine_);
        float wet_ = smoothstep(0.5, 0.7, soft2(vSlab * vec2(0.4, 0.13)));`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.22, wet_);");
  };
  material.customProgramCacheKey = () => "burnout pavement";
  const group = new THREE.Group();
  const frame = course.frame(0);
  let chunk = {spots: [], uvs: [], index: []};
  const finish = () => {
    if (!chunk.index.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(chunk.spots, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(chunk.uvs, 2));
    geometry.setIndex(chunk.index);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
    chunk = {spots: [], uvs: [], index: []};
  };
  let [last, row, ground] = [-9, 0, 0];
  for (let s = 0; s < course.length; s += 1) {
    const own = course.groundAt(s);
    if (own - last < 4) continue;
    last = own;
    course.frame(s, frame);
    const long = Math.hypot(frame.ahead.x, frame.ahead.z) || 1;
    const [fx, fz] = [frame.ahead.x / long, frame.ahead.z / long];
    for (const half of [-1, 1]) for (const [across, high] of [[HALF + 0.5, 0.25], [FRONT + 1.5, 0.27]]) {
      chunk.spots.push(frame.spot.x - fz * half * across, high, frame.spot.z + fx * half * across);
      chunk.uvs.push(half * across, own);
    }
    if (row && own - ground < 14) for (const at of [0, 2]) {
      const a = chunk.spots.length / 3 - 8 + at;
      if (a < 0) continue;
      chunk.index.push(...(at ? [a, a + 4, a + 1, a + 1, a + 4, a + 5] : [a, a + 1, a + 4, a + 1, a + 5, a + 4]));
    }
    row += 1;
    ground = own;
    if (chunk.spots.length / 12 >= 30) {
      finish();
      row = 0;
    }
  }
  finish();
  material.side = THREE.DoubleSide;

  return group;
}

// `passed(s)`: the second of the beat at which the race passes a distance
export function buildCity(course, random, passed, height, chorusList) {
  const shared = {now: {value: 0}, festival: {value: 0}, beat: {value: 0}, kick: {value: 0}, level: {value: new Float32Array(BANDS)}, sun: {value: 0}, high: {value: height},
                  tint: {value: new THREE.Color(0x1f6bff)}, other: {value: new THREE.Color(0xff3aa0)}, lampColour: {value: new THREE.Color(0xffb060)},
                  stone: {value: new THREE.Color(0x14151f)}, skylight: {value: new THREE.Color(0x3a4a80)}, fogColour: {value: new THREE.Color(0x141a33)}, thick: {value: 0.006}};
  const houses = KINDS.map((kind) => buildHouse(kind, random));
  const materials = buildHouseMaterials(shared);
  const chunkList = [];
  const speakerList = [];
  const signList = [];
  const lampList = [];
  const flameList = [];
  const bowlList = [];
  const fountainList = [];
  const railList = [];
  const carList = [];
  const cableList = [];
  const bridgeList = [];
  const steamList = [];
  const frame = course.frame(0);
  const spot = new THREE.Vector3();
  const flat = (s, across) => {
    course.frame(s, frame);
    const turn = Math.atan2(frame.ahead.x, frame.ahead.z);
    return {x: frame.spot.x - Math.cos(turn) * across, z: frame.spot.z + Math.sin(turn) * across, y: frame.spot.y, turn};
  };
  const chunkOf = (ground) => (chunkList[Math.floor(ground / CHUNK)] ??= {list: [], middle: null});

  // 1. Houses shoulder to shoulder on both sides, a tall row far behind them. Places are taken along the ground, so a loop adds none
  const reach = [8, 8, 0, 0];                        // how far along the ground each row is built: near left, near right, far left, far right
  let [lastGround, station] = [-99, 0];
  for (let s = 0; s < course.length; s += 1) {
    const ground = course.groundAt(s);
    const from = passed(s);
    for (let row = 0; row < 4; row += 1) {
      if (ground < reach[row]) continue;
      const half = row % 2 ? 1 : -1;
      const isFar = row > 1;
      let number = Math.floor(random() * houses.length);
      if (isFar) number = random() < 0.6 ? 10 + Math.floor(random() * 3) : Math.floor(random() * 8);
      const house = houses[number];
      const scale = isFar ? 1.25 + random() * 0.6 : 1;
      const across = isFar ? 36 + random() * 22 : FRONT + (house.niches.length ? 0.4 : random() * 1.2);
      const middle = s + house.wide * scale * 0.5;
      const {x, z, turn} = flat(middle, half * across);
      const faces = turn + half * Math.PI / 2;
      const chunk = chunkOf(ground);
      chunk.middle ??= new THREE.Vector3(x, 0, z);
      const entry = {house: number, x, y: 0.1, z, turn: faces, scale, seed: random(), band: random(), from: isFar ? from + 1 : from};
      chunk.list.push(entry);
      reach[row] = ground + house.wide * scale + (isFar ? 3 + random() * 14 : random() < 0.12 ? 3 : 0.35);
      if (isFar) continue;
      // What hangs on the front, placed in the front's own measure
      const [cos, sin] = [Math.cos(faces), Math.sin(faces)];
      for (const niche of house.niches) {
        speakerList.push({x: x + cos * niche.x + sin * niche.z, y: niche.y + 0.1, z: z - sin * niche.x + cos * niche.z, size: niche.size, turn: faces, seed: random(), band: (niche.y % 7) / 8, from});
      }
      if (!house.niches.length && random() < 0.4) {
        const along = (random() - 0.5) * house.wide * 0.8;
        signList.push({x: x + cos * along + sin * 1.0, y: 5.4 + random() * 7, z: z - sin * along + cos * 1.0, size: 1.3 + random() * 1.1, turn: faces + Math.PI / 2, shape: random(), colour: random(), from});
      }
      // A fire bowl on a roof, alight from one of the choruses on
      if (random() < 0.34) {
        const lightsAt = Math.max(from + random() * 0.4, chorusList[Math.floor(random() * chorusList.length)]);
        bowlList.push({x: x - sin * 2, y: house.high + 0.4, z: z - cos * 2, wide: 2.8, high: 3.5 + random() * 4, from: lightsAt});
      }
    }
    if (ground - lastGround < 6.5) continue;
    lastGround = ground;
    station += 1;
    course.frame(s, frame);
    const isFlat = frame.spot.y < 0.6 && frame.up.y > 0.98;
    if (station % 3 === 0) {
      const half = station % 6 === 0 ? 1 : -1;
      const {x, y, z, turn} = flat(s, half * (HALF + 0.9));
      if (frame.up.y > 0.95) lampList.push({x, y, z, turn: turn + half * Math.PI / 2, from});
    }
    for (const half of [-1, 1]) {
      const rail = flat(s, half * (HALF + 0.85));
      if (isFlat && station % 9 > 1) railList.push({x: rail.x, y: 0.25, z: rail.z, turn: rail.turn});
      if (random() < 0.2) {
        const car = flat(s, half * (10.8 + random()));
        carList.push({x: car.x, y: 0.25, z: car.z, turn: car.turn + (random() - 0.5) * 0.12, wide: 0.9 + random() * 0.25, high: 0.85 + random() * 0.35});
      }
      if (random() < 0.07) {
        const drain = flat(s, half * (HALF + 0.3 + random() * 3));
        steamList.push({s, x: drain.x, z: drain.z, seed: random()});
      }
    }
    if (station % 5 === 2) {
      const {x, z, turn} = flat(s, 0);
      cableList.push({x, y: 9 + random() * 6, z, turn: turn + (random() - 0.5) * 0.5});
    }
    if (station % 41 === 30 && isFlat) {
      const {x, z, turn} = flat(s, 0);
      bridgeList.push({x, y: 0, z, turn});
    }
    if (station % 37 === 20) {
      const half = random() < 0.5 ? -1 : 1;
      const {x, z} = flat(s, half * 11.6);
      fountainList.push({x, z});
      for (let jet = 0; jet < 12; jet += 1) {
        const round = (jet / 12) * Math.PI * 2;
        flameList.push({x: x + Math.cos(round) * 1.6, y: 1, z: z + Math.sin(round) * 1.6, wide: 1.1, high: 4, band: jet / 12, from});
      }
      flameList.push({x, y: 2, z, wide: 2.2, high: 6, band: 0.05, from});
    }
  }
  // Flame bars on both kerbs, each with its own frequency
  for (let s = 0, number = 0; s < course.length; s += 3.2, number += 1) {
    for (const half of [-1, 1]) {
      course.place(s, half * (HALF + 0.25), 0.3, spot);
      course.frame(s, frame);
      if (frame.up.y > 0.93) flameList.push({x: spot.x, y: spot.y, z: spot.z, wide: 1.15, high: 1.9, band: ((number % 24) / 23), from: passed(s)});
    }
  }

  const group = new THREE.Group();
  const blocks = chunkList.filter(Boolean).map(({list, middle}) => {
    const block = placeHouses(list, houses, materials);
    block.userData.middle = middle;
    group.add(block);
    return block;
  });

  // 2. What stands near the road
  const iron = new THREE.MeshStandardMaterial({color: 0x2c2e36, metalness: 0.85, roughness: 0.32});
  const railPile = [new THREE.BoxGeometry(0.07, 0.07, 6.2).translate(0, 1.05, 0), new THREE.BoxGeometry(0.05, 0.05, 6.2).translate(0, 0.55, 0)];
  for (let post = 0; post < 7; post += 1) railPile.push(new THREE.BoxGeometry(0.09, 1.1, 0.09).translate(0, 0.55, -3 + post));
  for (const part of railPile) group.add(scatter(part, iron, railList));
  // A car under its cover: the cloth hangs in folds over roof and bonnet
  const cover = buildLoft([[-2.3, 0.5, 0.7, 0.45, 2.5, 4], [-1.95, 0.68, 0.98, 0.62, 3, 5], [-1.0, 0.82, 1.02, 0.76, 2.4, 6], [-0.3, 0.98, 1.0, 0.9, 2.2, 6], [0.6, 0.96, 1.0, 0.88, 2.2, 6], [1.3, 0.74, 1.01, 0.68, 2.8, 6],
                           [2.1, 0.6, 0.94, 0.54, 3, 5], [2.4, 0.45, 0.6, 0.38, 2.5, 4]], {round: 72, fine: 5, dent: (v, turn, z) => 0.035 * Math.sin(turn * 23 + z * 3) * Math.max(0, 0.4 - Math.sin(turn)) + 0.012 * Math.sin(z * 17 + turn * 5)});
  group.add(scatter(cover, new THREE.MeshStandardMaterial({color: 0x4a4c58, roughness: 0.5, metalness: 0.1}), carList));
  const sag = (from, to) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-FRONT, from, 0], [-6, (from + to) / 2 - 1.1, 0], [4, (from + to) / 2 - 1.2, 0], [FRONT, to, 0]].map((at) => new THREE.Vector3(...at))), 30, 0.025, 5, false);
  group.add(scatter(sag(0, 0.8), iron, cableList), scatter(sag(1.6, -0.4), iron, cableList));
  // A railway bridge: two girders with struts, on columns, with lamps under it
  const bridgeParts = [];
  const beam = (wide, high, deep, x, y, z, turnZ = 0) => bridgeParts.push(new THREE.BoxGeometry(wide, high, deep).rotateZ(turnZ).translate(x, y, z));
  for (const z of [-2.2, 2.2]) {
    beam(32, 0.45, 0.35, 0, 10.6, z);
    beam(32, 0.3, 0.35, 0, 12.9, z);
    for (let x = -15; x <= 15; x += 2.5) beam(0.18, 2.3, 0.22, x, 11.75, z);
    for (let x = -13.75, number = 0; x <= 14; x += 2.5, number += 1) beam(0.14, 3.35, 0.16, x, 11.75, z, number % 2 ? 0.82 : -0.82);
    for (const x of [-11, 11]) beam(0.6, 10.5, 0.6, x, 5.25, z);
  }
  for (let x = -15; x <= 15; x += 1.6) beam(0.5, 0.18, 5, x, 10.95, 0);
  const rust = new THREE.MeshStandardMaterial({color: 0x4a3028, metalness: 0.7, roughness: 0.5});
  for (const part of bridgeParts) group.add(scatter(part, rust, bridgeList));
  const strip = new THREE.MeshBasicMaterial({color: new THREE.Color(1.8, 0.9, 0.35)});
  group.add(scatter(new THREE.BoxGeometry(6, 0.1, 0.16).translate(0, 10.3, 0), strip, bridgeList));

  const bars = buildFlames(flameList, {bands: BANDS});
  const bowls = buildFlames(bowlList, {bands: BANDS});
  bowls.material.uniforms.far.value = 420;
  const basin = new THREE.LatheGeometry([[0, 0], [2.1, 0], [2.3, 0.6], [2.1, 1], [1.8, 0.7], [0.5, 0.8], [0.4, 1.7], [1.1, 2], [0.9, 2.2], [0, 2]].map(([r, y]) => new THREE.Vector2(r, y)), 40);
  group.add(scatter(basin, new THREE.MeshStandardMaterial({color: 0x3c3a44, roughness: 0.45, metalness: 0.4}), fountainList.map(({x, z}) => ({x, y: 0.2, z}))));
  // The ground between and beyond the houses
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12000, 14000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: "varying vec3 at; varying float vFar; void main() { at = (modelMatrix * vec4(position, 1.0)).xyz; vec4 seen = viewMatrix * vec4(at, 1.0); vFar = -seen.z; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float beat; uniform vec3 stone, tint; varying vec3 at; varying float vFar;
      ${NOISE} ${FOG}
      void main() {
        vec2 block = at.xz / 46.0 + vec2(soft2(at.xz * 0.011), soft2(at.zx * 0.009)) * 0.7;
        vec2 away = abs(fract(block) - 0.5);
        float soft = fwidth(block.x) + fwidth(block.y);
        float street = max(smoothstep(0.035 + soft, 0.0, 0.5 - away.x), smoothstep(0.035 + soft, 0.0, 0.5 - away.y));
        vec3 colour = stone * (0.35 + 0.4 * soft2(at.xz * 0.04)) + vec3(1.0, 0.5, 0.18) * street * (0.05 + step(0.72, soft2(at.xz * 0.33)) * 0.12) + tint * street * beat * 0.05;
        gl_FragColor = vec4(hazed(colour, vFar), 1.0);
      }`,
  }));
  ground.position.set(0, -1.05, course.length / 3);
  const steam = buildSmoke(120, 0x9aa0b0);
  const pavements = buildPavements(course, shared);
  group.add(pavements, buildSpeakers(speakerList, shared), buildSigns(signList, shared), buildLamps(lampList, shared), bars, bowls, steam, ground);

  group.pavements = pavements;
  group.kit = {houses, materials, shared};
  group.shared = shared;
  group.ground = ground;
  group.show = (t, {beat, kick, level, eye, way, festival}) => {
    shared.festival.value = festival;
    strip.color.setRGB(1.8, 0.9, 0.35).multiplyScalar(0.35 + festival * 1.8 + beat * festival);
    shared.now.value = t;
    shared.beat.value = beat;
    shared.kick.value = kick;
    shared.level.value.set(level);
    bars.show(t, beat, level);
    bowls.show(t, beat, level);
    for (const block of blocks) block.visible = block.userData.middle.distanceTo(eye) < 520;
    const puffList = [];
    for (const drain of steamList) {
      if (Math.abs(drain.s - way) > 70) continue;
      for (let number = 0; number < 8; number += 1) {
        const age = (t * 0.45 + drain.seed + number / 8) % 1;
        const [x, y, z] = [drain.x + age * age * 1.5, 0.3 + age * 4, drain.z];
        if (Math.hypot(x - eye.x, y - eye.y, z - eye.z) > 4) puffList.push({x, y, z, size: 0.3 + age * 1.5, alpha: 0.22 * (1 - age), seed: (drain.seed + number * 0.37) % 1});
      }
    }
    steam.show(puffList);
  };

  return group;
}
