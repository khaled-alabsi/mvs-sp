// A giant crown of gothic gold and the iron chains it hangs on. The crown is an equalizer: each of its sixteen spikes listens to its own band, a
// channel on its face fills with light and its stone flares. Band and spikes are engraved (scrolls, and PJ ABSI twice), their edges raised and worn
// bright, and the gold can grow hot and melt. It is built of parts (spikes, jewels, arcs of the band) that can fly apart and come together again.
import * as THREE from "three";
import {clamp, mix} from "./song.js";

export const SPIKES = 16;
export const RADIUS = 8;
const ARCS = 8;                    // the pieces the band breaks into
const SEGMENTS = 11;               // of the light channel on each spike
const LINKS = 46;                  // of one chain

const NOISE = `
  float crChance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float crSoft(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(crChance(i), crChance(i + vec3(1,0,0)), f.x), mix(crChance(i + vec3(0,1,0)), crChance(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(crChance(i + vec3(0,0,1)), crChance(i + vec3(1,0,1)), f.x), mix(crChance(i + vec3(0,1,1)), crChance(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

// Gold: fully metal, with clouds of tarnish, small dents and scratches. `heatU`: `heat` makes it glow (only from below when `low` is 1), `white`
// makes it burn white, `melt` droops it.
function buildGold(heatU, {colour = 0xffbe55, roughness = 0.26, maps = {}, bumpScale = 1} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, metalness: 1, roughness, ...maps, bumpScale});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, heatU);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nuniform float melt; varying vec3 vGold;\n${NOISE}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vGold = position;
        float sag = crSoft(vec3(position.x * 0.9, position.y * 0.25, position.z * 0.9));
        transformed.y -= melt * sag * sag * max(position.y + 0.5, 0.0) * 0.75;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float heat, clock, white, low, cold, rust, split; varying vec3 vGold;\n${NOISE}\nfloat goldCloud, goldFine, goldRust;`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - goldRust * 0.55;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        goldCloud = crSoft(vGold * 0.8) * 0.6 + crSoft(vGold * 2.6) * 0.4;
        goldFine = crSoft(vGold * 14.0);
        diffuseColor.rgb *= mix(vec3(0.62, 0.45, 0.3), vec3(1.08, 1.05, 1.0), smoothstep(0.2, 0.65, goldCloud));
        diffuseColor.rgb *= 0.9 + goldFine * 0.18;
        // cold: grey and dark before it wakes. rust: brown patches that eat the shine
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2, 0.5, 0.3))) * vec3(0.32, 0.4, 0.58), cold);
        goldRust = smoothstep(0.0, 0.14, crSoft(vGold * 0.55 + 7.0) * 0.65 + crSoft(vGold * 2.1) * 0.35 - 0.86 + rust * 0.55) * step(0.01, rust);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.055, 0.015) * (0.5 + goldFine), goldRust * 0.9);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * (0.7 + (1.0 - goldCloud) * 0.8) + smoothstep(0.7, 0.9, crSoft(vec3(vGold.x * 9.0, vGold.y * 1.2, vGold.z * 9.0))) * 0.18 + goldRust * 0.55, 0.07, 1.0);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float run = crSoft(vec3(vGold.x * 1.3, vGold.y * 0.7 + clock * 1.6, vGold.z * 1.3)) * 0.65 + crSoft(vGold * 3.5 + vec3(0.0, clock * 2.4, 0.0)) * 0.35;
        float hot = clamp((run - 0.5) * 2.2 + heat - 0.35, 0.0, 1.0) * heat;
        vec3 glow = mix(vec3(0.0), vec3(0.42, 0.04, 0.0), smoothstep(0.0, 0.3, hot)) + vec3(0.6, 0.24, 0.02) * smoothstep(0.3, 0.7, hot) + vec3(0.35, 0.35, 0.18) * smoothstep(0.65, 0.95, hot);
        float below = mix(1.0, smoothstep(1.2, -2.2, vGold.y), low);
        totalEmissiveRadiance += glow * below;
        // white heat keeps the engraving: the raised parts burn brighter than the grooves
        totalEmissiveRadiance += white * (diffuseColor.rgb * diffuseColor.rgb * 1.05 + vec3(0.07, 0.045, 0.02)) * (0.35 + run * 0.95);
        diffuseColor.rgb *= 1.0 - clamp(hot * below, 0.0, 1.0) * 0.55;
        // glowing cracks, which spread from patch to patch
        if (split > 0.001) {
          float line = 1.0 - smoothstep(0.008, 0.035, abs(crSoft(vGold * 1.15) * 0.7 + crSoft(vGold * 3.1) * 0.3 - 0.5));
          float spread = smoothstep(0.0, 0.1, split * 0.75 - crSoft(vGold * 0.3 + 3.0));
          totalEmissiveRadiance += vec3(1.7, 0.36, 0.02) * line * spread * (0.6 + run * 0.8);
          diffuseColor.rgb *= 1.0 - 0.5 * spread * (1.0 - smoothstep(0.02, 0.09, abs(crSoft(vGold * 1.15) * 0.7 + crSoft(vGold * 3.1) * 0.3 - 0.5)));
        }`);
  };
  material.customProgramCacheKey = () => "regalia gold" + (maps.map ? "engraved" : "");

  return material;
}

const newCanvas = (wide, high) => {
  const canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high});
  return [canvas, canvas.getContext("2d")];
};
// From the drawing of heights: the height map itself, and a colour map that is dark in the grooves
function buildMaps(bumpCanvas) {
  const [colourCanvas, ink] = newCanvas(bumpCanvas.width, bumpCanvas.height);
  ink.filter = "brightness(1.55) contrast(1.25)";
  ink.drawImage(bumpCanvas, 0, 0);
  const [bump, map] = [new THREE.CanvasTexture(bumpCanvas), new THREE.CanvasTexture(colourCanvas)];
  map.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [bump, map]) texture.anisotropy = 16;

  return {bumpMap: bump, map};
}
const stroke = (pen, colour, width, path) => {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  path();
  pen.stroke();
};
function spiral(pen, cx, cy, far, half, start, width) {
  for (const [colour, thick, lift] of [["#1a1a1a", width, 0], ["#e8e8e8", width * 0.45, -2]]) {
    stroke(pen, colour, thick, () => {
      for (let step = 0; step <= 60; step += 1) {
        const share = step / 60;
        const turn = share * Math.PI * 3.1 * half + start;
        const out = far * (1 - share * 0.8);
        pen[step ? "lineTo" : "moveTo"](cx + Math.cos(turn) * out, cy + Math.sin(turn) * out + lift);
      }
    });
  }
}

// The engraving of the band, drawn once: how high the metal stands, and how dark the grooves are
function paintBand(random) {
  const [wide, high] = [4096, 192];
  const [canvas, pen] = newCanvas(wide, high);
  pen.fillStyle = "#808080";
  pen.fillRect(0, 0, wide, high);
  pen.lineCap = "round";
  for (const y of [16, high - 16]) {
    stroke(pen, "#202020", 5, () => { pen.moveTo(0, y); pen.lineTo(wide, y); });
    for (let x = 0; x < wide; x += 32) {
      pen.fillStyle = "#d8d8d8";
      pen.beginPath();
      pen.arc(x + 16, y + (y < 90 ? 14 : -14), 6, 0, Math.PI * 2);
      pen.fill();
    }
  }
  for (let x = 0; x < wide; x += 128) {
    for (const half of [-1, 1]) {
      spiral(pen, x + 64 + half * 30, high / 2 + half * 10, 46, half, half < 0 ? 0.6 : 3.7, 13);
      for (let leaf = 0; leaf < 4; leaf += 1) {
        pen.fillStyle = "#c8c8c8";
        pen.beginPath();
        pen.ellipse(x + 64 + half * 30 + (random() - 0.5) * 80, high / 2 + (random() - 0.5) * 90, 16, 5, random() * 3, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  // The two plates with the name, at the front and at the back
  for (const middle of [0, wide / 2, wide]) {
    pen.fillStyle = "#505050";
    pen.beginPath();
    pen.roundRect(middle - 265, 28, 530, high - 56, 34);
    pen.fill();
    stroke(pen, "#f0f0f0", 9, () => pen.roundRect(middle - 265, 28, 530, high - 56, 34));
    stroke(pen, "#181818", 5, () => pen.roundRect(middle - 248, 42, 496, high - 84, 24));
    pen.font = "bold 108px Georgia, 'Times New Roman', serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.lineJoin = "round";
    pen.strokeStyle = "#151515";
    pen.lineWidth = 16;
    pen.strokeText("PJ ABSI", middle, high / 2 + 4);
    pen.fillStyle = "#ffffff";
    pen.fillText("PJ ABSI", middle, high / 2 + 4);
  }

  const maps = buildMaps(canvas);
  for (const texture of [maps.map, maps.bumpMap]) texture.wrapS = THREE.RepeatWrapping;        // an arc may run past the end of the drawing

  return maps;
}

// The engraving of one spike: a rim and a groove along its outline, a vein up the middle and scrolls that grow smaller to the tip
function paintSpike(shape, height) {
  const [wide, high, unit] = [512, 1248, 160];
  const [canvas, pen] = newCanvas(wide, high);
  const at = (point) => [(point.x + 1.6) * unit, high - point.y * unit];
  pen.fillStyle = "#808080";
  pen.fillRect(0, 0, wide, high);
  pen.lineCap = pen.lineJoin = "round";
  const outline = shape.getPoints(16);
  const trace = (list) => list.forEach((point, index) => pen[index ? "lineTo" : "moveTo"](...at(point)));
  for (const [colour, width] of [["#161616", 66], ["#eeeeee", 40], ["#909090", 12]]) stroke(pen, colour, width, () => { trace(outline); for (const hole of shape.holes) trace(hole.getPoints(12)); });
  for (const [colour, width] of [["#121212", 26], ["#f4f4f4", 10]]) stroke(pen, colour, width, () => { pen.moveTo(wide / 2, high - 30); pen.lineTo(wide / 2, high - (height - 0.9) * unit); });
  for (let y = 0.55; y < height - 1.3; y += 0.62) {
    const far = 34 * (1 - (y / height) * 0.55);
    for (const half of [-1, 1]) {
      spiral(pen, wide / 2 + half * far * 1.25, high - y * unit, far, half, half < 0 ? 0.2 : 2.9, 11);
      stroke(pen, "#1c1c1c", 7, () => { pen.moveTo(wide / 2, high - (y - 0.3) * unit); pen.quadraticCurveTo(wide / 2 + half * 30, high - y * unit, wide / 2 + half * far * 2.3, high - (y + 0.34) * unit); });
    }
    pen.fillStyle = "#dddddd";
    pen.beginPath();
    pen.arc(wide / 2, high - (y + 0.31) * unit, 9, 0, Math.PI * 2);
    pen.fill();
  }
  const maps = buildMaps(canvas);
  for (const texture of [maps.map, maps.bumpMap]) {
    texture.repeat.set(1 / 3.2, unit / high);
    texture.offset.set(0.5, 0);
  }

  return maps;
}

// The outline of a spike, tall or short, with its two openings. x to the sides, y up from the band.
function buildSpikeShape(isTall) {
  const half = isTall
    ? [["M", 1.55, 0], ["Q", 1.0, 0.5, 0.85, 1.4], ["Q", 0.55, 2.4, 0.5, 2.9], ["Q", 1.0, 2.8, 1.45, 3.35], ["Q", 1.6, 4.2, 0.95, 4.25], ["Q", 1.15, 3.7, 0.65, 3.7], ["Q", 0.35, 3.9, 0.3, 4.6],
       ["L", 0.24, 5.45], ["Q", 0.72, 5.55, 0.78, 6.0], ["Q", 0.45, 5.95, 0.22, 6.2], ["Q", 0.14, 6.9, 0, 7.6]]
    : [["M", 1.55, 0], ["Q", 1.0, 0.4, 0.7, 1.2], ["Q", 0.55, 1.8, 0.42, 2.0], ["Q", 0.95, 1.9, 1.15, 2.5], ["Q", 0.95, 3.05, 0.55, 2.75], ["Q", 0.3, 2.9, 0.25, 3.3], ["Q", 0.55, 3.55, 0.3, 3.9], ["L", 0, 4.6]];
  const shape = new THREE.Shape();
  shape.moveTo(-half[0][1], half[0][2]);
  const mirrored = [];
  for (const [kind, ...values] of half.slice(1)) {
    const from = mirrored.length ? mirrored.at(-1).to : [half[0][1], half[0][2]];
    mirrored.push({kind, control: values.length > 2 ? [values[0], values[1]] : null, from, to: values.slice(-2)});
  }
  for (const {kind, control, to} of mirrored) {
    if (kind === "Q") shape.quadraticCurveTo(-control[0], control[1], -to[0], to[1]);
    else shape.lineTo(-to[0], to[1]);
  }
  for (const {kind, control, from} of [...mirrored].reverse()) {
    if (kind === "Q") shape.quadraticCurveTo(control[0], control[1], from[0], from[1]);
    else shape.lineTo(from[0], from[1]);
  }
  shape.lineTo(-half[0][1], half[0][2]);
  for (const side of [-1, 1]) {
    const hole = new THREE.Path();
    const [x, low, top] = isTall ? [0.55, 0.45, 2.1] : [0.5, 0.35, 1.3];
    hole.moveTo(side * x, low);
    hole.quadraticCurveTo(side * (x + 0.32), low + 0.25, side * (x - 0.12), top);
    hole.quadraticCurveTo(side * (x - 0.34), low + 0.3, side * x, low);
    shape.holes.push(hole);
  }

  return shape;
}

// A round wire along an outline, at the depth z: the raised rim of a spike
function buildRim(path, z, thick) {
  const line = new THREE.CurvePath();
  const spot = (point) => new THREE.Vector3(point.x, point.y, z);
  for (const curve of path.curves) {
    if (curve.isLineCurve) line.add(new THREE.LineCurve3(spot(curve.v1), spot(curve.v2)));
    else line.add(new THREE.QuadraticBezierCurve3(spot(curve.v0), spot(curve.v1), spot(curve.v2)));
  }

  return new THREE.TubeGeometry(line, 240, thick, 7);
}

// Bends what lies flat in front (x sideways, z out) round the crown, at the angle `angle`; a tall part leans outwards
function bendRound(geometry, angle) {
  const spot = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  for (let index = 0; index < spot.count; index += 1) {
    const [x, y, z] = [spot.getX(index), spot.getY(index), spot.getZ(index)];
    const turn = angle + x / RADIUS;
    const far = RADIUS + z + 0.024 * y * y;
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    spot.setXYZ(index, sin * far, y, cos * far);
    const [nx, ny, nz] = [normal.getX(index), normal.getY(index), normal.getZ(index)];
    normal.setXYZ(index, cos * nx + sin * nz, ny, -sin * nx + cos * nz);
  }

  return geometry;
}

export function buildCrownPiece(random) {
  const heatU = {heat: {value: 0}, melt: {value: 0}, clock: {value: 0}, white: {value: 0}, low: {value: 0}, cold: {value: 0}, rust: {value: 0}, split: {value: 0}};
  const group = new THREE.Group();
  const bandMaps = paintBand(random);
  const face = buildGold(heatU, {roughness: 0.3});
  const worn = buildGold(heatU, {colour: 0xffd27c, roughness: 0.13});
  const deep = buildGold(heatU, {colour: 0xb47a2c, roughness: 0.45});
  const engraved = buildGold(heatU, {maps: bandMaps, bumpScale: 5, roughness: 0.3});
  const spikeFaces = [true, false].map((isTall) => buildGold(heatU, {maps: paintSpike(buildSpikeShape(isTall), isTall ? 7.6 : 4.6), bumpScale: 6, roughness: 0.3}));
  const goldList = [face, worn, deep, engraved, ...spikeFaces];
  const partList = [];
  // A part that can fly on its own: `center` is where it sits in the whole crown
  const newPart = (center) => {
    const part = new THREE.Group();
    group.add(part);
    partList.push({part, center, out: 0.65 + random() * 0.6, lift: (random() - 0.4) * 7, late: random() * 0.06,
                   axis: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), turn: 1.5 + random() * 2.5});
    return part;
  };
  const add = (part, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    part.add(mesh);
    return mesh;
  };
  const place = new THREE.Object3D();

  // 1. The band in eight arcs: the engraved field, the inside, thick worn rims with rows of beads, and teeth that hang under it like a frieze
  const tooth = new THREE.Shape([[-0.42, 0], [-0.12, -0.35], [-0.2, -0.6], [0, -1.05], [0.2, -0.6], [0.12, -0.35], [0.42, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  const span = (Math.PI * 2) / ARCS;
  for (let arc = 0; arc < ARCS; arc += 1) {
    const from = arc * span - span / 2;          // each plate with the name sits in the middle of an arc, so it stays whole
    const part = newPart(new THREE.Vector3(Math.sin(from + span / 2) * RADIUS, 0, Math.cos(from + span / 2) * RADIUS));
    const field = new THREE.CylinderGeometry(RADIUS + 0.12, RADIUS + 0.12, 2.5, 40, 1, true, from, span);
    const uv = field.attributes.uv;
    for (let index = 0; index < uv.count; index += 1) uv.setX(index, (from + uv.getX(index) * span) / (Math.PI * 2));
    add(part, field, engraved);
    add(part, new THREE.CylinderGeometry(RADIUS - 0.35, RADIUS - 0.35, 3.3, 20, 1, true, from, span), deep).material.side = THREE.DoubleSide;
    for (const [y, thick, far] of [[1.55, 0.34, 0.14], [-1.55, 0.38, 0.14], [1.17, 0.11, 0.2], [-1.17, 0.11, 0.2], [-1.98, 0.14, 0.02]]) {
      add(part, new THREE.TorusGeometry(RADIUS + far, thick, 20, 40, span).rotateZ(Math.PI / 2 - from - span).rotateX(Math.PI / 2), worn, 0, y, 0);
    }
    const bead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 12, 9), worn, 46);
    for (let index = 0; index < 46; index += 1) {
      const angle = from + (((index % 23) + 0.5) / 23) * span;
      place.position.set(Math.sin(angle) * (RADIUS + 0.42), index < 23 ? 1.86 : -1.86, Math.cos(angle) * (RADIUS + 0.42));
      place.updateMatrix();
      bead.setMatrixAt(index, place.matrix);
    }
    bead.frustumCulled = false;
    part.add(bead);
    for (let index = 0; index < 48 / ARCS; index += 1) {
      const geometry = new THREE.ExtrudeGeometry(tooth, {depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1}).translate(0, -1.9, 0.08);
      add(part, bendRound(geometry, from + ((index + 0.5) / (48 / ARCS)) * span), face);
    }
  }

  // 2. The stones of the band, in gold settings
  const stoneList = [];
  const stoneShape = new THREE.IcosahedronGeometry(0.62, 1).scale(0.8, 1, 0.55);
  const stoneColours = [0xc0102c, 0x1238c8, 0x0b8a58, 0x6a18a8];
  for (let index = 0; index < SPIKES; index += 1) {
    const angle = (index / SPIKES) * Math.PI * 2 + Math.PI / SPIKES;
    const fromName = Math.min(...[0, Math.PI, Math.PI * 2].map((at) => Math.abs(angle - at)));
    if (fromName < 0.56) continue;
    const material = new THREE.MeshPhysicalMaterial({color: stoneColours[index % 4], metalness: 0.35, roughness: 0.04, clearcoat: 1, flatShading: true, emissive: stoneColours[index % 4], emissiveIntensity: 0.3});
    const part = newPart(new THREE.Vector3(Math.sin(angle) * (RADIUS + 0.3), 0, Math.cos(angle) * (RADIUS + 0.3)));
    const stone = add(part, stoneShape, material, Math.sin(angle) * (RADIUS + 0.28), 0, Math.cos(angle) * (RADIUS + 0.28));
    stone.rotation.y = angle;
    const setting = add(part, new THREE.TorusGeometry(0.66, 0.14, 12, 40).scale(0.82, 1, 1), worn, stone.position.x, 0, stone.position.z);
    setting.rotation.y = angle;
    stoneList.push({material, share: (index / SPIKES) * 0.85});
  }

  // 3. The spikes: engraved leaves with a raised rim, a channel of light and a stone at the tip
  const spikeList = [];
  const tipShape = new THREE.OctahedronGeometry(0.36, 0).scale(1, 1.5, 1);
  const lamp = new THREE.BoxGeometry(0.2, 0.3, 0.12);
  for (let index = 0; index < SPIKES; index += 1) {
    const isTall = index % 2 === 0;
    const angle = (index / SPIKES) * Math.PI * 2;
    const height = isTall ? 7.6 : 4.6;
    const middle = 1.6 + height * 0.45;
    const part = newPart(new THREE.Vector3(Math.sin(angle) * (RADIUS + 0.6), middle, Math.cos(angle) * (RADIUS + 0.6)));
    const shape = buildSpikeShape(isTall);
    const geometry = new THREE.ExtrudeGeometry(shape, {depth: 0.34, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.14, bevelSegments: 3, curveSegments: 12});
    geometry.translate(0, 1.6, -0.17);
    add(part, bendRound(geometry, angle), [spikeFaces[isTall ? 0 : 1], worn]);
    for (const z of [-0.31, 0.31]) {
      for (const path of [shape, ...shape.holes]) add(part, bendRound(buildRim(path, z, path === shape ? 0.085 : 0.06).translate(0, 1.6, 0), angle), worn);
    }
    add(part, bendRound(new THREE.BoxGeometry(0.42, height * 0.62, 0.14, 2, 10, 1).translate(0, 1.6 + height * 0.34, 0.27), angle), deep);
    const channel = new THREE.InstancedMesh(lamp, new THREE.MeshBasicMaterial(), SEGMENTS);
    channel.frustumCulled = false;
    for (let number = 0; number < SEGMENTS; number += 1) {
      const y = 1.95 + (number / SEGMENTS) * height * 0.6;
      const far = RADIUS + 0.41 + 0.024 * y * y;
      place.position.set(Math.sin(angle) * far, y, Math.cos(angle) * far);
      place.rotation.set(0, angle, 0);
      place.scale.set(1, isTall ? 1 : 0.6, 1);
      place.updateMatrix();
      channel.setMatrixAt(number, place.matrix);
    }
    part.add(channel);
    const tipY = 1.6 + height + 0.35;
    const far = RADIUS + 0.024 * tipY * tipY;
    const spot = new THREE.Vector3(Math.sin(angle) * far, tipY, Math.cos(angle) * far);
    const material = new THREE.MeshPhysicalMaterial({color: 0xffc27a, metalness: 0.2, roughness: 0.05, clearcoat: 1, flatShading: true, emissive: 0xff7a22, emissiveIntensity: 0.4});
    const tip = add(part, tipShape, material, spot.x, spot.y, spot.z);
    tip.rotation.y = angle;
    const knob = add(part, new THREE.SphereGeometry(0.2, 14, 10), worn, spot.x, spot.y - 0.55, spot.z);
    spikeList.push({part, angle, spot, home: spot.y, tip, knob, channel, share: (((index * 7) % SPIKES) / (SPIKES - 1)) * 0.82, material});
  }
  const colour = new THREE.Color();
  const whirl = new THREE.Quaternion();
  const tumble = new THREE.Quaternion();
  const moved = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  return {
    group, spikeList, heatU,
    // Where a chain is fastened, in the crown's own measure
    anchor: (number) => {
      const angle = Math.PI / 4 + (number * Math.PI) / 2;
      return new THREE.Vector3(Math.sin(angle) * (RADIUS + 0.2), 1.6, Math.cos(angle) * (RADIUS + 0.2));
    },
    setEnvironment(map, strength) {
      for (const material of [...goldList, ...stoneList.map((stone) => stone.material), ...spikeList.map((spike) => spike.material)]) {
        material.envMap = map;
        material.envMapIntensity = strength;
      }
    },
    // `amount`: 0 whole, 1 flown apart; `angle`: how far the pieces have whirled round the middle
    scatter(amount, angle) {
      for (const {part, center, out, lift, late, axis, turn} of partList) {
        const much = clamp((amount - late) / (1 - late));
        whirl.setFromAxisAngle(UP, angle);
        tumble.setFromAxisAngle(axis, much * turn);
        part.quaternion.copy(whirl).multiply(tumble);
        moved.set(center.x * (1 + much * out * 0.85), center.y + much * lift, center.z * (1 + much * out * 0.85)).applyQuaternion(whirl);
        part.position.copy(center).applyQuaternion(part.quaternion).negate().add(moved);
      }
    },
    // `cold` 1: it has not woken yet; `rust` and `split`: how far rust and glowing cracks have spread; `alive` 0: its lights are out
    show({t, levelList, beat, heat, melt, white = 0, low = 0, cold = 0, rust = 0, split = 0, alive = 1}) {
      heatU.cold.value = cold;
      heatU.rust.value = rust;
      heatU.split.value = split;
      heatU.heat.value = heat;
      heatU.melt.value = melt;
      heatU.clock.value = t;
      heatU.white.value = white;
      heatU.low.value = low;
      spikeList.forEach((spike, index) => {
        const level = clamp(levelList[index]) * alive * (1 - cold * 0.7);
        for (let number = 0; number < SEGMENTS; number += 1) {
          const share = number / (SEGMENTS - 1);
          const lit = clamp((level * 1.12 - share) * SEGMENTS * 0.8);
          colour.setRGB(2.4, mix(0.5, 1.7, share), mix(0.06, 1.0, share * share)).multiplyScalar(lit * (0.85 + beat * 0.6));
          colour.r += 0.05;
          colour.g += 0.018;
          spike.channel.setColorAt(number, colour);
        }
        spike.channel.instanceColor.needsUpdate = true;
        spike.channel.visible = melt < 0.6;
        spike.material.emissiveIntensity = (0.15 + level ** 2 * 3.2 * (1 - melt) + white) * alive * (1 - cold * 0.8);
        // the stone at the tip sinks with its drooping spike
        spike.spot.y = spike.home - melt * (index % 2 ? 1.4 : 2.6);
        spike.tip.position.y = spike.spot.y;
        spike.knob.position.y = spike.spot.y - 0.55;
      });
      for (const stone of stoneList) stone.material.emissiveIntensity = (0.12 + beat * 0.7 + levelList[Math.floor(stone.share * SPIKES)] ** 2 * 0.8 + heat * (1 - low) + white * 1.5) * alive * (1 - cold * 0.85);
    },
  };
}

// Iron chains, each from a point high in the hall to the crown. A chain that has broken hangs in two pieces.
export function buildChains(count) {
  const iron = new THREE.MeshStandardMaterial({color: 0x6a5c52, metalness: 0.92, roughness: 0.38});
  const link = new THREE.TorusGeometry(0.62, 0.19, 10, 20).scale(0.72, 1.3, 1);
  const mesh = new THREE.InstancedMesh(link, iron, count * LINKS);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const place = new THREE.Object3D();
  const spot = new THREE.Vector3();
  const way = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const along = new THREE.Vector3();
  let index = 0;
  const lay = (from, to, links, sag, shake, t) => {
    way.copy(to).sub(from);
    const long = way.length();
    for (let number = 0; number < links; number += 1, index += 1) {
      const share = (number + 0.5) / links;
      const bow = Math.sin(share * Math.PI);
      spot.copy(from).addScaledVector(way, share);
      spot.y -= bow * sag;
      spot.x += bow * shake * Math.sin(t * 23 + share * 9 + from.x);
      spot.z += bow * shake * Math.cos(t * 19 + share * 11 + from.z);
      along.copy(way).multiplyScalar(1 / long);
      along.y -= (Math.cos(share * Math.PI) * Math.PI * sag) / long;
      turn.setFromUnitVectors(UP, along.normalize());
      place.quaternion.copy(turn);
      place.rotateY(number % 2 ? Math.PI / 2 : 0);
      place.position.copy(spot);
      place.scale.setScalar(Math.min(1.25, (long / links / 1.15) * 1.02));
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
    }
  };
  const low = new THREE.Vector3();
  const high = new THREE.Vector3();

  return {mesh, iron,
    // `list` holds {from: the top, to: the crown, broken: seconds since it broke or below 0, shake}
    show(t, list) {
      index = 0;
      for (const {from, to, broken, shake} of list) {
        if (broken < 0) {
          lay(from, to, LINKS, 0.5, shake, t);
          continue;
        }
        // the upper piece swings, the lower one drops and hangs outwards from the crown
        const swing = Math.sin(broken * 3.1) * Math.exp(-broken * 0.35);
        high.set(from.x * (1 - 0.25 * swing), Math.max(from.y - 26, 14), from.z * (1 - 0.25 * swing));
        lay(from, high, LINKS / 2, 0.2, shake, t);
        const fallen = 1 - Math.exp(-broken * 2.2);
        low.set(to.x * 1.75, Math.max(0.6, to.y - 12 * fallen), to.z * 1.75).lerp(spot.copy(from).lerp(to, 0.5), 1 - fallen);
        lay(low, to, LINKS / 2, 2.5 * fallen, shake, t);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
