// What covers the lands of `twoskies` and what falls between them: grass, woods, roofs, the sign, dust, rain, the eagle,
// the umbrella, the boat, tumbleweeds, a lone tree with its roots and the river that crosses the sky.
import * as THREE from "three";
import {GLSL_NOISE} from "./twoskies-noise.js";
import {BIOME, SKY_GLSL, lowHeight, upHeight} from "./twoskies-land.js";
import {buildRandom, clamp, mix} from "./song.js";

const TAU = Math.PI * 2;
const heightOf = (up) => (up > 0 ? lowHeight : upHeight);

// how much of a biome a land wears now, for props that grow in and go
const WEIGHT_GLSL = "float wears(vec3 m, int b) { return mix(float(int(m.x) == b), float(int(m.y) == b), m.z); }";

// ---- grass: blades along the herd's track, bent by the wind and pushed over and back on each kick ----
export function buildGrass(shared, up, {count = 130000, seed = 3} = {}) {
  const random = buildRandom(seed);
  const height = heightOf(up);
  const blade = new THREE.PlaneGeometry(1, 1, 1, 4).translate(0, 0.5, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = blade.index;
  geometry.setAttribute("position", blade.attributes.position);
  const spot = new Float32Array(count * 4), look = new Float32Array(count * 4);
  for (let k = 0; k < count; k += 1) {
    // tufts, dense about the track
    const clump = Math.floor(k / 14);
    const chance = buildRandom(seed * 1000 + clump + 1);
    const x = -70 + chance() * 300 + (random() - 0.5) * 0.7;
    const z = (chance() < 0.5 ? -1 : 1) * Math.pow(chance(), 1.5) * 62 + (random() - 0.5) * 0.7;
    spot.set([x, height(x, z), z, chance()], k * 4);
    look.set([random() * TAU, 0.3 + random() * 0.55, random(), chance()], k * 4);
  }
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spot, 4));
  geometry.setAttribute("aLook", new THREE.InstancedBufferAttribute(look, 4));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, uUp: {value: up}, uMine: up > 0 ? shared.uLowBiome : shared.uUpBiome, uSway: {value: 0}, uGrow: {value: 1}}, side: THREE.DoubleSide,
    vertexShader: `${WEIGHT_GLSL} attribute vec4 aSpot, aLook; uniform float uTime, uUp, uH, uSway, uGrow; uniform vec3 uMine;
      varying vec3 vAt; varying float vHigh, vTone, vKind;
      void main() {
        float grass = wears(uMine, ${BIOME.grass});
        float dry = wears(uMine, ${BIOME.desert}) * step(0.86, aSpot.w) + wears(uMine, ${BIOME.snow}) * step(0.93, aSpot.w) + wears(uMine, ${BIOME.wood}) * step(0.7, aSpot.w);
        float grown = grass + dry * 0.7;
        // short where the herd goes, so that every leg is seen whole down to its hoof
        float high = aLook.y * grown * (0.7 + aSpot.w * 0.6) * uGrow * mix(0.26, 1.0, smoothstep(17.0, 30.0, abs(aSpot.z)));
        float s = position.y;
        float a = aLook.x;
        vec2 side = vec2(cos(a), sin(a));
        float wind = sin(uTime * 2.1 - aSpot.x * 0.22 - aSpot.z * 0.1 + aLook.z) * 0.22 + sin(uTime * 3.7 - aSpot.x * 0.6) * 0.08;
        float bend = (wind + uSway * 0.45 + (aLook.z - 0.5) * 0.7) * s * s;
        vec3 p = vec3(aSpot.x, aSpot.y, aSpot.z);
        p.xz += side * position.x * 0.03 * (1.0 - s * 0.9) * step(0.001, high) + vec2(bend, bend * 0.35 + (aLook.w - 0.5) * s * s * 0.5) * high;
        p.y += s * high * (1.0 - abs(bend) * 0.3);
        if (uUp < 0.0) p.y = uH - p.y;
        vAt = p; vHigh = s; vTone = aLook.w; vKind = step(0.5, grass);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} uniform float uUp; varying vec3 vAt; varying float vHigh, vTone, vKind;
      void main() {
        vec3 albedo = mix(mix(vec3(0.21, 0.12, 0.045), vec3(0.45, 0.3, 0.13), vTone), mix(vec3(0.07, 0.13, 0.035), vec3(0.23, 0.27, 0.09), vTone), vKind);
        albedo *= 0.35 + vHigh * 1.0;
        vec3 view = normalize(vAt - cameraPosition);
        float through = pow(max(dot(view, normalize(uSunDir)), 0.0), 3.0);
        vec3 colour = albedo * (uSunCol * (1.15 + through * 2.6 * vHigh) + uSkyCol * 1.3);
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

// ---- leaves: a crown of many small cut leaves ----
function crownGeometry(seed, leaves = 700) {
  const random = buildRandom(seed);
  const place = [], normal = [], uv = [], index = [];
  const lumps = Array.from({length: 9}, () => [(random() - 0.5) * 1.3, 0.2 + random() * 1.1, (random() - 0.5) * 1.3, 0.34 + random() * 0.3]);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), out = new THREE.Vector3(), mid = new THREE.Vector3();
  for (let k = 0; k < leaves; k += 1) {
    const [cx, cy, cz, r] = lumps[k % lumps.length];
    out.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    mid.copy(out).multiplyScalar(r * (0.65 + random() * 0.4)).add(new THREE.Vector3(cx, cy + 0.55, cz));
    a.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(0.075 + random() * 0.05);
    b.crossVectors(a, out).normalize().multiplyScalar(a.length() * 0.7);
    const first = place.length / 3;
    for (const [u, v] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
      place.push(mid.x + a.x * u + b.x * v, mid.y + a.y * u + b.y * v, mid.z + a.z * u + b.z * v);
      normal.push(out.x, out.y, out.z);
      uv.push(random(), k / leaves);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

const PLANT_VERTEX = `attribute float aTone; uniform float uTime, uGrow; varying vec3 vAt, vNormal_; varying float vTone, vDeep;
  void main() {
    vec4 p = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
    vec4 at = modelMatrix * p; vAt = at.xyz; vNormal_ = normalize(mat3(modelMatrix) * n); vTone = uv.y * 0.3; vDeep = position.y;
    #ifdef USE_INSTANCING_COLOR
      vTone = instanceColor.r;
    #endif
    gl_Position = projectionMatrix * viewMatrix * at;
  }`;

export function leafMaterial(shared, up, autumn) {
  return new THREE.ShaderMaterial({
    uniforms: {...shared, uUp: {value: up}, uAutumn: autumn, uGrow: {value: 1}}, side: THREE.DoubleSide,
    vertexShader: PLANT_VERTEX,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} uniform float uUp, uAutumn; varying vec3 vAt, vNormal_; varying float vTone, vDeep;
      void main() {
        float tone = fract(vTone * 3.7 + noise(vAt * 2.5) * 0.35);
        vec3 green = mix(vec3(0.035, 0.075, 0.025), vec3(0.14, 0.19, 0.06), tone);
        vec3 fall = mix(mix(vec3(0.24, 0.05, 0.015), vec3(0.45, 0.17, 0.025), smoothstep(0.2, 0.6, tone)), vec3(0.55, 0.35, 0.06), smoothstep(0.65, 0.95, tone));
        vec3 albedo = mix(green, fall, uAutumn) * (0.45 + smoothstep(0.0, 1.7, vDeep) * 0.75);
        vec3 n = normalize(vNormal_);
        vec3 sun = normalize(vec3(uSunDir.x, uSunDir.y * uUp, uSunDir.z));
        float lit = max(dot(n, sun) * 0.6 + 0.4, 0.0);
        float through = pow(max(dot(normalize(vAt - cameraPosition), normalize(uSunDir)), 0.0), 4.0);
        vec3 colour = albedo * (uSunCol * (lit * 1.7 + through * 2.0) + uSkyCol * 1.1);
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`,
  });
}

