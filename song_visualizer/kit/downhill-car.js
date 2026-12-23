// The car of the effect `downhill`: a tiny round car of no maker, sun bleached, dented and patched, on real springs, with far too much luggage
// on its roof. Every part it can lose is a mesh of its own, so the same part rolls behind it afterwards. Front at +z, the road at y 0.
import * as THREE from "three";
import {ball, bar, box, buildBin, can, gloss, lamp, lathe, letters, loft, matte, metal, picture, ring, spring, tube} from "./pinball-shapes.js";
import {clamp, mix, smooth} from "./song.js";
import {leather as hideSkin, mud, screen, seedSkins} from "./downhill-skins.js";

export const WHEEL = 0.46;
const AXLES = [1.12, -1.08];
const TRACK = 0.98;

// a closed superellipse in x and y: rounder as `soft` comes near 2, squarer as it grows
function section(z, wide, low, high, soft = 3, count = 40) {
  return Array.from({length: count + 1}, (_, number) => {
    const at = (number / count) * Math.PI * 2;
    const [c, s] = [Math.cos(at), Math.sin(at)];
    return new THREE.Vector3(Math.sign(c) * Math.abs(c) ** (2 / soft) * wide, (low + high) / 2 + Math.sign(s) * Math.abs(s) ** (2 / soft) * (high - low) / 2, z);
  });
}

