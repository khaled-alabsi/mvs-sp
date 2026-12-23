// The rider of `burnout`: a full helmet with a mirror visor, a leather suit with armour plates, gloves and boots. Hands stay on the grips and
// feet on the pegs; the hips and the chest move first, into a curve, forward under braking and back for a lifted front wheel.
import * as THREE from "three";
import {GRIP, PEG, SEAT} from "./burnout-machine.js";
import {buildGrain, buildLimb, buildLoft, buildTube, findJoint, shadowAll, vec} from "./burnout-shapes.js";

const SUITS = [
  {hide: 0x191416, mark: 0x8e1010, helmet: 0x7a0a0a, visor: 0xffa648},
  {hide: 0x11151c, mark: 0x1a4a9a, helmet: 0x0a1f4a, visor: 0x6fd8ff},
  {hide: 0x1c1915, mark: 0xb9ae9a, helmet: 0xd8d0c0, visor: 0xff5a3a},
];

const FRONT = vec(0, 0, 1);

export function buildRider(number, random) {
  const suit = SUITS[number % SUITS.length];
  const grain = buildGrain(random, {count: 4200, least: 0.8, most: 2.2, repeat: [3, 3]});
  const buildHide = (colour) => new THREE.MeshPhysicalMaterial({color: colour, roughness: 0.46, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.32, bumpMap: grain, bumpScale: 2.2});
  const hide = buildHide(suit.hide);
  const mark = buildHide(suit.mark);
  const shell = new THREE.MeshPhysicalMaterial({color: suit.helmet, roughness: 0.22, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03});
  const visor = new THREE.MeshPhysicalMaterial({color: suit.visor, roughness: 0.035, metalness: 1, iridescence: 0.7, iridescenceIOR: 1.8, envMapIntensity: 1.8});
  const plate = new THREE.MeshPhysicalMaterial({color: 0x23242a, roughness: 0.3, metalness: 0.6, clearcoat: 0.6});
  const steel = new THREE.MeshStandardMaterial({color: 0xb9bec6, roughness: 0.2, metalness: 1});

  const group = new THREE.Group();

  // 1. Hips
  const hips = new THREE.Group();
  hips.add(new THREE.Mesh(buildLoft([[-0.13, 0, 0.07, 0.06, 2, 2], [-0.06, 0, 0.155, 0.11, 2.4, 2], [0.05, 0, 0.15, 0.105, 2.4, 2], [0.13, 0.02, 0.1, 0.08, 2, 2]], {round: 32}), hide));
  group.add(hips);

  // 2. Chest: built standing along +z, then stood up along +y; its front is +z of the rider
  const chest = new THREE.Group();
  const torso = buildLoft([[-0.04, 0, 0.125, 0.09, 2.2, 2.2], [0.08, 0.005, 0.118, 0.09, 2.4, 2.2], [0.2, 0.005, 0.152, 0.107, 2.6, 2.2], [0.32, 0, 0.19, 0.122, 2.8, 2.2],
                           [0.42, -0.005, 0.21, 0.11, 3, 2], [0.49, -0.005, 0.16, 0.08, 2.4, 2], [0.53, 0, 0.065, 0.055, 2, 2]],
  {round: 48, fine: 6, dent: (v, turn) => 0.018 * Math.sin(v * 46 + turn * 2) * Math.exp(-(((v - 0.22) / 0.12) ** 2))});
  torso.rotateX(-Math.PI / 2);                       // z becomes up, and the section's y the back side (-z)
  chest.add(new THREE.Mesh(torso, hide));
  // The hump of the back and the plates of back and chest
  const buildUpright = (sectionList, material, round = 28) => {
    const geometry = buildLoft(sectionList.map(([y, back, wide, deep, one = 2, two = 2]) => [y, -back, wide, deep, one, two]), {round});
    geometry.rotateX(-Math.PI / 2);
    return new THREE.Mesh(geometry, material);
  };
  chest.add(buildUpright([[0.12, -0.1, 0.01, 0.01], [0.24, -0.118, 0.05, 0.03], [0.37, -0.132, 0.082, 0.055], [0.46, -0.105, 0.072, 0.045], [0.51, -0.06, 0.02, 0.012]], mark));
  chest.add(buildUpright([[0.24, 0.092, 0.02, 0.01], [0.32, 0.108, 0.11, 0.024, 3, 3], [0.41, 0.098, 0.13, 0.022, 3, 3], [0.46, 0.075, 0.07, 0.012]], mark));
  for (const side of [-1, 1]) {
    chest.add(buildTube([[side * 0.03, 0.08, 0.098], [side * 0.075, 0.24, 0.12], [side * 0.14, 0.4, 0.1]], 0.008, steel, {steps: 20, round: 8}));
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.074, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), mark);
    cup.scale.set(0.92, 0.6, 1.08);
    cup.position.set(side * 0.19, 0.443, -0.005);
    cup.rotation.z = -side * 0.55;
    chest.add(cup);
  }
  chest.add(buildUpright([[0.49, 0, 0.066, 0.062], [0.56, 0.004, 0.056, 0.056]], hide));
  group.add(chest);

  // 3. The helmet: its own shape with a jaw, a chin bar, a wrapped visor, vents and a fin
  const head = new THREE.Group();
  const helmet = buildLoft([[-0.142, 0.012, 0.035, 0.045, 2, 2], [-0.112, 0.012, 0.096, 0.108, 2.2, 2], [-0.05, 0.012, 0.127, 0.138, 2.2, 2.2], [0.03, 0.006, 0.129, 0.138, 2.2, 2.5],
                            [0.095, -0.012, 0.11, 0.118, 2.2, 2.8], [0.142, -0.032, 0.08, 0.082, 2.3, 3], [0.168, -0.05, 0.035, 0.03, 2, 2]], {round: 56, fine: 6});
  head.add(new THREE.Mesh(helmet, shell));
  // The visor lies on the front of the shell, a band from temple to temple
  const band = new THREE.SphereGeometry(1, 56, 20, Math.PI * 0.02, Math.PI * 0.96, Math.PI * 0.36, Math.PI * 0.235);
  const bandSpots = band.attributes.position;
  for (let index = 0; index < bandSpots.count; index += 1) {
    const [x, y, z] = [bandSpots.getX(index), bandSpots.getY(index), bandSpots.getZ(index)];
    const out = Math.max(0, z);
    bandSpots.setXYZ(index, x * 0.1345, y * 0.146 + 0.012 - out * 0.008, z * (0.15 + 0.017 * out) - 0.002);
  }
  band.computeVertexNormals();
  head.add(new THREE.Mesh(band, visor));
  for (const side of [-1, 1]) {
    head.add(buildTube([[side * 0.128, -0.002, 0.012], [side * 0.11, -0.04, 0.1], [side * 0.06, -0.064, 0.148], [0, -0.072, 0.163]], 0.011, plate, {steps: 24, round: 8}));
    head.add(buildTube([[side * 0.126, 0.052, 0.035], [side * 0.098, 0.082, 0.092], [side * 0.045, 0.096, 0.128], [0, 0.1, 0.135]], 0.007, plate, {steps: 24, round: 8}));
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.016, 24).rotateZ(Math.PI / 2), steel);
    hinge.position.set(side * 0.128, 0.012, 0.01);
    head.add(hinge);
    for (let slot = 0; slot < 3; slot += 1) head.add(buildTube([[side * (0.02 + slot * 0.02), -0.078 - slot * 0.004, 0.158 - slot * 0.008], [side * (0.035 + slot * 0.022), -0.11, 0.135 - slot * 0.014]], 0.0045, plate, {steps: 6, round: 6}));
  }
  head.add(buildTube([[0, 0.11, 0.105], [0, 0.152, 0.02], [0, 0.156, -0.06], [0, 0.128, -0.13], [0, 0.105, -0.175]], 0.016, mark, {steps: 30, round: 10, taper: (u) => 0.3 + Math.sin(u * Math.PI) * 0.8}));
  head.add(buildTube([[-0.11, -0.085, -0.04], [-0.07, -0.11, -0.1], [0, -0.12, -0.12], [0.07, -0.11, -0.1], [0.11, -0.085, -0.04]], 0.013, plate, {steps: 24, round: 8}));
  group.add(head);

  // 4. Legs and arms, gloves and boots
  const limb = (radiusList, material, more) => {
    const mesh = buildLimb(radiusList, material, more);
    group.add(mesh);
    return mesh;
  };
  const sides = [-1, 1].map((side) => {
    const leg = limb([0.08, 0.098, 0.092, 0.076, 0.066, 0.07, 0.068, 0.052, 0.045], hide, {steps: 34});
    const arm = limb([0.06, 0.068, 0.058, 0.047, 0.048, 0.05, 0.042, 0.033], hide, {steps: 30});

    const knee = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mark);
    cap.scale.set(0.058, 0.082, 0.028);
    const slider = new THREE.Mesh(buildLoft([[-0.045, 0, 0.012, 0.025, 3, 3], [0, 0, 0.022, 0.04, 3, 3], [0.045, 0, 0.012, 0.025, 3, 3]], {round: 16}), steel);
    slider.position.set(side * 0.05, -0.01, 0.01);
    knee.add(cap, slider);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), plate);
    elbow.scale.set(0.035, 0.035, 0.048);

    const boot = new THREE.Group();
    boot.add(new THREE.Mesh(buildLoft([[-0.085, 0.012, 0.032, 0.035, 2, 2], [-0.05, 0.015, 0.058, 0.062, 2.2, 3], [0.03, 0.002, 0.058, 0.052, 2.2, 3.5], [0.11, -0.018, 0.052, 0.036, 2.4, 4], [0.165, -0.022, 0.028, 0.022, 2, 3]], {round: 28}), plate));
    boot.add(buildUpright([[0.02, 0.0, 0.052, 0.058], [0.09, 0.0, 0.058, 0.064], [0.16, 0.0, 0.056, 0.06]], plate));
    boot.add(buildTube([[side * 0.052, 0.15, -0.02], [side * 0.062, 0.08, 0.0], [side * 0.06, 0.03, 0.06], [side * 0.055, 0.0, 0.12]], 0.008, mark, {steps: 14, round: 8}));

    const glove = new THREE.Group();
    glove.add(new THREE.Mesh(buildLoft([[-0.085, 0.012, 0.035, 0.032, 2, 2], [-0.04, 0.02, 0.048, 0.036, 2.4, 2], [0.01, 0.022, 0.053, 0.028, 3, 2], [0.04, 0.01, 0.048, 0.022, 3, 2]], {round: 24}), plate));
    for (let finger = 0; finger < 4; finger += 1) {
      const x = (finger - 1.5) * 0.025;
      glove.add(buildTube([[x, 0.025, 0.015], [x, 0.022, 0.05], [x, -0.012, 0.06], [x, -0.032, 0.03]], 0.012, hide, {steps: 14, round: 8}));
    }
    glove.add(buildTube([[-side * 0.038, 0.008, -0.02], [-side * 0.058, -0.02, 0.01], [-side * 0.04, -0.035, 0.035]], 0.014, hide, {steps: 10, round: 8}));
    glove.add(buildTube([[-0.05, 0.048, 0.008], [0, 0.056, 0.012], [0.05, 0.048, 0.008]], 0.01, mark, {steps: 10, round: 8}));

    group.add(knee, elbow, boot, glove);
    return {side, leg, arm, knee, elbow, boot, glove};
  });
  shadowAll(group);

  const [hipSpot, neck, shoulder, hipJoint, foot, hand, joint, bend, wrist, ankle] = Array.from({length: 10}, () => vec(0, 0, 0));

  // `shift`: the hips to the side (-1 to 1), `tuck`: down behind the screen (0 to 1), `kneeOut`: the knee of the inner side towards the road,
  // `back`: weight to the rear, `look`: the head turns into the curve, `stand`: up off the seat, `rest`: the machine stands and the rider beside it sits
  const show = ({shift = 0, tuck = 0.5, kneeOut = 0, back = 0, look = 0, stand = 0, shake = 0} = {}) => {
    hipSpot.set(shift * 0.13, SEAT.y + 0.035 + stand * 0.13 + shake * 0.015, SEAT.z - back * 0.08 + stand * 0.05);
    hips.position.copy(hipSpot);
    hips.rotation.set(0.35, shift * 0.3, -shift * 0.12);
    const lean = 0.66 + tuck * 0.4 - back * 0.3 - stand * 0.3;
    chest.position.copy(hipSpot);
    chest.position.y += 0.03;
    chest.position.z += 0.04;
    chest.rotation.set(lean, shift * 0.16, -shift * 0.24, "YXZ");
    chest.updateMatrix();
    neck.set(0, 0.6, 0.035).applyMatrix4(chest.matrix);
    head.position.copy(neck);
    head.position.y += 0.035 - tuck * 0.02;
    head.position.z += 0.03;
    head.rotation.set(0.12 - tuck * 0.06 + shake * 0.04, look * 0.5, -shift * 0.12);

    for (const {side, leg, arm, knee, elbow, boot, glove} of sides) {
      // The arm: from the shoulder to the grip
      shoulder.set(side * 0.19, 0.425, 0.0).applyMatrix4(chest.matrix);
      hand.set(side * GRIP.x, GRIP.y, GRIP.z);
      wrist.copy(hand).add(bend.set(0, 0.035, -0.07));
      findJoint(shoulder, wrist, 0.31, 0.3, bend.set(side * 0.9, -0.55, -0.15), joint);
      arm.set(shoulder, joint, wrist);
      elbow.position.copy(joint).addScaledVector(bend.set(side * 0.9, -0.5, -0.2).normalize(), 0.025);
      glove.position.copy(hand);
      glove.rotation.set(0.3, -side * 0.18, 0);

      // The leg: from the hip to the peg; in a hard curve the inner knee opens and reaches for the road
      const out = Math.max(0, side * kneeOut);
      hipJoint.set(side * 0.095, -0.01, 0.02).applyEuler(hips.rotation).add(hipSpot);
      foot.set(side * (PEG.x + 0.015), PEG.y + 0.04, PEG.z + 0.02);
      ankle.copy(foot).add(bend.set(side * 0.005, 0.06, -0.055));
      findJoint(hipJoint, ankle, 0.45, 0.43, bend.set(side * (0.3 + out * 2.4), 0.75 - out * 1.35, 0.7), joint);
      leg.set(hipJoint, joint, ankle);
      knee.position.copy(joint).addScaledVector(bend.normalize(), 0.052);
      knee.quaternion.setFromUnitVectors(FRONT, bend);
      boot.position.copy(foot);
      boot.rotation.set(0.08, side * (0.12 + out * 0.3), 0);
    }
  };
  show();

  return {group, show, head};
}
