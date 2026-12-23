// The sky city of the effect `wings`: the sky, the clouds it falls through, the broken ground, the seated rulers of cut stone with blank slabs for
// faces and crowns of towers, the arches, the open stone hand, and the ceiling of rules with its turning rings and hanging weights.
import * as THREE from "three";
import {NOISE, buildCopies, buildRock, buildSteel} from "./wings-glsl.js";
import {buildRandom} from "./song.js";

export const CEILING = 440;
export const CELL = 64;                   // of the ceiling
const CELLS = [15, 26];                   // of them across and along
export const ROW = 330;                   // from one ruler to the next along the way
export const SIDE = 175;                  // and from the middle of the way

const box = new THREE.BoxGeometry(1, 1, 1);

export function buildSky() {
  const uniforms = {zenith: {value: new THREE.Color()}, horizon: {value: new THREE.Color()}, below: {value: new THREE.Color()}, sunColour: {value: new THREE.Color()},
                    cloudColour: {value: new THREE.Color()}, sunWay: {value: new THREE.Vector3(0.1, 0.3, -1).normalize()}, stars: {value: 0}, cover: {value: 0.6},
                    time: {value: 0}, flash: {value: 0}};
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3800, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${NOISE}
      uniform vec3 zenith, horizon, below, sunColour, cloudColour, sunWay; uniform float stars, cover, time, flash; varying vec3 way;
      void main() {
        vec3 d = normalize(way);
        vec3 colour = mix(horizon, zenith, pow(clamp(d.y, 0.0, 1.0), 0.55));
        colour = mix(colour, below, smoothstep(0.0, -0.4, d.y));
        float toSun = max(dot(d, sunWay), 0.0);
        colour += sunColour * (pow(toSun, 6.0) * 0.45 + pow(toSun, 60.0) * 0.6 + pow(toSun, 900.0) * 1.2);
        vec3 at = d / (abs(d.y) + 0.22);
        float cloud = fbm3(at * vec3(1.7, 2.6, 1.7) + vec3(time * 0.03, 0.0, time * 0.05)) * 0.7 + fbm3(at * 6.3 - time * 0.04) * 0.3;
        float thick = smoothstep(1.0 - cover, 1.25 - cover * 0.6, cloud);
        float lining = smoothstep(1.0 - cover - 0.08, 1.0 - cover + 0.04, cloud) * (1.0 - thick);
        colour = mix(colour, cloudColour * (0.55 + 0.6 * fbm3(at * 3.1 + 5.0)), thick * 0.8);
        colour += sunColour * lining * (0.08 + pow(toSun, 4.0) * 0.55);
        if (stars > 0.0) {
          vec3 cell = d * 170.0;
          float one = hash1(floor(cell));
          colour += vec3(0.8, 0.86, 1.0) * stars * step(0.987, one) * smoothstep(0.45, 0.05, length(fract(cell) - 0.5)) * (1.0 - thick) * smoothstep(0.02, 0.4, d.y) * (0.6 + 1.4 * fract(one * 91.0));
          colour += vec3(0.2, 0.17, 0.32) * stars * smoothstep(0.45, 0.85, fbm3(d * 3.4)) * smoothstep(0.1, 0.6, d.y) * 0.6;
        }
        colour += flash * vec3(0.6, 0.75, 1.0) * thick * smoothstep(0.55, 0.8, noise3(d * 3.0 + floor(time * 9.0)));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  sky.frustumCulled = false;
  sky.renderOrder = -2;
  sky.uniforms = uniforms;

  return sky;
}

// Soft clouds as cards that turn to the camera: `spotList` holds {x, y, z, size, tone}. A card near the lens fades, so none is seen as a flat patch
export function buildPuffs(spotList, {stretch = 0.62, strength = 0.85} = {}) {
  const geometry = new THREE.InstancedBufferGeometry();
  const card = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute("position", card.attributes.position);
  geometry.setIndex(card.index);
  geometry.instanceCount = spotList.length;
  const spots = new THREE.InstancedBufferAttribute(new Float32Array(spotList.length * 4), 4);
  const tones = new THREE.InstancedBufferAttribute(new Float32Array(spotList.length * 2), 2);
  spotList.forEach(({x = 0, y = 0, z = 0, size = 1, tone = 1}, number) => {
    spots.setXYZW(number, x, y, z, size);
    tones.setXY(number, tone, number * 0.73);
  });
  geometry.setAttribute("aSpot", spots);
  geometry.setAttribute("aTone", tones);
  const uniforms = {light: {value: new THREE.Color(0.8, 0.85, 0.85)}, shade: {value: new THREE.Color(0.2, 0.25, 0.26)}, haze: {value: new THREE.Color(0.4, 0.45, 0.45)},
                    time: {value: 0}, strength: {value: strength}, stretch: {value: stretch}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute vec4 aSpot; attribute vec2 aTone; uniform float stretch; varying vec2 vAt; varying float vTone, vSeed, vFar;
      void main() {
        vAt = position.xy * 2.0; vTone = aTone.x; vSeed = aTone.y;
        vec4 seen = modelViewMatrix * vec4(aSpot.xyz, 1.0);
        vFar = -seen.z / aSpot.w;
        seen.xy += position.xy * aSpot.w * vec2(1.0, stretch);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${NOISE}
      uniform vec3 light, shade, haze; uniform float time, strength; varying vec2 vAt; varying float vTone, vSeed, vFar;
      void main() {
        vec3 at = vec3(vAt * 2.1, vSeed + time * 0.09);
        float body = fbm3(at) * 0.65 + fbm3(at * 2.7 + 9.0) * 0.35;
        float alpha = smoothstep(0.02, 0.55, 1.0 - length(vAt) - (0.62 - body) * 1.1) * strength * smoothstep(0.25, 1.1, vFar);
        if (alpha < 0.004) discard;
        float lit = clamp(0.45 + vAt.y * 0.6 + (body - 0.5) * 1.5, 0.0, 1.0);
        vec3 colour = mix(shade, light, lit) * vTone;
        gl_FragColor = vec4(mix(colour, haze, smoothstep(4.0, 16.0, vFar)), alpha);
      }`}));
  mesh.frustumCulled = false;
  mesh.uniforms = uniforms;
  mesh.spots = spots;

  return mesh;
}

// The blocks of one seated ruler, facing +z, about 270 high: {x, y, z, w, h, d, rx, ry, rz, colour}; and its lit windows
function planRuler(random) {
  const blockList = [];
  const windowList = [];
  const stone = () => new THREE.Color().setHSL(0.08 + random() * 0.5, 0.04, 0.38 + random() * 0.2);
  const put = (x, y, z, w, h, d, more = {}) => blockList.push({x, y, z, w, h, d, colour: stone(), ...more});
  // A wall of courses, each cut into blocks of different length that stand in or out a little
  const course = (x, y, z, wide, high, deep, {tall = 7, long = 13, rough = 1.1} = {}) => {
    const rows = Math.max(1, Math.round(high / tall));
    for (let row = 0; row < rows; row += 1) {
      const h = high / rows;
      let at = -wide / 2;
      while (at < wide / 2 - 0.1) {
        let w = Math.min(wide / 2 - at, long * (0.6 + random() * 0.8));
        if (wide / 2 - at - w < long * 0.35) w = wide / 2 - at;
        const out = (random() - 0.5) * rough * 2;
        put(x + at + w / 2, y + h * (row + 0.5), z + out, w - 0.25, h - 0.25, deep + (random() - 0.5) * rough);
        at += w;
      }
    }
  };
  const windows = (x, y, z, turn, count, gap, size) => {
    for (let number = 0; number < count; number += 1) {
      windowList.push({x: x + Math.cos(turn) * (number - (count - 1) / 2) * gap, y, z: z - Math.sin(turn) * (number - (count - 1) / 2) * gap, w: size, h: size * 2.3, d: 0.8, ry: turn, band: random()});
    }
  };
  const tower = (x, y, z, wide, high) => {
    for (let level = 0; level < 5; level += 1) {
      const w = wide * (1 - level * 0.045);
      put(x, y + high * (level + 0.5) / 5, z, w, high / 5 - 0.6, w, {ry: (random() - 0.5) * 0.08});
      put(x, y + high * (level + 1) / 5 - 0.3, z, w + 1.4, 1, w + 1.4);
      for (const turn of [0, Math.PI / 2, -Math.PI / 2]) if (level % 2 === 0) windows(x + Math.sin(turn) * w / 2, y + high * (level + 0.45) / 5, z + Math.cos(turn) * w / 2, turn, 2, w * 0.34, wide * 0.09);
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) put(x + sx * wide * 0.42, y + high + 1.8, z + sz * wide * 0.42, wide * 0.22, 3.6, wide * 0.22);
    put(x, y + high + 4, z, wide * 0.45, 8, wide * 0.45);
    put(x, y + high + 9.5, z, wide * 0.28, 3, wide * 0.28);
  };

  // Steps and throne: everything put before the legs is the dark throne, what follows is the pale figure
  for (let step = 0; step < 3; step += 1) course(0, step * 7, 6, 150 - step * 16, 7, 120 - step * 14, {long: 22, tall: 7});
  course(0, 21, -34, 78, 128, 16, {tall: 9, long: 17});        // the back ends under the shoulders, so shoulders and head stand against the sky
  for (const side of [-1, 1]) {
    for (let level = 0; level < 6; level += 1) put(side * 74, 21 + level * 21 + 10, -30, 12 - level * 0.5, 20, 22 - level * 0.8);       // buttresses
    tower(side * 74, 147, -30, 11, 20);
    course(side * 63, 21, -2, 16, 66, 52, {long: 9});
    course(side * 63, 87, -2, 21, 6, 60, {long: 12, tall: 6});
    for (let level = 0; level < 6; level += 1) windows(side * 70.6, 34 + level * 9, 0, side * Math.PI / 2, 5, 9, 1.3);
  }
  course(0, 149, -34, 72, 7, 20);
  for (const block of blockList) block.colour.multiplyScalar(0.3);
  const thrones = blockList.length;
  // Legs, feet and lap
  for (const side of [-1, 1]) {
    course(side * 20, 27, 34, 21, 58, 20, {tall: 6.5, long: 9});
    course(side * 20, 21, 42, 25, 9, 34, {tall: 4.5, long: 8});
    for (let toe = 0; toe < 4; toe += 1) put(side * 20 - 9 + toe * 6, 24, 60.5, 5.3, 6, 7, {rx: 0.12});
    put(side * 20, 91, 40, 27, 17, 15, {rx: 0.1});                                   // the knee cap
    put(side * 20, 91, 48.5, 17, 11, 4);
    for (let number = 0; number < 6; number += 1) put(side * 20, 92, 30 - number * 8.6, 26 - number * 0.3, 15 + random() * 2, 8.2);
    for (let number = 0; number < 5; number += 1) put(side * 20, 38 + number * 11, 45.5, 5, 8, 3);
  }
  // Body: courses that widen to the chest, with a ledge between
  for (let level = 0; level < 11; level += 1) {
    const y = 97 + level * 7.6;
    const wide = level < 3 ? 56 - level : 50 + level * 2.4;
    course(0, y, 3 - level * 0.7, wide, 7.6, 30 - Math.abs(level - 7), {tall: 7.6, long: 11, rough: 1.8});
  }
  for (const y of [99, 137, 181]) course(0, y, 4, y === 99 ? 62 : y === 137 ? 66 : 80, 3.5, 32, {tall: 3.5, long: 7, rough: 0.4});
  for (let number = 0; number < 7; number += 1) put(0, 106 + number * 10.5, 18 - number * 0.6, 13 - (number % 2) * 4, 9, 4);        // the row of seals down the front
  // Shoulders, arms along the throne, and hands with fingers
  for (const side of [-1, 1]) {
    for (let plate = 0; plate < 4; plate += 1) put(side * (44 + plate * 4.2), 186 - plate * 6, -3, 34 - plate * 4, 5.6, 34 - plate * 2.5, {rz: -side * (0.12 + plate * 0.1)});
    for (let number = 0; number < 8; number += 1) {                  // the upper arms stand out from the body, with sky between
      const share = number / 7;
      put(side * (48 + share * 17), 166 - share * 61, -9 - share * 2, 16 - share * 2.4, 9.6, 17 - share * 2, {rz: side * 0.27, ry: (random() - 0.5) * 0.1});
    }
    put(side * 65, 102, -10, 18, 16, 18);
    for (let number = 0; number < 6; number += 1) put(side * (65 - number * 0.6), 100 + (number === 0 ? 2 : 0), 0 + number * 7.6, 13 - number * 0.6, 12 - number * 0.6, 7.2);
    put(side * 62, 99, 46, 16, 7, 13);
    for (let finger = 0; finger < 4; finger += 1) {
      const x = side * 62 - 5.9 + finger * 3.95;
      put(x, 99.5, 55, 3.5, 4.4, 8);
      put(x, 96, 60, 3.3, 7, 3.6, {rx: 0.45});
      put(x, 90, 61, 3, 6, 3.2, {rx: 0.1});
    }
    put(side * 52, 98, 49, 4, 5, 10, {ry: side * 0.5});
  }
  for (const block of blockList.slice(thrones)) block.colour.multiplyScalar(1.3);
  // Neck and the slab that stands for a face: a frame, ruled grooves and cracks, and nothing that looks back
  course(0, 180, -8, 22, 12, 18, {tall: 4, long: 8, rough: 0.6});
  put(0, 214, -6, 34, 46, 10);
  for (const side of [-1, 1]) for (let number = 0; number < 6; number += 1) put(side * 18.4, 194.5 + number * 7.8, -3.6, 3.6, 7.4, 13);
  for (const y of [191, 238]) for (let number = 0; number < 6; number += 1) put(-16.5 + number * 6.6, y, -3.4, 6.3, 3.8, 13.5);
  for (let line = 0; line < 9; line += 1) {
    let at = -13;
    while (at < 13) {
      const w = Math.min(13 - at, 1.5 + random() * 6);
      if (random() < 0.8) put(at + w / 2, 197 + line * 4.6, -0.7, w - 0.6, 1.3, 1.1, {colour: new THREE.Color(0x2c302b)});
      at += w + 0.5;
    }
  }
  // The crown: a band, and towers on it
  course(0, 241, -7, 42, 7, 26, {tall: 3.5, long: 7, rough: 0.5});
  for (let number = 0; number < 7; number += 1) {
    const turn = -Math.PI * 0.72 + number * (Math.PI * 1.44 / 6);
    tower(Math.sin(turn) * 17, 248, -7 + Math.cos(turn) * 9, number === 3 ? 9 : 6.6, number === 3 ? 38 : 22 + (number % 2) * 8);
  }

  return {blockList, windowList};
}

// The rulers' blocks cut into `bands` of height, so a ruler can be cut apart; each band is a group that turns about its own middle
export function buildRulerMaker(random) {
  const {blockList, windowList} = planRuler(random);
  const rock = buildRock(0x97968f);
  const BANDS = [0, 52, 96, 130, 163, 190, 241, 400];

  return (isBroken = false) => {
    const group = new THREE.Group();
    const lamp = buildCopies(box, new THREE.MeshBasicMaterial({color: 0xffffff}), []);
    const bandList = BANDS.slice(0, -1).map((low, number) => {
      const band = new THREE.Group();
      const list = blockList.filter(({y}) => y >= low && y < BANDS[number + 1]);
      const middle = Math.min(low + 20, (low + BANDS[number + 1]) / 2);
      const mesh = buildCopies(box, rock, list.map((block) => ({...block, y: block.y - middle})), {shadow: true});
      const lit = windowList.filter(({y}) => y >= low && y < BANDS[number + 1]);
      const lamps = buildCopies(box, lamp.material, lit.map((one) => ({...one, y: one.y - middle, colour: 0x000000})));
      band.add(mesh, lamps);
      band.position.y = middle;
      group.add(band);
      return {band, mesh, lamps, lit, middle};
    });
    const colour = new THREE.Color();
    return {group, bandList, isBroken,
      // Each window listens to one band of the song and burns warm where it is loud
      light(bandOf, dim = 1) {
        for (const {lamps, lit} of bandList) {
          lit.forEach(({band}, number) => {
            const level = bandOf(band);
            lamps.setColorAt(number, colour.setRGB(1.0, 0.56, 0.18).multiplyScalar((0.05 + level ** 2 * 2.6) * dim));
          });
          if (lit.length) lamps.instanceColor.needsUpdate = true;
        }
      },
    };
  };
}

// An arch of wedge stones round a place the bird flies through, on two piers from the ground; `radius` to the inner side
export function buildArch(height, radius, random, material) {
  const list = [];
  const stone = () => new THREE.Color().setHSL(0.3, 0.06, 0.32 + random() * 0.22);
  const steps = 26;
  for (let number = 0; number <= steps; number += 1) {
    const angle = (number / steps) * Math.PI;
    for (const [out, wide, deep] of [[4.5, 9, 16], [12.5, 6, 11]]) {
      if (out > 10 && random() < 0.25) continue;
      const far = radius + out + (random() - 0.5) * 1.6;
      list.push({x: Math.cos(angle) * far, y: height + Math.sin(angle) * far, z: (random() - 0.5) * 1.8, w: wide, h: (Math.PI * far) / steps * 0.94, d: deep + random() * 2, rz: angle, colour: stone()});
    }
  }
  for (const side of [-1, 1]) {
    for (let y = 0; y < height - 3; y += 8) {
      list.push({x: side * (radius + 8), y: y + 4, z: (random() - 0.5) * 2, w: 15 + random() * 2 + (y % 40 === 0 ? 4 : 0), h: 7.8, d: 17 + random() * 3, colour: stone()});
      if (y % 24 === 0) list.push({x: side * (radius + 18), y: y + 4, z: 0, w: 7, h: 20, d: 12, colour: stone()});
    }
  }
  for (let number = 0; number < 40; number += 1) list.push({x: (random() - 0.5) * radius * 3, y: random() * 7, z: (random() - 0.5) * 50, w: 3 + random() * 12, h: 3 + random() * 7, d: 3 + random() * 10, ry: random() * 3, rz: random() - 0.5, colour: stone()});

  return buildCopies(box, material, list, {shadow: true});
}

// An open stone hand as high as `height`, palm up, four fingers and a thumb of jointed blocks; the way through leads between its middle fingers
export function buildHand(height, random, material) {
  const list = [];
  const stone = () => new THREE.Color().setHSL(0.08 + random() * 0.5, 0.05, 0.58 + random() * 0.24);        // paler than the city behind it
  const palm = height - 66;                     // where the fingers begin; the palm stands below, facing +z
  for (let y = 0; y < palm - 62; y += 9) list.push({x: (random() - 0.5) * 2, y: y + 4.5, z: -8 + (random() - 0.5) * 2, w: 52, h: 8.7, d: 24, colour: stone()});
  for (let row = 0; row < 9; row += 1) {          // the palm widens from the wrist to the knuckles, and is hollow in its middle
    const [y, wide] = [palm - 58 + row * 7.6, 62 + Math.sin(Math.min(1, row / 6) * Math.PI / 2) * 46];
    for (let column = 0; column < 9; column += 1) {
      const x = -wide / 2 + (column + 0.5) * wide / 9;
      const hollow = Math.max(0, 1 - Math.hypot(x / 34, (row - 4) / 3));
      list.push({x, y, z: -9 - hollow * 9 + (random() - 0.5) * 2, w: wide / 9 - 0.3, h: 7.3, d: 20, colour: stone()});
    }
  }
  // A finger: bones that narrow and lean further at each joint, each thick at its knuckles, a nail on the last
  const digit = (from, way, bend, long, thick) => {
    const spot = new THREE.Vector3(...from);
    const direction = new THREE.Vector3(...way).normalize();
    long.forEach((length, joint) => {
      const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction), "YXZ");
      for (let piece = 0; piece < 6; piece += 1) {
        const share = (piece + 0.5) / 6;
        const at = spot.clone().addScaledVector(direction, length * share);
        const fat = thick * (1 - (joint + share) * 0.19) * (0.86 + 0.34 * Math.abs(share - 0.5) ** 1.5 * 2.8);
        list.push({x: at.x, y: at.y, z: at.z, w: fat, h: length / 6 + 0.25, d: fat * 1.12, rx: turn.x, ry: turn.y, rz: turn.z, colour: stone()});
        if (joint === long.length - 1 && piece > 2) list.push({x: at.x, y: at.y, z: at.z + fat * 0.56, w: fat * 0.6, h: length / 6, d: fat * 0.16, rx: turn.x, ry: turn.y, rz: turn.z, colour: new THREE.Color(0xc4c2b0)});
      }
      spot.addScaledVector(direction, length);
      direction.add(new THREE.Vector3(...bend)).normalize();
    });
  };
  for (const [x, lean, size] of [[-47, -0.14, 0.86], [-32, -0.04, 1], [32, 0.04, 1.04], [47, 0.16, 0.9]]) digit([x, palm + 8, -8], [lean, 1, -0.04], [-lean * 0.3, -0.1, 0.26], [44 * size, 34 * size, 26 * size], 15 * size);
  digit([-44, palm - 40, -2], [-1, 0.45, 0.3], [0.34, 0.3, 0.1], [46, 34], 19);

  return buildCopies(box, material, list, {shadow: true});
}

// The broken crown of a fallen ruler on top of its pier: what the bird sits on at the start and at the end. `height` is where its feet stand
export function buildCrownSeat(height, random, material) {
  const list = [];
  const stone = () => new THREE.Color().setHSL(0.08 + random() * 0.05, 0.06, 0.4 + random() * 0.18);
  for (let y = 0; y < height - 12; y += 8) {
    for (let number = 0; number < 8; number += 1) {
      const angle = (number / 8) * Math.PI * 2 + (y / 8 % 2) * 0.39;
      list.push({x: Math.sin(angle) * 8, y: y + 4, z: Math.cos(angle) * 8, w: 7.4, h: 7.7, d: 5 + random() * 2.4, ry: angle, colour: stone()});
    }
    list.push({y: y + 4, w: 12, h: 7.7, d: 12, ry: y, colour: stone()});
    if (y % 40 === 0) list.push({y: y + 7.6, w: 24, h: 1.8, d: 24, ry: 0.4, colour: stone()});
  }
  for (let number = 0; number < 22; number += 1) {               // the band of the crown
    const angle = (number / 22) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    list.push({x: s * 15, y: height - 9, z: c * 15, w: 4.5, h: 6, d: 4, ry: angle, colour: stone()});
    list.push({x: s * 15.8, y: height - 4.8, z: c * 15.8, w: 4.7, h: 2, d: 5.4, ry: angle, colour: stone()});
    list.push({x: s * 8, y: height - 8, z: c * 8, w: 2.6, h: 4, d: 13, ry: angle, colour: stone()});
  }
  list.push({y: height - 2.6, w: 12, h: 5, d: 7, colour: stone()}, {y: height - 3, w: 7, h: 5, d: 12, ry: 0.5, colour: stone()});
  for (const [turn, high] of [[-1.35, 9], [-0.8, 20], [-0.28, 14], [0.3, 25], [0.82, 12], [1.38, 7]]) {       // its towers, broken at different heights, all behind the bird as the lens sees it
    const [x, z] = [Math.sin(turn) * 15, Math.cos(turn) * 15];
    for (let y = 0; y < high; y += 4) {
      list.push({x, y: height - 4 + y + 2, z, w: 5.4 - y * 0.05, h: 3.7, d: 5.4 - y * 0.05, ry: turn, colour: stone()});
      if (y % 8 === 4) list.push({x, y: height - 4 + y + 4, z, w: 6.4, h: 0.8, d: 6.4, ry: turn, colour: stone()});
    }
    for (const [sx, sz] of [[-1, -1], [1, 1], [1, -1]]) {                 // merlons that stand on the last course
      const tall = 1.6 + random() * 2.4;
      const top = height - 4 + Math.ceil(high / 4) * 4;
      const [across, along] = [sx * 1.6, sz * 1.6];
      if (random() < 0.75) list.push({x: x + across * Math.cos(turn) + along * Math.sin(turn), y: top + tall / 2 - 0.3, z: z - across * Math.sin(turn) + along * Math.cos(turn), w: 1.5, h: tall, d: 1.5, ry: turn, colour: stone()});
    }
  }

  return buildCopies(box, material, list, {shadow: true});
}

// The ground: cracked slabs with a dim fire in the deepest cracks, and ruins that stand in rows again every `PERIOD` along the way
const PERIOD = 900;
export function buildGround(random) {
  const group = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x555a50, roughness: 0.95}));
  floor.material.onBeforeCompile = (shader) => {
    shader.uniforms.ember = floorUniforms.ember;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWorld;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vWorld; uniform float ember;\n${NOISE}
      vec3 slabAt(vec2 at) { vec2 i = floor(at), f = fract(at); float near_ = 8.0, next = 8.0, seed = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 o = vec2(x, y); float one = hash1(vec3(i + o, 1.0));
          float far = length(o + vec2(one, hash1(vec3(i + o, 5.0))) - f); if (far < near_) { next = near_; near_ = far; seed = one; } else next = min(next, far); }
        return vec3(next - near_, seed, near_); }
      float crackAt;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 at = vWorld.xz + (vec2(fbm3(vWorld * 0.03), fbm3(vWorld * 0.03 + 9.0)) - 0.5) * 26.0;
        vec3 big = slabAt(at / 46.0), small = slabAt(at / 9.0);
        float uneven = fbm3(vWorld * 0.085);
        crackAt = 1.0 - smoothstep(0.0, pow(uneven, 3.0) * 0.55 + length(fwidth(at)) * 0.015, big.x);
        float thin = (1.0 - smoothstep(0.02, 0.09 + length(fwidth(at)) * 0.1, small.x)) * smoothstep(0.35, 0.65, fbm3(vWorld * 0.05 + 3.0));
        diffuseColor.rgb *= (0.55 + big.y * 0.6 + (small.y - 0.5) * 0.2) * (0.6 + fbm3(vWorld * 0.12) * 0.8) * (1.0 - crackAt * 0.85) * (1.0 - thin * 0.35);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.34, 0.05) * ember * crackAt * smoothstep(0.52, 0.75, fbm3(vWorld * 0.011)) * (0.3 + 3.0 * pow(fbm3(vWorld * 0.16), 2.0));`);
  };
  const floorUniforms = {ember: {value: 0.7}};
  floor.receiveShadow = true;
  group.add(floor);
  const rock = buildRock(0x777e72);
  const list = [];
  const stone = () => new THREE.Color().setHSL(0.29, 0.07, 0.26 + random() * 0.24);
  for (let number = 0; number < 90; number += 1) {           // broken towers, floor on floor, with their window holes
    const x = (random() < 0.5 ? -1 : 1) * (45 + random() * 420);
    const z = -random() * PERIOD;
    const wide = 9 + random() * 17;
    const floors = 2 + Math.floor(random() * 7);
    for (let level = 0; level < floors; level += 1) {
      const y = level * 9;
      list.push({x, y: y + 8.4, z, w: wide + 2, h: 1.6, d: wide + 2, colour: stone()});
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
        if (level === floors - 1 && random() < 0.55) continue;
        const thick = sx && sz ? wide * 0.2 : wide * 0.11;
        list.push({x: x + sx * wide * 0.42, y: y + 3.8, z: z + sz * wide * 0.42, w: thick, h: 7.8, d: thick, colour: stone()});
      }
      list.push({x, y: y + 3.6, z, w: wide * 0.62, h: 7.2, d: wide * 0.62, colour: new THREE.Color(0x14170f)});
    }
  }
  for (let number = 0; number < 1300; number += 1) {
    const size = 1.5 + random() ** 3 * 16;
    list.push({x: (random() - 0.5) * 900, y: size * 0.25, z: -random() * PERIOD, w: size * (0.6 + random()), h: size * (0.3 + random() * 0.6), d: size * (0.6 + random()), rx: random() - 0.5, ry: random() * 3, rz: random() - 0.5, colour: stone()});
  }
  const first = buildCopies(box, rock, list);
  const tileList = [first, first.clone(), first.clone(), first.clone(), first.clone()];
  for (const tile of tileList) {
    tile.frustumCulled = false;
    group.add(tile);
  }

  return {group, rock,
    show(camera, ember) {
      floorUniforms.ember.value = ember;
      floor.position.set(camera.position.x, 0, camera.position.z);
      const start = Math.floor(camera.position.z / PERIOD);
      tileList.forEach((tile, number) => { tile.position.z = (start + number - 2) * PERIOD; });
    },
  };
}

