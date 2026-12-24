// A patch of paving that something breaks through: irregular pieces with torn edges that bulge, crack apart, stand up on their outer
// edge and crash back, as a formula of one number `p` (0 whole, 1 broken for good), so any moment can be drawn alone.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

// The same crooked line for both pieces that share it: every point is pushed by a rule of its own place
const crook = (x, z, amount) => [x + (Math.sin(z * 4.1 + x * 1.7) * 0.6 + Math.sin(z * 11.3 - x * 5.2) * 0.4) * amount,
                                 z + (Math.sin(x * 3.7 - z * 2.3) * 0.6 + Math.sin(x * 12.7 + z * 4.9) * 0.4) * amount];

// The part of `polygon` that is nearer to `own` than to `other`
function clip(polygon, own, other) {
  const nx = other[0] - own[0], nz = other[1] - own[1];
  const edge = (nx * (own[0] + other[0]) + nz * (own[1] + other[1])) / 2;
  const out = [];
  polygon.forEach((a, number) => {
    const b = polygon[(number + 1) % polygon.length];
    const fa = a[0] * nx + a[1] * nz - edge, fb = b[0] * nx + b[1] * nz - edge;
    if (fa <= 0) out.push(a);
    if (fa * fb < 0) out.push([a[0] + (b[0] - a[0]) * (fa / (fa - fb)), a[1] + (b[1] - a[1]) * (fa / (fa - fb))]);
  });
  return out;
}

// One piece as a solid: a flat top at 0 (round its own middle) and rough sides down to `-thick`
function pieceShape(outline, middle, thick, random) {
  const top = outline.map(([x, z]) => new THREE.Vector2(x - middle[0], z - middle[1]));
  const faces = THREE.ShapeUtils.triangulateShape(top, []);
  const lid = [], under = [];
  for (const face of faces) {
    const [a, b, c] = face.map((number) => top[number]);
    const flip = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
    for (const one of flip ? [a, c, b] : [a, b, c]) lid.push(one.x, 0, one.y);
    for (const one of flip ? [a, b, c] : [a, c, b]) under.push(one.x * 0.93, -thick, one.y * 0.93);
  }
  let area = 0;
  top.forEach((a, number) => { const b = top[(number + 1) % top.length]; area += a.x * b.y - b.x * a.y; });
  const side = [];
  const waist = top.map((one) => new THREE.Vector3(one.x * (1.02 + random() * 0.07), -thick * (0.3 + random() * 0.4), one.y * (1.02 + random() * 0.07)));
  top.forEach((a, number) => {
    const next = (number + 1) % top.length, b = top[next];
    const rows = [[[a.x, 0, a.y], [b.x, 0, b.y]], [waist[number].toArray(), waist[next].toArray()], [[a.x * 0.93, -thick, a.y * 0.93], [b.x * 0.93, -thick, b.y * 0.93]]];
    for (let row = 0; row < 2; row += 1) {
      const [p, q] = rows[row], [r, s] = rows[row + 1];
      const list = area > 0 ? [p, q, r, q, s, r] : [p, r, q, q, r, s];
      for (const one of list) side.push(...one);
    }
  });
  const make = (list) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    geometry.computeVertexNormals();
    return geometry;
  };
  return {lid: make(lid), body: mergeGeometries([make(side), make(under)])};
}

