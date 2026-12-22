// What makes the loud parts of "Bury Me Standing" wild: walls of fire that run out from the sword, sand that leaps, a whirling storm of burning
// sand, burning swords that rain from the sky, and a giant worm of bone and iron plates that breaks out of the dunes. Everything is a formula of the
// time, so any moment can be drawn by itself.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {NOISE3, asPlate, buildIron, buildRivet, buildSheet} from "./colossus-armour.js";
import {readDune} from "./colossus-desert.js";
import {clamp, smooth} from "./song.js";

// ---- A wall of fire in a ring ----

export function buildFireRings(count = 4) {
  const group = new THREE.Group();
  const shape = new THREE.CylinderGeometry(1, 1.04, 1, 128, 1, true).translate(0, 0.5, 0);
  const list = Array.from({length: count}, (_, number) => {
    const uniforms = {clock: {value: 0}, shine: {value: 0}, round: {value: 1}, seed: {value: number * 7.3}};
    const wall = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
      vertexShader: "varying vec2 at; varying vec3 seen, turned; void main() { at = uv; vec4 place = modelViewMatrix * vec4(position, 1.0); seen = place.xyz; turned = normalMatrix * normal; gl_Position = projectionMatrix * place; }",
      fragmentShader: `uniform float clock, shine, round, seed; varying vec2 at; varying vec3 seen, turned; ${NOISE3}
        void main() {
          float angle = at.x * 6.28318;
          vec3 p = vec3(cos(angle) * round, at.y * 3.2 - clock * 5.0, sin(angle) * round) * 0.55 + seed;
          float run = soft3(p) * 0.6 + soft3(p * 2.4 - vec3(0.0, clock * 3.0, 0.0)) * 0.28 + soft3(p * 6.0) * 0.12;
          float tongue = run * 1.7 - 0.28 - at.y * 0.95;
          float body = smoothstep(0.0, 0.34, tongue) * smoothstep(0.0, 0.05, at.y);
          vec3 colour = mix(vec3(0.75, 0.07, 0.0), vec3(1.7, 0.6, 0.06), smoothstep(0.12, 0.55, tongue));
          colour = mix(colour, vec3(2.2, 1.5, 0.55), smoothstep(0.5, 0.8, tongue));
          float side = 0.35 + 0.65 * abs(dot(normalize(turned), normalize(-seen)));
          gl_FragColor = vec4(colour * body * shine * side, 1.0);
        }`}));
    wall.frustumCulled = false;
    wall.renderOrder = 2;
    group.add(wall);
    return {wall, uniforms};
  });

  // `ringList`: [{radius, high, shine}], the newest first
  return {group, show(t, ringList) {
    list.forEach(({wall, uniforms}, number) => {
      const ring = ringList[number];
      wall.visible = Boolean(ring) && ring.shine > 0.02;
      if (!wall.visible) return;
      wall.position.set(0, 0.1, ring.z ?? 8);
      wall.scale.set(ring.radius, ring.high, ring.radius);
      uniforms.clock.value = t;
      uniforms.shine.value = ring.shine;
      uniforms.round.value = ring.radius;
    });
  }};
}

// ---- Sand that leaps ----

// `eventList` holds {t, x, y, z, count, out, up, wide, life, size, hot}: grains fly from a disc `wide` across, out and up, and fall
export function buildGrains(eventList, random) {
  const total = eventList.reduce((sum, event) => sum + event.count, 0) || 1;
  const spot = new Float32Array(total * 3);
  const speed = new Float32Array(total * 3);
  const data = new Float32Array(total * 4);
  let index = 0;
  for (const event of eventList) {
    for (let number = 0; number < event.count; number += 1, index += 1) {
      const angle = random() * Math.PI * 2;
      const far = Math.sqrt(random());
      const out = event.out * (0.3 + random() * 0.9);
      spot.set([event.x + Math.cos(angle) * far * event.wide, event.y, event.z + Math.sin(angle) * far * event.wide], index * 3);
      speed.set([Math.cos(angle) * out, event.up * (0.25 + random() ** 1.6 * 1.1), Math.sin(angle) * out], index * 3);
      data.set([event.t + random() * 0.06, event.life * (0.5 + random() * 0.5), (event.size ?? 0.3) * (0.4 + random() ** 2 * 1.5), event.hot ?? 0], index * 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spot, 3));
  geometry.setAttribute("aSpeed", new THREE.BufferAttribute(speed, 3));
  geometry.setAttribute("aData", new THREE.BufferAttribute(data, 4));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {now: {value: 0}, high: {value: 1080}},
    vertexShader: `attribute vec3 aSpeed; attribute vec4 aData; uniform float now, high; varying float fade, hot, kind;
      void main() {
        float age = now - aData.x; float share = age / aData.y;
        bool alive = age >= 0.0 && share < 1.0;
        vec3 place = position + aSpeed * (1.0 - exp(-1.5 * age)) / 1.5 - vec3(0.0, 9.0 * age * age, 0.0);
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        fade = alive && place.y > -0.3 ? 1.0 - share * share : 0.0; hot = aData.w; kind = fract(aData.z * 37.0);
        gl_Position = alive ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = clamp(aData.z * (1.0 + share) * high * 0.8 / -seen.z, 1.0, 13.0);
      }`,
    fragmentShader: `varying float fade, hot, kind;
      void main() {
        vec2 at = gl_PointCoord - 0.5;
        float soft = smoothstep(0.5, 0.2, length(at));
        vec3 colour = mix(vec3(0.22, 0.09, 0.04), vec3(0.95, 0.5, 0.22), kind * (0.6 - at.y));
        colour = mix(colour, vec3(2.3, 0.75, 0.1), hot * step(0.6, kind));
        gl_FragColor = vec4(colour, soft * fade * 0.92);
      }`}));
  points.frustumCulled = false;
  points.show = (t, high) => { points.material.uniforms.now.value = t; points.material.uniforms.high.value = high; };

  return points;
}

