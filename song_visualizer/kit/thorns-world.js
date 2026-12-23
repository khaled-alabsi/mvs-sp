// The valley: the sky with its moods, black mountains with snow in their gullies, snow, the frozen lake, pines, and the old stone of PJ ABSI.
import * as THREE from "three";
import {NOISE_GLSL} from "./thorns-body.js";
import {clamp, mix, smooth} from "./song.js";

export const MOON_WAY = new THREE.Vector3(0.12, 0.3, -1).normalize();

// The colours of each mood: sky above, sky at the hills, what moves in the sky, its strength for curtains, fire and storm, and the lights
export const MOODS = {
  night: {top: 0x02040c, low: 0x1a2c46, glow: 0x3a70a8, aurora: 0.1, fire: 0, storm: 0, fog: 0x141c2a, key: 0xd0dcf0, keyPower: 2.4, rim: 0x5a86d8, sky: 0x56627a, ground: 0x101216},
  red: {top: 0x070313, low: 0x2a1030, glow: 0xff1c3c, aurora: 0.9, fire: 0, storm: 0, fog: 0x1c1420, key: 0xc4cce0, keyPower: 2.0, rim: 0xff2a48, sky: 0x565870, ground: 0x121014},
  fire: {top: 0x0b0408, low: 0x6a1c0a, glow: 0xff6a1a, aurora: 0, fire: 1, storm: 0, fog: 0x261412, key: 0xc8d0e4, keyPower: 1.6, rim: 0xff7a30, sky: 0x54566a, ground: 0x121012},
  blizzard: {top: 0x141c28, low: 0x55697f, glow: 0xb8d0e8, aurora: 0, fire: 0, storm: 1, fog: 0x3c4654, key: 0xe4ecf8, keyPower: 2.0, rim: 0x9cc4ee, sky: 0x808a9a, ground: 0x181a20},
  green: {top: 0x02070c, low: 0x0c2a30, glow: 0x20e0a0, aurora: 0.8, fire: 0, storm: 0, fog: 0x101c20, key: 0xccd8e4, keyPower: 2.2, rim: 0x2ac8b0, sky: 0x525e6c, ground: 0x0c1012},
  dawn: {top: 0x101c3a, low: 0x8c7468, glow: 0xffd9a0, aurora: 0, fire: 0, storm: 0, fog: 0x413e4c, key: 0xffdcb0, keyPower: 2.1, rim: 0x8ca4ff, sky: 0x747c94, ground: 0x18161a},
};

