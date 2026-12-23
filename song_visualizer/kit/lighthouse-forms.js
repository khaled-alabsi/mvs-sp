// What the black liquid makes of itself besides the sea's own surface: the ring of equalizer spikes with a rim of light, the single curious
// spikes of the intro, hands without a body, a forest of blades, a staircase, a horse herd of waves. Also the drowned town under the surface.
import * as THREE from "three";
import {BANDS, LIQUID, SKY} from "./lighthouse-glsl.js";
import {EYE, POOL_AWAY, throatHeight} from "./lighthouse-sea.js";

// The liquid's skin on a shaped mesh. `aGlow`: a colour of light on its rim and tip, black for none
export function buildOil(shared, more = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {...shared},
    ...more,
    vertexShader: `${SKY}
      #ifdef GLOWS
        attribute vec3 aGlow;
      #endif
      varying vec3 vSpot, vNormal_, vGlow; varying float vHigh;
      void main() {
        vec3 place = position;
        vec3 way = normal;
        // The skin creeps: nothing made of this liquid is ever stiff
        place += normal * (noise3(position * 2.4 + vec3(0.0, -uNow * 1.7, 0.0)) - 0.5) * 0.14;
        vec4 spot = vec4(place, 1.0);
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot;
          way = mat3(instanceMatrix) * (way / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
        #endif
        spot = modelMatrix * spot;
        vSpot = spot.xyz;
        vNormal_ = normalize(mat3(modelMatrix) * way);
        vHigh = position.y;
        vGlow = vec3(0.0);
        #ifdef GLOWS
          vGlow = aGlow;
        #endif
        gl_Position = projectionMatrix * viewMatrix * spot;
      }`,
    fragmentShader: `${SKY}
      ${LIQUID}
      varying vec3 vSpot, vNormal_, vGlow; varying float vHigh;
      void main() {
        vec3 normal_ = normalize(vNormal_) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 colour = liquidColour(vSpot, normal_, cameraPosition, 0.15);
        float facing = abs(dot(normal_, normalize(cameraPosition - vSpot)));
        colour += vGlow * (pow(1.0 - facing, 2.5) * 1.6 + smoothstep(0.82, 1.0, vHigh) * 2.6);
        // A rim of the sky's light, so a shape made of the liquid stands out from the liquid
        colour += (uOther * 0.7 + uGlow * 0.5) * pow(1.0 - facing, 3.0) * 0.55 * (1.0 + uBeat);
        gl_FragColor = vec4(mist(colour, vSpot, cameraPosition), 1.0);
      }`,
  });
}

// A spike of iron liquid: a wide foot drawn up with hollow flanks to a needle. One unit high and one unit wide at the foot
function buildSpikeShape(round = 20, up = 26) {
  const points = Array.from({length: up + 1}, (_, number) => {
    const share = number / up;
    return new THREE.Vector2(number === up ? 0.001 : Math.pow(1 - share, 2.3) * 0.94 + 0.06 * (1 - share) + 0.006, share);
  });

  return new THREE.LatheGeometry([new THREE.Vector2(1.35, -0.12), ...points], round);
}

function buildInstances(geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;

  return mesh;
}

const UP = new THREE.Vector3(0, 1, 0);

// 0 inside the pool of the beam, 1 well outside it: what the liquid makes shrinks from the light
const outOfPool = (x, z, turn) => {
  const [dx, dz] = [x - Math.cos(turn) * POOL_AWAY, z - Math.sin(turn) * POOL_AWAY];

  return THREE.MathUtils.smoothstep(Math.hypot((dx * Math.cos(turn) + dz * Math.sin(turn)) / 13, (dz * Math.cos(turn) - dx * Math.sin(turn)) / 6.5), 0.8, 1.7);
};

// Tall spikes round the rock, one group of three for each band, mirrored left and right
export function buildEqualizer(shared, random) {
  const GROUPS = 32;
  const geometry = buildSpikeShape();
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(GROUPS * 2 * 3 * 3), 3);
  geometry.setAttribute("aGlow", glow);
  const mesh = buildInstances(geometry, buildOil(shared, {defines: {GLOWS: 1}}), GROUPS * 2 * 3);
  const list = [];
  for (let side = 0; side < 2; side += 1) {
    for (let group = 0; group < GROUPS; group += 1) {
      for (let number = 0; number < 3; number += 1) {
        const turn = (side ? -1 : 1) * ((group + 0.5) / GROUPS) * Math.PI + (number - 1) * 0.022 + (random() - 0.5) * 0.012;
        list.push({turn, group, side: number - 1, away: 21.5 + (number === 1 ? 0 : 1.5) + random() * 0.7, own: number === 1 ? 1 : 0.55 + random() * 0.2});
      }
    }
  }
  const colour = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const axis = new THREE.Vector3();

  return {mesh, show({level, kick, grow, eye, bright, turn}) {
    mesh.visible = grow > 0.01;
    if (!mesh.visible) return;
    list.forEach((one, index) => {
      const band = level[Math.floor(one.group / GROUPS * BANDS)];
      let high = grow * one.own * (0.5 + band ** 1.4 * 9.5) * (0.78 + kick * 0.34);
      spot.set(Math.sin(one.turn) * one.away, -0.15, Math.cos(one.turn) * one.away);
      high *= (0.15 + 0.85 * THREE.MathUtils.smoothstep(Math.hypot(spot.x - eye.x, spot.z - eye.z), 3.5, 11)) * outOfPool(spot.x, spot.z, turn);
      axis.set(Math.cos(one.turn), 0, -Math.sin(one.turn));
      turned.setFromAxisAngle(axis, 0.1 + 0.05 * Math.sin(one.turn * 7));
      matrix.compose(spot, turned, size.set(0.85 + high * 0.1, Math.max(0.05, high), 0.85 + high * 0.1));
      mesh.setMatrixAt(index, matrix);
      colour.setHSL((0.48 + one.group / GROUPS * 0.62) % 1, 1, 0.55).multiplyScalar((0.12 + band * 1.2 + kick * 0.25) * bright);
      glow.setXYZ(index, colour.r, colour.g, colour.b);
    });
    mesh.instanceMatrix.needsUpdate = glow.needsUpdate = true;
  }};
}

