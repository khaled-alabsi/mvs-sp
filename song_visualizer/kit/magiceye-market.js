// Two stations. A fish market on rafts in the evening clouds, its wares swimming in the air. And a brass band of snails in a garden of
// giant leaves and toadstools.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {buildCanvasTexture, buildEcho, buildGhost, buildGlow,buildPipe, buildPoints, lathe, mesh, TAU} from "./magiceye-common.js";
import {buildGround, buildWorld, lumps} from "./magiceye-world.js";
import {buildRandom, smooth} from "./song.js";

const physical = (settings) => new THREE.MeshPhysicalMaterial(settings);
const standard = (settings) => new THREE.MeshStandardMaterial(settings);

const paintScales = (pen, width, height, random) => {
  const tone = pen.createLinearGradient(0, 0, 0, height);
  tone.addColorStop(0, "#ffffff");
  tone.addColorStop(1, "#c8c8c8");
  pen.fillStyle = tone;
  pen.fillRect(0, 0, width, height);
  for (let row = 0; row < 24; row += 1) {
    for (let column = 0; column <= 34; column += 1) {
      const x = (column + (row % 2) * 0.5) * width / 34, y = row * height / 24;
      pen.strokeStyle = `rgba(30,30,60,${0.3 + random() * 0.3})`;
      pen.lineWidth = 2.4;
      pen.beginPath();
      pen.arc(x, y, width / 62, -1.35, 1.35);
      pen.stroke();
      pen.fillStyle = `rgba(255,255,255,${random() * 0.5})`;
      pen.fillRect(x, y - 3, 5, 6);
    }
  }
};

// A fish that looks towards +x, of length about 2. `swim(phase)` beats its tail
export function buildFishMaker() {
  const scales = buildCanvasTexture(1024, 512, paintScales);
  const skins = [[0xff7a30, 0xffd090], [0x2aa8c0, 0xd0f0e0], [0xd83a58, 0xffb0a0], [0xe8b020, 0xfff0b0], [0x6a58c8, 0xc0d0ff]].map(([back, belly]) => {
    const profile = [[0, -0.72], [0.09, -0.66], [0.13, -0.5], [0.27, -0.2], [0.39, 0.18], [0.38, 0.5], [0.27, 0.75], [0.12, 0.9], [0, 0.94]];
    const body = lathe(profile, 48).rotateZ(-Math.PI / 2);
    const spot = body.attributes.position;
    const colourList = [];
    const tone = new THREE.Color(), pale = new THREE.Color(belly);
    for (let k = 0; k < spot.count; k += 1) {
      tone.set(back).lerp(pale, smooth(0.12, -0.2, spot.getY(k)));
      if (Math.sin(spot.getX(k) * 13 + spot.getY(k) * 4) > 0.55 && spot.getY(k) > 0.02) tone.multiplyScalar(0.55);
      colourList.push(tone.r, tone.g, tone.b);
      spot.setZ(k, spot.getZ(k) * 0.55);
      spot.setY(k, spot.getY(k) * 1.08);
    }
    body.setAttribute("color", new THREE.Float32BufferAttribute(colourList, 3));
    body.computeVertexNormals();
    return {back, body,
      skin: physical({map: scales, vertexColors: true, roughness: 0.28, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1, iridescence: 0.7}),
      fin: physical({color: back, roughness: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0.88, emissive: back, emissiveIntensity: 0.18})};
  });
  const fin = (pointList, rays) => {
    const shape = new THREE.Shape();
    shape.moveTo(...pointList[0]);
    for (let k = 1; k < pointList.length; k += 2) shape.quadraticCurveTo(...pointList[k], ...pointList[k + 1]);
    const geometry = new THREE.ShapeGeometry(shape, 12);
    const lines = [];
    for (let k = 0; k <= rays; k += 1) {
      const share = k / rays, far = pointList[2], last = pointList[pointList.length - 3];
      lines.push([far[0] + (last[0] - far[0]) * share, far[1] + (last[1] - far[1]) * share]);
    }
    return {geometry, lines};
  };
  const tail = fin([[0, 0.08], [-0.2, 0.34], [-0.58, 0.46], [-0.34, 0.12], [-0.36, 0], [-0.34, -0.12], [-0.58, -0.46], [-0.2, -0.34], [0, -0.08]], 8);
  const top = fin([[0.34, 0], [0.16, 0.34], [-0.3, 0.3], [-0.2, 0.08], [-0.4, -0.04]], 6);
  const side = fin([[0, 0], [-0.08, 0.14], [-0.38, 0.06], [-0.26, -0.08], [0, -0.05]], 4);
  const white = physical({color: 0xfff4d8, roughness: 0.2, clearcoat: 1});
  const black = physical({color: 0x060406, roughness: 0.05, clearcoat: 1});
  const lip = physical({color: 0x9a3a40, roughness: 0.35, clearcoat: 0.6});

  return (number) => {
    const kind = skins[number % skins.length];
    const fish = new THREE.Group();
    fish.add(mesh(kind.body, kind.skin));
    const tailGroup = new THREE.Group();
    tailGroup.add(mesh(tail.geometry, kind.fin, -0.02, 0, 0));
    for (let k = -3; k <= 3; k += 1) tailGroup.add(buildPipe([[0, k * 0.02, 0], [-0.24, k * 0.07, 0], [-0.46 + Math.abs(k) * -0.01, k * 0.135, 0]], 0.007, kind.skin, {segments: 8, sides: 4}));
    tailGroup.position.x = -0.68;
    fish.add(tailGroup);
    fish.add(mesh(top.geometry, kind.fin, 0, 0.38, 0));
    const under = mesh(side.geometry, kind.fin, -0.1, -0.36, 0);
    under.scale.set(1, -1.2, 1);
    fish.add(under);
    for (const way of [-1, 1]) {
      const flank = mesh(side.geometry, kind.fin, 0.26, -0.12, way * 0.21);
      flank.rotation.y = way * 0.55;
      fish.add(flank);
      fish.add(mesh(new THREE.SphereGeometry(0.115, 24, 16), white, 0.6, 0.09, way * 0.12));
      fish.add(mesh(new THREE.SphereGeometry(0.066, 20, 14), black, 0.64, 0.09, way * 0.2));
      fish.add(mesh(new THREE.SphereGeometry(0.02, 8, 6), white, 0.67, 0.13, way * 0.26));
      fish.add(mesh(new THREE.TorusGeometry(0.29, 0.012, 6, 24, 2.2).rotateZ(2.04), kind.skin, 0.52, 0, way * 0.165));
    }
    const mouth = mesh(new THREE.TorusGeometry(0.075, 0.033, 10, 24).rotateY(Math.PI / 2), lip, 0.93, -0.03, 0);
    mouth.scale.z = 0.7;
    fish.add(mouth);
    fish.swim = (phase) => {
      tailGroup.rotation.y = Math.sin(phase) * 0.55;
    };
    return fish;
  };
}

