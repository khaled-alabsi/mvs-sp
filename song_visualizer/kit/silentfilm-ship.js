// The steamer behind the burnt film of the effect `silentfilm`: a hull of riveted plates with rows of lit round windows, two decks and a
// bridge, rails, masts with their ropes, lifeboats on davits, two funnels and the smoke the wind lays flat. Her bow points to +x, the water
// stands at y 0.
import * as THREE from "three";
import {canvas} from "./silentfilm-paint.js";
import {clamp, mix, smooth} from "./song.js";

const LONG = 36;
const KEEL = -3.4;
const beamAt = (s) => 4.1 * Math.max(0, Math.sin(Math.PI * clamp(s * 0.87 + 0.13))) ** 0.6;
const deckAt = (s) => 3.5 + 1.9 * Math.abs(s - 0.45) ** 2.4 * 4;
// a place on the hull: `s` from stern to bow, `w` from -1 (one rail) over 0 (the keel) to 1 (the other)
function hullSpot(s, w) {
  const v = Math.abs(w);
  const y = mix(KEEL + 2.6 * (smooth(0.82, 1, s) + smooth(0.16, 0, s)), deckAt(s), v);
  const x = (s - 0.5) * LONG + v ** 1.6 * 2.6 * smooth(0.8, 1, s) - v * 1.2 * smooth(0.18, 0, s);
  return new THREE.Vector3(x, y, Math.sign(w) * beamAt(s) * Math.sin(v * Math.PI / 2) ** 0.38);
}

// the hull's skin, painted by height: plates, rivets, the windows, the red below the water
function hullPictures(random) {
  const [wide, high] = [4096, 768];
  const row = (y) => (1 - (y - KEEL) / 9) * high;
  const windows = [];
  for (const [y, step, r] of [[1.15, 1.05, 0.2], [2.55, 0.92, 0.24]]) for (let x = -15.4; x < 15.6; x += step) windows.push([((x / LONG) + 0.5) * wide, row(y), r / 9 * high]);
  const draw = (isGlow) => canvas(wide, high, (pen) => {
    pen.fillStyle = isGlow ? "#000" : "#1d2740"; pen.fillRect(0, 0, wide, high);
    if (!isGlow) {
      pen.fillStyle = "#8a1f18"; pen.fillRect(0, row(0.35), wide, high);
      pen.fillStyle = "#e8d8b0"; pen.fillRect(0, row(0.62), wide, row(0.35) - row(0.62));
      for (let number = 0; number < 2600; number += 1) {
        const [x, y] = [random() * wide, random() * high];
        pen.fillStyle = random() < 0.6 ? `rgba(0,0,0,${random() * 0.18})` : `rgba(130,90,60,${random() * 0.2})`;
        pen.fillRect(x, y, 2 + random() * 5, 8 + random() * 60);                        // weather and rust
      }
      for (let y = 3.6, plate = 0; y > KEEL; y -= 0.95, plate += 1) {
        pen.fillStyle = "rgba(0,0,0,0.55)"; pen.fillRect(0, row(y), wide, 3);
        pen.fillStyle = "rgba(160,190,240,0.3)"; pen.fillRect(0, row(y) + 3, wide, 2);
        for (let x = (plate % 2) * 110; x < wide; x += 220) {
          pen.fillStyle = "rgba(0,0,0,0.5)"; pen.fillRect(x, row(y), 3, row(y - 0.95) - row(y));
          for (let at = row(y) + 9; at < row(y - 0.95); at += 14) { pen.fillStyle = "rgba(170,195,235,0.5)"; pen.beginPath(); pen.arc(x + 9, at, 2.2, 0, 7); pen.fill(); }
        }
        for (let x = 0; x < wide; x += 15) { pen.fillStyle = "rgba(170,195,235,0.45)"; pen.beginPath(); pen.arc(x, row(y) + 10, 2.2, 0, 7); pen.fill(); }
      }
    }
    windows.forEach(([x, y, r], number) => {
      const isLit = (number * 7) % 11 !== 3;
      if (!isGlow) {
        pen.fillStyle = "#c8a24a"; pen.beginPath(); pen.ellipse(x, y, r * 1.0, r * 1.45, 0, 0, 7); pen.fill();
        pen.fillStyle = isLit ? "#ffd98a" : "#20304a"; pen.beginPath(); pen.ellipse(x, y, r * 0.68, r * 1.02, 0, 0, 7); pen.fill();
      } else if (isLit) {
        const fade = pen.createRadialGradient(x, y, 0, x, y, r * 1.1);
        fade.addColorStop(0, "#fff0c0"); fade.addColorStop(0.6, "#ffb448"); fade.addColorStop(1, "#000");
        pen.fillStyle = fade; pen.beginPath(); pen.ellipse(x, y, r * 0.72, r * 1.08, 0, 0, 7); pen.fill();
      }
    });
  }, {isColour: true});
  return [draw(false), draw(true)];
}

