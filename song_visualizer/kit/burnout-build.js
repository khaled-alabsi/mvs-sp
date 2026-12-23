// The houses of `burnout`'s city, built part by part so each front has depth: recessed windows, sills, ledges, balconies, fire stairs, pipes,
// awnings, shop fronts, cornices, slanted roofs, water tanks and masts. A front stands in the plane z = 0, looks towards +z and grows up from
// y = 0. Each house is one shape for its solid parts, one for its glass, one for what shines and one for the light that falls on the pavement.
import * as THREE from "three";
import {NOISE} from "./burnout-fire.js";

export const BANDS = 24;
// The surfaces of the solid parts, each drawn by its own rule
const PLASTER = 0, BRICK = 1, STONE = 2, METAL = 3, CLOTH = 4, TAR = 5;

// Gathers parts into one shape
function buildPile(extraSize) {
  const lists = {position: [], normal: [], uv: [], color: [], extra: []};
  const matrix = new THREE.Matrix4();
  const colour = new THREE.Color();
  const add = (geometry, {x = 0, y = 0, z = 0, turnX = 0, turnY = 0, turnZ = 0, tint = 0xffffff, extra = [0]} = {}) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.applyMatrix4(matrix.makeRotationFromEuler(new THREE.Euler(turnX, turnY, turnZ)).setPosition(x, y, z));
    colour.set(tint);
    const {position, normal, uv} = flat.attributes;
    for (let index = 0; index < position.count; index += 1) {
      lists.position.push(position.getX(index), position.getY(index), position.getZ(index));
      lists.normal.push(normal.getX(index), normal.getY(index), normal.getZ(index));
      lists.uv.push(uv.getX(index), uv.getY(index));
      lists.color.push(colour.r, colour.g, colour.b);
      lists.extra.push(...extra);
    }
    geometry.dispose();
  };
  const build = () => {
    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2], ["color", 3], ["extra", extraSize]]) {
      geometry.setAttribute(name === "extra" ? "aExtra" : name, new THREE.Float32BufferAttribute(lists[name], size));
    }
    return geometry;
  };

  return {add, build};
}

