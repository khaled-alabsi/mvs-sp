// The red car of the effect `pinball`: a small open two-seater of the sixties of our own design, without a badge. Its front is +z, the ground y 0.
// Nobody sits in it: the wheel turns by itself, a jacket lies over one seat, a bag of fries stands on it, and two belts flap in the wind.
import * as THREE from "three";
import {ball, bar, box, buildBin, can, curveOf, gloss, lamp, lathe, letters, loft, matte, metal, picture, ring, spring, tube} from "./pinball-shapes.js";
import {clamp, mix, smooth} from "./song.js";

export const WHEEL = 0.41;                                   // the radius of a tyre
export const AXLES = [1.38, -1.3];                           // z of the front and the rear axle
export const TRACK = 0.86;                                   // x of a wheel's middle
const ARCH = 0.5;                                            // the radius of the round cut over a wheel
const COCKPIT = [-0.82, 0.48];                               // z from the rear deck to the dash
const FLOOR = 0.42;

// The body's form along z: half width, lower edge, height of the shoulder, height of the middle
const WIDE = curveOf([[-2.14, 0.3], [-2.05, 0.66], [-1.8, 0.85], [-1.3, 0.97], [-0.7, 0.88], [0.1, 0.86], [0.8, 0.88], [1.38, 0.96], [1.9, 0.82], [2.12, 0.62], [2.22, 0.34]]);
const LOW = curveOf([[-2.14, 0.56], [-2.0, 0.42], [-1.6, 0.34], [-0.6, 0.27], [0.8, 0.27], [1.8, 0.31], [2.1, 0.38], [2.22, 0.5]]);
const SHOULDER = curveOf([[-2.14, 0.68], [-2.0, 0.79], [-1.75, 0.9], [-1.28, 0.99], [-0.75, 0.89], [-0.25, 0.8], [0.35, 0.86], [0.9, 0.9], [1.38, 0.96], [1.85, 0.85], [2.1, 0.73], [2.22, 0.63]]);
const CROWN = curveOf([[-2.14, 0.7], [-1.9, 0.86], [-1.3, 0.91], [-0.8, 0.94], [0.5, 1.0], [0.95, 0.96], [1.5, 0.89], [1.95, 0.81], [2.22, 0.65]]);

const isArchAt = (z) => Math.max(0, ...AXLES.map((axle) => (Math.abs(z - axle) < ARCH ? WHEEL + Math.sqrt(ARCH * ARCH - (z - axle) ** 2) : 0)));

// One cut through the body at z, from the middle below over the side to the middle above; `open` 1 goes down into the cockpit
function cut(z) {
  const [w, b, h, c] = [WIDE(z), LOW(z), SHOULDER(z), CROWN(z)];
  const open = smooth(COCKPIT[0] - 0.02, COCKPIT[0] + 0.02, z) * (1 - smooth(COCKPIT[1] - 0.02, COCKPIT[1] + 0.02, z));
  const arch = isArchAt(z);
  const low = Math.max(b, arch);
  const top = Math.max(h, arch + 0.07);                      // the fender stands over the arch
  const closed = [[0, b], [0.66 * w, b], [0.9 * w, low], [0.985 * w, mix(low, top, 0.14)], [w, mix(low, top, 0.45)], [0.985 * w, mix(low, top, 0.78)], [0.93 * w, top - 0.03],
                  [0.82 * w, top + 0.018], [0.68 * w, top - 0.012], [0.55 * w, mix(top, c, 0.45) - 0.035], [0.36 * w, c - 0.015], [0.17 * w, c], [0, c + 0.004]];
  const inside = [[0.83 * w, top + 0.012], [0.79 * w, top - 0.04], [0.76 * w, FLOOR + 0.12], [0.6 * w, FLOOR], [0.3 * w, FLOOR], [0, FLOOR]];
  inside.forEach(([x, y], number) => {
    const edge = 7 + number;
    closed[edge] = [mix(closed[edge][0], x, open), mix(closed[edge][1], y, open)];
  });
  return closed;
}