// a long low house on deck: round ends, a row of tall lit windows, and a roof that stands a little out
function deckHouse(random, {long, wide, high, windows}) {
  const skin = (isGlow) => canvas(1024, 160, (pen) => {
    pen.fillStyle = isGlow ? "#000" : "#e6dcc4"; pen.fillRect(0, 0, 1024, 160);
    for (let n = 0; n < windows; n += 1) {
      const x = (n + 0.5) * (1024 / windows);
      const half = 1024 / windows * 0.24;
      if (!isGlow) { pen.fillStyle = "#6a4a28"; pen.fillRect(x - half - 4, 36, half * 2 + 8, 92); }
      pen.fillStyle = (n * 5) % 7 === 2 ? (isGlow ? "#000" : "#2a3a54") : isGlow ? "#d08830" : "#ffd27a";
      pen.fillRect(x - half, 40, half * 2, 84);
      if (!isGlow) { pen.fillStyle = "#6a4a28"; pen.fillRect(x - 2, 40, 4, 84); }
    }
    if (!isGlow) for (let x = 0; x < 1024; x += 14) { pen.fillStyle = "rgba(90,70,50,0.6)"; pen.beginPath(); pen.arc(x, 12, 2.4, 0, 7); pen.arc(x, 148, 2.4, 0, 7); pen.fill(); }
  });
  const half = long / 2 - wide / 2;
  const outline = (grow) => {
    const shape = new THREE.Shape();
    const r = wide / 2 + grow;
    shape.moveTo(-half, -r);
    shape.lineTo(half, -r);
    shape.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2);
    shape.lineTo(-half, r);
    shape.absarc(-half, 0, r, Math.PI / 2, Math.PI * 1.5);
    return shape;
  };
  const group = new THREE.Group();
  const points = outline(0).getSpacedPoints(96);
  const [spots, uvs, index] = [[], [], []];
  points.forEach(({x, y}, number) => {
    spots.push(x, 0, y, x, high, y);
    uvs.push(number / (points.length - 1) * 2, 0, number / (points.length - 1) * 2, 1);
    if (number) { const a = number * 2 - 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const wall = new THREE.BufferGeometry();
  wall.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  wall.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  wall.setIndex(index);
  wall.computeVertexNormals();
  const [map, glow] = [skin(false), skin(true)];
  map.wrapS = glow.wrapS = THREE.RepeatWrapping;
  group.add(new THREE.Mesh(wall, new THREE.MeshStandardMaterial({map, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 0.85, roughness: 0.6, side: THREE.DoubleSide})));
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(0.35), {depth: 0.16, bevelEnabled: false}).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x8a5a38, roughness: 0.7}));
  roof.position.y = high + 0.16;
  group.add(roof);
  group.userData.edge = outline(0.25).getSpacedPoints(110).map(({x, y}) => new THREE.Vector3(x, high + 0.16, y));
  return group;
}

