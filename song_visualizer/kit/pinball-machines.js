// The machines of the pinball city at full size: pop bumpers as big as diners, giant traffic lights, road bridges with rubber bands,
// billboards that fall in rows, a car lift with a spring, flippers as long as a street, harbour cranes, a theatre, a big wheel.
import * as THREE from "three";
import {ball, bar, box, buildBin, can, gloss, lamp, lathe, letters, loft, matte, metal, picture, ring, spring, tube} from "./pinball-shapes.js";
import {clamp, mix, smooth} from "./song.js";

let paints;
export function buildPaints() {
  paints ??= {
    chrome: metal(0xe6ecf6, 0.12, {envMapIntensity: 1.3}), brass: metal(0xe2a640, 0.22), iron: metal(0x33405a, 0.45), red: gloss(0xc0142a),
    cream: gloss(0xf6e8c2), turquoise: gloss(0x10b4ac), pink: gloss(0xf0488c), orange: gloss(0xf07a1c), blue: gloss(0x1e4ac8), violet: gloss(0x6a30b8),
    yellow: gloss(0xf2b41c), rubber: matte(0xd01830, {roughness: 0.55}), black: matte(0x0c0c14), concrete: matte(0x8a8698, {roughness: 0.9}),
    bulb: lamp(0xffd488, 2.6), bulbPink: lamp(0xff4aa0, 2.4), bulbTeal: lamp(0x40f0e8, 2.2),
    glass: new THREE.MeshStandardMaterial({roughness: 0.12, metalness: 0.2, emissive: 0xffffff, emissiveIntensity: 0.45, map: paintDiner(), emissiveMap: paintDiner()}),
  };
  return paints;
}

// The lit windows of a diner, all round: stools, a counter, hanging lamps, mullions
function paintDiner() {
  return picture(1024, 128, (pen) => {
    const glow = pen.createLinearGradient(0, 0, 0, 128);
    glow.addColorStop(0, "#ffd27a"); glow.addColorStop(0.65, "#d8702a"); glow.addColorStop(1, "#59200f");
    pen.fillStyle = glow; pen.fillRect(0, 0, 1024, 128);
    for (let x = 0; x < 1024; x += 64) {
      pen.fillStyle = "#fff6d0"; pen.beginPath(); pen.arc(x + 32, 24, 8, 0, 7); pen.fill();
      pen.fillStyle = "#3a1408"; pen.fillRect(x + 31, 0, 2, 18);
      pen.fillStyle = "#7a1624"; pen.beginPath(); pen.ellipse(x + 32, 92, 14, 6, 0, 0, 7); pen.fill(); pen.fillRect(x + 30, 92, 4, 30);
      pen.fillStyle = "#1c0c14"; pen.fillRect(x, 0, 6, 128);
    }
    pen.fillStyle = "#28101c"; pen.fillRect(0, 100, 1024, 8); pen.fillRect(0, 0, 1024, 7);
  });
}

function buildSignPaint(text, back, front) {
  return new THREE.MeshBasicMaterial({color: 0xdddddd, map: picture(512, 128, (pen) => {
    pen.fillStyle = back; pen.fillRect(0, 0, 512, 128);
    pen.strokeStyle = front; pen.lineWidth = 8; pen.strokeRect(10, 10, 492, 108);
    letters(pen, text, 256, 68, 84, 440, {colour: front});
  })});
}

