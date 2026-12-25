// What does not belong on the moon of `moonwalk`, each beside the walk at its own time: a hammock between two rocks, a
// palm, a tent, a kettle, a guitar with glowing strings. The guests (a hermit crab in a glass helmet, a paper plane, a
// snail), the edge of town with two worn shoes, and PJ ABSI written in the dust with a toe.
import * as THREE from "three";
import {V, lump, mottle, paint, surface, tube} from "./campervan-stuff.js";
import {clamp, mix, smooth} from "./song.js";
import {giveDust} from "./moonwalk-ground.js";
import {walkerAt} from "./moonwalk-steps.js";

const lathe = (points, sides = 36) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

const striped = (colours, wide) => paint((pen, random, w, h) => {
  for (let x = 0, n = 0; x < w; x += wide, n += 1) { pen.fillStyle = colours[n % colours.length]; pen.fillRect(x, 0, wide + 1, h); }
  for (let y = 0; y < h; y += 5) { pen.globalAlpha = 0.14; pen.fillStyle = "#201008"; pen.fillRect(0, y, w, 2); }
  pen.globalAlpha = 1;
}, {width: 512, height: 256});

export function buildThings(stuff, scene, land, steps, random) {
  const {height} = land;
  const group = new THREE.Group();
  scene.add(group);
  const places = {};
  // a place so far beside the walk, at the second the walker passes; it looks toward the path
  const beside = (name, t, aside, make) => {
    const {at, way} = walkerAt(steps, t, height, true);
    const x = at.x + Math.cos(way) * aside, z = at.z + Math.sin(way) * aside;
    const one = new THREE.Group();
    one.position.set(x, height(x, z), z);
    one.rotation.y = -way + (aside > 0 ? -Math.PI / 2 : Math.PI / 2);
    group.add(one);
    const add = (geometry, kind, tint, spot, turn, size, parent = one) => stuff.part(parent, geometry, kind, tint, spot, turn, size);
    make(add, one);
    places[name] = {t, at: one.position.clone(), aside, way, group: one};
  };
  const stone = new THREE.MeshStandardMaterial({map: stuff.map.rock, color: 0x9a8cae, roughness: 0.95, flatShading: true});
  const cloth = (map) => new THREE.MeshStandardMaterial({map, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.14});

  beside("hammock", 24, 7, (add) => {
    for (const side of [-1, 1]) {
      add(lump(1.5, 0.22, random, 3), stone, 0, [side * 3.7, 1.3, 0], [0.2 * side, random() * 3, side * 0.12], [0.9, 1.9, 1]);
      add(lump(0.9, 0.3, random, 2), stone, 0, [side * 4.6, 0.4, 0.9]);
      for (const z of [-0.6, 0.6]) add(tube([V(side * 3.1, 3.1, 0), V(side * 2.6, 2.4, z * 0.7), V(side * 2.15, 1.9, z)], 0.035, 6, 12), "cloth", 0xe8d0a0);
    }
    const map = striped(["#c0304c", "#f0c060", "#2a7a80", "#e8e0c8", "#7a3a80"], 37);
    add(surface(40, 16, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1; return V(a * 2.2, 1.05 + a * a * 0.85 + b * b * 0.45, b * (0.95 - 0.3 * a * a)); }), cloth(map), 0);
    for (let n = 0; n < 17; n += 1) for (const z of [-1, 1]) {
      const a = (n / 16) * 2 - 1;
      add(tube([V(a * 2.2, 1.5 + a * a * 0.85, z * (0.95 - 0.3 * a * a)), V(a * 2.2, 1.1 + a * a * 0.85, z * (1.02 - 0.3 * a * a))], 0.022, 4, 2), "cloth", 0xf0e0b0);
    }
  });

  beside("palm", 51, -7.5, (add, one) => {
    const trunk = [V(0, 0, 0), V(0.5, 2, 0), V(0.7, 4.2, 0.2), V(0.3, 6.4, 0.3)];
    const curve = new THREE.CatmullRomCurve3(trunk);
    for (let n = 0; n < 24; n += 1) {
      const p = curve.getPoint(n / 24), q = curve.getPoint((n + 1) / 24);
      const ring = add(new THREE.CylinderGeometry(0.3 - n * 0.006, 0.4 - n * 0.007, p.distanceTo(q) * 1.15, 12), "wood", n % 2 ? 0x8a5c40 : 0xa87850, p.clone().lerp(q, 0.5).toArray());
      ring.quaternion.setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize());
    }
    const top = curve.getPoint(1);
    for (let n = 0; n < 11; n += 1) {
      const a = (n / 11) * 6.283, lift = 0.6 + random() * 0.9;
      const rib = new THREE.CatmullRomCurve3([V(0, 0, 0), V(1.3, lift, 0), V(2.7, lift * 0.6, 0), V(3.8, -1.0, 0)]);
      const frond = new THREE.Group();
      frond.position.copy(top);
      frond.rotation.y = a;
      add(new THREE.TubeGeometry(rib, 20, 0.04, 5), "leaf", 0x8aa040, [0, 0, 0], [0, 0, 0], [1, 1, 1], frond);
      for (let k = 1; k < 26; k += 1) {
        const at = rib.getPoint(k / 26), long = 1.25 * Math.sin((Math.PI * (k + 2)) / 30);
        for (const side of [-1, 1]) add(surface(2, 6, (u, v) => V((u - 0.5) * 0.14 * (1 - v) + v * long * 0.4, -v * v * long * 0.6, side * v * long * 0.75)), "leaf", [0x2f8a50, 0x4aa048, 0x237058][k % 3], at.toArray(), [0, 0, 0], [1, 1, 1], frond);
      }
      one.add(frond);
    }
    for (let n = 0; n < 4; n += 1) add(new THREE.SphereGeometry(0.28, 16, 12), "wood", 0x6a4028, [top.x + Math.cos(n * 1.7) * 0.33, top.y - 0.35, top.z + Math.sin(n * 1.7) * 0.33]);
  });

  beside("tent", 76, 8.5, (add, one) => {
    const map = striped(["#e05030", "#f4e0b0"], 46);
    // a round tent with a sagging roof and a lit opening
    add(surface(48, 14, (u, v) => { const a = u * 6.283 * 0.86 + 0.44, r = mix(0.12, 2.6, v) * (1 + Math.sin(a * 8) * 0.03 * v); return V(Math.sin(a) * r, 3.6 - v * 2.0 - Math.sin(v * Math.PI) * 0.45, Math.cos(a) * r); }), cloth(map), 0);
    add(surface(48, 4, (u, v) => { const a = u * 6.283 * 0.84 + 0.5, r = 2.6 * (1 - v * 0.04); return V(Math.sin(a) * r, 1.6 - v * 1.6, Math.cos(a) * r); }), cloth(map), 0);
    add(new THREE.CircleGeometry(2.4, 40), new THREE.MeshBasicMaterial({color: 0xc86828}), 0, [0, 0.06, 0], [-Math.PI / 2, 0, 0]);
    add(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(0xffd070).multiplyScalar(1.4)}), 0, [0, 1.7, 0]);
    add(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 8), "wood", 0x8a6040, [0, 4.1, 0]);
    add(surface(8, 2, (u, v) => V(u * 1.2, 4.75 - v * 0.42 * (1 - u) - u * 0.21 + Math.sin(u * 7) * 0.06, Math.sin(u * 5) * 0.14)), "cloth", 0x50c0c0);
    for (let n = 0; n < 6; n += 1) {
      const a = n * 1.047 + 0.3;
      add(tube([V(Math.sin(a) * 2.6, 1.6, Math.cos(a) * 2.6), V(Math.sin(a) * 3.8, 0.05, Math.cos(a) * 3.8)], 0.02, 4, 4), "cloth", 0xe8d8b0);
    }
  });

  beside("kettle", 92.5, -16.5, (add) => {
    const s = [2, 2, 2];
    for (let n = 0; n < 9; n += 1) add(lump(0.24, 0.25, random, 2), stone, 0, [Math.cos(n * 0.7) * 1.3, 0.12, Math.sin(n * 0.7) * 1.3]);
    const flame = new THREE.MeshBasicMaterial({color: new THREE.Color(0xff8028).multiplyScalar(1.3), transparent: true, opacity: 0.85});
    for (let n = 0; n < 14; n += 1) add(new THREE.ConeGeometry(0.16, 0.5 + random() * 0.6, 8), flame, 0, [(random() - 0.5) * 1.2, 0.35, (random() - 0.5) * 1.2]);
    add(lathe([[0.001, 0], [0.45, 0.02], [0.62, 0.22], [0.58, 0.55], [0.36, 0.76], [0.001, 0.82]]), "chrome", 0x40a8b8, [0, 1.0, 0], [0, 0, 0], s);
    add(new THREE.SphereGeometry(0.11, 14, 10), "wood", 0x4a2818, [0, 2.7, 0]);
    add(tube([V(0.52, 0.3, 0), V(0.85, 0.42, 0), V(0.95, 0.72, 0), V(1.18, 0.82, 0)], 0.085, 10, 20), "chrome", 0x40a8b8, [0, 1.0, 0], [0, 0, 0], s);
    add(tube([V(-0.42, 0.68, 0), V(-0.3, 1.25, 0), V(0.3, 1.25, 0), V(0.42, 0.68, 0)], 0.06, 8, 24), "wood", 0x4a2818, [0, 1.0, 0], [0, 0, 0], s);
    for (const x of [-1.5, 1.5]) add(tube([V(x, 0, 0), V(x * 0.62, 1.05, 0)], 0.07, 6, 4), "steel", 0x4a4458);
    add(box(2, 0.09, 0.09), "steel", 0x4a4458, [0, 1.0, 0]);
  });

  const strings = [];
  beside("guitar", 131, 7.5, (add, one) => {
    add(lump(1.9, 0.2, random, 3), stone, 0, [0.5, 1.0, -1.7], [0.3, 0.6, 0.1], [1.3, 0.85, 0.8]);
    const lean = new THREE.Group();
    lean.position.set(0, 0.1, 0.1);
    lean.rotation.set(-0.24, 0, -0.1);
    one.add(lean);
    const onIt = (geometry, kind, tint, spot, turn, size) => add(geometry, kind, tint, spot, turn, size, lean);
    // the body's outline: two round bouts and a waist
    const shape = new THREE.Shape();
    const half = [[0, 0], [0.75, 0.04], [1.18, 0.5], [1.14, 1.05], [0.76, 1.5], [0.72, 1.9], [0.92, 2.3], [0.8, 2.8], [0.36, 3.02], [0, 3.05]];
    shape.moveTo(0, 0);
    shape.splineThru(half.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
    shape.splineThru(half.slice(0, -1).reverse().map(([x, y]) => new THREE.Vector2(-x, y)));
    const wood = new THREE.MeshPhysicalMaterial({map: stuff.map.wood, color: 0xd87830, roughness: 0.22, clearcoat: 1});
    onIt(new THREE.ExtrudeGeometry(shape, {depth: 0.42, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, curveSegments: 40}), wood, 0, [0, 0, -0.21]);
    onIt(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shape.getSpacedPoints(120).map((p) => V(p.x, p.y, 0.28)), true), 200, 0.04, 6), "plastic", 0xf4e8c8);
    onIt(new THREE.CircleGeometry(0.4, 40), "matte", 0x1a0c10, [0, 1.95, 0.285]);
    for (const [r, tint] of [[0.46, 0xf0c060], [0.53, 0x40b0a0]]) onIt(new THREE.TorusGeometry(r, 0.022, 6, 48), "chrome", tint, [0, 1.95, 0.29]);
    onIt(box(0.9, 0.16, 0.1), "wood", 0x3a2018, [0, 0.75, 0.32]);
    onIt(box(0.3, 2.5, 0.14), "wood", 0x5a3420, [0, 3.9, 0.2]);
    onIt(box(0.44, 0.75, 0.12), "wood", 0x5a3420, [0, 5.45, 0.16], [-0.12, 0, 0]);
    for (let n = 0; n < 15; n += 1) onIt(box(0.31, 0.025, 0.02), "chrome", 0xd0d0e0, [0, 2.8 + n * 0.16 - n * n * 0.0015, 0.28]);
    for (let n = 0; n < 6; n += 1) {
      const side = n < 3 ? -1 : 1;
      onIt(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10), "chrome", 0xe8d090, [side * 0.3, 5.2 + (n % 3) * 0.24, 0.16], [0, 0, Math.PI / 2]);
      const x = (n - 2.5) * 0.05;
      const material = new THREE.MeshBasicMaterial({color: 0xffffff});
      const string = onIt(tube([V(x * 1.4, 0.75, 0.4), V(x * 1.2, 2, 0.42), V(x, 5.15, 0.3)], 0.013, 5, 40), material, 0);
      strings.push({string, material, n, flat: string.geometry.attributes.position.array.slice()});
    }
  });

  // ---------- the guests ----------
  const crab = new THREE.Group(), snail = new THREE.Group(), plane = new THREE.Group();
  group.add(crab, snail, plane);
  const onCrab = (geometry, kind, tint, spot, turn, size) => stuff.part(crab, geometry, kind, tint, spot, turn, size);
  for (let n = 0; n < 5; n += 1) onCrab(new THREE.TorusGeometry(0.5 - n * 0.085, 0.24 - n * 0.038, 14, 36), "plastic", n % 2 ? 0xf0b888 : 0xc86850, [-0.35 - n * 0.02, 0.66 + n * 0.02, n * 0.09 - 0.1], [0, 0.25, n * 0.8]);
  onCrab(lump(0.3, 0.05, random, 3), "plastic", 0xe85830, [0.22, 0.45, 0], [0, 0, 0], [1.2, 0.8, 1]);
  const legs = [];
  for (const side of [-1, 1]) {
    for (let n = 0; n < 3; n += 1) legs.push(onCrab(tube([V(0, 0, 0), V(0.05, 0.14, side * 0.3), V(0.1, -0.3, side * 0.55)], 0.055, 7, 10), "plastic", 0xe85830, [0.28 - n * 0.2, 0.34, side * 0.2]));
    onCrab(tube([V(0, 0, 0), V(0.28, 0.0, side * 0.16), V(0.52, 0.1, side * 0.12)], 0.07, 8, 10), "plastic", 0xe85830, [0.3, 0.42, side * 0.18]);
    for (const open of [-1, 1]) onCrab(new THREE.ConeGeometry(0.1, 0.34, 10), "plastic", 0xf07040, [0.98, 0.52 + open * 0.07, side * 0.3], [0, 0, -Math.PI / 2 - open * 0.25]);
    onCrab(tube([V(0, 0, 0), V(0.08, 0.3, side * 0.03)], 0.028, 6, 4), "plastic", 0xe85830, [0.42, 0.58, side * 0.09]);
    onCrab(new THREE.SphereGeometry(0.062, 14, 10), "matte", 0x180810, [0.51, 0.91, side * 0.12]);
  }
  onCrab(new THREE.SphereGeometry(0.42, 32, 24), new THREE.MeshPhysicalMaterial({color: 0xd0e8ff, roughness: 0.02, metalness: 0.2, transparent: true, opacity: 0.22, envMapIntensity: 3, depthWrite: false}), 0, [0.46, 0.76, 0]);
  onCrab(new THREE.TorusGeometry(0.33, 0.045, 10, 36), "chrome", 0xd8a850, [0.42, 0.47, 0], [Math.PI / 2 - 0.2, 0, 0]);

  const onSnail = (geometry, kind, tint, spot, turn, size) => stuff.part(snail, geometry, kind, tint, spot, turn, size);
  for (let n = 0; n < 6; n += 1) onSnail(new THREE.TorusGeometry(0.42 - n * 0.066, 0.2 - n * 0.03, 14, 36), "plastic", n % 2 ? 0xf0c070 : 0x9a4868, [-0.05, 0.6, n * 0.06], [0, 0, n * 0.9]);
  onSnail(tube([V(-0.75, 0.08, 0), V(-0.2, 0.13, 0), V(0.4, 0.17, 0), V(0.68, 0.46, 0)], 0.13, 14, 30), "plastic", 0xd8a8c0);
  for (const side of [-1, 1]) {
    onSnail(tube([V(0.66, 0.48, side * 0.05), V(0.82, 0.86, side * 0.16)], 0.026, 6, 4), "plastic", 0xd8a8c0);
    onSnail(new THREE.SphereGeometry(0.055, 12, 10), "matte", 0x281018, [0.82, 0.88, side * 0.16]);
  }

  const paper = new THREE.MeshStandardMaterial({color: 0xfff4dc, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x605040});
  const fold = (points) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
    geometry.computeVertexNormals();
    stuff.part(plane, geometry, paper, 0);
  };
  for (const side of [-1, 1]) {
    fold([[1.2, 0, 0], [-0.9, 0.12, side * 0.95], [-0.9, 0.02, side * 0.12]]);
    fold([[1.2, 0, 0], [-0.9, 0.02, side * 0.12], [-0.9, -0.34, 0]]);
  }

  // ---------- the edge of town, where the walk ends ----------
  const last = steps.at(-1);
  const home = new THREE.Group();
  const way = last.way;
  home.position.set(last.cx + Math.sin(way) * 4.5, 0, last.cz - Math.cos(way) * 4.5);
  home.position.y = height(home.position.x, home.position.z);
  // its own front (+z) looks back along the walk
  home.rotation.y = -way;
  group.add(home);
  const inTown = (geometry, kind, tint, spot, turn, size, parent = home) => stuff.part(parent, geometry, kind, tint, spot, turn, size);
  const cobble = paint((pen, rand, w, h) => {
    pen.fillStyle = "#2c2430";
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < 16; row += 1) for (let col = -1; col < 16; col += 1) {
      pen.fillStyle = `hsl(${250 + rand() * 90} ${10 + rand() * 14}% ${34 + rand() * 24}%)`;
      pen.beginPath();
      pen.roundRect(col * 32 + (row % 2) * 16 + 2, row * 32 + 2, 28, 28, 9);
      pen.fill();
    }
  }, {width: 512, height: 512, repeat: [3, 1]});
  inTown(box(16, 0.3, 5), new THREE.MeshStandardMaterial({map: cobble, roughness: 0.35, metalness: 0.2}), 0, [0, -0.02, -4.2]);
  for (let n = 0; n < 14; n += 1) inTown(box(1.1, 0.42, 0.45), "rock", 0xb0a4b0, [-7.4 + n * 1.14, 0.06, -1.55], [0, (random() - 0.5) * 0.06, 0]);
  const brick = (tint) => new THREE.MeshStandardMaterial({color: tint, roughness: 0.85, map: paint((pen, rand, w, h) => {
    pen.fillStyle = "#d8c8c0";
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < 24; row += 1) for (let col = -1; col < 9; col += 1) { pen.fillStyle = `hsl(20 ${14 + rand() * 20}% ${66 + rand() * 24}%)`; pen.fillRect(col * 64 + (row % 2) * 32 + 2, row * 21.3 + 2, 60, 18); }
  }, {width: 512, height: 512, repeat: [1.5, 1.5]})});
  const lit = new THREE.MeshBasicMaterial({color: 0xffc060});
  for (const [x, z, w, h, tint] of [[-7.5, -9.5, 4.4, 4.2, 0xc86868], [-2.6, -10.4, 4.2, 5.6, 0x5888a8], [2.4, -9.4, 4.6, 3.8, 0xd8a058], [7.6, -10.6, 4.4, 5.0, 0x8868a0]]) {
    inTown(box(w, h, 3), brick(tint), 0, [x, h / 2, z]);
    const gable = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.35, 0), new THREE.Vector2(w / 2 + 0.35, 0), new THREE.Vector2(0, w * 0.46)]);
    inTown(new THREE.ExtrudeGeometry(gable, {depth: 3.3, bevelEnabled: false}), "wood", 0x6a3038, [x, h, z - 1.65]);
    for (let y = 1.2; y < h - 0.6; y += 1.8) for (const dx of [-w * 0.24, w * 0.24]) {
      inTown(box(0.72, 0.92, 0.06), lit, 0, [x + dx, y, z + 1.53]);
      inTown(box(0.06, 0.92, 0.05), "wood", 0x4a2a20, [x + dx, y, z + 1.58]);
      inTown(box(0.92, 0.14, 0.2), "rock", 0xe0d0c0, [x + dx, y - 0.55, z + 1.6]);
      inTown(box(0.92, 0.14, 0.14), "rock", 0xe0d0c0, [x + dx, y + 0.55, z + 1.56]);
    }
    inTown(box(0.5, 1.2, 0.5), "wood", 0x8a4a3a, [x + w * 0.25, h + w * 0.34, z]);
  }
  // one street lamp with a curled arm
  inTown(new THREE.CylinderGeometry(0.09, 0.16, 4.6, 12), "steel", 0x2a2634, [-4.2, 2.3, -3]);
  inTown(tube([V(0, 4.5, 0), V(0.35, 5.1, 0), V(1.0, 5.1, 0), V(1.2, 4.7, 0)], 0.055, 8, 24), "steel", 0x2a2634, [-4.2, 0, -3]);
  inTown(lathe([[0.04, 0.42], [0.34, 0.14], [0.3, 0.1], [0.04, 0.12]]), "steel", 0x2a2634, [-3, 4.3, -3]);
  inTown(new THREE.SphereGeometry(0.2, 18, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(0xffd890).multiplyScalar(1.6)}), 0, [-3, 4.3, -3]);
  const lamp = new THREE.PointLight(0xffb060, 26, 16, 1.6);
  lamp.position.set(-3, 4.1, -2.8);
  home.add(lamp);
  // the two shoes: worn leather, a thick sole, an open collar, laces that lie loose
  const leather = new THREE.MeshPhysicalMaterial({color: 0x9a4a28, roughness: 0.48, clearcoat: 0.3, side: THREE.DoubleSide, map: paint((pen, rand, w, h) => {
    mottle(pen, rand, w, h, "#c8a890", ["#8a6048", "#f0d8c0", "#6a4030"], 900, 22, 0.35);
    pen.strokeStyle = "#f8e8c8";
    pen.setLineDash([9, 7]);
    pen.lineWidth = 3;
    for (const y of [h * 0.12, h * 0.78]) { pen.beginPath(); pen.moveTo(0, y); pen.lineTo(w, y); pen.stroke(); }
  }, {width: 512, height: 256})});
  const shoe = (x, z, turn, tip) => {
    const one = new THREE.Group();
    one.position.set(x, 0.02, z);
    one.rotation.set(0, turn, tip);
    one.scale.setScalar(1.35);
    home.add(one);
    const on = (geometry, kind, tint, spot, spin, size) => stuff.part(one, geometry, kind, tint, spot, spin, size);
    // along x: heel at -0.9, toe at 1.0
    const wide = (u) => 0.4 * Math.sqrt(Math.max(0, Math.sin(Math.PI * clamp(u * 0.92 + 0.04)))) * (1 - 0.16 * Math.sin(Math.PI * clamp(u * 1.7 - 0.35)));
    const sole = new THREE.Shape();
    for (let n = 0; n <= 40; n += 1) { const u = n / 40, p = [mix(-0.92, 1.04, u), wide(u) + 0.05]; n ? sole.lineTo(...p) : sole.moveTo(...p); }
    for (let n = 40; n >= 0; n -= 1) { const u = n / 40; sole.lineTo(mix(-0.92, 1.04, u), -wide(u) - 0.05); }
    on(new THREE.ExtrudeGeometry(sole, {depth: 0.16, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025}).rotateX(-Math.PI / 2), "rubber", 0x4a3028, [0, 0.03, 0]);
    // the upper: a round back and toe, open at the top where the foot went in
    const tall = (u) => mix(0.72, 0.34, smooth(0.34, 0.66, u)) * (1 - 0.55 * smooth(0.82, 1, u));
    on(surface(60, 30, (u, v) => {
      const a = v * Math.PI, hole = u > 0.08 && u < 0.46 ? 0.62 * Math.sin((Math.PI * (u - 0.08)) / 0.38) : 0;
      const b = a < Math.PI / 2 ? Math.min(a, (Math.PI / 2) * (1 - hole)) : Math.max(a, (Math.PI / 2) * (1 + hole));
      const crease = 1 + Math.sin(u * 46) * 0.035 * Math.exp(-(((u - 0.66) / 0.07) ** 2));
      return V(mix(-0.9, 1.0, u), 0.18 + Math.pow(Math.max(0, Math.sin(b)), 0.62) * tall(u) * crease, Math.cos(b) * wide(u) * crease);
    }), leather, 0);
    on(new THREE.TorusGeometry(0.25, 0.045, 10, 36), leather, 0, [-0.4, 0.82, 0], [Math.PI / 2, 0.02, 0], [1.3, 0.9, 1]);
    on(new THREE.CircleGeometry(0.25, 30), "matte", 0x2a1410, [-0.4, 0.7, 0], [-Math.PI / 2, 0, 0], [1.3, 0.9, 1]);
    for (let n = 0; n < 4; n += 1) {
      const lx = -0.06 + n * 0.14, y = 0.2 + tall((lx + 0.9) / 1.9);
      on(tube([V(lx, y - 0.06, -0.15), V(lx + 0.07, y + 0.015, 0), V(lx + 0.02, y - 0.06, 0.15)], 0.022, 6, 10), "cloth", 0xf0e0c0);
      for (const side of [-1, 1]) on(new THREE.TorusGeometry(0.03, 0.01, 6, 14), "chrome", 0xd0a850, [lx + (side > 0 ? 0.02 : 0), y - 0.055, side * 0.16], [Math.PI / 2, 0, 0]);
    }
    for (const side of [-1, 1]) on(tube([V(-0.04, 0.82, side * 0.08), V(-0.2, 0.9, side * 0.42), V(0.05, 0.35, side * 0.62), V(0.35, 0.04, side * 0.75), V(0.7, 0.04, side * 0.6)], 0.022, 6, 30), "cloth", 0xf0e0c0);
  };
  shoe(1.0, 0.2, 1.25, 0);
  shoe(2.6, 0.6, 1.9, 0.04);
  // silver dust shaken out beside them, and the last print, wet
  for (let n = 0; n < 420; n += 1) {
    const a = random() * 6.283, r = random() ** 2 * 0.9;
    inTown(new THREE.IcosahedronGeometry(0.02 + random() * 0.03, 0), "chrome", 0xe8e4f8, [3.2 + Math.cos(a) * r * 1.4, 0.05 + (1 - r) * 0.14 * random(), 0.6 + Math.sin(a) * r * 0.8]);
  }

  // ---------- PJ ABSI, drawn in the dust with a toe: grooves with a ridge on each side ----------
  const letters = {
    P: [[[0, 0], [0, 1], [0.34, 1], [0.54, 0.9], [0.56, 0.72], [0.4, 0.56], [0, 0.52]]],
    J: [[[0.5, 1], [0.5, 0.28], [0.4, 0.06], [0.22, 0], [0.05, 0.1], [0, 0.24]]],
    A: [[[0, 0], [0.2, 0.55], [0.34, 1], [0.48, 0.55], [0.68, 0]], [[0.16, 0.36], [0.52, 0.36]]],
    B: [[[0, 0], [0, 1], [0.34, 0.99], [0.48, 0.86], [0.44, 0.62], [0.06, 0.52], [0.46, 0.44], [0.58, 0.24], [0.44, 0.04], [0, 0]]],
    S: [[[0.52, 0.86], [0.34, 1], [0.1, 0.94], [0.02, 0.74], [0.16, 0.58], [0.42, 0.46], [0.54, 0.28], [0.44, 0.06], [0.2, 0], [0, 0.12]]],
    I: [[[0.06, 0], [0.06, 1]]],
  };
  const written = new THREE.Group();
  home.add(written);
  const strokes = [];
  let x = 0;
  const TALL = 1.35;
  for (const [n, letter] of [..."PJ ABSI"].entries()) {
    if (letter === " ") { x += 0.55; continue; }
    for (const stroke of letters[letter]) {
      const line = stroke.map(([u, v]) => V(x + u * TALL * 0.95, 0, -v * TALL));
      const curve = line.length > 2 ? new THREE.CatmullRomCurve3(line, false, "catmullrom", letter === "A" ? 0 : 0.35).getPoints(40) : line;
      for (let k = 0; k < curve.length - 1; k += 1) strokes.push([curve[k], curve[k + 1]]);
    }
    x += (letter === "I" ? 0.35 : letter === "J" ? 0.72 : 0.9) * TALL * 0.95;
  }
  // how far a place is from the nearest stroke
  const fromStroke = (px, pz) => {
    let best = 9;
    for (const [a, b] of strokes) {
      const ax = b.x - a.x, az = b.z - a.z, s = clamp(((px - a.x) * ax + (pz - a.z) * az) / Math.max(1e-6, ax * ax + az * az));
      best = Math.min(best, Math.hypot(px - a.x - ax * s, pz - a.z - az * s));
    }
    return best;
  };
  // one sheet of dust with the writing pressed into it, and the light that lies in the groove
  const sheet = surface(420, 130, (u, v) => {
    const px = mix(-0.5, x + 0.3, u), pz = mix(0.45, -TALL - 0.45, v), d = fromStroke(px, pz);
    return V(px, d < 0.085 ? 0.012 + 0.05 * smooth(0.02, 0.085, d) : 0.062 * Math.exp(-(((d - 0.085) / 0.06) ** 2)) * (1 + 0.3 * Math.sin(px * 31) * Math.sin(pz * 27)) - 0.09 * smooth(0.2, 0.42, d), pz);
  });
  if (sheet.attributes.normal.getY(0) < 0) {
    const index = sheet.index.array;
    for (let n = 0; n < index.length; n += 3) [index[n + 1], index[n + 2]] = [index[n + 2], index[n + 1]];
    sheet.computeVertexNormals();
  }
  const count = sheet.attributes.position.count, shades = new Float32Array(count * 3), lights = new Float32Array(count * 3);
  for (let n = 0; n < count; n += 1) {
    const px = sheet.attributes.position.getX(n), d = fromStroke(px, sheet.attributes.position.getZ(n)), shade = d < 0.085 ? 0.4 : mix(1.25, 1, smooth(0.09, 0.22, d));
    shades.set([shade, shade, shade], n * 3);
    const light = 0.75 * smooth(0.10, 0.03, d), hue = new THREE.Color().setHSL((0.5 + (px / x) * 0.42) % 1, 0.9, 0.6);
    lights.set([hue.r * light, hue.g * light, hue.b * light], n * 3);
  }
  const lying = sheet.clone().setAttribute("color", new THREE.BufferAttribute(lights, 3));
  sheet.setAttribute("color", new THREE.BufferAttribute(shades, 3));
  const page = new THREE.Mesh(sheet, giveDust(new THREE.MeshStandardMaterial({color: 0x9a92aa, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide}), 0));
  page.receiveShadow = true;
  const shine = new THREE.Mesh(lying, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
  shine.position.y = 0.006;
  written.add(page, shine);
  written.position.set(-5.0, 0.1, 3.0);

  return {group, places, home, written,
    // the guests take their turns beside the walk; the guitar's strings ring
    update(t, {bands, beat, guest, walker, way, high}) {
      for (const {string, material, n, flat} of strings) {
        const position = string.geometry.attributes.position, band = Math.min(1, bands[8 + n * 8] ?? 0);
        for (let k = 0; k < position.count; k += 1) {
          const y = flat[k * 3 + 1], swing = Math.sin(Math.PI * clamp((y - 0.75) / 4.4)) * band * 0.05 * Math.sin(t * 47 + n * 2);
          position.setX(k, flat[k * 3] + swing);
        }
        position.needsUpdate = true;
        material.color.setHSL(0.08 + n * 0.13, 0.95, 0.62).multiplyScalar(0.8 + band * 1.4 + beat * 0.3);
      }
      const forward = V(Math.sin(way), 0, -Math.cos(way)), across = V(Math.cos(way), 0, Math.sin(way));
      crab.visible = guest === "crab";
      snail.visible = guest === "snail";
      plane.visible = guest === "plane";
      const lay = (object, ahead, aside, speed) => {
        const at = walker.clone().addScaledVector(forward, ahead).addScaledVector(across, aside + Math.sin(t * speed) * 0.4);
        object.position.set(at.x, height(at.x, at.z), at.z);
      };
      // they keep their own slow way on the ground, ahead of the walker
      const stay = Math.floor(t / 8) * 8 + 4;
      const seat = walkerAt(steps, stay, height, true);
      for (const [object, aside, speed, size] of [[crab, 3.3, 0.5, 1.5], [snail, -3.2, 0.2, 1.4]]) {
        const x = seat.at.x + Math.cos(seat.way) * aside + Math.sin(seat.way) * (t - stay) * speed, z = seat.at.z + Math.sin(seat.way) * aside - Math.cos(seat.way) * (t - stay) * speed;
        object.position.set(x, height(x, z), z);
        object.rotation.y = -seat.way + Math.PI / 2;
        object.scale.setScalar(size);
      }
      legs.forEach((leg, n) => { leg.rotation.z = Math.sin(t * 7 + n * 2.1) * 0.14; });
      const round = t * 0.8;
      plane.position.copy(walker).addScaledVector(forward, 2 + Math.cos(round) * 4).addScaledVector(across, Math.sin(round) * 4);
      plane.position.y += 3 + Math.sin(t * 1.3) * 0.7 + beat * 0.2;
      const next = walker.clone().addScaledVector(forward, -Math.sin(round) * 4).addScaledVector(across, Math.cos(round) * 4);
      plane.rotation.set(0, Math.atan2(forward.z * Math.sin(round) - across.z * Math.cos(round), -(forward.x * Math.sin(round) - across.x * Math.cos(round))), Math.sin(t * 1.3) * 0.2);
    }};
}
