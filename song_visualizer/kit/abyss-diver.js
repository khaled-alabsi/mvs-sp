// A diver in a heavy old brass suit: jointed canvas limbs, a round helmet with barred dark glass, a brass corselet with a name plate, a chest lamp,
// lead boots and a cut air hose. He faces +z; his middle (the hips) is at the group's zero; he is about 4.4 units tall.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {buildGlow, fbm, loft, paintCracks, paintGrime, paintTexture, softDot} from "./abyss-common.js";
import {clamp, mix} from "./song.js";

export const HEAD_HIGH = 2.02;      // of the helmet's middle above the hips

function buildMaterials(random) {
  const cracks = paintTexture(512, 512, (pen, w, h) => paintCracks(pen, w, h, 16, random, {length: 14, thick: 4}), {isColour: false});
  const weave = paintTexture(512, 512, (pen, w, h) => {
    paintGrime(pen, w, h, "#b3a27d", [["#5b4a2e", 260, 12, 0.3], ["#3c4636", 120, 22, 0.22], ["#e0d3ae", 160, 8, 0.25]], random);
    for (let line = 0; line < w; line += 5) {
      pen.fillStyle = "rgba(40,30,15,0.18)";
      pen.fillRect(line, 0, 2, h);
      pen.fillRect(0, line, w, 2);
    }
    pen.strokeStyle = "rgba(45,30,15,0.8)";          // sewn seams
    pen.setLineDash([9, 6]);
    pen.lineWidth = 3;
    for (const x of [30, 286]) { pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x, h); pen.stroke(); }
  });
  const tarnish = paintTexture(512, 512, (pen, w, h) => {
    paintGrime(pen, w, h, "#d0a35a", [["#6b4a20", 220, 14, 0.4], ["#3f8a74", 90, 16, 0.4], ["#f4d28c", 140, 9, 0.35], ["#2a2014", 300, 3, 0.55]], random);
    pen.strokeStyle = "rgba(255,230,170,0.45)";      // scratches
    pen.lineWidth = 1;
    for (let number = 0; number < 160; number += 1) {
      const [x, y] = [random() * w, random() * h];
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + (random() - 0.5) * 50, y + (random() - 0.5) * 18);
      pen.stroke();
    }
  });
  const rough = paintTexture(256, 256, (pen, w, h) => paintGrime(pen, w, h, "#6a6a6a", [["#e8e8e8", 160, 9, 0.5], ["#202020", 120, 7, 0.5]], random), {isColour: false});
  const fire = new THREE.Color(1, 0.33, 0.05);
  const make = (options) => new THREE.MeshStandardMaterial({emissive: fire.clone(), emissiveMap: cracks, emissiveIntensity: 0, ...options});

  return {
    canvas: make({map: weave, bumpMap: weave, bumpScale: 1.4, roughness: 0.88, metalness: 0, color: 0xb9b09a}),
    brass: make({map: tarnish, roughnessMap: rough, roughness: 0.75, metalness: 0.88, color: 0xe2bc7c, bumpMap: rough, bumpScale: 0.6, envMapIntensity: 1.5}),
    trim: new THREE.MeshStandardMaterial({color: 0xc98f48, roughness: 0.28, metalness: 0.95, envMapIntensity: 1.8}),
    leather: new THREE.MeshStandardMaterial({color: 0x3a2618, roughness: 0.62, metalness: 0.08, bumpMap: rough, bumpScale: 1}),
    rubber: new THREE.MeshStandardMaterial({color: 0x1d1a17, roughness: 0.55, metalness: 0.05}),
    lead: new THREE.MeshStandardMaterial({color: 0x555a60, roughness: 0.5, metalness: 0.75, roughnessMap: rough}),
    glass: new THREE.MeshPhysicalMaterial({color: 0x040a0d, roughness: 0.04, metalness: 0.35, clearcoat: 1, envMapIntensity: 3.2, emissive: 0xff6a18, emissiveIntensity: 0, side: THREE.DoubleSide}),
    cracks,
  };
}

