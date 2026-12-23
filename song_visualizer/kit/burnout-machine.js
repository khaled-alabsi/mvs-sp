// A heavy motorcycle of our own design: a long muscled tank, a low fairing with one slit of light, a finned twin engine, two exhausts with hot
// mouths, a rear spring that works, a chain that runs, and wheels that turn. Forward is +z, the ground is y = 0, the middle between the axles z = 0.
import * as THREE from "three";
import {buildGrain, buildLoft, buildPlate, buildRod, buildTube, paintCanvas, shadowAll, vec} from "./burnout-shapes.js";

export const WHEEL = 0.36;           // radius of both wheels
export const REAR_Z = -0.82;
export const FRONT_Z = 0.86;
export const SEAT = vec(0, 0.84, -0.34);                                  // where the rider's hips sit
export const GRIP = vec(0.33, 0.99, 0.43);                                // of the right and, mirrored, the left hand
export const PEG = vec(0.25, 0.4, -0.3);

const LINKS = 64;
const SPROCKETS = {front: {z: -0.14, y: 0.4, r: 0.07}, rear: {z: REAR_Z, y: WHEEL, r: 0.14}};

// The colours of one machine: its paint, the line on it and its lamp
export const LIVERIES = [
  {paint: "#8e0d0d", line: "#f0c060", second: "#140607", lamp: [3.2, 2.6, 2.0]},
  {paint: "#0c2b63", line: "#66e0ff", second: "#05080f", lamp: [1.6, 2.6, 3.6]},
  {paint: "#c9bfae", line: "#e2580c", second: "#16130f", lamp: [3.4, 2.2, 0.9]},
];

function paintTank(livery, hasName) {
  // Round the body is u (0.5 is the top), along it is v
  return paintCanvas(1024, 1024, (pen) => {
    pen.fillStyle = livery.paint;
    pen.fillRect(0, 0, 1024, 1024);
    pen.fillStyle = livery.second;
    pen.fillRect(0, 0, 215, 1024);
    pen.fillRect(809, 0, 215, 1024);
    pen.fillRect(478, 0, 68, 1024);
    pen.fillStyle = livery.line;
    for (const x of [215, 232, 462, 556, 786, 803]) pen.fillRect(x, 0, x === 215 || x === 803 ? 9 : 5, 1024);
    if (!hasName) return;
    // On each flank, read from front to rear on the one side and the other way round on the other
    for (const [u, turn] of [[320, 1], [704, -1]]) {
      pen.save();
      pen.translate(u, 470);
      pen.rotate(turn * Math.PI / 2);
      pen.scale(0.62, 1.25);
      pen.font = "italic 900 92px Arial Black, Arial";
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.lineWidth = 12;
      pen.strokeStyle = livery.second;
      pen.strokeText("PJ ABSI", 0, 0);
      pen.fillStyle = "#f6e2b0";
      pen.fillText("PJ ABSI", 0, 0);
      pen.restore();
    }
  });
}

