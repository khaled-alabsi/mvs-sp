// What attacks the robot of the battle. Each machine looks to +z, to the robot, and gives {model, move(t, seed)}; `move` turns what turns on it.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildArmour, buildMetal, buildProfile} from "./metal.js";
import {add, addGroup, buildBox, buildRobot, buildTube} from "./robot.js";
import {buildLight} from "./stage.js";

// One set of paints for all of them, so the graphics card draws them fast
const PAINT = {hull: buildMetal(0x93a09b, {metalness: 0.35, roughness: 0.45, plate: 1.9, wear: 0.7}), dark: buildMetal(0x2b2f36, {metalness: 0.7, roughness: 0.5, plate: 1.5, wear: 0.4}),
               steel: buildMetal(0x9aa0a9, {metalness: 0.95, roughness: 0.28, plate: 1.8, wear: 0.3}), trim: buildMetal(0xb52c1c, {metalness: 0.35, roughness: 0.38, plate: 2.2, wear: 0.6}),
               eye: new THREE.MeshBasicMaterial({color: 0xff2a1a}), lamp: new THREE.MeshBasicMaterial({color: 0xffd9a0}),
               glass: new THREE.MeshStandardMaterial({color: 0x30080a, metalness: 0.9, roughness: 0.08, emissive: 0xff2010, emissiveIntensity: 0.35})};
// An outline from the side whose front is +z here
const buildSide = (pointList, wide, options) => buildProfile(pointList, wide, options).rotateY(Math.PI);

export function buildTank() {
  const {hull, dark, steel, trim, eye, lamp} = PAINT;
  const model = new THREE.Group();
  add(model, buildSide([[6.2, 2.2], [4.2, 3.7], [-5.2, 3.7], [-6, 2.8], [-5.2, 1.1], [5, 1.1]], 6.2), hull);
  add(model, buildSide([[4.6, 3.6], [3.2, 4], [-4.6, 4], [-4.8, 3.7]], 4.6), dark);
  for (const side of [-1, 1]) {
    add(model, buildSide([[6.3, 1.9], [5.2, 2.9], [-5.3, 2.9], [-6.3, 2], [-5.2, 0.1], [4.9, 0.1]], 1.7), dark, [side * 4.1, 0, 0]);           // the track
    for (let link = 0; link < 15; link += 1) add(model, buildBox(1.9, 0.22, 0.34), steel, [side * 4.1, 0.08, link * 0.72 - 5]);
    for (let wheel = 0; wheel < 6; wheel += 1) {
      add(model, buildTube(0.86, 0.86, 0.4, 20), hull, [side * 4.95, 1.05, wheel * 1.85 - 4.6], [0, 0, Math.PI / 2]);
      add(model, buildTube(0.34, 0.34, 0.6, 12), steel, [side * 5, 1.05, wheel * 1.85 - 4.6], [0, 0, Math.PI / 2]);
    }
    for (let plate = 0; plate < 4; plate += 1) add(model, buildSide([[1.15, 0.9], [1.15, -0.7], [-1.15, -0.5], [-1.15, 0.9]], 0.22), plate === 1 ? trim : hull, [side * 5.25, 2.6, plate * 2.5 - 3.9], [0, 0, side * 0.08]);
    add(model, buildBox(0.7, 0.4, 0.3), lamp, [side * 2.4, 3, 5.3]);
    add(model, buildTube(0.35, 0.45, 1.6, 14), steel, [side * 1.8, 3.2, -6], [Math.PI / 2, 0, 0]);
  }
  const turret = addGroup(model, [0, 4.1, -0.5]);
  add(turret, buildSide([[3.4, 0.7], [2, 1.9], [-2.6, 1.9], [-3.6, 1], [-2.8, 0], [2.6, 0]], 4), hull);
  for (const side of [-1, 1]) {
    add(turret, buildSide([[3, 0.5], [1.4, 1.6], [-2.2, 1.6], [-2.2, 0.2]], 0.5), hull, [side * 2.3, 0, 0], [0, side * 0.16, 0]);
    for (let tube = 0; tube < 3; tube += 1) add(turret, buildTube(0.2, 0.2, 0.8, 10), dark, [side * 2.75, 1.3, 0.6 - tube * 0.5], [0.9, 0, -side * 0.5]);
  }
  add(turret, buildTube(0.8, 0.9, 0.5, 18), dark, [0.9, 2.1, -0.9]);
  add(turret, buildTube(0.04, 0.05, 4.4, 6), steel, [-1.5, 4, -2.2], [-0.15, 0, 0]);
  add(turret, buildBox(1.1, 0.7, 0.9), trim, [-0.9, 2.2, 0.6]);
  add(turret, buildBox(0.8, 0.32, 0.12), eye, [-0.9, 2.25, 1.08]);
  const barrel = addGroup(turret, [0, 0.9, 2.6]);
  add(barrel, buildBox(1.8, 1.1, 1.3), dark);
  add(barrel, buildTube(0.3, 0.42, 7.6, 16), steel, [0, 0, 4], [Math.PI / 2, 0, 0]);
  add(barrel, buildTube(0.5, 0.5, 1.5, 16), dark, [0, 0, 4.4], [Math.PI / 2, 0, 0]);
  add(barrel, buildBox(1, 0.55, 1), dark, [0, 0, 7.7]);
  barrel.rotation.x = -0.3;

  return {model, move(t, seed) { turret.rotation.y = Math.sin(t * 0.8 + seed * 6) * 0.25; }};
}