// A piece of a limb from its joint downwards: thick in folds near both ends, lumpy like heavy canvas
function limbShape(long, top, middle, bottom, seed) {
  return loft((v, angle) => {
    const radius = v < 0.5 ? mix(top, middle, Math.sin(v * Math.PI)) : mix(bottom, middle, Math.sin(v * Math.PI));
    const folds = Math.sin(v * 46 + Math.sin(angle * 2 + seed) * 2.2) * (Math.exp(-((v - 0.08) ** 2) * 90) + Math.exp(-((v - 0.9) ** 2) * 80)) * 0.03;
    const lumps = (fbm(Math.cos(angle) * 2.4 + seed, v * long * 5, Math.sin(angle) * 2.4) - 0.5) * 0.07;
    const wide = radius + folds + lumps;
    return [Math.cos(angle) * wide, -v * long, -Math.sin(angle) * wide];
  }, 34, 24);
}

function add(parent, geometry, material, spot, turn, scale) {
  const mesh = new THREE.Mesh(geometry, material);
  if (spot) mesh.position.set(...spot);
  if (turn) mesh.rotation.set(...turn);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const joint = (parent, x, y, z) => {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
};

const ball = (radius) => new THREE.SphereGeometry(radius, 20, 14);
const ring = (radius, thick, around = 40) => new THREE.TorusGeometry(radius, thick, 12, around);

// Bolts round a flat ellipse or a ring
function addBolts(parent, material, count, placeAt, size = 0.032) {
  const bolt = new THREE.SphereGeometry(size, 8, 6);
  for (let number = 0; number < count; number += 1) add(parent, bolt, material, placeAt(number / count * Math.PI * 2));
}

// A round window: ring, bolts, curved dark glass and two upright bars side by side
function buildPort(parent, parts, radius, bars) {
  add(parent, ring(radius, radius * 0.16), parts.trim);
  add(parent, ring(radius * 1.22, radius * 0.08), parts.brass);
  add(parent, new THREE.SphereGeometry(radius * 1.55, 30, 16, 0, Math.PI * 2, 0, Math.asin(1 / 1.55)).rotateX(Math.PI / 2).translate(0, 0, -radius * 1.19), parts.glass);
  addBolts(parent, parts.trim, 10, (a) => [Math.cos(a) * radius * 1.22, Math.sin(a) * radius * 1.22, radius * 0.07], radius * 0.09);
  for (const x of bars) {
    const high = Math.sqrt(1 - x * x) * radius;
    add(parent, new THREE.CylinderGeometry(radius * 0.055, radius * 0.055, high * 2, 8), parts.trim, [x * radius, 0, radius * 0.36]);
  }
}

function buildHelmet(parent, parts) {
  const head = joint(parent, 0, 0, 0);
  add(head, new THREE.SphereGeometry(0.52, 48, 32), parts.brass, [0, 0.45, 0], null, [1, 1.03, 1]);
  add(head, ring(0.415, 0.07), parts.trim, [0, 0.11, 0], [Math.PI / 2, 0, 0]);
  addBolts(head, parts.trim, 14, (a) => [Math.cos(a) * 0.475, 0.15, Math.sin(a) * 0.475]);
  add(head, ring(0.5, 0.025, 60), parts.trim, [0, 0.45, -0.05], [0, 0, 0]);                  // a seam over the top, front to back
  // The front window can swing open on a hinge at its side
  add(head, new THREE.CylinderGeometry(0.29, 0.33, 0.17, 32, 1, true), parts.brass, [0, 0.45, 0.49], [Math.PI / 2, 0, 0]);
  add(head, new THREE.CircleGeometry(0.27, 32), parts.rubber, [0, 0.45, 0.53]);
  const hinge = joint(head, -0.33, 0.45, 0.59);
  const front = joint(hinge, 0.33, 0, 0.01);
  buildPort(front, parts, 0.27, [-0.34, 0.34]);
  add(hinge, new THREE.CylinderGeometry(0.04, 0.04, 0.24, 12), parts.trim);                       // the hinge's pin and its two straps
  for (const y of [-0.09, 0.09]) add(hinge, new RoundedBoxGeometry(0.12, 0.05, 0.035, 2, 0.012), parts.trim, [0.05, y, 0.005]);
  for (const half of [-1, 1]) {
    const side = joint(head, half * 0.495, 0.47, 0.06);
    side.rotation.y = half * Math.PI / 2;
    buildPort(side, parts, 0.165, [-0.34, 0.34]);
  }
  const top = joint(head, 0, 0.91, 0.27);
  top.rotation.x = -1.0;
  buildPort(top, parts, 0.11, []);
  add(head, new THREE.CylinderGeometry(0.1, 0.13, 0.2, 16), parts.trim, [0, 0.62, -0.53], [-1.9, 0, 0]);        // where the hose was
  add(head, new THREE.CylinderGeometry(0.05, 0.05, 0.16, 10), parts.trim, [0.36, 0.2, -0.36], [-0.7, 0, -0.6]);   // a valve
  add(head, ring(0.07, 0.018, 16), parts.trim, [0.42, 0.26, -0.42], [-0.7, 0.8, 0]);

  return {head, hinge};
}

function buildCorselet(torso, parts, random) {
  const shape = loft((v, angle) => {
    const flare = Math.sin(v * Math.PI / 2);
    const [x, z] = [mix(0.4, 0.82, flare ** 0.8), mix(0.4, 0.56, flare)];
    const dip = v ** 3 * 0.34 * Math.abs(Math.sin(angle));                  // lower at the chest and the back than at the shoulders
    return [Math.cos(angle) * x, 1.66 - v * 0.42 - dip, -Math.sin(angle) * z];
  }, 16, 48);
  add(torso, shape, parts.brass);
  const rim = [];
  for (let number = 0; number <= 48; number += 1) {
    const angle = number / 48 * Math.PI * 2;
    rim.push(new THREE.Vector3(Math.cos(angle) * 0.825, 1.24 - 0.34 * Math.abs(Math.sin(angle)), -Math.sin(angle) * 0.565));
  }
  add(torso, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 96, 0.042, 8, true), parts.trim);
  addBolts(torso, parts.trim, 24, (a) => [Math.cos(a) * 0.805, 1.29 - 0.34 * Math.abs(Math.sin(a)), -Math.sin(a) * 0.56], 0.04);
  const plate = paintTexture(512, 144, (pen, w, h) => {
    paintGrime(pen, w, h, "#c49a52", [["#6b4a20", 60, 10, 0.35], ["#3f8a74", 20, 12, 0.3]], random);
    pen.strokeStyle = "#3a2508";
    pen.lineWidth = 8;
    pen.strokeRect(10, 10, w - 20, h - 20);
    pen.font = "900 84px Arial";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillStyle = "#ffe9b0";
    pen.fillText("PJ ABSI", w / 2 + 2, h / 2 + 7);
    pen.fillStyle = "#2b1a05";
    pen.fillText("PJ ABSI", w / 2, h / 2 + 4);
  });
  const face = new THREE.MeshStandardMaterial({map: plate, metalness: 0.4, roughness: 0.62, color: 0xb8a888, emissive: 0x6a4a1c, emissiveMap: plate, emissiveIntensity: 0.22});
  const curve = loft((v, angle) => {                                       // a plate bent round the chest
    const u = angle / (Math.PI * 2) - 0.5;
    return [u * 0.62, -v * 0.17, Math.cos(u * 1.5) * 0.14];
  }, 2, 14, {closed: false});
  const uv = curve.attributes.uv;
  for (let index = 0; index < uv.count; index += 1) uv.setY(index, 1 - uv.getY(index));
  add(torso, curve, face, [0, 1.2, 0.45], [-0.42, 0, 0]).material.side = THREE.DoubleSide;
}

