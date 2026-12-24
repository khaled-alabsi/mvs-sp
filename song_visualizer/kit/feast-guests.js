// The night's guests, one a view at most: a moth at a candle, a cat asleep in a tureen, a snail on a leaf, a tram that still runs.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TURN = Math.PI * 2;

function add(group, geometry, material, x = 0, y = 0, z = 0, {turnY = 0, turnX = 0, turnZ = 0, scale = null} = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(turnX, turnY, turnZ);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function paint(width, height, draw) {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Fur of short strokes over a base colour with darker bands
function paintFur(base, band, random) {
  const texture = paint(512, 512, (pen, width, height) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, width, height);
    pen.strokeStyle = band;
    pen.lineWidth = 26;
    for (let x = 30; x < width; x += 85) {
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.bezierCurveTo(x + 40, height * 0.3, x - 40, height * 0.6, x + 20, height);
      pen.stroke();
    }
    pen.lineWidth = 2;
    for (let number = 0; number < 9000; number += 1) {
      const [x, y] = [random() * width, random() * height];
      pen.strokeStyle = random() > 0.5 ? "rgba(255,240,220,0.22)" : "rgba(60,30,10,0.18)";
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + 3 + random() * 5, y + 8 + random() * 8);
      pen.stroke();
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function buildMoth(random) {
  const group = new THREE.Group();
  const wingTexture = paint(256, 256, (pen) => {
    const fade = pen.createRadialGradient(20, 128, 10, 20, 128, 240);
    fade.addColorStop(0, "#5a4030");
    fade.addColorStop(0.5, "#c8a878");
    fade.addColorStop(1, "#f4e4c0");
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 256, 256);
    pen.strokeStyle = "rgba(80,50,30,0.7)";
    for (let number = 0; number < 11; number += 1) {
      pen.lineWidth = 2.5;
      pen.beginPath();
      pen.moveTo(0, 128);
      pen.quadraticCurveTo(110, 20 + number * 22, 256, number * 26);
      pen.stroke();
    }
    for (const [x, y, radius] of [[170, 80, 22], [160, 190, 14]]) {
      for (const [share, colour] of [[1, "#3a2418"], [0.66, "#e8a040"], [0.35, "#101018"]]) {
        pen.fillStyle = colour;
        pen.beginPath();
        pen.arc(x, y, radius * share, 0, TURN);
        pen.fill();
      }
    }
  });
  const wingMaterial = new THREE.MeshStandardMaterial({map: wingTexture, side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: wingTexture, emissiveIntensity: 0.25});
  const shapeFor = (list) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    for (const [a, b, c, d] of list) shape.quadraticCurveTo(a, b, c, d);
    const geometry = new THREE.ShapeGeometry(shape, 20);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 2.4, uv.getY(i) / 2.4 + 0.5);
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  };
  const front = shapeFor([[0.6, 1.5, 2.3, 1.6], [2.4, 0.6, 1.4, 0.15], [0.7, -0.05, 0, 0]]);
  const back = shapeFor([[1.3, 0.1, 1.6, -0.7], [1.2, -1.5, 0.5, -1.1], [0.1, -0.7, 0, 0]]);
  const wingList = [1, -1].map((side) => {
    const wing = new THREE.Group();
    add(wing, front, wingMaterial);
    add(wing, back, wingMaterial);
    wing.scale.x = side;
    group.add(wing);
    return {wing, side};
  });
  const fur = new THREE.MeshStandardMaterial({map: paintFur("#8a6a48", "#4a3020", random), roughness: 0.95});
  add(group, new THREE.CapsuleGeometry(0.22, 0.9, 8, 16), fur, 0, 0, 0.3, {turnX: Math.PI / 2});
  add(group, new THREE.SphereGeometry(0.26, 16, 12), fur, 0, 0.03, -0.45);
  for (const side of [-1, 1]) {
    add(group, new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({color: 0x100808, roughness: 0.15}), side * 0.18, 0.1, -0.62);
    const curve = new THREE.CatmullRomCurve3([V(side * 0.1, 0.15, -0.62), V(side * 0.45, 0.45, -1.1), V(side * 0.8, 0.5, -1.35)]);
    add(group, new THREE.TubeGeometry(curve, 12, 0.03, 6), fur);
  }
  group.userData.fly = (t, around, reach) => {
    const way = (at) => V(Math.cos(at * 1.3) * reach, Math.sin(at * 3.1) * 0.6 + Math.sin(at * 0.8) * 0.5, Math.sin(at * 1.3) * reach * 0.7 + Math.sin(at * 2.2) * 0.5).add(around);
    group.position.copy(way(t));
    group.lookAt(way(t - 0.1));
    for (const {wing, side} of wingList) wing.rotation.z = side * (Math.sin(t * 24) * 0.75 + 0.2);
  };
  return group;
}

