// The three events that change the whole picture, each about 11 s: the towers lock into one castle and she swings through
// it as a wrecking ball; the whole board stands up, folds and slams flat; all that is broken is pulled to her and builds her
// into a giant above the clouds. Each is a plan by its age in seconds, so any moment can be drawn alone.
import * as THREE from "three";
import {buildPiece, rockBall} from "./chess-army.js";
import {buildPuffs} from "./chess-land.js";
import {hash} from "./chess-mat.js";
import {rockGeometry} from "./chess-pawn.js";
import {curve} from "./chess-moves.js";
import {clamp, mix, smooth} from "./song.js";

export const EVENT_LONG = 11.4;
const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// three windows in the loudest parts, in an order `random` picks
export const planEvents = (song, random) => {
  const kinds = ["castle", "board", "giant"];
  for (let n = kinds.length - 1; n > 0; n -= 1) { const k = Math.floor(random() * (n + 1)); [kinds[n], kinds[k]] = [kinds[k], kinds[n]]; }
  const spans = song.findExtremeSpans(0.9);
  const beats = song.buildPulse().map((b) => b.t);
  const starts = [];
  for (const from of [57.6, 92.8, 119, 40, 156]) {
    const span = spans.find((s) => from + 1 >= s.from && from + EVENT_LONG <= s.to + 1.5) ?? spans.find((s) => s.to - Math.max(s.from, from) >= EVENT_LONG);
    if (!span) continue;
    const t = beats.find((b) => b >= Math.max(from, span.from));
    const clear = t && starts.every((other) => Math.abs(other - t) > EVENT_LONG + 6) && !(t < 76.5 && t + EVENT_LONG > 69) && !(t < 151 && t + EVENT_LONG > 139) && t + EVENT_LONG < 171;
    if (clear) starts.push(t);
    if (starts.length === 3) break;
  }
  return starts.sort((a, b) => a - b).map((from, n) => ({kind: kinds[n], from, to: from + EVENT_LONG}));
};

const many = (group, geometry, material, count) => {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  return mesh;
};
const object = new THREE.Object3D();
const place = (mesh, n, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
  object.position.set(x, y, z);
  object.rotation.set(rx, ry, rz);
  object.scale.set(sx, sy, sz);
  object.updateMatrix();
  mesh.setMatrixAt(n, object.matrix);
};

