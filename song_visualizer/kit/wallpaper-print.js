// Everything that is painted for the effect `wallpaper`: the silk paper with its raised print and gold, the pieces of the print that can lift
// off it, the border, the dark wood, the floor boards, the rug and the bed's cover. Each painting is made of three sheets drawn at once:
// colour, relief (how high the print stands) and finish (green: how rough, blue: how much like metal).
import * as THREE from "three";
import {buildRandom, clamp} from "./song.js";

const TAU = Math.PI * 2;
export const TILE = {wide: 1.5, high: 2.1, pixelWide: 1024, pixelHigh: 1434};     // one repeat of the print, in the room and in paint

// The colours of the paper of each room
export const PALETTES = {
  bedroom: {ground: "#134234", silk: "#1d5744", leaf: "#2f7048", leafDark: "#1a4a31", leafLight: "#63995c", fruit: "#8f1a2b", fruitDark: "#500d1a", bird: "#8a2436", birdDark: "#47101f", gold: "#d2a648", goldDark: "#8a6524"},
  passage: {ground: "#551421", silk: "#6b1d2c", leaf: "#2e5c44", leafDark: "#1b3b2c", leafLight: "#5d8a62", fruit: "#c0552a", fruitDark: "#6a2414", bird: "#1f5c66", birdDark: "#0d2e38", gold: "#d9b05a", goldDark: "#8c6828"},
  stair: {ground: "#182a58", silk: "#233a70", leaf: "#2d6a68", leafDark: "#17404a", leafLight: "#5c9c8c", fruit: "#93283c", fruitDark: "#4c0f22", bird: "#b0782c", birdDark: "#5c3a10", gold: "#cfb06a", goldDark: "#806630"},
  dining: {ground: "#6e4a14", silk: "#87601e", leaf: "#35552e", leafDark: "#1f361c", leafLight: "#6a8a48", fruit: "#8c1c22", fruitDark: "#460a10", bird: "#2b4a70", birdDark: "#122440", gold: "#f0cc74", goldDark: "#9a742c"},
  winter: {ground: "#7d93a8", silk: "#94aabd", leaf: "#d5dde2", leafDark: "#8fa3b2", leafLight: "#eef2f2", fruit: "#6a3550", fruitDark: "#341628", bird: "#2c4664", birdDark: "#16253a", gold: "#d8d4c4", goldDark: "#8c8a80"},
  heart: {ground: "#3a0812", silk: "#55101c", leaf: "#6c1a22", leafDark: "#3c0a12", leafLight: "#a8402c", fruit: "#d0302a", fruitDark: "#6e0c14", bird: "#1c2a20", birdDark: "#0a120c", gold: "#f0bc50", goldDark: "#94601c"},
  white: {ground: "#d9d2c2", silk: "#e8e2d4", leaf: "#c3bba6", leafDark: "#a29a86", leafLight: "#efeade", fruit: "#b9a58a", fruitDark: "#8c7a62", bird: "#b4ac9a", birdDark: "#857d6c", gold: "#c9ab62", goldDark: "#8f7640"},
  black: {ground: "#17161c", silk: "#24222c", leaf: "#34323e", leafDark: "#1e1c26", leafLight: "#56525f", fruit: "#4a1824", fruitDark: "#260a10", bird: "#3a3444", birdDark: "#1c1824", gold: "#d8a84a", goldDark: "#8a6220"},
  silver: {ground: "#4d5663", silk: "#69737f", leaf: "#aab4bc", leafDark: "#6c7884", leafLight: "#dce3e6", fruit: "#7a8aa8", fruitDark: "#3a4664", bird: "#c2c9d0", birdDark: "#77828e", gold: "#e8ecef", goldDark: "#98a0a8"},
};

// ---- the three sheets and the one brush that paints all of them ----
function buildSheets(wide, high) {
  return ["colour", "relief", "finish"].reduce((sheets, name) => {
    const canvas = document.createElement("canvas");
    canvas.width = wide;
    canvas.height = high;
    sheets[name] = canvas.getContext("2d", {willReadFrequently: name === "relief"});
    return sheets;
  }, {wide, high});
}

