// The air and the built things of the effect `wings`: the sky, the clouds it tears through, the arches, the open stone hand, the broken crown it
// sits on, and the ceiling of rules with its turning rings and hanging weights.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildSweep} from "./wings-bird.js";
import {NOISE, buildCopies, buildRock, buildSteel} from "./wings-glsl.js";
import {buildRoughBox, buildShard, buildSlab, roughen} from "./wings-stone.js";
import {buildRandom, clamp} from "./song.js";

export const CEILING = 440;
export const CELL = 64;                   // of the ceiling
const CELLS = [15, 26];                   // of them across and along
export const ROW = 270;                   // from one ruler to the next along the way
export const SIDE = 160;                  // and from the middle of the way

export function buildSky() {
  const uniforms = {zenith: {value: new THREE.Color()}, horizon: {value: new THREE.Color()}, below: {value: new THREE.Color()}, sunColour: {value: new THREE.Color()},
                    cloudColour: {value: new THREE.Color()}, second: {value: new THREE.Color()}, sunWay: {value: new THREE.Vector3(0.1, 0.3, -1).normalize()}, sunSize: {value: 0},
                    stars: {value: 0}, cover: {value: 0.6}, time: {value: 0}, flash: {value: 0}, steep: {value: 1}};
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3800, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE}
      uniform vec3 zenith, horizon, below, sunColour, cloudColour, second, sunWay; uniform float sunSize, stars, cover, time, flash, steep; varying vec3 way;
      float heap(vec3 at) { return fbm3(at * vec3(1.6, 2.8, 1.6) + vec3(time * 0.03, 0.0, time * 0.05)) * 0.68 + fbm3(at * 5.7 - time * 0.04) * 0.32; }
      void main() {
        vec3 d = normalize(way);
        vec3 colour = mix(horizon, zenith, pow(clamp(d.y * steep, 0.0, 1.0), 0.5));      // the steeper, the lower the deep colour comes
        colour = mix(colour, below, smoothstep(0.0, -0.4, d.y));
        float toSun = max(dot(d, sunWay), 0.0);
        colour += sunColour * (pow(toSun, 5.0) * 0.4 + pow(toSun, 50.0) * 0.55 + pow(toSun, 900.0) * 1.0);
        float away = length(d - sunWay);
        if (sunSize > 0.0) {       // a sun as large as a hill, with a darker limb and a corona
          colour = mix(colour, sunColour * (1.25 - 0.45 * smoothstep(0.3, 1.0, away / sunSize) + 0.2 * fbm3(d * 24.0 + time * 0.1)), smoothstep(sunSize, sunSize * 0.96, away));
          colour += sunColour * exp(-max(away - sunSize, 0.0) * 11.0) * 0.4 * step(sunSize, away);
        }
        vec3 at = d / (abs(d.y) + 0.2);
        float cloud = heap(at);
        float thick = smoothstep(1.0 - cover, 1.22 - cover * 0.6, cloud);
        float sunward = clamp((cloud - heap(at + sunWay * 0.14)) * 6.0 + 0.45, 0.0, 1.0);
        vec3 body = mix(cloudColour * 0.35, cloudColour * 1.25 + second * 0.25, sunward);
        colour = mix(colour, body, thick * 0.88 * smoothstep(sunSize * 0.7, sunSize * 1.6 + 0.001, away));
        float lining = smoothstep(1.0 - cover - 0.1, 1.0 - cover + 0.05, cloud) * (1.0 - thick);
        colour += sunColour * lining * (0.08 + pow(toSun, 3.0) * 0.6);
        if (sunSize > 0.1) {       // rays that fan out from the great sun between the clouds
          vec3 across = normalize(cross(sunWay, vec3(0.0, 1.0, 0.0)));
          float turn = atan(dot(d, cross(across, sunWay)), dot(d, across));
          float ray = smoothstep(0.45, 0.85, noise3(vec3(cos(turn), sin(turn), time * 0.02) * 9.0));
          colour += sunColour * ray * exp(-away * 2.2) * smoothstep(sunSize, sunSize * 2.0, away) * 0.42 * (1.0 - thick * 0.7);
        }
        colour += second * pow(max(dot(d, normalize(vec3(-sunWay.x - 0.7, 0.12, -sunWay.z))), 0.0), 4.0) * 0.45 * (1.0 - thick * 0.5);
        if (stars > 0.0) {
          vec3 cell = d * 170.0;
          float one = hash1(floor(cell));
          colour += vec3(0.8, 0.86, 1.0) * stars * step(0.984, one) * smoothstep(0.45, 0.05, length(fract(cell) - 0.5)) * (1.0 - thick) * smoothstep(0.08, 0.45, d.y) * (0.7 + 2.0 * fract(one * 91.0));
        }
        colour += flash * vec3(0.6, 0.75, 1.0) * (0.15 + thick) * smoothstep(0.5, 0.8, noise3(d * 2.6 + floor(time * 9.0)));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  sky.frustumCulled = false;
  sky.renderOrder = -2;
  sky.uniforms = uniforms;

  return sky;
}

