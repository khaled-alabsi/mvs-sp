// Five places of the dead city, each a ring of street with its own slopes, drawings and colours: the birds' slope, the lake with signs standing in
// it, the street of turning wheels, the fairground and the ridge. A loud part of the song shows one of them.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildGlassMaterial, buildTube, drawingTubes, mergeTubes} from "./neonwire-glass.js";
import {groundAt, onRing, STREET} from "./neonwire-world.js";

// `heroes`: the drawings that stand large in front and are read at once; `pictures` the thin ones far up the slopes; `gain` holds a bright colour down
export const PLACES = {
  birds: {tints: [0xff2418, 0xff3ca8, 0xff6a80], sky: 0x55101f, gain: 1, heroes: ["bird", "butterfly", "palm", "swan", "flower", "bird", "leaf", "sun", "cherry"],
    pictures: ["bird", "swan", "palm", "butterfly", "leaf", "flower", "bird", "sun", "cherry", "moon"]},
  lake: {tints: [0x10e8d0, 0xffc234, 0x20b8ff], sky: 0x07474a, gain: 0.95, mist: 0.4,heroes: ["fish", "swan", "moon", "shell", "waves", "fish", "star", "planet", "waves"],
    pictures: ["fish", "waves", "swan", "shell", "moon", "fish", "star", "planet", "waves", "shell"]},
  wheels: {tints: [0x28ff58, 0xff7410, 0xb8ff20], sky: 0x1c4410, gain: 0.66, heroes: ["wheel", "dice", "rocket", "guitar", "comet", "wheel", "note", "bolt", "spiral"],
    pictures: ["wheel", "spiral", "dice", "comet", "wheel", "rocket", "bolt", "guitar", "note", "planet"]},
  fair: {tints: [0xff9a12, 0xff3020, 0xffd840, 0xff4c8c], sky: 0x5a2a06, gain: 0.85, heroes: ["balloon", "icecream", "umbrella", "star", "heart", "note", "lips", "flame", "diamond"],
    pictures: ["balloon", "icecream", "umbrella", "star", "heart", "cherry", "note", "lips", "flame", "diamond"]},
  ridge: {tints: [0x8a40ff, 0xe4ecff, 0xb080ff], sky: 0x2a1466, gain: 1, mist: 0.55,heroes: ["mountain", "bolt", "comet", "moon", "diamond", "planet", "rocket", "star", "sun"],
    pictures: ["mountain", "bolt", "comet", "star", "moon", "diamond", "spiral", "planet", "rocket", "sun"]},
};

// the far rows, on the hill inside the ring and up the slopes, with clear air between: radius, room between, size across, height over the ground,
// how much of the light they keep and how much of the sky's colour their black paint takes, so that the farther are the fainter
const INNER = [[24, 30, 14, 1.5, 0.34, 0.08]];
const OUTER = [[128, 46, 20, 1.5, 0.36, 0.12], [172, 66, 22, 3, 0.17, 0.3]];
// the hero signs, one ring inside the street and one outside: radius, size across, the share of a step they are turned by
const HEROES = [[43, 17, 0.5], [99, 22, 0]];