// ---- the castle ----
const CASTLE = V(0, 0, -86), STOREYS = 12, ROUND = 16, TALL = 9, WIDE = 27;
const buildCastle = (m, map) => {
  const group = new THREE.Group();
  // one stone of the wall: a slice of a ring, thick
  const stone = new THREE.BoxGeometry(2 * Math.PI * WIDE / ROUND * 0.95, TALL * 0.93, 6, 4, 2, 2);
  const spot = stone.attributes.position;
  for (let n = 0; n < spot.count; n += 1) spot.setXYZ(n, spot.getX(n) * (1 + spot.getZ(n) / WIDE), spot.getY(n) + (hash(n) - 0.5) * 0.15, spot.getZ(n) - Math.pow(spot.getX(n), 2) / (2 * WIDE));
  stone.computeVertexNormals();
  const marble = m.marble.clone();
  marble.roughness = 0.35;
  marble.color.set(0xffe4c4);                                         // warmer than the army, against any sky
  const stones = many(group, stone, marble, STOREYS * ROUND);
  const rubble = many(group, rockGeometry(rockBall(1, 5)), m.broken, STOREYS * ROUND);       // what the stones break into
  const merlons = many(group, new THREE.BoxGeometry(5, 5.5, 3), marble, STOREYS * 8);
  const windows = many(group, new THREE.BoxGeometry(1.5, 4.2, 0.5), new THREE.MeshStandardMaterial({color: 0x1a1418, emissive: 0xff8a30, emissiveIntensity: 0.6}), STOREYS * 8);
  const rims = many(group, new THREE.TorusGeometry(1, 0.035, 8, 96).rotateX(Math.PI / 2), m.gold, STOREYS / 2);
  const towers = Array.from({length: 8}, () => { const t = buildPiece(m, "rook"); group.add(t); return t; });
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1, 10), m.iron);
  cable.castShadow = true;
  const clouds = buildPuffs(map, 46, 0xf4e8e0, 0.55);
  const dust = buildPuffs(map, 60, 0xd8ccbc, 0.6);
  group.add(cable, clouds, dust);
  const hook = V(CASTLE.x, 150, CASTLE.z);
  const breakAt = (i) => 6.3 + (STOREYS - 1 - i) * 0.17;          // the top goes first as she comes down through it

  const radiusOf = (i) => WIDE * (1 - i * 0.028);
  const set = (age) => {
    group.visible = age >= 0;
    if (age < 0) return;
    // the towers slide in from the board's back corners and lock in a ring
    towers.forEach((tower, n) => {
      const a = n / 8 * TAU + 0.4, from = V(CASTLE.x + Math.sin(a) * 105, 0, CASTLE.z + Math.cos(a) * 75 + 25), to = V(CASTLE.x + Math.sin(a) * 37, 0, CASTLE.z + Math.cos(a) * 37);
      const share = curve([[0, 0], [2.4, 1, "speed"]], age), fall = Math.max(0, age - 7.6 - hash(n) * 0.5);
      tower.position.lerpVectors(from, to, share);
      tower.position.y = -12 * (1 - share) + (share > 0.98 ? 0 : 0.3 * Math.sin(age * 34)) - 3 * Math.min(1, fall);
      tower.scale.setScalar(1.5 + share * 0.3);
      const lean = Math.min(1.5, fall * fall * 1.6);
      tower.rotation.set(Math.cos(a) * lean, 0, -Math.sin(a) * lean);
    });
    for (let i = 0; i < STOREYS; i += 1) {
      const rise = curve([[2.2 + i * 0.17, 0], [2.75 + i * 0.17, 1, "brake"]], age), r = radiusOf(i), y = (i + 0.5) * TALL;
      const gone = age - breakAt(i);
      for (let n = 0; n < ROUND + 8; n += 1) {
        const top = n >= ROUND, a = top ? (n - ROUND) / 8 * TAU : (n + (i % 2) * 0.5) / ROUND * TAU;
        const at = V(CASTLE.x + Math.sin(a) * (r + (top ? 2.5 : 0)), top ? y + TALL * 0.6 : y, CASTLE.z + Math.cos(a) * (r + (top ? 2.5 : 0)));
        let spin = 0;
        const s = i * 40 + n;
        if (gone > 0) {                                             // the wave of white stone
          const out = 8 + hash(s) * 34, up = 4 + hash(s + 1) * 24, fly = (up + Math.sqrt(up * up + 2 * 46 * (at.y + 6))) / 46, k = Math.min(gone, fly);
          const slid = gone > fly ? (1 - Math.exp(-(gone - fly) * 2.2)) * 0.5 : 0;
          at.x += Math.sin(a) * out * (k + slid);
          at.z += (Math.cos(a) * out * 0.7 + 8 + hash(s + 2) * 14) * (k + slid);
          const floor = Math.abs(at.x) < 64 && Math.abs(at.z) < 64 ? 3 : -9;
          at.y = Math.max(floor + hash(s + 3) * 2, at.y + up * k - 23 * k * k);
          spin = k * (2 + hash(s + 4) * 5);
        }
        // once the event is over, what lies on the field is broken small, so the fight goes on among rubble
        const small = age >= EVENT_LONG && Math.abs(at.x) < 68 && Math.abs(at.z) < 68;
        if (small) at.y = 0.9 + hash(s + 5);
        const shown = rise > 0 ? 1 : 0, low = at.y - (1 - rise) * TALL * 1.4;
        if (top) {
          const k = n - ROUND, crowned = i === STOREYS - 1 || i % 3 === 2;
          place(merlons, i * 8 + k, at.x, low, at.z, spin, a + spin * 0.4, 0, shown * (crowned && !small ? 1 : 0) * (gone > 0 ? 0.6 : 1));
          place(windows, i * 8 + k, CASTLE.x + Math.sin(a + 0.2) * (r + 3.4), y - (1 - rise) * TALL, CASTLE.z + Math.cos(a + 0.2) * (r + 3.4), 0, a + 0.2, 0, shown * (gone > 0 ? 0 : 1));
        } else {
          place(stones, i * ROUND + n, at.x, low, at.z, spin, a + spin * 0.3, spin * 0.6, gone > 0 ? 0 : shown);
          const size = gone > 0 ? (small ? (n % 7 ? 0 : 1.1) : 2.2 + hash(s + 6) * 2.6) : 0;
          place(rubble, i * ROUND + n, at.x, at.y, at.z, spin, a + spin * 0.3, spin * 0.6, size, size * 0.75);
        }
      }
      if (i % 2) place(rims, (i - 1) / 2, CASTLE.x, (i + 1) * TALL, CASTLE.z, 0, 0, 0, rise > 0.9 && gone < 0 ? r + 3.2 : 0);
    }
    for (const mesh of [stones, rubble, merlons, windows, rims]) mesh.instanceMatrix.needsUpdate = true;
    clouds.children.forEach((sprite, n) => {
      const a = n / 46 * TAU + age * 0.05, far = 40 + hash(n) * 70;
      sprite.position.set(CASTLE.x + Math.sin(a) * far, 128 + hash(n + 1) * 24, CASTLE.z + Math.cos(a) * far * 0.6);
      sprite.scale.set(36 + hash(n + 2) * 30, 14 + hash(n + 3) * 8, 1);
      sprite.material.opacity = 0.6 * smooth(1.5, 3.5, age) * (1 - smooth(9, 11.4, age));
    });
    dust.children.forEach((sprite, n) => {
      const s = age - 7 - hash(n) * 1.8, a = hash(n + 1) * TAU;
      sprite.visible = s > 0 && s < 5;
      if (!sprite.visible) return;
      sprite.position.set(CASTLE.x + Math.sin(a) * (24 + s * 16), 2 + hash(n + 2) * 8 + s * 4, CASTLE.z + Math.cos(a) * (24 + s * 13) + s * 7);
      sprite.scale.setScalar(12 + s * 11);
      sprite.material.opacity = 0.55 * Math.min(1, s * 2) * (1 - s / 5);
    });
  };
  // she swings on her own cable, round and round in larger rings, then through the wall
  const pose = (age, base) => {
    const lift = curve([[0.6, 0], [2.6, 1]], age), turn = curve([[2.4, 0], [4.6, TAU * 0.75, "speed"], [6.3, TAU * 1.9, "line"], [8.6, TAU * 3.05, "line"]], age);
    const far = curve([[2.4, 38], [4.6, 48], [6.0, 56], [6.6, 34], [8.2, 33], [9, 52]], age), high = curve([[0.6, 0], [2.6, 34], [6.1, 56], [6.5, 92], [8.6, 12], [9.6, 0, "speed"], [9.9, 4, "brake"], [10.2, 0, "speed"]], age);
    const home = curve([[8.6, 0], [10.2, 1]], age);
    const x = mix(mix(base.x, CASTLE.x + Math.sin(turn) * far, lift), base.x, home);
    const z = mix(mix(base.z, CASTLE.z + Math.cos(turn) * far, lift), base.z, home);
    const out = V(x - CASTLE.x, 0, z - CASTLE.z).normalize();
    const lean = curve([[0.6, 0], [2.6, 0.35], [6, 0.75], [8.4, 0.6], [9.6, 0]], age);
    return {...base, x, z, hop: high, tip: lean, toward: out, spin: turn * 1.7, squash: -0.2 * lift * (1 - home)};
  };
  const tie = (age, queen) => {
    cable.visible = age > 1.6 && age < 8.8;
    if (!cable.visible) return;
    const head = queen.tips[0].getWorldPosition(V()), way = head.clone().sub(hook);
    cable.position.copy(hook).addScaledVector(way, 0.5);
    cable.scale.set(1, way.length(), 1);
    cable.quaternion.setFromUnitVectors(V(0, 1, 0), way.normalize());
  };
  // `at`: where she is; on two swings, the second with the hit, the eye flies with her, the wall behind
  const camera = (age, at) => {
    if ((age >= 2.9 && age < 4.1) || (age >= 6 && age < 8)) {
      const her = V(at.x, at.hop + 12, at.z), out = V(at.x - CASTLE.x, 0, at.z - CASTLE.z).normalize(), beside = V(-out.z, 0, out.x);
      return {pos: her.clone().addScaledVector(out, 40).addScaledVector(beside, 20).add(V(0, 4, 0)), look: her.clone().lerp(V(CASTLE.x, her.y + 6, CASTLE.z), 0.22)};
    }
    if (age < 6) return {pos: V(mix(66, 40, age / 5.6), 27,mix(96, 118, smooth(1.5, 5, age))), look: V(0, mix(14, 52, smooth(1.8, 4.6, age)), CASTLE.z)};
    if (age < 8.6) return {pos: V(-112, 46, 62 + (age - 5.6) * 6), look: V(0, mix(60, 36, smooth(6.6, 8.6, age)), CASTLE.z + 10)};
    return {pos: V(64, 50, 112 - (age - 8.6) * 3), look: V(-6, 12, -30)};
  };
  return {group, set, pose, tie, camera, shake: (age) => (age > 6.3 ? Math.exp(-(age - 6.3) * 0.8) * 1.6 : 0) + (age > 2.3 && age < 2.8 ? 1.2 : 0)};
};

