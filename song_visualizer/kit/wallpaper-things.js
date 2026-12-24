// The things of the house, each made by itself: the carved bed with its heavy cover, chairs, the lamp, the chandelier with its glass drops, the
// clock, the mirror, a painting in a gilt frame, curtains, the floor's boards, and the guests: moth, wound toy bird, spider and candle.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {paperMaterial, TAU} from "./wallpaper-paper.js";
import {buildFlames} from "./wallpaper-light.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

export function mesh(geometry, material, x = 0, y = 0, z = 0, {cast = true, receive = true} = {}) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = cast;
  part.receiveShadow = receive;
  return part;
}

export function buildMatter(maps) {
  return {
    wood: paperMaterial(maps.wood, {envMapIntensity: 0.75}),
    board: paperMaterial(maps.board, {envMapIntensity: 0.55}),
    gilt: new THREE.MeshStandardMaterial({color: 0xb88a3c, metalness: 1, roughness: 0.4, envMapIntensity: 0.85}),
    brass: new THREE.MeshStandardMaterial({color: 0x9a763a, metalness: 1, roughness: 0.42, envMapIntensity: 0.85}),
    brocade: paperMaterial(maps.brocade, {side: THREE.DoubleSide}),
    velvet: new THREE.MeshPhysicalMaterial({color: 0x6e1026, roughness: 0.82, metalness: 0, sheen: 1, sheenColor: new THREE.Color(0xff5a72), sheenRoughness: 0.42, side: THREE.DoubleSide}),
    linen: new THREE.MeshPhysicalMaterial({color: 0xcfc3ac, roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color(0xfff2d8), sheenRoughness: 0.5}),
    glass: new THREE.MeshPhysicalMaterial({color: 0xbcd4ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.26, envMapIntensity: 2.4, clearcoat: 1, depthWrite: false}),
    wax: new THREE.MeshStandardMaterial({color: 0xe4d4ae, roughness: 0.55, emissive: 0x3a2408}),
    iron: new THREE.MeshStandardMaterial({color: 0x16110f, metalness: 0.8, roughness: 0.45}),
  };
}

const turned = (profile, segments = 24) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
const tube = (points, radius, segments = 40, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, radius, sides);

