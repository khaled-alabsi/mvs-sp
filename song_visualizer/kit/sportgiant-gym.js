// The night gym at the giant's feet: racks, bars, plates and dumbbells of worn iron, no higher than his forearm, so one sees how big he is. The
// loose iron hops on the kick; in one great moment it leaves the floor, hangs in the air round him and falls on the drop.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

const GROUND = -9.75;          // the floor, just inside the picture's lower edge as the wide view sees it
const FLOATING_WIDE = 34;      // pieces that can fly in the wide picture ...
const FLOATING_TALL = 18;      // ... and in the tall one, where he leaves less room

// What the iron mirrors: a wall of fire behind it and one cold lamp before it
function buildMirror(renderer) {
  const room = new THREE.Scene();
  const add = (colour, x, y, z, wide, high) => {
    const light = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({color: new THREE.Color(...colour), side: THREE.DoubleSide}));
    light.position.set(x, y, z);
    light.lookAt(0, 0, 0);
    room.add(light);
  };
  add([5, 1.2, 0.15], 0, 2, -9, 24, 9);
  add([2.4, 0.5, 0.06], -10, 1, -4, 8, 7);
  add([2.4, 0.5, 0.06], 10, 1, -4, 8, 7);
  add([0.5, 0.9, 1.7], -7, 7, 8, 5, 3);
  const maker = new THREE.PMREMGenerator(renderer);
  const mirror = maker.fromScene(room, 0.03).texture;
  maker.dispose();

  return mirror;
}

// A plate of cast iron, lying on its side: rim, groove, hub and hole, turned on a lathe
function buildPlate(radius, thick) {
  const outline = [[0.13, -0.5], [0.24, -0.5], [0.27, -0.34], [0.72, -0.3], [0.78, -0.5], [0.97, -0.5], [1, -0.36], [1, 0.36], [0.97, 0.5], [0.78, 0.5], [0.72, 0.3], [0.27, 0.34], [0.24, 0.5], [0.13, 0.5], [0.13, -0.5]];
  return new THREE.LatheGeometry(outline.map(([out, up]) => new THREE.Vector2(out * radius, up * thick)), 40).rotateZ(Math.PI / 2);
}

function addBox(group, material, [wide, high, deep], [x, y, z]) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep), material);
  box.position.set(x, y, z);
  group.add(box);
}

function addBar(group, material, {x, y, z, long, plates, iron}) {
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, long, 12).rotateZ(Math.PI / 2), material);
  bar.position.set(x, y, z);
  group.add(bar);
  for (const way of [-1, 1]) plates.forEach(([radius, thick], place) => {
    const plate = new THREE.Mesh(buildPlate(radius, thick), iron);
    plate.position.set(x + way * (long / 2 - 0.25 - place * 0.24), y, z);
    group.add(plate);
  });
}

// A rack with a loaded bar in it
function buildRack(steel, iron) {
  const rack = new THREE.Group();
  for (const x of [-1.05, 1.05]) for (const z of [-0.6, 0.6]) addBox(rack, steel, [0.14, 4.1, 0.14], [x, 2.05, z]);
  for (const z of [-0.6, 0.6]) addBox(rack, steel, [2.24, 0.16, 0.14], [0, 4.05, z]);
  for (const x of [-1.05, 1.05]) { addBox(rack, steel, [0.12, 0.12, 1.2], [x, 4.05, 0]); addBox(rack, steel, [0.18, 0.12, 2.0], [x, 0.06, 0]); addBox(rack, steel, [0.1, 0.1, 0.5], [x, 2.5, 0.8]); }
  addBar(rack, steel, {x: 0, y: 2.62, z: 0.85, long: 3.9, plates: [[0.62, 0.2], [0.62, 0.2], [0.46, 0.16]], iron});

  return rack;
}

function buildBench(steel, leather) {
  const bench = new THREE.Group();
  addBox(bench, leather, [0.7, 0.2, 2.5], [0, 1.0, 0]);
  for (const z of [-0.9, 0.9]) { addBox(bench, steel, [0.12, 0.9, 0.12], [0, 0.45, z]); addBox(bench, steel, [0.9, 0.1, 0.14], [0, 0.05, z]); }

  return bench;
}

// One loose piece by its kind: a plate, a dumbbell with six-sided heads, or a kettlebell
function buildPiece(kind, steel, iron) {
  const piece = new THREE.Group();
  const add = (geometry, material, x = 0, y = 0, z = 0) => { const part = new THREE.Mesh(geometry, material); part.position.set(x, y, z); piece.add(part); };
  if (kind === "plate") add(buildPlate(0.72, 0.22), iron);
  if (kind === "dumbbell") {
    add(new THREE.CylinderGeometry(0.075, 0.075, 0.9, 12).rotateZ(Math.PI / 2), steel);
    for (const way of [-1, 1]) { add(new THREE.CylinderGeometry(0.36, 0.36, 0.42, 6).rotateZ(Math.PI / 2), iron, way * 0.56); add(new THREE.CylinderGeometry(0.27, 0.36, 0.09, 6).rotateZ(way * -Math.PI / 2), iron, way * 0.81); }
  }
  if (kind === "kettlebell") {
    add(new THREE.SphereGeometry(0.46, 28, 20).scale(1, 0.92, 1), iron);
    add(new THREE.TorusGeometry(0.27, 0.075, 12, 28, Math.PI * 1.25).rotateZ(-Math.PI * 0.125), iron, 0, 0.5);
  }

  return piece;
}

