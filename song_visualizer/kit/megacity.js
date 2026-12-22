// A rainy city of high towers at dusk: the sky with a burning sun, the towers whose lit floors are an equalizer, light signs, the wet street that
// mirrors all of it, cars, and rain. `way` is how far the street has moved past the middle of the scene.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix, smooth} from "./song.js";

export const STREET = 25;    // from the middle of the street to the first tower
export const ROW_GAP = 27;
export const HAZE = 0x2b1a2e;
const ROWS = 30;
const ROWS_BEHIND = 9;
const LANES = 3;
const LANE_GAP = 27;
const KINDS = 3;
const SIGNS = 26;
const CARS = 120;
const CAR_FIELD = 640;
const DROPS = 2600;

// What every shader of the city knows: noise, the haze towards the sun, and the light of two explosions
export const cityLight = {blastSpot: {value: [new THREE.Vector3(), new THREE.Vector3()]}, blastPaint: {value: [new THREE.Vector3(), new THREE.Vector3()]}, bolt: {value: 0}, bass: {value: 0}, t: {value: 0},
                          tone: {value: new THREE.Matrix3()}, gold: {value: 0}};    // `tone` turns the colours of the sun and the haze into others, `gold` the blue floors into golden ones
const COMMON = `
  uniform vec3 blastSpot[2], blastPaint[2]; uniform float bolt, bass, t, gold; uniform mat3 tone;
  float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float cloud(vec2 p) { return soft(p) * 0.5 + soft(p * 2.1 + 3.0) * 0.27 + soft(p * 4.3 + 7.0) * 0.15 + soft(p * 8.9) * 0.08; }
  const vec3 SUN = vec3(0.0, 0.158, -0.987);
  vec3 haze(vec3 to) {
    float sun = distance(to, SUN);
    return tone * (vec3(0.026, 0.03, 0.06) + vec3(0.5, 0.11, 0.13) * exp(-sun * 1.9) * 0.55 + vec3(1.0, 0.36, 0.12) * exp(-sun * 5.5) * 0.45) + vec3(0.2, 0.26, 0.4) * bolt * 0.25;
  }
  vec3 fire(vec3 spot, vec3 side) {
    vec3 sum = vec3(0.0);
    for (int one = 0; one < 2; one++) { vec3 to = blastSpot[one] - spot; float far2 = dot(to, to); sum += blastPaint[one] * max(dot(side, to / sqrt(far2)), 0.0) / (1.0 + far2 * 0.0022); }
    return sum;
  }`;

function buildSky() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(780, 64, 40), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: {...cityLight, boltAt: {value: 0}},
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${COMMON} uniform float boltAt; varying vec3 way;
      void main() {
        vec3 to = normalize(way); float high = max(to.y, 0.0);
        vec2 flat_ = to.xz / (high + 0.16);
        float low = cloud(flat_ * 0.9 + vec2(t * 0.018, t * 0.03) + cloud(flat_ * 1.7) * 0.6);
        float thick = smoothstep(0.32, 0.72, low);
        float sun = distance(to, SUN);
        vec3 colour = mix(vec3(0.02, 0.045, 0.1), vec3(0.006, 0.01, 0.03), smoothstep(0.1, 0.7, high));
        vec3 lit = tone * (vec3(0.07, 0.05, 0.1) + vec3(1.0, 0.28, 0.14) * exp(-sun * 2.0) * 1.1);
        float under = smoothstep(0.1, -0.12, low - cloud(flat_ * 0.9 + vec2(t * 0.018, t * 0.03 + 0.12) + cloud(flat_ * 1.7) * 0.6));
        colour = mix(colour, lit * (0.35 + under * 1.1), thick * smoothstep(0.02, 0.2, high));
        colour += vec3(0.5, 0.62, 1.0) * bolt * thick * exp(-abs(atan(to.x, -to.z) - boltAt) * 1.6) * 0.9;
        colour = mix(haze(to), colour, smoothstep(0.0, 0.16, to.y));

        // The sun: a boiling disc behind thin smoke
        vec2 disc = vec2(to.x, to.y - SUN.y) / 0.118;
        float round_ = length(disc);
        float boil = cloud(disc * 3.2 + vec2(t * 0.1, -t * 0.16)) * 0.65 + cloud(disc * 9.0 - t * 0.12) * 0.35;
        vec3 body = tone * mix(vec3(1.0, 0.1, 0.03), vec3(1.0, 0.62, 0.2), smoothstep(0.32, 0.68, boil)) * (0.75 + bass * 0.75) * mix(0.62, 1.0, sqrt(max(0.0, 1.0 - round_ * round_)));
        float veil = 0.6 + 0.4 * smoothstep(0.66, 0.4, cloud(vec2(to.x * 9.0 + t * 0.05, to.y * 30.0)));
        colour = to.z < 0.0 ? mix(colour, body * veil, smoothstep(1.0, 0.985, round_)) : colour;
        if (to.z < 0.0) colour += tone * vec3(1.0, 0.3, 0.1) * exp(-max(round_ - 1.0, 0.0) * 3.4) * step(1.0, round_) * (0.3 + bass * 0.4) * veil;

        float turn = atan(to.x, -to.z);
        float crooked = boltAt + (soft(vec2(high * 16.0, boltAt * 9.0)) - 0.5) * 0.3 + (soft(vec2(high * 70.0, boltAt)) - 0.5) * 0.05;
        float line = exp(-abs(turn - crooked) * 420.0) * 3.4 + exp(-abs(turn - crooked) * 30.0) * 0.25;
        colour += vec3(0.62, 0.78, 1.0) * bolt * line * step(0.0, to.y) * smoothstep(0.75, 0.4, high);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  sky.renderOrder = -2;

  return sky;
}

