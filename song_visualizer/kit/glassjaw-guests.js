// The two small things that live beside the crocodile: a goldfish of orange glass and a wind bell of clear glass.
import * as THREE from "three";
import {buildGlass, buildLead, buildPlates} from "./glassjaw-glass.js";

const hex = (value) => new THREE.Color(value);

// a flat piece (a fin) has no lead behind it: from one side the lead would lie in front of the glass
function glassPiece(surface, options) {
  const made = buildPlates(surface, options), group = new THREE.Group();
  for (const [geometry, material] of options.closed === false ? [[made.glass, buildGlass()]] : [[made.glass, buildGlass()], [made.lead, buildLead()]]) {
    if (material.uniforms.uGlow) material.uniforms.uGlow.value = 0.3;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}

// a goldfish three units long, its head towards +x
export function buildGoldfish(random) {
  const group = new THREE.Group(), tail = new THREE.Group();
  const body = (u, v) => {
    const turn = v * Math.PI * 2, round = Math.sin(Math.PI * Math.min(0.97, 0.06 + u * 0.9)) ** 0.8;
    return new THREE.Vector3(-1.1 + u * 2.4, Math.cos(turn) * 0.72 * round, Math.sin(turn) * 0.4 * round);
  };
  group.add(glassPiece(body, {along: 9, across: 10, random, flip: true, paint: () => hex([0xff6a08, 0xff8a10, 0xffb018, 0xf04808][Math.floor(random() * 4)]), raise: 0.02}));
  const fan = (u, v) => new THREE.Vector3(-u * 1.3, (v - 0.5) * (0.25 + u * 1.7) - u * u * 0.15, Math.sin(v * 9) * 0.08 * u);
  tail.add(glassPiece(fan, {along: 3, across: 5, random, closed: false, paint: () => hex([0xff9a20, 0xffc850, 0xff5a10][Math.floor(random() * 3)]), raise: 0.02}));
  tail.position.x = -1.0;
  group.add(tail);
  const crest = (u, v) => new THREE.Vector3(0.5 - u * 1.1 - v * u * 0.4, 0.66 + v * 0.55 * Math.sin(u * Math.PI), 0);
  group.add(glassPiece(crest, {along: 4, across: 2, random, closed: false, paint: () => hex(0xff7a10), raise: 0.01}));
  for (const side of [1, -1]) {
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshBasicMaterial({color: 0xfff4d8}));
    white.position.set(0.75, 0.16, side * 0.3);
    const black = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({color: 0x101018}));
    black.position.set(0.8, 0.16, side * 0.43);
    group.add(white, black);
  }
  return {group, show(t) { tail.rotation.y = Math.sin(t * 9) * 0.45; group.rotation.z = Math.sin(t * 2.2) * 0.08; }};
}

// a wind bell hanging from a curved iron post, standing on the ground at y 0
export function buildBell(random) {
  const group = new THREE.Group(), hang = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({color: 0x2c3658, roughness: 0.4, metalness: 0.6});
  const post = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 5, 0], [0.3, 7, 0], [1.4, 7.6, 0], [2.4, 7.0, 0]].map((p) => new THREE.Vector3(...p))), 30, 0.14, 7);
  group.add(new THREE.Mesh(post, iron));
  const cup = (u, v) => {
    const turn = v * Math.PI * 2, wide = 0.08 + 0.95 * Math.sin(u * Math.PI * 0.5) ** 0.7 + 0.22 * u ** 8;
    return new THREE.Vector3(Math.cos(turn) * wide, -u * 1.6, Math.sin(turn) * wide);
  };
  hang.add(glassPiece(cup, {along: 4, across: 9, random, paint: () => hex([0x8ad8ff, 0xffd870, 0xc8fff0, 0xff8aa0][Math.floor(random() * 4)]), raise: 0.02}));
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 5).translate(0, -2.2, 0), iron);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10).translate(0, -1.6, 0), iron);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.5).translate(0, -4.1, 0), new THREE.MeshStandardMaterial({color: 0xe8405a, side: THREE.DoubleSide, roughness: 0.8}));
  hang.add(cord, clapper, paper);
  hang.position.set(2.4, 7.0, 0);
  group.add(hang);
  return {group, show(t, beat) { hang.rotation.z = Math.sin(t * 2.3) * 0.16 + beat * 0.12 * Math.sin(t * 11); hang.rotation.x = Math.sin(t * 1.7) * 0.1; paper.rotation.y = t * 1.3; }};
}
