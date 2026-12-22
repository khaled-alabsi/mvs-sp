// A giant crown of gothic gold and the iron chains it hangs on. The crown is an equalizer: each of its sixteen spikes listens to its own band, a
// channel on its face fills with light and its stone flares. The band is engraved (scrolls, and PJ ABSI twice), its edges are worn bright, and the
// gold can grow hot and melt.
import * as THREE from "three";
import {clamp, mix} from "./song.js";

export const SPIKES = 16;
export const RADIUS = 8;
const SEGMENTS = 11;               // of the light channel on each spike
const LINKS = 46;                  // of one chain

const NOISE = `
  float crChance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float crSoft(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(crChance(i), crChance(i + vec3(1,0,0)), f.x), mix(crChance(i + vec3(0,1,0)), crChance(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(crChance(i + vec3(0,0,1)), crChance(i + vec3(1,0,1)), f.x), mix(crChance(i + vec3(0,1,1)), crChance(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

// Gold: fully metal, with clouds of tarnish, small dents and scratches. `heatU` makes it glow and droop.
function buildGold(heatU, {colour = 0xffbe55, roughness = 0.26, maps = {}, bumpScale = 1} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, metalness: 1, roughness, ...maps, bumpScale});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, heatU);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nuniform float melt; varying vec3 vGold;\n${NOISE}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vGold = position;
        float sag = crSoft(vec3(position.x * 0.9, position.y * 0.25, position.z * 0.9));
        transformed.y -= melt * sag * sag * max(position.y + 0.5, 0.0) * 0.75;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float heat, clock; varying vec3 vGold;\n${NOISE}\nfloat goldCloud, goldFine;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        goldCloud = crSoft(vGold * 0.8) * 0.6 + crSoft(vGold * 2.6) * 0.4;
        goldFine = crSoft(vGold * 14.0);
        diffuseColor.rgb *= mix(vec3(0.62, 0.45, 0.3), vec3(1.08, 1.05, 1.0), smoothstep(0.2, 0.65, goldCloud));
        diffuseColor.rgb *= 0.9 + goldFine * 0.18;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * (0.7 + (1.0 - goldCloud) * 0.8) + smoothstep(0.7, 0.9, crSoft(vec3(vGold.x * 9.0, vGold.y * 1.2, vGold.z * 9.0))) * 0.18, 0.07, 1.0);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float run = crSoft(vec3(vGold.x * 1.3, vGold.y * 0.7 + clock * 1.6, vGold.z * 1.3)) * 0.65 + crSoft(vGold * 3.5 + vec3(0.0, clock * 2.4, 0.0)) * 0.35;
        float hot = clamp((run - 0.5) * 2.2 + heat - 0.35, 0.0, 1.0) * heat;
        totalEmissiveRadiance += mix(vec3(0.0), vec3(0.42, 0.04, 0.0), smoothstep(0.0, 0.3, hot)) + vec3(0.6, 0.24, 0.02) * smoothstep(0.3, 0.7, hot) + vec3(0.35, 0.35, 0.18) * smoothstep(0.65, 0.95, hot);
        diffuseColor.rgb *= 1.0 - clamp(hot, 0.0, 1.0) * 0.55;`);
  };
  material.customProgramCacheKey = () => "regalia gold" + (maps.map ? "engraved" : "");

  return material;
}

