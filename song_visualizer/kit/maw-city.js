// The towers of "Devour": real fronts with floors, frames, ledges and dark glass, roofs with tanks and masts. The lit floors of a tower rise
// and fall with one band of the song. The same towers make the far skyline, the near ring round him and the city seen from above.
import * as THREE from "three";
import {addRod, box, buildPile} from "./maw-parts.js";
import {isBefore} from "./maw-places.js";

const q = Math.PI / 2;

export function buildTowers(count) {
  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const sizes = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const data = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);      // lit share, seed, dark
  geometry.setAttribute("aSize", sizes);
  geometry.setAttribute("aData", data);
  const colour = () => ({value: new THREE.Color()});
  const uniforms = {low: colour(), mid: colour(), high: colour(), fog: colour(), sky: colour(), key: colour(), rim: colour(), near_: {value: 120}, far_: {value: 700}, beat: {value: 0},
                    eyeAt: {value: new THREE.Vector3()}, room: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms,
    vertexShader: `attribute vec3 aSize, aData; uniform vec3 eyeAt; uniform float room; varying vec3 vSpot, vSize, vData, vNormal_, vWorldNormal; varying float vFar;
      void main() {
        vSpot = position * aSize; vSize = aSize; vData = aData; vNormal_ = normal;
        vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (normal / max(aSize, vec3(0.001))));
        vec3 own = position;
        // what stands between the lens and him sinks to a low stub (the same test as isBefore)
        vec4 foot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float away = max(length(eyeAt.xz), 1.0);
        float along = dot(foot.xz, eyeAt.xz) / away, aside = abs(foot.x * eyeAt.z - foot.z * eyeAt.x) / away;
        if (room > 0.0 && along > 9.0 && along < away + 14.0 && aside < room + along * 0.12) { own.y *= 0.04; vSpot.y *= 0.04; }
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(own, 1.0);
        vFar = -seen.z; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 low, mid, high, fog, sky, key, rim; uniform float near_, far_, beat;
      varying vec3 vSpot, vSize, vData, vNormal_, vWorldNormal; varying float vFar;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float band(float at, float from, float to, float soft) { return smoothstep(from - soft, from + soft, at) * (1.0 - smoothstep(to - soft, to + soft, at)); }
      void main() {
        float seed = vData.y, level = vData.x, dark = vData.z;
        vec3 n = normalize(vWorldNormal);
        float light = max(dot(n, normalize(vec3(0.5, 0.6, 0.62))), 0.0), back = max(dot(n, normalize(vec3(-0.7, 0.25, -0.65))), 0.0);
        vec3 lit = vec3(0.16) + sky * 0.9 + key * light * 0.55 + rim * back * 0.7;
        vec3 colour;
        if (vNormal_.y > 0.5) {                                      // the roof: gravel, a parapet round it
          vec2 edge = vSize.xz * 0.5 - abs(vSpot.xz);
          colour = vec3(0.045, 0.045, 0.055) * (0.7 + n2(vSpot.xz * 1.7 + seed) * 0.7);
          colour = mix(colour, vec3(0.16, 0.15, 0.16), 1.0 - smoothstep(0.25, 0.4, min(edge.x, edge.y)));
          colour *= lit * 1.3;
        } else {
          float across = abs(vNormal_.x) > 0.5 ? vSize.z : vSize.x;
          float u = (abs(vNormal_.x) > 0.5 ? vSpot.z : vSpot.x) + across * 0.5, v = vSpot.y;
          float bays = max(1.0, floor(across / 1.25)), bay = across / bays;
          vec2 cell = vec2(u / bay, v / 1.5), id = floor(cell), f = fract(cell);
          vec2 soft = fwidth(cell);
          float kind = fract(seed * 7.31);
          vec3 wall = kind < 0.35 ? vec3(0.2, 0.09, 0.065) : kind < 0.7 ? vec3(0.17, 0.165, 0.17) : vec3(0.05, 0.085, 0.13);
          wall *= 0.75 + n2(vec2(u, v) * 0.9 + seed * 3.0) * 0.4 - n2(vec2(u * 2.0, v * 0.15) + seed) * 0.18;      // stains that ran down
          float glassWide = kind < 0.7 ? 0.62 : 0.86;
          float window = band(f.x, 0.5 - glassWide * 0.5, 0.5 + glassWide * 0.5, soft.x) * band(f.y, 0.24, 0.84, soft.y);
          float ledge = 1.0 - band(f.y, 0.09, 1.0, soft.y);
          float pillar = 1.0 - band(fract(cell.x / 4.0), 0.03, 0.97, soft.x / 4.0);
          vec3 front = wall * lit * (1.0 + ledge * 0.9 + pillar * 0.5);
          front *= 1.0 - 0.35 * band(f.y, 0.84, 0.95, soft.y);       // the shadow under the ledge above
          // the dark glass mirrors the sky; lit floors are the band's height
          float chance = h(id + seed * 13.0);
          vec3 glass = vec3(0.008, 0.012, 0.022) + sky * (0.35 + 0.5 * n2(vec2(u * 0.3, v * 0.12) + seed * 5.0));
          float floorShare = (id.y + 0.5) * 1.5 / max(vSize.y, 1.0);
          float on = step(floorShare, level) * step(0.1, chance) * (1.0 - dark);
          vec3 tone = floorShare < 0.5 ? mix(low, mid, floorShare * 2.0) : mix(mid, high, floorShare * 2.0 - 1.0);
          glass = mix(glass, tone * (0.55 + chance * 0.75) * (0.8 + 0.35 * f.y + beat * 0.35), on);
          glass = mix(glass, vec3(1.0, 0.66, 0.28) * 0.7, (1.0 - on) * step(0.93, chance) * (1.0 - dark));
          float frame = 1.0 - band(abs(f.x - 0.5), -1.0, 0.018, soft.x);
          glass *= 1.0 - frame * 0.6;
          colour = mix(front, glass, window);
          // the top lit floor runs round the tower as a line of light
          colour += tone * band(v / max(vSize.y, 1.0), level - 0.35 / vSize.y, level + 0.35 / vSize.y, fwidth(v / vSize.y)) * 0.9 * (1.0 - dark);
          if (v < 2.2) colour = mix(colour, vec3(1.3, 0.75, 0.32) * (0.4 + 0.6 * step(0.4, h(vec2(id.x, seed)))) * (1.0 - dark), window * 0.8);
          float far = clamp(max(soft.x, soft.y) * 2.2 - 0.6, 0.0, 1.0);
          vec3 mean = mix(wall * lit, tone * 0.6 * step(floorShare, level) * (1.0 - dark), 0.4);
          colour = mix(colour, mean, far);
        }
        colour *= smoothstep(-0.5, 3.0, vSpot.y) * 0.55 + 0.45;
        gl_FragColor = vec4(mix(colour, fog, smoothstep(near_, far_, vFar) * 0.92), 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const place = new THREE.Object3D();
  mesh.set = (i, x, y, z, w, h, d, {turn = 0, seed = 0, roll = 0, tilt = 0} = {}) => {
    place.position.set(x, y, z);
    place.rotation.set(tilt, turn, roll);
    place.scale.set(Math.max(w, 0.001), Math.max(h, 0.001), Math.max(d, 0.001));
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    sizes.setXYZ(i, w, h, d);
    data.setY(i, seed);
  };
  mesh.light = (i, level, dark = 0) => { data.setX(i, level); data.setZ(i, dark); };
  mesh.moved = () => { mesh.instanceMatrix.needsUpdate = true; sizes.needsUpdate = true; };
  mesh.lit = () => { data.needsUpdate = true; };
  mesh.clearFor = (lens, room = 10) => { uniforms.eyeAt.value.copy(lens); uniforms.room.value = room; };
  mesh.tone = ({bars, fog, sky, key, rim, near, far, beat}) => {
    uniforms.low.value.set(bars[0]);
    uniforms.mid.value.set(bars[1]);
    uniforms.high.value.set(bars[2]);
    uniforms.fog.value.copy(fog);
    uniforms.sky.value.set(sky);
    uniforms.key.value.set(key);
    uniforms.rim.value.set(rim);
    uniforms.near_.value = near;
    uniforms.far_.value = far;
    uniforms.beat.value = beat;
  };
  return mesh;
}

// What stands on a roof one unit wide: a water tank on legs, a machine box, a mast with a red lamp
export function buildRoofGear(material, count) {
  const pile = buildPile();
  for (const x of [-0.3, -0.08]) for (const z of [-0.3, -0.08]) addRod(pile, [x, 0, z], [x, 0.22, z], 0.018, "iron");
  pile.add(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 12), "rust", {at: [-0.19, 0.35, -0.19]});
  pile.add(new THREE.ConeGeometry(0.2, 0.11, 12), "iron", {at: [-0.19, 0.535, -0.19]});
  pile.add(box(0.26, 0.13, 0.3, 0.02), "steel", {at: [0.22, 0.065, 0.16]});
  pile.add(box(0.14, 0.09, 0.14, 0.02), "cream", {at: [-0.2, 0.045, 0.25]});
  addRod(pile, [0.22, 0, -0.22], [0.22, 0.85, -0.22], 0.014, "iron");
  addRod(pile, [0.22, 0.6, -0.22], [0.34, 0.6, -0.22], 0.008, "iron");
  const gear = new THREE.InstancedMesh(pile.finish(material).geometry, material, count);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({color: new THREE.Color(4, 0.25, 0.1)}), count);
  gear.frustumCulled = lamps.frustumCulled = false;
  gear.castShadow = false;
  const group = new THREE.Group();
  group.add(gear, lamps);
  const place = new THREE.Object3D();
  group.set = (i, x, y, z, wide, turn = 0) => {
    place.position.set(x, y, z);
    place.rotation.set(0, turn, 0);
    place.scale.setScalar(wide);
    place.updateMatrix();
    gear.setMatrixAt(i, place.matrix);
    place.position.set(x, y, z);
    place.translateX(0.22 * wide);
    place.translateZ(-0.22 * wide);
    place.position.y += 0.87 * wide;
    place.updateMatrix();
    lamps.setMatrixAt(i, place.matrix);
  };
  group.moved = () => { gear.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true; };
  return group;
}

export const BLOCK = 17;          // the measure of the city's grid: a block and its street
export const AVENUE = 15;         // half the width of the broad street he walks down
export const PERIOD = 8 * BLOCK;  // the city repeats along the way after so far

// The city round him: blocks along streets, every block two or four houses of different height
export function buildCityField(random, reach = 620) {
  const pattern = Array.from({length: 8 * 61}, () => Array.from({length: 4}, () => [random(), random(), random(), random()]));
  const list = [];
  const cells = Math.ceil(reach / BLOCK);
  for (let row = -cells - 4; row < cells + 4; row += 1) {
    for (let column = -cells; column < cells; column += 1) {
      const x = (column + 0.5) * BLOCK, z = (row + 0.5) * BLOCK;
      if (Math.abs(x) < AVENUE + 4 || Math.hypot(x, z) > reach) continue;
      const own = pattern[(((row % 8) + 8) % 8) * 61 + ((column + 30) % 61 + 61) % 61];
      const parts = Math.hypot(x, z) < 240 ? 4 : 2;
      for (let k = 0; k < parts; k += 1) {
        const [a, b, c, d] = own[k];
        const wide = parts === 4 ? 5.6 : 12;
        const depth = parts === 4 ? 5.6 : 5.6;
        const high = 3 + a ** 2.4 * 22 + (d > 0.94 ? 14 : 0);
        list.push({x: x + (parts === 4 ? (k % 2 ? 3.1 : -3.1) : 0), z: z + (parts === 4 ? (k < 2 ? -3.1 : 3.1) : k ? 3.1 : -3.1),
                   w: wide * (0.82 + b * 0.18), h: high, d: depth * (0.82 + c * 0.18), seed: a * 13 + b * 7, band: Math.abs((((column * 5 + row * 3 + k) % 24) + 24) % 24 / 12 - 1)});
      }
    }
  }
  const mesh = buildTowers(list.length);
  list.forEach((one, i) => mesh.set(i, one.x, 0, one.z, one.w, one.h, one.d, {seed: one.seed}));
  mesh.moved();
  const levels = new Float32Array(32);
  // eaten: how far from `source` the lights have gone out
  mesh.show = (level, scroll, {eaten = 0, source} = {}) => {
    mesh.position.z = -(((scroll % PERIOD) + PERIOD) % PERIOD);
    for (let k = 0; k < 32; k += 1) levels[k] = level(k / 31);
    list.forEach((one, i) => {
      const gone = eaten > 0 && Math.hypot(one.x - source.x, one.z + mesh.position.z - source.z) < eaten ? 0.92 : 0;
      mesh.light(i, 0.06 + levels[Math.round(one.band * 31)] * (0.7 + (one.seed % 1) * 0.35), gone);
    });
    mesh.lit();
  };
  return mesh;
}

// ---- houses with roofs, chimneys, doors, lit windows and fenced yards ----
export function buildVillage(random, count, place) {
  const group = new THREE.Group();
  const paint = (geometry, hex) => {
    const one = geometry.index ? geometry.toNonIndexed() : geometry;
    const colour = new THREE.Color(hex);
    const list = new Float32Array(one.attributes.position.count * 3);
    for (let i = 0; i < list.length; i += 3) list.set([colour.r, colour.g, colour.b], i);
    one.setAttribute("color", new THREE.BufferAttribute(list, 3));
    return one;
  };
  const gable = () => {                  // a roof: two slopes and two gable ends, one unit wide, high and deep
    const shape = new THREE.Shape([new THREE.Vector2(-0.56, 0), new THREE.Vector2(0.56, 0), new THREE.Vector2(0, 0.62)]);
    return new THREE.ExtrudeGeometry(shape, {depth: 1.12, bevelEnabled: false}).translate(0, 0, -0.56);
  };
  const standard = () => new THREE.MeshStandardMaterial({roughness: 0.85});
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), standard(), count);
  const roofs = new THREE.InstancedMesh(gable(), new THREE.MeshStandardMaterial({roughness: 0.55, metalness: 0.15}), count);
  roofs.material.onBeforeCompile = (shader) => {          // rows of tiles
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vTile;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTile = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vTile;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat row = fract(vTile.y * 13.0); float column = fract(vTile.z * 11.0 + floor(vTile.y * 13.0) * 0.5);\ndiffuseColor.rgb *= 0.65 + 0.5 * smoothstep(0.0, 0.5, row) - 0.3 * smoothstep(0.86, 1.0, column);");
  };
  const chimneys = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), standard(), count);
  const doors = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.08).translate(0, 0.5, 0), standard(), count);
  const frames = new THREE.InstancedMesh(new THREE.BoxGeometry(1.25, 1.25, 0.06), standard(), count * 8);
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({side: THREE.DoubleSide}), count * 8);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1, 0.16).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({color: 0xb9bcc4, roughness: 0.8}), count * 36);
  const lawns = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.08, 1), standard(), count);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.26, 1.6, 6).translate(0, 0.8, 0), new THREE.MeshStandardMaterial({color: 0x2c1c12, roughness: 0.9}), count * 2);
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({color: 0x173a22, roughness: 0.95, flatShading: true}), count * 6);
  const spots = leaves.geometry.attributes.position;
  for (let i = 0; i < spots.count; i += 1) {
    const x = spots.getX(i), y = spots.getY(i), z = spots.getZ(i);
    const lump = 1 + 0.3 * Math.sin(x * 9 + y * 5) * Math.sin(z * 8 + y * 7);
    spots.setXYZ(i, x * lump, y * lump, z * lump);
  }
  leaves.geometry.computeVertexNormals();
  for (const mesh of [walls, roofs, chimneys, doors, frames, panes, posts, lawns, trunks, leaves]) {
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  walls.castShadow = roofs.castShadow = true;
  const dummy = new THREE.Object3D(), colour = new THREE.Color(), base = new THREE.Object3D();
  const put = (mesh, i, x, y, z, sx, sy, sz, turn = 0) => {
    dummy.position.set(x, y, z);
    base.localToWorld(dummy.position);
    dummy.rotation.set(0, base.rotation.y + turn, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  const homes = [];
  for (let i = 0; i < count; i += 1) {
    const [x, z] = place(i);
    homes.push([x, z]);
    base.position.set(x, 0, z);
    base.rotation.y = (random() < 0.5 ? 0 : q) + (random() - 0.5) * 0.3;
    base.updateMatrixWorld();
    const w = 4.5 + random() * 2.5, h = 3 + random() * 1.8, d = 4 + random() * 2;
    put(walls, i, 0, 0, 0, w, h, d);
    walls.setColorAt(i, colour.setHSL([0.08, 0.02, 0.58, 0.12][Math.floor(random() * 4)], 0.3, 0.24 + random() * 0.24));
    put(roofs, i, 0, h, 0, w, h * 0.85, d);
    roofs.setColorAt(i, colour.setHSL(random() < 0.65 ? 0.015 + random() * 0.03 : 0.6, 0.55, 0.13 + random() * 0.14));
    put(chimneys, i, w * 0.26, h + h * 0.15, d * 0.2, 0.6, h * 0.55, 0.6);
    chimneys.setColorAt(i, colour.set(0x6a3428));
    put(doors, i, -w * 0.24, 0, d / 2 + 0.03, 0.9, 1.7, 1);
    doors.setColorAt(i, colour.setHSL(random(), 0.5, 0.18));
    const windows = [[w * 0.2, h * 0.5, d / 2], [-w * 0.24, h * 0.8, d / 2], [w * 0.2, h * 0.84, d / 2], [w * 0.2, h * 0.5, -d / 2], [-w * 0.2, h * 0.5, -d / 2], [w / 2, h * 0.5, 0], [-w / 2, h * 0.5, 0], [0, h * 1.18, d * 0.56]];
    windows.forEach(([wx, wy, wz], k) => {
      const side = k === 5 || k === 6;
      put(frames, i * 8 + k, wx + (side ? Math.sign(wx) * 0.02 : 0), wy, wz + (side ? 0 : Math.sign(wz) * 0.02), 0.8, 0.85, 1, side ? q : 0);
      frames.setColorAt(i * 8 + k, colour.set(0xcfd2d8));
      put(panes, i * 8 + k, wx + (side ? Math.sign(wx) * 0.08 : 0), wy, wz + (side ? 0 : Math.sign(wz) * 0.08), 0.8, 0.85, 1, side ? q : 0);
      panes.setColorAt(i * 8 + k, random() < 0.6 ? colour.setRGB(2.4, 1.5, 0.55) : colour.setRGB(0.03, 0.05, 0.1));
    });
    // the yard and its fence
    const yw = w + 4, yd = d + 4.4;
    put(lawns, i, 0, 0.04, 0, yw, 1, yd);
    lawns.setColorAt(i, colour.setHSL(0.3, 0.4, 0.07 + random() * 0.05));
    for (let k = 0; k < 36; k += 1) {
      const along = (k % 9) / 8 - 0.5, side = Math.floor(k / 9);
      const fx = side < 2 ? along * yw : (side === 2 ? -0.5 : 0.5) * yw, fz = side < 2 ? (side ? 0.5 : -0.5) * yd : along * yd;
      put(posts, i * 36 + k, fx, 0, fz, 1, 0.9, 1);
    }
    for (let k = 0; k < 2; k += 1) {
      const tx = (k ? 1 : -1) * (w / 2 + 1.2), tz = (random() - 0.5) * yd * 0.8, size = 0.7 + random() * 0.6;
      put(trunks, i * 2 + k, tx, 0, tz, size, size * 1.3, size);
      for (let m = 0; m < 3; m += 1) put(leaves, i * 6 + k * 3 + m, tx + (random() - 0.5) * size, size * (2.2 + m * 0.55), tz + (random() - 0.5) * size, size * (1.05 - m * 0.2), size * (0.95 - m * 0.16), size * (1.05 - m * 0.2), random() * 6);
    }
  }
  // the houses between the lens and him are taken away for that picture
  const wholes = group.children.map((mesh) => Float32Array.from(mesh.instanceMatrix.array));
  group.clear = (lens, scale) => {
    const hidden = homes.map(([x, z]) => isBefore(x, z + group.position.z, lens, scale, 9));
    group.children.forEach((mesh, n) => {
      const array = mesh.instanceMatrix.array;
      const each = array.length / count;
      array.set(wholes[n]);
      hidden.forEach((gone, i) => { if (gone) array.fill(0, i * each, (i + 1) * each); });
      mesh.instanceMatrix.needsUpdate = true;
    });
  };
  return group;
}