// A pillow: a squashed ball with corners, wrinkled towards its seam
function pillow(wide, high, deep, seed) {
  const geometry = new THREE.SphereGeometry(1, 56, 36);
  const position = geometry.attributes.position;
  const at = new THREE.Vector3();
  for (let k = 0; k < position.count; k += 1) {
    at.fromBufferAttribute(position, k);
    const square = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.55);
    const x = square(at.x), z = square(at.z);
    const rim = Math.max(Math.abs(x), Math.abs(z));
    const crease = Math.sin(x * 9 + seed + Math.sin(z * 4) * 2) * Math.sin(z * 7 - seed) * 0.05 * rim + Math.sin((x + z) * 15 + seed) * 0.018;
    const dent = 0.25 * Math.exp(-(at.x * at.x + at.z * at.z) * 5) * (at.y > 0 ? 1 : 0);
    position.setXYZ(k, x * wide / 2 * (1 + crease * 0.3), at.y * high / 2 * (1 - 0.55 * Math.pow(rim, 4) + crease * 2 - dent), z * deep / 2 * (1 + crease * 0.3));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// The cover that hangs over three sides of the mattress in folds
function drape(wide, long, top, fall) {
  const across = 110, along = 110;
  const geometry = new THREE.PlaneGeometry(1, 1, across, along);
  const position = geometry.attributes.position, uv = geometry.attributes.uv;
  const halfWide = wide / 2;
  for (let k = 0; k < position.count; k += 1) {
    const u = (uv.getX(k) - 0.5) * (wide + fall * 2);
    const v = (1 - uv.getY(k)) * (long + fall);
    const overSide = Math.max(0, Math.abs(u) - halfWide), overFoot = Math.max(0, v - long);
    const over = Math.hypot(overSide, overFoot);
    let x = Math.sign(u) * Math.min(Math.abs(u), halfWide), z = Math.min(v, long);
    const round = 0.14;
    const bent = over < round * 1.57 ? Math.sin(over / round) * round : round;
    const drop = over < round * 1.57 ? (1 - Math.cos(over / round)) * round : round + (over - round * 1.57);
    const hang = smooth(0.06, 0.55, over);
    const fold = Math.sin((overSide > overFoot ? v : u) * 11 + Math.sin((u + v) * 3.1) * 1.6) * 0.085 * hang;
    if (over > 0) {
      x += Math.sign(u) * (overSide / over) * (bent + fold + 0.05 * hang);
      z += (overFoot / over) * (bent + fold + 0.05 * hang);
    }
    const rumple = (Math.sin(u * 4.2 + v * 2.2) * Math.sin(v * 5.1 - u * 1.3) * 0.035 + Math.sin(u * 13 + Math.sin(v * 6) * 2) * 0.008) * (1 - hang);
    const hill = 0.075 * Math.cos(clamp(u / halfWide, -1, 1) * 1.45) * (1 - hang);
    position.setXYZ(k, x, top - drop + rumple + hill, z);
    uv.setXY(k, u / 1.25, v / 1.25);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// The bed, its head at z = 0, its foot towards +z, about 2.5 wide and 3.1 long
export function buildBed(matter) {
  const group = new THREE.Group();
  const {wood, gilt, brocade, linen, velvet} = matter;
  const head = new THREE.Shape();
  head.moveTo(-1.45, 0.25);
  head.lineTo(-1.45, 1.75);
  head.bezierCurveTo(-1.45, 2.12, -1.05, 1.86, -0.85, 2.02);
  head.bezierCurveTo(-0.6, 2.22, -0.45, 2.55, 0, 2.55);
  head.bezierCurveTo(0.45, 2.55, 0.6, 2.22, 0.85, 2.02);
  head.bezierCurveTo(1.05, 1.86, 1.45, 2.12, 1.45, 1.75);
  head.lineTo(1.45, 0.25);
  head.lineTo(-1.45, 0.25);
  const headGeometry = new THREE.ExtrudeGeometry(head, {depth: 0.1, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 4, curveSegments: 40});
  const headUv = headGeometry.attributes.uv;
  for (let k = 0; k < headUv.count; k += 1) headUv.setXY(k, headUv.getY(k) * 0.8, headUv.getX(k) * 0.4);
  group.add(mesh(headGeometry, wood, 0, 0, -0.08));
  const line = head.getPoints(30).slice(0, -1).map((p) => [p.x * 0.985, p.y - 0.02, 0.07]);
  group.add(mesh(tube(line, 0.04, 200), wood));
  group.add(mesh(tube(line.map(([x, y]) => [x * 0.9, y > 0.4 ? y - 0.13 : y + 0.3, 0.075]), 0.013, 200), gilt));
  // carved scrolls in the middle of the head
  for (const side of [-1, 1]) {
    const scroll = Array.from({length: 40}, (_, k) => {
      const turn = k / 39 * 8.4, radius = 0.3 * (1 - k / 47);
      return [side * (0.33 - Math.cos(turn) * radius), 1.9 + Math.sin(turn) * radius, 0.08];
    });
    group.add(mesh(tube(scroll, 0.022, 120), gilt));
    // the posts with their turned knobs
    group.add(mesh(turned([[0, 0], [0.085, 0], [0.11, 0.09], [0.07, 0.17], [0.1, 0.3], [0.1, 0.9], [0.07, 0.96], [0.1, 1.05], [0.075, 1.75], [0.11, 1.82], [0.06, 1.88], [0.11, 1.98], [0.085, 2.08], [0.03, 2.12], [0.055, 2.18], [0, 2.22]]), wood, side * 1.52, 0, 0.02));
    group.add(mesh(turned([[0, 0], [0.07, 0], [0.1, 0.1], [0.06, 0.18], [0.095, 0.34], [0.095, 0.82], [0.055, 0.9], [0.1, 0.98], [0.07, 1.08], [0.02, 1.1], [0.045, 1.16], [0, 1.19]]), wood, side * 1.36, 0, 3.16));
    group.add(mesh(new THREE.TorusGeometry(0.102, 0.012, 8, 24).rotateX(Math.PI / 2), gilt, side * 1.52, 1.05, 0.02));
    group.add(mesh(new RoundedBoxGeometry(0.09, 0.34, 3.1, 3, 0.025), wood, side * 1.36, 0.5, 1.6));
  }
  group.add(mesh(new RoundedBoxGeometry(2.72, 0.46, 0.09, 3, 0.03), wood, 0, 0.55, 3.18));
  group.add(mesh(tube([[-1.2, 0.8, 3.19], [-0.5, 0.92, 3.19], [0, 0.99, 3.19], [0.5, 0.92, 3.19], [1.2, 0.8, 3.19]], 0.035, 60), wood));
  group.add(mesh(new RoundedBoxGeometry(2.56, 0.36, 3.02, 4, 0.14), linen, 0, 0.78, 1.6));
  group.add(mesh(drape(2.56, 2.14, 0.99, 0.6), brocade, 0, 0, 0.98));
  // the turned-down sheet and a gilt fringe along the cover's edge
  group.add(mesh(drape(2.6, 0.34, 1.035, 0.2).translate(0, 0, 0), linen, 0, 0, 0.82, {cast: false}));
  const tassel = turned([[0, 0.02], [0.016, 0], [0.012, -0.022], [0.026, -0.1], [0, -0.11]], 8);
  for (let k = 0; k <= 34; k += 1) {
    group.add(mesh(tassel, gilt, -1.3 + k * 0.0765, 0.47 + Math.sin(k * 1.9) * 0.012, 3.29, {cast: false}));
  }
  for (const [x, z, lean, seed] of [[-0.66, 0.42, 0.45, 1], [0.66, 0.42, 0.45, 4]]) {
    const one = mesh(pillow(1.1, 0.34, 0.68, seed), linen, x, 1.24, z);
    one.rotation.set(lean, (seed - 2) * 0.04, 0);
    group.add(one);
  }
  const bolster = mesh(pillow(0.82, 0.24, 0.44, 7), velvet, 0.08, 1.24, 0.86);
  bolster.rotation.set(0.35, 0.18, 0);
  group.add(bolster);
  return group;
}

export function buildChair(matter) {
  const group = new THREE.Group();
  const {wood, gilt, brocade} = matter;
  for (const [x, z] of [[-0.34, -0.3], [0.34, -0.3], [-0.36, 0.34], [0.36, 0.34]]) {
    group.add(mesh(turned([[0, 0], [0.028, 0], [0.04, 0.05], [0.026, 0.12], [0.052, 0.4], [0.038, 0.46], [0.052, 0.52], [0, 0.53]], 14), wood, x, 0, z));
  }
  group.add(mesh(new RoundedBoxGeometry(0.86, 0.12, 0.8, 3, 0.04), wood, 0, 0.54, 0.02));
  group.add(mesh(pillow(0.82, 0.2, 0.74, 2), brocade, 0, 0.66, 0.04));
  const back = tube([[-0.34, 0.55, -0.32], [-0.38, 1.05, -0.38], [-0.34, 1.5, -0.42], [0, 1.66, -0.44], [0.34, 1.5, -0.42], [0.38, 1.05, -0.38], [0.34, 0.55, -0.32]], 0.043, 90, 10);
  group.add(mesh(back, wood));
  const inner = mesh(pillow(0.56, 0.11, 0.72, 5), brocade, 0, 1.12, -0.39);
  inner.rotation.x = Math.PI / 2 - 0.08;
  group.add(inner);
  group.add(mesh(new THREE.SphereGeometry(0.05, 14, 10), gilt, 0, 1.71, -0.44));
  for (const side of [-1, 1]) {
    group.add(mesh(tube([[side * 0.37, 1.0, -0.36], [side * 0.47, 0.98, -0.02], [side * 0.45, 0.9, 0.3], [side * 0.39, 0.56, 0.3]], 0.034, 36), wood));
  }
  return group;
}

// A night table with a lamp under a glass chimney; returns the group with `flame`
export function buildLampTable(matter) {
  const group = new THREE.Group();
  const {wood, gilt, brass, glass} = matter;
  group.add(mesh(turned([[0, 0], [0.34, 0], [0.3, 0.05], [0.09, 0.14], [0.06, 0.45], [0.11, 0.6], [0.05, 0.92], [0.09, 0.98], [0, 0.99]], 28), wood));
  group.add(mesh(turned([[0, 0.98], [0.52, 0.98], [0.56, 1.02], [0.54, 1.06], [0, 1.07]], 48), wood));
  group.add(mesh(new THREE.TorusGeometry(0.55, 0.012, 8, 64).rotateX(Math.PI / 2), gilt, 0, 1.025, 0));
  group.add(mesh(turned([[0, 1.07], [0.17, 1.07], [0.16, 1.1], [0.06, 1.14], [0.04, 1.2], [0.13, 1.3], [0.14, 1.37], [0.07, 1.45], [0.085, 1.48], [0, 1.49]], 32), brass));
  group.add(mesh(turned([[0.075, 1.48], [0.15, 1.6], [0.13, 1.72], [0.07, 1.86], [0.075, 2.0]], 32), glass, 0, 0, 0, {cast: false, receive: false}));
  const flame = buildFlames([[0, 1.49, 0]], 0.3);
  group.add(flame);
  group.flame = flame;
  return group;
}

// The chandelier: eight arms with candles, a crown of 64 glass drops that hang lower the louder their band is
export function buildChandelier(matter) {
  const group = new THREE.Group();
  const {gilt, wax} = matter;
  group.add(mesh(turned([[0, -0.35], [0.05, -0.32], [0.16, -0.18], [0.07, -0.05], [0.11, 0.08], [0.2, 0.18], [0.06, 0.3], [0.04, 0.6], [0.09, 0.7], [0.03, 0.8], [0.02, 1.3], [0.12, 1.36], [0, 1.38]], 24), gilt, 0, 0, 0, {cast: false}));
  const flameSpots = [];
  for (let k = 0; k < 8; k += 1) {
    const turn = k / 8 * TAU;
    const out = (r, y) => [Math.sin(turn) * r, y, Math.cos(turn) * r];
    group.add(mesh(tube([out(0.1, 0.12), out(0.36, -0.14), out(0.66, -0.2), out(0.86, 0.0), out(0.86, 0.16)], 0.024, 40), gilt, 0, 0, 0, {cast: false}));
    group.add(mesh(tube([out(0.12, 0.3), out(0.3, 0.42), out(0.42, 0.24), out(0.34, 0.14), out(0.28, 0.22)], 0.011, 30), gilt, 0, 0, 0, {cast: false}));
    group.add(mesh(turned([[0, 0], [0.1, 0.04], [0.09, 0.06], [0.04, 0.05], [0.045, 0.1], [0, 0.1]], 18), gilt, Math.sin(turn) * 0.86, 0.16, Math.cos(turn) * 0.86, {cast: false}));
    group.add(mesh(new THREE.CylinderGeometry(0.027, 0.03, 0.22, 12), wax, Math.sin(turn) * 0.86, 0.37, Math.cos(turn) * 0.86, {cast: false}));
    flameSpots.push(out(0.86, 0.49));
  }
  group.add(mesh(new THREE.TorusGeometry(0.9, 0.022, 8, 96).rotateX(Math.PI / 2), gilt, 0, -0.06, 0, {cast: false}));
  const flames = buildFlames(flameSpots, 0.15);
  group.add(flames);
  const dropShape = turned([[0, 0.085], [0.018, 0.055], [0.052, -0.02], [0.038, -0.065], [0, -0.085]], 7);
  const dropMaterial = new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 0.95, roughness: 0.08, envMapIntensity: 1.6, flatShading: true});
  const drops = new THREE.InstancedMesh(dropShape, dropMaterial, 64);
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 6, 5), dropMaterial, 64 * 6);
  const glows = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}), 64);
  for (const part of [drops, beads, glows]) { part.frustumCulled = false; group.add(part); }
  const object = new THREE.Object3D(), colour = new THREE.Color();
  group.set = (t, bands, lean = 0, flameLean = 0, burns = 1) => {
    flames.visible = burns > 0.5;
    for (let k = 0; k < 64; k += 1) {
      const turn = k / 64 * TAU;
      const band = clamp(bands[k]);
      const x = Math.sin(turn) * 0.9 + lean, z = Math.cos(turn) * 0.9;
      const long = 0.1 + band * band * 0.78;
      for (let n = 0; n < 6; n += 1) {
        object.position.set(x - lean * (1 - n / 6), -0.08 - long * n / 6, z);
        object.scale.setScalar(1);
        object.updateMatrix();
        beads.setMatrixAt(k * 6 + n, object.matrix);
      }
      object.position.set(x, -0.14 - long, z);
      object.scale.setScalar(1 + band * 0.35);
      object.rotation.y = turn + t * 0.6;
      object.updateMatrix();
      drops.setMatrixAt(k, object.matrix);
      glows.setMatrixAt(k, object.matrix);
      object.rotation.y = 0;
      colour.setHSL(0.08 + 0.5 * k / 63, 0.85, 0.55).multiplyScalar(band * band * 0.4);
      glows.setColorAt(k, colour);
      colour.setHSL(0.08 + 0.5 * k / 63, 0.3 + band * 0.4, 0.75);
      drops.setColorAt(k, colour);
    }
    for (const part of [drops, beads, glows]) part.instanceMatrix.needsUpdate = true;
    drops.instanceColor.needsUpdate = true;
    glows.instanceColor.needsUpdate = true;
    flames.set(t, flameLean, flameLean * 0.6);
  };
  return group;
}

