// The lands the locomotive crosses: their skies, the ground that scrolls by and breaks off behind the train, and what stands on it.
// `way` is how far the train has driven; a thing that stands at the distance s of the line is seen at z = s - way.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (hex) => new THREE.Color(hex);
const wrap = (value, span) => ((value % span) + span) % span;

// The ground breaks off here, behind the last wagon
export const EDGE_Z = -63;
// The front of the engine: here the sleepers it throws come down
const LAY_Z = 22;

// Each land: its sky, its one strong light and the colour that answers it, its air, and its ground (two colours and a high one)
export const LANDS = {
  plain: {kind: 0, top: 0x0b1530, low: 0x3d5276, glow: 0x8fa8d8, sunWay: [-0.55, 0.38, -0.75], sun: 0xbcd0ff, sunPower: 3.2, sky: 0x7896d0, floor: 0x222c38, fill: 1.8, fog: 0x273650, thick: 0.0052,
          clouds: 0.8, stars: 0.25, one: 0x1c2a22, two: 0x39402e, high: 0x56606a, rim: 0x7fa8ff, rain: 1, wet: 0.75},
  cloud: {kind: 1, top: 0x2a4468, low: 0xa9b7c2, glow: 0xffd9b0, sunWay: [0.75, 0.28, 0.45], sun: 0xffd2a8, sunPower: 2.8, sky: 0xa8c0d8, floor: 0x4a5058, fill: 1.0, fog: 0x93a4b4, thick: 0.0032,
          clouds: 0.55, stars: 0, one: 0x9aa8b8, two: 0xe8e4e0, high: 0xfff0e0, rim: 0xbfd8ff, rain: 0, wet: 0},
  canyon: {kind: 2, top: 0xa8bccd, low: 0xf1ebe0, glow: 0xfff2d8, sunWay: [-0.7, 0.55, 0.3], sun: 0xffe8d0, sunPower: 2.4, sky: 0xb8d0ec, floor: 0x6a3020, fill: 0.75, fog: 0xc9a794, thick: 0.0028,
           clouds: 0.3, stars: 0, one: 0x6a2210, two: 0xa04a2a, high: 0xc88052,rim: 0xffd6b0, rain: 0, wet: 0},
  ice: {kind: 3, top: 0x171348, low: 0x8a78c0, glow: 0xd0b8ff, sunWay: [0.5, 0.22, -0.85], sun: 0xc8b8ff, sunPower: 2.7, sky: 0x8a80d0, floor: 0x30304a, fill: 1.2, fog: 0x564c86, thick: 0.0045,
        clouds: 0.35, stars: 0.8, one: 0x22306a, two: 0x6f86c8, high: 0xd8e4ff, rim: 0xb890ff, rain: 0, wet: 0.9},
  forest: {kind: 4, top: 0x2f4a60, low: 0xd8c098, glow: 0xffc978, sunWay: [-0.65, 0.3, 0.6], sun: 0xffc47c, sunPower: 3.0, sky: 0x9ab8c0, floor: 0x283020, fill: 1.0, fog: 0x8a9a88, thick: 0.0058,
           clouds: 0.4, stars: 0, one: 0x1f3318, two: 0x4f5a26, high: 0x8a7a40, rim: 0xffd8a0, rain: 0, wet: 0},
  glass: {kind: 5, top: 0x0c0c34, low: 0x9a3c48, glow: 0xff8a50, sunWay: [0.55, 0.2, 0.8], sun: 0xffa070, sunPower: 3.6, sky: 0x8090e0, floor: 0x3a2038, fill: 2.3, fog: 0x2c1a3c, thick: 0.0022,
          clouds: 0.6, stars: 0.5, one: 0x141222, two: 0x2c2444, high: 0x4a3458, rim: 0x5a8cff, rain: 0, wet: 1},
  beach: {kind: 6, top: 0x5a86b8, low: 0xffd9a0, glow: 0xffe0a0, sunWay: [0.45, 0.14, 0.88], sun: 0xffc880, sunPower: 3.0, sky: 0xb0ccec, floor: 0x8a6a48, fill: 1.0, fog: 0xe0b894, thick: 0.0022,
          clouds: 0.35, stars: 0, one: 0xa8844e, two: 0xd8b478, high: 0xf0d8a8, rim: 0xffe2b0, rain: 0, wet: 0},
};

export const NOISE_GLSL = `
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float sum = 0.0, much = 0.5; for (int i = 0; i < 4; i++) { sum += grain(p) * much; p = p * 2.03 + 17.3; much *= 0.5; } return sum; }
  float cracked(vec2 p) {                     // how far a point is from the nearest crack between uneven plates
    vec2 i = floor(p), f = fract(p); float one = 9.0, two = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 g = vec2(x, y); float d = length(g + vec2(chance(i + g), chance(i + g + 71.7)) - f);
      if (d < one) { two = one; one = d; } else if (d < two) two = d;
    }
    return two - one;
  }`;

