// The three great parts. `shatter`: the heart bursts in slow time into ten thousand pieces, the larger ones each showing another moment of
// the song; all turn round at once and rush back into one heart. `carousel`: the place becomes a carousel as large as a town, whose swans,
// moons and shoes of mirrors ride on golden poles. `starfloor`: the floor breaks into stars, a dance floor lies over them in the sky's
// place, and the heart is the sun of a whole system of mirror balls.
import * as THREE from "three";
import {bakeTiles, buildRiders} from "./mirrorheart-forms.js";
import {buildTileShape, findNormal, findSkin} from "./mirrorheart-heart.js";
import {FLOOR} from "./mirrorheart-places.js";
import {clamp, mix, smooth} from "./song.js";

const TURN = Math.PI * 2;
const GLITTER = 9600;
const PICTURES = 420;
export const MOMENTS = 16;                // the pictures in the pieces, four by four on one sheet
const GOLD = 0xd9a24a;
const gold = () => new THREE.MeshStandardMaterial({color: GOLD, metalness: 1, roughness: 0.24});

export function buildShatter(random, sheet) {
  const group = new THREE.Group();
  const way = new THREE.Vector3();
  const pieceList = Array.from({length: GLITTER + PICTURES}, (_, number) => {
    const y = random() * 2 - 1, round = random() * TURN, flat = Math.sqrt(1 - y * y);
    const home = findSkin(way.set(Math.cos(round) * flat, y, Math.sin(round) * flat)).clone();
    const isPicture = number >= GLITTER;
    // The pictures keep a way free along z, where the eye flies
    const out = home.clone().normalize().add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.7)).normalize();
    const far = isPicture ? 9 + random() * 22 : 3 + random() ** 0.7 * 34;
    const flung = home.clone().addScaledVector(out, far);
    if (isPicture) {
      const across = Math.hypot(flung.x, flung.y);
      if (across < 6) { const push = 6 / Math.max(across, 0.3); flung.x *= push; flung.y *= push; }
    }
    return {home, normal: findNormal(home).clone(), flung, axis: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
            chance: random(), size: isPicture ? 1.1 + random() * 1.5 : 0.35 + random() * 0.55};
  });
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 1, roughness: 0.07, envMapIntensity: 1.3});
  const glitter = new THREE.InstancedMesh(buildTileShape(0.44, 0.05), material, GLITTER);
  const tints = [0xdfe6f5, 0xdfe6f5, 0xffc868, 0xff80a0, 0x70e8e0, 0xb090ff];
  const colour = new THREE.Color();
  for (let number = 0; number < GLITTER; number += 1) glitter.setColorAt(number, colour.set(tints[number % tints.length]));
  // Each larger piece is a mirror that still holds a picture, in a rim of gold
  const face = new THREE.PlaneGeometry(1.6, 0.9);
  const momentList = new Float32Array(PICTURES);
  for (let number = 0; number < PICTURES; number += 1) momentList[number] = number % MOMENTS;
  face.setAttribute("aMoment", new THREE.InstancedBufferAttribute(momentList, 1));
  const pictureMaterial = new THREE.ShaderMaterial({uniforms: {sheet: {value: sheet}}, side: THREE.DoubleSide,
    vertexShader: `attribute float aMoment; varying vec2 vUv, vCell; varying vec3 vSeen, vNormal_;
      void main() {
        vUv = uv; vCell = vec2(mod(aMoment, 4.0), floor(aMoment / 4.0));
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vSeen = -seen.xyz; vNormal_ = normalMatrix * mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform sampler2D sheet; varying vec2 vUv, vCell; varying vec3 vSeen, vNormal_;
      void main() {
        vec2 at = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y);
        vec3 colour = texture2D(sheet, (vCell + clamp(at, 0.01, 0.99)) / 4.0).rgb;
        float facing = abs(dot(normalize(vNormal_), normalize(vSeen)));
        float gleam = pow(clamp(1.0 - abs(fract((at.x + at.y) * 0.5 + facing * 1.7) - 0.5) * 2.0, 0.0, 1.0), 12.0);
        float rim = step(min(min(at.x, 1.0 - at.x) * 1.78, min(at.y, 1.0 - at.y)), 0.04);
        gl_FragColor = vec4(mix(colour * 1.05 + gleam * vec3(0.35, 0.38, 0.45), vec3(0.95, 0.6, 0.18), rim), 1.0);
      }`});
  const pictures = new THREE.InstancedMesh(face, pictureMaterial, PICTURES);
  glitter.frustumCulled = pictures.frustumCulled = false;
  group.add(glitter, pictures);
  const place = new THREE.Vector3(), home = new THREE.Vector3(), turn = new THREE.Quaternion(), tumble = new THREE.Quaternion(), matrix = new THREE.Matrix4(), one = new THREE.Vector3();
  const front = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3(0, 1, 0);

  // `out`: 0 the pieces lie on the heart, 1 they are flung. `flip`: all turn round together. `size`: of the heart they come back to
  const show = (t, {out, flip, size, beat}) => {
    pieceList.forEach((piece, number) => {
      const isPicture = number >= GLITTER;
      home.copy(piece.home).multiplyScalar(size);
      place.copy(home).lerp(piece.flung, out);
      place.y += Math.sin(t * 0.6 + piece.chance * TURN) * out * 0.8;
      tumble.setFromAxisAngle(piece.axis, out * (t * (isPicture ? 0.22 : 1.3) * (0.5 + piece.chance) + piece.chance * TURN) * (isPicture ? 0.35 : 1));
      turn.setFromUnitVectors(front, isPicture ? front : piece.normal);
      if (isPicture) turn.slerp(tumble, 0.55 * out).setFromAxisAngle(up, Math.sin(t * 0.4 + number) * 0.5 * out).slerp(new THREE.Quaternion().setFromUnitVectors(front, piece.normal), 1 - out);
      else turn.premultiply(tumble);
      tumble.setFromAxisAngle(up, smooth(0, 1, clamp(flip * 1.15 - (number % 10) * 0.015)) * TURN);
      turn.premultiply(tumble);
      const scale = isPicture ? piece.size * smooth(0.05, 0.4, out) : piece.size * (1 + beat * 0.25);
      matrix.compose(place, turn, one.setScalar(Math.max(scale, 1e-4)));
      (isPicture ? pictures : glitter).setMatrixAt(isPicture ? number - GLITTER : number, matrix);
    });
    glitter.instanceMatrix.needsUpdate = pictures.instanceMatrix.needsUpdate = true;
  };
  return {group, show, setEnvironment(texture) { material.envMap = texture; material.needsUpdate = true; }};
}