// The surface of the side at height y, for the trim that lies on it
export function sideAt(z, y) {
  const list = cut(z).slice(2, 7);
  const next = list.findIndex(([, high]) => high >= y);
  if (next <= 0) return next === 0 ? list[0][0] : list.at(-1)[0];
  const [[x0, y0], [x1, y1]] = [list[next - 1], list[next]];
  return mix(x0, x1, (y - y0) / (y1 - y0 || 1));
}

function buildBody(paints) {
  const zList = [];
  for (let z = -2.14; z < 2.22; z += 0.026) zList.push(z);
  zList.push(2.22);
  const ringList = zList.map((z) => {
    const half = cut(z);
    return [...half.map(([x, y]) => new THREE.Vector3(x, y, z)), ...half.slice(0, -1).reverse().map(([x, y]) => new THREE.Vector3(-x, y, z))];
  });
  const count = ringList[0].length;
  const groupOf = (number, edge) => {
    const z = zList[number];
    const half = Math.min(edge, count - 2 - edge);
    if (half < 2) return 2;                                  // the dark underside
    return half >= 8 && z > COCKPIT[0] && z < COCKPIT[1] - 0.02 ? 1 : 0;
  };
  const geometry = loft(ringList, {groupOf, groups: 3});
  // a few dents in the door and the rear fender
  const spots = geometry.attributes.position;
  const spot = new THREE.Vector3();
  for (const [x, y, z, wide, deep] of [[0.87, 0.55, -0.35, 0.22, 0.035], [-0.93, 0.68, -1.5, 0.2, 0.03], [-0.86, 0.5, 0.45, 0.14, 0.022]]) {
    for (let index = 0; index < spots.count; index += 1) {
      spot.fromBufferAttribute(spots, index);
      const far = Math.hypot(spot.x - x, spot.y - y, spot.z - z) / wide;
      if (far < 1) spots.setX(index, spot.x - Math.sign(x) * deep * (1 - far * far) ** 2);
    }
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, [paints.red, paints.trim, paints.under]);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Chrome, lamps, glass and seams on the body
function buildTrim(paints) {
  const bin = buildBin();
  for (const half of [-1, 1]) {
    for (const axle of AXLES) {                              // a rolled lip round each arch
      const lip = [];
      for (let number = 0; number <= 14; number += 1) {
        const at = (number / 14) * Math.PI;
        const z = axle + Math.cos(at) * (ARCH - 0.005);
        const y = WHEEL + Math.sin(at) * (ARCH - 0.005);
        lip.push([half * (Math.max(0.9 * WIDE(z), sideAt(z, y + 0.02)) + 0.012), Math.max(y, LOW(z)), z]);
      }
      bin.add(tube(lip, 0.028, {steps: 60}), paints.red);
    }
    const spear = [];
    const sill = [];
    for (let z = -0.76; z <= 0.84; z += 0.08) {
      spear.push([half * (sideAt(z, 0.63) + 0.012), 0.63, z]);
      sill.push([half * (WIDE(z) * 0.93 + 0.012), LOW(z) + 0.035, z]);
    }
    bin.add(tube(spear, 0.018), paints.chrome);
    bin.add(tube(sill, 0.035), paints.chrome);
    for (const z of [-0.66, 0.52]) {                         // the door's seams
      const seam = [];
      for (let y = 0.34; y < SHOULDER(z) - 0.02; y += 0.07) seam.push([half * (sideAt(z, y) + 0.003), y, z]);
      bin.add(tube(seam, 0.007, {sides: 6}), paints.black);
    }
    bin.add(box(0.035, 0.025, 0.16, 0.01), paints.chrome, {x: half * (sideAt(-0.45, 0.75) + 0.02), y: 0.75, z: -0.45});
    // headlamps: a red pod, a chrome ring and a lit glass
    const spot = {x: half * 0.62, y: 0.73, z: 1.99};
    bin.add(lathe([[0.02, -0.26], [0.1, -0.22], [0.15, -0.09], [0.163, 0.02], [0.15, 0.06]], 28), paints.red, {...spot, rx: Math.PI / 2});
    bin.add(ring(0.148, 0.022, 36), paints.chrome, {...spot, z: 2.055});
    bin.add(ball(0.135, 24, 16), paints.headlamp, {...spot, z: 2.02, sz: 0.45});
    bin.add(ring(0.07, 0.006, 24, 6), paints.chrome, {...spot, z: 2.084});
    bin.add(ball(0.045, 14, 10), paints.bulb, {...spot, z: 2.07, sz: 0.5});
    // tail lamps and pipes
    bin.add(can(0.065, 0.075, 0.1, 20), paints.chrome, {x: half * 0.55, y: 0.72, z: -2.09, rx: Math.PI / 2});
    bin.add(ball(0.056, 16, 10), paints.tail, {x: half * 0.55, y: 0.72, z: -2.14, sz: 0.55});
    bin.add(tube([[half * 0.42, 0.33, -1.6], [half * 0.45, 0.31, -2.02], [half * 0.45, 0.31, -2.3]], 0.05, {sides: 12}), paints.chrome);
    bin.add(ring(0.05, 0.012, 20, 6), paints.chrome, {x: half * 0.45, y: 0.31, z: -2.3});
    bin.add(can(0.036, 0.036, 0.01, 14), paints.black, {x: half * 0.45, y: 0.31, z: -2.295, rx: Math.PI / 2});
    // bumper bars with their horns
    bin.add(box(0.075, 0.24, 0.085, 0.035), paints.chrome, {x: half * 0.36, y: 0.47, z: 2.315});
    bin.add(box(0.07, 0.2, 0.08, 0.035), paints.chrome, {x: half * 0.36, y: 0.5, z: -2.24});
    // the two humps behind the seats
    bin.add(lathe([[0.001, 0.62], [0.1, 0.5], [0.17, 0.28], [0.2, 0]], 28), paints.red, {x: half * 0.36, y: 0.87, z: -0.86, rx: -Math.PI / 2, sz: 0.85});
    // louvres on the hood
    for (let number = 0; number < 6; number += 1) bin.add(box(0.19, 0.012, 0.022, 0.005), paints.black, {x: half * 0.28, y: CROWN(0.75 + number * 0.075) - 0.004, z: 0.75 + number * 0.075, rz: -half * 0.07});
  }
  bin.add(tube([[-0.86, 0.46, 1.98], [-0.6, 0.45, 2.24], [0, 0.45, 2.33], [0.6, 0.45, 2.24], [0.86, 0.46, 1.98]], 0.055, {sides: 12, steps: 60}), paints.chrome);
  bin.add(tube([[-0.84, 0.5, -1.92], [-0.6, 0.49, -2.18], [0, 0.49, -2.25], [0.6, 0.49, -2.18], [0.84, 0.5, -1.92]], 0.05, {sides: 12, steps: 60}), paints.chrome);
  // the mouth: a chrome oval with upright slats over a dark hole
  bin.add(ring(0.25, 0.03, 48), paints.chrome, {y: 0.615, z: 2.215, sx: 1.35, sy: 0.55});
  bin.add(can(0.245, 0.245, 0.04, 40), paints.black, {y: 0.615, z: 2.2, rx: Math.PI / 2, sx: 1.35, sz: 0.55});
  for (let number = -5; number <= 5; number += 1) {
    const x = number * 0.055;
    const high = 0.135 * Math.sqrt(1 - (x / 0.34) ** 2);
    bin.add(bar([x, 0.615 - high, 2.228], [x, 0.615 + high, 2.228], 0.009, 6), paints.chrome);
  }
  // what is seen when the car flies on its back: frame, pipes, silencers, the shaft and the sump
  for (const half of [-1, 1]) {
    bin.add(box(0.09, 0.08, 3.1, 0.02), paints.red, {x: half * 0.34, y: 0.25, z: -0.05});
    bin.add(tube([[half * 0.2, 0.25, 1.5], [half * 0.5, 0.22, 0.7], [half * 0.52, 0.23, -0.9], [half * 0.42, 0.31, -1.75]], 0.045, {sides: 10, steps: 40}), paints.chrome);
    bin.add(new THREE.CapsuleGeometry(0.095, 0.6, 4, 12), paints.chrome, {x: half * 0.52, y: 0.23, z: -0.2, rx: Math.PI / 2});
  }
  for (const z of [1.45, 0.55, -0.6, -1.35]) bin.add(box(0.72, 0.07, 0.1, 0.02), paints.red, {y: 0.26, z});
  bin.add(bar([0, 0.23, 1.0], [0, 0.3, -1.28], 0.045, 10), paints.chrome);
  bin.add(box(0.42, 0.14, 0.7, 0.06), paints.chrome, {y: 0.27, z: 1.3});
  bin.add(ball(0.17, 18, 14), paints.chrome, {y: WHEEL - 0.08, z: AXLES[1], sy: 0.85});

  const strip = [];
  for (let z = 0.62; z <= 2.16; z += 0.11) strip.push([0, CROWN(z) + 0.012, z]);
  bin.add(tube(strip, 0.014), paints.chrome);
  // filler cap, wipers, boot handle, plates
  bin.add(can(0.07, 0.075, 0.035, 24), paints.chrome, {x: -0.52, y: SHOULDER(-1.05) - 0.01, z: -1.05});
  bin.add(box(0.16, 0.025, 0.035, 0.01), paints.chrome, {y: CROWN(-1.7) + 0.02, z: -1.7});
  for (const x of [-0.3, 0.3]) bin.add(bar([x - 0.14, 1.0, 0.58], [x + 0.14, 1.11, 0.52], 0.008, 6), paints.chrome);
  // windscreen
  const frame = [[-0.77, 0.9, 0.55], [-0.72, 1.22, 0.4], [-0.62, 1.36, 0.33], [0, 1.4, 0.34], [0.62, 1.36, 0.33], [0.72, 1.22, 0.4], [0.77, 0.9, 0.55]];
  bin.add(tube(frame, 0.026, {sides: 10, steps: 70}), paints.chrome);
  bin.add(tube([[-0.77, 0.9, 0.55], [-0.4, 0.99, 0.64], [0, 1.01, 0.66], [0.4, 0.99, 0.64], [0.77, 0.9, 0.55]], 0.022), paints.chrome);
  // mirror
  bin.add(tube([[0.82, 0.86, 0.45], [0.92, 0.95, 0.43], [0.98, 1.0, 0.42]], 0.014), paints.chrome);
  bin.add(ball(0.085, 20, 14), paints.chrome, {x: 0.99, y: 1.03, z: 0.42, sz: 0.55, sy: 0.75});

  const group = bin.finish(new THREE.Group());
  // the glass of the windscreen, seen through
  const glassRings = [];
  for (let number = 0; number <= 10; number += 1) {
    const x = -1 + number / 5;
    const bow = 1 - x * x;
    glassRings.push([new THREE.Vector3(x * 0.75, 0.92 + bow * 0.08, 0.545 + bow * 0.105), new THREE.Vector3(x * 0.66, 1.33 + bow * 0.05, 0.345)]);
  }
  group.add(new THREE.Mesh(loft(glassRings, {isCapped: false}), paints.glass));
  for (const [z, turn] of [[2.385, 0], [-2.285, Math.PI]]) {
    const plate = new THREE.Mesh(box(0.5, 0.14, 0.015, 0.006), [paints.chrome, paints.chrome, paints.chrome, paints.chrome, paints.plate, paints.chrome]);
    plate.geometry = new THREE.BoxGeometry(0.5, 0.14, 0.015);
    plate.position.set(0, turn ? 0.52 : 0.33, z);
    plate.rotation.y = turn;
    group.add(plate);
  }
  return group;
}

// Seats, dash, gear stick and what lies about
function buildCabin(paints, random) {
  const bin = buildBin();
  for (const x of [-0.37, 0.37]) {
    bin.add(box(0.54, 0.16, 0.56, 0.07), paints.leather, {x, y: 0.52, z: -0.34});
    bin.add(box(0.54, 0.66, 0.17, 0.08), paints.leather, {x, y: 0.82, z: -0.66, rx: -0.2});
    for (let number = -2; number <= 2; number += 1) {
      bin.add(new THREE.CapsuleGeometry(0.043, 0.46, 4, 10), paints.leather, {x: x + number * 0.088, y: 0.82, z: -0.578, rx: -0.2});
      bin.add(new THREE.CapsuleGeometry(0.043, 0.34, 4, 10), paints.leather, {x: x + number * 0.088, y: 0.595, z: -0.33, rx: Math.PI / 2});
    }
    bin.add(tube([[x - 0.26, 0.6, -0.1], [x - 0.27, 1.12, -0.72], [x, 1.19, -0.74], [x + 0.27, 1.12, -0.72], [x + 0.26, 0.6, -0.1]], 0.016, {steps: 50}), paints.cream);
  }
  bin.add(box(1.34, 0.18, 0.16, 0.06), paints.wood, {y: 0.86, z: 0.43});
  bin.add(box(1.36, 0.06, 0.22, 0.028), paints.leather, {y: 0.965, z: 0.45});
  [0.56, 0.37, 0.18].forEach((x, number) => {
    bin.add(ring(number === 1 ? 0.075 : 0.055, 0.011, 28, 8), paints.chrome, {x, y: 0.86, z: 0.345});
    bin.add(new THREE.CircleGeometry(number === 1 ? 0.072 : 0.052, 28), paints.dial, {x, y: 0.86, z: 0.347, ry: Math.PI});
  });
  for (let number = 0; number < 4; number += 1) bin.add(can(0.016, 0.02, 0.05, 10), paints.chrome, {x: -0.05 - number * 0.09, y: 0.84, z: 0.34, rx: Math.PI / 2});
  bin.add(box(0.2, 0.24, 0.9, 0.06), paints.leather, {y: 0.52, z: -0.12});
  bin.add(tube([[0, 0.62, 0.02], [0, 0.78, -0.03], [0.01, 0.86, -0.08]], 0.016), paints.chrome);
  bin.add(ball(0.043, 16, 12), paints.wood, {x: 0.01, y: 0.875, z: -0.09});
  bin.add(tube([[0.37, 0.74, 0.5], [0.37, 0.93, 0.2]], 0.03, {sides: 12}), paints.chrome);
  // the jacket over the seat beside the driver: a cloth with folds, one sleeve hanging
  const cloth = new THREE.PlaneGeometry(0.62, 0.82, 26, 34);
  const spots = cloth.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, v] = [spots.getX(index), spots.getY(index) / 0.82 + 0.5];
    const fold = Math.sin(x * 23 + v * 6) * 0.018 + Math.sin(v * 19 - x * 9) * 0.012;
    const wide = 1 - 0.18 * Math.sin(v * Math.PI);
    const over = v > 0.45;                                   // above this it goes over the top and down the back
    const part = over ? (v - 0.45) / 0.55 : v / 0.45;
    const y = over ? 1.17 + Math.sin(part * Math.PI) * 0.07 - part * 0.2 : 0.7 + part * 0.47;
    const z = over ? -0.66 - part * 0.19 : -0.47 - part * 0.19;
    spots.setXYZ(index, -0.37 + x * wide + fold, y + fold, z + fold * 2 + Math.abs(x) * 0.05);
  }
  cloth.computeVertexNormals();
  bin.add(cloth, paints.denim);
  for (const [x, lean] of [[-0.62, -1], [-0.14, 1]]) {
    bin.add(tube([[x, 1.14, -0.68], [x + lean * 0.06, 0.98, -0.52], [x + lean * 0.02, 0.76, -0.4], [x - lean * 0.06, 0.64, -0.22]], 0.062, {sides: 12, steps: 30}), paints.denim);
    bin.add(tube([[x + lean * 0.02, 0.76, -0.4], [x - lean * 0.06, 0.64, -0.22]], 0.069, {sides: 12}), paints.rib);
  }
  bin.add(tube([[-0.57, 1.17, -0.67], [-0.37, 1.25, -0.7], [-0.17, 1.17, -0.67]], 0.045, {sides: 10}), paints.rib);
  // the bag of fries on the same seat
  const bag = new THREE.CylinderGeometry(0.135, 0.1, 0.3, 24, 6, true);
  const bagSpots = bag.attributes.position;
  for (let index = 0; index < bagSpots.count; index += 1) {
    const [x, y, z] = [bagSpots.getX(index), bagSpots.getY(index), bagSpots.getZ(index)];
    const at = Math.atan2(z, x);
    const crumple = 1 + 0.07 * Math.sin(at * 7 + y * 31) + (y > 0.1 ? 0.09 * Math.sin(at * 11) : 0);
    bagSpots.setXYZ(index, x * crumple * 1.12, y + (y > 0.14 ? 0.022 * Math.sin(at * 5) : 0), z * crumple * 0.82);
  }
  bag.computeVertexNormals();
  bin.add(bag, paints.paper, {x: -0.34, y: 0.77, z: -0.28, rz: 0.06, ry: 0.3});
  for (let number = 0; number < 46; number += 1) {
    bin.add(box(0.022, 0.2, 0.022, 0.005, 1), paints.fry, {x: -0.34 + (random() - 0.5) * 0.19, y: 0.88 + random() * 0.07, z: -0.28 + (random() - 0.5) * 0.13,
                                                          rx: (random() - 0.5) * 0.6, rz: (random() - 0.5) * 0.7, ry: random() * 3});
  }
  return bin.finish(new THREE.Group());
}

