// What the extreme parts of the effect `elevator` are built from: small floors by the hundred with dancers in them ("pods"), the tower tied into
// loops and a knot, the mirror ball as large as a stadium whose tiles each show another floor, and the pieces of the roof it bursts.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

const POD = {wide: 5.2, high: 3.4, deep: 2.6};
const PALETTE = [[0xff9a2a, 0xffd27a], [0x14c890, 0xff6fa0], [0x2a6cff, 0xffc24a], [0xd8142c, 0xff6a50], [0xa070ff, 0xf4e8ff], [0x14c8c0, 0xff8a40], [0xff4a9a, 0x7a6aff]];

// The inside of one small floor, painted by its shader: a deco wall in its colour, its own band as columns, and a glass floor that glows
function buildPodShell(count) {
  const {wide, high, deep} = POD;
  const part = (geometry, kind) => {
    geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(kind), 1));
    return geometry;
  };
  const geometry = mergeGeometries([part(new THREE.PlaneGeometry(wide, high).translate(0, high / 2, -deep / 2), 0),
                                    part(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), 1),
                                    part(new THREE.PlaneGeometry(wide, deep).rotateX(Math.PI / 2).translate(0, high, 0), 2),
                                    part(new THREE.PlaneGeometry(deep, high).rotateY(Math.PI / 2).translate(-wide / 2, high / 2, 0), 3),
                                    part(new THREE.PlaneGeometry(deep, high).rotateY(-Math.PI / 2).translate(wide / 2, high / 2, 0), 3)]);
  const colourA = new Float32Array(count * 3);
  const colourB = new Float32Array(count * 3);
  const look = new Float32Array(count * 2);
  geometry.setAttribute("aColourA", new THREE.InstancedBufferAttribute(colourA, 3));
  geometry.setAttribute("aColourB", new THREE.InstancedBufferAttribute(colourB, 3));
  geometry.setAttribute("aLook", new THREE.InstancedBufferAttribute(look, 2));       // its band's height, and its pattern
  const uniforms = {beat: {value: 0}};
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute float aKind; attribute vec3 aColourA, aColourB; attribute vec2 aLook; varying vec3 at, one, two; flat varying float kind; flat varying vec2 look_;
      void main() { at = position; one = aColourA; two = aColourB; kind = aKind; look_ = aLook; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float beat; varying vec3 at, one, two; flat varying float kind; flat varying vec2 look_;
      float chance(float n) { return fract(sin(n * 91.7) * 43758.5453); }
      void main() {
        float level = look_.x, pattern = look_.y;
        float high = at.y / ${high.toFixed(1)};
        vec3 colour;
        if (kind < 0.5) {
          colour = one * (0.16 + 0.34 * (1.0 - high));
          float shape = pattern < 0.34 ? fract(length(vec2(fract(at.x * 0.77) - 0.5, at.y * 0.77 - floor(at.y * 0.77))) * 4.0)
                      : pattern < 0.67 ? fract(length(vec2(abs(at.x), at.y - 0.3)) * 2.2) : fract(at.x * 2.4 + step(2.0, at.y) * 0.5);
          colour *= 0.7 + 0.6 * smoothstep(0.4, 0.5, shape) * (1.0 - smoothstep(0.85, 0.95, shape));
          float column = floor((at.x + 2.6) / 0.4), inX = fract((at.x + 2.6) / 0.4);
          float tall = 0.25 + level * 2.5 * (0.45 + 0.55 * chance(column + pattern * 31.0));
          float bar = step(0.2, inX) * step(inX, 0.8) * step(at.y, tall) * step(0.2, fract(at.y / 0.2));
          colour = mix(colour, mix(one, two, at.y / 2.4) * 1.25, bar);
          float window_ = length(vec2(abs(at.x) - 1.5, max(0.0, at.y - 2.2) * 1.3));
          colour += two * exp(-pow((window_ - 0.55) * 14.0, 2.0)) * 0.55;
        } else if (kind < 1.5) {
          vec2 tile = abs(fract(vec2(at.x + at.z, at.x - at.z) * 1.3) - 0.5);
          float joint = smoothstep(0.43, 0.49, max(tile.x, tile.y));
          colour = mix(two * (0.35 + level * 0.8 + beat * 0.4), vec3(0.5, 0.33, 0.12), joint);
        } else if (kind < 2.5) {
          colour = one * 0.1 + two * exp(-dot(at.xz, at.xz) * 2.0) * (0.9 + beat);
        } else colour = one * (0.1 + 0.3 * (1.0 - high)) + two * 0.1 * smoothstep(0.9, 1.0, abs(sin(at.z * 6.0)));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }), count);
  mesh.frustumCulled = false;

  return {mesh, uniforms, colourA, colourB, look, geometry};
}