const paintStripes = (one, two) => (pen, width, height, random) => {
  for (let k = 0; k < 8; k += 1) {
    pen.fillStyle = k % 2 ? one : two;
    pen.fillRect(k * width / 8, 0, width / 8 + 1, height);
  }
  for (let k = 0; k < 4000; k += 1) {
    pen.fillStyle = `rgba(60,30,10,${random() * 0.12})`;
    pen.fillRect(random() * width, random() * height, 3, 3);
  }
};

export function buildMarket(renderer, materials) {
  const random = buildRandom(31);
  const world = buildWorld(renderer, {top: 0x1a2870, mid: 0xf08a58, low: 0x4a2860, cloud: 0xffd0a0, cover: 0.55, sun: 0xffa850, sunDir: [0.45, 0.14, -0.9],
    key: 0xffb870, keyPower: 3.4, keyDir: [0.55, 0.55, 0.6], second: 0x5a80ff, secondPower: 1.8, hemi: 0.6, fog: 0xc87880, fogNear: 30, fogFar: 150, env: 0.6}, {reach: 17});
  const {scene} = world;
  const makeFish = buildFishMaker();

  // the clouds: soft torn puffs painted once, hung in banks below and behind
  const puff = buildCanvasTexture(256, 256, (pen, width, height, chance) => {
    pen.clearRect(0, 0, width, height);
    for (let k = 0; k < 110; k += 1) {
      const angle = chance() * TAU, r = Math.pow(chance(), 0.7) * 74;
      const x = 128 + Math.cos(angle) * r * 1.25, y = 138 + Math.sin(angle) * r * 0.62, big = 14 + chance() * 34;
      const soft = pen.createRadialGradient(x, y - big * 0.2, 0, x, y, big);
      const light = 255 - (y - 100) * 0.7;
      soft.addColorStop(0, `rgba(${light},${light},${light},0.34)`);
      soft.addColorStop(1, `rgba(${light},${light},${light},0)`);
      pen.fillStyle = soft;
      pen.fillRect(x - big, y - big, big * 2, big * 2);
    }
  });
  const cloudList = [];
  for (let k = 0; k < 170; k += 1) {
    const near = k < 90;
    const tone = new THREE.Color().setHSL(0.02 + random() * 0.08, 0.7, near ? 0.66 + random() * 0.12 : 0.72);
    if (random() < 0.3) tone.set(0xa888c8);
    const cloud = new THREE.Sprite(new THREE.SpriteMaterial({map: puff, color: tone, transparent: true, depthWrite: false, opacity: near ? 0.92 : 0.8}));
    const x = (random() - 0.5) * (near ? 70 : 220), z = near ? -random() * 44 + 14 : -35 - random() * 90;
    const y = near ? -3.6 - random() * 5 : -6 + random() ** 2 * 18;
    cloud.position.set(x, y, z);
    const wide = near ? 7 + random() * 9 : 20 + random() * 30;
    cloud.scale.set(wide, wide * 0.62, 1);
    cloudList.push({cloud, x, drift: 0.15 + random() * 0.4});
    scene.add(cloud);
  }

  // rafts of planks, held up by the clouds
  const plank = new RoundedBoxGeometry(1, 0.2, 1, 2, 0.05);
  const raft = (x, y, z, wide, deep) => {
    const group = new THREE.Group();
    for (let k = 0; k < Math.round(deep / 0.55); k += 1) {
      const one = mesh(plank, materials.walnut, (random() - 0.5) * 0.3, 0, -deep / 2 + k * 0.55 + 0.27);
      one.scale.set(wide * (0.93 + random() * 0.1), 1, 0.51);
      group.add(one);
    }
    for (const side of [-1, 1]) {
      group.add(mesh(new THREE.BoxGeometry(0.35, 0.3, deep), materials.walnut, side * wide * 0.36, -0.22, 0));
      for (let k = 0; k <= 4; k += 1) group.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.8, 10), materials.walnut, side * wide * 0.48, 0.4, -deep / 2 + k * deep / 4));
      group.add(buildPipe(Array.from({length: 9}, (_, k) => [side * wide * 0.48, 0.74 - (k % 2) * 0.16, -deep / 2 + k * deep / 8]), 0.035, materials.paper, {segments: 40, sides: 6}));
    }
    group.position.set(x, y, z);
    scene.add(group);
    return group;
  };
  const awning = [["#c83048", "#f8e8c8"], ["#2a7a80", "#f8e0b0"], ["#e8a020", "#7a2850"]].map(([one, two]) => standard({map: buildCanvasTexture(512, 256, paintStripes(one, two)), roughness: 0.8, side: THREE.DoubleSide}));
  const ice = physical({color: 0xcfeaf4, roughness: 0.08, transmission: 0, transparent: true, opacity: 0.72, clearcoat: 1});
  const iceShape = new THREE.IcosahedronGeometry(0.17, 0);
  let fishCount = 0;
  const stall = (parent, x, z, turn, kind) => {
    const group = new THREE.Group();
    for (const sx of [-1.7, 1.7]) for (const sz of [-0.8, 0.8]) group.add(mesh(lathe([[0, 0], [0.11, 0], [0.07, 0.2], [0.09, 1.5], [0.06, 2.9], [0.1, 3.0], [0, 3.05]], 14), materials.walnut, sx, 0, sz));
    const cover = new THREE.PlaneGeometry(4, 2.4, 40, 16);
    const spot = cover.attributes.position;
    for (let k = 0; k < spot.count; k += 1) {
      const px = spot.getX(k), py = spot.getY(k), share = 0.5 - py / 2.4;
      spot.setXYZ(k, px, 3.5 - share * 0.8 - Math.sin(share * Math.PI) * -0.12 - Math.abs(Math.sin(px * 7.85)) * 0.06 * share, (share - 0.5) * 2.4);
    }
    cover.computeVertexNormals();
    group.add(mesh(cover, awning[kind]));
    for (let k = 0; k < 16; k += 1) {
      const scallop = mesh(new THREE.CircleGeometry(0.125, 16, Math.PI, Math.PI), awning[kind], -1.875 + k * 0.25, 2.7, 1.2);
      group.add(scallop);
    }
    group.add(mesh(new RoundedBoxGeometry(3.5, 0.16, 1.5, 2, 0.05), materials.walnut, 0, 1.06, 0.15));
    group.add(mesh(new RoundedBoxGeometry(3.3, 0.95, 1.2, 2, 0.08), materials.walnut, 0, 0.5, 0.1));
    for (let k = 0; k < 130; k += 1) {
      const one = mesh(iceShape, ice, (random() - 0.5) * 3.2, 1.2 + random() * 0.1, 0.15 + (random() - 0.5) * 1.2);
      one.rotation.set(random() * 3, random() * 3, 0);
      one.scale.setScalar(0.5 + random() * 0.8);
      group.add(one);
    }
    for (let k = 0; k < 6; k += 1) {
      const fish = makeFish(fishCount++);
      fish.scale.setScalar(0.62);
      fish.position.set(-1.25 + (k % 3) * 1.2 + (k > 2 ? 0.3 : 0), 1.45, k > 2 ? 0.55 : -0.15);
      fish.rotation.set(-1.25, 0.3 * (k % 2 ? 1 : -1), 0, "YXZ");
      group.add(fish);
    }
    group.position.set(x, 0.1, z);
    group.rotation.y = turn;
    parent.add(group);
  };
  const main = raft(0, 0, -5, 13, 9);
  stall(main, -3.9, -1.5, 0.3, 0);
  stall(main, 3.9, -1.5, -0.3, 1);
  stall(main, 0, -3.4, 0, 2);
  const farRafts = [[-15, 2.5, -17, 7, 0.4, 1], [15, -1, -20, 7, -0.5, 2], [-7, -2.5, -30, 6, 0.2, 0], [22, 5, -38, 6, -0.6, 1], [-25, 7, -42, 6, 0.6, 2]].map(([x, y, z, wide, turn, kind]) => {
    const one = raft(x, y, z, wide, 4.4);
    stall(one, 0, -0.6, turn, kind);
    return one;
  });

  // paper lanterns on a line from pole to pole: the equalizer
  const lanternShape = lathe([[0.08, -0.34], [0.2, -0.3], [0.3, -0.13], [0.32, 0.04], [0.27, 0.22], [0.14, 0.32], [0.08, 0.34]], 28);
  const spot = lanternShape.attributes.position;
  for (let k = 0; k < spot.count; k += 1) {
    const rib = 1 + 0.05 * Math.abs(Math.sin(spot.getY(k) * 30));
    spot.setXYZ(k, spot.getX(k) * rib, spot.getY(k), spot.getZ(k) * rib);
  }
  const lanternList = Array.from({length: 24}, (_, k) => {
    const lantern = new THREE.Group();
    const paper = new THREE.Mesh(lanternShape, new THREE.MeshBasicMaterial({color: 0xff8030}));
    lantern.add(paper, mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16), materials.bakelite, 0, 0.36, 0), mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16), materials.bakelite, 0, -0.36, 0));
    const glow = buildGlow(0xff7a30, 1.4, 0.4);
    lantern.add(glow);
    lantern.paper = paper;
    lantern.glow = glow;
    lantern.hue = (0.02 + (k % 4) * 0.035);
    scene.add(lantern);
    return lantern;
  });
  for (const x of [-7.2, 7.2]) scene.add(mesh(lathe([[0, 0], [0.22, 0], [0.11, 0.4], [0.09, 5.6], [0.18, 5.75], [0, 5.9]], 16), materials.walnut, x, 0, -3));

  // the fish that swim in the air
  let gone = (t) => t;
  const swimmers = Array.from({length: 16}, (_, k) => {
    const fish = makeFish(k);
    const size = k === 0 ? 1.5 : 0.55 + random() * 0.55;
    fish.scale.setScalar(size);
    // their rounds pass outside the raft, its stalls, poles and lanterns
    const radius = k === 0 ? 10.5 : 13 + random() * 6, height = k === 0 ? 3.6 : 1.4 + random() * 7, speed = (k % 2 ? 1 : -1) * (0.16 + random() * 0.16), phase = k === 0 ? 1.2 : random() * TAU;
    const pose = (object, t) => {
      const angle = phase + gone(t) * speed;
      object.position.set(Math.cos(angle) * radius, height + Math.sin(angle * 3 + k) * 0.5, -6 + Math.sin(angle) * radius * 0.55);
      // the mouth goes first
      const dx = -Math.sin(angle) * radius * Math.sign(speed), dz = Math.cos(angle) * radius * 0.55 * Math.sign(speed);
      object.rotation.set(0, Math.atan2(-dz, dx), 0);
      object.swim?.(t * 9 + k);
    };
    if (k < 4) {
      const echo = buildEcho(fish, pose, {gap: 0.3, strength: 0.65});
      scene.add(echo);
      return echo;
    }
    scene.add(fish);
    return {pose: (t) => pose(fish, t)};
  });
  const bubbles = buildPoints(220);
  const bubbleList = Array.from({length: 220}, () => [(random() - 0.5) * 24, random() * 9, -16 + random() * 20, random() * 10]);
  scene.add(bubbles);

  return {world, scene, makeFish,
    draw(ctx) {
      const {t, age, beat, camera, view, song, isTall} = ctx;
      gone = ctx.travelAt;
      const bands = song.bandsAt(t);
      main.position.y = Math.sin(t * 0.8) * 0.06;
      farRafts.forEach((one, k) => { one.position.y += 0; one.rotation.z = Math.sin(t * 0.5 + k) * 0.025; });
      for (const {cloud, x, drift} of cloudList) cloud.position.x = ((x + t * drift + 110) % 220) - 110;
      lanternList.forEach((lantern, k) => {
        const share = (k + 0.5) / 24, band = bands[2 + k * 2 + Math.floor(k / 2)];
        const low = Math.sin(share * Math.PI) * 1.2;
        lantern.position.set(-7.2 + share * 14.4, 5.45 - low + Math.pow(band, 1.5) * 1.9, -3 + Math.sin(share * Math.PI) * 0.8);
        lantern.rotation.z = Math.sin(t * 1.9 + k) * 0.08;
        lantern.scale.setScalar(0.72 + band * 0.45 + beat.hit * 0.12);
        lantern.paper.material.color.setHSL(lantern.hue, 0.95, 0.28 + band * 0.4);
        lantern.glow.material.opacity = 0.12 + band * 0.55;
      });
      for (const one of swimmers) one.pose(t);
      bubbleList.forEach(([x, y, z, phase], k) => bubbles.set(k, x + Math.sin(t + phase) * 0.3, (y + t * 0.5) % 9, z, 0.04 + 0.03 * Math.sin(phase) ** 2 + beat.hit * 0.03, 0.5, 0.55, 0.6));
      bubbles.finish();
      let fov = 52;
      const big = swimmers[0].children[0].position;
      if (view % 3 === 0) {
        const round = Math.sin(age * 0.17 - 0.5) * 0.5;
        const far = isTall ? 11 : 11.5;
        const aside = isTall ? -0.55 : 0;
        camera.position.set(Math.sin(round + aside) * far, (isTall ? 5 : 3.6) - age * 0.06, -5 + Math.cos(round + aside) * far);
        camera.lookAt(isTall ? -1.2 : 0, isTall ? 2.4 : 2.6, -6);
      } else if (view % 3 === 1) {                                 // at a stall's counter
        camera.position.set(-6.2 + age * 0.28, 2.7, -2.2 + age * 0.03);
        camera.lookAt(-2.6 + age * 0.35, 1.7, -7);
        fov = 56;
      } else {                                                     // with the great fish
        camera.position.set(big.x * 0.55 + 2.5, big.y + 1.2, 6.5 - age * 0.25);
        camera.lookAt(big.x * 0.8, big.y - 0.2, big.z);
        fov = 50;
      }
      world.follow(new THREE.Vector3(0, 0, -6));
      return fov;
    }};
}

