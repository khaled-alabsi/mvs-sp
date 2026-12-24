// The inside of the money machine: a floor of engraved brass plates, columns and lamps, toothed wheels that break, coin
// stacks and price drums that follow the song, price tags on threads, goods in glass, a press, an auction hall and the
// maker's plate. Coins, tags and numbers are of our own design.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

export const hash = (number) => { const value = Math.sin(number * 71.93 + 2.17) * 33781.713; return value - Math.floor(value); };
const canvas = (wide, high) => Object.assign(document.createElement("canvas"), {width: wide, height: high});
const textureOf = (picture, colour = true) => {
  const map = new THREE.CanvasTexture(picture);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  if (colour) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};
export const meshOf = (geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};
export const turned = (points, sides = 32) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const flatParts = (list) => mergeGeometries(list.map((part) => (part.index ? part.toNonIndexed() : part)), false);

// ---------- metals ----------
// scratches, pits and darker oil in patches
const wearMap = (seed) => {
  const picture = canvas(512, 512), pen = picture.getContext("2d");
  pen.fillStyle = "#777"; pen.fillRect(0, 0, 512, 512);
  for (let n = 0; n < 60; n += 1) {
    const x = hash(seed + n) * 512, y = hash(seed + n + 0.3) * 512, r = 20 + hash(seed + n + 0.6) * 70;
    const fade = pen.createRadialGradient(x, y, 0, x, y, r);
    const tone = hash(seed + n + 0.8) > 0.45 ? "255,255,255" : "0,0,0";
    fade.addColorStop(0, `rgba(${tone},0.28)`); fade.addColorStop(1, `rgba(${tone},0)`);
    pen.fillStyle = fade; pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let n = 0; n < 900; n += 1) {
    const x = hash(seed + n + 1) * 512, y = hash(seed + n + 2) * 512, long = 3 + hash(seed + n + 3) * 34, turn = hash(seed + n + 4) * 6.28;
    pen.strokeStyle = hash(seed + n + 5) > 0.5 ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.3)";
    pen.lineWidth = 0.7 + hash(seed + n + 6);
    pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(turn) * long, y + Math.sin(turn) * long); pen.stroke();
  }
  return textureOf(picture, false);
};
export const buildMetals = () => {
  const wear = wearMap(5);
  const metal = (color, roughness, more = {}) => new THREE.MeshStandardMaterial({color, metalness: 0.94, roughness, roughnessMap: wear, envMapIntensity: 1.1, ...more});
  return {
    gold: metal(0xe8b04a, 0.46), brass: metal(0xb98436, 0.56), copper: metal(0xc06a3a, 0.52), steel: metal(0xaab2bc, 0.5),
    dark: metal(0x4a3a24, 0.72), silver: metal(0xd8dce4, 0.36),
    velvet: new THREE.MeshPhysicalMaterial({color: 0x6a0e2a, roughness: 0.92, sheen: 1, sheenColor: new THREE.Color(0xff5a7a), sheenRoughness: 0.45}),
    glass: new THREE.MeshPhysicalMaterial({color: 0xbfe4ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, clearcoat: 1, envMapIntensity: 2.2, side: THREE.DoubleSide}),
    lamp: new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 2.3, 1.1)}),
    blue: new THREE.MeshBasicMaterial({color: new THREE.Color(0.6, 1.5, 2.8)}),
    wear,
  };
};

