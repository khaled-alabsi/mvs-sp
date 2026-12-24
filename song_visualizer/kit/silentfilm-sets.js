// The other sets of the stage of the effect `silentfilm`: a town of painted fronts under rain of threads, a circus ring with rocking horses,
// a winter wood of card, a sky full of balloons and a volcano of papier mache. Each is a group with `show(t, song, pulse)`, and each has
// pieces that stand as high as their band.
import * as THREE from "three";
import {aliveAt} from "./silentfilm-film.js";
import {brush, canvas, cutout, paint, painted, plyEdge, rope, ropePaint, twoFaced} from "./silentfilm-paint.js";
import {clamp, mix} from "./song.js";

const lumpy = (geometry, much, seed = 0) => {
  const spots = geometry.attributes.position;
  for (let number = 0; number < spots.count; number += 1) {
    const [x, y, z] = [spots.getX(number), spots.getY(number), spots.getZ(number)];
    const by = 1 + much * (Math.sin(x * 3.1 + seed) * Math.sin(y * 4.3 + seed * 2) + 0.6 * Math.sin(z * 5.7 + x * 2.2 + seed));
    spots.setXYZ(number, x * by, y * by, z * by);
  }
  geometry.computeVertexNormals();
  return geometry;
};

// ---- 1. the town in the rain ----
function frontPicture(random, wall, roof, isReal) {
  return canvas(512, 640, (pen) => {
    pen.fillStyle = wall; pen.fillRect(0, 0, 512, 640);
    brush(pen, random, {colour: new THREE.Color(wall).getHex(), count: 240, x: -20, y: -20, wide: 540, high: 660, long: 60, thick: 16, turn: 1.57, wild: 0.3});
    pen.fillStyle = roof; pen.fillRect(0, 0, 512, 190);
    for (let y = 8; y < 186; y += 26) for (let x = (y / 26) % 2 ? 0 : 20; x < 520; x += 40) {
      pen.strokeStyle = "rgba(0,0,0,0.4)"; pen.lineWidth = 4; pen.beginPath(); pen.arc(x, y, 19, 0, Math.PI); pen.stroke();
    }
    pen.fillStyle = "rgba(0,0,0,0.3)"; pen.fillRect(0, 188, 512, 14);
    // windows with a round head, shutters open beside them
    for (const y of [260, 420]) for (const x of [96, 256, 416]) {
      pen.fillStyle = "#f2e8d0"; pen.beginPath(); pen.moveTo(x - 46, y + 96); pen.lineTo(x - 46, y + 30); pen.arc(x, y + 30, 46, Math.PI, 0); pen.lineTo(x + 46, y + 96); pen.fill();
      pen.fillStyle = isReal ? "#ffc860" : "#2a2a30"; pen.beginPath(); pen.moveTo(x - 34, y + 88); pen.lineTo(x - 34, y + 32); pen.arc(x, y + 32, 34, Math.PI, 0); pen.lineTo(x + 34, y + 88); pen.fill();
      pen.fillStyle = isReal ? "#c0602a" : "#8a8680"; pen.beginPath(); pen.moveTo(x - 34, y + 30); pen.quadraticCurveTo(x - 6, y + 40, x - 34, y + 88); pen.fill();
      pen.fillStyle = "rgba(255,255,255,0.45)"; pen.fillRect(x + 8, y + 16, 8, 56);
      pen.fillStyle = roof; pen.fillRect(x - 62, y + 26, 14, 72); pen.fillRect(x + 48, y + 26, 14, 72);
      pen.fillStyle = "#d8cfb8"; pen.fillRect(x - 56, y + 96, 112, 12);
    }
    pen.fillStyle = "#3a2c24"; pen.fillRect(0, 590, 512, 50);
    for (let x = 0; x < 512; x += 46) { pen.fillStyle = "#8a7a68"; pen.beginPath(); pen.ellipse(x + 22, 616, 20, 14, 0, 0, 7); pen.fill(); }
  });
}

