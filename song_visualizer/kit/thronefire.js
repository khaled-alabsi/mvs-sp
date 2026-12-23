// What lives in the throne hall: flames, shafts of light, dust, the storm of fire over a broken hall, the rich surroundings the gold mirrors, and
// the things that strike on the beat: bells, a battering ram, banners, braziers and candles.
import * as THREE from "three";
import {NOISE} from "./throne.js";

// Flames that stand upright and always face the camera. `count` of them; `set` places one: its foot, how wide and high, how hot.
export function buildFlames(count, {tint = [1, 1, 1]} = {}) {
  const shape = new THREE.PlaneGeometry(1, 1).translate(0, 0.42, 0);
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const form = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);       // wide, high, seed, shine
  shape.setAttribute("aSpot", spot);
  shape.setAttribute("aForm", form);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {clock: {value: 0}, tint: {value: new THREE.Color(...tint)}},
    vertexShader: `attribute vec3 aSpot; attribute vec4 aForm; uniform float clock; varying vec2 at; varying float seed, shine;
      void main() {
        at = uv; seed = aForm.z; shine = aForm.w;
        vec4 foot = modelViewMatrix * vec4(aSpot, 1.0);
        vec3 up = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
        vec3 right = normalize(cross(up, vec3(0.0, 0.0, 1.0)) + vec3(1e-5, 0.0, 0.0));
        float sway = sin(clock * 9.0 + aForm.z * 40.0 + position.y * 4.0) * 0.12 * max(position.y, 0.0);
        foot.xyz += right * (position.x + sway) * aForm.x + up * position.y * aForm.y;
        gl_Position = aForm.y > 0.001 ? projectionMatrix * foot : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform float clock; uniform vec3 tint; varying vec2 at; varying float seed, shine; ${NOISE}
      void main() {
        vec2 p = at - vec2(0.5, 0.12);
        float high = clamp((at.y - 0.08) / 0.88, 0.0, 1.0);
        float lick = thCloud(vec2(at.x * 3.0 + seed * 17.0, at.y * 3.2 - clock * 4.5)) - 0.5;
        float wide = 0.34 * pow(1.0 - high, 0.85) * smoothstep(-0.12, 0.14, p.y) + 0.02;
        float body = smoothstep(wide, wide * 0.25, abs(p.x + lick * 0.3 * high)) * smoothstep(1.0, 0.55, high + lick * 0.8) * smoothstep(0.0, 0.1, at.y);
        vec3 colour = mix(vec3(0.9, 0.11, 0.01), vec3(1.6, 0.85, 0.2), smoothstep(0.45, 1.0, body * (1.15 - high)));
        colour = mix(colour, vec3(0.1, 0.2, 0.9), smoothstep(0.14, 0.0, high) * 0.5);
        float halo = exp(-dot(p * vec2(2.2, 1.5), p * vec2(2.2, 1.5)) * 5.0) * 0.08;
        halo *= smoothstep(0.5, 0.3, abs(at.x - 0.5)) * smoothstep(0.0, 0.1, at.y) * smoothstep(1.0, 0.8, at.y);
        gl_FragColor = vec4((colour * body + vec3(1.0, 0.45, 0.1) * halo) * shine * tint, 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(shape, material, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  const still = new THREE.Matrix4();
  for (let index = 0; index < count; index += 1) mesh.setMatrixAt(index, still);
  mesh.set = (index, x, y, z, wide, high, shine = 1) => {
    spot.setXYZ(index, x, y, z);
    form.setXYZW(index, wide, high, (index * 0.6180339) % 1, shine);
  };
  mesh.finish = (t) => {
    spot.needsUpdate = true;
    form.needsUpdate = true;
    material.uniforms.clock.value = t;
  };

  return mesh;
}

// A whirlwind of embers round the crown: thousands of sparks that wind upwards in five arms, each arm swelling with its own band
export function buildVortex(count, random) {
  const list = new Float32Array(count * 3);       // the arm, how far up it, and how far off its middle
  for (let index = 0; index < count; index += 1) list.set([index % 5, random(), random()], index * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  const uniforms = {clock: {value: 0}, power: {value: 0}, beat: {value: 0}, levelList: {value: new Float32Array(5)}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float clock, power, beat, levelList[5]; varying vec3 colour;
      void main() {
        float share = fract(position.y + clock * (0.07 + position.z * 0.05));
        float off = fract(position.z * 17.31) - 0.5, off2 = fract(position.z * 53.77) - 0.5;
        float level = levelList[int(position.x + 0.5)];
        float angle = position.x * 1.2566 + share * 8.0 + clock * 1.5 + off * off * off * 3.0;
        float far = 13.0 + share * 17.0 + off2 * (2.0 + level * 7.0) + beat * 2.5;
        vec3 place = vec3(sin(angle) * far, share * 44.0 - 4.0 + off * 3.0, cos(angle) * far);
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        float fade = smoothstep(0.0, 0.1, share) * smoothstep(1.0, 0.75, share) * smoothstep(8.0, 22.0, -seen.z);
        colour = mix(vec3(1.2, 0.24, 0.015), vec3(2.4, 1.5, 0.45), pow(fract(position.z * 91.1), 3.0)) * fade * power * (0.4 + level * 1.2 + beat * 0.6);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((120.0 + fract(position.z * 29.0) * 260.0) / -seen.z, 1.5, 15.0);
      }`,
    fragmentShader: "varying vec3 colour; void main() { float soft = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(colour * soft, 1.0); }"});
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.show = (t, power, beat, readBand) => {
    uniforms.clock.value = t;
    uniforms.power.value = power;
    uniforms.beat.value = beat;
    for (let arm = 0; arm < 5; arm += 1) uniforms.levelList.value[arm] = readBand(arm / 4.5);
    points.visible = power > 0.01;
  };

  return points;
}

