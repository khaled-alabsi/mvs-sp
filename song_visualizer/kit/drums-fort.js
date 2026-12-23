// The fortress of black iron in "Blood Riot": a paved yard with channels the red runs in, walls of riveted plates that crack, bend
// and fall outwards, towers, and a gatehouse that stays standing.
import * as THREE from "three";
import {box, buildGear, buildPile} from "./maw-parts.js";
import {buildProfile} from "./metal.js";
import {YARD} from "./drums-plan.js";
import {buildRandom, clamp, mix} from "./song.js";

export const WALL_HIGH = 46;
const WIDE = (YARD * 2) / 12;                  // of one wall segment

export const FORT_UNIFORMS = {time: {value: 0}, flow: {value: 0}, boil: {value: 0}, climb: {value: 0}, crack: {value: 0}, shock: {value: new THREE.Vector4(0, 0, 100, 0)},
                              redShine: {value: 1}};

const NOISE = `
  uniform float time, flow, boil, climb, crack, redShine; uniform vec4 shock;
  float fc(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fc(i), fc(i + vec2(1, 0)), f.x), mix(fc(i + vec2(0, 1)), fc(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return fn(p) * 0.55 + fn(p * 2.3 + 7.1) * 0.3 + fn(p * 5.9 + 3.3) * 0.15; }
  // how far a place is from the border between two shards: broken iron cracks in straight runs that fork
  float fshard(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    float one = 9.0, two = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 o = vec2(float(x), float(y));
      float d = length(o + vec2(fc(i + o), fc(i + o + 17.3)) - f);
      if (d < one) { two = one; one = d; } else if (d < two) two = d;
    }
    return two - one;
  }
  vec3 fortBump(vec3 spot, vec3 side, float high) {
    vec3 dx = dFdx(spot), dy = dFdy(spot), r1 = cross(dy, side), r2 = cross(side, dx);
    float det = dot(dx, r1);
    vec3 bent = abs(det) * side - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
    float long_ = length(bent);
    return long_ > 1e-7 ? bent / long_ : side;
  }`;

