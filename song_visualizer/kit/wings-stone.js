// The stone of the effect `wings`: broken rock with slanted breaks, the carved seated rulers with blank slabs for faces and crowns of towers, the
// ruins (walls with arched windows, broken arches and domes, columns, stairs, iron bars, hanging bridges), and the ground with its gorges and
// rivers of lava.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {BUMP, NOISE, buildCopies,buildRock, buildSteel, stoneLight} from "./wings-glsl.js";
import {buildSweep} from "./wings-bird.js";
import {buildRandom, clamp, mix} from "./song.js";

const PERIOD = 900;                   // the ruins and the gorges stand the same again every so far along the way
const wave = (Math.PI * 2) / PERIOD;

// Every vertex moved a little by where it is, so shared corners stay together and no face is flat or true
export function roughen(geometry, amount, grain = 1) {
  const spot = geometry.attributes.position;
  for (let index = 0; index < spot.count; index += 1) {
    const [x, y, z] = [spot.getX(index), spot.getY(index), spot.getZ(index)];
    spot.setXYZ(index, x + Math.sin(y * 3.1 * grain + z * 1.7 * grain) * amount, y + Math.sin(z * 2.7 * grain + x * 2.3 * grain) * amount, z + Math.sin(x * 3.7 * grain + y * 1.3 * grain) * amount);
  }
  geometry.computeVertexNormals();

  return geometry;
}

const faceted = (geometry) => {
  const sharp = geometry.index ? geometry.toNonIndexed() : geometry;
  sharp.computeVertexNormals();
  return sharp;
};

// A broken stone about 1 across: a lump cut by slanted planes, so it has flat breaks and sharp edges, and no two seeds alike
export function buildShard(seed) {
  const random = buildRandom(seed * 97 + 5);
  const geometry = new THREE.IcosahedronGeometry(0.66, 1);
  const spot = geometry.attributes.position;
  const planeList = Array.from({length: 5}, () => ({way: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), far: 0.24 + random() * 0.22}));
  const [stretchX, stretchY] = [0.75 + random() * 0.6, 0.5 + random() * 0.6];
  const point = new THREE.Vector3();
  for (let index = 0; index < spot.count; index += 1) {
    point.fromBufferAttribute(spot, index);
    point.multiplyScalar(1 + Math.sin(point.x * 7 + seed) * Math.sin(point.y * 8 + seed * 2) * 0.35 + Math.sin(point.z * 11) * 0.12);
    for (const {way, far} of planeList) {
      const over = point.dot(way) - far;
      if (over > 0) point.addScaledVector(way, -over);
    }
    spot.setXYZ(index, point.x * stretchX, point.y * stretchY, point.z);
  }

  return faceted(geometry);
}

// A dressed block that time has bent: for arches, fingers and piers
export const buildRoughBox = () => roughen(new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), 0.035, 2.3);

// A body through rings [height, middle x, middle z, half width, half depth], its corners squared, with folds that run down it
function buildLoft(stationList, {around = 48, along = 6, square = 0.75, fold = 0, folds = 14} = {}) {
  const positionList = [];
  const indexList = [];
  const rows = (stationList.length - 1) * along;
  for (let row = 0; row <= rows; row += 1) {
    const place = row / along;
    const [one, two] = [stationList[Math.floor(Math.min(place, stationList.length - 1.001))], stationList[Math.min(Math.floor(place) + 1, stationList.length - 1)]];
    const share = place === stationList.length - 1 ? 1 : place % 1;
    const [y, x, z, w, d] = one.map((value, column) => mix(value, two[column], share));
    for (let step = 0; step <= around; step += 1) {
      const angle = (step / around) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const crease = 1 + fold * (Math.abs(Math.sin(angle * folds / 2 + Math.sin(y * 0.05) * 1.4)) - 0.6);
      positionList.push(x + Math.sign(c) * Math.abs(c) ** square * w * crease, y, z + Math.sign(s) * Math.abs(s) ** square * d * crease);
    }
    if (row === rows) break;
    for (let step = 0; step < around; step += 1) {
      const a = row * (around + 1) + step;
      indexList.push(a, a + around + 1, a + 1, a + 1, a + around + 1, a + around + 2);
    }
  }
  for (const [row, turn] of [[0, 1], [rows, -1]]) {                    // closed at both ends
    const centre = positionList.length / 3;
    const at = stationList[row ? stationList.length - 1 : 0];
    positionList.push(at[1], at[0], at[2]);
    for (let step = 0; step < around; step += 1) {
      const a = row * (around + 1) + step;
      if (turn > 0) indexList.push(centre, a, a + 1);
      else indexList.push(centre, a + 1, a);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();

  return geometry;
}

// An outline [[x, y], ...] made `deep` thick, its cut edges bevelled; `holeList` are openings through it
export function buildSlab(pointList, deep, {bevel = 1, holeList = []} = {}) {
  const shape = new THREE.Shape(pointList.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes = holeList.map((hole) => new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));

  return new THREE.ExtrudeGeometry(shape, {depth: deep, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1}).translate(0, 0, -deep / 2);
}

const roughBall = (w, h, d, seed) => roughen(new THREE.SphereGeometry(1, 20, 14), 0.08, 3 + seed).scale(w, h, d);

const LEAN = 0.2;                                  // how far a ruler's upper body leans forward
const [HIPS, NECK] = [new THREE.Vector3(0, 96, -8), new THREE.Vector3(0, 196, 0)];
const [SIDEWAYS, FORWARD] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)];