// A pop bumper as big as a diner: a low lit drum, a rubber waist, four posts, and on top a broad cap with rings and a number that lights when it
// throws the car. Radius 1; `style` is the quarter
function buildBumperShape(style) {
  const bin = buildBin();
  const trim = [paints.pink, paints.orange, paints.violet, paints.yellow, paints.red][style];
  bin.add(lathe([[1.05, 0], [1.08, 0.06], [0.9, 0.12], [0.6, 0.14]], 48), paints.chrome);
  bin.add(lathe([[0.62, 0.12], [0.44, 0.22], [0.36, 0.34]], 48), paints.cream);
  bin.add(lathe([[0.36, 0.34], [0.34, 0.66], [0.4, 0.92], [0.62, 1.02]], 48), trim);
  bin.add(ring(0.36, 0.045, 48, 8), paints.chrome, {y: 0.4, rx: Math.PI / 2});
  bin.add(ring(0.9, 0.07, 64, 10), paints.rubber, {y: 0.16, rx: Math.PI / 2});
  for (let number = 0; number < 2; number += 1) {                    // the two rods that pull the ring down
    const x = number ? 0.82 : -0.82;
    bin.add(bar([x, 0.08, 0], [x, 1.04, 0], 0.05, 8), paints.chrome);
  }
  bin.add(lathe([[0.55, 1.0], [1.2, 1.03], [1.26, 1.12], [1.2, 1.2]], 56), trim);
  bin.add(ring(1.22, 0.035, 64, 8), paints.chrome, {y: 1.2, rx: Math.PI / 2});
  for (let number = 0; number < 24; number += 1) {
    const at = (number / 24) * Math.PI * 2;
    bin.add(ball(0.04, 8, 6), number % 2 ? paints.bulb : paints.bulbPink, {x: Math.cos(at) * 1.27, y: 1.1, z: Math.sin(at) * 1.27});
  }
  return bin.finish(new THREE.Group());
}

// The face of a bumper's cap, seen from above and from the side of the street
function paintCap(style) {
  const colour = ["#e8346e", "#f07a1c", "#7a3ad8", "#f2b41c", "#d81830"][style];
  return picture(512, 512, (pen) => {
    pen.fillStyle = "#f6e8c2"; pen.fillRect(0, 0, 512, 512);
    pen.translate(256, 256);
    for (let number = 0; number < 16; number += 1) { pen.fillStyle = number % 2 ? colour : "#f6e8c2"; pen.beginPath(); pen.moveTo(0, 0); pen.arc(0, 0, 244, number * Math.PI / 8, (number + 1) * Math.PI / 8); pen.fill(); }
    pen.fillStyle = "#1a2458"; pen.beginPath(); pen.arc(0, 0, 162, 0, 7); pen.fill();
    pen.strokeStyle = "#f6e8c2"; pen.lineWidth = 12; pen.stroke();
    letters(pen, ["100", "250", "500", "1000", "5000"][style], 0, 8, 150, 280, {colour: "#fff2c0"});
  });
}

export function buildBumpers(spotList, random) {
  buildPaints();
  const shapeList = [0, 1, 2, 3, 4].map(buildBumperShape);
  const caps = [0, 1, 2, 3, 4].map(paintCap);
  const rims = ["100", "250", "500", "1000", "5000"].map((text, style) => new THREE.MeshBasicMaterial({color: 0xe0e0e0, map: picture(2048, 64, (pen) => {
    pen.fillStyle = ["#b01850", "#c05808", "#4c1ea0", "#b07808", "#a01020"][style]; pen.fillRect(0, 0, 2048, 64);
    for (let number = 0; number < 8; number += 1) letters(pen, text, number * 256 + 128, 34, 54, 220, {colour: "#fff6d8"});
  })}));
  const group = new THREE.Group();
  const list = spotList.map((spot) => {
    const own = shapeList[spot.quarter].clone();
    const body = new THREE.Group();
    body.add(own);
    own.scale.set(spot.radius, spot.radius * 0.7, spot.radius);
    const mood = [0xff5a9a, 0xffa030, 0xb060ff, 0xffd030, 0xff4050][spot.quarter];
    const top = new THREE.MeshStandardMaterial({map: caps[spot.quarter], emissiveMap: caps[spot.quarter], emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.35});
    const face = new THREE.Mesh(lathe([[1.2, 1.2], [1.0, 1.3], [0.6, 1.4], [0.001, 1.44]], 56), top);
    const spots = face.geometry.attributes.position;
    const uv = face.geometry.attributes.uv;
    for (let index = 0; index < spots.count; index += 1) uv.setXY(index, 0.5 + spots.getX(index) / 2.4, 0.5 - spots.getZ(index) / 2.4);
    own.add(face);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.265, 1.265, 0.24, 56, 1, true), rims[spot.quarter]);   // the number round the cap, seen from the road
    band.position.y = 1.12;
    own.add(band);
    const halo = new THREE.MeshBasicMaterial({color: mood});
    const collar = new THREE.Mesh(ring(0.98, 0.07, 72, 10), halo);            // the ring that slams down and throws the car
    collar.rotation.x = Math.PI / 2;
    own.add(collar);
    body.position.set(spot.middle.x, 0, spot.middle.z);
    body.rotation.y = Math.atan2(-spot.out.x, -spot.out.z);
    group.add(body);
    return {...spot, body, top, halo, collar, mood: new THREE.Color(mood), hitList: []};
  });
  group.list = list;
  group.show = (t, beat) => {
    for (const item of list) {
      const last = item.hitList.findLast((hit) => hit <= t);
      const age = last === undefined ? 9 : t - last;
      const flash = Math.exp(-age * 5);
      const squash = Math.exp(-age * 9) * Math.sin(age * 38);
      item.body.scale.set(1 + squash * 0.1, 1 - squash * 0.08, 1 + squash * 0.1);
      item.collar.position.y = 0.95 - 0.62 * Math.exp(-age * 7);
      item.collar.scale.setScalar(1 + 0.12 * flash);
      item.halo.color.copy(item.mood).multiplyScalar(0.4 + beat * 0.22 + flash * 0.65);
      item.top.emissiveIntensity = 0.2 + beat * 0.12 + flash * 0.45;
    }
  };
  return group;
}

