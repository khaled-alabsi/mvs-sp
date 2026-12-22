// The desert round the giant: a sky that changes its colours, sand that burns and whose dune crests jump with the bass, rows of swords that rise and
// sink with the frequencies (the equalizer), ruins and swords of human size that show how large he is, flames, embers, and the guests of the calm
// parts: vultures, a caravan, dust devils and glass where lightning struck.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {NOISE3, asPlate, buildRivet} from "./colossus-armour.js";
import {buildLightning} from "./sea.js";
import {clamp, smooth} from "./song.js";

export const DUNE_BANDS = 24;
export const RINGS = 6;

// ---- The height of the ground, the same here and on the graphics card ----

export function readDune(x, z) {
  const far = Math.hypot(x, z - 6);
  const grow = smooth(46, 120, far);
  const one = 1 - Math.sqrt(Math.sin(x * 0.019 + Math.sin(z * 0.014) * 1.7 + 0.6) ** 2 + 0.02);
  const two = 1 - Math.sqrt(Math.sin(z * 0.029 - x * 0.012 + Math.sin(x * 0.025) * 1.3) ** 2 + 0.03);
  const roll = Math.sin(x * 0.11 + Math.sin(z * 0.09)) * Math.sin(z * 0.13) * 0.45;
  return grow * (one * one * 11 + two * two * 5) * (1 + smooth(150, 330, far) * 0.9) + roll * smooth(12, 40, far) + Math.exp(-(((Math.hypot(x, z) - 7.2) / 2.2) ** 2)) * 1.1;
}

const GROUND_SHAPE = `
  uniform float clock, bass, mound, moundPeak, splitLong, splitOpen, splitWide, quake;
  uniform float bandList[${DUNE_BANDS}];
  uniform vec3 ringList[${RINGS}];
  ${NOISE3}
  float readBandAt(float share) {
    float at = clamp(share, 0.0, 1.0) * ${(DUNE_BANDS - 1).toFixed(1)};
    int low = int(at);
    return mix(bandList[low], bandList[min(low + 1, ${DUNE_BANDS - 1})], fract(at));
  }
  float readGround(vec2 p) {
    float far = length(p - vec2(0.0, 6.0));
    float grow = smoothstep(46.0, 120.0, far);
    float one = 1.0 - sqrt(pow(sin(p.x * 0.019 + sin(p.y * 0.014) * 1.7 + 0.6), 2.0) + 0.02);
    float two = 1.0 - sqrt(pow(sin(p.y * 0.029 - p.x * 0.012 + sin(p.x * 0.025) * 1.3), 2.0) + 0.03);
    float roll = sin(p.x * 0.11 + sin(p.y * 0.09)) * sin(p.y * 0.13) * 0.45;
    float high = grow * (one * one * 11.0 + two * two * 5.0) * (1.0 + smoothstep(150.0, 330.0, far) * 0.9) + roll * smoothstep(12.0, 40.0, far)
      + exp(-pow((length(p) - 7.2) / 2.2, 2.0)) * 1.1;
    // the crests of the far dunes jump, each direction with its own frequency
    float way = abs(atan(p.x, -p.y)) / 3.14159;
    high += smoothstep(70.0, 120.0, far) * pow(max(one, 0.0), 2.0) * (readBandAt(way) * 14.0 + bass * 5.0);
    // rings run out from where the sword struck
    for (int i = 0; i < ${RINGS}; i++) {
      vec3 ring = ringList[i];
      float off = (length(p - vec2(0.0, 8.0)) - ring.x) / (1.1 + ring.x * 0.035);
      high += ring.y * exp(-off * off) * 1.5;
    }
    if (mound > 0.001) {
      float r = length(p);
      float lump = soft3(vec3(p * 0.22, clock * 1.4)) * 0.65 + soft3(vec3(p * 0.6, clock * 2.3)) * 0.35;
      // broad and uneven: it reaches further and lies lower on one side, slides have cut gullies down it, and ledges have broken off its flanks
      float ang = atan(p.y, p.x);
      vec2 round_ = vec2(cos(ang), sin(ang));
      float lowSide = cos(ang - 0.6);
      float reach = 13.0 + lowSide * 6.0 + (soft3(vec3(round_ * 2.3, 3.0)) - 0.5) * 9.0;
      float flank = smoothstep(3.0, 9.0, r);
      float slide = smoothstep(0.34, 0.72, soft3(vec3(round_ * 4.2 + r * 0.05, r * 0.11 - clock * 0.35)));
      float ledge = smoothstep(0.47, 0.53, soft3(vec3(p * 0.19, 7.0 + clock * 0.3))) - 0.5;
      float ridge = 1.0 - abs(soft3(vec3(p * 0.55, clock * 1.1)) * 2.0 - 1.0);
      float rough = soft3(vec3(p * 1.3, clock * 3.0));
      float lower = 1.0 - 0.42 * smoothstep(-0.2, 1.0, lowSide) * flank;
      float body = moundPeak * lower + (lump - 0.5) * 5.0 + ridge * 2.0 + rough * 1.2 - 1.0 - flank * (slide * 5.0 - ledge * 5.0);
      float heap = exp(-pow(r / reach, 3.0)) * max(body, 0.0);
      // a second, lower shoulder on the low side, where one slide came to rest
      vec2 shoulder = p - vec2(12.0, 8.0);
      heap = max(heap, moundPeak * 0.46 * exp(-pow(length(shoulder) / 8.0, 4.0)) * (0.8 + rough * 0.4));
      // the flanks have broken off in steps: flat ledges with steep edges, their line pushed about so no ring shows
      float steps_ = heap / 3.6 + (soft3(vec3(p * 0.24, 11.0 + clock * 0.2)) - 0.5) * 1.6;
      float stepped = heap + (floor(steps_) + smoothstep(0.66, 0.96, fract(steps_)) - steps_) * 3.6;
      high += mound * mix(heap, max(stepped, 0.0), flank * 0.85);
    }
    if (splitOpen > 0.001 && p.y > 6.0 && p.y < 6.0 + splitLong) {
      float aside = p.x - (soft3(vec3(p.y * 0.14, 3.0, 1.0)) - 0.5) * 7.0;
      float width = (1.2 + (p.y - 6.0) * 0.035) * splitWide;
      float ends = smoothstep(6.0, 10.0, p.y) * smoothstep(6.0 + splitLong, splitLong - 4.0, p.y);
      high += splitOpen * ends * (exp(-pow((abs(aside) - width * 2.2) / (width * 0.9), 2.0)) * (0.2 + abs(soft3(vec3(p * 1.7, 2.0)) - 0.5) * 2.2) * smoothstep(48.0, 18.0, p.y) - exp(-pow(aside / width, 2.0)) * 3.0);
    }
    return high + quake * (soft3(vec3(p * 0.5, clock * 9.0)) - 0.5);
  }`;

