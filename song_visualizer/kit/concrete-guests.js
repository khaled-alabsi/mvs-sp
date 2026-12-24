// One guest a view at most: a fox that crosses the street, swifts in a swarm, a snail on a bolt, a bus with flowers in its seats.
// Also the name cast into a wall in raised letters with moss in them.
import * as THREE from "three";
import {buildBlossom, buildClump} from "./concrete-city.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A body swept along `points` with a radius at each, ends closed
function sweep(points, radii, round = 14) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => V(...point)));
  const long = 40;
  const frames = curve.computeFrenetFrames(long, false);
  const places = [], index = [];
  for (let i = 0; i <= long; i += 1) {
    const s = i / long, middle = curve.getPointAt(s);
    const at = s * (radii.length - 1), low = Math.min(Math.floor(at), radii.length - 2);
    const radius = mix(radii[low], radii[low + 1], at - low);
    for (let j = 0; j <= round; j += 1) {
      const a = (j / round) * Math.PI * 2;
      places.push(...middle.clone().addScaledVector(frames.normals[i], Math.cos(a) * radius).addScaledVector(frames.binormals[i], Math.sin(a) * radius).toArray());
      if (i < long && j < round) {
        const k = i * (round + 1) + j;
        index.push(k, k + 1, k + round + 1, k + 1, k + round + 2, k + round + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const matte = (color, rough = 0.75, extra = {}) => new THREE.MeshStandardMaterial({color, roughness: rough, ...extra});

// How fast the fox goes, how big it is drawn, and how long one round of its trot takes
const FOX = {speed: 2.6, size: 1.8, round: 0.62};

// Fur over a part: soft pointed tufts that lie back along the body (towards -x) and stand a little off the skin
function buildFur(geometry, material, count, long, random) {
  const places = geometry.attributes.position, normals = geometry.attributes.normal;
  const tuft = new THREE.ConeGeometry(0.16, 1, 4, 1, true).translate(0, 0.5, 0);
  const fur = new THREE.InstancedMesh(tuft, material, count);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), at = V(0, 0, 0), way = V(0, 0, 0), size = V(1, 1, 1);
  for (let number = 0; number < count; number += 1) {
    const one = Math.floor(random() * places.count);
    at.fromBufferAttribute(places, one);
    way.fromBufferAttribute(normals, one).multiplyScalar(0.34);
    way.x -= 1;
    way.y -= 0.12;
    turn.setFromUnitVectors(V(0, 1, 0), way.normalize());
    const length = long * (0.6 + random() * 0.8);
    fur.setMatrixAt(number, matrix.compose(at, turn, size.set(length * 0.55, length, length * 0.55)));
  }
  fur.castShadow = fur.receiveShadow = true;
  return fur;
}

// A fox that trots, its head towards +x. Its feet stand still on the ground while the body goes over them
function buildFox(random) {
  const fox = new THREE.Group();
  const body = new THREE.Group();
  fox.add(body);
  const red = matte(0xb84a10, 0.85), deep = matte(0x7c2c0a, 0.85), white = matte(0xf4ece0, 0.8), sock = matte(0x1c100c, 0.8), eye = matte(0x0c0804, 0.08);
  const mesh = (geometry, material, parent = body) => {
    const one = new THREE.Mesh(geometry, material);
    one.castShadow = one.receiveShadow = true;
    parent.add(one);
    return one;
  };
  const furred = (geometry, material, count, long, parent = body) => {
    mesh(geometry, material, parent);
    parent.add(buildFur(geometry, material, count, long, random));
  };
  furred(sweep([[-0.9, 1.06, 0], [-0.5, 1.12, 0], [0.15, 1.08, 0], [0.6, 1.16, 0], [0.95, 1.46, 0]], [0.16, 0.35, 0.3, 0.38, 0.2]), red, 1500, 0.16);
  furred(sweep([[0.2, 0.86, 0], [0.6, 0.94, 0], [0.98, 1.32, 0]], [0.09, 0.23, 0.11]), white, 380, 0.19);
  // The head: broad cheeks, a fine pointed muzzle
  furred(sweep([[0.82, 1.54, 0], [1.04, 1.63, 0], [1.24, 1.57, 0]], [0.2, 0.27, 0.15]), red, 420, 0.1);
  mesh(sweep([[1.2, 1.56, 0], [1.42, 1.49, 0], [1.66, 1.46, 0]], [0.13, 0.075, 0.03]), red);
  mesh(sweep([[1.1, 1.47, 0], [1.36, 1.43, 0], [1.63, 1.43, 0]], [0.14, 0.07, 0.025]), white);
  for (const side of [-1, 1]) furred(sweep([[0.95, 1.5, side * 0.17], [1.1, 1.47, side * 0.2], [1.22, 1.46, side * 0.1]], [0.08, 0.11, 0.03]), white, 90, 0.13);
  mesh(new THREE.SphereGeometry(0.05, 12, 10).translate(1.68, 1.47, 0), eye);
  for (const side of [-1, 1]) {
    mesh(new THREE.ConeGeometry(0.14, 0.46, 12).scale(0.55, 1, 1).rotateX(side * 0.34).translate(0.95, 1.99, side * 0.17), deep);
    mesh(new THREE.ConeGeometry(0.075, 0.28, 10).scale(0.5, 1, 1).rotateX(side * 0.34).translate(1.0, 1.95, side * 0.165), white);
    mesh(new THREE.SphereGeometry(0.042, 10, 8).translate(1.27, 1.66, side * 0.14), eye);
  }
  const tail = new THREE.Group();
  tail.position.set(-0.86, 1.08, 0);
  body.add(tail);
  furred(sweep([[0, 0, 0], [-0.5, -0.08, 0], [-1.1, -0.1, 0]], [0.12, 0.38, 0.3]), red, 1000, 0.34, tail);
  furred(sweep([[-1.04, -0.1, 0], [-1.34, -0.04, 0], [-1.62, 0.1, 0]], [0.29, 0.18, 0.02]), white, 320, 0.26, tail);
  // Legs of two bones; where the foot stands decides how both bend
  const UPPER = 0.5, LOWER = 0.54, HIP = 0.98;
  const bone = (long, thick, thin, material) => new THREE.CylinderGeometry(thick, thin, long, 10).translate(0, -long / 2, 0);
  const legs = [];
  for (const [x, late] of [[0.56, 0], [-0.58, 0.5]]) for (const side of [-1, 1]) {
    const isHind = x < 0;
    const hip = new THREE.Group();
    hip.position.set(x, HIP, side * 0.19);
    mesh(bone(UPPER, isHind ? 0.17 : 0.13, 0.065), red, hip);
    mesh(new THREE.SphereGeometry(isHind ? 0.19 : 0.15, 14, 10).scale(1, 1.3, 0.7), red, hip);
    const knee = new THREE.Group();
    knee.position.y = -UPPER;
    mesh(bone(LOWER, 0.065, 0.04), sock, knee);
    const paw = mesh(new THREE.SphereGeometry(0.085, 12, 8).scale(1.5, 0.7, 1).translate(0.06, 0, 0), sock, knee);
    paw.position.y = -LOWER;
    hip.add(knee);
    body.add(hip);
    // The two legs across from each other move as one
    legs.push({hip, knee, paw, x, late: (late + (side > 0 ? 0.5 : 0)) % 1, isHind});
  }
  // `since`: seconds under way
  fox.walk = (since) => {
    // While a foot is down it goes back under the body exactly as fast as the body goes forward
    const stride = (FOX.speed * FOX.round * 0.5) / FOX.size;
    body.position.y = Math.cos((since / FOX.round) * Math.PI * 4) * 0.02;
    for (const leg of legs) {
      const share = (since / FOX.round + leg.late) % 1;
      const isDown = share < 0.5;
      const v = isDown ? share / 0.5 : (share - 0.5) / 0.5;
      const footX = isDown ? stride * (0.5 - v) : stride * (-0.5 + v * v * (3 - 2 * v));
      const footY = 0.06 + (isDown ? 0 : Math.sin(Math.PI * v) * 0.24);
      const dx = footX, dy = footY - HIP - body.position.y;
      const far = Math.min(UPPER + LOWER - 0.002, Math.hypot(dx, dy));
      const toFoot = Math.atan2(dx, -dy);
      const bendHip = Math.acos(clamp((UPPER ** 2 + far ** 2 - LOWER ** 2) / (2 * UPPER * far), -1, 1));
      const bendKnee = Math.PI - Math.acos(clamp((UPPER ** 2 + LOWER ** 2 - far ** 2) / (2 * UPPER * LOWER), -1, 1));
      // A hind knee points forward, a front one back
      const way = leg.isHind ? 1 : -1;
      leg.hip.rotation.z = toFoot + way * bendHip;
      leg.knee.rotation.z = -way * bendKnee;
      leg.paw.rotation.z = -(leg.hip.rotation.z + leg.knee.rotation.z) - (isDown ? 0 : Math.sin(Math.PI * v) * 0.5);
    }
    tail.rotation.z = Math.sin((since / FOX.round) * Math.PI * 2) * 0.1 - 0.04;
    tail.rotation.y = Math.sin((since / FOX.round) * Math.PI * 2 + 1) * 0.12;
  };
  return fox;
}

// Swifts: scythe wings that beat, each turned by its own way through the air
function buildSwifts(random, count = 90) {
  const wing = new THREE.BufferGeometry();
  wing.setAttribute("position", new THREE.Float32BufferAttribute([0.14, 0, 0, -0.04, 0, 0.55, -0.12, 0, 0, -0.04, 0, 0.55, -0.55, 0, 1.15, -0.12, 0.02, 0.45], 3));
  wing.computeVertexNormals();
  const dark = matte(0x14121c, 0.6, {side: THREE.DoubleSide});
  const body = new THREE.SphereGeometry(1, 10, 8).scale(0.34, 0.09, 0.09);
  const group = new THREE.Group();
  const bodies = new THREE.InstancedMesh(body, dark, count), lefts = new THREE.InstancedMesh(wing, dark, count), rights = new THREE.InstancedMesh(wing.clone().scale(1, 1, -1), dark, count);
  for (const mesh of [bodies, lefts, rights]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const seeds = Array.from({length: count}, () => [random() * 6.3, random(), random(), random()]);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), flap = new THREE.Quaternion(), ahead = V(0, 0, 0), at = V(0, 0, 0), one = V(1, 1, 1), X = V(1, 0, 0);
  const way = (t, [a, b, c, d], out) => out.set(Math.sin(t * (0.55 + b * 0.3) + a) * (9 + c * 8), Math.sin(t * 1.1 + a * 2) * 2.5 + d * 6, Math.cos(t * (0.55 + b * 0.3) + a) * (7 + d * 6));
  group.show = (t) => {
    seeds.forEach((seed, number) => {
      way(t, seed, at);
      way(t + 0.05, seed, ahead).sub(at).normalize();
      turn.setFromUnitVectors(X, ahead);
      bodies.setMatrixAt(number, matrix.compose(at, turn, one));
      const beat = Math.sin(t * 16 + seed[0] * 5) * 0.7;
      lefts.setMatrixAt(number, matrix.compose(at, flap.setFromAxisAngle(X, -beat).premultiply(turn), one));
      rights.setMatrixAt(number, matrix.compose(at, flap.setFromAxisAngle(X, beat).premultiply(turn), one));
    });
    for (const mesh of [bodies, lefts, rights]) mesh.instanceMatrix.needsUpdate = true;
  };
  return group;
}

// A snail with a banded shell, on a rusty bolt
function buildSnail() {
  const group = new THREE.Group();
  const rust = matte(0x8a4418, 0.6, {metalness: 0.6}), skin = matte(0xc8b48c, 0.3), shell = matte(0xd07820, 0.25), band = matte(0x4a2010, 0.3);
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 6).translate(0, 0.22, 0), rust);
  add(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 14).translate(0, 0.62, 0), rust);
  const creature = new THREE.Group();
  group.add(creature);
  const soft = new THREE.Mesh(sweep([[-0.7, 0.93, 0], [-0.2, 0.98, 0], [0.4, 1, 0], [0.72, 1.18, 0]], [0.03, 0.14, 0.15, 0.1]), skin);
  creature.add(soft);
  // The shell: a tube wound in a shrinking spiral
  const coil = Array.from({length: 60}, (_, number) => {
    const s = number / 59, a = s * Math.PI * 5, r = 0.42 * (1 - s * 0.85);
    return [-0.14 + Math.cos(a) * r, 1.42 + Math.sin(a) * r, s * 0.16];
  });
  const whorl = new THREE.Mesh(sweep(coil, [0.2, 0.17, 0.13, 0.09, 0.05, 0.03], 16), shell);
  whorl.castShadow = true;
  creature.add(whorl, new THREE.Mesh(sweep(coil.map(([x, y, z]) => [x, y, z + 0.14]), [0.085, 0.07, 0.05, 0.035, 0.02, 0.01], 8), band));
  const horns = [];
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(sweep([[0, 0, 0], [0.14, 0.2, side * 0.08], [0.2, 0.42, side * 0.14]], [0.035, 0.022, 0.03], 8), skin);
    horn.position.set(0.7, 1.18, side * 0.04);
    creature.add(horn);
    horns.push(horn);
  }
  group.show = (t, beat) => {
    creature.position.x = Math.sin(t * 0.4) * 0.12;
    horns.forEach((horn, number) => horn.scale.setScalar(1 + beat * 0.3 + Math.sin(t * 3 + number * 2) * 0.08));
  };
  return group;
}