// Towers in a cube of one unit, each a pile of boxes [wide, deep, from, to, x, z]
const pile = (boxList) => boxList.map(([wide, deep, from, to, x = 0, z = 0]) => new THREE.BoxGeometry(wide, to - from, deep).translate(x, (from + to) / 2, z));
const buildTowerShapes = () => [
  pile([[1, 1, 0, 0.66], [0.8, 0.8, 0.66, 0.86], [0.56, 0.56, 0.86, 0.96], [0.3, 0.3, 0.96, 0.985], [0.03, 0.03, 0.985, 1.12]]),
  [...pile([[0.9, 0.9, 0, 0.95], [1, 1, 0.95, 0.972], [0.5, 0.34, 0.972, 1]]),
   ...pile([-1, 1].flatMap((x) => [-1, 1].map((z) => [0.13, 0.13, 0, 1, x * 0.44, z * 0.44])))],
  [new THREE.CylinderGeometry(0.54, 0.54, 0.8, 8, 1).rotateY(Math.PI / 8).translate(0, 0.4, 0), new THREE.CylinderGeometry(0.42, 0.54, 0.12, 8, 1).rotateY(Math.PI / 8).translate(0, 0.86, 0),
   new THREE.CylinderGeometry(0.57, 0.57, 0.012, 8, 1).rotateY(Math.PI / 8).translate(0, 0.8, 0), new THREE.CylinderGeometry(0.02, 0.05, 0.24, 6, 1).translate(0, 1.03, 0)],
].map((list) => {
  const shape = mergeGeometries(list).toNonIndexed();
  shape.computeVertexNormals();    // flat sides, also on the round tower: its windows are counted along each side
  return shape;
});

