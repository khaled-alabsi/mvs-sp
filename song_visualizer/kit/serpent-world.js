// The drowned garden of the effect `serpent`: night sky, black water that mirrors, white marble columns and arches of its own design, dead trees
// that grow leaves of light, a wall of glass flowers that opens to the music, mist, and the broken column that carries a name.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {mix, smooth} from "./song.js";
import {buildMarble, NOISE, venom} from "./serpent-glsl.js";

// The light of each part: the sky above and at the rim of the world, the fog, the key light from one side, the light on outlines from behind,
// the venom's two colours and the moon
export const MOODS = {
  moon: {zenith: 0x050c22, horizon: 0x7f9ab8, fog: 0x4a6078, thick: 0.0065, key: 0xdfeaff, keyPower: 3.4, fill: 0x2a5a80, rim: 0x6fa8d0, one: 0x6cff2a, two: 0x9a30ff, moon: 0xf4f7ff},
  green: {zenith: 0x040a1a, horizon: 0x52807c, fog: 0x283840, thick: 0.0055, key: 0xfff0e0, keyPower: 3.6, fill: 0x9a2880, rim: 0xb0ffd0, one: 0x5cff18, two: 0xff30b0, moon: 0xe8ffe0},
  deep: {zenith: 0x01030f, horizon: 0x2a4c90, fog: 0x10182e, thick: 0.007, key: 0xd8e4ff, keyPower: 2.9, fill: 0xb02080, rim: 0x3ae0d0, one: 0x40ff60, two: 0xc040ff, moon: 0xd8e0ff},
  storm: {zenith: 0x060416, horizon: 0x6854b0, fog: 0x1e1a38, thick: 0.0048, key: 0xfff6ea, keyPower: 4.0, fill: 0x00a0a8, rim: 0x70b8ff, one: 0x80ff10, two: 0xff20c0, moon: 0xe8d8ff},
  dusk: {zenith: 0x071a48, horizon: 0xb8583c, fog: 0x283058, thick: 0.0045, key: 0xfff0e0, keyPower: 3.4, fill: 0x1870ff, rim: 0x50b0ff, one: 0x8cff20, two: 0xff2878, moon: 0xffe0b0},          // orange low in the sky, cold everywhere else
};

export function buildSky() {
  const uniforms = {zenith: {value: new THREE.Color()}, horizon: {value: new THREE.Color()}, moon: {value: new THREE.Color()},
                    way: {value: new THREE.Vector3(-0.35, 0.32, -0.88).normalize()}, time: {value: 0}, flash: {value: 0}, stars: {value: 1}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 zenith, horizon, moon, way; uniform float time, flash, stars; varying vec3 vWay;
      ${NOISE}
      void main() {
        vec3 d = normalize(vWay);
        float high = max(d.y, 0.0);
        vec3 colour = mix(horizon, zenith, pow(high, 0.45));
        float near_ = max(dot(d, way), 0.0);
        colour += moon * (smoothstep(0.99885, 0.9991, near_) * (0.75 + 0.35 * fbm3(d * 60.0)) * 1.25 + pow(near_, 180.0) * 0.45 + pow(near_, 14.0) * 0.14);
        vec3 spread = d * vec3(2.6, 7.0, 2.6) + vec3(time * 0.025, 0.0, time * 0.01);
        float cloud = fbm3(spread + fbm3(spread * 1.7) * 1.3);
        float thick = smoothstep(0.42, 0.72, cloud) * smoothstep(0.0, 0.12, d.y + 0.03);
        vec3 lit = mix(zenith * 0.6 + horizon * 0.12, horizon * 0.85 + moon * 0.25, pow(near_, 5.0) * 0.8 + smoothstep(0.62, 0.45, cloud) * 0.3);
        colour = mix(colour, lit, thick * 0.85);
        colour += moon * step(0.9975, hash1(floor(d * 260.0))) * stars * (1.0 - thick) * smoothstep(0.1, 0.4, d.y) * 0.9;
        colour += vec3(0.8, 0.65, 1.0) * flash * (thick * 0.9 + 0.12) * smoothstep(0.35, 0.7, noise3(d * 3.0 + floor(time * 2.0)));
        colour = mix(colour, horizon * 0.35, smoothstep(0.0, -0.25, d.y));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), material);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  sky.uniforms = uniforms;

  return sky;
}