function buildSteering(paints) {
  const bin = buildBin();
  bin.add(ring(0.21, 0.024, 56, 12), paints.wood);
  bin.add(can(0.05, 0.05, 0.05, 20), paints.chrome, {rx: Math.PI / 2});
  for (const at of [Math.PI / 2 + Math.PI / 3, Math.PI / 2 - Math.PI / 3, -Math.PI / 2]) bin.add(bar([0, 0, 0], [Math.cos(at) * 0.2, Math.sin(at) * 0.2, 0], 0.014, 8), paints.chrome);
  const wheel = bin.finish(new THREE.Group());
  const column = new THREE.Group();
  column.position.set(0.37, 0.95, 0.17);
  column.rotation.x = 0.5;
  column.add(wheel);
  return {column, wheel};
}

function buildWheel(paints, half) {
  const bin = buildBin();
  const turned = {rz: -half * Math.PI / 2};                  // the axis of a lathe lies along x, its top to the outside
  bin.add(lathe([[0.27, -0.13], [0.34, -0.145], [0.39, -0.125], [0.408, -0.09], [0.405, -0.07], [0.41, -0.06], [0.41, -0.035], [0.4, -0.028], [0.41, -0.02], [0.41, 0.02], [0.4, 0.028],
                [0.41, 0.035], [0.41, 0.06], [0.405, 0.07], [0.408, 0.09], [0.39, 0.125], [0.34, 0.145], [0.27, 0.13]], 48), paints.rubber, turned);
  for (let number = 0; number < 40; number += 1) {           // the tread's blocks
    const at = (number / 40) * Math.PI * 2;
    bin.add(box(0.05, 0.014, 0.03), paints.rubber, {x: half * 0.085, y: Math.cos(at) * 0.408, z: Math.sin(at) * 0.408, rx: at});
    bin.add(box(0.05, 0.014, 0.03), paints.rubber, {x: -half * 0.085, y: Math.cos(at + 0.08) * 0.408, z: Math.sin(at + 0.08) * 0.408, rx: at + 0.08});
  }
  bin.add(ring(0.312, 0.018, 48, 6), paints.cream, {x: half * 0.138, ry: Math.PI / 2, sz: 0.4});
  bin.add(lathe([[0.27, -0.13], [0.262, 0.1], [0.285, 0.135], [0.262, 0.15], [0.235, 0.11], [0.228, -0.1]], 40), paints.chrome, turned);
  bin.add(can(0.21, 0.21, 0.02, 32), paints.black, {x: -half * 0.04, rz: Math.PI / 2});
  for (let number = 0; number < 18; number += 1) {
    const at = (number / 18) * Math.PI * 2;
    for (const [off, deep] of [[0.55, 0.11], [-0.55, 0.03]]) {
      bin.add(bar([half * deep, Math.cos(at) * 0.07, Math.sin(at) * 0.07], [half * 0.075, Math.cos(at + off) * 0.238, Math.sin(at + off) * 0.238], 0.0075, 5), paints.chrome);
    }
  }
  bin.add(lathe([[0.085, 0], [0.078, 0.05], [0.055, 0.08], [0.02, 0.095], [0.001, 0.097]], 28), paints.chrome, {...turned, x: half * 0.08});
  for (let number = 0; number < 3; number += 1) {
    const at = (number / 3) * Math.PI * 2;
    bin.add(box(0.022, 0.085, 0.028, 0.01), paints.chrome, {x: half * 0.158, y: Math.cos(at) * 0.058, z: Math.sin(at) * 0.058, rx: at});
  }
  return bin.finish(new THREE.Group());
}

