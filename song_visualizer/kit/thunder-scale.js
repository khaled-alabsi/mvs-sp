// What stands beside the two hands and shows that they are mountains: ridged massifs, fir woods, villages with lit windows, two crags that reach
// the wrists, the mountains that hang in the air for the hands to drum on, the ice the fingers break through, and a stag on a ridge.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

// Smooth noise in the plane, from a table made with the scene's own chance
export function buildValueNoise(random) {
  const table = Float32Array.from({length: 4096}, () => random());
  const at = (x, y) => table[((x & 63) + (y & 63) * 64)];
  const read = (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const u = (x - x0) * (x - x0) * (3 - 2 * (x - x0)), v = (y - y0) * (y - y0) * (3 - 2 * (y - y0));
    return mix(mix(at(x0, y0), at(x0 + 1, y0), u), mix(at(x0, y0 + 1), at(x0 + 1, y0 + 1), u), v);
  };
  // sharp creases, as water and ice cut them
  read.ridged = (x, y) => {
    let sum = 0, weight = 0.55, prior = 1;
    for (let octave = 0; octave < 4; octave += 1) {
      const one = (1 - Math.abs(read(x, y) * 2 - 1)) ** 2;
      sum += one * weight * prior;
      prior = clamp(one * 1.5);
      weight *= 0.5;
      x = x * 2.17 + 11.3;
      y = y * 2.17 + 5.7;
    }
    return sum;
  };

  return read;
}

function gridGeometry(cols, rows, spot) {
  const positions = [], indices = [];
  for (let row = 0; row <= rows; row += 1) for (let col = 0; col <= cols; col += 1) positions.push(...spot(col / cols, row / rows));
  for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) {
    const a = row * (cols + 1) + col, b = a + cols + 1;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);

  return geometry;
}

// A piece of a mountain range, x from -1.6 to 1.6, its highest summit 1: a winding crest with two or three summits of different height,
// shoulders between them, spurs that run down and valleys between the spurs
export function buildMassif(random) {
  const noise = buildValueNoise(random);
  const summits = Array.from({length: 2 + Math.floor(random() * 2)}, (_, number) => ({x: (random() - 0.5) * 1.9, high: number ? 0.35 + random() * 0.45 : 1, wide: 0.22 + random() * 0.45, sharp: 1.1 + random() * 0.9}));
  const wind = random() * 6.283, bend = 0.12 + random() * 0.24;
  const read = (x, z) => {
    const line = bend * Math.sin(x * 2.3 + wind) + (noise(x * 2.1 + 3, 7) - 0.5) * 0.25;
    let crest = 0.22 * (1 - (x / 1.6) ** 2);
    for (const summit of summits) crest = Math.max(crest, summit.high * Math.max(0, 1 - Math.abs(x - summit.x) / (summit.wide * 2.1)) ** summit.sharp);
    const ends = smooth(1.6, 0.95, Math.abs(x));
    const spur = noise.ridged(x * 2.3 + 9, (z - line) * 0.9 + 4);
    const reach = 0.45 + crest * 0.45 + spur * 0.45;
    const flank = Math.max(0, 1 - Math.abs(z - line) / reach);
    const height = crest * flank ** 1.35 * ends;
    return Math.max(0, height * (0.72 + spur * 0.5) + (noise.ridged(x * 6 + 2, z * 6) - 0.45) * 0.09 * clamp(height * 5));
  };
  let top = 0;
  for (let x = -1.5; x <= 1.5; x += 0.05) for (let z = -0.5; z <= 0.5; z += 0.05) top = Math.max(top, read(x, z));

  return gridGeometry(128, 68, (u, v) => {
    const x = (u - 0.5) * 3.2, z = (v - 0.5) * 2.4;
    return [x, read(x, z) / top - 0.012, z];
  });
}

