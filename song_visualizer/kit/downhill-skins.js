// The painted skins of the effect `downhill`, each with its own relief: plaster, roof tiles, worn asphalt, leather, muddy rubber, a wiped
// windscreen, leaves and needles. All of them are drawn once from a seeded chance, so the same seed gives the same skin.
import * as THREE from "three";

let chance = Math.random;
export function seedSkins(random) { chance = random; }

function canvas(width, height, paint) {
  const own = document.createElement("canvas");
  Object.assign(own, {width, height});
  paint(own.getContext("2d"), width, height);
  return own;
}

function textureOf(image, {isColour = true, repeat = [1, 1]} = {}) {
  const texture = new THREE.CanvasTexture(image);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.anisotropy = 8;
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// the relief of a grey picture, light meaning high
function reliefOf(image, strength, repeat) {
  const {width, height} = image;
  const source = image.getContext("2d").getImageData(0, 0, width, height).data;
  const out = canvas(width, height, (pen) => {
    const data = pen.createImageData(width, height);
    const at = (x, y) => source[(((y + height) % height) * width + ((x + width) % width)) * 4] / 255;
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const size = Math.hypot(dx, dy, 1);
      data.data.set([(dx / size * 0.5 + 0.5) * 255, (dy / size * 0.5 + 0.5) * 255, (1 / size * 0.5 + 0.5) * 255, 255], (y * width + x) * 4);
    }
    pen.putImageData(data, 0, 0);
  });
  return textureOf(out, {isColour: false, repeat});
}

function blot(pen, x, y, size, colour) {
  const soft = pen.createRadialGradient(x, y, 0, x, y, size);
  soft.addColorStop(0, colour);
  soft.addColorStop(1, colour.replace(/[\d.]+\)$/, "0)"));
  pen.fillStyle = soft;
  pen.fillRect(x - size, y - size, size * 2, size * 2);
}
const speckle = (pen, width, height, count, small, big, colour) => {
  for (let number = 0; number < count; number += 1) {
    pen.fillStyle = colour();
    pen.beginPath();
    pen.ellipse(chance() * width, chance() * height, small + chance() * (big - small), small + chance() * (big - small) * 0.7, chance() * 3, 0, 7);
    pen.fill();
  }
};
const crack = (pen, x, y, length, width, colour) => {
  pen.strokeStyle = colour;
  let way = chance() * 6.3;
  pen.lineWidth = width;
  pen.beginPath();
  pen.moveTo(x, y);
  for (let step = 0; step < length; step += 1) {
    way += (chance() - 0.5) * 1.1;
    x += Math.cos(way) * 7;
    y += Math.sin(way) * 7;
    pen.lineTo(x, y);
  }
  pen.stroke();
};

// plaster with damp stains, bare patches of stone and cracks
export function plaster(repeat) {
  const colour = canvas(512, 512, (pen) => {
    pen.fillStyle = "#f4f1ea"; pen.fillRect(0, 0, 512, 512);
    for (let number = 0; number < 60; number += 1) blot(pen, chance() * 512, chance() * 512, 30 + chance() * 90, `rgba(${110 + chance() * 60},${90 + chance() * 40},60,${0.1 + chance() * 0.2})`);
    speckle(pen, 512, 512, 2600, 0.6, 2.4, () => `rgba(90,70,55,${chance() * 0.28})`);
    for (let patch = 0; patch < 4; patch += 1) {
      const [x, y] = [chance() * 512, chance() * 512];
      for (let row = 0; row < 4; row += 1) for (let n = 0; n < 4; n += 1) {
        pen.fillStyle = `rgb(${150 + chance() * 50},${90 + chance() * 30},${60 + chance() * 20})`;
        if (chance() < 0.7) pen.fillRect(x + n * 22 + (row % 2) * 11 - 40, y + row * 11 - 20, 20, 9);
      }
    }
    for (let number = 0; number < 14; number += 1) crack(pen, chance() * 512, chance() * 512, 8 + chance() * 24, 1.4, "rgba(70,52,40,0.6)");
  });
  const height = canvas(512, 512, (pen) => {
    pen.drawImage(colour, 0, 0);
    pen.globalCompositeOperation = "saturation"; pen.fillStyle = "#000"; pen.fillRect(0, 0, 512, 512);
  });
  return {map: textureOf(colour, {repeat}), normalMap: reliefOf(height, 1.6, repeat)};
}

