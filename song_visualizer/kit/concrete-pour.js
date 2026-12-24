// The wave of wet concrete: a heavy grey breaker with a curling lip that rolls down the street with rods and lamps in it, sets from
// the foot upwards, stands in the silence, splits along one broad crack of light, and lets a forest come through along its whole width.
import * as THREE from "three";
import {buildBlossom, buildClump} from "./concrete-city.js";
import {buildBark, limbShape} from "./concrete-growth.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
const HIGH = 23, WIDE = 46;
// The wave cut from the side, in heights: up its back, over the crest, round the curled lip, back under it and down the hollow front
const PROFILE = [[-1.15, 0], [-0.78, 0.3], [-0.52, 0.64], [-0.25, 0.91], [0.06, 1.03], [0.33, 1], [0.5, 0.88], [0.56, 0.73], [0.49, 0.66],
                 [0.4, 0.74], [0.22, 0.82], [0.04, 0.73], [-0.07, 0.5], [-0.01, 0.25], [0.19, 0.08], [0.62, 0]];
// Where on that line the edge of the lip is, as a share of it
const LIP = 0.5;

// `front`: the z the whole wave stands at; `roll`: the clock of the running concrete; `high`: its height
function buildWave(material) {
  const ALONG = 200, UP = 110;
  const geometry = new THREE.PlaneGeometry(1, 1, ALONG, UP);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const places = geometry.attributes.position;
  const curve = new THREE.CatmullRomCurve3(PROFILE.map(([z, y]) => V(0, y, z)), false, "catmullrom", 0.5);
  const profile = Array.from({length: UP + 1}, (_, row) => curve.getPoint(row / UP));
  let shapedAt = "";
  mesh.shape = (roll, high) => {
    const key = `${roll.toFixed(3)},${high.toFixed(2)}`;
    if (key === shapedAt) return;
    shapedAt = key;
    for (let row = 0; row <= UP; row += 1) {
      const s = row / UP;
      const lip = Math.exp(-(((s - LIP) / 0.07) ** 2));
      for (let column = 0; column <= ALONG; column += 1) {
        const x = (column / ALONG - 0.5) * WIDE;
        const crest = 1 + 0.1 * Math.sin(x * 0.21 + 1.3) + 0.07 * Math.sin(x * 0.53 - roll * 2) + 0.035 * Math.sin(x * 1.3 + roll * 3);
        // Heavy round lumps that travel up the skin
        const lumps = Math.sin(x * 0.72 + s * 21 - roll * 7) * Math.sin(x * 0.31 - s * 37 + roll * 5) * 0.75 + Math.sin(x * 1.9 + s * 55 - roll * 9) * Math.sin(x * 0.9 + s * 13) * 0.28;
        // Thick tongues that hang off the lip
        const drip = Math.max(0, Math.sin(x * 1.55 + Math.sin(x * 0.57) * 3)) ** 10 * lip * (2.6 + 2 * Math.sin(x * 0.9) ** 2);
        const reach = lip * (Math.sin(x * 0.33 + roll * 1.7) * 1.5 + Math.sin(x * 0.87 - roll * 2.3) * 0.8);
        const foot = Math.min(1, profile[row].y * 6);
        places.setXYZ(row * (ALONG + 1) + column, x, Math.max(0, profile[row].y * high * crest - drip + lumps * 0.35 * foot), profile[row].z * high + reach + lumps * foot);
      }
    }
    places.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
  };
  return mesh;
}