// The dome of the sky: a gradient, the sun or moon, torn clouds and stars
export function buildSky(radius = 700) {
  const uniforms = {top: {value: C(0)}, low: {value: C(0)}, glow: {value: C(0)}, sunWay: {value: V(0, 1, 0)}, clouds: {value: 0.5}, stars: {value: 0}, flash: {value: 0}, drift: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, low, glow, sunWay; uniform float clouds, stars, flash, drift; varying vec3 vWay; ${NOISE_GLSL}
      void main() {
        vec3 way = normalize(vWay);
        float high = max(way.y, 0.0);
        vec3 colour = mix(low, top, pow(clamp(high * 1.6, 0.0, 1.0), 0.6));
        vec3 sun = normalize(sunWay);
        float toward = max(dot(way, sun), 0.0);
        colour += glow * (pow(toward, 6.0) * 0.28 + pow(toward, 60.0) * 0.35);
        float disc = smoothstep(0.99925, 0.99945, toward);
        colour = mix(colour, glow * (0.95 + 0.25 * fbm(way.xy * 90.0)), disc);
        vec2 star = vec2(atan(way.z, way.x) * 160.0, way.y * 220.0);
        colour += vec3(0.9) * step(0.9965, chance(floor(star))) * smoothstep(0.5, 0.1, length(fract(star) - 0.5)) * stars * smoothstep(0.02, 0.25, high);
        vec2 sheet = way.xz / (high + 0.16);
        float body = fbm(sheet * 1.3 + vec2(drift, drift * 0.3) + fbm(sheet * 2.9) * 0.9);
        float thick = smoothstep(1.0 - clouds * 0.75, 1.1 - clouds * 0.4, body) * smoothstep(-0.02, 0.12, way.y);
        float edge = fbm(sheet * 1.3 + vec2(drift, drift * 0.3) + sun.xz * 0.14 + fbm(sheet * 2.9) * 0.9);
        vec3 cloud = mix(top * 0.55 + low * 0.25, low * 1.1 + glow * 0.35, clamp((body - edge) * 5.0 + 0.3, 0.0, 1.0));
        colour = mix(colour, cloud + glow * pow(toward, 8.0) * 0.4, thick * 0.9);
        // Lightning far off lights the clouds from inside, with one thin forked line down to the land
        colour += vec3(0.55, 0.65, 1.0) * flash * (thick * 0.6 + 0.12) * smoothstep(0.5, 0.0, high) * smoothstep(0.2, 0.9, dot(way, normalize(vec3(0.7, 0.15, 0.6))));
        float along = atan(way.z, way.x) - 0.72 + (fbm(vec2(way.y * 26.0, 3.0)) - 0.5) * 0.16;
        colour += vec3(0.75, 0.82, 1.0) * flash * smoothstep(0.006, 0.0, abs(along)) * step(way.y, 0.3) * step(0.0, way.y);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.show = (land, flash, drift) => {
    uniforms.top.value.set(land.top);
    uniforms.low.value.set(land.low);
    uniforms.glow.value.set(land.glow);
    uniforms.sunWay.value.set(...land.sunWay);
    Object.assign(uniforms.clouds, {value: land.clouds});
    uniforms.stars.value = land.stars;
    uniforms.flash.value = flash;
    uniforms.drift.value = drift;
  };
  return mesh;
}

// The ground: one wide sheet bent by the shader into each land's shape. Behind EDGE_Z it breaks into blocks and drops away
export function buildGround() {
  const uniforms = {kind: {value: 0}, way: {value: 0}, one: {value: C(0)}, two: {value: C(0)}, high: {value: C(0)}, seaFront: {value: 1e4}, edge: {value: EDGE_Z}, rise: {value: 0}, riseWide: {value: 0},
                    pool: {value: 0}, now: {value: 0}};
  const material = new THREE.MeshStandardMaterial({roughness: 0.9, metalness: 0.0});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const shape = `${NOISE_GLSL}
      uniform float kind, way, seaFront, edge, rise, riseWide; varying vec3 vLand; varying float vDrop;
      float tall(vec2 p) {                       // p: across, and along the line
        float side = abs(p.x);
        float open = smoothstep(9.0, 26.0, side);
        if (kind < 0.5) return (fbm(p * 0.022) - 0.45) * 9.0 * open + (fbm(p * 0.006) - 0.35) * 30.0 * smoothstep(60.0, 190.0, side);
        if (kind < 2.5) {                        // canyon: stepped walls on both sides
          float wall = smoothstep(48.0, 100.0, side + (fbm(p * 0.035) - 0.5) * 34.0);
          float steps = (floor(wall * 6.0) + smoothstep(0.55, 1.0, fract(wall * 6.0))) / 6.0;
          return steps * (44.0 + fbm(p * 0.013) * 34.0) + (fbm(p * 0.12) - 0.5) * 3.0 * wall + (fbm(p * 0.05) - 0.5) * 2.0 * open;
        }
        if (kind < 3.5) return smoothstep(85.0, 200.0, side + (fbm(p * 0.02) - 0.5) * 60.0) * (20.0 + fbm(p * 0.03) * 44.0);
        if (kind < 4.5) return (fbm(p * 0.035) - 0.45) * 7.0 * open;
        if (kind < 5.5) { float dune = 1.0 - abs(fbm(p * vec2(0.019, 0.011)) * 2.0 - 1.0);      // high only far out, so no dune stands before a lens
          return (dune * dune * 17.0 - 7.0) * smoothstep(30.0, 85.0, side) + (fbm(p * 0.09) - 0.5) * 2.6 * open; }
        return (fbm(p * 0.05) - 0.5) * 2.2 * open;
      }`;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${shape}`)
      .replace("#include <beginnormal_vertex>", `vec2 at = vec2(position.x, position.z + way);
        float here = tall(at);
        vec3 objectNormal = normalize(vec3(here - tall(at + vec2(1.6, 0.0)), 1.6, here - tall(at + vec2(0.0, 1.6))));`)
      .replace("#include <begin_vertex>", `vec3 transformed = position;
        transformed.y += here - 0.75;
        vLand = vec3(position.x, here, position.z + way);
        // The land behind the train: each block of it lets go on its own and falls
        float broken = edge - position.z + (grain(floor(at * 0.16) * 3.7) - 0.5) * 16.0;
        vDrop = max(broken, 0.0);
        transformed.y -= min(vDrop * vDrop * 0.14, 200.0) * step(0.001, vDrop);
        // Beyond the shore the sand slopes under the sea
        transformed.y -= smoothstep(seaFront, seaFront + 14.0, position.z + (grain(at * 0.11) - 0.5) * 7.0) * 14.0;
        // The ring the land rises in when the train comes down hard
        float out_ = length(position.xz);
        transformed.y += rise * exp(-pow((out_ - riseWide) / 7.0, 2.0)) * (0.5 + grain(at * 0.2)) * smoothstep(12.0, 24.0, abs(position.x) + abs(position.z) * 0.2);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE_GLSL}\nuniform float kind; uniform vec3 one, two, high; varying vec3 vLand; varying float vDrop;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float near = clamp(1.3 - length(vViewPosition) / 150.0, 0.1, 1.0);
        vec2 p = vLand.xz;
        float patches = fbm(p * 0.045);
        float fine = grain(p * 1.7) * 0.6 + grain(p * 5.1) * 0.4;
        vec3 ground = mix(one, two, smoothstep(0.32, 0.68, patches));
        ground *= 1.0 + (fine - 0.5) * 0.55 * near;
        float wet = 0.0;
        if (kind < 0.5) {                        // rain plain: pools in the hollows
          wet = smoothstep(0.55, 0.63, fbm(p * 0.07 + 3.0));
          ground = mix(mix(ground, high, smoothstep(9.0, 24.0, vLand.y)), one * 0.5, wet);
        } else if (kind > 1.5 && kind < 2.5) {    // canyon: bands of rock
          float band = grain(vec2(vLand.y * 0.55 + fbm(p * 0.05) * 1.5, 2.0));
          ground = mix(one, two, smoothstep(0.3, 0.7, band));
          ground = mix(ground, high, smoothstep(0.62, 0.8, grain(vec2(vLand.y * 0.21, 9.0))));
          ground *= 1.0 + (fine - 0.5) * 0.4 * near;
          float wall = smoothstep(2.0, 6.0, vLand.y);
          float level = fract(vLand.y * 0.23 + fbm(p * 0.04) * 1.2);             // the wall: strata with a dark seam and a pale lip
          float seam = smoothstep(0.14, 0.0, level) * 0.65 - smoothstep(0.15, 0.22, level) * smoothstep(0.4, 0.22, level) * 0.55;
          float flute = smoothstep(0.07, 0.0, abs(grain(vec2(p.y * 0.34 + fbm(p * 0.2), vLand.y * 0.07)) - 0.5));
          ground *= 1.0 - (seam + flute * 0.55) * wall;
          vec2 q = p * 0.22 + vec2(fbm(p * 0.3), fbm(p * 0.3 + 5.0)) * 0.9;        // the floor: dried and broken earth, pebbles, ripples
          float flat_ = (1.0 - wall) * near;
          ground *= 1.0 - smoothstep(0.09, 0.0, cracked(q)) * 0.6 * flat_;
          ground = mix(ground, high * 1.15, step(0.83, grain(p * 1.6 + 31.0)) * flat_);
          ground *= 1.0 - step(0.83, grain(p * 1.6 + 30.7)) * 0.55 * flat_;
          ground *= 1.0 + sin(p.x * 1.4 + fbm(p * 0.12) * 14.0) * 0.14 * flat_ * smoothstep(10.0, 18.0, abs(p.x));
        } else if (kind > 2.5 && kind < 3.5) {    // ice: deep blue, pale drifts, and cracks that run out behind the train
          wet = 1.0 - smoothstep(0.5, 0.7, patches);
          ground = mix(high * 0.65, one, wet);
          vec2 q = p * 0.09 + vec2(fbm(p * 0.21), fbm(p * 0.21 + 5.0)) * 0.8;
          float crack = abs(grain(q) - 0.5);
          float behind = smoothstep(14.0, -34.0, p.y - way_);
          ground = mix(ground, high, (1.0 - smoothstep(0.0, 0.02, crack)) * 0.55);
          ground = mix(ground, vec3(0.005, 0.02, 0.07), (1.0 - smoothstep(0.012, 0.05 + behind * 0.05, abs(grain(q * 0.45 + 7.0) - 0.5))) * behind);
          ground = mix(ground, high, smoothstep(9.0, 30.0, vLand.y));
        } else if (kind > 4.5 && kind < 5.5) {    // black glass: facets and thin bright veins of the old heat
          wet = 1.0;
          float vein = abs(grain(p * 0.075 + fbm(p * 0.16)) - 0.5);
          ground += vec3(1.0, 0.28, 0.06) * (1.0 - smoothstep(0.0, 0.012, vein)) * 0.35 * near;
        }
        // The bed of broken stone under the line
        float bed = smoothstep(8.5, 5.5, abs(p.x) + (grain(p * 0.8) - 0.5) * 2.0);
        ground = mix(ground, vec3(0.085, 0.072, 0.065) * (0.35 + pow(grain(p * 2.6), 2.0) * 2.6) + one * 0.12, bed * 0.85);
        ground *= 1.0 - step(0.72, grain(p * 1.15 + 4.0)) * 0.3 * near;
        ground = mix(ground, one * 0.35, smoothstep(0.5, 4.0, vDrop));
        diffuseColor.rgb = ground;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.92, kind > 4.5 && kind < 5.5 ? 0.42 : 0.14, wet);")
      // The light the train throws on the land round it: the lamp's cone ahead, the fire along the rails, both mirrored in the wet
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float along = vLand.z - way;
        float ahead = along - 18.0;
        float cone = smoothstep(0.0, 8.0, ahead) * smoothstep(105.0, 25.0, ahead) * smoothstep(1.0, 0.45, abs(vLand.x) / (ahead * 0.45 + 5.0));
        float body = smoothstep(-70.0, -52.0, along) * smoothstep(30.0, 18.0, along);
        float lick = 0.6 + fbm(vec2(vLand.z * 0.45, now * 5.0)) * 0.9;
        float fire = body * (smoothstep(34.0, 3.0, abs(vLand.x)) * 0.6+ smoothstep(1.7, 0.2, abs(abs(vLand.x) - 2.6)) * 1.2) * lick;
        float mirror = 0.4 + wet * 1.3 * smoothstep(0.35, 0.75, grain(vec2(vLand.x * 0.7, vLand.z * 0.09)));
        float speck = 0.6 + fine * 0.8;
        totalEmissiveRadiance += (vec3(1.0, 0.72, 0.4) * cone * 0.42 + vec3(1.0, 0.36, 0.07) * fire * 0.34) * mirror * speck * pool * step(0.001, 1.0 - clamp(vDrop, 0.0, 1.0));`)
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
        if (kind > 4.5 && kind < 5.5) {           // sharp flat facets
          vec3 flat_ = normalize(cross(dFdx(-vViewPosition), dFdy(-vViewPosition)));
          normal = normalize(mix(normal, flat_, 0.85));
        }`);
    shader.fragmentShader = shader.fragmentShader.replace("uniform float kind;", "uniform float way, pool, now; uniform float kind;").replaceAll("way_", "way");
  };
  const geometry = new THREE.PlaneGeometry(520, 620, 220, 330).rotateX(-Math.PI / 2).translate(0, 0, 90);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.show = (land, way, {seaFront = 1e4, edge = EDGE_Z, rise = 0, riseWide = 0, pool = 0, now = 0} = {}) => {
    uniforms.pool.value = pool;
    uniforms.now.value = now;
    uniforms.kind.value = land.kind;
    uniforms.way.value = way % 20000;
    uniforms.one.value.set(land.one);
    uniforms.two.value.set(land.two);
    uniforms.high.value.set(land.high);
    Object.assign(uniforms.seaFront, {value: seaFront});
    uniforms.edge.value = edge;
    uniforms.rise.value = rise;
    uniforms.riseWide.value = riseWide;
  };
  return mesh;
}

