// How the houses stand and walk. A foot lands on a beat and stays where it landed until it is lifted, so none ever slides.
// A pose says where a house is: {x, y, z, yaw, pitch, roll, rise, air, show}. `rise` 0 sits on its footing, 1 stands on straight legs;
// `air` 1 lets the legs hang under the house, away from the ground.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

export const LEG_HEIGHT = 3.5;
const BONE = 2.35;
const STANCE = 0.68;       // of a step of two beats the foot stands this share
const {PI, sin, floor, sqrt, max, min} = Math;

// The song counted in beats: a whole number is a beat, and back from a count to the second
export function buildClock(song) {
  const pulse = song.buildPulse();
  const step = 60 / song.tempo;
  const find = (list, value, read) => {
    let [low, high] = [0, list.length - 1];
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (read(list[middle]) <= value) low = middle;
      else high = middle - 1;
    }
    return low;
  };
  const beatAt = (t) => {
    const place = find(pulse, t, (beat) => beat.t);
    if (t < pulse[0].t) return (t - pulse[0].t) / step;
    return place + (t - pulse[place].t) / max(0.05, (pulse[place + 1]?.t ?? pulse[place].t + step) - pulse[place].t);
  };
  const timeAt = (count) => {
    const place = clamp(floor(count), 0, pulse.length - 1);
    return pulse[place].t + (count - place) * max(0.05, (pulse[place + 1]?.t ?? pulse[place].t + step) - pulse[place].t);
  };
  return {beatAt, timeAt, pulse};
}

const UP = new THREE.Vector3(0, 1, 0);
const turnList = new THREE.Euler(0, 0, 0, "YXZ");

export function setFromPose(object, pose) {
  object.position.set(pose.x, pose.y, pose.z);
  object.rotation.set(pose.pitch, pose.yaw, pose.roll, "YXZ");
}

// Turns a pose and a point of the house into a point of the world
function placeOf(pose, x, y, z) {
  return new THREE.Vector3(x, y, z).applyEuler(turnList.set(pose.pitch, pose.yaw, pose.roll)).add(new THREE.Vector3(pose.x, pose.y, pose.z));
}

// The four feet and knees of one house at second `t`. `poseAt(t)` says where the house is, `ground(x, z)` how high the earth is
export function solveLegs(house, poseAt, t, clock, ground) {
  const pose = poseAt(t);
  const count = clock.beatAt(t);
  const {wide, deep, index} = house.spec;
  const legList = [];
  for (let leg = 0; leg < 4; leg += 1) {
    const [sideX, sideZ] = [leg < 2 ? 1 : -1, leg % 2 ? -1 : 1];
    const group = ((leg === 0 || leg === 3 ? 0 : 1) + index) % 2;
    const hip = placeOf(pose, sideX * wide * 0.36, 0.25, sideZ * deep * 0.34);
    const footOf = (one) => {
      const home = placeOf({...one, pitch: 0, roll: 0}, sideX * wide * 0.5, 0, sideZ * deep * 0.52);
      home.y = ground(home.x, home.z);
      return home;
    };
    const cycle = (count - group) / 2;
    const number = floor(cycle);
    const into = cycle - number;
    const planted = footOf(poseAt(clock.timeAt(number * 2 + group + STANCE)));
    let foot = planted;
    let swing = 0;
    if (into > STANCE) {
      swing = (into - STANCE) / (1 - STANCE);
      const next = footOf(poseAt(clock.timeAt(number * 2 + group + 2 + STANCE)));
      const far = planted.distanceTo(next);
      foot = planted.clone().lerp(next, smooth(0, 1, swing));
      foot.y += sin(swing * PI) * min(1.5, far * 0.45);
    }
    if (pose.air > 0) {
      const hang = placeOf(pose, sideX * wide * 0.56, -BONE * 0.9 + sin(t * 3 + leg + index) * 0.25, sideZ * deep * 0.4);
      foot = foot.clone().lerp(hang, pose.air);
    }
    // two bones: the knee stands out to the side of the line from hip to foot
    const reach = hip.distanceTo(foot);
    const out = new THREE.Vector3(sideX, 0, sideZ * 0.55).applyAxisAngle(UP, pose.yaw).normalize();
    const along = foot.clone().sub(hip).normalize();
    out.addScaledVector(along, -out.dot(along)).normalize();
    const bone = max(BONE, reach / 2 + 0.01);
    const knee = hip.clone().lerp(foot, 0.5).addScaledVector(out, sqrt(max(0, bone * bone - (reach * reach) / 4)));
    legList.push({hip, knee, foot, swing, out, age: swing ? undefined : into * 2, air: pose.air});
  }
  return legList;
}

