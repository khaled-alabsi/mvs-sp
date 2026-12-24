// Three stations. A desert whose dunes are loudspeaker cloth and breathe. A wood of aerials where birds made of notes live. And a town of
// chessmen laid in kitchen tiles that melts at noon.
import * as THREE from "three";
import {buildCanvasTexture, buildEcho, buildPipe, buildPoints, lathe, mesh, TAU} from "./magiceye-common.js";
import {buildGround, buildWorld, lumps} from "./magiceye-world.js";
import {buildRandom, smooth} from "./song.js";

const physical = (settings) => new THREE.MeshPhysicalMaterial(settings);
const standard = (settings) => new THREE.MeshStandardMaterial(settings);

// ---- the dunes of loudspeaker cloth ----

// A loudspeaker sunk in the sand, its cone facing +y
function buildSpeaker(materials, paper) {
  const speaker = new THREE.Group();
  speaker.add(mesh(lathe([[0.9, -1.5], [1.7, -0.95], [2.5, -0.6], [2.7, -0.3], [2.75, 0.05], [2.6, 0.2], [2.3, 0.22], [2.2, 0.1]], 72), materials.brass));
  const surround = mesh(new THREE.TorusGeometry(1.98, 0.22, 20, 96).rotateX(Math.PI / 2), materials.bakelite, 0, 0.04, 0);
  speaker.add(surround);
  const cone = new THREE.Group();
  cone.add(mesh(lathe([[0.5, -0.75], [0.8, -0.62], [1.2, -0.42], [1.55, -0.24], [1.8, 0.02]], 72), paper));
  for (const r of [0.85, 1.15, 1.45]) cone.add(mesh(new THREE.TorusGeometry(r, 0.022, 6, 80).rotateX(Math.PI / 2), paper, 0, -0.6 + (r - 0.8) * 0.5, 0));
  cone.add(mesh(lathe([[0, -0.35], [0.2, -0.38], [0.42, -0.52], [0.55, -0.73]], 48), materials.copper));
  speaker.add(cone);
  for (let k = 0; k < 8; k += 1) speaker.add(mesh(new THREE.SphereGeometry(0.1, 14, 8), materials.steel, Math.cos(k / 8 * TAU) * 2.46, 0.2, Math.sin(k / 8 * TAU) * 2.46));
  speaker.cone = cone;
  return speaker;
}