// A rough stone: a ball cut by flat faces
export function buildStone(random, detail = 2) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const spots = geometry.attributes.position;
  const cuts = Array.from({length: 8}, () => ({way: V(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), at: 0.55 + random() * 0.35}));
  const spot = V();
  for (let index = 0; index < spots.count; index += 1) {
    spot.fromBufferAttribute(spots, index);
    for (const cut of cuts) {
      const over = spot.dot(cut.way) - cut.at;
      if (over > 0) spot.addScaledVector(cut.way, -over);
    }
    spots.setXYZ(index, spot.x, spot.y, spot.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const instanced = (geometry, material, count) => {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
};

// The line: sleepers and rails that fly from the arms, lie, and fall behind; the chunks of the bed; the arms and the hammers at the front
export function buildTrack(random, look) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({color: 0x3a2618, roughness: 0.85});
  const rock = new THREE.MeshStandardMaterial({color: 0x3c3630, roughness: 0.95, flatShading: true});
  const GAP = 2;
  const COUNT = Math.ceil((LAY_Z + 14 - (EDGE_Z - 40)) / GAP);
  const sleepers = instanced(new THREE.BoxGeometry(8.2, 0.42, 0.85), wood, COUNT);
  const railShape = mergeGeometries([new THREE.BoxGeometry(0.34, 0.16, GAP + 0.06).translate(0, -0.08, 0), new THREE.BoxGeometry(0.12, 0.3, GAP + 0.06).translate(0, -0.3, 0), new THREE.BoxGeometry(0.55, 0.1, GAP + 0.06).translate(0, -0.47, 0)]);
  const steel = new THREE.MeshStandardMaterial({color: 0x6e6862, roughness: 0.34, metalness: 0.85});
  const rails = instanced(railShape, steel, COUNT * 2);
  const chunks = instanced(buildStone(random, 1), rock, 220);
  const chunkList = Array.from({length: 220}, () => ({x: (random() - 0.5) * 15, along: random() * 90, size: [0.3 + random() ** 2 * 1.8, 0.3 + random() * 0.9, 0.3 + random() ** 2 * 1.8], turn: [random() * 6, random() * 6, random() * 6], spin: random() * 2 - 1}));
  group.add(sleepers, rails, chunks);

  // Two long jointed arms that fling the sleepers, and two hammers that drive the nails
  const beam = (length, thick) => new THREE.BoxGeometry(thick, thick, length).translate(0, 0, length / 2);
  const armList = [-1, 1].map((side) => {
    const root = new THREE.Group();
    root.position.set(side * 5.3, 3.3, 16);
    const upper = new THREE.Mesh(beam(5, 0.42), look.iron);
    const elbow = new THREE.Group();
    elbow.position.z = 5;
    const fore = new THREE.Mesh(beam(4.3, 0.28), look.iron);
    const claw = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.18, 8, 20, Math.PI * 1.4), look.brass);
    claw.position.z = 4.5;
    claw.rotation.y = Math.PI / 2;
    const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.9, 16).rotateZ(Math.PI / 2), look.brass);
    const hinge = joint.clone();
    elbow.add(fore, claw, joint);
    root.add(upper, elbow, hinge);
    for (const part of [upper, fore, claw, joint, hinge]) part.castShadow = true;
    group.add(root);
    return {side, root, elbow};
  });
  const hammerList = [-1, 1].map((side) => {
    const root = new THREE.Group();
    root.position.set(side * 4.2, 3.4, 17.4);
    const shaft = new THREE.Mesh(beam(3.6, 0.3), look.iron);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.9), look.black);
    head.position.z = 3.7;
    root.add(shaft, head);
    shaft.castShadow = head.castShadow = true;
    group.add(root);
    return {side, root};
  });

  const spot = new THREE.Object3D();
  const hide = () => { spot.position.set(0, -500, 0); spot.scale.setScalar(0.001); };
  const place = (mesh, index) => { spot.updateMatrix(); mesh.setMatrixAt(index, spot.matrix); };
  // `lay`: whether the arms work; `edge` where the line breaks off; `lift(z)` the height of the bed at z
  function show(way, speed, snare, {lay = true, edge = EDGE_Z, front = LAY_Z, lift = null} = {}) {
    const first = Math.floor((way + edge - 40) / GAP);
    for (let number = 0; number < COUNT; number += 1) {
      const id = first + wrap(number - first, COUNT);
      const z = id * GAP - way;
      const jitter = Math.sin(id * 91.7);
      const slope = lift ? (lift(z + 0.6) - lift(z - 0.6)) / 1.2 : 0;
      for (const [mesh, index, x, y] of [[sleepers, number, 0, -0.72], [rails, number * 2, -2.5, 0], [rails, number * 2 + 1, 2.5, 0]]) {
        spot.position.set(x, y + (lift ? lift(z) : 0), z);
        spot.rotation.set(-Math.atan(slope), mesh === sleepers ? jitter * 0.045 : 0, 0);
        spot.scale.set(1, 1, mesh === sleepers ? 1 : Math.hypot(1, slope));
        if (z < edge) {                         // the bed is gone: it tumbles down
          const fallen = (edge - z) / Math.max(speed, 6);
          spot.position.y -= 16 * fallen * fallen;
          spot.position.x += Math.sin(id * 12.9 + x) * fallen * 3;
          spot.rotation.set(fallen * 2.5 * jitter, fallen * Math.sin(id * 7), fallen * 3 * Math.cos(id * 3 + x));
        } else if (z > front) {
          // Being laid: the line itself, rails and sleepers in order, comes down from the claws in one smooth ramp
          const share = (z - front) / 9;
          if (share > 1 || !lay) hide();
          else {
            spot.position.y += share * share * 1.1;
            spot.rotation.x = -Math.atan(share * 2.2 / 9);
          }
        }
        place(mesh, index);
      }
    }
    chunkList.forEach((chunk, index) => {
      const gone = wrap(chunk.along - way, 90);                   // how far it lies behind the edge
      const fallen = gone / Math.max(speed, 6);
      spot.position.set(chunk.x * (1 + fallen * 0.4), -1.1 - 13 * fallen * fallen, edge + 2 - gone);
      spot.rotation.set(chunk.turn[0] + fallen * chunk.spin * 3, chunk.turn[1], chunk.turn[2] + fallen * 2);
      spot.scale.set(...chunk.size);
      place(chunks, index);
    });
    for (const mesh of [sleepers, rails, chunks]) mesh.instanceMatrix.needsUpdate = true;
    for (const {side, root, elbow} of armList) {
      const phase = wrap(way / (GAP * 2) + (side > 0 ? 0.5 : 0), 1);
      const swing = phase < 0.7 ? smooth(0, 0.7, phase) : 1 - smooth(0.7, 1, phase);       // wind up slowly, throw fast
      root.visible = lay;
      root.rotation.set(mix(0.2, -0.1, swing), side * mix(-0.34, 0.1, swing), 0);      // low, never across the engine's face
      elbow.rotation.x = mix(0.4, 0.15, swing);
    }
    for (const {side, root} of hammerList) {
      root.visible = lay;
      root.rotation.set(mix(-0.35, 0.72,clamp(side > 0 ? snare * 1.4 : 1 - snare * 1.4)), side * 0.12, 0);
    }
  }
  return {group, show};
}

