// The titan of "Blood Riot": a giant of his own shape, far broader in the shoulders than a drummer, with a drum as wide as a lake in his
// chest, a helmet of his own and two barrel hammers. His body is hundreds of drummers that hang on him, each with arms, helmet and lit
// skin. Feet at (0, 0, 0) of his own measure, he faces +z and is about 360 units high.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildPartDict, buildPose, DRUM, PARTS, pose} from "./drums-rig.js";
import {box, buildPile} from "./maw-parts.js";
import {clamp, mix, smooth} from "./song.js";

export const TITAN_DRUM = {centre: new THREE.Vector3(0, 236, 66), normal: new THREE.Vector3(0, 0.45, 0.89).normalize(), radius: 66};
const HEAD = new THREE.Vector3(0, 322, 6);
const UP_ARM = 112, FORE_ARM = 128;

// a whole drummer as one shape, hammers up or down: the parts for the distance, posed and welded
function buildClinger(parts, kind, lift) {
  const matrixList = pose(buildPose(), {kind, lift, lean: 0.06, feet: [[0, 0.8], [0, -0.6]]});
  return mergeGeometries(PARTS.map((name, place) => {
    const list = parts[name];
    return list[list.length > 1 ? kind : 0].clone().applyMatrix4(matrixList[place]);
  }));
}

// a limb or trunk as dark iron under those that cover it: rings of an uneven many-sided tube along +z, 1 long and 1 thick
function buildCore(endWide) {
  const pointList = [[0.02, 0], [0.62, 0.04], [0.9, 0.2], [0.72, 0.5], [mix(0.7, 0.95, endWide), 0.8], [0.55, 0.97], [0.02, 1]];
  return new THREE.LatheGeometry(pointList.map(([r, z]) => new THREE.Vector2(r, z)), 9).rotateX(Math.PI / 2);
}

function buildHelmet() {
  const pile = buildPile();
  pile.add(new THREE.LatheGeometry([[22, 0], [31, 8], [33, 24], [28, 40], [15, 50], [0.1, 53]].map(([r, y]) => new THREE.Vector2(r, y)), 16), "iron", {size: [1, 1, 1.05]});
  pile.add(box(64, 9, 18, 3), "steel", {at: [0, 31, 29], turn: [0.18, 0, 0], shade: 0.7});
  for (const side of [-1, 1]) {
    pile.add(box(24, 22, 9, 3), "iron", {at: [side * 17, 9, 31], turn: [-0.08, side * 0.4, 0]});
    pile.add(new THREE.CylinderGeometry(12, 12, 9, 14), "steel", {at: [side * 34, 24, 2], turn: [0, 0, Math.PI / 2], shade: 0.6});
    for (let number = 0; number < 4; number += 1) pile.add(new THREE.ConeGeometry(4.5 - number * 0.5, 22 - number * 2, 6), "steel", {at: [side * (28 - number * 2), 44 + number * 2, 14 - number * 12], turn: [-0.25, 0, side * -0.75]});
  }
  pile.add(box(9, 25, 10, 2), "dark", {at: [0, 12, 36]});
  for (let fin = 0; fin < 6; fin += 1) pile.add(box(5, 14 - Math.abs(fin - 2) * 2, 8, 2), "steel", {at: [0, 55 - Math.abs(fin - 2) * 3.4, 22 - fin * 10], turn: [-0.3 + fin * 0.12, 0, 0]});
  for (let number = 0; number < 18; number += 1) {
    const a = (number / 18) * Math.PI * 2;
    pile.add(new THREE.SphereGeometry(2.1, 6, 4), "bright", {at: [Math.cos(a) * 33, 16, Math.sin(a) * 34.5]});
  }

  return pile.finish(null, {shadow: false}).geometry;
}