export function buildTown(random) {
  const group = new THREE.Group();
  const edge = plyEdge(random);
  const ropes = ropePaint();
  const looks = [["#b8b4ac", "#4a464a", "#e8a060", "#8a2a22"], ["#8a8884", "#2e2c30", "#3a7aa0", "#282a5a"], ["#d0ccc4", "#5e5a5c", "#e8d0a0", "#2a6a4a"], ["#9a9690", "#3a3638", "#c85a70", "#4a2a5a"]]
    .map(([grey, greyRoof, colour, roof]) => twoFaced(frontPicture(random, grey, greyRoof, false), frontPicture(random, colour, roof, true), {roughness: 0.9, glow: 0.12}));
  const fronts = [];
  const spots = [[-11.5, -10, 7.4], [-7.6, -8.4, 5.6], [-3.8, -10.6, 8.6], [0.2, -8.8, 6.2], [4, -10.8, 9.2], [7.8, -8.2, 5.8], [11.6, -10, 7.6], [-9.6, -4.6, 3.6], [9.8, -4, 3.9], [-5.6, -3, 2.6], [5.4, -2.4, 2.4]];
  spots.forEach(([x, z, high], number) => {
    const wide = high * (0.34 + random() * 0.1);
    const roofs = number % 3 === 0 ? [[wide, high * 0.72], [wide * 0.3, high], [-wide * 0.3, high], [-wide, high * 0.72]]
      : number % 3 === 1 ? [[wide, high * 0.76], [0.15, high], [-wide, high * 0.7]] : [[wide, high * 0.78], [wide * 0.7, high * 0.9], [wide * 0.2, high * 0.86], [0, high], [-wide * 0.45, high * 0.85], [-wide, high * 0.8]];
    const front = cutout([[-wide, 0], [wide, 0], ...roofs], looks[number % 4], edge, {deep: 0.3});
    front.position.set(x, 0, z);
    front.rotation.y = (random() - 0.5) * 0.3;
    const chimney = cutout([[-0.22, 0], [0.22, 0], [0.24, 0.9], [0.34, 1], [-0.34, 1], [-0.24, 0.9]], looks[(number + 1) % 4], edge, {deep: 0.2});
    chimney.position.set(wide * 0.5, high * 0.76, -0.2);
    front.add(chimney);
    group.add(front);
    fronts.push({front, high, band: ((number * 5) % 11) / 11, z});
  });
  // the rain: beads on threads that run down from the flies
  const THREADS = 150;
  const threads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 4).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({color: 0xd8d4c8, roughness: 0.6}), THREADS);
  const drops = new THREE.InstancedMesh(new THREE.LatheGeometry([[0.001, 0], [0.07, 0.05], [0.085, 0.13], [0.05, 0.25], [0.001, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)), 10),
    new THREE.MeshPhysicalMaterial({color: 0x9ad0f4, roughness: 0.08, metalness: 0.4, envMapIntensity: 2}), THREADS * 2);
  threads.frustumCulled = drops.frustumCulled = false;
  group.add(threads, drops);
  const rain = Array.from({length: THREADS}, () => ({x: (random() - 0.5) * 25, z: -11 + random() * 13, at: random(), speed: 0.35 + random() * 0.3, low: 1.5 + random() * 4}));
  const holder = new THREE.Object3D();
  group.show = (t, song, pulse) => {
    fronts.forEach(({front, high, band}, number) => {
      const level = song.bandAt(t, band) ** 1.3;
      front.scale.y = 0.86 + level * 0.3 + pulse * 0.03;
      front.rotation.z = Math.sin(t * 1.5 + number) * 0.012 + pulse * (number % 2 ? 0.035 : -0.035);
    });
    rain.forEach(({x, z, at, speed, low}, number) => {
      holder.position.set(x, low, z);
      holder.scale.set(1, 18 - low, 1);
      holder.updateMatrix();
      threads.setMatrixAt(number, holder.matrix);
      for (const n of [0, 1]) {
        const way = (at + n * 0.5 + t * speed) % 1;
        holder.position.set(x, 16 - way * (16 - low), z);
        holder.scale.setScalar(1 + pulse * 0.5);
        holder.updateMatrix();
        drops.setMatrixAt(number * 2 + n, holder.matrix);
      }
    });
    threads.instanceMatrix.needsUpdate = drops.instanceMatrix.needsUpdate = true;
  };
  return group;
}

// ---- 2. the circus ----
const HORSE = [[-1.5, 0.45], [-2.05, 1.0], [-2.45, 0.35], [-2.25, -0.45], [-1.95, 0.25], [-1.55, -0.1], [-1.75, -0.75], [-2.0, -1.4], [-1.65, -1.55], [-1.2, -0.85], [-0.85, -0.55], [-0.8, -1.55],
  [-0.45, -1.55], [-0.35, -0.6], [0.3, -0.55], [0.75, -0.8], [1.1, -1.5], [1.45, -1.45], [1.15, -0.65], [1.3, -0.4], [1.95, -0.75], [1.85, -1.3], [2.2, -1.3], [2.35, -0.55], [1.6, 0.05],
  [1.55, 0.55], [1.9, 1.15], [2.35, 0.95], [2.65, 1.2], [2.2, 1.75], [2.0, 2.3], [1.82, 1.85], [1.45, 1.9], [1.05, 1.45], [0.65, 0.8], [-0.1, 0.62], [-0.9, 0.75]];

