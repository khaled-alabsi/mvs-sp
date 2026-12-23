// The sea from the storm above to the floor: the water's colour round the camera, the surface seen from below, rays of light, drifting flakes,
// a canyon wall with wrecks, drowned stone and weed, the floor with black smoking vents and giant ribs, and the calm sea at dawn.
// Heights: the surface is at 0, the floor at FLOOR.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeGeometries, mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {fbm, loft, noise, paintGrime, paintTexture, readKeys, softDot} from "./abyss-common.js";
import {clamp, mix, smooth} from "./song.js";

export const FLOOR = -282;

// By depth: straight up, level, straight down, the light from above, the rim light, how thick the water is
const ZONES = [
  [0, 0x6fa8b4, 0x1b4a5c, 0x061a26, 0xbfe4ff, 0x59d0ff, 0.016],
  [-35, 0x7fe0c8, 0x14707e, 0x06293c, 0xc8fff0, 0x3fe0c0, 0.0145],
  [-70, 0x52b8a0, 0x0f5560, 0x052030, 0xaaf0d8, 0xffb45a, 0.0145],
  [-110, 0x5ea050, 0x14432c, 0x061712, 0xc8f0a0, 0x6dffa0, 0.0165],
  [-150, 0x33667a, 0x102a4a, 0x07091a, 0x80b8e0, 0xb060ff, 0.0165],
  [-190, 0x32206a, 0x130e38, 0x080518, 0x8a78ff, 0xff50c8, 0.0155],
  [-235, 0x24104a, 0x1c0a26, 0x2a0b10, 0x9a68e0, 0x40e0ff, 0.0155],
  [-282, 0x201040, 0x32101a, 0x7a2406, 0xb08ae8, 0xff5a18, 0.0145],
];
const colourAt = (y, column, into) => {
  const depth = -y;
  let place = 1;
  while (place < ZONES.length - 1 && -ZONES[place][0] < depth) place += 1;
  const [low, high] = [ZONES[place - 1], ZONES[place]];
  const share = clamp((depth + low[0]) / (low[0] - high[0]));
  return into.set(low[column]).lerp(new THREE.Color(high[column]), share);
};
export function zoneAt(y, into) {
  colourAt(y, 1, into.top);
  colourAt(y, 2, into.mid);
  colourAt(y, 3, into.bottom);
  colourAt(y, 4, into.light);
  colourAt(y, 5, into.rim);
  into.density = readKeys([...ZONES].reverse().map((zone) => [zone[0], zone[6]]), y);
  return into;
}
export const newZone = () => ({top: new THREE.Color(), mid: new THREE.Color(), bottom: new THREE.Color(), light: new THREE.Color(), rim: new THREE.Color(), density: 0.015});

const NOISE_GLSL = `float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1.0, 0.0)), f.x), mix(chance(i + vec2(0.0, 1.0)), chance(i + vec2(1.0, 1.0)), f.x), f.y); }
  float layers(vec2 p) { return soft(p) * 0.55 + soft(p * 2.07) * 0.3 + soft(p * 4.11) * 0.15; }`;

const VIEW_VERTEX = `varying vec3 vWorld; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }`;

