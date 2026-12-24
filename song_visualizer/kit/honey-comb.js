// Comb as bees build it: curtains that hang, fold and bend, with cells of no two alike. Each cell has a rounded lip, deep walls and a
// floor light shines through; some hold honey, some are capped with pale wax. The wax is white, yellow, amber and nearly black in
// large soft patches. It can sag, whirl and build itself anew, and it gives way on the beat.
import * as THREE from "three";
import {LAMPS, MOONEDGE, NOISE, SKY, TAU, addThickness, buildHoneyMaterial, vec} from "./honey-common.js";
import {buildRandom} from "./song.js";

export function buildWaxMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `attribute float aDeep, aTone, aRandom;
      uniform float uKick, uTime, uMelt, uWhirl, uFront, uWind, uBeat; uniform vec3 uMeltAt;
      varying vec3 vAt, vNormal_, vRest; varying float vDeep, vTone, vRandom, vMelted;
      void main() {
        vec3 local = position; vec3 n = normal; float grow = 1.0;
        #ifdef USE_INSTANCING
          local = (instanceMatrix * vec4(position, 1.0)).xyz; n = mat3(instanceMatrix) * normal;
        #endif
        vec4 at = modelMatrix * vec4(local, 1.0); vRest = at.xyz;
        vec3 N = normalize(mat3(modelMatrix) * n);
        // the beat: the comb gives way a little, not all of it at once
        at.xyz -= N * uKick * 0.22 * (0.4 + 0.6 * sin(at.x * 0.19 + at.y * 0.27 + uBeat * 2.4));
        at.z += uWind * sin(at.y * 0.11 - uTime * 3.6 + at.x * 0.05) * (0.6 + clamp(at.y * 0.05, 0.0, 1.6));
        float melted = 0.0;
        if (uMelt > 0.0) {
          vec2 away = at.xy - uMeltAt.xy; float far = length(away);
          melted = uMelt * smoothstep(uFront - 6.0, uFront + 2.0, far);
          float turn = uWhirl * exp(-far * 0.045) * melted + uWhirl * 0.18 * melted;
          float c = cos(turn), s = sin(turn);
          at.xy = uMeltAt.xy + mat2(c, s, -s, c) * away;
          // soft wax runs down in many broad tongues, each as fast as it likes, and keeps running
          float run = sin(at.x * 0.19 + 1.0) * 0.6 + sin(at.x * 0.43 + 4.0) * 0.4;
          float hang = max(0.0, run) * max(0.0, run) * 22.0 + 2.0 + sin(at.x * 0.13 - at.y * 0.17 + uTime * 2.0) * 2.4;
          at.y -= melted * hang * (0.4 + uMelt * 0.6 + 0.12 * sin(uTime * 3.0 + at.x * 0.2)) * (1.0 - min(uWhirl * 0.2, 0.8));
          at.z += melted * (sin(far * 0.35 - uTime * 4.0) * 1.8 + exp(-far * 0.07) * 3.0 - (local.z) * 0.4 + max(0.0, run) * 3.0);
        }
        vMelted = melted; vAt = at.xyz; vNormal_ = N; vDeep = aDeep; vTone = aTone; vRandom = aRandom;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `uniform vec3 uFog, uMeltAt; uniform float uFogNear, uFogFar, uTime, uGlow, uMarble, uSoaked, uWhirl, uBeat, uKick;
      varying vec3 vAt, vNormal_, vRest; varying float vDeep, vTone, vRandom, vMelted;
      ${NOISE}${SKY}${LAMPS}${MOONEDGE}
      vec3 toneColour(float tone) {
        vec3 white = vec3(0.82, 0.78, 0.67), yellow = vec3(0.74, 0.58, 0.29), amber = vec3(0.4, 0.2, 0.035), black = vec3(0.05, 0.03, 0.018);
        return tone < 1.0 ? mix(white, yellow, clamp(tone, 0.0, 1.0)) : tone < 2.0 ? mix(yellow, amber, tone - 1.0) : mix(amber, black, clamp(tone - 2.0, 0.0, 1.0));
      }
      void main() {
        vec3 view = normalize(cameraPosition - vAt), n = normalize(vNormal_);
        if (dot(n, view) < 0.0) n = -n;
        float near = 1.0 - smoothstep(25.0, 90.0, length(cameraPosition - vAt));
        vec3 q = vRest * 3.6;
        float base = noise3(q);
        n = normalize(n + (vec3(noise3(q + vec3(0.4, 0, 0)), noise3(q + vec3(0, 0.4, 0)), noise3(q + vec3(0, 0, 0.4))) - base) * 0.55 * near);
        float large = noise3(vRest * 0.35), grain = noise3(vRest * 11.0) * near + 0.5 * (1.0 - near);
        float tone = vTone + (large - 0.5) * 0.9 + (fract(vRandom * 7.0) - 0.5) * 0.7;
        vec3 albedo = toneColour(tone) * (0.82 + grain * 0.3 + base * 0.12);
        albedo *= mix(vec3(1.0), vec3(0.62, 0.4, 0.22), uSoaked * smoothstep(0.35, 0.65, noise3(vRest * vec3(0.3, 0.05, 0.3) + 4.0)));
        float facing = clamp(dot(n, view), 0.0, 1.0);
        float ao = mix(1.0, 0.3, vDeep);
        float sun = max((dot(n, uSunDir) + 0.35) / 1.35, 0.0), moon = max((dot(n, uMoonDir) + 0.3) / 1.3, 0.0);
        vec3 light = uSunCol * sun * 0.55 + uMoonCol * moon * 0.95 + uSkyLow * 0.3 + uSkyHigh * 0.4 + lampLight(vAt, n);
        vec3 colour = albedo * light * ao;
        // light from behind goes through the wax: the thin floors of the cells and the lips glow
        float patchy = smoothstep(0.3, 0.75, noise3(vRest * 0.16 + 9.0));
        float floorGlow = smoothstep(0.45, 1.0, vDeep) * (0.06 + patchy * 0.95) * (0.25 + 1.3 * noise3(vRest * 1.3 + 2.0) * fract(vRandom * 13.0));
        vec3 through = uSunCol * mix(vec3(1.0, 0.82, 0.46), vec3(0.95, 0.46, 0.07), clamp(tone - 0.6, 0.0, 1.0));
        float darkWax = 1.0 - smoothstep(1.9, 2.8, tone) * 0.85;
        colour += through * (floorGlow * 0.62 + pow(1.0 - facing, 2.4) * (1.0 - vDeep) * 0.3 + 0.008) * uGlow * darkWax * (0.5 + albedo.g);
        colour += moonEdge(n, view) * (0.35 + 0.65 * ao) * (0.5 + albedo.g);
        vec3 way = reflect(-view, n);
        colour += skyAt(way) * (0.025 + pow(1.0 - facing, 5.0) * 0.3) * ao;
        colour += (uSunCol * pow(max(dot(way, uSunDir), 0.0), 24.0) * 0.45 + uMoonCol * pow(max(dot(way, uMoonDir), 0.0), 18.0) * 0.5
          + lampShine(vAt, way, 30.0) * 0.4) * ao * (0.4 + grain);
        if (vMelted > 0.001 || uMarble > 0.001) {
          // wax and honey turned into one another: a few broad arms of black, cream and gold round one middle
          vec2 p = vRest.xy - uMeltAt.xy; float far = length(p), turn = atan(p.y, p.x) + uWhirl * exp(-far * 0.035);
          vec2 ring = vec2(cos(turn), sin(turn)) * (0.8 + far * 0.05);
          float warp = fbm3(vec3(ring * 1.3 + far * 0.02, uTime * 0.05));
          // the angle goes three times round without a seam
          float arm = 0.5 + 0.5 * sin(turn * 3.0 + far * 0.17 - uTime * 3.2 + warp * 5.0);
          float vein = 0.5 + 0.5 * sin(turn * 7.0 + far * 0.31 - uTime * 4.6 + warp * 11.0);
          vec3 marble = mix(vec3(0.028, 0.012, 0.004), vec3(0.72, 0.3, 0.008), smoothstep(0.25, 0.6, arm));
          marble = mix(marble, vec3(0.88, 0.72, 0.4), smoothstep(0.78, 0.94, arm));
          marble = mix(marble, vec3(0.03, 0.012, 0.004), smoothstep(0.82, 0.96, vein) * 0.8);
          if (vMelted > 0.001) {
            // it goes soft first and shows the pattern only as it starts to turn
            float mixed = clamp(vMelted * 1.6, 0.0, 1.0) * smoothstep(0.15, 2.2, uWhirl);
            vec3 liquid = marble * (light * 0.6 + uSunCol * 0.2 * uGlow) * mix(1.0, ao, 0.45) + skyAt(way) * (0.04 + pow(1.0 - facing, 4.0) * 0.4)
              + uSunCol * pow(max(dot(way, uSunDir), 0.0), 120.0) * 2.0;
            colour = mix(colour, liquid, mixed);
          }
          colour = mix(colour, colour * (0.45 + marble * 1.6), uMarble * (1.0 - clamp(vMelted * 1.6, 0.0, 1.0)));
        }
        float fog = smoothstep(uFogNear, uFogFar, length(cameraPosition - vAt));
        gl_FragColor = vec4(mix(colour, uFog, fog * 0.92), 1.0);
      }`,
  });
}

// How a flat curtain (x across, y up, z out of it) is bent into folds
export function foldsOf(seed, {depth = 3, waves = 0.16, lean = 0} = {}) {
  const chance = buildRandom(seed + 77);
  const [a, b, c, d] = [chance(), chance(), chance(), chance()].map((value) => value * TAU);
  return (x, y) => vec(x + Math.sin(y * waves * 0.9 + c) * depth * 0.25, y + Math.sin(x * waves * 1.3 + d) * depth * 0.2,
    Math.sin(x * waves + a) * depth + Math.sin(x * waves * 2.3 + y * waves + b) * depth * 0.45 + lean * y * y * 0.01);
}

const corner = vec(), side = vec(), rise = vec();
// Lays a point of the flat comb onto the bent surface, `out` of it
function onSurface(surface, x, y, out) {
  const at = surface(x, y);
  side.subVectors(surface(x + 0.05, y), at);
  rise.subVectors(surface(x, y + 0.05), at);
  return at.addScaledVector(corner.crossVectors(side, rise).normalize(), out);
}

// [share of the way to the middle, height above the curtain, how deep in the cell]
const OPEN = [[0, -0.04, 0], [0.045, 0.085, 0], [0.11, 0.075, 0.02], [0.165, -0.07, 0.3], [0.2, -0.45, 0.62], [0.27, -0.7, 0.88], [0.55, -0.82, 1], [1, -0.86, 1]];
const CAPPED = [[0, -0.04, 0], [0.05, 0.08, 0], [0.11, 0.05, 0.1], [0.18, 0.09, 0.05], [0.32, 0.17, 0], [0.55, 0.23, 0], [0.8, 0.26, 0], [1, 0.27, 0]];
const FULL = [[0, -0.04, 0], [0.045, 0.085, 0], [0.11, 0.075, 0.02], [0.165, -0.05, 0.3], [0.2, -0.3, 0.55], [0.27, -0.36, 0.6], [0.55, -0.38, 0.65], [1, -0.38, 0.65]];

/**
 * A curtain of comb `wide` by `high` with cells of the size `cell`, centred, its lower edge ragged.
 * `honey` and `capped` are the shares of cells that hold honey or are closed. `tone` 0 white, 1 yellow, 2 amber, 3 black wax.
 */
export function buildComb(shared, material, {wide = 30, high = 20, cell = 1, seed = 1, surface = foldsOf(seed), tone = 1, toneSpread = 1.4,
  honey = 0.1, capped = 0.12, ragged = true, hole = null, keep = null, around = false} = {}) {
  // `around`: the two side edges are one seam (the comb goes round a pillar), so the grid is not warped and its corners meet there
  const chance = buildRandom(seed * 13 + 5);
  const hash = (a, b) => { const value = Math.sin(a * 127.1 + b * 311.7 + seed * 17.3) * 43758.5453; return value - Math.floor(value); };
  const positions = [], deep = [], tones = [], randoms = [], indexList = [];
  const honeyPositions = [], honeyIndex = [], honeyThick = [];
  const STEP = Math.sqrt(3) * cell;
  const columns = Math.ceil(wide / STEP), rows = Math.ceil(high / (1.5 * cell));
  // the same corner of the flat grid moves the same way in each of its cells, so their walls meet
  const warp = (x, y) => (around ? [x, y] : [
    x + (Math.sin(y * 0.21 / cell + seed) * 1.1 + Math.sin((x + y) * 0.09 / cell) * 1.3) * cell,
    y + (Math.sin(x * 0.17 / cell + seed * 2) * 1.2 + Math.sin((x - y) * 0.11 / cell) * 0.9) * cell]);
  const moved = (x, y) => {
    // corners lie on a lattice of half steps: counted on it, a corner is the same number from every side
    let kx = Math.round((x + wide / 2) / (STEP / 2));
    const ky = Math.round((y + high / 2) / (cell / 2));
    if (around) kx = ((kx % (2 * columns)) + 2 * columns) % (2 * columns);
    const [wx, wy] = warp(x, y);
    return [wx + (hash(kx, ky) - 0.5) * 0.42 * cell, wy + (hash(ky + 9, kx + 3) - 0.5) * 0.42 * cell];
  };
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const cx = (column + (row % 2) * 0.5) * STEP - wide / 2, cy = row * 1.5 * cell - high / 2;
      const share = cy / high + 0.5;
      const edge = 0.14 + 0.13 * Math.sin(cx / wide * 11 + seed) + 0.07 * Math.sin(cx / wide * 29 + seed * 3);
      if (ragged && share < edge) continue;
      if (hole && Math.hypot(cx - hole[0], cy - hole[1]) < hole[2]) continue;
      if (keep && !keep(cx, cy)) continue;
      const corners = [];
      for (let k = 0; k < 6; k += 1) {
        const angle = Math.PI / 6 + k * Math.PI / 3;
        corners.push(moved(cx + Math.cos(angle) * cell, cy + Math.sin(angle) * cell));
      }
      const outline = [];
      for (let k = 0; k < 6; k += 1) {
        const a = corners[k], b = corners[(k + 1) % 6];
        for (let part = 0; part < 3; part += 1) outline.push([a[0] + (b[0] - a[0]) * part / 3, a[1] + (b[1] - a[1]) * part / 3, part]);
      }
      const centre = [corners.reduce((sum, one) => sum + one[0], 0) / 6, corners.reduce((sum, one) => sum + one[1], 0) / 6];
      const zone = tone + (Math.sin(cx * 0.13 / cell + seed) + Math.sin(cy * 0.19 / cell + cx * 0.05 / cell + seed * 5)) * 0.5 * toneSpread;
      const kind = chance(), random = chance();
      const isCapped = kind < capped * (1 + Math.sin(cx * 0.3 / cell + cy * 0.2 / cell));
      const isFull = !isCapped && kind > 1 - honey;
      const profile = isCapped ? CAPPED : isFull ? FULL : OPEN;
      const depth = cell * (0.85 + random * 0.35);
      const first = positions.length / 3;
      for (const [inward, out, dark] of profile) {
        for (const [x, y, part] of outline) {
          // the inner rings are rounder than the outer six-sided one
          const round = part === 0 ? inward + (inward > 0.08 ? 0.07 : 0) : inward;
          const at = onSurface(surface, x + (centre[0] - x) * Math.min(1, round), y + (centre[1] - y) * Math.min(1, round), out * depth);
          positions.push(at.x, at.y, at.z);
          deep.push(dark);
          tones.push(isCapped ? Math.max(0, zone - 0.55) : zone);
          randoms.push(random);
        }
      }
      for (let ring = 0; ring < profile.length - 1; ring += 1) {
        for (let k = 0; k < 18; k += 1) {
          const a = first + ring * 18 + k, b = first + ring * 18 + (k + 1) % 18;
          indexList.push(a, b, a + 18, b, b + 18, a + 18);
        }
      }
      if (isFull) {
        const start = honeyPositions.length / 3;
        for (const [inward, out] of [[0.16, -0.13], [0.3, -0.07], [0.6, -0.02], [1, 0]]) {
          for (const [x, y, part] of outline) {
            const round = part === 0 ? inward + 0.07 : inward;
            const at = onSurface(surface, x + (centre[0] - x) * Math.min(1, round), y + (centre[1] - y) * Math.min(1, round), out * depth);
            honeyPositions.push(at.x, at.y, at.z);
            honeyThick.push(cell * (0.15 + inward * (0.4 + random)));
          }
        }
        for (let ring = 0; ring < 3; ring += 1) {
          for (let k = 0; k < 18; k += 1) {
            const a = start + ring * 18 + k, b = start + ring * 18 + (k + 1) % 18;
            honeyIndex.push(a, b, a + 18, b, b + 18, a + 18);
          }
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aDeep", new THREE.Float32BufferAttribute(deep, 1));
  geometry.setAttribute("aTone", new THREE.Float32BufferAttribute(tones, 1));
  geometry.setAttribute("aRandom", new THREE.Float32BufferAttribute(randoms, 1));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  const group = new THREE.Group();
  const wax = new THREE.Mesh(geometry, material);
  wax.frustumCulled = false;
  group.add(wax);
  if (honeyIndex.length) {
    const full = new THREE.BufferGeometry();
    full.setAttribute("position", new THREE.Float32BufferAttribute(honeyPositions, 3));
    full.setAttribute("aThick", new THREE.Float32BufferAttribute(honeyThick, 1));
    full.setIndex(honeyIndex);
    full.computeVertexNormals();
    const mesh = new THREE.Mesh(full, buildHoneyMaterial(shared, {wrinkle: 0.8 / cell, night: 0.62}));
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    group.add(mesh);
    group.honey = mesh;
  }
  group.surface = surface;
  group.warp = warp;
  group.wax = wax;

  return group;
}

// A smooth skin of wax with a thickness, for plates, rims, stems of bridges and lamps. It takes the wax material's four numbers
export function waxed(geometry, {tone = 1, deep = 0, random = 0.5} = {}) {
  const count = geometry.attributes.position.count;
  const at = vec();
  const list = (value) => {
    const array = new Float32Array(count);
    for (let k = 0; k < count; k += 1) array[k] = typeof value === "function" ? value(at.fromBufferAttribute(geometry.attributes.position, k)) : value;
    return new THREE.BufferAttribute(array, 1);
  };
  geometry.setAttribute("aDeep", list(deep));
  geometry.setAttribute("aTone", list(tone));
  geometry.setAttribute("aRandom", list(random));

  return geometry;
}

// The equalizer: sixty-four tall cells of wax side by side, a lit wall behind them, and the honey in each stands as high as its band
export function buildHoneyWall(shared, material, {isTall}) {
  const group = new THREE.Group();
  const rows = isTall ? 2 : 1, perRow = 64 / rows;
  const PITCH = isTall ? 0.86 : 1, HIGH = 13, RADIUS = PITCH * 0.44;
  const chance = buildRandom(41);
  const places = Array.from({length: 64}, (_, k) => {
    const row = Math.floor(k / perRow), column = k % perRow;
    const x = (column - (perRow - 1) / 2) * PITCH;
    const bend = x / (perRow * PITCH * 0.5);
    return {x, y: row * (HIGH + 1.6), z: bend * bend * (isTall ? 3 : 5), turn: -Math.atan(bend * (isTall ? 0.3 : 0.45)), top: chance()};
  });

  // the honey of each cell: a round column with a domed top
  const profile = [new THREE.Vector2(0.01, 0), new THREE.Vector2(0.86, 0.001), new THREE.Vector2(1, 0.03)];
  for (let k = 1; k <= 12; k += 1) profile.push(new THREE.Vector2(1, 0.03 + 0.94 * k / 12));
  profile.push(new THREE.Vector2(0.86, 0.995), new THREE.Vector2(0.55, 1.008), new THREE.Vector2(0.01, 1.014));
  const column = addThickness(new THREE.LatheGeometry(profile, 20), 9);
  const honey = new THREE.InstancedMesh(column, buildHoneyMaterial(shared, {wrinkle: 1.1, bump: 0.08, bend: 0.5, gloss: 0.3}), 64);
  honey.layers.set(1);
  honey.frustumCulled = false;
  group.add(honey);
  // the top of each: a rounded skin where the light of the cell gathers and glows gold
  const skin = new THREE.SphereGeometry(1, 24, 10, 0, TAU, 0, Math.PI / 2);
  const tops = new THREE.InstancedMesh(skin, new THREE.ShaderMaterial({
    vertexShader: "varying float vUp; void main() { vUp = position.y; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying float vUp;
      void main() { gl_FragColor = vec4(mix(vec3(3.0, 1.6, 0.16), vec3(0.6, 0.17, 0.006), smoothstep(0.35, 1.0, vUp)), 1.0); }`}), 64);
  tops.frustumCulled = false;
  group.add(tops);

  // the walls between, their thin edges full of light, and a lip on each
  const post = waxed(new THREE.CylinderGeometry(PITCH * 0.06, PITCH * 0.07, HIGH + 0.7, 8, 24), {tone: 2.3, deep: 0.6});
  const posts = new THREE.InstancedMesh(post, material, 64 + rows);
  const lip = waxed(new THREE.TorusGeometry(PITCH * 0.46, PITCH * 0.1, 8, 6).rotateX(Math.PI / 2), {tone: 0.8});
  const lips = new THREE.InstancedMesh(lip, material, 64 * 2);
  const dummy = new THREE.Object3D();
  let postCount = 0;
  places.forEach((place, k) => {
    const put = (mesh, number, x, y, z) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, place.turn, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(number, dummy.matrix);
    };
    const column_ = k % perRow;
    put(posts, postCount++, place.x - Math.cos(place.turn) * PITCH / 2, place.y + HIGH / 2, place.z + Math.sin(place.turn) * PITCH / 2 + 0.05);
    if (column_ === perRow - 1) put(posts, postCount++, place.x + Math.cos(place.turn) * PITCH / 2, place.y + HIGH / 2, place.z - Math.sin(place.turn) * PITCH / 2 + 0.05);
    put(lips, k * 2, place.x, place.y - 0.1, place.z);
    put(lips, k * 2 + 1, place.x, place.y + HIGH + 0.25 + place.top * 0.5, place.z);
  });
  posts.frustumCulled = lips.frustumCulled = false;
  group.add(posts, lips);

  // behind the cells a skin of wax that light shines through
  for (let row = 0; row < rows; row += 1) {
    const plate = new THREE.PlaneGeometry(perRow * PITCH + 1, HIGH + 1.4, perRow * 3, 40);
    const positions = plate.attributes.position;
    for (let k = 0; k < positions.count; k += 1) {
      const bend = positions.getX(k) / (perRow * PITCH * 0.5);
      positions.setZ(k, bend * bend * (isTall ? 3 : 5) - PITCH * 0.55 + Math.sin(positions.getX(k) * Math.PI * 2 / PITCH) * 0.1);
    }
    plate.computeVertexNormals();
    // light stands behind the cells: cream high up, deeper amber at their feet, mottled as light through wax
    const mesh = new THREE.Mesh(plate, new THREE.ShaderMaterial({
      uniforms: {...shared, uTall: {value: HIGH}},
      vertexShader: "varying vec3 vLocal; void main() { vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float uTall, uKick; varying vec3 vLocal; ${NOISE}
        void main() {
          float high = vLocal.y / uTall + 0.5;
          // wax of many cells lit from behind: soft six-sided patches, brighter in their middles
          vec2 p = vLocal.xy * vec2(1.3, 1.5);
          p.x += mod(floor(p.y), 2.0) * 0.5;
          float cellLight = 1.0 - 0.55 * smoothstep(0.2, 0.55, length((fract(p) - 0.5) * vec2(1.0, 0.85)));
          float mottle = (0.45 + 1.1 * fbm3(vec3(vLocal.xy * 0.4, 3.0))) * cellLight;
          vec3 colour = mix(vec3(0.3, 0.11, 0.008), vec3(0.5, 0.36, 0.17), smoothstep(0.0, 0.8, high)) * mottle * (1.0 + uKick * 0.25);
          colour *= 1.0 - 0.75 * smoothstep(0.82, 1.0, high);
          gl_FragColor = vec4(colour, 1.0);
        }`}));
    mesh.position.y = HIGH / 2 + row * (HIGH + 1.6);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  // comb above and below the wall, so it sits in the hive
  for (const [y, seed, tone] of [[-5.5, 61, 1.6], [rows * (HIGH + 1.6) + 5.3, 62, 1.1]]) {
    const curtain = buildComb(shared, material, {wide: perRow * PITCH + 8, high: 10, cell: 1.15, seed, tone, honey: 0.14, ragged: false,
      surface: (x, y_) => vec(x, y_, (x / (perRow * PITCH * 0.5)) ** 2 * (isTall ? 3 : 5) - 0.5 + Math.sin(x * 0.5 + y_ * 0.3) * 0.4)});
    curtain.position.y = y;
    group.add(curtain);
  }

  group.show = (song, t, kick) => {
    // the honey leaps up with its band and sinks slowly: its height is the most of what the last moments asked for
    const past = Array.from({length: 18}, (_, step) => song.bandsAt(Math.max(0, t - step / 30)));
    places.forEach((place, k) => {
      let level = 0;
      for (let step = 0; step < past.length; step += 1) level = Math.max(level, past[step][k] - step * 0.022);
      const high = 0.8 + Math.pow(level, 1.15) * (HIGH - 1) * (1 - kick * 0.05);
      dummy.position.set(place.x, place.y, place.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(RADIUS, high, RADIUS);
      dummy.updateMatrix();
      honey.setMatrixAt(k, dummy.matrix);
      dummy.position.y += high;
      dummy.scale.set(RADIUS * 1.04, RADIUS * 0.6, RADIUS * 1.04);
      dummy.updateMatrix();
      tops.setMatrixAt(k, dummy.matrix);
    });
    dummy.scale.set(1, 1, 1);
    honey.instanceMatrix.needsUpdate = tops.instanceMatrix.needsUpdate = true;
  };
  Object.assign(group, {wideness: perRow * PITCH, tallness: rows * HIGH + (rows - 1) * 1.6});

  return group;
}
