// The carousel of Old Carousel, Slow Stars: posts, twisted brass poles, painted boards with mirrors and 64 bulbs round the edge of the roof. The roof is made of sixteen sheets of striped
// cloth, each fastened at the edge: they fold up and outward like petals, so that from above the carousel is a rose with her in its middle.
import * as THREE from "three";
import {AIR, FLOOR, HIDE, NOISE, RIM, TURNED} from "./ivyhorses-air.js";

export const RING = 27.4, RIDERS = 12, BULBS = 64, SHEETS = 16;    // RING: how far from the middle the horses hang
export const NAMED = 0;                                            // the board that carries the artist's name
const TAU = Math.PI * 2, HIGH = 3.7, WOOD = 0, BRASS = 1, BOARD = 2, GLASS = 3, GOLD = 4, SKIRT = 5;
export const wayOfSheet = (number) => (number + 0.5) / SHEETS * TAU;
export const wayOfRider = (number) => number / RIDERS * TAU;

// Lays many small shapes into one. `look`: the material, and a number that its paint uses
function buildPile() {
  const spot = [], normal = [], look = [], on = [], point = new THREE.Vector3(), way = new THREE.Vector3(), turn = new THREE.Matrix3();

  return {
    add(shape, material, matrix, number = 0) {
      const flat = shape.index ? shape.toNonIndexed() : shape, {position, normal: own, uv} = flat.attributes;
      turn.getNormalMatrix(matrix);
      for (let one = 0; one < position.count; one += 1) { point.fromBufferAttribute(position, one).applyMatrix4(matrix); way.fromBufferAttribute(own, one).applyMatrix3(turn).normalize(); spot.push(point.x, point.y, point.z); normal.push(way.x, way.y, way.z); look.push(material, number); on.push(uv.getX(one), uv.getY(one)); }
    },
    finish() { const geometry = new THREE.BufferGeometry(); for (const [name, list, wide] of [["position", spot, 3], ["normal", normal, 3], ["aLook", look, 2], ["aOn", on, 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, wide)); return geometry; },
  };
}
const put = (x, y, z, turn = 0, tip = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip, turn, 0, "YXZ")).setPosition(x, y, z);
const turned = (profile, sides = 18) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);