export function buildDunes(renderer, materials) {
  const random = buildRandom(53);
  const world = buildWorld(renderer, {top: 0x083848, mid: 0xf09040, low: 0x3a1410, cloud: 0xffd090, cover: 0.3, sun: 0xffc050, sunDir: [-0.7, 0.14, -0.7],
    key: 0xffa850, keyPower: 3.8, keyDir: [-0.8, 0.32, 0.25], second: 0x20b0c0, secondPower: 2.2, hemi: 0.5, fog: 0xc06830, fogNear: 30, fogFar: 150, env: 0.5}, {reach: 24});
  const {scene} = world;
  // the cloth's own weave: fine threads, each a little thicker or paler than the next, with no stripe that would draw a grid
  const weave = buildCanvasTexture(512, 512, (pen, width, height, chance) => {
    pen.fillStyle = "#7a5434";
    pen.fillRect(0, 0, width, height);
    for (let row = 0; row < 64; row += 1) {
      for (let column = 0; column < 64; column += 1) {
        const shade = 150 + chance() * 90;
        pen.fillStyle = `rgb(${shade},${shade * 0.76},${shade * 0.52})`;
        if ((row + column) % 2) pen.fillRect(column * 8 + 1, row * 8, 6, 8);
        else pen.fillRect(column * 8, row * 8 + 1, 8, 6);
      }
    }
  }, {repeat: [19, 19]});
  const cloth = physical({map: weave, bumpMap: weave, bumpScale: 1.6, color: 0xffffff, vertexColors: true, roughness: 0.86, sheen: 1, sheenColor: 0xffb060, sheenRoughness: 0.4});
  // the height of a dune: long ridges with a sharp crest
  const ridge = (x, z) => {
    const along = x * 0.19 + Math.sin(z * 0.11) * 1.7 + Math.sin(z * 0.047 + x * 0.03) * 2.4;
    const crest = 1 - Math.abs(Math.sin(along));
    const ripple = 0.22 * Math.pow(0.5 + 0.5 * Math.sin(x * 1.5 + z * 0.55 + Math.sin(z * 0.45) * 2.2), 2) * smooth(1.5, 6, Math.hypot(x, z + 5));
    return Math.pow(crest, 1.7) * (1.8 + 2.6 * (0.5 + 0.5 * Math.sin(x * 0.07 - z * 0.09))) * smooth(3, 11, Math.hypot(x * 0.8, z + 4)) + ripple;
  };
  // the hollows are of a cool teal cloth, the crests of an orange one
  const ground = buildGround(170, 220, ridge, (x, z, y, colour) => colour.setRGB(0.1, 0.85, 1.35).lerp(new THREE.Color(1.6, 1.0, 0.55), smooth(0.02, 2.6, y + lumps(x * 0.22, z * 0.22) * 1.1)).multiplyScalar(0.92 + 0.2 * lumps(x * 0.4, z * 0.4)), cloth);
  ground.castShadow = true;
  scene.add(ground);
  const spot = ground.geometry.attributes.position;
  const rest = Float32Array.from({length: spot.count}, (_, k) => spot.getY(k));

  const paper = physical({map: buildCanvasTexture(512, 256, (pen, width, height, chance) => {
    pen.fillStyle = "#3a2a22";
    pen.fillRect(0, 0, width, height);
    for (let k = 0; k < 9000; k += 1) {
      pen.fillStyle = `rgba(${chance() * 220},${chance() * 150},90,0.18)`;
      pen.fillRect(chance() * width, chance() * height, 1.5, 6);
    }
  }), roughness: 0.6, side: THREE.DoubleSide, clearcoat: 0.3});
  const speakers = [[0, -5, 1.05, 0.2, 0.0], [-10, -13, 1.6, 0.35, 0.2], [11, -16, 2.0, 0.3, -0.25], [-20, -34, 3.2, 0.45, 0.2], [19, -38, 2.6, 0.5, -0.3], [3, -52, 4.6, 0.6, 0], [7.5, -1.5, 0.85, 0.15, -0.3], [-4.8, 1.2, 0.8, 0.2, 0.3], [-2.2, 8, 0.6, -0.1, 0.2], [1.7, -1.4, 0.62, 0.45, 0.15]].map(([x, z, size, tilt, roll]) => {
    const speaker = buildSpeaker(materials, paper);
    speaker.position.set(x, ridge(x, z) * 0.7 + size * (0.82 + tilt), z);
    speaker.rotation.set(tilt, 0, roll);
    speaker.scale.setScalar(size);
    scene.add(speaker);
    return speaker;
  });
  // posts of brass with a glass bead on each, in a long row: the equalizer
  const count = 56;
  const posts = new THREE.InstancedMesh(lathe([[0, 0], [0.09, 0], [0.045, 0.1], [0.035, 0.9], [0.07, 0.96], [0, 1]], 12), materials.brass, count);
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 18, 12), new THREE.MeshBasicMaterial(), count);
  posts.frustumCulled = beads.frustumCulled = false;
  posts.castShadow = true;
  const glints = buildPoints(count);
  scene.add(posts, beads, glints);
  const rings = Array.from({length: 4}, () => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x50ffe0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    scene.add(ring);
    return ring;
  });
  // the echo of each ring: where it was a moment ago, thrice, each in another colour
  const ringEchoes = rings.map(() => [0xff4090, 0x3060ff, 0xb0ff30].map((color) => {
    const ghost = new THREE.Mesh(new THREE.TorusGeometry(1, 0.008, 6, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    scene.add(ghost);
    return ghost;
  }));
  const sand = buildPoints(500);
  const grainList = Array.from({length: 500}, () => [(random() - 0.5) * 50, random() ** 2 * 3, -30 + random() * 40, random() * 10]);
  scene.add(sand);
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  let lastBreath = null;

  return {world, scene, ridge,
    draw(ctx) {
      const {t, age, now, beat, camera, travel, view, song, isTall} = ctx;
      const bands = song.bandsAt(t);
      // the dunes breathe: each long strip with its own band, and a ripple from the middle on every beat
      const breath = `${t}`;
      if (breath !== lastBreath) {
        for (let k = 0; k < spot.count; k += 1) {
          const x = spot.getX(k), z = spot.getZ(k), far = Math.hypot(x, z + 5);
          if (far > 55) continue;
          const band = bands[Math.min(63, Math.floor(Math.abs(x) * 1.5))];
          const ripple = Math.exp(-((far - 4 - beat.age * 26) ** 2) * 0.12) * beat.hit * 1.1;
          spot.setY(k, rest[k] * (0.82 + 0.5 * band) + ripple + Math.sin(far * 0.8 - t * 3) * 0.05 * (1 + now.loud * 2) * smooth(3, 9, far));
        }
        spot.needsUpdate = true;
        ground.geometry.computeVertexNormals();
        lastBreath = breath;
      }
      speakers.forEach((speaker, k) => { speaker.cone.position.y = beat.hit * 0.42 + bands[k * 5] * 0.16; });
      for (let k = 0; k < count; k += 1) {
        const x = (k - (count - 1) / 2) * 0.36, z = -11 + Math.sin(k * 0.13) * 2.6, band = bands[k + Math.floor(k / 7)];
        const base = ridge(x, z) * (0.82 + 0.5 * bands[Math.min(63, Math.floor(Math.abs(x) * 1.5))]) - 0.1;
        const tall = 0.4 + Math.pow(band, 1.4) * 4;
        dummy.position.set(x, base, z);
        dummy.scale.set(1, tall, 1);
        dummy.updateMatrix();
        posts.setMatrixAt(k, dummy.matrix);
        dummy.position.y += tall;
        dummy.scale.setScalar(0.8 + band * 0.6);
        dummy.updateMatrix();
        beads.setMatrixAt(k, dummy.matrix);
        colour.setRGB(0.1, 0.75, 0.7).lerp(new THREE.Color(1, 0.9, 0.55), smooth(0.35, 0.85, band)).multiplyScalar(0.4 + band * 1.2);
        beads.setColorAt(k, colour);
        glints.set(k, x, base + tall, z, 0.8, colour.r * band * 0.35, colour.g * band * 0.35, colour.b * band * 0.35);
      }
      posts.instanceMatrix.needsUpdate = beads.instanceMatrix.needsUpdate = beads.instanceColor.needsUpdate = true;
      glints.finish();
      rings.forEach((ring, k) => {
        const life = ((beat.number - k + 400) % 4 + beat.share) / 4;
        const from = speakers[0];
        ring.position.set(from.position.x, from.position.y + life * 4, from.position.z + life * 1.3);
        ring.rotation.x = from.rotation.x;
        ring.scale.setScalar(2.2 + life * 3);
        ring.material.opacity = (1 - life) * 0.9 * beat.power;
        ringEchoes[k].forEach((ghost, n) => {
          const before = life - (n + 1) * 0.055;
          ghost.visible = before > 0;
          ghost.position.set(from.position.x, from.position.y + before * 4, from.position.z + before * 1.3);
          ghost.rotation.x = from.rotation.x;
          ghost.scale.setScalar(2.2 + before * 3);
          ghost.material.opacity = ring.material.opacity * (0.85 - n * 0.2);
        });
      });
      grainList.forEach(([x, y, z, phase], k) => sand.set(k, ((x + t * (1.5 + now.loud * 3) + phase * 5 + 25) % 50) - 25, ridge(x, z) + y + Math.sin(t * 2 + phase) * 0.2, z, 0.035, 0.5, 0.28, 0.1));
      sand.finish();
      let fov = 54;
      if (view % 3 === 0) {
        camera.position.set(-7 + age * 0.55, 4.6 - age * 0.1, 8.5 - age * 0.45);
        camera.lookAt(0.5, 1.4, -8);
      } else if (view % 3 === 1) {                                 // low over the cloth
        // a tall picture goes lower and looks higher, the near speakers large in front and the far ones up in the sky
        camera.position.set(5.5 - age * 0.2, (isTall ? 2.2 : 2.6) + age * 0.04, 4.8 - age * 0.45);
        camera.lookAt(-0.8, isTall ? 3.3 : 1.7, -7);
        fov = 58;
      } else {                                                     // high over the sunken speaker
        const round = 0.3 + age * 0.09 + (isTall ? 0 : 0.1);
        camera.position.set(Math.sin(round) * 11, 7.4 - age * 0.15, -5 + Math.cos(round) * 11);
        camera.lookAt(0, 0.8, -6);
        fov = 50;
      }
      world.follow(new THREE.Vector3(0, 0, -8));
      return fov;
    }};
}

// ---- the wood of aerials ----

// A bird that is a note: its head the note's head, its wing the flag, its tail the stem. It flies towards +x
export function buildNoteMaker() {
  const inks = [0x1a0a3a, 0x3a0a2a, 0x062a34].map((color) => physical({color, roughness: 0.2, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, metalness: 0.4}));
  const wings = [0xff60b0, 0xffd040, 0x40f0d0].map((color) => physical({color, roughness: 0.35, emissive: color, emissiveIntensity: 0.45, side: THREE.DoubleSide, transparent: true, opacity: 0.92}));
  const head = new THREE.SphereGeometry(0.34, 32, 22);
  head.scale(1.3, 0.92, 0.82);
  head.rotateZ(0.35);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.02, 0.5, -0.45, 0.6, -0.55, 1.15);
  shape.bezierCurveTo(-0.62, 0.8, -0.5, 0.65, -0.42, 0.55);
  shape.bezierCurveTo(-0.62, 0.62, -0.78, 0.82, -0.82, 0.95);
  shape.bezierCurveTo(-0.85, 0.5, -0.45, 0.2, -0.32, 0);
  const wing = new THREE.ShapeGeometry(shape, 16).rotateX(Math.PI / 2);

  return (number) => {
    const bird = new THREE.Group();
    const ink = inks[number % 3];
    bird.add(mesh(head, ink));
    bird.add(buildPipe([[0.26, 0.08, 0], [0.0, 0.0, 0], [-0.6, 0.02, 0], [-1.05, 0.18, 0]], 0.035, ink, {segments: 16, sides: 8}));
    bird.add(mesh(new THREE.ConeGeometry(0.08, 0.26, 12).rotateZ(-Math.PI / 2), wings[1], 0.54, 0.14, 0));
    for (const side of [-1, 1]) {
      bird.add(mesh(new THREE.SphereGeometry(0.075, 14, 10), wings[1], 0.24, 0.17, side * 0.23));
      bird.add(mesh(new THREE.SphereGeometry(0.043, 12, 8), ink, 0.28, 0.18, side * 0.29));
    }
    const wingList = [-1, 1].map((side) => {
      const one = mesh(wing, wings[number % 3], 0.05, 0.08, side * 0.1);
      one.scale.z = side * 1.15;
      bird.add(one);
      return one;
    });
    bird.flap = (t) => wingList.forEach((one, k) => { one.rotation.x = (k ? -1 : 1) * (0.35 + Math.sin(t) * 0.75); });
    bird.flap(number);
    return bird;
  };
}

