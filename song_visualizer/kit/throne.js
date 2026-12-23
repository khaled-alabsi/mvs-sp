// A vast dark gothic throne hall: walls of single blocks, clustered pillars, pointed arches and ribs, stained-glass windows that are an equalizer, a
// rose window, an iron-bound gate and a polished floor that mirrors it all. Every stone knows how to fly out of its place and back, and the middle of
// the floor breaks into slabs over a lake of molten gold.
//
// The nave lies along z, the gate and the rose are at z = FAR, and the crown hangs over z = 0.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

export const FAR = -88;
export const NEAR = 56;
export const WALL = 31;
export const PILLAR_X = 18;
const PILLAR_Z = [36, 18, 0, -18, -36, -54, -72];
export const WINDOW_Z = [27, 9, -9, -27, -45, -63, -79];
const HOLE_R = 17;                 // of the floor that breaks
const GRAVITY = 16;

export const NOISE = `
  float thChance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float thSoft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(thChance(i), thChance(i + vec2(1, 0)), f.x), mix(thChance(i + vec2(0, 1)), thChance(i + vec2(1, 1)), f.x), f.y); }
  float thCloud(vec2 p) { return thSoft(p) * 0.5 + thSoft(p * 2.13 + 3.0) * 0.27 + thSoft(p * 4.31 + 7.0) * 0.15 + thSoft(p * 8.9) * 0.08; }`;