// ---- The storm of burning sand ----

export function buildStorm(random, count = 15000) {
  const data = new Float32Array(count * 4);
  for (let index = 0; index < count; index += 1) data.set([random(), random(), random(), random()], index * 4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("aData", new THREE.BufferAttribute(data, 4));
  const uniforms = {clock: {value: 0}, power: {value: 0}, high: {value: 1080}, beat: {value: 0}};
  const grains = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute vec4 aData; uniform float clock, power, high, beat; varying float fade, hot, tone; varying vec2 way;
      vec3 placeAt(float time) {
        float up = fract(aData.y + time * (0.1 + aData.w * 0.16));
        float far = 10.0 + aData.x * aData.x * 34.0 + up * up * 14.0 + beat * 1.5;
        float angle = aData.z * 6.28318 + time * (2.6 - aData.x * 1.4) - up * 2.0;
        return vec3(cos(angle) * far, up * up * 40.0 + aData.w * 3.0, sin(angle) * far * 0.8);
      }
      void main() {
        float up = fract(aData.y + clock * (0.1 + aData.w * 0.16));
        vec4 seen = modelViewMatrix * vec4(placeAt(clock), 1.0);
        vec4 flat_ = projectionMatrix * seen;
        vec4 soon = projectionMatrix * modelViewMatrix * vec4(placeAt(clock + 0.02), 1.0);
        vec2 move = soon.xy / soon.w - flat_.xy / flat_.w;
        way = dot(move, move) > 1e-9 ? normalize(move * vec2(1.7, 1.0)) : vec2(1.0, 0.0);
        fade = power * sin(up * 3.14159) * smoothstep(6.0, 22.0, -seen.z); hot = step(0.965, aData.w); tone = aData.x;
        vec4 middle_ = viewMatrix * vec4(0.0, 14.0, 0.0, 1.0);
        fade *= 1.0 - 0.65 * step(middle_.z + 4.0, seen.z) * smoothstep(20.0, 8.0, length(seen.xy - middle_.xy * seen.z / middle_.z));    // thin in front of him, so he stays seen
        gl_Position = flat_;
        gl_PointSize = clamp((0.35 + aData.w * aData.w * 0.85) * high / -seen.z, 2.0, 30.0);
      }`,
    fragmentShader: `varying float fade, hot, tone; varying vec2 way;
      void main() {
        vec2 at = gl_PointCoord - 0.5; at.y = -at.y;
        float along = dot(at, way), aside = at.x * way.y - at.y * way.x;
        float soft = smoothstep(0.075, 0.01, abs(aside)) * smoothstep(0.5, 0.1, abs(along));
        vec3 colour = mix(vec3(0.9, 0.46, 0.18), vec3(0.16, 0.06, 0.04), tone);
        colour = mix(colour, vec3(2.6, 0.95, 0.13), hot);
        gl_FragColor = vec4(colour, soft * fade * (0.8 + hot * 0.2));
      }`}));
  grains.frustumCulled = false;
  grains.renderOrder = 4;

  // Sheets of sand that turn round him
  const sheetUniforms = {clock: uniforms.clock, power: uniforms.power};
  const sheets = new THREE.Group();
  for (const [radius, tall, seed] of [[19, 24, 0], [29, 34, 11], [46, 44, 23]]) {
    const sheet = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.25, radius * 0.8, tall, 96, 1, true).translate(0, tall / 2, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: {...sheetUniforms, seed: {value: seed}},
      vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float clock, power, seed; varying vec2 at; ${NOISE3}
        void main() {
          float turn = at.x * 6.28318 - clock * 2.2 + at.y * 2.6;
          vec3 p = vec3(cos(turn) * 4.0, at.y * 7.0 - clock * 0.8 + seed, sin(turn) * 4.0);
          float body = soft3(p) * 0.55 + soft3(p * vec3(2.6, 4.0, 2.6)) * 0.3 + soft3(p * vec3(6.0, 11.0, 6.0)) * 0.15;
          float cover = smoothstep(0.4, 0.75, body) * smoothstep(1.0, 0.4, at.y) * power;
          vec3 colour = mix(vec3(0.1, 0.035, 0.025), vec3(0.95, 0.38, 0.07), smoothstep(0.5, 0.8, body) * (1.0 - at.y * 0.7));
          gl_FragColor = vec4(colour, cover * 0.8);
        }`}));
    sheet.renderOrder = 3;
    sheets.add(sheet);
  }
  const group = new THREE.Group();
  group.add(grains, sheets);

  return {group, show(t, {power, beat, high}) {
    group.visible = power > 0.01;
    Object.assign(uniforms.clock, {value: t});
    uniforms.power.value = power;
    uniforms.beat.value = beat;
    uniforms.high.value = high;
  }};
}