export function buildAerials(renderer, materials) {
  const random = buildRandom(61);
  const world = buildWorld(renderer, {top: 0x040c2e, mid: 0x1a7a78, low: 0x16082a, cloud: 0xd050c0, cover: 0.55, stars: 1.2, sun: 0x70ffc0, sunDir: [0.3, 0.18, -0.9],
    key: 0xff90d0, keyPower: 2.8, keyDir: [0.65, 0.5, 0.5], second: 0x30ffc0, secondPower: 2.6, hemi: 0.6, fog: 0x135058, fogNear: 22, fogFar: 100, env: 1}, {reach: 20});
  const {scene} = world;
  const high = (x, z) => lumps(x * 0.6 + 7, z * 0.6) * 1.2 * smooth(3, 12, Math.hypot(x, z)) + lumps(x * 2.4, z * 2.4) * 0.08;
  scene.add(buildGround(200, 200, high, (x, z, y, colour) => colour.setHSL(0.72 - lumps(x * 0.5, z * 0.5) * 0.1, 0.4, 0.13 + 0.05 * lumps(x, z * 1.3)), standard({vertexColors: true, roughness: 0.75, metalness: 0.2})));

  const tips = [];
  // a mast of one of four kinds, none of them a crosswise bar: a wheel of loops, a coil, a fan of bent whips, a dish
  const buildMast = (kind, tall) => {
    const mast = new THREE.Group();
    const metal = kind % 2 ? materials.copper : materials.steel;
    mast.add(mesh(lathe([[0, 0], [0.3, 0], [0.13, 0.25], [0.05, tall], [0, tall]], 10), metal));
    for (let k = 1; k < 4; k += 1) mast.add(mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20).rotateX(Math.PI / 2), materials.brass, 0, tall * k / 4, 0));
    for (let k = 0; k < 3; k += 1) mast.add(buildPipe([[0, tall * 0.62, 0], [Math.cos(k * 2.09) * tall * 0.2, 0, Math.sin(k * 2.09) * tall * 0.2]], 0.012, materials.darkSteel, {segments: 2, sides: 4}));
    const crown = new THREE.Group();
    crown.position.y = tall;
    if (kind === 0) {
      for (let k = 0; k < 4; k += 1) {
        const loop = mesh(new THREE.TorusGeometry(1.1 - k * 0.22, 0.038, 10, 64), materials.brass, 0, 0.4 + k * 0.5, 0);
        loop.rotation.set(1.15, 0, k * 0.5);
        crown.add(loop);
      }
    } else if (kind === 1) {
      const points = [];
      for (let k = 0; k <= 130; k += 1) points.push([Math.cos(k * 0.42) * (0.7 - k * 0.004), k * 0.02, Math.sin(k * 0.42) * (0.7 - k * 0.004)]);
      crown.add(buildPipe(points, 0.04, materials.copper, {segments: 360, sides: 8}));
    } else if (kind === 2) {
      for (let k = 0; k < 9; k += 1) {
        const a = (k - 4) * 0.36;
        crown.add(buildPipe([[0, -0.2, 0], [Math.sin(a) * 0.7, 0.9, Math.cos(k * 2.3) * 0.2], [Math.sin(a) * 1.7, 1.5 - a * a * 0.5, Math.cos(k * 2.3) * 0.4], [Math.sin(a) * 2.15, 1.5 - a * a * 0.9, Math.cos(k * 2.3) * 0.5]], 0.026, materials.brass, {segments: 24, sides: 6}));
      }
    } else {
      const dish = mesh(lathe([[0, 0], [0.5, 0.07], [0.95, 0.28], [1.3, 0.62], [1.33, 0.64], [0.95, 0.35], [0, 0.08]], 48), materials.steel, 0, 0.2, 0);
      dish.material = materials.chassis.clone();
      dish.material.side = THREE.DoubleSide;
      const tilt = new THREE.Group();
      tilt.add(dish, buildPipe([[0, 0.25, 0], [0, 1.4, 0]], 0.03, materials.brass, {segments: 2}));
      tilt.rotation.set(0.7, random() * 6, 0, "YXZ");
      crown.add(tilt);
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshBasicMaterial({color: 0xff50a0}));
    lamp.position.y = kind === 3 ? 0 : 2.5;
    crown.add(lamp);
    mast.add(crown);
    mast.crown = crown;
    mast.lamp = lamp;
    return mast;
  };
  const places = [[-6.5, -3, 3.6, 0], [6, -5, 4.4, 1], [-3, -9, 6, 2], [9.5, 1, 3, 3], [-10, -10, 7, 1], [3, -13, 8, 0], [13, -12, 6.5, 2], [-15, -3, 5, 3],
    [-7, -20, 10, 0], [8, -23, 9, 3], [-18, -19, 8, 2], [19, -22, 11, 1], [0, -32, 13, 2], [-27, -34, 12, 1], [26, -36, 14, 0], [15, 5, 4, 0], [-13, 7, 4.4, 2]];
  places.forEach(([x, z, tall, kind]) => {
    const mast = buildMast(kind, tall);
    mast.position.set(x, high(x, z) - 0.1, z);
    scene.add(mast);
    tips.push(mast);
  });
  // wires from mast to mast, sagging, with beads of light that run along them
  const wireList = [[0, 2], [2, 1], [1, 6], [0, 4], [4, 8], [5, 9], [3, 6], [2, 5]].map(([a, b]) => {
    const from = new THREE.Vector3(places[a][0], places[a][2], places[a][1]), to = new THREE.Vector3(places[b][0], places[b][2], places[b][1]);
    const middle = from.clone().lerp(to, 0.5);
    middle.y -= 1.6;
    const curve = new THREE.QuadraticBezierCurve3(from, middle, to);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.014, 5), materials.darkSteel));
    return curve;
  });
  const beads = buildPoints(200);
  scene.add(beads);
  // the equalizer: a ring of glass pods in the ground that send up columns of light
  const pods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.16, 1, 14, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending}), 48);
  const collars = new THREE.InstancedMesh(new THREE.TorusGeometry(0.2, 0.06, 10, 28).rotateX(Math.PI / 2), materials.brass, 48);
  pods.frustumCulled = collars.frustumCulled = false;
  scene.add(pods, collars);

  const makeNote = buildNoteMaker();
  // nests of copper wire before the wood, note eggs in them and a young note on the rim
  const eggs = physical({color: 0xf8e8ff, roughness: 0.15, clearcoat: 1, iridescence: 1, emissive: 0x302040});
  const nestList = [[0.8, 1.4, 1], [3.1, 3.4, 0.8], [-0.9, -0.6, 0.7]].map(([x, z, size], number) => {
    const nest = new THREE.Group();
    for (let k = 0; k < 9; k += 1) {
      const loop = mesh(new THREE.TorusGeometry(0.75 + Math.sin(k * 2.3) * 0.12, 0.045, 8, 48), k % 3 ? materials.copper : materials.brass, 0, 0.14 + k * 0.045, 0);
      loop.rotation.set(Math.PI / 2 + Math.sin(k * 1.7) * 0.16, Math.cos(k * 2.9) * 0.16, 0);
      nest.add(loop);
    }
    for (let k = 0; k < 3; k += 1) {
      const egg = mesh(new THREE.SphereGeometry(0.25, 24, 18).scale(1, 1.3, 1), eggs, Math.cos(k * 2.1) * 0.3, 0.45, Math.sin(k * 2.1) * 0.3);
      egg.rotation.set(Math.sin(k * 3) * 0.5, 0, Math.cos(k * 2) * 0.5);
      nest.add(egg);
    }
    const chick = makeNote(number);
    chick.scale.setScalar(0.62);
    chick.position.set(-0.75, 0.75, 0.15);
    chick.rotation.y = -0.4 - number;
    nest.add(chick);
    nest.chick = chick;
    nest.position.set(x, high(x, z) - 0.05, z);
    nest.scale.setScalar(size);
    scene.add(nest);
    return nest;
  });
  let gone = (t) => t;
  const flock = Array.from({length: 22}, (_, k) => {
    const bird = makeNote(k);
    bird.scale.setScalar(k < 3 ? 1.15 : 0.6 + random() * 0.3);
    const radius = k === 0 ? 4.6 : 3 + random() * 11, height = k === 0 ? 3.6 : 2.5 + random() * 6, speed = k === 0 ? 0.42 : 0.2 + random() * 0.25, phase = k * 1.7;
    const pose = (object, t) => {
      const angle = phase + gone(t) * speed;
      const x = Math.cos(angle) * radius, z = -5 + Math.sin(angle) * radius * 0.7;
      let y = height + Math.sin(angle * 2.3 + k) * 0.8;
      // near a mast it climbs over the crown, so none flies through one
      for (const [mx, mz, tall] of places) y += Math.max(0, tall + 3.3 - y) * smooth(3.6, 1.8, Math.hypot(x - mx, z - mz));
      object.position.set(x, y, z);
      // the head leads
      object.rotation.set(0, Math.atan2(-Math.cos(angle) * 0.7, -Math.sin(angle)), Math.cos(angle * 2.3 + k) * 0.25);
      object.flap?.(t * 11 + k);
    };
    if (k < 3) {
      const echo = buildEcho(bird, pose, {gap: 0.26, strength: 0.75});
      scene.add(echo);
      return echo;
    }
    scene.add(bird);
    return {pose: (t) => pose(bird, t)};
  });
  const dummy = new THREE.Object3D(), colour = new THREE.Color();

  return {world, scene,
    draw(ctx) {
      const {t, age, beat, camera, view, song, isTall} = ctx;
      gone = ctx.travelAt;
      const bands = song.bandsAt(t);
      for (const one of flock) one.pose(t);
      nestList.forEach(({chick}, k) => {
        chick.flap(beat.number % 2 ? beat.share * 6 + k : k);
        chick.position.y = 0.75 + beat.hit * 0.3 * ((beat.number + k) % 2);
      });
      tips.forEach((mast, k) => {
        const band = bands[(k * 7) % 56];
        mast.crown.rotation.y = gone(t) * (k % 2 ? 0.25 : -0.18) + k;
        mast.crown.scale.setScalar(1 + beat.hit * 0.12 * ((beat.number + k) % 2));
        mast.lamp.material.color.setHSL(k % 2 ? 0.9 : 0.45, 1, 0.55).multiplyScalar(0.3 + band * 2.2);
      });
      let spare = 0;
      wireList.forEach((curve, w) => {
        for (let k = 0; k < 25; k += 1) {
          const place = curve.getPoint((k / 25 + t * 0.08 + w * 0.13) % 1);
          const level = bands[(k * 2 + w * 5) % 64];
          beads.set(spare++, place.x, place.y, place.z, 0.06 + level * 0.14, 0.4 + level * 0.8, 0.7, 0.9 - level * 0.5);
        }
      });
      beads.finish(spare);
      for (let k = 0; k < 48; k += 1) {
        const angle = k / 48 * TAU, x = Math.cos(angle) * 5.2, z = -5 + Math.sin(angle) * 4;
        const band = bands[Math.floor((k < 24 ? k : 47 - k) * 2.6)];
        dummy.position.set(x, high(x, z) - 0.05, z);
        dummy.scale.set(1, 0.15 + Math.pow(band, 1.6) * 3.2, 1);
        dummy.updateMatrix();
        pods.setMatrixAt(k, dummy.matrix);
        pods.setColorAt(k, colour.setHSL(0.45 + Math.abs(k - 24) / 24 * 0.45, 0.95, 0.55).multiplyScalar(0.25 + band * 0.9));
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        collars.setMatrixAt(k, dummy.matrix);
      }
      pods.instanceMatrix.needsUpdate = collars.instanceMatrix.needsUpdate = pods.instanceColor.needsUpdate = true;
      const lead = flock[0].children[0].position;
      let fov = 56;
      if (view % 3 === 0) {
        const far = isTall ? 15 : 12;
        const round = -0.45 + age * 0.07;
        camera.position.set(Math.sin(round) * (isTall ? 10.5 : far), (isTall ? 2.2 : 2.6) + age * 0.12, -4 + Math.cos(round) * (isTall ? 10.5 : far));
        camera.lookAt(0, isTall ? 4.0 : 3.7, -7);
      } else if (view % 3 === 1) {                                 // beside the leading note
        camera.position.set(lead.x * 1.5 + 1, lead.y + 0.6, lead.z + 1.5 + (lead.z < -5 ? 8 : 4.5));
        camera.lookAt(lead.x, lead.y, lead.z);
        fov = 50;
      } else {                                                     // from the ground up into the crowns
        camera.position.set((isTall ? -0.6 : -4.5) + age * 0.35, isTall ? 2.0 : 1.3, (isTall ? 7 : 4) - age * 0.3);
        camera.lookAt(0.5, isTall ? 4.4 : 4.8, -9);
        fov = 62;
      }
      world.follow(new THREE.Vector3(0, 0, -6));
      return fov;
    }};
}