// What the glass mirrors in each mood: the sky with a few long bright windows, so every curve of the snake carries streaks of light
export function buildEnvironments(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const result = {};
  for (const [name, mood] of Object.entries(MOODS)) {
    const world = new THREE.Scene();
    const sky = buildSky();
    for (const key of ["zenith", "horizon", "moon"]) sky.uniforms[key].value.set(mood[key]);
    sky.scale.setScalar(0.12);
    world.add(sky);
    for (const [x, y, z, wide, high, colour, power] of [[-30, 40, 30, 30, 5, mood.key, 2.6], [45, 12, -10, 4, 34, mood.rim, 2.4], [-45, 8, 15, 6, 30, mood.fill, 2.4], [10, 6, 50, 22, 2, mood.two, 0.8]]) {
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide}));
      lamp.position.set(x, y, z);
      lamp.lookAt(0, 0, 0);
      world.add(lamp);
    }
    result[name] = pmrem.fromScene(world, 0.015, 1, 300).texture;
  }

  return result;
}

// Black water that mirrors the garden, moved by small waves and by a ring from every drop; the venom runs over its bed in branching lines
export function buildWater(width, height) {
  const drops = Array.from({length: 6}, () => new THREE.Vector4(0, 0, -100, 0));
  const shader = {
    uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}},
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
      void main() { vUv = textureMatrix * vec4(position, 1.0); vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time, reach, beats, glow_, thick, rough; uniform vec3 one, two, deep, fogColour; uniform vec4 drops[6];
      uniform vec4 lamp; uniform vec3 posts[20];
      varying vec4 vUv; varying vec3 vWorld;
      ${NOISE}
      float wave(vec2 p) {
        float high = (noise3(vec3(p * 0.16, time * 0.22)) * 0.65 + noise3(vec3(p * 0.55 + 7.0, time * 0.45)) * 0.25 + noise3(vec3(p * 1.7, time * 0.8)) * 0.06) * rough;
        for (int i = 0; i < 6; i++) {
          float age = time - drops[i].z;
          if (age < 0.0 || age > 3.0) continue;
          float away = length(p - drops[i].xy) - age * 7.0;
          high += sin(away * 3.2) * exp(-away * away * 0.25) * exp(-age * 1.4) * 0.5 * drops[i].w;
        }
        return high;
      }
      void main() {
        vec2 p = vWorld.xz;
        float here = wave(p);
        vec2 slope = vec2(wave(p + vec2(0.25, 0.0)) - here, wave(p + vec2(0.0, 0.25)) - here) * 4.0;
        vec3 view = cameraPosition - vWorld;
        float far = length(view);
        view /= far;
        vec3 n = normalize(vec3(-slope.x * 0.35, 1.0, -slope.y * 0.35));
        float fresnel = 0.16 + 0.84 * pow(1.0 - clamp(abs(dot(view, n)), 0.0, 1.0), 4.0);
        vec4 uv = vUv;
        uv.xy += slope * 0.028 * uv.w / (1.0 + far * 0.012);
        vec3 mirrored = texture2DProj(tDiffuse, uv).rgb;
        // looked down on, the pool still mirrors the sky, with the light of its own waves on it
        float down = smoothstep(0.55, 0.95, view.y);
        vec3 colour = mix(deep, mirrored, clamp(max(fresnel * 1.5, down * 0.6), 0.0, 0.92));
        colour += fogColour * down * (0.12 + 0.5 * pow(noise3(vec3(p * 0.07 + slope * 2.0, time * 0.1)), 2.0) + max(slope.x + slope.y, 0.0) * 0.5);
        // the venom under the surface: soft clouds of light, and in them fine branches like the roots of a plant
        float middle = length(p);
        float taken = smoothstep(reach, reach - 6.0, middle + (noise3(vec3(p * 0.12, 0.0)) - 0.5) * 12.0) * step(0.5, reach);
        vec2 warp = p + vec2(noise3(vec3(p * 0.22, 1.0)), noise3(vec3(p * 0.22, 5.0))) * 7.0 + slope * 0.6;
        float line_ = abs(noise3(vec3(warp * 0.13, 2.0)) - 0.5);
        float twig = abs(noise3(vec3(warp * 0.46, 9.0)) - 0.5);
        float hair = abs(noise3(vec3(warp * 1.3, 4.0)) - 0.5);
        float cloud = pow(max(0.0, 1.0 - line_ * 6.0), 3.0) * (0.4 + noise3(vec3(p * 0.3, time * 0.15)));
        float branch = (1.0 - smoothstep(0.0, 0.009 + fwidth(line_), line_)) * 0.8 + (1.0 - smoothstep(0.0, 0.01 + fwidth(twig), twig)) * 0.45 * smoothstep(0.14, 0.02, line_)
          + (1.0 - smoothstep(0.0, 0.02 + fwidth(hair), hair)) * 0.2 * smoothstep(0.09, 0.01, twig) * smoothstep(0.14, 0.02, line_);
        float surge = exp(-4.0 * fract(beats - middle / 30.0));
        float front = exp(-abs(reach - 3.0 - middle) * 0.25) * step(0.5, reach);
        vec3 poison = mix(one, two, smoothstep(0.35, 0.65, noise3(vec3(p * 0.05, 4.0))));
        colour += poison * (cloud * 0.16 + branch * (0.3 + surge * 0.8 + front * 1.2)) * taken * glow_ * (1.0 - fresnel * 0.6);
        // and from where each drop fell it spreads again
        for (int i = 0; i < 6; i++) {
          float age = time - drops[i].z;
          if (age < 0.0 || age > 3.0) continue;
          vec2 from = p - drops[i].xy;
          float away = length(from), grown = 1.0 + age * 3.0;
          float root = abs(noise3(vec3(normalize(from) * 3.5, away * 0.45 + float(i))) - 0.5);
          float fine = (1.0 - smoothstep(0.0, 0.05, root)) + (1.0 - smoothstep(0.0, 0.3, away / grown)) * 0.7;
          colour += one * fine * (1.0 - smoothstep(grown * 0.6, grown, away)) * exp(-age * 1.1) * 0.55 * drops[i].w;
        }
        // one lamp of warm light above the water, and the long shadows the columns throw from it
        if (lamp.w > 0.0) {
          vec2 to = lamp.xz - p;
          float away = max(length(to), 0.001), open_ = 1.0;
          for (int i = 0; i < 20; i++) {
            vec2 post = posts[i].xy - p;
            float share = dot(post, to) / (away * away);
            if (share > 0.0 && share < 1.0) open_ *= smoothstep(posts[i].z * 0.75, posts[i].z * 1.25, length(post - to * share));
          }
          float fall = 1.0 / (1.0 + away * away / 1400.0);
          colour += vec3(1.0, 0.72, 0.4) * lamp.w * open_ * fall * (0.3 + max(slope.x * to.x + slope.y * to.y, 0.0) / away * 1.4);
        }
        colour = mix(colour, fogColour, 1.0 - exp(-pow(far * thick * 0.8, 2.0)));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  };
  const water = new Reflector(new THREE.CircleGeometry(600, 64), {textureWidth: Math.round(width * 0.55), textureHeight: Math.round(height * 0.55), clipBias: 0.02, shader, multisample: 0});
  water.rotation.x = -Math.PI / 2;
  const own = water.material.uniforms;
  Object.assign(own, {time: {value: 0}, thick: {value: 0.006}, rough: {value: 1}, deep: {value: new THREE.Color(0x020708)}, fogColour: {value: new THREE.Color()},
                      drops: {value: drops}, lamp: {value: new THREE.Vector4()}, posts: {value: Array.from({length: 20}, () => new THREE.Vector3(0, 0, 0))},
                      reach: venom.reach, beats: venom.beats, glow_: venom.glow, one: venom.one, two: venom.two});
  water.uniforms = own;

  return water;
}

