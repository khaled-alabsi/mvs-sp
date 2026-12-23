// "Blood Riot": an army of iron war drummers in a fortress of black iron at night. One stands alone, then ten, a hundred, ten thousand.
// Kick, snare and hat drummers strike their red skins exactly on their beats and the red leaps up in crowns; it runs through channels and
// climbs the walls, which crack. A row of long drums before them is the equalizer, a column of red for each band. In the loudest places all
// skins throw one wave that drowns the yard; the army stamps the walls down; and the drummers climb into one titan as high as the clouds.
// At the end the first one stands alone in the open gate, and one soft hit lifts one last drop.
import * as THREE from "three";
import {buildFort, FORT_UNIFORMS, WALL_HIGH} from "../kit/drums-fort.js";
import {buildColumns, buildCrowns, buildFlood, buildSkins, LIQUID_UNIFORMS} from "../kit/drums-liquid.js";
import {HERO_Z, planSong, YARD} from "../kit/drums-plan.js";
import {buildIronMaterial, buildNamePlate, buildPartDict, buildPose, buildSlit, CHEST_HIGH, DRUM, PARTS, placeHammer, pose} from "../kit/drums-rig.js";
import {buildCards, buildSky, SKY_UNIFORMS} from "../kit/drums-sky.js";
import {buildSurround} from "../kit/maw-light.js";
import {buildPile} from "../kit/maw-parts.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const SPACE_X = 12.5, SPACE_Z = 13;                 // between the drummers of the yard
const FIELD = 700;                                  // how far the army outside the walls stands
const TITAN = 18;                                   // how many times a drummer the titan is
const CLINGERS = 1100;                              // drummers that hang on it
const COLUMNS = 24;

// the light of each stretch: sky (zenith, horizon, cloud, lit cloud), haze, key, rim, the two sides of the fill, the rim on iron, what glows
const LOOKS = {
  steel: {zenith: 0x040a18, horizon: 0x2d5b84, cloud: 0x0c1a2e, lit: 0x5b8fbe, haze: 0.0034, key: [0xbfdcff, 2.4], back: [0x7fc4ff, 3.2], hemi: [0x6f92c0, 0x181418, 0.9], rim: 0x1b4d78, ember: 0x9fc8ff, red: 1},
  torch: {zenith: 0x0b0a1a, horizon: 0x8a3f1c, cloud: 0x1f1420, lit: 0xd0743a, haze: 0.0033, key: [0xffc98a, 2.8], back: [0xff9540, 3.4], hemi: [0x8a6a78, 0x2a160c, 0.85], rim: 0x6a2c0a, ember: 0xff7a20, red: 1},
  magenta: {zenith: 0x10061c, horizon: 0x8c2a7a, cloud: 0x24102e, lit: 0xd255b0, haze: 0.0036, key: [0xffc2e8, 2.4], back: [0xff5ad0, 3.6], hemi: [0x8a60b0, 0x1c0c20, 0.9], rim: 0x5c1a62, ember: 0xff5ac0, red: 1},
  white: {zenith: 0x070b14, horizon: 0x66768c, cloud: 0x151b28, lit: 0xaebbd0, haze: 0.0034, key: [0xf4f7ff, 3.0], back: [0xdfe9ff, 3.6], hemi: [0x8c9ab4, 0x1c1a1c, 0.85], rim: 0x3c4a62, ember: 0xdfe8ff, red: 1},
  ruby: {zenith: 0x14030a, horizon: 0x8a1626, cloud: 0x24060e, lit: 0xd23a40, haze: 0.0030, key: [0xffd0c8, 2.8], back: [0xff4a50, 3.6], hemi: [0x9a4a5a, 0x22060a, 0.9], rim: 0x6a0c14, ember: 0xff4040, red: 1.3},
  black: {zenith: 0x010103, horizon: 0x2a0508, cloud: 0x080205, lit: 0x6a0e12, haze: 0.0040, key: [0xff6a58, 1.1], back: [0xff2a1c, 4.0], hemi: [0x4a1820, 0x300404, 0.6], rim: 0x700a0a, ember: 0xff2a10, red: 1.7},
  violet: {zenith: 0x060416, horizon: 0x4a3a9a, cloud: 0x130c30, lit: 0x8a72e0, haze: 0.0034, key: [0xd0c8ff, 2.5], back: [0x9a80ff, 3.6], hemi: [0x6a64b8, 0x140c20, 0.9], rim: 0x2e2474, ember: 0xa890ff, red: 1.2},
  fire: {zenith: 0x1a0606, horizon: 0xc04a10, cloud: 0x2c0c08, lit: 0xff7a20, haze: 0.0022, key: [0xffc080, 3.0], back: [0xff7020, 4.0], hemi: [0xb06048, 0x2a0c04, 0.95], rim: 0x8a2c06, ember: 0xff6a10, red: 1.25},
  march: {zenith: 0x240804, horizon: 0xd85a10, cloud: 0x34100a, lit: 0xff8a28, haze: 0.0017, key: [0xffd0a0, 3.2], back: [0xff8030, 4.2], hemi: [0xc07050, 0x301004, 1.0], rim: 0x9a3406, ember: 0xff8020, red: 1.3, fire: 1},
  titan: {zenith: 0x10020a, horizon: 0x7a1020, cloud: 0x1c0612, lit: 0xc02c30, haze: 0.0009, key: [0xffb8a0, 3.0], back: [0xff3428, 4.4], hemi: [0x9a4060, 0x24040a, 1.0], rim: 0x8a1410, ember: 0xff5030, red: 1.5, fire: 0.45},
  ash: {zenith: 0x0a1018, horizon: 0x8c8f9c, cloud: 0x1c222c, lit: 0xc9bfb8, haze: 0.0040, key: [0xd8e0f0, 2.0], back: [0xffd8b8, 3.0], hemi: [0x8a94a8, 0x1c1614, 0.85], rim: 0x444c60, ember: 0xff9a50, red: 0.7},
};

const RED = new THREE.Color(1, 0.12, 0.04);
const SLITS = [new THREE.Color(1, 0.34, 0.06), new THREE.Color(0.85, 0.9, 1), new THREE.Color(1, 0.72, 0.16)];

// A drummer far away: a few blocks, its hammers up or down
function buildTiny(isDown) {
  const pile = buildPile();
  const block = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  for (const side of [-1, 1]) {
    pile.add(block(1.7, 6.2, 1.9), "iron", {at: [side * 1.9, 3.3, 0]});
    pile.add(block(2.1, 0.9, 3.2), "dark", {at: [side * 1.9, 0.45, 0.4]});
    pile.add(block(3.0, 1.9, 2.8), "steel", {at: [side * 4.1, 11.4, -0.2], turn: [0, 0, side * -0.4], shade: 0.6});
    const hand = isDown ? [side * 1.4, 10.2, 3.2] : [side * 6.0, 15.2, 2.2];
    pile.add(block(1.3, 4.6, 1.3), "iron", {at: [(side * 4.0 + hand[0]) / 2, (11 + hand[1]) / 2, hand[2] / 2], turn: [hand[2] / 5, 0, isDown ? side * 1.2 : side * -0.45]});
    pile.add(block(2.3, 1.8, 1.8), "steel", {at: hand});
  }
  pile.add(block(4.8, 5.0, 3.4), "iron", {at: [0, 9.2, -0.9]});
  pile.add(block(2.2, 2.2, 2.3), "iron", {at: [0, 13.2, 0]});
  pile.add(new THREE.CylinderGeometry(2.6, 2.3, 1.8, 10), "red", {at: [0, 8.4, 2.0], turn: [0.64, 0, 0]});

  return pile.finish(null, {shadow: false}).geometry;
}