export function buildGround() {
  const size = 440;
  const geometry = new THREE.PlaneGeometry(2, 2, 440, 440).rotateX(-Math.PI / 2);
  const spots = geometry.attributes.position;
  const widen = (value) => Math.sign(value) * (Math.abs(value) * 0.16 + Math.abs(value) ** 2.6 * 0.84) * size;
  for (let index = 0; index < spots.count; index += 1) spots.setXYZ(index, widen(spots.getX(index)), 0, widen(spots.getZ(index)) + 6);
  const uniforms = {clock: {value: 0}, bass: {value: 0}, mound: {value: 0}, moundPeak: {value: 12}, splitLong: {value: 0}, splitOpen: {value: 0}, splitWide: {value: 1},
                    quake: {value: 0},
                    bandList: {value: new Float32Array(DUNE_BANDS)}, ringList: {value: Array.from({length: RINGS}, () => new THREE.Vector3())},
                    beat: {value: 0}, burn: {value: 0.5}, splitHeat: {value: 0}, glass: {value: 0}, sandTint: {value: new THREE.Color(1, 1, 1)}};
  const material = new THREE.MeshStandardMaterial({color: 0x9a5a30, roughness: 0.93, metalness: 0});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vGround;\n${GROUND_SHAPE}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        float step_ = 0.45 + length(position.xz) * 0.006;
        float h0 = readGround(position.xz);
        vec3 tangentX = vec3(step_, readGround(position.xz + vec2(step_, 0.0)) - h0, 0.0);
        vec3 tangentZ = vec3(0.0, readGround(position.xz + vec2(0.0, step_)) - h0, step_);
        objectNormal = normalize(cross(tangentZ, tangentX));`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y = h0; vGround = transformed;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float clock, beat, burn, splitLong, splitOpen, splitHeat, splitWide, glass, mound;
        uniform vec3 ringList[${RINGS}], sandTint;
        varying vec3 vGround;
        ${NOISE3}
        float grain, ripple, lines;
        vec3 bumpBy(vec3 spot, vec3 side, float high) {
          vec3 dx = dFdx(spot), dy = dFdy(spot);
          vec3 r1 = cross(dy, side), r2 = cross(side, dx);
          float det = dot(dx, r1);
          vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
          vec3 bent = abs(det) * side - slope;
          float long_ = length(bent);
          return long_ > 1e-7 ? bent / long_ : side;
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 p = vGround.xz;
        float fine = max(fwidth(p.x), fwidth(p.y));
        float warp = soft3(vec3(p * 0.11, 0.0)) * 8.0 + soft3(vec3(p * 0.37, 5.0)) * 2.6;
        float wave = sin(p.x * 0.7 + p.y * 1.7 + warp * 1.7);
        ripple = (1.0 - sqrt(wave * wave + 0.05)) * clamp(1.2 - fine * 2.4, 0.0, 1.0) * smoothstep(0.25, 0.7, soft3(vec3(p * 0.09, 7.0)));
        grain = soft3(vec3(p * 5.0, 1.0)) * clamp(1.5 - fine * 4.0, 0.0, 1.0) + 0.5 * clamp(fine * 4.0 - 0.5, 0.0, 1.0);
        float patchy = soft3(vec3(p * 0.045, 2.0)) * 0.65 + soft3(vec3(p * 0.17, 9.0)) * 0.35;
        diffuseColor.rgb *= sandTint * mix(vec3(0.42, 0.34, 0.33), vec3(1.25, 1.12, 0.9), smoothstep(0.25, 0.75, patchy)) * (0.75 + grain * 0.5) * (0.85 + ripple * 0.3);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float clumps = mound * exp(-pow(length(p) / 16.0, 4.0));
        float clods = soft3(vec3(p * 1.9, vGround.y * 1.9)) * 0.6 + soft3(vec3(p * 5.0, vGround.y * 5.0)) * 0.25;
        normal = bumpBy(-vViewPosition, normal, ripple * 0.13 + grain * 0.03 + clods * clumps * 0.9);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float near_ = length(p);
        // the sand glows where he stands: coals between the grains
        float foot = exp(-pow((near_ - 5.2) / 3.0, 2.0));
        float coals = smoothstep(0.5, 0.8, soft3(vec3(p * 0.9, clock * 0.8))) * (0.3 + grain * 1.3);
        float hot = foot * coals * burn * (0.45 + beat);
        totalEmissiveRadiance += mix(vec3(0.5, 0.03, 0.0), vec3(1.25, 0.34, 0.03), clamp(hot - 0.35, 0.0, 1.0)) * min(hot, 1.3);
        for (int i = 0; i < ${RINGS}; i++) {
          vec3 ring = ringList[i];
          if (ring.y < 0.01) continue;
          float far = length(p - vec2(0.0, 8.0));
          float off = (far - ring.x + 1.2) / (1.4 + ring.x * 0.03);
          float lick = soft3(vec3(p * 0.55, clock * 5.0)) * 0.7 + soft3(vec3(p * 1.7, clock * 9.0)) * 0.3;
          float band = exp(-off * off) + exp(-max(ring.x - far, 0.0) * 0.22) * step(far, ring.x) * 0.25 * smoothstep(0.55, 0.85, lick) * grain * 2.0;
          totalEmissiveRadiance += mix(vec3(0.8, 0.09, 0.0), vec3(1.7, 0.7, 0.14), clamp(lick * 2.0 - 0.8, 0.0, 1.0)) * band * min(ring.y, 1.2) * smoothstep(0.3, 0.8, lick + 0.1);
        }
        if (splitHeat > 0.001 && p.y > 6.0 && p.y < 6.0 + splitLong) {
          float aside = p.x - (soft3(vec3(p.y * 0.14, 3.0, 1.0)) - 0.5) * 7.0;
          float width = (1.2 + (p.y - 6.0) * 0.035) * splitWide;
          float molten = exp(-pow(aside / width, 2.0)) * smoothstep(6.0, 10.0, p.y) * smoothstep(6.0 + splitLong, splitLong - 4.0, p.y);
          float run = soft3(vec3(p.x * 0.9, p.y * 0.35 - clock * 5.0, clock));
          totalEmissiveRadiance += mix(vec3(1.3, 0.16, 0.0), vec3(3.0, 1.6, 0.45), smoothstep(0.35, 0.75, run)) * molten * splitHeat;
        }
        if (mound > 0.001) {
          float r = length(p);
          float turn = atan(p.y, p.x) + r * 0.12 - clock * 1.3 - vGround.y * 0.09;
          vec3 along = vec3(cos(turn) * 9.0, vGround.y * 2.2 - clock * 4.0, sin(turn) * 9.0);
          float streak = soft3(along) * 0.6 + soft3(along * 2.7) * 0.4;
          float sandy = soft3(vec3(p * 3.0, vGround.y * 3.0 - clock * 8.0));
          float within = exp(-pow(r / 16.0, 4.0));
          // the broken edge of each ledge is in shadow below and catches the light above
          float ledgeAt = fract(vGround.y / 3.6 + (soft3(vec3(p * 0.24, 11.0 + clock * 0.2)) - 0.5) * 1.6);
          diffuseColor.rgb *= mix(1.0, (0.45 + sandy * 1.1) * (0.5 + smoothstep(0.05, 0.6, ledgeAt) * 0.75), mound * within);
          totalEmissiveRadiance += vec3(0.42, 0.1, 0.006) * smoothstep(0.66, 0.86, streak) * (0.3 + sandy * 1.2) * mound * within;
        }
        float melted = smoothstep(0.62, 0.7, soft3(vec3(p * 0.13 + 31.0, 1.0))) * glass * smoothstep(90.0, 40.0, near_) * smoothstep(12.0, 20.0, near_);
        totalEmissiveRadiance += vec3(0.02, 0.3, 0.36) * melted * (0.25 + beat) * (0.2 + grain * 1.2);`);
  };
  material.customProgramCacheKey = () => "colossus sand";
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;

  return {mesh, uniforms};
}

