// The dead rise from an old graveyard on a hill under a giant pale moon. The equalizer is the graveyard itself: a row of tombstones that rise
// and sink with the frequencies and fill with glowing runes, and the ribs of a huge half-buried skeleton that light up as bars. As the song
// grows the graves burst open and skeletons claw out, crawl, walk, run and rise into an army that bangs its heads on the beat. In the loudest
// parts, picked by chance: a skeleton king rises out of the hill and swings a church bell, a wild ride with skeletons and horses of bone
// round the hill, or a dragon of bone before the moon; the last loud part has the king and the dragon together. A calm view has one guest at
// most: ravens, a wandering lantern, bats, a skeleton with a guitar, or will-o'-the-wisps.
import * as THREE from "three";
import {buildFireballs} from "../kit/arsenal.js";
import {blendPose, buildBoneMaterials, buildPose, buildSkeletons, roughen, tube, join, dent} from "../kit/bones.js";
import {MOON_DIR, TRACK, buildBraziers, buildChapel, buildCrypts, buildFence, buildFlames, buildFog, buildGrass, buildGround, buildNameStone, buildPebbles, buildSky, buildSlab, buildTombstones,
        buildTrees, heightAt, stoneMaterial} from "../kit/graveyard_world.js";
import {buildBell, buildBursts, buildCape, buildCrownOfKing, buildDragon, buildFlyers, buildGlows, buildGuitar, buildHorses, buildLantern} from "../kit/nightbeasts.js";
import {buildLightning} from "../kit/sea.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const SHOT_BEATS = 8;
const CLIMB_S = 2.3;
const STONES = 34;                 // of the equalizer row
const STONE_HIGH = 6;              // of each, most of it in the earth
const RIBS = 13;
const ARMY = 460;
const RUNNERS = 130;
const HORSES = 14;
const RIDE_SPEED = 15;
const KING_SIZE = 26;
const HERO_SPOTS = [[-6.5, 7.5], [5.5, 8.5], [-11.5, 5.5], [10.5, 3.6], [-2.6, 4.2], [2.8, 3.4], [-16, 9], [15.5, 8], [-9, 12.5], [8.5, 13.5], [-4.5, 14], [13, 12], [-13.5, 13], [4, 15]];
const CLOTHS = [0x31483a, 0x4a3a2a, 0x2a3644, 0x4c4a3c, 0x3c2430, 0x25301f];