// The parts of one seated ruler, facing +z, about 350 high with its towers: {throne, figure} as lists of geometries, and its windows
function planRuler(random) {
  const throne = [];
  const figure = [];
  const windowList = [];
  const put = (list, geometry, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => {
    geometry.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(x, y, z);
    list.push(geometry);
  };
  const limb = (pointList, fromR, toR, {square = 0.7, around = 20, steps = 18, bulge = 0} = {}) =>
    roughen(buildSweep(pointList, (share) => { const r = mix(fromR, toR, share) * (1 + bulge * Math.sin(share * Math.PI)); return [r, r]; }, {square, around, steps}), 0.45, 0.22);
  const block = (w, h, d) => roughen(new THREE.BoxGeometry(w, h, d, Math.ceil(w / 9), Math.ceil(h / 9), Math.ceil(d / 9)), 0.7, 0.19);

  // The throne: broken steps, a back that ends below the shoulders in a jagged edge, and two heavy arms
  for (let step = 0; step < 3; step += 1) put(throne, block(176 - step * 18, 7.4, 128 - step * 16), 0, 3.5 + step * 7, 6);
  put(throne, buildSlab([[-44, 0], [44, 0], [44, 112], [36, 128], [28, 116], [11, 134], [-4, 121], [-19, 138], [-31, 118], [-44, 127]], 16, {bevel: 2.4}), 0, 21, -34);
  for (const side of [-1, 1]) {
    put(throne, buildSlab([[-28, 0], [34, 0], [34, 54], [42, 60], [42, 71], [-28, 71]], 17, {bevel: 3}).rotateY(-Math.PI / 2), side * 68, 21, 6);
    put(throne, roughen(new THREE.CylinderGeometry(10, 10, 21, 22, 3).rotateZ(Math.PI / 2), 0.5, 0.2), side * 68, 83, 45);
    put(throne, buildLoft([[21, side * 82, -30, 9, 10], [90, side * 82, -30, 6.5, 7], [140, side * 82, -30, 7, 7.5], [146, side * 82, -30, 3, 3]], {around: 8, along: 2, square: 0.55}));
    for (let level = 0; level < 5; level += 1) for (let number = 0; number < 4; number += 1) windowList.push({x: side * 77.4, y: 36 + level * 10, z: -12 + number * 11, w: 1.6, h: 4, d: 2.4, ry: 0, band: random()});
  }

  // The legs: long shins that swell to the calf, knees like boulders, broad feet with toes over the step
  for (const side of [-1, 1]) {
    const x = side * 21;
    put(figure, buildLoft([[22, x, 38, 8.5, 9], [34, x, 38, 7.6, 8], [58, x, 36, 11.5, 12.5], [78, x, 37, 9.6, 10], [88, x, 39, 12.6, 13.4], [99, x, 40, 13.4, 14], [105, x, 37, 8, 9]], {around: 28, square: 0.7}));
    put(figure, roughBall(8.5, 7, 5, 1), x, 95, 52);                                        // the knee cap
    put(figure, limb([[x, 91, 40], [x * 0.95, 94, 14], [x * 0.85, 96, -14]], 13, 14.5, {square: 0.65}));
    put(figure, limb([[x, 27, 32], [x, 26.5, 48], [x, 25.5, 60]], 8.4, 6.2, {square: 0.6}).scale(1, 0.72, 1).translate(0, 7.4, 0));
    for (let toe = 0; toe < 4; toe += 1) put(figure, limb([[x - 6.6 + toe * 4.4, 27, 58], [x - 6.6 + toe * 4.4, 25.5, 65], [x - 6.6 + toe * 4.4, 22.5, 67]], 2.3, 1.7, {around: 10, steps: 8}));
  }
  // The cloth that hangs between the knees in deep folds
  const cloth = new THREE.PlaneGeometry(30, 74, 40, 18);
  const spot = cloth.attributes.position;
  for (let index = 0; index < spot.count; index += 1) {
    const [px, py] = [spot.getX(index), spot.getY(index)];
    const low = (37 - py) / 74;
    spot.setXYZ(index, px * (1 - low * 0.12 + 0.2 * (1 - low)), py - (Math.abs(px) < 8 ? low * low * 7 : 0), Math.sin(px * 0.72) * (1.2 + low * 3.4) + Math.sin(py * 0.2 + px * 0.3) * 0.8 - low * 2);
  }
  cloth.computeVertexNormals();
  put(figure, cloth, 0, 58, 40);
  put(figure, limb([[-31, 97, 24], [0, 90, 46], [31, 97, 24]], 3.6, 3.6, {around: 10}));
  // The upper body leans forward from the hips, as if it looked down at what flies before it
  const lean = (geometry) => geometry.translate(0, -96, 8).rotateX(LEAN).translate(0, 96, -8);
  const leaned = (x, y, z) => new THREE.Vector3(x, y, z).sub(HIPS).applyAxisAngle(SIDEWAYS, LEAN).add(HIPS).toArray();
  const body = (geometry, x = 0, y = 0, z = 0, turn = [0, 0, 0]) => {
    put(figure, geometry, x, y, z, turn);
    lean(geometry);
  };
  // The body: a waist, a chest as broad as the throne, a belt, and folds of stone that fall from the shoulders to the lap
  body(buildLoft([[94, 0, -10, 34, 21], [112, 0, -9, 28, 18], [132, 0, -8, 31, 20], [156, 0, -6, 46, 25], [170, 0, -6, 55, 25], [180, 0, -8, 56, 21], [187, 0, -9, 42, 15], [190, 0, -10, 18, 10]],
                 {around: 110, fold: 0.1, folds: 24, square: 0.72}));
  body(limb([[-29, 115, 4], [0, 111, 11], [29, 115, 4]], 4, 4, {around: 10}));
  for (const side of [-1, 1]) {
    for (let fold = 0; fold < 3; fold += 1) {
      body(limb([[side * (47 - fold * 9), 185 - fold * 3, 8], [side * (30 - fold * 7), 166 - fold * 9, 21 - fold], [side * (12 - fold * 2), 140 - fold * 9, 15], [side * (5 + fold * 5), 112, 10 - fold]], 4.4 - fold * 0.5, 2, {around: 10, steps: 30}));
    }
    // Heavy shoulders that rise past the chin, under broken plates
    body(roughBall(27, 20, 23, 2), side * 50, 188, -9);
    body(buildSlab([[-22, -4], [20, -4], [28, 3], [19, 7], [13, 17], [6, 9], [-4, 13], [-12, 6], [-24, 8]], 40, {bevel: 2.4}), side * 54, 201, -9, [0, side < 0 ? Math.PI : 0, -side * 0.22]);
    // Thick arms; the hands grip the ends of the throne's arms
    put(figure, limb([leaned(side * 54, 186, -8), leaned(side * 69, 146, -11), [side * 70, 108, -8]], 17, 12.5, {bulge: 0.14}));
    put(figure, roughBall(14, 13, 14, 3), side * 70, 106, -8);
    put(figure, limb([[side * 70, 104, -8], [side * 70, 101, 18], [side * 67.5, 99, 40]], 14, 10, {bulge: 0.1}));
    put(figure, roughen(new THREE.CylinderGeometry(12, 12, 8, 9, 1).rotateX(Math.PI / 2), 0.4, 0.3), side * 68, 99, 33);
    // The hand lies flat on the arm's end, and four fingers of three joints wrap over its round edge
    put(figure, roughBall(13, 5, 9, 4), side * 67, 96.5, 40);
    for (let finger = 0; finger < 4; finger += 1) {
      const x = side * 67 - 10 + finger * 6.6;
      const reach = [0.94, 1.06, 1.1, 0.9][side > 0 ? 3 - finger : finger];                  // the little finger and the first are the shorter ones
      // the knuckle, the two joints and the tip, each a step further round the arm's end
      const jointList = [96, 56, 14, -26].map((degrees, number) => {
        const turn = THREE.MathUtils.degToRad(number ? 96 - (96 - degrees) * reach : degrees);
        return [x, 83 + Math.sin(turn) * 13.4, 45 + Math.cos(turn) * 13.4];
      });
      put(figure, limb([[side * 67 + (x - side * 67) * 0.5, 98, 33], jointList[0]], 2.2, 3, {around: 10, steps: 8}));          // its tendon on the back of the hand
      for (let part = 0; part < 3; part += 1) {
        put(figure, limb([jointList[part], jointList[part + 1]], 3.1 - part * 0.35, 2.65 - part * 0.35, {around: 12, steps: 12, bulge: -0.07, square: 0.7}));
      }
      // each joint and the tip are closed, no thicker than the finger there
      [[1, 2.65], [2, 2.3], [3, 1.85]].forEach(([joint, round_]) => put(figure, roughBall(round_, round_, round_, finger + joint), ...jointList[joint]));
      const [end, before] = [jointList[3], jointList[2]];
      put(figure, new THREE.BoxGeometry(2.9, 5, 1, 2, 3, 1), x, mix(before[1], end[1], 0.72), mix(before[2], end[2], 0.72) + 2.35);          // the flat nail
    }
    put(figure, limb([[side * 57, 97, 36], [side * 52, 95, 47]], 4.4, 3.4, {around: 12, bulge: -0.18}));        // the thumb, down the inner side
    put(figure, limb([[side * 52, 95, 47], [side * 53.5, 86, 54]], 3.3, 2.3, {around: 12, bulge: -0.18}));
    put(figure, roughBall(0.6, 2.8, 1.9, 5), side * 50.6, 89, 52.5);
  }
  // A high broken collar stands behind the head, which sits low between the shoulders
  body(buildSlab([[-58, 182], [-54, 220], [-40, 210], [-33, 244], [-21, 230], [-13, 256], [13, 254], [21, 228], [34, 246], [41, 210], [53, 222], [58, 182]], 11, {bevel: 2.6}), 0, 0, -30);
  body(limb([[-46, 190, 4], [-22, 180, 17], [0, 172, 20], [22, 180, 17], [46, 190, 4]], 6, 6, {around: 12, steps: 30}));
  // The head: long, narrowing to the chin, a smooth curved face with nothing on it, bowed a little further
  const nod = (geometry) => lean(geometry.translate(0, -196, 0).rotateX(0.14).translate(0, 196, 0));
  const headRings = [[174, 0, 17, 4, 4], [185, 0, 15, 10, 9], [202, 0, 8, 19, 16], [222, 0, 0, 27, 21], [242, 0, -6, 31, 22], [256, 0, -8, 29, 20], [261, 0, -9, 24, 16]];
  const skin = buildLoft(headRings, {around: 56, along: 8, square: 0.88});
  put(figure, skin);
  nod(skin);
  const faceAt = (x, y) => {                 // how far forward the face stands there
    const above = headRings.findIndex((ring) => ring[0] >= y);
    const [one, two] = [headRings[above - 1], headRings[above]];
    const [, , z, w, d] = one.map((value, column) => mix(value, two[column], (y - one[0]) / (two[0] - one[0])));
    return z + d * Math.max(0, 1 - Math.min(1, Math.abs(x) / w) ** 2.3) ** 0.44;
  };
  for (const pointList of [[[-11, 253], [-7, 243], [-9, 234], [-3, 225], [-5, 216], [-1, 205]], [[12, 209], [8, 217], [10, 225], [6, 233]], [[-7, 234], [-13, 229], [-15, 222]]]) {
    const crack = buildSweep(pointList.map(([x, y]) => [x, y, faceAt(x, y) + 0.25]), (share) => [0.7 * (1 - share) + 0.12, 0.7 * (1 - share) + 0.12], {around: 6, steps: 30});
    put(throne, crack);
    nod(crack);
  }
  // The crown grows straight out of the head, broad and jagged: towers of different heights with small lit windows, thorns between them
  [34, 66, 28, 96, 48, 74, 22].forEach((high, number) => {
    const place = number - 3;
    const wide = place ? 11 - Math.abs(place) * 1.1 : 14;
    const foot = new THREE.Vector3(place * 10.5, 259 - place * place * 1.9, -2 - Math.abs(place) * 2.4);
    const stand = (geometry) => geometry.rotateZ(-place * 0.14).translate(foot.x, foot.y, foot.z);
    const parts = [new THREE.CylinderGeometry(wide * 0.56, wide, high, 6, 3).translate(0, high / 2, 0), new THREE.ConeGeometry(wide * 0.72, wide * (1.8 + (number % 2)), 6).translate(0, high + wide * (0.9 + (number % 2) * 0.5), 0),
                   new THREE.CylinderGeometry(wide * 0.95, wide * 0.7, 2.6, 6).translate(0, high * 0.72, 0)];
    for (const geometry of parts) {
      stand(geometry);
      put(figure, roughen(geometry, 0.45, 0.45));
      nod(geometry);
    }
    for (const at of [-wide * 0.55, wide * 0.55]) {                      // thorns between the towers
      const thorn = new THREE.ConeGeometry(wide * 0.28, wide * 2.6, 4).translate(at, wide * 1.4, wide * 0.4);
      stand(thorn);
      put(figure, thorn);
      nod(thorn);
    }
    for (let level = 0; level < 3; level += 1) {
      const up = high * (0.16 + level * 0.23);
      const spot = new THREE.Vector3(0, up, mix(wide, wide * 0.56, up / high) * 0.93);
      spot.applyAxisAngle(FORWARD, -place * 0.14).add(foot);
      spot.sub(NECK).applyAxisAngle(SIDEWAYS, 0.14).add(NECK).sub(HIPS).applyAxisAngle(SIDEWAYS, LEAN).add(HIPS);
      windowList.push({x: spot.x, y: spot.y, z: spot.z, w: wide * 0.3, h: wide * 0.66, d: 1, rx: LEAN + 0.14, band: random()});
    }
  });

  return {throne, figure, windowList};
}

const BANDS = [-20, 56, 103, 138, 170, 199, 262, 500];      // the heights at which the great ruler is cut
const CUT_SIZES = [[62, 40], [42, 30], [27, 18], [44, 22], [12, 10], [22, 9]];

// Rulers of one carving. Each is cut into bands of height, so one can be cut apart: `band` turns about its own middle
export function buildRulerMaker(random) {
  const {throne, figure, windowList} = planRuler(random);
  const dark = buildRock(0x46464a, {edged: false, rim: 0.55, streak: 1});
  const pale = buildRock(0x8c8c8e, {edged: false, rim: 1, streak: 0.8});
  const slice = (geometryList) => {
    const whole = mergeGeometries(geometryList.map((geometry) => {
      const sharp = geometry.index ? geometry.toNonIndexed() : geometry;
      sharp.deleteAttribute("uv");
      sharp.clearGroups();
      return sharp;
    }));
    const [spot, normal] = [whole.attributes.position, whole.attributes.normal];
    const partList = BANDS.slice(1).map(() => ({position: [], normal: []}));
    for (let index = 0; index < spot.count; index += 3) {
      const middle = (spot.getY(index) + spot.getY(index + 1) + spot.getY(index + 2)) / 3;
      const part = partList[BANDS.findIndex((low, number) => middle >= low && middle < BANDS[number + 1])];
      if (!part) continue;
      for (let corner = index; corner < index + 3; corner += 1) {
        part.position.push(spot.getX(corner), spot.getY(corner), spot.getZ(corner));
        part.normal.push(normal.getX(corner), normal.getY(corner), normal.getZ(corner));
      }
    }
    return partList.map(({position, normal: list}, number) => {
      if (!position.length) return null;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(list, 3));
      geometry.translate(0, -Math.min(BANDS[number] + 26, (BANDS[number] + BANDS[number + 1]) / 2), 0);
      return geometry;
    });
  };
  const [throneParts, figureParts] = [slice(throne), slice(figure)];
  const box = new THREE.BoxGeometry(1, 1, 1);
  // The hot face of a cut: a broken round edge
  const cutShape = new THREE.Shape(Array.from({length: 30}, (_, number) => {
    const angle = (number / 30) * Math.PI * 2;
    const far = 0.82 + (number % 2) * 0.2 + Math.sin(number * 2.7) * 0.1;
    return new THREE.Vector2(Math.cos(angle) * far, Math.sin(angle) * far);
  }));
  const cutGeometry = new THREE.ShapeGeometry(cutShape).rotateX(-Math.PI / 2);
  const rimGeometry = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true);

  return (isGreat = false) => {
    const group = new THREE.Group();
    const lampMaterial = new THREE.MeshBasicMaterial({color: 0xffffff});
    const cutMaterial = new THREE.MeshBasicMaterial({color: 0x000000, side: THREE.DoubleSide});
    const bandList = BANDS.slice(1).map((top, number) => {
      const band = new THREE.Group();
      const middle = Math.min(BANDS[number] + 26, (BANDS[number] + top) / 2);
      for (const [geometry, material] of [[throneParts[number], dark], [figureParts[number], pale]]) {
        if (!geometry) continue;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.receiveShadow = true;
        band.add(mesh);
      }
      const lit = windowList.filter(({y}) => y >= BANDS[number] && y < top);
      const lamps = buildCopies(box, lampMaterial, lit.map((one) => ({...one, y: one.y - middle, colour: 0x000000})));
      band.add(lamps);
      const cutList = [];
      if (isGreat) {
        for (const [boundary, height] of [[number, BANDS[number]], [number + 1, top]]) {
          const size = CUT_SIZES[boundary - 1];
          if (!size) continue;
          const cut = new THREE.Mesh(cutGeometry, cutMaterial);
          cut.scale.set(size[0], 1, size[1]);
          cut.position.set(0, height - middle, -8 + Math.max(0, height - HIPS.y) * Math.tan(LEAN));
          // a hot rim round the cut as well, which is seen from the side
          const edge = new THREE.Mesh(rimGeometry, cutMaterial);
          edge.scale.set(size[0] * 1.02, 2.6, size[1] * 1.05);
          edge.position.copy(cut.position);
          for (const one of [cut, edge]) {
            one.visible = false;
            band.add(one);
            cutList.push(one);
          }
        }
      }
      band.position.y = middle;
      group.add(band);
      return {band, lamps, lit, middle, cutList};
    });
    const colour = new THREE.Color();
    return {group, bandList,
      // Each window listens to one band of the song and burns warm where it is loud
      light(bandOf, dim = 1) {
        for (const {lamps, lit} of bandList) {
          lit.forEach(({band}, number) => {
            const level = bandOf(band);
            lamps.setColorAt(number, colour.setRGB(1.0, 0.56, 0.18).multiplyScalar((0.04 + level ** 2 * 3) * dim));
          });
          if (lit.length) lamps.instanceColor.needsUpdate = true;
        }
      },
      // The faces of the cuts glow as they part, and cool
      cut(glow) {
        cutMaterial.color.setRGB(9, 6.2, 3).multiplyScalar(glow);              // white-hot
        for (const {cutList} of bandList) for (const one of cutList) one.visible = glow > 0.01;
      },
    };
  };
}