// A traffic light: a box of three lamps with hoods, on a gantry over the road or on a pole
export function buildLights(spotList) {
  buildPaints();
  const glassList = [0xff1a10, 0xffb010, 0x10ff6a].map((colour) => {
    const paint = new THREE.MeshBasicMaterial();
    paint.userData.colour = new THREE.Color(colour);
    return paint;
  });
  const hood = new THREE.CylinderGeometry(0.62, 0.66, 0.6, 28, 1, true, Math.PI * 0.5, Math.PI).rotateX(Math.PI / 2);
  const headBin = buildBin();
  const dark = gloss(0x14182a);
  dark.side = THREE.DoubleSide;
  headBin.add(box(1.75, 4.6, 1.0, 0.35, 3), dark);
  headBin.add(box(1.95, 0.22, 1.2, 0.09), paints.brass, {y: 2.38});
  headBin.add(box(1.95, 0.22, 1.2, 0.09), paints.brass, {y: -2.38});
  [1.45, 0, -1.45].forEach((y, number) => {
    for (const face of [-1, 1]) {
      headBin.add(new THREE.CircleGeometry(0.52, 32), glassList[number], {y, z: face * 0.52, ry: face < 0 ? Math.PI : 0});
      headBin.add(ring(0.56, 0.08, 32, 8), paints.brass, {y, z: face * 0.51});
      headBin.add(hood, dark, {y: y + 0.03, z: face * 0.8});
    }
  });
  const head = headBin.finish(new THREE.Group(), {isShadowed: false});
  const group = new THREE.Group();
  for (const {x, y, z, turn, high, wide = 0, size = 1} of spotList) {
    const own = new THREE.Group();
    const bin = buildBin();
    const poles = wide ? [-wide, wide] : [0];
    for (const at of poles) {
      bin.add(lathe([[0.55, 0], [0.34, 0.5], [0.22, 0.8], [0.18, high], [0.3, high + 0.25], [0.001, high + 0.5]], 12), paints.iron, {x: at});
      bin.add(ring(0.3, 0.09, 20, 8), paints.brass, {x: at, y: 1.1, rx: Math.PI / 2});
    }
    if (wide) {
      bin.add(bar([-wide, high, 0], [wide, high, 0], 0.17, 10), paints.iron);
      bin.add(tube([[-wide, high - 2, 0], [-wide * 0.55, high - 0.35, 0], [0, high - 0.1, 0]], 0.07, {sides: 6}), paints.iron);
      bin.add(tube([[wide, high - 2, 0], [wide * 0.55, high - 0.35, 0], [0, high - 0.1, 0]], 0.07, {sides: 6}), paints.iron);
    }
    bin.finish(own);
    const box3 = head.clone();
    box3.scale.setScalar(size);
    box3.position.set(0, wide ? high - 2.45 * size : high + 2.4 * size, 0);
    own.add(box3);
    own.position.set(x, y, z);
    own.rotation.y = turn;
    group.add(own);
  }
  // `lit` is 0 red, 1 yellow, 2 green
  group.show = (lit, power) => {
    glassList.forEach((paint, number) => paint.color.copy(paint.userData.colour).multiplyScalar(number === lit ? 2.2 + power * 3.5 : 0.07));
  };
  return group;
}