// Dressed stone, its grain and pits worked out from where on the block it is, so it stays with a block that flies
export function buildHallStone(colour, roughness = 0.82) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness, metalness: 0.08});
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRock;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vRock = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + float(gl_InstanceID % 97) * vec3(1.7, 2.3, 3.1);
        #else
          vRock = position;
        #endif`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRock; float rockHigh;\n${NOISE}
      vec3 rockBump(vec3 spot, vec3 side, float high) {
        vec3 dx = dFdx(spot), dy = dFdy(spot);
        vec3 r1 = cross(dy, side), r2 = cross(side, dx);
        float det = dot(dx, r1);
        vec3 bent = abs(det) * side - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
        float long_ = length(bent);
        return long_ > 1e-7 ? bent / long_ : side;
      }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 one = vRock.xy + vRock.z * 0.73, two = vRock.zy - vRock.x * 0.61;
        float big = thCloud(one * 0.55), mid = thSoft(two * 2.7), fine = thSoft(one * 11.0);
        rockHigh = big * 0.75 + mid * 0.22 + fine * 0.07;
        diffuseColor.rgb *= 0.45 + big * 0.95 + (fine - 0.5) * 0.25;
        diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.55, 0.85, thSoft(vec2(vRock.x * 2.2 + vRock.z * 2.2, vRock.y * 0.18)));`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = rockBump(-vViewPosition, normal, rockHigh * 0.38);");
  };
  material.customProgramCacheKey = () => "hall stone";

  return material;
}

// Pieces that stand in their places and can be thrown out of them. `list` holds {at, turn, size, late, speed, spin}: `late` is how long after the
// blast starts the piece is hit, `speed` how it flies off, `spin` how it tumbles.
// In a ruined hall a piece stands while it is lower than the broken top of the wall there; higher, a block of `ruin` "rubble" lies on the floor
// beside its wall, and any other piece is gone.
function buildPieces(shape, material, list, {falls = GRAVITY, casts = true, ruin = "hide", only = "", atBlast = false} = {}) {
  const mesh = new THREE.InstancedMesh(shape, material, list.length);
  mesh.frustumCulled = false;
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  const place = new THREE.Object3D();
  const tumble = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const home = new THREE.Quaternion();
  let wasStill = false;
  let wasRuin = false;
  const chance = (number) => ((Math.sin(number * 91.7) * 43758.5453) % 1 + 1) % 1;
  const poseRuin = () => {
    list.forEach((piece, index) => {
      const {x, y, z} = piece.at;
      // beside a window the wall stands higher than the glass that is left in it
      const atWindow = Math.abs(x) > 28 && WINDOW_Z.some((windowZ) => Math.abs(z - windowZ) < 7.5);
      const broken = Math.max(atWindow ? 25 : 0, 17 + 11 * Math.sin(z * 0.13 + Math.sign(x) * 2) + 7 * Math.sin(z * 0.41 + x * 0.3)) + (chance(index) - 0.5) * 3;
      place.position.copy(piece.at);
      place.scale.copy(piece.size ?? {x: 1, y: 1, z: 1});
      place.quaternion.setFromEuler(piece.turn ?? euler.set(0, 0, 0));
      // nothing stands behind a ruined wall, so its blocks close their joints, which would else show the sky as thin bright lines
      if (ruin === "rubble" && y <= broken) place.scale.addScalar(0.2);
      if (y > broken) {
        const isEnd = Math.abs(x) < 26;
        if (ruin !== "rubble" || chance(index + 7) < 0.45 || Math.abs(x) < 12) place.scale.setScalar(0);
        else {
          place.position.set(isEnd ? x : x * (0.66 + chance(index + 1) * 0.3), 0.5 + chance(index + 2) * 1.3, z + (isEnd ? (z < 0 ? 4 : -4) * (1 + chance(index + 3) * 3) : (chance(index + 3) - 0.5) * 7));
          place.quaternion.setFromEuler(euler.set(chance(index + 4) * 3, chance(index + 5) * 3, chance(index + 6) * 3));
          place.scale.multiplyScalar(0.8);
        }
      }
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  mesh.pose = (age, back, isRuin = false) => {
    if (isRuin) {
      if (!wasRuin) poseRuin();
      wasRuin = true;
      return;
    }
    const isStill = age < 0 || back >= 1;
    if (isStill && wasStill && !wasRuin) return;
    wasStill = isStill;
    wasRuin = false;
    list.forEach((piece, index) => {
      const a = isStill ? 0 : Math.max(0, age - piece.late);
      const keep = 1 - back;
      place.position.copy(piece.at);
      place.scale.copy(piece.size ?? {x: 1, y: 1, z: 1});
      home.setFromEuler(piece.turn ?? euler.set(0, 0, 0));
      place.quaternion.copy(home);
      if (a > 0 && back > 0) {
        // while the hall heals, a piece closes in from just outside and above its place: never from where the blast left it, which may be right
        // before the camera
        const away = keep * keep;
        place.position.x += piece.at.x * 0.5 * away;
        place.position.y += (piece.at.y * 0.4 + 6) * away;
      } else if (a > 0) {
        const ground = Math.min(piece.at.y, piece.rest ?? 1.1);
        const drop = piece.at.y + piece.speed.y * a - 0.5 * (piece.falls ?? falls) * a * a;
        // where it lands, it stays
        const fall = piece.falls ?? falls;
        const landed = fall > 0 ? (piece.speed.y + Math.sqrt(Math.max(0, piece.speed.y ** 2 + 2 * fall * (piece.at.y - ground)))) / fall : 99;
        const flown = Math.min(a, landed);
        place.position.x += piece.speed.x * flown * keep;
        place.position.z += piece.speed.z * flown * keep;
        place.position.y = mix(piece.at.y, Math.max(ground, drop), keep);
        tumble.setFromEuler(euler.set(piece.spin.x * flown * keep, piece.spin.y * flown * keep, piece.spin.z * flown * keep));
        place.quaternion.multiply(tumble);
      }
      // a set that is only the whole thing, or only its flying pieces, is out of sight the rest of the time. With `atBlast` the whole thing gives
      // way to its pieces as the blast starts, before each of them leaves its place
      const isBroken = atBlast ? !isStill && age >= 0 : a > 0;
      if ((only === "still" && isBroken) || (only === "flying" && !isBroken)) place.scale.setScalar(0);
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  mesh.pose(-1, 1);

  return mesh;
}

// A pointed arch from x = -half to half, springing at y = 0 and reaching `rise`: points along one of its halves, from the foot to the tip
function archPoints(half, rise, count = 24) {
  // an arch wider than it is high cannot be pointed with round sides: it is flattened, so that it still meets in the middle
  if (rise < half) return Array.from({length: count + 1}, (_, index) => [-half * (1 - index / count), rise * Math.sin((index / count) * Math.PI / 2) ** 0.8]);
  const radius = (half * half + rise * rise) / (2 * half);
  const reach = Math.asin(Math.min(1, rise / radius));
  return Array.from({length: count + 1}, (_, index) => {
    const angle = (index / count) * reach;
    return [-half + radius * (1 - Math.cos(angle)), radius * Math.sin(angle)];
  });
}
const archTube = (half, rise, thick, side) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPoints(half, rise).map(([x, y]) => new THREE.Vector3(side < 0 ? x : -x, y, 0))), 24, thick, 8);
const GLASS = `
  vec3 glassColour(float pick) {
    if (pick < 0.3) return vec3(0.03, 0.09, 0.75);
    if (pick < 0.52) return vec3(0.62, 0.015, 0.05);
    if (pick < 0.68) return vec3(0.28, 0.04, 0.55);
    if (pick < 0.82) return vec3(0.0, 0.34, 0.36);
    return vec3(0.95, 0.46, 0.03);
  }`;

// The stained glass of the side windows. Each window has a band: its panes light up from the sill as high as the band is loud
function buildWindowGlass(random) {
  const list = [-1, 1].flatMap((side) => WINDOW_Z.map((z, number) => ({side, z, band: number * 2 + (side > 0 ? 1 : 0)})));
  const shape = new THREE.PlaneGeometry(8, 30, 1, 1).translate(0, 15, 0);
  shape.setAttribute("aBand", new THREE.InstancedBufferAttribute(new Float32Array(list.map((item) => item.band)), 1));
  // `march`: an army passes outside, `travel` how far it has come; `see`: the panes turn clear, for a look in from outside; `wide`: the hall is seen
  // from far off, so the lit part of a window stands harder against the dark part
  const uniforms = {levelList: {value: new Float32Array(16)}, broken: {value: 0}, fire: {value: 0}, clock: {value: 0}, beat: {value: 0},
                    march: {value: 0}, travel: {value: 0}, see: {value: 0}, wide: {value: 0}, ruin: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, transparent: true,
    vertexShader: `attribute float aBand; varying vec2 at; flat varying float band; varying float along;
      void main() { at = position.xy; band = aBand; along = (instanceMatrix * vec4(position, 1.0)).z; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float levelList[16], broken, fire, clock, beat, march, travel, see, wide, ruin; varying vec2 at; flat varying float band; varying float along; ${NOISE} ${GLASS}
      // shadows of helmets, shoulders and spears that pass behind the glass, and their torches
      vec2 army(float z, float high) {
        float shade = 0.0, glow = 0.0;
        for (int row = 0; row < 2; row++) {
          float step_ = 3.4 + float(row) * 1.3;
          float u = (z + travel * (1.0 - float(row) * 0.25) + float(row) * 1.9) / step_;
          float one = thChance(vec2(floor(u), float(row) + 3.0));
          float x = (fract(u) - 0.5) * step_;
          float top = 7.2 + one * 2.2 - float(row) * 0.8 + beat * 0.5 * step(0.5, one);
          // a round brimmed helm with a low comb, broad shoulders and a ragged cloak; no pointed head (see crown-army.js)
          float head = smoothstep(0.66, 0.56, length(vec2(x, (high - top) * 1.15))) * step(top - 0.15, high);
          head = max(head, smoothstep(1.0, 0.9, length(vec2(x / 0.85, (high - top) * 6.0))));
          head = max(head, smoothstep(0.05, 0.0, abs(x) - 0.34) * step(top - 1.0, high) * step(high, top));
          head = max(head, smoothstep(1.05, 0.92, length(vec2(x * 0.72, (high - top + 1.15) * 1.7))));
          float cloak = smoothstep(0.12, 0.0, abs(x) - mix(1.35, 0.8, clamp(high / (top - 1.0), 0.0, 1.0)) - (thSoft(vec2(high * 2.2, u * 7.0)) - 0.5) * 0.35) * step(high, top - 1.0);
          float spear = smoothstep(0.16, 0.09, abs(x - 1.05 - (high - 8.0) * 0.07)) * step(high, top + 7.0) + smoothstep(0.1, 0.0, abs(x - 1.05 - (high - 8.0) * 0.07) - max(0.0, top + 8.3 - high) * 0.28) * step(top + 7.0, high);
          shade = max(shade, max(head, max(cloak, spear)) * (row == 0 ? 1.0 : 0.7));
          if (one > 0.62) {
            vec2 off = vec2(x + 1.0, high - top - 2.0);
            glow += exp(-dot(off, off) * 0.55) * (0.7 + thSoft(vec2(clock * 8.0, floor(u))) * 0.7);
          }
        }
        return vec2(shade, glow);
      }
      void main() {
        // the pointed head
        float over = at.y - 22.0;
        float radius = (16.0 + 64.0) / 8.0;
        if (over > 0.0 && length(vec2(abs(at.x) + radius - 4.0, over)) > radius) discard;
        // leaded panes: diamonds, two tall lancets and a round at the top
        vec2 pane = vec2(at.x + at.y * 0.55, at.x - at.y * 0.55) / 1.55;
        vec2 cell = floor(pane), in_ = fract(pane);
        float lead = min(min(in_.x, 1.0 - in_.x), min(in_.y, 1.0 - in_.y));
        float round_ = length(at - vec2(0.0, 24.0));
        float one = thChance(cell + band * 13.1);
        if (round_ < 3.0) {
          float turn = atan(at.y - 24.0, at.x) * 8.0 / 6.2832;
          cell = vec2(floor(turn), floor(round_ / 1.5));
          lead = min(min(fract(turn), 1.0 - fract(turn)) * round_ * 0.5, min(fract(round_ / 1.5), 1.0 - fract(round_ / 1.5)));
          one = thChance(cell + band * 7.7);
        }
        float bars = min(min(abs(at.x), abs(abs(at.x) - 3.75)), min(abs(round_ - 3.1), abs(fract(at.y / 5.5 + 0.5) - 0.5) * 5.5 + step(21.0, at.y) * 9.0));
        if (broken > 0.0 && ruin < 0.5 && thChance(cell * 1.3 + band) < broken * 1.15 - smoothstep(0.0, 3.6, abs(at.x)) * 0.15) discard;
        // in the ruin a jagged stump of glass is left in each window, in one piece with its sill
        if (ruin > 0.5 && at.y > 5.0 + thSoft(vec2(at.x * 0.45 + band * 7.0, band)) * 9.0 + abs(fract(at.x * 0.55 + band * 0.3) - 0.5) * 5.0) discard;
        float level = levelList[int(band + 0.5)];
        float high = (cell.x - cell.y) * 1.55 / 1.1 * 0.5 + 0.7;
        if (round_ < 3.0) high = 24.0;
        float lit = smoothstep(-1.2, 0.3, level * 30.0 - high);
        float crest = lit * smoothstep(3.5, 0.0, level * 30.0 - high);
        float ripple = 0.75 + 0.5 * thSoft(at * 3.3 + one * 20.0);
        vec3 colour = glassColour(fract(one + band * 0.173)) * ripple * (mix(0.11, 0.045, wide) + lit * (0.95 + beat * 0.55 + wide * 0.55));
        colour += mix(vec3(0.9, 0.5, 0.15), vec3(0.8, 0.9, 1.0), one) * crest * (0.55 + wide * 0.8) * ripple;
        colour = mix(colour, vec3(1.0, 0.28, 0.03) * ripple * (0.4 + thCloud(at * 0.3 - vec2(0.0, clock * 2.0))), fire * 0.55);
        if (march > 0.001) {
          vec2 host = army(along, at.y);
          colour = mix(colour, colour * 0.3 + vec3(1.3, 0.42, 0.04) * (0.35 + exp(-at.y * 0.09)) * (0.7 + beat * 0.6), march * 0.55 * smoothstep(22.0, 4.0, at.y));
          colour += vec3(2.2, 0.85, 0.12) * host.y * march;
          colour *= 1.0 - host.x * march * 0.96;
        }
        float line = smoothstep(0.035, 0.1, lead) * smoothstep(0.1, 0.2, bars);
        gl_FragColor = vec4(mix(vec3(0.006, 0.005, 0.008), colour, line), mix(1.0, mix(0.9, 0.22, line), see));
      }`});
  const mesh = new THREE.InstancedMesh(shape, material, list.length);
  const place = new THREE.Object3D();
  list.forEach(({side, z}, index) => {
    place.position.set(side * (WALL - 0.4), 10, z);
    place.rotation.set(0, -side * Math.PI / 2, 0);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  });
  mesh.frustumCulled = false;

  return {mesh, uniforms, list};
}

// The rose window: sixteen petals, each as long in light as its band is loud
function buildRose() {
  const uniforms = {levelList: {value: new Float32Array(16)}, broken: {value: 0}, fire: {value: 0}, clock: {value: 0}, beat: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(12, 96), new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: "varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float levelList[16], broken, fire, clock, beat; varying vec2 at; ${NOISE} ${GLASS}
      void main() {
        float far_ = length(at) / 12.0, turn = fract(atan(at.x, at.y) / 6.2832 + 1.0 / 32.0) * 16.0;
        float petal = floor(turn), across = fract(turn) - 0.5;
        float ringAt = far_ * 9.0;
        vec2 cell = vec2(petal * 3.0 + floor((across + 0.5) * 3.0), floor(ringAt));
        float one = thChance(cell + 3.7);
        if (broken > 0.0 && thChance(cell * 1.7) < broken * 1.1) discard;
        float share = petal < 8.0 ? petal / 8.0 : (16.0 - petal) / 8.0;
        float level = levelList[int(share * 15.0 + 0.5)];
        float lit = smoothstep(-0.04, 0.04, 0.24 + level * 0.72 - far_);
        float ripple = 0.7 + 0.6 * thSoft(at * 2.6 + one * 9.0);
        vec3 colour = glassColour(fract(floor(ringAt / 2.0) * 0.31 + mod(petal, 2.0) * 0.27 + 0.02)) * ripple * (0.13 + lit * (1.1 + beat * 0.6));
        colour += vec3(1.0, 0.72, 0.35) * smoothstep(0.07, 0.0, abs(0.24 + level * 0.72 - far_)) * 0.8;
        // tracery of stone and lead
        float petalEdge = (0.5 - abs(across)) * far_ * 4.7;
        float tip = abs(far_ - 0.82 - 0.1 * cos(across * 3.14159));
        float stone = smoothstep(0.035, 0.07, petalEdge) * smoothstep(0.008, 0.018, tip) * smoothstep(0.01, 0.022, abs(far_ - 0.22)) * smoothstep(0.008, 0.018, abs(far_ - 0.5 - 0.06 * cos(across * 6.2832)));
        float lead = smoothstep(0.03, 0.09, min(fract(ringAt), 1.0 - fract(ringAt))) * smoothstep(0.02, 0.07, min(fract((across + 0.5) * 3.0), 1.0 - fract((across + 0.5) * 3.0)));
        if (far_ < 0.2) { colour = vec3(1.0, 0.55, 0.12) * (0.5 + beat) * (0.6 + 0.6 * thSoft(at * 3.0)); stone = smoothstep(0.01, 0.025, abs(far_ - 0.09)) * smoothstep(0.02, 0.06, abs(across)); lead = 1.0; }
        colour = mix(colour, vec3(1.0, 0.28, 0.03) * (0.3 + thCloud(at * 0.4 - vec2(0.0, clock * 2.0))), fire * 0.5);
        gl_FragColor = vec4(mix(vec3(0.014, 0.012, 0.018), colour, stone * lead), 1.0);
      }`}));

  return {mesh, uniforms};
}

