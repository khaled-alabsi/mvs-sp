// What happens in the effect `wings`: thrown stone, dust, chains that hold and burst, cracks and cuts that glow, the fire of the spear,
// and the flock of ten thousand steel birds. Everything is worked out from the time, so any moment can be drawn alone.
import * as THREE from "three";
import {NOISE, buildCopies, buildSteel} from "./wings-glsl.js";
import {buildPuffs} from "./wings-world.js";
import {clamp, mix} from "./song.js";

// Blocks that fly from their moment on: `list` holds {t, x, y, z, vx, vy, vz, size, life, colour}
export function buildDebris(list, random, material, shape, {fall = 40} = {}) {
  const sorted = [...list].sort((one, two) => one.t - two.t);
  const most = 1400;
  const mesh = buildCopies(shape, material, Array.from({length: most}, () => ({colour: 0xa49a8c})));
  mesh.frustumCulled = false;
  const seedList = sorted.map(() => [random() * 6, random() * 6, (random() - 0.5) * 7, (random() - 0.5) * 7, 0.4 + random(), 0.3 + random() * 0.8, 0.5 + random()]);
  const part = new THREE.Object3D();
  const [sight, away] = [new THREE.Vector3(), new THREE.Vector3()];
  // `eye` and `mark`: the lens and the bird. A block on the line between them gives way, so no stone covers the bird
  mesh.show = (t, eye, mark, clear = 0) => {
    let count = 0;
    sight.copy(mark).sub(eye);
    const long = sight.lengthSq() || 1;
    for (let number = 0; number < sorted.length && count < most; number += 1) {
      const piece = sorted[number];
      const age = t - piece.t;
      if (age < 0) break;
      if (age > piece.life) continue;
      const [a, b, c, d, w, h, deep] = seedList[number];
      const y = piece.y + piece.vy * age - fall * age * age * 0.5;
      part.position.set(piece.x + piece.vx * age, Math.max(y, piece.size * 0.3), piece.z + piece.vz * age);
      const turned = y > piece.size * 0.3 ? age : 0.8;
      part.rotation.set(a + c * turned, b + d * turned, a * b);
      const share = clamp(away.copy(part.position).sub(eye).dot(sight) / long);
      const off = away.copy(sight).multiplyScalar(share).add(eye).distanceTo(part.position);
      part.scale.set(w, h, deep).multiplyScalar(piece.size * clamp((piece.life - age) * 3) * clamp((off - piece.size - clear) / 14));
      part.updateMatrix();
      mesh.setMatrixAt(count, part.matrix);
      count += 1;
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}

// Clouds of dust that burst, grow and drift: `list` holds {t, x, y, z, size, life, tone, vx, vy, vz}
export function buildBursts(list, {strength = 0.9} = {}) {
  const sorted = [...list].sort((one, two) => one.t - two.t);
  const most = 420;
  const puffs = buildPuffs(Array.from({length: most}, () => ({size: 0.001})), {stretch: 0.8, strength});
  const {spots} = puffs;
  puffs.renderOrder = 3;
  puffs.show = (t) => {
    let count = 0;
    for (let number = sorted.length - 1; number >= 0 && count < most; number -= 1) {
      const one = sorted[number];
      const age = t - one.t;
      if (age < 0 || age > one.life) continue;
      const share = age / one.life;
      const eased = (1 - Math.exp(-age * 2.2)) / 2.2;
      const size = one.size * (0.35 + 0.65 * (1 - Math.exp(-age * 3.5)) + share * 0.7) * clamp((1 - share) * 2.2);
      spots.setXYZW(count, one.x + (one.vx ?? 0) * eased, one.y + (one.vy ?? 0) * eased, one.z + (one.vz ?? 0) * eased, Math.max(size, 0.001));
      count += 1;
    }
    puffs.geometry.instanceCount = count;
    spots.needsUpdate = true;
    puffs.uniforms.time.value = t;
  };

  return puffs;
}

// A jagged crack with side arms, drawn on a flat face; thick at its root and ending in a point. It opens downwards as `open` goes from 0 to 1
export function buildCrack(random, {long = 40, thick = 1.6, colour = [3.4, 1.3, 0.25]} = {}) {
  const positionList = [];
  const shareList = [];
  const run = (x, y, angle, length, width, from, depth) => {
    let [px, py, a] = [x, y, angle];
    const steps = 9;
    for (let step = 0; step < steps; step += 1) {
      a += (random() - 0.5) * 1.1 + (angle - a) * 0.4;
      const [nx, ny] = [px + Math.sin(a) * length / steps, py - Math.cos(a) * length / steps];
      const [w0, w1] = [width * (1 - step / steps), width * (1 - (step + 1) / steps)];
      const [sx, sy] = [Math.cos(a), Math.sin(a)];
      const [s0, s1] = [from + step / steps * (1 - from), from + (step + 1) / steps * (1 - from)];
      positionList.push(px - sx * w0, py - sy * w0, 0, px + sx * w0, py + sy * w0, 0, nx + sx * w1, ny + sy * w1, 0, px - sx * w0, py - sy * w0, 0, nx + sx * w1, ny + sy * w1, 0, nx - sx * w1, ny - sy * w1, 0);
      shareList.push(s0, s0, s1, s0, s1, s1);
      [px, py] = [nx, ny];
      if (depth < 2 && step % 3 === 1) run(px, py, a + (random() < 0.5 ? -1 : 1) * (0.6 + random() * 0.7), length * 0.4, w1 * 0.7, s1, depth + 1);
    }
  };
  run(0, 0, 0, long, thick, 0, 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positionList, 3));
  geometry.setAttribute("aShare", new THREE.Float32BufferAttribute(shareList, 1));
  const uniforms = {open: {value: 0}, shine: {value: 1}, colour: {value: new THREE.Color(...colour)}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: "attribute float aShare; varying float vShare; void main() { vShare = aShare; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float open, shine; uniform vec3 colour; varying float vShare; void main() { if (vShare > open) discard; gl_FragColor = vec4(colour * shine * (1.0 - vShare * 0.6), 1.0); }",
  }));
  mesh.visible = false;
  mesh.show = (open, shine = 1) => {
    mesh.visible = open > 0;
    uniforms.open.value = open;
    uniforms.shine.value = shine;
  };

  return mesh;
}