function horsePicture(random, coat, mane, cloth, isReal) {
  return canvas(512, 512, (pen) => {
    pen.fillStyle = coat; pen.fillRect(0, 0, 512, 512);
    brush(pen, random, {colour: new THREE.Color(coat).getHex(), count: 200, wide: 512, high: 512, long: 50, thick: 14, turn: 0.3, wild: 0.8});
    // the outline spans -2.45..2.65 across and -1.55..2.3 up
    const at = (x, y) => [((x + 2.45) / 5.1) * 512, (1 - (y + 1.55) / 3.85) * 512];
    const curve = (list, colour, wide) => { pen.strokeStyle = colour; pen.lineWidth = wide; pen.lineCap = "round"; pen.beginPath(); list.forEach((point, n) => pen[n ? "lineTo" : "moveTo"](...at(...point))); pen.stroke(); };
    for (let n = 0; n < 14; n += 1) curve([[1.95 - n * 0.09, 1.85 - n * 0.09], [1.3 - n * 0.09, 1.6 - n * 0.09], [1.05 - n * 0.1, 1.05 - n * 0.07]], mane, 9);
    for (let n = 0; n < 12; n += 1) curve([[-1.6, 0.45], [-2.1 - n * 0.02, 0.7 - n * 0.08], [-2.2 - n * 0.01, -0.1 - n * 0.02]], mane, 8);
    pen.fillStyle = cloth; pen.beginPath(); [[-0.75, 0.75], [0.55, 0.72], [0.75, -0.25], [0.2, -0.45], [-0.55, -0.35], [-0.9, -0.1]].forEach((point, n) => pen[n ? "lineTo" : "moveTo"](...at(...point))); pen.fill();
    curve([[-0.9, -0.1], [-0.55, -0.35], [0.2, -0.45], [0.75, -0.25]], "#f2d890", 12);
    for (let n = 0; n < 7; n += 1) { pen.fillStyle = "#f2d890"; pen.beginPath(); pen.arc(...at(-0.75 + n * 0.23, -0.55 - Math.sin(n) * 0.04), 7, 0, 7); pen.fill(); }
    // a clear light line all round, with a dark one inside it, so each horse stands off whatever is behind
    pen.lineJoin = "round";
    curve([...HORSE, HORSE[0]], "#2a2018", 40);
    curve([...HORSE, HORSE[0]], isReal ? "#fff0c0" : "#fbf8ee", 24);
    curve([[1.6, 1.55], [2.45, 1.15]], cloth, 12); curve([[1.6, 1.55], [0.3, 0.8]], cloth, 9);
    pen.fillStyle = "#14100c"; pen.beginPath(); pen.arc(...at(2.02, 1.5), 9, 0, 7); pen.fill();
    pen.fillStyle = "#fff"; pen.beginPath(); pen.arc(...at(2.04, 1.52), 3, 0, 7); pen.fill();
    pen.fillStyle = "#2a2018"; for (const [x, y] of [[-1.85, -1.45], [-0.62, -1.5], [1.28, -1.45], [2.02, -1.26]]) { const [px, py] = at(x, y); pen.fillRect(px - 20, py - 10, 40, 24); }
  });
}

