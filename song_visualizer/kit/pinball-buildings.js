// The houses of the pinball city: ten kinds, each with its own roof, ledges and street floor. Fire stairs, roof tanks, bay windows, balconies,
// shops with awnings and signs, warehouses with arched doors. Most windows are dark glass; behind the lit ones stand curtains, blinds and lamps.
// On the towers at the table's edge a part of the windows lights up floor by floor with the song: the second equalizer.
import * as THREE from "three";
import {bar, buildBin, can, lathe, letters, matte, metal, picture, place} from "./pinball-shapes.js";

const SHOPS = ["MOZZLE", "PIPWICK", "KRILLO", "VEZZIN", "HUMMOK", "TWIRBLE", "GLIMBY", "DAZZUM"];   // made up, none of them a firm
const WARM = [1.0, 0.62, 0.28];

// Eight things seen behind a window: curtains, a blind, a lamp, a plant and the like
function paintRooms() {
  return picture(256, 192, (pen) => {
    for (let number = 0; number < 8; number += 1) {
      const [x, y] = [(number % 4) * 64, Math.floor(number / 4) * 96];
      const glow = pen.createRadialGradient(x + 32, y + 30, 2, x + 32, y + 40, 70);
      glow.addColorStop(0, "#fff4d8"); glow.addColorStop(1, "#7a4a2a");
      pen.fillStyle = glow; pen.fillRect(x, y, 64, 96);
      pen.fillStyle = ["#a02c40", "#2c6a78", "#c89a50", "#6a3a78"][number % 4];
      if (number === 0 || number === 5) { for (const side of [0, 1]) { pen.beginPath(); pen.moveTo(x + side * 64, y); pen.lineTo(x + 20 + side * 24, y); pen.quadraticCurveTo(x + 6 + side * 52, y + 50, x + 14 + side * 36, y + 96); pen.lineTo(x + side * 64, y + 96); pen.fill(); } }
      if (number === 1) { for (let row = 0; row < 8; row += 1) pen.fillRect(x, y + row * 7, 64, 4); }
      if (number === 2 || number === 7) { pen.fillStyle = "#fffbe8"; pen.beginPath(); pen.moveTo(x + 22, y + 38); pen.lineTo(x + 42, y + 38); pen.lineTo(x + 50, y + 56); pen.lineTo(x + 14, y + 56); pen.fill(); pen.fillStyle = "#3a1c10"; pen.fillRect(x + 30, y + 56, 4, 40); }
      if (number === 3) { pen.fillStyle = "#1c3a1c"; for (let leaf = 0; leaf < 16; leaf += 1) { pen.beginPath(); pen.ellipse(x + 40 + Math.cos(leaf) * 12, y + 66 + Math.sin(leaf * 2.3) * 14, 7, 3, leaf, 0, 7); pen.fill(); } pen.fillRect(x + 32, y + 78, 16, 18); }
      if (number === 4) { for (let row = 1; row < 4; row += 1) { pen.fillStyle = "#4a2414"; pen.fillRect(x + 4, y + row * 24, 56, 3); for (let jar = 0; jar < 6; jar += 1) { pen.fillStyle = ["#8a3a2a", "#c8a048", "#3a6a70"][(jar + row) % 3]; pen.fillRect(x + 6 + jar * 9, y + row * 24 - 12 - (jar % 3) * 2, 6, 12 + (jar % 3) * 2); } } }
      if (number === 6) { pen.fillStyle = "rgba(60,20,30,0.75)"; pen.fillRect(x, y, 64, 42); }
      pen.fillStyle = "#1a1018"; pen.fillRect(x + 30, y, 3, 96); pen.fillRect(x, y + 46, 64, 3);
      pen.lineWidth = 5; pen.strokeStyle = "#241620"; pen.strokeRect(x + 1, y + 1, 62, 94);
    }
  });
}