export function buildPods(count, crowdList) {
  const {wide, high, deep} = POD;
  const group = new THREE.Group();
  const shell = buildPodShell(count);
  const colour = new THREE.Color();
  for (let number = 0; number < count; number += 1) {
    const [one, two] = PALETTE[(number * 3 + Math.floor(number / 5)) % PALETTE.length];
    colour.set(one).toArray(shell.colourA, number * 3);
    colour.set(two).toArray(shell.colourB, number * 3);
    shell.look[number * 2 + 1] = (number * 0.618) % 1;
  }
  // The frame: slabs, jambs and a fan of brass over the opening
  const list = [new THREE.BoxGeometry(wide + 0.3, 0.2, deep + 0.1).translate(0, -0.11, 0), new THREE.BoxGeometry(wide + 0.3, 0.2, 0.2).translate(0, high + 0.1, deep / 2)];
  for (const side of [-1, 1]) list.push(new THREE.BoxGeometry(0.2, high, 0.2).translate(side * (wide / 2 + 0.05), high / 2, deep / 2), new THREE.BoxGeometry(0.06, high * 0.8, 0.08).translate(side * (wide / 2 - 0.2), high * 0.4, deep / 2 + 0.08));
  for (let ray = -3; ray <= 3; ray += 1) list.push(new THREE.BoxGeometry(0.07, 0.55, 0.05).translate(0, 0.28, 0).rotateZ(ray * 0.38).translate(0, high - 0.45, deep / 2 + 0.05));
  const frames = new THREE.InstancedMesh(mergeGeometries(list), new THREE.MeshStandardMaterial({color: 0xd7a456, metalness: 1, roughness: 0.3, emissive: 0x2a1604}), count);
  frames.frustumCulled = false;
  group.add(shell.mesh, frames);
  const dancers = crowdList.map((figure) => {
    const mesh = new THREE.InstancedMesh(figure.geometry, figure.materials, Math.ceil((count * 2) / crowdList.length) + 8);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const matrixList = Array.from({length: count}, () => new THREE.Matrix4());
  const local = new THREE.Object3D();
  const made = new THREE.Matrix4();

  return {group, count, matrixList,
    set(number, matrix, level) {
      matrixList[number].copy(matrix);
      shell.mesh.setMatrixAt(number, matrix);
      frames.setMatrixAt(number, matrix);
      shell.look[number * 2] = level;
    },
    finish(beat, pulse) {
      shell.uniforms.beat.value = pulse;
      shell.mesh.instanceMatrix.needsUpdate = frames.instanceMatrix.needsUpdate = true;
      shell.geometry.attributes.aLook.needsUpdate = true;
      // Two dancers in each, who change their pose on every beat and hop with it
      const counts = dancers.map(() => 0);
      const step = Math.floor(beat);
      for (let number = 0; number < count; number += 1) {
        for (const side of [-1, 1]) {
          const which = (number * 2 + (side > 0 ? 1 : 0) + ((step + number) % 2) * 2) % dancers.length;
          if (counts[which] >= dancers[which].instanceMatrix.count) continue;
          local.position.set(side * (0.9 + 0.3 * Math.sin(number)) + Math.sin(beat * Math.PI / 4 + number) * 0.3, pulse * 0.12 * (1 + ((number + step) % 2)), 0.2 + side * 0.2);
          local.rotation.set(0, Math.sin(beat * Math.PI / 4 + number * 2 + side) * 0.9, 0);
          local.scale.setScalar(1.12);
          local.updateMatrix();
          made.multiplyMatrices(matrixList[number], local.matrix);
          dancers[which].setMatrixAt(counts[which]++, made);
        }
      }
      dancers.forEach((mesh, which) => {
        mesh.count = counts[which];
        mesh.instanceMatrix.needsUpdate = true;
      });
    }};
}

// Links of brass along a way of points: the rails of the looping tower
function buildRails(count) {
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({color: 0xe0b060, metalness: 1, roughness: 0.22, emissive: 0x3a2008}), count);
  mesh.frustumCulled = false;
  const spot = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const way = new THREE.Vector3();
  mesh.lay = (number, from, to, thick) => {
    way.copy(to).sub(from);
    spot.position.copy(from);
    spot.scale.set(thick, way.length() * 1.04, thick);
    spot.quaternion.setFromUnitVectors(up, way.normalize());
    spot.updateMatrix();
    mesh.setMatrixAt(number, spot.matrix);
  };

  return mesh;
}

// The tower bends like a ribbon into three loops, and behind it ties itself into a knot. `frame(s, bend, into)` gives the place and the turn at
// `s` units along the way; the car rides there, in front of the floors
export function buildLoop(crowdList) {
  const curve = (turn) => new THREE.Vector3(-20 * Math.cos(turn), 7 * turn - 22 * Math.sin(turn), 6 * Math.sin(turn / 2));
  const lengthList = [0];
  const STEPS = 600;
  const END = Math.PI * 6;
  for (let step = 1; step <= STEPS; step += 1) lengthList.push(lengthList.at(-1) + curve((step / STEPS) * END).distanceTo(curve(((step - 1) / STEPS) * END)));
  const long = lengthList.at(-1);
  const turnAt = (s) => {
    let low = 0;
    let high = STEPS;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (lengthList[middle] < s) low = middle;
      else high = middle;
    }
    return ((low + clamp((s - lengthList[low]) / (lengthList[high] - lengthList[low] || 1))) / STEPS) * END;
  };
  const place = (s, bend, into) => {
    const spot = curve(turnAt(clamp(s, 0, long)));
    return into.set(spot.x * bend, mix(clamp(s, 0, long), spot.y, bend), spot.z * bend);
  };
  const ahead = new THREE.Vector3();
  const before = new THREE.Vector3();
  const side = new THREE.Vector3();
  const front = new THREE.Vector3();
  const spotOn = new THREE.Vector3();
  const frame = (s, bend, into, forward = 0) => {
    place(s - 0.7, bend, before);
    place(s + 0.7, bend, ahead).sub(before).normalize();
    side.crossVectors(ahead, front.set(0, 0, 1)).normalize();
    front.crossVectors(side, ahead).normalize();
    place(s, bend, spotOn).addScaledVector(front, forward);
    return into.makeBasis(side, ahead, front).setPosition(spotOn);
  };

  const GAP = 3.9;
  const onWay = Math.floor(long / GAP);
  const knotCurve = (turn) => new THREE.Vector3((Math.sin(turn) + 2 * Math.sin(2 * turn)) * 19, (Math.cos(turn) - 2 * Math.cos(2 * turn)) * 19 + 66, -Math.sin(3 * turn) * 13 - 52);
  const KNOT = 96;
  const group = new THREE.Group();
  const pods = buildPods(onWay + KNOT, crowdList);
  const rails = buildRails(onWay * 2 * 3 + KNOT * 2 * 3);
  group.add(pods.group, rails);
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Matrix4();
  const points = [new THREE.Vector3(), new THREE.Vector3()];

  return {group, long, frame,
    show(bend, beat, pulse, readBand) {
      for (let number = 0; number < onWay; number += 1) {
        frame((number + 0.5) * GAP, bend, matrix, -1.6);
        pods.set(number, matrix.multiply(scale.makeTranslation(0, -POD.high / 2, 0)), readBand((number % 28) / 28));
      }
      let link = 0;
      for (let number = 0; number < onWay * 3; number += 1) {
        for (const half of [-1.9, 1.9]) {
          for (const [end, into] of points.entries()) {
            frame(((number + end) * GAP) / 3, bend, matrix, 1.2);
            into.set(half, 0, 0).applyMatrix4(matrix);
          }
          rails.lay(link++, points[0], points[1], 0.11);
        }
      }
      for (let number = 0; number < KNOT; number += 1) {
        const turn = (number / KNOT) * Math.PI * 2;
        const at = knotCurve(turn);
        const along = knotCurve(turn + 0.01).sub(at).normalize();
        side.crossVectors(along, front.set(0, 0, 1)).normalize();
        front.crossVectors(side, along).normalize();
        at.lerp(spotOn.set(-34 + (number % 3) * 34, Math.floor(number / 3) * 4.2, -52), 1 - bend);
        matrix.makeBasis(side, along, front).setPosition(at);
        pods.set(onWay + number, matrix.multiply(scale.makeTranslation(0, -POD.high / 2, 0)), readBand((number % 24) / 24));
        for (const half of [-2.8, 2.8]) {
          points[0].set(half, POD.high / 2, 1.5).applyMatrix4(matrix);
          points[1].set(half, POD.high / 2 + 4.6, 1.5).applyMatrix4(matrix);
          rails.lay(link++, points[0], points[1], bend > 0.95 ? 0.14 : 0);
        }
      }
      rails.count = link;
      rails.instanceMatrix.needsUpdate = true;
      pods.finish(beat, pulse);
    }};
}

