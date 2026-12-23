// What stands in and passes through the ember garden besides its plants: the reeds of the equalizer, the smoke's drawings, the guests,
// the garden wall and the glass house, the river that flies, and the one enamel label.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {Shapes, hash} from "./embergarden-plants.js";
import {NOISE, POND, groundAt} from "./embergarden-light.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tone = (hex) => new THREE.Color(hex);

// 64 tall reeds round the far shore, an ember in each tip that climbs and falls with its band
export function buildReeds(flesh, motes) {
  const COUNT = 64;
  const spots = Array.from({length: COUNT}, (_, number) => {
    const turn = Math.PI * (1.06 + number / (COUNT - 1) * 0.88);
    const out = 1.04 + hash(number) * 0.08;
    return V(POND.x + Math.cos(turn) * POND.wide * out, -1.1, POND.z + Math.sin(turn) * POND.deep * out);
  });
  return {spots, draw(into, t, band, ember) {
    into.clear();
    spots.forEach((root, number) => {
      const level = band(number / (COUNT - 1));
      const tall = 7.5 + hash(number + 9) * 2.5;
      const sway = Math.sin(t * 0.9 + number * 0.6) * 0.45;
      const at = (share) => V(root.x + sway * share * share, root.y + tall * share, root.z);
      into.tube([0, 0.25, 0.5, 0.75, 1].map(at), (share) => 0.11 * (1 - share * 0.55), tone(0x2c5a34), {sides: 5});
      into.sheet(7, 2, (u, v, p) => p.set(root.x + u * u * (hash(number + 3) - 0.5) * 5 + v * 0.22 * Math.sin(u * 3), root.y + u * tall * 0.7 - u ** 4 * 1.2, root.z + u * 0.8),
                 tone(0x1c4a30), () => 0.02);
      // the ember rides up its reed
      const high = 0.14 + clamp(level * 1.15) * 0.92;
      const ember_ = at(high);
      const size = 0.2 + level * 0.28;
      into.sheet(6, 8, (u, v, p) => p.set(Math.sin(u * 3.1416) * Math.cos(v * 3.1416) * size, -Math.cos(u * 3.1416) * size * 1.9, Math.sin(u * 3.1416) * Math.sin(v * 3.1416) * size).add(ember_),
                 tone(0xff7a18), () => 0.55 + level * 1.5);
      const glow = (0.14 + level * 0.5) * ember;
      motes.add(ember_.x, ember_.y, ember_.z, 1.6 + level * 2.6, 1.0, 0.45, 0.1, glow);
      motes.add(ember_.x, -ember_.y - 1.0, ember_.z, 2.2 + level * 2.6, 1.0, 0.4, 0.08, glow * 0.5);
    });
    into.finish();
  }};
}