// ---- The sky ----

export function buildSky() {
  const uniforms = {zenith: {value: new THREE.Color()}, middle: {value: new THREE.Color()}, horizon: {value: new THREE.Color()}, sunColour: {value: new THREE.Color()},
                    sunWay: {value: new THREE.Vector3(-0.45, 0.13, -0.88).normalize()}, clock: {value: 0}, storm: {value: 0}, flash: {value: 0}, falling: {value: 0}, sun: {value: 1}, sunEdge: {value: 0.99815}, beat: {value: 0}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 zenith, middle, horizon, sunColour, sunWay; uniform float clock, storm, flash, falling, sun, sunEdge, beat; varying vec3 way;
      ${NOISE3}
      float cloudy(vec3 p) { float sum = 0.0, much = 0.55; for (int i = 0; i < 5; i++) { sum += soft3(p) * much; p = p * 2.17 + 3.1; much *= 0.52; } return sum; }
      void main() {
        vec3 d = normalize(way);
        float high = clamp(d.y, 0.0, 1.0);
        vec3 colour = mix(horizon, middle, smoothstep(0.0, 0.17, high));
        colour = mix(colour, zenith, smoothstep(0.12, 0.6, high));
        float toSun = max(dot(d, sunWay), 0.0);
        colour += sunColour * (pow(toSun, 6.0) * 0.28 + pow(toSun, 40.0) * 0.45) * sun;
        // long torn clouds, dark on top and lit from the low sun
        vec3 p = vec3(d.x * 2.6 + clock * (0.012 + storm * 0.5), d.y * 11.0, d.z * 2.6 + clock * 0.004);
        p.x += storm * sin(d.y * 14.0 + clock * 1.6) * 0.5;
        float body = cloudy(p + cloudy(p * 1.7) * (1.1 + storm));
        float thick = smoothstep(0.5 - storm * 0.14, 0.78, body) * smoothstep(0.015, 0.1, high) * smoothstep(0.75, 0.3, high);
        float under = smoothstep(0.02, 0.3, body - cloudy(p + vec3(0.0, -0.45, 0.0) + cloudy(p * 1.7) * 1.1) + 0.12);
        vec3 lit = mix(horizon * 0.8, sunColour * 1.05, pow(toSun, 3.0) * sun) * (0.5 + under * 0.8);
        colour = mix(colour, mix(zenith * 0.55, lit, smoothstep(0.85, 0.5, body)), thick * 0.92);
        float disc = dot(d, sunWay);
        float huge = step(sunEdge, 0.995);
        float spot = smoothstep(sunEdge, sunEdge + (1.0 - sunEdge) * 0.07, disc) * sun * (1.0 - thick * mix(0.7, 0.45, huge));
        float stripe = 0.8 + 0.2 * soft3(vec3(d.x * 40.0, d.y * 260.0, clock * 0.2));
        stripe *= 1.0 - huge * 0.3 * smoothstep(0.55, 0.75, soft3(vec3(d.x * 7.0 + clock * 0.05, d.y * 90.0, d.z * 7.0)));
        vec3 face = sunColour * mix(1.15 + 0.6 * smoothstep(0.99815, 0.99995, disc), 0.82 + 0.3 * smoothstep(sunEdge, 1.0, disc), huge) * stripe;
        colour = mix(colour, face, spot);
        colour += sunColour * huge * pow(toSun, 30.0) * 0.12;
        colour += sunColour * pow(toSun, 700.0) * 0.35 * sun;
        // stars high up
        vec3 cell = floor(d * 190.0);
        float star = step(0.9955, chance3(cell)) * smoothstep(0.3, 0.08, length(fract(d * 190.0) - 0.5)) * smoothstep(0.12, 0.4, high) * (1.0 - thick);
        colour += vec3(0.75, 0.9, 1.0) * star * (0.5 + 0.5 * sin(clock * 3.0 + chance3(cell + 3.0) * 40.0) + beat * 0.6);
        // falling stars: one after another
        if (falling > 0.001) {
          for (int i = 0; i < 4; i++) {
            float turn = clock * 0.62 + float(i) * 0.27;
            float share = fract(turn);
            float number = floor(turn) + float(i) * 17.0;
            vec2 from = vec2(chance3(vec3(number, 1.0, 2.0)) * 1.3 - 0.65, 0.3 + chance3(vec3(number, 5.0, 1.0)) * 0.25);
            vec2 along = normalize(vec2(chance3(vec3(number, 7.0, 4.0)) - 0.5, -0.42));
            vec2 at = vec2(atan(d.x, -d.z), d.y) - (from + along * share * 0.45);
            float back = dot(at, along);
            float aside = abs(at.x * along.y - at.y * along.x);
            float tail = smoothstep(-0.16, 0.0, back) * step(back, 0.0) * smoothstep(0.0028, 0.0, aside);
            float head = smoothstep(0.006, 0.0, length(at));
            colour += vec3(1.2, 1.5, 1.7) * (tail * 1.4 + head * 2.5) * sin(share * 3.14159) * falling * step(d.z, 0.0);
          }
        }
        colour += vec3(0.55, 0.6, 0.85) * flash * (0.25 + thick);
        colour = mix(colour, horizon * 0.55, smoothstep(0.0, -0.06, d.y));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = -2;

  return {dome, uniforms};
}

// ---- The equalizer: rows of swords in the sand ----

const PER_HALF = 20;
const BURIED = 16;

export function buildSwordRows(iron, {isTall}) {
  const count = PER_HALF * 2;
  const gap = isTall ? 0.5 : 1.45;
  const wide = isTall ? 0.55 : 1;
  const tallest = isTall ? 7 : 6.6;               // lower than his hands, so he and his sword stay seen
  const parts = [];
  // the blade below the guard, a ridge, the guard, the grip and the pommel
  const blade = new THREE.CylinderGeometry(0.5, 0.42, BURIED, 4, 1).scale(1, 1, 0.3).translate(0, -BURIED / 2, 0);
  parts.push(asPlate(blade, 0.3));
  parts.push(asPlate(new THREE.BoxGeometry(1.5, 0.22, 0.34), 0.75).translate(0, 0.08, 0));
  for (const half of [-1, 1]) parts.push(buildRivet(new THREE.Vector3(half * 0.76, 0.08, 0), 0.17));
  parts.push(asPlate(new THREE.CylinderGeometry(0.11, 0.13, 1.1, 8), 0.2).translate(0, 0.7, 0), asPlate(new THREE.OctahedronGeometry(0.26, 0), 0.8).translate(0, 1.45, 0));
  const body = new THREE.InstancedMesh(mergeGeometries(parts), iron, count);
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;

  // Light along both edges and down the middle, in steps like the lamps of a meter
  const strips = [-0.47, 0.47].map((x) => new THREE.BoxGeometry(0.11, BURIED, 0.13).translate(x, -BURIED / 2, 0));
  strips.push(new THREE.BoxGeometry(0.075, BURIED, 0.06).translate(0, -BURIED / 2 - 0.25, 0.16));
  const glowGeometry = mergeGeometries(strips);
  const levelList = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  glowGeometry.setAttribute("aLevel", levelList);
  const glow = new THREE.InstancedMesh(glowGeometry, new THREE.ShaderMaterial({
    uniforms: {beat: {value: 0}, high: {value: new THREE.Color()}, low: {value: new THREE.Color()}},
    vertexShader: "attribute float aLevel; varying float level, y; void main() { level = aLevel; y = position.y; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float beat; uniform vec3 high, low; varying float level, y;
      void main() {
        float up = clamp(1.0 + y / 10.0, 0.0, 1.0);
        float step_ = fract(y / 0.8);
        float lamp = smoothstep(0.08, 0.2, step_) * smoothstep(1.0, 0.86, step_);
        vec3 colour = mix(low, high, clamp(level * 1.25 - (1.0 - up) * 0.4, 0.0, 1.0));
        float shine = (0.5 + level * 1.05 + beat * 0.35) * (0.12 + 0.88 * lamp) * (0.55 + up * 0.6);
        gl_FragColor = vec4(colour * shine, 1.0);
      }`}), count);
  glow.frustumCulled = false;

  // A pool of light on the sand round each sword, and a spark that holds the last height
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 at; varying vec3 tint; void main() { at = uv * 2.0 - 1.0; tint = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 at; varying vec3 tint; void main() { float soft = max(0.0, 1.0 - length(at)); gl_FragColor = vec4(tint * soft * soft, 1.0); }"}), count);
  pool.frustumCulled = false;
  pool.renderOrder = 1;
  const peak = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.3, 0).scale(1.5, 0.55, 0.55), new THREE.MeshBasicMaterial(), count);
  peak.frustumCulled = false;
  const place = new THREE.Object3D();
  const tint = new THREE.Color();
  const group = new THREE.Group();
  group.add(body, glow, pool, peak);

  const spotList = Array.from({length: count}, (_, number) => {
    const side = number < PER_HALF ? -1 : 1;
    const step = number % PER_HALF;
    // a gap before him, and the swords beside the gap stay lower, so his breast and his sword are never covered
    const x = side * ((isTall ? 6.2 : 9.6) + step * gap);
    const share = (step + 0.5) / PER_HALF;
    return {x, z: (isTall ? 19 : 22) - share * share * (isTall ? 10 : 15), share: share * 0.93, turn: side * share * (isTall ? 0.4 : 0.7), tilt: Math.sin(number * 12.9) * 0.045,
            reach: tallest * (0.45 + 0.55 * clamp(step / 10))};
  });

  return {group, spotList,
    // `level(share, t)`: how loud that frequency is. `hidden`: how deep the sand has swallowed them, 0 to 1
    show(t, {level, beat, low, high, hidden = 0}) {
      glow.material.uniforms.beat.value = beat;
      glow.material.uniforms.low.value.copy(low);
      glow.material.uniforms.high.value.copy(high);
      spotList.forEach(({x, z, share, turn, tilt, reach}, index) => {
        const value = clamp(level(share, t));
        let held = value;
        for (let back = 1; back <= 6; back += 1) held = Math.max(held, clamp(level(share, t - back * 0.09)) - back * back * 0.012);
        const high_ = (1.4 + value ** 1.35 * reach + beat * 0.4) * (1 - hidden) - hidden * 3;
        place.position.set(x, high_, z);
        place.rotation.set(tilt, turn, tilt * 0.6);
        place.scale.set(wide, 1, wide);
        place.updateMatrix();
        body.setMatrixAt(index, place.matrix);
        glow.setMatrixAt(index, place.matrix);
        levelList.setX(index, value);
        place.position.set(x, 0.16, z);
        place.rotation.set(0, 0, 0);
        place.scale.setScalar((2 + value * 3.4) * wide);
        place.updateMatrix();
        pool.setMatrixAt(index, place.matrix);
        pool.setColorAt(index, tint.copy(low).lerp(high, value).multiplyScalar((0.1 + value * 0.75 + beat * 0.15) * (1 - hidden)));
        place.position.set(x, 1.4 + held ** 1.35 * reach + 2.1, z);
        place.rotation.set(0, turn, 0);
        place.scale.setScalar(hidden > 0.05 ? 0.001 : wide * 0.55);
        place.updateMatrix();
        peak.setMatrixAt(index, place.matrix);
        peak.setColorAt(index, tint.copy(high).multiplyScalar(0.55 + held * 0.6));
      });
      for (const mesh of [body, glow, pool, peak]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      levelList.needsUpdate = true;
    }};
}

// ---- Ruins and the things of human size ----

// Old sandstone: broad stains and layers of the rock, no fine speckle that would shimmer far away
function buildRuinStone(colour) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness: 0.92, flatShading: true});
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSpot; ${NOISE3}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float layer = soft3(vec3(vSpot.x * 0.3, vSpot.y * 2.6, vSpot.z * 0.3));
        float stain = soft3(vSpot * 0.8) * 0.65 + soft3(vSpot * 2.4) * 0.35;
        diffuseColor.rgb *= (0.55 + stain * 0.75) * (0.82 + layer * 0.36);`);
  };
  material.customProgramCacheKey = () => "ruin stone";

  return material;
}

export function buildRuins(random) {
  const group = new THREE.Group();
  const stone = buildRuinStone(0x8a6850);
  const shade = buildRuinStone(0x2a1b14);
  const stoneList = [];
  const jointList = [];
  // a drum of a column with its sixteen flutes; `broken` tears its upper end
  const drum = (radius, high, broken) => {
    const shape = new THREE.CylinderGeometry(radius * 0.97, radius, high, 64, 3);
    const spots = shape.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
      const angle = Math.atan2(z, x);
      const flute = Math.hypot(x, z) > radius * 0.5 ? 1 - 0.11 * Math.abs(Math.sin(angle * 8)) ** 0.6 : 1;
      const torn = broken && y > 0 ? (Math.sin(angle * 3 + radius * 9) * 0.3 + Math.sin(angle * 7) * 0.14 + 0.3) * high : 0;
      spots.setXYZ(index, x * flute, y - torn, z * flute);
    }
    shape.computeVertexNormals();
    return shape;
  };
  // the head of a column: a swelling cushion under a square slab
  const capital = (radius) => mergeGeometries([new THREE.CylinderGeometry(radius * 1.7, radius * 0.95, 0.75, 24).translate(0, 0.37, 0), new THREE.BoxGeometry(radius * 3.6, 0.6, radius * 3.6).translate(0, 1.04, 0),
                                                new THREE.TorusGeometry(radius * 1.02, 0.13, 6, 28).rotateX(Math.PI / 2)].map((shape) => shape.toNonIndexed()));
  const block = (x, y, z, w, h, d, turnY = 0, tilt = 0) => {
    const shape = new THREE.BoxGeometry(w, h, d, 2, 3, 2);
    const spots = shape.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const [px, py, pz] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
      const rough = Math.sin(px * 9.1 + py * 5.7 + pz * 7.3 + x) * 0.07;
      spots.setXYZ(index, px * (1 + rough), py * (1 + rough * 0.3), pz * (1 + rough));
    }
    shape.computeVertexNormals();
    shape.rotateZ(tilt).rotateY(turnY).translate(x, y, z);
    stoneList.push(shape);
  };
  // Pillars of drums, broken at different heights, and walls with window holes
  const spotList = [[-36, -8], [-42, -2], [31, -14], [38, -18], [45, -10], [-28, -34], [-20, -39], [25, -42], [52, 16], [-55, 20], [-47, -30], [60, -38], [-66, -12], [15, -60], [-8, -68], [34, 36], [-38, 38]];
  for (const [x, z] of spotList) {
    const foot = readDune(x, z) - 0.6;
    const isWall = random() < 0.35;
    if (isWall) {
      const turn = random() * 3;
      const [cos, sin] = [Math.cos(turn), -Math.sin(turn)];
      for (let column = 0; column < 7; column += 1) {
        const high = Math.round(2 + random() * 5);
        for (let row = 0; row < high; row += 1) {
          if ((column === 2 || column === 4) && (row === 1 || row === 2)) continue;
          const along = (column - 3) * 1.02 + (row % 2) * 0.22;
          block(x + cos * along, foot + 0.45 + row * 0.86, z + sin * along, 0.98, 0.83, 1.1, turn, (random() - 0.5) * 0.05);
        }
      }
    } else {
      const radius = 1.25;
      const drums = 2 + Math.floor(random() * 4);
      const whole = random() < 0.45;
      const lean = (random() - 0.5) * 0.1;
      for (let number = 0; number < drums; number += 1) {
        const at = [x - lean * number * 2 + (random() - 0.5) * 0.16, foot + 1.9 + number * 2.2, z + (random() - 0.5) * 0.16];
        stoneList.push(drum(radius, 2.02, !whole && number === drums - 1).rotateY(random() * 0.3).rotateZ(lean).translate(...at));
        jointList.push(new THREE.CylinderGeometry(radius * 0.8, radius * 0.8, 0.3, 16).translate(at[0], at[1] - 1.1, at[2]));
      }
      block(x, foot + 0.3, z, 4, 0.7, 4, 0.4);
      block(x, foot + 0.8, z, 3.1, 0.45, 3.1, 0.4);
      if (whole) stoneList.push(capital(radius).rotateZ(lean + (random() - 0.5) * 0.08).translate(x - lean * drums * 2, foot + 0.9 + drums * 2.2, z));
      else {
        stoneList.push(capital(radius).rotateZ(1.9).rotateY(random() * 6).translate(x + 3.8, readDune(x + 3.8, z) + 0.9, z + 1.5));
        stoneList.push(drum(radius, 2.02, false).rotateZ(Math.PI / 2).rotateY(random() * 3).translate(x - 3.4, readDune(x - 3.4, z) + 0.7, z + 2.4));
      }
    }
  }
  const stones = new THREE.Mesh(mergeGeometries(stoneList.map((shape) => (shape.index ? shape.toNonIndexed() : shape))), stone);
  stones.castShadow = stones.receiveShadow = true;
  const joints = new THREE.Mesh(mergeGeometries(jointList), shade);
  group.add(stones, joints);

  // Swords of human size stuck in the sand, and helmets of the fallen: they show how large he is
  const smallList = [];
  const sword = mergeGeometries([new THREE.BoxGeometry(0.11, 1.3, 0.04).translate(0, 0.5, 0), new THREE.BoxGeometry(0.46, 0.07, 0.09).translate(0, 1.15, 0),
                                 new THREE.CylinderGeometry(0.035, 0.035, 0.32, 6).translate(0, 1.33, 0), new THREE.SphereGeometry(0.07, 8, 6).translate(0, 1.52, 0)]);
  const cap = new THREE.SphereGeometry(0.28, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  for (let number = 0; number < 260; number += 1) {
    const angle = random() * Math.PI * 2;
    const far = 8.5 + random() ** 1.3 * 40;
    const [x, z] = [Math.sin(angle) * far, Math.cos(angle) * far];
    const size = 0.75 + random() * 0.45;
    const shape = (number % 5 ? sword : cap).clone().scale(size, size, size).rotateZ((random() - 0.5) * 0.9).rotateX((random() - 0.5) * 0.7).rotateY(random() * 6);
    smallList.push(shape.translate(x, readDune(x, z), z));
  }
  const small = new THREE.Mesh(mergeGeometries(smallList.map((shape) => (shape.index ? shape.toNonIndexed() : shape))),
                               new THREE.MeshStandardMaterial({color: 0x565c66, metalness: 0.85, roughness: 0.38}));
  small.castShadow = small.receiveShadow = true;
  group.add(small);

  return group;
}

// ---- Flames on the sand, and embers in the air ----

export function buildFlames(random, count = 230) {
  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const dataList = new Float32Array(count * 4);
  const shineList = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  const list = [];
  for (let number = 0; number < count; number += 1) {
    // patches of a few tongues each
    if (number % 5 === 0) {
      const angle = random() * Math.PI * 2;
      const far = number < 40 ? 6 + random() * 3 : 24 + random() ** 1.4 * 90;
      list.patch = [Math.sin(angle) * far, Math.cos(angle) * far - (number < 40 ? 0 : 6), random()];
    }
    const [px, pz, band] = list.patch;
    const [x, z] = [px + (random() - 0.5) * 2.6, pz + (random() - 0.5) * 2.6];
    list.push({x, z, band, size: (number < 40 ? 0.9 : 1.3) * (0.5 + random())});
    dataList.set([random(), list.at(-1).size, band, random()], number * 4);
  }
  geometry.setAttribute("aData", new THREE.InstancedBufferAttribute(dataList, 4));
  geometry.setAttribute("aShine", shineList);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {clock: {value: 0}},
    vertexShader: `attribute vec4 aData; attribute float aShine; varying vec2 at; varying float seed, shine;
      void main() {
        at = uv; seed = aData.x; shine = aShine;
        vec4 foot = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float size = aData.y * (0.35 + aShine * 1.5);
        vec3 up = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
        vec3 aside = normalize(cross(up, vec3(0.0, 0.0, 1.0)));
        foot.xyz += aside * position.x * size * 1.1 + up * (position.y - 0.08) * size * 2.6;
        gl_Position = projectionMatrix * foot;
      }`,
    fragmentShader: `uniform float clock; varying vec2 at; varying float seed, shine; ${NOISE3}
      void main() {
        float run = soft3(vec3(at.x * 3.5, at.y * 3.0 - clock * 3.6, seed * 30.0 + clock * 0.7)) * 0.65 + soft3(vec3(at.x * 8.0, at.y * 7.0 - clock * 7.0, seed * 9.0)) * 0.35;
        float x = (at.x - 0.5) * 2.0 + (run - 0.5) * at.y * 1.7;
        float shape = smoothstep(1.0, 0.15, abs(x) + at.y * 0.85) * smoothstep(0.0, 0.1, at.y);
        float body = smoothstep(0.28, 0.75, shape * (0.45 + run * 1.1));
        vec3 colour = mix(vec3(0.85, 0.09, 0.0), vec3(1.7, 0.62, 0.08), smoothstep(0.35, 0.9, shape * run * 1.7));
        gl_FragColor = vec4(colour * body * (0.45 + shine * 0.8), 1.0);
      }`}), count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const place = new THREE.Object3D();
  list.forEach(({x, z}, index) => {
    place.position.set(x, readDune(x, z), z);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  });

  return {mesh, show(t, {level, beat, burn}) {
    mesh.material.uniforms.clock.value = t;
    list.forEach(({band}, index) => shineList.setX(index, clamp((level(band) * 0.8 + beat * 0.45) * burn)));
    shineList.needsUpdate = true;
  }};
}

