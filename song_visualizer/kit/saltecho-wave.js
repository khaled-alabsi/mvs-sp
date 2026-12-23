// The mountain-high wave: one wall of clear green water across the whole flat. It rises on the horizon, comes on, curls over
// whoever looks and leaves a hollow to fly through, with foam and salt grains torn off its lip and two fading echoes behind.
import * as THREE from "three";
import {smooth} from "./song.js";
import {NOISE_GLSL, buildDust} from "./saltecho-grains.js";
import {ECHO_HUES} from "./saltecho-world.js";

const hash = (number) => (((Math.sin(number * 127.1) * 43758.5453) % 1) + 1) % 1;
const WIDE = 2800;

// The curl seen from the side, as [towards the viewer, up]: foot on the salt, hollow face, crest, falling lip
const CURL = [[46, -4], [20, 0], [-6, 8], [-20, 28], [-21, 54], [-9, 79], [13, 93], [36, 90], [52, 74], [58, 52], [57, 38]];
// The same water before it breaks: a steep swell with its lip still gathered at the crest
const SWELL = [[46, -4], [22, 0], [6, 9], [-4, 26], [-7, 48], [-5, 68], [0, 82], [5, 90], [9, 92], [11, 91], [12, 89]];
const along = (list) => new THREE.SplineCurve(list.map(([x, y]) => new THREE.Vector2(x, y)));
const [curled, swollen] = [along(CURL), along(SWELL)];
export const bendAt = (x) => Math.sin(x * 0.011) * 7 + Math.sin(x * 0.027 + 2) * 2.5;
const highAt = (x) => 1 + Math.sin(x * 0.008 + 1) * 0.07 + Math.sin(x * 0.031) * 0.025;

// Where the wave's crest line stands, by the seconds of the event
const PLACE = [[0, -430], [2.8, -215], [4.4, -62], [5.6, 0], [20, 4]];
export function waveZ(age) {
  const next = Math.max(1, PLACE.findIndex((key) => key[0] >= age));
  const [a, b] = [PLACE[next - 1], PLACE[next]];
  return a[1] + (b[1] - a[1]) * smooth(a[0], b[0], age);
}
export const waveRise = (age) => 0.46 + smooth(0, 2.6, age) * 0.54;
export const waveCurl = (age) => smooth(1.8, 4.6, age);

