// The star of `moonwalk`: bare footprints that walk by themselves. The path of the whole song is planned here (walking,
// floating, hopping, a dance, a slide down a dune), and each print presses itself into the dust, throws its grains and
// then does something: a light goes on, a spring wells up, a flower of glass grows, a tiny sea stirs.
import * as THREE from "three";
import {V, paint, spot, surface, tube} from "./campervan-stuff.js";
import {giveDust, giveGlow} from "./moonwalk-ground.js";
import {clamp, mix, smooth} from "./song.js";

// the print's length in the world
export const LONG = 2.9;
export const ACT_COLOURS = [0xffb050, 0x40d8ff, 0xff70d0, 0x50ffb0];

// the parts of the night's walk: from second, how the walker moves, beats a print, stride, height of its jumps
const PARTS = [
  [0, "walk", 1, 2.9, 0], [44.8, "light", 2, 5.2, 4.5], [55.3, "hop", 2, 8, 6.5], [83.2, "dance", 0.5, 2.4, 0.5],
  [95.0, "climb", 1, 2.6, 0], [99.0, "slide", 1, 3.8, 0], [111.8, "slow", 2, 3, 0.6], [122.2, "hop", 2, 8.5, 8],
  [155.7, "leap", 1, 5.4, 4.5], [166.9, "walk", 1, 2.6, 0], [173.0, "slow", 2, 2.4, 0],
];

// every print of the song: when, where, which way, which foot, what it does
export function planSteps(pulse, seconds, random) {
  const beat = (n) => {
    const k = Math.floor(n), a = pulse[Math.min(k, pulse.length - 1)];
    return mix(a, pulse[k + 1] ?? a + 0.7, n - k);
  };
  const steps = [];
  let x = 0, z = 0, n = 0, side = 1, dance = null, turned = 0;
  const slide = {};
  while (n < pulse.length - 1) {
    const t = beat(n);
    if (t > seconds - 3.5) break;
    const [, kind, every, stride, jump] = PARTS.findLast(([from]) => from <= t + 0.05) ?? PARTS[0];
    // the general way is toward the earth, in long bends
    let way = Math.sin(t * 0.085) * 0.75 + Math.sin(t * 0.031 + 2) * 0.35;
    if (kind === "dance") {
      // a ring round the middle of a crater, two turns
      if (!dance) dance = {x: x + 9 * Math.cos(way), z: z + 9 * Math.sin(way), r: 9, from: Math.atan2(z - (z + 9 * Math.sin(way)), x - (x + 9 * Math.cos(way)))};
      turned += 0.27;
      const a = dance.from + turned;
      x = dance.x + Math.cos(a) * (dance.r + Math.sin(turned * 5) * 1.3);
      z = dance.z + Math.sin(a) * (dance.r + Math.sin(turned * 5) * 1.3);
      way = a + Math.PI + Math.sin(turned * 3) * 0.9;
    } else {
      x += Math.sin(way) * stride;
      z -= Math.cos(way) * stride;
    }
    if (kind === "slide" && !slide.from) slide.from = {x, z, t};
    if (kind === "slide") slide.to = {x, z, t};
    side = -side;
    const spread = kind === "hop" || kind === "leap" ? 0.75 : 0.85;
    const across = V(Math.cos(way), 0, Math.sin(way));
    const act = Math.floor(random() * 4);
    const one = (s, extra) => ({t, x: x + across.x * spread * s, z: z + across.z * spread * s, cx: x, cz: z, way, side: s, kind, jump, act, ...extra});
    // a high jump lands on both feet
    if (kind === "hop") steps.push(one(-1, {}), one(1, {pair: true}));
    else steps.push(one(side, {}));
    n += every;
  }
  return {steps, dance, slide};
}

// where the walker is: between two prints, in the air when it jumps. `air` leaves the jumps out for a calm camera
export function walkerAt(steps, t, height, flat = false) {
  let k = 0;
  while (k + 1 < steps.length && steps[k + 1].t <= t) k += 1;
  const a = steps[k];
  let j = k + 1;
  while (j < steps.length && steps[j].t <= a.t + 1e-3) j += 1;
  const b = steps[j] ?? a;
  const share = b === a ? 0 : clamp((t - a.t) / (b.t - a.t));
  const s = b.jump > 1 ? share : smooth(0, 1, share);
  const at = V(mix(a.cx, b.cx, s), 0, mix(a.cz, b.cz, s));
  at.y = mix(height(a.cx, a.cz), height(b.cx, b.cz), s) + (flat ? 0 : b.jump * 4 * share * (1 - share));
  let turn = b.way - a.way;
  turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
  return {at, way: a.way + turn * s, kind: a.kind, index: k};
}