export function barkMaterial(shared, up, tone = [0.075, 0.048, 0.033]) {
  return new THREE.ShaderMaterial({
    uniforms: {...shared, uUp: {value: up}, uGrow: {value: 1}, uTone: {value: new THREE.Color(...tone)}}, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vAt, vNormal_, vLocal;
      void main() {
        vec4 p = vec4(position, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vec4 at = modelMatrix * p; vAt = at.xyz; vLocal = position; vNormal_ = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} uniform float uUp; uniform vec3 uTone; varying vec3 vAt, vNormal_, vLocal;
      void main() {
        float grain = noise(vLocal * vec3(22.0, 3.0, 22.0)) * 0.6 + noise(vLocal * vec3(60.0, 9.0, 60.0)) * 0.4;
        vec3 n = normalize(vNormal_ + (grain - 0.5) * 0.7);
        vec3 sun = normalize(vec3(uSunDir.x, uSunDir.y * uUp, uSunDir.z));
        vec3 colour = uTone * (0.45 + grain * 1.1) * (uSunCol * max(dot(n, sun), 0.0) * 2.2 + uSkyCol * 1.1 + uLandCol * 0.5);
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`,
  });
}

// woods: groves of trees on a land
export function buildWoods(shared, up, {count = 520, seed = 9} = {}) {
  const random = buildRandom(seed);
  const height = heightOf(up);
  const autumn = {value: 0};
  const trunk = new THREE.CylinderGeometry(0.07, 0.16, 1.1, 7).translate(0, 0.45, 0);
  const crowns = [crownGeometry(seed + 1), crownGeometry(seed + 2)];
  const spots = [];
  for (let g = 0; spots.length < count; g += 1) {
    const gx = -260 + random() * 640, gz = (random() < 0.5 ? -1 : 1) * (16 + Math.pow(random(), 1.3) * 260);
    for (let k = 0; k < 14 && spots.length < count; k += 1) {
      const x = gx + (random() - 0.5) * 34, z = gz + (random() - 0.5) * 34;
      if (Math.abs(z) > 13) spots.push({x, z, size: (2.2 + random() * 3.4) * (up < 0 && Math.abs(z) > 40 ? 1.9 : 1), turn: random() * TAU, tone: random()});
    }
  }
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const colour = new THREE.Color();
  const meshes = [new THREE.InstancedMesh(trunk, barkMaterial(shared, up), count), ...crowns.map((crown) => new THREE.InstancedMesh(crown, leafMaterial(shared, up, autumn), count / 2))];
  meshes.forEach((mesh) => { mesh.frustumCulled = false; group.add(mesh); });
  let last = -1;
  const bent = new THREE.Vector3(), turned = new THREE.Quaternion(), spin = new THREE.Quaternion();
  const over = new THREE.Vector3(0, 1, 0);
  // `ride(spot, height, place, turn)` moves a tree with a land that bends, and says whether it is still on it
  group.show = (grown, isAutumn, ride = null) => {
    group.visible = grown > 0.01;
    autumn.value = isAutumn;
    if (!ride && Math.abs(grown - last) < 1e-4) return;
    last = ride ? -1 : grown;
    spots.forEach((spot, k) => {
      const size = spot.size * grown, y = height(spot.x, spot.z) - 0.2;
      dummy.position.set(spot.x, up > 0 ? y : -y, spot.z);
      dummy.rotation.set(0, spot.turn, 0);
      dummy.scale.set(size, up > 0 ? size : -size, size);
      if (ride) {
        const on = ride(spot, y, bent, turned);
        dummy.position.set(bent.x, up > 0 ? bent.y : -bent.y, bent.z);
        dummy.quaternion.copy(turned).multiply(spin.setFromAxisAngle(over, spot.turn));
        if (!on) dummy.scale.setScalar(0);
        else dummy.scale.multiplyScalar(0.7);
      }
      dummy.updateMatrix();
      meshes[0].setMatrixAt(k, dummy.matrix);
      meshes[1 + (k % 2)].setMatrixAt(k >> 1, dummy.matrix);
      meshes[1 + (k % 2)].setColorAt(k >> 1, colour.setScalar(spot.tone));
    });
    meshes.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; });
  };
  return group;
}

// ---- a city's roofs: houses with steep roofs, chimneys and lit panes ----
export function buildRoofs(shared, up, {count = 900, seed = 13} = {}) {
  const random = buildRandom(seed);
  const height = heightOf(up);
  const wall = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const gable = new THREE.Shape([new THREE.Vector2(-0.56, 0), new THREE.Vector2(0.56, 0), new THREE.Vector2(0, 0.6)]);
  const roof = new THREE.ExtrudeGeometry(gable, {depth: 1.06, bevelEnabled: false}).translate(0, 0, -0.53);
  const chimney = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const material = (kind) => new THREE.ShaderMaterial({
    uniforms: {...shared, uUp: {value: up}, uKind: {value: kind}},
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vAt, vNormal_, vLocal, vSize; varying float vSeed;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.0);
        vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec4 at = modelMatrix * p; vAt = at.xyz; vLocal = position; vSeed = float(gl_InstanceID);
        vNormal_ = normalize(mat3(instanceMatrix) * (normal / (vSize * vSize)));
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} uniform float uUp, uKind; varying vec3 vAt, vNormal_, vLocal, vSize; varying float vSeed;
      void main() {
        vec3 n = normalize(vNormal_);
        float one = hash(vec3(vSeed, 3.0, 1.0));
        vec3 m = vLocal * vSize;
        float grain = noise(m * 3.0) * 0.5 + noise(m * 11.0) * 0.5;
        vec3 albedo, glow = vec3(0.0);
        if (uKind < 0.5) {
          albedo = mix(vec3(0.24, 0.18, 0.16), vec3(0.42, 0.32, 0.24), one) * (0.75 + grain * 0.5);
          float across = abs(vNormal_.x) > 0.6 ? m.z : m.x;
          vec2 pane = vec2(across / 1.5, m.y / 2.1);
          vec2 f = abs(fract(pane) - 0.5);
          float win = step(f.x, 0.17) * step(f.y, 0.24) * step(0.6, m.y) * step(abs(n.y), 0.5);
          float on = step(0.66, hash(vec3(floor(pane), vSeed)));
          albedo = mix(albedo, vec3(0.025, 0.03, 0.045), win);
          glow = vec3(1.1, 0.62, 0.22) * win * on * 0.9;
        } else if (uKind < 1.5) {
          vec2 tile = vec2(m.z * 3.2, m.y * 4.2);
          tile.x += step(1.0, mod(tile.y, 2.0)) * 0.5;
          float edge = smoothstep(0.0, 0.25, fract(tile.y)) * (0.8 + 0.2 * smoothstep(0.0, 0.12, fract(tile.x)));
          albedo = (one < 0.6 ? vec3(0.13, 0.1, 0.14) : one < 0.82 ? vec3(0.25, 0.085, 0.055) : vec3(0.1, 0.12, 0.15)) * (0.55 + edge * 0.6) * (0.75 + hash(vec3(floor(tile), vSeed)) * 0.5);
        } else albedo = vec3(0.17, 0.08, 0.06) * (0.7 + grain * 0.6);
        vec3 sun = normalize(vec3(uSunDir.x, uSunDir.y * uUp, uSunDir.z));
        vec3 colour = albedo * (uSunCol * max(dot(n, sun), 0.0) * 2.4 + mix(uUpCol * 0.6, uSkyCol * 1.5, n.y * uUp * 0.5 + 0.5)) + glow;
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`,
  });
  const meshes = [new THREE.InstancedMesh(wall, material(0), count), new THREE.InstancedMesh(roof, material(1), count), new THREE.InstancedMesh(chimney, material(2), count)];
  const group = new THREE.Group();
  meshes.forEach((mesh) => { mesh.frustumCulled = false; group.add(mesh); });
  const spots = [];
  for (let k = 0; spots.length < count; k += 1) {
    const x = -330 + (k % 46) * 14.5 + (random() - 0.5) * 5, z = -165 + Math.floor(k / 46) * 16 + (random() - 0.5) * 6 + Math.sin(k % 46 * 0.5) * 12;
    spots.push({x, z, wide: 7 + random() * 5, high: 6 + Math.pow(random(), 2) * 16, long: 9 + random() * 7,turn: (random() - 0.5) * 0.45 + (random() < 0.2 ? Math.PI / 2 : 0)});
  }
  const dummy = new THREE.Object3D();
  let last = -1;
  group.show = (grown) => {
    group.visible = grown > 0.01;
    if (Math.abs(grown - last) < 1e-4) return;
    last = grown;
    const flip = up > 0 ? 1 : -1;
    spots.forEach((spot, k) => {
      const base = height(spot.x, spot.z) - 1;
      const y = (v) => (up > 0 ? v : -v);
      const high = spot.high * grown;
      dummy.position.set(spot.x, y(base), spot.z);
      dummy.rotation.set(0, spot.turn, 0);
      dummy.scale.set(spot.wide, high * flip, spot.long);
      dummy.updateMatrix();
      meshes[0].setMatrixAt(k, dummy.matrix);
      dummy.position.y = y(base + high);
      dummy.scale.set(spot.wide, spot.wide * 0.8 * grown * flip, spot.long);
      dummy.updateMatrix();
      meshes[1].setMatrixAt(k, dummy.matrix);
      dummy.position.set(spot.x + Math.sin(spot.turn) * spot.long * 0.3, y(base + high), spot.z + Math.cos(spot.turn) * spot.long * 0.3);
      dummy.scale.set(0.9 * grown, spot.wide * 0.6 * grown * flip, 0.9 * grown);
      dummy.updateMatrix();
      meshes[2].setMatrixAt(k, dummy.matrix);
    });
    meshes.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
  };
  return group;
}

// ---- the sign at the track: two old posts and a board of weathered planks ----
export function buildSign(shared) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 448;
  const pen = canvas.getContext("2d");
  const random = buildRandom(23);
  for (let plank = 0; plank < 3; plank += 1) {
    const top = plank * 150;
    pen.fillStyle = ["#4b3728", "#564030", "#443124"][plank];
    pen.fillRect(0, top, 1024, 148);
    for (let k = 0; k < 260; k += 1) {
      const y = top + random() * 148, x = random() * 1100 - 80;
      pen.strokeStyle = random() < 0.6 ? `rgba(20,11,6,${0.2 + random() * 0.4})` : `rgba(170,140,108,${0.08 + random() * 0.2})`;
      pen.lineWidth = 0.6 + random() * 2.6;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.bezierCurveTo(x + 60, y + random() * 10 - 5, x + 130, y + random() * 10 - 5, x + 80 + random() * 300, y + random() * 8 - 4);
      pen.stroke();
    }
    pen.fillStyle = "#1b120c";
    pen.fillRect(0, top + 147, 1024, 3);
    for (const x of [46, 978]) { pen.beginPath(); pen.arc(x, top + 74, 9, 0, TAU); pen.fill(); }
  }
  pen.font = "bold 232px Georgia, 'Times New Roman', serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "rgba(20,10,5,0.75)";
  pen.fillText("PJ ABSI", 518, 236);
  pen.fillStyle = "#f2e2bd";
  pen.fillText("PJ ABSI", 510, 228);
  // the paint has flaked here and there
  for (let k = 0; k < 900; k += 1) {
    pen.fillStyle = `rgba(75,55,40,${0.25 + random() * 0.5})`;
    pen.fillRect(80 + random() * 860, 130 + random() * 200, 1 + random() * 5, 1 + random() * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const board = new THREE.ShaderMaterial({
    uniforms: {...shared, uMap: {value: texture}},
    vertexShader: "varying vec2 vUv; varying vec3 vAt, vNormal_; void main() { vUv = uv; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} uniform sampler2D uMap; varying vec2 vUv; varying vec3 vAt, vNormal_;
      void main() {
        vec3 albedo = texture2D(uMap, vUv).rgb;
        vec3 n = normalize(vNormal_);
        vec3 colour = albedo * (uSunCol * (max(dot(n, normalize(uSunDir)), 0.0) * 0.55 + 0.3) + uSkyCol * 0.7 + uLandCol * 0.35);
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`,
  });
  const wood = barkMaterial(shared, 1, [0.12, 0.085, 0.06]);
  const group = new THREE.Group();
  const face = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.27, 0.1), [wood, wood, wood, wood, board, wood]);
  face.position.y = 1.85;
  group.add(face);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 2.6, 9), wood);
    post.position.set(side * 1.15, 1.15, -0.13);
    post.rotation.z = side * 0.025;
    group.add(post);
  }
  return group;
}

// ---- soft puffs: dust, snow and the dust columns behind the herd ----
export function buildDust(shared, count = 2400) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.attributes.position);
  geometry.setAttribute("uv", quad.attributes.uv);
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const look = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  geometry.setAttribute("aSpot", spot);
  geometry.setAttribute("aLook", look);
  const material = new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aSpot, aLook; varying vec2 vUv; varying vec4 vLook; varying vec3 vAt;
      void main() {
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 at = aSpot.xyz + (right * position.x + up * position.y) * aSpot.w;
        vUv = uv; vLook = aLook; vAt = at;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} varying vec2 vUv; varying vec4 vLook; varying vec3 vAt;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float body = fbm(vec3(vUv * 4.0 + vAt.xz * 0.35, vAt.y));
        float a = smoothstep(1.0, 0.15, r + (body - 0.5) * 0.9) * vLook.w * smoothstep(0.35, 0.7, body + 0.1) * smoothstep(1.2, 5.0, distance(cameraPosition, vAt));
        if (a < 0.004) discard;
        float toward = pow(max(dot(normalize(vAt - cameraPosition), normalize(uSunDir)), 0.0), 4.0);
        vec3 colour = vLook.rgb * (uSunCol * (0.55 + toward * 1.6 + (vUv.y - 0.5) * 0.5) + uSkyCol * 0.8);
        gl_FragColor = vec4(hazed(colour, vAt), a);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  let used = 0;
  mesh.begin = () => { used = 0; };
  mesh.puff = (x, y, z, size, colour, alpha) => {
    if (used >= count || alpha <= 0.005) return;
    spot.array.set([x, y, z, size], used * 4);
    look.array.set([colour[0], colour[1], colour[2], alpha], used * 4);
    used += 1;
  };
  mesh.end = () => { geometry.instanceCount = used; spot.needsUpdate = true; look.needsUpdate = true; mesh.visible = used > 0; };
  return mesh;
}

// ---- streaks and grains that fly: rain, and sand or water that falls upward ----
export function buildStreaks(shared, count, {seed = 4, colour = 0xbfd0e0, long = 1.6, wide = 0.015, box = [60, 40, 60], alpha = 0.3} = {}) {
  const random = buildRandom(seed);
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.attributes.position);
  const spot = new Float32Array(count * 4);
  for (let k = 0; k < count; k += 1) spot.set([random(), random(), random(), random()], k * 4);
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spot, 4));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    uniforms: {...shared, uCentre: {value: new THREE.Vector3()}, uWay: {value: 0}, uAlpha: {value: alpha}, uColour: {value: new THREE.Color(colour)},
      uBox: {value: new THREE.Vector3(...box)}, uSize: {value: new THREE.Vector2(wide, long)}, uDown: {value: -1}},
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aSpot; uniform vec3 uCentre, uBox; uniform vec2 uSize; uniform float uWay, uDown; varying vec2 vAt_; varying vec3 vAt;
      void main() {
        vec3 p = aSpot.xyz * uBox;
        p.y += uWay * uDown * (0.7 + aSpot.w * 0.6);
        p = mod(p - uCentre + uBox * 0.5, uBox) - uBox * 0.5 + uCentre;
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - p));
        vec3 at = p + side * position.x * uSize.x + vec3(0.0, -uDown * position.y * uSize.y * (0.5 + aSpot.w), 0.0);
        vAt_ = position.xy; vAt = at;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `uniform vec3 uColour; uniform float uAlpha; varying vec2 vAt_; varying vec3 vAt;
      void main() {
        float a = uAlpha * (1.0 - abs(vAt_.x) * 2.0) * sin(clamp(vAt_.y, 0.0, 1.0) * 3.14159) * smoothstep(1.5, 6.0, distance(cameraPosition, vAt));
        gl_FragColor = vec4(uColour, a);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.show = (centre, way, share = 1, down = -1) => {
    material.uniforms.uCentre.value.set(...centre);
    material.uniforms.uWay.value = way;
    material.uniforms.uAlpha.value = alpha * share;
    material.uniforms.uDown.value = down;
    mesh.visible = share > 0.01;
  };
  return mesh;
}

const paint = (shared, colour, {rough = 0.6, grain = 3} = {}) => new THREE.ShaderMaterial({
  uniforms: {...shared, uTone: {value: new THREE.Color(colour)}, uRough: {value: rough}, uGrain: {value: grain}}, side: THREE.DoubleSide,
  vertexShader: "varying vec3 vAt, vNormal_, vLocal; void main() { vLocal = position; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * at; }",
  fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} uniform vec3 uTone; uniform float uRough, uGrain; varying vec3 vAt, vNormal_, vLocal;
    void main() {
      vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt);
      if (dot(n, view) < 0.0) n = -n;
      float g = noise(vLocal * uGrain * vec3(1.0, 6.0, 6.0)) * 0.6 + noise(vLocal * uGrain * 14.0) * 0.4;
      vec3 sun = normalize(uSunDir);
      vec3 colour = uTone * (0.75 + g * 0.5) * (uSunCol * max(dot(n, sun) * 0.85 + 0.15, 0.0) * 1.9 + mix(uLandCol, uSkyCol, n.y * 0.5 + 0.5) * 1.3);
      colour += uSunCol * pow(max(dot(n, normalize(sun + view)), 0.0), 30.0) * (1.0 - uRough) * 0.5;
      gl_FragColor = vec4(hazed(colour, vAt), 1.0);
    }`,
});

// a red umbrella: a shallow dome with a scalloped rim, a wooden stick with a crook
export function buildUmbrella(shared) {
  const geometry = new THREE.SphereGeometry(1, 64, 20, 0, TAU, 0, Math.PI * 0.36);
  const place = geometry.attributes.position;
  for (let k = 0; k < place.count; k += 1) {
    const x = place.getX(k), y = place.getY(k), z = place.getZ(k);
    const low = clamp((1 - y) / (1 - Math.cos(Math.PI * 0.36)));
    const scallop = Math.abs(Math.sin(Math.atan2(z, x) * 4));
    place.setXYZ(k, x * (1 - 0.06 * (1 - scallop) * low), (y - 0.5) * 0.8 + scallop * 0.09 * low * low, z * (1 - 0.06 * (1 - scallop) * low));
  }
  geometry.computeVertexNormals();
  const group = new THREE.Group();
  const wood = paint(shared, 0x5a351c, {rough: 0.4});
  group.add(new THREE.Mesh(geometry, paint(shared, 0x9c1a12, {rough: 0.7, grain: 8})));
  const stick = new THREE.CatmullRomCurve3([[0, 0.48, 0], [0, -0.7, 0], [0.03, -0.86, 0], [0.16, -0.88, 0], [0.19, -0.74, 0]].map((p) => new THREE.Vector3(...p)));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(stick, 40, 0.026, 8), wood));
  return group;
}

// a rowing boat: a hull of planks, two thwarts and its oars
export function buildBoat(shared) {
  const NX = 40, NY = 14;
  const place = [], index = [];
  for (let i = 0; i <= NX; i += 1) {
    const s = i / NX * 2 - 1;    // stern to bow
    const beam = 0.68 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s + 0.12) / 1.12, 2.4)), 0.8) + 0.015;
    const sheer = 0.5 + 0.2 * s * s;
    for (let j = 0; j <= NY; j += 1) {
      const a = j / NY * 2 - 1;
      const round = Math.pow(Math.abs(a), 2.3);
      place.push(s * 1.75, round * sheer + (s > 0.75 ? (s - 0.75) * 0.6 * (1 - round) : 0), a * beam);
    }
  }
  for (let i = 0; i < NX; i += 1) for (let j = 0; j < NY; j += 1) {
    const a = i * (NY + 1) + j, b = a + NY + 1;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  hull.setIndex(index);
  hull.computeVertexNormals();
  const group = new THREE.Group();
  const wood = paint(shared, 0x8a6238, {grain: 4}), dark = paint(shared, 0x6e3322, {grain: 5});
  group.add(new THREE.Mesh(hull, dark));
  for (const side of [-1, 1]) {
    const rim = Array.from({length: 21}, (_, k) => {
      const i = k * 2;
      return new THREE.Vector3().fromArray(place, (i * (NY + 1) + (side > 0 ? NY : 0)) * 3);
    });
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim), 60, 0.035, 7), wood));
    const oar = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 7).rotateX(Math.PI / 2), wood);
    const blade = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8).scale(0.09, 0.02, 0.32), wood);
    blade.position.z = side * 1.15;
    oar.add(shaft, blade);
    oar.position.set(-0.1, 0.55, side * 1.0);
    oar.rotation.x = side * 0.15;
    group.add(oar);
  }
  for (const x of [-0.6, 0.45]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 1.15), wood);
    seat.position.set(x, 0.38, 0);
    group.add(seat);
  }
  return group;
}

// a tumbleweed: thin stems that curl about a ball
export function buildTumbleweed(shared, seed) {
  const random = buildRandom(seed);
  const material = paint(shared, 0x7a5a36);
  const group = new THREE.Group();
  for (let k = 0; k < 90; k += 1) {
    const at = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(0.3 + random() * 0.25);
    const list = [at.clone().multiplyScalar(0.2)];
    for (let s = 0; s < 4; s += 1) {
      at.add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.42)).clampLength(0.2, 0.62);
      list.push(at.clone());
    }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(list), 16, 0.007, 4), material));
  }
  return group;
}

// a lone tree torn out with its roots: crooked limbs, a crown of leaves, roots that taper to hairs
export function buildLoneTree(shared, seed = 31) {
  const random = buildRandom(seed);
  const group = new THREE.Group();
  const bark = barkMaterial(shared, 1, [0.09, 0.062, 0.042]);
  const limb = (list, from, to) => {
    const curve = new THREE.CatmullRomCurve3(list);
    const geometry = new THREE.TubeGeometry(curve, 24, 1, 7);
    const place = geometry.attributes.position;
    const centre = new THREE.Vector3(), at = new THREE.Vector3();
    for (let i = 0; i <= 24; i += 1) {
      curve.getPointAt(i / 24, centre);
      const r = mix(from, to, i / 24);
      for (let j = 0; j <= 7; j += 1) {
        const k = i * 8 + j;
        at.fromBufferAttribute(place, k).sub(centre).multiplyScalar(r).add(centre);
        place.setXYZ(k, at.x, at.y, at.z);
      }
    }
    group.add(new THREE.Mesh(geometry, bark));
  };
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const wander = (from, toward, steps, rough) => {
    const list = [from.clone()];
    const at = from.clone();
    for (let k = 0; k < steps; k += 1) {
      at.addScaledVector(toward, 1 / steps).add(v(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(rough));
      list.push(at.clone());
    }
    return list;
  };
  limb([v(0, 0, 0), v(0.1, 0.9, 0.05), v(-0.05, 1.8, 0), v(0.12, 2.5, -0.05)], 0.3, 0.17);
  const autumn = {value: 1};
  const leaves = leafMaterial(shared, 1, autumn);
  for (let k = 0; k < 6; k += 1) {
    const angle = k * 2.4 + random(), start = v(0.02, 1.5 + k * 0.2, 0);
    const list = wander(start, v(Math.cos(angle) * 1.4, 0.8 + random() * 0.6, Math.sin(angle) * 1.4), 4, 0.35);
    limb(list, 0.13, 0.025);
    const crown = new THREE.Mesh(crownGeometry(seed + k, 420), leaves);
    crown.position.copy(list.at(-1)).y -= 0.7;
    crown.scale.setScalar(0.75);
    group.add(crown);
  }
  for (let k = 0; k < 11; k += 1) {
    const angle = k * 1.7 + random(), reach = 0.7 + random() * 1.1;
    const list = wander(v(0, 0.15, 0), v(Math.cos(angle) * reach, -0.35 - random() * 0.8, Math.sin(angle) * reach), 6, 0.3);
    limb(list, 0.11, 0.008);
    for (let h = 0; h < 3; h += 1) limb(wander(list[2 + h], v(random() - 0.5, -0.45, random() - 0.5), 4, 0.18), 0.022, 0.003);
  }
  const soil = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 4), barkMaterial(shared, 1, [0.11, 0.055, 0.03]));
  const place = soil.geometry.attributes.position;
  for (let k = 0; k < place.count; k += 1) {
    const x = place.getX(k), y = place.getY(k), z = place.getZ(k);
    const rough = 1 + Math.sin(x * 19 + y * 11) * Math.sin(z * 17 - y * 7) * 0.4;
    place.setXYZ(k, x * rough * 1.3, y * rough * 0.65, z * rough * 1.3);
  }
  soil.geometry.computeVertexNormals();
  group.add(soil);
  return group;
}

// the eagle, built from layers of feathers; it flies along +x, and its wings beat
export function buildEagle(shared) {
  const group = new THREE.Group();
  const brown = paint(shared, 0x2b170c, {grain: 9}), dark = paint(shared, 0x130b08, {grain: 9}), pale = paint(shared, 0xb89c72, {grain: 12}), gold = paint(shared, 0xc08a1e, {rough: 0.4});
  const ball = (material, x, y, z, sx, sy, sz, into = group) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    into.add(mesh);
    return mesh;
  };
  ball(brown, 0, 0, 0, 0.5, 0.17, 0.19);
  ball(brown, 0.3, 0.02, 0, 0.26, 0.15, 0.15);
  ball(pale, 0.55, 0.07, 0, 0.14, 0.1, 0.095);
  ball(gold, 0.69, 0.055, 0, 0.075, 0.042, 0.035);
  ball(dark, 0.755, 0.025, 0, 0.022, 0.035, 0.02);
  for (const side of [-1, 1]) ball(dark, 0.63, 0.095, side * 0.07, 0.02, 0.02, 0.012);
  const feather = (long, wide) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -wide / 2);
    shape.bezierCurveTo(long * 0.5, -wide * 0.65, long * 0.92, -wide * 0.4, long, 0);
    shape.bezierCurveTo(long * 0.92, wide * 0.4, long * 0.5, wide * 0.6, 0, wide / 2);
    return new THREE.ShapeGeometry(shape, 8).rotateX(Math.PI / 2);
  };
  for (let k = -5; k <= 5; k += 1) {
    const one = new THREE.Mesh(feather(0.55 - Math.abs(k) * 0.015, 0.11), k % 2 ? brown : dark);
    one.position.set(-0.38, 0.005 * (k % 2), 0);
    one.rotation.y = Math.PI + k * 0.085;
    group.add(one);
  }
  const wings = [-1, 1].map((side) => {
    const inner = new THREE.Group(), outer = new THREE.Group();
    inner.position.set(0.1, 0.06, side * 0.12);
    outer.position.set(0, 0, side * 0.62);
    const lay = (into, material, x, z, long, wide, back, y) => {
      const one = new THREE.Mesh(feather(long, wide), material);
      one.position.set(x, y, side * z);
      one.rotation.y = side * back;
      into.add(one);
    };
    for (let k = 0; k < 11; k += 1) {
      lay(inner, k % 2 ? dark : brown, -0.02, 0.04 + k * 0.058, 0.56, 0.13, Math.PI / 2 + 0.75 + 0, -0.012 - (k % 2) * 0.004);
      lay(inner, brown, 0.07, 0.04 + k * 0.058, 0.32, 0.11, Math.PI / 2 + 0.95, 0.004);
    }
    for (let k = 0; k < 9; k += 1) {    // the long fingers at the tip, each apart
      const share = k / 8;
      lay(outer, dark, 0.02 - share * 0.02, share * 0.26, 0.62 + Math.sin(share * 2.6) * 0.18, 0.085, Math.PI / 2 + 0.9 - share * 1.05, -0.015 + k * 0.002);
      lay(outer, brown, 0.08, share * 0.3, 0.27, 0.1, Math.PI / 2 + 0.75 - share * 0.6, 0.01);
    }
    const arm = ball(brown, 0.02, 0, side * 0.3, 0.1, 0.035, 0.36, inner);
    arm.rotation.y = 0;
    inner.add(outer);
    group.add(inner);
    return {inner, outer, side};
  });
  group.beat = (phase) => {
    for (const {inner, outer, side} of wings) {
      inner.rotation.x = -side * (Math.sin(phase) * 0.45 + 0.08);
      outer.rotation.x = -side * Math.sin(phase - 0.9) * 0.4;
    }
  };
  return group;
}

// ---- a river that lets go of its bed: a flat, ragged band of water along a curve ----
export function buildRiverBridge(shared, list, wide = 7) {
  const curve = new THREE.CatmullRomCurve3(list.map((p) => new THREE.Vector3(...p)));
  const LONG = 220, ACROSS = 22;
  const place = [], uv = [], index = [];
  const at = new THREE.Vector3(), tangent = new THREE.Vector3(), side = new THREE.Vector3(), thick = new THREE.Vector3();
  for (let i = 0; i <= LONG; i += 1) {
    curve.getPointAt(i / LONG, at);
    curve.getTangentAt(i / LONG, tangent);
    side.crossVectors(tangent, new THREE.Vector3(0, 0, 1)).normalize().applyAxisAngle(tangent, Math.sin(i * 0.035) * 0.9);
    thick.crossVectors(tangent, side).normalize();
    for (let j = 0; j <= ACROSS; j += 1) {
      const a = j / ACROSS * TAU;
      place.push(at.x + side.x * Math.cos(a) * wide + thick.x * Math.sin(a) * wide * 0.16, at.y + side.y * Math.cos(a) * wide + thick.y * Math.sin(a) * wide * 0.16,
        at.z + side.z * Math.cos(a) * wide + thick.z * Math.sin(a) * wide * 0.16);
      uv.push(j / ACROSS, i / LONG);
    }
  }
  for (let i = 0; i < LONG; i += 1) for (let j = 0; j < ACROSS; j += 1) {
    const a = i * (ACROSS + 1) + j, b = a + ACROSS + 1;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const uniforms = {...shared, uShare: {value: 1}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} uniform float uTime; varying vec3 vAt, vNormal_; varying vec2 vUv;
      void main() {
        vec3 p = position + normal * (noise(position * 0.12 - vec3(uTime * 2.4, 0.0, 0.0)) - 0.5) * 3.6;
        vUv = uv; vAt = p; vNormal_ = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `${GLSL_NOISE} ${SKY_GLSL} uniform float uShare; varying vec3 vAt, vNormal_; varying vec2 vUv;
      void main() {
        vec2 flow = vec2(vUv.x * 9.0, vUv.y * 46.0 - uTime * 2.2);
        float a1 = fbm(vec3(flow, uTime * 0.3)), a2 = fbm(vec3(flow * 2.3 + 9.0, uTime * 0.4));
        vec3 n = normalize(vNormal_ + vec3(a1 - 0.5, a2 - 0.5, a1 - a2) * 1.6);
        vec3 view = normalize(cameraPosition - vAt);
        if (dot(n, view) < 0.0) n = -n;
        float facing = clamp(dot(n, view), 0.0, 1.0);
        float graze = smoothstep(0.05, 0.6, facing);    // the pale sky's mirror stays weak where the water turns away
        vec3 ray = reflect(-view, n);
        ray.y = abs(ray.y) * 0.6 + 0.3;
        vec3 colour = vec3(0.012, 0.09, 0.11) * (uSkyCol * 1.6 + 0.3) + skyOf(normalize(ray)) * pow(1.0 - facing, 3.0) * 0.45 * graze;
        colour += vec3(0.04, 0.25, 0.26) * pow(max(dot(-view, normalize(uSunDir)), 0.0), 2.0);
        colour += uSunCol * pow(max(dot(reflect(-view, n), normalize(uSunDir)), 0.0), 40.0) * 1.6;
        float foam = smoothstep(0.6, 0.78, a2) * 0.7 + smoothstep(0.35, 0.5, abs(vUv.x - 0.5)) * 0.0;
        colour = mix(colour, vec3(0.62, 0.72, 0.74) * (uSunCol * 0.5 + uSkyCol), foam * 0.6);
        float rim = smoothstep(0.0, 0.45, facing + (a1 - 0.5) * 0.9);
        float ends = smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
        float there = smoothstep(vUv.y - 0.1, vUv.y, uShare * 1.1);
        gl_FragColor = vec4(hazed(colour, vAt), (0.55 + foam * 0.4) * rim * ends * there);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.show = (share) => { uniforms.uShare.value = share; mesh.visible = share > 0.01; };
  return mesh;
}
