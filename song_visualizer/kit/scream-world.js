// The land of `scream`: the stone plain that can wave like a drum skin, the slabs that rise from it, the broken columns under the colossus,
// the mountains that the voice cuts, dry grass that the sound flattens, and stones that the scream lifts.
import * as THREE from "three";
import {NOISE} from "./scream-glsl.js";
import {STORM} from "./scream-sky.js";
import {clamp, smooth} from "./song.js";

export const WAVES = 8;
const PINK = "vec3(1.0, 0.07, 0.42)";

// How high the plain stands at a place while it shakes; the same in the shader and here
const quakeHigh = (x, z, age, power) => {
  const r = Math.hypot(x, z);
  const front = smooth(0, 1, (age * 95 - r + 40) / 40);
  return power * front * smooth(36, 66, r) * smooth(330, 200, r) * (Math.sin(r * 0.085 - age * 7.5) * 5.2 + Math.sin(x * 0.05 + age * 5) * Math.sin(z * 0.06 - age * 4) * 2.6);
};
const QUAKE_GLSL = `
  float quakeHigh(vec2 p) {
    float r = length(p);
    float front = smoothstep(0.0, 1.0, (quakeAge * 95.0 - r + 40.0) / 40.0);
    return quake * front * smoothstep(36.0, 66.0, r) * smoothstep(330.0, 200.0, r) * (sin(r * 0.085 - quakeAge * 7.5) * 5.2 + sin(p.x * 0.05 + quakeAge * 5.0) * sin(p.y * 0.06 - quakeAge * 4.0) * 2.6);
  }
`;

export function buildLandUniforms(shared) {
  return {...shared, quake: {value: 0}, quakeAge: {value: 0}, waveAge: {value: new Array(WAVES).fill(99)}, wavePower: {value: new Array(WAVES).fill(0)},
          split: {value: 0}, mouthLight: {value: 0}};
}

