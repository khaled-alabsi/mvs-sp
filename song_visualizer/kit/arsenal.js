// The spaceship's heavy weapons for the loudest parts of a song: swarms of homing missiles that bring towers down on the drum hits, and a big
// bomb whose blast wave flattens the canyon. Everything is placed by a formula of the time, so any moment can be drawn by itself.
//
// Places are those of the scene's `world` group: a thing at depth d stands at z = -d, and the ship is at depth away(t).
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {buildLight, buildSparks} from "./stage.js";

const MISSILE_S = 0.95;      // from the ship to the tower
const MISSILES = 24;         // seen at once
const PUFFS = 64;            // of one missile's trail
const PUFF_S = 0.01;       // between two puffs
const TRAIL_S = 0.55;        // how long a trail stays after the hit
const FIREBALLS = 48;
const FIREBALL_S = 1.0;
const DEBRIS = 700;
const DEBRIS_S = 1.7;
const BOMB_BEATS = 8;        // between two bombs
const BOMB_S = 1.05;         // from the ship to the ground
const BOMB_AHEAD = 105;      // how far before the ship it falls
const BLAST_SPEED = 120;     // units a second
const BLAST_REACH = 95;

const NOISE = `
  float chance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float soft(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(chance(i), chance(i + vec3(1,0,0)), f.x), mix(chance(i + vec3(0,1,0)), chance(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(chance(i + vec3(0,0,1)), chance(i + vec3(1,0,1)), f.x), mix(chance(i + vec3(0,1,1)), chance(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

// Balls of fire that burn out into smoke, always turned to the camera. `eventList` holds {t, x, y, z, size, life, seed}, and `cold`, 0 to 1, for a ball
// that is smoke from the start, and `move`, [x, y, z] units a second, for a ball that flies and slows down. `most` is how many are drawn at once; with
// `softGround` a ball fades into the ground in place of being cut by it. `heat` holds the colours from the coolest fire to the hottest.
export function buildFireballs(eventList, {most = FIREBALLS, softGround = false, heat = [[0.85, 0.08, 0.01], [1, 0.42, 0.05], [1.3, 1.05, 0.6]], clear = 0, mist = null} = {}) {    // `mist`: the colour it ends in, in place of dark smoke    // `clear`: a ball nearer to the camera than this is left out
  const geometry = new THREE.PlaneGeometry(2, 2);
  const shareList = new THREE.InstancedBufferAttribute(new Float32Array(most), 1);
  const seedList = new THREE.InstancedBufferAttribute(new Float32Array(most), 1);
  const coldList = new THREE.InstancedBufferAttribute(new Float32Array(most), 1);
  geometry.setAttribute("aShare", shareList);
  geometry.setAttribute("aSeed", seedList);
  geometry.setAttribute("aCold", coldList);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, defines: mist ? {MIST: `vec3(${mist.map((value) => value.toFixed(3)).join(", ")})`} : {}, uniforms: {softGround: {value: softGround ? 1 : 0}, heatList: {value: heat.map((colour) => new THREE.Vector3(...colour))}},
    vertexShader: `attribute float aShare, aSeed, aCold; varying float share, seed, cold, high; varying vec2 at;
      void main() { share = aShare; seed = aSeed; cold = aCold; at = position.xy; vec4 place = modelMatrix * instanceMatrix * vec4(position, 1.0); high = place.y; gl_Position = projectionMatrix * viewMatrix * place; }`,
    fragmentShader: `${NOISE} uniform float softGround; uniform vec3 heatList[3]; varying float share, seed, cold, high; varying vec2 at;
      void main() {
        vec3 p = vec3(at * 2.6, seed * 31.0 + share * 1.7);
        p.xy += (soft(p * 1.3 + 9.0) - 0.5) * 1.6;
        float cloud = soft(p) * 0.42 + soft(p * 2.3 - share * 2.0) * 0.28 + soft(p * 5.1) * 0.18 + soft(p * 10.7) * 0.12;
        float far_ = length(at) + (cloud - 0.5) * 1.5;
        float body = smoothstep(0.95, 0.7, far_ + share * 0.25) * smoothstep(1.0, 0.86, length(at));
        float heat = clamp((1.15 - far_) * 1.5 - share * 1.75 + (cloud - 0.4) * 0.9 - cold * 2.0, 0.0, 1.0);
        vec3 smoke = mix(vec3(0.055, 0.04, 0.065), vec3(0.11, 0.06, 0.05) * (0.7 + at.y * 0.5), cold) * (0.5 + cloud);
        #ifdef MIST
          smoke = MIST * (0.5 + cloud);
        #endif
        vec3 colour = mix(smoke, heatList[0], smoothstep(0.0, 0.3, heat));
        colour = mix(colour, heatList[1], smoothstep(0.25, 0.6, heat));
        colour = mix(colour, heatList[2], smoothstep(0.6, 1.0, heat));
        body *= mix(1.0, smoothstep(0.0, 0.25, share) * 0.62, cold) * mix(1.0, smoothstep(0.0, 3.5, high), softGround);
        gl_FragColor = vec4(colour, body * (1.0 - smoothstep(0.55, 1.0, share)));
      }`}), most);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  const place = new THREE.Object3D();
  const flown = new THREE.Vector3();
  const seenFrom = new THREE.Vector3();
  mesh.show = (t, camera) => {
    const seenList = eventList.filter((event) => t >= event.t && t < event.t + event.life).sort((one, other) => one.z - other.z).slice(-most);
    if (clear > 0) mesh.worldToLocal(seenFrom.copy(camera.position));
    for (let index = 0; index < most; index += 1) {
      const event = seenList[index];
      coldList.setX(index, event?.cold ?? 0);
      const share = event ? (t - event.t) / event.life : 1;
      if (event) place.position.set(event.x, event.y + share * event.size * 0.55, event.z);
      if (event?.move) place.position.addScaledVector(flown.set(...event.move), (1 - Math.exp(-1.6 * (t - event.t))) / 1.6);
      place.quaternion.copy(camera.quaternion);
      const isTooNear = clear > 0 && seenFrom.distanceTo(place.position) < clear;
      place.scale.setScalar(event && !isTooNear ? event.size * (0.25 + 0.95 * (1 - (1 - share) ** 4)) : 0.0001);
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
      shareList.setX(index, share);
      seedList.setX(index, event?.seed ?? 0);
    }
    mesh.instanceMatrix.needsUpdate = true;
    shareList.needsUpdate = true;
    seedList.needsUpdate = true;
    coldList.needsUpdate = true;
  };

  return mesh;
}

// Glowing pieces that fly, turn and fall. A broken tower at one side of the street, {t, x, y, z, count}, throws its lights into the street from
// its whole height; a machine that bursts, with `whole` true, throws pieces of its own `colours` out of its middle to all sides. With `isMetal` the
// pieces are torn sheets of metal in the scene's own light.
export function buildDebris(eventList, random, colours = [0x16c8ff, 0x2a5bff, 0xff4be0], {isMetal = false, piece = null, skin = null} = {}) {    // `piece`, `skin`: another shape and material
  const pieceList = eventList.flatMap((event) => Array.from({length: event.count}, () => ({
    t: event.t, x: event.x + (random() - 0.5) * 4, y: event.whole ? event.y + (random() - 0.5) * 3 : random() * event.y * 1.6, z: event.z + (random() - 0.5) * 4,
    speed: [event.whole ? (random() - 0.5) * 50 : -Math.sign(event.x) * (4 + random() * 24), 10 + random() * 30, (random() - 0.35) * 34],
    size: (0.35 + random() * 1.1) * (event.size ?? 1), spin: [random() * 12 - 6, random() * 12 - 6], colour: colours[Math.floor(random() * colours.length)]})));
  const shape = piece ?? (isMetal ? new THREE.TetrahedronGeometry(0.8).scale(1.5, 0.3, 0.85) : new THREE.BoxGeometry(1, 0.7, 1));
  const material = skin ?? (isMetal ? new THREE.MeshStandardMaterial({metalness: 0.7, roughness: 0.4, flatShading: true}) : new THREE.MeshBasicMaterial());
  const mesh = new THREE.InstancedMesh(shape, material, DEBRIS);
  mesh.castShadow = isMetal;
  mesh.frustumCulled = false;
  const place = new THREE.Object3D();
  const colour = new THREE.Color();
  mesh.show = (t) => {
    const seenList = pieceList.filter((piece) => t >= piece.t && t < piece.t + DEBRIS_S).slice(-DEBRIS);
    for (let index = 0; index < DEBRIS; index += 1) {
      const piece = seenList[index];
      const age = piece ? t - piece.t : 0;
      if (piece) {
        const fallen = piece.y + piece.speed[1] * age - 27 * age * age;
        place.position.set(piece.x + piece.speed[0] * age, Math.max(0.3, fallen), piece.z + piece.speed[2] * age);
        place.rotation.set(piece.spin[0] * age, piece.spin[1] * age, 0);
        mesh.setColorAt(index, colour.set(piece.colour).multiplyScalar(isMetal ? 1 : 1.5 * (1 - age / DEBRIS_S)));
      }
      place.scale.setScalar(piece ? piece.size * (1 - (age / DEBRIS_S) ** 3) : 0.0001);
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  mesh.setColorAt(0, colour);

  return mesh;
}

// Missiles on their way, and their trails as soft points. `missileList` holds {t, launch, path}: t is the moment of the hit. `thick` is how wide the
// smoke is.
export function buildMissiles(missileList, {thick = 1} = {}) {
  const bodies = new THREE.InstancedMesh(new THREE.ConeGeometry(0.34, 2.6, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xfff0d0}), MISSILES);
  bodies.frustumCulled = false;
  const trailSpots = new THREE.BufferAttribute(new Float32Array(MISSILES * PUFFS * 3), 3);
  const trailLooks = new THREE.BufferAttribute(new Float32Array(MISSILES * PUFFS * 2), 2);
  const trailShape = new THREE.BufferGeometry();
  trailShape.setAttribute("position", trailSpots);
  trailShape.setAttribute("aLook", trailLooks);
  const trails = new THREE.Points(trailShape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {thick: {value: thick}},
    vertexShader: "uniform float thick; attribute vec2 aLook; varying float share, shine; void main() { share = aLook.x; shine = aLook.y / thick; vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen; gl_PointSize = clamp((0.9 + share * 2.6) * thick * 620.0 / -seen.z, 1.0, 90.0 * thick); }",
    fragmentShader: `varying float share, shine;
      void main() {
        float soft = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0);
        vec3 colour = mix(vec3(1.0, 0.72, 0.3), mix(vec3(0.9, 0.2, 0.1), vec3(0.16, 0.13, 0.22), smoothstep(0.15, 0.6, share)), smoothstep(0.0, 0.2, share));
        gl_FragColor = vec4(colour * soft * shine, 1.0);
      }`}));
  trails.frustumCulled = false;
  const spot = new THREE.Vector3();
  const next = new THREE.Vector3();
  const place = new THREE.Object3D();

  return {partList: [bodies, trails], show(t) {
    const seenList = missileList.filter((missile) => t > missile.launch && t < missile.t + TRAIL_S).slice(0, MISSILES);
    for (let index = 0; index < MISSILES; index += 1) {
      const missile = seenList[index];
      const flightS = missile ? missile.t - missile.launch : 1;
      const flying = missile && t < missile.t;
      if (flying) {
        const share = ((t - missile.launch) / flightS) ** 1.25;
        missile.path.getPoint(share, spot);
        missile.path.getPoint(Math.min(1, share + 0.02), next);
        place.position.copy(spot);
        place.lookAt(next);
      }
      place.scale.setScalar(flying ? 1 : 0.0001);
      place.updateMatrix();
      bodies.setMatrixAt(index, place.matrix);
      for (let puff = 0; puff < PUFFS; puff += 1) {
        const then = missile ? Math.min(t, missile.t) - puff * PUFF_S : 0;
        const age = missile ? (t - then) / (PUFFS * PUFF_S + TRAIL_S * 0.4) : 1;
        const isSeen = missile && then > missile.launch && age < 1;
        if (isSeen) missile.path.getPoint(((then - missile.launch) / flightS) ** 1.25, spot);
        else spot.set(0, -900, 0);
        trailSpots.setXYZ(index * PUFFS + puff, spot.x, spot.y, spot.z);
        trailLooks.setXY(index * PUFFS + puff, clamp(age), isSeen ? (1 - age) ** 1.4 * 0.75 : 0);
      }
    }
    bodies.instanceMatrix.needsUpdate = true;
    trailSpots.needsUpdate = true;
    trailLooks.needsUpdate = true;
  }};
}

// The wave of a big blast: a dome of light and two rings that run over the ground. `blastList` holds {t, x, z}, in the order of time.
export function buildBlasts(blastList) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {shine: {value: 0}},
    vertexShader: "varying vec3 seen, turned; void main() { vec4 place = modelViewMatrix * vec4(position, 1.0); seen = place.xyz; turned = normalMatrix * normal; gl_Position = projectionMatrix * place; }",
    fragmentShader: `uniform float shine; varying vec3 seen, turned;
      void main() { float rim = pow(1.0 - abs(dot(normalize(turned), normalize(-seen))), 3.0); gl_FragColor = vec4(mix(vec3(1.0, 0.35, 0.1), vec3(0.6, 0.85, 1.0), rim) * (rim * 1.5 + 0.05) * shine, 1.0); }`}));
  const ringList = [0, 0.1].map(() => new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 96).rotateX(-Math.PI / 2), buildLight(0xffb060)));

  return {partList: [dome, ...ringList], show(t) {
    const last = blastList.findLast((item) => item.t <= t);
    const age = last ? t - last.t : 99;
    const shine = clamp(1 - age / 1.0);
    dome.visible = shine > 0;
    for (const [number, ring] of ringList.entries()) {
      ring.visible = shine > 0;
      if (!last) continue;
      ring.position.set(last.x, 0.5 + number, last.z);
      ring.scale.setScalar(1 + Math.max(0, age - number * 0.1) * BLAST_SPEED);
      ring.material.opacity = shine ** 1.5;
    }
    if (last) {
      dome.position.set(last.x, 0, last.z);
      dome.scale.setScalar(1 + age * BLAST_SPEED * 0.75);
      dome.material.uniforms.shine.value = shine ** 1.6;
    }

    return {shake: Math.exp(-age * 3.2), flash: age < 0.3 ? (1 - age / 0.3) ** 2 : 0};
  }};
}

// `spanList`: when the weapons are used, the song's loudest parts if it is left out. `big`: how much larger the fire is than for the small towers
export function buildArsenal({song, random, away, shipX, shipY, rowGap, canyon, spanList = song.findExtremeSpans(), big = 1, rubble = {}}) {    // `rubble`: {colours, isMetal} of the pieces that fly
  const isInside = (t, before = 0) => spanList.some((span) => t >= span.from - before && t < span.to - 0.4);

  // 1. The bombs: one the moment an extreme part starts, then one every few beats
  const bombList = spanList.flatMap(({from, to}) => {
    const beatList = song.beats.filter((beat) => beat > from + 1 && beat < to - 1.2);
    return [from, ...beatList.filter((_, place) => place % BOMB_BEATS === BOMB_BEATS - 3)];
  }).map((t, place) => ({t, x: place ? (random() - 0.5) * 12 : 0, z: -(away(t) + BOMB_AHEAD), release: t - BOMB_S}));

  // 2. The missiles: one for each drum hit
  const hitList = song.pickHits([...song.kicks, ...song.snares, ...song.hats].sort((one, other) => one.t - other.t), 0.1, 0.15).filter((hit) => isInside(hit.t));
  const missileList = hitList.map((hit, place) => {
    const side = place % 2 ? 1 : -1;
    const row = Math.round((away(hit.t) + 34 + ((place * 37) % 62)) / rowGap);
    const launch = hit.t - MISSILE_S;
    const start = new THREE.Vector3(shipX(launch) + side * 2, shipY(launch), -(away(launch) + 1));
    const target = new THREE.Vector3(side * (canyon - 1.8), 5 + random() * 11, -row * rowGap);
    const run = (start.z - target.z);
    const path = new THREE.CubicBezierCurve3(start, new THREE.Vector3(start.x + side * (5 + random() * 9), start.y + 5 + random() * 13, start.z - run * 0.42),
                                             new THREE.Vector3(target.x * 0.25 - side * random() * 6, target.y + 4 + random() * 9, target.z + run * 0.2), target);
    return {t: hit.t, launch, side, row, target, path};
  });

  // 3. When each tower falls: `row:side`, or a bomb's wave reaches it
  const ruinDict = new Map();
  for (const missile of missileList) {
    const key = `${missile.row}:${missile.side}`;
    ruinDict.set(key, Math.min(ruinDict.get(key) ?? Infinity, missile.t));
  }
  const findFall = (row, side, outer) => {
    let t = outer ? Infinity : ruinDict.get(`${row}:${side}`) ?? Infinity;
    for (const bomb of bombList) {
      const far = Math.abs(-row * rowGap - bomb.z) + (outer ? 10 : 0);
      if (far < BLAST_REACH) t = Math.min(t, bomb.t + far / BLAST_SPEED);
    }
    return t;
  };

  // 4. What is seen of it
  const world = new THREE.Group();
  const fireballs = buildFireballs([
    ...missileList.map(({t, target}) => ({t, x: target.x * 0.93, y: target.y, z: target.z + 2, size: (8 + random() * 5) * big, life: FIREBALL_S * (0.8 + random() * 0.4), seed: random()})),
    ...bombList.flatMap(({t, x, z}) => [
      {t, x, y: 7, z, size: 34, life: 1.9, seed: random()}, {t: t + 0.06, x, y: 26, z: z - 4, size: 24, life: 2.0, seed: random()},
      ...Array.from({length: 10}, (_, number) => ({t: t + 0.12 + number * 0.05, x: x + (random() - 0.5) * 34, y: 4 + random() * 15, z: z + (random() - 0.5) * 60, size: (10 + random() * 9) * big, life: 1.4, seed: random()}))])], {most: Math.round(FIREBALLS * big)});
  const debris = buildDebris([...missileList.map(({t, target}) => ({t, x: target.x, y: target.y, z: target.z, count: 20})),
                              ...bombList.flatMap(({t, z}) => Array.from({length: 12}, (_, number) => {
                                const far = (number % 6) * 13 * (number % 2 ? 1 : -1);
                                return {t: t + Math.abs(far) / BLAST_SPEED, x: (number < 6 ? 1 : -1) * canyon, y: 10, z: z + far, count: 16};
                              }))], random, rubble.colours, {isMetal: rubble.isMetal});
  const sparks = buildSparks([
    ...missileList.map(({t, target}) => ({t, x: target.x * 0.9, y: target.y, z: target.z, colour: 0xffa033, count: 90, speed: 52, life: 0.9, size: 2.4})),
    ...bombList.map(({t, x, z}) => ({t, x, y: 5, z, colour: 0xff7a22, count: 2200, speed: 135, life: 1.9, size: 4.5, lift: 1.1}))], random, {drag: 2.6, fall: 16});
  world.add(debris, sparks, fireballs);

  const missiles = buildMissiles(missileList);
  const blasts = buildBlasts(bombList);
  world.add(...missiles.partList);

  // The bomb itself
  const bomb = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({color: 0x8b95a8, metalness: 0.6, roughness: 0.35});
  const alarm = new THREE.MeshBasicMaterial({color: 0xff2a1a});
  bomb.add(new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 3.2, 8, 20).rotateX(Math.PI / 2), steel), new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.2, 8, 32), alarm));
  for (let fin = 0; fin < 4; fin += 1) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 1.7).translate(0, 1.4, 2.7), steel);
    blade.rotation.z = (fin * Math.PI) / 2 + Math.PI / 4;
    bomb.add(blade);
  }
  world.add(bomb, ...blasts.partList);

  return {
    world, isInside, findFall, bombList, missileList,
    // How much of a tower still stands, 1 to 0.1, and how far it leans
    readTower(row, side, outer, t) {
      const age = t - findFall(row, side, outer);
      return age <= 0 ? 1 : mix(1, 0.1, smooth(0, 0.45, age));
    },
    draw(t, camera) {
      missiles.show(t);

      // The bomb on its way, thrown up a little and then falling
      const coming = bombList.find((item) => t >= item.release && t < item.t);
      bomb.visible = Boolean(coming);
      if (coming) {
        const share = (t - coming.release) / BOMB_S;
        bomb.position.set(mix(shipX(coming.release), coming.x, share), mix(shipY(coming.release) - 1, 1, share) + Math.sin(share * Math.PI) * 13, mix(-(away(coming.release) + 6), coming.z, share));
        bomb.rotation.set(mix(0.5, -1.1, share), 0, share * 5);
        bomb.scale.setScalar(1.5);
        alarm.color.setHex(Math.floor(share * 14) % 2 ? 0xff2a1a : 0x3a0804);
      }

      const blast = blasts.show(t);
      debris.show(t);
      sparks.show(t);
      fireballs.show(t, camera);

      return blast;
    },
  };
}