// The height of the ground, the same here and in the shader: rough plates, and gorges of the three rivers and across them
export function groundAt(x, z) {
  const river = Math.abs(x - 72 * Math.sin(z * wave) - 30 * Math.sin(z * wave * 2 + 1.3));
  const outer = Math.abs(Math.abs(x) - 310 - 60 * Math.sin(z * wave + 2));
  const across = Math.abs(z - 450 * Math.round(z / 450) - 45 * Math.sin(x * 0.013));
  const step = (from, to, value) => { const share = clamp((value - from) / (to - from)); return share * share * (3 - 2 * share); };
  const gorge = Math.max(step(36, 17, river), step(42, 20, outer), step(28, 12, across));
  const rough = Math.sin(x * 0.071) * Math.sin(z * wave * 11) * 3.4 + Math.sin(x * 0.023 + z * wave * 4) * 3 + Math.sin(x * 0.19 + z * wave * 27) * 1.1;
  // the walls of a gorge go down in four ledges
  const ledge = (Math.floor(gorge * 4) + step(0.5, 0.95, gorge * 4 - Math.floor(gorge * 4))) / 4;

  return rough * (1 - gorge) - ledge * 62;
}

const GROUND_GLSL = `
  float groundAt(vec2 at) {
    float x = at.x, z = at.y;
    float river = abs(x - 72.0 * sin(z * ${wave}) - 30.0 * sin(z * ${wave * 2} + 1.3));
    float outer = abs(abs(x) - 310.0 - 60.0 * sin(z * ${wave} + 2.0));
    float across = abs(z - 450.0 * floor(z / 450.0 + 0.5) - 45.0 * sin(x * 0.013));
    float gorge = max(max(smoothstep(36.0, 17.0, river), smoothstep(42.0, 20.0, outer)), smoothstep(28.0, 12.0, across));
    float rough = sin(x * 0.071) * sin(z * ${wave * 11}) * 3.4 + sin(x * 0.023 + z * ${wave * 4}) * 3.0 + sin(x * 0.19 + z * ${wave * 27}) * 1.1;
    float ledge = (floor(gorge * 4.0) + smoothstep(0.5, 0.95, fract(gorge * 4.0))) / 4.0;
    return rough * (1.0 - gorge) - ledge * 62.0;
  }
  // where a point of the ground is read: pushed about, so no edge runs straight
  vec2 bentAt(vec2 at) {
    return at + vec2(sin(at.y * 0.11 + at.x * 0.05), sin(at.x * 0.13 - at.y * 0.04)) * 3.0 + vec2(sin(at.y * 0.47 + at.x * 0.13), sin(at.x * 0.41 - at.y * 0.23)) * 1.3;
  }`;