export function buildPlain(uniforms) {
  const geometry = new THREE.PlaneGeometry(1400, 1400, 380, 380).rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.82, metalness: 0.05, envMapIntensity: 0.3});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nuniform float quake, quakeAge; uniform float waveAge[${WAVES}], wavePower[${WAVES}]; varying vec3 vPlain;\n${QUAKE_GLSL}
        float ground(vec2 p) {
          float r = length(p);
          float h = quakeHigh(p);
          for (int i = 0; i < ${WAVES}; i++) { float d = r - 24.0 - waveAge[i] * 170.0; h += wavePower[i] * 1.6 * exp(-d * d / 36.0) * exp(-waveAge[i] * 1.6); }
          return h;
        }`)
      .replace("#include <beginnormal_vertex>", `
        vec2 here = position.xz;
        float high = ground(here);
        vec3 objectNormal = normalize(vec3(high - ground(here + vec2(2.0, 0.0)), 2.0, high - ground(here + vec2(0.0, 2.0))));`)
      .replace("#include <begin_vertex>", "vec3 transformed = vec3(position.x, high, position.z); vPlain = transformed;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float quake, split, mouthLight; uniform float waveAge[${WAVES}], wavePower[${WAVES}]; varying vec3 vPlain;
        ${NOISE} ${STORM}
        vec2 flag(vec2 p) {      // x: how far from the border of a flagstone, y: its number
          vec2 i = floor(p), f = fract(p); float one = 8.0, two = 8.0, id = 0.0;
          for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
            vec2 g = vec2(x, y); vec2 o = g + hash33(vec3(i + g, 1.0)).xy * 0.85 - f; float d = dot(o, o);
            if (d < one) { two = one; one = d; id = hash13(vec3(i + g, 5.0)); } else if (d < two) two = d;
          }
          return vec2(sqrt(two) - sqrt(one), id);
        }
        float slabHigh, crackLine, fineLine, stoneId;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 p = vPlain.xz;
        float loose = length(fwidth(p));
        vec2 bent = p + (vec2(noise3(vec3(p * 0.21, 1.0)), noise3(vec3(p * 0.21, 8.0))) - 0.5) * 3.4;
        vec2 big = flag(bent * 0.085);
        vec2 small = flag(bent * 0.34 + 7.0);
        stoneId = big.y;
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
          vec3 tint = mix(${PINK}, vec3(1.0, 0.68, 0.02), step(0.5, hash13(vec3(floor(p * 0.02), 2.0))));
          float ring = 0.0, dust = 0.0;
          for (int i = 0; i < ${WAVES}; i++) {
            float d = r - 24.0 - waveAge[i] * 170.0;
            float fade = wavePower[i] * exp(-waveAge[i] * 1.5);
            ring += fade * exp(-d * d / 110.0);
            dust += fade * exp(-d * d / 9.0) * step(24.0, r);
          }
          totalEmissiveRadiance += tint * ring * crackLine * 4.5;
          totalEmissiveRadiance += vec3(0.6, 0.62, 0.8) * dust * 0.26 * (0.4 + noise3(vec3(p * 0.9, now)));
          float open = split * smoothstep(240.0, 30.0, r) * smoothstep(0.35, 0.6, noise3(vec3(p * 0.028, 21.0)) + split * 0.18);
          totalEmissiveRadiance += tint * open * (crackLine * 1.7 * smoothstep(0.3, 0.6, noise3(vec3(p * 0.05, 31.0))) + smoothstep(0.22, 0.02, big.x) * 0.07);
          totalEmissiveRadiance += ${PINK} * mouthLight * exp(-pow(length(p - vec2(0.0, 42.0)) / 46.0, 2.0)) * 0.085;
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

// A broken column of dark stone: an uneven prism with a slanted, rough top
function prism(random, radius, high, sides = 6) {
  const geometry = new THREE.CylinderGeometry(radius * (0.55 + random() * 0.3), radius, high, sides, 4, false);
  const p = geometry.attributes.position;
  const found = new Map();
  const lean = [random() - 0.5, random() - 0.5];
  for (let i = 0; i < p.count; i += 1) {
    const key = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
    if (!found.has(key)) {
      const top = p.getY(i) > high / 2 - 0.01;
      found.set(key, [(random() - 0.5) * radius * 0.34, (random() - 0.5) * (top ? high * 0.2 : high * 0.08), (random() - 0.5) * radius * 0.34]);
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
  const material = new THREE.MeshStandardMaterial({color: colour, roughness, metalness: 0.15, flatShading: true});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt, vPlace;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vAt = position;
        vec4 placed = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          placed = instanceMatrix * placed;
        #endif
        vPlace = (modelMatrix * placed).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vAt, vPlace;\n${NOISE} ${STORM}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float grain = fbm3(vPlace * 0.45);
        float strata = smoothstep(0.35, 0.65, noise3(vec3(vPlace.x * 0.12, vPlace.y * 1.1, vPlace.z * 0.12)));
        diffuseColor.rgb *= 0.55 + grain * 0.8 + strata * 0.35;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (grain - 0.5) * 0.7, 0.15, 0.95);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float line = smoothstep(0.012, 0.0, abs(noise3(vPlace * 0.21 + 5.0) - 0.5)) * smoothstep(0.55, 0.7, noise3(vPlace * 0.07));
        totalEmissiveRadiance += mix(${PINK}, vec3(1.0, 0.68, 0.02), step(0.5, noise3(vPlace * 0.05))) * line * ${glow.toFixed(2)} * (0.4 + beat * 1.6 * loud);`)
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

