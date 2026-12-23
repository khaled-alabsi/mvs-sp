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
      // its double in the water, broken into short sparks by the ripples
      for (let part = 0; part < 4; part += 1) {
        motes.add(ember_.x + Math.sin(t * 2.3 + number + part * 2) * 0.22, -ember_.y - 1.0 - (part - 1.5) * 0.45, ember_.z, -(0.16 + level * 0.14), 1.0, 0.5, 0.1, glow * 1.6);
      }
    });
    into.finish();
  }};
}

// The smoke draws: four line drawings, each almost right, that change into one another
// Each drawing is one line, drawn from left to right without lifting, so that one bends into the next and stays a line all the way
const PATHS = {
  bird: [[-1, 0.12], [-0.72, 0.46], [-0.42, 0.5], [-0.14, 0.2], [-0.04, -0.1], [-0.24, -0.5], [0, -0.3], [0.24, -0.5], [0.04, -0.1], [0.14, 0.2], [0.42, 0.52], [0.72, 0.5], [1, 0.16]],
  hand: [[-0.24, -0.95], [-0.3, -0.45], [-0.66, -0.1], [-0.82, 0.16], [-0.7, 0.24], [-0.4, -0.02], [-0.44, 0.34], [-0.48, 0.7], [-0.36, 0.77], [-0.25, 0.62], [-0.2, 0.24], [-0.17, 0.66], [-0.11, 0.95],
         [0.03, 0.94], [0.05, 0.62], [0.06, 0.22], [0.14, 0.58], [0.25, 0.86], [0.37, 0.8], [0.35, 0.54], [0.28, 0.16], [0.42, 0.42], [0.58, 0.6], [0.68, 0.48], [0.47, 0.04], [0.37, -0.42], [0.28, -0.95]],
  wave: [[-1, -0.55], [-0.62, -0.4], [-0.3, -0.06], [0.02, 0.45], [0.42, 0.68], [0.72, 0.5], [0.7, 0.2], [0.46, 0.14], [0.34, 0.3], [0.46, 0.4], [0.3, 0.42], [0.14, 0.18], [0.24, -0.18], [0.56, -0.44], [1, -0.38]],
  boat: [[-0.98, -0.2], [-0.62, -0.58], [-0.1, -0.72], [0.4, -0.66], [0.82, -0.46], [0.98, -0.22], [0.5, -0.3], [-0.02, -0.3], [0, 0.3], [0, 0.95], [0.3, 0.58], [0.62, 0.16], [0.78, -0.1], [1, -0.08]],
};
const POINTS = 900;
const sampled = Object.values(PATHS).map((list) => new THREE.CatmullRomCurve3(list.map(([x, y]) => V(x, y, 0)), false, "centripetal").getSpacedPoints(POINTS - 1).map((p) => [p.x, p.y]));

