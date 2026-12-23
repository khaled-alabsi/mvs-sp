// The old map, drawn once for each land in brown ink: coasts, hills, waves without monsters, a town in fine lines, printed sand,
// white paper with nothing on it; dotted ways, the compass rose, the title field where PJ ABSI stands, and a wax seal.
import * as THREE from "three";
import {LANDS, SIZE, landHeight} from "./burningmap-field.js";

const PIXELS = 2048;                      // the measure the drawing is told in
const SHARP = 1.75;                       // so many dots of the picture to one of that measure, for hard lines close up
const at =(value) => (value / SIZE + 0.5) * PIXELS;           // from the sheet's measure to the picture's
const INK = "#3a200e";

function drawRoad(pen, random, from, way, long) {
  pen.strokeStyle = INK;
  pen.lineWidth = 3;
  const side = [-way[1], way[0]];
  for (const shift of [-1.6, 1.6]) {
    pen.beginPath();
    for (let step = 0; step <= long; step += 2) {
      const bend = Math.sin(step * 0.05) * 8 + shift;
      pen[step ? "lineTo" : "moveTo"](at(from[0] + way[0] * step + side[0] * bend), at(from[1] + way[1] * step + side[1] * bend));
    }
    pen.stroke();
  }
  pen.lineWidth = 2.5;
  pen.setLineDash([11, 13]);
  pen.beginPath();
  for (let step = 0; step <= long; step += 2) pen[step ? "lineTo" : "moveTo"](at(from[0] + way[0] * step + side[0] * Math.sin(step * 0.05) * 8), at(from[1] + way[1] * step + side[1] * Math.sin(step * 0.05) * 8));
  pen.stroke();
  pen.setLineDash([]);
}

function drawRose(pen, x, z, radius) {
  const [cx, cy, r] = [at(x), at(z), radius / SIZE * PIXELS];
  pen.strokeStyle = pen.fillStyle = INK;
  pen.lineWidth = 3;
  for (const share of [1, 0.9, 0.34]) { pen.beginPath(); pen.arc(cx, cy, r * share, 0, Math.PI * 2); pen.stroke(); }
  for (let point = 0; point < 16; point += 1) {
    const angle = point / 16 * Math.PI * 2 + 0.2;
    const long = r * (point % 4 === 0 ? 1.45 : point % 2 === 0 ? 1.05 : 0.7);
    pen.beginPath();
    pen.moveTo(cx + Math.cos(angle) * long, cy + Math.sin(angle) * long);
    pen.lineTo(cx + Math.cos(angle + 0.32) * r * 0.22, cy + Math.sin(angle + 0.32) * r * 0.22);
    pen.lineTo(cx, cy);
    pen.closePath();
    pen.fill();
    pen.beginPath();
    pen.moveTo(cx + Math.cos(angle) * long, cy + Math.sin(angle) * long);
    pen.lineTo(cx + Math.cos(angle - 0.32) * r * 0.22, cy + Math.sin(angle - 0.32) * r * 0.22);
    pen.lineTo(cx, cy);
    pen.stroke();
  }
}

// The field of the title, with its scrolls, and the name in it
function drawTitle(pen, x, z) {
  const [cx, cy] = [at(x), at(z)];
  pen.save();
  pen.translate(cx, cy);
  pen.strokeStyle = pen.fillStyle = INK;
  for (const [wide, high, line] of [[170, 66, 6], [154, 52, 2]]) {
    pen.lineWidth = line;
    pen.beginPath();
    pen.moveTo(-wide, -high);
    pen.quadraticCurveTo(0, -high - 26, wide, -high);
    pen.quadraticCurveTo(wide - 24, 0, wide, high);
    pen.quadraticCurveTo(0, high + 26, -wide, high);
    pen.quadraticCurveTo(-wide + 24, 0, -wide, -high);
    pen.stroke();
  }
  pen.lineWidth = 4;
  for (const way of [-1, 1]) {
    pen.beginPath();
    for (let step = 0; step < 60; step += 1) {
      const turn = step * 0.21;
      pen[step ? "lineTo" : "moveTo"](way * (205 + Math.cos(turn) * (32 - step * 0.45)), Math.sin(turn) * (32 - step * 0.45));
    }
    pen.stroke();
  }
  pen.font = "bold 62px Georgia";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", 0, 3);
  pen.restore();
}