// the black paint behind the signs, in the colour each board is given; a blown sign (its texel's red) has lost its board
const buildPaint = (state, count) => new THREE.ShaderMaterial({uniforms: {state: {value: state}, signs: {value: count}},
  vertexShader: "attribute vec3 color; attribute float aSign; varying vec3 vPaint; varying float vSign; void main() { vPaint = color; vSign = aSign; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "uniform sampler2D state; uniform float signs; varying vec3 vPaint; varying float vSign; void main() { if (texture2D(state, vec2((vSign + 0.5) / signs, 0.5)).r > 0.5) discard; gl_FragColor = vec4(vPaint, 1.0); }"});

// light on the air and on the ground about a sign: soft discs that brighten with the sign's texel
function buildHalos(list, state, count) {
  const geometry = mergeGeometries(list.map(({plane, number, tint, strength}) => {
    const colour = new THREE.Color(tint), size = plane.attributes.position.count;
    const data = new Float32Array(size * 4);
    for (let n = 0; n < size; n += 1) data.set([colour.r * strength, colour.g * strength, colour.b * strength, number], n * 4);
    plane.setAttribute("aGlow", new THREE.BufferAttribute(data, 4));
    return plane;
  }));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {state: {value: state}, signs: {value: count}}, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "attribute vec4 aGlow; varying vec4 vGlow; varying vec2 vUv; void main() { vGlow = aGlow; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D state; uniform float signs; varying vec4 vGlow; varying vec2 vUv;
      void main() {
        float lit = min(texture2D(state, vec2((vGlow.a + 0.5) / signs, 0.5)).a, 1.6);
        float away = length(vUv - 0.5) * 2.0;
        gl_FragColor = vec4(vGlow.rgb * lit * pow(max(1.0 - away, 0.0), 1.8), 1.0);
      }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}
export const heightOf = (radius, lake) => (lake && radius > 56 ? (radius > 150 ? Math.min((radius - 150) * 0.6, 40) : 0) : groundAt(radius));

function buildGround(rough, lake) {
  const profile = [0, 14, 25, 39, 50, 56, 62, 70, 78, 86, 93, 104, 118, 136, 150, 159, 187, 210, 340].map((radius) => new THREE.Vector2(radius, heightOf(radius, lake)));
  // half clear: what is mirrored under it shows through, the lake's water most of all
  const material = new THREE.MeshStandardMaterial({color: lake ? 0x06222a : 0x161c2c, roughness: lake ? 0.2 : 0.7, roughnessMap: rough, metalness: 0.4, side: THREE.DoubleSide,
    transparent: true, opacity: lake ? 0.34 : 0.68});
  const ground = new THREE.Mesh(new THREE.LatheGeometry(profile.reverse(), 128), material);
  ground.renderOrder = -1;
  return ground;
}

export function buildPlaces(random) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 512});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#909090";
  pen.fillRect(0, 0, 512, 512);
  for (let n = 0; n < 130; n += 1) {                          // puddles: smooth patches that mirror
    const [x, y, r] = [random() * 512, random() * 512, 8 + random() * 46];
    const soft = pen.createRadialGradient(x, y, 0, x, y, r);
    soft.addColorStop(0, "rgba(20,20,20,0.9)");
    soft.addColorStop(1, "rgba(20,20,20,0)");
    pen.fillStyle = soft;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const rough = new THREE.CanvasTexture(canvas);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  rough.repeat.set(7, 7);
  const iron = new THREE.MeshStandardMaterial({color: 0x2a2e3a, roughness: 0.45, metalness: 0.7});
  const places = {};
  for (const [name, style] of Object.entries(PLACES)) places[name] = buildPlace(name, style, random, rough, iron);
  const group = new THREE.Group();
  group.add(...Object.values(places).map((place) => place.group));
  return {group, places};
}