function buildFrame() {
  const pile = buildPile(), half = FLOOR * Math.tan(Math.PI / SHEETS), flatR = FLOOR * Math.cos(Math.PI / SHEETS);
  for (let number = 0; number < SHEETS; number += 1) {
    // a board: painted outside, a row of old mirrors inside; over it an arched crest, under it a golden moulding
    const way = wayOfSheet(number), sin = Math.sin(way), cos = Math.cos(way), wide = 2 * flatR * Math.tan(Math.PI / SHEETS);
    const crest = new THREE.Shape(); crest.moveTo(-wide / 2, 0); crest.lineTo(-wide / 2, 0.5); crest.bezierCurveTo(-wide * 0.30, 0.5, -wide * 0.26, 1.75, 0, 1.75); crest.bezierCurveTo(wide * 0.26, 1.75, wide * 0.30, 0.5, wide / 2, 0.5); crest.lineTo(wide / 2, 0);
    pile.add(new THREE.PlaneGeometry(wide, HIGH), BOARD, put(sin * (flatR + 0.12), RIM + HIGH / 2, cos * (flatR + 0.12), way), number); pile.add(new THREE.PlaneGeometry(wide, HIGH), GLASS, put(sin * (flatR - 0.12), RIM + HIGH / 2, cos * (flatR - 0.12), way + Math.PI), number);
    pile.add(new THREE.ExtrudeGeometry(crest, {depth: 0.24, bevelEnabled: false, curveSegments: 14}), GOLD, put(sin * (flatR - 0.12), RIM + HIGH, cos * (flatR - 0.12), way), number);
    for (const [y, big] of [[RIM - 0.05, 0.30], [RIM + HIGH, 0.20]]) pile.add(new THREE.CylinderGeometry(big, big, wide, 10).rotateZ(Math.PI / 2), GOLD, put(sin * flatR, y, cos * flatR, way), number);
    // the skirt below the floor
    pile.add(new THREE.PlaneGeometry(wide, 2.6), SKIRT, put(sin * flatR, -1.32, cos * flatR, way), number);
    // a golden shell where two boards meet
    const at = number / SHEETS * TAU; pile.add(new THREE.SphereGeometry(0.62, 16, 10), GOLD, new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(at) * FLOOR, RIM + HIGH * 0.5, Math.cos(at) * FLOOR), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), at), new THREE.Vector3(0.7, 2.9, 0.55)), number);
  }
  pile.add(new THREE.TorusGeometry(FLOOR - 0.05, 0.22, 8, 160).rotateX(Math.PI / 2), GOLD, put(0, 0.02, 0));
  // eight wooden posts, turned on a lathe, that carry the edge
  const post = turned([[0.62, 0], [0.62, 0.9], [0.40, 1.1], [0.52, 1.5], [0.30, 1.9], [0.40, 5.0], [0.30, 8.2], [0.44, 8.5], [0.30, 8.8], [0.36, 12.0], [0.28, 15.2], [0.52, 15.7], [0.34, 16.1], [0.66, 16.9], [0.66, RIM]], 20);
  for (let number = 0; number < 8; number += 1) { const way = (number + 0.5) / 8 * TAU; pile.add(post, WOOD, put(Math.sin(way) * (FLOOR - 1.6), 0, Math.cos(way) * (FLOOR - 1.6)), number); }
  // the brass poles of the riders, wound like a rope
  for (let number = 0; number < RIDERS; number += 1) {
    const way = wayOfRider(number), x = Math.sin(way) * RING, z = Math.cos(way) * RING, pole = new THREE.CylinderGeometry(0.17, 0.17, RIM + 0.8, 14, 90), at = pole.attributes.position;
    for (let one = 0; one < at.count; one += 1) { const px = at.getX(one), pz = at.getZ(one), a = Math.atan2(pz, px), much = 1 + 0.26 * Math.cos(2 * a + at.getY(one) * 4.6), r = Math.hypot(px, pz); at.setXYZ(one, Math.cos(a) * r * much, at.getY(one), Math.sin(a) * r * much); }
    pole.computeVertexNormals(); pile.add(pole, BRASS, put(x, (RIM + 0.8) / 2, z), number); pile.add(new THREE.SphereGeometry(0.36, 14, 10), BRASS, put(x, 0.18, z), number);
  }

  return pile.finish();
}

function drawName() {
  const pen = Object.assign(document.createElement("canvas"), {width: 2048, height: 512}).getContext("2d");
  Object.assign(pen, {fillStyle: "#fff", textAlign: "center", textBaseline: "middle", font: "700 380px Georgia, serif", letterSpacing: "44px"});
  pen.fillText("PJ ABSI", 1046, 276, 1900);
  const sheet = new THREE.CanvasTexture(pen.canvas);
  Object.assign(sheet, {anisotropy: 8, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});

  return sheet;
}

// The cloth of one sheet: u from the edge of the roof to its tip, v across. `opened` folds it round its fastened edge
const CLOTH = `
  uniform float roof, time, wind; attribute float aSheet;
  vec3 clothAt(float u, float v) {
    // the even sheets fall far outward, the odd ones stand up behind them: two rows of petals
    float odd = mod(aSheet, 2.0), late = clamp(roof * 1.35 - 0.35 * fract(aSheet * 0.618), 0.0, 1.0); late = late * late * (3.0 - 2.0 * late); float long_ = 34.6, shut = 0.285, turn = mix(shut, mix(2.86, 2.12, odd), late), curl = late * mix(-0.75, 0.62, odd), a = turn + curl * (u - 0.5) * u; vec2 on = vec2(0.0); float s = u * long_;
    on = vec2(cos(a), sin(a)) * s; float half_ = mix(${(Math.tan(Math.PI / SHEETS)).toFixed(5)} * max(${FLOOR.toFixed(1)} * 0.981 - s * cos(shut), 0.0), ${(FLOOR * Math.tan(Math.PI / SHEETS) * 0.985).toFixed(3)} * (1.0 + 1.05 * sin(3.14159 * pow(u, 0.72)) * mix(1.0, 0.72, odd)) * pow(max(1.0 - pow(u, 3.6), 0.0), 0.5), late);
    float sag = -0.9 * sin(3.14159 * u) * (1.0 - v * v) * (1.0 - late) + late * (1.9 * v * v * sin(3.14159 * min(u * 1.1, 1.0))) + (0.10 + 0.20 * late) * wind * sin(time * 1.5 + u * 7.0 + aSheet * 1.9 + v * 2.0) * u; vec2 up_ = vec2(-sin(a), cos(a)); on += up_ * sag;
    return vec3(v * half_, ${(RIM + HIGH - 0.1).toFixed(2)} + on.y, ${(FLOOR * Math.cos(Math.PI / SHEETS)).toFixed(3)} - on.x);
  }`;