// ---------- the floor: plates of unlike sizes, engraved, riveted, oiled ----------
const floorMaps = () => {
  const colour = canvas(1024, 1024), bump = canvas(1024, 1024);
  const pen = colour.getContext("2d"), deep = bump.getContext("2d");
  pen.fillStyle = "#7a5824"; pen.fillRect(0, 0, 1024, 1024);
  deep.fillStyle = "#888"; deep.fillRect(0, 0, 1024, 1024);
  let seed = 3;
  const plate = (x, y, w, h, level) => {
    if (level < 3 && (w > 300 || h > 300 || hash(seed += 1) > 0.45) && Math.max(w, h) > 190) {
      const share = 0.32 + hash(seed += 1) * 0.36;
      if (w > h) { plate(x, y, w * share, h, level + 1); plate(x + w * share, y, w * (1 - share), h, level + 1); }
      else { plate(x, y, w, h * share, level + 1); plate(x, y + h * share, w, h * (1 - share), level + 1); }
      return;
    }
    const tone = hash(seed += 1);
    pen.fillStyle = tone < 0.34 ? "#8a6428" : tone < 0.67 ? "#6e4c1e" : "#94702e";
    pen.fillRect(x + 3, y + 3, w - 6, h - 6);
    deep.fillStyle = "#999"; deep.fillRect(x + 3, y + 3, w - 6, h - 6);
    for (const context of [pen, deep]) { context.strokeStyle = context === pen ? "#2e1e08" : "#222"; context.lineWidth = 6; context.strokeRect(x, y, w, h); }
    for (const [rx, ry] of [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]]) {
      pen.fillStyle = "#c29a4c"; pen.beginPath(); pen.arc(rx, ry, 6, 0, 7); pen.fill();
      deep.fillStyle = "#fff"; deep.beginPath(); deep.arc(rx, ry, 6, 0, 7); deep.fill();
    }
    // engraving: rings, scrolls or fine lines
    const kind = Math.floor(hash(seed += 1) * 5);
    for (const context of [pen, deep]) {
      context.strokeStyle = context === pen ? "rgba(50,32,8,0.75)" : "#444";
      context.lineWidth = 2.5;
      const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) * 0.32;
      if (kind === 0) for (let n = 1; n <= 4; n += 1) { context.beginPath(); context.arc(cx, cy, r * n / 4, 0, 7); context.stroke(); }
      else if (kind === 1) for (let n = 0; n < 10; n += 1) { context.beginPath(); context.ellipse(cx, cy, r, r * 0.28, n * Math.PI / 10, 0, 7); context.stroke(); }
      else if (kind === 2) for (let k = 24; k < w - 24; k += 14) { context.beginPath(); context.moveTo(x + k, y + 24); context.lineTo(x + k, y + h - 24); context.stroke(); }
      else if (kind === 3) { context.strokeRect(x + 26, y + 26, w - 52, h - 52); context.strokeRect(x + 36, y + 36, w - 72, h - 72); }
    }
  };
  plate(0, 0, 1024, 1024, 0);
  for (let n = 0; n < 34; n += 1) {
    const x = hash(n + 40) * 1024, y = hash(n + 41) * 1024, r = 14 + hash(n + 42) * 60;
    const fade = pen.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, "rgba(30,18,4,0.55)"); fade.addColorStop(1, "rgba(30,18,4,0)");
    pen.fillStyle = fade; pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return [textureOf(colour), textureOf(bump, false)];
};
export const buildFloor = (metals) => {
  const [map, bumpMap] = floorMaps();
  map.repeat.set(9, 9); bumpMap.repeat.set(9, 9);
  const material = new THREE.MeshStandardMaterial({map, bumpMap, bumpScale: 2.5, metalness: 0.86, roughness: 0.62, roughnessMap: metals.wear, color: 0xffffff});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  // it goes along with the way, a whole tile at a time, so it never ends
  const follow = (z) => { mesh.position.z = Math.floor(z / (600 / 9)) * (600 / 9); };
  return {mesh, follow};
};