function paintShopSigns() {
  return picture(1024, 512, (pen) => {
    SHOPS.forEach((word, number) => {
      const y = number * 64;
      pen.fillStyle = ["#7a1030", "#0c3a4a", "#3a0c52", "#122a6a"][number % 4]; pen.fillRect(0, y, 1024, 64);
      pen.strokeStyle = "#f0c878"; pen.lineWidth = 4; pen.strokeRect(6, y + 6, 1012, 52);
      letters(pen, word.split("").join(" "), 512, y + 35, 46, 960, {colour: "#ffe9b0"});
    });
  });
}

function paintStripes() {
  return picture(128, 16, (pen) => { for (let number = 0; number < 8; number += 1) { pen.fillStyle = number % 2 ? "#f0e4cc" : "#ffffff"; pen.fillRect(number * 16, 0, 16, 16); if (!(number % 2)) { pen.fillStyle = "#8a8a8a"; pen.fillRect(number * 16, 0, 16, 16); } } });
}

function paintBrick() {
  return picture(256, 256, (pen) => {
    pen.fillStyle = "#b8b0b0"; pen.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 24; row += 1) for (let number = -1; number < 9; number += 1) {
      const tone = 190 + Math.floor((Math.abs(Math.sin(row * 37 + number * 91) * 977) % 1) * 62);
      pen.fillStyle = `rgb(${tone},${tone - 6},${tone - 10})`;
      pen.fillRect(number * 32 + (row % 2) * 16 + 1, row * 10.67 + 1, 30, 9);
    }
  }, {isRepeated: true});
}