function buildGround() {
  const material = new THREE.MeshStandardMaterial({color: 0x1a1b20, metalness: 0.72, roughness: 0.42});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, FORT_UNIFORMS);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGround;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vGround; float gWet, gRed, gHigh;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 at = vGround.xz;
        // iron plates, laid in rows that are shifted against each other
        vec2 cell = at / vec2(6.25, 6.5);
        cell.x += 0.5 * mod(floor(cell.y), 2.0);
        vec2 inside = abs(fract(cell) - 0.5) * vec2(6.25, 6.5);
        float soft_ = max(length(fwidth(at)), 0.02);
        float near_ = clamp(1.0 - soft_ * 0.9, 0.0, 1.0);
        float seam = smoothstep(2.98 - soft_, 3.02 + soft_, max(inside.x, inside.y - 0.12)) * near_;
        float rivet = (1.0 - smoothstep(0.16, 0.16 + soft_, length(inside - vec2(2.55, 2.65)))) * near_;
        float tread = step(0.62, fn(floor(cell) * 3.7)) * smoothstep(0.3, 0.42, abs(fract((at.x + at.y * sign(fn(floor(cell)) - 0.5)) * 0.9) - 0.5)) * clamp(1.0 - soft_ * 7.0, 0.0, 1.0) * step(max(inside.x, inside.y), 2.4);
        float grime = fbm(at * 0.13), fine = fn(at * 2.6), wear = smoothstep(0.58, 0.78, fbm(at * 0.42 + 9.0));
        diffuseColor.rgb *= 0.55 + grime * 0.9 + (fc(floor(cell)) - 0.5) * 0.35;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.31, 0.34), wear * 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.035, 0.015), smoothstep(0.55, 0.75, fbm(at * 0.21 + 40.0)) * 0.6);
        diffuseColor.rgb *= 1.0 - seam * 0.8;
        diffuseColor.rgb += rivet * 0.12;
        gHigh = -seam * 0.12 + rivet * 0.09 + tread * 0.06 + fine * 0.015 + grime * 0.12;
        // the channels between the drummers: the red runs out from the first drummer and boils with the bass
        vec2 lane = vec2(abs(mod(at.x, 12.5) - 6.25), abs(mod(at.y - 27.5, 13.0) - 6.5));
        float inYard = step(abs(at.x), ${YARD.toFixed(1)}) * step(abs(at.y), ${YARD.toFixed(1)});
        // a channel meanders a little, and the lanes across are cut only here and there
        lane.x = abs(lane.x + (fn(vec2(at.y * 0.21, floor(at.x / 12.5))) - 0.5) * 0.8);
        // no two side by side: a lane across ends on the channel, so they meet as a T and never as a cross
        vec2 span_ = vec2(floor(at.x / 12.5 + 0.5), floor((at.y - 27.5) / 13.0 + 0.5));
        lane.y += mod(span_.x + span_.y, 2.0) < 0.5 && fc(span_) > 0.3 ? 0.0 : 20.0;
        float channel = (1.0 - smoothstep(0.34, 0.34 + soft_, min(lane.x, lane.y))) * inYard;
        float lip = (1.0 - smoothstep(0.62, 0.62 + soft_, min(lane.x, lane.y))) * inYard - channel;
        float reach = 1.0 - smoothstep(flow - 9.0, flow, length(at - vec2(0.0, 36.0)) + fbm(at * 0.11) * 14.0);
        gRed = channel * reach;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), channel);
        diffuseColor.rgb += lip * 0.09;
        gHigh -= channel * 0.35 - lip * 0.08;
        gWet = max(smoothstep(0.56, 0.7, fbm(at * 0.07 + 2.0)), channel);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor + 0.14 + fn(vGround.xz * 1.7) * 0.2, 0.46, gWet);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = fortBump(-vViewPosition, normal, gHigh);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        vec2 at_ = vGround.xz;
        float run = fbm(at_ * 0.6 + vec2(time * 0.7, -time * 1.1));
        float bubble = smoothstep(0.66, 0.86, fn(at_ * 2.3 + vec2(time * 2.0, time * 1.3))) * boil;
        float swirl = smoothstep(0.35, 0.75, fbm(at_ * 1.3 + vec2(run * 2.0, -time * 1.6)));
        float away = 1.0 - 0.75 * smoothstep(45.0, 190.0, length(vViewPosition));
        totalEmissiveRadiance += gRed * redShine * away * (vec3(0.42, 0.004, 0.003) * (0.15 + swirl * 1.3 + boil * 0.5) + vec3(1.8, 0.16, 0.05) * bubble);
        // the ring that runs over the ground from a great strike: centre x z, its age, its strength
        float ring = exp(-pow((length(at_ - shock.xy) - shock.z * 190.0) / 4.0, 2.0)) * shock.w * exp(-shock.z * 1.3);
        totalEmissiveRadiance += vec3(0.75, 0.05, 0.015) * ring * (0.2 + 1.3 * fn(at_ * 0.5)) * smoothstep(8.0, 45.0, length(vViewPosition));`);
  };
  material.customProgramCacheKey = () => "drums ground";
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;

  return mesh;
}

function buildWallMaterial() {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, metalness: 0.78, roughness: 0.46});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, FORT_UNIFORMS);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aBend, aOwn; varying vec3 vWall; varying float vOwn;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vWall = position; vOwn = aOwn;
        float belly = sin(3.14159 * clamp(position.y / ${WALL_HIGH.toFixed(1)}, 0.0, 1.0)) * cos(3.14159 * clamp(position.x / ${(WIDE * 1.02).toFixed(2)}, -0.5, 0.5));
        transformed.z += aBend * belly * 17.0;
        transformed.y -= abs(aBend) * belly * 1.5;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vWall; varying float vOwn; float wHigh, wVein, wCrack;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 at = vec2(vWall.x + vOwn * 37.0 + vWall.z * 0.7, vWall.y + vWall.z * 0.9);
        float grime = fbm(at * 0.17), fine = fn(at * 3.1), drip = fn(vec2(at.x * 1.7, at.y * 0.09));
        float rust = smoothstep(0.5, 0.75, fbm(at * vec2(0.31, 0.12) + 11.0) + drip * 0.2);
        diffuseColor.rgb *= 0.6 + grime * 0.8;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.042, 0.016), rust * 0.7);
        diffuseColor.rgb *= 1.0 - smoothstep(0.55, 0.9, drip) * 0.3;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.36, 0.4), smoothstep(0.7, 0.86, fbm(at * 0.9 + 4.0)) * 0.6);
        // cracks: thin lines of a bent noise that show in more places the higher \`crack\` is
        vec2 bent = at * 0.17 + vec2(fn(at * 0.9), fn(at * 0.9 + 5.0)) * 0.28;
        float line = fshard(bent);
        float where_ = smoothstep(1.0 - crack * 0.85, 1.08 - crack * 0.85, fbm(at * 0.06 + 2.0) * 1.7);
        wCrack = (1.0 - smoothstep(0.006 + crack * 0.012, 0.026 + crack * 0.024, line)) * where_ * smoothstep(0.2, 0.6, fn(at * 0.33 + 8.0));
        diffuseColor.rgb *= 1.0 - wCrack * 0.9;
        // the red climbs in the joints between the plates, turning at each row
        float rows = floor(vWall.y / 7.4);
        // each vein goes up one row, steps sideways along the joint and goes on: it only bends, and never crosses another
        float along = vWall.x + vOwn * 3.1;
        float number = floor(along / 9.3);
        float u = along - (number + 0.5) * 9.3;
        float high = vWall.y - rows * 7.4;
        float here = (fc(vec2(rows, number + vOwn * 11.0)) - 0.5) * 5.6;
        float below = (fc(vec2(rows - 1.0, number + vOwn * 11.0)) - 0.5) * 5.6;
        float upright = (1.0 - smoothstep(0.1, 0.26, abs(u - here))) * step(0.18, high);
        float joint = (1.0 - smoothstep(0.1, 0.22, abs(high - 0.18))) * step(min(here, below) - 0.18, u) * step(u, max(here, below) + 0.18);
        float lane = max(upright, joint);
        lane *= smoothstep(0.25, 0.6, fn(vec2(at.x * 0.35, at.y * 0.12 - time * 1.4)));
        float top = climb * ${WALL_HIGH.toFixed(1)} * (0.65 + 0.7 * fn(vec2((vWall.x + vOwn * 3.1) * 0.21, 3.0)));
        wVein = lane * (1.0 - smoothstep(top - 2.5, top, vWall.y)) * step(0.001, climb);
        wHigh = grime * 0.3 + fine * 0.03 - wCrack * 0.5 - lane * 0.14;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (fn(vWall.xy * 0.8) - 0.5) * 0.35, 0.18, 0.9);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = fortBump(-vViewPosition, normal, wHigh);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float pulse = 0.6 + 0.6 * fn(vec2(vWall.x * 0.3 + vOwn, vWall.y * 0.35 - time * 3.0)) + boil * 0.9;
        totalEmissiveRadiance += redShine * pulse * (vec3(0.66, 0.005, 0.003) * wVein + vec3(0.55, 0.025, 0.003) * wCrack * (0.25 + climb));`);
  };
  material.customProgramCacheKey = () => "drums wall";

  return material;
}

