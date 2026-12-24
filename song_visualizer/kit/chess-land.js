// The land the battle stands on: a board whose 64 squares are columns that rise and sink, each with its own band, fire or
// water in the joints between them, the sky, three kinds of far hills and heaps of scrap at the board's edge. Snow, rain,
// mud and the glow in the wood under her foot are laid on the squares by their own shader.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {groundMap, hash, noise, saltMap, shadeMap, woodMap} from "./chess-mat.js";
import {clamp, mix} from "./song.js";

export const SQUARE = 16;
const TAU = Math.PI * 2;
export const SUN = new THREE.Vector3(-0.55, 0.62, 0.56).normalize();

export const buildSky = () => {
  const colour = (value) => ({value: new THREE.Color(value)});
  const uniforms = {top: colour(0x1f4a78), low: colour(0xf0a874), cloudLight: colour(0xffb880), cloudDark: colour(0x6b4557), sun: {value: SUN.clone()},
    glow: colour(0x99582a), cover: {value: 0.5}, high_: {value: 0.55}, stars: {value: 0}, disc: {value: 0}, time: {value: 0}};
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, low, cloudLight, cloudDark, sun, glow; uniform float cover, high_, stars, disc, time; varying vec3 vAt;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(vAt);
        float high = clamp(d.y, 0.0, 1.0);
        vec3 colour = mix(low, top, pow(high + 0.0001, 0.55));
        vec2 at = vec2(d.x * 3.4 - d.z * 1.7 + time * 0.012, high * 16.0);
        float cloud = soft(at) * 0.5 + soft(at * 2.3) * 0.33 + soft(at * 5.1) * 0.17;
        float bank = smoothstep(cover, cover + 0.22, cloud) * smoothstep(0.01, 0.07, high) * (1.0 - smoothstep(0.2, max(high_, 0.21), high));
        colour = mix(colour, mix(cloudDark, cloudLight, smoothstep(cover + 0.12, cover + 0.36, cloud)), bank);
        float toSun = max(0.0, dot(d, sun));
        colour += glow * pow(toSun, 16.0);
        colour = mix(colour, glow * 1.6 + 0.5, disc * smoothstep(0.9986, 0.999, toSun));
        vec2 star = vec2(atan(d.x, d.z) * 90.0, d.y * 150.0);
        colour += stars * step(0.985, chance(floor(star))) * smoothstep(0.35, 0.05, length(fract(star) - 0.5)) * smoothstep(0.04, 0.2, high);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), material);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return {sky, uniforms};
};

// the top of one column, with its own patch of the picture, turned by quarters, so no two squares look alike
const column = (n) => {
  const geometry = new THREE.BoxGeometry(SQUARE - 1.7, 14, SQUARE - 1.7).translate(0, -7, 0);
  const spot = geometry.attributes.position, uv = geometry.attributes.uv, quarter = Math.floor(hash(n) * 4);
  for (let k = 0; k < uv.count; k += 1) {
    let u = uv.getX(k) * 0.55, v = uv.getY(k) * 0.55;
    for (let q = 0; q < quarter; q += 1) [u, v] = [v, 0.55 - u];
    uv.setXY(k, u + hash(n + 1), v + hash(n + 2));
    // the corners are knocked a little, so no square is a perfect one
    if (spot.getY(k) > -1) spot.setXYZ(k, spot.getX(k) * (1 - hash(n * 9 + k) * 0.014), 0, spot.getZ(k) * (1 - hash(n * 7 + k) * 0.014));
  }
  geometry.computeVertexNormals();
  return geometry;
};