export function buildCarousel(random) {
  const group = new THREE.Group();
  const mirror = new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 1, roughness: 0.08, envMapIntensity: 1.4});
  const brass = gold();
  // The wheel's floor in turning stripes, and the middle pillar that bears the heart
  const striped = new THREE.CircleGeometry(30, 96, 0, TURN).toNonIndexed();
  const places = striped.attributes.position;
  const colours = new Float32Array(places.count * 3);
  const colour = new THREE.Color();
  for (let face = 0; face < places.count / 3; face += 1) {
    colour.set([0x7a0e2c, 0x14246a, 0x8a5a14, 0x14246a][face % 4]);
    for (let corner = 0; corner < 3; corner += 1) colours.set([colour.r, colour.g, colour.b], (face * 3 + corner) * 3);
  }
  striped.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const wheel = new THREE.Group();
  const floor = new THREE.Mesh(striped, new THREE.MeshStandardMaterial({vertexColors: true, metalness: 0.5, roughness: 0.28}));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  wheel.add(floor);
  for (const [radius, thick] of [[30, 0.6], [21, 0.25], [13.5, 0.25]]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, thick, 8, 120), brass);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = FLOOR + 0.1;
    wheel.add(rim);
  }
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.33, 10, 8), new THREE.MeshBasicMaterial(), 96);
  const one = new THREE.Object3D();
  for (let number = 0; number < 96; number += 1) {
    const turn = (number / 96) * TURN;
    one.position.set(Math.sin(turn) * 30, FLOOR + 0.8, Math.cos(turn) * 30);
    one.updateMatrix();
    bulbs.setMatrixAt(number, one.matrix);
  }
  wheel.add(bulbs);
  const pillar = new THREE.Mesh(new THREE.LatheGeometry([[3.6, 0], [2.4, 0.5], [1.1, 1.4], [0.8, 3], [1.5, 3.8], [0.7, 4.4], [1.2, 5]].map((p) => new THREE.Vector2(...p)), 48), brass);
  pillar.position.y = FLOOR;
  wheel.add(pillar);
  group.add(wheel);
  // Three rings of riders, each rider on its pole
  const shapes = buildRiders();
  const kinds = [{shape: shapes.swan, count: 8, radius: 11, size: 1.5, high: -5.6, tint: 0xe8eefc, body: 0x8898e0, dark: 0xff9020, face: 0},
                 {shape: shapes.moon, count: 10, radius: 17.5, size: 1.6, high: -3.6, tint: 0xffd070, body: 0xd08010, dark: 0x301808, face: Math.PI / 2},
                 {shape: shapes.shoe, count: 13, radius: 25.5, size: 1.7, high: -5.2, tint: 0xff88a8, body: 0xb01848, dark: 0x401020, face: 0}];
  const coat = (tone, glowing) => new THREE.MeshStandardMaterial({color: tone, metalness: 0.55, roughness: 0.3, emissive: tone, emissiveIntensity: glowing, side: THREE.DoubleSide});
  const riderList = kinds.map((kind) => {
    const riders = new THREE.InstancedMesh(kind.shape.tiles, mirror, kind.count);
    // Under the mirrors the rider's own body, on its edges gold, so its outline reads
    for (const [geometry, material] of [[kind.shape.base, coat(kind.body, 0.22)], [kind.shape.gold, coat(GOLD, 0.45)], [kind.shape.dark, coat(kind.dark, 0.3)]]) {
      if (!geometry) continue;
      const part = new THREE.InstancedMesh(geometry, material, kind.count);
      part.instanceMatrix = riders.instanceMatrix;
      part.frustumCulled = false;
      group.add(part);
    }
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.17, 22, 10), brass, kind.count);
    for (let rider = 0; rider < kind.count; rider += 1) riders.setColorAt(rider, colour.set(kind.tint));
    riders.frustumCulled = poles.frustumCulled = false;
    group.add(riders, poles);
    return {...kind, riders, poles};
  });
  // The town round it: houses with lit windows and steep roofs, their fronts to the wheel, turning the other way
  const town = new THREE.Group();
  const HOUSES = 64;
  const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.6, emissive: 0x201028}), HOUSES);
  const roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.82, 1, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.35, metalness: 0.45}), HOUSES);
  const windows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({side: THREE.DoubleSide}), HOUSES * 6);
  for (let number = 0; number < HOUSES; number += 1) {
    const turn = ((number + random() * 0.5) / HOUSES) * TURN, far = 38 + (number % 3) * 9, high = 5 + random() * 3 + (number % 3) * 3, wide = 4 + random() * 1.5;
    const set = (mesh, place, x, y, z, sx, sy, sz) => {
      // Places in the house's own frame: its front looks to the wheel
      one.position.set(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn + Math.PI);
      one.position.x += Math.sin(turn) * far;
      one.position.z += Math.cos(turn) * far;
      one.rotation.set(0, turn + Math.PI, 0);
      one.scale.set(sx, sy, sz);
      one.updateMatrix();
      mesh.setMatrixAt(place, one.matrix);
    };
    const foot = FLOOR - 3;
    set(houses, number, 0, foot + high / 2, 0, wide, high, wide);
    houses.setColorAt(number, colour.set([0xd8b898, 0xb8a8d8, 0xe0a0a0, 0x98c8c0][number % 4]));
    set(roofs, number, 0, foot + high + wide * 0.45, 0, wide * 1.25, wide * 0.9, wide * 1.25);
    roofs.setColorAt(number, colour.set([0xc02048, 0x2868c0, 0x187860, 0x7030a0][(number * 3) % 4]));
    for (let pane = 0; pane < 6; pane += 1) {
      set(windows, number * 6 + pane, (pane % 2 - 0.5) * wide * 0.46, foot + high * (0.22 + Math.floor(pane / 2) * 0.29), wide * 0.51, wide * 0.27, high * 0.17, 1);
      windows.setColorAt(number * 6 + pane, colour.set(random() < 0.8 ? [0xffc040, 0xffe090][pane % 2] : 0xff7090).multiplyScalar(1.25));
    }
  }
  houses.frustumCulled = roofs.frustumCulled = windows.frustumCulled = false;
  town.add(houses, roofs, windows);
  group.add(town);

  // `u` runs from 0 to 1 through the event: the wheel turns faster and faster, and the outer rings lift off
  const show = (t, {u, beat, beatNumber}) => {
    const round = u * 4 + u * u * 9;
    wheel.rotation.y = round;
    town.rotation.y = -round * 0.12;
    riderList.forEach((kind, ring) => {
      const lift = smooth(0.6, 1, u) * ring * (5.5 + ring);
      for (let rider = 0; rider < kind.count; rider += 1) {
        const turn = round * (1 + ring * 0.06) + (rider / kind.count) * TURN;
        const bob = Math.sin(beatNumber * Math.PI + rider * Math.PI) * 1.1;
        one.position.set(Math.sin(turn) * kind.radius, kind.high + bob + lift + Math.sin(turn * 3) * lift * 0.2, Math.cos(turn) * kind.radius);
        one.rotation.set(0, turn + kind.face, lift * 0.035 * (ring > 0 ? 1 : 0), "YXZ");
        one.scale.setScalar(kind.size * (1 + beat * 0.1));
        one.updateMatrix();
        kind.riders.setMatrixAt(rider, one.matrix);
        one.position.y = FLOOR + 11 + lift;
        one.rotation.set(0, turn, 0);
        one.scale.setScalar(1);
        one.updateMatrix();
        kind.poles.setMatrixAt(rider, one.matrix);
      }
      kind.riders.instanceMatrix.needsUpdate = kind.poles.instanceMatrix.needsUpdate = true;
    });
    for (let number = 0; number < 96; number += 1) bulbs.setColorAt(number, colour.set([0xffc860, 0xff5a86, 0x40e0d0][number % 3]).multiplyScalar((number + Math.floor(beatNumber * 2)) % 4 === 0 ? 2.4 : 0.7));
    bulbs.instanceColor.needsUpdate = true;
  };
  return {group, show, setEnvironment(texture) { mirror.envMap = brass.envMap = texture; mirror.needsUpdate = brass.needsUpdate = true; }};
}