// The smoke draws: four line drawings, each almost right, that change into one another
const PATHS = {
  bird: [[[-1, 0.12], [-0.62, 0.5], [-0.28, 0.34], [0, 0.04], [0.28, 0.36], [0.64, 0.56], [1, 0.16]], [[-0.28, 0.34], [-0.1, 0], [0, -0.14], [0.14, -0.04], [0.28, 0.36]],
         [[0, -0.14], [-0.18, -0.46], [0.04, -0.34], [0.16, -0.48], [0, -0.14]]],
  hand: [[[-0.22, -0.95], [-0.3, -0.45], [-0.68, -0.1], [-0.82, 0.18], [-0.68, 0.22], [-0.4, -0.04], [-0.44, 0.34], [-0.5, 0.72], [-0.36, 0.76], [-0.22, 0.24], [-0.18, 0.62], [-0.12, 0.96],
          [0.04, 0.95], [0.04, 0.22], [0.14, 0.58], [0.24, 0.88], [0.38, 0.82], [0.27, 0.16], [0.42, 0.42], [0.58, 0.6], [0.68, 0.5], [0.46, 0.04], [0.36, -0.42], [0.28, -0.95]]],
  wave: [[[-1, -0.42], [-0.55, -0.3], [-0.2, 0.12], [0.1, 0.56], [0.5, 0.66], [0.74, 0.42], [0.62, 0.16], [0.38, 0.22], [0.4, 0.38], [0.52, 0.36]],
         [[-0.9, -0.66], [-0.4, -0.52], [0.06, -0.26], [0.52, -0.36], [1, -0.28]], [[-0.2, 0.12], [0.16, -0.02], [0.44, -0.16]]],
  boat: [[[-0.9, -0.3], [-0.5, -0.62], [0.1, -0.7], [0.6, -0.56], [0.95, -0.22], [0.2, -0.34], [-0.9, -0.3]], [[-0.06, -0.3], [0, 0.95], [0.34, 0.55], [0.62, 0.1], [0.72, -0.18]],
         [[-1, -0.82], [-0.6, -0.72], [-0.2, -0.86], [0.2, -0.74], [0.6, -0.86], [1, -0.76]]],
};
const POINTS = 900;
const sampled = Object.values(PATHS).map((strokes) => {
  const pieces = strokes.flatMap((stroke) => stroke.slice(1).map((end, place) => ({a: stroke[place], b: end, long: Math.hypot(end[0] - stroke[place][0], end[1] - stroke[place][1])})));
  const total = pieces.reduce((sum, piece) => sum + piece.long, 0);
  let index = 0, before = 0;
  return Array.from({length: POINTS}, (_, number) => {
    const want = (number + 0.5) / POINTS * total;
    while (index < pieces.length - 1 && before + pieces[index].long < want) { before += pieces[index].long; index += 1; }
    const {a, b, long} = pieces[index];
    const share = clamp((want - before) / long);
    return [mix(a[0], b[0], share), mix(a[1], b[1], share)];
  });
});

// `breath` counts the drawings: its whole part says which, its rest how far through it
export function drawSmoke(motes, breath, centre, size, right, up, t, strength, colour) {
  const which = Math.floor(breath), share = breath - which;
  const from = sampled[((which % 4) + 4) % 4], to = sampled[((which + 1) % 4 + 4) % 4];
  const change = smooth(0.68, 1, share), made = smooth(0, 0.22, share);
  for (let number = 0; number < POINTS; number += 1) {
    const loose = (1 - made) * 1.4 + Math.sin(change * Math.PI) * 0.6;
    const x = mix(from[number][0], to[number][0], change) + Math.sin(t * 0.7 + number * 0.031) * 0.022 + (hash(number) - 0.5) * (0.04 + loose * 0.5);
    const y = mix(from[number][1], to[number][1], change) + Math.cos(t * 0.6 + number * 0.047) * 0.022 + (hash(number + 7) - 0.5) * (0.04 + loose * 0.5) + loose * hash(number + 3) * 0.4;
    const p = centre.clone().addScaledVector(right, x * size).addScaledVector(up, y * size);
    motes.add(p.x, p.y, p.z + Math.sin(number * 0.1 + t) * 0.3, size * (0.055 + hash(number + 11) * 0.07), colour.r, colour.g, colour.b, strength * (0.22 + 0.2 * hash(number + 5)));
  }
  // the thread of smoke it rose on
  for (let number = 0; number < 240; number += 1) {
    const h = number / 240;
    const p = centre.clone().addScaledVector(up, -size * (1.0 + h * 1.8)).addScaledVector(right, Math.sin(h * 9 - t * 0.9) * h * size * 0.35);
    motes.add(p.x, p.y, p.z, size * (0.08 + h * 0.08), colour.r, colour.g, colour.b, strength * 0.14 * (1 - h));
  }
}

