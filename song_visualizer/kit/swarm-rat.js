// The rats of the swarm: lofted bodies in three levels of detail, their animation in the vertex shader, and the leader with real fur and an iron crown.
// A rat looks along +z, stands on y = 0 and is about 1.1 long without the tail.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildRandom as randomOf} from "./song.js";

export const FUR = 0, TAIL = 5, EYE = 7, SKIN = 8, HARD = 9, CLAW = 10;        // parts 1 to 4 are the legs, 11 to 14 the claws of each leg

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

// A round ear, cupped to the front; with `isTorn` a wedge is missing at its upper edge
function buildEar(half, radius, sides, isTorn) {
  const spotList = [];
  const indexList = [];
  const rings = 4;
  for (let ring = 0; ring <= rings; ring += 1) {
    for (let corner = 0; corner <= sides; corner += 1) {
      const turn = (corner / sides) * Math.PI * 2;
      let far = (ring / rings) * radius;
      if (isTorn && Math.sin(turn) > 0.45 && Math.cos(turn - 0.2) * half > -0.05 && Math.cos(turn) * half < 0.55) far *= 0.42 + 0.14 * (corner % 2);
      spotList.push(Math.cos(turn) * far, Math.sin(turn) * far * 1.08, (ring / rings) ** 2 * radius * 0.42);
    }
  }
  for (let ring = 0; ring < rings; ring += 1) for (let corner = 0; corner < sides; corner += 1) {
    const here = ring * (sides + 1) + corner;
    const next = here + sides + 1;
    indexList.push(here, next, here + 1, here + 1, next, next + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  return geometry.rotateY(half * 0.55).rotateX(-0.22).rotateZ(-half * 0.32).translate(half * 0.093, 0.418, 0.3);
}

const BODY = [[0, 0.232, 0.665, 0.012, 0.012], [0, 0.236, 0.63, 0.033, 0.03], [0, 0.248, 0.56, 0.054, 0.052], [0, 0.268, 0.48, 0.083, 0.081], [0, 0.29, 0.39, 0.113, 0.11], [0, 0.29, 0.31, 0.11, 0.11],
              [0, 0.275, 0.245, 0.092, 0.097], [0, 0.285, 0.15, 0.128, 0.142], [0, 0.29, 0.02, 0.158, 0.168], [0, 0.31, -0.14, 0.19, 0.205], [0, 0.29, -0.28, 0.176, 0.185], [0, 0.245, -0.38, 0.112, 0.125], [0, 0.2, -0.445, 0.04, 0.045]];
const TAIL_LINE = [[0, 0.2, -0.41, 0.048, 0.048], [0, 0.11, -0.58, 0.034, 0.034], [0, 0.05, -0.78, 0.028, 0.028], [0, 0.035, -1.02, 0.022, 0.022], [0, 0.05, -1.27, 0.016, 0.016], [0, 0.1, -1.5, 0.006, 0.006]];

const furColour = (spot) => {
  const under = THREE.MathUtils.clamp((0.3 - spot.y) * 5.5, 0, 1);
  return [0.105 + under * 0.17, 0.078 + under * 0.14, 0.062 + under * 0.115];
};
const SKIN_PINK = [0.36, 0.17, 0.15];

// `level`: 2 near, 1 middle, 0 far. The leader takes the near one with a torn ear and a scar.
export function buildRatGeometry(level, {isLeader = false} = {}) {
  const near = level === 2;
  const sides = [6, 8, 18][level];
  const steps = [1, 1, 4][level];
  const pieceList = [];
  const bodyColour = !isLeader ? furColour : (spot) => {
    const under = THREE.MathUtils.clamp((0.29 - spot.y) * 5.5, 0, 1);
    const scar = spot.x < -0.02 && Math.abs((spot.z - 0.43) - (spot.y - 0.31) * 0.85) < 0.011 && spot.y > 0.255 && spot.y < 0.39 && spot.z > 0.34;
    const grizzle = 0.5 + 0.5 * Math.sin(spot.z * 37 + spot.x * 23) * Math.sin(spot.y * 41 - spot.z * 11);
    return scar ? [0.55, 0.27, 0.24] : [0.028 + under * 0.07 + grizzle * 0.012, 0.025 + under * 0.06 + grizzle * 0.012, 0.028 + under * 0.058 + grizzle * 0.014];
  };
  const stationList = level === 0 ? [BODY[0], BODY[3], BODY[5], BODY[6], BODY[9], BODY[12]] : BODY;
  pieceList.push(paint(loft(stationList, {sides, steps}), bodyColour, FUR));
  const tailLine = level === 0 ? [TAIL_LINE[0], TAIL_LINE[2], TAIL_LINE[4], TAIL_LINE[5]] : TAIL_LINE;
  pieceList.push(paint(loft(tailLine.map(([x, y, z, rx, ry]) => [x, y, z, rx * (level ? 1 : 1.4), ry * (level ? 1 : 1.4)]), {sides: [3, 5, 9][level], steps: [1, 2, 5][level]}), [0.27, 0.14, 0.125], TAIL));

  // Legs: hind ones with a thick thigh and a long foot, front ones thin with a small paw
  for (const half of [-1, 1]) {
    for (const isHind of [false, true]) {
      const part = (isHind ? 3 : 1) + (half > 0 ? 1 : 0);
      const pivot = isHind ? [half * 0.11, 0.27, -0.2] : [half * 0.09, 0.25, 0.14];
      const line = isHind
        ? [[half * 0.09, 0.28, -0.2, 0.04, 0.07], [half * 0.15, 0.22, -0.17, 0.062, 0.1], [half * 0.175, 0.15, -0.1, 0.04, 0.05], [half * 0.18, 0.065, -0.235, 0.022, 0.024], [half * 0.185, 0.022, -0.19, 0.022, 0.018], [half * 0.19, 0.016, -0.075, 0.018, 0.012]]
        : [[half * 0.085, 0.26, 0.15, 0.03, 0.05], [half * 0.12, 0.17, 0.13, 0.042, 0.05], [half * 0.13, 0.11, 0.15, 0.028, 0.028], [half * 0.125, 0.04, 0.205, 0.019, 0.019], [half * 0.125, 0.016, 0.25, 0.024, 0.014], [half * 0.125, 0.012, 0.29, 0.012, 0.008]];
      const lineNow = level === 0 ? [line[0], line[2], line[3], line[5]] : line;
      pieceList.push(paint(loft(lineNow, {sides: [3, 6, 10][level], steps: [1, 1, 3][level]}), (spot) => (spot.y < 0.06 ? SKIN_PINK : furColour(spot)), part, pivot));
      if (near) for (const toe of [-1, 0, 1]) {
        const [x, y, z] = [line[4][0], 0.014, line[4][2] + 0.02];
        pieceList.push(paint(loft([[x + toe * 0.01, y, z, 0.01, 0.009], [x + toe * 0.028, y, z + 0.04, 0.007, 0.007], [x + toe * 0.038, 0.004, z + 0.062, 0.002, 0.002]], {sides: 5, steps: 2}), SKIN_PINK, part, pivot));
        const sharp = isLeader ? 1.7 : 1;        // the claw, hooked into the ground
        pieceList.push(paint(loft([[x + toe * 0.037, 0.01, z + 0.058, 0.0055 * sharp, 0.0055 * sharp], [x + toe * 0.044, 0.016, z + 0.058 + 0.022 * sharp, 0.003 * sharp, 0.003 * sharp], [x + toe * 0.048, -0.002, z + 0.058 + 0.038 * sharp, 0.0004, 0.0004]], {sides: 4, steps: 3}), [0.55, 0.45, 0.33], CLAW + part, pivot));
      }
    }
    // Ears and eyes
    if (level > 0) {
      const ear = buildEar(half, 0.072, level === 2 ? 20 : 8, isLeader && half > 0);
      pieceList.push(paint(ear, (spot) => (Math.hypot(spot.x - half * 0.093, spot.y - 0.418) < 0.046 ? [0.3, 0.13, 0.12] : [0.13, 0.08, 0.07]), FUR));
    } else {
      pieceList.push(paint(new THREE.CircleGeometry(0.085, 5).rotateY(half * 0.4).translate(half * 0.095, 0.42, 0.3), [0.14, 0.09, 0.08], FUR));
      pieceList.push(paint(new THREE.CircleGeometry(0.085, 5).rotateY(Math.PI + half * 0.4).translate(half * 0.095, 0.42, 0.296), [0.14, 0.09, 0.08], FUR));
    }
    const eye = level === 0 ? new THREE.OctahedronGeometry(0.036).translate(half * 0.1, 0.33, 0.45) : ball(near ? 0.024 : 0.028, half * 0.086, 0.322, 0.452, near ? 14 : 6, near ? 10 : 4);
    pieceList.push(paint(eye, [0.02, 0.01, 0.01], EYE));
    if (near) {
      pieceList.push(paint(new THREE.TorusGeometry(0.026, 0.008, 6, 14).rotateY(half * 1.05).translate(half * 0.083, 0.322, 0.452), [0.09, 0.045, 0.04], SKIN));
      for (let number = 0; number < 6; number += 1) {
        const lift = (number - 2.5) * 0.014;
        const start = [half * 0.045, 0.245 + lift * 0.5, 0.58 - number * 0.008];
        pieceList.push(paint(loft([[...start, 0.0022, 0.0022], [half * (0.15 + number * 0.008), 0.262 + lift * 2.1, 0.6 - number * 0.022, 0.0015, 0.0015], [half * (0.27 + number * 0.014), 0.22 + lift * 3.6, 0.54 - number * 0.035, 0.0004, 0.0004]],
                                  {sides: 3, steps: 5}), [0.5, 0.45, 0.4], HARD));
      }
      if (isLeader) {        // long yellow front teeth, fangs below, in an open mouth
        pieceList.push(paint(loft([[half * 0.015, 0.212, 0.625, 0.014, 0.009], [half * 0.016, 0.165, 0.655, 0.012, 0.008], [half * 0.014, 0.118, 0.632, 0.0015, 0.0015]], {sides: 8, steps: 5}), [0.85, 0.62, 0.22], HARD));
        pieceList.push(paint(loft([[half * 0.014, 0.118, 0.565, 0.008, 0.007], [half * 0.015, 0.155, 0.6, 0.006, 0.005], [half * 0.013, 0.19, 0.595, 0.001, 0.001]], {sides: 6, steps: 4}), [0.8, 0.6, 0.3], HARD));
        for (let tooth = 0; tooth < 3; tooth += 1) pieceList.push(paint(new THREE.ConeGeometry(0.006, 0.024, 5).rotateX(Math.PI).translate(half * (0.04 - tooth * 0.003), 0.205, 0.53 - tooth * 0.035), [0.8, 0.7, 0.45], HARD));
      } else pieceList.push(paint(loft([[half * 0.012, 0.215, 0.615, 0.01, 0.006], [half * 0.012, 0.19, 0.625, 0.008, 0.005], [half * 0.011, 0.166, 0.612, 0.002, 0.002]], {sides: 6, steps: 3}), [0.7, 0.48, 0.16], HARD));
      pieceList.push(paint(ball(0.008, half * 0.014, 0.242, 0.668, 6, 5), [0.02, 0.008, 0.008], SKIN));
    }
  }
  if (level > 0) pieceList.push(paint(ball(0.025, 0, 0.234, 0.652, near ? 14 : 6, near ? 10 : 4), [0.3, 0.12, 0.12], SKIN));
  if (near && !isLeader) pieceList.push(paint(loft([[0, 0.2, 0.36, 0.06, 0.03], [0, 0.19, 0.48, 0.045, 0.022], [0, 0.2, 0.575, 0.022, 0.012], [0, 0.207, 0.595, 0.004, 0.004]], {sides: 10, steps: 3}), furColour, FUR));
  if (isLeader) {        // the lower jaw hangs open, with the red of the mouth above it
    pieceList.push(paint(loft([[0, 0.17, 0.35, 0.06, 0.028], [0, 0.128, 0.47, 0.042, 0.02], [0, 0.11, 0.56, 0.024, 0.013], [0, 0.112, 0.595, 0.004, 0.004]], {sides: 12, steps: 4}), bodyColour, FUR));
    pieceList.push(paint(new THREE.SphereGeometry(1, 12, 8).scale(0.036, 0.022, 0.1).rotateX(0.28).translate(0, 0.17, 0.47), [0.12, 0.008, 0.008], SKIN));
    pieceList.push(paint(loft([[0, 0.14, 0.42, 0.025, 0.008], [0, 0.132, 0.53, 0.018, 0.007], [0, 0.145, 0.575, 0.004, 0.003]], {sides: 8, steps: 3}), [0.42, 0.1, 0.1], SKIN));
  }
  if (near && !isLeader) pieceList.push(buildHair(randomOf(11), 2600, 1.9));        // hairs that stand out of the near ones, so no rat is smooth

  return mergeGeometries(pieceList);
}

// The rats' light: a rim on wet fur and eyes that flash. One set of uniforms for all of them.
export const buildRatLook = () => ({rimColour: {value: new THREE.Color(0.5, 0.6, 0.8)}, eyeColour: {value: new THREE.Color(1, 0.2, 0.05)}, eyeShine: {value: 2}, flashSeed: {value: 0}});

export function buildRatMaterial(look, {isLeader = false} = {}) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: isLeader ? 0.3 : 0.48, side: THREE.DoubleSide, envMapIntensity: isLeader ? 0.75 : 0.5});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float aPart; attribute vec3 aPivot; attribute vec3 aAnim; varying float vPart, vSeed; varying vec3 vAt;
        float limb() { return aPart > ${CLAW}.5 ? aPart - ${CLAW}.0 : aPart; }        // a claw moves with its leg
        float legLate() { float leg = limb(); return leg < 2.5 ? (leg - 1.0) * 0.9 : 3.3 + (leg - 3.0) * 0.9; }
        float legAngle() { return sin(aAnim.x + legLate()) * 0.72 * aAnim.y; }`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        if (limb() > 0.5 && limb() < 4.5) { float a = legAngle(); objectNormal.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * objectNormal.yz; }`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vAt = position; vPart = aPart > ${CLAW}.5 ? ${HARD}.0 : aPart; vSeed = aAnim.z;
        float bend = sin(aAnim.x + 1.6) * aAnim.y;
        if (limb() > 0.5 && limb() < 4.5) {
          float a = legAngle(); vec2 rel = transformed.yz - aPivot.yz;
          transformed.yz = aPivot.yz + mat2(cos(a), sin(a), -sin(a), cos(a)) * rel;
          transformed.y += max(0.0, cos(aAnim.x + legLate())) * 0.07 * aAnim.y * clamp((aPivot.y - position.y) * 5.0, 0.0, 1.0);
        } else if (aPart > 4.5 && aPart < 5.5) {
          float d = clamp((-0.42 - position.z) / 1.05, 0.0, 1.0);
          transformed.x += sin(aAnim.x * 0.55 - d * 4.6 + aAnim.z * 6.28) * 0.24 * d;
          transformed.y += (sin(aAnim.x - d * 3.0) * 0.06 + 0.2 * d * aAnim.y) * d;
        }
        transformed.y += bend * 0.05 * cos(position.z * 3.4) + abs(sin(aAnim.x * 0.5)) * 0.04 * aAnim.y;`);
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
        bool isFur = vPart < 4.5;
        float fur = 0.5;
        if (isFur) {
          float far_ = clamp(fwidth(vAt.z) * 60.0, 0.0, 1.0);        // streaks smaller than a dot of the picture would flicker
          fur = mix(furNoise(vAt * vec3(95.0, 95.0, 22.0)) * 0.6 + furNoise(vAt * vec3(34.0, 34.0, 9.0)) * 0.4, 0.5, far_);
          fur = smoothstep(0.22, 0.78, fur);
          diffuseColor.rgb *= 0.25 + 1.5 * fur;
        } else if (vPart < 5.5) diffuseColor.rgb *= 0.82 + 0.3 * step(0.45, fract(vAt.z * 38.0));
        diffuseColor.rgb *= mix(vec3(1.22, 0.96, 0.76), vec3(0.72, 0.76, 0.86), fract(vSeed * 7.31));`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        if (vPart > 6.5 && vPart < 8.5) roughnessFactor = 0.08;
        else if (vPart < 4.5) roughnessFactor = clamp(roughnessFactor + (0.5 - fur) * 0.5, 0.2, 0.9);`)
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
        totalEmissiveRadiance += rimColour * edge * edge * edge * (vPart < 4.5 ? 0.12 + fur * fur * 1.3 : 0.4);
        if (vPart > 6.5 && vPart < 7.5) totalEmissiveRadiance = eyeColour * eyeShine * (fract(vSeed * 13.7 + flashSeed) > 0.35 ? 1.0 : 0.35);`);
  };
  material.customProgramCacheKey = () => "swarm-rat";
  return material;
}