export function buildMachine(number, random) {
  const livery = LIVERIES[number % LIVERIES.length];
  const grain = buildGrain(random, {count: 1800, least: 0.6, most: 1.6, repeat: [6, 6]});
  const lacquer = (map) => new THREE.MeshPhysicalMaterial({map, color: 0xffffff, metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.25});
  const paint = lacquer(paintTank(livery, false));
  const named = lacquer(paintTank(livery, number === 0));
  const chrome = new THREE.MeshStandardMaterial({color: 0xc9ced6, metalness: 1, roughness: 0.14});
  const steel = new THREE.MeshStandardMaterial({color: 0x6d7079, metalness: 1, roughness: 0.34, bumpMap: grain, bumpScale: 0.6});
  const titanium = new THREE.MeshStandardMaterial({color: 0xa58a6c, metalness: 1, roughness: 0.26});
  const black = new THREE.MeshStandardMaterial({color: 0x17181d, metalness: 0.55, roughness: 0.42, bumpMap: grain, bumpScale: 0.5});
  const rubber = new THREE.MeshStandardMaterial({color: 0x0b0b0d, metalness: 0, roughness: 0.78, bumpMap: grain, bumpScale: 1.2});
  const gold = new THREE.MeshStandardMaterial({color: 0xd9a84a, metalness: 1, roughness: 0.24});
  const hide = new THREE.MeshPhysicalMaterial({color: 0x141112, roughness: 0.55, clearcoat: 0.2, bumpMap: grain, bumpScale: 1.5});
  const glass = new THREE.MeshPhysicalMaterial({color: 0x223344, metalness: 0.9, roughness: 0.04, transparent: true, opacity: 0.55});
  const lamp = new THREE.MeshBasicMaterial({color: new THREE.Color(...livery.lamp)});
  const tail = new THREE.MeshBasicMaterial({color: new THREE.Color(3.6, 0.12, 0.05)});
  const hot = new THREE.MeshBasicMaterial({color: new THREE.Color(3, 0.8, 0.15)});

  const group = new THREE.Group();
  const body = new THREE.Group();                   // what the springs carry
  group.add(body);
  const add = (parent, ...partList) => parent.add(...partList);

  // 1. Wheels
  const buildWheel = (isRear) => {
    const wheel = new THREE.Group();
    const half = isRear ? 0.125 : 0.085;
    const profile = [[0.245, -half * 0.72], [0.285, -half * 0.93], [0.32, -half], [0.346, -half * 0.78], [0.358, -half * 0.4], [0.36, 0], [0.358, half * 0.4], [0.346, half * 0.78], [0.32, half], [0.285, half * 0.93], [0.245, half * 0.72]];
    wheel.add(new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 72).rotateZ(Math.PI / 2), rubber));
    // Grooves cut slantwise into the tread
    const groove = new THREE.InstancedMesh(new THREE.BoxGeometry(half * 0.85, 0.006, 0.014), new THREE.MeshStandardMaterial({color: 0x020203, roughness: 1}), 56);
    const place = new THREE.Object3D();
    for (let index = 0; index < 56; index += 1) {
      const turn = (Math.floor(index / 2) / 28) * Math.PI * 2 + (index % 2) * 0.11;
      const side = index % 2 ? 1 : -1;
      place.position.set(side * half * 0.48, Math.cos(turn) * 0.3525, Math.sin(turn) * 0.3525);
      place.rotation.set(turn, 0, 0);
      place.rotateY(side * 0.55);
      place.updateMatrix();
      groove.setMatrixAt(index, place.matrix);
    }
    wheel.add(groove);
    const rimLine = [[0.228, -half * 0.8], [0.252, -half * 0.78], [0.247, -half * 0.55], [0.222, -half * 0.35], [0.222, half * 0.35], [0.247, half * 0.55], [0.252, half * 0.78], [0.228, half * 0.8], [0.205, half * 0.2], [0.205, -half * 0.2], [0.228, -half * 0.8]];
    wheel.add(new THREE.Mesh(new THREE.LatheGeometry(rimLine.map(([r, y]) => new THREE.Vector2(r, y)), 64).rotateZ(Math.PI / 2), black));
    for (const side of [-1, 1]) {
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.249, 0.006, 8, 72).rotateY(Math.PI / 2), gold);
      lip.position.x = side * half * 0.8;
      wheel.add(lip);
    }
    // Seven pairs of swept blades from the hub to the rim
    for (let index = 0; index < 7; index += 1) {
      const spoke = new THREE.Group();
      for (const lean of [-1, 1]) {
        spoke.add(buildPlate([[-0.012, 0.05], [0.012, 0.05], [lean * 0.055 + 0.011, 0.214], [lean * 0.055 - 0.011, 0.214]], 0.026, black, {bevel: 0.005}));
      }
      spoke.rotation.x = (index / 7) * Math.PI * 2;
      wheel.add(spoke);
    }
    wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, half * 1.5, 24).rotateZ(Math.PI / 2), black));
    for (const side of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.04, 6).rotateZ(-side * Math.PI / 2), chrome);
      cap.position.x = side * (half * 0.75 + 0.02);
      wheel.add(cap);
    }
    // Brake discs with holes
    for (const side of isRear ? [-1] : [-1, 1]) {
      const ring = new THREE.Shape().absarc(0, 0, isRear ? 0.135 : 0.175, 0, Math.PI * 2);
      ring.holes.push(new THREE.Path().absarc(0, 0, isRear ? 0.075 : 0.11, 0, Math.PI * 2, true));
      for (let hole = 0; hole < 18; hole += 1) {
        const turn = (hole / 18) * Math.PI * 2;
        const far = (isRear ? 0.105 : 0.143) + (hole % 2 ? 0.012 : -0.01);
        ring.holes.push(new THREE.Path().absarc(Math.cos(turn) * far, Math.sin(turn) * far, 0.009, 0, Math.PI * 2, true));
      }
      const disc = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, {depth: 0.008, bevelEnabled: false, curveSegments: 40}).rotateY(Math.PI / 2), steel);
      disc.position.x = side * (half * 0.75 + 0.012);
      wheel.add(disc);
    }
    return wheel;
  };
  const rear = buildWheel(true);
  rear.position.set(0, WHEEL, REAR_Z);
  group.add(rear);

  // 2. The front end: forks, clamps, handlebar, fender and lamp turn with the bars
  const steer = new THREE.Group();
  steer.position.set(0, 0, 0.55);
  group.add(steer);
  const front = buildWheel(false);
  front.position.set(0, WHEEL, FRONT_Z - 0.55);
  steer.add(front);
  const forkTop = [0.96, 0.53 - 0.55];
  for (const side of [-1, 1]) {
    const x = side * 0.125;
    add(steer, buildRod([x, WHEEL, FRONT_Z - 0.55], [x, 0.66, 0.66 - 0.55], 0.036, black),
        buildRod([x, 0.62, 0.68 - 0.55], [x, forkTop[0], forkTop[1]], 0.027, gold),
        buildRod([x, 0.645, 0.67 - 0.55], [x, 0.685, 0.65 - 0.55], 0.044, chrome));
    // The caliper over the disc
    const caliper = buildPlate([[-0.05, -0.07], [0.03, -0.085], [0.06, 0.02], [0.02, 0.09], [-0.045, 0.07]], 0.045, gold, {bevel: 0.012});
    caliper.position.set(side * 0.105, WHEEL + 0.02, FRONT_Z - 0.55 - 0.145);
    steer.add(caliper);
    // Bars and grips
    add(steer, buildTube([[side * 0.1, 0.97, -0.03], [side * 0.2, 1.0, -0.07], [side * 0.27, 0.99, -0.11]], 0.018, chrome, {steps: 16}),
        buildRod([side * 0.26, 0.99, -0.11], [side * 0.39, 0.985, -0.13], 0.025, rubber),
        buildRod([side * 0.39, 0.985, -0.13], [side * 0.41, 0.984, -0.133], 0.03, chrome),
        buildTube([[side * 0.25, 1.0, -0.08], [side * 0.31, 1.01, -0.045], [side * 0.39, 1.0, -0.065]], 0.008, black, {steps: 12, round: 8}),
        buildTube([[side * 0.25, 0.99, -0.07], [side * 0.15, 0.93, 0.08], [side * 0.14, 0.7, 0.14], [side * 0.11, 0.45, 0.2]], 0.007, rubber, {steps: 30, round: 6}));
  }
  for (const y of [0.93, 0.76]) {
    const clamp = new THREE.Mesh(buildLoft([[-0.05, 0, 0.1, 0.012, 3, 3], [-0.035, 0, 0.165, 0.028, 4, 4], [0.035, 0, 0.165, 0.028, 4, 4], [0.05, 0, 0.1, 0.012, 3, 3]], {round: 24}), black);
    clamp.position.set(0, y, 0.58 - 0.55 + (0.93 - y) * 0.45);
    steer.add(clamp);
  }
  const fender = new THREE.Group();
  const arc = Array.from({length: 9}, (_, index) => {
    const turn = -0.75 + index * 0.23;
    const thin = index === 0 || index === 8 ? 0.35 : 1;
    return [Math.sin(turn) * 0.405, Math.cos(turn) * 0.405, 0.095 * thin, 0.024 * thin, 2.2, 0.8];
  });
  fender.add(new THREE.Mesh(buildLoft(arc, {round: 24}), paint));
  fender.position.set(0, WHEEL, FRONT_Z - 0.55);
  steer.add(fender);

  // 3. The fairing round the lamp, with its slit of light and a dark screen
  const nose = new THREE.Group();
  nose.add(new THREE.Mesh(buildLoft([[-0.16, 0.89, 0.19, 0.115, 2.6, 2], [-0.02, 0.9, 0.205, 0.14, 2.8, 2.2], [0.1, 0.88, 0.17, 0.125, 2.6, 1.8], [0.19, 0.855, 0.115, 0.08, 2.4, 1.6], [0.235, 0.845, 0.05, 0.028, 2, 2]], {round: 44}), paint));
  for (const side of [-1, 1]) {
    nose.add(buildTube([[side * 0.015, 0.868, 0.245], [side * 0.075, 0.885, 0.215], [side * 0.15, 0.915, 0.135], [side * 0.185, 0.935, 0.06]], 0.016, lamp, {steps: 20, round: 8, taper: (u) => 0.6 + Math.sin(u * Math.PI) * 0.7}));
    nose.add(buildTube([[side * 0.02, 0.8, 0.22], [side * 0.1, 0.79, 0.17], [side * 0.16, 0.785, 0.07]], 0.012, black, {steps: 12, round: 8}));
  }
  const screen = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 16, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.17, Math.PI * 0.26), glass);
  screen.scale.set(1, 1.35, 0.8);
  screen.position.set(0, 0.9, -0.09);
  screen.rotation.x = -0.45;
  nose.add(screen);
  nose.position.set(0, -0.01, 0.6);
  body.add(nose);

  // 4. Tank, seat and tail
  const tank = new THREE.Mesh(buildLoft([
    [-0.19, 0.79, 0.06, 0.04, 2, 2], [-0.1, 0.83, 0.1, 0.085, 2.4, 2], [0.02, 0.87, 0.165, 0.125, 2.6, 2.4], [0.16, 0.89, 0.215, 0.14, 2.7, 2.6],
    [0.3, 0.885, 0.2, 0.125, 2.5, 2.4], [0.42, 0.85, 0.14, 0.095, 2.4, 2.2], [0.49, 0.82, 0.07, 0.05, 2, 2]],
  {round: 64, fine: 6, dent: (v, turn) => -0.13 * Math.exp(-(((v - 0.3) / 0.17) ** 2)) * Math.exp(-(((Math.abs(Math.cos(turn)) - 0.93) / 0.12) ** 2))}), named);
  body.add(tank);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.02, 32), chrome);
  cap.position.set(0, 1.028, 0.2);
  body.add(cap);
  body.add(new THREE.Mesh(buildLoft([[-0.62, 0.845, 0.08, 0.02, 2, 2], [-0.5, 0.812, 0.13, 0.04, 3, 2], [-0.32, 0.772, 0.14, 0.038, 3, 2], [-0.18, 0.785, 0.1, 0.035, 2.5, 2], [-0.1, 0.81, 0.06, 0.02, 2, 2]], {round: 32}), hide));
  body.add(new THREE.Mesh(buildLoft([
    [-1.04, 0.955, 0.012, 0.012, 2, 2], [-0.93, 0.915, 0.075, 0.05, 2.2, 1.4], [-0.76, 0.86, 0.13, 0.085, 2.6, 1.5], [-0.56, 0.79, 0.15, 0.075, 3, 2],
    [-0.36, 0.72, 0.13, 0.07, 3, 2], [-0.2, 0.7, 0.09, 0.06, 2, 2]], {round: 48, fine: 5}), paint));
  body.add(new THREE.Mesh(buildLoft([[-0.99, 0.94, 0.03, 0.014, 4, 4], [-0.955, 0.93, 0.055, 0.018, 4, 4], [-0.93, 0.925, 0.04, 0.012, 4, 4]], {round: 16}), tail));
  // Side panels that flare from the tank down to the engine
  for (const side of [-1, 1]) {
    const panel = buildPlate([[0.06, 0.79], [0.46, 0.83], [0.62, 0.74], [0.5, 0.58], [0.36, 0.55], [0.3, 0.68]], 0.022, paint, {bevel: 0.009});
    panel.position.x = side * 0.19;
    panel.rotation.y = side * -0.06;
    body.add(panel);
    for (let slot = 0; slot < 3; slot += 1) body.add(buildRod([side * 0.208, 0.75 - slot * 0.045, 0.3 + slot * 0.02], [side * 0.208, 0.72 - slot * 0.045, 0.47 + slot * 0.015], 0.009, black, {round: 8}));
  }

  // 5. The frame and the engine: two finned cylinders in a V, round covers, belly pan
  const engine = new THREE.Group();
  for (const side of [-1, 1]) {
    engine.add(buildTube([[side * 0.09, 0.93, 0.5], [side * 0.165, 0.76, 0.28], [side * 0.165, 0.6, -0.04], [side * 0.14, 0.5, -0.2], [side * 0.11, 0.4, -0.24]], 0.028, steel, {steps: 36}),
               buildTube([[side * 0.12, 0.62, -0.1], [side * 0.11, 0.74, -0.34], [side * 0.09, 0.82, -0.66], [side * 0.05, 0.89, -0.9]], 0.018, steel, {steps: 30, round: 10}));
    for (const [z, y, r] of [[0.14, 0.4, 0.13], [-0.12, 0.42, 0.095]]) {
      engine.add(buildRod([side * 0.09, y, z], [side * 0.165, y, z], r, black, {round: 36}), buildRod([side * 0.165, y, z], [side * 0.182, y, z], r * 0.78, chrome, {round: 36, endRadius: r * 0.68}),
                 buildRod([side * 0.182, y, z], [side * 0.19, y, z], r * 0.4, black, {round: 24}));
      for (let bolt = 0; bolt < 6; bolt += 1) {
        const turn = (bolt / 6) * Math.PI * 2;
        engine.add(buildRod([side * 0.165, y + Math.sin(turn) * r * 0.87, z + Math.cos(turn) * r * 0.87], [side * 0.18, y + Math.sin(turn) * r * 0.87, z + Math.cos(turn) * r * 0.87], 0.009, chrome, {round: 8}));
      }
    }
    // Foot pegs and the plate that carries them
    engine.add(buildPlate([[-0.38, 0.38], [-0.22, 0.36], [-0.14, 0.55], [-0.22, 0.58]], 0.018, black, {x: side * 0.155}),
               buildRod([side * 0.16, PEG.y, PEG.z], [side * 0.3, PEG.y, PEG.z], 0.018, chrome, {round: 10}));
  }
  engine.add(new THREE.Mesh(buildLoft([[-0.24, 0.42, 0.08, 0.08, 3, 3], [-0.12, 0.42, 0.11, 0.13, 3, 3], [0.14, 0.41, 0.115, 0.15, 3, 3], [0.3, 0.4, 0.08, 0.09, 3, 3]], {round: 28}), black));
  for (const [z, lean] of [[0.2, 0.52], [-0.04, -0.42]]) {
    const cylinder = new THREE.Group();
    cylinder.add(new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.075, 0.3, 24), black));
    for (let fin = 0; fin < 9; fin += 1) {
      const wide = 0.108 + Math.sin((fin / 8) * Math.PI) * 0.012 + (fin === 8 ? 0.01 : 0);
      const plate = new THREE.Mesh(buildLoft([[-0.005, 0, wide * 0.97, wide * 0.97, 3, 3], [0.005, 0, wide, wide, 3, 3]], {round: 28, fine: 1}).rotateX(Math.PI / 2), steel);
      plate.position.y = -0.1 + fin * 0.028;
      cylinder.add(plate);
    }
    const head = new THREE.Mesh(buildLoft([[-0.02, 0, 0.09, 0.09, 3, 3], [0.02, 0, 0.098, 0.098, 4, 4], [0.05, 0, 0.06, 0.06, 2, 2]], {round: 28}).rotateX(-Math.PI / 2), chrome);
    head.position.y = 0.17;
    cylinder.add(head);
    cylinder.position.set(0, 0.6, z);
    cylinder.rotation.x = lean;
    engine.add(cylinder);
  }
  engine.add(new THREE.Mesh(buildLoft([[-0.14, 0.235, 0.07, 0.03, 3, 3], [0.08, 0.235, 0.12, 0.06, 2, 3], [0.36, 0.27, 0.105, 0.06, 2, 3], [0.46, 0.32, 0.05, 0.03, 2, 2]], {round: 32}), paint));
  const radiator = buildPlate([[0.42, 0.47], [0.47, 0.47], [0.53, 0.7], [0.48, 0.71]], 0.24, black);
  engine.add(radiator);
  body.add(engine);

  // 6. The two exhausts, from the heads down under the engine and up to the hot mouths
  const hotList = [];
  for (const side of [-1, 1]) {
    body.add(buildTube([[side * 0.07, 0.62, 0.34], [side * 0.13, 0.5, 0.45], [side * 0.15, 0.27, 0.36], [side * 0.165, 0.24, 0.02], [side * 0.18, 0.31, -0.34], [side * 0.2, 0.45, -0.68]], 0.038, titanium, {steps: 60, round: 18}));
    body.add(buildTube([[side * 0.195, 0.43, -0.62], [side * 0.21, 0.5, -0.76], [side * 0.225, 0.59, -0.98], [side * 0.232, 0.635, -1.1]], 0.062, chrome, {steps: 24, round: 24, taper: (u) => 0.72 + Math.sin(Math.min(1, u * 1.4) * Math.PI / 2) * 0.33}));
    body.add(buildRod([side * 0.229, 0.622, -1.07], [side * 0.235, 0.648, -1.14], 0.066, black, {round: 24}));
    const mouth = new THREE.Mesh(new THREE.RingGeometry(0.024, 0.044, 24), hot);
    mouth.position.set(side * 0.2355, 0.65, -1.146);
    mouth.lookAt(mouth.position.clone().add(vec(side * 0.1, 0.45, -1)));
    body.add(mouth);
    hotList.push(mouth.position);
  }

  // 7. Swing arm, rear fender, chain and the spring that carries the tail
  for (const side of [-1, 1]) {
    const arm = buildPlate([[-0.16, 0.36], [-0.14, 0.47], [-0.55, 0.47], [-0.88, 0.39], [-0.87, 0.32], [-0.5, 0.36]], 0.036, steel, {x: side * 0.15, bevel: 0.01});
    group.add(arm, buildRod([side * 0.13, WHEEL, REAR_Z], [side * 0.19, WHEEL, REAR_Z], 0.028, chrome, {round: 6}));
  }
  group.add(buildRod([-0.14, 0.42, -0.32], [0.14, 0.42, -0.32], 0.026, black));
  const spring = new THREE.Group();
  const coil = Array.from({length: 121}, (_, index) => {
    const turn = (index / 120) * Math.PI * 2 * 9;
    return vec(Math.cos(turn) * 0.045, index / 120 - 0.5, Math.sin(turn) * 0.045);
  });
  const helix = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 220, 0.009, 8, false), gold);
  const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.1, 12), chrome);
  spring.add(helix, damper);
  group.add(spring);
  const chain = new THREE.InstancedMesh(new THREE.TorusGeometry(0.016, 0.0055, 6, 10).rotateY(Math.PI / 2).scale(1, 0.75, 1.25), steel, LINKS);
  chain.frustumCulled = false;
  group.add(chain);
  for (const {z, y, r} of Object.values(SPROCKETS)) {
    const tooth = new THREE.Shape(Array.from({length: 40}, (_, index) => {
      const turn = (index / 40) * Math.PI * 2;
      const far = index % 2 ? r - 0.004 : r + 0.011;
      return new THREE.Vector2(Math.cos(turn) * far, Math.sin(turn) * far);
    }));
    const cog = new THREE.Mesh(new THREE.ExtrudeGeometry(tooth, {depth: 0.008, bevelEnabled: false}).rotateY(Math.PI / 2), r > 0.1 ? gold : steel);
    cog.position.set(0.146, y, z);
    group.add(cog);
  }

  shadowAll(group);
  screen.castShadow = false;

  // The path of the chain round both sprockets: along the top, round the rear, along the bottom, round the front
  const {front: one, rear: two} = SPROCKETS;
  const long = one.z - two.z;
  const pieceList = [long, Math.PI * two.r, long, Math.PI * one.r];
  const whole = pieceList.reduce((sum, piece) => sum + piece, 0);
  const link = new THREE.Object3D();
  const readChain = (far) => {
    let left = ((far % whole) + whole) % whole;
    if (left < pieceList[0]) {
      const share = left / long;
      return [one.z - left, one.y + one.r + (two.y + two.r - one.y - one.r) * share];
    }
    left -= pieceList[0];
    if (left < pieceList[1]) return [two.z - Math.sin(left / two.r) * two.r, two.y + Math.cos(left / two.r) * two.r];
    left -= pieceList[1];
    if (left < pieceList[2]) {
      const share = left / long;
      return [two.z + left, two.y - two.r + (one.y - one.r - two.y + two.r) * share];
    }
    left -= pieceList[2];
    return [one.z + Math.sin(left / one.r) * one.r, one.y - Math.cos(left / one.r) * one.r];
  };

  const top = vec(0, 0.74, -0.42);
  const foot = vec(0, 0.45, -0.52);
  const along = vec(0, 0, 0);

  // `way`: how far it has rolled, `bend`: the turn of the bars, `dive`: how far the front sinks, `squat`: the rear, `heat`: of the pipes
  const show = ({way = 0, bend = 0, dive = 0, squat = 0, heat = 1} = {}) => {
    const turn = way / WHEEL;
    rear.rotation.x = front.rotation.x = turn;
    steer.rotation.y = bend;
    body.position.y = -(dive + squat) / 2;
    body.rotation.x = (dive - squat) / (FRONT_Z - REAR_Z);
    steer.position.y = -dive * 0.35;
    front.position.y = WHEEL + dive * 0.35;
    top.set(0, 0.73 - squat, -0.4);
    along.subVectors(top, foot);
    const length = along.length();
    spring.position.lerpVectors(top, foot, 0.5);
    spring.quaternion.setFromUnitVectors(vec(0, 1, 0), along.normalize());
    spring.scale.set(1, length, 1);
    for (let index = 0; index < LINKS; index += 1) {
      const far = (index / LINKS) * whole + way * 0.35;
      const [z, y] = readChain(far);
      const [nextZ, nextY] = readChain(far + 0.01);
      link.position.set(0.15, y, z);
      link.rotation.set(Math.atan2(-(nextY - y), nextZ - z), 0, index % 2 ? Math.PI / 2 : 0);
      link.updateMatrix();
      chain.setMatrixAt(index, link.matrix);
    }
    chain.instanceMatrix.needsUpdate = true;
    hot.color.setRGB(1.8 * heat, 0.45 * heat, 0.08 * heat);
  };
  show();

  return {group, body, show, hotList, livery, materials: {paint, chrome, black, rubber}};
}