// Explosions with soft edges and depth: each is a cluster of thin clouds, one behind the other, whose fire turns to warm smoke. `eventList` holds
// {t, x, y, z, size, life, seed}, `cold` 0 to 1 for smoke, and `move` for a ball that flies and slows down.
export function buildBursts(eventList, {most = 90, clear = 11} = {}) {
  const LAYERS = 6;
  const shape = new THREE.PlaneGeometry(2, 2);
  const form = new THREE.InstancedBufferAttribute(new Float32Array(most * LAYERS * 3), 3);       // share of its life, seed, cold
  shape.setAttribute("aForm", form);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 aForm; varying vec3 form_; varying vec2 at; varying float high;
      void main() { form_ = aForm; at = position.xy; vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0); high = world.y; gl_Position = projectionMatrix * viewMatrix * world; }`,
    fragmentShader: `varying vec3 form_; varying vec2 at; varying float high; ${NOISE}
      void main() {
        float share = form_.x, seed = form_.y * 61.0, cold = form_.z;
        vec2 p = at * 2.1 + seed;
        vec2 bend = vec2(thCloud(p * 0.9 - share * 2.0), thCloud(p * 0.9 + 4.0 + share * 2.0)) - 0.5;
        float cloud = thCloud(p * 1.6 + bend * 2.6 - vec2(0.0, share * 2.5));
        float round_ = length(at + bend * 0.55);
        float thick = smoothstep(1.0, 0.1, round_) * smoothstep(0.3, 0.72, cloud + (0.6 - round_) * 0.45 - share * 0.22) * smoothstep(1.0, 0.7, length(at));
        float heat = clamp(thick * 1.1 + (cloud - 0.5) * 2.0 - share * 1.5 - cold * 2.0, 0.0, 1.0);
        vec3 fire = mix(vec3(0.5, 0.03, 0.0), vec3(1.5, 0.4, 0.015), smoothstep(0.1, 0.5, heat));
        fire = mix(fire, vec3(2.3, 1.4, 0.5), smoothstep(0.55, 1.0, heat));
        float fade = (1.0 - smoothstep(0.55, 1.0, share)) * smoothstep(0.0, 0.05, share + 0.02) * smoothstep(-0.5, 2.5, high);
        float cover = thick * mix(0.42, 0.55, cold) * fade;
        vec3 smoke = mix(vec3(0.035, 0.026, 0.026), vec3(0.16, 0.06, 0.025), clamp(0.5 - at.y * 0.8, 0.0, 1.0) * (1.0 - share)) * (0.4 + cloud);
        gl_FragColor = vec4(smoke * cover + fire * smoothstep(0.02, 0.4, heat) * thick * fade * 0.8, cover);
      }`});
  const mesh = new THREE.InstancedMesh(shape, material, most * LAYERS);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  const place = new THREE.Object3D();
  const chance = (number) => ((Math.sin(number * 127.1) * 43758.5453) % 1 + 1) % 1;
  mesh.show = (t, camera) => {
    const puffs = [];
    for (const event of eventList) {
      const age = t - event.t;
      if (age < 0 || age >= event.life) continue;
      const share = age / event.life;
      const grow = 0.3 + 0.9 * (1 - (1 - share) ** 3);
      const fly = event.move ? (1 - Math.exp(-1.6 * age)) / 1.6 : 0;
      for (let layer = 0; layer < LAYERS; layer += 1) {
        const [a, b, c, d] = [1, 2, 3, 4].map((turn) => chance(event.seed * 17.3 + layer * 3.1 + turn));
        const out = event.size * grow * (layer ? 0.75 : 0);
        const spot = new THREE.Vector3(event.x + (event.move?.[0] ?? 0) * fly + (a - 0.5) * out * 1.5, event.y + (event.move?.[1] ?? 0) * fly + (b - 0.3) * out + share * event.size * 0.6,
                                       event.z + (event.move?.[2] ?? 0) * fly + (c - 0.5) * out * 1.5);
        const far = spot.distanceTo(camera.position);
        if (far < clear) continue;
        puffs.push({spot, far, share: Math.min(1, share * (0.85 + d * 0.3)), seed: d, cold: event.cold ?? 0, size: event.size * grow * (0.65 + a * 0.55), roll: b * 6.28 + share * (c - 0.5) * 2});
      }
    }
    puffs.sort((one, two) => two.far - one.far);
    const shown = puffs.slice(-most * LAYERS);
    for (let index = 0; index < most * LAYERS; index += 1) {
      const puff = shown[index];
      if (puff) {
        place.position.copy(puff.spot);
        place.quaternion.copy(camera.quaternion);
        place.rotateZ(puff.roll);
        place.scale.setScalar(puff.size);
        form.setXYZ(index, puff.share, puff.seed, puff.cold);
      } else place.scale.setScalar(0.0001);
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    form.needsUpdate = true;
  };

  return mesh;
}

// Jets of flame that shoot out of the lake on a beat and fall back. `list` holds {t, x, z, power}
export function buildJets(list) {
  const SLOTS = 14;
  const flames = buildFlames(SLOTS * 4);
  flames.show = (t) => {
    const live = list.filter((jet) => t >= jet.t && t < jet.t + 0.9).slice(-SLOTS);
    for (let slot = 0; slot < SLOTS; slot += 1) {
      const jet = live[slot];
      const age = jet ? t - jet.t : 0;
      const up = jet ? Math.min(1, age / 0.1) * Math.exp(-Math.max(0, age - 0.18) * 4.5) : 0;
      for (let part = 0; part < 4; part += 1) {
        const [dx, wide, high] = [[0, 1.5, 15], [-0.7, 2.6, 8], [0.8, 2.2, 10], [0.1, 3.8, 4]][part];
        flames.set(slot * 4 + part, (jet?.x ?? 0) + dx, -0.5, jet?.z ?? 0, up > 0.01 ? wide * (0.7 + (jet.power * 0.4)) : 0, up > 0.01 ? high * up * (0.6 + jet.power * 0.6) : 0, up * (part ? 0.55 : 0.9));
      }
    }
    flames.finish(t);
  };

  return flames;
}

// Candles: stands of wax along the nave, each stand with a band of its own
export function buildCandles(random) {
  const standList = [];
  for (const side of [-1, 1]) for (let number = 0; number < 13; number += 1) standList.push({x: side * (12.6 + (number % 2) * 1.2), z: 38 - number * 9 + (side > 0 ? 2 : 0), index: number});
  const each = 7;
  const count = standList.length * each;
  const group = new THREE.Group();
  const wax = new THREE.MeshStandardMaterial({color: 0xd8c8a8, roughness: 0.55, emissive: 0x3a1c08});
  const iron = new THREE.MeshStandardMaterial({color: 0x4a3a28, metalness: 0.9, roughness: 0.35});
  const sticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.2, 1, 10).translate(0, 0.5, 0), wax, count);
  const cups = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.16, 0.22, 12), iron, count);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.16, 1, 8).translate(0, 0.5, 0), iron, count);
  const feet = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 1.2, 0.6, 6), iron, standList.length);
  const flames = buildFlames(count);
  const place = new THREE.Object3D();
  const list = [];
  standList.forEach((stand, number) => {
    place.scale.set(1, 1, 1);
    place.position.set(stand.x, 0.3, stand.z);
    place.updateMatrix();
    feet.setMatrixAt(number, place.matrix);
    for (let one = 0; one < each; one += 1) {
      const index = number * each + one;
      const angle = (one / 6) * Math.PI * 2;
      const [x, z] = one === 6 ? [stand.x, stand.z] : [stand.x + Math.cos(angle) * 1.05, stand.z + Math.sin(angle) * 1.05];
      const top = one === 6 ? 3.9 : 3 + (one % 2) * 0.25;
      const high = 0.5 + random() * 0.9;
      place.position.set(x, 0, z);
      place.scale.set(1, top, 1);
      place.updateMatrix();
      stems.setMatrixAt(index, place.matrix);
      place.position.set(x, top, z);
      place.scale.set(1, 1, 1);
      place.updateMatrix();
      cups.setMatrixAt(index, place.matrix);
      place.scale.set(1, high, 1);
      place.updateMatrix();
      sticks.setMatrixAt(index, place.matrix);
      list.push({x, y: top + high, z, share: ((stand.index * 5) % 13) / 13 * 0.9, jitter: random()});
    }
  });
  const meshList = [sticks, cups, stems, feet];
  for (const mesh of meshList) {
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
  }
  group.add(flames);
  const standing = meshList.map((mesh) => mesh.instanceMatrix.array.slice());
  const gone = new THREE.Matrix4().makeScale(0, 0, 0);
  let clearedNow = 0;
  const clearRound = (radius) => {
    if (radius === clearedNow) return;
    clearedNow = radius;
    meshList.forEach((mesh, number) => {
      mesh.instanceMatrix.array.set(standing[number]);
      standList.forEach((stand, place) => {
        if (Math.hypot(stand.x, stand.z) >= radius) return;
        if (mesh === feet) mesh.setMatrixAt(place, gone);
        else for (let one = 0; one < each; one += 1) mesh.setMatrixAt(place * each + one, gone);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  };

  return {group,
    // `cleared`: the stands within so far of the middle are gone; `tall`: flames grow for a far view; `duck`: a blow presses them down, 0 to 1
    show(t, readBand, beat, wind, cleared = 0, tall = 1, duck = 0) {
      clearRound(cleared);
      list.forEach((candle, index) => {
        const level = readBand(candle.share);
        const high = Math.hypot(candle.x, candle.z) < cleared ? 0 : (0.55 + level ** 1.6 * 3.4 + beat * 0.55) * tall * (1 - duck * 0.75);
        flames.set(index, candle.x, candle.y, candle.z, 0.7 + level * 0.45, high * (0.85 + candle.jitter * 0.3), (0.55 + level * 0.6 + beat * 0.3) * (1 - wind * 0.45));
      });
      flames.finish(t);
    },
  };
}

// Shafts of light from the windows down into the nave: thin sheets with streaks of dust, fading where one looks along them
export function buildShafts(windowList) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {clock: {value: 0}, shine: {value: 1}},
    vertexShader: `attribute vec3 aColour; attribute float aSeed; varying vec2 at; varying vec3 colour, seen, turned; varying float seed;
      void main() { at = uv; colour = aColour; seed = aSeed; vec4 place = modelViewMatrix * vec4(position, 1.0); seen = place.xyz; turned = normalMatrix * normal; gl_Position = projectionMatrix * place; }`,
    fragmentShader: `uniform float clock, shine; varying vec2 at; varying vec3 colour, seen, turned; varying float seed; ${NOISE}
      void main() {
        float side = smoothstep(0.0, 0.3, at.x) * smoothstep(1.0, 0.7, at.x);
        float run = smoothstep(0.0, 0.12, at.y) * pow(clamp(at.y, 0.0, 1.0), 1.2);
        float streak = 0.35 + thSoft(vec2(at.x * 9.0 + seed * 31.0 + sin(clock * 0.21 + seed) * 0.8, clock * 0.25)) * 0.8 + thSoft(vec2(at.x * 27.0 - clock * 0.3, at.y * 3.0)) * 0.25;
        float facing = abs(dot(normalize(turned), normalize(-seen)));
        float near_ = smoothstep(6.0, 26.0, length(seen));
        gl_FragColor = vec4(colour * side * run * streak * smoothstep(0.05, 0.5, facing) * near_ * shine, 1.0);
      }`});
  const spots = [];
  const uvs = [];
  const colours = [];
  const seeds = [];
  const index = [];
  windowList.forEach(({side, z}, number) => {
    const colour = [[0.055, 0.085, 0.2], [0.14, 0.05, 0.16], [0.2, 0.13, 0.05]][(number + (side > 0 ? 1 : 0)) % 3];
    for (const tilt of [-1, 1]) {
      const base = spots.length / 3;
      const top = [[side * 30, 31, z - 3 * tilt * 0.4], [side * 30, 31, z + 3 * tilt * 0.4 + 0.1]];
      const foot = [[side * 6, 0, z + 11 - 5], [side * 6, 0, z + 11 + 5]];
      if (tilt > 0) {
        top.splice(0, 2, [side * 30, 34, z], [side * 30, 19, z]);
        foot.splice(0, 2, [side * 2, 0, z + 11], [side * 15, 0, z + 11]);
      }
      spots.push(...top[0], ...top[1], ...foot[0], ...foot[1]);
      uvs.push(0, 1, 1, 1, 0, 0, 1, 0);
      for (let corner = 0; corner < 4; corner += 1) {
        colours.push(...colour);
        seeds.push(number * 0.37 + tilt);
      }
      index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("aColour", new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.show = (t, shine) => {
    material.uniforms.clock.value = t;
    material.uniforms.shine.value = shine;
    mesh.visible = shine > 0.01;
  };

  return mesh;
}

// Dust, or embers, drifting through the hall
export function buildMotes(count, random) {
  const list = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) list.set([(random() - 0.5) * 56, random() * 42, 46 - random() * 120], index * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {way: {value: 0}, ember: {value: 0}, shine: {value: 1}},
    vertexShader: `uniform float way, ember; varying float twinkle;
      void main() {
        float seed = fract(position.x * 7.31 + position.z * 3.17);
        vec3 place = position;
        place.y = mod(position.y + way * mix(0.35, 6.0, ember) * (0.4 + seed), 42.0);
        place.x += sin(way * 0.4 + seed * 30.0) * (1.5 + ember * 3.0);
        place.z += cos(way * 0.3 + seed * 50.0) * 1.5;
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        twinkle = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(way * 2.0 + seed * 90.0), 2.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((60.0 + ember * 100.0) * (0.4 + seed) / -seen.z, 1.0, 9.0);
      }`,
    fragmentShader: `uniform float ember, shine; varying float twinkle;
      void main() {
        float soft = smoothstep(1.0, 0.1, length(gl_PointCoord - 0.5) * 2.0);
        gl_FragColor = vec4(mix(vec3(0.42, 0.34, 0.25), vec3(3.0, 0.9, 0.12), ember) * soft * twinkle * shine, 1.0);
      }`});
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.show = (way, ember, shine) => {
    material.uniforms.way.value = way;
    material.uniforms.ember.value = ember;
    material.uniforms.shine.value = shine;
  };

  return points;
}

// The sky outside: night while the hall stands, a turning storm of fire when it is broken open
export function buildStormSky() {
  const uniforms = {clock: {value: 0}, storm: {value: 0}, bolt: {value: 0}, boltAt: {value: 0}, cold: {value: 0}, dark: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(420, 64, 40), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float clock, storm, bolt, boltAt, cold, dark; varying vec3 way; ${NOISE}
      void main() {
        vec3 to = normalize(way);
        float high = to.y;
        // night: deep blue, stars
        vec3 night = mix(vec3(0.035, 0.035, 0.085), vec3(0.006, 0.006, 0.018), smoothstep(0.0, 0.8, high));
        vec2 star = vec2(atan(to.x, to.z) * 90.0, high * 140.0);
        night += step(0.992, thChance(floor(star))) * smoothstep(0.35, 0.0, length(fract(star) - 0.5)) * 0.8 * step(0.05, high);
        // storm: clouds wound round the top of the sky
        float round_ = length(to.xz) / (max(high, -0.2) + 0.55);
        float turn = atan(to.x, to.z) + round_ * 1.7 - clock * 0.55;
        vec2 p = vec2(cos(turn), sin(turn)) * round_ * 2.6;
        float cloud = thCloud(p + thCloud(p * 1.7 - clock * 0.4) * 1.6);
        float deep = thCloud(p * 2.3 + clock * 0.3 + cloud * 2.0);
        vec3 fire = mix(vec3(0.028, 0.008, 0.012), vec3(0.42, 0.045, 0.012), smoothstep(0.35, 0.62, cloud));
        fire = mix(fire, vec3(1.5, 0.42, 0.04), smoothstep(0.56, 0.78, cloud * 0.6 + deep * 0.5));
        fire += vec3(2.2, 1.3, 0.35) * pow(smoothstep(0.6, 0.85, deep), 3.0) * 0.5;
        fire = mix(fire, fire * 0.25 + vec3(0.02, 0.005, 0.01), smoothstep(0.55, 0.3, deep) * 0.7);
        fire += vec3(1.3, 0.35, 0.05) * exp(-max(high, 0.0) * 7.0) * 0.5;
        fire += vec3(1.8, 0.95, 0.4) * exp(-round_ * 4.0) * 0.6;
        fire *= 0.5 + 0.35 * smoothstep(0.55, 0.0, high);        // dark enough that the crown stands out before it
        // the cold storm: violet and deep blue clouds with pale rims
        vec3 ice = mix(vec3(0.004, 0.006, 0.022), vec3(0.035, 0.03, 0.13), smoothstep(0.34, 0.66, cloud));
        ice = mix(ice, vec3(0.13, 0.11, 0.36), smoothstep(0.55, 0.8, cloud * 0.55 + deep * 0.55));
        ice += vec3(0.2, 0.3, 0.6) * pow(smoothstep(0.62, 0.86, deep), 3.0) * 0.6 + vec3(0.1, 0.05, 0.22) * exp(-max(high, 0.0) * 6.0);
        fire = mix(fire, ice, cold);
        // the dark before the crown breaks: only embers of red in black clouds
        fire = mix(fire, vec3(0.008, 0.003, 0.008) + vec3(0.2, 0.012, 0.02) * pow(smoothstep(0.45, 0.8, cloud), 2.0), dark);
        // lightning
        float angle = atan(to.x, to.z) - boltAt + (thSoft(vec2(high * 13.0, boltAt * 7.0)) - 0.5) * 0.45 + (thSoft(vec2(high * 55.0, boltAt)) - 0.5) * 0.1;
        angle = atan(sin(angle), cos(angle));
        fire += vec3(1.0, 0.85, 1.3) * bolt * (exp(-abs(angle) * 160.0) * 3.0 + exp(-abs(angle) * 9.0) * 0.35) * smoothstep(-0.05, 0.1, high) + vec3(0.4, 0.25, 0.5) * bolt * cloud * 0.5;
        gl_FragColor = vec4(mix(night, fire, storm), 1.0);
      }`}));
  mesh.renderOrder = -3;

  return {mesh, uniforms};
}

