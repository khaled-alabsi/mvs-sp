// The long summer of `campervan`: the ground and road, the telegraph poles that are the equalizer, the sunflowers that are
// the second one, and what stands in each place. The van stays at x = 0 and the world rolls past it by `way`.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {V, lump, mottle, paint, spot, surface, tube} from "./campervan-stuff.js";
import {clamp, mix, smooth} from "./song.js";

export const wrap = (x, span) => x - span * Math.floor(x / span + 0.5);

// ---------- ground and road ----------
function paintGround(base, tints, count, big, seed, extra) {
  return paint((pen, random, w, h) => {
    mottle(pen, random, w, h, base, tints, count, big, 0.3);
    mottle2(pen, random, w, h, tints, 2600);
    if (extra) extra(pen, random, w, h);
  }, {width: 1024, height: 1024, repeat: [1, 1], seed});
}
function mottle2(pen, random, w, h, tints, count) {
  for (let n = 0; n < count; n += 1) {
    pen.globalAlpha = 0.25 + random() * 0.4;
    pen.fillStyle = tints[Math.floor(random() * tints.length)];
    pen.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 3);
  }
  pen.globalAlpha = 1;
}
const cracks = (colour) => (pen, random, w, h) => {
  pen.strokeStyle = colour;
  for (let n = 0; n < 40; n += 1) {
    let x = random() * w, y = random() * h, way = random() * 6.3;
    pen.lineWidth = 0.8 + random() * 1.4;
    pen.globalAlpha = 0.5;
    pen.beginPath();
    pen.moveTo(x, y);
    for (let k = 0; k < 14; k += 1) { way += (random() - 0.5) * 1.1; x += Math.cos(way) * 9; y += Math.sin(way) * 9; pen.lineTo(x, y); }
    pen.stroke();
  }
  pen.globalAlpha = 1;
};

export function buildGround(stuff, scene) {
  const maps = {
    sand: paintGround("#d4a468", ["#a87440", "#ecc890", "#c08c54"], 700, 46, 3),
    earth: paintGround("#7a5a34", ["#4a3418", "#a08048", "#5a6a26"], 1400, 30, 5),
    asphalt: paintGround("#4c4a4a", ["#2c2a2c", "#6c6866", "#585050"], 900, 34, 7, cracks("#1a181a")),
    grass: paintGround("#68782c", ["#3c4a14", "#98a044", "#8a7a30"], 2200, 16, 9),
    beach: paintGround("#c8aa80", ["#9a7c58", "#e4ccA4", "#b09068"], 900, 34, 13),
  };
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, map: maps.sand, roughness: 0.95});
  const ground = stuff.part(scene, new THREE.PlaneGeometry(1, 1), material, 0, [0, 0, 0], [-Math.PI / 2, 0, 0]);
  const roadMap = paint((pen, random, w, h) => {
    mottle(pen, random, w, h, "#55504e", ["#34302e", "#6e6864", "#46403c"], 500, 26, 0.35);
    mottle2(pen, random, w, h, ["#8a847c", "#242020"], 3000);
    cracks("#201c1c")(pen, random, w, h);
    pen.globalAlpha = 0.85;
    pen.fillStyle = "#e8c860";
    pen.fillRect(40, h / 2 - 9, 270, 18);
    pen.fillStyle = "#d8d4c8";
    for (const y of [28, h - 40]) pen.fillRect(0, y, w, 12);
    // the paint has worn away in places
    for (let n = 0; n < 500; n += 1) { pen.globalAlpha = 0.5; pen.fillStyle = "#55504e"; pen.fillRect(random() * w, random() < 0.3 ? 28 + random() * 12 : h / 2 - 9 + random() * 18, 2 + random() * 8, 2 + random() * 4); }
    pen.globalAlpha = 1;
  }, {width: 512, height: 512, repeat: [100, 1], seed: 21});
  const roadMaterial = new THREE.MeshStandardMaterial({map: roadMap, roughness: 0.82});
  const road = stuff.part(scene, new THREE.PlaneGeometry(600, 4.6), roadMaterial, 0, [0, 0.012, 0], [-Math.PI / 2, 0, 0]);
  for (const mesh of [ground, road]) mesh.castShadow = false;
  return {ground, road,
    set({map, tint = 0xffffff, rough = 0.95, metal = 0, asphalt = true, front = 250, back = -250, wet = 0}, way) {
      material.map = maps[map];
      material.color.set(tint);
      material.roughness = rough;
      material.metalness = metal;
      ground.scale.set(500, front - back, 1);
      ground.position.z = (front + back) / 2;
      maps[map].repeat.set(500 / 9, (front - back) / 9);
      maps[map].offset.set(way / 9, 0);
      road.visible = asphalt;
      roadMap.offset.set(way / 6, 0);
      roadMaterial.roughness = mix(0.82, 0.16, wet);
      roadMaterial.metalness = wet * 0.55;
    }};
}