// A fluted column. `broken`: its top ends in a slanted, rough break
function buildShaft(radius, high, broken, random) {
  const geometry = new THREE.CylinderGeometry(radius * 0.86, radius, high, 80, 12).translate(0, high / 2, 0);
  const spots = geometry.attributes.position;
  const at = new THREE.Vector3();
  const slantWay = random() * Math.PI * 2, slant = broken ? 0.8 + random() * 1.2 : 0, seed = random() * 20;
  for (let number = 0; number < spots.count; number += 1) {
    at.fromBufferAttribute(spots, number);
    const angle = Math.atan2(at.z, at.x);
    const flute = 1 - 0.075 * Math.abs(Math.sin(angle * 10)) ** 0.6;
    const wide = Math.hypot(at.x, at.z);
    if (broken && at.y > high - 0.01) {
      at.y += (Math.cos(angle - slantWay) * slant + Math.sin(angle * 3 + seed) * 0.5 + Math.sin(angle * 7 + seed * 2) * 0.3) * (wide / radius) + Math.sin(seed + wide * 4) * 0.3;
    }
    at.x *= flute;
    at.z *= flute;
    spots.setXYZ(number, at.x, at.y, at.z);
  }
  geometry.computeVertexNormals();

  return geometry;
}

export const lathe = (rows, sides = 48) => new THREE.LatheGeometry(rows.map(([wide, high]) => new THREE.Vector2(wide, high)), sides);

