// What flies in `orbit`: the sand, grass or water that springs up in a ring where she lands, the comets of paint, the lines of speed,
// the drops of weightlessness, the ribbons the planets draw when the system spins and the galaxy they weave. All by formula of the time.
import * as THREE from "three";
import {buildWater} from "./orbit-planets.js";
import {clamp, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const LONGEST_S = 1.7;

// `eventList` holds {t, at(t, into) -> place, up(t) -> direction, colour, count, speed, size, rise}
export function buildSplashes(eventList, random) {
  const MOST = 2400;
  const list = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.052).scale(0.7, 1.7, 0.7), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.5, flatShading: true, emissive: 0x332a2a}), MOST);
  list.frustumCulled = false;
  const ringList = Array.from({length: 6}, () => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 64), new THREE.MeshBasicMaterial({transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
    ring.frustumCulled = false;
    return ring;
  });
  const chips = Array.from({length: 400}, () => ({turn: random() * Math.PI * 2, out: 0.35 + random() * 0.75, up: 0.3 + random() * random() * 1.3, size: 0.4 + random() ** 2 * 1.5, spin: random() * 9, shade: random()}));
  const place = new THREE.Object3D();
  const spot = V(), side = V(), front = V();
  const colour = new THREE.Color();
  const group = new THREE.Group();
  group.add(list, ...ringList);
  group.show = (t) => {
    let used = 0;
    let rings = 0;
    eventList.forEach((event, number) => {
      const age = t - event.t;
      if (age < 0 || age > LONGEST_S) return;
      event.at(t, spot);
      const up = event.up(t);
      side.set(1, 0, 0).addScaledVector(up, -up.x);
      if (side.lengthSq() < 0.01) side.set(0, 0, 1).addScaledVector(up, -up.z);
      side.normalize();
      front.crossVectors(side, up);
      const gone = (1 - Math.exp(-age * 2.2)) / 2.2;
      for (let index = 0; index < event.count && used < MOST; index += 1, used += 1) {
        const chip = chips[(index * 7 + number * 31) % chips.length];
        const out = 0.5 * event.size + chip.out * event.speed * gone;
        place.position.copy(spot)
          .addScaledVector(side, Math.cos(chip.turn) * out).addScaledVector(front, Math.sin(chip.turn) * out)
          .addScaledVector(up, chip.up * event.rise * age - 5.5 * age * age);
        place.rotation.set(chip.spin * age, chip.spin * 1.7 * age, chip.spin);
        place.scale.setScalar(chip.size * Math.sqrt(event.size) * smooth(LONGEST_S, LONGEST_S * 0.45, age));
        place.updateMatrix();
        list.setMatrixAt(used, place.matrix);
        list.setColorAt(used, colour.set(event.colour).multiplyScalar(0.75 + chip.shade * 0.6));
      }
      if (age < 0.6 && rings < ringList.length) {
        const ring = ringList[rings++];
        ring.visible = true;
        ring.position.copy(spot).addScaledVector(up, 0.12);
        ring.quaternion.setFromUnitVectors(V(0, 0, 1), up);
        ring.scale.setScalar(0.6 + age * event.speed * 1.25);
        ring.material.color.set(event.colour).lerp(new THREE.Color(0xffffff), 0.5).multiplyScalar((1 - age / 0.6) ** 2 * 0.55);
      }
    });
    for (; rings < ringList.length; rings += 1) ringList[rings].visible = false;
    list.count = used;
    list.instanceMatrix.needsUpdate = true;
    if (list.instanceColor) list.instanceColor.needsUpdate = true;
  };

  return group;
}