// rows of curved clay tiles, each a little other in colour
export function tiles(repeat) {
  const [across, down] = [10, 8];
  const height = canvas(320, 320, (pen) => {
    pen.fillStyle = "#000"; pen.fillRect(0, 0, 320, 320);
    for (let row = 0; row < down; row += 1) for (let n = -1; n <= across; n += 1) {
      const [x, y] = [n * 32 + (row % 2) * 16, row * 40];
      const round = pen.createLinearGradient(x, 0, x + 32, 0);
      round.addColorStop(0, "#222"); round.addColorStop(0.5, "#fff"); round.addColorStop(1, "#222");
      pen.fillStyle = round;
      pen.beginPath(); pen.moveTo(x + 1, y); pen.lineTo(x + 31, y); pen.lineTo(x + 31, y + 32); pen.quadraticCurveTo(x + 16, y + 44, x + 1, y + 32); pen.fill();
    }
  });
  const colour = canvas(320, 320, (pen) => {
    pen.fillStyle = "#6a6260"; pen.fillRect(0, 0, 320, 320);
    for (let row = 0; row < down; row += 1) for (let n = -1; n <= across; n += 1) {
      const [x, y] = [n * 32 + (row % 2) * 16, row * 40];
      const light = 175 + chance() * 80;
      pen.fillStyle = `rgb(${light},${light * (0.9 + chance() * 0.1)},${light * 0.9})`;
      pen.beginPath(); pen.moveTo(x + 1.5, y); pen.lineTo(x + 30.5, y); pen.lineTo(x + 30.5, y + 32); pen.quadraticCurveTo(x + 16, y + 43, x + 1.5, y + 32); pen.fill();
      pen.fillStyle = "rgba(40,20,10,0.45)"; pen.fillRect(x, y, 32, 7);
    }
    speckle(pen, 320, 320, 220, 1, 5, () => `rgba(80,110,50,${chance() * 0.4})`);
  });
  return {map: textureOf(colour, {repeat}), normalMap: reliefOf(height, 3.2, repeat)};
}

// worn asphalt: across the picture is across the road, so the two worn tyre tracks and the oil stripe stay in their lanes
export function asphalt() {
  const paint = (isHeight) => canvas(512, 1024, (pen) => {
    pen.fillStyle = isHeight ? "#888" : "#cfcbc6"; pen.fillRect(0, 0, 512, 1024);
    for (let number = 0; number < 9000; number += 1) {
      const light = isHeight ? 60 + chance() * 190 : 130 + chance() * 125;
      pen.fillStyle = `rgba(${light},${light},${light * 0.97},${0.55})`;
      pen.fillRect(chance() * 512, chance() * 1024, 1.5 + chance() * 3, 1.5 + chance() * 3);
    }
    if (!isHeight) for (const x of [96, 178, 334, 416]) for (let y = 0; y < 1024; y += 24) blot(pen, x + Math.sin(y / 90) * 7, y, 30, `rgba(40,36,34,${0.1 + chance() * 0.14})`);
    for (let number = 0; number < 6; number += 1) {
      const [x, y, w, h] = [chance() * 430, chance() * 900, 50 + chance() * 110, 40 + chance() * 130];
      pen.fillStyle = isHeight ? "#999" : `rgba(105,100,96,${0.25 + chance() * 0.2})`;
      pen.beginPath(); pen.moveTo(x, y + 8); pen.lineTo(x + w * 0.8, y); pen.lineTo(x + w, y + h * 0.7); pen.lineTo(x + w * 0.2, y + h); pen.closePath(); pen.fill();
      pen.strokeStyle = isHeight ? "#666" : "rgba(50,46,44,0.4)"; pen.lineWidth = 1.5; pen.stroke();
    }
    for (let number = 0; number < 22; number += 1) crack(pen, chance() * 512, chance() * 1024, 6 + chance() * 26, 1.8, isHeight ? "#111" : "rgba(40,36,34,0.75)");
    speckle(pen, 512, 1024, 340, 1.5, 5, () => (isHeight ? "#fff" : `rgba(${190 + chance() * 60},${180 + chance() * 50},160,0.95)`));
    // the black marks of a car that once braked here
    if (!isHeight) for (const x of [150, 260]) { pen.strokeStyle = "rgba(20,18,18,0.5)"; pen.lineWidth = 16; pen.beginPath(); pen.moveTo(x, 250); pen.bezierCurveTo(x + 20, 420, x - 40, 520, x + 60, 700); pen.stroke(); }
  });
  return {map: textureOf(paint(false)), normalMap: reliefOf(paint(true), 1.4, [1, 1])};
}

// leather with creases and worn light ridges
export function leather(base) {
  const height = canvas(256, 256, (pen) => {
    pen.fillStyle = "#999"; pen.fillRect(0, 0, 256, 256);
    for (let number = 0; number < 130; number += 1) crack(pen, chance() * 256, chance() * 256, 3 + chance() * 9, 1.5 + chance() * 2, "rgba(30,30,30,0.6)");
    speckle(pen, 256, 256, 900, 0.8, 2, () => `rgba(255,255,255,${chance() * 0.3})`);
  });
  const colour = canvas(256, 256, (pen) => {
    pen.fillStyle = base; pen.fillRect(0, 0, 256, 256);
    for (let number = 0; number < 40; number += 1) blot(pen, chance() * 256, chance() * 256, 12 + chance() * 40, chance() < 0.5 ? "rgba(255,220,180,0.22)" : "rgba(30,10,0,0.3)");
    pen.globalAlpha = 0.35; pen.globalCompositeOperation = "multiply"; pen.drawImage(height, 0, 0);
  });
  return {map: textureOf(colour), normalMap: reliefOf(height, 2.4, [1, 1])};
}