// The water all round: a dome that stays at the camera
function buildWater() {
  const material = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {top: {value: new THREE.Color()}, mid: {value: new THREE.Color()}, bottom: {value: new THREE.Color()}, now: {value: 0}, shine: {value: 1}},
    vertexShader: VIEW_VERTEX,
    fragmentShader: `uniform vec3 top, mid, bottom; uniform float now, shine; varying vec3 vWorld; ${NOISE_GLSL}
      void main() {
        vec3 way = normalize(vWorld - cameraPosition);
        float up = way.y;
        vec3 colour = up > 0.0 ? mix(mid, top, pow(clamp(up, 0.0, 1.0), 1.25)) : mix(mid, bottom, pow(clamp(-up, 0.0, 1.0), 0.7));
        vec2 round_ = vec2(atan(way.z, way.x) * 3.0, way.y * 2.2);
        float murk = layers(round_ * 1.4 + vec2(now * 0.02, now * 0.013));
        colour *= 0.8 + murk * 0.42;
        float rays = pow(soft(vec2(atan(way.z, way.x) * 9.0 + up * 1.5, now * 0.23)), 3.0) * smoothstep(-0.25, 0.9, up);
        colour += top * rays * 0.55 * shine;
        colour += top * pow(clamp(up, 0.0, 1.0), 6.0) * 0.7 * shine;
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 40, 24), material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

// The surface from below: waves that bend the light, a bright round window straight up, and lightning seen through it
function buildSurface(random) {
  const bolts = paintTexture(1024, 1024, (pen, w, h) => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = "#fff";
    pen.lineCap = "round";
    const walk = (x, y, turn, steps, wide) => {
      for (let step = 0; step < steps; step += 1) {
        turn += (random() - 0.5) * 1.1;
        const [nextX, nextY] = [x + Math.cos(turn) * 22, y + Math.sin(turn) * 22];
        pen.lineWidth = wide * (1 - step / steps) + 0.6;
        pen.shadowColor = "#fff";
        pen.shadowBlur = wide * 3;
        pen.beginPath(); pen.moveTo(x, y); pen.lineTo(nextX, nextY); pen.stroke();
        [x, y] = [nextX, nextY];
        if (random() < 0.14) walk(x, y, turn + (random() < 0.5 ? 0.9 : -0.9), Math.floor(steps * 0.45), wide * 0.55);
      }
    };
    for (let number = 0; number < 5; number += 1) walk(w * (0.3 + random() * 0.4), h * (0.3 + random() * 0.4), number * 1.3 + random(), 28, 7);
  }, {isColour: false});
  const material = new THREE.ShaderMaterial({side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: {now: {value: 0}, storm: {value: 1}, flash: {value: 0}, turn: {value: 0}, shift: {value: new THREE.Vector2()}, sky: {value: new THREE.Color()}, deep: {value: new THREE.Color()},
               bolts: {value: bolts}, density: {value: 0.015}},
    vertexShader: VIEW_VERTEX,
    fragmentShader: `uniform float now, storm, flash, turn, density; uniform vec2 shift; uniform vec3 sky, deep; uniform sampler2D bolts; varying vec3 vWorld; ${NOISE_GLSL}
      // Sharp crested swells running their own ways, with small chop on them; gives the height and its slope
      vec3 swell(vec2 p) {
        vec3 sum = vec3(0.0);
        float turn_ = 0.3, long_ = 17.0, high = 0.85;
        for (int number = 0; number < 7; number++) {
          vec2 way_ = vec2(cos(turn_), sin(turn_));
          float phase = dot(p + vec2(soft(p * 0.09 + float(number)), soft(p * 0.09 - float(number))) * 4.0, way_) * 6.283 / long_ + now * (1.0 + 4.0 / sqrt(long_));
          float crest = exp(sin(phase) - 1.0);
          sum += vec3(crest * high, way_ * crest * cos(phase) * high * 6.283 / long_);
          turn_ += 2.4; long_ *= 0.7; high *= 0.68;
        }
        return sum;
      }
      void main() {
        vec3 away = vWorld - cameraPosition;
        float far = length(away);
        vec3 way = away / max(far, 0.001);
        vec2 p = vWorld.xz;
        vec3 sea_ = swell(p);
        float here = sea_.x;
        vec2 slope = sea_.yz * (0.8 + storm * 1.1) * smoothstep(120.0, 20.0, far);
        vec3 normal = normalize(vec3(slope.x, 1.0, slope.y));
        // Straight up the sky is seen through the surface; flat along it the water mirrors the deep
        float facing = clamp(dot(way, normal), 0.0, 1.0);
        float window = smoothstep(0.6, 0.86, facing);
        float rim_ = smoothstep(0.55, 0.68, facing) * smoothstep(0.84, 0.68, facing);
        float glint = pow(clamp(dot(refract(way, -normal, 1.0), normalize(vec3(-0.3, 1.0, -0.35))), 0.0, 1.0), 24.0);
        vec3 colour = mix(deep * (0.55 + here * 0.3), sky * (0.5 + (normal.x * 0.9 + normal.z * 0.6) + here * 0.12), window);
        colour += sky * (rim_ * 0.45 + glint * 0.5);
        float ripple = rim_;
        float c = cos(turn), s = sin(turn);
        vec2 q = mat2(c, -s, s, c) * ((p + slope * 14.0 - shift) * 0.0105) + 0.5;
        float bolt = texture2D(bolts, q).r * step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
        colour += vec3(0.75, 0.85, 1.0) * flash * (bolt * 2.6 + window * 0.45 + 0.08 + ripple * 0.5);
        float haze = 1.0 - exp(-pow(far * density * 0.9, 2.0));
        gl_FragColor = vec4(colour, 1.0 - haze);
      }`});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(Math.PI / 2), material);
  mesh.frustumCulled = false;
  return mesh;
}

// Shafts of light that hang from the surface and sway
function buildRays(random) {
  const count = 60;
  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0);
  const own = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) own.set([random() * 6.28, random(), random()], index * 3);
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(own, 3));
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {now: {value: 0}, shine: {value: 1}, colour: {value: new THREE.Color()}},
    vertexShader: `attribute vec3 aOwn; uniform float now; varying vec2 vUv; varying float vOwn, vNear;
      void main() {
        vUv = uv; vOwn = aOwn.x;
        vec3 foot = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float wide = length(instanceMatrix[0].xyz), tall = length(instanceMatrix[1].xyz);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - foot) + 0.0001);
        vec3 place = foot + side * position.x * wide * (1.0 - position.y * 0.8) + vec3(sin(now * 0.3 + aOwn.x) * 3.0 - position.y * -9.0, position.y * tall, 0.0);
        vec4 seen = viewMatrix * vec4(place, 1.0);
        vNear = smoothstep(4.0, 22.0, -seen.z);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float now, shine; uniform vec3 colour; varying vec2 vUv; varying float vOwn, vNear;
      void main() {
        float across = pow(clamp(1.0 - abs(vUv.x - 0.5) * 2.0, 0.0, 1.0), 2.0);
        float along = smoothstep(0.0, 0.7, vUv.y);
        float live = 0.55 + 0.45 * sin(now * (0.7 + fract(vOwn * 3.1)) + vOwn * 9.0 + vUv.x * 4.0);
        gl_FragColor = vec4(colour * across * along * live * shine * vNear * 0.17, 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const stand = new THREE.Object3D();
  for (let index = 0; index < count; index += 1) {
    const [round, far] = [random() * Math.PI * 2, 8 + random() * 48];
    stand.position.set(Math.cos(round) * far, 1, Math.sin(round) * far);
    stand.scale.set(2 + random() * 5, 45 + random() * 45, 1);
    stand.updateMatrix();
    mesh.setMatrixAt(index, stand.matrix);
  }
  mesh.frustumCulled = false;
  return mesh;
}

// Flakes in a box that travels with the camera
function buildSnow(count, random, {size, spread}) {
  const spots = new Float32Array(count * 3);
  for (let index = 0; index < count * 3; index += 1) spots[index] = random() * spread;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {now: {value: 0}, colour: {value: new THREE.Color()}, tall: {value: 1080}, size: {value: size}, spread: {value: spread}, stretch: {value: 0}},
    vertexShader: `uniform float now, tall, size, spread; varying float vShine;
      void main() {
        vec3 drift = vec3(sin(now * 0.17 + position.y) * 1.2 + now * 0.25, now * 0.12 + sin(now * 0.3 + position.x) * 0.5, cos(now * 0.13 + position.x) * 1.2);
        vec3 place = mod(position + drift - cameraPosition + spread * 0.5, spread) - spread * 0.5 + cameraPosition;
        vec4 seen = viewMatrix * vec4(place, 1.0);
        float far = -seen.z;
        vShine = smoothstep(spread * 0.5, spread * 0.2, far) * smoothstep(0.6, 3.5, far) * (0.35 + 0.65 * fract(position.x * 7.31)) * (step(place.y, -0.3));
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(size * tall * (0.4 + fract(position.z * 3.7)) / max(far, 0.1), 1.0, tall * 0.012);
      }`,
    fragmentShader: `uniform vec3 colour; varying float vShine;
      void main() { float dot_ = smoothstep(1.0, 0.15, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(colour * vShine * dot_, 1.0); }`});
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

// Far things take the colour the water has in that direction, so no far rock stands out as a flat shape
const water3 = {waterTop: {value: new THREE.Color()}, waterMid: {value: new THREE.Color()}, waterBottom: {value: new THREE.Color()}};
function sinkInWater(shader) {
  Object.assign(shader.uniforms, water3);
  shader.fragmentShader = "uniform vec3 waterTop, waterMid, waterBottom;\n" + shader.fragmentShader.replace("#include <fog_fragment>", `
    float up = normalize((vec4(-vViewPosition, 0.0) * viewMatrix).xyz).y;
    vec3 murk = up > 0.0 ? mix(waterMid, waterTop, pow(clamp(up, 0.0, 1.0), 1.25)) : mix(waterMid, waterBottom, pow(clamp(-up, 0.0, 1.0), 0.7));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, murk, 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth));`);
}