// ---------- the carousel ----------
export function buildCarousel(air) {
  const levels = {value: new Float32Array(BULBS)}, named = {value: 0}, letters = {value: drawName()}, own = {levels, named, letters}, meshList = [];
  const add = (geometry, material, flip, order = 0) => { const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = flip < 0 ? -5 : order; meshList.push(mesh); };
  const frame = buildFrame();
  for (const flip of [1, -1]) add(frame, new THREE.ShaderMaterial({uniforms: {...air, ...own, flip: {value: flip}}, side: THREE.DoubleSide,
    vertexShader: `${TURNED} uniform float flip; attribute vec2 aLook, aOn; varying vec3 vWorld, vNormal_, vOwn; varying vec2 vLook, vOn; void main() { vec3 p = position, n = normal; vOwn = p; p.xz = withCarousel(p.xz); n.xz = withCarousel(n.xz); vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = n; vLook = aLook; vOn = aOn; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: `${NOISE} ${AIR} uniform float flip, named; uniform sampler2D letters; varying vec3 vWorld, vNormal_, vOwn; varying vec2 vLook, vOn;
      void main() {
        ${HIDE} vec3 at = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), n = normalize(vNormal_), shine = vec3(0.0), q = vOwn; if (dot(n, view) < 0.0) n = -n; float kind = floor(vLook.x + 0.5), number = floor(vLook.y + 0.5), metal = 0.0, seed = number * 13.0; vec3 color, gold = mix(vec3(0.50, 0.29, 0.10), vec3(0.98, 0.72, 0.32), 0.3 + 0.7 * noise2(q.xy * 3.0 + q.z * 2.0)) * (0.8 + 0.3 * noise2(q.xy * 17.0 + q.z * 11.0));
        float chip = 0.55 * noise2(vec2(q.x + q.z, q.y) * 1.7 + seed) + 0.45 * noise2(vec2(q.x + q.z, q.y) * 6.0 + seed), off_ = smoothstep(0.62, 0.655, chip), grain = noise2(vec2((q.x + q.z) * 1.2, q.y * 14.0) + seed); vec3 wood = mix(vec3(0.21, 0.14, 0.09), vec3(0.52, 0.39, 0.27), grain);
        if (kind < 0.5) { float ring = noise2(vec2(atan(q.z - q.x, q.x) * 9.0, q.y * 1.3)); wood = mix(vec3(0.21, 0.14, 0.09), vec3(0.50, 0.37, 0.26), ring); float band = step(0.5, fract(q.y * 0.30)); color = mix(mix(vec3(0.80, 0.72, 0.56), vec3(0.16, 0.30, 0.25), band), wood, smoothstep(0.50, 0.54, chip)); color = mix(color, gold, smoothstep(0.08, 0.04, abs(fract(q.y * 0.30) - 0.5) * 0.6) * (1.0 - off_)); metal = 0.12; }
        else if (kind < 1.5) { color = mix(vec3(0.62, 0.40, 0.15), vec3(1.0, 0.80, 0.42), noise2(q.xy * 5.0 + q.z)); color = mix(color, vec3(0.24, 0.34, 0.27), 0.35 * smoothstep(0.60, 0.80, chip)); metal = 0.85; }
        else if (kind < 2.5 || kind > 4.5) {
          // painted boards: dark green with a golden frame and swinging garlands, or the name; below the floor cream and red panels
          bool isLow = kind > 4.5; vec2 u = vOn - 0.5, inch = u * vec2(12.9, isLow ? 2.6 : ${HIGH.toFixed(1)}); vec2 edge = abs(inch) - vec2(isLow ? 5.9 : 5.95, isLow ? 0.95 : 1.42); float frame_ = max(edge.x, edge.y), line = smoothstep(0.13, 0.08, abs(frame_)) + 0.7 * smoothstep(0.05, 0.02, abs(frame_ + 0.30)); color = isLow ? mix(vec3(0.44, 0.12, 0.10), vec3(0.76, 0.68, 0.52), step(frame_, 0.0)) : mix(vec3(0.40, 0.10, 0.12), vec3(0.075, 0.185, 0.165), step(frame_, 0.0)); color *= 0.82 + 0.35 * noise2(inch * vec2(1.4, 9.0) + seed);
          bool isNamed = !isLow && abs(number - ${NAMED.toFixed(1)}) < 0.5; float swing = 0.75 - 1.15 * pow(cos(inch.x * 0.527), 2.0), leafy = smoothstep(0.30, 0.18, abs(inch.y - swing + 0.35) + 0.16 * noise2(inch * 6.0)) * step(frame_, -0.35), bud = 0.0; for (int one = 0; one < 5; one++) { float x = (float(one) - 2.0) * 2.35, y = 0.40 - 1.15 * pow(cos(x * 0.527), 2.0); bud = max(bud, smoothstep(0.42, 0.36, length(inch - vec2(x, y)) + 0.05 * sin(atan(inch.y - y, inch.x - x) * 5.0))); }
          if (!isNamed && !isLow) { color = mix(color, vec3(0.42, 0.50, 0.24) * (0.7 + 0.6 * noise2(inch * 8.0)), leafy * 0.85); color = mix(color, mix(vec3(0.86, 0.44, 0.38), vec3(0.98, 0.80, 0.66), noise2(inch * 7.0)), bud); }
          color = mix(color, gold, clamp(line, 0.0, 1.0)); metal = clamp(line, 0.0, 1.0) * 0.7; color = mix(color, wood * (isLow ? 0.8 : 1.0), off_ * (isNamed ? 1.0 - named : 1.0)); metal *= 1.0 - off_; if (isLow) color *= 0.55 + 0.45 * smoothstep(-2.6, -0.4, q.y);
          if (isNamed) { vec2 seat = vec2(inch.x / 11.4 + 0.5, inch.y / 2.85 + 0.5); float letter = seat.x > 0.0 && seat.x < 1.0 && seat.y > 0.0 && seat.y < 1.0 ? texture2D(letters, seat).a : 0.0, halo = seat.x > 0.0 && seat.x < 1.0 && seat.y > 0.0 && seat.y < 1.0 ? texture2D(letters, seat, 5.0).a : 0.0; color = mix(color, mix(vec3(0.10, 0.17, 0.15), vec3(1.0, 0.82, 0.48), named), letter * (0.25 + 0.75 * named)); shine += named * (vec3(1.0, 0.62, 0.26) * (0.95 * letter + 0.10 * halo)); }
        }
        else if (kind < 3.5) {
          // old mirrors, five in a row, blind at their edges
          vec2 inch = (vOn - 0.5) * vec2(12.9, ${HIGH.toFixed(1)}); float cell = floor(inch.x / 2.5 + 0.5); vec2 e = abs(vec2(inch.x - cell * 2.5, inch.y)) - vec2(1.02, 1.36); float frame_ = max(e.x, e.y); bool isMirror = frame_ < 0.0; float blind = smoothstep(0.45, 0.85, fbm2(inch * 1.3 + seed) + 0.45 * smoothstep(-0.45, 0.0, frame_)); vec3 back = reflect(-view, normalize(n + 0.015 * vec3(noise2(inch * 2.0) - 0.5))); color = isMirror ? mix(vec3(0.62, 0.66, 0.62), vec3(0.36, 0.33, 0.27), blind) : mix(vec3(0.42, 0.11, 0.12), gold, smoothstep(0.14, 0.09, abs(frame_ - 0.12))); metal = isMirror ? 0.92 * (1.0 - 0.7 * blind) : 0.3; if (isMirror) shine += vec3(1.0, 0.68, 0.34) * lamps * (1.0 - blind) * 0.22 * (0.4 + 0.6 * pow(0.5 + 0.5 * sin(back.x * 40.0 + cell * 2.0), 6.0));
        }
        else { color = mix(gold, vec3(0.40, 0.12, 0.12), off_ * 0.6); metal = 0.6; }
        vec3 back = reflect(-view, n), colour = lightIt(color, n, at); colour = mix(colour, color * 1.5 * airAt(normalize(vec3(back.x, abs(back.y), back.z)), 0.0) + color * vec3(1.0, 0.66, 0.34) * lamps * 0.60, metal * 0.62); colour += sunColour * metal * color * pow(max(dot(back, sunWay), 0.0), 26.0) * 1.2;
        gl_FragColor = vec4(intoAir(colour + shine, vWorld), 1.0);
      }`}), flip);

  // the sixteen sheets of cloth, and the short scalloped cloth that hangs from the edge
  const cloth = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1, 16, 44); cloth.setAttribute("position", plane.attributes.position); cloth.setIndex(plane.index); cloth.setAttribute("aSheet", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({length: SHEETS}, (_, number) => number)), 1)); cloth.instanceCount = SHEETS;
  const TO_WORLD = `float way = (aSheet + 0.5) / ${SHEETS.toFixed(1)} * 6.28318; mat2 seat = mat2(cos(way), -sin(way), sin(way), cos(way)); p.xz = withCarousel(seat * p.xz); n.xz = withCarousel(seat * n.xz);`;
  for (const flip of [1, -1]) add(cloth, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
    vertexShader: `${TURNED} ${CLOTH} uniform float flip; varying vec3 vWorld, vNormal_; varying vec3 vOn; void main() { float u = position.y + 0.5, v = position.x * 2.0, du = u > 0.5 ? -0.02 : 0.02, dv = v > 0.0 ? -0.04 : 0.04; vec3 p = clothAt(u, v), n = normalize(cross((clothAt(u, v + dv) - p) / dv, (clothAt(u + du, v) - p) / du) + vec3(0.0, 1e-5, 0.0)); ${TO_WORLD} vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = n; vOn = vec3(u, v, aSheet); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: `${NOISE} ${AIR} uniform float flip; varying vec3 vWorld, vNormal_, vOn;
      void main() {
        ${HIDE} vec3 at = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n; float u = vOn.x, v = vOn.y, sheet = floor(vOn.z + 0.5), weave = noise2(vec2(v * 60.0, u * 260.0)), stain = fbm2(vec2(v * 1.6 + sheet * 5.0, u * 5.0)); vec3 cream = vec3(0.90, 0.80, 0.62), rose = mix(vec3(0.72, 0.27, 0.25), vec3(0.88, 0.48, 0.38), 0.5 + 0.5 * mod(sheet, 2.0)); float stripe = smoothstep(0.30, 0.33, abs(fract(v * 1.5 + 0.5) - 0.5) * 1.0); vec3 color = mix(rose, cream, stripe); color = mix(color, rose * mix(1.18, 0.78, u), roof * 0.72); color *= (0.84 + 0.12 * weave) * (1.0 - 0.34 * smoothstep(0.48, 0.80, stain)); color = mix(color, vec3(0.86, 0.62, 0.28), smoothstep(0.95, 0.975, abs(v)) * 0.8 + smoothstep(0.020, 0.012, u));
        // light goes through the cloth, and the bulbs along its edge light it from below
        vec3 colour = lightIt(color, n, at) + throughIt(color, n, at) * 0.9 + color * vec3(1.0, 0.58, 0.26) * lamps * exp(-u * 2.6) * 0.55; gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
      }`}), flip);
  const hem = new THREE.InstancedBufferGeometry(), strip = new THREE.PlaneGeometry(1, 1, 60, 5); hem.setAttribute("position", strip.attributes.position); hem.setIndex(strip.index); hem.setAttribute("aSheet", cloth.attributes.aSheet); hem.instanceCount = SHEETS;
  for (const flip of [1, -1]) add(hem, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide,
    vertexShader: `${TURNED} uniform float flip, time, wind; attribute float aSheet; varying vec3 vWorld, vNormal_, vOn; void main() { float u = 0.5 - position.y, v = position.x, arch = sqrt(max(1.0 - pow(abs(fract(v * 6.0) - 0.5) * 2.0, 2.0), 0.0)), fold = sin(v * 37.7) * 0.10 * u; vec3 p = vec3(v * ${(2 * FLOOR * Math.sin(Math.PI / SHEETS)).toFixed(3)}, ${(RIM - 0.2).toFixed(2)} - u * (0.75 + 0.75 * arch), ${(FLOOR * Math.cos(Math.PI / SHEETS)).toFixed(3)} + fold + 0.18 * wind * u * sin(time * 1.9 + v * 8.0 + aSheet * 2.0)), n = normalize(vec3(-cos(v * 37.7) * 0.6 * u, 0.0, 1.0)); ${TO_WORLD} vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = n; vOn = vec3(u, v, aSheet); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: `${NOISE} ${AIR} uniform float flip; varying vec3 vWorld, vNormal_, vOn; void main() { ${HIDE} vec3 at = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n; vec3 color = mix(vec3(0.70, 0.24, 0.23), vec3(0.88, 0.78, 0.60), step(0.5, fract(vOn.y * 3.0))) * (0.8 + 0.3 * noise2(vec2(vOn.y * 60.0, vOn.x * 9.0))); color = mix(color, vec3(0.84, 0.60, 0.26), smoothstep(0.80, 0.88, vOn.x)); gl_FragColor = vec4(intoAir(lightIt(color, n, at) + throughIt(color, n, at) * 0.8 + color * vec3(1.0, 0.6, 0.28) * lamps * 0.4, vWorld), 1.0); }`}), flip);

  // the bulbs: each a small glass with a glowing wire, and round it a soft light
  const bulb = new THREE.InstancedBufferGeometry(); bulb.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); bulb.setIndex([0, 1, 2, 0, 2, 3]); bulb.setAttribute("aBulb", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({length: BULBS}, (_, number) => number)), 1)); bulb.instanceCount = BULBS;
  for (const flip of [1, -1]) add(bulb, new THREE.ShaderMaterial({uniforms: {...air, ...own, flip: {value: flip}}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `${TURNED} uniform float flip, levels[${BULBS}], lamps, time; attribute float aBulb; varying vec3 vWorld; varying vec2 vOn; varying float vMuch, vBurns; void main() { float part = (aBulb + 0.5) / ${(BULBS / SHEETS).toFixed(1)}, sheet = floor(part), way = (sheet + 0.5) / ${SHEETS.toFixed(1)} * 6.28318, x = (fract(part) - 0.5) * ${(2 * FLOOR * Math.sin(Math.PI / SHEETS)).toFixed(3)}; mat2 seat = mat2(cos(way), -sin(way), sin(way), cos(way)); vec3 p = vec3(x, ${(RIM - 0.35).toFixed(2)}, ${(FLOOR * Math.cos(Math.PI / SHEETS)).toFixed(3)}); p.xz = withCarousel(seat * p.xz);
      float own = fract(sin(aBulb * 91.7) * 4375.5), cough = lamps < 0.999 ? step(own, lamps * 1.05) * (0.75 + 0.25 * step(0.35, fract(sin(floor(time * 13.0) + aBulb * 7.0) * 437.5))) : 1.0; vBurns = cough * step(0.001, lamps); vMuch = levels[int(aBulb + 0.5)]; vec3 to = cameraPosition - p * vec3(1.0, flip, 1.0); float away = length(to); vWorld = p * vec3(1.0, flip, 1.0); vec4 seen = viewMatrix * vec4(vWorld + to / away * 0.7, 1.0); seen.xy += position.xy * 1.9; vOn = position.xy; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `${NOISE} ${AIR} uniform float flip; varying vec3 vWorld; varying vec2 vOn; varying float vMuch, vBurns; void main() { ${HIDE} float r = length(vOn), glass = smoothstep(0.225, 0.205, r), burn = vBurns * (0.55 + 0.75 * vMuch + 0.12 * beat); vec3 ball = mix(vec3(0.34, 0.30, 0.24), hazeColour, 0.4) * (0.5 + 0.7 * smoothstep(0.02, 0.0, length(vOn - vec2(-0.07, 0.08)) - 0.02)); vec3 light = mix(vec3(1.0, 0.58, 0.20), vec3(1.0, 0.90, 0.66), smoothstep(0.24, 0.02, r)) * burn; vec3 colour = glass * mix(ball, light * 1.35 + 0.2, clamp(vBurns, 0.0, 1.0)) + light * (0.20 * exp(-r * 5.2) + 0.05 * exp(-r * 2.0)) * smoothstep(1.0, 0.55, r); gl_FragColor = vec4(colour, glass); }`}), flip, 2);

  return {meshList, named, setLevels(list) { levels.value.set(list); }};
}

