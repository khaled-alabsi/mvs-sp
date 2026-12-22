// The walking robot of the battle: 30 units high, looks to -z. Its legs are posed so that a planted foot never slides.
import * as THREE from "three";
import {buildArmour, buildMetal, buildProfile} from "./metal.js";
import {clamp, smooth} from "./song.js";
import {buildLight} from "./stage.js";

export const STRIDE = 14;    // what the robot walks in one step
const THIGH = 7.7;
const SHIN = 7.7;
const HIP_HIGH = 14.4;
const HIP_WIDE = 3.4;
const ANKLE_HIGH = 1.7;

export function add(parent, geometry, material, [x, y, z] = [0, 0, 0], [turnX, turnY, turnZ] = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(turnX, turnY, turnZ);
  mesh.castShadow = !material.transparent;
  mesh.receiveShadow = !material.transparent;
  parent.add(mesh);

  return mesh;
}

export const buildTube = (from, to, long, sides = 20) => new THREE.CylinderGeometry(from, to, long, sides);
export const buildBox = (wide, high, deep) => new THREE.BoxGeometry(wide, high, deep);

export function addGroup(parent, [x, y, z]) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);

  return group;
}

// Where both feet stand after `steps` steps, seen from the body: one is planted and stays behind, the other swings over to the front
export function readGait(steps) {
  const number = Math.floor(steps);
  const share = steps - number;
  const planted = {ahead: STRIDE * (0.5 - share), up: 0, tilt: 0};
  const swinging = {ahead: STRIDE * (-0.5 - share + 2 * smooth(0.05, 0.95, share)), up: Math.sin(Math.PI * share) * 4.6, tilt: Math.sin(Math.PI * 2 * share) * 0.4};

  return ((number % 2) + 2) % 2 ? [swinging, planted] : [planted, swinging];
}

