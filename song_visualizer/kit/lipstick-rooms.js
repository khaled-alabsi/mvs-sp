// The rooms of the effect `lipstick`, one for each part of the song, each with its strokes (timed in bars), its camera views and what moves
// in it. A room is `{group, strokes, shots, update(u, s), sky, painter}`; `u` is the room's own clock in seconds, standing still at a stop.
import * as THREE from "three";
import {canvas, marble} from "./lipstick-light.js";
import {buildStroke, newTip} from "./lipstick-stroke.js";
import {buildLipstick} from "./lipstick-tube.js";
import {clamp, mix, smooth} from "./song.js";

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const OUT = V(0, 0, 1);
export const WALL_Z = -18;

// every piece of a polyline gets points between, so that the curve through them keeps its corners
export function dense(list, each = 6) {
  const out = [];
  list.forEach((to, number) => {
    if (!number) return out.push(to);
    for (let n = 1; n <= each; n += 1) out.push(list[number - 1].clone().lerp(to, n / each));
  });
  return out;
}

const LETTERS = {
  P: [[[0, 0], [0, 1], [0.42, 1], [0.62, 0.86], [0.62, 0.68], [0.42, 0.53], [0, 0.53]]],
  J: [[[0.05, 1], [0.66, 1], [0.46, 1], [0.46, 0.26], [0.36, 0.05], [0.18, 0.02], [0.02, 0.2]]],
  A: [[[0, 0], [0.36, 1], [0.72, 0]], [[0.16, 0.36], [0.57, 0.36]]],
  B: [[[0, 0], [0, 1], [0.42, 1], [0.56, 0.84], [0.54, 0.64], [0.36, 0.53], [0, 0.52], [0.44, 0.5], [0.64, 0.34], [0.62, 0.14], [0.42, 0], [0, 0]]],
  S: [[[0.6, 0.84], [0.4, 1], [0.14, 0.95], [0.04, 0.76], [0.16, 0.58], [0.46, 0.46], [0.62, 0.3], [0.54, 0.07], [0.3, 0], [0.02, 0.14]]],
  I: [[[0, 0], [0, 1]]],
};

