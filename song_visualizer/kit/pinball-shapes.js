// Shapes and paints of the effect `pinball`: lofts, tubes, canvas pictures, and a bin that joins all parts of one paint into one mesh.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {clamp} from "./song.js";

const holder = new THREE.Object3D();

// A moved, turned and scaled copy of a shape
export function place(geometry, {x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, order = "XYZ"} = {}) {
  holder.position.set(x, y, z);
  holder.rotation.set(rx, ry, rz, order);
  holder.scale.set(sx, sy, sz);
  holder.updateMatrix();
  return geometry.clone().applyMatrix4(holder.matrix);
}

export const box = (width, height, depth, round = 0, steps = 2) => (round > 0 ? new RoundedBoxGeometry(width, height, depth, steps, round) : new THREE.BoxGeometry(width, height, depth));
export const can = (top, bottom, height, sides = 24, isOpen = false) => new THREE.CylinderGeometry(top, bottom, height, sides, 1, isOpen);
export const ball = (radius, wide = 20, high = 14) => new THREE.SphereGeometry(radius, wide, high);
export const ring = (radius, thick, around = 48, sides = 10, arc = Math.PI * 2) => new THREE.TorusGeometry(radius, thick, sides, around, arc);
export const lathe = (pairList, sides = 40) => new THREE.LatheGeometry(pairList.map(([wide, high]) => new THREE.Vector2(wide, high)), sides);

export function tube(pointList, radius, {sides = 8, steps = 0, closed = false} = {}) {
  const path = new THREE.CatmullRomCurve3(pointList.map((point) => (point.isVector3 ? point : new THREE.Vector3(...point))), closed, "centripetal");
  return new THREE.TubeGeometry(path, steps || pointList.length * 8, radius, sides, closed);
}

// A straight round bar from one place to another
export function bar(from, to, radius, sides = 8) {
  const one = new THREE.Vector3(...from);
  const two = new THREE.Vector3(...to);
  const way = two.clone().sub(one);
  const geometry = new THREE.CylinderGeometry(radius, radius, way.length(), sides, 1);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
  return geometry.translate((one.x + two.x) / 2, (one.y + two.y) / 2, (one.z + two.z) / 2);
}

export function spring(radius, height, turns, thick, sides = 8) {
  const list = [];
  for (let step = 0; step <= turns * 16; step += 1) {
    const share = step / (turns * 16);
    const at = share * turns * Math.PI * 2;
    list.push(new THREE.Vector3(Math.cos(at) * radius, share * height, Math.sin(at) * radius));
  }
  return tube(list, thick, {sides, steps: turns * 24});
}

// A skin over rings of the same number of points. `groupOf(ring, edge)` picks the paint of a piece
export function loft(ringList, {groupOf = () => 0, groups = 1, isCapped = true} = {}) {
  const count = ringList[0].length;
  const spotList = [];
  const uvList = [];
  const indexList = Array.from({length: groups}, () => []);
  ringList.forEach((points, number) => points.forEach((point, edge) => {
    spotList.push(point.x, point.y, point.z);
    uvList.push(number / (ringList.length - 1), edge / (count - 1));
  }));
  for (let number = 0; number < ringList.length - 1; number += 1) {
    for (let edge = 0; edge < count - 1; edge += 1) {
      const first = number * count + edge;
      indexList[groupOf(number, edge)].push(first, first + count, first + 1, first + 1, first + count, first + count + 1);
    }
  }
  if (isCapped) {
    for (const [number, isFirst] of [[0, true], [ringList.length - 1, false]]) {
      const middle = ringList[number].reduce((sum, point) => sum.add(point), new THREE.Vector3()).divideScalar(count);
      const hub = spotList.length / 3;
      spotList.push(middle.x, middle.y, middle.z);
      uvList.push(0.5, 0.5);
      for (let edge = 0; edge < count - 1; edge += 1) {
        const [one, two] = [number * count + edge, number * count + edge + 1];
        indexList[0].push(hub, ...(isFirst ? [one, two] : [two, one]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spotList, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvList, 2));
  geometry.setIndex(indexList.flat());
  let start = 0;
  indexList.forEach((list, number) => { geometry.addGroup(start, list.length, number); start += list.length; });
  geometry.computeVertexNormals();
  return geometry;
}

// A smooth line through [x, value] pairs, read at any x
export function curveOf(pairList) {
  const slope = pairList.map(([x, value], number) => {
    const [before, after] = [pairList[number - 1] ?? [x, value], pairList[number + 1] ?? [x, value]];
    return (after[1] - before[1]) / (after[0] - before[0] || 1);
  });
  return (x) => {
    const found = pairList.findIndex((pair) => pair[0] >= x);
    if (found === 0) return pairList[0][1];
    if (found < 0) return pairList.at(-1)[1];
    const [[x0, one], [x1, two]] = [pairList[found - 1], pairList[found]];
    const wide = x1 - x0;
    const s = clamp((x - x0) / wide);
    const [s2, s3] = [s * s, s * s * s];
    return (2 * s3 - 3 * s2 + 1) * one + (s3 - 2 * s2 + s) * wide * slope[found - 1] + (-2 * s3 + 3 * s2) * two + (s3 - s2) * wide * slope[found];
  };
}

export function picture(width, height, paint, {isColour = true, isRepeated = false} = {}) {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  if (isRepeated) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// Letters of a sign, centred, shrunk until they fit
export function letters(pen, text, x, y, size, widest, {colour = "#fff", weight = 900, family = "Arial Black, Arial, sans-serif", edge = null} = {}) {
  let high = size;
  do { pen.font = `${weight} ${high}px ${family}`; high -= 2; } while (pen.measureText(text).width > widest && high > 8);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  if (edge) { pen.strokeStyle = edge; pen.lineWidth = high * 0.14; pen.lineJoin = "round"; pen.strokeText(text, x, y); }
  pen.fillStyle = colour;
  pen.fillText(text, x, y);
}

export const gloss = (colour, more = {}) => new THREE.MeshPhysicalMaterial({color: colour, roughness: 0.28, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.12, ...more});
export const matte = (colour, more = {}) => new THREE.MeshStandardMaterial({color: colour, roughness: 0.75, metalness: 0, ...more});
export const metal = (colour, roughness = 0.14, more = {}) => new THREE.MeshStandardMaterial({color: colour, metalness: 1, roughness, ...more});
export const lamp = (colour, power = 1, more = {}) => new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power), ...more});

// Collects shapes by their paint and makes one mesh of each, so a whole machine costs a few draws
export function buildBin() {
  const byPaint = new Map();
  return {
    add(geometry, paint, spot) {
      const one = spot ? place(geometry, spot) : geometry.clone();
      const flat = one.index ? one.toNonIndexed() : one;
      for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "uv"].includes(name)) flat.deleteAttribute(name);
      flat.clearGroups();
      if (!byPaint.has(paint)) byPaint.set(paint, []);
      byPaint.get(paint).push(flat);
    },
    finish(group, {isShadowed = true} = {}) {
      for (const [paint, list] of byPaint) {
        const mesh = new THREE.Mesh(mergeGeometries(list), paint);
        mesh.castShadow = mesh.receiveShadow = isShadowed && !paint.isMeshBasicMaterial && !paint.transparent;
        group.add(mesh);
      }
      byPaint.clear();
      return group;
    },
  };
}
