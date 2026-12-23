// What the parts of the abyss share: noise, painted textures, and a loft that wraps a skin round rings along a line.
import * as THREE from "three";
import {clamp, mix} from "./song.js";

// A smooth noise of one to three numbers, 0 to 1
const hash = (x, y, z) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, y = 0, z = 0) {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [x - ix, y - iy, z - iz].map((v) => v * v * (3 - 2 * v));
  const at = (dy, dz) => mix(hash(ix, iy + dy, iz + dz), hash(ix + 1, iy + dy, iz + dz), fx);
  return mix(mix(at(0, 0), at(1, 0), fy), mix(at(0, 1), at(1, 1), fy), fz);
}
export const fbm = (x, y = 0, z = 0) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;

// A texture painted by `paint(pen, width, height)`
export function paintTexture(width, height, paint, {isColour = true, repeat = [1, 1]} = {}) {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.anisotropy = 4;

  return texture;
}

// Spots and streaks of dirt over a base colour
export function paintGrime(pen, width, height, base, spotList, random) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, width, height);
  for (const [colour, count, size, alpha] of spotList) {
    pen.fillStyle = colour;
    for (let number = 0; number < count; number += 1) {
      pen.globalAlpha = alpha * (0.4 + random() * 0.6);
      pen.beginPath();
      pen.ellipse(random() * width, random() * height, size * (0.3 + random()), size * (0.3 + random() * 1.4), random() * 3, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.globalAlpha = 1;
}

// Branching cracks, white on black
export function paintCracks(pen, width, height, count, random, {length = 16, thick = 3.2} = {}) {
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, width, height);
  pen.strokeStyle = "#fff";
  pen.lineCap = "round";
  const walk = (x, y, turn, steps, wide) => {
    for (let step = 0; step < steps; step += 1) {
      turn += (random() - 0.5) * 1.3;
      const [nextX, nextY] = [x + Math.cos(turn) * 13, y + Math.sin(turn) * 13];
      pen.lineWidth = Math.max(0.6, wide * (1 - step / steps));
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(nextX, nextY);
      pen.stroke();
      [x, y] = [nextX, nextY];
      if (random() < 0.12) walk(x, y, turn + (random() < 0.5 ? 1.1 : -1.1), Math.floor(steps / 2), wide * 0.6);
    }
  };
  for (let number = 0; number < count; number += 1) walk(random() * width, random() * height, random() * Math.PI * 2, length, thick);
}

// A skin over rings. `ringAt(v, angle)` gives [x, y, z] for v from 0 to 1 and an angle round the ring
export function loft(ringAt, rows, around, {closed = true} = {}) {
  const spotList = [];
  const uvList = [];
  const indexList = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let step = 0; step <= around; step += 1) {
      const angle = (step % (closed ? around : around + 1)) / around * Math.PI * 2;
      spotList.push(...ringAt(row / rows, angle));
      uvList.push(step / around, row / rows);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let step = 0; step < around; step += 1) {
      const a = row * (around + 1) + step;
      const b = a + around + 1;
      indexList.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvList, 2));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();

  return geometry;
}

// The value of a list of [place, value...] at `at`, smooth between the entries
export function readKeys(keyList, at, column = 1) {
  if (at <= keyList[0][0]) return keyList[0][column];
  for (let place = 1; place < keyList.length; place += 1) {
    if (at > keyList[place][0]) continue;
    const [low, high] = [keyList[place - 1], keyList[place]];
    const share = clamp((at - low[0]) / (high[0] - low[0]));
    return mix(low[column], high[column], share * share * (3 - 2 * share));
  }
  return keyList.at(-1)[column];
}

// A soft round spot of light or haze
export const softDot = () => paintTexture(128, 128, (pen) => {
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.35, "rgba(255,255,255,0.45)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);
});

export const buildGlow = (map, colour, size, opacity = 1) => {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map, color: colour, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending}));
  sprite.scale.setScalar(size);
  return sprite;
};
