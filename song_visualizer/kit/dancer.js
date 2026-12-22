// People made of the equalizer's blocks: they rise out of the ground block by block, dance on the beat and sink back.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

const BLOCK = 0.62;
const THIGH = 3 * BLOCK;
const SHIN = 3 * BLOCK;
const FOOT = 0.4;
const CHEST = 5 * BLOCK;
const UPPER_ARM = 3 * 0.66;
const TALL = FOOT + THIGH + SHIN + CHEST + 4 * BLOCK;        // a standing person, from the ground to the top of the head
const MOVE_BEATS = 8;                                        // a dance move lasts so many beats
export const RISE_S = 4.2;
export const SINK_S = 2.6;

// Each limb is a list of blocks in the limb's own space; its joint is at 0, and it hangs down from there
function buildLimbDict() {
  const fill = (wide, high, deep, size, from) => {
    const list = [];
    for (let x = 0; x < wide; x += 1) for (let y = 0; y < high; y += 1) for (let z = 0; z < deep; z += 1) {
      list.push({x: (x - (wide - 1) / 2) * size, y: from + (y + 0.5) * size, z: (z - (deep - 1) / 2) * size, size});
    }
    return list;
  };

  return {chest: fill(4, 5, 2, BLOCK, 0), head: fill(3, 3, 3, BLOCK, CHEST + BLOCK * 0.6),
          upperArm: fill(1, 3, 1, 0.66, -UPPER_ARM), lowerArm: fill(1, 4, 1, 0.6, -4 * 0.6),
          thigh: fill(2, 3, 2, BLOCK * 0.94, -THIGH), shin: fill(2, 3, 2, BLOCK * 0.86, -SHIN),
          foot: fill(2, 1, 3, BLOCK * 0.86, -SHIN - FOOT).map((block) => ({...block, z: block.z + 0.35}))};
}

// The dance moves: the angles of the joints at a place in the beat. `side` is 1 or -1, so neighbours mirror each other.
// `out` lifts an arm or a leg sideways, `ahead` swings it to the front, `bend` closes the elbow or the knee.
const wave = (beat, every = 1, late = 0) => Math.sin(((beat - late) / every) * Math.PI * 2);
const dip = (beat) => 0.5 + 0.5 * Math.cos(beat * Math.PI * 2);          // 1 on the beat, 0 between two beats
const MOVE_LIST = [
  // fists pump over the head, one after the other
  (beat) => ({lean: 0.1 * wave(beat, 2), twist: 0.35 * wave(beat, 2), sway: 0.35 * wave(beat, 2),
              armL: {out: 2.5 + 0.35 * wave(beat, 2), ahead: 0.2, bend: 0.5 + 0.5 * wave(beat, 2)}, armR: {out: 2.5 - 0.35 * wave(beat, 2), ahead: 0.2, bend: 0.5 - 0.5 * wave(beat, 2)},
              legL: {out: 0.2, ahead: 0.35 * dip(beat), bend: 0.7 * dip(beat)}, legR: {out: 0.2, ahead: 0.35 * dip(beat), bend: 0.7 * dip(beat)}, jump: 0}),
  // jumping: legs and arms open and close
  (beat) => { const open = 1 - dip(beat / 2); return {lean: 0, twist: 0, sway: 0,
              armL: {out: 0.4 + 2.4 * open, ahead: 0, bend: 0.25}, armR: {out: 0.4 + 2.4 * open, ahead: 0, bend: 0.25},
              legL: {out: 0.08 + 0.5 * open, ahead: 0, bend: 0.15}, legR: {out: 0.08 + 0.5 * open, ahead: 0, bend: 0.15}, jump: 1.5 * Math.sin(Math.PI * (beat % 1)) ** 2}; },
  // one arm points up, then the other one, the hips go the other way
  (beat, side) => { const turn = side * Math.tanh(3 * wave(beat, 2)); return {lean: 0.16 * turn, twist: 0.5 * turn, sway: -0.6 * turn,
              armL: {out: 1.4 + 1.2 * turn, ahead: 0.2, bend: 0.15 + 0.5 * (1 - turn)}, armR: {out: 1.4 - 1.2 * turn, ahead: 0.2, bend: 0.15 + 0.5 * (1 + turn)},
              legL: {out: 0.32, ahead: 0.12, bend: 0.45 * dip(beat) + 0.25 * (1 + turn)}, legR: {out: 0.32, ahead: 0.12, bend: 0.45 * dip(beat) + 0.25 * (1 - turn)}, jump: 0}; },
  // running on the spot, the knees high
  (beat) => { const run = wave(beat, 2); return {lean: 0, twist: -0.3 * run, sway: 0.15 * run,
              armL: {out: 0.35, ahead: -0.9 * run, bend: 1.6}, armR: {out: 0.35, ahead: 0.9 * run, bend: 1.6},
              legL: {out: 0.08, ahead: 1.35 * Math.max(0, run), bend: 1.7 * Math.max(0, run)}, legR: {out: 0.08, ahead: 1.35 * Math.max(0, -run), bend: 1.7 * Math.max(0, -run)}, jump: 0.35 * Math.abs(run)}; },
  // both arms wave from side to side over the head
  (beat, side) => { const bow = side * wave(beat, 4); return {lean: 0.3 * bow, twist: 0, sway: 0.7 * bow,
              armL: {out: 2.75 + 0.55 * bow, ahead: 0.1, bend: 0.2}, armR: {out: 2.75 - 0.55 * bow, ahead: 0.1, bend: 0.2},
              legL: {out: 0.28, ahead: 0.2 * dip(beat), bend: 0.5 * dip(beat)}, legR: {out: 0.28, ahead: 0.2 * dip(beat), bend: 0.5 * dip(beat)}, jump: 0}; },
];
const blend = (from, to, share) => (typeof from === "number" ? mix(from, to, share)
  : Object.fromEntries(Object.keys(from).map((name) => [name, blend(from[name], to[name], share)])));

