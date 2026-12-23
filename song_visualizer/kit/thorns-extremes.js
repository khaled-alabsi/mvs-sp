// The five extreme effects of "Love Is War", each changing the whole picture: the heart breaks, the antlers grow into a cathedral of thorns, the
// briar lifts the ring above the clouds, the lake breaks, and the two stags become one giant. A scene picks three of them and asks, at `age` seconds
// into one, what it does: `play(name, age, length, beat)` draws its own shapes and returns what the rest of the scene has to do.
import * as THREE from "three";
import {buildGather} from "./thorns-body.js";
import {buildFlames, buildSteam} from "./thorns-events.js";
import {RED, WHITE, buildPetalMaterial, buildRoseShape} from "./thorns-flora.js";
import {clamp, mix, smooth} from "./song.js";

export const EXTREMES = ["heart", "antlers", "briar", "lake", "giant"];
export const EXTREME_PEAK = {heart: 3.6, antlers: 3.2, briar: 6, lake: 4, giant: 4.2};       // seconds after the start

const place = new THREE.Object3D();
const UP = new THREE.Vector3(0, 1, 0);
const colour = new THREE.Color();

function instanced(shape, material, count) {
  const mesh = new THREE.InstancedMesh(shape, material, count);
  mesh.frustumCulled = false;
  return mesh;
}

