// The sleeping city of stone along the great canal. It looks from above like a leaf: the great canal is the middle rib, side canals
// curve off it, and closed rows of tiled houses stand along every one of them, out to the haze. Each place of the way has things
// of its own: washing lines in the narrow canal, sunken pillars in the deep, ships in the basin, the weir, the glass market hall.
// It lies in stretches along the canal, so only what is near the lens is drawn.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {VEIN_END, VEIN_EVERY, isSideCanal, lightUp, veinAside, veinBend, veinHalf} from "./glassfish-light.js";
import {clamp} from "./song.js";

const {PI, sin, cos, abs, floor, ceil, max, min, sqrt, atan2, hypot} = Math;
const CHUNK = 160;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Old stone laid in courses, each block its own tone, with dark joints and damp streaks
export function buildStone(random, {block = 34, course = 18, base = 168, spread = 60, joint = 90, spots = 900, strength = 0.22}) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const paint = canvas.getContext("2d");
  paint.fillStyle = `rgb(${joint},${joint},${joint})`;
  paint.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 512 / course; row += 1) {
    for (let x = -random() * block; x < 512;) {
      const wide = block * (0.6 + random() * 0.9);
      const tone = base + (random() - 0.5) * spread;
      paint.fillStyle = `rgb(${tone + 4},${tone},${tone - 4})`;
      paint.fillRect(x + 1.5, row * course + 1.5, wide - 3, course - 3);
      x += wide;
    }
  }
  for (let spot = 0; spot < spots; spot += 1) {
    const [x, y, r] = [random() * 512, random() * 512, 3 + random() ** 3 * 40];
    const soft = paint.createRadialGradient(x, y, 0, x, y, r);
    const tone = random() < 0.6 ? 40 : 220;
    soft.addColorStop(0, `rgba(${tone},${tone},${tone},${strength})`);
    soft.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
    paint.fillStyle = soft;
    paint.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function colourIn(geometry, value) {
  const colour = new THREE.Color(value);
  const list = new Float32Array(geometry.attributes.position.count * 3);
  for (let index = 0; index < list.length; index += 3) list.set([colour.r, colour.g, colour.b], index);
  geometry.setAttribute("color", new THREE.BufferAttribute(list, 3));
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

// uv by the place in the world, so a stone has one size on every wall
export function mapByPlace(geometry, tile = 6) {
  const place = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const uv = new Float32Array(place.count * 2);
  for (let index = 0; index < place.count; index += 1) {
    const [x, y, z] = [place.getX(index), place.getY(index), place.getZ(index)];
    const [nx, ny, nz] = [abs(normal.getX(index)), abs(normal.getY(index)), abs(normal.getZ(index))];
    uv.set(ny > nx && ny > nz ? [x / tile, z / tile] : nx > nz ? [z / tile, y / tile] : [x / tile, y / tile], index * 2);
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
}

const box = (wide, tall, deep, x, y, z, colour) => colourIn(new THREE.BoxGeometry(wide, tall, deep).translate(x, y, z), colour);
const post = (top, low, tall, x, y, z, colour, round = 8) => colourIn(new THREE.CylinderGeometry(top, low, tall, round).translate(x, y, z), colour);
const merged = (partList, tile) => mapByPlace(mergeGeometries(partList), tile);
// a thin rod from one point to another
function rod(from, to, radius, colour) {
  const way = V(...to).sub(V(...from));
  const geometry = new THREE.CylinderGeometry(radius, radius, way.length(), 5).translate(0, way.length() / 2, 0);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.normalize())).translate(...from);
  return colourIn(geometry, colour);
}

// A pane with its own floor (0 the lowest, 1 the highest) and seed; `turn` turns it to a wall
function pane(list, wide, tall, x, y, z, turn, share, seed, round = false) {
  const geometry = (round ? new THREE.CircleGeometry(wide / 2, 16) : new THREE.PlaneGeometry(wide, tall)).toNonIndexed().rotateY(turn).translate(x, y, z);
  const info = new Float32Array(geometry.attributes.position.count * 2);
  for (let index = 0; index < info.length; index += 2) info.set([share, seed], index);
  geometry.setAttribute("aInfo", new THREE.BufferAttribute(info, 2));
  list.push(geometry);
}

const STONE = [0xc9b9a0, 0xc0a39a, 0x9fabb8, 0xc4ac8a, 0xb09aa6, 0xb6b49c];
const TILES = [0x9a4e3c, 0x5a6684, 0xa8603c, 0x4c6a72, 0x8a4a58, 0x7a5a48];
const SHUTTER = [0x2f5a5a, 0x7a3a34, 0x3a4a72, 0x5a6a3a, 0x6a3a5a, 0x2f4a3c];

// A tiled roof on walls `wide` by `deep` that end at `high`: two slopes, rows of tiles as ledges, and a ridge along the top
export function tiledRoof(partList, wide, deep, high, rise, along, tiles, rows) {
  const [half, long] = along ? [wide / 2, deep] : [deep / 2, wide];
  const shape = new THREE.Shape([new THREE.Vector2(-half - 0.4, 0), new THREE.Vector2(half + 0.4, 0), new THREE.Vector2(0, rise)]);
  const gable = new THREE.ExtrudeGeometry(shape, {depth: long + 0.4, bevelEnabled: false}).translate(0, high + 0.1, -(long + 0.4) / 2);
  const shade = new THREE.Color(tiles).multiplyScalar(0.55).getHex();
  const ledgeList = [gable];
  if (!along) gable.rotateY(PI / 2);
  partList.push(colourIn(gable, tiles));
  for (let row = 1; row < rows; row += 1) {
    const share = row / rows;
    const ledge = new THREE.BoxGeometry(2 * (half + 0.4) * (1 - share) + 0.1, 0.07, long + 0.46).translate(0, high + 0.1 + rise * share, 0);
    if (!along) ledge.rotateY(PI / 2);
    partList.push(colourIn(ledge, shade));
    ledgeList.push(ledge);
  }
  const ridge = new THREE.BoxGeometry(0.28, 0.2, long + 0.6).translate(0, high + 0.12 + rise, 0);
  if (!along) ridge.rotateY(PI / 2);
  partList.push(colourIn(ridge, 0xc8bca4));
}

// One house: walls, a roof of its own kind, chimneys, ledges, shutters, a balcony, a door with steps, and the panes of its
// windows apart. Its front looks to +z
function buildHouse(random, number) {
  const floors = 2 + (number % 3);
  const [wide, deep, high] = [5.6, 4.8, floors * 2.1 + 0.5];
  const stone = STONE[number % 6];
  const shutter = SHUTTER[number % 6];
  const partList = [box(wide, high + 3, deep, 0, high / 2 - 1.5, 0, stone), box(wide + 0.24, 0.5, deep + 0.24, 0, 0.25, 0, 0x55624c),
                    box(wide + 0.3, 0.14, deep + 0.3, 0, 0.56, 0, 0x8a8478), box(wide + 0.3, 0.16, deep + 0.3, 0, high - 0.3, 0, 0xb8ae9c),
                    box(wide + 0.6, 0.24, deep + 0.6, 0, high, 0, 0xddd4c0)];
  for (let floor_ = 1; floor_ < floors; floor_ += 1) partList.push(box(wide + 0.16, 0.13, deep + 0.16, 0, floor_ * 2.1 + 0.4, 0, 0x968e80));
  for (let tooth = -2.5; tooth <= 2.5; tooth += 0.5) partList.push(box(0.16, 0.16, 0.2, tooth, high - 0.16, deep / 2 + 0.16, 0xd0c6b2));
  if (number === 2) {                  // a flat roof with a garden laid out on it
    partList.push(box(wide - 0.3, 0.12, deep - 0.3, 0, high + 0.16, 0, 0x9a7a66));
    for (const side of [-1, 1]) partList.push(box(wide, 0.55, 0.2, 0, high + 0.38, side * deep / 2, stone), box(0.2, 0.55, deep, side * wide / 2, high + 0.38, 0, stone));
    for (const x of [-1.8, 0, 1.8]) {
      partList.push(box(1.2, 0.32, 0.55, x, high + 0.38, 1.3, 0x8a5a44));
      for (let leaf = 0; leaf < 4; leaf += 1) partList.push(colourIn(new THREE.IcosahedronGeometry(0.2, 0).translate(x - 0.42 + leaf * 0.28, high + 0.66, 1.3), leaf % 2 ? 0x5a9a58 : 0x7ab06a));
    }
    for (const x of [-2, 0.2]) for (const z of [-1.6, -0.2]) partList.push(post(0.05, 0.05, 1.2, x, high + 0.8, z, 0x6a4a34, 5));
    for (let lath = 0; lath < 5; lath += 1) partList.push(box(2.6, 0.06, 0.1, -0.9, high + 1.42, -1.6 + lath * 0.35, 0x6a4a34));
  } else {
    tiledRoof(partList, wide, deep, high, 1.6 + random() * 1.1, number % 2, TILES[number % 6], 7);
  }
  for (let chimney = 0; chimney < 1 + (number % 2); chimney += 1) {
    const x = (chimney ? -1 : 1) * wide * (0.2 + random() * 0.18);
    partList.push(box(0.55, 2.2, 0.45, x, high + 1, -deep * 0.25, stone), box(0.75, 0.16, 0.6, x, high + 2.15, -deep * 0.25, 0x6a6258),
                  post(0.11, 0.14, 0.4, x, high + 2.4, -deep * 0.25, 0xa05a3c));
  }
  const paneList = [];
  for (let floor_ = 0; floor_ < floors; floor_ += 1) {
    const y = floor_ * 2.1 + 1.6;
    const share = (floor_ + 0.5) / floors;
    for (const [turn, out, list] of [[0, deep / 2, [-1.75, 0, 1.75]], [PI, deep / 2, [-1.3, 1.3]], [PI / 2, wide / 2, [-1, 1]], [-PI / 2, wide / 2, [0]]]) {
      for (const at of list) {
        const [nx, nz] = [sin(turn), cos(turn)];
        const [x, z] = [nx * (out + 0.03) + nz * at, nz * (out + 0.03) - nx * at];
        // the middle window by the water takes a fixed seed, so it draws no number and the city keeps its layout
        pane(paneList, 0.82, 1.18, x, y, z, turn, share, turn === 0 && !floor_ && at === 0 ? 0.42 : random());
        for (const [w, h, dx, dy, colour] of [[1.1, 0.14, 0, -0.68, 0xe0d8c6], [1.06, 0.13, 0, 0.68, 0xe0d8c6], [0.09, 1.2, -0.45, 0, 0xcfc4ae], [0.09, 1.2, 0.45, 0, 0xcfc4ae]]) {
          partList.push(colourIn(new THREE.BoxGeometry(w, h, 0.2).translate(dx, dy, 0).rotateY(turn).translate(x, y, z), colour));
        }
        if (turn !== 0) continue;
        for (const side of [-1, 1]) partList.push(box(0.34, 1.18, 0.09, x + side * 0.67, y, z + 0.06, shutter));
      }
    }
  }
  // a balcony, the landing steps down to the water, and a lamp by them
  partList.push(box(2, 0.14, 0.8, 0, 2.88, deep / 2 + 0.4, 0xd6ccb8), box(2, 0.07, 0.07, 0, 3.62, deep / 2 + 0.77, 0x2a2a32));
  for (let bar = -0.95; bar <= 0.96; bar += 0.19) partList.push(box(0.05, 0.7, 0.05, bar, 3.28, deep / 2 + 0.77, 0x2a2a32));
  partList.push(box(1.4,0.16, 0.5, 0, 0.3, deep / 2 + 0.25, 0xb0a894), box(1.8, 0.16, 0.9, 0, 0.12, deep / 2 + 0.45, 0x9a9282),
                box(0.06, 0.06, 0.4, 0.85, 2.35, deep / 2 + 0.2, 0x22222a));
  pane(paneList, 0.3, 0.3, 0.85, 2.18, deep / 2 + 0.42, 0, 1.25, random(), true);
  return {body: merged(partList), panes: mergeGeometries(paneList), high, half: 2.9};
}

// A plain house for the far rows: walls, cornice, tiled roof and a few windows
function buildPlainHouse(random, number) {
  const [wide, deep, high] = [6.4, 5.4, 3.6 + number * 1.3];
  const partList = [box(wide, high + 2, deep, 0, high / 2 - 1, 0, STONE[number * 2 % 6]), box(wide + 0.4, 0.2, deep + 0.4, 0, high, 0, 0xddd4c0),
                    box(0.6, 1.8, 0.5, 1.6, high + 1.1, -1, STONE[number])];
  tiledRoof(partList, wide, deep, high, 1.9, number % 2, TILES[(number * 2 + 1) % 6], 4);
  const paneList = [];
  for (let floor_ = 0; floor_ < 1 + number; floor_ += 1) {
    for (const [turn, out] of [[0, deep / 2], [PI, deep / 2]]) {
      for (const at of [-1.7, 1.7]) pane(paneList, 0.9, 1.1, at, floor_ * 1.5 + 1.5, cos(turn) * (out + 0.04), turn, (floor_ + 0.5) / (1 + number), random());
    }
  }
  return {body: merged(partList), panes: mergeGeometries(paneList), high, half: 3.2};
}

// One of the 64 houses of the equalizer: a tall front of eight floors, each floor one broad window
function buildBandHouse(random) {
  const [wide, deep, high] = [5.6, 4.6, 13.6];
  const partList = [box(wide, high + 3, deep, 0, high / 2 - 1.5, 0, 0x55505e), box(wide + 0.3, 0.6, deep + 0.3, 0, 0.3, 0, 0x55624c),
                    box(wide + 0.7, 0.3, deep + 0.7, 0, high, 0, 0xddd4c0)];
  const paneList = [];
  for (let floor_ = 0; floor_ < 8; floor_ += 1) {
    const y = floor_ * 1.6 + 1.45;
    for (const side of [1, -1]) {
      pane(paneList, 4.3, 1.1, 0, y, side * (deep / 2 + 0.04), side > 0 ? 0 : PI, (floor_ + 0.5) / 8, random());
      partList.push(box(4.7, 0.16, 0.3, 0, y - 0.66, side * (deep / 2), 0xc4bcaa));
      for (const x of [-0.72, 0.72]) partList.push(box(0.1, 1.1, 0.16, x, y, side * (deep / 2 + 0.02), 0x2a2630));
    }
  }
  for (const x of [-2.55, 2.55]) partList.push(box(0.42, high, 0.3, x, high / 2, deep / 2 + 0.05, 0x9a92a0));
  tiledRoof(partList, wide, deep, high, 2.2, 1, 0x4a5678, 6);
  return {body: merged(partList), panes: mergeGeometries(paneList), high, half: 2.9};
}

// A tower with a clock and a pointed cap with a ball on it
function buildTower(random) {
  const stone = 0xa8a29a;
  const partList = [box(4.4, 23, 4.4, 0, 8.5, 0, stone), box(5.2, 0.5, 5.2, 0, 14, 0, 0xcfc8b8), box(5.2, 0.6, 5.2, 0, 20, 0, 0xcfc8b8),
                    colourIn(new THREE.ConeGeometry(3.7, 6.5, 8).translate(0, 23.5, 0), 0x3a6a76),
                    colourIn(new THREE.SphereGeometry(0.45, 12, 8).translate(0, 27.1, 0), 0xc9a860)];
  for (const x of [-1, 1]) for (const z of [-1, 1]) partList.push(post(0.3, 0.3, 20, x * 2.2, 10, z * 2.2, 0xbab4a8));
  const paneList = [];
  for (let side = 0; side < 4; side += 1) {
    const turn = side * PI / 2;
    const [nx, nz] = [sin(turn), cos(turn)];
    pane(paneList, 2.6, 2.6, nx * 2.23, 17, nz * 2.23, turn, 2, random(), true);
    for (const y of [4, 8, 11.5]) pane(paneList, 0.8, 1.6, nx * 2.23, y, nz * 2.23, turn, y / 16, random());
  }
  return {body: merged(partList), panes: mergeGeometries(paneList), high: 27, half: 2.4};
}

function buildPaneMaterial(shared, fog, haze) {
  return new THREE.ShaderMaterial({
    uniforms: {now: shared.now, kick: shared.kick, bandList: shared.bandList, violet: shared.violet, dawn: shared.dawn, fogDensity: {value: fog}, haze: {value: haze},
               allAt: {value: 1e5}},
    vertexShader: `attribute vec2 aInfo; attribute float aWake, aColumn; uniform float now, allAt; uniform float bandList[64];
      varying vec2 vInfo, vUv; varying float vLit, vFar, vColumn;
      void main() {
        vInfo = aInfo; vUv = uv; vColumn = aColumn;
        // when the shoals circle over the city, every street answers
        float from = min(aWake, allAt + aInfo.y * 2.0);
        float awake = smoothstep(from, from + 0.5, now + aInfo.y * 0.8);
        // here and there a sleeper's lamp burns before the shoals come
        float lit = max(awake * step(0.36, fract(aInfo.y * 7.3 + aWake * 0.37)), step(0.93, fract(aInfo.y * 3.7)) * 0.7);
        // the 64 houses of the great canal light floor over floor, each by its own band
        if (aColumn >= 0.0) lit = smoothstep(aWake - 3.0, aWake - 2.0, now) * smoothstep(aInfo.x - 0.09, aInfo.x + 0.02, bandList[int(aColumn)] * 1.2);
        if (aInfo.x > 1.1) lit = awake * 0.9 + 0.1;
        vLit = lit;
        vec4 seen = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        vFar = -seen.z;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float fogDensity, kick, violet, dawn; uniform vec3 haze; varying vec2 vInfo, vUv; varying float vLit, vFar, vColumn;
      void main() {
        vec3 glass = vec3(0.012, 0.022, 0.05) + vec3(0.03, 0.05, 0.11) * smoothstep(0.2, 0.9, vUv.x + vUv.y * 0.6 - 0.4);
        vec3 warm = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.72, 0.34), fract(vInfo.y * 13.0));
        float fold = 0.75 + 0.25 * sin(vUv.x * 34.0 + vInfo.y * 20.0);
        float bars = 1.0 - 0.75 * max(smoothstep(0.06, 0.02, abs(vUv.x - 0.5)), smoothstep(0.05, 0.02, abs(vUv.y - 0.62)));
        vec3 lamp = warm * (0.45 + 0.85 * exp(-length(vUv - vec2(0.3 + fract(vInfo.y * 3.0) * 0.4, 0.55)) * 2.6)) * fold;
        vec3 colour = glass + lamp * vLit * bars * (0.95 - dawn * 0.45);
        if (vColumn >= 0.0) {     // a floor of the equalizer: gold below, red on the one bank and blue on the other above
          vec3 top = mod(vColumn, 2.0) < 1.0 ? vec3(1.0, 0.08, 0.2) : vec3(0.12, 0.42, 1.0);
          vec3 tone = mix(vec3(1.0, 0.68, 0.2), top, smoothstep(0.2, 0.7, vInfo.x));
          colour = glass + tone * (0.05 + vLit * 0.82) * (0.8 + 0.2 * smoothstep(0.0, 0.06, abs(fract(vUv.x * 6.0) - 0.5)));
        }
        if (vInfo.x > 1.5) {      // the face of the clock: pale glass with twelve marks and two hands
          vec2 p = vUv - 0.5;
          float r = length(p);
          float mark = step(0.36, r) * step(r, 0.44) * step(0.7, abs(cos(atan(p.y, p.x) * 6.0)));
          float hand = step(abs(p.x), 0.02) * step(0.0, p.y) * step(p.y, 0.33) + step(abs(p.y - p.x * 0.3), 0.025) * step(0.0, p.x) * step(p.x, 0.22);
          colour = vec3(1.0, 0.82, 0.5) * (0.85 - max(mark, hand) * 0.75) * vLit;
        } else if (vInfo.x > 1.1) {
          colour = vec3(1.0, 0.66, 0.28) * vLit * 1.6;
        }
        float thin = exp(-fogDensity * fogDensity * vFar * vFar);
        gl_FragColor = vec4(mix(haze, colour, thin + (1.0 - thin) * min(vLit, 1.0) * 0.5), 1.0);
      }`,
  });
}

export function buildCity(shared, route, random, {fog, haze, clearX = -1e5, rainX = -1e5, avoid = []}) {
  // `clearX`: no tower stands here, before the named boat. `rainX`: here the gutters run over into the canal. `avoid`: the
  // points of a way no house may stand close to
  const group = new THREE.Group();
  const {way, halfWidth, placeAt, timeAt, heartX} = route;
  const endX = way(180) + 90;
  const chunkList = [];
  const chunkOf = (x) => {
    const number = clamp(floor((x + 120) / CHUNK), 0, floor((endX + 200) / CHUNK));
    if (!chunkList[number]) {
      chunkList[number] = {x: number * CHUNK - 120 + CHUNK / 2, group: new THREE.Group(), lists: {}};
      group.add(chunkList[number].group);
    }
    return chunkList[number];
  };
  const put = (x, name, item) => (chunkOf(x).lists[name] ??= []).push(item);
  const wakeAt = (x, z) => timeAt(x) + max(0, abs(z) - halfWidth(x)) * 0.045;
  const stretch = (name) => {
    const index = route.placeList.findIndex((place) => place.name === name);
    return [route.placeList[index].from, route.placeList[index + 1]?.from ?? endX];
  };
  const [hallFrom, hallTo] = stretch("hall");
  const lampList = [];

  // 1. Materials
  const stoneMap = buildStone(random, {block: 96, course: 46, base: 160, spread: 80, joint: 100});
  const paveMap = buildStone(random, {block: 26, course: 26, base: 176, spread: 60, joint: 120, spots: 200});
  const solid = (options, cut = false) => lightUp(new THREE.MeshStandardMaterial({roughness: 0.9, ...options}), shared, {cut});
  // the houses are rendered and lightly stained; the quays are great blocks, no two alike
  const plasterMap = buildStone(random, {block: 190, course: 128, base: 206, spread: 12, joint: 190, spots: 260, strength: 0.08});
  const houseMaterial = solid({vertexColors: true, map: plasterMap, emissive: 0x090b16});
  const bothSides = solid({vertexColors: true, side: THREE.DoubleSide, emissive: 0x0a0a14});
  const groundMaterial = solid({color: 0x8c93ac, map: paveMap, roughness: 0.7, emissive: 0x10152a, side: THREE.DoubleSide}, true);
  const wallMaterial = solid({color: 0x6c7c86, map: stoneMap, side: THREE.DoubleSide, roughness: 0.55}, true);
  const capMaterial = solid({color: 0xaab0b0, map: stoneMap, side: THREE.DoubleSide, roughness: 0.6}, true);
  const mossMaterial = solid({color: 0x2f5a3a, map: stoneMap, side: THREE.DoubleSide}, true);
  const paneMaterial = buildPaneMaterial(shared, fog, haze);

  // 2. Houses: 0 to 5 full ones, 6 the tower, 7 the equalizer's, 8 to 10 the plain ones of the far rows
  const variantList = [...Array.from({length: 6}, (_, number) => buildHouse(random, number)), buildTower(random), buildBandHouse(random),
                       ...Array.from({length: 3}, (_, number) => buildPlainHouse(random, number))];
  const house = (x, z, variant, turn, size, column = -1, wake = wakeAt(x, z) + random() * 0.5) => {
    const tone = 0.8 + random() * 0.35;
    if (column < 0 && variant !== 6 && avoid.some(([ax, , az]) => hypot(x - ax, z - az) < 10)) return;
    put(x, `house${variant}`, {x, y: 1.3, z, turn, size, wake, column, tone});
  };
  const full = () => floor(random() * 6);
  const plain = () => 8 + floor(random() * 3);
  const room = (x, z) => (abs(z) < VEIN_END + 5 ? abs(veinAside(x, z)) - veinHalf(abs(z)) : 99);    // how far from a side canal

  // rows along the great canal, closed, with a lane between each two
  let column = 0;
  const equalFrom = way(26);
  const rowList = [3.6, 10.6, 17.8, 25, 32.2, 40, 48, 56, 65, 74, 84, 95];
  rowList.forEach((out, row) => {
    for (let x = -110 + (row % 3) * 2; x < endX; x += row ? 6.5 + (row > 5 ? 1.5 : 0) : 6.2) {
      for (const side of [1, -1]) {
        const z = side * (halfWidth(x) + out + (random() - 0.5) * (row ? 0.8 : 0.3));
        const clear = row ? 8.4 : 0.7;
        if (abs(z) > VEIN_END + 2 || [-2.8, 0, 2.8].some((shift) => room(x + shift, z) < clear)) continue;
        if (!row && x > hallFrom - 6 && x < hallTo + 6) continue;          // the hall stands here
        if (!row && x >= equalFrom && column < 64) house(x, z, 7, side > 0 ? PI : 0, 1.08, column++);
        else if (row === 7 && random() < 0.05) house(x, z, 6, 0, 1);
        else if (row === 3 && floor(x / 6.5) % 9 === (side > 0 ? 0 : 4) && abs(x - clearX) > 30) house(x, z, 6, 0, 1);    // towers on the skyline
        else house(x, z, out > 38 ? plain() : full(), side > 0 ? PI : 0, 0.92 + random() * 0.14);
      }
    }
  });
  // rows along both banks of every side canal, their doors to the water
  const sideList = [];
  for (const side of [1, -1]) {
    for (let base = ceil(-200 / VEIN_EVERY) * VEIN_EVERY + (side > 0 ? 0 : 23); base < endX; base += VEIN_EVERY) {
      sideList.push({side, base});
      for (let out = 7, number = 0; out < VEIN_END - 3; number += 1) {
        const slope = 0.3 + 0.0124 * out;
        const long = hypot(1, slope);
        for (const edge of [-1, 1]) {
          const away = veinHalf(out) * 0.8 + 3;
          const x = base + veinBend(out) + (edge * away) / long;
          const z = side * out - (edge * away * slope * side) / long;
          if (x < -110 || x > endX || abs(z) < halfWidth(x) + 8.4 || room(x, z) < 1.6) continue;
          house(x, z, out > 46 ? plain() : full(), atan2(-edge, edge * slope * side), 0.9 + random() * 0.12);
        }
        if (number % 3 === 1) {
          const x = base + veinBend(out) + veinHalf(out) + 0.7;
          if (abs(out) > halfWidth(x) + 2 && x > -110 && x < endX) lampList.push({x, y: 3.6, z: side * out, wake: wakeAt(x, side * out)});
        }
        out += 5.9 / long;
      }
    }
  }
  // roofs and more roofs out into the haze
  for (const side of [1, -1]) {
    for (let out = VEIN_END + 8; out < 270; out += 9.5) {
      for (let x = -130 + random() * 8; x < endX + 40; x += 8.5 + random() * 3) {
        if (random() < 0.12) continue;
        house(x, side * (out + (random() - 0.5) * 3), plain(), floor(random() * 4) * PI / 2, 1 + random() * 0.3, -1, wakeAt(x, side * 60) + random() * 3);
      }
    }
  }
  // towers stand round the place where the shoals fly
  for (const event of route.eventList.filter((one) => one.name === "fly")) {
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * PI * 2 + 0.5;
      const x = route.flyX + cos(angle) * 34;
      const z = sin(angle) * 34;
      if (abs(x - clearX) < 30) continue;
      house(x, z, 6, 0, 1 + (index % 3) * 0.14, -1, event.from + 1 + index * 0.4);
    }
  }

  // 3. The ground, the quay walls with moss at the water line, their capstones and the walls of the side canals
  const ribbon = (list, pointsAt) => {
    for (let x = -130; x < endX + 40; x += 4) {
      const [one, two] = [pointsAt(x), pointsAt(x + 4)];
      for (let index = 0; index + 1 < one.length; index += 1) {
        put(x + 2, list, [one[index], two[index], two[index + 1], one[index], two[index + 1], one[index + 1]]);
      }
    }
  };
  for (const side of [1, -1]) {
    ribbon("ground", (x) => {
      const half = halfWidth(x);
      return [0, 0.6, 2, 6, 14, 28, 50, 100, 180, 320].map((out) => [x, 1.3, side * (half + out)]);
    });
    const footAt = (x) => (x > stretch("deep")[0] - 24 && x < stretch("deep")[1] + 24 ? -14.5 : -7);
    ribbon("wall", (x) => [[x, footAt(x), side * halfWidth(x)], [x, -0.1, side * halfWidth(x)], [x, 0.45, side * (halfWidth(x) - 0.02)], [x, 1.3, side * halfWidth(x)]]);
    ribbon("moss", (x) => [[x, -0.2, side * (halfWidth(x) - 0.04)], [x, 0.3 + 0.16 * sin(x * 1.7) * sin(x * 0.53), side * (halfWidth(x) - 0.06)]]);
    ribbon("cap", (x) => [[x, 1.12, side * (halfWidth(x) - 0.22)], [x, 1.55, side * (halfWidth(x) - 0.22)], [x, 1.55, side * (halfWidth(x) + 0.55)]]);
  }
  for (const {side, base} of sideList) {
    for (const edge of [-1, 1]) {
      for (let out = 3; out < VEIN_END; out += 4) {
        const at = (far) => [base + veinBend(far) + edge * (veinHalf(far) + 0.03), side * far];
        const [a, b] = [at(out), at(min(VEIN_END, out + 4))];
        if (a[0] < -125 || a[0] > endX || out < halfWidth(a[0]) + 0.2) continue;    // never across the great canal or the basin
        const foot = a[0] > stretch("deep")[0] - 24 && a[0] < stretch("deep")[1] + 24 ? -14.5 : -5;
        put(a[0], "side", [[a[0], foot, a[1]], [b[0], foot, b[1]], [b[0], 1.36, b[1]], [a[0], foot, a[1]], [b[0], 1.36, b[1]], [a[0], 1.36, a[1]]]);
        put(a[0], "cap", [[a[0], 1.4, a[1]], [b[0], 1.4, b[1]], [b[0] + edge * 0.55, 1.4, b[1]], [a[0], 1.4, a[1]], [b[0] + edge * 0.55, 1.4, b[1]], [a[0] + edge * 0.55, 1.4, a[1]]]);
      }
    }
  }

  // 4. Stairs into the water, boats under cloth, lamps
  const stepGeometry = mapByPlace(mergeGeometries(Array.from({length: 6}, (_, index) => box(3.4, 0.32, 0.5 * (6 - index), 0, -0.55 + index * 0.34, -0.25 * (6 - index), 0xb0ac9c))));
  const hull = new THREE.SphereGeometry(1, 20, 10, 0, PI * 2, PI / 2, PI / 2).scale(2.1, 0.75, 0.85).translate(0, 0.55, 0);
  const cloth = new THREE.SphereGeometry(1, 24, 8, 0, PI * 2, 0, PI / 2).scale(1.85, 0.5, 0.74).translate(0, 0.55, 0);
  const folds = cloth.attributes.position;
  for (let index = 0; index < folds.count; index += 1) folds.setY(index, folds.getY(index) + sin(folds.getX(index) * 5) * sin(folds.getZ(index) * 7) * 0.09 * (folds.getY(index) - 0.55) * 4);
  cloth.computeVertexNormals();
  const boatGeometry = merged([colourIn(hull, 0x7a5238), colourIn(cloth, 0xa8aabc), box(4.1, 0.08, 1.74, 0, 0.56, 0, 0x3a281c), post(0.05, 0.05, 1.5, 1.75, 1, 0, 0x5a4030, 6)], 3);
  const postGeometry = merged([post(0.06, 0.11, 2.9, 0, 1.45, 0, 0x22242c), colourIn(new THREE.ConeGeometry(0.3, 0.3, 6).translate(0, 3.35, 0), 0x22242c),
                               colourIn(new THREE.TorusGeometry(0.17, 0.035, 6, 14).rotateX(PI / 2).translate(0, 2.92, 0), 0x3a3830)], 2);
  for (let x = -100; x < endX; x += 11) {
    const number = floor(x / 11);
    const side = number % 2 ? 1 : -1;
    const name = placeAt(x);
    if (name === "harbour" || name === "hall") continue;
    const z = side * (halfWidth(x) + 0.9);
    if (!isSideCanal(x, z)) {
      put(x, "post", {x, y: 1.3, z, turn: 0, size: 1, tone: 1});
      put(x, "glass", {x, y: 1.3, z, turn: 0, size: 1, tone: 1});
      lampList.push({x, y: 4.45, z, wake: timeAt(x)});
    }
    if (number % 3 !== 1) put(x + 4, "stairs", {x: x + 4, y: 0, z: -side * (halfWidth(x + 4) - 0.02), turn: side > 0 ? PI : 0, size: 1, tone: 1});
    if (number % 3 === 1 || name === "narrow") {
      put(x + 5, "boat", {x: x + 5, y: -0.45, z: -side * (halfWidth(x + 5) - 1.1), turn: (random() - 0.5) * 0.2, size: 0.8 + random() * 0.3, tone: 0.7 + random() * 0.5});
    }
  }
  const own = (x, geometry, material = houseMaterial, at = [x, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    chunkOf(x).group.add(mesh);
    return mesh;
  };

  // 5. The narrow canal: washing lines from house to house
  const WASH = [0xd8d4c8, 0xc86a5a, 0x6a8ab0, 0xd8b870, 0x8aa888, 0xb8a0b8];
  const washList = [];
  for (let x = -34; x < stretch("narrow")[1]; x += 7.5) {
    const half = halfWidth(x) + 1.4;
    const high = 5 + random() * 2.2;
    const sag = (z) => high - 0.7 * (1 - (z / half) ** 2);
    const partList = [];
    for (let z = -half; z < half - 0.1; z += half / 5) partList.push(rod([0, sag(z), z], [0, sag(z + half / 5), z + half / 5], 0.03, 0x14141c));
    for (let z = -half + 1.3; z < half - 1.3; z += 1 + random() * 0.5) {
      const [wide, tall] = [0.6 + random() * 0.6, 0.6 + random() * 1.1];
      const sheet = new THREE.PlaneGeometry(wide, tall, 4, 4).rotateY(PI / 2);
      const place = sheet.attributes.position;
      for (let index = 0; index < place.count; index += 1) place.setX(index, sin(place.getZ(index) * 7 + place.getY(index) * 3 + z) * 0.09);
      sheet.computeVertexNormals();
      partList.push(colourIn(sheet.translate(0, sag(z) - tall / 2, z), WASH[floor(random() * 6)]));
    }
    washList.push(own(x, merged(partList, 2), bothSides));
  }

  // 6. Bridges: an arch of stone with a rail on it
  const bridgeList = [];
  const everyDict = {narrow: 36, great: 92, deep: 70};
  let last = -40;
  for (let x = 14; x < endX; x += 2) {
    const every = everyDict[placeAt(x)];
    if (!every || x - last < every || abs(x - heartX) < 55) continue;
    last = x;
    bridgeList.push(x);
    const half = halfWidth(x);
    const top = (z) => 1.5 + 2.6 * cos((PI * z) / (2 * (half + 2.5))) ** 2;
    const shape = new THREE.Shape();
    shape.moveTo(-half - 2.5, 1.3);
    for (let z = -half - 2.5; z <= half + 2.5; z += 0.5) shape.lineTo(z, top(z));
    shape.lineTo(half + 2.5, -1.5);
    shape.lineTo(half - 0.5, -1.5);
    for (let angle = 0.04; angle < PI; angle += PI / 24) shape.lineTo(cos(angle) * (half - 0.5), sin(angle) ** 0.7 * (top(0) - 1) - 0.6);
    shape.lineTo(-half + 0.5, -1.5);
    shape.lineTo(-half - 2.5, -1.5);
    const partList = [colourIn(new THREE.ExtrudeGeometry(shape, {depth: 3.4, bevelEnabled: false}).translate(0, 0, -1.7).rotateY(-PI / 2), 0xb0aa9e)];
    for (const edge of [-1.55, 1.55]) {
      for (let z = -half - 1.5; z <= half + 1.5; z += 1.1) partList.push(box(0.2, 0.75, 0.2, edge, top(z) + 0.35, z, 0xd4cec0));
      for (let z = -half - 1.5; z < half + 1.5; z += 1.1) {
        const [a, b] = [top(z), top(z + 1.1)];
        partList.push(colourIn(new THREE.BoxGeometry(0.26, 0.16, sqrt(1.21 + (b - a) ** 2)).rotateX(-atan2(b - a, 1.1)).translate(edge, (a + b) / 2 + 0.78, z + 0.55), 0xe2dcce));
      }
    }
    own(x, merged(partList));
  }

  // piers standing alone in the middle of the great canal, which the shoals part round
  const pierList = [];
  for (let x = stretch("great")[0] + 24; x < endX - 60; x += 74) {
    if (placeAt(x) !== "great" || abs(x - heartX) < 70 || bridgeList.some((bridge) => abs(bridge - x) < 20)) continue;
    pierList.push(x);
    own(x, merged([post(0.85, 1.15, 10, 0, -3.4, 0, 0xb8b0a0, 12), box(2.5, 0.35, 2.5, 0, 1.75, 0, 0xe0d8c4), post(0.5, 0.7, 1.1, 0, 2.45, 0, 0xc8c0ae, 12),
                   post(1.2, 1.3, 0.7, 0, -0.1, 0, 0x55624c, 12)]));
    lampList.push({x, y: 4.75, z: 0, wake: timeAt(x)});
  }

  // 7. The market hall, flooded: ribs of iron and a vault of thin glass over it, stone columns standing in the water with
  // lamps, and the stalls on both quays
  const glassMaterial = new THREE.MeshStandardMaterial({color: 0x8a9a80, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false});
  const AWNING = [0xc8584a, 0x4a86a8, 0xd0a048, 0x6a9a6a];
  for (let x = hallFrom; x < hallTo; x += 8) {
    if (abs(x + 4 - heartX) < 36) continue;          // where the whirl turns, nothing of the hall stands in it
    const half = halfWidth(x) + 3.2;
    const partList = [];
    for (const [radius, thick] of [[half, 0.24], [half - 1, 0.1]]) partList.push(colourIn(new THREE.TorusGeometry(radius, thick, 6, 40, PI).scale(1, 0.68, 1).rotateY(PI / 2).translate(0, 1.3, 0), 0x6a7a80));
    for (let spoke = 1; spoke < 12; spoke += 1) {
      const angle = (spoke / 12) * PI;
      const at = (radius) => [0, sin(angle) * radius * 0.68 + 1.3, cos(angle) * radius];
      partList.push(rod(at(half), at(half - 1), 0.07, 0x6a7a80));
    }
    for (const side of [-half, half]) partList.push(post(0.35, 0.5, 8, 0, -2.6, side, 0x8a8e90, 10));
    for (const side of [-half * 0.5, 0, half * 0.5]) partList.push(rod([0, sqrt(1 - (side / half) ** 2) * half * 0.68 + 1.3, side], [8, sqrt(1 - (side / half) ** 2) * half * 0.68 + 1.3, side], 0.09, 0x6a7a80));
    own(x, merged(partList));
    const vault = new THREE.CylinderGeometry(half, half, 8, 40, 1, true, -PI / 2, PI).rotateX(-PI / 2).scale(1, 0.68, 1).rotateY(PI / 2).translate(4, 1.3, 0);
    own(x, vault, glassMaterial);
    for (const side of [-1, 1]) {
      // a column in the water
      const z = side * 4.6;
      const at = x + (side > 0 ? 2 : 6);
      const column_ = [post(0.62, 0.7, 12, 0, 0, 0, 0xc8c0ae, 14), box(1.9, 0.4, 1.9, 0, 6.2, 0, 0xe0d8c4), box(1.6, 0.35, 1.6, 0, 0.35, 0, 0x55624c),
                       post(0.9, 0.66, 0.6, 0, 5.75, 0, 0xd8d0bc, 14), rod([0, 4.2, 0], [0, 4.2, -side * 1.2], 0.06, 0x2a2a30)];
      own(at, merged(column_), houseMaterial, [at, -0.5, z]);
      lampList.push({x: at, y: 4.95, z: z - side * 1.2, wake: timeAt(x)});
      lampList.push({x: x + 4, y: 1.45 + sqrt(1 - 0.16) * half * 0.68 - 1.6, z: side * half * 0.4, wake: timeAt(x)});
      // the stalls: a table with round fruit under a striped awning
      for (const step of [1, 5]) {
        const where = side * (halfWidth(x + step) + 1.5);
        const awning = AWNING[floor(random() * 4)];
        const stall = [box(3, 0.16, 1.3, 0, 2.2, 0, 0x7a5a40), box(2.8, 0.8, 0.1, 0, 1.75, -side * 0.6, awning)];
        for (const px of [-1.4, 1.4]) stall.push(post(0.05, 0.05, 2.3, px, 2.45, -side * 0.7, 0x4a3428, 5));
        for (let stripe = 0; stripe < 8; stripe += 1) {
          stall.push(colourIn(new THREE.BoxGeometry(0.4, 0.07, 1.7).rotateX(-side * 0.3).translate(-1.4 + stripe * 0.4, 3.7, -side * 0.2), stripe % 2 ? awning : 0xe8e0cc));
        }
        for (let fruit = 0; fruit < 14; fruit += 1) {
          stall.push(colourIn(new THREE.IcosahedronGeometry(0.17, 1).translate((random() - 0.5) * 2.6, 2.42, (random() - 0.5)), [0xe08a30, 0xc84a3a, 0x9ab848, 0xe0c050][fruit % 4]));
        }
        own(x + step, merged(stall, 3), houseMaterial, [x + step, 0, where]);
      }
    }
  }

  // 8. Under the deep water: pillars of a hall long sunk, some broken, some fallen, and long weeds
  const [deepFrom, deepTo] = stretch("deep");
  const drum = new THREE.CylinderGeometry(0.75, 0.85, 1, 20, 1);
  const flute = drum.attributes.position;
  for (let index = 0; index < flute.count; index += 1) {
    const angle = atan2(flute.getZ(index), flute.getX(index));
    const pull = 1 - abs(sin(angle * 10)) * 0.1;
    flute.setXYZ(index, flute.getX(index) * pull, flute.getY(index), flute.getZ(index) * pull);
  }
  drum.computeVertexNormals();
  for (let x = deepFrom - 10; x < deepTo + 10; x += 5.5) {
    for (const side of [-1, 1]) {
      const z = side * (halfWidth(x) - 1.8 - random() * 2.4);
      const high = 4 + random() * 7;
      const partList = [colourIn(drum.clone().scale(1, high, 1).translate(0, high / 2, 0), 0xa8c0b4), box(2.1, 0.5, 2.1, 0, 0.25, 0, 0x8aa098)];
      if (random() < 0.6) {                // a capital with an urn on it
        partList.push(box(2.1, 0.45, 2.1, 0, high + 0.2, 0, 0xc0d4c8));
        const urn = [[0.25, 0], [0.6, 0.3], [0.7, 0.8], [0.35, 1.25], [0.28, 1.5], [0.5, 1.65]].map(([r, y]) => new THREE.Vector2(r, y));
        partList.push(colourIn(new THREE.LatheGeometry(urn, 14).translate(0, high + 0.4, 0), 0xb8a488));
      } else {
        partList.push(colourIn(new THREE.ConeGeometry(0.75, 1.2, 7).rotateZ(0.5).translate(0.15, high + 0.4, 0), 0xa8c0b4));
      }
      if (random() < 0.35) partList.push(colourIn(drum.clone().scale(0.9, 3, 0.9).rotateZ(PI / 2 - 0.2).translate(-side * 2, 0.8, 2), 0x9ab0a8));
      const pillar = own(x, merged(partList, 3), houseMaterial, [x + random() * 2, -13.3, z]);
      pillar.rotation.z = (random() - 0.5) * 0.12;
    }
  }
  const blade = new THREE.PlaneGeometry(0.2, 1, 1, 10).translate(0, 0.5, 0);
  const bend = blade.attributes.position;
  for (let index = 0; index < bend.count; index += 1) {
    const y = bend.getY(index);
    bend.setXYZ(index, bend.getX(index) * (1 - y * 0.85) + sin(y * 6) * 0.14 * y, y, sin(y * 3.4) * 0.16);
  }
  blade.computeVertexNormals();
  const weedGeometry = mapByPlace(colourIn(blade, 0x2e6a50), 2);
  for (let tuft = 0; tuft < 420; tuft += 1) {
    const x = deepFrom - 30 + random() * (deepTo - deepFrom + 60);
    const z = (random() * 2 - 1) * (halfWidth(x) - 0.6);
    for (let leaf = 0; leaf < 5; leaf += 1) {
      put(x, "weed", {x: x + random() - 0.5, y: -(placeAt(x) === "deep" ? 13.6 : 5.6), z: z + random() - 0.5, turn: random() * PI, size: 1, tall: 1.2 + random() * 3.4, tone: 0.7 + random() * 0.8});
    }
  }

  // 9. The round basin: ships at anchor, their keels deep in the water and their chains down to the floor
  const [basinFrom, basinTo] = stretch("basin");
  const shipHull = new THREE.SphereGeometry(1, 30, 14, 0, PI * 2, PI / 2, PI / 2).scale(7, 3.1, 2.4).translate(0, 0.9, 0);
  const shipPlace = shipHull.attributes.position;
  for (let index = 0; index < shipPlace.count; index += 1) shipPlace.setY(index, shipPlace.getY(index) + abs(shipPlace.getX(index) / 7) ** 3 * 1.3);
  shipHull.computeVertexNormals();
  const shipParts = [colourIn(shipHull, 0x7a4a34), box(12, 0.18, 3.6, 0, 1.05, 0, 0x5a4030), box(9, 0.3, 4.95, 0, 0.6, 0, 0xc8a060),
                     box(2.6, 1.2, 2.4, -4, 1.7, 0, 0x8a6a50), box(3, 0.2, 2.8, -4, 2.4, 0, 0x6a3a30), box(0.25, 2.2, 0.5, 0, -2.2, 0, 0x4a3026),
                     rod([6.6, 2.1, 0], [9.6, 3.4, 0], 0.12, 0x6a4a34)];
  for (const [x, tall] of [[-1.2, 12], [3, 9.5]]) {
    shipParts.push(post(0.1, 0.2, tall, x, 1 + tall / 2, 0, 0x6a4a34), rod([x, 1.4, 0], [x - 3.2, tall * 0.62, 0], 0.3, 0xd8d0bc),
                   rod([x, tall + 0.6, 0], [x + 4, 1.6, 0], 0.025, 0x1a1a20), rod([x, tall + 0.6, 0], [x - 4.2, 1.6, 0], 0.025, 0x1a1a20),
                   box(1.1, 0.5, 0.04, x + 0.6, tall + 1, 0, 0xc84a44));
  }
  const shipGeometry = merged(shipParts, 4);
  const linkGeometry = mapByPlace(colourIn(new THREE.TorusGeometry(0.34, 0.085, 6, 12).scale(0.72, 1, 1), 0x8a9098), 2);
  const shipList = [];
  for (let x = basinFrom + 6, number = 0; x < basinTo; x += 17, number += 1) {
    const side = number % 2 ? 1 : -1;
    const z = side * (halfWidth(x) - 8);
    const turn = side * 0.12 + (random() - 0.5) * 0.2;
    own(x, shipGeometry, houseMaterial, [x, 0, z]).rotation.y = turn;
    shipList.push({x, z});
    lampList.push({x: x - 5.6, y: 3.6, z, wake: timeAt(x)});
    for (const end of [1, -1]) {                      // a chain at each end, running down and away
      for (let link = 0; link < 17; link += 1) {
        const share = link / 16;
        const chain = own(x, linkGeometry, houseMaterial, [x + end * (5.8 + share * 3.2), 0.9 - share * 6.2, z + share * end * side * 1.4]);
        chain.rotation.set(0, link % 2 ? PI / 2 : 0, end * 0.45);
      }
    }
  }

  // 10. The weir: a sill of stone across the canal, the white water that pours down its face, and rocks below it
  const weirX = route.weirX;
  const sillHalf = halfWidth(weirX);
  own(weirX, merged([box(2.2, 3, sillHalf * 2, 1.4, -0.7, 0, 0x9aa4ac), ...[-1, -0.5, 0, 0.5, 1].map((at) => box(2.6, 1.6, 1.1, 1.4, 0.9, at * (sillHalf - 0.6), 0xb8c0c4))]));
  const fall = new THREE.PlaneGeometry(1, 1, 16, 60).rotateX(-PI / 2);
  const fallPlace = fall.attributes.position;
  for (let index = 0; index < fallPlace.count; index += 1) {
    const down = 0.5 - fallPlace.getX(index);                  // 0 at the sill's top, 1 where it meets the water below
    fallPlace.setXYZ(index, 0.6 - down * 4.4, 0.95 * (1 - down * down) + 0.03, fallPlace.getZ(index) * sillHalf * 2);
  }
  fall.computeVertexNormals();
  own(weirX, fall, new THREE.ShaderMaterial({uniforms: {now: shared.now, kick: shared.kick}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vAt; varying vec2 vUv; void main() { vUv = uv; vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }",
    fragmentShader: `uniform float now, kick; varying vec3 vAt; varying vec2 vUv;
      float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float run = vAt.x * 0.55 + now * 3.4;
        float streak = grain(vec2(vAt.z * 3.1, run)) * 0.65 + grain(vec2(vAt.z * 9.0, run * 2.6)) * 0.35;
        float white = smoothstep(0.42, 0.72, streak);
        gl_FragColor = vec4(mix(vec3(0.05, 0.22, 0.3), vec3(0.7, 0.86, 0.95) * (0.85 + kick * 0.3), white), 0.55 + white * 0.4);
      }`}));
  const rockGeometry = new THREE.IcosahedronGeometry(1, 2);
  const lump = rockGeometry.attributes.position;
  for (let index = 0; index < lump.count; index += 1) {
    const rough = 1 + sin(lump.getX(index) * 6.1 + lump.getY(index) * 4.3) * sin(lump.getZ(index) * 5.7) * 0.3;
    lump.setXYZ(index, lump.getX(index) * rough, lump.getY(index) * rough, lump.getZ(index) * rough);
  }
  rockGeometry.computeVertexNormals();
  const rock = mapByPlace(colourIn(rockGeometry, 0x8a92a4), 2);
  for (let index = 0; index < 46; index += 1) {
    const side = index % 2 ? 1 : -1;
    const z = side * (2.8 + random() * (sillHalf - 3.2));          // the middle stays open for the shoals
    put(weirX, "rock", {x: weirX - 4 - random() * 6, y: -0.55 + random() * 0.4, z, turn: random() * 6, size: 0.4 + random() * 0.9, tone: 0.6 + random() * 0.6});
  }

  // 11. Where it rains the gutters run over: ropes of water from the eaves into the canal
  const spoutList = [];
  if (rainX > -1e4) {
    const spoutMaterial = new THREE.ShaderMaterial({uniforms: {now: shared.now}, transparent: true, depthWrite: false,
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float now; varying vec2 vUv;
        void main() {
          float drops = 0.5 + 0.5 * sin(vUv.x * 60.0 - now * 22.0 + sin(vUv.y * 12.0) * 2.0);
          gl_FragColor = vec4(vec3(0.6, 0.76, 1.0), 0.16 + drops * drops * 0.55);
        }`});
    for (let x = rainX - 45; x < rainX + 45; x += 5.6) {
      for (const side of [-1, 1]) {
        const half = halfWidth(x);
        const curve = new THREE.QuadraticBezierCurve3(V(x, 6.6, side * (half + 1)), V(x, 6.4, side * (half - 0.6)), V(x, 0, side * (half - 1.5)));
        spoutList.push(own(x, new THREE.TubeGeometry(curve, 20, 0.13, 6), spoutMaterial, [0, 0, 0]));
        own(x, colourIn(new THREE.BoxGeometry(0.28, 0.16, 1.4).translate(x, 6.62, side * (half + 1.2)), 0x8a6a50), bothSides, [0, 0, 0]);
      }
    }
  }

  // 12. Build the meshes of each stretch
  const dummy = new THREE.Object3D();
  const colour = new THREE.Color();
  const geometryDict = {stairs: stepGeometry, boat: boatGeometry, post: postGeometry, weed: weedGeometry, rock};
  // the lit glass of each lantern, between its collar and its roof
  geometryDict.glass = new THREE.CylinderGeometry(0.19, 0.13, 0.31, 8).translate(0, 3.06, 0);
  const lanternGlass = new THREE.MeshBasicMaterial({color: 0xffb860});
  const weedMaterial = lightUp(new THREE.MeshStandardMaterial({vertexColors: true, side: THREE.DoubleSide, emissive: 0x06201a}), shared);
  const ribbonMaterial = {ground: groundMaterial, cap: capMaterial, wall: wallMaterial, side: wallMaterial, moss: mossMaterial};
  const instanced = (geometry, material, itemList) => {
    const mesh = new THREE.InstancedMesh(geometry, material, itemList.length);
    itemList.forEach((item, index) => {
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(0, item.turn, 0);
      dummy.scale.set(item.size, item.tall ?? item.size, item.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, colour.setScalar(item.tone ?? 1));
    });
    mesh.computeBoundingSphere();
    return mesh;
  };
  for (const chunk of chunkList) {
    if (!chunk) continue;
    for (const [name, list] of Object.entries(chunk.lists)) {
      if (name.startsWith("house")) {
        const variant = variantList[Number(name.slice(5))];
        chunk.group.add(instanced(variant.body, houseMaterial, list));
        const panes = variant.panes.clone();
        panes.setAttribute("aWake", new THREE.InstancedBufferAttribute(new Float32Array(list.map((item) => item.wake)), 1));
        panes.setAttribute("aColumn", new THREE.InstancedBufferAttribute(new Float32Array(list.map((item) => item.column)), 1));
        chunk.group.add(instanced(panes, paneMaterial, list));
      } else if (geometryDict[name]) {
        chunk.group.add(instanced(geometryDict[name], name === "weed" ? weedMaterial : name === "glass" ? lanternGlass : houseMaterial, list));
      } else {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(list.flat(2), 3));
        geometry.computeVertexNormals();
        if (name === "ground" || name === "cap") {
          // Every quad of these looks up. One bank's triangles are wound the other way round, and a two-sided material
          // turns the normal of a back face over, so those are wound again, or that bank is lit from below and black.
          const {position, normal} = geometry.attributes;
          for (let index = 0; index < normal.count; index += 3) {
            const up = normal.getY(index);
            if (name === "cap" && abs(up) <= 0.5) continue;
            if (up < 0) {
              const [x, y, z] = [position.getX(index + 1), position.getY(index + 1), position.getZ(index + 1)];
              position.setXYZ(index + 1, position.getX(index + 2), position.getY(index + 2), position.getZ(index + 2));
              position.setXYZ(index + 2, x, y, z);
            }
            for (let corner = index; corner < index + 3; corner += 1) normal.setXYZ(corner, 0, 1, 0);
          }
        }
        mapByPlace(geometry, name === "ground" ? 9 : 6);
        chunk.group.add(new THREE.Mesh(geometry, ribbonMaterial[name]));
      }
    }
  }

  // 13. The lamps' lights: dim until the shoals have passed
  const lampGeometry = new THREE.BufferGeometry();
  lampGeometry.setAttribute("position", new THREE.Float32BufferAttribute(lampList.flatMap((lamp) => [lamp.x, lamp.y - 1.45, lamp.z]), 3));
  lampGeometry.setAttribute("aWake", new THREE.Float32BufferAttribute(lampList.map((lamp) => lamp.wake), 1));
  const lamps = new THREE.Points(lampGeometry, new THREE.ShaderMaterial({uniforms: {now: shared.now, kick: shared.kick, tall: {value: 900}}, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aWake; uniform float now, kick, tall; varying float vLit;
      void main() {
        vec4 seen = viewMatrix * vec4(position, 1.0);
        vLit = 0.14 + smoothstep(aWake, aWake + 0.3, now) * (0.86 + 1.5 * exp(-max(0.0, now - aWake) * 2.0)) * (1.0 + kick * 0.25);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(tall * 1.5 / -seen.z, 3.0, 120.0);
      }`,
    fragmentShader: `varying float vLit;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vec3(1.0, 0.68, 0.3) * vLit * (exp(-r * r * 40.0) * 1.3 + pow(max(0.0, 1.0 - r), 3.0) * 0.32), 1.0);
      }`}));
  lamps.frustumCulled = false;
  group.add(lamps);

  const show = (centreX, reach) => {
    for (const chunk of chunkList) if (chunk) chunk.group.visible = abs(chunk.x - centreX) < reach + CHUNK / 2;
  };
  // is this point inside a house or a tower?
  const houses = chunkList.filter(Boolean).flatMap((chunk) => Object.entries(chunk.lists).filter(([name]) => name.startsWith("house"))
    .flatMap(([name, list]) => list.map((item) => ({x: item.x, y: item.y, z: item.z, size: item.size, high: variantList[Number(name.slice(5))].high,
                                                    half: variantList[Number(name.slice(5))].half}))));
  const isInside = (point) => houses.some((one) => abs(point.x - one.x) < one.half * one.size && abs(point.z - one.z) < 2.6 * one.size &&
                                                  point.y < one.y + one.high * one.size && point.y > -1);

  paneMaterial.uniforms.allAt.value = route.eventList.find((event) => event.name === "fly")?.from ?? 1e5;
  const setFog = (density) => { paneMaterial.uniforms.fogDensity.value = density; };

  return {group, show, setFog, isInside, weirX, endX, lamps, bridgeList, pierList, hallFrom, hallTo, shipList, washList, spoutList, equalFrom, columns: column};
}