export function buildJet() {
  const {hull, dark, steel, trim, glass, eye} = PAINT;
  const model = new THREE.Group();
  const line = [[0, 8.4], [0.22, 7.4], [0.62, 5.4], [0.95, 3], [1.1, 0], [1.1, -3], [0.9, -5]].map(([x, y]) => new THREE.Vector2(x, y));
  add(model, new THREE.LatheGeometry(line, 14).rotateX(Math.PI / 2).scale(1, 0.72, 1), hull);
  add(model, new THREE.SphereGeometry(0.62, 18, 12).scale(0.8, 0.75, 2.4), glass, [0, 0.72, 2.6]);
  add(model, buildTube(0.05, 0.1, 2, 6), steel, [0, 0, 9], [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) {
    const wing = (pointList, thick) => buildArmour(pointList, thick, {side, bevel: 0.05}).rotateX(Math.PI / 2);
    add(model, wing([[0.6, 3], [1.6, 1.8], [6.8, -3.2], [6.8, -4.2], [0.6, -3.8]], 0.12), hull);
    add(model, wing([[5.4, -1.9], [6.8, -3.2], [6.8, -4.2], [5.4, -4]], 0.2), trim);
    add(model, wing([[0.8, -4], [3, -5.6], [3, -6.3], [0.8, -5.8]], 0.12), hull, [0, 0.1, 0]);
    add(model, buildSide([[1.4, 0], [-0.6, 2.9], [-1.6, 2.9], [-1.6, 0]], 0.12, {bevel: 0.05}), hull, [side * 1.05, 0.5, -3.8], [0, 0, -side * 0.35]);
    add(model, buildSide([[2, 0.55], [1.5, -0.55], [-3, -0.4], [-3, 0.5]], 0.7), dark, [side * 1.25, -0.1, 0.4]);
    add(model, buildTube(0.62, 0.7, 1.7, 18), steel, [side * 0.66, 0, -5.6], [Math.PI / 2, 0, 0]);
    add(model, new THREE.ConeGeometry(0.5, 5.6, 14, 1, true), buildLight(0xff7a2a, 0.8), [side * 0.66, 0, -9], [-Math.PI / 2, 0, 0]);
    add(model, new THREE.ConeGeometry(0.28, 3, 12, 1, true), buildLight(0xfff0d0), [side * 0.66, 0, -7.8], [-Math.PI / 2, 0, 0]);
    for (const at of [2.9, 4.3]) {
      add(model, buildTube(0.17, 0.17, 2.8, 10), steel, [side * at, -0.42, -1.6 - at * 0.3], [Math.PI / 2, 0, 0]);
      add(model, new THREE.ConeGeometry(0.17, 0.6, 10), eye, [side * at, -0.42, 0.1 - at * 0.3], [Math.PI / 2, 0, 0]);
    }
  }

  return {model, move(t, seed) { model.rotation.z = Math.sin(t * 1.7 + seed * 9) * 0.45; model.rotation.x = 0.12; }};
}

export function buildHelicopter() {
  const {hull, dark, steel, trim, glass, eye} = PAINT;
  const model = new THREE.Group();
  add(model, buildSide([[3.6, -0.4], [2.6, 0.7], [1.2, 1.7], [-2.6, 1.7], [-3.6, 0.8], [-2.8, -1.1], [2.4, -1.3], [3.4, -1]], 1.9, {bevel: 0.35}), hull);
  add(model, buildSide([[3.3, 0.2], [2.4, 1], [1.3, 1.75], [0.5, 1.6], [0.7, 0.2]], 1.5, {bevel: 0.2}), glass, [0, 0.12, 0.25]);
  add(model, buildSide([[0, 1.1], [0, -0.1], [-8, 0.5], [-8, 1]], 0.6), hull, [0, 0, -2.8]);
  add(model, buildSide([[0.8, 0], [-0.8, 2.6], [-1.6, 2.6], [-0.9, 0]], 0.2), trim, [0, 1, -10.2]);
  const small = addGroup(model, [0.35, 2.6, -11]);
  for (const turn of [0, Math.PI / 2]) add(small, buildBox(0.08, 3.2, 0.24), dark, [0, 0, 0], [turn, 0, 0]);
  add(model, buildSide([[1.4, 0.6], [1.2, -0.4], [-1.6, -0.4], [-1.8, 0.4]], 1.2), dark, [0, 2, -0.6]);
  for (const side of [-1, 1]) {
    add(model, buildBox(3.4, 0.2, 1.3), hull, [side * 2.4, -0.2, -0.4], [0, 0, side * -0.12]);
    add(model, buildTube(0.62, 0.62, 2.5, 18), dark, [side * 3.1, -0.95, -0.2], [Math.PI / 2, 0, 0]);
    for (let tube = 0; tube < 5; tube += 1) add(model, new THREE.CircleGeometry(0.13, 8), eye, [side * 3.1 + Math.cos(tube * 1.257) * 0.36, -0.95 + Math.sin(tube * 1.257) * 0.36, 1.07]);
    add(model, buildTube(0.14, 0.14, 2.4, 10), steel, [side * 4.1, -0.8, 0.1], [Math.PI / 2, 0, 0]);
    add(model, buildTube(0.42, 0.42, 2.4, 16), steel, [side * 0.95, 1.6, -1.2], [Math.PI / 2, 0, 0]);
    add(model, buildTube(0.09, 0.09, 4.4, 8), dark, [side * 1.3, -2, 0], [Math.PI / 2, 0, 0]);
  }
  add(model, buildTube(0.16, 0.2, 2, 10), steel, [0, -1.6, 2.6], [Math.PI / 2, 0, 0]);
  add(model, buildTube(0.22, 0.3, 1.3, 12), steel, [0, 2.9, -0.4]);
  const rotor = addGroup(model, [0, 3.4, -0.4]);
  for (let blade = 0; blade < 5; blade += 1) add(rotor, buildBox(7.8, 0.08, 0.5).translate(3.9, 0, 0), dark, [0, 0, 0], [0, (blade / 5) * Math.PI * 2, 0]);
  const blur = add(rotor, new THREE.CircleGeometry(7.9, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x2a2426, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false}));
  blur.position.y = 0.05;

  return {model, move(t, seed) {
    rotor.rotation.y = t * 23;
    small.rotation.x = t * 31;
    model.rotation.set(0.18 + Math.sin(t * 1.3 + seed * 5) * 0.08, Math.sin(t * 0.9 + seed * 7) * 0.4, Math.sin(t * 1.1 + seed * 3) * 0.16);
  }};
}