// What the kinds are made with. `window` notes each pane, everything else goes into the bin of its paint
function buildMaker(paints, random) {
  const bin = buildBin();
  const panes = [];
  const signs = [];
  const block = (paint, width, height, depth, x, y, z, turn = 0) => {
    const shape = new THREE.BoxGeometry(width, height, depth);
    const uv = shape.attributes.uv;
    const sizes = [[depth, height], [depth, height], [width, depth], [width, depth], [width, height], [width, height]];
    for (let index = 0; index < uv.count; index += 1) { const [u, v] = sizes[Math.floor(index / 4)]; uv.setXY(index, uv.getX(index) * u / 3, uv.getY(index) * v / 3); }
    bin.add(shape, paints[paint], {x, y, z, ry: turn});
  };
  const pane = (x, y, z, turn, width, height, {shop = false, frame = true} = {}) => {
    panes.push({x, y, z, turn, width, height, pick: shop ? 0.01 : random(), room: shop ? 4 : Math.floor(random() * 8)});
    if (!frame) return;
    const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
    block("trim", width + 0.22, 0.1, 0.22, x + dx * 0.04, y - height / 2 - 0.05, z + dz * 0.04, turn);
    block("trim", width + 0.16, 0.14, 0.14, x + dx * 0.02, y + height / 2 + 0.07, z + dz * 0.02, turn);
  };
  // the windows of all four walls of a block, `high` metres from `foot`
  const facade = (width, depth, foot, floors, storey, {pane_w = 0.8, pane_h = 1.2, gap = 0.75, x0 = 0, z0 = 0, faces = [0, 1, 2, 3]} = {}) => {
    for (const face of faces) {
      const [long, off, turn] = face % 2 ? [depth, width / 2, face * Math.PI / 2] : [width, depth / 2, face * Math.PI / 2];
      const count = Math.max(1, Math.floor((long - 0.5) / (pane_w + gap)));
      for (let floor = 0; floor < floors; floor += 1) for (let number = 0; number < count; number += 1) {
        const along = (number - (count - 1) / 2) * (long / count);
        const [x, z] = [Math.sin(turn) * (off + 0.04) + Math.cos(turn) * along, Math.cos(turn) * (off + 0.04) - Math.sin(turn) * along];
        pane(x0 + x, foot + floor * storey + storey * 0.52, z0 + z, turn, pane_w, pane_h);
      }
    }
  };
  // a shop at street level on the front: two show windows, a door, a striped awning, a sign and a lamp
  const shop = (width, depth, number) => {
    const z = depth / 2 + 0.05;
    for (const x of [-width * 0.27, width * 0.27]) pane(x, 1.3, z, 0, width * 0.36, 1.8, {shop: true});
    block("iron", 0.9, 2.2, 0.12, 0, 1.1, z);
    block("trim", width + 0.2, 0.22, 0.5, 0, 2.4, z);
    for (let step = 0; step < 1; step += 1) bin.add(new THREE.BoxGeometry(width * 0.94, 0.08, 1.3), paints.awning, {y: 2.55, z: z + 0.55, rx: 0.42});
    block("awning", width * 0.94, 0.28, 0.05, 0, 2.17, z + 1.16);
    signs.push({y: 3.15, z: z + 0.06, width: width * 0.9, height: 0.7, number});
    for (const x of [-width * 0.46, width * 0.46]) bin.add(new THREE.SphereGeometry(0.13, 8, 6), paints.lamp, {x, y: 2.95, z: z + 0.2});
  };
  const cornice = (width, depth, y, x = 0, z = 0) => {
    block("trim", width + 0.5, 0.22, depth + 0.5, x, y, z);
    block("trim", width + 0.28, 0.18, depth + 0.28, x, y - 0.2, z);
    for (let at = -width / 2 + 0.3; at <= width / 2 - 0.3; at += 0.55) block("trim", 0.16, 0.24, 0.16, x + at, y - 0.36, z + depth / 2 + 0.1);
  };
  const tank = (x, y, z) => {
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.6, 0.6]) bin.add(bar([x + dx, y, z + dz], [x + dx * 0.85, y + 1.3, z + dz * 0.85], 0.07, 5), paints.iron);
    bin.add(can(0.95, 0.95, 1.7, 16), paints.wood, {x, y: y + 2.15, z});
    for (const at of [1.5, 2.15, 2.8]) bin.add(new THREE.TorusGeometry(0.97, 0.035, 5, 20), paints.iron, {x, y: y + at, z, rx: Math.PI / 2});
    bin.add(new THREE.ConeGeometry(1.12, 0.75, 16), paints.roof, {x, y: y + 3.37, z});
  };
  const stairs = (x, z, floors, storey, foot) => {
    for (let floor = 0; floor < floors; floor += 1) {
      const y = foot + floor * storey + 0.12;
      block("iron", 2.3, 0.07, 0.85, x, y, z + 0.42);
      block("iron", 2.3, 0.05, 0.05, x, y + 0.85, z + 0.84);
      for (let at = -1.15; at <= 1.16; at += 0.38) block("iron", 0.04, 0.85, 0.04, x + at, y + 0.42, z + 0.84);
      if (floor) {
        const side = floor % 2 ? 1 : -1;
        for (const out of [0.3, 0.75]) bin.add(bar([x - side * 0.95, y - storey, z + out], [x + side * 0.95, y, z + out], 0.035, 4), paints.iron);
        for (let step = 1; step < 8; step += 1) block("iron", 0.06, 0.04, 0.45, x - side * 0.95 + side * 1.9 * step / 8, y - storey + storey * step / 8, z + 0.52);
      }
    }
  };
  const clutter = (width, depth, y) => {
    block("trim", width * 0.24, 0.5, depth * 0.2, -width * 0.2, y + 0.25, -depth * 0.1);
    block("iron", width * 0.16, 0.7, depth * 0.14, width * 0.22, y + 0.35, depth * 0.16);
    bin.add(bar([width * 0.3, y, -depth * 0.3], [width * 0.3, y + 2.4, -depth * 0.3], 0.04, 5), paints.iron);
    bin.add(bar([width * 0.3 - 0.5, y + 2, -depth * 0.3], [width * 0.3 + 0.5, y + 2, -depth * 0.3], 0.025, 4), paints.iron);
  };
  return {bin, panes, signs, block, pane, facade, shop, cornice, tank, stairs, clutter};
}