// The four guests, each drawn into `into` round `at`, about `size` across
export const GUESTS = {
  moth(into, flame, motes, at, t, size) {
    const place = at.clone().add(V(Math.sin(t * 0.8) * size, Math.sin(t * 1.7) * size * 0.35, Math.cos(t * 0.8) * size * 0.5));
    const beat = Math.sin(t * 13) * 0.75;
    // seen with its wings spread to the viewer: two great ones above, two small ones below, pale, with eyes of light
    into.tube([place.clone().add(V(0, -size * 0.34, 0)), place.clone(), place.clone().add(V(0, size * 0.3, 0))], (share) => size * 0.08 * Math.sin(3.0 * share + 0.1), tone(0xc8a878), {sides: 8, ridge: 0.6});
    for (const side of [-1, 1]) {
      for (const [long, wide, up, rise] of [[1.05, 0.34, 0.14, 0.5], [0.68, 0.27, -0.14, -0.55]]) {
        into.sheet(12, 8, (u, v, p) => {
          const across = wide * size * Math.pow(Math.sin(Math.PI * Math.min(0.97, u * 0.82 + 0.06)), 0.7) * (0.35 + u * 0.75) * v;
          const out = u * long * size * Math.cos(rise);
          return p.set(side * out * Math.cos(beat * 0.8), up * size + u * long * size * Math.sin(rise) + across, out * Math.sin(Math.abs(beat) * 0.8)).add(place);
        }, tone(0xf0d8b0), (u, v) => (Math.hypot(u - 0.68, v) < 0.28 ? 0.8 : Math.abs(v) > 0.8 || u > 0.93 ? 0.45 : 0.14));
      }
      into.tube([place.clone().add(V(0, size * 0.3, 0)), place.clone().add(V(side * size * 0.26, size * 0.68, 0))], () => size * 0.014, tone(0xc8a878), {sides: 3});
    }
    motes.add(place.x, place.y, place.z, size * 2.6, 1.0, 0.72, 0.36, 0.22);
    for (let number = 0; number < 46; number += 1) {
      const age = (t * 0.45 + hash(number)) % 1;
      motes.add(place.x + (hash(number + 1) - 0.5) * size * 1.6, place.y - age * size * 2.2, place.z + (hash(number + 2) - 0.5) * size, size * 0.09, 1.0, 0.55, 0.15, (1 - age) * 0.8);
    }
  },

  snail(into, flame, motes, at, t, size) {
    const go = V(size * ((t * 0.04) % 1), 0, 0);
    const base = at.clone().add(go);
    into.tube([-0.9, -0.4, 0.15, 0.55, 0.8].map((x, place) => base.clone().add(V(x * size, size * [0.04, 0.12, 0.14, 0.2, 0.42][place], 0))), (share) => size * (0.05 + 0.15 * Math.sin(2.7 * share + 0.3)), tone(0x9a7a62), {sides: 9, ridge: 0.15});
    const spiral = Array.from({length: 40}, (_, step) => {
      const share = step / 39, turn = share * 11.5, out = size * 0.46 * (1 - share * 0.86);
      return base.clone().add(V(-0.2 * size + Math.cos(turn) * out, 0.62 * size + Math.sin(turn) * out, share * size * 0.16));
    });
    into.tube(spiral, (share) => size * 0.19 * (1 - share * 0.82), tone(0x6a4028), {sides: 10, ridge: 0.1});
    for (const side of [-1, 1]) {
      const tip = base.clone().add(V(0.98 * size, 0.82 * size + Math.sin(t * 1.1 + side) * 0.05 * size, side * 0.16 * size));
      into.tube([base.clone().add(V(0.8 * size, 0.42 * size, side * 0.06 * size)), tip], () => size * 0.025, tone(0x9a7a62), {sides: 4});
      motes.add(tip.x, tip.y, tip.z, size * 0.12, 0.7, 0.9, 1.0, 0.9);
    }
    const lamp = base.clone().add(V(-0.2 * size, 0.62 * size, 0.22 * size));
    motes.add(lamp.x, lamp.y, lamp.z, size * 0.75, 1.0, 0.62, 0.2, 0.85);
    motes.add(lamp.x, lamp.y, lamp.z, size * 2.0, 1.0, 0.5, 0.12, 0.3);
  },

  hummingbird(into, flame, motes, at, t, size) {
    const place = at.clone().add(V(Math.sin(t * 1.3) * size * 0.5, Math.sin(t * 2.6) * size * 0.2, 0));
    const beat = Math.sin(t * 21);
    const puff = (x, y, z, wide, alpha) => motes.add(place.x + x * size + Math.sin(x * 9 + t * 3) * size * 0.02, place.y + y * size, place.z + z * size, wide * size, 0.62, 0.8, 1.0, alpha);
    for (let i = 0; i < 60; i += 1) { const s = i / 59; puff(-0.35 + s * 0.6, s * s * 0.32 - 0.05, 0, 0.2 * Math.sin(s * 2.6 + 0.35), 0.32); }
    for (let i = 0; i < 24; i += 1) puff(0.3 + i / 23 * 0.55, 0.3 - i / 23 * 0.06, 0, 0.035, 0.75);       // the long bill
    for (let i = 0; i < 150; i += 1) {
      const s = hash(i), v = hash(i + 60) - 0.5;
      for (const side of [-1, 1]) puff(-0.02 - s * 0.35 + v * 0.14 * (1 - s), 0.1 + s * 0.7 * (0.5 + beat * 0.55), side * s * 0.32 + v * 0.1, 0.06, 0.2 * (1 - s * 0.6));
    }
    for (let i = 0; i < 60; i += 1) { const s = hash(i + 200); puff(-0.35 - s * 0.4, -0.06 - s * 0.16, (hash(i + 210) - 0.5) * s * 0.3, 0.07, 0.24 * (1 - s)); }
  },

  // asleep in a curl: the long ears, the pointed muzzle and the great brush with its pale tip
  fox(into, flame, motes, at, t, size) {
    const breathe = 1 + Math.sin(t * 1.25) * 0.035;
    const fur = tone(0xb4521c), pale = tone(0xe8d4b4), dark = tone(0x2a140a);
    const p = (x, y, z) => V(x * size, y * size * breathe, z * size).add(at);
    into.tube([p(-0.75, 0.3, -0.1), p(-0.4, 0.55, -0.35), p(0.15, 0.6, -0.4), p(0.6, 0.46, -0.12), p(0.72, 0.3, 0.2)], (share) => size * (0.2 + 0.22 * Math.sin(Math.PI * (share * 0.85 + 0.08))), fur, {sides: 16, ridge: 0.2});
    into.tube([p(-0.72, 0.28, -0.05), p(-0.85, 0.22, 0.4), p(-0.4, 0.2, 0.72), p(0.15, 0.2, 0.78)], (share) => size * (0.1 + 0.19 * Math.sin(Math.PI * (share * 0.85 + 0.1))), fur, {sides: 14, ridge: 0.45});
    into.tube([p(0.1, 0.2, 0.78), p(0.34, 0.22, 0.73), p(0.52, 0.27, 0.64)], (share) => size * 0.19 * (1 - share * 0.85), pale, {sides: 12, ridge: 0.4});
    // head laid on the forepaws
    into.tube([p(0.66, 0.34, 0.14), p(0.6, 0.37, 0.34), p(0.48, 0.3, 0.45)], (share) => size * 0.24 * (1 - share * 0.3), fur, {sides: 14, ridge: 0.12});
    into.tube([p(0.5, 0.29, 0.45), p(0.3, 0.2, 0.55), p(0.12, 0.16, 0.6)], (share) => size * 0.14 * (1 - share * 0.82), pale, {sides: 10});
    into.tube([p(0.13, 0.17, 0.6), p(0.07, 0.165, 0.615)], () => size * 0.035, dark, {sides: 7});
    for (const [x, z, lean] of [[0.74, 0.22, 0.14], [0.56, 0.16, -0.08]]) {
      into.sheet(8, 4, (u, v, q) => q.copy(p(x + u * lean, 0.5 + u * 0.46, z + v * 0.12 * (1 - u) + Math.abs(v) * 0.02)).add(V(v * size * 0.07 * (1 - u), 0, 0)), fur, () => 0.04);
      into.tube([p(x + lean * 0.82, 0.88, z), p(x + lean, 0.98, z)], (share) => size * 0.022 * (1 - share), dark, {sides: 5});
    }
    for (const x of [0.36, 0.54]) into.tube([p(x, 0.335, 0.555), p(x + 0.09, 0.325, 0.535)], () => size * 0.011, dark, {sides: 3});
  },
};