// one stretch of wall in its own measure: x along it, y up, its inner face looks to -z
function buildSegment(random) {
  const pile = buildPile();
  pile.add(box(WIDE + 0.3, WALL_HIGH, 4.6, 0.2), "dark", {at: [0, WALL_HIGH / 2, 0]});
  const rivet = new THREE.SphereGeometry(0.3, 6, 4);
  const across = 4;
  for (let row = 0; row < 6; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const wide = WIDE / across, high = 7.4;
      const x = -WIDE / 2 + (column + 0.5) * wide, y = 0.9 + row * high + high / 2;
      const deep = 0.5 + random() * 0.5;
      pile.add(box(wide - 0.55, high - 0.55, deep, 0.28), random() < 0.3 ? "iron" : "dark", {at: [x, y, -2.3 - deep / 2 + 0.15], shade: 0.75 + random() * 0.6});
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) pile.add(rivet, "iron", {at: [x + dx * (wide / 2 - 0.85), y + dy * (high / 2 - 0.85), -2.3 - deep + 0.1], shade: 1.2});
      if (random() < 0.16) pile.add(buildGear(2.2, 0.7, 12), "iron", {at: [x, y, -3.0 - deep * 0.5]});
    }
  }
  // the buttress at its left end, leaning out at the foot
  pile.add(buildProfile([[0, 0], [7.5, 0], [7.5, 3], [3.4, 9], [2.2, 34], [3.4, 36], [3.4, 40], [0, 43]], 4.2, {bevel: 0.45}), "iron", {at: [-WIDE / 2, 0, -2.2], turn: [0, Math.PI, 0], shade: 0.75});
  for (let row = 0; row < 7; row += 1) for (const side of [-1.4, 1.4]) pile.add(rivet, "steel", {at: [-WIDE / 2 + side, 11 + row * 3.6, -4.55 - mix(1.2, 0.05, row / 6)]});
  // a ledge on brackets, merlons on top, two pipes
  pile.add(box(WIDE + 0.3, 1.1, 8.2, 0.25), "iron", {at: [0, WALL_HIGH + 0.2, -0.6]});
  for (let number = 0; number < 7; number += 1) pile.add(buildProfile([[0, 0], [2.0, 0], [0, -3.2]], 0.8, {bevel: 0.15}), "dark", {at: [-WIDE / 2 + 2.4 + number * 4.4, WALL_HIGH - 0.2, -2.3], turn: [0, Math.PI, 0]});
  for (let number = 0; number < 5; number += 1) {
    const x = -WIDE / 2 + 3.1 + number * (WIDE / 5);
    pile.add(box(3.8, 4.6, 2.4, 0.35), "dark", {at: [x, WALL_HIGH + 3, -3.2]});
    pile.add(box(4.3, 0.8, 2.9, 0.25), "iron", {at: [x, WALL_HIGH + 5.6, -3.2]});
    pile.add(new THREE.ConeGeometry(0.7, 2.8, 6), "iron", {at: [x, WALL_HIGH + 7.3, -3.2]});
  }
  for (const high of [13.2, 35.4]) {
    pile.add(new THREE.CylinderGeometry(0.62, 0.62, WIDE, 10), "iron", {at: [0, high, -3.9], turn: [0, 0, Math.PI / 2], shade: 0.8});
    for (let number = 0; number < 4; number += 1) pile.add(new THREE.CylinderGeometry(0.85, 0.85, 0.7, 10), "brass", {at: [-WIDE / 2 + 4 + number * 7.6, high, -3.9], turn: [0, 0, Math.PI / 2], shade: 0.45});
  }

  return pile.finish(null, {shadow: false}).geometry;
}

