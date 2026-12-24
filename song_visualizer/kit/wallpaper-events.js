// The sets of the three great events: the throat of paper and the hall it blows into, the jungle the pattern bursts into, and the rooms that
// fold out of each other like a paper house. Each `set(age, ctx)` is a function of the time alone.
import * as THREE from "three";
import {TAU} from "./wallpaper-paper.js";
import {buildFlames} from "./wallpaper-light.js";
import {buildBed, buildChair, buildClock, buildLampTable, mesh} from "./wallpaper-things.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const tubeOf = (points, radius, segments = 60, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => vec(...p))), segments, radius, sides);
const tiled = (texture, x, y) => {
  const copy = texture.clone();
  copy.wrapS = copy.wrapT = THREE.RepeatWrapping;
  copy.repeat.set(x, y);
  return copy;
};
const papered = (maps, x, y, extra = {}) => new THREE.MeshStandardMaterial({map: tiled(maps.map, x, y), normalMap: tiled(maps.normalMap, x, y),
  roughnessMap: tiled(maps.finishMap, x, y), metalnessMap: tiled(maps.finishMap, x, y), roughness: 1, metalness: 0.85, envMapIntensity: 1.1, ...extra});

// ---- the throat: a gullet of paper and rings of gold that the camera is drawn through, with the room's things tumbling round it ----
export function buildThroat(matter, maps) {
  const group = new THREE.Group();
  const long = 90, radius = 3.4;
  const geometry = new THREE.CylinderGeometry(radius, radius, long, 96, 420, true).rotateX(Math.PI / 2).translate(0, 0, -long / 2);
  const position = geometry.attributes.position;
  const way = (z) => vec(Math.sin(z * 0.083) * 1.7 + Math.sin(z * 0.19) * 0.5, Math.sin(z * 0.061 + 1) * 1.1, z);
  for (let k = 0; k < position.count; k += 1) {
    const x = position.getX(k), y = position.getY(k), z = position.getZ(k);
    const turn = Math.atan2(y, x);
    const squeeze = 1 - 0.2 * Math.pow(0.5 + 0.5 * Math.cos(z * 2.0), 4) - 0.035 * Math.sin(turn * 12 + z * 0.4);
    const centre = way(z);
    position.setXYZ(k, x * squeeze + centre.x, y * squeeze + centre.y, z);
  }
  geometry.computeVertexNormals();
  const skin = papered(maps.paper, 12, 34, {side: THREE.BackSide, emissive: 0xffffff, emissiveIntensity: 0.17});
  skin.emissiveMap = skin.map;
  group.add(mesh(geometry, skin, 0, 0, 0, {cast: false}));
  for (let k = 0; k < 28; k += 1) {
    const z = -k * Math.PI - 0.0;
    const centre = way(z);
    group.add(mesh(new THREE.TorusGeometry(radius * 0.8, k % 3 ? 0.07 : 0.17, 10, 96), matter.gilt, centre.x, centre.y, z, {cast: false}));
  }
  const random = buildRandom(23);
  const things = Array.from({length: 26}, (_, k) => {
    const thing = k % 5 === 0 ? buildClock(matter) : k % 5 === 1 ? buildLampTable(matter) : buildChair(matter);
    Object.assign(thing, {far: 6 + k * 3.1, turn: random() * TAU, out: 1.2 + random() * 0.9, spin: random() * 6, pace: 0.3 + random() * 0.6});
    thing.scale.setScalar(0.85);
    group.add(thing);
    return thing;
  });
  return {group, way,
    // `gone`: how far the eye has flown
    set(t, gone) {
      for (const thing of things) {
        const z = -(thing.far + gone * thing.pace);
        const centre = way(z);
        const turn = thing.turn + t * 0.7;
        thing.visible = z > -long + 3;
        thing.position.set(centre.x + Math.cos(turn) * thing.out, centre.y + Math.sin(turn) * thing.out, z);
        thing.rotation.set(t * thing.pace * 2 + thing.spin, t * 1.3 + thing.spin, thing.spin);
      }
    },
  };
}

