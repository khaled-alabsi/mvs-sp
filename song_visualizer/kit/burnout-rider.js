// The rider of `burnout`: a racing helmet (kit/burnout-helmet.js), one closed leather suit (kit/burnout-suit.js), gloves and boots. Hands stay
// on the grips and feet on the pegs; the hips and the chest move first, into a curve, forward under braking and back for a lifted front wheel.
import * as THREE from "three";
import {buildCollar} from "./burnout-collar.js";
import {buildHelmet} from "./burnout-helmet.js";
import {GRIP, PEG, SEAT} from "./burnout-machine.js";
import {buildLoft, buildTube, findJoint, shadowAll, vec} from "./burnout-shapes.js";
import {buildSuit} from "./burnout-suit.js";

const SUITS = [
  {hide: 0x191416, mark: 0x8e1010, helmet: 0x7a0a0a, visor: 0xffa648},
  {hide: 0x11151c, mark: 0x1a4a9a, helmet: 0x0a1f4a, visor: 0x6fd8ff},
  {hide: 0x1c1915, mark: 0xb9ae9a, helmet: 0xd8d0c0, visor: 0xff5a3a},
];

export function buildRider(number, random) {
  const suit = SUITS[number % SUITS.length];
  const hide = new THREE.MeshPhysicalMaterial({color: suit.hide, roughness: 0.46, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.32});
  const mark = new THREE.MeshPhysicalMaterial({color: suit.mark, roughness: 0.46, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.32});
  const plate = new THREE.MeshPhysicalMaterial({color: 0x23242a, roughness: 0.42, metalness: 0.5, clearcoat: 0.6});
  const steel = new THREE.MeshStandardMaterial({color: 0x8a8f98, roughness: 0.35, metalness: 1});
  const black = new THREE.MeshStandardMaterial({color: 0x050506, roughness: 0.85});

  const group = new THREE.Group();

  // 1. The suit with its collar, and the helmet. `sun`: a light from the sun's side on the suit, off until an ending sets it
  const sun = new THREE.Vector4(0, 1, 0, 0);
  const leather = buildSuit(suit, sun);
  const collar = buildCollar(suit.hide, sun);
  const {head, visor} = buildHelmet(random, suit);
  shadowAll(head);
  group.add(leather, collar, head);

  // 2. Boots and gloves
  const buildUpright = (sectionList, material, round = 28) => {
    const geometry = buildLoft(sectionList.map(([y, back, wide, deep, one = 2, two = 2]) => [y, -back, wide, deep, one, two]), {round});
    geometry.rotateX(-Math.PI / 2);
    return new THREE.Mesh(geometry, material);
  };
  const sides = [-1, 1].map((side) => {
    const boot = new THREE.Group();
    boot.add(new THREE.Mesh(buildLoft([[-0.085, 0.012, 0.032, 0.035, 2, 2], [-0.05, 0.015, 0.058, 0.062, 2.2, 3], [0.03, 0.002, 0.058, 0.052, 2.2, 3.5], [0.11, -0.018, 0.052, 0.036, 2.4, 4], [0.165, -0.022, 0.028, 0.022, 2, 3]], {round: 28}), plate));
    boot.add(buildUpright([[0.02, 0.0, 0.05, 0.055], [0.09, 0.0, 0.056, 0.061], [0.16, 0.0, 0.052, 0.056], [0.175, 0.0, 0.058, 0.063], [0.19, 0.0, 0.048, 0.052]], plate));
    // The sole with its heel, and buckles
    boot.add(new THREE.Mesh(buildLoft([[-0.092, -0.038, 0.04, 0.017, 4, 4], [-0.035, -0.045, 0.058, 0.017, 4, 4], [0.02, -0.048, 0.056, 0.011, 4, 4], [0.11, -0.05, 0.058, 0.014, 4, 4], [0.17, -0.038, 0.028, 0.012, 3, 3]], {round: 24}), black));
    for (const y of [0.05, 0.1, 0.15]) boot.add(buildTube([[side * 0.056, y, -0.035], [side * 0.066, y, 0.005], [side * 0.052, y - 0.012, 0.045]], 0.007, steel, {steps: 8, round: 6}));
    boot.add(buildTube([[side * 0.052, 0.15, -0.02], [side * 0.062, 0.08, 0.0], [side * 0.06, 0.03, 0.06], [side * 0.055, 0.0, 0.12]], 0.008, mark, {steps: 14, round: 8}));

    const glove = new THREE.Group();
    glove.add(new THREE.Mesh(buildLoft([[-0.085, 0.012, 0.035, 0.032, 2, 2], [-0.04, 0.02, 0.048, 0.036, 2.4, 2], [0.01, 0.022, 0.053, 0.028, 3, 2], [0.04, 0.01, 0.048, 0.022, 3, 2]], {round: 24}), plate));
    for (let finger = 0; finger < 4; finger += 1) {
      const x = (finger - 1.5) * 0.025;
      glove.add(buildTube([[x, 0.025, 0.015], [x, 0.022, 0.05], [x, -0.012, 0.06], [x, -0.032, 0.03]], 0.012, hide, {steps: 14, round: 8}));
    }
    glove.add(buildTube([[-side * 0.038, 0.008, -0.02], [-side * 0.058, -0.02, 0.01], [-side * 0.04, -0.035, 0.035]], 0.014, hide, {steps: 10, round: 8}));
    glove.add(buildTube([[-0.05, 0.048, 0.008], [0, 0.056, 0.012], [0.05, 0.048, 0.008]], 0.01, mark, {steps: 10, round: 8}));
    shadowAll(boot);
    shadowAll(glove);
    group.add(boot, glove);
    return {side, boot, glove};
  });

  const chest = new THREE.Object3D();                 // only the frame the upper body is measured in
  const turnHips = new THREE.Euler();
  const hipSpot = vec(0, 0, 0);
  const inChest = (x, y, z) => vec(x, y, z).applyMatrix4(chest.matrix);

  // `shift`: the hips to the side (-1 to 1), `tuck`: down behind the screen (0 to 1), `kneeOut`: the knee of the inner side towards the road,
  // `back`: weight to the rear, `look`: the head turns into the curve, `stand`: up off the seat
  const show = ({shift = 0, tuck = 0.5, kneeOut = 0, back = 0, look = 0, stand = 0, shake = 0} = {}) => {
    hipSpot.set(shift * 0.13, SEAT.y + 0.035 + stand * 0.13 + shake * 0.015, SEAT.z - back * 0.08 + stand * 0.05);
    turnHips.set(0.35, shift * 0.3, -shift * 0.12);
    const lean = 0.66 + tuck * 0.4 - back * 0.3 - stand * 0.3;
    chest.position.copy(hipSpot);
    chest.position.y += 0.03;
    chest.position.z += 0.04;
    chest.rotation.set(lean, shift * 0.16, -shift * 0.24, "YXZ");
    chest.updateMatrix();
    head.position.copy(inChest(0, 0.6, 0.035));
    head.position.y += 0.035 - tuck * 0.02;
    head.position.z += 0.03;
    head.rotation.set(0.12 - tuck * 0.06 + shake * 0.04, look * 0.5, -shift * 0.12);

    // The body: hips, waist, a chest wide at the shoulders, the hard back under the leather, the neck
    const onHips = (x, y, z) => vec(x, y, z).applyEuler(turnHips).add(hipSpot);
    const boneList = [
      {a: onHips(-0.052, -0.005, -0.012), b: onHips(0.052, -0.005, -0.012), ra: 0.092, soft: 0.06},
      {a: onHips(0, 0.02, 0.012), b: inChest(0, 0.2, 0.004), ra: 0.093, rb: 0.092, soft: 0.07},
      {a: inChest(0, 0.2, -0.05), b: inChest(0, 0.43, -0.062), ra: 0.052, rb: 0.062, soft: 0.05},
      {a: inChest(-0.155, 0.43, -0.004), b: inChest(0.155, 0.43, -0.004), ra: 0.073, soft: 0.055},
      {a: inChest(0, 0.46, 0.008), b: inChest(0, 0.56, 0.032), ra: 0.055, rb: 0.05, soft: 0.035},
    ];
    for (const side of [-1, 1]) boneList.push({a: inChest(side * 0.036, 0.19, 0.008), b: inChest(side * 0.1, 0.37, 0.004), ra: 0.077, rb: 0.092, soft: 0.06});

    for (const {side, boot, glove} of sides) {
      // The arm: from the shoulder to the grip, with a hard cap under the leather at shoulder and elbow
      const shoulder = inChest(side * 0.185, 0.425, 0.0);
      const hand = vec(side * GRIP.x, GRIP.y, GRIP.z);
      const wrist = hand.clone().add(vec(0, 0.035, -0.07));
      const elbow = findJoint(shoulder, wrist, 0.31, 0.3, vec(side * 0.9, -0.55, -0.15), vec(0, 0, 0));
      const pointed = vec(side * 0.9, -0.5, -0.2).normalize().multiplyScalar(0.018);
      boneList.push({a: shoulder, b: elbow, ra: 0.068, rb: 0.048, soft: 0.045, fold: 1},
                    {a: elbow, b: wrist, ra: 0.05, rb: 0.033, soft: 0.02, fold: 0},
                    {a: elbow.clone().add(pointed).lerp(shoulder, 0.1), b: elbow.clone().add(pointed).lerp(wrist, 0.14), ra: 0.038, rb: 0.033, soft: 0.02});
      glove.position.copy(hand);
      glove.scale.setScalar(1.14);
      glove.rotation.set(0.3, -side * 0.18, 0);

      // The leg: from the hip to the peg; in a hard curve the inner knee opens and reaches for the road
      const out = Math.max(0, side * kneeOut);
      const hip = vec(side * 0.085, -0.01, 0.012).applyEuler(turnHips).add(hipSpot);
      const foot = vec(side * (PEG.x + 0.015), PEG.y + 0.04, PEG.z + 0.02);
      const ankle = foot.clone().add(vec(side * 0.005, 0.07, -0.055));
      const knee = findJoint(hip, ankle, 0.45, 0.43, vec(side * (0.3 + out * 2.4), 0.75 - out * 1.35, 0.7), vec(0, 0, 0));
      const forward = knee.clone().sub(hip.clone().lerp(ankle, 0.5)).normalize().multiplyScalar(0.022);
      boneList.push({a: hip, b: knee, ra: 0.092, rb: 0.062, soft: 0.055, fold: 1},
                    {a: knee, b: ankle, ra: 0.06, rb: 0.045, soft: 0.022, fold: 0},
                    {a: knee.clone().add(forward).lerp(hip, 0.1), b: knee.clone().add(forward).lerp(ankle, 0.14), ra: 0.052, rb: 0.045, soft: 0.022});
      boot.position.copy(foot);
      boot.rotation.set(0.08, side * (0.12 + out * 0.3), 0);
    }
    leather.set(boneList);
    collar.drape(chest, leather);
  };
  show();

  return {group, show, head, visor, sun};
}
