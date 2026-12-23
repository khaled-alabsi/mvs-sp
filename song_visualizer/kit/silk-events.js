// The three events: the flower the two silks weave into, the sea of silk under a huge moon, and the drops and smoke that stand still in
// the air when time nearly stops.
import * as THREE from "three";
import {NOISE, ROOM} from "./silk-light.js";
import {buildCloth, MIDNIGHT, ROSE, SATIN, SPOTS} from "./silk-cloth.js";
import {buildRain} from "./silk-garden.js";
import {buildMotes} from "./silk-things.js";
import {mix, smooth} from "./song.js";

export const SEA_FLOOR = -6;
const PETALS = [{count: 6, reach: 5.2, wide: 3.6, open: 0.28}, {count: 8, reach: 8.6, wide: 5.2, open: 0.62}, {count: 9, reach: 12.6, wide: 6.6, open: 0.9},
                {count: 11, reach: 17.5, wide: 8, open: 1.12}];
const THREADS = 500;
const DROPS = 900;

// A flower as large as the room, in the plane before the camera; its petals are lengths of the two silks.
// `show(now, age, beats)`: `beats` is how many beats have passed since it began, with a soft step at each
export function buildBloom(light, random) {
  const group = new THREE.Group();
  const petalList = [];
  PETALS.forEach((ring, rank) => {
    for (let number = 0; number < ring.count; number += 1) {
      const petal = buildCloth(light, rank % 2 ? MIDNIGHT : ROSE, {seed: rank * 3 + number * 0.7, long: 90, wide: 56});
      group.add(petal);
      petalList.push({petal, rank, ring, turn: ((number + (rank % 2) * 0.5) / ring.count) * Math.PI * 2 + rank * 0.3, late: number / ring.count});
    }
  });
  // The heart: threads of gold that stand out from it and shine
  const spots = new Float32Array(THREADS * 6);
  const tips = new Float32Array(THREADS * 3);
  const threadList = Array.from({length: THREADS}, (_, number) => ({turn: number * 2.39996, out: Math.sqrt((number + 0.5) / THREADS), long: 0.6 + random() * 1.6, phase: random() * 7}));
  const lineShape = new THREE.BufferGeometry();
  lineShape.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  const tipShape = new THREE.BufferGeometry();
  tipShape.setAttribute("position", new THREE.BufferAttribute(tips, 3));
  const lines = new THREE.LineSegments(lineShape, new THREE.LineBasicMaterial({color: new THREE.Color(0.9, 0.42, 0.12), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false}));
  const dots = new THREE.Points(tipShape, new THREE.PointsMaterial({color: new THREE.Color(2.2, 1.2, 0.45), size: 0.13, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  lines.frustumCulled = dots.frustumCulled = false;
  group.add(lines, dots);
  const motes = buildMotes(700, random, {spread: [44, 34, 22], middle: [0, 0, 3], colour: 0xffc070, size: 0.09, drift: [0, 0.3, 0.25]});
  group.add(motes);

  group.show = (now, age, beats, pulse, tall) => {
    for (const {petal, rank, ring, turn, late} of petalList) {
      const open = smooth(rank * 2.2 + late * 2, rank * 2.2 + late * 2 + 3.4, beats);
      const lift = mix(1.5, ring.open, open) + 0.05 * Math.sin(now * 0.7 + turn * 3) - pulse * 0.04;
      const spin = turn + age * 0.028 * (rank % 2 ? 1 : -1);
      const reach = ring.reach * (0.25 + 0.75 * open);
      const cos = Math.cos(spin), sin = Math.sin(spin);
      const spotList = Array.from({length: SPOTS}, (_, place) => {
        const u = place / (SPOTS - 1);
        const bend = lift * (1 - u * 0.62) + u * u * 0.34;               // it leaves the heart steeply and lays itself out at its tip
        const out = 0.5 + reach * u * Math.sin(Math.min(1.55, bend * 0.9 + 0.12));
        const up = reach * u * Math.cos(Math.min(1.55, bend)) * 0.75 + u ** 3 * open * 1.2 - rank * 0.9;
        const wide = ring.wide * (0.2 + 0.8 * open) * Math.max(0.02, Math.sin(Math.PI * Math.min(0.97, u * 0.86 + 0.06)) ** 0.85) * (u > 0.93 ? 0.3 : 1);
        return [cos * out, sin * out, up, wide, 0.12 * Math.sin(u * 3 + turn)];
      });
      petal.visible = beats > rank * 2.2 + late * 2 - 1;
      petal.show(now + rank, {spots: spotList, fold: 0.42, wave: 0.08, curl: 1.3, widest: ring.wide, glow: 0.05 + pulse * 0.16 * (rank === Math.floor(beats) % 4 ? 2 : 1)});
    }
    threadList.forEach(({turn, out, long, phase}, number) => {
      const a = turn + age * 0.05;
      const r = out * 1.9 * (1 + pulse * 0.08);
      const top = long * smooth(0, 6, beats) + Math.sin(now * 1.3 + phase) * 0.12;
      const root = [Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, -1];
      const tip = [Math.cos(a) * r * (1 + top * 0.35), Math.sin(a) * r * (1 + top * 0.35), -1 + top * 1.7 * (1.2 - out * 0.6)];
      spots.set([...root, ...tip], number * 6);
      tips.set(tip, number * 3);
    });
    lineShape.attributes.position.needsUpdate = true;
    tipShape.attributes.position.needsUpdate = true;
    motes.show(now, 0.8 + pulse, tall);
  };

  return group;
}

// The height of the sea of silk at a place, the same here and in its shader
const SWELLS = [[0.052, 0.074, 0.7, 2.3], [-0.092, 0.043, 0.95, 1.2], [0.021, 0.16, 1.3, 0.6], [0.19, 0.11, 1.7, 0.28]];
export const seaHigh = (x, z, now, swell) => SEA_FLOOR + swell * SWELLS.reduce((sum, [a, b, speed, high]) => sum + high * (Math.sin(x * a + z * b + now * speed + Math.sin(x * b * 0.7 - z * a * 0.6) * 1.6) - 0.1), 0);

export function buildSilkSea(light) {
  const group = new THREE.Group();
  const uniforms = {now: {value: 0}, swell: {value: 1}, beat: {value: 0}};
  const geometry = new THREE.PlaneGeometry(2, 2, 460, 460).rotateX(-Math.PI / 2);
  const spots = geometry.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {        // fine near the middle, coarse far off
    const x = spots.getX(index), z = spots.getZ(index);
    spots.setXYZ(index, x * (60 + Math.abs(x) ** 3 * 220), 0, z * (60 + Math.abs(z) ** 3 * 220));
  }
  const sea = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: {...light, ...uniforms}, side: THREE.DoubleSide,
    vertexShader: `uniform float now, swell; varying vec3 vPlace; varying float vHigh;
      ${NOISE}
      float highAt(vec2 at) {
        float sum = 0.0;
        ${SWELLS.map(([a, b, speed, high]) => `sum += ${high.toFixed(3)} * (sin(at.x * ${a.toFixed(4)} + at.y * ${b.toFixed(4)} + now * ${speed.toFixed(3)} + sin(at.x * ${(b * 0.7).toFixed(5)} - at.y * ${(a * 0.6).toFixed(5)}) * 1.6) - 0.1);`).join("\n        ")}
        return swell * sum;
      }
      void main() {
        vec3 place = position;
        place.y = highAt(position.xz) + ${SEA_FLOOR.toFixed(1)};
        vHigh = place.y - ${SEA_FLOOR.toFixed(1)};
        vec4 world = modelMatrix * vec4(place, 1.0);
        vPlace = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float now, swell, beat; varying vec3 vPlace; varying float vHigh;
      ${NOISE}
      ${ROOM}
      ${SATIN}
      // Folds of the cloth that the light catches, finer than the mesh
      float creases(vec2 at) {
        float drift = cloud(at * 0.07);
        float ridge = 1.0 - abs(sin(at.x * 0.55 + at.y * 0.2 + drift * 17.0 - now * 0.4));
        return ridge * ridge * ridge * 0.75 + sin(at.x * 0.4 - at.y * 1.1 + drift * 11.0) * 0.16 + cloud(at * 0.6 + drift * 4.0) * 0.2;
      }
      void main() {
        vec3 flat_ = normalize(cross(dFdx(vPlace), dFdy(vPlace)));
        vec3 look = normalize(cameraPosition - vPlace);
        if (flat_.y < 0.0) flat_ = -flat_;
        float near = 1.0 - smoothstep(0.3, 1.4, fwidth(vPlace.x) + fwidth(vPlace.z));
        vec2 slope = vec2(creases(vPlace.xz + vec2(0.15, 0.0)) - creases(vPlace.xz - vec2(0.15, 0.0)), creases(vPlace.xz + vec2(0.0, 0.15)) - creases(vPlace.xz - vec2(0.0, 0.15))) * 2.0 * near;
        vec3 normal = normalize(flat_ + vec3(-slope.x, 0.0, -slope.y) * 1.1);
        // Lengths of cloth side by side: rose, midnight and a thread of copper between
        float turned = vPlace.x * 0.022 + vPlace.z * 0.009 + sin(vPlace.z * 0.05 + vPlace.x * 0.012 + now * 0.12) * 0.35 + cloud(vPlace.xz * 0.028) * 2.6;
        float part = fract(turned);
        float isBlue = smoothstep(0.46, 0.5, part) * (1.0 - smoothstep(0.96, 1.0, part));
        float seam = smoothstep(0.022, 0.0, min(abs(part - 0.48), min(part, 1.0 - part))) * 0.75;
        vec3 base = mix(vec3(0.23, 0.006, 0.045), vec3(0.008, 0.028, 0.17), isBlue);
        vec3 gloss = mix(vec3(0.95, 0.24, 0.3), vec3(0.2, 0.36, 0.95), isBlue);
        base = mix(base, vec3(0.3, 0.1, 0.02), seam);
        gloss = mix(gloss, vec3(1.0, 0.6, 0.22), seam);
        float streak = soft(vec2(part * 260.0, vPlace.z * 0.3));
        vec3 thread = normalize(vec3(0.25, 0.0, 1.0) - normal * normal.z);
        float shade = mix(0.35, 1.0, smoothstep(-2.0, 2.2, vHigh + creases(vPlace.xz) * 1.5));
        vec3 colour = satinLit(base, gloss, normal, thread, look, keyDir, keyColour, shade, streak);
        colour += satinLit(base, gloss, normal, thread, look, rimDir, rimColour, shade, streak);
        colour += base * mix(groundColour, skyColour, normal.y * 0.5 + 0.5) * 2.0 * shade;
        float facing = clamp(dot(normal, look), 0.0, 1.0);
        colour += gloss * roomSeen(reflect(-look, normal), 2.0) * (0.05 + 0.75 * pow(1.0 - facing, 3.0)) * shade;
        colour += (base * 1.6 + gloss * 0.08) * rimColour * pow(max(dot(-look, rimDir), 0.0), 3.0) * smoothstep(0.5, 3.0, vHigh) * 0.8;    // thin crests glow
        colour += gloss * beat * seam * 0.5;
        gl_FragColor = vec4(fogged(colour, distance(cameraPosition, vPlace)), 1.0);
      }`,
  }));
  sea.frustumCulled = false;
  const moon = new THREE.Mesh(new THREE.CircleGeometry(1, 128), new THREE.ShaderMaterial({
    transparent: true,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 1.6, 1.0); }",
    fragmentShader: `varying vec2 vAt; ${NOISE}
      void main() {
        vec2 at = vAt * 1.6;
        float far = length(at);
        float land = cloud(at * 3.0 + 5.0) * 0.7 + cloud(at * 9.0) * 0.3;
        float limb = sqrt(max(1.0 - far * far, 0.0));
        vec3 colour = mix(vec3(0.82, 0.5, 0.3), vec3(1.25, 0.98, 0.72), smoothstep(0.38, 0.62, land)) * (0.55 + 0.45 * limb) * (0.85 + 0.3 * cloud(at * 26.0));
        float inside = smoothstep(1.005, 0.985, far);
        float halo = exp(-max(far - 1.0, 0.0) * 5.0) * 0.4;
        gl_FragColor = vec4(mix(vec3(1.0, 0.55, 0.4), colour, inside), max(inside, halo));
      }`,
  }));
  moon.scale.setScalar(44);
  moon.position.set(8, 24, -300);
  group.add(sea, moon);
  group.moon = moon;
  group.show = (now, swell, beat) => Object.assign(uniforms.now, {value: now}) && (uniforms.swell.value = swell) !== null && (uniforms.beat.value = beat);

  return group;
}