// The whole tower opened like a fan: rows of floors in half circles round (0, 0, 0), every floor with its own band
export function buildFan(crowdList) {
  const spotList = [];
  for (let row = 0; row < 11; row += 1) {
    const radius = 15 + row * 4.3;
    const count = Math.floor((Math.PI * radius) / 5.9);
    for (let number = 0; number < count; number += 1) spotList.push({radius, angle: ((number + 0.5) / count) * Math.PI, row, number});
  }
  const group = new THREE.Group();
  const pods = buildPods(spotList.length, crowdList);
  group.add(pods.group);
  // The ribs of the fan
  const ribs = buildRails(13);
  group.add(ribs);
  const spot = new THREE.Object3D();
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();

  return {group,
    show(open, beat, pulse, readBand) {
      spotList.forEach(({radius, angle, row, number}, index) => {
        const turned = Math.PI / 2 + (angle - Math.PI / 2) * open;
        const level = readBand(((index * 13) % spotList.length) / spotList.length);
        const out = radius + level * 0.5 + (row + number) % 2 * pulse * 0.25;
        spot.position.set(Math.cos(turned) * out, Math.sin(turned) * out - 1.7, -row * 0.25 + Math.abs(number % 5 - 2) * (1 - open) * 0.5);
        spot.rotation.set(0, 0, turned - Math.PI / 2);
        spot.scale.setScalar(0.96 + level * 0.07);
        spot.updateMatrix();
        pods.set(index, spot.matrix, level);
      });
      for (let rib = 0; rib < 13; rib += 1) {
        const turned = Math.PI / 2 + ((rib / 12) - 0.5) * Math.PI * open;
        ribs.lay(rib, from.set(0, 0, -4), to.set(Math.cos(turned) * 60, Math.sin(turned) * 60, -4), 0.3);
      }
      ribs.instanceMatrix.needsUpdate = true;
      pods.finish(beat, pulse);
    }};
}