export function buildColumn(radius, high, broken, random) {
  const partList = [
    lathe([[0, 0], [radius * 1.5, 0], [radius * 1.55, 0.5], [radius * 1.3, 0.75], [radius * 1.38, 1.05], [radius * 1.18, 1.35], [radius * 1.05, 1.6]]),
    buildShaft(radius, high, broken, random).translate(0, 1.5, 0),
  ];
  if (!broken) {
    // the capital: a ring, a cup of pointed leaves and an eight-sided plate
    partList.push(lathe([[radius * 0.86, 0], [radius * 1.02, 0.15], [radius * 0.9, 0.35], [radius * 0.95, 1], [radius * 1.5, 2.1], [radius * 1.3, 2.25]]).translate(0, high + 1.45, 0));
    for (let leaf = 0; leaf < 12; leaf += 1) {
      const tip = new THREE.ConeGeometry(radius * 0.26, radius * 1.5, 4).scale(1, 1, 0.35).translate(0, radius * 0.75, 0).rotateX(0.38).translate(0, 0, radius * 0.92);
      partList.push(tip.rotateY((leaf / 12) * Math.PI * 2).translate(0, high + 1.8, 0));
    }
    partList.push(new THREE.CylinderGeometry(radius * 1.75, radius * 1.5, 0.7, 8).translate(0, high + 4, 0));
  }

  return mergeGeometries(partList.map((part) => (part.index ? part.toNonIndexed() : part)));
}

// A round arch of single stones between two columns; `whole` less than 1 leaves it broken off
export function buildArch(span, whole, random) {
  const stoneList = [];
  const count = 17;
  for (let number = 0; number < Math.round(count * whole); number += 1) {
    const [from, to] = [Math.PI - (number / count) * Math.PI, Math.PI - ((number + 0.95) / count) * Math.PI];
    const shape = new THREE.Shape();
    const out = span / 2 + 2.3 + (number % 2) * 0.4;
    shape.absarc(0, 0, out, from, to, true);
    shape.absarc(0, 0, span / 2, to, from, false);
    stoneList.push(new THREE.ExtrudeGeometry(shape, {depth: 2.4, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 1, curveSegments: 4})
      .translate((random() - 0.5) * 0.15, (random() - 0.5) * 0.15, -1.2));
  }

  return mergeGeometries(stoneList);
}