// A clock of the wall with a swinging pendulum; `set(time)` shows where hands and pendulum stand at its own time
export function buildClock(matter) {
  const group = new THREE.Group();
  const {wood, gilt, brass, glass, iron} = matter;
  const face = document.createElement("canvas");
  face.width = face.height = 512;
  const pen = face.getContext("2d");
  pen.fillStyle = "#e6d6ae";
  pen.fillRect(0, 0, 512, 512);
  pen.strokeStyle = "#3a2410";
  for (const [radius, wide] of [[232, 4], [170, 3]]) { pen.lineWidth = wide; pen.beginPath(); pen.arc(256, 256, radius, 0, TAU); pen.stroke(); }
  pen.fillStyle = "#2a180a";
  pen.font = "600 44px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((mark, k) => pen.fillText(mark, 256 + Math.sin(k / 12 * TAU) * 200, 256 - Math.cos(k / 12 * TAU) * 200));
  for (let k = 0; k < 60; k += 1) pen.fillRect(255 + Math.sin(k / 60 * TAU) * 160, 255 - Math.cos(k / 60 * TAU) * 160, 3, 3);
  const map = new THREE.CanvasTexture(face);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  group.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 56).rotateX(Math.PI / 2), wood, 0, 0, 0.1));
  group.add(mesh(new THREE.CircleGeometry(0.4, 56), new THREE.MeshStandardMaterial({map, roughness: 0.5, emissive: 0x141008}), 0, 0, 0.205, {cast: false}));
  group.add(mesh(new THREE.TorusGeometry(0.43, 0.04, 12, 72), gilt, 0, 0, 0.21));
  group.add(mesh(new THREE.TorusGeometry(0.51, 0.028, 10, 72), wood, 0, 0, 0.19));
  group.add(mesh(new RoundedBoxGeometry(0.56, 1.1, 0.14, 3, 0.05), wood, 0, -0.9, 0.07));
  group.add(mesh(new THREE.PlaneGeometry(0.4, 0.86), iron, 0, -0.92, 0.145, {cast: false}));
  group.add(mesh(turned([[0, 0], [0.2, 0.03], [0.1, 0.09], [0.13, 0.14], [0.04, 0.2], [0.06, 0.26], [0, 0.3]], 24), gilt, 0, 0.5, 0.1));
  group.add(mesh(turned([[0, -0.28], [0.05, -0.22], [0.02, -0.14], [0.13, -0.06], [0.24, 0]], 24), wood, 0, -1.47, 0.07));
  const pendulum = new THREE.Group();
  pendulum.position.set(0, -0.42, 0.175);
  pendulum.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.66, 8), brass, 0, -0.33, 0), mesh(new THREE.SphereGeometry(0.1, 28, 18).scale(1, 1, 0.28), gilt, 0, -0.7, 0));
  group.add(pendulum);
  group.add(mesh(new THREE.PlaneGeometry(0.44, 0.9), glass, 0, -0.92, 0.215, {cast: false, receive: false}));
  const hand = (long, thick) => {
    const one = new THREE.Group();
    one.add(mesh(new THREE.ConeGeometry(thick, long, 4).translate(0, long / 2 - 0.05, 0).scale(1, 1, 0.2), iron), mesh(new THREE.TorusGeometry(thick * 1.6, thick * 0.4, 8, 16), iron, 0, long * 0.62, 0));
    one.position.z = 0.222;
    group.add(one);
    return one;
  };
  const hour = hand(0.22, 0.022), minute = hand(0.34, 0.016);
  minute.position.z = 0.23;
  group.set = (time) => {
    pendulum.rotation.z = Math.sin(time * Math.PI * 136 / 120) * 0.2;
    minute.rotation.z = -1.2 - time / 60;
    hour.rotation.z = 2.1 - time / 720;
  };
  return group;
}