// `breath` counts the drawings: its whole part says which, its rest how far through it
export function drawSmoke(motes, breath, centre, size, right, up, t, strength, colour) {
  const which = Math.floor(breath), share = breath - which;
  const from = sampled[((which % 4) + 4) % 4], to = sampled[((which + 1) % 4 + 4) % 4];
  // half the time the drawing stands, half the time its line bends into the next
  const change = smooth(0.5, 1, share);
  for (let number = 0; number < POINTS; number += 1) {
    const x = mix(from[number][0], to[number][0], change) + Math.sin(t * 0.7 + number * 0.014) * 0.025;
    const y = mix(from[number][1], to[number][1], change) + Math.cos(t * 0.6 + number * 0.019) * 0.025;
    const p = centre.clone().addScaledVector(right, x * size).addScaledVector(up, y * size);
    motes.add(p.x, p.y, p.z, size * (0.062 + 0.018 * Math.sin(number * 0.045 - t * 2)), colour.r, colour.g, colour.b, strength * 0.34);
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
        }, tone(0x9a6a44), (u, v) => (Math.hypot(u - 0.68, v) < 0.3 ? 0.85 : Math.abs(v) > 0.82 || u > 0.93 ? 0.3 : Math.abs(((u * 6) % 1) - 0.5) < 0.12 ? 0.02 : 0.08));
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
    // the head lies on the curl, large and facing the viewer: round skull, two tall ears, pale cheeks, a long muzzle with a black nose, shut eyes
    into.sheet(12, 18, (u, v, q) => q.copy(p(0.55 + Math.sin(u * 3.1416) * Math.cos(v * 3.1416) * 0.34, 0.74 - Math.cos(u * 3.1416) * 0.29 / breathe,
                                             0.4 + Math.sin(u * 3.1416) * Math.sin(v * 3.1416) * 0.29)), fur, () => 0.05);
    into.tube([p(0.55, 0.66, 0.6), p(0.53, 0.56, 0.86), p(0.51, 0.5, 1.08)], (share) => size * 0.17 * (1 - share * 0.8), pale, {sides: 14});
    into.tube([p(0.55, 0.73, 0.64), p(0.53, 0.63, 0.86), p(0.51, 0.54, 1.06)], (share) => size * 0.1 * (1 - share * 0.75), fur, {sides: 10});
    into.tube([p(0.51, 0.52, 1.06), p(0.505, 0.51, 1.14)], () => size * 0.055, dark, {sides: 8});
    for (const hand of [-1, 1]) {
      // cheek ruffs
      into.tube([p(0.55 + hand * 0.16, 0.64, 0.56), p(0.55 + hand * 0.4, 0.56, 0.5)], (share) => size * 0.11 * (1 - share), pale, {sides: 9, ridge: 0.4});
      into.sheet(10, 6, (u, v, q) => q.copy(p(0.55 + hand * (0.19 + u * 0.14) + v * 0.15 * (1 - u), 0.92 + u * 0.55, 0.38 + Math.abs(v) * 0.07 * (1 - u))), fur, () => 0.05);
      into.sheet(8, 4, (u, v, q) => q.copy(p(0.55 + hand * (0.2 + u * 0.12) + v * 0.08 * (1 - u), 0.96 + u * 0.4, 0.45)), dark, () => 0.02);
      into.tube([p(0.55 + hand * 0.08, 0.79, 0.68), p(0.55 + hand * 0.15, 0.775, 0.69), p(0.55 + hand * 0.22, 0.8, 0.66)], () => size * 0.018, dark, {sides: 4});
    }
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