// ---------- the shape of a bare sole: heel, arch, ball, five toes, as a distance from its outline ----------
const PARTS_OF_FOOT = [
  // x, z, half width, half length (the big toe lies at +x)
  [-0.02, -0.66, 0.27, 0.33], [-0.13, -0.22, 0.19, 0.42], [0.0, 0.26, 0.4, 0.34], [-0.1, 0.06, 0.26, 0.34],
  [0.24, 0.79, 0.14, 0.17], [0.0, 0.83, 0.085, 0.11], [-0.17, 0.77, 0.08, 0.1], [-0.31, 0.68, 0.072, 0.09], [-0.42, 0.56, 0.065, 0.082],
];
function outline(x, z) {
  let best = 9, sole = 9;
  PARTS_OF_FOOT.forEach(([cx, cz, a, b], n) => {
    const q = Math.hypot((x - cx) / a, (z - cz) / b);
    const d = (q - 1) * Math.min(a, b);
    // the four parts of the sole run into one another, the toes stand each alone
    if (n < 4) sole = sole + 0 < 9 ? -Math.log(Math.exp(-14 * sole) + Math.exp(-14 * d)) / 14 : d;
    else best = Math.min(best, d);
  });
  return Math.min(best, sole);
}

// one print as a relief: a raised ridge of pushed dust round a hollow floor; its colours say how deep it lies
export function printShape(mirror) {
  const geometry = surface(70, 110, (u, v) => {
    const x = mix(-0.75, 0.75, u), z = mix(-1.25, 1.25, v), s = outline(x, z);
    // the ridge is low and torn, as thrown up dust is, and runs out flat into the ground
    const torn = 1 + 0.35 * Math.sin(x * 23 + Math.sin(z * 17) * 2) * Math.sin(z * 19 + 1);
    const y = s < 0 ? 0.012 + 0.062 * smooth(-0.09, 0, s) : 0.074 * Math.exp(-((s / 0.075) ** 2)) * torn - 0.07 * smooth(0.08, 0.3, s);
    return V(x * mirror, y, z);
  });
  // turned over in x, the surface runs the other way round: then its faces are turned to look up again
  if (geometry.attributes.normal.getY(0) < 0) {
    const index = geometry.index.array;
    for (let n = 0; n < index.length; n += 3) [index[n + 1], index[n + 2]] = [index[n + 2], index[n + 1]];
    geometry.computeVertexNormals();
  }
  const position = geometry.attributes.position, colours = new Float32Array(position.count * 3);
  for (let n = 0; n < position.count; n += 1) {
    const s = outline(position.getX(n) * mirror, position.getZ(n));
    const shade = s < 0 ? mix(0.34, 0.75, smooth(-0.12, 0, s)) : mix(1.3, 1, smooth(0.04, 0.22, s));
    colours.set([shade, shade, shade * (s < 0 ? 1.12 : 1)], n * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry.scale(LONG / 2.1, LONG / 2.1, LONG / 2.1);
}

// the same sole painted white on black, for the light that lies in a print
const paintSole = () => paint((pen, random, w, h) => {
  const image = pen.createImageData(w, h);
  for (let row = 0; row < h; row += 1) for (let col = 0; col < w; col += 1) {
    const x = mix(-0.75, 0.75, col / (w - 1)), z = mix(1.25, -1.25, row / (h - 1)), s = outline(x, z);
    const value = 255 * smooth(0.02, -0.07, s), rim = 255 * Math.exp(-(((s + 0.02) / 0.045) ** 2));
    image.data.set([value, rim, 0, 255], (row * w + col) * 4);
  }
  pen.putImageData(image, 0, 0);
}, {width: 192, height: 320, data: true});

export function buildPrints(stuff, scene, steps, height, normal, random) {
  const group = new THREE.Group();
  scene.add(group);
  const dust = giveDust(new THREE.MeshStandardMaterial({color: 0x9a92aa, vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}), 0);
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), up = V(0, 1, 0), colour = new THREE.Color();
  // the frame of each print on its ground
  const frames = steps.map((one) => {
    turn.setFromUnitVectors(up, normal(one.x, one.z));
    spin.setFromAxisAngle(up, Math.PI - one.way - one.side * 0.09);
    return {spot: V(one.x, height(one.x, one.z) + 0.05, one.z), turn: turn.clone().multiply(spin), long: one.kind === "slide" ? 2.1 : 1};
  });
  const feet = [-1, 1].map((side) => {
    const list = steps.map((one, n) => n).filter((n) => steps[n].side === side);
    // the big toe lies inward: the right foot has the shape as drawn, the left one its mirror
    const mesh = new THREE.InstancedMesh(printShape(side > 0 ? 1 : -1), dust, list.length);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return {mesh, list};
  });

  // the light lying in every print, in the colour of what it does
  const uniforms = {time: {value: 0}, beat: {value: 0}, power: {value: 1}, sole: {value: paintSole()}};
  const glowShape = new THREE.PlaneGeometry(1.5, 2.5).rotateX(-Math.PI / 2).rotateY(Math.PI).scale(LONG / 2.1, 1, LONG / 2.1);
  const extra = new Float32Array(steps.length * 4);
  steps.forEach((one, n) => extra.set([one.t, one.act, one.side, random()], n * 4));
  glowShape.setAttribute("own", new THREE.InstancedBufferAttribute(extra, 4));
  const glowColours = new Float32Array(steps.length * 3);
  steps.forEach((one, n) => { colour.set(ACT_COLOURS[one.act]); glowColours.set([colour.r, colour.g, colour.b], n * 3); });
  glowShape.setAttribute("tint", new THREE.InstancedBufferAttribute(glowColours, 3));
  const glow = new THREE.InstancedMesh(glowShape, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: `attribute vec4 own; attribute vec3 tint; uniform float time; varying vec2 at; varying vec3 hue; varying vec4 me; varying float age;
      void main() {
        // the plane was turned round: its picture's left and right follow the foot
        at = vec2(own.z < 0.0 ? uv.x : 1.0 - uv.x, uv.y);
        hue = tint;
        me = own;
        age = time - own.x;
        vec3 p = position * (age < 0.0 ? 0.0 : 1.0);
        p.y += 0.05;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float time, beat, power; uniform sampler2D sole; varying vec2 at; varying vec3 hue; varying vec4 me; varying float age;
      void main() {
        vec4 shape = texture2D(sole, at);
        float fresh = exp(-age * 0.5);
        float level = 0.34 + fresh * 0.9 + beat * 0.3 + 0.5 * pow(0.5 + 0.5 * sin(time * 2.2 - me.x * 2.6), 6.0);
        float inside = shape.r, rim = shape.g;
        if (me.y > 0.5 && me.y < 1.5) inside *= 0.7 + 0.5 * sin(length(at - 0.5) * 46.0 - time * 7.0);
        if (me.y > 2.5) inside *= 0.6 + 0.6 * sin(at.y * 30.0 + sin(at.x * 11.0 + time * 1.7) * 2.0 - time * 2.6);
        // light like a deep liquid: veins that wander in it, dark between them, brightest under the edge
        vec2 q = at * vec2(9.0, 15.0) + me.w * 40.0;
        float veins = 0.0;
        for (int n = 1; n < 4; n++) { q += vec2(sin(q.y * 1.1 + time * 0.7), cos(q.x * 1.3 - time * 0.6)) * 0.8; veins += (1.0 / float(n)) * pow(1.0 - abs(sin(q.x + q.y * 0.6)), 5.0); }
        inside *= 0.22 + 1.05 * veins;
        vec3 colour = mix(hue, hue.brg, 0.25 * veins) * (inside * 0.7 + rim * 0.75) * level * power;
        // the moment it presses itself in, it flashes
        colour += vec3(1.0, 0.95, 0.85) * (inside + rim) * exp(-age * 7.0) * 0.8;
        gl_FragColor = vec4(colour, 1.0);
      }`}), steps.length);
  glow.frustumCulled = false;
  glow.renderOrder = 2;
  frames.forEach((frame, n) => glow.setMatrixAt(n, at.compose(frame.spot, frame.turn, V(1, 1, frame.long))));
  group.add(glow);

  // ---------- the fan of grains each print throws, slow as things fall here ----------
  const PER = 110, count = steps.length * PER;
  const from = new Float32Array(count * 3), fly = new Float32Array(count * 3), born = new Float32Array(count * 2);
  steps.forEach((one, n) => {
    const y = height(one.x, one.z) + 0.1, strong = one.jump > 1 ? 1.7 : 1;
    for (let k = 0; k < PER; k += 1) {
      const a = random() * 6.283, r = 0.3 + random() * 0.9, out = (0.5 + random() * 2.2) * strong;
      from.set([one.x + Math.cos(a) * r * 0.7, y, one.z + Math.sin(a) * r], (n * PER + k) * 3);
      fly.set([Math.cos(a) * out, (0.6 + random() * 2.6) * strong, Math.sin(a) * out], (n * PER + k) * 3);
      born.set([one.t, random()], (n * PER + k) * 2);
    }
  });
  const grains = new THREE.BufferGeometry();
  grains.setAttribute("position", new THREE.BufferAttribute(from, 3));
  grains.setAttribute("fly", new THREE.BufferAttribute(fly, 3));
  grains.setAttribute("born", new THREE.BufferAttribute(born, 2));
  const grainUniforms = {time: {value: 0}, high: {value: 600}, tint: {value: new THREE.Color(0xe8e0ff)}, map: {value: spot()}};
  const fans = new THREE.Points(grains, new THREE.ShaderMaterial({uniforms: grainUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 fly; attribute vec2 born; uniform float time, high; varying float fade, mine;
      void main() {
        float age = time - born.x;
        mine = born.y;
        float live = 1.6 + born.y * 2.2;
        fade = age < 0.0 || age > live ? 0.0 : 1.0 - age / live;
        vec3 p = position + fly * (1.0 - exp(-age * 1.4)) / 1.0;
        p.y = max(position.y, position.y + fly.y * age - 0.75 * age * age);
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = fade <= 0.0 ? 0.0 : min(high * 0.012, (0.035 + born.y * 0.05) * high / max(1.0, -seen.z));
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 tint; varying float fade, mine;
      void main() {
        float body = texture2D(map, gl_PointCoord).a;
        vec3 colour = mine > 0.8 ? vec3(1.0, 0.8, 0.45) : tint;
        gl_FragColor = vec4(colour * body * fade * 0.85, 1.0);
      }`}));
  fans.frustumCulled = false;
  group.add(fans);

  // ---------- what a print does: a flower of glass, a spring, a beam of light, a little sea ----------
  const petal = surface(10, 10, (u, v) => {
    const wide = Math.sin(Math.PI * (0.06 + v * 0.9)) * 0.34, a = (u - 0.5) * 2;
    return V(a * wide, v * 1.05 - a * a * 0.1, Math.sin(v * 2.1) * 0.5 - a * a * wide * 0.6);
  });
  const flowers = steps.map((one, n) => n).filter((n) => steps[n].act === 2);
  const glass = giveGlow(new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.85, side: THREE.DoubleSide, envMapIntensity: 1.6}), 0.12, 0.8);
  const PETALS = 11;
  const petals = new THREE.InstancedMesh(petal, glass, flowers.length * PETALS);
  const hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({color: 0xffe0a0}), flowers.length);
  const stems = new THREE.InstancedMesh(tube([V(0, 0, 0), V(0.08, 0.45, 0), V(-0.03, 0.85, 0.02), V(0, 1.2, 0)], 0.045, 6, 12),
    new THREE.MeshStandardMaterial({color: 0x60d8b0, roughness: 0.2, emissive: 0x104838}), flowers.length);
  flowers.forEach((n, k) => { for (let p = 0; p < PETALS; p += 1) petals.setColorAt(k * PETALS + p, colour.setHSL((0.86 + random() * 0.14 + (k % 3) * 0.2) % 1, 0.8, p < 5 ? 0.78 : 0.62)); });
  petals.frustumCulled = hearts.frustumCulled = stems.frustumCulled = false;
  group.add(petals, hearts, stems);
  const springs = steps.map((one, n) => n).filter((n) => steps[n].act === 1);
  const water = new THREE.MeshStandardMaterial({color: 0x80e8ff, roughness: 0.06, metalness: 0.7, emissive: 0x1878a8, emissiveIntensity: 0.8, transparent: true, opacity: 0.8});
  const DROPS = 26;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6).scale(1, 1.7, 1), water, springs.length * DROPS);
  const domes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 20, 10, 0, 6.3, 0, Math.PI / 2), water, springs.length);
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.6, 0.02, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x60d0ff, transparent: true, opacity: 0.6, depthWrite: false}), springs.length * 2);
  drops.frustumCulled = domes.frustumCulled = rings.frustumCulled = false;
  group.add(drops, domes, rings);
  const lamps = steps.map((one, n) => n).filter((n) => steps[n].act === 0);
  const beam = new THREE.CylinderGeometry(0.3, 0.75, 4.5, 24, 1, true).translate(0, 2.25, 0);
  const beams = new THREE.InstancedMesh(beam, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    // the light is thick in its middle and has no edge
    vertexShader: "varying float up; varying vec3 n, away; void main() { up = position.y / 4.5; vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); away = seen.xyz; n = mat3(modelViewMatrix) * mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "varying float up; varying vec3 n, away; void main() { float full = pow(abs(dot(normalize(n), normalize(away))), 3.0); gl_FragColor = vec4(vec3(1.0, 0.68, 0.3) * pow(clamp(1.0 - up, 0.0, 1.0), 2.0) * 0.30 * full, 1.0); }"}), lamps.length);
  const orbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshBasicMaterial({color: new THREE.Color(0xffd080).multiplyScalar(1.4)}), lamps.length);
  beams.frustumCulled = orbs.frustumCulled = false;
  group.add(beams, orbs);
  const bend = new THREE.Quaternion(), euler = new THREE.Euler(), nothing = new THREE.Matrix4().makeScale(0, 0, 0);

  // ---------- the jumps left hanging in the air: each as a thread of light with two fainter copies above it ----------
  const jumps = [];
  for (let n = 1; n < steps.length; n += 1) {
    const b = steps[n];
    if (b.jump < 1 || b.pair) continue;
    let k = n - 1;
    while (k > 0 && steps[k].t >= b.t - 1e-3) k -= 1;
    const a = steps[k];
    const start = V(a.cx, height(a.cx, a.cz) + 0.3, a.cz), end = V(b.cx, height(b.cx, b.cz) + 0.3, b.cz);
    const points = Array.from({length: 17}, (_, i) => { const s = i / 16; return start.clone().lerp(end, s).add(V(0, b.jump * 4 * s * (1 - s), 0)); });
    const copies = [0, 1, 2].map((copy) => {
      const lifted = points.map((point, i) => point.clone().add(V(0, copy * 1.1 * Math.sin((Math.PI * i) / 16), 0)));
      const mesh = new THREE.Mesh(tube(lifted, copy ? 0.022 : 0.042, 5, 48), new THREE.MeshBasicMaterial({color: ACT_COLOURS[(b.act + copy) % 4], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
      group.add(mesh);
      return mesh;
    });
    jumps.push({from: a.t, to: b.t, copies});
  }

  return {group, frames, petal, glass,
    update(t, {beat, tint, high, eye}) {
      uniforms.time.value = grainUniforms.time.value = t;
      uniforms.beat.value = beat;
      grainUniforms.high.value = high;
      grainUniforms.tint.value.set(tint);
      for (const {mesh, list} of feet) {
        list.forEach((n, k) => {
          const age = t - steps[n].t, frame = frames[n];
          if (age < 0) { mesh.setMatrixAt(k, nothing); return; }
          // it presses itself in: a ridge that rises out of the flat and settles
          // (never quite flat: a shape of no height has no light of its own and shows as a white card)
          const press = Math.max(0.05, smooth(0, 0.16, age)) * (1 + Math.exp(-age * 6) * 1.3);
          mesh.setMatrixAt(k, at.compose(frame.spot, frame.turn, V(1, press, frame.long)));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
      flowers.forEach((n, k) => {
        const age = t - steps[n].t - 0.25, frame = frames[n];
        const grown = age < 0 ? 0 : smooth(0, 1.6, age) * (1 + beat * 0.06);
        const open = smooth(0.7, 2.4, age);
        stems.setMatrixAt(k, grown ? at.compose(frame.spot, bend.identity(), V(1, grown, 1)) : nothing);
        const top = frame.spot.clone().add(V(0, 1.2 * grown, 0));
        hearts.setMatrixAt(k, grown ? at.compose(top, bend.identity(), V(grown, grown, grown)) : nothing);
        for (let p = 0; p < PETALS; p += 1) {
          const inner = p >= 5, a = (p / (inner ? 6 : 5)) * 6.283 + k + Math.sin(t * 0.7 + k) * 0.1;
          euler.set(mix(0.05, inner ? 0.45 : 1.05, open), a, 0, "YXZ");
          petals.setMatrixAt(k * PETALS + p, grown ? at.compose(top, bend.setFromEuler(euler), V(1, 1, 1).multiplyScalar(grown * (inner ? 0.68 : 1))) : nothing);
        }
      });
      springs.forEach((n, k) => {
        const age = t - steps[n].t - 0.2, frame = frames[n];
        // a spring right before the eye keeps its water low, or its drops fill the picture
        const on = age < 0 ? 0 : smooth(0, 0.7, age), wet = on * smooth(5, 10, frame.spot.distanceTo(eye));
        domes.setMatrixAt(k, on ? at.compose(frame.spot, bend.identity(), V(on, on * (0.6 + 0.3 * Math.sin(t * 5 + k) + beat * 0.4), on)) : nothing);
        for (let d = 0; d < DROPS; d += 1) {
          const share = (t * 0.55 + d / DROPS) % 1, a = d * 2.4 + k;
          const out = share * (0.5 + (d % 3) * 0.28), up = 4 * share * (1 - share) * (1.5 + (d % 4) * 0.35 + beat * 0.5);
          drops.setMatrixAt(k * DROPS + d, wet > 0.01 ? at.compose(V(frame.spot.x + Math.cos(a) * out, frame.spot.y + up * wet, frame.spot.z + Math.sin(a) * out), bend.identity(), V(wet, wet, wet)) : nothing);
        }
        for (let r = 0; r < 2; r += 1) {
          const share = (t * 0.6 + r * 0.5) % 1;
          rings.setMatrixAt(k * 2 + r, on ? at.compose(V(frame.spot.x, frame.spot.y + 0.14, frame.spot.z), bend.identity(), V(1 + share * 1.4, 1, 1 + share * 1.4).multiplyScalar(on * (1 - share * share * share))) : nothing);
        }
      });
      lamps.forEach((n, k) => {
        const age = t - steps[n].t - 0.15, frame = frames[n];
        const on = age < 0 ? 0 : smooth(0, 0.35, age);
        beams.setMatrixAt(k, on ? at.compose(frame.spot, bend.identity(), V(on, on * (0.75 + beat * 0.4), on)) : nothing);
        orbs.setMatrixAt(k, on ? at.compose(V(frame.spot.x, frame.spot.y + on * (1.1 + Math.sin(t * 1.6 + k) * 0.25 + beat * 0.2), frame.spot.z), bend.identity(), V(on, on, on)) : nothing);
      });
      for (const mesh of [petals, hearts, stems, drops, domes, rings, beams, orbs]) mesh.instanceMatrix.needsUpdate = true;
      for (const {from: start, to, copies} of jumps) {
        const drawn = clamp((t - start) / (to - start));
        copies.forEach((mesh, copy) => {
          const age = t - to - copy * 0.7;
          const fade = drawn <= 0 || age > 7 ? 0 : (age < 0 ? 1 : Math.exp(-age * 0.45)) * (copy ? (copy === 1 ? 0.4 : 0.2) : 0.9);
          mesh.visible = fade > 0.01 && (!copy || t > to);
          mesh.geometry.setDrawRange(0, Math.floor(48 * (copy ? 1 : drawn)) * 5 * 6);
          mesh.material.opacity = fade;
        });
      }
    }};
}