// The ground with its gorges, the lava that runs in them, and the ruins in rows again every `PERIOD` along the way
export function buildGround(random) {
  const group = new THREE.Group();
  const uniforms = {ember: {value: 0.7}, time: {value: 0}, lava: stoneLight.lava};
  const floorMaterial = new THREE.MeshStandardMaterial({color: 0x6c6a68, roughness: 0.93, flatShading: true});
  floorMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {indirect: stoneLight.indirect});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vWorld;\n${GROUND_GLSL}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 placed = (modelMatrix * vec4(position, 1.0)).xyz;
        transformed.y += groundAt(bentAt(placed.xz));
        vWorld = vec3(placed.x, transformed.y, placed.z);`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vWorld; uniform float ember, indirect; uniform vec3 lava;\n${NOISE}\n${BUMP}`)
      // broken rock close by: lumps, chips and cracks in the light
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float near_ = clamp(1.0 - length(fwidth(vWorld)) * 0.3, 0.0, 1.0);
        float lumps = fbm3(vWorld * 0.3) * 2.2 + abs(noise3(vWorld * 0.8) - 0.5) * 1.1 - (1.0 - smoothstep(0.0, 0.05, abs(noise3(vWorld * 0.21 + noise3(vWorld * 1.1) * 0.6) - 0.5))) * 0.8 + noise3(vec3(vWorld.x * 0.08, vWorld.y * 0.9, vWorld.z * 0.08)) * 0.9;
        normal = bumpBy(-vViewPosition, normal, lumps * near_ * 0.9);`)
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix(indirect, 1.0, 0.25);`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float strata = noise3(vec3(vWorld.x * 0.02, vWorld.y * 0.55, vWorld.z * 0.02));
        float grain = fbm3(vWorld * 0.09);
        float seam = 1.0 - smoothstep(0.0, 0.03, abs(noise3(vWorld * 0.045 + noise3(vWorld * 0.2) * 0.8) - 0.5));
        diffuseColor.rgb *= (0.45 + grain * 0.95 + (strata - 0.5) * 0.7 * smoothstep(-2.0, -12.0, vWorld.y)) * (1.0 - seam * 0.6);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float deep = smoothstep(-12.0, -60.0, vWorld.y);
        totalEmissiveRadiance += lava * (pow(deep, 2.4) * 1.5 + deep * 0.1) * (0.35 + fbm3(vWorld * 0.13) * 1.3);
        totalEmissiveRadiance += lava * ember * seam * smoothstep(0.56, 0.75, fbm3(vWorld * 0.011)) * 1.4 * step(-8.0, vWorld.y);`);
  };
  // the grid is fine under the lens and wide far off
  const grid = new THREE.PlaneGeometry(2, 2, 560, 560).rotateX(-Math.PI / 2);
  const gridSpot = grid.attributes.position;
  const spread = (share) => share * (0.2 + 0.8 * share * share) * 1800;
  for (let index = 0; index < gridSpot.count; index += 1) gridSpot.setXYZ(index, spread(gridSpot.getX(index)), 0, spread(gridSpot.getZ(index)));
  const floor = new THREE.Mesh(grid, floorMaterial);
  floor.frustumCulled = false;
  floor.receiveShadow = true;
  const river = new THREE.Mesh(new THREE.PlaneGeometry(5600, 5600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {...uniforms, fogColour: {value: new THREE.Color()}},
    vertexShader: "varying vec3 at; varying float far; void main() { vec4 world = modelMatrix * vec4(position, 1.0); at = world.xyz; vec4 seen = viewMatrix * world; far = -seen.z; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `${NOISE}${GROUND_GLSL} uniform float time; uniform vec3 lava, fogColour; varying vec3 at; varying float far;
      float ripple(vec2 spot) { return noise3(vec3(spot * 0.19 + vec2(0.0, -time * 0.7), time * 0.35)) + noise3(vec3(spot * 0.55 - vec2(time * 0.5, time * 1.1), time * 0.6)) * 0.45; }
      void main() {
        float depth = at.y - groundAt(bentAt(at.xz));                   // of the river at this point
        vec2 flow = at.xz * 0.055 + vec2(sin(at.z * 0.02) * 0.6, -time * 0.45);
        float crust = fbm3(vec3(flow, time * 0.08) + fbm3(vec3(flow * 2.1, time * 0.12)));
        float hot = smoothstep(0.62, 0.4, crust);
        float vein = 1.0 - smoothstep(0.0, 0.06, abs(crust - 0.55));
        vec3 colour = lava * (0.08 + hot * 1.5 + vein * 1.1) +vec3(1.0, 0.85, 0.5) * pow(max(hot, 0.0), 6.0) * 0.45 * step(0.2, lava.r);
        // where the light has no colour, in the falls, the river is a pale stream and never black patches
        float high = max(lava.r, max(lava.g, lava.b));
        float pale = 1.0 - smoothstep(0.1, 0.6, (high - min(lava.r, min(lava.g, lava.b))) / max(high, 0.001));
        // there it is water: waves that run, the sky in them, dark where it is deep, white where it breaks on the rock
        vec3 wet = normalize(vec3((ripple(at.xz) - ripple(at.xz + vec2(1.6, 0.0))) * 1.3, 1.0, (ripple(at.xz) - ripple(at.xz + vec2(0.0, 1.6))) * 1.3));
        vec3 view = normalize(cameraPosition - at);
        vec3 bounced = reflect(-view, wet);
        float mirror = 0.12 + 0.88 * pow(1.0 - clamp(dot(wet, view), 0.0, 1.0), 3.0);
        vec3 skyIn = mix(fogColour * 1.5, fogColour * 0.55, clamp(bounced.y, 0.0, 1.0)) + pow(max(dot(bounced, normalize(vec3(-0.3, 0.55, -0.6))), 0.0), 60.0) * 1.6;
        vec3 water = mix(fogColour * mix(0.34, 0.1, smoothstep(0.0, 13.0, depth)), skyIn, clamp(mirror + (ripple(at.xz * 1.6) - 0.72) * 0.22, 0.0, 1.0));
        float foam = (1.0 - smoothstep(1.0, 8.0, depth + (ripple(at.xz * 3.1) - 0.7) * 9.0)) * smoothstep(0.35, 0.75, noise3(vec3(at.xz * 0.6, time * 1.4)));
        colour = mix(colour, mix(water, vec3(0.85), foam), pale);
        gl_FragColor = vec4(mix(colour, fogColour, smoothstep(300.0, 2400.0, far) * 0.8), 1.0);
      }`,
  }));
  river.position.y = -48;
  river.frustumCulled = false;
  group.add(floor, river);

  const rock = buildRock(0x8a847a, {edged: false, streak: 0.6});
  const masonry = buildRock(0x9a9284, {edged: false, side: THREE.DoubleSide});
  const iron = buildSteel(0x3a302a, {metalness: 0.8, roughness: 0.55, rim: 0.5});
  const tone = () => new THREE.Color().setHSL(0.05 + random() * 0.09, 0.08, 0.5 + random() * 0.4);
  const place = (width, most = 440) => {                  // somewhere on solid ground beside the way
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const x = (random() < 0.5 ? -1 : 1) * (26 + random() * most);
      const z = -random() * PERIOD;
      if ([[0, 0], [width, 0], [-width, 0], [0, width], [0, -width]].every(([dx, dz]) => groundAt(x + dx, z + dz) > -9)) return {x, z, y: groundAt(x, z) - 1.5};
    }
    return {x: 600, z: -random() * PERIOD, y: -1};
  };
  const meshList = [];
  const lay = (geometry, material, list) => meshList.push(buildCopies(geometry, material, list));

  // Walls of fallen houses: a jagged top and arched windows
  const windowHole = (x, y, w, h) => [[x - w, y], [x - w, y + h], [x - w * 0.6, y + h + w * 0.9], [x, y + h + w * 1.2], [x + w * 0.6, y + h + w * 0.9], [x + w, y + h], [x + w, y]];
  [[[-16, 0], [16, 0], [16, 24], [11, 31], [9, 26], [3, 46], [-2, 38], [-6, 49], [-12, 33], [-16, 36]],
   [[-20, 0], [20, 0], [20, 41], [14, 37], [13, 45], [6, 30], [-1, 33], [-7, 19], [-13, 27], [-20, 18]],
   [[-13, 0], [13, 0], [13, 58], [8, 63], [5, 55], [-2, 66], [-6, 52], [-13, 57]]].forEach((outline, number) => {
    const holeList = [[-7, 5], [7, 5], [-7, 20], ...(number === 2 ? [[7, 20], [-6, 36], [6, 36]] : [])].map(([x, y]) => windowHole(x, y, 2.8, 6));
    lay(buildSlab(outline, 4.2, {bevel: 0.5, holeList: number === 1 ? holeList.slice(0, 2) : holeList}), masonry,
        Array.from({length: 22}, () => ({...place(14), ry: random() * Math.PI, rz: (random() - 0.5) * 0.14, w: 0.7 + random() * 0.8, h: 0.6 + random() * 0.9, d: 1, colour: tone()})));
  });
  // Broken arches, domes, columns and stairs
  for (const reach of [0.62, 0.86]) {
    const arc = Array.from({length: 9}, (_, number) => [Math.cos(number / 8 * Math.PI * reach) * 12, 14 + Math.sin(number / 8 * Math.PI * reach) * 12, 0]);
    const curve = faceted(roughen(buildSweep([[12, 0, 0], [12, 7, 0], ...arc].map(([x, y, z]) => [z, y, x]), () => [2.3, 2.3], {square: 0.35, around: 10, steps: 26}), 0.35, 0.8)).rotateY(Math.PI / 2);
    lay(curve, masonry, Array.from({length: 20}, () => ({...place(14), ry: random() * Math.PI, w: 0.7 + random(), h: 0.7 + random(), d: 1, colour: tone()})));
  }
  const dome = new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 1.55, 0, Math.PI / 2);
  const domeSpot = dome.attributes.position;
  for (let index = 0; index < domeSpot.count; index += 1) {
    const [x, y, z] = [domeSpot.getX(index), domeSpot.getY(index), domeSpot.getZ(index)];
    const angle = Math.atan2(z, x);
    const top = 0.55 + 0.42 * Math.abs(Math.sin(angle * 2.3 + 1)) + 0.12 * Math.sin(angle * 11);
    const rib = 1 + 0.035 * Math.abs(Math.sin(angle * 8));
    domeSpot.setXYZ(index, x * rib, Math.min(y, top), z * rib);
  }
  lay(faceted(dome), masonry, Array.from({length: 18}, () => { const size = 9 + random() * 16; return {...place(size), ry: random() * 6, w: size, h: size * (0.8 + random() * 0.4), d: size, colour: tone()}; }));
  const column = new THREE.CylinderGeometry(1, 1.12, 1, 20, 4);
  const columnSpot = column.attributes.position;
  for (let index = 0; index < columnSpot.count; index += 1) {
    const [x, y, z] = [columnSpot.getX(index), columnSpot.getY(index), columnSpot.getZ(index)];
    const flute = 1 - 0.09 * Math.abs(Math.sin(Math.atan2(z, x) * 5));
    columnSpot.setXYZ(index, x * flute, y > 0.45 ? y + x * 0.1 + Math.sin(z * 9) * 0.03 : y, z * flute);
  }
  column.translate(0, 0.5, 0);
  lay(faceted(column), masonry, Array.from({length: 60}, () => { const size = 2 + random() * 2.6; return {...place(4), w: size, h: size * (2 + random() * 7), d: size, ry: random() * 6, rz: random() < 0.15 ? 1.45 : (random() - 0.5) * 0.12, colour: tone()}; }));
  const stair = buildSlab([[0, 0], ...Array.from({length: 8}, (_, number) => [[number * 4, (number + 1) * 3], [(number + 1) * 4, (number + 1) * 3]]).flat(), [32, 20], [27, 14], [22, 12], [14, 0]], 10, {bevel: 0.3});
  lay(stair, masonry, Array.from({length: 24}, () => ({...place(20), ry: random() * 6, w: 0.6 + random() * 0.7, h: 0.6 + random() * 0.7, d: 0.8 + random(), colour: tone()})));
  const bars = mergeGeometries(Array.from({length: 9}, (_, number) => {
    const [x, z, lean] = [Math.sin(number * 2.4) * 3.4, Math.cos(number * 1.7) * 3.4, Math.sin(number * 5.1)];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[x, 0, z], [x * 1.1, 6 + lean * 2, z], [x + lean * 4, 11 + lean * 3, z + 2], [x + lean * 8, 11 + lean * 5, z + 3]].map((point) => new THREE.Vector3(...point))), 12, 0.22, 5);
  }));
  lay(bars, iron, Array.from({length: 60}, () => ({...place(5, 320), ry: random() * 6, w: 0.8 + random(), h: 0.7 + random(), d: 0.8 + random(), colour: 0xffffff})));
  // Loose broken stone, six shapes
  for (let shape = 0; shape < 6; shape += 1) {
    lay(buildShard(shape + 1), rock, Array.from({length: 260}, () => {
      const size = 1.6 + random() ** 3 * 17;
      const at = place(size * 0.5, 480);
      return {x: at.x, y: at.y + size * 0.16, z: at.z, w: size, h: size * (0.5 + random() * 0.6), d: size, rx: random() - 0.5, ry: random() * 6, rz: random() - 0.5, colour: tone()};
    }));
  }
  // Small rubble all over, and fallen stone along the banks, where the water breaks on it
  lay(buildShard(11), rock, Array.from({length: 1500}, () => {
    const size = 0.7 + random() ** 2 * 3;
    const at = place(size, 260);
    return {x: at.x, y: at.y + size * 0.2, z: at.z, w: size, h: size * (0.5 + random() * 0.5), d: size, rx: random() * 3, ry: random() * 6, colour: tone()};
  }));
  lay(buildShard(13), rock, Array.from({length: 300}, () => {
    const z = -random() * PERIOD;
    const x = 72 * Math.sin(z * wave) + 30 * Math.sin(z * wave * 2 + 1.3) + (random() < 0.5 ? -1 : 1) * (15 + random() * 9);
    const size = 3 + random() ** 2 * 8;
    return {x, y: -49 + random() * 4, z, w: size, h: size * (0.5 + random() * 0.7), d: size, rx: random() - 0.5, ry: random() * 6, rz: random() - 0.5, colour: tone()};
  }));
  // Hanging bridges over the middle river: planks that sag between two posts, on chains
  const plankList = [];
  const linkList = [];
  for (const along of [-110, -380, -640]) {
    const middle = 72 * Math.sin(along * wave) + 30 * Math.sin(along * wave * 2 + 1.3);
    for (let number = 0; number <= 34; number += 1) {
      const share = number / 34;
      const [x, sag] = [middle + (share - 0.5) * 92, Math.sin(share * Math.PI)];
      if (number % 13 !== 7) plankList.push({x, y: 3 - sag * 13, z: along, w: 2.2, h: 0.7, d: 11, rz: -Math.cos(share * Math.PI) * 0.4, ry: (random() - 0.5) * 0.2, colour: tone()});
      for (const half of [-1, 1]) {                       // two rails of chain, every other link turned across the one before it
        for (const [high, along_] of [[2.4, 0], [7.5, 0], [7.5, 0.5]]) {
          const [shareOf, high_] = [(number + along_) / 34, high];
          linkList.push({x: middle + (shareOf - 0.5) * 92, y: 3 - Math.sin(shareOf * Math.PI) * 13 + high_, z: along + half * 5.6, rz: -Math.cos(shareOf * Math.PI) * 0.4, rx: along_ || high < 3 && number % 2 ? Math.PI / 2 : 0, colour: 0xffffff});
        }
      }
    }
    for (const end of [-1, 1]) for (const half of [-1, 1]) plankList.push({x: middle + end * 47, y: 7, z: along + half * 5.6, w: 3.4, h: 18, d: 3.4, colour: tone()});
  }
  lay(buildRoughBox(), rock, plankList);
  lay(new THREE.TorusGeometry(1.05, 0.24, 6, 12).scale(1.55, 0.7, 1), iron, linkList);

  const tileList = Array.from({length: 4}, (_, number) => {
    const tile = new THREE.Group();
    for (const mesh of meshList) {
      const copy = number ? mesh.clone() : mesh;
      copy.frustumCulled = false;
      tile.add(copy);
    }
    group.add(tile);
    return tile;
  });

  return {group, floor,
    show(t, camera, ember, fog) {
      uniforms.ember.value = ember;
      uniforms.time.value = t;
      river.material.uniforms.fogColour.value.copy(fog);
      const snap = 2 * 1800 * 0.2 / 560;
      floor.position.set(Math.round(camera.position.x / snap) * snap, 0, Math.round(camera.position.z / snap) * snap);
      river.position.set(camera.position.x, -48, camera.position.z);
      const start = Math.floor(camera.position.z / PERIOD);
      tileList.forEach((tile, number) => { tile.position.z = (start + number - 1) * PERIOD; });
    },
  };
}
