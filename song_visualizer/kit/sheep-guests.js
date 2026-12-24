// The one guest: a shaggy dog on the roof of its hut. It barks on the beat and wags, then gives up and lays its head
// on its paws while the flock jumps on behind it.
import * as THREE from "three";
import {SURFACE, buildBlock, buildLeaf, buildLump} from "./sheep-props.js";
import {buildRandom, mix, smooth} from "./song.js";

export const SPOTS = {dog: [-3.9, 0, -1.6]};
const UP_X = new THREE.Vector3(1, 0, 0);

export function buildGuests(props) {
  const random = buildRandom(505);
  const spread = (from, to) => from + random() * (to - from);
  const ball = buildLump(1, 0, 4);
  const row = (parent, shape, surface, list) => {
    const made = props.row(shape, surface, list.length);
    list.forEach((item, n) => made.put(n, ...item));
    made.show();
    parent.add(made);
    return made;
  };
  // an egg of flesh with thousands of single hairs that lie along `lie`
  const furred = (parent, centre, radii, {count, long, hexes, lie = [0, -0.45, -1], skip = () => false, base = hexes[0]}) => {
    row(parent, ball, SURFACE.leaf, [[centre, radii, [0, 0, 0], base]]);
    const list = [];
    const out = new THREE.Vector3(), flow = new THREE.Vector3(...lie).normalize(), along = new THREE.Vector3();
    const turn = new THREE.Quaternion(), euler = new THREE.Euler();
    while (list.length < count) {
      out.set(spread(-1, 1), spread(-1, 1), spread(-1, 1));
      if (out.lengthSq() > 1 || out.lengthSq() < 0.04) continue;
      out.normalize();
      if (skip(out)) { count -= 1; continue; }
      along.copy(flow).addScaledVector(out, -out.dot(flow)).normalize().addScaledVector(out, spread(0.25, 0.7)).normalize();
      euler.setFromQuaternion(turn.setFromUnitVectors(UP_X, along), "YXZ");
      const big = long * spread(0.6, 1.4);
      list.push([[centre[0] + out.x * (radii[0] + big * 0.18), centre[1] + out.y * (radii[1] + big * 0.18), centre[2] + out.z * (radii[2] + big * 0.18)],
        [big, big * 0.16, big * 0.16], [euler.x, euler.y, euler.z], hexes[Math.floor(random() * hexes.length)]]);
    }
    row(parent, buildLeaf(), SURFACE.leaf, list);
  };
  const brown = [0xb47c3e, 0xc89452, 0x94602c, 0xd8aa6a], cream = [0xd8c09a, 0xe6d2ae, 0xc4a87c], dark = [0x6a4420, 0x7e522a, 0x54361a];

  const group = new THREE.Group();
  const dog = new THREE.Group();
  dog.position.set(...SPOTS.dog);
  group.add(dog);
  row(dog, buildBlock(), SURFACE.wood, [[[0, 0.3, 0], [0.9, 0.6, 0.8], [0, 0, 0], 0x7a5434],
    [[-0.27, 0.73, 0], [0.64, 0.06, 0.94], [0, 0, 0.55], 0x8a3224], [[0.27, 0.73, 0], [0.64, 0.06, 0.94], [0, 0, -0.55], 0x8a3224]]);
  row(dog, new THREE.CircleGeometry(0.2, 24), SURFACE.stone, [[[0, 0.27, 0.405], [1, 1.25, 1], [0, 0, 0], 0x0c0806]]);

  const hound = new THREE.Group(), head = new THREE.Group(), tail = new THREE.Group();
  hound.scale.setScalar(1.3);
  dog.add(hound);
  furred(hound, [0, 0.07, -0.1], [0.15, 0.135, 0.25], {count: 2400, long: 0.075, hexes: brown});
  furred(hound, [0, 0.1, 0.1], [0.13, 0.15, 0.13], {count: 900, long: 0.085, hexes: cream, lie: [0, -1, -0.2]});
  for (const side of [-1, 1]) {
    // the forelegs stretched out before it over the ridge, and the haunches
    furred(hound, [side * 0.085, -0.035, 0.2], [0.045, 0.04, 0.15], {count: 300, long: 0.035, hexes: brown, lie: [0, -0.2, -1]});
    furred(hound, [side * 0.09, -0.045, 0.34], [0.052, 0.036, 0.055], {count: 160, long: 0.022, hexes: cream, lie: [0, -0.2, 1]});
    furred(hound, [side * 0.14, -0.01, -0.22], [0.075, 0.11, 0.13], {count: 420, long: 0.06, hexes: brown, lie: [0, -1, -0.3]});
  }
  head.scale.setScalar(1.15);
  hound.add(head);
  furred(head, [0, 0, 0], [0.11, 0.105, 0.105], {count: 1100, long: 0.042, hexes: brown, lie: [0, -0.5, -1], skip: (out) => out.z > 0.75 && out.y < 0.35});
  furred(head, [0, -0.032, 0.11], [0.058, 0.048, 0.09], {count: 500, long: 0.022, hexes: cream, lie: [0, -0.3, -1], skip: (out) => out.z > 0.85});
  row(head, ball, SURFACE.metal, [[[0, -0.012, 0.202], [0.032, 0.025, 0.024], [0, 0, 0], 0x0c0a0a], [[0.046, 0.028, 0.098], [0.019, 0.019, 0.015], [0, 0.3, 0], 0x1c0e06],
    [[-0.046, 0.028, 0.098], [0.019, 0.019, 0.015], [0, -0.3, 0], 0x1c0e06]]);
  row(head, ball, SURFACE.paint, [[[0.052, 0.035, 0.112], [0.0045, 0.0045, 0.004], [0, 0, 0], 0xffffff, 0.8], [[-0.04, 0.035, 0.112], [0.0045, 0.0045, 0.004], [0, 0, 0], 0xffffff, 0.8]]);
  const tongue = new THREE.Group();
  row(tongue, ball, SURFACE.paint, [[[0, -0.012, 0], [0.024, 0.008, 0.038], [0.5, 0, 0], 0x8a3a40]]);
  tongue.position.set(0, -0.07, 0.15);
  head.add(tongue);
  const ears = [-1, 1].map((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.092, 0.055, -0.015);
    furred(ear, [side * 0.022, -0.085, 0], [0.028, 0.095, 0.052], {count: 420, long: 0.045, hexes: dark, lie: [0, -1, -0.15]});
    head.add(ear);
    return ear;
  });
  tail.position.set(0, 0.11, -0.32);
  for (let n = 0; n < 6; n += 1) {
    furred(tail, [0, n * 0.042 + n * n * 0.003, -n * 0.03], [0.038 - n * 0.004, 0.04, 0.038 - n * 0.004], {count: 150, long: 0.07 - n * 0.004, hexes: n > 3 ? cream : brown, lie: [0, 0.5, -1]});
  }
  hound.add(tail);

  /** Shows the dog when `name` asks for it; `u` is the time since its view began */
  group.show = (name, {t, u, beat}) => {
    group.visible = name === "dog";
    if (!group.visible) return;
    const gives = smooth(1.5, 2.3, u);
    hound.position.set(0, mix(0.985, 0.94, gives) + (1 - gives) * beat * 0.05, 0);
    head.position.set(0, mix(0.27, 0.085, gives), mix(0.19, 0.31, gives));
    head.rotation.set(mix(-0.25 - beat * 0.4, 0.2, gives), Math.sin(t * 1.3) * 0.25 * (1 - gives), Math.sin(t * 2.1) * 0.12);
    tongue.visible = gives < 0.5;
    ears.forEach((ear, n) => ear.rotation.set(0, 0, (n ? 1 : -1) * (0.3 + beat * 0.5 * (1 - gives))));
    tail.rotation.set(-0.3 - gives * 0.7, 0, Math.sin(t * 11) * mix(0.8, 0.25, gives));
  };
  return group;
}
