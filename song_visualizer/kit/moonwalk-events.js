// The three great events of `moonwalk`. `marble`: the earth comes down as a marble as large as a house, bounces from hill
// to hill in slow time and is stopped by a giant print. `tide`: the dust sea rises, silver waves as high as hills, and
// whales of dust breathe out rainbows. `flower`: every print opens at once, the moon is one field of glass flowers.
import * as THREE from "three";
import {V, spot, surface, tube} from "./campervan-stuff.js";
import {clamp, mix, smooth} from "./song.js";
import {buildEarthMaterial, giveDust, giveGlow} from "./moonwalk-ground.js";
import {printShape, walkerAt} from "./moonwalk-steps.js";

export const MARBLE = 7;

// where an event happens: round the walker in its fifth second, with the way it walks then
export function anchorOf(steps, from, height) {
  const {at, way} = walkerAt(steps, from + 5, height, true);
  const forward = V(Math.sin(way), 0, -Math.cos(way)), across = V(Math.cos(way), 0, Math.sin(way));
  return {at, way, forward, across,
    spot(ahead, aside, up = 0) {
      const p = at.clone().addScaledVector(forward, ahead).addScaledVector(across, aside);
      p.y = height(p.x, p.z) + up;
      return p;
    }};
}

export function buildMarble(stuff, scene, land, sunWay) {
  const group = new THREE.Group();
  scene.add(group);
  const uniforms = {time: {value: 0}, sunWay};
  const ball = new THREE.Mesh(new THREE.SphereGeometry(MARBLE, 96, 64), buildEarthMaterial(uniforms));
  // the glass round it: a thin skin that catches the sky
  const skin = new THREE.Mesh(new THREE.SphereGeometry(MARBLE * 1.03, 96, 64), new THREE.MeshPhysicalMaterial({color: 0xbcd8ff, roughness: 0.02, metalness: 0.6, transparent: true, opacity: 0.24, envMapIntensity: 3.5, depthWrite: false}));
  const lamp = new THREE.PointLight(0x60a0ff, 260, 60, 1.6);
  group.add(ball, skin, lamp);
  const rings = [0, 1, 2, 3].map(() => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 90).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x80c8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    group.add(ring);
    return ring;
  });
  const soft = spot();
  const splash = new THREE.BufferGeometry();
  const list = new Float32Array(1600 * 3);
  splash.setAttribute("position", new THREE.BufferAttribute(list, 3));
  const grains = new THREE.Points(splash, new THREE.PointsMaterial({color: 0xd8d0ff, size: 0.45, map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  grains.frustumCulled = false;
  group.add(grains);
  // the print that stops it
  const giant = new THREE.Mesh(printShape(1), giveDust(new THREE.MeshStandardMaterial({color: 0x9a92aa, vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}), 0));
  giant.receiveShadow = true;
  group.add(giant);
  return {group,
    // the way of the marble, by the share of the event
    path(anchor) {
      return [anchor.spot(46, -26, 60), anchor.spot(30, -16, MARBLE), anchor.spot(24, 4, MARBLE), anchor.spot(13, 15, MARBLE), anchor.spot(2, 13, MARBLE * 0.82)];
    },
    place(share, anchor) {
      const stops = [0, 0.18, 0.38, 0.57, 0.76], highs = [0, 20, 15, 9];
      const points = this.path(anchor);
      let k = 0;
      while (k < 3 && share > stops[k + 1]) k += 1;
      const s = clamp((share - stops[k]) / (stops[k + 1] - stops[k]));
      const p = points[k].clone().lerp(points[k + 1], k ? s : s * s);
      if (k) p.y += highs[k] * 4 * s * (1 - s);
      return p;
    },
    draw(u, long, {t, anchor}) {
      const share = u / long, at = this.place(share, anchor);
      uniforms.time.value = t * 3;
      ball.position.copy(at);
      ball.rotation.set(0.3, t * 0.9, share * 9);
      skin.position.copy(at);
      lamp.position.copy(at).add(V(0, 2, 0));
      const points = this.path(anchor), stops = [0.18, 0.38, 0.57, 0.76];
      let n = 0;
      stops.forEach((stop, k) => {
        const age = (share - stop) * long, ground = points[k + 1].clone();
        ground.y = land.height(ground.x, ground.z) + 0.6;
        rings[k].visible = age > 0 && age < 2.2;
        rings[k].position.copy(ground);
        rings[k].scale.setScalar(4 + age * 11);
        rings[k].material.opacity = clamp(1 - age / 2.2);
        for (let g = 0; g < 400; g += 1, n += 1) {
          const a = g * 2.39996, far = 4 + (g % 17) * 0.35 + age * (3 + (g % 5));
          const up = age > 0 && age < 3 ? Math.max(0, age * (4 + (g % 7)) - 2.2 * age * age) : -50;
          list.set([ground.x + Math.cos(a) * far, ground.y + up, ground.z + Math.sin(a) * far], n * 3);
        }
      });
      splash.attributes.position.needsUpdate = true;
      const rest = points[4];
      giant.position.set(rest.x, land.height(rest.x, rest.z) + 0.25, rest.z);
      giant.rotation.y = Math.PI - anchor.way;
      const pressed = smooth(0.6, 0.78, share);
      giant.visible = pressed > 0;
      giant.scale.set(8, 7 * pressed, 8);
      return {glow: smooth(0, 0.1, share) * (1 - smooth(0.92, 1, share))};
    }};
}

export function buildTide(stuff, scene, land, steps) {
  const group = new THREE.Group();
  scene.add(group);
  const SIZE = 250, CELLS = 300;
  const sea = new THREE.PlaneGeometry(SIZE, SIZE, CELLS, CELLS).rotateX(-Math.PI / 2);
  const ground = new Float32Array(sea.attributes.position.count), calm = new Float32Array(sea.attributes.position.count);
  sea.setAttribute("ground", new THREE.BufferAttribute(ground, 1));
  sea.setAttribute("calm", new THREE.BufferAttribute(calm, 1));
  const uniforms = {time: {value: 0}, rise: {value: 0}, beat: {value: 0}, deep: {value: new THREE.Color(0x241c68)}, pale: {value: new THREE.Color(0x9c90d8)}, sunWay: {value: V(0, 1, 0)}};
  const water = new THREE.Mesh(sea, new THREE.ShaderMaterial({uniforms,
    vertexShader: `attribute float ground, calm; uniform float time, rise; varying vec3 w, n; varying float crest, open;
      // long rolling swells, each with a sharp top
      float wave(vec2 p, vec2 way, float len, float speed) { return pow(0.5 + 0.5 * sin(dot(p, way) * 6.2832 / len - time * speed), 2.6); }
      float high(vec2 p) {
        vec2 q = p + vec2(sin(p.y * 0.05), sin(p.x * 0.043)) * 5.0;
        return wave(q, vec2(0.8, 0.6), 46.0, 1.5) * 9.0 + wave(q, vec2(-0.5, 0.87), 27.0, 2.1) * 3.6 + wave(q, vec2(0.98, -0.2), 13.0, 3.0) * 1.2 + wave(q, vec2(0.2, 0.98), 6.0, 4.2) * 0.35;
      }
      void main() {
        vec3 p = position + vec3(modelMatrix[3].x, 0.0, modelMatrix[3].z);
        float k = calm * rise * (1.0 - smoothstep(70.0, 116.0, length(p.xz - cameraPosition.xz)));   // far out the sea sinks back into the land
        float h = high(p.xz);
        p.y = ground - 1.0 + (h + 0.7) * k;
        crest = h / 14.0;
        open = k;
        n = normalize(vec3(high(p.xz - vec2(0.6, 0.0)) - high(p.xz + vec2(0.6, 0.0)), 1.2 / max(k, 0.05), high(p.xz - vec2(0.0, 0.6)) - high(p.xz + vec2(0.0, 0.6))));
        w = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform vec3 deep, pale, sunWay; uniform float time, beat; varying vec3 w, n; varying float crest, open;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        if (open < 0.04) discard;
        vec3 look = normalize(cameraPosition - w), up = normalize(n);
        float lit = max(0.0, dot(up, normalize(sunWay)));
        float rim = pow(1.0 - clamp(dot(up, look), 0.0, 1.0), 3.0);
        // fine ripples run over the swells and bend the light
        mat2 turn = mat2(0.8, -0.6, 0.6, 0.8);
        vec2 p = turn * w.xz;
        float ripple = noise(p * vec2(0.5, 1.7) + time * 0.9) + 0.5 * noise(turn * p * vec2(1.1, 3.9) - time * 1.3), silver = pow(clamp(ripple * 0.72, 0.0, 1.0), 3.0);
        vec3 colour = mix(deep * 0.55, pale * 0.55, clamp(crest * 0.9 + lit * 0.25, 0.0, 1.0)) * (0.6 + 0.6 * ripple);
        // light stands in the thin tops of the waves, and silver runs along the ripples
        colour += vec3(0.10, 0.62, 0.72) * smoothstep(0.30, 0.95, crest) * 0.55 + vec3(1.0, 0.55, 0.70) * lit * lit * 0.12 + vec3(0.75, 0.72, 1.0) * silver * (0.25 + 0.6 * lit) + vec3(0.25, 0.75, 0.9) * rim * 0.35;
        // lace of foam on the tops: holes in it, and glitter
        float web = 1.0 - abs(2.0 * noise(p * 1.3 + time * 0.5) - 1.0), fine = 1.0 - abs(2.0 * noise(turn * p * 3.4 - time * 0.8) - 1.0);
        float foam = smoothstep(0.62, 0.95, crest) * smoothstep(0.62, 0.95, web * 0.65 + fine * 0.42);
        colour = mix(colour, vec3(0.80, 0.80, 0.92), foam * 0.85);
        vec2 id = floor(w.xz * 2.2);
        colour += vec3(1.0, 0.92, 0.8) * step(0.982 - beat * 0.012, hash(id + floor(time * 6.0))) * smoothstep(0.32, 0.05, length(fract(w.xz * 2.2) - 0.5)) * smoothstep(0.3, 0.6, crest);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  water.frustumCulled = false;
  group.add(water);

  // ---------- the whales of dust ----------
  const skin = new THREE.MeshStandardMaterial({color: 0x8a84c8, roughness: 0.42, metalness: 0.45, emissive: 0x1c1850});
  const belly = new THREE.MeshStandardMaterial({color: 0xe8e0fa, roughness: 0.6, emissive: 0x302850, side: THREE.DoubleSide});
  const soft = spot();
  const whales = [0, 1, 2].map((n) => {
    const whale = new THREE.Group();
    group.add(whale);
    const add = (geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...at);
      mesh.rotation.set(...turn);
      whale.add(mesh);
      return mesh;
    };
    // head at +x: a blunt head, a heavy shoulder, a long thin tail stock
    const tall = (u) => Math.max(0.05, 2.3 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u), 1.7) * 0.93 + 0.04), 0.7));
    const body = (from, to, out) => surface(70, 36, (u, v) => {
      const a = mix(from, to, v) * Math.PI * 2, r = tall(u) * out;
      return V(mix(-8, 6, u), Math.sin(a) * r + 0.7 * Math.pow(1 - u, 2.2), Math.cos(a) * r * 0.86);
    });
    add(body(-0.12, 0.62, 1), skin);
    add(body(0.62, 0.88, 1), belly);
    for (let k = 0; k < 6; k += 1) add(tube(Array.from({length: 9}, (_, i) => { const u = 0.55 + i * 0.05, a = (0.66 + k * 0.036) * Math.PI * 2, r = tall(u) * 1.012; return V(mix(-8, 6, u), Math.sin(a) * r + 0.7 * Math.pow(1 - u, 2.2), Math.cos(a) * r * 0.86); }), 0.035, 5, 20), skin);
    const flat = (points) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z))), {depth: 0.12, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.08}).rotateX(Math.PI / 2);
    add(flat([[0.7, 0], [-0.6, 1.4], [-2.1, 2.9], [-1.5, 1.2], [-1.0, 0], [-1.5, -1.2], [-2.1, -2.9], [-0.6, -1.4]]), skin, [-8.2, 0.7, 0]);
    for (const side of [-1, 1]) {
      add(flat([[0.5, 0], [-0.3, side * 1.3], [-2.0, side * 2.7], [-1.6, side * 1.2], [-0.8, 0]]), skin, [1.8, -1.2, side * 1.6], [side * 0.35, 0, -0.15]);
      add(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshBasicMaterial({color: 0x100820}), [3.9, 0.1, side * 1.62]);
      add(new THREE.TorusGeometry(0.27, 0.05, 8, 24, Math.PI), belly, [3.9, 0.22, side * 1.64], [0, 0, 0]);
      add(tube([V(5.95, -0.3, side * 0.2), V(5.2, -0.62, side * 1.0), V(3.9, -0.62, side * 1.62), V(3.0, -0.45, side * 1.85)], 0.045, 6, 24), belly);
    }
    add(flat([[0.9, 0], [0, 0.14], [-1.0, 0], [0, -0.14]]), skin, [-3.2, 2.0, 0], [-Math.PI / 2, 0, 0]);
    // its breath, in all colours
    const COUNT = 900;
    const geometry = new THREE.BufferGeometry();
    const list = new Float32Array(COUNT * 3), colours = new Float32Array(COUNT * 3), colour = new THREE.Color();
    for (let k = 0; k < COUNT; k += 1) { colour.setHSL((k % 90) / 100, 0.95, 0.62); colours.set([colour.r, colour.g, colour.b], k * 3); }
    geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    const breath = new THREE.Points(geometry, new THREE.PointsMaterial({size: 0.8, map: soft, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    breath.frustumCulled = false;
    group.add(breath);
    return {whale, geometry, list, breath, n};
  });

  let laid = "";
  return {group,
    draw(u, long, {t, beat, anchor, sunDirection}) {
      // the sea's floor is laid out anew only when the event's place is another one
      const key = `${anchor.at.x.toFixed(2)}:${anchor.at.z.toFixed(2)}`;
      if (key !== laid) {
        laid = key;
        water.position.set(anchor.at.x, 0, anchor.at.z);
        const near = steps.filter((one) => Math.hypot(one.x - anchor.at.x, one.z - anchor.at.z) < 45);
        const position = sea.attributes.position;
        for (let n = 0; n < position.count; n += 1) {
          const x = position.getX(n) + anchor.at.x, z = position.getZ(n) + anchor.at.z;
          let far = 99;
          for (const one of near) far = Math.min(far, Math.abs(one.x - x) + Math.abs(one.z - z) > 40 ? 99 : Math.hypot(one.x - x, one.z - z));
          ground[n] = land.height(x, z);
          // a dry way stays round the prints
          calm[n] = smooth(7, 20, far);
        }
        sea.attributes.ground.needsUpdate = sea.attributes.calm.needsUpdate = true;
      }
      const rise = smooth(0, 2.4, u) * (1 - smooth(long - 2, long - 0.1, u));
      uniforms.time.value = t;
      uniforms.rise.value = rise;
      uniforms.beat.value = beat;
      uniforms.sunWay.value.copy(sunDirection);
      for (const {whale, geometry, list, breath, n} of whales) {
        const share = clamp((u - 0.8 - n * 2.2) / 6.4);
        const at = anchor.spot(34 + n * 7 - share * 10, (n - 1) * 27 + (share - 0.5) * 22);
        at.y += mix(-6, 9, Math.sin(Math.PI * share)) * rise;
        whale.position.copy(at);
        // the head leads: it swims across the walk
        const heading = V().copy(anchor.across).addScaledVector(anchor.forward, -0.4).normalize();
        whale.rotation.set(0, Math.atan2(-heading.z, heading.x), Math.cos(Math.PI * share) * 0.42 + Math.sin(t * 2) * 0.04, "YXZ");
        whale.scale.setScalar(1.25);
        whale.visible = share > 0 && share < 1;
        const hole = V(3.4, 2.6, 0).applyEuler(whale.rotation).multiplyScalar(1.25).add(at);
        breath.visible = whale.visible && share > 0.2;
        const age = clamp((share - 0.25) / 0.6);
        for (let k = 0; k < 900; k += 1) {
          const s = (k / 900 + t * 0.55) % 1, a = k * 2.39996;
          const out = s * s * (1.5 + (k % 9) * 0.55);
          list.set([hole.x + Math.cos(a) * out, hole.y + Math.sin(s * Math.PI * 0.72) * (9 + (k % 7)) * Math.min(1, age * 3), hole.z + Math.sin(a) * out], k * 3);
        }
        geometry.attributes.position.needsUpdate = true;
      }
      return {glow: rise};
    }};
}

export function buildFlower(scene, land, steps, petal, random) {
  const group = new THREE.Group();
  scene.add(group);
  // one glass flower: a ring of five petals outside and five within, merged, and a stem
  const pieces = [];
  for (let p = 0; p < 10; p += 1) {
    const inner = p >= 5;
    const one = petal.clone().scale(inner ? 0.68 : 1, inner ? 0.8 : 1, inner ? 0.68 : 1);
    one.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(inner ? 0.42 : 0.95, (p / 5) * 6.283 + (inner ? 0.6 : 0), 0, "YXZ")));
    pieces.push(one.toNonIndexed());
  }
  const bloom = new THREE.BufferGeometry();
  for (const name of ["position", "normal"]) {
    const all = new Float32Array(pieces.reduce((sum, one) => sum + one.attributes[name].array.length, 0));
    let at = 0;
    for (const one of pieces) { all.set(one.attributes[name].array, at); at += one.attributes[name].array.length; }
    bloom.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  bloom.translate(0, 1.2, 0);
  // the glass lights itself in its own colour
  const glass = giveGlow(new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.08, metalness: 0.3, side: THREE.DoubleSide, envMapIntensity: 1.8}), 0.10, 0.95);
  const COUNT = 3800;
  const flowers = new THREE.InstancedMesh(bloom, glass, COUNT);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 1.2, 5).translate(0, 0.6, 0), new THREE.MeshStandardMaterial({color: 0x58c8a8, emissive: 0x0c3c30}), COUNT);
  const hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 8, 6), new THREE.MeshBasicMaterial({color: 0xfff0b8}), COUNT);
  flowers.frustumCulled = stems.frustumCulled = hearts.frustumCulled = false;
  group.add(flowers, stems, hearts);
  const soft = spot();
  const seeds = new THREE.BufferGeometry();
  const seedList = new Float32Array(2600 * 3);
  seeds.setAttribute("position", new THREE.BufferAttribute(seedList, 3));
  const stars = new THREE.Points(seeds, new THREE.PointsMaterial({color: 0xfff0d0, size: 0.5, map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  stars.frustumCulled = false;
  group.add(stars);
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = V(0, 1, 0), colour = new THREE.Color();
  let spots = [], laid = "";
  const HUES = [0.92, 0.52, 0.11, 0.76, 0.6, 0.0];
  return {group,
    draw(u, long, {t, beat, bands, anchor}) {
      const key = `${anchor.at.x.toFixed(2)}:${anchor.at.z.toFixed(2)}`;
      if (key !== laid) {
        laid = key;
        let state = 7;
        const next = () => { state = (state * 48271) % 2147483647; return state / 2147483647; };
        const prints = steps.filter((one) => one.t < anchor.until && Math.hypot(one.x - anchor.at.x, one.z - anchor.at.z) < 120);
        spots = prints.map((one) => ({x: one.x, z: one.z, size: 1.1, hue: HUES[one.act]}));
        while (spots.length < COUNT) {
          const a = next() * 6.283, r = 4 + next() ** 0.85 * 135;
          const x = anchor.at.x + Math.cos(a) * r, z = anchor.at.z + Math.sin(a) * r;
          if (land.fromPath(x, z) > 2.2) spots.push({x, z, size: 0.55 + next() ** 2 * 1.3 + r * 0.004, hue: HUES[Math.floor(next() * HUES.length)]});
        }
        for (const one of spots) { one.y = land.height(one.x, one.z); one.far = Math.hypot(one.x - anchor.at.x, one.z - anchor.at.z); one.lean = next() * 6.3; }
      }
      const gone = smooth(long - 1.6, long - 0.05, u);
      spots.forEach((one, n) => {
        // they open in a ring that runs out from the walker
        const open = smooth(0, 0.9, u - 0.2 - one.far * 0.022) * (1 - gone);
        const ring = Math.pow(0.5 + 0.5 * Math.sin(one.far * 0.19 - u * 4.6), 5);
        const size = one.size * open * (1 + ring * 0.22 + beat * 0.12);
        turn.setFromAxisAngle(up, one.lean + u * 0.3);
        flowers.setMatrixAt(n, at.compose(V(one.x, one.y, one.z), turn, V(size, size * (0.7 + open * 0.5), size)));
        stems.setMatrixAt(n, at);
        hearts.setMatrixAt(n, at.compose(V(one.x, one.y + 1.28 * size, one.z), turn, V(size, size, size)));
        flowers.setColorAt(n, colour.setHSL(one.hue, 0.9, 0.46 + ring * 0.26 + beat * 0.06));
      });
      for (const mesh of [flowers, stems, hearts]) mesh.instanceMatrix.needsUpdate = true;
      flowers.instanceColor.needsUpdate = true;
      for (let k = 0; k < 2600; k += 1) {
        const one = spots[(k * 7) % spots.length];
        const age = u - 2.4 - (k % 100) * 0.05 - one.far * 0.02;
        const lift = age < 0 ? -30 : age * (1.2 + (k % 13) * 0.22) + age * age * 0.55;
        seedList.set([one.x + Math.sin(age * 1.4 + k) * 0.8, one.y + 1.4 + lift, one.z + Math.cos(age * 1.1 + k) * 0.8], k * 3);
      }
      seeds.attributes.position.needsUpdate = true;
      stars.material.opacity = 1 - gone;
      return {glow: smooth(0, 2, u) * (1 - gone)};
    }};
}