function buildTowers(most) {
  const material = new THREE.ShaderMaterial({uniforms: cityLight,
    vertexShader: `attribute vec3 aSize; attribute vec3 aLook; varying vec3 at, side, size, spot, look_;
      void main() { at = position * aSize; side = normal; size = aSize; look_ = aLook; vec4 place = modelMatrix * instanceMatrix * vec4(position, 1.0); spot = place.xyz; gl_Position = projectionMatrix * viewMatrix * place; }`,
    fragmentShader: `${COMMON} varying vec3 at, side, size, spot, look_;    // look_: how high its lights stand, its number, how much of it stands
      const vec2 PANE = vec2(1.5, 2.5);
      void main() {
        vec3 n = normalize(side); float level = look_.x, seed = look_.y, stands = look_.z;
        vec3 to = spot - cameraPosition; float far_ = length(to); to /= far_;
        bool isRoof = abs(n.y) > 0.5;
        vec2 wall = isRoof ? at.xz : vec2(dot(at, normalize(vec3(n.z, 0.0, -n.x))) + 40.5, at.y);
        vec2 grid = wall / PANE, cell = floor(grid), in_ = fract(grid), wide = fwidth(grid) * 1.1;
        float blur = clamp(max(wide.x, wide.y) * 1.5 - 0.35, 0.0, 1.0);
        vec2 frame = smoothstep(vec2(0.09, 0.14) - wide, vec2(0.09, 0.14) + wide, in_) * (1.0 - smoothstep(vec2(0.91, 0.8) - wide, vec2(0.91, 0.8) + wide, in_));
        float pane = mix(frame.x * frame.y, 0.55, blur);
        float pier = step(mod(cell.x + floor(seed * 7.0), 6.0), 0.5), ledge = step(mod(cell.y, 12.0), 0.5);
        pane *= (1.0 - pier) * (1.0 - ledge);
        float share = (cell.y + 0.5) * PANE.y / size.y;
        float one = chance(cell + seed * 91.7), two = chance(cell * 1.7 + seed * 37.3 + 5.0);
        float dirt = cloud(wall * vec2(0.16, 0.045) + seed * 13.0);

        // The wall and the glass
        vec3 light = vec3(0.11, 0.12, 0.17) + tone * vec3(1.0, 0.33, 0.14) * max(dot(n, normalize(vec3(0.0, 0.35, -1.0))), 0.0) * 0.55 + vec3(0.45, 0.55, 0.8) * bolt * max(n.y * 0.5 + 0.5, 0.0) * 0.5 + fire(spot, n);
        float groove = mix(0.75 + 0.25 * smoothstep(0.0, 0.12, abs(fract(wall.x * 0.3333) - 0.5)), 1.0, blur);
        vec3 stone = vec3(0.21, 0.2, 0.22) * (0.35 + dirt * 0.95) * groove * (isRoof ? 0.6 : 1.0);
        vec3 back = reflect(to, n);
        float thin = pow(max(1.0 - abs(dot(to, n)), 0.0), 3.0);
        vec3 mirrored = haze(normalize(vec3(back.x, abs(back.y) * 0.6 + 0.02, back.z))) * (0.55 + cloud(back.xy * 3.0 + seed) * 0.9);
        vec3 glass = vec3(0.012, 0.016, 0.026) + mirrored * (0.18 + thin * 0.85) + fire(spot, n) * 0.12;

        // Rooms where somebody is, and above them the floors that the music lights
        vec3 room = mix(vec3(1.0, 0.62, 0.28), vec3(0.62, 0.82, 1.0), step(0.72, two)) * step(0.62, one) * (0.12 + two * 0.5) * (0.75 + 0.25 * step(0.35, fract(in_.x * 2.0 + two)));
        vec3 paint = share < 0.5 ? mix(vec3(0.02, 0.16, 1.0), vec3(0.03, 0.75, 1.0), share * 2.0) : mix(vec3(0.03, 0.75, 1.0), vec3(1.0, 0.12, 0.8), share * 2.0 - 1.0);
        paint = mix(paint, vec3(1.0, 0.24 + share * 0.5, 0.04 + share * share * 0.5), gold);
        float lit = step(share, level) * step(0.1, one);
        float top = step(level - 0.045, share) * lit;
        float work = smoothstep(0.35, 0.95, stands);
        vec3 shine = (paint * lit * (0.5 + two * 0.5 + top * 1.3) + room * (1.0 - lit)) * work;
        vec3 colour = isRoof ? stone * light : mix(stone * light, glass + shine, pane);
        colour += (isRoof ? 0.0 : 1.0) * pier * step(share, level) * paint * 0.5 * smoothstep(0.5, 0.42, abs(in_.x - 0.5)) * smoothstep(0.38, 0.44, abs(in_.x - 0.5) + wide.x) * work;

        // A tower that was hit burns where it broke
        float hurt = (1.0 - work) * smoothstep(0.42, 0.62, soft(wall * vec2(0.3, 0.17) + seed * 9.0));
        colour = mix(colour, vec3(0.01), hurt * 0.85) + vec3(1.0, 0.25, 0.03) * hurt * pow(soft(wall * vec2(1.1, 0.7) + vec2(0.0, -t * 2.0)), 4.0) * 1.7;
        float fog = 1.0 - exp(-pow(far_ / 330.0, 1.5) * (0.65 + 0.55 * exp(-max(spot.y, 0.0) / 26.0)));
        gl_FragColor = vec4(mix(colour, haze(normalize(vec3(to.x, max(to.y, 0.0) * 0.5, to.z))), fog), 1.0);
      }`});
  const place = new THREE.Object3D();
  const meshList = buildTowerShapes().map((geometry) => {
    geometry.setAttribute("aSize", new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3));
    geometry.setAttribute("aLook", new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3));
    const mesh = new THREE.InstancedMesh(geometry, material, most);
    mesh.frustumCulled = false;
    return mesh;
  });
  const usedList = meshList.map(() => 0);

  return {meshList, set(kind, [x, y, z], [wide, high, deep], [turnX, turnZ], level, seed, stands) {
    const mesh = meshList[kind];
    const index = usedList[kind]++;
    place.position.set(x, y, z);
    place.rotation.set(turnX, 0, turnZ);
    place.scale.set(wide, high, deep);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
    mesh.geometry.attributes.aSize.setXYZ(index, wide, high, deep);
    mesh.geometry.attributes.aLook.setXYZ(index, level, seed, stands);
  }, finish() {
    meshList.forEach((mesh, kind) => {
      mesh.count = usedList[kind];
      usedList[kind] = 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.attributes.aSize.needsUpdate = true;
      mesh.geometry.attributes.aLook.needsUpdate = true;
    });
  }};
}