export function buildCircus(random) {
  const group = new THREE.Group();
  const edge = plyEdge(random);
  // the tent: hanging strips, each cut to a point at the foot
  const stripes = [["#d8d4cc", "#f4e4c0"], ["#57535a", "#b0242c"]].map(([grey, colour]) => twoFaced(painted(random, grey, {turn: 1.57, wild: 0.1}), painted(random, colour, {turn: 1.57, wild: 0.1}), {roughness: 1}));
  for (let number = 0; number < 17; number += 1) {
    const x = -13.6 + number * 1.7;
    const low = 7.6 + Math.abs(x) * -0.24 + (number % 2) * 0.3;
    const strip = cutout([[-0.88, low], [0, low - 0.8], [0.88, low], [0.88, 17], [-0.88, 17]], stripes[number % 2], edge, {deep: 0.08});
    strip.position.set(x, 0, -11 + Math.abs(x) * 0.18);
    group.add(strip);
  }
  // the ring: a curb of painted blocks
  const curb = [["#cfcbc2", "#e8a818"], ["#59555c", "#b8222a"]].map(([grey, colour]) => twoFaced(painted(random, grey), painted(random, colour), {roughness: 0.7}));
  for (let number = 0; number < 26; number += 1) {
    const a = (number / 26) * Math.PI * 2;
    const block = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 8.9, 0.7, 6, 1, false, a, (Math.PI * 2) / 26 - 0.012), curb[number % 2]);
    block.scale.z = 0.56;
    block.position.set(0, 0.35, -2.6);
    block.castShadow = block.receiveShadow = true;
    if (Math.abs(a) > 0.62 && Math.abs(a - Math.PI * 2) > 0.62) group.add(block);
  }
  // three rocking horses that go round
  const coats = [["#e8e4dc", "#6a6668", "#8a8684", "#f4ecd8", "#d89020", "#b0242c"], ["#57535a", "#d8d4cc", "#b4b0aa", "#3a2a4a", "#f0e4c0", "#1c6a8a"], ["#a8a49c", "#3a3638", "#726e70", "#b8602a", "#3a1c14", "#2a6a3a"]];
  const horses = coats.map(([grey, greyMane, greyCloth, coat, mane, cloth], number) => {
    const own = new THREE.Group();
    const horse = cutout(HORSE, twoFaced(horsePicture(random, grey, greyMane, greyCloth, false), horsePicture(random, coat, mane, cloth, true), {roughness: 0.6, realRoughness: 0.28}), edge, {deep: 0.34});
    horse.position.y = 2.05;
    const rocker = cutout([[-2.6, 0.75], [-1.8, 0.2], [-0.6, 0], [0.6, 0], [1.8, 0.2], [2.6, 0.75], [1.8, 0.55], [0.6, 0.38], [-0.6, 0.38], [-1.8, 0.55]], curb[1 - (number % 2)], edge, {deep: 0.6});
    own.add(horse, rocker);
    own.scale.setScalar(0.95);
    group.add(own);
    return own;
  });
  // painted balls on drums, the equalizer of the ring
  const balls = Array.from({length: 12}, (_, number) => {
    const colour = new THREE.Color().setHSL(number / 12, 0.75, 0.5);
    const grey = new THREE.Color().setScalar(0.25 + (number % 3) * 0.2);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20), twoFaced(painted(random, grey.getHex(), {size: 256, turn: 0, extra: (pen, size) => { pen.fillStyle = "#eee8da"; pen.fillRect(0, size * 0.42, size, size * 0.16); }}),
      painted(random, colour.getHex(), {size: 256, turn: 0, extra: (pen, size) => { pen.fillStyle = "#f8ecc0"; pen.fillRect(0, size * 0.42, size, size * 0.16); }}), {roughness: 0.5, realRoughness: 0.2}));
    ball.castShadow = true;
    const x = -11 + number * 2;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.6, 24), curb[number % 2]);
    drum.position.set(x, 0.3, 4.6 - Math.abs(x) * 0.02);
    drum.castShadow = drum.receiveShadow = true;
    group.add(drum, ball);
    return {ball, x, band: number / 11, z: drum.position.z};
  });
  group.show = (t, song, pulse) => {
    // each rides its own stretch of the ring, to and fro, always side on to the hall
    horses.forEach((horse, number) => {
      const [x, z, way] = [[-6.6, -3.6, 1], [0.2, -0.8, -1], [6.8, -4.2, -1]][number];
      horse.position.set(x + Math.sin(t * 0.9 + number * 2.1) * 0.5, 0.15 + pulse * 0.9 * (number % 2 ? 1 : 0.6), z);
      horse.rotation.set(0, (way > 0 ? 0 : Math.PI) + Math.sin(t * 0.7 + number) * 0.18, Math.sin(t * 5.2 + number * 2) * 0.14 + pulse * 0.08, "YXZ");
      horse.scale.setScalar(1.2);
    });
    for (const {ball, x, band, z} of balls) {
      const level = song.bandAt(t, band) ** 1.2;
      ball.position.set(x, 1.1 + level * 3.2, z);
      ball.rotation.set(t * 2 + x, x, 0);
      ball.scale.set(1 + (1 - level) * 0.08, 1 - (1 - level) * 0.08, 1 + (1 - level) * 0.08);
    }
  };
  return group;
}