const grey = (value) => `rgb(${Math.round(value * 255)},${Math.round(value * 255)},${Math.round(value * 255)})`;
const finishColour = (rough, metal) => `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
const SILK = {high: 0.2, rough: 0.56, metal: 0.12};
const PRINT = {high: 0.55, rough: 0.6, metal: 0.05};
const GOLD = {high: 0.85, rough: 0.3, metal: 0.92};

// Fills or strokes one path on all three sheets. `paint` is a colour or a gradient, `look` one of SILK, PRINT, GOLD
function lay(sheets, trace, paint, look, {line = 0, alpha = 1} = {}) {
  const passList = [[sheets.colour, paint], [sheets.relief, grey(look.high)], [sheets.finish, finishColour(look.rough, look.metal)]];
  for (const [pen, style] of passList) {
    pen.save();
    pen.globalAlpha = alpha;
    pen.beginPath();
    trace(pen);
    if (line) {
      pen.lineWidth = line;
      pen.lineCap = "round";
      pen.lineJoin = "round";
      pen.strokeStyle = style;
      pen.stroke();
    } else {
      pen.fillStyle = style;
      pen.fill();
    }
    pen.restore();
  }
}

const circle = (x, y, radius) => (pen) => pen.arc(x, y, radius, 0, TAU);
const curve = (from, one, two, to) => (pen) => { pen.moveTo(...from); pen.bezierCurveTo(...one, ...two, ...to); };

function blend(pen, x0, y0, x1, y1, stops) {
  const gradient = pen.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((colour, number) => gradient.addColorStop(number / (stops.length - 1), colour));
  return gradient;
}

// ---- the pieces of the print, each drawn about (0, 0) ----
// A leaf 100 wide and 200 long, its stalk at the foot (0, 100)
function drawLeaf(sheets, palette) {
  const pen = sheets.colour;
  const outline = (sign) => (at) => {
    at.moveTo(0, 96);
    const toothList = [[16, 82], [36, 70], [34, 56], [48, 42], [42, 28], [50, 10], [40, -4], [42, -24], [30, -34], [28, -56], [14, -66], [10, -84], [0, -98]];
    let last = [0, 96];
    for (const [x, y] of toothList) {
      at.quadraticCurveTo(sign * (last[0] + x) / 2 + sign * 7, (last[1] + y) / 2 - 1, sign * x, y);
      last = [x, y];
    }
    at.lineTo(0, 96);
  };
  lay(sheets, outline(-1), blend(pen, -50, 0, 0, 0, [palette.leafLight, palette.leaf]), PRINT);
  lay(sheets, outline(1), blend(pen, 0, -20, 50, 30, [palette.leafDark, palette.leaf]), {...PRINT, high: 0.48});
  for (const sign of [-1, 1]) {
    lay(sheets, outline(sign), palette.gold, GOLD, {line: 2.6});
    for (let k = 0; k < 5; k += 1) {
      const y = 66 - k * 31;
      lay(sheets, curve([0, y], [sign * 12, y - 8], [sign * 24, y - 16], [sign * (34 - k * 4), y - 34]), palette.goldDark, GOLD, {line: 2.2});
      for (let n = 0; n < 5; n += 1) lay(sheets, circle(sign * (9 + n * 5), y + 9 - n * 6.4, 1.2), palette.gold, GOLD, {alpha: 0.8});
    }
  }
  lay(sheets, curve([0, 112], [3, 50], [-4, -20], [0, -92]), palette.gold, {...GOLD, high: 1}, {line: 4.5});
}

// A pomegranate about 150 wide, its stalk at the top, its crown at the foot, split open on ruby seeds
function drawFruit(sheets, palette) {
  const pen = sheets.colour;
  const body = (at) => {
    at.moveTo(0, -74);
    at.bezierCurveTo(52, -82, 82, -38, 74, 8);
    at.bezierCurveTo(68, 52, 34, 70, 14, 72);
    at.lineTo(26, 100);
    at.lineTo(8, 88);
    at.lineTo(0, 106);
    at.lineTo(-8, 88);
    at.lineTo(-26, 100);
    at.lineTo(-14, 72);
    at.bezierCurveTo(-34, 70, -68, 52, -74, 8);
    at.bezierCurveTo(-82, -38, -52, -82, 0, -74);
  };
  const shade = pen.createRadialGradient(-26, -30, 6, 0, 0, 96);
  shade.addColorStop(0, palette.fruit);
  shade.addColorStop(1, palette.fruitDark);
  lay(sheets, body, shade, {...PRINT, high: 0.62});
  lay(sheets, body, palette.gold, GOLD, {line: 4.5});
  for (const side of [-1, 1]) {
    for (let k = 1; k <= 2; k += 1) lay(sheets, curve([side * 6, -72], [side * (30 + k * 26), -44], [side * (32 + k * 24), 36], [side * 10, 70]), palette.goldDark, GOLD, {line: 1.8});
    for (let k = 0; k < 14; k += 1) lay(sheets, circle(side * (58 - Math.abs(k - 7) * 1.6), -34 + k * 5.6, 1.7), palette.gold, GOLD);
  }
  // the split with its seeds
  const split = (at) => {
    at.moveTo(0, -46);
    at.bezierCurveTo(40, -20, 38, 28, 4, 58);
    at.bezierCurveTo(-36, 30, -40, -18, 0, -46);
  };
  lay(sheets, split, "#e0b866", {...PRINT, high: 0.4});
  const random = buildRandom(31);
  for (let row = 0; row < 9; row += 1) {
    for (let k = -2; k <= 2; k += 1) {
      const y = -34 + row * 10.5;
      const half = 27 * Math.sin(Math.PI * clamp((y + 46) / 104));
      const x = k * 12.5 + (row % 2) * 6 - 3;
      if (Math.abs(x) > half - 5) continue;
      lay(sheets, circle(x + random() * 2, y + random() * 2, 6), palette.fruit, {...PRINT, high: 0.95, rough: 0.25});
      lay(sheets, circle(x - 1.8, y - 1.8, 1.8), "#ffd9c0", {...PRINT, high: 1, rough: 0.2});
    }
  }
  lay(sheets, split, palette.gold, GOLD, {line: 4});
  lay(sheets, curve([0, -74], [-2, -92], [8, -100], [2, -112]), palette.gold, GOLD, {line: 6});
}

// A bird without its head, about 220 wide, looking to the right; its neck ends at (58, -34)
function drawBirdBody(sheets, palette) {
  const pen = sheets.colour;
  // the tail: long feathers that sweep down and out
  for (let k = 0; k < 5; k += 1) {
    const endX = -122 + k * 6, endY = 30 + k * 26;
    const feather = (at) => {
      at.moveTo(-28, 4 + k * 3);
      at.bezierCurveTo(-60, -6 + k * 12, -96, endY - 36, endX, endY);
      at.bezierCurveTo(-90, endY - 6, -52, 26 + k * 9, -20, 20 + k * 2);
    };
    lay(sheets, feather, k % 2 ? palette.bird : palette.birdDark, {...PRINT, high: 0.45 + k * 0.03});
    lay(sheets, feather, palette.gold, GOLD, {line: 2});
    lay(sheets, curve([-28, 10 + k * 3], [-62, 6 + k * 13], [-90, endY - 24], [endX + 6, endY - 2]), palette.goldDark, GOLD, {line: 1.6});
    lay(sheets, circle(endX + 16, endY - 9, 5), palette.gold, GOLD);
  }
  const body = (at) => {
    at.moveTo(46, -42);
    at.bezierCurveTo(72, -30, 76, 12, 46, 32);
    at.bezierCurveTo(14, 52, -28, 36, -42, 8);
    at.bezierCurveTo(-18, -14, 4, -16, 24, -30);
    at.bezierCurveTo(30, -40, 38, -46, 46, -42);
  };
  lay(sheets, body, blend(pen, 0, -40, 20, 45, [palette.bird, palette.birdDark]), {...PRINT, high: 0.7});
  lay(sheets, body, palette.gold, GOLD, {line: 3.2});
  // scales on the breast
  for (let row = 0; row < 5; row += 1) {
    for (let k = 0; k < 4 - (row > 3); k += 1) lay(sheets, (at) => at.arc(58 - k * 13 - row * 4, -10 + row * 9 + k * 2, 7, -0.6, Math.PI * 0.75), palette.goldDark, GOLD, {line: 1.7});
  }
  // the wing, raised, in three rows of feathers
  for (let k = 0; k < 8; k += 1) {
    const share = k / 7;
    const tip = [-108 + share * 62, -96 + share * 106];
    const feather = (at) => {
      at.moveTo(22 - share * 16, -16 + share * 12);
      at.bezierCurveTo(-18, -46 + share * 34, tip[0] + 32, tip[1] - 4, ...tip);
      at.bezierCurveTo(tip[0] + 26, tip[1] + 18, -22, -8 + share * 30, 12 - share * 14, 2 + share * 12);
    };
    lay(sheets, feather, blend(pen, tip[0], tip[1], 20, 0, [palette.leafLight, palette.birdDark, palette.bird]), {...PRINT, high: 0.75});
    lay(sheets, feather, palette.gold, GOLD, {line: 2.2});
  }
  for (let k = 0; k < 6; k += 1) lay(sheets, (at) => at.ellipse(10 - k * 8, -20 + k * 6 - (k % 2) * 3, 10, 6, 0.6, 0, TAU), k % 2 ? palette.gold : palette.fruit, k % 2 ? GOLD : {...PRINT, high: 0.9});
  lay(sheets, curve([10, 36], [8, 46], [14, 50], [6, 58]), palette.goldDark, GOLD, {line: 3.5});
  lay(sheets, curve([26, 34], [26, 46], [32, 50], [26, 60]), palette.goldDark, GOLD, {line: 3.5});
}

// The bird's head in profile, about 90 wide, its neck at (-14, 26)
function drawBirdHead(sheets, palette) {
  const head = (at) => {
    at.moveTo(-26, 30);
    at.bezierCurveTo(-22, 8, -30, -22, 0, -26);
    at.bezierCurveTo(22, -28, 30, -12, 28, 0);
    at.bezierCurveTo(24, 16, 6, 14, 2, 34);
    at.lineTo(-26, 30);
  };
  lay(sheets, head, palette.bird, {...PRINT, high: 0.72});
  lay(sheets, head, palette.gold, GOLD, {line: 2.8});
  for (let k = 0; k < 3; k += 1) {
    lay(sheets, curve([-8 + k * 5, -24], [-18 + k * 4, -46], [-34 + k * 8, -44], [-40 + k * 11, -36 - k * 6]), palette.gold, GOLD, {line: 2});
    lay(sheets, circle(-40 + k * 11, -36 - k * 6, 4), palette.gold, GOLD);
  }
  lay(sheets, (at) => { at.moveTo(26, -8); at.quadraticCurveTo(44, -4, 47, 10); at.quadraticCurveTo(38, 4, 24, 6); }, palette.gold, {...GOLD, high: 1});
  lay(sheets, circle(10, -8, 8.5), "#f2d07a", {...PRINT, high: 0.9, rough: 0.2});
  lay(sheets, circle(12, -8, 4.6), "#0a0605", {...PRINT, high: 1, rough: 0.1});
  lay(sheets, circle(10.5, -10, 1.6), "#fff6dc", {...PRINT, high: 1, rough: 0.1});
}

// The same head turned to look straight out of the paper
function drawBirdFace(sheets, palette) {
  const head = (at) => {
    at.moveTo(-18, 32);
    at.bezierCurveTo(-18, 12, -34, -8, -26, -20);
    at.bezierCurveTo(-14, -34, 14, -34, 26, -20);
    at.bezierCurveTo(34, -8, 18, 12, 18, 32);
    at.lineTo(-18, 32);
  };
  lay(sheets, head, palette.bird, {...PRINT, high: 0.72});
  lay(sheets, head, palette.gold, GOLD, {line: 2.8});
  for (const k of [-1, 0, 1]) {
    lay(sheets, curve([k * 4, -28], [k * 8, -40], [k * 14, -44], [k * 18, -44 + Math.abs(k) * 6]), palette.gold, GOLD, {line: 2});
    lay(sheets, circle(k * 18, -44 + Math.abs(k) * 6, 4), palette.gold, GOLD);
  }
  for (const side of [-1, 1]) {
    lay(sheets, circle(side * 13, -8, 11), "#ffe39a", {...PRINT, high: 0.9, rough: 0.2});
    lay(sheets, circle(side * 12, -8, 5.6), "#070403", {...PRINT, high: 1, rough: 0.1});
    lay(sheets, circle(side * 10.4, -10, 1.8), "#fff6dc", {...PRINT, high: 1, rough: 0.1});
    lay(sheets, curve([0, 0], [side * 10, -24], [side * 26, -24], [side * 28, -12]), palette.gold, GOLD, {line: 2.6});
  }
  lay(sheets, (at) => { at.moveTo(-7, 2); at.lineTo(7, 2); at.lineTo(0, 24); }, palette.gold, {...GOLD, high: 1});
}

// Each piece: how it is drawn, its room in paint and the point of that room where (0, 0) lies
const PIECES = {
  leaf: {draw: drawLeaf, wide: 128, high: 232, x: 64, y: 108},
  fruit: {draw: drawFruit, wide: 176, high: 236, x: 88, y: 118},
  body: {draw: drawBirdBody, wide: 236, high: 260, x: 136, y: 108},
  head: {draw: drawBirdHead, wide: 112, high: 112, x: 52, y: 60},
  face: {draw: drawBirdFace, wide: 112, high: 112, x: 56, y: 60},
};

function paintPiece(name, palette, scale) {
  const piece = PIECES[name];
  const sheets = buildSheets(piece.wide * scale, piece.high * scale);
  for (const pen of [sheets.colour, sheets.relief, sheets.finish]) {
    pen.scale(scale, scale);
    pen.translate(piece.x, piece.y);
  }
  piece.draw(sheets, palette);
  return sheets;
}

// ---- where the pieces stand in one repeat: {name, x, y, turn, size, flip} in paint ----
const HIGH = TILE.pixelHigh;
const stemX = (y, side) => (side < 0 ? 256 - 200 * Math.cos(TAU * y / HIGH) : 768 + 200 * Math.cos(TAU * y / HIGH));

function placePieces() {
  const random = buildRandom(7);
  const list = [];
  // leaves along the two stems
  for (const side of [-1, 1]) {
    for (let k = 0; k < 14; k += 1) {
      const y = (k + 0.5) / 14 * HIGH;
      const slope = (stemX(y + 8, side) - stemX(y - 8, side)) / 16;
      const out = k % 2 ? 1 : -1;
      const turn = Math.atan(-slope) + out * 0.95;
      list.push({name: "leaf", x: stemX(y, side) + Math.sin(turn) * 62, y: y - Math.cos(turn) * 62, turn, size: 0.62 + random() * 0.2, flip: out});
    }
  }
  // two cells, set half a repeat apart: a fruit in a fan of leaves, and two birds that face each other
  for (const [cx, cy] of [[512, 0], [0, HIGH / 2]]) {
    for (const side of [-1, 1]) {
      for (const [turn, reach, size] of [[0.62, 140, 1.12], [1.42, 146, 1.0], [2.35, 122, 0.8]]) {
        list.push({name: "leaf", x: cx + side * Math.sin(turn) * reach, y: cy - 40 - Math.cos(turn) * reach, turn: side * turn, size, flip: side});
      }
    }
    list.push({name: "leaf", x: cx, y: cy - 208, turn: 0, size: 0.95, flip: 1});
    list.push({name: "fruit", x: cx, y: cy - 20, turn: 0, size: 1.22, flip: 1});
    for (const side of [-1, 1]) {
      const x = cx + side * 176, y = cy + 250;
      list.push({name: "body", x, y, turn: 0, size: 0.98, flip: -side});
      list.push({name: "head", x: x - side * 72 * 0.98, y: y - 60 * 0.98, turn: 0, size: 0.98, flip: -side});
    }
  }
  return list;
}
export const PLACES = placePieces();

// Copies of a mark at the edges, so that the repeat has no seam
function around(x, y, reach, paint) {
  for (const dx of [-TILE.pixelWide, 0, TILE.pixelWide]) {
    for (const dy of [-HIGH, 0, HIGH]) {
      if (x + dx < -reach || x + dx > TILE.pixelWide + reach || y + dy < -reach || y + dy > HIGH + reach) continue;
      paint(x + dx, y + dy);
    }
  }
}

// The silk itself: threads, a woven figure in the same colour, the stripes of thin gold that the walls push out
function paintGround(sheets, palette, random) {
  const {wide, high} = sheets;
  lay(sheets, (pen) => pen.rect(0, 0, wide, high), palette.ground, SILK);
  for (let k = 0; k < 1500; k += 1) {
    const x = random() * wide, long = 60 + random() * 420, y = random() * high;
    const bright = random() < 0.5;
    around(x, y, long, (px, py) => lay(sheets, (pen) => { pen.moveTo(px, py); pen.lineTo(px, py + long); },
      bright ? palette.silk : "#000000", {...SILK, high: bright ? 0.23 : 0.17, rough: bright ? 0.42 : 0.66}, {line: 1 + random() * 2.2, alpha: bright ? 0.55 : 0.2}));
  }
  // a damask figure woven in: ogees of the lighter silk
  for (const [cx, cy] of [[0, 0], [512, HIGH / 2], [256, HIGH / 4], [768, HIGH * 0.75], [768, HIGH / 4], [256, HIGH * 0.75]]) {
    around(cx, cy, 200, (x, y) => {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k += 1) {
          lay(sheets, curve([x, y - 120 + k * 26], [x + side * (100 - k * 24), y - 70], [x + side * (20 - k * 4), y + 20], [x, y + 110 - k * 26]), palette.silk, {...SILK, high: 0.3, rough: 0.34, metal: 0.3}, {line: 9 - k * 2, alpha: 0.8});
        }
        lay(sheets, curve([x, y + 110], [x + side * 40, y + 80], [x + side * 110, y + 90], [x + side * 80, y + 40]), palette.silk, {...SILK, high: 0.3, rough: 0.34, metal: 0.3}, {line: 6, alpha: 0.8});
      }
    });
  }
}

function paintStems(sheets, palette) {
  for (const side of [-1, 1]) {
    const trace = (shift) => (pen) => {
      for (let y = -20; y <= HIGH + 20; y += 12) pen[y === -20 ? "moveTo" : "lineTo"](stemX(y, side) + shift, y);
    };
    lay(sheets, trace(0), palette.leafDark, {...PRINT, high: 0.45}, {line: 26});
    lay(sheets, trace(0), palette.goldDark, GOLD, {line: 13});
    lay(sheets, trace(-3), palette.gold, {...GOLD, high: 1}, {line: 5});
    lay(sheets, trace(17), palette.gold, GOLD, {line: 2.5});
    // curled tendrils with a bud at their end
    for (let k = 0; k < 7; k += 1) {
      const y = (k + 0.12) / 7 * HIGH, out = k % 2 ? 1 : -1;
      around(stemX(y, side), y, 150, (x, py) => {
        const spiral = (pen) => {
          pen.moveTo(x, py);
          pen.bezierCurveTo(x + out * 46, py - 6, x + out * 92, py - 40, x + out * 84, py - 72);
          pen.bezierCurveTo(x + out * 76, py - 98, x + out * 44, py - 84, x + out * 56, py - 66);
        };
        lay(sheets, spiral, palette.gold, GOLD, {line: 4});
        lay(sheets, circle(x + out * 56, py - 66, 8), palette.fruit, {...PRINT, high: 0.9});
        for (const lean of [-1, 0, 1]) lay(sheets, circle(x + out * 40 + lean * 13, py + 24 + Math.abs(lean) * -5, 5), palette.gold, GOLD);
      });
    }
  }
}

// Sprigs of five petals in the bare places
function paintSprigs(sheets, palette, random) {
  for (const [sx, sy] of [[512, 0.385], [0, 0.885], [380, 0.5], [644, 0.5], [132, 0], [892, 0], [512, 0.615], [0, 0.115]]) {
    around(sx, sy * HIGH, 80, (x, y) => {
      for (let k = 0; k < 5; k += 1) {
        const turn = k / 5 * TAU + random() * 0.1;
        lay(sheets, (pen) => pen.ellipse(x + Math.sin(turn) * 17, y - Math.cos(turn) * 17, 9, 17, turn, 0, TAU), palette.leafLight, {...PRINT, high: 0.6});
        lay(sheets, (pen) => pen.ellipse(x + Math.sin(turn) * 17, y - Math.cos(turn) * 17, 9, 17, turn, 0, TAU), palette.gold, GOLD, {line: 1.8});
      }
      lay(sheets, circle(x, y, 9), palette.gold, GOLD);
    });
  }
}

// Age: cracks in the varnish, stains, worn gold, the seams between the strips of paper
function paintAge(sheets, random) {
  const pen = sheets.colour;
  const {wide, high} = sheets;
  for (let k = 0; k < 70; k += 1) {
    const x = random() * wide, y = random() * high, radius = 30 + random() * 130;
    const dark = random() < 0.6;
    around(x, y, radius, (px, py) => {
      const stain = pen.createRadialGradient(px, py, 0, px, py, radius);
      stain.addColorStop(0, dark ? "rgba(10,6,0,0.2)" : "rgba(190,160,100,0.09)");
      stain.addColorStop(1, "rgba(0,0,0,0)");
      pen.fillStyle = stain;
      pen.fillRect(px - radius, py - radius, radius * 2, radius * 2);
    });
  }
  for (let k = 0; k < 210; k += 1) {
    let x = random() * wide, y = random() * high, turn = random() * TAU;
    const pointList = [[x, y]];
    for (let n = 0; n < 6; n += 1) {
      turn += (random() - 0.5) * 1.5;
      x += Math.cos(turn) * 7;
      y += Math.sin(turn) * 7;
      pointList.push([x, y]);
    }
    const trace = (at) => pointList.forEach(([px, py], n) => at[n ? "lineTo" : "moveTo"](px, py));
    lay(sheets, trace, "#0b0804", {high: 0.14, rough: 0.8, metal: 0}, {line: 0.8 + random() * 0.8, alpha: 0.55});
  }
  for (let k = 0; k < 2600; k += 1) {                                     // specks of dust and rubbed places
    lay(sheets, circle(random() * wide, random() * high, 0.5 + random() * 1.6), random() < 0.5 ? "#0b0804" : "#cdbb92", {high: 0.3, rough: 0.8, metal: 0}, {alpha: 0.35});
  }
  lay(sheets, (at) => { at.moveTo(1, 0); at.lineTo(1, high); }, "#050301", {high: 0.05, rough: 0.8, metal: 0}, {line: 3, alpha: 0.6});
  lay(sheets, (at) => { at.moveTo(5, 0); at.lineTo(5, high); }, "#b9a46c", {high: 0.45, rough: 0.7, metal: 0}, {line: 2, alpha: 0.25});
}

// The slopes of a relief sheet as a picture of normals
function buildNormal(relief, wide, high, strength, soft) {
  const smoothed = document.createElement("canvas");
  smoothed.width = wide;
  smoothed.height = high;
  const pen = smoothed.getContext("2d", {willReadFrequently: true});
  pen.filter = `blur(${soft}px)`;
  pen.drawImage(relief.canvas, 0, 0);
  const source = pen.getImageData(0, 0, wide, high).data;
  const out = pen.createImageData(wide, high);
  const at = (x, y) => source[(((y + high) % high) * wide + ((x + wide) % wide)) * 4];
  for (let y = 0; y < high; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) / 255 * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) / 255 * strength;
      const long = Math.hypot(dx, dy, 1);
      const k = (y * wide + x) * 4;
      out.data[k] = 127.5 - dx / long * 127.5;
      out.data[k + 1] = 127.5 + dy / long * 127.5;
      out.data[k + 2] = 127.5 + 127.5 / long;
      out.data[k + 3] = 255;
    }
  }
  pen.filter = "none";
  pen.putImageData(out, 0, 0);
  return smoothed;
}

export function buildTexture(canvas, {colour = false, repeat = true} = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

const toMaps = (sheets, strength, soft, repeat) => ({
  map: buildTexture(sheets.colour.canvas, {colour: true, repeat}),
  normalMap: buildTexture(buildNormal(sheets.relief, sheets.wide, sheets.high, strength, soft), {repeat}),
  finishMap: buildTexture(sheets.finish.canvas, {repeat}),
});

// The paper of one room: {map, normalMap, finishMap, bare}; `bare` is the silk after the print has left it
export function paintPaper(palette) {
  const random = buildRandom(101);
  const {pixelWide, pixelHigh} = TILE;
  const sheets = buildSheets(pixelWide, pixelHigh);
  paintGround(sheets, palette, random);
  const bare = document.createElement("canvas");
  bare.width = pixelWide;
  bare.height = pixelHigh;
  const barePen = bare.getContext("2d");
  barePen.drawImage(sheets.colour.canvas, 0, 0);
  paintStems(sheets, palette);
  paintSprigs(sheets, palette, random);
  const pieceDict = Object.fromEntries(["leaf", "fruit", "body", "head"].map((name) => [name, paintPiece(name, palette, 2)]));
  for (const place of PLACES) {
    const piece = PIECES[place.name];
    around(place.x, place.y, 220, (x, y) => {
      for (const name of ["colour", "relief", "finish"]) {
        const pen = sheets[name];
        pen.save();
        pen.translate(x, y);
        pen.rotate(place.turn);
        pen.scale(place.flip * place.size, place.size);
        // a soft shade under each piece, as of thick print
        if (name === "colour") {
          pen.shadowColor = "rgba(0,0,0,0.5)";
          pen.shadowBlur = 9;
          pen.shadowOffsetY = 4;
        }
        pen.drawImage(pieceDict[place.name][name].canvas, -piece.x, -piece.y, piece.wide, piece.high);
        pen.restore();
      }
    });
  }
  paintAge(sheets, random);
  paintAge({...sheets, colour: barePen, relief: document.createElement("canvas").getContext("2d"), finish: document.createElement("canvas").getContext("2d")}, buildRandom(202));
  return {...toMaps(sheets, 5.5, 1.6, true), bare: buildTexture(bare, {colour: true})};
}

// The pieces on their own, for the print that comes off the wall: name -> {map, normalMap, finishMap, wide, high, x, y} in paint of the repeat
export function paintPieces(palette) {
  return Object.fromEntries(Object.entries(PIECES).map(([name, piece]) => {
    const sheets = paintPiece(name, palette, 2);
    return [name, {...toMaps(sheets, 5.5, 1.6, false), wide: piece.wide, high: piece.high, x: piece.x, y: piece.y}];
  }));
}

// The border under the ceiling: a running vine between two gilt beads. It repeats every 1.2 units of the room
export function paintBorder(palette) {
  const sheets = buildSheets(1024, 256);
  const random = buildRandom(55);
  lay(sheets, (pen) => pen.rect(0, 0, 1024, 256), palette.fruitDark, SILK);
  for (const y of [14, 242]) {
    lay(sheets, (pen) => pen.rect(0, y - 9, 1024, 18), palette.goldDark, GOLD);
    for (let k = 0; k < 32; k += 1) lay(sheets, circle(16 + k * 32, y, 11), palette.gold, {...GOLD, high: 1});
  }
  const wave = (x) => 128 + Math.sin(x / 1024 * TAU * 2) * 46;
  lay(sheets, (pen) => { for (let x = 0; x <= 1024; x += 8) pen[x ? "lineTo" : "moveTo"](x, wave(x)); }, palette.gold, GOLD, {line: 11});
  const leaf = paintPiece("leaf", palette, 1);
  for (let k = 0; k < 16; k += 1) {
    const x = k * 64 + 20, up = k % 2 ? 1 : -1;
    for (const name of ["colour", "relief", "finish"]) {
      const pen = sheets[name];
      pen.save();
      pen.translate(x, wave(x) + up * 28);
      pen.rotate(up > 0 ? Math.PI - 0.6 : 0.6);
      pen.scale(0.34, 0.34);
      pen.drawImage(leaf[name].canvas, -64, -108);
      pen.restore();
    }
  }
  for (let k = 0; k < 4; k += 1) {
    const x = 128 + k * 256;
    lay(sheets, circle(x, wave(x), 22), palette.fruit, {...PRINT, high: 0.9});
    lay(sheets, circle(x, wave(x), 22), palette.gold, GOLD, {line: 5});
  }
  paintAge(sheets, random);
  return toMaps(sheets, 5, 1.4, true);
}

// The maker's mark, woven into the border once: a small oval of gold thread with the name in it
export function paintMark(palette) {
  const sheets = buildSheets(512, 192);
  const oval = (inset) => (pen) => pen.ellipse(256, 96, 244 - inset, 88 - inset, 0, 0, TAU);
  lay(sheets, (pen) => pen.rect(0, 0, 512, 192), palette.fruitDark, SILK);       // the border's own silk round the oval
  lay(sheets, oval(0), palette.goldDark, GOLD);
  lay(sheets, oval(12), palette.ground, SILK);
  lay(sheets, oval(22), palette.gold, GOLD, {line: 4});
  for (const pen of [sheets.colour, sheets.relief, sheets.finish]) {
    pen.font = "600 76px Georgia, serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
  }
  sheets.colour.fillStyle = "#f3d58c";
  sheets.relief.fillStyle = grey(1);
  sheets.finish.fillStyle = finishColour(0.3, 0.9);
  for (const pen of [sheets.colour, sheets.relief, sheets.finish]) pen.fillText("PJ ABSI", 256, 100);
  return toMaps(sheets, 4, 1.2, false);
}

// Dark polished wood: long grain that bends round knots, cracks in the varnish
export function paintWood(seed, {base = "#3a2014", light = "#6b3d22", dark = "#170b06", rough = 0.34} = {}) {
  const random = buildRandom(seed);
  const sheets = buildSheets(512, 1024);
  lay(sheets, (pen) => pen.rect(0, 0, 512, 1024), base, {high: 0.5, rough, metal: 0});
  const knotList = Array.from({length: 3}, () => [random() * 512, random() * 1024, 30 + random() * 40]);
  for (let k = 0; k < 190; k += 1) {
    const x = random() * 512, phase = random() * TAU, bright = random() < 0.45;
    const trace = (pen) => {
      for (let y = 0; y <= 1024; y += 16) {
        let px = x + Math.sin(y / 1024 * TAU * 2 + phase) * 7;
        for (const [kx, ky, kr] of knotList) px += Math.sign(px - kx) * kr * Math.exp(-(((y - ky) / (kr * 2.4)) ** 2) - (((px - kx) / (kr * 2)) ** 2));
        pen[y ? "lineTo" : "moveTo"](px, y);
      }
    };
    lay(sheets, trace, bright ? light : dark, {high: bright ? 0.52 : 0.45, rough: rough + (bright ? -0.06 : 0.12), metal: 0}, {line: 0.8 + random() * 3.4, alpha: 0.25 + random() * 0.4});
  }
  for (const [x, y, radius] of knotList) {
    for (let k = 5; k > 0; k -= 1) lay(sheets, (pen) => pen.ellipse(x, y, radius * k / 9, radius * k / 4, 0, 0, TAU), dark, {high: 0.46, rough: rough + 0.1, metal: 0}, {line: 2.4, alpha: 0.6});
  }
  paintAge({...sheets, wide: 512, high: 1024}, buildRandom(seed + 1));
  return toMaps(sheets, 2.2, 1.2, true);
}

// The rug: a deep red field, a medallion of leaves and fruit, a border of running vine
export function paintRug(palette) {
  const sheets = buildSheets(1024, 1280);
  const random = buildRandom(77);
  const wool = {high: 0.4, rough: 0.95, metal: 0};
  const frame = (inset, colour) => lay(sheets, (pen) => pen.rect(inset, inset, 1024 - inset * 2, 1280 - inset * 2), colour, wool);
  frame(0, "#c6a468");
  frame(16, "#1b2e4a");
  frame(120, "#c6a468");
  frame(132, "#6e141f");
  const stamp = (name, x, y, turn, size) => {
    const piece = paintPiece(name, {...palette, gold: "#d9b878", goldDark: "#9a7c46"}, 1);
    const paint = sheets.colour;
    paint.save();
    paint.translate(x, y);
    paint.rotate(turn);
    paint.scale(size, size);
    paint.drawImage(piece.colour.canvas, -PIECES[name].x, -PIECES[name].y);
    paint.restore();
  };
  for (let k = 0; k < 11; k += 1) {
    for (const x of [68, 956]) stamp(k % 3 === 1 ? "fruit" : "leaf", x, 100 + k * 108, k % 2 ? 0.5 : -0.5, 0.44);
  }
  for (let k = 1; k < 8; k += 1) {
    for (const y of [68, 1212]) stamp(k % 3 === 1 ? "fruit" : "leaf", 68 + k * 111, y, Math.PI / 2 + (k % 2 ? 0.5 : -0.5), 0.44);
  }
  for (let ring = 3; ring >= 1; ring -= 1) {
    lay(sheets, (pen) => pen.ellipse(512, 640, ring * 108, ring * 140, 0, 0, TAU), ["#d9b878", "#1b2e4a", "#3f0c14"][ring - 1], wool);
  }
  for (let k = 0; k < 12; k += 1) {
    const turn = k / 12 * TAU;
    stamp("leaf", 512 + Math.sin(turn) * 225, 640 - Math.cos(turn) * 290, turn, 0.6);
    stamp("leaf", 512 + Math.sin(turn + 0.26) * 385, 640 - Math.cos(turn + 0.26) * 500, turn + Math.PI, 0.5);
  }
  stamp("fruit", 512, 640, 0, 1.0);
  for (const [x, y, turn] of [[240, 250, -0.8], [784, 250, 0.8], [240, 1030, -2.3], [784, 1030, 2.3]]) stamp("fruit", x, y, turn, 0.75);
  const pen = sheets.colour;
  for (let k = 0; k < 40000; k += 1) {                       // knots of wool, and the paths worn into it
    pen.fillStyle = random() < 0.5 ? "rgba(0,0,0,0.28)" : "rgba(255,220,170,0.16)";
    pen.fillRect(random() * 1024, random() * 1280, 3, 3);
  }
  return toMaps(sheets, 2, 1.5, false);
}

// The bed's cover: wine red brocade with a gilt figure
export function paintBrocade(palette, ground = "#6a0f20") {
  const sheets = buildSheets(512, 512);
  lay(sheets, (pen) => pen.rect(0, 0, 512, 512), ground, {high: 0.3, rough: 0.55, metal: 0.15});
  const random = buildRandom(88);
  for (let k = 0; k < 900; k += 1) {
    const y = random() * 512;
    lay(sheets, (pen) => { pen.moveTo(0, y); pen.lineTo(512, y); }, random() < 0.5 ? "#000000" : "#c4485a", {high: 0.3, rough: 0.5, metal: 0.15}, {line: 1, alpha: 0.14});
  }
  const fruit = paintPiece("fruit", palette, 1), leaf = paintPiece("leaf", palette, 1);
  const stamp = (piece, name, x, y, turn, size) => {
    for (const channel of ["colour", "relief", "finish"]) {
      const pen = sheets[channel];
      pen.save();
      pen.translate(x, y);
      pen.rotate(turn);
      pen.scale(size, size);
      pen.drawImage(piece[channel].canvas, -PIECES[name].x, -PIECES[name].y);
      pen.restore();
    }
  };
  for (const [x, y] of [[128, 128], [384, 384]]) {
    for (let k = 0; k < 6; k += 1) stamp(leaf, "leaf", x + Math.sin(k / 6 * TAU) * 78, y - Math.cos(k / 6 * TAU) * 78, k / 6 * TAU, 0.45);
    stamp(fruit, "fruit", x, y, 0, 0.55);
  }
  for (const [x, y] of [[384, 128], [128, 384]]) {
    for (let k = 0; k < 8; k += 1) lay(sheets, (pen) => pen.ellipse(x + Math.sin(k / 8 * TAU) * 28, y - Math.cos(k / 8 * TAU) * 28, 10, 24, k / 8 * TAU, 0, TAU), palette.gold, GOLD, {line: 3.5});
    lay(sheets, circle(x, y, 12), palette.gold, GOLD);
  }
  return toMaps(sheets, 3, 1.3, true);
}