// The ten kinds. Each returns its height
const KINDS = [
  // 0. a brick house with fire stairs and a deep cornice
  (m) => { m.block("wall", 5.4, 8.2, 4.6, 0, 4.1, 0); m.facade(5.4, 4.6, 2.8, 3, 1.8, {pane_w: 0.75, pane_h: 1.15}); m.shop(5.4, 4.6, 0); m.cornice(5.4, 4.6, 8.35); m.stairs(-1.1, 2.3, 3, 1.8, 2.8); m.clutter(5.4, 4.6, 8.4); return 8.6; },
  // 1. a tenement with a water tank on its roof
  (m) => { m.block("wall", 5, 9.6, 5, 0, 4.8, 0); m.facade(5, 5, 3.4, 3, 2, {pane_w: 1.0, pane_h: 1.35, gap: 0.9}); m.shop(5, 5, 1); m.block("trim", 5.2, 0.16, 5.2, 0, 3.55, 0); m.cornice(5, 5, 9.75); m.tank(0.9, 9.8, -0.7); return 12; },
  // 2. a house with bay windows from floor to roof
  (m) => {
    m.block("wall", 5.2, 7.6, 4.2, 0, 3.8, 0);
    for (const x of [-1.45, 1.45]) {
      m.bin.add(new THREE.CylinderGeometry(1.15, 1.15, 5.2, 6, 1, false, -Math.PI / 2, Math.PI), m.paints.wall, {x, y: 5.2, z: 2.1});
      for (const [turn, dx, dz] of [[0, 0, 1.0], [-1.047, -0.87, 0.5], [1.047, 0.87, 0.5]]) for (let floor = 0; floor < 3; floor += 1) m.pane(x + dx * 1.04, 3.55 + floor * 1.7, 2.1 + dz * 1.04, turn, 0.72, 1.1);
      for (const y of [2.55, 4.3, 6.0, 7.8]) m.bin.add(new THREE.CylinderGeometry(1.25, 1.25, 0.14, 6, 1, false, -Math.PI / 2, Math.PI), m.paints.trim, {x, y, z: 2.1});
      m.bin.add(new THREE.ConeGeometry(1.3, 1.1, 6, 1, false, -Math.PI / 2, Math.PI), m.paints.roof, {x, y: 8.4, z: 2.1});
    }
    m.facade(5.2, 4.2, 1.6, 3, 1.9, {faces: [1, 2, 3], pane_w: 0.7, pane_h: 1}); m.pane(0, 3.6, 2.15, 0, 0.5, 0.9);
    m.block("iron", 0.9, 1.9, 0.1, 0, 0.95, 2.13); m.block("trim", 1.6, 0.2, 0.9, 0, 0.1, 2.5); m.block("trim", 1.3, 0.2, 0.6, 0, 0.3, 2.4); m.cornice(5.2, 4.2, 7.75); m.clutter(5.2, 4.2, 7.8); return 8.6;
  },
  // 3. a gabled shop house with a chimney
  (m) => {
    m.block("wall", 4.8, 5.2, 4.4, 0, 2.6, 0); m.shop(4.8, 4.4, 2); m.facade(4.8, 4.4, 3.4, 1, 1.8, {pane_w: 0.7, pane_h: 0.95});
    const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-2.4, 0), new THREE.Vector2(2.4, 0), new THREE.Vector2(0, 2.3)]), {depth: 4.4, bevelEnabled: false});
    m.bin.add(gable, m.paints.wall, {y: 5.2, z: -2.2});
    for (const side of [-1, 1]) m.bin.add(new THREE.BoxGeometry(3.55, 0.16, 4.9), m.paints.roof, {x: side * 1.24, y: 6.37, rz: -side * 0.765});
    m.pane(0, 6.15, 2.25, 0, 0.75, 0.75); m.block("wall", 0.6, 1.8, 0.6, 1.3, 6.6, -0.8); m.block("trim", 0.75, 0.14, 0.75, 1.3, 7.55, -0.8); return 7.7;
  },
  // 4. a warehouse with loading doors, arched windows and a saw roof
  (m) => {
    m.block("wall", 7.4, 5, 5, 0, 2.5, 0);
    for (const x of [-2.2, 0, 2.2]) {
      m.pane(x, 3.6, 2.56, 0, 1.3, 1.2); m.bin.add(new THREE.TorusGeometry(0.72, 0.09, 6, 16, Math.PI), m.paints.trim, {x, y: 4.2, z: 2.55});
      m.block("wood", 1.5, 2.1, 0.12, x, 1.05, 2.53); m.block("iron", 1.62, 0.12, 0.16, x, 2.15, 2.55);
      for (const bolt of [-0.4, 0.4]) m.block("iron", 0.06, 2.1, 0.04, x + bolt, 1.05, 2.6);
    }
    m.facade(7.4, 5, 1.8, 1, 2.2, {faces: [1, 2, 3], pane_w: 1.1, pane_h: 1.3});
    for (let x = -2.5; x <= 2.5; x += 2.5) { m.bin.add(new THREE.BoxGeometry(2.6, 0.14, 5.1), m.paints.roof, {x, y: 5.6, rz: 0.45}); m.block("iron", 0.08, 1.1, 5, x + 1.15, 5.55, 0); }
    m.cornice(7.4, 5, 5.05); return 6.4;
  },
  // 5. a stepped tower with fins and a lit needle
  (m) => {
    let y = 0;
    for (const [width, high, floors] of [[7, 11, 4], [5.4, 9, 4], [3.6, 6, 2]]) {
      m.block("wall", width, high, width * 0.85, 0, y + high / 2, 0); m.facade(width, width * 0.85, y + 0.8, floors, (high - 1) / floors, {pane_w: 0.6, pane_h: 1.5, gap: 0.7});
      for (const x of [-width / 2 + 0.12, -width / 6, width / 6, width / 2 - 0.12]) { m.block("trim", 0.18, high + 0.7, 0.3, x, y + high / 2 + 0.35, width * 0.425 + 0.1); m.block("trim", 0.18, high + 0.7, 0.3, x, y + high / 2 + 0.35, -width * 0.425 - 0.1); }
      y += high; m.cornice(width, width * 0.85, y);
    }
    m.bin.add(lathe([[1.1, 0], [0.5, 1.2], [0.16, 2.2], [0.07, 6]], 8), m.paints.trim, {y}); m.bin.add(new THREE.SphereGeometry(0.28, 8, 6), m.paints.lamp, {y: y + 6}); return y + 6;
  },
  // 6. a round corner house with curved ledges and a copper dome
  (m) => {
    m.bin.add(can(3.2, 3.2, 17, 24), m.paints.wall, {y: 8.5});
    for (let floor = 0; floor < 7; floor += 1) {
      m.bin.add(can(3.42, 3.42, 0.2, 24), m.paints.trim, {y: 2.9 + floor * 2.2});
      for (let number = 0; number < 12; number += 1) if (floor < 6) { const turn = number / 12 * Math.PI * 2 + floor * 0.04; m.pane(Math.sin(turn) * 3.22, 4.0 + floor * 2.2, Math.cos(turn) * 3.22, turn, 0.8, 1.35, {frame: false}); }
    }
    for (let number = -2; number <= 2; number += 1) { const turn = number * 0.45; m.pane(Math.sin(turn) * 3.24, 1.45, Math.cos(turn) * 3.24, turn, 1.2, 1.9, {shop: true, frame: false}); }
    m.signs.push({y: 2.55, z: 3.5, width: 3.6, height: 0.6, number: 3});
    m.bin.add(lathe([[3.3, 0], [3.0, 1.2], [2.2, 2.2], [1.1, 2.8], [0.3, 3], [0.18, 3.9], [0.01, 4]], 24), m.paints.roof, {y: 17});
    m.bin.add(new THREE.SphereGeometry(0.22, 8, 6), m.paints.lamp, {y: 21.1}); return 21;
  },
  // 7. an office block with long bands of glass and machines on its roof
  (m) => {
    m.block("wall", 6.6, 19, 5.4, 0, 9.5, 0);
    for (let floor = 0; floor < 8; floor += 1) { m.block("trim", 6.9, 0.28, 5.7, 0, 3.1 + floor * 2.1, 0); }
    m.facade(6.6, 5.4, 3.2, 7, 2.1, {pane_w: 1.35, pane_h: 1.3, gap: 0.12});
    for (const x of [-3.3, 0, 3.3]) m.block("iron", 0.14, 17, 0.14, x, 11, 2.82);
    m.shop(6.6, 5.4, 4); m.cornice(6.6, 5.4, 19.1); m.clutter(6.6, 5.4, 19.2); m.tank(-1.5, 19.2, 0.6); return 22;
  },
  // 8. a hotel with balconies and awnings at its windows
  (m) => {
    m.block("wall", 6, 14.5, 4.8, 0, 7.25, 0); m.facade(6, 4.8, 3.3, 5, 2.2, {pane_w: 0.95, pane_h: 1.45, gap: 0.9});
    for (let floor = 0; floor < 5; floor += 1) for (const x of floor % 2 ? [-1.5, 1.5] : [0]) {
      const y = 3.3 + floor * 2.2 + 0.25;
      m.block("trim", 1.9, 0.14, 0.95, x, y, 2.85); m.block("iron", 1.9, 0.06, 0.06, x, y + 0.85, 3.3);
      for (let at = -0.92; at <= 0.93; at += 0.23) m.block("iron", 0.035, 0.85, 0.035, x + at, y + 0.42, 3.3);
    }
    for (let floor = 0; floor < 5; floor += 2) for (const x of [-1.5, 1.5]) m.bin.add(new THREE.BoxGeometry(1.25, 0.05, 0.6), m.paints.awning, {x, y: 3.3 + floor * 2.2 + 1.95, z: 2.7, rx: 0.5});
    m.shop(6, 4.8, 5); m.cornice(6, 4.8, 14.65); m.block("wall", 3, 1.8, 2.6, 0, 15.6, 0); m.cornice(3, 2.6, 16.6); m.clutter(6, 4.8, 14.8); return 17;
  },
  // 9. a clock house: a tall slim tower with a dial and a pointed copper roof
  (m) => {
    m.block("wall", 4.2, 18, 4.2, 0, 9, 0); m.facade(4.2, 4.2, 3.2, 5, 2.3, {pane_w: 0.55, pane_h: 1.4, gap: 0.8});
    for (const x of [-2.1, 2.1]) for (const z of [-2.1, 2.1]) m.block("trim", 0.5, 18, 0.5, x, 9, z);
    m.shop(4.2, 4.2, 6); m.cornice(4.2, 4.2, 15.2);
    for (let face = 0; face < 4; face += 1) {
      const turn = face * Math.PI / 2;
      m.bin.add(new THREE.CircleGeometry(1.15, 32), m.paints.lamp_dial, {x: Math.sin(turn) * 2.14, y: 16.7, z: Math.cos(turn) * 2.14, ry: turn});
      m.bin.add(new THREE.TorusGeometry(1.2, 0.12, 8, 32), m.paints.trim, {x: Math.sin(turn) * 2.16, y: 16.7, z: Math.cos(turn) * 2.16, ry: turn});
      m.block("iron", 0.1, 0.8, 0.06, Math.sin(turn) * 2.2, 17.05, Math.cos(turn) * 2.2, turn);
      m.block("iron", 0.55, 0.1, 0.06, Math.sin(turn) * 2.2 + Math.cos(turn) * 0.22, 16.7, Math.cos(turn) * 2.2 - Math.sin(turn) * 0.22, turn);
    }
    m.cornice(4.2, 4.2, 18.2); m.bin.add(new THREE.ConeGeometry(3, 5, 4), m.paints.roof, {y: 20.8, ry: Math.PI / 4}); m.bin.add(new THREE.SphereGeometry(0.25, 8, 6), m.paints.lamp, {y: 23.4}); return 23.5;
  },
];
export const LOW_KINDS = [0, 1, 2, 3, 4];
export const TALL_KINDS = [5, 6, 7, 8, 9];