// The water's light catches every edge, so wrecks, rocks and towers read as shapes in the murk. A fine grain of pits and growth, fixed
// in the world, keeps a surface from looking flat close to the lens
export const edgeColour = {value: new THREE.Color()};
export function lightEdges(material, strength, grain = 1) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.edgeColour = edgeColour;
    sinkInWater(shader);
    shader.vertexShader = "varying vec3 vRough;\n" + shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      vec4 rough_ = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        rough_ = instanceMatrix * rough_;
      #endif
      vRough = (modelMatrix * rough_).xyz;`);
    shader.fragmentShader = "uniform vec3 edgeColour; varying vec3 vRough;\nfloat pit(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float n = dot(i, vec3(1.0, 57.0, 113.0)); vec4 a = fract(sin(vec4(n, n + 1.0, n + 57.0, n + 58.0)) * 43758.5453), b = fract(sin(vec4(n + 113.0, n + 114.0, n + 170.0, n + 171.0)) * 43758.5453); vec4 m = mix(a, b, f.z); vec2 k = mix(m.xz, m.yw, f.x); return mix(k.x, k.y, f.y); }\n"
      + shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
        float coarse = pit(vRough * 1.7), fine = pit(vRough * 6.5), dust = pit(vRough * 19.0);
        diffuseColor.rgb *= mix(1.0, 0.35 + coarse * 0.55 + fine * 0.5 + dust * 0.35, ${grain.toFixed(2)});
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.7, 0.75, 0.95), smoothstep(0.62, 0.8, pit(vRough * 0.9 + 17.0)) * ${grain.toFixed(2)});`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float grazing = pow(clamp(1.0 - abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += edgeColour * grazing * ${strength.toFixed(2)};
        totalEmissiveRadiance += edgeColour * smoothstep(0.86, 0.95, pit(vRough * 8.0 + 5.0)) * 0.12 * ${grain.toFixed(2)};`);
  };
  material.customProgramCacheKey = () => "edge" + strength + "," + grain;
  return material;
}

// Coral and small growth on the shelves: branching fans and knobbed clumps in warm and cold colours
function buildCoral(spotList, random) {
  const branches = [];
  const grow = (from, way, long, wide, depth) => {
    const to = from.clone().addScaledVector(way, long);
    const bend = from.clone().lerp(to, 0.5).add(new THREE.Vector3((random() - 0.5) * long * 0.4, 0, (random() - 0.5) * long * 0.4));
    branches.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, bend, to), 6, wide, 6));
    branches.push(new THREE.SphereGeometry(wide * 1.5, 8, 6).translate(to.x, to.y, to.z));
    if (depth <= 0) return;
    for (let number = 0; number < 2 + (random() < 0.4 ? 1 : 0); number += 1) {
      const next = way.clone().add(new THREE.Vector3((random() - 0.5) * 1.5, random() * 0.5, (random() - 0.5) * 1.5)).normalize();
      grow(to, next, long * 0.74, wide * 0.68, depth - 1);
    }
  };
  grow(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 0.45, 0.085, 3);
  const fan = mergeGeometries(branches);
  const knob = mergeGeometries(Array.from({length: 26}, () => {
    const [round, up] = [random() * 6.28, random()];
    const flat = Math.sqrt(1 - up * up);
    return new THREE.IcosahedronGeometry(0.1 + random() * 0.14, 2).translate(Math.cos(round) * flat * 0.42, up * 0.42, Math.sin(round) * flat * 0.42);
  }));
  const colours = [0xd8583a, 0xe0a040, 0x8a50c0, 0x30a89a, 0xc84878];
  const group = new THREE.Group();
  [fan, knob].forEach((shape, kind) => {
    const mesh = new THREE.InstancedMesh(shape, lightEdges(new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.6, emissive: 0x100806}), 0.5, 0.8), Math.floor(spotList.length / 2));
    const stand = new THREE.Object3D();
    for (let index = 0; index < mesh.count; index += 1) {
      const [x, y, z] = spotList[index * 2 + kind];
      stand.position.set(x, y, z);
      stand.rotation.set((random() - 0.5) * 0.4, random() * 6.28, (random() - 0.5) * 0.4);
      stand.scale.setScalar(0.5 + random() * random() * 2.2);
      stand.updateMatrix();
      mesh.setMatrixAt(index, stand.matrix);
      mesh.setColorAt(index, new THREE.Color(colours[Math.floor(random() * colours.length)]));
    }
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  return group;
}

// A rock of lumps: no two sides the same
export function rockShape(seed, detail = 4) {
  const geometry = mergeVertices(new THREE.IcosahedronGeometry(1, detail * 4).deleteAttribute("normal"), 1e-4);
  const spots = geometry.attributes.position;
  const spot = new THREE.Vector3();
  for (let index = 0; index < spots.count; index += 1) {
    spot.fromBufferAttribute(spots, index);
    const lump = 0.62 + fbm(spot.x * 1.7 + seed, spot.y * 2.3, spot.z * 1.7) * 0.85 - Math.abs(noise(spot.x * 4 + seed, spot.y * 4, spot.z * 4) - 0.5) * 0.3
      - Math.abs(fbm(spot.x * 7, spot.y * 7 + seed, spot.z * 7) - 0.5) * 0.3;
    spots.setXYZ(index, spot.x * lump, Math.round(spot.y * lump * 5) / 5 * 0.6 + spot.y * lump * 0.4, spot.z * lump);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function scatter(parent, geometry, material, count, placeAt) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const stand = new THREE.Object3D();
  for (let index = 0; index < count; index += 1) {
    stand.rotation.set(0, 0, 0);
    stand.scale.set(1, 1, 1);
    placeAt(stand, index);
    stand.updateMatrix();
    mesh.setMatrixAt(index, stand.matrix);
  }
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

// Weed that sways: ribbons standing on their places
function buildWeed(spotList, random) {
  const geometry = new THREE.PlaneGeometry(0.5, 1, 6, 30).translate(0, 0.5, 0);
  const leaf = paintTexture(64, 512, (pen, w, h) => {          // a midrib, side veins and ragged spots
    paintGrime(pen, w, h, "#3c6a38", [["#14260f", 120, 4, 0.7], ["#8ab058", 90, 3, 0.6], ["#5a3a18", 40, 6, 0.6]], random);
    pen.strokeStyle = "#a8cc70";
    pen.lineWidth = 4;
    pen.beginPath(); pen.moveTo(w / 2, 0); pen.lineTo(w / 2, h); pen.stroke();
    pen.lineWidth = 1.5;
    for (let y = 0; y < h; y += 17) for (const x of [0, w]) { pen.beginPath(); pen.moveTo(w / 2, y + 22); pen.lineTo(x, y); pen.stroke(); }
  });
  const material = new THREE.MeshStandardMaterial({map: leaf, bumpMap: leaf, bumpScale: 4, roughness: 0.45, side: THREE.DoubleSide, emissive: 0x06160c});
  const clock = {value: 0};
  material.onBeforeCompile = (shader) => {
    shader.uniforms.now = clock;
    shader.vertexShader = "uniform float now;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      float own = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z;
      transformed.x *= (1.0 - position.y * 0.8) * (0.8 + 0.3 * abs(sin(position.y * 31.0 + own)));          // a frilled edge
      transformed.z += abs(position.x) * sin(position.y * 40.0 + own) * 0.5;
      transformed.x +=sin(position.y * 7.0 + now * 1.3 + own) * 0.22 * position.y + position.y * position.y * sin(now * 0.6 + own) * 0.5;
      transformed.z += cos(position.y * 5.0 + now + own * 2.0) * 0.2 * position.y;`);
  };
  const mesh = new THREE.InstancedMesh(geometry, material, spotList.length);
  const stand = new THREE.Object3D();
  spotList.forEach(([x, y, z, high], index) => {
    stand.position.set(x, y, z);
    stand.rotation.y = random() * 6.28;
    stand.scale.set(0.6 + random(), high, 0.6 + random());
    stand.updateMatrix();
    mesh.setMatrixAt(index, stand.matrix);
  });
  mesh.frustumCulled = false;
  mesh.clock = clock;
  return mesh;
}