// A slingshot: an arched road bridge between two posts, and a thick rubber band that snaps out on a hit
export function buildSlings(spotList) {
  buildPaints();
  const group = new THREE.Group();
  const list = spotList.map(({x, z, turn}, number) => {
    const own = new THREE.Group();
    const bin = buildBin();
    const deck = [];
    for (let step = 0; step <= 12; step += 1) {
      const u = step / 12 - 0.5;
      const high = 2.6 * (1 - 4 * u * u) + 0.3;
      deck.push([[-1.2, high - 0.35], [1.2, high - 0.35], [1.2, high], [1.0, high], [0.9, high - 0.1], [-0.9, high - 0.1], [-1.0, high], [-1.2, high], [-1.2, high - 0.35]].map(([dz, y]) => new THREE.Vector3(u * 12, y, dz)));
    }
    bin.add(loft(deck), paints.cream);
    for (let step = 1; step < 12; step += 1) {
      const u = step / 12 - 0.5;
      const high = 2.6 * (1 - 4 * u * u) + 0.3;
      for (const dz of [-1.1, 1.1]) {
        bin.add(bar([u * 12, high, dz], [u * 12, high + 0.8, dz], 0.05), paints.chrome);
        bin.add(ball(0.11, 8, 6), paints.bulb, {x: u * 12, y: high + 0.9, z: dz});
      }
    }
    for (const end of [-6.4, 6.4]) {
      bin.add(lathe([[1.1, 0], [0.85, 0.4], [0.7, 3.6], [1.0, 3.9], [0.8, 4.4], [0.001, 5]], 20), number % 2 ? paints.turquoise : paints.pink, {x: end});
      bin.add(ring(0.82, 0.16, 28, 8), paints.chrome, {x: end, y: 3.3, rx: Math.PI / 2});
    }
    bin.finish(own);
    const band = new THREE.Mesh(tube([[-6.4, 3.3, 0.9], [0, 3.3, 1.3], [6.4, 3.3, 0.9]], 0.34, {steps: 40}), paints.rubber);
    band.castShadow = true;
    own.add(band);
    own.position.set(x, 0, z);
    own.rotation.y = turn;
    group.add(own);
    return {band, phase: number};
  });
  group.show = (t, beatNow) => {
    for (const {band, phase} of list) {
      const own = (beatNow.number + phase) % 4 === 0 ? Math.exp(-beatNow.age * 7) * Math.sin(beatNow.age * 36) : 0;
      band.scale.z = 1 + own * 1.6;
      band.position.z = -own * 1.4;
    }
  };
  return group;
}

const BOARDS = [["FRIES", "#f2b41c", "#8e1226"], ["SODA POP", "#e8346e", "#fff2d0"], ["MOTEL", "#1ab0a8", "#10163a"], ["JAZZ", "#5a2ac0", "#ffd66a"], ["MILK", "#f6e8c2", "#1e4ac8"], ["GO!", "#d81830", "#fff2d0"]];