// One enamel plant label on a stake, with the only name in the world
export function buildLabel() {
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 256;
  const draw = canvas.getContext("2d");
  draw.fillStyle = "#e9e1c8"; draw.fillRect(0, 0, 512, 256);
  draw.strokeStyle = "#1c3f4a"; draw.lineWidth = 14; draw.strokeRect(18, 18, 476, 220);
  draw.fillStyle = "#1c3f4a"; draw.textAlign = "center"; draw.textBaseline = "middle"; draw.font = "bold 92px Georgia, serif";
  draw.fillText("PJ ABSI", 256, 132);
  for (let number = 0; number < 26; number += 1) {
    draw.fillStyle = `rgba(110,60,30,${0.25 + hash(number) * 0.4})`;
    const edge = hash(number + 1) < 0.5 ? 12 + hash(number + 2) * 18 : 488 + hash(number + 2) * 12;
    draw.beginPath(); draw.arc(edge, hash(number + 3) * 256, 2 + hash(number + 4) * 9, 0, 6.3); draw.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const group = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshStandardMaterial({map, roughness: 0.22, color: 0xc8c0a8, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07,side: THREE.DoubleSide}));
  plate.position.y = 2.7;
  plate.rotation.x = -0.18;
  const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 3.4, 8), new THREE.MeshStandardMaterial({color: 0x3a342c, roughness: 0.55, metalness: 0.6}));
  stake.position.set(0, 1.0, -0.12);
  group.add(plate, stake);
  return group;
}

