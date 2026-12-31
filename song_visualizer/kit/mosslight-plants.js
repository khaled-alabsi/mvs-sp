// What grows in the wood of The Forest Learned My Name: ferns that unroll, pale mushrooms on a fallen trunk, green lamps like the dry husks of a lantern plant, and her
// shadow, which takes root and becomes a tree of light.
import * as THREE from "three";
import {AIR, NOISE} from "./mosslight-wood.js";
import {buildRandom} from "./song.js";

const TAU = Math.PI * 2;

function addInstances(geometry, name, size, values) {
  const attribute = new THREE.InstancedBufferAttribute(values instanceof Float32Array ? values : new Float32Array(values), size);
  geometry.setAttribute(name, attribute);

  return attribute;
}

// Upright and upside down below the water, from one geometry
function buildBoth(air, geometry, {vertexShader, fragmentShader, uniforms = {}, ...more}) {
  return [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...uniforms, flip: {value: flip}}, side: THREE.DoubleSide, vertexShader: `uniform float flip, time; ${vertexShader}`,
      fragmentShader: `${NOISE} ${AIR} uniform float flip; ${fragmentShader}`, ...more}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -1 : 0;

    return mesh;
  });
}

// ---------- ferns ----------
// `fernList`: [{x, y, z, high, seed}]. A frond is a coil at first and opens to an arch: `aBorn` is the light's way at which it begins (compared with `open`)
export function buildFerns(air, fernList) {
  const FRONDS = 9, STEPS = 22, spot = [], list = [], place = [], more = [], open = {value: 0};
  for (let step = 0; step <= STEPS; step += 1) spot.push(-1, step / STEPS, 0, 0, step / STEPS, 0, 1, step / STEPS, 0);
  for (let step = 0; step < STEPS; step += 1) for (const side of [0, 1]) { const at = step * 3 + side; list.push(at, at + 1, at + 4, at, at + 4, at + 3); }
  const random = buildRandom(77);
  for (const {x, y, z, high, seed} of fernList) for (let frond = 0; frond < FRONDS; frond += 1) {
    place.push(x, y, z, frond / FRONDS * TAU + seed * 9 + random() * 0.4);
    more.push(high * (0.75 + 0.4 * random()), random(), Math.hypot(x, z) + random() * 7);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  addInstances(geometry, "aPlace", 4, place);
  addInstances(geometry, "aMore", 3, more);
  geometry.instanceCount = place.length / 4;
  const meshList = buildBoth(air, geometry, {uniforms: {open},
    vertexShader: `uniform float open; attribute vec4 aPlace; attribute vec3 aMore; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vSeed, vOpen;
      void main() {
        float s = position.y, own = smoothstep(0.0, 9.0, open - aMore.z); vec2 at = vec2(0.0), way = vec2(0.0, 1.0);
        // walk along the rib: how far it is still rolled in decides how sharply it turns
        for (int i = 0; i < 12; i++) {
          float u = (float(i) + 0.5) / 12.0 * s, coil = 13.0 * pow(u, 1.6) * (1.0 - own), arch = (0.18 + 1.75 * u * u + 0.12 * sin(time * 0.8 + aPlace.w * 3.0 + aPlace.x) * u) * own;
          float turn = coil + arch; way = vec2(sin(turn), cos(turn)); at += way * s / 12.0;
        }
        float high = aMore.x * mix(0.38, 1.0, own), wide = aMore.x * 0.24 * mix(0.05, 1.0, smoothstep(0.25, 1.0, own)) * pow(max(sin(3.14159 * min(1.0, s * 0.94 + 0.05)), 0.0), 0.75) * (1.0 - 0.25 * s);
        vec2 out_ = vec2(sin(aPlace.w), cos(aPlace.w)), side = vec2(out_.y, -out_.x);
        // the leaves hang a little on both sides of the rib
        vWorld = aPlace.xyz + vec3(out_.x * at.x, at.y, out_.y * at.x) * high + (vec3(side.x, 0.0, side.y) * position.x + vec3(0.0, -0.28 * abs(position.x), 0.0)) * wide;
        vNormal_ = normalize(vec3(out_.x * -way.y, way.x, out_.y * -way.y) * -1.0 + vec3(side.x, 0.0, side.y) * position.x * 0.35); vNormal_.y = abs(vNormal_.y);
        vWorld.y *= flip; vNormal_.y *= flip; vAt = vec2(position.x, s); vSeed = aMore.y; vOpen = own;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vSeed, vOpen;
      void main() {
        if (flip < 0.0 && vWorld.y > 0.0) discard;
        // leaflets: pointed, with a toothed edge, slanting to the tip
        float across = abs(vAt.x), along = vAt.y * 30.0 - across * 1.6, leaf = abs(fract(along) - 0.5) * 2.0, tooth = 0.10 * (0.5 + 0.5 * sin(across * 70.0)), rib = smoothstep(0.075, 0.045, across);
        if (leaf > 1.0 - across * 0.72 - tooth * across && rib < 0.5) discard;
        vec3 own = mix(vec3(0.07, 0.13, 0.05), vec3(0.32, 0.41, 0.14), vSeed * 0.5 + 0.5 * vAt.y); own *= 0.75 + 0.35 * smoothstep(0.0, 0.7, leaf); own = mix(own, vec3(0.30, 0.22, 0.09), rib * 0.8);
        vec3 n = normalize(vNormal_ + vec3((fract(along) - 0.5) * 0.6, 0.0, 0.0)), view = normalize(cameraPosition - vWorld); float far = length(vWorld.xz);
        // light shines through the thin leaf
        vec3 colour = lightIt(own * 1.25, n, vWorld) + own * lampColour * burns(far, 0.0) * 0.38 * (0.4 + 0.6 * max(dot(-view, normalize(vec3(-vWorld.x, 2.0, -vWorld.z))), 0.0));
        colour += lampColour * own * (1.0 - vOpen) * smoothstep(0.02, 0.5, vOpen) * 1.6;
        gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
      }`});

  return {meshList, open};
}

// ---------- mushrooms ----------
// One for each pitch: `set(levels)` lets each one stand higher and shine brighter. `spotList`: [{x, y, z, size, seed}]
export function buildMushrooms(air, spotList) {
  const outline = [[0.0, 0.0], [0.11, 0.0], [0.085, 0.25], [0.075, 0.6], [0.09, 0.78], [0.30, 0.72], [0.46, 0.70], [0.50, 0.74], [0.46, 0.86], [0.34, 0.99], [0.17, 1.08], [0.0, 1.11]].map((one) => new THREE.Vector2(...one));
  const profile = new THREE.SplineCurve(outline).getPoints(40).map((one) => new THREE.Vector2(Math.max(0, one.x), one.y)), shape = new THREE.LatheGeometry(profile, 28), geometry = new THREE.InstancedBufferGeometry();
  for (const name of ["position", "normal", "uv"]) geometry.setAttribute(name, shape.attributes[name]);
  geometry.setIndex(shape.index);
  addInstances(geometry, "aPlace", 4, spotList.flatMap(({x, y, z, size}) => [x, y, z, size]));
  addInstances(geometry, "aSeed", 1, spotList.map(({seed}) => seed));
  const level = addInstances(geometry, "aLevel", 1, new Float32Array(spotList.length)).setUsage(THREE.DynamicDrawUsage), risen = {value: 0};
  geometry.instanceCount = spotList.length;
  const meshList = buildBoth(air, geometry, {uniforms: {risen},
    vertexShader: `uniform float risen; attribute vec4 aPlace; attribute float aSeed, aLevel; varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vLevel, vSeed, vHigh;
      void main() {
        float come = smoothstep(0.0, 0.35, risen * 1.35 - aSeed), high = (0.62 + 1.05 * aLevel) * come; vec3 p = position * aPlace.w; p.xz *= (0.75 + 0.25 * come + 0.12 * aLevel) * come; p.y *= high;
        float lean_ = (aSeed - 0.5) * 0.5; p.x += lean_ * p.y * p.y * 0.35; p.z += 0.25 * p.y;
        // one that stands above the water: its mirrored stem runs on to the waterline, else a cut end hangs in the pool
        vWorld = aPlace.xyz + p; if (flip < 0.0 && position.y < 0.02) vWorld.y = min(vWorld.y, -0.1); vWorld.y *= flip; vNormal_ = normalize(vec3(normal.x, normal.y / max(high, 0.2), normal.z)) * vec3(1.0, flip, 1.0); vAt = uv; vLevel = aLevel * come; vSeed = aSeed; vHigh = position.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `varying vec3 vWorld, vNormal_; varying vec2 vAt; varying float vLevel, vSeed, vHigh;
      void main() {
        if (flip < 0.0 && vWorld.y > 0.0) discard;
        float cap = smoothstep(0.66, 0.74, vHigh), under = cap * smoothstep(0.05, -0.25, vNormal_.y * flip), gills = 0.62 + 0.38 * sin(vAt.x * 6.28318 * 34.0);
        vec3 own = mix(vec3(0.62, 0.64, 0.50), mix(vec3(0.46, 0.60, 0.52), vec3(0.72, 0.70, 0.52), vSeed), cap) * (0.85 + 0.25 * noise2(vAt * 60.0)); own *= mix(1.0, gills, under);
        vec3 n = normalize(vNormal_); float face = abs(dot(n, normalize(cameraPosition - vWorld)));
        vec3 glow = mix(vec3(0.42, 0.95, 0.72), vec3(0.95, 1.0, 0.66), vSeed) * (0.05 + 1.25 * vLevel * vLevel) * (0.12 + 0.95 * under * gills + 0.40 * cap * (1.0 - face) * (1.0 - face) + 0.35 * (1.0 - cap) * smoothstep(0.1, 0.7, vHigh));
        gl_FragColor = vec4(intoAir(lightIt(own, n, vWorld) + glow, vWorld), 1.0);
      }`});

  return {meshList, risen, set(levelOf) { for (let number = 0; number < spotList.length; number += 1) level.array[number] = levelOf(number); level.needsUpdate = true; }};
}

// ---------- the green lamps ----------
// A lamp is the husk of a lantern plant: five ribs, a net of veins, a light inside. `set(list)`: [{x, y, z, size, bright, tone, turn, hangs}]; `hangs` draws its thread
export function buildLamps(air, most) {
  const outline = Array.from({length: 25}, (_, step) => { const u = step / 24, y = 1 - 2 * u; return new THREE.Vector2(Math.max(0, Math.sin(Math.PI * u) ** 0.8 * (0.86 - 0.20 * u)), y * (u > 0.5 ? 1.18 : 0.92)); }).reverse();
  const shape = new THREE.LatheGeometry(outline, 40), geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", shape.attributes.position);
  geometry.setAttribute("uv", shape.attributes.uv);
  geometry.setIndex(shape.index);
  const place = addInstances(geometry, "aPlace", 4, new Float32Array(most * 4)).setUsage(THREE.DynamicDrawUsage), glow = addInstances(geometry, "aGlow", 4, new Float32Array(most * 4)).setUsage(THREE.DynamicDrawUsage);
  const meshList = buildBoth(air, geometry, {
    vertexShader: `attribute vec4 aPlace, aGlow; varying vec3 vWorld, vOwn; varying vec2 vAt; varying vec4 vGlow;
      void main() {
        float way = uv.x * 6.28318, rib = 0.90 + 0.10 * pow(abs(cos(way * 2.5)), 6.0) + 0.02; vec3 p = position; p.xz *= rib; vOwn = p; float c = cos(aGlow.z), s = sin(aGlow.z);
        p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); float swing = sin(time * 0.7 + aPlace.x * 2.0 + aPlace.z) * 0.10 * aGlow.w; p.xy = vec2(p.x * cos(swing) - p.y * sin(swing), p.x * sin(swing) + p.y * cos(swing));
        vWorld = aPlace.xyz + p * aPlace.w; vWorld.y *= flip; vAt = uv; vGlow = aGlow;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `varying vec3 vWorld, vOwn; varying vec2 vAt; varying vec4 vGlow;
      void main() {
        if (flip < 0.0 && vWorld.y > 0.0) discard;
        float way = vAt.x * 6.28318, rib = pow(abs(cos(way * 2.5)), 22.0), vein = smoothstep(0.80, 0.97, 1.0 - abs(noise2(vec2(way * 5.0, vOwn.y * 7.0 + abs(sin(way * 2.5)) * 2.0)) * 2.0 - 1.0));
        float heart = exp(-dot(vOwn - vec3(0.0, -0.15, 0.0), vOwn - vec3(0.0, -0.15, 0.0)) * 0.9), face = abs(dot(normalize(vOwn + 0.001), normalize(cameraPosition - vWorld)));
        vec3 skin = mix(lampColour, vec3(1.0, 0.92, 0.50), vGlow.y * 0.55) * vec3(0.92, 1.0, 0.72) * (0.42 + 1.25 * heart * (0.45 + 0.55 * face)) * (1.0 - 0.45 * max(rib, vein * 0.75)) * vGlow.x * (1.0 + beat * 0.25);
        gl_FragColor = vec4(intoAir(skin + vec3(0.05, 0.07, 0.03) * (1.0 - vGlow.x), vWorld), 1.0);
      }`});
  // the threads on which lamps hang from the crowns
  const thread = new THREE.InstancedBufferGeometry();
  thread.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  thread.setIndex([0, 1, 2, 0, 2, 3]);
  thread.setAttribute("aPlace", place);
  thread.setAttribute("aGlow", glow);
  meshList.push(...buildBoth(air, thread, {transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aPlace, aGlow; varying vec3 vWorld; varying float vShown;
      void main() {
        vec3 at = aPlace.xyz + vec3(0.0, aPlace.w * 0.9 + position.y * 70.0, 0.0); at.y *= flip; vec4 view = viewMatrix * vec4(at, 1.0); view.x += position.x * max(0.018, -view.z * 0.0006);
        vWorld = at; vShown = aGlow.w * step(0.01, aPlace.w); gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: "varying vec3 vWorld; varying float vShown; void main() { if (vShown < 0.02 || (flip < 0.0 && vWorld.y > 0.0)) discard; gl_FragColor = vec4(intoAir(mistColour * 1.1, vWorld), 0.22 * vShown); }"}));

  return {meshList, set(lampList) {
    const count = Math.min(most, lampList.length);
    for (let number = 0; number < count; number += 1) { const {x, y, z, size, bright, tone = 0, turn = 0, hangs = 0} = lampList[number]; place.array.set([x, y, z, size], number * 4); glow.array.set([bright, tone, turn, hangs], number * 4); }
    geometry.instanceCount = thread.instanceCount = count;
    place.needsUpdate = glow.needsUpdate = true;
  }};
}

// ---------- her shadow, which becomes a tree ----------
// Every branch knows when it is born. `grow` 0 to 1 lets the tree rise from the root to the last twig; `light` 0 is a shadow, 1 a tree of light with leaves
export function buildShadowTree(air, {x = 0, y = 0, z = 0, high = 30, seed = 5} = {}) {
  const random = buildRandom(seed), spot = [], normal = [], face = [], more = [], list = [], leafList = [], V = (one, two, three) => new THREE.Vector3(one, two, three);
  // one row for each order of the wood: the trunk, the boughs, the branches, the twigs. `lasts`: how much of the tree's growth one needs, `end`: how thick its tip still is,
  // `wander`: how far it leaves its way, `sag`: how much its own weight bends its outer half down, `children`: how many grow out of it, from the share `bare` on
  const ORDERS = [{steps: 44, sides: 32, lasts: 0.34, end: 0.42, wander: 0.05, sag: 0, children: 10, bare: 0.36, strands: 0.16}, {steps: 30, sides: 18, lasts: 0.26, end: 0.24, wander: 0.13, sag: 0.055, children: 8, bare: 0.24, strands: 0.10},
                  {steps: 18, sides: 9, lasts: 0.18, end: 0.24, wander: 0.20, sag: 0.10, children: 6, bare: 0.20, strands: 0}, {steps: 11, sides: 6, lasts: 0.12, end: 0.16, wander: 0.26, sag: 0.13, children: 0, bare: 1, strands: 0},
                  {steps: 28, sides: 16, lasts: 0.18, end: 0, wander: 0.17, sag: 0, children: 0, bare: 1, strands: 0.10}];   // the last row: a root
  const barkSpot = [];
  const addBranch = (from, way, lean, long, wide, born, order, isRoot = false) => {
    const {steps, sides, lasts, end, wander, sag, children, bare, strands} = ORDERS[order], at = from.clone(), turn = way.clone().normalize(), first = spot.length / 3, drift = V(0, 0, 0), rowList = [], own = random() * TAU;
    const side = V(0, 0, 1).cross(turn).normalize();
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps, taper = isRoot ? 0.05 + 0.95 * (1 - share) ** 1.6 : 1 - (1 - end) * share, thick = wide * taper * (order === 0 ? 1 + 1.3 * Math.exp(-share * 14) : 1);
      side.addScaledVector(turn, -side.dot(turn)).normalize();                       // carried along without a twist
      const up = turn.clone().cross(side).normalize();
      for (let around = 0; around <= sides; around += 1) {
        // strands that wind round the trunk and run on into the boughs; `slope` turns the light on them
        const angle = around / sides * TAU, wind = angle * 5 + share * 5 + own, wave = strands * (Math.sin(wind) + 0.45 * Math.sin(angle * 9 - share * 4)), slope = strands * (5 * Math.cos(wind) + 4 * Math.cos(angle * 9 - share * 4));
        const out = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle)), along = side.clone().multiplyScalar(-Math.sin(angle)).addScaledVector(up, Math.cos(angle)), look = out.clone().addScaledVector(along, -slope).normalize();
        spot.push(at.x, at.y, at.z);
        normal.push(out.x, out.y, out.z);
        face.push(look.x, look.y, look.z);
        more.push(thick * (1 + wave), born + share * lasts, order);
        barkSpot.push(around / sides, share * long + own * 9, 2 * Math.max(3, Math.round(TAU * wide * 2.0)), thick);     // round, along, furrows round it, how thick
      }
      if (step < steps) for (let around = 0; around < sides; around += 1) { const here = first + step * (sides + 1) + around; list.push(here, here + 1, here + sides + 2, here, here + sides + 2, here + sides + 1); }
      if (!isRoot && (order === 3 || (order === 2 && share > 0.75)) && share > 0.15) for (let leaf = 0; leaf < 2; leaf += 1) leafList.push(at.x + (random() - 0.5) * 0.5, at.y + (random() - 0.5) * 0.5, at.z + (random() - 0.5) * 0.5, Math.min(0.97, born + share * lasts + 0.05), random());
      rowList.push({at: at.clone(), way: turn.clone(), share, thick});
      drift.add(V(random() - 0.5, random() - 0.5, random() - 0.5)).multiplyScalar(0.80);
      turn.addScaledVector(drift, wander);
      if (lean) turn.addScaledVector(lean, 0.30 * (1 - share) ** 2);                  // it leaves its parent in a curve, not in a corner
      if (order === 1) turn.y += 0.05 * (0.55 - share);                               // a bough climbs first
      turn.y -= sag * Math.max(0, share - 0.45) * (isRoot ? 0 : 1);
      if (isRoot) turn.y = -0.02 - 0.45 * Math.exp(-share * 6) - 0.55 * Math.max(0, share - 0.68) / 0.32;   // it leaves the trunk downwards, runs on and dives in
      if (order === 0) turn.lerp(V(-at.x * 0.06, 1, -at.z * 0.06).normalize(), 0.10);  // the trunk finds back to its upright
      turn.normalize();
      at.addScaledVector(turn, long / steps);
    }
    if (isRoot) return;
    for (let number = 0; number < children; number += 1) {
      const share = bare + (1 - bare) * (number + 0.75 * random()) / children, row = rowList[Math.min(steps, Math.round(share * steps))];
      // round the trunk they follow each other by the golden angle; on a bough they leave to one side and then to the other
      const angle = own + number * 2.4, aside = V(-row.way.z, 0, row.way.x).multiplyScalar(number % 2 ? 1 : -1);
      const out = order === 0 ? V(Math.cos(angle), 0.30 + 0.75 * share, Math.sin(angle) * 0.7) : aside.multiplyScalar(0.75).add(V(0, 0.30 * random() + 0.05, 0)).add(V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.7));
      const reach = order === 0 ? high * (0.44 - 0.20 * share) : long * (0.58 - 0.24 * share);
      addBranch(row.at, row.way.clone().add(out.clone().multiplyScalar(0.35)), out, reach * (0.8 + 0.4 * random()), row.thick * [0.52, 0.50, 0.46][order], born + row.share * lasts, order + 1);
    }
  };
  addBranch(V(0, -0.4, 0), V(0.10, 1, 0), null, high * 0.46, high * 0.036, 0, 0);
  // roots that feel their way over the ground first
  for (let root = 0; root < 9; root += 1) { const angle = root / 9 * TAU + random() * 0.5; addBranch(V(Math.cos(angle) * 0.8, 0.95, Math.sin(angle) * 0.8), V(Math.cos(angle), -0.4, Math.sin(angle) * 0.8), null, high * (0.16 + 0.11 * random()), high * (0.014 + 0.006 * random()), 0, 4, true); }
  const geometry = new THREE.BufferGeometry(), grow = {value: 0}, light = {value: 0}, uniforms = {grow, light, stand: {value: new THREE.Vector3(x, y, z)}};
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aMore", new THREE.Float32BufferAttribute(more, 3));
  geometry.setAttribute("aFace", new THREE.Float32BufferAttribute(face, 3));
  geometry.setAttribute("aBark", new THREE.Float32BufferAttribute(barkSpot, 4));
  geometry.setIndex(list);
  const meshList = buildBoth(air, geometry, {uniforms,
    vertexShader: `uniform float grow; uniform vec3 stand; attribute vec3 aMore, aFace; attribute vec4 aBark; varying vec3 vWorld, vNormal_; varying vec4 vBark; varying float vBorn;
      void main() {
        // a shoot is a fine point where it grows, and thickens slowly below it
        float ripe = smoothstep(0.0, 0.36, grow * 1.08 - aMore.y); vec3 p = position + normal * aMore.x * (0.02 + 0.98 * ripe); p.x += sin(time * 0.5 + p.y * 0.2) * 0.006 * p.y;
        vWorld = p + stand; vWorld.y *= flip; vNormal_ = aFace * vec3(1.0, flip, 1.0); vBorn = aMore.y; vBark = aBark;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `uniform float grow, light; varying vec3 vWorld, vNormal_; varying vec4 vBark; varying float vBorn;
      // noise that closes round a branch: after n cells it is the same again
      float ringNoise(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, n), b = mod(i.x + 1.0, n); return mix(mix(hash2(vec2(a, i.y)), hash2(vec2(b, i.y)), f.x), mix(hash2(vec2(a, i.y + 1.0)), hash2(vec2(b, i.y + 1.0)), f.x), f.y); }
      void main() {
        float tip = grow * 1.08 - vBorn; if (tip < 0.0 || (flip < 0.0 && vWorld.y > 0.0)) discard;
        // plates of bark with furrows between them, which run along the branch, fork and close; far away they melt into one tone
        float cells = floor(vBark.z + 0.5), along = vBark.y, high = vWorld.y * flip, near = 1.0 - smoothstep(0.25, 0.9, fwidth(vBark.x * cells));
        float round_ = vBark.x * cells + (ringNoise(vec2(vBark.x * cells * 0.5, along * 0.9), cells * 0.5) - 0.5) * 1.5;
        float wide = abs(ringNoise(vec2(round_, along * 0.8), cells) * 2.0 - 1.0), slim = abs(ringNoise(vec2(round_ * 3.0, along * 3.4), cells * 3.0) * 2.0 - 1.0), grain = ringNoise(vec2(round_ * 7.0, along * 13.0), cells * 7.0);
        float furrow = (1.0 - smoothstep(0.02, 0.34, wide)) * near, bark = mix(0.55, 0.62 * smoothstep(0.02, 0.42, wide) + 0.24 * smoothstep(0.0, 0.5, slim) + 0.14 * grain, near);
        vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vWorld); float edge = pow(1.0 - abs(dot(n, view)), 2.5);
        n = lean(n, vWorld, bark * 0.16 * min(vBark.w, 1.2));
        float moss = smoothstep(0.55, 0.95, 0.75 * noise2(vec2(vWorld.x + vWorld.z, high) * 0.7) + 0.45 * max(n.y * flip, 0.0) + 0.50 * exp(-max(high, 0.0) * 0.35) - 0.35 * furrow);
        // light climbs deep in the furrows, a piece here and a piece there
        float sap = 0.07 * furrow * smoothstep(0.45, 0.85, noise2(vec2(round_ * 0.4, along * 0.5 - time * 0.7)));
        // a shadow with a thin seam of light, whose tips shine while they grow; later the sap itself shines
        vec3 colour = vec3(0.004, 0.012, 0.010) + lampColour * edge * 0.10 + lampColour * exp(-tip * 34.0) * 0.8 * step(grow, 0.995) + mix(lampColour, vec3(1.0, 0.80, 0.42), 0.35) * sap * light * (1.2 + 0.5 * beat);
        vec3 wood = mix(vec3(0.05, 0.04, 0.035), vec3(0.42, 0.34, 0.26), bark * bark) * (0.75 + 0.5 * noise2(vec2(round_ * 0.5, along * 0.4)));
        colour += lightIt(mix(wood, mix(vec3(0.06, 0.10, 0.04), vec3(0.30, 0.37, 0.13), 0.6 * noise2(vec2(vWorld.x + vWorld.z * 0.6, vWorld.y * 1.6 + vWorld.z) * 5.0) + 0.4 * noise2(vec2(vWorld.x - vWorld.z * 0.6, vWorld.y * 1.6 - vWorld.z) * 13.0)), moss * 0.85), n, vWorld) * light;
        gl_FragColor = vec4(mix(colour, intoAir(colour, vWorld), 0.55), 1.0);
      }`});
  // leaves of light
  const leaf = new THREE.InstancedBufferGeometry(), count = leafList.length / 5;
  leaf.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  leaf.setIndex([0, 1, 2, 0, 2, 3]);
  addInstances(leaf, "aSpot", 3, Array.from({length: count}, (_, number) => leafList.slice(number * 5, number * 5 + 3)).flat());
  addInstances(leaf, "aOwn", 2, Array.from({length: count}, (_, number) => leafList.slice(number * 5 + 3, number * 5 + 5)).flat());
  leaf.instanceCount = count;
  meshList.push(...buildBoth(air, leaf, {uniforms,
    vertexShader: `uniform float grow, light; uniform vec3 stand; attribute vec3 aSpot; attribute vec2 aOwn; varying vec3 vWorld; varying vec2 vAt; varying float vSeed;
      void main() {
        float come = smoothstep(0.0, 0.10, grow * 1.08 - aOwn.x) * smoothstep(aOwn.y * 0.7, aOwn.y * 0.7 + 0.3, light), a = aOwn.y * 40.0 + sin(time * 0.9 + aOwn.y * 60.0) * 0.4, b = aOwn.y * 91.0 + sin(time * 0.6 + aOwn.y * 33.0) * 0.5;
        vec2 p = position.xy * vec2(0.23, 0.43) * (0.65 + 0.7 * fract(aOwn.y * 7.0)) * come; vec3 right = vec3(cos(a), sin(a) * 0.4, sin(a)), up = normalize(vec3(sin(b) * 0.7, -1.0, cos(b) * 0.7));
        vWorld = aSpot + stand + right * p.x + up * (p.y + 0.4 * come); vWorld.y *= flip; vAt = position.xy; vSeed = aOwn.y; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `uniform float light; varying vec3 vWorld; varying vec2 vAt; varying float vSeed;
      void main() {
        float shape = abs(vAt.x) - 0.92 * (1.0 - vAt.y * vAt.y) * (0.72 - 0.28 * vAt.y); if (shape > 0.0 || (flip < 0.0 && vWorld.y > 0.0)) discard;
        float vein = max(smoothstep(0.07, 0.02, abs(vAt.x)), 0.6 * smoothstep(0.85, 1.0, abs(fract(vAt.y * 3.0 - abs(vAt.x) * 1.4) * 2.0 - 1.0)));
        // most leaves are mint, some are gold, and a wave of light goes through the crown
        vec3 own = mix(lampColour * vec3(0.42, 0.90, 0.58), vec3(1.0, 0.82, 0.34), step(0.72, fract(vSeed * 13.0))) * (0.30 + 0.45 * vein + 0.20 * beat + 0.75 * pow(noise2(vWorld.xy * 0.28 + time * 0.35), 3.0));
        // clumps lie in the shade of others, each leaf is a little lighter or darker, and its base is darker than its point
        own *= mix(0.30, 1.15, smoothstep(0.25, 0.75, noise2(vWorld.xy * 0.9 + vec2(vWorld.z * 0.7, 3.0)))) * (0.62 + 0.55 * fract(vSeed * 29.0)) * (0.75 + 0.30 * smoothstep(-1.0, 0.6, vAt.y));
        gl_FragColor = vec4(mix(own, intoAir(own, vWorld), 0.6), 1.0);
      }`}));

  return {meshList, grow, light};
}