function buildWindowPaint(rooms) {
  const paint = new THREE.MeshBasicMaterial({map: rooms});
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aPane; attribute float aLevel; attribute vec3 aGlow; varying vec3 vPane; varying float vLevel; varying vec3 vGlow; varying vec2 vAt; varying float vOwn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPane = aPane; vLevel = aLevel; vGlow = aGlow; vAt = fract(uv * vec2(4.0, 2.0)); vOwn = fract(instanceMatrix[3].x * 0.173 + instanceMatrix[3].z * 0.291);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPane; varying float vLevel; varying vec3 vGlow; varying vec2 vAt; varying float vOwn;")
      .replace("#include <map_fragment>", `
        vec3 room = texture2D(map, vMapUv).rgb;
        float one = fract(vPane.y * 7.31 + vOwn);
        vec3 glass = mix(vec3(0.008, 0.012, 0.035), vec3(0.04, 0.06, 0.13), vAt.y * vAt.y) + vec3(0.02, 0.03, 0.05) * smoothstep(0.06, 0.0, abs(vAt.x - vAt.y * 0.5 - 0.2));
        float home = step(one, 0.13);
        float song = step(0.13, one) * step(one, 0.34) * (1.0 - smoothstep(vLevel - 0.6, vLevel + 0.6, vPane.x));
        vec3 colour = mix(glass, room * vec3(${WARM.join(",")}) * (0.55 + 0.5 * fract(one * 13.0)), home);
        colour = mix(colour, room * mix(vec3(${WARM.join(",")}), vGlow, 0.75) * 0.95, song);
        if (vPane.z > 0.5) colour = room * vec3(1.0, 0.72, 0.42) * 0.62;
        diffuseColor.rgb = colour;`);
  };
  return paint;
}