// A tall oval mirror in a gilt frame. The glass shows the room itself
export function buildMirror(matter, size) {
  const group = new THREE.Group();
  const {gilt, wood} = matter;
  const oval = (rx, ry, z) => Array.from({length: 49}, (_, k) => [Math.sin(k / 48 * TAU) * rx, Math.cos(k / 48 * TAU) * ry, z]);
  const glass = new Reflector(new THREE.CircleGeometry(1, 72).scale(0.72, 1.08, 1), {textureWidth: Math.round(size.x * 0.6), textureHeight: Math.round(size.y * 0.6), color: 0x8a94ac, multisample: 2});
  glass.position.z = 0.07;
  group.add(glass);
  group.add(mesh(tube(oval(0.78, 1.14, 0.09), 0.075, 160, 12), gilt), mesh(tube(oval(0.88, 1.24, 0.06), 0.035, 160), wood), mesh(tube(oval(0.73, 1.09, 0.1), 0.016, 160), gilt));
  for (let k = 0; k < 44; k += 1) {
    const turn = k / 44 * TAU;
    group.add(mesh(new THREE.SphereGeometry(0.028, 10, 8), gilt, Math.sin(turn) * 0.86, Math.cos(turn) * 1.22, 0.13, {cast: false}));
  }
  for (const [y, sign] of [[1.3, 1], [-1.3, -1]]) {
    for (const side of [-1, 1]) {
      const scroll = Array.from({length: 30}, (_, k) => {
        const turn = k / 29 * 7, radius = 0.17 * (1 - k / 36);
        return [side * (0.2 - Math.cos(turn) * radius), y + sign * Math.sin(turn) * radius, 0.1];
      });
      group.add(mesh(tube(scroll, 0.026, 70), gilt));
    }
  }
  return group;
}