export function buildShip(random) {
  const ship = new THREE.Group();
  const [skin, glow] = hullPictures(random);
  const [ALONG, ROUND] = [90, 36];
  const [spots, uvs, index] = [[], [], []];
  for (let i = 0; i <= ALONG; i += 1) {
    for (let n = 0; n <= ROUND; n += 1) {
      const spot = hullSpot(i / ALONG, n / ROUND * 2 - 1);
      spots.push(spot.x, spot.y, spot.z);
      uvs.push(i / ALONG, (spot.y - KEEL) / 9);
    }
    if (i) for (let n = 0; n < ROUND; n += 1) {
      const a = (i - 1) * (ROUND + 1) + n;
      const b = a + ROUND + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  hull.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  hull.setIndex(index);
  hull.computeVertexNormals();
  ship.add(new THREE.Mesh(hull, new THREE.MeshStandardMaterial({map: skin, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 1, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide})));
  // the deck of boards
  const [floor, floorIndex] = [[], []];
  for (let i = 0; i <= ALONG; i += 1) {
    for (const w of [-1, 1]) floor.push(...hullSpot(i / ALONG, w).add(new THREE.Vector3(0, -0.12, 0)).toArray());
    if (i) { const a = i * 2 - 2; floorIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute("position", new THREE.Float32BufferAttribute(floor, 3));
  deck.setIndex(floorIndex);
  deck.computeVertexNormals();
  ship.add(new THREE.Mesh(deck, new THREE.MeshStandardMaterial({color: 0x8a6038, roughness: 0.75, side: THREE.DoubleSide})));

  const white = new THREE.MeshStandardMaterial({color: 0xece4d0, roughness: 0.55});
  const brassy = new THREE.MeshStandardMaterial({color: 0xc09048, roughness: 0.35, metalness: 0.8});
  const dark = new THREE.MeshStandardMaterial({color: 0x14161e, roughness: 0.5, metalness: 0.4});
  const wood = new THREE.MeshStandardMaterial({color: 0x6a4026, roughness: 0.65});
  const rope = new THREE.MeshStandardMaterial({color: 0x8a7a60, roughness: 1, emissive: 0x1a1610});
  const tube = (points, thick, material, steps = 60) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, thick, 6), material);
  const line = (from, to, thick, material) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 1, thick, 5), material);
  // a rail: two bars and their posts along a line of places
  const post = new THREE.CylinderGeometry(0.035, 0.035, 0.85, 5).translate(0, 0.42, 0);
  const rail = (places) => {
    for (const up of [0.45, 0.86]) ship.add(tube(places.map((one) => one.clone().add(new THREE.Vector3(0, up, 0))), 0.04, white, places.length * 2));
    const posts = new THREE.InstancedMesh(post, white, places.length);
    const matrix = new THREE.Matrix4();
    places.forEach((one, number) => posts.setMatrixAt(number, matrix.makeTranslation(one.x, one.y, one.z)));
    ship.add(posts);
  };
  for (const w of [-1, 1]) {
    const edge = Array.from({length: 61}, (_, number) => hullSpot(number / 60, w));
    rail(edge);
    ship.add(tube(edge, 0.13, white, 120), tube(edge.map((one, number) => hullSpot(number / 60, w * 0.86).add(new THREE.Vector3(0, 0, w * 0.06))), 0.07, brassy, 120));
  }

  const lower = deckHouse(random, {long: 20, wide: 5.8, high: 2.1, windows: 17});
  lower.position.set(-1.5, 3.45, 0);
  const upper = deckHouse(random, {long: 13.5, wide: 4.4, high: 1.8, windows: 11});
  upper.position.set(-2, 5.72, 0);
  const bridge = deckHouse(random, {long: 4.2, wide: 3.8, high: 1.6, windows: 6});
  bridge.position.set(6.4, 5.72, 0);
  ship.add(lower, upper, bridge);
  for (const house of [lower, upper, bridge]) rail(house.userData.edge.map((one) => one.clone().add(house.position)));

  // the funnels, raked aft, with their bands
  const tops = [];
  for (const x of [-4.6, 1]) {
    const funnel = new THREE.Group();
    funnel.position.set(x, 7.6, 0);
    funnel.rotation.z = 0.13;
    for (const [from, to, radius, material] of [[0, 3.3, 1.05, new THREE.MeshStandardMaterial({color: 0xb8301c, roughness: 0.45})], [3.3, 3.9, 1.06, white], [3.9, 5.2, 1.05, dark]]) {
      const part = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, to - from, 32), material);
      part.position.y = (from + to) / 2;
      part.scale.x = 1.25;
      funnel.add(part);
    }
    for (const y of [0.1, 1.7, 3.3, 3.9, 5.2]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.07, 8, 32).rotateX(Math.PI / 2), y > 5 ? dark : brassy);
      ring.position.y = y;
      ring.scale.x = 1.25;
      funnel.add(ring);
    }
    ship.add(funnel);
    for (const side of [-1, 1]) ship.add(line(new THREE.Vector3(x - 0.55, 12, 0), new THREE.Vector3(x - 1.5, 7.6, side * 2), 0.025, rope));
    tops.push(new THREE.Vector3(x - 0.68, 12.9, 0));
  }

  // two masts with a nest each and their stays
  for (const [x, high] of [[11.5, 15.5], [-12.8, 14]]) {
    const foot = new THREE.Vector3(x, 3.4, 0);
    const head = new THREE.Vector3(x - 0.9, high, 0);
    ship.add(line(foot, head, 0.17, wood));
    const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.45, 0.6, 16, 1, true), new THREE.MeshStandardMaterial({color: 0x8a6038, roughness: 0.7, side: THREE.DoubleSide}));
    nest.position.copy(foot).lerp(head, 0.68);
    ship.add(nest);
    const ends = [hullSpot(x > 0 ? 0.995 : 0.005, 1).setZ(0), new THREE.Vector3(x > 0 ? 3 : -5, 7.6, 0)];
    for (const end of ends) ship.add(line(head, end, 0.03, rope));
    for (const side of [-1, 1]) for (const step of [-1.4, -0.2, 1]) ship.add(line(head.clone().lerp(foot, 0.08), new THREE.Vector3(x + step, deckAt(x / LONG + 0.5), side * beamAt(x / LONG + 0.5) * 0.95), 0.02, rope));
    // small warm lamps strung down the long stay
    for (let number = 1; number < 10; number += 1) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({color: new THREE.Color(1.3, 0.9, 0.4)}));
      lamp.position.copy(head).lerp(ends[0], number / 10);
      ship.add(lamp);
    }
  }
  ship.add(line(new THREE.Vector3(10.6, 14.5, 0), new THREE.Vector3(-13.6, 13.2, 0), 0.02, rope));

  // lifeboats on their curved arms
  const boatShape = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  for (const side of [-1, 1]) for (const x of [-8.2, -5.2, -2.2, 0.8]) {
    const boat = new THREE.Group();
    const shell = new THREE.Mesh(boatShape, white);
    shell.scale.set(1.25, 0.62, 0.55);
    const cover = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2), wood);
    cover.scale.set(1.22, 0.22, 0.52);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 32).rotateX(Math.PI / 2), brassy);
    trim.scale.set(1.25, 1, 0.55);
    boat.add(shell, cover, trim);
    boat.position.set(x, 6.75, side * 2.85);
    ship.add(boat);
    for (const end of [-1.05, 1.05]) ship.add(tube([new THREE.Vector3(x + end, 5.8, side * 2.35), new THREE.Vector3(x + end, 7.35, side * 2.4), new THREE.Vector3(x + end, 7.55, side * 2.85), new THREE.Vector3(x + end, 7.15, side * 3)], 0.06, dark, 16));
  }
  // air cowls
  for (const [x, z] of [[4.4, 1.9], [-10.8, 1.4], [8.8, -1.6], [-9, -1.9]]) {
    ship.add(tube([new THREE.Vector3(x, 3.4, z), new THREE.Vector3(x, 5.2, z), new THREE.Vector3(x + 0.55, 5.6, z)], 0.28, white, 16));
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 8, 20).rotateY(Math.PI / 2), brassy);
    mouth.position.set(x + 0.6, 5.62, z);
    ship.add(mouth);
  }
  for (const [x, y] of [[-6, 6.6], [2, 6.6], [9, 5]]) {
    const light = new THREE.PointLight(0xffa850, 45, 22, 1.8);
    light.position.set(x, y, 4.6);
    ship.add(light);
  }

  // smoke the gale lays flat behind the funnels
  const puff = canvas(256, 256, (pen) => {
    for (let number = 0; number < 40; number += 1) {
      const [x, y, r] = [128 + (random() - 0.5) * 110, 128 + (random() - 0.5) * 110, 30 + random() * 40];
      const fade = pen.createRadialGradient(x, y, 0, x, y, r);
      fade.addColorStop(0, `rgba(255,255,255,${0.12 + random() * 0.16})`); fade.addColorStop(1, "rgba(255,255,255,0)");
      pen.fillStyle = fade; pen.fillRect(0, 0, 256, 256);
    }
  });
  const smoke = tops.flatMap((top) => Array.from({length: 26}, (_, number) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: puff, color: [0x8a8298, 0x55506a, 0xc8b4b4][number % 3], transparent: true, depthWrite: false, rotation: random() * 7}));
    ship.add(sprite);
    return {sprite, top, at: number / 26, wave: random() * 7};
  }));

  // the smoke streams off downwind, whichever way she heads
  const wind = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  ship.show = (t, pulse) => {
    wind.set(1, 0.07, -0.25).applyQuaternion(turn.copy(ship.quaternion).invert());
    for (const {sprite, top, at, wave} of smoke) {
      const run = (at + t * 0.42) % 1;
      sprite.position.copy(top).addScaledVector(wind, run * 24);
      // it rolls and tears as it goes
      sprite.position.y += Math.sin(wave + t * 3 + run * 13) * run * 2.4 + Math.sin(wave * 3) * run * 1.6;
      sprite.position.z += Math.cos(wave * 2 + t * 2) * run * 2;
      sprite.scale.setScalar(1.3 + run * 5.5 * (0.6 + (wave % 1)) + pulse * 0.4);
      sprite.material.rotation = wave + t * (wave % 1 - 0.5) * 2;
      sprite.material.opacity = 0.85 * (1 - run) * smooth(0, 0.03, run);
    }
  };
  return ship;
}