// A ball of one unit's radius with large tiles; every tile is a window into another floor, seen in a mirror
export function buildGiantBall() {
  const rows = 26;
  const spotList = [];
  for (let row = 0; row < rows; row += 1) {
    const lat = ((row + 0.5) / rows - 0.5) * Math.PI;
    const count = Math.max(4, Math.round(rows * 2 * Math.cos(lat)));
    for (let number = 0; number < count; number += 1) spotList.push([lat, ((number + (row % 2) * 0.5) / count) * Math.PI * 2]);
  }
  const size = Math.PI / rows;
  const geometry = new THREE.BoxGeometry(size * 0.9, size * 0.9, size * 0.14);
  const colourA = new Float32Array(spotList.length * 3);
  const colourB = new Float32Array(spotList.length * 3);
  const seed = new Float32Array(spotList.length);
  geometry.setAttribute("aColourA", new THREE.InstancedBufferAttribute(colourA, 3));
  geometry.setAttribute("aColourB", new THREE.InstancedBufferAttribute(colourB, 3));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1));
  const uniforms = {beat: {value: 0}, pulse: {value: 0}, now: {value: 0}, level: {value: 0}};
  const tiles = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute vec3 aColourA, aColourB; attribute float aSeed; varying vec2 at; varying vec3 one, two, away, facing; flat varying float seed_, edge_;
      void main() {
        at = position.xy / ${(size * 0.45).toFixed(6)}; one = aColourA; two = aColourB; seed_ = aSeed; edge_ = abs(normal.z);
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        away = world.xyz - cameraPosition; facing = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float beat, pulse, now, level; varying vec2 at; varying vec3 one, two, away, facing; flat varying float seed_, edge_;
      float limb(vec2 p, vec2 a, vec2 b, float wide) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - wide; }
      // A limb that is thick at its root and thin at its end, bent at one joint
      float bent(vec2 p, vec2 a, vec2 b, vec2 c, float wideA, float wideB, float wideC) {
        vec2 ab = b - a, bc = c - b;
        float one = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0), two = clamp(dot(p - b, bc) / dot(bc, bc), 0.0, 1.0);
        return min(length(p - a - ab * one) - mix(wideA, wideB, one), length(p - b - bc * two) - mix(wideB, wideC, two));
      }
      float dancer(vec2 p, float turn, float gown) {
        float sway = sin(turn * 3.14159) * 0.09;
        vec2 hip = vec2(sway, -0.22), chest = vec2(-sway * 0.55, 0.06), neck = chest + vec2(-sway * 0.1, 0.09);
        float d = limb(p, hip, chest, 0.058);
        d = min(d, limb(p, chest + vec2(-0.05, 0.01), chest + vec2(0.05, 0.01), 0.055));
        d = min(d, limb(p, chest, neck, 0.022));
        d = min(d, length((p - neck - vec2(-sway * 0.2, 0.09)) * vec2(1.18, 1.0)) - 0.072);
        float up = step(0.5, fract(turn * 0.5));
        float flare = gown > 0.5 ? 0.04 : 0.052;
        d = min(d, bent(p, hip + vec2(-0.035, 0.0), vec2(-0.12 + sway * 0.3, -0.47), vec2(-0.17 - sway, -0.72), 0.058, 0.032, flare));
        d = min(d, bent(p, hip + vec2(0.035, 0.0), vec2(0.11 + sway * 1.4, -0.46), vec2(0.17 - sway * 0.3, -0.72), 0.058, 0.032, flare));
        if (gown > 0.5) {
          vec2 q = p - hip;
          float down = clamp(-q.y / 0.3, 0.0, 1.0);
          float skirt = max(abs(q.x - sway * down * 0.8) - (0.06 + down * down * 0.14), max(q.y - 0.02, -q.y - 0.3 - 0.02 * sin(q.x * 60.0)));
          d = min(d, skirt);
        }
        d = min(d, bent(p, chest + vec2(-0.085, 0.02), mix(vec2(-0.22, -0.08), vec2(-0.24, 0.1), up), mix(vec2(-0.13, -0.19), vec2(-0.31, 0.36), up), 0.036, 0.025, 0.02));
        d = min(d, bent(p, chest + vec2(0.085, 0.02), mix(vec2(0.24, 0.1), vec2(0.22, -0.08), up), mix(vec2(0.31, 0.36), vec2(0.13, -0.19), up), 0.036, 0.025, 0.02));
        return d;
      }
      void main() {
        vec3 view = normalize(away), normal_ = normalize(facing), mirror = reflect(view, normal_);
        float front = clamp(-dot(view, normal_), 0.0, 1.0);
        vec2 p = at + mirror.xy * 0.05;
        vec3 room = one * (0.12 + 0.42 * smoothstep(0.9, -0.6, p.y));
        float arch = length(vec2(p.x * 1.15, max(0.0, p.y - 0.15)));
        room += two * exp(-pow((arch - 0.72) * 13.0, 2.0)) * 0.8 + two * exp(-pow((arch - 0.5) * 20.0, 2.0)) * 0.4;
        float column = floor(p.x * 6.0 + 6.0);
        float tall = -0.45 + (0.25 + level) * 0.75 * fract(sin(column * 7.3 + seed_ * 40.0 + floor(beat) * 0.0) * 437.5);
        room += mix(one, two, 0.5) * step(p.y, tall) * step(-0.62, p.y) * step(0.2, fract(p.x * 6.0)) * 0.65;
        float floor_ = step(p.y, -0.66);
        room = mix(room, two * (0.35 + 0.5 * step(0.5, fract(p.x * 3.0 / (1.6 + p.y)))) * (1.0 + pulse * 0.6), floor_);
        float turn = beat + seed_ * 8.0;
        room *= 0.72;
        // two sculptures of small mirrors, he in silver blue and she in gold, with a light on one side
        for (int who = 0; who < 2; who++) {
          float side = who == 0 ? -0.32 : 0.33;
          vec2 q = (p - vec2(side, pulse * 0.06)) * 1.05;
          float d = dancer(q, turn + float(who), float(who));
          float glow = exp(-max(d, 0.0) * 26.0);
          room += two * glow * 0.22;
          vec2 bit = floor(q * 38.0 + mirror.xy * 2.0);
          float each = fract(sin(dot(bit, vec2(12.99, 78.23))) * 43758.5);
          vec3 skin = (who == 0 ? vec3(0.42, 0.55, 0.95) : vec3(1.0, 0.62, 0.2)) * (0.4 + 0.75 * each) + vec3(1.0, 0.95, 0.85) * step(0.9, each) * 0.7;
          skin *= 0.65 + 0.6 * smoothstep(-0.25, 0.3, (q.x + q.y * 0.3) * (who == 0 ? 1.0 : -1.0));
          float edge = fwidth(d) + 0.002;
          room = mix(room, skin, smoothstep(edge, -edge, d));
        }
        vec3 sky = mix(vec3(0.05, 0.03, 0.12), vec3(0.35, 0.3, 0.7), clamp(mirror.y * 0.7 + 0.5, 0.0, 1.0));
        sky += vec3(1.0, 0.6, 0.35) * pow(max(0.0, dot(mirror, normalize(vec3(-0.6, 0.3, 0.75)))), 14.0) * 1.6;
        float glint = pow(max(0.0, sin(seed_ * 90.0 + now * 2.6)), 40.0);
        vec3 colour = mix(sky, room * 1.1, 0.6 + 0.35 * front) + vec3(1.0, 0.92, 0.8) * glint * 1.4;
        float rim = smoothstep(0.86, 0.97, max(abs(at.x), abs(at.y)));
        colour = mix(colour, vec3(0.75, 0.78, 0.95) * (0.35 + front * 0.5), rim);
        gl_FragColor = vec4(edge_ > 0.5 ? colour : sky * 0.8, 1.0);
      }`,
  }), spotList.length);
  const place = new THREE.Object3D();
  const colour = new THREE.Color();
  spotList.forEach(([lat, lon], number) => {
    place.position.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    place.lookAt(place.position.x * 2, place.position.y * 2, place.position.z * 2);
    place.updateMatrix();
    tiles.setMatrixAt(number, place.matrix);
    const [one, two] = PALETTE[(number * 3 + Math.floor(number / 7)) % PALETTE.length];
    colour.set(one).toArray(colourA, number * 3);
    colour.set(two).toArray(colourB, number * 3);
    seed[number] = (number * 0.6180339) % 1;
  });
  tiles.frustumCulled = false;
  const group = new THREE.Group();
  group.add(tiles, new THREE.Mesh(new THREE.SphereGeometry(0.955, 48, 32), new THREE.MeshBasicMaterial({color: 0x17142c})));
  group.uniforms = uniforms;

  return group;
}

// What the roof breaks into: plates of wood and brass that fly from a place and tumble
export function buildShards(random, count = 160) {
  const mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.5).scale(1.4, 0.18, 0.9), new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 0.85, roughness: 0.28}), count);
  mesh.frustumCulled = false;
  const colour = new THREE.Color();
  const list = Array.from({length: count}, (_, number) => {
    const turn = random() * Math.PI * 2;
    const up = random() * 1.3 - 0.3;
    mesh.setColorAt(number, colour.set([0xd7a456, 0x6a3418, 0xf0d8a0, 0x9fc0ff][number % 4]));
    return {way: new THREE.Vector3(Math.cos(turn), up, Math.sin(turn)).multiplyScalar(5 + random() * 17), spin: new THREE.Vector3(random() * 9, random() * 9, random() * 9), size: 0.25 + random() * 0.95};
  });
  const spot = new THREE.Object3D();
  mesh.show = (age, origin) => {
    mesh.visible = age >= 0 && age < 6;
    if (!mesh.visible) return;
    list.forEach(({way, spin, size}, number) => {
      spot.position.copy(origin).addScaledVector(way, (1 - Math.exp(-1.1 * age)) / 1.1 * 1.6);
      spot.position.y -= age * age * 1.1;
      spot.rotation.set(spin.x * age * 0.6, spin.y * age * 0.6, spin.z * age * 0.6);
      spot.scale.setScalar(size * smooth(6, 4, age));
      spot.updateMatrix();
      mesh.setMatrixAt(number, spot.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}
