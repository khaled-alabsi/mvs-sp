// The other rooms of the song: as real as the first one. Plaster with cracks under wallpaper, floor boards, a window with light behind it,
// a lamp, and an instrument of wood, brass, skin or keys. The lamp's light and the shadows it throws are worked out once, before the first
// frame, and laid into the walls' and floor's own pictures, so that a thousand rooms cost no light at all while the song plays.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildCanvas, chanceOf, plasterCanvases, textureOf, woodCanvas} from "./oneroom-room.js";
import {clamp} from "./song.js";

export const KINDS = 5;                                               // guitar, double bass, piano, drums, saxophone

// ------------------------------------------------------------ the instruments, in the room's own units (one is half a metre)
function makeParts() {
  const sorts = {wood: [], metal: [], matte: []};
  const add = (sort, geometry, colour, x = 0, y = 0, z = 0) => {
    const made = (geometry.index ? geometry.toNonIndexed() : geometry).translate(x, y, z);
    const tone = new THREE.Color(colour);
    made.setAttribute("color", new THREE.BufferAttribute(new Float32Array(Array.from({length: made.attributes.position.count}, () => tone.toArray()).flat()), 3));
    sorts[sort].push(made);
  };
  const box = (sort, colour, wide, high, deep, x, y, z) => add(sort, new THREE.BoxGeometry(wide, high, deep), colour, x, y, z);
  const stick = (sort, colour, from, to, radius, end = radius, sides = 7) => {
    const [one, two] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const geometry = new THREE.CylinderGeometry(end, radius, one.distanceTo(two), sides);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), two.clone().sub(one).normalize()));
    add(sort, geometry, colour, (one.x + two.x) / 2, (one.y + two.y) / 2, (one.z + two.z) / 2);
  };
  const tube = (sort, colour, points, radius, steps = 24) => add(sort, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((one) => new THREE.Vector3(...one))), steps, radius, 7), colour);
  return {sorts, add, box, stick, tube};
}

// The outline of a stringed instrument's body: wide hips, a waist, narrower shoulders; `high` from tail to neck
function bodyShape(high) {
  const s = high / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, -s);
  shape.bezierCurveTo(0.95 * s, -s, 0.82 * s, -0.12 * s, 0.4 * s, -0.02 * s);
  shape.bezierCurveTo(0.34 * s, 0.14 * s, 0.6 * s, 0.22 * s, 0.56 * s, 0.56 * s);
  shape.bezierCurveTo(0.54 * s, 0.9 * s, 0.22 * s, s, 0, s);
  shape.bezierCurveTo(-0.22 * s, s, -0.54 * s, 0.9 * s, -0.56 * s, 0.56 * s);
  shape.bezierCurveTo(-0.6 * s, 0.22 * s, -0.34 * s, 0.14 * s, -0.4 * s, -0.02 * s);
  shape.bezierCurveTo(-0.82 * s, -0.12 * s, -0.95 * s, -s, 0, -s);
  return shape;
}

function stringed(parts, {high, deep, face, side, neck, foot}) {
  const {add, box, stick} = parts;
  const middle = foot + high / 2;
  add("wood", new THREE.ExtrudeGeometry(bodyShape(high), {depth: deep, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2, curveSegments: 20}), side, 0, middle, -deep / 2);
  add("wood", new THREE.ShapeGeometry(bodyShape(high * 0.95), 20), face, 0, middle, deep / 2 + 0.04);
  const front = deep / 2 + 0.06;
  box("wood", "#1c100a", high * 0.075, neck, 0.11, 0, middle + high / 2 + neck / 2 - 0.05, front - 0.06);
  box("wood", "#1c100a", high * 0.09, high * 0.5, 0.05, 0, middle + high * 0.28, front + 0.03);
  box("wood", side, high * 0.12, high * 0.2, 0.09, 0, middle + high / 2 + neck + high * 0.05, front - 0.07);
  for (let number = 0; number < 6; number += 1) {
    const [x, y] = [(number % 2 ? 1 : -1) * high * 0.085, middle + high / 2 + neck + (Math.floor(number / 2) * high) / 18];
    stick("metal", "#d8d4cc", [x * 0.6, y, front - 0.07], [x, y, front - 0.07], high * 0.012);
  }
  box("wood", "#1c100a", high * 0.2, high * 0.035, 0.07, 0, middle - high * 0.26, front);
  for (let number = 0; number < 4; number += 1) {
    const x = (number - 1.5) * high * 0.018;
    stick("metal", "#f4ead0", [x, middle - high * 0.26, front + 0.09], [x * 0.7, middle + high / 2 + neck, front], high * 0.0035, high * 0.0035, 4);
  }
}