// ---- 3. the winter wood ----
export function buildWinter(random) {
  const group = new THREE.Group();
  const edge = plyEdge(random);
  const snowTips = (base, isReal) => painted(random, base, {turn: 1.2, wild: 0.6, extra: (pen, size) => {
    pen.strokeStyle = isReal ? "rgba(235,248,255,0.95)" : "rgba(244,242,236,0.9)"; pen.lineWidth = 17; pen.lineCap = "round";
    for (const [y, wide] of [[0.2, 0.2], [0.45, 0.34], [0.72, 0.46], [0.93, 0.48]]) for (let x = 0.5 - wide; x < 0.5 + wide; x += 0.09) { pen.beginPath(); pen.moveTo(x * size, y * size); pen.quadraticCurveTo((x + 0.045) * size, (y + 0.05) * size, (x + 0.09) * size, y * size); pen.stroke(); }
  }});
  const needles = [["#8a8884", "#14605a"], ["#5e5c60", "#1c4a6a"], ["#a8a69e", "#2a7a4a"]].map(([grey, colour]) => twoFaced(snowTips(grey, false), snowTips(colour, true), {roughness: 0.9}));
  const half = [[0.16, 0], [0.16, 0.42], [1.25, 0.34], [0.72, 0.95], [0.98, 1.0], [0.5, 1.62], [0.72, 1.68], [0.3, 2.3], [0.46, 2.36], [0, 3.1]];
  const outline = [...half.slice().reverse().slice(1).map(([x, y]) => [-x, y]), ...half];
  const pines = [];
  for (let number = 0; number < 22; number += 1) {
    const x = -12.5 + ((number * 7) % 22) * 1.18 + random() * 0.6;
    const z = number % 3 === 0 ? -3.6 - random() : number % 3 === 1 ? -7 - random() : -10.4 - random();
    const size = (Math.abs(x) < 4 && z > -5 ? 0.7 : 1.1) + random() * 0.8;
    const pine = cutout(outline, needles[number % 3], edge, {deep: 0.18});
    pine.position.set(x, 0, z);
    group.add(pine);
    pines.push({pine, size, band: ((number * 7) % 22) / 21});
  }
  const drift = twoFaced(painted(random, 0xd8d6d0, {turn: 0, wild: 0.3}), painted(random, 0xcfe6ff, {turn: 0, wild: 0.3}), {roughness: 1});
  for (const [z, high, shift] of [[-2.2, 0.9, 0], [-5.6, 1.6, 2.4], [-9, 2.6, -1.8]]) {
    const hill = Array.from({length: 15}, (_, n) => [-14 + n * 2, high * (0.55 + 0.45 * Math.sin(n * 1.3 + shift))]);
    const mound = cutout([[-14, 0], [14, 0], ...hill.reverse()], drift, edge, {deep: 0.25});
    mound.position.z = z;
    group.add(mound);
  }
  // flakes of white paper
  const flakes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.09, 6), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x333a44}), 420);
  flakes.frustumCulled = false;
  group.add(flakes);
  const snow = Array.from({length: 420}, () => ({x: (random() - 0.5) * 28, z: -12 + random() * 19, at: random(), speed: 0.06 + random() * 0.08, turn: random() * 7}));
  const holder = new THREE.Object3D();
  group.show = (t, song, pulse) => {
    pines.forEach(({pine, size, band}, number) => {
      const level = song.bandAt(t, band) ** 1.25;
      pine.scale.set(size, size * (0.72 + level * 0.75), size);
      pine.rotation.z = Math.sin(t * 1.2 + number) * 0.02 + pulse * (number % 2 ? 0.06 : -0.06);
    });
    snow.forEach(({x, z, at, speed, turn}, number) => {
      const way = (at + t * speed) % 1;
      holder.position.set(x + Math.sin(t + turn) * 0.5, 14 - way * 14, z);
      holder.rotation.set(t * 2 + turn, t * 1.3 + turn * 2, 0);
      holder.scale.setScalar(0.6 + (turn % 1) + pulse * 0.6);
      holder.updateMatrix();
      flakes.setMatrixAt(number, holder.matrix);
    });
    flakes.instanceMatrix.needsUpdate = true;
  };
  return group;
}