function drawSeal(pen, random, x, z) {
  const [cx, cy] = [at(x), at(z)];
  for (const [radius, colour] of [[52, "#7c1f14"], [40, "#9a2c1c"], [26, "#7c1f14"]]) {
    pen.fillStyle = colour;
    pen.beginPath();
    for (let step = 0; step <= 40; step += 1) {
      const angle = step / 40 * Math.PI * 2;
      const r = radius * (1 + (radius > 45 ? random() * 0.16 : 0));
      pen[step ? "lineTo" : "moveTo"](cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
    }
    pen.fill();
  }
  pen.strokeStyle = "#c4604a";
  pen.lineWidth = 3;
  for (let point = 0; point < 8; point += 1) {
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(point * 0.785) * 22, cy + Math.sin(point * 0.785) * 22);
    pen.stroke();
  }
}

// what every old map is full of: a fine net of lines from two roses, small names, tufts and rows of dots along paths
function drawFine(pen, random) {
  pen.strokeStyle = pen.fillStyle = "rgba(58,32,14,0.5)";
  pen.lineWidth = 1;
  for (const [x, z] of [[-40, 30], [45, -35]]) {
    for (let ray = 0; ray < 32; ray += 1) {
      pen.beginPath();
      pen.moveTo(at(x), at(z));
      pen.lineTo(at(x) + Math.cos(ray / 32 * Math.PI * 2) * 900, at(z) + Math.sin(ray / 32 * Math.PI * 2) * 900);
      pen.stroke();
    }
  }
  pen.strokeStyle = pen.fillStyle = INK;
  pen.textAlign = "center";
  const starts = ["Ash", "Elm", "North", "Salt", "Low", "Wren", "Cold", "Fox", "High", "Stone"];
  const ends = ["ford", " Hill", "wick", " Cross", "mere", " Gate", "holm", " Pass"];
  for (let number = 0; number < 190; number += 1) {
    const [x, z] = [at((random() - 0.5) * SIZE * 0.9), at((random() - 0.5) * SIZE * 0.9)];
    pen.font = `italic ${11 + random() * 8}px Georgia`;
    pen.fillText(starts[Math.floor(random() * starts.length)] + ends[Math.floor(random() * ends.length)], x, z);
    pen.beginPath();
    pen.arc(x, z + 9, 3, 0, Math.PI * 2);
    pen.fill();
  }
  pen.lineWidth = 1.4;
  for (let number = 0; number < 3400; number += 1) {
    const [x, z] = [at((random() - 0.5) * SIZE), at((random() - 0.5) * SIZE)];
    pen.beginPath();
    for (const lean of [-5, 0, 5]) { pen.moveTo(x + lean * 0.4, z); pen.lineTo(x + lean, z - 8 - random() * 4); }
    pen.stroke();
  }
}