// Drop targets: a row of billboards beside the road; each falls when the car has passed it
export function buildBillboards(rowList) {
  buildPaints();
  const paintList = BOARDS.map(([text, back, front]) => new THREE.MeshStandardMaterial({roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.45, map: paintBoard(text, back, front), emissiveMap: paintBoard(text, back, front)}));
  const frameShape = box(3.5, 2.6, 0.3, 0.1);
  const faceShape = new THREE.PlaneGeometry(3.2, 2.3);
  const group = new THREE.Group();
  const list = rowList.flatMap(({x, y, z, turn, hitList}, row) => [0, 1, 2, 3].map((number) => {
    const own = new THREE.Group();
    const flap = new THREE.Group();
    const frame = new THREE.Mesh(frameShape, paints.chrome);
    frame.position.y = 1.9;
    frame.castShadow = true;
    flap.add(frame);
    for (const face of [-1, 1]) {
      const front = new THREE.Mesh(faceShape, paintList[(row * 4 + number) % paintList.length]);
      front.position.set(0, 1.9, face * 0.16);
      front.rotation.y = face < 0 ? Math.PI : 0;
      flap.add(front);
    }
    for (const side of [-1.2, 1.2]) flap.add(new THREE.Mesh(bar([side, 0, 0], [side, 0.7, 0], 0.12), paints.iron));
    for (const [radius, deep, paint] of [[1.05, 0.34, paints.cream], [0.72, 0.4, paints.red], [0.36, 0.46, paints.bulb]]) {     // a bull's eye: it is a target
      const disc = new THREE.Mesh(can(radius, radius, deep, 24), paint);
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 4.15;
      flap.add(disc);
    }
    own.add(flap);
    own.position.set(x + Math.cos(turn) * (number - 1.5) * 5.1, y, z - Math.sin(turn) * (number - 1.5) * 5.1);
    own.scale.setScalar(1.35);
    own.rotation.y = turn;
    group.add(own);
    return {flap, number, hitList};
  }));
  group.show = (t) => {
    for (const {flap, number, hitList} of list) {
      const hit = hitList.findLast((time) => time + number * 0.09 <= t);
      const age = hit === undefined ? 99 : t - hit - number * 0.09;
      const down = smooth(0, 0.2, age) * (1 - smooth(3.2, 4, age));
      flap.rotation.x = -down * 1.5 + (age < 0.7 ? Math.sin(age * 30) * Math.exp(-age * 8) * 0.12 : 0);
    }
  };
  return group;
}

function paintBoard(text, back, front) {
  return picture(384, 276, (pen) => {
    pen.fillStyle = back; pen.fillRect(0, 0, 384, 276);
    pen.fillStyle = "rgba(255,255,255,0.14)";
    for (let number = 0; number < 12; number += 1) { pen.beginPath(); pen.moveTo(192, 138); pen.arc(192, 138, 340, number * 0.524, number * 0.524 + 0.25); pen.fill(); }
    pen.strokeStyle = front; pen.lineWidth = 10; pen.strokeRect(16, 16, 352, 244);
    letters(pen, text, 192, 144, 100, 320, {colour: front});
  });
}

// The plunger: a car lift on a steel spring as thick as a house. `set(down)` 0 to 1 pushes it in
export function buildPlunger() {
  buildPaints();
  const group = new THREE.Group();
  const bin = buildBin();
  bin.add(lathe([[5.4, 0], [5.4, 0.4], [4.8, 0.7]], 40), paints.iron);
  for (const [x, z] of [[-4.6, -3.6], [4.6, -3.6], [-4.6, 3.6], [4.6, 3.6]]) {
    bin.add(bar([x, 0, z], [x, 5.2, z], 0.3, 14), paints.turquoise);
    bin.add(ball(0.4, 14, 10), paints.bulbPink, {x, y: 5.4, z});
    for (let y = 1; y < 5; y += 1.4) bin.add(ring(0.42, 0.1, 18, 6), paints.brass, {x, y, z, rx: Math.PI / 2});
  }
  bin.finish(group);
  const coil = new THREE.Mesh(spring(3.0, 1, 1, 0.01), paints.chrome);
  coil.geometry = spring(3.0, 5, 7, 0.42, 12);
  coil.castShadow = true;
  const table = new THREE.Group();
  const top = buildBin();
  top.add(box(6.6, 0.5, 8.6, 0.2), paints.red);
  top.add(box(6.9, 0.16, 8.9, 0.07), paints.chrome, {y: -0.27});
  for (let z = -3.6; z <= 3.6; z += 1.2) for (const x of [-2.9, 2.9]) top.add(ball(0.13, 8, 6), paints.bulb, {x, y: 0.3, z});
  top.finish(table);
  group.add(coil, table);
  group.set = (down) => {
    const high = mix(5.2, 1.7, down);
    coil.scale.y = high / 5;
    table.position.y = high + 0.45;
  };
  group.set(0);
  return group;
}