function buildGlove(hand, parts, half) {
  add(hand, ring(0.125, 0.035, 24), parts.trim, [0, 0, 0], [Math.PI / 2, 0, 0]);
  add(hand, new THREE.CylinderGeometry(0.125, 0.14, 0.1, 20), parts.brass, [0, 0.03, 0]);
  add(hand, new RoundedBoxGeometry(0.13, 0.22, 0.22, 4, 0.06), parts.rubber, [0, -0.14, 0]);
  const fingerList = [];
  for (let number = 0; number < 4; number += 1) {
    const base = joint(hand, 0, -0.23, -0.084 + number * 0.056);
    add(base, new THREE.CapsuleGeometry(0.029, 0.08, 4, 8), parts.rubber, [0, -0.055, 0]);
    const tip = joint(base, 0, -0.11, 0);
    add(tip, new THREE.CapsuleGeometry(0.026, 0.06, 4, 8), parts.rubber, [0, -0.04, 0]);
    fingerList.push([base, tip]);
  }
  const thumb = joint(hand, -half * 0.04, -0.09, 0.11);
  thumb.rotation.set(-0.7, 0, -half * 0.3);
  add(thumb, new THREE.CapsuleGeometry(0.034, 0.1, 4, 8), parts.rubber, [0, -0.07, 0]);

  return (curl) => {
    for (const [base, tip] of fingerList) {
      base.rotation.z = -half * curl * 0.9;
      tip.rotation.z = -half * curl * 1.2;
    }
  };
}