export function buildSky() {
  const uniforms = {uTop: {value: new THREE.Color()}, uLow: {value: new THREE.Color()}, uGlow: {value: new THREE.Color()}, uAurora: {value: 0}, uFire: {value: 0},
                    uStorm: {value: 0}, uTime: {value: 0}, uBeat: {value: 0}, uMoon: {value: MOON_WAY}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uTop, uLow, uGlow, uMoon; uniform float uAurora, uFire, uStorm, uTime, uBeat; varying vec3 vWay;${NOISE_GLSL}
      void main() {
        vec3 way = normalize(vWay);
        float high = max(way.y, 0.0);
        vec3 colour = mix(uLow, uTop, pow(smoothstep(0.0, 0.55, high), 0.7));
        float turn = atan(way.x, -way.z);
        // stars
        vec3 cell = floor(way * 190.0);
        float star = step(0.9965, hash13(cell)) * smoothstep(0.5, 0.0, length(fract(way * 190.0) - 0.5));
        colour += vec3(0.8, 0.9, 1.0) * star * smoothstep(0.08, 0.3, high) * (1.0 - uStorm) * (1.0 - uFire * 0.8);
        // the moon with its seas, and its halo
        float near = dot(way, uMoon);
        float disc = smoothstep(0.99805, 0.99825, near);
        float seas = fbm3(way * 70.0);
        vec3 moon = mix(vec3(1.0, 0.98, 0.93), vec3(0.42, 0.47, 0.6), smoothstep(0.38, 0.66, seas)) * (0.75 + 0.3 * smoothstep(0.998, 0.99995, near));
        colour = mix(colour, mix(moon, moon * vec3(1.0, 0.6, 0.35), uFire), disc * (1.0 - uStorm * 0.55));
        colour += mix(uGlow, vec3(0.7, 0.8, 1.0), 0.5) * (pow(max(near, 0.0), 260.0) * 0.28 + pow(max(near, 0.0), 30.0) * 0.08) * (1.0 - disc);
        // the northern lights: three thin folded veils of fine rays with soft feet; the stars stay seen through them
        if (uAurora > 0.0) {
          for (int sheet = 0; sheet < 3; sheet += 1) {
            float s = float(sheet);
            float fold = turn + (noise3(vec3(turn * 3.1, uTime * 0.09, s * 5.0)) - 0.5) * 0.9 + (noise3(vec3(turn * 9.0, uTime * 0.21, 2.0 + s)) - 0.5) * 0.22;
            float foot = 0.09 + s * 0.11 + (noise3(vec3(fold * 2.4 + s * 9.0, uTime * 0.1, s)) - 0.5) * 0.3 + (noise3(vec3(fold * 7.0, uTime * 0.2, 4.0 + s)) - 0.5) * 0.08;
            float up = high - foot;
            float veil = smoothstep(-0.05, 0.07, up) * exp(-max(up, 0.0) * (10.0 - s * 2.0));
            float rays = pow(noise3(vec3(fold * 46.0 + up * 7.0 + s * 3.0, up * 9.0, uTime * 0.45)), 3.0) * 1.7 + pow(noise3(vec3(fold * 120.0 - up * 11.0, up * 16.0, uTime * 0.8)), 3.0) * 0.6 + 0.12;
            float part = smoothstep(0.4, 0.72, noise3(vec3(fold * 2.3, uTime * 0.14, 8.0 + s * 3.0)));
            colour += mix(uGlow, uGlow.gbr * 0.3 + uGlow * 0.55, clamp(up * 4.0, 0.0, 1.0)) * veil * (rays * 0.55 + 0.24) * part * uAurora * (0.6 + uBeat * 0.3);
          }
        }
        // clouds lit from below by fire, or torn by the storm
        float heavy = max(uFire, uStorm);
        vec2 roof = way.xz / (way.y + 0.14);
        float cloud = fbm3(vec3(roof * 1.3 + vec2(uTime * (0.05 + uStorm * 0.55), 0.0), uTime * 0.04));
        cloud = smoothstep(0.42, 0.75, cloud);
        vec3 lit = mix(uTop * 0.6, uGlow * 0.62, smoothstep(0.45, 0.02, high));
        colour = mix(colour, mix(lit, uLow * 1.25, uStorm), cloud * heavy * smoothstep(0.0, 0.08, high) * 0.85);
        float thin = smoothstep(0.55, 0.8, fbm3(vec3(roof * vec2(0.6, 2.2) + vec2(uTime * 0.02, 0.0), 3.0)));
        colour = mix(colour, uLow * 1.5, thin * 0.4 * (1.0 - heavy) * smoothstep(0.02, 0.2, high));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), material);
  dome.frustumCulled = false;
  dome.renderOrder = -10;

  return {dome, uniforms};
}

const hash = (x, y) => {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
};
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y);
  const u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
const ridge = (x, y) => [1, 2.1, 4.3, 8.7].reduce((sum, many, number) => sum + (1 - Math.abs(noise(x * many, y * many) * 2 - 1)) ** 2 / 2 ** number, 0) / 1.6;