export function buildWalker() {
  const {hull, dark, steel, trim, eye} = PAINT;
  const model = new THREE.Group();
  const body = addGroup(model, [0, 6, 0]);
  add(body, buildSide([[3.4, -0.2], [2, 1.4], [-1.4, 1.9], [-4.2, 0.9], [-3.6, -0.6], [-0.5, -1.3], [2.8, -1]], 2.4, {bevel: 0.5}), hull);
  for (const side of [-1, 1]) {
    add(body, buildSide([[2, 0.9], [0.4, 1.7], [-3, 1.4], [-3.4, 0.3], [1.4, 0]], 0.4), hull, [side * 1.9, 0.1, 0], [0, 0, side * 0.35]);
    add(body, buildSide([[2.9, -0.4], [2.4, 0.3], [1, 0.3], [1.2, -0.7]], 0.5), dark, [side * 1.4, -0.3, 0.6]);
  }
  add(body, buildSide([[1.6, 0], [-2.2, 1.2], [-3, 0.7], [-1, -0.2]], 0.7), trim, [0, 1.6, -0.6]);
  for (const [x, y, size] of [[0, 0.1, 0.5], [-0.85, 0.25, 0.27], [0.85, 0.25, 0.27], [-0.5, 0.75, 0.18], [0.5, 0.75, 0.18]]) add(body, new THREE.SphereGeometry(size, 16, 12), eye, [x, y, 3.3 - Math.abs(x) * 0.5 - y * 0.7]);
  add(body, buildTube(0.9, 1.1, 0.7, 18), dark, [0, 1.9, -0.4]);
  for (const side of [-0.4, 0.4]) add(body, buildTube(0.17, 0.22, 4.6, 12), steel, [side, 2.3, 1.6], [Math.PI / 2 - 0.15, 0, 0]);
  const legList = Array.from({length: 6}, (_, number) => {
    const side = number % 2 ? 1 : -1;
    const row = Math.floor(number / 2) - 1;
    const leg = addGroup(body, [side * 1.9, -0.3, row * 1.9]);
    leg.rotation.y = side * row * -0.55 + (side > 0 ? 0 : Math.PI);
    const upper = addGroup(leg, [0, 0, 0]);
    add(upper, new THREE.SphereGeometry(0.75, 14, 10), dark);
    add(upper, buildArmour([[0, 0.45], [4.6, 3.1], [5.1, 2.7], [4.6, 2.1], [0.4, -0.5]], 0.6), hull);
    add(upper, buildTube(0.55, 0.55, 1.1, 14), steel, [4.7, 2.6, 0], [Math.PI / 2, 0, 0]);
    add(upper, buildArmour([[4.2, 2.6], [5.3, 2.8], [6.3, -1.4], [5.9, -5.9], [5.2, -1.4]], 0.42), dark);
    add(upper, buildArmour([[4.7, 1.8], [5.5, 1.8], [5.9, -0.9], [5.2, -0.8]], 0.62), trim);
    return {upper, phase: number % 2 ? 0 : Math.PI};
  });

  return {model, move(t, seed) {
    body.position.y = 6 + Math.sin(t * 9 + seed * 6) * 0.25;
    for (const [number, {upper, phase}] of legList.entries()) {
      const turn = t * 9 + seed * 6 + phase + number * 0.7;
      upper.rotation.set(0, Math.sin(turn) * 0.3, Math.max(0, Math.cos(turn)) * 0.3);
    }
  }};
}