export function buildWave() {
  const group = new THREE.Group();
  const [ACROSS, UP] = [360, 90];
  const flat = [];
  const spots = [];
  const places = [];
  const faces = [];
  for (let row = 0; row <= UP; row += 1) {
    for (let column = 0; column <= ACROSS; column += 1) {
      const u = row / UP;
      const x = (column / ACROSS - 0.5) * WIDE;
      const hang = u > 0.8 ? (u - 0.8) * (Math.sin(x * 0.047) * 22 + Math.sin(x * 0.013 + 4) * 16) : 0;
      for (const [list, curve] of [[spots, curled], [flat, swollen]]) {
        const point = curve.getPoint(u);
        list.push(x, point.y * highAt(x) - (list === spots ? Math.max(0, hang) : 0), point.x + bendAt(x) * smooth(0, 0.2, u));
      }
      places.push(x / 100, u);
      if (row < UP && column < ACROSS) {
        const one = row * (ACROSS + 1) + column;
        faces.push(one, one + 1, one + ACROSS + 1, one + 1, one + ACROSS + 2, one + ACROSS + 1);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  shape.setAttribute("aFlat", new THREE.Float32BufferAttribute(flat, 3));
  shape.setAttribute("uv", new THREE.Float32BufferAttribute(places, 2));
  shape.setIndex(faces);
  const walls = [0x1fbf8a, ECHO_HUES[2], ECHO_HUES[4]].map((tone, number) => {
    const uniforms = {now: {value: 0}, curl: {value: 0}, dark: {value: 0}, tone: {value: new THREE.Color(tone)}, much: {value: [1, 0.5, 0.3][number]}};
    const material = new THREE.ShaderMaterial({
      uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: number === 0,
      vertexShader: `attribute vec3 aFlat; uniform float curl, now, dark; varying vec2 vPlace; varying vec3 vWorld; varying float vTall; ${NOISE_GLSL}
        void main() {
          vPlace = uv;
          vec3 at = mix(aFlat, position, curl);
          float rough = (fbm(vec2(uv.x * 9.0, uv.y * 7.0 - now * 0.9)) - 0.47) * smoothstep(0.06, 0.3, uv.y);
          at.z += rough * 7.0; at.y += rough * 3.0;
          vTall = at.y / 90.0;
          at.y *= 1.0 + dark * (sin(at.x * 0.016) * 0.22 + sin(at.x * 0.043 + 2.0) * 0.1);      // far off, peaks and dips run along it
          vec4 world = modelMatrix * vec4(at, 1.0); vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `uniform float now, much, dark; uniform vec3 tone; varying vec2 vPlace; varying vec3 vWorld; varying float vTall; ${NOISE_GLSL}
        void main() {
          vec2 flow = vec2(vPlace.x * 14.0, vPlace.y * 6.0 - now * 1.4);
          float streak = fbm(flow + fbm(flow * 0.6) * 1.6);
          float fine = fbm(flow * vec2(4.0, 2.0) - vec2(0.0, now));
          vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
          vec3 view = normalize(cameraPosition - vWorld);
          normal = normalize(normal + (vec3(grain(flow * 5.0), grain(flow * 5.0 + 7.0), grain(flow * 5.0 + 13.0)) - 0.5) * 0.45);
          float rim = pow(1.0 - abs(dot(normal, view)), 3.0);
          float height = clamp(vWorld.y / 95.0, 0.0, 1.0);
          float thin = smoothstep(0.55, 0.95, vPlace.y);
          vec3 colour = tone * (0.09 + height * height * 0.5 + thin * 0.35 + pow(streak, 3.0) * 1.5) + vec3(0.0, 0.05, 0.09);
          colour += vec3(1.0, 0.86, 0.62) * (thin * streak * 0.35 + rim * 0.35 + pow(max(dot(reflect(-view, normal), normalize(vec3(0.3, 0.6, -0.5))), 0.0), 40.0));
          float foam = smoothstep(0.9, 0.985, vPlace.y + (fine - 0.5) * 0.16) + smoothstep(0.6, 0.76, fine) * smoothstep(0.62, 0.9, vPlace.y) * 0.8;
          foam += smoothstep(0.2, 0.04, vPlace.y + (fine - 0.5) * 0.14);
          colour = mix(colour, vec3(0.86, 0.94, 0.93), clamp(foam, 0.0, 1.0));
          // far off it is a dark swell with the light along its crest
          float crest = smoothstep(0.74, 0.97, vTall + (fine - 0.5) * 0.14);
          colour = mix(colour, mix(vec3(0.003, 0.07, 0.12) * (0.5 + streak), vec3(0.95, 0.98, 0.9), crest), dark);
          float solid = clamp(0.86 + rim * 0.14 + foam, 0.0, 1.0) * smoothstep(0.0, 0.07, vPlace.y);
          gl_FragColor = vec4(colour, mix(solid, smoothstep(0.0, 0.07, vPlace.y), dark) * much);
        }`,
    });
    const wall = new THREE.Mesh(shape, material);
    wall.frustumCulled = false;
    wall.renderOrder = 3 - number;
    group.add(wall);
    return {wall, uniforms};
  });
  const SPRAY = 14000;
  const spray = buildDust(SPRAY, {size: 0.42, glow: false});
  spray.renderOrder = 5;
  group.add(spray);
  const colour = new THREE.Color();
  function show(t, age, echo) {
    const rise = waveRise(age);
    const curl = waveCurl(age);
    walls.forEach(({wall, uniforms}, number) => {
      const own = age - number * echo * 1.5;
      wall.visible = own > 0;
      wall.position.set(number * 37, 0, waveZ(Math.max(0, own)) - number * 150);
      // each echo stands higher behind, so its crest shows in its own colour over the one before
      wall.scale.set(1, waveRise(own) * (1 + number * 0.42), 1 - number * 0.1);
      uniforms.now.value = t - number * echo;
      uniforms.curl.value = waveCurl(own);
      uniforms.dark.value = number ? 0 : 1 - smooth(0.5, 3.0, age);
    });
    const z = waveZ(age);
    const [open, shut] = [swollen.getPoint(1), curled.getPoint(1)];
    const lip = {x: open.x + (shut.x - open.x) * curl, y: open.y + (shut.y - open.y) * curl};
    for (let number = 0; number < SPRAY; number += 1) {
      // torn off the lip or off the foot, each grain on its own short flight
      const life = (hash(number) + age * (0.55 + hash(number * 3.3) * 0.5)) % 1;
      const x = (hash(number * 1.7) - 0.5) * 520;
      const foot = number % 4 === 0;
      const high = highAt(x) * rise;
      const spread = hash(number * 5.1) - 0.5;
      const at = foot
        ? [x + spread * 9 * life, (hash(number * 2.9) * 20 + 3) * Math.sin(life * Math.PI) * curl, z + 56 + bendAt(x) + life * 16 * hash(number * 4.3)]
        : [x + spread * 14 * life, (lip.y + 8 * hash(number * 2.9)) * high + life * 16 * spread - life * life * 34, z + lip.x + bendAt(x) - life * (6 + 26 * hash(number * 4.3)) * (1 - curl) + life * spread * 18];
      colour.set(ECHO_HUES[number % 9 ? 0 : 1 + number % 6]);
      spray.put(number, at[0], Math.max(0.2, at[1]), at[2], age > 0.8 ? (1 - life) * (0.3 + hash(number * 6.1) * 1.1) : 0, colour, 0.95);
    }
    spray.finish();
  }
  return {group, show};
}