// ---- the hall as large as a valley: ribs of dark wood under its vault, walls of giant print, lamps like stars, the little bed far below ----
export function buildHall(matter, maps) {
  const group = new THREE.Group();
  const wide = 56, tall = 30, long = 120;
  const wall = papered(maps.paper, long / 9, 18 / 12.6, {emissive: 0xffffff, emissiveIntensity: 0.07});
  wall.emissiveMap = wall.map;
  for (const side of [-1, 1]) {
    const one = mesh(new THREE.PlaneGeometry(long, 18), wall, side * wide / 2, 9, -long / 2 + 10, {cast: false});
    one.rotation.y = -side * Math.PI / 2;
    group.add(one);
    group.add(mesh(new THREE.BoxGeometry(1.0, 0.9, long), matter.wood, side * (wide / 2 - 0.4), 18, -long / 2 + 10));
    group.add(mesh(new THREE.BoxGeometry(0.5, 0.35, long), matter.gilt, side * (wide / 2 - 0.3), 4.4, -long / 2 + 10));
    group.add(mesh(new THREE.BoxGeometry(0.4, 4.2, long), matter.wood, side * (wide / 2 - 0.1), 2.1, -long / 2 + 10));
  }
  const vaultSkin = papered(maps.night, 10, 9, {side: THREE.BackSide, emissive: 0xffffff, emissiveIntensity: 0.14});
  vaultSkin.emissiveMap = vaultSkin.map;
  const vault = new THREE.CylinderGeometry(wide / 2 + 0.3, wide / 2 + 0.3, long, 64, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2);
  vault.scale(1, (tall - 18) / (wide / 2), 1);
  group.add(mesh(vault, vaultSkin, 0, 18, -long / 2 + 10, {cast: false}));
  const arch = (z, radius, material) => {
    const points = Array.from({length: 33}, (_, k) => {
      const turn = Math.PI * k / 32;
      return [-Math.cos(turn) * (wide / 2 - 0.3), 18 + Math.pow(Math.sin(turn), 0.82) * (tall - 18), z];
    });
    return mesh(tubeOf([[-wide / 2 + 0.3, 0, z], [-wide / 2 + 0.3, 9, z], ...points, [wide / 2 - 0.3, 9, z], [wide / 2 - 0.3, 0, z]], radius, 160), material);
  };
  for (let k = 0; k < 13; k += 1) {
    const z = 8 - k * 9.5;
    group.add(arch(z, 0.55, matter.wood), arch(z + 0.6, 0.11, matter.gilt));
    // ribs that cross from arch to arch, curved
    for (const side of [-1, 1]) {
      group.add(mesh(tubeOf([[side * 27, 18, z], [side * 19, 25.5, z - 4.75], [side * 7, 29.4, z - 9.5]], 0.22, 40), matter.wood));
    }
  }
  group.add(mesh(tubeOf([[0, tall, 12], [0, tall, -long + 14]], 0.5, 20), matter.wood));
  const floorMap = tiled(matter.board.map, 30, 40);
  group.add(mesh(new THREE.PlaneGeometry(wide, long).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: floorMap, roughness: 0.62, metalness: 0, color: 0xb0968a, envMapIntensity: 0.4}), 0, 0, -long / 2 + 10, {cast: false}));
  const runner = maps.rug.map;
  group.add(mesh(new THREE.PlaneGeometry(17, 70).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: runner, roughness: 0.95, emissive: 0xffffff, emissiveMap: runner, emissiveIntensity: 0.1}), 0, 0.03, -36, {cast: false}));
  // the great window at the far end, the moon in it
  const glow = new THREE.ShaderMaterial({
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vAt; void main() {
      float moon = length(vAt - vec2(2.5, 6.0));
      vec3 colour = mix(vec3(0.26, 0.4, 0.72), vec3(0.04, 0.07, 0.22), smoothstep(-10.0, 12.0, vAt.y));
      colour += vec3(0.95, 0.97, 1.0) * (smoothstep(3.0, 2.85, moon) * 0.9 + 0.3 * exp(-moon * 0.22));
      gl_FragColor = vec4(colour, 1.0); }`, fog: false});
  const pane = new THREE.Shape();
  pane.moveTo(-10, -11);
  pane.lineTo(10, -11);
  pane.lineTo(10, 5);
  pane.absarc(0, 5, 10, 0, Math.PI, false);
  pane.lineTo(-10, -11);
  group.add(mesh(new THREE.ShapeGeometry(pane, 40), glow, 0, 13, -long + 16, {cast: false, receive: false}));
  for (const x of [-7.5, -3.8, 0, 3.8, 7.5]) group.add(mesh(tubeOf([[x, 2, -long + 16.3], [x, 17, -long + 16.3], [x * 1.25, 18 + Math.sqrt(Math.max(0, 100 - x * x * 1.5)), -long + 16.3]], 0.22, 40), matter.iron));
  group.add(mesh(tubeOf(Array.from({length: 25}, (_, k) => [-Math.cos(Math.PI * k / 24) * 10.3, 18 + Math.sin(Math.PI * k / 24) * 10.3, -long + 16.5]), 0.55, 80), matter.gilt));
  // chandeliers hung in two rows, small as stars
  const spots = [];
  for (let k = 0; k < 7; k += 1) {
    for (const side of [-1, 1]) {
      const x = side * 12, y = 15.5 + (k % 2) * 2, z = -6 - k * 13;
      group.add(mesh(new THREE.TorusGeometry(1.5, 0.11, 8, 48).rotateX(Math.PI / 2), matter.gilt, x, y, z, {cast: false}));
      group.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 30 - y, 6), matter.gilt, x, y + (30 - y) / 2, z, {cast: false}));
      spots.push([x, y, z]);
    }
  }
  const stars = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({color: 0xffc070}), spots.length * 10);
  const object = new THREE.Object3D();
  spots.forEach(([x, y, z], number) => {
    for (let k = 0; k < 10; k += 1) {
      object.position.set(x + Math.sin(k / 10 * TAU) * 1.5, y + 0.3, z + Math.cos(k / 10 * TAU) * 1.5);
      object.updateMatrix();
      stars.setMatrixAt(number * 10 + k, object.matrix);
    }
  });
  stars.frustumCulled = false;
  group.add(stars);
  // the bed of the first room, a small thing in the middle of the floor, its lamp lit
  const bed = buildBed(matter);
  bed.position.set(-1.4, 0.05, -24);
  const table = buildLampTable(matter);
  table.position.set(1.3, 0, -23.4);
  group.add(bed, table);
  for (let k = 0; k < 8; k += 1) {
    const chair = buildChair(matter);
    chair.position.set((k % 2 ? 1 : -1) * 6, 0, -12 - Math.floor(k / 2) * 9);
    chair.rotation.y = (k % 2 ? -1 : 1) * 1.4;
    group.add(chair);
  }
  return {group,
    set(t, hit) {
      stars.material.color.setRGB(1.3 + hit, 0.75 + hit * 0.5, 0.32);
      table.flame.set(t, 0, 0);
    },
  };
}

// ---- a pomegranate that opens: six leathery petals round a heap of seeds that glow ----
function buildBloomFruit(matter) {
  const group = new THREE.Group();
  const rind = new THREE.MeshPhysicalMaterial({color: 0x8a0f1e, roughness: 0.35, clearcoat: 0.8, emissive: 0x200206, side: THREE.DoubleSide});
  const petals = Array.from({length: 6}, (_, k) => {
    const hinge = new THREE.Group();
    const shell = new THREE.SphereGeometry(1, 20, 24, 0, TAU / 6 - 0.03, 0.22, Math.PI - 0.22);
    hinge.add(mesh(shell.translate(0, 1, 0), rind, 0, 0, 0, {cast: false}));
    hinge.position.y = -1;
    hinge.rotation.order = "YXZ";
    hinge.rotation.y = k * TAU / 6;
    group.add(hinge);
    // the axis the petal falls about lies across its middle
    const middle = TAU / 12;
    const axis = vec(Math.sin(middle - Math.PI / 2 + Math.PI), 0, Math.cos(middle - Math.PI / 2 + Math.PI)).normalize();
    return {hinge, axis: vec(axis.z, 0, -axis.x), yaw: k * TAU / 6};
  });
  const seedMaterial = new THREE.MeshStandardMaterial({color: 0xe02030, emissive: 0xb01810, roughness: 0.15});
  const seeds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 8, 6), seedMaterial, 90);
  const random = buildRandom(41);
  const object = new THREE.Object3D();
  for (let k = 0; k < 90; k += 1) {
    object.position.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(0.45 + random() * 0.3);
    object.updateMatrix();
    seeds.setMatrixAt(k, object.matrix);
  }
  group.add(seeds, mesh(new THREE.SphereGeometry(0.5, 20, 16), seedMaterial, 0, 0, 0, {cast: false}));
  const turn = new THREE.Quaternion(), yaw = new THREE.Quaternion();
  group.set = (open, hit) => {
    for (const petal of petals) {
      // out and down, away from the heart of the fruit
      const middle = TAU / 12;
      const out = vec(-Math.cos(middle), 0, Math.sin(middle));
      turn.setFromAxisAngle(vec(out.z, 0, -out.x), open * 1.15);
      yaw.setFromAxisAngle(vec(0, 1, 0), petal.yaw);
      petal.hinge.quaternion.copy(yaw).multiply(turn);
    }
    seedMaterial.emissiveIntensity = 0.5 + open * 0.5 + hit * 1.6;
  };
  return group;
}

// The wing of a bird of print: rows of long feathers edged with gold
export function paintWing() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const pen = canvas.getContext("2d");
  // a long pointed wing, swept back: its root at the foot on the right (towards the beak), its tip high on the left. One feather after another
  // lies from the tip inwards, then two shorter rows of coverts over their roots
  const quill = (fromX, fromY, tipX, tipY, wide, colour) => {
    const dx = tipX - fromX, dy = tipY - fromY, long = Math.hypot(dx, dy);
    const sx = -dy / long * wide, sy = dx / long * wide;
    pen.beginPath();
    pen.moveTo(fromX, fromY);
    pen.bezierCurveTo(fromX + dx * 0.3 + sx, fromY + dy * 0.3 + sy, fromX + dx * 0.8 + sx * 0.8, fromY + dy * 0.8 + sy * 0.8, tipX, tipY);
    pen.bezierCurveTo(fromX + dx * 0.8 - sx * 0.8, fromY + dy * 0.8 - sy * 0.8, fromX + dx * 0.3 - sx, fromY + dy * 0.3 - sy, fromX, fromY);
    pen.fillStyle = colour;
    pen.fill();
    pen.strokeStyle = "#e8c060";
    pen.lineWidth = 2.6;
    pen.stroke();
    pen.beginPath();
    pen.moveTo(fromX, fromY);
    pen.lineTo(fromX + dx * 0.9, fromY + dy * 0.9);
    pen.lineWidth = 1.3;
    pen.stroke();
  };
  // primaries: long, fanned at the tip
  for (let k = 0; k < 7; k += 1) quill(128 - k * 4, 112 + k * 14, 8 + k * 10, 8 + k * 33, 13, k % 2 ? "#5e1228" : "#7c1a30");
  // secondaries: shorter, along the hind edge to the body
  for (let k = 0; k < 7; k += 1) quill(214 - k * 7, 190 + k * 5, 70 + k * 17, 196 + k * 9, 15, k % 2 ? "#174e40" : "#1f6a52");
  // the arm of the wing along its front edge, and coverts over the roots
  pen.beginPath();
  pen.moveTo(246, 250);
  pen.bezierCurveTo(226, 150, 160, 100, 20, 8);
  pen.bezierCurveTo(100, 100, 150, 150, 190, 250);
  pen.closePath();
  pen.fillStyle = "#a02438";
  pen.fill();
  pen.strokeStyle = "#e8c060";
  pen.lineWidth = 4;
  pen.stroke();
  for (let k = 0; k < 9; k += 1) quill(214 - k * 11, 226 - k * 17, 160 - k * 14, 222 - k * 20, 11, k % 2 ? "#c2803a" : "#a02438");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// ---- the jungle: leaves as large as sails, vines as thick as trees, a storm of paper birds, pomegranates that open ----
// The four ways of seeing the jungle, one after another: {from, to, fov, up} at a share of the way
export function jungleShot(shot, share) {
  if (shot === 0) return {from: [mix(3, 1.2, share), mix(-3.5, -2.5, share), mix(21, 16, share)], to: [0, mix(5, 7, share), 0], fov: 68};      // from below, as it grows
  if (shot === 1) return {from: [mix(-17, -6, share), mix(7, 6, share), mix(12, 13, share)], to: [mix(-2, 1, share), 5.5, -2], fov: 62, up: [0.12 - share * 0.24, 1, 0]};      // through the storm
  if (shot === 2) return {from: [Math.sin(share * 0.7 + 0.4) * 27, 17, Math.cos(share * 0.7 + 0.4) * 27], to: [0, 4, 0], fov: 60};                              // wide, from above
  return {from: [mix(2, -2, share), mix(-2.5, 0, share), mix(12, 9.5, share)], to: [0, 6, 0], fov: 64, up: [mix(0.25, -0.15, share), 1, 0]};                       // the heart of it
}

// Whether a stem of this thickness would ever stand so near before the eye, in one of those views, that it takes a great part of the picture
function blocks(points, thick, shot, aspect, widen) {
  const reach = thick * 1.6;                      // the stem with the twisted bark round it
  for (let step = 0; step <= 12; step += 1) {
    const view = jungleShot(shot, step / 12);
    const from = vec(...view.from);
    const ahead = vec(...view.to).sub(from).normalize();
    const right = vec(0, 0, 0).crossVectors(ahead, vec(...(view.up ?? [0, 1, 0]))).normalize();
    const up = vec(0, 0, 0).crossVectors(right, ahead);
    const tanUp = Math.tan(Math.min(95, view.fov * widen) * Math.PI / 360), tanSide = tanUp * aspect;
    for (const point of points) {
      const away = point.clone().sub(from);
      if (away.length() < reach * 2.5) return true;
      const deep = away.dot(ahead);
      if (deep < 0.5) continue;
      if (Math.abs(away.dot(right)) > deep * tanSide * 1.1 + reach || Math.abs(away.dot(up)) > deep * tanUp * 1.1 + reach) continue;
      if (reach / (deep * tanSide) > 0.1) return true;                       // wider than a tenth of the picture
    }
  }
  return false;
}

export function buildJungle(matter, maps) {
  const group = new THREE.Group();
  const random = buildRandom(61);
  const sky = papered(maps.paper, 16, 8, {side: THREE.BackSide, color: 0x90c8a0, emissive: 0xffffff, emissiveIntensity: 0.16});
  sky.emissiveMap = sky.map;
  group.add(mesh(new THREE.SphereGeometry(75, 48, 32), sky, 0, 8, 0, {cast: false, receive: false}));
  const ground = papered(maps.paper, 30, 20);
  group.add(mesh(new THREE.CircleGeometry(76, 64).rotateX(-Math.PI / 2), ground, 0, -6, 0, {cast: false}));

  // vines: gold stems that climb in a spiral and grow
  const vines = Array.from({length: 13}, (_, k) => {
    const turn = k / 13 * TAU + random() * 0.4, far = k < 3 ? 10 + random() * 2 : 15 + random() * 16;
    const points = Array.from({length: 8}, (_, n) => {
      const share = n / 7;
      const a = turn + Math.sin(share * 4 + k) * 0.35, r = far * (1 - share * 0.35) + Math.cos(share * 7 + k) * 2;
      return vec(Math.sin(a) * r, -6 + share * 34, Math.cos(a) * r);
    });
    const curve = new THREE.CatmullRomCurve3(points);
    const thick = 0.3 + random() * 0.55;
    const stem = mesh(new THREE.TubeGeometry(curve, 120, thick, 12), matter.gilt, 0, 0, 0, {cast: false});
    const bark = mesh(tubeOf(curve.getPoints(60).map((p, n) => [p.x + Math.sin(n * 0.55) * thick * 1.25, p.y, p.z + Math.cos(n * 0.55) * thick * 1.25]), thick * 0.35, 200, 6),
      new THREE.MeshStandardMaterial({color: 0x1d5a3c, roughness: 0.45, metalness: 0.4}), 0, 0, 0, {cast: false});
    group.add(stem, bark);
    return {stem, bark, curve, thick, spots: curve.getPoints(90), delay: random()};
  });

  // leaves: along the vines, from the ground, and a ring of them far off
  const piece = maps.pieces.leaf;
  const leafGeometry = new THREE.PlaneGeometry(0.187, 0.34, 8, 12).translate(0, 0.16, 0);
  const at = leafGeometry.attributes.position;
  for (let k = 0; k < at.count; k += 1) at.setZ(k, (at.getX(k) ** 2) * 2.6 - (at.getY(k) - 0.1) ** 2 * 0.9 + Math.abs(at.getX(k)) * 0.14);
  leafGeometry.computeVertexNormals();
  const leafMaterial = new THREE.MeshStandardMaterial({map: piece.map, normalMap: piece.normalMap, roughnessMap: piece.finishMap, metalnessMap: piece.finishMap, metalness: 0.7,
    alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: piece.map, emissiveIntensity: 0.1});
  const count = 1100;
  const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, count);
  leaves.frustumCulled = false;
  leaves.castShadow = false;
  group.add(leaves);
  const tints = [0xffffff, 0xd0ffd8, 0xfff0b0, 0xff9a80, 0xa8e8ff];
  const leafList = Array.from({length: count}, (_, k) => {
    const onVine = k < 620;
    let base;
    if (onVine) base = vines[k % vines.length].curve.getPointAt(random());
    else if (k < 800) {
      const turn = random() * TAU, far = 3 + random() * 24;
      base = vec(Math.sin(turn) * far, -6, Math.cos(turn) * far);
    } else {
      const turn = random() * TAU, far = 30 + random() * 26;
      base = vec(Math.sin(turn) * far, -6 + random() * 42, Math.cos(turn) * far);
    }
    const size = k < 620 ? 5 + random() * 12 : k < 800 ? 9 + random() * 18 : 18 + random() * 22;
    leaves.setColorAt(k, new THREE.Color(tints[Math.floor(random() * random() * tints.length)]));
    return {base, size, turn: random() * TAU, tilt: (random() - 0.5) * (k >= 620 && k < 800 ? 0.9 : 2.6), roll: (random() - 0.5) * (k >= 620 && k < 800 ? 0.8 : 2.4), delay: random()};
  });

  // the storm of birds: a body that looks where it flies and a wing on each side that beats
  const bodyPiece = maps.pieces.body, headPiece = maps.pieces.head;
  const birdMaterial = (source) => new THREE.MeshStandardMaterial({map: source.map, normalMap: source.normalMap, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.35,
    emissive: 0xffffff, emissiveMap: source.map, emissiveIntensity: 0.28});
  const many = 100;
  const wingMap = paintWing();
  const parts = {
    body: new THREE.InstancedMesh(new THREE.PlaneGeometry(0.346, 0.381).translate(-0.026, 0.032, 0), birdMaterial(bodyPiece), many),
    head: new THREE.InstancedMesh(new THREE.PlaneGeometry(0.164, 0.164).translate(0.108, 0.088, 0), birdMaterial(headPiece), many),
    near: new THREE.InstancedMesh(new THREE.PlaneGeometry(0.44, 0.44).translate(-0.17, 0.215, 0), birdMaterial({map: wingMap}), many),
    far: new THREE.InstancedMesh(new THREE.PlaneGeometry(0.44, 0.44).translate(-0.17, 0.215, 0), birdMaterial({map: wingMap}), many),
  };
  for (const part of Object.values(parts)) { part.frustumCulled = false; group.add(part); }
  const birds = Array.from({length: many}, () => ({ring: 3.5 + random() * random() * 20, height: -2 + random() * 17, phase: random() * TAU, pace: (0.35 + random() * 0.35), size: 3.4 + random() * 3.2, beat: 9 + random() * 5}));

  const fruits = [[0, 5.5, 0, 3.2], [-9, 1.5, -5, 1.6], [8.5, 9, -3, 1.9], [11, -1.5, 5, 1.4],[-7, 11, 7, 1.5], [-13, 6, 2, 1.3], [12, 3, 6, 1.6], [2, 14, -11, 2]].map(([x, y, z, size], k) => {
    const fruit = buildBloomFruit(matter);
    fruit.position.set(x, y, z);
    fruit.scale.setScalar(size);
    Object.assign(fruit, {size, delay: k / 9});
    group.add(fruit);
    group.add(mesh(tubeOf([[x, y + size, z], [x * 1.1 + 1.5, y + size + 5, z * 1.1], [x * 1.2, y + size + 14, z * 1.2 - 1]], 0.12 * size, 30), matter.gilt, 0, 0, 0, {cast: false}));
    return fruit;
  });

  const object = new THREE.Object3D(), base = new THREE.Object3D(), matrix = new THREE.Matrix4(), hinge = new THREE.Object3D();
  return {group,
    // `grown`: seconds since the burst
    // `eye`: where one looks from; no sail of a leaf grows over it
    // Which stems would stand in the way of a view is worked out once for each, and they are left out of it: the change falls on a cut
    set(t, grown, hit, eye, {shot, aspect, widen}) {
      for (const vine of vines) {
        vine.blocked ??= [];
        vine.blocked[shot] ??= blocks(vine.spots, vine.thick, shot, aspect, widen);
        vine.stem.visible = vine.bark.visible = !vine.blocked[shot];
      }
      for (const vine of vines) {
        const share = smooth(0, 1, (grown - vine.delay * 0.8) / 2.6);
        vine.stem.geometry.setDrawRange(0, Math.floor(120 * share) * 12 * 6);
        vine.bark.geometry.setDrawRange(0, Math.floor(200 * share) * 6 * 6);
      }
      leafList.forEach((leaf, k) => {
        const open = smooth(0, 1, (grown - leaf.delay * 2.2) / 0.9);
        object.position.copy(leaf.base);
        object.position.y += Math.sin(t * 0.9 + leaf.turn) * 0.15;
        object.rotation.set(leaf.tilt + Math.sin(t * 1.4 + leaf.turn * 3) * 0.07 - hit * 0.12, leaf.turn, leaf.roll, "YXZ");
        const room = Math.max(0, leaf.base.distanceTo(eye) - 4.5) / 0.4;
        object.scale.setScalar(Math.max(0.001, Math.min(room, leaf.size) * open * (1 + hit * 0.09)));
        object.updateMatrix();
        leaves.setMatrixAt(k, object.matrix);
      });
      leaves.instanceMatrix.needsUpdate = true;
      birds.forEach((bird, k) => {
        const turn = bird.phase + grown * bird.pace;
        const y = bird.height + Math.sin(grown * 1.1 + bird.phase * 3) * 1.6;
        const climb = Math.cos(grown * 1.1 + bird.phase * 3) * 1.76;
        base.position.set(Math.sin(turn) * bird.ring, y, Math.cos(turn) * bird.ring);
        // the beak (the piece's +x) points along the way it flies
        base.rotation.set(0, turn, Math.atan2(climb, bird.pace * bird.ring), "YZX");
        const clear = smooth(4, 9, base.position.distanceTo(eye));      // none flaps into the eye
        base.scale.setScalar(bird.size * clear * smooth(0, 1.2, grown - (k % 30) * 0.05) + 0.001);
        base.updateMatrix();
        parts.body.setMatrixAt(k, base.matrix);
        parts.head.setMatrixAt(k, base.matrix);
        const beat = Math.sin(grown * bird.beat + bird.phase);
        for (const [name, side] of [["near", 1], ["far", -1]]) {
          hinge.position.set(0.02, 0.01, side * 0.012);
          hinge.rotation.set(side * (0.75 + beat * 0.9), 0, 0.12);
          hinge.scale.set(1, 1, 1);
          hinge.updateMatrix();
          parts[name].setMatrixAt(k, matrix.multiplyMatrices(base.matrix, hinge.matrix));
        }
      });
      for (const part of Object.values(parts)) part.instanceMatrix.needsUpdate = true;
      for (const fruit of fruits) {
        fruit.set(smooth(0, 1.2, grown - 2 - fruit.delay * 3), hit);
        fruit.scale.setScalar(fruit.size * smooth(0, 1, grown / 1.6 - fruit.delay) * (1 + hit * 0.13) + 0.001);
        fruit.rotation.y = t * 0.3 + fruit.delay * 7;
      }
    },
  };
}

// ---- the paper house: rooms of six walls that crease, turn over and show another pattern, and fold down to a toy on the bed ----
export function buildFold(matter, papers) {
  const group = new THREE.Group();
  const order = ["bedroom", "white", "black", "silver"];
  const sheetMaterial = (name, x, y) => {
    const material = papered(papers[name], x, y, {emissive: 0xffffff, emissiveIntensity: name === "white" ? 0.05 : 0.1});
    material.emissiveMap = material.map;
    return material;
  };
  const materials = Object.fromEntries(order.map((name) => [name, sheetMaterial(name, 1, 1)]));
  // a sheet of one paper on its face and another on its back, its repeat by its size, gilt along its edges
  const leafSheet = (wide, high, face, back) => {
    const sheet = new THREE.Group();
    for (const [name, turn] of [[face, 0], [back, Math.PI]]) {
      const geometry = new THREE.PlaneGeometry(wide, high).translate(0, high / 2, 0);
      const uv = geometry.attributes.uv;
      // (the print stands larger than on a wall, to be read from far above)
      for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getX(k) * wide / 2.8, uv.getY(k) * high / 3.9);
      const side = mesh(geometry, materials[name]);
      side.rotation.y = turn;
      side.position.z = turn ? -0.008 : 0.008;
      sheet.add(side);
    }
    for (const [x, y, w, h] of [[0, 0.03, wide, 0.06], [0, high - 0.03, wide, 0.06], [-wide / 2 + 0.03, high / 2, 0.06, high], [wide / 2 - 0.03, high / 2, 0.06, high]]) {
      sheet.add(mesh(new THREE.BoxGeometry(w, h, 0.028), matter.gilt, x, y, 0, {cast: false}));
    }
    return sheet;
  };
  // a wall of two halves with a crease between them, standing at `far` from the middle
  const wallOf = (far, turn, high, face, back) => {
    const stand = new THREE.Group();
    stand.rotation.y = turn;
    const foot = new THREE.Group();
    foot.position.z = -far;
    const wide = 2 * far * Math.tan(Math.PI / 6) - 0.05;
    const lower = leafSheet(wide, high / 2, face, back);
    const upper = leafSheet(wide, high / 2, face, back);
    upper.position.y = high / 2;
    foot.add(lower, upper);
    stand.add(foot);
    group.add(stand);
    return {foot, upper, stand};
  };
  const rings = [[4.6, 4.4, "bedroom", "white"], [6.0, 5.2, "white", "black"], [7.6, 6.0, "black", "silver"], [9.4, 6.8, "silver", "bedroom"]].map(([far, high, face, back], number) =>
    ({far, high, number, walls: Array.from({length: 6}, (_, k) => wallOf(far, k / 6 * TAU, high, face, back))}));
  // small rooms that stand up out of the flat paper round about
  const pops = Array.from({length: 12}, (_, k) => {
    const turn = (k + 0.5) / 12 * TAU, far = k % 2 ? 13.2 : 11.4;
    const pop = new THREE.Group();
    pop.position.set(Math.sin(turn) * far, 0, Math.cos(turn) * far);
    pop.rotation.y = turn + Math.PI;
    const names = [order[k % 4], order[(k + 1) % 4]];
    const back = leafSheet(2.4, 2.8, ...names);
    back.position.z = -1.1;
    const sides = [-1, 1].map((side) => {
      const hinge = new THREE.Group();
      hinge.position.set(side * 1.2, 0, -1.1);
      const sheet = leafSheet(2.0, 2.8, ...names);
      sheet.position.x = -side * 1.0;
      hinge.add(sheet);
      pop.add(hinge);
      return {hinge, side};
    });
    pop.add(back);
    group.add(pop);
    return {pop, back, sides, delay: (k * 5 % 12) / 12};
  });
  // round about, a great dim paper sky, and candles that stand far out on the floor
  const around = papered(papers.black, 26, 13, {side: THREE.BackSide, color: 0x8890d0, emissive: 0xffffff, emissiveIntensity: 0.12, fog: false});
  around.emissiveMap = around.map;
  group.add(mesh(new THREE.SphereGeometry(48, 48, 32), around, 0, 4, 0, {cast: false, receive: false}));
  const spots = Array.from({length: 16}, (_, k) => [Math.sin(k / 16 * TAU) * (17 + (k % 2) * 3), 2.3 + (k % 3) * 0.5, Math.cos(k / 16 * TAU) * (17 + (k % 2) * 3)]);
  for (const [x, y, z] of spots) group.add(mesh(new THREE.CylinderGeometry(0.11, 0.14, y, 10), matter.wax, x, y / 2, z), mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.14, 20), matter.gilt, x, 0.07, z));
  const candles = buildFlames(spots, 0.85);
  group.add(candles);
  const floor = mesh(new THREE.CircleGeometry(40, 6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: tiled(matter.board.map, 9, 9), roughness: 0.4, color: 0xb59a8c}), 0, -0.02, 0, {cast: false});
  group.add(floor);
  const bed = buildBed(matter);
  bed.position.set(0, 0, -1.6);
  group.add(bed);
  const lamp = buildLampTable(matter);
  lamp.position.set(2.1, 0, -0.9);
  group.add(lamp);
  return {group,
    // `step` runs 0 to 4: each whole number one room has folded away and the next stands
    set(t, step, gather, hit) {
      for (const ring of rings) {
        const rise = ring.number === 0 ? 1 : smooth(0, 0.75, step - ring.number + 0.8);
        const fall = smooth(0.1, 0.95, step - ring.number);
        ring.walls.forEach((wall, k) => {
          const late = k * 0.035;
          const down = smooth(late, 0.8 + late, fall);
          const up = smooth(late, 0.8 + late, rise);
          // it rises from flat, then turns over outwards and lies down, its back to the light
          let angle = -(1 - up) * Math.PI / 2 - down * Math.PI / 2;
          let crease = Math.sin(down * Math.PI) * 1.25 - Math.sin(up * Math.PI) * 0.9 + hit * 0.07 * Math.sin(k * 2.1 + ring.number);
          angle = mix(angle, Math.PI / 2 * 0.98, gather);
          crease = mix(crease, 0.9, gather);
          wall.foot.rotation.x = angle;
          wall.foot.position.y = 0.012 * ring.number;
          wall.upper.rotation.x = crease;
          wall.stand.visible = up > 0.001 || gather > 0;
        });
      }
      for (const {pop, back, sides, delay} of pops) {
        const up = smooth(0, 0.7, step - 0.5 - delay * 2.6) * (1 - gather);
        pop.visible = up > 0.001;
        back.rotation.x = -(1 - up) * Math.PI / 2;
        for (const {hinge, side} of sides) hinge.rotation.set(-(1 - up) * Math.PI / 2, side * (Math.PI / 2 - 0.35 * up), 0, "XYZ");
        pop.scale.setScalar(1 + hit * 0.05);
      }
      lamp.flame.set(t, 0, 0);
      candles.set(t, hit * 0.4, 0);
    },
  };
}

// The small folded house that stays on the bed's cover
export function buildToyHouse(matter, papers) {
  const group = new THREE.Group();
  const wallMaterial = papered(papers.white, 0.6, 0.45), roofMaterial = papered(papers.bedroom, 0.7, 0.5);
  roofMaterial.side = wallMaterial.side = THREE.DoubleSide;
  const half = 0.3, high = 0.3, ridge = 0.55, deep = 0.25;
  const shape = new THREE.Shape([[-half, 0], [half, 0], [half, high], [0, ridge], [-half, high]].map(([x, y]) => new THREE.Vector2(x, y)));
  group.add(mesh(new THREE.ExtrudeGeometry(shape, {depth: deep * 2, bevelEnabled: false}).translate(0, 0, -deep), wallMaterial));
  for (const side of [-1, 1]) {
    const slope = Math.atan2(ridge - high, half);
    const roof = mesh(new THREE.PlaneGeometry(Math.hypot(half, ridge - high) + 0.07, deep * 2 + 0.1).rotateX(-Math.PI / 2), roofMaterial, side * (half / 2 + 0.01), (high + ridge) / 2 + 0.012, 0);
    roof.rotation.z = -side * slope;
    group.add(roof);
    group.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, deep * 2 + 0.1, 6).rotateX(Math.PI / 2), matter.gilt, side * (half + 0.025), high - 0.01, 0));
    const window = mesh(new THREE.CircleGeometry(0.055, 20), new THREE.MeshBasicMaterial({color: 0xffc060}), side * 0.13, 0.17, deep + 0.004, {cast: false});
    group.add(window);
  }
  group.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, deep * 2 + 0.12, 8).rotateX(Math.PI / 2), matter.gilt, 0, ridge + 0.015, 0));
  return group;
}