// What the gold mirrors: a studio of long soft lamps, coloured windows and many small flames round it, made into an environment
export function buildGoldSurroundings(renderer, random, kind) {
  const scene = new THREE.Scene();
  const fiery = kind === "fire";
  const isLake = kind === "lake";                  // round a fallen crown: cool windows to one side, the lake's glow only from below
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: {fiery: {value: fiery ? 1 : 0}},
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float fiery; varying vec3 way; ${NOISE}
      void main() {
        vec3 to = normalize(way);
        float high = to.y;
        vec3 calm = mix(vec3(0.11, 0.055, 0.035), vec3(0.035, 0.04, 0.1), smoothstep(-0.5, 0.4, high));
        calm += vec3(0.5, 0.26, 0.1) * exp(-abs(high + 0.15) * 7.0) * 0.45;
        vec2 p = vec2(atan(to.x, to.z) * 3.0, high * 5.0);
        float cloud = thCloud(p + thCloud(p * 1.6) * 2.0);
        // fire in patches between much darkness, so the gold keeps dark and bright
        vec3 wild = mix(vec3(0.035, 0.012, 0.012), vec3(1.1, 0.3, 0.02), smoothstep(0.52, 0.72, cloud)) + vec3(2.5, 1.8, 0.7) * pow(smoothstep(0.66, 0.86, cloud), 2.0);
        wild += vec3(0.9, 0.62, 0.25) * exp(-abs(high - 0.45) * 9.0);
        vec3 colour = mix(calm * (0.7 + thCloud(p * 2.0) * 0.6), wild, fiery);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  if (isLake) {
    dome.material = new THREE.ShaderMaterial({side: THREE.BackSide, vertexShader: dome.material.vertexShader,
      fragmentShader: `varying vec3 way; void main() {
        float high = normalize(way).y;
        vec3 colour = mix(vec3(0.05, 0.05, 0.065), vec3(0.03, 0.035, 0.07), smoothstep(0.0, 0.8, high));
        colour = mix(colour, vec3(0.75, 0.3, 0.05), smoothstep(-0.3, -0.75, high));
        gl_FragColor = vec4(colour, 1.0);
      }`});
  }
  scene.add(dome);
  const lamp =(colour, power, wide, high, turn, up) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide}));
    mesh.position.set(Math.sin(turn) * Math.cos(up) * 80, Math.sin(up) * 80, Math.cos(turn) * Math.cos(up) * 80);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  if (isLake) {
    for (const [turn, up, high] of [[-1.9, 0.2, 55], [-1.35, 0.25, 60], [-0.8, 0.18, 45]]) lamp(0xb4c8ff, 4.6, 9, high, turn, up);
    lamp(0xf2f4ff, 3.6, 70, 14, 0.2, 0.95);
    lamp(0xfff0dc, 2.2, 8, 40, 0.9, 0.15);
    lamp(0x8a9cff, 1.2, 8, 40, 2.6, 0.1);
  } else {
    lamp(0xffe3b0, 4.2, 70, 12, 0.5, 0.75);
    lamp(0xffd090, 3.2, 14, 60, -0.9, 0.12);
    lamp(0x6f8cff, 2.6, 10, 55, 1.9, 0.2);
    lamp(0xff5a80, 1.4, 9, 40, -2.4, 0.15);
    lamp(0xfff2d8, 2.5, 6, 45, 2.9, 0.05);
    lamp(0xffb060, 1.8, 50, 8, 3.6, -0.4);
    lamp(0xb8c8ff, 1.4, 80, 10, -0.2, 1.25);
    for (let index = 0; index < 90; index += 1) lamp(fiery ? 0xffb050 : 0xffa040, 5 + random() * 8, 1.4, 2.4 + random() * 3, random() * Math.PI * 2, -0.3 + random() * 0.4);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const map = generator.fromScene(scene, 0, 0.5, 200).texture;
  generator.dispose();

  return map;
}