// A flipper as long as a street: a white bat with a red rubber edge and arrows on its back, round a fat hinge at its foot. It lies along +x;
// the group is turned by whoever swings it
export function buildFlipper(long) {
  buildPaints();
  const group = new THREE.Group();
  const outline = (grow) => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 1.9 + grow, Math.PI / 2, Math.PI * 1.5, false);
    shape.absarc(long, 0, 0.8 + grow, Math.PI * 1.5, Math.PI / 2, false);
    return shape;
  };
  const slab = (grow, deep, bevel) => new THREE.ExtrudeGeometry(outline(grow), {depth: deep, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24}).rotateX(-Math.PI / 2);
  const bin = buildBin();
  bin.add(slab(-0.12, 1.5, 0.2), paints.cream, {y: 0.45});
  bin.add(slab(0.28, 0.6, 0.22), paints.rubber, {y: 0.85});
  bin.add(slab(-0.5, 0.12, 0.05), paints.red, {y: 2.12});
  for (let number = 1; number <= 5; number += 1) {
    const x = number * long / 6;
    for (const side of [-1, 1]) bin.add(box(1.5, 0.12, 0.28, 0.04), paints.cream, {x: x - 0.45, y: 2.33, z: side * 0.42, ry: side * 0.7});
  }
  for (let number = 0; number <= 14; number += 1) {
    const share = number / 14;
    for (const side of [-1, 1]) bin.add(ball(0.2, 8, 6), number % 2 ? paints.bulb : paints.bulbPink, {x: share * long, y: 2.35, z: side * mix(1.55, 0.6, share)});
  }
  bin.add(lathe([[1.15, 2.1], [1.0, 2.9], [0.55, 3.2], [0.001, 3.3]], 32), paints.chrome);
  bin.add(ring(1.3, 0.2, 40, 8), paints.brass, {y: 2.4, rx: Math.PI / 2});
  return bin.finish(group);
}

// A harbour crane of lattice girders with a swinging hook
export function buildCrane() {
  buildPaints();
  const group = new THREE.Group();
  const bin = buildBin();
  const truss = (from, to, side, paint) => {
    const one = new THREE.Vector3(...from);
    const two = new THREE.Vector3(...to);
    const way = two.clone().sub(one);
    const across = new THREE.Vector3(0, 0, side);
    const up = new THREE.Vector3().crossVectors(way, across).normalize().multiplyScalar(side);
    const cornerList = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => across.clone().multiplyScalar(a * 0.5).addScaledVector(up, b * 0.5));
    const count = Math.ceil(way.length() / (side * 1.1));
    for (const corner of cornerList) bin.add(bar(one.clone().add(corner).toArray(), two.clone().add(corner).toArray(), 0.14, 6), paint);
    for (let step = 0; step < count; step += 1) {
      for (let face = 0; face < 4; face += 1) {
        const a = one.clone().addScaledVector(way, step / count).add(cornerList[face]);
        const b = one.clone().addScaledVector(way, (step + 1) / count).add(cornerList[(face + 1) % 4]);
        bin.add(bar(a.toArray(), b.toArray(), 0.07, 5), paint);
      }
    }
  };
  for (const x of [-4, 4]) for (const z of [-2.5, 2.5]) bin.add(bar([x, 0, z], [x * 0.35, 9, z * 0.45], 0.4, 10), paints.orange);
  bin.add(box(5, 2.6, 4, 0.5), paints.red, {y: 10});
  bin.add(box(1.6, 1.3, 4.1, 0.2), paints.glass, {x: 1.8, y: 10.4});
  truss([0, 11, 0], [0, 24, 0], 1.8, paints.yellow);
  truss([0, 23, 0], [17, 19, 0], 1.3, paints.yellow);
  truss([0, 23, 0], [-7, 21, 0], 1.3, paints.yellow);
  bin.add(box(3, 2.4, 2.2, 0.3), paints.iron, {x: -7.5, y: 20});
  bin.add(bar([0, 27, 0], [17, 19, 0], 0.07), paints.iron);
  bin.add(bar([0, 27, 0], [-7, 21, 0], 0.07), paints.iron);
  bin.add(bar([0, 24, 0], [0, 27, 0], 0.25), paints.yellow);
  bin.add(ball(0.35, 10, 8), paints.bulbPink, {y: 27.4});
  bin.finish(group);
  const hook = new THREE.Group();
  const load = buildBin();
  load.add(bar([0, 0, 0], [0, -8, 0], 0.05), paints.iron);
  load.add(box(4.2, 2.2, 2.2, 0.15), paints.turquoise, {y: -9.2});
  for (let x = -1.8; x <= 1.8; x += 0.45) for (const z of [-1.13, 1.13]) load.add(box(0.12, 2, 0.06), paints.turquoise, {x, y: -9.2, z});
  load.finish(hook);
  hook.position.set(15, 19, 0);
  group.add(hook);
  group.show = (t, beat) => { hook.rotation.z = Math.sin(t * 1.3) * 0.12 + beat * 0.03; hook.rotation.x = Math.sin(t * 0.9 + 1) * 0.08; };
  return group;
}