export function buildEnemyRobot() {
  const small = buildRobot({hullColour: 0x3d3a44, trimColour: 0xb3261a, darkColour: 0x1a1a20, lightColour: 0xff2a1a});
  const model = new THREE.Group();
  small.robot.rotation.y = Math.PI;
  small.robot.scale.setScalar(0.58);
  model.add(small.robot);
  for (const {gun, flash} of small.armList) {
    gun.rotation.set(-0.25, Math.PI, 0);
    flash.visible = false;
  }

  return {model, move(t, seed) { small.pose({steps: t * 1.45 + seed * 2}); }};
}

// A flying ball with an eye and three engines on a ring that turns
export function buildDrone(paint) {
  const model = new THREE.Group();
  add(model, new THREE.IcosahedronGeometry(1.25, 2).scale(1, 0.86, 1.1), paint.hull);
  add(model, buildTube(0.62, 0.72, 0.5, 20), paint.dark, [0, 0, 1.2], [Math.PI / 2, 0, 0]);
  add(model, new THREE.SphereGeometry(0.5, 18, 12), paint.eye, [0, 0, 1.38]);
  const ring = new THREE.Group();
  for (let arm = 0; arm < 3; arm += 1) {
    const turn = (arm / 3) * Math.PI * 2;
    const branch = new THREE.Group();
    branch.rotation.z = turn;
    add(branch, buildBox(0.34, 2.1, 0.5), paint.dark, [0, 1.9, -0.2]);
    add(branch, buildTube(0.95, 0.95, 0.55, 20), paint.hull, [0, 3.2, -0.2], [Math.PI / 2, 0, 0]);
    add(branch, new THREE.CylinderGeometry(0.6, 0.6, 0.6, 16), paint.glow, [0, 3.2, -0.25], [Math.PI / 2, 0, 0]);
    add(branch, new THREE.ConeGeometry(0.22, 2.4, 8), paint.dark, [0, 2.3, 1.1], [Math.PI / 2, 0, 0]);
    ring.add(branch);
  }
  add(ring, new THREE.TorusGeometry(3.2, 0.09, 8, 48), paint.dark, [0, 0, -0.2]);
  model.add(ring);

  return {model, ring};
}