// Single spikes that rise on the first beats and bend their tips to the light, like curious animals
export function buildCurious(shared, random) {
  const list = Array.from({length: 11}, (_, number) => {
    const turn = -1.5 + number * 0.29 + random() * 0.12;
    return {x: Math.sin(turn) * (20 + random() * 16), z: Math.cos(turn) * (20 + random() * 16), high: 3.5 + random() * 4.5, late: number, sway: random() * 6};
  });
  const geometry = buildSpikeShape(24, 34);
  const bend = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
  geometry.setAttribute("aBend", bend);
  const material = buildOil(shared, {defines: {GLOWS: 1}});
  material.vertexShader = material.vertexShader.replace("void main() {", "attribute vec3 aBend;\n      void main() {").replace("vec3 place = position;", "vec3 place = position; place.xz += aBend.xz * pow(max(position.y, 0.0), 2.0); place.y -= length(aBend.xz) * 0.22 * pow(max(position.y, 0.0), 3.0);");
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
  geometry.setAttribute("aGlow", glow);
  const mesh = buildInstances(geometry, material, list.length);
  const matrix = new THREE.Matrix4();
  const still = new THREE.Quaternion();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();

  return {mesh, list, show({t, pulseList, share, kick, lamp, eye, turn}) {
    mesh.visible = share > 0.01;
    if (!mesh.visible) return;
    list.forEach((one, index) => {
      const born = pulseList[2 + one.late * 3]?.t ?? 2 + one.late;
      const up = THREE.MathUtils.smoothstep(t, born, born + 1.6) * share;
      const near = THREE.MathUtils.smoothstep(Math.hypot(one.x - eye.x, one.z - eye.z), 2.5, 7);
      const high = Math.max(0.01, one.high * up * near * (0.9 + kick * 0.2) * outOfPool(one.x, one.z, turn));
      const wide = 0.5 + high * 0.14;
      matrix.compose(place.set(one.x, -0.1, one.z), still, size.set(wide, high, wide));
      mesh.setMatrixAt(index, matrix);
      const toX = lamp.x - one.x;
      const toZ = lamp.z - one.z;
      const far = Math.hypot(toX, toZ);
      const lean = (0.32 + 0.1 * Math.sin(t * 1.9 + one.sway)) * high / wide;
      bend.setXYZ(index, toX / far * lean + Math.sin(t * 1.3 + one.sway) * 0.3, 0, toZ / far * lean);
      glow.setXYZ(index, 0.03, 0.3 + kick * 0.2, 0.36);
    });
    mesh.instanceMatrix.needsUpdate = bend.needsUpdate = glow.needsUpdate = true;
  }};
}

// A tube whose thickness follows `wide(share)`, round a smooth line through the points
function buildLimb(points, wide, {round = 10, long = 26} = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  const geometry = new THREE.TubeGeometry(curve, long, 1, round);
  const spots = geometry.attributes.position;
  const middle = new THREE.Vector3();
  const spot = new THREE.Vector3();
  for (let step = 0; step <= long; step += 1) {
    curve.getPointAt(step / long, middle);
    const size = wide(step / long);
    for (let number = 0; number <= round; number += 1) {
      const index = step * (round + 1) + number;
      spot.fromBufferAttribute(spots, index).sub(middle).multiplyScalar(size).add(middle);
      spots.setXYZ(index, spot.x, spot.y, spot.z);
    }
  }
  geometry.computeVertexNormals();

  return geometry;
}

// How wide the tower is at a height, as lighthouse-tower.js builds it
const towerWide = (high) => 2.55 + 1.75 * Math.pow(1 - Math.min(1, Math.max(0, (high - 5.4) / 23.8)), 1.6);

// Where each hand grips: how far round from the side the lens sees, how high, which way its fingers close, and when it comes
export const GRIPS = [{round: -1.5, high: 13, way: 1, late: 0}, {round: 1.5, high: 21, way: -1, late: 0.35}, {round: 3.0, high: 24, way: 1, late: 0.6}];