// Comets of paint: {from: t0, to: t1, start(into), end(into), colour}
export function buildComets(cometList) {
  const POOL = 5;
  const TAIL = 46;
  const list = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({color: 0xffffff}), POOL * TAIL);
  list.frustumCulled = false;
  const start = V(), end = V(), bend = V(), spot = V();
  const place = new THREE.Object3D();
  const colour = new THREE.Color();
  list.show = (t) => {
    let used = 0;
    for (const comet of cometList) {
      if (t < comet.from || t > comet.to + 0.45 || used >= POOL * TAIL) continue;
      comet.start(start);
      comet.end(end);
      const far = start.distanceTo(end);
      bend.lerpVectors(start, end, 0.45).addScaledVector(UP, far * 0.3).x += Math.sin(comet.from * 13) * far * 0.2;
      for (let number = 0; number < TAIL && used < POOL * TAIL; number += 1) {
        const share = clamp((t - number * 0.011 - comet.from) / (comet.to - comet.from));
        if (share <= 0) break;
        const rest = 1 - share;
        spot.set(0, 0, 0).addScaledVector(start, rest * rest).addScaledVector(bend, 2 * rest * share).addScaledVector(end, share * share);
        const burst = share >= 1 ? (t - number * 0.011 - comet.to) * 9 : 0;
        spot.x += Math.sin(number * 12.7) * (number * 0.012 + burst);
        spot.y += Math.cos(number * 7.3) * (number * 0.012 + burst);
        spot.z += Math.sin(number * 3.1) * (number * 0.012 + burst);
        place.position.copy(spot);
        // small where it leaves the guitar, close to the lens; large far off
        place.scale.setScalar(Math.max(0, (number ? 0.13 : 0.2) * (0.3 + share * share * 4) * (1 - number / TAIL) * (1 - (t - comet.to) * 2.2 * (t > comet.to ? 1 : 0))));
        place.updateMatrix();
        list.setMatrixAt(used, place.matrix);
        list.setColorAt(used, colour.copy(comet.colour).multiplyScalar(number ? 1.5 : 2.6));
        used += 1;
      }
    }
    list.count = used;
    list.instanceMatrix.needsUpdate = true;
    if (list.instanceColor) list.instanceColor.needsUpdate = true;
  };

  return list;
}

// Thin lines of light that rush past her while she flies fast
export function buildSpeedLines(random) {
  const COUNT = 140;
  const list = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.002, 1, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false}), COUNT);
  list.frustumCulled = false;
  const starts = Array.from({length: COUNT}, () => ({turn: random() * Math.PI * 2, far: 2.2 + random() * 7, along: random(), long: 0.7 + random() * 2}));
  const place = new THREE.Object3D();
  const side = V(), up = V();
  list.show = (middle, way, travelled, much, eye) => {
    list.visible = much > 0.01;
    if (!list.visible) return;
    side.crossVectors(way, UP).normalize();
    up.crossVectors(side, way);
    starts.forEach((start, number) => {
      const along = 16 - ((start.along * 30 + travelled) % 30);
      place.position.copy(middle).addScaledVector(way, along).addScaledVector(side, Math.cos(start.turn) * start.far).addScaledVector(up, Math.sin(start.turn) * start.far);
      place.quaternion.setFromUnitVectors(V(0, 0, 1), way);
      // a line close to the lens would be a bar across the picture
      const thin = much * smooth(2.5, 6, place.position.distanceTo(eye));
      place.scale.set(thin, thin, start.long * (0.4 + much));
      place.updateMatrix();
      list.setMatrixAt(number, place.matrix);
    });
    list.instanceMatrix.needsUpdate = true;
  };

  return list;
}