// what the weather and her foot lay on a square's top
const weathered = (material, state, grainLow, grainHigh) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, state);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLand;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvLand = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vLand; uniform float snow, wet, mud; uniform vec4 ember;
      float chanceL(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
      float softL(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chanceL(i), chanceL(i + vec2(1, 0)), f.x), mix(chanceL(i + vec2(0, 1)), chanceL(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      float grain = 1.0 - smoothstep(${grainLow}, ${grainHigh}, diffuseColor.r);
      float patchy = softL(vLand.xz * 0.21) * 0.65 + softL(vLand.xz * 0.83) * 0.35;
      float muddy = mud * smoothstep(0.5, 0.66, patchy);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.075, 0.035), muddy) * (1.0 - wet * 0.3);
      float white = smoothstep(1.02 - snow, 1.2 - snow, patchy + softL(vLand.xz * 2.7) * 0.18) * step(0.01, snow);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.77, 0.86), white);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.36, wet * smoothstep(0.62, 0.4, patchy));
      roughnessFactor = mix(roughnessFactor, 0.9, white);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      vec2 off = vLand.xz - ember.xy;
      float mine = (1.0 - smoothstep(ember.z - 0.6, ember.z, max(abs(off.x), abs(off.y))));
      float near = exp(-dot(off, off) / 70.0);
      totalEmissiveRadiance += vec3(1.0, 0.3, 0.04) * mine * ember.w * near * (grain * 1.7 + 0.1) * (0.7 + 0.5 * softL(vLand.xz * 0.6));`);
  };
  return material;
};

export const buildBoard = (m) => {
  const group = new THREE.Group(), far = new THREE.Group(), squares = [];
  group.add(far);                                                  // the far half, which can fold up on its own
  const wood = woodMap(), salt = saltMap();
  const state = {snow: {value: 0}, wet: {value: 0}, mud: {value: 0}, ember: {value: new THREE.Vector4(0, 0, 8, 0)}};
  const black = weathered(new THREE.MeshPhysicalMaterial({map: wood, bumpMap: wood, bumpScale: 0.8, roughness: 0.66, clearcoat: 0.14, clearcoatRoughness: 0.6}), state, "0.012", "0.045");
  const white = weathered(new THREE.MeshStandardMaterial({map: salt, color: 0xd8d0c4, bumpMap: salt, bumpScale: 0.5, roughness: 0.55}), state, "0.2", "0.36");
  // the flanks are lit by what runs in the joints, and their upper edge shines, so each square's height is read at once
  const flank = {glowColour: {value: new THREE.Color(0xff4d08)}};
  const side = new THREE.MeshStandardMaterial({color: 0x8a6450, roughness: 0.85, map: wood});
  side.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, flank);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float vDeep; varying vec3 vLand;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvDeep = transformed.y; vLand = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vDeep; varying vec3 vLand; uniform vec3 glowColour;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      totalEmissiveRadiance += glowColour * ((1.0 - smoothstep(-1.5, 3.5, vLand.y)) * 0.3 + smoothstep(-0.55, -0.15, vDeep) * 0.38);`);
  };
  for (let i = 0; i < 8; i += 1) for (let k = 0; k < 8; k += 1) {
    const n = i * 8 + k, top = (i + k) % 2 ? black : white;
    const mesh = new THREE.Mesh(column(n), [side, side, top, side, side, side]);
    mesh.position.set((i - 3.5) * SQUARE, 0, (k - 3.5) * SQUARE);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    (k < 4 ? far : group).add(mesh);
    // bands scattered over the board, so neighbours move against each other
    squares.push({mesh, band: (n * 23) % 64 / 63, x: mesh.position.x, z: mesh.position.z});
  }
  // the fire or the water deep in the joints
  const flow = {time: {value: 0}, beat: {value: 0}, deep: {value: new THREE.Color(0x290501)}, mid: {value: new THREE.Color(0xff4d08)}, hot: {value: new THREE.Color(1.5, 0.75, 0.2)}};
  const fire = new THREE.ShaderMaterial({
    uniforms: flow,
    vertexShader: "varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }",
    fragmentShader: `uniform float time, beat; uniform vec3 deep, mid, hot; varying vec3 vAt;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float run = soft(vAt.xz * 0.22 + vec2(time * 0.5, -time * 0.3)) * 0.65 + soft(vAt.xz * 0.7 - time * 0.8) * 0.35;
        vec3 colour = mix(deep, mid, smoothstep(0.35, 0.75, run));
        colour = mix(colour, hot, smoothstep(0.72, 0.95, run));
        gl_FragColor = vec4(colour * (0.85 + beat * 0.45), 1.0);
      }`,
  });
  for (const [half, parent] of [[-1, far], [1, group]]) {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(SQUARE * 8 - 2, SQUARE * 4 - 1).rotateX(-Math.PI / 2), fire);
    glow.position.set(0, -1.5, half * SQUARE * 2);
    parent.add(glow);
  }
  // `free(x, z)`: 0 where a square stays level since something stands on it, 1 where it moves with its band by all of its way
  const set = (t, song, beat, free) => {
    flow.time.value = t;
    flow.beat.value = beat;
    flank.glowColour.value.copy(flow.mid.value);
    // each band against the loudest of this moment, so quiet parts show their shape too; choruses rise highest
    const most = Math.max(...song.bandsAt(t)) + 0.05;
    const level = song.parts.findLast((part) => part.t <= t)?.level ?? 0.5;
    const tall = mix(6.2, 8.8, clamp((level - 0.55) / 0.2));
    for (const square of squares) {
      const high = Math.pow(clamp(song.bandAt(t, square.band) / most), 1.7);
      square.mesh.position.y = (high * tall - 0.9 + beat * 0.6) * free(square.x, square.z);
    }
  };
  // the height of the square under a place
  const heightAt = (x, z) => {
    const i = Math.floor(x / SQUARE) + 4, k = Math.floor(z / SQUARE) + 4;
    return i >= 0 && i < 8 && k >= 0 && k < 8 ? squares[i * 8 + k].mesh.position.y : 0;
  };
  return {group, far, set, heightAt, state, flow, squares};
};