export function buildGym(renderer, random, isTall) {
  const gym = new THREE.Group();
  const mirror = buildMirror(renderer);
  const steel = new THREE.MeshStandardMaterial({color: 0x8d8f94, metalness: 1, roughness: 0.34, envMap: mirror});
  const iron = new THREE.MeshStandardMaterial({color: 0x3a3a3d, metalness: 0.92, roughness: 0.46, envMap: mirror});
  const leather = new THREE.MeshStandardMaterial({color: 0x191313, metalness: 0, roughness: 0.5, envMap: mirror});
  const rubber = new THREE.MeshStandardMaterial({color: 0x0b0a0b, metalness: 0.35, roughness: 0.38, envMap: mirror});
  const materialList = [steel, iron, leather, rubber];

  // 1. The floor, and what stands on it. In the tall picture he fills the width and only the flying iron is there: a floor would show as two flat orange corners
  if (!isTall) {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(80, 0.3, 16), rubber);
    floor.position.set(0, GROUND - 0.15, -0.5);
    gym.add(floor);
    for (const side of [-1, 1]) {
      const rack = buildRack(steel, iron);
      rack.position.set(side * 15.3, GROUND, -3.4);
      rack.rotation.y = side * -0.42;
      const second = buildRack(steel, iron);
      second.position.set(side * 20.2, GROUND, -5.2);
      second.rotation.y = side * -0.2;
      const bench = buildBench(steel, leather);
      bench.position.set(side * 18.1, GROUND, -1.8);
      bench.rotation.y = side * 0.9;
      gym.add(rack, second, bench);
    }
  }

  // 2. The loose iron: where it lies, and where it hangs once it flies. It never hangs before his arms, his chest or his face
  const kindList = ["plate", "dumbbell", "plate", "kettlebell", "dumbbell"];
  const pieceList = Array.from({length: isTall ? FLOATING_TALL : FLOATING_WIDE}, (_, number) => {
    const piece = buildPiece(kindList[number % kindList.length], steel, iron), side = number % 2 ? 1 : -1;
    const high = isTall ? 5 + random() * 9 : -7 + random() * 17;
    const nearest = isTall ? 4.9 : mix(13.4, 6.4, smooth(-1, 4, high));
    const farthest = isTall ? 7.4 : 18.4;
    gym.add(piece);

    return {piece, side, lies: [side * (12.4 + random() * 8), GROUND + 0.42, -1.6 + random() * 2.4], hangs: [side * (nearest + random() * (farthest - nearest)), high, -4 + random() * 4.5],
            size: 0.9 + random() * 0.9, turn: [random() * 6, random() * 6, random() * 6], spin: [random() - 0.5, random() - 0.5, random() - 0.5].map((one) => one * 1.5), late: random() * 0.22, hop: 0.25 + random() * 0.75};
  });

  // `flight`: {age, left} in seconds since the iron rose and until it falls, or null. `light` is how bright the fire is
  gym.show = ({t, kick, light, blue, flight}) => {
    materialList.forEach((material) => { material.envMapIntensity = 0.05 + light; });
    mirrorTint.lerpColors(WARM, COLD, blue);
    for (const {piece, lies, hangs, size, turn, spin, late, hop} of pieceList) {
      // it shoots up on the beat, hangs, and falls faster and faster at the end
      const up = flight ? (1 - Math.exp(-Math.max(0, flight.age - late) * 3.2)) * (1 - clamp(1 - flight.left / 0.55) ** 2) : 0;
      const beat = kick * hop;
      piece.position.set(...lies.map((from, axis) => mix(from, hangs[axis], up)));
      piece.position.y += up > 0 ? up * (0.3 * Math.sin(t * 0.9 + turn[0]) + beat * 0.55) : beat * 0.4;
      piece.rotation.set(...turn.map((from, axis) => (axis === 1 || up > 0 ? from + spin[axis] * up * Math.min(flight?.age ?? 0, 60) : 0)));
      piece.scale.setScalar(size * mix(0.62, 1.12, up));
      piece.visible = up > 0 || !isTall;
    }
  };
  const mirrorTint = new THREE.Color(), WARM = new THREE.Color(1, 1, 1), COLD = new THREE.Color(0.35, 0.8, 2.2);
  [steel, iron].forEach((material) => { material.onBeforeCompile = (shader) => {
    shader.uniforms.mirrorTint = {value: mirrorTint};
    shader.fragmentShader = shader.fragmentShader.replace("void main() {", "uniform vec3 mirrorTint;\nvoid main() {").replace("#include <opaque_fragment>", "outgoingLight *= mirrorTint;\n#include <opaque_fragment>");
  }; });

  return gym;
}