function drawLand(pen, random, land) {
  pen.strokeStyle = pen.fillStyle = INK;
  const kind = LANDS[land];
  if (kind === "hills" || kind === "city") {
    // lines of equal height, found point by point
    const step = 1.1;
    for (let level = -5; level <= 7; level += kind === "city" ? 3 : 1.6) {
      pen.lineWidth = level % 2 ? 1.2 : 2;
      pen.beginPath();
      for (let x = -SIZE / 2; x < SIZE / 2; x += step) {
        for (let z = -SIZE / 2; z < SIZE / 2; z += step) {
          const cross = [];
          const corners = [[x, z], [x + step, z], [x + step, z + step], [x, z + step]].map(([px, pz]) => [px, pz, landHeight(land, px, pz) - level]);
          for (let side = 0; side < 4; side += 1) {
            const [a, b] = [corners[side], corners[(side + 1) % 4]];
            if (a[2] * b[2] < 0) cross.push([a[0] + (b[0] - a[0]) * a[2] / (a[2] - b[2]), a[1] + (b[1] - a[1]) * a[2] / (a[2] - b[2])]);
          }
          if (cross.length === 2) { pen.moveTo(at(cross[0][0]), at(cross[0][1])); pen.lineTo(at(cross[1][0]), at(cross[1][1])); }
        }
      }
      pen.stroke();
    }
  }
  if (kind === "hills") {
    // hills drawn from the side, shaded with strokes on one flank, and small round trees
    for (let number = 0; number < 420; number += 1) {
      const [x, z] = [(random() - 0.5) * SIZE, (random() - 0.5) * SIZE];
      const wide = 12 + landHeight(0, x, z) * 2 + random() * 14;
      if (wide < 9) continue;
      pen.lineWidth = 3;
      pen.beginPath();
      pen.moveTo(at(x) - wide, at(z));
      pen.quadraticCurveTo(at(x), at(z) - wide * 1.7, at(x) + wide, at(z));
      pen.stroke();
      pen.lineWidth = 1.3;
      for (let line = 0; line < 6; line += 1) {
        pen.beginPath();
        pen.moveTo(at(x) + line * wide / 7, at(z) - wide * 0.78 + line * wide / 9);
        pen.lineTo(at(x) + line * wide / 7 + wide * 0.2, at(z) - 2);
        pen.stroke();
      }
    }
    for (let number = 0; number < 1500; number += 1) {
      const [x, z] = [at((random() - 0.5) * SIZE), at((random() - 0.5) * SIZE)];
      pen.lineWidth = 1.6;
      pen.beginPath();
      pen.arc(x, z, 4 + random() * 3, 0, Math.PI * 2);
      pen.moveTo(x, z + 5);
      pen.lineTo(x, z + 11);
      pen.stroke();
    }
  }
  if (kind === "sea") {
    // waves in rows, one hooked stroke after another, and a coast with its shore lines
    pen.lineWidth = 2.2;
    for (let row = 0; row < 90; row += 1) {
      for (let column = 0; column < 46; column += 1) {
        const x = column * 46 + (row % 2) * 23 + random() * 8;
        const z = row * 23 + Math.sin(column * 0.7 + row) * 6;
        const wide = 10 + random() * 8;
        pen.beginPath();
        pen.moveTo(x - wide, z + 5);
        pen.quadraticCurveTo(x - 2, z - wide, x + wide * 0.7, z - 1);
        pen.quadraticCurveTo(x + wide * 0.25, z - 5, x + wide * 0.15, z + 2);
        pen.stroke();
      }
    }
    for (let ring = 0; ring < 5; ring += 1) {
      pen.lineWidth = ring ? 1.6 : 5;
      pen.fillStyle = "#d8c08c";
      pen.beginPath();
      for (let step = 0; step <= 160; step += 1) {
        const angle = step / 160 * Math.PI * 2;
        const r = 260 + Math.sin(angle * 3) * 70 + Math.sin(angle * 11) * 22 + Math.sin(angle * 29) * 8 + ring * 16;
        pen[step ? "lineTo" : "moveTo"](at(55) + Math.cos(angle) * r, at(-50) + Math.sin(angle) * r * 0.7);
      }
      pen.stroke();
    }
  }
  if (kind === "city") {
    // streets and houses in fine lines, seen from above and a little from the side
    for (let number = 0; number < 2600; number += 1) {
      const angle = random() * Math.PI * 2;
      const away = Math.sqrt(random()) * 92;
      const [x, z] = [at(Math.cos(angle) * away), at(Math.sin(angle) * away)];
      const [wide, deep, high] = [9 + random() * 15, 8 + random() * 10, 6 + random() * 16];
      pen.lineWidth = 1.6;
      pen.fillStyle = "#e2cc9c";
      pen.fillRect(x, z - high, wide, high);
      pen.strokeRect(x, z - high, wide, high);
      pen.beginPath();
      pen.moveTo(x, z - high);
      pen.lineTo(x + wide / 2, z - high - deep * 0.7);
      pen.lineTo(x + wide, z - high);
      pen.stroke();
      for (let window = 3; window < wide - 2; window += 6) pen.strokeRect(x + window, z - high + 4, 2.5, 4);
    }
    pen.lineWidth = 4;
    for (let ring = 1; ring < 5; ring += 1) { pen.beginPath(); pen.arc(at(0), at(0), ring * 165, 0, Math.PI * 2); pen.stroke(); }
    for (let spoke = 0; spoke < 11; spoke += 1) { pen.beginPath(); pen.moveTo(at(0), at(0)); pen.lineTo(at(0) + Math.cos(spoke * 0.57) * 720, at(0) + Math.sin(spoke * 0.57) * 720); pen.stroke(); }
  }
  if (kind === "desert") {
    // the sand is printed dots, thick on one side of each dune
    for (let number = 0; number < 90000; number += 1) {
      const [x, z] = [(random() - 0.5) * SIZE, (random() - 0.5) * SIZE];
      const slope = landHeight(3, x + 1.5, z) - landHeight(3, x, z);
      if (random() > 0.25 + slope) continue;
      pen.beginPath();
      pen.arc(at(x), at(z), 1.4 + random() * 1.6, 0, Math.PI * 2);
      pen.fill();
    }
    pen.lineWidth = 2.5;
    for (let number = 0; number < 90; number += 1) {
      const [x, z] = [at((random() - 0.5) * SIZE), at((random() - 0.5) * SIZE)];
      pen.beginPath();
      pen.moveTo(x - 40, z);
      pen.quadraticCurveTo(x, z - 26, x + 40, z + 4);
      pen.stroke();
    }
  }
}