// A wrecked wooden ship: keel, curved ribs, what is left of the planking, a leaning mast stump, windows that glow faintly
function buildWreck(parts, random) {
  const group = new THREE.Group();
  const [LONG, WIDE, HIGH] = [30, 6, 6.5];
  const wideAt = (u) => WIDE * Math.pow(Math.max(0, Math.sin(Math.PI * (0.06 + u * 0.82))), 0.6);
  const hullAt = (u, v, half) => {
    const wide = wideAt(u);
    return [half * wide * Math.sin(v * Math.PI / 2), HIGH * (1 - Math.cos(v * Math.PI / 2)) + (u - 0.5) ** 2 * 6 * v, (u - 0.5) * LONG];
  };
  const tube = (points, radius, material) => {
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((spot) => new THREE.Vector3(...spot))), 24, radius, 8), material);
    group.add(mesh);
    return mesh;
  };
  tube(Array.from({length: 9}, (_, i) => hullAt(i / 8, 0, 1)), 0.45, parts.wood);
  for (let rib = 0; rib <= 16; rib += 1) {
    for (const half of [-1, 1]) {
      const top = Math.min(0.55 + random() * 0.55, rib > 8 ? 0.96 : 1.1);          // at the stern none sticks up through the rail, which would read as a cross
      tube(Array.from({length: 7}, (_, i) => hullAt(rib / 16, Math.min(1.08, i / 6 * top), half)), 0.2, parts.wood);
    }
  }
  for (const half of [-1, 1]) {
    for (let strake = 0; strake < 9; strake += 1) {
      let from = random() * 0.12;
      while (from < 0.92) {
        const to = Math.min(1, from + 0.14 + random() * 0.32);
        const [low, high] = [strake / 9 * 0.98, (strake + 0.86) / 9 * 0.98];
        if (random() < 0.8 - strake * 0.04) {
          const plank = loft((v, angle) => {
            const u = mix(from, to, v);
            const across = angle / (Math.PI * 2);
            const [x, y, z] = hullAt(u, mix(low, high, across) + (noise(u * 30, strake) - 0.5) * 0.025 * (across > 0.5 ? 1 : -1), half);
            return [x * 1.035, y - 0.03, z];
          }, 10, 2, {closed: false});
          group.add(new THREE.Mesh(plank, parts.plank));
        }
        from = to + random() * 0.14;
      }
    }
  }
  // Rails at the stern, a cabin with glowing windows, the bowsprit and a broken mast with its yard fallen along the deck
  for (const half of [-1, 1]) tube(Array.from({length: 8}, (_, i) => hullAt(i / 7 * 0.45 + 0.55, 1.06, half)), 0.16, parts.wood);
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(6, 3, 6, 2, 0.3), parts.plank);
  cabin.position.set(0, HIGH - 0.6, LONG * 0.33);
  cabin.rotation.z = 0.04;
  group.add(cabin);
  for (let number = 0; number < 4; number += 1) {
    for (const half of [-1, 1]) {
      const window_ = new THREE.Mesh(new THREE.CircleGeometry(0.34, 16), parts.window);
      window_.position.set(half * 3.02, HIGH - 0.4, LONG * 0.33 - 2.1 + number * 1.4);
      window_.rotation.y = half * Math.PI / 2;
      group.add(window_);
    }
  }
  tube([[0, HIGH - 0.5, -LONG * 0.42], [0, HIGH + 2.6, -LONG * 0.62], [0, HIGH + 3.4, -LONG * 0.7]], 0.3, parts.wood);
  tube([[0, 1, -3], [0.6, 9, -2.6], [1.8, 15, -1.6]], 0.55, parts.wood);
  tube([[-3.6, HIGH - 0.2, -9], [-3.9, HIGH - 0.6, -2], [-3.2, HIGH - 0.3, 5]], 0.24, parts.wood);          // the fallen yard, along the deck: never across the mast
  return group;
}