// Great wobbling drops with the sun in them, and a crowd of small ones
export function buildDrops(random) {
  const group = new THREE.Group();
  const big = Array.from({length: 11}, (_, number) => {
    const drop = buildWater(number < 3 ? 2.4 - number * 0.3 : 0.55 + random() * 0.9);
    drop.uniforms.opaque.value = 0.05;
    group.add(drop);
    return {drop, way: V(random() - 0.5, random() * 0.7 - 0.2, random() - 0.5).normalize(), far: number < 3 ? 8 + number * 3 : 4 + random() * 14, phase: random() * 6};
  });
  const small = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 12, 9), new THREE.MeshPhysicalMaterial({color: 0x9fe8ff, roughness: 0.02, metalness: 0.7, emissive: 0x1a6a80}), 700);
  small.frustumCulled = false;
  group.add(small);
  const starts = Array.from({length: 700}, () => ({way: V(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), far: 2.5 + random() ** 0.7 * 22, phase: random() * 6, size: 0.3 + random() ** 3 * 2}));
  const place = new THREE.Object3D();
  // `out` 0 to 1: how far the water has come apart from `source`
  group.show = (t, middle, source, out, turn) => {
    group.visible = out > 0.002;
    if (!group.visible) return;
    for (const {drop, way, far, phase} of big) {
      const angle = turn * 0.5 + phase * 0.1;
      drop.position.set(way.x * Math.cos(angle) - way.z * Math.sin(angle), way.y, way.x * Math.sin(angle) + way.z * Math.cos(angle)).multiplyScalar(far).add(middle);
      drop.position.lerpVectors(source, drop.position, out);
      drop.position.y += Math.sin(t * 0.9 + phase) * 0.6;
      drop.scale.setScalar(clamp(out * 1.5));
      drop.uniforms.t.value = t * 1.6 + phase;
      drop.uniforms.wobble.value = 0.55;
    }
    starts.forEach(({way, far, phase, size}, number) => {
      const angle = turn * (0.2 + (number % 5) * 0.08);
      place.position.set(way.x * Math.cos(angle) - way.z * Math.sin(angle), way.y * 0.75, way.x * Math.sin(angle) + way.z * Math.cos(angle)).multiplyScalar(far).add(middle);
      place.position.lerpVectors(source, place.position, clamp(out * (1.1 + (number % 7) * 0.1)));
      place.position.y += Math.sin(t * 1.4 + phase) * 0.35;
      place.scale.setScalar(size * clamp(out * 2));
      place.updateMatrix();
      small.setMatrixAt(number, place.matrix);
    });
    small.instanceMatrix.needsUpdate = true;
  };

  return group;
}