const INSTRUMENTS = [
  // A guitar on its stand
  (parts) => {
    stringed(parts, {high: 1.7, deep: 0.26, face: "#e0a052", side: "#8a4a22", neck: 1.05, foot: 0.45});
    parts.add("matte", new THREE.CircleGeometry(0.2, 24), "#120a06", 0, 1.45, 0.2);
    parts.add("wood", new THREE.TorusGeometry(0.215, 0.022, 6, 28), "#4a2410", 0, 1.45, 0.2);
    for (const x of [-0.55, 0.55]) parts.stick("matte", "#18161a", [x, 0, 0.35], [0, 0.95, -0.22], 0.035);
    parts.stick("matte", "#18161a", [0, 0, -0.8], [0, 0.95, -0.22], 0.035);
    parts.box("matte", "#18161a", 0.95, 0.07, 0.3, 0, 0.42, 0.05);
  },
  // A double bass standing on its pin, with a bow
  (parts) => {
    stringed(parts, {high: 2.55, deep: 0.55, face: "#c06a30", side: "#6a2a14", neck: 1.2, foot: 0.3});
    for (const way of [-1, 1]) parts.tube("matte", "#140a06", [[way * 0.3, 1.2, 0.33], [way * 0.4, 1.4, 0.34], [way * 0.34, 1.65, 0.34], [way * 0.42, 1.86, 0.33]], 0.028);
    parts.add("wood", new THREE.TorusGeometry(0.11, 0.055, 7, 20), "#6a2a14", 0, 4.4, 0.2);
    parts.stick("metal", "#c8c4bc", [0, 0, 0], [0, 0.34, 0], 0.025);
    parts.stick("wood", "#3a1c10", [1.0, 0.05, 0.6], [0.55, 2.3, 0.35], 0.025);
  },
  // An upright piano with its stool
  (parts) => {
    const {box, stick} = parts;
    const [case_, edge] = ["#5a2c18", "#3c1c0e"];
    box("wood", case_, 3.2, 1.5, 0.75, 0, 0.75, -0.15);
    box("wood", case_, 3.2, 0.92, 0.55, 0, 1.96, -0.25);
    box("wood", edge, 3.36, 0.12, 0.72, 0, 2.48, -0.22);
    box("wood", edge, 3.2, 0.12, 0.62, 0, 1.42, 0.46);
    for (const x of [-1.57, 1.57]) {
      box("wood", edge, 0.12, 0.36, 0.64, x, 1.62, 0.45);
      stick("wood", edge, [x, 0, 0.66], [x, 1.4, 0.62], 0.07, 0.09);
    }
    for (let key = 0; key < 29; key += 1) box("matte", "#f6f0e2", 0.094, 0.07, 0.42, -1.4 + key * 0.1, 1.52, 0.54);
    for (let key = 0; key < 28; key += 1) if (![2, 6].includes(key % 7)) box("matte", "#0c0a0c", 0.06, 0.09, 0.25, -1.35 + key * 0.1, 1.57, 0.46);
    box("wood", edge, 1.5, 0.5, 0.05, 0, 1.95, 0.06);
    box("matte", "#f4efdc", 0.9, 0.42, 0.02, 0, 1.98, 0.1);
    for (const x of [-0.18, 0, 0.18]) box("metal", "#d8a848", 0.07, 0.04, 0.2, x, 0.12, 0.3);
    box("wood", case_, 1.2, 0.14, 0.55, 0, 0.92, 1.35);
    for (const x of [-0.5, 0.5]) for (const z of [1.15, 1.55]) stick("wood", edge, [x, 0, z], [x, 0.86, z], 0.05);
  },
  // A drum kit: bass drum, snare, a tom and two cymbals
  (parts) => {
    const {add, stick} = parts;
    const drum = (radius, deep, x, y, z, tilt, shell) => {
      const turned = (geometry) => geometry.rotateX(tilt);
      add("wood", turned(new THREE.CylinderGeometry(radius, radius, deep, 30, 1, true)), shell, x, y, z);
      for (const way of [-1, 1]) {
        const at = [x, y + Math.cos(tilt) * way * deep / 2, z + Math.sin(tilt) * way * deep / 2];
        add("matte", turned(new THREE.CylinderGeometry(radius * 0.97, radius * 0.97, 0.02, 30)), "#efe6d2", ...at);
        add("metal", new THREE.TorusGeometry(radius, 0.035, 6, 36).rotateX(tilt + Math.PI / 2), "#d8d4cc", ...at);
      }
      for (let lug = 0; lug < 8; lug += 1) {
        const angle = (lug / 8) * Math.PI * 2;
        add("metal", new THREE.BoxGeometry(0.06, deep * 0.55, 0.06).translate(Math.cos(angle) * radius * 1.01, 0, Math.sin(angle) * radius * 1.01).rotateX(tilt), "#d8d4cc", x, y, z);
      }
    };
    drum(0.82, 0.75, 0, 0.86, 0, Math.PI / 2, "#a8241c");
    drum(0.36, 0.3, -1.15, 1.12, 0.55, 0.14, "#a8241c");
    drum(0.34, 0.34, -0.05, 1.92, 0.05, 0.45, "#a8241c");
    drum(0.45, 0.55, 1.15, 0.78, 0.45, -0.1, "#a8241c");
    for (const [x, y, z, radius] of [[-1.55, 2.25, -0.1, 0.62], [1.5, 2.45, -0.15, 0.72]]) {
      add("metal", new THREE.ConeGeometry(radius, 0.13, 34, 1, true).rotateZ(x < 0 ? -0.14 : 0.14), "#e8b84c", x, y, z);
      stick("metal", "#b8b4ac", [x, 0.3, z], [x, y, z], 0.025);
      for (const [dx, dz] of [[-0.35, 0.3], [0.35, 0.3], [0, -0.4]]) stick("metal", "#b8b4ac", [x, 0.45, z], [x + dx, 0, z + dz], 0.022);
    }
    stick("metal", "#b8b4ac", [-1.15, 0, 0.55], [-1.15, 1, 0.55], 0.04);
    stick("wood", "#d8a868", [-1.5, 1.3, 0.7], [-0.8, 1.36, 0.45], 0.022);
  },
  // A saxophone on its stand beside a music stand
  (parts) => {
    const {add, stick, tube} = parts;
    const spine = new THREE.CatmullRomCurve3([[-0.5, 2.86, 0], [-0.24, 2.92, 0], [-0.08, 2.66, 0], [-0.05, 2.0, 0], [0.02, 1.3, 0], [0.1, 0.78, 0], [0.34, 0.55, 0], [0.62, 0.68, 0], [0.74, 1.05, 0]].map((one) => new THREE.Vector3(...one)));
    for (let step = 0; step < 40; step += 1) {
      const [one, two] = [spine.getPoint(step / 40), spine.getPoint((step + 1) / 40)];
      stick("metal", "#f0bc48", one.toArray(), two.toArray(), 0.045 + (step / 40) * 0.15, 0.045 + ((step + 1) / 40) * 0.15, 14);
    }
    const flare = [[0.19, 0], [0.21, 0.14], [0.26, 0.28], [0.36, 0.4], [0.42, 0.45]].map(([x, y]) => new THREE.Vector2(x, y));
    add("metal", new THREE.LatheGeometry(flare, 30).rotateZ(-0.3), "#f0bc48", 0.74, 1.05, 0);
    stick("matte", "#100c10", [-0.74, 2.8, 0], [-0.5, 2.86, 0], 0.05, 0.045);
    for (let key = 0; key < 9; key += 1) add("metal", new THREE.CylinderGeometry(0.07, 0.07, 0.04, 14).rotateX(Math.PI / 2), "#fff0c4", -0.06 + key * 0.02, 2.4 - key * 0.19, 0.1 + key * 0.012);
    tube("metal", "#fff0c4", [[0.04, 2.45, 0.14], [0.1, 1.9, 0.18], [0.18, 1.3, 0.22], [0.24, 0.85, 0.24]], 0.018);
    for (const [dx, dz] of [[-0.45, 0.35], [0.5, 0.3], [0, -0.55]]) stick("matte", "#18161a", [0.25, 0.55, -0.1], [0.25 + dx, 0, dz], 0.035);
    stick("metal", "#b8b4ac", [-1.5, 0, -0.2], [-1.5, 2.1, -0.2], 0.03);
    add("matte", new THREE.BoxGeometry(0.95, 0.65, 0.04).rotateX(-0.35), "#f4efdc", -1.5, 2.35, -0.15);
    for (const [dx, dz] of [[-0.4, 0.3], [0.4, 0.3], [0, -0.45]]) stick("metal", "#b8b4ac", [-1.5, 0.35, -0.2], [-1.5 + dx, 0, -0.2 + dz], 0.022);
  },
];

