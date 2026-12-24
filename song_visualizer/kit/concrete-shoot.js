// The young shoot that comes out of a broken slab: a thick bright stem that stands up out of the rubble with its head rolled in like a
// fist, and uncurls as it grows, two young leaves opening at its sides. The great thistle takes its place after it.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

const LONG = 56, ROUND = 14;

export function buildShoot() {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({color: 0x74bc22, roughness: 0.4, emissive: 0x0e2402});
  const tipSkin = new THREE.MeshStandardMaterial({color: 0xbcea52, roughness: 0.35, emissive: 0x1e3804});
  const geometry = new THREE.BufferGeometry();
  const places = new Float32Array((LONG + 1) * (ROUND + 1) * 3);
  geometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
  const index = [];
  for (let i = 0; i < LONG; i += 1) for (let j = 0; j < ROUND; j += 1) {
    const k = i * (ROUND + 1) + j;
    index.push(k, k + 1, k + ROUND + 1, k + 1, k + ROUND + 2, k + ROUND + 1);
  }
  geometry.setIndex(index);
  const stem = new THREE.Mesh(geometry, skin);
  stem.castShadow = stem.receiveShadow = true;
  stem.frustumCulled = false;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), tipSkin);
  tip.castShadow = true;
  group.add(stem, tip);
  // A young leaf, folded along its middle
  const blade = new THREE.PlaneGeometry(1, 1, 8, 12).translate(0, 0.5, 0);
  const spot = blade.attributes.position;
  for (let number = 0; number < spot.count; number += 1) {
    const x = spot.getX(number), y = spot.getY(number);
    spot.setXYZ(number, x * Math.sin(Math.PI * clamp(y * 0.92 + 0.04)) * 0.6, y, Math.abs(x) * 0.45 - y * y * 0.18);
  }
  blade.computeVertexNormals();
  const leafSkin = new THREE.MeshStandardMaterial({color: 0x56a818, roughness: 0.45, side: THREE.DoubleSide, emissive: 0x081a01});
  const leaves = [-1, 1].map((side) => {
    const leaf = new THREE.Mesh(blade, leafSkin);
    leaf.castShadow = true;
    group.add(leaf);
    return {leaf, side};
  });
  const points = Array.from({length: LONG + 1}, () => ({x: 0, y: 0, turn: 0}));

  // `up`: 0 nothing, 1 as tall as `high`; `open`: 0 the head rolled in, 1 straight
  group.show = (up, open, high, t) => {
    group.visible = up > 0.001;
    if (!group.visible) return;
    const long = high * (0.15 + 0.85 * up);
    let x = 0, y = -0.5, turn = 0;
    for (let i = 0; i <= LONG; i += 1) {
      const s = i / LONG;
      points[i] = {x, y, turn};
      // The upper third is rolled in on itself; as it opens the roll loosens from the foot upwards
      const curl = smooth(open * 1.1 + 0.3, open * 1.1 + 0.62, s) * (1 - smooth(0.9, 1, open));
      turn += (curl * 7.4 * s * s + Math.sin(s * 3 + t * 1.6) * 0.16 * (1 - up * 0.5)) * (2.2 / LONG);
      x += Math.sin(turn) * (long + 0.5) / LONG;
      y += Math.cos(turn) * (long + 0.5) / LONG;
    }
    for (let i = 0; i <= LONG; i += 1) {
      const s = i / LONG;
      const point = points[i];
      const radius = mix(0.27, 0.09, s) * (0.5 + 0.5 * up) * (1 + 0.06 * Math.sin(s * 40));
      for (let j = 0; j <= ROUND; j += 1) {
        const a = (j / ROUND) * Math.PI * 2;
        const ridge = radius * (1 + 0.14 * Math.cos(a * 7));
        places.set([point.x + Math.cos(a) * ridge * Math.cos(point.turn), point.y - Math.cos(a) * ridge * Math.sin(point.turn), Math.sin(a) * ridge], (i * (ROUND + 1) + j) * 3);
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    const end = points[LONG];
    tip.position.set(end.x, end.y, 0);
    tip.scale.setScalar((0.6 + 0.4 * up) * mix(1.25, 0.7, open));
    for (const {leaf, side} of leaves) {
      const at = points[Math.round(LONG * 0.42)];
      const out = smooth(0.1 + side * 0.06, 0.75 + side * 0.06, open);
      leaf.position.set(at.x, at.y, 0);
      leaf.scale.setScalar(high * 0.42 * (0.25 + 0.75 * out) * up);
      leaf.rotation.set(0.12, side * 0.5, side * mix(-0.08, -1.05, out) + Math.sin(t * 2 + side) * 0.04);
    }
  };
  group.show(0, 0, 1, 0);
  return group;
}
