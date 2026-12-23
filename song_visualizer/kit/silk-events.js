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
      // The silks' own cloth, its shine and colour held back
      const dye = Object.fromEntries(Object.entries(rank % 2 ? MIDNIGHT : ROSE).map(([name, colour]) => [name, colour.map((value) => value * (name.endsWith("Gloss") ? 0.62 : 0.6))]));
      const petal = buildCloth(light, dye, {seed: rank * 3 + number * 0.7, long: 90, wide: 56});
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
      // From a closed bud: the outer petals let go first, the inner ones after them
      const starts = 2 + (PETALS.length - 1 - rank) * 2.2 + late * 2;
      const open = smooth(starts, starts + 4.5, beats);
      const lift = mix(0.5, ring.open, open) + 0.05 * Math.sin(now * 0.7 + turn * 3) * open - pulse * 0.04 * open;
      const spin = turn + age * 0.028 * (rank % 2 ? 1 : -1);
      const reach = ring.reach * (0.45 + 0.55 * open);
      const cos = Math.cos(spin), sin = Math.sin(spin);
      const spotList = Array.from({length: SPOTS}, (_, place) => {
        const u = place / (SPOTS - 1);
        const bend = lift * (1 - u * 0.62) + u * u * 0.34;               // it leaves the heart steeply and lays itself out at its tip
        const belly = Math.sin(Math.PI * Math.min(0.97, u * 0.86 + 0.06));
        // In the bud each ring is a shell round the one inside it, its tips drawn together before the heart
        const shut = [(1.2 + rank * 0.65) * Math.sin(Math.PI * (0.1 + 0.84 * u)) ** 0.8, u * (6.6 + rank * 0.55) - 1.2 - rank * 0.5];
        const out = mix(shut[0], 0.5 + reach * u * Math.sin(Math.min(1.55, bend * 0.9 + 0.12)), open);
        const up = mix(shut[1], reach * u * Math.cos(Math.min(1.55, bend)) * 0.75 + u ** 3 * open * 1.2 - rank * 0.9, open);
        const round = (Math.PI * 2 * shut[0] / ring.count) * 1.25;       // as wide as its share of the shell, lapping its neighbours
        const wide = mix(round, ring.wide * Math.max(0.02, belly ** 0.85) * (u > 0.93 ? 0.3 : 1), open) * (u > 0.97 ? 0.3 : 1);
        return [cos * out, sin * out, up, Math.max(0.05, wide), 0.12 * Math.sin(u * 3 + turn) * open];
      });
      petal.show(now + rank, {spots: spotList, fold: mix(0.08, 0.42, open), wave: 0.08 * open, curl: mix(0.15, 1.3, open), widest: ring.wide, thin: 1.25, edgeLight: 1, near: 0.45,
                              glow: pulse * 0.07 * (rank === Math.floor(beats) % 4 ? 2 : 1)});
    }
    threadList.forEach(({turn, out, long, phase}, number) => {
      const a = turn + age * 0.05;
      const r = out * 1.9 * (1 + pulse * 0.08);
      const top = long * smooth(9, 16, beats) + Math.sin(now * 1.3 + phase) * 0.12 * smooth(9, 16, beats);      // the heart shows when the bud has opened
      const root = [Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, -1];
      const tip = [Math.cos(a) * r * (1 + top * 0.35), Math.sin(a) * r * (1 + top * 0.35), -1 + top * 1.7 * (1.2 - out * 0.6)];
      spots.set([...root, ...tip], number * 6);
      tips.set(tip, number * 3);
    });
    lines.visible = dots.visible = beats > 9;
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
      // Folds of the cloth that the light catches, finer than the mesh: long soft-backed ridges that run, fork and die away
      float fold_(vec2 at, vec2 way, float close_, float pace) {
        float bent = dot(at, way) * close_ +cloud(at * 0.045) * 5.0 + cloud(at * 0.11) * 1.4 - now * pace;
        float ridge = 0.5 + 0.5 * sin(bent);
        return ridge * ridge * smoothstep(0.2, 0.75, cloud(at * 0.06 + way * 9.0));
      }
      float creases(vec2 at) {
        return fold_(at, vec2(0.94, 0.34), 0.75, 0.5) * 1.5 + fold_(at, vec2(0.5, -0.87), 0.5, 0.35) * 0.9 + fold_(at, vec2(0.99, -0.1), 1.3, 0.8) * 0.12 + cloud(at * 0.9) * 0.05;
      }
      void main() {
        vec3 flat_ = normalize(cross(dFdx(vPlace), dFdy(vPlace)));
        vec3 look = normalize(cameraPosition - vPlace);
        if (flat_.y < 0.0) flat_ = -flat_;
        float near = 1.0 - smoothstep(0.3, 1.4, fwidth(vPlace.x) + fwidth(vPlace.z));
        vec2 slope = vec2(creases(vPlace.xz + vec2(0.15, 0.0)) - creases(vPlace.xz - vec2(0.15, 0.0)), creases(vPlace.xz + vec2(0.0, 0.15)) - creases(vPlace.xz - vec2(0.0, 0.15))) * 2.0 * near;
        vec3 normal = normalize(flat_ + vec3(-slope.x, 0.0, -slope.y) * 1.1);
        // One cloth with two sides to it: the flank of a fold that turns one way shows rose, the other midnight blue
        float isBlue = smoothstep(-0.22, 0.26, normal.x + normal.z * 0.35);
        vec3 base = mix(vec3(0.23, 0.006, 0.045), vec3(0.008, 0.028, 0.17), isBlue);
        vec3 gloss = mix(vec3(0.95, 0.24, 0.3), vec3(0.2, 0.36, 0.95), isBlue);
        float streak = 0.5 + (soft(vec2(vPlace.x * 2.5, vPlace.z * 0.2)) - 0.5) * 0.45;
        vec3 thread = normalize(vec3(0.25, 0.0, 1.0) - normal * normal.z);
        float shade = mix(0.35, 1.0, smoothstep(-2.0, 2.2, vHigh + creases(vPlace.xz) * 1.5));
        vec3 colour = satinLit(base, gloss, normal, thread, look, keyDir, keyColour, shade, streak);
        colour += satinLit(base, gloss, normal, thread, look, rimDir, rimColour, shade, streak);
        colour += base * mix(groundColour, skyColour, normal.y * 0.5 + 0.5) * 2.0 * shade;
        float facing = clamp(dot(normal, look), 0.0, 1.0);
        colour += gloss * roomSeen(reflect(-look, normal), 2.0) * (0.05 + 0.75 * pow(1.0 - facing, 3.0)) * shade;
        colour += (base * 1.6 + gloss * 0.08) * rimColour * pow(max(dot(-look, rimDir), 0.0), 3.0) * smoothstep(0.5, 3.0, vHigh) * 0.8;    // thin crests glow
        // The moon lies on the backs of the folds that lie between it and the eye
        float moonlit = pow(max(dot(reflect(-look, normal), normalize(vec3(0.08, 0.2, -1.0))), 0.0), 14.0);
        colour += mix(gloss, vec3(1.0, 0.72, 0.45), 0.3) * moonlit * 0.4 * (0.8 + beat * 0.3);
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