// ------------------------------------------------------------ the light laid into floor and walls
const WARM = [1.5, 1.08, 0.66];
const COOL = [0.42, 0.56, 0.95];

function blocked(from, to, boxes) {
  const way = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  for (const box of boxes) {
    let [enter, leave] = [0.02, 0.96];
    for (let axis = 0; axis < 3 && enter <= leave; axis += 1) {
      const one = (box[axis] - from[axis]) / (way[axis] || 1e-6);
      const two = (box[axis + 3] - from[axis]) / (way[axis] || 1e-6);
      enter = Math.max(enter, Math.min(one, two));
      leave = Math.min(leave, Math.max(one, two));
    }
    if (enter <= leave) return true;
  }
  return false;
}

// `picture` is the surface by its own colour; `place(u, v)` says where in the room each of its points lies
function lit(picture, place, normal, room, boxes) {
  const [wide, high] = [picture.width, picture.height];
  const context = picture.getContext("2d");
  const data = context.getImageData(0, 0, wide, high);
  const pixels = data.data;
  const {lamp, window: pane} = room;
  for (let row = 0; row < high; row += 1) {
    for (let column = 0; column < wide; column += 1) {
      const spot = place((column + 0.5) / wide, (row + 0.5) / high);
      const toward = [lamp[0] - spot[0], lamp[1] - spot[1], lamp[2] - spot[2]];
      const far = Math.hypot(...toward);
      const facing = Math.max(0, (toward[0] * normal[0] + toward[1] * normal[1] + toward[2] * normal[2]) / far);
      let open = 0;
      for (const [dx, dy, dz] of [[0, 0, 0], [0.25, 0.1, -0.1], [-0.15, -0.15, 0.25]]) {
        const shift = room.size / 9;
        if (!blocked(spot, [lamp[0] + dx * shift, lamp[1] + dy * shift, lamp[2] + dz * shift], boxes)) open += 1 / 3;
      }
      const warm = ((0.3 + 0.7 * facing) * open * 1.25) / (1 + Math.pow(far / (room.size * 0.52), 2));
      const sky = [pane[0] - spot[0], pane[1] - spot[1], pane[2] - spot[2]];
      const reach = Math.hypot(...sky);
      const cool = (Math.max(0, (sky[0] * normal[0] + sky[1] * normal[1] + sky[2] * normal[2]) / reach) * 0.55) / (1 + Math.pow(reach / (room.size * 0.35), 2));
      // Dark where floor meets wall
      const corner = 0.62 + 0.38 * clamp(Math.min(...room.seams(spot)) / (room.size * 0.14));
      const place4 = (row * wide + column) * 4;
      for (let part = 0; part < 3; part += 1) pixels[place4 + part] = Math.min(255, pixels[place4 + part] * (0.2 * corner + WARM[part] * warm + COOL[part] * cool));
    }
  }
  context.putImageData(data, 0, 0);
  return textureOf(picture);
}

