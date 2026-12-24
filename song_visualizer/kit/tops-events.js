// The three extreme events of `tops`: the tower of tops, the drill through the world, and the galaxy the tops fling into the sky.
// Each is a set-up of its own, posed by `draw(ctx)` from the seconds since it began, and says where the camera stands.
import * as THREE from "three";
import {buildGlow, buildPoints, mesh, NOISE_GLSL, TAU} from "./tops-common.js";
import {buildCurlGeometry, buildCurls} from "./tops-lands.js";
import {buildBodyGeometry, buildSkinMaterial, buildTop, radiusAt, TOP_KINDS, topSize} from "./tops-top.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

const hue = (share, light = 0.55, deep = 0.85) => new THREE.Color().setHSL(((share % 1) + 1) % 1, deep, light);

// ---- the tower ----

const LEVELS = 150, AROUND = 6;

export function buildTower(tops) {
  const group = new THREE.Group();
  const random = buildRandom(71);
  // the floors: seven kinds in turn, the glass one stood for by the pearl one; floor against floor, so each kind has two skins
  const kindList = ["broad", "walnut", "tin", "pearl", "slim", "walnut", "tin"];
  const setList = new Map();
  const skinOf = (kind, way) => {
    const key = `${kind}:${way}`;
    if (setList.has(key)) return setList.get(key);
    const source = tops[kind].skin;
    const material = buildSkinMaterial(source.map, source.roughnessMap, {engraved: [source.uniforms.uEngraved.value.x, source.uniforms.uEngraved.value.y]});
    const instanced = new THREE.InstancedMesh(buildBodyGeometry(kind, {sides: 40, fine: 3}), material, LEVELS * 2);
    instanced.frustumCulled = false;
    group.add(instanced);
    const set = {instanced, material, kind, way, count: 0};
    setList.set(key, set);
    return set;
  };
  let height = 0;
  const floorList = Array.from({length: LEVELS}, (_, number) => {
    const kind = kindList[number % kindList.length];
    const size = topSize(kind);
    const wide = number === 0 ? 6.5 : 4.6 + 1.4 * random() - (number / LEVELS) * 2.0;
    const scale = wide / size.radius;
    const floor = {kind, scale, foot: height, high: size.height * scale, set: skinOf(kind, number % 2 ? -1 : 1), turned: Math.floor(number / 7) % 2 === 1 && number % 7 !== 0};
    height += floor.high * 0.56;
    return floor;
  });
  const crown = buildTop("tiny");
  crown.scale.setScalar(2.6);
  // where the tiny one stands: on the crown of the last floor
  const peak = floorList.at(-1).foot + floorList.at(-1).high * 0.95;
  group.add(crown);
  const cloudList = Array.from({length: 90}, (_, number) => {
    const cloud = buildGlow(number % 3 ? 0xffe0c8 : 0xc8d0ff, 1, 0.75);
    cloud.material.blending = THREE.NormalBlending;
    const angle = random() * TAU, far = 22 + random() * 55, high = 45 + random() * height;
    cloud.position.set(Math.sin(angle) * far, high, Math.cos(angle) * far);
    cloud.scale.set(18 + random() * 30, 5 + random() * 8, 1);
    group.add(cloud);
    return cloud;
  });
  const ribbons = buildPoints(1400);
  group.add(ribbons);
  const dummy = new THREE.Object3D();

  return {group, height,
    draw({age, long, t, beat, now, camera, isTall}) {
      const climbing = Math.min(2.4, long * 0.2);
      const shown = age < climbing ? 1 + (age / climbing) * 6 : age < climbing + 1.3 ? 7 + ((age - climbing) / 1.3) * 9 : 16 + Math.pow(clamp((age - climbing - 1.3) / 3.2), 1.6) * (LEVELS - 16);
      // the whole tower bends like a whip in the bass line
      const force = smooth(climbing, climbing + 3, age) * (5 + 9 * now.bass + 5 * now.kick);
      const bend = (high) => {
        const share = high / height;
        const wave = force * Math.min(1, high / 30) * 0.34;                   // the short wave that runs up it
        return [Math.sin(t * 3.1 - high * 0.045) * force * Math.pow(share + 0.06, 0.8) + Math.sin(t * 5.2 - high * 0.12) * wave + Math.sin(t * 7.0 - high * 0.2) * beat.hit * 0.5,
          Math.cos(t * 2.3 - high * 0.033) * force * 0.55 * Math.pow(share + 0.06, 0.8) + Math.cos(t * 4.1 - high * 0.09) * wave * 0.6];
      };
      for (const set of setList.values()) set.count = 0;
      floorList.forEach((floor, number) => {
        const born = clamp(shown - number);
        if (born <= 0) return;
        const [x, z] = bend(floor.foot), [nextX, nextZ] = bend(floor.foot + floor.high);
        // a new floor jumps on from the side in an arc
        const away = number < 8 && number > 0 ? 1 - smooth(0, 1, born) : 0;
        const around = number * 2.4;
        dummy.position.set(x + Math.sin(around) * away * 11, floor.foot + Math.sin(away * Math.PI) * 6 + away * away * -floor.foot, z + Math.cos(around) * away * 11);
        dummy.rotation.set((nextZ - z) / floor.high, 0, -(nextX - x) / floor.high);
        const swell = number < 8 ? 1 : 0.4 + 0.6 * born;
        dummy.scale.set(floor.scale * swell * (1 + beat.hit * 0.07 * (number % 2)), floor.scale * swell, floor.scale * swell * (1 + beat.hit * 0.07 * (number % 2)));
        if (floor.turned) {
          dummy.rotation.x += Math.PI;
          dummy.position.y += floor.high;
        }
        dummy.updateMatrix();
        floor.set.instanced.setMatrixAt(floor.set.count, dummy.matrix);
        floor.set.count += 1;
        // once the hundreds come, a wreath of small ones turns round every third floor, against the floor beside it
        const wreathed = smooth(2.3, 3.0, age);
        if (wreathed <= 0 || number < 1 || (number % 2 === 0 && number > 16)) return;
        const way = floor.set.way;
        for (let k = 0; k < AROUND; k += 1) {
          const at = k / AROUND * TAU + way * t * 1.6 + number;
          const out = 9.4 - (number / LEVELS) * 3 + beat.hit * 1.2;
          const small = floor.scale * 0.52 * born * wreathed;
          dummy.position.set(x + Math.sin(at) * out, floor.foot, z + Math.cos(at) * out);
          dummy.rotation.set(Math.cos(at) * 0.35, 0, -Math.sin(at) * 0.35);
          dummy.scale.setScalar(small);
          dummy.updateMatrix();
          if (floor.set.count < LEVELS * 2) floor.set.instanced.setMatrixAt(floor.set.count++, dummy.matrix);
        }
      });
      for (const set of setList.values()) {
        set.instanced.count = set.count;
        set.instanced.instanceMatrix.needsUpdate = true;
        set.material.uniforms.uShift.value = (t * 0.7 * set.way) % 1;
        set.material.uniforms.uBandShift.value = -set.way * (beat.number * 0.013 + Math.min(0.5, beat.share) * 0.05);
        set.material.uniforms.uBlur.value = set.kind === "walnut" ? 0.24 : 0.07;    // the name stays unread here
        set.material.uniforms.uGlowShare.value = 0.18 + beat.hit * 0.8;
        set.material.uniforms.uTime.value = t;
      }
      const topHigh = floorList[Math.min(LEVELS - 1, Math.max(0, Math.floor(shown) - 1))];
      const reached = topHigh.foot + topHigh.high;
      crown.visible = age > climbing + 3.6;
      const [crownX, crownZ] = bend(floorList.at(-1).foot);
      crown.position.set(crownX, peak, crownZ);
      crown.rotation.set(Math.sin(t * 5) * 0.08, 0, Math.cos(t * 5) * 0.08);
      crown.set({shift: t * 0.9, band: -beat.share * 0.05, blur: 0.08, glow: 0.4 + beat.hit, strength: 1, turn: t * 14, t});
      for (let k = 0; k < 1400; k += 1) {
        const share = k / 1400, high = share * Math.min(height, reached);
        const [x, z] = bend(high);
        const angle = k * 0.21 + t * 5 + high * 0.12, far = 10.5 + 1.6 * Math.sin(k * 0.37) + now.bands[k % 64] * 3;
        const colour = hue(high * 0.006 - t * 0.1, 0.55);
        const shine = 0.35 + beat.hit * 0.5;
        ribbons.set(k, x + Math.sin(angle) * far, high, z + Math.cos(angle) * far, 0.2, colour.r * shine, colour.g * shine, colour.b * shine);
      }
      ribbons.finish();
      cloudList.forEach((cloud) => { cloud.visible = age > climbing + 1; });
      // the camera: close at the foot while they climb, then up round the tower in a spiral to the tiny one
      const rise = smooth(climbing + 1.6, long - 1.6, age);
      const low = mix(6, 17, smooth(0, climbing, age));
      const look = age < climbing + 1.6 ? mix(low, 26, smooth(climbing, climbing + 1.6, age)) : mix(26, peak + 2.4, rise);
      const [x, z] = bend(look);
      const near = smooth(long - 3, long - 1, age);
      const far = mix(age < climbing ? mix(18, 26, age / climbing) : mix(26, 24, rise), 15, near) * (isTall ? 1.3 : 1.0);
      const angle = 0.5 + age * 0.35 + rise * 7;
      const camHigh = look + mix(mix(-1, -9, rise), 6, near);
      const [camX, camZ] = bend(Math.max(0, camHigh));
      camera.position.set(mix(x, camX, 0.5) + Math.sin(angle) * far, Math.max(1.5, camHigh), mix(z, camZ, 0.5) + Math.cos(angle) * far);
      camera.lookAt(x, look + mix(rise * 4, 0, near), z);
      camera.rotateZ(Math.sin(age * 0.9) * 0.14 * rise * (1 - near));
      return {fov: 58, ground: age < climbing + 5};
    }};
}