function buildPlace(name, style, random, rough, ironMaterial) {
  const lake = name === "lake";
  const tint = () => style.tints[Math.floor(random() * style.tints.length)];
  const signs = [];
  let turn = 0;
  for (const [radius, gap, size, lift, dim, air] of [...INNER, ...OUTER]) {
    const count = Math.floor(Math.PI * 2 * radius / gap);
    for (let n = 0; n < count; n += 1) {
      const angle = (n + random() * 0.3) / count * Math.PI * 2;
      const own = size * (0.85 + random() * 0.3);
      const r = radius + (random() - 0.5) * 4;
      turn = (turn + 1 + Math.floor(random() * 3)) % style.pictures.length;
      const picture = style.pictures[turn];
      const floor = heightOf(r, lake);
      signs.push({angle, radius: r, size: own, picture, dim, air, tints: [tint(), tint()], floor, position: onRing(angle, r, floor + (lake ? 0.2 : lift) + own * 0.58 + random() * 1.5),
        yaw: (r < STREET ? Math.PI / 2 : -Math.PI / 2) - angle + (random() - 0.5) * 0.4, lean: (random() - 0.5) * 0.09, band: random()});
    }
  }
  // the heroes, each drawing once on each side of the street
  HEROES.forEach(([radius, size, share], ring) => style.heroes.forEach((picture, n) => {
    const angle = (n + share) / style.heroes.length * Math.PI * 2 + 0.12;
    const own = size * (0.92 + random() * 0.18);
    const floor = heightOf(radius, lake);
    signs.push({hero: true, angle, radius, size: own, picture, tints: [style.tints[(n + ring) % style.tints.length], style.tints[(n + ring + 1) % style.tints.length]], floor,
      position: onRing(angle, radius, floor + (lake ? 0.5 : 2) + own * 0.62), yaw: (radius < STREET ? Math.PI / 2 : -Math.PI / 2) - angle, lean: (random() - 0.5) * 0.05, band: n / style.heroes.length});
  }));
  const near = [], flat = [], far = [], iron = [], halos = [], boards = [];
  const paint = new THREE.Color(), sky = new THREE.Color(style.sky);
  const place = new THREE.Object3D();
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  signs.forEach((sign, number) => {
    place.position.copy(sign.position);
    place.rotation.set(0, sign.yaw, sign.lean);
    place.updateMatrix();
    const high = sign.position.y - sign.floor, half = sign.size * 0.6;
    const put = (list, made) => list.push(made.applyMatrix4(place.matrix));
    // black paint behind the glass, seen from the street only, and a dark iron frame about it
    paint.set(0x03040a).lerp(sky, sign.hero ? 0.03 : sign.air);
    const board = new THREE.PlaneGeometry(half * 2, half * 2).translate(0, 0, -0.55).toNonIndexed();
    board.setAttribute("color", new THREE.BufferAttribute(new Float32Array(Array.from({length: board.attributes.position.count}, () => paint.toArray()).flat()), 3));
    board.setAttribute("aSign", new THREE.BufferAttribute(new Float32Array(board.attributes.position.count).fill(number), 1));
    put(boards, board);
    for (const [w, h, x, y] of [[half * 2 + 0.5, 0.3, 0, half], [half * 2 + 0.5, 0.3, 0, -half], [0.3, half * 2, half, 0], [0.3, half * 2, -half, 0]]) put(iron, box(w, h, 0.4, x, y, -0.45));
    if (!sign.hero) {                                         // one far off: its glass on one post
      for (const made of drawingTubes(sign.picture, sign.size, sign.tints[0], sign.tints[1], {id: number, radius: 0.1 + sign.size * 0.012, detail: 0.7})) put(far, made);
      put(iron, box(0.45, high - half, 0.45, 0, -(high + half) / 2, -0.6));
      return;
    }
    // a hero: thick glass, a frame of light about it, two brackets with a tube down each, a halo behind and a pool of light on the ground
    const lists = lake && sign.floor < 0.5 ? [near, flat] : [near];          // only what stands on flat water has an image in it
    const glow = (made) => { for (const list of lists) put(list, made.clone()); };
    for (const made of drawingTubes(sign.picture, sign.size, sign.tints[0], sign.tints[1], {id: number, radius: 0.1 + sign.size * 0.019, detail: 1.1})) glow(made);
    glow(buildTube([[-half, -half, -0.2], [half, -half, -0.2], [half, half, -0.2], [-half, half, -0.2]], 0.13, sign.tints[1], {id: number, sharp: true, closed: true, detail: 2}));
    for (const x of [-half * 0.7, half * 0.7]) {
      put(iron, box(0.5, high - half, 0.5, x, -(high + half) / 2, -0.4));
      glow(buildTube([[x, -half, 0], [x, -high + 0.3, 0]], 0.12, sign.tints[0], {id: number, detail: 0.5}));
    }
    halos.push({plane: new THREE.PlaneGeometry(sign.size * 2.1, sign.size * 2.1).translate(0, 0, -0.8).applyMatrix4(place.matrix), number, tint: sign.tints[0], strength: 0.34});
    const inward = sign.radius > STREET ? -1 : 1;
    halos.push({plane: new THREE.PlaneGeometry(sign.size * 1.5, sign.size * 0.8).rotateX(-Math.PI / 2).rotateY(Math.PI / 2 - sign.angle)
      .translate(...onRing(sign.angle, sign.radius + inward * sign.size * 0.28, sign.floor + 0.2).toArray()), number, tint: sign.tints[0], strength: 0.55});
  });

  const data = new Float32Array(signs.length * 4);
  const state = new THREE.DataTexture(data, signs.length, 1, THREE.RGBAFormat, THREE.FloatType);
  state.needsUpdate = true;
  const material = buildGlassMaterial({state, signs: signs.length});
  const mirrorMaterial = buildGlassMaterial({state, signs: signs.length, mirror: true});
  material.uniforms.hazy.value = 0.78;
  material.uniforms.haze.value.set(style.sky).multiplyScalar(0.55);
  const meshes = [new THREE.Mesh(mergeTubes(near), material), new THREE.Mesh(mergeTubes(far), material)];
  if (flat.length) {
    const image = new THREE.Mesh(mergeTubes(flat), mirrorMaterial);
    image.scale.y = -1;
    image.renderOrder = -2;
    meshes.push(image);
  }
  for (const mesh of meshes) mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(...meshes, new THREE.Mesh(mergeGeometries(iron), ironMaterial), new THREE.Mesh(mergeGeometries(boards), buildPaint(state, signs.length)),
    buildHalos(halos, state, signs.length), buildGround(rough, lake));

  // ---- what only this place has ----
  const own = buildGlassMaterial();
  const spinners = [];
  const spinner = (drawing, size, angle, radius, high, speed, a, b) => {
    const mesh = new THREE.Mesh(mergeTubes(drawingTubes(drawing, size, a, b, {radius: 0.1 + size * 0.006, detail: 0.9})), own);
    onRing(angle, radius, high, mesh.position);
    mesh.rotation.y = (radius < STREET ? Math.PI / 2 : -Math.PI / 2) - angle;
    mesh.frustumCulled = false;
    group.add(mesh);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, high, 0.6), ironMaterial);
    onRing(angle, radius + (radius < STREET ? -0.6 : 0.6), high / 2, post.position);
    group.add(post);
    spinners.push({mesh, speed});
  };
  if (name === "wheels") {
    for (let n = 0; n < 5; n += 1) spinner("wheel", 15, n / 5 * Math.PI * 2 + 0.55, 112, 24, (n % 3 ? 1 : -1) * (0.7 + random()), style.tints[n % 2], style.tints[(n + 1) % 2]);
  }
  const bulbs = [];
  if (name === "fair") {
    for (let n = 0; n < 3; n += 1) spinner("wheel", 46, n / 3 * Math.PI * 2 + 1.0, 134, 44, -0.18, style.tints[0], style.tints[3]);
    for (const [radius, high] of [[55, 13], [90, 14]]) {
      for (let n = 0; n < 900; n += 1) {
        const angle = n / 900 * Math.PI * 2, share = (angle / (Math.PI * 2) * 40) % 1;
        bulbs.push({at: onRing(angle, radius, high - 4 * share * (1 - share) * 4), colour: style.tints[Math.floor(n / 3) % style.tints.length], n});
      }
    }
  }
  if (name === "ridge") {                                     // towers of iron stand about on the slopes
    const towers = [];
    for (let n = 0; n < 9; n += 1) {
      const angle = n / 9 * Math.PI * 2 + random() * 0.15, radius = 125 + random() * 30, high = 25 + random() * 30, floor = heightOf(radius, false);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const foot = onRing(angle, radius, floor).add(new THREE.Vector3(dx * 3.2, 0, dz * 3.2)), head = onRing(angle, radius, floor + high).add(new THREE.Vector3(dx * 0.5, 0, dz * 0.5));
        towers.push(buildTube([foot, head], 0.16, 0x000000, {detail: 0.3}));
      }
      spinner("star", 5, angle, radius, floor + high + 3, 0.5, style.tints[1], style.tints[0]);
    }
    group.add(new THREE.Mesh(mergeGeometries(towers), ironMaterial));
  }
  let lamps = null;
  if (bulbs.length) {
    lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial(), bulbs.length);
    const one = new THREE.Object3D();
    bulbs.forEach((bulb, n) => { one.position.copy(bulb.at); one.updateMatrix(); lamps.setMatrixAt(n, one.matrix); lamps.setColorAt(n, new THREE.Color(bulb.colour)); });
    lamps.frustumCulled = false;
    group.add(lamps);
  }
  const colour = new THREE.Color();
  return {
    name, style, group, signs,
    // the far ones fall back dim behind the heroes, and a bright colour is held down so that it washes nothing out
    set(number, power, blown = false) {
      data[number * 4] = blown ? 1 : 0;
      data[number * 4 + 3] = power * style.gain * (signs[number].hero ? 1 : signs[number].dim);
    },
    // `power` of the things that only this place has, `beat` to chase the bulbs
    flush(t, power, beat, haze) {
      state.needsUpdate = true;
      material.uniforms.hazy.value = haze;                    // none from high up, where the whole valley is wanted
      material.uniforms.time.value = mirrorMaterial.uniforms.time.value = own.uniforms.time.value = t;
      own.uniforms.power.value = power;
      for (const one of spinners) one.mesh.rotation.z = t * one.speed;
      if (lamps) {
        const chase = Math.floor(t * 9);
        bulbs.forEach((bulb, n) => lamps.setColorAt(n, colour.set(bulb.colour).multiplyScalar(power > 0.2 ? ((bulb.n + chase) % 4 ? 0.9 : 2.6) * power + beat * 0.3 : 0.06)));
        lamps.instanceColor.needsUpdate = true;
      }
    },
  };
}
