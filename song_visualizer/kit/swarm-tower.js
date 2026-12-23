// The tower city: sewers at its foot, slums of crooked roofs, the guard wall with the great gate, marble halls, and the round floor of the kings on top.
// A ramp winds round it from the foot to the top. The front of the tower looks along +z; an angle is counted from there, so x = sin, z = cos.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildStone} from "./swarm-kings.js";
import {ball, loft} from "./swarm-rabbit.js";
import {roughBox} from "./swarm-rough.js";
import {clamp, mix} from "./song.js";

export const SUMMIT = 180;
export const TURN = 36;                // the ramp goes once round the tower for so much height
export const RAMP_WIDE = 5;
const RADIUS = [[0, 31], [38, 29], [44, 25], [80, 24], [122, 23], [128, 20], [170, 19], [180, 21]];
export const radiusAt = (y) => {
  const next = RADIUS.findIndex(([height]) => height >= y);
  if (next <= 0) return next === 0 ? RADIUS[0][1] : RADIUS.at(-1)[1];
  const [one, two] = [RADIUS[next - 1], RADIUS[next]];
  return mix(one[1], two[1], (y - one[0]) / (two[0] - one[0]));
};
export const angleAt = (y) => (y / TURN) * Math.PI * 2;
export const spotAt = (angle, radius, y, into = new THREE.Vector3()) => into.set(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
// The middle of the ramp at a height
export const rampAt = (y, out = 0.5, into = new THREE.Vector3()) => spotAt(angleAt(y), radiusAt(y) + RAMP_WIDE * out, y, into);

const BANDS = 32;
export const PIPES = [[9, 0.55], [15, -0.75], [26, 0.15], [20, 1.7], [12, 2.9], [30, -2.2]];        // of the sewers: height and angle of each pipe's mouth
export const PIPE_OUT = 9;            // how far a pipe's mouth stands out of the wall

// Collects the pieces of one material, so that they are drawn at once
function buildBatch() {
  const dict = new Map();
  const add = (material, geometry) => {
    if (geometry.attributes.uv) geometry.deleteAttribute("uv");
    if (!geometry.index) geometry.setIndex(Array.from({length: geometry.attributes.position.count}, (_, index) => index));
    if (!dict.has(material)) dict.set(material, []);
    dict.get(material).push(geometry);
  };
  const into = (group, {cast = true} = {}) => {
    for (const [material, list] of dict) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  };
  return {add, into};
}

// Turns a piece that was made at the front (along +z, at distance 0) round to its place on the tower
const place = (geometry, angle, radius, y) => geometry.translate(0, y, radius).rotateY(angle);
const box = (w, h, d, x = 0, y = 0, z = 0) => roughBox(w, h, d, x, y, z, 0.11);
const plate = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// Lit windows of many towers: each column listens to one band and lights its windows up to that height
function buildWindows(list, uniforms) {
  const shape = new THREE.PlaneGeometry(1, 1);
  const info = new Float32Array(list.length * 3);
  const tint = new Float32Array(list.length * 3);
  const mesh = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute vec3 aInfo, aTint; uniform float bands[${BANDS}]; uniform float beat; varying vec3 vTint; varying vec2 vAt; varying float vLit, vFar, vSeed;
      void main() {
        float level = bands[int(aInfo.x)];
        vLit = smoothstep(aInfo.y - 0.04, aInfo.y + 0.04, level * 1.15);
        vSeed = aInfo.z; vTint = aTint; vAt = uv - 0.5;
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(position * (1.0 + 0.12 * beat * vLit), 1.0);
        vFar = -seen.z; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 fogColour; uniform float fogDense, beat; varying vec3 vTint; varying vec2 vAt; varying float vLit, vFar, vSeed;
      void main() {
        if (vAt.y > 0.2 && length(vec2(vAt.x, (vAt.y - 0.2) * 1.6)) > 0.5) discard;
        float warm = 1.0 - smoothstep(0.1, 0.75, length(vAt * vec2(1.4, 1.0) + vec2(0.0, 0.12)));
        float frame = step(abs(vAt.x), 0.03) * 0.6;
        vec3 lit = vTint * (0.45 + warm * 1.25 + vSeed * 0.3) * (0.85 + beat * 0.6) * (1.0 - frame);
        vec3 dark = vec3(0.012, 0.016, 0.028) + vTint * 0.012;
        vec3 colour = mix(dark, lit, vLit);
        float haze = 1.0 - exp(-fogDense * fogDense * vFar * vFar * 0.6);
        gl_FragColor = vec4(mix(colour, fogColour, haze), 1.0);
      }`,
  }), list.length);
  const holder = new THREE.Object3D();
  list.forEach(({x, y, z, turn, wide, high, band, share, colour, seed}, index) => {
    holder.position.set(x, y, z);
    holder.rotation.set(0, turn, 0);
    holder.scale.set(wide, high, 1);
    holder.updateMatrix();
    mesh.setMatrixAt(index, holder.matrix);
    info.set([band, share, seed], index * 3);
    tint.set(colour, index * 3);
  });
  shape.setAttribute("aInfo", new THREE.InstancedBufferAttribute(info, 3));
  shape.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
  mesh.frustumCulled = false;
  return mesh;
}

const SPRITE_NOISE = `
  float chance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float soft(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(chance(i), chance(i + vec3(1,0,0)), f.x), mix(chance(i + vec3(0,1,0)), chance(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(chance(i + vec3(0,0,1)), chance(i + vec3(1,0,1)), f.x), mix(chance(i + vec3(0,1,1)), chance(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

// Flames that rise from chimneys, torches and lamps: each jet listens to one band. `list`: {x, y, z, band, high, wide, colour, puffs, least}
export function buildFlames(list, uniforms) {
  const total = list.reduce((sum, jet) => sum + jet.puffs, 0);
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  const base = new Float32Array(total * 3);
  const info = new Float32Array(total * 4);
  const form = new Float32Array(total * 2);
  const tint = new Float32Array(total * 3);
  let index = 0;
  list.forEach((jet, number) => {
    for (let puff = 0; puff < jet.puffs; puff += 1, index += 1) {
      base.set([jet.x, jet.y, jet.z], index * 3);
      info.set([puff / jet.puffs, jet.band, (number * 7.31 + puff * 1.77) % 10, jet.high], index * 4);
      form.set([jet.wide, jet.least ?? 0.12], index * 2);
      tint.set(jet.colour, index * 3);
    }
  });
  for (const [name, data, size] of [["aBase", base, 3], ["aInfo", info, 4], ["aForm", form, 2], ["aTint", tint, 3]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
  geometry.instanceCount = total;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aBase, aTint; attribute vec4 aInfo; attribute vec2 aForm; uniform float bands[${BANDS}]; uniform float now, beat;
      varying vec3 vTint; varying vec2 vAt; varying float vShare, vSeed, vPower;
      void main() {
        float level = clamp(aForm.y + bands[int(aInfo.y)] * (1.0 - aForm.y) + beat * 0.18, 0.0, 1.3);
        float share = fract(aInfo.x + now * (1.3 + fract(aInfo.z) * 0.4));
        vec3 at = aBase + vec3(0.0, share * aInfo.w * level, 0.0);
        at.x += sin(now * 5.0 + aInfo.z * 3.0 + share * 6.0) * aForm.x * 0.45 * share;
        float size = aForm.x * (1.05 - share * 0.7) * (0.55 + level * 0.6);
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        seen.xy += position.xy * size * vec2(1.0, 1.35);
        vTint = aTint; vAt = position.xy; vShare = share; vSeed = aInfo.z; vPower = level;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${SPRITE_NOISE} uniform float now; varying vec3 vTint; varying vec2 vAt; varying float vShare, vSeed, vPower;
      void main() {
        float cloud = soft(vec3(vAt * 2.4 - vec2(0.0, now * 3.0), vSeed * 9.0)) * 0.65 + soft(vec3(vAt * 5.5 - vec2(0.0, now * 6.0), vSeed)) * 0.35;
        float body = smoothstep(1.0, 0.15, length(vAt) + (cloud - 0.5) * 0.9);
        vec3 colour = mix(vec3(1.3, 1.05, 0.7) * (0.5 + vTint), vTint, smoothstep(0.0, 0.45, vShare));
        gl_FragColor = vec4(colour * body * body * (1.0 - vShare) * (0.35 + vPower * 0.75), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

// Soft clouds: each a puff turned to the camera, lit from above and from the side of the sun
function buildClouds(random, uniforms) {
  const list = [];
  for (let number = 0; number < 520; number += 1) {
    const angle = random() * Math.PI * 2;
    const far = 75 + random() ** 1.3 * 520;
    if (far < 260 && Math.sin(angle * 5 + far * 0.03) + Math.sin(angle * 3 - far * 0.021) > 0.1) continue;        // breaks, through which the city is seen
    list.push([Math.sin(angle) * far, 128 + random() * 16 + (random() < 0.08 ? 26 : 0) - far * 0.015, Math.cos(angle) * far, 16 + random() * 34, random()]);
  }
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((item) => item.slice(0, 4))), 4));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(list.map((item) => item[4])), 1));
  geometry.instanceCount = list.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aPlace; attribute float aSeed; uniform float now; varying vec2 vAt; varying float vSeed, vFar;
      void main() {
        float turn = now * 0.006;
        vec3 at = vec3(aPlace.x * cos(turn) + aPlace.z * sin(turn), aPlace.y, -aPlace.x * sin(turn) + aPlace.z * cos(turn));
        vec4 seen = viewMatrix * vec4(at, 1.0);
        vFar = -seen.z;
        seen.xy += position.xy * aPlace.w * vec2(1.6, 0.75);
        vAt = position.xy; vSeed = aSeed;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${SPRITE_NOISE} uniform vec3 cloudLow, cloudHigh, fogColour; uniform float fogDense, cloudAmount; varying vec2 vAt; varying float vSeed, vFar;
      void main() {
        float cloud = soft(vec3(vAt * 2.0, vSeed * 40.0)) * 0.55 + soft(vec3(vAt * 4.7, vSeed * 17.0)) * 0.3 + soft(vec3(vAt * 11.0, vSeed)) * 0.15;
        float body = smoothstep(1.0, 0.25, length(vAt) + (cloud - 0.5) * 1.35);
        vec3 colour = mix(cloudLow, cloudHigh, clamp(vAt.y * 0.7 + 0.4 + (cloud - 0.5) * 1.3, 0.0, 1.0));
        colour = mix(colour, fogColour, (1.0 - exp(-fogDense * fogDense * vFar * vFar * 0.25)) * 0.8);
        gl_FragColor = vec4(colour, body * 0.82 * cloudAmount * smoothstep(8.0, 45.0, vFar));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

function buildSky(uniforms) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(850, 48, 32), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${SPRITE_NOISE} uniform vec3 skyTop, skyLow, fogColour, sunWay, sunColour; uniform float now, stars, flash; varying vec3 way;
      void main() {
        vec3 d = normalize(way);
        float high = clamp(d.y, 0.0, 1.0);
        vec3 colour = mix(skyLow, skyTop, pow(high, 0.55));
        colour = mix(fogColour, colour, smoothstep(-0.05, 0.16, d.y));
        float near_ = max(dot(d, sunWay), 0.0);
        colour += sunColour * (pow(near_, 700.0) * 5.0 + pow(near_, 24.0) * 0.55 + pow(near_, 4.0) * 0.18);
        vec3 p = d * 3.0 + vec3(now * 0.012, 0.0, 0.0);
        p.y *= 3.2;
        float wisp = soft(p * 2.0) * 0.55 + soft(p * 4.3) * 0.3 + soft(p * 9.0) * 0.15;
        float cover = smoothstep(0.45, 0.78, wisp) * smoothstep(-0.02, 0.2, d.y) * (1.0 - high * 0.6);
        colour = mix(colour, skyLow * 0.45 + sunColour * pow(near_, 3.0) * 0.8 + skyTop * 0.4, cover * 0.85);
        vec3 cell = floor(d * 220.0);
        colour += vec3(0.8, 0.85, 1.0) * step(0.9965, chance(cell)) * smoothstep(0.5, 0.15, length(fract(d * 220.0) - 0.5)) * 1.5 * stars * smoothstep(0.05, 0.4, d.y) * (1.0 - cover) * (0.4 + chance(cell + 1.0));
        gl_FragColor = vec4(colour + flash * vec3(0.7, 0.75, 0.9) * (0.25 + wisp), 1.0);
      }`,
  }));
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  return mesh;
}

// PJ ABSI cut into a slab of stone: the letters lie deep, with light on their lower edge
function buildCarving(wide, high) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: Math.round(1024 * high / wide)});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#645a50";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let number = 0; number < 9000; number += 1) {
    pen.fillStyle = chance() < 0.5 ? "rgba(40,32,28,0.25)" : "rgba(220,205,190,0.18)";
    pen.fillRect(chance() * canvas.width, chance() * canvas.height, 1 + chance() * 6, 1 + chance() * 5);
  }
  pen.strokeStyle = "rgba(30,22,18,0.75)";
  pen.lineWidth = 14;
  pen.strokeRect(22, 22, canvas.width - 44, canvas.height - 44);
  pen.font = `bold ${Math.round(canvas.height * 0.62)}px Georgia, serif`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (const [dx, dy, tint] of [[0, 7, "#f4dfb8"], [0, -6, "#1a1210"], [0, 0, "#3b2a1c"]]) {
    pen.fillStyle = tint;
    pen.fillText("PJ ABSI", canvas.width / 2 + dx, canvas.height / 2 + dy);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(new THREE.BoxGeometry(wide, high, 0.8), [0, 1, 2, 3, 4, 5].map((face) => new THREE.MeshStandardMaterial(
    face === 4 ? {map, roughness: 0.75, emissive: 0xffc070, emissiveMap: map, emissiveIntensity: 0.16} : {color: 0x6a6058, roughness: 0.8})));
}

export function buildTower(random) {
  const group = new THREE.Group();
  const uniforms = {bands: {value: new Array(BANDS).fill(0)}, now: {value: 0}, beat: {value: 0}, fogColour: {value: new THREE.Color()}, fogDense: {value: 0.003},
                    skyTop: {value: new THREE.Color()}, skyLow: {value: new THREE.Color()}, sunWay: {value: new THREE.Vector3(0, 0.3, -1).normalize()},
                    sunColour: {value: new THREE.Color()}, cloudLow: {value: new THREE.Color()}, cloudHigh: {value: new THREE.Color()}, cloudAmount: {value: 1},
                    stars: {value: 1}, flash: {value: 0}};
  const materials = {
    brick: buildStone(0x46534c, {blocks: 0.75, vein: 0.12, rough: 0.5, grime: 1}),
    pipe: buildStone(0x5c5048, {vein: 0.1, grain: 1.3, rough: 0.48, metalness: 0.7, rust: 1}),
    hollow: new THREE.MeshBasicMaterial({color: 0x020403}),
    plaster: buildStone(0x8a7462, {vein: 0.3, grain: 1.6, rough: 0.85, grime: 1, blocks: 1.3}),
    timber: buildStone(0x4a3020, {vein: 0.2, grain: 1.4, rough: 0.8, wood: 1}),
    tiles: buildStone(0x7a3a2a, {vein: 0.1, grain: 2.2, rough: 0.6, grime: 0.9, moss: 0.5}),
    slate: buildStone(0x3a4256, {vein: 0.2, grain: 2.2, rough: 0.45, grime: 0.8, moss: 0.3}),
    wall: buildStone(0x555a66, {blocks: 0.5, vein: 0.15, rough: 0.7, grime: 0.8}),
    iron: buildStone(0x34302e, {vein: 0.05, grain: 2, rough: 0.42, metalness: 0.85, rust: 0.6}),
    marble: buildStone(0xd8cfbe, {vein: 0.5, grain: 0.7, rough: 0.3, grime: 0.45}),
    gold: new THREE.MeshStandardMaterial({color: 0xc8922f, metalness: 0.95, roughness: 0.3}),
    stair: buildStone(0xe0ae48, {vein: 0.3, grain: 1.8, rough: 0.3, metalness: 0.55, grime: 0.5}),
    cloth: new THREE.MeshStandardMaterial({color: 0x5a0d14, roughness: 0.8, side: THREE.DoubleSide}),
    city: buildStone(0x232733, {blocks: 0.35, vein: 0.1, grain: 0.6, rough: 0.8}),
  };
  const {brick, pipe, hollow, plaster, timber, tiles, slate, wall, iron, marble, gold, cloth, city} = materials;
  materials.stair.emissive.set(0x1e1202);        // the golden stairs and the white stone of the halls hold a little light of their own
  materials.marble.emissive.set(0x1c1610);
  const batch = buildBatch();
  const windowList = [];
  const flameList = [];
  const lampList = [];
  const addWindow = (angle, radius, y, wide, high, band, share, colour) => {
    const spot = spotAt(angle, radius, y);
    windowList.push({x: spot.x, y: spot.y, z: spot.z, turn: angle, wide, high, band, share, colour, seed: random()});
  };

  // 1. The core, in pieces of one material each
  const corePiece = (from, to, material) => {
    const lineList = [[radiusAt(from), from], ...RADIUS.filter(([y]) => y > from && y < to).map(([y, r]) => [r, y]), [radiusAt(to), to]];
    batch.add(material, new THREE.LatheGeometry(lineList.map(([r, y]) => new THREE.Vector2(r, y)), 96));
    batch.add(material, new THREE.TorusGeometry(radiusAt(to) + 0.5, 0.9, 8, 96).rotateX(Math.PI / 2).translate(0, to, 0));
  };
  corePiece(0, 42, brick);
  corePiece(42, 80, plaster);
  corePiece(80, 124, wall);
  corePiece(124, 174, marble);

  // 2. The ramp: steps all the way up
  for (let y = 0.4; y < SUMMIT - 1; ) {
    const radius = radiusAt(y);
    const material = y < 42 ? brick : y < 80 ? timber : y < 124 ? wall : materials.stair;
    const long = 1.5;
    const rise = (TURN * long) / (Math.PI * 2 * (radius + RAMP_WIDE / 2));
    batch.add(material, place(box(long * 1.12, y < 80 && y > 42 ? 0.3 : 0.7, RAMP_WIDE, 0, -0.45, 0), angleAt(y), radius + RAMP_WIDE / 2, y));
    if (y >= 124) batch.add(marble, place(box(long * 1.14, 0.9, RAMP_WIDE - 0.4, 0, -1.25, 0), angleAt(y), radius + RAMP_WIDE / 2 - 0.2, y));
    if (Math.floor(y / rise) % 7 === 0) batch.add(y < 124 ? material : marble, place(box(0.7, 3.4, 0.9, 0, -2.1, 0).rotateX(0.0), angleAt(y), radius + 0.7, y));
    y += rise;
  }

  // 3. Sewers: vaults, pipes, grates, small lamps
  for (const [y, count, shift] of [[0, 14, 0], [15, 12, 0.3], [29, 14, 0.1]]) {
    for (let number = 0; number < count; number += 1) {
      const angle = (number / count) * Math.PI * 2 + shift;
      const radius = radiusAt(y + 6);
      batch.add(brick, place(new THREE.TorusGeometry(4, 1.1, 8, 20, Math.PI).translate(0, 6, 0), angle, radius, y));
      for (const half of [-1, 1]) batch.add(brick, place(box(2, 6.4, 2.2, half * 4, 3, 0), angle, radius, y));
      batch.add(hollow, place(new THREE.CircleGeometry(3.6, 20, 0, Math.PI).translate(0, 6, 0.12), angle, radius, y));
      batch.add(hollow, place(new THREE.PlaneGeometry(7.2, 6).translate(0, 3, 0.12), angle, radius, y));
      for (let bar = -3; bar <= 3; bar += 2) addWindow(angle + bar * 0.9 / radius, radius + 0.3, y + 2.6, 0.75, 2.6, (number * 3 + bar + 3) % 16, (Math.abs(bar) + 1) / 6, [0.1, 0.62, 0.42]);
    }
  }
  for (const [y, angle] of PIPES) {
    const radius = radiusAt(y);
    batch.add(pipe, place(new THREE.CylinderGeometry(2.6, 2.6, PIPE_OUT, 32, 1, true).rotateX(Math.PI / 2).translate(0, 0, PIPE_OUT / 2), angle, radius - 0.5, y));
    for (const out of [PIPE_OUT, PIPE_OUT * 0.55, 0.8]) batch.add(pipe, place(new THREE.TorusGeometry(2.7, 0.42, 10, 40).translate(0, 0, out), angle, radius - 0.5, y));
    batch.add(hollow, place(new THREE.CircleGeometry(2.55, 32).translate(0, 0, 1.2), angle, radius - 0.5, y));
  }
  for (let number = 0; number < 26; number += 1) {
    const y = 3 + random() * 34;
    const angle = number * 2.4;
    const spot = spotAt(angle, radiusAt(y) + 1.6, y);
    lampList.push({spot, colour: 0xffa54a, size: 2.6, band: number % 8});
    batch.add(iron, place(box(0.2, 0.2, 1.8, 0, 0.6, 0.9), angle, radiusAt(y), y));
  }

  // 4. Slums: crooked houses that hang on the wall, with roofs, chimneys and beams
  const houseList = [];
  for (let number = 0; number < 120; number += 1) {
    const y = 43 + (number / 120) * 34 + random() * 3;
    const angle = number * 2.39996 + random() * 0.3;
    // the ramp passes at this height at one angle, and no house stands in its way
    const gap = Math.abs(Math.atan2(Math.sin(angle - angleAt(y + 3)), Math.cos(angle - angleAt(y + 3))));
    if (gap < 0.5) continue;
    const [w, h, d] = [3.5 + random() * 4, 3 + random() * 3.5, 3 + random() * 5];
    const tilt = (random() - 0.5) * 0.18;
    const radius = radiusAt(y) - 0.3;
    const bake = (geometry) => place(geometry.translate(0, 0, d / 2).rotateZ(tilt), angle, radius, y);
    batch.add(plaster, bake(box(w, h, d, 0, h / 2, 0)));
    for (const x of [-w / 2, w / 2, 0]) batch.add(timber, bake(box(0.28, h, 0.28, x, h / 2, d / 2)));
    for (const up of [0, h]) batch.add(timber, bake(box(w + 0.3, 0.3, 0.3, 0, up, d / 2)));
    batch.add(timber, bake(box(0.4, 0.4, d * 1.2, -w / 3, -1.2, -0.4).rotateX(-0.45)));
    batch.add(timber, bake(box(0.4, 0.4, d * 1.2, w / 3, -1.2, -0.4).rotateX(-0.45)));
    const rise = 1.4 + random() * 2.2;
    const slope = Math.atan2(rise, w / 2);
    const material = random() < 0.6 ? tiles : slate;
    const long = Math.hypot(w / 2, rise) + 0.6;
    for (const half of [-1, 1]) {
      const onRoof = (geometry) => bake(geometry.rotateZ(-half * slope).translate(half * w / 4, h + rise / 2 + 0.1, 0));
      batch.add(timber, onRoof(plate(long, 0.14, d + 0.8, 0, -0.06, 0)));
      // rows of tiles that lie over each other, some slipped, some gone
      const rows = Math.ceil(long / 0.75);
      const across = Math.ceil((d + 0.9) / 0.8);
      for (let row = 0; row < rows; row += 1) for (let column = 0; column < across; column += 1) {
        if (random() < 0.04) continue;
        const tile = plate(0.92, 0.1, 0.72, 0, 0, 0).rotateZ(half * 0.14).rotateY((random() - 0.5) * 0.14);
        batch.add(material, onRoof(tile.translate(half * (-long / 2 + 0.4 + row * (long - 0.6) / rows), 0.12 + random() * 0.05, -(d + 0.9) / 2 + 0.4 + column * 0.8 + (row % 2) * 0.3)));
      }
    }
    batch.add(timber, bake(box(0.35, 0.35, d + 1.1, 0, h + rise + 0.22, 0)));
    const gable = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, rise]].map(([x, up]) => new THREE.Vector2(x, up)));
    batch.add(plaster, bake(new THREE.ShapeGeometry(gable).translate(0, h, d / 2 - 0.02)));
    batch.add(tiles, bake(box(0.9, 2.6, 0.9, w * 0.28, h + rise * 0.55 + 0.8, -d * 0.15)));
    const rows = Math.max(1, Math.floor(h / 2));
    for (let column = 0; column < 2; column += 1) for (let row = 0; row < rows; row += 1) {
      const local = new THREE.Vector3((column - 0.5) * w * 0.46, 1.3 + row * 2, d + 0.06).applyAxisAngle(new THREE.Vector3(0, 0, 1), tilt);
      local.z += radius;
      local.y += y;
      local.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      windowList.push({x: local.x, y: local.y, z: local.z, turn: angle, wide: 0.95, high: 1.35, band: (number * 2 + column) % 24, share: (row + 0.6) / (rows + 0.4), colour: [1.25, 0.56, 0.14], seed: random()});
    }
    houseList.push({angle, y, radius: radius + d, w, h, d, rise});
    if (number % 5 === 0) {
      lampList.push({spot: spotAt(angle + (w / 2 + 0.3) / radius, radius + d + 0.3, y + h - 0.8), colour: 0xff7a22, size: 3.4, band: number % 8});
    }
    if (number % 7 === 3) {
      const top = spotAt(angle + (w * 0.28) / radius, radius + d * 0.35, y + h + rise * 0.55 + 2.2);
      flameList.push({x: top.x, y: top.y, z: top.z, band: number % 16, high: 5, wide: 0.9, colour: [0.9, 0.35, 0.1], puffs: 7});
    }
  }

  // 5. The guard wall, further out, with its merlons, towers and the great gate at the front
  const WALL = 31;
  const GATE = {y: 92, wide: 12, high: 17};
  const gateHalf = 0.34;
  const arc = (radius, high, y, from, long, material) => batch.add(material, new THREE.CylinderGeometry(radius, radius, high, 96, 1, true, from, long).translate(0, y + high / 2, 0));
  arc(WALL, 24, GATE.y - 8, gateHalf, Math.PI * 2 - gateHalf * 2, wall);
  arc(WALL, 7, GATE.y + 16 + 4, -gateHalf, gateHalf * 2, wall);
  batch.add(wall, new THREE.RingGeometry(radiusAt(100) - 1, WALL, 96).rotateX(-Math.PI / 2).translate(0, GATE.y - 8, 0));
  for (let number = 0; number < 76; number += 1) {
    const angle = (number / 76) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < gateHalf * 0.6) continue;
    batch.add(wall, place(box(1.6, 2.2, 1.4, 0, 1.1, 0), angle, WALL - 0.4, GATE.y + 16));
    if (number % 4 === 0) batch.add(wall, place(box(1.6, 22, 2.4, 0, 11, 0), angle, WALL + 0.6, GATE.y - 8));
    if (number % 4 === 2) {
      const spot = spotAt(angle, WALL + 1, GATE.y + 9);
      batch.add(iron, place(new THREE.CylinderGeometry(0.45, 0.2, 1.4, 10), angle, WALL + 1, GATE.y + 8.2));
      flameList.push({x: spot.x, y: spot.y, z: spot.z, band: (number >> 2) % 20, high: 6.5, wide: 1.05, colour: [1.1, 0.3, 0.06], puffs: 10, least: 0.2});
    }
    if (number % 2 === 1) for (let row = 0; row < 4; row += 1) addWindow(angle, WALL + 0.15, GATE.y - 3 + row * 4.4, 0.8, 2.4, number % 24, (row + 0.5) / 4.3, [1.0, 0.24, 0.08]);
  }
  for (const half of [-1, 1]) {
    const angle = half * gateHalf;
    batch.add(wall, place(new THREE.CylinderGeometry(3.4, 3.8, 34, 24).translate(0, 17, 0), angle, WALL, GATE.y - 8));
    batch.add(slate, place(new THREE.ConeGeometry(4.6, 9, 24).translate(0, 38.5, 0), angle, WALL, GATE.y - 8));
    batch.add(wall, place(new THREE.TorusGeometry(3.7, 0.55, 8, 32).rotateX(Math.PI / 2).translate(0, 33.6, 0), angle, WALL, GATE.y - 8));
    for (let row = 0; row < 5; row += 1) addWindow(angle, WALL + 3.75, GATE.y + row * 5, 0.9, 2.6, 4 + row, (row + 0.5) / 5.4, [1.0, 0.3, 0.08]);
    for (let part = 0; part < 2; part += 1) {
      const spot = spotAt(angle * (0.66 - part * 0.02), WALL + 3.2 + part * 2, GATE.y + 1 + part);
      if (part) continue;
      batch.add(iron, new THREE.CylinderGeometry(0.9, 0.4, 1.3, 14).translate(spot.x, spot.y - 0.9, spot.z));
      flameList.push({x: spot.x, y: spot.y, z: spot.z, band: half > 0 ? 2 : 3, high: 7, wide: 1.6, colour: [1.2, 0.36, 0.06], puffs: 16, least: 0.35});
    }
  }
  // The gate: two leaves of dark wood under iron straps and rivets, in a deep stone arch
  const gateZ = WALL - 1.2;
  const leafShape = new THREE.Shape();
  leafShape.moveTo(-GATE.wide / 2, 0);
  leafShape.lineTo(GATE.wide / 2, 0);
  leafShape.lineTo(GATE.wide / 2, GATE.high - GATE.wide / 2);
  leafShape.absarc(0, GATE.high - GATE.wide / 2, GATE.wide / 2, 0, Math.PI, false);
  leafShape.lineTo(-GATE.wide / 2, 0);
  const holeShape = new THREE.Path();                             // the keyhole in the right leaf
  holeShape.absarc(2.4, 6.4, 0.85, -1.0, Math.PI + 1.0, false);
  holeShape.lineTo(1.6, 4.2);
  holeShape.lineTo(3.2, 4.2);
  leafShape.holes.push(holeShape);
  batch.add(timber, new THREE.ExtrudeGeometry(leafShape, {depth: 0.8, bevelEnabled: false, curveSegments: 24}).translate(0, GATE.y, gateZ - 0.8));
  batch.add(iron, box(0.35, GATE.high - 0.4, 0.2, 0, GATE.y + GATE.high / 2, gateZ));
  for (const half of [-1, 1]) for (const up of [2, 8.6, 12.6]) {
    batch.add(iron, new THREE.TorusGeometry(6.4, 0.24, 6, 32, 0.95).rotateZ(Math.PI / 2 - 0.475).translate(half * 3, GATE.y + up - 6.3, gateZ + 0.05));
    for (let rivet = 0; rivet < 6; rivet += 1) batch.add(iron, ball(0.28, half * (0.8 + rivet * 0.95), GATE.y + up - Math.abs(rivet - 2.3) ** 2 * 0.085, gateZ + 0.2, 8, 6));
  }
  batch.add(iron, new THREE.TorusGeometry(1.2, 0.16, 8, 32).translate(2.4, GATE.y + 6.4, gateZ));
  batch.add(timber, box(4.4, 0.6, 3.4, 2.4, GATE.y + 5.1, gateZ - 2.6));        // where he stands behind the keyhole
  batch.add(gold, new THREE.TorusGeometry(0.8, 0.14, 8, 24).translate(-2.4, GATE.y + 6.4, gateZ + 0.2));
  const archY = GATE.y + GATE.high - GATE.wide / 2;
  for (const [radius, tube, z] of [[GATE.wide / 2 + 0.9, 1.1, WALL - 0.2], [GATE.wide / 2 + 2.6, 0.7, WALL - 0.4]]) {
    batch.add(wall, new THREE.TorusGeometry(radius, tube, 10, 48, Math.PI).translate(0, archY, z));
    for (const half of [-1, 1]) batch.add(wall, new THREE.CylinderGeometry(tube, tube, archY - GATE.y, 16).translate(half * radius, (GATE.y + archY) / 2, z));
  }
  batch.add(wall, box(18, 2, 9, 0, GATE.y - 1, WALL - 2));
  const carving = buildCarving(13, 3.2);
  carving.position.set(0, GATE.y + GATE.high + 4.4, WALL + 0.7);
  group.add(carving);
  batch.add(wall, box(15.4, 0.7, 2.2, 0, GATE.y + GATE.high + 6.4, WALL + 0.3));

  // 6. Marble halls: rings of fluted columns, tall gold windows, red hangings
  for (const [floor, count, high] of [[126, 16, 19], [149, 14, 21]]) {
    for (let number = 0; number < count; number += 1) {
      const angle = (number / count) * Math.PI * 2;
      const radius = radiusAt(floor) + 7;
      const column = new THREE.CylinderGeometry(0.85, 1.05, high, 40, 1, true);
      const spots = column.attributes.position;
      for (let index = 0; index < spots.count; index += 1) {
        const much = 1 - 0.09 * Math.abs(Math.sin(Math.atan2(spots.getX(index), spots.getZ(index)) * 10));
        spots.setXYZ(index, spots.getX(index) * much, spots.getY(index), spots.getZ(index) * much);
      }
      column.computeVertexNormals();
      batch.add(marble, place(column.translate(0, high / 2, 0), angle, radius, floor));
      for (const up of [0.3, high - 0.3]) batch.add(gold, place(new THREE.TorusGeometry(1.1, 0.34, 8, 24).rotateX(Math.PI / 2).translate(0, up, 0), angle, radius, floor));
      const between = angle + Math.PI / count;
      for (let row = 0; row < 3; row += 1) for (const step of [-0.22, 0.22]) addWindow(between + step / 2.2, radiusAt(floor + 4 + row * 5) + 0.25, floor + 4.5 + row * 5, 1.5, 3.6, (number * 2 + row) % 28, (row + 0.5) / 3.2, [0.85, 0.5, 0.14]);
      batch.add(marble, place(new THREE.TorusGeometry((Math.PI * radius) / count, 0.45, 8, 20, Math.PI).translate(0, high, 0), between, radius, floor));
      if (number % 4 === 1) batch.add(cloth, place(new THREE.PlaneGeometry(3.4, 10, 8, 1).translate(0, high - 6, 0.6), between, radius, floor));
    }
    batch.add(marble, new THREE.TorusGeometry(radiusAt(floor) + 7, 1.1, 10, 120).rotateX(Math.PI / 2).translate(0, floor + high + 1.6, 0));
    batch.add(marble, new THREE.RingGeometry(radiusAt(floor) - 0.5, radiusAt(floor) + 8.5, 120).rotateX(Math.PI / 2).translate(0, floor - 0.2, 0));
    batch.add(gold, new THREE.TorusGeometry(radiusAt(floor) + 8.5, 0.4, 8, 120).rotateX(Math.PI / 2).translate(0, floor, 0));
  }

  // 7. Under the floor of the kings (kit/swarm-summit.js): its rim and the stone brackets that carry it
  batch.add(gold, new THREE.TorusGeometry(42.2, 0.6, 10, 128).rotateX(Math.PI / 2).translate(0, SUMMIT - 2.4, 0));
  batch.add(marble, new THREE.CylinderGeometry(42.4, 40, 2.2, 96, 1, true).translate(0, SUMMIT - 3.4, 0));
  for (let number = 0; number < 28; number += 1) {
    const angle = (number / 28) * Math.PI * 2;
    batch.add(marble, place(loft([[0, -16, 0.6, 0.5, 0.5], [0, -9, 3, 1, 1.2], [0, -4, 10, 1.3, 1.5], [0, -2.6, 20, 1.4, 1.2]], {sides: 10, steps: 5}), angle, 19, SUMMIT));
    batch.add(marble, place(box(1.6, 1.6, 1.6, 0, 0.8, 0), angle + 0.11, 41, SUMMIT));
  }
  // Organ chimneys below the rim that breathe fire band by band
  for (let number = 0; number < 40; number += 1) {
    const angle = (number / 40) * Math.PI * 2 + 0.04;
    const high = 8 + 5 * Math.abs(Math.sin(number * 0.8));
    const top = spotAt(angle, 45, SUMMIT - 19 + high);
    batch.add(gold, place(new THREE.CylinderGeometry(0.9, 0.9, high, 14, 1, true).translate(0, high / 2, 0), angle, 45, SUMMIT - 19));
    batch.add(iron, place(new THREE.TorusGeometry(0.95, 0.22, 6, 16).rotateX(Math.PI / 2).translate(0, high, 0), angle, 45, SUMMIT - 19));
    batch.add(iron, place(box(0.5, 0.5, 4.4, 0, 0, -2.2), angle, 45, SUMMIT - 17));
    flameList.push({x: top.x, y: top.y, z: top.z, band: number < 20 ? number : 39 - number, high: 10, wide: 1.1, colour: [1.0, 0.36, 0.05], puffs: 12, least: 0.02});
  }

  // 8. The city round the tower: other towers whose windows are the equalizer
  for (let number = 0; number < 70; number += 1) {
    const angle = number * 2.39996;
    const far = 105 + ((number * 47) % 70) / 70 * 250;
    const high = far < 170 ? 30 + random() * 55 : 45 + random() * 115;
    const radius = 4 + random() * 7;
    const round = Math.atan2(Math.sin(angle), Math.cos(angle));
    if ((round > -0.5 && round < 0.4) || (round > -1.18 && round < -0.8)) continue;        // the far views look along here
    const at = spotAt(angle, far, 0);
    batch.add(city, new THREE.CylinderGeometry(radius * 0.82, radius, high, 10).translate(at.x, high / 2, at.z));
    batch.add(city, new THREE.TorusGeometry(radius * 0.9, 0.8, 6, 20).rotateX(Math.PI / 2).translate(at.x, high, at.z));
    if (number % 3) batch.add(slate, new THREE.ConeGeometry(radius * 1.05, 8 + random() * 22, 10).translate(at.x, high + 8, at.z));
    else for (let part = 0; part < 6; part += 1) batch.add(city, box(1.6, 3 + random() * 4, 1.6, at.x + Math.sin(part) * radius * 0.7, high + 1.5, at.z + Math.cos(part) * radius * 0.7));
    const inward = Math.atan2(-at.x, -at.z);
    const rows = Math.floor((high - 8) / 5);
    const colour = [[1.2, 0.55, 0.14], [1.15, 0.3, 0.09], [0.25, 0.7, 1.0], [1.15, 0.75, 0.25], [0.85, 0.25, 0.75]][number % 5];
    for (let column = -2; column <= 2; column += 1) for (let row = 0; row < rows; row += 1) {
      const turn = inward + column * 0.42;
      const r = mix(radius, radius * 0.82, (5 + row * 5) / high) + 0.15;
      windowList.push({x: at.x + Math.sin(turn) * r, y: 5 + row * 5, z: at.z + Math.cos(turn) * r, turn, wide: 1.5, high: 3.1,
                       band: (number + column + 2) % 28, share: (row + 0.5) / rows, colour, seed: random()});
    }
  }

  batch.into(group);
  group.add(buildWindows(windowList, uniforms));
  const flames = buildFlames(flameList, uniforms);
  const sky = buildSky(uniforms);
  const clouds = buildClouds(random, uniforms);
  group.add(flames, clouds);

  // 9. The ground: black water round the foot
  const water = new THREE.Mesh(new THREE.CircleGeometry(700, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x07100d, roughness: 0.62, metalness: 0.4}));
  water.position.y = -0.3;
  water.receiveShadow = true;
  group.add(water);

  return {group, sky, uniforms, lampList, houseList, materials, gate: {...GATE, z: gateZ, wall: WALL, keyhole: new THREE.Vector3(2.4, GATE.y + 6, gateZ)},
    show(t, {bandList, beat}) {
      for (let band = 0; band < BANDS; band += 1) uniforms.bands.value[band] = clamp(bandList[band * 2]);
      uniforms.now.value = t;
      uniforms.beat.value = beat;
    }};
}