// Upright light signs at the towers: a small equalizer, running arrows, or rings
function buildSigns() {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(SIGNS), 1));
  const bands = {value: new Float32Array(6)};
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({uniforms: {...cityLight, bands},
    vertexShader: "attribute float aSeed; varying vec2 at; varying vec3 side, spot; varying float seed; void main() { at = uv; side = normal; seed = aSeed; vec4 place = modelMatrix * instanceMatrix * vec4(position, 1.0); spot = place.xyz; gl_Position = projectionMatrix * viewMatrix * place; }",
    fragmentShader: `${COMMON} uniform float bands[6]; varying vec2 at; varying vec3 side, spot; varying float seed;
      void main() {
        vec3 paint = 0.5 + 0.5 * cos(6.283 * (seed * 3.0 + vec3(0.0, 0.33, 0.67))); paint = pow(paint, vec3(1.6));
        vec2 in_ = (at - 0.5) * vec2(1.0, 3.0); float kind = floor(seed * 2.999), lit;
        if (kind < 1.0) { float bar = floor(at.x * 6.0); float line = step(0.22, fract(at.x * 6.0)) * step(0.3, fract(at.y * 26.0)); lit = line * step(at.y, bands[int(bar)] * 0.95 + 0.04); }
        else if (kind < 2.0) lit = smoothstep(0.42, 0.5, fract((at.y * 3.0 - abs(at.x - 0.5) * 1.2) * 2.0 - t * 1.4)) * step(abs(at.x - 0.5), 0.36);
        else lit = smoothstep(0.1, 0.0, abs(fract(length(in_) * 2.2 - t * 0.7) - 0.5) - 0.12);
        float frame = step(0.47, max(abs(at.x - 0.5), 0.0)) + step(0.49, abs(at.y - 0.5));
        bool isFace = abs(side.z) > 0.5;
        vec3 colour = isFace ? vec3(0.01) + paint * (lit * (0.75 + bass * 0.7) + min(frame, 1.0) * 0.7) : vec3(0.02) + paint * 0.12;
        float far_ = distance(spot, cameraPosition);
        gl_FragColor = vec4(mix(colour, haze(normalize(spot - cameraPosition)), 1.0 - exp(-pow(far_ / 330.0, 1.5))), 1.0);
      }`}), SIGNS);
  mesh.frustumCulled = false;

  return {mesh, bands};
}