// ---- the town of tiles that melts at noon ----

// Tiles of many colours laid crooked: rows that wave, each tile its own glaze, size and wear
const paintTiles = (toneList, across, down) => (pen, width, height, random) => {
  pen.fillStyle = "#d8cbb0";
  pen.fillRect(0, 0, width, height);
  const corner = [];
  for (let row = 0; row <= down; row += 1) {
    corner.push(Array.from({length: across + 1}, (_, column) => [
      column * width / across + Math.sin(row * 1.7 + column * 0.6) * width / across * 0.16 * (column % across ? 1 : 0),
      row * height / down + Math.sin(column * 1.3 + row * 0.4) * height / down * 0.2 * (row % down ? 1 : 0)]));
  }
  for (let row = 0; row < down; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const list = [corner[row][column], corner[row][column + 1], corner[row + 1][column + 1], corner[row + 1][column]];
      const middle = [list.reduce((sum, p) => sum + p[0], 0) / 4, list.reduce((sum, p) => sum + p[1], 0) / 4];
      pen.fillStyle = toneList[((row + column) % 2 ? 0 : 1) + (random() < 0.2 ? 2 : 0)];
      pen.beginPath();
      list.forEach(([x, y], k) => pen[k ? "lineTo" : "moveTo"](x + (middle[0] - x) * 0.06, y + (middle[1] - y) * 0.06));
      pen.fill();
      pen.fillStyle = `rgba(${random() < 0.5 ? "255,255,255" : "40,20,10"},${random() * 0.2})`;
      pen.fill();
      if (random() < 0.09) {                                   // a painted flower on some
        pen.fillStyle = "#2a3a90";
        for (let n = 0; n < 4; n += 1) {
          pen.beginPath();
          pen.ellipse(middle[0] + Math.cos(n * 1.57) * width / across * 0.14, middle[1] + Math.sin(n * 1.57) * height / down * 0.14, width / across * 0.12, height / down * 0.06, n * 1.57, 0, TAU);
          pen.fill();
        }
      }
    }
  }
};

