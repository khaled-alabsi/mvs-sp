// The old city under the terrace of `dawn`: crooked rows of gabled houses along winding streets, towers and domes, a river
// with bridges, trams with light, smoke, cranes, hills all round. Its windows are the equalizer: 64 wedges seen from the
// terrace, each lit up to the horizon by its band. `front` is where the sunrise light has reached.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {V, mottle, paint, spot, surface, tube} from "./campervan-stuff.js";
import {SUN_BEARING} from "./dawn-sky.js";
import {clamp, mix, smooth} from "./song.js";

export const GROUND = -17;
const riverZ = (x) => -58 + Math.sin(x * 0.028) * 13 + Math.sin(x * 0.071) * 4;
const RIVER = 8.5;
const streetZ = [-24, -40, -84, -112];
const bend = (x, n) => streetZ[n] + Math.sin(x * 0.043 + n * 2.1) * 4.2;

function colour(geometry, value) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const tint = new THREE.Color(value), list = new Float32Array(flat.attributes.position.count * 3);
  for (let n = 0; n < list.length; n += 3) list.set([tint.r, tint.g, tint.b], n);
  flat.setAttribute("color", new THREE.BufferAttribute(list, 3));
  flat.deleteAttribute("uv");
  return flat;
}
// one house, 1 wide, 1 high to the eaves, 1 deep: walls white so that each can be tinted, a tiled gable roof, chimneys, a dormer
function houseShape(kind) {
  const list = [colour(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), 0xffffff)];
  const rise = [0.5, 0.72, 0.36][kind];
  const gable = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, rise)]);
  list.push(colour(new THREE.ExtrudeGeometry(gable, {depth: 0.98, bevelEnabled: false}).translate(0, 1, -0.49), 0xf0e0d0));
  const slope = Math.atan2(rise, 0.5), long = Math.hypot(rise, 0.5) + 0.07;
  for (const side of [-1, 1]) for (let row = 0; row < 6; row += 1) {
    // rows of tiles that overlap, so that the roof has its drawing
    const s = (row + 0.5) / 6;
    const tile = new THREE.BoxGeometry(long / 6 + 0.02, 0.03, 1.08).rotateZ(-side * slope + side * 0.04);
    tile.translate(side * (0.53 - s * 0.53), 1 + s * rise + 0.012, 0);
    list.push(colour(tile, row % 2 ? 0x74382c : 0x8c4634));
  }
  list.push(colour(new THREE.BoxGeometry(0.06, 0.05, 1.09).translate(0, 1 + rise + 0.02, 0), 0x5a2c24));
  for (const [x, z] of [[-0.24, -0.28], [0.27, 0.22]].slice(0, kind === 2 ? 2 : 1)) {
    list.push(colour(new THREE.BoxGeometry(0.13, rise * 0.9, 0.11).translate(x, 1 + rise * 0.7, z), 0xb08070));
    list.push(colour(new THREE.CylinderGeometry(0.03, 0.035, 0.11, 7).translate(x, 1 + rise * 1.2, z), 0x8a4a34));
  }
  // old beams, shutters and sills, so that no wall near the eye is blank
  for (const face of [0, 1, 2, 3]) {
    const bar = (w, h, x, y, value) => list.push(colour(new THREE.BoxGeometry(w, h, 0.012).translate(x, y, 0.504).rotateY((face * Math.PI) / 2), value));
    for (const y of [0.02, 0.36, 0.68, 0.99]) bar(1.01, 0.022, 0, y, 0x8a5a48);
    for (const x of [-0.49, 0.49]) bar(0.03, 1, x, 0.5, 0x8a5a48);
    for (const side of [-1, 1]) list.push(colour(new THREE.BoxGeometry(0.018, 0.4, 0.012).rotateZ(side * 0.72).translate(side * 0.34, 0.52, 0.503).rotateY((face * Math.PI) / 2), 0x8a5a48));
    for (const x of [-0.2, 0.2]) { bar(0.11, 0.17, x, 0.19, 0x4a6a80); bar(0.14, 0.022, x, 0.09, 0xf0e4d0); bar(0.012, 0.17, x, 0.19, 0xf0e4d0); }
  }
  if (kind !== 1) {
    list.push(colour(new THREE.BoxGeometry(0.22, 0.2, 0.24).translate(0.32, 1 + rise * 0.42, -0.1), 0xe8d8c8));
    list.push(colour(new THREE.ConeGeometry(0.2, 0.15, 4).rotateY(Math.PI / 4).translate(0.32, 1 + rise * 0.42 + 0.17, -0.1), 0x74382c));
  }
  const geometry = mergeGeometries(list);
  geometry.computeVertexNormals();
  return geometry;
}