// Sheets of cloud with depth and light in them: `spotList` holds {x, y, z, size, tone}. A sheet near the lens fades, and round `bird` the cloud is
// pushed aside and torn
export function buildPuffs(spotList, {stretch = 0.42, strength = 0.8} = {}) {
  const geometry = new THREE.InstancedBufferGeometry();
  const card = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute("position", card.attributes.position);
  geometry.setIndex(card.index);
  geometry.instanceCount = spotList.length;
  const spots = new THREE.InstancedBufferAttribute(new Float32Array(spotList.length * 4), 4);
  const tones = new THREE.InstancedBufferAttribute(new Float32Array(spotList.length * 2), 2);
  spotList.forEach(({x = 0, y = 0, z = 0, size = 1, tone = 1}, number) => {
    spots.setXYZW(number, x, y, z, size);
    tones.setXY(number, tone, number * 0.73);
  });
  geometry.setAttribute("aSpot", spots);
  geometry.setAttribute("aTone", tones);
  const uniforms = {light: {value: new THREE.Color(0.8, 0.85, 0.85)}, shade: {value: new THREE.Color(0.2, 0.25, 0.26)}, haze: {value: new THREE.Color(0.4, 0.45, 0.45)},
                    time: {value: 0}, strength: {value: strength}, stretch: {value: stretch}, bird: {value: new THREE.Vector3(0, -9999, 0)}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute vec4 aSpot; attribute vec2 aTone; uniform float stretch; uniform vec3 bird; varying vec2 vAt; varying float vTone, vSeed, vFar; varying vec3 vWorld;
      void main() {
        vAt = position.xy * 2.0; vTone = aTone.x; vSeed = aTone.y;
        vec3 centre = (modelMatrix * vec4(aSpot.xyz, 1.0)).xyz;
        vec3 off = centre - bird;
        float near_ = exp(-dot(off, off) / 2500.0);
        centre += normalize(off + vec3(0.001)) * near_ * 30.0;
        vec4 seen = viewMatrix * vec4(centre, 1.0);
        vFar = -seen.z / aSpot.w;
        seen.xy += position.xy * aSpot.w * vec2(1.0, stretch);
        vWorld = (inverse(viewMatrix) * seen).xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${NOISE}
      uniform vec3 light, shade, haze, bird; uniform float time, strength; varying vec2 vAt; varying float vTone, vSeed, vFar; varying vec3 vWorld;
      float body(vec3 at) { return fbm3(at) * 0.62 + fbm3(at * 2.9 + 9.0) * 0.38; }
      void main() {
        vec3 at = vec3(vAt * vec2(2.6, 1.7), vSeed + time * 0.07);
        at.xy += (vec2(noise3(at * 1.3 + 4.0), noise3(at * 1.3 + 17.0)) - 0.5) * 0.55;
        float thick = body(at);
        float alpha = smoothstep(0.0, 0.75, 1.0 - length(vAt) - (0.6 - thick) * 1.7) * strength * smoothstep(0.3, 1.3, vFar);
        vec3 torn = vWorld - bird;
        alpha *= 1.0 - 0.85 * smoothstep(26.0, 9.0, length(torn) + (thick - 0.5) * 30.0);
        if (alpha < 0.004) discard;
        float lit = clamp(0.55 + (thick - body(at + vec3(-0.22, 0.3, 0.0))) * 2.0 + vAt.y * 0.4, 0.0, 1.0);
        vec3 colour = mix(shade, light, lit * lit) * vTone;
        gl_FragColor = vec4(mix(colour, haze, smoothstep(3.0, 14.0, vFar)), alpha);
      }`}));
  mesh.frustumCulled = false;
  mesh.uniforms = uniforms;
  mesh.spots = spots;

  return mesh;
}

const paleStone = (random, light = 0.5) => new THREE.Color().setHSL(0.07 + random() * 0.04, 0.07, light + random() * 0.2);

// An arch of wedge stones round a place the bird flies through, on two piers from the ground; `radius` to the inner side
export function buildArch(height, radius, random, material) {
  const list = [];
  const steps = 26;
  for (let number = 0; number <= steps; number += 1) {
    const angle = (number / steps) * Math.PI;
    for (const [out, wide, deep] of [[4.5, 9, 16], [12.5, 6, 11]]) {
      if (out > 10 && random() < 0.35) continue;
      const far = radius + out + (random() - 0.5) * 1.6;
      list.push({x: Math.cos(angle) * far, y: height + Math.sin(angle) * far, z: (random() - 0.5) * 1.8, w: wide, h: (Math.PI * far) / steps * 0.94, d: deep + random() * 2, rz: angle, colour: paleStone(random)});
    }
  }
  for (const side of [-1, 1]) {
    for (let y = -30; y < height - 3; y += 8) {
      list.push({x: side * (radius + 8), y: y + 4, z: (random() - 0.5) * 2, w: 15 + random() * 2 + (y % 40 === 0 ? 4 : 0), h: 7.8, d: 17 + random() * 3, ry: (random() - 0.5) * 0.12, colour: paleStone(random)});
      if (y % 24 === 0) list.push({x: side * (radius + 18), y: y + 4, z: 0, w: 7, h: 20, d: 12, rz: -side * 0.1, colour: paleStone(random)});
    }
  }

  return buildCopies(buildRoughBox(), material, list, {shadow: true});
}

// Carved parts made into one stone
function carve(geometryList, material) {
  const mesh = new THREE.Mesh(mergeGeometries(geometryList.map((geometry) => {
    const sharp = geometry.index ? geometry.toNonIndexed() : geometry;
    sharp.deleteAttribute("uv");
    sharp.clearGroups();
    return sharp;
  })), material);
  mesh.castShadow = mesh.receiveShadow = true;

  return mesh;
}

// A turned body of [radius, height] rings with flutes, its top broken on a slant
function turned(pointList, {around = 40, flute = 0.06, flutes = 16, slant = 0} = {}) {
  const geometry = new THREE.LatheGeometry(pointList.map(([x, y]) => new THREE.Vector2(x, y)), around);
  const spot = geometry.attributes.position;
  const top = pointList.at(-1)[1];
  for (let index = 0; index < spot.count; index += 1) {
    const [x, y, z] = [spot.getX(index), spot.getY(index), spot.getZ(index)];
    const angle = Math.atan2(z, x);
    const crease = 1 - flute * Math.abs(Math.sin(angle * flutes / 2));
    const broken = y > top - 1 ? (x * 0.8 + Math.sin(angle * 5) * 1.3) * slant : 0;
    spot.setXYZ(index, x * crease, y + broken, z * crease);
  }

  return roughen(geometry, 0.16, 0.7);
}

// A broken wall close beside the way, which the bird banks past: tall pieces with arched windows and jagged tops, columns between them, and
// stones that have come loose. `side` is the hand it stands on
export function buildWall(height, side, random, material) {
  const list = [];
  const windowHole = (x, y, w, h) => [[x - w, y], [x - w, y + h], [x - w * 0.6, y + h + w * 0.9], [x, y + h + w * 1.3], [x + w * 0.6, y + h + w * 0.9], [x + w, y + h], [x + w, y]];
  for (let number = 0; number < 5; number += 1) {
    const top = height + 20 + Math.sin(number * 2.3) * 20 + random() * 16;
    const outline = [[-17, -30], [17, -30], [17, top - 22], [11, top - 10], [8, top - 17], [2, top + 6], [-3, top - 8], [-8, top + 1], [-12, top - 19], [-17, top - 14]];
    const holeList = [];
    for (let y = height - 62; y < top - 40; y += 27) for (const x of [-7.5, 7.5]) if (y > -24 && random() < 0.85) holeList.push(windowHole(x, y, 4, 11));
    list.push(buildSlab(outline, 7, {bevel: 0.9, holeList}).rotateY(Math.PI / 2).translate((random() - 0.5) * 3, 0, (number - 2) * 44));
    for (const at of [height - 34, height - 7]) list.push(buildSlab([[-17, 0], [17, 0], [15, 3], [-15, 3]], 10, {bevel: 0.6}).rotateY(Math.PI / 2).translate(-side, at, (number - 2) * 44));
    const high = height + 4 + random() * 26;
    list.push(turned([[5.4, -30], [4.6, -22], [4.2, high - 6], [5.6, high - 4], [5.2, high], [0, high + 0.5]], {slant: 0.9}).translate(-side * 3, 0, (number - 2) * 44 + 22));
  }
  const group = new THREE.Group();
  const shards = [];
  for (let number = 0; number < 40; number += 1) shards.push({x: -side * (4 + random() * 8), y: random() * (height + 20), z: (random() - 0.5) * 220, w: 2 + random() * 5, h: 2 + random() * 4, d: 2 + random() * 5, rx: random() * 3, ry: random() * 3, colour: paleStone(random, 0.4)});
  group.add(carve(list, material), buildCopies(buildShard(31), material, shards));

  return group;
}

// An open stone hand as high as `height`, palm facing +z, four fingers and a thumb with swollen knuckles and nails; the way through leads between
// its middle fingers
export function buildHand(height, random, material) {
  const list = [];
  const palm = height - 66;                       // where the fingers begin; the palm stands below
  list.push(turned([[34, -30], [27, -10], [25, palm - 74], [30, palm - 56]], {around: 48, flute: 0.09, flutes: 14}).scale(1, 1, 0.5).translate(0, 0, -10));
  const hollowed = buildSlab([[-27, palm - 62], [27, palm - 62], [46, palm - 40], [56, palm - 6], [55, palm + 10], [40, palm + 16], [31, palm + 6], [20, palm + 13], [8, palm + 2], [-8, palm + 2], [-20, palm + 13], [-31, palm + 6], [-40, palm + 16], [-55, palm + 10], [-56, palm - 6], [-46, palm - 40]], 20, {bevel: 6});
  list.push(roughen(hollowed, 0.7, 0.2).translate(0, 0, -11));
  for (const side of [-1, 1]) {                     // the two pads of the palm
    list.push(roughen(new THREE.SphereGeometry(1, 24, 16), 0.04, 5).scale(19, 28, 9).rotateZ(side * 0.5).translate(side * 27, palm - 32, -3));
  }
  // A finger: one bent body that narrows, swelling at each joint
  const digit = (from, way, bend, long, thick) => {
    const spot = new THREE.Vector3(...from);
    const direction = new THREE.Vector3(...way).normalize();
    const pointList = [spot.toArray()];
    for (const length of long) {
      spot.addScaledVector(direction, length);
      pointList.push(spot.toArray());
      direction.add(new THREE.Vector3(...bend)).normalize();
    }
    const radius = (share) => {
      const joint = Math.max(...[0.04, 0.44, 0.75].map((at) => Math.exp(-(((share - at) / 0.05) ** 2))));
      const r = thick * 0.5 * (1 - share * 0.5) * (1 + joint * 0.26) * (share > 0.95 ? 0.7 : 1);
      return [r, r * 1.08];
    };
    list.push(roughen(buildSweep(pointList, radius, {square: 0.85, around: 22, steps: 60}), 0.3, 0.4));
    list.push(roughen(new THREE.SphereGeometry(thick * 0.24, 14, 10), 0.1, 3).translate(...pointList.at(-1)));
  };
  for (const [x, lean, size] of [[-47, -0.14, 0.86], [-32, -0.04, 1], [32, 0.04, 1.04], [47, 0.16, 0.9]]) digit([x, palm + 4, -10], [lean, 1, -0.04], [-lean * 0.3, -0.1, 0.26], [44 * size, 34 * size, 26 * size], 16 * size);
  digit([-42, palm - 40, -6], [-1, 0.45, 0.3], [0.34, 0.3, 0.1], [46, 34], 21);

  return carve(list, material);
}

// The broken crown of a fallen ruler on top of its pier: what the bird sits on at the start and at the end. `height` is where its feet stand
export function buildCrownSeat(height, random, material) {
  const list = [];
  const profile = [[15, -12]];
  for (let y = 4; y < height - 24; y += 24) profile.push([10.5, y], [10, y + 17], [12.6, y + 18.5], [12.6, y + 20], [10.2, y + 22]);
  profile.push([10, height - 16], [15, height - 11], [0, height - 10.8]);
  list.push(turned(profile, {flute: 0.1, flutes: 14}));
  list.push(turned([[10, height - 12], [14.6, height - 9.5], [15.6, height - 7], [15, height - 3.4], [16.8, height - 3], [16.6, height - 1.4], [13.2, height - 1.2], [12.6, height - 3], [9, height - 2.6], [8, height - 0.3], [0, height - 0.2]], {around: 66, flute: 0.05, flutes: 22}));
  for (const [turn, high] of [[-1.35, 9], [-0.8, 20], [-0.28, 14], [0.3, 25], [0.82, 12], [1.38, 7]]) {       // its towers, broken at different heights, all behind the bird as the lens sees it
    const [x, z] = [Math.sin(turn) * 14.6, Math.cos(turn) * 14.6];
    const lean = (random() - 0.5) * 0.14;
    list.push(turned([[3.6, 0], [3, 1.5], [2.5, high * 0.55], [3.3, high * 0.55 + 0.8], [2.4, high * 0.55 + 2], [2.1, high], [0, high + 0.4]], {around: 16, flute: 0.14, flutes: 8, slant: 1.3}).rotateZ(lean).translate(x, height - 3, z));
  }
  const group = new THREE.Group();
  const shards = Array.from({length: 16}, () => {
    const turn = random() * Math.PI * 2;
    return {x: Math.sin(turn) * (12 + random() * 3), y: height - 1.4, z: Math.cos(turn) * (12 + random() * 3), w: 1 + random() * 2.4, h: 0.8 + random() * 1.4, d: 1 + random() * 2.4, rx: random(), ry: random() * 6, colour: paleStone(random, 0.42)};
  });
  group.add(carve(list, material), buildCopies(buildShard(17), material, shards, {shadow: true}));

  return group;
}

// A carved slab about 1 across, lying flat: its outline with grooves cut through, and a raised figure and ruled lines on its underside
function buildTablet(outline, ringed) {
  const parts = [buildSlab(outline, 0.14, {bevel: 0.035, holeList: ringed ? [[[-0.5, 0.06], [-0.1, 0.5], [0.04, 0.4], [-0.36, -0.02]], [[0.5, -0.06], [0.1, -0.5], [-0.04, -0.4], [0.36, 0.02]]] : []}).rotateX(Math.PI / 2)];
  if (ringed) {
    for (const [radius, thick] of [[0.66, 0.05], [0.24, 0.07]]) parts.push(new THREE.TorusGeometry(radius, thick, 4, 28).rotateX(Math.PI / 2).translate(0, -0.1, 0));
    for (let number = 0; number < 6; number += 1) parts.push(new THREE.CylinderGeometry(0.03, 0.05, 0.4, 4).rotateZ(Math.PI / 2).translate(0.44, -0.1, 0).rotateY(number * Math.PI / 3 + 0.3));
  } else {
    for (let line = 0; line < 5; line += 1) {
      const long = 0.9 - Math.abs(line - 2) * 0.18;
      parts.push(new THREE.CylinderGeometry(0.035, 0.035, long * (0.5 + (line % 3) * 0.2), 4).rotateZ(Math.PI / 2).translate((line % 2 - 0.5) * 0.2, -0.09, (line - 2) * 0.22));
    }
  }

  return mergeGeometries(parts.map((geometry) => {
    const sharp = geometry.index ? geometry.toNonIndexed() : geometry;
    sharp.deleteAttribute("uv");
    sharp.clearGroups();
    return sharp;
  }));
}

const ring = (count, radius, turn = 0) => Array.from({length: count}, (_, number) => {
  const angle = (number / count) * Math.PI * 2 + turn;
  return [Math.cos(angle) * radius(number), Math.sin(angle) * radius(number)];
});

const TABLETS = [
  [ring(6, () => 1), true],
  [ring(8, (number) => (number % 2 ? 0.92 : 1.06), 0.39), true],
  [[[-1.1, -0.5], [0.3, -0.72], [1.1, -0.2], [0.8, 0.6], [-0.2, 0.42], [-0.9, 0.7]], false],
  [[[-0.5, -1.15], [0.5, -0.95], [0.42, 1.1], [-0.1, 0.8], [-0.56, 1.0]], false],
  [ring(18, (number) => (number % 3 ? 0.98 : 0.74)), true],
  [[[-1, -0.3], [-0.3, -0.9], [0.9, -0.7], [0.3, -0.1], [1, 0.7], [-0.6, 0.9]], false],
];
const GIRDER = TABLETS.length;                 // the shape number of the beams

// The slabs of one cell of the ceiling: one large, at times a small one below it, a beam that crosses to the next cell. Each cell is another by
// its place, and they lie so unevenly that no rows show
function planCell(column, row) {
  const random = buildRandom((column + 512) * 1031 + (row + 4096) * 7 + 11);
  const list = [];
  const stone = () => new THREE.Color().setHSL(0.08, 0.02, 0.3 + random() * 0.3);
  const lay = (shape, size, y, spread) => list.push({shape, x: (random() - 0.5) * spread, y, z: (random() - 0.5) * spread, w: size, h: size * (0.5 + random() * 0.5), d: size, ry: random() * 6.28, colour: stone()});
  if (random() > 0.1) lay(Math.floor(random() * TABLETS.length), 38 + random() * 16, random() ** 2 * 16, 18);     // a cell left open lets the light through
  if (random() > 0.45) lay(Math.floor(random() * TABLETS.length), 16 + random() * 14, -9 - random() * 8, 54);
  list.push({shape: GIRDER, x: (random() - 0.5) * 30, y: 2 + random() * 5, z: (random() - 0.5) * 30, w: 46 + random() * 50, h: 2 + random() * 3, d: 2 + random() * 3, ry: Math.floor(random() * 4) * 0.79 + random() * 0.2, colour: stone()});

  return list;
}

// One ring of the machine: a band with cog teeth round it and spokes to a hub
function buildCog(radius, wide, teeth, spokes) {
  const profile = [[radius - wide, -2.6], [radius + wide, -2.6], [radius + wide, 2.6], [radius - wide, 2.6], [radius - wide, -2.6]].map(([x, y]) => new THREE.Vector2(x, y));
  const parts = [new THREE.LatheGeometry(profile, 72), new THREE.TorusGeometry(radius, 1.1, 4, 72).rotateX(Math.PI / 2).translate(0, -3, 0)];
  for (let number = 0; number < teeth; number += 1) {
    parts.push(new THREE.CylinderGeometry(1.2, 2.5, 4.6, 4).rotateY(Math.PI / 4).scale(1, 1, 0.7).rotateZ(-Math.PI / 2).translate(radius + wide + 2, 0, 0).rotateY((number / teeth) * Math.PI * 2));
  }
  for (let number = 0; number < spokes; number += 1) {
    parts.push(new THREE.CylinderGeometry(1.1, 2.6, radius - wide, 6).rotateZ(-Math.PI / 2).translate((radius - wide) / 2, 0, 0).rotateY((number / spokes) * Math.PI * 2));
  }
  if (spokes) parts.push(new THREE.CylinderGeometry(7, 9, 8, 12), new THREE.CylinderGeometry(3, 3, 14, 6));
  const whole = mergeGeometries(parts.map((geometry) => {
    const sharp = geometry.index ? geometry.toNonIndexed() : geometry;
    sharp.deleteAttribute("uv");
    sharp.computeVertexNormals();
    return sharp;
  }));
  whole.setAttribute("aGlow", new THREE.Float32BufferAttribute(new Float32Array(whole.attributes.position.count), 1));

  return whole;
}

// The ceiling of rules, a machine that presses down. `show` keeps it over the camera; a hole {x, z, t} tears it apart round there from its moment
// on, and `sink` is how far it has come down on this bar
export function buildCeiling(random) {
  const group = new THREE.Group();
  const rock = buildRock(0x8e8c90, {edged: false, streak: 0.4, rim: 0.8});
  const most = CELLS[0] * CELLS[1] * 2;
  const shapeList = [...TABLETS.map(([outline, ringed]) => buildTablet(outline, ringed)), new THREE.CylinderGeometry(0.5, 0.5, 1, 6).rotateZ(Math.PI / 2)];
  const slabList = shapeList.map((geometry) => {
    const mesh = new THREE.InstancedMesh(geometry, rock, most);
    geometry.setAttribute("aGlow", new THREE.InstancedBufferAttribute(new Float32Array(most), 1));
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const cellDict = new Map();
  const cellOf = (column, row) => {
    const key = `${column},${row}`;
    if (!cellDict.has(key)) cellDict.set(key, planCell(column, row));
    return cellDict.get(key);
  };

  // The great wheels: rings inside rings, each turning against the one round it
  const iron = buildSteel(0x6a625a, {metalness: 0.75, roughness: 0.42, rim: 0.7});
  const ringList = [];
  const edge = new THREE.MeshBasicMaterial({color: 0x000000});           // a line along each ring's two edges, which glows before the break
  for (let number = 0; number < 12; number += 1) {
    const radius = 56 + random() * 46;
    const home = {x: (number % 3 - 1) * (70 + random() * 90), z: number * 140 + random() * 50, y: -18 - (number % 4) * 9 - random() * 8, tilt: (random() - 0.5) * 0.24,
                  turn: (number % 2 ? 1 : -1) * (0.12 + random() * 0.14)};
    [[radius, 4.6, 48, 0], [radius * 0.7, 3.4, 30, 0], [radius * 0.42, 2.8, 16, 5]].forEach(([at, wide, teeth, spokes], inner) => {
      const wheel = new THREE.Mesh(buildCog(at, wide, teeth, spokes), iron);
      // every fourth one turns on top of the ceiling
      wheel.userData = {...home, radius: at, y: number % 4 === 3 ? 46 + inner * 6 : home.y - inner * 5, turn: home.turn * (inner % 2 ? -1.6 : 1) * (1 + inner * 0.5), tilt: home.tilt * (1 - inner * 1.4)};
      wheel.frustumCulled = false;
      for (const rim of [at + wide, at - wide]) wheel.add(new THREE.Mesh(new THREE.TorusGeometry(rim, 0.6, 5, 72).rotateX(Math.PI / 2).translate(0, -2.7, 0), edge));
      group.add(wheel);
      ringList.push(wheel);
    });
  }

  // The weights: iron drums in bands, each on its chain, and each rising with a band of the song
  const WEIGHTS = 40;
  const drum = [[0, -8], [3.6, -7.6], [4.2, -6], [4.2, -4.6], [3.7, -4.4], [3.7, 1.4], [4.2, 1.6], [4.2, 3], [2.6, 4.4], [1.1, 4.8], [1.1, 6], [0, 6.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const weights = buildCopies(new THREE.LatheGeometry(drum, 9), iron, Array.from({length: WEIGHTS}, () => ({})));
  const chains = buildCopies(new THREE.TorusGeometry(1.5, 0.42, 6, 12).scale(0.66, 1, 1), iron, Array.from({length: WEIGHTS * 30}, () => ({})));
  weights.frustumCulled = chains.frustumCulled = false;
  group.add(weights, chains);
  const weightList = Array.from({length: WEIGHTS}, (_, number) => ({x: (number % 2 ? 1 : -1) * (105 + (number % 8 >> 1) * 72 + random() * 30), z: Math.floor(number / 8) * 190 + random() * 80, long: 34 + random() * 78, band: random(), size: 0.8 + random() * 1.1}));

  const part = new THREE.Object3D();
  const colour = new THREE.Color();
  let built = "";
  const wrap = (z, centre, span) => z + Math.round((centre - z) / span) * span;

  // `mark`: the bird. No torn slab stays on the line from the lens to it
  function fill(column0, row0, hole, age, lens, mark) {
    const sight = new THREE.Line3(lens.clone().setY(lens.y - group.position.y), mark.clone().setY(mark.y - group.position.y));
    const nearest = new THREE.Vector3();
    const countList = slabList.map(() => 0);
    for (let c = 0; c < CELLS[0]; c += 1) {
      for (let r = 0; r < CELLS[1]; r += 1) {
        const column = column0 + c - Math.floor(CELLS[0] / 2);
        const row = row0 + r - Math.floor(CELLS[1] * 0.62);
        const [x, z] = [column * CELL, row * CELL];
        const list = cellOf(column, row);
        for (let number = 0; number < list.length; number += 1) {
          const block = list[number];
          let [px, py, pz] = [x + block.x, block.y, z + block.z];
          let [turnX, turnZ] = [0, 0];
          if (hole) {
            const [awayX, awayZ] = [px - hole.x, pz - hole.z];
            const far = Math.hypot(awayX, awayZ);
            const seed = Math.abs(Math.sin(column * 12.9898 + row * 78.233 + number * 3.7) * 43758.5453) % 1;
            // the hole has nine uneven points, as a star of cracks breaks
            // the hole goes on tearing open, so from above its broken rim is seen far below
            const radius = hole.radius * (0.62 + 0.55 * Math.abs(Math.sin(Math.atan2(awayZ, awayX) * 4.5)) ** 3 + 0.2 * (Math.abs(Math.sin(column * 3.1 + row * 5.7) * 91.7) % 1))
                           * (1 + clamp((age - 1.2) / 2.6) * 0.9);
            if (far < radius) {
              const late = Math.max(0, age - (far / radius) * 0.45);
              if (late > 0) {
                const kick = (1 - far / radius) * 90 + 30 + seed * 50;
                const push = 1 - Math.exp(-late * 1.8);
                px += (awayX / Math.max(far, 1)) * kick * push * 1.8;
                pz += (awayZ / Math.max(far, 1)) * kick * push * 1.8;
                py += kick * 1.2 * push - late * late * (7 + seed * 9);
                [turnX, turnZ] = [late * (seed - 0.5) * 4, late * (seed * 7 % 1 - 0.5) * 4];
              }
            }
          }
          part.position.set(px, py, pz);
          part.rotation.set(turnX, block.ry, turnZ);
          part.scale.set(block.w, block.h, block.d);
          if (py < -CEILING + 6) part.scale.set(0, 0, 0);
          // a torn slab never flies into the lens
          else if (hole) {
            part.scale.multiplyScalar(clamp((Math.hypot(px - lens.x, py + group.position.y - lens.y, pz - lens.z) - block.w * 1.2 - 4) / 18));
            const off = sight.closestPointToPoint(part.position, true, nearest).distanceTo(part.position);
            part.scale.multiplyScalar(clamp((off - block.w * 0.7 - 14) / 16));
          }
          // and every second slab of the hole is gone to dust
          if (turnX && number % 2) part.scale.set(0, 0, 0);
          part.updateMatrix();
          const index = countList[block.shape];
          slabList[block.shape].setMatrixAt(index, part.matrix);
          slabList[block.shape].setColorAt(index, colour.copy(block.colour));
          countList[block.shape] = index + 1;
        }
      }
    }
    slabList.forEach((mesh, shape) => {
      mesh.count = countList[shape];
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    });
  }

  return {group,
    // `haze`: the colour of the air, a little of which lies on the slabs so they are not black
    // `ember`: how brightly the rings' edges glow. `mark`: the bird
    show(t, camera, bandOf, beat, hole, press, haze, ember, mark) {
      group.position.y = CEILING - press;
      rock.emissive.copy(haze).multiplyScalar(0.3);
      edge.color.setRGB(1.35, 0.5, 0.12).multiplyScalar(ember);
      edge.visible = ember > 0.01;
      const [column, row] = [Math.round(camera.position.x / CELL), Math.round(camera.position.z / CELL)];
      const age = hole ? t - hole.t : -1;
      const key = `${column},${row},${age > 0 ? t : hole ? "whole" : ""}`;
      if (key !== built) fill(column, row, age > 0 ? hole : null, age, camera.position, mark);
      built = key;
      const isGone = (x, z) => hole && age > 0 && Math.hypot(x - hole.x, z - hole.z) < hole.radius + 30;
      for (const wheel of ringList) {
        const {x, y, z, turn, tilt, radius} = wheel.userData;
        const at = wrap(z, camera.position.z - 500, 1680);
        const fall = isGone(x, at) ? Math.max(0, age - 0.3 - radius / 300) : 0;
        wheel.position.set(x + (fall ? Math.sign(x - hole.x || 1) * fall * 34 : 0), y - fall * fall * 26, at);
        wheel.rotation.set(tilt + fall * 0.9 * turn * 6, t * turn * 2 + beat * turn * 0.25, fall * turn * 5, "XYZ");
        // a falling wheel gives way before the lens: how near its ring comes to it
        const round_ = Math.hypot(camera.position.x - wheel.position.x, camera.position.z - wheel.position.z) - radius;
        wheel.scale.setScalar(fall ? clamp((Math.hypot(round_, camera.position.y - group.position.y - wheel.position.y) - 16) / 26) : 1);
      }
      let link = 0;
      weightList.forEach(({x, z, long, band, size}, number) => {
        const at = wrap(z, camera.position.z - 350, 950);
        const fall = isGone(x, at) ? Math.max(0, age - 0.2 - band * 0.7) : 0;
        const level = bandOf(band);
        const length = long + (1 - level) * 26;
        const swing = Math.sin(t * 0.7 + number * 1.3) * 0.045;
        const y = -length - fall * fall * 40;
        part.position.set(x + swing * length, y, at);
        part.rotation.set(fall * 2.1, number, swing + fall * 1.3);
        part.scale.setScalar(size * (1 + level * 0.12));
        part.updateMatrix();
        weights.setMatrixAt(number, part.matrix);
        for (let step = 0; step < 30; step += 1, link += 1) {
          const down = (step + 0.5) * 3.4;
          part.position.set(x + swing * down, -down, at);
          part.rotation.set(0, step % 2 ? Math.PI / 2 : 0, swing);
          part.scale.setScalar(down < length - 4 && !fall ? 1.3 : 0);
          part.updateMatrix();
          chains.setMatrixAt(link, part.matrix);
        }
      });
      weights.instanceMatrix.needsUpdate = chains.instanceMatrix.needsUpdate = true;
    },
  };
}