function buildArm(torso, parts, half) {
  const shoulder = joint(torso, half * 0.66, 1.16, 0);
  add(shoulder, ball(0.24), parts.canvas);
  add(shoulder, limbShape(0.76, 0.235, 0.215, 0.165, half + 3), parts.canvas);
  const elbow = joint(shoulder, 0, -0.76, 0);
  add(elbow, ball(0.168), parts.canvas);
  add(elbow, ring(0.168, 0.026, 24), parts.leather, [0, 0.03, 0], [Math.PI / 2, 0, 0]);
  add(elbow, limbShape(0.68, 0.172, 0.18, 0.12, half + 7), parts.canvas);
  const hand = joint(elbow, 0, -0.7, 0);
  const curl = buildGlove(hand, parts, half);

  return {shoulder, elbow, hand, curl};
}

function buildLeg(root, parts, half) {
  const hip = joint(root, half * 0.29, -0.08, 0);
  add(hip, ball(0.29), parts.canvas);
  add(hip, limbShape(0.98, 0.3, 0.27, 0.2, half + 11), parts.canvas);
  const knee = joint(hip, 0, -0.98, 0);
  add(knee, ball(0.202), parts.canvas);
  add(knee, new THREE.SphereGeometry(0.17, 18, 10, 0, Math.PI * 2, 0, 1.4).rotateX(Math.PI / 2), parts.leather, [0, -0.02, 0.085], null, [1, 1.25, 0.9]);
  add(knee, limbShape(0.9, 0.205, 0.215, 0.165, half + 17), parts.canvas);
  for (const y of [-0.18, -0.62]) add(knee, ring(0.205, 0.022, 28), parts.leather, [0, y, 0], [Math.PI / 2, 0, 0]);
  const foot = joint(knee, 0, -0.92, 0);
  add(foot, ring(0.17, 0.035, 24), parts.trim, [0, 0.02, 0], [Math.PI / 2, 0, 0]);
  add(foot, new THREE.CylinderGeometry(0.18, 0.2, 0.26, 22), parts.leather, [0, -0.1, 0]);
  add(foot, new RoundedBoxGeometry(0.38, 0.22, 0.62, 5, 0.1), parts.leather, [0, -0.27, 0.11]);
  add(foot, new RoundedBoxGeometry(0.4, 0.2, 0.22, 5, 0.09), parts.brass, [0, -0.28, 0.35]);
  add(foot, new RoundedBoxGeometry(0.44, 0.11, 0.7, 3, 0.04), parts.lead, [0, -0.41, 0.11]);
  for (const z of [-0.02, 0.16]) add(foot, ring(0.2, 0.022, 28), parts.trim, [0, -0.27, z], null, [1, 0.62, 1]);

  return {hip, knee, foot};
}