// Bronze bells that swing between the pillars, each pushed by the beat
export function buildBells(bronze) {
  const profile = [[0.05, 5], [0.9, 4.9], [1.35, 4.4], [1.55, 3.2], [1.75, 2], [2.15, 0.9], [2.75, 0.15], [2.95, 0], [2.7, -0.1], [2.3, 0.2]].map(([x, y]) => new THREE.Vector2(x, y - 5));
  const shape = new THREE.LatheGeometry(profile, 64);
  const group = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({color: 0x2a2420, metalness: 0.9, roughness: 0.45});
  const list = [[-14.5, -9, 27], [14.5, -9, 27], [-14.5, -27, 29], [14.5, -27, 29], [-14.5, 9, 30], [14.5, 9, 30]].map(([x, z, y], number) => {
    const bell = new THREE.Group();
    const body = new THREE.Mesh(shape, bronze);
    body.material.side = THREE.DoubleSide;
    body.position.y = -6;
    bell.add(body);
    for (const [wide, y2] of [[1.75, -3], [2.62, -4.75], [1.3, -0.9]]) bell.add(new THREE.Mesh(new THREE.TorusGeometry(wide, 0.13, 10, 48).rotateX(Math.PI / 2).translate(0, y2 - 6, 0), bronze));
    bell.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 6, 10).translate(0, -3, 0), iron));
    bell.add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 1.1).translate(0, -6, 0), iron));
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12).translate(0, -10.6, 0), iron);
    bell.add(clapper);
    bell.position.set(x, y + 6, z);
    bell.traverse((part) => { part.castShadow = true; });
    group.add(bell);
    return {bell, clapper, phase: number};
  });

  return {group,
    show(beatNumber, share, power) {
      for (const {bell, clapper, phase} of list) {
        const way = (beatNumber + phase) % 2 ? 1 : -1;
        const swing = Math.cos(share * Math.PI) * way * (0.25 + power * 0.32);
        bell.rotation.z = swing;
        clapper.position.x = -swing * 2.4;
      }
    },
  };
}