const put = (mesh, number, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => {
  place.position.set(x, y, z);
  place.rotation.set(rx, ry, rz);
  place.scale.set(sx, sy, sz);
  place.updateMatrix();
  mesh.setMatrixAt(number, place.matrix);
};

// ---- 1. The heart breaks: glowing glass fills the air and stands still, a wall of fire runs out, every rose burns ----
function buildHeartStorm(random) {
  const group = new THREE.Group();
  const shape = new THREE.TetrahedronGeometry(1, 0);
  shape.scale(1.3, 0.35, 0.7);
  const glass = new THREE.MeshPhysicalMaterial({color: 0xb0101c, roughness: 0.05, metalness: 0.45, clearcoat: 1, emissive: 0xff2a10, emissiveIntensity: 0.35, flatShading: true});
  const shards = instanced(shape, glass, 1500);
  const list = Array.from({length: 1500}, () => {
    const way = new THREE.Vector3(random() - 0.5, random() - 0.42, random() - 0.5).normalize();
    return {way, far: 7 + random() ** 0.6 * 38, size: 0.25 + random() ** 3 * 2.3, spin: [random() * 6, random() * 6, random() * 6]};
  });
  const flames = buildFlames(900);
  flames.uniforms.uTint.value.setRGB(0.36, 0.3, 0.28);       // hundreds lie over each other, so each is faint
  const seeds = Array.from({length: 900}, () => [random(), random(), random()]);
  group.add(shards, flames.mesh);

  const play = (age, length, beat) => {
    const since = age - EXTREME_PEAK.heart;
    const swell = 1 + 2 * smooth(0.3, EXTREME_PEAK.heart, age) ** 1.5 + beat.pulse * 0.25 * smooth(0, 2, age);
    const back = smooth(2.1, 3.4, since);
    const out = (1 - Math.exp(-Math.max(0, Math.min(since, 0.75)) * 4.5)) * (1 - back) + Math.max(0, Math.min(since, 2.1) - 0.75) * 0.012;
    shards.visible = since >= 0 && since < 3.45;
    if (shards.visible) {
      list.forEach((shard, k) => {
        const turn = Math.min(since, 0.75) * 3 + back * 5;
        put(shards, k, shard.way.x * shard.far * out, 11 + shard.way.y * shard.far * out, shard.way.z * shard.far * out,
            shard.spin[0] + turn, shard.spin[1] + turn * 0.7, shard.spin[2], shard.size * (1 - back * 0.5));
      });
      shards.instanceMatrix.needsUpdate = true;
    }
    const burning = smooth(0, 0.5, since) * smooth(length - 0.2, length - 2, age);
    if (since >= 0) {
      // the wall that runs out over the valley
      const radius = 16 + since * 17;
      for (let k = 0; k < 420 && radius < 100; k += 1) {
        const [a, b, c] = seeds[k];
        const turn = (k / 420) * Math.PI * 2 + a * 0.02;
        const share = (since * (1.3 + c) + a) % 1;
        const high = (4 + b * 7) * smooth(100, 60, radius);
        flames.write(Math.cos(turn) * (radius + c * 3), high * 0.5 + share * high * 0.7, Math.sin(turn) * (radius + c * 3), high * (0.75 - share * 0.3), share * 0.8, a * 9);
      }
      // and every rose round the lake
      for (let k = 420; k < 900 && burning > 0.02; k += 1) {
        const [a, b, c] = seeds[k];
        const turn = a * Math.PI * 2;
        const far = 16.8 + b * 3;
        const share = (beat.t * (1 + c) + b) % 1;
        flames.write(Math.cos(turn) * far, 1.6 + share * 5 + c * 2, Math.sin(turn) * far, (1.1 + c * 1.4) * burning * (1 - share * 0.5), share, a * 7);
      }
    }
    flames.finish(beat.t);
    const burst = since >= 0 ? smooth(0, 0.08, since) * (1 - smooth(3.3, 3.45, since)) : 0;

    return {mood: "fire", heartScale: since < 0 ? swell : 1 + 1.3 * smooth(3.3, 5, since), heartHigh: mix(0, 7.5, smooth(0.3, 2.6, age)) * smooth(length, length - 1.5, age),
            heartGone: burst > 0.5, blaze: smooth(1, EXTREME_PEAK.heart, age), burn: burning,
            stagBack: 10 * smooth(0.2, 2.2, age) * smooth(length - 0.2, length - 2.2, age), stagRear: smooth(1, 2.6, age) * smooth(length - 1.5, length - 3.5, age),
            shake: since >= 0 ? Math.exp(-since * 1.6) * 1.6 : smooth(1, 3.6, age) * 0.25 * beat.pulse,
            flash: since >= 0 ? Math.exp(-since * 3) * 0.35 : 0, flashColour: 0xff6a20, flashAt: [0, 11, 0]};
  };
  const view = (age) => {
    const since = age - EXTREME_PEAK.heart;
    const turn = -0.25 + age * 0.05;
    const far = since < 0 ? mix(44, 36, smooth(0, 3.6, age)) : mix(44, 72, smooth(0, 1.4, since)) - 14 * smooth(3, 7, since);
    return {eye: [Math.sin(turn) * far, 7 + smooth(0, 2, since) * 16, Math.cos(turn) * far], look: [0, 11, 0], fov: 52};
  };

  return {group, play, view};
}

// ---- 2. The antlers grow: a cathedral of thorns fills the sky, a branch more on every beat, roses by the hundred, lightning; then it shatters ----
function buildCathedral(random) {
  const group = new THREE.Group();
  const gather = buildGather();
  gather.tube(Array.from({length: 9}, (_, k) => [0, k / 8, 0]), (share) => 1 - share * 0.35, 10, () => [1, 1, 1], 0.14, 5);
  for (let k = 0; k < 7; k += 1) gather.thorn([Math.cos(k * 2.4) * 0.8, 0.1 + k * 0.12, Math.sin(k * 2.4) * 0.8], [Math.cos(k * 2.4), 0.3, Math.sin(k * 2.4)], [0, 1, 0], 0.9 / 4, 0.3, () => [1.3, 1.3, 1.3]);
  const beam = gather.finish();

  // the branches, level by level: each starts where its parent ended
  const branchList = [];
  const grow = (from, way, long, wide, level, side) => {
    const to = from.clone().addScaledVector(way, long);
    branchList.push({from, way, long, wide, level, side, to});
    if (level >= 6) return;
    const children = level < 2 ? 3 : 2;
    for (let k = 0; k < children; k += 1) {
      const next = way.clone().add(new THREE.Vector3((random() - 0.5 + (k - (children - 1) / 2) * 0.75) * 1.5, random() * 0.7 - 0.12, (random() - 0.5) * 0.75)).normalize();
      grow(to, next, long * (0.74 + random() * 0.14), wide * 0.64, level + 1, side);
    }
  };
  for (const side of [-1, 1]) {
    for (const [x, y, z] of [[0.8, 0.75, 0], [0.3, 1, 0.3], [1.2, 0.3, -0.2]]) grow(new THREE.Vector3(side * 1.5, 11.5, 0), new THREE.Vector3(side * x, y, z).normalize(), 13, 1.15, 1, side);
  }
  const steel = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.45, metalness: 0.6, emissive: 0xffffff, emissiveIntensity: 0});
  steel.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance = diffuseColor.rgb * 0.22;");
  };
  const branches = instanced(beam, steel, branchList.length);
  branchList.forEach((branch, k) => branches.setColorAt(k, colour.set(branch.side < 0 ? 0xc88a80 : 0xc4d4f0)));

  const tips = branchList.filter((branch) => branch.level >= 3);
  const roseList = Array.from({length: 700}, () => {
    const branch = tips[Math.floor(random() * tips.length)];
    return {branch, at: branch.level === 6 ? 1 : 0.3 + random() * 0.7, size: 0.5 + random() ** 2 * 1.3, spin: [random() * 2 - 1, random() * 6, random() * 2 - 1], late: random() * 0.5};
  });
  const roses = instanced(buildRoseShape(16, 4, 4), buildPetalMaterial(0xffffff, {value: 0.55}), 700);
  roseList.forEach((rose, k) => roses.setColorAt(k, colour.copy(rose.branch.side < 0 ? RED : WHITE)));

  // lightning: a jagged way from the root up one chain of branches, a new one on every beat
  const bolt = instanced(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 2.6, 3.4), fog: false}), 260);
  const leaves = branchList.filter((branch) => branch.level === 6);
  const chains = Array.from({length: 24}, () => {
    let branch = leaves[Math.floor(random() * leaves.length)];
    const points = [branch.to];
    while (branch) {
      points.unshift(branch.from);
      branch = branchList.find((other) => other.to === branch.from);
    }
    return points;
  });
  const kinks = Array.from({length: 64}, () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5));
  group.add(branches, roses, bolt);

  const from = new THREE.Vector3(), to = new THREE.Vector3(), way = new THREE.Vector3(), middle = new THREE.Vector3();
  const play = (age, length, beat) => {
    const since = age - EXTREME_PEAK.antlers;
    const breakAt = length - 2.6 - EXTREME_PEAK.antlers;
    const broken = Math.max(0, since - breakAt);
    const fly = (spot, k, into) => {
      into.copy(spot);
      if (!broken) return into;
      into.x += (spot.x * 0.55 + kinks[k % 64].x * 16) * broken;
      into.y += (kinks[(k + 7) % 64].y * 14 + 7) * broken - 11 * broken * broken;
      into.z += kinks[(k + 3) % 64].z * 24 * broken;
      return into;
    };
    const levelsUp = since < 0 ? 0 : 1 + since * 2.1;       // about one level a beat
    branchList.forEach((branch, k) => {
      const share = clamp(levelsUp - branch.level + 1);
      const thick = branch.wide * smooth(0, 0.3, share) * (1 - smooth(1.3, 2.4, broken));
      place.position.copy(fly(branch.from, k, from));
      place.quaternion.setFromUnitVectors(UP, branch.way);
      if (broken) place.rotateX(broken * kinks[k % 64].x * 9);
      place.scale.set(thick, branch.long * Math.max(0.001, share), thick);
      place.updateMatrix();
      branches.setMatrixAt(k, place.matrix);
    });
    roseList.forEach((rose, k) => {
      const open = smooth(rose.branch.level - 0.3 + rose.late, rose.branch.level + 0.6 + rose.late, levelsUp);
      fly(middle.copy(rose.branch.from).addScaledVector(rose.branch.way, rose.branch.long * rose.at), k, to);
      put(roses, k, to.x, to.y, to.z, rose.spin[0] + 0.9 + broken * 5, rose.spin[1], rose.spin[2], rose.size * open * (1 + beat.pulse * 0.25) * (1 - smooth(1.6, 2.5, broken)) + 0.0001);
    });
    let used = 0;
    if (since > 0.6 && !broken && beat.age < 0.3) {
      for (let n = 0; n < 3; n += 1) {
        const chain = chains[(beat.number * 5 + n * 7) % chains.length];
        const deep = Math.min(chain.length, Math.floor(levelsUp) + 1);
        for (let k = 1; k < deep && used < 255; k += 1) {
          let last = chain[k - 1];
          for (let part = 1; part <= 5 && used < 255; part += 1) {
            to.copy(chain[k - 1]).lerp(chain[k], part / 5);
            if (part < 5) to.addScaledVector(kinks[(beat.number + k * 7 + part * 3 + n) % 64], 2.6);
            way.subVectors(to, last);
            const long = way.length();
            place.position.copy(last).addScaledVector(way, 0.5);
            place.quaternion.setFromUnitVectors(UP, way.normalize());
            const thick = 0.16 * (1 - beat.age / 0.3);
            place.scale.set(thick, long, thick);
            place.updateMatrix();
            bolt.setMatrixAt(used, place.matrix);
            used += 1;
            last = to.clone();
          }
        }
      }
    }
    bolt.count = used;
    for (const mesh of [branches, roses, bolt]) mesh.instanceMatrix.needsUpdate = true;

    return {mood: since < 0 ? "blizzard" : "night", shake: since >= 0 ? Math.exp(-since * 2) * 1.4 + (broken ? Math.exp(-broken * 2) * 1.3 : 0) : 0,
            flash: Math.max(since >= 0 ? Math.exp(-since * 2.5) : 0, broken ? Math.exp(-broken * 3) : 0, used ? 0.3 : 0), flashColour: 0xbcd4ff, flashAt: [0, 16, 3]};
  };
  const view = (age) => {
    const since = age - EXTREME_PEAK.antlers;
    const pull = smooth(-0.2, 3.4, since);
    const turn = 0.2 * Math.sin(age * 0.23);
    const far = mix(34, 70, pull) - smooth(1, 5, since) * 6;
    return {eye: [Math.sin(turn) * far, mix(9, 3, pull), Math.cos(turn) * far], look: [0, mix(11, 34, pull), 0], fov: mix(44, 66, pull)};
  };

  return {group, play, view};
}

