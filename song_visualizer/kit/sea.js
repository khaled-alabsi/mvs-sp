// A wild sea at night under a moon: waves whose height is known to the picture and to whatever swims on them, rings that run over the
// water from every splash, light in the water that is an equalizer, a stormy sky, rain, and lightning.
import * as THREE from "three";
import {clamp} from "./song.js";

export const MOON = new THREE.Vector3(-0.55, 0.36, -0.75).normalize();
const RINGS = 10;                    // running over the water at once
const RING_SPEED = 30;
const BANDS = 40;
// Of the big waves: the way they run (x, z), how close they stand, how fast they run, how high they are
const WAVES = [[0.25, 0.97, 0.085, 0.9, 1.25], [-0.62, 0.78, 0.13, 1.25, 0.75], [0.86, 0.5, 0.19, 1.6, 0.42], [-0.2, -0.98, 0.31, 2.1, 0.2]];

const NOISE = `float chance(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float heap(vec2 p) { float sum = 0.0, size = 0.5; for (int step_ = 0; step_ < 5; step_++) { sum += soft(p) * size; p = p * 2.03 + 17.1; size *= 0.5; } return sum; }`;
const VEILS = 16;                    // of the northern lights: the sounds they show, low ones ahead of the ship and high ones behind it
const SKY = `uniform float storm, bolt, skyTime, aurora, veilList[${VEILS}]; uniform vec3 moon;
  // Curtains of light: each part of the sky stands for a sound, and its curtain is as high and bright as that sound is loud
  vec3 veilAt(vec3 way) {
    vec2 round = normalize(way.xz + vec2(0.0001));
    float angle = abs(atan(round.x, -round.y)) / 3.14159 * ${(VEILS - 1).toFixed(1)};
    int one = int(angle);
    float loud = mix(veilList[one], veilList[min(one + 1, ${VEILS - 1})], fract(angle));
    vec3 sum = vec3(0.0);
    for (int layer = 0; layer < 3; layer++) {
      float number = float(layer);
      vec2 fold = round * (3.2 + number * 1.7) + vec2(skyTime * 0.05, number * 9.0);
      float low = 0.1 + number * 0.085 + 0.13 * (soft(fold) - 0.5) + 0.035 * sin(soft(fold * 2.6) * 9.0 + skyTime * 0.9);
      float up = way.y - low;
      float tall = 0.05 + loud * (0.3 - number * 0.05);
      float rays = 0.35 + 0.65 * soft(vec2(dot(round, vec2(31.0, 17.0)) + soft(fold * 3.0) * 7.0 + number * 5.0, skyTime * 0.7));
      float shine = smoothstep(0.0, 0.022, up) * exp(-max(up, 0.0) / tall) * rays * (0.18 + loud * 1.25) / (1.0 + number * 0.5);
      vec3 tint = mix(vec3(0.1, 1.0, 0.5), vec3(0.62, 0.16, 1.0), smoothstep(0.02, 0.2 + loud * 0.12, up));
      sum += mix(tint, vec3(1.0, 0.25, 0.55), smoothstep(0.2, 0.5, up)) * shine;
    }
    return sum * aurora;
  }
  vec3 skyAt(vec3 way, float clouds) {
    float high = clamp(way.y, 0.0, 1.0);
    vec3 colour = mix(mix(vec3(0.05, 0.17, 0.2), vec3(0.1, 0.09, 0.08), storm), mix(vec3(0.008, 0.02, 0.055), vec3(0.008, 0.012, 0.02), storm), smoothstep(0.0, 0.5, high));
    float near = max(dot(way, moon), 0.0);
    float clear = 1.0 - storm * 0.75;
    if (aurora > 0.01) colour += veilAt(way) * 0.62;
    colour += vec3(0.35, 0.55, 0.6) * (pow(near, 14.0) * 0.2 + pow(near, 180.0) * 0.35) * clear;
    if (clouds > 0.5) {
      vec3 disc = normalize(moon);
      float face = smoothstep(0.99885, 0.9991, near);
      vec2 spot = vec2(dot(way, normalize(cross(disc, vec3(0, 1, 0)))), way.y - disc.y) * 60.0;
      colour += vec3(1.0, 0.97, 0.85) * face * (0.75 + 0.5 * soft(spot * 1.4)) * 1.5 * clear;
      vec2 place = way.xz / (max(way.y, 0.0) + 0.16);
      float cloud = heap(place * 1.1 + vec2(skyTime * 0.05, skyTime * 0.02));
      float cover = smoothstep(0.62 - storm * 0.3, 0.86 - storm * 0.25, cloud) * smoothstep(0.0, 0.12, way.y);
      float edge = heap(place * 2.4 - skyTime * 0.04);
      vec3 lit = mix(vec3(0.02, 0.035, 0.05), vec3(0.3, 0.42, 0.45) * (0.25 + pow(near, 5.0) * 1.4) * clear + vec3(0.05, 0.055, 0.06), edge);
      lit += vec3(0.55, 0.7, 1.0) * bolt * edge * edge * 2.4;
      colour = mix(colour, lit, cover);
      vec2 field = way.xz / (way.y + 0.3) * 80.0;
      vec2 star = floor(field);
      float one = chance(star);
      colour += vec3(0.8, 0.9, 1.0) * step(0.988, one) * smoothstep(0.16 + 0.12 * fract(one * 977.0), 0.03, length(fract(field) - 0.5)) * smoothstep(0.1, 0.4, way.y) * (1.0 - cover) * clear * 0.7;
    }
    return colour + vec3(0.2, 0.28, 0.42) * bolt * 0.35;
  }`;