export function buildDrums({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 44, glow: 0.52, glowRadius: 0.55, glowFrom: 0.82, tallWider: 1.35, contrast: 0.28});
  const {scene, camera, isTall} = stage;
  camera.far = 9000;
  const plan = planSong(song, random);
  const seed = Math.floor(random() * 1e6);
  const chance = buildRandom(seed + 1);
  const hitDict = {beat: plan.beatList};

  // ---------- the world ----------
  const fort = buildFort(seed + 2);
  const sky = buildSky(buildRandom(seed + 3));
  const smoke = buildCards(1400);
  const flames = buildCards(500, {flame: true});
  scene.add(fort, sky.group, smoke, flames);
  scene.fog = new THREE.FogExp2(0x2d5b84, 0.0034);

  const surroundDict = Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => [name, buildSurround(renderer, {top: look.zenith, middle: look.horizon, low: 0x08070a,
    lamps: [[0.6, 0.5, look.key[0], 3.2, 14, 18], [-2.4, 0.3, look.back[0], 4.5, 8, 26], [2.2, 0.15, look.back[0], 2.6, 22, 6], [-0.8, 0.75, 0xffffff, 1.4, 20, 8], [3.14, -0.12, 0xff2a10, 1.2, 40, 5]]})]));

  const hemi = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  const back = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const lamp = new THREE.PointLight(0xff2a14, 0, 70, 1.4);
  const torch = new THREE.PointLight(0xff8a30, 0, 160, 1.2);
  scene.add(hemi, key, key.target, back, back.target, lamp, torch);

  // ---------- the drummers ----------
  const metalUniforms = {rimColour: {value: new THREE.Color()}};
  const metal = buildIronMaterial(metalUniforms);
  const slitMaterial = new THREE.MeshBasicMaterial({color: 0xffffff});
  const slitShape = buildSlit();
  const partDictFine = buildPartDict(true);

  function buildTroop(partDict, count, {shadow}) {
    const group = new THREE.Group();
    const make = (geometry, material, much) => {
      const mesh = new THREE.InstancedMesh(geometry, material, much);
      mesh.frustumCulled = false;
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      mesh.setColorAt(0, new THREE.Color(1, 1, 1));
      mesh.count = 0;
      group.add(mesh);
      return mesh;
    };
    const isPair = (name) => ["upper", "fore", "thigh", "shin", "foot"].includes(name);
    const meshDict = Object.fromEntries(Object.entries(partDict).map(([name, list]) => [name, list.map((geometry) => make(geometry, metal, count * (isPair(name) ? 2 : 1)))]));
    const slits = make(slitShape, slitMaterial, count);
    slits.castShadow = false;
    const world = new THREE.Matrix4();
    const tint = new THREE.Color();
    group.start = () => { for (const mesh of group.children) mesh.count = 0; };
    const add = (mesh, matrix, colour) => {
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count, colour);
      mesh.count += 1;
    };
    group.put = (kind, matrixList, root, wake) => {
      tint.setScalar(mix(0.42, 1, wake));
      PARTS.forEach((name, place) => {
        const list = meshDict[name];
        add(list[list.length > 1 ? kind : 0], world.multiplyMatrices(root, matrixList[place]), tint);
      });
      add(slits, world.multiplyMatrices(root, matrixList[2]), tint.copy(SLITS[kind]).multiplyScalar(0.05 + wake ** 3 * 3.2));
    };
    group.finish = () => {
      for (const mesh of group.children) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    };
    scene.add(group);

    return group;
  }
  const nearTroop = buildTroop(partDictFine, 70, {shadow: true});
  const farTroop = buildTroop(buildPartDict(false), 420, {shadow: false});

  const tinyList = [false, true].map((isDown) => {
    const mesh = new THREE.InstancedMesh(buildTiny(isDown), metal, 10500);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  });
  const clingers = [false, true].map((isDown) => {
    const mesh = new THREE.InstancedMesh(tinyList[isDown ? 1 : 0].geometry, metal, CLINGERS);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  });

  const nearSkins = buildSkins(72, 40, 72);
  const farSkins = buildSkins(900, 8, 20);
  const crowns = buildCrowns(520);
  const bigCrowns = buildCrowns(48, {around: 150, up: 16, drops: 60});
  const columns = buildColumns(COLUMNS);
  const flood = buildFlood(camera);
  scene.add(nearSkins, farSkins, crowns, bigCrowns, columns, flood);

  const namePlate = buildNamePlate();
  const nameHold = new THREE.Group();
  nameHold.matrixAutoUpdate = false;
  nameHold.add(namePlate);
  scene.add(nameHold);

  // ---------- the long drums of the equalizer, on wheels ----------
  const columnSpot = Array.from({length: COLUMNS}, (_, number) => {
    const side = number < COLUMNS / 2 ? -1 : 1;
    const out = side < 0 ? COLUMNS / 2 - 1 - number : number - COLUMNS / 2;
    return {x: side * (11.5 + out * 3.2), z: 9.5 - out * out * 0.04};
  });
  const longDrum = buildPile();
  longDrum.add(new THREE.CylinderGeometry(1.18, 1.0, 1.7, 20, 1, true), "red", {at: [0, 1.85, 0], shade: 0.5});
  for (const [high, radius] of [[2.7, 1.22], [1.05, 1.04]]) longDrum.add(new THREE.TorusGeometry(radius, 0.15, 6, 28).rotateX(Math.PI / 2), "bright", {at: [0, high, 0], shade: 0.65});
  for (let number = 0; number < 8; number += 1) {
    const a = (number / 8) * Math.PI * 2;
    longDrum.add(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 5), "bright", {at: [Math.cos(a) * 1.18, 1.88, Math.sin(a) * 1.18]});
    for (const high of [1.4, 2.35]) longDrum.add(new THREE.BoxGeometry(0.26, 0.34, 0.26), "steel", {at: [Math.cos(a) * 1.17, high, Math.sin(a) * 1.17], turn: [0, -a, 0]});
  }
  longDrum.add(new THREE.BoxGeometry(2.7, 0.4, 3.0), "iron", {at: [0, 0.78, 0]});
  const carriages = new THREE.InstancedMesh(longDrum.finish(null).geometry, metal, COLUMNS);
  const wheelPile = buildPile();
  for (const side of [-1, 1]) {
    wheelPile.add(new THREE.TorusGeometry(0.62, 0.17, 6, 18).rotateY(Math.PI / 2), "steel", {at: [side * 1.5, 0, 0], shade: 0.6});
    for (let number = 0; number < 3; number += 1) wheelPile.add(new THREE.BoxGeometry(0.2, 1.2, 0.16), "iron", {at: [side * 1.5, 0, 0], turn: [(number / 3) * Math.PI, 0, 0]});
  }
  wheelPile.add(new THREE.CylinderGeometry(0.14, 0.14, 3.2, 6), "dark", {turn: [0, 0, Math.PI / 2]});
  const wheels = new THREE.InstancedMesh(wheelPile.finish(null).geometry, metal, COLUMNS * 2);
  for (const mesh of [carriages, wheels]) {
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    scene.add(mesh);
  }

  // ---------- who stands where ----------
  const army = [{x: 0, z: HERO_Z, kind: 0, yard: true}];
  for (let j = 0; j < 15; j += 1) {
    for (let i = -13; i <= 13; i += 1) army.push({x: i * SPACE_X, z: 21 - j * SPACE_Z, kind: Math.floor(chance() * 3), yard: true});
  }
  for (let z = -FIELD; z <= FIELD; z += 14) {
    for (let x = -FIELD; x <= FIELD; x += 14) {
      if (Math.abs(x) < YARD + 12 && Math.abs(z) < YARD + 12) continue;
      army.push({x: x + (chance() - 0.5) * 2.5, z: z + (chance() - 0.5) * 2.5, kind: Math.floor(chance() * 3), yard: false});
    }
  }
  const far_ = (one) => Math.hypot(one.x, (one.z - HERO_Z) * 1.25);
  army.sort((one, two) => (two.yard ? 1 : 0) - (one.yard ? 1 : 0) || far_(one) - far_(two));
  army.forEach((one, rank) => { one.wake = plan.wakeAt(rank); });
  const hero = army[0];

  // ---------- the titan and those that cling to it ----------
  const titan = new THREE.Group();
  const titanParts = PARTS.map((name) => {
    const list = partDictFine[name];
    const mesh = new THREE.Mesh(list[0], metal);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    titan.add(mesh);
    return mesh;
  });
  const titanSlit = new THREE.Mesh(slitShape, new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.3, 0.05).multiplyScalar(5), fog: false}));
  titanSlit.matrixAutoUpdate = false;
  titan.add(titanSlit);
  const titanSkin = buildSkins(1, 40, 90);
  titan.add(titanSkin);
  scene.add(titan);
  const clingList = Array.from({length: CLINGERS}, () => {
    const place = [1, 1, 1, 1, 1, 0, 3, 4, 5, 6, 7, 8, 7, 8, 9, 10, 9, 10, 2][Math.floor(chance() * 19)];
    const geometry = titanParts[place].geometry;
    const index = Math.floor(chance() * geometry.attributes.position.count);
    const spot = new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, index);
    const out = new THREE.Vector3().fromBufferAttribute(geometry.attributes.normal, index);
    const from = new THREE.Vector3((chance() - 0.5) * 340, 0, (chance() - 0.5) * 340);
    return {place, spot, out, from, late: chance(), size: 0.24 + chance() * 0.14, lean: (chance() - 0.5) * 0.7};
  });

  // ---------- sparks where the first drummer strikes ----------
  const sparkList = [];
  for (const [number, list] of plan.strikeDict[0].entries()) {
    for (const t of list) {
      if (t >= plan.endAt) continue;
      sparkList.push({t, x: (number ? 1 : -1) * 1.4, y: 9.6, z: HERO_Z + plan.walk(t).body + 3.3, colour: 0xff5a1c, count: 16, speed: 13, life: 0.55, size: 0.5, lift: 0.8});
    }
  }
  const sparks = buildSparks(sparkList, buildRandom(seed + 4), {drag: 2.5, fall: 22});
  scene.add(sparks);

  // ---------- small helpers ----------
  const poseCache = new Map();
  const root = new THREE.Matrix4(), matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion(), euler = new THREE.Euler();
  const start = new THREE.Vector3(), finish = new THREE.Vector3();
  const vector = new THREE.Vector3(), scale = new THREE.Vector3(), sphere = new THREE.Sphere(), frustum = new THREE.Frustum();
  const heroPose = buildPose(), titanPose = buildPose();
  const colourA = new THREE.Color(), colourB = new THREE.Color(), puffColour = new THREE.Color();

  function mixLook(state) {
    const one = LOOKS[state.from], two = LOOKS[state.name], share = state.share;
    const blend = (a, b, into = new THREE.Color()) => into.set(a).lerp(colourB.set(b), share);
    SKY_UNIFORMS.zenith.value.copy(blend(one.zenith, two.zenith, colourA));
    blend(one.horizon, two.horizon, SKY_UNIFORMS.horizon.value);
    blend(one.cloud, two.cloud, SKY_UNIFORMS.cloud.value);
    blend(one.lit, two.lit, SKY_UNIFORMS.lit.value);
    scene.fog.color.copy(SKY_UNIFORMS.horizon.value).multiplyScalar(0.58);
    scene.fog.density = mix(one.haze, two.haze, share) * 0.78;
    scene.background.copy(SKY_UNIFORMS.horizon.value);
    // the lamp in front stays near white, so iron, brass and paint keep their own colours under every sky
    blend(one.key[0], two.key[0], key.color).lerp(colourB.set(0xfff1e2), state.name === "black" ? 0.1 : 0.45);
    blend(one.back[0], two.back[0], back.color);
    blend(one.hemi[0], two.hemi[0], hemi.color).lerp(colourB.set(0x8a92a8), 0.35);
    blend(one.hemi[1], two.hemi[1], hemi.groundColor);
    key.intensity = mix(one.key[1], two.key[1], share);
    back.intensity = mix(one.back[1], two.back[1], share);
    hemi.intensity = mix(one.hemi[2], two.hemi[2], share) * 1.15;
    blend(one.rim, two.rim, metalUniforms.rimColour.value);
    scene.environment = surroundDict[share < 0.5 ? state.from : state.name];
    scene.environmentIntensity = 1.1;
    blend(one.ember, two.ember, sky.embers.material.uniforms.colour.value);
    return {red: mix(one.red, two.red, share), fire: mix(one.fire ?? 0, two.fire ?? 0, share)};
  }

  // the three hammers' heights at a moment, and what the splash is made of
  function readKinds(t, beat) {
    return [0, 1, 2].map((kind) => {
      const reach = kind === 2 ? 0.72 : 1;
      const left = plan.readHammer(plan.strikeDict[kind][0], t, reach);
      const right = plan.readHammer(plan.strikeDict[kind][1], t, reach);
      const age = Math.min(left.age, right.age);
      return {lift: [left.lift, right.lift], age, power: kind === 0 ? 0.6 + 0.4 * beat.s : kind === 1 ? 0.85 : 0.65};
    });
  }

  // the pose of an army drummer: the same for all of a kind that are as far awake
  function troopPose(kind, level, hand, walk) {
    const code = kind * 100 + level;
    let found = poseCache.get(code);
    if (!found) poseCache.set(code, found = {matrixList: buildPose(), frame: -1});
    if (found.frame !== walk.frame) {
      const wake = level / 10;
      pose(found.matrixList, {lift: hand.lift, wake, drop: walk.drop * wake, lean: walk.isWalking ? 0.09 : 0.03, twist: (hand.lift[0] - hand.lift[1]) * 0.14,
                              nod: 0.1 - 0.16 * (hand.lift[0] + hand.lift[1]) / 2, feet: walk.feet});
      found.frame = walk.frame;
    }
    return found.matrixList;
  }

  function aimCamera(place, spot, fov, up = [0, 1, 0]) {
    camera.position.set(...place);
    camera.up.set(...up);
    camera.fov = fov;
    camera.lookAt(...spot);
  }

  // ---------- the views ----------
  function setView(shot, t, hz, heroChest) {
    const u = clamp((t - shot.from) / (shot.to - shot.from));
    const s = shot.side;
    const far = isTall ? 1.18 : 1;
    const around = (angle, radius, high, look, fov) => aimCamera([Math.sin(angle) * radius * far, high, look[2] + Math.cos(angle) * radius * far], look, fov);
    const titanZ = plan.titanZ;
    const inYard = (z) => (titanEvent.from < plan.march.from ? Math.min(z, YARD - 24) : z);
    camera.near = 0.6;
    switch (shot.type) {
      case "alone": around(s * (0.5 - u * 0.62), 45 - u * 12, 2.6 + u * 2, [0, 8.8, hz], 42); break;
      case "inside": {
        camera.near = 0.08;
        // from the floor of the drum straight up at its skin, turning slowly
        const eye = DRUM.centre.clone().addScaledVector(DRUM.normal, -1.84 + u * 0.22).add(vector.set(s * (0.35 - u * 0.25), 0, 0)).applyMatrix4(heroChest);
        const look = DRUM.centre.clone().addScaledVector(DRUM.normal, 0.2).applyMatrix4(heroChest);
        const roll = s * (u - 0.5) * 0.5;
        if (!isTall) {
          aimCamera(eye.toArray(), look.toArray(), 100, [Math.sin(roll), 0.6 * Math.cos(roll), -0.8 * Math.cos(roll)]);
          break;
        }
        // a tall picture is too narrow for that: from low in the drum across it, the skin above and the staves below
        const low = DRUM.centre.clone().addScaledVector(DRUM.normal, -1.75 + u * 0.2).add(vector.set(s * 0.25, -1.1, 1.45)).applyMatrix4(heroChest);
        const across = DRUM.centre.clone().addScaledVector(DRUM.normal, -0.4).add(vector.set(0, 0.42, -0.56)).applyMatrix4(heroChest);
        aimCamera(low.toArray(), across.toArray(), 70, DRUM.normal.toArray());
        break;
      }
      case "splash": around(s * (0.62 - u * 0.25), 23 - u * 3, 17 - u, [0, 10.6, hz + 1.5], 36); break;
      case "hero": around(s * (0.7 - u * 0.75), 33 - u * 4, 3.2, [0, 9.6, hz], 48); break;
      case "waking": aimCamera([s * (34 - u * 12), 40 - u * 8, hz + 62 * far], [0, 3, hz - 30], 46); break;
      case "row": {
        const x = s * (64 - u * 30);
        aimCamera([x, 14.5, hz - 15 + 14 * far], [x - s * 32, 9, hz - 17], isTall ? 50 : 44);
        break;
      }
      case "feet": aimCamera([s * (6.2 - u * 1.5), 1.3 + u * 1.4, hz + (17 - u * 3) * far], [s * 0.6, 7.4, hz - 3], 68); break;
      case "top": around(s * (0.5 - u * 0.9), 36 - u * 8, 78 - u * 24, [0, 3, hz - 14], 46); break;
      case "rampart": aimCamera([s * (60 - u * 40), 66 - u * 8, Math.min(YARD - 7, hz + 125)], [0, 2, hz - 45], 50); break;
      case "piano": aimCamera([s * (16 - u * 24), 5.5 + u * 5, hz + 62 * far], [0, 12, hz], 48); break;
      case "orbit": around(s * (1.25 - u * 1.7), 36, 15 - u * 6, [0, 9.4, hz], 44); break;
      case "climb": aimCamera([s * (48 + u * 40), 27 + u * 12, hz + 6], [s * YARD, 17, hz - 74], 56); break;
      case "horizon": aimCamera([s * (40 - u * 30), 92 + u * 30, Math.min(YARD + 40, hz + 120)], [0, 0, hz - 190], 54); break;
      case "floodRise": aimCamera([s * (50 - u * 16), 30 - u * 6, hz + 92 * far], [0, 19, hz - 40], 52); break;
      case "floodRush": aimCamera([s * (11 - u * 3), 9, hz + 58], [0, 17, hz - 6], 56); break;
      case "floodInside": around(s * (0.55 - u * 0.9), 31 - u * 6, 7 + u * 4, [0, 9.5, hz], 56); break;
      case "floodDrain": aimCamera([s * (34 - u * 10), 46, hz + 70 * far], [0, 5, hz - 30], 52); break;
      case "marchFeet": aimCamera([s * (7.6 - u * 2), 1.2 + u * 0.8, hz + (19 - u * 2) * far], [s * 1.0, 8.2, hz - 3], 72); break;
      case "marchHigh": aimCamera([s * (105 - u * 40), 140 - u * 15, hz + 190], [0, 0, hz - 40], 54); break;
      case "marchWall": aimCamera([s * (128 + u * 8), 30 - u * 8, Math.min(YARD - 12, hz + 72)], [s * YARD, 17, hz - 62], 60); break;
      case "marchRows": aimCamera([s * (44 - u * 20), 20 - u * 8, hz + 40 * far], [0, 8, hz - 24], 52); break;
      // where the walls still stand, these three views stay inside them
      case "titanClimb": aimCamera([s * 156, 66 - u * 20, inYard(titanZ + (170 - u * 20) * far)], [0, 48 + u * 45, titanZ], 58); break;
      case "titanRise": aimCamera([s * 156, 22, inYard(titanZ + (170 + u * 25) * far)], [0, 122, titanZ], 64); break;
      case "titanStrike": aimCamera([s * (130 - u * 50), 34, inYard(titanZ + 195 + u * 15)], [0, 138, titanZ + 10], 76); break;
      case "titanSky": aimCamera([s * (340 - u * 120), 170, titanZ + 430], [0, 150, titanZ], 56); break;
      case "gate": aimCamera([s * (17 - u * 15), 4.5 + u * 5, YARD - (74 - u * 14) * far], [0, 12.5, YARD], 40); break;
      default: around(0, 40, 8, [0, 9, hz], 44);
    }
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  }

  const titanEvent = plan.titan;
  plan.titanZ = HERO_Z + plan.walk(titanEvent.from).body - 100;

  // ---------- one frame ----------
  function draw(t, now) {
    const shot = plan.shotAt(t);
    const beat = plan.beatAt(t);
    const kick = Math.exp(-beat.age * 8) * (0.4 + 0.6 * beat.s);
    const isEnd = shot.type === "gate";
    const walkState = plan.walk(t);
    const marching = t >= plan.march.from && t < plan.march.to;
    const titanOn = t >= titanEvent.from && t < titanEvent.to;
    const floodAge = t - plan.flood.from;
    const flooding = floodAge >= 0 && floodAge < plan.flood.to - plan.flood.from;
    const hz = isEnd ? YARD : HERO_Z + walkState.body;
    const look = mixLook(plan.lookAt(t));
    SKY_UNIFORMS.time.value = t;
    LIQUID_UNIFORMS.time.value = t;
    FORT_UNIFORMS.time.value = t;

    // 1. The steps as each drummer makes them
    const walk = {frame: Math.round(t * 6000), isWalking: walkState.isWalking, drop: kick * (marching ? 0.75 : 0.34) + (walkState.isWalking ? 0.2 : 0),
                  feet: walkState.feet.map((foot) => [foot.y, foot.z - walkState.body])};
    const kindList = readKinds(t, beat);

    // 2. The first drummer: as the others, but the last view has one slow soft hit
    let heroHand = kindList[0];
    let heroWalk = walk;
    if (isEnd) {
      const rise = smooth(plan.lastSoft - 1.5, plan.lastSoft - 0.16, t);
      const lift = t < plan.lastSoft - 0.16 ? mix(0.3, 0.85, rise) : t < plan.lastSoft ? 0.85 * (1 - ((t - plan.lastSoft + 0.16) / 0.16) ** 2) : 0.22 * smooth(plan.lastSoft, plan.lastSoft + 0.7, t);
      heroHand = {lift: [0.25, lift], age: t >= plan.lastSoft ? t - plan.lastSoft : 9, power: 0.4};
      heroWalk = {drop: 0.1, feet: [[0, 0.5], [0, -0.5]], isWalking: false};
    }
    pose(heroPose, {lift: heroHand.lift, drop: heroWalk.drop, lean: heroWalk.isWalking ? 0.08 : 0.02, twist: (heroHand.lift[0] - heroHand.lift[1]) * 0.12,
                    nod: 0.08 - 0.14 * (heroHand.lift[0] + heroHand.lift[1]) / 2, feet: heroWalk.feet});
    const heroRoot = new THREE.Matrix4().makeTranslation(0, 0, hz);
    const heroChest = new THREE.Matrix4().multiplyMatrices(heroRoot, heroPose[1]);

    // 3. The view
    setView(shot, t, hz, heroChest);
    let shake = 0;
    if (marching) shake = Math.exp(-beat.age * 9) * 0.9;
    const strikeAge = titanOn ? t - (titanEvent.strikes.findLast((second) => second <= t) ?? -99) : 99;
    shake += Math.exp(-strikeAge * 4) * 3.2 + (flooding && floodAge < 0.7 ? Math.exp(-floodAge * 5) * 1.2 : 0);
    camera.position.x += Math.sin(t * 71) * shake * 0.6;
    camera.position.y += Math.sin(t * 93 + 1) * shake;
    camera.position.y = Math.max(0.9, camera.position.y - (shot.type === "inside" ? 0 : kick * 0.12));
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const lensFov = isTall ? Math.min(95, camera.fov * 1.35) : camera.fov;
    const test = new THREE.PerspectiveCamera(lensFov, camera.aspect, camera.near, 9000);
    test.updateProjectionMatrix();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(test.projectionMatrix, camera.matrixWorldInverse));

    // 4. The flood
    let floodState = {};
    let floodInside = 0;
    if (flooding) {
      const rise = 1 - (1 - clamp(floodAge / 1.1)) ** 3;
      const rush = clamp((floodAge - 2.3) / 2.7);
      const front = mix(hz - 62, hz + 150, rush ** 1.5);
      const level = 36 * smooth(2.4, 4.2, floodAge) * (1 - smooth(7.9, 9.7, floodAge));
      floodInside = camera.position.y < level + 1 ? smooth(camera.position.z - 9, camera.position.z + 3, front) : 0;
      floodState = {high: 54 * rise * (1 - smooth(4.6, 5.4, floodAge)), front, curl: smooth(0.6, 1.4, floodAge) * (0.4 + rush), level, inside: floodInside * (1 - smooth(7.7, 8.4, floodAge)),
                    flowing: floodAge < 1.1 ? floodAge : floodAge < 2.3 ? 1.1 + (floodAge - 1.1) * 0.04 : 1.15 + (floodAge - 2.3)};
      scene.fog.color.lerp(colourA.set(0x4a0410), floodState.inside);
      scene.fog.density = mix(scene.fog.density, 0.006, floodState.inside);
    }
    flood.set(floodState);
    // the age a splash shows: in the flood the crowns leap, then hang for a beat
    const crownAge = (age) => (flooding && floodAge < 2.6 && age > 0.2 ? (floodAge < 2.3 ? 0.2 : 0.2 + (floodAge - 2.3)) : age);

    // 5. The army
    nearTroop.start();
    farTroop.start();
    nearSkins.start();
    farSkins.start();
    crowns.start();
    bigCrowns.start();
    for (const mesh of tinyList) mesh.count = 0;
    smoke.start();
    flames.start();
    const showOuter = t >= 143.9 && !isEnd;
    const titanGrown = titanOn ? smooth(titanEvent.from + 0.6, titanEvent.from + 4.6, t) : 0;
    const visibleList = [];
    for (let rank = 1; rank < army.length && !isEnd; rank += 1) {
      const one = army[rank];
      if (!one.yard && !showOuter) continue;
      const z = one.z + (one.yard ? walkState.body : 0);
      if (titanOn && Math.hypot(one.x, z - plan.titanZ) < 85 * titanGrown) continue;
      sphere.center.set(one.x, 9, z);
      sphere.radius = 13;
      const distance = Math.hypot(one.x - camera.position.x, 9 - camera.position.y, z - camera.position.z);
      if (!frustum.intersectsSphere(sphere) && distance > 45) continue;
      visibleList.push({one, z, distance});
    }
    visibleList.sort((one, two) => one.distance - two.distance);
    let nearCount = 0, farCount = 0;
    const lastStep = plan.stepList.findLast((step) => step.to <= t);
    for (const {one, z, distance} of visibleList) {
      const wake = clamp((t - one.wake) / 1.3);
      const hand = kindList[one.kind];
      // the walls stand between the lens and nothing here; a drummer the lens would sit in is left out
      if (distance < 9 && shot.type !== "row") continue;
      // until its part of the song a drummer waits under the floor, and rises out of it as it wakes
      if (t < one.wake) continue;
      const up = -((1 - wake) ** 2) * 15;
      if (distance < 110 && nearCount < 68) {
        nearCount += 1;
        root.makeTranslation(one.x, up, z);
        const list = troopPose(one.kind, Math.round(wake * 10), hand, walk);
        nearTroop.put(one.kind, list, root, wake);
        matrix.multiplyMatrices(root, list[13]);
        nearSkins.put(matrix, {aAge: crownAge(hand.age), aPower: wake >= 1 ? hand.power : 0, aWake: wake});
        if (wake >= 1) crowns.put(matrix, {aAge: crownAge(hand.age), aPower: hand.power * (flooding && floodAge < 2.6 ? 2.6 : 1), aSeed: (one.x + one.z) % 6.28});
      } else if (distance < 330 && farCount < 415) {
        farCount += 1;
        root.makeTranslation(one.x, up, z);
        const list = troopPose(one.kind, Math.round(wake * 10), hand, walk);
        farTroop.put(one.kind, list, root, wake);
        matrix.multiplyMatrices(root, list[13]);
        farSkins.put(matrix, {aAge: crownAge(hand.age), aPower: wake >= 1 ? hand.power : 0, aWake: wake});
        if (wake >= 1 && distance < 210) crowns.put(matrix, {aAge: crownAge(hand.age), aPower: hand.power * (flooding && floodAge < 2.6 ? 2.6 : 1.1), aSeed: (one.x + one.z) % 6.28});
      } else {
        // far off: two shapes are enough, the hammers up or down, and the whole drummer jumps with the stamp
        const mesh = tinyList[hand.age < 0.13 ? 1 : 0];
        const hop = marching ? Math.sin(Math.PI * clamp(beat.age / 0.44)) * 1.9 * ((Math.round(one.x / 14) + beat.place) % 2 ? 1 : 0.35) : 0;
        mesh.setMatrixAt(mesh.count, root.makeTranslation(one.x, hop + up, z));
        mesh.count += 1;
      }
      // dust where a foot has just come down
      const landed = lastStep ? t - lastStep.to : 9;
      if (distance < 90 && landed < 0.55 && wake >= 1) {
        puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(0.22);
        smoke.put(one.x + (beat.place % 2 ? 2 : -2), 0.8 + landed * 2, z + 1.5, 3 + landed * 7, puffColour, 0.2 * (1 - landed / 0.55), one.x);
      }
    }
    for (const mesh of tinyList) mesh.instanceMatrix.needsUpdate = true;

    // the first drummer, always with all its parts
    const heroShown = !(titanOn && titanGrown > 0.5);
    if (heroShown) {
      nearTroop.put(0, heroPose, heroRoot, 1);
      matrix.multiplyMatrices(heroRoot, heroPose[13]);
      const age = shot.type === "splash" && heroHand.age < 1 ? heroHand.age * 0.6 : crownAge(heroHand.age);
      nearSkins.put(matrix, {aAge: age, aPower: heroHand.power, aWake: 1});
      if (!isEnd && shot.type !== "inside") crowns.put(matrix, {aAge: age, aPower: heroHand.power * (flooding && floodAge < 2.6 ? 2.4 : 1.1), aSeed: 1.3});
    }
    nearSkins.material.uniforms.shadowLift.value.set(...heroHand.lift);
    nameHold.visible = heroShown;
    nameHold.matrix.copy(heroChest);
    nameHold.matrixWorldNeedsUpdate = true;
    nearTroop.finish();
    farTroop.finish();

    // 6. The equalizer: a column of red on each long drum
    columns.start();
    const showColumns = !titanOn && !isEnd && !["inside", "splash", "feet", "marchFeet"].includes(shot.type);
    carriages.visible = wheels.visible = showColumns;
    if (showColumns) {
      const awake = smooth(5, 13, t);
      columnSpot.forEach((spot, number) => {
        const z = hz + spot.z;
        carriages.setMatrixAt(number, matrix.makeTranslation(spot.x, 0.25 - kick * 0.25, z));
        euler.set(walkState.body / 0.6, 0, 0);
        for (const [half, shift] of [[0, -1.05], [1, 1.05]]) wheels.setMatrixAt(number * 2 + half, matrix.compose(vector.set(spot.x, 0.6, z + shift), quaternion.setFromEuler(euler), scale.setScalar(0.76)));
        let value = 0;
        for (let step = 0; step < 6; step += 1) value = Math.max(value, song.bandAt(Math.max(0, t - step / 30), number / (COLUMNS - 1)) * Math.exp(-step * 0.22));
        const high = (0.6 + Math.pow(value, 1.5) * 23) * awake * (t > plan.endAt - 0.05 ? 0 : 1);
        if (high < 0.5) return;
        columns.put(matrix.compose(vector.set(spot.x, 2.7, z), quaternion.identity(), scale.set(0.8, 1, 0.8)), {aHigh: high, aSeed: number * 1.7});
        const hand = kindList[number % 3];
        matrix.compose(vector.set(spot.x, 2.7 + high - 0.25, z), quaternion, scale.setScalar(0.42));
        crowns.put(matrix, {aAge: crownAge(hand.age), aPower: 0.5 + value * 0.8, aSeed: number});
      });
      carriages.instanceMatrix.needsUpdate = true;
      wheels.instanceMatrix.needsUpdate = true;
    }
    columns.finish();

    // 7. The wave's crest
    if (flooding && floodState.high > 4) {
      for (let number = 0; number < 30; number += 1) {
        const x = -174 + number * 12 + Math.sin(number * 7.3) * 4;
        const age = floodAge < 1.1 ? floodAge * 0.2 : floodAge < 2.3 ? 0.22 : 0.22 + (floodAge - 2.3) * 0.12;
        matrix.compose(vector.set(x, floodState.high * 0.88, floodState.front + floodState.curl * 17), quaternion.setFromEuler(euler.set(0.5 * floodState.curl, number * 1.9, 0, "XYZ")),scale.set(3.6, 4.2 + Math.sin(number * 3.1) * 1.4, 3.6));
        bigCrowns.put(matrix, {aAge: age, aPower: 1, aSeed: number * 2.1});
      }
    }

    // 8. The titan
    titan.visible = titanOn && titanGrown > 0.001;
    for (const mesh of clingers) mesh.count = 0;
    SKY_UNIFORMS.ringAge.value = 9;
    SKY_UNIFORMS.ringRed.value = 0;
    SKY_UNIFORMS.deck.value = titanOn ? smooth(titanEvent.from, titanEvent.from + 2.5, t) * (1 - smooth(titanEvent.to - 0.6, titanEvent.to, t)) : 0;
    let shockAt = null;
    if (titanOn) {
      const next = titanEvent.strikes.find((second) => second > t) ?? 1e9;
      const last = titanEvent.strikes.findLast((second) => second <= t) ?? -99;
      const lift = next - t < 0.24 ? 1 - ((t - (next - 0.24)) / 0.24) ** 2.2
        : last < 0 ? mix(0.4, 1, smooth(titanEvent.from + 2.5, Math.min(next - 0.3, titanEvent.from + 4.8), t)) : mix(0, 1, smooth(last + 0.15, Math.min(last + 1.2, next - 0.3), t));
      pose(titanPose, {lift: [lift, lift], drop: (1 - titanGrown) * 1.6 + Math.exp(-(t - last) * 5) * 0.55, lean: -0.1 * lift + 0.08, nod: 0.12 - 0.3 * lift, feet: [[0, 0.7], [0, -0.7]], wide: 2.4});
      const size = mix(5, TITAN, titanGrown);
      root.compose(vector.set(0, 0, plan.titanZ), quaternion.identity(), scale.setScalar(size));
      titanParts.forEach((mesh, place) => mesh.matrix.multiplyMatrices(root, titanPose[place]));
      titanSlit.matrix.multiplyMatrices(root, titanPose[2]);
      titanSkin.start();
      titanSkin.put(matrix.multiplyMatrices(root, titanPose[13]), {aAge: (t - last) * 0.5, aPower: 1, aWake: 1});
      titanSkin.finish();
      if (t - last < 1.6) bigCrowns.put(matrix, {aAge: (t - last) * 0.42, aPower: 1.15, aSeed: last});
      // those that climb: from the ground in an arc to their place, then hanging there, striking
      clingList.forEach((one, number) => {
        const share = smooth(titanEvent.from + one.late * 2.4, titanEvent.from + one.late * 2.4 + 2.0, t);
        const holder = titanParts[one.place].matrix;
        const spot = vector.copy(one.spot).applyMatrix4(holder);
        const out = scale.copy(one.out).transformDirection(holder);
        spot.addScaledVector(out, 1.6);
        spot.lerpVectors(start.set(one.from.x, 0, one.from.z + plan.titanZ), finish.copy(spot), share);
        spot.y += Math.sin(Math.PI * share) * 46;
        euler.set(one.lean * share - out.y * 0.5, Math.atan2(out.x, out.z), one.lean * 0.7, "YXZ");
        const mesh = clingers[(t - last < 0.2 || (beat.age < 0.12 && number % 3 === 0)) ? 1 : 0];
        mesh.setMatrixAt(mesh.count, matrix.compose(spot.setY(spot.y - one.size * 7), quaternion.setFromEuler(euler), sphere.center.setScalar(one.size)));
        mesh.count += 1;
      });
      for (const mesh of clingers) mesh.instanceMatrix.needsUpdate = true;
      const age = t - last;
      if (last > 0) {
        SKY_UNIFORMS.ringAge.value = age;
        SKY_UNIFORMS.ringRed.value = Math.exp(-age * 1.6);
        SKY_UNIFORMS.ringWay.value.set(0, 190, plan.titanZ).sub(camera.position).normalize();
        shockAt = [0, plan.titanZ, age, 2.2];
      }
      SKY_UNIFORMS.deckHole.value = 120;
      sky.deck.set(0, plan.titanZ);
    } else {
      sky.deck.visible = false;
    }
    if (marching) shockAt = [camera.position.x * 0.3, hz - 20, beat.age, 1.3];
    if (flooding && floodAge < 2) shockAt = [0, hz, floodAge * 0.6, 1.8];
    FORT_UNIFORMS.shock.value.set(...(shockAt ?? [0, 0, 100, 0]));

    for (const mesh of [nearSkins, farSkins, crowns, bigCrowns]) mesh.finish();

    // 9. The fortress: the red runs out, climbs, boils on the bass; the walls crack, belly out and fall
    FORT_UNIFORMS.flow.value = t < 14 ? t * 1.2 : mix(17, 100, smooth(14, 47, t)) + smooth(47, 99, t) * 140 + smooth(99, 101, t) * 300;
    FORT_UNIFORMS.boil.value = clamp(now.bass * 1.5 - 0.25) * smooth(20, 40, t) * (isEnd ? 0 : 1);
    FORT_UNIFORMS.climb.value = isEnd ? 0.12 : 0.2 * smooth(30, 50, t) + 0.3 * smooth(70, 99, t) + 0.5 * smooth(99, 103, t);
    FORT_UNIFORMS.crack.value = 0.12 * smooth(20, 26, t) + 0.14 * smooth(47, 50, t) + 0.14 * smooth(73, 76, t) + 0.16 * smooth(99, 101, t) + 0.16 * smooth(127, 131, t) + 0.28 * smooth(plan.march.from, plan.march.from + 2, t);
    FORT_UNIFORMS.redShine.value = look.red * (0.75 + kick * 0.45) * (isEnd ? 0.3 : 1);
    const fallAt = plan.march.from + 2.6;
    const bend = marching ? Math.exp(-beat.age * 4.5) * Math.cos(beat.age * 21) * smooth(plan.march.from, plan.march.from + 2, t) : kick * 0.05 * smooth(99, 101, t);
    fort.show(t, {fallAt, bend});
    SKY_UNIFORMS.fire.value = look.fire * (0.85 + kick * 0.3);

    // braziers on the standing walls, and the smoke and dust of the fallen ones
    const flameColour = colourA.set(0xff6a14);
    fort.segmentList.forEach((spot, number) => {
      const age = t - (fallAt + spot.fallAfter);
      if (age < 0 || !Number.isFinite(age)) {
        const inward = [Math.sin(spot.yaw), Math.cos(spot.yaw)];
        flames.put(spot.x - inward[0] * 6, WALL_HIGH + 4.5, spot.z - inward[1] * 6, 5 + kick * 2, flameColour, 0.8, number * 3.7);
      } else if (age > 0.3 && age < 9) {
        // fire breaks out of the torn joint, then the dust of the fall rolls out
        if (age < 2.2) {
          for (let jet = 0; jet < 3; jet += 1) flames.put(spot.x + (spot.z * (jet - 1) * 9) / YARD, 3, spot.z - (spot.x * (jet - 1) * 9) / YARD, 9 * Math.sin((Math.PI * age) / 2.2), flameColour, 0.6, number + jet);
        }
        if (age > 1.2) {
          puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(0.42);
          for (let puff = 0; puff < 3; puff += 1) smoke.put(spot.x * (1.08 + puff * 0.04) + (puff - 1) * 9, 6 + (age - 1.2) * (3 + puff * 2), spot.z * (1.08 + puff * 0.04), 24 + (age - 1.2) * 9 + puff * 6, puffColour, 0.6 * (1 - smooth(4, 9, age)), number + puff);
        }
      }
    });

    // 10. One guest a view, by how loud the song is and by chance
    const loud = now.intensity > 0.45;
    const state = plan.lookAt(t).name;
    const guest = isEnd || titanOn || flooding ? "none" : state === "white" ? "beams" : state === "magenta" ? "smoke"
      : (loud ? ["beams", "vents", "smoke"] : ["smoke", "embers", "beams"])[Math.floor(shot.pick * 3)];
    sky.beams.list.forEach((beam, number) => {
      beam.visible = guest === "beams" && shot.type !== "inside" && shot.type !== "top";
      const side = number % 2 ? 1 : -1;
      beam.position.set(side * (YARD - 8), WALL_HIGH, -YARD + 30 + Math.floor(number / 2) * 68);
      beam.rotation.set(0.35 * Math.sin(t * 0.7 + number * 2.1), 0, side * (0.45 + 0.3 * Math.sin(t * 0.53 + number)) + side * kick * 0.06);
    });
    sky.beams.material.uniforms.power.value = 0.17 + kick * 0.16;
    for (let number = 0; number < 36 && guest === "smoke" && shot.type !== "inside"; number += 1) {
      const rise = (t * (0.05 + (number % 5) * 0.008) + number * 0.137) % 1;
      puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(0.55);
      const side = number % 2 ? 1 : -1;
      smoke.put(side * (30 + (number * 17) % 85), 3 + rise * 55, hz - 25 - (number * 29) % 130, 14 + rise * 30, puffColour, 0.42 * Math.sin(Math.PI * rise), number);
    }
    for (let number = 0; number < 14 && guest === "vents"; number += 1) {
      const side = number % 2 ? 1 : -1;
      const jet = Math.exp(-beat.age * 4) * ((beat.place + number) % 3 ? 0.35 : 1);
      flames.put(side * (19 + (number % 3) * 12.5), 1, hz - 6.5 - Math.floor(number / 2) * 13, 3 + jet * 9, colourA.set(0xff5a10), 0.4 + jet * 0.6, number);
    }
    // the gate: two fires beside the arch
    for (const side of [-1, 1]) flames.put(side * 13, 2.5, YARD - 7, 6 + kick, colourA.set(0xff7a20), isEnd ? 0.85 : 0.5, side * 5);
    smoke.finish();
    flames.finish();

    // 11. Embers: rising with the battle, falling like snow at the end
    const embers = sky.embers.material.uniforms;
    embers.middle.value.set(camera.position.x, 0, camera.position.z - 30);
    embers.rise.value = isEnd ? -0.75 : 1.4 + now.intensity * 2;
    embers.power.value = isEnd ? 1.3 : guest === "embers" ? 1.4 : 0.55 + look.fire * 0.5;
    embers.box.value.set(titanOn ? 320 : 80, titanOn ? 220 : 55, titanOn ? 320 : 80);
    embers.height.value = renderer.getSize(new THREE.Vector2()).y;
    sparks.show(t);
    sparks.visible = !isEnd && !titanOn;

    // 12. The one last drop
    const dropAge = t - plan.lastSoft;
    if (isEnd && dropAge >= 0) {
      const top = DRUM.centre.clone().addScaledVector(DRUM.normal, 0.2).applyMatrix4(heroChest);
      matrix.compose(top, quaternion.identity(), scale.setScalar(0.55));
      bigCrowns.put(matrix, {aAge: Math.min(dropAge * 0.45, 0.6), aPower: 0.8, aSeed: 2});
      bigCrowns.finish();
    }
    drop.visible = isEnd && dropAge >= 0;
    if (drop.visible) {
      drop.position.copy(DRUM.centre).applyMatrix4(heroChest);
      drop.position.y += 9.5 * (1 - Math.exp(-dropAge * 1.6));
      drop.position.z += 1.2 * (1 - Math.exp(-dropAge * 1.6));
      drop.scale.set(0.62, 0.62 * (1 + 0.9 * Math.exp(-dropAge * 3)) + 0.06 * Math.sin(t * 9), 0.62);
    }

    // 13. Lamps that stand where the view looks
    const towards = titanOn ? vector.set(0, 110, plan.titanZ) : vector.set(0, 9, isEnd ? YARD : shot.type === "climb" || shot.type === "marchWall" ? hz - 40 : hz);
    const wide = titanOn ? 260 : 75;
    key.target.position.copy(towards);
    key.position.copy(towards).add(scale.set(0.55, 0.85, 0.65).multiplyScalar(wide * 1.7));
    const shadow = key.shadow.camera;
    shadow.left = shadow.bottom = -wide;
    shadow.right = shadow.top = wide;
    shadow.far = wide * 4;
    shadow.updateProjectionMatrix();
    back.target.position.copy(towards);
    const behind = scale.subVectors(towards, camera.position).setY(0).normalize();
    back.position.copy(towards).add(sphere.center.set(behind.x * 60 - behind.z * 25, 38, behind.z * 60 + behind.x * 25));
    const flash = Math.exp(-heroHand.age * 9) * heroHand.power;
    if (shot.type === "inside") {
      // under the skin: the light comes through it and lies on the staves
      lamp.position.copy(DRUM.centre).addScaledVector(DRUM.normal, -0.75).applyMatrix4(heroChest);
      lamp.intensity = 4 + 14 * flash;
    } else {
      lamp.position.set(0, 13, hz + 6);
      lamp.intensity = heroShown ? 18 + 200 * flash : 0;
    }
    torch.position.set(shot.side * 40, 22, hz - 34);
    torch.intensity = isEnd || titanOn ? 0 : 130 + kick * 260;

    LIQUID_UNIFORMS.fogColour.value.copy(scene.fog.color);
    LIQUID_UNIFORMS.fogThick.value = scene.fog.density;
    LIQUID_UNIFORMS.glowUp.value = (0.82 + kick * 0.3) * mix(1, 1.15, look.red - 1);
    stage.bloom.strength = 0.46 + kick * 0.14 + (flooding && floodAge < 0.6 ? 0.5 * (1 - floodAge / 0.6) : 0) + Math.exp(-strikeAge * 5) * 0.55;
    stage.render(t, now.drop + Math.exp(-strikeAge * 6) + (marching ? kick * 0.4 : 0));
  }

  const drop = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshPhysicalMaterial({color: 0x9a0008, emissive: 0x7a0004, emissiveIntensity: 1.6, roughness: 0.05, metalness: 0.1, clearcoat: 1}));
  drop.visible = false;
  scene.add(drop);

  // for the checks: how far the first drummer's hammers are from the skin, and where its feet stand in the world
  function probe(t) {
    const walk = plan.walk(t);
    const hand = readKinds(t, plan.beatAt(t))[0];
    const contact = placeHammer(new THREE.Vector3(), 1, 0);
    const spot = placeHammer(new THREE.Vector3(), 1, hand.lift[1]);
    return {gap: spot.distanceTo(contact), feet: walk.feet.map((foot) => [foot.y, HERO_Z + foot.z]), body: HERO_Z + walk.body, chest: CHEST_HIGH, hits: hitDict.beat.length};
  }

  return {draw, probe, plan: {flood: plan.flood, events: plan.eventList.map(({name, from, to}) => ({name, from, to})), endAt: plan.endAt, lastSoft: plan.lastSoft,
                              titanStrikes: plan.titan.strikes, shots: plan.shotList.map((shot) => [+shot.from.toFixed(2), shot.type])}};
}
