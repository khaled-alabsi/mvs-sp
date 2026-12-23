// What shows how large the giants are: pine woods as fine as fur, villages with their lamps, a road with one car, a lighthouse, a train on a
// viaduct, birds, and the guests: an eagle, goats, a forgotten kite, a red tent. And the two stones: the boundary stone and the one with a hand.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {air, airy} from "./mountains-stone.js";
import {noise3} from "./mountains-rock.js";
import {landHigh} from "./mountains-world.js";
import {clamp, mix} from "./song.js";

const tinted = (shape, tint) => {
  const own = shape.index ? shape.toNonIndexed() : shape;
  const value = new THREE.Color(tint);
  const list = new Float32Array(own.attributes.position.count * 3);
  for (let index = 0; index < list.length; index += 3) list.set([value.r, value.g, value.b], index);
  own.setAttribute("color", new THREE.BufferAttribute(list, 3));
  own.deleteAttribute("uv");
  return own;
};
const painted = (parts, more = {}) => airy(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.9, ...more}), null, "painted");

// A pine: tiers of ragged boughs round a stem
export function pineShape() {
  const parts = [tinted(new THREE.CylinderGeometry(0.035, 0.06, 0.35, 5).translate(0, 0.17, 0), 0x3a2a1e)];
  for (let tier = 0; tier < 4; tier += 1) {
    const cone = new THREE.ConeGeometry(0.34 - tier * 0.065, 0.36, 9, 1, true).translate(0, 0.34 + tier * 0.19, 0);
    const spot = cone.attributes.position;
    for (let index = 0; index < spot.count; index += 1) {
      if (spot.getY(index) > 0.34 + tier * 0.19) continue;
      const ragged = index % 2 ? 1.18 : 0.72;
      spot.setXYZ(index, spot.getX(index) * ragged, spot.getY(index) - (ragged - 1) * 0.12, spot.getZ(index) * ragged);
    }
    parts.push(tinted(cone, tier % 2 ? 0x24392b : 0x1d3024));
  }
  const shape = mergeGeometries(parts);
  shape.computeVertexNormals();
  return shape;
}

export function buildWoods(random, material, count) {
  const mesh = new THREE.InstancedMesh(pineShape(), material, count);
  mesh.frustumCulled = false;
  const at = new THREE.Object3D();
  let placed = 0;
  for (let tries = 0; placed < count && tries < count * 30; tries += 1) {
    const x = (random() - 0.5) * 230, z = -70 + random() * 126;
    if (noise3(x * 0.075 + 12, 3, z * 0.075) < 0.52) continue;
    if (Math.abs(x - 6) < 7 && z > 26) continue;                    // the street and the houses
    if (Math.abs(z - 49) < 2 || (Math.abs(z - 31) < 3 && x > 24 && x < 84)) continue;    // the road and the viaduct
    if (Math.abs(x) < 26 && Math.abs(z) < 14) continue;             // under the middle giant
    if (x > -28 && x < 2 && z > 30) continue;                       // before the cliff with the name
    if (Math.hypot(x - 23, z - 50) < 10) continue;                  // round the carved stones of the hand
    if (Math.hypot(x + 40, z - 49) < 9 ||Math.hypot(x + 66, z - 34) < 13) continue;    // the tent, the goats' rock
    const high = landHigh(x, z);
    if (high < 0.3 || high > 17) continue;
    at.position.set(x, high - 0.05, z);
    at.rotation.set(0, random() * 6, 0);
    at.scale.setScalar(0.65 + random() * 0.85);
    at.updateMatrix();
    mesh.setMatrixAt(placed, at.matrix);
    placed += 1;
  }
  mesh.count = placed;
  mesh.receiveShadow = true;
  return mesh;
}

// Pines that grow on a giant: they ride on its surface as it moves
export function buildSlopeWoods(random, material, giant, count) {
  const {position, normal} = giant.geometry.attributes;
  const chosen = [];
  for (let tries = 0; chosen.length < count && tries < count * 60; tries += 1) {
    const index = Math.floor(random() * position.count);
    if (normal.getY(index) < 0.45 || position.getY(index) > 30 || position.getY(index) < -1) continue;
    if (noise3(position.getX(index) * 0.22, position.getY(index) * 0.22, position.getZ(index) * 0.22) < 0.45) continue;
    chosen.push([index, 0.5 + random() * 0.6]);
  }
  const mesh = new THREE.InstancedMesh(pineShape(), material, chosen.length);
  mesh.frustumCulled = false;
  const at = new THREE.Object3D();
  const way = new THREE.Vector3();
  // `slide`: 0 to 1, how far every second tree has slid down and been lost as its giant gets up
  return {mesh, show(size = 1, slide = 0) {
    chosen.forEach(([index, scale], number) => {
      giant.placeOf(index, at.position, way);
      const falls = number % 2 ? slide : 0;
      at.position.addScaledVector(way, falls * 3 * scale);
      at.position.y -= falls * falls * 14 * scale;
      at.rotation.set(falls * 1.6 * way.z, 0, -falls * 1.6 * way.x);
      at.scale.setScalar(scale * size * (1 - falls) * clamp((way.y - 0.15) * 3));       // where the slope turns into a cliff, the wood is lost
      at.updateMatrix();
      mesh.setMatrixAt(number, at.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }};
}

function glowTexture() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 64, height: 64});
  const pen = canvas.getContext("2d");
  const shade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, value] of [[0, 1], [0.18, 0.75], [0.45, 0.18], [1, 0]]) shade.addColorStop(at, `rgba(255,255,255,${value})`);
  pen.fillStyle = shade;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