// the light of the sunrise comes over the roofs from the sun's side, one after the other
function sunlit(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 townAt;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 town = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          town = instanceMatrix * town;
        #endif
        townAt = (modelMatrix * town).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 townAt; uniform float front, gold; uniform vec3 sunSide;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float reach = dot(townAt.xz, sunSide.xz) - front + sin(townAt.x * 0.3 + townAt.z * 0.21) * 3.0;
        float lit = smoothstep(-3.0, 3.0, reach);
        float edge = exp(-reach * reach * 0.018);
        float high = smoothstep(${GROUND.toFixed(1)}, ${(GROUND + 9).toFixed(1)}, townAt.y);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.56, 0.18) * gold * high * (lit * 0.85 + edge * 2.2) + vec3(1.0, 0.62, 0.2) * edge * gold * 0.22;`);
  };
  return material;
}

export function buildCity(stuff, scene, random) {
  const group = new THREE.Group();
  scene.add(group);
  const uniforms = {front: {value: 400}, gold: {value: 0}, sunSide: {value: SUN_BEARING}};
  const stone = sunlit(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.62, metalness: 0.08}), uniforms);
  const part = (geometry, value, at, turn, size) => {
    const mesh = stuff.part(group, geometry, stone, 0, at, turn, size);
    mesh.geometry = colour(mesh.geometry, value);
    return mesh;
  };

  // ---------- the ground with its cobbles, the hills behind, and no flat far edge ----------
  const cobbles = paint((pen, rand, w, h) => mottle(pen, rand, w, h, "#4a3c48", ["#2a2030", "#7a6470", "#5a4c50"], 2600, 12, 0.4), {width: 1024, height: 1024, repeat: [30, 30]});
  stuff.part(group, new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({map: cobbles, roughness: 0.38, metalness: 0.3}), 0, [0, GROUND, 0], [-Math.PI / 2, 0, 0]);
  const hills = sunlit(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1}), uniforms);
  const rise = (x, z) => {
    const far = Math.hypot(x, z);
    return smooth(150, 235, far) * (14 + Math.sin(x * 0.031) * 7 + Math.sin(z * 0.043 + x * 0.017) * 6 + Math.sin((x + z) * 0.09) * 2);
  };
  const land = new THREE.PlaneGeometry(700, 700, 150, 150).rotateX(-Math.PI / 2);
  for (let n = 0; n < land.attributes.position.count; n += 1) {
    const x = land.attributes.position.getX(n), z = land.attributes.position.getZ(n);
    land.attributes.position.setY(n, GROUND - 0.3 + rise(x, z) * 1.15);
  }
  const hillColours = colour(land.toNonIndexed(), 0x2c3450);
  for (let n = 0; n < hillColours.attributes.color.count; n += 1) {
    const x = hillColours.attributes.position.getX(n), z = hillColours.attributes.position.getZ(n);
    const patch = 0.7 + 0.6 * Math.abs(Math.sin(x * 0.11 + Math.sin(z * 0.07) * 3) * Math.sin(z * 0.13));
    hillColours.attributes.color.setXYZ(n, 0.03 * patch, 0.055 * patch, 0.075 * patch);
  }
  hillColours.computeVertexNormals();
  stuff.part(group, hillColours, hills, 0).castShadow = false;

  // ---------- the river, with quays and bridges ----------
  // its ripples: a few waves that meet themselves at the edges, so that the picture can be laid side by side
  const ripples = paint((pen, rand, w, h) => {
    const image = pen.createImageData(w, h);
    // many waves of unlike lengths and ways, each bent by another, so that no weave shows
    const waves = Array.from({length: 14}, (_, n) => [Math.round((rand() - 0.5) * (6 + n * 1.6)), 1 + Math.round(rand() * (4 + n * 1.3)), 2.6 / (6 + n), rand() * 6.3]);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      let dx = 0, dy = 0;
      const bent = Math.sin(6.2832 * ((2 * x) / w + (3 * y) / h)) * 1.3;
      for (const [a, b, size, phase] of waves) { const slope = Math.cos(6.2832 * ((a * x) / w + (b * y) / h) + phase + bent) * size; dx += slope * Math.sign(a); dy += slope; }
      image.data.set([128 + dx * 55, 128 + dy * 55, 255, 255], (y * w + x) * 4);
    }
    pen.putImageData(image, 0, 0);
  }, {width: 256, height: 256, repeat: [46, 1.6], data: true});
  const water = new THREE.MeshStandardMaterial({color: 0x1c4a78, roughness: 0.22, metalness: 0.72, envMapIntensity: 2.0, normalMap: ripples, normalScale: new THREE.Vector2(0.34, 0.34)});
  stuff.part(group, surface(220, 1, (u, v) => { const x = mix(-280, 280, u); return V(x, GROUND + 0.12, riverZ(x) + mix(-RIVER, RIVER, v)); }), water, 0).material.side = THREE.DoubleSide;
  for (const side of [-1, 1]) part(tube(Array.from({length: 120}, (_, n) => { const x = -280 + n * 4.7; return V(x, GROUND + 0.4, riverZ(x) + side * (RIVER + 0.5)); }), 0.55, 6, 300), 0x8a7478, [0, 0, 0]);
  const lamps = [], soft = spot();
  for (const x of [-64, -14, 33, 78]) {
    const z = riverZ(x);
    for (let n = 0; n < 4; n += 1) part(new THREE.TorusGeometry(2.3, 0.6, 8, 18, Math.PI), 0x9a8280, [x, GROUND - 0.1, z - 6.9 + n * 4.6], [0, Math.PI / 2, 0]);
    part(new THREE.BoxGeometry(3.6, 0.6, RIVER * 2 + 4), 0x8a7270, [x, GROUND + 2.7, z]);
    for (const side of [-1.7, 1.7]) for (let n = -4; n <= 4; n += 1) lamps.push(V(x + side, GROUND + 3.7, z + n * 2.3));
  }

  // lamps on both quays, and what every lamp by the water throws on it: a long broken streak
  const streaks = [];
  for (let x = -110; x <= 110; x += 6.5) for (const side of [-1, 1]) {
    const z = riverZ(x) + side * (RIVER + 0.3);
    part(new THREE.CylinderGeometry(0.06, 0.1, 2.2, 6), 0x2a2430, [x, GROUND + 1.5, z]);
    lamps.push(V(x, GROUND + 2.7, z));
    streaks.push({x, z: z - side * 0.8, long: 7.6, wide: 0.75});
  }
  for (const x of [-64, -14, 33, 78]) for (const side of [-2.6, 2.6]) for (let n = -3; n <= 3; n += 2) streaks.push({x: x + side, z: riverZ(x) + n * 2.2, long: 3.6, wide: 0.55});
  const shine = {time: {value: 0}, power: {value: 1}};
  const glints = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: shine, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    // a mirrored lamp runs from under the lamp toward whoever looks, so the streak is laid toward the eye
    vertexShader: `varying vec2 at; varying float own; varying vec3 where;
      void main() {
        at = uv;
        own = float(gl_InstanceID);
        vec3 foot = instanceMatrix[3].xyz;
        vec2 to = normalize(cameraPosition.xz - foot.xz);
        float along = (0.5 - position.z) * instanceMatrix[2].z, aside = position.x * instanceMatrix[0].x;
        where = foot + vec3(to.x * along - to.y * aside, 0.0, to.y * along + to.x * aside);
        at = vec2(position.x + 0.5, 0.5 - position.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(where, 1.0);
      }`,
    fragmentShader: `uniform float time, power; varying vec2 at; varying float own; varying vec3 where;
      void main() {
        // only on the water: the river's middle runs by the same rule as in the town's plan
        float off = abs(where.z - (-58.0 + sin(where.x * 0.028) * 13.0 + sin(where.x * 0.071) * 4.0));
        float wet = 1.0 - smoothstep(${(RIVER - 0.6).toFixed(1)}, ${RIVER.toFixed(1)}, off);
        float side = at.x - 0.5 + sin(at.y * 37.0 + time * 2.6 + own) * 0.17 + sin(at.y * 83.0 - time * 4.0) * 0.07;
        float broken = 0.25 + 0.75 * smoothstep(-0.9, 1.3, sin(at.y * 61.0 - time * 3.4 + own * 2.3) + sin(at.y * 23.0 + time * 1.7 + own));
        float body = smoothstep(0.3, 0.0, abs(side)) * smoothstep(0.0, 0.08, at.y) * smoothstep(1.0, 0.35, at.y);
        gl_FragColor = vec4(vec3(1.0, 0.68, 0.3) * body * broken * wet * power * 0.8, 1.0);
      }`}), streaks.length);
  streaks.forEach((one, n) => glints.setMatrixAt(n, new THREE.Matrix4().makeScale(one.wide, 1, one.long).setPosition(one.x, GROUND + 0.17 + (n % 5) * 0.004, one.z)));
  glints.frustumCulled = false;
  group.add(glints);

  // a low boat that goes slowly up and down between two bridges, with lit windows and its wake
  const boat = new THREE.Group();
  group.add(boat);
  const onBoat = (geometry, kind, tint, at, turn, size) => stuff.part(boat, geometry, kind, tint, at, turn, size);
  const hull = new THREE.Shape([[-4, -1.15], [2.6, -1.25], [4.6, 0], [2.6, 1.25], [-4, 1.15]].map(([x, z]) => new THREE.Vector2(x, z)));
  onBoat(new THREE.ExtrudeGeometry(hull, {depth: 0.7, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1}).rotateX(-Math.PI / 2), "plastic", 0x8a2c34, [0, 0.1, 0]);
  onBoat(new THREE.ExtrudeGeometry(hull, {depth: 0.12, bevelEnabled: false}).rotateX(-Math.PI / 2), "wood", 0xc89860, [0, 0.9, 0], [0, 0, 0], [0.97, 1, 0.9]);
  onBoat(new THREE.BoxGeometry(3.6, 0.95, 1.7), "plastic", 0x2a6a70, [-1.1, 1.5, 0]);
  onBoat(new THREE.BoxGeometry(3.9, 0.14, 1.95), "plastic", 0xe8d8b8, [-1.1, 2.04, 0]);
  const pane = new THREE.MeshBasicMaterial({color: new THREE.Color(0xffd890).multiplyScalar(1.4)});
  for (let n = 0; n < 5; n += 1) onBoat(new THREE.BoxGeometry(0.46, 0.44, 1.74), pane, 0, [-2.5 + n * 0.7, 1.58, 0]);
  onBoat(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 8), "wood", 0x5a3a28, [2.2, 1.8, 0]);
  onBoat(new THREE.SphereGeometry(0.17, 12, 10), pane, 0, [2.2, 2.68, 0]);
  for (const side of [-1, 1]) for (let n = 0; n < 9; n += 1) onBoat(new THREE.BoxGeometry(0.06, 0.36, 0.06), "steel", 0xc89850, [-3.7 + n * 0.75, 1.2, side * 1.05]);
  const wake = Array.from({length: 7}, (_, n) => onBoat(new THREE.TorusGeometry(1.2 + n * 0.45, 0.035, 4, 30, 1.9), new THREE.MeshBasicMaterial({color: 0xc8d8ff, transparent: true, opacity: 0.3 - n * 0.035, depthWrite: false}), 0, [-4.4 - n * 0.55, 0.12, 0], [-Math.PI / 2, 0, Math.PI - 0.95]));
  const boatX = (t) => 8 + 9 * Math.sin(t * 0.09);

  // ---------- the houses: rows along the streets and the river, and lanes between ----------
  const spots = [];
  // no house in the river, round the terrace's own house, or where the pigeons' roof stands
  const taken = (x, z, r) => Math.abs(z - riverZ(x)) < RIVER + 3 || (Math.abs(x) < 9 && Math.abs(z) < 9) || Math.hypot(x - 11, z - 10) < 4.6 + r || spots.some((one) => Math.hypot(one.x - x, one.z - z) < r + one.r);
  const place = (x, z, turn, scale = 1) => {
    const w = (2.6 + random() * 2) * scale, d = (3 + random() * 2.6) * scale, h = (2.6 + random() ** 2 * 6) * scale, r = Math.min(w, d) * 0.55;
    if (!taken(x, z, r)) spots.push({x, z, w, h, d, r, turn: turn + (random() - 0.5) * 0.2, kind: Math.floor(random() * 3), tint: Math.floor(random() * 7)});
  };
  for (let n = 0; n < streetZ.length; n += 1) for (let x = -130; x < 130; x += 2.9) for (const side of [-1, 1]) {
    place(x + random(), bend(x, n) + side * (4.9 + random() * 1.2), Math.atan(Math.cos(x * 0.043 + n * 2.1) * -0.18) + (random() < 0.5 ? Math.PI / 2 : 0));
  }
  for (let n = 0; n < 2600; n += 1) {
    const a = random() * 6.283, far = 9 + random() ** 0.7 * 150;
    const x = Math.cos(a) * far, z = Math.sin(a) * far * 0.95;
    if (streetZ.every((_, k) => Math.abs(z - bend(x, k)) > 4.6)) place(x, z, random() * 6.3);
  }
  const tints = [0xd8a888, 0xc87868, 0xe0c090, 0x8ca0b0, 0xc890a0, 0xa8b098, 0xe8d0b0];
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = V(0, 1, 0), tint = new THREE.Color();
  const houses = [0, 1, 2].map((kind) => {
    const list = spots.filter((one) => one.kind === kind);
    const mesh = new THREE.InstancedMesh(houseShape(kind), stone, list.length);
    list.forEach((one, n) => {
      const floor = GROUND + rise(one.x, one.z);
      mesh.setMatrixAt(n, at.compose(V(one.x, floor, one.z), turn.setFromAxisAngle(up, one.turn), V(one.w, one.h, one.d)));
      mesh.setColorAt(n, tint.set(tints[one.tint]).offsetHSL(0, 0, (random() - 0.5) * 0.12));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  // the windows on the walls, each in its wedge of the 64 and in its storey
  const panes = [];
  for (const one of spots) {
    const floor = GROUND + rise(one.x, one.z), c = Math.cos(one.turn), s = Math.sin(one.turn);
    const far = Math.hypot(one.x, one.z);
    for (let face = 0; face < 4; face += 1) {
      const out = V(Math.sin(one.turn + (face * Math.PI) / 2), 0, Math.cos(one.turn + (face * Math.PI) / 2));
      // only faces that can be seen from near the middle are given windows far off
      if (far > 45 && out.x * one.x + out.z * one.z > 0) continue;
      const half = face % 2 ? one.w / 2 : one.d / 2, across = face % 2 ? one.d : one.w;
      const columns = Math.max(1, Math.floor(across / 1.25)), storeys = Math.max(1, Math.floor(one.h / 1.5));
      for (let col = 0; col < columns; col += 1) for (let row = 0; row < storeys; row += 1) {
        if (random() < (far > 80 ? 0.55 : 0.25)) continue;
        const side = ((col + 0.5) / columns - 0.5) * across;
        const x = one.x + out.x * (half + 0.03) + out.z * side, z = one.z + out.z * (half + 0.03) - out.x * side;
        panes.push({x, y: floor + 0.9 + row * 1.5, z, turn: Math.atan2(out.x, out.z), column: Math.floor(((Math.atan2(z, x) / 6.2832 + 1) % 1) * 64), row: row / Math.max(1, storeys - 1), seed: random()});
      }
    }
  }
  const windows = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.55, 0.78), new THREE.MeshBasicMaterial({color: 0xffffff, side: THREE.DoubleSide}), panes.length);
  panes.forEach((one, n) => { windows.setMatrixAt(n, at.compose(V(one.x, one.y, one.z), turn.setFromAxisAngle(up, one.turn), V(1, 1, 1))); windows.setColorAt(n, tint.set(0x101828)); });
  windows.frustumCulled = false;
  group.add(windows);

  // ---------- towers, domes, a clockless belfry; their tips are balls and vanes, never crosses ----------
  const towers = [[-26, -34, 16, 0], [19, -31, 13, 1], [44, -78, 22, 0], [-52, -86, 19, 1], [6, -100, 26, 0], [66, -36, 15, 1], [-78, -28, 17, 0], [30, 34, 14, 1], [-36, 46, 18, 0], [-12, -128, 20, 1]];
  for (const [x, z, h, kind] of towers) {
    part(new THREE.CylinderGeometry(2.2, 2.8, h, kind ? 8 : 4).translate(0, h / 2, 0), kind ? 0xc8a090 : 0xb89488, [x, GROUND, z], [0, Math.PI / 4, 0]);
    for (const y of [h * 0.55, h * 0.82, h]) part(new THREE.CylinderGeometry(2.75, 2.75, 0.45, kind ? 8 : 4), 0xe0c8a8, [x, GROUND + y, z], [0, Math.PI / 4, 0]);
    if (kind) part(new THREE.SphereGeometry(2.6, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.25, 1), 0x3a8a80, [x, GROUND + h, z]);
    else part(new THREE.ConeGeometry(3.1, 8, 8).translate(0, 4, 0), 0x3a6a78, [x, GROUND + h, z]);
    part(new THREE.SphereGeometry(0.45, 10, 8), 0xe8b860, [x, GROUND + h + (kind ? 3.5 : 8.2), z]);
    for (let n = 0; n < 8; n += 1) {
      const a = (n * Math.PI) / 4 + Math.PI / 8;
      for (const y of [h * 0.68, h * 0.9]) lamps.push(V(x + Math.sin(a) * 2.45, GROUND + y, z + Math.cos(a) * 2.45));
    }
  }
  // cranes by the river: a mast and a jib that rises slanting, with its stay
  for (const [x, z, lean] of [[55, -52, 1], [-44, -63, -1], [96, -74, -1]]) {
    for (const dx of [-0.5, 0.5]) part(tube([V(x + dx * 2, GROUND, z), V(x + dx, GROUND + 17, z)], 0.16, 5, 1), 0xd89040, [0, 0, 0]);
    for (let y = 2; y < 16; y += 2.4) part(tube([V(x - 0.9, GROUND + y, z), V(x + 0.8, GROUND + y + 2, z)], 0.07, 4, 1), 0xd89040, [0, 0, 0]);
    part(tube([V(x, GROUND + 16.5, z), V(x + lean * 13, GROUND + 25, z + 3)], 0.24, 5, 1), 0xd89040, [0, 0, 0]);
    part(tube([V(x, GROUND + 19, z), V(x + lean * 13, GROUND + 25, z + 3)], 0.05, 3, 1), 0x2a2028, [0, 0, 0]);
    part(tube([V(x + lean * 13, GROUND + 25, z + 3), V(x + lean * 13, GROUND + 17, z + 3)], 0.04, 3, 1), 0x2a2028, [0, 0, 0]);
    lamps.push(V(x + lean * 13, GROUND + 25.4, z + 3), V(x, GROUND + 19.4, z));
  }
  // street lamps
  for (let n = 0; n < streetZ.length; n += 1) for (let x = -120; x < 120; x += 9) {
    part(new THREE.CylinderGeometry(0.08, 0.12, 3.2, 6), 0x2a2430, [x, GROUND + 1.6, bend(x, n) + 2.2]);
    lamps.push(V(x, GROUND + 3.4, bend(x, n) + 2.2));
  }
  const glows = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff}), lamps.length);
  lamps.forEach((point, n) => { glows.setMatrixAt(n, at.makeTranslation(point.x, point.y, point.z)); glows.setColorAt(n, tint.set(0xffc870)); });
  glows.frustumCulled = false;
  group.add(glows);
  // lights far on the hills
  const far = new THREE.BufferGeometry();
  const dots = [];
  for (let n = 0; n < 2600; n += 1) { const a = random() * 6.283, r = 150 + random() * 110, x = Math.cos(a) * r, z = Math.sin(a) * r; dots.push(x, GROUND + rise(x, z) * 1.15 + 0.8, z); }
  far.setAttribute("position", new THREE.Float32BufferAttribute(dots, 3));
  const twinkle = new THREE.PointsMaterial({color: 0xffc878, size: 1.5, map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending});
  group.add(new THREE.Points(far, twinkle));

  // ---------- trams along two streets, with their light ----------
  const lit = new THREE.MeshBasicMaterial({color: new THREE.Color(0xffd890).multiplyScalar(1.3)});
  const trams = [[0, 5.5, 10], [1, -4.2, 90], [2, 3.4, 30]].map(([street, speed, start], n) => {
    const tram = new THREE.Group();
    group.add(tram);
    for (const car of [-2.7, 2.7]) {
      stuff.part(tram, new THREE.BoxGeometry(5, 0.85, 2.1), "plastic", [0xc8483c, 0x2f8a8a, 0xe0a030][n], [car, 0.85, 0]);
      stuff.part(tram, new THREE.BoxGeometry(5, 0.35, 2.1), "plastic", 0xe8dcb8, [car, 2.45, 0]);
      stuff.part(tram, new THREE.BoxGeometry(4.6, 0.3, 1.7), "plastic", 0x5a4a50, [car, 2.75, 0]);
      for (let k = -2; k <= 2; k += 1) stuff.part(tram, new THREE.BoxGeometry(0.72, 0.9, 2.14), lit, 0, [car + k * 0.94, 1.75, 0]);
      for (let k = -3; k <= 2; k += 1) stuff.part(tram, new THREE.BoxGeometry(0.12, 1.3, 2.16), "plastic", 0xe8dcb8, [car + k * 0.94 + 0.47, 1.66, 0]);
      for (const x of [-1.5, 1.5]) for (const z of [-0.85, 0.85]) stuff.part(tram, new THREE.CylinderGeometry(0.36, 0.36, 0.18, 18), "steel", 0x2a2630, [car + x, 0.4, z], [Math.PI / 2, 0, 0]);
    }
    // both ends: a lit front window in two parts, a board above it, a lamp, a bumper
    for (const end of [-1, 1]) {
      for (const z of [-0.5, 0.5]) stuff.part(tram, new THREE.BoxGeometry(0.06, 0.9, 0.82), lit, 0, [end * 5.21, 1.75, z]);
      stuff.part(tram, new THREE.BoxGeometry(0.08, 0.26, 1.2), lit, 0, [end * 5.22, 2.43, 0]);
      stuff.part(tram, new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(0xfff4d8).multiplyScalar(1.15)}), 0, [end * 5.22, 0.88, 0]);
      stuff.part(tram, new THREE.TorusGeometry(0.23, 0.04, 8, 24), "chrome", 0xd8b060, [end * 5.24, 0.88, 0], [0, Math.PI / 2, 0]);
      stuff.part(tram, new THREE.BoxGeometry(0.2, 0.16, 2.2), "chrome", 0xc8c8d0, [end * 5.3, 0.45, 0]);
    }
    stuff.part(tram, tube([V(-0.7, 2.9, 0), V(0, 3.45, 0), V(-0.45, 4.12, 0)], 0.045, 6, 12), "steel", 0x2a2630, [0, 0, 0]);
    stuff.part(tram, new THREE.BoxGeometry(0.1, 0.08, 1.1), "chrome", 0xd8c890, [-0.45, 4.15, 0]);
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    spark.position.set(-0.45, 4.2, 0);
    tram.add(spark);
    return {tram, spark, street, speed, start};
  });
  // the rails that shine, and the wire over them on its poles
  const steel = new THREE.MeshStandardMaterial({color: 0xd8e0f0, roughness: 0.18, metalness: 0.95, emissive: 0x505870});
  for (const {street} of trams) {
    const along = (dz, y) => tube(Array.from({length: 130}, (_, n) => { const x = -129 + n * 2; return V(x, GROUND + y, bend(x, street) + dz); }), y > 1 ? 0.025 : 0.07, 5, 520);
    for (const dz of [-0.75, 0.75]) stuff.part(group, along(dz, 0.1), steel, 0);
    stuff.part(group, along(0, 4.22), "steel", 0x3a3440);
    for (let x = -126; x < 126; x += 18) {
      part(new THREE.CylinderGeometry(0.06, 0.09, 4.7, 6), 0x2a2430, [x, GROUND + 2.35, bend(x, street) - 2.3]);
      part(new THREE.BoxGeometry(0.07, 0.07, 2.4), 0x2a2430, [x, GROUND + 4.45, bend(x, street) - 1.1]);
    }
  }

  // ---------- smoke from the chimneys ----------
  const chimneys = spots.filter((one) => Math.hypot(one.x, one.z) < 75).filter((_, n) => n % 9 === 0).slice(0, 26);
  const smoke = chimneys.flatMap((one) => Array.from({length: 6}, (_, n) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: soft, transparent: true, depthWrite: false}));
    group.add(sprite);
    return {sprite, x: one.x, y: GROUND + one.h * 1.75, z: one.z, share: n / 6 + one.tint * 0.03};
  }));

  const windowColour = new THREE.Color(), dark = new THREE.Color(0x14203c);
  return {group, houses, towers, riverZ, rise,
    // where the first tram is at a moment, or a spot of its street so far behind it
    tramAt(t, behind = 0) { const x = ((((trams[0].start + t * trams[0].speed) % 220) + 220) % 220) - 110 - behind; return V(x, GROUND, bend(x, trams[0].street)); },
    boatAt(t) { const x = boatX(t); return V(x, GROUND, riverZ(x) + 1.5); },
    update(t, {bands, beat, hour, front = 400, gold = 0}) {
      uniforms.front.value = front;
      uniforms.gold.value = gold;
      const morning = smooth(140, 175, t);
      dark.copy(hour.mid).multiplyScalar(0.55);
      panes.forEach((one, n) => {
        const band = Math.min(1, bands[one.column] ?? 0);
        // the wedge's band lights its storeys from the street up; a few stay lit all night
        const on = band * 1.35 > 0.25 + one.row * 0.75 || one.seed > 0.94;
        if (on) windowColour.setHSL(0.07 + one.seed * 0.08, 0.95, 0.56).multiplyScalar((0.85 + band * 0.9 + beat * 0.3) * (1 - morning * 0.45));
        else windowColour.copy(dark);
        windows.setColorAt(n, windowColour);
      });
      windows.instanceColor.needsUpdate = true;
      glows.material.color.setScalar(1.4 * (1 - morning * 0.7) + beat * 0.35);
      twinkle.opacity = 1 - morning * 0.85;
      water.color.copy(hour.mid).multiplyScalar(0.7);
      // under the low sun the ripples would glare white
      water.roughness = mix(0.22, 0.62, morning);
      ripples.offset.set((t * 0.011) % 1, (t * 0.037) % 1);
      shine.time.value = t;
      shine.power.value = (0.95 + beat * 0.35) * (1 - morning * 0.65);
      const x0 = boatX(t);
      boat.position.set(x0, GROUND + 0.05 + Math.sin(t * 1.6) * 0.04, riverZ(x0) + 1.5);
      // it turns at each end of its way, and follows the bend of the river
      const bearing = -Math.atan((riverZ(x0 + 1) - riverZ(x0 - 1)) / 2);
      boat.rotation.y = bearing + (Math.cos(t * 0.09) < 0 ? Math.PI : 0);
      wake.forEach((ring, n) => { ring.scale.setScalar(1 + ((t * 0.8 + n * 0.3) % 1) * 0.18); });
      for (const {tram, spark, street, speed, start} of trams) {
        spark.scale.setScalar(0.15 + beat * beat * 2.2);
        spark.material.color.setRGB(0.75, 0.88, 1.0);
        const x = ((((start + t * speed) % 220) + 220) % 220) - 110;
        tram.position.set(x, GROUND, bend(x, street));
        tram.rotation.y = -Math.atan(Math.cos(x * 0.043 + street * 2.1) * 4.2 * 0.043);
      }
      for (const one of smoke) {
        const life = (t * 0.09 + one.share) % 1;
        one.sprite.position.set(one.x + life * life * 5, one.y + life * 6, one.z - life * 1.5);
        one.sprite.scale.setScalar(0.8 + life * 3.6);
        one.sprite.material.opacity = 0.34 * Math.sin(Math.PI * life);
        one.sprite.material.color.copy(hour.low).lerp(hour.sky, 0.5);
      }
    }};
}