// A cat asleep, curled round, in a tureen with handles. About 9 across
export function buildCat(random, porcelain, gold) {
  const group = new THREE.Group();
  const outline = [[0, 0], [2.4, 0], [2.2, 0.5], [3.4, 0.9], [4.5, 2], [4.8, 3.2], [4.55, 3.3], [4.2, 2.2], [3.2, 1.3], [0, 1.1]].map(([x, y]) => new THREE.Vector2(x, y));
  add(group, new THREE.LatheGeometry(outline.reverse(), 72), porcelain);
  add(group, new THREE.TorusGeometry(4.68, 0.16, 10, 96), gold, 0, 3.3, 0, {turnX: Math.PI / 2});
  for (const side of [-1, 1]) add(group, new THREE.TorusGeometry(0.9, 0.22, 10, 32), gold, side * 5.3, 2.4, 0);
  const coat = paintFur("#d88a3c", "#9a4c14", random);
  const fur = new THREE.MeshStandardMaterial({map: coat, roughness: 0.95, emissive: 0xffffff, emissiveMap: coat, emissiveIntensity: 0.32});
  const pale = new THREE.MeshStandardMaterial({color: 0xf6e6cc, roughness: 0.95});
  const dark = new THREE.MeshStandardMaterial({color: 0x301408, roughness: 0.7});
  const rose = new THREE.MeshStandardMaterial({color: 0xe8847a, roughness: 0.6});
  const body = new THREE.Group();
  // The curled back, thick at the haunch and thinner towards the neck
  add(body, new THREE.TorusGeometry(2.1, 1.45, 24, 64, Math.PI * 1.55), fur, 0, 0, 0, {turnX: -Math.PI / 2, turnZ: 0.5});
  add(body, new THREE.SphereGeometry(1.95, 40, 28), fur, -1.7, 0.25, -1.0, {scale: [1.1, 0.9, 1]});
  add(body, new THREE.SphereGeometry(1.5, 32, 24), pale, 0.2, -0.3, 0.2, {scale: [1.3, 0.6, 1.1]});
  const head = new THREE.Group();
  add(head, new THREE.SphereGeometry(1.45, 40, 28), fur, 0, 0, 0, {scale: [1.1, 0.95, 1]});
  for (const side of [-1, 1]) {
    add(head, new THREE.ConeGeometry(0.6, 1.1, 24), fur, side * 0.9, 1.25, -0.1, {turnZ: -side * 0.45});
    add(head, new THREE.ConeGeometry(0.33, 0.7, 20), rose, side * 0.88, 1.2, 0.18, {turnZ: -side * 0.45});
    add(head, new THREE.SphereGeometry(0.52, 24, 16), pale, side * 0.36, -0.45, 1.16, {scale: [1, 0.78, 0.8]});
    // Shut eyes: two soft curves
    add(head, new THREE.TorusGeometry(0.33, 0.055, 8, 24, Math.PI * 0.8), dark, side * 0.62, 0.22, 1.34, {turnZ: Math.PI * 1.1, turnY: side * 0.35});
    for (let number = 0; number < 3; number += 1) {
      const curve = new THREE.CatmullRomCurve3([V(side * 0.55, -0.4 - number * 0.1, 1.5), V(side * 1.4, -0.35 - number * 0.22, 1.55), V(side * 2.1, -0.5 - number * 0.33, 1.3)]);
      add(head, new THREE.TubeGeometry(curve, 10, 0.016, 5), pale);
    }
  }
  add(head, new THREE.SphereGeometry(0.17, 16, 12), rose, 0, -0.2, 1.52, {scale: [1.3, 0.85, 0.8]});
  // The head lies on the front of the curl, its chin on its two paws
  head.position.set(0.5, 1.0, 2.7);
  head.rotation.set(0.12, 0.05, -0.2);
  head.scale.setScalar(1.3);
  for (const side of [-1, 1]) add(body, new THREE.CapsuleGeometry(0.42, 0.9, 8, 16), pale, 0.5 + side * 0.85, -0.45, 3.4, {turnX: Math.PI / 2, turnZ: side * 0.3});
  const tail = new THREE.CatmullRomCurve3([V(-2.6, 0, 0.2), V(-2.2, -0.2, 2.6), V(0, -0.2, 3.1), V(1.8, 0.1, 2.7)]);
  add(body, new THREE.TubeGeometry(tail, 40, 0.5, 16), fur);
  const tip = add(body, new THREE.SphereGeometry(0.52, 20, 14), pale, 1.8, 0.1, 2.7);
  body.add(head);
  body.position.y = 3.7;
  group.add(body);
  group.userData.breathe = (t) => {
    const breath = Math.sin(t * 1.9) * 0.5 + 0.5;
    body.scale.set(1 + breath * 0.02, 1 + breath * 0.06, 1 + breath * 0.02);
    head.position.y = 1.0 + breath * 0.07;
    tip.position.y = 0.1 + Math.max(0, Math.sin(t * 0.7)) ** 8 * 0.5;
  };
  return group;
}

