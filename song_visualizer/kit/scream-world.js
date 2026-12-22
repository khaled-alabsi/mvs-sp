// The land of `scream`: the stone plain, which breaks into slabs that ride a wave when the earth shakes, the broken white stone under the
// colossus, the mountains whose heads the voice cuts off, dry grass that the blast lays flat, and stones that the scream lifts.
import * as THREE from "three";
import {NOISE} from "./scream-glsl.js";
import {STORM} from "./scream-sky.js";
import {clamp, smooth} from "./song.js";

export const WAVES = 8;
const RIDGES = 3;
const RIDGE_HIGH = 17;
const RIDGE_GAP = 82;
const RIDGE_SPEED = 58;

// Where the crests of the earth's wave stand, `age` seconds after it began
export const ridgeList = (age) => Array.from({length: RIDGES}, (_, k) => ({radius: 36 + ((age * RIDGE_SPEED + k * RIDGE_GAP) % (RIDGES * RIDGE_GAP)), born: age * RIDGE_SPEED + k * RIDGE_GAP > RIDGE_GAP * 0.6}));

// How high the plain stands at a place while it shakes; the same in the shader and here
const quakeHigh = (x, z, age, power) => {
  const r = Math.hypot(x, z);
  let high = 0;
  for (const {radius} of ridgeList(age)) high += Math.exp(-(((r - radius) / 15) ** 2)) - 0.34 * Math.exp(-(((r - radius + 24) / 13) ** 2));
  return power * smooth(36, 62, r) * smooth(285, 215, r) * high * RIDGE_HIGH;
};
const QUAKE_GLSL = `
  float quakeHigh(vec2 p) {
    float r = length(p), high = 0.0;
    for (int k = 0; k < ${RIDGES}; k++) {
      float radius = 36.0 + mod(quakeAge * ${RIDGE_SPEED.toFixed(1)} + float(k) * ${RIDGE_GAP.toFixed(1)}, ${(RIDGES * RIDGE_GAP).toFixed(1)});
      float one = (r - radius) / 15.0, two = (r - radius + 24.0) / 13.0;
      high += exp(-one * one) - 0.34 * exp(-two * two);
    }
    return quake * smoothstep(36.0, 62.0, r) * smoothstep(285.0, 215.0, r) * high * ${RIDGE_HIGH.toFixed(1)};
  }
`;

export function buildLandUniforms(shared) {
  return {...shared, quake: {value: 0}, quakeAge: {value: 0}, waveAge: {value: new Array(WAVES).fill(99)}, wavePower: {value: new Array(WAVES).fill(0)},
          mouthLight: {value: 0}, blast: {value: 0}, blastWay: {value: new THREE.Vector2(0, 1)}};
}

const FLAG = `
  vec2 flag(vec2 p) {      // x: how far from the border of a flagstone, y: its number
    vec2 i = floor(p), f = fract(p); float one = 8.0, two = 8.0, id = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 g = vec2(x, y); vec2 o = g + hash33(vec3(i + g, 1.0)).xy * 0.85 - f; float d = dot(o, o);
      if (d < one) { two = one; one = d; id = hash13(vec3(i + g, 5.0)); } else if (d < two) two = d;
    }
    return vec2(sqrt(two) - sqrt(one), id);
  }
`;