// The columns the colossus stands on
export function buildPlinth(random, uniforms) {
  const group = new THREE.Group();
  const material = buildRock(uniforms, {glow: 1.6, key: "plinth"});
  const add = (x, z, radius, high, sink) => {
    const mesh = new THREE.Mesh(prism(random, radius, high, 5 + Math.floor(random() * 3)), material);
    mesh.position.set(x, high / 2 - sink, z);
    mesh.rotation.set((random() - 0.5) * 0.3, random() * 6, (random() - 0.5) * 0.3);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  for (let i = 0; i < 46; i += 1) {                  // close under the breast and shoulders
    const x = (random() - 0.5) * 64, z = (random() - 0.5) * 24 - 3;
    add(x, z, 3 + random() * 3.6, 6 + random() * 8 * (1 - Math.abs(x) / 50), 3);
  }
  for (let i = 0; i < 90; i += 1) {                  // shards round the foot
    const turn = random() * Math.PI * 2, far = 30 + random() * random() * 22;
    add(Math.sin(turn) * far * 1.15, Math.cos(turn) * far * 0.8, 0.7 + random() * 2.2, 1.5 + random() * random() * 9, 0.7);
  }
  return group;
}

// Slabs of the plain that stand up when the earth shakes
export function buildSlabs(random, uniforms, count = 70) {
  const material = buildRock(uniforms, {colour: 0x2a2d3a, roughness: 0.7, glow: 2.6, haze: true, key: "slab"});
  const group = new THREE.Group();
  const list = Array.from({length: count}, () => {
    const turn = random() * Math.PI * 2, far = 56 + random() * 120;
    const x = Math.sin(turn) * far, z = Math.cos(turn) * far;
    const wide = 4 + random() * 9, high = 7 + random() * 17;
    const mesh = new THREE.Mesh(prism(random, wide / 2, high, 5), material);
    mesh.scale.z = 0.35 + random() * 0.25;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return {mesh, x, z, far, high, yaw: turn + (random() - 0.5) * 0.7, tilt: 0.2 + random() * 0.55, late: random() * 0.5};
  });
  return {group, list, show(t, {age, power, beat}) {
    group.visible = power > 0.01;
    if (!group.visible) return;
    for (const {mesh, x, z, far, high, yaw, tilt, late} of list) {
      const up = smooth(0, 0.6, age - far / 95 - late) * power;
      mesh.position.set(x, -high * 0.62 + up * high * 0.95 + quakeHigh(x, z, age, power) * 0.5 + beat * up * 1.2, z);
      mesh.rotation.set(tilt * up, yaw, (late - 0.25) * 0.5, "YXZ");
      mesh.visible = up > 0.02;
    }
  }};
}

// The mountains at the rim of the plain; the blade of the voice cuts their heads off
export function buildMountains(random, uniforms) {
  const material = buildRock(uniforms, {colour: 0x1b1d2a, roughness: 0.75, glow: 0.7, haze: true, key: "mountain"});
  const hot = new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 0.7, 1.4)});
  const group = new THREE.Group();
  const list = [];
  for (let i = 0; i < 34; i += 1) {
    const turn = (i / 34) * Math.PI * 2 + (random() - 0.5) * 0.12;
    const far = 330 + random() * 110;
    const high = 36 + random() * random() * 70;
    const mountain = new THREE.Group(), head = new THREE.Group();
    mountain.position.set(Math.sin(turn) * far, 0, Math.cos(turn) * far);
    mountain.rotation.y = turn;
    const cut = high * (0.42 + random() * 0.12);
    for (let k = 0; k < 9; k += 1) {
      const radius = 8 + random() * 15, own = k ? high * (0.25 + random() * 0.6) : high;
      const x = k ? (random() - 0.5) * 56 : 0, z = k ? (random() - 0.5) * 26 : 0;
      const low = new THREE.Mesh(prism(random, radius, Math.min(own, cut), 6), material);
      low.position.set(x, Math.min(own, cut) / 2 - 2, z);
      mountain.add(low);
      if (own > cut + 3) {
        const top = new THREE.Mesh(prism(random, radius * 0.75, own - cut, 6), material);
        top.position.set(x, cut + (own - cut) / 2 - 2, z);
        head.add(top);
      }
    }
    const seam = new THREE.Mesh(new THREE.BoxGeometry(52, 0.9, 16), hot);
    seam.position.set(0, cut - 2, 0);
    seam.visible = false;
    mountain.add(head, seam);
    group.add(mountain);
    list.push({turn, head, seam, side: random() < 0.5 ? -1 : 1, cut});
  }
  return {group, list, show(t, cutAt) {
    // `cutAt(turn)` gives the second the blade passed the mountain, or Infinity
    for (const {turn, head, seam, side, cut} of list) {
      const age = t - cutAt(turn);
      const on = age > 0 && age < 30;
      seam.visible = on && age < 3.5;
      if (!on) { head.position.set(0, 0, 0); head.rotation.set(0, 0, 0); continue; }
      seam.scale.y = 1 + 4 * Math.exp(-age * 3);
      const fall = Math.min(age, 4);
      head.rotation.z = side * fall * fall * 0.05;
      head.position.set(side * (fall * 2.5 + fall * fall * 1.6) + cut * Math.sin(head.rotation.z) * 0.9, -fall * fall * 2.6 - cut * (1 - Math.cos(head.rotation.z)), 0);
    }
  }};
}

