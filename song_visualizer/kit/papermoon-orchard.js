// What grows on the hill of Orchard of Paper Moons: old fruit trees with silver bark, and round moons of ribbed paper that unfold from a bud, glow on their boughs and fly.
import * as THREE from "three";
import {AIR, NOISE, THROUGH_POOL, edgeAt} from "./papermoon-hill.js";
import {buildRandom} from "./song.js";

const TAU = Math.PI * 2;

// Upright, and upside down under the water. A mirror image is drawn before the real world and only where the pool is
export function buildBoth(air, geometry, {vertexShader, fragmentShader, uniforms = {}}) {
  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...uniforms, flip: {value: flip}}, side: THREE.DoubleSide, vertexShader: `uniform float flip, time; ${vertexShader}`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_POOL} uniform float flip; ${fragmentShader.replace("void main() {", "void main() { if (isInPool(vWorld) != (flip < 0.0)) discard;")}`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
}

// ---------- the trees ----------
// The shape of one old fruit tree: a short leaning trunk, boughs that reach far out and hang a little, thin twigs. Returns its geometry and the places where a moon can hang
function buildTreeShape(seed) {
  const random = buildRandom(seed), spot = [], normal = [], more = [], list = [], hangList = [], ROUND = [28, 14, 8, 5], BETWEEN = [6, 3, 1, 1];
  // the skin of a branch round its rows of points, with `BETWEEN` rings from one point to the next. At the ground a trunk runs out into the ridges of its roots
  const addTube = (rowList, depth, isTrunk = false) => {
    const sides = ROUND[depth], rings = (rowList.length - 1) * BETWEEN[depth], first = spot.length / 3, line = new THREE.CatmullRomCurve3(rowList.map(({at}) => at)), last = rowList.length - 1;
    for (let ring = 0; ring <= rings; ring += 1) {
      const place = ring / rings * last, low = Math.min(last - 1, Math.floor(place)), part = place - low, one = rowList[low], two = rowList[low + 1], at = line.getPoint(ring / rings), turn = one.turn.clone().lerp(two.turn, part).normalize();
      const thick = one.thick + (two.thick - one.thick) * part, metres = one.metres + (two.metres - one.metres) * part, foot = isTrunk ? Math.exp(-metres * 1.25) : 0, side = new THREE.Vector3(0.1, 0, 1).cross(turn).normalize(), up = turn.clone().cross(side).normalize();
      for (let around = 0; around <= sides; around += 1) {
        const angle = around / sides * TAU, way = angle * 5 + seed + 0.6 * Math.sin(angle * 2 + seed), ridge = 0.5 + 0.5 * Math.cos(way), wide = thick * (1 + foot * 1.5 * ridge * ridge), slope = -foot * 1.5 * ridge * Math.sin(way) * 5 * thick / wide;
        const out = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle)), along = up.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side, -Math.sin(angle)), look = out.clone().addScaledVector(along, -slope).addScaledVector(turn, foot * 0.9).normalize();
        spot.push(at.x + out.x * wide, at.y + out.y * wide, at.z + out.z * wide);
        normal.push(look.x, look.y, look.z);
        more.push(around / sides, metres, depth, 0);
      }
      if (ring < rings) for (let around = 0; around < sides; around += 1) { const here = first + ring * (sides + 1) + around; list.push(here, here + 1, here + sides + 2, here, here + sides + 2, here + sides + 1); }
    }
  };
  const ofCrown = buildRandom(seed + 500), addLeaf = (at, isBlossom, chance = random) => {
    const a = chance() * TAU, b = chance() * TAU, right = new THREE.Vector3(Math.cos(a), Math.sin(b) * 0.4, Math.sin(a)), up = new THREE.Vector3(Math.sin(b) * 0.6, -0.8, Math.cos(b) * 0.6).normalize(), first = spot.length / 3, own = chance();
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { spot.push(at.x, at.y, at.z); normal.push(right.x * x * 0.5 + up.x * y, right.y * x * 0.5 + up.y * y, right.z * x * 0.5 + up.z * y); more.push(x, y, own, isBlossom ? 2 : 1); }
    list.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const addBranch = (from, way, long, wide, depth) => {
    const STEPS = [9, 9, 7, 5][depth], at = from.clone(), turn = way.clone().normalize(), rowList = [], childList = [];
    for (let step = 0; step <= STEPS; step += 1) {
      const share = step / STEPS, thick = wide * (1 - 0.6 * share) * (depth === 0 ? 1 + 0.9 * Math.exp(-share * 8) : 1) * (0.88 + 0.24 * random());
      rowList.push({at: at.clone(), turn: turn.clone(), thick, metres: step * long / STEPS});
      if (depth < 3 && share > (depth === 0 ? 0.45 : 0.22) && (depth === 0 || random() < 0.72)) childList.push({at: at.clone(), way: turn.clone(), thick});
      if (depth >= 2) for (let leaf = 0; leaf < 3; leaf += 1) addLeaf(at.clone().add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.7)), leaf === 2);
      if (depth >= 1 && depth < 3 && share > 0.45 && random() < 0.5) hangList.push(at.clone().add(new THREE.Vector3(0, -thick, 0)));
      // boughs rise first, then their weight pulls them down
      turn.add(new THREE.Vector3(random() - 0.5, (depth === 0 ? 0.3 : 0.30 - share * 0.62) * 0.9 + (random() - 0.5) * 0.5, random() - 0.5).multiplyScalar(depth === 0 ? 0.30 : 0.42)).normalize();
      at.addScaledVector(turn, long / STEPS);
    }
    addTube(rowList, depth, depth === 0);
    // the crown: leaves close along every twig, by chances of their own, so that no bough and no moon changes its place
    if (depth >= 2) for (const {at: place} of rowList) for (let leaf = 0; leaf < 4; leaf += 1) addLeaf(place.clone().add(new THREE.Vector3(ofCrown() - 0.5, ofCrown() - 0.3, ofCrown() - 0.5).multiplyScalar(0.95)), leaf === 3, ofCrown);
    let angle = random() * TAU;
    for (const child of childList) {
      angle += 2.4;
      addBranch(child.at, child.way.multiplyScalar(0.35).add(new THREE.Vector3(Math.cos(angle), 0.35 + 0.3 * random(), Math.sin(angle))), long * (depth === 0 ? 0.95 : 0.52) * (0.8 + 0.4 * random()), child.thick * 0.55, depth + 1);
    }
  };
  addBranch(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3((random() - 0.5) * 0.5, 1, (random() - 0.5) * 0.5), 6.4, 0.62, 0);
  // roots that leave the ridges of the trunk, wind through the grass and go down into the hill
  for (let root = 0; root < 7; root += 1) {
    const round = root / 7 * TAU + 0.5 * Math.sin(root * 5 + seed), long = 2.0 + 0.9 * Math.abs(Math.sin(root * 3 + seed)), rowList = [], placeAt = (share) => { const bent = round + 0.45 * Math.sin(share * 3.4 + root * 2 + seed), far = 0.45 + share * long; return new THREE.Vector3(Math.cos(bent) * far, 0.62 * Math.max(0, 1 - share) ** 2.6 + 0.10 * Math.sin(share * 7 + root) * (1 - share) - 0.75 * share * share, Math.sin(bent) * far); };
    for (let step = 0; step <= 8; step += 1) { const share = step / 8; rowList.push({at: placeAt(share), turn: placeAt(share + 0.02).sub(placeAt(share - 0.02)).normalize(), thick: 0.25 * (1 - share) ** 0.8 + 0.03, metres: share * long + root}); }
    addTube(rowList, 1);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aMore", new THREE.Float32BufferAttribute(more, 4));
  geometry.setIndex(list);

  return {geometry, hangList};
}

// `treeList`: [{x, y, z, turn, size, seed}]. Returns {meshList, hangList, spring}: `hangList` holds every place where a moon can hang, [{x, y, z, tree}]; `spring` 0 to 1 opens the blossoms
export function buildTrees(air, treeList) {
  const spring = {value: 0}, meshList = [], hangList = [];
  [3, 8, 21, 34].forEach((seed, kind, all) => {
    const {geometry, hangList: ownList} = buildTreeShape(seed), mine = treeList.filter((_, number) => number % all.length === kind);
    if (!mine.length) return;
    geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(mine.flatMap(({x, y, z, turn}) => [x, y, z, turn])), 4));
    geometry.setAttribute("aSize", new THREE.InstancedBufferAttribute(new Float32Array(mine.flatMap(({size, seed: own}) => [size, own])), 2));
    geometry.instanceCount = mine.length;
    for (const tree of mine) for (const at of ownList) {
      const c = Math.cos(tree.turn), s = Math.sin(tree.turn);
      hangList.push({x: tree.x + (at.x * c + at.z * s) * tree.size, y: tree.y + at.y * tree.size, z: tree.z + (-at.x * s + at.z * c) * tree.size, tree});
    }
    meshList.push(...buildBoth(air, geometry, {uniforms: {spring},
      vertexShader: `uniform float spring; attribute vec4 aMore, aPlace; attribute vec2 aSize; varying vec3 vWorld, vNormal_; varying vec4 vMore; varying float vHigh;
        void main() {
          vec3 p = position, n = normal; float sway = sin(time * 0.7 + aPlace.x + p.y * 0.3) * 0.010 * p.y;
          if (aMore.w > 0.5) { float flutter = sin(time * 1.6 + aMore.z * 60.0 + p.x) * 0.25, big = aMore.w > 1.5 ? 0.26 * smoothstep(aMore.z * 0.6, aMore.z * 0.6 + 0.4, spring) : 0.30 * (0.7 + 0.6 * aMore.z); p += (n + vec3(flutter, 0.0, 0.0) * aMore.y) * big; n = vec3(0.0, 1.0, 0.0); }
          p.x += sway; float c = cos(aPlace.w), s = sin(aPlace.w); p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c) * aSize.x; vNormal_ = vec3(n.x * c + n.z * s, n.y * flip, -n.x * s + n.z * c);
          vWorld = aPlace.xyz + p; vWorld.y *= flip; vMore = vec4(aMore.xyz, aMore.w); vHigh = p.y; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `uniform float spring; varying vec3 vWorld, vNormal_; varying vec4 vMore; varying float vHigh;
        // noise that closes round a branch: after n cells it is the same again
        float ringNoise(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, n), b = mod(i.x + 1.0, n); return mix(mix(hash2(vec2(a, i.y)), hash2(vec2(b, i.y)), f.x), mix(hash2(vec2(a, i.y + 1.0)), hash2(vec2(b, i.y + 1.0)), f.x), f.y); }
        // the surface leans where its height changes on the screen
        vec3 lean(vec3 n, vec3 world, float height) {
          vec3 px = dFdx(world), py = dFdy(world), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
          vec3 leant = abs(det) * n - sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
          return leant / max(length(leant), 1e-9);
        }
        void main() {
          vec3 own, n = normalize(vNormal_); float warm = 0.55 + 0.8 * smoothstep(2.0, 6.0, vHigh);
          if (vMore.w > 1.5) {
            // a blossom of five petals
            vec2 at = vec2(vMore.x, vMore.y * 2.0 - 1.0); float way = atan(at.x, at.y), far = length(at); if (far > 0.62 + 0.36 * abs(cos(way * 2.5))) discard;
            own = mix(mix(vec3(0.92, 0.62, 0.70), vec3(0.95, 0.86, 0.84), smoothstep(0.35, 0.95, far) * (0.35 + 0.65 * vMore.z)), vec3(0.95, 0.66, 0.24), smoothstep(0.22, 0.10, far)) * (0.55 + 0.35 * smoothstep(1.5, 6.5, vHigh));
          } else if (vMore.w > 0.5) {
            if (abs(vMore.x) > 1.05 * sin(3.14159 * clamp(vMore.y, 0.0, 1.0)) * (1.0 - 0.3 * vMore.y)) discard;
            own = mix(vec3(0.10, 0.17, 0.14), vec3(0.26, 0.38, 0.32), vMore.z) * (0.75 + 0.5 * smoothstep(0.10, 0.02, abs(vMore.x))); warm *= 0.62;
          } else {
            // old silver bark: plates with furrows between them that run along the wood, fork and close, short cross cracks, lichen, and moss at the foot
            float cells = vMore.z < 0.5 ? 16.0 : vMore.z < 1.5 ? 8.0 : 4.0, along = vMore.y, near = 1.0 - smoothstep(0.25, 0.9, fwidth(vMore.x * cells));
            float round_ = vMore.x * cells + (ringNoise(vec2(vMore.x * cells * 0.5, along * 0.9), cells * 0.5) - 0.5) * 1.5, wide = abs(ringNoise(vec2(round_, along * 0.8), cells) * 2.0 - 1.0), slim = abs(ringNoise(vec2(round_ * 2.0, along * 5.0), cells * 2.0) * 2.0 - 1.0), grain = ringNoise(vec2(round_ * 7.0, along * 13.0), cells * 7.0);
            float bark = mix(0.6, 0.62 * smoothstep(0.02, 0.42, wide) + 0.24 * smoothstep(0.0, 0.5, slim) + 0.14 * grain, near); n = lean(n, vWorld, bark * mix(0.09, 0.03, step(1.5, vMore.z)));
            own = mix(vec3(0.07, 0.065, 0.075), vec3(0.47, 0.47, 0.49), bark * bark) * (0.75 + 0.45 * ringNoise(vec2(round_ * 0.5, along * 0.5), cells * 0.5));
            own = mix(own, vec3(0.36, 0.42, 0.33), 0.55 * smoothstep(0.60, 0.78, fbm2(vWorld.xy * 1.3 + vWorld.z)) * bark);
            float foot = exp(-max(vHigh, 0.0) * 1.6), moss = smoothstep(0.45, 0.85, foot * 0.8 + 0.55 * noise2(vec2(vWorld.x + vWorld.z, vHigh) * 2.0) - 0.25 * (1.0 - bark)); own = mix(own, mix(vec3(0.05, 0.085, 0.045), vec3(0.24, 0.33, 0.14), noise2(vec2(vWorld.x + vWorld.z * 0.7, vHigh * 1.4 - vWorld.z) * 11.0)), moss * 0.9);
            own *= mix(0.45, 1.0, smoothstep(-0.05, 0.55, vHigh));            // the grass keeps the light from the lowest part
          }
          gl_FragColor = vec4(intoAir(lightIt(own, n, vWorld * vec3(1.0, flip, 1.0), warm) + own * warmColour * glow * 0.16 * warm, vWorld), 1.0);
        }`}));
  });

  return {meshList, hangList, spring};
}