// The first equalizer: telegraph poles beside the line. Each pole's lamps climb with its band, its wires carry the light on, its top throws sparks
export function buildPoles(random) {
  const EACH = 28;
  const GAP = 8.5;
  const STEPS = 9;
  const SPAN = EACH * GAP;
  const BACK = -150;
  const group = new THREE.Group();
  const timber = new THREE.MeshStandardMaterial({color: 0x34261c, roughness: 0.9});
  // The top is a fork of two prongs, so no pole stands as a cross
  const post = mergeGeometries([new THREE.CylinderGeometry(0.18, 0.32, 10.2, 8).translate(0, 5.1, 0),
                                ...[-1, 1].map((side) => new THREE.CylinderGeometry(0.09, 0.14, 1.4, 8).translate(0, 0.7, 0).rotateZ(-side * 0.75).translate(0, 10.05, 0))]);
  const poles = instanced(post, timber, EACH * 2);
  const lamps = instanced(new THREE.CylinderGeometry(0.27, 0.27, 0.46, 10), new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false}), EACH * 2 * STEPS);
  const wires = instanced(new THREE.BoxGeometry(0.09, 0.09, 1), new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false}), EACH * 2 * 4);
  lamps.castShadow = wires.castShadow = poles.castShadow = false;
  const SPARKS = 9;
  const sparks = instanced(new THREE.BoxGeometry(0.09, 0.09, 0.55), new THREE.MeshBasicMaterial({color: 0xffc870, toneMapped: false}), EACH * 2 * SPARKS);
  sparks.castShadow = false;
  group.add(poles, lamps, wires, sparks);
  const spot = new THREE.Object3D();
  const colour = new THREE.Color();
  const place = (mesh, index, scale = 1) => { spot.scale.setScalar(scale); spot.updateMatrix(); mesh.setMatrixAt(index, spot.matrix); };
  const low = C(0xff5a1c);
  const mid = C(0xffb428);
  const top = C(0x6fe0ff);

  // `clear`: {side, from, to}, the stretch of one side that stays empty so nothing crosses the engine's front or its plate
  function show(way, t, song, {across = 13.5, lift = null, edge = EDGE_Z, lens = null, clear = null} = {}) {
    for (let number = 0; number < EACH * 2; number += 1) {
      const side = number < EACH ? -1 : 1;
      const slot = number % EACH;
      const z = wrap(slot * GAP + (side > 0 ? GAP / 2 : 0) - way - BACK, SPAN) + BACK;
      const share = clamp((z - BACK) / SPAN);
      const band = song.bandAt(t, 0.04 + share * 0.9);
      const fallen = z < edge ? (edge - z) / 14 : 0;
      const x = side * (across + fallen * 4);
      const y = (lift ? lift(z) : 0) - 0.6 - 16 * fallen * fallen;
      spot.position.set(x, y, z);
      spot.rotation.set(fallen * 1.4, 0, fallen * side);
      // A pole or a wire right before the lens would bar the whole picture, so those near it step out of sight
      const barred = clear && side === clear.side && z > clear.from - GAP && z < clear.to;
      const open = barred ? 0 : lens ? smooth(8, 15, Math.hypot(x - lens.x, z - lens.z)) : 1;
      place(poles, number, open + 0.001);
      const lit = band * STEPS;
      for (let step = 0; step < STEPS; step += 1) {
        const on = clamp(lit - step);
        spot.position.set(x - side * 0.02, y + 2.4 + step * 0.92, z);
        spot.rotation.set(fallen * 1.4, 0, 0);
        place(lamps, number * STEPS + step, (0.45 + on * 0.55) * open + 0.001);
        colour.copy(step < 5 ? low : mid).lerp(step < 5 ? mid : top, step < 5 ? step / 5 : (step - 5) / 3).multiplyScalar(0.06 + on * 1.5);
        lamps.setColorAt(number * STEPS + step, colour);
      }
      for (let wire = 0; wire < 4; wire += 1) {                 // two wires, each of two sagging halves, to the next pole
        const half = wire % 2;
        const out = wire < 2 ? -0.95 : 0.95;
        const sag = 0.55;
        spot.position.set(x + out, y + 11 - sag / 2, z + GAP * (0.25 + half * 0.5));
        spot.rotation.set((half ? -1 : 1) * Math.atan2(sag, GAP / 2), 0, 0);
        spot.scale.set(open, open, (GAP / 2 + 0.05) * open + 0.001);
        spot.updateMatrix();
        wires.setMatrixAt(number * 4 + wire, spot.matrix);
        // A pulse of light runs along the wires towards the engine, as strong as this pole's band
        const run = Math.max(0, Math.sin((z + GAP * half * 0.5) * 0.19 + t * 11)) ** 6;
        colour.copy(low).lerp(top, share).multiplyScalar(0.08 + band * run * 2.4 + band * band * 0.3);
        wires.setColorAt(number * 4 + wire, colour);
      }
      const burst = clamp((band - 0.62) * 3.4);
      for (let spark = 0; spark < SPARKS; spark += 1) {
        const turn = spark * 2.4 + number;
        const age = wrap(t * 2.6 + spark * 0.113 + number * 0.37, 1);
        const speed = 3.5 + (spark % 3) * 1.6;
        spot.position.set(x + Math.cos(turn) * speed * age, y + 11.6 + (3.4 + (spark % 4)) * age - 7 * age * age, z + Math.sin(turn) * speed * age);
        spot.rotation.set(age * 2 - 0.8, turn, 0);
        place(sparks, number * SPARKS + spark, burst * open * (1 - age) * 1.3 + 0.001);
      }
    }
    for (const mesh of [poles, lamps, wires, sparks]) mesh.instanceMatrix.needsUpdate = true;
    lamps.instanceColor.needsUpdate = wires.instanceColor.needsUpdate = true;
  }
  return {group, show};
}