function buildTower(radius, high) {
  const pile = buildPile();
  pile.add(new THREE.CylinderGeometry(radius * 0.86, radius * 1.15, high, 8), "dark", {at: [0, high / 2, 0]});
  for (let ring = 1; ring < 6; ring += 1) {
    const y = (ring * high) / 6, r = radius * mix(1.15, 0.86, ring / 6) + 0.25;
    pile.add(new THREE.CylinderGeometry(r, r, 1.0, 8), "iron", {at: [0, y, 0]});
    for (let number = 0; number < 24; number += 1) {
      const a = (number / 24) * Math.PI * 2;
      pile.add(new THREE.SphereGeometry(0.34, 6, 4), "steel", {at: [Math.sin(a) * r, y - 0.95, Math.cos(a) * r], shade: 0.8});
    }
  }
  pile.add(new THREE.CylinderGeometry(radius * 1.25, radius * 0.9, 5, 8), "iron", {at: [0, high + 2, 0]});
  for (let number = 0; number < 8; number += 1) {
    const a = (number / 8) * Math.PI * 2 + Math.PI / 8;
    pile.add(box(radius * 0.55, 6, 2.2, 0.4), "dark", {at: [Math.sin(a) * radius * 1.12, high + 7, Math.cos(a) * radius * 1.12], turn: [0, a, 0]});
    pile.add(buildProfile([[0, 0], [radius * 0.5, 0], [0, high * 0.45]], 1.3, {bevel: 0.3}), "iron", {at: [Math.sin(a) * radius, 0, Math.cos(a) * radius], turn: [0, a, 0], shade: 0.7});
  }
  pile.add(new THREE.ConeGeometry(radius * 0.9, radius * 1.6, 8), "iron", {at: [0, high + 4.5 + radius * 0.8, 0], shade: 0.7});
  pile.add(new THREE.ConeGeometry(0.8, 9, 6), "steel", {at: [0, high + 4.5 + radius * 2.0, 0]});

  return pile.finish(null, {shadow: false}).geometry;
}