// ---------- the stones ----------
// Round old stones that hold the water in, no two alike: wet and dark at the waterline, moss on their backs. Returns the meshes
export function buildStones(air) {
  const random = buildRandom(17), place = [], more = [], shape = new THREE.IcosahedronGeometry(1, 7), geometry = new THREE.InstancedBufferGeometry();
  const addStone = (way, out, long, high, deep) => { const far = edgeAt(way) + out; place.push(Math.sin(way) * far, high * (0.10 + 0.25 * random()), Math.cos(way) * far, way + (random() - 0.5) * 0.5); more.push(long, high, deep, random()); };
  for (let way = 0; way < TAU - 0.02;) {
    const long = 0.30 + 0.62 * random() ** 1.5, step = long * 1.86 / edgeAt(way);
    addStone(way + step / 2, 0.16 + 0.10 * random(), long, 0.17 + 0.20 * random(), 0.30 + 0.22 * random());
    if (random() < 0.55) addStone(way + step * random(), 0.62 + 0.30 * random(), 0.14 + 0.20 * random(), 0.10 + 0.12 * random(), 0.13 + 0.16 * random());
    way += step;
  }
  geometry.setAttribute("position", shape.attributes.position);
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  geometry.setAttribute("aMore", new THREE.InstancedBufferAttribute(new Float32Array(more), 4));
  geometry.instanceCount = place.length / 4;

  return buildBoth(air, geometry, {
    vertexShader: `${NOISE} attribute vec4 aPlace, aMore; varying vec3 vWorld, vNormal_, vOwn; varying float vSeed;
      // a ball pressed flat, with dents and one or two broken faces
      vec3 stoneAt(vec3 w) { float s = aMore.w * 60.0, dent = 0.80 + 0.30 * noise2(w.xy * 1.7 + s) + 0.16 * noise2(w.zy * 3.1 + s); vec3 cut_ = normalize(vec3(sin(s), 0.7, cos(s * 1.7))); return w * min(dent, 0.86 / max(dot(w, cut_), 0.3)) * aMore.xyz; }
      void main() {
        vec3 w = normalize(position), one = normalize(cross(w, abs(w.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), two = cross(w, one), p = stoneAt(w), n = normalize(cross(stoneAt(normalize(w + one * 0.03)) - p, stoneAt(normalize(w + two * 0.03)) - p)); if (dot(n, w) < 0.0) n = -n;
        float c = cos(aPlace.w), s = sin(aPlace.w); vOwn = w * 1.0; p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); n = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c);
        vWorld = aPlace.xyz + p; vWorld.y *= flip; vNormal_ = n * vec3(1.0, flip, 1.0); vSeed = aMore.w; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `varying vec3 vWorld, vNormal_, vOwn; varying float vSeed;
      void main() {
        vec3 there = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_), up_ = n * vec3(1.0, flip, 1.0); vec2 at = vec2(there.x + there.z * 0.6, there.y * 1.6 + there.z * 0.8);
        vec3 own = mix(vec3(0.15, 0.15, 0.16), vec3(0.40, 0.39, 0.37), 0.55 * fbm2(at * 3.0 + vSeed * 30.0) + 0.45 * vSeed) * (0.75 + 0.45 * noise2(at * 24.0));
        own = mix(own, vec3(0.38, 0.42, 0.33), 0.45 * smoothstep(0.62, 0.72, fbm2(at * 4.0 + 7.0)));
        float moss = smoothstep(0.62, 0.90, up_.y * 0.75 + 0.50 * noise2(at * 2.2 + vSeed * 9.0)) * smoothstep(0.08, 0.20, there.y); own = mix(own, mix(vec3(0.045, 0.08, 0.035), vec3(0.22, 0.31, 0.12), noise2(at * 17.0)), moss * 0.92);
        float wet = smoothstep(0.13, 0.04, there.y + 0.04 * noise2(at * 5.0)); own *= mix(1.0, 0.42, wet);
        vec3 view = normalize(cameraPosition - vWorld), colour = lightIt(own * 1.5, up_, there, 1.1) * (0.55 + 0.75 * max(up_.y, 0.0)) + own * warmColour * glow * 0.14 * max(up_.y, 0.0) + mix(skyLow, warmColour, 0.3) * wet * pow(max(dot(n, normalize(view + vec3(0.0, flip, 0.0))), 0.0), 30.0) * 0.35;
        gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
      }`});
}

// ---------- the gate ----------
// Two boughs grow from the left and the right and bend into a ring round her. `grow` 0 to 1. Returns {meshList, grow, spotAt(share)}: places along the ring, 0 left foot to 1 right foot
export function buildGate(air, {z = -3.5, wide = 10.5, high = 14.5} = {}) {
  const grow = {value: 0}, spot = [], normal = [], more = [], list = [], SIDES = 9, STEPS = 90, random = buildRandom(9);
  const spotAt = (share) => {
    // both feet stand in the grass of the bank, further out than the ring
    const way = Math.PI * (1.12 - 1.24 * share), near_ = Math.max(0, 1 - Math.min(share, 1 - share) / 0.12), foot = near_ * near_ * (3 - 2 * near_), x = Math.cos(way) * wide, y = high * 0.46 + Math.sin(way) * high * 0.54;
    return new THREE.Vector3(x + Math.sign(share < 0.5 ? -1 : 1) * 3.6 * foot, y + (0.1 - y) * foot, z + 1.4 * Math.sin(share * 9));
  };
  const addTube = (placeAt, thickAt, bornAt, steps, isLeaf = false) => {
    const first = spot.length / 3;
    for (let step = 0; step <= steps; step += 1) {
      const u = step / steps, at = placeAt(u), turn = placeAt(Math.min(1, u + 0.01)).sub(placeAt(Math.max(0, u - 0.01))).normalize(), side = new THREE.Vector3(0.1, 0.1, 1).cross(turn).normalize(), up = turn.clone().cross(side);
      for (let around = 0; around <= SIDES; around += 1) { const angle = around / SIDES * TAU, out = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle)); spot.push(at.x, at.y, at.z); normal.push(out.x, out.y, out.z); more.push(thickAt(u), bornAt(u), around / SIDES, isLeaf ? -1 : u * 30); }
      if (step < steps) for (let around = 0; around < SIDES; around += 1) { const here = first + step * (SIDES + 1) + around; list.push(here, here + 1, here + SIDES + 2, here, here + SIDES + 2, here + SIDES + 1); }
    }
  };
  for (const isLeft of [true, false]) for (const strand of [0, 1, 2]) {
    // three boughs twine on each side
    const way = (u) => { const share = u * 0.56, at = spotAt(isLeft ? share : 1 - share), twist = u * 14 + strand * TAU / 3; return at.add(new THREE.Vector3(Math.cos(twist) * 0.42 * (1 - 0.6 * u), Math.sin(twist * 0.8) * 0.3, Math.sin(twist) * 0.42 * (1 - 0.6 * u))); };
    addTube(way, (u) => 0.34 * (1 - 0.85 * u) * (strand ? 0.75 : 1), (u) => u * 0.86, STEPS);
    // leaves sit close together on every bough and hang
    for (let leaf = 0; leaf < 90; leaf += 1) {
      const u = 0.05 + 0.94 * leaf / 90, from = way(u).add(new THREE.Vector3((random() - 0.5) * 0.5, (random() - 0.5) * 0.5, (random() - 0.5) * 0.5)), out = new THREE.Vector3((random() - 0.5) * 1.1, 0.25 - random() * 0.9, (random() - 0.5) * 1.1);
      addTube((v) => from.clone().addScaledVector(out, v).add(new THREE.Vector3(0, -0.25 * v * v, 0)), (v) => 0.012 + 0.13 * Math.sin(Math.PI * v) * (1 - 0.35 * v), (v) => u * 0.86 + 0.06 + 0.06 * v, 5, true);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aMore", new THREE.Float32BufferAttribute(more, 4));
  geometry.setIndex(list);
  const meshList = buildBoth(air, geometry, {uniforms: {grow},
    vertexShader: `uniform float grow; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore;
      void main() { float ripe = smoothstep(0.0, 0.25, grow * 1.05 - aMore.y); vWorld = position + normal * aMore.x * (0.15 + 0.85 * ripe); vWorld.y *= flip; vNormal_ = normal * vec3(1.0, flip, 1.0); vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: `uniform float grow; varying vec3 vWorld, vNormal_; varying vec4 vMore;
      void main() {
        if (grow * 1.05 < vMore.y) discard;
        float band = noise2(vec2(vMore.z * 5.0, vMore.w * 2.2)); vec3 own = mix(vec3(0.46, 0.47, 0.50), vec3(0.11, 0.11, 0.13), smoothstep(0.6, 0.8, band) * 0.8) * (0.8 + 0.35 * noise2(vMore.zw * 13.0)); if (vMore.w < -0.5) own = mix(vec3(0.12, 0.22, 0.17), vec3(0.30, 0.44, 0.34), noise2(vWorld.xy * 2.3));
        gl_FragColor = vec4(intoAir(lightIt(own, normalize(vNormal_), vWorld * vec3(1.0, flip, 1.0), 1.0) + own * warmColour * glow * (0.35 + 0.25 * beat), vWorld), 1.0);
      }`});

  return {meshList, grow, spotAt};
}

