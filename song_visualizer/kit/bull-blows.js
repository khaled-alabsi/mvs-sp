// What hits the bull: a wrecking ball, lightning, a meteor, a wave of stones, a falling pillar, a train of anvils, a rain of harpoons that
// shatter on the glaze. Each arrives on its beat by a formula of the time; porcelain flies off, dust stands up, sparks run. What struck him falls
// to the ground beside him and stays there, with the pieces of his glaze and the furrows his hooves tore.
import * as THREE from "three";
import {buildFireballs} from "./arsenal.js";
import {HOLD_S} from "./bull-poses.js";
import {clamp, smooth} from "./song.js";
import {buildSparks} from "./stage.js";

export const KINDS = ["ball", "bolt", "meteor", "stones", "pillar", "anvils", "harpoons"];
// How hard each kind strikes: 1 is a rock, 3 the wrecking ball
export const POWERS = {ball: 3, bolt: 1.1, meteor: 2.5, stones: 1.3, pillar: 2.4, anvils: 2, harpoons: 0.8};
export const FLY_S = 1.15;
const SWING_S = 1.85;              // the wrecking ball starts high up and comes down this long
const BALL = 2.7;                  // its radius
const CHAIN = 30;
const LIE_S = 45;                  // what fell stays this long, far longer than the camera looks at the place
const NEAR_X = 90;                 // what lies further along his way than this is not drawn
const FALL = 26;
const SHARDS = 1500;
const SHARD_S = 18;
const UP = new THREE.Vector3(0, 1, 0);

// Where a heavy thing is `age` seconds after it was thrown from `spot` at `speed`: it falls, bounces once, slides a little and lies at the height `rest`
export function readThrow(spot, speed, age, rest, into) {
  const high = Math.max(spot.y - rest, 0);
  const down = (speed.y + Math.sqrt(speed.y ** 2 + 2 * FALL * high)) / FALL;
  const first = Math.min(age, down);
  into.set(spot.x + speed.x * first, rest + high + speed.y * first - (FALL * first * first) / 2, spot.z + speed.z * first);
  if (age <= down) return {isDown: false, turned: age};
  const up = 0.26 * (FALL * down - speed.y);
  const hop = (2 * up) / FALL;
  const second = Math.min(age - down, hop);
  const slide = (1 - Math.exp(-Math.max(0, age - down - hop) * 5)) * 0.06;
  into.x += speed.x * (0.4 * second + slide);
  into.z += speed.z * (0.4 * second + slide);
  into.y = rest + up * second - (FALL * second * second) / 2;
  return {isDown: true, turned: down + second * 0.5};
}
const mixAngle = (from, to, share) => from + (to - from) * clamp(share);
const readLanding = (spot, speed, rest) => (speed.y + Math.sqrt(speed.y ** 2 + 2 * FALL * Math.max(spot.y - rest, 0))) / FALL;

function roughen(shape, much, seed = 1) {
  const spots = shape.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const rough = 1 + much * (Math.sin(x * 4.1 + seed) * Math.sin(y * 3.7 + 2) * Math.sin(z * 4.6) + 0.5 * Math.sin(x * 9 + y * 7 + z * 8));
    spots.setXYZ(index, x * rough, y * rough, z * rough);
  }
  shape.computeVertexNormals();

  return shape;
}

// In the storm each waits for a while in its own place of an arc over him; a tall picture has a narrow, high arc
const ARC = [160, 20, 122, 58, 180, 0, 90];
export function stormSpot(turn, isTall) {
  const angle = (ARC[turn] * Math.PI) / 180;
  return new THREE.Vector3(1 + Math.cos(angle) * (isTall ? 10 : 21), (isTall ? 14 : 9) + Math.sin(angle) * (isTall ? 17 : 14), -1);
}