export function buildGarden(random, keptFree = []) {
  const group = new THREE.Group();
  const marble = buildMarble();
  const solidList = [];                        // [x, z, radius, top] of what the lens must stay out of
  const add = (geometry, material, x, y, z, turn = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // the round step in the middle, three rings that rise out of the water
  add(lathe([[0, 1.05], [5.6, 1.05], [6, 0.75], [6.8, 0.7], [7.1, 0.35], [8, 0.3], [8.4, -0.4]], 96), buildMarble({colour: 0x8f969c}), 0, 0, 0);

  // the ring of columns round the pool, open towards the front
  const ring = [[118, 2], [147, 1], [180, 0], [207, 2], [232, 0], [256, 0], [284, 0], [308, 0], [333, 2], [0, 0], [33, 1], [62, 2]];
  for (const [degrees, state] of ring) {
    const angle = (degrees * Math.PI) / 180;
    const [x, z] = [Math.cos(angle) * 38, Math.sin(angle) * 38];
    const broken = state > 0;
    const high = state === 2 ? 5 + random() * 8 : state === 1 ? 14 + random() * 6 : 21;
    add(buildColumn(1.7, high, broken, random), marble, x, -0.4, z, random() * 6);
    solidList.push([x, z, 3.1, high + (broken ? 4 : 6)]);
  }
  for (const [a, b, whole] of [[232, 256, 1], [256, 284, 1], [284, 308, 0.62], [180, 207, 0.35]]) {
    const [one, two] = [a, b].map((degrees) => new THREE.Vector3(Math.cos((degrees * Math.PI) / 180) * 38, 0, Math.sin((degrees * Math.PI) / 180) * 38));
    const middle = one.clone().add(two).multiplyScalar(0.5);
    add(buildArch(one.distanceTo(two), whole, random), marble, middle.x, 25.4, middle.z, Math.atan2(-(two.z - one.z), two.x - one.x));
  }
  // ruins farther out, smaller in the mist
  for (let number = 0; number < 34; number += 1) {
    const angle = random() * Math.PI * 2;
    const far = 66 + random() * 150;
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const high = 8 + random() * 30;
    const broken = random() < 0.65;
    const thick = 1.6 + random() * 2;
    if (far < 110 && Math.abs(angle - Math.PI / 2) < 0.45) continue;          // the lens's place before the garden stays free
    if (keptFree.some(([atX, atZ]) => Math.hypot(x - atX, z - atZ) < 55)) continue;          // and so do the garden's own places
    add(buildColumn(thick, high, broken, random), marble, x, -1, z, random() * 6);
    solidList.push([x, z, thick * 1.8, high + 6]);
    if (number % 5 === 0) add(buildArch(16 + random() * 10, random() < 0.5 ? 1 : 0.55, random), marble, x + 9, high - 4, z, -angle + Math.PI / 2);
  }
  // great towers on the horizon
  for (let number = 0; number < 11; number += 1) {
    const angle = Math.PI * (1.05 + number * 0.092 + random() * 0.03);
    const far = 250 + random() * 90;
    add(buildColumn(7 + random() * 6, 45 + random() * 75, random() < 0.6, random), marble, Math.cos(angle) * far, -2, Math.sin(angle) * far, random() * 6);
  }
  // fallen drums in the shallows
  for (let number = 0; number < 26; number += 1) {
    const angle = random() * Math.PI * 2;
    const far = 24 + random() * 30;
    if (Math.abs(angle - Math.PI / 2) < 1.0) continue;                    // the front stays free
    const drum = add(buildShaft(1.1 + random() * 0.6, 1.5 + random() * 3, true, random), marble, Math.cos(angle) * far, -0.3, Math.sin(angle) * far, random() * 6);
    drum.rotation.z = (random() - 0.5) * 2.6;
    solidList.push([drum.position.x, drum.position.z, 3, 4]);
  }
  group.solidList = solidList;

  return group;
}

// Dead trees at the water's edge; leaves of light open on them where the venom has come
export function buildTrees(random, keptFree = []) {
  const group = new THREE.Group();
  const bark = buildMarble({colour: 0x2c2a2e, roughness: 0.8, lines: 1.4});
  const limbList = [], leafList = [];
  const grow = (from, way, long, thick, depth) => {
    const side = new THREE.Vector3(random() - 0.5, random() - 0.3, random() - 0.5).multiplyScalar(long * 0.35);
    const middle = from.clone().addScaledVector(way, long * 0.5).add(side);
    const to = from.clone().addScaledVector(way, long);
    const curve = new THREE.QuadraticBezierCurve3(from, middle, to);
    const limb = new THREE.TubeGeometry(curve, 6, thick, 6);
    const spots = limb.attributes.position;
    const at = new THREE.Vector3(), centre = new THREE.Vector3();
    for (let row = 0; row <= 6; row += 1) {
      curve.getPointAt(row / 6, centre);
      for (let column = 0; column <= 6; column += 1) {
        const number = row * 7 + column;
        at.fromBufferAttribute(spots, number).sub(centre).multiplyScalar(1 - (row / 6) * 0.42).add(centre);
        spots.setXYZ(number, at.x, at.y, at.z);
      }
    }
    limbList.push(limb);
    if (depth <= 1) {
      for (let leaf = 0; leaf < (depth ? 7 : 16); leaf += 1) {
        leafList.push(curve.getPointAt(random()).add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(long * 0.7)));
      }
    }
    if (!depth) return;
    for (let child = 0; child < 3; child += 1) {
      const next = way.clone().add(new THREE.Vector3(random() - 0.5, random() * 0.6 - 0.15, random() - 0.5).multiplyScalar(1.7)).normalize();
      grow(curve.getPointAt(0.55 + child * 0.22), next, long * (0.6 + random() * 0.18), thick * 0.5, depth - 1);
    }
  };
  const spotList = [[-28, 16, 8], [29, 12, 9], [-47, -10, 11], [46, -18, 10], [-20, -33, 6], [23, -34, 7], [-55, 32, 12], [58, 26, 13], [-70, -60, 14], [68, -55, 15]]
    .filter(([x, z]) => !keptFree.some(([atX, atZ]) => Math.hypot(x - atX, z - atZ) < 48));
  for (const [x, z, tall] of spotList) {
    grow(new THREE.Vector3(x, -0.5, z), new THREE.Vector3((random() - 0.5) * 0.3, 1, (random() - 0.5) * 0.3).normalize(), tall, tall * 0.085, 3);
  }
  const wood = new THREE.Mesh(mergeGeometries(limbList), bark);
  wood.castShadow = true;
  group.add(wood);

  const leaf = new THREE.PlaneGeometry(0.5, 1).translate(0, 0.5, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: {reach: venom.reach, beats: venom.beats, glow_: venom.glow, one: venom.one, two: venom.two},
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float reach, beats; varying vec2 vUv; varying float vPick, vOpen;
      void main() {
        vec3 root = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vOpen = smoothstep(0.0, 8.0, reach - length(root.xz) - root.y * 1.3) * step(0.5, reach);
        vPick = fract(sin(dot(root, vec3(12.9, 78.2, 37.7))) * 43758.5);
        vUv = uv;
        vec4 seen = modelViewMatrix * vec4((instanceMatrix * vec4(position * vOpen * (1.0 + 0.35 * exp(-5.0 * fract(beats))), 1.0)).xyz, 1.0);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 one, two; uniform float glow_; varying vec2 vUv; varying float vPick, vOpen;
      void main() {
        vec2 q = vUv - 0.5;
        float shape = smoothstep(0.5, 0.3, abs(q.x) / max(0.05, sin(vUv.y * 3.14159)));
        float rib = 1.0 - smoothstep(0.0, 0.08, abs(q.x));
        vec3 colour = mix(one, two, step(0.6, vPick)) * (0.22 + rib * 0.45 + 0.25 * vUv.y);
        gl_FragColor = vec4(colour * shape * vOpen * (0.25 + glow_ * 0.6), 1.0);
      }`,
  });
  const leaves = new THREE.InstancedMesh(leaf, material, leafList.length);
  const part = new THREE.Object3D();
  leafList.forEach((spot, number) => {
    part.position.copy(spot);
    part.rotation.set(random() * 6, random() * 6, random() * 6);
    part.scale.setScalar(0.6 + random() * 0.7);
    part.updateMatrix();
    leaves.setMatrixAt(number, part.matrix);
  });
  leaves.frustumCulled = false;
  group.add(leaves);
  group.solidList = spotList.map(([x, z, tall]) => [x, z, tall * 0.55, tall * 2.1]);

  return group;
}

// The wall of glass flowers: fourteen vines in an arc behind the snake, each for one group of frequencies, its flowers opening from the foot up
export const VINES = 14;
const FLOWERS = 6, PETALS = 7;
export function buildFlowerWall(random) {
  const group = new THREE.Group();
  // a petal of thick glass: a face and a back that meet at its rim, cupped and curled at the tip
  const petal = mergeGeometries([1, -1].map((face) => {
    const sheet = new THREE.PlaneGeometry(1.1, 2.1, 8, 12).translate(0, 1.05, 0);
    if (face < 0) {
      const index = sheet.index.array;
      for (let number = 0; number < index.length; number += 3) [index[number], index[number + 1]] = [index[number + 1], index[number]];
    }
    const spots = sheet.attributes.position;
    for (let number = 0; number < spots.count; number += 1) {
      const x = spots.getX(number), y = spots.getY(number);
      const share = y / 2.1;
      const thick = 0.17 * Math.sqrt(Math.max(0, 1 - (x / 0.55) ** 2)) * Math.sin(Math.PI * Math.min(1, share * 0.9 + 0.05));
      spots.setXYZ(number, x * Math.sin(Math.PI * Math.min(0.97, share * 0.86 + 0.08)) * 1.15, y, share * share * 0.55 + x * x * 0.8 + share ** 6 * 0.3 + face * thick);
    }
    sheet.computeVertexNormals();
    return sheet;
  }));
  const glass = new THREE.ShaderMaterial({
    uniforms: {beats: venom.beats},
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aTint; attribute float aLit; varying vec3 vTint, vN, vV; varying float vLit; varying vec2 vUv;
      void main() { vTint = aTint; vLit = aLit; vUv = uv; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vV = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `varying vec3 vTint, vN, vV; varying float vLit; varying vec2 vUv;
      void main() {
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float edge = smoothstep(0.32, 0.49, abs(vUv.x - 0.5)) + smoothstep(0.86, 1.0, vUv.y);
        float rib = 1.0 - smoothstep(0.0, 0.05, abs(vUv.x - 0.5));
        float glint = pow(facing, 24.0) * 0.5;
        vec3 colour = vTint * (0.06 + vLit * (0.5 - vUv.y * 0.25)) + vTint * (edge + rib * 0.6) * (0.3 + vLit * 0.75) + vec3(0.8, 0.9, 1.0) * (glint + pow(1.0 - facing, 3.0) * 0.3);
        gl_FragColor = vec4(colour, clamp(0.3 + edge * 0.4 + vLit * 0.3 + pow(1.0 - facing, 2.0) * 0.4, 0.0, 0.92));
      }`,
  });
  const petals = new THREE.InstancedMesh(petal, glass, VINES * FLOWERS * PETALS);
  const tintList = new THREE.InstancedBufferAttribute(new Float32Array(petals.count * 3), 3);
  const litList = new THREE.InstancedBufferAttribute(new Float32Array(petals.count), 1);
  petal.setAttribute("aTint", tintList);
  petal.setAttribute("aLit", litList);
  petals.frustumCulled = false;
  petals.renderOrder = 2;
  const hearts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 2), new THREE.MeshBasicMaterial({color: 0xffffff}), VINES * FLOWERS);
  hearts.frustumCulled = false;
  group.add(petals, hearts);

  const vineList = Array.from({length: VINES}, (_, number) => {
    const angle = Math.PI * (1.19 + (number / (VINES - 1)) * 0.62);
    const spot = new THREE.Vector3(Math.cos(angle) * 31, 0, Math.sin(angle) * 31);
    const flowerList = Array.from({length: FLOWERS}, (_, flower) => new THREE.Vector3(spot.x + Math.sin(flower * 2.3 + number) * 0.8, 3.2 + flower * 3.1 + (number % 2) * 0.7, spot.z + Math.cos(flower * 1.7 + number) * 0.8));
    return {spot, angle, flowerList, turn: random() * 6};
  });
  const stem = buildMarble({colour: 0x1c3830, roughness: 0.4, lines: 1.6});
  for (const vine of vineList) {
    // the vine stands a little behind its flowers, and each flower hangs out from it on a stalk of its own
    const behind = new THREE.Vector3(Math.cos(vine.angle), 0, Math.sin(vine.angle)).multiplyScalar(1.3);
    const path = [new THREE.Vector3(vine.spot.x, -1, vine.spot.z).add(behind), ...vine.flowerList.map((at) => at.clone().setY(at.y - 1.6).add(behind))];
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 40, 0.22, 6), stem));
    for (const at of vine.flowerList) {
      const stalk = new THREE.QuadraticBezierCurve3(at.clone().setY(at.y - 1.6).add(behind), at.clone().setY(at.y - 1.3).addScaledVector(behind, 0.2), at.clone().addScaledVector(behind, 0.15));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(stalk, 10, 0.12, 6), stem));
    }
  }
  // the light inside each flower: a tuft of glowing threads
  const tuft = mergeGeometries(Array.from({length: 7}, (_, number) => {
    const thread = mergeGeometries([new THREE.CylinderGeometry(0.02, 0.035, 0.9, 5).translate(0, 0.45, 0).toNonIndexed(), new THREE.IcosahedronGeometry(0.09, 1).translate(0, 0.95, 0)]
      .map((shape) => { shape.deleteAttribute("uv"); return shape; }));
    return thread.rotateZ(number ? 0.45 : 0).rotateY(number);
  }));
  const tufts = new THREE.InstancedMesh(tuft, new THREE.MeshBasicMaterial({color: 0xffffff}), VINES * FLOWERS);
  tufts.frustumCulled = false;
  group.add(tufts);

  const part = new THREE.Object3D(), turned = new THREE.Object3D(), matrix = new THREE.Matrix4();
  const colour = new THREE.Color();
  group.show = (levelOf, {shine = 1, share: beatShare = 1} = {}) => {
    vineList.forEach((vine, column) => {
      const level = levelOf(column / (VINES - 1));
      vine.flowerList.forEach((at, flower) => {
        const number = column * FLOWERS + flower;
        const open = smooth(flower - 0.5, flower + 0.5, level * FLOWERS);
        const share = column / (VINES - 1);
        colour.copy(venom.one.value).lerp(venom.two.value, Math.abs(share - 0.5) * 2);
        part.position.copy(at);
        part.rotation.set(0, 0, 0);
        part.lookAt(0, at.y * 0.8 + 6, 0);               // each faces the middle of the garden
        part.rotateX(Math.PI / 2);
        part.scale.setScalar(0.55 + open * 0.55);
        part.updateMatrix();
        for (let one = 0; one < PETALS; one += 1) {
          turned.rotation.set(0, (one / PETALS) * Math.PI * 2 + vine.turn, 0);
          // on every beat the petals unfold one after another, round the flower
          const unfolded = open * (0.6 + 0.4 * smooth(one / PETALS * 0.65, one / PETALS * 0.65 + 0.3, beatShare));
          turned.rotateX(mix(0.18, 1.3, unfolded));
          turned.updateMatrix();
          matrix.multiplyMatrices(part.matrix, turned.matrix);
          petals.setMatrixAt(number * PETALS + one, matrix);
          tintList.setXYZ(number * PETALS + one, colour.r, colour.g, colour.b);
          litList.setX(number * PETALS + one, unfolded * shine);
        }
        tufts.setMatrixAt(number, part.matrix);
        tufts.setColorAt(number, colour.clone().lerp(new THREE.Color(0xfff0c0), 0.5).multiplyScalar(0.08 + open * 1.3 * shine));
        part.scale.setScalar(0.45 + open * 0.75);
        part.updateMatrix();
        hearts.setMatrixAt(number, part.matrix);
        hearts.setColorAt(number, colour.lerp(new THREE.Color(0xffffff), open * 0.35).multiplyScalar(0.06 + open * 1.5 * shine));
      });
    });
    petals.instanceMatrix.needsUpdate = hearts.instanceMatrix.needsUpdate = true;
    tintList.needsUpdate = litList.needsUpdate = true;
    hearts.instanceColor.needsUpdate = true;
    tufts.instanceMatrix.needsUpdate = tufts.instanceColor.needsUpdate = true;
  };
  group.solidList = vineList.map(({spot}) => [spot.x, spot.z, 2.6, 23]);

  return group;
}

// Thin mist that lies in low banks over the water
export function buildMist(random, count = 46) {
  const material = new THREE.ShaderMaterial({
    uniforms: {colour: {value: new THREE.Color()}, time: {value: 0}, power: {value: 0.3}},
    transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform float time; varying vec2 vUv; varying float vSeed, vNear;
      void main() {
        vUv = uv;
        vec3 centre = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vSeed = fract(centre.x * 0.137 + centre.z * 0.071);
        centre.x += sin(time * 0.09 + vSeed * 20.0) * 4.0;
        vec4 seen = viewMatrix * vec4(centre, 1.0);
        seen.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        vNear = smoothstep(8.0, 30.0, -seen.z);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 colour; uniform float time, power; varying vec2 vUv; varying float vSeed, vNear;
      ${NOISE}
      void main() {
        vec2 q = (vUv - 0.5) * 2.0;
        float cloud = fbm3(vec3(vUv * vec2(3.5, 2.0) + vSeed * 40.0, time * 0.1));
        float soft = max(0.0, 1.0 - dot(q, q)) * smoothstep(0.3, 0.75, cloud);
        gl_FragColor = vec4(colour, soft * power * vNear);
      }`,
  });
  const mist = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, count);
  const part = new THREE.Object3D();
  for (let number = 0; number < count; number += 1) {
    const angle = random() * Math.PI * 2;
    const far = 30 + random() * 120;
    part.position.set(Math.cos(angle) * far, 1 + random() * 3, Math.sin(angle) * far);
    part.scale.set(26 + random() * 30, 7 + random() * 7, 1);
    part.updateMatrix();
    mist.setMatrixAt(number, part.matrix);
  }
  mist.frustumCulled = false;
  mist.renderOrder = 3;
  mist.uniforms = material.uniforms;

  return mist;
}