// The streak a wing edge leaves where it cuts: a thin blade of light, thickest near one end, soft at its sides
export function buildSlash() {
  const uniforms = {shine: {value: 0}};
  const geometry = new THREE.PlaneGeometry(2, 1, 40, 1);
  const spot = geometry.attributes.position;
  for (let index = 0; index < spot.count; index += 1) {
    const x = spot.getX(index);
    const thick = Math.max(0, 1 - x * x) ** 1.5 * (0.6 + 0.4 * x);
    spot.setXYZ(index, x, spot.getY(index) * thick + x * x * 0.6, 0);
  }
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float shine; varying vec2 vAt;
      void main() { float side = 1.0 - abs(vAt.y - 0.5) * 2.0; float end = sin(clamp(vAt.x, 0.0, 1.0) * 3.14159);
        gl_FragColor = vec4((vec3(1.0, 0.45, 0.1) * pow(max(side, 0.0), 1.5) + vec3(1.0, 0.9, 0.7) * pow(max(side, 0.0), 8.0) * 2.0) * shine * pow(max(end, 0.0), 0.6), 1.0); }`,
  }));
  mesh.renderOrder = 6;
  mesh.visible = false;
  mesh.show = (shine) => {
    mesh.visible = shine > 0.02;
    uniforms.shine.value = shine;
  };

  return mesh;
}

// Fire that streams back from the bird: nested ragged tongues, soft at every edge, 1 long along +z
export function buildFire() {
  const uniforms = {time: {value: 0}, power: {value: 0}};
  const group = new THREE.Group();
  const line = Array.from({length: 24}, (_, place) => {
    const share = place / 23;
    return new THREE.Vector2(Math.sin(Math.min(1, share * 2.6) * Math.PI / 2) * (1 - share * 0.75), share);
  });
  for (const [wide, long, seed] of [[1, 1, 0], [0.62, 1.35, 4], [1.5, 0.6, 9]]) {
    const flame = new THREE.Mesh(new THREE.LatheGeometry(line, 32).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: {...uniforms, seed: {value: seed}}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `${NOISE} uniform float time, seed; varying vec3 vAt, vSide, vLook;
        void main() { vAt = position;
          vec3 moved = position * (1.0 + (noise3(vec3(position.xy * 3.0 + seed, position.z * 8.0 - time * 14.0)) - 0.5) * 0.9 * position.z);
          vec4 seen = modelViewMatrix * vec4(moved, 1.0); vSide = normalMatrix * normal; vLook = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
      fragmentShader: `${NOISE} uniform float time, power, seed; varying vec3 vAt, vSide, vLook;
        void main() {
          float share = vAt.z;
          float face = pow(clamp(abs(dot(normalize(vSide + 1e-5), normalize(vLook))), 0.0, 1.0), 2.0);
          float tongue = fbm3(vec3(atan(vAt.y, vAt.x) * 2.4 + seed, share * 5.0 - time * 11.0, seed));
          float loose = smoothstep(0.32, 0.7, tongue + (0.35 - share) * 0.5);
          vec3 colour = mix(vec3(1.3, 0.85, 0.45), vec3(1.0, 0.26, 0.03), smoothstep(0.05, 0.5, share));
          gl_FragColor = vec4(colour * face * loose * pow(max(1.0 - share, 0.0), 1.2) * smoothstep(0.0, 0.08, share) * power * 0.85, 1.0);
        }`,
    }));
    flame.scale.set(wide, wide, long);
    flame.frustumCulled = false;
    flame.renderOrder = 4;
    group.add(flame);
  }
  group.show = (t, power) => {
    group.visible = power > 0.01;
    uniforms.time.value = t;
    uniforms.power.value = power;
  };

  return group;
}