// What stands on each land, repeated along the line: dead trees and rocks, stone towers, giant trees, ice and glass shards
export function buildScenery(random) {
  const groups = {};
  const tree = (material, long, thick, branches) => {
    const list = [new THREE.CylinderGeometry(thick * 0.35, thick, long, 9, 6).translate(0, long / 2, 0)];
    for (let number = 0; number < branches; number += 1) {
      const up = long * (0.35 + random() * 0.6);
      const reach = long * (0.12 + random() * 0.22);
      list.push(new THREE.CylinderGeometry(thick * 0.04, thick * 0.22, reach, 6).translate(0, reach / 2, 0).rotateZ((random() > 0.5 ? 1 : -1) * (0.7 + random() * 0.7)).rotateY(random() * 6.3).translate(0, up, 0));
    }
    const geometry = mergeGeometries(list);
    const spots = geometry.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {                 // no trunk is straight, and the bark is ridged
      const y = spots.getY(index);
      const ridge = 1 + Math.sin(Math.atan2(spots.getZ(index), spots.getX(index)) * 9 + y * 0.3) * 0.09;
      spots.setXYZ(index, spots.getX(index) * ridge + Math.sin(y * 0.14) * thick * 0.4, y, spots.getZ(index) * ridge);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const scatter = (name, geometry, material, count, {near, far, size, tall = [1, 1], lean = 0, sink = 0}) => {
    const mesh = instanced(geometry, material, count);
    const list = Array.from({length: count}, (_, number) => ({
      x: (number % 2 ? 1 : -1) * (near + random() ** 1.5 * (far - near)), along: (number + random() * 0.8) / count,
      size: size[0] + random() ** 2 * (size[1] - size[0]), tall: tall[0] + random() * (tall[1] - tall[0]), turn: random() * 6.3, lean: (random() - 0.5) * lean,
    }));
    (groups[name] ??= {list: [], group: new THREE.Group()});
    groups[name].list.push({mesh, list, sink});
    groups[name].group.add(mesh);
    return mesh;
  };
  const stone = buildStone(random, 3);
  const matte = (colour, extra = {}) => new THREE.MeshStandardMaterial({color: colour, roughness: 0.92, flatShading: true, ...extra});
  scatter("plain", tree(null, 9, 0.6, 9), matte(0x1c1a18, {flatShading: false}), 46, {near: 22, far: 130, size: [0.7, 1.6], lean: 0.25}).userData.isTrunk = true;
  scatter("plain", stone, matte(0x3a4048, {roughness: 0.45, metalness: 0.2}), 170, {near: 11, far: 90, size: [0.4, 3.4], tall: [0.5, 1], sink: 0.4});
  scatter("canyon", stone, matte(0xa04a2a), 130, {near: 14, far: 56, size: [0.5, 2.8], tall: [0.6, 1.2], sink: 0.3});
  scatter("canyon", stone, matte(0xb5603a), 26, {near: 70, far: 110, size: [4, 7], tall: [2.4, 5.5], lean: 0.2, sink: 1});
  const bark = matte(0x4a2f20, {flatShading: false});
  scatter("forest", tree(null, 62, 3.4, 16), bark, 78, {near: 24, far: 120, size: [0.6, 1.5], lean: 0.05}).userData.isTrunk = true;
  // Loose stones all over the canyon's floor, close to the line
  scatter("canyon", stone, matte(0x8a3c22), 420, {near: 8.6, far: 46, size: [0.14, 0.85], tall: [0.5, 1], sink: -0.05});
  scatter("canyon", stone, matte(0xd09468), 260, {near: 8.6, far: 40, size: [0.1, 0.5], tall: [0.5, 0.9], sink: -0.08});
  const leaf = new THREE.MeshStandardMaterial({color: 0x2c4a22, roughness: 0.8, side: THREE.DoubleSide});
  const frond = (() => {
    const list = [];
    for (let number = 0; number < 90; number += 1) {
      const way = V(random() - 0.5, (random() - 0.5) * 0.5, random() - 0.5).normalize().multiplyScalar(0.35 + random() * 0.65);
      list.push(new THREE.CircleGeometry(0.2 + random() * 0.16, 5).scale(1, 0.55, 1).rotateX(random() * 6).rotateY(random() * 6).translate(way.x, way.y, way.z));
    }
    return mergeGeometries(list);
  })();
  const crowns = scatter("forest", frond, leaf, 300, {near: 17, far: 120, size: [3.5, 9], tall: [0.5, 0.8]});
  crowns.userData.lift = () => 24 + random() * 32;
  scatter("forest", stone, matte(0x3c4430), 130, {near: 11, far: 70, size: [0.5, 3], tall: [0.5, 0.9], sink: 0.3});
  const fern = scatter("forest", frond, matte(0x3f5a22, {side: THREE.DoubleSide}), 260, {near: 10, far: 45, size: [0.9, 2.4], tall: [0.5, 0.8]});
  fern.castShadow = false;
  const ice = new THREE.MeshStandardMaterial({color: 0x5a74c8, emissive: 0x141c5a, roughness: 0.08, metalness: 0.6, flatShading: true});
  // A broken shard: a leaning prism with smaller ones at its foot, each edge knocked about
  const shard = mergeGeometries([[0, 0, 1, 4.4], [0.9, 0.3, 0.55, 2.3], [-0.7, -0.4, 0.45, 1.6], [0.1, 0.9, 0.35, 1.1]].map(([x, z, wide, tall], number) => {
    const geometry = new THREE.CylinderGeometry(0.06, wide, tall, 6, 3).translate(0, tall / 2, 0);
    const spots = geometry.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const way = Math.atan2(spots.getZ(index), spots.getX(index));
      const bend = 1 + Math.sin(way * 3 + spots.getY(index) * 2.3 + number * 4) * 0.3;
      spots.setXYZ(index, spots.getX(index) * bend + x, spots.getY(index) * (1 + Math.sin(way * 2 + number) * 0.12), spots.getZ(index) * bend + z);
    }
    return geometry.rotateZ(-x * 0.3).rotateX(z * 0.3);
  }));
  scatter("ice", shard, ice, 100, {near: 16, far: 100, size: [0.5, 2.8], tall: [0.6, 1.8], lean: 0.5, sink: 0.5});
  const glass = new THREE.MeshStandardMaterial({color: 0x0c0810, roughness: 0.06, metalness: 0.85, flatShading: true});
  scatter("glass", shard, glass, 110, {near: 24, far: 120, size: [0.6, 3], tall: [0.7, 2.2], lean: 0.7, sink: 0.6});
  scatter("beach", stone, matte(0x8a7460), 60, {near: 12, far: 70, size: [0.4, 2.6], tall: [0.5, 0.9], sink: 0.4});
  for (const entry of Object.values(groups)) for (const {mesh, list} of entry.list) if (mesh.userData.lift) for (const item of list) item.lift = mesh.userData.lift();

  const spot = new THREE.Object3D();
  const SPAN = 420;
  // `clear` as for the poles, for tree trunks
  function show(name, way, {edge = EDGE_Z, seaFront = 1e4, clear = null} = {}) {
    for (const [key, entry] of Object.entries(groups)) {
      entry.group.visible = key === name;
      if (key !== name) continue;
      for (const {mesh, list, sink} of entry.list) {
        list.forEach((item, index) => {
          const z = wrap(item.along * SPAN - way + 150, SPAN) - 150;
          const fallen = z < edge ? (edge - z) / 16 : 0;
          spot.position.set(item.x, (item.lift ?? 0) - 0.7 - sink - 15 * fallen * fallen, z);
          spot.rotation.set(item.lean + fallen, item.turn, item.lean * 0.6 + fallen * 0.5);
          spot.scale.set(item.size, item.size * item.tall, item.size);
          if (z > seaFront - 4) spot.scale.setScalar(0.001);
          if (clear && mesh.userData.isTrunk && Math.sign(item.x) === clear.side && z > clear.from && z < clear.to) spot.scale.setScalar(0.001);          spot.updateMatrix();
          mesh.setMatrixAt(index, spot.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }
  return {group: new THREE.Group().add(...Object.values(groups).map((entry) => entry.group)), show};
}

// The bridge without end: stone arches down into a sea of cloud. `broken(z)` says how long ago the span at z let go, in seconds
export function buildBridge(random) {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({color: 0x6d6660, roughness: 0.92});
  stone.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSpot; ${NOISE_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 wall = vec2(vSpot.z + vSpot.x * 0.7, vSpot.y);
        float course = floor(wall.y / 1.5);
        vec2 block = vec2(wall.x / 3.2 + chance(vec2(course, 1.0)), wall.y / 1.5);
        float joint = smoothstep(0.0, 0.07, fract(block.x)) * smoothstep(0.0, 0.13, fract(block.y));
        diffuseColor.rgb *= (0.7 + chance(floor(block)) * 0.55) * mix(0.45, 1.0, joint) * (0.8 + fbm(wall * 0.9) * 0.45);`);
  };
  const SPAN = 30;
  const outline = new THREE.Shape([[-SPAN / 2, 0], [SPAN / 2, 0], [SPAN / 2, -34], [SPAN / 2 - 3.4, -34]].map(([x, y]) => new THREE.Vector2(x, y)));
  outline.absarc(0, -17, SPAN / 2 - 3.4, 0, Math.PI, false);
  outline.lineTo(-SPAN / 2, -34);
  const arch = new THREE.ExtrudeGeometry(outline, {depth: 11, bevelEnabled: false, curveSegments: 24}).translate(0, -1, -5.5).rotateY(Math.PI / 2);
  const parts = mergeGeometries([arch, ...[-1, 1].flatMap((side) => [
    new THREE.BoxGeometry(0.9, 0.55, SPAN).translate(side * 5.6, -0.75, 0).toNonIndexed(),
    new THREE.BoxGeometry(5, 70, 4).translate(side * 2.6, -70, SPAN / 2).toNonIndexed(),
    ...Array.from({length: 7}, (_, number) => new THREE.BoxGeometry(0.5, 1.5, 0.8).translate(side * 5.6, 0.1, -SPAN / 2 + 2 + number * 4.3).toNonIndexed()),
  ])]);
  const COUNT = 16;
  const spans = instanced(parts, stone, COUNT);
  group.add(spans);
  const spot = new THREE.Object3D();
  function show(way, {broken = null, edge = EDGE_Z, speed = 11} = {}) {
    for (let number = 0; number < COUNT; number += 1) {
      const z = wrap(number * SPAN - way + 250, COUNT * SPAN) - 250;
      const fallen = broken ? broken(z) : Math.max(0, edge - 6 - (z + SPAN / 2)) / speed;
      const lean = ((number % 2) - 0.5) * 2;
      spot.position.set(lean * fallen * 2.5, -9 * fallen * fallen, z);
      spot.rotation.set(fallen * 0.34 * (number % 3 ? 1 : -0.6), 0, lean * fallen * 0.16);
      spot.scale.setScalar(1);
      spot.updateMatrix();
      spans.setMatrixAt(number, spot.matrix);
    }
    spans.instanceMatrix.needsUpdate = true;
  }
  return {group, show};
}

// A sea, of cloud or of water, far below or beside the line: lumps and hollows shaded by the light
export function buildSea() {
  const uniforms = {way: {value: 0}, now: {value: 0}, lit: {value: C(0xffffff)}, shade: {value: C(0x667788)}, fog: {value: C(0x99aabb)}, sunWay: {value: V(0, 1, 0)}, water: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `uniform float way, now, water; varying vec3 vSpot, vWorld; ${NOISE_GLSL}
      float tall(vec2 p) { return water > 0.5 ? (fbm(p * 0.07 + vec2(now * 0.14, now * 0.09)) - 0.5) * 2.4 + (grain(p * 0.33 + now * 0.5) - 0.5) * 0.35
                                                : pow(fbm(p * 0.02), 2.0) * 34.0 + fbm(p * 0.08 + now * 0.02) * 5.0; }
      void main() {
        vec3 spot = position;
        vec2 p = vec2(spot.x, spot.z + way);
        spot.y += tall(p);
        vSpot = vec3(p.x, spot.y - position.y, p.y);
        vec4 world = modelMatrix * vec4(spot, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform vec3 lit, shade, fog, sunWay; uniform float now, water; varying vec3 vSpot, vWorld; ${NOISE_GLSL}
      void main() {
        vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        vec3 sun = normalize(sunWay);
        vec3 view = normalize(cameraPosition - vWorld);
        vec3 colour;
        if (water > 0.5) {
          vec2 p = vSpot.xz * 0.55 + vec2(now * 0.6, now * 0.35);
          normal = normalize(normal + vec3(fbm(p) - 0.5, 0.0, fbm(p + 9.0) - 0.5) * 0.55);
          float mirror = pow(1.0 - max(dot(normal, view), 0.0), 4.0);
          colour = mix(shade, lit * 0.8, mirror * 0.8 + 0.08) + lit * pow(max(dot(reflect(-view, normal), sun), 0.0), 120.0) * 1.3;
        } else {
          float high = clamp(vSpot.y / 24.0 + (fbm(vSpot.xz * 0.13) - 0.5) * 0.5, 0.0, 1.0);
          colour = mix(shade, lit, clamp(high * 0.9 + dot(normalize(mix(vec3(0, 1, 0), normal, 0.35)), sun) * 0.45, 0.0, 1.0));
        }
        float far = length(vWorld - cameraPosition);
        gl_FragColor = vec4(mix(colour, fog, smoothstep(90.0, 520.0, far)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100, 280, 280).rotateX(-Math.PI / 2), material);
  mesh.frustumCulled = false;
  mesh.show = (y, way, t, {lit, shade, fog, sunWay, water = 0}) => {
    mesh.position.y = y;
    uniforms.way.value = way % 20000;
    uniforms.now.value = t;
    uniforms.lit.value.set(lit);
    uniforms.shade.value.set(shade);
    uniforms.fog.value.set(fog);
    uniforms.sunWay.value.set(...sunWay);
    uniforms.water.value = water;
  };
  return mesh;
}
