// The rabbits of the swarm: lofted bodies in three levels of detail, their animation in the vertex shader, and the leader with real fur and an iron crown.
// A rabbit looks along +z, stands on y = 0 and is about 1.1 long; its ears end 0.8 high.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildRandom as randomOf} from "./song.js";

export const FUR = 0, EAR = 5, EYE = 7, SKIN = 8, HARD = 9;        // parts 1 to 4 are the legs, front ones first

const spline = (one, two, three, four, share) => {
  const square = share * share;
  return 0.5 * (2 * two + (three - one) * share + (2 * one - 5 * two + 4 * three - four) * square + (3 * two - one - 3 * three + four) * square * share);
};

// Gives a shape the attributes every piece of an animal needs, so that the pieces can be merged
export function paint(geometry, colour, part = FUR, pivot = [0, 0, 0]) {
  const spots = geometry.attributes.position;
  const count = spots.count;
  const colourList = new Float32Array(count * 3);
  const spot = new THREE.Vector3();
  for (let index = 0; index < count; index += 1) colourList.set(typeof colour === "function" ? colour(spot.fromBufferAttribute(spots, index)) : colour, index * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colourList, 3));
  geometry.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(count).fill(part), 1));
  const pivotList = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) pivotList.set(pivot, index * 3);
  geometry.setAttribute("aPivot", new THREE.BufferAttribute(pivotList, 3));
  geometry.deleteAttribute("uv");
  if (!geometry.index) geometry.setIndex(Array.from({length: count}, (_, index) => index));
  return geometry;
}