// A great ram on chains before the gate: a trunk with an iron ram's head, drawn back between the beats and driven in on each
// A felled tree: ridged bark with deep furrows, and pale wounds where it has struck and splintered
function buildBarkLog() {
  const log = new THREE.CylinderGeometry(1.7, 1.85, 18, 180, 60).rotateX(Math.PI / 2);
  const spots = log.attributes.position;
  const shades = [];
  const ripple = (a, b) => Math.sin(a * 17 + Math.sin(b * 1.9) * 2.3) * 0.6 + Math.sin(a * 31 + Math.sin(b * 4.3 + a * 3) * 1.7) * 0.4;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const around = Math.atan2(y, x);
    const ridge = 1 - Math.abs(ripple(around, z));
    const wound = Math.max(0, Math.sin(around * 3 + z * 0.9 + 1) * Math.sin(z * 2.1 - around * 2) - 0.55) * 2.4;
    const swell = 1 + (ridge - 0.5) * 0.11 - wound * 0.08;
    spots.setXYZ(index, x * swell, y * swell, z);
    const bark = 0.004 + ridge ** 3 * 0.035;
    shades.push(bark + wound * 0.2, bark * 0.55 + wound * 0.1, bark * 0.35 + wound * 0.035);
  }
  log.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  log.computeVertexNormals();

  return new THREE.Mesh(log, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.95}));
}