// Many rats drawn at once. `aAnim`: the step of its gallop, how far its legs swing, and a number of its own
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
      if (face > 0.3 && Math.hypot(Math.abs(root.x) - 0.086, root.y - 0.322, root.z - 0.452) < 0.05) continue;
      const long_ = (0.028 + random() * 0.05) * (1 - face * 0.72);
      const way = normal.clone().multiplyScalar(0.4 + random() * 0.35).add(new THREE.Vector3((random() - 0.5) * 0.35, (random() - 0.5) * 0.35 - 0.12, -0.9)).normalize();
      const tip = root.clone().addScaledVector(way, long_);
      const wide = new THREE.Vector3().crossVectors(way, normal).normalize().multiplyScalar(0.0022 * thick);
      const under = THREE.MathUtils.clamp((0.29 - root.y) * 5.5, 0, 1);
      const scar = root.x < -0.02 && Math.abs((z - 0.43) - (root.y - 0.31) * 0.85) < 0.02 && z > 0.34;
      if (scar) continue;
      const silver = random() < 0.1 ? (dark ? 0.1 : 0.3) : 0;
      for (const [spot, light] of [[root.clone().add(wide), 0.6], [root.clone().sub(wide), 0.6], [tip, 1.9]]) {
        spotList.push(spot.x, spot.y, spot.z);
        normalList.push(normal.x, normal.y, normal.z);
        const part = dark ? 0.42 : 1;        // the leader's coat is dark and wet
        colourList.push((0.085 + under * 0.2) * light * part + silver, (0.072 + under * 0.17) * light * part + silver, (0.066 + under * 0.15) * light * part + silver * 1.15);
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
  const material = buildRatMaterial(own, {isLeader: true});
  const body = buildPack(buildRatGeometry(2, {isLeader: true}), material, 1);
  const hair = buildPack(buildHair(random, 30000, 1, true), material, 1);
  const crown = buildIronCrown();
  const holder = new THREE.Group();
  crown.position.set(-0.012, 0.415, 0.34);
  crown.rotation.set(0.14, 0, 0.16);
  crown.scale.setScalar(0.92);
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
    holder.matrix.makeTranslation(0, Math.sin(step + 1.6) * gait * 0.05 * Math.cos(0.34 * 3.4) + Math.abs(Math.sin(step * 0.5)) * 0.04 * gait, 0).premultiply(matrix);
    holder.matrixWorldNeedsUpdate = true;
  }};
}
