// What is round the tower of the effect `elevator`: the night sky, the city with its river and streets far below, clouds, the face of the tower
// whose windows are the second equalizer, and the tower's roof.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {SPOT_SHADER, addSpots, spotLight} from "./elevator-light.js";
import {BANDS} from "./elevator-car.js";
import {FLOOR_HIGH, ROOM} from "./elevator-rooms.js";

const NOISE = `
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float cloudy(vec2 p) { return soft(p) * 0.55 + soft(p * 2.3 + 5.0) * 0.3 + soft(p * 5.1 + 11.0) * 0.15; }`;

// The night sky: it follows the camera
export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, middle: {value: new THREE.Color()}, low: {value: new THREE.Color()}, stars: {value: 0}, now: {value: 0}, beat: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(700, 64, 40), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 way; void main() { way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, middle, low; uniform float stars, now, beat; varying vec3 way; ${NOISE}
      void main() {
        vec3 d = normalize(way);
        vec3 colour = mix(low, middle, smoothstep(-0.02, 0.22, d.y));
        colour = mix(colour, top, smoothstep(0.18, 0.75, d.y));
        colour = mix(colour, low * 0.45, smoothstep(0.0, -0.5, d.y));
        vec2 flat_ = vec2(atan(d.z, d.x) * 3.0, d.y * 14.0);
        float wisps = smoothstep(0.5, 0.85, cloudy(flat_ + vec2(now * 0.02, 0.0))) * exp(-pow((d.y - 0.14) * 5.0, 2.0));
        colour += (low * 0.7 + middle * 0.5) * wisps * 0.7;
        vec2 cell = vec2(atan(d.z, d.x) * 150.0, asin(clamp(d.y, -1.0, 1.0)) * 150.0);
        vec2 at = floor(cell), in_ = fract(cell) - 0.5 - (vec2(chance(at + 3.0), chance(at + 9.0)) - 0.5) * 0.6;
        float star = step(0.93 - stars * 0.06, chance(at)) * smoothstep(0.2, 0.0, length(in_));
        float twinkle = 0.6 + 0.4 * sin(now * 3.0 + chance(at + 1.0) * 40.0) + beat * step(0.8, chance(at + 2.0));
        colour += vec3(0.85, 0.9, 1.0) * star * twinkle * (0.18 + stars * 1.3) * smoothstep(0.0, 0.2, d.y);
        float band = exp(-pow(dot(d, normalize(vec3(0.5, 0.55, -0.66))) * 5.0, 2.0));
        colour += vec3(0.2, 0.14, 0.34) * band * stars * (0.35 + cloudy(flat_ * 1.8) * 1.1);
        vec3 moon = normalize(vec3(-0.55, 0.34, 0.76));
        float near_ = distance(d, moon);
        float face = smoothstep(0.052, 0.049, near_);
        colour = mix(colour, vec3(1.0, 0.9, 0.72) * (0.78 + 0.34 * cloudy(d.xy * 60.0)), face);
        colour += vec3(0.5, 0.38, 0.3) * exp(-near_ * 11.0) * 0.55 * (1.0 - face);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  mesh.uniforms = uniforms;

  return mesh;
}

// The city far below: streets that glow, a river that mirrors them, towers with lit windows. y = 0 is the ground
export function buildCity(random) {
  const group = new THREE.Group();
  const uniforms = {now: {value: 0}, beat: {value: 0}, sway: {value: 0}, hazeColour: {value: new THREE.Color()}, ...spotLight};
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 place; void main() { vec4 at = modelMatrix * vec4(position, 1.0); place = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `uniform float now, beat; uniform vec3 hazeColour; varying vec3 place; ${NOISE} ${SPOT_SHADER}
      void main() {
        vec2 p = place.xz;
        float river = abs(p.y - 95.0 - sin(p.x * 0.011) * 45.0 - sin(p.x * 0.031) * 9.0);
        vec3 colour = vec3(0.022, 0.018, 0.045) + cloudy(p * 0.09) * vec3(0.02, 0.012, 0.03);
        vec2 street = abs(fract(p / vec2(19.0, 17.0)) - 0.5) * vec2(19.0, 17.0);
        float road = max(smoothstep(8.4, 8.9, street.x), smoothstep(7.4, 7.9, street.y));
        float lamps = step(0.55, fract(p.x * 0.33 + p.y * 0.33));
        colour += vec3(1.0, 0.55, 0.2) * road * (0.2 + lamps * 0.45);
        float car = max(smoothstep(8.6, 8.9, street.x) * smoothstep(0.86, 0.99, fract(p.y * 0.07 - now * 0.9 + chance(vec2(floor(p.x / 19.0), 1.0)))),
                        smoothstep(7.6, 7.9, street.y) * smoothstep(0.86, 0.99, fract(p.x * 0.07 + now * 0.8 + chance(vec2(floor(p.y / 17.0), 2.0)))));
        colour += vec3(1.0, 0.85, 0.7) * car * 1.1;
        float wet = smoothstep(15.0, 13.0, river);
        vec3 water = vec3(0.015, 0.035, 0.085) + vec3(1.0, 0.6, 0.3) * pow(cloudy(vec2(p.x * 0.3 + sin(p.y * 1.4 + now * 2.0), p.y * 1.8 - now)), 5.0) * 2.6;
        water += vec3(0.3, 0.5, 0.9) * pow(cloudy(vec2(p.x * 0.11, p.y * 0.9 + now * 0.7)), 4.0) * 0.8;
        colour = mix(colour, water, wet);
        colour += vec3(1.0, 0.7, 0.35) * smoothstep(1.2, 0.0, abs(river - 15.0)) * (0.4 + 0.6 * step(0.5, fract(p.x * 0.25)));
        colour += readSpots(place) * 0.85;
        float far = length(p - cameraPosition.xz);
        gl_FragColor = vec4(mix(colour, hazeColour, smoothstep(120.0, 620.0, far)), 1.0);
      }`,
  }));
  group.add(ground);

  // Towers: a body, a set-back crown and a needle, in one shape, stretched to many sizes
  const shape = mergeGeometries([new THREE.BoxGeometry(1, 0.8, 1).translate(0, 0.4, 0), new THREE.BoxGeometry(0.72, 0.13, 0.72).translate(0, 0.865, 0),
                                 new THREE.BoxGeometry(0.44, 0.08, 0.44).translate(0, 0.97, 0), new THREE.CylinderGeometry(0.01, 0.07, 0.16, 6).translate(0, 1.09, 0)]);
  const COUNT = 900;
  const towers = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `uniform float now, beat, sway; varying vec3 place, side_; varying float seed; varying vec2 wall;
      void main() {
        vec4 local = instanceMatrix * vec4(position, 1.0);
        seed = fract(float(gl_InstanceID) * 0.6180339);
        float high = length(instanceMatrix[1].xyz), wide = length(instanceMatrix[0].xyz);
        float lean = sway * (position.y * position.y) * sin(now * 5.97 + local.x * 0.05 + local.z * 0.04);
        local.x += lean * high * 0.16;
        local.y *= 1.0 + sway * beat * 0.12 * sin(seed * 20.0);
        side_ = normal;
        wall = vec2((abs(normal.x) > 0.5 ? position.z : position.x) * wide, position.y * high);
        vec4 at = modelMatrix * local; place = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `uniform float now, beat; uniform vec3 hazeColour; varying vec3 place, side_; varying float seed; varying vec2 wall; ${NOISE} ${SPOT_SHADER}
      void main() {
        vec3 colour = mix(vec3(0.014, 0.012, 0.04), vec3(0.034, 0.015, 0.042), fract(seed * 7.0)) * (abs(side_.x) > 0.5 ? 0.65 : side_.y > 0.5 ? 1.5 : 1.0);
        vec2 pane = wall / vec2(0.9, 1.15);
        vec2 wide = fwidth(pane) * 1.2;
        float window_ = smoothstep(0.18 - wide.x, 0.18 + wide.x, fract(pane.x)) * (1.0 - smoothstep(0.82 - wide.x, 0.82 + wide.x, fract(pane.x)))
                      * smoothstep(0.25 - wide.y, 0.25 + wide.y, fract(pane.y)) * (1.0 - smoothstep(0.8 - wide.y, 0.8 + wide.y, fract(pane.y)));
        float one = chance(floor(pane) + seed * 91.0);
        float lit = step(0.62, one) * (1.0 - step(0.5, abs(side_.y)));
        vec3 tint = fract(seed * 13.0) < 0.6 ? vec3(1.0, 0.64, 0.3) : fract(seed * 13.0) < 0.82 ? vec3(0.55, 0.75, 1.0) : vec3(1.0, 0.42, 0.6);
        float coarse = clamp(max(wide.x, wide.y) * 1.3 - 0.3, 0.0, 1.0);
        colour += tint * mix(window_ * lit, 0.07 * (1.0 - step(0.5, abs(side_.y))), coarse) * (0.25 + one * 0.55);
        colour += tint * step(0.488, abs(fract(wall.y * 0.031 + seed) - 0.5)) * step(0.6, fract(seed * 29.0)) * 0.6;    // a lit crown line
        colour += readSpots(place) * 0.8;
        float far = length(place.xz - cameraPosition.xz);
        gl_FragColor = vec4(mix(colour, hazeColour, smoothstep(120.0, 620.0, far) * 0.92), 1.0);
      }`,
  }), COUNT);
  towers.frustumCulled = false;
  const spot = new THREE.Object3D();
  for (let number = 0, made = 0; made < COUNT && number < COUNT * 3; number += 1) {
    const turn = random() * Math.PI * 2;
    const far = 45 + random() ** 1.3 * 470;
    const x = Math.round((Math.cos(turn) * far) / 19) * 19 + (random() - 0.5) * 5;
    const z = Math.round((Math.sin(turn) * far) / 17) * 17 + (random() - 0.5) * 4;
    if (Math.abs(z - 95 - Math.sin(x * 0.011) * 45 - Math.sin(x * 0.031) * 9) < 22 || Math.hypot(x, z) < 42) continue;
    const high = 6 + random() ** 2.4 * (far > 120 ? 52 : 26);
    spot.position.set(x, 0, z);
    spot.scale.set(5 + random() * 8, high, 5 + random() * 7);
    spot.updateMatrix();
    towers.setMatrixAt(made++, spot.matrix);
    towers.count = made;
  }
  group.add(towers);
  group.uniforms = uniforms;

  return group;
}

function paintCloud(seed) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 256});
  const pen = canvas.getContext("2d");
  let state = seed * 7919 + 13;
  const chance = () => (state = (state * 16807) % 2147483647) / 2147483647;
  for (let number = 0; number < 130; number += 1) {
    const x = 256 + (chance() - 0.5) * 340;
    const y = 150 + (chance() - 0.5) * 70 - Math.max(0, 1 - Math.abs(x - 256) / 180) * chance() * 60;
    const radius = 18 + chance() * 46;
    const paint = pen.createRadialGradient(x, y, 0, x, y, radius);
    const light = Math.round(150 + (200 - y) * 0.9 + chance() * 30);
    paint.addColorStop(0, `rgba(${light},${light},${light},0.2)`);
    paint.addColorStop(1, `rgba(${light},${light},${light},0)`);
    pen.fillStyle = paint;
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  return texture;
}

// A sea of clouds, to be laid at a height over the city
export function buildClouds(random) {
  const group = new THREE.Group();
  const materials = [1, 2, 3, 4].map((seed) => new THREE.SpriteMaterial({map: paintCloud(seed), color: 0x8a78c8, transparent: true, depthWrite: false, opacity: 0.75}));
  for (let number = 0; number < 130; number += 1) {
    const cloud = new THREE.Sprite(materials[number % 4]);
    const turn = random() * Math.PI * 2;
    const far = 30 + random() * 330;
    cloud.position.set(Math.cos(turn) * far, (random() - 0.5) * 14, Math.sin(turn) * far);
    const size = 24 + random() * 46;
    cloud.scale.set(size, size * 0.46, 1);
    group.add(cloud);
  }
  group.materials = materials;

  return group;
}

const WING = 11;                    // the face of the tower beside the rooms
const FACE_HIGH = 300;

// The face of the tower: stone piers with brass and, between them, windows that are an equalizer: each floor listens to one band, and as many
// of its windows are lit as that band is loud, from the room outwards
export function buildFacade() {
  const group = new THREE.Group();
  const uniforms = {bands: {value: new Float32Array(BANDS)}, beat: {value: 0}, ...spotLight};
  const inner = ROOM.half + 0.9;
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 place; void main() { vec4 at = modelMatrix * vec4(position, 1.0); place = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `uniform float bands[${BANDS}]; uniform float beat; varying vec3 place; ${NOISE} ${SPOT_SHADER}
      void main() {
        float up = place.y / ${FLOOR_HIGH.toFixed(1)};
        float storey = floor(up), inY = fract(up);
        int band = int(mod(storey * 5.0 + 3.0, ${BANDS}.0));
        float level = bands[band];
        float out_ = abs(place.x) - ${inner.toFixed(2)};
        float column = out_ / ${(WING / 6).toFixed(4)};
        float pane = floor(column), inX = fract(column);
        float stone = 0.5 + cloudy(place.xy * 2.2) * 0.6 + chance(floor(vec2(place.x * 2.4 + floor(place.y * 4.0) * 0.5, place.y * 4.0))) * 0.25;
        vec3 colour = vec3(0.085, 0.052, 0.07) * stone * (0.7 + 0.5 * smoothstep(0.0, 1.0, inY));
        float arch = length(vec2((inX - 0.5) * 1.8, max(0.0, inY - 0.62) * 4.6));
        float window_ = step(0.17, inX) * step(inX, 0.83) * step(0.2, inY) * step(arch, 0.6) * step(0.0, column) * step(column, 6.0);
        float lit = smoothstep(pane - 0.2, pane + 0.6, level * 7.2);
        vec3 tint = mix(vec3(1.0, 0.56, 0.2), vec3(0.95, 0.22, 0.52), smoothstep(1.0, 4.5, pane));
        tint = mix(tint, vec3(0.3, 0.55, 1.0), smoothstep(4.0, 5.5, pane));
        float blind = 0.8 + 0.2 * step(0.5, fract(inY * 17.0));
        float muntin = step(0.03, abs(inX - 0.5)) * step(0.02, abs(inY - 0.56));
        vec3 glass = vec3(0.025, 0.035, 0.09) + vec3(0.1, 0.13, 0.3) * smoothstep(0.55, 0.9, cloudy(place.xy * 0.6 + 3.0));
        glass = mix(glass, tint * (0.6 + level * 0.8 + beat * 0.3) * blind * (0.75 + inY * 0.5), lit);
        colour = mix(colour, glass * muntin + vec3(0.14, 0.09, 0.03) * (1.0 - muntin), window_);
        float ledge = smoothstep(0.075, 0.06, inY);
        colour = mix(colour, vec3(0.52, 0.34, 0.12) * (0.55 + inY * 8.0), ledge);
        float chevron = step(0.86, fract((inY * 3.0 + abs(inX - 0.5) * 2.4) * 1.0)) * step(inY, 0.17) * step(0.075, inY);
        colour += vec3(0.3, 0.19, 0.06) * chevron;
        colour += readSpots(place) * 0.45;
        float edge = smoothstep(${(WING - 0.5).toFixed(1)}, ${WING.toFixed(1)}, out_);
        colour = mix(colour, vec3(0.45, 0.3, 0.12), edge);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const wings = [-1, 1].map((side) => {
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(WING, FACE_HIGH), material);
    wing.position.set(side * (inner + WING / 2), 0, ROOM.front);
    group.add(wing);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(9, FACE_HIGH).rotateY(side * Math.PI / 2), material);
    back.position.set(side * (inner + WING), 0, ROOM.front - 4.5);
    group.add(back);
    return [wing, back];
  }).flat();
  // Piers that stand out, with a brass rib each
  const stone = addSpots(new THREE.MeshStandardMaterial({color: 0x4a3440, roughness: 0.7, emissive: 0x0c0610}));
  const brass = addSpots(new THREE.MeshStandardMaterial({color: 0xc8964c, metalness: 1, roughness: 0.3}));
  const piers = [-1, 1].flatMap((side) => [2, 4].map((column) => {
    const x = side * (inner + (column * WING) / 6);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.34, FACE_HIGH, 0.55), stone);
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, FACE_HIGH, 10), brass);
    pier.position.set(x, 0, ROOM.front + 0.15);
    rib.position.set(x, 0, ROOM.front + 0.46);
    group.add(pier, rib);
    return [pier, rib];
  }).flat());

  group.show = (middle, readBand, beat, top = Infinity) => {
    for (let band = 0; band < BANDS; band += 1) uniforms.bands.value[band] = readBand(band / (BANDS - 1));
    uniforms.beat.value = beat;
    const height = Math.min(FACE_HIGH, top - (middle - FACE_HIGH / 2));
    for (const part of [...wings, ...piers]) {
      part.scale.y = Math.max(0.001, height / FACE_HIGH);
      part.position.y = middle - FACE_HIGH / 2 + height / 2;
    }
  };

  return group;
}