// A dark landscape under a moon, painted, in a carved gilt frame
export function buildPainting(matter, wide = 1.5, high = 1.15) {
  const group = new THREE.Group();
  const paint = (moon) => {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const pen = canvas.getContext("2d");
  const random = buildRandom(12);
  const sky = pen.createLinearGradient(0, 0, 0, 480);
  for (const [at, colour] of [[0, "#0b1530"], [0.55, "#46628a"], [0.62, "#b59a78"], [0.64, "#1a2420"], [1, "#05080a"]]) sky.addColorStop(at, colour);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 640, 480);
  const halo = pen.createRadialGradient(440, 130, 5, 440, 130, 130);
  halo.addColorStop(0, "rgba(240,235,200,0.9)");
  halo.addColorStop(0.18, "rgba(240,235,200,0.35)");
  halo.addColorStop(1, "rgba(240,235,200,0)");
  pen.fillStyle = halo;
  if (moon) pen.fillRect(300, 0, 300, 300);
  for (let k = 0; k < 900; k += 1) {
    pen.fillStyle = random() < 0.5 ? "rgba(8,14,12,0.6)" : "rgba(20,36,30,0.5)";
    const x = random() < 0.6 ? random() * 220 : 560 + random() * 80, y = 190 + random() * 220;
    pen.beginPath();
    pen.ellipse(x, y, 6 + random() * 22, 4 + random() * 12, random(), 0, TAU);
    pen.fill();
  }
  for (let k = 0; k < 260; k += 1) {
    pen.fillStyle = "rgba(200,190,150,0.3)";
    pen.fillRect(300 + random() * 260, 300 + random() * 90, 3 + random() * 16, 1.5);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
  };
  const withMoon = paint(true), without = paint(false);
  const picture = new THREE.MeshStandardMaterial({map: withMoon, roughness: 0.38, emissive: 0x808080, emissiveMap: withMoon, emissiveIntensity: 0.12});
  group.add(mesh(new THREE.PlaneGeometry(wide, high), picture, 0, 0, 0.05));
  // the painted moon can go out of it
  group.moon = (there) => { picture.map = picture.emissiveMap = there ? withMoon : without; };
  const rim = (w, h, thick, material, z) => {
    for (const [x, y, sx, sy] of [[0, h / 2, w, 0], [0, -h / 2, w, 0], [-w / 2, 0, 0, h], [w / 2, 0, 0, h]]) {
      group.add(mesh(new THREE.CapsuleGeometry(thick, sx || sy, 4, 12).rotateZ(sx ? Math.PI / 2 : 0), material, x, y, z));
    }
  };
  rim(wide + 0.1, high + 0.1, 0.055, matter.gilt, 0.08);
  rim(wide + 0.27, high + 0.27, 0.04, matter.wood, 0.07);
  rim(wide + 0.02, high + 0.02, 0.014, matter.gilt, 0.09);
  for (let k = 0; k < 40; k += 1) {
    const share = k / 40 * 4, side = Math.floor(share), f = share - side;
    const w = wide / 2 + 0.135, h = high / 2 + 0.135;
    const [x, y] = [[-w + f * 2 * w, h], [w, h - f * 2 * h], [w - f * 2 * w, -h], [-w, -h + f * 2 * h]][side];
    group.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), matter.gilt, x, y, 0.11, {cast: false}));
  }
  return group;
}