// A theatre front: fluted pillars, a canopy full of chasing bulbs, a tall upright sign
export function buildTheatre() {
  buildPaints();
  const group = new THREE.Group();
  const bin = buildBin();
  bin.add(box(20, 11, 7, 0.8), paints.violet, {y: 5.5});
  for (let x = -9; x <= 9; x += 3.6) bin.add(lathe([[0.7, 0], [0.5, 0.3], [0.42, 7.6], [0.62, 8]], 16), paints.cream, {x, z: 3.7});
  for (const [wide, high] of [[21, 11.4], [15, 13], [9, 14.6]]) bin.add(box(wide, 1.6, 6.4, 0.5), paints.pink, {y: high, z: -0.5});
  bin.add(box(17, 1.8, 4, 0.6), paints.red, {y: 8.8, z: 4.6});
  for (let x = -8; x <= 8; x += 4) bin.add(box(2.4, 4.4, 0.2, 0.6), paints.glass, {x, y: 2.6, z: 3.55});
  bin.finish(group);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.5), buildSignPaint("TONIGHT ONLY", "#f6e8c2", "#8e1226"));
  sign.position.set(0, 8.8, 6.65);
  const upright = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), buildSignPaint("ZIBBETH", "#3a0c52", "#ffd66a"));
  upright.position.set(0, 17, 1.5);
  group.add(sign, upright);
  const count = 120;
  const bulbs = new THREE.InstancedMesh(ball(0.16, 8, 6), new THREE.MeshBasicMaterial(), count);
  const holder = new THREE.Matrix4();
  for (let number = 0; number < count; number += 1) {
    const x = (number % 40) / 39 * 17 - 8.5;
    const y = number < 40 ? 9.8 : number < 80 ? 7.8 : 12.3;
    bulbs.setMatrixAt(number, holder.makeTranslation(x, y, number < 80 ? 6.6 : 2.8));
  }
  group.add(bulbs);
  const colour = new THREE.Color();
  group.show = (t, beatNumber) => {
    for (let number = 0; number < count; number += 1) bulbs.setColorAt(number, colour.set(0xffc860).multiplyScalar((number + beatNumber * 2) % 4 < 2 ? 3 : 0.25));
    bulbs.instanceColor.needsUpdate = true;
  };
  return group;
}