// A bus without glass, flowers in its seats, its front towards +x
function buildBus(random) {
  const bus = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({color: 0xd09418, roughness: 0.34, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12});
  const dark = matte(0x121116, 0.65), cream = matte(0xeee6d2, 0.3, {metalness: 0.3}), chrome = matte(0xd4d8dc, 0.18, {metalness: 1}), rust = matte(0x8a4a20, 0.75, {metalness: 0.3});
  const lamp = matte(0x403828, 0.3, {emissive: 0xfff0c8, emissiveIntensity: 1.4}), red = matte(0x300804, 0.3, {emissive: 0xff2410, emissiveIntensity: 1.2});
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    bus.add(mesh);
    return mesh;
  };
  const rounded = (path, x, y, wide, high, r) => path.moveTo(x + r, y).lineTo(x + wide - r, y).quadraticCurveTo(x + wide, y, x + wide, y + r).lineTo(x + wide, y + high - r)
    .quadraticCurveTo(x + wide, y + high, x + wide - r, y + high).lineTo(x + r, y + high).quadraticCurveTo(x, y + high, x, y + high - r).lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  // A side wall in one piece: arches over the wheels, rows of rounded windows cut out, a door in two leaves
  const wall = new THREE.Shape();
  wall.moveTo(-4.5, 0.8).lineTo(-3.85, 0.8).absarc(-3, 0.8, 0.86, Math.PI, 0, true);
  wall.lineTo(2.14, 0.8).absarc(3, 0.8, 0.86, Math.PI, 0, true);
  wall.lineTo(4.35, 0.8).quadraticCurveTo(4.62, 0.9, 4.6, 1.6).lineTo(4.42, 3.6).quadraticCurveTo(4.3, 4.05, 3.8, 4.08).lineTo(-4.1, 4.08).quadraticCurveTo(-4.55, 4.05, -4.55, 3.55).closePath();
  for (let number = 0; number < 6; number += 1) {
    const hole = new THREE.Path();
    rounded(hole, -4.2 + number * 1.36, 2.35, 1.14, 1.3, 0.22);
    wall.holes.push(hole);
  }
  for (const z of [-1.5, 1.38]) add(new THREE.ExtrudeGeometry(wall, {depth: 0.12, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, curveSegments: 16}).translate(0, 0, z), paint);
  // A cream band and a chrome strip along each side, and rust that has begun at the sills
  for (const z of [-1.56, 1.56]) {
    add(new THREE.BoxGeometry(8.6, 0.22, 0.04).translate(0, 2.08, z), cream);
    add(new THREE.BoxGeometry(8.9, 0.07, 0.05).translate(0, 1.72, z), chrome);
    for (let number = 0; number < 14; number += 1) add(new THREE.SphereGeometry(0.1 + random() * 0.14, 8, 6).scale(1.6, 0.6, 0.12).translate((random() - 0.5) * 3.4, 0.92 + random() * 0.1, z), rust);
  }
  add(new THREE.CylinderGeometry(1.5, 1.5, 8.5, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.34, 1).translate(-0.1, 4.05, 0), cream);
  add(new THREE.BoxGeometry(8.9, 0.14, 2.9).translate(0, 0.95, 0), dark);
  for (const [x, lean] of [[4.5, 0.09], [-4.5, -0.02]]) {
    add(new THREE.BoxGeometry(0.12, 1.4, 2.9).translate(x + 0.02, 1.55, 0), paint);
    add(new THREE.BoxGeometry(0.12, 0.24, 2.9).translate(x - lean, 3.82, 0), paint);
    for (const z of [-1.42, 0, 1.42]) add(new THREE.BoxGeometry(0.1, 1.6, 0.12).translate(x - lean * 0.4, 3, z), paint);
    add(new THREE.BoxGeometry(0.3, 0.24, 3.1).translate(x + Math.sign(x) * 0.12, 0.92, 0), chrome);
  }
  add(new THREE.BoxGeometry(0.06, 0.3, 1.5).translate(4.5, 3.86, 0), lamp);
  for (const z of [-0.95, 0.95]) {
    add(new THREE.SphereGeometry(0.2, 14, 10).translate(4.62, 1.38, z), lamp);
    add(new THREE.BoxGeometry(0.06, 0.3, 0.24).translate(-4.6, 1.4, z), red);
  }
  for (let number = 0; number < 6; number += 1) for (const z of [-0.8, 0.8]) {
    add(new THREE.BoxGeometry(0.62, 0.14, 0.9).translate(-3.6 + number * 1.3, 1.7, z), rust);
    add(new THREE.BoxGeometry(0.14, 1.1, 0.9).translate(-3.95 + number * 1.3, 2.2, z), rust);
  }
  for (const x of [-3, 3]) for (const z of [-1.34, 1.34]) {
    add(new THREE.TorusGeometry(0.55, 0.22, 14, 30).translate(x, 0.77, z), dark);
    add(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 24).rotateX(Math.PI / 2).translate(x, 0.77, z), chrome);
    add(new THREE.SphereGeometry(0.17, 12, 8).translate(x, 0.77, z + Math.sign(z) * 0.14), rust);
  }
  const count = 90;
  const leaves = new THREE.InstancedMesh(buildClump(random, 16), matte(0x3c7a14, 0.6, {side: THREE.DoubleSide, emissive: 0x0a1c02}), count);
  const blooms = new THREE.InstancedMesh(buildBlossom(), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.45, side: THREE.DoubleSide, emissive: 0x200810}), count);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), colour = new THREE.Color();
  for (let number = 0; number < count; number += 1) {
    const at = V((random() - 0.5) * 8.4, 2.3 + random() * 0.9, (random() - 0.5) * 3);
    leaves.setMatrixAt(number, matrix.compose(at, turn.setFromEuler(euler.set(random() - 0.5, random() * 6, 0)), V(1, 1, 1).multiplyScalar(0.7 + random() * 0.8)));
    blooms.setMatrixAt(number, matrix.compose(at.add(V(0, 0.4, (random() - 0.5) * 0.5)), turn.setFromEuler(euler.set(-1.2 + random() * 0.9, random() * 6, 0, "YXZ")), V(1, 1, 1).multiplyScalar(0.35 + random() * 0.4)));
    blooms.setColorAt(number, colour.setHSL([0.92, 0.08, 0.77, 0.99][number % 4], 0.95, 0.55));
  }
  bus.add(leaves, blooms);
  return bus;
}