function wallpaper(plaster, wide, high, kind, seed) {
  const picture = buildCanvas(wide, high);
  const context = picture.getContext("2d");
  context.drawImage(plaster, 0, 0, wide, high);
  context.globalAlpha = 0.34;
  context.fillStyle = context.strokeStyle = "#8a7a6a";
  const step = wide / 14;
  if (kind % 3 === 0) for (let x = 0; x < wide; x += step) context.fillRect(x, 0, step * 0.4, high);
  if (kind % 3 === 1) for (let row = 0; row * step < high; row += 1) for (let x = (row % 2) * step * 0.6; x < wide; x += step * 1.2) {
    context.beginPath();
    context.arc(x, row * step, step * 0.2, 0, 7);
    context.fill();
  }
  if (kind % 3 === 2) {
    context.lineWidth = 2;
    for (let x = -high; x < wide; x += step * 1.3) for (const way of [1, -1]) {
      context.beginPath();
      context.moveTo(x, way > 0 ? 0 : high);
      context.lineTo(x + high, way > 0 ? high : 0);
      context.stroke();
    }
  }
  context.globalAlpha = 1;
  // Where the paper has torn off, the cracked plaster shows again
  for (let patch = 0; patch < 3; patch += 1) {
    const [x, y, size] = [chanceOf(patch, seed) * wide * 0.8, chanceOf(patch, seed + 1) * high * 0.7, wide * (0.08 + chanceOf(patch, seed + 2) * 0.1)];
    context.drawImage(plaster, x, y, size, size * 0.7, x, y, size, size * 0.7);
  }
  return picture;
}