// Hands as large as houses rise out of the sea and close their fingers round the tower, and let go when the beam comes over them. Each is
// built round the tower itself: its fingers follow the wall and press their tips into the stone
export function buildHands(shared, random) {
  const group = new THREE.Group();
  const material = buildOil(shared, {side: THREE.DoubleSide});
  const knuckle = (share) => 1 + 0.3 * Math.max(0, Math.sin(share * Math.PI * 3)) ** 6;
  const list = GRIPS.map((grip) => {
    const hand = new THREE.Group();
    const away = towerWide(grip.high) + 1.5;
    const add = (geometry, to = hand) => to.add(new THREE.Mesh(geometry, material));
    // The forearm comes up out of the sea, and the wrist
    add(buildLimb([[0, -9, away + 13], [0, grip.high * 0.3, away + 10], [-grip.way * 0.8, grip.high * 0.82, away + 4.5], [-grip.way * 0.9, grip.high, away + 0.8]],
                  (share) => 2.8 - share * 1.4, {round: 16, long: 34}));
    add(new THREE.SphereGeometry(1, 24, 18).scale(1.9, 3.4, 1.2).translate(-grip.way * 0.6, grip.high, away));
    // Four fingers that wrap the wall, and a thumb the other way below them
    const fingers = [[2.4, 1.75, 0.78], [0.8, 2.2, 0.85], [-0.8, 2.15, 0.82], [-2.35, 1.8, 0.7], [-3.6, -1.25, 0.95]].map(([rise, reach, thick], number) => {
      const way = grip.way * Math.sign(reach);
      const spots = Array.from({length: 8}, (_, step) => {
        const share = step / 7;
        const turn = way * share * Math.abs(reach);
        const high = grip.high + rise * (1 + share * 0.12) + (number === 4 ? share * 1.6 : 0);
        const bulge = Math.sin(share * Math.PI) * 0.9;
        const radius = towerWide(high) + 0.35 + (1 - share) * 1.15 + bulge * (number % 2 ? 0.6 : 0.4);
        return [Math.sin(turn) * radius, high, Math.cos(turn) * radius];
      });
      const pivot = new THREE.Vector3(...spots[0]);
      const finger = new THREE.Group();
      finger.position.copy(pivot);
      const geometry = buildLimb(spots, (share) => thick * (1 - share * 0.72) * knuckle(share), {round: 12, long: 40}).translate(-pivot.x, -pivot.y, -pivot.z);
      add(geometry, finger);
      hand.add(finger);
      return {finger, way, own: random()};
    });
    group.add(hand);
    return {hand, fingers, grip};
  });

  return {group, show({t, since, left, beat, beamTurn, face = 0}) {
    list.forEach(({hand, fingers, grip}) => {
      const up = THREE.MathUtils.smoothstep(since, grip.late, grip.late + 0.9) * THREE.MathUtils.smoothstep(left, 0, 0.7);
      const turn = face + grip.round;
      const over = beamTurn - Math.atan2(Math.cos(turn), Math.sin(turn));
      const burnt = Math.exp(-(Math.atan2(Math.sin(over), Math.cos(over)) ** 2) * 4);
      hand.rotation.y = turn;
      hand.position.set(Math.sin(turn) * (burnt * 4.5 + (1 - up) * 6), -(1 - up) * 30 - burnt * 2.5, Math.cos(turn) * (burnt * 4.5 + (1 - up) * 6));
      // Open while it comes and under the beam; on each beat the grip tightens
      const open = Math.min(1, (1 - THREE.MathUtils.smoothstep(since, grip.late + 0.45, grip.late + 1.05)) + burnt * 0.85);
      for (const {finger, way, own} of fingers) {
        finger.rotation.y = -way * (open * (0.75 + own * 0.3) - beat * 0.04);
        finger.scale.setScalar(1 + beat * 0.03 + Math.sin(t * 3 + own * 9) * 0.008);
      }
    });
  }};
}