// what stands far off, so no view ends in a bare horizon
export const buildFar = (m, shapes) => {
  const group = new THREE.Group();
  const object = new THREE.Object3D();
  const many = (geometry, material, places, parent = group) => {
    const mesh = new THREE.InstancedMesh(geometry, material, places.length);
    places.forEach(([x, y, z, size = 1, turn = [0, 0, 0]], n) => {
      object.position.set(x, y, z); object.rotation.set(...turn); object.scale.setScalar(size); object.updateMatrix();
      mesh.setMatrixAt(n, object.matrix);
    });
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  // the plain: drifts and cracks, so it is read as ground and what stands on it does not float
  const drifts = groundMap();
  drifts.repeat.set(17, 17);
  const earth = new THREE.MeshStandardMaterial({color: 0x6a4a38, roughness: 0.95, map: drifts, bumpMap: drifts, bumpScale: 3});
  const ground = new THREE.Mesh(new THREE.CircleGeometry(660, 72).rotateX(-Math.PI / 2), earth);
  ground.position.y = -12;
  group.add(ground);
  // the dark each thing lays on the plain: round where it stands, and long away from the sun; [x, z, radius, height]
  const layShade = (places) => {
    const map = shadeMap(), away = Math.atan2(SUN.z, -SUN.x), reach = Math.hypot(SUN.x, SUN.z) / SUN.y;
    const shade = new THREE.MeshBasicMaterial({map, color: 0x000000, opacity: 0.62, transparent: true, depthWrite: false});
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade, places.length * 2);
    places.forEach(([x, z, r, high], n) => {
      const long = high * reach;
      object.rotation.set(0, 0, 0); object.position.set(x, -11.9, z); object.scale.set(r * 3.6, 1, r * 3.6); object.updateMatrix();
      mesh.setMatrixAt(n * 2, object.matrix);
      object.rotation.set(0, away, 0); object.position.set(x + Math.cos(away) * long / 2, -11.85, z - Math.sin(away) * long / 2); object.scale.set(long + r * 2.6, 1, r * 2.8); object.updateMatrix();
      mesh.setMatrixAt(n * 2 + 1, object.matrix);
    });
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  // pawns in rows, towers with battlements behind them, far beyond the board's back edge
  const stone = new THREE.MeshPhysicalMaterial({color: 0xa89490, map: m.marble.map, roughness: 0.4, clearcoat: 0.5, envMapIntensity: 0.5});
  const pawnPlaces = Array.from({length: 24}, (_, n) => [(n % 12 - 5.5) * 17 + (n > 11 ? 8 : 0), -12, -96 - Math.floor(n / 12) * 26, 1.2]);
  const towerPlaces = [-175, -122, 128, 182].map((x, n) => [x, -12, -190 - (n % 2) * 24, 2.6]);
  many(shapes.pawn, stone, pawnPlaces);
  many(shapes.rook, stone, towerPlaces);
  const shadeList = [...pawnPlaces.map(([x, , z]) => [x, z, 5, 15]), ...towerPlaces.map(([x, , z]) => [x, z, 14, 46])];
  // heaps of scrap at the board's edge: tyres in leaning stacks, drums on their sides and bent sheets
  const tyres = [], sheets = [], drums = [];
  for (let heap = 0; heap < 26; heap += 1) {
    const a = heap / 26 * TAU + hash(heap) * 0.2, far = 104 + hash(heap + 1) * 40, x = Math.sin(a) * far, z = Math.cos(a) * far;
    if (z > 55 && Math.abs(x) < 70) continue;                           // none between the eye and the fight
    for (let pile = 0; pile < 4; pile += 1) {
      const s = heap * 31 + pile * 7, px = x + (hash(s) - 0.5) * 20, pz = z + (hash(s + 1) - 0.5) * 20, high = 2 + Math.floor(hash(s + 2) * 6), size = 0.8 + hash(s + 3) * 0.5;
      for (let k = 0; k < high; k += 1) tyres.push([px + (hash(s + k) - 0.5) * 2.6 + k * (hash(s + 4) - 0.5) * 2, -11 + (k + 0.5) * 2.4 * size, pz + (hash(s + k + 9) - 0.5) * 2.6, size, [Math.PI / 2 + (hash(s + k + 5) - 0.5) * 0.45, 0, 0]]);
      shadeList.push([px, pz, 4.6 * size, high * 2.4 * size]);
      drums.push([px + 6 * (hash(s + 5) - 0.5), -9 + hash(s + 6) * 2, pz + 5, size, [Math.PI / 2, hash(s + 7) * TAU, 0]]);
      sheets.push([px - 5, -8 + hash(s + 8) * 4, pz + (hash(s + 9) - 0.5) * 9, size, [hash(s + 10) * 1.2 - 0.6, hash(s + 11) * TAU, hash(s + 12) * 1.6 - 0.8]]);
    }
  }
  layShade(shadeList);
  // a tyre with its tread
  const tread = mergeGeometries([new THREE.TorusGeometry(3, 1.25, 10, 28), ...Array.from({length: 18}, (_, n) => new THREE.BoxGeometry(0.55, 0.55, 2.1).translate(0, 4.15, 0).rotateZ(n / 18 * TAU))]);
  many(tread, m.rubber, tyres);
  many(new THREE.CylinderGeometry(4, 4, 6, 24, 1, true, 0, 2.2), m.paints[1], sheets);
  many(new THREE.CylinderGeometry(2.2, 2.2, 6, 20), m.rust, drums);
  // three skylines: soft downs, sharp mountains and flat-topped rocks, each part of the song shows one
  const rock = new THREE.MeshStandardMaterial({color: 0x5a3a48, roughness: 1, side: THREE.BackSide, flatShading: true});
  const ring = (heightAt, tall) => {
    const hills = new THREE.CylinderGeometry(360, 420, tall, 480, 5, true), spot = hills.attributes.position;
    for (let n = 0; n < spot.count; n += 1) {
      const a = Math.atan2(spot.getX(n), spot.getZ(n)) + Math.PI, y = spot.getY(n), share = y / tall + 0.5;
      if (share > 0.05) spot.setY(n, -tall / 2 + share * tall * heightAt(a));
    }
    hills.computeVertexNormals();
    const mesh = new THREE.Mesh(hills, rock);
    mesh.position.y = tall / 2 - 14;
    group.add(mesh);
    return mesh;
  };
  const skylines = {
    downs: ring((a) => 0.25 + noise(a * 5, 2, 1024) * 0.55, 50),
    peaks: ring((a) => 0.12 + Math.abs(noise(a * 8, 5, 1024) - 0.5) * 1.3 + noise(a * 27, 7, 1024) * 0.25 + noise(a * 90, 9, 1024) * 0.08, 110),
    mesas: ring((a) => 0.2 + 0.7 * smooth(noise(a * 11, 13, 1024)) + noise(a * 70, 3, 1024) * 0.07, 80),
  };
  return {group, skylines, rock, earth, stone};
};
const smooth = (x) => { const s = Math.max(0, Math.min(1, (x - 0.46) * 7)); return s * s * (3 - 2 * s); };

// a soft puff with a torn edge, for smoke and dust
export const puffMap = () => {
  const picture = Object.assign(document.createElement("canvas"), {width: 128, height: 128}), pen = picture.getContext("2d"), data = pen.createImageData(128, 128);
  for (let y = 0; y < 128; y += 1) for (let x = 0; x < 128; x += 1) {
    const d = Math.hypot(x - 64, y - 64) / 64, torn = noise(x / 14, y / 14) * 0.6 + noise(x / 6, y / 6) * 0.4;
    data.data.set([255, 255, 255, Math.round(255 * Math.max(0, Math.min(1, (1 - d) * 1.8 - torn * 0.9)))], (y * 128 + x) * 4);
  }
  pen.putImageData(data, 0, 0);
  return new THREE.CanvasTexture(picture);
};
export const buildPuffs = (map, count, colour, opacity, glow = false) => {
  const group = new THREE.Group();
  for (let n = 0; n < count; n += 1) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map, color: colour, opacity, transparent: true, depthWrite: false,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, rotation: hash(n) * TAU}));
    group.add(sprite);
  }
  return group;
};