// A bundle of streaks along the last places of something: `read(back, into)` gives where it was `back` seconds ago
export function buildTrail(colour) {
  const COUNT = 80;
  const LANES = [0, 0.9, 0.04, 0.25, 0, 1.35, 0.05, 0.1, 0.55, 0.02, 1, 0];      // brightness across the bundle: thin bright threads in a faint haze
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(COUNT * LANES.length * 3);
  const colours = new Float32Array(COUNT * LANES.length * 3);
  const indices = [];
  for (let number = 0; number < COUNT - 1; number += 1) for (let lane = 0; lane < LANES.length - 1; lane += 1) {
    const one = number * LANES.length + lane;
    indices.push(one, one + 1, one + LANES.length, one + 1, one + LANES.length + 1, one + LANES.length);
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  const trail = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
  trail.frustumCulled = false;
  const tint = new THREE.Color(colour);
  const here = V(), next = V(), wide = V(), eyeWay = V();
  trail.show = (read, {long, width, shine, eye}) => {
    trail.visible = shine > 0.01;
    if (!trail.visible) return;
    for (let number = 0; number < COUNT; number += 1) {
      const share = number / (COUNT - 1);
      read(share * long, here);
      read(share * long + 0.02, next);
      wide.subVectors(here, next).cross(eyeWay.subVectors(eye, here)).normalize().multiplyScalar(width * (1 - share * 0.8));
      const bright = shine * (1 - share) ** 1.6;
      LANES.forEach((lit, lane) => {
        const index = (number * LANES.length + lane) * 3;
        const side = (lane / (LANES.length - 1)) * 2 - 1;
        // every other thread is paler than the planet, so the bundle reads as threads of two colours
        const pale = lane % 3 === 0 ? 0.6 : 0;
        positions.set([here.x + wide.x * side, here.y + wide.y * side, here.z + wide.z * side], index);
        colours.set([(tint.r + pale) * bright * lit, (tint.g + pale) * bright * lit, (tint.b + pale) * bright * lit], index);
      });
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
  };

  return trail;
}

// Where she is, in a far view: a ring of light round her that faces the lens, and the trail of her last seconds. Both keep their size on
// the picture however far the camera stands.
export function buildBeacon() {
  const group = new THREE.Group();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: {shine: {value: 1}},
    vertexShader: "varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float shine; varying vec2 at;
      void main() {
        float away = length(at);
        float ring = exp(-pow((away - 0.62) / 0.055, 2.0)) + 0.35 * exp(-pow((away - 0.62) / 0.2, 2.0));
        gl_FragColor = vec4(vec3(1.0, 0.78, 0.45) * ring * shine * smoothstep(1.0, 0.85, away), 1.0);
      }`}));
  halo.renderOrder = 6;
  const trail = buildTrail(0xff8a50);
  group.add(halo, trail);
  const spot = V();
  group.show = (t, isFar, read, camera, beat) => {
    group.visible = isFar;
    if (!isFar) return;
    read(0, spot);
    const far = spot.distanceTo(camera.position);
    halo.position.copy(spot);
    halo.quaternion.copy(camera.quaternion);
    halo.scale.setScalar(far * (0.055 + beat * 0.012));
    halo.material.uniforms.shine.value = 1.1 + beat * 0.5;
    trail.show(read, {long: 1.6, width: far * 0.012, shine: 0.85, eye: camera.position});
  };

  return {group, show: group.show};
}

// The bright galaxy the streaks weave into: arms of soft points that wind out as it opens
export function buildGalaxy(random) {
  const COUNT = 26000;
  const positions = new Float32Array(COUNT * 3);
  const extras = new Float32Array(COUNT * 3);
  for (let number = 0; number < COUNT; number += 1) {
    const far = random() ** 0.8;
    positions.set([far, (number % 5) / 5 + (random() - 0.5) ** 3 * 0.9, (random() - 0.5) ** 3 * (1 - far * 0.6)], number * 3);
    extras.set([random(), random(), random() ** 4], number * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("extra", new THREE.BufferAttribute(extras, 3));
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {open: {value: 0}, turn: {value: 0}, shine: {value: 0}, pixels: {value: 1}},
    vertexShader: `attribute vec3 extra; uniform float open, turn, pixels; varying vec3 vColour;
      void main() {
        float far = position.x;
        float angle = position.y * 6.2832 + far * 5.5 + turn * (1.4 - far);
        float reach = (7.0 + far * 85.0) * open;
        vec3 place = vec3(cos(angle) * reach, position.z * 16.0 * open, sin(angle) * reach);
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        float arm = floor(fract(position.y + 0.1) * 5.0);
        vColour = arm < 1.0 ? vec3(1.0, 0.45, 0.35) : arm < 2.0 ? vec3(0.25, 0.85, 0.85) : arm < 3.0 ? vec3(1.0, 0.75, 0.3) : arm < 4.0 ? vec3(0.75, 0.45, 1.0) : vec3(0.95, 0.95, 1.0);
        vColour = mix(vec3(1.0, 0.88, 0.66), vColour, smoothstep(0.0, 0.25, far)) * (0.35 + extra.x * 0.8 + extra.z * 3.0) * (0.05 + 0.95 * smoothstep(0.05, 0.65, far));
        vColour *= smoothstep(7.0, 26.0, -seen.z);        // none of it lies as a veil before the lens
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((0.45 + extra.y * 0.8 + extra.z * 2.4) * 620.0 * pixels / -seen.z, 1.4, 34.0);
      }`,
    fragmentShader: `uniform float shine; varying vec3 vColour;
      void main() { float away = length(gl_PointCoord - 0.5) * 2.0; float soft = smoothstep(1.0, 0.0, away); gl_FragColor = vec4(vColour * soft * soft * shine, 1.0); }`});
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.show = (middle, open, turn, shine, pixels, eye) => {
    points.visible = shine > 0.01;
    points.position.copy(middle);
    material.uniforms.open.value = open;
    material.uniforms.turn.value = turn;
    // Seen edge on, its points lie over each other and burn to a white bar, so it dims the flatter it is seen
    const away = V().subVectors(eye, middle);
    material.uniforms.shine.value = shine * (0.12 + 0.88 * smooth(0.06, 0.6, Math.abs(away.y) / away.length()));
    material.uniforms.pixels.value = pixels;
  };

  return points;
}