// Planks of old wood bound with iron, for one half of the gate
function buildDoor(side, wood, iron) {
  const door = new THREE.Group();
  const outline = new THREE.Shape();
  const points = archPoints(9, 11);
  outline.moveTo(0, 0);
  outline.lineTo(9, 0);
  outline.lineTo(9, 13);
  for (const [x, y] of points) outline.lineTo(-x, 13 + y);        // from the right foot of the arch to its tip in the middle
  outline.lineTo(0, 0);
  const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, {depth: 0.8, bevelEnabled: false}), wood);
  door.add(slab);
  const bandList = [];
  for (const y of [2.5, 7.5, 12.5, 17]) {
    const long = y > 16 ? 7 : 8.8;
    // each band in two halves with their rivets, hinged where they are nailed, so a blow can bend them away
    for (const half of [0, 1]) {
      const band = new THREE.Group();
      band.add(new THREE.Mesh(new THREE.BoxGeometry(long / 2, 0.7, 0.3).translate(long / 4, 0, 1), iron));
      for (let x = 0.5; x < long / 2; x += 1.1) band.add(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 8).rotateX(Math.PI / 2).translate(x, 0, 1.35), iron));
      band.position.set(half * long / 2, y, 0);
      door.add(band);
      bandList.push({band, half, y});
      // the same iron on the outer face
      door.add(new THREE.Mesh(new THREE.BoxGeometry(long / 2, 0.7, 0.3).translate(long / 4 + half * long / 2, y, -0.12), iron));
    }
  }
  // the planks split: jagged slits of the fire outside, more of them with every blow
  const slit = new THREE.MeshBasicMaterial({color: new THREE.Color(2.1, 0.75, 0.1), side: THREE.DoubleSide});
  const slitList = [[7.9, 9, 9], [8.6, 4, 6], [5.6, 12, 7], [6.8, 3, 4], [4.2, 6, 8], [8.2, 15, 5], [2.4, 11, 6], [7.2, 17, 4], [3.4, 2, 5]].map(([x, y, high], number) => {
    // a split along the grain of a plank, cut right through, with a splintered edge
    const points = Array.from({length: 17}, (_, step) => new THREE.Vector2(Math.sin(step * 0.45 + number * 2) * 0.05, (step / 16 - 0.5) * high));
    const shape = new THREE.Shape([...points.map((point, step) => new THREE.Vector2(point.x + Math.sin(Math.PI * step / 16) * 0.11, point.y)), ...points.slice().reverse()]);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {depth: 0.94, bevelEnabled: false}), slit);
    mesh.position.set(x, y, -0.07);
    mesh.rotation.z = Math.sin(number * 3.7) * 0.09;
    door.add(mesh);
    return mesh;
  });
  // the dark joints between the planks
  const joint = new THREE.MeshBasicMaterial({color: 0x0a0402});
  for (let x = 1.5; x < 9; x += 1.5) door.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 16, 0.12).translate(x, 8, 0.82), joint));
  // one ring to pull, on one wing only
  if (side > 0) door.add(new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.16, 10, 32).translate(1.2, 5, 1.3), iron));
  door.traverse((part) => { part.castShadow = true; });
  const pivot = new THREE.Group();
  door.position.x = -9;
  door.scale.x = 1;
  pivot.add(door);
  pivot.scale.x = side;                 // the left half is the mirror of the right one
  pivot.position.set(side * 9, 0, FAR + 0.4);
  // `damage` 0 whole to 1 about to break
  pivot.hurt = (damage) => {
    slitList.forEach((mesh, number) => {
      const open = clamp(damage * (slitList.length + 1) - number);
      mesh.visible = open > 0.02;
      mesh.scale.set(0.4 + open * (0.6 + damage), open, 1);
    });
    for (const {band, half, y} of bandList) {
      const bent = clamp(damage * 1.6 - 0.4 - ((y * 7) % 5) * 0.08);
      band.rotation.set(0, (half ? 1 : -1) * bent * 0.28, Math.sin(y * 3 + half) * bent * 0.16);
    }
  };

  return pivot;
}