// Embers that rise from the sand without end; `way` is how far the song has carried them
export function buildEmbers(random, count = 1500) {
  const list = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) list.set([(random() - 0.5) * 130, random(), (random() - 0.6) * 110 + 10], index * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {way: {value: 0}, shine: {value: 1}, beat: {value: 0}, high: {value: 1080}},
    vertexShader: `uniform float way, beat, high; varying float fade;
      void main() {
        float share = fract(position.y * 7.0 + way * (0.05 + position.y * 0.07));
        vec3 place = vec3(position.x + sin(way * 0.9 + position.y * 40.0) * 2.0 + share * 9.0, share * share * 34.0 + share * 4.0, position.z + cos(way * 0.7 + position.x) * 1.5);
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        fade = sin(share * 3.14159) * (0.4 + fract(position.y * 91.0));
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((0.1 + fract(position.y * 33.0) * 0.2) * (1.0 + beat * 0.9) * high / -seen.z, 0.0, 14.0);
      }`,
    fragmentShader: `uniform float shine; varying float fade;
      void main() { float soft = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(vec3(2.4, 0.8, 0.14) * soft * fade * shine, 1.0); }`}));
  points.frustumCulled = false;

  return points;
}

// ---- The guests of the calm parts ----

export function buildVultures(random, count = 11) {
  const wing = (side) => {
    const shape = new THREE.Shape([[0, 0.45], [1.2, 0.75], [2.6, 0.5], [3.7, 0.75], [3.4, 0.25], [3.8, 0.05], [3.2, -0.1], [3.4, -0.4], [2.6, -0.35], [1.3, -0.6], [0, -0.35]].map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).scale(side, 1, 1);
  };
  const material = new THREE.MeshBasicMaterial({color: 0x120a0a, side: THREE.DoubleSide});
  const group = new THREE.Group();
  const birdList = Array.from({length: count}, (_, number) => {
    const bird = new THREE.Group();
    const wings = [wing(1), wing(-1)].map((shape) => new THREE.Mesh(shape, material));
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 4, 8).rotateX(Math.PI / 2), material);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6).translate(0, 0.08, 1.05), material);
    bird.add(...wings, body, head);
    group.add(bird);
    return {bird, wings, phase: random() * 7, far: 11 + random() * 13, high: 27 + random() * 9 + (number % 3) * 2};
  });
  return {group, show(t, {beat}) {
    birdList.forEach(({bird, wings, phase, far, high}, number) => {
      const angle = t * (0.34 + (number % 4) * 0.03) + phase;
      bird.position.set(Math.cos(angle) * far, high + Math.sin(t * 0.7 + phase) * 1.2, Math.sin(angle) * far * 0.7 - 6);
      bird.rotation.set(0, -angle, 0.35, "YXZ");
      const flap = Math.sin(t * 4.2 + phase) * 0.28 + beat * 0.45 - 0.1;
      wings[0].rotation.z = flap;
      wings[1].rotation.z = -flap;
      bird.scale.setScalar(0.85);
    });
  }};
}