// `spotList`: {kind, x, z, turn, size, tall, tint, band}. `show` sets how high the equalizer stands in each
export function buildHouses(spotList, random) {
  const brick = paintBrick();
  const stripes = paintStripes();
  const paints = {
    wall: new THREE.MeshStandardMaterial({map: brick, roughness: 0.85}), trim: matte(0x8d8298, {roughness: 0.7}), iron: metal(0x2a2e3c, 0.5),
    wood: matte(0x6a3c24, {map: brick}), roof: metal(0x2e6a68, 0.45), awning: new THREE.MeshStandardMaterial({map: stripes, roughness: 0.8, side: THREE.DoubleSide}),
    lamp: new THREE.MeshBasicMaterial({color: new THREE.Color(0xffd090).multiplyScalar(1.7)}), lamp_dial: new THREE.MeshBasicMaterial({color: 0xd8c898}),
  };
  const windowPaint = buildWindowPaint(paintRooms());
  const signPaint = new THREE.MeshBasicMaterial({map: paintShopSigns(), color: 0xb8b8b8});
  const group = new THREE.Group();
  const holder = new THREE.Object3D();
  const colour = new THREE.Color();
  const wallTints = [0x8a3c3c, 0x9a6a48, 0x4a6478, 0x6a4a6e, 0x8a8478, 0x3e6a62, 0xa8845c, 0x54549a];
  const awningTints = [0xc0243a, 0x128a86, 0xd8782a, 0x3a48b0, 0x2a8a4a];
  const levelList = [];
  const heights = [];
  KINDS.forEach((kind, number) => {
    const own = spotList.filter((spot) => spot.kind === number);
    const maker = buildMaker(paints, random);
    maker.paints = paints;
    heights[number] = kind(maker);
    if (!own.length) return;
    const parts = maker.bin.finish(new THREE.Group()).children.map((mesh) => ({geometry: mesh.geometry, material: mesh.material}));
    // all panes of this kind in one shape
    const paneShapes = maker.panes.map((item) => {
      const shape = place(new THREE.PlaneGeometry(item.width, item.height), {x: item.x, y: item.y, z: item.z, ry: item.turn}).toNonIndexed();
      const uv = shape.attributes.uv;
      for (let index = 0; index < uv.count; index += 1) uv.setXY(index, (item.room % 4 + uv.getX(index) * 0.999) / 4, (1 - Math.floor(item.room / 4) + uv.getY(index) * 0.999) / 2);
      shape.setAttribute("aPane", new THREE.Float32BufferAttribute(Array.from({length: uv.count}, () => [item.y, item.pick, item.pick === 0.01 ? 1 : 0]).flat(), 3));
      return shape;
    });
    const signShapes = maker.signs.map((item) => {
      const shape = place(new THREE.PlaneGeometry(item.width, item.height), {y: item.y, z: item.z}).toNonIndexed();
      const uv = shape.attributes.uv;
      for (let index = 0; index < uv.count; index += 1) uv.setY(index, (7 - item.number + uv.getY(index)) / 8);
      return shape;
    });
    const join = (shapes) => {
      const merged = new THREE.BufferGeometry();
      for (const name of Object.keys(shapes[0].attributes)) {
        const size = shapes[0].attributes[name].itemSize;
        const list = shapes.flatMap((shape) => Array.from(shape.attributes[name].array));
        merged.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
      }
      return merged;
    };
    const panes = join(paneShapes);
    const level = new THREE.InstancedBufferAttribute(new Float32Array(own.length), 1);
    const glow = new THREE.InstancedBufferAttribute(new Float32Array(own.length * 3), 3);
    panes.setAttribute("aLevel", level);
    panes.setAttribute("aGlow", glow);
    parts.push({geometry: panes, material: windowPaint});
    if (signShapes.length) parts.push({geometry: join(signShapes), material: signPaint});
    const meshes = parts.map(({geometry, material}) => {
      const mesh = new THREE.InstancedMesh(geometry, material, own.length);
      mesh.castShadow = material !== windowPaint && material !== signPaint;
      mesh.receiveShadow = mesh.castShadow;
      group.add(mesh);
      return mesh;
    });
    own.forEach((spot, index) => {
      holder.position.set(spot.x, 0, spot.z);
      holder.rotation.set(0, spot.turn, 0);
      holder.scale.set(spot.size, spot.tall, spot.size);
      holder.updateMatrix();
      const wall = colour.set(wallTints[Math.floor(random() * wallTints.length)]).clone();
      const awning = colour.set(awningTints[Math.floor(random() * awningTints.length)]).clone();
      meshes.forEach((mesh, part) => {
        mesh.setMatrixAt(index, holder.matrix);
        if (parts[part].material === paints.wall) mesh.setColorAt(index, wall);
        if (parts[part].material === paints.awning) mesh.setColorAt(index, awning);
      });
      if (spot.band !== undefined) new THREE.Color().setHSL(0.96 - 0.44 * spot.band, 0.85, 0.55).toArray(glow.array, index * 3);
    });
    for (const mesh of meshes) mesh.computeBoundingSphere();
    levelList.push({own, level, high: heights[number]});
  });
  group.show = (bands) => {
    for (const {own, level, high} of levelList) {
      own.forEach((spot, index) => { level.array[index] = spot.band === undefined ? 0 : 2 + bands[Math.floor(spot.band * (bands.length - 1))] ** 1.3 * high; });
      level.needsUpdate = true;
    }
  };
  group.highOf = (spot) => heights[spot.kind] * spot.tall;
  return group;
}
