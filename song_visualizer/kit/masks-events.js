// The three extreme events. `hollow`: through the eye of a mask as large as a mountain into masks in masks. `army`: ten
// thousand masks in rank and file in the empty air. `crack`: the greatest white mask breaks open, a storm of gold leaf,
// paper birds and moths comes out, and every piece flies back. Each is drawn from `u`, how far it has run (0 to 1).
import * as THREE from "three";
import {buildFlock, buildMask, buildMotes, buildShafts} from "./masks-hang.js";
import {mothBodyGeometry, mothWingGeometry, mothWingMaterial, paperBirdGeometry} from "./masks-guests.js";
import {addShell, distanceOf, FORMS, hash, Parts, triangulate} from "./masks-shape.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const bell = (value, wide) => Math.exp(-((value / wide) ** 2));

// ---------- hollow ----------
const BIG = 30, SHRINK = 0.25, DEPTHS = 7;

export function buildHollow({looks}) {
  const form = {...FORMS.oval, eye: {x: 0.27, y: 0.18, rx: 0.17, ry: 0.12, tilt: 0.05}};
  const parts = new Parts();
  addShell(parts, form, triangulate(form, 0.018), {marks: true});
  const geometry = parts.geometry();
  const deep = form.high(-form.eye.x, form.eye.y - 0.14) + 0.01;
  const first = BIG * 1.25;
  const group = new THREE.Group();
  const masks = ["lacquer", "wood", "gold", "porcelain", "copper", "paper", "lacquer"].map((look, k) => {
    const size = BIG * SHRINK ** k * (k === DEPTHS - 1 ? 0.35 : 1);
    const mask = new THREE.Mesh(geometry, looks.materials[look]);
    mask.scale.setScalar(size);
    // its left eye lies on the line the camera flies
    mask.position.set(form.eye.x * size, -form.eye.y * size, first * SHRINK ** k - deep * size);
    mask.rotation.order = "YXZ";
    mask.frustumCulled = false;
    group.add(mask);
    return mask;
  });
  const home = masks[0].position.clone();
  return {
    group,
    look: {sky: [0x0e1420, 0x2c2c4e, 0x20101c], fog: 0x2c2c4e, density: 0, hemi: [0x8890d0, 0x5a1c24, 0.6], key: [0xffead0, 3.1, [-9, -5, 8]], rim: [0x48ffc0, 1.2, [10, 4, -2]]},
    draw(u, ctx) {
      // the giant turns out of the dark
      const turn = 1 - smooth(0, 0.24, u);
      masks[0].rotation.set(0, turn * 2.5, turn * 0.12);
      for (let k = 1; k < DEPTHS; k += 1) masks[k].rotation.set(0, k === DEPTHS - 1 ? Math.sin(ctx.t * 2.2) * 0.9 : 0, 0);
      // how far the eye still is from the point all the eyes point to
      let far;
      if (u < 0.24) far = mix(BIG * 4.2, BIG * 3.3, u / 0.24);
      else if (u < 0.43) far = mix(BIG * 3.3, BIG * 1.1, smooth(0.24, 0.43, u));
      // a tall picture falls back farther, so both eye holes stand in it
      else {
        const deepest = ctx.isTall ? BIG * 0.52 : BIG * 0.6;
        if (u < 0.63) far = mix(BIG * 1.1, deepest, smooth(0.43, 0.54, u));
        else far = Math.exp(mix(Math.log(deepest), Math.log(first * SHRINK ** 5 * 0.72), ((u - 0.63) / 0.37) ** 1.4));
      }
      // inside, it turns round and looks back into the valley of the inner face it came through
      const about = smooth(0.43, 0.5, u) * (1 - smooth(0.57, 0.64, u));
      const eye = V(home.x * 0.85 * about, home.y * 0.6 * about, far);
      const way = about * Math.PI, back = first - far;
      const aim = V(eye.x + Math.sin(way) * far, eye.y, far - Math.cos(way) * mix(far, back, about));
      const onMask = 1 - smooth(0.18, 0.34, u);
      aim.lerp(V(home.x * 0.8, home.y * 0.8, home.z), onMask);
      for (let k = 1; k < DEPTHS; k += 1) masks[k].visible = u > 0.3;
      const roll = Math.sin(smooth(0.63, 1, u) * Math.PI * 2) * 0.16;
      return {eye, aim, fov: 46 + about * 30 + smooth(0.63, 0.95, u) * 16 - smooth(0.95, 1, u) * 10, near: far * 0.012, far: Math.max(far * 60, BIG * 0.2), roll, lamp: about * back};
    },
  };
}