// A heavy velvet curtain: folds that run from the rod to the floor. `set(t, pull)` draws it towards +z (or lets it go)
export function buildCurtain(matter, wide, high) {
  const group = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(wide, high, 72, 48).translate(0, -high / 2, 0);
  const rest = geometry.attributes.position.array.slice();
  const cloth = mesh(geometry, matter.velvet);
  cloth.frustumCulled = false;
  group.add(cloth);
  group.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, wide + 0.3, 12).rotateZ(Math.PI / 2), matter.gilt, 0, 0.04, 0));
  group.add(mesh(new THREE.SphereGeometry(0.07, 14, 10), matter.gilt, wide / 2 + 0.17, 0.04, 0), mesh(new THREE.SphereGeometry(0.07, 14, 10), matter.gilt, -wide / 2 - 0.17, 0.04, 0));
  group.set = (t, pull, {gather = 0, side = 1} = {}) => {
    const position = geometry.attributes.position;
    for (let k = 0; k < position.count; k += 1) {
      const x = rest[k * 3], y = rest[k * 3 + 1];
      const down = -y / high;
      const tied = gather * Math.exp(-(((down - 0.62) / 0.3) ** 2));
      const nx = mix(x, side * wide / 2 + (x - side * wide / 2) * 0.35, tied);
      const fold = Math.sin(x / wide * 34 + Math.sin(down * 2.6 + x * 2) * 0.7) * (0.07 + 0.05 * down) + Math.sin(x / wide * 91 + down * 5) * 0.012;
      const billow = pull * down * down * (0.9 + 0.2 * Math.sin(x * 3 + t * 2.2)) + Math.sin(t * 1.7 + x * 4 + down * 5) * 0.015 * down;
      position.setXYZ(k, nx, y + Math.abs(pull) * down * down * 0.12, fold + billow);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  group.set(0, 0);
  return group;
}

// The floor's boards, each by itself, so one after another can lift. Under them a low warm light shows through the gaps
export function buildFloor(matter, wide, deep, seed = 4) {
  const group = new THREE.Group();
  const random = buildRandom(seed);
  const boardList = [];
  const across = Math.round(wide / 0.36);
  for (let i = 0; i < across; i += 1) {
    let z = -random() * 1.5;
    while (z < deep) {
      const long = 1.6 + random() * 2.2;
      const from = Math.max(0, z), to = Math.min(deep, z + long);
      z += long;
      if (to - from < 0.2) continue;
      const geometry = new RoundedBoxGeometry(wide / across - 0.014, 0.07, to - from - 0.012, 1, 0.012);
      const uv = geometry.attributes.uv, shift = random(), slide = random();
      for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getX(k) * 0.3 + shift, uv.getY(k) * (to - from) / 2.6 + slide);
      const board = mesh(geometry, matter.board, -wide / 2 + (i + 0.5) * wide / across, -0.035, (from + to) / 2);
      board.base = {x: board.position.x, z: board.position.z, tilt: (random() - 0.5) * 2};
      boardList.push(board);
      group.add(board);
    }
  }
  const under = mesh(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x050201}), 0, -0.32, deep / 2, {cast: false, receive: false});
  group.add(under);
  // `lift` how high the wave raises a board; the wave runs from the far wall towards the eye
  group.set = (phase, lift) => {
    for (const board of boardList) {
      const {x, z, tilt} = board.base;
      const wave = Math.pow(Math.max(0, Math.sin(phase - z * 1.05 - Math.abs(x) * 0.25)), 3);
      board.position.y = -0.035 + wave * lift;
      board.rotation.set(-Math.cos(phase - z * 1.05) * wave * lift * 0.5, 0, tilt * wave * lift * 0.55);
    }
    under.material.color.setRGB(0.012 + lift * 2.2, 0.005 + lift * 0.8, 0.002 + lift * 0.2);
  };
  return group;
}