// Camels with riders and banners, small and far, walking along the dunes
export function buildCaravan(random) {
  const material = new THREE.MeshStandardMaterial({color: 0x1a0f0c, roughness: 0.9});
  const group = new THREE.Group();
  const rod = (from, to, thick) => {
    const way = new THREE.Vector3().subVectors(to, from);
    const shape = new THREE.CylinderGeometry(thick * 0.7, thick, way.length(), 6);
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
    return shape.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  };
  const at = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const trunk = mergeGeometries([new THREE.SphereGeometry(1, 12, 9).scale(1.45, 0.75, 0.55).translate(0, 2.3, 0), new THREE.SphereGeometry(0.62, 10, 8).translate(-0.1, 2.95, 0),
                                 rod(at(1.1, 2.4), at(2.05, 3.6), 0.27), new THREE.SphereGeometry(0.3, 8, 6).scale(1.7, 0.9, 0.8).translate(2.35, 3.7, 0),
                                 rod(at(-0.1, 3.3), at(0.05, 4.35), 0.26), new THREE.SphereGeometry(0.25, 8, 6).translate(0.08, 4.6, 0)]);
  const walkerList = Array.from({length: 9}, (_, number) => {
    const camel = new THREE.Group();
    camel.add(new THREE.Mesh(trunk, material));
    const legs = [[0.85, 0.3], [0.85, -0.3], [-0.85, 0.3], [-0.85, -0.3]].map(([x, z]) => {
      const leg = new THREE.Mesh(rod(at(0, 0), at(0, -2.1), 0.14), material);
      leg.position.set(x, 2.1, z);
      camel.add(leg);
      return leg;
    });
    if (number % 3 === 0) camel.add(new THREE.Mesh(mergeGeometries([rod(at(-0.5, 2.5), at(-0.6, 6.6), 0.06), new THREE.PlaneGeometry(1.7, 0.9).translate(-1.45, 6.1, 0)]), material));
    camel.scale.setScalar(0.95 + random() * 0.15);
    group.add(camel);
    return {camel, legs, place: number * 6 + random() * 2, phase: random() * 6};
  });
  return {group, show(t, {side}) {
    walkerList.forEach(({camel, legs, place, phase}) => {
      const x = side * (52 - place - (t % 40) * 0.9);
      const z = -52 + Math.sin(x * 0.05) * 6;
      camel.position.set(x, readDune(x, z) - 0.15, z);
      camel.rotation.set(0, side > 0 ? Math.PI : 0, 0);
      legs.forEach((leg, number) => { leg.rotation.z = Math.sin(t * 3 + phase + (number % 2) * Math.PI + (number > 1 ? 1.5 : 0)) * 0.32; });
    });
  }};
}