// ---------- sunflowers: they look to the sun, nod on the beat and stand as high as their band ----------
function tinted(geometry, colour) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const value = new THREE.Color(colour), list = new Float32Array(flat.attributes.position.count * 3);
  for (let n = 0; n < list.length; n += 3) list.set([value.r, value.g, value.b], n);
  flat.setAttribute("color", new THREE.BufferAttribute(list, 3));
  flat.deleteAttribute("uv");
  return flat;
}
function flowerHead(random, petals) {
  const list = [tinted(new THREE.SphereGeometry(0.16, 16, 10).scale(1, 1, 0.34), 0x3a1e0a), tinted(new THREE.TorusGeometry(0.13, 0.035, 8, 20).translate(0, 0, 0.03), 0x6a3c10)];
  for (let ring = 0; ring < 2; ring += 1) for (let n = 0; n < petals; n += 1) {
    const petal = surface(4, 2, (u, v) => V((v - 0.5) * 0.1 * Math.sin(Math.PI * (0.12 + u * 0.88)), 0.14 + u * (0.17 + ring * 0.03), Math.sin(u * 2.6) * 0.05 - ring * 0.03 - u * u * 0.06));
    petal.rotateZ((n + ring * 0.5) * (Math.PI * 2 / petals) + (random() - 0.5) * 0.14);
    list.push(tinted(petal, ring ? 0xe8940c : 0xffc414));
  }
  for (let n = 0; n < 40; n += 1) {
    const r = 0.13 * Math.sqrt(n / 40), a = n * 2.4;
    list.push(tinted(new THREE.SphereGeometry(0.014, 5, 4).translate(Math.cos(a) * r, Math.sin(a) * r, 0.055), n % 3 ? 0x2a1406 : 0x8a5a14));
  }
  const geometry = mergeGeometries(list);
  geometry.computeVertexNormals();
  return geometry;
}
function flowerStalk() {
  const list = [tinted(tube([V(0, 0, 0), V(0.02, 0.45, -0.03), V(-0.01, 0.82, -0.05), V(0, 1, -0.02)], 0.028, 6, 10), 0x4a6a1c)];
  for (const [y, side] of [[0.34, 1], [0.6, -1], [0.76, 1]]) {
    const leaf = surface(6, 4, (u, v) => V(side * u * 0.34, y + Math.sin(u * 2.2) * 0.08 - u * u * 0.12, (v - 0.5) * 0.22 * Math.sin(Math.PI * u) - 0.02));
    list.push(tinted(leaf, 0x557a20));
  }
  const geometry = mergeGeometries(list);
  geometry.computeVertexNormals();
  return geometry;
}
const flowerMaterial = () => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.72, side: THREE.DoubleSide});

export function buildFlowers(scene, random, spots, petals) {
  const heads = new THREE.InstancedMesh(flowerHead(random, petals), flowerMaterial(), spots.length);
  const stalks = new THREE.InstancedMesh(flowerStalk(), flowerMaterial(), spots.length);
  const group = new THREE.Group();
  for (const mesh of [heads, stalks]) { mesh.frustumCulled = false; mesh.castShadow = spots.length < 200; mesh.receiveShadow = true; group.add(mesh); }
  scene.add(group);
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler();
  return {group,
    update(t, way, bands, {beat = 0, sunWay, span}) {
      const yaw = Math.atan2(sunWay[0], Math.abs(sunWay[2]) + 0.4);
      spots.forEach((one, n) => {
        const x = wrap(one.x - way, span), band = Math.min(1, bands[one.band] ?? 0);
        const tall = one.tall * (0.72 + band * 0.55);
        euler.set(0, 0, Math.sin(t * 1.7 + one.x) * 0.04);
        stalks.setMatrixAt(n, at.compose(V(x, 0, one.z), turn.setFromEuler(euler), V(one.size, tall, one.size)));
        euler.set(-0.15 + beat * 0.45 - band * 0.25, yaw + Math.sin(t * 1.1 + one.x * 2) * 0.25, Math.sin(t * 2 + one.x) * 0.08, "YXZ");
        heads.setMatrixAt(n, at.compose(V(x + Math.sin(t * 1.7 + one.x) * -0.04 * tall, tall, one.z), turn.setFromEuler(euler), V(one.size, one.size, one.size)));
      });
      heads.instanceMatrix.needsUpdate = stalks.instanceMatrix.needsUpdate = true;
    }};
}

// ---------- particles: a pool of soft spots ----------
export function buildPuffs(scene, count, {additive = false, depth = false} = {}) {
  const map = spot();
  const list = Array.from({length: count}, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map, transparent: true, depthWrite: false, depthTest: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending}));
    sprite.visible = false;
    sprite.renderOrder = depth ? 5 : 2;
    scene.add(sprite);
    return sprite;
  });
  return {list,
    // `at(n)` gives {x, y, z, size, alpha, colour} or null
    set(at) {
      list.forEach((sprite, n) => {
        const one = at(n);
        sprite.visible = Boolean(one) && one.alpha > 0.01;
        if (!sprite.visible) return;
        sprite.position.set(one.x, one.y, one.z);
        sprite.scale.set(one.size, one.size * (one.flat ?? 1), 1);
        sprite.material.opacity = one.alpha;
        sprite.material.color.set(one.colour);
      });
    },
    hide() { for (const sprite of list) sprite.visible = false; }};
}

// ---------- what stands far away ----------
function ridge(stuff, parent, random, {z, height, wide, tint, strata, count, flat = false}) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, flatShading: true});
  const made = [];
  for (let n = 0; n < count; n += 1) {
    const top = height * (0.5 + random() * 0.7), r = wide * (0.5 + random() * 0.8);
    const shape = flat ? new THREE.CylinderGeometry(r * 0.55, r, top, 22, 9) : new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, top / r, 0.7);
    const position = shape.attributes.position, colours = new Float32Array(position.count * 3), value = new THREE.Color(), seed = random() * 9;
    for (let k = 0; k < position.count; k += 1) {
      const x = position.getX(k), y = position.getY(k), zz = position.getZ(k), a = Math.atan2(zz, x);
      const push = 1 + Math.sin(a * 5 + seed) * 0.09 + Math.sin(a * 11 + y * 0.9 + seed) * 0.07 + (flat ? Math.sin(y * 2.4) * 0.03 : 0);
      position.setXYZ(k, x * push, y, zz * push);
      value.set(tint).lerp(new THREE.Color(strata), 0.5 + 0.5 * Math.sin((flat ? y : y + x * 0.4) * (flat ? 2.1 : 0.9) + seed));
      colours.set([value.r, value.g, value.b], k * 3);
    }
    shape.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    shape.computeVertexNormals();
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set((n - (count - 1) / 2) * wide * 1.55 + (random() - 0.5) * wide, flat ? top / 2 - 0.5 : -0.4, z - random() * 18);
    parent.add(mesh);
    made.push(mesh);
  }
  return made;
}