// black rubber with dried mud
export function mud() {
  const colour = canvas(256, 256, (pen) => {
    pen.fillStyle = "#1a1a1e"; pen.fillRect(0, 0, 256, 256);
    for (let number = 0; number < 46; number += 1) blot(pen, chance() * 256, chance() * 256, 8 + chance() * 30, `rgba(${120 + chance() * 40},${90 + chance() * 30},55,${0.35 + chance() * 0.5})`);
    speckle(pen, 256, 256, 700, 0.6, 2.6, () => `rgba(170,140,95,${chance() * 0.8})`);
  });
  return {map: textureOf(colour, {repeat: [3, 1]}), normalMap: reliefOf(colour, 2, [3, 1])};
}

// a dusty windscreen with the clear fan the wiper left
export function screen() {
  const colour = canvas(512, 256, (pen) => {
    pen.fillStyle = "rgba(216,200,170,0.6)"; pen.fillRect(0, 0, 512, 256);
    speckle(pen, 512, 256, 900, 0.5, 2.5, () => `rgba(150,120,80,${chance() * 0.8})`);
    pen.globalCompositeOperation = "destination-out";
    pen.fillStyle = "rgba(0,0,0,0.85)";
    pen.beginPath(); pen.arc(170, 275, 230, Math.PI * 1.1, Math.PI * 1.82); pen.arc(170, 275, 80, Math.PI * 1.82, Math.PI * 1.1, true); pen.fill();
    pen.globalCompositeOperation = "source-over";
    pen.strokeStyle = "rgba(190,170,140,0.8)"; pen.lineWidth = 4; pen.beginPath(); pen.arc(170, 275, 232, Math.PI * 1.1, Math.PI * 1.82); pen.stroke();
    pen.strokeStyle = "rgba(255,255,255,0.45)"; pen.lineWidth = 14; pen.beginPath(); pen.moveTo(330, 20); pen.lineTo(270, 230); pen.moveTo(375, 20); pen.lineTo(330, 180); pen.stroke();
  });
  return textureOf(colour);
}

// one spray of leaves, or one bough of needles, cut out
export function foliage(kind) {
  const colour = canvas(128, 128, (pen) => {
    if (kind === "needle") {
      pen.strokeStyle = "#4a3020"; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(4, 64); pen.lineTo(118, 64); pen.stroke();
      for (let number = 0; number < 170; number += 1) {
        const x = 6 + chance() * 112;
        const half = chance() < 0.5 ? -1 : 1;
        const long = (1 - x / 150) * (26 + chance() * 30);
        pen.strokeStyle = `rgb(${20 + chance() * 30},${80 + chance() * 60},${55 + chance() * 30})`; pen.lineWidth = 2.6;
        pen.beginPath(); pen.moveTo(x, 64); pen.lineTo(x + long * 0.55, 64 + half * long); pen.stroke();
      }
      return;
    }
    for (let number = 0; number < 34; number += 1) {
      const [a, r] = [chance() * 6.3, Math.sqrt(chance()) * 50];
      const [x, y, turn] = [64 + Math.cos(a) * r, 64 + Math.sin(a) * r, chance() * 6.3];
      const light = 0.7 + chance() * 0.6;
      const [red, green, blue] = kind === "olive" ? [130, 160, 100] : [70, 130, 50];
      pen.fillStyle = `rgb(${red * light},${green * light},${blue * light})`;
      pen.beginPath(); pen.ellipse(x, y, 13, kind === "olive" ? 4 : 7, turn, 0, 7); pen.fill();
      pen.strokeStyle = "rgba(220,240,170,0.6)"; pen.lineWidth = 1; pen.beginPath(); pen.moveTo(x - Math.cos(turn) * 11, y - Math.sin(turn) * 11); pen.lineTo(x + Math.cos(turn) * 11, y + Math.sin(turn) * 11); pen.stroke();
    }
  });
  return new THREE.MeshStandardMaterial({map: textureOf(colour), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75});
}

// a soft round mark: dust, foam, a lamp's mirror on the wet road
export function puffTexture() {
  return textureOf(canvas(128, 128, (pen) => {
    for (let number = 0; number < 26; number += 1) blot(pen, 64 + (chance() - 0.5) * 50, 64 + (chance() - 0.5) * 50, 16 + chance() * 30, "rgba(255,255,255,0.2)");
  }));
}