// The garden wall: courses of rough stones with round-headed doorways, open towards the viewer
export function buildWall(random) {
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.9, flatShading: true}), 2400);
  const one = new THREE.Object3D(), colour = new THREE.Color();
  let count = 0;
  for (let column = 0; column < 150; column += 1) {
    const turn = Math.PI * (0.86 + column / 149 * 1.28);
    const door = Math.abs((column % 30) - 15);
    const top = 9 + Math.sin(column * 0.21) * 2.4 + Math.sin(column * 0.67) * 1.1 + (door < 7 ? 3 : 0);
    for (let course = 0; course * 1.3 < top && count < 2400; course += 1) {
      const y = course * 1.3 + (random() - 0.5) * 0.5;
      if (door < 5 && y < 6 + Math.sqrt(Math.max(0, 25 - door * door)) * 0.9) continue;
      // every other course sits half a stone along, and no two stones are of a size
      const at = turn + (course % 2) * 0.012 + (random() - 0.5) * 0.008;
      const x = Math.cos(at) * 74, z = Math.sin(at) * 60;
      one.position.set(x + (random() - 0.5) * 0.9, groundAt(x, z) + y + 0.4, z + (random() - 0.5) * 0.9);
      one.rotation.set((random() - 0.5) * 0.9, -turn + Math.PI / 2 + (random() - 0.5) * 0.6, (random() - 0.5) * 0.45);
      one.scale.set(0.8 + random() * 1.0, 0.6 + random() * 0.5, 0.75 + random() * 0.4);
      one.updateMatrix();
      stones.setMatrixAt(count, one.matrix);
      const moss = random() < 0.34;
      stones.setColorAt(count, colour.setHSL(moss ? 0.34 : 0.55 + random() * 0.12, moss ? 0.36 : 0.08, 0.1 + random() * 0.13));
      count += 1;
    }
  }
  stones.count = count;
  stones.receiveShadow = true;
  return stones;
}