// pushes a few shallow dents into a shape
function dent(geometry, random, count = 6, deep = 0.07) {
  const spots = geometry.attributes.position;
  const centres = Array.from({length: count}, () => {
    const number = Math.floor(random() * spots.count);
    return new THREE.Vector3(spots.getX(number), spots.getY(number), spots.getZ(number));
  });
  const point = new THREE.Vector3();
  for (let number = 0; number < spots.count; number += 1) {
    point.fromBufferAttribute(spots, number);
    let push = 0;
    for (const centre of centres) push = Math.max(push, clamp(1 - point.distanceTo(centre) / 0.45) ** 2);
    spots.setXYZ(number, point.x * (1 - push * deep), point.y - push * deep * 0.3, point.z * (1 - push * deep * 0.5));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// sun bleached paint: pale streaks, rust round the edges, scratches
function bleached(base, random) {
  // where the lacquer is gone (chips, rust) the metal is rough and does not mirror
  const flaws = [];
  for (let number = 0; number < 40; number += 1) flaws.push([random() * 512, random() < 0.6 ? 60 + random() * 150 : random() * 512, 2 + random() ** 3 * 11]);
  // a chip is a small round scar with a soft uneven edge, flush with the paint
  const chip = (pen, x, y, size, fill) => {
    pen.fillStyle = fill;
    pen.beginPath();
    for (let n = 0; n <= 16; n += 1) { const r = size * (0.85 + Math.sin(n * 2.7 + x) * 0.18); pen[n ? "lineTo" : "moveTo"](x + Math.cos((n / 16) * 6.283) * r, y + Math.sin((n / 16) * 6.283) * r * 0.8); }
    pen.fill();
  };
  const rough = picture(256, 256, (pen) => {
    pen.fillStyle = "#a8a8a8"; pen.fillRect(0, 0, 256, 256);
    for (const [x, y, size] of flaws) chip(pen, x / 2, y / 2, size / 2, "#f0f0f0");
  }, {isColour: false});
  // painted metal with a soft shine, never a mirror
  return new THREE.MeshPhysicalMaterial({roughness: 0.85, roughnessMap: rough, metalness: 0.02, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.35,side: THREE.DoubleSide, map: picture(512, 512, (pen) => {
    pen.fillStyle = base; pen.fillRect(0, 0, 512, 512);
    for (let number = 0; number < 90; number += 1) {
      const [x, y, size] = [random() * 512, random() * 512, 14 + random() * 70];
      const soft = pen.createRadialGradient(x, y, 0, x, y, size);
      soft.addColorStop(0, `rgba(255,248,225,${0.05 + random() * 0.14})`); soft.addColorStop(1, "rgba(255,248,225,0)");
      pen.fillStyle = soft; pen.fillRect(x - size, y - size, size * 2, size * 2);
    }
    for (let number = 0; number < 260; number += 1) {
      pen.fillStyle = `rgba(${110 + random() * 60},${50 + random() * 30},20,${0.2 + random() * 0.5})`;
      pen.beginPath(); pen.arc(random() * 512, random() < 0.7 ? 420 + random() * 92 : random() * 512, random() * random() * 6, 0, 7); pen.fill();
    }
    pen.strokeStyle = "rgba(255,255,255,0.35)"; pen.lineWidth = 1;
    for (let number = 0; number < 70; number += 1) { const [x, y] = [random() * 512, random() * 512]; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + random() * 30 - 15, y + random() * 8); pen.stroke(); }
    // chips down to the primer, rusted in the middle
    for (const [x, y, size] of flaws) {
      chip(pen, x, y, size * 1.15, "rgba(235,228,205,0.5)");
      chip(pen, x + 0.5, y + 0.5, size * 0.85, "rgba(122,112,102,0.85)");
      chip(pen, x + 1, y + 0.5, size * 0.4, "rgba(122,66,30,0.8)");
    }
    // seams with rust running down from them, and road dust thick on the lower parts
    for (const x of [6, 150, 372, 506]) {
      pen.fillStyle = "rgba(40,22,10,0.55)"; pen.fillRect(x - 1.5, 0, 3, 512);
      for (let number = 0; number < 70; number += 1) { pen.fillStyle = `rgba(${130 + random() * 50},${60 + random() * 30},20,${0.2 + random() * 0.4})`; pen.fillRect(x - 5 + random() * 10, random() * 512, 2 + random() * 4, 3 + random() * 16); }
    }
    const dust = pen.createLinearGradient(0, 30, 0, 240);
    dust.addColorStop(0, "rgba(176,142,100,0)"); dust.addColorStop(0.5, "rgba(176,142,100,0.75)"); dust.addColorStop(1, "rgba(176,142,100,0)");
    pen.fillStyle = dust; pen.fillRect(0, 30, 512, 210);
    for (let number = 0; number < 900; number += 1) { pen.fillStyle = `rgba(${150 + random() * 60},${120 + random() * 40},85,${random() * 0.7})`; pen.fillRect(random() * 512, 40 + random() ** 2 * 230, 1 + random() * 3, 1 + random() * 3); }
  })});
}

export function buildCar(random) {
  const paint = bleached("#4fb3a6", random);
  const orange = bleached("#e58a3c", random);
  const blue = bleached("#3f6fb5", random);
  const cream = bleached("#efe2bd", random);
  const primer = matte(0x8b8a86, {roughness: 0.65});
  const chrome = metal(0xe6eaf0, 0.06, {envMapIntensity: 1.8});
  seedSkins(random);
  const caked = mud();
  const hide = hideSkin("#8a4426");
  const wiped = screen();
  const iron = metal(0x3a3f46, 0.45);
  const rubber = matte(0xffffff, {roughness: 0.9, map: caked.map, normalMap: caked.normalMap});
  const glass = new THREE.MeshPhysicalMaterial({map: wiped, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.32, clearcoat: 1, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false});
  const seatPaint = matte(0xffffff, {roughness: 0.48, map: hide.map, normalMap: hide.normalMap});
  const glow = lamp(0xfff0c0, 1.05);
  const lampBowl = matte(0xb8a878, {roughness: 0.3, metalness: 0.7, emissive: 0x3a2c10});
  const lens = new THREE.MeshPhysicalMaterial({color: 0xcfe8ff, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.3, clearcoat: 1, envMapIntensity: 1.4, depthWrite: false});
  const red = lamp(0xff3a20, 1.3);
  const make = (build, spot) => {
    const bin = buildBin();
    build((geometry, material, at) => bin.add(geometry, material, at));
    const group = bin.finish(new THREE.Group());
    if (spot) group.position.set(...spot);
    return group;
  };

  const car = new THREE.Group();
  const body = new THREE.Group();                      // all that hangs on the springs
  car.add(body);

  // 1. The tub: round, fat in the middle, open on top
  const tub = [[-1.72, 0.3, 0.86, 1.2], [-1.62, 0.66, 0.68, 1.42], [-1.35, 0.86, 0.6, 1.52], [-0.8, 0.94, 0.56, 1.5], [0.0, 0.9, 0.56, 1.42], [0.62, 0.9, 0.58, 1.42], [0.72, 0.84, 0.58, 1.02],
               [1.2, 0.76, 0.62, 1.0], [1.55, 0.62, 0.68, 0.98], [1.72, 0.3, 0.76, 0.94]];
  body.add(make((add) => {
    add(dent(loft(tub.map(([z, wide, low, high]) => section(z, wide, low, high, 3.2))), random, 9), paint);
    add(box(1.6, 0.1, 2.6, 0.04), iron, {y: 0.56});
    for (const x of [-0.82, 0.82]) add(tube([[x * 0.9, 1.46, -1.3], [x * 1.13, 1.47, -0.5], [x * 1.1, 1.42, 0.4], [x, 1.4, 0.66]], 0.05, {sides: 8}), chrome);
    // a headlamp: a painted bowl, a chrome rim, a small bulb and a domed glass with ribs in front of it
    for (const x of [-0.45, 0.45]) {
      add(ball(0.21, 20, 14), paint, {x, y: 0.86, z: 1.6, sz: 0.7});
      add(ring(0.175, 0.028, 32, 8), chrome, {x, y: 0.86, z: 1.74});
      add(new THREE.CircleGeometry(0.165, 24), lampBowl, {x, y: 0.86, z: 1.742});
      add(ball(0.055, 14, 10), glow, {x, y: 0.86, z: 1.755});
      add(new THREE.SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, 0, 1.05).rotateX(Math.PI / 2), lens, {x, y: 0.86, z: 1.66});
      for (const side of [-0.075, 0, 0.075]) add(box(0.008, 0.26, 0.008), chrome, {x: x + side, y: 0.86, z: 1.836 - Math.abs(side) * 0.3});
    }
    for (const x of [-0.6, 0.6]) add(ball(0.1, 14, 10), red, {x, y: 0.98, z: -1.66});
    add(can(0.07, 0.08, 0.6, 12), iron, {x: -0.55, y: 0.6, z: -1.75, rx: Math.PI / 2});
    add(ring(0.085, 0.02, 16, 6), chrome, {x: -0.55, y: 0.6, z: -2.05});
    for (let number = 0; number < 5; number += 1) add(box(0.09, 0.02, 0.5, 0.008), iron, {x: (number - 2) * 0.17, y: 1.5 - Math.abs(number - 2) * 0.012, z: -1.3, rx: 0.12});
    for (let number = 0; number < 14; number += 1) add(ball(0.022, 8, 6), chrome, {x: 0.92 * (number % 2 ? 1 : -1), y: 0.74, z: -1.1 + Math.floor(number / 2) * 0.28});
  }));
  // seats, wheel to steer and the engine: what is left at the end
  body.add(make((add) => {
    for (const x of [-0.4, 0.4]) {
      add(box(0.6, 0.2, 0.62, 0.09), seatPaint, {x, y: 1.12, z: -0.3});
      add(box(0.6, 0.86, 0.2, 0.1), seatPaint, {x, y: 1.56, z: -0.66, rx: -0.14});
      for (let y = 1.3; y < 1.95; y += 0.15) add(bar([x - 0.26, y, -0.535 - (y - 1.56) * 0.14], [x + 0.26, y, -0.535 - (y - 1.56) * 0.14], 0.018), cream);
    }
    add(ring(0.27, 0.035, 36, 10), rubber, {x: -0.4, y: 1.52, z: 0.42, rx: -0.5});
    add(bar([-0.4, 1.52, 0.42], [-0.4, 1.1, 0.72], 0.03), iron);
    for (const turn of [0, 2.1, 4.2]) add(bar([-0.4, 1.52, 0.42], [-0.4 + Math.sin(turn) * 0.26, 1.52 + Math.cos(turn) * 0.23, 0.42 - Math.cos(turn) * 0.12], 0.014), chrome);
  }));
  const engine = make((add) => {
    add(box(0.72, 0.3, 0.6, 0.08), iron, {y: 1.02, z: 1.14});
    for (const x of [-0.22, 0, 0.22]) { add(can(0.09, 0.09, 0.34, 16), chrome, {x, y: 1.26, z: 1.14}); add(ring(0.095, 0.018, 16, 6), iron, {x, y: 1.36, z: 1.14, rx: Math.PI / 2}); }
    add(can(0.2, 0.2, 0.16, 24), orange.clone(), {x: 0.2, y: 1.44, z: 0.92});
    for (const x of [-0.3, 0.3]) add(tube([[x, 1.1, 1.34], [x * 1.5, 1.34, 1.3], [x * 1.3, 1.22, 0.86]], 0.05, {sides: 8}), chrome);
    add(ring(0.17, 0.03, 24, 8), rubber, {y: 1.04, z: 1.47});
  });
  body.add(engine);

  // 2. Everything that can be lost: name, its mesh and the middle it turns about
  const parts = {};
  const part = (name, group, centre, radius) => {
    const own = new THREE.Group();
    own.position.set(...centre);
    group.position.set(-centre[0], -centre[1], -centre[2]);
    own.add(group);
    own.userData = {name, radius, home: new THREE.Vector3(...centre)};
    parts[name] = own;
    body.add(own);
    return own;
  };
  for (const [name, half, skin] of [["doorRight", 1, orange], ["doorLeft", -1, paint]]) {
    part(name, make((add) => {
      add(dent(loft([-0.62, -0.3, 0.1, 0.45, 0.6].map((z, number) => [[0.9, 0.62], [0.99, 0.8], [1.02, 1.1], [0.98, 1.38], [0.93, 1.45], [0.89, 1.38], [0.92, 1.1], [0.88, 0.66], [0.9, 0.62]]
        .map(([x, y]) => new THREE.Vector3(half * (x - (number === 0 || number === 4 ? 0.05 : 0)), y, z)))), random, 2), skin);
      add(box(0.06, 0.05, 0.2, 0.02), chrome, {x: half * 1.04, y: 1.18, z: -0.4});
      add(ring(0.1, 0.02, 16, 6), chrome, {x: half * 1.03, y: 1.0, z: 0.2, ry: Math.PI / 2});
    }), [half * 0.96, 1.02, 0], 0.55);
  }
  part("bonnet", make((add) => {
    add(dent(loft([[0.66, 0.84, 1.47], [1.0, 0.8, 1.45], [1.4, 0.7, 1.36], [1.68, 0.46, 1.15]].map(([z, wide, high]) =>
      [...Array.from({length: 17}, (_, n) => { const a = Math.PI - (n / 16) * Math.PI; return new THREE.Vector3(Math.cos(a) * wide, 0.95 + Math.sin(a) * (high - 0.95), z); }),
       ...Array.from({length: 17}, (_, n) => { const a = (n / 16) * Math.PI; return new THREE.Vector3(Math.cos(a) * wide * 0.95, 0.95 + Math.sin(a) * (high - 1.0), z); })]), {isCapped: false}), random, 3), orange);
    for (const x of [-0.24, 0.24]) add(box(0.03, 0.02, 0.5, 0.008), chrome, {x, y: 1.46, z: 1.02, rx: 0.1});
  }), [0, 1.3, 1.1], 0.75);
  part("bumper", make((add) => {
    add(tube([[-0.98, 0.62, 1.42], [-0.72, 0.56, 1.86], [0, 0.54, 1.96], [0.72, 0.56, 1.86], [0.98, 0.62, 1.42]], 0.085, {sides: 12, steps: 40}), chrome);
    for (const x of [-0.35, 0.35]) add(box(0.09, 0.24, 0.1, 0.04), chrome, {x, y: 0.62, z: 1.95});
  }), [0, 0.57, 1.8], 0.4);
  for (const [name, half, z, skin] of [["fenderFR", 1, AXLES[0], blue], ["fenderFL", -1, AXLES[0], paint], ["fenderRR", 1, AXLES[1], paint], ["fenderRL", -1, AXLES[1], primer]]) {
    part(name, make((add) => {
      const rings = Array.from({length: 17}, (_, number) => {
        const a = -0.12 + (number / 16) * (Math.PI + 0.24);
        return [[0.66, -0.3], [0.74, -0.24], [0.79, 0], [0.74, 0.24], [0.66, 0.3], [0.63, 0.24], [0.66, 0], [0.63, -0.24], [0.66, -0.3]]
          .map(([r, x]) => new THREE.Vector3(half * (TRACK + x * 0.86), 0.5 + Math.sin(a) * r, z + Math.cos(a) * r));
      });
      add(dent(loft(rings, {isCapped: false}), random, 2, 0.05), skin);
      // the inner side of the fender, black with road dirt, and its rolled edge
      const inner = rings.map((points) => [points[5], points[6], points[7]].map((point) => new THREE.Vector3(point.x, 0.5 + (point.y - 0.5) * 0.93, z + (point.z - z) * 0.93)));
      add(loft(inner, {isCapped: false}), rubber);
      for (const edge of [1, 3]) add(tube(rings.map((points) => points[edge].toArray()), 0.022, {sides: 6, steps: 40}), skin);
    }), [half * TRACK, 1.0, z], 0.55);
  }
  // the shell and the rack are their own paint, so the view from the driver's seat can take them off and keep the windscreen's frame
  const shellPaint = cream.clone();
  const rackPaint = iron.clone();
  const roof = make((add) => {
    for (const x of [-0.84, 0.84]) for (const [low, high] of [[0.62, 0.3], [-0.2, -0.2], [-1.3, -1.02]]) add(bar([x * 1.06, 1.45, low], [x * 0.93, 2.14, high], 0.045, 10), cream);
    add(tube([[-0.8, 2.1, 0.32], [0, 2.14, 0.34], [0.8, 2.1, 0.32]], 0.045, {sides: 8}), cream);
    add(bar([-0.45, 1.5, 0.6], [0.05, 1.82, 0.49], 0.012, 6), iron);
    add(dent(loft([[-1.2, 0.5, 2.1, 2.2], [-1.0, 0.84, 2.09, 2.36], [-0.4, 0.9, 2.1, 2.44], [0.1, 0.86, 2.1, 2.4], [0.42, 0.6, 2.1, 2.24]].map(([z, wide, low, high]) => section(z, wide, low, high, 2.6))), random, 4), shellPaint);
    add(box(1.62, 0.6, 0.03), glass, {y: 1.78, z: 0.47, rx: -0.42});
    add(box(1.55, 0.5, 0.03), glass, {y: 1.78, z: -1.17, rx: 0.36});
    for (const x of [-0.82, 0.82]) add(tube([[x, 2.42, -0.95], [x, 2.62, -0.9], [x, 2.62, 0.05], [x, 2.4, 0.12]], 0.03, {sides: 8}), rackPaint);
    for (const z of [-0.9, -0.42, 0.05]) add(bar([-0.82, 2.62, z], [0.82, 2.62, z], 0.03, 8), rackPaint);
  });
  const roofTop = roof.children.filter((mesh) => mesh.material === shellPaint || mesh.material === rackPaint);
  part("roof", roof, [0, 2.1, -0.4], 0.85);

  // the luggage: each piece its own, heaped on the rack
  const leather = [matte(0x8a4a22, {roughness: 0.5}), matte(0xb8303c, {roughness: 0.45}), matte(0x2f5d50, {roughness: 0.5}), matte(0xd9a82c, {roughness: 0.5}), matte(0x3c4f8a, {roughness: 0.5})];
  const brass = metal(0xd9a83c, 0.3);
  const straps = matte(0x3a2414, {roughness: 0.7});
  const trunk = (w, h, d, skin) => (add) => {
    add(box(w, h, d, Math.min(w, h, d) * 0.22, 4), skin);
    for (const x of [-w * 0.28, w * 0.28]) add(box(0.07, h + 0.025, d + 0.025, 0.02), straps, {x});
    add(tube([[-0.12, h / 2, 0], [-0.08, h / 2 + 0.1, 0], [0.08, h / 2 + 0.1, 0], [0.12, h / 2, 0]], 0.022, {sides: 8}), straps);
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const y of [-h / 2 + 0.05, h / 2 - 0.05]) add(ball(0.04, 8, 6), brass, {x, y, z: d / 2});
  };
  const load = [
    ["case1", trunk(0.86, 0.34, 0.62, leather[0]), [-0.34, 2.83, -0.62], 0.3],
    ["case2", trunk(0.7, 0.42, 0.56, leather[1]), [0.42, 2.87, -0.5], 0.32],
    ["case3", trunk(0.66, 0.28, 0.5, leather[2]), [-0.24, 3.15, -0.52], 0.28],
    ["case4", trunk(0.52, 0.34, 0.4, leather[3]), [0.36, 3.26, -0.4], 0.26],
    ["roll", (add) => {
      add(can(0.21, 0.21, 1.5, 24), leather[4], {rz: Math.PI / 2});
      for (const x of [-0.5, 0, 0.5]) add(ring(0.215, 0.025, 28, 8), straps, {x, ry: Math.PI / 2});
      for (const x of [-0.76, 0.76]) add(ring(0.11, 0.05, 20, 8), cream, {x, ry: Math.PI / 2});
    }, [0, 2.84, 0.0], 0.24],
    ["cage", (add) => {
      for (let number = 0; number < 12; number += 1) { const a = (number / 12) * Math.PI * 2; add(tube([[Math.cos(a) * 0.22, -0.22, Math.sin(a) * 0.22], [Math.cos(a) * 0.22, 0.12, Math.sin(a) * 0.22], [0, 0.34, 0]], 0.012, {sides: 6}), brass); }
      for (const y of [-0.22, 0, 0.12]) add(ring(0.22, 0.016, 28, 6), brass, {y, rx: Math.PI / 2});
      add(ring(0.06, 0.015, 16, 6), brass, {y: 0.4});
    }, [0.5, 3.3, 0.02], 0.3],
    ["pot", (add) => { add(lathe([[0.001, -0.16], [0.24, -0.16], [0.3, 0.02], [0.27, 0.16], [0.31, 0.19]], 28), metal(0xb8552c, 0.3)); add(ring(0.12, 0.022, 20, 6, Math.PI), iron, {y: 0.2}); }, [-0.5, 3.45, -0.46], 0.28],
  ];
  for (const [name, build, centre, radius] of load) {
    const group = make(build);
    group.userData = {};
    const own = new THREE.Group();
    own.position.set(...centre);
    own.rotation.y = (random() - 0.5) * 0.5;
    own.add(group);
    own.userData = {name, radius, home: new THREE.Vector3(...centre), turn: own.rotation.y, isLoad: true};
    parts[name] = own;
    body.add(own);
  }
  part("rope", make((add) => {
    for (const z of [-0.62, -0.18]) add(tube([[-0.82, 2.62, z], [-0.6, 3.05, z + 0.05], [-0.1, 3.3, z], [0.4, 3.45, z + 0.08], [0.72, 3.05, z], [0.82, 2.62, z]], 0.018, {sides: 6, steps: 40}), cream);
  }), [0, 3, -0.4], 0.5);
  const plateMap = picture(512, 160, (pen) => {
    pen.fillStyle = "#f6f1e0"; pen.fillRect(0, 0, 512, 160);
    pen.strokeStyle = "#1d2a48"; pen.lineWidth = 12; pen.strokeRect(10, 10, 492, 140);
    letters(pen, "PJ ABSI", 256, 86, 110, 450, {colour: "#1d2a48"});
  });
  const platePaint = new THREE.MeshStandardMaterial({map: plateMap, roughness: 0.4, emissive: 0xffffff, emissiveMap: plateMap, emissiveIntensity: 0.25});
  for (const [z, turn, y] of [[-1.78, Math.PI, 0.82], [1.84, 0, 0.78]]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.26), platePaint);
    plate.position.set(0, y, z);
    plate.rotation.y = turn;
    body.add(plate);
  }
  // the lamp on its wobbling stalk
  const stalk = make((add) => {
    add(tube([[0, 0, 0], [0.03, 0.5, -0.02], [-0.02, 1.0, -0.08], [0, 1.4, -0.2]], 0.025, {sides: 8}), iron);
    add(lathe([[0.001, 0.1], [0.1, 0.07], [0.2, -0.08], [0.18, -0.1], [0.001, -0.04]], 24), red.clone(), {y: 1.4, z: -0.2});
    add(ball(0.09, 14, 10), glow, {y: 1.3, z: -0.2});
  }, [0.72, 1.4, -1.35]);
  body.add(stalk);

  // 3. Wheels, their springs and the arms that hold them
  const wheelShape = () => make((add) => {
    add(ring(WHEEL - 0.13, 0.13, 40, 18), rubber, {ry: Math.PI / 2});
    for (const x of [-0.11, 0.11]) add(ring(WHEEL - 0.2, 0.022, 40, 8), cream, {x, ry: Math.PI / 2});
    add(can(0.22, 0.22, 0.14, 28), primer, {rz: Math.PI / 2});
    add(ball(0.12, 16, 12), chrome, {sx: 1.1});
    for (let number = 0; number < 6; number += 1) add(ball(0.03, 8, 6), chrome, {x: 0.09, y: Math.cos(number) * 0.16, z: Math.sin(number) * 0.16});
    for (let number = 0; number < 18; number += 1) { const a = (number / 18) * Math.PI * 2; add(box(0.17, 0.05, 0.085, 0.012), rubber, {y: Math.cos(a) * (WHEEL - 0.022), z: Math.sin(a) * (WHEEL - 0.022), rx: a}); }
  });
  const coilShape = spring(0.15, 1, 6, 0.035, 8);
  const coilPaint = metal(0xd85a2a, 0.3);
  const wheels = AXLES.flatMap((z, axle) => [-1, 1].map((half) => {
    const hub = new THREE.Group();
    const wheel = wheelShape();
    hub.add(wheel);
    hub.position.set(half * TRACK, WHEEL, z);
    const coil = new THREE.Mesh(coilShape, coilPaint);
    coil.castShadow = true;
    const arm = new THREE.Mesh(bar([0, 0, 0], [half * -0.6, 0.12, 0], 0.055, 8), iron);
    hub.add(arm);
    car.add(hub, coil);
    const name = `wheel${axle ? "R" : "F"}${half > 0 ? "R" : "L"}`;
    return {hub, wheel, coil, half, z, front: axle === 0, name};
  }));

  // 4. The two scarves, knitted cloth: the yellow one knotted to the left seat, the red one to the aerial. Each has two faces with the
  // wool's thickness between them, folds across that travel to the end, the folds' shade in its colour, and a fringe
  const PIECES = 30;
  const ACROSS = 7;
  const scarves = [[-1, 0xffc21a, [-0.42, 1.99, -0.7]], [1, 0xd8222a, [0.7, 2.38, -1.43]]].map(([half, colour, root]) => {
    const own = new THREE.Color(colour);
    const faces = [1, -1].map((face) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PIECES * ACROSS * 3), 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(PIECES * ACROSS * 3), 3));
      const index = [];
      for (let row = 0; row < PIECES - 1; row += 1) for (let n = 0; n < ACROSS - 1; n += 1) {
        const a = row * ACROSS + n;
        index.push(a, a + 1, a + ACROSS, a + 1, a + ACROSS + 1, a + ACROSS);
      }
      geometry.setIndex(index);
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.25}));
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      body.add(mesh);
      return {face, mesh};
    });
    // the knot that holds it, and the fringe at its end
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.06, 0.035, 40, 8), matte(colour, {roughness: 0.95}));
    knot.position.set(...root);
    body.add(knot);
    const fringe = Array.from({length: ACROSS}, () => {
      const thread = new THREE.Mesh(can(0.012, 0.004, 0.16, 5), matte(colour, {roughness: 0.95}));
      body.add(thread);
      return thread;
    });
    return {half, own, root, faces, fringe};
  });
  // the knot the two scarves make of themselves when the engine stops
  const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.13, 0.06, 80, 10, 2, 3), matte(0xe8701c, {roughness: 0.95}));
  body.add(bow);
  const MEET = new THREE.Vector3(0.05, 2.3, -1.75);

  // `state`: {t, roll: the wheels' turn, steer, heave, pitch, lean, sway: [x, y] of the load, late, has(name): is the part still on, wind 0..1, tie 0..1,
  // drop(corner): how far that wheel hangs or is pushed up}
  car.show = (state) => {
    const {t, spin, steer, heave, pitch, lean, sway, has, wind, tie} = state;
    body.position.y = heave;
    body.rotation.set(pitch, 0, lean);
    for (const [name, own] of Object.entries(parts)) {
      own.visible = has(name);
      if (own.userData.isLoad) {
        const {home, turn} = own.userData;
        const high = (home.y - 2.5) * 1.6 + 0.4;
        own.position.set(home.x + sway[0] * high, home.y + Math.max(0, sway[1] * high), home.z + sway[0] * 0.2);
        own.rotation.set(sway[1] * 0.5, turn, -sway[0] * 0.8 * high);
      }
    }
    stalk.rotation.set(sway[1] * 1.4 + Math.sin(t * 9.3) * 0.05, 0, sway[0] * 2.4 + Math.sin(t * 7.1) * 0.07);
    engine.position.y = Math.sin(t * 90) * 0.006;
    wheels.forEach(({hub, wheel, coil, half, z, front, name}, corner) => {
      const off = state.drop(corner);
      hub.visible = coil.visible = has(name);
      hub.position.set(half * TRACK, WHEEL + off, z);
      hub.rotation.y = front ? steer : 0;
      wheel.rotation.x = spin;
      const top = 1.06 + heave - pitch * z + lean * half * TRACK;
      const low = WHEEL + off + 0.06;
      coil.position.set(half * (TRACK - 0.28), low, z);
      coil.scale.y = Math.max(0.12, top - low);
    });
    roofTop.forEach((mesh) => { mesh.visible = !state.isOpen; });
    for (const {half, own, root, faces, fringe} of scarves) {
      const end = new THREE.Vector3();
      for (const {face, mesh} of faces) {
        const spots = mesh.geometry.attributes.position;
        const tints = mesh.geometry.attributes.color;
        for (let row = 0; row < PIECES; row += 1) for (let n = 0; n < ACROSS; n += 1) {
          const u = row / (PIECES - 1);
          const v = n / (ACROSS - 1) - 0.5;
          const wave = Math.sin(t * 12 - u * 11 + half) * 0.24 * u;
          const fold = Math.sin(v * 9 + u * 7 - t * 9 + half * 2) * (0.025 + u * 0.05);
          let x = root[0] + half * (u * 0.55 + wave * 0.45);
          let y = root[1] + wave * 0.7 - (1 - wind) * u * 1.15 + u * wind * 0.28 - Math.sin(u * Math.PI) * 0.12;
          let z = root[2] - u * mix(0.35, 2.1, wind);
          const join = tie * smooth(0.25, 1, u);
          [x, y, z] = [mix(x, MEET.x + Math.sin(u * 12 + half * 1.6) * 0.1 * (1 - u), join), mix(y, MEET.y + Math.cos(u * 12 + half * 1.6) * 0.1 * (1 - u), join), mix(z, MEET.z, join)];
          const wide = (0.1 + Math.sin(Math.min(1, u * 1.6) * Math.PI / 2) * 0.24) * (1 - 0.55 * tie * u);
          const spot = row * ACROSS + n;
          spots.setXYZ(spot, x + fold * 0.8 + face * 0.014, y + v * wide + fold * 0.3, z + fold + Math.abs(v) * 0.03);
          // the troughs of the folds lie in shade, one face more than the other, and two cream stripes near the end
          const shade = (face > 0 ? 1 : 0.55) * (0.72 + 0.4 * Math.sin(v * 9 + u * 7 - t * 9 + half * 2 + 1.3));
          const isStripe = (u > 0.74 && u < 0.8) || (u > 0.86 && u < 0.9);
          tints.setXYZ(spot, (isStripe ? 0.85 : own.r) * shade, (isStripe ? 0.8 : own.g) * shade, (isStripe ? 0.65 : own.b) * shade);
          if (row === PIECES - 1 && face > 0) {
            end.set(x + fold * 0.8, y + v * wide + fold * 0.3 - 0.06, z + fold - 0.04);
            fringe[n].position.copy(end);
            fringe[n].rotation.set(1.2 - (1 - wind) * 1.1 + Math.sin(t * 17 + n) * 0.25, 0, Math.sin(t * 13 + n * 2) * 0.3);
            fringe[n].visible = tie < 0.5;
          }
        }
        spots.needsUpdate = tints.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      }
    }
    bow.visible = tie > 0.6;
    bow.position.copy(MEET);
    bow.rotation.set(t * 0.3, 0.4, 0);
    bow.scale.setScalar(smooth(0.6, 1, tie));
  };
  car.hubs = wheels.map((wheel) => wheel.hub);
  // a copy of a part for the parade behind the car
  car.copy = (name) => {
    if (name.startsWith("wheel")) return wheelShape();
    const own = parts[name].clone(true);
    own.position.set(0, 0, 0);
    own.rotation.set(0, 0, 0);
    own.visible = true;
    return own;
  };
  car.radiusOf = (name) => (name.startsWith("wheel") ? WHEEL : parts[name].userData.radius);
  car.homeOf = (name) => (name.startsWith("wheel") ? new THREE.Vector3(name.endsWith("R") ? TRACK : -TRACK, WHEEL, name[5] === "F" ? AXLES[0] : AXLES[1]) : parts[name].userData.home);
  return car;
}