// The legs of every house in a few drawn calls: one set of copies for each kind of leg and each of its pieces
export function buildLegRig(kindDict, most) {
  const group = new THREE.Group();
  const rigDict = {};
  for (const [kind, partDict] of Object.entries(kindDict)) {
    rigDict[kind] = {};
    for (const [part, source] of Object.entries(partDict)) {
      rigDict[kind][part] = source.children.map((mesh) => {
        const copies = new THREE.InstancedMesh(mesh.geometry, mesh.material, most * 4);
        copies.castShadow = copies.receiveShadow = true;
        copies.frustumCulled = false;
        copies.count = 0;
        group.add(copies);
        return copies;
      });
    }
  }
  const dummy = new THREE.Object3D();
  const down = new THREE.Vector3(0, -1, 0);
  const put = (copiesList, from, to, thick) => {
    dummy.position.copy(from);
    const way = to.clone().sub(from);
    dummy.scale.set(thick, way.length(), thick);
    dummy.quaternion.setFromUnitVectors(down, way.normalize());
    dummy.updateMatrix();
    for (const copies of copiesList) copies.setMatrixAt(copies.count++, dummy.matrix);
  };
  const clear = () => group.children.forEach((copies) => { copies.count = 0; });
  const add = (kind, legList, size = 1) => {
    for (const {hip, knee, foot, out} of legList) {
      const rig = rigDict[kind];
      put(rig.thigh, hip, knee, size);
      put(rig.shin, knee, foot.clone().add(new THREE.Vector3(0, 0.5 * size, 0)), size);
      dummy.position.copy(foot);
      dummy.scale.setScalar(size);
      dummy.rotation.set(0, Math.atan2(out.x, out.z), 0);
      dummy.updateMatrix();
      for (const copies of rig.foot) copies.setMatrixAt(copies.count++, dummy.matrix);
    }
  };
  const finish = () => group.children.forEach((copies) => { copies.instanceMatrix.needsUpdate = true; });
  return {group, clear, add, finish};
}

// Standing up, `share` 0 asleep to 1 standing: it shakes, tears loose, pushes, wobbles, stands
export function standUp(pose, share, t) {
  if (share <= 0) return pose;
  const shake = smooth(0.02, 0.2, share) * (1 - smooth(0.5, 0.8, share));
  const loose = smooth(0.2, 0.42, share);
  const push = smooth(0.45, 0.72, share);
  const wobble = share > 0.66 ? Math.exp(-(share - 0.66) * 9) * sin((share - 0.66) * 38) * (1 - smooth(0.92, 1, share)) : 0;
  const rise = mix(mix(0, 0.2, loose), 1, push) + wobble * 0.22 * smooth(0.66, 0.74, share);
  return {...pose, rise,
          x: pose.x + sin(t * 47 + pose.z) * 0.07 * shake, z: pose.z + sin(t * 39 + pose.x) * 0.05 * shake,
          y: pose.y + rise * LEG_HEIGHT + sin(t * 61) * 0.04 * shake,
          roll: pose.roll + sin(t * 23) * 0.025 * shake + loose * (1 - push) * 0.11 + wobble * 0.09,
          pitch: pose.pitch + sin(t * 29) * 0.015 * shake - push * (1 - smooth(0.66, 0.95, share)) * 0.08};
}