export function buildGraveyard({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 50, glow: 0.55, glowRadius: 0.55, glowFrom: 0.78, tallWider: 1.35, contrast: 0.22, background: 0x061712});
  const {scene, camera, isTall} = stage;
  scene.fog = new THREE.FogExp2(0x1b473c, 0.0064);
  const L = isTall
    ? {eqHalf: 10.5, stoneWide: 0.54, ribs: {x: -2.5, z: -21, turn: 0.16, size: 0.72}, chapel: [-13, -90], king: [5, -70], name: [5.2, 9.5]}
    : {eqHalf: 18, stoneWide: 0.82, ribs: {x: -23, z: -19, turn: 0.42, size: 1}, chapel: [-17, -90], king: [13, -72], name: [9.6, 5.6]};

  // ---------------------------------------------------------------------------------------------- the song
  const pulseList = song.buildPulse();
  const beatAt = (t) => {
    const number = pulseList.findLastIndex((pulse) => pulse.t <= t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.45;
    return {number: Math.max(0, number), share: clamp((t - start) / (end - start)), age: number < 0 ? 9 : t - start, power: pulseList[number]?.s ?? 0};
  };
  const findBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), pulseList[0].t);
  const most = Math.max(...song.parts.map((part) => part.level));
  const wake = findBeat(song.parts.find((part) => part.level > most * 0.5)?.t ?? song.seconds * 0.08);
  const loudList = song.findExtremeSpans().flatMap(({from, to}) => {
    if (to - from < 40) return [{from, to}];
    const inner = song.parts.map((part) => part.t).filter((t) => t > from + 15 && t < to - 15);
    const middle = inner.sort((one, two) => Math.abs(one - (from + to) / 2) - Math.abs(two - (from + to) / 2))[0] ?? (from + to) / 2;
    return [{from, to: middle}, {from: middle, to}];
  }).filter(({from, to}) => to - from > 7).map(({from, to}) => ({from: findBeat(from), to: findBeat(to)}));
  const build = loudList.length ? {from: findBeat([...song.parts].reverse().find((part) => part.t < loudList[0].from - 5)?.t ?? loudList[0].from - 10), to: loudList[0].from} : {from: 1e6, to: 1e6};
  const order = ["giant", "ride", "dragon"].map((name) => [random(), name]).sort().map(([, name]) => name);
  loudList.forEach((span, number) => { span.event = number === loudList.length - 1 && number > 1 ? "finale" : order[number % 3]; });
  const findLoud = (t, before = 0, after = 0) => loudList.find(({from, to}) => t >= from - before && t < to + after);

  // ---------------------------------------------------------------------------------------------- light and place
  const sky = buildSky();
  scene.add(sky);
  const mirrored = new THREE.Scene();
  mirrored.add(sky.clone());
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(mirrored, 0.02, 1, 900).texture;
  scene.environmentIntensity = 1.5;
  const hemi = new THREE.HemisphereLight(0x8fd6bc, 0x23221a, 1.15);
  const key = new THREE.DirectionalLight(0xd2f2dc, 2.9);
  key.castShadow = true;
  key.shadow.mapSize.set(3072, 3072);
  Object.assign(key.shadow.camera, {left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 280});
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.06;
  const front = new THREE.DirectionalLight(0x79b7ad, 1.15);
  front.position.set(-0.45, 0.4, 0.8);
  const flash = new THREE.DirectionalLight(0xdcefff, 0);
  flash.position.set(0.2, 0.8, -0.5);
  scene.add(hemi, key, key.target, front, flash);

  const heroSpots = HERO_SPOTS.map(([x, z]) => [isTall ? x * 0.62 : x, isTall ? z + 2 : z]);
  const eqZ = (x) => -2.4 - (x / L.eqHalf) ** 2 * 2.6;
  const ribsAt = L.ribs;
  const cryptSpots = [[-29, -46, 0.55], [27, -40, -0.6], [-53, 12, 0.9], [50, -72, -0.5], [-62, -30, 1.1]];
  const isFree = (x, z, pad = 0) => {
    const ring = Math.abs(Math.hypot(x - TRACK.x, z - TRACK.z) - TRACK.radius);
    if (ring < 6.5) return false;
    if (z > -2 && z < 42 && Math.abs(x) < (isTall ? 14 : 20)) return false;
    if (Math.abs(x) < L.eqHalf + 2.5 && Math.abs(z - eqZ(x)) < 2.6) return false;
    if (Math.hypot(x - L.chapel[0], z - L.chapel[1]) < 19 || Math.hypot(x - L.king[0], z - L.king[1]) < 11) return false;
    if (Math.hypot(x - ribsAt.x, z - ribsAt.z) < 15 * ribsAt.size) return false;
    if (cryptSpots.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 4.5 + pad)) return false;
    return !heroSpots.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 2.4);
  };

  const ground = buildGround(random);
  const grass = buildGrass(random, (x, z) => Math.abs(Math.hypot(x - TRACK.x, z - TRACK.z) - TRACK.radius) > 3 && !(Math.abs(x) < L.eqHalf + 1 && Math.abs(z - eqZ(x)) < 1));
  const stones = buildTombstones(random, isFree);
  // small old stones, half sunk, in the near ground
  const smallShapes = [buildSlab("round", 0.9, 1.1), buildSlab("broken", 1, 1.2), buildSlab("shoulder", 0.9, 1.15)];
  const nearStone = stoneMaterial();
  [[-12.5, 8.5], [-8, 6], [-3.8, 9], [2, 6.6], [7, 10], [12.5, 6.4], [-15, 3], [16.5, 4], [-6.5, 14.5], [5.5, 16], [-17, 12], [17, 13], [0.5, 11.8], [-10.5, 18], [11, 19], [-2, 19.5]].forEach(([x, z], number) => {
    const stone = new THREE.Mesh(smallShapes[number % 3], nearStone);
    stone.position.set(isTall ? x * 0.62 : x, heightAt(x, z) - 0.28 - random() * 0.2, z);
    stone.rotation.set((random() - 0.5) * 0.45, (random() - 0.5) * 0.7, (random() - 0.5) * 0.5);
    stone.scale.setScalar(0.55 + random() * 0.3);
    stone.castShadow = true;
    stone.receiveShadow = true;
    scene.add(stone);
  });
  const chapel = buildChapel(...L.chapel);
  const crypts = buildCrypts(cryptSpots);
  const fence = buildFence(random, [[-40, -80, -15, -90], [34, -76, 62, -56], [-44, 34, -34, 18], [34, 18, 44, 34], [-31, -3, -21, 5], [21, 5, 31, -3]]);
  const treeSpots = [[-30, -8, 1.25], [29, -12, 1.35], [-21, -62, 1.5], [37, -58, 1.3], [-48, -52, 1.6], [50, -34, 1.5], [-52, 14, 1.3], [33, 14, 1.1], [-34, 24, 1.2], [52, 8, 1.4],
                     [-9, -100, 2], [34, -92, 2.1], [-44, -88, 2.2], [60, -90, 1.9], [-70, -66, 2], [72, -48, 1.8], [-75, -8, 1.7], [20, -108, 1.8]].map(([x, z, size]) => [isTall && Math.abs(x) < 40 && z > -40 ? x * 0.55 : x, z, size])
    .filter(([x, z]) => Math.abs(Math.hypot(x - TRACK.x, z - TRACK.z) - TRACK.radius) > 6);
  const trees = buildTrees(random, treeSpots);
  const braziers = buildBraziers([[isTall ? -11 : -17, 2.5], [isTall ? 11 : 17, 2.5], [L.chapel[0] - 9, L.chapel[1] + 15], [L.chapel[0] + 13, L.chapel[1] + 14]], random);
  // fires that break out of the ground among the army in the loud parts
  const fireSpots = [[-22, -15], [19, -19], [-8, -27], [10, -38], [-25, -38], [26, -33], [-3, -48], [20, -52], [-17, -55], [4, -17], [-13, -20], [15, -28]]
    .map(([x, z]) => [isTall ? x * 0.55 : x, z]).filter(([x, z]) => Math.hypot(x - L.king[0], z - L.king[1]) > 12);
  const fieldFires = buildFlames(fireSpots.map(([x, z]) => ({x, y: heightAt(x, z) - 0.1, z, size: 2.2})), random);
  scene.add(fieldFires);
  const fieldLights = [[-15, -28], [13, -34]].map(([x, z]) => {
    const light = new THREE.PointLight(0xff7a1e, 0, 40, 1.4);
    light.position.set(isTall ? x * 0.55 : x, heightAt(x, z) + 3, z);
    scene.add(light);
    return light;
  });
  const fog = buildFog(random);
  const nameStone = buildNameStone();
  nameStone.position.set(L.name[0], heightAt(...L.name) - 0.05, L.name[1]);
  nameStone.rotation.y = isTall ? -0.12 : -0.28;
  nameStone.scale.setScalar(0.82);
  scene.add(ground, grass, buildPebbles(random), stones, chapel, crypts, fence, trees, braziers, fog, nameStone);
  const fireLights = [[isTall ? -11 : -17, 2.5], [isTall ? 11 : 17, 2.5], [L.chapel[0] + 6, L.chapel[1] + 15]].map(([x, z]) => {
    const light = new THREE.PointLight(0xff7a1e, 40, 30, 1.5);
    light.position.set(x, heightAt(x, z) + 2.6, z);
    scene.add(light);
    return light;
  });

  // ---------------------------------------------------------------------------------------------- the equalizer of tombstones
  const levelList = new THREE.InstancedBufferAttribute(new Float32Array(STONES), 1);
  const sunkList = new THREE.InstancedBufferAttribute(new Float32Array(STONES), 1);
  const beatUniform = {value: 0};
  const eqShape = buildSlab("round", L.stoneWide, STONE_HIGH, 0.26);
  eqShape.setAttribute("aLevel", levelList);
  eqShape.setAttribute("aSunk", sunkList);
  const eqMaterial = stoneMaterial({crack: 0.9, much: 0.55, vertexHead: "attribute float aLevel, aSunk; varying float vLevel, vSunk;", vertex: "vLevel = aLevel; vSunk = aSunk;",
    uniforms: {beatGlow: beatUniform}, head: "varying float vLevel, vSunk; uniform float beatGlow;",
    glow: `
      float high = vObj.y - vSunk;
      float onFace = smoothstep(0.6, 0.9, vObjNormal.z);
      float lit = step(high, vLevel);
      vec3 tone = mix(vec3(0.04, 0.95, 0.3), vec3(0.35, 1.0, 0.75), smoothstep(1.2, 3.0, high));
      tone = mix(tone, vec3(1.0, 1.0, 0.78), smoothstep(3.0, 4.6, high));
      float cell = floor(high / 0.42), inside = fract(high / 0.42);
      vec2 p = vec2(vObj.x / ${(L.stoneWide * 0.33).toFixed(3)}, inside * 2.0 - 1.0);
      float bar = smoothstep(1.05, 0.9, abs(p.x)) * smoothstep(0.76, 0.6, abs(p.y));
      float one = nHash(vec3(cell, floor(vOne * 91.0), 1.0)), two = nHash(vec3(cell, floor(vOne * 91.0), 2.0));
      float rune = min(abs(p.x - (one - 0.5) * 0.7), abs(p.y - (p.x * (two > 0.5 ? 0.8 : -0.8) + (one - 0.5) * 0.5)) * 0.7);
      rune = min(rune, abs(p.y + p.x * (one > 0.5 ? 1.0 : -0.6) - (two - 0.5)) * 0.7 + step(0.75, two));
      float glyph = smoothstep(0.26, 0.1, rune) * bar;
      totalEmissiveRadiance += tone * onFace * (lit * (bar * 0.07 + glyph * 0.72) * (0.85 + beatGlow * 0.4) + (1.0 - lit) * glyph * 0.035) * step(0.12, high);
      totalEmissiveRadiance += tone * smoothstep(0.1, 0.0, abs(high - vLevel - 0.16)) * 0.9;
      totalEmissiveRadiance += tone * line * lit * 0.6 * step(0.0, high);
      diffuseColor.rgb *= 1.0 - bar * onFace * 0.65;`});
  const eqStones = new THREE.InstancedMesh(eqShape, eqMaterial, STONES);
  eqStones.castShadow = true;
  eqStones.receiveShadow = true;
  eqStones.frustumCulled = false;
  const eqSpots = Array.from({length: STONES}, (_, number) => {
    const x = mix(-L.eqHalf, L.eqHalf, number / (STONES - 1));
    return {x, z: eqZ(x), turn: -x / L.eqHalf * 0.22, lean: (random() - 0.5) * 0.06, share: 0.03 + (number / (STONES - 1)) * 0.85};
  });
  // each band is shown against how loud it gets in this song, so every stone moves
  const bandTop = eqSpots.map(({share}) => {
    const list = [];
    for (let t = 0; t < song.seconds; t += 0.2) list.push(song.bandAt(t, share));
    return Math.max(0.2, list.sort((one, two) => one - two)[Math.floor(list.length * 0.96)]);
  });
  const ribTop = Array.from({length: RIBS}, (_, number) => {
    const list = [];
    for (let t = 0; t < song.seconds; t += 0.2) list.push(song.bandAt(t, 0.08 + (number / (RIBS - 1)) * 0.82));
    return Math.max(0.2, list.sort((one, two) => one - two)[Math.floor(list.length * 0.96)]);
  });
  const readLevel = (t, share, top, fall = 0.17, back = 5) => {
    let level = 0;
    for (let step = 0; step < back; step += 1) level = Math.max(level, song.bandAt(Math.max(0, t - step / 30), share) * (1 - step * fall));
    return clamp(level / top) ** 1.6;
  };
  const kerbParts = eqSpots.map(({x, z, turn}) => dent(new THREE.BoxGeometry(L.eqHalf * 2 / (STONES - 1) * 1.04, 0.5, 0.8, 4, 2, 3).rotateY(turn).translate(x, heightAt(x, z) + 0.06, z), 0.03, 6));
  const kerb = new THREE.Mesh(join(kerbParts), stoneMaterial());
  kerb.receiveShadow = true;
  const eqGlows = buildGlows(STONES);
  const eqLights = [-0.62, 0, 0.62].map((place) => {
    const light = new THREE.PointLight(0x35ff8a, 0, 20, 1.3);
    light.position.set(place * L.eqHalf, 2, eqZ(place * L.eqHalf) + 2);
    scene.add(light);
    return light;
  });
  scene.add(eqStones, kerb, eqGlows);
  const stonePlace = new THREE.Object3D();

  // ---------------------------------------------------------------------------------------------- the titan's ribs, the second equalizer
  const boneMaterials = buildBoneMaterials();
  const titan = new THREE.Group();
  const ribUniforms = {levelList: {value: new Array(RIBS).fill(0)}, beatGlow: beatUniform};
  const ribParts = [];
  const paintRib = (geometry, rib, readUp) => {
    const spots = geometry.attributes.position;
    const up = new Float32Array(spots.count);
    for (let index = 0; index < spots.count; index += 1) up[index] = readUp(spots.getY(index));
    geometry.setAttribute("aUp", new THREE.BufferAttribute(up, 1));
    geometry.setAttribute("aRib", new THREE.BufferAttribute(new Float32Array(spots.count).fill(rib), 1));
    return geometry;
  };
  const spineList = [];
  for (let rib = 0; rib < RIBS; rib += 1) {
    const share = rib / (RIBS - 1);
    const x = (share - 0.5) * 25;
    const high = 4.6 + Math.sin(share * Math.PI * 0.82 + 0.3) * 5;
    spineList.push([x, high, -0.6]);
    for (const [half, reach] of [[1, 1], [-1, 0.86]]) {
      ribParts.push(paintRib(tube([[x, high, -0.5], [x - 0.25, high * 0.95, half * 2.6 * reach], [x - 0.55, high * 0.62, half * 4.3 * reach], [x - 0.7, high * 0.28, half * 3.9 * reach], [x - 0.6, -0.4, half * 2.6 * reach]],
                                  (s) => mix(0.5, 0.16, s) * (1 + 0.12 * Math.sin(s * 31 + rib)), 12, 40), rib, (y) => y / high));
    }
    for (const part of [new THREE.CylinderGeometry(0.62, 0.7, 1.3, 14, 3).rotateZ(Math.PI / 2).translate(x, high, -0.6), tube([[x, high + 0.3, -0.6], [x + 0.5, high + 2.1, -1]], (s) => 0.35 * (1 - s) + 0.04, 8, 6)]) ribParts.push(paintRib(part, rib, () => 2));
  }
  ribParts.push(paintRib(tube(spineList, () => 0.42, 10, 60), 0, () => 2));
  const ribShape = new THREE.BufferGeometry();
  {
    const list = ribParts.map((part) => part.toNonIndexed());
    for (const [name, size] of [["position", 3], ["normal", 3], ["aUp", 1], ["aRib", 1]]) {
      const data = new Float32Array(list.reduce((sum, part) => sum + part.attributes[name].array.length, 0));
      let at = 0;
      for (const part of list) { data.set(part.attributes[name].array, at); at += part.attributes[name].array.length; }
      ribShape.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    dent(ribShape, 0.05, 2.4);
  }
  const ribMaterial = roughen(new THREE.MeshStandardMaterial({color: 0x9c9474, roughness: 0.7}), {freq: 2.1, bump: 0.05, crack: 0.8, stain: 0x46371c, much: 0.8, moss: 0x2c481c, uniforms: ribUniforms,
    vertexHead: "attribute float aUp, aRib; varying float vUp; flat varying float vRib;", vertex: "vUp = aUp; vRib = aRib;",
    head: `uniform float levelList[${RIBS}]; uniform float beatGlow; varying float vUp; flat varying float vRib;`,
    glow: `
      float level = levelList[int(vRib + 0.5)];
      float steps = vUp * 14.0;
      float lit = step(vUp, level) * step(vUp, 1.2);
      float slot = smoothstep(0.06, 0.16, fract(steps)) * smoothstep(0.96, 0.84, fract(steps));
      vec3 tone = mix(vec3(0.03, 0.9, 0.28), vec3(0.4, 1.0, 0.72), smoothstep(0.25, 0.6, vUp));
      tone = mix(tone, vec3(1.0, 1.0, 0.75), smoothstep(0.62, 0.95, vUp));
      float strip = smoothstep(0.45, 0.85, abs(normalize(vObjNormal).z) + (fine - 0.5) * 0.5);
      totalEmissiveRadiance += tone * lit * (slot * (strip * 0.85 + 0.05) + line * 0.9) * (0.85 + beatGlow * 0.4);
      diffuseColor.rgb *= 1.0 - lit * slot * strip * 0.6;`});
  const ribMesh = new THREE.Mesh(ribShape, ribMaterial);
  ribMesh.castShadow = true;
  ribMesh.receiveShadow = true;
  titan.add(ribMesh);
  const titanMats = buildBoneMaterials({fine: 4});
  titanMats.bone.color.set(0xb8b49a);
  const titanSkull = buildSkeletons(1, {materials: titanMats, isFine: true});
  titanSkull.set(0, {x: 0, y: 0, z: 0, yaw: 0}, Object.assign(buildPose("stand", 0, 0.2, {number: 0, share: 0.5, power: 0}), {nod: -0.2, look: 0, cock: 0, bow: 0, roll: 0, jaw: 0.45}), 0.28);
  titanSkull.finish();
  for (const [name, mesh] of Object.entries(titanSkull.meshes)) mesh.visible = name === "skull" || name === "jaw" || name === "eyes";
  const skullHolder = new THREE.Group();
  const skullInner = new THREE.Group();
  const skullMatrix = new THREE.Matrix4();
  titanSkull.meshes.skull.getMatrixAt(0, skullMatrix);
  const skullMiddle = new THREE.Vector3(0, 0.07, 0.02).applyMatrix4(skullMatrix);
  titanSkull.position.copy(skullMiddle).negate();
  skullInner.add(titanSkull);
  skullHolder.add(skullInner);
  skullHolder.scale.setScalar(17);
  skullHolder.position.set(15.8, 2.4, 1.4);
  skullHolder.rotation.set(-0.12, -0.42, 0.14);
  if (isTall) skullHolder.visible = false;
  titan.add(skullHolder);
  titan.position.set(ribsAt.x, heightAt(ribsAt.x, ribsAt.z), ribsAt.z);
  titan.rotation.y = ribsAt.turn;
  titan.scale.setScalar(ribsAt.size);
  scene.add(titan);

  // ---------------------------------------------------------------------------------------------- the dead
  const burstList = [];
  const addBurst = (t, x, z, size) => burstList.push({t, x, y: heightAt(x, z), z, size});

  const heroes = buildSkeletons(HERO_SPOTS.length, {materials: boneMaterials, isFine: true, dress: (number) => (
    {tabard: number % 3 !== 1, skirt: number % 3 !== 2, helmet: number % 5 === 2, armour: number % 4 === 1, cloth: CLOTHS[number % CLOTHS.length], shade: 0.85 + (number % 3) * 0.12})});
  const heroList = heroSpots.map(([x, z], number) => {
    // the first four come out one after the other at the words of the first verse
    const appear = findBeat(wake + 0.3 + (number < 4 ? number * 3.5 : 14 + (number - 4) * 2.3));
    addBurst(appear, x, z, 0.95);
    return {x, z, y: heightAt(x, z), appear, own: (number * 0.618 + 0.11) % 1, yaw: -x * 0.03 + (random() - 0.5) * 0.7};
  });

  const armyList = [];
  for (let row = 0; armyList.length < ARMY && row < 24; row += 1) for (let column = -15; column <= 15 && armyList.length < ARMY; column += 1) {
    const x = column * 3.15 + (random() - 0.5) * 1.8 + (row % 2) * 1.5;
    const z = -8.5 - row * 3 + (random() - 0.5) * 1.6;
    if (Math.abs(x) > 24 + row * 2.2 || Math.hypot(x - L.chapel[0], z - L.chapel[1]) < 17 || Math.hypot(x - L.king[0], z - L.king[1]) < 9) continue;
    if (Math.hypot((x - ribsAt.x) * 0.9, z - ribsAt.z) < 13 * ribsAt.size) continue;
    armyList.push({x, z, own: random(), yaw: -x * 0.012 + (random() - 0.5) * 0.45, size: 1.4 + random() * 0.3, turn: random()});
  }
  const earlySpan = Math.max(4, (loudList[0]?.from ?? song.seconds * 0.4) - wake - 4);
  const ranked = armyList.map((one, number) => [number / armyList.length * 0.7 + random() * 0.3, one]).sort((one, two) => one[0] - two[0]);
  ranked.forEach(([, one], place) => {
    one.appear = findBeat(wake + 1.5 + earlySpan * Math.sqrt((place + 0.5) / armyList.length));
    addBurst(one.appear, one.x, one.z - 15, 0.9);
  });
  const army = buildSkeletons(armyList.length, {materials: boneMaterials, dress: (number) => {
    const own = armyList[number];
    return {tabard: own.turn < 0.5, skirt: own.turn > 0.25 && own.turn < 0.8, helmet: own.own > 0.82, armour: own.own < 0.17, cloth: CLOTHS[number % CLOTHS.length], size: own.size, shade: 1.05 + own.turn * 0.4};
  }});

  const runners = buildSkeletons(RUNNERS, {materials: boneMaterials, dress: (number) => (
    {tabard: number % 2 === 0, skirt: number % 3 === 0, helmet: number % 7 === 3, armour: number % 6 === 1, cloth: CLOTHS[number % CLOTHS.length], size: 1.15 + (number % 5) * 0.06})});
  const runnerList = Array.from({length: RUNNERS}, (_, number) => ({back: (number / RUNNERS) * 40 + random() * 3, side: (random() - 0.5) * 8, own: random()}));
  const horseEyes = new THREE.MeshBasicMaterial({fog: false});
  const horses = buildHorses(HORSES, boneMaterials.bone, horseEyes);
  const riders = buildSkeletons(HORSES, {materials: boneMaterials, dress: (number) => ({tabard: true, helmet: number % 2 === 0, armour: number % 3 !== 2, cloth: CLOTHS[(number + 2) % CLOTHS.length], size: 1.2})});
  const horseList = Array.from({length: HORSES}, (_, number) => ({back: number * 2.5 + random() * 1.5 - 1, side: (number % 2 ? 1 : -1) * (1.2 + random() * 2.8), own: random()}));
  scene.add(heroes, army, runners, horses, riders);
  const rideList = loudList.filter((span) => span.event === "ride");
  const rideAngle = (t, span) => -1.1 + ((t - span.from) * RIDE_SPEED) / TRACK.radius;
  const onTrack = (angle, out, into) => {
    const radius = TRACK.radius + out;
    const [x, z] = [TRACK.x + Math.sin(angle) * radius, TRACK.z + Math.cos(angle) * radius];
    return into.set(x, heightAt(x, z), z);
  };
  const spot = new THREE.Vector3();
  for (const span of rideList) {
    pulseList.forEach(({t}, number) => {
      if (t < span.from || t > span.to - 0.5) return;
      onTrack(rideAngle(t, span) + 0.3 + random() * 0.12, (number % 2 ? 1 : -1) * (3.5 + random() * 2.5), spot);
      addBurst(t, spot.x, spot.z, 1.5);
    });
  }

  // ---------------------------------------------------------------------------------------------- the king
  const kingSpans = loudList.filter((span) => span.event === "giant" || span.event === "finale");
  const kingMats = buildBoneMaterials({fine: 5});
  kingMats.bone.color.setRGB(1.25, 1.3, 1.1);
  kingMats.bone.emissive.set(0x0b1a10);
  const king = buildSkeletons(1, {materials: kingMats, isFine: true, shadows: true, dress: () => ({tabard: false, skirt: true, armour: true, cloth: 0x23493a, size: KING_SIZE, skullSize: 1.42})});
  const crown = buildCrownOfKing(kingMats.metal);
  const cape = buildCape(kingMats.cloth);
  const bell = buildBell(kingMats.metal);
  const kingLight = new THREE.PointLight(0xff7a20, 0, 40, 1.4);
  const kingFill = new THREE.PointLight(0xbfffd8, 0, 95, 1.1);
  const onBone = [crown, cape];
  for (const part of onBone) part.matrixAutoUpdate = false;
  bell.scale.setScalar(KING_SIZE * 0.9);
  scene.add(king, crown, cape, bell, kingLight, kingFill);
  const slamList = song.pickHits([...song.kicks, ...song.snares].sort((one, two) => one.t - two.t), 1.6, 0.35).map(({t}) => findBeat(t))
    .filter((t, number, list) => list.indexOf(t) === number && kingSpans.some((span) => t > span.from + 4 && t < span.to - 1));
  for (const span of kingSpans) for (let step = 0; step < 11; step += 1) {
    addBurst(span.from - 0.6 + step * 0.34, L.king[0] + (random() - 0.5) * 17, L.king[1] + 4 + (random() - 0.5) * 8, 2.6 + random() * 1.8);
  }
  for (const t of slamList) addBurst(t, L.king[0] + KING_SIZE * 0.42 + (random() - 0.5) * 3, L.king[1] + 10, 3.2);
  burstList.sort((one, two) => one.t - two.t);
  const earth = roughen(new THREE.MeshStandardMaterial({color: 0x2b2a1e, roughness: 0.95}), {freq: 3, bump: 0.07, crack: 0.3, much: 0.6});
  const bursts = buildBursts(burstList, random, earth);
  scene.add(bursts);

  // ---------------------------------------------------------------------------------------------- the dragon and its fire
  const dragonMats = buildBoneMaterials({fine: 0.2});
  dragonMats.bone.color.set(0xb3a276);
  dragonMats.bone.emissive.set(0x071209);
  const dragon = buildDragon(dragonMats.bone, dragonMats.cloth);
  const dragonLight = new THREE.PointLight(0x55ff9a, 0, 90, 1.2);
  scene.add(dragon, dragonLight);
  const dragonSpans = loudList.filter((span) => span.event === "dragon" || span.event === "finale");
  const dragonPath = (t, into) => {
    const turn = t * 0.62;
    return into.set(Math.sin(turn) * (isTall ? 15 : 30), 24 + Math.sin(turn * 2 + 1) * 6 + Math.sin(turn * 0.7) * 2, -44 + Math.cos(turn) * 24);
  };
  const breathList = [];
  const fireList = [];
  const mouth = new THREE.Vector3();
  const way = new THREE.Vector3();
  for (const span of dragonSpans) {
    const beats = pulseList.filter(({t}) => t > span.from + 2 && t < span.to - 1.5);
    for (let number = 4; number < beats.length; number += 12) {
      const from = beats[number].t;
      breathList.push({from, to: from + 1.5});
      for (let step = 0; step < 34; step += 1) {
        const t = from + step * 0.044;
        dragonPath(t, mouth);
        dragonPath(t + 0.1, way).sub(mouth).normalize();
        const speed = 34;
        mouth.addScaledVector(way, 4.4);
        fireList.push({t, x: mouth.x, y: mouth.y - 0.6, z: mouth.z, size: 2.2 + random() * 1.8, life: 0.75, seed: random(), move: [way.x * speed, (way.y - 0.55) * speed, way.z * speed]});
      }
    }
  }
  const breath = buildFireballs(fireList, {most: 80, heat: [[0.01, 0.22, 0.1], [0.07, 0.68, 0.3], [0.5, 1.05, 0.7]], clear: 16, mist: [0.03, 0.12, 0.08]});
  scene.add(breath);

  // ---------------------------------------------------------------------------------------------- lightning, sparks, rings
  const boltList = [];
  for (const span of loudList) {
    pulseList.filter(({t}) => t >= span.from - 0.05 && t < span.to - 0.4).forEach(({t}, number) => {
      if (number % 8 !== 0 && !(number < 4 && number % 2 === 0)) return;
      const x = (random() - 0.35) * (isTall ? 70 : 170);
      const group = buildLightning(new THREE.Vector3(x, 150, -250), new THREE.Vector3(x + 40 - random() * 80, 4, -240), random);
      scene.add(group);
      boltList.push({t, group});
    });
  }
  const ringEvents = [];
  pulseList.forEach(({t, s}, number) => {
    const loud = findLoud(t);
    if (loud && number % 2 === 0) ringEvents.push({t, x: 0, z: -24, speed: 36, power: 0.55 + s * 0.5, life: 1.5});
    else if (!loud && t > wake && number % 8 === 0) ringEvents.push({t, x: number % 16 ? -8 : 9, z: -12, speed: 15, power: 0.35 + s * 0.3, life: 2.2});
  });
  const sparkEvents = [];
  for (const t of slamList) for (const [colour, count, speed] of [["#8dffc0", 260, 26], ["#ffa04a", 160, 19]]) sparkEvents.push({t, x: L.king[0] + KING_SIZE * 0.42, y: heightAt(...L.king) + 1, z: L.king[1] + 10, colour, count, speed, life: 1.3, size: 1.5, lift: 1.3});
  for (const span of loudList) for (const {t, s} of pulseList) {
    if (t < span.from || t > span.to) continue;
    for (const x of [isTall ? -11 : -17, isTall ? 11 : 17]) sparkEvents.push({t, x, y: heightAt(x, 2.5) + 2, z: 2.5, colour: "#ff9a30", count: Math.round(14 + s * 20), speed: 6, life: 1.1, size: 0.4, lift: 2});
  }
  const sparks = buildSparks(sparkEvents, random, {drag: 1.4, fall: 7});
  scene.add(sparks);
  // embers and motes that drift the whole time
  const motes = buildGlows(70);
  const moteList = Array.from({length: 70}, () => ({x: (random() - 0.5) * 80, y: random() * 14, z: 22 - random() * 80, own: random()}));
  scene.add(motes);

  // ---------------------------------------------------------------------------------------------- the guests
  const ravens = buildFlyers(26);
  const bats = buildFlyers(46, {isBat: true});
  const wisps = buildGlows(48);
  const lantern = buildLantern(random);
  const guitarist = buildSkeletons(1, {materials: boneMaterials, isFine: true, dress: () => ({tabard: true, cloth: 0x4a2a24, size: 1.3})});
  const guitar = buildGuitar(boneMaterials.metal);
  const tomb = new THREE.Mesh(join([new THREE.BoxGeometry(2.2, 0.85, 1.1, 8, 4, 5).translate(0, 0.42, 0), new THREE.BoxGeometry(2.45, 0.16, 1.3, 10, 2, 6).translate(0, 0.9, 0)]), stoneMaterial());
  const guitarAt = isTall ? [-3.6, 10.5] : [-10, 10];
  const guitarY = heightAt(...guitarAt);
  tomb.position.set(guitarAt[0], guitarY - 0.05, guitarAt[1]);
  tomb.castShadow = true;
  tomb.receiveShadow = true;
  const strum = new THREE.PointLight(0x8affc0, 0, 9, 1.4);
  strum.position.set(guitarAt[0] + 1, guitarY + 2.6, guitarAt[1] + 2.2);
  scene.add(ravens, bats, wisps, lantern, guitarist, guitar, tomb, strum);

  // ---------------------------------------------------------------------------------------------- the views
  const startList = [0, ...pulseList.filter((_, number) => number && number % SHOT_BEATS === 0).map((pulse) => pulse.t)];
  const edges = [wake, build.from, ...loudList.flatMap(({from, to}) => [from, to])].filter((t) => t < song.seconds - 2);
  const quarter = (build.to - build.from) / 4;
  const buildCuts = build.from < 1e5 ? [1, 2, 3].map((part) => findBeat(build.from + quarter * part)) : [];
  const cutList = [...startList.filter((t) => !edges.some((edge) => Math.abs(edge - t) < 1.6) && !(t > build.from && t < build.to)), ...edges, ...buildCuts].sort((one, two) => one - two)
    .filter((t, number, list) => !number || t - list[number - 1] > 1.2);
  const bags = {
    intro: ["moon", "eq", "path", "moonlow"],
    verse: ["burst", "eq", "burst", "ribs", "hero", "wide", "burst", "face", "eq", "field", "name", "high"],
    break: ["face", "guitar", "eq", "lantern", "hands", "ribs", "name", "moonlow"],
    giant: ["kingWide", "front", "kingLow", "eq", "kingSide", "army", "kingFace", "kingWide", "ribs"],
    ride: ["rideAhead", "rideSide", "rideRider", "rideBehind", "rideHigh", "rideAhead", "rideSide", "rideRider"],
    dragon: ["dragonWide", "front", "dragonChase", "eq", "dragonHead", "army", "dragonWide", "ribs"],
    finale: ["kingWide", "dragonChase", "kingLow", "army", "finaleHigh", "front", "kingFace", "dragonWide"],
    outro: ["moon", "wide"],
  };
  const counts = {};
  const shotList = cutList.map((t) => {
    const loud = loudList.find((span) => t >= span.from - 0.05 && t < span.to - 0.3);
    let section = loud ? loud.event : t < wake - 0.05 ? "intro" : t >= build.from - 0.05 && t < build.to - 0.3 ? "build" : loudList.length && t >= loudList.at(-1).to - 0.3 ? "outro"
      : loudList.length && t > loudList[0].from ? "break" : "verse";
    counts[section] = (counts[section] ?? -1) + 1;
    const name = section === "build" ? ["crawl", "walk", "run", "rise"][Math.min(3, Math.floor((t - build.from + 0.4) / quarter))] : bags[section][counts[section] % bags[section].length];
    return {t, name, section, side: random() < 0.5 ? -1 : 1, number: counts[section], loud};
  });
  const calmGuests = {moon: "ravens", path: "lantern", moonlow: "bats", eq: "wisps", ribs: "ravens", wide: "bats", high: "ravens", field: "wisps", lantern: "lantern", guitar: "guitar", name: "wisps", hero: "lantern", face: "none", hands: "wisps", burst: "none"};
  for (const shot of shotList) {
    shot.guest = shot.loud || shot.section === "build" ? "none" : calmGuests[shot.name] ?? "none";
    if (shot.name === "eq" && shot.section !== "intro" && random() < 0.5) shot.guest = "none";
    if (shot.name === "burst") {                                     // the hero whose grave opens in this view
      const near = heroList.reduce((best, hero) => (Math.abs(hero.appear - shot.t - 0.6) < Math.abs(best.appear - shot.t - 0.6) ? hero : best), heroList[0]);
      if (Math.abs(near.appear - shot.t - 0.6) < 2) shot.hero = near;
      else shot.hero = heroList.filter((hero) => hero.appear < shot.t - CLIMB_S)[shot.number % 3] ?? heroList[0];
    }
    if (["hero", "face", "hands"].includes(shot.name)) {
      const out = heroList.filter((hero) => hero.appear < shot.t - CLIMB_S);
      shot.hero = out[(shot.number * 3 + 1) % Math.max(1, out.length)] ?? heroList[0];
    }
  }
  const shotAt = (t) => shotList.findLast((shot) => shot.t <= t) ?? shotList[0];

  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const [kingX, kingZ] = L.king;
  const kingY = heightAt(kingX, kingZ);
  const set = (ex, ey, ez, lx, ly, lz) => { eye.set(ex, ey, ez); look.set(lx, ly, lz); };
  const VIEWS = {
    moon: (s, side) => (isTall ? set(2 - s * 0.5, 9 - s * 0.55, 46 - s * 1.2, 0, 12, -40) : set(side * (7 - s), 12 - s * 1.1, 40 - s * 1.6, 0, 9.5, -40)),
    wide: (s, side) => (isTall ? set(side * (4 - s), 6.5 + s * 0.3, 35 - s * 0.8, 0, 9.5, -30) : set(side * (10 - s * 1.7), 6 + s * 0.25, 27 - s * 0.8, -side * 2, 8.5, -38)),
    eq: (s, side) => (isTall ? set(side * (3.5 - s), 3 + s * 0.2, 24 - s * 0.7, 0, 5.2, -6) : set(side * (-9 + s * 3), 2 + s * 0.35, 15.5 - s * 0.6, side * (-1 + s * 0.4), 3.4, -6)),
    moonlow: (s, side) => (isTall ? set(side * (2 - s * 0.4), 1.2, 25, 0, 12 + s * 0.6, -40) : set(side * (8 - s * 1.2), 1, 15 - s * 0.5, 0, 9 + s * 0.8, -50)),
    path: (s, side) => (isTall ? set(side * 2, 4.5, 40 - s * 3.2, L.chapel[0] * 0.45, 13, -80) : set(side * (5 - s), 3.6, 31 - s * 3.6, L.chapel[0] * 0.6, 12, -80)),
    high: (s, side) => set(side * (25 - s * 2.6), 27 - s * 1.2, 24, -side * 3, 1, -28),
    ribs: (s, side) => {
      if (isTall) set(ribsAt.x + side * (5 - s), 5 + s * 0.3, ribsAt.z + 29 - s, ribsAt.x, 7, ribsAt.z);
      else set(ribsAt.x + 14 - s * 2.2 * side, 4.2 + s * 0.3, ribsAt.z + 24 - s, ribsAt.x + 3, 5, ribsAt.z);
    },
    field: (s, side) => (isTall ? set(side * 9, 7, -1 - s * 1.2, -side * 4, 4, -36) : set(side * (30 - s * 2.5), 5.5, -3 - s, -side * 6, 3, -34)),
    name: (s, side) => (isTall ? set(L.name[0] - 1.8 + s * 0.3, 2.7, L.name[1] + 8.8 - s * 0.5, L.name[0] - 0.5, 2.9, L.name[1] - 4)
      : set(L.name[0] - 4.4 + s * 0.6, 2.3 + s * 0.12, L.name[1] + 5.6 - s * 0.35, L.name[0] - 2, 2.2, L.name[1] - 4)),
    guitar: (s, side) => (isTall ? set(guitarAt[0] + 3.2 - s * 0.6, guitarY + 2.4, guitarAt[1] + 8.4 - s * 0.4, guitarAt[0] + 0.2, guitarY + 2.6, guitarAt[1])
      : set(guitarAt[0] + 3.6 - s * 0.9, guitarY + 1.9 + s * 0.15, guitarAt[1] + 5.6 - s * 0.4, guitarAt[0] + 1.1, guitarY + 2.05, guitarAt[1])),
    lantern: (s, side) => set(side * (7 - s * 1.3), 2.7, 20, side * 1, 3, -6),
    hero: (s, side, shot) => {
      const {x, y, z} = shot.hero;
      const far = isTall ? 6 : 4.4;
      const turn = side * (0.75 - s * 0.14);
      set(x + Math.sin(turn) * far, y + 1.5 + s * 0.08, z + Math.cos(turn) * far, x - (isTall ? 0 : side * 0.7), y + 1.45, z);
    },
    burst: (s, side, shot) => {
      const {x, y, z} = shot.hero;
      const far = isTall ? 6.4 : 5;
      set(x + side * (2.6 - s * 0.25), y + 1.25 + s * 0.12, z + far - s * 0.3, x, y + (isTall ? 1.5 : 1.15), z);
    },
    face: (s, side, shot) => {
      const {x, y, z} = shot.hero;
      const turn = shot.hero.yaw + side * (0.5 - s * 0.14);
      const far = (isTall ? 2.3 : 1.75) - s * 0.1;
      set(x + Math.sin(turn) * far, y + 1.72, z + Math.cos(turn) * far, x, y + 1.68, z);
    },
    hands: (s, side, shot) => {
      const {x, y, z} = shot.hero;
      const turn = shot.hero.yaw + side * 0.55;
      set(x + Math.sin(turn) * (3.2 - s * 0.2), y + 1.6, z + Math.cos(turn) * (3.2 - s * 0.2), x, y + 1.4, z);
    },
    crawl: (s, side) => (isTall ? set(side * 2, 1.9, -8.5 - s * 0.5, 0, 3, -27) : set(side * (6 - s), 1.7, -9 - s * 0.6, 0, 2, -27)),
    walk: (s, side) => (isTall ? set(side * -3, 4, -6.5 - s * 0.5, 0, 3.4, -28) : set(side * (-11 + s), 3.4, -7 - s * 0.6, 0, 2.4, -28)),
    run: (s, side) => (isTall ? set(side * 3, 3, 7 - s, 0, 4.5, -30) : set(side * (10 - s * 2), 2.4, 5 - s, 0, 3.2, -28)),
    rise: (s, side) => (isTall ? set(0, 4 + s * 2.6, 17 + s * 3, 0, 7, -35) : set(side * 4, 3 + s * 3.2, 10 + s * 4, 0, 6, -40)),
    front: (s, side) => (isTall ? set(side * (2.5 - s * 0.7), 2.3, 23 - s * 0.8, 0, 6, -20) : set(side * (7 - s * 2), 1.9 + s * 0.2, 17.5 - s * 0.7, 0, 4.2, -20)),
    army: (s, side) => (isTall ? set(side * (4 - s), 9 + s * 0.4, 5 - s, 0, 7, -40) : set(side * (14 - s * 3), 7 + s * 0.3, 2 - s * 1.2, -side * 3, 5, -42)),
    finaleHigh: (s, side) => (isTall ? set(side * (6 - s), 26, 38 - s, 0, 14, -50) : set(side * (30 - s * 4), 24, 30, 0, 11, -50)),
    kingWide: (s, side) => (isTall ? set(kingX * 0.5 + side * (4 - s), 5, 46 - s * 1.5, kingX * 0.8, 29, kingZ) : set(side * (11 - s * 2), 4.4, 31 - s * 1.6, kingX * 0.5, 28, kingZ)),
    kingLow: (s, side) => (isTall ? set(kingX - side * 9, 2.4, kingZ + 86 - s * 2.5, kingX + 1, 33, kingZ) : set(kingX * 0.2 - side * (10 - s * 2), 2.2, kingZ + 72 - s * 2.5, kingX, 33, kingZ)),
    kingSide: (s, side) => (isTall ? set(kingX + side * 36, 30 - s, kingZ + 80 - s * 2, kingX, 33, kingZ) : set(kingX + side * (54 - s * 3), 32 - s * 1.5, kingZ + 52, kingX, 34, kingZ)),
    kingFace: (s, side) => (isTall ? set(kingX + side * (10 - s), kingY + 36 + s, kingZ + 50 - s * 2.4, kingX, kingY + 40, kingZ) : set(kingX + side * (18 - s * 2), kingY + 36 + s, kingZ + 40 - s * 2.4, kingX, kingY + 41, kingZ)),
    rideAhead: (s, side, shot, t) => {
      const lead = rideAngle(t, shot.loud);
      onTrack(lead + (isTall ? 0.24 : 0.19), side * 1.5, eye).y += isTall ? 4 : 2.7;
      onTrack(lead - 0.15, 0, look).y += isTall ? 2.4 : 1.8;
    },
    rideSide: (s, side, shot, t) => {
      const lead = rideAngle(t, shot.loud);
      onTrack(lead - 0.05 + (side > 0 ? 0.03 : -0.08), isTall ? 7.2 : 7, eye).y += isTall ? 3.6 : 2.6;
      onTrack(lead - 0.13 + (side > 0 ? 0 : 0.04), -3, look).y += isTall ? 3 : 2.6;
    },
    rideRider: (s, side, shot, t) => {
      const horse = horseList[0];
      const angle = rideAngle(t, shot.loud) - horse.back / TRACK.radius;
      onTrack(angle + (isTall ? 0.11 : 0.09) - s * 0.006, horse.side + side * (isTall ? 3.4 : 4.2), eye).y += 2.6 + s * 0.15;
      onTrack(angle - 0.015, horse.side, look).y += 2.5;
    },
    rideBehind: (s, side, shot, t) => {
      const lead = rideAngle(t, shot.loud);
      onTrack(lead - (isTall ? 0.98 : 0.93) + s * 0.012, side * 2, eye).y += 7.5 - s * 0.5;
      onTrack(lead - 0.28, 0, look).y += 2.5;
    },
    rideHigh: (s, side, shot, t) => {
      const lead = rideAngle(t, shot.loud);
      onTrack(lead + 0.12, 22, eye).y += isTall ? 31 : 20;
      onTrack(lead - 0.33, -4, look).y += 1;
    },
    dragonWide: (s, side) => (isTall ? set(side * 3, 3.5, 40 - s, 0, 20, -44) : set(side * (12 - s * 2), 3, 30 - s, 0, 17, -44)),
    dragonChase: (s, side, shot, t) => {          // from above and beside, the army under its wings
      dragonPath(t - 0.55, look);
      eye.set(look.x * 0.45 + side * (16 - s * 2), look.y + 15 - s, look.z + (isTall ? 58 : 44));
      look.y -= 4;
    },
    dragonHead: (s, side, shot, t) => {            // from below, as it comes over
      dragonPath(t - 0.3, look);
      eye.set(look.x + side * (14 - s * 3), 13 + s, look.z + (isTall ? 52 : 42) - s);
    },
  };

  // while the king stands, the views from the near ground look up far enough to hold him whole
  const lowViews = {...VIEWS};
  Object.assign(VIEWS, {
    front: (s, side, shot, t) => {
      if (!kingSpans.includes(shot.loud)) return lowViews.front(s, side, shot, t);
      return isTall ? set(side * (3 - s * 0.7), 3, 40 - s, kingX * 0.6, 25, kingZ) : set(side * (8 - s * 2), 2.6 + s * 0.2, 27 - s * 0.8, kingX * 0.35, 25, kingZ);
    },
    eq: (s, side, shot, t) => {
      if (!kingSpans.includes(shot.loud)) return lowViews.eq(s, side, shot, t);
      return isTall ? set(side * (4 - s), 3, 38 - s, 2, 25, kingZ) : set(side * (-18 + s * 4), 3 + s * 0.3, 24 - s * 0.8, side * 3, 23, kingZ);
    },
    dragonChase: (s, side, shot, t) => {
      if (!kingSpans.includes(shot.loud)) return lowViews.dragonChase(s, side, shot, t);
      return isTall ? set(side * (10 - s * 2), 30 - s, 46, kingX * 0.6, 27, kingZ) : set(side * (30 - s * 3), 31 - s, 34, kingX * 0.3, 27, kingZ);
    },
    army: (s, side, shot, t) => {
      if (!kingSpans.includes(shot.loud)) return lowViews.army(s, side, shot, t);
      return isTall ? set(side * (6 - s), 20, 36 - s, kingX * 0.7, 22, kingZ) : set(side * (30 - s * 4), 17 - s * 0.5, 16, kingX * 0.3, 21, kingZ);
    },
  });

  const poseBeat = {number: 0, share: 0, power: 0};
  const readBeat = (beat) => Object.assign(poseBeat, beat, {power: clamp(0.35 + beat.power * 0.75)});

  function moveHeroes(t, beat, shot) {
    heroList.forEach((hero, number) => {
      if (t < hero.appear || (shot.name === "guitar" && Math.hypot(hero.x - guitarAt[0], hero.z - guitarAt[1]) < 6)) { heroes.hide(number); return; }
      const out = clamp((t - hero.appear) / CLIMB_S);
      let pose;
      if (out < 1) pose = buildPose("climb", t, hero.own, beat, out);
      else {
        const loud = findLoud(t);
        const calm = buildPose("stand", t, hero.own, beat);
        if (loud) pose = buildPose(["bang", "bang", "jump", "raise"][(number + Math.floor(beat.number / 16)) % 4], t, hero.own, beat);
        else if (t >= build.from && t < build.to) pose = buildPose(t > build.to - quarter ? "raise" : "stand", t, hero.own, beat);
        else pose = calm;
        const since = loud ? t - loud.from : t - hero.appear - CLIMB_S;
        pose = blendPose(calm, pose, clamp(since / 0.4));
      }
      if (shot.name === "hands" && shot.hero === hero) {          // a cold hand reaches for the lens
        const open = smooth(0.1, 1.2, t - shot.t);
        pose.armR = [mix(-0.3, -1.6, open), 0.1, mix(0.9, 0.15, open)];
        pose.armL = [-0.9, 0.35, 1.2];
        pose.nod = -0.1;
        pose.jaw = 0.2 + open * 0.25;
      }
      heroes.set(number, {x: hero.x, y: hero.y, z: hero.z, yaw: shot.name === "hands" && shot.hero === hero ? hero.yaw + 0.3 : hero.yaw}, pose, 0.75 + beat.power * Math.exp(-beat.age * 5) * 0.8);
    });
    heroes.finish();
  }

  function moveArmy(t, beat, shot) {
    const inBuild = t >= build.from && t < build.to;
    const step = inBuild ? Math.min(3, Math.floor((t - build.from) / quarter)) : -1;
    // how far they have come forward: they rise 15 back and reach their places as the first loud part starts
    let come = t >= build.to ? 15 : 0;
    if (inBuild) {
      const share = (t - build.from) / quarter;
      come = 1.6 * Math.min(1, share) + 3.4 * clamp(share - 1) + 9 * clamp(share - 2) + 1 * clamp(share - 3);
    }
    const loud = findLoud(t);
    const riding = loud?.event === "ride";
    armyList.forEach((one, number) => {
      const onWay = riding && Math.abs(Math.hypot(one.x - TRACK.x, one.z - 15 + come - TRACK.z) - TRACK.radius) < 7;
      if (t < one.appear || onWay) { army.hide(number); return; }
      const out = clamp((t - one.appear) / CLIMB_S);
      const z = one.z - 15 + come;
      let pose;
      let yaw = one.yaw;
      if (out < 1) pose = buildPose("climb", t, one.own, beat, out);
      else if (loud) {
        const group = (Math.floor(one.turn * 3) + Math.floor(beat.number / 16)) % 3;
        const row = Math.floor((-one.z) / 9) % 2;
        const action = group === 0 ? "jump" : group === 1 && row ? "raise" : "bang";
        pose = blendPose(buildPose("raise", t, one.own, beat), buildPose(action, t, one.own, beat), clamp((t - loud.from) / 0.45));
      } else if (step >= 0) {
        const names = ["crawl", "walk", "run", "raise"];
        const share = (t - build.from - step * quarter) / 0.5 + one.own * 0.4 - 0.4;
        pose = blendPose(buildPose(step ? names[step - 1] : "stand", t, one.own, beat), buildPose(names[step], t, one.own, beat), clamp(share));
      } else if (t >= build.to && t > (loudList.at(-1)?.to ?? 1e9)) pose = buildPose("raise", t, one.own, beat);
      else pose = buildPose(one.own < 0.2 && t > build.to ? "bang" : "stand", t, one.own, beat);
      if (shot.name === "kingSide" || shot.name === "kingWide") yaw += 0;
      const size = one.size;
      army.set(number, {x: one.x, y: heightAt(one.x, z), z, yaw}, pose, 0.7 + beat.power * Math.exp(-beat.age * 5) * 0.9 + (size > 1.3 ? 0.2 : 0));
    });
    army.finish();
  }

  const ahead = new THREE.Vector3();
  function moveRide(t, beat) {
    const span = rideList.find((item) => t >= item.from - 0.05 && t < item.to);
    runners.visible = horses.visible = riders.visible = Boolean(span);
    if (!span) return;
    const lead = rideAngle(t, span);
    const flash_ = 0.8 + beat.power * Math.exp(-beat.age * 5);
    runnerList.forEach((one, number) => {
      const angle = lead - (one.back + 3) / TRACK.radius + Math.sin(t * 0.8 + one.own * 30) * 0.012;
      onTrack(angle, one.side, spot);
      runners.set(number, {x: spot.x, y: spot.y, z: spot.z, yaw: angle + Math.PI / 2}, buildPose("run", t, one.own, beat), flash_);
    });
    runners.finish();
    const list = horseList.map((one, number) => {
      const angle = lead - one.back / TRACK.radius + Math.sin(t * 0.7 + one.own * 20) * 0.014;
      onTrack(angle, one.side, spot);
      return {x: spot.x, y: spot.y, z: spot.z, yaw: angle + Math.PI / 2, size: 1.25, go: (beat.number + beat.share) * Math.PI + number * 0.7};
    });
    horses.show((number) => list[number]);
    list.forEach((horse, number) => {
      const pose = buildPose("stand", t, horseList[number].own, beat);
      const bounce = Math.abs(Math.sin(horse.go)) * 0.22;
      Object.assign(pose, {y: 0, lean: 0.35 + Math.sin(horse.go * 2) * 0.12, bow: 0.1, nod: -0.4, jaw: 0.5, legL: [-1.35, 0.5, 1.25], legR: [-1.35, 0.5, 1.25], armL: [-1.1, 0.2, 0.6],
                           armR: number % 3 === 0 ? [-2.6 + Math.sin(horse.go) * 0.4, 0.4, 0.3] : [-1.1, 0.2, 0.6]});
      riders.set(number, {x: horse.x, y: horse.y + 0.72 * horse.size + bounce, z: horse.z, yaw: horse.yaw}, pose, 1.2);
    });
    riders.finish();
  }

  const handSpot = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const torsoMatrix = new THREE.Matrix4();
  function moveKing(t, beat) {
    const span = kingSpans.find((item) => t >= item.from - 0.9 && t < item.to + 1.3);
    king.visible = crown.visible = cape.visible = bell.visible = Boolean(span);
    kingLight.intensity = 0;
    kingFill.intensity = 0;
    if (!span) return;
    const up = smooth(span.from - 0.9, span.from + 3.4, t) * (1 - smooth(span.to - 0.1, span.to + 1.3, t));
    const next = slamList.find((hit) => hit > t - 0.02);
    const last = slamList.findLast((hit) => hit <= t);
    const raise = next ? smooth(0.85, 0.1, next - t) : 0;
    const down = last ? Math.exp(-(t - last) * 3.2) : 0;
    const bang = beat.power * Math.exp(-beat.age * 5);
    const roar = smooth(span.from + 2.4, span.from + 3.2, t) * smooth(span.from + 5.2, span.from + 4.2, t);
    const pose = buildPose("stand", t, 0.3, beat);
    Object.assign(pose, {y: 0, lean: 0.06 + down * 0.16, roll: Math.sin(t * 0.9) * 0.04, bow: 0.08 + down * 0.25 - raise * 0.18 - roar * 0.2, twist: raise * 0.3 - down * 0.35 + Math.sin(t * 0.6) * 0.08,
                         tilt: 0, nod: 0.1 + bang * 0.16 - roar * 0.45, look: Math.sin(t * 0.55) * 0.28, cock: Math.sin(t * 0.8) * 0.12, jaw: 0.18 + bang * 0.45 + roar * 0.5,
                         armR: [mix(-0.9, -2.75, raise) + down * 0.35, 0.55 + raise * 0.25, mix(0.55, 0.25, raise)], armL: [-0.55 - roar * 2 - bang * 0.2, 0.7 + roar * 0.3, 0.9 - roar * 0.5],
                         legL: [-0.12, 0.14, 0.2], legR: [0.05, 0.14, 0.1]});
    const y = kingY - (1 - up) * KING_SIZE * 1.85 - 1.5;
    king.set(0, {x: kingX + Math.sin((1 - up) * 40) * (1 - up) * 0.4, y, z: kingZ, yaw: -0.12 + Math.sin(t * 0.33) * 0.1}, pose, 0.3 + bang * 0.45 + roar * 0.4);
    king.finish();
    king.meshes.skull.getMatrixAt(0, matrix);
    crown.matrix.copy(matrix);
    kingLight.position.set(0, 0.07, 0.22).applyMatrix4(matrix);
    kingLight.intensity = (10 + bang * 34) * up;
    king.meshes.torso.getMatrixAt(0, torsoMatrix);
    cape.matrix.copy(torsoMatrix);
    cape.show(t, 1 + bang);
    king.meshes.forearm.getMatrixAt(1, matrix);
    handSpot.set(0, -0.34, 0.02).applyMatrix4(matrix);
    bell.position.copy(handSpot);
    bell.rotation.set(Math.sin(t * 2.6) * 0.14 - raise * 0.7 + down * 0.9, 0, Math.sin(t * 2.1) * 0.12 + raise * 0.2 - down * 0.35);
    bell.glow.color.setRGB(0.1 + down * 1.2, 0.25 + down * 3.4, 0.12 + down * 1.8);
    kingFill.position.set(kingX - 16, kingY + 26, kingZ + 24);
    kingFill.intensity = (150 + down * 130) * up;
  }

  const placeFlat = new THREE.Vector3();
  function moveDragon(t, beat) {
    const span = dragonSpans.find((item) => t >= item.from - 0.5 && t < item.to + 1.5);
    dragon.visible = Boolean(span);
    dragonLight.intensity = 0;
    breath.visible = Boolean(span);
    if (!span) return;
    const breathing = breathList.find((item) => t >= item.from - 0.3 && t < item.to + 0.2);
    const come = smooth(span.from - 0.5, span.from + 2.5, t);
    const go = smooth(span.to - 0.6, span.to + 1.5, t);
    const path = (time, into) => {
      dragonPath(time, into);
      into.y += (1 - smooth(span.from - 0.5, span.from + 2.5, time)) * 45 + smooth(span.to - 0.6, span.to + 1.5, time) * 55;
      return into;
    };
    const flap = Math.sin((beat.number + beat.share) * Math.PI);
    dragon.show(t, path, {flap: flap * 0.75, open: 0.2 + beat.power * Math.exp(-beat.age * 4) * 0.5 + (breathing ? 0.8 : 0), size: (isTall ? 1.35 : 1.75) * (0.6 + come * 0.4) * (1 - go * 0.3)});
    if (breathing) {
      path(t + 0.25, placeFlat);
      dragonLight.position.copy(placeFlat);
      dragonLight.position.y -= 4;
      dragonLight.intensity = 170;
    }
    breath.show(t, camera);
  }

  function moveGuests(t, beat, shot, bang) {
    const since = t - shot.t;
    ravens.visible = shot.guest === "ravens";
    bats.visible = shot.guest === "bats";
    wisps.visible = shot.guest === "wisps";
    lantern.visible = shot.guest === "lantern";
    const playing = shot.guest === "guitar";
    guitarist.visible = guitar.visible = tomb.visible = playing;
    strum.intensity = playing ? 9 + bang * 30 : 0;
    const flapAt = (number, rate) => Math.sin((beat.number + beat.share) * Math.PI * rate + number * 1.7) * 0.7;
    // placed from the camera's own look, so the guest is in the picture
    way.copy(look).sub(eye).normalize();
    ahead.crossVectors(way, camera.up).normalize();
    if (ravens.visible) {
      ravens.show((number) => {
        const phase = number * 2.399;
        const far = 17 + (number % 7) * 2.6;
        const across = ((since * 3.2 + number * 1.9) % 34 - 17) * shot.side * (isTall ? 0.5 : 1) + Math.sin(phase) * 3;
        const high = (isTall ? 6 : 3.4) + Math.sin(phase * 1.7) * (isTall ? 5 : 2.8) + Math.sin(since * 1.3 + phase) * 0.6;
        spot.copy(eye).addScaledVector(way, far).addScaledVector(ahead, across);
        return {x: spot.x, y: spot.y + high, z: spot.z, yaw: Math.atan2(ahead.x * shot.side, ahead.z * shot.side), roll: Math.sin(phase + since) * 0.2, size: 0.62, flap: flapAt(number, 1)};
      });
    }
    if (bats.visible) {
      const middle = way.copy(MOON_DIR).multiplyScalar(46).add(eye);
      bats.show((number) => {
        const phase = number * 2.399;
        const turn = since * (1.1 + (number % 5) * 0.16) + phase;
        const wide = 2.5 + (number % 9) * (isTall ? 0.55 : 1);
        return {x: middle.x + Math.cos(turn) * wide, y: middle.y + Math.sin(turn * 1.7 + phase) * 4 - 2, z: middle.z + Math.sin(turn) * wide * 0.6, yaw: -turn, roll: Math.cos(turn) * 0.4, size: 0.8 + (number % 3) * 0.2, flap: flapAt(number, 2)};
      });
    }
    if (wisps.visible) {
      wisps.show((number) => {
        const head = Math.floor(number / 8);
        const tail = number % 8;
        const time = t - tail * 0.17;
        const x = eye.x * 0.3 + Math.sin(time * 0.6 + head * 2.1) * (isTall ? 4 : 9) + (head - 2.5) * (isTall ? 1.4 : 3);
        const z = eye.z - 13 - (head % 3) * 4 + Math.cos(time * 0.8 + head) * 3;
        return {x, y: heightAt(x, z) + 1.7 + Math.sin(time * 1.4 + head * 4) * 0.9 + head * 0.2, z, size: (0.42 - tail * 0.044) * (1 + bang * 0.6), colour: 0x6effc0, power: (1 - tail / 8.5) * 1.1};
      });
    }
    if (lantern.visible) {
      const share = since / 4;
      const x = eye.x + way.x * 9 + ahead.x * (-2.6 + share * 4) * shot.side;
      const z = eye.z + way.z * 9 + ahead.z * (-2.6 + share * 4) * shot.side;
      lantern.position.set(x, Math.max(heightAt(x, z) + 1.7, eye.y - 0.6) + Math.sin(t * 2) * 0.22, z);
      lantern.rotation.set(Math.sin(t * 1.7) * 0.16, t * 0.4, Math.sin(t * 2.3) * 0.14);
      lantern.light.intensity = 26 + Math.sin(t * 17) * 4 + bang * 20;
    }
    if (playing) {
      const chop = Math.sin((beat.number + beat.share) * Math.PI * 4);
      const pose = buildPose("stand", t, 0.3, beat);
      Object.assign(pose, {y: -0.28, lean: -0.1, roll: 0, bow: 0.12 + bang * 0.22, twist: 0.12, tilt: Math.sin(t * 2) * 0.05, nod: 0.08 + bang * 0.45, look: 0.3, cock: -0.18, jaw: 0.15 + bang * 0.4,
                           armL: [-0.75, 0.55, 1.35, -0.3], armR: [-0.35 + chop * 0.07, 0.22, 1.35 + chop * 0.22, -0.2], legL: [-1.45, 0.16, 1.45], legR: [-1.2 - bang * 0.2, 0.2, 1.35]});
      guitarist.set(0, {x: guitarAt[0], y: guitarY + 0.1, z: guitarAt[1] + 0.25, yaw: 0.35}, pose, 1);
      guitarist.finish();
      guitarist.meshes.torso.getMatrixAt(0, matrix);
      guitar.matrixAutoUpdate = false;
      guitar.matrix.makeRotationZ(0.3).setPosition(0.02, 0.14, 0.23).premultiply(matrix);
      guitar.strings.color.setRGB(0.3 + bang, 1.4 + bang * 3, 0.8 + bang * 1.6);
    }
    // motes and embers that drift
    motes.show((number) => {
      const one = moteList[number];
      return {x: one.x + Math.sin(t * 0.4 + one.own * 30) * 2, y: heightAt(one.x, one.z) + ((one.y + t * (0.4 + one.own)) % 14), z: one.z, size: 0.07 + one.own * 0.06 + bang * 0.06,
              colour: number % 4 ? 0x58e09a : 0xff8a2a, power: 0.8};
    });
  }

  const boneWhite = new THREE.Color(0xfff0cc);
  const palBone = new THREE.Color(0xb9c4b0);
  return {draw(t) {
    const beatNow = beatAt(t);
    const bang = beatNow.power * Math.exp(-beatNow.age * 6);
    const beat = readBeat(beatNow);
    const shot = shotAt(t);
    const loud = findLoud(t);
    const storm = loudList.reduce((most_, span) => Math.max(most_, smooth(span.from - 0.3, span.from + 0.8, t) * smooth(span.to + 1.5, span.to, t)), 0);
    const risen = smooth(wake - 1, wake + 6, t);
    beatUniform.value = bang;

    // 1. The camera
    const since = t - shot.t;
    camera.up.set(0, 1, 0);
    VIEWS[shot.name](since, shot.side, shot, t);
    const punch = 1 - bang * (loud ? 0.05 : 0.022) - (since < 0.3 && loud ? (1 - since / 0.3) * 0.05 : 0);
    camera.fov = 50 * punch * (shot.name.startsWith("ride") ? 1.14 : 1);
    let shake = storm * bang * 0.14;
    for (const slam of slamList) if (t >= slam && t - slam < 0.8) shake += Math.exp(-(t - slam) * 6) * 0.7;
    for (const span of kingSpans) shake += smooth(span.from - 0.9, span.from, t) * smooth(span.from + 3.4, span.from + 1.8, t) * 0.35;
    camera.position.copy(eye);
    camera.position.x += Math.sin(t * 47) * shake * 0.5;
    camera.position.y = Math.max(camera.position.y, heightAt(eye.x, eye.z) + 0.7) + Math.sin(t * 59 + 1) * shake * 0.5 - (loud ? bang * 0.09 : bang * 0.025);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.7) * 0.012 * (1 + storm * 2) + (shot.name.startsWith("ride") ? shot.side * 0.05 : 0));
    camera.updateMatrixWorld();

    // 2. The equalizers
    let [low, mid, high] = [0, 0, 0];
    eqSpots.forEach(({x, z, turn, lean, share}, number) => {
      const level = readLevel(t, share, bandTop[number]);
      const top = 0.95 + level * (isTall ? 4.3 : 3.6);
      levelList.setX(number, top - 0.2);
      sunkList.setX(number, STONE_HIGH - top);
      stonePlace.position.set(x, heightAt(x, z) - (STONE_HIGH - top), z);
      stonePlace.rotation.set(lean * 0.3, turn, lean * 0.4);
      stonePlace.updateMatrix();
      eqStones.setMatrixAt(number, stonePlace.matrix);
      if (number < STONES / 3) low += level; else if (number < STONES * 2 / 3) mid += level; else high += level;
    });
    eqStones.instanceMatrix.needsUpdate = true;
    levelList.needsUpdate = true;
    sunkList.needsUpdate = true;
    eqGlows.show((number) => {
      const {x, z, share} = eqSpots[number];
      let peak = 0;
      for (let step = 0; step < 24; step += 1) peak = Math.max(peak, readLevel(t - step / 30, share, bandTop[number], 0, 1) - step * step * 0.0009);
      return {x, y: heightAt(x, z) + 1.28 + peak * (isTall ? 4.3 : 3.6), z: z + 0.16, size: L.stoneWide * (0.3 + bang * 0.14), colour: peak > 0.75 ? 0xf4ffd0 : 0x55ffab, power: 0.5 + peak * 0.8};
    });
    [low, mid, high].forEach((sum, number) => { eqLights[number].intensity = (sum / (STONES / 3)) * 11 * (0.8 + bang * 0.6); });
    for (let rib = 0; rib < RIBS; rib += 1) ribUniforms.levelList.value[rib] = 0.06 + readLevel(t, 0.08 + (rib / (RIBS - 1)) * 0.82, ribTop[rib]) * 0.98;

    // 3. Rings of ghost light through the ground and the fog
    const liveList = ringEvents.filter((ring) => t >= ring.t && t - ring.t < ring.life).slice(-6);
    for (let index = 0; index < 6; index += 1) {
      const ring = liveList[index];
      for (const list of [ground.ringList, fog.ringList]) {
        if (ring) list[index].set(ring.x, ring.z, (t - ring.t) * ring.speed + 2, ring.power * (1 - (t - ring.t) / ring.life) ** 1.4);
        else list[index].set(0, 0, -100, 0);
      }
    }

    // 4. The dead and the beasts
    moveHeroes(t, beat, shot);
    moveArmy(t, beat, shot);
    moveRide(t, beat);
    moveKing(t, beat);
    moveDragon(t, beat);
    moveGuests(t, beat, shot, bang);
    bursts.show(t);
    sparks.show(t);

    // 5. Sky, lightning, fire
    const bolt = boltList.reduce((most_, item) => {
      const age = t - item.t;
      item.group.visible = age >= 0 && age < 0.26 && !(age > 0.08 && age < 0.13);
      return Math.max(most_, age >= 0 && age < 1 ? Math.exp(-age * 8) : 0);
    }, 0);
    const uniforms = sky.material.uniforms;
    uniforms.now.value = t;
    uniforms.flash.value = bolt;
    uniforms.beat.value = bang;
    uniforms.glow.value = storm * 0.35;
    uniforms.fires.value = storm * (0.6 + bang * 0.75);
    const finale = loudList.find((span) => span.event === "finale");
    uniforms.crack.value = finale ? smooth(finale.from + 3, finale.to - 2, t) * smooth(finale.to + 2.5, finale.to + 0.5, t) : 0;
    sky.position.copy(camera.position);
    flash.intensity = bolt * 3.6;
    fog.show(t, bang, 0.75 + risen * 0.25 + storm * 0.1);
    braziers.show(t, 0.9 + bang * 0.6 + storm * 0.25);
    fieldFires.visible = storm > 0.02;
    fieldFires.show(t, storm * (0.55 + bang * 0.9));
    fieldFires.material.uniforms.power.value = storm * (0.55 + bang * 0.9);
    for (const light of fieldLights) light.intensity = storm * (30 + bang * 140);
    crypts.show(t, bang);
    fireLights.forEach((light, number) => { light.intensity = 30 + Math.sin(t * 13 + number * 2) * 6 + Math.sin(t * 23 + number) * 4 + bang * 45; });
    nameStone.light.color.setRGB(0.12 + bang * 0.14, 0.55 + bang * 0.7, 0.28 + bang * 0.35);

    // 6. The light of the moon, with shadows round what the camera looks at
    spot.copy(look).sub(camera.position).setY(0).normalize().multiplyScalar(22).add(camera.position);
    if (spot.distanceTo(look) < 30) spot.copy(look);
    key.target.position.set(Math.round(spot.x), 0, Math.round(spot.z));
    key.position.copy(key.target.position).add(placeFlat.set(52, 66, -38));
    key.target.updateMatrixWorld();
    key.color.set(0xd2f2dc).lerp(boneWhite, storm);
    hemi.color.set(0x8fd6bc).lerp(palBone, storm * 0.6);
    key.intensity = 2.9 + bang * (loud ? 1.3 : 0.3);
    hemi.intensity = 1.15 + bang * (loud ? 0.35 : 0.08);
    stage.bloom.strength = 0.52 - storm * 0.05 + bang * 0.14;
    nameStone.visible = !(isTall && (shot.name === "burst" || shot.name === "hero"));    // no name cut by the narrow picture's edge
    renderer.shadowMap.needsUpdate = true;
    stage.render(t, storm * bang * 0.35 + slamList.reduce((most_, slam) => Math.max(most_, t >= slam ? Math.exp(-(t - slam) * 7) : 0), 0) * 0.6);
  }};
}
