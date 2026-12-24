// The three great events of `campervan`: a stage far too large for the van, a road into the sun, a land of wet paint.
// Each gives `{group, draw(u, long, ctx)}`; `draw` places its own things and returns where the van stands and where the
// camera is: {van: {at, turn}, eye, aim, fov}. `u` is the seconds since the event began.
import * as THREE from "three";
import {buildPuffs} from "./campervan-places.js";
import {V, spot, surface, tube} from "./campervan-stuff.js";
import {clamp, mix, smooth} from "./song.js";

const level = new THREE.Quaternion();
const shot = (list, share) => list[Math.min(list.length - 1, Math.floor(share * list.length))];

export function buildStage(stuff, scene, random) {
  const group = new THREE.Group();
  scene.add(group);
  const part = (parent, ...rest) => stuff.part(parent, ...rest);
  const BOOT = V(-2.6, 1.5, 0);
  const pieces = [];
  // every piece leaves the boot, grows to its place and goes back in
  const piece = (home, delay) => { const one = new THREE.Group(); group.add(one); pieces.push({one, home, delay}); return one; };
  // the deck, plank by plank
  for (let n = 0; n < 12; n += 1) {
    const plank = piece(V(-11 + n * 2, 0.06, -4.6), n * 0.04);
    part(plank, new THREE.BoxGeometry(1.94, 0.12, 5.4), "wood", n % 2 ? 0x8a5a34 : 0xa06a3c);
  }
  // towers of amps
  const cones = [];
  const cabinet = new THREE.BoxGeometry(2.1, 1.5, 1.3), cloth = stuff.of("grille", 0x8a7a68), dark = stuff.of("plastic", 0x2e282c);
  for (const [x, z, tall, turn] of [[-6.4, -4.2, 4, 0.2], [-8.9, -3.4, 6, 0.35], [-11.6, -2.2, 3, 0.5], [6.4, -4.2, 4, -0.2], [8.9, -3.4, 6, -0.35], [11.6, -2.2, 3, -0.5]]) {
    for (let level2 = 0; level2 < tall; level2 += 1) {
      const box = piece(V(x, 0.87 + level2 * 1.55, z), 0.3 + level2 * 0.14 + Math.abs(x) * 0.015);
      box.userData.turn = turn;
      part(box, cabinet, dark, 0);
      part(box, new THREE.PlaneGeometry(1.86, 1.26), cloth, 0, [0, 0, 0.66]);
      for (const side of [-0.45, 0.45]) {
        // the paper of the cone, falling in to its dome
        part(box, new THREE.CylinderGeometry(0.33, 0.12, 0.14, 28, 1, true), "matte", 0x56504c, [side, 0, 0.66], [Math.PI / 2, 0, 0]).material.side = THREE.DoubleSide;
        for (let k = 0; k < 8; k += 1) part(box, new THREE.SphereGeometry(0.03, 6, 5), "chrome", 0xd8d0c0, [side + Math.cos(k * 0.785) * 0.41, Math.sin(k * 0.785) * 0.41, 0.68]);
        const cone = part(box, new THREE.TorusGeometry(0.34, 0.07, 10, 32), "plastic", 0x1c181a, [side, 0, 0.73]);
        part(cone, new THREE.SphereGeometry(0.14, 14, 8), "chrome", 0xc8c0b0, [0, 0, 0], [0, 0, 0], [1, 1, 0.4]);
        cones.push(cone);
      }
      for (const cx of [-1.03, 1.03]) for (const cy of [-0.73, 0.73]) part(box, new THREE.SphereGeometry(0.1, 8, 6), "chrome", 0xd0c8b8, [cx, cy, 0.62]);
      // metal edges and a handle on each side
      for (const cy of [-0.74, 0.74]) part(box, new THREE.BoxGeometry(2.14, 0.06, 0.07), "chrome", 0xc8c4bc, [0, cy, 0.66]);
      for (const cx of [-1.04, 1.04]) {
        part(box, new THREE.BoxGeometry(0.06, 1.52, 0.07), "chrome", 0xc8c4bc, [cx, 0, 0.66]);
        part(box, new THREE.TorusGeometry(0.2, 0.035, 8, 20, Math.PI), "steel", 0x8a847c, [cx, 0.1, 0.1], [0, Math.PI / 2, cx > 0 ? -Math.PI / 2 : Math.PI / 2]);
      }
    }
  }
  // bridges of lamps
  const tints = [0xff4a3a, 0xffb030, 0x30d0d8, 0xff50b0];
  const glows = tints.map((tint) => new THREE.MeshBasicMaterial({color: tint}));
  const beams = [];
  [[10.6, 7.2, -5.6], [9, 9.2, -6.4], [12.4, 10.8, -7.4]].forEach(([half, high, z], row) => {
    const arch = piece(V(0, 0, z), 0.9 + row * 0.22);
    const at = (a) => V(Math.cos(a) * half, Math.sin(a) * high, 0);
    for (const lift of [0, 0.45]) part(arch, tube(Array.from({length: 25}, (_, n) => at((n / 24) * Math.PI).multiplyScalar(1 + lift / half)), 0.07, 6, 80), "chrome", 0xb8b4ac);
    for (let n = 1; n < 24; n += 1) {
      const point = at((n / 24) * Math.PI);
      part(arch, new THREE.CylinderGeometry(0.19, 0.11, 0.34, 14, 1, true), "steel", 0x4a4644, [point.x, point.y - 0.16, 0]);
      part(arch, new THREE.SphereGeometry(0.14, 12, 8), glows[(n + row) % 4], 0, [point.x, point.y - 0.34, 0]).castShadow = false;
      if (row < 2 && n % 3 === 2) {
        const beam = new THREE.Mesh(new THREE.ConeGeometry(1.1, 9, 20, 1, true).translate(0, -4.5, 0),
          new THREE.MeshBasicMaterial({color: tints[(n + row) % 4], transparent: true, opacity: 0.17, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
        beam.position.set(point.x, point.y - 0.4, 0);
        arch.add(beam);
        beams.push(beam);
      }
    }
  });
  // wings of cloth
  const wings = [-1, 1].map((side) => {
    const wing = piece(V(side * 9, 5, -7), 1.2);
    const mesh = part(wing, new THREE.PlaneGeometry(9, 6.5, 40, 20), "cloth", side < 0 ? 0xd83a4a : 0xf09028);
    mesh.userData = {side, flat: mesh.geometry.attributes.position.array.slice()};
    return mesh;
  });
  // ten thousand small lights before it
  const COUNT = 10000;
  const spots = Array.from({length: COUNT}, () => {
    const far = random();
    const z = 3.6 + far ** 1.3 * 40, x = (random() - 0.5) * (18 + far * 70);
    return {x, z, band: Math.floor(random() * 64), seed: random() * 6.3, hue: random()};
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  const crowd = new THREE.Points(geometry, new THREE.PointsMaterial({size: 0.2, map: spot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  crowd.frustumCulled = false;
  group.add(crowd);
  const colour = new THREE.Color();
  // the haze in which the lamps' beams stand
  const haze = buildPuffs(group, 40);
  return {group,
    draw(u, long, {t, bar, beat, bands, phase, isTall}) {
      const back = smooth(long - bar, long - 0.15, u);
      for (const {one, home, delay} of pieces) {
        const out = clamp((u - delay) / 0.9), grown = smooth(0, 1, out) * (1 - back);
        const over = Math.sin(out * Math.PI) * 0.12 * (1 - back);
        one.visible = grown > 0.005;
        one.position.copy(BOOT).lerp(home, grown);
        one.position.y += Math.sin(grown * Math.PI) * 1.4 + over;
        one.scale.setScalar(Math.max(0.001, grown * (1 + over)));
        one.rotation.set(0, (one.userData.turn ?? 0) * grown, (1 - grown) * 1.6 * Math.sign(home.x || 1));
      }
      for (const cone of cones) cone.scale.setScalar(1 + beat * 0.16);
      glows.forEach((material, n) => material.color.set(tints[n]).multiplyScalar(0.9 + ((Math.floor(t * 5.4) + n) % 4 === 0 ? 1.5 : 0) + beat * 0.7));
      beams.forEach((beam, n) => { beam.rotation.set(0.25 + Math.sin(t * 1.7 + n) * 0.4, 0, Math.sin(t * 2.3 + n * 1.9) * 0.55); });
      for (const mesh of wings) {
        const position = mesh.geometry.attributes.position, {side, flat} = mesh.userData;
        for (let n = 0; n < position.count; n += 1) {
          const x = flat[n * 3], y = flat[n * 3 + 1], out = clamp((side * x + 4.5) / 9);
          position.setXYZ(n, x, y + Math.sin(out * 3 - t * 5) * 0.5 * out + out * out * 1.6, Math.sin(out * 9 - t * 7 + y * 0.6) * 0.55 * out);
        }
        position.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      }
      const position = geometry.attributes.position, colours = geometry.attributes.color, grown = smooth(1.2, 3, u) * (1 - back);
      spots.forEach((one, n) => {
        const band = Math.min(1, bands[one.band] ?? 0);
        const x = mix(BOOT.x, one.x, grown), z = mix(BOOT.z, one.z, grown);
        // all of them jump on the beat, each its own height
        const jump = Math.sin(Math.PI * phase) * (0.45 + 0.55 * Math.abs(Math.sin(one.seed * 3))) * 1.05;
        position.setXYZ(n, x, mix(1.5, 0.3 + band * 0.55 + jump, grown), z);
        colour.setHSL(one.hue < 0.6 ? 0.09 : one.hue, 0.85, 0.5).multiplyScalar(grown * (0.4 + band * 1.3));
        colours.setXYZ(n, colour.r, colour.g, colour.b);
      });
      position.needsUpdate = colours.needsUpdate = true;
      haze.set((n) => ({x: ((n * 7.3 + t * 0.6) % 24) - 12, y: 1.5 + ((n * 3.7) % 6), z: -7 + ((n * 2.9) % 5), size: 3 + (n % 4), alpha: 0.075 * grown, colour: tints[n % 4]}));
      const wide = isTall ? 1.15 : 1;
      const view = shot([
        {eye: V(u * 0.4 - 1.5, 2.6, 9 * wide), aim: V(0, 2.7, -2), fov: 46},
        {eye: V(8 * wide, 1.3, 2.2), aim: V(-1.5, 2.4, -1.2), fov: 46},
        {eye: V(-9.5 * wide, 4.4, 6.5), aim: V(1, 2, -1.5), fov: 44},
        {eye: V(5.5 - u * 0.15, 2.3, 7 * wide), aim: V(-0.8, 2.3, -1.5), fov: 48},
        {eye: V(-1 + (u - 9) * 0.6, 9.5, 12 * wide), aim: V(0, 1.6, -1), fov: 44},
      ], u / long);
      return {view: "stage", van: {at: V(), turn: level}, ...view};
    }};
}

export function buildSunroad(stuff, scene, random) {
  const group = new THREE.Group();
  scene.add(group);
  const part = (parent, ...rest) => stuff.part(parent, ...rest);
  const SUN = V(90, 40, -6), R = 24;
  const way = [V(-40, 0.05, 0), V(-16, 0.05, 0), V(8, 0.6, 0), V(30, 9, 0), V(50, 24, 2), V(68, 36, 8)];
  // once round the sun
  for (let n = 0; n <= 8; n += 1) { const a = Math.PI * (0.78 - n * 0.25); way.push(V(SUN.x + Math.cos(a) * R, SUN.y - 3 + Math.sin(n * 0.7) * 1.5, SUN.z + Math.sin(a) * R)); }
  way.push(V(122, 30, -8), V(146, 18, 0), V(176, 9, 6), V(220, 4, 8));
  const curve = new THREE.CatmullRomCurve3(way, false, "catmullrom", 0.5);
  const frame = (s, side = V(), up = V(), ahead = V()) => {
    curve.getTangentAt(s, ahead);
    side.crossVectors(ahead, V(0, 1, 0)).normalize();
    up.crossVectors(side, ahead).normalize();
    return {at: curve.getPointAt(s), ahead, up, side};
  };
  // the road itself, with its worn lines
  const STEPS = 500;
  const strip = (wide, lift, offset, dashed, material) => {
    const position = [], index = [];
    for (let n = 0; n <= STEPS; n += 1) {
      const {at, up, side} = frame(n / STEPS);
      for (const k of [-1, 1]) position.push(...at.clone().addScaledVector(side, offset + (k * wide) / 2).addScaledVector(up, lift).toArray());
      if (n < STEPS && (!dashed || n % 4 < 2)) index.push(n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const mesh = part(group, geometry, material, 0);
    mesh.frustumCulled = false;
    return mesh;
  };
  const tar = new THREE.MeshStandardMaterial({color: 0x4a3a40, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide});
  strip(4.4, 0, 0, false, tar);
  strip(0.16, 0.02, 0, true, new THREE.MeshBasicMaterial({color: new THREE.Color(0xffd060).multiplyScalar(1.1), side: THREE.DoubleSide}));
  const edge = new THREE.MeshBasicMaterial({color: new THREE.Color(0xffa840).multiplyScalar(1.3), side: THREE.DoubleSide});
  for (const offset of [-2.15, 2.15]) strip(0.1, 0.03, offset, false, edge);
  // the sun: a ball of boiling light and rays of uneven length
  const uniforms = {time: {value: 0}, beat: {value: 0}};
  const ball = part(group, new THREE.SphereGeometry(11, 64, 48), new THREE.ShaderMaterial({uniforms,
    vertexShader: "varying vec3 way, n; void main() { way = position; n = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time, beat; varying vec3 way, n;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5453); }
      float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() {
        float k = noise(way * 0.42 + time * 0.6) * 0.6 + noise(way * 1.3 - time) * 0.4;
        float rim = 1.0 - abs(normalize(n).z);
        // tongues of fire that creep over an orange ball, darker towards its edge; never white
        float flow = noise(way * 0.3 + vec3(0.0, -time * 0.9, 0.0));
        float tongue = smoothstep(0.42, 0.72, noise(way * 0.75 + flow * 2.4 + time * 0.35));
        vec3 colour = mix(vec3(0.55, 0.08, 0.0), vec3(0.9, 0.34, 0.02), smoothstep(0.3, 0.7, k));
        colour = mix(colour, vec3(0.95, 0.58, 0.06), tongue);
        colour *= (1.0 - 0.6 * pow(rim, 1.6)) * (0.9 + beat * 0.12);
        gl_FragColor = vec4(colour, 1.0);
      }`}), 0, SUN.toArray());
  ball.castShadow = ball.receiveShadow = false;
  const ray = new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
  const rays = new THREE.Group();
  rays.position.copy(SUN);
  group.add(rays);
  for (let n = 0; n < 70; n += 1) {
    const way2 = V(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), long = 14 + random() * 26;
    const shape = new THREE.ConeGeometry(0.4 + random() * 1.1, long, 8, 6, true).rotateX(Math.PI);
    // bright at the sun, gone at its end
    const fade = new Float32Array(shape.attributes.position.count * 3);
    for (let k = 0; k < fade.length / 3; k += 1) {
      const lit = Math.max(0, 0.5 - shape.attributes.position.getY(k) / long) ** 1.7;
      fade.set([lit, lit * 0.55, lit * 0.16], k * 3);
    }
    shape.setAttribute("color", new THREE.BufferAttribute(fade, 3));
    const mesh = new THREE.Mesh(shape.translate(0, 10.5 + long / 2, 0), ray);
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), way2);
    rays.add(mesh);
  }
  // below the road a floor of clouds, lit from under: its hollows glow, its crests are dark
  const floor = {rise: {value: 0}, time: {value: 0}, night: {value: 0}};
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(520, 420, 260, 210).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: floor,
    vertexShader: `uniform float time; varying vec3 at; varying float tall;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float billow(vec2 p) { float sum = 0.0, size = 0.55; for (int n = 0; n < 4; n++) { sum += size * (1.0 - abs(noise(p) * 2.0 - 1.0)); p = p * 2.1 + 7.3; size *= 0.5; } return sum; }
      void main() {
        vec3 p = position;
        tall = billow(p.xz * 0.055 + vec2(time * 0.06, 0.0));
        p.y += tall * 7.0;
        at = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float night; varying vec3 at; varying float tall;
      void main() {
        float under = smoothstep(0.75, 0.3, tall);
        float crest = smoothstep(0.55, 0.95, tall);
        vec3 day = mix(vec3(0.42, 0.14, 0.16), vec3(0.95, 0.46, 0.08), under);
        day = mix(day, vec3(0.62, 0.24, 0.16), crest * 0.6);
        vec3 dark = mix(vec3(0.035, 0.035, 0.1), vec3(0.34, 0.11, 0.1), under * under);
        vec3 colour = mix(day, dark, night);
        float far = smoothstep(90.0, 250.0, distance(cameraPosition, at));
        colour = mix(colour, mix(vec3(0.8, 0.34, 0.16), vec3(0.05, 0.06, 0.16), night), far);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  sheet.position.set(90, -12, 0);
  sheet.frustumCulled = false;
  group.add(sheet);
  const m = new THREE.Matrix4(), side = V(), up = V(), ahead = V();
  return {group,
    draw(u, long, {t, beat, isTall}) {
      const share = u / long;
      const s = clamp(share * 0.94 + 0.03 - Math.sin(share * Math.PI * 2) * 0.03);
      const here = frame(s, side, up, ahead);
      uniforms.time.value = t;
      uniforms.beat.value = beat;
      rays.rotation.set(t * 0.07, t * 0.11, t * 0.05);
      // the clouds come up under the van as it leaves the ground, and take the desert's place
      const rise = smooth(0.03, 0.2, share);
      sheet.position.y = mix(-12, 1.5, rise);
      floor.time.value = t;
      floor.night.value = smooth(0.62, 0.8, share);
      const turn = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(here.ahead, here.up, here.side));
      const place = (back, high, out) => here.at.clone().addScaledVector(here.ahead, -back).addScaledVector(here.up, high).addScaledVector(here.side, out);
      const wide = isTall ? 1.15 : 1;
      // the head-on camera stands on the road ahead, which climbs and bends away from the van's own straight line
      const before = clamp(s + (11 * wide) / curve.getLength());
      const onRoad = curve.getPointAt(before).addScaledVector(up, 1.7);
      const view = shot([
        {eye: place(11 * wide, 3.0, 0.8), aim: place(-9, 2.4, 0), fov: 46},
        // head on: the van comes at us
        {eye: onRoad, aim: place(0, 1.9, 0), fov: 40},
        {eye: place(2, 2.4, -10 * wide), aim: place(-1, 1.8, 0), fov: 42},
        {eye: place(9 * wide, 14, 7), aim: place(-5, 0, 0), fov: 46},
        {eye: place(-4, 2.4, 9.5 * wide), aim: place(0, 1.8, 0), fov: 42},
        // low before the end of the van, looking up past it into the night of stars
        {eye: place(-9 * wide, 0.9, 3.4), aim: place(3, 4.6, 0), fov: 52},
      ], share);
      view.eye.y = Math.max(view.eye.y, sheet.position.y + 9, 0.8);
      return {view: "sunroad", van: {at: here.at, turn}, ...view, night: smooth(0.62, 0.8, share), share, ground: rise < 0.6};
    }};
}

export function buildHeat(stuff, scene, random) {
  const group = new THREE.Group();
  scene.add(group);
  // the same swell in the shader and here, so that the van rides on it
  const swell = (x, z, run, grown) => {
    const calm = 0.35 + 0.65 * smooth(3, 14, Math.abs(z));
    const curl = Math.exp(-((z + 24 + Math.sin(x * 0.07 + run * 0.1) * 5) ** 2) / 50) * (7 + Math.sin(x * 0.19 - run * 0.4) * 2.4);
    return grown * (Math.sin(x * 0.27 + run * 0.55) * 1.15 * calm + Math.sin(x * 0.11 - z * 0.21 + run * 0.33) * 1.3 * calm + Math.sin(z * 0.45 + x * 0.06 + run * 0.7) * 0.6 * calm + curl);
  };
  const uniforms = {run: {value: 0}, grown: {value: 0}, time: {value: 0}, beat: {value: 0}};
  const geometry = new THREE.PlaneGeometry(260, 180, 420, 300).rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms,
    vertexShader: `uniform float run, grown; varying vec3 at, normalAt;
      float swell(float x, float z) {
        float calm = 0.35 + 0.65 * smoothstep(3.0, 14.0, abs(z));
        float away = z + 24.0 + sin(x * 0.07 + run * 0.1) * 5.0;
        float curl = exp(-(away * away) / 50.0) * (7.0 + sin(x * 0.19 - run * 0.4) * 2.4);
        return grown * (sin(x * 0.27 + run * 0.55) * 1.15 * calm + sin(x * 0.11 - z * 0.21 + run * 0.33) * 1.3 * calm + sin(z * 0.45 + x * 0.06 + run * 0.7) * 0.6 * calm + curl);
      }
      void main() {
        vec3 p = position;
        p.y = swell(p.x, p.z);
        normalAt = normalize(vec3(swell(p.x - 0.2, p.z) - swell(p.x + 0.2, p.z), 0.4, swell(p.x, p.z - 0.2) - swell(p.x, p.z + 0.2)));
        at = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float run, time, beat; varying vec3 at, normalAt;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p) { float sum = 0.0, size = 0.5; for (int n = 0; n < 5; n++) { sum += size * noise(p); p = p * 2.03 + 11.7; size *= 0.5; } return sum; }
      void main() {
        vec2 p = vec2(at.x + run * 1.6, at.z) * 0.12;
        p += vec2(fbm(p * 1.3 + time * 0.1), fbm(p * 1.1 - time * 0.13)) * 2.6;
        float k = fbm(p), j = fbm(p * 2.2 + 4.0);
        vec3 paint = mix(vec3(0.72, 0.05, 0.24), vec3(1.0, 0.3, 0.02), smoothstep(0.34, 0.52, k));
        paint = mix(paint, vec3(1.0, 0.66, 0.05), smoothstep(0.52, 0.68, k));
        paint = mix(paint, vec3(0.33, 0.03, 0.36), smoothstep(0.55, 0.72, j));
        paint = mix(paint, vec3(1.0, 0.82, 0.6), smoothstep(0.72, 0.85, fbm(p * 1.9 + 9.0)) * 0.8);
        float road = smoothstep(2.6, 2.1, abs(at.z));
        paint = mix(paint, paint * vec3(0.4, 0.22, 0.32), road * 0.75);
        paint = mix(paint, vec3(1.0, 0.8, 0.25), smoothstep(0.14, 0.08, abs(at.z)) * step(0.5, fract((at.x + run * 3.0) * 0.18)));
        vec3 n = normalize(normalAt), light = normalize(vec3(-0.4, 0.75, 0.5));
        float lit = 0.45 + 0.6 * max(0.0, dot(n, light));
        vec3 eye = normalize(cameraPosition - at);
        float shine = pow(max(0.0, dot(reflect(-light, n), eye)), 40.0);
        vec3 colour = paint * lit * (0.92 + beat * 0.12) + vec3(1.0, 0.85, 0.6) * shine * 0.5;
        colour = mix(colour, vec3(0.85, 0.32, 0.2), smoothstep(60.0, 120.0, distance(cameraPosition, at)));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  sea.frustumCulled = false;
  group.add(sea);
  // drops of paint thrown up behind the wheels
  const spray = buildPuffs(group, 130);
  const m = new THREE.Matrix4();
  return {group,
    draw(u, long, {t, beat, travel, isTall}) {
      const grown = smooth(0, 1.8, u) * (1 - smooth(long - 1.6, long - 0.1, u));
      const run = travel;
      uniforms.run.value = run;
      uniforms.grown.value = grown;
      uniforms.time.value = t;
      uniforms.beat.value = beat;
      const y = swell(0, 0, run, grown);
      const slope = (swell(1.6, 0, run, grown) - swell(-1.6, 0, run, grown)) / 3.2;
      const lean = (swell(0, 1, run, grown) - swell(0, -1, run, grown)) / 2;
      const ahead = V(1, slope, 0).normalize(), side = V(0, lean, 1).normalize(), up = V().crossVectors(side, ahead).normalize();
      side.crossVectors(ahead, up);
      const turn = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(ahead, up, side));
      const at = V(0, y + 0.02 + beat * 0.12 * grown, 0);
      spray.set((n) => {
        const life = (t * 1.6 + n * 0.0773) % 1, z = (n % 2 ? 1 : -1) * (0.9 + ((n * 7) % 11) * 0.09);
        return {x: -1.8 - life * 6, y: y - slope * (1.8 + life * 6) + Math.sin(life * Math.PI) * (0.6 + (n % 5) * 0.35), z: z * (1 + life), size: 0.3 * (1 - life) + 0.08, alpha: 0.85 * grown * (1 - life), colour: [0xff5a18, 0xffc020, 0xe01860, 0x8a1878][n % 4]};
      });
      const wide = isTall ? 1.15 : 1;
      const view = shot([
        {eye: V(3, y + 2.6, 11 * wide), aim: V(-0.5, y + 1.9, 0), fov: 40},
        // head on, low on the road
        {eye: V(12.5 * wide, y + 1.0, 0.8), aim: V(0, y + 1.9, 0), fov: 40},
        {eye: V(-2, y + 3.2, -11 * wide), aim: V(0, y + 1.7, 0), fov: 44},
        // from behind, down the whole road
        {eye: V(-12 * wide, y + 4.5, 0.8), aim: V(8, y + 0.6, 0), fov: 46},
        {eye: V(-9 * wide, 9, 11 * wide), aim: V(3, 1.5, -6), fov: 48},
      ], u / long);
      view.eye.y = Math.max(view.eye.y, swell(view.eye.x, view.eye.z, run, grown) + 1.2);
      return {view: "heat", van: {at, turn}, ...view};
    }};
}