export function buildRooms({scene, kit, random, BAR, paint, starPaint, isTall}) {
  const {M, group, mesh, ball} = kit;
  const rooms = {};
  const floorMaps = {pale: marble(random, {veins: 9}), rose: marble(random, {ground: "#efd8d6", cloud: "160,90,110", vein: "150,90,110", veins: 9}),
    mint: marble(random, {ground: "#d8e8e0", cloud: "70,120,110", vein: "80,120,115", veins: 9}), lilac: marble(random, {ground: "#e4dcee", cloud: "100,80,150", vein: "100,85,140", veins: 9})};

  // a wall's painted paper: soft stripes, small flowers of dots, a dado
  const paper = (ground, stripe, dot) => canvas(1024, 512, (pen) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, 1024, 512);
    for (let x = 0; x < 1024; x += 64) {
      pen.fillStyle = stripe;
      pen.fillRect(x, 0, 26, 512);
      pen.fillStyle = dot;
      for (let y = (x / 64 % 2) * 32 + 20; y < 512; y += 64) for (let n = 0; n < 5; n += 1) {
        pen.beginPath();
        pen.arc(x + 45 + Math.cos(n * 1.257) * 7, y + Math.sin(n * 1.257) * 7, 4.2, 0, 7);
        pen.fill();
      }
    }
  });

  // floor, back wall and two side walls, so that no view has an empty horizon
  function shell({floor = "pale", ground = "#f3dfe2", stripe = "#efd2d8", dot = "#f9ecea", trim = M.white} = {}) {
    const one = new THREE.Group();
    const map = floorMaps[floor].clone();
    map.repeat.set(2, 2);
    mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({map, roughness: 0.22, clearcoat: 0.5, envMapIntensity: 0.6}), [0, 0, 16], one);
    const wallMap = paper(ground, stripe, dot);
    wallMap.repeat.set(2.5, 2);
    const wall = new THREE.MeshStandardMaterial({map: wallMap, roughness: 0.85});
    mesh(new THREE.PlaneGeometry(90, 50), wall, [0, 25, WALL_Z - 0.05], one);
    for (const side of [-1, 1]) mesh(new THREE.PlaneGeometry(80, 50), wall, [side * 38, 25, 20], one).rotation.y = -side * Math.PI / 2;
    for (const [y, h, d] of [[0.5, 1, 0.7], [5, 0.45, 0.5], [28, 0.8, 0.9]]) {
      mesh(new THREE.BoxGeometry(76, h, d), trim, [0, y, WALL_Z + d / 2], one);
      mesh(new THREE.BoxGeometry(76, 0.14, 0.1), M.gold, [0, y + h / 2, WALL_Z + d], one);
      for (const side of [-1, 1]) mesh(new THREE.BoxGeometry(d, h, 54), trim, [side * (38 - d / 2), y, 8], one);
    }
    return one;
  }

  function room(name, more = {}) {
    const one = {name, group: new THREE.Group(), strokes: [], moves: [], shots: [], sky: 0xf2d8d4, ...more};
    one.group.visible = false;
    scene.add(one.group);
    // a stroke that starts in bar `bar` and takes `bars`
    one.draw = (points, bar, bars, options = {}) => {
      const isWall = options.on === "wall";
      const stroke = buildStroke(points, {normal: options.normal ?? (() => (isWall ? OUT : UP)), wide: 1.4, seed: random() * 20, ...options});
      (options.parent ?? one.group).add(stroke);
      const item = {mesh: stroke, at: bar * BAR, dur: bars * BAR, isWall, parent: options.parent, scale: options.scale ?? 1};
      one.strokes.push(item);
      one.strokes.sort((a, b) => a.at - b.at);
      return item;
    };
    one.wall = (list, bar, bars, options = {}) => one.draw(list.map(([x, y]) => V(x, y, (options.z ?? one.face) + 0.01)), bar, bars, {on: "wall", ...options});
    one.face ??= WALL_Z;                                       // where the wall of this room is to be drawn on
    one.floor = (list, bar, bars, options = {}) => one.draw(list.map(([x, z]) => V(x, (options.y ?? 0) + 0.03, z)), bar, bars, options);
    rooms[name] = one;
    return one;
  }

  const zigzag = (x, y, wide, high, teeth) => dense(Array.from({length: teeth + 1}, (_, n) => V(x + (n / teeth - 0.5) * wide, y + (n % 2 ? high / 2 : -high / 2), 0)), 5).map((p) => [p.x, p.y]);
  const ring = (x, y, r, turns = 1.08, from = 1.9) => Array.from({length: 26}, (_, n) => {
    const a = from + n / 25 * turns * Math.PI * 2;
    return [x + Math.cos(a) * r * (1 + n * 0.004), y + Math.sin(a) * r];
  });
  const wave = (x, y, wide, high, turns, count = 24) => Array.from({length: count}, (_, n) => [x + (n / (count - 1) - 0.5) * wide, y + Math.sin(n / (count - 1) * turns * Math.PI * 2) * high]);

  // the room is crossed out at its end by one broad stroke
  const paintOver = (one, bars, y = 17) => one.wall(zigzag(0, y, 52, 13, 5), bars - 1.1, 1, {wide: 2.9});

  // puts a spot onto the side of a round thing that stands at (x, z), its radius `radius(y)`
  const roundSide = (x, z, radius) => (spot, lift) => {
    const [dx, dz] = [spot.x - x, spot.z - z];
    const by = (radius(spot.y) + lift) / Math.hypot(dx, dz);
    return spot.set(x + dx * by, spot.y, z + dz * by);
  };
  const onBall = (centre, radius) => (spot, lift) => spot.sub(centre).setLength(radius + lift).add(centre);

  // ---- 1. the tea table ----
  {
    const one = room("table", {sky: 0xf4d9dc});
    one.group.add(shell({floor: "rose", ground: "#f6dfe3", stripe: "#f0ced6"}));
    const lifted = group(null, one.group);
    lifted.add(kit.table(12, 6));
    const cup = kit.cup({material: M.blue});
    cup.position.set(-7, 6, -1);
    cup.scale.setScalar(1.15);
    const pot = kit.teapot(M.pink);
    pot.position.set(6.6, 6, -5);
    const stand = kit.cakeStand(2.2, 1.6);
    stand.position.set(-1, 6, -7.5);
    const sweet = kit.cake(2, 1.9, 1.1);
    sweet.position.set(-1, 7.6, -7.5);
    const cat = kit.cat();
    cat.position.set(8.6, 6, 2.2);
    cat.rotation.y = -0.6;
    cat.scale.setScalar(0.85);
    const second = kit.cup({material: M.butter});
    second.position.set(2.5, 6, -8.6);
    second.scale.setScalar(0.8);
    lifted.add(cup, pot, stand, sweet, cat, second);
    for (const [x, z, a] of [[-18, -6, 0.9], [18, -6, -0.9]]) {
      const seat = kit.chair();
      seat.position.set(x, 0, z);
      seat.rotation.y = a;
      one.group.add(seat);
    }
    const on = {y: 6, parent: lifted};
    one.floor([[-4, 6.5], [-2, 8.3], [0, 5.6], [2.4, 8], [4.6, 5.4], [6, 6.8]], 6, 1, on);
    one.floor(zigzag(-1, 2.6, 9, 3.2, 6), 8, 1, {...on, isSharp: false});
    one.floor(ring(-7, -1, 4.4, 1.05, 0.4).map(([x, z]) => [x, z]), 10, 1.4, {...on, wide: 1.1});
    one.wall(zigzag(0, 16, 26, 5, 8), 12, 1, {wide: 2});
    // the line under the table lifts it
    one.floor(wave(0, 11.5, 22, 0.8, 1.5), 13.5, 1, {wide: 2.2});
    paintOver(one, 16.2, 21);
    one.moves.push((u, s) => {
      const up = smooth(14.5 * BAR, 15 * BAR, u);
      lifted.position.y = up * (2.6 + Math.sin(u * 3) * 0.25);
      lifted.rotation.z = up * 0.05 * Math.sin(u * 2.2);
      cat.move(u);
      cup.position.y = 6 + s.kick * 0.5;
      pot.position.y = 6 + s.snare * 0.45;
      sweet.rotation.y = u * 0.3;
    });
    one.shots = [{wide: [[3, 17, 30], [0, 8, -1]]}, {tip: [5, 6, 13]}, {wide: [[-13, 11, 17], [-3, 8, -1]]}, {tip: [-7, 9, 9]}, {wide: [[0, 27, 13], [0, 6, 0]]},
      {tip: [3, 4, 10]}, {wide: [[12, 8, 24], [1, 9, -3]]}, {wide: [[0, 13, 31], [0, 12, -6]]}];
    one.hover = V(0, 6.1, 4);
  }

  // ---- 2. the wall of rule books ----
  {
    const one = room("books", {sky: 0xd9e2f2});
    one.group.add(shell({floor: "lilac", ground: "#dfe2f2", stripe: "#d2d6ee"}));
    const books = kit.bookWall(60, 25);
    books.position.z = -16.6;
    one.group.add(books);
    // the backs of the books make one wall, and the wax lies on it
    const z = -16.6 + 1.24;
    one.face = z;
    const lamp = kit.lamp();
    lamp.position.set(9, 0, -12.6);
    lamp.scale.setScalar(1.25);
    one.group.add(lamp);
    const desk = kit.table(5, 4, M.rose);
    desk.position.set(-13, 0, -6);
    one.group.add(desk);
    const swanCup = kit.cup({material: M.mint});
    swanCup.position.set(-13, 4, -6);
    one.group.add(swanCup);
    for (let n = 0; n < 3; n += 1) one.wall([[-21 + n * 3.4, 17], [-19.6 + n * 3.4, 12.5], [-20.4 + n * 3.4, 6]], 0.3 + n * 0.45, 0.4, {z, wide: 1.7});
    one.wall(zigzag(-3, 17, 15, 5.5, 6), 2, 1, {z, wide: 1.8});
    const circle = one.wall(ring(9, 7.6, 4.7), 4, 1.2, {z, wide: 1.3});
    const starPoints = Array.from({length: 6}, (_, n) => [-5 + Math.sin(n * 4 * Math.PI / 5) * 5.4, 10.5 + Math.cos(n * 4 * Math.PI / 5) * 5.4]);
    const star = one.wall(dense(starPoints.map(([x, y]) => V(x, y, 0))).map((p) => [p.x, p.y]), 6, 1.4, {z, wide: 1.1});
    one.wall(wave(14, 16, 18, 2.4, 2), 8, 1, {z, wide: 2.2});
    paintOver(one, 11, 12);
    // the star bursts into black drops
    const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), M.ink, 160);
    drops.frustumCulled = false;
    const seeds = Array.from({length: 160}, () => [random() * 6.28, 5 + random() * 14, random(), 0.1 + random() * 0.34]);
    one.group.add(drops);
    const stand = new THREE.Object3D();
    one.moves.push((u) => {
      lamp.light(1 - smooth(circle.at + circle.dur * 0.85, circle.at + circle.dur, u));
      const past = u - star.at - star.dur;
      drops.visible = past > 0;
      seeds.forEach(([a, speed, depth, size], number) => {
        const way = (1 - Math.exp(-Math.max(0, past) * 2.4)) * speed / 2.4 * 2;
        stand.position.set(-5 + Math.cos(a) * way, 10.5 + Math.sin(a) * way - Math.max(0, past) ** 2 * 1.4, z + 0.4 + depth * way * 0.7);
        stand.scale.setScalar(size * clamp(1.6 - past * 0.4));
        stand.updateMatrix();
        drops.setMatrixAt(number, stand.matrix);
      });
      drops.instanceMatrix.needsUpdate = true;
    });
    one.shots = [{wide: [[-4, 12, 27], [-4, 11, -15]]}, {tip: [6, 1, 14]}, {wide: [[16, 7, 13], [8, 8, -14]]}, {tip: [-9, 3, 12]}, {wide: [[0, 14, 31], [0, 11, -15]]}, {tip: [5, 0, 19]}];
    one.hover = V(-20, 18, z);
  }

  // ---- 3. the hall of white pillars ----
  {
    const one = room("pillars", {sky: 0xd4ecdf});
    one.group.add(shell({floor: "mint", ground: "#d9ebe2", stripe: "#cbe3d8"}));
    const places = [[-21, -7], [-9, -10], [9, -10], [21, -7]];
    places.forEach(([x, z], n) => {
      const column = kit.pillar(27);
      column.position.set(x, 0, z);
      one.group.add(column);
      // tiger stripes that walk from pillar to pillar
      for (let k = 0; k < 3; k += 1) {
        const y = 6.5 + k * 3.6 + (n % 2);
        const points = Array.from({length: 9}, (_, m) => {
          const a = -1.25 + m / 8 * 2.5 - x * 0.02;
          const r = 1.66 - y * 0.008;
          return V(x + Math.sin(a) * r, y + Math.sin(m * 1.1) * 0.35 + m * 0.18, z + Math.cos(a) * r);
        });
        one.draw(points, 0.3 + n * 0.9 + k * 0.35, 0.35, {wide: 1.15 - k * 0.14, on: "wall", normal: (spot) => V(spot.x - x, 0, spot.z - z), snap: roundSide(x, z, (h) => 1.7 - (h - 1.5) * 0.0104)});
      }
    });
    const stand = group([0, 0, -2], one.group);
    stand.add(kit.lathe([[0, 0], [3.2, 0], [3.2, 0.8], [2.4, 1.3], [2.1, 6.2], [2.9, 6.8], [2.9, 7.3], [0, 7.3]], M.marble, 64));
    // the urn stands in two halves, so that the bolt can break it
    const halves = [-1, 1].map((side) => {
      const half = group([0, 7.3, 0], stand);
      const body = kit.mesh(new THREE.LatheGeometry([[0, 0], [1.3, 0], [1.3, 0.3], [0.45, 0.8], [0.6, 1.2], [2, 2.2], [2.25, 3.2], [1.5, 4], [1.15, 4.6], [1.7, 5.1], [1.55, 5.15], [0, 4.6]].map(([r, y]) => new THREE.Vector2(r, y)), 48,
        side > 0 ? 0 : Math.PI, Math.PI), M.glaze(0xf6f1ee, {side: THREE.DoubleSide}), null, half);
      body.userData.side = side;
      return half;
    });
    // the bolt is drawn on the wall behind the urn
    one.wall(dense([V(-6, 24, 0), V(-1, 17.5, 0), V(-4, 16.5, 0), V(1.5, 11, 0), V(-1, 10, 0), V(2.5, 6.5, 0)]).map((p) => [p.x, p.y]), 4.3, 0.7, {wide: 1.3, z: WALL_Z + 0.5});
    const flashMaterial = new THREE.MeshBasicMaterial({color: 0xdfe4ff});
    const flash = new THREE.Group();
    const way = [V(2, 30, -3), V(-1.4, 24, -1.5), V(0.8, 21, -2), V(-1.1, 17, -1.6), V(0.2, 12.4, -2)];
    way.slice(1).forEach((to, n) => flash.add(kit.tube([way[n], to], 0.2 - n * 0.025, flashMaterial, 1)));
    const light = new THREE.PointLight(0xb8c4ff, 0, 60, 1.4);
    light.position.set(0, 14, 2);
    one.group.add(flash, light);
    const strikeAt = 5.05 * BAR;
    one.floor(ring(0, -2, 6.5, 1.04, 1.2), 6, 1.2, {wide: 1.4});
    one.wall(wave(0, 19, 40, 3, 3), 7.5, 1, {wide: 2.6});
    paintOver(one, 10.35, 14);
    one.moves.push((u, s) => {
      const past = u - strikeAt;
      const isLit = past > 0 && past < 0.5 && Math.floor(past * 14) % 3 !== 2;
      flash.visible = isLit;
      light.intensity = isLit ? 900 : 0;
      const fall = Math.max(0, past);
      halves.forEach((half, n) => {
        const side = n ? 1 : -1;
        const lean = Math.min(1.9, fall * fall * 3.2);
        half.rotation.set(0, 0.6, -side * lean);
        half.position.set(side * Math.min(3.2, fall * 3), 7.3 - Math.min(5.4, fall * fall * 6) + s.kick * (fall ? 0 : 0.35), side * Math.min(2, fall));
      });
    });
    one.shots = [{wide: [[0, 13, 29], [0, 11, -8]]}, {tip: [7, 2, 13]}, {wide: [[-19, 6, 13], [-8, 11, -9]]}, {wide: [[5, 9, 19], [0, 9, -2]]}, {wide: [[2, 15, 24], [0, 14, -12]]},{wide: [[0, 24, 22], [0, 4, -5]]}];
    one.hover = V(-20, 16, -5);
  }

  // ---- 4. the dressing table with the great mirror ----
  {
    const one = room("mirror", {sky: 0xe6dcf2});
    one.group.add(shell({floor: "lilac", ground: "#e6dcf0", stripe: "#dbcfea"}));
    const mirror = kit.mirror(37, 17);
    mirror.position.set(0, 16.5, -16.9);
    one.group.add(mirror);
    one.group.add(kit.mesh(new THREE.BoxGeometry(34, 0.8, 8), M.rose, [0, 5.6, -13]));
    for (const x of [-15.5, -5, 5, 15.5]) one.group.add(kit.lathe([[0, 0], [0.9, 0], [0.4, 0.6], [0.75, 2.4], [0.35, 4], [0.7, 5.2], [0, 5.2]], M.white, 32).translateX(x).translateZ(-11));
    mesh(new THREE.BoxGeometry(34.2, 0.16, 8.2), M.gold, [0, 5.3, -13], one.group);
    for (const [x, colour, high] of [[-13, 0xf2a8b8, 3], [-10.5, 0xa8d8f0, 2.1], [12.5, 0xf6d890, 3.4], [15, 0xc8b0e8, 2.4]]) {
      one.group.add(kit.lathe([[0, 0], [1, 0], [1.2, 0.3], [1.15, high], [0.35, high + 0.5], [0.3, high + 0.9], [0, high + 0.9]], M.glaze(colour, {transparent: true, opacity: 0.75}), 8).translateX(x).translateY(6).translateZ(-12));
      ball(0.5, M.gold, [x, 6 + high + 1.3, -12], one.group);
    }
    const fish = kit.goldfish();
    fish.position.set(8.5, 6, -11.4);
    one.group.add(fish);
    const lamps = [-22.5, 22.5].map((x) => {
      const lamp = kit.lamp();
      lamp.position.set(x, 0, -11);
      one.group.add(lamp);
      return lamp;
    });
    // PJ ABSI, signed once, the right way round
    const high = 6.2;
    const widths = {P: 0.62, J: 0.66, " ": 0.3, A: 0.72, B: 0.64, S: 0.62, I: 0.08};
    const text = "PJ ABSI";
    const long = [...text].reduce((sum, one_) => sum + widths[one_] + 0.3, -0.3) * high * 0.72;
    let x = -long / 2;
    let bar = 0.7;
    for (const letter of text) {
      for (const [n, path] of (LETTERS[letter] ?? []).entries()) {
        const points = dense(path.map(([a, b]) => V(x + a * high * 0.72, 13 + b * high, 0)), 5);
        one.wall(points.map((p) => [p.x, p.y]), bar, n ? 0.2 : 0.75, {z: -16.8, wide: 0.85, thick: 0.16});
        bar += n ? 0.25 : 0.8;
      }
      x += (widths[letter] + 0.3) * high * 0.72;
    }
    one.wall(wave(0, 10.6, long * 0.9, 0.7, 1.2), bar, 0.7, {z: -16.8, wide: 0.9});
    one.wall([[-25, 24], [-23, 18], [-26, 13], [-22.5, 8]], bar + 1, 0.6, {wide: 2.4});
    one.wall([[22.5, 8], [26, 13], [23, 18], [25, 24]], bar + 1.7, 0.6, {wide: 2.4});
    one.floor(wave(0, 1, 30, 2.5, 1.5), bar + 2.5, 1, {wide: 2});
    one.moves.push((u, s) => {
      fish.move(u);
      lamps.forEach((lamp, n) => lamp.light(0.75 + (n ? s.snare : s.kick) * 0.5));
    });
    one.shots = [{wide: [[0, 15, 26], [0, 14.5, -16]]}, {tip: [5, 1, 14]}, {wide: [[-20, 16, 12], [-1, 15, -16]]}, {tip: [-6, 0, 13]}, {wide: [[0, 16, 20], [0, 15.5, -16]]}, {wide: [[17, 10, 8], [4, 12, -15]]}];
    one.hover = V(-14, 20, -14);
    one.letters = [-long / 2, long / 2];
  }

  // ---- 5. the cake shop ----
  {
    const one = room("sweets", {sky: 0xf6e4c8});
    one.group.add(shell({floor: "pale", ground: "#f8e8cc", stripe: "#f4ddbc", dot: "#fcf2e0"}));
    // the window: an awning with a scalloped edge over a long counter
    const stripes = [0xf4a8b8, 0xf8f4f0].map((colour) => M.soft(colour, {side: THREE.DoubleSide}));
    for (let n = 0; n < 24; n += 1) {
      const x = -34.5 + n * 3;
      mesh(new THREE.BoxGeometry(3, 0.14, 4.6), stripes[n % 2], [x, 26, -16], one.group).rotation.x = 0.55;
      mesh(new THREE.CircleGeometry(1.5, 24, Math.PI, Math.PI), stripes[n % 2], [x, 24.8, -14], one.group);
    }
    mesh(new THREE.BoxGeometry(62, 1, 9), M.marble, [0, 4.5, -11], one.group);
    mesh(new THREE.BoxGeometry(60, 4.2, 7.6), M.soft(0xa8d8cc), [0, 2, -11.4], one.group);
    mesh(new THREE.BoxGeometry(62.2, 0.18, 9.2), M.gold, [0, 4.1, -11], one.group);
    const cakes = [[-19, 3, 3.6, 1.7], [-8, 2, 3, 2.3], [3, 4, 4, 1.6], [14, 2, 3.2, 2], [23, 3, 2.8, 1.5]].map(([x, tiers, r, h], n) => {
      const stand = kit.cakeStand(r, 2);
      stand.position.set(x, 5, -11);
      const cake = kit.cake(tiers, r, h, [[M.pink, M.mint], [M.butter, M.pink], [M.blue, M.white], [M.lilac, M.butter], [M.mint, M.pink]][n]);
      cake.position.set(x, 7, -11);
      one.group.add(stand, cake);
      return cake;
    });
    const swan = kit.swan();
    swan.position.set(8.6, 5, -8);
    swan.rotation.y = -2.6;
    one.group.add(swan);
    one.wall(wave(-12, 21, 26, 2.2, 2), 0.2, 0.9, {wide: 2.6});
    // smeared round the front of the lowest tier of the middle cake
    one.draw(Array.from({length: 30}, (_, n) => {
      const a = -1.35 + n / 29 * 2.7;
      return V(Math.sin(a) * 4.14, 0.78 + Math.sin(n / 29 * 11) * 0.28, Math.cos(a) * 4.14);
    }), 1.3, 1, {wide: 0.95, on: "wall", parent: cakes[2], normal: (spot) => V(spot.x, 0, spot.z), snap: roundSide(0, 0, () => 4.13)});
    one.wall(zigzag(14, 19, 20, 5, 6), 2.4, 1, {wide: 2.2});
    one.floor(wave(-2, 0, 28, 3, 1.5), 3.5, 1, {wide: 2.4});
    one.wall(ring(-18, 17, 5), 4.6, 0.9, {wide: 2});
    paintOver(one, 6.65, 16);
    one.moves.push((u, s) => {
      cakes.forEach((cake, n) => {
        cake.position.y = 7 + (n % 2 ? s.snare : s.kick) * 1.1;
        cake.rotation.y = n === 2 ? 0 : u * 0.4 * (n % 2 ? 1 : -1);      // the middle one holds still, painted
      });
      swan.rotation.z = Math.sin(u * 2) * 0.04;
    });
    one.shots = [{wide: [[-8, 13, 24], [-3, 11, -12]]}, {tip: [6, 3, 14]}, {wide: [[12, 10, 8], [3, 8.5, -11]]}, {tip: [-9, 7, 19]}];
    one.hover = V(-22, 22, -12);
  }

  // ---- 6. the garden of hedges cut to balls ----
  {
    const one = room("garden", {sky: 0xbcd8f4});
    one.group.add(shell({floor: "mint", ground: "#c6def4", stripe: "#bdd6f0", dot: "#ffffff"}));
    for (let x = -34; x <= 34; x += 4.2) ball(3.4, M.soft(0x6faa84), [x, 2, -15.5 + Math.sin(x) * 0.5], one.group, [1, 1.3, 0.7]);
    const hedges = [[-17, -7, 3.6], [-8, -11, 2.8], [7, -9, 4], [18, -6, 3]].map(([x, z, r]) => {
      const tree = kit.hedge(r);
      tree.position.set(x, 0, z);
      one.group.add(tree);
      return tree;
    });
    const cat = kit.cat();
    cat.position.set(0, 0, -5);
    one.group.add(cat);
    one.floor(wave(0, 5, 30, 3.4, 2), 0.1, 0.8, {wide: 2.2});
    for (const [n, [x, z, r]] of [[7, -9, 4], [-17, -7, 3.6]].entries()) {
      one.draw(Array.from({length: 24}, (_, m) => {
        const a = -2 + m / 23 * 4.2;
        const by = r + 0.35;
        return V(x + Math.sin(a) * by, 3.4 + r + Math.sin(m / 23 * 5) * 0.5 + (m / 23 - 0.5) * 2, z + Math.cos(a) * by);
      }), 0.9 + n * 0.75, 0.7, {wide: 1.2, on: "wall", normal: (spot) => V(spot.x - x, spot.y - 3.4 - r, spot.z - z), snap: onBall(V(x, 3.4 + r, z), r * 1.09)});
    }
    one.wall(zigzag(0, 19, 34, 7, 7), 2.4, 0.7, {wide: 2.4});
    one.floor(ring(0, -5, 5.5, 1.03, 0.6), 3.1, 0.6, {wide: 1.5});
    paintOver(one, 4.35, 13);
    one.moves.push((u, s) => {
      cat.move(u * 1.2);
      hedges.forEach((tree, n) => {
        const beat = n % 2 ? s.snare : s.kick;
        tree.scale.set(1 + beat * 0.07, 1 - beat * 0.05, 1 + beat * 0.07);
        tree.rotation.y = u * 0.15;
      });
    });
    one.shots = [{wide: [[2, 13, 28], [0, 8, -8]]}, {tip: [6, 7, 13]}, {wide: [[-21, 7, 9], [-9, 8, -9]]}, {wide: [[0, 22, 18], [0, 2, -3]]}];
    one.hover = V(-14, 8, 5);
  }

  // ---- 7. the ties in a row ----
  {
    const one = room("ties", {sky: 0xf2d6d0});
    one.group.add(shell({floor: "rose", ground: "#f4d8d2", stripe: "#eecac6"}));
    mesh(new THREE.CylinderGeometry(0.28, 0.28, 60, 20), M.gold, [0, 20.6, -13], one.group).rotation.z = Math.PI / 2;
    const colours = ["#e890a4", "#88bcd8", "#e8c468", "#92c8ac", "#b49cd8"];
    const ties = Array.from({length: 13}, (_, n) => {
      const hung = kit.tie(colours[n % 5]);
      hung.scale.set(1.7, 1.45, 1.7);
      hung.position.set(-27 + n * 4.5, 20.4, -13);
      one.group.add(hung);
      return hung;
    });
    mesh(new THREE.BoxGeometry(44, 1.2, 6), M.marble, [0, 3.4, -12], one.group);
    for (let n = 0; n < 7; n += 1) one.group.add(kit.cup({material: [M.white, M.pink, M.blue][n % 3]}).translateX(-18 + n * 6).translateY(4).translateZ(-11));
    one.wall(wave(0, 15, 56, 1.4, 2.5), 0.15, 1.3, {z: -12.5, wide: 2});
    one.floor(zigzag(0, 0, 30, 6, 7), 1.6, 0.9, {wide: 2});
    one.moves.push((u, s) => ties.forEach((hung, n) => { hung.rotation.z = Math.sin(u * 4 + n * 0.7) * (0.05 + s.kick * 0.18); }));
    one.shots = [{wide: [[-12, 12, 15], [-4, 13, -13]]}, {wide: [[8, 16, 22], [0, 12, -13]]}];
    one.hover = V(-26, 16, -9);
  }

  // ---- 8. the long white wall of 64 strokes, and the rack of lipsticks ----
  {
    const one = room("levels", {sky: 0xe8e4f0});
    one.group.add(shell({floor: "pale", ground: "#f6f3f2", stripe: "#f2eeee", dot: "#f9f6f6"}));
    const COUNT = 64;
    const columns = Array.from({length: COUNT}, (_, n) => {
      const x = (n - (COUNT - 1) / 2) * 0.86;
      const stroke = buildStroke([V(x, 6.4, WALL_Z), V(x + 0.07, 11, WALL_Z), V(x - 0.05, 16, WALL_Z), V(x + 0.04, 22, WALL_Z)],{wide: 0.68, thick: 0.22, seed: n * 1.7});
      one.group.add(stroke);
      return stroke;
    });
    mesh(new THREE.BoxGeometry(58, 1.4, 7), M.marble, [0, 1.6, -9], one.group);
    mesh(new THREE.BoxGeometry(58.2, 0.2, 7.2), M.gold, [0, 1.1, -9], one.group);
    const rack = Array.from({length: 16}, (_, n) => {
      const stick = buildLipstick(random, starPaint, {hasCap: false});
      stick.scale.setScalar(0.62);
      stick.position.set(-24.4 + n * 3.25, 2.3, -9);
      stick.rotation.y = (n % 3) * 0.2 - 0.2;
      one.group.add(stick);
      return stick;
    });
    const fly = kit.fly();
    fly.scale.setScalar(1.7);
    fly.position.set(26.5, 2.3, -7.5);
    fly.rotation.y = -2.3;
    one.group.add(fly);
    one.moves.push((u, s, now) => {
      columns.forEach((column, n) => column.draw(0.04 + clamp(s.bands[Math.floor(n / COUNT * s.bands.length)]) ** 1.1 * 0.96));
      rack.forEach((stick, n) => stick.show({out: clamp(s.bands[Math.floor((n + 0.5) / 16 * s.bands.length)] * 1.1)}));
      fly.move(u);
    });
    one.shots = [{wide: [[0, 14, 30], [0, 11, -17]]}, {wide: [[-27, 9, 6], [-10, 11, -15]]}, {wide: [[8, 5, 7], [2, 8, -14]]}, {wide: [[24, 18, 10], [8, 12, -17]]}];
    // the lipstick rides over the wall from the low sounds to the high ones
    one.rider = (u, tip) => {
      const share = 0.5 - 0.42 * Math.cos(u * 0.62);
      tip.spot.set((share - 0.5) * COUNT * 0.86, 22.6 + Math.sin(u * 7.73) * 0.5, -14);
      tip.way.set(Math.sin(u * 0.62) >= 0 ? 1 : -1, 0, 0);
      tip.up.set(0.6, 0.75, 0.4).normalize();
    };
    one.hover = V(0, 26, -12);
  }

  // ---- 9. the wedding cake as high as a house ----
  {
    const one = room("wedding", {sky: 0xf6dce6});
    one.group.add(shell({floor: "rose", ground: "#f2d4e0", stripe: "#eac4d4", dot: "#fae8ee"}));
    const cake = kit.cake(5, 11, 4.4, [M.pink, M.white, M.mint, M.lilac, M.butter]);
    cake.position.set(0, 0, -5);
    one.group.add(cake);
    const fly = kit.fly();
    fly.scale.setScalar(2.1);
    fly.position.set(5.6, 13.25, 1);
    fly.rotation.y = -1.2;
    one.group.add(fly);
    for (const [from, y, r, bar] of [[-1.7, 2.2, 11.16, 0], [-1.2, 10.6, 7.36, 0.9]]) {
      one.draw(Array.from({length: 34}, (_, n) => {
        const a = from + n / 33 * 3.1;
        return V(Math.sin(a) * r, y + Math.sin(n / 33 * 12) * 1.1, Math.cos(a) * r);
      }), bar + 0.1, 0.8, {wide: 1.9, on: "wall", parent: cake, normal: (spot) => V(spot.x, 0, spot.z), snap: roundSide(0, 0, () => r - 0.02)});
    }
    one.wall(zigzag(-21, 18, 16, 8, 5), 2, 0.6, {wide: 3});
    one.wall(zigzag(21, 18, 16, 8, 5), 2.6, 0.6, {wide: 3});
    one.moves.push((u, s) => {
      fly.move(u);
      cake.position.y = s.kick * 0.5;
    });
    one.shots = [{wide: [[12, 15, 33], [0, 11, -5]]}, {tip: [5, 3, 14]}];
    one.hover = V(-10, 26, 0);
  }

  // ---- 10. the end: a cup on a white table, the black print of a kiss on its rim ----
  {
    const one = room("end", {sky: 0xf4e2dc});
    one.group.add(shell({floor: "rose", ground: "#f6e2de", stripe: "#f1d6d4"}));
    one.group.add(kit.table(9, 6));
    const cup = kit.cup({print: true});
    cup.position.set(-2.2, 6, 1);
    cup.scale.setScalar(1.6);
    cup.rotation.y = 0.28;
    one.group.add(cup);
    for (const [x, z, a] of [[-16, -8, 0.9], [15, -9, -0.9]]) one.group.add(kit.chair().translateX(x).translateZ(z).rotateY(a));
    one.shots = [{wide: [[0.5, 13, 20], [0.4, 9.2, 0]]}];
    one.hover = V(5.4, 6, 0);
  }

  // ---- a narrow picture sees far down and far up: things of each room on its floor, and swags high on its wall ----
  const colours = [0xf2a8b8, 0xa8d8f0, 0xf6d890, 0xc8b0e8, 0xa8dcc8];
  const pick = (n) => colours[n % colours.length];
  const hatBoxes = (n) => {
    const one = new THREE.Group();
    let y = 0;
    for (let k = 0; k < 2 + (n % 2); k += 1) {
      const r = 2.1 - k * 0.45;
      one.add(kit.lathe([[0, y], [r, y], [r, y + 1.3], [r + 0.14, y + 1.3], [r + 0.14, y + 1.75], [0, y + 1.75]], M.glaze(pick(n + k)), 40));
      kit.torus(r + 0.02, 0.09, M.gold, [0, y + 0.65, 0], one);
      y += 1.75;
    }
    for (const side of [-1, 1]) kit.torus(0.45, 0.13, M.gold, [side * 0.45, y + 0.15, 0], one).rotation.set(0.5, 0, side * 0.3);
    return one;
  };
  const books = (n) => {
    const one = new THREE.Group();
    let y = 0;
    for (let k = 0; k < 3 + (n * 3) % 5; k += 1) {
      const [w, h, d] = [3.2 + random(), 0.5 + random() * 0.35, 2.2 + random() * 0.6];
      const book = new THREE.Group();
      mesh(new THREE.BoxGeometry(w, h, d), M.soft(pick(n + k)), [0, 0, 0], book);
      mesh(new THREE.BoxGeometry(w - 0.16, h * 0.64, 0.1), M.sugar, [0.05, 0, d / 2 + 0.02], book);
      for (const x of [-w / 2 + 0.4, -w / 2 + 0.7]) mesh(new THREE.BoxGeometry(0.1, h + 0.03, d + 0.05), M.gold, [x, 0, 0], book);
      book.position.y = y + h / 2;
      book.rotation.y = (random() - 0.5) * 0.7;
      one.add(book);
      y += h;
    }
    return one;
  };
  const treat = (n) => {
    const one = new THREE.Group();
    one.add(kit.cakeStand(1.8, 2.2));
    const cake = kit.cake(2, 1.5, 0.9, [pick(n) === 0xf2a8b8 ? M.pink : M.butter, M.mint]);
    cake.position.y = 2.2;
    one.add(cake);
    return one;
  };
  const tea = (n) => {
    const one = new THREE.Group();
    one.add(kit.table(2.6, 3, M.rose));
    const thing = n % 2 ? kit.cup({material: M.blue}) : kit.teapot(M.mint);
    thing.position.y = 3;
    thing.scale.setScalar(0.65);
    one.add(thing);
    return one;
  };
  const urnOnFoot = () => {
    const one = kit.urn();
    one.scale.setScalar(0.75);
    return one;
  };
  const posy = (n) => {
    const one = new THREE.Group();
    one.add(kit.lathe([[0, 0], [1.1, 0], [0.5, 0.6], [1.5, 2.2], [1.6, 2.4], [0, 2.4]], M.white, 40));
    for (let k = 0; k < 16; k += 1) {
      const a = k * 2.4;
      const r = Math.sqrt(k / 16) * 1.5;
      ball(0.55, M.glaze(pick(n + (k % 3))), [Math.cos(a) * r, 3.3 - r * r * 0.3, Math.sin(a) * r], one, [1, 0.75, 1]);
      ball(0.5, M.soft(0x6faa84), [Math.cos(a) * r * 1.2, 2.6, Math.sin(a) * r * 1.2], one, [1, 0.4, 1]);
    }
    return one;
  };
  const pouffe = (n) => {
    const one = new THREE.Group();
    one.add(kit.lathe([[0, 0.5], [1.9, 0.6], [2.2, 1.5], [1.9, 2.4], [0, 2.7]], M.soft(pick(n)), 48));
    kit.torus(2.18, 0.1, M.gold, [0, 1.5, 0], one);
    for (let k = 0; k < 4; k += 1) ball(0.3, M.gold, [Math.cos(k * 1.57 + 0.78) * 1.4, 0.3, Math.sin(k * 1.57 + 0.78) * 1.4], one);
    return one;
  };
  const floorThings = {table: [treat, hatBoxes, posy, pouffe], books: [books, books, pouffe, books], pillars: [urnOnFoot, posy, urnOnFoot, posy], mirror: [hatBoxes, pouffe, posy, hatBoxes],
    sweets: [treat, tea, hatBoxes, treat], garden: [posy, urnOnFoot, posy, tea], ties: [hatBoxes, tea, pouffe, hatBoxes], wedding: [hatBoxes, posy, treat, hatBoxes], end: [posy, pouffe, treat, hatBoxes]};
  if (isTall) {
    for (const [name, list] of Object.entries(floorThings)) {
      [[-21, 9], [-13.5, 13], [-7.5, 8.5], [-1.5, 15], [5, 9.5], [11, 14], [17, 8], [23, 12], [-4, 22], [8, 21], [-16, 20], [19, 21]].forEach(([x, z], n) => {
        const thing = list[n % list.length](n);
        thing.position.set(x, 0, name === "wedding" ? z + 5 : z);
        thing.rotation.y = random() * 0.8 - 0.4;
        thing.scale.multiplyScalar(0.85 + random() * 0.3);
        rooms[name].group.add(thing);
      });
      // and near the wall, where the close looks go, clear of what is drawn on the floor
      const byWall = {books: [[-24, -8], [-18, -2], [-7, -9], [-2, -3], [3, -9], [17, -9], [23, -1], [14, 1], [-11, 3], [7, 3]],
        pillars: [[-15, -6], [15, -6], [-16, 2], [16, 2], [-11, 8], [11, 8], [0, -12], [-26, 0], [26, 0]],
        ties: [[-19, -6.5], [-10, -7], [-2, -6], [7, -7], [16, -6.5]], mirror: [[-21, -5], [-10, -6], [2, -6], [19, -6]]};
      (byWall[name] ?? []).forEach(([x, z], n) => {
        const thing = list[(n + 1) % list.length](n + 2);
        thing.position.set(x, 0, z);
        thing.rotation.y = random() * 0.8 - 0.4;
        rooms[name].group.add(thing);
      });
      // swags of blossom hung from gold bows, above all that is drawn
      for (let x = -32; x < 32; x += 9.2) {
        const curve = new THREE.QuadraticBezierCurve3(V(x, 26.2, WALL_Z + 1.2), V(x + 4.6, 22, WALL_Z + 1.4), V(x + 9.2, 26.2, WALL_Z + 1.2));
        for (let k = 0; k <= 16; k += 1) {
          const at = curve.getPoint(k / 16);
          ball(0.55 + Math.sin(k / 16 * Math.PI) * 0.3, k % 3 ? M.soft(0x8abc9a) : M.glaze(pick(k / 3 + 1)), [at.x, at.y + (random() - 0.5) * 0.3, at.z], rooms[name].group);
        }
        for (const side of [-1, 1]) kit.torus(0.6, 0.2, M.gold, [x + side * 0.6, 26.3, WALL_Z + 1.4], rooms[name].group).rotation.set(0, 0, side * 0.4);
      }
    }
  }

  rooms.shell = shell;
  rooms.pile = books;
  return rooms;
}

