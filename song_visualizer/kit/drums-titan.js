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

// an armoured fist closed round the barrel of a hammer (which lies along x): four fingers and a thumb in joints, the palm below
function buildFist() {
  const pile = buildPile();
  for (let finger = 0; finger < 5; finger += 1) {
    const isThumb = finger === 4;
    const x = isThumb ? -12 : -22 + finger * 14.5;
    for (let joint = 0; joint < (isThumb ? 4 : 7); joint += 1) {
      // from the palm under the barrel, round its front (the thumb round its back) and over the top
      const a = -Math.PI / 2 + (isThumb ? -1 : 1) * (0.35 + joint * 0.56);
      pile.add(box(9, 11, 19 - joint * 0.9, 3), "iron", {at: [x, Math.sin(a) * 34, Math.cos(a) * 34], turn: [-a, 0, 0], shade: 0.75});
    }
  }
  pile.add(box(62, 20, 46, 8), "iron", {at: [0, -43, 0]});
  pile.add(new THREE.CylinderGeometry(19, 24, 30, 12), "dark", {at: [0, -62, 0]});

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

// `upper` is the iron of his shoulders, arms and hammers, which the moon rims harder than the rest
export function buildTitan(metal, upper, random, count = 820) {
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
  const shapes = [0, 1, 2].map((kind) => [buildClinger(parts, kind, [1, 0.55]), buildClinger(parts, kind, [0, 0])]);
  const clingerMeshes = [metal, upper].map((material) => shapes.map((pair) => pair.map((shape) => make(shape, material, count))));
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
  const helmet = new THREE.Mesh(buildHelmet(), upper);
  const slit = new THREE.Mesh(box(48, 5.5, 4, 1.5), new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.36, 0.06).multiplyScalar(5), fog: false}));
  slit.position.set(0, 23, 35.5);
  helmet.add(slit);
  const hammerShape = buildHammer();
  const hammers = [new THREE.Mesh(hammerShape, upper), new THREE.Mesh(hammerShape, upper)];
  const fistShape = buildFist();
  const fists = [new THREE.Mesh(fistShape, upper), new THREE.Mesh(fistShape, upper)];
  group.add(...fists);
  const drum = new THREE.Mesh(buildGreatDrum(), metal);
  const drumSkin = buildGreatSkin();
  const hold = new THREE.Group();
  hold.add(drum, drumSkin.mesh);
  hold.quaternion.setFromUnitVectors(Y, TITAN_DRUM.normal);
  group.add(helmet, hold, ...hammers);

  // the muscles: each bone carries faceted plates in a grid, [along it, round it]; dark lanes stay between them
  const GRID = BONES.map((bone, number) => (number === 5 ? [3, 6] : number === 6 ? [3, 3] : number === 4 ? [1, 5] : [2, 4]));
  const plates = make(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({color: 0x454c58, metalness: 0.72, roughness: 0.46, flatShading: true}),
                      GRID.reduce((sum, [a, r]) => sum + a * r, 0));
  // how deep in a lane between two muscles a place lies: 0 on a muscle, 1 in the lane
  const lane = (bone, along, round) => {
    const [a, r] = GRID[bone];
    const u = Math.abs(((along * a) % 1) - 0.5) * 2, w = Math.abs((((round / (Math.PI * 2)) * r + 100) % 1) - 0.5) * 2;
    return smooth(0.6, 0.86, Math.max(u, w));
  };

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
  const matrix = new THREE.Matrix4(), world = new THREE.Matrix4(), turn = new THREE.Quaternion(), quaternion = new THREE.Quaternion();
  const add = (mesh, value, colour) => {
    mesh.setMatrixAt(mesh.count, value);
    mesh.setColorAt(mesh.count, colour);
    mesh.count += 1;
  };

  // age: seconds since he began to gather himself; lift [left, right] of the hammers 0..1; sink: how deep he crouches;
  // strike: seconds since the last blow; beat: {age, place}; shine 0..1 is how much light there is
  group.set = ({age, lift, sink, strike, beat, shine, t, swell, turnBy = 0}) => {
    // 1. The joints
    for (const [hand, letter] of [[-1, "L"], [1, "R"]]) {
      jointDict[`foot${letter}`].set(hand * 78, 0, hand * 14);
      jointDict[`hip${letter}`].set(hand * 40, 168 - sink * 22, 0);
      jointDict[`knee${letter}`].set(hand * (66 + sink * 14), 88 - sink * 9, 16 + sink * 12);
      const share = lift[hand < 0 ? 0 : 1];
      // the trunk turns with the arm that leads: its shoulder rises and goes back, the other one sinks and comes forward
      const lead = share - lift[hand < 0 ? 1 : 0];
      const shoulder = jointDict[`shoulder${letter}`].set(hand * 108, 282 - sink * 24 + lead * 30, -4 - lead * 38);
      // a long way for the raised arm: out, high and back behind the shoulder
      const hammer = jointDict[`hand${letter}`].set(hand * mix(34, 215, share), mix(264, 414, share) - sink * 20, mix(112, -52, share) + Math.sin(Math.PI * share) * 70);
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
    // he lives between his blows: the weight goes from one leg to the other, and the chest fills and empties
    const sway = Math.sin(t * 2.1) * 24 * grown, breath = Math.sin(t * 3.6) * 1.9 * grown;
    for (const [name, much] of [["hipL", 0.7], ["hipR", 0.7], ["waist", 0.8], ["neck", 1], ["shoulderL", 1.1], ["shoulderR", 1.1], ["elbowL", 0.7], ["elbowR", 0.7]]) {
      jointDict[name].x += sway * much;
    }
    for (const letter of ["L", "R"]) {
      jointDict[`shoulder${letter}`].y += breath * 7;
      jointDict[`shoulder${letter}`].z += breath * 4;
      jointDict[`elbow${letter}`].y += breath * 4;
    }
    // the trunk turns after the arm: everything above the waist swings round his own middle
    for (const name of ["neck", "shoulderL", "shoulderR", "elbowL", "elbowR", "handL", "handR"]) {
      const joint = jointDict[name], x = joint.x - sway, z = joint.z;
      joint.x = sway + x * Math.cos(turnBy) + z * Math.sin(turnBy);
      joint.z = z * Math.cos(turnBy) - x * Math.sin(turnBy);
    }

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
    hold.position.x = TITAN_DRUM.centre.z * Math.sin(turnBy) + sway;
    hold.position.z = TITAN_DRUM.centre.z * Math.cos(turnBy);
    hold.quaternion.setFromUnitVectors(Y, TITAN_DRUM.normal).premultiply(quaternion.setFromAxisAngle(Y, turnBy));
    helmet.rotation.y += turnBy;
    hold.position.y += breath * 5 - sink * 23;
    hold.scale.setScalar(Math.max(0.01, smooth(1.2, 3.0, age) * (1 + breath * 0.025)));
    helmet.position.x += sway;
    Object.assign(drumSkin.uniforms.time, {value: t});
    drumSkin.uniforms.swell.value = swell;
    drumSkin.uniforms.age.value = strike;
    drumSkin.uniforms.shine.value = 0.55 + 0.45 * shine + swell * 0.3;
    hammers.forEach((hammer, number) => {
      hammer.position.copy(jointDict[number ? "handR" : "handL"]);
      hammer.scale.setScalar(Math.max(0.01, smooth(2.4, 3.4, age)));
      // the fist takes it from the side of the forearm
      way.subVectors(jointDict[number ? "handR" : "handL"], jointDict[number ? "elbowR" : "elbowL"]).normalize();
      side.set(1, 0, 0).addScaledVector(way, -way.x).normalize();
      out.crossVectors(side, way);
      hammer.quaternion.setFromRotationMatrix(matrix.makeBasis(side, way, out));
      fists[number].position.copy(hammer.position);
      fists[number].quaternion.copy(hammer.quaternion);
      fists[number].scale.copy(hammer.scale);
    });

    plates.count = 0;
    GRID.forEach(([alongMuch, roundMuch], bone) => {
      const frame = frames[bone];
      const [, , thick, thin, , flat] = BONES[bone];
      for (let i = 0; i < alongMuch; i += 1) {
        for (let j = 0; j < roundMuch; j += 1) {
          const along = (i + 0.5) / alongMuch, round = ((j + 0.5) / roundMuch) * Math.PI * 2;
          const radius = mix(thick, thin, along) * (bone === 5 || bone === 6 ? 1 + breath * 0.05 : 1);
          out.copy(frame.x).multiplyScalar(Math.cos(round)).addScaledVector(frame.y, Math.sin(round) * flat);
          spot.copy(frame.from).addScaledVector(frame.z, along * frame.long).addScaledVector(out, radius * 0.88);
          side.copy(out).normalize();
          up.copy(frame.z).addScaledVector(side, -side.dot(frame.z)).normalize();
          way.crossVectors(up, side);
          turn.setFromRotationMatrix(matrix.makeBasis(way, up, side));
          scale.set(radius * Math.sin(Math.PI / roundMuch) * 0.86, (frame.long / alongMuch) * 0.5, radius * 0.36).multiplyScalar(grown);
          // cold on the side the moon stands, red from below the drum
          const moon = clamp(0.5 + side.x * 0.6 + side.y * 0.3);
          tint.setRGB(0.55 + moon * 0.6, 0.55 + moon * 0.9, 0.6 + moon * 1.4).multiplyScalar(0.4 + 0.6 * shine);
          add(plates, world.compose(spot, turn, scale), tint);
        }
      }
    });
    plates.instanceMatrix.needsUpdate = true;
    plates.instanceColor.needsUpdate = true;

    // 4. Those that hang on him: they climb in an arc from the ground, then strike in waves that run up his body
    for (const mesh of clingerMeshes.flat(2)) mesh.count = 0;
    skins.count = 0;
    slits.count = 0;
    list.forEach((one, number) => {
      const frame = frames[one.bone];
      const [, , thick, thin, , flat] = BONES[one.bone];
      const share = smooth(one.late * 1.7, one.late * 1.7 + 1.7, age);
      // some climb his legs, and some lose their hold, drop and are gone until another takes the place
      const along = one.bone < 4 && number % 4 === 0 ? (one.along + t * 0.035) % 1 : one.along;
      const fallen = share >= 1 && number % 9 === 0 ? (t + one.late * 7) % 2.4 : 9;
      const between = lane(one.bone, along, one.round);
      // on a muscle they stand apart, so that the plate under them is seen; the lanes stay bare
      if (share >= 1 && (number % 5 < 2 || (between > 0.6 && number % 2))) return;
      out.copy(frame.x).multiplyScalar(Math.cos(one.round)).addScaledVector(frame.y, Math.sin(one.round) * flat);
      const radius = mix(thick, thin, along) * (0.86 + 0.16 * Math.sin(along * Math.PI) - 0.16 * between) * (one.bone === 5 || one.bone === 6 ? 1 + breath * 0.06 : 1);
      spot.copy(frame.from).addScaledVector(frame.z, along * frame.long).addScaledVector(out, radius);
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
      if (fallen < 1.7) {
        spot.addScaledVector(side, fallen * 22);
        spot.y -= fallen * fallen * 55;
        turn.multiply(quaternion.setFromAxisAngle(Y, fallen * 4));
        if (spot.y < 4) return;
      }
      const wave = (beat.place * 0.5 + one.bone * 0.31 + along * 1.3) % 1;
      const isDown = strike < 0.3 || (beat.age < 0.13 && wave < 0.5);
      world.compose(spot, turn, scale.setScalar(one.size));
      // bright on a muscle, black in the lane between two, so that from afar he has a shape and not a swarm
      const lit = mix(1, 0.09, between), moon = clamp(0.5 + side.x * 0.6 + side.y * 0.3);
      tint.setRGB(0.55 + moon * 0.5, 0.55 + moon * 0.6, 0.6 + moon * 0.8).multiplyScalar((0.35 + 0.65 * shine) * lit);
      add(clingerMeshes[one.bone >= 6 ? 1 : 0][one.kind][isDown ? 1 : 0], world, tint);
      if (between < 0.5) {
        tint.setRGB(1, 0.035, 0.012).multiplyScalar((isDown ? 2.6 : 0.16) + swell * 0.6);
        add(skins, matrix.multiplyMatrices(world, skinLocal[one.kind]), tint);
        tint.setRGB(1, 0.5, 0.12).multiplyScalar(1.3 * lit);
        add(slits, matrix.multiplyMatrices(world, slitLocal), tint);
      }
    });
    for (const mesh of [...clingerMeshes.flat(2), skins, slits]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  };

  return group;
}