// Dry grass in tufts, pressed flat by each wave of sound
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
  const material = new THREE.MeshStandardMaterial({color: 0x77705f, roughness: 0.8, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nuniform float now, quake, quakeAge; uniform float waveAge[${WAVES}], wavePower[${WAVES}];\n${QUAKE_GLSL}`)
      .replace("#include <project_vertex>", `
        vec4 placed = instanceMatrix * vec4(transformed, 1.0);
        vec2 foot = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        float r = length(foot), push = 0.0;
        for (int i = 0; i < ${WAVES}; i++) { float d = r - 24.0 - waveAge[i] * 170.0; push += wavePower[i] * exp(-max(0.0, -d) / 45.0) * step(d, 4.0) * exp(-waveAge[i] * 2.2); }
        push = min(push, 1.0);
        placed.xz += (foot / max(r, 1.0)) * position.y * (push * 1.3 + 0.16 * sin(now * 3.0 + foot.x * 0.3 + foot.y * 0.2));
        placed.y -= position.y * push * 0.72;
        placed.y += quakeHigh(foot);
        vec4 mvPosition = modelViewMatrix * placed;
        gl_Position = projectionMatrix * mvPosition;`);
  };
  const COUNT = 2600;
  const mesh = new THREE.InstancedMesh(geometry, material, COUNT);
  const place = new THREE.Object3D();
  let patch = [0, 0];
  for (let i = 0; i < COUNT; i += 1) {
    if (i % 14 === 0) { const turn = random() * Math.PI * 2, far = 36 + random() ** 1.5 * 170; patch = [Math.sin(turn) * far, Math.cos(turn) * far]; }
    place.position.set(patch[0] + (random() - 0.5) * 9, -0.1, patch[1] + (random() - 0.5) * 9);
    place.rotation.y = random() * 6;
    place.scale.setScalar(0.6 + random() * 1.1);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
  }
  mesh.frustumCulled = false;
  return mesh;
}

// Stones that the scream lifts off the plain: each hangs, turns, and drops between the waves
export function buildStones(random, uniforms, count = 240) {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const p = geometry.attributes.position, found = new Map();
  for (let i = 0; i < p.count; i += 1) {
    const key = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
    if (!found.has(key)) found.set(key, 0.45 + random() * 0.95);
    const s = found.get(key);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.7, p.getZ(i) * s);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geometry, buildRock(uniforms, {colour: 0x22222e, glow: 1.2, key: "stone"}), count);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const list = Array.from({length: count}, () => {
    const turn = (random() - 0.5) * 3.4 * (random() < 0.7 ? 0.6 : 1.8), far = 38 + random() * 95;
    return {x: Math.sin(turn) * far, z: Math.cos(turn) * far, size: 0.25 + random() ** 3 * 2.2, high: 3 + random() ** 2 * 30, late: random(), spin: random() * 6};
  });
  const place = new THREE.Object3D();
  return {mesh, show(t, {lift, beat, lens}) {
    list.forEach(({x, z, size, high, late, spin}, i) => {
      const up = clamp(lift * 1.5 - late * 0.5);
      const far = Math.hypot(x, z);
      const push = up * (1 + beat * 0.2);
      place.position.set(x * (1 + up * 0.08), size * 0.4 + push * high * (0.6 + 0.4 * Math.sin(t * 0.9 + spin)) + beat * up * 3 * Math.exp(-far / 90), z * (1 + up * 0.08));
      place.rotation.set(spin + t * 0.6 * up, spin * 2 + t * 0.4 * up, t * 0.3 * up);
      // none hangs right before the lens
      place.scale.setScalar(size * (up > 0.02 ? 1 : 0.6) * smooth(16, 40, place.position.distanceTo(lens)));
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }};
}

export {quakeHigh};