function buildHammer() {
  const pile = buildPile();
  const across = {turn: [0, 0, Math.PI / 2]};
  pile.add(new THREE.CylinderGeometry(27, 27, 66, 20), "iron", across);
  for (const side of [-1, 1]) {
    pile.add(new THREE.CylinderGeometry(31, 31, 9, 20), "steel", {at: [side * 26, 0, 0], ...across, shade: 0.7});
    pile.add(new THREE.SphereGeometry(27, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), "bright", {at: [side * 33, 0, 0], turn: [0, 0, side * -Math.PI / 2], size: [1, 0.45, 1], shade: 0.6});
    for (let number = 0; number < 14; number += 1) {
      const a = (number / 14) * Math.PI * 2;
      pile.add(new THREE.SphereGeometry(2.8, 6, 4), "bright", {at: [side * 26, Math.sin(a) * 31, Math.cos(a) * 31]});
    }
  }
  pile.add(new THREE.TorusGeometry(28, 2.6, 6, 30).rotateY(Math.PI / 2), "red", {});

  return pile.finish(null, {shadow: false}).geometry;
}

function buildGreatDrum() {
  const pile = buildPile();
  const {radius} = TITAN_DRUM;
  pile.add(new THREE.CylinderGeometry(radius + 2, radius - 7, 44, 56, 1, true), "red", {at: [0, -23, 0], shade: 0.65});
  pile.add(new THREE.CircleGeometry(radius - 7, 40).rotateX(Math.PI / 2), "dark", {at: [0, -45, 0]});
  pile.add(new THREE.TorusGeometry(radius + 5, 5, 10, 72).rotateX(Math.PI / 2), "bright", {shade: 0.75});
  pile.add(new THREE.TorusGeometry(radius - 4, 4, 8, 72).rotateX(Math.PI / 2), "steel", {at: [0, -43, 0]});
  for (let number = 0; number < 22; number += 1) {
    const a = (number / 22) * Math.PI * 2;
    for (const y of [-7, -37]) pile.add(box(8, 12, 8, 2), "steel", {at: [Math.cos(a) * (radius + 4), y, Math.sin(a) * (radius + 4)], turn: [0, -a, 0]});
    pile.add(new THREE.CylinderGeometry(1.5, 1.5, 34, 6), "bright", {at: [Math.cos(a) * (radius + 6), -22, Math.sin(a) * (radius + 6)]});
  }

  return pile.finish(null, {shadow: false}).geometry;
}

// its skin: slow swells while he gathers, a ring running out from a strike, and light in the middle
function buildGreatSkin() {
  const geometry = new THREE.CircleGeometry(TITAN_DRUM.radius + 1, 120, 0, Math.PI * 2).rotateX(-Math.PI / 2);
  const rings = new THREE.RingGeometry(0.01, TITAN_DRUM.radius + 1, 120, 50).rotateX(-Math.PI / 2);
  geometry.dispose();
  const uniforms = {time: {value: 0}, swell: {value: 0}, age: {value: 9}, shine: {value: 1}};
  const material = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `uniform float time, swell, age; varying vec3 vSeen; varying float vFar, vHigh;
      void main() {
        float r = length(position.xz), rim = 1.0 - smoothstep(48.0, 66.0, r), a = atan(position.z, position.x + 1e-4);
        float high = rim * (swell * (sin(r * 0.16 - time * 5.0) * 3.0 + sin(a * 5.0 + time * 3.0) * sin(r * 0.11) * 3.5 + (1.0 - r / 66.0) * 11.0)
                     + sin(r * 0.3 - age * 26.0) * exp(-age * 2.6) * 8.0);
        vHigh = high; vFar = r / 66.0;
        vec4 seen = modelViewMatrix * vec4(position.x, high, position.z, 1.0);
        vSeen = seen.xyz; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float time, age, shine; varying vec3 vSeen; varying float vFar, vHigh;
      void main() {
        vec3 n = normalize(cross(dFdx(vSeen), dFdy(vSeen)) + vec3(1e-7)), v = normalize(-vSeen);
        if (dot(n, v) < 0.0) n = -n;
        float facing = clamp(dot(n, v), 0.0, 1.0);
        float glint = pow(max(dot(reflect(-v, n), normalize(vec3(0.3, 0.7, 0.5))), 0.0), 40.0);
        vec3 colour = vec3(0.16, 0.0, 0.006) + vec3(0.95, 0.012, 0.004) * pow(facing, 2.0) * (1.25 - vFar) + vec3(0.8, 0.02, 0.008) * max(0.0, vHigh) * 0.07;
        colour += vec3(1.4, 0.3, 0.1) * exp(-age * 5.0) * (1.0 - vFar * 0.6) + vec3(1.2, 0.5, 0.45) * glint;
        colour += vec3(1.6, 0.08, 0.02) * smoothstep(0.9, 1.0, vFar);
        gl_FragColor = vec4(colour * shine, 1.0);
      }`});

  return {mesh: new THREE.Mesh(rings, material), uniforms};
}