// The top of the tower: a parapet, stepped crowns at the corners, needles, and a gantry for the cables
export function buildRoof() {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({color: 0x54404c, roughness: 0.75, emissive: 0x0e0812});
  const brass = new THREE.MeshStandardMaterial({color: 0xd7a456, metalness: 1, roughness: 0.26});
  const lamp = new THREE.MeshBasicMaterial({color: new THREE.Color(2, 1.3, 0.6)});
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const half = ROOM.half + 0.9 + WING;
  add(new THREE.BoxGeometry(half * 2, 0.5, 11), stone, 0, 0, ROOM.front - 5.5);
  add(new THREE.BoxGeometry(half * 2 + 0.4, 0.5, 0.4), stone, 0, 0.45, ROOM.front - 0.1);
  add(new THREE.CylinderGeometry(0.09, 0.09, half * 2 + 0.6, 12).rotateZ(Math.PI / 2), brass, 0, 0.75, ROOM.front);
  for (let number = 0; number <= 22; number += 1) {
    const x = -half + (number * half) / 11;
    add(new THREE.BoxGeometry(0.22, 0.6, 0.22), brass, x, 1, ROOM.front - 0.1);
    add(new THREE.SphereGeometry(0.11, 12, 10), lamp, x, 1.42, ROOM.front - 0.1);
  }
  for (const side of [-1, 1]) for (const [wide, tall, y] of [[4.4, 2.2, 1.3], [3, 2, 3.4], [1.8, 1.8, 5.3]]) {
    add(new THREE.BoxGeometry(wide, tall, wide), stone, side * 13, y, -7);
    add(new THREE.BoxGeometry(wide + 0.25, 0.16, wide + 0.25), brass, side * 13, y + tall / 2, -7);
    for (let rib = -2; rib <= 2; rib += 1) add(new THREE.BoxGeometry(0.09, tall, 0.09), brass, side * 13 + (rib * wide) / 5, y, -7 + wide / 2);
  }
  for (const side of [-1, 1]) add(new THREE.ConeGeometry(0.45, 6, 8), brass, side * 13, 9.2, -7);
  // The crown in the middle, behind: rings of rays round a needle
  for (let ring = 0; ring < 4; ring += 1) {
    for (let ray = -6; ray <= 6; ray += 1) add(new THREE.BoxGeometry(0.13, 2.6 - ring * 0.45, 0.1).translate(0, 3.2 - ring * 0.6, 0), brass, 0, 0.6 + ring * 1.9, -8 - ring * 0.2).rotation.z = ray * 0.22;
    add(new THREE.TorusGeometry(3.1 - ring * 0.6, 0.11, 10, 60, Math.PI), brass, 0, 0.6 + ring * 1.9, -8 - ring * 0.2);
  }
  add(new THREE.CylinderGeometry(0.03, 0.3, 14, 10), brass, 0, 14, -8.8);

  return group;
}
