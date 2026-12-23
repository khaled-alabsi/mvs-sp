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
                              redShine: {value: 1}, torchShine: {value: 1}};

const NOISE = `
  uniform float time, flow, boil, climb, crack, redShine, torchShine; uniform vec4 shock;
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
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vGround; float gWet, gRed, gHigh, gStone, gRough;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 at = vGround.xz;
        // plates of many sizes: rows of uneven height, each cut into its own widths, some cut again
        float soft_ = max(length(fwidth(at)), 0.02);
        float near_ = clamp(1.6 - soft_ * 1.4, 0.0, 1.0);
        float warped = at.y + sin(at.y * 0.37) * 1.9 + sin(at.y * 0.113 + 2.0) * 3.0;
        float row = floor(warped / 6.0);
        float wide = 3.5 + fc(vec2(row, 3.0)) * 9.0;
        float along = at.x / wide + fc(vec2(row, 7.0)) * 13.0;
        vec2 cell = vec2(floor(along), row);
        vec2 inside = vec2(min(fract(along), 1.0 - fract(along)) * wide, min(fract(warped / 6.0), 1.0 - fract(warped / 6.0)) * 6.0);
        if (fc(cell) < 0.3 && wide > 6.0) { inside.x = min(inside.x, abs(fract(along) - 0.5) * wide); cell.x += step(0.5, fract(along)) * 0.5; }
        float stone = smoothstep(0.5, 0.53, fbm(floor(cell * 2.0) * 0.14 + 5.0) + (fc(cell + 9.0) - 0.5) * 0.3);
        float ragged = (fn(at * 1.6) - 0.5) * 0.55 * stone;
        float edge_ = min(inside.x, inside.y) + ragged;
        float seam = (1.0 - smoothstep(0.07 + stone * 0.14 - soft_, 0.11 + stone * 0.14 + soft_, edge_)) * near_;
        float rivet = (1.0 - smoothstep(0.17, 0.17 + soft_, length(inside - vec2(0.55)))) * near_ * (1.0 - stone);
        float grime = fbm(at * 0.13), fine = fn(at * 2.6), wear = smoothstep(0.55, 0.78, fbm(at * 0.42 + 9.0));
        vec3 iron_ = diffuseColor.rgb * (0.6 + grime * 0.9 + (fc(cell) - 0.5) * 0.8);
        iron_ = mix(iron_, vec3(0.34, 0.35, 0.39), wear * 0.55);
        iron_ = mix(iron_, vec3(0.13, 0.045, 0.014), smoothstep(0.52, 0.72, fbm(at * 0.21 + 40.0)) * 0.75);
        vec3 rock = vec3(0.105, 0.092, 0.084) * (0.45 + fc(cell + 4.0) * 0.8 + fn(at * 0.9) * 0.6 + fine * 0.35);
        diffuseColor.rgb = mix(iron_, rock, stone) * (1.0 - seam * 0.85) + rivet * 0.13;
        float crackle = stone * (1.0 - smoothstep(0.015, 0.06, fshard(at * 0.55 + cell))) * step(0.6, fc(cell + 2.0)) * near_;
        diffuseColor.rgb *= 1.0 - crackle * 0.7;
        // ash that has drifted, and water that has stood
        float ash = smoothstep(0.6, 0.74, fbm(at * 0.075 + 31.0) + (fine - 0.5) * 0.18);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.15, 0.148) * (0.55 + fine * 0.8), ash);
        float puddle = smoothstep(0.6, 0.625, fbm(at * 0.052 + 2.0) + (fn(at * 0.5) - 0.5) * 0.08) * (1.0 - ash);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.014, 0.02), puddle);
        gHigh = (-seam * 0.16 + rivet * 0.09 + stone * (fn(at * 0.75) * 0.3 + fine * 0.05) + fine * 0.015 - crackle * 0.06 + ash * (0.12 + fine * 0.05)) * (1.0 - puddle);
        // few wide channels that wind from under the first drum out to the walls; they never meet one another
        vec2 away_ = at - vec2(0.0, 36.0);
        float far_ = length(away_);
        float bearing = atan(away_.x, away_.y + 1e-4) + sin(far_ * 0.031) * 0.2 + sin(far_ * 0.013 + 1.0) * 0.14;
        float off = (fract(bearing / 0.69813 + 0.5) - 0.5) * 0.69813;
        float wideness = 0.5 + 1.7 * smoothstep(12.0, 170.0, far_);
        float inYard = step(abs(at.x), ${YARD.toFixed(1)}) * step(abs(at.y), ${YARD.toFixed(1)}) * step(9.0, far_);
        float gapTo = abs(off) * far_;
        float channel = (1.0 - smoothstep(wideness, wideness + soft_, gapTo)) * inYard;
        float lip = (1.0 - smoothstep(wideness + 0.8, wideness + 0.8 + soft_, gapTo)) * inYard - channel;
        // two rails, which stop short of every channel
        float rail = (1.0 - smoothstep(0.2, 0.2 + soft_, abs(abs(abs(at.x) - 56.25) - 1.5))) * step(wideness + 4.0, gapTo) * inYard;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.34, 0.33), rail * (0.6 + wear * 0.4));
        float reach = 1.0 - smoothstep(flow - 9.0, flow, far_ + fbm(at * 0.11) * 14.0);
        gRed = channel * reach;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), channel);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.19) * (0.6 + fine), lip);
        gHigh += rail * 0.25 - channel * 0.45 + lip * 0.16;
        gWet = max(puddle, channel);
        gStone = max(stone, ash);
        gRough = mix(mix(0.42 + fine * 0.2 - wear * 0.14, 0.86, gStone), 0.07, puddle);
        gRough = mix(gRough, 0.34, channel);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = gRough;")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.72, 0.04, gStone);")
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
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + 0.14 + (fn(vWall.xy * 0.8) - 0.5) * 0.35, 0.3, 0.92);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = fortBump(-vViewPosition, normal, wHigh);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float pulse = 0.6 + 0.6 * fn(vec2(vWall.x * 0.3 + vOwn, vWall.y * 0.35 - time * 3.0)) + boil * 0.9;
        totalEmissiveRadiance += redShine * pulse * (vec3(0.66, 0.005, 0.003) * wVein + vec3(0.55, 0.025, 0.003) * wCrack * (0.25 + climb));
        // what the fire in its basket throws on the iron round it
        vec2 fromFire = vec2(vWall.x * 0.13, (vWall.y - 43.0) * (vWall.y > 43.0 ? 0.11 : 0.072));
        float flicker = 0.7 + 0.45 * fn(vec2(time * 7.0, vOwn * 5.0)) + 0.2 * fn(vec2(time * 17.0, vOwn));
        totalEmissiveRadiance += vec3(1.0, 0.3, 0.045) * (diffuseColor.rgb * 2.6 + 0.02) * exp(-dot(fromFire, fromFire)) * step(vWall.z, -1.0) * flicker * torchShine;`);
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

  // the fire basket on its bracket, on the inner face
  pile.add(box(0.7, 0.7, 4.4, 0.15), "iron", {at: [0, 39.2, -4.4]});
  pile.add(box(0.5, 0.5, 4.2, 0.1), "iron", {at: [0, 37.4, -4.2], turn: [-0.7, 0, 0]});
  pile.add(new THREE.ConeGeometry(1.7, 2.2, 9, 1, true), "dark", {at: [0, 40.4, -6.2], turn: [Math.PI, 0, 0]});
  for (const [high, radius] of [[41.4, 1.75], [43.2, 2.25]]) pile.add(new THREE.TorusGeometry(radius, 0.17, 5, 20).rotateX(Math.PI / 2), "steel", {at: [0, high, -6.2], shade: 0.6});
  for (let number = 0; number < 9; number += 1) {
    const a = (number / 9) * Math.PI * 2;
    pile.add(new THREE.CylinderGeometry(0.13, 0.13, 2.4, 5), "steel", {at: [Math.cos(a) * 2.0, 42.3, -6.2 + Math.sin(a) * 2.0], turn: [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22], shade: 0.6});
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
    mesh.castShadow = true;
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
  // an iron brazier on a foot at each side of the gate, so that its fire has something to stand in
  for (const x of [-13, 13]) {
    gate.add(new THREE.CylinderGeometry(1.5, 2.1, 0.7, 10), "dark", {at: [x, 0.35, -7]});
    gate.add(new THREE.CylinderGeometry(0.45, 0.6, 3.2, 8), "iron", {at: [x, 2.2, -7]});
    gate.add(new THREE.CylinderGeometry(2.0, 0.8, 1.3, 12), "iron", {at: [x, 4.4, -7]});
    for (let bar = 0; bar < 9; bar += 1) {
      const turn = (bar * Math.PI * 2) / 9;
      gate.add(box(0.3, 2.8, 0.3, 0.08), "dark", {at: [x + Math.sin(turn) * 2.0, 6.2, -7 + Math.cos(turn) * 2.0]});
    }
    gate.add(new THREE.TorusGeometry(2.0, 0.2, 6, 18).rotateX(Math.PI / 2), "iron", {at: [x, 7.4, -7]});
  }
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
    return [0.1, 0.5, 1.0, 0.6][side] + turn * 0.085 + random() * 0.1;
  });

  const place = new THREE.Object3D();
  place.rotation.order = "YXZ";
  const sink = new THREE.Matrix4().makeTranslation(0, -5000, 0);
  const tint = new THREE.Color();

  // `fallAt`: when the first segment falls (Infinity: never), `bend` how far the walls belly out now, `gone` the segments that have
  // burst into pieces, `swell` those that belly out further before they do
  group.show = (t, {fallAt = Infinity, bend = 0, gone = null, swell = null} = {}) => {
    meshList.forEach((mesh) => {
      mesh.geometry.attributes.aBend.needsUpdate = true;
      mesh.geometry.attributes.aOwn.needsUpdate = true;
    });
    placeList.forEach((spot, number) => {
      const age = t - (fallAt + afterList[number]);
      const share = clamp(age / 1.8);
      const angle = share ** 1.8 * 1.52 - (age > 1.8 ? Math.sin((age - 1.8) * 9) * 0.05 * Math.exp(-(age - 1.8) * 3) : 0);
      // a falling segment turns to point away from the middle of the yard, and every second one is thrown further: what lies
      // round the yard afterwards is a ring of petals, not four straight strips
      const off = Math.atan2(spot.x, spot.z) - spot.yaw;
      const fan = Math.atan2(Math.sin(off), Math.cos(off)) * share;
      const thrown = share * share * (number % 2 ? 24 : 6);
      const yaw = spot.yaw + fan;
      place.position.set(spot.x + Math.sin(yaw) * thrown, -share * 0.5 - (gone?.has(number) ? 5000 : 0), spot.z + Math.cos(yaw) * thrown);
      // a standing segment rocks with every stamp; a falling one twists as it tears free
      place.rotation.set(angle + bend * 0.11 * (1 - share), yaw, share * ((number % 3) - 1) * 0.08);
      place.updateMatrix();
      // the face that lies open to the sky catches the dawn
      tint.setRGB(1 + share * 5.5, 1 + share * 3.8, 1 + share * 2.4);
      meshList.forEach((mesh, variant) => {
        mesh.setMatrixAt(number, number % 2 === variant ? place.matrix : sink);
        mesh.setColorAt(number, tint);
        mesh.geometry.attributes.aBend.array[number] = (bend * (1 + 0.3 * ((number % 5) - 2) / 2) * (1 - share)) * (swell?.has(number) ? 1.7 : 1);
        mesh.geometry.attributes.aOwn.array[number] = spot.own;
      });
      slits.setMatrixAt(number, share > 0.25 || gone?.has(number) ? sink : place.matrix);
    });
    for (const mesh of [...meshList, slits]) mesh.instanceMatrix.needsUpdate = true;
    for (const mesh of meshList) mesh.instanceColor.needsUpdate = true;
  };
  group.segmentList = placeList.map((spot, number) => ({...spot, fallAfter: afterList[number]}));

  return group;
}