// Every joint's turn in each way of holding the body: [x, y, z], for the side at +x. `L` is the side at +x, `R` the other.
const POSES = {
  sink: {spine: [-0.12, 0, 0], head: [0.1, 0.15, 0], shL: [-0.45, 0, 1.3], elL: [-0.55, 0, 0.2], shR: [-0.2, 0, 1.0], elR: [-0.9, 0, 0.1], hipL: [-0.55, 0, 0.16], knL: [0.9, 0, 0], hipR: [0.05, 0, 0.22], knR: [0.45, 0, 0], ft: [0.35, 0, 0], curl: 0.25},
  claw: {spine: [-0.1, 0.25, 0], head: [-0.45, 0.1, 0], shL: [-2.75, 0, 0.3], elL: [-0.25, 0, 0], shR: [-0.55, 0, 0.6], elR: [-1.5, 0, 0], hipL: [-0.95, 0, 0.08], knL: [1.45, 0, 0], hipR: [0.3, 0, 0.1], knR: [0.35, 0, 0], ft: [0.55, 0, 0], curl: 0.5},
  claw2: {spine: [-0.1, -0.25, 0], head: [-0.45, -0.1, 0], shL: [-0.55, 0, 0.6], elL: [-1.5, 0, 0], shR: [-2.75, 0, 0.3], elR: [-0.25, 0, 0], hipL: [0.3, 0, 0.1], knL: [0.35, 0, 0], hipR: [-0.95, 0, 0.08], knR: [1.45, 0, 0], ft: [0.55, 0, 0], curl: 0.5},
  kneel: {spine: [0.38, 0, 0], head: [0.22, 0, 0], shL: [-0.5, 0, 0.3], elL: [-0.55, 0, 0], shR: [-0.95, 0, 0.12], elR: [-0.5, 0, 0], hipL: [-1.55, 0, 0.14], knL: [1.62, 0, 0], hipR: [-0.05, 0, 0.1], knR: [1.72, 0, 0], ft: [0.05, 0, 0], curl: 0.8},
  punch: {spine: [0.18, 0.5, 0], head: [-0.15, -0.35, 0], shL: [-0.45, 0, 0.75], elL: [-1.9, 0, 0], shR: [-1.75, 0, -0.05], elR: [-0.08, 0, 0], hipL: [-0.85, 0, 0.25], knL: [0.9, 0, 0], hipR: [0.35, 0, 0.3], knR: [0.5, 0, 0], ft: [0.1, 0, 0], curl: 1.25},
  brace: {spine: [-0.18, -0.4, 0], head: [-0.25, 0.3, 0], shL: [-1.35, 0, 0.5], elL: [-0.85, 0, 0], shR: [0.35, 0, 0.7], elR: [-1.9, 0, 0], hipL: [-0.35, 0, 0.35], knL: [0.7, 0, 0], hipR: [0.15, 0, 0.3], knR: [0.85, 0, 0], ft: [0.2, 0, 0], curl: 1.2},
  shoot: {spine: [-0.08, 0, 0], head: [-0.5, 0, 0], shL: [0.3, 0, 0.38], elL: [-0.25, 0, 0], shR: [-2.85, 0, 0.18], elR: [-0.12, 0, 0], hipL: [0.04, 0, 0.07], knL: [0.2, 0, 0], hipR: [-0.3, 0, 0.07], knR: [0.75, 0, 0], ft: [0.75, 0, 0], curl: 0.9},
  burst: {spine: [-0.36, 0, 0], head: [-0.42, 0, 0], shL: [0.25, 0, 1.65], elL: [-0.75, 0, 0], shR: [0.25, 0, 1.65], elR: [-0.75, 0, 0], hipL: [-0.2, 0, 0.3], knL: [0.75, 0, 0], hipR: [0.2, 0, 0.3], knR: [1.0, 0, 0], ft: [0.4, 0, 0], curl: 1.3},
  float: {spine: [0.02, 0, 0], head: [-0.22, 0, 0], shL: [-0.45, 0, 1.15], elL: [-0.45, 0, 0], shR: [-0.45, 0, 1.15], elR: [-0.45, 0, 0], hipL: [-0.3, 0, 0.18], knL: [0.55, 0, 0], hipR: [0.02, 0, 0.2], knR: [0.35, 0, 0], ft: [0.4, 0, 0], curl: 0.15},
};
export const POSE_NAMES = Object.keys(POSES);