// Drowned stone: a great coiled sea horse, broken columns and a great ram's horn of a shell
function buildStone(kind, parts, random) {
  const group = new THREE.Group();
  if (kind === "horse") {
    const line = new THREE.CatmullRomCurve3([[2.2, 1.6, 0], [0.8, 0.6, 0], [-0.6, 1.8, 0], [0.4, 3, 0], [1.4, 2.2, 0], [0.4, 1.6, 0], [-1.4, 0.4, 0], [-2.2, 2.6, 0], [-0.8, 5.2, 0], [0.4, 7.4, 0], [-0.4, 9.6, 0], [0.8, 11, 0], [2.6, 10.6, 0], [4.6, 9.4, 0]]
      .slice(3).map((spot) => new THREE.Vector3(...spot)), false, "centripetal");
    const at = new THREE.Vector3();
    const way = new THREE.Vector3();
    const body = loft((v, angle) => {
      line.getPointAt(v, at);
      line.getTangentAt(v, way);
      const radius = readKeys([[0, 0.15], [0.3, 0.8], [0.52, 1.35], [0.7, 0.7], [0.8, 0.95], [0.9, 0.6], [0.97, 0.3], [1, 0.34]], v) * (1 + Math.pow(Math.abs(Math.sin(v * 80)), 6) * 0.2) + (fbm(angle * 3, v * 40) - 0.5) * 0.18;
      return [at.x - way.y * Math.cos(angle) * radius, at.y + way.x * Math.cos(angle) * radius, Math.sin(angle) * radius * 0.7];
    }, 150, 28);
    group.add(new THREE.Mesh(body, parts.stone));
    scatter(group, new THREE.ConeGeometry(0.22, 1.1, 8), parts.stone, 14, (stand, i) => {
      const v = 0.38 + i / 14 * 0.56;
      line.getPointAt(v, at);
      line.getTangentAt(v, way);
      stand.position.set(at.x - way.y * 1.1 * (1 - i / 30), at.y + way.x * 1.1 * (1 - i / 30), 0);
      stand.rotation.z = Math.atan2(way.x, -way.y);
    });
  } else if (kind === "shell") {
    const shell = loft((v, angle) => {
      const turn = v * Math.PI * 4.6;
      const grow = 0.22 * Math.exp(turn * 0.19);
      const radius = grow * 0.55 * (1 + Math.pow(Math.abs(Math.sin(v * 90)), 4) * 0.12);
      const away = grow + Math.cos(angle) * radius;
      return [Math.cos(turn) * away, Math.sin(turn) * away + 4, Math.sin(angle) * radius];
    }, 220, 24);
    group.add(new THREE.Mesh(shell, parts.stone));
  } else {
    for (let number = 0; number < 5; number += 1) {
      const high = 4 + random() * 9;
      const column = loft((v, angle) => {
        const flute = 1 - Math.abs(Math.sin(angle * 9)) * 0.09;
        const radius = (1.05 - v * 0.18) * flute + (v < 0.06 ? 0.3 : 0) + (noise(angle * 4, v * 30, number) - 0.5) * 0.12;
        const broken = v > 0.93 ? (fbm(Math.cos(angle) * 3, Math.sin(angle) * 3, number) - 0.5) * 2.4 : 0;
        return [Math.cos(angle) * radius * (v > 0.985 ? 0.2 : 1), v * high + broken, -Math.sin(angle) * radius * (v > 0.985 ? 0.2 : 1)];
      }, 40, 54);
      const mesh = new THREE.Mesh(column, parts.stone);
      mesh.position.set(number * 3.4 - 7 + random(), 0, random() * 4 - 2);
      mesh.rotation.z = (random() - 0.5) * 0.24;
      group.add(mesh);
    }
  }
  return group;
}