// ---------- the moons ----------
// `set(list)`: [{x, y, z, size, bright, open, turn, hangs}]. `open` 0 is a folded bud, 1 the round moon; `hangs` 1 draws its short string
export function buildMoons(air, most) {
  const sphere = new THREE.SphereGeometry(1, 40, 26), geometry = new THREE.InstancedBufferGeometry(), string = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", sphere.attributes.position);
  geometry.setIndex(sphere.index);
  string.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  string.setIndex([0, 1, 2, 0, 2, 3]);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage), own = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
  for (const one of [geometry, string]) { one.setAttribute("aPlace", place); one.setAttribute("aOwn", own); }
  const meshList = buildBoth(air, geometry, {
    vertexShader: `attribute vec4 aPlace, aOwn; varying vec3 vWorld, vOwn; varying vec2 vMoon;
      void main() {
        float open = aOwn.y, way = atan(position.x, position.z), pleat = (1.0 - open) * 0.30 * (abs(fract(way / 6.28318 * 14.0) - 0.5) * 2.0 - 0.5); vec3 p = position; vOwn = position;
        p.xz *= mix(0.34 * (1.0 - 0.55 * position.y), 1.0, open) * (1.0 + pleat); p.y *= mix(0.85, 0.94, open); p *= mix(0.42, 1.0, open);
        float c = cos(aOwn.z), s = sin(aOwn.z), swing = sin(time * 0.8 + aPlace.x * 1.7 + aPlace.z) * 0.09 * aOwn.w; p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); p.xy = vec2(p.x * cos(swing) - p.y * sin(swing), p.x * sin(swing) + p.y * cos(swing));
        vWorld = aPlace.xyz + p * aPlace.w; vWorld.y *= flip; vMoon = aOwn.xy; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `varying vec3 vWorld, vOwn; varying vec2 vMoon;
      void main() {
        float way = atan(vOwn.x, vOwn.z), rib = smoothstep(0.10, 0.0, abs(fract(asin(clamp(vOwn.y, -1.0, 1.0)) * 6.4) - 0.5) - 0.02), fold = smoothstep(0.30, 0.0, abs(fract(way / 6.28318 * 14.0) - 0.5)) * (1.0 - vMoon.y);
        // the grey seas of the moon, painted on the paper
        float sea = smoothstep(0.47, 0.66, fbm2(vec2(way * 1.3, vOwn.y * 1.9) + 4.0)) * 0.26 + 0.08 * smoothstep(0.5, 0.8, noise2(vec2(way * 5.0, vOwn.y * 6.0))), face = abs(dot(normalize(vOwn), normalize(cameraPosition - vWorld * vec3(1.0, flip, 1.0))));
        vec3 paper = mix(vec3(1.0, 0.95, 0.84), warmColour, 0.50) * mix(vec3(1.0), vec3(1.0, 0.80, 0.62), sea * vMoon.y * 2.0) * (1.0 - sea * vMoon.y) * (1.0 - 0.24 * rib - 0.45 * fold) * (0.94 + 0.12 * noise2(vec2(way * 22.0, vOwn.y * 26.0)));
        vec3 light = paper * (0.55 + 1.05 * exp(-dot(vOwn - vec3(0.0, -0.2, 0.0), vOwn - vec3(0.0, -0.2, 0.0)) * 0.45) * (0.4 + 0.6 * face)) * vMoon.x * (1.0 + beat * 0.16) + paper * (skyLow * 0.5 + skyTop * 0.4 + vec3(0.5, 0.40, 0.32) * dawn) * (1.0 - 0.6 * vMoon.x);
        gl_FragColor = vec4(intoAir(light * (1.0 - 0.65 * smoothstep(0.93, 0.985, abs(vOwn.y))), vWorld), 1.0);
      }`});
  meshList.push(...buildBoth(air, string, {
    vertexShader: `attribute vec4 aPlace, aOwn; varying vec3 vWorld; varying float vShown;
      void main() { vec3 at = aPlace.xyz + vec3(0.0, aPlace.w * mix(0.35, 0.92, aOwn.y) + position.y * 0.75, 0.0); at.y *= flip; vec4 view = viewMatrix * vec4(at, 1.0); view.x += position.x * 0.014; vWorld = at; vShown = aOwn.w; gl_Position = projectionMatrix * view; }`,
    fragmentShader: "varying vec3 vWorld; varying float vShown; void main() { if (vShown < 0.5) discard; gl_FragColor = vec4(intoAir(skyLow * 0.5 + warmColour * 0.10, vWorld), 1.0); }"}));

  return {meshList, set(moonList) {
    const count = Math.min(most, moonList.length);
    for (let number = 0; number < count; number += 1) { const {x, y, z, size, bright, open = 1, turn = 0, hangs = 0} = moonList[number]; place.array.set([x, y, z, size], number * 4); own.array.set([bright, open, turn, hangs], number * 4); }
    geometry.instanceCount = string.instanceCount = count;
    place.needsUpdate = own.needsUpdate = true;
  }};
}

// The large moon of paper that carries the artist's name at the end
export function buildNameMoon(air) {
  const sheet = Object.assign(document.createElement("canvas"), {width: 2048, height: 1024}), pen = sheet.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 2048, 1024);
  pen.fillStyle = "#fff";
  pen.font = "600 118px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", 1024, 520, 430);
  const picture = Object.assign(new THREE.CanvasTexture(sheet), {generateMipmaps: false, minFilter: THREE.LinearFilter}), geometry = new THREE.SphereGeometry(1, 64, 40);
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: {...air, flip: {value: flip}, sheet: {value: picture}, bright: {value: 1}}, side: THREE.DoubleSide,
      vertexShader: "uniform float flip; varying vec3 vOwn, vWorld; void main() { vOwn = position; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; vWorld.y *= flip; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_POOL} uniform float flip, bright; uniform sampler2D sheet; varying vec3 vOwn, vWorld;
        void main() {
          if (flip < 0.0 && !isInPool(vWorld)) discard;
          float way = atan(vOwn.x, vOwn.z), high = asin(clamp(vOwn.y, -1.0, 1.0)), ink = texture2D(sheet, vec2(0.5 + way / 6.28318, 0.5 + high / 3.14159)).r, rib = smoothstep(0.10, 0.0, abs(fract(high * 6.4) - 0.5) - 0.02), sea = smoothstep(0.47, 0.66, fbm2(vec2(way * 1.3, vOwn.y * 1.9) + 9.0)) * 0.10;
          vec3 paper = mix(vec3(0.98, 0.94, 0.86), warmColour, 0.34) * (1.0 - sea * (1.0 - ink)) * (1.0 - 0.18 * rib * (1.0 - ink)) * (0.95 + 0.10 * noise2(vec2(way * 22.0, vOwn.y * 26.0)));
          gl_FragColor = vec4(mix(paper * (0.55 + 0.42 * exp(-dot(vOwn - vec3(0.0, -0.2, 0.4), vOwn - vec3(0.0, -0.2, 0.4)) * 0.6)) * bright, vec3(0.10, 0.06, 0.05), ink * 0.92), 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });

  return {meshList, set({x, y, z, size, turn, shown}) { for (const mesh of meshList) { mesh.visible = shown; mesh.position.set(x, y, z); mesh.scale.set(size, size * 0.94, size); mesh.rotation.set(0, turn, 0); } }};
}