// A net of corners pushed about, so no piece of a floor is like another: [[a, b, c, ring], ...]
function breakDisc(random, rings, around, radius) {
  const corner = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    corner.push(Array.from({length: around}, (_, number) => {
      const turn = ((number + (ring % 2) * 0.5 + (random() - 0.5) * 0.55) / around) * TURN;
      const far = ring === 0 ? 0 : (radius * (ring + (ring < rings ? (random() - 0.5) * 0.6 : 0))) / rings;
      return new THREE.Vector3(Math.sin(turn) * far, 0, Math.cos(turn) * far);
    }));
  }
  const pieceList = [];
  for (let ring = 0; ring < rings; ring += 1) for (let number = 0; number < around; number += 1) {
    const next = (number + 1) % around;
    pieceList.push([corner[ring][number], corner[ring + 1][number], corner[ring + 1][next], ring], [corner[ring][number], corner[ring + 1][next], corner[ring][next], ring]);
  }
  return pieceList.filter(([a, b, c]) => new THREE.Triangle(a, b, c).getArea() > 0.05);
}

// A dance floor hung upside down: square tiles of light that change on the beat and glow with the bass, a gold frame, and small spots of
// light that dance over it
function buildSkyFloor() {
  const uniforms = {time: {value: 0}, beats: {value: 0}, bass: {value: 0}, beat: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vPlace; void main() { vPlace = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time, beats, bass, beat; varying vec3 vPlace;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 at = vPlace.xz / 6.0;
        vec2 cell = floor(at), inCell = abs(fract(at) - 0.5);
        float edge = max(inCell.x, inCell.y);
        float soft = fwidth(at.x) + fwidth(at.y);
        float tile = 1.0 - smoothstep(0.45 - soft, 0.45 + soft, edge);
        float pick = chance(cell + floor(beats) * 0.37);
        vec3 tint = pick < 0.2 ? vec3(1.0, 0.12, 0.35) : pick < 0.4 ? vec3(1.0, 0.55, 0.05) : pick < 0.6 ? vec3(0.08, 0.75, 0.7) : pick < 0.8 ? vec3(0.45, 0.18, 1.0) : vec3(0.1, 0.3, 1.0);
        float isLit = step(0.62 - bass * 0.45, chance(cell * 1.7 + floor(beats) * 1.13));
        vec3 colour = tint * (0.09 + isLit * (0.35 + bass * 0.65 + beat * 0.3)) * (1.05 - edge * 0.55);
        colour = mix(vec3(0.02, 0.01, 0.04), colour, tile);
        // Spots that wander on the floor
        for (int number = 0; number < 14; number++) {
          float n = float(number);
          vec2 spot = vec2(sin(time * (0.4 + 0.07 * n) + n * 2.4), cos(time * (0.31 + 0.05 * n) + n * 1.7)) * (8.0 + mod(n * 7.0, 25.0));
          colour += vec3(1.0, 0.93, 0.8) * smoothstep(1.3, 0.3, distance(vPlace.xz, spot)) * 0.55;
        }
        float frame = smoothstep(35.6, 36.0, max(abs(vPlace.x), abs(vPlace.z)));
        colour = mix(colour, vec3(0.85, 0.55, 0.16), frame);
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(74, 74).rotateX(Math.PI / 2), material);
  mesh.position.y = 22;
  mesh.uniforms = uniforms;
  return mesh;
}

// The floor's pieces as one mesh that its shader moves: each falls and turns about its own middle by `broken`
function buildFloorSheet(random, {rings, around, radius, high, colourList}) {
  const position = [], middle = [], seed = [], colours = [];
  const colour = new THREE.Color();
  for (const [a, b, c, ring] of breakDisc(random, rings, around, radius)) {
    const centre = a.clone().add(b).add(c).divideScalar(3);
    const chance = random();
    colour.set(colourList[Math.floor(random() * colourList.length)]);
    for (const point of [a, b, c]) {
      const near = point.clone().lerp(centre, 0.035);
      position.push(near.x, high, near.z);
      middle.push(centre.x, high, centre.z);
      seed.push(chance, ring / rings);
      colours.push(colour.r, colour.g, colour.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [["position", position, 3], ["aMiddle", middle, 3], ["aSeed", seed, 2], ["color", colours, 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  const uniforms = {broken: {value: 0}, time: {value: 0}, beat: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexColors: true,
    vertexShader: `attribute vec3 aMiddle; attribute vec2 aSeed; uniform float broken, time; varying vec3 vColour, vPlace; varying vec2 vSeed; varying float vGone;
      mat3 about(vec3 a, float angle) { float c = cos(angle), s = sin(angle), k = 1.0 - c;
        return mat3(a.x*a.x*k+c, a.x*a.y*k+a.z*s, a.x*a.z*k-a.y*s, a.y*a.x*k-a.z*s, a.y*a.y*k+c, a.y*a.z*k+a.x*s, a.z*a.x*k+a.y*s, a.z*a.y*k-a.x*s, a.z*a.z*k+c); }
      void main() {
        float go = clamp(broken * 2.3 - aSeed.y * 0.8 - aSeed.x * 0.6, 0.0, 1.0);
        vec3 axis = normalize(vec3(sin(aSeed.x * 40.0), 0.3, cos(aSeed.x * 31.0)));
        vec3 point = aMiddle + about(axis, go * (2.0 + aSeed.x * 5.0 + time * go)) * (position - aMiddle) * (1.0 - go * 0.55);
        point.y -= go * go * (8.0 + aSeed.x * 30.0);
        point.xz *= 1.0 + go * 0.55;
        vColour = color; vSeed = aSeed; vGone = go; vPlace = point;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
      }`,
    fragmentShader: `uniform float time, beat; varying vec3 vColour, vPlace; varying vec2 vSeed; varying float vGone;
        void main() {
          float shine = pow(0.5 + 0.5 * sin(vPlace.x * 0.23 + vPlace.z * 0.31 + vSeed.x * 7.0 + time), 5.0);
          gl_FragColor = vec4(vColour * (0.55 + shine * 0.9 + beat * 0.25) + vec3(1.0, 0.6, 0.2) * smoothstep(0.0, 0.08, vGone) * smoothstep(0.4, 0.1, vGone), 1.0);
        }`});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.uniforms = uniforms;
  return mesh;
}

export function buildStarfloor(random) {
  const group = new THREE.Group();
  const floor = buildFloorSheet(random, {rings: 17, around: 44, radius: 46, high: FLOOR, colourList: [0x5a0c20, 0x7a1830, 0x241048, 0x8a5a14, 0x380828]});
  const ceiling = buildSkyFloor();
  // Stars under the floor, where it breaks away
  const stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), 1400);
  const one = new THREE.Object3D(), colour = new THREE.Color();
  for (let number = 0; number < 1400; number += 1) {
    const turn = random() * TURN, far = Math.sqrt(random()) * 75;
    one.position.set(Math.sin(turn) * far, FLOOR - 6 - random() * 55, Math.cos(turn) * far);
    one.scale.setScalar(0.08 + random() ** 4 * 0.6);
    one.updateMatrix();
    stars.setMatrixAt(number, one.matrix);
    stars.setColorAt(number, colour.set([0xbfd0ff, 0xffd890, 0xff90b0, 0x80f0e8][number % 4]).multiplyScalar(0.6 + random() * 0.9));
  }
  // The system of mirror balls, each with a ring of its own way drawn in gold dust
  const mirror = new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 1, roughness: 0.06, envMapIntensity: 1.5});
  const ballShape = bakeTiles(new THREE.SphereGeometry(1, 40, 28), 620, 0.14, random);
  const orbitList = Array.from({length: 14}, (_, number) => ({radius: 11 + number * 2.1 + random(), size: 0.9 + random() ** 2 * 2.4, pace: (0.75 - number * 0.035) * (number % 5 === 4 ? -1 : 1),
    start: random() * TURN, tilt: new THREE.Quaternion().setFromEuler(new THREE.Euler((random() - 0.5) * 0.55, random() * TURN, (random() - 0.5) * 0.55))}));
  const balls = new THREE.InstancedMesh(ballShape, mirror, orbitList.length);
  const dust = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial(), orbitList.length * 110);
  orbitList.forEach((orbit, number) => {
    balls.setColorAt(number, colour.set([0xe0e8ff, 0xffc868, 0xff88a8, 0x70e8e0, 0xc0a0ff][number % 5]));
    for (let grain = 0; grain < 110; grain += 1) {
      const turn = (grain / 110) * TURN;
      one.position.set(Math.sin(turn) * orbit.radius, 0, Math.cos(turn) * orbit.radius).applyQuaternion(orbit.tilt);
      one.scale.setScalar(1);
      one.updateMatrix();
      dust.setMatrixAt(number * 110 + grain, one.matrix);
      dust.setColorAt(number * 110 + grain, colour.set(GOLD).multiplyScalar(0.75));
    }
  });
  // The heart as sun: a soft crown of rays that faces the eye
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {time: {value: 0}, beat: {value: 0}},
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time, beat; varying vec2 vUv;
      void main() {
        vec2 at = (vUv - 0.5) * 2.0;
        float far = length(at);
        float turn = atan(at.y, at.x + 1e-5);
        float rays = 0.6 + 0.4 * sin(turn * 13.0 + time) * sin(turn * 7.0 - time * 0.7);
        float shine = smoothstep(1.0, 0.25, far) * rays * (0.32 + beat * 0.3);
        gl_FragColor = vec4(vec3(1.0, 0.45, 0.22) * shine * shine * 1.6, 1.0);
      }`}));
  balls.frustumCulled = stars.frustumCulled = dust.frustumCulled = false;
  group.add(floor, ceiling, stars, balls, dust, corona);

  const show = (t, {u, beat, camera, bass, beats}) => {
    floor.uniforms.broken.value = smooth(0.04, 0.55, u);
    for (const sheet of [floor, ceiling]) { sheet.uniforms.time.value = t; sheet.uniforms.beat.value = beat; }
    ceiling.uniforms.bass.value = clamp(bass * 1.4 - 0.15);
    ceiling.uniforms.beats.value = beats;
    orbitList.forEach((orbit, number) => {
      const turn = orbit.start + t * orbit.pace;
      const born = smooth(0.1 + number * 0.025, 0.3 + number * 0.025, u);
      one.position.set(Math.sin(turn) * orbit.radius, 0, Math.cos(turn) * orbit.radius).applyQuaternion(orbit.tilt);
      one.rotation.set(0.2, t * 1.4 + number, 0);
      one.scale.setScalar(Math.max(orbit.size * born * (1 + beat * 0.14), 1e-4));
      one.updateMatrix();
      balls.setMatrixAt(number, one.matrix);
    });
    balls.instanceMatrix.needsUpdate = true;
    dust.count = Math.floor(smooth(0.1, 0.5, u) * orbitList.length) * 110;
    corona.quaternion.copy(camera.quaternion);
    corona.material.uniforms.time.value = t;
    corona.material.uniforms.beat.value = beat;
  };
  return {group, show, setEnvironment(texture) { mirror.envMap = texture; mirror.needsUpdate = true; }};
}
