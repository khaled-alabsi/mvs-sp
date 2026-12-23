// Old, used shapes: boxes with rounded and chipped edges, and a wear that dents any shape, so that nothing looks newly cut.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

const dent = (x, y, z) => Math.sin(x * 2.3 + y * 1.1 + Math.sin(z * 1.7)) * Math.sin(y * 2.9 - z * 1.3 + 2) * Math.sin(z * 2.1 + x * 0.7 + 4);

// Pushes every point in or out by so much; the same point always by the same, so no seam opens
export function wear(geometry, deep, scale = 1) {
  const spots = geometry.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    spots.setXYZ(index, x + dent(x * scale, y * scale, z * scale) * deep, y + dent(y * scale + 5, z * scale, x * scale) * deep, z + dent(z * scale + 9, x * scale, y * scale) * deep);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A block with a bevel round every edge, worn
export function roughBox(wide, high, deep, x = 0, y = 0, z = 0, worn = 0.07) {
  const bevel = Math.min(0.18, wide * 0.2, high * 0.2, deep * 0.2);
  const geometry = new RoundedBoxGeometry(wide, high, deep, 2, bevel).translate(x, y, z);
  return wear(geometry, Math.min(worn, high * 0.2, wide * 0.2), 1.3);
}