// ---------- army ----------
const SIDE = 100;

export function buildArmy({looks}) {
  const pairs = [["oval", "lacquer"], ["long", "porcelain"], ["beak", "copper"], ["five", "wood"]];
  // three finenesses: the near and middle ranks keep their eyes and noses, only the last are rough
  const many = buildFlock(looks, SIDE * SIDE / 4 + 8, {grade: "far", pairs});
  const middle = buildFlock(looks, 700, {grade: "low", pairs});
  const close = buildFlock(looks, 420, {grade: "mid", pairs, wires: 500});
  const group = new THREE.Group();
  const dust = buildMotes(3000, [90, 40, 90], {size: 0.07, shine: 0.45, colour: 0xd8d0ff});
  dust.position.set(0, -14, -30);
  const shafts = buildShafts([{at: [-22, 34, -20], to: [-4, -6, -30], wide: 7, colour: 0xfff0d8, shine: 0.1}, {at: [24, 34, -48], to: [6, -6, -38], wide: 7, colour: 0x50ffc0, shine: 0.1}]);
  group.add(many.group, middle.group, close.group, dust, shafts);
  const centre = {x: 0, z: -26};
  // where each one stands in the rings round the middle: the nearest of the ranks takes the inmost place
  const order = Array.from({length: SIDE * SIDE}, (_, n) => n).sort((a, b) => {
    const at = (n) => Math.hypot((Math.floor(n / SIDE) - 49.5) * 1.5 - centre.x, -(n % SIDE) * 1.7 - centre.z);
    return at(a) - at(b);
  });
  const ringOf = new Array(SIDE * SIDE);
  let ring = 0, placed = 0;
  while (placed < SIDE * SIDE) {
    const r = 6 + ring * 1.55, room = Math.floor(2 * Math.PI * r / 1.25);
    for (let k = 0; k < room && placed < SIDE * SIDE; k += 1, placed += 1) {
      const a = k / room * Math.PI * 2 + ring * 0.13;
      ringOf[order[placed]] = [centre.x + Math.sin(a) * r, centre.z + Math.cos(a) * r, a, ring];
    }
    ring += 1;
  }

  // the greatest one, which stands behind all of them and is seen when they part
  const greatest = buildMask(looks, "oval", "lacquer", "hi");
  greatest.scale.setScalar(9);
  greatest.castShadow = false;
  group.add(greatest);

  // a tall picture looks down on the ranks, so they fill it to its foot; in the rings it stands in a bowl of masks
  function tallCamera(u, t) {
    if (u < 0.2) return {eye: V(-8 + u * 30, 17 - u * 36, 6), aim: V(0, -2, -14), fov: 50};
    if (u < 0.44) return {eye: V(-6 + (u - 0.2) * 22, 3.6, 2.5), aim: V(0.5, -1.6, -6), fov: 46};
    if (u < 0.62) return {eye: V(-13 + (u - 0.44) * 24, 7.5, 2), aim: V(-3, -2, -10), fov: 48};
    if (u < 0.82) {
      const a = (u - 0.62) * 9 + 3.14;
      return {eye: V(centre.x, 2.4, centre.z), aim: V(centre.x + Math.sin(a) * 9, 5.2, centre.z + Math.cos(a) * 9), fov: 58};
    }
    return {eye: V(0, 8 - (u - 0.82) * 18, 5 - smooth(0.88, 1, u) * 24), aim: V(0, -1.6 + smooth(0.86, 0.96, u) * 6.5, -24), fov: 52 - smooth(0.88, 1, u) * 20, roll: Math.sin(t * 0.9) * 0.02};
  }

  function camera(u, t) {
    if (u < 0.2) return {eye: V(-8 + u * 30, 17 - u * 36, 17), aim: V(0, 3 - u * 8, -26), fov: 50};
    if (u < 0.44) return {eye: V(-6 + (u - 0.2) * 22, 0.55, 5.4), aim: V(0.5, -0.1, -10), fov: 46};
    if (u < 0.62) return {eye: V(-13 + (u - 0.44) * 24, 5.6, 4), aim: V(-3, -0.5, -17), fov: 48};
    if (u < 0.82) {
      const a = (u - 0.62) * 9 + 3.14;
      return {eye: V(centre.x, 0.8 + (u - 0.62) * 16, centre.z), aim: V(centre.x + Math.sin(a) * 9, 0.4, centre.z + Math.cos(a) * 9), fov: 64};
    }
    return {eye: V(0, 7 - (u - 0.82) * 22, 11 - smooth(0.88, 1, u) * 30), aim: V(0, -0.6 + smooth(0.88, 0.97, u) * 4, -24), fov: 52 - smooth(0.88, 1, u) * 20, roll: Math.sin(t * 0.9) * 0.02};
  }

  return {
    group,
    look: {sky: [0x161030, 0x6a4a80, 0x9a6a78], fog: 0x584070, density: 0.014, hemi: [0xb0a0f0, 0xb0405a, 0.85], key: [0xfff2e0, 2.9, [-10, 8, 9]], rim: [0x40ffc4, 2.2, [12, -3, -8]]},
    draw(u, ctx) {
      const shot = ctx.isTall ? tallCamera(u, ctx.t) : camera(u, ctx.t);
      const t = ctx.t;
      // it comes up out of the depth, its edge first, and turns its face to the eye
      const risen = smooth(0.85, 0.95, u);
      greatest.visible = risen > 0;
      greatest.position.set(0, -16 + risen * 22, -62);
      greatest.rotation.set(0, (1 - smooth(0.88, 0.98, u)) * 1.5, 0);
      const ringed = smooth(0.62, 0.67, u) * (1 - smooth(0.82, 0.87, u));
      const front = (u - 0.46) / 0.16 * 70 - 8;
      const eye = shot.eye;
      many.begin();
      middle.begin();
      close.begin();
      for (let n = 0; n < SIDE * SIDE; n += 1) {
        const i = Math.floor(n / SIDE), j = n % SIDE, h = hash(n);
        let x = (i - 49.5) * 1.5, z = -j * 1.7, y = 0, yaw = ctx.angle, pitch = 0;
        // down off their wires, all at once
        const dropped = smooth(0.02 + h * 0.035, 0.15 + h * 0.035, u);
        y += (1 - dropped) * (7 + h * 22);
        // they turn by notches, then all front
        const face = smooth(0.32, 0.345, u);
        yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)) * (1 - face);
        // they bow on the beat
        pitch += ctx.beat * 0.85 * face * (1 - smooth(0.45, 0.47, u));
        // they rise in the beat as one, and a wave runs through the ranks
        const waving = smooth(0.45, 0.47, u) * (1 - smooth(0.6, 0.62, u));
        if (waving > 0) {
          const crest = bell(-z - front, 4.5) + bell(-z - front + 30, 4.5);
          y += waving * (crest * 3.4 + ctx.beat * 0.55);
          pitch -= waving * crest * 0.6;
        }
        if (ringed > 0) {
          const [rx, rz, a, k] = ringOf[n];
          x = mix(x, rx, ringed);
          z = mix(z, rz, ringed);
          y += ringed * (k * (ctx.isTall ? 1.6 : 0.34) - 0.2+ Math.sin(a * 6 - t * 5) * 0.22);
          yaw += Math.atan2(Math.sin(a + Math.PI - yaw), Math.cos(a + Math.PI - yaw)) * ringed;
        }
        // they part like a curtain, in folds
        const part = smooth(0.855, 0.99, u);
        if (part > 0) {
          const sign = i < 50 ? -1 : 1, inner = Math.abs(i - 49.5);
          x += sign * part * (13 - Math.min(10, inner * 0.16)) * (ctx.isTall ? 0.6 : 1);
          z += part * Math.sin(inner * 0.55) * 1.5;
          yaw += sign * part * Math.cos(inner * 0.55) * 0.8;
        }
        y -= ctx.beat * 0.07;
        const away = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
        const kind = (i * 3 + j * (j % 3 + 1)) % 4;
        if (away < 20) close.put(kind, x, y, z, yaw, pitch, 0, 0.56, {wire: dropped < 0.999 || u < 0.2 ? 40 : 0, eye});
        else (away < 46 ? middle : many).put(kind, x, y, z, yaw, pitch, 0, 0.56);
      }
      many.end();
      middle.end();
      close.end();
      dust.userData.update(t);
      shafts.userData.update(t);
      return {...shot, near: 0.2, far: 700, nearest: close.nearest()};
    },
  };
}