// ---- Sand that pours off his plates, and the low sun through the dust behind him ----

// `spoutList` holds [x, y, z, wide]: the edges the sand runs off, each a sheet `wide` across that falls to the ground
export function buildSandFalls(spoutList, random, perSpout = 1500) {
  const count = spoutList.length * perSpout;
  const spot = new Float32Array(count * 3);
  const data = new Float32Array(count * 4);
  spoutList.forEach(([x, y, z, wide], spout) => {
    for (let number = 0; number < perSpout; number += 1) {
      const index = spout * perSpout + number;
      const across = random() - 0.5;
      spot.set([x + across * wide, y - Math.abs(across) * 0.3, z + (random() - 0.5) * 0.5], index * 3);
      data.set([random(), random(), across, spout], index * 4);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spot, 3));
  geometry.setAttribute("aData", new THREE.BufferAttribute(data, 4));
  const uniforms = {clock: {value: 0}, power: {value: 0}, high: {value: 1080}};
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute vec4 aData; uniform float clock, power, high; varying float fade, tone; ${NOISE3}
      void main() {
        float age = fract(aData.x + clock * 0.75) * 1.5;
        // it runs in gusts: here thick, there thin
        float thick = smoothstep(0.3, 0.7, soft3(vec3(aData.z * 6.0, (clock - age) * 3.0, aData.w * 7.0)));
        vec3 place = position + vec3((aData.y - 0.5) * age * 1.4 - age * age * 1.6, -age * 2.0 - 9.0 * age * age, age * 0.6);
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        fade = power * thick * (1.0 - age / 1.5) * step(0.0, (modelMatrix * vec4(place, 1.0)).y); tone = aData.y;
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((0.55 + age * 0.9) * high / -seen.z, 1.0, 34.0);
      }`,
    fragmentShader: `varying float fade, tone;
      void main() {
        vec2 at = gl_PointCoord - 0.5;
        float soft = smoothstep(0.17, 0.02, abs(at.x)) * smoothstep(0.5, 0.1, abs(at.y));
        vec3 colour = mix(vec3(0.5, 0.24, 0.09), vec3(1.35, 0.72, 0.3), tone * tone);
        gl_FragColor = vec4(colour, soft * fade * 0.85);
      }`}));
  points.frustumCulled = false;
  points.renderOrder = 4;
  points.show = (t, power, high) => {
    points.visible = power > 0.01;
    uniforms.clock.value = t;
    uniforms.power.value = power;
    uniforms.high.value = high;
  };

  return points;
}

// A desert sandstorm: a tall front of dense dust on an arc round him, behind and beside him, that closes in. No solid surface: veils of dust, one
// behind the other, their billows and dark folds made of noise, puffs that tumble at the foot, and streaks of sand blown ahead over the ground.
// `show(t, {front, high, mid, power, glow, glowAt})`: how far from him its face stands, how high, towards which side, how dense, and the
// lightning inside it (its strength and where along the arc).
export function buildSandstorm(random) {
  const uniforms = {clock: {value: 0}, front: {value: 150}, high: {value: 50}, mid: {value: Math.PI}, power: {value: 0}, glow: {value: 0}, glowAt: {value: 0.5}};
  const shared = `uniform float clock, front, high, mid, power, glow, glowAt; ${NOISE3}
    const float SPAN = 4.1;
    // rounded billows with dark creases between them, as in a cauliflower
    float billow(vec3 p) { float sum = 0.0, much = 0.54; for (int i = 0; i < 4; i++) { sum += abs(soft3(p) * 2.0 - 1.0) * much; p = p * 2.13 + 4.7; much *= 0.52; } return sum; }
    vec3 dust(float lit, float crest) {
      vec3 colour = mix(vec3(0.022, 0.008, 0.004), vec3(0.2, 0.066, 0.018), smoothstep(0.12, 0.66, lit));
      return mix(colour, vec3(1.05, 0.52, 0.18), smoothstep(0.52, 0.98, lit) * (0.2 + crest * 0.8));
    }`;
  const material = (extra) => new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms, ...extra});

  // 1. The veils: nearest the camera drawn last
  const LAYERS = 7;
  const curtain = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 180, 40));
  curtain.setAttribute("aLayer", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({length: LAYERS}, (_, number) => LAYERS - 1 - number)), 1));
  curtain.instanceCount = LAYERS;
  const veils = new THREE.Mesh(curtain, material({
    vertexShader: `attribute float aLayer; varying vec3 vWorld; varying vec3 vWall; ${shared}
      void main() {
        float angle = mid + (uv.x - 0.5) * SPAN;
        // the ones behind stand higher, so their towers rise over the ones in front
        float tall = high * (0.52 + aLayer * 0.1);
        float out_ = front + aLayer * 5.5;
        out_ -= sin(clamp(uv.y / 0.34, 0.0, 1.0) * 3.14159) * (aLayer < 0.5 ? 7.0 : 2.5);        // the rolling foot
        out_ += uv.y * uv.y * 9.0 + (soft3(vec3(angle * 14.0, uv.y * 5.0 - clock * 0.5, aLayer * 7.0)) - 0.5) * 9.0;
        vWorld = vec3(sin(angle) * out_, uv.y * tall * 1.45 - 0.6, cos(angle) * out_);
        vWall = vec3(angle, uv.y * 1.45, aLayer);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `varying vec3 vWorld; varying vec3 vWall; ${shared}
      void main() {
        float angle = vWall.x, up = vWall.y, layer = vWall.z;
        // billows grow with the height of the wall, so a far one shows heads as large to the eye as a near one
        // anchored in space, so nothing stretches into stripes as the arc grows small; the wall moves through it and churns
        vec3 q = vec3(vWorld.x, vWorld.y * 1.15 - clock * 4.5, vWorld.z) * (2.9 / max(high, 45.0)) + layer * 7.3;
        q.xy += (vec2(soft3(q * 0.7 + vec3(0.0, 0.0, clock * 0.22)), soft3(q * 0.7 + 9.0)) - 0.5) * 1.5;
        float body = billow(q);
        float above = billow(q + vec3(0.12, 0.27, 0.0));
        // the outline against the sky: big heads of cloud with small ones on them
        float edge = 0.62 + (soft3(vec3(vWorld.xz * 0.045 + layer * 3.0, clock * 0.12)) - 0.5) * 0.62 + (soft3(vec3(vWorld.xz * 0.12 + layer, clock * 0.25)) - 0.5) * 0.3;
        float height_ = up - (body - 0.42) * 0.5;
        float thick = smoothstep(edge + 0.09, edge - 0.09, height_);
        float ends = smoothstep(0.0, 0.34, 0.5 - abs(angle - mid) / SPAN);
        float alpha = thick * ends * smoothstep(-0.3, 3.5, vWorld.y) * smoothstep(34.0, 96.0, distance(cameraPosition, vWorld)) * power * (layer < 0.5 ? 0.8 : 0.93);
        // a veil seen edge on would show as a hard line, so it thins there
        alpha *= smoothstep(0.06, 0.45, abs(dot(normalize(cameraPosition.xz - vWorld.xz), vec2(sin(angle), cos(angle)))));
        if (alpha < 0.004) discard;
        float rim = smoothstep(edge - 0.2, edge - 0.02, height_);          // the low sun catches the outline of every head
        float lit = clamp((body - above) * 3.1 + 0.3 + up * 0.16 + rim * 0.4, 0.0, 1.0);
        float fold = smoothstep(0.08, 0.4, body);
        // the body of the wall is heavy and dark, the heads along its top stand in the light
        vec3 colour = dust(lit, smoothstep(edge - 0.3, edge, height_)) * (0.3 + fold * 0.95) * (0.45 + 0.55 * smoothstep(0.0, edge, up));
        // the foot rolls over the ground: a lit, tumbling lip of dust under the dark body
        float foot = smoothstep(0.24, 0.02, up) * smoothstep(0.3, 0.6, body);
        colour = mix(colour, vec3(0.5, 0.2, 0.055) * (0.6 + body), foot * 0.75);
        // lightning deep inside, seen through the dust
        vec2 off = vec2((angle - mid - (glowAt - 0.5) * 2.4) * 7.0, (up - 0.3) * 3.6);
        colour += vec3(1.15, 0.95, 1.35) * glow * exp(-dot(off, off)) * (0.25 + (1.0 - body) * 1.3) * step(1.5, layer) * step(layer, 4.5);
        gl_FragColor = vec4(colour, alpha);
      }`}));

  // 2. and 3. Puffs that tumble at the foot, and streaks of sand thrown ahead
  const sprites = (count, vertexShader, fragmentShader) => {
    const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
    const data = new Float32Array(count * 4);
    for (let index = 0; index < count; index += 1) data.set([random(), random(), random(), random()], index * 4);
    geometry.setAttribute("aData", new THREE.InstancedBufferAttribute(data, 4));
    geometry.instanceCount = count;

    return new THREE.Mesh(geometry, material({vertexShader, fragmentShader}));
  };
  const puffs = sprites(1500, `attribute vec4 aData; varying vec3 vWorld; varying vec2 corner; varying float crest, seed; ${shared}
      void main() {
        float angle = mid + (aData.x - 0.5) * SPAN * 0.9;
        float level = pow(aData.y, 2.2);
        float roll = clock * (1.3 + aData.w) + aData.w * 6.28;
        float out_ = front - 3.0 - aData.z * 7.0 * (1.0 - level) + level * 8.0 + cos(roll) * 2.6;
        float size = high * (0.045 + aData.z * aData.z * 0.085) * (1.15 - level * 0.4);
        vec3 place = vec3(sin(angle) * out_, level * high * 0.66 + size * 0.35 + sin(roll) * 1.8, cos(angle) * out_);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), over = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        corner = position.xy; seed = aData.w; crest = level;
        vWorld = place + (right * corner.x + over * corner.y) * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    `varying vec3 vWorld; varying vec2 corner; varying float crest, seed; ${shared}
      void main() {
        float body = billow(vWorld * 0.2 + vec3(seed * 40.0, -clock * 0.7, 0.0));
        float far = length(corner);
        float alpha = smoothstep(1.0, 0.25, far + (0.45 - body) * 1.15) * smoothstep(1.0, 0.8, far) * smoothstep(-0.2, 2.5, vWorld.y)
          * smoothstep(14.0, 45.0, distance(cameraPosition, vWorld)) * power * 0.6;
        if (alpha < 0.004) discard;
        float lit = clamp(0.3 + corner.y * 0.42 - corner.x * 0.12 + (body - 0.42) * 1.25 + crest * 0.15, 0.0, 1.0);
        gl_FragColor = vec4(dust(lit, crest) * (0.6 + body * 0.75), alpha);
      }`);
  const streaks = sprites(1300,`attribute vec4 aData; varying vec2 corner; varying float fade, tone; ${shared}
      void main() {
        float angle = mid + (aData.x - 0.5) * SPAN * 0.75;
        float age = fract(aData.y + clock * (0.7 + aData.w * 0.8));
        float out_ = front - 6.0 - age * (18.0 + aData.z * 30.0);
        vec3 inward = -vec3(sin(angle), 0.0, cos(angle));
        vec3 place = vec3(sin(angle), 0.0, cos(angle)) * out_ + vec3(0.0, 0.4 + pow(aData.z, 1.6) * 15.0 + sin(age * 9.0 + aData.w * 30.0) * 1.4, 0.0);
        // each at its own slant, so they never line up into bands
        inward = normalize(inward + vec3(aData.w - 0.5, (fract(aData.z * 17.0) - 0.4) * 0.7, fract(aData.w * 13.0) - 0.5) * 0.8);
        vec3 side = normalize(cross(inward, cameraPosition - place));
        corner = position.xy; tone = aData.z;
        fade = (1.0 - age) * smoothstep(0.0, 0.15, age) * step(3.0, out_) * 0.7;
        vec3 world = place + inward * corner.x * (0.8 + aData.w * 1.8) + side * corner.y * (0.07 + aData.z * 0.11);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    `varying vec2 corner; varying float fade, tone; uniform float power;
      void main() {
        float alpha = (1.0 - corner.x * corner.x) * (1.0 - abs(corner.y)) * fade * power * 0.6;
        gl_FragColor = vec4(mix(vec3(0.55, 0.25, 0.09), vec3(1.25, 0.72, 0.3), tone), alpha);
      }`);

  const group = new THREE.Group();
  [veils, puffs, streaks].forEach((mesh, number) => {
    mesh.frustumCulled = false;
    mesh.renderOrder = 1 + number;
    group.add(mesh);
  });
  group.show = (t, state) => {
    group.visible = state.power > 0.01;
    uniforms.clock.value = t;
    for (const name of ["front", "high", "mid", "power", "glow", "glowAt"]) uniforms[name].value = state[name];
  };

  return group;
}