// Robot soldiers, all drawn at once; their legs run by a formula in the graphics card. `set` places one by its spot, its turn and its step.
export function buildSoldiers(count) {
  const pieceDict = {
    0: [buildArmour([[-0.42, 0.55], [0.42, 0.55], [0.62, 0.3], [0.36, -0.55], [-0.36, -0.55], [-0.62, 0.3]], 0.42, {bevel: 0.05}).translate(0, 2.1, 0),          // the chest
        buildArmour([[-0.34, 0.16], [0.34, 0.16], [0.26, -0.2], [-0.26, -0.2]], 0.36, {bevel: 0.04}).translate(0, 1.36, 0),
        buildProfile([[0.3, -0.2], [0.34, 0.12], [0.12, 0.38], [-0.24, 0.34], [-0.32, 0], [-0.2, -0.24]], 0.4, {bevel: 0.06}).rotateY(Math.PI).translate(0, 2.98, 0),    // the helmet
        ...[-1, 1].flatMap((side) => [
          buildArmour([[-0.2, 0.22], [0.14, 0.24], [0.3, -0.1], [0.12, -0.3], [-0.16, -0.2]], 0.5, {side, bevel: 0.04}).translate(side * 0.72, 2.46, 0),
          buildTube(0.11, 0.1, 0.62, 8).rotateX(-0.6).translate(side * 0.7, 2.06, 0.18), buildTube(0.12, 0.09, 0.66, 8).rotateX(-1.45).rotateY(side * -0.5).translate(side * 0.5, 1.84, 0.62)]),
        buildBox(0.13, 0.3, 1.5).translate(0.2, 1.9, 0.95), buildTube(0.05, 0.05, 0.9, 8).rotateX(Math.PI / 2).translate(0.2, 1.96, 2), buildBox(0.1, 0.3, 0.16).translate(0.2, 1.68, 0.9),
        buildBox(0.62, 0.74, 0.3).translate(0, 2.12, -0.4), buildTube(0.02, 0.02, 1, 5).translate(0.26, 2.9, -0.46)],
    ...Object.fromEntries([-1, 1].map((side) => [side, [
      buildArmour([[-0.2, 0.32], [0.2, 0.32], [0.16, -0.32], [-0.14, -0.32]], 0.26, {bevel: 0.04}).translate(side * 0.25, 1.02, 0), buildTube(0.1, 0.1, 0.34, 8).rotateZ(Math.PI / 2).translate(side * 0.25, 0.68, 0),
      buildArmour([[-0.15, 0.32], [0.15, 0.32], [0.19, -0.2], [0.12, -0.34], [-0.12, -0.34], [-0.19, -0.2]], 0.26, {bevel: 0.04}).translate(side * 0.25, 0.4, -0.02), buildBox(0.28, 0.16, 0.6).translate(side * 0.25, 0.08, 0.1)]]))};
  const pieceList = Object.entries(pieceDict).flatMap(([side, list]) => list.map((piece) => {
    const plain = piece.index ? piece.toNonIndexed() : piece;
    const points = plain.attributes.position.count;
    plain.setAttribute("aLeg", new THREE.BufferAttribute(new Float32Array(points).fill(Number(side)), 1));
    // Armour plates are light, all tubes and boxes (joints, rifle, pack, soles) dark, and the shoulders red
    plain.computeBoundingBox();
    const isPlate = piece.type === "ExtrudeGeometry";
    const isShoulder = isPlate && Math.abs((plain.boundingBox.min.x + plain.boundingBox.max.x) / 2) > 0.5;
    const shade = isShoulder ? [1.1, 0.2, 0.12] : isPlate ? [1, 1, 1] : [0.2, 0.21, 0.23];
    plain.setAttribute("color", new THREE.BufferAttribute(new Float32Array(points * 3).map((_, place) => shade[place % 3]), 3));
    return plain;
  }));
  const geometry = mergeGeometries(pieceList);
  const stepList = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute("aStep", stepList);
  const paint = buildMetal(0xa5b0ac, {metalness: 0.4, roughness: 0.4, plate: 5, wear: 0.35});
  paint.vertexColors = true;
  const usedMetal = paint.onBeforeCompile;
  paint.onBeforeCompile = (shader) => {
    usedMetal(shader);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aLeg, aStep;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float turn = sin(aStep) * 0.75 * aLeg;
        float knee = max(0.0, cos(aStep) * aLeg) * 1.1;
        if (aLeg != 0.0) {
          if (transformed.y < 0.7) { vec2 low = transformed.yz - vec2(0.68, 0.0); transformed.yz = vec2(0.68, 0.0) + vec2(low.x * cos(knee) - low.y * sin(knee), low.x * sin(knee) + low.y * cos(knee)); }
          vec2 whole = transformed.yz - vec2(1.35, 0.0); transformed.yz = vec2(1.35, 0.0) + vec2(whole.x * cos(turn) - whole.y * sin(turn), whole.x * sin(turn) + whole.y * cos(turn));
        }`);
  };
  paint.customProgramCacheKey = () => "used metal that runs";
  const bodies = new THREE.InstancedMesh(geometry, paint, count);
  const eyes = new THREE.InstancedMesh(buildBox(0.46, 0.1, 0.1).translate(0, 3.02, 0.37), PAINT.eye, count);
  const place = new THREE.Object3D();
  for (const mesh of [bodies, eyes]) mesh.frustumCulled = false;
  bodies.castShadow = true;
  bodies.receiveShadow = true;

  return {partList: [bodies, eyes], set(index, x, y, z, [turnX, turnY, turnZ], size, step = 0) {
    place.position.set(x, y, z);
    place.rotation.set(turnX, turnY, turnZ);
    place.scale.setScalar(Math.max(size, 0.0001));
    place.updateMatrix();
    bodies.setMatrixAt(index, place.matrix);
    eyes.setMatrixAt(index, place.matrix);
    stepList.setX(index, step);
  }, finish() {
    bodies.instanceMatrix.needsUpdate = true;
    eyes.instanceMatrix.needsUpdate = true;
    stepList.needsUpdate = true;
  }};
}