// The blocks of one cell of the ceiling: a tablet of ruled lines in a frame of beams, seen from below. Each cell is another by its place
function planCell(column, row) {
  const random = buildRandom((column + 512) * 1031 + (row + 4096) * 7 + 11);
  const list = [];
  const stone = () => new THREE.Color().setHSL(0.3, 0.06, 0.26 + random() * 0.2);
  for (let number = 0; number < 4; number += 1) {
    list.push({x: -CELL / 2, y: -4, z: -CELL / 2 + (number + 0.5) * CELL / 4, w: 7, h: 9, d: CELL / 4 - 0.6, colour: stone()});
    list.push({x: -CELL / 2 + (number + 0.5) * CELL / 4, y: -3, z: -CELL / 2, w: CELL / 4 - 0.6, h: 7, d: 7, colour: stone()});
  }
  list.push({x: -CELL / 2, y: -10, z: -CELL / 2, w: 11, h: 5, d: 11, colour: stone()});
  if (random() > 0.16) {                          // a slot without a tablet lets the light through
    for (let x = -1; x <= 1; x += 2) for (let z = -1; z <= 1; z += 2) list.push({x: x * 13.6, y: 1 + random() * 2.5, z: z * 13.6, w: 26, h: 4, d: 26, colour: stone()});
    for (let line = 0; line < 6; line += 1) {
      let at = -23;
      while (at < 23) {
        const w = Math.min(23 - at, 3 + random() * 13);
        list.push({x: at + w / 2, y: -2.2, z: -19 + line * 7.6, w: w - 1.3, h: 2.2, d: 2.8, colour: new THREE.Color().setHSL(0.12, 0.1, 0.3 + random() * 0.18)});
        at += w + 0.6;
      }
    }
  }

  return list;
}