// ---- the painter: where the lipstick is, when the strokes are done in their turn ----

const ease = (k) => k * k * (3 - 2 * k) * 0.7 + k * 0.3;

export function paintRoom(room, u) {
  for (const item of room.strokes) item.mesh.draw(ease(clamp((u - item.at) / item.dur)) + Math.max(0, u - item.at - item.dur) * 1.2);
}

const tipOf = (item, share, into) => {
  item.mesh.tipAt(share, into);
  if (item.parent) {
    item.parent.updateMatrixWorld();
    into.spot.applyMatrix4(item.parent.matrixWorld);
  }
  // on a wall it leans up and aside, so that it is seen along its length, never from its foot
  if (item.isWall) into.up.addScaledVector(UP, 1.1).addScaledVector(V(1, 0, 0), 1.0).normalize();
  return into;
};
const from = newTip();
const to = newTip();

// into `tip` = where the tip is at `u`; gives back how far it spins and how much it is at work
export function tipAt(room, u, tip) {
  if (room.rider) {
    room.rider(u, tip);
    return {spin: 0};
  }
  const list = room.strokes;
  const now = list.findLast((item) => u >= item.at);
  if (now && u <= now.at + now.dur) {
    tipOf(now, ease((u - now.at) / now.dur), tip);
    return {spin: 0};
  }
  const next = list.find((item) => item.at > u);
  if (now) tipOf(now, 1, from);
  else {
    from.spot.copy(room.hover);
    from.way.set(1, 0, 0);
    from.up.copy(UP);
  }
  if (next) tipOf(next, 0, to);
  else {
    to.spot.copy(from.spot).add(V(0, 3.5, 4));
    to.way.copy(from.way);
    to.up.copy(UP);
  }
  const left = now ? now.at + now.dur : (next ? Math.max(0, next.at - BAR_GUESS * 2) : 0);
  const till = next ? next.at : left + 1.2;
  const k = smooth(left, till, u);
  tip.spot.lerpVectors(from.spot, to.spot, k).addScaledVector(UP, Math.sin(Math.PI * k) * Math.min(5, from.spot.distanceTo(to.spot) * 0.25 + 1));
  tip.way.lerpVectors(from.way, to.way, k).normalize();
  tip.up.lerpVectors(from.up, to.up, k).normalize();
  // in flight it never points its foot at the camera
  tip.way.z *= 1 - 0.75 * Math.sin(Math.PI * k);
  tip.way.normalize();
  if (!next) tip.spot.y += Math.sin(u * 2.4) * 0.3;
  return {spin: next ? mix(0, Math.PI * 2, k) : 0};
}
const BAR_GUESS = 1.625;