function buildStreet(isTall) {
  const street = new Reflector(new THREE.PlaneGeometry(1500, 1500), {textureWidth: isTall ? 720 : 1280, textureHeight: isTall ? 1280 : 720, clipBias: 0.002, multisample: 4, shader: {
    name: "wet street", uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, way: {value: 0}, waveAt: {value: new THREE.Vector4(0, 0, 0, 0)}},
    vertexShader: "uniform mat4 textureMatrix; varying vec4 mirror; varying vec3 spot; void main() { mirror = textureMatrix * vec4(position, 1.0); vec4 place = modelMatrix * vec4(position, 1.0); spot = place.xyz; gl_Position = projectionMatrix * viewMatrix * place; }",
    fragmentShader: `${COMMON} uniform sampler2D tDiffuse; uniform float way; uniform vec4 waveAt; varying vec4 mirror; varying vec3 spot;
      float line(float at, float from, float wide) { float loose = fwidth(at) * 1.2; return smoothstep(wide + loose, wide - loose, abs(at - from)); }
      void main() {
        vec2 p = vec2(spot.x, spot.z - way); vec3 to = spot - cameraPosition; float far_ = length(to); to /= far_;
        float near_ = clamp(1.0 - far_ / 170.0, 0.0, 1.0);
        float pool = smoothstep(0.42, 0.62, cloud(p * vec2(0.055, 0.035)));
        float side = abs(p.x), walk = smoothstep(${(STREET - 6).toFixed(1)}, ${(STREET - 5.8).toFixed(1)}, side);
        float grain = soft(p * 5.3) * 0.5 + soft(p * 13.0) * 0.5;
        vec3 ground = mix(vec3(0.02, 0.021, 0.026), vec3(0.05, 0.05, 0.056), walk) * (0.55 + mix(0.5, grain, near_) * 0.9);
        ground *= 1.0 - walk * near_ * 0.5 * max(smoothstep(0.06, 0.0, abs(fract(p.x / 2.4) - 0.5) - 0.44), smoothstep(0.06, 0.0, abs(fract(p.y / 2.4) - 0.5) - 0.44));
        float paint = line(side, 0.35, 0.14) + (line(side, 6.4, 0.16) + line(side, 12.8, 0.16)) * step(fract(p.y / 13.5), 0.45) + line(side, ${(STREET - 6.6).toFixed(1)}, 0.12);
        float crossing = step(abs(fract(p.y / 135.0) * 135.0 - 8.0), 3.4) * step(side, ${(STREET - 7).toFixed(1)}) * step(0.5, fract(p.x / 2.6));
        ground = mix(ground, vec3(0.32, 0.31, 0.28), min(paint + crossing, 1.0) * (0.35 + grain * 0.4));

        // Drops make rings in the pools, and a blast runs over the water
        vec2 cell = floor(p * 0.55), in_ = fract(p * 0.55) - 0.5; float number = chance(cell), age = fract(t * 1.3 + number * 7.0), ring = length(in_ + (vec2(chance(cell + 3.0), number) - 0.5) * 0.5);
        float ripple = sin((ring - age * 0.5) * 60.0) * smoothstep(0.09, 0.0, abs(ring - age * 0.5)) * (1.0 - age) * near_ * near_;
        float push = exp(-pow((distance(spot.xz, waveAt.xy) - waveAt.z) / 9.0, 2.0)) * waveAt.w;
        float loose = mix(0.045, 0.006, pool) * (0.35 + grain * 0.65) + push * 0.05;
        vec2 uv = mirror.xy / mirror.w + vec2(ripple * 0.012 + (soft(p * 1.1 + t) - 0.5) * loose * 0.5, 0.0);
        vec3 seen = vec3(0.0); float sum = 0.0;
        for (int tap = -4; tap <= 4; tap++) { float share = float(tap) / 4.0; float much = 1.0 - share * share * 0.75; seen += min(texture2D(tDiffuse, uv + vec2(0.0, share * loose)).rgb, vec3(2.2)) * much; sum += much; }
        float thin = 0.1 + 0.9 * pow(max(1.0 - abs(to.y), 0.0), 4.0);
        vec3 colour = ground * (vec3(0.5, 0.5, 0.62) + fire(spot, vec3(0.0, 1.0, 0.0)) * 1.6 + vec3(0.6, 0.7, 1.0) * bolt * 0.6) + seen / sum * mix(0.3, 0.85, pool) * (0.25 + thin * 0.75) * mix(1.0, 0.4, walk);
        colour += vec3(1.0, 0.55, 0.3) * push * 0.25;
        gl_FragColor = vec4(mix(colour, haze(normalize(vec3(to.x, 0.0, to.z))), 1.0 - exp(-pow(far_ / 330.0, 1.5) * 1.2)), 1.0);
      }`}});
  Object.assign(street.material.uniforms, cityLight);    // the class copies the values; the city's light has to stay one for all
  street.rotation.x = -Math.PI / 2;

  return street;
}