// ---------- crack ----------
const SIZE = 5, SEEDS = 34, LEAVES = 1500, BIRDS = 110, MOTHS = 90;

export function buildCrack({looks}) {
  const form = FORMS.oval;
  const origin = [0.16, 0.42];
  // the pieces: each triangle goes to the nearest seed, over a warped ground so that every break is ragged
  const seeds = Array.from({length: SEEDS}, (_, n) => {
    const r = 0.1 + Math.sqrt((n + 0.5) / SEEDS) * 1.02, a = n * 2.39996 + hash(n) * 0.7;
    return [origin[0] + Math.cos(a) * r * 0.75 * (0.7 + hash(n + 1) * 0.6), origin[1] * (1 - r) + Math.sin(a) * r];
  });
  const lists = seeds.map(() => []);
  for (const triangle of triangulate(form, 0.022)) {
    const x = (triangle[0][0] + triangle[1][0] + triangle[2][0]) / 3, y = (triangle[0][1] + triangle[1][1] + triangle[2][1]) / 3;
    const wx = x + Math.sin(y * 19) * 0.028 + Math.sin(y * 47 + x * 13) * 0.012, wy = y + Math.sin(x * 23) * 0.026 + Math.sin(x * 41 - y * 17) * 0.012;
    let best = 0, least = 1e9;
    seeds.forEach(([sx, sy], n) => { const away = (wx - sx) ** 2 + (wy - sy) ** 2; if (away < least) { least = away; best = n; } });
    lists[best].push(triangle);
  }
  const group = new THREE.Group();
  const lines = new Map();
  const pieces = lists.filter((list) => list.length).map((list, n) => {
    const parts = new Parts();
    const edges = addShell(parts, form, list, {marks: true});
    for (const [a, b] of edges) {
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      if (distanceOf(form, mx, my) < -0.014) lines.set(`${Math.round(mx * 4000)},${Math.round(my * 4000)}`, [a, b, Math.hypot(mx - origin[0], my - origin[1])]);
    }
    let cx = 0, cy = 0;
    for (const [p, q, r] of list) { cx += p[0] + q[0] + r[0]; cy += p[1] + q[1] + r[1]; }
    cx /= list.length * 3;
    cy /= list.length * 3;
    const cz = form.high(cx, cy);
    const geometry = parts.geometry();
    const positions = geometry.attributes.position;
    for (let k = 0; k < positions.count; k += 1) positions.setXYZ(k, positions.getX(k) - cx, positions.getY(k) - cy, positions.getZ(k) - cz);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, looks.materials.lacquer);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    const out = V(cx - origin[0] * 0.5, cy - origin[1] * 0.5, 0.45 + hash(n + 9) * 0.7).normalize().multiplyScalar(0.55 + hash(n + 4) * 0.85);
    return {mesh, home: V(cx, cy, cz), out, axis: V(hash(n) - 0.5, hash(n + 1) - 0.5, (hash(n + 2) - 0.5) * 0.5).normalize(), spin: 0.7 + hash(n + 3) * 1.4, away: Math.hypot(cx - origin[0], cy - origin[1])};
  });
  [...pieces].sort((a, b) => a.away - b.away).forEach((piece, rank) => { piece.rank = rank / pieces.length; });

  // the line of light that runs through the lacquer before it breaks: thin, uneven, branching from one point off the middle
  const ordered = [...lines.values()].sort((a, b) => a[2] - b[2]);
  const strip = [];
  for (const [a, b, away] of ordered) {
    const dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy) || 1;
    const wide = 0.0085 * Math.max(0.3, 1 - away * 0.6);
    const nx = -dy / long * wide, ny = dx / long * wide, ex = dx / long * wide * 0.7, ey = dy / long * wide * 0.7;
    const corner = (x, y) => [x, y, form.high(x, y) + 0.007];
    const one = corner(a[0] - ex + nx, a[1] - ey + ny), two = corner(a[0] - ex - nx, a[1] - ey - ny), three = corner(b[0] + ex - nx, b[1] + ey - ny), four = corner(b[0] + ex + nx, b[1] + ey + ny);
    strip.push(...one, ...two, ...three, ...one, ...three, ...four);
  }
  const crackGeometry = new THREE.BufferGeometry();
  crackGeometry.setAttribute("position", new THREE.Float32BufferAttribute(strip, 3));
  const crackLight = new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 2.3, 1.1), side: THREE.DoubleSide});
  const crack = new THREE.Mesh(crackGeometry, crackLight);
  crack.scale.setScalar(SIZE);
  crack.frustumCulled = false;
  group.add(crack);

  // the light in it
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 2.2, SIZE * 3), new THREE.ShaderMaterial({
    uniforms: {shine: {value: 0}, time: {value: 0}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float shine, time; varying vec2 vAt;
      void main() {
        float r = length(vAt);
        float rays = 0.8 + 0.2 * sin(atan(vAt.y, vAt.x + 1e-5) * 11.0 + time * 1.7) * sin(atan(vAt.y, vAt.x + 1e-5) * 7.0 - time);
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * pow(clamp(1.0 - r, 0.0, 1.0), 1.6) * rays * shine, 1.0);
      }`,
  }));
  glow.position.z = -0.8;
  group.add(glow);

  // the storm: thin crumpled leaf, birds of paper, moths
  const leafShape = new THREE.PlaneGeometry(0.42, 0.3, 4, 3);
  const leafSpots = leafShape.attributes.position;
  for (let n = 0; n < leafSpots.count; n += 1) leafSpots.setXYZ(n, leafSpots.getX(n) * (0.7 + hash(n) * 0.6), leafSpots.getY(n) * (0.6 + hash(n + 1) * 0.8), (hash(n + 2) - 0.5) * 0.09);
  leafShape.computeVertexNormals();
  const leafGold = looks.gold.clone();
  leafGold.side = THREE.DoubleSide;
  leafGold.emissive = new THREE.Color(0x3a2200);
  const leaves = new THREE.InstancedMesh(leafShape, leafGold, LEAVES);
  const [birdBody, birdWing] = paperBirdGeometry();
  const paper = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide, flatShading: true, emissive: 0x241c24});
  const bodies = new THREE.InstancedMesh(birdBody, paper, BIRDS), birdWings = new THREE.InstancedMesh(birdWing, paper, BIRDS * 2);
  const mothBodies = new THREE.InstancedMesh(mothBodyGeometry(), new THREE.MeshStandardMaterial({color: 0x9a7c60, roughness: 0.95}), MOTHS);
  const mothWings = new THREE.InstancedMesh(mothWingGeometry(), mothWingMaterial("#f0e8e0"), MOTHS * 2);
  const hues = [0x2ad0c0, 0xffa020, 0x9a50ff, 0xff4a80, 0x50a0ff, 0xc8e040, 0xffffff];
  const colour = new THREE.Color();
  for (let n = 0; n < BIRDS; n += 1) {
    bodies.setColorAt(n, colour.set(hues[n % hues.length]));
    for (const k of [0, 1]) birdWings.setColorAt(n * 2 + k, colour);
  }
  for (let n = 0; n < MOTHS; n += 1) for (const k of [0, 1]) mothWings.setColorAt(n * 2 + k, colour.set(hues[(n + 3) % hues.length]));
  for (const flying of [leaves, bodies, birdWings, mothBodies, mothWings]) { flying.frustumCulled = false; group.add(flying); }
  const shafts = buildShafts([{at: [-12, 20, 8], to: [0, 0, 0], wide: 4, colour: 0xd8e0ff, shine: 0.12}, {at: [14, 18, -6], to: [2, -4, 0], wide: 4, colour: 0x8a5cff, shine: 0.14}]);
  const dust = buildMotes(1600, [44, 26, 30], {size: 0.05, shine: 0.5});
  dust.position.y = -13;
  group.add(shafts, dust);

  const one = new THREE.Object3D(), wing = new THREE.Object3D(), matrix = new THREE.Matrix4();
  // where flying thing `n` is, `age` seconds after it left the mask
  const flight = (n, age, into) => {
    const up = hash(n + 0.2) * 2 - 1, a = hash(n + 0.4) * Math.PI * 2, flat = Math.sqrt(1 - up * up);
    const reach = (4 + hash(n + 0.6) * 12) * (1 - Math.exp(-age * 1.1));
    const swirl = a + age * (0.5 + hash(n + 0.8) * 0.7);
    return into.set(Math.cos(swirl) * flat * reach * 1.15, up * reach * 0.75 + Math.sin(age * 2 + n) * 0.25, Math.abs(Math.sin(swirl)) * flat * reach * 0.85 + reach * 0.2 + 0.8);
  };

  function camera(u) {
    const at = V(origin[0] * SIZE, origin[1] * SIZE, form.high(...origin) * SIZE);
    if (u < 0.22) return {eye: V(at.x - 1.8 + u * 5, at.y - 0.8, at.z + 7.4 - u * 5), aim: at, fov: 34};
    if (u < 0.45) return {eye: V(-3 + (u - 0.22) * 9, -0.6, 19 - (u - 0.22) * 8), aim: V(0, 0, 0), fov: 44};
    if (u < 0.6) return {eye: V(16 - (u - 0.45) * 14, 3, 10 + (u - 0.45) * 22), aim: V(0, 0.4, 3), fov: 52};
    if (u < 0.73) return {eye: V(-4 + (u - 0.6) * 22, -10, 12.5), aim: V(0, 1.6, 3.5), fov: 58, roll: (u - 0.66) * 1.4};
    return {eye: V(0.8 - (u - 0.73) * 3, 0.5, 20 - smooth(0.73, 1, u) * 7), aim: V(0, 0, 0), fov: 40};
  }

  return {
    group,
    look: {sky: [0x10142a, 0x34284e, 0x2c101c], fog: 0x34284e, density: 0.008, hemi: [0x98a0e0, 0x6a1c28, 0.7], key: [0xfff0dc, 3.2, [-11, -2, 10]], rim: [0x46ffc2, 2.2, [13, 7, -4]]},
    draw(u, ctx, {from, to, beats}) {
      const t = ctx.t, long = to - from;
      // the moments of the program, each on a beat
      const beatAt = (share) => beats.reduce((best, beat) => (Math.abs(beat - (from + share * long)) < Math.abs(best - (from + share * long)) ? beat : best), from + share * long);
      crack.geometry.setDrawRange(0, Math.floor(smooth(0.01, 0.23, u) * ordered.length) * 6);
      let openSum = 0;
      for (const piece of pieces) {
        const off = beatAt(0.23 + piece.rank * 0.24), home = beatAt(0.95 - piece.rank * 0.2);
        const gone = smooth(off, off + 0.55, t), back = smooth(home - 0.28, home, t);
        const open = gone * (1 - back);
        openSum += open;
        const drift = Math.sin(t * 1.3 + piece.spin * 7) * 0.05 * open;
        piece.mesh.position.copy(piece.home).addScaledVector(piece.out, open + drift + gone * (1 - back) * clamp((t - off) / 6) * 0.35).multiplyScalar(SIZE);
        piece.mesh.quaternion.setFromAxisAngle(piece.axis, piece.spin * open);
        piece.mesh.scale.setScalar(SIZE);
      }
      openSum /= pieces.length;
      const shut = smooth(beatAt(0.95), beatAt(0.95) + 0.1, t);
      crack.visible = shut < 0.5 && openSum < 0.04;
      glow.material.uniforms.shine.value = Math.max(smooth(0.04, 0.23, u) * 0.5, openSum * 1.9) * (1 - shut) * (1 + ctx.beat * 0.4);
      glow.material.uniforms.time.value = t;
      const burst = beatAt(0.36), recall = beatAt(0.76), inside = beatAt(0.92);
      const place = (n, lag) => {
        const age = t - burst - lag;
        if (age <= 0) return 0;
        flight(n, age, one.position);
        const home = smooth(recall + hash(n + 2.2) * (inside - recall) * 0.5, inside, t);
        one.position.lerp(V(0, 0.3, 0.2), home);
        return smooth(0, 0.25, age) * (1 - smooth(inside - 0.2, inside, t));
      };
      for (let n = 0; n < LEAVES; n += 1) {
        const size = place(n, hash(n + 3) * 1.6);
        one.rotation.set(t * (1 + hash(n) * 3) + n, t * (0.6 + hash(n + 1) * 2), n);
        one.scale.setScalar(size * (0.5 + hash(n + 5) * 1.1));
        one.updateMatrix();
        leaves.setMatrixAt(n, one.matrix);
      }
      for (const [count, trunk, wings, seed, big, pace] of [[BIRDS, bodies, birdWings, 5000, 0.85, 9], [MOTHS, mothBodies, mothWings, 9000, 0.75, 17]]) {
        for (let n = 0; n < count; n += 1) {
          const lag = 0.1 + hash(n + seed) * 1.2;
          const ahead = V();
          flight(n + seed, Math.max(0, t + 0.08 - burst - lag), ahead);
          const size = place(n + seed, lag);
          // it looks where it flies
          const home = t > recall;
          if (home) ahead.set(0, 0.3, 0.2);
          one.lookAt(ahead);
          one.scale.setScalar(size * big * (0.7 + hash(n + 1) * 0.6));
          one.updateMatrix();
          trunk.setMatrixAt(n, one.matrix);
          const flap = Math.sin(t * (pace + hash(n + 2) * 4) + n) * 0.85;
          for (const side of [1, -1]) {
            wing.position.set(0, 0, 0);
            wing.rotation.set(0, 0, (flap * 0.65 + 0.5) * side);
            wing.scale.set(side, 1, 1);
            wing.updateMatrix();
            wings.setMatrixAt(n * 2 + (side > 0 ? 0 : 1), matrix.multiplyMatrices(one.matrix, wing.matrix));
          }
        }
        trunk.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
      }
      leaves.instanceMatrix.needsUpdate = true;
      shafts.userData.update(t);
      dust.userData.update(t);
      return {...camera(u), near: 0.2, far: 500};
    },
  };
}