// One picture for each land. The paper's own colour is the card's work, so the picture holds only the ink, clear around it
export function buildInk(random) {
  return [...LANDS, "titled"].map((kind, number) => {
    const land = number % LANDS.length;                       // the last picture: the hills once more, with the title on them
    const canvas = document.createElement("canvas");
    Object.assign(canvas, {width: PIXELS * SHARP, height: PIXELS * SHARP});
    const pen = canvas.getContext("2d");
    pen.scale(SHARP, SHARP);
    if (kind !== "blank") {
      drawFine(pen, random);
      drawLand(pen, random, land);
      drawRoad(pen, random, [-40, 30], [0.83, -0.55], 130);
      drawRoad(pen, random, [-40, 30], [-0.5, -0.86], 110);
      drawRoad(pen, random, [30, 70], [-0.2, -0.98], 120);
      drawRose(pen, -5, 45, 9);
      // the double frame of the sheet and its scale
      pen.strokeStyle = pen.fillStyle = INK;
      for (const [inset, line] of [[60, 9], [86, 3]]) { pen.lineWidth = line; pen.strokeRect(inset, inset, PIXELS - inset * 2, PIXELS - inset * 2); }
      for (let mark = 0; mark < 40; mark += 2) pen.fillRect(at(-20) + mark * 14, at(84), 14, 9);
    }
    if (land === 0) {
      pen.fillStyle = INK;
      pen.font = "italic 34px Georgia";
      pen.textAlign = "center";
      pen.clearRect(at(22) - 150, at(-12) - 50, 300, 70);
      pen.fillText("the old town", at(22), at(-12));
      for (let house = 0; house < 9; house += 1) {
        const [x, z] = [at(18 + (house % 5) * 2 + random()), at(-9 + Math.floor(house / 5) * 2.4)];
        pen.lineWidth = 2.5;
        pen.strokeRect(x, z, 11, 9);
        pen.beginPath();
        pen.moveTo(x, z);
        pen.lineTo(x + 5.5, z - 8);
        pen.lineTo(x + 11, z);
        pen.stroke();
      }
    }
    if (kind === "titled") {
      pen.clearRect(at(-18) - 260, at(8) - 110, 520, 220);
      drawTitle(pen, -18, 8);
      drawSeal(pen, random, -18, 24);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 16;
    texture.flipY = false;
    return texture;
  });
}

// Small squares of burnt paper with letters on them, for the flakes
export function buildScraps(random) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, {width: 512, height: 512});
  const pen = canvas.getContext("2d");
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (let cell = 0; cell < 16; cell += 1) {
    const [x, z] = [(cell % 4) * 128 + 64, Math.floor(cell / 4) * 128 + 64];
    pen.beginPath();
    for (let step = 0; step < 14; step += 1) {
      const angle = step / 14 * Math.PI * 2;
      const r = 36 + random() * 26;
      pen[step ? "lineTo" : "moveTo"](x + Math.cos(angle) * r, z + Math.sin(angle) * r);
    }
    pen.closePath();
    pen.fillStyle = "#3a2618";
    pen.fill();
    pen.lineWidth = 3;
    pen.strokeStyle = cell % 3 ? "#1c0f08" : "#e0701c";
    pen.stroke();
    pen.fillStyle = "#d8b878";
    pen.font = `bold ${36 + random() * 24}px Georgia`;
    pen.fillText("NESWMAPRD"[cell % 9] + (cell % 2 ? "o" : ""), x, z);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