// ---- the band of snails ----

// The shell: a horn wound flat about the z axis, growing as it goes, striped. Its mouth ends near (0, -r)
function shellGeometry(one, two) {
  const turns = 2.9, along = 260, around = 40;
  const positionList = [], colourList = [], indexList = [];
  const tone = new THREE.Color();
  for (let i = 0; i <= along; i += 1) {
    const u = i / along;
    const angle = (u - 1) * turns * TAU - Math.PI / 2;
    const grow = Math.exp((u - 1) * 2.35);
    const R = 0.66 * grow, tube = 0.52 * grow;
    for (let j = 0; j <= around; j += 1) {
      const v = j / around * TAU;
      const ridge = 1 + 0.028 * Math.sin(u * 420) + 0.03 * (u > 0.985 ? 1 : 0);
      const out = R + Math.cos(v) * tube * ridge;
      positionList.push(Math.cos(angle) * out, Math.sin(angle) * out, Math.sin(v) * tube * 0.86 * ridge + 0.14 * (1 - grow));
      const stripe = Math.sin(v * 5 + Math.sin(u * 30) * 0.7) > 0.25 || Math.sin(u * 160) > 0.82;
      tone.set(stripe ? two : one).multiplyScalar(0.85 + 0.25 * grow);
      colourList.push(tone.r, tone.g, tone.b);
      if (i < along && j < around) {
        const a = i * (around + 1) + j, b = a + around + 1;
        indexList.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colourList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  return geometry;
}

// A tube whose thickness follows `thick(share)`
function taperedPipe(pointList, thick, material, segments = 70, sides = 24) {
  const curve = new THREE.CatmullRomCurve3(pointList.map((point) => new THREE.Vector3(...point)));
  const geometry = new THREE.TubeGeometry(curve, segments, 1, sides);
  const spot = geometry.attributes.position;
  for (let k = 0; k < spot.count; k += 1) {
    const share = Math.floor(k / (sides + 1)) / segments, centre = curve.getPointAt(share), r = thick(share);
    spot.setXYZ(k, centre.x + (spot.getX(k) - centre.x) * r, centre.y + (spot.getY(k) - centre.y) * r, centre.z + (spot.getZ(k) - centre.z) * r);
  }
  geometry.computeVertexNormals();
  return mesh(geometry, material);
}

// A snail that faces +x and plays an instrument: 0 a tuba, 1 a trumpet, 2 a horn wound round, 3 a drum
export function buildSnailMaker(materials) {
  const shells = [[0xd8802a, 0x5a1c10], [0x2a8a78, 0xf0e0b0], [0xa83860, 0xffc890], [0x6a50a8, 0xf0b040], [0xc8a860, 0x7a3018]].map(([one, two]) => shellGeometry(one, two));
  const shellMaterial = physical({vertexColors: true, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide});
  const flesh = [0xd8b070, 0xb8c078, 0xd09888].map((color) => physical({color, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.2, sheen: 0.6, sheenColor: 0xfff0c0}));
  const black = physical({color: 0x050304, roughness: 0.04, clearcoat: 1});
  const white = physical({color: 0xfff6e0, roughness: 0.15, clearcoat: 1});
  const horn = standard({color: 0xf0c050, metalness: 1, roughness: 0.18, side: THREE.DoubleSide});
  const skin = standard({color: 0xf0e4c8, roughness: 0.55});
  const bell = lathe([[0.07, 0], [0.09, 0.3], [0.14, 0.48], [0.25, 0.6], [0.44, 0.68], [0.52, 0.69], [0.5, 0.71], [0.42, 0.705], [0.22, 0.63], [0.11, 0.48], [0.06, 0.3]], 48);

  return (number, instrument) => {
    const snail = new THREE.Group();
    const body = flesh[number % 3];
    snail.add(taperedPipe([[-1.5, 0.06, 0], [-0.8, 0.2, 0], [0, 0.26, 0], [0.6, 0.3, 0], [0.98, 0.66, 0], [1.1, 1.12, 0], [1.16, 1.44, 0]],
      (share) => 0.03 + 0.31 * Math.sin(Math.min(1, share * 1.35) * Math.PI * 0.5) - 0.08 * smooth(0.55, 0.85, share) + 0.05 * smooth(0.88, 0.97, share) - 0.2 * smooth(0.97, 1, share), body));
    snail.add(taperedPipe([[-1.25, 0.05, 0], [0, 0.05, 0], [1.0, 0.06, 0]], (share) => 0.06 + 0.3 * Math.sin(share * Math.PI) ** 0.6 * 0.5, body, 30, 20));
    const shell = new THREE.Group();
    const winding = mesh(shells[number % 5], shellMaterial);
    shell.add(winding);
    shell.position.set(-0.32, 1.16, 0);
    shell.rotation.z = 0.25;
    shell.scale.setScalar(0.96);
    snail.add(shell);
    const stalkList = [-1, 1].map((side) => {
      const stalk = new THREE.Group();
      stalk.add(taperedPipe([[0, 0, 0], [0.08, 0.3, side * 0.08], [0.2, 0.58, side * 0.17]], (share) => 0.085 - share * 0.04, body, 20, 12));
      stalk.add(mesh(new THREE.SphereGeometry(0.115, 24, 16), white, 0.2, 0.62, side * 0.175));
      stalk.add(mesh(new THREE.SphereGeometry(0.067, 20, 14), black, 0.28, 0.63, side * 0.195));
      stalk.add(mesh(new THREE.SphereGeometry(0.02, 8, 6), white, 0.33, 0.67, side * 0.22));
      stalk.position.set(1.12, 1.4, side * 0.09);
      snail.add(stalk);
      return stalk;
    });
    const tool = new THREE.Group();
    if (instrument === 0) {
      tool.add(buildPipe([[1.38, 1.28, 0.05], [1.7, 1.0, 0.25], [1.62, 0.5, 0.45], [1.1, 0.4, 0.55], [0.7, 0.7, 0.55], [0.72, 1.2, 0.55], [0.78, 1.7, 0.55]], 0.075, horn, {segments: 80, sides: 14}));
      const mouth = mesh(bell, horn, 0.78, 1.68, 0.55);
      mouth.scale.setScalar(1.35);
      tool.add(mouth);
    } else if (instrument === 1) {
      tool.add(buildPipe([[1.38, 1.3, 0], [1.9, 1.36, 0.03], [2.3, 1.45, 0.05]], 0.06, horn, {segments: 20, sides: 14}));
      tool.add(buildPipe([[1.55, 1.32, 0], [1.6, 1.08, 0.02], [2.0, 1.1, 0.04], [2.1, 1.38, 0.05]], 0.045, horn, {segments: 30, sides: 10}));
      const mouth = mesh(bell, horn, 2.26, 1.44, 0.05);
      mouth.rotation.z = -Math.PI / 2 + 0.2;
      tool.add(mouth);
      for (let k = 0; k < 3; k += 1) tool.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 10), horn, 1.72 + k * 0.11, 1.48, 0.03), mesh(new THREE.SphereGeometry(0.045, 10, 8), white, 1.72 + k * 0.11, 1.62, 0.03));
    } else if (instrument === 2) {
      const pointList = [[1.38, 1.3, 0.05]];
      for (let k = 0; k <= 28; k += 1) {
        const angle = Math.PI * 0.6 - k / 28 * TAU * 2;
        pointList.push([1.75 + Math.cos(angle) * 0.42, 0.98 + Math.sin(angle) * 0.42, 0.28 + k * 0.006]);
      }
      tool.add(buildPipe(pointList, 0.055, horn, {segments: 240, sides: 12}));
      const mouth = mesh(bell, horn, 1.62, 0.6, 0.45);
      mouth.rotation.set(1.3, 0, 0.6);
      tool.add(mouth);
    } else {
      const drum = new THREE.Group();
      drum.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 48, 1, true), shellMaterial.clone()));
      drum.children[0].material = physical({color: 0xb0283a, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide});
      for (const side of [-1, 1]) {
        drum.add(mesh(new THREE.CircleGeometry(0.6, 48).rotateX(-side * Math.PI / 2), skin, 0, side * 0.25, 0));
        drum.add(mesh(new THREE.TorusGeometry(0.61, 0.04, 10, 64).rotateX(Math.PI / 2), horn, 0, side * 0.25, 0));
      }
      for (let k = 0; k < 14; k += 1) drum.add(buildPipe([[Math.cos(k / 14 * TAU) * 0.62, -0.25, Math.sin(k / 14 * TAU) * 0.62], [Math.cos((k + 0.5) / 14 * TAU) * 0.62, 0.25, Math.sin((k + 0.5) / 14 * TAU) * 0.62]], 0.012, skin, {segments: 4, sides: 5}));
      drum.position.set(2.05, 0.62, 0);
      drum.rotation.z = 0.35;
      tool.add(drum);
      const stick = new THREE.Group();
      stick.add(buildPipe([[0, 0, 0], [0.55, 0.16, 0.05]], 0.028, materials.walnut, {segments: 6}), mesh(new THREE.SphereGeometry(0.09, 16, 12), skin, 0.58, 0.17, 0.055));
      stick.position.set(1.3, 1.24, 0.2);
      tool.add(stick);
      tool.stick = stick;
    }
    snail.add(tool);
    // the echo of the horn: every blast goes on out of the bell, three times, each larger, higher and paler
    const echoes = [0, 1, 2].map((k) => buildGhost(tool, k, 0.48));
    snail.add(...echoes);
    // `blow`: 0 to 1, how hard it plays now
    snail.play = (t, blow, hit) => {
      shell.position.y = 1.16 + blow * 0.12;
      shell.scale.setScalar(0.96 + hit * 0.07);
      stalkList.forEach((stalk, k) => stalk.rotation.set(Math.sin(t * 2.3 + number + k * 2) * 0.16, 0, Math.sin(t * 3.1 + number * 2 + k) * 0.18 - hit * 0.3));
      tool.rotation.z = blow * 0.06 + hit * 0.05;
      if (tool.stick) tool.stick.rotation.z = 0.7 - hit * 1.6;
      const travel = (t * 2.2) % 1;                 // a beat's length, at this song's speed
      echoes.forEach((ghost, k) => {
        const out = (travel + k) / 3;
        ghost.visible = blow > 0.12;
        ghost.position.set(out * 0.5, out * (0.5 + blow * 0.9), 0);
        ghost.scale.setScalar(1 + out * 0.16);
        ghost.rotation.z = tool.rotation.z + out * 0.08;
      });
    };
    return snail;
  };
}

