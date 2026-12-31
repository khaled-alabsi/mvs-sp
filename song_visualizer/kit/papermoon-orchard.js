// What grows on the hill of Orchard of Paper Moons: old fruit trees with silver bark, and round moons of ribbed paper that unfold from a bud, glow on their boughs and fly.
import * as THREE from "three";
import {AIR, NOISE, THROUGH_POOL} from "./papermoon-hill.js";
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
  const random = buildRandom(seed), spot = [], normal = [], more = [], list = [], hangList = [], SIDES = 7;
  const addLeaf = (at, isBlossom) => {
    const a = random() * TAU, b = random() * TAU, right = new THREE.Vector3(Math.cos(a), Math.sin(b) * 0.4, Math.sin(a)), up = new THREE.Vector3(Math.sin(b) * 0.6, -0.8, Math.cos(b) * 0.6).normalize(), first = spot.length / 3, own = random();
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { spot.push(at.x, at.y, at.z); normal.push(right.x * x * 0.5 + up.x * y, right.y * x * 0.5 + up.y * y, right.z * x * 0.5 + up.z * y); more.push(x, y, own, isBlossom ? 2 : 1); }
    list.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const addBranch = (from, way, long, wide, depth) => {
    const STEPS = [9, 9, 7, 5][depth], at = from.clone(), turn = way.clone().normalize(), first = spot.length / 3, childList = [];
    for (let step = 0; step <= STEPS; step += 1) {
      const share = step / STEPS, thick = wide * (1 - 0.6 * share) * (depth === 0 ? 1 + 0.9 * Math.exp(-share * 8) : 1) * (0.88 + 0.24 * random()), side = new THREE.Vector3(0.1, 0, 1).cross(turn).normalize(), up = turn.clone().cross(side).normalize();
      for (let around = 0; around <= SIDES; around += 1) {
        const angle = around / SIDES * TAU, out = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
        spot.push(at.x + out.x * thick, at.y + out.y * thick, at.z + out.z * thick);
        normal.push(out.x, out.y, out.z);
        more.push(around / SIDES, step * long / STEPS, depth, 0);
      }
      if (step < STEPS) for (let around = 0; around < SIDES; around += 1) { const here = first + step * (SIDES + 1) + around; list.push(here, here + 1, here + SIDES + 2, here, here + SIDES + 2, here + SIDES + 1); }
      if (depth < 3 && share > (depth === 0 ? 0.45 : 0.22) && (depth === 0 || random() < 0.72)) childList.push({at: at.clone(), way: turn.clone(), thick});
      if (depth >= 2) for (let leaf = 0; leaf < 3; leaf += 1) addLeaf(at.clone().add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.7)), leaf === 2);
      if (depth >= 1 && depth < 3 && share > 0.45 && random() < 0.5) hangList.push(at.clone().add(new THREE.Vector3(0, -thick, 0)));
      // boughs rise first, then their weight pulls them down
      turn.add(new THREE.Vector3(random() - 0.5, (depth === 0 ? 0.3 : 0.30 - share * 0.62) * 0.9 + (random() - 0.5) * 0.5, random() - 0.5).multiplyScalar(depth === 0 ? 0.30 : 0.42)).normalize();
      at.addScaledVector(turn, long / STEPS);
    }
    let angle = random() * TAU;
    for (const child of childList) {
      angle += 2.4;
      addBranch(child.at, child.way.multiplyScalar(0.35).add(new THREE.Vector3(Math.cos(angle), 0.35 + 0.3 * random(), Math.sin(angle))), long * (depth === 0 ? 0.95 : 0.52) * (0.8 + 0.4 * random()), child.thick * 0.55, depth + 1);
    }
  };
  addBranch(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3((random() - 0.5) * 0.5, 1, (random() - 0.5) * 0.5), 6.4, 0.62, 0);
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
        void main() {
          vec3 own, n = normalize(vNormal_); float warm = 0.55 + 0.8 * smoothstep(2.0, 6.0, vHigh);
          if (vMore.w > 1.5) {
            // a blossom of five petals
            vec2 at = vec2(vMore.x, vMore.y * 2.0 - 1.0); float way = atan(at.x, at.y), far = length(at); if (far > 0.62 + 0.36 * abs(cos(way * 2.5))) discard;
            own = mix(mix(vec3(0.92, 0.62, 0.70), vec3(0.95, 0.86, 0.84), smoothstep(0.35, 0.95, far) * (0.35 + 0.65 * vMore.z)), vec3(0.95, 0.66, 0.24), smoothstep(0.22, 0.10, far)) * (0.55 + 0.35 * smoothstep(1.5, 6.5, vHigh));
          } else if (vMore.w > 0.5) {
            if (abs(vMore.x) > 1.05 * sin(3.14159 * clamp(vMore.y, 0.0, 1.0)) * (1.0 - 0.3 * vMore.y)) discard;
            own = mix(vec3(0.10, 0.17, 0.14), vec3(0.26, 0.38, 0.32), vMore.z) * (0.75 + 0.5 * smoothstep(0.10, 0.02, abs(vMore.x))); warm *= 0.42;
          } else {
            // silver bark with dark bands and lichen
            float band = noise2(vec2(vMore.x * 5.0, vMore.y * 3.2)), crack = 1.0 - abs(noise2(vec2(vMore.x * 9.0, vMore.y * 0.9)) * 2.0 - 1.0);
            own = mix(vec3(0.42, 0.43, 0.46), vec3(0.10, 0.10, 0.12), smoothstep(0.60, 0.80, band) * 0.75 + 0.35 * smoothstep(0.75, 0.98, crack)) * (0.8 + 0.35 * noise2(vMore.xy * 17.0)); own = mix(own, vec3(0.30, 0.36, 0.24), 0.5 * smoothstep(0.62, 0.8, noise2(vMore.xy * vec2(4.0, 1.3) + 9.0)));
          }
          gl_FragColor = vec4(intoAir(lightIt(own, n, vWorld * vec3(1.0, flip, 1.0), warm) + own * warmColour * glow * 0.16 * warm, vWorld), 1.0);
        }`}));
  });

  return {meshList, hangList, spring};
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