// ---- the drill ----

const SHAFT_DEEP = 420, SHAFT_WIDE = 13;

// the walls of the shaft: earth, stone, crystal, water, fire, one layer under the other, cut into a thread that turns
function buildShaft() {
  const material = new THREE.ShaderMaterial({
    uniforms: {uTime: {value: 0}, uTurn: {value: 0}, uBeat: {value: 0}},
    vertexShader: `uniform float uTurn; varying vec3 vPlace; varying float vThread;
      void main() {
        vec3 p = position;
        float angle = atan(p.x, p.z);
        float thread = fract(p.y * 0.14 + angle / 6.2831853 * 2.0 + uTurn);
        float tooth = smoothstep(0.0, 0.35, thread) * smoothstep(1.0, 0.65, thread);
        p.xz *= 1.0 - tooth * 0.12;
        vThread = tooth;
        vPlace = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float uTime, uTurn, uBeat; varying vec3 vPlace; varying float vThread; ${NOISE_GLSL}
      void main() {
        float angle = atan(vPlace.x, vPlace.z);
        float wound = angle + uTurn * 3.0 + vPlace.y * 0.05;
        vec2 q = vec2(wound * 4.0, vPlace.y * 0.35);
        float grain = cloud2(q + cloud2(q * 1.6) * 1.8);
        float depth = -vPlace.y + sin(angle * 3.0 + vPlace.y * 0.06) * 3.0 + grain * 6.0;
        float layer = mod(floor((depth + 40.0) / 56.0), 5.0);
        vec3 colour;
        if (layer < 0.5) colour = mix(vec3(0.24, 0.1, 0.04), vec3(0.75, 0.42, 0.16), grain) * (0.8 + 0.3 * sin(depth * 1.7));
        else if (layer < 1.5) { float vein = smoothstep(0.07, 0.0, abs(cloud2(q * 2.3) - 0.5)); colour = mix(vec3(0.07, 0.09, 0.17), vec3(0.34, 0.38, 0.5), grain) + vec3(1.0, 0.72, 0.2) * vein * 0.9; }
        else if (layer < 2.5) { float facet = chance2(floor(q * 2.2 + cloud2(q) * 2.0)); colour = rainbow(facet * 0.4 + 0.5) * (0.12 + facet * facet * 0.7) + pow(clamp(grain, 0.0, 1.0), 9.0) * 0.8; }
        else if (layer < 3.5) { float ripple = pow(clamp(1.0 - abs(cloud2(q * vec2(1.4, 2.0) + vec2(uTime * 1.3, 0.0)) - 0.5) * 2.4, 0.0, 1.0), 4.0); colour = vec3(0.01, 0.17, 0.38) + vec3(0.3, 0.75, 0.8) * ripple * 0.55; }
        else { float flame = cloud2(q * vec2(1.3, 0.8) - vec2(0.0, uTime * 3.0)); colour = vec3(0.3, 0.02, 0.01) + vec3(1.0, 0.4, 0.03) * smoothstep(0.35, 0.75, flame) * 1.3 + vec3(1.0, 0.85, 0.3) * smoothstep(0.65, 0.85, flame); }
        // every layer is about as bright as its neighbours, and its colour strong
        float even_ = layer < 0.5 ? 1.0 : layer < 2.5 ? 1.15 : layer < 3.5 ? 1.05 : 0.68;
        colour = max(mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 1.3), 0.0) * even_;
        colour *= 0.42 + 0.58 * vThread + uBeat * 0.12;
        // a thin bright seam where one layer lies on the next
        float seam = smoothstep(0.44, 0.49, abs(fract((depth + 40.0) / 56.0) - 0.5));
        colour = mix(colour, rainbow(floor((depth + 40.0) / 56.0) * 0.23 + uTime * 0.2), seam * 0.8);
        // the numbers above are chosen as the eye sees them; no part turns white, the hue stays
        colour *= min(1.0, 0.86 / max(max(colour.r, max(colour.g, colour.b)), 0.001));
        gl_FragColor = vec4(colour * colour, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const geometry = new THREE.CylinderGeometry(SHAFT_WIDE, SHAFT_WIDE, SHAFT_DEEP, 160, 900, true);
  geometry.translate(0, -SHAFT_DEEP / 2 + 60, 0);
  const shaft = new THREE.Mesh(geometry, material);
  shaft.frustumCulled = false;
  return shaft;
}

export function buildDrill(tops) {
  const group = new THREE.Group();
  const random = buildRandom(83);
  const driller = buildTop("broad");
  group.add(driller);
  const shaft = buildShaft();
  group.add(shaft);
  const COUNT = 420;
  const curls = buildCurls(COUNT, {geometry: buildCurlGeometry({turns: 1.7, wide: 0.8})});
  const sparks = buildPoints(900);
  group.add(curls, sparks);
  const seedList = Array.from({length: COUNT}, () => [random(), random(), random(), random()]);
  const layerColours = [new THREE.Color(0xc07030), new THREE.Color(0x9098b0), new THREE.Color(0x60e0ff), new THREE.Color(0x2090e0), new THREE.Color(0xff7010)];
  // the far side of the world: a broken crust round the hole they came out of
  const crust = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({color: 0x9a5a40, roughness: 0.9, flatShading: true, emissive: 0x200c08});
  for (let k = 0; k < 150; k += 1) {
    const angle = random() * TAU, far = SHAFT_WIDE + 2 + random() ** 1.5 * 70;
    const chunk = mesh(new THREE.IcosahedronGeometry(1, 0), rock, Math.sin(angle) * far, random() * -3, Math.cos(angle) * far);
    chunk.scale.set(3 + random() * 8, 1 + random() * 3, 3 + random() * 8);
    chunk.rotation.set(random() * 0.6, random() * 3, random() * 0.6);
    crust.add(chunk);
  }
  const rimList = [0xff6010, 0x20c0ff, 0xc050ff].map((colour, k) => {
    const rim = mesh(new THREE.TorusGeometry(SHAFT_WIDE + 0.5 + k * 1.6, 0.35, 8, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: colour}), 0, -3.5 - k, 0);
    crust.add(rim);
    return rim;
  });
  group.add(crust);
  const flare = buildGlow(0xffb060, 30, 0.8);                      // the light of the fires, out of the hole
  group.add(flare);
  // the hole it digs: a torn rim of the layers below, ring inside ring
  const pit = new THREE.Group();
  [[0x6a3414, 12.5, 1.1], [0x585460, 10.6, 1.6], [0x7a3a9a, 9.0, 1.9], [0x145a90, 7.8, 2.1], [0xff6a10, 6.8, 2.0]].forEach(([colour, radius, high], k) => {
    const geometry = new THREE.TorusGeometry(radius, 0.95 - k * 0.1, 7, 56);
    const spot = geometry.attributes.position;
    for (let n = 0; n < spot.count; n += 1) {
      const angle = Math.atan2(spot.getY(n), spot.getX(n)), jag = Math.sin(angle * 11 + k * 2) * Math.sin(angle * 23 + k);
      spot.setXYZ(n, spot.getX(n) * (1 + jag * 0.1), spot.getY(n) * (1 + jag * 0.1), spot.getZ(n) * (1 + jag * 1.6) + jag * 1.4);
    }
    geometry.rotateX(-Math.PI / 2).computeVertexNormals();
    pit.add(mesh(geometry, new THREE.MeshStandardMaterial({color: colour, roughness: 0.6, flatShading: true, emissive: colour, emissiveIntensity: k === 4 ? 1.0 : 0.15}), 0, high - 1.2, 0));
  });
  group.add(pit);

  return {group,
    draw({age, long, t, beat, now, camera, isTall}) {
      const dig = Math.min(3.0, long * 0.27), out = long - 3.4;
      const inside = age >= dig && age < out, beyond = age >= out;
      shaft.visible = inside;
      crust.visible = beyond;
      flare.visible = beyond;
      const deep = inside ? Math.pow((age - dig) / (out - dig), 1.15) * (SHAFT_DEEP - 150) + (age - dig) * 3 : 0;
      shaft.material.uniforms.uTime.value = t;
      shaft.material.uniforms.uTurn.value = t * 0.9 + beat.number * 0.12;
      shaft.material.uniforms.uBeat.value = beat.hit;
      const fallen = beyond ? age - out : 0;
      // out of the world, the top falls faster and faster from it
      const at = inside ? -deep - 8 : beyond ? -14 - fallen * 8 - Math.max(0, fallen - 1) ** 2 * 3.5 :-smooth(dig * 0.55, dig, age) * 4;
      pit.visible = !inside && !beyond;
      pit.scale.set(mix(0.6, 1, smooth(0, dig * 0.6, age)), smooth(0, dig, age) * 1.3, mix(0.6, 1, smooth(0, dig * 0.6, age)));
      pit.rotation.y = -t * 0.6;
      driller.position.set(Math.sin(t * 9) * 0.25 * (1 - smooth(0, 1, fallen)), at, Math.cos(t * 9) * 0.25);
      driller.scale.setScalar(beyond ? 1.35 : mix(1.2, 1.4, smooth(0, dig, age)));
      driller.rotation.set(beyond ? Math.sin(fallen * 0.8) * 0.4 : Math.sin(t * 9) * 0.04, 0, beyond ? fallen * 0.12 : Math.cos(t * 9) * 0.04);
      driller.set({shift: t * 0.83, band: -beat.number * 0.014 - Math.min(0.5, beat.share) * 0.04, blur: 0.1, glow: 0.4 + beat.hit * 0.8, strength: 1.4, turn: t * 17, t});
      for (let k = 0; k < COUNT; k += 1) {
        const [a, b, c, d] = seedList[k];
        // layer after layer comes up: the colour is that of the ground being cut
        const colour = layerColours[(Math.floor(age * 1.4 + d * 0.9)) % 5];
        if (k > (inside ? 130 : beyond ? 110 : 230)) {
          curls.set(k, 0, -900, 0, 0, 0, 0, 0, 0, colour);
        } else if (inside) {
          // they rise past the camera along the walls in a double thread
          const up = ((a * 90 + t * (16 + b * 14)) % 90) - 20;
          const angle = k * 2.399 + up * 0.11 - t * 2.4;
          const far = SHAFT_WIDE * (0.7 + c * 0.14);
          curls.set(k, Math.sin(angle) * far, at + up, Math.cos(angle) * far, 0.25 + b * 0.45, 0.4 + b * 0.8, a * 6 + t * 4, b * 6 + t * 3, c * 6, colour);
        } else if (!beyond) {
          const fly = (a * 1.1 + age * (0.75 + c * 0.4)) % 1.25;
          const strength = smooth(0.1, 1.2, age);
          const angle = k * 2.399 + fly * 3.2 + t * 1.5;
          const far = 9 + fly * (9 + b * 13) * strength;
          curls.set(k, Math.sin(angle) * far, Math.max(0.2, (Math.sin(Math.min(1, fly) * Math.PI) * (2 + b * 8)) * strength), Math.cos(angle) * far,
            (0.2 + c * 0.6) * strength, (0.3 + c * 0.8) * strength, fly * 9 + a * 6, angle, c * 6, colour);
        } else {
          const fly = fallen * (4 + b * 9);
          const angle = k * 2.399 + t * 0.5;
          const far = 8 + fly * (0.4 + c);
          curls.set(k, Math.sin(angle) * far, -4 - fly * (0.4 + a), Math.cos(angle) * far, 0.2 + c * 0.45, 0.3 + c * 0.6, fly * 0.3 + a * 6, angle, c * 6, colour);
        }
      }
      curls.finish();
      for (let k = 0; k < 900; k += 1) {
        const [a, b, c] = seedList[k % COUNT];
        const fly = (k * 0.6180339 + age * (1.3 + b)) % 1;
        const angle = k * 2.399 + t * 3;
        const far = 5.5 + fly * (inside ? 5 : 13) * (0.3 + c);
        const colour = hue(0.05 + a * 0.12 + (inside ? t * 0.2 : 0), 0.6);
        const shine = (1 - fly) * (age > 0.3 ? 1.1 : 0) * (beyond ? 0.4 : 1);
        sparks.set(k, Math.sin(angle) * far, driller.position.y + 1 + fly * (inside ? 26 : 8 * (1 - fly) * b + 1), Math.cos(angle) * far, 0.16, colour.r * shine, colour.g * shine, colour.b * shine);
      }
      sparks.finish();
      const shake = beat.hit * 0.35 + now.kick * 0.2;
      if (!inside && !beyond) {
        const angle = 0.3 + age * 0.45;
        // near enough and high enough that no post of the land stands before the lens
        const far = isTall ? 29 : 28;
        camera.position.set(Math.sin(angle) * far + Math.sin(t * 41) * shake, mix(isTall ? 17 : 12, isTall ? 27 : 19, age / dig) + Math.cos(t * 37) * shake, Math.cos(angle) * far);
        camera.lookAt(0, 2.5, 0);
        return {fov: 52, ground: true};
      }
      if (inside) {
        const angle = age * 0.9;
        const back = isTall ? 30 : 23;
        camera.position.set(Math.sin(angle) * 6.5 + Math.sin(t * 41) * shake, at + back, Math.cos(angle) * 6.5 + Math.cos(t * 37) * shake);
        camera.up.set(Math.sin(age * 1.4), 0, Math.cos(age * 1.4));
        camera.lookAt(0, at + 1, 0);
        return {fov: 66, ground: false};
      }
      // out on the other side: below the broken crust, among turning stars
      rimList.forEach((rim, k) => rim.scale.setScalar(1 + beat.hit * 0.05 * (k + 1)));
      // the camera goes right round the top, from under it to its side, while the world it came out of falls away
      const angle = 0.6 + fallen * 0.5 + smooth(0.7, 3.4, fallen) * 3.8;
      const lift = mix(-0.66, -0.12, smooth(1.0, 3.0, fallen));
      const far = (isTall ? 30 : 22) - smooth(1.0, 3.4, fallen) * 4;
      camera.position.set(Math.sin(angle) * Math.cos(lift) * far, at + Math.sin(lift) * far, Math.cos(angle) * Math.cos(lift) * far);
      camera.lookAt(0, at + mix(8, 2.5, smooth(0.5, 2.4, fallen)), 0);
      camera.rotateZ(Math.sin(fallen * 1.1) * 0.3);
      // the top turns over in the dark: it shows its crown, then its side and its belly
      const crownUp = new THREE.Vector3(0, 1, 0).lerp(new THREE.Vector3(0.45, -0.3, 0.75), smooth(0.1, 1.4, fallen)).normalize();
      driller.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), crownUp);
      driller.rotateX(Math.sin(fallen * 2.2) * 0.22);
      flare.position.set(0, 3, 0);
      flare.scale.setScalar(44 + beat.hit * 16);
      return {fov: 62, ground: false, night: smooth(0, 0.7, fallen)};
    }};
}

// ---- the galaxy ----

const DUST = 36000, CHIPS = 900, ARMS = 4;

export function buildGalaxy(tops) {
  const group = new THREE.Group();
  const random = buildRandom(97);
  const dust = buildPoints(DUST);
  const streaks = buildPoints(2100);
  const chips = buildCurls(CHIPS);
  const heart = [buildGlow(0xffd090, 26, 0.8), buildGlow(0xff70c0, 55, 0.3)];
  group.add(dust, streaks, chips, ...heart);
  const riderList = TOP_KINDS.map((kind) => {
    const top = buildTop(kind);
    group.add(top);
    return top;
  });
  // the four matters of the arms: wood, sand, sparks, water
  const matterList = [[0xd08838, 0.34], [0xf0c890, 0.2], [0xff5030, 0.4], [0x30b0ff, 0.34]].map(([colour, size]) => [new THREE.Color(colour), size]);
  const dustList = Array.from({length: DUST}, (_, k) => {
    const arm = k % ARMS;
    const far = 4 + Math.pow(random(), 0.85) * 58;
    const spread = (random() - 0.5) * (random() < 0.2 ? 2.2 : 0.55);
    return {arm, far, angle: arm / ARMS * TAU + Math.log(far) * 2.6 + spread, up: (random() - 0.5) * 3.2 * Math.exp(-far / 30) + (random() - 0.5) * 0.7, seed: random()};
  });
  const chipList = Array.from({length: CHIPS}, (_, k) => ({...dustList[k * 17 % DUST], tumble: [random() * 6, random() * 6, random() * 6]}));
  const colour = new THREE.Color(), pale = new THREE.Color(1, 0.95, 0.85);

  return {group,
    draw({age, long, t, beat, now, camera, isTall}) {
      const lift = Math.min(3.0, long * 0.26), over = lift + (long - lift) * 0.46;
      const grown = smooth(lift * 0.5, lift + 2.6, age);
      const step = (beat.number + smooth(0, 0.32, beat.share)) * 0.36;          // with every beat it turns a clear step
      // where each top is, so that its streak can be read back in time
      const rider = (k, when) => {
        const up = smooth(0.2, lift + 0.8, when);
        const far = mix(8 + k * 2.2, 11 + k * 6.5, up);
        const angle = k * 2.4 + when * mix(2.2, 0.35, smooth(lift, lift + 2, when)) + step;
        return [Math.sin(angle) * far, up * (16 - Math.abs(k - 3) * 0.7) * (1 - grown) + grown * 2, Math.cos(angle) * far];
      };
      riderList.forEach((top, k) => {
        const [x, y, z] = rider(k, age);
        top.position.set(x, y, z);
        top.scale.setScalar(mix(1, k === 5 ? 1.9 : 1.15, grown));
        const lean = smooth(0.2, lift, age) * 0.45;
        top.rotation.set(Math.sin(t * 3 + k) * lean, 0, Math.cos(t * 3 + k) * lean);
        top.set({shift: t * 0.77 + k * 0.1, band: -beat.number * 0.014, blur: 0.09, glow: 0.3 + beat.hit, strength: 1.2, turn: t * 15 + k, t});
        const tint = hue(k / 7 + t * 0.05, 0.6);
        for (let n = 0; n < 300; n += 1) {
          const back = n * 0.006;
          const [px, py, pz] = rider(k, Math.max(0, age - back));
          const shine = Math.pow(1 - n / 300, 1.4) * smooth(0.3, 1, age) * 0.6;
          streaks.set(k * 300 + n, px, py + 1.5, pz, mix(0.9, 0.2, n / 300), tint.r * shine, tint.g * shine, tint.b * shine);
        }
      });
      streaks.finish();
      const reach = 6 + grown * 62;
      const turned = step;
      dustList.forEach((one, k) => {
        const [tone, size] = matterList[one.arm];
        const angle = one.angle + turned + (1 - grown) * 3;
        const far = one.far * mix(0.4, 1, grown);
        const hot = Math.max(0, 1 - one.far / 16);
        const band = now.bands[Math.min(63, Math.floor(one.far))];
        const shine = one.far < reach ? (0.18 + band * 0.4 + beat.hit * 0.14) * (0.5 + one.seed) * grown : 0;
        colour.copy(tone).lerp(pale, hot);
        dust.set(k, Math.sin(angle) * far, 2 + one.up * (1 + band * 1.6), Math.cos(angle) * far, size * (0.5 + one.seed) * (one.seed > 0.985 ? 3 : 1), colour.r * shine, colour.g * shine, colour.b * shine);
      });
      dust.finish();
      chipList.forEach((one, k) => {
        const angle = one.angle + turned + 0.06 + (1 - grown) * 3;
        const far = one.far * mix(0.4, 1, grown);
        const size = one.far < reach ? (0.25 + one.seed * 0.55) * grown : 0.001;
        const [a, b, c] = one.tumble;
        chips.set(k, Math.sin(angle) * far, 2 + one.up, Math.cos(angle) * far, size, size, a + t, b + t * 0.7, c, matterList[one.arm][0]);
      });
      chips.finish();
      heart.forEach((glow, k) => {
        glow.position.y = 2;
        glow.scale.setScalar((k ? 45 : 20) * (0.3 + grown * 0.7) * (1 + beat.hit * 0.22));
      });
      const above = smooth(over - 0.9, over + 1.1, age);
      if (age < lift) {
        // they leave the ground
        const angle = 0.2 + age * 0.3;
        // high enough to look over whatever stands round the land
        const far = isTall ? 52 : 38;
        camera.position.set(Math.sin(angle) * far, 24 + age * 3, Math.cos(angle) * far);
        camera.lookAt(0, 3 + smooth(0, lift, age) * 8, 0);
        return {fov: 55, ground: true};
      }
      // seen from above the camera holds still in its turn, so the galaxy's own steps are seen
      const angle = 0.2 + lift * 0.3 + (Math.min(age, over) - lift) * 0.14;
      // and then it sinks, slowly, into one arm, and rides round with it
      const sink = smooth(over + 0.5, long + 0.3, age);
      const far = mix(isTall ? 140 : 92, isTall ? 150 : 108, above) * (1 - 0.68 * sink);
      const out = 27;
      const armAt = Math.log(out) * 2.6 + (beat.number + beat.share) * 0.36;
      const aim = new THREE.Vector3(Math.sin(armAt) * out * sink, 2, Math.cos(armAt) * out * sink);
      const high = mix(mix(20, 13, smooth(lift, over, age)), 157, above) * Math.PI / 180;          // how far over the edge one looks
      const tilt = Math.min(1.5607, high) - 0.42 * sink;
      camera.position.set(Math.sin(angle) * Math.cos(tilt) * far, Math.sin(tilt) * far, Math.cos(angle) * Math.cos(tilt) * far).add(aim);
      camera.up.set(-Math.sin(angle) * above, 1 - above, -Math.cos(angle) * above).normalize();
      camera.lookAt(aim);
      camera.rotateZ((isTall ? 0.9 : 0.2) * (1 - above));
      return {fov: 56, ground: age < lift + 0.3, night: smooth(lift - 0.6, lift + 0.4, age) * 0.8};
    }};
}