// The canyon wall, open towards +z: cliffs from the shallows to the floor
function buildCanyon(parts, random) {
  const [from, to] = [Math.PI * 0.62, Math.PI * 2.38];
  const wall = loft((v, angle) => {
    const share = angle / (Math.PI * 2);
    const round = mix(from, to, clamp(share + (fbm(v * 14, share * 3) - 0.5) * 0.16 * (Math.abs(share - 0.5) * 2) ** 4));
    const y = mix(-62, FLOOR - 4, v);
    const ledge = Math.pow(fbm(y * 0.07, round * 1.5), 2) * 20 + fbm(round * 9, y * 0.16) * 9 + noise(round * 30, y * 0.6) * 2.4;
    const edge = smooth(0, 0.2, share) * smooth(1, 0.8, share);
    const far = 63 - ledge + (1 - edge) * 30 + smooth(0.22, 0, v) * (38 + fbm(round * 5, 2) * 40);
    return [Math.cos(round) * far, y, Math.sin(round) * far];
  }, 240, 200, {closed: false});
  const mesh = new THREE.Mesh(wall, parts.rock);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildWorld(random) {
  const group = new THREE.Group();
  const water = buildWater();
  const surface = buildSurface(random);
  const rays = buildRays(random);
  const snow = buildSnow(4200, random, {size: 0.05, spread: 46});
  group.add(water, surface, rays, snow);

  const rockSkin = paintTexture(512, 512, (pen, w, h) => paintGrime(pen, w, h, "#77726a", [["#2d2a28", 500, 14, 0.4], ["#b8b09c", 260, 8, 0.35], ["#4e6a50", 110, 20, 0.35], ["#6a4a58", 90, 14, 0.3]], random), {repeat: [6, 8]});
  const woodSkin = paintTexture(256, 512, (pen, w, h) => {
    paintGrime(pen, w, h, "#7a5c3c", [["#2a1c0e", 120, 10, 0.5], ["#4a7050", 80, 14, 0.4], ["#a89060", 80, 5, 0.4]], random);
    for (let line = 0; line < 90; line += 1) { pen.fillStyle = "rgba(20,12,4,0.5)"; pen.fillRect(random() * w, random() * h, 2, 30 + random() * 120); }
  }, {repeat: [1, 2]});
  const parts = {
    rock: new THREE.MeshStandardMaterial({map: rockSkin, bumpMap: rockSkin, bumpScale: 5, roughness: 0.92, color: 0x9a96a0, side: THREE.DoubleSide, flatShading: false}),
    wood: new THREE.MeshStandardMaterial({map: woodSkin, bumpMap: woodSkin, bumpScale: 3, roughness: 0.85}),
    plank: new THREE.MeshStandardMaterial({map: woodSkin, bumpMap: woodSkin, bumpScale: 3, roughness: 0.82, color: 0xc8b49a, side: THREE.DoubleSide}),
    stone: new THREE.MeshStandardMaterial({map: rockSkin, bumpMap: rockSkin, bumpScale: 2.5, roughness: 0.8, color: 0xc8d4bc}),
    window: new THREE.MeshBasicMaterial({color: new THREE.Color(0.9, 2.2, 1.2), side: THREE.DoubleSide}),
  };
  lightEdges(parts.rock, 0.14);
  lightEdges(parts.wood, 0.42);
  lightEdges(parts.plank, 0.26);
  lightEdges(parts.stone, 0.45);
  group.add(buildCanyon(parts, random));
  const rock = rockShape(3);
  // Boulders that stick out of the wall all the way down
  scatter(group, rock, parts.rock, 150, (stand) => {
    const round = mix(Math.PI * 0.72, Math.PI * 2.28, random());
    const far = 45 + random() * 10;
    stand.position.set(Math.cos(round) * far, mix(-55, FLOOR, random()), Math.sin(round) * far);
    stand.rotation.set(random() * 0.3, random() * 6.28, random() * 0.3);
    stand.scale.set(2.5 + random() * 5, 1.5 + random() * 3, 2.5 + random() * 5);
  });

  // The graveyard: wrecks and stone on shelves of rock at many depths
  const weedList = [];
  const coralList = [];
  const shelfList = [];
  const placeList = [];
  const growth = softDot();
  const addPlace = (thing, angle, far, y, turn, tilt = 0, scale = 1) => {
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    thing.position.set(x, y, z);
    thing.rotation.set(tilt * 0.4, turn, tilt, "YXZ");
    thing.scale.setScalar(scale);
    group.add(thing);
    for (let number = 0; number < 3; number += 1) {          // cold lamps that have grown on it
      const lamp = new THREE.Sprite(new THREE.SpriteMaterial({map: growth, color: number % 2 ? 0x40ffd0 : 0x88ff70, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending}));
      lamp.position.set(x + (random() - 0.5) * 10, y + random() * 9, z + (random() - 0.5) * 10);
      lamp.scale.setScalar(1.2 + random() * 2.2);
      group.add(lamp);
    }
    const shelf = new THREE.Mesh(rockShape(angle * 7, 5), parts.rock);
    shelf.position.set(x * 1.12, y - 4.4 * scale, z * 1.12);
    shelf.scale.set(14 * scale, 5 * scale, 14 * scale);
    group.add(shelf);
    for (let number = 0; number < 90; number += 1) {
      const [round, out] = [random() * 6.28, Math.sqrt(random()) * 12 * scale];
      weedList.push([x + Math.cos(round) * out, y - 1.4, z + Math.sin(round) * out, 1.5 + random() * random() * 7]);
    }
    shelfList.push({centre: shelf.position.clone(), wide: 14 * scale, high: 5 * scale});
    for (let number = 0; number < 110; number += 1) {
      const [round, out] = [random() * 6.28, Math.sqrt(random()) * 12.5 * scale];
      coralList.push([shelf.position.x + Math.cos(round) * out, shelf.position.y + 5 * scale * Math.sqrt(Math.max(0, 1 - (out / (14 * scale)) ** 2)) * 0.72, shelf.position.z + Math.sin(round) * out]);
    }
    placeList.push(new THREE.Vector3(x, y, z));
  };
  addPlace(buildWreck(parts, random), Math.PI * 1.32, 23, -108, 2.4, 0.16);
  addPlace(buildWreck(parts, random), Math.PI * 1.85, 25, -132, 0.7, -0.24);
  addPlace(buildWreck(parts, random), Math.PI * 0.93, 27, -150, -0.4, 0.3, 0.9);
  const wreckList = placeList.slice();
  addPlace(buildStone("horse", parts, random), Math.PI * 1.62, 23, -97, 0.2, -0.08, 1.15);
  addPlace(buildStone("shell", parts, random), Math.PI * 1.08, 22, -122, 0.5, 0.2, 1.1);
  addPlace(buildStone("columns", parts, random), Math.PI * 1.55, 27, -141, 0.1, 0.05);
  addPlace(buildStone("horse", parts, random), Math.PI * 2.05, 29, -154, -0.9, 0.16, 1.3);
  addPlace(buildStone("columns", parts, random), Math.PI * 1.2, 30, -76, 0.9, -0.1, 0.9);

  // The floor
  const floor = new THREE.PlaneGeometry(220, 220, 220, 220).rotateX(-Math.PI / 2);
  const spots = floor.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, z] = [spots.getX(index), spots.getZ(index)];
    const near = smooth(18, 36, Math.hypot(x, z));
    spots.setY(index, (fbm(x * 0.07, z * 0.07) - 0.5) * 9 * near + (noise(x * 0.5, z * 0.5) - 0.5) * 0.9 + smooth(46, 104, Math.hypot(x, z)) * 12);
  }
  floor.computeVertexNormals();
  const floorUv = floor.attributes.uv;
  for (let index = 0; index < floorUv.count; index += 1) floorUv.setXY(index, floorUv.getX(index) * 3, floorUv.getY(index) * 3);
  const heat = {value: 0.3};
  const tear = {value: 0};
  const floorMaterial = new THREE.MeshStandardMaterial({color: 0x6a6070, roughness: 0.85, map: paintTexture(512, 512, (pen, w, h) => paintGrime(pen, w, h, "#6a6468", [["#1c1a20", 600, 9, 0.5], ["#b4a8a0", 200, 5, 0.4], ["#5a2a1a", 100, 14, 0.4]], random), {repeat: [4, 4]})});
  floorMaterial.onBeforeCompile = (shader) => {
    sinkInWater(shader);
    shader.uniforms.heat = heat;
    shader.uniforms.tear = tear;
    shader.vertexShader = "varying vec3 vGround;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vGround = position;");
    shader.fragmentShader = `uniform float heat, tear; varying vec3 vGround; ${NOISE_GLSL}\n` + shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      vec2 p = vGround.xz * 0.14 + vec2(soft(vGround.xz * 0.4), soft(vGround.zx * 0.37)) * 0.55;
      float line = 1.0 - abs(soft(p) - soft(p + vec2(5.2, 1.3))) * 2.0;
      float crack = smoothstep(0.93, 1.0, line) * smoothstep(0.25, 0.65, soft(p * 0.6 + 3.0));
      float middle = exp(-dot(vGround.xz, vGround.xz) / (40.0 + tear * 500.0));
      vec3 lava = mix(vec3(1.0, 0.16, 0.01), vec3(1.4, 0.75, 0.15), smoothstep(0.97, 1.0, line));
      totalEmissiveRadiance += lava * (crack * (0.4 + heat * 1.5 + tear * 1.6 * middle) + middle * tear * pow(soft(vGround.xz * 0.9), 2.0) * 0.8 * smoothstep(0.1, 0.9, tear));`);
  };
  const ground = new THREE.Mesh(floor, floorMaterial);
  ground.position.y = FLOOR;
  ground.receiveShadow = true;
  group.add(ground);
  scatter(group, rock, parts.rock, 420, (stand) => {
    const [round, far] = [random() * 6.28, 7 + Math.pow(random(), 1.4) * 55];
    const size = (0.25 + Math.pow(random(), 3) * 3.2) * (far < 24 ? 0.34 : 1);
    stand.position.set(Math.cos(round) * far, FLOOR + (far > 30 ? (fbm(Math.cos(round) * far * 0.07, Math.sin(round) * far * 0.07) - 0.5) * 9 : 0), Math.sin(round) * far);
    stand.rotation.set(random(), random() * 6.28, random());
    stand.scale.setScalar(size);
  });
  // Black smoking vents
  const vents = [];
  const ventSkin = new THREE.MeshStandardMaterial({color: 0x2a2226, roughness: 0.75, map: rockSkin, bumpMap: rockSkin, bumpScale: 6});
  const glowDot = softDot();
  for (const [angle, far, high] of [[3.6, 38, 15], [4.3, 45, 21], [5.3, 36, 12], [5.9, 48, 18], [2.6, 44, 11], [0.5, 50, 16], [4.8, 56, 24]]) {
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const chimney = loft((v, around) => {
      const radius = mix(3.2, 0.75, Math.pow(v, 0.55)) * (0.75 + fbm(Math.cos(around) * 2 + far, v * 9, Math.sin(around) * 2) * 0.55) * (v > 0.99 ? 0.55 : 1);
      return [Math.cos(around) * radius, v * high - 2 - (v > 0.99 ? 0.4 : 0), -Math.sin(around) * radius];
    }, 46, 30);
    const mesh = new THREE.Mesh(chimney, ventSkin);
    mesh.position.set(x, FLOOR, z);
    const mouth = new THREE.Sprite(new THREE.SpriteMaterial({map: glowDot, color: 0xff5a14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    mouth.position.set(x, FLOOR + high - 1.6, z);
    mouth.scale.setScalar(3.4);
    group.add(mesh, mouth);
    vents.push(new THREE.Vector3(x, FLOOR + high - 2, z));
  }
  // Ribs of a giant, half sunk: pairs that rise and curl over
  const bone = new THREE.MeshStandardMaterial({color: 0xbfae94, roughness: 0.72, map: rockSkin, bumpMap: rockSkin, bumpScale: 2, emissive: 0x140806});
  lightEdges(bone, 0.4);
  for (let number = 0; number < 8; number += 1) {
    for (const half of [-1, 1]) {
      const high = 13 - Math.abs(number - 3) * 1.4;
      const line = new THREE.CatmullRomCurve3([[half * 2, -2, 0], [half * 7.5, high * 0.35, 0.4], [half * 7, high * 0.8, 1], [half * 3.4, high, 1.8], [half * 1.6, high * 0.88, 2.4]].map((spot) => new THREE.Vector3(...spot)));
      const at = new THREE.Vector3();
      const rib = loft((v, angle) => {
        line.getPointAt(v, at);
        const radius = mix(0.85, 0.1, v ** 1.5) * (1 + (noise(v * 20, angle * 2, number) - 0.5) * 0.25);
        return [at.x + Math.cos(angle) * radius * 0.7, at.y + Math.sin(angle) * radius * 0.4, at.z + Math.sin(angle) * radius];
      }, 40, 14);
      const mesh = new THREE.Mesh(rib, bone);
      mesh.position.set(-34 - number * 1.2, FLOOR, -36 + number * 5.4);
      mesh.scale.setScalar(1.35);
      mesh.rotation.y = 0.5;
      group.add(mesh);
    }
  }
  const weed = buildWeed(weedList, random);
  group.add(weed, buildCoral(coralList, random));
  const smoke = buildSmoke(vents, random);
  group.add(smoke);

  const zone = newZone();
  const lava = new THREE.Color();
  return {group, water, surface, rays, vents, placeList, wreckList, shelfList, zone,
    // `heatNow` follows the low sounds; `tearNow` 0 to 1 opens the floor; `glow` 0 to 1 lights the water from below with the lava;
    // `tints`: [{share, top, mid, bottom, light, rim}], the colours of a place that take over from those of the depth
    show(t, {eye, flash, storm, boltTurn, boltShift, heatNow, tearNow, height, rayShine, glow = 0, tints = []}) {
      zoneAt(clamp(eye.y, FLOOR, 0), zone);
      for (const tint of tints) {
        if (tint.share <= 0) continue;
        for (const name of ["top", "mid", "bottom", "light", "rim"]) zone[name].lerp(lava.set(tint[name]), tint.share);
      }
      zone.bottom.lerp(lava.set(0xb83a06), glow * 0.85);
      zone.mid.lerp(lava.set(0x4a1008), glow * 0.7);
      edgeColour.value.copy(zone.rim).lerp(zone.top, 0.4);
      water.position.copy(eye);
      const water_ = water.material.uniforms;
      water_.top.value.copy(zone.top);
      water_.mid.value.copy(zone.mid);
      water_.bottom.value.copy(zone.bottom);
      water3.waterTop.value.copy(zone.top);
      water3.waterMid.value.copy(zone.mid);
      water3.waterBottom.value.copy(zone.bottom);
      water_.now.value = t;
      water_.shine.value = smooth(-190, -20, eye.y);
      if (flash > 0) water_.top.value.lerp(new THREE.Color(0xbcd4ff), flash * 0.6 * smooth(-60, -5, eye.y));
      const surface_ = surface.material.uniforms;
      surface_.now.value = t;
      surface_.storm.value = storm;
      surface_.flash.value = flash;
      surface_.turn.value = boltTurn;
      surface_.shift.value.set(...boltShift);
      surface_.sky.value.copy(zone.top).multiplyScalar(mix(1.0, 0.42, storm));
      surface_.deep.value.copy(zone.mid);
      surface_.density.value = zone.density * 0.8;
      surface.visible = eye.y < 0 && eye.y > -130;
      rays.visible = eye.y > -130 && eye.y < 0;
      rays.material.uniforms.now.value = t;
      rays.material.uniforms.shine.value = rayShine * smooth(-125, -30, eye.y);
      rays.material.uniforms.colour.value.copy(zone.light);
      snow.material.uniforms.now.value = t;
      snow.material.uniforms.tall.value = height;
      snow.material.uniforms.colour.value.copy(zone.light).multiplyScalar(0.55);
      weed.clock.value = t;
      heat.value = heatNow;
      tear.value = tearNow;
      smoke.show(t, eye, heatNow);
    },
  };
}

// Black smoke that wells out of the vents, round and round again
function buildSmoke(vents, random) {
  const puffs = 34;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const own = new Float32Array(vents.length * puffs * 4);
  const mouths = new Float32Array(vents.length * puffs * 3);
  vents.forEach((vent, number) => {
    for (let puff = 0; puff < puffs; puff += 1) {
      const index = number * puffs + puff;
      own.set([puff / puffs + random() * 0.02, random(), random(), random()], index * 4);
      mouths.set([vent.x, vent.y, vent.z], index * 3);
    }
  });
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(own, 4));
  geometry.setAttribute("aMouth", new THREE.InstancedBufferAttribute(mouths, 3));
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false,
    uniforms: {now: {value: 0}, heat: {value: 0}},
    vertexShader: `attribute vec4 aOwn; attribute vec3 aMouth; uniform float now; varying vec2 vUv; varying float vAge, vOwn;
      void main() {
        vUv = uv; vOwn = aOwn.y;
        float age = fract(now * 0.07 + aOwn.x);
        vAge = age;
        vec3 place = aMouth + vec3(sin(age * 7.0 + aOwn.z * 6.0) * age * 2.6 + age * age * 6.0, age * 26.0, cos(age * 6.0 + aOwn.w * 6.0) * age * 2.6);
        vec4 seen = viewMatrix * vec4(place, 1.0);
        seen.xy += position.xy * (1.2 + age * 7.0);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float now, heat; varying vec2 vUv; varying float vAge, vOwn; ${NOISE_GLSL}
      void main() {
        vec2 p = vUv - 0.5;
        float cloud = layers(vUv * 4.0 + vOwn * 37.0 + vec2(0.0, -now * 0.25));
        float body = smoothstep(0.5, 0.1, length(p) + (cloud - 0.5) * 0.55);
        float lit = exp(-vAge * 9.0) * (0.5 + heat);
        vec3 colour = vec3(0.012, 0.008, 0.016) + vec3(0.9, 0.22, 0.03) * lit * cloud + vec3(0.07, 0.035, 0.09) * smoothstep(0.55, 0.9, cloud) * (1.0 - vUv.y * 0.3);
        gl_FragColor = vec4(colour, body * (1.0 - vAge) * smoothstep(0.0, 0.05, vAge) * 0.85);
      }`});
  const mesh = new THREE.InstancedMesh(geometry, material, vents.length * puffs);
  mesh.frustumCulled = false;
  mesh.show = (t, eye, heat) => {
    mesh.visible = eye.y < FLOOR + 90;
    material.uniforms.now.value = t;
    material.uniforms.heat.value = heat;
  };
  return mesh;
}

// Above the water at dawn: a calm sea that mirrors the sky, and a low sun
export function buildDawn() {
  const sun = new THREE.Vector3(-0.25, 0.09, -0.96).normalize();
  const SKY = `vec3 sky(vec3 way, vec3 sunWay) {
      float up = clamp(way.y, 0.0, 1.0);
      vec3 colour = mix(vec3(1.0, 0.45, 0.16), vec3(0.62, 0.24, 0.38), smoothstep(0.0, 0.14, up));
      colour = mix(colour, vec3(0.09, 0.14, 0.36), smoothstep(0.1, 0.55, up));
      float cloud = layers(vec2(atan(way.z, way.x) * 6.0, up * 34.0)) ;
      colour = mix(colour, vec3(0.3, 0.1, 0.24), smoothstep(0.55, 0.8, cloud) * smoothstep(0.03, 0.1, up) * smoothstep(0.4, 0.2, up) * 0.85);
      colour += vec3(1.0, 0.5, 0.15) * smoothstep(0.55, 0.68, cloud) * smoothstep(0.78, 0.6, cloud) * smoothstep(0.03, 0.08, up) * smoothstep(0.35, 0.12, up) * 0.5;
      float near = max(dot(way, sunWay), 0.0);
      return colour * 0.82 + vec3(1.0, 0.55, 0.2) * pow(near, 18.0) * 0.24 + vec3(1.0, 0.8, 0.45) * pow(near, 260.0) * 0.38 + vec3(1.7, 1.25, 0.7) * smoothstep(0.99925, 0.99955, near);
    }`;
  const skyMaterial = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {sunWay: {value: sun}},
    vertexShader: VIEW_VERTEX, fragmentShader: `uniform vec3 sunWay; varying vec3 vWorld; ${NOISE_GLSL} ${SKY}
      void main() { gl_FragColor = vec4(sky(normalize(vWorld - cameraPosition), sunWay), 1.0); }`});
  const dome = new THREE.Mesh(new THREE.SphereGeometry(390, 48, 32), skyMaterial);
  dome.renderOrder = -10;
  const seaMaterial = new THREE.ShaderMaterial({fog: false, uniforms: {sunWay: {value: sun}, now: {value: 0}},
    vertexShader: VIEW_VERTEX, fragmentShader: `uniform vec3 sunWay; uniform float now; varying vec3 vWorld; ${NOISE_GLSL} ${SKY}
      float wave(vec2 p) { return layers(p * 0.09 + vec2(now * 0.09, now * 0.06)) * 1.6 + layers(p * 0.33 - vec2(now * 0.2, now * 0.05)) * 0.45 + soft(p * 1.3 + now * 0.5) * 0.08; }
      void main() {
        vec3 away = vWorld - cameraPosition;
        float far = length(away);
        vec3 way = away / max(far, 0.001);
        vec2 p = vWorld.xz;
        float here = wave(p), step_ = 0.3 + far * 0.01;
        vec3 normal = normalize(vec3(here - wave(p + vec2(step_, 0.0)), step_ * 1.5, here - wave(p + vec2(0.0, step_))));
        vec3 back = reflect(way, normal);
        back.y = abs(back.y);
        float mirror = 0.06 + 0.94 * pow(clamp(1.0 - dot(-way, normal), 0.0, 1.0), 4.0);
        vec3 colour = mix(vec3(0.015, 0.07, 0.11), sky(back, sunWay), mirror);
        colour += vec3(0.75, 0.42, 0.16) * pow(max(dot(back, sunWay), 0.0), 120.0);
        colour = mix(colour, sky(normalize(vec3(way.x, 0.004, way.z)), sunWay), smoothstep(90.0, 330.0, far));
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), seaMaterial);
  const group = new THREE.Group();
  group.add(dome, sea);
  dome.frustumCulled = sea.frustumCulled = false;
  return {group, sun, show(t, eye) {
    dome.position.copy(eye);
    seaMaterial.uniforms.now.value = t;
  }};
}