// The engraving of the band, drawn once: how high the metal stands, and how dark and rough the grooves are
function paintBand(random) {
  const [wide, high] = [4096, 192];
  const make = () => {
    const canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high});
    return [canvas, canvas.getContext("2d")];
  };
  const [bumpCanvas, pen] = make();
  pen.fillStyle = "#808080";
  pen.fillRect(0, 0, wide, high);
  pen.lineCap = "round";
  const stroke = (colour, width, path) => {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    path();
    pen.stroke();
  };
  for (const y of [16, high - 16]) {
    stroke("#202020", 5, () => { pen.moveTo(0, y); pen.lineTo(wide, y); });
    for (let x = 0; x < wide; x += 32) {
      pen.fillStyle = "#d8d8d8";
      pen.beginPath();
      pen.arc(x + 16, y + (y < 90 ? 14 : -14), 6, 0, Math.PI * 2);
      pen.fill();
    }
  }
  // Scrollwork: pairs of spirals with leaves
  for (let x = 0; x < wide; x += 128) {
    for (const half of [-1, 1]) {
      const [cx, cy] = [x + 64 + half * 30, high / 2 + half * 10];
      for (const [colour, width, lift] of [["#1a1a1a", 13, 0], ["#e8e8e8", 6, -2]]) {
        stroke(colour, width, () => {
          for (let step = 0; step <= 60; step += 1) {
            const share = step / 60;
            const turn = share * Math.PI * 3.1 * half + (half < 0 ? 0.6 : 3.7);
            const far = 46 * (1 - share * 0.8);
            pen[step ? "lineTo" : "moveTo"](cx + Math.cos(turn) * far, cy + Math.sin(turn) * far + lift);
          }
        });
      }
      for (let leaf = 0; leaf < 4; leaf += 1) {
        pen.fillStyle = "#c8c8c8";
        pen.beginPath();
        pen.ellipse(cx + (random() - 0.5) * 80, high / 2 + (random() - 0.5) * 90, 16, 5, random() * 3, 0, Math.PI * 2);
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
    stroke("#f0f0f0", 9, () => pen.roundRect(middle - 265, 28, 530, high - 56, 34));
    stroke("#181818", 5, () => pen.roundRect(middle - 248, 42, 496, high - 84, 24));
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
  const bump = new THREE.CanvasTexture(bumpCanvas);
  const [colourCanvas, ink] = make();
  ink.filter = "brightness(1.55) contrast(1.25)";
  ink.drawImage(bumpCanvas, 0, 0);
  const colour = new THREE.CanvasTexture(colourCanvas);
  colour.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [bump, colour]) texture.anisotropy = 16;

  return {bump, colour};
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
  const heatU = {heat: {value: 0}, melt: {value: 0}, clock: {value: 0}};
  const group = new THREE.Group();
  const paint = paintBand(random);
  const face = buildGold(heatU, {roughness: 0.3});
  const worn = buildGold(heatU, {colour: 0xffd27c, roughness: 0.13});
  const deep = buildGold(heatU, {colour: 0xb47a2c, roughness: 0.45});
  const engraved = buildGold(heatU, {maps: {map: paint.colour, bumpMap: paint.bump, roughnessMap: null}, bumpScale: 5, roughness: 0.3});
  const goldList = [face, worn, deep, engraved];
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  // 1. The band: the engraved field, the inside, and thick worn rims with rows of beads
  add(new THREE.CylinderGeometry(RADIUS + 0.12, RADIUS + 0.12, 2.5, 256, 1, true), engraved);
  add(new THREE.CylinderGeometry(RADIUS - 0.35, RADIUS - 0.35, 3.3, 128, 1, true), deep).material.side = THREE.DoubleSide;
  for (const [y, thick, far] of [[1.55, 0.34, 0.14], [-1.55, 0.38, 0.14], [1.17, 0.11, 0.2], [-1.17, 0.11, 0.2], [-1.98, 0.14, 0.02]]) {
    add(new THREE.TorusGeometry(RADIUS + far, thick, 20, 256).rotateX(Math.PI / 2), worn, 0, y, 0);
  }
  const bead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 12, 9), worn, 360);
  const place = new THREE.Object3D();
  for (let index = 0; index < 360; index += 1) {
    const angle = ((index % 180) / 180) * Math.PI * 2;
    place.position.set(Math.sin(angle) * (RADIUS + 0.42), index < 180 ? 1.86 : -1.86, Math.cos(angle) * (RADIUS + 0.42));
    place.updateMatrix();
    bead.setMatrixAt(index, place.matrix);
  }
  bead.frustumCulled = false;
  group.add(bead);
  // Teeth that hang under the band like a gothic frieze
  const tooth = new THREE.Shape([[-0.42, 0], [-0.12, -0.35], [-0.2, -0.6], [0, -1.05], [0.2, -0.6], [0.12, -0.35], [0.42, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (let index = 0; index < 48; index += 1) {
    const geometry = new THREE.ExtrudeGeometry(tooth, {depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1}).translate(0, -1.9, 0.08);
    add(bendRound(geometry, ((index + 0.5) / 48) * Math.PI * 2), face);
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
    const stone = add(stoneShape, material, Math.sin(angle) * (RADIUS + 0.28), 0, Math.cos(angle) * (RADIUS + 0.28));
    stone.rotation.y = angle;
    const setting = add(new THREE.TorusGeometry(0.66, 0.14, 12, 40).scale(0.82, 1, 1), worn, stone.position.x, 0, stone.position.z);
    setting.rotation.y = angle;
    stoneList.push({material, share: (index / SPIKES) * 0.85});
  }

  // 3. The spikes, their channels of light and their stones at the tip
  const spikeList = [];
  const channel = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.3, 0.12), new THREE.MeshBasicMaterial(), SPIKES * SEGMENTS);
  channel.frustumCulled = false;
  group.add(channel);
  const tipShape = new THREE.OctahedronGeometry(0.36, 0).scale(1, 1.5, 1);
  for (let index = 0; index < SPIKES; index += 1) {
    const isTall = index % 2 === 0;
    const angle = (index / SPIKES) * Math.PI * 2;
    const height = isTall ? 7.6 : 4.6;
    const geometry = new THREE.ExtrudeGeometry(buildSpikeShape(isTall), {depth: 0.34, bevelEnabled: true, bevelSize: 0.11, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 10});
    geometry.translate(0, 1.6, -0.17);
    add(bendRound(geometry, angle), [face, worn]);
    // a raised rib along the middle, under the light
    add(bendRound(new THREE.BoxGeometry(0.42, height * 0.62, 0.14, 2, 10, 1).translate(0, 1.6 + height * 0.34, 0.24), angle), deep);
    for (let part = 0; part < SEGMENTS; part += 1) {
      const y = 1.95 + (part / SEGMENTS) * height * 0.6;
      const far = RADIUS + 0.38 + 0.024 * y * y;
      place.position.set(Math.sin(angle) * far, y, Math.cos(angle) * far);
      place.rotation.set(0, angle, 0);
      place.scale.set(1, isTall ? 1 : 0.6, 1);
      place.updateMatrix();
      channel.setMatrixAt(index * SEGMENTS + part, place.matrix);
    }
    const tipY = 1.6 + height + 0.35;
    const far = RADIUS + 0.024 * tipY * tipY;
    const spot = new THREE.Vector3(Math.sin(angle) * far, tipY, Math.cos(angle) * far);
    const material = new THREE.MeshPhysicalMaterial({color: 0xffc27a, metalness: 0.2, roughness: 0.05, clearcoat: 1, flatShading: true, emissive: 0xff7a22, emissiveIntensity: 0.4});
    const tip = add(tipShape, material, spot.x, spot.y, spot.z);
    tip.rotation.y = angle;
    const knob = add(new THREE.SphereGeometry(0.2, 14, 10), worn, spot.x, spot.y - 0.55, spot.z);
    spikeList.push({angle, spot, home: spot.y, tip, knob, share: (((index * 7) % SPIKES) / (SPIKES - 1)) * 0.82, material});
  }
  const colour = new THREE.Color();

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
    show({t, levelList, beat, heat, melt}) {
      heatU.heat.value = heat;
      heatU.melt.value = melt;
      heatU.clock.value = t;
      spikeList.forEach((spike, index) => {
        const level = clamp(levelList[index]);
        spike.level = level;
        for (let part = 0; part < SEGMENTS; part += 1) {
          const share = part / (SEGMENTS - 1);
          const lit = clamp((level * 1.12 - share) * SEGMENTS * 0.8);
          colour.setRGB(2.4, mix(0.5, 1.7, share), mix(0.06, 1.0, share * share)).multiplyScalar(lit * (0.85 + beat * 0.6));
          colour.r += 0.05;
          colour.g += 0.018;
          channel.setColorAt(index * SEGMENTS + part, colour);
        }
        spike.material.emissiveIntensity = 0.15 + level ** 2 * 3.2 * (1 - melt);
        // the stone at the tip sinks with its drooping spike
        spike.spot.y = spike.home - melt * (index % 2 ? 1.4 : 2.6);
        spike.tip.position.y = spike.spot.y;
        spike.knob.position.y = spike.spot.y - 0.55;
      });
      channel.instanceColor.needsUpdate = true;
      channel.visible = melt < 0.6;
      for (const stone of stoneList) stone.material.emissiveIntensity = 0.12 + beat * 0.7 + levelList[Math.floor(stone.share * SPIKES)] ** 2 * 0.8 + heat;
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