const Y = new THREE.Vector3(0, 1, 0);

export function buildTitan(metal, random, count = 820) {
  const group = new THREE.Group();
  group.frustumCulled = false;
  const parts = buildPartDict(false);
  const tint = new THREE.Color();

  // 1. Those that hang on him: three kinds, hammers up or down, their skins and helmet slits lit
  const make = (geometry, material, much) => {
    const mesh = new THREE.InstancedMesh(geometry, material, much);
    mesh.frustumCulled = false;
    mesh.setColorAt(0, tint.setScalar(1));
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  };
  const clingerMeshes = [0, 1, 2].map((kind) => [make(buildClinger(parts, kind, [1, 0.55]), metal, count), make(buildClinger(parts, kind, [0, 0]), metal, count)]);
  const skinShape = new THREE.CircleGeometry(DRUM.radius, 20).rotateX(-Math.PI / 2).translate(0, 0.12, 0);
  const skins = make(skinShape, new THREE.MeshBasicMaterial({side: THREE.DoubleSide}), count);
  const slits = make(new THREE.BoxGeometry(1.7, 0.34, 0.3).translate(0, 1.12, 1.35), new THREE.MeshBasicMaterial(), count);
  const skinLocal = [0, 1, 2].map((kind) => pose(buildPose(), {kind})[13].clone());
  const slitLocal = pose(buildPose())[2].clone();

  // 2. His own frame: the dark cores of trunk and limbs, helmet, hammers, the great drum
  const coreShape = [buildCore(0), buildCore(1)];
  const plain = (geometry) => {
    const count_ = geometry.attributes.position.count;
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count_ * 3).fill(0.035), 3));
    geometry.setAttribute("aPaint", new THREE.BufferAttribute(new Float32Array(count_).fill(0), 1));
    return geometry;
  };
  coreShape.forEach(plain);
  // bone: [from joint, to joint, thickness at the two ends, how many hang on it, flat front to back]
  const BONES = [
    ["footL", "kneeL", 25, 21, 62, 1], ["footR", "kneeR", 25, 21, 62, 1], ["kneeL", "hipL", 24, 31, 66, 1], ["kneeR", "hipR", 24, 31, 66, 1],
    ["hipL", "hipR", 34, 34, 56, 0.8], ["waist", "neck", 37, 78, 170, 0.6], ["shoulderL", "shoulderR", 34, 34, 130, 0.9],
    ["shoulderL", "elbowL", 30, 20, 56, 1], ["shoulderR", "elbowR", 30, 20, 56, 1], ["elbowL", "handL", 21, 28, 48, 1], ["elbowR", "handR", 21, 28, 48, 1],
  ];
  const cores = BONES.map(([, , one, two]) => {
    const mesh = new THREE.Mesh(coreShape[two > one ? 1 : 0], metal);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const helmet = new THREE.Mesh(buildHelmet(), metal);
  const slit = new THREE.Mesh(box(48, 5.5, 4, 1.5), new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.36, 0.06).multiplyScalar(5), fog: false}));
  slit.position.set(0, 23, 35.5);
  helmet.add(slit);
  const hammerShape = buildHammer();
  const hammers = [new THREE.Mesh(hammerShape, metal), new THREE.Mesh(hammerShape, metal)];
  const drum = new THREE.Mesh(buildGreatDrum(), metal);
  const drumSkin = buildGreatSkin();
  const hold = new THREE.Group();
  hold.add(drum, drumSkin.mesh);
  hold.quaternion.setFromUnitVectors(Y, TITAN_DRUM.normal);
  group.add(helmet, hold, ...hammers);

  // 3. Where each one hangs: a place along its bone and round it
  const list = [];
  BONES.forEach(([, , , , full], bone) => {
    // each is large enough to be told apart from below: fewer of them, each two drummers of the yard high
    const much = Math.round(full * 0.6);
    for (let number = 0; number < much; number += 1) {
      const along = (number + random() * 0.9) / much;
      list.push({bone, along: mix(0.04, 0.98, along), round: number * 2.39996 + random() * 0.7, size: 1.7 + random() * 0.9,kind: number % 3, late: random(),
                 from: new THREE.Vector3(Math.cos(random() * 6.28) * (90 + random() * 240), -8, Math.sin(random() * 6.28) * (90 + random() * 240)), lean: (random() - 0.5) * 0.5});
    }
  });

  const jointDict = Object.fromEntries(["footL", "footR", "kneeL", "kneeR", "hipL", "hipR", "waist", "neck", "shoulderL", "shoulderR", "elbowL", "elbowR", "handL", "handR"]
    .map((name) => [name, new THREE.Vector3()]));
  const frames = BONES.map(() => ({x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), from: new THREE.Vector3(), long: 0}));
  const way = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3(), up = new THREE.Vector3(), spot = new THREE.Vector3(), scale = new THREE.Vector3();
  const matrix = new THREE.Matrix4(), world = new THREE.Matrix4(), turn = new THREE.Quaternion();
  const add = (mesh, value, colour) => {
    mesh.setMatrixAt(mesh.count, value);
    mesh.setColorAt(mesh.count, colour);
    mesh.count += 1;
  };

  // age: seconds since he began to gather himself; lift [left, right] of the hammers 0..1; sink: how deep he crouches;
  // strike: seconds since the last blow; beat: {age, place}; shine 0..1 is how much light there is
  group.set = ({age, lift, sink, strike, beat, shine, t, swell}) => {
    // 1. The joints
    for (const [hand, letter] of [[-1, "L"], [1, "R"]]) {
      jointDict[`foot${letter}`].set(hand * 78, 0, hand * 14);
      jointDict[`hip${letter}`].set(hand * 40, 168 - sink * 22, 0);
      jointDict[`knee${letter}`].set(hand * (66 + sink * 14), 88 - sink * 9, 16 + sink * 12);
      const share = lift[hand < 0 ? 0 : 1];
      // the trunk turns with the arm that leads: its shoulder rises and goes back, the other one sinks and comes forward
      const lead = share - lift[hand < 0 ? 1 : 0];
      const shoulder = jointDict[`shoulder${letter}`].set(hand * 108, 282 - sink * 24 + lead * 30, -4 - lead * 38);
      const hammer = jointDict[`hand${letter}`].set(hand * mix(34, 190, share), mix(264, 392, share) - sink * 20, mix(112, 26, share) + Math.sin(Math.PI * share) * 45);
      // two bones to the hammer, the elbow pushed outwards
      way.subVectors(hammer, shoulder);
      const far = clamp(way.length(), 20, UP_ARM + FORE_ARM - 1);
      way.normalize();
      hammer.copy(shoulder).addScaledVector(way, far);
      const along = (UP_ARM * UP_ARM - FORE_ARM * FORE_ARM + far * far) / (2 * far);
      side.set(hand, -0.45, -0.5).addScaledVector(way, -side.dot(way)).normalize();
      jointDict[`elbow${letter}`].copy(shoulder).addScaledVector(way, along).addScaledVector(side, Math.sqrt(Math.max(0, UP_ARM * UP_ARM - along * along)));
    }
    jointDict.waist.set(0, 176 - sink * 22, 0);
    jointDict.neck.set(0, 300 - sink * 24, -2);
    const grown = smooth(0.4, 3.0, age);

    // 2. The bones: their frames, and the dark cores
    BONES.forEach(([from, to, one, two, , flat], bone) => {
      const frame = frames[bone];
      frame.from.copy(jointDict[from]);
      frame.z.subVectors(jointDict[to], jointDict[from]);
      frame.long = frame.z.length();
      frame.z.normalize();
      frame.x.crossVectors(Math.abs(frame.z.y) > 0.94 ? up.set(0, 0, 1) : Y, frame.z).normalize();
      frame.y.crossVectors(frame.z, frame.x);
      const thick = Math.max(one, two) * 0.66 * grown;
      cores[bone].matrix.makeBasis(frame.x, frame.y, frame.z).setPosition(frame.from).scale(scale.set(thick, thick * flat, frame.long));
      cores[bone].visible = grown > 0.05;
    });

    // 3. The helmet, the drum and the hammers
    helmet.position.set(HEAD.x, HEAD.y - sink * 25 - 24 * (1 - grown), HEAD.z);
    helmet.scale.setScalar(Math.max(0.01, smooth(2.2, 3.4, age)));
    helmet.rotation.set(0.2 * sink + 0.12 - 0.2 * Math.max(...lift), (lift[0] - lift[1]) * 0.2, 0);
    hold.position.copy(TITAN_DRUM.centre);
    hold.position.y -= sink * 23;
    hold.scale.setScalar(Math.max(0.01, smooth(1.2, 3.0, age)));
    Object.assign(drumSkin.uniforms.time, {value: t});
    drumSkin.uniforms.swell.value = swell;
    drumSkin.uniforms.age.value = strike;
    drumSkin.uniforms.shine.value = 0.55 + 0.45 * shine + swell * 0.3;
    hammers.forEach((hammer, number) => {
      hammer.position.copy(jointDict[number ? "handR" : "handL"]);
      hammer.scale.setScalar(Math.max(0.01, smooth(2.4, 3.4, age)));
    });

    // 4. Those that hang on him: they climb in an arc from the ground, then strike in waves that run up his body
    for (const pair of clingerMeshes) for (const mesh of pair) mesh.count = 0;
    skins.count = 0;
    slits.count = 0;
    for (const one of list) {
      const frame = frames[one.bone];
      const [, , thick, thin, , flat] = BONES[one.bone];
      const share = smooth(one.late * 1.7, one.late * 1.7 + 1.7, age);
      out.copy(frame.x).multiplyScalar(Math.cos(one.round)).addScaledVector(frame.y, Math.sin(one.round) * flat);
      const radius = mix(thick, thin, one.along) * (0.86 + 0.16 * Math.sin(one.along * Math.PI));
      spot.copy(frame.from).addScaledVector(frame.z, one.along * frame.long).addScaledVector(out, radius);
      out.normalize();
      // each stands out from the body: its front outwards, upright where it can be
      side.set(out.x, out.y * 0.35, out.z).normalize();
      up.set(0, 1, 0).addScaledVector(side, -side.y);
      if (up.lengthSq() < 0.05) up.copy(frame.z);
      up.normalize();
      way.crossVectors(up, side);
      turn.setFromRotationMatrix(matrix.makeBasis(way, up, side));
      spot.addScaledVector(up, -one.size * 7);
      if (share < 1) {
        const arc = Math.sin(Math.PI * share) * 60;
        spot.lerpVectors(one.from, scale.copy(spot), share);
        spot.y += arc;
      }
      const wave = (beat.place * 0.5 + one.bone * 0.31 + one.along * 1.3) % 1;
      const isDown = strike < 0.3 || (beat.age < 0.13 && wave < 0.5);
      world.compose(spot, turn, scale.setScalar(one.size));
      tint.setScalar(0.35 + 0.65 * shine);
      add(clingerMeshes[one.kind][isDown ? 1 : 0], world, tint);
      tint.setRGB(1, 0.035, 0.012).multiplyScalar(0.5 + (isDown ? 2.4 : 0.4) + swell * 0.7);
      add(skins, matrix.multiplyMatrices(world, skinLocal[one.kind]), tint);
      tint.setRGB(1, 0.5, 0.12).multiplyScalar(2.2);
      add(slits, matrix.multiplyMatrices(world, slitLocal), tint);
    }
    for (const mesh of [...clingerMeshes.flat(), skins, slits]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  };

  return group;
}