export function buildPlain(uniforms) {
  const geometry = new THREE.PlaneGeometry(1400, 1400, 380, 380).rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.82, metalness: 0.05, envMapIntensity: 0.3});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nuniform float quake; uniform float waveAge[${WAVES}], wavePower[${WAVES}]; varying vec3 vPlain;
        float ground(vec2 p) {
          float r = length(p);
          // while the earth shakes the slabs ride over a chasm
          float h = -22.0 * quake * smoothstep(37.0, 46.0, r) * smoothstep(262.0, 250.0, r);
          for (int i = 0; i < ${WAVES}; i++) { float d = r - 24.0 - waveAge[i] * 170.0; h += wavePower[i] * 1.6 * exp(-d * d / 36.0) * exp(-waveAge[i] * 1.6); }
          return h;
        }`)
      .replace("#include <beginnormal_vertex>", `
        vec2 here = position.xz;
        float high = ground(here);
        vec3 objectNormal = normalize(vec3(high - ground(here + vec2(2.0, 0.0)), 2.0, high - ground(here + vec2(0.0, 2.0))));`)
      .replace("#include <begin_vertex>", "vec3 transformed = vec3(position.x, high, position.z); vPlain = transformed;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float quake, mouthLight; uniform float waveAge[${WAVES}], wavePower[${WAVES}]; varying vec3 vPlain;
        ${NOISE} ${STORM} ${FLAG}
        float slabHigh, crackLine, fineLine;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 p = vPlain.xz;
        float loose = length(fwidth(p));
        vec2 bent = p + (vec2(noise3(vec3(p * 0.21, 1.0)), noise3(vec3(p * 0.21, 8.0))) - 0.5) * 3.4;
        vec2 big = flag(bent * 0.085);
        vec2 small = flag(bent * 0.34 + 7.0);
        crackLine = smoothstep(0.075, 0.012, big.x);
        fineLine = smoothstep(0.055, 0.008, small.x) * smoothstep(0.55, 0.15, loose) * smoothstep(0.4, 0.7, noise3(vec3(p * 0.07, 3.0)));
        float grain = fbm3(vec3(p * 0.55, 0.0)), wide = fbm3(vec3(p * 0.018, 2.0));
        diffuseColor.rgb = mix(vec3(0.075, 0.085, 0.11), vec3(0.19, 0.2, 0.235), big.y * 0.55 + grain * 0.5) * (0.6 + wide * 0.85);
        diffuseColor.rgb *= 1.0 - crackLine * 0.82 - fineLine * 0.55;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26, 0.24, 0.23), smoothstep(0.58, 0.8, noise3(vec3(p * 0.13, 9.0))) * grain * 0.55);
        slabHigh = smoothstep(0.0, 0.16, big.x) * 1.3 + grain * 0.9 + big.y * 0.5 - fineLine * 0.25 + noise3(vec3(p * 2.3, 4.0)) * 0.12 * smoothstep(0.3, 0.08, loose);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float wet = smoothstep(0.52, 0.66, fbm3(vec3(p * 0.03, 11.0)));
        roughnessFactor = mix(0.8, 0.16, wet * (1.0 - crackLine));
        diffuseColor.rgb *= 1.0 - wet * 0.35;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float size = dot(dx, r1);
          float high = slabHigh * (1.0 - wet * 0.8) * 0.75;
          vec3 slope = sign(size) * (dFdx(high) * r1 + dFdy(high) * r2);
          normal = normalize(abs(size) * normal - slope + normal * 1e-6);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          float r = length(p);
          vec3 tint = mix(toneA, toneB, step(0.5, hash13(vec3(floor(p * 0.02), 2.0))));
          float ring = 0.0, dust = 0.0;
          for (int i = 0; i < ${WAVES}; i++) {
            float d = r - 24.0 - waveAge[i] * 170.0;
            float fade = wavePower[i] * exp(-waveAge[i] * 1.5);
            ring += fade * exp(-d * d / 110.0);
            dust += fade * exp(-d * d / 9.0) * step(24.0, r);
          }
          totalEmissiveRadiance += tint * ring * crackLine * 4.5;
          totalEmissiveRadiance += vec3(0.6, 0.62, 0.8) * dust * 0.26 * (0.4 + noise3(vec3(p * 0.9, now)));
          float deep = smoothstep(-4.0, -20.0, vPlain.y);
          totalEmissiveRadiance += tint * deep * (0.12 + 1.5 * pow(noise3(vec3(p * 0.09, now * 0.7)), 3.0));
          totalEmissiveRadiance += toneA * mouthLight * exp(-pow(length(p - vec2(0.0, 42.0)) / 46.0, 2.0)) * 0.085;
        }`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        {
          vec3 away = vPlain - cameraPosition;
          float far = 1.0 - exp(-pow(max(0.0, length(away) - 90.0) / 520.0, 1.6));
          vec3 look = normalize(away); look.y = 0.015;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, storm(normalize(look)) * 0.6, clamp(far, 0.0, 1.0));
        }`);
  };
  material.customProgramCacheKey = () => "scream plain";
  const plain = new THREE.Mesh(geometry, material);
  plain.receiveShadow = true;
  plain.frustumCulled = false;
  return plain;
}

// A broken column of dark stone: an uneven prism with a slanted, rough top; `isLevel` keeps the top flat, where it is to be cut
function prism(random, radius, high, sides = 6, isLevel = false) {
  const geometry = new THREE.CylinderGeometry(radius * (isLevel ? 0.74 : 0.55 + random() * 0.3), radius, high, sides, 4, false);
  const p = geometry.attributes.position;
  const found = new Map();
  const lean = isLevel ? [0, 0] : [random() - 0.5, random() - 0.5];
  for (let i = 0; i < p.count; i += 1) {
    const key = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
    if (!found.has(key)) {
      const top = p.getY(i) > high / 2 - 0.01;
      const still = isLevel && Math.abs(p.getY(i)) > high / 2 - 0.01;
      found.set(key, still ? [0, 0, 0] : [(random() - 0.5) * radius * 0.34, (random() - 0.5) * (top ? high * 0.2 : high * 0.08), (random() - 0.5) * radius * 0.34]);
    }
    const [dx, dy, dz] = found.get(key);
    const top = smooth(high * 0.2, high / 2, p.getY(i));
    p.setXYZ(i, p.getX(i) + dx, p.getY(i) + dy + top * (p.getX(i) * lean[0] + p.getZ(i) * lean[1]) * 1.1, p.getZ(i) + dz);
  }
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

function buildRock(uniforms, {colour = 0x14131c, roughness = 0.42, glow = 0.0, haze = false, key}) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness, metalness: 0.08, flatShading: true, envMapIntensity: 0.5});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlace;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 placed = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          placed = instanceMatrix * placed;
        #endif
        vPlace = (modelMatrix * placed).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vPlace;\n${NOISE} ${STORM}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float grain = fbm3(vPlace * 0.45);
        float strata = smoothstep(0.35, 0.65, noise3(vec3(vPlace.x * 0.12, vPlace.y * 1.1, vPlace.z * 0.12)));
        diffuseColor.rgb *= 0.55 + grain * 0.8 + strata * 0.35;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (grain - 0.5) * 0.7, 0.15, 0.95);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float line = smoothstep(0.012, 0.0, abs(noise3(vPlace * 0.21 + 5.0) - 0.5)) * smoothstep(0.55, 0.7, noise3(vPlace * 0.07));
        totalEmissiveRadiance += mix(toneA, toneB, step(0.5, noise3(vPlace * 0.05))) * line * ${glow.toFixed(2)} * (0.4 + beat * 1.6 * loud);`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        ${haze ? `{
          vec3 away = vPlace - cameraPosition;
          float far = 1.0 - exp(-pow(max(0.0, length(away) - 180.0) / 640.0, 1.5));
          vec3 look = normalize(away); look.y = max(0.015, look.y);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, storm(normalize(look)) * 0.8, clamp(far + exp(-max(0.0, vPlace.y) / 7.0) * 0.22, 0.0, 1.0));
        }` : ""}`);
  };
  material.customProgramCacheKey = () => `scream rock ${key}`;
  return material;
}

// The broken white stone her bust stands on
export function buildPlinth(random, uniforms) {
  const group = new THREE.Group();
  const material = buildRock(uniforms, {colour: 0x84808c, roughness: 0.72, glow: 0.8, key: "plinth"});
  const add = (x, z, radius, high, sink, tilt = 0.3) => {
    const mesh = new THREE.Mesh(prism(random, radius, high, 5 + Math.floor(random() * 3)), material);
    mesh.position.set(x, high / 2 - sink, z);
    mesh.rotation.set((random() - 0.5) * tilt, random() * 6, (random() - 0.5) * tilt);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(0, -2.5, 12.5, 14, 2.5, 0.06);
  for (const x of [-13, 13]) add(x, -3, 7.5, 13, 3, 0.16);
  for (let i = 0; i < 34; i += 1) {                  // close round the middle stone, rising to the broken breast
    const turn = random() * Math.PI * 2;
    add(Math.sin(turn) * (11 + random() * 9), Math.cos(turn) * (6 + random() * 6) - 2, 2 + random() * 3, 5 + random() * 7, 2);
  }
  for (let i = 0; i < 100; i += 1) {                  // pieces that fell from her
    const turn = random() * Math.PI * 2, far = 22 + random() * random() * 24;
    add(Math.sin(turn) * far * 1.15, Math.cos(turn) * far * 0.8, 0.5 + random() * 1.7, 1 + random() * random() * 6, 0.5, 1.2);
  }
  return group;
}

// The plain as slabs with edges, which the earth's wave lifts and tips; it is seen only while the earth shakes
export function buildSlabs(random, uniforms) {
  const GAP = 14;
  const seeds = [];
  for (let i = -19; i <= 19; i += 1) for (let k = -19; k <= 19; k += 1) {
    const x = (i + (random() - 0.5) * 0.75) * GAP, z = (k + (random() - 0.5) * 0.75) * GAP;
    const r = Math.hypot(x, z);
    if (r > 30 && r < 262) seeds.push([x, z, random()]);
  }
  const position = [], cell = [], part = [];
  for (const [x, z, chance] of seeds) {
    if (Math.hypot(x, z) < 42) continue;
    let corners = [[-GAP, -GAP], [GAP, -GAP], [GAP, GAP], [-GAP, GAP]];
    for (const [ox, oz] of seeds) {
      const nx = x - ox, nz = z - oz, far = Math.hypot(nx, nz);
      if (far < 0.01 || far > GAP * 2.6) continue;
      const value = ([a, b]) => (a * nx + b * nz) / far + far / 2 - 0.3;
      const next = [];
      for (let i = 0; i < corners.length; i += 1) {
        const one = corners[i], two = corners[(i + 1) % corners.length];
        const first = value(one), second = value(two);
        if (first >= 0) next.push(one);
        if (first >= 0 !== second >= 0) {
          const share = first / (first - second);
          next.push([one[0] + (two[0] - one[0]) * share, one[1] + (two[1] - one[1]) * share]);
        }
      }
      corners = next;
    }
    if (corners.length < 3) continue;
    const deep = 7 + chance * 5;
    const push = (a, y, b, kind) => { position.push(x + a, y, z + b); cell.push(x, z, chance); part.push(kind); };
    for (let i = 0; i < corners.length; i += 1) {
      const one = corners[i], two = corners[(i + 1) % corners.length];
      push(0, 0.35, 0, 0); push(two[0], 0.35, two[1], 0); push(one[0], 0.35, one[1], 0);
      const low = 0.82;
      push(one[0], 0.35, one[1], 1); push(two[0], 0.35, two[1], 1); push(one[0] * low, -deep, one[1] * low, 2);
      push(one[0] * low, -deep, one[1] * low, 2); push(two[0], 0.35, two[1], 1); push(two[0] * low, -deep, two[1] * low, 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aCell", new THREE.Float32BufferAttribute(cell, 3));
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.75, metalness: 0.05, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 0.3});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nattribute vec3 aCell; attribute float aPart; uniform float quake, quakeAge; varying vec3 vPlain; varying float vPart, vUp;\n${QUAKE_GLSL}
        vec3 spin(vec3 v, vec3 axis, float angle) { return v * cos(angle) + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - cos(angle)); }`)
      .replace("#include <begin_vertex>", `
        vec2 middle = aCell.xy;
        float r = length(middle);
        vec2 out_ = middle / r;
        float high = quakeHigh(middle);
        float slope = (quakeHigh(middle + out_ * 4.0) - quakeHigh(middle - out_ * 4.0)) / 8.0;
        float stir = quake * clamp(abs(high) / 8.0, 0.0, 1.0);
        vec3 local = position - vec3(middle.x, 0.0, middle.y);
        // tipped by the slope of the wave under it, and each a little its own way
        local = spin(local, vec3(out_.y, 0.0, -out_.x), -atan(slope) * 0.95);
        local = spin(local, normalize(vec3(fract(aCell.z * 7.3) - 0.5, 0.02, fract(aCell.z * 13.7) - 0.5)), (aCell.z - 0.5) * 1.1 * stir);
        vec3 transformed = local + vec3(middle.x, high + aCell.z * stir * 4.0, middle.y);
        vPlain = transformed; vPart = aPart; vUp = high;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vPlain; varying float vPart, vUp;\n${NOISE} ${STORM}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float grain = fbm3(vPlain * 0.5);
        diffuseColor.rgb = vPart < 0.5 ? mix(vec3(0.11, 0.12, 0.15), vec3(0.27, 0.28, 0.32), grain) : vec3(0.075, 0.07, 0.085) * (0.6 + grain + 0.5 * smoothstep(0.4, 0.6, noise3(vec3(vPlain.x * 0.2, vPlain.y * 1.4, vPlain.z * 0.2))));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        // the fire of the chasm climbs the sides, and the top edge catches light
        float low = clamp(vPart - 1.0, 0.0, 1.0);
        totalEmissiveRadiance += mix(toneA, toneB, noise3(vPlain * 0.06)) * low * low * 1.3 * (0.6 + beat);
        totalEmissiveRadiance += toneB * smoothstep(0.93, 1.0, 1.0 - abs(vPart - 1.0)) * 0.4 * (0.5 + beat);`);
  };
  material.customProgramCacheKey = () => "scream slabs";
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