// A wide glow in the dust behind him, so that in the storm he stands dark against it
export function buildDustGlow() {
  const uniforms = {clock: {value: 0}, power: {value: 0}, flash: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(96, 72), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: "varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float clock, power, flash; varying vec2 at; ${NOISE3}
      void main() {
        float far = length(at * vec2(1.25, 1.1));
        float dust = soft3(vec3(at.x * 4.0 - clock * 1.7, at.y * 6.0 - clock * 0.5, clock * 0.4)) * 0.6 + soft3(vec3(at.x * 11.0 - clock * 4.0, at.y * 16.0, clock)) * 0.4;
        float glow = smoothstep(1.0, 0.0, far) * (0.35 + dust * 1.3);
        vec3 colour = mix(vec3(1.25, 0.55, 0.12), vec3(0.75, 0.8, 1.35), flash);
        gl_FragColor = vec4(colour * glow * glow * power * (0.75 + flash * 0.9), 1.0);
      }`}));
  mesh.renderOrder = 1;
  mesh.show = (t, power, flash, camera, middle) => {
    mesh.visible = power > 0.01;
    // on the far side of him from the watcher
    mesh.position.copy(middle).sub(camera.position).setY(0).normalize().multiplyScalar(17).add(middle);
    mesh.quaternion.copy(camera.quaternion);
    uniforms.clock.value = t;
    uniforms.power.value = power;
    uniforms.flash.value = flash;
  };

  return mesh;
}

// ---- Burning swords from the sky ----

const BLADE_FALL_S = 0.75;

// `strikeList` holds {t, x, z, size, lean, turn}: each sword strikes the sand at `t` and stays until `sweptAt`, when it is thrown away
export function buildBladeRain(strikeList, random) {
  const most = Math.max(1, strikeList.length);
  const iron = buildIron({heat: {value: 2.2}, clock: {value: 0}}, {colour: 0x44404a, grain: 2.2});
  const parts = [asPlate(new THREE.CylinderGeometry(0.5, 0.03, 6.6, 4).scale(1, 1, 0.28).translate(0, 3.3, 0), 0.4), asPlate(new THREE.BoxGeometry(2, 0.3, 0.4), 0.8).translate(0, 6.7, 0),
                 asPlate(new THREE.CylinderGeometry(0.15, 0.17, 1.5, 8), 0.2).translate(0, 7.6, 0), asPlate(new THREE.OctahedronGeometry(0.34, 0), 0.8).translate(0, 8.55, 0),
                 buildRivet(new THREE.Vector3(1.02, 6.7, 0), 0.2), buildRivet(new THREE.Vector3(-1.02, 6.7, 0), 0.2)];
  const bodies = new THREE.InstancedMesh(mergeGeometries(parts), iron, most);
  bodies.castShadow = true;
  bodies.frustumCulled = false;
  const flameUniforms = {clock: {value: 0}};
  const burn = new THREE.InstancedBufferAttribute(new Float32Array(most), 1);
  const flameShape = new THREE.CylinderGeometry(0.12, 0.85, 11, 10, 6, true).translate(0, 5.5, 0);
  flameShape.setAttribute("aBurn", burn);
  const flames = new THREE.InstancedMesh(flameShape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: flameUniforms,
    vertexShader: "attribute float aBurn; varying vec2 at; varying float power, seed; void main() { at = uv; power = aBurn; seed = float(gl_InstanceID); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float clock; varying vec2 at; varying float power, seed; ${NOISE3}
      void main() {
        float angle = at.x * 6.28318;
        vec3 p = vec3(cos(angle) * 1.6, at.y * 5.0 - clock * 7.0, sin(angle) * 1.6) + seed * 3.1;
        float run = soft3(p * 1.4) * 0.6 + soft3(p * 3.4) * 0.4;
        float tongue = run * 2.6 - 0.95 - at.y * 0.85;
        vec3 colour = mix(vec3(0.8, 0.1, 0.0), vec3(2.0, 0.8, 0.1), smoothstep(0.1, 0.55, tongue));
        gl_FragColor = vec4(colour * smoothstep(0.0, 0.3, tongue) * power, 1.0);
      }`}), most);
  flames.frustumCulled = false;
  flames.renderOrder = 2;
  const place = new THREE.Object3D();
  const way = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const tumble = new THREE.Quaternion();
  const flying = strikeList.map(() => ({spin: 6 + random() * 9, far: 26 + random() * 30, high: 14 + random() * 22, late: random() * 0.18}));
  const group = new THREE.Group();
  group.add(bodies, flames);

  return {group, show(t) {
    flameUniforms.clock.value = t;
    strikeList.forEach(({t: hit, x, z, size, lean, turn, sweptAt}, index) => {
      const age = t - hit;
      const gone = t - sweptAt - flying[index].late;
      const seen = age > -BLADE_FALL_S && gone < 1.6;
      let flame = 0;
      if (seen) {
        way.set(lean, 1, lean * 0.3).normalize();                  // from the point to the pommel
        const before = Math.max(0, -age);
        place.position.set(x, readDune(x, z) - 1.4 * size, z).addScaledVector(way, before * 95);
        place.quaternion.setFromUnitVectors(up, way).multiply(tumble.setFromAxisAngle(up, turn));
        place.scale.setScalar(size);
        flame = age < 0 ? 1.2 : 0.95 * Math.exp(-age * 2.2) + 0.1;
        if (gone > 0) {
          const side = Math.sign(x) || 1;
          const run = (1 - Math.exp(-1.6 * gone)) / 1.6;
          place.position.x += side * flying[index].far * run;
          place.position.y += flying[index].high * run - 8 * gone * gone;
          place.position.z += 12 * run;
          place.quaternion.premultiply(tumble.setFromAxisAngle(axis.set(0.3, 0.2, -side).normalize(), gone * flying[index].spin));
          place.scale.setScalar(size * (1 - smooth(1, 1.6, gone)));
          flame = 0.8 * (1 - gone / 1.6);
        }
      }
      if (!seen) place.scale.setScalar(0.0001);
      place.updateMatrix();
      bodies.setMatrixAt(index, place.matrix);
      flames.setMatrixAt(index, place.matrix);
      burn.setX(index, flame);
    });
    bodies.instanceMatrix.needsUpdate = true;
    flames.instanceMatrix.needsUpdate = true;
    burn.needsUpdate = true;
  }};
}