export function buildCar(random) {
  const paints = {
    red: gloss(0xb80a18, {roughness: 0.2, metalness: 0.45, clearcoatRoughness: 0.04, envMapIntensity: 1.5, side: THREE.DoubleSide}),
    trim: matte(0x2a0d0c, {roughness: 0.6, side: THREE.DoubleSide}),
    under: matte(0x08080a, {roughness: 0.9, side: THREE.DoubleSide}),
    chrome: metal(0xe8ecf2, 0.09, {envMapIntensity: 1.6}),
    black: matte(0x050507, {roughness: 0.45}),
    rubber: matte(0x0d0d10, {roughness: 0.82}),
    cream: matte(0xe9dfc6, {roughness: 0.5}),
    leather: gloss(0xb8763e, {roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.35}),
    wood: gloss(0x7a3b16, {roughness: 0.3}),
    denim: matte(0x2b4d7c, {roughness: 0.95, side: THREE.DoubleSide}),
    rib: matte(0x1b3154, {roughness: 0.95}),
    paper: matte(0xc59a66, {roughness: 0.9, side: THREE.DoubleSide}),
    fry: matte(0xf2bd3c, {roughness: 0.55, emissive: 0x3a2404}),
    belt: matte(0x1d1f26, {roughness: 0.8, side: THREE.DoubleSide}),
    glass: new THREE.MeshPhysicalMaterial({color: 0xbfe6ff, transparent: true, opacity: 0.14, roughness: 0.03, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.5}),
    headlamp: metal(0xd8dde6, 0.06, {emissive: 0xffd58a, emissiveIntensity: 0.55, envMapIntensity: 2}),
    tail: lamp(0xff1c10, 1.1),
    bulb: lamp(0xfff2cc, 2.6),
    dial: new THREE.MeshBasicMaterial({map: picture(128, 128, (pen) => {
      pen.fillStyle = "#e8dfc4"; pen.fillRect(0, 0, 128, 128);
      pen.strokeStyle = "#1a1a1a"; pen.lineWidth = 4;
      for (let number = 0; number <= 10; number += 1) {
        const at = Math.PI * (0.75 + number * 0.15);
        pen.beginPath(); pen.moveTo(64 + Math.cos(at) * 46, 64 + Math.sin(at) * 46); pen.lineTo(64 + Math.cos(at) * 58, 64 + Math.sin(at) * 58); pen.stroke();
      }
      pen.strokeStyle = "#c01818"; pen.beginPath(); pen.moveTo(64, 64); pen.lineTo(100, 36); pen.stroke();
    }), color: 0x999999}),
    plate: new THREE.MeshStandardMaterial({roughness: 0.4, map: picture(256, 72, (pen) => {
      pen.fillStyle = "#f1e9d2"; pen.fillRect(0, 0, 256, 72);
      pen.strokeStyle = "#14213f"; pen.lineWidth = 6; pen.strokeRect(5, 5, 246, 62);
      letters(pen, "GO GO GO", 128, 39, 46, 220, {colour: "#14213f"});
    })}),
  };

  const group = new THREE.Group();                           // on the ground, turned the way it drives
  const sprung = new THREE.Group();                          // all that rides on the springs
  const steering = buildSteering(paints);
  sprung.add(buildBody(paints), buildTrim(paints), buildCabin(paints, random), steering.column);
  group.add(sprung);

  const wheelList = AXLES.flatMap((z, axle) => [-1, 1].map((half) => {
    const hub = new THREE.Group();
    hub.position.set(half * TRACK, WHEEL, z);
    const wheel = buildWheel(paints, half);
    const coil = new THREE.Mesh(spring(0.085, 0.34, 6, 0.018), paints.chrome);
    coil.position.set(half * 0.62, WHEEL, z);
    const arm = new THREE.Mesh(bar([half * 0.3, WHEEL, z], [half * 0.76, WHEEL, z], 0.035), paints.under);
    hub.add(wheel);
    group.add(hub, coil, arm);
    return {hub, wheel, coil, half, axle};
  }));

  // two belts from behind the seats, flapping
  const beltList = [-0.37, 0.37].map((x, number) => {
    const geometry = new THREE.PlaneGeometry(0.07, 1, 1, 22);
    const mesh = new THREE.Mesh(geometry, paints.belt);
    const buckle = new THREE.Mesh(box(0.09, 0.11, 0.025, 0.01), paints.chrome);
    mesh.frustumCulled = false;
    sprung.add(mesh, buckle);
    return {x: x + 0.22 * (number ? 1 : -1), geometry, buckle, phase: number * 2.4};
  });
  const spots = new THREE.Vector3();

  // `squat` is how far the front and the rear sink, `spin` the wheels' turn in radians, `wind` 0 to 1 how hard the belts fly
  group.show = ({t = 0, spin = 0, steer = 0, roll = 0, pitch = 0, lift = 0, squat = [0, 0], wind = 0.6, droop = 0} = {}) => {
    const [front, rear] = squat;
    sprung.position.y = lift - (front + rear) / 2;
    const tip = pitch + (front - rear) / (AXLES[0] - AXLES[1]);
    sprung.rotation.set(tip, 0, roll);
    for (const item of wheelList) {
      const y = WHEEL + lift * 0.85 - droop;
      item.hub.position.y = y;
      item.hub.rotation.y = item.axle === 0 ? steer : 0;
      item.wheel.rotation.x = spin;
      item.coil.position.y = y;
      item.coil.scale.y = clamp(1 - (item.axle ? rear : front) * 3 + droop * 3, 0.35, 1.7);
    }
    steering.wheel.rotation.z = -steer * 4.2;
    for (const belt of beltList) {
      const list = belt.geometry.attributes.position;
      for (let row = 0; row <= 22; row += 1) {
        const share = row / 22;
        const wave = share * (Math.sin(t * 19 - share * 9 + belt.phase) * 0.09 + Math.sin(t * 31 - share * 15) * 0.04) * (0.4 + wind);
        spots.set(belt.x + wave * 0.8, 1.1 - share * mix(0.55, 0.05, wind) + wave + share * wind * 0.12, -0.74 - share * mix(0.3, 0.85, wind));
        for (const side of [0, 1]) list.setXYZ(row * 2 + side, spots.x + (side - 0.5) * 0.07, spots.y + (side - 0.5) * wave * 0.4, spots.z);
      }
      list.needsUpdate = true;
      belt.geometry.computeVertexNormals();
      belt.buckle.position.copy(spots);
    }
  };
  group.paints = paints;
  group.show();
  return group;
}