// ---- 3. The briar: vines as thick as towers break through the ice and lift the whole ring, with both stags, above the clouds ----
function buildLift(random) {
  const group = new THREE.Group();
  const vines = Array.from({length: 12}, (_, number) => {
    const gather = buildGather();
    const turn = (number / 12) * Math.PI * 2 + random() * 0.3;
    const points = Array.from({length: 60}, (_, k) => {
      const share = k / 59;
      const round = turn + Math.sin(share * 3 + number) * 0.5 + share * (number % 2 ? 0.9 : -0.9);
      const far = 26 + Math.sin(share * 7 + number) * 3 - share * 7 + smooth(0.85, 1, share) * -6;
      return [Math.cos(round) * far, share, Math.sin(round) * far];
    });
    // one unit high: stretched to its height when drawn
    const dark = () => [0.11, 0.075, 0.06];
    const tall = points.map(([x, y, z]) => [x, y * 75, z]);
    gather.tube(tall, (share) => (number % 3 === 0 ? 3.4 : 2.3) * (1 - share * 0.55), 18, dark, 0.2, 6);
    for (let k = 1; k < 59; k += 1) {
      for (let n = 0; n < 2; n += 1) gather.thorn(tall[k], [random() - 0.5, random() - 0.6, random() - 0.5], [0, -1, 0], 3 + random() * 4, 0.7, (tip) => (tip ? [0.55, 0.42, 0.34] : dark()));
    }
    const mesh = new THREE.Mesh(gather.finish(), new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.72, metalness: 0.15, emissive: 0x0a0504}));
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, late: number * 0.33};
  });
  // the ground that goes up with them: a disc of snow and black ice on a ragged rock
  const rock = new THREE.ConeGeometry(22.5, 20, 40, 6, true);
  rock.rotateX(Math.PI);
  const corner = rock.attributes.position;
  for (let k = 0; k < corner.count; k += 1) {
    const [x, y, z] = [corner.getX(k), corner.getY(k), corner.getZ(k)];
    const jag = 1 + (y < 9.5 ? 0.28 * Math.sin(Math.atan2(z, x) * 7 + y) + 0.14 * Math.sin(Math.atan2(z, x) * 19 - y * 2) : 0);
    corner.setXYZ(k, x * jag, y, z * jag);
  }
  rock.computeVertexNormals();
  const slab = new THREE.Mesh(rock, new THREE.MeshStandardMaterial({color: 0x1c1a22, roughness: 0.9, flatShading: true, side: THREE.DoubleSide}));
  slab.position.y = -10.1;
  const rim = new THREE.Mesh(new THREE.RingGeometry(16, 22.6, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x8a92a4, roughness: 0.8}));
  rim.position.y = -0.04;
  const ice = new THREE.Mesh(new THREE.CircleGeometry(16.1, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x141020, roughness: 0.2, metalness: 0.3}));
  ice.position.y = -0.03;
  const platform = new THREE.Group();
  platform.add(slab, rim, ice);
  const clouds = buildSteam(300);
  const cloudList = Array.from({length: 300}, () => ({turn: random() * 6.283, far: 34 + random() ** 0.8 * 140, high: random(), size: 7 + random() * 10}));
  group.add(platform, clouds.mesh);

  const play = (age, length, beat) => {
    const high = 62 * smooth(0.8, EXTREME_PEAK.briar, age) * (1 - smooth(length - 2.6, length - 0.15, age) ** 1.6);
    for (const vine of vines) {
      const rise = smooth(vine.late * 0.5, vine.late * 0.5 + 1.1, age);
      vine.mesh.visible = rise > 0;
      // a vine first shoots up of its own, then carries the ring
      vine.mesh.scale.y = Math.max(0.001, Math.max(rise * 0.3, (high + 6) / 75)) * smooth(length, length - 1, age);
    }
    platform.position.y = high;
    platform.visible = high > 0.5;
    for (const [k, cloud] of cloudList.entries()) {
      const turn = cloud.turn + beat.t * 0.02;
      clouds.write(Math.cos(turn) * cloud.far, 24 + cloud.high * 6, Math.sin(turn) * cloud.far, cloud.size, 0.15 + cloud.high * 0.35, k);
    }
    clouds.uniforms.uTint.value.setRGB(0.42, 0.34, 0.5);
    clouds.finish(beat.t);
    clouds.mesh.visible = age > 0.6 && age < length - 0.5;

    return {mood: "dawn", ringHigh: high, shake: age < 2.5 ? (1 - age / 2.5) * 0.5 + beat.pulse * 0.4 : beat.pulse * 0.12 + (age > length - 0.6 ? 1.4 : 0),
            flash: 0, flashColour: 0xffb080, flashAt: [0, 4, 0]};
  };
  const view = (age, length, high) => {
    // once the ring is up, the lens flies round it and comes in on the stags
    const turn = 0.45 - age * 0.06 - smooth(3.5, length - 1, age) * 0.9;
    const above = smooth(22, 55, high);
    const near = smooth(4.5, 8.5, age) * above;
    const far = mix(76, 44, near);
    return {eye: [Math.sin(turn) * far, mix(5, high + 26 - near * 10, above), Math.cos(turn) * far], look: [0, high * 0.86 + 7 - above * 6 + near * 9 + smooth(4, 6, age) * above * 7, 0], fov: 52};       // high enough for the antlers when they rear
  };

  return {group, play, view};
}