export function buildDiver(random) {
  const parts = buildMaterials(random);
  const group = new THREE.Group();
  const root = joint(group, 0, 0, 0);
  const torso = joint(root, 0, 0, 0);
  // Trunk: broad at the chest, drawn in at the waist
  const trunk = [[1.52, 0.4, 0.34], [1.25, 0.68, 0.46], [0.9, 0.62, 0.45], [0.55, 0.49, 0.37], [0.25, 0.44, 0.34], [0.02, 0.49, 0.37], [-0.2, 0.46, 0.33], [-0.34, 0.2, 0.16]];
  add(torso, loft((v, angle) => {
    const at = v * (trunk.length - 1);
    const low = Math.min(trunk.length - 2, Math.floor(at));
    const [y, x, z] = [0, 1, 2].map((column) => mix(trunk[low][column], trunk[low + 1][column], at - low));
    const folds = 1 + Math.sin(y * 34 + Math.sin(angle * 3) * 2) * 0.022 * Math.exp(-((y - 0.3) ** 2) * 9) + (fbm(Math.cos(angle) * 3, y * 4, Math.sin(angle) * 3) - 0.5) * 0.14;
    return [Math.cos(angle) * x * folds, y, -Math.sin(angle) * z * folds];
  }, 44, 40), parts.canvas);
  buildCorselet(torso, parts, random);
  // Belt with lead weights, and braces
  add(torso, ring(0.45, 0.06), parts.leather, [0, 0.2, 0], [Math.PI / 2, 0, 0], [1.02, 0.8, 1]);
  for (let number = 0; number < 10; number += 1) {
    const angle = number / 10 * Math.PI * 2 + 0.31;
    add(torso, new RoundedBoxGeometry(0.2, 0.24, 0.1, 3, 0.03), parts.lead, [Math.sin(angle) * 0.5, 0.16, Math.cos(angle) * 0.4], [0, angle, 0]);
  }
  for (const half of [-1, 1]) {
    const strap = new THREE.CatmullRomCurve3([[0.28, 0.22, 0.4], [0.33, 0.6, 0.45], [0.38, 0.9, 0.52], [0.42, 1.2, 0.5]].map(([x, y, z]) => new THREE.Vector3(half * x, y, z)));
    add(torso, new THREE.TubeGeometry(strap, 20, 0.045, 8), parts.leather);
  }
  add(torso, new THREE.CylinderGeometry(0.11, 0.11, 0.55, 20), parts.lead, [0.24, 0.75, -0.55]);
  add(torso, new THREE.CylinderGeometry(0.11, 0.11, 0.55, 20), parts.lead, [-0.24, 0.75, -0.55]);
  // The lamp on the chest
  add(torso, new THREE.CylinderGeometry(0.15, 0.17, 0.18, 24), parts.trim, [0, 0.72, 0.52], [Math.PI / 2, 0, 0]);
  add(torso, ring(0.15, 0.028, 28), parts.brass, [0, 0.72, 0.62]);
  const lens = add(torso, new THREE.SphereGeometry(0.135, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xffc070}), [0, 0.72, 0.58], null, [1, 1, 0.5]);
  lens.castShadow = false;
  const dot = softDot();
  const lampGlow = buildGlow(dot, 0xffb25a, 1.1, 0.7);
  lampGlow.position.set(0, 0.72, 0.74);
  torso.add(lampGlow);
  const lampLight = new THREE.PointLight(0xffb060, 3, 9, 1.6);
  lampLight.position.set(0, 0.35, 1.6);          // well before the chest, so the plate above the lamp is not burnt out
  torso.add(lampLight);
  const heart = buildGlow(dot, 0xff3b14, 1.3, 0);
  heart.position.set(0.24, 0.95, 0.66);
  torso.add(heart);
  const heartLight = new THREE.PointLight(0xff5214, 0, 8, 1.5);
  heartLight.position.set(0.2, 0.9, 0.95);
  torso.add(heartLight);
  // A beam from the lamp into the water
  const beamMaterial = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {shine: {value: 0.2}},
    vertexShader: "varying vec2 vUv; varying vec3 vN, vSeen; void main() { vUv = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "uniform float shine; varying vec2 vUv; varying vec3 vN, vSeen; void main() { float soft = pow(abs(dot(normalize(vN), normalize(-vSeen))), 2.0); float along = pow(clamp(vUv.y, 0.0, 1.0), 2.2); gl_FragColor = vec4(vec3(1.0, 0.72, 0.4) * soft * along * shine, 1.0); }"});
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 1.5, 6, 28, 1, true).translate(0, -3, 0).rotateX(-Math.PI / 2 + 0.28), beamMaterial);
  beam.position.set(0, 0.72, 0.66);
  torso.add(beam);

  const neck = joint(torso, 0, 1.56, 0);
  const helmet = buildHelmet(neck, parts);
  const arms = {L: buildArm(torso, parts, 1), R: buildArm(torso, parts, -1)};
  const legs = {L: buildLeg(root, parts, 1), R: buildLeg(root, parts, -1)};

  const sum = [0, 0, 0];
  const turnJoint = (object, weightList, key, half, extra) => {
    sum.fill(0);
    for (const [name, weight] of weightList) {
      const value = POSES[name][key];
      sum[0] += value[0] * weight;
      sum[1] += value[1] * weight;
      sum[2] += value[2] * weight;
    }
    object.rotation.set(sum[0] + (extra?.[0] ?? 0), sum[1] + (extra?.[1] ?? 0), sum[2] * half + (extra?.[2] ?? 0));
  };

  return {group, parts, neck, helmet: helmet.head, lens,
    // `weights`: {pose name: share}; `time` moves the small motions; `jolt` 0 to 1 is the beat
    pose(weights, time, jolt = 0) {
      const all = Object.values(weights).reduce((total, value) => total + value, 0) || 1;
      const weightList = Object.entries(weights).filter(([, value]) => value > 0.001).map(([name, value]) => [name, value / all]);
      if (!weightList.length) weightList.push(["sink", 1]);
      const wave = (speed, phase, much) => Math.sin(time * speed + phase) * much;
      turnJoint(torso, weightList, "spine", 1, [wave(0.9, 0, 0.05) - jolt * 0.05, wave(0.6, 1, 0.09), wave(0.7, 2, 0.04)]);
      turnJoint(neck, weightList, "head", 1, [wave(0.8, 3, 0.06) + jolt * 0.09, wave(0.45, 0.5, 0.2), 0]);
      for (const [side, half, late] of [["L", 1, 0], ["R", -1, 2.4]]) {
        const arm = arms[side];
        const leg = legs[side];
        turnJoint(arm.shoulder, weightList, "sh" + side, half, [wave(1.5, late, 0.13), 0, half * (wave(1.2, late + 1, 0.1) + jolt * 0.07)]);
        turnJoint(arm.elbow, weightList, "el" + side, half, [wave(1.7, late + 2, 0.14) - jolt * 0.16, 0, 0]);
        turnJoint(leg.hip, weightList, "hip" + side, half, [wave(1.35, late + 3, 0.16), 0, 0]);
        turnJoint(leg.knee, weightList, "kn" + side, half, [wave(1.35, late + 2, 0.18) + 0.06 + jolt * 0.1, 0, 0]);
        turnJoint(leg.foot, weightList, "ft", half, [wave(1.6, late, 0.1), half * 0.12, 0]);
        arm.hand.rotation.set(wave(1.3, late, 0.15), 0, 0);
        arm.curl(clamp(weightList.reduce((total, [name, weight]) => total + POSES[name].curl * weight, 0) + jolt * 0.25 + wave(1.1, late, 0.1), 0, 1.3));
      }
    },
    // `lamp` 0 to 1, `heartShine` 0 to 1, `fire` 0 to 1 cracks in the suit, `open` 0 to 1 of the front window
    light({lamp, heartShine, fire, open, beamShare = 1}) {
      lampLight.intensity = lamp * 5;
      lens.material.color.setRGB(0.15 + lamp * 2.2, 0.1 + lamp * 1.45, 0.06 + lamp * 0.7);
      lampGlow.material.opacity = lamp * 0.75 * beamShare;
      beamMaterial.uniforms.shine.value = lamp * 0.2 * beamShare;
      beam.visible = beamShare > 0.01;
      heart.material.opacity = clamp(heartShine * 0.8);
      heart.scale.setScalar(0.7 + heartShine * 0.9);
      heartLight.intensity = heartShine * 3 + fire * 4;
      parts.canvas.emissiveIntensity = fire * 2.4;
      parts.brass.emissiveIntensity = fire * 1.8;
      parts.glass.emissiveIntensity = fire * 0.04;
      helmet.hinge.rotation.y = -open * 1.75;
    },
  };
}