function buildLeg(body, side, {hull, trim, dark, steel, light}) {
  const thigh = addGroup(body, [side * HIP_WIDE, 0, 0]);
  add(thigh, buildTube(1.55, 1.55, 2.7), dark, [0, 0, 0], [0, 0, Math.PI / 2]);
  add(thigh, buildTube(0.95, 0.95, 3), steel, [0, 0, 0], [0, 0, Math.PI / 2]);
  add(thigh, buildTube(0.85, 0.7, THIGH), dark, [0, -THIGH / 2, 0]);
  const front = [[-1.05, 2.6], [1.05, 2.6], [1.55, 1.3], [1.4, -1.6], [0.8, -2.5], [-0.8, -2.5], [-1.4, -1.6], [-1.55, 1.3]];
  add(thigh, buildArmour(front, 1.3), hull, [0, -3.5, -1.3], [0.05, 0, 0]);
  add(thigh, buildArmour(front.map(([x, y]) => [x * 0.55, y * 0.6]), 0.3), trim, [0, -3.3, -2.1], [0.05, 0, 0]);
  add(thigh, buildProfile([[1.5, 2.5], [1.8, 0], [0.9, -2.5], [-1.3, -2.2], [-1.7, 0.6], [-0.9, 2.5]], 0.5), hull, [side * 1.55, -3.4, 0]);
  add(thigh, buildBox(0.16, 1.7, 0.3), light, [side * 1.92, -3.3, 0.1]);
  for (const at of [-0.7, 0.7]) {
    add(thigh, buildTube(0.34, 0.34, 3.4, 12), dark, [at, -2.6, 1.5], [-0.1, 0, 0]);
    add(thigh, buildTube(0.2, 0.2, 3.6, 12), steel, [at, -5.1, 1.7], [-0.05, 0, 0]);
  }

  const shin = addGroup(thigh, [0, -THIGH, 0]);
  add(shin, buildTube(1.45, 1.45, 2.4), dark, [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const at of [-1, 1]) {
    add(shin, buildTube(1.15, 1.15, 0.35), hull, [at * 1.35, 0, 0], [0, 0, Math.PI / 2]);
    add(shin, buildTube(0.5, 0.5, 0.55), steel, [at * 1.4, 0, 0], [0, 0, Math.PI / 2]);
  }
  add(shin, buildProfile([[1.1, 1.5], [1.9, 0.6], [1.7, -1.1], [0.9, -1.6]], 1.7), trim, [0, 0.2, -0.3]);                         // the knee
  add(shin, buildTube(0.75, 0.6, SHIN), dark, [0, -SHIN / 2, 0]);
  add(shin, buildProfile([[1.5, 2.6], [2.3, 1.2], [2, -2.6], [1.2, -3.1], [0.6, -2.8], [0.6, 2.4]], 1.6), hull, [0, -4, 0]);        // the blade in front
  add(shin, buildBox(0.34, 3.4, 0.2), light, [0, -4.3, -2.4], [0.09, 0, 0]);
  for (const at of [-1, 1]) {
    add(shin, buildProfile([[1.3, 2.5], [1.7, -2.2], [1, -3.2], [-1.6, -3], [-2.4, -1.2], [-2.2, 1.4], [-1.2, 2.5]], 0.65), hull, [at * 1.35, -4, 0], [0, at * -0.08, 0]);
    add(shin, buildProfile([[0.6, 1.2], [0.9, -1.4], [-0.9, -1.4], [-1.2, 0.8]], 0.2), at === side ? trim : dark, [at * 1.78, -4, 0]);
    add(shin, buildTube(0.62, 0.42, 1.7, 14), steel, [at * 0.75, -3.4, 2.4], [0.3, 0, 0]);
    add(shin, new THREE.CircleGeometry(0.4, 14), light, [at * 0.75, -4.23, 2.16], [Math.PI / 2 + 0.3, 0, 0]);
  }
  add(shin, buildBox(2.1, 2.4, 1.3), dark, [0, -2.6, 1.7]);

  const foot = addGroup(shin, [0, -SHIN, 0]);
  add(foot, buildTube(0.95, 1.2, 1.5), dark, [0, -0.3, 0]);
  add(foot, buildTube(0.6, 0.6, 3.2), steel, [0, 0, 0], [0, 0, Math.PI / 2]);
  add(foot, buildProfile([[3, -1.6], [3, -1.1], [1.4, 0.1], [-0.9, 0.3], [-2, -0.6], [-2.2, -1.6]], 2.9), hull, [0, 0, 0]);
  for (const toe of [-1.05, 1.05]) {
    add(foot, buildProfile([[5.4, -1.62], [5.2, -1.1], [3.6, -0.5], [2.6, -0.6], [2.6, -1.62]], 1.3), trim, [toe, 0, 0], [0, -toe * 0.08, 0]);
    add(foot, buildProfile([[-1.6, -1.62], [-1.6, -0.6], [-2.8, -0.9], [-3.4, -1.62]], 0.9), dark, [toe * 0.9, 0, 0]);
  }

  return {thigh, shin, foot};
}

function buildTorso(body, {hull, trim, dark, steel, light}) {
  const torso = addGroup(body, [0, 1.4, 0]);
  add(torso, buildTube(1.9, 2.2, 2.8), dark, [0, 0.6, 0]);
  for (const [high, wide] of [[1.5, 2.5], [0.6, 2.2], [-0.3, 2]]) add(torso, buildArmour([[-wide, 0.35], [wide, 0.35], [wide * 0.86, -0.35], [-wide * 0.86, -0.35]], 3.4), steel, [0, high, -0.3]);

  // The chest: a wedge, wide at the shoulders
  add(torso, buildArmour([[-3.4, 3.3], [3.4, 3.3], [4.9, 2.2], [4.5, -0.6], [2.7, -3.1], [-2.7, -3.1], [-4.5, -0.6], [-4.9, 2.2]], 4.4, {bevel: 0.35}), hull, [0, 5.5, 0]);
  for (const side of [-1, 1]) {
    add(torso, buildArmour([[1.8, 2.7], [4.7, 2.1], [4.5, 0], [3.3, -1.6], [2.2, -1], [2, 0.4]], 0.9, {side}), hull, [0, 5.6, -2.5], [0.1, side * 0.13, 0]);
    add(torso, buildArmour([[2.5, 1.9], [4.1, 1.6], [4, 0.6], [2.7, 0.8]], 0.3, {side}), trim, [0, 5.6, -3.08], [0.1, side * 0.13, 0]);
    for (let slit = 0; slit < 3; slit += 1) add(torso, buildBox(1.2, 0.14, 0.2), light, [side * 3.3, 5.3 - slit * 0.42, -3.02 + slit * 0.03], [0.1, side * 0.13, side * 0.25]);
    add(torso, buildProfile([[2.4, 1], [1.6, -1.8], [-1.6, -1.8], [-2.2, 1]], 0.5), dark, [side * 3.6, 3.2, 0], [0, 0, side * -0.55]);
    add(torso, buildTube(0.3, 0.3, 4, 10), steel, [side * 2.3, 1.7, -1.5], [0.2, 0, side * 0.35]);
  }
  add(torso, buildArmour([[-2.6, 1], [2.6, 1], [3.4, 0], [2.2, -0.9], [-2.2, -0.9], [-3.4, 0]], 3.8), trim, [0, 9, 0.2]);           // the collar

  // The reactor
  add(torso, buildTube(2.35, 2.2, 1, 40), steel, [0, 5.2, -2.7], [Math.PI / 2, 0, 0]);
  add(torso, buildTube(2, 2, 1.1, 40), dark, [0, 5.2, -2.75], [Math.PI / 2, 0, 0]);
  add(torso, new THREE.TorusGeometry(2.15, 0.16, 10, 48), trim, [0, 5.2, -3.25]);
  add(torso, new THREE.CircleGeometry(0.62, 32), light, [0, 5.2, -3.34], [0, Math.PI, 0]);
  add(torso, new THREE.TorusGeometry(0.98, 0.09, 8, 40), light, [0, 5.2, -3.32]);
  for (let spoke = 0; spoke < 6; spoke += 1) {
    const turn = (spoke / 6) * Math.PI * 2;
    add(torso, buildBox(0.22, 0.4, 0.2), steel, [Math.sin(turn) * 0.8, 5.2 + Math.cos(turn) * 0.8, -3.33], [0, 0, -turn]);
  }

  // The back: the board of the straight equalizer between two engines
  add(torso, buildArmour([[-3.6, 3.5], [3.6, 3.5], [3.9, 2.6], [3.4, -3.3], [-3.4, -3.3], [-3.9, 2.6]], 1.4), dark, [0, 5.6, 3]);
  add(torso, buildArmour([[-3.3, 3], [3.3, 3], [3.3, 2.7], [-3.3, 2.7]], 0.3), trim, [0, 5.9, 3.85]);
  for (const side of [-1, 1]) {
    add(torso, buildTube(0.95, 1.05, 4.6, 24), hull, [side * 4.2, 6.6, 3.9], [0.22, 0, 0]);
    add(torso, buildTube(1.1, 0.8, 1.5, 24), steel, [side * 4.2, 3.7, 3.25], [0.22, 0, 0]);
    add(torso, new THREE.CircleGeometry(0.72, 24), light, [side * 4.2, 2.94, 3.08], [Math.PI / 2 + 0.22, 0, 0]);
    add(torso, buildTube(1.02, 1.02, 0.4, 24), trim, [side * 4.2, 8.2, 4.25], [0.22, 0, 0]);
    add(torso, buildProfile([[0.8, 3], [-1.6, 4.4], [-2.4, 3.6], [-1.2, 0], [0.8, 0]], 0.25), hull, [side * 5.2, 7.6, 4.2], [0, 0, side * -0.35]);
  }

  return torso;
}

function buildHead(torso, {hull, trim, dark, steel, light}) {
  const head = addGroup(torso, [0, 9.8, -0.7]);
  add(head, buildTube(0.8, 1.1, 1.3), dark, [0, 0, 0.2]);
  add(head, buildProfile([[1.5, 0.4], [1.7, 1.5], [1.2, 2.7], [0, 3.1], [-1.5, 2.6], [-1.7, 1], [-0.8, 0.2]], 2), hull);
  for (const side of [-1, 1]) {
    add(head, buildProfile([[1.4, 0.2], [1.3, 1.6], [0.2, 2.6], [-1.2, 2.2], [-1.2, 0.6]], 0.3), hull, [side * 1.2, 0, 0]);
    add(head, buildTube(0.46, 0.46, 0.4, 16), steel, [side * 1.45, 1.5, 0.3], [0, 0, Math.PI / 2]);
    add(head, buildArmour([[0.05, 0], [1.9, 1.7], [1.7, 1.75], [0.05, 0.5]], 0.14, {side}), trim, [0, 2.5, -1.35], [-0.25, 0, 0]);    // the crest, a V
    add(head, buildBox(0.8, 0.24, 0.3), light, [side * 0.48, 1.72, -1.66], [0, side * 0.2, side * 0.2]);                             // the eyes
  }
  add(head, buildArmour([[-0.95, 0.5], [0.95, 0.5], [0.6, -0.7], [-0.6, -0.7]], 0.6), steel, [0, 0.8, -1.5], [-0.12, 0, 0]);          // the jaw
  for (const slit of [-0.35, 0, 0.35]) add(head, buildBox(0.1, 0.6, 0.12), dark, [slit, 0.85, -1.9], [-0.12, 0, 0]);
  add(head, buildProfile([[1.6, 2.1], [1.4, 3.3], [-1.4, 3.4], [-1.2, 2.6]], 0.45), trim);

  return head;
}

function buildArm(torso, side, {hull, trim, dark, steel, light}) {
  const shoulder = addGroup(torso, [side * 6.5, 7.4, 0]);
  add(shoulder, new THREE.SphereGeometry(1.7, 24, 16), dark, [-side * 0.3, -0.2, 0]);
  add(shoulder, buildArmour([[-1.7, 2.2], [1.3, 2.7], [2.9, 1.4], [3.1, -1.8], [2, -2.7], [1.3, -0.9], [-1.5, 0.2]], 4.4, {side, bevel: 0.3}), hull);
  add(shoulder, buildArmour([[1.6, 1.5], [3.1, 1], [3.4, -1.9], [2.3, -2.9], [2, -1.6]], 4.9, {side}), trim, [side * 0.12, -0.1, 0]);
  for (const at of [-2.35, 2.35]) add(shoulder, buildArmour([[-1, 1.6], [1, 2], [1.9, 1], [-0.8, 0.8]], 0.25, {side}), dark, [0, 0, at]);
  add(shoulder, buildBox(0.16, 1.7, 0.4), light, [side * 3.62, -0.5, 0], [0, 0, side * 0.12]);

  // The missile box: six tubes with dark mouths
  add(shoulder, buildTube(0.6, 0.8, 1), steel, [0, 2.7, 0.3]);
  add(shoulder, buildProfile([[1.9, 1.2], [1.9, -1], [-1.5, -1.1], [-2.3, 0], [-1.7, 1.2]], 2.9), hull, [0, 4.1, 0.2]);
  for (let tube = 0; tube < 6; tube += 1) {
    const spot = [((tube % 3) - 1) * 0.92, 3.68 + Math.floor(tube / 3) * 0.94, -1.85];
    add(shoulder, buildTube(0.42, 0.42, 0.5, 16), steel, spot, [Math.PI / 2, 0, 0]);
    add(shoulder, new THREE.CircleGeometry(0.33, 16), dark, [spot[0], spot[1], -2.11], [0, Math.PI, 0]);
    add(shoulder, new THREE.CircleGeometry(0.15, 12), light, [spot[0], spot[1], -2.13], [0, Math.PI, 0]);
  }

  // The arm and the gun
  add(shoulder, buildTube(0.85, 0.75, 5), dark, [side * 0.8, -3.6, 0.3], [-0.08, 0, 0]);
  add(shoulder, buildArmour([[-1, 1.4], [1, 1.4], [1.25, -0.6], [0.7, -1.5], [-0.7, -1.5], [-1.25, -0.6]], 2.3), hull, [side * 0.8, -3.4, 0.3]);
  const gun = addGroup(shoulder, [side * 0.8, -6.2, 0.5]);
  add(gun, new THREE.SphereGeometry(1.35, 24, 16), dark);
  add(gun, buildTube(0.75, 0.75, 3, 20), steel, [0, 0, 0], [0, 0, Math.PI / 2]);
  add(gun, buildTube(1.35, 1.6, 4.4, 8).rotateY(Math.PI / 8), hull, [0, 0, 2.9], [Math.PI / 2, 0, 0]);
  add(gun, buildTube(1.5, 1.35, 0.7, 8).rotateY(Math.PI / 8), trim, [0, 0, 5.2], [Math.PI / 2, 0, 0]);
  add(gun, buildBox(0.8, 0.7, 3.4), dark, [0, 1.6, 2.8]);
  add(gun, buildBox(0.3, 0.12, 2.2), light, [0, 2, 2.8]);
  add(gun, buildTube(1.15, 1.15, 1.6, 20), dark, [side * 1.7, -0.5, 2.1], [0, 0, Math.PI / 2]);                                       // the drum
  add(gun, buildTube(0.85, 0.85, 1.8, 20), steel, [side * 1.7, -0.5, 2.1], [0, 0, Math.PI / 2]);
  const barrels = addGroup(gun, [0, 0, 5]);
  add(barrels, buildTube(0.5, 0.5, 4.2, 12), dark, [0, 0, 2], [Math.PI / 2, 0, 0]);
  for (let barrel = 0; barrel < 6; barrel += 1) {
    const turn = (barrel / 6) * Math.PI * 2;
    add(barrels, buildTube(0.2, 0.2, 5.4, 10), steel, [Math.cos(turn) * 0.72, Math.sin(turn) * 0.72, 2.6], [Math.PI / 2, 0, 0]);
  }
  for (const at of [1.6, 4.3]) add(barrels, buildTube(1, 1, 0.35, 20), dark, [0, 0, at], [Math.PI / 2, 0, 0]);
  const flash = addGroup(gun, [0, 0, 10.6]);
  for (let flame = 0; flame < 5; flame += 1) {
    const turn = (flame / 5) * Math.PI * 2;
    const blade = add(flash, new THREE.ConeGeometry(0.5, 2.8, 8, 1, true).translate(0, 1.2, 0).rotateX(0.9), buildLight(0xffa040, 0.8));
    blade.rotation.set(0, 0, turn);
  }
  add(flash, new THREE.ConeGeometry(0.75, 6, 12, 1, true).translate(0, 3, 0).rotateX(Math.PI / 2), buildLight(0xfff0c0));

  return {gun, barrels, flash};
}

// `pose` sets the legs and the turn of the body; the guns are turned by the scene with `lookAt`
export function buildRobot({hullColour, trimColour, darkColour, lightColour}) {
  const paint = {hull: buildMetal(hullColour, {metalness: 0.45, roughness: 0.4, plate: 2.1, wear: 0.7}), trim: buildMetal(trimColour, {metalness: 0.35, roughness: 0.38, plate: 2.6, wear: 0.6}),
                 dark: buildMetal(darkColour, {metalness: 0.75, roughness: 0.5, plate: 1.7, wear: 0.4}), steel: buildMetal(0x9aa0a9, {metalness: 0.95, roughness: 0.28, plate: 2, wear: 0.3}),
                 light: new THREE.MeshBasicMaterial({color: lightColour})};
  const {hull, trim, dark, light} = paint;
  const robot = new THREE.Group();
  const body = addGroup(robot, [0, HIP_HIGH, 0]);
  add(body, buildArmour([[-3, 1.2], [3, 1.2], [2.4, -1], [1, -1.5], [-1, -1.5], [-2.4, -1]], 2.8), dark);
  add(body, buildArmour([[-1.1, 1.3], [1.1, 1.3], [1.3, 0], [0.5, -2.8], [-0.5, -2.8], [-1.3, 0]], 0.9), hull, [0, 0, -1.9], [-0.12, 0, 0]);
  add(body, buildArmour([[-0.5, 0.7], [0.5, 0.7], [0.25, -1.3], [-0.25, -1.3]], 0.3), trim, [0, 0, -2.5], [-0.12, 0, 0]);
  add(body, buildArmour([[-1.4, 1.2], [1.4, 1.2], [1, -2], [-1, -2]], 0.7), hull, [0, 0, 1.9], [0.14, 0, 0]);
  for (const side of [-1, 1]) {
    add(body, buildArmour([[-1, 1.1], [1, 1.1], [1.2, -0.7], [0.6, -2], [-0.8, -1.5]], 0.6, {side}), hull, [side * 2.6, 0.2, -2], [-0.2, side * -0.25, side * 0.12]);
    add(body, buildProfile([[1.4, 1.3], [1.7, -0.6], [0.8, -2.2], [-0.8, -2.2], [-1.7, -0.6], [-1.4, 1.3]], 0.5), trim, [side * 5.3, 0.5, 0], [0, 0, side * 0.16]);
  }
  const legList = [-1, 1].map((side) => buildLeg(body, side, paint));
  const torso = buildTorso(body, paint);
  const head = buildHead(torso, paint);
  const armList = [-1, 1].map((side) => buildArm(torso, side, paint));

  return {robot, body, torso, head, armList, light, pose({steps, up = 0, crouch = 0, lean = 0}) {
    const share = steps - Math.floor(steps);
    const high = HIP_HIGH - 0.75 * Math.cos(share * Math.PI * 2) - 0.5 - crouch;
    body.position.y = high + up;
    readGait(steps).forEach(({ahead, up: lift, tilt}, place) => {
      const {thigh, shin, foot} = legList[place];
      const down = high - ANKLE_HIGH - lift;
      const far = clamp(Math.hypot(down, ahead), 2, (THIGH + SHIN) * 0.998);
      const turn = Math.atan2(ahead, down);
      const knee = Math.acos(clamp(far / (2 * THIGH)));    // thigh and shin are of one length, so both angles are the same
      thigh.rotation.x = turn + knee;
      shin.rotation.x = -2 * knee;
      foot.rotation.x = knee - turn - tilt;
    });
    const sway = Math.sin(steps * Math.PI);
    torso.rotation.set(-0.05 - lean, sway * 0.09, sway * 0.035);
    head.rotation.y = -sway * 0.09;
  }};
}