export function buildRam(wood, iron) {
  const group = new THREE.Group();
  const trunk = new THREE.Group();
  trunk.add(buildBarkLog());
  for (const z of [-8.4, -4, 2, 7]) {
    // a broad band between two beads, studded with rivets
    trunk.add(new THREE.Mesh(new THREE.CylinderGeometry(2.02, 2.02, 0.95, 40, 1, true).rotateX(Math.PI / 2).translate(0, 0, z), iron));
    for (const edge of [-0.48, 0.48]) trunk.add(new THREE.Mesh(new THREE.TorusGeometry(2.03, 0.13, 8, 40).translate(0, 0, z + edge), iron));
    for (let number = 0; number < 14; number += 1) {
      const angle = (number / 14) * Math.PI * 2;
      trunk.add(new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6).translate(Math.cos(angle) * 2.06, Math.sin(angle) * 2.06, z), iron));
    }
  }
  trunk.add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.15, 3.4, 8).rotateX(Math.PI / 2).translate(0, 0, -10.4), iron));
  for (const side of [-1, 1]) {
    const horn = new THREE.CatmullRomCurve3([[1.3, 1, -10], [2.9, 3, -9], [4.3, 1.2, -8.6], [3.6, -1.1, -9.8], [2.5, -0.2, -11.4], [3.2, 1, -12.2]].map(([x, y, z]) => new THREE.Vector3(x * side, y, z)));
    trunk.add(new THREE.Mesh(new THREE.TubeGeometry(horn, 48, 0.46, 12), iron));
    for (const at of [0.12, 0.27, 0.42, 0.57]) {                // the ridges of the horn
      const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.11, 8, 24), iron);
      ridge.position.copy(horn.getPointAt(at));
      ridge.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), horn.getTangentAt(at));
      trunk.add(ridge);
    }
  }
  // the front: a faceted iron point, in a collar of spikes
  trunk.add(new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.2, 4).rotateX(-Math.PI / 2).translate(0, 0, -13.1), iron));
  trunk.add(new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.2, 10, 40).translate(0, 0, -12.1), iron));
  for (let number = 0; number < 12; number += 1) {
    const angle = (number / 12) * Math.PI * 2;
    trunk.add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 8).rotateX(-Math.PI / 2).translate(Math.cos(angle) * 1.45, Math.sin(angle) * 1.45, -12.4), iron));
  }
  trunk.traverse((part) => { part.castShadow = true; });
  group.add(trunk);
  const chainShape = new THREE.CylinderGeometry(0.2, 0.2, 1, 8).translate(0, 0.5, 0);
  const ropes = [[-1, -5], [1, -5], [-1, 5], [1, 5]].map(([side, z]) => {
    const rope = new THREE.Mesh(chainShape, iron);
    group.add(rope);
    return {rope, side, z};
  });
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();

  return {group,
    // `strike` 1 at the moment the head meets the gate, 0 drawn fully back
    show(strike) {
      trunk.position.set(0, 8.5 + (1 - strike) * 1.7, -50 - strike * 12);
      for (const {rope, side, z} of ropes) {
        from.set(side * 1.6, trunk.position.y + 1.2, trunk.position.z + z);
        to.set(side * 9, 38, -56 + z);
        rope.position.copy(from);
        rope.scale.set(1, from.distanceTo(to), 1);
        rope.quaternion.setFromUnitVectors(rope.up, to.sub(from).normalize());
      }
    },
  };
}