// ---------- a coin of our own: a milled rim and a star or a leaf ----------
export const coinFace = (leaf) => {
  const picture = canvas(256, 256), pen = picture.getContext("2d");
  pen.fillStyle = "#b9b9b9"; pen.fillRect(0, 0, 256, 256);
  pen.lineWidth = 14; pen.strokeStyle = "#eee"; pen.beginPath(); pen.arc(128, 128, 112, 0, 7); pen.stroke();
  pen.lineWidth = 3; pen.strokeStyle = "#555"; pen.beginPath(); pen.arc(128, 128, 96, 0, 7); pen.stroke();
  for (let n = 0; n < 48; n += 1) { const a = n / 48 * 6.283; pen.fillStyle = "#666"; pen.beginPath(); pen.arc(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96, 3, 0, 7); pen.fill(); }
  pen.fillStyle = "#f4f4f4"; pen.strokeStyle = "#444"; pen.lineWidth = 4;
  pen.beginPath();
  if (leaf) { pen.moveTo(128, 44); pen.bezierCurveTo(206, 86, 196, 176, 128, 204); pen.bezierCurveTo(60, 176, 50, 86, 128, 44); }
  else for (let n = 0; n < 10; n += 1) { const a = n / 10 * 6.283 - Math.PI / 2, r = n % 2 ? 34 : 76; pen[n ? "lineTo" : "moveTo"](128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
  pen.closePath(); pen.fill(); pen.stroke();
  if (leaf) {
    pen.beginPath(); pen.moveTo(128, 52); pen.lineTo(128, 222); pen.stroke();
    for (let y = 84; y < 190; y += 24) { pen.beginPath(); pen.moveTo(128, y + 18); pen.lineTo(164, y - 4); pen.moveTo(128, y + 18); pen.lineTo(92, y - 4); pen.stroke(); }
  }
  return textureOf(picture);
};
export const coinShape = (radius = 1, thick = 0.24, sides = 28) => new THREE.CylinderGeometry(radius, radius, thick, sides);
export const coinMaterials = (metals, leaf = false) => {
  const face = coinFace(leaf);
  const top = new THREE.MeshStandardMaterial({color: 0xf2bc4e, map: face, bumpMap: face, bumpScale: 3, metalness: 0.93, roughness: 0.4, roughnessMap: metals.wear});
  return [metals.gold, top, top];
};

// ---------- the price tag: thick paper, a hole with a ring, and numbers of our own ----------
export const tagPicture = (seed, blank = false) => {
  const picture = canvas(256, 384), pen = picture.getContext("2d");
  pen.fillStyle = "#efe2c4"; pen.beginPath(); pen.moveTo(64, 0); pen.lineTo(192, 0); pen.lineTo(256, 70); pen.lineTo(256, 384); pen.lineTo(0, 384); pen.lineTo(0, 70); pen.closePath(); pen.fill();
  for (let n = 0; n < 1600; n += 1) { pen.fillStyle = hash(seed + n) > 0.5 ? "rgba(120,90,50,0.18)" : "rgba(255,255,255,0.25)"; pen.fillRect(hash(seed + n + 1) * 256, hash(seed + n + 2) * 384, 3, 2); }
  pen.fillStyle = "#c9962c"; pen.beginPath(); pen.arc(128, 48, 24, 0, 7); pen.fill();
  pen.globalCompositeOperation = "destination-out"; pen.beginPath(); pen.arc(128, 48, 13, 0, 7); pen.fill(); pen.globalCompositeOperation = "source-over";
  if (!blank) {
    pen.strokeStyle = "#8a2a1a"; pen.lineWidth = 5; pen.strokeRect(20, 96, 216, 264);
    pen.fillStyle = "#25160c"; pen.textAlign = "center"; pen.textBaseline = "middle";
    pen.font = "900 116px Arial Black, Arial";
    pen.fillText(String(10 + Math.floor(hash(seed + 7) * 89)), 128, 190);
    pen.font = "900 50px Arial Black, Arial";
    pen.fillStyle = "#8a2a1a";
    pen.fillText(["★★★", "★★", "★"][seed % 3], 128, 286);
    pen.fillRect(48, 322, 160, 8);
  }
  return textureOf(picture);
};

// a tag that is one sheet seen from both sides: from behind, its number is drawn the right way round too
export const readBothWays = (material) => {
  // one pass: drawn in two, the pass for the back would be told it looks at the front
  material.forceSinglePass = true;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", "diffuseColor *= texture2D(map, gl_FrontFacing ? vMapUv : vec2(1.0 - vMapUv.x, vMapUv.y));");
  };
  return material;
};

// ---------- toothed wheels ----------
// a wheel's rim without teeth, with spokes; its teeth are their own pieces, so a blow can strip them
const wheelShape = (radius) => {
  const ring = new THREE.Shape();
  ring.absarc(0, 0, radius, 0, Math.PI * 2, false);
  const holes = 6;
  for (let n = 0; n < holes; n += 1) {
    const from = n / holes * Math.PI * 2 + 0.16, to = (n + 1) / holes * Math.PI * 2 - 0.16;
    const path = new THREE.Path();
    path.absarc(0, 0, radius * 0.78, from, to, false);
    path.absarc(0, 0, radius * 0.3, to - 0.08, from + 0.08, true);
    path.closePath();
    ring.holes.push(path);
  }
  const body = new THREE.ExtrudeGeometry(ring, {depth: 1.6, bevelSize: 0.28, bevelThickness: 0.28, bevelSegments: 2, curveSegments: 48}).translate(0, 0, -0.8);
  const hub = turned([[0, -1.7], [radius * 0.16, -1.6], [radius * 0.19, -0.9], [radius * 0.19, 0.9], [radius * 0.16, 1.6], [0, 1.7]]).rotateX(Math.PI / 2);
  const rims = [radius * 0.82, radius * 0.95].map((r) => new THREE.TorusGeometry(r, 0.16, 8, 90).translate(0, 0, 1.05));
  return flatParts([body, hub, ...rims]);
};
const toothShape = () => {
  const shape = new THREE.Shape([[-0.95, 0], [0.95, 0], [0.52, 1.7], [-0.52, 1.7]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, {depth: 1.2, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 1}).translate(0, 0, -0.6);
};
export const buildWheel = (radius, material) => {
  const group = new THREE.Group(), spin = new THREE.Group();
  group.add(spin);
  spin.add(meshOf(wheelShape(radius), material));
  const count = Math.round(radius * 3), tooth = toothShape();
  const teeth = Array.from({length: count}, (_, n) => {
    const angle = n / count * Math.PI * 2;
    const mesh = meshOf(tooth, material, [Math.cos(angle) * (radius - 0.15), Math.sin(angle) * (radius - 0.15), 0], [0, 0, angle - Math.PI / 2]);
    spin.add(mesh);
    return {mesh, angle, rest: mesh.position.clone(), turn: mesh.rotation.z};
  });
  // `turn`: the angle; `lost`: 0 whole, 1 the blow has struck: a third of the teeth fly and fall, the wheel tips
  const set = (turn, lost = 0, since = 0) => {
    spin.rotation.z = turn;
    teeth.forEach((one, n) => {
      const goes = lost > 0 && hash(n + radius) < 0.42;
      if (!goes) { one.mesh.visible = true; one.mesh.position.copy(one.rest); one.mesh.rotation.z = one.turn; return; }
      const age = Math.min(since, 1.6);
      one.mesh.visible = age < 1.55;                                       // then it lies among the coins, out of sight
      one.mesh.position.set(one.rest.x * (1 + age * 0.5), one.rest.y * (1 + age * 0.3) - age * age * radius * 0.5, age * (4 + hash(n) * 9));
      one.mesh.rotation.z = one.turn + age * (hash(n + 2) - 0.5) * 9;
    });
  };
  return {group, set};
};

// ---------- the price drums: ten numbers and leaves round each ----------
export const buildDrums = (count, metals) => {
  const picture = canvas(2048, 256), pen = picture.getContext("2d");
  pen.fillStyle = "#e9dcb8"; pen.fillRect(0, 0, 2048, 256);
  for (let n = 0; n < 10; n += 1) {
    pen.save();
    pen.translate(n * 204.8 + 102.4, 128);
    pen.rotate(Math.PI / 2);
    pen.fillStyle = "#1e1208"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = "900 170px Arial Black, Arial";
    if (n === 7) {
      pen.fillStyle = "#2c8a3a"; pen.beginPath(); pen.moveTo(0, -96); pen.bezierCurveTo(98, -44, 82, 62, 0, 96); pen.bezierCurveTo(-82, 62, -98, -44, 0, -96); pen.fill();
      pen.strokeStyle = "#e9dcb8"; pen.lineWidth = 8; pen.beginPath(); pen.moveTo(0, -80); pen.lineTo(0, 100); pen.stroke();
    } else pen.fillText(String(n), 0, 8);
    pen.restore();
    pen.fillStyle = "#7a5a20"; pen.fillRect(n * 204.8 - 4, 0, 8, 256);
  }
  const map = textureOf(picture);
  const face = new THREE.MeshStandardMaterial({map, roughness: 0.4, metalness: 0.25, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.14});
  // the cylinder lies along x, its numbers running round it
  const shell = new THREE.CylinderGeometry(3, 3, 3.3, 60, 1, true).rotateZ(Math.PI / 2);
  const cap = turned([[0, 0], [3.0, 0], [3.25, 0.15], [3.25, 0.45], [2.6, 0.6], [0.6, 0.7], [0, 0.95]], 40).rotateZ(Math.PI / 2);
  const group = new THREE.Group();
  const drums = Array.from({length: count}, (_, n) => {
    const drum = new THREE.Group();
    drum.position.x = (n - (count - 1) / 2) * 4.1;
    drum.add(meshOf(shell, face), meshOf(cap, metals.brass, [-1.65, 0, 0]), meshOf(cap, metals.gold, [1.65, 0, 0], [0, Math.PI, 0]));
    group.add(drum);
    return drum;
  });
  // the number at the front is `value` 0 to 10
  const set = (n, value) => { drums[n].rotation.x = (value / 10) * Math.PI * 2 + 0.31; };
  return {group, set};
};

// ---------- soft puffs: mist, cloud, foam, dust and glows ----------
const puffMap = () => {
  const picture = canvas(128, 128), pen = picture.getContext("2d");
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "rgba(255,255,255,0.9)"); fade.addColorStop(0.55, "rgba(255,255,255,0.35)"); fade.addColorStop(1, "rgba(255,255,255,0)");
  pen.fillStyle = fade; pen.fillRect(0, 0, 128, 128);
  return textureOf(picture);
};
export const buildPuffs = (colour, list, {opacity = 1, glow = false} = {}) => {
  const material = new THREE.SpriteMaterial({map: puffMap(), color: colour, transparent: true, opacity, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending});
  const group = new THREE.Group();
  for (const [x, y, z, size] of list) {
    const sprite = new THREE.Sprite(material);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    group.add(sprite);
  }
  group.userData.material = material;
  return group;
};