// The cut air hose: rings of rubber and wire along a line that trails from the helmet and waves
export function buildHose(diver) {
  const RINGS = 1300;
  const shape = new THREE.CylinderGeometry(0.058, 0.058, 0.1, 10, 1, true).rotateX(Math.PI / 2);
  const coil = new THREE.TorusGeometry(0.062, 0.009, 6, 12);
  const group = new THREE.Group();
  const spot = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const stand = new THREE.Object3D();
  // One length of hose along the line through its points; its last metre of rings is frayed where it is torn
  const buildPiece = () => {
    const rubber = new THREE.InstancedMesh(shape, diver.parts.leather, RINGS);
    const wire = new THREE.InstancedMesh(coil, diver.parts.lead, RINGS);
    const fray = new THREE.Group();
    for (let number = 0; number < 6; number += 1) {          // strands of wire that stick out of a torn end
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.22, 5).translate(0, 0.11, 0).rotateX(Math.PI / 2), diver.parts.lead);
      strand.position.set(Math.cos(number) * 0.04, Math.sin(number) * 0.04, 0);
      strand.rotation.set(Math.sin(number * 2.3) * 0.7, Math.cos(number * 3.1) * 0.7, 0);
      fray.add(strand);
    }
    group.add(rubber, wire, fray);
    rubber.frustumCulled = wire.frustumCulled = false;
    return (points, isTornAtStart) => {
      rubber.visible = wire.visible = fray.visible = Boolean(points);
      if (!points) return;
      const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
      curve.arcLengthDivisions = 400;
      const count = Math.min(RINGS, Math.ceil(curve.getLength() / 0.085));
      for (let index = 0; index < count; index += 1) {
        const share = index / Math.max(1, count - 1);
        curve.getPointAt(share, spot);
        curve.getTangentAt(share, ahead);
        stand.position.copy(spot);
        stand.lookAt(ahead.add(spot));
        stand.updateMatrix();
        rubber.setMatrixAt(index, stand.matrix);
        wire.setMatrixAt(index, stand.matrix);
      }
      rubber.count = wire.count = count;
      rubber.instanceMatrix.needsUpdate = wire.instanceMatrix.needsUpdate = true;
      fray.position.copy(isTornAtStart ? points[0] : points.at(-1));
      fray.lookAt(isTornAtStart ? points[1].clone().multiplyScalar(-1).addScaledVector(points[0], 2) : points.at(-1).clone().multiplyScalar(2).sub(points.at(-2)));
    };
  };
  const lower = buildPiece();
  const upper = buildPiece();

  return {group,
    // `main`: the points from the helmet to the end of what still hangs on him; `loose`: what is torn off and drifts away, from its torn end
    show(main, loose) {
      lower(main, false);
      upper(loose, true);
    },
  };
}