// A fir: three skirts of branches one over the other, the snow on the upper side of each
function buildFirShape() {
  const list = [[0.55, 0.9, 0.35], [0.44, 0.8, 0.8], [0.3, 0.72, 1.25]].map(([wide, high, at]) => {
    const skirt = new THREE.ConeGeometry(wide, high, 8, 1).translate(0, at, 0);
    const spot = skirt.attributes.position;
    const colours = [];
    for (let index = 0; index < spot.count; index += 1) {
      const up = clamp((spot.getY(index) - at + high / 2) / high);
      colours.push(mix(0.008, 0.2, up ** 2), mix(0.028, 0.27, up ** 2), mix(0.035, 0.38, up ** 2));
    }
    skirt.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    return skirt;
  });

  return mergeGeometries(list);
}
const firShape = buildFirShape();
const firPaint = new THREE.MeshBasicMaterial({vertexColors: true});

// A wood: firs on the places `place(number)` gives, each {x, y, z, size}
export function buildWood(count, place) {
  const mesh = new THREE.InstancedMesh(firShape, firPaint, count);
  const spot = new THREE.Object3D();
  for (let number = 0; number < count; number += 1) {
    const {x, y, z, size} = place(number);
    spot.position.set(x, y, z);
    spot.scale.set(size, size * (0.9 + (number % 5) * 0.09), size);
    spot.rotation.y = number;
    spot.updateMatrix();
    mesh.setMatrixAt(number, spot.matrix);
  }
  mesh.frustumCulled = false;

  return mesh;
}

// Houses with steep snowy roofs and lit windows, on the places `place(number)` gives
function buildHouses(count, place, random) {
  const gable = new THREE.Shape([[-0.6, 0], [0.6, 0], [0.6, 0.7], [0, 1.45], [-0.6, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)));
  const house = new THREE.ExtrudeGeometry(gable, {depth: 1.5, bevelEnabled: false}).translate(0, 0, -0.75);
  const spot = house.attributes.position, normal = house.attributes.normal;
  const colours = [];
  for (let index = 0; index < spot.count; index += 1) {
    const roof = normal.getY(index) > 0.3;
    colours.push(...(roof ? [0.34, 0.42, 0.6] : Math.abs(normal.getZ(index)) > 0.5 ? [0.075, 0.045, 0.035] : [0.045, 0.028, 0.025]));
  }
  house.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  const group = new THREE.Group();
  const walls = new THREE.InstancedMesh(house, firPaint, count);
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.26), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 1.25, 0.4), side: THREE.DoubleSide}), count * 4);
  const one = new THREE.Object3D(), own = new THREE.Object3D();
  for (let number = 0; number < count; number += 1) {
    const {x, y, z, size} = place(number);
    one.position.set(x, y, z);
    one.scale.setScalar(size);
    one.rotation.y = (random() - 0.5) * 1.3;
    one.updateMatrix();
    walls.setMatrixAt(number, one.matrix);
    [[-0.28, 0.4, 0.76], [0.28, 0.4, 0.76], [0.61, 0.38, 0.2], [-0.61, 0.38, -0.3]].forEach(([px, py, pz], pane) => {
      own.position.set(px, py, pz);
      own.rotation.set(0, pane > 1 ? Math.PI / 2 : 0, 0);
      own.scale.setScalar(random() < 0.8 ? 1 : 0);
      own.updateMatrix();
      panes.setMatrixAt(number * 4 + pane, new THREE.Matrix4().multiplyMatrices(one.matrix, own.matrix));
    });
  }
  walls.frustumCulled = panes.frustumCulled = false;
  group.add(walls, panes);

  return group;
}

// Two crags that stand beside the arms and reach the wrists: woods climb them, a village sits on one shoulder of each
export function buildCrags(random, material) {
  const group = new THREE.Group();
  const crags = [-1, 1].map((side) => {
    const crag = new THREE.Group();
    const shape = buildMassif(random);
    const mountain = new THREE.Mesh(shape, material);
    const wide = 17, high = side < 0 ? 27 : 33;
    mountain.scale.set(wide, high, wide * 0.95);
    mountain.frustumCulled = false;
    crag.add(mountain);
    const corners = shape.attributes.position;
    const onSlope = (lowest, highest) => {
      for (;;) {
        const index = Math.floor(random() * corners.count);
        const y = corners.getY(index);
        if (y > lowest && y < highest) return {x: corners.getX(index) * wide, y: y * high - 0.3, z: corners.getZ(index) * wide * 0.95};
      }
    };
    crag.add(buildWood(520, () => ({...onSlope(0.01, 0.52), size: 0.7 + random() * 0.8})));
    const middle = onSlope(0.3, 0.55);
    crag.add(buildHouses(26, () => {
      for (;;) {
        const one = onSlope(0.04, 0.6);
        if (Math.hypot(one.x - middle.x, one.z - middle.z) < 9 && one.z > middle.z - 4) return {...one, size: 0.75 + random() * 0.45};
      }
    }, random));
    group.add(crag);
    return {crag, side};
  });
  // the village by the shore, under the right hand
  group.add(buildHouses(34, (number) => ({x: -44 + (number % 12) * 2.3 + random() * 2 + (number > 23 ? 66 : 0), y: 0.3, z: -52 - Math.floor(number / 12) * 3 - random() * 3, size: 1.1 + random() * 0.5}), random));

  return {group, show(gap) {
    for (const {crag, side} of crags) crag.position.set(side * (side < 0 ? 66 : 72) * Math.max(gap, 0.76), -0.5, -34);
  }};
}

