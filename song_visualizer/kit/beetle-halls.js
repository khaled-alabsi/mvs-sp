// The six halls of the money machine, each with its own shapes, colour and light: coin rails, the hall of tags, the glass
// store, the press, the auction hall and the roof. Each has two near walls with galleries and what hangs overhead, great
// arches across the way, and a far wall round the eye, so no view ends in a bare horizon.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {hash, meshOf, tagPicture, turned} from "./beetle-machine.js";
import {mix} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WALL = 56, BAY = 30, ARCH = 66;

const canvas = (wide, high) => Object.assign(document.createElement("canvas"), {width: wide, height: high});
const textureOf = (picture) => {
  const map = new THREE.CanvasTexture(picture);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
};
const parts = (list) => mergeGeometries(list.map((part) => (part.index ? part.toNonIndexed() : part)), false);
// a flat gear with its teeth and six spokes, one piece
export const gearShape = (radius, deep = 1.4) => {
  const shape = new THREE.Shape(), count = Math.round(radius * 2.6);
  for (let n = 0; n <= count * 4; n += 1) {
    const a = n / (count * 4) * Math.PI * 2, r = n % 4 === 1 || n % 4 === 2 ? radius * 1.1 : radius * 0.96;
    shape[n ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  for (let n = 0; n < 6; n += 1) {
    const from = n / 6 * Math.PI * 2 + 0.17, to = (n + 1) / 6 * Math.PI * 2 - 0.17, hole = new THREE.Path();
    hole.absarc(0, 0, radius * 0.76, from, to, false);
    hole.absarc(0, 0, radius * 0.3, to - 0.1, from + 0.1, true);
    hole.closePath();
    shape.holes.push(hole);
  }
  return parts([new THREE.ExtrudeGeometry(shape, {depth: deep, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 1, curveSegments: 24}).translate(0, 0, -deep / 2),
    new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, deep * 2, 20).rotateX(Math.PI / 2), new THREE.TorusGeometry(radius * 0.86, radius * 0.025 + 0.08, 6, 48).translate(0, 0, deep / 2 + 0.25)]);
};

// ---------- the far wall round the eye: painted, hazed, different in each hall ----------
const farPicture = (name) => {
  const W = 2048, H = 640, picture = canvas(W, H), pen = picture.getContext("2d");
  const fill = (stops) => { const g = pen.createLinearGradient(0, 0, 0, H); for (const [at, colour] of stops) g.addColorStop(at, colour); pen.fillStyle = g; pen.fillRect(0, 0, W, H); };
  const gear = (x, y, r, colour) => {
    pen.fillStyle = colour; pen.beginPath();
    const count = Math.round(r / 5) + 8;
    for (let n = 0; n <= count * 4; n += 1) { const a = n / (count * 4) * 6.2832, far = n % 4 === 1 || n % 4 === 2 ? r * 1.12 : r; pen.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far); }
    for (let n = 0; n < 6; n += 1) { const a = n / 6 * 6.2832; pen.moveTo(x + Math.cos(a) * r * 0.55 + r * 0.2, y + Math.sin(a) * r * 0.55); pen.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.2, 0, 7, true); }
    pen.fill("evenodd");
  };
  const lamps = (count, seed, colour, top, bottom) => {
    for (let n = 0; n < count; n += 1) {
      const x = hash(seed + n) * W, y = mix(top, bottom, hash(seed + n + 0.5)), r = 3 + hash(seed + n + 0.7) * 7;
      const g = pen.createRadialGradient(x, y, 0, x, y, r * 3);
      g.addColorStop(0, colour); g.addColorStop(1, "rgba(0,0,0,0)");
      pen.fillStyle = g; pen.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    }
  };
  const arch = (x, y, w, h) => { pen.beginPath(); pen.moveTo(x, y + h); pen.lineTo(x, y + w / 2); pen.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); pen.lineTo(x + w, y + h); pen.closePath(); };
  if (name === "rails") {
    fill([[0, "#1c1206"], [0.55, "#5a3a12"], [1, "#2a1a06"]]);
    for (let n = 0; n < 26; n += 1) gear(hash(n) * W, 80 + hash(n + 1) * 420, 34 + hash(n + 2) * 80, n % 2 ? "#8a5a1c" : "#6e4214");
    for (let y = 120; y < H; y += 74) { pen.fillStyle = "#c08a34"; pen.fillRect(0, y, W, 7); for (let x = 0; x < W; x += 34) { pen.fillStyle = "#e0ac4c"; pen.beginPath(); pen.arc(x + (y % 9) * 3, y - 13, 13, 0, 7); pen.fill(); } }
    for (let x = 0; x < W; x += 256) { pen.fillStyle = "#3a2408"; pen.fillRect(x, 0, 34, H); pen.fillStyle = "#b4802c"; pen.fillRect(x + 12, 0, 7, H); }
    lamps(70, 5, "rgba(255,210,120,0.9)", 60, 560);
  } else if (name === "tags") {
    fill([[0, "#10061e"], [0.6, "#4a1c62"], [1, "#220a30"]]);
    for (let x = 0; x < W; x += 23) {
      pen.strokeStyle = "rgba(230,200,255,0.35)"; pen.lineWidth = 1.5;
      const long = 90 + hash(x) * 470;
      pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x, long); pen.stroke();
      pen.fillStyle = `hsl(${268 + hash(x + 1) * 60}, 45%, ${44 + hash(x + 2) * 34}%)`; pen.fillRect(x - 8, long, 16, 27);
      if (hash(x + 3) > 0.4) pen.fillRect(x - 8, long * 0.55, 16, 27);
    }
    for (let x = 0; x < W; x += 512) { pen.fillStyle = "#1c0828"; pen.fillRect(x, 0, 46, H); }
    lamps(50, 9, "rgba(255,140,255,0.8)", 100, 600);
  } else if (name === "store") {
    fill([[0, "#04202c"], [0.6, "#0e5468"], [1, "#06222c"]]);
    for (let x = 0; x < W; x += 256) {
      const g = pen.createLinearGradient(0, 60, 0, H); g.addColorStop(0, "#d8fbff"); g.addColorStop(0.6, "#4ac8d8"); g.addColorStop(1, "#0e4a5c");
      pen.fillStyle = g; arch(x + 30, 60, 196, 520); pen.fill();
      pen.strokeStyle = "#08303c"; pen.lineWidth = 9; arch(x + 30, 60, 196, 520); pen.stroke();
      for (let k = 1; k < 4; k += 1) { pen.beginPath(); pen.moveTo(x + 30 + k * 49, 90); pen.lineTo(x + 30 + k * 49, 580); pen.stroke(); }
      for (let y = 200; y < 560; y += 90) { pen.fillStyle = "#0a3440"; pen.fillRect(x + 20, y, 216, 12); for (let k = 0; k < 6; k += 1) { pen.fillStyle = `hsla(${(x + y + k * 67) % 360}, 80%, 62%, 0.85)`; arch(x + 34 + k * 32, y - 46, 24, 46); pen.fill(); } }
    }
    lamps(40, 13, "rgba(190,255,255,0.9)", 40, 500);
  } else if (name === "press") {
    fill([[0, "#0c0808"], [0.62, "#2c1410"], [1, "#6a2408"]]);
    for (let x = 0; x < W; x += 190) {
      const h = 220 + hash(x) * 300;
      pen.fillStyle = "#1a1416"; pen.fillRect(x, H - h, 120, h);
      pen.fillStyle = "#4a3e40"; pen.fillRect(x + 48, H - h - 130, 24, 130); pen.fillRect(x + 8, H - h, 104, 26);
      for (let y = H - h + 50; y < H - 60; y += 60) { pen.fillStyle = hash(x + y) > 0.5 ? "#ff8a2a" : "#b8340c"; pen.fillRect(x + 16, y, 88, 16); }
    }
    for (let y = 60; y < 300; y += 80) { pen.fillStyle = "#3c3032"; pen.fillRect(0, y, W, 30); pen.fillStyle = "#6a5458"; pen.fillRect(0, y + 4, W, 6); }
    lamps(40, 17, "rgba(255,120,40,0.85)", 300, 630);
  } else if (name === "auction") {
    fill([[0, "#06020a"], [0.6, "#1c0410"], [1, "#0a0208"]]);
    for (let x = 0; x < W; x += 74) { const g = pen.createLinearGradient(x, 0, x + 74, 0); g.addColorStop(0, "#14030a"); g.addColorStop(0.5, "#56081e"); g.addColorStop(1, "#14030a"); pen.fillStyle = g; pen.fillRect(x, 0, 74, H); }
    for (let y = 170; y < 520; y += 150) {
      for (let x = 0; x < W; x += 256) { pen.fillStyle = "#050108"; arch(x + 40, y - 90, 176, 130); pen.fill(); pen.strokeStyle = "#a87826"; pen.lineWidth = 6; pen.stroke(); pen.fillStyle = "#8a5e1c"; pen.fillRect(x + 20, y + 38, 216, 16); for (let k = 0; k < 5; k += 1) { pen.fillStyle = "#3a0614"; arch(x + 52 + k * 31, y - 6, 24, 44); pen.fill(); } }
    }
    lamps(60, 23, "rgba(255,190,110,0.8)", 80, 520);
  } else {
    // the roof: nothing but sky above; below, the machine's town in three rows that fade into haze: pitched roofs with
    // chimneys, water tanks on legs, cranes, wheels and lit windows. A picture pixel is 2.5 times as wide as it is high.
    pen.clearRect(0, 0, W, H);
    const WIDE = 0.41;
    const box = (x, y, w, h) => pen.fillRect(x, y, w, h);
    const row = (seed, count, base, tall, body, roof, windows) => {
      for (let n = 0; n < count; n += 1) {
        const x = (n + hash(seed + n) * 0.6) * W / count, w = (40 + hash(seed + n + 1) * 70) * WIDE * 1.6, h = 30 + hash(seed + n + 2) * tall, top = base - h;
        pen.fillStyle = body; box(x, top, w, H - top);
        pen.fillStyle = roof;
        const shape = Math.floor(hash(seed + n + 3) * 3);
        pen.beginPath();
        if (shape === 0) { pen.moveTo(x - 4, top); pen.lineTo(x + w / 2, top - 30 - hash(seed + n + 4) * 34); pen.lineTo(x + w + 4, top); }
        else if (shape === 1) { pen.moveTo(x - 3, top); pen.lineTo(x - 3, top - 36); pen.lineTo(x + w / 2, top - 8); pen.lineTo(x + w / 2, top - 36); pen.lineTo(x + w + 3, top - 8); pen.lineTo(x + w + 3, top); }
        else { pen.moveTo(x - 4, top); pen.quadraticCurveTo(x + w / 2, top - 62, x + w + 4, top); }
        pen.fill();
        pen.fillStyle = body;
        for (let k = 0; k < 2; k += 1) if (hash(seed + n + 5 + k) > 0.4) { const cx = x + w * (0.18 + k * 0.55); box(cx, top - 46, 7, 48); box(cx - 2, top - 50, 11, 6); }
        if (hash(seed + n + 8) > 0.82) {
          const tx = x + w * 0.5;
          box(tx - 14, top - 62, 2.5, 62); box(tx + 12, top - 62, 2.5, 62); box(tx - 17, top - 96, 34, 40);
          pen.beginPath(); pen.moveTo(tx - 20, top - 96); pen.lineTo(tx, top - 114); pen.lineTo(tx + 20, top - 96); pen.fill();
        }
        if (windows) for (let wy = top + 12; wy < H - 40; wy += 26) for (let wx = x + 6; wx < x + w - 9; wx += 13) {
          if (hash(seed + wx + wy) < 0.55) continue;
          pen.fillStyle = hash(wx + wy) > 0.5 ? "#ffd27a" : "#ffeab0"; box(wx, wy, 6, 13);
        }
        if (hash(seed + n + 9) > 0.86) { pen.save(); pen.translate(x + w / 2, top - 26); pen.scale(WIDE, 1); gear(0, 0, 34, body); pen.restore(); }
      }
    };
    const crane = (x, top, way, colour) => {
      pen.strokeStyle = colour; pen.lineWidth = 3;
      pen.fillStyle = colour; box(x - 3, top, 3, H - top); box(x + 6, top, 3, H - top);
      pen.beginPath();
      for (let y = top; y < H - 80; y += 22) { pen.moveTo(x - 2, y); pen.lineTo(x + 7, y + 22); pen.moveTo(x + 7, y); pen.lineTo(x - 2, y + 22); }
      pen.moveTo(x - way * 40, top); pen.lineTo(x + way * 110, top); pen.moveTo(x + 3, top - 46); pen.lineTo(x + way * 108, top); pen.moveTo(x + 3, top - 46); pen.lineTo(x - way * 38, top);
      pen.moveTo(x + 3, top - 46); pen.lineTo(x + 3, top); pen.moveTo(x + way * 80, top); pen.lineTo(x + way * 80, top + 76); pen.stroke();
      box(x + way * 80 - 6, top + 76, 12, 14); box(x - way * 40 - 8, top, 16, 22);
    };
    // haze lies over what is already painted and leaves the sky clear
    const hazed = (from, alpha) => {
      pen.globalCompositeOperation = "source-atop";
      const g = pen.createLinearGradient(0, from, 0, H);
      g.addColorStop(0, `rgba(214,206,220,${alpha * 0.5})`); g.addColorStop(1, `rgba(236,214,196,${alpha})`);
      pen.fillStyle = g; box(0, 0, W, H);
      pen.globalCompositeOperation = "source-over";
    };
    for (let n = 0; n < 9; n += 1) crane((n + hash(n + 80)) * W / 9, 150 + hash(n + 81) * 150, n % 2 ? 1 : -1, "#8a6c78");
    row(300, 46, H - 170, 190, "#97808e", "#877080", false);
    hazed(150, 0.55);
    row(400, 40, H - 130, 150, "#8a6660", "#6e4a50", true);
    hazed(220, 0.3);
    row(500, 34, H - 70, 100, "#6c4a42", "#4c2c34", true);
    hazed(380, 0.12);
  }
  if (name !== "roof") { const g = pen.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(0,0,0,0.5)"); g.addColorStop(0.4, "rgba(0,0,0,0)"); pen.fillStyle = g; pen.fillRect(0, 0, W, H); }
  return picture;
};
const HAZE = {rails: 0x6a4416, tags: 0x3a1850, store: 0x0c4658, press: 0x3a1408, auction: 0x12040c, roof: 0x9ab0cc};
export const buildFar = (name) => {
  const map = textureOf(farPicture(name));
  map.repeat.set(2, 1);
  const material = new THREE.MeshBasicMaterial({map, side: THREE.BackSide, fog: false, transparent: name === "roof", alphaTest: name === "roof" ? 0.4 : 0, depthWrite: name !== "roof", color: name === "roof" ? 0xdddddd : 0xc8c8c8});
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(175, 175, name === "roof" ? 70 : 130, 96, 1, true).translate(0, (name === "roof" ? 70 : 130) / 2 - 4, 0), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
};
export const HALL_HAZE = HAZE;