// ---- guests ----
export function buildMoth() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext("2d");
  const random = buildRandom(9);
  const wing = () => {
    pen.beginPath();
    pen.moveTo(8, 120);
    pen.bezierCurveTo(60, 10, 190, 0, 244, 34);
    pen.bezierCurveTo(232, 96, 190, 118, 130, 130);
    pen.bezierCurveTo(212, 150, 190, 236, 120, 240);
    pen.bezierCurveTo(70, 236, 30, 180, 8, 136);
    pen.closePath();
  };
  wing();
  const fill = pen.createRadialGradient(20, 128, 10, 80, 128, 200);
  fill.addColorStop(0, "#5a4630");
  fill.addColorStop(0.5, "#a89270");
  fill.addColorStop(1, "#d9c8a0");
  pen.fillStyle = fill;
  pen.fill();
  pen.save();
  pen.clip();
  for (let k = 0; k < 2600; k += 1) {
    pen.fillStyle = random() < 0.5 ? "rgba(40,26,12,0.35)" : "rgba(255,240,205,0.3)";
    pen.fillRect(random() * 256, random() * 256, 2.5, 2.5);
  }
  pen.strokeStyle = "rgba(60,40,20,0.7)";
  pen.lineWidth = 2;
  for (const [x, y] of [[236, 36], [226, 80], [180, 110], [186, 180], [130, 232], [70, 210], [180, 20]]) { pen.beginPath(); pen.moveTo(10, 128); pen.quadraticCurveTo((x + 10) / 2, (y + 128) / 2 - 16, x, y); pen.stroke(); }
  for (const [x, y, r] of [[170, 62, 18], [128, 190, 14]]) {
    for (const [share, colour] of [[1, "#2a1a10"], [0.65, "#e8c070"], [0.35, "#120a06"]]) { pen.fillStyle = colour; pen.beginPath(); pen.arc(x, y, r * share, 0, TAU); pen.fill(); }
  }
  pen.restore();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16});
  const group = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({color: 0x8a745a, roughness: 1});
  group.add(mesh(new THREE.CapsuleGeometry(0.022, 0.1, 6, 12).rotateX(Math.PI / 2), fur), mesh(new THREE.SphereGeometry(0.026, 12, 10), fur, 0, 0.004, 0.075));
  const wings = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.add(mesh(new THREE.PlaneGeometry(0.2, 0.2).rotateX(-Math.PI / 2).translate(0.097, 0, 0), material));
    hinge.scale.x = side;
    group.add(hinge);
    group.add(mesh(tube([[side * 0.01, 0.01, 0.09], [side * 0.04, 0.035, 0.14], [side * 0.08, 0.04, 0.17]], 0.003, 12, 4), fur));
    return {hinge, side};
  });
  group.set = (t) => { for (const {hinge, side} of wings) hinge.rotation.z = side * (0.35 + Math.sin(t * 34) * 0.85); };
  return group;
}