// Two rings of crags: large clean ridges of black rock with snow on them, softer the farther, mist at their feet, and a saddle under the moon
function buildRange(mist, {near, deep, high, shift, soft}) {
  const round = 720, rows = 56;
  const moonTurn = Math.atan2(MOON_WAY.z, MOON_WAY.x);
  const position = [], index = [];
  for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= round; i += 1) {
    const turn = ((i % round) / round) * Math.PI * 2;
    const share = j / rows;
    const x = Math.cos(turn), z = Math.sin(turn);
    const rock = ridge(x * 3.4 + shift, z * 3.4 + share * 1.8);
    const fine = ridge(x * 9 + share * 3, z * 9 - share * 3);
    const peak = 0.3 + 1.15 * ridge(x * 1.6 + shift * 3, z * 1.6);
    const rise = Math.sin(Math.PI * Math.min(1, share * 0.82)) ** 1.6;
    const far = near + share * deep + (ridge(x * 12 + share * 5, z * 12) - 0.5) * 7;
    const off = Math.atan2(Math.sin(turn - moonTurn), Math.cos(turn - moonTurn));
    const saddle = 1 - 0.76 * Math.exp(-off * off * 14);
    position.push(x * far, rise * high * peak * (0.3 + rock * 0.95 + fine * 0.14) * saddle - 0.5, z * far);
  }
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < round; i += 1) {
    const at = j * (round + 1) + i;
    index.push(at, at + 1, at + round + 1, at + 1, at + round + 2, at + round + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.9, metalness: 0, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mist);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlace, vSlope;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = position; vSlope = normal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vPlace, vSlope; uniform vec3 uMist;${NOISE_GLSL}
        float crag(vec3 p) { return fbm3(p * vec3(0.55, 0.22, 0.55)) * 1.7 + noise3(p * 2.1) * 0.35; }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float lie = abs(normalize(vSlope).y) + (fbm3(vPlace * vec3(0.09, 0.04, 0.09)) - 0.5) * 0.55 + vPlace.y * 0.0035;
        float snow = smoothstep(0.6, 0.72, lie);
        diffuseColor.rgb = mix(vec3(0.01, 0.012, 0.018), vec3(0.42, 0.46, 0.54), snow);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float base = crag(vPlace);
        vec3 bend = vec3(crag(vPlace + vec3(0.3, 0.0, 0.0)) - base, crag(vPlace + vec3(0.0, 0.3, 0.0)) - base, crag(vPlace + vec3(0.0, 0.0, 0.3)) - base) / 0.3;
        normal = normalize(normal - (viewMatrix * vec4(bend * 0.2, 0.0)).xyz);`)
      .replace("#include <fog_fragment>", `#include <fog_fragment>
        float low = exp(-max(vPlace.y, 0.0) / (${(high * 0.4).toFixed(1)} + noise3(vPlace * 0.04) * 5.0));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uMist, max(low * 0.9, ${soft.toFixed(2)}));`);
  };
  material.customProgramCacheKey = () => `range${high}`;

  return new THREE.Mesh(geometry, material);
}

export const groundAt = (x, z) => {
  const far = Math.hypot(x, z);
  return (noise(x * 0.09, z * 0.09) * 1.8 + noise(x * 0.27, z * 0.27) * 0.55) * smooth(20, 34, far) + smooth(15.2, 16.8, far) * smooth(21, 18, far) * (0.25 + noise(x * 0.8, z * 0.8) * 0.45);
};

// Where the stags have walked: trails of split hoof marks that circle the lake and run off to the hills, over 64 units of snow
function paintTracks(random) {
  const size = 2048;
  const canvas = Object.assign(document.createElement("canvas"), {width: size, height: size});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, size, size);
  const unit = size / 64;
  pen.shadowColor = "#fff";
  pen.shadowBlur = 9;
  pen.fillStyle = "#fff";
  const hoof = (x, z, way) => {
    for (const half of [-1, 1]) {
      pen.beginPath();
      pen.ellipse(size / 2 + (x - Math.sin(way) * half * 0.19) * unit, size / 2 + (z + Math.cos(way) * half * 0.19) * unit, 0.42 * unit, 0.15 * unit, way, 0, Math.PI * 2);
      pen.fill();
    }
  };
  for (let trail = 0; trail < 14; trail += 1) {
    let turn = random() * Math.PI * 2;
    const far = 7 + random() * 12;
    let [x, z] = [Math.cos(turn) * far, Math.sin(turn) * far];
    let way = turn + (trail % 3 ? Math.PI / 2 : (random() - 0.5));
    for (let step = 0; step < 26; step += 1) {
      way += (random() - 0.5) * 0.25 + (trail % 3 ? 1.5 / far : 0);
      x += Math.cos(way) * 1.5;
      z += Math.sin(way) * 1.5;
      const side = step % 2 ? 1 : -1;
      hoof(x - Math.sin(way) * side * 0.7 + random() * 0.2, z + Math.cos(way) * side * 0.7 + random() * 0.2, way);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;

  return texture;
}

function buildSnow(random) {
  const geometry = new THREE.PlaneGeometry(420, 420, 340, 340).rotateX(-Math.PI / 2);
  const spot = geometry.attributes.position;
  for (let number = 0; number < spot.count; number += 1) spot.setY(number, groundAt(spot.getX(number), spot.getZ(number)) - (Math.hypot(spot.getX(number), spot.getZ(number)) < 15 ? 0.15 : 0));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({color: 0x848b96, roughness: 0.86, metalness: 0});
  const tracks = {value: paintTracks(random)};
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTracks = tracks;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlace;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = position;");
    // drifts with long crests, fine wind ripples across them, the hoof tracks pressed in, and glitter
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vPlace; uniform sampler2D uTracks;${NOISE_GLSL}
        float drift(vec3 p) {
          float crest = noise3(vec3(p.x * 0.09, 0.0, p.z * 0.26));
          float ripple = sin(p.z * 5.2 + p.x * 1.3 + noise3(p * 0.6) * 9.0 + noise3(p * 1.9) * 3.0);
          return crest * crest * 2.2 + ripple * ripple * 0.022 * smoothstep(0.42, 0.72, noise3(p * 0.19)) +noise3(p * 2.3) * 0.07 - texture2D(uTracks, p.xz / 64.0 + 0.5).r * 0.34;
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float track = texture2D(uTracks, vPlace.xz / 64.0 + 0.5).r;
        diffuseColor.rgb *= (0.84 + 0.28 * noise3(vPlace * 0.21)) * (1.0 - track * 0.42);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float base = drift(vPlace);
        vec3 bend = vec3(drift(vPlace + vec3(0.09, 0.0, 0.0)) - base, 0.0, drift(vPlace + vec3(0.0, 0.0, 0.09)) - base) / 0.09;
        normal = normalize(normal - (viewMatrix * vec4(bend * 1.1, 0.0)).xyz);`)
      // the snow takes little of the sky's colour, so it stays grey and only the side light tints it
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
        iblIrradiance = vec3(dot(iblIrradiance, vec3(0.3, 0.55, 0.15))) * 0.5;
        radiance *= 0.1;`)
      // most of a light's colour is taken out again, so a red or green side light tints the drifts and never stains them
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, vec3(dot(reflectedLight.directDiffuse, vec3(0.3, 0.55, 0.15))), 0.7);
        reflectedLight.directSpecular *= 0.4;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        vec3 grain = floor(vPlace * 24.0);
        float spark = step(0.996, hash13(grain)) * pow(0.5 + 0.5 * sin(hash13(grain.zxy) * 90.0 + dot(normalize(vViewPosition), vec3(37.0, 53.0, 29.0))), 6.0);
        totalEmissiveRadiance += vec3(0.75, 0.82, 1.0) * spark * smoothstep(70.0, 18.0, length(vViewPosition)) * 0.8;`);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;

  return mesh;
}