// One old lantern on a long wire: four panes in a brass frame. `set({x, y, z, swing, light})` hangs it with its middle there, `set(null)` takes it away
export function buildLantern(air) {
  const pile = buildPile(), WIRE = 24, own = {hang: {value: new THREE.Vector3()}, swing: {value: 0}, light: {value: 1}};
  pile.add(new THREE.CylinderGeometry(0.03, 0.03, WIRE, 6), BRASS, put(0, WIRE / 2 + 1.35, 0)); pile.add(new THREE.ConeGeometry(0.85, 0.62, 4).rotateY(Math.PI / 4), BRASS, put(0, 1.12, 0)); pile.add(new THREE.TorusGeometry(0.17, 0.04, 8, 18), BRASS, put(0, 1.52, 0)); pile.add(new THREE.BoxGeometry(1.06, 0.12, 1.06), BRASS, put(0, -0.86, 0)); pile.add(new THREE.BoxGeometry(1.0, 0.10, 1.0), BRASS, put(0, 0.80, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) pile.add(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 8), BRASS, put(x * 0.46, 0, z * 0.46));
  pile.add(new THREE.BoxGeometry(0.86, 1.6, 0.86), GLASS, put(0, 0, 0));
  const geometry = pile.finish(), meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...own, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `uniform float flip, swing; uniform vec3 hang; attribute vec2 aLook, aOn; varying vec3 vWorld, vNormal_, vOwn; varying float vGlass; void main() { float up_ = ${WIRE.toFixed(1)}, c = cos(swing), s = sin(swing); vec2 p = vec2(position.x, position.y - up_); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y); vOwn = position; vWorld = (vec3(p.x, p.y + up_, position.z) + hang) * vec3(1.0, flip, 1.0); vNormal_ = vec3(c * normal.x - s * normal.y, s * normal.x + c * normal.y, normal.z); vGlass = step(${(GLASS - 0.5).toFixed(1)}, aLook.x); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} uniform float flip, light; varying vec3 vWorld, vNormal_, vOwn; varying float vGlass; void main() { ${HIDE} vec3 at = vWorld * vec3(1.0, flip, 1.0), n = normalize(vNormal_); if (dot(n, cameraPosition * vec3(1.0, flip, 1.0) - at) < 0.0) n = -n; float grime = fbm2(vOwn.xy * 3.0 + vOwn.z * 2.0), flame = exp(-pow(length(vOwn.xy * vec2(1.0, 0.62) - vec2(0.0, -0.18)) / 0.17, 2.0)); vec3 brass = mix(vec3(0.34, 0.21, 0.09), vec3(0.80, 0.56, 0.25), grime), colour = lightIt(brass, n, at) + brass * vec3(1.0, 0.6, 0.25) * light * 0.35; vec3 glass = mix(vec3(1.0, 0.50, 0.16), vec3(1.0, 0.86, 0.52), flame) * (0.50 + 1.5 * flame) * light * (1.0 - 0.45 * smoothstep(0.4, 0.8, grime)); gl_FragColor = vec4(intoAir(mix(colour, glass, vGlass), vWorld), 1.0); }`}));
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = flip < 0 ? -5 : 0;
    return mesh;
  });

  return {meshList, set(place) { meshList.forEach((mesh) => { mesh.visible = Boolean(place); }); if (!place) return; own.hang.value.set(place.x, place.y, place.z); own.swing.value = place.swing; own.light.value = place.light; }};
}

// Where a place on the carousel stands in the world when it has turned by `spin`
export const turnPlace = (x, z, spin) => ({x: Math.cos(spin) * x + Math.sin(spin) * z, z: -Math.sin(spin) * x + Math.cos(spin) * z});