// A big wheel with gondolas that hang level
export function buildBigWheel() {
  buildPaints();
  const group = new THREE.Group();
  const stand = buildBin();
  for (const z of [-2.4, 2.4]) for (const x of [-6, 6]) stand.add(bar([x, 0, z * 1.6], [0, 14, z], 0.4, 10), paints.cream);
  stand.add(bar([0, 14, -2.8], [0, 14, 2.8], 0.8, 16), paints.brass);
  stand.finish(group);
  const wheel = new THREE.Group();
  const bin = buildBin();
  for (const z of [-1.4, 1.4]) {
    bin.add(ring(11, 0.22, 90, 8), paints.pink, {z});
    bin.add(ring(8, 0.12, 90, 6), paints.turquoise, {z});
    for (let number = 0; number < 16; number += 1) {
      const at = (number / 16) * Math.PI * 2;
      bin.add(bar([0, 0, z], [Math.cos(at) * 11, Math.sin(at) * 11, z], 0.1, 6), paints.chrome);
    }
    for (let number = 0; number < 64; number += 1) {
      const at = (number / 64) * Math.PI * 2;
      bin.add(ball(0.2, 8, 6), [paints.bulb, paints.bulbPink, paints.bulbTeal, paints.bulb][number % 4], {x: Math.cos(at) * 11.25, y: Math.sin(at) * 11.25, z: z * 1.1});
    }
  }
  bin.finish(wheel);
  wheel.position.y = 14;
  group.add(wheel);
  const car = buildBin();
  car.add(lathe([[0.001, -2.4], [1.0, -2.3], [1.25, -1.6], [1.2, -1.4]], 16), paints.yellow);
  car.add(lathe([[1.3, -0.5], [0.9, -0.2], [0.001, -0.05]], 16), paints.red);
  for (let number = 0; number < 4; number += 1) car.add(bar([Math.cos(number * 1.571) * 1.15, -1.5, Math.sin(number * 1.571) * 1.15], [Math.cos(number * 1.571) * 1.15, -0.45, Math.sin(number * 1.571) * 1.15], 0.06), paints.chrome);
  const gondola = car.finish(new THREE.Group());
  const carList = Array.from({length: 12}, () => { const one = gondola.clone(); group.add(one); return one; });
  group.show = (t) => {
    const turn = t * 0.25;
    wheel.rotation.z = turn;
    carList.forEach((one, number) => {
      const at = turn + (number / 12) * Math.PI * 2;
      one.position.set(Math.cos(at) * 11, 14 + Math.sin(at) * 11, 0);
      one.rotation.z = Math.sin(t * 2 + number) * 0.06;
    });
  };
  group.show(0);
  return group;
}

// The ramp's deck under the parts of a road that leave the ground: a loft with kerbs, lamps and pillars
export function buildDecks(pathList, road, {hasPillars = true} = {}) {
  buildPaints();
  const bin = buildBin();
  for (const points of pathList) {
    const rings = [];
    points.forEach((point, number) => {
      const next = points[Math.min(points.length - 1, number + 1)];
      const before = points[Math.max(0, number - 1)];
      const side = new THREE.Vector3(next.z - before.z, 0, before.x - next.x).normalize();
      const at = (off, high) => point.clone().addScaledVector(side, off).setY(Math.max(0, point.y + high));
      rings.push([at(-road, -0.7), at(road, -0.7), at(road + 0.35, 0.45), at(road, 0.45), at(road - 0.15, -0.03), at(-road + 0.15, -0.03), at(-road, 0.45), at(-road - 0.35, 0.45), at(-road, -0.7)]);
      if (number % 4 === 0) {
        for (const off of [-road - 0.2, road + 0.2]) bin.add(ball(0.16, 8, 6), paints.bulb, {x: at(off, 0.65).x, y: at(off, 0.65).y, z: at(off, 0.65).z});
      }
      if (hasPillars && number % 9 === 0 && point.y > 1.6) {
        for (const off of [-road + 0.6, road - 0.6]) bin.add(lathe([[0.55, 0], [0.34, 0.6], [0.34, point.y - 0.9], [0.6, point.y - 0.6]], 10), paints.concrete, {x: at(off, 0).x, z: at(off, 0).z});
      }
    });
    bin.add(loft(rings, {isCapped: false}), paints.iron);
    bin.add(tube(rings.map((ringOf) => ringOf[2]), 0.13, {steps: rings.length * 2}), paints.red);
    bin.add(tube(rings.map((ringOf) => ringOf[7]), 0.13, {steps: rings.length * 2}), paints.red);
  }
  return bin.finish(new THREE.Group());
}
