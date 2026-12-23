// What the road of the effect `downhill` does besides bending: a stair street, a market it goes straight through, whose stalls burst, a ride
// over the roofs, and a ski jump on a wooden trestle. `surface` says how high the wheels stand above the plain road at each metre.
import * as THREE from "three";
import {groundAt, setPits} from "./downhill-course.js";
import {ball, bar, box, buildBin, can, matte, tube} from "./pinball-shapes.js";
import {plaster, tiles} from "./downhill-skins.js";
import {clamp, mix, smooth} from "./song.js";

const STEP = 2.6;                   // m of one stair

const make = (build) => {
  const bin = buildBin();
  build((geometry, material, spot) => bin.add(geometry, material, spot));
  return bin.finish(new THREE.Group());
};

// a band along the road through `profile` of [off, up] points
function band(course, from, to, profile, material, {every = 1.6, tile = 3} = {}) {
  const spots = [];
  const uvs = [];
  const index = [];
  const rows = Math.ceil((to - from) / every) + 1;
  const point = new THREE.Vector3();
  for (let row = 0; row < rows; row += 1) {
    const s = from + ((to - from) * row) / (rows - 1);
    let along = 0;
    profile.forEach(([off, up], n) => {
      if (n) along += Math.hypot(off - profile[n - 1][0], up - profile[n - 1][1]);
      course.spot(s, off, up, point);
      spots.push(point.x, point.y, point.z);
      uvs.push(s / tile, along / tile);
    });
    if (row) for (let n = 0; n < profile.length - 1; n += 1) {
      const a = (row - 1) * profile.length + n;
      const b = row * profile.length + n;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// where each work lies, in seconds of the song; the course turns them into metres
export const WORKS = {stairs: [9, 15.5], market: [17.5, 26], ski: [88.5, 94.5], roofs: [101, 115]};

// `beat` gives the beat nearest to a second: the ski jump and the gaps between the roofs are taken off on one
export function planRoadworks(course, beat) {
  const metres = Object.fromEntries(Object.entries(WORKS).map(([name, [from, to]]) => [name, {from: course.wayAt(from), to: course.wayAt(to)}]));
  const ski = metres.ski;
  ski.lip = course.wayAt(beat(WORKS.ski[0] + (WORKS.ski[1] - WORKS.ski[0]) * 0.4));
  ski.land = Math.min(ski.to - 6, ski.lip + 46);
  // two streets between the houses: the car leaves one roof on a beat and lands on the next
  metres.roofs.gaps = [105.4, 110.2].map((t) => {
    const takeOff = course.wayAt(beat(t));
    return {takeOff, from: takeOff + 1.6, to: takeOff + 8.6, land: takeOff + 10.5};
  });
  // the whole ground under the roofs lies deep, under the road too, so a street is seen through each gap
  setPits([{from: metres.roofs.from, to: metres.roofs.to, deep: 9, edge: -2},{from: ski.from + 6, to: ski.land - 6, deep: 14, edge: 3.6},
           {from: course.landFrom[5] - 30, to: course.length + 200, deep: 3.5, edge: 10, half: -1},
           // behind the beach the hill goes under on the sea's side, or it hangs over the water as a dark slab
           {from: course.landFrom[5] - 300, to: course.landFrom[5] - 30, deep: 48, edge: 14, half: -1}]);
  return metres;
}

export function buildRoadworks(course, metres, random, timeAt) {
  const group = new THREE.Group();
  const {stairs, market, ski, roofs} = metres;
  const stone = matte(0xd8c4a4, {roughness: 0.9});
  const nose = matte(0xf2e6cc, {roughness: 0.6});
  const dark = matte(0x8a6a52, {roughness: 0.9});
  const wood = matte(0x9a6a3c, {roughness: 0.75});
  const wall = plaster([0.5, 0.5]);
  const tile = tiles([1, 1]);
  const here = {pos: new THREE.Vector3(), ahead: new THREE.Vector3(), side: new THREE.Vector3()};
  const level = (s) => course.read(s, here).pos.y;

  // how high above the plain road the wheels stand
  const surface = (s) => {
    if (s > stairs.from && s < stairs.to) return Math.max(0, level(stairs.from + Math.floor((s - stairs.from) / STEP) * STEP) - level(s)) + 0.04;
    if (s > ski.lip - 16 && s <= ski.lip) return 3.2 * ((s - ski.lip + 16) / 16) ** 2;
    return 0;
  };

  // 1. The stair street: each stair is flat, so its front edge stands clear of the road below, with side walls and iron lamps
  {
    const bin = buildBin();
    for (let s = stairs.from; s < stairs.to - 0.5; s += STEP) {
      const top = level(s);
      const road = course.read(s + STEP / 2);
      const centre = road.pos.clone();
      const turn = {y: -road.heading};
      bin.add(box(7.2, 0.7, STEP + 0.06, 0.06), stone, {x: centre.x, y: top - 0.31, z: centre.z, ry: turn.y});
      const edge = course.spot(s + STEP - 0.12, 0);
      bin.add(box(7.3, 0.14, 0.3, 0.06), nose, {x: edge.x, y: top + 0.02, z: edge.z, ry: -course.read(s + STEP).heading});
      for (const half of [-1, 1]) {
        const at = course.spot(s + STEP / 2, half * 4.2);
        bin.add(box(0.7, 1.5 + (Math.floor(s) % 3) * 0.15, STEP + 0.1, 0.12), dark, {x: at.x, y: top + 0.2, z: at.z, ry: turn.y});
        bin.add(box(0.86, 0.16, STEP + 0.16, 0.06), nose, {x: at.x, y: top + 1.02 + (Math.floor(s) % 3) * 0.075, z: at.z, ry: turn.y});
      }
    }
    group.add(bin.finish(new THREE.Group()));
  }

  // 2. The market: stalls stand in the road, and each bursts apart as the car reaches it
  const awnings = [0xd8362c, 0x2a6ab8, 0xe8a018, 0x2a8a5a].map((colour) => matte(colour, {roughness: 0.85, side: THREE.DoubleSide}));
  const linen = matte(0xf6eedc, {roughness: 0.85, side: THREE.DoubleSide});
  const fruit = [0xff8a14, 0xd8202a, 0x6ab82a, 0xf2d21a, 0x7a2a7a].map((colour) => matte(colour, {roughness: 0.4}));
  const stalls = [];
  const fruitShape = new THREE.IcosahedronGeometry(0.15, 1);
  for (let s = market.from + 6, number = 0; s < market.to - 4; s += 10.5, number += 1) {
    const road = course.read(s);
    const off = number % 2 ? 1.5 : -1.5;
    const foot = course.spot(s, off);
    const pieces = [];
    const add = (mesh, at, turn = [0, -road.heading, 0]) => {
      const world = foot.clone().addScaledVector(road.side, at[0]).addScaledVector(road.ahead, at[2]);
      world.y += at[1];
      mesh.position.copy(world);
      mesh.rotation.set(...turn);
      mesh.castShadow = true;
      group.add(mesh);
      // where it flies when hit: away from the car's way, up and on
      const fling = road.ahead.clone().multiplyScalar(9 + random() * 12).addScaledVector(road.side, (at[0] + off * 0.6) * (2 + random() * 3) + (random() - 0.5) * 5);
      fling.y = 4 + random() * 8 + at[1] * 1.5;
      pieces.push({mesh, home: world, turn: mesh.rotation.clone(), fling, spin: [random() * 9 - 4, random() * 9 - 4, random() * 9 - 4]});
    };
    for (const x of [-1.3, 1.3]) for (const z of [-0.8, 0.8]) add(new THREE.Mesh(can(0.07, 0.08, 2.5, 8), wood), [x, 1.25, z]);
    for (let n = 0; n < 9; n += 1) add(new THREE.Mesh(box(0.34, 0.06, 2.1, 0.02), n % 2 ? linen : awnings[number % 4]), [-1.36 + n * 0.34, 2.55 + Math.sin((n / 8) * Math.PI) * 0.25, 0]);
    for (let n = 0; n < 3; n += 1) add(new THREE.Mesh(box(2.6, 0.09, 0.42, 0.03), wood), [0, 0.95, -0.45 + n * 0.45]);
    for (let n = 0; n < 4; n += 1) add(new THREE.Mesh(box(0.6, 0.32, 0.5, 0.05), dark), [-0.95 + n * 0.63, 1.17, 0]);
    for (let n = 0; n < 44; n += 1) add(new THREE.Mesh(fruitShape, fruit[Math.floor(n / 9) % 5]), [-1.2 + (n % 11) * 0.23, 1.42 + (n % 4) * 0.08, -0.25 + Math.floor(n / 11) * 0.17]);
    stalls.push({s, off, t: timeAt(s - 2.2), pieces, floor: foot.y});
  }
  // the standing stalls at both sides, under the house walls
  for (let s = market.from; s < market.to; s += 5.5) for (const half of [-1, 1]) {
    const at = course.spot(s + random() * 2, half * (5.2 + random() * 1.2));
    const colour = awnings[Math.floor(random() * 4)];
    const own = make((add) => {
      for (const x of [-1.1, 1.1]) add(can(0.06, 0.06, 2.2, 6), wood, {x, y: 1.1});
      for (let n = 0; n < 7; n += 1) add(box(0.36, 0.05, 1.3, 0.02), n % 2 ? linen : colour, {x: -1.08 + n * 0.36, y: 2.25, z: 0.2, rx: 0.3});
      add(box(2.3, 0.1, 0.9, 0.03), wood, {y: 0.9});
      for (let n = 0; n < 24; n += 1) add(fruitShape, fruit[Math.floor(n / 5) % 5], {x: -0.95 + (n % 8) * 0.27, y: 1.05 + (n % 3) * 0.05, z: -0.3 + Math.floor(n / 8) * 0.3});
    });
    own.position.copy(at);
    own.rotation.y = -course.read(s).heading + (half > 0 ? -Math.PI / 2 : Math.PI / 2);
    group.add(own);
  }

  // 3. Over the roofs: three houses in a row with a street between each, their decks of tiles along the ridge, the two slopes, gables,
  // chimneys and dormers, the walls below with their windows, the street with its lamps down under, and tiles that slide off as the car passes
  const loose = [];
  let looseMesh = null;
  {
    const paintOf = (colour) => new THREE.MeshStandardMaterial({color: colour, map: tile.map, normalMap: tile.normalMap, roughness: 0.7, side: THREE.DoubleSide});
    const decks = [paintOf(0xd0582e), paintOf(0xb0644a), paintOf(0xe07830)];
    const roofDark = paintOf(0x8a3626);
    const walls = [0xf0b878, 0xf2dcae, 0xd8786a].map((colour) => new THREE.MeshStandardMaterial({color: colour, map: wall.map, normalMap: wall.normalMap, roughness: 0.95, side: THREE.DoubleSide}));
    const cobble = matte(0x6a6068, {roughness: 0.7, side: THREE.DoubleSide});
    const kerb = matte(0xb8a890, {roughness: 0.8, side: THREE.DoubleSide});
    const glass = new THREE.MeshStandardMaterial({color: 0x28405a, roughness: 0.05, metalness: 0.9});
    const bulb = new THREE.MeshBasicMaterial({color: 0xffd890});
    const iron = matte(0x3a3640, {roughness: 0.5, metalness: 0.6});
    const [from, to] = [roofs.from + 1, roofs.to - 1];
    const blocks = [[from, roofs.gaps[0].from], [roofs.gaps[0].to, roofs.gaps[1].from], [roofs.gaps[1].to, to]];
    group.add(band(course, from - 4, to + 4, [[-6.4, -8.95], [6.4, -8.95]], cobble));
    group.add(band(course, from - 4, to + 4, [[-1.6, -8.9], [1.6, -8.9]], kerb));
    const bin = buildBin();
    blocks.forEach(([a, b], number) => {
      group.add(band(course, a, b, [[-3.7, 0.07], [0, 0.1], [3.7, 0.07]], decks[number]));
      for (const half of [-1, 1]) {
        group.add(band(course, a, b, [[half * 3.7, 0.07], [half * 6.6, -2.3]], roofDark));
        group.add(band(course, a, b, [[half * 6.3, -2.3], [half * 6.3, -9.5]], walls[number], {tile: 4}));
        // the ridge along each edge: a row of rounded ridge tiles
        for (let s = a; s < b - 0.3; s += 0.7) {
          const road = course.read(s + 0.35);
          const at = course.spot(s + 0.35, half * 3.78);
          bin.add(can(0.14, 0.17, 0.72, 8), roofDark, {x: at.x, y: at.y + 0.16, z: at.z, rx: Math.PI / 2, ry: -road.heading, order: "YXZ"});
        }
      }
      // the gable ends that close each house at a street
      for (const [s, way] of [[a, 1], [b, -1]]) {
        const road = course.read(s);
        const centre = course.spot(s + way * 0.2, 0);
        const set = {x: centre.x, z: centre.z, ry: -road.heading};
        bin.add(box(12.6, 6.8, 0.4, 0.05), walls[number], {...set, y: centre.y - 5.7});
        bin.add(box(7.4, 2.3, 0.4, 0.05), walls[number], {...set, y: centre.y - 1.15});
        bin.add(box(7.7, 0.22, 0.6, 0.06), nose, {...set, y: centre.y - 0.02});
        for (const x of [-4.2, -1.6, 1.6, 4.2]) {
          const spot = centre.clone().addScaledVector(road.side, x).addScaledVector(road.ahead, -way * 0.22);
          for (const y of [-3.6, -6.4]) {
            bin.add(box(1.0, 1.4, 0.16, 0.04), glass, {x: spot.x, y: centre.y + y, z: spot.z, ry: -road.heading});
            bin.add(box(1.3, 0.14, 0.4, 0.05), nose, {x: spot.x, y: centre.y + y - 0.8, z: spot.z, ry: -road.heading});
          }
        }
      }
      for (let s = a + 2; s < b - 1.5; s += 4.2) for (const half of [-1, 1]) {
        const road = course.read(s);
        const at = course.spot(s, half * 6.38);
        for (const y of [-4.2, -6.8]) {
          bin.add(box(0.16, 1.5, 1.0, 0.04), glass, {x: at.x, y: at.y + y, z: at.z, ry: -road.heading});
          bin.add(box(0.5, 0.16, 1.3, 0.05), nose, {x: at.x, y: at.y + y - 0.85, z: at.z, ry: -road.heading});
        }
        const choice = random();
        if (choice < 0.5) {
          const chimney = course.spot(s + 1.6, half * 4.6);
          const high = 1.3 + random() * 1.1;
          bin.add(box(0.7, high + 1.2, 0.8, 0.1), walls[(number + 1) % 3], {x: chimney.x, y: chimney.y + high / 2 - 1.3, z: chimney.z, ry: -road.heading});
          bin.add(box(0.95, 0.2, 1.05, 0.06), roofDark, {x: chimney.x, y: chimney.y + high - 0.7, z: chimney.z, ry: -road.heading});
          for (const x of [-0.16, 0.16]) bin.add(can(0.09, 0.12, 0.45, 8), decks[2], {x: chimney.x + x, y: chimney.y + high - 0.4, z: chimney.z});
        } else if (choice < 0.8) {
          // a dormer: a little window house standing out of the slope, with its own two roofs
          const spot = course.spot(s + 1.2, half * 5.0);
          const set = {x: spot.x, z: spot.z, ry: -road.heading};
          bin.add(box(1.2, 1.3, 1.3, 0.05), walls[(number + 2) % 3], {...set, y: spot.y - 0.75});
          const front = course.spot(s + 1.2, half * 5.64);
          bin.add(box(0.12, 0.75, 0.75, 0.03), glass, {x: front.x, y: front.y - 0.7, z: front.z, ry: -road.heading});
          for (const lean of [-1, 1]) {
            const slope = spot.clone().addScaledVector(road.ahead, lean * 0.4);
            bin.add(box(1.45, 0.14, 1.0, 0.04), decks[number], {x: slope.x, z: slope.z, y: spot.y + 0.12, ry: -road.heading, rx: lean * 0.55, order: "YXZ"});
          }
        }
      }
    });
    // lamps and a stall down in each street, seen through the gap
    for (const gap of roofs.gaps) for (const [off, along] of [[-4.6, 1.2], [-1.8, 5.4], [2.4, 1.6], [4.8, 5.2]]) {
      const at = course.spot(gap.from + along, off);
      bin.add(can(0.07, 0.09, 3.2, 8), iron, {x: at.x, y: at.y - 7.4, z: at.z});
      bin.add(ball(0.24, 12, 8), bulb, {x: at.x, y: at.y - 5.7, z: at.z});
    }
    group.add(bin.finish(new THREE.Group()));
    // the tiles that come loose
    looseMesh = new THREE.InstancedMesh(box(0.5, 0.09, 0.42, 0.02), paintOf(0xf08a40), 140);
    looseMesh.castShadow = true;
    looseMesh.frustumCulled = false;
    group.add(looseMesh);
    for (let number = 0; number < 140; number += 1) {
      const [a, b] = blocks[number % 3];
      const s = a + 1 + random() * Math.max(1, b - a - 2);
      const road = course.read(s);
      loose.push({s, half: random() < 0.5 ? -1 : 1, down: 0.15 + random() * 1.6, t: timeAt(s) - 0.35 + random() * 0.5, spin: random() * 6 - 3, at: course.spot(s, 0), side: road.side.clone(), heading: road.heading});
    }
  }

  // 4. The ski jump: a boarded in-run that bends up to its lip on a trestle of timber, red edges, flags along the landing
  {
    const boards = matte(0xc89458, {roughness: 0.7});
    const red = matte(0xd8282a, {roughness: 0.5});
    const bin = buildBin();
    for (let s = ski.lip - 30; s < ski.lip; s += 1.1) {
      const up = surface(s);
      const next = surface(Math.min(ski.lip, s + 1.1));
      const road = course.read(s + 0.55);
      const at = road.pos;
      const pitch = Math.atan((level(s + 1.1) + next - level(s) - up) / 1.1);
      const set = {x: at.x, z: at.z, ry: -road.heading, rx: pitch, order: "YXZ"};
      bin.add(box(6.8, 0.2, 1.04, 0.04), boards, {...set, y: at.y + (up + next) / 2 - 0.08});
      for (const half of [-1, 1]) {
        const side = course.spot(s + 0.55, half * 3.55);
        bin.add(box(0.3, 0.55, 1.16, 0.06), red, {...set, x: side.x, z: side.z, y: side.y + (up + next) / 2 + 0.12});
        if (Math.round((s - ski.lip) / 1.1) % 3 === 0) {
          const top = side.y + (up + next) / 2 - 0.2;
          bin.add(bar([side.x, top - 16, side.z], [side.x, top, side.z], 0.2, 8), wood);
          const low = course.spot(s + 3.9, half * 3.55);
          bin.add(bar([side.x, top - 1, side.z], [low.x, low.y - 9, low.z], 0.11, 6), wood);
          bin.add(bar([side.x, top - 9, side.z], [low.x, low.y - 1, low.z], 0.11, 6), wood);
          const across = course.spot(s + 0.55, -half * 3.55);
          bin.add(bar([side.x, top - 2.5, side.z], [across.x, top - 6.5, across.z], 0.1, 6), wood);
        }
      }
    }
    const flags = [0xd8282a, 0x1f62c8].map((colour) => matte(colour, {side: THREE.DoubleSide}));
    for (let s = ski.land - 4, n = 0; s < ski.land + 26; s += 3.2, n += 1) for (const half of [-1, 1]) {
      const at = course.spot(s, half * 4.4);
      bin.add(can(0.04, 0.05, 2.4, 6), wood, {x: at.x, y: at.y + 1.1, z: at.z});
      bin.add(new THREE.PlaneGeometry(1.1, 0.6), flags[n % 2], {x: at.x + half * 0.55, y: at.y + 2.0, z: at.z, ry: -course.read(s).heading});
    }
    group.add(bin.finish(new THREE.Group()));
  }

  // the slope of a roof: 2.9 m out for 2.37 m down, 3.75 m long
  const holder = new THREE.Object3D();
  group.show = (t) => {
    loose.forEach(({half, down, t: from, spin, at, side, heading}, number) => {
      const age = Math.max(0, t - from);
      const slid = down + 2.4 * age * age;
      const over = Math.max(0, age - Math.sqrt(Math.max(0, 3.75 - down) / 2.4));
      const along = Math.min(slid, 3.75) + over * 2.5;
      const off = half * (3.7 + along * 0.774);
      holder.position.copy(at).addScaledVector(side, off);
      holder.position.y += Math.max(-8.8, 0.14 - Math.min(slid, 3.75) * 0.633 - over * 4.3 - over * over * 6);
      holder.rotation.set(over * spin * 2, -heading + over * spin, -half * 0.68 - over * 3 * half);
      holder.updateMatrix();
      looseMesh.setMatrixAt(number, holder.matrix);
    });
    looseMesh.instanceMatrix.needsUpdate = true;
    for (const stall of stalls) {
      const age = t - stall.t;
      for (const piece of stall.pieces) {
        if (age <= 0) {
          piece.mesh.position.copy(piece.home);
          piece.mesh.rotation.copy(piece.turn);
          continue;
        }
        const air = Math.min(age, 2.6);
        piece.mesh.position.copy(piece.home).addScaledVector(piece.fling, (1 - Math.exp(-air * 0.9)) / 0.9);
        piece.mesh.position.y = Math.max(stall.floor - 0.166 * (piece.mesh.position.distanceTo(piece.home)) + 0.12, piece.home.y + piece.fling.y * air - 7 * air * air);
        piece.mesh.rotation.set(piece.turn.x + piece.spin[0] * air, piece.turn.y + piece.spin[1] * air, piece.turn.z + piece.spin[2] * air);
      }
    }
  };
  group.surface = surface;
  group.stalls = stalls;
  return group;
}
