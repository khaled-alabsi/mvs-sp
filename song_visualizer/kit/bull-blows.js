// What hits the bull: a wrecking ball, lightning, a meteor, a wave of stones, a falling pillar, a train of anvils, a rain of harpoons that
// shatter on the glaze. Each arrives on its beat by a formula of the time; porcelain flies off, dust stands up, sparks run.
import * as THREE from "three";
import {buildFireballs} from "./arsenal.js";
import {clamp, mix} from "./song.js";
import {buildSparks} from "./stage.js";

export const KINDS = ["ball", "bolt", "meteor", "stones", "pillar", "anvils", "harpoons"];
export const FLY_S = 1.15;
const AFTER_S = 1.4;
const SHARDS = 700;
const SHARD_S = 5;
const UP = new THREE.Vector3(0, 1, 0);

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
  const balls = pool(4, () => {
    const whole = new THREE.Group();
    const head = new THREE.Group();
    solid(new THREE.SphereGeometry(1.9, 40, 28), iron, head);
    solid(new THREE.TorusGeometry(1.9, 0.16, 10, 48), rust, head);
    solid(new THREE.TorusGeometry(1.9, 0.16, 10, 48).rotateX(Math.PI / 2), rust, head);
    solid(new THREE.CylinderGeometry(0.5, 0.75, 0.6, 16), iron, head).position.y = 2.0;
    whole.add(head);
    const links = new THREE.InstancedMesh(linkShape, iron, 30);
    links.frustumCulled = false;
    whole.add(links);
    whole.userData = {head, links};
    return whole;
  });
  const rockShape = roughen(new THREE.IcosahedronGeometry(1, 3), 0.22);
  const meteors = pool(4, () => {
    const whole = new THREE.Group();
    solid(rockShape, rock, whole);
    for (let number = 0; number < 16; number += 1) {
      const way = new THREE.Vector3().setFromSphericalCoords(0.98, Math.acos(1 - (2 * (number + 0.5)) / 16), number * 2.4);
      solid(new THREE.TetrahedronGeometry(0.2), hot, whole).position.copy(way);
    }
    return whole;
  });
  const pillarShape = roughen(new THREE.CylinderGeometry(1.15, 1.45, 4, 9, 4), 0.04, 3);
  const pillars = pool(3, () => {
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
  const anvils = instanced(anvilShape, iron, 24);
  const stones = instanced(roughen(new THREE.IcosahedronGeometry(1, 1), 0.3, 5), saltStone, 150);
  const harpoonShafts = instanced(new THREE.CylinderGeometry(0.09, 0.09, 5, 8), iron, 60);
  const harpoonHeads = instanced(new THREE.ConeGeometry(0.34, 1.1, 8).translate(0, 3, 0), rust, 60);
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
                      colour: random() < 0.14 ? 0x2a4a9a : random() < 0.12 ? 0xffc04a : 0xf2efe8});
    }
  };
  const dust = (t, x, y, z, size, life, move) => dustList.push({t, x, y, z, size, life, seed: random(), cold: 1, move});
  for (const blow of blowList) {
    const {t, spot, way, size, kind} = blow;
    addShards(t, spot, way, Math.round(20 + size * 26), size);
    sparkList.push({t, x: spot.x, y: spot.y, z: spot.z, colour: "#ffc25a", count: Math.round(90 + size * 120), speed: 26 + size * 8, life: 0.9, size: 0.9});
    for (let number = 0; number < 4; number += 1) dust(t + number * 0.03, spot.x + way.x + (random() - 0.5) * 2, spot.y + (random() - 0.5) * 2, spot.z + way.z * 2, 1.2 + random() * size, 0.8, [way.x * 5 + (random() - 0.5) * 6, 2, way.z * 5 + (random() - 0.5) * 6]);
    for (let number = 0; number < 12; number += 1) {          // a ring of salt dust round his hooves
      const turn = (number / 12) * Math.PI * 2 + random() * 0.4;
      dust(t + 0.06, Math.cos(turn) * 7, 0.5, Math.sin(turn) * 3.5, 1.2 + random() * 1.4, 1.5 + random() * 0.6, [Math.cos(turn) * (5 + random() * 4), 1.0, Math.sin(turn) * (5 + random() * 4)]);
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
  return {group, show(t, camera, sight = null, isDim = false) {      // `isDim`: the ball of a lightning blow is small and low
    orb.material.color.setRGB(1.5, 1.8, 3.0).multiplyScalar(isDim ? 0.3 : 1);
    const isBefore = (position) => {
      if (!sight) return position.distanceTo(camera.position) < 7;
      sightWay.copy(sight).sub(camera.position);
      const share = clamp(sightSpot.copy(position).sub(camera.position).dot(sightWay) / sightWay.lengthSq(), 0, 1.1);
      return sightSpot.copy(camera.position).addScaledVector(sightWay, share).distanceTo(position) < 6;
    };
    const activeList = blowList.filter((blow) => !blow.isStorm && t >= blow.t - FLY_S && t < blow.t + AFTER_S);
    orb.visible = false;
    const used = {ball: 0, meteor: 0, pillar: 0};
    let [anvil, stone, harpoon, bolt] = [0, 0, 0, 0];
    for (const list of [balls, meteors, pillars]) for (const one of list) one.visible = false;
    for (const blow of activeList) {
      const left = blow.t - t;                        // seconds until it strikes; below 0 after
      const age = -left;
      const {spot, way, side, seed, size} = blow;
      if (blow.kind === "ball" && used.ball < balls.length) {
        const whole = balls[used.ball++];
        const {head, links} = whole.userData;
        const long = 24;
        const anchor = from.copy(spot).addScaledVector(way, 2.3).addScaledVector(UP, long);
        const swing = left > 0 ? 1.35 * (left / FLY_S) ** 1.6 : Math.sin(clamp(age / 0.9, 0, 1.4) * Math.PI * 0.5) * 0.75;
        head.position.copy(anchor).addScaledVector(UP, -Math.cos(swing) * long).addScaledVector(way, Math.sin(swing) * long);
        head.quaternion.setFromUnitVectors(UP, at.copy(anchor).sub(head.position).normalize());
        head.scale.setScalar(1.05 + size * 0.15);
        for (let link = 0; link < links.count; link += 1) {
          place.position.copy(anchor).lerp(head.position, (link + 0.5) / links.count);
          place.quaternion.copy(head.quaternion);
          place.rotateY((link % 2) * Math.PI / 2);
          place.scale.setScalar(1);
          place.updateMatrix();
          links.setMatrixAt(link, place.matrix);
        }
        links.instanceMatrix.needsUpdate = true;
        whole.visible = age < 0.9 && head.position.distanceTo(camera.position) > 9;
      } else if (blow.kind === "meteor" && used.meteor < meteors.length) {
        const whole = meteors[used.meteor++];
        whole.position.copy(spot).addScaledVector(way, left * 34 + 1.6).addScaledVector(UP, left * 30 + 0.8);
        whole.visible = left > 0.02 && !isBefore(whole.position);
        whole.rotation.set(t * 7, t * 5, seed * 6);
        whole.scale.setScalar(1.5 + size * 0.5);
      } else if (blow.kind === "pillar" && used.pillar < pillars.length) {
        // it stands beside him and topples against his back
        const whole = pillars[used.pillar++];
        // not drawn when it would fall between him and a camera that stands close at this side
        whole.visible = !(camera.position.z * side > 0 && camera.position.z * side < 19 && Math.abs(camera.position.x - spot.x) < 8 && camera.position.y < 22);
        const foot = at.set(spot.x, 0, spot.z + side * 15.5);
        whole.position.copy(foot);
        const end = Math.atan2(15.5, spot.y + 1);
        const tip = left > 0 ? end * (1 - left / FLY_S) ** 2.2 : end;
        whole.rotation.set(-side * tip, 0, 0);
        whole.userData.pieces.forEach((piece, number) => {
          const broken = Math.max(0, age);
          piece.position.set(Math.sin(number * 2.3 + seed * 6) * broken * 6, 2 + number * 4.05 + broken * (number - 2) * 3, side * broken * (number - 1.5) * 2);
          piece.rotation.set(broken * (number - 2) * 1.8, 0, broken * Math.sin(number * 5) * 3);
          piece.scale.setScalar(Math.max(0.001, 1 - broken / AFTER_S));
        });
      } else if (blow.kind === "anvils") {
        for (let number = 0; number < 6 && anvil < anvils.count; number += 1) {
          const own = left + number * 0.11 - 0.0;
          at.copy(spot).addScaledVector(way, own * 30 + 1.2);
          at.y += own * 8 + own * own * 7;
          at.x += (number - 2) * 1.1;
          if (own < 0) at.set(spot.x + (number - 2) * 1.1 + Math.sin(number * 3) * -own * 6, Math.max(0.6, spot.y - own * own * 30), spot.z + way.z * (1.5 + -own * (5 + number)));
          if (own > -AFTER_S * 0.8 && !isBefore(at)) put(anvils, anvil++, at, 1.05 - Math.max(0, -own) * 0.5, Math.max(0, -own) * 5 + number, 0, side * 0.3 + Math.max(0, -own) * 4);
        }
      } else if (blow.kind === "stones") {
        for (let number = 0; number < 46 && stone < stones.count; number += 1) {
          const late = ((number * 0.618) % 1) * 0.3;
          const own = left + late;
          const along = ((number * 0.382 + seed) % 1 - 0.5) * 22;
          const high = 0.6 + ((number * 0.271) % 1) ** 1.5 * 9;
          if (own > 0) at.set(spot.x * 0.3 + along, high * (1 - own / FLY_S) + Math.abs(Math.sin(own * 9 + number)) * 2 * own + 0.6, way.z * (3 + own * 36));
          else at.set(spot.x * 0.3 + along * (1 - own * 0.6), Math.max(0.5, high + own * -6 - own * own * 30), way.z * (3 - own * (6 + (number % 7))));
          if (!isBefore(at)) put(stones, stone++, at,(0.2 + ((number * 0.517) % 1) ** 2 * 0.75) * clamp(1 + (own + 0.5) * 1.2), t * 6 + number, number, t * 4);
        }
      } else if (blow.kind === "harpoons") {
        for (let number = 0; number < 18 && harpoon < harpoonShafts.count; number += 1) {
          const own = left + ((number * 0.618) % 1) * 0.45;
          const along = ((number * 0.382 + seed) % 1 - 0.5) * 12;
          const aim = from.set(spot.x * 0.3 + along, 10.6 + ((number * 0.271) % 1) * 1.5, way.z * (0.5 + ((number * 0.13) % 1) * 2));
          if (own > 0) {
            at.copy(aim).addScaledVector(way, own * 26).addScaledVector(UP, own * 40 + 2.5);
            place.quaternion.setFromUnitVectors(UP, new THREE.Vector3(-way.x * 26, -40, -way.z * 26).normalize());
          } else {                                              // it shatters off the glaze and tumbles away
            at.copy(aim).addScaledVector(way, -own * (6 + (number % 5)));
            at.y = Math.max(0.2, aim.y + 2.5 - own * -9 - own * own * 22);
            place.quaternion.setFromEuler(new THREE.Euler(-own * (6 + number % 4), number, -own * 5));
          }
          if (own < -0.22 || isBefore(at)) continue;      // only the splinters are left then: none may seem to stick in him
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
        const whole = balls[0];
        const {head, links} = whole.userData;
        head.position.copy(here);
        head.quaternion.identity();
        head.scale.setScalar(1.5);
        for (let link = 0; link < links.count; link += 1) {
          place.position.copy(here).addScaledVector(UP, 3 + link * 1.05);
          place.rotation.set(0, (link % 2) * Math.PI / 2, 0);
          place.scale.setScalar(1.3);
          place.updateMatrix();
          links.setMatrixAt(link, place.matrix);
        }
        links.instanceMatrix.needsUpdate = true;
        whole.visible = true;
      } else if (blow.kind === "meteor") {
        meteors[0].position.copy(here);
        meteors[0].rotation.set(t * 3, t * 2, 0);
        meteors[0].scale.setScalar(2.4);
        meteors[0].visible = true;
      } else if (blow.kind === "pillar") {
        const whole = pillars[0];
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