// ---- The worm ----

const SEGMENTS = 44;

// A segment: overlapping shell plates, thorns on the back, a glowing seam below. Its axis is +y, its back +z
function buildSegment(shell) {
  const spot = new THREE.Vector3();
  const partList = [buildSheet((u, v) => {
    const angle = (u - 0.5) * Math.PI * 1.62;
    const far = 1.12 - v * 0.22 + Math.cos(angle * 3) * 0.04;
    return spot.set(Math.sin(angle) * far, v * 1.55 - 0.6 - Math.abs(Math.sin(angle * 2)) * 0.3 * (1 - v), Math.cos(angle) * far);
  }, {nu: 24, nv: 6, thick: 0.14, rim: 0.07, rivets: 7, rivetSize: 0.07, edgeWide: 0.22})];
  for (const [angle, long, wide] of [[0, 1.25, 0.24], [0.95, 0.85, 0.18], [-0.95, 0.85, 0.18]]) {
    const thorn = asPlate(new THREE.ConeGeometry(wide, long, 5).translate(0, long / 2, 0), 0.5).rotateX(0.95).rotateY(angle);
    partList.push(thorn.translate(Math.sin(angle) * 1, 0.1, Math.cos(angle) * 1));
  }

  return mergeGeometries(partList);
}

export function buildWorm() {
  const heat = {value: 0.7};
  const clock = {value: 0};
  const shell = buildIron({heat, clock}, {colour: 0x2f5a50, roughness: 0.34, metalness: 0.62, grain: 1.7});
  const horn = buildIron({heat, clock}, {colour: 0xa8946a, roughness: 0.55, metalness: 0.1, grain: 2.6, wear: 0.45});
  const flesh = new THREE.MeshStandardMaterial({color: 0x1a0503, roughness: 0.55, emissive: 0xff3c05, emissiveIntensity: 1});
  flesh.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSpot; ${NOISE3}`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= smoothstep(0.4, 0.8, soft3(vSpot * 4.0)) * 1.6 + pow(abs(sin(vSpot.y * 11.0)), 8.0) * 0.9;");
  };
  flesh.customProgramCacheKey = () => "worm flesh";
  const body = new THREE.InstancedMesh(buildSegment(shell), shell, SEGMENTS);
  const inside = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.84, 0.95, 1.9, 20, 4, true), flesh, SEGMENTS);
  for (const mesh of [body, inside]) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  }

  // The head: a hood of plates, broad jaws with teeth round a burning throat; three of them, since four that stand open look like a cross
  const JAWS = 3;
  const JAW_WIDE = 1.8;
  const head = new THREE.Group();
  const spot = new THREE.Vector3();
  const hood = mergeGeometries([0, 1, 2].map((ring) => buildSheet((u, v) => {
    const angle = u * Math.PI * 2;
    const far = 1.25 + ring * 0.12 - v * 0.4 + Math.max(0, Math.cos(angle * JAWS)) * 0.12;
    return spot.set(Math.sin(angle) * far, v * 1.2 - ring * 0.75 + Math.cos(angle * JAWS) * 0.25 * v, Math.cos(angle) * far);
  }, {nu: 32, nv: 5, thick: 0.16, rim: 0.09, rivets: 12, rivetSize: 0.09, ring: true})));
  const hoodMesh = new THREE.Mesh(hood, shell);
  const eyes = new THREE.MeshBasicMaterial({color: new THREE.Color(0.2, 2.6, 2.2)});
  for (const x of [-0.75, -0.42, 0.42, 0.75]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(Math.abs(x) > 0.5 ? 0.12 : 0.17, 10, 8), eyes);
    eye.position.set(x, 0.15 + (Math.abs(x) > 0.5 ? -0.3 : 0), Math.sqrt(1.7 - x * x) + 0.12);
    head.add(eye);
  }
  const jawList = Array.from({length: JAWS}, (_, number) => {
    const angle = (number / JAWS) * Math.PI * 2 + Math.PI / 4;
    const hinge = new THREE.Group();
    // a hooked jaw of dark shell plates, each over the next, with two rows of ivory teeth and thorns on its back
    const bend = (v) => 0.45 * Math.sin(v * 2.4) - v * v * 1.25;
    const partList = [];
    for (let plate = 0; plate < 3; plate += 1) {
      partList.push(buildSheet((u, v) => {
        const at = plate * 0.31 + v * 0.38;
        const wide = (u - 0.5) * JAW_WIDE * (1 - at * 0.88) * (1 - v * 0.12);
        return spot.set(wide, at * 2.8, bend(at) + Math.cos((u - 0.5) * 3) * 0.5 * (1 - at * 0.8) - v * 0.08);
      }, {nu: 10, nv: 5, thick: 0.24, rim: 0.08, rivets: 3, rivetSize: 0.08, edgeWide: 0.2, middle: (at) => e.set(0, at.y, at.z - 3)}));
    }
    const toothList = [];
    for (let tooth = 0; tooth < 8; tooth += 1) {
      const v = 0.06 + tooth * 0.115;
      for (const half of [-1, 1]) {
        const long = (tooth % 2 ? 0.45 : 0.75) - tooth * 0.03;
        toothList.push(asPlate(new THREE.ConeGeometry(0.085, long, 5).translate(0, long / 2, 0), 0.6).rotateX(-1.25).rotateZ(half * 0.25)
          .translate(half * JAW_WIDE * 0.4 * (1 - v * 0.85), v * 2.8, bend(v) - 0.05));
      }
      const thorn = asPlate(new THREE.ConeGeometry(0.11, 0.55 - tooth * 0.04, 5).translate(0, 0.25, 0), 0.6).rotateX(0.9);
      toothList.push(thorn.translate(0, v * 2.8, bend(v) + 0.45 * (1 - v * 0.8)));
    }
    const jaw = new THREE.Mesh(mergeGeometries(partList), shell);
    jaw.add(new THREE.Mesh(mergeGeometries(toothList), horn));
    jaw.position.set(0, 0, 0.95);
    jaw.scale.set(1.35, 1.45, 1.35);
    hinge.add(jaw);
    hinge.rotation.order = "YXZ";
    hinge.rotation.y = angle;
    hinge.position.y = 0.85;
    head.add(hinge);
    return jaw;
  });
  // The throat: a ribbed funnel of dark red flesh that goes down into the head, rings of teeth going inward, and a glow only at its bottom,
  // which flares when it roars
  const roar = {value: 0};
  const gullet = new THREE.MeshStandardMaterial({color: 0x3c0604, roughness: 0.6, metalness: 0, side: THREE.DoubleSide});
  gullet.onBeforeCompile = (shader) => {
    shader.uniforms.roar = roar;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float roar; varying vec3 vSpot; ${NOISE3}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float deep = smoothstep(1.55, 0.2, vSpot.y);
        float rib = 0.55 + 0.45 * abs(sin(vSpot.y * 13.0 + soft3(vSpot * 3.0) * 2.0));
        diffuseColor.rgb *= rib * (1.0 - deep * 0.75) * (0.7 + soft3(vSpot * 6.0) * 0.6);`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.6, 0.22, 0.01) * pow(deep, 4.0) * (0.25 + roar * 2.2);");
  };
  gullet.customProgramCacheKey = () => "worm gullet";
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 0.14, 1.35, 28, 12, true).translate(0, 0.9, 0), gullet);
  const gulletTeeth = [];
  for (const [high, radius, count, long] of [[1.54, 1.18, 18, 0.5], [1.14, 0.86, 14, 0.4], [0.78, 0.56, 11, 0.29], [0.5, 0.34, 8, 0.19]]) {
    for (let tooth = 0; tooth < count; tooth += 1) {
      const angle = ((tooth + high * 3) / count) * Math.PI * 2;
      // each points to the middle and a little down the throat
      const cone = asPlate(new THREE.ConeGeometry(long * 0.17, long, 5).translate(0, long / 2, 0), 0.5).rotateZ(Math.PI / 2 + 0.45);
      gulletTeeth.push(cone.rotateY(-angle).translate(Math.cos(angle) * radius, high, Math.sin(angle) * radius));
    }
  }
  const lip = asPlate(new THREE.TorusGeometry(1.24, 0.13, 8, 40).rotateX(Math.PI / 2).translate(0, 1.57, 0), 0.4);
  const teeth = new THREE.Mesh(mergeGeometries(gulletTeeth), horn);
  const ember = new THREE.MeshBasicMaterial();
  const heart = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16).rotateX(-Math.PI / 2), ember);
  heart.position.y = 0.26;
  const glow = new THREE.PointLight(0xff3a08, 8, 6, 1.5);
  glow.position.y = 0.6;
  head.add(hoodMesh, funnel, teeth, new THREE.Mesh(lip, shell), heart, glow);
  head.traverse((part) => { if (part.isMesh) part.castShadow = true; });

  const group = new THREE.Group();
  group.add(body, inside, head);
  const place = new THREE.Object3D();
  const tangent = new THREE.Vector3();
  const aside = new THREE.Vector3();
  const back = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);

  // `pointList`: from the hole in the sand to the head; `gape` how wide the jaws are, `thick` its size, `cutAt`: the share of it from the foot
  // at which it was cut through, with `apart` how far the upper part has fallen
  // `coil`: the body winds round him, so its thorns look away from the middle, and when it is cut its pieces fly off to all sides
  return {group, show(t, {pointList, gape, thick, beat, cutAt = 1, apart = 0, side = 1, coil = false}) {
    clock.value = t;
    heat.value = 0.5 + beat * 1.6;
    flesh.emissiveIntensity = 0.9 + beat * 2;
    const curve = new THREE.CatmullRomCurve3(pointList, false, "centripetal");
    const fallen = (spot_, share) => {
      if (share < cutAt || apart <= 0) return spot_;
      if (coil) {
        const far = Math.hypot(spot_.x, spot_.z - 3) || 1;
        const throw_ = apart * (18 + 9 * Math.sin(share * 61));
        spot_.x += (spot_.x / far) * throw_;
        spot_.z += ((spot_.z - 3) / far) * throw_;
        spot_.y += apart * (9 + 7 * Math.sin(share * 37)) - apart * apart * 24;
        return spot_;
      }
      spot_.x += side * apart * 9;
      spot_.y += apart * 5 - apart * apart * 26;
      spot_.z += apart * 7;
      return spot_;
    };
    const poseAt = (share, size) => {
      curve.getPointAt(share, place.position);
      curve.getTangentAt(share, tangent);
      aside.crossVectors(tangent, up.set(0, 0.2, 1).normalize()).normalize();
      if (aside.lengthSq() < 0.5) aside.set(1, 0, 0);
      back.crossVectors(aside, tangent).normalize();
      if (coil) {
        back.set(place.position.x, 0, place.position.z - 3);
        back.addScaledVector(tangent, -back.dot(tangent)).normalize();
        aside.crossVectors(tangent, back).normalize();
      }
      basis.makeBasis(aside, tangent, back);
      place.quaternion.setFromRotationMatrix(basis);
      place.scale.setScalar(size);
      fallen(place.position, share);
    };
    for (let number = 0; number < SEGMENTS; number += 1) {
      const share = (number + 0.5) / (SEGMENTS + 1.5);
      poseAt(share, thick * (1.25 - share * 0.45) * (1 + Math.sin(t * 6 - number * 0.7) * 0.02 + beat * 0.05));
      place.updateMatrix();
      body.setMatrixAt(number, place.matrix);
      inside.setMatrixAt(number, place.matrix);
    }
    body.instanceMatrix.needsUpdate = true;
    inside.instanceMatrix.needsUpdate = true;
    poseAt(1, thick * 1.12);
    head.position.copy(place.position);
    head.quaternion.copy(place.quaternion);
    head.scale.copy(place.scale);
    jawList.forEach((jaw, number) => { jaw.rotation.x = 0.12 + gape * 0.95 + Math.sin(t * 9 + number) * 0.04; });
    roar.value = clamp(gape * 1.4 - 0.55) * (0.6 + beat);
    ember.color.setRGB(1.4 + roar.value * 2.5, 0.22 + roar.value * 0.8, 0.01);
    glow.intensity = 5 + roar.value * 26;
    glow.distance = 7 * thick;
  }};
}

const e = new THREE.Vector3();