// rocks, tufts and other small things scattered beside the road; they roll by with it
function litter(parent, random, geometry, material, count, {near = 3, far = 40, both = true, size = [0.1, 0.4], y = 0}) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.receiveShadow = mesh.castShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  const spots = Array.from({length: count}, () => {
    const side = both && random() < 0.45 ? 1 : -1;
    return {x: (random() - 0.5) * 90, z: side * (near + random() ** 2 * (side > 0 ? 14 : far)), size: mix(size[0], size[1], random() ** 2), turn: random() * 6.3};
  });
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = V(0, 1, 0);
  return (way) => {
    spots.forEach((one, n) => mesh.setMatrixAt(n, at.compose(V(wrap(one.x - way, 90), y * one.size, one.z), turn.setFromAxisAngle(up, one.turn), V(one.size, one.size, one.size))));
    mesh.instanceMatrix.needsUpdate = true;
  };
}

function tuft(random, tint, blades, tall) {
  const list = [];
  for (let n = 0; n < blades; n += 1) {
    const a = random() * 6.3, lean = 0.2 + random() * 0.8, r = random() * 0.3;
    const from = V(Math.cos(a) * r, 0, Math.sin(a) * r);
    list.push(tinted(tube([from, from.clone().add(V(Math.cos(a) * lean * 0.3, tall * 0.6, Math.sin(a) * lean * 0.3)), from.clone().add(V(Math.cos(a) * lean, tall * (0.7 + random() * 0.5), Math.sin(a) * lean))], 0.018, 4, 6), tint));
  }
  return mergeGeometries(list);
}

const puddleShape = (random, r) => {
  const waves = [random() * 6, random() * 6, random() * 6];
  return new THREE.ShapeGeometry(new THREE.Shape(Array.from({length: 40}, (_, n) => {
    const a = (n / 40) * Math.PI * 2, size = r * (1 + Math.sin(a * 2 + waves[0]) * 0.22 + Math.sin(a * 3 + waves[1]) * 0.14 + Math.sin(a * 7 + waves[2]) * 0.05);
    return new THREE.Vector2(Math.cos(a) * size, Math.sin(a) * size * 0.5);
  })));
};