// A smooth tube through `stationList` of [x, y, z, radiusAcross, radiusUp]: bodies, limbs, horns, beards
export function loft(stationList, {sides = 12, steps = 3} = {}) {
  const ringList = [];
  for (let place = 0; place < stationList.length - 1; place += 1) {
    const four = [place - 1, place, place + 1, place + 2].map((number) => stationList[Math.min(stationList.length - 1, Math.max(0, number))]);
    for (let step = 0; step < steps + (place === stationList.length - 2 ? 1 : 0); step += 1) {
      ringList.push([0, 1, 2, 3, 4].map((axis) => spline(four[0][axis], four[1][axis], four[2][axis], four[3][axis], step / steps)));
    }
  }
  const spotList = [];
  const indexList = [];
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const last = new THREE.Vector3(1, 0, 0);
  ringList.forEach((ring, number) => {
    const before = ringList[Math.max(0, number - 1)];
    const after = ringList[Math.min(ringList.length - 1, number + 1)];
    tangent.set(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize();
    side.copy(last).addScaledVector(tangent, -last.dot(tangent));        // carried on from the ring before, so the tube does not twist
    if (side.lengthSq() < 1e-4) side.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
    side.normalize();
    last.copy(side);
    up.crossVectors(tangent, side);
    const isEnd = number === 0 || number === ringList.length - 1;
    for (let corner = 0; corner <= sides; corner += 1) {
      const turn = (corner / sides) * Math.PI * 2;
      const across = Math.cos(turn) * Math.max(ring[3], 0) * (isEnd ? 0.15 : 1);
      const high = Math.sin(turn) * Math.max(ring[4], 0) * (isEnd ? 0.15 : 1);
      spotList.push(ring[0] + side.x * across + up.x * high, ring[1] + side.y * across + up.y * high, ring[2] + side.z * across + up.z * high);
    }
  });
  for (let ring = 0; ring < ringList.length - 1; ring += 1) {
    for (let corner = 0; corner < sides; corner += 1) {
      const here = ring * (sides + 1) + corner;
      const next = here + sides + 1;
      indexList.push(here, here + 1, next, here + 1, next + 1, next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  return geometry;
}

export const ball = (radius, x, y, z, across = 8, down = 6) => new THREE.SphereGeometry(radius, across, down).translate(x, y, z);

// How wide a long ear is at `share` of its length: narrow at its root, widest near the middle, round at its tip
export const readEarWidth = (share) => Math.sqrt(Math.max(0, 1 - Math.abs((share - 0.45) / (share < 0.45 ? 0.62 : 0.55)) ** 2.4));

// A long ear that stands on y = 0, cupped to the front (+z), its tip bent back; with `tornSide` (-1 or 1) a bite is missing at that edge
export function buildEar(long, wide, {rows = 12, columns = 8, tornSide = 0} = {}) {
  const spotList = [];
  const indexList = [];
  for (let row = 0; row <= rows; row += 1) {
    const share = row / rows;
    for (let column = 0; column <= columns; column += 1) {
      const across = (column / columns) * 2 - 1;
      const isBitten = tornSide && across * tornSide > 0 && share > 0.5 && share < 0.78;
      const width = wide * readEarWidth(share);
      spotList.push(across * width * (isBitten ? 0.3 + 0.15 * (row % 2) : 1), share * long, across * across * width * 0.7 - share * share * long * 0.14);
    }
  }
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
    const here = row * (columns + 1) + column;
    const next = here + columns + 1;
    indexList.push(here, here + 1, next, here + 1, next + 1, next);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  return geometry;
}

// Sets an ear on the head: leaning back and out, its opening turned to the side a little
const setEar = (geometry, half) => geometry.rotateY(half * 0.4).rotateX(-0.3).rotateZ(-half * 0.2).translate(half * 0.045, 0.47, 0.35);

// From the nose to the rump: a high round head with a short blunt face, a thin neck, a back that rises to the haunches
const BODY = [[0, 0.352, 0.56, 0.02, 0.02], [0, 0.356, 0.546, 0.058, 0.054], [0, 0.37, 0.5, 0.088, 0.085], [0, 0.39, 0.435, 0.106, 0.108], [0, 0.4, 0.36, 0.108, 0.113], [0, 0.385, 0.29, 0.088, 0.096],
              [0, 0.345, 0.235, 0.092, 0.108], [0, 0.31, 0.14, 0.125, 0.145], [0, 0.305, 0.02, 0.15, 0.165], [0, 0.325, -0.13, 0.18, 0.2], [0, 0.31, -0.27, 0.185, 0.2], [0, 0.265, -0.38, 0.135, 0.145], [0, 0.235, -0.455, 0.04, 0.045]];
const EYE_SPOT = [0.1, 0.42, 0.435];
const CROWN_Z = 0.35;
const HOP = 0.17;                // how high a hop at full speed goes

const furColour = (spot) => {
  const under = THREE.MathUtils.clamp((0.27 - spot.y) * 5.5, 0, 1);
  return [0.165 + under * 0.28, 0.12 + under * 0.26, 0.085 + under * 0.24];
};
const SKIN_PINK = [0.5, 0.22, 0.2];
const WHITE = [0.8, 0.77, 0.72];

// `level`: 2 near, 1 middle, 0 far. The leader takes the near one with a torn ear and a scar.
export function buildRabbitGeometry(level, {isLeader = false} = {}) {
  const near = level === 2;
  const sides = [6, 8, 18][level];
  const steps = [1, 1, 4][level];
  const pieceList = [];
  const bodyColour = !isLeader ? furColour : (spot) => {
    const under = THREE.MathUtils.clamp((0.27 - spot.y) * 5.5, 0, 1);
    const scar = spot.x < -0.02 && Math.abs((spot.z - 0.45) - (spot.y - 0.41) * 0.85) < 0.011 && spot.y > 0.35 && spot.y < 0.48 && spot.z > 0.34;
    const grizzle = 0.5 + 0.5 * Math.sin(spot.z * 37 + spot.x * 23) * Math.sin(spot.y * 41 - spot.z * 11);
    return scar ? [0.55, 0.27, 0.24] : [0.028 + under * 0.07 + grizzle * 0.012, 0.025 + under * 0.06 + grizzle * 0.012, 0.028 + under * 0.058 + grizzle * 0.014];
  };
  const stationList = level === 0 ? [BODY[0], BODY[3], BODY[5], BODY[6], BODY[9], BODY[12]] : BODY;
  pieceList.push(paint(loft(stationList, {sides, steps}), bodyColour, FUR));
  pieceList.push(paint(ball(0.08, 0, 0.33, -0.475, [5, 7, 16][level], [3, 5, 12][level]), WHITE, FUR));        // the tail, a white ball

  // Legs: hind ones with a round thigh and a long flat foot, front ones thin with a small paw
  for (const half of [-1, 1]) {
    for (const isHind of [false, true]) {
      const part = (isHind ? 3 : 1) + (half > 0 ? 1 : 0);
      const pivot = isHind ? [half * 0.11, 0.27, -0.2] : [half * 0.09, 0.25, 0.14];
      const line = isHind
        ? [[half * 0.09, 0.29, -0.22, 0.05, 0.09], [half * 0.15, 0.24, -0.2, 0.075, 0.13], [half * 0.18, 0.15, -0.11, 0.05, 0.06], [half * 0.185, 0.06, -0.28, 0.028, 0.03], [half * 0.19, 0.024, -0.2, 0.032, 0.022], [half * 0.2, 0.02, 0.01, 0.03, 0.016]]
        : [[half * 0.085, 0.27, 0.15, 0.035, 0.055], [half * 0.1, 0.17, 0.16, 0.042, 0.048], [half * 0.1, 0.1, 0.18, 0.029, 0.029], [half * 0.1, 0.04, 0.215, 0.025, 0.025], [half * 0.1, 0.022, 0.25, 0.03, 0.02], [half * 0.1, 0.018, 0.29, 0.02, 0.013]];
      const lineNow = level === 0 ? [line[0], line[2], line[3], line[5]] : line;
      const legColour = isLeader ? bodyColour : (spot) => (spot.y < 0.05 ? [0.34, 0.27, 0.21] : furColour(spot));
      pieceList.push(paint(loft(lineNow, {sides: [3, 6, 10][level], steps: [1, 1, 3][level]}), legColour, part, pivot));
      if (near) for (const toe of [-1, 0, 1]) {        // furry toes, round at the front of the foot
        pieceList.push(paint(ball(0.015, line[5][0] + toe * 0.018, 0.017, line[5][2] + 0.004, 8, 6), legColour, part, pivot));
      }
    }
    // Ears and eyes
    const long = isLeader ? 0.5 : 0.34;        // his stand out above the gold crown at the end
    const earGrid = [{rows: 3, columns: 2}, {rows: 5, columns: 2}, {rows: 14, columns: 8}][level];
    const tornSide = isLeader && half > 0 ? 1 : 0;
    const earColour = isLeader ? [0.04, 0.035, 0.038] : [0.18, 0.13, 0.1];
    pieceList.push(paint(setEar(buildEar(long, level ? 0.058 : 0.07, {...earGrid, tornSide}), half), earColour, EAR));
    if (level > 0) pieceList.push(paint(setEar(buildEar(long * 0.9, 0.042, {...earGrid, tornSide}).translate(0, 0.008, 0.007), half), SKIN_PINK, EAR));        // its bare inside
    const [eyeX, eyeY, eyeZ] = EYE_SPOT;
    const eye = level === 0 ? new THREE.OctahedronGeometry(0.04).translate(half * eyeX, eyeY, eyeZ) : ball(near ? 0.035 : 0.037, half * eyeX * 0.91, eyeY, eyeZ, near ? 14 : 6, near ? 10 : 4);
    pieceList.push(paint(eye, [0.02, 0.01, 0.01], EYE));
    if (near) {
      pieceList.push(paint(new THREE.TorusGeometry(0.037, 0.008, 6, 18).rotateY(half * 1.15).translate(half * eyeX * 0.97, eyeY, eyeZ), [0.09, 0.05, 0.04], SKIN));
      pieceList.push(paint(ball(0.043, half * 0.03, 0.335, 0.528, 14, 10), isLeader ? [0.07, 0.06, 0.06] : [0.4, 0.34, 0.28], FUR));        // the two halves of the muzzle
      for (let number = 0; number < 6; number += 1) {
        const lift = (number - 2.5) * 0.014;
        const start = [half * 0.06, 0.338 + lift * 0.5, 0.55 - number * 0.006];
        pieceList.push(paint(loft([[...start, 0.0018, 0.0018], [half * (0.12 + number * 0.006), 0.35 + lift * 1.6, 0.55 - number * 0.016, 0.0012, 0.0012], [half * (0.185 + number * 0.008), 0.325 + lift * 2.4, 0.505 - number * 0.022, 0.0004, 0.0004]],
                                  {sides: 3, steps: 5}), [0.5, 0.45, 0.4], HARD));
      }
      // Two flat front teeth side by side; the leader shows them whole in an open mouth, with a short pair below
      const [root, tip] = isLeader ? [0.318, 0.235] : [0.312, 0.276];
      pieceList.push(paint(loft([[half * 0.0125, root, 0.55, 0.0125, 0.007], [half * 0.0125, (root + tip) / 2, 0.562, 0.0125, 0.006], [half * 0.012, tip, 0.556, 0.011, 0.003]], {sides: 8, steps: 4}), [0.88, 0.82, 0.66], HARD));
      if (isLeader) pieceList.push(paint(loft([[half * 0.01, 0.225, 0.505, 0.009, 0.006], [half * 0.01, 0.25, 0.518, 0.009, 0.005], [half * 0.01, 0.27, 0.515, 0.007, 0.002]], {sides: 6, steps: 3}), [0.85, 0.78, 0.6], HARD));
    }
  }
  if (level > 0) pieceList.push(paint(ball(0.018, 0, 0.366, 0.563, near ? 14 : 6, near ? 10 : 4).scale(1.25, 1, 1), SKIN_PINK, SKIN));
  if (near && !isLeader) pieceList.push(paint(loft([[0, 0.31, 0.36, 0.065, 0.037], [0, 0.302, 0.44, 0.054, 0.028], [0, 0.306, 0.51, 0.032, 0.016], [0, 0.312, 0.538, 0.005, 0.005]], {sides: 10, steps: 3}), furColour, FUR));
  if (isLeader) {        // the lower jaw hangs open, with the red of the mouth above it
    pieceList.push(paint(loft([[0, 0.29, 0.35, 0.07, 0.034], [0, 0.24, 0.435, 0.053, 0.024], [0, 0.216, 0.505, 0.034, 0.016], [0, 0.218, 0.535, 0.005, 0.005]], {sides: 12, steps: 4}), bodyColour, FUR));
    pieceList.push(paint(new THREE.SphereGeometry(1, 12, 8).scale(0.038, 0.026, 0.09).rotateX(0.28).translate(0, 0.282, 0.448), [0.12, 0.008, 0.008], SKIN));
    pieceList.push(paint(loft([[0, 0.25, 0.4, 0.025, 0.008], [0, 0.24, 0.475, 0.018, 0.007], [0, 0.25, 0.51, 0.004, 0.003]], {sides: 8, steps: 3}), [0.42, 0.1, 0.1], SKIN));
  }
  if (near && !isLeader) pieceList.push(buildHair(randomOf(11), 2600, 1.9));        // hairs that stand out of the near ones, so no rabbit is smooth

  return mergeGeometries(pieceList);
}

// The rabbits' light: a rim on wet fur and eyes that flash. One set of uniforms for all of them.
export const buildRabbitLook =() => ({rimColour: {value: new THREE.Color(0.5, 0.6, 0.8)}, eyeColour: {value: new THREE.Color(1, 0.2, 0.05)}, eyeShine: {value: 2}, flashSeed: {value: 0}});

export function buildRabbitMaterial(look,{isLeader = false} = {}) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: isLeader ? 0.3 : 0.48, side: THREE.DoubleSide, envMapIntensity: isLeader ? 0.75 : 0.5});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float aPart; attribute vec3 aPivot; attribute vec3 aAnim; varying float vPart, vSeed; varying vec3 vAt;
        bool isLeg() { return aPart > 0.5 && aPart < 4.5; }
        // it hops: the front legs land one after the other, the hind legs push off together
        float legLate() { return aPart < 2.5 ? (aPart - 1.0) * 0.45 : 3.1 + (aPart - 3.0) * 0.12; }
        float legAngle() { return sin(aAnim.x + legLate()) * (aPart < 2.5 ? 0.6 : 0.85) * aAnim.y; }`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        if (isLeg()) { float a = legAngle(); objectNormal.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * objectNormal.yz; }`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vAt = position; vPart = aPart; vSeed = aAnim.z;
        float bend = sin(aAnim.x + 1.6) * aAnim.y;
        if (isLeg()) {
          float a = legAngle(); vec2 rel = transformed.yz - aPivot.yz;
          transformed.yz = aPivot.yz + mat2(cos(a), sin(a), -sin(a), cos(a)) * rel;
          transformed.y += max(0.0, cos(aAnim.x + legLate())) * 0.07 * aAnim.y * clamp((aPivot.y - position.y) * 5.0, 0.0, 1.0);
        } else if (aPart > 4.5 && aPart < 5.5) {
          float d = clamp((position.y - 0.47) / 0.34, 0.0, 1.0);        // the ears lie back in the hop and swing up again
          transformed.z -= d * d * (0.1 + 0.07 * sin(aAnim.x + 0.8)) * aAnim.y;
          transformed.x += d * d * 0.025 * sin(aAnim.x * 0.5 + aAnim.z * 6.28);
        }
        transformed.y += bend * 0.07 * cos(position.z * 3.4) + abs(sin(aAnim.x * 0.5)) * ${HOP} * aAnim.y;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 rimColour, eyeColour; uniform float eyeShine, flashSeed; varying float vPart, vSeed; varying vec3 vAt;
        float furChance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float furNoise(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(furChance(i), furChance(i + vec3(1,0,0)), f.x), mix(furChance(i + vec3(0,1,0)), furChance(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(furChance(i + vec3(0,0,1)), furChance(i + vec3(1,0,1)), f.x), mix(furChance(i + vec3(0,1,1)), furChance(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        bool isFur = vPart < 5.5;
        float fur = 0.5;
        if (isFur) {
          float far_ = clamp(fwidth(vAt.z) * 60.0, 0.0, 1.0);        // streaks smaller than a dot of the picture would flicker
          fur = mix(furNoise(vAt * vec3(95.0, 95.0, 22.0)) * 0.6 + furNoise(vAt * vec3(34.0, 34.0, 9.0)) * 0.4, 0.5, far_);
          fur = smoothstep(0.22, 0.78, fur);
          float coat = fract(vSeed * 3.77);        // every sixth rabbit is white, every eighth is fawn
          diffuseColor.rgb *= (0.25 + 1.5 * fur) * (coat > 0.83 ? 3.4 : coat > 0.71 ? 1.9 : 1.0);
        }
        diffuseColor.rgb *= mix(vec3(1.22, 0.96, 0.76), vec3(0.72, 0.76, 0.86), fract(vSeed * 7.31));`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        if (vPart > 6.5 && vPart < 8.5) roughnessFactor = 0.08;
        else if (vPart < 5.5) roughnessFactor = clamp(roughnessFactor + (0.5 - fur) * 0.5, 0.2, 0.9);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if (isFur) {                                              // the streaks of the coat catch the light
          vec3 across = dFdx(-vViewPosition), down = dFdy(-vViewPosition);
          vec3 one = cross(down, normal), two = cross(normal, across);
          float det = dot(across, one);
          vec3 slope = sign(det) * (dFdx(fur) * one + dFdy(fur) * two);
          normal = normalize(abs(det) * normal - slope * 0.02 * length(vViewPosition) * 0.12 + vec3(0.0, 0.0, 1e-9));
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float edge = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
        totalEmissiveRadiance += rimColour * edge * edge * edge * (vPart < 5.5 ? 0.12 + fur * fur * 1.3 : 0.4);
        if (vPart > 6.5 && vPart < 7.5) totalEmissiveRadiance = eyeColour * eyeShine * (fract(vSeed * 13.7 + flashSeed) > 0.35 ? 1.0 : 0.35);`);
  };
  material.customProgramCacheKey = () => "swarm-rabbit";
  return material;
}

// Many rabbits drawn at once. `aAnim`: the step of its hop, how far its legs swing, and a number of its own
export function buildPack(geometry, material, most) {
  const own = geometry.clone();
  const anim = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
  own.setAttribute("aAnim", anim);
  const mesh = new THREE.InstancedMesh(own, material, most);
  mesh.frustumCulled = false;
  let used = 0;
  mesh.begin = () => { used = 0; };
  mesh.add = (matrix, step, gait, seed) => {
    if (used >= most) return;
    mesh.instanceMatrix.array.set(matrix.elements, used * 16);
    anim.array[used * 3] = step;
    anim.array[used * 3 + 1] = gait;
    anim.array[used * 3 + 2] = seed;
    used += 1;
  };
  mesh.end = () => {
    mesh.count = used;
    mesh.instanceMatrix.needsUpdate = true;
    anim.needsUpdate = true;
  };
  return mesh;
}

// The crown of iron: a dented band with uneven points, one of them broken off
function buildIronCrown() {
  const group = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({color: 0x57494a, metalness: 0.85, roughness: 0.42, side: THREE.DoubleSide});
  const rust = new THREE.MeshStandardMaterial({color: 0x6b3520, metalness: 0.6, roughness: 0.6});
  const band = new THREE.CylinderGeometry(0.082, 0.09, 0.036, 40, 2, true);
  const spots = band.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const turn = Math.atan2(spots.getZ(index), spots.getX(index));
    spots.setY(index, spots.getY(index) + Math.sin(turn * 3 + 1) * 0.003);
  }
  band.computeVertexNormals();
  group.add(new THREE.Mesh(band, iron));
  for (const [y, radius] of [[-0.018, 0.091], [0.018, 0.084]]) group.add(new THREE.Mesh(new THREE.TorusGeometry(radius, 0.007, 8, 40).rotateX(Math.PI / 2).translate(0, y, 0), rust));
  [0.075, 0.048, 0.062, 0.016, 0.055, 0.07, 0.045].forEach((high, number) => {
    const turn = (number / 7) * Math.PI * 2 + 1.35;
    const spike = new THREE.ConeGeometry(0.018, high, 4).translate(0, high / 2 + 0.014, 0).rotateZ(number === 5 ? 0.3 : 0);
    const mesh = new THREE.Mesh(spike, iron);
    mesh.position.set(Math.cos(turn) * 0.084, 0, Math.sin(turn) * 0.084);
    mesh.rotation.y = -turn;
    group.add(mesh);
    const stud = new THREE.Mesh(ball(0.009, 0, 0, 0), rust);
    stud.position.set(Math.cos(turn + 0.45) * 0.09, 0, Math.sin(turn + 0.45) * 0.09);
    group.add(stud);
  });
  return group;
}

// Thousands of thin hairs that lie back along the body and stand out against the light
function buildHair(random, amount = 26000, thick = 1, dark = false) {
  const spotList = [];
  const normalList = [];
  const colourList = [];
  const stationList = BODY.slice(1);
  const lengthList = stationList.slice(1).map((station, place) => Math.abs(station[2] - stationList[place][2]) * (station[3] + station[4]));
  const total = lengthList.reduce((sum, value) => sum + value, 0);
  lengthList.forEach((long, place) => {
    const [one, two] = [stationList[place], stationList[place + 1]];
    const count = Math.round((long / total) * amount);
    for (let number = 0; number < count; number += 1) {
      const share = random();
      const turn = random() * Math.PI * 2;
      const [x, y, z, rx, ry] = one.map((value, axis) => value + (two[axis] - value) * share);
      const normal = new THREE.Vector3(Math.cos(turn) / rx, Math.sin(turn) / ry, (ry - (place ? stationList[place - 1][4] : 0)) * 0).normalize();
      const root = new THREE.Vector3(x + Math.cos(turn) * rx * 0.97, y + Math.sin(turn) * ry * 0.97, z);
      const face = THREE.MathUtils.clamp((z - 0.3) / 0.35, 0, 1);
      if (Math.hypot(Math.abs(root.x) - EYE_SPOT[0], root.y - EYE_SPOT[1], root.z - EYE_SPOT[2]) < 0.055) continue;
      const long_ = (0.028 + random() * 0.05) * (1 - face * 0.72);
      const way = normal.clone().multiplyScalar(0.4 + random() * 0.35).add(new THREE.Vector3((random() - 0.5) * 0.35, (random() - 0.5) * 0.35 - 0.12, -0.9)).normalize();
      const tip = root.clone().addScaledVector(way, long_);
      const wide = new THREE.Vector3().crossVectors(way, normal).normalize().multiplyScalar(0.0022 * thick);
      const under = THREE.MathUtils.clamp((0.27 - root.y) * 5.5, 0, 1);
      const scar = root.x < -0.02 && Math.abs((z - 0.45) - (root.y - 0.41) * 0.85) < 0.02 && z > 0.34;
      if (scar) continue;
      const silver = random() < 0.1 ? (dark ? 0.1 : 0.3) : 0;
      for (const [spot, light] of [[root.clone().add(wide), 0.6], [root.clone().sub(wide), 0.6], [tip, 1.9]]) {
        spotList.push(spot.x, spot.y, spot.z);
        normalList.push(normal.x, normal.y, normal.z);
        const part = dark ? 0.42 : 1;        // the leader's coat is dark and wet
        const [red, green, blue] = dark ? [0.085 + under * 0.2, 0.072 + under * 0.17, 0.066 + under * 0.15] : furColour(root);
        colourList.push(red * light * part + silver, green * light * part + silver, blue * light * part + silver * 1.15);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normalList, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colourList, 3));
  geometry.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(spotList.length / 3).fill(FUR), 1));
  geometry.setAttribute("aPivot", new THREE.BufferAttribute(new Float32Array(spotList.length), 3));
  geometry.setIndex(Array.from({length: spotList.length / 3}, (_, index) => index));
  return geometry;
}

// The leader: `set(matrix, step, gait)` places him; `group` holds his body, his hair and his crown
export function buildLeader(look, random) {
  const own = {...look, rimColour: {value: new THREE.Color(0.5, 0.7, 1.2)}};        // his own cold rim of light
  const material = buildRabbitMaterial(own, {isLeader: true});
  const body = buildPack(buildRabbitGeometry(2, {isLeader: true}), material, 1);
  const hair = buildPack(buildHair(random, 30000, 1, true), material, 1);
  const crown = buildIronCrown();
  const holder = new THREE.Group();
  crown.position.set(-0.008, 0.49, CROWN_Z);        // round the roots of his ears, which stand up through it
  crown.rotation.set(-0.06, 0, 0.14);
  crown.scale.setScalar(1.05);
  holder.add(crown);
  holder.matrixAutoUpdate = false;
  const group = new THREE.Group();
  group.add(body, hair, holder);
  return {group, crown, rim: own.rimColour.value, set(matrix, step, gait) {
    for (const mesh of [body, hair]) {
      mesh.begin();
      mesh.add(matrix, step, gait, 0.42);
      mesh.end();
    }
    holder.matrix.makeTranslation(0, Math.sin(step + 1.6) * gait * 0.07 * Math.cos(CROWN_Z * 3.4) + Math.abs(Math.sin(step * 0.5)) * HOP * gait, 0).premultiply(matrix);
    holder.matrixWorldNeedsUpdate = true;
  }};
}