const GLOW = glowTexture();
export const buildGlow = (tint, size) => {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: GLOW, color: tint, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true}));
  sprite.scale.setScalar(size);
  return sprite;
};

// Small lamps far and near, each with its own brightness
export function buildLamps(spots, size) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(spots.flatMap(({x, y, z}) => [x, y, z])), 3));
  const shine = new THREE.BufferAttribute(new Float32Array(spots.length).fill(1), 1);
  geometry.setAttribute("aShine", shine);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {size: {value: size}, tall: {value: 540}},
    vertexShader: `attribute float aShine; uniform float size, tall; varying float vShine;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen;
        vShine = aShine; gl_PointSize = clamp(size * tall / -seen.z, 2.0, 40.0) * (0.6 + aShine * 0.4);
      }`,
    fragmentShader: `varying float vShine;
      void main() { float far = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vec3(1.0, 0.68, 0.3) * vShine * (smoothstep(0.42, 0.1, far) * 2.2 + pow(max(1.0 - far, 0.0), 2.0) * 0.7), 1.0); }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.userData.shine = shine;
  return points;
}

function house(random) {
  const wide = 0.62 + random() * 0.4, high = 0.45 + random() * 0.28, deep = 0.55 + random() * 0.3;
  const wall = [0x8d8478, 0x74655a, 0x9a8a70, 0x6e6a68][Math.floor(random() * 4)];
  const roof = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0.5, 0);
  roof.scale(wide * 1.12, high * 0.45, deep * 0.66);
  return [tinted(new THREE.BoxGeometry(wide, high, deep).translate(0, high / 2, 0), wall), tinted(roof.translate(0, high - 0.02, 0), random() < 0.5 ? 0x4a2e28 : 0x2f3440),
    tinted(new THREE.BoxGeometry(0.09, 0.3, 0.09).translate(wide * 0.26, high + 0.3, 0), 0x55504c)];
}

// A street of houses that runs up from the shore, and hamlets on the slopes. Its lit windows are the second equalizer
export function buildVillage(random) {
  const parts = [];
  const lamps = [];
  const lit = [];
  const caps = [];
  const add = (x, z, turn, size) => {
    const high = landHigh(x, z);
    if (high < 0.2) return;
    const built = house(random);
    const cap = built[1].clone().translate(0, 0.035, 0);              // the snow on the roof, shown where it snows
    caps.push(tinted(cap, 0xdfe8f6).scale(size, size, size).rotateY(turn).translate(x, high - 0.08, z));
    for (const part of built) parts.push(part.scale(size, size, size).rotateY(turn).translate(x, high - 0.08, z));
    // on the front wall: two lit windows with their crossbars and a door
    const front = 0.45 * size + 0.02;
    const onWall = (width, height, dx, dy, out) => new THREE.PlaneGeometry(width * size, height * size).translate(dx * size, dy * size, front + out).rotateY(turn).translate(x, high - 0.08, z);
    for (const dx of [-0.2, 0.2]) {
      parts.push(tinted(onWall(0.19, 0.19, dx, 0.3, 0.005), 0x2a201a));
      lit.push(tinted(onWall(0.14, 0.14, dx, 0.3, 0.012), 0xffffff));
      parts.push(tinted(onWall(0.016, 0.14, dx, 0.3, 0.018), 0x2a201a), tinted(onWall(0.14, 0.016, dx, 0.3, 0.018), 0x2a201a));
    }
    parts.push(tinted(onWall(0.12, 0.22, 0, 0.11, 0.006), 0x33231a));
    // timbers: the two corners and the beam under the roof, a stone step before the door
    for (const dx of [-0.34, 0.34]) parts.push(tinted(onWall(0.035, 0.46, dx, 0.23, 0.01), 0x2c1f16));
    parts.push(tinted(onWall(0.72, 0.035, 0, 0.45, 0.014), 0x2c1f16), tinted(onWall(0.72, 0.06, 0, 0.035, 0.014), 0x4a4642));
    const forward = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
    for (let n = 0; n < 2; n += 1) {
      const side = (n - 0.5) * 0.36 * size;
      lamps.push({x: x + forward.x * 0.46 * size + forward.z * side, y: high + 0.2 * size, z: z + forward.z * 0.46 * size - forward.x * side});
    }
  };
  for (let z = 52; z > 26; z -= 1.35) for (const side of [-1, 1]) add(6 + side * (1.75 + random() * 0.4) + Math.sin(z * 0.2) * 0.8, z + random() * 0.4, -side * Math.PI / 2, 1);
  for (const [cx, cz, many] of [[-28, 38, 16], [34, 45, 12], [-48, 20, 9], [52, 4, 8], [-20, 24, 6]]) {
    for (let n = 0; n < many; n += 1) add(cx + (random() - 0.5) * 11, cz + (random() - 0.5) * 7, (random() - 0.5) * 1.4, 0.8);
  }
  const houses = new THREE.Mesh(mergeGeometries(parts), painted());
  houses.castShadow = houses.receiveShadow = true;
  // Street lamps and the lane between the houses
  const lane = [];
  // the paved street: one ribbon that lies on the ground, with kerbs
  const spots = [], uvs = [], faces = [];
  const rows = 160;
  for (let row = 0; row <= rows; row += 1) {
    const z = 62 - row * 37 / rows, x = 6 + Math.sin(z * 0.2) * 0.8;
    for (let across = 0; across <= 4; across += 1) {
      const px = x + (across / 4 - 0.5) * 2.1;
      spots.push(px, Math.max(landHigh(px, z), 0.2) + 0.07 - Math.abs(across - 2) * 0.008, z);
      uvs.push(across / 4 * 1.4, row * 37 / rows / 1.5);
      if (across < 4 && row < rows) {
        const a = row * 5 + across;
        faces.push(a, a + 1, a + 5, a + 1, a + 6, a + 5);
      }
    }
    if (row % 5 === 0) for (const side of [-1, 1]) {
      const high = Math.max(landHigh(x + side * 1.1, z), 0.2);
      if (side > 0 && row % 20 === 0) {
        lane.push(tinted(new THREE.CylinderGeometry(0.025, 0.035, 0.85, 5).translate(x - 1.1, high + 0.42, z), 0x2a2a2e));
        lamps.push({x: x - 1.1, y: high + 0.9, z});
      }
      lane.push(tinted(new THREE.BoxGeometry(0.14, 0.14, 0.9).translate(x + side * 1.1, high + 0.05, z), 0x6a655e));
    }
  }
  const paving = new THREE.BufferGeometry();
  paving.setAttribute("position", new THREE.BufferAttribute(new Float32Array(spots), 3));
  paving.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  paving.setIndex(faces);
  paving.computeVertexNormals();
  const street = new THREE.Mesh(paving, airy(new THREE.MeshStandardMaterial({map: cobbles(random), roughness: 0.75, side: THREE.DoubleSide}), null, "paving"));
  const posts = new THREE.Mesh(mergeGeometries(lane), painted());
  street.receiveShadow = posts.receiveShadow = true;
  const group = new THREE.Group();
  const windows = new THREE.Mesh(mergeGeometries(lit), new THREE.MeshBasicMaterial({color: new THREE.Color(1.7, 1.02, 0.42)}));
  const snow = new THREE.Mesh(mergeGeometries(caps), painted());
  snow.receiveShadow = true;
  group.add(houses, street, posts, windows, snow);
  return {group, lamps, windows, snow};
}

// The road along the coast and the one car on it
export function buildRoad() {
  const group = new THREE.Group();
  const way = (x) => new THREE.Vector3(x, Math.max(landHigh(x, 49 + Math.sin(x * 0.06) * 1.6), 0.2) + 0.12, 49 + Math.sin(x * 0.06) * 1.6);
  const parts = [];
  for (let x = -90; x < 90; x += 1.1) {
    const from = way(x), to = way(x + 1.1);
    const piece = new THREE.BoxGeometry(from.distanceTo(to) + 0.1, 0.1, 0.8);
    piece.rotateZ(Math.atan2(to.y - from.y, to.x - from.x)).rotateY(Math.atan2(from.z - to.z, to.x - from.x));
    parts.push(tinted(piece.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2), 0x3c3c40));
  }
  group.add(new THREE.Mesh(mergeGeometries(parts), painted()));
  const car = new THREE.Group();
  car.add(new THREE.Mesh(mergeGeometries([tinted(new THREE.BoxGeometry(0.55, 0.14, 0.26).translate(0, 0.14, 0), 0x7a2a22), tinted(new THREE.BoxGeometry(0.28, 0.12, 0.24).translate(-0.05, 0.27, 0), 0x7a2a22),
    tinted(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8).rotateX(Math.PI / 2).translate(0.17, 0.08, 0), 0x111111), tinted(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8).rotateX(Math.PI / 2).translate(-0.17, 0.08, 0), 0x111111)]), painted()));
  for (const side of [-1, 1]) {
    const lamp = buildGlow(0xfff0c8, 0.55);
    lamp.position.set(0.3, 0.16, side * 0.09);
    car.add(lamp);
  }
  const beam = buildGlow(0x9a8a60, 2.2);
  beam.position.set(1.4, 0.1, 0);
  const tail = buildGlow(0xff2a20, 0.4);
  tail.position.set(-0.3, 0.16, 0);
  car.add(beam, tail);
  group.add(car);
  return {group, show(t) {
    const x = -55 + ((t * 2.3) % 130);
    const next = way(x + 0.3);
    car.position.copy(way(x));
    car.rotation.set(0, Math.atan2(car.position.z - next.z, next.x - car.position.x), 0);
  }};
}

export function buildLighthouse() {
  const group = new THREE.Group();
  const parts = [tinted(new THREE.CylinderGeometry(1.6, 2.1, 0.7, 9).translate(0, 0.35, 0), 0x4a4a4c)];
  for (let n = 0; n < 5; n += 1) parts.push(tinted(new THREE.CylinderGeometry(0.72 - n * 0.065, 0.79 - n * 0.065, 0.9, 14).translate(0, 1.15 + n * 0.9, 0), n % 2 ? 0x8a3028 : 0xbab4a8));
  parts.push(tinted(new THREE.CylinderGeometry(0.66, 0.66, 0.1, 14).translate(0, 5.25, 0), 0x2a2c30), tinted(new THREE.ConeGeometry(0.45, 0.55, 12).translate(0, 6.2, 0), 0x3a2a26));
  for (let n = 0; n < 8; n += 1) parts.push(tinted(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 4).translate(Math.cos(n * 0.785) * 0.34, 5.62, Math.sin(n * 0.785) * 0.34), 0x222222));
  const tower = new THREE.Mesh(mergeGeometries(parts), painted());
  tower.castShadow = true;
  const lamp = buildGlow(0xffe2a0, 4.5);
  lamp.position.y = 5.65;
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec3 at, side, look; void main() { at = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); side = normalMatrix * normal; look = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "varying vec3 at, side, look; void main() { float face = abs(dot(normalize(side), normalize(look))); gl_FragColor = vec4(vec3(1.0, 0.86, 0.55) * pow(face, 2.0) * pow(1.0 - at.z / 30.0, 1.6) * 0.3, 1.0); }",
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 0.2, 30, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, 15), beamMaterial);
  beam.position.y = 5.65;
  group.add(tower, lamp, beam);
  group.position.set(-56, landHigh(-56, 60) - 0.2, 60);
  return {group, show(t) { beam.rotation.y = t * 0.7; }};
}

export function buildViaduct() {
  const group = new THREE.Group();
  const parts = [];
  const deck = 6.6, z = 31;
  for (let x = 24; x <= 84; x += 5) {
    const foot = landHigh(x, z) - 0.5;
    parts.push(tinted(new THREE.CylinderGeometry(0.42, 0.62, Math.max(deck - foot, 0.5), 4).rotateY(Math.PI / 4).translate(x, (deck + foot) / 2, z), 0x776c62));
    if (x < 84) {
      const arch = new THREE.TorusGeometry(2.1, 0.32, 4, 14, Math.PI).translate(x + 2.5, deck - 2.5, z);
      parts.push(tinted(arch, 0x6c625a));
    }
  }
  parts.push(tinted(new THREE.BoxGeometry(61, 0.6, 1.4).translate(54, deck, z), 0x7d7268));
  for (let x = 24; x <= 84; x += 0.9) parts.push(tinted(new THREE.BoxGeometry(0.14, 0.34, 0.14).translate(x, deck + 0.45, z + 0.62), 0x5a524c));
  const bridge = new THREE.Mesh(mergeGeometries(parts), painted());
  bridge.castShadow = bridge.receiveShadow = true;
  group.add(bridge);
  const cars = Array.from({length: 7}, (_, number) => {
    const car = new THREE.Group();
    car.add(new THREE.Mesh(mergeGeometries([tinted(new THREE.BoxGeometry(2.3, 0.62, 0.7).translate(0, 0.62, 0), number ? 0x25403c : 0x2a2a2e),
      tinted(new THREE.CylinderGeometry(0.36, 0.36, 2.3, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0.92, 0), 0x1c2224)]), painted()));
    group.add(car);
    return car;
  });
  const windows = buildLamps(Array.from({length: 36}, (_, n) => ({x: -(Math.floor(n / 6) + 1) * 2.55 + (n % 6) * 0.34 - 0.85, y: 0.66, z: 0.39})), 0.17);
  const head = buildGlow(0xfff0c0, 1.5);
  group.add(windows, head);
  return {group, show(t) {
    const front = 24 + ((t * 4.2 + 30) % 80);
    cars.forEach((car, number) => {
      const x = front - number * 2.55;
      car.position.set(x, deck + 0.1, z);
      car.visible = x > 24 && x < 84;
    });
    windows.position.set(front, deck + 0.1, z);
    windows.visible = front > 40 && front < 84;
    head.position.set(front + 1.3, deck + 0.8, z);
    head.visible = front > 24 && front < 84;
  }};
}

// Birds, far too small to be anything but far: two wings that beat
export function buildFlock(count, material, random, span = 0.5) {
  const wing = (side) => {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0.12 * span, side * span, 0.02 * span, -0.08 * span, 0, 0, -0.16 * span]), 3));
    shape.computeVertexNormals();
    return new THREE.InstancedMesh(shape, material, count);
  };
  const wings = [wing(-1), wing(1)];
  const group = new THREE.Group();
  group.add(...wings);
  for (const mesh of wings) mesh.frustumCulled = false;
  const own = Array.from({length: count}, () => [random() - 0.5, random() - 0.5, random() - 0.5, random(), 0.7 + random() * 0.6]);
  const at = new THREE.Object3D();
  return {group, show(t, {x, y, z, wide, burst = 1, turn = 0.25, size = 1}) {
    own.forEach(([px, py, pz, phase, scale], number) => {
      const round = t * turn * scale + phase * 6.28;
      at.position.set(x + (Math.cos(round) * (0.4 + Math.abs(px)) + px) * wide * burst, y + py * wide * 0.5 * burst + Math.sin(round * 2.3) * 0.6, z + (Math.sin(round) * (0.4 + Math.abs(pz)) + pz) * wide * 0.6 * burst);
      const beat = Math.sin(t * 8.5 * scale + phase * 9);
      wings.forEach((mesh, side) => {
        at.rotation.set(0, Math.atan2(-Math.sin(round), Math.cos(round) * 0.6), (side ? 1 : -1) * beat * 0.6, "YXZ");
        at.scale.setScalar(scale * size);
        at.updateMatrix();
        mesh.setMatrixAt(number, at.matrix);
      });
    });
    for (const mesh of wings) mesh.instanceMatrix.needsUpdate = true;
  }};
}

export function buildEagle(material) {
  const group = new THREE.Group();
  // one feather: a long blade from `x, z`, pointing `turn` away from straight out to the right
  const feather = (x, z, turn, long, wide, high, tint) => {
    const blade = new THREE.Shape([[0, -wide * 0.35], [long * 0.45, -wide * 0.55], [long * 0.85, -wide * 0.4], [long, 0], [long * 0.85, wide * 0.3], [long * 0.4, wide * 0.5], [0, wide * 0.4]]
      .map(([a, b]) => new THREE.Vector2(a, b)));
    return tinted(new THREE.ShapeGeometry(blade).rotateX(Math.PI / 2).rotateY(turn).translate(x, high, z), tint);
  };
  // body, a neck that runs into a narrow flat head, a hooked beak, and a fan of seven tail feathers
  const body = [tinted(new THREE.SphereGeometry(0.28, 12, 9).scale(0.68, 0.6, 2.1), 0x2a1c12), tinted(new THREE.CylinderGeometry(0.075, 0.15, 0.42, 9).rotateX(Math.PI / 2).translate(0, 0.05, 0.62), 0x4a321c),
    tinted(new THREE.SphereGeometry(0.1, 9, 7).scale(0.85, 0.75, 1.35).translate(0, 0.07, 0.87), 0x6a4a24),
    tinted(new THREE.ConeGeometry(0.045, 0.17, 7).rotateX(Math.PI / 2 + 0.25).translate(0, 0.055, 1.05), 0x8a6a24), tinted(new THREE.ConeGeometry(0.022, 0.08, 5).rotateX(Math.PI).translate(0, 0.005, 1.11), 0x2c2012)];
  for (let n = -3; n <= 3; n += 1) body.push(feather(n * 0.04, -0.45, Math.PI / 2 + n * 0.17, 0.62 - Math.abs(n) * 0.03, 0.17, 0.02 - Math.abs(n) * 0.006, n % 2 ? 0x241810 : 0x35251a));
  group.add(new THREE.Mesh(mergeGeometries(body), material));
  const wings = [-1, 1].map((side) => {
    const parts = [];
    for (let n = 0; n < 11; n += 1) parts.push(feather(0.08 + n * 0.135, 0.1 - n * 0.004, 1.5 - n * 0.045, 0.62, 0.2, -0.012 - n * 0.002, n % 2 ? 0x2c1d12 : 0x3a2819));     // the long row behind
    for (let n = 0; n < 7; n += 1) parts.push(feather(1.45 + n * 0.035, 0.27 - n * 0.075, 0.02 + n * 0.19, 1.0 - n * 0.045, 0.14, -n * 0.004, 0x1c130c));             // the fingers at the tip
    for (let n = 0; n < 9; n += 1) parts.push(feather(0.08 + n * 0.165, 0.17, 1.3 - n * 0.05, 0.38, 0.22, 0.014, n % 2 ? 0x4a3420 : 0x553c24));                          // the short row over it
    const front = new THREE.Shape([[0, 0.36], [0.7, 0.45], [1.5, 0.36], [1.55, 0.14], [0.8, 0.16], [0, 0.06]].map(([x, z]) => new THREE.Vector2(x, z)));
    parts.push(tinted(new THREE.ShapeGeometry(front).rotateX(Math.PI / 2).translate(0, 0.03, 0), 0x3c2a19));
    const shape = mergeGeometries(parts);
    shape.scale(side, 1, 1);
    const wing = new THREE.Mesh(shape, material);
    group.add(wing);
    return wing;
  });
  return {group, show(t) { wings.forEach((wing, n) => { wing.rotation.z = (n ? 1 : -1) * (0.12 + Math.sin(t * 2.2) * 0.2 * clamp(Math.sin(t * 0.7) * 2)); }); }};
}

export function goatShape() {
  const coat = 0x2a231d, shag = 0x362c23, dark = 0x17120e;
  const parts = [tinted(new THREE.SphereGeometry(0.27, 12, 9).scale(1.5, 0.95, 0.75).translate(0, 0.62, 0), coat),
    tinted(new THREE.SphereGeometry(0.24, 10, 8).scale(0.9, 1.15, 0.8).translate(0.22, 0.66, 0), shag),                  // the deep chest and the hump over it
    tinted(new THREE.CylinderGeometry(0.075, 0.14, 0.4, 7).rotateZ(-0.6).translate(0.45, 0.84, 0), coat),
    tinted(new THREE.CylinderGeometry(0.05, 0.1, 0.3, 7).rotateZ(-2.05).translate(0.66, 0.97, 0), coat),                  // a long face that slopes down
    tinted(new THREE.ConeGeometry(0.045, 0.2, 5).rotateX(Math.PI).translate(0.68, 0.8, 0), shag),                          // the beard
    tinted(new THREE.ConeGeometry(0.035, 0.17, 5).rotateZ(1.1).translate(-0.44, 0.74, 0), coat)];
  // shag that hangs under the belly and the neck in points
  for (let n = 0; n < 9; n += 1) parts.push(tinted(new THREE.ConeGeometry(0.05, 0.16 + (n % 3) * 0.04, 4).rotateX(Math.PI).translate(-0.3 + n * 0.08, 0.4 - (n % 2) * 0.02, (n % 3 - 1) * 0.09), shag));
  for (const [x, z, lean] of [[-0.3, -0.13, 0.18], [-0.24, 0.13, -0.05], [0.27, -0.13, -0.08], [0.34, 0.13, 0.16]]) {
    parts.push(tinted(new THREE.CylinderGeometry(0.065, 0.035, 0.3, 6).rotateZ(lean).translate(x, 0.42, z), coat), tinted(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 5).translate(x + lean * 0.14, 0.15, z), dark));
  }
  for (const z of [-0.06, 0.06]) {
    parts.push(tinted(new THREE.TorusGeometry(0.26, 0.032, 5, 14, 2.7).rotateZ(0.55).rotateX(z * 2.2).translate(0.36, 0.98, z), dark));      // horns swept far back
    parts.push(tinted(new THREE.ConeGeometry(0.028, 0.12, 4).rotateZ(-0.3).rotateX(z * 6).translate(0.56, 1.11, z * 1.7), coat));           // ears
  }
  const shape = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));
  shape.computeVertexNormals();
  return shape;
}

export function buildTent() {
  const cloth = airy(new THREE.MeshStandardMaterial({color: 0xc42a1c, roughness: 0.75, emissive: 0x3a0805, side: THREE.DoubleSide}), null, "tent");
  const shape = new THREE.SphereGeometry(0.75, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.25, 0.85, 0.9);
  const tent = new THREE.Mesh(shape, cloth);
  tent.material.flatShading = true;
  const lamp = buildGlow(0xffb060, 1.2);
  lamp.position.set(0.5, 0.3, 0.6);
  const group = new THREE.Group();
  group.add(tent, lamp);
  return group;
}

export function buildKite() {
  const group = new THREE.Group();
  const shape = new THREE.Shape([[0, 1], [0.6, 0.2], [0, -1.1], [-0.6, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)));
  const cloth = airy(new THREE.MeshStandardMaterial({color: 0xe8b23a, emissive: 0x4a300a, roughness: 0.7, side: THREE.DoubleSide}), null, "kite");
  const kite = new THREE.Mesh(new THREE.ShapeGeometry(shape), cloth);
  const points = new Float32Array(40 * 3);
  const string = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(points, 3)), new THREE.LineBasicMaterial({color: 0xcfd4dc}));
  const bows = Array.from({length: 6}, () => {
    const bow = new THREE.Mesh(new THREE.CircleGeometry(0.14, 3), cloth);
    group.add(bow);
    return bow;
  });
  group.add(kite, string);
  string.frustumCulled = false;
  return {group, show(t, from, to) {
    const x = to.x + Math.sin(t * 1.3) * 1.4, y = to.y + Math.sin(t * 2.1) * 0.8, z = to.z;
    kite.position.set(x, y, z);
    kite.rotation.set(0, 0, Math.sin(t * 1.7) * 0.35);
    for (let n = 0; n < 40; n += 1) {
      const share = n / 39;
      points.set([mix(from.x, x, share), mix(from.y, y, share) - Math.sin(share * Math.PI) * 1.8, mix(from.z, z, share)], n * 3);
    }
    string.geometry.attributes.position.needsUpdate = true;
    bows.forEach((bow, n) => {
      bow.position.set(x - (n + 1) * 0.32 + Math.sin(t * 5 + n) * 0.1, y - 1.1 - (n + 1) * 0.3 + Math.sin(t * 4 + n * 1.3) * 0.16, z);
      bow.rotation.z = t * 2 + n;
    });
  }};
}

// A rough block of stone
// `detail`: low for a block with sharp flat faces seen close, high for one that stands far off
export function boulderShape(seed, wide, high, deep, detail = 24) {
  const shape = new THREE.IcosahedronGeometry(1, detail);
  const spot = shape.attributes.position;
  const p = new THREE.Vector3();
  for (let index = 0; index < spot.count; index += 1) {
    p.fromBufferAttribute(spot, index);
    const square = (value) => Math.sign(value) * Math.abs(value) ** 0.6;
    const lump = 1 + (noise3(p.x * 1.6 + seed, p.y * 1.6, p.z * 1.6) - 0.5) * 0.42 + (noise3(p.x * 4.5 + seed, p.y * 4.5, p.z * 4.5) - 0.5) * 0.13 + (noise3(p.x * 14, p.y * 14 + seed, p.z * 14) - 0.5) * 0.035;
    spot.setXYZ(index, square(p.x) * wide * lump, square(p.y) * high * lump, square(p.z) * deep * lump);
  }
  shape.computeVertexNormals();
  shape.setAttribute("aOpen", new THREE.BufferAttribute(new Float32Array(spot.count).fill(0.9), 1));
  return shape;
}

function paint(width, height, draw) {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  draw(canvas.getContext("2d"));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A cliff that stands beside the road, long and high, with the artist's name cut deep into its face
export function buildNameCliff(stoneMaterial) {
  const group = new THREE.Group();
  const blocks = [[41, 7.4, 3.6, 1.8, 0, 2.6, 0], [13, 3.2, 4.6, 2.2, -7.6, 2.4, -0.6], [29, 3.6, 3, 2, 7.8, 1.6, -0.4], [7, 2.4, 2.2, 1.8, -3.5, 6, -1], [19, 3, 1.7, 1.6, 3.2, 6.2, -1.2],
    [3, 1.4, 0.8, 1.2, -5.5, 0.4, 2], [23, 0.9, 0.6, 0.8, 6, 0.3, 2.4], [31, 0.6, 0.45, 0.6, 1.5, 0.15, 2.8]].map(([seed, wide, high, deep, x, y, z]) => {
    const block = new THREE.Mesh(boulderShape(seed, wide, high, deep), stoneMaterial);
    block.position.set(x, y, z);
    block.castShadow = block.receiveShadow = true;
    group.add(block);
    return block;
  });
  group.updateMatrixWorld(true);
  const words = paint(1024, 256, (pen) => {
    pen.font = "bold 190px Georgia, serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    // the lit lower edge of the cut, the shadow under its upper edge, and the dark floor of the groove
    for (const [dx, dy, tint] of [[5, 7, "rgba(255,240,208,1)"], [-4, -5, "rgba(4,3,3,1)"], [0, 0, "rgba(26,19,15,1)"]]) {
      pen.fillStyle = tint;
      pen.fillText("PJ ABSI", 512 + dx, 128 + dy);
    }
  });
  // the letters lie on the face itself, each point of their sheet pushed back until it meets the rock
  const sheet = new THREE.PlaneGeometry(9.6, 2.4, 40, 12);
  const spot = sheet.attributes.position;
  const ray = new THREE.Raycaster();
  for (let index = 0; index < spot.count; index += 1) {
    ray.set(new THREE.Vector3(spot.getX(index), spot.getY(index) + 3, 20), new THREE.Vector3(0, 0, -1));
    spot.setZ(index, (ray.intersectObjects(blocks, false)[0]?.point.z ?? 1.6) + 0.07);
    spot.setY(index, spot.getY(index) + 3);
  }
  const carved = new THREE.Mesh(sheet, airy(new THREE.MeshStandardMaterial({map: words, transparent: true, roughness: 1, depthWrite: false}), null, "carved"));
  group.add(carved);
  return group;
}

// Loose broken stones: on the ledges of a giant, riding with it
export function buildScree(random, material, giant, count) {
  const {position, normal} = giant.geometry.attributes;
  const chosen = [];
  for (let tries = 0; chosen.length < count && tries < count * 40; tries += 1) {
    const index = Math.floor(random() * position.count);
    if (normal.getY(index) < 0.6 || position.getY(index) < 0) continue;
    chosen.push([index, 0.14 + random() ** 3 * 0.55, random() * 6, random() * 6]);
  }
  const shape = new THREE.DodecahedronGeometry(1, 0).scale(1.2, 0.65, 0.9);
  shape.setAttribute("aOpen", new THREE.BufferAttribute(new Float32Array(shape.attributes.position.count).fill(0.8), 1));
  const mesh = new THREE.InstancedMesh(shape, material, chosen.length);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const at = new THREE.Object3D();
  return {mesh, show() {
    chosen.forEach(([index, size, a, b], number) => {
      giant.placeOf(index, at.position);
      at.rotation.set(a * 0.3, b, a * 0.2);
      at.scale.setScalar(size);
      at.updateMatrix();
      mesh.setMatrixAt(number, at.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }};
}

function cobbles(random) {
  const texture = paint(256, 256, (pen) => {
    pen.fillStyle = "#2b2825";
    pen.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 10; row += 1) for (let n = -1; n < 8; n += 1) {
      const tone = 90 + random() * 70;
      pen.fillStyle = `rgb(${tone + 6},${tone},${tone - 8})`;
      pen.beginPath();
      pen.roundRect(n * 32 + (row % 2) * 16 + 2, row * 25.6 + 2, 28 - random() * 3, 21.6 - random() * 3, 7);
      pen.fill();
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// One stone that lies on another, and on it the print of a hand, made of light
export function buildHandStones(stoneMaterial) {
  const group = new THREE.Group();
  const lower = new THREE.Mesh(boulderShape(11, 2.6, 1, 1.8), stoneMaterial);
  lower.position.y = 0.85;
  const upper = new THREE.Mesh(boulderShape(23, 1.55, 1.05, 1.1), stoneMaterial);
  upper.position.set(0.15, 2.75, 0);
  upper.rotation.y = 0.25;
  for (const stone of [lower, upper]) stone.castShadow = stone.receiveShadow = true;
  const hand = paint(256, 320, (pen) => {
    pen.fillStyle = pen.strokeStyle = "#ffd27a";
    pen.shadowColor = "#ffb030";
    pen.shadowBlur = 16;
    pen.lineCap = "round";
    pen.beginPath();
    pen.ellipse(128, 222, 56, 62, 0, 0, Math.PI * 2);
    pen.fill();
    for (const [fx, fy, tx, ty, thick] of [[92, 190, 66, 84, 27], [115, 172, 106, 44, 29], [142, 172, 148, 36, 29], [168, 186, 190, 66, 27], [88, 236, 34, 176, 31]]) {
      pen.lineWidth = thick;
      pen.beginPath();
      pen.moveTo(fx, fy);
      pen.lineTo(tx, ty);
      pen.stroke();
    }
    pen.globalCompositeOperation = "destination-out";          // stone shows through where the skin did not touch
    pen.shadowBlur = 0;
    for (let n = 0; n < 1400; n += 1) pen.fillRect((n * 97.13) % 256, (n * 57.77) % 320, 2 + (n % 4), 2 + (n % 3));
  });
  const print = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.7), new THREE.MeshBasicMaterial({map: hand, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  print.position.set(0.2, 2.75, 1.34);
  print.rotation.y = 0.25;
  const light = new THREE.PointLight(0xffa838, 0, 14, 1.4);
  light.position.set(0.3, 2.8, 2.3);
  group.add(lower, upper, print, light);
  return {group, show(shine) {
    print.material.color.setScalar(shine * 2.1);
    light.intensity = shine * 14;
  }};
}

// What the wind carries: snow, rain or leaves in a box round the eye, each where the time puts it
export function buildCarried(count, random, {leaf = false, rain = false} = {}) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Array.from({length: count * 3}, random)), 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {way: {value: new THREE.Vector3()}, amount: {value: 0}, tint: {value: new THREE.Color()}, tall: {value: 540}, spin: air.airTime},
    vertexShader: `uniform vec3 way; uniform float tall, spin, amount; varying float vSeed, vNear;
      void main() {
        vec3 box = vec3(60.0, 34.0, 60.0);
        float seed = fract(position.x * 91.7 + position.z * 17.3);
        vec3 p = position * box + way * (0.7 + 0.6 * seed) + vec3(0.0, sin(spin * 2.0 + seed * 40.0) * 0.4, 0.0);
        p = mod(p - cameraPosition + box * 0.5, box) - box * 0.5 + cameraPosition;
        vec4 seen = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * seen;
        vSeed = seed; vNear = smoothstep(1.5, 4.0, -seen.z) * smoothstep(34.0, 20.0, -seen.z);
        gl_PointSize = seed < amount ? clamp((${rain ? "0.55" : leaf ? "0.2" : "0.1"}) * tall / -seen.z, 1.0, 26.0) : 0.0;
      }`,
    fragmentShader: `uniform vec3 tint; uniform float spin; varying float vSeed, vNear;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        ${rain ? "float seen = smoothstep(0.06, 0.0, abs(p.x + p.y * 0.35)) * smoothstep(0.5, 0.2, abs(p.y)) * 0.55;"
    : leaf ? "float a = spin * (3.0 + vSeed * 5.0) + vSeed * 9.0; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p; float seen = smoothstep(0.5, 0.4, length(q * vec2(1.0, 2.4 + sin(a * 1.7)))) * 0.95;"
    : "float seen = smoothstep(0.5, 0.1, length(p)) * 0.85;"}
        if (seen * vNear < 0.02) discard;
        gl_FragColor = vec4(tint * (0.7 + vSeed * 0.6), seen * vNear);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 6;
  return points;
}

// Cloud near at hand: soft ragged puffs, for the flags the wind tears off a shoulder and for the mist one stands in
export function buildPuffs(count, random) {
  const textures = [0, 1, 2].map((seed) => paint(128, 128, (pen) => {
    const data = pen.createImageData(128, 128);
    for (let y = 0; y < 128; y += 1) for (let x = 0; x < 128; x += 1) {
      const far = Math.hypot(x - 64, y - 64) / 64;
      const torn = noise3(x * 0.06 + seed * 9, y * 0.06, seed) * 0.65 + noise3(x * 0.15, y * 0.15 + seed * 5, 3) * 0.35;
      data.data.set([255, 255, 255, 255 * clamp((1 - far - 0.55 * torn) * 2.1) * clamp(torn * 1.7)], (y * 128 + x) * 4);
    }
    pen.putImageData(data, 0, 0);
  }));
  const group = new THREE.Group();
  const own = Array.from({length: count}, (_, number) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: textures[number % 3], transparent: true, depthWrite: false}));
    sprite.material.rotation = random() * 6.3;
    group.add(sprite);
    return {sprite, phase: random(), a: random() - 0.5, b: random() - 0.5, size: 0.6 + random() * 0.8};
  });
  return {group, own};
}