// Torn banners of dark red with a gold border, hanging from the arches and waving
export function buildBanners() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 256, height: 768});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#4a0712";
  pen.fillRect(0, 0, 256, 768);
  for (let x = 0; x < 256; x += 6) {
    pen.fillStyle = x % 12 ? "rgba(0,0,0,0.18)" : "rgba(255,120,90,0.06)";
    pen.fillRect(x, 0, 3, 768);
  }
  pen.strokeStyle = "#b8862c";
  pen.lineWidth = 10;
  pen.strokeRect(18, 12, 220, 700);
  pen.lineWidth = 3;
  pen.strokeRect(32, 26, 192, 672);
  // a small crown of thorny iron, woven into the cloth: the name stands on the crown alone
  pen.fillStyle = "#c89434";
  pen.beginPath();
  [[58, 300], [62, 200], [92, 252], [128, 160], [164, 252], [194, 200], [198, 300]].forEach(([x, y], index) => pen[index ? "lineTo" : "moveTo"](x, y));
  pen.fill();
  pen.fillRect(58, 312, 140, 18);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const clock = {value: 0};
  const gust = {value: 0};
  const material = new THREE.MeshStandardMaterial({map, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.5});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.uniforms.gust = gust;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float clock, gust;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float hang = 1.0 - uv.y;
        float wave = sin(uv.y * 9.0 - clock * 4.0 + uv.x * 3.0 + modelMatrix[3].z) * 0.6 + sin(uv.y * 17.0 - clock * 7.0 + uv.x * 8.0) * 0.2;
        transformed.z += wave * hang * (0.5 + gust * 1.6);`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      // torn at the foot
      float tear = 0.06 + 0.11 * abs(fract(vMapUv.x * 3.5 + 0.2) - 0.5) + 0.05 * fract(sin(floor(vMapUv.x * 23.0)) * 91.7);
      if (vMapUv.y < tear) diffuseColor.a = 0.0;`);
  };
  const shape = new THREE.PlaneGeometry(6.4, 19, 20, 60);
  const group = new THREE.Group();
  for (const side of [-1, 1]) for (const z of [9, -9, -27, -45]) {
    const banner = new THREE.Mesh(shape, material);
    banner.position.set(side * 15.2, 24.5, z + 0.5);
    banner.rotation.y = -side * 0.22;
    banner.castShadow = true;
    group.add(banner);
  }

  return {group,
    show(t, power) {
      clock.value = t;
      gust.value = power;
    },
  };
}

