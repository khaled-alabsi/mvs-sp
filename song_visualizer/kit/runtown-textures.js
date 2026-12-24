// The town's materials: brick, plaster, timber, slate, stone and iron, painted on canvases with their own relief.
import * as THREE from "three";
import {buildRandom} from "./song.js";

const SIZE = 512;

function buildCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  return [canvas, canvas.getContext("2d", {willReadFrequently: true})];
}

// Many soft and hard specks, wrapped at the edges, so the texture repeats without a seam
function speckle(context, random, count, size, colourList, alpha) {
  context.globalAlpha = alpha;
  for (let index = 0; index < count; index += 1) {
    const [x, y, wide] = [random() * SIZE, random() * SIZE, size * (0.3 + random())];
    context.fillStyle = colourList[(random() * colourList.length) | 0];
    for (const [shiftX, shiftY] of [[0, 0], [SIZE, 0], [-SIZE, 0], [0, SIZE], [0, -SIZE]]) {
      context.beginPath();
      context.ellipse(x + shiftX, y + shiftY, wide, wide * (0.4 + random() * 0.8), random() * 3, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.globalAlpha = 1;
}

// The relief as a normal map: brighter in the height canvas stands further out
function buildNormalMap(height, depth) {
  const source = height.getContext("2d").getImageData(0, 0, SIZE, SIZE).data;
  const [canvas, context] = buildCanvas();
  const image = context.createImageData(SIZE, SIZE);
  const read = (x, y) => source[(((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)) * 4] / 255;
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const slopeX = (read(x - 1, y) - read(x + 1, y)) * depth;
      const slopeY = (read(x, y + 1) - read(x, y - 1)) * depth;
      const length = Math.hypot(slopeX, slopeY, 1);
      image.data.set([(slopeX / length) * 127.5 + 127.5, (slopeY / length) * 127.5 + 127.5, 127.5 / length + 127.5, 255], (y * SIZE + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function buildTexture(canvas, isColour) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Courses of blocks, each block its own shade, set in pale mortar, with chips
function paintBlocks(random, {rows, columns, gap, shadeList, mortar, jitter, round}) {
  const [colour, paint] = buildCanvas();
  const [height, raise] = buildCanvas();
  paint.fillStyle = mortar;
  paint.fillRect(0, 0, SIZE, SIZE);
  raise.fillStyle = "#303030";
  raise.fillRect(0, 0, SIZE, SIZE);
  const [tall, wide] = [SIZE / rows, SIZE / columns];
  for (let row = 0; row < rows; row += 1) {
    const shift = (row % 2) * wide * 0.5 + random() * wide * jitter;
    for (let column = -1; column <= columns; column += 1) {
      const shade = shadeList[(random() * shadeList.length) | 0];
      const level = 150 + ((random() * 80) | 0);
      const [x, y] = [column * wide + shift + gap / 2 + (random() - 0.5) * gap, row * tall + gap / 2 + (random() - 0.5) * gap * 0.6];
      for (const [context, fill] of [[paint, shade], [raise, `rgb(${level},${level},${level})`]]) {
        context.fillStyle = fill;
        context.beginPath();
        context.roundRect(x, y, wide - gap, tall - gap, round);
        context.fill();
      }
    }
  }
  return [colour, paint, height, raise];
}

function paintBrick(random, shadeList, mortar) {
  const [colour, paint, height, raise] = paintBlocks(random, {rows: 16, columns: 8, gap: 5, shadeList, mortar, jitter: 0.12, round: 3});
  speckle(paint, random, 1800, 3, ["#241612", "#c9a58c", "#5a3a2c"], 0.35);
  speckle(paint, random, 40, 40, ["#1a1410", "#3a2a22"], 0.14);
  speckle(raise, random, 700, 4, ["#000000", "#ffffff"], 0.25);
  return [colour, height];
}

function paintPlaster(random, base) {
  const [colour, paint] = buildCanvas();
  const [height, raise] = buildCanvas();
  paint.fillStyle = base;
  paint.fillRect(0, 0, SIZE, SIZE);
  raise.fillStyle = "#808080";
  raise.fillRect(0, 0, SIZE, SIZE);
  speckle(paint, random, 160, 50, ["#4a3c30", "#fff2d8", "#6b5a48", "#2f261f"], 0.07);
  speckle(paint, random, 2500, 2.5, ["#4a3c30", "#fff6e0"], 0.2);
  speckle(raise, random, 3000, 4, ["#404040", "#c0c0c0"], 0.3);
  // patches where the plaster has fallen off and the brick behind it shows
  for (let patch = 0; patch < 3; patch += 1) {
    const [x, y] = [random() * SIZE, random() * SIZE];
    const pointList = Array.from({length: 13}, (_, step) => [x + Math.cos(step / 2.07) * (14 + random() * 34), y + Math.sin(step / 2.07) * (8 + random() * 22)]);
    for (const [context, fill] of [[paint, "#7c4a38"], [raise, "#303030"]]) {
      context.fillStyle = fill;
      context.beginPath();
      pointList.forEach(([px, py], step) => context[step ? "lineTo" : "moveTo"](px, py));
      context.fill();
    }
    paint.strokeStyle = "#8f8070";
    paint.lineWidth = 3;
    for (let line = 0; line < 4; line += 1) paint.strokeRect(x - 30 + (line % 2) * 12, y - 16 + line * 9, 22, 8);
  }
  // cracks
  paint.strokeStyle = "#3a2e26";
  for (let crack = 0; crack < 7; crack += 1) {
    let [x, y] = [random() * SIZE, random() * SIZE];
    paint.lineWidth = 1 + random();
    paint.beginPath();
    paint.moveTo(x, y);
    for (let step = 0; step < 9; step += 1) paint.lineTo((x += (random() - 0.5) * 30), (y += random() * 18));
    paint.stroke();
  }
  return [colour, height];
}

function paintWood(random, shadeList) {
  const [colour, paint] = buildCanvas();
  const [height, raise] = buildCanvas();
  for (let plank = 0; plank < 8; plank += 1) {
    paint.fillStyle = shadeList[(random() * shadeList.length) | 0];
    paint.fillRect(plank * 64, 0, 64, SIZE);
    raise.fillStyle = "#a0a0a0";
    raise.fillRect(plank * 64 + 3, 0, 58, SIZE);
  }
  for (let grain = 0; grain < 900; grain += 1) {
    const [x, y, long] = [random() * SIZE, random() * SIZE, 20 + random() * 120];
    for (const [context, fill] of [[paint, random() < 0.7 ? "#1c120c" : "#b89a78"], [raise, random() < 0.5 ? "#404040" : "#e0e0e0"]]) {
      context.globalAlpha = 0.3;
      context.fillStyle = fill;
      context.fillRect(x, y, 1 + random() * 2, long);
      context.fillRect(x, y - SIZE, 1 + random() * 2, long);
      context.globalAlpha = 1;
    }
  }
  return [colour, height];
}

function paintSlate(random, shadeList) {
  const [colour, paint, height, raise] = paintBlocks(random, {rows: 10, columns: 9, gap: 4, shadeList, mortar: "#14161c", jitter: 0.2, round: 9});
  // each row lies on the one below it: its lower edge is high and throws a shadow
  for (let row = 0; row < 10; row += 1) {
    const top = (row * SIZE) / 10;
    for (const [context, fade] of [[paint, "rgba(0,0,0,0.55)"], [raise, "rgba(0,0,0,0.85)"]]) {
      const shade = context.createLinearGradient(0, top, 0, top + 30);
      shade.addColorStop(0, fade);
      shade.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = shade;
      context.fillRect(0, top, SIZE, 30);
    }
  }
  speckle(paint, random, 1500, 4, ["#0c0e12", "#8b93a3", "#59624a"], 0.3);
  speckle(paint, random, 30, 30, ["#4d5c34", "#10131a"], 0.18);
  return [colour, height];
}

function paintCobble(random) {
  const [colour, paint, height, raise] = paintBlocks(random, {rows: 17, columns: 13, gap: 3, shadeList: ["#66625d", "#5b5752", "#706a63", "#55524d"],
                                                              mortar: "#46423b", jitter: 0.9, round: 7});
  speckle(paint, random, 60, 46, ["#2e2b25", "#8b8478", "#4d5440"], 0.16);
  speckle(paint, random, 2000, 3, ["#1c1a16", "#a29a8c"], 0.3);
  speckle(raise, random, 800, 4, ["#000000", "#ffffff"], 0.2);
  return [colour, height];
}

// All materials of the town, by name. Each texture covers `tile` units of the world
export function buildMaterials() {
  const random = buildRandom(17);
  const materialDict = {};
  const add = (name, [colour, height], tile, {depth = 3, rough = 0.9, metal = 0, tint = 0xffffff} = {}) => {
    const material = new THREE.MeshStandardMaterial({map: buildTexture(colour, true), normalMap: buildTexture(buildNormalMap(height, depth), false),
                                                     roughness: rough, metalness: metal, color: tint});
    material.userData.tile = tile;
    materialDict[name] = material;
  };

  add("brickRed", paintBrick(random, ["#8e4231", "#7c3528", "#9c5340", "#6a2e24", "#a3614a"], "#b4a58f"), 4);
  add("brickOchre", paintBrick(random, ["#a8743c", "#95612f", "#b8864a", "#7d5430"], "#bfb098"), 4);
  add("brickDark", paintBrick(random, ["#4c3b36", "#5b463c", "#3d302d", "#6a4e40"], "#8c8476"), 4);
  add("plasterCream", paintPlaster(random, "#cbb58c"), 6, {depth: 2});
  add("plasterSage", paintPlaster(random, "#8b9a7c"), 6, {depth: 2});
  add("plasterRose", paintPlaster(random, "#b4766a"), 6, {depth: 2});
  add("plasterBlue", paintPlaster(random, "#6f8598"), 6, {depth: 2});
  add("timber", paintWood(random, ["#4a3020", "#3c2619", "#563826"]), 2);
  add("paint", paintWood(random, ["#d8cdb4", "#cbc0a6", "#e2d8c0"]), 2, {depth: 1.5, rough: 0.7});
  add("shutter", paintWood(random, ["#2f5a52", "#29504a", "#37655c"]), 2, {rough: 0.7});
  add("slateBlue", paintSlate(random, ["#414a5c", "#343c4d", "#4d576a", "#3a4050"]), 3, {depth: 4, rough: 0.45, metal: 0.15});
  add("slateRust", paintSlate(random, ["#6d3f34", "#5a332b", "#7c4a3a", "#4c2c27"]), 3, {depth: 4, rough: 0.6});
  add("stone", paintBrick(random, ["#8a857a", "#77736a", "#99948a"], "#5c574e"), 6);
  add("iron", paintPlaster(random, "#4b4a4c"), 3, {depth: 2, rough: 0.5, metal: 0.65});
  add("copper", paintPlaster(random, "#5f8a78"), 3, {depth: 2, rough: 0.45, metal: 0.55});
  add("cobble", paintCobble(random), 8, {depth: 4});

  for (const [name, tint] of [["pot", 0xa4543a], ["leaf", 0x3f6a34], ["clothWhite", 0xd9d4c8], ["clothRed", 0x9c3b34], ["clothBlue", 0x3b5c8c], ["clothGold", 0xbf8f3a]]) {
    materialDict[name] = new THREE.MeshStandardMaterial({color: tint, roughness: 0.95, side: THREE.DoubleSide});
    materialDict[name].userData.tile = 1;
  }
  return materialDict;
}
