// What is seen from behind the windscreen of `campervan`: the frame, the curtains at the sides, the wheel with nobody at it,
// the short round hood and the road before it. It stands where the van stands, which is hidden meanwhile.
import * as THREE from "three";
import {V, surface, tube} from "./campervan-stuff.js";
import {mix} from "./song.js";

export function buildCab(stuff, scene) {
  const group = new THREE.Group();
  scene.add(group);
  const add = (geometry, kind, tint, at, turn, size) => stuff.part(group, geometry, kind, tint, at, turn, size);
  const X = 1.75;
  // the frame of the one pane, rounded at its corners, and the roof's lining over it
  const frame = [[-1.0, 1.62], [-1.04, 2.0], [-0.98, 2.42], [-0.82, 2.52], [0, 2.56], [0.82, 2.52], [0.98, 2.42], [1.04, 2.0], [1.0, 1.62]];
  add(tube(frame.map(([z, y]) => V(X, y, z)), 0.055, 10, 90), "chrome", 0xd8d4cc);
  add(tube(frame.map(([z, y]) => V(X + 0.01, y + (y > 2.2 ? 0.07 : 0), z * 1.08)), 0.075, 8, 90), "plastic", 0xe4d8b4);
  add(surface(8, 24, (u, v) => V(mix(0.2, X + 0.05, u), 2.62 + Math.sin(u * 2.4) * 0.08, mix(-1.3, 1.3, v))), "cloth", 0xd8c8a0);
  // the dashboard
  add(surface(10, 30, (u, v) => V(X - 0.5 + u * 0.56, 1.5 + Math.sin(u * 2.7) * 0.09 - (u < 0.08 ? (0.08 - u) * 2.5 : 0), mix(-1.3, 1.3, v))), "plastic", 0x2f7a78);
  add(new THREE.BoxGeometry(0.1, 0.5, 2.6), "plastic", 0x25605e, [X - 0.48, 1.08, 0]);
  for (const [z, r] of [[-0.55, 0.11], [-0.3, 0.07], [0.3, 0.05]]) {
    add(new THREE.CylinderGeometry(r, r, 0.04, 24), "plastic", 0xf0e4c4, [X - 0.53, 1.3, z], [0, 0, Math.PI / 2]);
    add(new THREE.TorusGeometry(r, 0.012, 8, 28), "chrome", 0xe8e4dc, [X - 0.555, 1.3, z], [0, Math.PI / 2, 0]);
  }
  // the wheel, with two spokes that hang low
  const wheel = new THREE.Group();
  wheel.position.set(1.08, 1.43, -0.42);
  wheel.rotation.z = 0.45;
  group.add(wheel);
  const rim = new THREE.Group();
  wheel.add(rim);
  stuff.part(rim, new THREE.TorusGeometry(0.25, 0.026, 10, 48), "plastic", 0xf0e6c8, [0, 0, 0], [0, Math.PI / 2, 0]);
  stuff.part(rim, new THREE.CylinderGeometry(0.06, 0.06, 0.06, 20), "chrome", 0xe0dcd4, [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const side of [-1, 1]) stuff.part(rim, tube([V(0, -0.03, side * 0.02), V(0.02, -0.14, side * 0.2)], 0.018, 6, 2), "plastic", 0xf0e6c8);
  // the hood: short, round, two colours, with the wipers lying on the sill
  const hood = (u, v) => { const z = mix(-1, 1, v), x = mix(X + 0.05, 3.25, u); return V(x, 1.52 - u ** 2.4 * 0.42 - z ** 4 * (0.2 + u * 0.16) + 0.05 * Math.cos(z * 1.6), z * mix(0.96, 0.68, u ** 2)); };
  add(surface(24, 40, (u, v) => hood(u, v)), "plastic", 0x3f918c);
  add(surface(24, 8, (u, v) => { const p = hood(u, 0.36 + v * 0.28); p.y += 0.012; return p; }), "plastic", 0xe8dcb4);
  for (const side of [-1, 1]) add(new THREE.SphereGeometry(0.09, 16, 10), "chrome", 0xe8e4dc, [2.95, 1.35, side * 0.74], [0, 0, 0], [1.4, 0.8, 1]);
  for (const z of [-0.45, 0.3]) add(tube([V(X + 0.08, 1.6, z), V(X + 0.07, 1.67, z + 0.22), V(X + 0.06, 1.7, z + 0.42)], 0.014, 5, 12), "matte", 0x1c1a16);
  // a seat with nobody in it, at the edge of the picture
  add(new THREE.CapsuleGeometry(0.16, 0.34, 6, 16), "cloth", 0x8a2a24, [0.95, 1.1, 0.86], [Math.PI / 2, 0, 0], [1, 1, 1.5]);
  // the curtains: tied to the sides, loose at their ends, blown by the window's wind
  const curtains = [-1, 1].map((side) => {
    const mesh = add(new THREE.PlaneGeometry(1, 1, 18, 18), "cloth", side < 0 ? 0xc8442c : 0xd8602c);
    mesh.userData = {side, uv: mesh.geometry.attributes.uv.array.slice()};
    mesh.frustumCulled = false;
    return mesh;
  });
  return {group,
    update(t, wind, beat) {
      rim.rotation.x = Math.sin(t * 1.3) * 0.16 + beat * 0.05;
      for (const mesh of curtains) {
        const {side, uv} = mesh.userData, position = mesh.geometry.attributes.position;
        for (let n = 0; n < position.count; n += 1) {
          const u = uv[n * 2], v = uv[n * 2 + 1];
          const wide = 0.12 + 0.3 * Math.abs(v - 0.3) ** 1.2 + (v < 0.3 ? (0.3 - v) * 0.4 : 0);
          const loose = Math.max(0, 0.3 - v) * 2;
          const flutter = Math.sin(t * 9 + v * 11 + side * 2) * 0.06 * wind * (loose + 0.15);
          position.setXYZ(n, X - 0.1 - Math.abs(Math.sin(u * 16)) * 0.035 - loose * 0.3 * wind, mix(1.5, 2.55, v) + flutter * 0.4, side * (1.04 - u * (wide + loose * 0.14 * wind)) + flutter);
        }
        position.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      }
    }};
}