// The mountains at the rim of the plain; the blade of the voice cuts their heads off, and the cut faces glow
export function buildMountains(random, uniforms) {
  const material = buildRock(uniforms, {colour: 0x252838, roughness: 0.75, glow: 0.7, haze: true, key: "mountain"});
  const hot = new THREE.MeshBasicMaterial({color: 0xffffff, side: THREE.DoubleSide});
  const group = new THREE.Group();
  const list = [];
  for (let i = 0; i < 34; i += 1) {
    const turn = (i / 34) * Math.PI * 2 + (random() - 0.5) * 0.12;
    const far = 300 + random() * 80;
    const high = 58 + random() * random() * 62;
    const mountain = new THREE.Group(), head = new THREE.Group(), faces = [];
    mountain.position.set(Math.sin(turn) * far, 0, Math.cos(turn) * far);
    mountain.rotation.y = turn;
    const cut = 30 + random() * 5;
    for (let k = 0; k < 9; k += 1) {
      const radius = 8 + random() * 14, own = k ? high * (0.25 + random() * 0.6) : high;
      const x = k ? (random() - 0.5) * 54 : 0, z = k ? (random() - 0.5) * 24 : 0;
      const isCut = own > cut + 3;
      const low = new THREE.Mesh(prism(random, radius, isCut ? cut : own, 6, isCut), material);
      low.position.set(x, (isCut ? cut : own) / 2, z);
      mountain.add(low);
      if (!isCut) continue;
      const top = new THREE.Mesh(prism(random, radius * 0.74, own - cut, 6), material);
      top.position.set(x, cut + (own - cut) / 2, z);
      head.add(top);
      // the two faces of the cut
      const lowFace = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.73, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6), hot);
      lowFace.position.set(x, cut + 0.15, z);
      const highFace = lowFace.clone();
      highFace.position.y = cut - 0.15;
      mountain.add(lowFace);
      head.add(highFace);
      faces.push(lowFace, highFace);
    }
    mountain.add(head);
    group.add(mountain);
    list.push({turn, head, faces, side: random() < 0.5 ? -1 : 1, cut});
  }
  return {group, list, show(t, cutAt, tone) {
    // `cutAt(turn)` gives the second the blade passed the mountain, or Infinity
    hot.color.copy(tone).lerp(new THREE.Color(1, 1, 1), 0.35).multiplyScalar(2.2);
    for (const {turn, head, faces, side, cut} of list) {
      const age = t - cutAt(turn);
      const on = age > 0 && age < 30;
      for (const face of faces) face.visible = on;
      if (!on) { head.position.set(0, 0, 0); head.rotation.set(0, 0, 0); continue; }
      // it hangs a moment, then slides off along the cut and tips over
      const slide = Math.min(Math.max(0, age - 0.12), 4.5);
      const tip = Math.max(0, slide - 1.1);
      head.rotation.z = -side * tip * tip * 0.06;
      head.position.set(side * (slide * 9 + slide * slide * 2.2), -tip * tip * 3.4 - slide * 1.6 - cut * (1 - Math.cos(head.rotation.z)), 0);
    }
  }};
}