// Blades of the liquid that shoot up close round the rock, a third of them on each beat, and sink back
export function buildBlades(shared, random) {
  const geometry = buildLimb([[-0.1, 0, 0], [-0.22, 0.38, 0], [-0.04, 0.72, 0], [0.55, 1, 0]], (share) => 0.62 * (1 - share) ** 1.15 + 0.008 + 0.3 * Math.max(0, 0.18 - share), {round: 14, long: 24})
    .scale(1, 1, 0.22);
  geometry.computeVertexNormals();
  // As thick at the foot as the tower's door, and shooting up to half its height
  const COUNT = 34;
  const mesh = buildInstances(geometry, buildOil(shared), COUNT);
  const list = Array.from({length: COUNT}, (_, number) => {
    const row = number % 2;
    return {turn: (number / COUNT) * Math.PI * 2 + random() * 0.09, away: 13 + row * 6 + random() * 2.5, high: 12 + random() * 4 - row * 3, row, group: Math.floor(random() * 3)};
  });
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const turned = new THREE.Quaternion();

  return {mesh, show({t, since, left, beatNumber, share: beatShare, eye, beamTurn}) {
    const share = THREE.MathUtils.smoothstep(since, 0, 0.7) * THREE.MathUtils.smoothstep(left, 0, 0.8);
    mesh.visible = share > 0.01;
    list.forEach((one, index) => {
      const turn = one.turn + t * 0.1 * (one.row % 2 ? 1 : -1);
      place.set(Math.sin(turn) * one.away, -0.3, Math.cos(turn) * one.away);
      const beats = ((beatNumber - one.group) % 3 + 3) % 3 + beatShare;
      const shot = THREE.MathUtils.smoothstep(beats, 0, 0.18) * Math.exp(-Math.max(0, beats - 0.18) * 0.7);
      const near = THREE.MathUtils.smoothstep(Math.hypot(place.x - eye.x, place.z - eye.z), 6, 16);
      const high = Math.max(0.01, one.high * share * near * (0.2 + shot * 1.2) * outOfPool(place.x, place.z, beamTurn));
      euler.set(-0.2 - shot * 0.18, turn + Math.PI / 2 * (one.row % 2 ? 1 : -1), 0);
      matrix.compose(place, turned.setFromEuler(euler), size.set(high * 0.26, high, high * 0.66));
      mesh.setMatrixAt(index, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }};
}

// A staircase of the liquid that builds itself step by step, winding up toward the lamp
export function buildStairs(shared) {
  const STEPS = 90;
  const step = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.5, -0.5], [0.5, -0.42], [0.46, 0.44], [-0.42, 0.5]].map(([x, y]) => new THREE.Vector2(x, y))),
                                         {depth: 0.6, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.2, bevelSegments: 3}).translate(0, 0, -0.3);
  const material = buildOil(shared, {defines: {GLOWS: 1}});
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(STEPS * 3), 3);
  step.setAttribute("aGlow", glow);
  const mesh = buildInstances(step, material, STEPS);
  const drip = buildInstances(buildSpikeShape(10, 14).rotateX(Math.PI), buildOil(shared), STEPS);
  const group = new THREE.Group();
  group.add(mesh, drip);
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const colour = new THREE.Color();

  return {group, show({since, left, beat, level}) {
    const built = Math.min(STEPS, since * 17) * THREE.MathUtils.smoothstep(left, 0, 0.8);
    for (let number = 0; number < STEPS; number += 1) {
      const share = number / STEPS;
      const grown = THREE.MathUtils.smoothstep(built - number, 0, 3);
      const turn = share * Math.PI * 3.2 + 0.4;
      const away = 28 - share * 20.5;
      place.set(Math.sin(turn) * away, 0.3 + share * 27 - (1 - grown) * 6, Math.cos(turn) * away);
      turned.setFromAxisAngle(UP, turn);
      const show = grown > 0.001 ? 1 : 0;
      matrix.compose(place, turned, size.set(2.1 * show, 0.55 * show, 4.6 * grown));
      mesh.setMatrixAt(number, matrix);
      matrix.compose(place, turned, size.set(0.5 * grown, (1.4 + (number * 7 % 5) * 0.7 + beat) * grown, 0.5 * grown));
      drip.setMatrixAt(number, matrix);
      const band = level[number % BANDS];
      colour.setHSL(0.5 + share * 0.4, 1, 0.55).multiplyScalar(band * 0.5 + beat * 0.12);
      glow.setXYZ(number, colour.r, colour.g, colour.b);
    }
    mesh.instanceMatrix.needsUpdate = drip.instanceMatrix.needsUpdate = glow.needsUpdate = true;
  }};
}

// The head and neck of a horse: a deep neck that arches, a long head with a round jaw and a soft muzzle, pricked ears. Its mane and its
// forelegs run out into drops
function buildHorseShape() {
  const bumps = (share, list) => {
    const place = list.findIndex(([at]) => at >= share);
    if (place <= 0) return list[0][1];
    const [[fromAt, from], [toAt, to]] = [list[place - 1], list[place]];
    return from + (to - from) * THREE.MathUtils.smoothstep(share, fromAt, toAt);
  };
  const neck = buildLimb([[-2.3, -1.4, 0], [-1.7, 1.2, 0], [-1.0, 3.3, 0], [0.45, 4.7, 0]], (share) => bumps(share, [[0, 2.3], [0.35, 1.6], [0.7, 1.05], [1, 0.78]]), {round: 22, long: 30}).scale(1, 1, 0.52);
  const head = buildLimb([[-0.1, 4.75, 0], [0.8, 4.85, 0], [1.8, 3.9, 0], [2.6, 2.7, 0], [2.95, 2.0, 0]],
                         (share) => bumps(share, [[0, 0.5], [0.12, 0.92], [0.33, 0.98], [0.6, 0.55], [0.75, 0.48], [0.9, 0.6], [1, 0.3]]), {round: 22, long: 34}).scale(1, 1, 0.7);
  const ears = [-1, 1].map((half) => new THREE.ConeGeometry(0.26, 1.15, 10).rotateZ(0.18).translate(0.12, 6.0, half * 0.34));
  const mane = Array.from({length: 11}, (_, number) => {
    const share = number / 10;
    const x = -2.7 + 2.9 * share ** 1.6;
    const y = 0.9 + 4.5 * share;
    return buildLimb([[x + 0.6, y, 0], [x - 0.8, y + 0.5, (number % 2 - 0.5) * 0.7], [x - 2.4 - (number % 3) * 0.7, y - 0.1, (number % 2 - 0.5) * 1.4]], (along) => 0.3 * (1 - along) ** 1.3 + 0.012, {round: 7, long: 14});
  });
  const legs = [-0.8, 0.8].map((z, number) => buildLimb([[-1.1, 0.5, z * 0.6], [1.6 + number * 0.9, 1.1 - number, z], [2.2 + number * 0.7, -0.6 - number * 0.4, z], [3.2 + number * 0.5, -1.4, z]],
                                                        (along) => 0.7 * (1 - along) ** 1.5 + 0.17));

  return [neck, head, ...ears, ...mane, ...legs];
}