// ---- 4. The lake breaks: plates of ice tilt and rise, blood-red light and roses pour up from below ----
function buildBreak(random) {
  const group = new THREE.Group();
  // a jagged floe: every corner of the slab stands a different way out from its middle
  const shape = new THREE.CylinderGeometry(1, 0.85, 0.9, 9, 1).toNonIndexed();
  const reach = Array.from({length: 9}, () => 0.62 + random() * 0.66);
  const corner = shape.attributes.position;
  for (let k = 0; k < corner.count; k += 1) {
    const [x, z] = [corner.getX(k), corner.getZ(k)];
    if (Math.hypot(x, z) < 0.1) continue;
    const at = reach[Math.round((Math.atan2(x, z) / 6.2831853) * 9 + 9) % 9];
    corner.setXYZ(k, x * at, corner.getY(k), z * at);
  }
  shape.computeVertexNormals();
  const cells = [];
  for (let row = -4; row <= 4; row += 1) {
    for (let col = -4; col <= 4; col += 1) {
      const [x, z] = [(col + (row % 2) * 0.5) * 6.4 + (random() - 0.5) * 1.6, row * 5.6 + (random() - 0.5) * 1.6];
      if (Math.hypot(x, z) < 23) cells.push({x, z, far: Math.hypot(x, z), rise: random(), tilt: [random() - 0.5, random() * 6, random() - 0.5]});
    }
  }
  const plates = instanced(shape, new THREE.MeshPhysicalMaterial({color: 0xd4e8ff, roughness: 0.2, metalness: 0.1, clearcoat: 1, flatShading: true, emissive: 0x34465e}), cells.length);
  plates.castShadow = true;
  const below = new THREE.Mesh(new THREE.CircleGeometry(20, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 0.18, 0.1), fog: false}));
  below.position.y = 0.13;
  const beamUniforms = {uShine: {value: 0}, uTime: {value: 0}};
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(34, 17, 90, 72, 1, true), new THREE.ShaderMaterial({
    uniforms: beamUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uShine, uTime; varying vec2 vUv;
      void main() {
        float rays = 0.45 + 0.3 * sin(vUv.x * 125.66 + uTime * 1.7) + 0.25 * sin(vUv.x * 282.74 - uTime * 2.9);
        gl_FragColor = vec4(vec3(1.0, 0.06, 0.05) * rays * pow(max(1.0 - vUv.y, 0.0), 1.7) * uShine, 1.0);
      }`,
  }));
  beam.position.y = 44;
  const roses = instanced(buildRoseShape(16, 4, 4), buildPetalMaterial(0xffffff, {value: 0.6}), 420);
  const roseList = Array.from({length: 420}, () => ({turn: random() * 6.283, far: 9 + random() * 9, start: random(), speed: 0.16 + random() * 0.22, size: 0.3 + random() ** 2 * 0.8, red: random() < 0.75, spin: random() * 6}));
  roseList.forEach((rose, k) => roses.setColorAt(k, colour.copy(rose.red ? RED : WHITE)));
  // slivers of the ice flung high by the break
  const slivers = instanced(new THREE.TetrahedronGeometry(1, 0).scale(0.45, 2.4, 0.45), new THREE.MeshStandardMaterial({color: 0xcfe2ff, roughness: 0.15, emissive: 0x50101a, flatShading: true}), 160);
  const sliverList = Array.from({length: 160}, () => ({turn: random() * 6.283, far: 6 + random() * 16, speed: 14 + random() * 26, size: 0.35 + random() * 0.8}));
  group.add(below, plates, beam, roses, slivers);

  const play = (age, length, beat) => {
    const broke = smooth(0.4, 1.6, age) * smooth(length - 0.1, length - 1.8, age);
    cells.forEach((cell, k) => {
      const reached = smooth(cell.far * 0.07, cell.far * 0.07 + 0.7, age - 0.3) * smooth(length - 0.1, length - 1.6, age);
      const high = reached * (0.5 + cell.rise * 2 + (cell.far > 13 ? (cell.far - 13) * 0.55 : 0) + Math.sin(beat.t * 2 + k) * 0.4 + beat.pulse * cell.rise * 1.8);
      const lean = reached * (0.9 + Math.max(0, cell.far - 8) * 0.14);
      put(plates, k, cell.x * (1 + reached * 0.34), high * 1.3 - 0.3, cell.z * (1 + reached * 0.34), cell.tilt[0] * lean, cell.tilt[1], cell.tilt[2] * lean, 3.5 - reached * 0.7 + cell.rise * reached * 0.6, 1.1, 3.5 - reached * 0.9);
    });
    plates.instanceMatrix.needsUpdate = true;
    const flung = Math.max(0, age - 0.6);
    sliverList.forEach((sliver, k) => {
      const up = sliver.speed * flung - 4.5 * flung * flung;
      const out = sliver.far + flung * 2.5;
      put(slivers, k, Math.cos(sliver.turn) * out, Math.max(0, up % 48), Math.sin(sliver.turn) * out, flung * 3 + k, k, flung * 2, up > 0 ? sliver.size * broke + 0.0001 : 0.0001);
    });
    slivers.instanceMatrix.needsUpdate = true;
    plates.visible = age > 0.3;
    below.visible = broke > 0.05;
    // deep red water, dark enough for the pale ice to stand against it
    below.material.color.setRGB(0.55, 0.012, 0.01).multiplyScalar(broke * (0.7 + beat.pulse * 0.8));
    beamUniforms.uShine.value = broke * (0.08 + beat.pulse * 0.14);
    beamUniforms.uTime.value = beat.t;
    roseList.forEach((rose, k) => {
      const share = (rose.start + age * rose.speed) % 1;
      const out = rose.far * (1 + share * 0.4);
      put(roses, k, Math.cos(rose.turn + share * 2) * out, share * 52, Math.sin(rose.turn + share * 2) * out, rose.spin + age * 2, rose.spin, age + rose.spin,
          rose.size * broke * smooth(0, 0.08, share) * smooth(1, 0.8, share) + 0.0001);
    });
    roses.instanceMatrix.needsUpdate = true;

    return {mood: "red", lakeGone: broke > 0.05, leap: broke, shake: age < 2 ? 0.9 * (1 - age / 2) + beat.pulse * 0.5 : beat.pulse * 0.2,
            flash: broke * (0.18 + beat.pulse * 0.22), flashColour: 0xff1a18, flashAt: [0, 2.5, 0]};
  };
  const view = (age) => {
    // from high above the break the lens circles down until the plates stand before it
    const turn = -0.5 + age * 0.2;
    const far = 39 - smooth(EXTREME_PEAK.lake - 1, EXTREME_PEAK.lake + 1, age) * 6 + smooth(5, 10, age) * 5;
    return {eye: [Math.sin(turn) * far, 31 - age * 1.9, Math.cos(turn) * far], look: [0, 7 + smooth(4, 10, age) * 3, 0], fov: 54};
  };

  return {group, play, view};
}

// ---- 5. The giant: both unravel into thorns that wind into one huge stag with four antlers, who rears against the moon and stamps ----
function buildGiant(random, giant) {
  const group = new THREE.Group();
  const shape = new THREE.ConeGeometry(0.22, 2.6, 5);
  const thorns = instanced(shape, new THREE.MeshStandardMaterial({color: 0xaab4cc, roughness: 0.3, metalness: 0.9, emissive: 0x401018}), 2200);
  const size = 2.5;
  const list = Array.from({length: 2200}, (_, k) => {
    // where it starts (on one of the two) and where it goes (on the giant: body, neck, head, legs)
    const side = k % 2 ? 1 : -1;
    const part = random();
    const at = part < 0.45 ? [mix(-5, 3, random()), 9 + random() * 1.8, (random() - 0.5) * 3]
      : part < 0.65 ? [mix(2.5, 6.5, random()), 9.5 + random() * 5, (random() - 0.5) * 1.5]
      : [(random() < 0.5 ? -4.6 : 2.8) + (random() - 0.5), random() * 8, (random() < 0.5 ? -1.3 : 1.3) + (random() - 0.5) * 0.6];
    return {from: [side * (7 + random() * 9), 2 + random() * 12, (random() - 0.5) * 5], to: at.map((value) => value * size), late: random(), turn: random() * 6.283, spin: [random() * 6, random() * 6]};
  });
  // cracks that run over the ground from where he stamps, and up the mountains
  const cracks = instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({color: new THREE.Color(3, 0.7, 0.2), fog: false}), 900);
  const crackList = [];
  for (let ray = 0; ray < 18; ray += 1) {
    let turn = (ray / 18) * Math.PI * 2 + random() * 0.3;
    let [x, z] = [Math.cos(turn) * 7, Math.sin(turn) * 7];
    for (let k = 0; k < 34; k += 1) {
      turn += (random() - 0.5) * 0.9 + ((ray / 18) * Math.PI * 2 - turn) * 0.3;
      const long = 2 + random() * 3.4;
      const [nx, nz] = [x + Math.cos(turn) * long, z + Math.sin(turn) * long];
      crackList.push({x: (x + nx) / 2, z: (z + nz) / 2, turn, long, wide: 0.75 * (1 - k / 40), far: Math.hypot(x, z)});
      [x, z] = [nx, nz];
    }
  }
  const dust = buildSteam(260);
  group.add(giant.group, thorns, cracks, dust.mesh);

  const play = (age, length, beat) => {
    const whole = smooth(EXTREME_PEAK.giant - 1.5, EXTREME_PEAK.giant - 0.2, age) * smooth(length - 1.3, length - 2, age);
    const tear = smooth(length - 2, length - 0.2, age);
    giant.group.visible = whole > 0.5;
    const up = smooth(EXTREME_PEAK.giant, EXTREME_PEAK.giant + 1, age) * smooth(length - 2.6, length - 3.4, age);
    // he rears, and comes down on every other beat
    const stamp = Math.abs(Math.sin((beat.number * 0.5 + clamp(beat.age / 0.6) * 0.5) * Math.PI));
    const rear = up * stamp ** 0.6;
    if (giant.group.visible) giant.rear(rear, beat);
    thorns.visible = age > 0.2 && age < length - 0.1 && (whole < 1 || tear > 0);
    if (thorns.visible) {
      list.forEach((thorn, k) => {
        const gather = smooth(0.3 + thorn.late * 1.4, EXTREME_PEAK.giant - 0.4 + thorn.late * 0.3, age);
        const share = gather * (1 - smooth(thorn.late * 0.3, 1, tear));
        const swirl = Math.sin(Math.PI * share) * (14 + thorn.late * 12);
        const turn = thorn.turn + age * 4;
        const shown = age < EXTREME_PEAK.giant + 0.2 || tear > 0 ? smooth(0.2, 0.7, age) * smooth(length - 0.1, length - 0.6, age) : 0;
        put(thorns, k, mix(thorn.from[0], thorn.to[0], share) + Math.cos(turn) * swirl, mix(thorn.from[1], thorn.to[1], share) + swirl * 0.5 * thorn.late,
            mix(thorn.from[2], thorn.to[2], share) + Math.sin(turn) * swirl, thorn.spin[0] + age * 3, thorn.spin[1], age * 2, shown * (0.5 + thorn.late) + 0.0001);
      });
      thorns.instanceMatrix.needsUpdate = true;
    }
    const since = age - EXTREME_PEAK.giant - 1;
    let used = 0;
    if (since > 0) {
      for (const crack of crackList) {
        const open = smooth(crack.far - 8, crack.far, since * 34) * smooth(length, length - 1.2, age);
        if (open <= 0.02) continue;
        const rise = Math.max(0, crack.far - 96) * 0.55;       // on the slopes of the mountains they climb
        put(cracks, used, crack.x * (1 + Math.max(0, crack.far - 40) * 0.012), 0.2 + rise, crack.z * (1 + Math.max(0, crack.far - 40) * 0.012), 0, -crack.turn, 0,
            crack.long * 1.2, 0.25, crack.wide * open * (0.6 + beat.pulse));
        used += 1;
      }
    }
    cracks.count = used;
    cracks.instanceMatrix.needsUpdate = true;
    const landed = up > 0.5 && beat.number % 2 === 0 ? beat.age : 9;
    for (let k = 0; k < 260 && landed < 1.1; k += 1) {
      const item = list[k];
      const out = 6 + (1 - Math.exp(-landed * 4)) * (10 + item.late * 16);
      dust.write(Math.cos(item.turn) * out, 0.5 + item.late * landed * 9, Math.sin(item.turn) * out, 2 + landed * 5, landed / 1.1, k);
    }
    dust.uniforms.uTint.value.setRGB(0.45, 0.5, 0.62);
    dust.finish(beat.t);

    return {mood: "red", stagsGone: age > 0.5 && age < length - 0.45, heartHigh: 0, shake: up * (landed < 0.4 ? (0.4 - landed) * 4.5 : 0) + (1 - whole) * 0.15,
            flash: Math.max(Math.exp(-Math.abs(age - EXTREME_PEAK.giant) * 4), landed < 9 ? Math.exp(-landed * 6) * 0.7 : 0), flashColour: 0xbfd4ff, flashAt: [0, 22, 16], moon: true};
  };
  const view = (age) => {
    const turn = 0.14 * Math.sin(age * 0.3) + 0.06;
    const near = smooth(EXTREME_PEAK.giant - 1, EXTREME_PEAK.giant + 1, age);
    const far = mix(46, 58, near) - smooth(EXTREME_PEAK.giant + 1, EXTREME_PEAK.giant + 5, age) * 6;
    return {eye: [Math.sin(turn) * far, mix(12, 3.5, near), Math.cos(turn) * far], look: [0, mix(10, 29, near), 0], fov: 58};
  };

  return {group, play, view};
}

// `giant`: {group, rear(share, beat)}: the third stag the scene builds for the last effect. `picked`: the names a video shows
export function buildExtremes(random, giant, picked) {
  const group = new THREE.Group();
  const builders = {heart: buildHeartStorm, antlers: buildCathedral, briar: buildLift, lake: buildBreak, giant: (chance) => buildGiant(chance, giant)};
  const effects = Object.fromEntries(EXTREMES.filter((name) => picked.includes(name)).map((name) => [name, builders[name](random)]));
  for (const effect of Object.values(effects)) group.add(effect.group);
  const hide = () => {
    for (const effect of Object.values(effects)) effect.group.visible = false;
  };
  const play = (name, age, length, beat) => {
    hide();
    effects[name].group.visible = true;
    return effects[name].play(age, length, beat);
  };
  const view = (name, age, length, high) => effects[name].view(age, length, high);

  return {group, play, view, hide};
}