// `personList` holds {x, z, from, to, colourList, size, side, seed}: where a person stands, from when to when, and its three colours from the feet up
export function buildDancers(personList, song) {
  const limbDict = buildLimbDict();
  const partList = [["chest"], ["head"], ["upperArm", "L"], ["lowerArm", "L"], ["upperArm", "R"], ["lowerArm", "R"],
                    ["thigh", "L"], ["shin", "L"], ["foot", "L"], ["thigh", "R"], ["shin", "R"], ["foot", "R"]];
  const blocksEach = partList.reduce((sum, [name]) => sum + limbDict[name].length, 0);
  const total = Math.max(1, personList.length * blocksEach);
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const colourList = new Float32Array(total * 3);
  const shineList = new Float32Array(total);
  geometry.setAttribute("aColour", new THREE.InstancedBufferAttribute(colourList, 3));
  geometry.setAttribute("aShine", new THREE.InstancedBufferAttribute(shineList, 1));
  // The same look as the equalizer's blocks. What is still under the ground is not drawn, and the cut glows
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    vertexShader: `attribute vec3 aColour; attribute float aShine; varying vec3 vColour, vNormal_; varying vec2 vUv; varying float vShine, vHigh;
      void main() {
        vec4 at = instanceMatrix * vec4(position, 1.0);
        vHigh = at.y; vColour = aColour; vShine = aShine; vUv = uv; vNormal_ = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * at;
      }`,
    fragmentShader: `varying vec3 vColour, vNormal_; varying vec2 vUv; varying float vShine, vHigh;
      void main() {
        if (vHigh < 0.0) discard;
        vec2 rim = smoothstep(0.0, 0.1, vUv) * smoothstep(0.0, 0.1, 1.0 - vUv);
        float light = 0.45 + 0.4 * max(0.0, vNormal_.z) + 0.35 * max(0.0, vNormal_.y);
        vec3 colour = vColour * light * (0.35 + 0.65 * rim.x * rim.y) * vShine;
        gl_FragColor = vec4(colour + vColour * smoothstep(0.45, 0.0, vHigh) * 0.9, 1.0);
      }`}), total);
  mesh.frustumCulled = false;
  const jointDict = {};
  for (const name of ["body", "torso", "armL", "elbowL", "armR", "elbowR", "legL", "kneeL", "legR", "kneeR"]) jointDict[name] = new THREE.Object3D();
  const {body, torso, armL, elbowL, armR, elbowR, legL, kneeL, legR, kneeR} = jointDict;
  body.add(torso, legL, legR);
  torso.add(armL, armR);
  armL.add(elbowL); armR.add(elbowR); legL.add(kneeL); legR.add(kneeR);
  armL.position.set(-2.5 * BLOCK - 0.05, CHEST - 0.3, 0); armR.position.set(2.5 * BLOCK + 0.05, CHEST - 0.3, 0);
  elbowL.position.y = -UPPER_ARM; elbowR.position.y = -UPPER_ARM;
  legL.position.set(-BLOCK * 1.05, 0, 0); legR.position.set(BLOCK * 1.05, 0, 0);
  kneeL.position.y = -THIGH; kneeR.position.y = -THIGH;
  const jointOf = {chest: () => torso, head: () => torso, upperArm: (side) => jointDict[`arm${side}`], lowerArm: (side) => jointDict[`elbow${side}`],
                   thigh: (side) => jointDict[`leg${side}`], shin: (side) => jointDict[`knee${side}`], foot: (side) => jointDict[`knee${side}`]};
  // How high each block is on a standing person: it gives the colour, and says how loud the song must be to light it
  const highOf = {chest: FOOT + THIGH + SHIN, head: FOOT + THIGH + SHIN, upperArm: FOOT + THIGH + SHIN + CHEST, lowerArm: FOOT + THIGH + SHIN + CHEST - UPPER_ARM,
                  thigh: FOOT + THIGH + SHIN, shin: FOOT + SHIN, foot: FOOT + SHIN};
  const place = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const shown = new THREE.Color();
  const paintList = personList.map((person) => person.colourList.map((colour) => new THREE.Color(colour)));

  // Where the song is, counted in beats
  const beatAt = (t) => {
    const last = song.beats.findLastIndex((beat) => beat <= t);
    if (last < 0) return 0;
    const next = song.beats[last + 1] ?? song.beats[last] + 0.46;
    return last + clamp((t - song.beats[last]) / (next - song.beats[last]));
  };
  const poseAt = (beat, side) => {
    const number = Math.floor(beat / MOVE_BEATS);
    const into = beat - number * MOVE_BEATS;
    const pose = MOVE_LIST[number % MOVE_LIST.length](beat, side);
    return into < 1 && number ? blend(MOVE_LIST[(number - 1) % MOVE_LIST.length](beat, side), pose, smooth(0, 1, into)) : pose;
  };

  return {mesh, tall: TALL, draw(t, {faceY = 0, level = 0.5} = {}) {
    const beat = beatAt(t);
    let index = 0;
    for (const [number, person] of personList.entries()) {
      const isHere = t > person.from && t < person.to;
      if (!isHere) {
        for (let block = 0; block < blocksEach; block += 1, index += 1) mesh.setMatrixAt(index, place.makeScale(0, 0, 0));
        continue;
      }
      const risen = smooth(0, RISE_S, t - person.from) * smooth(0, SINK_S, person.to - t);
      const awake = smooth(0.8, 1, risen);                   // it dances once it stands
      const still = {lean: 0, twist: 0, sway: 0, armL: {out: 0.12, ahead: 0, bend: 0.1}, armR: {out: 0.12, ahead: 0, bend: 0.1}, legL: {out: 0.06, ahead: 0, bend: 0}, legR: {out: 0.06, ahead: 0, bend: 0}, jump: 0};
      const pose = blend(still, poseAt(beat, person.side), awake);
      torso.rotation.set(0, pose.twist, pose.lean);
      for (const [joint, elbow, arm, sign] of [[armL, elbowL, pose.armL, -1], [armR, elbowR, pose.armR, 1]]) {
        joint.rotation.set(-arm.ahead, 0, sign * arm.out);
        elbow.rotation.set(-arm.bend, 0, 0);
      }
      let reach = 0;                                         // the longer leg stands on the ground
      for (const [joint, knee, leg, sign] of [[legL, kneeL, pose.legL, -1], [legR, kneeR, pose.legR, 1]]) {
        joint.rotation.set(-leg.ahead, 0, sign * leg.out);
        knee.rotation.set(leg.bend, 0, 0);
        reach = Math.max(reach, (THIGH * Math.cos(leg.ahead) + (SHIN + FOOT) * Math.cos(leg.ahead - leg.bend)) * Math.cos(leg.out));
      }
      body.scale.setScalar(person.size);
      body.rotation.y = faceY;
      const sideways = pose.sway * person.size;
      body.position.set(person.x + Math.cos(faceY) * sideways, (reach + pose.jump - (1 - risen) * (TALL + 0.4)) * person.size, person.z - Math.sin(faceY) * sideways);
      body.updateMatrixWorld(true);
      const paint = paintList[number];
      for (const [name, side] of partList) {
        const joint = jointOf[name](side);
        for (const block of limbDict[name]) {
          const size = block.size * 0.9;
          place.multiplyMatrices(joint.matrixWorld, local.makeScale(size, size, size).setPosition(block.x, block.y, block.z));
          mesh.setMatrixAt(index, place);
          const share = clamp((highOf[name] + block.y) / TALL);
          if (share < 0.5) shown.lerpColors(paint[0], paint[1], share * 2);
          else shown.lerpColors(paint[1], paint[2], share * 2 - 1);
          colourList.set([shown.r, shown.g, shown.b], index * 3);
          shineList[index] = mix(0.55, 1.5, smooth(-0.12, 0.12, level * 1.15 - share));    // the body is an equalizer too
          index += 1;
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    geometry.attributes.aColour.needsUpdate = true;
    geometry.attributes.aShine.needsUpdate = true;
  }};
}