// ---- the board ----
const buildTilt = (m, map) => {
  const group = new THREE.Group();
  const chunks = many(group, rockGeometry(rockBall(1.6, 3)), m.broken, 90);
  const whites = many(group, new THREE.LatheGeometry([[0, 0], [2.2, 0], [1.9, 1], [0.9, 2], [0.8, 4.5], [1.6, 5], [0.8, 5.5], [1.4, 6.5], [1.2, 7.6], [0, 8.2]].map(([r, y]) => new THREE.Vector2(r, y)), 32), m.marble, 34);
  const dust = buildPuffs(map, 40, 0xd8ccbc, 0.55);
  group.add(dust);
  const angle = (age) => curve([[0, 0], [0.5, 0.04], [2.8, 1.22], [8.6, 1.22], [9.3, 1.3], [9.75, 0, "speed"], [9.9, 0.05, "brake"], [10.1, 0, "speed"]], age);
  const fold = (age) => curve([[6.2, 0], [7.4, 1.15, "speed"], [8.6, 1.25], [9.6, 0, "speed"]], age);
  const set = (age) => {
    group.visible = age >= 0 && age < EVENT_LONG;
    if (!group.visible) return;
    for (const [mesh, seed, size] of [[chunks, 100, 1], [whites, 600, 1]]) {
      for (let n = 0; n < mesh.count; n += 1) {
        // pieces rain past the eye
        const s = seed + n * 9, from = 1.7 + hash(s) * 5.6, k = age - from, shown = k > 0 && k < 2.6 ? size * (0.6 + hash(s + 1)) : 0;
        place(mesh, n, (hash(s + 2) - 0.5) * 190 + 20, 112 - 18 * k - 24 * k * k + hash(s + 3) * 24, 40 + hash(s + 4) * 80 + k * 10, k * 3 * hash(s + 5), k * 2 * hash(s + 6), n, shown);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    dust.children.forEach((sprite, n) => {
      const s = age - 9.75, a = n / 40 * TAU;
      sprite.visible = s > 0 && s < 1.65;
      if (!sprite.visible) return;
      sprite.position.set(Math.sin(a) * (66 + s * 30), 3 + s * 9 + hash(n) * 4, Math.cos(a) * (66 + s * 30));
      sprite.scale.setScalar(13 + s * 16);
      sprite.material.opacity = 0.62 * (1 - s / 1.65);
    });
  };
  // the field turns about its front edge
  const tilt = (age, field, board) => {
    const a = age >= 0 && age < EVENT_LONG ? angle(age) : 0;
    field.rotation.x = a;
    field.position.set(0, 64 * Math.sin(a), 64 - 64 * Math.cos(a));
    board.far.rotation.x = age >= 0 && age < EVENT_LONG ? fold(age) : 0;
  };
  // on the board's own squares: she jumps from square to square against the fall
  const pose = (age, base) => {
    const goal = [[0, base.z], [1.0, base.z]];
    let z = base.z;
    const hops = [[1.2, -16], [1.9, -34], [3.1, -18], [4.0, -2], [4.9, 14], [5.8, 30], [6.7, 44], [8.2, 44], [10.4, base.z]];
    let hop = 0;
    for (const [when, to] of hops) {
      const s = (age - when) / 0.62;
      if (s <= 0) break;
      z = mix(goal.at(-1)[1], to, smooth(0, 1, s));
      hop = s < 1 ? Math.sin(Math.PI * s) * 9 : 0;
      goal.push([when, to]);
    }
    const x = base.x + Math.sin(age * 2.1) * 9 * smooth(1.5, 3, age) * (1 - smooth(8, 10, age));
    return {...base, x, z, hop, tip: 0.16 * Math.sin(age * 7) * smooth(1, 2, age) * (1 - smooth(8.4, 9.4, age)), toward: V(1, 0, 0), spin: curve([[1, 0], [10.4, TAU * 4, "soft"]], age), squash: hop > 0 ? -0.15 : 0.05};
  };
  // what stands on the board slides down it and off
  const slide = (age, piece, seed) => {
    const k = Math.max(0, age - 1.5 - hash(seed) * 2.6);
    piece.position.z += 17 * k * k;
    piece.position.y += Math.max(0, piece.position.z - 64) * 0.9;
    piece.rotation.x += k * k * (0.6 + hash(seed + 1));
    piece.rotation.z += k * k * (hash(seed + 2) - 0.5);
  };
  // `at`: where she is in the world
  const camera = (age, at) => {
    if (age < 3.3) return {pos: V(mix(70, 160, smooth(0, 2.8, age)), mix(30, 60, smooth(0, 2.8, age)), mix(120, 185, smooth(0, 2.8, age))), look: V(0, mix(10, 52, smooth(0.5, 2.8, age)), 22)};
    if (age < 6.3) return {pos: V(at.x + 66, at.y + 16, at.z + 80), look: V(at.x, at.y - 2, at.z)};
    if (age < 8.8) return {pos: V(-120, 66, 160), look: V(0, 44, 24)};
    return {pos: V(72, 40, 150), look: V(0, mix(30, 8, smooth(9.3, 10, age)), 0)};
  };
  return {group, set, tilt, pose, slide, camera, shake: (age) => (age > 9.75 ? Math.exp(-(age - 9.75) * 3) * 2.6 : 0) + (age > 0.3 && age < 2.8 ? 0.5 : 0)};
};

// ---- the giant ----
const GROWN = 6, BITS = 420;
const buildGiant = (m, map) => {
  const group = new THREE.Group();
  const white = many(group, rockGeometry(rockBall(1.5, 7)), m.broken, BITS);
  const rust = many(group, new THREE.TorusGeometry(1.5, 0.55, 8, 14), m.rust, 130);
  const sheets = many(group, new THREE.BoxGeometry(3.4, 4.4, 0.3, 3, 3, 1), m.paints[0], 60);
  const reds = many(group, new THREE.BoxGeometry(3, 3.6, 0.3, 3, 3, 1), m.paints[1], 60);
  const clouds = buildPuffs(map, 60, 0xfaf0ea, 0.6), wind = buildPuffs(map, 90, 0xe8ded0, 0.55);
  group.add(clouds, wind);
  const size = (age) => curve([[0, 1], [2.2, 1.15], [5.8, GROWN, "soft"], [9.5, GROWN], [10.8, 1, "soft"]], age);
  const set = (age, base) => {
    group.visible = age >= 0 && age < EVENT_LONG;
    if (!group.visible) return;
    const big = size(age);
    for (const [mesh, seed, scale] of [[white, 1, 1], [rust, 2000, 0.9], [sheets, 4000, 1], [reds, 6000, 1]]) {
      for (let n = 0; n < mesh.count; n += 1) {
        const s = seed + n * 11;
        const from = V((hash(s) - 0.5) * 120, 0.8, (hash(s + 1) - 0.5) * 120);
        const gather = curve([[0.2 + hash(s + 2) * 1.6, 0], [2.6 + hash(s + 2) * 3, 1, "soft"]], age);
        const back = curve([[9.6 + hash(s + 3) * 0.6, 0], [11.2, 1, "speed"]], age);
        const share = gather * (1 - back);
        // round her: close as a skin of armour low down, loose storm higher up
        const up = hash(s + 4), a = hash(s + 5) * TAU + age * (1.4 + (1 - up) * 2.6) + (1 - gather) * 4;
        const skin = hash(s + 6) < 0.55;
        const r = (skin ? 2.2 + Math.pow(up, 1.7) * 2.2 + 0.4 : 9 + hash(s + 7) * 9 * (1 - up * 0.5)) * big;
        const y = (skin ? 0.6 + up * 19 : up * 27) * big;
        place(mesh, n, mix(from.x, base.x + Math.sin(a) * r, share), mix(0.8, y, share) + Math.sin(share * Math.PI) * 14, mix(from.z, base.z + Math.cos(a) * r, share),
          skin && share > 0.96 ? 0 : age * 3 + s, skin && share > 0.96 ? a : age * 2, 0, scale * (0.4 + hash(s + 8) * 1.1) * mix(1, skin ? 1.05 : 0.75, share));
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    // clouds at her chest, so her crown stands above them
    clouds.children.forEach((sprite, n) => {
      const a = n / 60 * TAU + age * 0.09, far = 34 + hash(n) * 80;
      sprite.position.set(base.x + Math.sin(a) * (far + 14), 62 + hash(n + 1) * 14, base.z - 16 - Math.abs(Math.cos(a)) * far);
      sprite.position.y += (hash(n + 4) - 0.5) * 22;
      sprite.scale.set(58 + hash(n + 2) * 40, 26 + hash(n + 3) * 14, 1);
      sprite.material.opacity = 0.26 * smooth(1.5, 3.6, age) * (1 - smooth(9.6, 11.3, age));
    });
    // the wind of her one turn
    wind.children.forEach((sprite, n) => {
      const s = age - 7.9 - hash(n) * 0.2, a = n / 90 * TAU;
      sprite.visible = s > 0 && s < 1.9;
      if (!sprite.visible) return;
      sprite.position.set(base.x + Math.sin(a) * (20 + s * 74), 3 + hash(n + 1) * 6 + s * 3, base.z + Math.cos(a) * (20 + s * 74));
      sprite.scale.set(12 + s * 12, 6 + s * 8, 1);
      sprite.material.opacity = 0.7 * (1 - s / 1.9);
    });
  };
  const pose = (age, base) => ({...base, tip: 0, spin: curve([[2, 0], [5.8, 0.6], [7.4, 0.3], [8.8, TAU + 0.6, "soft"], [11.2, TAU]], age),
    squash: curve([[0, 0], [1.2, 0.4], [2, 0.45], [5.8, -0.1], [6.2, 0.1], [7.3, 0.3], [8, -0.15, "speed"], [9, 0]], age), hop: 0});
  // the wind lays every standing piece flat, away from her
  const flatten = (age, piece, base) => {
    const away = V(piece.position.x - base.x, 0, piece.position.z - base.z), far = away.length();
    const k = smooth(8.0 + far / 130, 8.5 + far / 130, age);
    if (k <= 0 || far < 1) return;
    piece.quaternion.setFromAxisAngle(V(0, 1, 0).cross(away.normalize()).normalize(), k * 1.52);
    piece.position.y += k * 3.2;
  };
  const camera = (age, base) => {
    const look = (y) => V(base.x, y, base.z);
    if (age < 2.4) return {pos: V(base.x + 30, 8, base.z + 66), look: look(14)};
    if (age < 6) return {pos: V(base.x + mix(50, 90, smooth(2.4, 6, age)), 12, base.z + mix(100, 215, smooth(2.4, 6, age))), look: look(mix(22, 66, smooth(2.4, 6, age)))};
    if (age < 8) return {pos: V(base.x + 64, 16, base.z + 232), look: look(70)};
    if (age < 9.8) return {pos: V(base.x - 110, 96, base.z + 236), look: look(56)};
    // the eye comes in only as fast as she shrinks, so her crown stays in the picture
    const near = smooth(9.8, 11.3, age);
    return {pos: V(base.x - 50, mix(64, 30, near), base.z + mix(230, 70, near)), look: look(mix(58, 14, near))};
  };
  return {group, set, size, pose, flatten, camera, shake: (age) => (age > 7.9 ? Math.exp(-(age - 7.9) * 2) * 2 : 0) + (age > 2.4 && age < 5.8 ? 0.45 : 0)};
};

export const buildEvents = (m, map) => ({castle: buildCastle(m, map), board: buildTilt(m, map), giant: buildGiant(m, map)});
