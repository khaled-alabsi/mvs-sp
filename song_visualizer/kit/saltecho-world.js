// What stands in the world of salt: the organ pipes, the choir, the crusts and cubes of salt, the old harbour, the caves' gardens,
// the folded paper moon, and the guests, each of which leaves its echoes behind.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";
import {NOISE_GLSL, buildDust} from "./saltecho-grains.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrap = (value, span) => ((value % span) + span) % span;
const hash = (number) => wrap(Math.sin(number * 127.1) * 43758.5453, 1);
export const ECHO_HUES = [0xfff1e4, 0x7fe8dc, 0xff9c86, 0xffc867, 0xb99cff, 0x7fc4ff, 0xff8fd0];

// Salt as a stone: grey rose, dry, with a coarse grain, beds of older colour and facets that catch the light
export function buildSaltMaterial(colour, extra = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness: 0.55, metalness: 0.08, ...extra});
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSalt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvec4 at_ = vec4(position, 1.0);\n#ifdef USE_INSTANCING\nat_ = instanceMatrix * at_;\n#endif\nvSalt = at_.xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSalt; ${NOISE_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 q = vec2(vSalt.x + vSalt.z, vSalt.y);
        float bed = grain(vec2(vSalt.y * 1.3 + fbm(vSalt.xz * 0.25) * 2.0, 7.0));
        diffuseColor.rgb *= (0.62 + bed * 0.55) * (0.72 + fbm(q * 1.7) * 0.6) * (0.86 + grain(q * 9.0) * 0.28);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec3 bump = vec3(grain(vSalt.xy * 5.0), grain(vSalt.yz * 5.0 + 9.0), grain(vSalt.zx * 5.0 + 4.0)) - 0.5;
        normal = normalize(normal + bump * 0.55);`);
  };
  return material;
}

// 64 pipes of clear crystal in a wide arc, each with a column of light that climbs with its band
export function buildPipes() {
  const COUNT = 64;
  const shape = new THREE.CylinderGeometry(1, 1, 1, 6, 1).translate(0, 0.5, 0).toNonIndexed();
  const spots = shape.attributes.position;
  for (let index = 0; index < spots.count; index += 1) if (spots.getY(index) > 0.9) spots.setY(index, 1 + spots.getX(index) * 0.05);
  shape.computeVertexNormals();
  const levels = new Float32Array(COUNT);
  const shines = new Float32Array(COUNT);
  shape.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1));
  shape.setAttribute("aShine", new THREE.InstancedBufferAttribute(shines, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute float aLevel, aShine; varying float vHigh, vLevel, vShine, vAcross; varying vec3 vWorld; flat varying float vWho;
      void main() {
        vHigh = position.y; vLevel = aLevel; vShine = aShine; vWho = float(gl_InstanceID); vAcross = atan(position.z, position.x);
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0); vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `varying float vHigh, vLevel, vShine, vAcross; varying vec3 vWorld; flat varying float vWho; ${NOISE_GLSL}
      void main() {
        vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        vec3 view = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - abs(dot(normal, view)), 2.0);
        float share = vWho / 63.0;
        vec3 hue = share < 0.5 ? mix(vec3(0.2, 0.9, 0.85), vec3(1.0, 0.75, 0.35), share * 2.0) : mix(vec3(1.0, 0.75, 0.35), vec3(0.95, 0.4, 0.75), share * 2.0 - 1.0);
        float inner = step(vHigh, vLevel);
        float bead = 0.75 + 0.25 * sin(vHigh * 120.0);
        float veil = fbm(vec2(vAcross * 3.0 + vWho, vHigh * 30.0));
        vec3 colour = vec3(0.14, 0.28, 0.42) * (0.3 + rim * 1.4 + abs(normal.x) * 0.5) + hue * 0.1 + veil * veil * 0.18;
        colour = mix(colour, hue * bead * (0.7 + rim * 0.45), inner * 0.96 * vShine);
        colour += hue * smoothstep(0.014, 0.0, abs(vHigh - vLevel)) * 1.3 * vShine;
        gl_FragColor = vec4(colour, clamp(0.55 + rim * 0.45 + inner * 0.45, 0.0, 1.0));
      }`,
  });
  const mesh = new THREE.InstancedMesh(shape, material, COUNT);
  mesh.frustumCulled = false;
  const spot = new THREE.Object3D();
  const list = Array.from({length: COUNT}, (_, number) => {
    const angle = mix(-1.25, 1.25, number / (COUNT - 1));
    const tall = 17 + Math.sin(number / (COUNT - 1) * Math.PI) * 17 + hash(number) * 9;
    spot.position.set(Math.sin(angle) * 150, -0.5, -Math.cos(angle) * 150);
    spot.rotation.set(0, -angle, 0);
    spot.scale.set(2.6, tall, 2.6);
    spot.updateMatrix();
    mesh.setMatrixAt(number, spot.matrix);
    return {tall};
  });
  // Two echoes of the light's top edge: where each column stood a moment ago, floating before its pipe in another colour
  const slab = new THREE.BoxGeometry(5.4, 0.9, 1);
  const echoes = [1, 2].map((order) => {
    const caps = new THREE.InstancedMesh(slab, new THREE.MeshBasicMaterial({transparent: true, opacity: 0.75 / order, depthWrite: false}), COUNT);
    caps.frustumCulled = false;
    // the drawing order must not hang on where the caps stood in the first frame drawn
    caps.boundingSphere = new THREE.Sphere(V(0, 20, -145), 200);
    for (let number = 0; number < COUNT; number += 1) caps.setColorAt(number, new THREE.Color(ECHO_HUES[1 + (order * 2 + (number >> 4)) % 6]));
    return caps;
  });
  const group = new THREE.Group();
  group.add(mesh, ...echoes);
  const level = (song, t, number) => 0.05 + song.bandAt(t, 0.03 + number / COUNT * 0.92) ** 1.4 * 0.93;
  // `gone`: how many pipes have gone out, from the two ends inwards
  function show(t, song, gone = 0, echo = 0.5) {
    list.forEach(({tall}, number) => {
      levels[number] = level(song, t, number);
      shines[number] = clamp(1 - (gone * COUNT - Math.abs(number - 31.5) * -1 - 31.5 - 1) / 2);
      const angle = mix(-1.25, 1.25, number / (COUNT - 1));
      echoes.forEach((caps, place) => {
        const then = level(song, t - (place + 1) * echo * 0.6, number);
        const shown = Math.abs(then - levels[number]) > 0.02 ? shines[number] : 0;
        spot.position.set(Math.sin(angle) * (145 - place * 4), then * tall, -Math.cos(angle) * (145 - place * 4));
        spot.rotation.set(0, -angle, 0);
        spot.scale.setScalar(shown * (1 - place * 0.15));
        spot.updateMatrix();
        caps.setMatrixAt(number, spot.matrix);
      });
    });
    echoes.forEach((caps) => { caps.instanceMatrix.needsUpdate = true; });
    shape.attributes.aLevel.needsUpdate = shape.attributes.aShine.needsUpdate = true;
  }
  return {group, show};
}

// Salt grown into cubes: clusters all over the flat, small near each other, a few as high as a man's house
export function buildCrystals(random) {
  const cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.09);
  const material = buildSaltMaterial(0xe4cfca, {roughness: 0.3, metalness: 0.15});
  const list = [];
  for (let cluster = 0; cluster < 330; cluster += 1) {
    const angle = random() * Math.PI * 2;
    const away = 21 + random() ** 1.6 * 260;
    const [x, z] = [Math.sin(angle) * away, Math.cos(angle) * away];
    if (Math.abs(away - 36) < 11) continue;                             // the sails' water stays free
    if (z > 8 && Math.abs(x) < 34 && away < 62) continue;               // and the ground where the guests cross before the eye
    const big = 0.25 + random() ** 4 * 3.6 * smooth(40, 80, away) + random() * 0.45;
    const count = 3 + Math.floor(random() * 8);
    for (let number = 0; number < count; number += 1) {
      const size = big * (number ? 0.25 + random() * 0.6 : 1);
      list.push({x: x + (number ? (random() - 0.5) * big * 2.2 : 0), y: size * (0.15 + random() * 0.3), z: z + (number ? (random() - 0.5) * big * 2.2 : 0), size,
                 turn: [(random() - 0.5) * 0.8, random() * 3, (random() - 0.5) * 0.8]});
    }
  }
  const mesh = new THREE.InstancedMesh(cube, material, list.length);
  const spot = new THREE.Object3D();
  list.forEach((item, index) => {
    spot.position.set(item.x, item.y, item.z);
    spot.rotation.set(...item.turn);
    spot.scale.setScalar(item.size);
    spot.updateMatrix();
    mesh.setMatrixAt(index, spot.matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

// The old harbour of white stone: a quay of uneven blocks round the plate's far side, steps, bollards, and the carved stone
export function buildHarbour(random) {
  const group = new THREE.Group();
  const stone = buildSaltMaterial(0xc4bdb2, {roughness: 0.8, metalness: 0});
  const block = (wide, high, deep, x, y, z, turn) => {
    const shape = new RoundedBoxGeometry(wide, high, deep, 3, 0.22);
    const spots = shape.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const [px, py, pz] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
      const bump = Math.sin(px * 2.1 + py * 3.3 + x) * Math.sin(pz * 2.7 + px * 1.3 + z) * 0.11;
      spots.setXYZ(index, px + bump, py + bump * 0.6, pz + bump);
    }
    shape.computeVertexNormals();
    const mesh = new THREE.Mesh(shape, stone);
    mesh.position.set(x, y, z);
    mesh.rotation.set((random() - 0.5) * 0.03, turn, (random() - 0.5) * 0.04);
    group.add(mesh);
    return mesh;
  };
  // the quay's wall, in three courses, on the left and far round
  for (let course = 0; course < 3; course += 1) {
    let along = -1.75;
    while (along < 0.35) {
      const long = 4 + random() * 4;
      const angle = along + long / 92;
      const radius = 46 + course * 0.4 + random() * 0.6;
      block(long - 0.2, 2.1, 4.4, Math.sin(angle) * radius, course * 2.05 + 0.5, -Math.cos(angle) * radius, -angle);
      along += long / 46;
    }
  }
  for (let number = 0; number < 6; number += 1) block(9 - number * 0.3, 0.9, 2.1, -22 - number * 0.5, 5.4 - number, -33 + number * 1.7, 0.62);
  const bollard = new THREE.LatheGeometry([[0, 0], [0.9, 0], [0.75, 0.3], [0.5, 1.2], [0.55, 1.7], [0.9, 2.0], [0.8, 2.35], [0, 2.45]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  for (let number = 0; number < 7; number += 1) {
    const angle = -1.55 + number * 0.27;
    const post = new THREE.Mesh(bollard, buildSaltMaterial(0x4a4448, {metalness: 0.5, roughness: 0.4}));
    post.position.set(Math.sin(angle) * 45.2, 5.7, -Math.cos(angle) * 45.2);
    group.add(post);
  }
  // PJ ABSI, once, cut into a stone that stands half in the water
  const canvas = document.createElement("canvas");
  Object.assign(canvas, {width: 512, height: 256});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#c8c0b4";
  pen.fillRect(0, 0, 512, 256);
  for (let number = 0; number < 2600; number += 1) {
    pen.fillStyle = random() < 0.5 ? "rgba(90,80,70,0.16)" : "rgba(255,250,240,0.2)";
    pen.fillRect(random() * 512, random() * 256, 1 + random() * 4, 1 + random() * 4);
  }
  pen.font = "bold 92px Georgia";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "#f4efe6";
  pen.fillText("PJ ABSI", 259, 102);
  pen.fillStyle = "#4c4038";
  pen.fillText("PJ ABSI", 256, 98);
  const carved = new THREE.CanvasTexture(canvas);
  carved.colorSpace = THREE.SRGBColorSpace;
  carved.anisotropy = 8;
  block(9, 6, 3, -12.5, 0.2, -20.5, 0.5);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 4.1), new THREE.MeshStandardMaterial({map: carved, bumpMap: carved, bumpScale: 1.5, roughness: 0.8}));
  face.position.set(-12.5 + Math.sin(0.5) * 1.66, 0.85,-20.5 + Math.cos(0.5) * 1.66);
  face.rotation.y = 0.5;
  group.add(face);
  group.traverse((part) => { if (part.isMesh) part.castShadow = part.receiveShadow = true; });
  return group;
}

// The salt cave: rough rock round a wide hall, hanging gardens of crystal in strings and clusters
export function buildCave(random) {
  const group = new THREE.Group();
  const shell = new THREE.SphereGeometry(150, 90, 60, 0, Math.PI * 2, 0, Math.PI / 2);
  const spots = shell.attributes.position;
  const at = V();
  for (let index = 0; index < spots.count; index += 1) {
    at.fromBufferAttribute(spots, index);
    const lump = Math.sin(at.x * 0.09 + Math.sin(at.y * 0.13) * 2) * Math.sin(at.z * 0.08 + at.y * 0.07) + Math.sin(at.x * 0.23 + at.z * 0.19) * 0.5 + (hash(index) - 0.5) * 0.35;
    at.multiplyScalar(1 + lump * 0.11);
    at.y *= 0.62;
    spots.setXYZ(index, at.x, at.y, at.z);
  }
  shell.computeVertexNormals();
  // two openings, so the day falls in: cut point by point along a broken line, and ringed with boulders of salt
  const openings = [[V(0.1, 0.55, -0.83).normalize(), 0.3], [V(-0.3, 0.95, 0.1).normalize(), 0.22]];
  const holes = `
    vec3 way_ = normalize(vHole);
    float broken = (fbm(way_.xy * 19.0 + way_.z * 7.0) - 0.47) * 0.13 + (grain(way_.zx * 90.0) - 0.5) * 0.02;
    if (${openings.map(([way, wide]) => `acos(dot(way_, vec3(${way.x.toFixed(4)}, ${way.y.toFixed(4)}, ${way.z.toFixed(4)}))) < ${wide.toFixed(2)} + broken`).join(" || ")}) discard;`;
  const stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), buildSaltMaterial(0x9a685e, {flatShading: true}), openings.length * 90);
  const lumps = stones.geometry.attributes.position;
  for (let index = 0; index < lumps.count; index += 1) {
    at.fromBufferAttribute(lumps, index);
    at.multiplyScalar(1 + Math.sin(at.x * 4.3 + at.y * 2.7) * Math.sin(at.z * 3.9 + at.x) * 0.35);
    lumps.setXYZ(index, at.x, at.y, at.z);
  }
  stones.geometry.computeVertexNormals();
  const boulder = new THREE.Object3D();
  openings.forEach(([way, wide], which) => {
    const one = V(-way.z, 0, way.x).normalize();
    const two = way.clone().cross(one);
    for (let number = 0; number < 90; number += 1) {
      const around = number / 90 * Math.PI * 2 + random() * 0.06;
      const open = wide + 0.005 + random() * 0.07;
      const spot = way.clone().multiplyScalar(Math.cos(open)).addScaledVector(one, Math.cos(around) * Math.sin(open)).addScaledVector(two, Math.sin(around) * Math.sin(open));
      boulder.position.set(spot.x * 147, spot.y * 147 * 0.62, spot.z * 147);
      boulder.rotation.set(random() * 6, random() * 6, random() * 6);
      boulder.scale.set(2 + random() * 5, 2 + random() ** 2 * 9, 2 + random() * 5);
      boulder.updateMatrix();
      stones.setMatrixAt(which * 90 + number, boulder.matrix);
    }
  });
  // beds of salt in the wall: white, rose and amber bands that fold with the rock
  const bands = [];
  for (let index = 0; index < spots.count; index += 1) {
    at.fromBufferAttribute(spots, index);
    const bed = at.y * 0.21 + Math.sin(at.x * 0.045) * 1.8 + Math.sin(at.z * 0.06 + at.x * 0.02) * 1.3;
    const pale = Math.max(0, Math.sin(bed)) ** 4;
    const rose = 0.5 + 0.5 * Math.sin(bed * 0.43 + 2);
    bands.push(0.55 + rose * 0.35 + pale * 1.1, 0.5 + pale * 1.15, 0.75 - rose * 0.25 + pale);
  }
  shell.setAttribute("color", new THREE.Float32BufferAttribute(bands, 3));
  const beds = buildSaltMaterial(0x8a5c58, {side: THREE.DoubleSide, vertexColors: true});
  const salted = beds.onBeforeCompile;
  beds.onBeforeCompile = (shader) => {
    salted(shader);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vHole;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHole = position * vec3(1.0, 1.6129, 1.0);");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vHole;")
      .replace("#include <color_fragment>", `${holes}\n#include <color_fragment>`);
  };
  beds.customProgramCacheKey = () => "cave-wall";
  group.add(new THREE.Mesh(shell, beds), stones);
  // Columns and fangs of rough rock salt, near and far, so the hall has depth
  const fang = new THREE.CylinderGeometry(0.12, 1, 1, 14, 22);
  const points = fang.attributes.position;
  for (let index = 0; index < points.count; index += 1) {
    const [x, y, z] = [points.getX(index), points.getY(index) + 0.5, points.getZ(index)];
    const around = Math.atan2(z, x);
    const knob = 1 + Math.sin(y * 23 + Math.sin(around * 3) * 2) * 0.16 + Math.sin(around * 5 + y * 9) * 0.2 + (hash(index * 3.1) - 0.5) * 0.22;
    points.setXYZ(index, x * knob, y, z * knob);
  }
  fang.computeVertexNormals();
  const fangs = new THREE.InstancedMesh(fang, buildSaltMaterial(0xb07468, {flatShading: true}), 110);
  const stand = new THREE.Object3D();
  for (let number = 0; number < 110; number += 1) {
    const angle = random() * Math.PI * 2;
    const away = 52 + random() * 80;
    const roof = 0.62 * Math.sqrt(Math.max(0, 150 * 150 - away * away));
    const down = number % 2 === 1;
    const long = down ? 10 + random() * 30 : 6 + random() ** 2 * 38;
    stand.position.set(Math.sin(angle) * away, down ? roof + 3 : -1, Math.cos(angle) * away);
    stand.rotation.set(down ? Math.PI : (random() - 0.5) * 0.2, random() * 6, (random() - 0.5) * 0.2);
    stand.scale.set(2 + long * 0.16, long, 2 + long * 0.16);
    stand.updateMatrix();
    fangs.setMatrixAt(number, stand.matrix);
  }
  group.add(fangs);
  const gem = mergeGeometries([new THREE.CylinderGeometry(0.42, 0.34, 3.4, 6).translate(0, -1.7, 0).toNonIndexed(), new THREE.ConeGeometry(0.42, 1.0, 6).rotateX(Math.PI).translate(0, -3.9, 0).toNonIndexed()]);
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.22, metalness: 0.35,flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.3, transparent: true, opacity: 0.62, depthWrite: false});
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float facing = abs(dot(normalize(vViewPosition), normal));
      totalEmissiveRadiance *= vColor.rgb * (0.25 + pow(facing, 6.0) * 2.0 + pow(1.0 - facing, 2.0) * 2.6);`);
  };
  const COUNT = 1100;
  const gems = new THREE.InstancedMesh(gem, material, COUNT);
  const cords = [];
  const spot = new THREE.Object3D();
  const colour = new THREE.Color();
  let number = 0;
  while (number < COUNT) {
    const angle = random() * Math.PI * 2;
    const away = 22 + random() ** 0.8 * 100;
    const [x, z] = [Math.sin(angle) * away, Math.cos(angle) * away];
    const roof = 0.62 * Math.sqrt(Math.max(0, 150 * 150 - away * away));
    const hang = random() < 0.45 ? random() * roof * 0.62 : 0;
    const hue = [0xffb36a, 0xb48cff, 0x7fe8dc, 0xff8f9e][Math.floor(random() * 4)];
    if (hang > 4) cords.push(x, roof, z, x, roof - hang, z);
    for (let piece = 0; piece < 7 && number < COUNT; piece += 1, number += 1) {
      const size = 0.6 + random() ** 2 * (hang ? 1.9 : 4.6);
      spot.position.set(x + (random() - 0.5) * 5, roof - hang - random() * 2, z + (random() - 0.5) * 5);
      spot.rotation.set((random() - 0.5) * 0.9, random() * 6, (random() - 0.5) * 0.9);
      spot.scale.set(size, size * (0.8 + random()), size);
      spot.updateMatrix();
      gems.setMatrixAt(number, spot.matrix);
      gems.setColorAt(number, colour.set(hue).multiplyScalar(0.6 + random() * 0.5));
    }
  }
  const lines = new THREE.BufferGeometry();
  lines.setAttribute("position", new THREE.Float32BufferAttribute(cords, 3));
  group.add(gems, new THREE.LineSegments(lines, new THREE.LineBasicMaterial({color: 0xd8b8a8, transparent: true, opacity: 0.55})));
  return {group, show: (beat) => { material.emissiveIntensity = 0.16 + beat * 0.3; }};
}

// The moon folded from paper: a ring of sharp pleats round a hole, hanging on a thread
export function buildMoon() {
  const group = new THREE.Group();
  const corners = [];
  const shades = [];
  // A paper flower of folded petals round a light: each petal is two halves about a crease, pale at the heart where the light
  // comes through, amber at the tip, and one half darker than the other so the fold shows
  const petal = (angle, long, wide, lift, back) => {
    const way = V(Math.cos(angle), Math.sin(angle), 0);
    const side = V(-way.y, way.x, 0);
    const spot = (out, aside, up) => way.clone().multiplyScalar(out).addScaledVector(side, aside).setZ(up);
    const heart = spot(1.2, 0, back);
    const middle = spot(long * 0.55, 0, back + lift * 0.3);
    const tip = spot(long, 0, back + lift);
    for (const [turn, tone] of [[1, 1], [-1, 0.62]]) {
      // a rounded outline: low on the side, the widest part, the shoulder below the tip
      const low = spot(long * 0.36, turn * wide * 0.7, back + lift * 0.2 + wide * 0.35);
      const edge = spot(long * 0.66, turn * wide, back + lift * 0.45 + wide * 0.55);
      const shoulder = spot(long * 0.9, turn * wide * 0.62, back + lift * 0.8 + wide * 0.3);
      for (const face of [[heart, low, middle], [middle, low, edge], [middle, edge, shoulder], [middle, shoulder, tip]]) {
        for (const point of face) {
          corners.push(point.x, point.y, point.z);
          const out = clamp(Math.hypot(point.x, point.y) / long);
          shades.push(tone * mix(1.25, 0.92, out), tone * mix(1.15, 0.55, out), tone * mix(0.85, 0.3, out));
        }
      }
    }
  };
  for (let number = 0; number < 8; number += 1) petal(number / 8 * Math.PI * 2, 12, 5.2, 2.6, -0.8);
  for (let number = 0; number < 7; number += 1) petal((number + 0.4) / 7 * Math.PI * 2, 8.6, 3.9, 4.6, 0.1);
  for (let number = 0; number < 5; number += 1) petal((number + 0.2) / 5 * Math.PI * 2, 5.2, 2.5, 4.4, 0.9);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  shape.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  group.add(new THREE.Mesh(shape, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide, fog: false})));
  const heart = new THREE.Mesh(new THREE.SphereGeometry(1.8, 24, 16), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 2.1, 1.5), fog: false}));
  heart.position.z = 1.4;
  group.add(heart);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(26, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying float vOut; void main() { vOut = length(position.xy) / 26.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying float vOut; void main() { gl_FragColor = vec4(vec3(1.0, 0.75, 0.45) * pow(max(1.0 - vOut, 0.0), 2.5) * 0.45, 1.0); }",
  }));
  halo.position.z = -2;
  group.add(halo);
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 400, 6).translate(0, 211, 0), new THREE.MeshBasicMaterial({color: 0xf0e0d0}));
  group.add(thread);
  return group;
}

// The guests. Each is a true later copy of its own motion, three times, smaller, paler and of another colour; the last falls
// to grains. Each crosses close before the eye: the caller says where the eye's ground is
export function buildGuests(random) {
  const group = new THREE.Group();
  const COPIES = 3;
  // A bird of salt grains: body, tail and two long wings, each grain keeping its place as the wing beats
  const PER = 5200;
  const birdGrains = Array.from({length: PER}, (_, number) => {
    const share = random();
    if (share < 0.66) {
      const side = random() < 0.5 ? -1 : 1;
      const out = random() ** 0.8;
      // a long broad wing, swept back, its trailing edge and tip parted into feathers
      const chord = (1 - out ** 2 * 0.8) * 1.7;
      const along = random() * (out > 0.45 ? 0.75 + 0.25 * Math.abs(Math.sin(out * 34)) : 1);
      return {wing: side, out, x: side * (0.22 + out * 3.6), z: 0.55 - along * chord - out * out * 1.5, y: 0, tone: along > 0.7 || out > 0.8 ? 0.55 : 1};
    }
    const [a, b, c] = [random() * 6.283, Math.acos(random() * 2 - 1), Math.cbrt(random())];
    if (share < 0.9) return {wing: 0, x: Math.sin(b) * Math.cos(a) * 0.34 * c, y: Math.sin(b) * Math.sin(a) * 0.34 * c, z: Math.cos(b) * 1.15 * c, tone: 1};
    if (number % 5 === 0) return {wing: 0, x: Math.sin(b) * Math.cos(a) * 0.23, y: 0.14 + Math.sin(b) * Math.sin(a) * 0.23, z: 1.3 + Math.cos(b) * 0.28, tone: 1};
    const back = random();
    return {wing: 0, x: (random() - 0.5) * back * 1.2, y: 0, z: -1.0 - back * 1.3, tone: 0.7};
  });
  const birds = buildDust(PER * (COPIES + 1), {size: 0.11, glow: false});
  group.add(birds);
  const colour = new THREE.Color();
  // The bird flies from left to right past the eye, its head always leading; `since` is the seconds since the view began
  const birdAt = (since, t) => V(-9 + since * 4.6, 12.6 + Math.sin(t * 1.3) * 0.9, 24 - since * 0.5);
  function showBird(t, echo, since) {
    for (let copy = 0; copy <= COPIES; copy += 1) {
      const then = t - copy * echo;
      const at = birdAt(since - copy * echo * 2.6, then);
      const way = birdAt(since - copy * echo * 2.6 + 0.1, then + 0.1).sub(at).normalize();
      const level = V(way.z, 0, -way.x).normalize();
      const over = way.clone().cross(level).normalize();
      // it flies banked, so the eye sees the whole spread of its wings
      const right = level.clone().multiplyScalar(Math.cos(1.0)).addScaledVector(over, Math.sin(1.0));
      const up = over.clone().multiplyScalar(Math.cos(1.0)).addScaledVector(level, -Math.sin(1.0));
      const flap = Math.sin(then * 6.5);
      const scale = 1.9 * (1 - copy * 0.12);
      const loose = copy === COPIES ? 0.7 : 0;
      birdGrains.forEach((one, index) => {
        let [x, y, z] = [one.x, one.y, one.z];
        if (one.wing) y = Math.sin(flap * 0.75 * (0.45 + one.out)) * one.out * 2.3;
        if (loose) { x += (hash(index) - 0.5) * loose; y += (hash(index + 0.3) - 0.5) * loose - loose * 0.3; z += (hash(index + 0.7) - 0.5) * loose; }
        const spot = at.clone().addScaledVector(right, x * scale).addScaledVector(up, y * scale).addScaledVector(way, z * scale);
        colour.set(ECHO_HUES[copy % ECHO_HUES.length]);
        const keep = copy === 0 || index % 8 >= copy;
        birds.put(copy * PER + index, spot.x, spot.y, spot.z, keep ? scale : 0, colour, one.tone * (1 - copy * 0.1));
      });
    }
    birds.finish();
  }
  // A paper boat as a child folds it: two long sides that end in raised points, a flat keel and a tall folded peak amidships
  const hull = (() => {
    const P = (x, y, z) => [x, y, z];
    const bow = P(0, 2.0, 3.6), stern = P(0, 2.0, -3.6), fore = P(0, 0, 1.9), aft = P(0, 0, -1.9), peak = P(0, 3.9, 0);
    const list = [];
    for (const side of [-1, 1]) {
      const rim = P(side * 1.15, 1.25, 0);
      list.push(bow, fore, rim, fore, aft, rim, aft, stern, rim);
      list.push(P(side * 0.55, 1.1, 1.9), P(side * 0.55, 1.1, -1.9), peak);
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.Float32BufferAttribute(list.flat(), 3));
    shape.computeVertexNormals();
    // where in its own fold each corner lies, so the shader can draw the creases
    shape.setAttribute("aFold", new THREE.Float32BufferAttribute(list.flatMap((_, index) => [index % 3 === 0 ? 1 : 0, index % 3 === 1 ? 1 : 0, index % 3 === 2 ? 1 : 0]), 3));
    return shape;
  })();
  // warm paper: each fold has its own tone, the light comes a little through it, fibres and creases show
  const paperMaterial = (tone, alpha, echo) => new THREE.ShaderMaterial({
    uniforms: {tone: {value: tone}, alpha: {value: alpha}, echo: {value: echo}}, transparent: true, side: THREE.DoubleSide, depthWrite: echo === 0,
    vertexShader: `attribute vec3 aFold; varying vec3 vFold, vAt, vWorld;
      void main() { vFold = aFold; vAt = position; vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }`,
    fragmentShader: `uniform vec3 tone; uniform float alpha, echo; varying vec3 vFold, vAt, vWorld; ${NOISE_GLSL}
      void main() {
        vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        float lit = abs(dot(normal, normalize(vec3(-0.4, 0.75, 0.55))));
        vec3 warm = mix(vec3(0.66, 0.36, 0.2), vec3(1.0, 0.9, 0.72), pow(lit, 1.3));
        float through = smoothstep(0.0, 3.9, vAt.y);                          // thinner and brighter toward the top
        warm += vec3(0.32, 0.17, 0.05) * through * (1.0 - lit);
        vec2 q = vec2(vAt.z + vAt.x, vAt.y);
        warm *= 0.9 + fbm(q * vec2(9.0, 2.5)) * 0.16 + grain(q * 26.0) * 0.06;
        float near = min(vFold.x, min(vFold.y, vFold.z));
        float crease = 1.0 - smoothstep(0.0, 0.035, near);
        float beside = smoothstep(0.02, 0.05, near) * (1.0 - smoothstep(0.05, 0.14, near));
        warm = warm * (1.0 - crease * 0.3) + vec3(0.14, 0.1, 0.06) * beside;
        warm = mix(warm, tone, echo);
        gl_FragColor = vec4(warm, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // A jellyfish of light: a bell that pumps, with a frilled lip and long waving threads
  const bell = new THREE.SphereGeometry(2.4, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const threads = (() => {
    const list = [];
    for (let arm = 0; arm < 22; arm += 1) {
      const angle = arm / 22 * Math.PI * 2;
      const radius = arm % 3 ? 2.1 : 0.8;
      for (let piece = 0; piece < 18; piece += 1) for (const end of [0, 1]) list.push(Math.cos(angle) * radius, -(piece + end) * (arm % 3 ? 0.34 : 0.48), Math.sin(angle) * radius);
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    return shape;
  })();
  const jellyMaterial = (tone, much, time) => new THREE.ShaderMaterial({
    uniforms: {tone: {value: tone}, much: {value: much}, now: {value: time}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform float now; varying float vRim; varying vec3 vAt;
      void main() {
        vec3 at = position; vAt = position;
        float pump = sin(now * 3.0);
        if (position.y > -0.45) { at.xz *= 1.0 - pump * 0.13 * smoothstep(1.8, -0.3, position.y); at.y *= 1.0 + pump * 0.16; }
        at.x += sin(position.y * 1.4 + now * 3.0 + position.z) * 0.35 * smoothstep(0.0, -4.0, position.y);
        at.z += sin(position.y * 1.2 + now * 2.4 + position.x) * 0.35 * smoothstep(0.0, -4.0, position.y);
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        vRim = 1.0 - abs(dot(normalize(normalMatrix * normalize(position)), normalize(-seen.xyz)));
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 tone; uniform float much; varying float vRim; varying vec3 vAt;
      void main() {
        float ribs = pow(abs(sin(atan(vAt.z, vAt.x) * 11.0)), 12.0) * step(-0.4, vAt.y);
        float body = vAt.y > -0.45 ? 0.03 + pow(vRim, 3.0) * 0.75 + ribs * 0.5 + smoothstep(0.02, -0.3, vAt.y) * 0.4 : 0.75 + vAt.y * 0.05;
        gl_FragColor = vec4(tone * body * much, 1.0);
      }`,
  });
  const boats = [];
  const jellies = [];
  for (let copy = 0; copy <= COPIES; copy += 1) {
    const tone = new THREE.Color(ECHO_HUES[copy % ECHO_HUES.length]);
    const boat = new THREE.Mesh(hull, paperMaterial(tone, [1, 0.6, 0.4, 0.26][copy], copy ? 0.75 : 0));
    const jelly = new THREE.Group();
    const skin = jellyMaterial(new THREE.Color(ECHO_HUES[(copy + 1) % ECHO_HUES.length]), 0.52 - copy * 0.12, 0);
    jelly.add(new THREE.Mesh(bell, skin), new THREE.LineSegments(threads, skin));
    jelly.userData.skin = skin;
    group.add(boat, jelly);
    boats.push(boat);
    jellies.push(jelly);
  }
  // `name`: "bird", "boat", "jelly" or ""; `since`: the seconds since the view began
  function show(name, t, echo, since) {
    birds.visible = name === "bird";
    if (birds.visible) showBird(t, echo, since);
    boats.forEach((boat, copy) => {
      boat.visible = name === "boat";
      const then = t - copy * echo;
      const at = since - copy * echo * 3.4;
      boat.position.set(-7 + at * 3.1, 0.15 + Math.sin(then * 2.2) * 0.25 + copy * 0.15, 27 - copy * 1.4);
      boat.rotation.set(Math.sin(then * 2.2 + 1) * 0.08, Math.PI / 2 - 0.25, Math.sin(then * 1.7) * 0.12);
      boat.scale.setScalar(1.75 * (1 - copy * 0.1));
    });
    jellies.forEach((jelly, copy) => {
      jelly.visible = name === "jelly";
      const then = t - copy * echo;
      const at = since - copy * echo;
      jelly.position.set(-3 + at * 1.1 - copy * 2.6, 13 + at * 0.9 + Math.sin(then * 3) * 0.6 - copy * 1.2, 20 - copy * 2.5);
      jelly.rotation.z = -0.25 + Math.sin(then * 0.7) * 0.15;
      jelly.scale.setScalar(2.5 * (1 - copy * 0.13));
      jelly.userData.skin.uniforms.now.value = then;
    });
  }
  // The footprints that appear one by one, as [x, z, turn, how clear], walking across the flat
  const STEP = 0.36;
  const stepAt = (number) => {
    const side = number % 2 ? 1 : -1;
    return [-14 + number * 2.7 + side * 0.5, 32 - number * 0.9 + side * 1.5, -1.25 + side * 0.1];
  };
  function steps(age) {
    return Array.from({length: 14}, (_, number) => {
      const born = number * STEP - 2.0;
      return [...stepAt(number), age > born ? Math.min(1, (age - born) * 6) * (1 - 0.35 * smooth(3, 8, age - born)) : 0];
    });
  }
  return {group, show, steps, birds, boats, jellies};
}