// Woods round the foot of each arm: small dark firs on the ice, tiny beside the bronze
export function buildFootWoods(random) {
  const woods = [0, 1].map(() => buildWood(300, () => {
    const turn = random() * 6.283, far = 9 + random() ** 1.5 * 13;
    return {x: Math.cos(turn) * far * 1.1, y: 0.25, z: Math.sin(turn) * far * 0.85, size: 0.55 + random() * 0.85};
  }));
  const group = new THREE.Group();
  group.add(...woods);

  return {group, show(feet) { woods.forEach((wood, number) => wood.position.set(feet[number].x, 0, feet[number].z)); }};
}

// A mountain that hangs in the air: a summit with woods and lit huts, a root of broken rock below, made of two halves that fly apart when it
// is struck, with light inside
export function buildIsle(random, material) {
  const noise = buildValueNoise(random);
  const group = new THREE.Group();
  const readTop = (x, z) => {
    const far = Math.hypot(x, z);
    // a real summit with a second one beside it, sharp ridges between
    const summit = Math.max(0, 1 - Math.hypot(x + 0.15, z) * 1.35) ** 1.5 * 0.85 + Math.max(0, 1 - Math.hypot(x - 0.45, z + 0.2) * 2.2) ** 1.4 * 0.5;
    return Math.max(0, 1 - far) * (0.12 + noise.ridged(x * 2.6 + 5, z * 2.6) * 0.5) + summit * (0.75 + noise.ridged(x * 4, z * 4) * 0.4) + (noise.ridged(x * 7, z * 7) - 0.5) * 0.08 * (1 - far);
  };
  const readRoot = (x, z) => -(Math.max(0, 1 - Math.hypot(x, z) ** 2) ** 0.7) * (0.35 + noise.ridged(x * 3.1 + 17, z * 3.1) * 1.05);
  const rim = (turn) => 1 - noise(turn * 3 + 20, 3) * 0.26;
  // the broken face: dark rock shot through with veins that shine when it is struck
  const core = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {shine: {value: 0}},
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float shine; varying vec3 at;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = at.zy * 5.0;
        float wide = soft(p) * 0.65 + soft(p * 2.7) * 0.35;
        float vein = pow(1.0 - abs(wide * 2.0 - 1.0), 7.0);
        float middle = exp(-dot(at.zy, at.zy) * 4.0);
        vec3 rock = vec3(0.012, 0.009, 0.016) * (0.5 + soft(p * 4.0));
        gl_FragColor = vec4(rock + vec3(3.2, 1.35, 0.35) * shine * (vein * 1.4 + middle * 0.9), 1.0);
      }`});
  const halves = [1, -1].map((side) => {
    const half = new THREE.Group();
    const spot = (read) => (u, v) => {
      const turn = (v - 0.5) * Math.PI + (side > 0 ? 0 : Math.PI);
      const far = u * mix(1, rim(turn), u);
      const x = Math.cos(turn) * far, z = Math.sin(turn) * far;
      return [x, u > 0.999 ? 0 : read(x, z), z];
    };
    half.add(new THREE.Mesh(gridGeometry(26, 40, spot(readTop)), material), new THREE.Mesh(gridGeometry(22, 40, spot(readRoot)), material));
    // the broken face, lit from within
    half.add(new THREE.Mesh(gridGeometry(48, 6, (u, v) => {
      const z = (u * 2 - 1) * mix(1, rim(side * (u > 0.5 ? 1 : -1) * Math.PI / 2 + (side > 0 ? 0 : Math.PI)), Math.abs(u * 2 - 1));
      return [side * 0.004, mix(readRoot(0, z), readTop(0, z), v), z];
    }), core));
    const trees = () => {
      const turn = (random() - 0.5) * Math.PI * 0.96 + (side > 0 ? 0 : Math.PI), far = 0.4 + random() * 0.52;
      const x = Math.cos(turn) * far, z = Math.sin(turn) * far;
      return {x, y: readTop(x, z) - 0.015, z, size: 0.03 + random() * 0.04};
    };
    half.add(buildWood(170, () => ({...trees(), size: 0.022 + random() * 0.028})));
    half.add(buildHouses(9, () => ({...trees(), size: 0.06}), random));
    half.traverse((part) => { part.frustumCulled = false; });
    group.add(half);
    return {half, side};
  });
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 3), new THREE.MeshBasicMaterial({color: 0x000000}));
  group.add(heart);

  // `open` how far it is broken, `light` how bright it is inside
  return {group, show(open, light) {
    for (const {half, side} of halves) {
      half.position.set(side * open * 0.34, -open * 0.04, 0);
      half.rotation.z = -side * open * 0.32;
    }
    core.uniforms.shine.value = light;
    heart.scale.set(0.3 + open, 0.6 + open * 1.6, 0.8 + open);
    heart.visible = open > 0.02;
    heart.material.color.setRGB(3.4, 2.0, 0.8).multiplyScalar(light);
  }};
}

// Slabs of ice round each place a finger breaks through: flat at first, then heaved up and tipped over
export function buildIce(spots, random) {
  const slab = new THREE.CylinderGeometry(1, 0.8, 0.34, 5, 1);
  const material = new THREE.MeshStandardMaterial({color: 0x46709c, roughness: 0.42, metalness: 0.1, transparent: true, opacity: 0.85, flatShading: true, emissive: 0x061830});
  const PIECES = 13;
  const mesh = new THREE.InstancedMesh(slab, material, spots.length * PIECES);
  mesh.frustumCulled = false;
  const pieces = spots.flatMap((spot, number) => Array.from({length: PIECES}, (_, piece) => {
    const turn = piece / PIECES * 6.283 + random() * 0.5;
    const big = piece < 8;
    return {number, turn, far: big ? 2.4 + random() * 1.2 : 4.5 + random() * 3, size: big ? 1.3 + random() * 1.3 : 0.6 + random(), tip: 0.5 + random() * 0.8, twist: random() * 6.283, late: big ? 0 : 0.1 + random() * 0.2};
  }));
  const one = new THREE.Object3D();
  const axis = new THREE.Vector3();

  // `breaks` the second each place breaks; `gone` shrinks the slabs away when the hands have risen
  return {mesh, show(t, spotList, breaks, gone) {
    mesh.visible = gone < 1;
    if (!mesh.visible) return;
    pieces.forEach(({number, turn, far, size, tip, twist, late}, index) => {
      const spot = spotList[number];
      const age = t - breaks[number] - late;
      const up = smooth(0, 0.35, age);
      const bulge = smooth(-1.2, 0, age) * 0.25;
      const out = far + up * 1.4;
      one.position.set(spot.x + Math.cos(turn) * out, 0.35 + bulge + up * size * tip * 0.55 + up * Math.exp(-Math.max(0, age) * 3) * 3, spot.z + Math.sin(turn) * out);
      axis.set(Math.sin(turn), 0, -Math.cos(turn));
      one.quaternion.setFromAxisAngle(axis, up * tip);
      one.rotateY(twist);
      one.scale.set(size, 1 + up * 0.6, size * 0.7).multiplyScalar((1 - gone) * smooth(-1.4, -0.4, age));
      one.updateMatrix();
      mesh.setMatrixAt(index, one.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }};
}

// A stag with wide antlers on a snowy ridge: deep chest, lean legs with their joints, a long neck that lifts
export function buildStag(random, rockMaterial) {
  const group = new THREE.Group();
  const hide = new THREE.MeshStandardMaterial({color: 0x3a2416, roughness: 0.75, metalness: 0, emissive: 0x120a08});
  const horn = new THREE.MeshStandardMaterial({color: 0xb89870, roughness: 0.5, emissive: 0x1c1208});
  const rod = (parent, a, b, r1, r2, material = hide) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const long = from.distanceTo(to);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, long, 10).translate(0, long / 2, 0), material);
    mesh.position.copy(from);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    parent.add(mesh);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(r2, 10, 8), material);
    knob.position.copy(to);
    parent.add(knob);
  };
  const lump = (parent, at, size) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), hide);
    mesh.position.set(...at);
    mesh.scale.set(...size);
    parent.add(mesh);
  };
  const stag = new THREE.Group();
  lump(stag, [0.55, 2.35, 0], [0.72, 0.62, 0.42]);
  lump(stag, [-0.65, 2.42, 0], [0.6, 0.52, 0.38]);
  rod(stag, [-0.7, 2.42, 0], [0.55, 2.3, 0], 0.46, 0.52);
  rod(stag, [-1.22, 2.6, 0], [-1.45, 2.42, 0], 0.1, 0.03);
  for (const [x, z, bend] of [[0.8, 0.24, 0.08], [0.55, -0.24, -0.1], [-0.82, 0.24, -0.12], [-0.98, -0.24, 0.1]]) {
    const back = x < 0;
    rod(stag, [x, 2.2, z], [x + bend + (back ? -0.2 : 0.06), 1.3, z * 1.08], back ? 0.24 : 0.19, 0.1);
    rod(stag, [x + bend + (back ? -0.2 : 0.06), 1.3, z * 1.08], [x + bend + (back ? 0.02 : 0), 0.55, z * 1.08], 0.09, 0.065);
    rod(stag, [x + bend + (back ? 0.02 : 0), 0.55, z * 1.08], [x + bend + 0.1, 0.02, z * 1.08], 0.06, 0.09);
  }
  const neck = new THREE.Group();
  neck.position.set(1.0, 2.55, 0);
  rod(neck, [-0.1, -0.1, 0], [0.55, 0.95, 0], 0.4, 0.17);
  lump(neck, [0.68, 1.1, 0], [0.27, 0.22, 0.19]);
  rod(neck, [0.7, 1.08, 0], [1.2, 0.86, 0], 0.17, 0.07);
  for (const side of [-1, 1]) {
    rod(neck, [0.55, 1.22, side * 0.14], [0.38, 1.5, side * 0.38], 0.08, 0.01);
    const beam = [[0.66, 1.28, side * 0.1], [0.45, 1.75, side * 0.42], [0.25, 2.15, side * 0.72], [0.38, 2.55, side * 0.82], [0.66, 2.8, side * 0.72]];
    beam.slice(1).forEach((point, number) => rod(neck, beam[number], point, 0.085 - number * 0.015, 0.07 - number * 0.015, horn));
    // the tines: from which point of the beam, and which way
    for (const [at, way] of [[1, [0.5, 0.2, 0]], [1, [0.45, 0.45, 0.05]], [2, [-0.35, 0.4, 0.05]], [3, [-0.4, 0.28, 0]]]) {
      const from = beam[at];
      rod(neck, from, [from[0] + way[0], from[1] + way[1], from[2] + side * way[2]], 0.05, 0.012, horn);
    }
  }
  stag.add(neck);
  stag.position.y = -0.05;
  group.add(stag);
  const shape = buildMassif(random);
  const ridge = new THREE.Mesh(shape, rockMaterial);
  ridge.scale.set(6, 7, 4);
  ridge.frustumCulled = false;
  // the stag stands on the highest point of its ridge
  const corners = shape.attributes.position;
  let top = 0;
  for (let index = 1; index < corners.count; index += 1) if (corners.getY(index) > corners.getY(top)) top = index;
  ridge.position.set(-corners.getX(top) * 6, -corners.getY(top) * 7 + 0.15, -corners.getZ(top) * 4);
  group.add(ridge);

  return {group, show(t, beat) {
    neck.rotation.z = -0.18 + 0.18 * Math.sin(t * 0.8) + Math.exp(-(beat - Math.floor(beat)) * 5) * 0.08;
  }};
}