function boards(wide, high, seed) {
  const picture = buildCanvas(wide, high);
  const context = picture.getContext("2d");
  const count = 12;
  for (let number = 0; number < count; number += 1) {
    context.drawImage(woodCanvas(seed + number, ["#8a5a32", "#a06c3c", "#7d4f2b", "#93613a"][number % 4]), (number * wide) / count, 0, wide / count - 1.5, high);
    context.fillStyle = "#1c0e04";
    context.fillRect(((number + 1) * wide) / count - 1.5, 0, 1.5, high);
  }
  return picture;
}

// Light every surface by its own colour, whatever the scene's lamps do; the metals mirror the room besides
function glowing(material, share) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${share.toFixed(2)};`);
  };
  material.customProgramCacheKey = () => `glowing${share}`;
  return material;
}

// A room of `wide` x `deep` x `tall` units, its instrument made `grown` times its true size. Returns for each kind the meshes it is made of
export function buildSuite(environment, {wide, deep, tall, grown = 1, detail = 1}) {
  const size = Math.max(wide, deep);
  const grain = textureOf(woodCanvas(17, "#d8d0c8", "90,70,56"));
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  const mirrored = {envMap: environment, vertexColors: true};
  const stuff = {
    wood: glowing(new THREE.MeshStandardMaterial({...mirrored, map: grain, roughness: 0.34, metalness: 0.1, envMapIntensity: 0.9, side: THREE.DoubleSide}), 0.36),
    metal: glowing(new THREE.MeshStandardMaterial({...mirrored, roughness: 0.24, metalness: 0.92, envMapIntensity: 1.5, side: THREE.DoubleSide}), 0.3),
    matte: glowing(new THREE.MeshStandardMaterial({...mirrored, roughness: 0.55, envMapIntensity: 0.5, side: THREE.DoubleSide}), 0.2),
  };
  const lampAt = [-wide / 2 + wide * 0.17, Math.min(tall * 0.78, size * 0.36), -deep / 2 + deep * 0.17];
  const paneAt = [wide * 0.22, tall * 0.6, -deep / 2 + 0.05];
  const [paneWide, paneHigh] = [wide * 0.27, tall * 0.42];
  const room = {size, lamp: lampAt, window: paneAt};
  const plasters = [13, 41].map((seed) => plasterCanvases(seed).colour);
  const timber = new THREE.MeshStandardMaterial({map: textureOf(woodCanvas(29, "#6a4224")), roughness: 0.6});
  const stone = new THREE.MeshStandardMaterial({map: textureOf(plasters[0]), color: "#b8ac98", roughness: 0.9});   // old plaster outside too

  // What all rooms share: the thickness of floor and walls, the window's frame, the lamp
  const merged = (list) => mergeGeometries(list.map((geometry) => (geometry.index ? geometry.toNonIndexed() : geometry)));
  const thick = size * 0.035;
  const slab = merged([new THREE.BoxGeometry(wide + thick, thick, deep + thick).translate(-thick / 2, -thick / 2 - 0.02, -thick / 2)]);
  const shell = merged([new THREE.BoxGeometry(wide + thick, tall, thick).translate(-thick / 2, tall / 2, -deep / 2 - thick / 2 - 0.02),
                        new THREE.BoxGeometry(thick, tall, deep).translate(-wide / 2 - thick / 2 - 0.02, tall / 2, 0)]);
  const bar = size * 0.016;
  const frame = merged([...[-1, 0, 1].map((way) => new THREE.BoxGeometry(bar, paneHigh + bar, bar * 2).translate(paneAt[0] + (way * paneWide) / 2, paneAt[1], paneAt[2])),
                        ...[-1, 0, 1].map((way) => new THREE.BoxGeometry(paneWide + bar, bar, bar * 2).translate(paneAt[0], paneAt[1] + (way * paneHigh) / 2, paneAt[2])),
                        new THREE.BoxGeometry(paneWide * 1.14, bar * 1.6, bar * 4).translate(paneAt[0], paneAt[1] - paneHigh / 2 - bar, paneAt[2] + bar)]);
  const night = buildCanvas(128, 128);
  {
    const context = night.getContext("2d");
    const shade = context.createLinearGradient(0, 0, 0, 128);
    shade.addColorStop(0, "#4a70c8");
    shade.addColorStop(1, "#ffc890");
    context.fillStyle = shade;
    context.fillRect(0, 0, 128, 128);
    for (let number = 0; number < 60; number += 1) {
      context.fillStyle = number % 3 ? "#e8f2ff" : "#1c2450";
      context.fillRect(chanceOf(number, 5) * 128, number % 3 ? chanceOf(number, 6) * 128 : 90 + chanceOf(number, 6) * 30, number % 3 ? 1 : 14, number % 3 ? 7 : 40);
    }
  }
  const pane = new THREE.PlaneGeometry(paneWide, paneHigh).translate(...paneAt);
  const paneLight = new THREE.MeshBasicMaterial({map: textureOf(night)});
  const post = size / 9;
  const stand = merged([new THREE.CylinderGeometry(0.34 * post, 0.4 * post, 0.08 * post, 16).translate(lampAt[0], 0.04 * post, lampAt[2]),
                        new THREE.CylinderGeometry(0.04 * post, 0.04 * post, lampAt[1], 8).translate(lampAt[0], lampAt[1] / 2, lampAt[2])]);
  const iron = new THREE.MeshStandardMaterial({color: "#2c2622", metalness: 0.7, roughness: 0.4, envMap: environment});
  const shade = new THREE.CylinderGeometry(0.28 * post, 0.55 * post, 0.6 * post, 20, 1, true).translate(lampAt[0], lampAt[1], lampAt[2]);
  const cloth = new THREE.MeshBasicMaterial({color: "#ffd590", side: THREE.DoubleSide});

  const kinds = INSTRUMENTS.map((make, kind) => {
    const parts = makeParts();
    make(parts);
    const at = new THREE.Vector3(wide * 0.07, 0, -deep * 0.08);
    const boxes = Object.values(parts.sorts).flat().map((geometry) => {
      geometry.scale(grown, grown, grown).translate(at.x, at.y, at.z);
      geometry.computeBoundingBox();
      const {min, max} = geometry.boundingBox;
      return [min.x, min.y, min.z, max.x, max.y, max.z];
    });
    const instrument = Object.entries(parts.sorts).filter(([, list]) => list.length).map(([sort, list]) => [mergeGeometries(list), stuff[sort]]);
    const [fine, low] = [Math.round(256 * detail), Math.round(128 * detail)];
    const floor = lit(boards(fine, fine, 40 + kind * 13), (u, v) => [-wide / 2 + u * wide, 0.01, -deep / 2 + v * deep], [0, 1, 0],
                      {...room, seams: ([x, , z]) => [x + wide / 2, z + deep / 2]}, boxes);
    const back = lit(wallpaper(plasters[kind % 2], fine, low, kind, 60 + kind), (u, v) => [-wide / 2 + u * wide, (1 - v) * tall, -deep / 2 + 0.01], [0, 0, 1],
                     {...room, seams: ([x, y]) => [x + wide / 2, y]}, boxes);
    const left = lit(wallpaper(plasters[(kind + 1) % 2], fine, low, kind, 80 + kind), (u, v) => [-wide / 2 + 0.01, (1 - v) * tall, deep / 2 - u * deep], [1, 0, 0],
                     {...room, seams: ([, y, z]) => [y, z + deep / 2]}, boxes);
    const surfaces = [
      {geometry: new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), material: new THREE.MeshBasicMaterial({map: floor}), tint: "floor"},
      {geometry: new THREE.PlaneGeometry(wide, tall).translate(0, tall / 2, -deep / 2), material: new THREE.MeshBasicMaterial({map: back}), tint: "wall"},
      {geometry: new THREE.PlaneGeometry(deep, tall).rotateY(Math.PI / 2).translate(-wide / 2, tall / 2, 0), material: new THREE.MeshBasicMaterial({map: left}), tint: "wall"},
    ];
    const rest = [[slab, timber], [shell, stone], [frame, timber], [pane, paneLight], [stand, iron], [shade, cloth]].map(([geometry, material]) => ({geometry, material}));
    return {surfaces, rest, instrument: instrument.map(([geometry, material]) => ({geometry, material}))};
  });
  return {kinds, lamp: new THREE.Vector3(...lampAt)};
}

// Each room's own colour of light, on its walls strongly and on its boards faintly, so that wood stays wood
export const lightOf = (number, tint) => new THREE.Color().setHSL((number * 0.618 + 0.04) % 1, 0.9, tint === "wall" ? 0.62 : 0.78).multiplyScalar(tint === "wall" ? 1.25 : 1.15);