// A broken lump of the set concrete
function buildChunk(random) {
  const geometry = new THREE.DodecahedronGeometry(1, 0);
  const places = geometry.attributes.position;
  for (let number = 0; number < places.count; number += 1) {
    const x = places.getX(number), y = places.getY(number), z = places.getZ(number);
    const bump = 1 + 0.35 * Math.sin(x * 9 + y * 4) * Math.sin(z * 8 - y * 6);
    places.setXYZ(number, x * bump, y * bump, z * bump);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function buildPour({stone, random}) {
  const group = new THREE.Group();
  const skin = stone.make("slab", {tone: 0xc4c6c2, scale: 22, rough: 0.34, depth: 0.25, dries: true});
  // The evening sky is dark: without a grey of its own the wet skin mirrors it and reads as tar
  skin.emissive.set(0x26282a);
  skin.side = THREE.DoubleSide;
  skin.metalness = 0.08;
  skin.envMapIntensity = 1.3;
  const broken = stone.make("wall", {tone: 0xb8b6b0, scale: 8, depth: 1.4});
  const wave = buildWave(skin);
  group.add(wave);
  const chunk = buildChunk(random);

  // What it carries: iron rods that stick out of its face, and street lamps it has torn up
  const iron = new THREE.MeshStandardMaterial({color: 0x6a3418, roughness: 0.5, metalness: 0.7});
  const post = new THREE.MeshStandardMaterial({color: 0x1a1c20, roughness: 0.3, metalness: 0.8});
  const carried = new THREE.Group();
  group.add(carried);
  for (let number = 0; number < 34; number += 1) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3 + random() * 5, 6), iron);
    rod.position.set((random() - 0.5) * 38, 2 + random() * 15, random() * 2);
    rod.rotation.set(Math.PI / 2 + (random() - 0.5) * 1.6, 0, (random() - 0.5) * 1.8);
    rod.castShadow = true;
    carried.add(rod);
  }
  const lamps = Array.from({length: 5}, (_, number) => {
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 9, 10), post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), new THREE.MeshStandardMaterial({color: 0x201408, emissive: 0xffc070, emissiveIntensity: 2.4}));
    bulb.position.y = 4.8;
    lamp.add(pole, bulb);
    carried.add(lamp);
    return {lamp, x: (number - 2) * 8 + (random() - 0.5) * 3, y: 4 + random() * 9, phase: random() * 6};
  });
  // Drops that fall from the lip while it is wet
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 10, 8), skin, 90);
  const dropList = Array.from({length: 90}, () => ({x: (random() - 0.5) * 42, phase: random(), size: 0.4 + random() * 0.9}));
  drops.frustumCulled = false;
  group.add(drops);

  // One crack, broad in the middle, its two edges broken each in its own way; `rows` from the foot upwards
  const ROWS = 30;
  let way = 0;
  const path = Array.from({length: ROWS + 1}, (_, row) => {
    way += (random() - 0.5) * 1.7 + (row % 3 === 0 ? (random() - 0.5) * 2.4 : 0);
    way *= 0.85;
    const open = Math.sin((Math.PI * (row + 1)) / (ROWS + 2));
    return {x: way, y: 0.3 + row * 0.62, left: open * (0.9 + random() * 1.9) + 0.12, right: open * (0.9 + random() * 1.9) + 0.12};
  });
  const ribbon = (grow, material, lift) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.frustumCulled = false;
    mesh.userData = {grow, lift};
    group.add(mesh);
    return mesh;
  };
  const glow = new THREE.MeshBasicMaterial({color: 0xffffff, fog: false, side: THREE.DoubleSide});
  const gap = new THREE.MeshStandardMaterial({color: 0x100c0a, roughness: 1, side: THREE.DoubleSide});
  const slit = ribbon(1, glow, 0.5), rim = ribbon(1.9, gap, 0.3);
  const pieces = Array.from({length: 56}, (_, number) => {
    const mesh = new THREE.Mesh(chunk, broken);
    mesh.castShadow = true;
    group.add(mesh);
    const row = 1 + Math.floor(random() * (ROWS - 2));
    return {mesh, row, side: number % 2 ? 1 : -1, size: 0.25 + random() ** 2 * 0.8, late: random(), spin: random() * 6};
  });
  // The pieces of the whole wave as it gives way
  const flying = new THREE.InstancedMesh(chunk, broken, 190);
  const flyList = Array.from({length: 190}, () => {
    const x = (random() - 0.5) * 42, y = random() * 21;
    return {x, y, speed: V(x * 0.4 + (random() - 0.5) * 8, 1 + random() * 11, 5 + random() * 20), size: V(0.7 + random() ** 2 * 2.6, 0.5 + random() * 1.7, 0.4 + random()), spin: random() * 6, late: random() * 0.03};
  });
  flying.frustumCulled = false;
  flying.castShadow = true;
  group.add(flying);

  // The forest: stems that shoot through along the whole width, each with its own leaves and flowers, and shrubs from the ground
  const bark = buildBark(0x42701e);
  const limbs = [];
  const leafAt = [], bloomAt = [];
  for (let number = 0; number < 44; number += 1) {
    // Each from its own place along the whole width, each with its own height and its own lean: trunks, not a bunch
    const x = (((number * 0.618) % 1) - 0.5) * 44 + (random() - 0.5) * 2;
    const high = 2.5 + random() ** 1.3 * 21, out = 3 + random() * 15, bend = (random() - 0.5) * 9;
    const limb = limbShape([V(x, -1, -12), V(x + (random() - 0.5) * 3, high * 0.55, -5), V(x + bend * 0.4, high * 0.95, 1 + random() * 3), V(x + bend, high * (0.6 + random() * 0.45), out)], 0.3 + random() ** 2 * 0.85, random);
    const mesh = new THREE.Mesh(limb.geometry, bark);
    mesh.castShadow = true;
    group.add(mesh);
    // Those by the crack come first
    limbs.push({mesh, limb, late: (Math.abs(x) / 21) * 0.3 + random() * 0.08});
    const late = limbs.at(-1).late;
    for (let leaf = 0; leaf < 18; leaf += 1) {
      // The leaves sit towards the tips, so the stems are seen
      const s = 0.55 + random() * 0.45;
      leafAt.push({spot: limb.curve.getPointAt(s).add(V((random() - 0.5) * 1.6, (random() - 0.5) * 1.6, (random() - 0.5) * 1.4)), s, late, size: 0.9 + random() * 1.8, turn: random() * 6, tilt: random() - 0.5});
    }
    if (number % 3) bloomAt.push({spot: limb.curve.getPointAt(1).add(V(0, 0.3, 0.6)), late, size: 0.9 + random() ** 2 * 2.6, turn: random() * 6, tilt: random() - 0.7});
  }
  for (let number = 0; number < 420; number += 1) {
    const x = (random() - 0.5) * 30, z = -4 + random() * 22;
    leafAt.push({spot: V(x, 0.2 + random() * 0.5, z), s: 0.3, late: Math.abs(x) / 50 + (z + 4) / 80, size: 0.9 + random() ** 2 * 2.6, turn: random() * 6, tilt: random() * 0.4});
    if (number % 4 === 0) bloomAt.push({spot: V(x, 1 + random() * 1.8, z), late: Math.abs(x) / 50 + (z + 4) / 70, size: 0.5 + random() * 0.9, turn: random() * 6, tilt: -1.2 + random() * 0.6});
  }
  const colour = new THREE.Color();
  const leaves = new THREE.InstancedMesh(buildClump(random, 16), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide, emissive: 0x081602}), leafAt.length);
  leafAt.forEach((_, number) => leaves.setColorAt(number, colour.setHSL(0.21 + random() * 0.13, 0.82, 0.16 + random() * 0.24)));
  const blooms = new THREE.InstancedMesh(buildBlossom(), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide, emissive: 0x200610}), bloomAt.length);
  const HUES = [0.91, 0.07, 0.77, 0.99, 0.13];
  bloomAt.forEach((_, number) => blooms.setColorAt(number, colour.setHSL(HUES[Math.floor(random() * 5)], 0.92, 0.46 + random() * 0.14)));
  for (const mesh of [leaves, blooms]) {
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const inner = new THREE.PointLight(0xffa850, 0, 46, 1.3);
  group.add(inner);

  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), at = V(0, 0, 0), size = V(1, 1, 1);
  let isCracked = false;
  // Lays the crack on the wave as it stands at last
  const layCrack = () => {
    wave.shape(6.2, HIGH);
    wave.position.z = 0;
    wave.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    const depthAt = (x, y) => {
      ray.set(V(x, y, 90), V(0, 0, -1));
      return ray.intersectObject(wave)[0]?.point.z ?? 0;
    };
    for (const row of path) row.z = depthAt(row.x, row.y);
    // Each iron is stuck in the face where it stands, half of it out
    carried.children.forEach((rod, number) => { if (number < 34) rod.position.z = depthAt(rod.position.x, rod.position.y) - 0.2; });
    for (const mesh of [slit, rim]) {
      const {grow, lift} = mesh.userData;
      const list = [];
      for (let number = 0; number < ROWS; number += 1) {
        const one = path[number], two = path[number + 1];
        const a = [one.x - one.left * grow, one.y, one.z + lift], b = [one.x + one.right * grow, one.y, one.z + lift];
        const c = [two.x - two.left * grow, two.y, two.z + lift], d = [two.x + two.right * grow, two.y, two.z + lift];
        list.push(...a, ...b, ...c, ...b, ...d, ...c);
      }
      mesh.geometry.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
      mesh.geometry.computeVertexNormals();
    }
    isCracked = true;
  };

  // `u`: 0..0.42 it rolls in, to 0.54 it sets and stands in silence, 0.54..0.66 the crack opens, from 0.66 the forest breaks through
  group.show = (t, u, beat) => {
    if (!isCracked) layCrack();
    const run = clamp(u / 0.42);
    const front = mix(-92, -23, run ** 1.15 * 0.55 + (1 - (1 - run) ** 2) * 0.45);
    const roll = run * 6.2;
    const burst = clamp((u - 0.66) / 0.14);
    wave.visible = burst < 0.3;
    wave.position.z = front;
    wave.shape(roll, mix(10, HIGH, smooth(0, 0.6, run)));
    wave.scale.y = 1 - smooth(0, 0.3, burst) * 0.45;
    skin.userData.uniforms.driedTo.value = mix(-4, HIGH * 1.25, smooth(0.39, 0.5, u));

    carried.visible = burst <= 0;
    carried.position.z = front;
    for (const {lamp, x, y, phase} of lamps) {
      const tumble = (1 - smooth(0.7, 1, run)) * (t * 1.6 + phase) + phase;
      lamp.position.set(x, y * mix(0.6, 1, run) + Math.sin(tumble) * 1.2, 3 + Math.cos(tumble * 0.7) * 2.5);
      lamp.rotation.set(tumble * 0.7, 0, Math.sin(phase) * 1.4 + Math.sin(tumble) * 0.5);
    }
    dropList.forEach((one, number) => {
      const age = (t * 0.9 + one.phase) % 1;
      const top = HIGH * 0.68 * mix(0.45, 1, run);
      const isFalling = u < 0.45 && burst <= 0;
      at.set(one.x, top * (1 - age * age), front + HIGH * 0.52 + age * 2);
      drops.setMatrixAt(number, isFalling ? matrix.compose(at, turn.identity(), size.set(one.size, one.size * (1.4 + age * 2), one.size)) : hidden);
    });
    drops.instanceMatrix.needsUpdate = true;

    const open = smooth(0.48, 0.6, u);
    for (const mesh of [slit, rim]) {
      mesh.visible = open > 0 && burst < 0.05;
      mesh.position.z = front;
      mesh.geometry.setDrawRange(0, Math.ceil(open * ROWS) * 6);
    }
    glow.color.setRGB(2.2, 1.25, 0.55).multiplyScalar(0.45 + open * 0.4 + beat * 0.25);
    for (const piece of pieces) {
      const row = path[piece.row];
      const age = clamp((u - 0.52 - piece.late * 0.1) * 9, 0, 2);
      piece.mesh.visible = u > 0.52 + piece.late * 0.1 && burst < 0.1;
      if (!piece.mesh.visible) continue;
      piece.mesh.position.set(row.x + piece.side * (row.right * 1.2 + age * 1.6), Math.max(piece.size * 0.6, row.y - age * age * 9), front + row.z + 0.8 + age * 3);
      piece.mesh.rotation.set(age * 4 + piece.spin, age * 3, piece.spin);
      piece.mesh.scale.setScalar(piece.size);
    }
    flyList.forEach((one, number) => {
      const age = (u - 0.66 - one.late - Math.abs(one.x) * 0.0012) * 10;
      if (age <= 0) return flying.setMatrixAt(number, hidden);
      // It flies, lands, and lies
      const fly = Math.min(age, (one.speed.y + Math.sqrt(one.speed.y ** 2 + 36 * one.y)) / 18);
      at.set(one.x + one.speed.x * fly, Math.max(one.size.y * 0.6, one.y + one.speed.y * fly - 9 * fly * fly), front + 2 + one.speed.z * fly * 0.6);
      turn.setFromEuler(euler.set(fly * one.spin, fly * one.spin * 0.6, one.spin, "XYZ"));
      return flying.setMatrixAt(number, matrix.compose(at, turn, one.size));
    });
    flying.instanceMatrix.needsUpdate = true;

    const forest = clamp((u - 0.655) / 0.25);
    for (const {mesh, limb, late} of limbs) {
      const reach = 1 - (1 - clamp((forest - late) * 2.2)) ** 3;
      mesh.visible = reach > 0.01;
      mesh.position.z = front;
      limb.geometry.setDrawRange(0, Math.ceil(reach * limb.long) * limb.round * 6);
    }
    leafAt.forEach((leaf, number) => {
      const out = smooth(leaf.late + leaf.s * 0.35, leaf.late + leaf.s * 0.35 + 0.18, forest);
      if (out <= 0) return leaves.setMatrixAt(number, hidden);
      turn.setFromEuler(euler.set(leaf.tilt + Math.sin(t * 1.7 + leaf.turn) * 0.1, leaf.turn, 0, "XYZ"));
      at.copy(leaf.spot);
      at.z += front;
      return leaves.setMatrixAt(number, matrix.compose(at, turn, size.setScalar(leaf.size * out * (1 + beat * 0.08))));
    });
    bloomAt.forEach((bloom, number) => {
      const out = smooth(bloom.late + 0.4, bloom.late + 0.62, forest);
      if (out <= 0) return blooms.setMatrixAt(number, hidden);
      turn.setFromEuler(euler.set(bloom.tilt, Math.sin(bloom.turn) * 0.7, bloom.turn + Math.sin(t + bloom.turn) * 0.12, "YXZ"));
      at.copy(bloom.spot);
      at.z += front;
      return blooms.setMatrixAt(number, matrix.compose(at, turn, size.setScalar(bloom.size * out * (1 + beat * 0.18))));
    });
    leaves.instanceMatrix.needsUpdate = blooms.instanceMatrix.needsUpdate = true;
    inner.position.set(path[12].x, path[12].y, front + path[12].z + 4);
    inner.intensity = (open * 70 + (burst > 0 ? 60 * (1 - burst) : 0)) * (burst < 1 ? 1 : 0) * (1 + beat * 0.3);
    return {front, shake: (u < 0.42 ? 0.1 + run * 0.34 : 0) + (burst > 0 && burst < 1 ? (1 - burst) * 0.8 : 0)};
  };
  return group;
}