// Iron bowls on the floor at the foot of the pillars, whose fire bursts up on the drum
export function buildBraziers(iron) {
  const group = new THREE.Group();
  const bowl = new THREE.LatheGeometry([[0.1, 0], [1.3, 0.2], [1.8, 0.9], [2, 1.35], [1.75, 1.35], [1.4, 0.7], [0.1, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
  const spots = [];
  for (const side of [-1, 1]) for (const z of [18, 0, -18, -36, -54]) spots.push({x: side * 14.6, y: 3.6, z: z + 4});
  for (const {x, y, z} of spots) {
    const mesh = new THREE.Mesh(bowl, iron);
    mesh.position.set(x, y - 1.2, z);
    mesh.castShadow = true;
    group.add(mesh);
    for (let leg = 0; leg < 3; leg += 1) {
      const angle = (leg / 3) * Math.PI * 2;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 3, 8), iron);
      rod.position.set(x + Math.cos(angle) * 0.7, 1.25, z + Math.sin(angle) * 0.7);
      rod.rotation.set(Math.sin(angle) * 0.25, 0, -Math.cos(angle) * 0.25);
      group.add(rod);
    }
  }
  const flames = buildFlames(spots.length * 4);
  group.add(flames);

  return {group, spots,
    // `burst` 0 to 1: how high the fire shoots now
    show(t, readBand, burst) {
      spots.forEach(({x, y, z}, number) => {
        const level = readBand(((number * 3) % 10) / 10);
        for (let part = 0; part < 4; part += 1) {
          const off = part ? [Math.cos(part * 2.1), Math.sin(part * 2.1)] : [0, 0];
          flames.set(number * 4 + part, x + off[0] * 0.8, y - 0.2, z + off[1] * 0.8, 1.8 + burst * 1.2, (part ? 2 : 3) + level * 2.5 + burst * (part ? 4 : 9), part ? 0.4 + burst * 0.3 : 0.7 + burst * 0.4);
        }
      });
      flames.finish(t);
    },
  };
}
