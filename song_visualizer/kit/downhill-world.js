// The hill of the effect `downhill` as it is seen: the ground of each land, the road ribbon, the bumps on the kicks, the posts that jump out
// of the ground as an equalizer, the washing lines whose shirts kick to their bands, everything that stands beside the road, the far mountains
// and the sky.
import * as THREE from "three";
import {groundAt, HALF_ROAD, LANDS} from "./downhill-course.js";
import {buildStock} from "./downhill-houses.js";
import {ball, bar, box, buildBin, can, lamp, matte, picture, ring, tube} from "./pinball-shapes.js";
import {asphalt} from "./downhill-skins.js";
import {clamp, mix, smooth} from "./song.js";

// each land: its ground near and far, its road, the sky above and at the edge, the sun's colour and height, the haze
export const LOOKS = [
  {near: 0x86a83c, far: 0x5a7a34, verge: 0xc8a878, road: 0xb89478, top: 0x3f8fe0, edge: 0xffe4c0, sun: 0xffd2a0, high: 0.42, haze: 0xf0d8c0},        // town, morning
  {near: 0xe2b23a, far: 0xb8862c, verge: 0xd8b070, road: 0x8a7a6e, top: 0x2a7ae8, edge: 0xcfeaff, sun: 0xfff2d8, high: 0.95, haze: 0xd8e8f4},        // fields, noon
  {near: 0xeef4ff, far: 0x94b0e8, verge: 0xffffff, road: 0x6a7488, top: 0x1450b8, edge: 0x88b8f4, sun: 0xfff0e0, high: 0.6, haze: 0x9cbcec},         // snow
  {near: 0x9aa84a, far: 0xc89058, verge: 0xe8c890, road: 0x9a7a70, top: 0x3a58b8, edge: 0xffa45a, sun: 0xff9a50, high: 0.24, haze: 0xf0a878},         // coast, evening
  {near: 0x3a5a6a, far: 0x243a58, verge: 0x8a7a80, road: 0x5a5470, top: 0x14245a, edge: 0x8a62a8, sun: 0x9ab8ff, high: 0.5, haze: 0x4a4478},          // city of lamps
  {near: 0xf0d49a, far: 0xe0b878, verge: 0xf6e2b0, road: 0xd8b884, top: 0x4a88d8, edge: 0xffc890, sun: 0xffc488, high: 0.3, haze: 0xf4cca8},          // the beach
];
const WALLS = [[0xf4b87a, 0xf2d8a0, 0xe88a68, 0xf6ecd8, 0xd86a50, 0xeac060], [0xf2e2b8, 0xe8a860, 0xf6f0e0, 0xd87858], [0xa86a44, 0x8a5a3c, 0xc88a5a, 0xf0e8dc],
               [0xffffff, 0xf6d0a0, 0x9ad0d8, 0xf0a090, 0xf8e8c0], [0x5a6a98, 0x8a5a80, 0x3f7080, 0xa87050, 0x6a5a90], [0x7ac8d0, 0xf6ecd8, 0xf0a060]];
const BANDS = 64;
const POST_STEP = 6.5;