// Thousands of drops held in the air, each with the room upside down in it, and rings of smoke that stand
export function buildStill(light, random) {
  const group = new THREE.Group();
  const geometry = new THREE.IcosahedronGeometry(1, 4);
  const drops = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms: {...light}, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vPlace, vNormal_;
      void main() {
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vPlace = world.xyz; vNormal_ = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `varying vec3 vPlace, vNormal_;
      ${NOISE}
      ${ROOM}
      void main() {
        vec3 normal = normalize(vNormal_);
        vec3 look = normalize(cameraPosition - vPlace);
        float facing = clamp(dot(normal, look), 0.0, 1.0);
        // The picture in the drop: what is above shows below, what is left shows right
        vec3 inside = reflect(look, normal);
        inside = normalize(mix(-look, -inside, 1.0));
        vec3 flipped = normalize(-normal + look * 0.55);
        vec3 colour = roomSeen(flipped, 0.5) * 1.3;
        float ribbon = smoothstep(0.16, 0.02, abs(flipped.y + 0.12 + 0.2 * sin(flipped.x * 4.0)));
        float other = smoothstep(0.13, 0.02, abs(flipped.y - 0.3 - 0.16 * sin(flipped.x * 3.0 + 2.0)));
        colour = mix(colour, vec3(0.75, 0.03, 0.14), ribbon * 0.9);
        colour = mix(colour, vec3(0.05, 0.16, 0.8), other * 0.9);
        float lamp = step(0.86, chance(floor(flipped.xy * 7.0))) * smoothstep(0.35, 0.1, length(fract(flipped.xy * 7.0) - 0.5)) * step(flipped.y, 0.0);
        colour += vec3(2.0, 1.0, 0.35) * lamp;
        colour *= 0.35 + 0.65 * smoothstep(0.0, 0.55, facing);
        colour += roomSeen(reflect(-look, normal), 0.6) * pow(1.0 - facing, 3.0) * 1.4;
        colour += vec3(1.0, 0.95, 0.9) * pow(max(dot(normal, normalize(look + vec3(-0.5, 0.65, 0.2))), 0.0), 160.0) * 1.6 + vec3(0.8, 0.5, 0.3) * pow(max(dot(normal, normalize(vec3(0.4, -0.7, 0.4))), 0.0), 20.0) * 0.4;
        // Clear water: what lies behind shows through its middle, its rim and its lights are whole
        float shown = clamp(0.3 + pow(1.0 - facing, 1.5) * 0.75 + (ribbon + other) * 0.45 + lamp + pow(max(dot(normal, normalize(look + vec3(-0.5, 0.65, 0.2))), 0.0), 60.0), 0.0, 1.0);
        gl_FragColor = vec4(colour, shown);
      }`,
  }), DROPS);
  const place = new THREE.Object3D();
  for (let index = 0; index < DROPS; index += 1) {
    const isNear = index < 40;
    place.position.set((random() - 0.5) * (isNear ? 22 : 56), (random() - 0.4) * (isNear ? 14 : 30), isNear ? 2 + random() * 14 : -22 + random() * 30);
    const size = isNear ? 0.12 + random() ** 2 * 0.42 : 0.05 + random() ** 3 * 0.3;
    place.scale.set(size, size * (1 + random() * 0.5), size);
    place.rotation.z = (random() - 0.5) * 0.2;
    place.updateMatrix();
    drops.setMatrixAt(index, place.matrix);
  }
  drops.frustumCulled = false;
  group.add(drops);
  // The rain stopped in its fall
  const rain = buildRain(random);
  rain.show(3.1);
  group.add(rain);
  // Sparks and smoke that stopped where they were
  group.add(buildMotes(1400, random, {spread: [50, 26, 30], middle: [0, 2, -4], colour: 0xffb060, size: 0.07, drift: [0, 0, 0]}));
  const smoke = new THREE.ShaderMaterial({
    uniforms: {...light}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vPlace, vNormal_; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `varying vec3 vPlace, vNormal_;
      ${NOISE}
      ${ROOM}
      void main() {
        float facing = abs(dot(normalize(vNormal_), normalize(cameraPosition - vPlace)));
        float torn = cloud(vPlace.xy * 1.4 + vPlace.z);
        gl_FragColor = vec4((fillColour * 1.2 + keyColour * 0.2) * (0.5 + torn), pow(facing, 2.5) * smoothstep(0.25, 0.75, torn) * 0.5);
      }`,
  });
  for (const [x, y, z, size, lean] of [[-13, -2, -6, 3, 1.2], [12, 6, -10, 4.2, 0.9], [-6, 9, -14, 2.4, 1.5]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(size, size * 0.17, 20, 90), smoke);
    ring.position.set(x, y, z);
    ring.rotation.set(lean, 0.3, 0);
    group.add(ring);
  }

  return group;
}