// the slits that glow: in a wall segment's or a tower's own measure
function buildSlits(spotList) {
  const pile = buildPile();
  for (const [x, y, z, turn = 0] of spotList) pile.add(box(0.9, 3.0, 0.3, 0.1), "steel", {at: [x, y, z], turn: [0, turn, 0]});
  return pile.finish(null, {shadow: false}).geometry;
}

export function buildFort(seed) {
  const random = buildRandom(seed);
  const group = new THREE.Group();
  group.add(buildGround());
  const material = buildWallMaterial();
  const slitMaterial = new THREE.MeshBasicMaterial({color: 0xff7a24});

  // 1. The segments, going round: north, east, south (with the gap for the gate), west. Their +z looks out of the yard
  const placeList = [];
  for (let side = 0; side < 4; side += 1) {
    for (let number = 0; number < 12; number += 1) {
      if (side === 2 && (number === 5 || number === 6)) continue;
      const along = -YARD + (number + 0.5) * WIDE;
      const yaw = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][side];
      const [x, z] = [[-along, -YARD], [YARD, -along], [along, YARD], [-YARD, along]][side];
      placeList.push({x, z, yaw, own: placeList.length % 7});
    }
  }
  const count = placeList.length;
  const variantList = [buildSegment(random), buildSegment(random)];
  const meshList = variantList.map((geometry) => {
    const mine = geometry.clone();
    mine.setAttribute("aBend", new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
    mine.setAttribute("aOwn", new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
    const mesh = new THREE.InstancedMesh(mine, material, count);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  });
  const slits = new THREE.InstancedMesh(buildSlits([[-6, 27, -3.2], [5.5, 19.5, -3.2], [9, 40.5, -3.2]]), slitMaterial, count);
  slits.frustumCulled = false;
  group.add(slits);

  // 2. Towers at the corners and in the middle of three sides; the gatehouse in the south
  const tower = buildTower(13, 62);
  tower.setAttribute("aBend", new THREE.BufferAttribute(new Float32Array(tower.attributes.position.count), 1));
  tower.setAttribute("aOwn", new THREE.BufferAttribute(new Float32Array(tower.attributes.position.count).fill(2), 1));
  const towerList = [[-YARD, -YARD], [YARD, -YARD], [YARD, YARD], [-YARD, YARD], [0, -YARD], [YARD, 0], [-YARD, 0], [-25, YARD], [25, YARD]].map(([x, z], number) => {
    const mesh = new THREE.Mesh(tower, material);
    const isGate = number > 6;
    mesh.position.set(x, 0, z);
    if (isGate) mesh.scale.set(0.72, 0.82, 0.72);
    const windows = new THREE.Mesh(buildSlits([0, 1, 2, 3].flatMap((face) => {
      const a = (face * Math.PI) / 2 + Math.PI / 8;
      return [[Math.sin(a) * 12.6, 26, Math.cos(a) * 12.6, a], [Math.sin(a) * 11.9, 47, Math.cos(a) * 11.9, a]];
    })), slitMaterial);
    mesh.add(windows);
    group.add(mesh);
    return {mesh, isGate, x, z};
  });
  const gate = buildPile();
  gate.add(box(38, 12, 10, 0.8), "dark", {at: [0, 40, 0]});
  for (const side of [-1, 1]) {
    gate.add(buildProfile([[-4, 0], [4, 0], [4, 30], [-4, 30]], 4, {bevel: 0.6}), "iron", {at: [side * 17, 0, 0], shade: 0.7});
    gate.add(buildProfile([[0, 34], [0, 24], [-0.01, 24], [3.4, 34]], 1.6, {bevel: 0.2}), "iron", {at: [side * 14, 0, 0], turn: [0, side * -Math.PI / 2, 0]});
    // a door leaf, swung open into the yard
    gate.add(box(1.4, 33, 14, 0.4), "dark", {at: [side * 17.2, 16.5, -10.5], turn: [0, side * 0.16, 0]});
    for (let row = 0; row < 5; row += 1) {
      gate.add(box(2.0, 1.2, 13.4, 0.3), "iron", {at: [side * 17.2, 3 + row * 7.2, -10.5], turn: [0, side * 0.16, 0]});
      for (let number = 0; number < 6; number += 1) gate.add(new THREE.ConeGeometry(0.5, 1.6, 6), "steel", {at: [side * (16.0 + (number - 2.5) * -0.34 * side * side), 6.6 + row * 6.2, -16 + number * 2.2], turn: [0, 0, side * 1.57], shade: 0.7});
    }
  }
  for (let number = 0; number < 7; number += 1) gate.add(new THREE.ConeGeometry(0.9, 3.6, 6), "iron", {at: [-13.5 + number * 4.5, 33.2, 0], turn: [Math.PI, 0, 0]});
  for (let number = 0; number < 6; number += 1) gate.add(box(3.6, 5, 2.4, 0.3), "dark", {at: [-15.5 + number * 6.2, 48.5, -3.6]});
  for (const x of [-11, 11]) gate.add(buildGear(4.2, 1.4, 16), "iron", {at: [x, 40, -5.6]});
  const gateGeometry = gate.finish(null, {shadow: false}).geometry;
  gateGeometry.setAttribute("aBend", new THREE.BufferAttribute(new Float32Array(gateGeometry.attributes.position.count), 1));
  gateGeometry.setAttribute("aOwn", new THREE.BufferAttribute(new Float32Array(gateGeometry.attributes.position.count).fill(4), 1));
  const gateMesh = new THREE.Mesh(gateGeometry, material);
  gateMesh.position.set(0, 0, YARD);
  group.add(gateMesh);

  // 3. When each segment falls, one by one: the north wall first, then the two sides, the south last
  const countBySide = [0, 0, 0, 0];
  const afterList = placeList.map((spot) => {
    const side = [Math.PI, Math.PI / 2, 0, -Math.PI / 2].indexOf(spot.yaw);
    const number = countBySide[side];
    countBySide[side] += 1;
    const turn = (number * 5) % 12;                        // not in a row along the wall
    return [0, 2.4, 6.0, 2.6][side] + turn * (side === 2 ? 0.14 : 0.26) + random() * 0.12;
  });

  const place = new THREE.Object3D();
  place.rotation.order = "YXZ";
  const sink = new THREE.Matrix4().makeTranslation(0, -5000, 0);

  // `fallAt`: when the first segment falls (Infinity: never), `bend` how far the walls belly out now
  group.show = (t, {fallAt = Infinity, bend = 0} = {}) => {
    meshList.forEach((mesh) => {
      mesh.geometry.attributes.aBend.needsUpdate = true;
      mesh.geometry.attributes.aOwn.needsUpdate = true;
    });
    placeList.forEach((spot, number) => {
      const age = t - (fallAt + afterList[number]);
      const share = clamp(age / 1.8);
      const angle = share ** 1.8 * 1.5 - (age > 1.8 ? Math.sin((age - 1.8) * 9) * 0.05 * Math.exp(-(age - 1.8) * 3) : 0);
      place.position.set(spot.x, -share * 0.5, spot.z);
      // a standing segment rocks with every stamp; a falling one twists as it tears free
      place.rotation.set(angle + bend * 0.11 * (1 - share), spot.yaw, share * ((number % 3) - 1) * 0.2);
      place.updateMatrix();
      meshList.forEach((mesh, variant) => {
        mesh.setMatrixAt(number, number % 2 === variant ? place.matrix : sink);
        mesh.geometry.attributes.aBend.array[number] = bend * (1 + 0.3 * ((number % 5) - 2) / 2) * (1 - share);
        mesh.geometry.attributes.aOwn.array[number] = spot.own;
      });
      slits.setMatrixAt(number, share > 0.25 ? sink : place.matrix);
    });
    for (const mesh of [...meshList, slits]) mesh.instanceMatrix.needsUpdate = true;
    towerList.forEach(({mesh, isGate, x, z}, number) => {
      if (isGate) return;
      const age = clamp((t - (fallAt + 1.5 + number * 0.9)) / 3.2);
      mesh.rotation.set((Math.sign(z) * age ** 2) * 0.75, 0, -(Math.sign(x) * age ** 2) * 0.75);
      mesh.position.y = -(age ** 2) * 34;
    });
  };
  group.segmentList = placeList.map((spot, number) => ({...spot, fallAfter: afterList[number]}));

  return group;
}