// a ribbon along the road between two offsets; `shade(s, off)` gives its colour
function ribbon(course, from, to, offs, lift, shade, material, uvOf = (off, s) => [off / 4, s / 4], skip = []) {
  const spots = [];
  const tints = [];
  const uvs = [];
  const index = [];
  const colour = new THREE.Color();
  const point = new THREE.Vector3();
  let row = 0;
  for (let s = from; s <= to + 0.01; s += 2, row += 1) {
    const here = course.read(s);
    for (const off of offs) {
      point.copy(here.pos).addScaledVector(here.side, off);
      point.y += lift(s, off);
      spots.push(point.x, point.y, point.z);
      colour.set(shade(s, off, here.land));
      tints.push(colour.r, colour.g, colour.b);
      uvs.push(...uvOf(off, s));
    }
    if (row === 0 || skip.some(([a, b]) => s > a && s - 2 < b)) continue;
    for (let n = 0; n < offs.length - 1; n += 1) {
      const a = (row - 1) * offs.length + n;
      const b = row * offs.length + n;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(tints, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

// `open`: pieces of road [from, to] with nothing hung over them
// `bare`: pieces of road with no marker posts (stairs, market, roofs, ski jump)
// `unpaved`: pieces of road with no ribbon of their own (the roofs)
export function buildWorld(course, song, random, open = [], bare = [], unpaved = []) {
  const group = new THREE.Group();
  const end = course.length + 120;
  const noise = (s, off) => Math.sin(s * 0.13 + off * 0.31) * Math.sin(s * 0.071 - off * 0.23);
  const landColour = new THREE.Color();
  const mixed = new THREE.Color();
  // the colour of the ground: the land's own, shading into the next over 24 m
  const groundColour = (s, off) => {
    const far = smooth(8, 34, Math.abs(off));
    landColour.set(0x000000);
    let total = 0;
    for (let land = 0; land < LANDS.length; land += 1) {
      const from = land ? course.landFrom[land] : -1e9;
      const to = course.landFrom[land + 1] ?? 1e9;
      const share = smooth(from - 12, from + 12, s) * (1 - smooth(to - 12, to + 12, s));
      if (share <= 0) continue;
      mixed.set(LOOKS[land].near).lerp(new THREE.Color(LOOKS[land].far), far);
      if (Math.abs(off) < HALF_ROAD + 2) mixed.set(LOOKS[land].verge);
      // the sand is dark and wet where the sea meets it
      if (land === 5 && off < -8) mixed.set(0x9a7c58);
      landColour.r += mixed.r * share; landColour.g += mixed.g * share; landColour.b += mixed.b * share;
      total += share;
    }
    return landColour.multiplyScalar((1 + noise(s, off) * 0.16) / (total || 1));
  };

  // 1. Ground and road, in pieces of 160 m so only what is near is drawn
  const soft = picture(256, 256, (pen) => {
    pen.fillStyle = "#f2f2f2"; pen.fillRect(0, 0, 256, 256);
    for (let number = 0; number < 900; number += 1) {
      pen.fillStyle = random() < 0.5 ? `rgba(255,255,255,${random() * 0.5})` : `rgba(120,110,100,${random() * 0.18})`;
      pen.beginPath(); pen.ellipse(random() * 256, random() * 256, 1 + random() * 5, 1 + random() * 3, random() * 3, 0, 7); pen.fill();
    }
  }, {isRepeated: true});
  const groundPaint = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.95, map: soft, side: THREE.DoubleSide});
  const worn = asphalt();
  const roadPaint = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.8, map: worn.map, normalMap: worn.normalMap, side: THREE.DoubleSide});
  // at night the road is wet: it mirrors the sky and catches the lamps in a long shine
  const wetPaint = roadPaint.clone();
  Object.assign(wetPaint, {roughness: 0.16, metalness: 0.45, envMapIntensity: 2.2});
  const linePaint = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.6, side: THREE.DoubleSide});
  const OFFS = [-95, -68, -46, -30, -20, -13, -8.5, -5.6, -HALF_ROAD, HALF_ROAD, 5.6, 8.5, 13, 20, 30, 46, 68, 95];
  const chunks = [];
  for (let from = course.first; from < end; from += 160) {
    const own = new THREE.Group();
    // the outer edges hang far down, so far ground reads as a hillside, never as a slab in the sky
    own.add(ribbon(course, from, from + 160, OFFS, (s, off) => groundAt(s, off) - (Math.abs(off) > 80 && !(off < 0 && s > course.landFrom[5] - 320) ? 70 : 0), groundColour, groundPaint));
    own.add(ribbon(course, from, from + 160, [-HALF_ROAD, -2.4, 0, 2.4, HALF_ROAD], (s, off) => 0.02 + (off === 0 ? 0.04 : 0), (s, off, land) => mixed.set(LOOKS[land].road).multiplyScalar(1.25 + noise(s * 3, off) * 0.14),
      course.read(from + 80).land === 4 ? wetPaint : roadPaint, (off, s) => [off / (HALF_ROAD * 2) + 0.5, s / 22], unpaved));
    for (const half of [-1, 1]) own.add(ribbon(course, from, from + 160, [half * (HALF_ROAD - 0.42), half * (HALF_ROAD - 0.22)], () => 0.05, () => 0xfff4dc, linePaint, undefined, unpaved));
    group.add(own);
    chunks.push({own, from});
  }

  // 2. What stands beside the road
  const stock = buildStock();
  const pick = (list) => list[Math.floor(random() * list.length)];
  const houses = [];
  const place = (s, off, kind, {size = 1, colour = null, turn = null, sink = 0.25} = {}) => {
    const here = course.read(s);
    const point = course.spot(s, off, groundAt(s, off) - sink);
    const facing = turn ?? Math.atan2(-here.side.x * Math.sign(off), -here.side.z * Math.sign(off));
    stock.put(kind, {key: Math.floor(s / 160), x: point.x, y: point.y, z: point.z, turn: facing, size, colour});
  };
  // a house stands only where no other piece of road passes close by
  const isClear = (s, off, room) => {
    const at = course.spot(s, off);
    const other = new THREE.Vector3();
    for (let near = s - 90; near <= s + 90; near += 6) {
      course.spot(near, 0, 0, other);
      if (Math.hypot(other.x - at.x, other.z - at.z) < room) return false;
    }
    return true;
  };
  // no house stands in a neat row: each is pushed back or forward, turned its own way, small or tall, some up on a bank
  const row = (s, off, kinds, land) => {
    if (s > course.landFrom[5] - 170) return;               // nothing built stands behind the beach
    const size = 0.72 + random() ** 2 * 0.65;
    const out = off + Math.sign(off) * (random() * random() * 7 - 0.6);
    if (!isClear(s, out, Math.abs(out) - 1.2)) return;
    const kind = pick(kinds);
    const here = course.read(s);
    const facing = Math.atan2(-here.side.x * Math.sign(out), -here.side.z * Math.sign(out)) + (random() - 0.5) * 1.3;
    place(s, out, kind, {size, colour: pick(WALLS[land]), turn: facing, sink: 0.6 - (random() < 0.25 ? 1.6 : 0)});
    houses.push({s, off: out, kind});
  };
  for (let s = -40; s < end - 60; s += 4) {
    const land = course.read(s).land;
    const step = Math.round((s + 40) / 4);
    for (const half of [-1, 1]) {
      const at = () => s + random() * 2.5;
      if (land === 0) {
        if (step % 2 === 0 && random() < 0.8) row(at(), half * (10.5 + random() * 2), ["narrow", "narrow", "arcade", "tower"], 0);
        if (step % 2 === 1 && random() < 0.6) row(at(), half * (19 + random() * 9), ["narrow", "tower", "arcade"], 0);
        if (random() < 0.3) place(at(), half * (7 + random() * 1.5), pick(["cypress", "olive", "stall"]), {size: 0.8 + random() * 0.3});
        if (random() < 0.4) place(at(), half * (30 + random() * 30), pick(["cypress", "olive"]), {size: 1 + random() * 0.8});
      } else if (land === 1) {
        for (let number = 0; number < 4; number += 1) place(at(), half * (6 + random() * 24), "wheat", {size: 0.9 + random() * 0.6, turn: random() * 7});
        if (random() < 0.35) for (let number = 0; number < 4; number += 1) place(s, half * (26 + number * 2.6), "vine", {turn: course.read(s).heading});
        if (random() < 0.16) place(at(), half * (7 + random() * 30), pick(["olive", "cypress", "cypress"]), {size: 1 + random() * 0.6});
        if (step % 14 === 0 && random() < 0.7) row(at(), half * (14 + random() * 8), ["arcade", "tower"], 1);
      } else if (land === 2) {
        if (random() < 0.8) place(at(), half * (7 + random() * 16), "pine", {size: 0.7 + random() * 0.8, turn: random() * 7});
        if (random() < 0.6) place(at(), half * (24 + random() * 36), "pine", {size: 1 + random(), turn: random() * 7});
        if (random() < 0.12) place(at(), half * (6.5 + random() * 3), "rock", {size: 0.8 + random(), turn: random() * 7});
        if (step % 6 === 0 && random() < 0.55) row(at(), half * (12 + random() * 4), ["chalet"], 2);
      } else if (land === 3) {
        if (half < 0 && step % 2 === 0 && random() < 0.8) row(at(), half * (10.5 + random() * 6), ["coast", "coast", "narrow"], 3);
        if (random() < 0.3) place(at(), half * (6 + random() * 5), pick(["cypress", "olive", "rock"]), {size: 0.7 + random() * 0.5, turn: random() * 7});
        if (half > 0 && random() < 0.3) place(at(), half * (10 + random() * 20), pick(["rock", "olive"]), {size: 0.6 + random() * 1.4, turn: random() * 7});
      } else if (land === 4) {
        if (step % 2 === 0 && random() < 0.92) row(at(), half * (10 + random() * 2), ["night", "night", "arcade", "tower"], 4);
        if (step % 2 === 1 && random() < 0.8) row(at(), half * (20 + random() * 12), ["night", "tower"], 4);
        if (step % 3 === 0) place(s, half * (HALF_ROAD + 1.6), "lamppost", {sink: 0.05});
        if (random() < 0.2) place(at(), half * (7 + random() * 2), "stall", {size: 0.8});
      } else if (random() < 0.12) {
        place(at(), half * (9 + random() * 30), "rock", {size: 0.5 + random(), turn: random() * 7});
      }
    }
  }
  stock.finish();
  group.add(stock);

  // 3. The bumps of the kicks: a low rounded ridge across the road where the car is on each strong kick
  const kicks = song.pickHits(song.kicks, 0.34, 0.3).filter(({t}) => t < song.seconds - 9 && !unpaved.some(([a, b]) => course.wayAt(t) + 1.1 > a && course.wayAt(t) + 1.1 < b));
  const bumpShape = can(0.14, 0.14, HALF_ROAD * 1.9, 12).rotateZ(Math.PI / 2);
  const bumps = new THREE.InstancedMesh(bumpShape, matte(0x7a6466, {roughness: 0.85}), kicks.length);
  const holder = new THREE.Object3D();
  kicks.forEach(({t, s: power}, number) => {
    const at = course.wayAt(t) + 1.1;
    const here = course.read(at);
    holder.position.copy(here.pos);
    holder.rotation.set(0, -here.heading, 0);
    holder.scale.set(1, 0.3 + power * 0.35, 1);
    holder.updateMatrix();
    bumps.setMatrixAt(number, holder.matrix);
  });
  bumps.receiveShadow = true;
  bumps.computeBoundingSphere();
  group.add(bumps);

  // 4. The equalizer: barrier posts that jump out of the ground as high as their band
  const postSpots = [];
  for (let s = -30, number = 0; s < end - 60; s += POST_STEP, number += 1) {
    for (const half of [-1, 1]) if (!bare.some(([from, to]) => s > from && s < to)) postSpots.push({s, at: course.spot(s, half * (HALF_ROAD + 0.75)), band: ((number + (half > 0 ? 32 : 0)) % BANDS) / (BANDS - 1), heading: course.read(s).heading});
  }
  // square marker posts of the roadside, banded white and dark, each with a flat lit reflector on top
  const bands = picture(64, 256, (pen) => {
    pen.fillStyle = "#f6f2ea"; pen.fillRect(0, 0, 64, 256);
    pen.fillStyle = "#3a3038"; for (let y = 8; y < 256; y += 64) pen.fillRect(0, y, 64, 20);
    for (let number = 0; number < 120; number += 1) { pen.fillStyle = `rgba(120,95,70,${random() * 0.6})`; pen.fillRect(random() * 64, 150 + random() * 106, 2 + random() * 5, 2 + random() * 6); }
  });
  const postShape = new THREE.BoxGeometry(0.2, 1, 0.12).translate(0, 0.5, 0);
  const posts = new THREE.InstancedMesh(postShape, new THREE.MeshStandardMaterial({roughness: 0.55, map: bands}), postSpots.length);
  const tops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.2, 0.18).rotateX(0.25), new THREE.MeshBasicMaterial(), postSpots.length);
  const tints = postSpots.map(({band}) => new THREE.Color().setHSL(0.56 - band * 0.62 < 0 ? 1.56 - band * 0.62 : 0.56 - band * 0.62, 0.9, 0.52));
  const white = new THREE.Color(1, 1, 1);
  postSpots.forEach((spot, number) => { posts.setColorAt(number, white); tops.setColorAt(number, tints[number]); });
  posts.frustumCulled = tops.frustumCulled = false;
  posts.castShadow = true;
  group.add(posts, tops);

  // 5. Washing lines over the lane, every 46 m in the town, the coast and the city: shirts that kick by their bands
  const lineSpots = [];
  for (let s = 24; s < end - 80; s += 46) if ([0, 3, 4].includes(course.read(s).land) && !open.some(([from, to]) => s > from && s < to)) lineSpots.push(s);
  const shirtShape = new THREE.Shape([[-0.3, 0], [0.3, 0], [0.62, -0.28], [0.46, -0.48], [0.3, -0.36], [0.33, -1.0], [-0.33, -1.0], [-0.3, -0.36], [-0.46, -0.48], [-0.62, -0.28]].map(([x, y]) => new THREE.Vector2(x, y)));
  const SHIRTS = 9;
  const shirts = new THREE.InstancedMesh(new THREE.ShapeGeometry(shirtShape), new THREE.MeshStandardMaterial({side: THREE.DoubleSide, roughness: 0.8, emissive: 0x221100}), lineSpots.length * SHIRTS);
  const shirtList = [];
  const lines = buildBin();
  const cord = matte(0xf4ead0);
  const pole = matte(0x6a4a30);
  for (const s of lineSpots) {
    const here = course.read(s);
    const [left, right] = [-1, 1].map((half) => course.spot(s, half * 5.6, 0));
    for (const foot of [left, right]) lines.add(bar([foot.x, foot.y - 0.5, foot.z], [foot.x, foot.y + 6.9, foot.z], 0.09, 8), pole);
    const middle = left.clone().lerp(right, 0.5);
    lines.add(tube([[left.x, left.y + 6.8, left.z], [middle.x, middle.y + 6.0, middle.z], [right.x, right.y + 6.8, right.z]], 0.025, {sides: 5, steps: 30}), cord);
    for (let number = 0; number < SHIRTS; number += 1) {
      const u = (number + 0.7) / (SHIRTS + 0.4);
      const spot = left.clone().lerp(right, u);
      spot.y += 6.8 - 0.8 * 4 * u * (1 - u);
      shirtList.push({spot, heading: here.heading, band: (number / (SHIRTS - 1)) * 0.9, size: 0.85 + random() * 0.35});
      shirts.setColorAt(shirtList.length - 1, new THREE.Color([0xe8343a, 0xffffff, 0x2a78d8, 0xf6c41a, 0x2aa86a, 0xf078a8][Math.floor(random() * 6)]));
    }
  }
  const strung = lines.finish(new THREE.Group());
  group.add(strung);
  shirts.frustumCulled = false;
  shirts.castShadow = true;
  group.add(shirts);

  // 6. The sea beside the beach: swell and lines of foam that roll in to the sand
  const sea = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {t: {value: 0}},
    vertexShader: "uniform float t; varying vec2 at; void main() { at = uv; vec3 p = position; p.y += (sin(uv.x * 0.45 - t * 2.3 + uv.y * 0.11) * 0.28 + sin(uv.x * 0.17 + uv.y * 0.23 - t * 1.4) * 0.35) * smoothstep(0.0, 9.0, uv.x); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
    fragmentShader: `uniform float t; varying vec2 at;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float away = at.x, along = at.y;
        float rough = soft(vec2(away * 0.9 - t * 1.6, along * 0.5)) * 0.6 + soft(vec2(away * 2.7 - t * 2.0, along * 1.6)) * 0.4;
        float roll = fract((away + sin(along * 0.13) * 2.0 + sin(along * 0.051) * 3.0) / 9.0 + t * 0.34);
        float crest = smoothstep(0.78, 0.97, roll) * smoothstep(0.3, 0.6, rough) * (1.0 - smoothstep(30.0, 90.0, away));
        float shore = smoothstep(2.6 + sin(t * 1.7 + along * 0.2) * 1.2, 0.2, away) * smoothstep(0.25, 0.55, rough);
        vec3 water = mix(vec3(0.05, 0.42, 0.46), vec3(0.01, 0.13, 0.3), smoothstep(2.0, 40.0, away));
        water += vec3(0.5, 0.35, 0.25) * pow(soft(vec2(away * 3.1, along * 2.3) + t * 3.0), 9.0) * 2.5;
        water += vec3(0.1, 0.12, 0.14) * (rough - 0.5);
        gl_FragColor = vec4(mix(water, vec3(0.93, 0.97, 1.0), clamp(crest + shore, 0.0, 1.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const shore = ribbon(course, course.landFrom[5] - 40, Math.min(course.length + 110, end), [-200, -110, -70, -45, -34, -27, -22, -18, -15, -12.5, -10.4],
    () => -1.25, () => 0xffffff, sea, (off, s) => [-10.4 - off, s]);
  group.add(shore);

  // `s` is where the car is, `sight` the line from the lens to the car as [eye, middle]: no post stands up in it
  const line = new THREE.Line3();
  const full = new THREE.Line3();
  const near = new THREE.Vector3();
  const spare = new THREE.Vector3();
  const shrunk = new THREE.Matrix4();
  // `isOpen`: a view that looks along the road from far off or from beside it takes the washing lines down
  group.show = (t, s, sight, isOpen = false) => {
    strung.visible = shirts.visible = !isOpen;
    sea.uniforms.t.value = t;
    line.set(sight[0].clone().setY(0), sight[1].clone().setY(0));
    for (const {own, from} of chunks) own.visible = from + 160 > s - 160 && from < s + 280;
    // a tree or a house on the line from the lens to the car, or round the lens, shrinks into the ground until the line is past it
    for (const piece of stock.children) {
      const from = piece.userData.key * 160;
      piece.visible = from + 160 > s - 160 && from < s + 340;
      if (!piece.visible) continue;
      for (const mesh of piece.children) {
        const {reach, top, homes} = mesh.userData;
        homes.forEach((home, number) => {
          const at = home.elements;
          const size = Math.hypot(at[0], at[1], at[2]);
          near.set(at[12], 0, at[14]);
          const share = line.closestPointToPointParameter(near, true);
          const gap = line.at(share, spare).distanceTo(near) - Math.min(4.5, reach * size) * 0.85 - 1.1;
          // the line of sight passes over a low thing: it may stay
          const over = sight[0].y + (sight[1].y - sight[0].y) * share - (at[13] + top * size);
          const free = over > 0.8 ? 1 : smooth(0, 1.6, gap);
          shrunk.copy(home);
          if (free < 1) shrunk.scale(spare.setScalar(Math.max(0.001, free)));
          mesh.setMatrixAt(number, shrunk);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    const bands = song.bandsAt(t);
    const readBand = (share) => bands[Math.floor(share * (bands.length - 1))];
    postSpots.forEach((spot, number) => {
      // a post far off stands at its lowest, set here too, so a frame never depends on the frame drawn before it
      const level = spot.s < s - 140 || spot.s > s + 200 ? 0 : readBand(spot.band) ** 1.5;
      // a post between the lens and the car sinks into the ground
      const free = smooth(1.2, 2.8, line.closestPointToPoint(near.copy(spot.at).setY(0), true, new THREE.Vector3()).distanceTo(near));
      const high = 0.02 + (0.23 + level * 2.6 * smooth(160, 40, Math.abs(spot.s - s))) * free;
      holder.position.copy(spot.at);
      holder.position.y -= 0.1;
      holder.rotation.set(0, -spot.heading, 0);
      holder.scale.set(1, high, 1);
      holder.updateMatrix();
      posts.setMatrixAt(number, holder.matrix);
      holder.position.y += high;
      holder.scale.setScalar((0.7 + level * 0.6) * free);
      holder.updateMatrix();
      tops.setMatrixAt(number, holder.matrix);
    });
    posts.instanceMatrix.needsUpdate = tops.instanceMatrix.needsUpdate = true;
    shirtList.forEach(({spot, heading, band, size}, number) => {
      const level = readBand(band) ** 1.3;
      holder.position.copy(spot);
      // a shirt near the lens or between it and the car flies up out of the way
      full.set(sight[0], sight[1]).closestPointToPoint(spot, true, near);
      holder.position.y += level * 0.35 + (1 - smooth(1.8, 4.2, near.distanceTo(spot))) * 4.5;
      holder.rotation.set(-level * 1.5 * (0.6 + 0.4 * Math.sin(t * 9 + number)), -heading, Math.sin(t * 6 + number) * 0.14);
      holder.scale.setScalar(size);
      holder.updateMatrix();
      shirts.setMatrixAt(number, holder.matrix);
    });
    shirts.instanceMatrix.needsUpdate = true;
  };
  group.stock = stock;
  group.houses = houses;
  return group;
}

// The sky with its sun and soft clouds, and two chains of far mountains and the sea below them, all moving with the camera
export function buildSky(random) {
  const uniforms = {top: {value: new THREE.Color()}, edge: {value: new THREE.Color()}, sun: {value: new THREE.Color()}, way: {value: new THREE.Vector3(0, 0.4, -1).normalize()}, t: {value: 0}, night: {value: 0}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: "varying vec3 at; void main() { at = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, edge, sun, way; uniform float t, night; varying vec3 at;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 to = normalize(at);
        float high = clamp(to.y, 0.0, 1.0);
        vec3 colour = mix(edge, top, pow(high, 0.55));
        vec2 flat_ = to.xz / (abs(to.y) + 0.16) * 1.6 + vec2(t * 0.012, 0.0);
        float cloud = smoothstep(0.5, 0.85, soft(flat_) * 0.6 + soft(flat_ * 2.7) * 0.3 + soft(flat_ * 6.0) * 0.1) * smoothstep(0.02, 0.18, to.y) * (1.0 - night * 0.7);
        colour = mix(colour, mix(edge, vec3(1.0), 0.6), cloud * 0.85);
        float near = max(dot(to, way), 0.0);
        colour += sun * (pow(near, 900.0) * 1.3 + pow(near, 24.0) * 0.22);
        colour += vec3(0.9, 0.94, 1.0) * step(0.9965, chance(floor(to.xy * 260.0 + to.z * 91.0))) * night * smoothstep(0.1, 0.4, to.y);
        gl_FragColor = vec4(colour, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  const far = new THREE.Group();
  const chain = (radius, high, low, paint) => {
    const spots = [];
    const tints = [];
    const index = [];
    const COUNT = 160;
    for (let number = 0; number <= COUNT; number += 1) {
      const a = (number / COUNT) * Math.PI * 2;
      const peak = high * (0.45 + 0.3 * Math.sin(a * 5 + radius) + 0.2 * Math.sin(a * 11 + 2) + 0.12 * Math.sin(a * 29));
      spots.push(Math.cos(a) * radius, low, Math.sin(a) * radius, Math.cos(a) * radius, low + peak * 0.7 + 20, Math.sin(a) * radius, Math.cos(a) * radius, low + peak + 20, Math.sin(a) * radius);
      tints.push(0.75, 0.75, 0.75, 1, 1, 1, 1.45, 1.45, 1.5);
      if (number) for (const row of [0, 1]) { const b = number * 3 + row; const c = b - 3; index.push(c, b, c + 1, b, b + 1, c + 1); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(tints, 3));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, paint);
    mesh.frustumCulled = false;
    far.add(mesh);
    return mesh;
  };
  const nearPaint = new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide, fog: false});
  const farPaint = nearPaint.clone();
  chain(1100, 230, -170, farPaint);
  chain(760, 150, -190, nearPaint);
  const sea = new THREE.Mesh(new THREE.RingGeometry(1, 1400, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x2a80b0, roughness: 0.25, metalness: 0.35}));
  sea.position.y = -130;
  far.add(sea);
  return {dome, far, uniforms, nearPaint, farPaint, sea};
}