function buildRain(random, isTall) {
  const seedList = new Float32Array(DROPS * 6);
  const endList = new Float32Array(DROPS * 2);
  for (let drop = 0; drop < DROPS; drop += 1) {
    const seed = [random(), random(), random()];
    seedList.set([...seed, ...seed], drop * 6);
    endList.set([0, 1], drop * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(seedList, 3));
  geometry.setAttribute("aEnd", new THREE.BufferAttribute(endList, 1));
  const rain = new THREE.LineSegments(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {t: cityLight.t, bolt: cityLight.bolt, way: {value: 0}, high: {value: isTall ? 90 : 55}},
    vertexShader: `attribute float aEnd; uniform float t, way, high; varying float shine;
      void main() {
        vec3 box = vec3(70.0, high, 70.0);
        vec3 place = position * box + vec3(-t * 6.0, -t * (75.0 + position.x * 25.0), way);
        place = mod(place - cameraPosition, box) - box * 0.5 + cameraPosition;
        place += vec3(0.075, 1.0, 0.0) * aEnd * (1.6 + position.z);
        vec4 seen = viewMatrix * vec4(place, 1.0);
        shine = smoothstep(2.0, 8.0, -seen.z) * smoothstep(36.0, 14.0, -seen.z) * (0.4 + position.y * 0.6); gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: "uniform float bolt; varying float shine; void main() { gl_FragColor = vec4(vec3(0.16, 0.19, 0.26) * shine * (0.55 + bolt * 1.6), 1.0); }"}));
  rain.frustumCulled = false;
  rain.renderOrder = 6;

  return rain;
}

function buildCars(random) {
  const body = mergeGeometries([new THREE.BoxGeometry(2, 0.75, 4.6).translate(0, 0.75, 0), new THREE.BoxGeometry(1.75, 0.65, 2.3).translate(0, 1.4, 0.25)]);
  const paint = [0x0c0d11, 0x1c2230, 0x4b1010, 0x60646c, 0x14181a, 0x8a8f96, 0x3a2a10];
  const shell = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({metalness: 0.75, roughness: 0.22}), CARS);
  const lamp = (z) => mergeGeometries([-0.68, 0.68].map((x) => new THREE.BoxGeometry(0.42, 0.2, 0.08).translate(x, 0.86, z)));
  const white = new THREE.InstancedMesh(lamp(-2.32), new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 1.45, 1.15)}), CARS);
  const red = new THREE.InstancedMesh(lamp(2.32), new THREE.MeshBasicMaterial({color: new THREE.Color(0.7, 0.03, 0.02)}), CARS);
  const colour = new THREE.Color();
  const carList = Array.from({length: CARS}, (_, number) => {
    shell.setColorAt(number, colour.setHex(paint[Math.floor(random() * paint.length)]));
    const lane = [3.4, 9.6, 15.6][number % 3];
    const side = number % 2 ? 1 : -1;
    return {x: side * lane, start: random() * CAR_FIELD, speed: side > 0 ? -(9 + random() * 7) : 9 + random() * 7};
  });
  for (const mesh of [shell, white, red]) mesh.frustumCulled = false;

  return {partList: [shell, white, red], carList};
}

// `readTower(row, side, lane, t)` says how much of a tower stands, 1 to 0. `tone` and `gold` give the city other colours, see `cityLight`
export function buildMegacity({song, random, isTall, readTower, isStreetFree, tone = new THREE.Matrix3(), gold = 0}) {
  const paintCity = () => {                                        // the light is one for all cities of a video, so each one sets its own before it is drawn
    cityLight.tone.value.copy(tone);
    cityLight.gold.value = gold;
  };
  paintCity();
  const world = new THREE.Group();
  const sky = buildSky();
  const towers = buildTowers(ROWS * LANES * 2);
  const {mesh: signs, bands} = buildSigns();
  const street = buildStreet(isTall);
  const rain = buildRain(random, isTall);
  const cars = buildCars(random);
  world.add(...towers.meshList, signs, ...cars.partList);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({color: 0xff2a1a}), ROWS * LANES * 2);
  lamps.frustumCulled = false;
  world.add(lamps);
  const shapeList = Array.from({length: 512}, () => [random(), random(), random(), random()]);
  const readShape = (row, side, lane) => shapeList[((row * 6 + lane * 2 + (side > 0 ? 1 : 0)) % 512 + 512) % 512];
  const readTowerForm = (row, side, lane) => {
    const [one, two, three, four] = readShape(row, side, lane);
    const wide = 20 + two * 4;
    return {kind: Math.floor(three * KINDS) % KINDS, wide, deep: 20 + four * 5, high: 34 + one ** 1.5 * 78 + lane * (16 + two * 18), x: side * (STREET + 12 + lane * LANE_GAP + two), seed: one * 0.7 + three * 0.3};
  };
  const place = new THREE.Object3D();

  return {
    partList: [sky, street, rain], world, sky, readTowerForm,
    draw(t, now, way, {camera, wave}) {
      sky.position.set(camera.position.x, 0, camera.position.z);
      cityLight.t.value = t;
      paintCity();
      cityLight.bass.value = now.bass;
      sky.material.uniforms.boltAt.value = (((now.beatIndex * 0.618) % 1) - 0.5) * 2.4;
      street.material.uniforms.way.value = way;
      street.material.uniforms.waveAt.value.set(...wave);
      rain.material.uniforms.way.value = way;
      for (let band = 0; band < 6; band += 1) bands.value[band] = song.bandAt(t, 0.02 + band * 0.17);

      // 1. The towers: the floors that shine go up and down with the music
      const first = Math.ceil(way / ROW_GAP) - ROWS_BEHIND;
      let signNumber = 0;
      let lampNumber = 0;
      for (let row = first; row < first + ROWS; row += 1) {
        const share = Math.abs(row * ROW_GAP - way) / ((ROWS - ROWS_BEHIND) * ROW_GAP);
        for (let lane = 0; lane < LANES; lane += 1) for (const side of [-1, 1]) {
          const {kind, wide, deep, high, x, seed} = readTowerForm(row, side, lane);
          const [, two, three] = readShape(row, side, lane);
          const stands = clamp(readTower(row, side, lane, t));
          const sound = song.bandAt(t, clamp(0.02 + share * 0.75 + lane * 0.12 + two * 0.06));
          const down = 1 - stands;
          towers.set(kind, [x, -high * down * 0.9, -row * ROW_GAP], [wide, high, deep], [(two - 0.5) * down * 0.55, -side * down * (0.12 + three * 0.2)],
                     clamp(0.04 + sound ** 1.1 * (0.85 + two * 0.35) + now.kick * 0.06), seed, stands);
          const isLit = (t * 0.9 + seed * 5) % 1 < 0.5 && stands > 0.9;
          place.position.set(x, high * [1.12, 1.01, 1.15][kind], -row * ROW_GAP);
          place.rotation.set(0, 0, 0);
          place.scale.setScalar(isLit ? 1 : 0.0001);
          place.updateMatrix();
          lamps.setMatrixAt(lampNumber++, place.matrix);
          if (lane === 0 && three > 0.35 && signNumber < SIGNS && row >= first + 5) {
            place.position.set(side * (STREET - 1.6), 11 + two * 14, -row * ROW_GAP + (three - 0.6) * 16);
            place.scale.set(4.4, 15, 0.7).multiplyScalar(stands > 0.92 ? 1 : 0.0001);
            place.updateMatrix();
            signs.setMatrixAt(signNumber, place.matrix);
            signs.geometry.attributes.aSeed.setX(signNumber, three * 7 % 1);
            signNumber += 1;
          }
        }
      }
      towers.finish();
      signs.count = signNumber;
      signs.instanceMatrix.needsUpdate = true;
      signs.geometry.attributes.aSeed.needsUpdate = true;
      lamps.instanceMatrix.needsUpdate = true;

      // 2. The cars; both directions come again once they are far behind
      cars.carList.forEach(({x, start, speed}, number) => {
        const depth = start - speed * t;
        const seen = depth + Math.ceil((way - 150 - depth) / CAR_FIELD) * CAR_FIELD;
        place.position.set(x, 0, -seen);
        place.rotation.set(0, speed > 0 ? Math.PI : 0, 0);
        place.scale.setScalar(isStreetFree(seen, t) ? 1.1 : 0.0001);
        place.updateMatrix();
        for (const mesh of cars.partList) mesh.setMatrixAt(number, place.matrix);
      });
      for (const mesh of cars.partList) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// The light of an explosion on the city: `power` falls away with its age
export function lightCity(number, spot, power, [red, green, blue] = [1, 0.42, 0.13]) {
  cityLight.blastSpot.value[number].copy(spot);
  cityLight.blastPaint.value[number].set(red, green, blue).multiplyScalar(power);
}

export const readRuin = (age) => mix(1, 0.06, smooth(0, 1.5, age) ** 1.4);