export function buildSnail(random) {
  const group = new THREE.Group();
  const shellMap = paint(512, 64, (pen, width, height) => {
    const fade = pen.createLinearGradient(0, 0, width, 0);
    fade.addColorStop(0, "#5a2008");
    fade.addColorStop(1, "#e8a848");
    pen.fillStyle = fade;
    pen.fillRect(0, 0, width, height);
    for (let x = 0; x < width; x += 5 + random() * 12) {
      pen.fillStyle = random() > 0.5 ? "rgba(80,30,5,0.6)" : "rgba(255,225,170,0.45)";
      pen.fillRect(x, 0, 2 + random() * 3, height);
    }
  });
  const shell = new THREE.MeshPhysicalMaterial({map: shellMap, roughness: 0.25, clearcoat: 1});
  const skin = new THREE.MeshPhysicalMaterial({color: 0xc8b878, roughness: 0.35, clearcoat: 0.8, emissive: 0x20200a});
  // The shell: a tube that winds inward and grows thinner
  const turns = 2.7;
  const steps = 220;
  const around = 24;
  const geometry = new THREE.TorusGeometry(1, 1, around, steps);
  const place = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let ring = 0; ring <= around; ring += 1) {
    for (let step = 0; step <= steps; step += 1) {
      const i = ring * (steps + 1) + step;
      const share = step / steps;
      const turn = share * turns * TURN;
      const out = 1.9 * Math.pow(1 - share, 0.9) + 0.06;
      const thick = 0.95 * Math.pow(1 - share, 0.85) + 0.05;
      const angle = ring / around * TURN;
      const reach = out + Math.cos(angle) * thick;
      place.setXYZ(i, Math.cos(turn - 1.8) * reach, Math.sin(turn - 1.8) * reach + 2.3, Math.sin(angle) * thick * 0.85 + share * 0.5);
      uv.setXY(i, share, ring / around);
    }
  }
  geometry.computeVertexNormals();
  shell.side = THREE.DoubleSide;
  add(group, geometry, shell);
  const foot = new THREE.CatmullRomCurve3([V(2.8, 0.2, 0), V(1, 0.45, 0), V(-1.4, 0.45, 0), V(-2.4, 0.9, 0), V(-2.9, 2, 0)]);
  add(group, new THREE.TubeGeometry(foot, 60, 0.45, 16), skin);
  add(group, new THREE.SphereGeometry(0.62, 24, 18), skin, -2.95, 2.1, 0);
  const stalkList = [-1, 1].map((side) => {
    const stalk = new THREE.Group();
    add(stalk, new THREE.CylinderGeometry(0.09, 0.14, 1.3, 10).translate(0, 0.65, 0), skin);
    add(stalk, new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshPhysicalMaterial({color: 0x181008, roughness: 0.1, clearcoat: 1}), 0, 1.35, 0);
    stalk.position.set(-3.1, 2.5, side * 0.3);
    group.add(stalk);
    return {stalk, side};
  });
  group.userData.look = (t) => {
    for (const {stalk, side} of stalkList) stalk.rotation.set(side * (0.35 + Math.sin(t * 1.4 + side) * 0.15), 0, 0.3 + Math.sin(t * 0.9 + side * 2) * 0.25);
  };
  return group;
}

export function buildTram(pantry) {
  const group = new THREE.Group();
  const paintMaterial = new THREE.MeshPhysicalMaterial({color: 0xc81830, roughness: 0.2, clearcoat: 1, emissive: 0x300408});
  const cream = new THREE.MeshPhysicalMaterial({color: 0xfff0d0, roughness: 0.3, clearcoat: 1, emissive: 0x201810});
  const glow = new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 1.45, 0.6)});
  const iron = new THREE.MeshStandardMaterial({color: 0x20242c, roughness: 0.4, metalness: 0.8});
  add(group, new RoundedBoxGeometry(3.8, 0.9, 1.7, 4, 0.3), paintMaterial, 0, 0.95, 0);
  add(group, new RoundedBoxGeometry(3.6, 1.0, 1.55, 4, 0.12), cream, 0, 1.85, 0);
  for (const side of [-1, 1]) {
    for (let number = 0; number < 5; number += 1) add(group, new THREE.PlaneGeometry(0.52, 0.66), glow, -1.34 + number * 0.67, 1.86, side * 0.785, {turnY: side < 0 ? Math.PI : 0});
    add(group, new THREE.PlaneGeometry(1.1, 0.68), glow, side * 1.81, 1.86, 0, {turnY: side * Math.PI / 2});
    add(group, new THREE.SphereGeometry(0.16, 12, 10), glow, side * 1.93, 0.95, 0);
  }
  add(group, new RoundedBoxGeometry(3.9, 0.3, 1.8, 4, 0.14), paintMaterial, 0, 2.48, 0);
  add(group, new RoundedBoxGeometry(2.4, 0.3, 1.1, 4, 0.14), cream, 0, 2.72, 0);
  for (const x of [-1.2, 1.2]) for (const z of [-0.6, 0.6]) add(group, new THREE.CylinderGeometry(0.34, 0.34, 0.16, 20), iron, x, 0.34, z, {turnX: Math.PI / 2});
  add(group, new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), iron, -0.4, 3.35, 0, {turnZ: 0.5});
  return group;
}