// The chains that hold the bird until they burst: each runs from a place on it to a ring far away, hangs a little, and at `burst` its two halves
// fly apart. `list` holds {far: Vector3, burst}
export function buildBonds(list, random) {
  const LINKS = 90;
  const material = buildSteel(0x8b8175, {metalness: 0.85, roughness: 0.45});
  const links = buildCopies(new THREE.TorusGeometry(0.62, 0.18, 8, 18).scale(0.66, 1, 1), material, Array.from({length: LINKS * list.length}, () => ({})));
  links.frustumCulled = false;
  const scatter = list.map(() => Array.from({length: LINKS}, () => [random() - 0.5, random() - 0.3, random() - 0.5, random() * 7]));
  const part = new THREE.Object3D();
  const [way, up] = [new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
  links.show = (t, nearList) => {
    list.forEach(({far, burst}, which) => {
      const near = nearList[which];
      const age = t - burst;
      way.copy(far).sub(near);
      const count = Math.min(LINKS, Math.floor(way.length() / 1.0));
      for (let number = 0; number < LINKS; number += 1) {
        const share = (number + 0.5) / Math.max(count, 1);
        const [x, y, z, turn] = scatter[which][number];
        part.position.copy(near).lerp(far, share);
        part.position.y -= Math.sin(Math.PI * Math.min(share, 1)) * (3 + Math.max(0, -age) * 0.4) + Math.sin(share * 23 - t * 30) * Math.exp(-((burst - t) ** 2) * 6) * 0.8;
        part.quaternion.setFromUnitVectors(up, way.clone().normalize());
        part.rotateY(number % 2 ? Math.PI / 2 : 0);
        if (age > 0) {
          const loose = Math.exp(-Math.abs(share - 0.12) * 9);
          part.position.x += x * loose * age * 42;
          part.position.y += y * loose * age * 34 - age * age * (share < 0.12 ? 30 : 14);
          part.position.z += z * loose * age * 42;
          part.rotateX(age * turn * loose);
        }
        part.scale.setScalar(number < count && age < 1.4 ? 1 : 0);
        part.updateMatrix();
        links.setMatrixAt(which * LINKS + number, part.matrix);
      }
    });
    links.instanceMatrix.needsUpdate = true;
  };

  return links;
}

// Ten thousand birds of steel, moved wholly on the graphics card. `u` is the event's share 0 to 1: they rise from the ground round `foot`, turn
// as a storm, then stand as one pair of wings `wide` across with its middle at `middle`; `beat` 0 to 1 is the one stroke of that wing
export function buildFlock(count, random) {
  const bird = new THREE.BufferGeometry();
  // a body with a head and a tail, and two wings of two parts each
  const points = [[0, 0.05, -1.1], [0.22, 0, -0.2], [-0.22, 0, -0.2], [0, 0.28, -0.1], [0, -0.2, -0.1], [0, 0, 0.9], [0.45, 0.02, 1.5], [-0.45, 0.02, 1.5],
                  [1.25, 0.08, -0.35], [1.15, 0.06, 0.5], [2.9, 0.1, 0.55], [-1.25, 0.08, -0.35], [-1.15, 0.06, 0.5], [-2.9, 0.1, 0.55]];
  const faces = [0, 3, 1, 0, 2, 3, 0, 1, 4, 0, 4, 2, 1, 3, 5, 3, 2, 5, 1, 5, 4, 2, 4, 5, 5, 6, 7, 1, 8, 9, 8, 10, 9, 2, 12, 11, 11, 12, 13];
  bird.setAttribute("position", new THREE.Float32BufferAttribute(faces.flatMap((index) => points[index]), 3));
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", bird.attributes.position);
  geometry.instanceCount = count;
  const one = new Float32Array(count * 4);
  const two = new Float32Array(count * 4);
  for (let number = 0; number < count; number += 1) {
    one.set([random(), random(), random(), random()], number * 4);
    two.set([random(), random(), random(), number % 2 ? 1 : -1], number * 4);
  }
  geometry.setAttribute("aOne", new THREE.InstancedBufferAttribute(one, 4));
  geometry.setAttribute("aTwo", new THREE.InstancedBufferAttribute(two, 4));
  const uniforms = {u: {value: 0}, time: {value: 0}, foot: {value: new THREE.Vector3()}, middle: {value: new THREE.Vector3()}, wide: {value: 880}, beat: {value: 0},
                    pulse: {value: 0}, haze: {value: new THREE.Color(0.1, 0.16, 0.3)}, lamp: {value: new THREE.Color(0.6, 0.75, 1)}, bands: {value: new Float32Array(16)},
                    ahead: {value: new THREE.Vector3(-1, 0, 0)}, swell: {value: 0}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aOne, aTwo; uniform float u, time, wide, beat, swell, pulse; uniform vec3 foot, middle, ahead; uniform float bands[16];
      varying vec3 vSeen; varying float vTone, vHot, vFar, vForm, vWave;
      float crest;
      // the storm: a turning column that widens upwards
      vec3 stormAt(float at) {
        float high = pow(aOne.y, 0.8);
        float turn = aOne.x * 6.2832 + at * (1.6 - high * 0.5) + high * 5.0;
        float round_ = (40.0 + high * 250.0) * (0.55 + aOne.z * 0.6) + sin(at * 2.3 + aOne.w * 30.0) * 18.0;
        return middle + vec3(cos(turn) * round_, -190.0 + high * 380.0 + sin(turn * 2.0 + aOne.w * 9.0) * 24.0, sin(turn) * round_ * 0.55);
      }
      vec3 riseAt(float at, float share) {
        vec3 low = vec3(foot.x + (aOne.x - 0.5) * 560.0, 2.0 + aOne.w * 9.0, foot.z + (aTwo.x - 0.5) * 520.0);
        float go = smoothstep(aTwo.y * 0.35, aTwo.y * 0.35 + 0.65, share);
        vec3 spot = mix(low, stormAt(at), go);
        spot.y += sin(go * 3.14159) * (30.0 + aOne.z * 70.0);
        return spot;
      }
      // The two great wings, the falcon between them as their body. Each front edge runs from the shoulder up to the elbow, along to the wrist and
      // out to the tip. Under it the birds overlap to a closed surface near the shoulder, which parts into long pointed feathers and loosens at
      // the tips
      vec2 edgeAt(float k) {
        vec2 shoulder = vec2(0.0, -0.02), elbow = vec2(0.24, 0.17), wrist = vec2(0.46, 0.14), tip = vec2(0.68, 0.24);
        if (k < 0.36) return mix(shoulder, elbow, k / 0.36);
        if (k < 0.66) return mix(elbow, wrist, (k - 0.36) / 0.3);
        return mix(wrist, tip, (k - 0.66) / 0.34);
      }
      vec3 wingAt() {
        vec2 at;
        float along;
        if (aOne.w < 0.5) {
          along = pow(aOne.x, 1.35) * 0.74;
          float depth = mix(0.25, 0.13, along / 0.74);
          at = edgeAt(along) - vec2(0.0, pow(aOne.y, 1.15) * depth - 0.012);
        } else {
          float k = 0.3 + floor(aOne.x * 14.0) / 13.0 * 0.7;
          float run = aOne.y;
          float outer = clamp((k - 0.55) / 0.45, 0.0, 1.0);
          float turn = k < 0.55 ? mix(-1.6, -1.35, (k - 0.3) / 0.25) : mix(-1.35, 0.4, outer);
          float long_ = k < 0.55 ? 0.23 + k * 0.08 : 0.27 + 0.14 * sin(outer * 2.3);
          float half_ = 0.03 * (1.0 - pow(run, 2.4)) + 0.002;
          vec2 way = vec2(cos(turn), sin(turn));
          at = edgeAt(k * 0.97) + way * long_ * run + vec2(-way.y, way.x) * ((aOne.z - 0.5) * 2.0 * half_);
          along = k * (0.6 + 0.4 * run);
        }
        at += (vec2(aTwo.x, aOne.z) - 0.5) * (0.008 + 0.06 * smoothstep(0.62, 1.0, along));           // loose at the tips
        float level = bands[int(min(along, 0.999) * 16.0)];
        float stroke = sin(beat * 6.2832) * (beat < 0.5 ? 1.0 : 1.45);
        float span = (0.02 + at.x * 0.5) * wide * (1.0 + level * 0.025 * along);
        // each beat sends a crest out from the shoulders to the tips
        crest = exp(-pow((along - swell * 1.15) * 7.0, 2.0));
        // banked with the falcon and turned a little: the near wing (side -1) sweeps back and up over the lens, the far one runs forward into the distance
        float chord = at.y * wide * 0.36 - along * along * wide * 0.16 + aTwo.w * along * wide * 0.36;
        // the leading edge stands higher than the feathers' ends, so the lens below sees the wing's surface
        float rise = span * (0.19 - aTwo.w * 0.11) + at.y * wide * 0.3 * (0.35 + along) + stroke * pow(along, 1.4) * wide * 0.11 + crest * wide * 0.055 * (0.35 + along) + (aTwo.x - 0.5) * 7.0;
        vec3 sideways = vec3(-ahead.z, 0.0, ahead.x);
        return middle + sideways * aTwo.w * span + ahead * (chord + sin(beat * 6.2832 + 1.2) * along * wide * 0.05) + vec3(0.0, rise, 0.0);
      }
      void main() {
        float rise = clamp(u / 0.42, 0.0, 1.0);
        float form = smoothstep(aTwo.z * 0.14 + 0.28, aTwo.z * 0.14 + 0.44, u);
        float at = time * (0.9 + rise);
        vec3 wing = wingAt();
        vec3 spot = mix(riseAt(at, rise), wing, form);
        vec3 going = mix(riseAt(at + 0.05, rise), wing, form) - spot;
        // in the wing every bird flies the falcon's way
        vec3 forward = normalize(mix(going + vec3(0.0001, 0.0, 0.0), ahead * length(going + 0.001), form * 0.95) + vec3(0.0, 0.0, 0.0001));
        vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)) + vec3(0.0001, 0.0, 0.0));
        vec3 up = cross(right, forward);
        vec3 local = position;
        float out_ = abs(local.x);
        float flap = sin(time * (11.0 + aOne.w * 5.0) + aOne.z * 40.0) * (0.75 - form * 0.45);
        local.y += sin(flap) * out_ * 0.85;
        local.x *= cos(flap * 0.6);
        float size = (1.1 + pow(aTwo.z, 2.0) * 3.6) * smoothstep(0.0, 0.06 + aTwo.y * 0.3, u) * (1.0 + pulse * 0.25) * mix(1.0, 1.6, form) * mix(1.0, wide / 1000.0, form);
        size *= mix(smoothstep(10.0, 75.0, length(spot - cameraPosition)), 1.0, form * 0.6);      // none fills the lens as they rise
        // and none stands between the lens and the falcon
        vec3 sight = middle - cameraPosition;
        float reach = clamp(dot(spot - cameraPosition, sight) / dot(sight, sight), 0.0, 1.0);
        size *= smoothstep(5.0, 24.0, length(spot - cameraPosition - sight * reach) + step(0.999, reach) * 24.0);
        size *= mix(1.0, 1.45 - aTwo.w * 0.55, form);                   // the near wing's birds are twice the far one's
        vec3 world = spot + (right * local.x + up * local.y - forward * local.z) * size;
        vec4 seen = viewMatrix * vec4(world, 1.0);
        vSeen = seen.xyz; vTone = aOne.w; vFar = -seen.z; vForm = form;
        vHot = form * pow(clamp(bands[int(min(aOne.x, 0.999) * 16.0)], 0.0, 1.0), 2.0) * step(0.9, aTwo.x);
        vWave = form * crest;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 haze, lamp; varying vec3 vSeen; varying float vTone, vHot, vFar, vForm, vWave;
      void main() {
        vec3 side = cross(dFdx(vSeen), dFdy(vSeen));
        side = length(side) > 1e-9 ? normalize(side) : vec3(0.0, 0.0, 1.0);
        vec3 look = normalize(-vSeen);
        float facing = abs(dot(side, look));
        vec3 sun = normalize(vec3(-0.45, 0.7, 0.55));
        float lit = abs(dot(side, sun));
        vec3 colour = vec3(0.025, 0.035, 0.06) + lamp * (0.16 + 0.75 * lit * lit + pow(min(lit, 1.0), 14.0) * 2.2 + pow(max(1.0 - facing, 0.0), 3.0) * 0.8) * (0.25 + vTone * 1.2);
        colour += vec3(1.6, 0.62, 0.12) * vHot;
        // standing as the wing they are dark against the sky, so its outline is read; some of them still catch the light
        colour = mix(colour, vec3(0.012, 0.018, 0.035) + colour * step(0.86, vTone) * 1.4, vForm * 0.92) + vec3(1.6, 0.62, 0.12) * vHot * vForm;
        colour += lamp * vWave * (0.05 + 0.22 * vTone);                // the waves that run through the wings
        gl_FragColor = vec4(mix(colour, haze, smoothstep(500.0, 2600.0, vFar) * 0.6), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.uniforms = uniforms;
  mesh.show = ({u, t, foot, middle, ahead, beat, swell, pulse, bandOf, wide}) => {
    uniforms.ahead.value.copy(ahead);
    uniforms.swell.value = swell;
    uniforms.wide.value = wide;
    uniforms.u.value = u;
    uniforms.time.value = t;
    uniforms.foot.value.copy(foot);
    uniforms.middle.value.copy(middle);
    uniforms.beat.value = beat;
    uniforms.pulse.value = pulse;
    for (let number = 0; number < 16; number += 1) uniforms.bands.value[number] = mix(0, 1, bandOf(number / 15));
  };

  return mesh;
}