// ---------- the near architecture ----------
// {group, screens: [{thing, z}], update(t, {turn, beat, beatAt, bands, broken, eyeZ})}
export function buildHall(name, metals, from, to) {
  const group = new THREE.Group(), movers = [], screens = [], overhead = [];
  const bays = Math.ceil((to - from) / BAY);
  const stone = (color, roughness = 0.6, more = {}) => new THREE.MeshStandardMaterial({color, metalness: 0.8, roughness, roughnessMap: metals.wear, ...more});
  const glow = (r, g, b) => new THREE.MeshBasicMaterial({color: new THREE.Color(r, g, b)});
  const one = new THREE.Object3D();
  // many of one shape: `list` of [x, y, z, turnY, scale, turnX, turnZ]; `move(t, state, place, n)` changes a place each frame
  const many = (geometry, material, list, move = null, shadow = false) => {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    const set = (place, n) => {
      one.position.set(place[0], place[1], place[2]);
      one.rotation.set(place[5] ?? 0, place[3] ?? 0, place[6] ?? 0);
      one.scale.setScalar(place[4] ?? 1);
      one.updateMatrix();
      mesh.setMatrixAt(n, one.matrix);
    };
    list.forEach(set);
    group.add(mesh);
    if (move) movers.push((t, state) => { list.forEach((place, n) => set(move(t, state, place.slice(), n), n)); mesh.instanceMatrix.needsUpdate = true; });
    return mesh;
  };
  // places along both walls: `per` in each bay
  const along = (per, make) => {
    const list = [];
    for (let bay = 0; bay < bays; bay += 1) for (const side of [-1, 1]) for (let k = 0; k < per; k += 1) list.push(make(side, from + bay * BAY, k, bay * 100 + side * 7 + k));
    return list;
  };
  const faceIn = (side) => -side * Math.PI / 2;

  const wallTone = {rails: 0x5a3c14, tags: 0x2c1440, store: 0x0c3c48, press: 0x241c1e, auction: 0x26040e, roof: 0x7a5c40}[name];
  const high = name === "roof" ? 3 : 46;
  many(new THREE.BoxGeometry(1.6, high, BAY), stone(wallTone, 0.72), along(1, (side, z) => [side * (WALL + 3), high / 2, z + BAY / 2]));
  if (name !== "roof") {
    // galleries with posts and a rail, two floors of them, and the roof's beams, chains and shafts overhead
    const trim = {rails: metals.gold, tags: metals.copper, store: metals.steel, press: metals.dark, auction: metals.gold}[name];
    many(parts([new THREE.BoxGeometry(5, 0.9, BAY), new THREE.BoxGeometry(0.4, 0.4, BAY).translate(-2.2, 3, 0), ...[-12, -6, 0, 6, 12].map((z) => new THREE.CylinderGeometry(0.28, 0.4, 3, 8).translate(-2.2, 1.5, z))]),
      trim, along(2, (side, z, k) => [side * WALL, 17 + k * 17, z + BAY / 2, side > 0 ? 0 : Math.PI]));
    many(turned([[2.2, 0], [2.2, 1.4], [1.3, 2.4], [1, 24], [1.2, 44], [2.3, 46]], 16), trim, along(1, (side, z) => [side * (WALL - 2.5), 0, z]), null, true);
    overhead.push(many(new THREE.BoxGeometry((WALL + 3) * 2, 1.6, 2.4), stone(wallTone, 0.6), Array.from({length: bays}, (_, n) => [0, 47, from + n * BAY])));
    overhead.push(many(parts([new THREE.CylinderGeometry(0.7, 0.7, BAY, 12).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.95, 0.25, 8, 16).translate(0, 0, 8)]), metals.brass,
      along(2, (side, z, k) => [side * (14 + k * 19), 45, z + BAY / 2])));
    overhead.push(many(gearShape(5, 1.2), trim, along(1, (side, z, k, seed) => [side * (8 + hash(seed) * 24), 40 - hash(seed + 1) * 5, z + hash(seed + 2) * BAY, 0, 0.5 + hash(seed + 3) * 0.6, 0, hash(seed)]),
      (t, state, place, n) => { place[6] += state.turn * (n % 2 ? 1.4 : -1.1); return place; }));
    const links = [];
    for (let bay = 0; bay < bays; bay += 1) for (let k = 0; k < 4; k += 1) {
      const x = (hash(bay * 9 + k) - 0.5) * 80, z = from + bay * BAY + hash(bay + k * 3) * BAY, long = 8 + hash(bay * 5 + k) * 12;
      for (let n = 0; n * 1.1 < long; n += 1) links.push([x, 46 - n * 1.1, z, n % 2 ? Math.PI / 2 : 0, 1]);
    }
    overhead.push(many(new THREE.TorusGeometry(0.62, 0.17, 6, 14), metals.steel, links));
  }

  if (name === "rails") {
    // six coin rails up each wall with coins running on them, great sorting wheels, pipes
    many(new THREE.BoxGeometry(0.5, 0.45, BAY), metals.steel, along(6, (side, z, k) => [side * (WALL - 0.6), 5 + k * 7, z + BAY / 2]));
    const coin = new THREE.CylinderGeometry(1.5, 1.5, 0.4, 20).rotateZ(Math.PI / 2);
    many(coin, metals.gold, along(30, (side, z, k) => [side * (WALL - 0.6), 6.7 + Math.floor(k / 5) * 7, z + (k % 5) * 6]),
      (t, state, place, n) => { place[2] += ((state.turn * 9 * (Math.floor(n / 5) % 2 ? 1 : -1)) % 6 + 6) % 6; place[5] = state.turn * 6; return place; });
    [metals.copper, metals.brass].forEach((metal, m) => many(gearShape(9), metal, along(1, (side, z, k, seed) => [side * (WALL - 3 - m), 8 + hash(seed + m) * 30, z + 6 + m * 15, faceIn(side), 0.55 + hash(seed + m + 1) * 0.6]),
      (t, state, place, n) => { place[6] = state.turn * (n % 2 ? 1 : -1) * (m ? 1.5 : 1) + state.beat * 0.1; return place; }, true));
  } else if (name === "tags") {
    // curtains of tags on rods up each wall, and slim copper columns with violet lamps
    const tag = parts([new THREE.PlaneGeometry(2.6, 3.9).translate(0, -1.95, 0.01), new THREE.PlaneGeometry(2.6, 3.9).translate(0, -1.95, 0.01).rotateY(Math.PI)]);
    many(new THREE.BoxGeometry(0.3, 0.3, BAY), metals.copper, along(8, (side, z, k) => [side * (WALL - 1 - (k % 2) * 3), 8 + k * 5, z + BAY / 2]));
    [0, 1, 2].forEach((m) => {
      const material = new THREE.MeshStandardMaterial({map: tagPicture(m * 5 + 3), transparent: true, alphaTest: 0.5, roughness: 0.8, emissive: 0x2a1a34});
      many(tag, material, along(24, (side, z, k, seed) => {
        const row = Math.floor(k / 3);
        return [side * (WALL - 1 - (row % 2) * 3), 8 + row * 5 - hash(seed + m) * 1.2, z + (k % 3) * 9.6 + m * 3.2, faceIn(side), 0.75 + hash(seed + m * 3) * 0.3];
      }), (t, state, place, n) => { place[6] = Math.sin(t * 1.7 + n) * 0.1 + Math.sin(n * 7.3 + state.beatAt) * state.beat * 0.3; return place; });
    });
    many(new THREE.CylinderGeometry(0.5, 0.7, 46, 10), metals.copper, along(3, (side, z, k) => [side * (WALL - 9), 23, z + k * 10]));
    many(new THREE.SphereGeometry(1.1, 16, 10), glow(2.2, 0.7, 3), along(2, (side, z, k) => [side * (WALL - 9), 12 + k * 20, z + 5 + k * 9]));
    many(new THREE.CylinderGeometry(0.06, 0.06, 16, 4), metals.silver, Array.from({length: bays * 26}, (_, n) => [(hash(n) - 0.5) * 92, 38, from + hash(n + 1) * (to - from)]));
    many(tag, new THREE.MeshStandardMaterial({map: tagPicture(8), transparent: true, alphaTest: 0.5, roughness: 0.8, emissive: 0x2a1a34}),
      Array.from({length: bays * 26}, (_, n) => [(hash(n) - 0.5) * 92, 30, from + hash(n + 1) * (to - from), hash(n + 2) * 3, 0.9]),
      (t, state, place, n) => { place[3] += Math.sin(t * 0.8 + n) * 0.8; return place; });
  } else if (name === "store") {
    // tall iron arches full of bright glass, shelves of vessels with coloured light in them
    const pane = new THREE.MeshBasicMaterial({color: new THREE.Color(0.32, 0.95, 1.05)});
    const window = new THREE.Shape();
    window.moveTo(-9, 0); window.lineTo(9, 0); window.lineTo(9, 30); window.absarc(0, 30, 9, 0, Math.PI, false); window.closePath();
    many(new THREE.ShapeGeometry(window, 24), pane, along(1, (side, z) => [side * (WALL + 2), 3, z + BAY / 2, faceIn(side)]));
    many(parts([new THREE.TorusGeometry(9, 0.7, 8, 40, Math.PI).translate(0, 30, 0), ...[-9, -4.5, 0, 4.5, 9].map((x) => new THREE.BoxGeometry(x % 9 ? 0.3 : 1, 30, 0.6).translate(x, 15, 0)),
      ...[10, 20, 30].map((y) => new THREE.BoxGeometry(18, 0.4, 0.6).translate(0, y, 0)), ...[0.5, 1.05, 1.57, 2.09, 2.64].map((a) => new THREE.BoxGeometry(9, 0.3, 0.5).translate(4.5, 0, 0).rotateZ(a).translate(0, 30, 0))]),
      metals.dark, along(1, (side, z) => [side * (WALL + 1.6), 3, z + BAY / 2, faceIn(side)]));
    many(new THREE.BoxGeometry(4, 0.5, BAY), metals.brass, along(3, (side, z, k) => [side * (WALL - 3), 6 + k * 9, z + BAY / 2]));
    const jar = turned([[0, 0], [1.5, 0.1], [1.8, 1.2], [1.8, 3], [1, 4], [0.6, 4.4], [0.6, 5]], 16);
    many(jar, metals.glass, along(18, (side, z, k) => [side * (WALL - 3), 6.3 + (k % 3) * 9, z + Math.floor(k / 3) * 5 + 2]));
    [[2.4, 0.6, 1.2], [0.5, 2.2, 1.4], [0.7, 1.2, 2.8], [2.6, 1.8, 0.4]].forEach((colour, m) => many(new THREE.SphereGeometry(0.8, 12, 8), glow(...colour),
      along(5, (side, z, k, seed) => [side * (WALL - 3), 7.8 + Math.floor(hash(seed + m * 9) * 3) * 9, z + Math.floor(hash(seed + m) * 6) * 5 + 2, 0, 0.6 + hash(seed + m * 2) * 0.5]),
      (t, state, place, n) => { place[4] *= 0.85 + (state.bands[m * 2] ?? 0) * 0.5; return place; }));
  } else if (name === "press") {
    // iron blocks, fat pipes, pistons that pound with the beat, furnace slots
    many(parts([new THREE.BoxGeometry(5, 30, 11), new THREE.BoxGeometry(6.4, 3, 12.6).translate(0, 16, 0), new THREE.BoxGeometry(6.4, 2, 12.6).translate(0, -14, 0)]), stone(0x2a2628, 0.55),
      along(1, (side, z) => [side * (WALL - 1.5), 15, z + 9]), null, true);
    many(new THREE.BoxGeometry(0.4, 1.4, 8), glow(3.2, 0.9, 0.15), along(5, (side, z, k) => [side * (WALL - 4.2), 5 + k * 4.4, z + 9]));
    many(parts([new THREE.CylinderGeometry(2.4, 2.4, BAY, 20).rotateX(Math.PI / 2), new THREE.TorusGeometry(2.6, 0.5, 8, 24).translate(0, 0, -9), new THREE.TorusGeometry(2.6, 0.5, 8, 24).translate(0, 0, 9)]), stone(0x6a5a54, 0.4),
      along(2, (side, z, k) => [side * (WALL - 4 - k * 5), 34 + k * 6, z + BAY / 2]), null, true);
    many(turned([[0, 0], [3.4, 0], [3.6, 1.4], [1.4, 2.4], [1.4, 15], [0, 15]], 20), metals.steel, along(1, (side, z) => [side * (WALL - 6), 14, z + 23]),
      (t, state, place, n) => { place[1] -= (state.beatAt + n) % 3 === 0 ? state.beat * 9 : 0; return place; }, true);
    many(turned([[0, 0], [4.4, 0], [4.4, 3], [3.4, 4], [0, 4]], 20), metals.brass, along(1, (side, z) => [side * (WALL - 6), 0, z + 23]), null, true);
    many(new THREE.CylinderGeometry(1.1, 1.1, 46, 12), stone(0x4a3c38, 0.5), along(2, (side, z, k) => [side * (WALL + 1), 23, z + 17 + k * 11]));
  } else if (name === "auction") {
    // velvet drapes, boxes with gilded fronts and little seats, candle lamps
    const drape = new THREE.PlaneGeometry(BAY, 46, 120, 1), spot = drape.attributes.position;
    for (let n = 0; n < spot.count; n += 1) spot.setZ(n, Math.sin(spot.getX(n) * 2.1) * 0.9 + Math.sin(spot.getX(n) * 0.8) * 0.5);
    drape.computeVertexNormals();
    many(drape, new THREE.MeshPhysicalMaterial({color: 0x5a0a20, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0xff4a6a), side: THREE.DoubleSide}), along(1, (side, z) => [side * (WALL - 0.5), 23, z + BAY / 2, faceIn(side)]));
    const front = parts([new THREE.TorusGeometry(6, 0.55, 8, 32, Math.PI).translate(0, 5, 0), new THREE.CylinderGeometry(6.6, 6, 2, 32, 1, false, 0, Math.PI).rotateY(-Math.PI / 2), new THREE.CylinderGeometry(0.5, 0.5, 6, 10).translate(-6, 2.6, 0), new THREE.CylinderGeometry(0.5, 0.5, 6, 10).translate(6, 2.6, 0)]);
    many(front, metals.gold, along(2, (side, z, k) => [side * (WALL - 3), 10 + k * 15, z + BAY / 2, faceIn(side)]));
    many(new THREE.SphereGeometry(0.55, 12, 8), glow(3, 1.8, 0.7), along(4, (side, z, k) => [side * (WALL - 4), 9 + (k % 2) * 15, z + 6 + Math.floor(k / 2) * 18]));
  } else {
    // behind the parapet, houses of unlike heights with pitched roofs, chimneys and lit windows; water tanks and cranes
    const paint = (color, more = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.85, ...more});
    const HOUSES = [[9, 0x8a4a38], [14, 0xa86a48], [19, 0x6a4a5a]];
    const slot = (side, z, k, seed) => [side * (WALL + 9 + hash(seed) * 9), 0, z + k * 10 + 5];
    const all = along(3, slot);
    HOUSES.forEach(([tall, colour], m) => {
      const list = all.filter((place, n) => Math.floor(hash(n + 41) * 3) === m);
      many(new THREE.BoxGeometry(8, tall, 8.6).translate(0, tall / 2, 0), paint(colour), list);
      many(parts([new THREE.CylinderGeometry(5.6, 5.6, 9.4, 3).rotateX(Math.PI / 2).rotateY(Math.PI).rotateZ(Math.PI).scale(1, 0.75, 1).translate(0, tall + 2.1, 0),
        new THREE.BoxGeometry(1.3, 5, 1.3).translate(2, tall + 4, 2.4), new THREE.BoxGeometry(1.8, 0.5, 1.8).translate(2, tall + 6.6, 2.4)]), paint(0x3a2a3a), list);
      const windows = [];
      for (let y = 4.5; y < tall - 1; y += 4) for (const z of [-2.6, 0, 2.6]) for (const x of [-4.06, 4.06]) if (hash(y * 7 + z * 3 + x + m * 11) > 0.35) windows.push(new THREE.PlaneGeometry(1.3, 2).rotateY(x > 0 ? Math.PI / 2 : -Math.PI / 2).translate(x, y, z));
      many(parts(windows), glow(2.2, 1.5, 0.6), list);
    });
    const few = along(1, (side, z, k, seed) => [side * (WALL + 7), 0, z + hash(seed + 5) * BAY]);
    many(parts([new THREE.CylinderGeometry(3.4, 3.4, 6, 20).translate(0, 18, 0), new THREE.ConeGeometry(3.9, 2.6, 20).translate(0, 22.3, 0),
      ...[-2.2, 2.2].flatMap((x) => [-2.2, 2.2].map((z) => new THREE.CylinderGeometry(0.22, 0.3, 15, 6).translate(x, 7.5, z))), new THREE.TorusGeometry(3.45, 0.16, 6, 32).rotateX(Math.PI / 2).translate(0, 18, 0)]),
      paint(0x7a5a48, {metalness: 0.5}), few.filter((place, n) => n % 4 === 1));
    many(parts([new THREE.BoxGeometry(0.9, 34, 0.9).translate(0, 17, 0), new THREE.BoxGeometry(0.6, 0.6, 24).translate(0, 34, 7), new THREE.BoxGeometry(0.2, 9, 0.2).translate(0, 29.5, 16),
      new THREE.BoxGeometry(1.6, 1.6, 1.6).translate(0, 24.5, 16), new THREE.BoxGeometry(2.2, 2.2, 3).translate(0, 33, -5),
      ...Array.from({length: 11}, (_, n) => new THREE.BoxGeometry(0.2, 0.2, 3.3).rotateX(n % 2 ? 0.75 : -0.75).translate(0, 2 + n * 3, 0))]),
      paint(0xc8902a, {metalness: 0.6, roughness: 0.45}), few.filter((place, n) => n % 6 === 3).map((place, n) => [place[0] * 1.08, 0, place[2], (n % 3) - 1]));
    // the roof: a parapet of half wheels, broken glass ribs over the way, far wheels turning against the sky
    many(gearShape(7, 1.8), metals.brass, along(3, (side, z, k) => [side * (WALL + 1), 9, z + k * 10, faceIn(side), 0.75]),
      (t, state, place, n) => { place[6] = state.turn * (n % 2 ? 0.6 : -0.6); return place; }, true);
    many(parts([new THREE.TorusGeometry(WALL, 0.55, 8, 40, Math.PI * 0.36), new THREE.TorusGeometry(WALL, 0.55, 8, 20, Math.PI * 0.2).rotateZ(Math.PI * 0.64)]).scale(1, 0.85, 1), metals.gold,
      Array.from({length: bays}, (_, n) => [0, 0, from + n * BAY, n % 2 ? Math.PI : 0]));
    many(gearShape(22, 2.4), metals.copper, along(1, (side, z, k, seed) => [side * (92 + hash(seed) * 30), 10 + hash(seed + 1) * 34, z + hash(seed + 2) * BAY, faceIn(side), 0.6 + hash(seed + 3) * 0.7]),
      (t, state, place, n) => { place[6] = state.turn * (n % 2 ? 0.25 : -0.25); return place; });
  }

  // great arches across the way: two piers, a flat vault and a wheel at its crown
  if (name !== "roof") {
    const pier = turned([[3.6, 0], [3.6, 2.4], [2.4, 3.6], [2, 26], [2.6, 36], [3.8, 38]], 20);
    for (let z = from + 24; z < to; z += ARCH) {
      const arch = new THREE.Group();
      const metal = {rails: metals.brass, tags: metals.copper, store: metals.steel, press: metals.dark, auction: metals.gold}[name];
      arch.add(meshOf(pier, metal, [-46, 0, z]), meshOf(pier, metal, [46, 0, z]), meshOf(new THREE.TorusGeometry(46, 1.7, 10, 72, Math.PI).scale(1, 0.28, 1), metal, [0, 38, z]),
        meshOf(new THREE.TorusGeometry(46, 0.7, 8, 72, Math.PI).scale(1, 0.18, 1), metals.gold, [0, 37, z]), meshOf(gearShape(6), metals.gold, [0, 48, z]), meshOf(new THREE.BoxGeometry(98, 1.2, 2), metal, [0, 37.6, z]));
      group.add(arch);
      screens.push({thing: arch, z});
    }
  }
  // `state.clear`: the flood rides as high as the ceiling, so what hangs there is taken away
  return {group, screens, update: (t, state) => { for (const mesh of overhead) mesh.visible = !state.clear; for (const move of movers) move(t, state); }};
}