// A wound toy bird of brass and enamel that hops and nods, its key turning
export function buildToy(matter) {
  const group = new THREE.Group();
  const enamel = new THREE.MeshPhysicalMaterial({color: 0x17607a, roughness: 0.25, metalness: 0.5, clearcoat: 1});
  const {gilt, brass, iron} = matter;
  group.add(mesh(new THREE.SphereGeometry(0.1, 28, 20).scale(0.8, 0.82, 1.15), enamel, 0, 0.17, 0));
  const head = new THREE.Group();
  head.position.set(0, 0.25, 0.09);
  head.add(mesh(new THREE.SphereGeometry(0.062, 24, 18), enamel, 0, 0.02, 0), mesh(new THREE.ConeGeometry(0.022, 0.07, 12).rotateX(Math.PI / 2), gilt, 0, 0.012, 0.085));
  for (const side of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.014, 10, 8), iron, side * 0.042, 0.035, 0.04));
  group.add(head);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k += 1) {
      const feather = mesh(new THREE.SphereGeometry(0.05, 14, 8).scale(0.16, 0.34 - k * 0.04, 1.3 - k * 0.1), k % 2 ? gilt : enamel, side * (0.082 + k * 0.003), 0.2 - k * 0.022, -0.035 - k * 0.022);
      feather.rotation.x = 0.25 + k * 0.08;
      group.add(feather);
    }
    group.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 8), brass, side * 0.035, 0.05, 0.01), mesh(new THREE.BoxGeometry(0.02, 0.008, 0.07), brass, side * 0.035, 0.006, 0.025));
  }
  for (let k = -2; k <= 2; k += 1) {
    const feather = mesh(new THREE.SphereGeometry(0.05, 12, 8).scale(0.3, 0.08, 1.7), k % 2 ? gilt : enamel, k * 0.022, 0.2, -0.16);
    feather.rotation.set(0.45, -k * 0.2, 0);
    group.add(feather);
  }
  const key = new THREE.Group();
  key.position.set(0, 0.25, -0.03);
  key.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.08, 8), brass, 0, 0.03, 0));
  for (const side of [-1, 1]) key.add(mesh(new THREE.TorusGeometry(0.028, 0.008, 8, 18), brass, side * 0.03, 0.085, 0));
  group.add(key);
  group.set = (t) => {
    const hop = Math.max(0, Math.sin(t * 7.1));
    key.rotation.y = -t * 3;
    head.rotation.set(Math.sin(t * 7.1) * 0.3, Math.sin(t * 2.3) * 0.5, 0);
    group.position.y = group.base + hop * 0.02;
  };
  group.base = 0;
  return group;
}

export function buildSpider() {
  const group = new THREE.Group();
  const skin = new THREE.MeshPhysicalMaterial({color: 0x2a1c18, roughness: 0.35, clearcoat: 1, emissive: 0x100804});
  const body = new THREE.Group();
  body.add(mesh(new THREE.SphereGeometry(0.05, 20, 14).scale(0.9, 0.9, 1.2), skin, 0, 0, -0.045), mesh(new THREE.SphereGeometry(0.028, 14, 10), skin, 0, 0, 0.035));
  const legList = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k += 1) {
      const reach = (k - 1.5) * 0.07;
      const leg = mesh(tube([[side * 0.02, 0, 0.02], [side * 0.09, 0.055, reach * 0.7 + 0.02], [side * 0.14, 0.01, reach * 1.2 + 0.02], [side * 0.165, -0.06, reach * 1.5 + 0.02]], 0.0055, 20, 5), skin);
      body.add(leg);
      legList.push({leg, phase: k * 1.7 + side});
    }
  }
  body.rotation.x = Math.PI / 2;
  group.add(body);
  const thread = mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 1, 4).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({color: 0x8c9cc0, transparent: true, opacity: 0.6}), 0, 0, 0, {cast: false});
  group.add(thread);
  group.set = (t, drop) => {
    body.position.y = -drop;
    body.rotation.y = Math.sin(t * 0.9) * 0.6;
    thread.position.y = -drop;
    thread.scale.y = drop + 0.6;
    for (const {leg, phase} of legList) leg.rotation.z = Math.sin(t * 6 + phase) * 0.07;
  };
  return group;
}