// The one broken column near the front with the name cut into its base; the venom stands in the letters
export function buildNameStone(random) {
  const group = new THREE.Group();
  const marble = buildMarble({lines: 0.6});
  const column = new THREE.Mesh(buildColumn(1.7, 4.6, true, random), marble);
  column.position.y = 2.6;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.4, 2.9, 8).translate(0, 1.2, 0).rotateY(Math.PI / 8), marble);
  group.add(column, base);
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 256});
  const pen = canvas.getContext("2d");
  pen.font = "700 168px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.letterSpacing = "14px";
  pen.fillStyle = "#ffffff";
  pen.fillText("PJ ABSI", 512, 136);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  const cut = new THREE.ShaderMaterial({
    uniforms: {map: {value: texture}, one: venom.one, two: venom.two, beats: venom.beats},
    transparent: true, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D map; uniform vec3 one, two; uniform float beats; varying vec2 vUv;
      void main() {
        float inside = texture2D(map, vUv).a;
        float above = texture2D(map, vUv - vec2(0.004, 0.018)).a;
        float run = 0.5 + 0.5 * sin(vUv.x * 14.0 - beats * 3.14159);
        vec3 poison = mix(one, two, smoothstep(0.3, 0.8, vUv.x + 0.2 * sin(beats))) * (0.75 + run * 0.6);
        // a dark sunk panel, so the glowing letters are read at once
        float panel = step(abs(vUv.x - 0.5), 0.485) * step(abs(vUv.y - 0.5), 0.44);
        vec3 colour = mix(vec3(0.012, 0.015, 0.02), poison * 1.35 + 0.12, above * inside);
        gl_FragColor = vec4(colour, max(panel, inside));
      }`,
  });
  const name = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.625), cut);
  name.position.set(0, 1.45, 3.12);
  name.scale.setScalar(0.98);
  group.add(name);

  return group;
}