export function buildBand(renderer, materials) {
  const random = buildRandom(43);
  const world = buildWorld(renderer, {top: 0x2a0c48, mid: 0xc8407a, low: 0x0c2a20, cloud: 0xffa860, cover: 0.45, sun: 0xffc060, sunDir: [-0.35, 0.12, -0.9],
    key: 0xffc070, keyPower: 3.2, keyDir: [-0.55, 0.6, 0.6], second: 0x30d8a0, secondPower: 2, hemi: 0.55, fog: 0x6a2860, fogNear: 22, fogFar: 90, env: 0.75}, {reach: 15});
  const {scene} = world;
  const high = (x, z) => lumps(x * 0.9 + 3, z * 0.9) * smooth(7, 16, Math.hypot(x, z + 2)) * 1.4 + lumps(x * 3, z * 3) * 0.05 - 0.06;
  scene.add(buildGround(160, 200, high, (x, z, y, colour) => colour.setHSL(0.36 + lumps(x, z) * 0.05, 0.55, 0.13 + 0.05 * lumps(x * 2.1, z * 1.7)), standard({vertexColors: true, roughness: 0.9})));

  // giant leaves and toadstools round the glade
  const leafShape = new THREE.PlaneGeometry(2, 4.6, 18, 30).translate(0, 2.3, 0);
  const spot = leafShape.attributes.position;
  const colourList = [];
  const tone = new THREE.Color();
  for (let k = 0; k < spot.count; k += 1) {
    const x = spot.getX(k), y = spot.getY(k), share = y / 4.6;
    const wide = Math.sin(Math.min(1, share * 0.92 + 0.08) * Math.PI) ** 0.7;
    const vein = Math.abs(x) < 0.035 || Math.abs((y - Math.abs(x) * 1.5) % 0.52) < 0.05;
    tone.setHSL(0.31 + share * 0.08, 0.65, vein ? 0.42 : 0.2 + share * 0.1);
    colourList.push(tone.r, tone.g, tone.b);
    spot.setXYZ(k, x * wide, y - share * share * 1.1, Math.abs(x) * wide * 0.45 + share * share * 1.8);
  }
  leafShape.setAttribute("color", new THREE.Float32BufferAttribute(colourList, 3));
  leafShape.computeVertexNormals();
  const leafMaterial = physical({vertexColors: true, roughness: 0.5, clearcoat: 0.4, side: THREE.DoubleSide, emissive: 0x04140a});
  const leafList = [];
  for (let k = 0; k < 80; k += 1) {
    const angle = random() * TAU, r = 8 + random() * 14;
    const x = Math.cos(angle) * r, z = Math.sin(angle) * r - 3;
    if (z > 1 && Math.abs(x) < 10) continue;
    const leaf = mesh(leafShape, leafMaterial, x, high(x, z) - 0.2, z);
    leaf.rotation.set(random() * 0.3, Math.atan2(-x, -z - 3) + (random() - 0.5), (random() - 0.5) * 0.5, "YXZ");
    leaf.scale.setScalar(0.5 + random() * 1.1);
    leafList.push(leaf);
    scene.add(leaf);
  }
  const capSkin = [["#d8382c", 0x7a1408], ["#e8a028", 0x6a3808], ["#8a48b8", 0x2a0c48]].map(([base, glow]) => physical({map: buildCanvasTexture(512, 256, (pen, width, height, chance) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, width, height);
    pen.fillStyle = "#fff0d0";
    for (let k = 0; k < 60; k += 1) {
      pen.beginPath();
      pen.ellipse(chance() * width, chance() * height * 0.75 + 20, 5 + chance() * 20, 4 + chance() * 12, 0, 0, TAU);
      pen.fill();
    }
  }), roughness: 0.3, clearcoat: 0.8, emissive: glow, emissiveIntensity: 0.4}));
  const gill = standard({color: 0xf0d8b0, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x402810});
  const stem = lathe([[0, 0], [0.5, 0], [0.56, 0.2], [0.36, 0.7], [0.28, 1.8], [0.34, 2.45], [0, 2.5]], 28);
  const cap = lathe([[1.62, 2.02], [1.66, 2.14], [1.45, 2.55], [1.05, 2.93], [0.55, 3.15], [0, 3.22]], 48);
  const under = lathe([[0.3, 2.42], [0.9, 2.24], [1.62, 2.02]], 48);
  const toadList = [[-7.4, -6.5, 1.5, 0], [7.8, -7, 1.9, 1], [-10.5, 0, 0.8, 2], [10, -0.5, 1.0, 0], [-3.4, -10.5, 1.2, 2], [3.8, -11.5, 0.9, 1], [-13, -9, 1.6, 1], [13, -12, 1.4, 2]].map(([x, z, size, kind]) => {
    const toad = new THREE.Group();
    toad.add(mesh(stem, gill), mesh(cap, capSkin[kind]), mesh(under, gill));
    toad.position.set(x, high(x, z) - 0.1, z);
    toad.scale.setScalar(size);
    toad.rotation.y = random() * 6;
    scene.add(toad);
    return toad;
  });
  // the bandstand: a round of wood with a brass rim
  scene.add(mesh(new THREE.CylinderGeometry(6.6, 6.9, 0.36, 96), materials.walnut, 0, 0.1, -2.4));
  scene.add(mesh(new THREE.TorusGeometry(6.62, 0.1, 12, 128).rotateX(Math.PI / 2), materials.brass, 0, 0.29, -2.4));

  const makeSnail = buildSnailMaker(materials);
  const seats = [[-3.9, -0.8, 0.5, 1.05, 0], [-1.6, -3.8, -0.2, 0.95, 1], [1.7, -4.1, -2.85, 0.95, 2], [3.7, -1.0, -2.6, 1.05, 1], [-0.5, -0.2, -1.05, 0.9, 3], [-4.6, -4.4, 0.1, 0.9, 2], [4.6, -4.2, -3.0, 0.92, 0]];
  const players = seats.map(([x, z, turn, size, instrument], number) => {
    const snail = makeSnail(number, instrument);
    snail.position.set(x, 0.3, z);
    snail.rotation.y = turn;
    snail.scale.setScalar(size * 1.12);
    scene.add(snail);
    return {snail, turn, size: size * 1.12};
  });
  // two young ones at the front of the stand, each with a small horn
  const young = [[2.2, 1.7, -2.5, 1, 2], [-0.7, 2.7, -1.9, 2, 1]].map(([x, z, turn, number, instrument]) => {
    const snail = makeSnail(number + 2, instrument);
    snail.position.set(x, 0.29, z);
    snail.rotation.y = turn;
    snail.scale.setScalar(0.55);
    scene.add(snail);
    return snail;
  });
  // the rows of glass flowers at the rim that light by band: the equalizer
  const lampCount = 48;
  const lamps = new THREE.InstancedMesh(lathe([[0.02, 0], [0.09, 0.04], [0.14, 0.18], [0.12, 0.28], [0.17, 0.36]], 16), new THREE.MeshBasicMaterial({side: THREE.DoubleSide}), lampCount);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.026, 1, 6).translate(0, 0.5, 0), standard({color: 0x3a7a40}), lampCount);
  lamps.frustumCulled = stems.frustumCulled = false;
  scene.add(lamps, stems);
  const notes = buildPoints(300);
  scene.add(notes);
  const dummy = new THREE.Object3D(), colour = new THREE.Color();

  return {world, scene, makeSnail, players,
    draw(ctx) {
      const {t, age, now, beat, camera, view, song, isTall} = ctx;
      const bands = song.bandsAt(t);
      players.forEach(({snail, turn, size}, k) => {
        const blow = Math.min(1, bands[3 + k * 8] * 1.2);
        snail.play(t + k, blow, beat.hit * ((beat.number + k) % 2 ? 1 : 0.35));
        snail.scale.setScalar(size * (1 + beat.hit * 0.05));
        snail.rotation.y = turn + Math.sin(t * 1.4 + k) * 0.08;
      });
      young.forEach((snail, k) => snail.play(t + 3 + k, Math.min(1, bands[10 + k * 20] * 1.2), beat.hit * ((beat.number + k) % 2)));
      for (let k = 0; k < lampCount; k += 1) {
        const angle = Math.PI * 0.06 + k / (lampCount - 1) * Math.PI * 0.88;
        const x = -Math.cos(angle) * 7.6, z = -2.4 + Math.sin(angle) * 4.8 - 0.2 - (Math.sin(angle) > 0.6 ? 10.2 * Math.sin(angle) : 0);
        const band = bands[k + Math.floor(k / 3)];
        const tall = 0.35 + Math.pow(band, 1.4) * 2.6;
        dummy.position.set(x, high(x, z), z);
        dummy.scale.set(1, tall, 1);
        dummy.updateMatrix();
        stems.setMatrixAt(k, dummy.matrix);
        dummy.position.y += tall;
        dummy.scale.setScalar(0.8 + band * 0.9);
        dummy.updateMatrix();
        lamps.setMatrixAt(k, dummy.matrix);
        lamps.setColorAt(k, colour.setHSL(0.08 + (k % 3) * 0.14, 0.9, 0.5).multiplyScalar(0.3 + band * 1.6));
      }
      lamps.instanceMatrix.needsUpdate = stems.instanceMatrix.needsUpdate = lamps.instanceColor.needsUpdate = true;
      // notes of light that rise from the bells
      for (let k = 0; k < 300; k += 1) {
        const from = players[k % 7].snail.position;
        const life = (t * 0.33 + (k * 0.618) % 1) % 1;
        const fade = Math.sin(life * Math.PI) * (0.2 + now.loud * 0.7);
        colour.setHSL((k % 7) * 0.13, 0.9, 0.6);
        notes.set(k, from.x + Math.sin(k + life * 5) * life * 1.6, 2.2 + life * 6, from.z + Math.cos(k * 1.7 + life * 4) * life, 0.06 + beat.hit * 0.06, colour.r * fade, colour.g * fade, colour.b * fade);
      }
      notes.finish();
      for (const [k, toad] of toadList.entries()) toad.scale.y = toad.scale.x * (1 + beat.hit * 0.08 * (k % 2 ? 1 : -1));
      let fov = 50;
      if (view % 3 === 0) {
        const round = Math.sin(age * 0.19 - 0.6) * 0.6;
        const far = isTall ? 9.6 : 10.5;
        camera.position.set(Math.sin(round) * far, (isTall ? 6.6 : 3.7) - age * 0.07, -2 + Math.cos(round) * far);
        camera.lookAt(0, isTall ? 1.1 : 1.6, -2.4);
      } else if (view % 3 === 1) {                                  // close to the tuba
        camera.position.set(-2.2 - age * 0.1, 2.0 + age * 0.05, 3.9 - age * 0.12);
        camera.lookAt(-3.1, 1.75, -1.3);
        fov = 50;
      } else {
        // a tall picture looks up from the boards, the young ones close in front and the toadstools high
        camera.position.set(5.6 - age * 0.55, (isTall ? 1.05 : 1.5) + age * 0.12, isTall ? 5 : 3.6);
        camera.lookAt(0.6 - age * 0.2, isTall ? 2.7 : 1.6, -2.5);
        fov = 58;
      }
      world.follow(new THREE.Vector3(0, 0, -3));
      return fov;
    }};
}