const HERD = 10;
const SPRAY = 320;                // drops of each horse that bursts
const BREAK_AT = 0.75;            // of its run of four beats: it strikes on a beat

// Liquid that runs up the wall of the tower, great stretched lumps of it, past a lens that stands close
export function buildRacers(shared, random) {
  const COUNT = 260;
  const mesh = buildInstances(new THREE.IcosahedronGeometry(1, 2), buildOil(shared), COUNT);
  const list = Array.from({length: COUNT}, () => ({turn: random() * Math.PI * 2, out: 0.2 + random() ** 2 * 2.6, speed: 17 + random() * 24, from: random() * 34, size: 0.04 + random() ** 3 * 0.19}));
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const still = new THREE.Quaternion();

  return {mesh, show({t, share, eye}) {
    mesh.visible = share > 0.01;
    if (!mesh.visible) return;
    list.forEach((one, index) => {
      const high = (one.from + t * one.speed) % 34;
      const radius = towerWide(high) + one.out + Math.sin(high * 0.7 + index) * 0.3;
      const turn = one.turn + high * 0.03;
      place.set(Math.sin(turn) * radius, high, Math.cos(turn) * radius);
      const wide = one.size * share * THREE.MathUtils.smoothstep(place.distanceTo(eye), 3, 6) * THREE.MathUtils.smoothstep(high, 0, 3) * (1 - THREE.MathUtils.smoothstep(high, 27, 31));
      mesh.setMatrixAt(index, matrix.compose(place, still, size.set(wide, wide * (2 + one.speed * 0.13), wide)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }};
}

// A herd of waves in the shape of horses gallops in from all sides at the tower and breaks on the rock, run after run, four beats each
export function buildHorses(shared, random) {
  const group = new THREE.Group();
  const material = buildOil(shared, {side: THREE.DoubleSide});
  const parts = buildHorseShape();
  const eyeSkin = new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 3.4, 3.6)});
  const eyeBall = new THREE.SphereGeometry(0.17, 8, 6);
  const spray = buildInstances(new THREE.IcosahedronGeometry(1, 1), material, HERD * SPRAY);
  group.add(spray);
  // Up as high as the gallery, and thrown in against the tower as much as out
  const flights = Array.from({length: HERD * SPRAY}, () => {
    const round = random() * Math.PI * 2;
    return {x: Math.cos(round), z: Math.sin(round), out: 1 + random() * 9, up: 9 + random() ** 0.6 * 36, size: 0.09 + random() ** 4 * 1.0, in: random() * 6 - 1};
  });
  // Pale spray in the heart of each burst, against which the black drops stand
  const MIST = 45;
  const haze = buildInstances(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({color: 0xa9c4d8, transparent: true, opacity: 0.55, depthWrite: false}), HERD * MIST);
  group.add(haze);
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const way = new THREE.Vector3();
  const list = Array.from({length: HERD}, (_, number) => {
    const horse = new THREE.Group();
    for (const geometry of parts) horse.add(new THREE.Mesh(geometry, material));
    for (const half of [-1, 1]) {
      const eye = new THREE.Mesh(eyeBall, eyeSkin);
      eye.position.set(0.95, 4.72, half * 0.58);
      eye.scale.set(1.2, 0.6, 0.5);
      eye.rotation.z = -0.55;
      horse.add(eye);
    }
    group.add(horse);
    return {horse, turn: (number / HERD) * Math.PI * 2 + random() * 0.3, size: 1.9 + random() * 0.7, offset: (number % 2) * 2 + random() * 0.14};
  });

  return {group, show({since, left, beat, beatNumber, share, eye}) {
    const up = THREE.MathUtils.smoothstep(since, 0, 0.8) * THREE.MathUtils.smoothstep(left, 0, 0.8);
    list.forEach((one, number) => {
      const run = ((beatNumber + share + one.offset) / 4) % 1;
      const breaking = THREE.MathUtils.smoothstep(run, BREAK_AT, 1);
      // Faster the nearer it comes; two leaps in a run
      const away = 52 - 39 * Math.min(1, run / BREAK_AT) ** 1.25;
      const arc = Math.abs(Math.sin(run / BREAK_AT * Math.PI * 2));
      const born = THREE.MathUtils.smoothstep(run, 0, 0.1);
      one.horse.position.set(Math.sin(one.turn) * away, -9 * (1 - up * born) - 1.8 + arc * 4.6 - breaking * 7, Math.cos(one.turn) * away);
      // Head first at the tower: rising into the leap, pitching down out of it
      one.horse.rotation.set(0, one.turn + Math.PI / 2, Math.cos(run / BREAK_AT * Math.PI * 2) * 0.3 * Math.sign(Math.sin(run / BREAK_AT * Math.PI * 2) || 1) - breaking * 1.1, "YXZ");
      one.horse.scale.setScalar(one.size * (1 + beat * 0.06) * (1 - breaking * 0.5));
      // None runs through the lens or stands before it as a wall
      one.horse.visible = run < BREAK_AT + 0.1 && Math.hypot(one.horse.position.x - eye.x, one.horse.position.z - eye.z) > 13;
      const age = (((run - BREAK_AT) % 1 + 1) % 1) * 1.86;
      for (let drop = 0; drop < SPRAY; drop += 1) {
        const flight = flights[number * SPRAY + drop];
        const high = flight.up * age - 19 * age * age;
        const wide = age < 1.55 && high > -2 ? flight.size * up * (1 - (age / 1.55) ** 2) : 0;
        const radius = Math.max(3.6, 12.5 - flight.in * age * 3.2);
        place.set(Math.sin(one.turn) * radius + flight.x * flight.out * age, 1 + high, Math.cos(one.turn) * radius + flight.z * flight.out * age);
        // Drawn out along the way it flies
        way.set(flight.x * flight.out, flight.up - 38 * age, flight.z * flight.out);
        const speed = way.length();
        spray.setMatrixAt(number * SPRAY + drop, matrix.compose(place, turned.setFromUnitVectors(UP, way.divideScalar(Math.max(speed, 1e-3))), size.set(wide * 0.7, wide * (1.3 + speed * 0.13), wide * 0.7)));
      }
      for (let drop = 0; drop < MIST; drop += 1) {
        const flight = flights[number * SPRAY + drop];
        const rise = flight.up * 0.78 * age - 19 * age * age;
        const wide = age < 0.9 && rise > -2 ? (0.07 + flight.size * 0.14) * up * (1 - age / 0.9) : 0;
        place.set(Math.sin(one.turn) * 12 + flight.z * flight.out * age * 0.8, 1.5 + rise, Math.cos(one.turn) * 12 - flight.x * flight.out * age * 0.8);
        way.set(flight.z * flight.out, flight.up * 0.78 - 38 * age, -flight.x * flight.out);
        const speed = way.length();
        haze.setMatrixAt(number * MIST + drop, matrix.compose(place, turned.setFromUnitVectors(UP, way.divideScalar(Math.max(speed, 1e-3))), size.set(wide, wide * (1.2 + speed * 0.09), wide)));
      }
    });
    spray.instanceMatrix.needsUpdate = haze.instanceMatrix.needsUpdate = true;
  }};
}

// The drowned town as the whirl lays it bare: streets of roofs standing close, each street bent round the wall, stairs that run down, two
// arched bridges, every window a light in its row. It turns with the water
export function buildWhirlTown(shared, random) {
  const material = (tone, kind) => new THREE.ShaderMaterial({
    uniforms: {...shared, uTone: {value: new THREE.Color(tone)}},
    defines: {KIND: kind},
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vSpot, vNormal_, vLocal; varying float vSeed;
      void main() {
        vLocal = position;
        vec4 spot = instanceMatrix * vec4(position, 1.0); vec3 way = mat3(instanceMatrix) * normal; vSeed = float(gl_InstanceID);
        spot = modelMatrix * spot; vSpot = spot.xyz; vNormal_ = normalize(mat3(modelMatrix) * way);
        gl_Position = projectionMatrix * viewMatrix * spot;
      }`,
    fragmentShader: `${SKY}
      uniform vec3 uTone; varying vec3 vSpot, vNormal_, vLocal; varying float vSeed;
      void main() {
        vec3 normal_ = normalize(vNormal_) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 colour = uTone * (0.14 + abs(dot(normal_, uKeyWay)) * 0.55 + max(normal_.y, 0.0) * 0.4) * (0.65 + noise3(vSpot * 1.1) * 0.7);
        // The light of the floor of the whirl catches all that faces down
        colour += vec3(0.05, 0.35, 0.42) * max(-normal_.y * 0.5 + 0.5, 0.0) * smoothstep(-20.0, -150.0, vSpot.y) * 0.45;
        #if KIND == 0
          vec2 pane = vec2((abs(vLocal.x) > 0.49 ? vLocal.z : vLocal.x) * 4.0, vLocal.y * 3.0);
          vec2 part = abs(fract(pane) - 0.5);
          float window_ = step(part.x, 0.24) * step(part.y, 0.2) * step(vLocal.y, 0.95) * step(0.06, vLocal.y);
          float on = step(0.16, hash1(floor(pane) + vSeed * 7.3));
          colour = mix(colour, vec3(2.6, 1.4, 0.45) * (0.75 + uBeat * 0.5), window_ * on);
        #endif
        #if KIND == 1
          colour *= 0.7 + 0.45 * step(0.5, fract(vLocal.y * 7.0));
        #endif
        colour += vec3(0.04, 0.2, 0.24) * pow(1.0 - abs(dot(normal_, normalize(cameraPosition - vSpot))), 2.0);
        gl_FragColor = vec4(mist(colour, vSpot, cameraPosition), 1.0);
      }`,
  });
  const boxList = [];
  const roofList = [];
  const stoneList = [];
  const holder = new THREE.Object3D();
  holder.rotation.order = "YXZ";
  const slopeAt = (away) => Math.atan((throatHeight(away + 2, 1) - throatHeight(away - 2, 1)) / 4);
  const place = (list, turn, away, high, wide, tall, deep, tilt = 0) => {
    holder.position.set(Math.sin(turn) * away, high, Math.cos(turn) * away);
    holder.rotation.set(tilt, turn, 0);
    holder.scale.set(wide, tall, deep);
    holder.updateMatrix();
    list.push(holder.matrix.clone());
  };
  // Streets: house against house along each ring, broken only where the stairs come down
  for (const [street, away] of [42, 50, 59, 69, 80, 92, 105, 119].entries()) {
    const count = Math.floor((Math.PI * 2 * away) / 3.7);
    for (let number = 0; number < count; number += 1) {
      const turn = (number / count) * Math.PI * 2;
      const toStair = Math.abs((((turn * 7) / (Math.PI * 2) + street * 0.08) % 1) - 0.5) * (Math.PI * 2 / 7) * away;
      if (toStair < 2.6 || random() < 0.06) continue;
      const wide = 2.9 + random() * 0.9;
      const tall = 2.4 + random() * 2.6 + (random() < 0.07 ? 4 : 0);
      const tilt = -slopeAt(away) * 0.62;
      const high = throatHeight(away, 1) - 0.4;
      place(boxList, turn, away, high, wide, tall, 3 + random(), tilt);
      // The roof sits on the house along its own leaning upright
      const lean = Math.sin(tilt) * tall;
      place(roofList, turn, away + lean, high + Math.cos(tilt) * tall, wide, 1.4 + random() * 1.6, 3.4 + random(), tilt);
    }
    // The paving of the street below its doors
    for (let number = 0; number < count; number += 1) {
      const turn = (number / count) * Math.PI * 2;
      place(stoneList, turn, away - 3.3, throatHeight(away - 3.3, 1) + 0.2, 4.2, 0.5, 2.2, -slopeAt(away - 3.3));
    }
  }
  // Stairs that run down the wall between the houses
  for (let flight = 0; flight < 7; flight += 1) {
    const turn = ((flight + 0.5) / 7) * Math.PI * 2;
    for (let away = 38; away < 122; away += 1.25) place(stoneList, turn, away, throatHeight(away, 1) + 0.35, 2.8, 0.55, 1.15);
  }
  // Two bridges over the gap between two points of a street, on arched piers
  for (const [turn, away, half] of [[0.9, 76, 0.34], [3.9, 62, 0.4]]) {
    const high = throatHeight(away, 1) + 2.5;
    const steps = 34;
    const along = Math.sin(half) * away;
    const near = Math.cos(half) * away;
    for (let step = 0; step <= steps; step += 1) {
      const x = -along + (step / steps) * along * 2;
      const bent = Math.atan2(x, near);
      const far = Math.hypot(x, near);
      const rise = Math.cos((x / along) * Math.PI / 2) * 2.5;
      place(stoneList, turn + bent, far, high + rise, (2 * along) / steps + 0.25, 0.8, 2.6);
      for (const side of [-1.25, 1.25]) place(stoneList, turn + bent, far + side, high + rise + 0.8, 0.45, 1, 0.3);
      if (step % 6 === 3) {
        const foot = throatHeight(far, 1) - 1;
        place(stoneList, turn + bent, far, foot, 1.3, Math.max(0.1, high + rise - foot), 1.8);
      }
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const roofShape = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.58, 0], [0.58, 0], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y))), {depth: 1, bevelEnabled: false}).translate(0, 0, -0.5);
  const group = new THREE.Group();
  for (const [geometry, skin, list] of [[box, material(0x6a8890, 0), boxList], [roofShape, material(0x8a5040, 1), roofList], [box, material(0x66787a, 2), stoneList]]) {
    const mesh = buildInstances(geometry, skin, list.length);
    list.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    group.add(mesh);
  }

  return {group, show({throat, spin}) {
    group.visible = throat > 0.3;
    group.scale.set(1, throat, 1);
    group.rotation.y = -spin * 0.3;
  }};
}

// The drowned town: houses with steep roofs, a tower without a bell, stairs and a carousel. It lies under the sea near the rock, or clings to
// the turning wall of the whirl with all its windows lit
export function buildTown(shared, random) {
  const lit = {value: 0};
  const material = (tone, roofed) => new THREE.ShaderMaterial({
    uniforms: {...shared, uLit: lit, uTone: {value: new THREE.Color(tone)}},
    defines: roofed ? {ROOF: 1} : {},
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vSpot, vNormal_, vLocal; varying float vSeed;
      void main() {
        vLocal = position; vSeed = 0.0;
        vec4 spot = vec4(position, 1.0); vec3 way = normal;
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot; way = mat3(instanceMatrix) * way; vSeed = float(gl_InstanceID);
        #endif
        spot = modelMatrix * spot; vSpot = spot.xyz; vNormal_ = normalize(mat3(modelMatrix) * way);
        gl_Position = projectionMatrix * viewMatrix * spot;
      }`,
    fragmentShader: `${SKY}
      uniform float uLit; uniform vec3 uTone; varying vec3 vSpot, vNormal_, vLocal; varying float vSeed;
      void main() {
        vec3 normal_ = normalize(vNormal_);
        float one = abs(dot(normal_, uKeyWay));
        vec3 colour = uTone * (0.25 + one * 0.9 + abs(normal_.y) * 0.5) * (0.7 + noise3(vSpot * 1.3) * 0.6);
        #ifdef ROOF
          colour *= 0.75 + 0.35 * step(0.5, fract(vLocal.y * 9.0));
        #else
          vec2 pane = vec2((abs(vLocal.x) > 0.49 ? vLocal.z : vLocal.x) * 3.0, vLocal.y * 2.6);
          vec2 part = abs(fract(pane) - 0.5);
          float window_ = step(part.x, 0.2) * step(part.y, 0.27) * step(vLocal.y, 0.9) * step(0.08, vLocal.y);
          float on = step(0.45, hash1(floor(pane) + vSeed * 7.3));
          colour = mix(colour, vec3(2.4, 1.3, 0.4) * (0.7 + uBeat * 0.5), window_ * mix(on * 0.35, 0.4 + 0.6 * on, clamp(uLit - 1.0, 0.0, 1.0)));
        #endif
        colour *= 1.0 + uLit * 0.2;
        colour += vec3(0.04, 0.28, 0.3) * pow(1.0 - abs(dot(normal_, normalize(cameraPosition - vSpot))), 2.0) * 0.8;
        gl_FragColor = vec4(mist(colour, vSpot, cameraPosition), 1.0);
      }`,
  });
  const wall = material(0x2c4a4c, false);
  const roof = material(0x5a3830, true);
  const COUNT = 230;
  const boxes = buildInstances(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), wall, COUNT);
  const roofShape = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.6, 0], [0.6, 0], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y))), {depth: 1.1, bevelEnabled: false}).translate(0, 0, -0.55);
  const roofs = buildInstances(roofShape, roof, COUNT);
  const houses = Array.from({length: COUNT}, (_, number) => ({
    turn: (number * 2.39996) % (Math.PI * 2), share: (number + 0.5) / COUNT, wide: 1.8 + random() * 2.6, high: 2 + random() ** 2 * 5, deep: 2 + random() * 2.4,
    roof: 1.2 + random() * 2, lean: (random() - 0.5) * 0.3, own: random() * Math.PI,
  }));
  const group = new THREE.Group();
  group.add(boxes, roofs);

  // What stands in the town under the sea by the rock
  const sights = new THREE.Group();
  const stoneSkin = material(0x46605a, true);
  const addMesh = (parent, geometry, skin, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, skin);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const belfry = new THREE.Group();
  addMesh(belfry, new THREE.BoxGeometry(5, 13, 5).translate(0, 6.5, 0), wall, 0, 0, 0).scale.set(1, 1, 1);
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) addMesh(belfry, new THREE.BoxGeometry(1, 3.4, 1), stoneSkin, x, 14.6, z);
  addMesh(belfry, new THREE.ConeGeometry(3.7, 2.6, 4).rotateY(Math.PI / 4), roof, 0, 17.5, 0);
  belfry.position.set(-26, -22, 30);
  const carousel = new THREE.Group();
  addMesh(carousel, new THREE.CylinderGeometry(6, 6.4, 0.8, 24), stoneSkin, 0, 0, 0);
  addMesh(carousel, new THREE.ConeGeometry(6.6, 2.8, 12), roof, 0, 6.2, 0);
  addMesh(carousel, new THREE.CylinderGeometry(0.45, 0.45, 5, 8), stoneSkin, 0, 2.6, 0);
  for (let number = 0; number < 8; number += 1) {
    const turn = (number / 8) * Math.PI * 2;
    addMesh(carousel, new THREE.CylinderGeometry(0.12, 0.12, 4.6, 6), stoneSkin, Math.sin(turn) * 4.6, 2.6, Math.cos(turn) * 4.6);
    const seat = addMesh(carousel, new THREE.SphereGeometry(0.8, 10, 8), wall, Math.sin(turn) * 4.6, 1.8 + (number % 2) * 0.8, Math.cos(turn) * 4.6);
    seat.scale.set(1.5, 0.8, 0.7);
    seat.rotation.y = turn;
  }
  carousel.position.set(17, -9, 30);
  const stairs = new THREE.Group();
  for (let step = 0; step < 22; step += 1) addMesh(stairs, new THREE.BoxGeometry(5, 0.5, 1.2), stoneSkin, Math.sin(step * 0.13) * 3, step * 0.45, step * 1.0);
  stairs.position.set(-8, -14, 33);
  sights.add(belfry, carousel, stairs);
  group.add(sights);

  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");

  // The ring of roofs under the surface by the rock
  houses.forEach((house, index) => {
    const away = 17 + Math.sqrt(house.share) * 45;
    const ground = -13 + 3 * Math.sin(house.turn * 3 + away * 0.2);
    const x = Math.cos(house.turn) * away;
    const z = Math.sin(house.turn) * away;
    euler.set(house.lean, Math.atan2(x, z) + house.own * 0.2, 0);
    turned.setFromEuler(euler);
    matrix.compose(place.set(x, ground, z), turned, size.set(house.wide, house.high, house.deep));
    boxes.setMatrixAt(index, matrix);
    place.add(size.set(0, house.high, 0).applyQuaternion(turned));
    matrix.compose(place, turned, size.set(house.wide, house.roof, house.deep));
    roofs.setMatrixAt(index, matrix);
  });
  lit.value = 1.45;

  return {group, show({t, seen}) {
    group.visible = seen;
    carousel.rotation.y = t * 0.25;
  }};
}