// ---- 4. the balloons ----
export function buildBalloons(random) {
  const group = new THREE.Group();
  const edge = plyEdge(random);
  const string = new THREE.MeshStandardMaterial({color: 0xd8d0c0, roughness: 1});
  const oval = Array.from({length: 28}, (_, n) => { const a = (n / 28) * 6.283; return [Math.cos(a) * (Math.sin(a) < 0 ? 0.75 * (1 + Math.sin(a) * 0.18) : 0.75), Math.sin(a) * 0.92]; });
  const shape = new THREE.SphereGeometry(0.75, 36, 24);
  const at = shape.attributes.position;
  for (let number = 0; number < at.count; number += 1) {
    const y = at.getY(number) / 0.75;
    const by = y < 0 ? 1 - y * y * 0.22 : 1;
    at.setXYZ(number, at.getX(number) * by, y * 0.92, at.getZ(number) * by);
  }
  shape.computeVertexNormals();
  const kinds = [0xd8202a, 0xf2b012, 0x1c82c8, 0x2aa862, 0xb83ab0, 0xf06a1a].map((colour, number) => {
    const grey = new THREE.Color().setScalar(0.1 + (number % 4) * 0.13).getHex();
    // painted round, on the flat card: lit from the upper left, dark at the far side, a rim and a glint
    const round = (pen) => {
      const shade = pen.createRadialGradient(92, 84, 12, 128, 128, 175);
      shade.addColorStop(0, "rgba(255,255,255,0.55)"); shade.addColorStop(0.3, "rgba(255,255,255,0.05)"); shade.addColorStop(0.62, "rgba(0,0,0,0.25)"); shade.addColorStop(1, "rgba(0,0,0,0.78)");
      pen.fillStyle = shade; pen.fillRect(0, 0, 256, 256);
      pen.strokeStyle = "rgba(20,12,10,0.7)"; pen.lineWidth = 9; pen.beginPath(); pen.ellipse(128, 128, 124, 124, 0, 0, 7); pen.stroke();
      pen.fillStyle = "rgba(255,255,255,0.92)"; pen.beginPath(); pen.ellipse(82, 74, 15, 32, 0.6, 0, 7); pen.fill();
      pen.beginPath(); pen.arc(104, 122, 7, 0, 7); pen.fill();
    };
    const card = twoFaced(painted(random, grey, {size: 256, turn: 1.3, extra: round}), painted(random, colour, {size: 256, turn: 1.3, extra: round}), {roughness: 0.8});
    const real = new THREE.MeshPhysicalMaterial({color: colour, roughness: 0.12, clearcoat: 1, sheen: 0.4, envMapIntensity: 1.3, emissive: colour, emissiveIntensity: 0.14});
    return {card, real};
  });
  const bunch = [];
  for (let number = 0; number < 46; number += 1) {
    const own = new THREE.Group();
    const kind = kinds[number % 6];
    const card = cutout(oval, kind.card, edge, {deep: 0.1});
    const real = new THREE.Mesh(shape, kind.real);
    real.castShadow = true;
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.2, 10), kind.real);
    knot.position.y = -0.98;
    own.add(card, real, knot, rope([0, -1.05, 0], [(random() - 0.5) * 0.8, -5, 0], {thick: 0.012, material: string, sag: 0.4}));
    const x = -12.5 + ((number * 13) % 46) * 0.55 + (random() - 0.5);
    const z = -12 + random() * 9;
    own.position.set(x, 0, z);
    group.add(own);
    bunch.push({own, card, real, knot, x, low: 2.2 + ((number * 7) % 9) * 0.55, size: 0.75 + random() * 0.6, band: ((number * 13) % 46) / 45, seed: random() * 7});
  }
  // the great one with its basket, painted in gores
  const gores = (colours) => canvas(1024, 512, (pen) => {
    for (let n = 0; n < 16; n += 1) { pen.fillStyle = colours[n % colours.length]; pen.fillRect(n * 64, 0, 65, 512); brush(pen, random, {colour: new THREE.Color(colours[n % colours.length]).getHex(), count: 12, x: n * 64, wide: 50, high: 512, long: 90, thick: 14, turn: 1.57, wild: 0.1}); }
    for (const y of [170, 350]) { pen.fillStyle = "#e8d090"; pen.fillRect(0, y, 1024, 18); for (let x = 16; x < 1024; x += 32) { pen.beginPath(); pen.arc(x, y + 34, 9, 0, 7); pen.fill(); } }
  });
  const great = new THREE.Group();
  const envelope = new THREE.Mesh(new THREE.LatheGeometry([[0.35, -2.4], [0.9, -1.9], [1.9, -0.6], [2.35, 0.6], [2.2, 1.6], [1.5, 2.4], [0.001, 2.75]].map(([x, y]) => new THREE.Vector2(x, y)), 48),
    twoFaced(gores(["#d8d4cc", "#57535a"]), gores(["#c8242c", "#f2c044", "#1c6a9a", "#f4e8c8"]), {roughness: 0.6, side: THREE.DoubleSide, glow: 0.1}));
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.48, 0.75, 20, 1, true), paint(canvas(256, 128, (pen) => {
    pen.fillStyle = "#8a6030"; pen.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 128; y += 14) for (let x = (y / 14) % 2 ? 0 : 12; x < 256; x += 24) { pen.fillStyle = "#c89a58"; pen.fillRect(x, y, 17, 11); }
  }), {side: THREE.DoubleSide}));
  basket.position.y = -3.9;
  envelope.castShadow = basket.castShadow = true;
  great.add(envelope, basket);
  for (let n = 0; n < 6; n += 1) { const a = (n / 6) * 6.283; great.add(rope([Math.cos(a) * 0.6, -3.5, Math.sin(a) * 0.6], [Math.cos(a) * 1.1, -1.75, Math.sin(a) * 1.1], {thick: 0.018, material: string})); }
  group.add(great);
  group.show = (t, song, pulse) => {
    for (const {own, card, real, knot, x, low, size, band, seed} of bunch) {
      const level = song.bandAt(t, band) ** 1.2;
      own.position.set(x + Math.sin(t * 0.5 + seed) * 0.6, low + level * 4.4 + Math.sin(t * 1.4 + seed) * 0.25, own.position.z);
      own.scale.setScalar(size * (1 + pulse * 0.16));
      own.rotation.z = Math.sin(t * 0.9 + seed) * 0.12;
      const isReal = aliveAt(own.position) > 0.5;
      real.visible = knot.visible = isReal;
      card.visible = !isReal;
    }
    great.position.set(3.2 + Math.sin(t * 0.23) * 2.2, 8.6 + Math.sin(t * 0.7) * 0.5 + pulse * 0.4, -7.5);
    great.rotation.set(0, t * 0.25, Math.sin(t * 0.6) * 0.05);
  };
  return group;
}