export function buildGuests(random) {
  const group = new THREE.Group();
  const fox = buildFox(random), swifts = buildSwifts(random), snail = buildSnail(), bus = buildBus(random);
  fox.scale.setScalar(FOX.size);
  group.add(fox, swifts, snail, bus);
  // `name`: who is here now; `since` the seconds of the view
  group.show = (t, name, {since = 0, beat = 0, at = V(0, 0, 0)} = {}) => {
    fox.visible = name === "fox";
    swifts.visible = name === "swifts";
    snail.visible = name === "snail";
    bus.visible = name === "bus";
    if (fox.visible) {
      fox.walk(since);
      fox.position.set(at.x - 7 + since * FOX.speed, at.y, at.z);
    }
    if (swifts.visible) {
      swifts.show(t);
      swifts.position.copy(at);
    }
    if (snail.visible) {
      snail.position.copy(at);
      snail.show(t, beat);
    }
    if (bus.visible) {
      bus.position.copy(at);
      bus.rotation.y = 1.05;
    }
  };
  return group;
}

// The name in raised letters on a slab of board-marked concrete, moss in them and round them
export function buildNameWall({stone, random}) {
  const GLYPHS = {P: ["1111.", "1...1", "1...1", "1111.", "1....", "1....", "1...."], J: ["..111", "...1.", "...1.", "...1.", "...1.", "1..1.", ".11.."],
                  A: [".111.", "1...1", "1...1", "11111", "1...1", "1...1", "1...1"], B: ["1111.", "1...1", "1...1", "1111.", "1...1", "1...1", "1111."],
                  S: [".1111", "1....", "1....", ".111.", "....1", "....1", "1111."], I: ["111", ".1.", ".1.", ".1.", ".1.", ".1.", "111"]};
  const group = new THREE.Group();
  const wall = stone.make("wall", {tone: 0x8c867e, scale: 8, depth: 1.4});
  const raised = stone.make("slab", {tone: 0xffffff, scale: 2.5, depth: 0.6, moss: 0.3});
  raised.userData.uniforms.mossReach.value = 100;
  const CELL = 0.17;
  const width = 36 * CELL;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, 2.6, 0.7), wall);
  slab.position.y = 1.5;
  slab.castShadow = slab.receiveShadow = true;
  group.add(slab);
  const block = new THREE.BoxGeometry(CELL * 1.04, CELL * 1.04, 0.16);
  const blocks = [];
  let column = 0;
  for (const letter of "PJ ABSI") {
    if (letter === " ") { column += 3; continue; }
    GLYPHS[letter].forEach((row, y) => [...row].forEach((dot, x) => {
      if (dot === "1") blocks.push(block.clone().translate((column + x) * CELL - width / 2 + CELL * 2, 2.1 - y * CELL, 0.42));
    }));
    column += GLYPHS[letter][0].length + 1;
  }
  for (const one of blocks) {
    const mesh = new THREE.Mesh(one, raised);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const tufts = new THREE.InstancedMesh(buildClump(random, 14), matte(0x4c7a10, 0.8, {side: THREE.DoubleSide}), 40);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler();
  for (let number = 0; number < 40; number += 1) {
    const onTop = number < 18;
    tufts.setMatrixAt(number, matrix.compose(V((random() - 0.5) * (width + 1.2), onTop ? 2.82 : 0.12, onTop ? (random() - 0.5) * 0.5 : 0.45), turn.setFromEuler(euler.set(0, random() * 6, 0)), V(1, 1, 1).multiplyScalar(0.25 + random() * (onTop ? 0.35 : 0.7))));
  }
  group.add(tufts);
  // A low warm lamp before the wall, so the letters throw their shadows at any hour
  const lamp = new THREE.PointLight(0xffc890, 26, 9, 1.4);
  lamp.position.set(-2.2, 3.4, 2.4);
  group.add(lamp);
  return group;
}