// The lake's ice: cracks painted once; on each beat of the heart a ring of red light runs out through them
function buildLake(random) {
  const size = 2048;
  const canvas = Object.assign(document.createElement("canvas"), {width: size, height: size});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, size, size);
  pen.strokeStyle = "#fff";
  pen.lineCap = "round";
  const crack = (x, y, turn, long, wide) => {
    for (let step = 0; step < long; step += 1) {
      turn += (random() - 0.5) * 0.75;
      const [nx, ny] = [x + Math.cos(turn) * 26, y + Math.sin(turn) * 26];
      pen.lineWidth = wide * (1 - step / long) + 0.7;
      pen.beginPath(); pen.moveTo(x, y); pen.lineTo(nx, ny); pen.stroke();
      [x, y] = [nx, ny];
      if (wide > 2.5 && random() < 0.16) crack(x, y, turn + (random() < 0.5 ? 1 : -1) * (0.6 + random() * 0.7), Math.floor((long - step) * 0.6), wide * 0.55);
    }
  };
  for (let number = 0; number < 13; number += 1) {
    const turn = (number / 13) * Math.PI * 2 + random() * 0.3;
    crack(size / 2 + Math.cos(turn) * 100, size / 2 + Math.sin(turn) * 100, turn, 34, 9);
  }
  for (let ring = 0; ring < 2; ring += 1) {
    for (let number = 0; number < 30; number += 1) {
      const turn = random() * Math.PI * 2;
      const far = 180 + ring * 330 + random() * 120;
      crack(size / 2 + Math.cos(turn) * far, size / 2 + Math.sin(turn) * far, turn + Math.PI / 2, 6 + Math.floor(random() * 6), 2.4);
    }
  }
  const cracks = new THREE.CanvasTexture(canvas);
  cracks.anisotropy = 8;
  const uniforms = {uCracks: {value: cracks}, uFront: {value: [0, 0, 0]}, uPower: {value: [0, 0, 0]}, uTint: {value: new THREE.Color(0xff1430)}, uBase: {value: 0.15}};
  const material = new THREE.MeshStandardMaterial({color: 0x173458, roughness: 0.46, metalness: 0.3});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlace;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vPlace; uniform sampler2D uCracks; uniform float uFront[3], uPower[3], uBase; uniform vec3 uTint;${NOISE_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float far = length(vPlace.xz);
        float line = texture2D(uCracks, vPlace.xz / 34.0 + 0.5).r;
        float frost = smoothstep(0.3, 0.9, fbm3(vPlace * 0.45) + smoothstep(8.0, 16.0, far) * 0.38);
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.6 + noise3(vPlace * 0.22) * 1.1), vec3(0.15, 0.2, 0.3), frost);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.33, 0.46), line * 0.6);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.75, frost);")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.2;")       // no coloured blot of a lamp on the ice
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float wave = uBase * exp(-far * 0.11);
        for (int number = 0; number < 3; number += 1) { float away = (far - uFront[number]) * 0.55; wave += uPower[number] * exp(-away * away); }
        float deep = texture2D(uCracks, vPlace.xz / 27.0 + 0.53).r;
        totalEmissiveRadiance += uTint * (line * wave * 3.4 + deep * wave * 0.35 + wave * exp(-far * 0.25) * 0.28);`);
  };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(16, 96).rotateX(-Math.PI / 2).translate(0, 0.02, 0), material);
  mesh.receiveShadow = true;

  return {mesh, uniforms, cracks};
}

// Whole pines that reach no higher than the stags' knees; those between the lens and the middle bow out of the way
function buildPines(random, eyeSpot, count = 1500) {
  const position = [], colour = [];
  const layers = 9;
  for (let layer = 0; layer < layers; layer += 1) {
    const share = layer / layers;
    const y = 0.14 + share * 0.82;
    const wide = 0.3 * (1 - share) + 0.04;
    const points = 22;
    const reach = Array.from({length: points}, (_, number) => wide * (number % 2 ? 0.45 + random() * 0.25 : 0.9 + random() * 0.5));
    const droop = Array.from({length: points}, (_, number) => y - 0.03 - (number % 2 ? 0 : random() * 0.07));
    for (let number = 0; number < points; number += 1) {
      const one = (number / points) * Math.PI * 2 + layer;
      const two = ((number + 1) / points) * Math.PI * 2 + layer;
      const after = (number + 1) % points;
      position.push(0, y + 0.17, 0, Math.cos(two) * reach[after], droop[after], Math.sin(two) * reach[after], Math.cos(one) * reach[number], droop[number], Math.sin(one) * reach[number]);
      const snow = 0.06 + random() * 0.14;
      colour.push(snow, snow * 1.25, snow * 1.6, 0.008, 0.018, 0.022, 0.03 + snow * 0.4, 0.04 + snow * 0.5, 0.05 + snow * 0.7);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, flatShading: true});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEye = eyeSpot;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uEye;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec2 foot = instanceMatrix[3].xz;
        float toward = dot(normalize(foot), normalize(uEye.xz + vec2(0.001)));
        float between = max(smoothstep(0.8, 0.94, toward) * step(length(foot), length(uEye.xz) + 4.0), smoothstep(16.0, 7.0, distance(foot, uEye.xz)));
        transformed *= 1.0 - between;`);
  };
  material.customProgramCacheKey = () => "pine";
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const place = new THREE.Object3D();
  let made = 0;
  while (made < count) {
    const turn = random() * Math.PI * 2;
    const far = 21 + random() ** 1.4 * 92;
    const [x, z] = [Math.cos(turn) * far, Math.sin(turn) * far];
    const clump = noise(x * 0.09 + 40, z * 0.09 + 40);
    if (random() > (clump - 0.38) * 3) continue;
    place.position.set(x, groundAt(x, z) - 0.1, z);
    place.scale.setScalar(1.3 + random() * 2.2);
    place.rotation.y = random() * 6;
    place.updateMatrix();
    mesh.setMatrixAt(made, place.matrix);
    made += 1;
  }

  return mesh;
}