// The pond that rises: water that flies from the pond round the tree and up. It swells and thins, strands and drops leave its edge,
// and the garden is seen bent through it: the scene draws the garden into `uniforms.behind` first, and the water looks into that.
export function buildRiver(shared) {
  // one soft winding way with no corner: a widening and rising turn round the tree, from the pond
  const curve = new THREE.CatmullRomCurve3(Array.from({length: 48}, (_, place) => {
    const s = place / 47;
    const turn = Math.PI / 2 - s * Math.PI * 3.3, out = 31 - 11 * s + 2.5 * Math.sin(s * 8);
    return V(Math.cos(turn) * out, -0.8 + 60 * s ** 1.15 + Math.sin(s * 11) * 1.6, Math.sin(turn) * out);
  }), false, "centripetal");
  const uniforms = {time: shared.time, risen: {value: 0}, beat: shared.beat, behind: {value: null}, screen: {value: new THREE.Vector2(1, 1)}};
  const water = (wide, broken) => new THREE.ShaderMaterial({
    uniforms: {...uniforms, wide: {value: wide}, broken: {value: broken}}, transparent: true, depthWrite: false,
    vertexShader: `uniform float time, risen, beat, wide, broken; varying vec2 vUv; varying vec3 vSight, vNear; ${NOISE}
      void main() {
        vUv = uv;
        vec3 p = position, n = normal;
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(position, 1.0)).xyz; n = normalize(mat3(instanceMatrix) * normal);
        #else
          float s = uv.x;
          float swell = 1.0 + 0.5 * sin(s * 37.0 - time * 2.2) * sin(s * 13.0 - time * 0.9 + 2.0) + 0.28 * sin(s * 89.0 - time * 4.1) + beat * 0.16;
          float thick = wide * max(0.22, swell) * (1.0 - smoothstep(risen - 0.14, risen + 0.001, s)) * smoothstep(0.0, 0.05, s + 0.01) * (1.0 - smoothstep(0.93, 1.0, s));
          float oval = 1.0 + 0.3 * sin(uv.y * 12.566 + s * 61.0 - time * 2.7) + (noise2(vec2(uv.y * 14.0, s * 190.0 - time * 3.4)) - 0.5) * 0.45;
          p += normal * (thick * oval - 1.0);
        #endif
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        vNear = normalize(normalMatrix * n); vSight = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float time, risen, beat, broken; uniform sampler2D behind; uniform vec2 screen; varying vec2 vUv; varying vec3 vSight, vNear; ${NOISE}
      void main() {
        #ifndef USE_INSTANCING
          if (vUv.x > risen) discard;
          if (broken > 0.0 && noise2(vec2(vUv.x * 130.0 - time * 3.2, vUv.y * 3.0)) < broken) discard;
        #endif
        vec2 flow = vec2(vUv.x * 150.0 - time * 5.0, vUv.y * 11.0);
        vec3 n = normalize(vNear);
        n = normalize(n + vec3(noise2(flow) - 0.5, noise2(flow + 7.3) - 0.5, 0.0) * 0.85);
        vec3 look = normalize(-vSight);
        float facing = abs(dot(n, look));
        vec2 at = gl_FragCoord.xy / screen, off = n.xy * 0.06 * (0.35 + facing);
        vec3 through = texture2D(behind, at - off).rgb;
        // deeper where one looks straight into it, pale only at its skin
        vec3 colour = through * mix(vec3(0.75, 0.95, 1.0), vec3(0.34, 0.74, 0.86), facing) + vec3(0.004, 0.05, 0.085) * (0.5 + facing);
        colour += vec3(0.16, 0.56, 0.72) * pow(1.0 - facing, 2.2) * 0.62;
        float glint = pow(max(dot(reflect(-look, n), normalize(vec3(-0.35, 0.65, 0.55))), 0.0), 48.0);
        colour += vec3(0.8, 0.94, 1.0) * glint * 0.9;
        float streak = pow(noise2(vec2(vUv.x * 90.0 - time * 4.0, vUv.y * 17.0)), 9.0);
        colour += vec3(0.5, 0.88, 0.95) * streak * 0.8 * (0.6 + beat);
        colour += vec3(1.0, 0.55, 0.18) * pow(max(-n.y, 0.0), 2.0) * 0.3 * (1.0 + beat);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const mesh = new THREE.Group();
  const add = (path, along, around, material) => { const tube = new THREE.Mesh(new THREE.TubeGeometry(path, along, 1, around), material); tube.frustumCulled = false; mesh.add(tube); };
  add(curve, 520, 28, water(2.0, 0));
  const frames = curve.computeFrenetFrames(400, false);
  const beside = (s, turn, away) => {
    const place = Math.round(clamp(s) * 400);
    return curve.getPointAt(clamp(s)).addScaledVector(frames.normals[place], Math.cos(turn) * away).addScaledVector(frames.binormals[place], Math.sin(turn) * away);
  };
  for (let strand = 0; strand < 4; strand += 1) {
    add(new THREE.CatmullRomCurve3(Array.from({length: 160}, (_, place) => {
      const s = place / 159;
      return beside(s, s * (21 + strand * 4) + strand * 1.7, 2.3 + 2.0 * Math.sin(s * (19 + strand * 5) + strand) ** 2);
    })), 420, 6, water(0.3 - strand * 0.03, 0.42 + strand * 0.03));
  }
  // drops that leave the edge and fall
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), water(1, 0), 620);
  drops.frustumCulled = false;
  mesh.add(drops);
  const one = new THREE.Object3D();
  const update = (t) => {
    for (let number = 0; number < 620; number += 1) {
      const s = (hash(number + 0.5) + t * 0.035) % 1;
      const age = (hash(number + 1.5) + t * (0.55 + hash(number + 2.5) * 0.4)) % 1;
      const big = s > uniforms.risen.value - 0.04 ? 0 : (0.1 + 0.3 * hash(number + 3.5) ** 2) * (1 - age * 0.7);
      one.position.copy(beside(s, hash(number + 4.5) * 6.28 + t * 0.6, 2.0 + age * 3.6));
      one.position.y -= age * age * 5;
      one.scale.set(big, big * (1.2 + age * 1.4), big);
      one.updateMatrix();
      drops.setMatrixAt(number, one.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
  return {mesh, uniforms, curve, update};
}