export const HOLE = {deep: 6.5, wide: 25};  // of the whirlpool, in the middle, at its full strength
const HEIGHT = `uniform float sea, seaTime, way, whirl; uniform vec4 ringList[${RINGS}];      // of a ring: x, z, its age, how strong it is
  float highAt(vec2 p) {
    vec2 q = vec2(p.x, p.y - way);
    float sum = 0.0;
    ${WAVES.map(([x, z, close, fast, high]) => `sum += (exp(1.3 * (sin(dot(q, vec2(${x.toFixed(3)}, ${z.toFixed(3)})) * ${close.toFixed(3)} + seaTime * ${fast.toFixed(3)}) - 1.0)) * 2.0 - 0.75) * ${high.toFixed(3)};`).join("\n    ")}
    sum *= sea;
    sum -= whirl * ${HOLE.deep.toFixed(1)} * exp(-dot(p, p) / ${(HOLE.wide ** 2).toFixed(1)});
    for (int number = 0; number < ${RINGS}; number++) {
      vec4 ring = ringList[number];
      if (ring.w <= 0.0) continue;
      float front = (distance(p, ring.xy) - ring.z * ${RING_SPEED.toFixed(1)}) / 2.6;
      sum += ring.w * exp(-front * front) * exp(-ring.z * 1.7) * cos(front * 1.6);
    }
    return sum;
  }`;