// An old weathered stone at the shore with the name cut into it
function buildStone(random) {
  const shape = new THREE.Shape();
  const outline = [[-1.5, 0], [-1.62, 1.6], [-1.42, 2.9], [-1.05, 3.5], [-0.35, 3.95], [0.35, 3.72], [1.1, 3.85], [1.45, 3.1], [1.35, 2.2], [1.7, 1.1], [1.55, 0]];
  outline.forEach(([x, y], number) => (number ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: 0.7, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.22, bevelSegments: 2, steps: 3});
  const spot = geometry.attributes.position;
  for (let number = 0; number < spot.count; number += 1) {
    const [x, y, z] = [spot.getX(number), spot.getY(number), spot.getZ(number)];
    const rough = noise(x * 3.1 + z * 2, y * 3.1) - 0.5;
    spot.setXYZ(number, x + rough * 0.16, y + rough * 0.12, z + (noise(x * 2.2, y * 2.2 + z) - 0.5) * 0.14);
  }
  geometry.computeVertexNormals();
  const group = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({color: 0x4c5260, roughness: 0.92, flatShading: true});
  // grain, lichen and cracks, and snow where the stone lies flat
  rock.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlace, vSlope;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = position; vSlope = normal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vPlace, vSlope;${NOISE_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float grain = fbm3(vPlace * 3.0);
        diffuseColor.rgb *= 0.35 + grain * 1.25;
        float seam = 1.0 - smoothstep(0.0, 0.035, abs(noise3(vPlace * vec3(1.3, 0.7, 1.3) + grain) - 0.5));
        diffuseColor.rgb *= 1.0 - seam * 0.3;
        float snow = smoothstep(0.42, 0.62, vSlope.y + (fbm3(vPlace * 2.0) - 0.5) * 1.1);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.64, 0.82), snow);`);
  };
  rock.customProgramCacheKey = () => "stone";
  const stone = new THREE.Mesh(geometry, rock);
  stone.castShadow = true;
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 512});
  const pen = canvas.getContext("2d");
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "bold 190px Georgia, 'Times New Roman', serif";
  pen.shadowColor = "#ff2038";
  pen.shadowBlur = 26;
  pen.fillStyle = "#ff5a62";
  pen.fillText("PJ ABSI", 512, 240);
  pen.shadowBlur = 0;
  pen.fillStyle = "#ffc0b8";
  pen.fillText("PJ ABSI", 514, 243);
  // a thorn twig under the name
  pen.strokeStyle = "#c01830";
  pen.lineWidth = 9;
  pen.beginPath(); pen.moveTo(190, 370); pen.bezierCurveTo(380, 420, 620, 330, 840, 380); pen.stroke();
  for (let x = 230; x < 830; x += 62) {
    const y = 375 + Math.sin(x * 0.012) * 18;
    pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 24, y - 34 + (x % 124 ? 0 : 68)); pen.stroke();
  }
  for (let number = 0; number < 900; number += 1) pen.clearRect(random() * 1024, random() * 512, 2 + random() * 7, 2 + random() * 3);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const words = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 1.38), new THREE.MeshBasicMaterial({map: texture, transparent: true, depthWrite: false, color: new THREE.Color(1.25, 1.25, 1.25)}));
  words.position.set(0, 2.15, 1.04);
  group.add(stone, words);
  for (let number = 0; number < 14; number += 1) {
    const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25 + random() * 0.55, 0), rock);
    lump.position.set((random() - 0.5) * 4.6, 0.1, (random() - 0.3) * 1.8 - 0.2);
    lump.rotation.set(random() * 6, random() * 6, random() * 6);
    group.add(lump);
  }

  return {group, words};
}

export function buildWorld(random) {
  const group = new THREE.Group();
  const sky = buildSky();
  const lake = buildLake(random);
  const stone = buildStone(random);
  const mist = {uMist: {value: new THREE.Color()}};
  const eyeSpot = {value: new THREE.Vector3(0, 0, 60)};
  const ranges = [buildRange(mist, {near: 118, deep: 80, high: 25, shift: 3.7, soft: 0.04}), buildRange(mist, {near: 195, deep: 130, high: 62, shift: 11.3, soft: 0.32})];
  group.add(sky.dome, lake.mesh, buildSnow(random), ...ranges, buildPines(random, eyeSpot), stone.group);
  // Snow in the air: more and faster in the blizzard
  const count = 3200;
  const list = new Float32Array(count * 3);
  for (let number = 0; number < count; number += 1) list.set([(random() - 0.5) * 90, random() * 40, (random() - 0.5) * 90], number * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  const flakeUniforms = {uTime: {value: 0}, uStorm: {value: 0}, uHigh: {value: 1080}};
  const flakes = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: flakeUniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime, uStorm, uHigh; varying float vShine;
      void main() {
        float own = fract(position.x * 13.17 + position.z * 7.31);
        vec3 p = position;
        p.y = mod(position.y - uTime * (1.2 + own * 1.4), 40.0);
        p.x = mod(position.x + uTime * (0.6 + uStorm * (16.0 + own * 8.0)) + sin(uTime * 0.8 + own * 30.0) * 0.8 + 45.0, 90.0) - 45.0;
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * seen;
        vShine = (0.3 + own * 0.5 + uStorm * 0.2) * smoothstep(3.0, 9.0, -seen.z) * step(own, 0.35 + uStorm);
        gl_PointSize = clamp((0.07 + own * 0.09) * uHigh / -seen.z, 0.0, 14.0);
      }`,
    fragmentShader: "varying float vShine; void main() { float d = clamp(1.0 - length(gl_PointCoord - 0.5) * 2.0, 0.0, 1.0); gl_FragColor = vec4(0.72, 0.8, 0.95, d * vShine); }",
  }));
  flakes.frustumCulled = false;
  group.add(flakes);

  return {group, sky, lake, stone, flakes: flakeUniforms, mist: mist.uMist.value, eyeSpot: eyeSpot.value};
}