// Dry grass in tufts, pressed flat by each wave of sound and by the blast
export function buildGrass(random, uniforms) {
  const blade = [];
  for (let k = 0; k < 11; k += 1) {
    const turn = random() * Math.PI * 2, lean = 0.2 + random() * 0.8, high = 0.9 + random() * 1.5, x = Math.cos(turn), z = Math.sin(turn);
    const base = [x * 0.25, 0, z * 0.25];
    blade.push(base[0] - z * 0.07, 0, base[2] + x * 0.07, base[0] + z * 0.07, 0, base[2] - x * 0.07, base[0] + x * lean, high, base[2] + z * lean);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(blade, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({color: 0x8a826c, roughness: 0.8, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nuniform float now, quake, quakeAge, blast; uniform vec2 blastWay; uniform float waveAge[${WAVES}], wavePower[${WAVES}];\n${QUAKE_GLSL}`)
      .replace("#include <project_vertex>", `
        vec4 placed = instanceMatrix * vec4(transformed, 1.0);
        vec2 foot = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        float r = length(foot), push = 0.0;
        vec2 out_ = foot / max(r, 1.0);
        for (int i = 0; i < ${WAVES}; i++) { float d = r - 24.0 - waveAge[i] * 170.0; push += wavePower[i] * exp(-max(0.0, -d) / 45.0) * step(d, 4.0) * exp(-waveAge[i] * 2.2); }
        push += blast * smoothstep(0.55, 0.9, dot(out_, blastWay)) * 1.4;
        push = min(push, 1.0);
        placed.xz += out_ * position.y * (push * 1.9 + 0.16 * sin(now * 3.0 + foot.x * 0.3 + foot.y * 0.2) + 0.25 * push * sin(now * 23.0 + foot.x));
        placed.y -= position.y * push * 0.84;
        placed.y += quakeHigh(foot);
        vec4 mvPosition = modelViewMatrix * placed;
        gl_Position = projectionMatrix * mvPosition;`);
  };
  const COUNT = 3400;
  const mesh = new THREE.InstancedMesh(geometry, material, COUNT);
  const place = new THREE.Object3D();
  let patch = [0, 0];
  for (let i = 0; i < COUNT; i += 1) {
    if (i % 14 === 0) { const turn = random() * Math.PI * 2, far = 36 + random() ** 1.5 * 170; patch = [Math.sin(turn) * far, Math.cos(turn) * far]; }
    place.position.set(patch[0] + (random() - 0.5) * 9, -0.1, patch[1] + (random() - 0.5) * 9);
    place.rotation.y = random() * 6;
    place.scale.setScalar(0.7 + random() * 1.2);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
  }
  mesh.frustumCulled = false;
  return mesh;
}

// Stones that the scream lifts off the plain and the blast throws away from her
export function buildStones(random, uniforms, count = 340) {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const p = geometry.attributes.position, found = new Map();
  for (let i = 0; i < p.count; i += 1) {
    const key = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
    if (!found.has(key)) found.set(key, 0.45 + random() * 0.95);
    const s = found.get(key);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.7, p.getZ(i) * s);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geometry, buildRock(uniforms, {colour: 0x3a3a48, roughness: 0.7, glow: 1.2, key: "stone"}), count);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const list = Array.from({length: count}, (_, i) => {
    const isThrown = i < count * 0.45;
    const turn = isThrown ? (random() - 0.5) * 1.1 : (random() - 0.5) * 3.4 * (random() < 0.7 ? 0.6 : 1.8), far = 34 + random() * 110;
    return {isThrown, turn, far, size: 0.22 + random() ** 3 * (isThrown ? 1.5 : 2.2), high: 3 + random() ** 2 * 30, late: random(), spin: random() * 6};
  });
  const place = new THREE.Object3D();
  return {mesh, show(t, {lift, blast, beat, lens, way}) {
    list.forEach(({isThrown, turn, far, size, high, late, spin}, i) => {
      const up = clamp(lift * 1.5 - late * 0.5);
      let out = far, y = size * 0.4, scale = size * (up > 0.02 ? 1 : 0.6), angle = turn, roll = t * 0.6 * up;
      if (isThrown) {
        // the blast rolls them along the ground away from her, over and over
        const run = (t * (0.5 + late * 0.6) + late * 7) % 1;
        out = 30 + run * 170;
        angle = way + turn * 0.6;
        y += Math.abs(Math.sin(run * (9 + late * 8))) * high * 0.45 * blast * (1 - run * 0.5);
        scale = size * smooth(0.02, 0.35, blast) * smooth(1, 0.8, run);
        roll = run * 30;
      } else {
        out = far * (1 + up * 0.08);
        y += up * (1 + beat * 0.2) * high * (0.6 + 0.4 * Math.sin(t * 0.9 + spin)) + beat * up * 3 * Math.exp(-far / 90);
      }
      place.position.set(Math.sin(angle) * out, y, Math.cos(angle) * out);
      place.rotation.set(spin + roll, spin * 2 + t * 0.4 * up, roll * 0.5);
      // none hangs right before the lens
      place.scale.setScalar(Math.max(0.0001, scale * smooth(16, 40, place.position.distanceTo(lens))));
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }};
}

export {quakeHigh};
