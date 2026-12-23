// What the black liquid makes of itself besides the sea's own surface: the ring of equalizer spikes with a rim of light, the single curious
// spikes of the intro, hands without a body, a forest of blades, a staircase, a horse herd of waves. Also the drowned town under the surface.
import * as THREE from "three";
import {BANDS, LIQUID, SKY} from "./lighthouse-glsl.js";
import {throatHeight} from "./lighthouse-sea.js";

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

  return {mesh, show({level, kick, grow, eye, bright}) {
    mesh.visible = grow > 0.01;
    if (!mesh.visible) return;
    list.forEach((one, index) => {
      const band = level[Math.floor(one.group / GROUPS * BANDS)];
      let high = grow * one.own * (0.5 + band ** 1.4 * 9.5) * (0.78 + kick * 0.34);
      spot.set(Math.sin(one.turn) * one.away, -0.15, Math.cos(one.turn) * one.away);
      high *= 0.15 + 0.85 * THREE.MathUtils.smoothstep(Math.hypot(spot.x - eye.x, spot.z - eye.z), 3.5, 11);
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

  return {mesh, list, show({t, pulseList, share, kick, lamp, eye}) {
    mesh.visible = share > 0.01;
    if (!mesh.visible) return;
    list.forEach((one, index) => {
      const born = pulseList[2 + one.late * 3]?.t ?? 2 + one.late;
      const up = THREE.MathUtils.smoothstep(t, born, born + 1.6) * share;
      const near = THREE.MathUtils.smoothstep(Math.hypot(one.x - eye.x, one.z - eye.z), 2.5, 7);
      const high = Math.max(0.01, one.high * up * near * (0.9 + kick * 0.2));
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

// A hand of liquid on its forearm: a flat palm, four long fingers of three joints that hook forward, a thumb
function buildHandShape() {
  const group = new THREE.Group();
  const knuckle = (share) => 1 + 0.22 * Math.max(0, Math.sin(share * Math.PI * 3)) ** 6;
  const parts = [buildLimb([[0, -1, 0], [0.1, 2, -0.3], [0, 4.6, 0]], (share) => 1.35 - share * 0.55, {round: 16}),
                 buildLimb([[0, 4.3, 0], [0, 5.6, 0.1], [0, 6.6, 0.25]], (share) => 0.85 + Math.sin(share * 3.14) * 0.55)];
  [[-1.05, 2.6], [-0.36, 3.3], [0.34, 3.5], [1, 3.0]].forEach(([x, long], number) => {
    parts.push(buildLimb([[x * 0.7, 5.6, 0.1], [x * 1.15, 6.6 + long * 0.38, 0.35], [x * 1.45, 6.6 + long * 0.72, 1.1 + number * 0.07], [x * 1.55, 6.5 + long * 0.78, 2.3]],
                         (share) => (0.4 - share * 0.31) * knuckle(share), {round: 9}));
  });
  parts.push(buildLimb([[-0.6, 4.7, 0.3], [-2, 5.6, 0.9], [-2.4, 7.1, 1.6], [-2, 8, 2.5]], (share) => (0.52 - share * 0.4) * knuckle(share), {round: 9}));
  for (const geometry of parts) group.add(new THREE.Mesh(geometry));

  return parts;
}

// Hands without a body rise round the rock, reach at the tower and close on each beat
export function buildHands(shared, random) {
  const group = new THREE.Group();
  const material = buildOil(shared, {side: THREE.DoubleSide});
  const parts = buildHandShape();
  const list = [[-0.95, 17, 1.35], [0.8, 19, 1.6], [-0.15, 27, 1.05], [2.2, 18, 1.2], [-2.3, 20, 1.45], [1.55, 29, 0.9], [-1.6, 30, 1.0]].map(([turn, away, size], number) => {
    const hand = new THREE.Group();
    for (const geometry of parts) hand.add(new THREE.Mesh(geometry, material));
    hand.position.set(Math.sin(turn) * away, 0, Math.cos(turn) * away);
    hand.scale.set(size * (number % 2 ? -1 : 1), size, size);
    group.add(hand);
    return {hand, turn, size, late: number * 0.23 + random() * 0.2};
  });

  return {group, show({t, since, left, beat}) {
    list.forEach(({hand, turn, size, late}) => {
      const up = THREE.MathUtils.smoothstep(since, late, late + 2.2) * THREE.MathUtils.smoothstep(left, 0, 1.2);
      hand.position.y = -14 * size * (1 - up) - 0.8 + Math.sin(t * 1.3 + late * 9) * 0.5 - beat * 0.6;
      // Facing the rock, leaning in; the beat pulls it closer
      hand.rotation.set(0.28 + beat * 0.3 + Math.sin(t * 0.9 + late * 7) * 0.1, turn + Math.PI, Math.sin(t * 0.7 + late * 5) * 0.14, "YXZ");
    });
  }};
}

// Rows of curved blades that rise in a wave and sweep round the rock
export function buildBlades(shared, random) {
  const geometry = buildLimb([[-0.1, 0, 0], [-0.22, 0.38, 0], [-0.04, 0.72, 0], [0.55, 1, 0]], (share) => 0.3 * (1 - share) ** 0.7 + 0.012 + 0.2 * Math.max(0, 0.15 - share), {round: 12, long: 22})
    .scale(1, 1, 0.22);
  geometry.computeVertexNormals();
  const COUNT = 190;
  const mesh = buildInstances(geometry, buildOil(shared), COUNT);
  const list = Array.from({length: COUNT}, (_, number) => {
    const row = number % 4;
    return {turn: (number / COUNT) * Math.PI * 2 + random() * 0.03, away: 17 + row * 4.5 + random() * 3, high: 1.8 + random() * 3.4 + row * 0.5, row};
  });
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const turned = new THREE.Quaternion();

  return {mesh, show({t, since, left, beat, beatNumber, eye}) {
    const share = THREE.MathUtils.smoothstep(since, 0, 2) * THREE.MathUtils.smoothstep(left, 0, 1);
    mesh.visible = share > 0.01;
    list.forEach((one, index) => {
      const turn = one.turn + t * 0.07 * (one.row % 2 ? 1 : -1);
      place.set(Math.sin(turn) * one.away, -0.2, Math.cos(turn) * one.away);
      const wave = 0.55 + 0.45 * Math.sin(turn * 5 - beatNumber * 1.6 + one.row);
      const near = THREE.MathUtils.smoothstep(Math.hypot(place.x - eye.x, place.z - eye.z), 4, 12);
      const high = Math.max(0.01, one.high * share * near * (0.35 + wave * 0.75 + beat * 0.45));
      euler.set(-0.25 - beat * 0.15, turn + Math.PI / 2 * (one.row % 2 ? 1 : -1), 0);
      matrix.compose(place, turned.setFromEuler(euler), size.set(high * 0.62, high, high * 0.5));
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

// A herd of waves in the shape of horses gallops round the rock and breaks on it
export function buildHorses(shared, random) {
  const group = new THREE.Group();
  const material = buildOil(shared, {side: THREE.DoubleSide});
  const parts = buildHorseShape();
  const eyeSkin = new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 3.4, 3.6)});
  const eyeBall = new THREE.SphereGeometry(0.17, 8, 6);
  const list = Array.from({length: 9}, (_, number) => {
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
    return {horse, turn: (number / 9) * Math.PI * 2 + random() * 0.3, away: 20 + (number % 3) * 6, size: 1.45 + random() * 0.6, late: random()};
  });

  return {group, show({t, since, left, beat, beatNumber, share}) {
    const up = THREE.MathUtils.smoothstep(since, 0, 1.6) * THREE.MathUtils.smoothstep(left, 0, 1);
    list.forEach((one, number) => {
      const turn = one.turn + t * 0.34;
      // Each leap takes two beats
      const leap = ((beatNumber + share + number % 2) % 2) / 2;
      const arc = Math.sin(leap * Math.PI);
      one.horse.position.set(Math.sin(turn) * one.away, -9 * (1 - up) - 1.6 + arc * 3.2, Math.cos(turn) * one.away);
      one.horse.rotation.set(0, turn, Math.cos(leap * Math.PI) * 0.34, "YXZ");
      one.horse.scale.setScalar(one.size * (1 + beat * 0.05));
    });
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

  return {group, show({t, throat, spin, seen, eye}) {
    group.visible = seen;
    if (!seen) return;
    const isWhirl = throat > 0.5;
    lit.value = isWhirl ? 2 : 1.45;
    sights.visible = !isWhirl;
    houses.forEach((house, index) => {
      // By the rock: a ring of roofs under the surface. In the whirl: stuck on its wall, turning with it
      const away = isWhirl ? 42 + house.share * 74 : 17 + Math.sqrt(house.share) * 45;
      const turn = house.turn + (isWhirl ? spin * 0.6 + 90 / (away + 40) : 0);
      const ground = isWhirl ? throatHeight(away, throat) + 1.5 : -13 + 3 * Math.sin(house.turn * 3 + away * 0.2);
      const x = Math.cos(turn) * away;
      const z = Math.sin(turn) * away;
      const tilt = isWhirl ? Math.atan((throatHeight(away + 2, throat) - throatHeight(away - 2, throat)) / 4) * 0.55 : 0;
      euler.set(house.lean, Math.atan2(x, z) + (isWhirl ? 0 : house.own * 0.2), 0);
      euler.x = -tilt + house.lean;
      turned.setFromEuler(euler);
      // No house stands before the lens as a wall
      const grown = isWhirl ? 1.7 * THREE.MathUtils.smoothstep(Math.hypot(x - eye.x, ground - eye.y, z - eye.z), 14, 24) : 1;
      matrix.compose(place.set(x, ground, z), turned, size.set(house.wide, house.high, house.deep).multiplyScalar(grown));
      boxes.setMatrixAt(index, matrix);
      place.add(size.set(0, house.high * grown, 0).applyQuaternion(turned));
      matrix.compose(place, turned, size.set(house.wide, house.roof, house.deep).multiplyScalar(grown));
      roofs.setMatrixAt(index, matrix);
    });
    boxes.instanceMatrix.needsUpdate = roofs.instanceMatrix.needsUpdate = true;
    carousel.rotation.y = t * 0.25;
  }};
}