// The ceiling of rules. `show` keeps it over the camera; a hole {x, z, t} tears the cells near it apart from its moment on
export function buildCeiling(random) {
  const group = new THREE.Group();
  const rock = buildRock(0x6c746a, {streak: 0.4});
  const most = CELLS[0] * CELLS[1] * 42;
  const blocks = new THREE.InstancedMesh(box.clone(), rock, most);
  blocks.geometry.setAttribute("aGlow", new THREE.InstancedBufferAttribute(new Float32Array(most), 1));
  blocks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
  blocks.frustumCulled = false;
  group.add(blocks);
  const cellDict = new Map();
  const cellOf = (column, row) => {
    const key = `${column},${row}`;
    if (!cellDict.has(key)) cellDict.set(key, planCell(column, row));
    return cellDict.get(key);
  };

  // The rings: rims cut into pieces, teeth and spokes, each turning
  const iron = buildSteel(0x4b4a40, {metalness: 0.75, roughness: 0.5, rim: 0.3});
  const ringList = Array.from({length: 12}, (_, number) => {
    const radius = 34 + random() * 52;
    const list = [];
    const pieces = Math.round(radius * 0.9);
    for (let piece = 0; piece < pieces; piece += 1) {
      const angle = (piece / pieces) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      list.push({x: c * radius, z: s * radius, w: 5.5, h: 4.4, d: (Math.PI * 2 * radius) / pieces - 0.4, ry: -angle});
      list.push({x: c * (radius - 6), y: 0.5, z: s * (radius - 6), w: 2, h: 2.4, d: (Math.PI * 2 * radius) / pieces - 0.6, ry: -angle});
      if (piece % 3 === 0) list.push({x: c * (radius + 4.4), z: s * (radius + 4.4), w: 4, h: 3.4, d: 3.2, ry: -angle});
    }
    for (let spoke = 0; spoke < 5; spoke += 1) {
      const angle = (spoke / 5) * Math.PI * 2;
      for (let part = 0; part < 6; part += 1) list.push({x: Math.cos(angle) * radius * (part + 0.5) / 6.4, z: Math.sin(angle) * radius * (part + 0.5) / 6.4, w: radius / 6.4 - 0.3, h: 2.6, d: 3.6, ry: -angle});
    }
    list.push({w: 11, h: 9, d: 11}, {w: 11, h: 9, d: 11, ry: Math.PI / 4});
    const ring = buildCopies(box, iron, list);
    ring.userData = {radius, x: (number % 2 ? 1 : -1) * (40 + random() * 230), z: number * 140 + random() * 60, y: -22 - (number % 4) * 15 - random() * 9,
                     turn: (number % 3 ? 1 : -1) * (0.09 + random() * 0.16), tilt: (random() - 0.5) * 0.3};
    ring.frustumCulled = false;
    group.add(ring);
    return ring;
  });

  // The weights: iron drums in bands, each on its chain, and each rising with a band of the song
  const WEIGHTS = 40;
  const drum = [[0, -8], [3.6, -7.6], [4.2, -6], [4.2, -4.6], [3.7, -4.4], [3.7, 1.4], [4.2, 1.6], [4.2, 3], [2.6, 4.4], [1.1, 4.8], [1.1, 6], [0, 6.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const weightShape = new THREE.LatheGeometry(drum, 9);
  const weights = buildCopies(weightShape, iron, Array.from({length: WEIGHTS}, () => ({})));
  const chains = buildCopies(new THREE.TorusGeometry(1.5, 0.42, 6, 12).scale(0.66, 1, 1), iron, Array.from({length: WEIGHTS * 30}, () => ({})));
  weights.frustumCulled = chains.frustumCulled = false;
  group.add(weights, chains);
  const weightList = Array.from({length: WEIGHTS}, (_, number) => ({x: (number % 2 ? 1 : -1) * (105 + (number % 8 >> 1) * 72 + random() * 30), z: Math.floor(number / 8) * 190 + random() * 80, long: 34 + random() * 78, band: random(), size: 0.8 + random() * 1.1}));

  const part = new THREE.Object3D();
  const colour = new THREE.Color();
  let built = "";
  const wrap = (z, centre, span) => z + Math.round((centre - z) / span) * span;

  function fill(column0, row0, hole, age) {
    let index = 0;
    for (let c = 0; c < CELLS[0]; c += 1) {
      for (let r = 0; r < CELLS[1]; r += 1) {
        const column = column0 + c - Math.floor(CELLS[0] / 2);
        const row = row0 + r - Math.floor(CELLS[1] * 0.62);
        const [x, z] = [column * CELL, row * CELL];
        const list = cellOf(column, row);
        for (let number = 0; number < list.length; number += 1) {
          const block = list[number];
          let [px, py, pz] = [x + block.x, block.y, z + block.z];
          let [turnX, turnZ] = [0, 0];
          if (hole) {
            const [awayX, awayZ] = [px - hole.x, pz - hole.z];
            const far = Math.hypot(awayX, awayZ);
            const seed = Math.abs(Math.sin(column * 12.9898 + row * 78.233 + number * 3.7) * 43758.5453) % 1;
            const radius = hole.radius * (0.82 + 0.36 * (Math.abs(Math.sin(column * 3.1 + row * 5.7) * 91.7) % 1));
            if (far < radius) {
              const late = Math.max(0, age - (far / radius) * 0.55);
              if (late > 0) {
                const kick = (1 - far / radius) * 70 + 18 + seed * 40;
                const push = 1 - Math.exp(-late * 1.6);
                px += (awayX / Math.max(far, 1)) * kick * push * 1.6;
                pz += (awayZ / Math.max(far, 1)) * kick * push * 1.6;
                py += kick * 1.1 * push - late * late * (7 + seed * 9);
                [turnX, turnZ] = [late * (seed - 0.5) * 4, late * (seed * 7 % 1 - 0.5) * 4];
              }
            }
          }
          part.position.set(px, py, pz);
          part.rotation.set(turnX, 0, turnZ);
          part.scale.set(block.w, block.h, block.d);
          if (py < -CEILING + 6) part.scale.set(0, 0, 0);
          part.updateMatrix();
          blocks.setMatrixAt(index, part.matrix);
          blocks.setColorAt(index, colour.copy(block.colour));
          index += 1;
        }
      }
    }
    blocks.count = index;
    blocks.instanceMatrix.needsUpdate = blocks.instanceColor.needsUpdate = true;
  }

  return {group,
    show(t, camera, bandOf, beat, hole) {
      group.position.y = CEILING;
      const [column, row] = [Math.round(camera.position.x / CELL), Math.round(camera.position.z / CELL)];
      const age = hole ? t - hole.t : -1;
      const key = `${column},${row},${age > 0 ? t : hole ? "whole" : ""}`;
      if (key !== built) fill(column, row, age > 0 ? hole : null, age);
      built = key;
      const isGone = (x, z) => hole && age > 0 && Math.hypot(x - hole.x, z - hole.z) < hole.radius + 30;
      for (const ring of ringList) {
        const {x, y, z, turn, tilt, radius} = ring.userData;
        const at = wrap(z, camera.position.z - 500, 1680);
        const fall = isGone(x, at) ? Math.max(0, age - 0.3 - radius / 300) : 0;
        ring.position.set(x + (fall ? Math.sign(x - hole.x) * fall * 14 : 0), y - fall * fall * 26, at);
        ring.rotation.set(tilt + fall * 0.9 * turn * 6, t * turn * (1 + beat * 0.2), fall * turn * 5, "XYZ");
        ring.scale.setScalar(1 + beat * 0.025);
      }
      let link = 0;
      weightList.forEach(({x, z, long, band, size}, number) => {
        const at = wrap(z, camera.position.z - 350, 950);
        const fall = isGone(x, at) ? Math.max(0, age - 0.2 - band * 0.7) : 0;
        const level = bandOf(band);
        const length = long + (1 - level) * 26;
        const swing = Math.sin(t * 0.7 + number * 1.3) * 0.045;
        const y = -length - fall * fall * 40;
        part.position.set(x + swing * length, y, at);
        part.rotation.set(fall * 2.1, number, swing + fall * 1.3);
        part.scale.setScalar(size * (1 + level * 0.12));
        part.updateMatrix();
        weights.setMatrixAt(number, part.matrix);
        for (let step = 0; step < 30; step += 1, link += 1) {
          const down = (step + 0.5) * 3.4;
          part.position.set(x + swing * down, -down, at);
          part.rotation.set(0, step % 2 ? Math.PI / 2 : 0, swing);
          part.scale.setScalar(down < length - 4 && !fall ? 1.3 : 0);
          part.updateMatrix();
          chains.setMatrixAt(link, part.matrix);
        }
      });
      weights.instanceMatrix.needsUpdate = chains.instanceMatrix.needsUpdate = true;
    },
  };
}