// flames of campfire: soft sheets that lick upward
function buildFlames(parent, at) {
  const uniforms = {time: {value: 0}, power: {value: 1}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time, power; varying vec2 at;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        float n = noise(vec2(at.x * 5.0, at.y * 4.0 - time * 4.2)) * 0.65 + noise(vec2(at.x * 11.0, at.y * 9.0 - time * 7.0)) * 0.35;
        float x = (at.x - 0.5) * 2.0 + (n - 0.5) * 0.9 * at.y;
        float body = clamp(1.0 - abs(x) / max(0.02, 1.0 - at.y * 0.95), 0.0, 1.0);
        float lit = clamp(body * (1.25 - at.y * 1.1) + (n - 0.55) * body * 1.4, 0.0, 1.0) * smoothstep(0.0, 0.08, at.y);
        vec3 colour = mix(vec3(0.9, 0.16, 0.02), vec3(1.0, 0.72, 0.2), smoothstep(0.25, 0.8, lit));
        gl_FragColor = vec4(colour * lit * 1.3 * power, 1.0);
      }`});
  const flames = [[0, 0, 1.3, 0], [0.2, 0.12, 0.9, 1], [-0.22, -0.1, 0.8, 2], [0.05, -0.2, 0.7, 3]].map(([x, z, tall, turn]) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, tall).translate(0, tall / 2, 0), material);
    mesh.position.set(at.x + x, at.y, at.z + z);
    mesh.rotation.y = turn * 1.1 - 0.5;
    parent.add(mesh);
    return mesh;
  });
  return (t, power, beat) => {
    uniforms.time.value = t;
    uniforms.power.value = power;
    flames.forEach((mesh, n) => { mesh.visible = power > 0; mesh.scale.set(1, (0.85 + Math.sin(t * 9 + n * 2) * 0.12 + beat * 0.35) * power, 1); });
  };
}

export function buildPlaces(stuff, scene, random) {
  const part = (parent, ...rest) => stuff.part(parent, ...rest);
  const made = (name) => { const group = new THREE.Group(); group.name = name; scene.add(group); return group; };
  const rock = lump(1, 0.16, random, 2), rockStuff = (tint) => stuff.of("rock", tint);
  const dry = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.95});
  const places = {};

  // ---------- the desert: red table mountains, round cacti, dry bushes, a lizard on a stone ----------
  {
    const group = made("desert");
    ridge(stuff, group, random, {z: -95, height: 15, wide: 14, tint: 0xb0522c, strata: 0xe09060, count: 7, flat: true});
    ridge(stuff, group, random, {z: -150, height: 26, wide: 22, tint: 0x9a5a50, strata: 0xc08070, count: 6, flat: true});
    const stones = litter(group, random, rock, rockStuff(0xc08a5c), 150, {near: 2.9, far: 30, size: [0.06, 0.6], y: 0.4});
    // bushes only beyond the road: before it they stand in front of the lens
    const bushes = litter(group, random, tuft(random, 0xb89454, 46, 0.8), dry, 60, {near: 3.2, far: 34, size: [0.4, 0.9], both: false});
    const cactus = [];
    const ribbed = (() => { const shape = new THREE.SphereGeometry(1, 64, 24); const p = shape.attributes.position;
      for (let n = 0; n < p.count; n += 1) { const a = Math.atan2(p.getZ(n), p.getX(n)), k = 1 + Math.abs(Math.sin(a * 9)) * 0.1; p.setXYZ(n, p.getX(n) * k, p.getY(n), p.getZ(n) * k); }
      shape.computeVertexNormals(); return shape; })();
    for (const [x, z, r] of [[-7, -4.6, 0.55], [-6.1, -4.1, 0.34], [5.6, -5.4, 0.72], [12, -4.2, 0.4], [-16, -6, 0.8], [19, -5, 0.6]]) {
      const one = new THREE.Group();
      one.userData.x = x;
      one.position.set(x, 0, z);
      group.add(one);
      part(one, ribbed, "leaf", 0x5a8a3a, [0, r * 1.1, 0], [0, 0, 0], [r, r * 1.3, r]);
      part(one, new THREE.SphereGeometry(r * 0.22, 10, 8), "plastic", 0xe8486a, [0, r * 2.4, 0], [0, 0, 0], [1, 0.6, 1]);
      cactus.push(one);
    }
    // the lizard
    const lizard = new THREE.Group();
    lizard.position.set(3.6, 0, 3.6);
    group.add(lizard);
    part(lizard, rock, "rock", 0xb87c50, [0, 0.14, 0], [0, 0.6, 0], [0.6, 0.28, 0.45]);
    const skin = stuff.of("leaf", 0x6a8a34);
    part(lizard, tube([V(-0.62, 0.3, 0.16), V(-0.45, 0.43, 0.06), V(-0.2, 0.46, 0), V(0.05, 0.49, 0), V(0.2, 0.5, 0)], 0.045, 8, 24), skin, 0);
    part(lizard, new THREE.SphereGeometry(0.1, 16, 12), skin, 0, [0.04, 0.49, 0], [0, 0, 0.08], [2, 0.8, 1]);
    const head = part(lizard, new THREE.SphereGeometry(0.075, 14, 10), skin, 0, [0.3, 0.55, 0], [0, 0, 0.25], [1.6, 0.8, 0.95]);
    for (const z of [-0.055, 0.055]) part(lizard, new THREE.SphereGeometry(0.018, 8, 6), "plastic", 0x120c08, [0.33, 0.58, z]);
    for (const x of [-0.08, 0.15]) for (const z of [-1, 1]) part(lizard, tube([V(x, 0.48, z * 0.06), V(x + 0.05, 0.5, z * 0.19), V(x + 0.11, 0.41, z * 0.24)], 0.022, 5, 8), skin, 0);
    places.desert = {group,
      update({t, way, beat}) {
        stones(way); bushes(way);
        for (const one of cactus) one.position.x = wrap(one.userData.x - way, 90);
        lizard.position.x = wrap(3.6 - way, 90);
        head.rotation.z = 0.25 + beat * 0.5 + Math.sin(t * 2) * 0.1;
      }};
  }

  // ---------- the sunflower fields under green hills ----------
  {
    const group = made("field");
    ridge(stuff, group, random, {z: -80, height: 9, wide: 16, tint: 0x5a7a24, strata: 0x9aa040, count: 8});
    ridge(stuff, group, random, {z: -130, height: 18, wide: 26, tint: 0x4a6a58, strata: 0x6a8a68, count: 6});
    const spots = [];
    for (let row = 0; row < 16; row += 1) for (let n = 0; n < 110; n += 1) {
      spots.push({x: n * 0.82 + random() * 0.5, z: -11 - row * 1.5 - random(), tall: 1.3 + random() * 0.5, size: 1.1 + random() * 0.5, band: (n * 7 + row) % 64});
    }
    for (let row = 0; row < 5; row += 1) for (let n = 0; n < 110; n += 1) {
      spots.push({x: n * 0.82 + random() * 0.6, z: 5.4 + row * 1.3 + random(), tall: 0.35 + random() * 0.3, size: 0.75 + random() * 0.3, band: (n * 5 + row) % 64});
    }
    const field = buildFlowers(group, random, spots, 11);
    const tufts = litter(group, random, tuft(random, 0x7a8a2c, 24, 0.5), dry, 260, {near: 2.6, far: 6, size: [0.3, 0.7]});
    places.field = {group,
      update({t, way, beat, bands, mood}) { field.update(t, way, bands, {beat, sunWay: mood.sunWay, span: 110 * 0.82}); tufts(way); }};
  }

  // ---------- the petrol station at night: a roof on two posts, two pumps, a lit window, moths round the lamp ----------
  {
    const group = made("station");
    const station = new THREE.Group();
    group.add(station);
    part(station, new THREE.BoxGeometry(11, 0.55, 5), "plastic", 0xd8d0bc, [0, 4.7, -4.8]);
    part(station, new THREE.BoxGeometry(11.1, 0.18, 5.1), "plastic", 0xc8402c, [0, 4.55, -4.8]);
    const tubes = new THREE.MeshBasicMaterial({color: new THREE.Color(0xfff4d8).multiplyScalar(2.2)});
    for (const z of [-3.4, -6]) part(station, new THREE.BoxGeometry(8, 0.07, 0.16), tubes, 0, [0, 4.42, z]).castShadow = false;
    for (const x of [-4.4, 4.4]) part(station, new THREE.CylinderGeometry(0.16, 0.16, 4.5, 16), "steel", 0xc8c4bc, [x, 2.25, -4.8]);
    const glass = new THREE.MeshBasicMaterial({color: new THREE.Color(0xffc870).multiplyScalar(1.1)});
    for (const [x, tint] of [[-2.6, 0xc83c28], [1.9, 0x2f8a8a]]) {
      part(station, new THREE.BoxGeometry(0.95, 0.16, 0.8), "rock", 0x8a847c, [x, 0.08, -3.9]);
      part(station, new THREE.CylinderGeometry(0.34, 0.4, 1.5, 20), "plastic", tint, [x, 0.9, -3.9], [0, 0, 0], [1.1, 1, 0.8]);
      part(station, new THREE.SphereGeometry(0.34, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), "plastic", tint, [x, 1.65, -3.9], [0, 0, 0], [1.1, 0.8, 0.8]);
      part(station, new THREE.CircleGeometry(0.19, 24), glass, 0, [x, 1.38, -3.55]);
      part(station, new THREE.CylinderGeometry(0.06, 0.09, 0.16, 12), "steel", 0x8a847c, [x, 1.96, -3.9]);
      part(station, new THREE.SphereGeometry(0.16, 16, 12), "plastic", 0xd8c8a0, [x, 2.17, -3.9]);
      part(station, tube([V(x + 0.3, 1.2, -3.6), V(x + 0.75, 0.3, -3.5), V(x + 0.62, 0.55, -3.3), V(x + 0.34, 1.0, -3.6)], 0.035, 8, 30), "rubber", 0x181614);
    }
    part(station, new THREE.BoxGeometry(9, 3.2, 2), "rock", 0x8a7a68, [1, 1.6, -13]);
    part(station, new THREE.BoxGeometry(9.5, 0.3, 2.6), "plastic", 0x5a3a2c, [1, 3.3, -13]);
    for (const x of [-2.1, -0.2, 1.7, 3.6]) {
      part(station, new THREE.PlaneGeometry(1.6, 1.4), glass, 0, [x, 1.8, -11.98]);
      part(station, new THREE.BoxGeometry(0.06, 1.4, 0.04), "wood", 0x3a2418, [x - 0.28, 1.8, -11.96]);
      for (let n = 0; n < 3; n += 1) part(station, new THREE.CylinderGeometry(0.11, 0.11, 0.3, 10), "plastic", [0xc83c28, 0x2f8a8a, 0xe0a030][n], [x + 0.05 + n * 0.24, 1.27, -11.9]);
    }
    // the lamp on its post, with the moths
    part(group, tube([V(5.6, 0, -3), V(5.6, 3.6, -3), V(5.3, 4.1, -2.6), V(4.7, 3.9, -2.2)], 0.07, 10, 30), "steel", 0x5a5650);
    part(group, new THREE.ConeGeometry(0.34, 0.26, 24, 1, true), "steel", 0x3a6a5a, [4.7, 3.82, -2.2]);
    part(group, new THREE.SphereGeometry(0.16, 16, 10), glass, 0, [4.7, 3.68, -2.2]).castShadow = false;
    const wing = new THREE.MeshStandardMaterial({color: 0xd8c8a8, emissive: 0x6a5a38, roughness: 0.9, side: THREE.DoubleSide});
    const moths = Array.from({length: 14}, () => {
      const moth = new THREE.Group();
      group.add(moth);
      part(moth, new THREE.SphereGeometry(0.022, 8, 6), "matte", 0x6a5a44, [0, 0, 0], [0, 0, 0], [2.2, 1, 1]);
      const wings = [-1, 1].map((side) => part(moth, new THREE.CircleGeometry(0.07, 10).scale(0.8, 1, 1).translate(0, 0.065, 0).rotateX(side * Math.PI / 2), wing, 0));
      return {moth, wings, r: 0.3 + random() * 0.6, speed: 2 + random() * 4, seed: random() * 9};
    });
    const slick = new THREE.MeshPhysicalMaterial({color: 0x14121a, roughness: 0.06, metalness: 0.4, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 700], envMapIntensity: 2.4});
    for (const [x, z, r] of [[-3.4, 2.9, 1.0], [1.8, 3.8, 0.7], [4.8, 1.8, 0.8], [-0.4, -2.7, 0.6]]) part(group, puddleShape(random, r), slick, 0, [x, 0.02, z], [-Math.PI / 2, 0, random() * 3]);
    ridge(stuff, group, random, {z: -90, height: 9, wide: 18, tint: 0x14203a, strata: 0x1c2844, count: 7});
    places.station = {group,
      update({t, beat}) {
        for (const one of moths) {
          const a = t * one.speed + one.seed;
          one.moth.position.set(4.7 + Math.cos(a) * one.r, 3.55 + Math.sin(a * 1.7 + one.seed) * 0.35, -2.2 + Math.sin(a) * one.r);
          one.moth.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
          one.wings.forEach((mesh, n) => { mesh.rotation.x = (n ? -1 : 1) * (0.2 + Math.abs(Math.sin(t * 34 + one.seed)) * 1.1); });
        }
        tubes.color.set(0xfff4d8).multiplyScalar(1.8 + beat * 0.8);
      }};
  }

  // ---------- the thunderstorm on hot asphalt: rain, steam, puddles, lightning ----------
  {
    const group = made("storm");
    ridge(stuff, group, random, {z: -90, height: 12, wide: 18, tint: 0x1c2a34, strata: 0x2a3a44, count: 7});
    const stones = litter(group, random, rock, rockStuff(0x5a5250), 110, {near: 2.9, far: 26, size: [0.05, 0.45], y: 0.4});
    const bushes = litter(group, random, tuft(random, 0x6a7a44, 36, 0.8), dry, 50, {near: 3.2, far: 26, size: [0.4, 0.8], both: false});
    const water = new THREE.MeshStandardMaterial({color: 0x2a3a50, roughness: 0.04, metalness: 0.9, envMapIntensity: 2});
    const pools = Array.from({length: 12}, (_, n) => ({mesh: part(group, puddleShape(random, 0.4 + random() * 0.8), water, 0, [0, 0.022, (random() - 0.5) * 9], [-Math.PI / 2, 0, random() * 3]), x: n * 7.5 + random() * 4}));
    const DROPS = 1400;
    const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.55, 0.008), new THREE.MeshBasicMaterial({color: 0x9ab4d8, transparent: true, opacity: 0.42, depthWrite: false}), DROPS);
    rain.frustumCulled = false;
    group.add(rain);
    const drops = Array.from({length: DROPS}, () => [(random() - 0.5) * 40, random(), -14 + random() * 24]);
    const steam = buildPuffs(group, 60);
    const bolt = new THREE.MeshBasicMaterial({color: new THREE.Color(0xc8d8ff).multiplyScalar(3)});
    const bolts = [-14, 6, 19].map((x, n) => {
      const one = new THREE.Group();
      one.position.set(x, 0, -55 - n * 6);
      group.add(one);
      let from = V(0, 30, 0);
      for (let k = 0; k < 11; k += 1) {
        const to = V(from.x + (random() - 0.5) * 3.4, 30 - (k + 1) * 2.6, 0);
        part(one, tube([from, to], 0.11 - k * 0.006, 5, 1), bolt, 0).castShadow = false;
        if (k === 3 || k === 6) part(one, tube([to, to.clone().add(V((k - 4.5) * 1.4, -2.6, 0)), to.clone().add(V((k - 4.5) * 2.2, -6, 0))], 0.04, 4, 6), bolt, 0).castShadow = false;
        from = to;
      }
      return one;
    });
    const m = new THREE.Matrix4();
    places.storm = {group,
      update({t, way, strike}) {
        stones(way); bushes(way);
        for (const one of pools) one.mesh.position.x = wrap(one.x - way, 90);
        drops.forEach(([x, start, z], n) => rain.setMatrixAt(n, m.makeRotationZ(-0.16).setPosition(wrap(x - way * 0.3, 40), 11 * (1 - ((start + t * 1.35) % 1)), z)));
        rain.instanceMatrix.needsUpdate = true;
        steam.set((n) => {
          const life = (t * 0.45 + n * 0.137) % 1, x = wrap(n * 3.7 - way, 60);
          return {x: x + life * 0.8, y: 0.1 + life * 1.8, z: ((n * 5.3) % 7) - 3.6, size: 0.6 + life * 1.8, alpha: 0.2 * Math.sin(Math.PI * life), colour: 0xc8d4e4};
        });
        bolts.forEach((one, n) => { one.visible = strike.which === n && strike.value > 0.25; });
      }};
  }

  // ---------- the fair: a great wheel, striped tents, strings of bulbs, balloons ----------
  {
    const group = made("fair");
    ridge(stuff, group, random, {z: -100, height: 9, wide: 20, tint: 0x241a40, strata: 0x34264c, count: 7});
    const wheel = new THREE.Group();
    wheel.position.set(-9, 9.6, -30);
    group.add(wheel);
    const light = (tint, strength) => new THREE.MeshBasicMaterial({color: new THREE.Color(tint).multiplyScalar(strength)});
    const bulbsOf = [0xff5a3a, 0xffc040, 0x40c8d0, 0xff5aa0].map((tint) => light(tint, 1.6));
    const spin = new THREE.Group();
    wheel.add(spin);
    for (const [r, z] of [[8.6, -0.5], [8.6, 0.5], [6, 0]]) part(spin, new THREE.TorusGeometry(r, 0.09, 8, 90), "steel", 0xd8d0c0, [0, 0, z]);
    for (let n = 0; n < 16; n += 1) part(spin, new THREE.CylinderGeometry(0.05, 0.05, 8.6, 6).translate(0, 4.3, 0), "steel", 0xc8c0b4, [0, 0, 0], [0, 0, n * Math.PI / 8]);
    for (let n = 0; n < 96; n += 1) part(spin, new THREE.SphereGeometry(0.13, 8, 6), bulbsOf[n % 4], 0, [Math.cos(n * 0.0654) * 8.6, Math.sin(n * 0.0654) * 8.6, 0.6]).castShadow = false;
    part(wheel, new THREE.SphereGeometry(0.8, 20, 12), "plastic", 0xc83c4a, [0, 0, 0], [0, 0, 0], [1, 1, 0.6]);
    const gondolas = Array.from({length: 12}, (_, n) => {
      const one = new THREE.Group();
      wheel.add(one);
      part(one, new THREE.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), "plastic", [0xe0503a, 0xf0b840, 0x38a0a8, 0xe86aa0][n % 4], [0, -0.55, 0]);
      part(one, new THREE.ConeGeometry(0.8, 0.45, 20, 1, true), "cloth", 0xf0e4c8, [0, 0.05, 0]);
      for (const x of [-0.6, 0.6]) part(one, new THREE.CylinderGeometry(0.03, 0.03, 0.55, 5), "steel", 0xd0c8b8, [x, -0.28, 0]);
      return one;
    });
    for (const side of [-1, 1]) for (const z of [-0.9, 0.9]) part(group, tube([V(-9 + side * 5, 0, -30 + z), V(-9, 9.6, -30 + z)], 0.2, 8, 2), "steel", 0x9a948a);
    const stripes = (tint) => new THREE.MeshStandardMaterial({roughness: 0.9, side: THREE.DoubleSide, map: paint((pen, r, w, h) => {
      for (let n = 0; n < 16; n += 1) { pen.fillStyle = n % 2 ? tint : "#efe4c8"; pen.fillRect((n * w) / 16, 0, w / 16 + 1, h); }
    })});
    for (const [x, z, r, tint] of [[5, -16, 2.6, "#c83c34"], [12, -20, 3.2, "#2f7a9a"], [18.5, -15, 2.2, "#d89020"], [-21, -18, 3, "#8a3a8a"]]) {
      const cloth = stripes(tint);
      part(group, new THREE.CylinderGeometry(r, r, 2, 32, 1, true), cloth, 0, [x, 1, z]);
      part(group, new THREE.ConeGeometry(r * 1.15, 2.2, 32, 1, true), cloth, 0, [x, 3.1, z]);
      part(group, new THREE.SphereGeometry(0.18, 10, 8), bulbsOf[1], 0, [x, 4.3, z]);
      for (let n = 0; n < 22; n += 1) part(group, new THREE.SphereGeometry(0.07, 8, 6), bulbsOf[n % 4], 0, [x + Math.cos(n * 0.2856) * r * 1.15, 2.02, z + Math.sin(n * 0.2856) * r * 1.15]).castShadow = false;
    }
    for (const [from, to] of [[V(-18, 5.5, -7), V(-4, 5, -12)], [V(-4, 5, -12), V(8, 5.6, -7)], [V(8, 5.6, -7), V(20, 4.8, -12)]]) {
      const mid = from.clone().lerp(to, 0.5).add(V(0, -1.3, 0)), curve = new THREE.CatmullRomCurve3([from, mid, to]);
      part(group, new THREE.TubeGeometry(curve, 30, 0.015, 4), "matte", 0x18141c);
      for (let n = 1; n < 20; n += 1) { const at = curve.getPoint(n / 20); part(group, new THREE.SphereGeometry(0.1, 8, 6), bulbsOf[n % 4], 0, [at.x, at.y - 0.12, at.z]).castShadow = false; }
      part(group, new THREE.CylinderGeometry(0.07, 0.09, from.y, 8), "wood", 0x6a4a30, [from.x, from.y / 2, from.z]);
    }
    const balloons = Array.from({length: 12}, (_, n) => {
      const one = new THREE.Group();
      one.userData = {x: 3.6 + (n % 4) * 0.4 + random() * 0.2, y: 2.4 + random() * 1.3, z: -4.6 - (n % 3) * 0.4};
      group.add(one);
      part(one, new THREE.SphereGeometry(0.28, 20, 14), "plastic", [0xe8404a, 0xf0b030, 0x30a8c0, 0xe870b0, 0x70b840][n % 5], [0, 0, 0], [0, 0, 0], [1, 1.2, 1]);
      part(one, tube([V(0, -0.34, 0), V(0.06, -0.9, 0), V((4.2 - one.userData.x) * 0.6, -one.userData.y * 0.8, 0)], 0.006, 3, 10), "matte", 0xd8d0c0);
      return one;
    });
    places.fair = {group,
      update({t, beat}) {
        spin.rotation.z = t * 0.22;
        gondolas.forEach((one, n) => { const a = t * 0.22 + (n * Math.PI) / 6; one.position.set(Math.cos(a) * 8.6, Math.sin(a) * 8.6, 0); one.rotation.z = Math.sin(t * 1.3 + n) * 0.07; });
        for (const one of balloons) { const {x, y, z} = one.userData; one.position.set(x + Math.sin(t * 1.1 + y * 5) * 0.1, y + Math.sin(t * 1.6 + x * 3) * 0.08 + beat * 0.14, z); }
        bulbsOf.forEach((material, n) => material.color.set([0xff5a3a, 0xffc040, 0x40c8d0, 0xff5aa0][n]).multiplyScalar(1.25 + ((Math.floor(t * 5.4) + n) % 4 === 0 ? 1.2 : 0) + beat * 0.4));
      }};
  }

  // ---------- the beach: the sea, a fire of five logs laid round, driftwood ----------
  {
    const group = made("beach");
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 200, 260, 120).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x123a5a, roughness: 0.14, metalness: 0.75, envMapIntensity: 1.5}));
    sea.position.set(0, 0.04, -114);
    sea.frustumCulled = false;
    group.add(sea);
    const at = sea.geometry.attributes.position, flat = at.array.slice();
    const foam = new THREE.MeshStandardMaterial({color: 0xc8d4dc, roughness: 0.8, transparent: true, opacity: 0.8});
    const lines = [0, 1, 2].map(() => part(group, surface(200, 2, (u, v) => V((u - 0.5) * 120, 0.06, (v - 0.5) * (0.35 + Math.sin(u * 190) * 0.18 + Math.sin(u * 67) * 0.12) + Math.sin(u * 40) * 0.7)), foam, 0));
    const stones = litter(group, random, rock, rockStuff(0x8a7a68), 90, {near: 2.8, far: 9, size: [0.04, 0.3], y: 0.4});
    const drift = stuff.of("wood", 0xb8a488);
    part(group, tube([V(-6.4, 0.18, 2.6), V(-5.4, 0.26, 3), V(-4.4, 0.15, 2.9), V(-3.8, 0.34, 3.3)], 0.14, 9, 30), drift, 0);
    const fire = V(-5, 0, 0.4);
    for (let n = 0; n < 5; n += 1) {
      const a = (n / 5) * Math.PI * 2 + 0.3;
      part(group, tube([V(fire.x + Math.cos(a) * 0.62, 0.1, fire.z + Math.sin(a) * 0.62), V(fire.x + Math.cos(a) * 0.08, 0.34, fire.z + Math.sin(a) * 0.08)], 0.085, 8, 4), "wood", 0x4a2a1a);
      part(group, rock, "rock", 0x6a625c, [fire.x + Math.cos(a + 0.6) * 0.75, 0.08, fire.z + Math.sin(a + 0.6) * 0.75], [a, a * 2, 0], [0.17, 0.12, 0.15]);
    }
    const ember = new THREE.MeshBasicMaterial({color: new THREE.Color(0xff5a18).multiplyScalar(2)});
    for (let n = 0; n < 16; n += 1) part(group, rock, ember, 0, [fire.x + (random() - 0.5) * 0.5, 0.05 + random() * 0.08, fire.z + (random() - 0.5) * 0.5], [random() * 3, random() * 3, 0], [0.07, 0.045, 0.065]).castShadow = false;
    const flames = buildFlames(group, V(fire.x, 0.12, fire.z));
    const sparks = buildPuffs(group, 50, {additive: true});
    places.beach = {group, fire,
      update({t, beat, loud, power}) {
        for (let n = 0; n < at.count; n += 1) {
          const x = flat[n * 3], z = flat[n * 3 + 2], edge = smooth(100, 85, z);
          at.setY(n, (Math.sin(z * 0.55 + t * 1.8 + Math.sin(x * 0.09) * 2) * 0.22 + Math.sin(x * 0.7 + z * 0.3 - t * 1.3) * 0.07) * edge);
        }
        at.needsUpdate = true;
        sea.geometry.computeVertexNormals();
        lines.forEach((mesh, n) => {
          const life = (t * 0.22 + n / 3) % 1;
          mesh.position.z = -15.5 + life * 2.2 + n * 0.1;
          mesh.scale.z = 1 + life;
        });
        stones(0);
        flames(t, power, beat);
        ember.color.set(0xff5a18).multiplyScalar(1.3 + beat * 1.3 + Math.sin(t * 7) * 0.2);
        sparks.set((n) => {
          const life = (t * (0.35 + (n % 7) * 0.05) + n * 0.173) % 1;
          return power > 0 || n < 6 ? {x: fire.x + Math.sin(life * 7 + n) * 0.3 * life, y: 0.4 + life * (1.5 + loud * 2.5), z: fire.z + Math.cos(life * 5 + n * 2) * 0.3 * life, size: 0.05 * (1 - life) + 0.015, alpha: 1 - life, colour: n % 3 ? 0xffa030 : 0xffe090} : null;
        });
      }};
  }

  // ---------- the hill over a valley of lights, with a kite ----------
  {
    const group = made("hill");
    const COUNT = 5200;
    const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({color: 0xffffff}), COUNT);
    lights.frustumCulled = false;
    group.add(lights);
    const towns = Array.from({length: 26}, () => [(random() - 0.5) * 240, -30 - random() * 190, 4 + random() * 16]);
    const places2 = Array.from({length: COUNT}, (_, n) => {
      const [tx, tz, r] = towns[n % towns.length], a = random() * 6.3, far = random() ** 1.6 * r;
      const street = n % 3 === 0;
      return {x: tx + (street ? (random() - 0.5) * r * 3 : Math.cos(a) * far), z: tz + (street ? (random() - 0.5) * 0.7 : Math.sin(a) * far * 0.7), size: 0.09 + random() * 0.14, band: Math.floor(random() * 64),
        hue: random() < 0.8 ? 0.07 + random() * 0.07 : 0.52 + random() * 0.1};
    });
    const m = new THREE.Matrix4(), colour = new THREE.Color();
    part(group, new THREE.PlaneGeometry(700, 400), "matte", 0x1c1830, [0, -16.2, -200], [-Math.PI / 2, 0, 0]);
    // the slope that falls away from the top of the hill
    part(group, surface(120, 16, (u, v) => V((u - 0.5) * 240, -v * v * 16 + Math.sin(u * 40 + v * 7) * 0.4 * v, -11.9 - v * 30 - Math.sin(u * 17) * 2 * v)), "rock", 0x4a5a22);
    ridge(stuff, group, random, {z: -230, height: 20, wide: 40, tint: 0x2a2450, strata: 0x403468, count: 6});
    const tufts = litter(group, random, tuft(random, 0x8a8a34, 26, 0.6), dry, 420, {near: 2.4, far: 8, size: [0.3, 0.75]});
    const kite = new THREE.Group();
    group.add(kite);
    const diamond = [[0, 0.7], [0.48, 0.12], [0, -0.75], [-0.48, 0.12]];
    for (let n = 0; n < 4; n += 1) {
      const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(...diamond[n]), new THREE.Vector2(...diamond[(n + 1) % 4])]);
      part(kite, new THREE.ShapeGeometry(shape), "cloth", [0xe8483a, 0xf0b830, 0x2f9aa8, 0xe86aa0][n]);
    }
    const tail = Array.from({length: 9}, (_, n) => part(kite, new THREE.ConeGeometry(0.09, 0.16, 4), "cloth", n % 2 ? 0xe8483a : 0xf0b830));
    const string = part(group, new THREE.BufferGeometry(), "matte", 0xd8d0c0);
    string.frustumCulled = false;
    places.hill = {group,
      update({t, way, beat, bands, wind}) {
        places2.forEach((one, n) => {
          const band = Math.min(1, bands[one.band] ?? 0);
          m.makeScale(one.size, one.size, one.size).setPosition(one.x, -15.8 + band * 0.5, one.z);
          lights.setMatrixAt(n, m);
          lights.setColorAt(n, colour.setHSL(one.hue, 0.9, 0.55).multiplyScalar(0.8 + band * 2 + beat * 0.4));
        });
        lights.instanceMatrix.needsUpdate = lights.instanceColor.needsUpdate = true;
        tufts(way);
        kite.position.set(4.6 + Math.sin(t * 0.9) * 0.9, 5.4 + Math.sin(t * 1.7) * 0.4 + beat * 0.2, -3);
        kite.rotation.set(0.2, Math.sin(t * 1.2) * 0.25, -0.35 + Math.sin(t * 2.1) * 0.18);
        tail.forEach((bow, n) => bow.position.set(Math.sin(t * 6 - n * 0.9) * 0.09 * n * wind - n * 0.04, -0.85 - n * 0.22, 0));
        string.geometry.dispose();
        string.geometry = tube([V(2.3, 0.05, 1.6), V((2.3 + kite.position.x) / 2 + 0.4, kite.position.y * 0.35, -0.6), kite.position.clone().add(V(0, -0.1, 0.02))], 0.008, 3, 24);
      }};
  }
  return places;
}