export function buildDustDevils(count = 4) {
  const uniforms = {clock: {value: 0}, shine: {value: 1}};
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms,
    vertexShader: `uniform float clock; varying vec2 at; varying vec3 seen, turned;
      void main() {
        at = uv;
        vec3 p = position;
        p.x += sin(p.y * 0.22 + clock * 2.1 + modelMatrix[3].x) * p.y * 0.08;
        p.z += cos(p.y * 0.27 + clock * 1.7) * p.y * 0.06;
        vec4 place = modelViewMatrix * vec4(p, 1.0); seen = place.xyz; turned = normalMatrix * normal; gl_Position = projectionMatrix * place;
      }`,
    fragmentShader: `uniform float clock, shine; varying vec2 at; varying vec3 seen, turned; ${NOISE3}
      void main() {
        float turn = at.x * 6.28318 + at.y * 9.0 - clock * 6.0;
        float body = soft3(vec3(cos(turn) * 2.4, at.y * 7.0 - clock * 1.3, sin(turn) * 2.4)) * 0.65 + soft3(vec3(cos(turn) * 6.0, at.y * 19.0, sin(turn) * 6.0)) * 0.35;
        float side = abs(dot(normalize(turned), normalize(-seen)));
        float cover = smoothstep(0.35, 0.72, body) * smoothstep(0.05, 0.55, side) * smoothstep(1.0, 0.55, at.y) * smoothstep(0.0, 0.06, at.y);
        vec3 colour = mix(vec3(0.75, 0.3, 0.1), vec3(0.2, 0.17, 0.2), at.y) * (0.6 + body);
        gl_FragColor = vec4(colour, cover * 0.85 * shine);
      }`});
  const group = new THREE.Group();
  const shape = new THREE.CylinderGeometry(4.2, 0.6, 26, 36, 24, true).translate(0, 13, 0);
  const list = Array.from({length: count}, (_, number) => {
    const devil = new THREE.Mesh(shape, material);
    group.add(devil);
    return {devil, number};
  });
  return {group, show(t) {
    uniforms.clock.value = t;
    for (const {devil, number} of list) {
      const side = number % 2 ? 1 : -1;
      const x = side * (22 + number * 6) + Math.sin(t * 0.33 + number * 2) * 7;
      const z = -20 - number * 9 + Math.cos(t * 0.27 + number) * 8;
      devil.position.set(x, readDune(x, z), z);
      devil.scale.setScalar(0.75 + number * 0.17);
      devil.rotation.y = t * 2.4;
    }
  }};
}