// `kind`: what stands there; returns {solid, glass, shine, spill, wide, high, niches}
export function buildHouse(kind, random) {
  const solid = buildPile(1);
  const glass = buildPile(4);
  const shine = buildPile(1);
  const spill = buildPile(1);
  const niches = [];
  const box = (wide, high, deep, x, y, z, tint, surface = PLASTER, more = {}) => solid.add(new THREE.BoxGeometry(wide, high, deep), {x, y, z, tint, extra: [surface], ...more});
  const rod = (radius, long, x, y, z, tint, more = {}) => solid.add(new THREE.CylinderGeometry(radius, radius, long, 8), {x, y, z, tint, extra: [METAL], ...more});
  const lamp = (wide, high, deep, x, y, z, tint, more = {}) => shine.add(new THREE.BoxGeometry(wide, high, deep), {x, y, z, tint, ...more});
  let windowNumber = 0;
  const pane = (wide, high, x, y, z, column, row, isShop = false, turnY = 0) => {
    windowNumber += 1;
    glass.add(new THREE.PlaneGeometry(wide, high), {x, y, z, turnY, extra: [column, row, (windowNumber * 0.618034) % 1, isShop ? 1 : 0]});
  };
  const pick = (list) => list[Math.floor(random() * list.length)];

  const IRON = 0x15151a;
  const palette = {
    brick: {wall: pick([0x6e2c20, 0x7c3a26, 0x552a26]), trim: 0xb0a48e, surface: BRICK},
    stone: {wall: pick([0x8e8270, 0x9a8c74, 0x6f6a66]), trim: 0xc4b8a0, surface: STONE},
    flats: {wall: pick([0x6a7078, 0x8a7a68, 0x50606a]), trim: 0x9a9690, surface: PLASTER},
    works: {wall: pick([0x5c2a22, 0x44302c]), trim: 0x80746a, surface: BRICK},
    sound: {wall: 0x23242c, trim: 0x6a6e7a, surface: PLASTER},
    glass: {wall: pick([0x26323e, 0x1e2a30, 0x303040]), trim: 0x8a94a4, surface: METAL},
  }[kind];
  const {wall, trim, surface} = palette;

  if (kind === "glass") {
    // A tower of steel and glass that steps back twice and ends in a slant
    const wide = 12 + random() * 3;
    let foot = 0;
    let half = wide / 2;
    let front = 0;
    for (const [floors, inset] of [[7 + Math.floor(random() * 4), 0], [4 + Math.floor(random() * 4), 1.2], [3 + Math.floor(random() * 3), 2.6]]) {
      half = wide / 2 - inset;
      front = -inset;
      const high = floors * 3.4;
      box(half * 2, high, 8, 0, foot + high / 2, front - 4.3, wall, METAL);
      const bays = Math.floor(half * 2 / 1.7);
      for (let row = 0; row < floors; row += 1) {
        box(half * 2 + 0.2, 0.55, 0.5, 0, foot + row * 3.4 + 0.27, front - 0.05, trim, METAL);
        for (let bay = 0; bay < bays; bay += 1) pane(half * 2 / bays - 0.08, 2.85, -half + (bay + 0.5) * half * 2 / bays, foot + row * 3.4 + 1.97, front - 0.22, bay, Math.round(foot / 3.4) + row);
      }
      for (let bay = 0; bay <= bays; bay += 1) box(0.11, high, 0.42, -half + bay * half * 2 / bays, foot + high / 2, front - 0.05, trim, METAL);
      box(half * 2 + 0.5, 0.35, 0.8, 0, foot + high, front, trim, METAL);
      lamp(half * 2 + 0.4, 0.07, 0.07, 0, foot + high + 0.2, front + 0.42, 0x2a6ac0);
      foot += high;
    }
    const crown = new THREE.BoxGeometry(half * 2, 5, 6);
    const spots = crown.attributes.position;
    for (let index = 0; index < spots.count; index += 1) if (spots.getY(index) > 0 && spots.getX(index) > 0) spots.setY(index, 0.2);
    crown.computeVertexNormals();
    solid.add(crown, {y: foot + 2.5, z: front - 3.5, tint: wall, extra: [METAL]});
    rod(0.09, 9, -half + 1, foot + 8, front - 3, IRON);
    lamp(0.25, 0.25, 0.25, -half + 1, foot + 12.6, front - 3, 0xff2010);
    return {solid: solid.build(), glass: glass.build(), shine: shine.build(), spill: spill.build(), wide, high: foot, niches};
  }

  const isSound = kind === "sound";
  const floors = kind === "works" ? 4 : 4 + Math.floor(random() * 4);
  const bays = isSound ? 2 : kind === "works" ? 3 : 3 + Math.floor(random() * 2);
  const floorHigh = kind === "works" ? 3.9 : isSound ? 4.6 : 3.2;
  const bayWide = isSound ? 4.4 : kind === "works" ? 3.4 : 2.5;
  const wide = bays * bayWide + 0.8;
  const ground = 4.4;
  const high = ground + floors * floorHigh;
  const winWide = isSound ? 3.6 : kind === "works" ? 2.4 : 1.35;
  const winHigh = isSound ? 3.9 : kind === "works" ? 2.7 : 1.9;
  const leftAt = (bay) => -wide / 2 + 0.4 + (bay + 0.5) * bayWide;

  // The body behind, then the front as piers and bands round each opening, so every window lies deep in the wall
  box(wide - 0.1, high, 7, 0, high / 2, -4, wall, surface);
  // The back, seen from the roofs and when the street stands up: windows, a ledge at each floor and two drain pipes
  for (let floor = 0; floor < floors; floor += 1) {
    const y = ground + floor * floorHigh;
    box(wide, 0.18, 0.2, 0, y, -7.56, trim, STONE);
    for (let bay = 0; bay < bays; bay += 1) {
      pane(1.2, 1.7, leftAt(bay), y + floorHigh / 2, -7.52, bay, floor + 9, false, Math.PI);
      box(1.45, 0.12, 0.2, leftAt(bay), y + floorHigh / 2 - 0.92, -7.57, trim, STONE);
    }
  }
  for (const side of [-1, 1]) rod(0.09, high, side * (wide / 2 - 0.35), high / 2, -7.62, IRON);
  for (let bay = 0; bay <= bays; bay += 1) {
    const edge = bay === 0 || bay === bays ? (bayWide - winWide) / 2 + 0.4 : bayWide - winWide;
    const x = bay === 0 ? -wide / 2 + edge / 2 : bay === bays ? wide / 2 - edge / 2 : -wide / 2 + 0.4 + bay * bayWide;
    box(edge, high - ground, 0.55, x, ground + (high - ground) / 2, -0.27, wall, surface);
  }
  for (let floor = 0; floor <= floors; floor += 1) {
    const y = ground + floor * floorHigh;
    box(wide, floorHigh - winHigh, 0.56, 0, y - (floor === floors ? (floorHigh - winHigh) / 2 : 0), -0.27, wall, surface);
    if (floor === floors) continue;
    for (let bay = 0; bay < bays; bay += 1) {
      const x = leftAt(bay);
      const middle = y + (floorHigh - winHigh) / 2 + winHigh / 2;
      if (isSound) {
        niches.push({x, y: middle, z: -0.05, size: floor % 3 === 2 ? 1.2 : 1.5});
        box(winWide, winHigh, 0.1, x, middle, -0.5, 0x0c0c10);
        for (const side of [-1, 1]) {
          box(0.16, winHigh + 0.3, 0.5, x + side * winWide / 2, middle, 0.05, trim, METAL);
          box(winWide + 0.3, 0.16, 0.5, x, middle + side * winHigh / 2, 0.05, trim, METAL);
        }
        lamp(winWide - 0.4, 0.07, 0.07, x, middle - winHigh / 2 + 0.14, 0.22, 0x8a2a70);
        continue;
      }
      pane(winWide, winHigh, x, middle, -0.46, bay, floor);
      box(0.07, winHigh, 0.08, x, middle, -0.42, IRON, METAL);
      box(winWide, 0.07, 0.08, x, middle + winHigh * 0.18, -0.41, IRON, METAL);
      box(winWide + 0.34, 0.16, 0.34, x, middle - winHigh / 2 - 0.06, 0.1, trim, STONE);
      box(winWide + 0.24, 0.26, 0.2, x, middle + winHigh / 2 + 0.11, 0.05, trim, STONE);
      if (kind === "stone" && random() < 0.35) box(winWide + 0.6, 0.2, 0.5, x, middle + winHigh / 2 + 0.36, 0.18, trim, STONE);
      if (random() < 0.12) box(0.75, 0.5, 0.4, x + 0.2, middle - winHigh / 2 + 0.2, 0.18, 0x8a8c90, METAL);
      if (random() < 0.08) box(0.5, winHigh, 0.06, x - winWide / 2 - 0.3, middle, 0.07, 0x1f4038, CLOTH);
    }
    if (kind === "stone" && floor % 2 === 1) box(wide + 0.3, 0.2, 0.42, 0, y + 0.1, 0.1, trim, STONE);
  }

  // Balconies with iron rails
  if (kind === "flats" || kind === "stone") {
    for (let floor = 1; floor < floors; floor += kind === "flats" ? 1 : 2) {
      const bay = (floor + 1) % bays;
      const span = kind === "stone" ? bayWide * 2 - 0.3 : bayWide - 0.1;
      const x = Math.min(leftAt(bay) + (span - bayWide) / 2, wide / 2 - span / 2);
      const y = ground + floor * floorHigh + 0.25;
      box(span, 0.16, 1.05, x, y, 0.5, trim, STONE);
      box(span, 0.07, 0.07, x, y + 1.0, 1.0, IRON, METAL);
      for (let post = 0; post <= span / 0.3; post += 1) box(0.035, 0.95, 0.035, x - span / 2 + post * 0.3, y + 0.5, 1.0, IRON, METAL);
      for (const side of [-1, 1]) box(0.05, 0.06, 1.0, x + side * span / 2, y + 1.0, 0.5, IRON, METAL);
    }
  }
  // A fire stair zigzags down the brick fronts
  if (kind === "brick") {
    const x = leftAt(bays - 2) + bayWide / 2;
    for (let floor = 1; floor < floors; floor += 1) {
      const y = ground + floor * floorHigh + 0.05;
      box(4.4, 0.09, 1.0, x, y, 0.55, IRON, METAL);
      box(4.4, 0.06, 0.06, x, y + 1.05, 1.05, IRON, METAL);
      for (let post = 0; post <= 11; post += 1) box(0.04, 1.05, 0.04, x - 2.2 + post * 0.4, y + 0.53, 1.05, IRON, METAL);
      const side = floor % 2 ? 1 : -1;
      const long = Math.hypot(floorHigh, 2.8);
      for (const z of [0.35, 0.85]) box(long, 0.1, 0.06, x, y - floorHigh / 2, z, IRON, METAL, {turnZ: side * Math.atan2(floorHigh, 2.8)});
      if (floor > 1) for (let step = 1; step < 9; step += 1) box(0.28, 0.04, 0.55, x + side * (step / 9 - 0.5) * 2.8, y - floorHigh + step / 9 * floorHigh, 0.6, IRON, METAL);
    }
  }
  // Pipes down the front
  for (const x of [-wide / 2 + 0.22, ...(random() < 0.5 ? [wide / 2 - 0.5] : [])]) {
    rod(0.09, high - 0.5, x, high / 2, 0.14, 0x3a3a40);
    for (let y = 2; y < high - 1; y += 3.4) box(0.28, 0.12, 0.2, x, y, 0.1, IRON, METAL);
  }

  // The ground floor: shop windows lit from inside, a door, an awning, a sign board, and the light on the pavement
  const shops = isSound ? 1 : 2;
  box(wide, 0.6, 0.75, 0, ground - 0.15, -0.2, trim, STONE);
  box(wide, 0.5, 0.6, 0, 0.25, -0.25, 0x222228, STONE);
  for (let number = 0; number <= shops; number += 1) box(number === 0 || number === shops ? 0.7 : 0.55, ground, 0.6, -wide / 2 + 0.35 + number * (wide - 0.7) / shops, ground / 2, -0.25, wall, surface);
  for (let number = 0; number < shops; number += 1) {
    const span = (wide - 0.7) / shops - 0.55;
    const x = -wide / 2 + 0.35 + (number + 0.5) * (wide - 0.7) / shops;
    const isShut = random() < 0.25;
    if (isShut) {
      for (let slat = 0; slat < 14; slat += 1) box(span, 0.2, 0.09, x, 0.6 + slat * 0.22, -0.3 + (slat % 2) * 0.03, 0x50525c, METAL);
    } else {
      pane(span, 2.9, x, 1.95, -0.45, number, 0, true);
      for (const at of [-0.5, -0.17, 0.22, 0.5]) box(0.09, 2.95, 0.14, x + at * span, 1.95, -0.4, IRON, METAL);
      box(span, 0.09, 0.14, x, 2.75, -0.4, IRON, METAL);
      spill.add(new THREE.PlaneGeometry(span + 2.4, 4.6), {x, y: 0.29, z: 1.9, turnX: -Math.PI / 2, tint: pick([0xffa050, 0xffc080, 0x80b0ff, 0xff70a0])});
    }
    const cloth = pick([0x7a1420, 0x14404a, 0x6a4a10, 0x2a1a48]);
    if (random() < 0.7) {
      box(span + 0.3, 0.08, 1.55, x, 3.55, 0.6, cloth, CLOTH, {turnX: 0.36});
      for (let flap = 0; flap < span / 0.45; flap += 1) box(0.36, 0.3, 0.04, x - span / 2 + 0.2 + flap * 0.45, 3.1, 1.32, cloth, CLOTH);
    }
    box(span * 0.8, 0.55, 0.14, x, 3.95, 0.12, 0x101014);
    const ink = pick([0xff2a80, 0x20c8ff, 0xffa020, 0x60ff90]);
    for (let glyph = 0; glyph < 5; glyph += 1) {
      const gx = x - span * 0.3 + glyph * span * 0.15;
      if (random() < 0.5) shine.add(new THREE.TorusGeometry(0.15, 0.025, 6, 16, Math.PI * (1 + random())), {x: gx, y: 3.95, z: 0.22, turnZ: random() * 6, tint: ink});
      else lamp(0.3, 0.05, 0.04, gx, 3.95 + (random() - 0.5) * 0.2, 0.22, ink, {turnZ: (random() - 0.5) * 1.2});
    }
  }

  // The roof: a cornice on brackets, then what stands on it
  box(wide + 0.55, 0.34, 0.85, 0, high + 0.05, 0.05, trim, STONE);
  box(wide + 0.25, 0.18, 0.55, 0, high - 0.26, 0.05, trim, STONE);
  for (let x = -wide / 2 + 0.3; x < wide / 2; x += 0.75) box(0.18, 0.3, 0.4, x, high - 0.42, 0.14, trim, STONE);
  if (kind === "stone") {
    // A slanted roof with small windows standing out of it
    box(wide, 3, 0.4, 0, high + 1.55, -0.9, 0x23303a, TAR, {turnX: -0.42});
    for (let bay = 0; bay < bays; bay += 2) {
      box(1.3, 1.5, 0.9, leftAt(bay), high + 1.4, -0.65, trim, STONE);
      pane(0.85, 1.0, leftAt(bay), high + 1.35, -0.18, bay, floors);
      box(1.55, 0.16, 1.15, leftAt(bay), high + 2.22, -0.65, 0x23303a, TAR);
    }
    for (const x of [-wide / 3, wide / 3.5]) box(0.7, 2.2, 0.7, x, high + 3.4, -2.2, 0x6a3a2c, BRICK);
  } else if (random() < 0.65) {
    // A water tank on legs
    const x = (random() - 0.5) * (wide - 4);
    for (const [dx, dz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) rod(0.07, 2.2, x + dx, high + 1.2, -2.6 + dz, IRON);
    solid.add(new THREE.CylinderGeometry(1.35, 1.35, 2.3, 20), {x, y: high + 3.45, z: -2.6, tint: 0x5a3c26, extra: [METAL]});
    for (const y of [2.6, 3.45, 4.3]) solid.add(new THREE.TorusGeometry(1.36, 0.035, 6, 32), {x, y: high + y, z: -2.6, turnX: Math.PI / 2, tint: IRON, extra: [METAL]});
    solid.add(new THREE.ConeGeometry(1.5, 0.8, 20), {x, y: high + 5.0, z: -2.6, tint: 0x302018, extra: [TAR]});
  }
  if (random() < 0.55) {
    const x = (random() - 0.5) * (wide - 2);
    rod(0.05, 5.5, x, high + 2.8, -1.4, IRON);
    for (const [y, long] of [[4.2, 1.5], [3.6, 1.1], [3.0, 0.8]]) rod(0.025, long, x, high + y, -1.4, IRON, {turnZ: Math.PI / 2 + 0.12});
  }

  return {solid: solid.build(), glass: glass.build(), shine: shine.build(), spill: spill.build(), wide, high, niches};
}

// The materials of the houses. `uniforms` holds the moment, the beat, the bands, the lamp colour and the sign colours.
export function buildHouseMaterials(uniforms) {
  const solid = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.82, metalness: 0.08});
  solid.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aExtra; attribute vec3 aTone; varying float vKind, vHigh; varying vec3 vLocal, vTone, vFace;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvKind = aExtra; vLocal = position + aTone.x * 17.0; vHigh = position.y; vTone = aTone; vFace = normal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float now, beat, sun, festival; uniform vec3 lampColour, other, tint; varying float vKind, vHigh; varying vec3 vLocal, vTone, vFace;
        ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 at = abs(vFace.z) > 0.5 ? vLocal.xy : abs(vFace.x) > 0.5 ? vLocal.zy : vLocal.xz;
        float fine = clamp(1.0 - (fwidth(at.x) + fwidth(at.y)) * 5.0, 0.0, 1.0);
        float kind = floor(vKind + 0.5);
        if (kind == 1.0 || kind == 2.0) {
          vec2 size = kind == 1.0 ? vec2(0.42, 0.15) : vec2(1.1, 0.5);
          vec2 cell = at / size; cell.x += 0.5 * mod(floor(cell.y), 2.0);
          vec2 in_ = abs(fract(cell) - 0.5) * size;
          float joint = max(smoothstep(size.x * 0.5 - 0.03, size.x * 0.5 - 0.008, in_.x), smoothstep(size.y * 0.5 - 0.03, size.y * 0.5 - 0.008, in_.y));
          diffuseColor.rgb *= 1.0 + (chance2(floor(cell)) - 0.5) * (kind == 1.0 ? 0.55 : 0.28) * fine;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.29, 0.26), joint * fine * (kind == 1.0 ? 0.65 : 0.35));
        }
        if (kind == 4.0) diffuseColor.rgb *= 0.8 + 0.3 * step(0.5, fract(at.x * 2.2));
        diffuseColor.rgb *= 0.72 + torn(at * 0.55) * 0.55;
        diffuseColor.rgb *= 1.0 - smoothstep(0.52, 0.85, soft2(vec2(at.x * 2.6, at.y * 0.18))) * 0.42;       // rain has drawn streaks
        diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.0, 1.6, vHigh));`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif (floor(vKind + 0.5) == 3.0) roughnessFactor = 0.34;")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nif (floor(vKind + 0.5) == 3.0) metalnessFactor = 0.75;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float lit_ = max(step(vTone.z, now), step(vTone.x, festival * 1.3 - 0.2));
        // Chorus by chorus the fronts are flooded from the pavement in colour, and what is lit stays lit
        float flood = smoothstep(fract(vTone.x * 7.31 + vTone.y * 2.3) * 0.75, fract(vTone.x * 7.31 + vTone.y * 2.3) * 0.75 + 0.2, pow(festival, 0.6));
        totalEmissiveRadiance += (diffuseColor.rgb * 1.3 + 0.05) * mix(mix(tint, other, fract(vTone.x * 5.7)), lampColour, step(0.6, fract(vTone.y * 9.1)))
                                 * flood * (0.55 + 0.65 * exp(-vHigh * 0.07) + beat * 0.25) * (0.8 + festival * 1.3);
        float street = exp(-max(vHigh - 1.0, 0.0) * 0.2) * (0.55 + 0.45 * sin(vLocal.x * 0.34 + vTone.x * 9.0));
        totalEmissiveRadiance += diffuseColor.rgb * lampColour * street * (0.18 + lit_ * 0.75);                // the street lamps reach up the fronts
        totalEmissiveRadiance += diffuseColor.rgb * other * exp(-abs(vHigh - 11.0) * 0.22) * lit_ * (0.1 + beat * 0.3);`);
  };
  solid.customProgramCacheKey = () => "burnout house";

  const glass = new THREE.MeshStandardMaterial({color: 0x080b12, roughness: 0.07, metalness: 0.85});
  glass.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aExtra; attribute vec3 aTone; varying vec4 vWin; varying vec2 vPane; varying vec3 vTone;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWin = aExtra; vPane = uv; vTone = aTone;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float now, beat, festival, level[${BANDS}]; uniform vec3 tint, other; varying vec4 vWin; varying vec2 vPane; varying vec3 vTone;
        ${NOISE}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          float one = chance2(vec2(vWin.z * 91.0 + floor(vTone.x * 61.0), vWin.y));
          float two = fract(one * 17.31), three = fract(one * 53.7);
          float lit = max(step(vTone.z, now), step(vTone.x, festival * 1.3 - 0.2));
          float share = mix(0.14, mix(0.62, 0.93, festival), lit);
          vec3 room = vec3(0.0);
          vec3 warm = mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.78, 0.5), two);
          if (vWin.w > 0.5) {
            float shelf = step(0.72, fract(vPane.y * 4.0)) * step(vPane.y, 0.75);
            float wares = step(0.45, soft2(vec2(vPane.x * 26.0 + vTone.x * 50.0, floor(vPane.y * 4.0) * 7.0))) * step(fract(vPane.y * 4.0), 0.6) * step(vPane.y, 0.75);
            room = warm * (0.3 + 0.55 * vPane.y) * (1.0 - shelf * 0.55) * (1.0 - wares * 0.7) + warm * exp(-length((vPane - vec2(0.5, 0.95)) * vec2(3.0, 9.0))) * 1.4;
            room *= 0.45 + lit * 0.75;
          } else if (one < share) {
            float low = 0.45 + 0.55 * vPane.y;
            if (two < 0.3) {                                                         // curtains drawn part of the way, in folds
              float open = 0.12 + three * 0.36;
              float drape = step(abs(vPane.x - 0.5), open);
              vec3 cloth = mix(vec3(0.8, 0.25, 0.12), vec3(0.7, 0.62, 0.4), three) * (0.45 + 0.3 * sin(vPane.x * 46.0 + three * 6.0));
              room = mix(cloth * 0.75, warm * low * 0.8, drape);
            } else if (two < 0.55) {                                                 // blinds
              float slat = smoothstep(0.25, 0.6, fract(vPane.y * 13.0));
              room = warm * mix(0.12, 0.75, slat) * step(vPane.y, 1.0) * (vPane.y > 0.25 + three * 0.5 ? 1.0 : 1.35);
            } else if (two < 0.82) {                                                 // a room with a lamp and furniture
              room = warm * 0.22 * low + warm * exp(-length((vPane - vec2(0.25 + three * 0.5, 0.72)) * vec2(1.3, 1.0)) * 7.0) * 1.6;
              float thing = step(vPane.y, 0.18 + 0.2 * step(0.5, soft2(vec2(vPane.x * 5.0 + three * 30.0, 2.0))));
              room *= 1.0 - thing * 0.85;
            } else room = vec3(0.16, 0.3, 0.55) * (0.6 + 0.5 * soft2(vec2(now * 5.0, three * 40.0))) * low;
            room *= (0.5 + three * 0.6) * (1.0 + festival * 0.45);
            // On some fronts every window burns in the same colour
            if (fract(vTone.x * 13.7 + vTone.y * 5.1) < festival * festival * 0.55) room = mix(tint, other, fract(vTone.y * 7.0)) * (0.45 + beat * 0.3) * low;
          }
          // Some fronts are an equalizer: their floors fill with light up to the height of a band
          if (vTone.x > 0.62 && vWin.w < 0.5) {
            float band = fract(vWin.x * 0.19 + vTone.y);
            float reach = pow(level[int(band * ${BANDS - 1}.0)], 1.5) * 15.0;
            if (vWin.y < reach && lit > 0.5) room = mix(tint, other, clamp(vWin.y / max(reach, 1.0), 0.0, 1.0)) * (0.35 + beat * 0.6) * (0.35 + 0.65 * step(0.3, fract(vPane.y * 5.0)));
          }
          float frame = smoothstep(0.0, 0.05, vPane.x) * smoothstep(1.0, 0.95, vPane.x) * smoothstep(1.0, 0.92, vPane.y);
          totalEmissiveRadiance += room * (0.25 + 0.75 * frame);
        }`);
  };
  glass.customProgramCacheKey = () => "burnout glass";

  const shine = new THREE.MeshStandardMaterial({color: 0x000000, vertexColors: true, roughness: 1});
  shine.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aTone; varying vec3 vTone;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTone = aTone;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float now, beat, festival; varying vec3 vTone;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat since_ = now - vTone.z;\nbool isLit_ = since_ >= 0.0 || vTone.x < festival * 1.3 - 0.2;\ntotalEmissiveRadiance += vColor.rgb * (!isLit_ ? 0.05 : (1.3 + beat * 1.4 + 2.0 * exp(-abs(since_) * 4.0)) * (1.0 + festival * 0.7));");
  };
  shine.customProgramCacheKey = () => "burnout shine";

  const spill = new THREE.MeshStandardMaterial({color: 0x000000, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, roughness: 1});
  spill.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPool;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPool = uv;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vPool;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\nvec2 p = (vPool - vec2(0.5, 0.75)) * vec2(2.1, 1.35);\ngl_FragColor = vec4(vColor.rgb * pow(max(0.0, 1.0 - length(p)), 1.6) * 0.3, 1.0);");
  };
  spill.customProgramCacheKey = () => "burnout spill";

  return {solid, glass, shine, spill};
}

// Puts houses at their places. `list`: [{house, x, y, z, turn, scale, seed, band, from}], `houses`: the built shapes
export function placeHouses(list, houses, materials) {
  const group = new THREE.Group();
  const holder = new THREE.Object3D();
  houses.forEach((house, number) => {
    const own = list.filter((item) => item.house === number);
    if (!own.length) return;
    const tones = new THREE.InstancedBufferAttribute(new Float32Array(own.flatMap(({seed, band, from}) => [seed, band, from])), 3);
    for (const part of ["solid", "glass", "shine", "spill"]) {
      if (!house[part].attributes.position.count) continue;
      const geometry = house[part].clone();
      geometry.setAttribute("aTone", tones);
      const mesh = new THREE.InstancedMesh(geometry, materials[part], own.length);
      own.forEach(({x, y, z, turn, scale = 1}, index) => {
        holder.position.set(x, y, z);
        holder.rotation.set(0, turn, 0);
        holder.scale.setScalar(scale);
        holder.updateMatrix();
        mesh.setMatrixAt(index, holder.matrix);
      });
      mesh.computeBoundingSphere();
      if (part === "solid") mesh.receiveShadow = true;
      group.add(mesh);
    }
  });

  return group;
}
