// The three extreme events: `jackpot`, a flood of coins as high as the halls with the beetle riding its crest on a tag;
// `swarm`, a hundred thousand beetles' carpet that lifts the great wheel and flies up as a cloud of jewels; `tags`, every
// price tag at once winding round the beetle into a white ball that hangs, glows and bursts. All are worked out from the
// second asked, `share` running 0 to 1 over the event.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildWheel, buildPuffs, coinMaterials, coinShape, hash, meshOf, readBothWays, tagPicture} from "./beetle-machine.js";
import {jewel} from "./beetle-body.js";
import {clamp, mix, smooth} from "./song.js";

const instanced = (geometry, material, count, group, shadow = false) => {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = shadow;
  group.add(mesh);
  return mesh;
};

// ---------- the flood of coins ----------
export function buildJackpot(metals) {
  const group = new THREE.Group();
  const COUNT = 26000;
  const coins = [instanced(coinShape(1.15, 0.3, 18), coinMaterials(metals), COUNT / 2, group, true), instanced(coinShape(1.0, 0.28, 18), coinMaterials(metals, true), COUNT / 2, group, true)];
  const colour = new THREE.Color();
  coins.forEach((mesh, kind) => { for (let n = 0; n < COUNT / 2; n += 1) mesh.setColorAt(n, colour.setHSL(0.09 + hash(n + kind * 5000) * 0.05, hash(n + 3) * 0.3, 0.7 + hash(n + 9) * 0.3).multiplyScalar(1.1)); });
  // the glass front of the machine, which the wave breaks
  const front = new THREE.Group();
  const shardShape = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1, -0.75, 0), new THREE.Vector3(1.1, -0.45, 0), new THREE.Vector3(-0.12, 1.2, 0)]);
  shardShape.computeVertexNormals();
  const glass = new THREE.MeshPhysicalMaterial({color: 0xd4ecff, roughness: 0.03, transparent: true, opacity: 0.34, side: THREE.DoubleSide, envMapIntensity: 2.6, depthWrite: false, emissive: 0x24384c});
  const shards = instanced(shardShape, glass, 900, front);
  const frame = [[-44, 0], [-22, 0], [22, 0], [44, 0]].map(([x]) => meshOf(new THREE.BoxGeometry(1.2, 46, 1.2), metals.gold, [x, 23, 0]));
  front.add(...frame, meshOf(new THREE.BoxGeometry(90, 1.6, 1.6), metals.gold, [0, 46, 0]));
  group.add(front);
  const one = new THREE.Object3D();
  // the crest's height over the floor at `back` units behind it (below 0: ahead of it), `across` from the middle
  const height = (back, across, rise) => {
    const front_ = smooth(-10, 1, back), tail = 1 - smooth(8, 90, back) * 0.72;
    const curl = Math.exp(-(((back - 2) / 7) ** 2)) * 0.5;
    return rise * front_ * tail * (1 + curl) * (1 - Math.min(0.6, (across / 70) ** 2)) * (1 + Math.sin(across * 0.13 + back * 0.09) * 0.09);
  };
  // `centre`: where the crest is; `rise`: its height; `burst`: seconds since it reached the glass, at `glassZ`; `eye` and
  // `rider`: the camera and the beetle, so no shard looms before the lens; `clear`: nothing may stand between the two
  const spot = new THREE.Vector3(), line = new THREE.Vector3();
  const offSight = (at, eye, rider) => {
    line.copy(rider).sub(eye);
    const along = Math.max(0, Math.min(1, spot.copy(at).sub(eye).dot(line) / (line.lengthSq() + 1e-6)));
    return {along, far: spot.copy(at).sub(eye).addScaledVector(line, -along).length()};
  };
  const update = (t, {centre, rise, burst, glassZ, eye, rider, clear, tall}) => {
    // a shard spans at most about a tenth of the frame's width, however near it flies
    const widest = tall ? 0.035 : 0.075;
    const fit = (at) => {
      const near = at.distanceTo(eye), seen = offSight(at, eye, rider);
      return near < 10 || (seen.along > 0.02 && seen.along < 0.92 && seen.far < (clear ? 6 : 2.5)) ? 0 : near * widest;
    };
    coins.forEach((mesh, kind) => {
      for (let n = 0; n < COUNT / 2; n += 1) {
        const seed = n * 2 + kind;
        const flow = (hash(seed + 0.1) * 130 + t * (9 + hash(seed + 0.2) * 7)) % 130;
        const back = 118 - flow - 12;                                          // coins stream forward through the wave
        const across = (hash(seed + 0.3) - 0.5) * 104;
        const top = height(back, across, rise);
        const deep = hash(seed + 0.4);
        const spray = deep > 0.95 ? (deep - 0.95) * 20 : 0;
        const y = top * (1 - deep * deep * 0.85) + spray * (6 + Math.sin(t * 3 + seed) * 4) * smooth(-4, 6, back) * smooth(26, 8, back) - 0.5;
        one.position.set(centre.x + across + Math.sin(t * 2 + seed) * 0.6, Math.max(0.14, y), centre.z - back);
        const slope = (height(back - 1.5, across, rise) - height(back + 1.5, across, rise)) / 3;
        one.rotation.set(-Math.atan(slope) * 0.8 + (hash(seed + 0.5) - 0.5) * 1.3 + spray * t * 7, hash(seed + 0.6) * 6.3, (hash(seed + 0.7) - 0.5) * 1.3 + spray * t * 5);
        one.scale.setScalar(top > 0.6 ? 1 : 0.6 * smooth(-12, -6, back));
        if (clear) {
          const seen = offSight(one.position, eye, rider);
          if (one.position.distanceTo(eye) < 8 || (seen.along > 0.05 && seen.along < 0.8 && seen.far < 2 + 3 * seen.along)) one.scale.setScalar(0);
        }
        one.updateMatrix();
        mesh.setMatrixAt(n, one.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    front.position.z = glassZ;
    front.visible = burst > -4;
    for (let n = 0; n < 900; n += 1) {
      const x = (n % 30 - 14.5) * 3 + hash(n) * 1.4, y = Math.floor(n / 30) * 1.55 + 0.8 + hash(n + 1);
      let size = 1;
      if (burst < 0) { one.position.set(x, y, 0); one.rotation.set(0, 0, hash(n + 2) * 0.2); }
      else {
        const out = Math.exp(-((x / 26) ** 2) - ((y - 14) / 20) ** 2);
        one.position.set(x + x * burst * out * 0.9, Math.max(0.1, y + (hash(n + 3) * 14 - 4) * burst * out - 14 * burst * burst), burst * (14 + hash(n + 4) * 34) * (0.3 + out));
        one.rotation.set(burst * (hash(n + 5) - 0.5) * 12, burst * (hash(n + 6) - 0.5) * 12, hash(n + 2) * 3);
        size = 0.5 + hash(n + 7) * 0.9;
      }
      one.position.z += glassZ;
      const most = fit(one.position);
      one.position.z -= glassZ;
      one.scale.setScalar(Math.min(size, most));
      one.updateMatrix();
      shards.setMatrixAt(n, one.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
  };
  return {group, update, height};
}

// ---------- the swarm ----------
// a beetle small and simple: shell, shield, head and six bent legs
const tinyShape = () => {
  // two wing cases with a seam between them, a neck plate and a head
  const list = [...[-1, 1].map((side) => new THREE.SphereGeometry(1, 10, 8).scale(0.34, 0.45, 0.98).rotateY(-side * 0.1).translate(side * 0.31, 0.62, -0.4)), new THREE.SphereGeometry(1, 10, 6).scale(0.45, 0.34, 0.34).translate(0, 0.6, 0.76),
    new THREE.SphereGeometry(0.22, 8, 6).translate(0, 0.55, 1.14)];
  for (const side of [-1, 1]) {
    for (const [z, lean] of [[0.6, 0.6], [0, 0.05], [-0.55, -0.55]]) {
      list.push(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 4).rotateZ(side * 1.1).translate(side * 0.75, 0.62, z + lean * 0.3),
        new THREE.CylinderGeometry(0.035, 0.05, 0.7, 4).rotateZ(-side * 0.35).translate(side * 1.18, 0.34, z + lean * 0.7));
    }
  }
  const geometry = mergeGeometries(list.map((part) => part.toNonIndexed()), false);
  geometry.setAttribute("mark", new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
  return geometry;
};
export function buildSwarm(metals) {
  const group = new THREE.Group();
  const shape = tinyShape();
  const COUNT = 15000, KINDS = 5;
  const meshes = Array.from({length: KINDS}, (_, kind) => {
    const material = jewel({rough: 0.3, warm: kind / KINDS});
    material.userData.uniforms.glow.value = 0.02;
    material.envMapIntensity = 0.7;
    return instanced(shape, material, COUNT / KINDS, group);
  });
  const wheel = buildWheel(17, metals.gold);
  group.add(wheel.group);
  const one = new THREE.Object3D(), spot = new THREE.Vector3(), next = new THREE.Vector3();
  // where beetle `n` is at `share` of the event
  const place = (out, n, share, t, centre, axle) => {
    const turn = hash(n) * Math.PI * 2, far = 5 + hash(n + 0.3) ** 0.7 * 46;
    // the carpet: out of the cracks at the sides, then round and round over the gold
    const slot = Math.floor(hash(n + 0.7) * 10);
    const from = {x: centre.x + (slot % 2 ? 62 : -62), z: centre.z - 40 + Math.floor(slot / 2) * 22};
    const come = smooth(0, 1, clamp((share - hash(n + 0.5) * 0.16) / 0.22));
    const circle = turn + share * (hash(n + 0.9) > 0.5 ? 3.2 : -2.4) * (16 / far + 0.4);
    const x = mix(from.x, centre.x + Math.cos(circle) * far, come), z = mix(from.z, centre.z + Math.sin(circle) * far, come);
    out.set(x, 0.02 + Math.abs(Math.sin(t * 13 + n)) * 0.12, z);
    // the lift: those nearest the wheel go under it, then all rise as one turning cloud
    const fly = smooth(0.52 + hash(n + 0.2) * 0.14, 0.86, share);
    if (fly > 0) {
      // a round turning cloud with three arms trailing from it, hollow at the axle
      const u = hash(n + 0.4) * 2 - 1, deep = 0.3 + 0.7 * Math.sqrt(hash(n + 0.8));
      const arm = Math.floor(hash(n + 0.6) * 3) * Math.PI * 2 / 3, loose = (hash(n + 0.15) - 0.5) * 0.7;
      const wide = (4 + 30 * Math.sqrt(1 - u * u) * deep) * (0.8 + 0.2 * smooth(0.6, 1, share));
      const round = arm + loose + wide * 0.13 + t * 1.1 - u * 1.6;
      const high = 30 + u * 23 * deep + Math.sin(round * 2 + u * 3) * 4 + smooth(0.6, 1, share) * 6;
      out.lerp(next.set(axle.x + Math.cos(round) * wide, high + Math.sin(t * 4 + n) * 0.7, axle.z + Math.sin(round) * wide), fly);
    }
    return out;
  };
  // `centre`: where the star stands; `share` of the event; `eye`: the camera, before which none may loom
  const update = (t, {share, centre, eye}) => {
    const axle = {x: centre.x, z: centre.z + 30};
    meshes.forEach((mesh, kind) => {
      for (let k = 0; k < COUNT / KINDS; k += 1) {
        const n = k * KINDS + kind;
        place(spot, n, share, t, centre, axle);
        place(next, n, share + 0.004, t + 0.04, centre, axle);
        one.position.copy(spot);
        one.lookAt(next.sub(spot).add(spot));
        const near = Math.hypot(spot.x - centre.x, spot.z - centre.z) < 7.5 && spot.y < 4 || spot.distanceTo(eye) < 15;
        one.scale.setScalar(near ? 0 : (0.4 + hash(n + 1) * 0.35) * smooth(0, 0.04, share));
        one.updateMatrix();
        mesh.setMatrixAt(k, one.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    // the greatest wheel: lifted off its axle flat, then thrown over in the cloud
    const lift = smooth(0.34, 0.6, share), away = smooth(0.72, 1, share);
    wheel.group.position.set(axle.x, mix(18, 30, lift) + away * 30, axle.z);
    wheel.group.rotation.set(-lift * Math.PI / 2 + away * 2.2, 0, away * 1.4);
    wheel.set(t * 0.8, 0);
  };
  return {group, update};
}

// ---------- the storm of tags ----------
export function buildTagStorm(metals) {
  const group = new THREE.Group();
  const COUNT = 2600, KINDS = 4;
  const sheet = new THREE.PlaneGeometry(1.5, 2.25);
  const meshes = Array.from({length: KINDS}, (_, kind) => {
    const material = readBothWays(new THREE.MeshStandardMaterial({map: tagPicture(kind * 13 + 2), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75, emissive: 0x3a3428}));
    return instanced(sheet, material, COUNT / KINDS, group, true);
  });
  const threadSpots = new Float32Array(COUNT * 2 * 3);
  const threads = new THREE.BufferGeometry();
  threads.setAttribute("position", new THREE.BufferAttribute(threadSpots, 3));
  const threadMaterial = new THREE.LineBasicMaterial({color: 0xf6e8c8, transparent: true, opacity: 0.26});
  const lines = new THREE.LineSegments(threads, threadMaterial);
  lines.frustumCulled = false;
  group.add(lines);
  const glow = buildPuffs(0xfff2d0, [[0, 0, 0, 30], [0, 0, 0, 18]], {glow: true, opacity: 0});
  group.add(glow);
  const rays = Array.from({length: 26}, (_, n) => {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(1.4, 60, 8, 1, true).translate(0, -30, 0).rotateX(Math.PI), new THREE.MeshBasicMaterial({color: new THREE.Color().setHSL(n / 26, 0.9, 0.6), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
    ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(hash(n) - 0.5, hash(n + 1) - 0.3, hash(n + 2) - 0.5).normalize());
    group.add(ray);
    return ray;
  });
  const one = new THREE.Object3D(), way = new THREE.Vector3();
  const BALL = 8.5;
  // `share` of the event; the ball hangs at `heart`. It winds up to 0.58, holds its breath, glows and bursts at 0.76
  const toEye = new THREE.Vector3();
  const update = (t, {share, heart, eye}) => {
    const burst = share - 0.76;
    const still = share > 0.6 && share < 0.66;
    const clock = still ? 0 : t;
    toEye.copy(eye).sub(heart).normalize();
    meshes.forEach((mesh, kind) => {
      for (let k = 0; k < COUNT / KINDS; k += 1) {
        const n = k * KINDS + kind;
        const come = smooth(0, 1, clamp((share - hash(n + 0.5) * 0.3) / 0.24));
        const tilt = Math.acos(1 - 2 * hash(n + 0.1)), turn = hash(n + 0.2) * 6.283 + clock * (2.4 - hash(n) * 0.8) * (share < 0.6 ? 1 : 0.15);
        const wind = BALL * (0.86 + hash(n + 0.3) * 0.3);
        const x = Math.sin(tilt) * Math.cos(turn), y = Math.cos(tilt), z = Math.sin(tilt) * Math.sin(turn);
        const start = {x: (hash(n + 0.6) - 0.5) * 140, y: 4 + hash(n + 0.7) * 60, z: (hash(n + 0.8) - 0.5) * 140};
        const reach = wind * (1 + (1 - come) * 3.6);
        one.position.set(mix(heart.x + start.x, heart.x + x * reach, come), mix(start.y, heart.y + y * reach, come), mix(heart.z + start.z, heart.z + z * reach, come));
        if (burst > 0) {
          const out = BALL + (26 + hash(n + 0.9) * 60) * (1 - Math.exp(-burst * 9));
          const fall = Math.max(0, burst - 0.05);
          one.position.set(heart.x + x * out, Math.max(0.1 + hash(n) * 0.4, heart.y + y * out - fall * fall * 900), heart.z + z * out);
        }
        way.set(x, y, z);
        one.lookAt(way.add(one.position));
        one.rotateZ(hash(n + 0.4) * 6.3 + (still ? 0 : (1 - come) * t * 7) + Math.max(0, burst) * 30);
        // the side of the ball toward the eye stays open weave, so the beetle shows through it; none hangs before the lens
        const front = (one.position.x - heart.x) * toEye.x + (one.position.y - heart.y) * toEye.y + (one.position.z - heart.z) * toEye.z;
        const aside = Math.sqrt(Math.max(0, (one.position.x - heart.x) ** 2 + (one.position.y - heart.y) ** 2 + (one.position.z - heart.z) ** 2 - front * front));
        const veils = burst <= 0 && front > 0 && front < BALL * 1.6 && aside < 8;
        const hides = one.position.distanceTo(eye) < 17 || burst > 0 && front > 0 && aside < 7;
        one.scale.setScalar(hides ? 0 : veils ? (n % 5 === 0 ? 0.35 : 0) : 0.7 + hash(n + 1) * 0.7);
        one.updateMatrix();
        mesh.setMatrixAt(k, one.matrix);
        // its thread runs up and out to where it hung; all snap at the burst
        const tied = come > 0.02 && burst < 0.01 && !veils && front < 4;
        const end = [heart.x + start.x * 0.9, 62, heart.z + start.z * 0.9];
        threadSpots.set(tied ? [one.position.x, one.position.y, one.position.z, ...end] : [0, -90, 0, 0, -90, 0], n * 6);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    threads.attributes.position.needsUpdate = true;
    const shine = smooth(0.66, 0.76, share) * (1 - smooth(0.76, 0.9, share));
    // a light behind it while the ball winds: the beetle stands dark against it
    glow.position.copy(heart).addScaledVector(toEye, -5);
    glow.userData.material.opacity = Math.max(shine * 0.6, 0.2 * smooth(0.25, 0.5, share) * (1 - smooth(0.76, 0.8, share)) * (1 + Math.sin(t * 6) * 0.2));
    rays.forEach((ray, n) => {
      ray.position.copy(heart);
      ray.visible = share > 0.68 && share < 0.96;
      ray.material.opacity = 0.22 * smooth(0.68, 0.77, share) * (1 - smooth(0.82, 0.96, share));
      ray.scale.set(1, smooth(0.68, 0.8, share), 1);
    });
  };
  return {group, update};
}