// The glass house: curved iron ribs and, between them, wet panes on which drops run
export function buildGlassHouse(shared) {
  const group = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({color: 0x24463c, roughness: 0.4, metalness: 0.7});
  const arch = (angle, z) => V(Math.cos(angle) * 62, Math.sin(angle) * 40 + 8, z);
  for (let rib = 0; rib < 6; rib += 1) {
    const z = -62 + rib * 22;
    const path = new THREE.CatmullRomCurve3([V(-62, -1, z), ...Array.from({length: 9}, (_, place) => arch(Math.PI - place / 8 * Math.PI, z)), V(62, -1, z)]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 70, 0.55, 7), iron));
    // a scroll of iron at each shoulder
    for (const side of [-1, 1]) {
      const scroll = new THREE.CatmullRomCurve3(Array.from({length: 30}, (_, place) => {
        const s = place / 29, turn = s * 10, out = 7 * (1 - s * 0.85);
        return V(side * (54 - out * Math.cos(turn)), 24 + out * Math.sin(turn), z);
      }));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(scroll, 60, 0.22, 5), iron));
    }
  }
  for (const angle of [0.55, 1.05, 2.09, 2.59]) {
    const spot = arch(angle, 0);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 110, 6).rotateX(Math.PI / 2), iron);
    rail.position.set(spot.x, spot.y, -7);
    group.add(rail);
  }
  const glass = new THREE.ShaderMaterial({
    uniforms: {time: shared.time}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vWorld; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float time; varying vec3 vWorld; ${NOISE}
      void main() {
        vec2 p = vec2(atan(vWorld.y - 8.0, vWorld.x) * 48.0, vWorld.z);
        vec2 cell = vec2(p.x * 0.8, p.y * 0.55);
        float one = hash2(floor(cell));
        vec2 at = fract(cell) - 0.5;
        at.x += (one - 0.5) * 0.4;
        float drop = smoothstep(0.17, 0.06, length(at)) * step(0.55, one);
        float run = smoothstep(0.07, 0.01, abs(fract(p.x * 0.23 + noise2(vec2(p.y * 0.3, 1.0))) - 0.5)) * smoothstep(0.7, 0.95, noise2(vec2(p.x * 0.09 + time * 0.35, p.y * 0.11)));
        float mist = fbm2(p * 0.07) * 0.035;
        gl_FragColor = vec4(vec3(0.45, 0.75, 0.8) * (drop * 0.3 + run * 0.14 + mist), 1.0);
      }`,
  });
  group.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 110, 48, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(62, 40, 1).translate(0, 8, -7), glass));
  return group;
}

// The pond that rises: a river of glowing water from the pond round the tree and up, and what it carries
export function buildRiver(shared) {
  const curve = new THREE.CatmullRomCurve3([V(8, -1, 34), V(30, 6, 24), V(24, 18, -10), V(-12, 24, -20), V(-27, 30, 4), V(-6, 36, 24), V(22, 42, 8), V(8, 50, -16), V(-20, 56, -4), V(-4, 66, 8)]);
  const uniforms = {time: shared.time, out: {value: 0}, beat: shared.beat};
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 420, 1, 20), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float time, out, beat; varying vec2 vUv; varying vec3 vNormal, vView;
      void main() { vUv = uv;
        float wide = (2.6 + sin(uv.x * 46.0 - time * 2.6) * 0.7 + beat * 0.8) * smoothstep(out, out - 0.14, uv.x) * smoothstep(0.0, 0.05, uv.x + 0.02);
        vec3 p = position + normal * (wide - 1.0) + normal * sin(uv.y * 25.0 + uv.x * 90.0 - time * 3.0) * 0.22;
        vec4 world = modelMatrix * vec4(p, 1.0); vNormal = normal; vView = cameraPosition - world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }`,
    fragmentShader: `uniform float time, out, beat; varying vec2 vUv; varying vec3 vNormal, vView; ${NOISE}
      void main() {
        if (vUv.x > out) discard;
        float facing = abs(dot(normalize(vNormal), normalize(vView)));
        vec2 flow = vec2(vUv.x * 60.0 - time * 2.4, vUv.y * 7.0);
        float ripple = pow(1.0 - abs(sin(fbm2(flow * 0.6) * 9.0)), 4.0);
        vec3 colour = mix(vec3(0.02, 0.2, 0.34), vec3(0.1, 0.75, 0.75), 1.0 - facing) + vec3(1.0, 0.72, 0.32) * ripple * (0.7 + beat);
        gl_FragColor = vec4(colour, 0.34 + 0.4 * (1.0 - facing) + ripple * 0.3);
      }`,
  }));
  mesh.frustumCulled = false;
  return {mesh, uniforms, curve};
}