// `blowList` holds {t, kind, side, spot, way, size, seed}: `spot` is where it strikes, `way` out of the bull's side toward where it comes from.
// A storm's blow also has `arrive`, when it comes to its waiting place, and `turn`, which place that is.
export function buildBlows(blowList, random, {listEvent = [], isTall = false} = {}) {
  const group = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({color: 0x3a3d46, metalness: 0.85, roughness: 0.38});
  const rust = new THREE.MeshStandardMaterial({color: 0x6e3a22, metalness: 0.6, roughness: 0.55, flatShading: true});
  const rock = new THREE.MeshStandardMaterial({color: 0x54433c, roughness: 0.85, flatShading: true, emissive: 0x2a0a02});
  const saltStone = new THREE.MeshStandardMaterial({color: 0xbfb3ae, roughness: 0.6, flatShading: true});
  const hot = new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.3, 0.3)});
  const solid = (shape, paint, parent) => {
    const mesh = new THREE.Mesh(shape, paint);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const instanced = (shape, paint, count) => {
    const mesh = new THREE.InstancedMesh(shape, paint, count);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  // 1. The pieces of each kind, a few of each, lent to whatever blows are in the air
  const pool = (count, build) => Array.from({length: count}, () => {
    const one = build();
    group.add(one);
    one.visible = false;
    return one;
  });
  const linkShape = new THREE.TorusGeometry(0.42, 0.11, 8, 16).scale(1, 1.45, 1);
  const countOf = (kind) => blowList.filter((blow) => blow.kind === kind).length;
  const ballShape = roughen(new THREE.SphereGeometry(BALL, 72, 48), 0.012, 2);        // dented by every wall it broke
  const studShape = new THREE.ConeGeometry(0.62, 0.8, 4).translate(0, BALL + 0.3, 0);
  const balls = pool(countOf("ball"), () => {
    const whole = new THREE.Group();
    const head = new THREE.Group();
    solid(ballShape, iron, head);
    solid(new THREE.TorusGeometry(BALL, 0.26, 10, 64).rotateX(Math.PI / 2), rust, head);
    for (let number = 0; number < 22; number += 1) {          // blunt studs all round it, none on the seam
      const high = 1 - (2 * (number + 0.5)) / 22;
      if (Math.abs(high) < 0.16 || high > 0.9) continue;
      solid(studShape, iron, head).quaternion.setFromUnitVectors(UP, new THREE.Vector3(Math.cos(number * 2.4) * Math.sqrt(1 - high * high), high, Math.sin(number * 2.4) * Math.sqrt(1 - high * high)));
    }
    solid(new THREE.CylinderGeometry(0.6, 1.1, 0.9, 16), rust, head).position.y = BALL + 0.2;
    whole.add(head);
    const links = new THREE.InstancedMesh(linkShape, iron, 30);
    links.frustumCulled = false;
    whole.add(links);
    whole.userData = {head, links};
    return whole;
  });
  const rockShape = roughen(new THREE.IcosahedronGeometry(1, 3), 0.22);
  const meteors = pool(countOf("meteor"), () => {
    const whole = new THREE.Group();
    solid(rockShape, rock, whole);
    for (let number = 0; number < 16; number += 1) {
      const way = new THREE.Vector3().setFromSphericalCoords(0.98, Math.acos(1 - (2 * (number + 0.5)) / 16), number * 2.4);
      solid(new THREE.TetrahedronGeometry(0.2), hot, whole).position.copy(way);
    }
    return whole;
  });
  const pillarShape = roughen(new THREE.CylinderGeometry(1.15, 1.45, 4, 9, 4), 0.04, 3);
  const pillars = pool(countOf("pillar"), () => {
    const whole = new THREE.Group();
    const pieces = Array.from({length: 5}, (_, number) => {
      const piece = solid(pillarShape, saltStone, whole);
      piece.position.y = 2 + number * 4.05;
      return piece;
    });
    whole.userData = {pieces};
    return whole;
  });
  const anvilShape = (() => {
    const side = new THREE.Shape([[-1.5, 1.6], [0.9, 1.6], [2.3, 1.35], [0.9, 1.05], [0.45, 0.95], [0.3, 0.45], [1.0, 0], [-1.0, 0], [-0.3, 0.45], [-0.55, 1.0], [-1.5, 1.05]].map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(side, {depth: 0.9, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2}).translate(0, -0.8, -0.45);
  })();
  const anvils = instanced(anvilShape, iron, 60);
  const stones = instanced(roughen(new THREE.IcosahedronGeometry(1, 1), 0.3, 5), saltStone, 420);
  const chunks = instanced(roughen(new THREE.IcosahedronGeometry(1, 1), 0.34, 9), new THREE.MeshStandardMaterial({color: 0x4a3a36, roughness: 0.9, flatShading: true, emissive: 0x7a1e04}), 90);
  const harpoonShafts = instanced(new THREE.CylinderGeometry(0.09, 0.09, 5, 8), iron, 120);
  const harpoonHeads = instanced(new THREE.ConeGeometry(0.34, 1.1, 8).translate(0, 3, 0), rust, 120);
  // plates of his glaze: bent, thick, with a raw broken edge of gold
  const plateShape = new THREE.ExtrudeGeometry(new THREE.Shape([[-1, -0.5], [-0.3, -0.85], [0.6, -0.6], [1.05, 0.1], [0.4, 0.75], [-0.5, 0.6], [-0.75, 0.1]].map(([x, y]) => new THREE.Vector2(x, y))),
    {depth: 0.13, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 1});
  for (let index = 0, spots = plateShape.attributes.position; index < spots.count; index += 1) spots.setZ(index, spots.getZ(index) - (spots.getX(index) ** 2 + spots.getY(index) ** 2) * 0.22);
  plateShape.computeVertexNormals();
  const plates = instanced(plateShape, [new THREE.MeshPhysicalMaterial({color: 0x15171f, roughness: 0.16, clearcoat: 1, side: THREE.DoubleSide}), new THREE.MeshStandardMaterial({color: 0xe0a03c, metalness: 1, roughness: 0.3, emissive: 0x5a2a04})], 260);
  // furrows in the salt where his hooves were pushed through it, and the ring a heavy thing throws up as it lands
  const dark = new THREE.MeshStandardMaterial({color: 0x4c4246, roughness: 0.95});
  const furrowShape = new THREE.PlaneGeometry(1, 1, 24, 1).rotateX(-Math.PI / 2);
  for (let index = 0, spots = furrowShape.attributes.position; index < spots.count; index += 1) {
    const share = spots.getX(index) + 0.5;
    spots.setZ(index, spots.getZ(index) * (0.55 + Math.sin(share * 23) * 0.12 + Math.sin(share * 57) * 0.08 + share * 0.5));
  }
  const furrows = instanced(furrowShape, dark, 160);
  furrows.castShadow = false;
  furrows.receiveShadow = true;
  const rimShape = roughen(new THREE.TorusGeometry(1, 0.17, 7, 40).rotateX(Math.PI / 2), 0.16, 4);
  const rims = instanced(rimShape, saltStone, 40);
  // lightning: a jagged path of thin lights, a wide faint one round a white one
  const boltShape = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  const boltCore = instanced(boltShape, new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 2.5, 3.6)}), 160);
  const boltGlow = instanced(boltShape, new THREE.MeshBasicMaterial({color: 0x6a7cff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false}), 160);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 3), new THREE.MeshBasicMaterial({color: new THREE.Color(1.5, 1.8, 3.0)}));
  group.add(orb);
  boltCore.castShadow = boltGlow.castShadow = false;
  for (const blow of blowList) {
    if (blow.kind !== "bolt") continue;
    const top = blow.spot.clone().add(new THREE.Vector3((random() - 0.5) * 30, 70, blow.side * (random() * 16)));
    const path = (from, to, steps, wild) => {
      const spotList = Array.from({length: steps + 1}, (_, step) => {
        const spot = from.clone().lerp(to, step / steps);
        const much = Math.sin((step / steps) * Math.PI) * wild;
        return spot.add(new THREE.Vector3((random() - 0.5) * much, (random() - 0.5) * much * 0.3, (random() - 0.5) * much));
      });
      return spotList.slice(1).map((spot, step) => [spotList[step], spot]);
    };
    const main = path(top, blow.spot, 18, 7);
    blow.pathList = [...main.map((pair) => [...pair, 0.2]), ...[5, 9, 12].flatMap((at) => path(main[at][0], main[at][0].clone().add(new THREE.Vector3((random() - 0.5) * 20, -12 - random() * 8, (random() - 0.5) * 20)), 7, 4).map((pair) => [...pair, 0.08]))];
    if (blow.isStorm) {          // from the sky into its ball of light, and from there into him
      const spot = stormSpot(blow.turn, isTall);
      blow.holdPath = path(spot.clone().add(new THREE.Vector3((random() - 0.5) * 14, 60, -6)), spot, 14, 6).map((pair) => [...pair, 0.2]);
      blow.rushPath = path(spot, blow.spot, 10, 5).map((pair) => [...pair, 0.34]);
    }
  }

  // 2. Porcelain that breaks off, dust, fire and sparks of every blow
  const shardShape = new THREE.TetrahedronGeometry(0.5).scale(1.2, 0.28, 0.95);
  const porcelain = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.2, clearcoat: 1, flatShading: true});
  const shards = instanced(shardShape, porcelain, SHARDS);
  shards.setColorAt(0, new THREE.Color(1, 1, 1));
  const shardList = [];
  const dustList = [];
  const fireList = [];
  const sparkList = [];
  const colour = new THREE.Color();
  const addShards = (t, spot, way, count, size) => {
    for (let number = 0; number < count; number += 1) {
      shardList.push({t, x: spot.x, y: spot.y, z: spot.z, size: (0.25 + random() ** 2 * 1.2) * size, spin: [random() * 10 - 5, random() * 10 - 5, random() * 6],
                      speed: [way.x * (4 + random() * 12) + (random() - 0.5) * 14, 2 + random() * 15, way.z * (4 + random() * 12) + (random() - 0.5) * 14],
                      colour: random() < 0.16 ? 0x2a4a9a : random() < 0.3 ? 0xffc04a : 0x1b1d26});        // his glaze is black, painted blue and veined with gold
    }
  };
  const dust = (t, x, y, z, size, life, move) => dustList.push({t, x, y, z, size, life, seed: random(), cold: 1, move});
  const plateList = [];
  const chunkList = [];
  const furrowList = [];
  const thudList = [];             // {t, power}: when something heavy comes down, for the camera
  const speedOf = (out, up, along = 0, side = 1) => new THREE.Vector3(along, up, side * out);
  const landing = (t, spot, speed, rest, power, wide) => {
    const when = t + readLanding(spot, speed, rest);
    const [x, z] = [spot.x + speed.x * (when - t), spot.z + speed.z * (when - t)];
    thudList.push({t: when, power, x, z, wide});
    for (let number = 0; number < 9; number += 1) {
      const turn = (number / 9) * Math.PI * 2 + random() * 0.5;
      dust(when + 0.02, x + Math.cos(turn) * wide, 0.5, z + Math.sin(turn) * wide, 1 + random() * power * 0.6, 1.3 + random() * 0.7, [Math.cos(turn) * (5 + power * 2.5), 1.6, Math.sin(turn) * (5 + power * 2.5)]);
    }
  };
  for (const blow of blowList) {
    const {t, spot, way, size, kind, side} = blow;
    const power = POWERS[kind];
    if (!blow.isStorm) {
      // a. What struck him is thrown back and falls
      if (kind === "ball") {
        blow.touch = spot.clone().add(new THREE.Vector3(way.x * 0.6, 0, side * (BALL + 0.35)));
        blow.thrown = blow.isMet ? speedOf(33, 21, 9, side) : speedOf(7.5, 4.5, (random() - 0.5) * 5, side);
        landing(t + HOLD_S, blow.touch, blow.thrown, BALL * 0.72, blow.isMet ? 1.6 : 2.6, BALL);
      } else if (kind === "meteor") {
        for (let number = 0; number < 13; number += 1) chunkList.push({t: t + 0.02, spot: spot.clone().addScaledVector(way, 1.5), speed: speedOf(5 + random() * 15, 3 + random() * 13, (random() - 0.5) * 24, side), size: 0.35 + random() ** 2 * 1.25, spin: random() * 9 - 4.5});
      } else if (kind === "pillar") {
        blow.end = Math.atan2(15.5, spot.y + 1);
        blow.foot = new THREE.Vector3(spot.x, 0, spot.z + side * 15.5);
        blow.parts = Array.from({length: 5}, (_, number) => ({
          spot: new THREE.Vector3(spot.x, 1.2 + Math.cos(blow.end) * (2 + number * 4.05), blow.foot.z - side * Math.sin(blow.end) * (2 + number * 4.05)),
          speed: speedOf(number < 2 ? 1.5 : 5 + number * 1.6, number < 2 ? 1 : 3 + number * 1.3, (random() - 0.5) * 9, side), spin: (random() - 0.5) * 7}));
        landing(t + HOLD_S, blow.parts[3].spot, blow.parts[3].speed, 1.2, 1.6, 2);
      } else if (kind === "anvils") {
        blow.parts = Array.from({length: 6}, (_, number) => ({spot: new THREE.Vector3(spot.x + (number - 2) * 1.1, spot.y, spot.z + side * 1.4), speed: speedOf(6 + random() * 9, 3 + random() * 7, (number - 2.5) * 2.4 + random() * 3, side), spin: 3 + random() * 5}));
        blow.parts.forEach((part, number) => landing(t + number * 0.11 + HOLD_S, part.spot, part.speed, 0.8, 0.5, 0.9));
      }
      // b. Plates of his glaze break out, and his hooves plough the salt
      if (!blow.isMet) for (let number = 0; number < Math.round(4 + power * 5); number += 1) {
        plateList.push({t: t + 0.01 + random() * 0.03, spot: spot.clone().add(new THREE.Vector3((random() - 0.5) * 2.4, (random() - 0.5) * 2.4, side * 0.3)), speed: speedOf(3 + random() ** 1.5 * 17, 3 + random() * 15, (random() - 0.5) * 22, side), size: 0.45 + random() ** 2 * 1.25, spin: random() * 12 - 6, odd: random()});
      }
      if (power >= 1.9 && !blow.isMet) for (const [x, z] of [[3.98, 2.2], [3.98, -2.2], [-6.17, 1.9], [-6.17, -1.9]]) furrowList.push({t: t + HOLD_S, x: blow.x + x, z, side, long: 0.95 * power + 1.2, wide: 1.25});
      // c. The air it pushes away: a ring of dust in the plane of the blow
      for (let number = 0; number < Math.round(power * 5); number += 1) {
        const turn = random() * Math.PI * 2;
        dust(t + 0.02, spot.x + Math.cos(turn) * 1.5, spot.y + Math.sin(turn) * 1.5, spot.z + side * 1.2, 0.8 + random() * power * 0.4, 0.7 + random() * 0.4, [Math.cos(turn) * (9 + power * 4), Math.sin(turn) * (7 + power * 3), side * (3 + random() * 5)]);
      }
    }
    addShards(t, spot, way, Math.round((20 + size * 26) * (0.6 + power * 0.35)), size);
    sparkList.push({t, x: spot.x, y: spot.y, z: spot.z, colour: "#ffc25a", count: Math.round((90 + size * 120) * (0.5 + power * 0.5)), speed: 26 + size * 8 + power * 4, life: 0.9, size: 0.9});
    for (let number = 0; number < 4; number += 1) dust(t + number * 0.03, spot.x + way.x + (random() - 0.5) * 2, spot.y + (random() - 0.5) * 2, spot.z + way.z * 2, 1.2 + random() * size, 0.8, [way.x * 5 + (random() - 0.5) * 6, 2, way.z * 5 + (random() - 0.5) * 6]);
    for (let number = 0; number < 12; number += 1) {          // a ring of salt dust round his hooves
      const turn = (number / 12) * Math.PI * 2 + random() * 0.4;
      dust(t + 0.06, (blow.x ?? 0) + Math.cos(turn) * 7, 0.5, Math.sin(turn) * 3.5, 1.2 + random() * 1.4, 1.5 + random() * 0.6, [Math.cos(turn) * (5 + random() * 4), 1.0, Math.sin(turn) * (5 + random() * 4)]);
    }
    if (blow.isStorm) {
      const held = stormSpot(blow.turn, isTall);
      sparkList.push({t: blow.arrive + 0.2, x: held.x, y: held.y, z: held.z, colour: "#ffd28a", count: 90, speed: 16, life: 0.6, size: 0.6});
      if (kind === "meteor") for (let when = blow.arrive; when < t - 0.3; when += 0.05) fireList.push({t: when, x: held.x + (random() - 0.5), y: held.y + 1 + random(), z: held.z - 1, size: 1.2 + random(), life: 0.45, seed: random()});
    } else if (kind === "meteor") {
      for (let left = FLY_S; left > 0.06; left -= 0.045) {
        const at = spot.clone().addScaledVector(way, left * 34).addScaledVector(UP, left * 30);
        fireList.push({t: t - left, x: at.x, y: at.y, z: at.z, size: 0.8 + random() * 0.7, life: 0.38, seed: random()});
      }
      for (let number = 0; number < 9; number += 1) fireList.push({t: t + number * 0.02, x: spot.x + way.x * 1.5 + (random() - 0.5) * 5, y: spot.y + (random() - 0.3) * 5, z: spot.z + way.z * 2 + (random() - 0.5) * 3, size: 2 + random() * 2.2, life: 0.6 + random() * 0.3, seed: random()});
    }
    if (kind === "bolt") sparkList.push({t, x: spot.x, y: spot.y, z: spot.z, colour: "#aebcff", count: 80, speed: 34, life: 0.5, size: 0.4});
  }
  for (const event of listEvent) {
    if (event.dust) dust(...event.dust);
    if (event.shards) addShards(...event.shards);
  }
  const sparks = buildSparks(sparkList, random, {drag: 1.8, fall: 18});
  const dusts = buildFireballs(dustList, {most: 90, mist: [0.42, 0.37, 0.36], clear: 9, softGround: true});
  const fires = buildFireballs(fireList, {most: 90, clear: 9});
  group.add(sparks, dusts, fires);
  shardList.sort((one, two) => one.t - two.t);

  const place = new THREE.Object3D();
  const at = new THREE.Vector3();
  const from = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const tint = new THREE.Color();
  const put = (mesh, index, position, scale, spinX = 0, spinY = 0, spinZ = 0) => {
    place.position.copy(position);
    place.rotation.set(spinX, spinY, spinZ);
    place.scale.setScalar(scale);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  };
  const blank = (mesh, fromIndex) => {
    for (let index = fromIndex; index < mesh.count; index += 1) mesh.setMatrixAt(index, hidden);
    mesh.instanceMatrix.needsUpdate = true;
  };

  // A jagged path of light from its pieces; gives the next free number
  const drawBolt = (pathList, strength, number) => {
    for (const [one, two, thick] of pathList) {
      if (number >= boltCore.count) break;
      place.position.copy(one).add(two).multiplyScalar(0.5);
      place.quaternion.setFromUnitVectors(UP, at.copy(two).sub(one).normalize());
      const long = one.distanceTo(two);
      place.scale.set(thick * strength, long, thick * strength);
      place.updateMatrix();
      boltCore.setMatrixAt(number, place.matrix);
      place.scale.set(thick * 3.4, long, thick * 3.4);
      place.updateMatrix();
      boltGlow.setMatrixAt(number++, place.matrix);
    }
    return number;
  };

  const sightWay = new THREE.Vector3();
  const sightSpot = new THREE.Vector3();

  // `sight`: in a close view, the place looked at. What flies is then left out where it would stand before the lens
  // each ball, meteor and pillar belongs to one blow, since it stays where it fell
  for (const [kind, list] of [["ball", balls], ["meteor", meteors], ["pillar", pillars]]) blowList.filter((blow) => blow.kind === kind).forEach((blow, number) => { blow.whole = list[number]; });
  const eye = new THREE.Vector3();
  const seenAt = new THREE.Vector3();
  const start = new THREE.Vector3();
  const thrown = new THREE.Vector3();
  furrowList.sort((one, two) => one.t - two.t);
  plateList.sort((one, two) => one.t - two.t);
  const wideThuds = thudList.filter(({power}) => power >= 1);
  // Lays the newest things of a list that are out and near into a mesh
  const lay = (mesh, list, t, build) => {
    let number = 0;
    for (let index = list.length - 1; index >= 0 && number < mesh.count; index -= 1) {
      const age = t - list[index].t;
      if (age < 0 || age > LIE_S) continue;
      if (Math.abs((list[index].spot?.x ?? list[index].x) - eye.x) > NEAR_X) continue;
      if (build(list[index], age)) mesh.setMatrixAt(number++, place.matrix);
    }
    blank(mesh, number);
  };

  return {group, thudList, show(t, camera, sight = null, isDim = false) {      // `isDim`: the ball of a lightning blow is small and low
    // the camera and what it looks at in this group's own places, since the group moves against the plain
    group.updateWorldMatrix(true, false);
    group.worldToLocal(eye.copy(camera.position));
    if (sight) group.worldToLocal(seenAt.copy(sight));
    orb.material.color.setRGB(1.5, 1.8, 3.0).multiplyScalar(isDim ? 0.3 : 1);
    const isBefore = (position) => {
      if (!sight) return position.distanceTo(eye) < 7;
      sightWay.copy(seenAt).sub(eye);
      const share = clamp(sightSpot.copy(position).sub(eye).dot(sightWay) / sightWay.lengthSq(), 0, 1.1);
      return sightSpot.copy(eye).addScaledVector(sightWay, share).distanceTo(position) < 6;
    };
    const activeList = blowList.filter((blow) => !blow.isStorm && t >= blow.t - (blow.kind === "ball" ? SWING_S : FLY_S) && t < blow.t + LIE_S && Math.abs(blow.spot.x - eye.x) < NEAR_X).reverse();
    orb.visible = false;
    let [anvil, stone, harpoon, bolt] = [0, 0, 0, 0];
    for (const list of [balls, meteors, pillars]) for (const one of list) one.visible = false;
    for (const blow of activeList) {
      const left = blow.t - t;                        // seconds until it strikes; below 0 after
      const age = -left;
      const {spot, way, side, seed, size} = blow;
      const middle = blow.x + (spot.x - blow.x) * 0.3;        // where a wide blow is aimed: his middle
      if (blow.kind === "ball") {
        // it hangs high for a moment, comes down faster and faster, stands still on him, and its chain snaps
        const {whole, touch} = blow;
        const {head, links} = whole.userData;
        const anchor = from.copy(touch).addScaledVector(UP, CHAIN);
        const since = age - HOLD_S;
        if (since < 0) {
          const swing = left > 0 ? 1.45 * Math.cos((Math.PI / 2) * clamp(1 - left / SWING_S) ** 1.5) : 0;
          head.position.set(touch.x, touch.y + (1 - Math.cos(swing)) * CHAIN, touch.z + side * Math.sin(swing) * CHAIN);
          head.quaternion.setFromUnitVectors(UP, at.copy(anchor).sub(head.position).normalize());
        } else {
          const {turned} = readThrow(touch, blow.thrown, since, BALL * 0.72, head.position);
          head.rotation.set(side * turned * (blow.isMet ? 5 : 2.2), 0, (seed - 0.5) * turned * 3);
        }
        for (let link = 0; link < links.count; link += 1) {
          const share = (link + 0.5) / links.count;        // 0 at its upper end
          if (since < 0) {
            place.position.copy(anchor).lerp(head.position, share);
            place.quaternion.copy(head.quaternion);
            place.rotateY((link % 2) * Math.PI / 2);
          } else {
            start.copy(anchor).lerp(touch, share);
            thrown.set(Math.sin(link * 1.7 + seed * 9) * 2.4, 1 + share * blow.thrown.y * 0.8, blow.thrown.z * share ** 1.5 + side * (3 + Math.sin(link * 2.3) * 2));
            readThrow(start, thrown, since, 0.14, place.position);
            place.rotation.set((Math.PI / 2) * clamp(since / 0.9), link * 2.1, 0);
          }
          place.scale.setScalar(1);
          place.updateMatrix();
          links.setMatrixAt(link, place.matrix);
        }
        links.instanceMatrix.needsUpdate = true;
        whole.visible = head.position.distanceTo(eye) > 9 && !(sight && isBefore(head.position));
      } else if (blow.kind === "meteor") {
        const {whole} = blow;
        whole.position.copy(spot).addScaledVector(way, left * 34 + 1.6).addScaledVector(UP, left * 30 + 0.8);
        whole.visible = left > -0.03 && !isBefore(whole.position);
        whole.rotation.set(t * 7, t * 5, seed * 6);
        whole.scale.setScalar(1.9 + size * 0.7);
      } else if (blow.kind === "pillar") {
        // it stands beside him, topples against his back and breaks; its drums roll and lie there
        const {whole} = blow;
        const since = age - HOLD_S;
        // not drawn when it would fall between him and a camera that stands close at this side
        whole.visible = !(eye.z * side > 0 && eye.z * side < 19 && Math.abs(eye.x - spot.x) < 8 && eye.y < 22);
        if (since < 0) {
          whole.position.copy(blow.foot);
          whole.rotation.set(-side * (left > 0 ? blow.end * (1 - left / FLY_S) ** 2.2 : blow.end), 0, 0);
        } else {
          whole.position.set(0, 0, 0);
          whole.rotation.set(0, 0, 0);
        }
        whole.userData.pieces.forEach((piece, number) => {
          const part = blow.parts[number];
          piece.scale.setScalar(1);
          if (since < 0) {
            piece.position.set(0, 2 + number * 4.05, 0);
            piece.rotation.set(0, 0, 0);
          } else {
            const {turned} = readThrow(part.spot, part.speed, since, 1.15, piece.position);
            piece.rotation.set(-side * mixAngle(blow.end, Math.PI / 2, turned * 2), part.spin * turned * 0.4, part.spin * turned * 0.5);
          }
        });
      } else if (blow.kind === "anvils") {
        for (let number = 0; number < 6 && anvil < anvils.count; number += 1) {
          const own = left + number * 0.11;
          const part = blow.parts[number];
          let turned = 0;
          if (own > -HOLD_S) {
            at.copy(spot).addScaledVector(way, Math.max(own, 0) * 30 + 1.2);
            at.y += Math.max(own, 0) * 8 + Math.max(own, 0) ** 2 * 7;
            at.x += (number - 2) * 1.1;
          } else ({turned} = readThrow(part.spot, part.speed, -own - HOLD_S, 0.8, at));
          if (!isBefore(at)) put(anvils, anvil++, at, 1.25, turned * part.spin, number * 1.3, side * 0.3 + turned * part.spin * 0.6);
        }
      } else if (blow.kind === "stones") {
        for (let number = 0; number < 46 && stone < stones.count; number += 1) {
          const late = ((number * 0.618) % 1) * 0.3;
          const own = left + late;
          const along = ((number * 0.382 + seed) % 1 - 0.5) * 22;
          const high = 0.6 + ((number * 0.271) % 1) ** 1.5 * 9;
          const flown = Math.min(Math.max(0, -own), (6 + Math.sqrt(36 + 120 * Math.max(high - 0.35, 0))) / 60);        // then it lies there
          if (own > 0) at.set(middle + along, high * (1 - own / FLY_S) + Math.abs(Math.sin(own * 9 + number)) * 2 * own + 0.6, way.z * (3 + own * 36));
          else at.set(middle + along * (1 + flown * 0.6), Math.max(0.35, high + flown * 6 - flown * flown * 30), way.z * (3 + flown * (6 + (number % 7))));
          const turned = own > 0 ? -own : flown;
          if (!isBefore(at)) put(stones, stone++, at, 0.24 + ((number * 0.517) % 1) ** 2 * 1.05, turned * 6 + number, number, turned * 4);
        }
      } else if (blow.kind === "harpoons") {
        for (let number = 0; number < 18 && harpoon < harpoonShafts.count; number += 1) {
          const own = left + ((number * 0.618) % 1) * 0.45;
          const along = ((number * 0.382 + seed) % 1 - 0.5) * 12;
          const aim = from.set(middle + along, 10.6 + ((number * 0.271) % 1) * 1.5, way.z * (0.5 + ((number * 0.13) % 1) * 2));
          if (own > 0) {
            at.copy(aim).addScaledVector(way, own * 26).addScaledVector(UP, own * 40 + 2.5);
            place.quaternion.setFromUnitVectors(UP, new THREE.Vector3(-way.x * 26, -40, -way.z * 26).normalize());
          } else {                                              // it springs off the glaze, tumbles, and lies on the salt
            start.copy(aim).setY(aim.y + 2.5);
            thrown.set(Math.sin(number * 2.1) * 6, 5 + (number % 4) * 2, side * (8 + (number % 5) * 2));
            const {turned, isDown} = readThrow(start, thrown, -own, 0.12, at);
            place.rotation.set(isDown ? Math.PI / 2 : 0.4 + turned * (5 + (number % 4)), number, 0, "YXZ");
          }
          if (isBefore(at)) continue;
          place.position.copy(at);
          place.scale.setScalar(1);
          place.updateMatrix();
          harpoonShafts.setMatrixAt(harpoon, place.matrix);
          harpoonHeads.setMatrixAt(harpoon++, place.matrix);
        }
      } else if (blow.kind === "bolt" && age >= 0 && age < 0.34 && !(age > 0.1 && age < 0.15)) {
        bolt = drawBolt(blow.pathList, 1 - age, bolt);
      }
    }

    // the storm: each comes to its place on its own beat, waits there trembling, and all rush in together
    for (const blow of blowList) {
      if (!blow.isStorm || t < blow.arrive - 0.02 || t >= blow.t) continue;
      const held = stormSpot(blow.turn, isTall);
      const come = 1 - (1 - clamp((t - blow.arrive) / 0.32)) ** 3;
      const rush = clamp((t - (blow.t - 0.34)) / 0.34) ** 2;
      const here = new THREE.Vector3().copy(held).sub(new THREE.Vector3(1, 8, -1)).multiplyScalar(1 + (1 - come) * 2.2).add(new THREE.Vector3(1, 8, -1));
      here.y += Math.sin(t * 9 + blow.turn * 2) * 0.3;
      here.lerp(blow.spot, rush);
      const toBull = new THREE.Vector3().copy(blow.spot).sub(here).normalize();
      if (blow.kind === "ball") {
        const {whole} = blow;
        const {head, links} = whole.userData;
        head.position.copy(here);
        head.quaternion.identity();
        for (let link = 0; link < links.count; link += 1) {
          place.position.copy(here).addScaledVector(UP, BALL + 0.6 + link * 1.05);
          place.rotation.set(0, (link % 2) * Math.PI / 2, 0);
          place.scale.setScalar(1.3);
          place.updateMatrix();
          links.setMatrixAt(link, place.matrix);
        }
        links.instanceMatrix.needsUpdate = true;
        whole.visible = true;
      } else if (blow.kind === "meteor") {
        blow.whole.position.copy(here);
        blow.whole.rotation.set(t * 3, t * 2, 0);
        blow.whole.scale.setScalar(2.4);
        blow.whole.visible = true;
      } else if (blow.kind === "pillar") {
        const {whole} = blow;
        whole.position.copy(here);
        whole.rotation.set(0, 0, 0.35 + rush * 1.2);
        whole.userData.pieces.forEach((piece, number) => {
          piece.position.set(0, (number - 2) * 2.5, 0);
          piece.rotation.set(0, number, 0);
          piece.scale.setScalar(0.62);
        });
        whole.visible = true;
      } else if (blow.kind === "stones") {
        for (let number = 0; number < 40; number += 1) {
          const turn = number * 2.4 + t * 2.5;
          const wide = 0.6 + ((number * 0.618) % 1) * 2.8;
          at.set(here.x + Math.cos(turn) * wide, here.y + (((number * 0.382) % 1) - 0.5) * 3, here.z + Math.sin(turn) * wide);
          put(stones, stone++, at, 0.35 + ((number * 0.517) % 1) * 0.6, t * 4 + number, number, 0);
        }
      } else if (blow.kind === "anvils") {
        for (let number = 0; number < 5; number += 1) {
          at.set(here.x + (number - 2) * 2.3 * (1 - rush), here.y + Math.abs(number - 2) * 0.8 * (1 - rush), here.z);
          put(anvils, anvil++, at, 0.95, 0, 0.2, -toBull.x * 0.5);
        }
      } else if (blow.kind === "harpoons") {
        for (let number = 0; number < 11; number += 1) {
          const off = number - 5;
          at.set(here.x - toBull.y * off * 0.55, here.y + toBull.x * off * 0.55, here.z);
          place.position.copy(at);
          place.quaternion.setFromUnitVectors(UP, toBull);
          place.scale.setScalar(1.15);
          place.updateMatrix();
          harpoonShafts.setMatrixAt(harpoon, place.matrix);
          harpoonHeads.setMatrixAt(harpoon++, place.matrix);
        }
      } else if (blow.kind === "bolt") {
        orb.visible = true;
        orb.position.copy(here);
        orb.scale.setScalar(come * (1 + Math.sin(t * 40) * 0.12) * (isDim ? 0.45 : 1));
        if (rush > 0) bolt = drawBolt(blow.rushPath, 1, bolt);
        else if (Math.sin(t * 31) > -0.4) bolt = drawBolt(blow.holdPath, 0.8, bolt);
      }
    }
    blank(anvils, anvil);
    blank(stones, stone);
    blank(harpoonShafts, harpoon);
    blank(harpoonHeads, harpoon);
    blank(boltCore, bolt);
    blank(boltGlow, bolt);

    // what broke and what was torn open lies there from now on
    lay(plates, plateList, t, (plate, age) => {
      const {turned, isDown} = readThrow(plate.spot, plate.speed, age, 0.16, place.position);
      if (isBefore(place.position)) return false;
      place.rotation.set(isDown ? -Math.PI / 2 : turned * plate.spin, plate.odd * 6, isDown ? 0.1 * plate.spin * 0.2 : turned * plate.spin * 0.7);
      place.scale.setScalar(plate.size);
      place.updateMatrix();
      return true;
    });
    lay(chunks, chunkList, t, (chunk, age) => {
      const {turned} = readThrow(chunk.spot, chunk.speed, age, chunk.size * 0.5, place.position);
      if (isBefore(place.position)) return false;
      place.rotation.set(turned * chunk.spin, chunk.spin, turned * chunk.spin * 0.6);
      place.scale.setScalar(chunk.size);
      place.updateMatrix();
      return true;
    });
    lay(furrows, furrowList, t, (furrow, age) => {
      const long = furrow.long * (1 - Math.exp(-age * 9)) + 0.01;
      place.position.set(furrow.x, 0.06, furrow.z - furrow.side * (long / 2 - 0.3));
      place.rotation.set(0, furrow.side * Math.PI / 2, 0);
      place.scale.set(long, 1, furrow.wide);
      place.updateMatrix();
      return true;
    });
    lay(rims, wideThuds, t, (thud, age) => {
      place.position.set(thud.x, 0.02, thud.z);
      place.rotation.set(0, thud.x * 7, 0);
      const wide = thud.wide * 1.25 * smooth(-0.02, 0.14, age);
      place.scale.set(wide, wide * 0.8, wide);
      place.updateMatrix();
      return true;
    });

    let shard = 0;
    for (let index = shardList.length - 1; index >= 0 && shard < SHARDS; index -= 1) {
      const piece = shardList[index];
      const age = t - piece.t;
      if (age < 0) continue;
      if (age > SHARD_S) continue;
      // it flies, falls, and lies where it came down
      const down = (piece.speed[1] + Math.sqrt(piece.speed[1] ** 2 + 4 * 16 * Math.max(piece.y - 0.2, 0))) / 32;
      const flown = Math.min(age, down);
      at.set(piece.x + piece.speed[0] * flown, Math.max(0.2, piece.y + piece.speed[1] * flown - 16 * flown * flown), piece.z + piece.speed[2] * flown);
      put(shards, shard, at, piece.size * clamp((SHARD_S - age) / 1.2), piece.spin[0] * flown, piece.spin[1] * flown, piece.spin[2] * (age < down ? flown : 0));
      shards.setColorAt(shard++, tint.set(piece.colour));
    }
    blank(shards, shard);
    if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
    sparks.show(t);
    dusts.show(t, camera);
    fires.show(t, camera);
  }};
}