export function buildSea() {
  const light = {storm: {value: 0}, bolt: {value: 0}, skyTime: {value: 0}, moon: {value: MOON}, aurora: {value: 0}, veilList: {value: new Array(VEILS).fill(0)}};
  const water = {whirl: {value: 0}, sea: {value: 1}, seaTime: {value: 0}, way: {value: 0}, ringList: {value: Array.from({length: RINGS}, () => new THREE.Vector4())}};
  const fire = {fireSpot: {value: new THREE.Vector3()}, firePaint: {value: new THREE.Vector3()}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 32), new THREE.ShaderMaterial({
    uniforms: light, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE} ${SKY} varying vec3 vWay; void main() { gl_FragColor = vec4(skyAt(normalize(vWay), 1.0), 1.0); }`}));
  dome.frustumCulled = false;
  dome.renderOrder = -10;

  // The grid is fine near the ship and coarse far away
  const grid = new THREE.PlaneGeometry(2, 2, 420, 420).rotateX(-Math.PI / 2);
  const spotList = grid.attributes.position;
  for (let index = 0; index < spotList.count; index += 1) {
    const [x, z] = [spotList.getX(index), spotList.getZ(index)];
    spotList.setXYZ(index, Math.sign(x) * (Math.abs(x) * 60 + Math.abs(x) ** 4 * 560), 0, Math.sign(z) * (Math.abs(z) * 60 + Math.abs(z) ** 4 * 560));
  }
  const surface = new THREE.Mesh(grid, new THREE.ShaderMaterial({
    uniforms: {...light, ...water, ...fire, bands: {value: new Array(BANDS).fill(0)}, beatAge: {value: 9}, beatPower: {value: 0}, danger: {value: 0}, haste: {value: 0}},
    vertexShader: `${HEIGHT} varying vec3 vPlace; varying float vHigh;
      void main() { vec3 place = position; vHigh = highAt(place.xz); place.y += vHigh; vPlace = place; gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0); }`,
    fragmentShader: `${NOISE} ${SKY} ${HEIGHT}
      uniform vec3 fireSpot, firePaint; uniform float bands[${BANDS}], beatAge, beatPower, danger, haste; varying vec3 vPlace; varying float vHigh;
      void main() {
        vec2 p = vPlace.xz;
        vec2 q = vec2(p.x, p.y - way);
        float far = length(vPlace - cameraPosition);
        // 1. How the water lies here: the big waves, and ripples that fade with the distance
        float here = highAt(p);
        vec2 slope = vec2(highAt(p + vec2(0.35, 0.0)) - here, highAt(p + vec2(0.0, 0.35)) - here) / 0.35;
        float calm = 1.0 / (1.0 + far * 0.018);
        vec2 r1 = q * 0.55 + seaTime * vec2(0.35, 0.5), r2 = q * 1.7 - seaTime * vec2(0.8, 0.3);
        float base1 = heap(r1), base2 = soft(r2);
        slope += (vec2(heap(r1 + vec2(0.12, 0.0)), heap(r1 + vec2(0.0, 0.12))) - base1) / 0.12 * 0.42 * calm;
        slope += (vec2(soft(r2 + vec2(0.15, 0.0)), soft(r2 + vec2(0.0, 0.15))) - base2) / 0.15 * 0.13 * calm;
        vec3 side = normalize(vec3(-slope.x, 1.0, -slope.y));
        vec3 look = normalize(vPlace - cameraPosition);
        // 2. The mirror of the sky, and the deep below it that shines green where a crest is thin
        float skin = 0.03 + 0.97 * pow(1.0 - clamp(-dot(look, side), 0.0, 1.0), 5.0);
        vec3 mirror = reflect(look, side); mirror.y = abs(mirror.y);
        vec3 deep = mix(vec3(0.004, 0.03, 0.042), vec3(0.008, 0.018, 0.02), storm);
        deep += vec3(0.02, 0.2, 0.17) * smoothstep(0.4, 3.6, vHigh) * (0.45 + 0.55 * max(dot(look, moon), 0.0)) * (1.0 - storm * 0.4);
        vec3 colour = mix(deep, skyAt(mirror, 0.0), skin * 0.9);
        colour += vec3(0.75, 0.95, 1.0) * pow(max(dot(mirror, moon), 0.0), 260.0) * 1.3 * (1.0 - storm * 0.75);
        // 3. The equalizer: rings of light in the water round the ship, the low sounds near it, the high ones far away
        float away = length(p * vec2(1.0, 0.72));
        float step_ = (away - 6.0) / 2.5;
        int band = int(clamp(step_, 0.0, ${(BANDS - 1).toFixed(1)}));
        float inside = step(0.0, step_) * smoothstep(${BANDS.toFixed(1)}, ${(BANDS - 8).toFixed(1)}, step_);
        float turn = atan(p.y, p.x) / 6.28318;                       // in the whirlpool the rings are wound into three arms that turn
        float wound = fract(step_ + whirl * (turn * 3.0 - seaTime * 1.1));
        float line = smoothstep(0.0, 0.3, wound) * smoothstep(1.0, 0.7, wound);
        // the light lies in the water as a net of fine lines, as the sun does in a pool
        vec2 net = q + slope * 1.6;
        float bits = pow(1.0 - abs(soft(net * 0.62 + seaTime * 0.22) - soft(net * 0.71 - seaTime * 0.19 + 7.0)), 9.0) * 0.75
                   + pow(1.0 - abs(soft(net * 1.5 - seaTime * 0.3) - soft(net * 1.37 + seaTime * 0.26 + 3.0)), 9.0) * 0.4;
        vec3 tint = mix(0.5 + 0.5 * cos(6.2832 * (vec3(0.5, 0.38, 0.28) - step_ * 0.012)), vec3(1.0, 0.1, 0.02), danger * 0.85);
        tint *= tint;
        float loud = pow(bands[band], 1.7);
        colour += tint * inside * line * loud * (0.22 + bits * 1.2) * mix(1.6, 0.6, danger);
        float front = (away - 5.0 - beatAge * 62.0) / 3.4;          // and every beat runs outward as one bright ring
        colour += (tint * 0.7 + 0.3) * exp(-front * front) * max(0.0, 1.0 - beatAge * 1.5) * beatPower * (0.25 + bits * 1.5);
        // 4. Foam on the crests and on the rings of the splashes
        float froth = heap(q * vec2(2.3, 1.5) + slope * 1.2) * 0.75 + soft(q * 7.0) * 0.25;
        float foam = smoothstep(2.3, 3.8, vHigh / sea + froth * 1.5) * smoothstep(0.45, 0.72, froth) * 0.8;
        float arms = 0.5 + 0.5 * cos(6.28318 * (turn * 5.0 + away * 0.075 - seaTime * 0.55));
        float behind = p.y + 12.0;                                   // the ship's wake: two arms from its bow and white water after its stern
        float arm = abs(abs(p.x) - 1.5 - behind * 0.3) / (0.7 + behind * 0.05);
        foam += haste * step(0.0, behind) * smoothstep(0.36, 0.6, froth) * (exp(-arm * arm) * exp(-behind * 0.022) * 1.1
                + smoothstep(12.0, 16.0, p.y) * exp(-pow(p.x / (3.0 + behind * 0.05), 2.0)) * exp(-(p.y - 14.0) * 0.03) * 0.9);
        foam += whirl * pow(arms, 3.0) * smoothstep(0.4, 0.66, froth) * smoothstep(5.0, 12.0, away) * smoothstep(48.0, 20.0, away) * 0.75;
        for (int number = 0; number < ${RINGS}; number++) {
          vec4 ring = ringList[number];
          float inner = distance(p, ring.xy);
          foam += step(0.01, ring.w) * smoothstep(ring.z * ${RING_SPEED.toFixed(1)} + 2.0, ring.z * ${RING_SPEED.toFixed(1)} - 5.0, inner) * exp(-ring.z * 2.4 - inner * 0.05) * smoothstep(0.38, 0.6, froth) * min(ring.w, 1.6) * 0.8;
        }
        vec3 white = vec3(0.3, 0.42, 0.45) * (1.0 - storm * 0.35) + vec3(0.5, 0.6, 0.9) * bolt + firePaint * 0.12 / (1.0 + distance(vPlace, fireSpot) * 0.1);
        colour = mix(colour, white, clamp(foam, 0.0, 0.85) * calm);
        // 5. The light of fire on the water, and the mist far away
        vec3 toFire = fireSpot - vPlace;
        float reach = length(toFire);
        colour += firePaint * (pow(max(dot(mirror, toFire / reach), 0.0), 26.0) * 1.3 + 0.1 * max(dot(side, toFire / reach), 0.0)) / (1.0 + reach * reach * 0.0016);
        colour = mix(colour, skyAt(normalize(vec3(look.x, 0.01, look.z)), 0.0), smoothstep(120.0, 480.0, far));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  surface.frustumCulled = false;

  const group = new THREE.Group();
  group.add(dome, surface);
  let ringNow = [];

  return {group, dome, light, water, surface,
          // The same sum as the shader's, for what swims
          highAt(x, z) {
            const q = z - water.way.value;
            let sum = 0;
            for (const [toX, toZ, close, fast, high] of WAVES) sum += (Math.exp(1.3 * (Math.sin((x * toX + q * toZ) * close + water.seaTime.value * fast) - 1)) * 2 - 0.75) * high;
            sum *= water.sea.value;
            sum -= water.whirl.value * HOLE.deep * Math.exp(-(x * x + z * z) / HOLE.wide ** 2);
            for (const ring of ringNow) {
              const front = (Math.hypot(x - ring.x, z - ring.z) - ring.age * RING_SPEED) / 2.6;
              sum += ring.power * Math.exp(-front * front) * Math.exp(-ring.age * 1.7) * Math.cos(front * 1.6);
            }
            return sum;
          },
          // `ringEvents`: every splash of the song, {t, x, z, power}, in the order of time. `fire`: {spot, paint}, a light on the water
          show(t, {way, sea, storm, bolt, bands, beatAge, beatPower, danger, ringEvents, fireSpot, firePaint, whirl = 0, aurora = 0, haste = 0}) {      // `haste`: 1 is the ship's full speed
            water.whirl.value = whirl;
            light.aurora.value = aurora;
            for (let number = 0; number < VEILS; number += 1) light.veilList.value[number] = bands(number / (VEILS - 1) * 0.9);
            ringNow = ringEvents.filter((ring) => t >= ring.t && t < ring.t + 2.4).map((ring) => ({...ring, age: t - ring.t}))
              .sort((one, two) => two.power * Math.exp(-two.age * 1.7) - one.power * Math.exp(-one.age * 1.7)).slice(0, RINGS);
            water.ringList.value.forEach((place, number) => {
              const ring = ringNow[number];
              if (ring) place.set(ring.x, ring.z, ring.age, ring.power);
              else place.set(0, 0, 9, 0);
            });
            Object.assign(water.way, {value: way});
            water.seaTime.value = t;
            water.sea.value = sea;
            light.storm.value = storm;
            light.bolt.value = bolt;
            light.skyTime.value = t;
            const uniforms = surface.material.uniforms;
            for (let number = 0; number < BANDS; number += 1) uniforms.bands.value[number] = bands(number / (BANDS - 1));
            uniforms.beatAge.value = beatAge;
            uniforms.beatPower.value = beatPower;
            uniforms.danger.value = danger;
            uniforms.haste.value = haste;
            fire.fireSpot.value.copy(fireSpot);
            fire.firePaint.value.copy(firePaint);
          }};
}

// Rain in a box round the camera, each drop a short line. `most` drops fall when `amount` is 1
export function buildRain(random, most = 5200) {
  const placeList = new Float32Array(most * 6);
  const endList = new Float32Array(most * 2);
  for (let index = 0; index < most; index += 1) {
    const spot = [random(), random(), random()];
    placeList.set([...spot, ...spot], index * 6);
    endList.set([0, 1], index * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(placeList, 3));
  geometry.setAttribute("aEnd", new THREE.BufferAttribute(endList, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {now: {value: 0}, amount: {value: 0}, bolt: {value: 0}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aEnd; uniform float now, amount; varying float vShine;
      void main() {
        vec3 size = vec3(70.0, 46.0, 70.0);
        vec3 fall = vec3(-9.0, -62.0, 14.0);
        vec3 place = position * size + fall * now;
        place = mod(place - cameraPosition + size * 0.5, size) - size * 0.5 + cameraPosition + fall * aEnd * 0.022;
        vShine = step(fract(position.x * 71.3), amount) * (1.0 - aEnd * 0.7);
        gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: "uniform float bolt; varying float vShine; void main() { gl_FragColor = vec4(vec3(0.3, 0.42, 0.5) * vShine * (0.32 + bolt), 1.0); }"});
  const rain = new THREE.LineSegments(geometry, material);
  rain.frustumCulled = false;
  rain.show = (t, amount, bolt) => {
    rain.visible = amount > 0.01;
    Object.assign(material.uniforms.now, {value: t});
    material.uniforms.amount.value = clamp(amount);
    material.uniforms.bolt.value = bolt;
  };

  return rain;
}

// One lightning from `top` down to `foot`, with two arms
export function buildLightning(top, foot, random) {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({color: new THREE.Color(4.5, 5.5, 8), fog: false});
  const addArm = (from, to, wide, parts, spread) => {
    const cornerList = Array.from({length: parts + 1}, (_, number) => from.clone().lerp(to, number / parts)
      .add(new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.4, random() - 0.5).multiplyScalar(number % parts ? spread : 0)));
    const path = new THREE.CurvePath();
    for (let number = 0; number < parts; number += 1) path.add(new THREE.LineCurve3(cornerList[number], cornerList[number + 1]));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(path, parts * 3, wide, 5), material));
    return cornerList;
  };
  const cornerList = addArm(top, foot, 0.6, 14, 17);
  for (const number of [4, 8]) addArm(cornerList[number], cornerList[number].clone().add(new THREE.Vector3((random() - 0.5) * 100, -65, (random() - 0.5) * 100)), 0.3, 6, 14);

  return group;
}