// ---- 5. the volcano ----
export function buildVolcano(random) {
  const group = new THREE.Group();
  const edge = plyEdge(random);
  const mache = (ground, strip, ink) => canvas(1024, 512, (pen) => {
    pen.fillStyle = ground; pen.fillRect(0, 0, 1024, 512);
    for (let number = 0; number < 260; number += 1) {
      pen.save();
      pen.translate(random() * 1024, random() * 512);
      pen.rotate((random() - 0.5) * 1.6 + 1.57);
      const long = 60 + random() * 120;
      pen.fillStyle = strip[number % strip.length];
      pen.globalAlpha = 0.75;
      pen.fillRect(-long / 2, -20, long, 40);
      pen.fillStyle = ink;
      pen.globalAlpha = 0.4;
      for (let line = -14; line < 16; line += 7) for (let x = -long / 2 + 4; x < long / 2 - 8; x += 7 + random() * 9) pen.fillRect(x, line, 4 + random() * 5, 2.4);
      pen.restore();
    }
    brush(pen, random, {colour: new THREE.Color(ground).getHex(), count: 130, wide: 1024, high: 512, long: 90, thick: 24, turn: 1.57, wild: 0.4, alpha: 0.35});
  });
  const cone = new THREE.Mesh(lumpy(new THREE.LatheGeometry([[7.6, 0], [6.2, 0.6], [4.6, 2.1], [3.3, 3.8], [2.3, 5.6], [1.75, 6.7], [1.95, 7.1], [1.45, 7.05], [1.1, 6.4], [0.001, 6.2]].map(([x, y]) => new THREE.Vector2(x, y)), 64), 0.045, 2),
    twoFaced(mache("#8a8680", ["#d8d2c4", "#b8b2a6", "#6a6660"], "#2a2a2a"), mache("#6a2e1c", ["#8a3a22", "#4a2014", "#a8582a"], "#1c0a06"), {roughness: 0.92, side: THREE.DoubleSide}));
  cone.position.set(2.2, 0, -8);
  cone.scale.z = 0.62;
  cone.castShadow = cone.receiveShadow = true;
  group.add(cone);
  // lava down its sides
  const molten = new THREE.MeshStandardMaterial({color: 0xff5a10, emissive: 0xff4a08, emissiveIntensity: 1.6, roughness: 0.4});
  const rivers = [-1.5, -0.55, 0.35, 1.25].map((turn, number) => {
    const path = [[1.7, 7.05], [2.05, 6.5], [2.75, 4.9], [3.7, 3.4], [5, 1.9], [6.9, 0.5]].map(([r, y], n) => {
      const a = turn + Math.sin(n * 1.7 + number * 3) * 0.14;
      return new THREE.Vector3(2.2 + Math.sin(a) * (r + 0.14), y + 0.08, -8 + Math.cos(a) * (r + 0.14) * 0.62);
    });
    const river = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 40, 0.19 + (number % 2) * 0.08, 8), molten);
    river.scale.set(1, 1, 1);
    group.add(river);
    return river;
  });
  const puffShape = lumpy(new THREE.IcosahedronGeometry(1, 3), 0.2, 4);
  const smoke = Array.from({length: 14}, () => {
    const puff = new THREE.Mesh(puffShape, new THREE.MeshStandardMaterial({color: 0xe8e2dc, roughness: 1, emissive: 0x2a1c18}));
    puff.castShadow = true;
    group.add(puff);
    return puff;
  });
  const rocks = new THREE.InstancedMesh(lumpy(new THREE.IcosahedronGeometry(0.28, 1), 0.35, 1), molten, 60);
  rocks.frustumCulled = false;
  group.add(rocks);
  // palms of card at its foot, and tongues of flame that stand as high as their band
  const leafPaint = twoFaced(painted(random, 0x6a6864, {turn: 0.8}), painted(random, 0x2a8a3a, {turn: 0.8}));
  const trunkPaint = twoFaced(painted(random, 0x9a968e, {turn: 0}), painted(random, 0x9a5a2a, {turn: 0}));
  const palms = [-11, -8.4, 10.8].map((x, number) => {
    const palm = new THREE.Group();
    const trunk = cutout([[-0.3, 0], [0.3, 0], [0.34, 1.4], [0.62, 2.7], [0.95, 3.6], [0.66, 3.65], [0.25, 2.7], [-0.14, 1.4]], trunkPaint, edge, {deep: 0.2});
    palm.add(trunk);
    for (const [turn, long] of [[2.7, 2.2], [1.95, 1.9], [1.1, 1.8], [0.3, 2.3], [-0.35, 1.7], [3.4, 1.8]]) {
      const leaf = cutout([[0, -0.12], [long * 0.3, 0.3], [long * 0.65, 0.3], [long, -0.3], [long * 0.72, -0.05], [long * 0.6, -0.32], [long * 0.45, -0.05], [long * 0.3, -0.3], [long * 0.18, -0.06]], leafPaint, edge, {deep: 0.07});
      leaf.position.set(0.85, 3.65, 0.06 * turn);
      leaf.rotation.z = turn;
      palm.add(leaf);
    }
    palm.position.set(x, 0, number === 2 ? -6 : -5 - number * 2);
    palm.scale.setScalar(1.15);
    group.add(palm);
    return palm;
  });
  const flameShape = [[0, 0], [0.55, 0.3], [0.6, 0.85], [0.28, 0.65], [0.36, 1.5], [0.02, 1.15], [-0.1, 2.1], [-0.3, 1.1], [-0.58, 1.4], [-0.5, 0.75], [-0.66, 0.4]];
  const firePaint = [["#d8d4cc", "#ffcc20"], ["#8a8684", "#f0501a"]].map(([grey, colour]) => twoFaced(painted(random, grey), painted(random, colour), {glow: 0.6}));
  const flames = Array.from({length: 20}, (_, number) => {
    const flame = cutout(flameShape, firePaint[number % 2], edge, {deep: 0.1});
    const x = -11.4 + number * 1.2;
    flame.position.set(x, 0, -1.2 - Math.sin((number / 19) * Math.PI) * 1.9);
    group.add(flame);
    return {flame, band: number / 19};
  });
  const throws_ = Array.from({length: 60}, () => ({way: (random() - 0.5) * 2, up: 0.5 + random(), deep: (random() - 0.5), late: random()}));
  group.show = (t, song, pulse) => {
    const hot = aliveAt(cone.position);
    for (const river of rivers) river.visible = hot > 0.5;
    molten.emissiveIntensity = 1.2 + pulse * 1.8;
    smoke.forEach((puff, number) => {
      const age = (t * 0.22 + number / 14) % 1;
      puff.position.set(2.2 + Math.sin(number * 3 + t * 0.4) * age * 2.2 + age * 2.5, 7.4 + age * 7, -8 + Math.cos(number * 5) * age);
      puff.scale.setScalar((0.45 + age * 1.5) * (1 - age ** 6) * (1 + pulse * 0.2));
    });
    const holder = new THREE.Object3D();
    throws_.forEach(({way, up, deep, late}, number) => {
      const age = ((t * 0.9 + late) % 1) * 1.6;
      holder.position.set(2.2 + way * age * 5, 7 + up * age * 7 - 5 * age * age, -7.6 + deep * age * 3);
      holder.rotation.set(age * 7 + number, age * 5, 0);
      holder.scale.setScalar(hot > 0.5 ? 0.3 + pulse * 1.3 : 0.001);
      holder.updateMatrix();
      rocks.setMatrixAt(number, holder.matrix);
    });
    rocks.instanceMatrix.needsUpdate = true;
    for (const {flame, band} of flames) {
      const level = song.bandAt(t, band) ** 1.2;
      flame.scale.set(0.8 + level * 0.3, 0.35 + level * 1.7, 1);
      flame.rotation.z = Math.sin(t * 6 + band * 20) * 0.08;
    }
    palms.forEach((palm, number) => { palm.rotation.z = Math.sin(t * 1.3 + number) * 0.025 + pulse * (number % 2 ? 0.05 : -0.05); });
  };
  return group;
}