// The floor: black marble with a carved sun wheel, moonlight from the windows, the mirror of the hall and cracks that glow. The middle is slabs.
function buildFloor(random, size) {
  const uniforms = {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, clock: {value: 0}, sigil: {value: 0}, beat: {value: 0}, crack: {value: 0},
                    molten: {value: 0}, shade: {value: 0}, fire: {value: 0}, ringAge: {value: 9}, moon: {value: 1}, holed: {value: 0},
                    wet: {value: 0}, march: {value: 0}, travel: {value: 0}};
  const vertexShader = `uniform mat4 textureMatrix; attribute vec2 aHome; varying vec4 vUv; varying vec3 spot; varying vec2 home; varying vec3 side;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      spot = world.xyz; side = normalize(mat3(modelMatrix) * normal);
      home = aHome.x < 9000.0 ? position.xz + aHome : world.xz;
      vUv = textureMatrix * vec4(world.x, -world.z, 0.0, 1.0);
      gl_Position = projectionMatrix * viewMatrix * world;
    }`;
  const fragmentShader = `uniform sampler2D tDiffuse; uniform float clock, sigil, beat, crack, molten, shade, fire, ringAge, moon, holed, wet, march, travel; uniform float isSlab;
    varying vec4 vUv; varying vec3 spot; varying vec2 home; varying vec3 side; ${NOISE}
    float cracks(vec2 p) {
      vec2 i = floor(p); float first = 9.0, second = 9.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 c = i + vec2(x, y); float d = distance(p, c + vec2(thChance(c), thChance(c + 17.0)));
        if (d < first) { second = first; first = d; } else second = min(second, d);
      }
      return second - first;
    }
    void main() {
      // the edge of the hole is broken too
      if (isSlab < 0.5 && holed > 0.5 && length(spot.xz) < ${HOLE_R.toFixed(1)} - 0.25 + thSoft(spot.xz * 1.1) * 1.3 + thSoft(spot.xz * 3.7) * 0.5) discard;
      vec2 p = home; float away = length(p);
      vec2 tile = p / 5.0 + 0.5; vec2 in_ = fract(tile);
      float grout = smoothstep(0.006, 0.02, min(min(in_.x, 1.0 - in_.x), min(in_.y, 1.0 - in_.y)));
      float id = thChance(floor(tile));
      float warp = thCloud(p * 0.21 + id * 7.0);
      float vein = pow(1.0 - abs(thCloud(p * 0.33 + warp * 3.2 + id * 3.0) * 2.0 - 1.0), 14.0);
      vec3 colour = mix(vec3(0.008, 0.008, 0.013), vec3(0.03, 0.026, 0.034), warp * id) + vec3(0.085, 0.07, 0.075) * vein;
      colour *= 0.35 + 0.65 * grout;
      // the carved wheel in brass
      float turn = atan(p.x, p.y);
      float ring = min(min(abs(away - 5.0), abs(away - 11.5)), min(abs(away - 14.8), abs(away - 15.6)));
      float spoke = abs(fract(turn * 16.0 / 6.2832) - 0.5) * away * 0.39;
      float star = abs(away - 8.2 - 2.4 * abs(fract(turn * 8.0 / 6.2832) - 0.5) * 2.0);
      float carve = smoothstep(0.16, 0.06, ring) + smoothstep(0.13, 0.05, spoke) * step(11.5, away) * step(away, 14.8) + smoothstep(0.14, 0.05, star);
      carve = min(carve, 1.0) * step(away, 16.0);
      colour = mix(colour, vec3(0.16, 0.085, 0.024), carve);
      // moonlight and coloured light from the windows, lying slant on the floor
      float wz = (p.y + (31.0 - abs(p.x)) * 0.45 - 27.0) / 18.0;
      float pane = smoothstep(0.26, 0.16, abs(fract(wz + 0.5) - 0.5)) * smoothstep(3.0, 10.0, abs(p.x)) * smoothstep(30.0, 20.0, abs(p.x));
      vec2 lattice = vec2(p.x * 0.8 + p.y, p.y - p.x * 0.8) * 0.7;
      pane *= 0.55 + 0.45 * step(0.1, min(fract(lattice.x), fract(lattice.y)));
      colour += mix(vec3(0.03, 0.045, 0.12), vec3(0.08, 0.02, 0.09), step(0.0, p.x)) * pane * moon * (0.6 + beat * 0.5) * (0.5 + warp);
      // the mirror
      vec2 wobble = (vec2(thSoft(p * 1.7), thSoft(p * 1.7 + 31.0)) - 0.5) * 0.012 + (vec2(thChance(p * 91.0), thChance(p * 57.0)) - 0.5) * 0.004;
      vec2 uv = vUv.xy / max(vUv.w, 0.001) + wobble;
      vec3 seen = vec3(0.0);
      for (int i = 0; i < 4; i++) seen += min(texture2D(tDiffuse, uv + vec2(float(i % 2) - 0.5, float(i / 2) - 0.5) * 0.004).rgb, vec3(3.0));
      seen *= 0.25;
      vec3 to = normalize(cameraPosition - spot);
      float thin = mix(0.1 + 0.62 * pow(1.0 - clamp(abs(to.y), 0.0, 1.0), 3.0), 0.95, wet);
      // a slab that is thrown or tilted no longer lies in the mirror's plane, so it stops mirroring
      float lies = smoothstep(0.985, 0.999, side.y) * (1.0 - smoothstep(0.05, 0.4, abs(spot.y)));
      colour += seen * thin * (0.45 + 0.55 * grout) * (1.0 - carve * 0.3) * lies;
      // the fire of the army falls in through the windows, cut by the long shadows of those who pass
      if (march > 0.001) {
        float passing = thCloud(vec2(abs(p.x) * 0.09, (p.y + travel) * 0.42));
        colour += vec3(0.07, 0.022, 0.003) * march * smoothstep(0.38, 0.62, passing) * smoothstep(8.0, 22.0, abs(p.x)) * (0.55 + beat * 0.7);
      }
      // light of the beat: the wheel glows and a ring runs out
      colour += vec3(1.0, 0.45, 0.08) * carve * (0.05 + sigil * 0.55);
      colour += vec3(1.0, 0.55, 0.18) * exp(-abs(away - 6.0 - ringAge * 42.0) * 0.9) * exp(-ringAge * 4.5) * beat * (0.12 + carve * 1.4);
      colour *= 1.0 - shade * exp(-away * away / 75.0);
      colour += vec3(1.0, 0.3, 0.04) * fire * 0.09 * (0.4 + thCloud(p * 0.15 + clock * 0.7)) * exp(-away / 45.0);
      // cracks full of molten gold
      if (crack > 0.001 || molten > 0.001) {
        float line = cracks(p * 0.23 + vec2(thCloud(p * 0.4), thCloud(p * 0.4 + 9.0)) * 0.9);
        float reach = smoothstep(crack * 52.0, crack * 52.0 - 9.0, away) * step(0.001, crack);
        float flow = 0.6 + 0.8 * thCloud(p * 0.5 + vec2(clock * 0.9, -clock * 0.6));
        colour += vec3(1.4, 0.36, 0.03) * smoothstep(0.075, 0.0, line) * reach * flow * (0.55 + beat * 0.6);
        float stream = abs(thCloud(vec2(p.x * 0.13, p.y * 0.05 - clock * 0.06)) - 0.5);
        colour += vec3(1.5, 0.6, 0.07) * smoothstep(0.022 * molten, 0.0, stream) * smoothstep(12.0, 17.0, abs(p.x) + 6.0) * flow * molten;
      }
      if (isSlab > 0.5) {
        // a broken slab: veined marble on its top, rough broken stone on its sides, window light from one side and the lake's glow from below
        vec3 face = normalize(cross(dFdx(spot), dFdy(spot)));
        if (dot(face, cameraPosition - spot) < 0.0) face = -face;
        float window_ = max(dot(face, normalize(vec3(-0.75, 0.55, 0.35))), 0.0);
        float under = max(-face.y, 0.0) * 0.8 + smoothstep(-0.3, -2.4, spot.y) * 0.7;
        if (side.y > 0.9) {
          float wide = pow(1.0 - abs(thCloud(home * 0.5 + warp * 2.0) * 2.0 - 1.0), 7.0);
          float fine = pow(1.0 - abs(thCloud(home * 1.6 - warp * 3.0 + 5.0) * 2.0 - 1.0), 12.0);
          colour += (vec3(0.17, 0.16, 0.17) * wide + vec3(0.1, 0.1, 0.11) * fine) * (1.0 - carve);
          colour += vec3(0.012, 0.014, 0.022) * (0.5 + thCloud(home * 3.0)) + vec3(0.1, 0.13, 0.22) * pow(window_, 3.0) * 0.35;
        } else {
          float grain = thCloud(spot.xz * 1.7 + spot.y * 2.3), chips = thCloud(spot.xy * 6.0 + spot.z * 5.0);
          vec3 broken = vec3(0.12, 0.105, 0.12) * (0.2 + grain * 1.1 + (chips - 0.5) * 1.3);
          colour = broken * (0.18 + window_ * vec3(0.55, 0.65, 1.0) * 1.6 + 0.3 * max(face.y, 0.0)) + vec3(1.0, 0.26, 0.02) * under * crack * (0.25 + grain);
        }
      }
      gl_FragColor = vec4(colour, 1.0);
    }`;
  const plane = new THREE.PlaneGeometry(2 * WALL + 2, NEAR - FAR + 4);
  plane.translate(0, -(NEAR + FAR) / 2, 0);
  plane.setAttribute("aHome", new THREE.BufferAttribute(new Float32Array(plane.attributes.position.count * 2).fill(9999), 2));
  const mirror = new Reflector(plane, {textureWidth: Math.round(size.x * 0.5), textureHeight: Math.round(size.y * 0.5), clipBias: 0.003, multisample: 0,
                                       shader: {name: "throne floor", uniforms: {...uniforms, isSlab: {value: 0}}, vertexShader, fragmentShader}});
  mirror.rotation.x = -Math.PI / 2;
  const shared = mirror.material.uniforms;
  const slabMaterial = new THREE.ShaderMaterial({uniforms: {...shared, isSlab: {value: 1}}, vertexShader, fragmentShader, side: THREE.DoubleSide});

  // The slabs in the middle: rings of wedges
  const group = new THREE.Group();
  group.add(mirror);
  const slabList = [];
  const edgeList = [0, 4.2, 7.8, 11.2, 14.2, HOLE_R + 0.1];
  const countList = [5, 9, 13, 17, 22];
  for (let ring = 0; ring < countList.length; ring += 1) {
    const count = countList[ring];
    const shift = random();
    for (let part = 0; part < count; part += 1) {
      const [low, high] = [edgeList[ring], edgeList[ring + 1]];
      const [from, to] = [((part + shift) / count) * Math.PI * 2, ((part + 1 + shift) / count) * Math.PI * 2];
      // the outline of the wedge, every side of it broken into jagged steps
      const inner = low + 0.12;
      const corners = [[from, high], [to, high], [to, Math.max(0.3, inner)], [from, Math.max(0.3, inner)]].map(([angle, far]) => [Math.cos(angle) * far, Math.sin(angle) * far]);
      const pointList = corners.flatMap(([x, z], number) => {
        const [nextX, nextZ] = corners[(number + 1) % 4];
        const long = Math.hypot(nextX - x, nextZ - z);
        const steps = Math.max(1, Math.round(long / 0.8));
        return Array.from({length: steps}, (_, step) => {
          const off = step ? (random() - 0.5) * 0.62 : 0;
          return [mix(x, nextX, step / steps) - ((nextZ - z) / long) * off, mix(z, nextZ, step / steps) + ((nextX - x) / long) * off];
        });
      });
      const middle = (from + to) / 2;
      const far = (low + high) / 2;
      const centre = [Math.cos(middle) * far, Math.sin(middle) * far];
      // thick: rings of points going down, each pushed in or out, so the broken sides are rough rock
      const ringList = [0, -0.45, -1.2, -2].map((y, level) => pointList.map(([x, z]) => {
        const shrink = level === 0 ? 1 : 1 - level * 0.035 + (random() - 0.5) * 0.14;
        return new THREE.Vector3((x - centre[0]) * shrink, y + (level ? (random() - 0.5) * 0.35 : 0), (z - centre[1]) * shrink);
      }));
      const spots = [];
      const sides = [];
      const triangle = (one, two, three, up) => {
        for (const point of [one, two, three]) {
          spots.push(point.x, point.y, point.z);
          sides.push(0, up, up ? 0 : 1);
        }
      };
      const flat = ringList[0].map((point) => new THREE.Vector2(point.x, point.z));
      for (const [one, two, three] of THREE.ShapeUtils.triangulateShape(flat, [])) {
        const list = [one, two, three].map((index) => ringList[0][index]);
        const isUp = (list[1].z - list[0].z) * (list[2].x - list[0].x) - (list[1].x - list[0].x) * (list[2].z - list[0].z) > 0;
        triangle(list[0], list[isUp ? 1 : 2], list[isUp ? 2 : 1], 1);
      }
      for (let level = 0; level + 1 < ringList.length; level += 1) {
        for (let index = 0; index < pointList.length; index += 1) {
          const next = (index + 1) % pointList.length;
          triangle(ringList[level][index], ringList[level + 1][index], ringList[level][next], 0);
          triangle(ringList[level][next], ringList[level + 1][index], ringList[level + 1][next], 0);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(sides, 3));
      geometry.setAttribute("aHome", new THREE.BufferAttribute(new Float32Array(Array.from({length: spots.length / 3}, () => centre).flat()), 2));
      const mesh = new THREE.Mesh(geometry, slabMaterial);
      mesh.position.set(centre[0], 0, centre[1]);
      mesh.frustumCulled = false;
      group.add(mesh);
      const out = Math.exp(-far / 9);
      slabList.push({mesh, centre, far, up: 6 + out * 17 + random() * 7, out: 2 + random() * 5 + (1 - out) * 2, spin: [random() * 5 - 2.5, random() * 2 - 1, random() * 5 - 2.5],
                     sink: -1.1 - random() * 1.5 + smooth(9, 17, far) * 0.9, tilt: [(random() - 0.5) * 0.9, (random() - 0.5) * 0.9], phase: random() * 7});
    }
  }

  // The lake of molten gold under the floor
  const lake = new THREE.Mesh(new THREE.CircleGeometry(HOLE_R + 1.9, 64).rotateX(-Math.PI / 2).translate(0, -2.6, 0), new THREE.ShaderMaterial({
    uniforms: {clock: {value: 0}, heat: {value: 0}},
    vertexShader: "varying vec3 spot; void main() { spot = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float clock, heat; varying vec3 spot; ${NOISE}
      void main() {
        vec2 p = spot.xz * 0.24;
        vec2 bend = vec2(thCloud(p + clock * 0.22), thCloud(p + 5.0 - clock * 0.18));
        float flow = thCloud(p * 1.3 + bend * 2.6 - clock * 0.08);
        float crust = smoothstep(0.46, 0.68, thCloud(p * 2.2 + bend));
        vec3 colour = mix(vec3(0.5, 0.04, 0.0), vec3(2.2, 0.62, 0.02), smoothstep(0.3, 0.6, flow));
        colour = mix(colour, vec3(2.8, 1.8, 0.45), smoothstep(0.62, 0.8, flow));
        colour = mix(colour, vec3(0.07, 0.015, 0.008), crust * 0.85);
        gl_FragColor = vec4(colour * heat * 0.6, 1.0);
      }`}));
  group.add(lake);

  return {group, uniforms: shared,
    // `age`: seconds since the floor was struck, `back` 0 to 1 while it heals
    // `heave`: a slab near {x, z} rears up, `age` seconds after its beat
    pose(t, age, back, beat, heave = null) {
      lake.material.uniforms.clock.value = t;
      lake.material.uniforms.heat.value = age > 0 ? (1 - back) * (0.85 + beat * 0.45) : 0;
      // until the blow the floor is whole; then the middle of it is slabs over the lake
      const isBroken = age > 0 && back < 1;
      shared.holed.value = isBroken ? 1 : 0;
      lake.visible = isBroken;
      const off = ({centre}) => Math.hypot(centre[0] - heave.x, centre[1] - heave.z);
      const heaved = heave && slabList.reduce((best, slab) => (off(slab) < off(best) ? slab : best));
      for (const slab of slabList) {
        const {mesh, centre, far, up, out, spin, sink, tilt, phase} = slab;
        mesh.visible = isBroken;
        const a = back >= 1 ? 0 : Math.max(0, age - far / 90);
        if (a <= 0) {
          mesh.position.set(centre[0], 0, centre[1]);
          mesh.rotation.set(0, 0, 0);
          continue;
        }
        const air = (up + Math.sqrt(up * up + 2 * 30 * -sink)) / 30;           // seconds in the air
        const flown = Math.min(a, air);
        const settled = smooth(air - 0.1, air + 0.4, a);
        const spread = out * flown * (1 - back) / Math.max(1, far) * 1.0;
        const y = a < air ? up * a - 15 * a * a : sink + Math.sin(t * 2.2 + phase) * 0.22 + beat * 0.5 * (far < 12 ? 1 : 0.4);
        mesh.position.set(centre[0] * (1 + spread * 0.45), mix(y, 0, back), centre[1] * (1 + spread * 0.45));
        mesh.rotation.set(mix(spin[0] * flown, tilt[0], settled) * (1 - back), spin[1] * flown * (1 - back), mix(spin[2] * flown, tilt[1], settled) * (1 - back));
        if (slab === heaved && heave.age >= 0) {
          // up fast, then it settles back: it turns about the side away from the middle
          const amount = heave.age < 0.22 ? heave.age / 0.22 : Math.exp(-(heave.age - 0.22) * 1.7);
          mesh.position.y += amount * 2.6;
          mesh.rotation.x += amount * 1.05 * (centre[1] / far);
          mesh.rotation.z -= amount * 1.05 * (centre[0] / far);
        }
      }
    },
  };
}

// A broken slab of stone, about 1 wide, thick and long: a ragged outline, a rough top and bottom, flat faces where it split
function buildBrokenSlab(seed) {
  const chance = (number) => ((Math.sin((seed + number) * 127.1) * 43758.5453) % 1 + 1) % 1;
  const outline = Array.from({length: 11}, (_, step) => {
    const angle = (step / 11) * Math.PI * 2;
    const far = 0.44 + chance(step) * 0.3;
    return new THREE.Vector2(Math.cos(angle) * far, Math.sin(angle) * far);
  });
  const slab = new THREE.ExtrudeGeometry(new THREE.Shape(outline), {depth: 1, steps: 2, bevelEnabled: false}).rotateX(Math.PI / 2).translate(0, 0.5, 0);
  const spots = slab.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const key = Math.round(x * 97) * 13 + Math.round(y * 7) * 31 + Math.round(z * 89);
    spots.setXYZ(index, x + (chance(key) - 0.5) * 0.16, y + (chance(key + 1) - 0.5) * 0.7, z + (chance(key + 2) - 0.5) * 0.16);
  }
  slab.computeVertexNormals();

  return slab;
}

// Stone in the air: the crown's gold light on the faces turned to it, the lightning on those turned to the sky, a thin lit edge
function buildFlyingStone(uniforms) {
  const material = buildHallStone(0x8a7a8c, 0.75);
  const dress = material.onBeforeCompile;
  material.flatShading = true;
  material.onBeforeCompile = (shader) => {
    dress(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 crownAt; uniform float gold, bolt;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        vec3 toCrown = (viewMatrix * vec4(crownAt, 1.0)).xyz + vViewPosition;
        float facing = max(dot(normal, normalize(toCrown)), 0.0) * 75.0 / (45.0 + length(toCrown));
        float sky = max(dot(normal, normalize(mat3(viewMatrix) * vec3(-0.4, 0.5, -0.75))), 0.0);
        float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * (vec3(1.5, 0.62, 0.14) * facing * gold + vec3(0.45, 0.5, 1.6) * (0.18 + sky * 0.8 + bolt * (0.4 + sky * 3.0))) * 0.75
          + vec3(0.2, 0.17, 0.5) * edge * (0.25 + bolt);`);
  };
  material.customProgramCacheKey = () => "flying stone";

  return material;
}

export function buildHall(random, size) {
  const group = new THREE.Group();
  const stone = buildHallStone(0x57506a);
  const pale = buildHallStone(0x6e6478, 0.7);
  const darkStone = buildHallStone(0x342e40);
  const iron = new THREE.MeshStandardMaterial({color: 0x3c3430, metalness: 0.9, roughness: 0.42});
  const wood = buildHallStone(0x3a1c0e, 0.6);
  const vector = (x, y, z) => new THREE.Vector3(x, y, z);
  const jitter = (much) => (random() - 0.5) * much;
  const tumble = (much) => vector(jitter(much), jitter(much), jitter(much));
  const pieceSets = [];
  const add = (shape, material, list, more) => {
    const mesh = buildPieces(shape, material, list, more);
    group.add(mesh);
    pieceSets.push(mesh);
    return mesh;
  };

  // 1. The walls, block by block; the windows, the gate and the rose are left open
  const blocks = [];
  const bevelBox = new THREE.BoxGeometry(1, 1, 1);
  const ROW = 2.75;
  for (let row = 0; row < 17; row += 1) {
    const y = row * ROW + ROW / 2;
    for (const side of [-1, 1]) {
      // the row is cut exactly round each window: a window is 8 wide from y = 10 to 32, and above that its sides meet in a point at y = 40.
      // Blocks may reach behind the glass, which hides them, but they never leave a gap beside it
      const top = y + ROW / 2;
      const half = y - ROW / 2 >= 9.4 && top < 40 ? Math.min(4, Math.sqrt(Math.max(0, 100 - Math.max(0, top - 32) ** 2)) - 6) - 0.15 : 0;
      let from = NEAR + 2.4;
      for (const at of [...WINDOW_Z, FAR - 6]) {
        const to = Math.max(FAR, at + (at < FAR ? 0 : Math.max(0, half)));
        const count = Math.max(1, Math.ceil((from - to - (row % 2) * 1.2) / 4.8));
        const long = (from - to) / count;
        for (let number = 0; number < count && long > 0.05; number += 1) {
          const z = from - (number + 0.5) * long;
          blocks.push({at: vector(side * (WALL + 0.6 + jitter(0.3)), y, z), size: vector(1.8, ROW - 0.12, long - 0.1), late: (NEAR - z) / 260 + random() * 0.5 + (30 - Math.min(y, 30)) / 70,
                       speed: vector(side * (6 + random() * 26), jitter(10) + 6 + (y > 24 ? random() * 16 : 0), jitter(12)), spin: tumble(5)});
        }
        from = at - Math.max(0, half);
      }
    }
    for (let x = -WALL + 1 + (row % 2) * 2.4; x < WALL; x += 4.8) {
      // only blocks that the doors or the rose hide completely are left out, so no gap opens beside them
      const gate = Math.abs(x) < 6.5 && y < 19.5;
      const rose = Math.hypot(x, y - 36) < 9;
      if (!gate && !rose) {
        blocks.push({at: vector(x, y, FAR - 1.05 + jitter(0.1)),size: vector(4.62, ROW - 0.16, 1.8), late: 0.15 + Math.hypot(x, y - 10) / 70 + random() * 0.2,
                     speed: vector(x * (0.4 + random()), 4 + random() * 14, 5 + random() * 30), spin: tumble(6)});
      }
      blocks.push({at: vector(x, y, NEAR + 0.6), size: vector(4.62, ROW - 0.16, 1.8), late: 0.8 + random(), speed: vector(jitter(16), random() * 12, 8 + random() * 20), spin: tumble(5)});
    }
  }
  add(bevelBox, stone, blocks, {casts: false, ruin: "rubble", only: "still"});
  // behind the walls, so that no joint between two blocks and no corner under the vault shows the sky while the hall stands
  const mortar = new THREE.MeshBasicMaterial({color: 0x0b0809, side: THREE.DoubleSide});
  const behind = [[-WALL - 1.75, 23.4, (NEAR + FAR) / 2, NEAR - FAR, 46.8, Math.PI / 2], [WALL + 1.75, 23.4, (NEAR + FAR) / 2, NEAR - FAR, 46.8, Math.PI / 2], [0, 34, FAR - 2.3, 2 * WALL + 4, 68, 0]]
    .map(([x, y, z, wide, tall, turn]) => {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), mortar);
      sheet.position.set(x, y, z);
      sheet.rotation.y = turn;
      group.add(sheet);
      return sheet;
    });

  // 2. The vault: panels along a pointed arch over the nave and the aisles, blown up into the storm
  const vault = [];
  const vaultPoints = archPoints(WALL + 1, 20, 10);
  for (let z = NEAR - 6; z > FAR - 4; z -= 12) {
    for (const side of [-1, 1]) {
      for (let index = 0; index < 10; index += 1) {
        const [x0, y0] = vaultPoints[index];
        const [x1, y1] = vaultPoints[index + 1];
        const tilt = Math.atan2(y1 - y0, x1 - x0);
        // the points are those of the left half; the right half mirrors them
        vault.push({at: vector((side * (x0 + x1)) / 2, 45 + (y0 + y1) / 2, z), turn: new THREE.Euler(0, 0, side * tilt), size: vector(Math.hypot(x1 - x0, y1 - y0) + 0.1, 0.8, 11.9),
                    late: 1.2 + random() * 1.6 + index * 0.05, speed: vector(jitter(14) + 8, 10 + random() * 22, jitter(14)), spin: tumble(3), falls: -1, rest: 0});
      }
    }
  }
  add(bevelBox, darkStone, vault, {casts: false, only: "still", atBlast: true});
  // in the air each panel is three thick broken pieces, each on a way of its own
  const flying = {crownAt: {value: new THREE.Vector3()}, gold: {value: 1}, bolt: {value: 0}};
  const flyingStone = buildFlyingStone(flying);
  // a block of the walls flies as a broken stone too
  add(buildBrokenSlab(61), flyingStone, blocks.map((block) => ({...block, size: block.size.clone().multiply(vector(1.15, 1.05, 1.1))})), {casts: false, only: "flying"});
  [0, 1, 2].forEach((part) => {
    add(buildBrokenSlab(part * 17 + 3), flyingStone, vault.map((panel, index) => {
      const off = (shift) => Math.sin((index * 3 + part) * 12.9898 + shift * 4.1);
      return {...panel, at: panel.at.clone().add(vector(off(1) * 0.7, off(2) * 0.5, (part - 1) * 3.9)), size: vector(panel.size.x * (0.8 + off(3) * 0.25), 1.9 + off(4) * 0.6, 4.6 + off(5)),
              speed: panel.speed.clone().add(vector(off(6) * 4, off(7) * 4, (part - 1) * 3 + off(8) * 3)), spin: panel.spin.clone().add(vector(off(9), off(10), off(11)).multiplyScalar(1.4))};
    }), {casts: false, only: "flying", atBlast: true});
  });

  // 3. Pillars of clustered shafts, in three drums, so they break apart
  const shaft = (high, thick, ringList) => {
    const list = [new THREE.CylinderGeometry(thick, thick, high, 20).translate(0, high / 2, 0)];
    for (let part = 0; part < 8; part += 1) {
      const angle = (part / 8) * Math.PI * 2 + Math.PI / 8;
      list.push(new THREE.CylinderGeometry(part % 2 ? 0.34 : 0.5, part % 2 ? 0.34 : 0.5, high, 10).translate(Math.cos(angle) * thick * 1.05, high / 2, Math.sin(angle) * thick * 1.05));
    }
    for (const [y, wide, tall] of ringList) list.push(new THREE.CylinderGeometry(wide, wide * 0.96, tall, 16).translate(0, y, 0), new THREE.TorusGeometry(wide, 0.18, 8, 32).rotateX(Math.PI / 2).translate(0, y + tall / 2, 0));
    return mergeGeometries(list);
  };
  const drums = [shaft(13, 1.45, [[0.6, 2.7, 1.2], [1.6, 2.3, 0.6]]), shaft(13, 1.45, [[0.2, 1.95, 0.35]]), shaft(14, 1.45, [[0.2, 1.95, 0.35], [12.4, 2.05, 0.7], [13.3, 2.5, 1.1]])];
  drums.forEach((shape, level) => {
    add(shape, pale, [-1, 1].flatMap((side) => PILLAR_Z.map((z, number) => ({at: vector(side * PILLAR_X, level * 13, z), late: 0.7 + number * 0.42 + (side > 0 ? 0.21 : 0) + (level === 2 ? 0 : 0.25),
      speed: vector(side * (2 + level * 3 + random() * 3), level === 0 ? -1 : 2, jitter(4 + level * 3)), spin: vector(jitter(0.9) * level, jitter(0.5), -side * level * (0.55 + random() * 0.5)), rest: level === 0 ? 0 : 1.6}))));
  });

  // 4. The arches along the nave, the ribs over it, and the ribs of the aisles
  for (const half of [-1, 1]) {
    add(archTube(9, 10, 0.75, half), pale, [-1, 1].flatMap((side) => [45, 27, 9, -9, -27, -45, -63, -81].map((z) => ({at: vector(side * PILLAR_X, 27, z), turn: new THREE.Euler(0, Math.PI / 2, 0),
      late: 0.9 + (45 - z) / 40 + random() * 0.4, speed: vector(side * (3 + random() * 8), 5 + random() * 8, jitter(8)), spin: tumble(2.5)}))));
    add(archTube(PILLAR_X, 17, 0.62, half), pale, PILLAR_Z.flatMap((z) => [{at: vector(0, 40, z), late: 1 + (36 - z) / 60 + random() * 0.3,
      speed: vector(half * (5 + random() * 8), 6 + random() * 14, jitter(8)), spin: tumble(1.8)}]), {casts: false});
    add(archTube(PILLAR_X + 2.6, 15, 0.34, half), stone, PILLAR_Z.slice(0, -1).flatMap((z) => [-1, 1].map((tilt) => ({at: vector(0, 40, z - 9), turn: new THREE.Euler(0, tilt * Math.atan2(18, 2 * PILLAR_X), 0),
      late: 1.3 + (36 - z) / 60 + random() * 0.5, speed: vector(half * (4 + random() * 8), 8 + random() * 14, jitter(10)), spin: tumble(2)}))), {casts: false});
  }
  // The wall over the arches, between the nave and the dark above the aisles
  const upper = [];
  for (const side of [-1, 1]) for (let z = NEAR - 4; z > FAR; z -= 6) {
    upper.push({at: vector(side * PILLAR_X, 39.2, z), size: vector(1.2, 2.2, 5.9), late: 1.1 + random(), speed: vector(side * (4 + random() * 14), 4 + random() * 10, jitter(10)), spin: tumble(4)});
  }
  add(bevelBox, pale, upper, {ruin: "rubble"});

  // 5. The windows: glass, a frame of stone round each and a mullion
  const glass = buildWindowGlass(random);
  group.add(glass.mesh);
  const frames = () => glass.list.map(({side, z}) => ({at: vector(side * (WALL - 0.5), 32, z), turn: new THREE.Euler(0, -side * Math.PI / 2, 0), late: 0.6 + (NEAR - z) / 160 + random() * 0.3,
    speed: vector(side * (8 + random() * 16), 4 + random() * 12, jitter(10)), spin: tumble(3)}));
  for (const half of [-1, 1]) add(archTube(4.3, 8.4, 0.55, half), pale, frames(), {casts: false});
  add(new THREE.BoxGeometry(0.8, 22, 1.1).translate(0, -11, 0), pale, [...frames(), ...frames()].map((item, index) => {
    const off = index < glass.list.length ? -4.3 : 4.3;
    return {...item, at: item.at.clone().add(vector(0, 0, off))};
  }), {casts: false});
  add(new THREE.BoxGeometry(9.8, 0.9, 1.8), pale, frames().map((item) => ({...item, at: item.at.clone().setY(9.6)})), {casts: false});

  // 6. The far wall: the rose in its ring of stone, and the gate
  const rose = buildRose();
  rose.mesh.position.set(0, 36, FAR + 0.3);
  group.add(rose.mesh);
  add(new THREE.TorusGeometry(12.5, 0.9, 10, 96), pale, [{at: vector(0, 36, FAR + 0.6), late: 1.3, speed: vector(0, 3, 9), spin: vector(0.7, 0.1, 0.1)}], {casts: false});
  add(new THREE.TorusGeometry(13.9, 0.45, 8, 96), stone, [{at: vector(0, 36, FAR + 0.8), late: 1.5, speed: vector(2, 5, 12), spin: vector(0.5, -0.2, 0.3)}], {casts: false});
  const teeth = Array.from({length: 16}, (_, index) => {
    const angle = ((index + 0.5) / 16) * Math.PI * 2;
    return {at: vector(Math.sin(angle) * 11.2, 36 + Math.cos(angle) * 11.2, FAR + 0.8), turn: new THREE.Euler(0, 0, -angle), late: 0.9 + random() * 0.6,
            speed: vector(Math.sin(angle) * 14, Math.cos(angle) * 14 + 4, 8 + random() * 14), spin: tumble(6)};
  });
  add(new THREE.ConeGeometry(0.7, 2.6, 4).rotateX(Math.PI), pale, teeth, {casts: false});
  const doorList = [buildDoor(1, wood, iron), buildDoor(-1, wood, iron)];
  group.add(...doorList);
  for (const [half, thick, deep] of [[10, 1.1, 1.6], [11.4, 0.6, 2.4], [12.6, 0.5, 3]]) {
    for (const side of [-1, 1]) {
      add(archTube(half, half * 1.24, thick, side), pale, [{at: vector(0, 13, FAR + deep), late: 0.3 + random() * 0.4, speed: vector(side * 7, 7, 10), spin: vector(0.4, side * 0.3, side * 0.8)}]);
      add(new THREE.CylinderGeometry(thick, thick, 13, 12).translate(0, -6.5, 0), pale, [{at: vector(side * half, 13, FAR + deep), late: 0.4, speed: vector(side * 4, 1, 9), spin: vector(0.8, 0, side * 0.6)}]);
    }
  }
  // the arch of the gate on its outer face, seen by the army
  for (const [half, thick] of [[7.4, 0.95], [9, 0.55]]) {
    for (const side of [-1, 1]) {
      add(archTube(half, half * 1.1, thick, side), pale, [{at: vector(0, 13, FAR - 2.3), late: 0.3 + random() * 0.4, speed: vector(side * 7, 7, -6), spin: vector(0.4, side * 0.3, side * 0.8)}]);
      add(new THREE.CylinderGeometry(thick, thick, 13, 12).translate(0, -6.5, 0), pale, [{at: vector(side * half, 13, FAR - 2.3), late: 0.4, speed: vector(side * 4, 1, -5), spin: vector(0.8, 0, side * 0.6)}]);
    }
  }
  // Fire outside, seen through the gap of the doors
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(22, 28).translate(0, 13, 0), new THREE.ShaderMaterial({
    uniforms: {clock: {value: 0}, power: {value: 0}},
    vertexShader: "varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float clock, power; varying vec2 at; ${NOISE}
      void main() {
        float flame = thCloud(vec2(at.x * 0.35, at.y * 0.16 - clock * 2.2) + thCloud(at * 0.2 + clock) * 2.0);
        vec3 colour = mix(vec3(0.35, 0.04, 0.0), vec3(2.6, 0.95, 0.12), smoothstep(0.35, 0.75, flame)) * (1.0 - smoothstep(4.0, 24.0, at.y) * 0.8);
        gl_FragColor = vec4(colour * power, 1.0);
      }`}));
  outside.position.z = FAR - 1.6;
  group.add(outside);

  // 7. The floor
  const floor = buildFloor(random, size);
  group.add(floor.group);

  return {group, floor, glass, rose, iron, stone, flying, windowList: glass.list,
    // `age`: seconds since the walls were blown out (below 0: they stand); `back`: 0 to 1 while they heal; `gate`: how far the doors stand open,
    // `burst`: seconds since they flew off
    // `ruined`: the hall stays broken; `damage` of the gate 0 to 1; `breach`: seconds since the army broke it open, or below 0; `outside`: the camera
    // stands out there, where nothing may stand in its way; `march`, `travel`, `see`, `wide`: see the glass of the windows
    show({t, age, back, gate, burst, power, windowLevels, roseLevels, beat, fire, broken, ruined = false, damage = 0, breach = -1, outside: isOutside = false,
          march = 0, travel = 0, see = 0, wide = 0}) {
      for (const set of pieceSets) set.pose(age, back, ruined);
      const gone = ruined ? 1 : age > 0 ? (1 - back) : 0;
      for (const sheet of behind) sheet.visible = !ruined && !isOutside && !(age > 0.45 && back < 0.85);
      for (const [name, value] of Object.entries({march, travel, see, wide, ruin: ruined ? 1 : 0})) glass.uniforms[name].value = value;
      for (const [uniforms, levels] of [[glass.uniforms, windowLevels], [rose.uniforms, roseLevels]]) {
        uniforms.levelList.value.set(levels);
        uniforms.clock.value = t;
        uniforms.beat.value = beat;
        uniforms.fire.value = fire;
        uniforms.broken.value = broken;
      }
      glass.mesh.visible = ruined || !(age > 1.4 && back < 0.4);
      rose.mesh.visible = !ruined && !(age > 1.6 && back < 0.4);
      doorList.forEach((door, number) => {
        const side = number ? -1 : 1;
        const a = burst > 0 && back <= 0 ? Math.min(burst, 2.2) : 0;       // shut again as the hall heals: on their way back they would cross the camera
        const open = breach < 0 ? 0 : 1 - Math.exp(-breach * 7);
        door.position.set(side * 9 + side * a * 5, Math.max(0, a * 9 - a * a * 7), FAR + 0.4 + a * (19 + side * 3));
        door.rotation.set(Math.min(1.5, a * a * 1.5) + open * 0.05, side * (gate * 0.2 + a * 0.5 + open * (1.25 + side * 0.12)), side * (a * 0.2 - open * 0.07));
        door.hurt(Math.max(damage, open));
        door.visible = !ruined;
      });
      outside.material.uniforms.clock.value = t;
      outside.material.uniforms.power.value = power;
      outside.visible = gone < 0.3 && !isOutside;
    },
  };
}