// Glass grown where lightning struck, and the bolts, one on every other beat
export function buildGlassStorm(random) {
  const group = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({color: 0x1c6a70, roughness: 0.04, metalness: 0.35, emissive: 0x053c48, emissiveIntensity: 1, clearcoat: 1, flatShading: true, transparent: true, opacity: 0.86});
  const spotList = [[-40, -4], [44, -6], [-31, -30], [24, -36], [52, 10]];
  // crystals of six sides with a pointed end, thick at the foot, growing out of a few knots
  const shardList = spotList.flatMap(([x, z]) => Array.from({length: 34}, () => {
    const long = 0.6 + random() ** 2.4 * 3.6;
    const thick = 0.14 + long * 0.09;
    const crystal = mergeGeometries([new THREE.CylinderGeometry(thick, thick * 1.15, long, 6, 1, true).translate(0, long / 2, 0), new THREE.ConeGeometry(thick, thick * 2.4, 6).translate(0, long + thick * 1.2, 0)]);
    return crystal.rotateY(random() * 3).rotateZ((random() - 0.5) * 1.1).rotateX((random() - 0.5) * 1.1)
      .translate(x + (random() - 0.5) * 3, readDune(x, z) - 0.4, z + (random() - 0.5) * 3).toNonIndexed();
  }));
  group.add(new THREE.Mesh(mergeGeometries(shardList), glass));
  const boltList = Array.from({length: 10}, (_, number) => {
    const [x, z] = spotList[number % spotList.length];
    const bolt = buildLightning(new THREE.Vector3(x * 2 + (random() - 0.5) * 16, 140, z - 70), new THREE.Vector3(x, readDune(x, z) + 1, z), random);
    group.add(bolt);
    return bolt;
  });
  return {group, show({beatNumber, age, beat}) {
    glass.emissiveIntensity = 0.45 + beat * 1.2;
    const struck = beatNumber % 2 === 0 && age < 0.22 && !(age > 0.07 && age < 0.11);
    boltList.forEach((bolt, number) => { bolt.visible = struck && (beatNumber / 2) % boltList.length === number; });
    return struck ? Math.exp(-age * 9) : 0;
  }};
}
