// Shapes of the effect `houseparty`. A "piece" collects parts and merges them by material, so a chair or a stove is one
// movable thing drawn in a few calls.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {NO_SHADOW} from "./houseparty-materials.js";

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const colour = new THREE.Color();

// ---------- simple forms, all centred unless said ----------
export const box = (w, h, d, round = 0.012) => (round > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d));
export const cylinder = (top, bottom, high, sides = 18, open = false) => new THREE.CylinderGeometry(top, bottom, high, sides, 1, open);
export const ball = (r, wide = 18, high = 12) => new THREE.SphereGeometry(r, wide, high);
export const ring = (r, thick, arc = Math.PI * 2, sides = 8, along = 24) => new THREE.TorusGeometry(r, thick, sides, along, arc);
// a turned form from [radius, height] pairs
export const lathe = (profile, sides = 24) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
export const tube = (pointList, thick, sides = 7, along = 32) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pointList.map((p) => V(...p))), along, thick, sides);
export const plane = (w, h, across = 1, up = 1) => new THREE.PlaneGeometry(w, h, across, up);

// cloth that hangs in folds from its top edge at y = 0, wider and looser towards the foot
export function drape(width, high, folds, depth, pinch = 0) {
  const shape = new THREE.PlaneGeometry(width, high, folds * 8, 14).translate(0, -high / 2, 0);
  const spot = shape.attributes.position;
  for (let n = 0; n < spot.count; n += 1) {
    const x = spot.getX(n), y = spot.getY(n), down = -y / high;
    const waist = 1 - pinch * Math.exp(-((down - 0.62) ** 2) / 0.02);
    spot.setX(n, x * waist * (0.9 + down * 0.1));
    spot.setZ(n, Math.sin((x / width) * folds * Math.PI * 2 + down * 0.9) * depth * (0.45 + down * 0.55) + Math.sin(x * 23.0) * depth * 0.12);
  }
  shape.computeVertexNormals();
  return shape;
}

// a round table's cloth: flat on top, a skirt in folds
export function tableCloth(radius, fall, folds = 11) {
  const shape = lathe([[0.0001, 0], [radius * 0.6, 0], [radius, -0.004], [radius * 1.03, -0.05], [radius * 1.08, -fall * 0.55], [radius * 1.14, -fall]], folds * 8);
  const spot = shape.attributes.position;
  for (let n = 0; n < spot.count; n += 1) {
    const x = spot.getX(n), y = spot.getY(n), z = spot.getZ(n), down = Math.max(0, -y / fall);
    const turn = Math.atan2(z, x);
    const out = 1 + Math.sin(turn * folds) * 0.11 * down + Math.sin(turn * folds * 2.3 + 1) * 0.025 * down;
    spot.setXYZ(n, x * out, y - Math.max(0, Math.cos(turn * folds)) * 0.04 * down, z * out);
  }
  shape.computeVertexNormals();
  return shape;
}

// a leaf: pointed, folded along its rib, bent over at the tip; grows along +y from its stalk
export function leafShape(length, width) {
  const shape = new THREE.PlaneGeometry(width, length, 4, 8).translate(0, length / 2, 0);
  const spot = shape.attributes.position;
  for (let n = 0; n < spot.count; n += 1) {
    const x = spot.getX(n), y = spot.getY(n), share = y / length;
    const wide = Math.sin(Math.PI * Math.min(1, share * 0.92 + 0.04)) ** 0.8;
    spot.setXYZ(n, x * wide, y * (1 - share * share * 0.18), Math.abs(x) * wide * 0.5 + share * share * length * 0.3);
  }
  shape.computeVertexNormals();
  return shape;
}

// the uv of a part is laid on by its size in the world, so a board's grain is as wide on a shelf as on a floor
function layUv(shape, per) {
  const spot = shape.attributes.position, normal = shape.attributes.normal, uv = shape.attributes.uv;
  for (let n = 0; n < spot.count; n += 1) {
    const ax = Math.abs(normal.getX(n)), ay = Math.abs(normal.getY(n)), az = Math.abs(normal.getZ(n));
    const x = spot.getX(n), y = spot.getY(n), z = spot.getZ(n);
    if (ay >= ax && ay >= az) uv.setXY(n, x / per, z / per);
    else if (ax >= az) uv.setXY(n, z / per, y / per);
    else uv.setXY(n, x / per, y / per);
  }
}

const UV_SIZE = {wood: 1.1, matte: 1.6, cloth: 0.7, enamel: 0.9, metal: 1.4, brick: 1.5, plaster: 2.6, stripes: 1.3, sprigs: 1.2, fans: 1.3, tiles: 1.0, checks: 1.2, shade: 0.4};

export function buildPiece(materials) {
  const parts = new Map();
  const piece = {
    // `at`, `turn`, `size` place the part; `shape` is used up
    add(name, shape, tint = 0xffffff, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], keepUv = false) {
      const own = shape.index ? shape.toNonIndexed() : shape;
      const matrix = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(...size));
      own.applyMatrix4(matrix);
      if (UV_SIZE[name] && !keepUv) layUv(own, UV_SIZE[name]);
      colour.set(tint);
      const count = own.attributes.position.count, list = new Float32Array(count * 3);
      for (let n = 0; n < count; n += 1) list.set([colour.r, colour.g, colour.b], n * 3);
      own.setAttribute("color", new THREE.BufferAttribute(list, 3));
      if (!parts.has(name)) parts.set(name, []);
      parts.get(name).push(own);
      return piece;
    },
    build(room = -1) {
      const group = new THREE.Group();
      for (const [name, list] of parts) {
        const shape = mergeGeometries(list, false);
        shape.setAttribute("aRoom", new THREE.BufferAttribute(new Float32Array(shape.attributes.position.count).fill(room), 1));
        const mesh = new THREE.Mesh(shape, materials[name]);
        mesh.castShadow = !NO_SHADOW.has(name);
        mesh.receiveShadow = name !== "glow";
        if (name === "glass") mesh.renderOrder = 3;
        group.add(mesh);
      }
      return group;
    },
  };
  return piece;
}
