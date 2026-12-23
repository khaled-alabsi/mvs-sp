// The black steam locomotive of the effect `locomotive`: a machine of our own design, with wheels and rods that move as they do in truth.
// The rails' tops are at y = 0, the engine looks to +z and stands still; the world moves past it.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const DRIVER_RADIUS = 3;
const DRIVER_Z = [-5.8, 0.8, 7.4];
const CRANK = 1.3;
const MAIN_ROD = 8.4;
const RAIL_X = 2.5;
// The blades of the iron front swing on this ring when the engine goes through a mountain
const DRILL_CENTRE = V(0, 4.6, 18.6);

// Metal with soot, oil, scratches and rust drawn from the point's own place, and a rim of light so it never sinks into the dark
export function buildMetal(colour, {metalness = 0.8, roughness = 0.45, wear = 1, rust = 0, rim = null, glow = 0, glowColour = 0x000000} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, metalness, roughness, emissive: glowColour, emissiveIntensity: glow});
  const uniforms = {rimColour: rim ?? {value: new THREE.Color(0x6f8fc0)}};
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vSpot = position;
        #ifdef USE_INSTANCING
          vSpot += instanceMatrix[3].xyz;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 rimColour; varying vec3 vSpot;
        float bit(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float soft(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(bit(i), bit(i + vec3(1, 0, 0)), f.x), mix(bit(i + vec3(0, 1, 0)), bit(i + vec3(1, 1, 0)), f.x), f.y),
                     mix(mix(bit(i + vec3(0, 0, 1)), bit(i + vec3(1, 0, 1)), f.x), mix(bit(i + vec3(0, 1, 1)), bit(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float near = clamp(1.5 - length(vViewPosition) / 60.0, 0.0, 1.0);
        float dirt = soft(vSpot * 0.7) * 0.6 + soft(vSpot * 2.9) * 0.4;
        float runs = soft(vec3(vSpot.x * 3.0, vSpot.y * 0.35, vSpot.z * 3.0));          // streaks of oil and rain down the sides
        float scratch = smoothstep(0.84, 0.95, soft(vec3(vSpot.x * 5.0, vSpot.y * 17.0, vSpot.z * 6.0))) * near * ${(wear * 0.6).toFixed(2)};
        diffuseColor.rgb *= 1.0 + (dirt - 0.5) * ${(0.9 * wear).toFixed(2)} + (runs - 0.5) * ${(0.5 * wear).toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.43, 0.45), scratch * 0.55);
        float rusty = smoothstep(0.62, 0.78, soft(vSpot * 1.3 + 9.0) * 0.7 + soft(vSpot * 7.0) * 0.3) * ${rust.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.07, 0.025), rusty);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (soft(vSpot * 1.7) - 0.5) * ${(0.55 * wear).toFixed(2)} + rusty * 0.4 - scratch * 0.2, 0.12, 1.0);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          float tall = (soft(vSpot * 5.0) * 0.012 + soft(vSpot * 1.6) * 0.02) * ${wear.toFixed(2)} * near;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(tall) * r1 + dFdy(tall) * r2) + normal * 1e-6);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += rimColour * pow(clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 3.5) * 0.5;`);
  };
  material.customProgramCacheKey = () => `locomotive-metal-${wear}-${rust}`;
  return material;
}

// Gathers the still parts by material, so each material is drawn in one go
function buildStock() {
  const dict = new Map();
  const stock = {
    add(material, geometry, x = 0, y = 0, z = 0, turn = [0, 0, 0], scale = 1) {
      const one = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      one.deleteAttribute("uv");
      one.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(1, 1, 1).multiply(scale.isVector3 ? scale : V(scale, scale, scale))));
      if (!dict.has(material)) dict.set(material, []);
      dict.get(material).push(one);
    },
    into(group) {
      for (const [material, list] of dict) {
        const mesh = new THREE.Mesh(mergeGeometries(list), material);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
      }
      return group;
    },
  };
  return stock;
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rod = (radius, length, sides = 14) => new THREE.CylinderGeometry(radius, radius, length, sides);
const taper = (top, bottom, length, sides = 14) => new THREE.CylinderGeometry(top, bottom, length, sides);
const ring = (radius, thick, sides = 48) => new THREE.TorusGeometry(radius, thick, 8, sides);
const turned = (points, sides = 36) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const pipe = (points, radius, segments = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((point) => V(...point))), segments, radius, 8);
// A flat plate cut to an outline, `deep` thick along z, its edges eased
const plate = (points, deep, holes = [], bevel = 0.04) => {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x, y, radius] of holes) shape.holes.push(new THREE.Path().absarc(x, y, radius, 0, Math.PI * 2, true));
  return new THREE.ExtrudeGeometry(shape, {depth: deep, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 14}).translate(0, 0, -deep / 2);
};

// A flat steel rod with a round eye at each end, along +z from 0 to `length`, seen from the side
function buildLink(length, thick, deep, eye, material, pin) {
  const shape = new THREE.Shape();
  const half = thick / 2;
  const neck = Math.asin(half / eye);
  shape.absarc(0, 0, eye, neck, Math.PI * 2 - neck, false);
  shape.lineTo(length - Math.cos(neck) * eye, -half);
  shape.absarc(length, 0, eye, Math.PI + neck, Math.PI - neck + Math.PI * 2, false);
  shape.lineTo(Math.cos(neck) * eye, half);
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: deep, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 20});
  geometry.translate(0, 0, -deep / 2).rotateY(-Math.PI / 2);
  const link = new THREE.Group();
  const bar = new THREE.Mesh(geometry, material);
  bar.castShadow = bar.receiveShadow = true;
  link.add(bar);
  for (const z of [0, length]) {
    const boss = new THREE.Mesh(rod(eye * 0.55, deep + 0.3, 18).rotateZ(Math.PI / 2), pin);
    const cap = new THREE.Mesh(rod(eye * 0.28, deep + 0.5, 6).rotateZ(Math.PI / 2), pin);
    boss.position.z = cap.position.z = z;
    link.add(boss, cap);
  }
  // Puts the two eyes on two points of the side's plane
  link.join = (ay, az, by, bz, x) => {
    link.position.set(x, ay, az);
    link.rotation.x = -Math.atan2(by - ay, bz - az);
  };
  return link;
}

// A spoked wheel with a flanged tyre, its axle along x. `side` is +1 or -1: the face that shows
function buildWheel(radius, spokes, side, look, weighted) {
  const stock = buildStock();
  const tyre = turned([[radius - 0.42, -0.24], [radius - 0.02, -0.24], [radius, -0.1], [radius, 0.2], [radius + 0.2, 0.24], [radius + 0.2, 0.34], [radius - 0.42, 0.34], [radius - 0.42, -0.24]], 72);
  stock.add(look.iron, tyre, 0, 0, 0, [0, 0, side * Math.PI / 2]);
  stock.add(look.polish, ring(radius - 0.05, 0.05, 80), side * 0.25, 0, 0, [0, Math.PI / 2, 0]);
  stock.add(look.red, ring(radius - 0.45, 0.1, 72), side * 0.16, 0, 0, [0, Math.PI / 2, 0]);
  const hub = radius * 0.22;
  for (let number = 0; number < spokes; number += 1) {
    const turn = (number / spokes) * Math.PI * 2;
    const long = radius - 0.45 - hub * 0.6;
    const mid = hub * 0.6 + long / 2;
    stock.add(look.red, taper(radius * 0.035, radius * 0.065, long, 8), 0, Math.cos(turn) * mid, Math.sin(turn) * mid, [turn, 0, 0], V(1.25, 1, 1));
  }
  stock.add(look.black, rod(hub, 0.56, 28), side * 0.04, 0, 0, [0, 0, Math.PI / 2]);
  stock.add(look.brass, rod(hub * 0.5, 0.72, 20), side * 0.1, 0, 0, [0, 0, Math.PI / 2]);
  for (let number = 0; number < 10; number += 1) {
    const turn = (number / 10) * Math.PI * 2;
    stock.add(look.polish, rod(0.055, 0.1, 6), side * 0.36, Math.cos(turn) * hub * 0.76, Math.sin(turn) * hub * 0.76, [0, 0, Math.PI / 2]);
  }
  if (weighted) {
    // The counterweight opposite the crank pin, a crescent between the spokes
    const out = [];
    for (let number = 0; number <= 16; number += 1) out.push([Math.cos(Math.PI * (1.18 + 0.64 * number / 16)) * (radius - 0.5), Math.sin(Math.PI * (1.18 + 0.64 * number / 16)) * (radius - 0.5)]);
    out.push([radius * 0.25, -radius * 0.46], [-radius * 0.25, -radius * 0.46]);
    stock.add(look.black, plate(out, 0.3), side * 0.08, 0, 0, [0, Math.PI / 2, 0]);
    stock.add(look.black, plate([[-hub * 0.7, 0], [hub * 0.7, 0], [0.34, CRANK], [-0.34, CRANK]], 0.3), side * 0.2, 0, 0, [0, Math.PI / 2, 0]);
    stock.add(look.polish, rod(0.3, 0.7, 18), side * 0.45, CRANK, 0, [0, 0, Math.PI / 2]);
  }
  return stock.into(new THREE.Group());
}

// Rows of round rivet heads, gathered and drawn as one
function buildRivets(material) {
  const list = [];
  return {
    at(x, y, z, size = 0.075) { list.push([x, y, z, size]); },
    line(from, to, count, size) { for (let number = 0; number < count; number += 1) this.at(...from.map((value, axis) => mix(value, to[axis], count > 1 ? number / (count - 1) : 0)), size); },
    round(z, y, radius, count, size) { for (let number = 0; number < count; number += 1) this.at(Math.cos((number / count) * Math.PI * 2) * radius, y + Math.sin((number / count) * Math.PI * 2) * radius, z, size); },
    into(group) {
      const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), material, list.length);
      const spot = new THREE.Object3D();
      list.forEach(([x, y, z, size], number) => {
        spot.position.set(x, y, z);
        spot.scale.setScalar(size);
        spot.updateMatrix();
        mesh.setMatrixAt(number, spot.matrix);
      });
      group.add(mesh);
    },
  };
}

// The maker's plate on the boiler's side, the only writing in the world
function buildNamePlate(look) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, {width: 1024, height: 320});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#a87f38";
  pen.fillRect(0, 0, 1024, 320);
  pen.strokeStyle = "#4a3210";
  pen.lineWidth = 16;
  pen.strokeRect(30, 30, 964, 260);
  pen.fillStyle = "#2a1c08";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "bold 170px Georgia, serif";
  pen.fillText("PJ ABSI", 512, 168);
  for (const [x, y] of [[62, 62], [962, 62], [62, 258], [962, 258]]) { pen.beginPath(); pen.arc(x, y, 17, 0, 7); pen.fill(); }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.75), new THREE.MeshStandardMaterial({map: picture, emissive: 0xffffff, emissiveMap: picture, emissiveIntensity: 0.22, metalness: 0.7, roughness: 0.34}));
}

// One iron wagon. `last` carries the swinging lantern
function buildCar(look, random, last) {
  const group = new THREE.Group();
  const stock = buildStock();
  const rivets = buildRivets(look.iron);
  stock.add(look.black, box(6.2, 3.8, 9), 0, 4.6, 0);
  stock.add(look.iron, turned([[3.3, 0], [2.7, 0.7], [1.4, 1.15], [0, 1.28]], 4), 0, 6.5, 0, [0, Math.PI / 4, 0], V(1.34, 1, 1.94));
  stock.add(look.iron, box(6.8, 0.5, 9.8), 0, 2.55, 0);
  for (const side of [-1, 1]) {
    for (let number = 0; number < 6; number += 1) {
      const z = -4.2 + number * 1.68;
      stock.add(look.iron, box(0.2, 3.9, 0.3), side * 3.18, 4.6, z);
      rivets.line([side * 3.3, 2.9, z], [side * 3.3, 6.3, z], 8, 0.07);
    }
    for (let number = 0; number < 5; number += 1) stock.add(look.ember, box(0.08, 0.7, 0.85), side * 3.11, 5.2, -3.36 + number * 1.68);
    stock.add(look.brass, rod(0.07, 9.2), side * 3.45, 2.95, 0, [Math.PI / 2, 0, 0]);
  }
  stock.into(group);
  rivets.into(group);
  group.wheelList = [];
  for (const z of [-3.2, 3.2]) {
    for (const side of [-1, 1]) {
      const wheel = buildWheel(1.25, 8, side, look, false);
      wheel.position.set(side * RAIL_X, 1.25, z);
      group.add(wheel);
      group.wheelList.push(wheel);
    }
  }
  if (last) {
    const lantern = new THREE.Group();
    const cage = buildStock();
    cage.add(look.iron, rod(0.03, 1.2), 0, -0.6, 0);
    cage.add(look.brass, taper(0.18, 0.5, 0.35, 6), 0, -1.3, 0);
    cage.add(look.brass, rod(0.45, 0.14, 6), 0, -2.3, 0);
    for (let number = 0; number < 6; number += 1) cage.add(look.brass, rod(0.035, 0.9, 6), Math.cos(number * Math.PI / 3) * 0.4, -1.85, Math.sin(number * Math.PI / 3) * 0.4);
    cage.add(look.lamp, new THREE.SphereGeometry(0.3, 16, 12), 0, -1.85, 0);
    cage.into(lantern);
    lantern.position.set(2.9, 6.9, -5);
    group.add(lantern);
    group.lantern = lantern;
    const arm = buildStock();
    arm.add(look.iron, pipe([[2.9, 4, -4.6], [2.9, 6.6, -4.6], [2.9, 7, -5]], 0.08), 0, 0, 0);
    arm.into(group);
  }
  return group;
}

export function buildEngine(random) {
  const rim = {value: new THREE.Color(0x6f8fc0)};
  const look = {
    black: buildMetal(0x1b1e24, {metalness: 0.78, roughness: 0.4, rust: 0.35, rim}),
    iron: buildMetal(0x34373e, {metalness: 0.75, roughness: 0.52, rust: 0.7, rim}),
    polish: buildMetal(0xaab0b8, {metalness: 0.95, roughness: 0.26, wear: 0.6, rim}),
    brass: buildMetal(0xc2913f, {metalness: 0.95, roughness: 0.3, wear: 0.7, rim}),
    red: buildMetal(0x761910, {metalness: 0.55, roughness: 0.44, rust: 0.2, rim}),
    ember: new THREE.MeshStandardMaterial({color: 0x1a0804, emissive: 0xff6a18, emissiveIntensity: 1.4, roughness: 0.6}),
    lamp: new THREE.MeshStandardMaterial({color: 0x332208, emissive: 0xffc46a, emissiveIntensity: 2.2}),
  };
  const group = new THREE.Group();
  const stock = buildStock();
  const rivets = buildRivets(look.polish);
  const dark = buildRivets(look.iron);

  // 1. The frames: two thick plates with round holes, and stays between them
  for (const side of [-1, 1]) {
    stock.add(look.red, plate([[-13.4, 2.6], [16.4, 2.6], [16.4, 4.6], [13, 5.4], [-13.4, 5.4]], 0.34, [...DRIVER_Z.map((z) => [z - 3.3, 4.3, 0.55]), [11.2, 4.1, 0.6], [-11.8, 4.2, 0.5]]), side * 1.75, 0, 0, [0, -Math.PI / 2, 0]);
    for (let z = -13; z <= 16; z += 0.62) rivets.at(side * 1.96, 5.12, z, 0.07);
  }
  for (const z of [-12.5, -2.5, 4.1, 10.8]) stock.add(look.iron, box(3.4, 1.6, 0.7), 0, 4, z);

  // 2. The boiler with its brass bands, the smokebox and its door
  stock.add(look.black, rod(2.9, 19.4, 56), 0, 8.5, 2.4, [Math.PI / 2, 0, 0]);
  for (const z of [-6.6, -3.1, 0.4, 3.9, 7.4, 10.9]) {
    stock.add(look.brass, ring(2.94, 0.11, 72), 0, 8.5, z);
    rivets.round(z + 0.34, 8.5, 2.92, 56, 0.065);
    rivets.round(z - 0.34, 8.5, 2.92, 56, 0.065);
  }
  stock.add(look.iron, rod(3.12, 4.4, 56), 0, 8.5, 14.2, [Math.PI / 2, 0, 0]);
  stock.add(look.black, ring(3.1, 0.17, 72), 0, 8.5, 12.1);
  stock.add(look.black, ring(3.02, 0.2, 72), 0, 8.5, 16.35);
  stock.add(look.black, turned([[2.75, 0], [2.6, 0.22], [1.8, 0.52], [0.9, 0.68], [0, 0.72]], 56), 0, 8.5, 16.4, [Math.PI / 2, 0, 0]);
  rivets.round(16.56, 8.5, 2.9, 44, 0.11);
  rivets.round(16.7, 8.5, 2.45, 30, 0.08);
  for (const y of [7.4, 9.6]) stock.add(look.iron, box(2.7, 0.2, 0.14), -1.15, y, 17.05, [0, -0.11, 0]);
  stock.add(look.brass, ring(0.55, 0.08, 32), 0, 8.5, 17.32);
  for (const turn of [0, Math.PI / 3, -Math.PI / 3]) stock.add(look.polish, rod(0.05, 1.1, 8), 0, 8.5, 17.32, [0, 0, turn]);
  stock.add(look.brass, rod(0.14, 0.5, 12), 0, 8.5, 17.15, [Math.PI / 2, 0, 0]);

  // 3. The chimney, the two domes, the whistle and the valves
  stock.add(look.black, turned([[1.55, 0], [1.05, 0.5], [0.86, 1.4], [0.9, 2.6], [1.2, 3.5], [1.5, 3.9], [1.38, 4.1], [0.95, 3.95], [0.8, 2.6]], 44), 0, 11.3, 13.9);
  stock.add(look.brass, ring(1.46, 0.13, 48), 0, 15.3, 13.9, [Math.PI / 2, 0, 0]);
  stock.add(look.brass, ring(0.97, 0.08, 40), 0, 12.9, 13.9, [Math.PI / 2, 0, 0]);
  for (const [z, radius, tall, material] of [[6, 1.35, 1.9, look.brass], [0, 1.05, 1.5, look.black]]) {
    stock.add(material, turned([[radius * 1.3, 0], [radius, 0.35], [radius, tall * 0.7], [radius * 0.82, tall], [radius * 0.45, tall * 1.2], [0, tall * 1.27]]), 0, 11.1, z);
    stock.add(look.brass, ring(radius * 1.02, 0.07), 0, 11.1 + tall * 0.66, z, [Math.PI / 2, 0, 0]);
  }
  for (const x of [-0.45, 0.45]) stock.add(look.brass, turned([[0.22, 0], [0.16, 0.3], [0.16, 0.9], [0.3, 1.1], [0, 1.2]], 14), x, 11.3, -3.6);
  stock.add(look.brass, turned([[0.1, 0], [0.1, 0.9], [0.28, 1.0], [0.28, 1.5], [0.12, 1.65], [0, 1.68]], 14), 0.8, 11.1, -5.6);

  // 4. The great lamp on the smokebox and two small ones on the buffer beam
  stock.add(look.iron, box(0.5, 1.1, 0.8), 0, 11.6, 16);
  stock.add(look.brass, turned([[0.55, -0.7], [1.0, -0.35], [1.12, 0.75], [1.3, 0.85], [1.3, 1.0], [1.05, 1.0]], 40), 0, 12.9, 16.2, [Math.PI / 2, 0, 0]);
  stock.add(look.lamp, new THREE.CircleGeometry(1.06, 40), 0, 12.9, 17.1);
  stock.add(look.iron, ring(0.62, 0.035, 32), 0, 12.9, 17.16);
  for (const x of [-3.3, 3.3]) {
    stock.add(look.brass, turned([[0.2, -0.25], [0.45, 0], [0.45, 0.45], [0.55, 0.5]], 20), x, 6.95, 16.7, [Math.PI / 2, 0, 0]);
    stock.add(look.lamp, new THREE.CircleGeometry(0.42, 24), x, 6.95, 17.18);
  }

  // 5. The running boards, their hand rails, and pipes that wind along the boiler
  for (const side of [-1, 1]) {
    stock.add(look.iron, box(1.7, 0.22, 23.6), side * 3.55, 6.45, 4.8);
    stock.add(look.red, box(0.16, 0.55, 23.6), side * 4.42, 6.3, 4.8);
    rivets.line([side * 4.52, 6.3, -6.8], [side * 4.52, 6.3, 16.4], 48, 0.06);
    stock.add(look.polish, rod(0.075, 21), side * 3.55, 9.6, 4, [Math.PI / 2, 0, 0]);
    for (let z = -6; z <= 14; z += 3.35) stock.add(look.brass, rod(0.05, 0.85, 8), side * 3.2, 9.6, z, [0, 0, Math.PI / 2]);
    stock.add(look.brass, pipe([[side * 3.0, 9.0, 12.4], [side * 3.25, 7.6, 10.5], [side * 3.3, 7.4, 4], [side * 3.6, 6.9, 1], [side * 3.3, 7.3, -3], [side * 3.1, 8.4, -6.9]], 0.17, 70), 0, 0, 0);
    stock.add(look.iron, pipe([[side * 1.4, 11.2, 12.2], [side * 2.5, 10.4, 12.6], [side * 3.5, 7.4, 13], [side * 3.9, 4.6, 12.9]], 0.34, 40), 0, 0, 0);
    for (const z of [-4, 2, 8, 14]) stock.add(look.iron, plate([[0, 0], [1.3, 0], [0, -1.3]], 0.14), side * (side > 0 ? 2.9 : 2.9), 6.35, z, [0, side > 0 ? 0 : Math.PI, 0]);
  }

  // 6. The cylinders with their end caps and the bars the crossheads slide on
  for (const side of [-1, 1]) {
    stock.add(look.black, rod(1.18, 3.3, 36), side * 3.55, 3, 12.9, [Math.PI / 2, 0, 0]);
    stock.add(look.black, box(1.9, 1.7, 2.8), side * 2.7, 3.9, 12.9);
    for (const z of [11.2, 14.6]) {
      stock.add(look.brass, ring(1.14, 0.1, 40), side * 3.55, 3, z);
      stock.add(look.iron, rod(0.92, 0.18, 32), side * 3.55, 3, z, [Math.PI / 2, 0, 0]);
      for (let number = 0; number < 10; number += 1) rivets.at(side * 3.55 + Math.cos(number * 0.628) * 0.7, 3 + Math.sin(number * 0.628) * 0.7, z + (z > 12 ? 0.14 : -0.14), 0.09);
    }
    stock.add(look.polish, rod(0.5, 2.9, 20), side * 3.55, 4.55, 12.7, [Math.PI / 2, 0, 0]);
    for (const y of [2.45, 3.55]) stock.add(look.polish, box(0.34, 0.16, 4.0), side * 3.72, y, 9.2);
    stock.add(look.iron, box(0.5, 1.9, 0.24), side * 3.5, 3.6, 7.2);
  }

  // 7. The buffer beam, the buffers and the fan of curved blades
  stock.add(look.red, box(9.4, 1.5, 0.7), 0, 4.6, 16.75);
  for (let x = -4.4; x <= 4.4; x += 0.55) { rivets.at(x, 5.12, 17.12, 0.085); rivets.at(x, 4.08, 17.12, 0.085); }
  for (const x of [-3.1, 3.1]) {
    stock.add(look.iron, rod(0.32, 1.4), x, 4.5, 17.6, [Math.PI / 2, 0, 0]);
    stock.add(look.polish, turned([[0, 0.24], [0.5, 0.18], [0.66, 0], [0.3, -0.14]], 24), x, 4.5, 18.4, [Math.PI / 2, 0, 0]);
  }
  for (const side of [-1, 1]) {
    stock.add(look.iron, pipe([[side * 4.4, 0.55, 17.2], [side * 2.4, 0.6, 19.6], [0, 0.65, 21]], 0.19, 30), 0, 0, 0);
    stock.add(look.iron, pipe([[side * 4.4, 3.8, 16.8], [side * 2.4, 3.6, 17.4], [0, 3.5, 17.9]], 0.19, 30), 0, 0, 0);
  }
  stock.into(group);
  rivets.into(group);
  dark.into(group);
  const bladeList = [];
  const bladeShape = plate([[-0.34, 0], [0.34, 0], [0.42, 1.6], [0.2, 3.1], [-0.06, 4.1], [-0.2, 2.6], [-0.38, 1.3]], 0.16, [], 0.06);
  const edgeShape = plate([[0.36, 0.2], [0.44, 1.6], [0.22, 3.1], [-0.05, 4.14], [0.1, 3.0], [0.3, 1.6]], 0.2, [], 0.01);
  for (let number = 0; number < 11; number += 1) {
    const share = number / 10 - 0.5;
    const foot = V(share * 8.6, 0.6, 21 - Math.abs(share) * 7.4);
    const head = V(share * 7.2, 3.6, 17.8 - Math.abs(share) * 1.9);
    const blade = new THREE.Group();
    const steel = new THREE.Mesh(bladeShape, look.iron);
    const edge = new THREE.Mesh(edgeShape, look.polish);
    steel.castShadow = true;
    blade.add(steel, edge);
    const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), foot.clone().sub(head).normalize());
    turn.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), share * 1.5 + (number > 5 ? Math.PI : 0)));
    const length = head.distanceTo(foot) / 4.1;
    group.add(blade);
    bladeList.push({blade, head, turn, length, around: (number / 11) * Math.PI * 2});
  }

  // 8. The cab: a rounded roof, lit windows and brass frames
  const cab = buildStock();
  const cabRivets = buildRivets(look.polish);
  cab.add(look.black, box(7.8, 3.3, 6.6), 0, 6.9, -10.4);
  for (const side of [-1, 1]) {
    cab.add(look.black, box(0.3, 4, 0.8), side * 3.75, 10.4, -7.5);
    cab.add(look.black, box(0.3, 4, 1.0), side * 3.75, 10.4, -10.6);
    cab.add(look.black, box(0.3, 4, 0.8), side * 3.75, 10.4, -13.3);
    for (const [z, deep] of [[-8.95, 2.1], [-11.95, 1.9]]) {
      cab.add(look.ember, box(0.06, 3.1, deep), side * 3.5, 10.2, z);
      cab.add(look.brass, box(0.14, 0.14, deep + 0.2), side * 3.93, 11.75, z);
      cab.add(look.brass, box(0.14, 0.14, deep + 0.2), side * 3.93, 8.65, z);
      cab.add(look.brass, box(0.1, 3.1, 0.09), side * 3.93, 10.2, z);
    }
    cab.add(look.polish, pipe([[side * 4.05, 6, -13.6], [side * 4.1, 9, -13.75], [side * 4.05, 12, -13.6]], 0.08, 20), 0, 0, 0);
    cabRivets.line([side * 3.94, 8.2, -13.6], [side * 3.94, 8.2, -7.2], 18, 0.065);
    cabRivets.line([side * 3.94, 5.5, -13.6], [side * 3.94, 5.5, -7.2], 18, 0.065);
  }
  cab.add(look.black, box(7.8, 4, 0.3), 0, 10.4, -7.1);
  const roof = new THREE.CylinderGeometry(5.4, 5.4, 7.6, 40, 1, false, -0.82, 1.64).rotateX(-Math.PI / 2);
  cab.add(look.iron, roof, 0, 8, -10.5);
  cab.add(look.brass, pipe([[-4, 11.75, -6.7], [-2, 13.1, -6.7], [0, 13.45, -6.7], [2, 13.1, -6.7], [4, 11.75, -6.7]], 0.12, 30), 0, 0, 0);
  cab.into(group);
  cabRivets.into(group);
  const namePlate = buildNamePlate(look);
  namePlate.position.set(3.08, 8.7, 3.9);
  namePlate.rotation.y = Math.PI / 2;
  group.add(namePlate);

  // 9. The exhaust pipes along the boiler's back: the second equalizer's mouths
  const pipes = buildStock();
  const mouthList = [];
  for (let number = 0; number < 14; number += 1) {
    const side = number % 2 ? 1 : -1;
    const z = -6 + Math.floor(number / 2) * 2.35 + (number % 2) * 0.5;
    const foot = [side * 1.7, 10.8, z];
    const top = [side * 2.55, 12.5, z - 0.5];
    pipes.add(look.iron, pipe([foot, [side * 2.35, 11.5, z - 0.1], top], 0.27, 16), 0, 0, 0);
    pipes.add(look.brass, ring(0.3, 0.07, 20), ...top, [Math.PI / 2 - 0.4, side * 0.35, 0]);
    mouthList[number] = V(...top);
  }
  pipes.into(group);

  // 10. The wheels, three driven, two leading and one trailing on each side
  const wheelList = [];
  const addWheel = (radius, spokes, side, z, weighted) => {
    const wheel = buildWheel(radius, spokes, side, look, weighted);
    wheel.position.set(side * (RAIL_X + 0.02), radius, z);
    group.add(wheel);
    wheelList.push({wheel, radius, side});
    return wheel;
  };
  const driverDict = {"-1": [], "1": []};
  for (const side of [-1, 1]) {
    for (const z of DRIVER_Z) driverDict[side].push(addWheel(DRIVER_RADIUS, 16, side, z, true));
    addWheel(1.3, 9, side, 13.2, false);
    addWheel(1.3, 9, side, 16.0, false);
    addWheel(1.6, 10, side, -11.2, false);
  }
  const axles = buildStock();
  for (const {radius, side, wheel} of wheelList) if (side > 0) axles.add(look.iron, rod(radius > 2 ? 0.34 : 0.2, 5), 0, radius, wheel.position.z, [0, 0, Math.PI / 2]);
  axles.into(group);

  // 11. The rods of each side: the coupling rod, the main rod, the crosshead, the piston rod and the valve gear
  const gearList = [-1, 1].map((side) => {
    const gear = {
      side,
      couple: buildLink(DRIVER_Z[2] - DRIVER_Z[0], 0.5, 0.22, 0.52, look.polish, look.brass),
      main: buildLink(MAIN_ROD, 0.62, 0.24, 0.6, look.polish, look.brass),
      crank: buildLink(0.85, 0.3, 0.14, 0.3, look.iron, look.polish),
      eccentric: buildLink(4.3, 0.22, 0.14, 0.28, look.polish, look.brass),
      radius: buildLink(5.2, 0.2, 0.14, 0.25, look.polish, look.brass),
      lever: buildLink(2.2, 0.2, 0.14, 0.24, look.polish, look.brass),
      link: buildLink(1.7, 0.34, 0.12, 0.26, look.iron, look.polish),
      cross: new THREE.Group(),
      piston: new THREE.Mesh(rod(0.19, 4.6, 16).rotateX(Math.PI / 2), look.polish),
      valve: new THREE.Mesh(rod(0.11, 4.0, 10).rotateX(Math.PI / 2), look.polish),
    };
    const head = buildStock();
    head.add(look.iron, box(0.46, 0.92, 1.1), 0, 0, 0);
    head.add(look.brass, rod(0.34, 0.6, 18), 0.05 * side, 0, 0, [0, 0, Math.PI / 2]);
    head.add(look.polish, box(0.5, 0.14, 1.3), 0, 0.5, 0);
    head.add(look.polish, box(0.5, 0.14, 1.3), 0, -0.5, 0);
    head.add(look.iron, box(0.2, 1.3, 0.3), 0, -0.8, 0);
    head.into(gear.cross);
    group.add(...Object.values(gear).filter((part) => part.isObject3D));
    return gear;
  });

  // 12. The tender with its coal, and the wagons behind it
  const tender = new THREE.Group();
  const hold = buildStock();
  const holdRivets = buildRivets(look.iron);
  hold.add(look.black, box(7.4, 4.6, 8.6), 0, 5.1, 0);
  hold.add(look.iron, box(7.9, 0.5, 9.2), 0, 2.6, 0);
  for (const side of [-1, 1]) {
    hold.add(look.brass, box(0.12, 0.16, 8.7), side * 3.73, 7.45, 0);
    hold.add(look.red, box(0.1, 2.6, 6.8), side * 3.72, 5.1, 0);
    for (const y of [3.0, 7.0]) holdRivets.line([side * 3.78, y, -4], [side * 3.78, y, 4], 26, 0.075);
  }
  hold.into(tender);
  holdRivets.into(tender);
  const coalList = [[look.black, 150], [look.ember, 14]].map(([material, count]) => {
    const coal = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), material, count);
    const spot = new THREE.Object3D();
    for (let number = 0; number < count; number += 1) {
      const x = (random() - 0.5) * 6.4;
      const z = (random() - 0.5) * 7.6;
      spot.position.set(x, 7.3 + (1 - Math.abs(x) / 3.4) * (1 - Math.abs(z) / 4.4) * 1.7 + random() * 0.25, z);
      spot.rotation.set(random() * 6, random() * 6, random() * 6);
      spot.scale.set(0.25 + random() * 0.35, 0.2 + random() * 0.25, 0.25 + random() * 0.35).multiplyScalar(material === look.ember ? 0.5 : 1);
      spot.updateMatrix();
      coal.setMatrixAt(number, spot.matrix);
    }
    tender.add(coal);
    return coal;
  });
  tender.wheelList = [-2.8, 0, 2.8].flatMap((z) => [-1, 1].map((side) => {
    const wheel = buildWheel(1.4, 9, side, look, false);
    wheel.position.set(side * RAIL_X, 1.4, z);
    tender.add(wheel);
    return wheel;
  }));
  tender.position.z = -19.4;
  group.add(tender);
  const carList = [0, 1, 2].map((number) => {
    const car = buildCar(look, random, number === 2);
    car.position.z = -29.4 - number * 10.4;
    car.userData.home = car.position.z;
    group.add(car);
    return car;
  });

  const smallList = [[tender, 1.4], ...carList.map((car) => [car, 1.25])];
  const quaternion = new THREE.Quaternion();
  // `turn`: how far a driving wheel has rolled, in radians; `flower`: 0 the blades lie as a cow catcher, 1 they open as drills
  function update(t, turn, flower = 0, spin = 0) {
    for (const {wheel, radius, side} of wheelList) wheel.rotation.x = turn * DRIVER_RADIUS / radius + (side > 0 && radius > 2 ? Math.PI / 2 : 0);
    for (const [wagon, radius] of smallList) for (const wheel of wagon.wheelList) wheel.rotation.x = turn * DRIVER_RADIUS / radius;
    for (const gear of gearList) {
      const at = turn + (gear.side > 0 ? Math.PI / 2 : 0);
      // A point of the wheel at its top goes forward as the wheel rolls: the pin's height and length follow the same turn
      const pinY = DRIVER_RADIUS + Math.cos(at) * CRANK;
      const pinZ = Math.sin(at) * CRANK;
      const x = gear.side * 3.3;
      const cross = DRIVER_Z[1] + pinZ + Math.sqrt(MAIN_ROD ** 2 - (pinY - DRIVER_RADIUS) ** 2);
      gear.couple.join(pinY, DRIVER_Z[0] + pinZ, pinY, DRIVER_Z[2] + pinZ, x);
      gear.main.join(pinY, DRIVER_Z[1] + pinZ, DRIVER_RADIUS, cross, gear.side * 3.72);
      gear.cross.position.set(gear.side * 3.72, DRIVER_RADIUS, cross);
      gear.piston.position.set(gear.side * 3.6, DRIVER_RADIUS, cross + 2.6);
      // The return crank leads the pin by a quarter turn and rocks the slotted link, which moves the valve
      const backY = pinY + Math.cos(at + 1.9) * 0.85;
      const backZ = DRIVER_Z[1] + pinZ + Math.sin(at + 1.9) * 0.85;
      gear.crank.join(pinY, DRIVER_Z[1] + pinZ, backY, backZ, gear.side * 4.05);
      const footZ = 5.3 + Math.sin(at + 1.9) * 0.55;
      gear.eccentric.join(backY, backZ, 3.95, footZ, gear.side * 4.2);
      const rock = Math.asin(clamp((footZ - 5.3) / 1.35, -0.9, 0.9));
      gear.link.join(5.3 + Math.cos(rock) * 0.35, 5.3 - Math.sin(rock) * 0.35, 5.3 - Math.cos(rock) * 1.35, 5.3 + Math.sin(rock) * 1.35, gear.side * 4.1);
      const slide = Math.sin(rock) * 0.55;
      const lift = 10.3 + slide;
      gear.radius.join(5.2, 5.3 + slide, 5.0, lift, gear.side * 4.32);
      gear.lever.join(5.0, lift, DRIVER_RADIUS - 0.8, cross + Math.cos(at) * 0.2, gear.side * 4.44);
      gear.valve.position.set(gear.side * 3.75, 4.75, lift + 2);
    }
    for (const {blade, head, turn: rest, length, around} of bladeList) {
      const open = smooth(0, 1, flower);
      const way = around + spin;
      const out = V(Math.cos(way) * 1.5, Math.sin(way) * 1.5, 0).add(DRILL_CENTRE);
      blade.position.copy(head).lerp(out, open);
      quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.cos(way) * 0.8, Math.sin(way) * 0.8, 0.95).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), spin * 3));
      blade.quaternion.copy(rest).slerp(quaternion, open);
      blade.scale.set(1 + open * 0.8, length * (1 + open * 0.6), 1 + open * 0.8);
    }
    const lantern = carList[2].lantern;
    lantern.rotation.set(Math.sin(t * 2.3) * 0.22, 0, Math.sin(t * 3.1) * 0.28);
  }

  return {group, carList, tender, look, rim, mouthList, namePlate, update};
}