// `wide` by `deep` units round 0, broken round `heart` (x, z). `lidMaterial` is the walked face, `tornMaterial` the fresh break
export function buildBreak({wide, deep, count, heart = [0, 0], reach = Math.min(wide, deep) * 0.5, thick = 0.55, lidMaterial, tornMaterial, random}) {
  const seeds = [];
  // Small pieces near the heart, large ones far from it
  for (let tries = 0; seeds.length < count && tries < count * 60; tries += 1) {
    const x = (random() - 0.5) * wide, z = (random() - 0.5) * deep;
    const gap = 0.35 + Math.min(1, Math.hypot(x - heart[0], z - heart[1]) / reach) * Math.sqrt((wide * deep) / count) * 0.8;
    if (seeds.every(([a, b]) => Math.hypot(a - x, b - z) > gap)) seeds.push([x, z]);
  }
  const group = new THREE.Group();
  const pieces = seeds.map((seed) => {
    let cell = [[-wide / 2, -deep / 2], [wide / 2, -deep / 2], [wide / 2, deep / 2], [-wide / 2, deep / 2]];
    for (const other of seeds) if (other !== seed) cell = clip(cell, seed, other);
    const outline = [];
    cell.forEach((a, number) => {
      const b = cell[(number + 1) % cell.length];
      const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.28));
      for (let step = 0; step < steps; step += 1) {
        const x = mix(a[0], b[0], step / steps), z = mix(a[1], b[1], step / steps);
        const isRim = Math.abs(Math.abs(x) - wide / 2) < 0.02 || Math.abs(Math.abs(z) - deep / 2) < 0.02;
        outline.push(isRim ? [x, z] : crook(x, z, 0.11));
      }
    });
    const middle = [outline.reduce((sum, one) => sum + one[0], 0) / outline.length, outline.reduce((sum, one) => sum + one[1], 0) / outline.length];
    const shape = pieceShape(outline, middle, thick * (0.85 + random() * 0.3), random);
    const piece = new THREE.Group();
    for (const [geometry, material] of [[shape.lid, lidMaterial], [shape.body, tornMaterial]]) {
      // The face is laid by the street's places, so neighbours show one unbroken pavement until they part
      geometry.translate(middle[0], 0, middle[1]);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(-middle[0], 0, -middle[1]);
      mesh.castShadow = mesh.receiveShadow = true;
      piece.add(mesh);
    }
    group.add(piece);
    const away = Math.hypot(middle[0] - heart[0], middle[1] - heart[1]);
    const out = new THREE.Vector3(middle[0] - heart[0], 0, middle[1] - heart[1]).normalize();
    const half = Math.max(...outline.map(([x, z]) => (x - middle[0]) * out.x + (z - middle[1]) * out.z));
    return {piece, away, out, half, home: new THREE.Vector3(middle[0], 0, middle[1]), lean: random() - 0.5, spin: random() - 0.5, chance: random(),
            tiny: away < reach * 0.3 && half < reach * 0.2};
  });

  const axis = new THREE.Vector3(), spot = new THREE.Vector3(), hinge = new THREE.Vector3(), turn = new THREE.Quaternion(), extra = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  // `p`: how far the break has gone. `lift`: a passing heave of the beat
  group.show = (p, lift = 0) => {
    for (const one of pieces) {
      const near = clamp(1 - one.away / reach);
      const bulge = smooth(0, 0.3, p), tear = smooth(0.28, 0.42, p), rise = smooth(0.34, 0.62, p), crash = smooth(0.66, 0.82, p);
      const settle = p > 0.82 ? Math.exp(-(p - 0.82) * 22) * Math.abs(Math.sin((p - 0.82) * 55)) * 0.12 : 0;
      const dome = near ** 1.4;
      spot.copy(one.home);
      spot.y += bulge * dome * reach * 0.2 + lift * dome + (p === 0 ? 0 : 0.012 * bulge * one.chance);
      // The dome leans each piece outward
      axis.crossVectors(up, one.out);
      const slope = bulge * Math.sin(Math.PI * clamp(one.away / reach)) * 0.3;
      // Positive turn about this axis lifts the inner edge of the piece, round its outer edge
      const stands = near ** 0.8 * rise * (1.25 - 0.55 * crash * (0.5 + one.chance)) + settle * near;
      hinge.copy(one.out).multiplyScalar(one.half);
      turn.setFromAxisAngle(axis, slope * (1 - rise) - stands);
      turn.multiply(extra.setFromAxisAngle(one.out, one.lean * (tear * near * 0.5)));
      // round the outer edge: the middle moves so that the hinge stays
      spot.add(hinge).sub(axis.copy(hinge).applyQuaternion(turn));
      spot.addScaledVector(one.out, tear * near * reach * 0.09);
      spot.y += rise * near * reach * 0.06 * (1 - crash * 0.6);
      if (one.tiny) {
        // The pieces over the heart are thrown out and lie where they fall
        const flight = clamp((p - 0.34) / 0.44);
        const far = reach * (0.45 + one.chance * 0.5);
        spot.copy(one.home).addScaledVector(one.out, far * flight);
        spot.y = bulge * dome * reach * 0.2 * (1 - flight) + 4 * flight * (1 - flight) * reach * (0.45 + one.chance * 0.4) + flight * 0.3;
        turn.setFromAxisAngle(axis.set(one.spin, one.lean, 0.5).normalize(), flight * (4 + one.spin * 6));
      }
      one.piece.position.copy(spot);
      one.piece.quaternion.copy(turn);
    }
  };
  group.show(0);
  return group;
}