// A material that sags: what is high comes down and what is low spreads, unevenly
function buildMelting(settings, melt) {
  const material = physical(settings);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMelt = melt;
    shader.vertexShader = "uniform float uMelt;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec4 root = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float soft = clamp(uMelt * (1.0 + 0.5 * sin(root.x * 1.7 + root.z)), 0.0, 1.0);
      float up = max(position.y, 0.0);
      float spread = 1.0 + soft * 1.7 * exp(-up * 1.3) + soft * 0.14 * sin(up * 4.0 + root.x * 3.0);
      transformed.xz *= spread;
      transformed.y *= 1.0 - soft * (0.45 + 0.2 * sin(position.x * 5.0 + root.z) * sin(position.z * 6.0));
      transformed.x += soft * sin(up * 1.3 + root.z) * up * up * 0.07;`);
  };
  return material;
}

export function buildTown(renderer, materials) {
  const random = buildRandom(71);
  const world = buildWorld(renderer, {top: 0x0a58b8, mid: 0xffd070, low: 0x7a3018, cloud: 0xfff4d8, cover: 0.36, sun: 0xfff0b0, sunDir: [0.08, 0.5, -0.86],
    key: 0xfff0c0, keyPower: 3, keyDir: [0.45, 0.75, 0.45], second: 0x30d0c0, secondPower: 1.8, hemi: 0.5, fog: 0xe8a860, fogNear: 36, fogFar: 150, env: 0.45}, {reach: 20});
  const {scene} = world;
  const melt = {value: 0};
  const floor = buildCanvasTexture(2048, 2048, paintTiles(["#b8402c", "#e8d8a8", "#1f7a74", "#e0a020"], 56, 56));
  scene.add(buildGround(120, 160, (x, z) => lumps(x * 0.8, z * 0.8) * 0.3 * smooth(3, 10, Math.hypot(x, z + 5)) - 0.05,
    (x, z, y, colour) => colour.setScalar(0.92 + 0.16 * lumps(x * 0.5, z * 0.6)), physical({map: floor, vertexColors: true, roughness: 0.2, clearcoat: 0.6})));
  scene.add(buildGround(600, 40, () => -0.4, (x, z, y, colour) => colour.setHex(0xc87838), standard({vertexColors: true, roughness: 0.9})));

  const glazes = [["#1f8a84", "#f0e4c0", "#14605c", "#e8d8a0"], ["#c83c28", "#f4e0b8", "#8a2418", "#f0c060"], ["#2a48a8", "#f0ead8", "#182a6a", "#d8b040"], ["#e8a018", "#5a2a68", "#f0c040", "#3a1848"]]
    .map((tones) => buildMelting({map: buildCanvasTexture(1024, 1024, paintTiles(tones, 24, 14)), roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06}, melt));
  const gold = buildMelting({color: 0xe0b050, metalness: 0.9, roughness: 0.22}, melt);
  // chessmen as towers: a pawn, a rook with its battlements, a bishop, a queen with a ring of beads; no crosses
  const profiles = [
    [[0, 0], [1, 0], [1.02, 0.25], [0.8, 0.45], [0.82, 0.6], [0.5, 0.9], [0.34, 1.9], [0.6, 2.05], [0.3, 2.15], [0.56, 2.4], [0.66, 2.75], [0.52, 3.12], [0.25, 3.32], [0, 3.36]],
    [[0, 0], [1.1, 0], [1.12, 0.3], [0.86, 0.55], [0.66, 1.0], [0.62, 2.9], [0.9, 3.15], [0.92, 3.75], [0.7, 3.76], [0.66, 3.4], [0, 3.4]],
    [[0, 0], [0.95, 0], [0.96, 0.25], [0.72, 0.5], [0.42, 1.2], [0.34, 2.7], [0.66, 2.9], [0.34, 3.05], [0.6, 3.6], [0.55, 4.1], [0.28, 4.55], [0.12, 4.7], [0.2, 4.86], [0.14, 5.0], [0, 5.02]],
    [[0, 0], [1.1, 0], [1.12, 0.3], [0.8, 0.6], [0.5, 1.6], [0.36, 3.7], [0.72, 3.9], [0.4, 4.05], [0.5, 4.4], [0.86, 5.1], [0.6, 5.1], [0.3, 5.3], [0.26, 5.55], [0, 5.62]],
  ].map((profile) => lathe(profile, 64));
  const pieceList = [];
  const window_ = standard({color: 0x1a0c08, roughness: 0.2, emissive: 0xffb040, emissiveIntensity: 0.7});
  const places = [[-5.4, -6, 1.3, 1], [4.6, -7.5, 1.35, 2], [-1.2, -12, 1.8, 3], [8.8, -3.4, 1.0, 0], [-9.4, -2.6, 0.9, 2], [-10, -13, 1.7, 1], [9.6, -14, 1.6, 3], [2.4, -3.4, 0.6, 0], [-2.9, -2.6, 0.55, 0],
    [-16, -22, 2.4, 2], [15, -24, 2.3, 1], [3, -26, 2.7, 0], [-6, -30, 2.6, 3], [22, -36, 3.2, 2], [-25, -34, 3, 1], [10, -42, 3.4, 3], [-13, -46, 3.3, 0], [13.6, 1, 1.1, 2], [-14, 3, 1.2, 1]];
  places.forEach(([x, z, size, kind], number) => {
    const piece = new THREE.Group();
    piece.add(mesh(profiles[kind], glazes[number % 4]));
    for (const y of [0.45, [0.9, 3.15, 2.9, 3.9][kind]]) piece.add(mesh(new THREE.TorusGeometry(kind === 1 && y > 1 ? 0.92 : y < 1 ? 0.84 : 0.66, 0.05, 10, 64).rotateX(Math.PI / 2), gold, 0, 0, 0)).children.at(-1).geometry.translate(0, y, 0);
    if (kind === 1) for (let k = 0; k < 7; k += 1) {
      const angle = k / 7 * TAU;
      const tooth = new THREE.BoxGeometry(0.42, 0.34, 0.24).rotateY(-angle + Math.PI / 2).translate(Math.cos(angle) * 0.8, 3.9, Math.sin(angle) * 0.8);
      piece.add(mesh(tooth, glazes[number % 4]));
    }
    if (kind === 3) for (let k = 0; k < 9; k += 1) piece.add(mesh(new THREE.SphereGeometry(0.13, 16, 10).translate(Math.cos(k / 9 * TAU) * 0.8, 5.2, Math.sin(k / 9 * TAU) * 0.8), gold));
    for (let k = 0; k < 4; k += 1) {                          // lit windows up the waist
      const angle = k * 1.9 + number;
      const y = 1.3 + (k % 3) * 0.45, r = kind === 1 ? 0.63 : 0.45 - k * 0.012;
      const pane = new THREE.SphereGeometry(0.13, 14, 10).scale(1, 1.5, 0.45).rotateY(Math.PI / 2 - angle).translate(Math.cos(angle) * r, y, Math.sin(angle) * r);
      piece.add(mesh(pane, window_));
    }
    piece.position.set(x, -0.05, z);
    piece.scale.setScalar(size);
    scene.add(piece);
    pieceList.push({piece, size});
  });
  // a great bishop that topples, strikes the floor on a bar's beat and gets up again, leaving itself behind as it falls
  const faller = new THREE.Group(), leaning = new THREE.Group();
  const bishop = mesh(profiles[2], glazes[3]);
  leaning.add(bishop, mesh(new THREE.TorusGeometry(0.66, 0.06, 10, 64).rotateX(Math.PI / 2).translate(0, 2.9, 0), gold));
  faller.add(leaning);
  faller.scale.setScalar(0.95);
  let fallAt = () => 0;
  const falling = buildEcho(faller, (object, t) => {
    object.position.set(4.2, -0.02, -1.0);
    object.children[0].rotation.z = fallAt(t) * 1.45;
  }, {count: 4, gap: 0.11, strength: 0.8});
  scene.add(falling);
  // the clock-face sun of noon and, on a low wall, the row of little towers that are the equalizer
  const bars = new THREE.InstancedMesh(lathe([[0, 0], [0.2, 0], [0.13, 0.08], [0.1, 0.7], [0.17, 0.78], [0.14, 0.92], [0, 1]], 24), buildMelting({color: 0xffffff, roughness: 0.15, clearcoat: 1}, {value: 0}), 40);
  bars.frustumCulled = false;
  bars.castShadow = true;
  scene.add(bars);
  const drips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 14, 10), physical({color: 0xf0b040, roughness: 0.08, clearcoat: 1}), 60);
  drips.frustumCulled = false;
  scene.add(drips);
  const dripList = Array.from({length: 60}, () => [Math.floor(random() * 9), random() * TAU, random()]);
  const dummy = new THREE.Object3D(), colour = new THREE.Color();

  return {world, scene,
    // `softness`: how far the town has melted
    draw(ctx) {
      const {t, age, beat, camera, view, song, isTall, softness = 0.15} = ctx;
      const bands = song.bandsAt(t);
      melt.value = softness + beat.hit * 0.04;
      // eight beats a round: it stands, tips faster and faster, strikes, bounces, and rises slowly
      fallAt = (time) => {
        const round = (((beat.number + beat.share - (t - time) / 0.453) % 8) + 8) % 8;
        if (round < 2) return 0;
        if (round < 4) return Math.pow((round - 2) / 2, 2.6);
        if (round < 4.6) return 1 - Math.sin((round - 4) / 0.6 * Math.PI) * 0.1;
        return 1 - smooth(4.8, 7.8, round);
      };
      falling.pose(t);
      pieceList.forEach(({piece, size}, k) => {
        const hop = (beat.number + k) % 3 === 0 ? Math.sin(Math.min(1, beat.share * 2.2) * Math.PI) * beat.power * 0.35 * (1 - melt.value) : 0;
        piece.position.y = -0.05 + hop;
        piece.rotation.y = k + Math.sin(t * 0.7 + k) * 0.2;
        piece.scale.set(size * (1 + beat.hit * 0.04), size, size * (1 + beat.hit * 0.04));
      });
      for (let k = 0; k < 40; k += 1) {
        const x = (k - 19.5) * 0.42, z = -5.6 + Math.cos(k * 0.16) * 0.8, band = bands[k + Math.floor(k * 0.6)];
        dummy.position.set(x, 0, z);
        dummy.scale.set(0.8, 0.3 + Math.pow(band, 1.4) * 3.2, 0.8);
        dummy.updateMatrix();
        bars.setMatrixAt(k, dummy.matrix);
        bars.setColorAt(k, colour.setHSL((0.47 + k * 0.014) % 1, 0.7, 0.25 + band * 0.4));
      }
      bars.instanceMatrix.needsUpdate = bars.instanceColor.needsUpdate = true;
      dripList.forEach(([number, angle, phase], k) => {
        const {piece, size} = pieceList[number];
        const life = (t * 0.5 + phase) % 1;
        dummy.position.set(piece.position.x + Math.cos(angle) * 0.75 * size, size * 3 * (1 - life * life) * (1 - melt.value * 0.4), piece.position.z + Math.sin(angle) * 0.75 * size);
        dummy.scale.set(0.8, 1 + life * 1.8, 0.8).multiplyScalar(Math.min(1, melt.value * 2.2) * Math.sin(life * Math.PI));
        dummy.updateMatrix();
        drips.setMatrixAt(k, dummy.matrix);
      });
      drips.instanceMatrix.needsUpdate = true;
      let fov = 54;
      if (view % 3 === 0) {
        const far = isTall ? 16 : 12.5;
        const round = 0.4 - age * 0.08;
        camera.position.set(Math.sin(round) * far, 5.6 - age * 0.1, -5 + Math.cos(round) * far);
        camera.lookAt(0, 2.3, -7);
      } else if (view % 3 === 1) {
        camera.position.set(-6.5 + age * 0.6, 1.9 + age * 0.08, 2.6 - age * 0.2);
        camera.lookAt(-0.5, 2.6, -9);
        fov = 60;
      } else {
        camera.position.set(4 - age * 0.3, 10 - age * 0.2, 5 - age * 0.4);
        camera.lookAt(0, 0.5, -8);
        fov = 50;
      }
      world.follow(new THREE.Vector3(0, 0, -8));
      return fov;
    }};
}
