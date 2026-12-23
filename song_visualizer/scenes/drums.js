// "Blood Riot": an army of iron war drummers in a fortress of black iron. One stands alone, then ten, a hundred, ten thousand.
// Kick, snare and hat drummers strike their own instruments exactly on their beats, and the red leaps up as light in glass; it runs
// through wide channels and climbs the walls, which crack. A row of long drums before them is the equalizer, a jet for each band. In the
// loudest places all skins throw one wave that drowns the yard; the army stamps the walls to pieces in a white dawn; and the drummers
// climb together into a titan as high as the clouds. At the end the first one stands alone in the open gate, and one soft hit lifts one
// last drop.
import * as THREE from "three";
import {buildFort, FORT_UNIFORMS, WALL_HIGH} from "../kit/drums-fort.js";
import {buildColumns, buildCrowns, buildFlood, buildSkins, LIQUID_UNIFORMS} from "../kit/drums-liquid.js";
import {HERO_Z, planSong, YARD} from "../kit/drums-plan.js";
import {buildIronMaterial, buildNamePlate, buildPartDict, buildPose, buildSlit, CHEST_HIGH, DRUM, PARTS, placeHammer, pose} from "../kit/drums-rig.js";
import {buildCards, buildSky, SKY_UNIFORMS} from "../kit/drums-sky.js";
import {buildTitan, TITAN_DRUM} from "../kit/drums-titan.js";
import {buildBirds, buildBolts, buildFarLights, buildLitter, buildSlabs, buildWreck} from "../kit/drums-wreck.js";
import {buildSurround} from "../kit/maw-light.js";
import {buildPile} from "../kit/maw-parts.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

const SPACE_X = 12.5, SPACE_Z = 13;                 // between the drummers of the yard
const FIELD = 700;                                  // how far the army outside the walls stands
const COLUMNS = 24;
const SIZES = [0.86, 1, 1.17];                      // not all drummers are as tall

// the light of each stretch: sky (zenith, horizon, cloud, lit cloud), haze, the lamp in front and where it stands, the rim from behind,
// the two sides of the fill, the line of light on iron, embers, how strongly the red glows and the fires light the walls
const LOOKS = {
  steel: {zenith: 0x040a18, horizon: 0x2d5b84, cloud: 0x0c1a2e, lit: 0x5b8fbe, haze: 0.0034, key: [0xdcecff, 2.4], sun: [0.55, 0.85, 0.65], back: [0x7fc4ff, 3.2], hemi: [0x6f92c0, 0x181418, 0.9], rim: 0x1b4d78, ember: 0x9fc8ff, red: 1, torch: 1},
  torch: {zenith: 0x0b0a1a, horizon: 0x8a3f1c, cloud: 0x1f1420, lit: 0xd0743a, haze: 0.0033, key: [0xffd8a8, 2.8], sun: [0.55, 0.85, 0.65], back: [0x5aa0ff, 2.8], hemi: [0x6a6a88, 0x2a160c, 0.85], rim: 0x6a2c0a, ember: 0xff7a20, red: 1, torch: 1},
  magenta: {zenith: 0x10061c, horizon: 0x8c2a7a, cloud: 0x24102e, lit: 0xd255b0, haze: 0.0036, key: [0xfff0fa, 2.4], sun: [0.55, 0.85, 0.65], back: [0xff5ad0, 3.6], hemi: [0x8a60b0, 0x1c0c20, 0.9], rim: 0x5c1a62, ember: 0xff5ac0, red: 1, torch: 1},
  search: {zenith: 0x010312, horizon: 0x10246a, cloud: 0x050a2a, lit: 0x4666c0, haze: 0.0031, key: [0xf2f6ff, 1.7], sun: [0.55, 0.85, 0.65], back: [0xf6faff, 2.2], hemi: [0x2438b0, 0x030520, 0.95], rim: 0x2c4cb4, ember: 0xcfe0ff, red: 1.15, torch: 0.1},
  white: {zenith: 0x070b14, horizon: 0x66768c, cloud: 0x151b28, lit: 0xaebbd0, haze: 0.0034, key: [0xf4f7ff, 1.9], sun: [0.55, 0.85, 0.65], back: [0xdfe9ff, 2.0], hemi: [0x8c9ab4, 0x1c1a1c, 0.85], rim: 0x3c4a62, ember: 0xdfe8ff, red: 1, torch: 1},
  ruby: {zenith: 0x14030a, horizon: 0x8a1626, cloud: 0x24060e, lit: 0xd23a40, haze: 0.0030, key: [0xffd0c8, 2.8], sun: [0.55, 0.85, 0.65], back: [0xff4a50, 3.6], hemi: [0x9a4a5a, 0x22060a, 0.9], rim: 0x6a0c14, ember: 0xff4040, red: 1.3, torch: 0.6},
  // ice blue night, the drums the only red
  ice: {zenith: 0x020a1c, horizon: 0x3c78b0, cloud: 0x0a1c38, lit: 0x8ab8e8, haze: 0.0024, key: [0xd8f0ff, 2.2], sun: [-0.7, 0.55, 0.45], back: [0x8ae4ff, 2.8], hemi: [0x6aa8e0, 0x0a1420, 0.85], rim: 0x1c5a8a, ember: 0xbfe8ff, red: 0.45, torch: 0.25},
  // violet, with gold from the side
  gold: {zenith: 0x10082c, horizon: 0x503496, cloud: 0x1a0e40, lit: 0xffc461, haze: 0.0030, key: [0xffc050, 4.0], sun: [0.9, 0.5, 0.3], back: [0x8a60ff, 4.0], hemi: [0x6a4ac0, 0x2a1a06, 0.8], rim: 0x8a5a10, ember: 0xffd060, red: 0.55, torch: 1},
  // black: only the drums glow
  void: {zenith: 0x000001, horizon: 0x050609, cloud: 0x010102, lit: 0x0a0c12, haze: 0.0028, key: [0x8090b0, 0.12], sun: [0.55, 0.85, 0.65], back: [0x6a7898, 0.9], hemi: [0x20242e, 0x060202, 0.18], rim: 0x2a0303, ember: 0xff2a10, red: 1.5, torch: 0.12},
  // storm green with white lightning
  storm: {zenith: 0x03100c, horizon: 0x3c8a68, cloud: 0x0a2018, lit: 0x8ad8b0, haze: 0.0033, key: [0xd8ffec, 2.0], sun: [-0.5, 0.8, 0.5], back: [0x6affc0, 3.2], hemi: [0x60a888, 0x08140e, 0.9], rim: 0x125a40, ember: 0xa8ffd8, red: 0.6, torch: 0.5},
  // white dawn, the sun low: black walls, red skins, long shadows
  march: {zenith: 0x3d5c90, horizon: 0xd8c4a8, cloud: 0x77748a, lit: 0xf4e0c4, haze: 0.0012, key: [0xffe6bc, 3.6], sun: [0.95, 0.22, 0.34], back: [0xfff0dc, 2.4], hemi: [0x7f94bc, 0x3a2c24, 0.7], rim: 0x4a3e30, ember: 0xffe0b0, red: 0.16, torch: 0.1},
  // the titan: a cold slate night, so that he and his red drum stand against it
  titan: {zenith: 0x050b1a, horizon: 0x4a6a94, cloud: 0x101a30, lit: 0x9ab4d8, haze: 0.0007, key: [0xffe2c0, 3.4], sun: [0.75, 0.55, 0.55], back: [0xbfdcff, 4.6], hemi: [0x6a86b8, 0x14100e, 0.95], rim: 0x3a6a9a, ember: 0xffb070, red: 0.6, torch: 0.3},
  ash: {zenith: 0x0a1018, horizon: 0x8c8f9c, cloud: 0x1c222c, lit: 0xc9bfb8, haze: 0.0040, key: [0xd8e0f0, 2.0], sun: [0.55, 0.85, 0.65], back: [0xffd8b8, 3.0], hemi: [0x8a94a8, 0x1c1614, 0.85], rim: 0x444c60, ember: 0xff9a50, red: 0.7, torch: 0.8},
};

const SLITS = [new THREE.Color(1, 0.34, 0.06), new THREE.Color(0.85, 0.9, 1), new THREE.Color(1, 0.72, 0.16)];

// A drummer far away: a few blocks, its hammers up or down
function buildTiny(isDown) {
  const pile = buildPile();
  const block = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  for (const side of [-1, 1]) {
    pile.add(block(1.7, 6.2, 1.9), "iron", {at: [side * 1.9, 3.3, 0]});
    pile.add(block(2.1, 0.9, 3.2), "dark", {at: [side * 1.9, 0.45, 0.4]});
    pile.add(block(3.0, 1.9, 2.8), "steel", {at: [side * 4.1, 11.4, -0.2], turn: [0, 0, side * -0.4], shade: 0.6});
    const hand = isDown ? [side * 1.4, 10.2, 3.6] : [side * 6.0, 15.2, 2.2];
    pile.add(block(1.3, 4.6, 1.3), "iron", {at: [(side * 4.0 + hand[0]) / 2, (11 + hand[1]) / 2, hand[2] / 2], turn: [hand[2] / 5, 0, isDown ? side * 1.2 : side * -0.45]});
    pile.add(block(2.3, 1.8, 1.8), "steel", {at: hand});
  }
  pile.add(block(4.8, 5.0, 3.4), "iron", {at: [0, 9.2, -0.9]});
  pile.add(block(2.2, 2.2, 2.3), "iron", {at: [0, 13.2, 0]});
  pile.add(new THREE.CylinderGeometry(2.6, 2.3, 1.8, 10), "red", {at: [0, 8.2, 2.7], turn: [0.64, 0, 0]});

  return pile.finish(null, {shadow: false}).geometry;
}

export function buildDrums({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 44, glow: 0.52, glowRadius: 0.55, glowFrom: 0.82, tallWider: 1.35, contrast: 0.28});
  const {scene, camera, isTall} = stage;
  camera.far = 9000;
  const plan = planSong(song, random);
  const seed = Math.floor(random() * 1e6);
  const chance = buildRandom(seed + 1);
  const {march, titan: titanEvent, flood: floodEvent} = plan;
  // the wall that bursts towards the lens: three segments of one side, where the army is then
  const wreckSide = seed % 2 ? 1 : -1;
  const burstAt = plan.snap(march.from + 6.4);       // late enough that the wall is seen to swell with six steps before it gives way
  const fallAt = burstAt + 0.7;

  // ---------- the world ----------
  const fort = buildFort(seed + 2);
  const sky = buildSky(buildRandom(seed + 3));
  const smoke = buildCards(1800);
  const flames = buildCards(600, {flame: true, screen: {within: LIQUID_UNIFORMS.within, peopled: LIQUID_UNIFORMS.peopled}});
  scene.add(fort, sky.group, smoke, flames);
  scene.fog = new THREE.FogExp2(0x2d5b84, 0.0034);

  const burstNear = HERO_Z + plan.walk(burstAt).body - 40;
  const gone = new Set(fort.segmentList.map((spot, number) => ({spot, number})).filter(({spot}) => Math.abs(spot.x - wreckSide * YARD) < 1)
    .sort((one, two) => Math.abs(one.spot.z - burstNear) - Math.abs(two.spot.z - burstNear)).slice(0, 3).map(({number}) => number));
  const wreckZ = [...gone].reduce((sum, number) => sum + fort.segmentList[number].z, 0) / gone.size;
  const wreck = buildWreck(buildRandom(seed + 5));
  const slabs = buildSlabs(buildRandom(seed + 6), 700);
  scene.add(wreck, slabs);

  const surroundDict = Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => [name, buildSurround(renderer, {top: look.zenith, middle: look.horizon, low: 0x08070a,
    lamps: [[0.6, 0.5, look.key[0], name === "void" ? 0.2 : 3.2, 14, 18], [-2.4, 0.3, look.back[0], name === "void" ? 1 : 4.5, 8, 26], [2.2, 0.15, look.back[0], name === "void" ? 0.3 : 2.6, 22, 6],
            [-0.8, 0.75, 0xffffff, name === "void" ? 0.1 : 1.4, 20, 8], [3.14, -0.12, 0xff2a10, 1.2, 40, 5]]})]));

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
  const sunWay = new THREE.Vector3();

  // a white sheet over the view for the moment a great blow lands
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false, depthTest: false, uniforms: {much: {value: 0}},
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform float much; void main() { gl_FragColor = vec4(1.0, 0.95, 0.9, much); }"}));
  flash.frustumCulled = false;
  flash.renderOrder = 30;
  scene.add(flash);

  // ---------- the drummers ----------
  const metalUniforms = {rimColour: {value: new THREE.Color()}};
  const metal = buildIronMaterial(metalUniforms);
  const slitMaterial = new THREE.MeshBasicMaterial({color: 0xffffff});
  const slitShape = buildSlit();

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
    group.put = (kind, matrixList, root, wake, head = kind) => {
      tint.setScalar(mix(0.42, 1, wake));
      PARTS.forEach((name, place) => {
        const list = meshDict[name];
        add(list[list.length > 1 ? (name === "head" ? head : kind) : 0], world.multiplyMatrices(root, matrixList[place]), tint);
      });
      add(slits, world.multiplyMatrices(root, matrixList[2]), tint.copy(SLITS[head]).multiplyScalar(0.05 + wake ** 3 * 3.2));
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
  const nearTroop = buildTroop(buildPartDict(true), 70, {shadow: true});
  const farTroop = buildTroop(buildPartDict(false), 420, {shadow: false});

  const tinyList = [false, true].map((isDown) => {
    const mesh = new THREE.InstancedMesh(buildTiny(isDown), metal, 10500);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  });

  const nearSkins = buildSkins(72, 40, 72);
  const farSkins = buildSkins(900, 8, 20);
  const crowns = buildCrowns(520);
  const bigCrowns = buildCrowns(48, {around: 170, up: 18, drops: 90});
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
  const army = [{x: 0, z: HERO_Z, kind: 0, yard: true, size: 1, head: 0}];
  const recruit = (x, z, yard) => {
    const kind = Math.floor(chance() * 3);
    army.push({x, z, kind, yard, size: Math.floor(chance() * 3), head: chance() < 0.7 ? kind : Math.floor(chance() * 3)});
  };
  for (let j = 0; j < 15; j += 1) {
    for (let i = -13; i <= 13; i += 1) recruit(i * SPACE_X + (chance() - 0.5) * 2.4, 21 - j * SPACE_Z + (chance() - 0.5) * 3, true);
  }
  for (let z = -FIELD; z <= FIELD; z += 14) {
    for (let x = -FIELD; x <= FIELD; x += 14) {
      if (Math.abs(x) < YARD + 12 && Math.abs(z) < YARD + 12) continue;
      recruit(x + (chance() - 0.5) * 4, z + (chance() - 0.5) * 4, false);
    }
  }
  army[0].size = 1;
  for (const one of army.slice(1)) one.size = SIZES[one.size];
  const far_ = (one) => Math.hypot(one.x, (one.z - HERO_Z) * 1.25);
  army.sort((one, two) => (two.yard ? 1 : 0) - (one.yard ? 1 : 0) || far_(one) - far_(two));
  army.forEach((one, rank) => { one.wake = plan.wakeAt(rank); });

  // ---------- the titan, what passes before him, the far lights, the litter of the yard ----------
  plan.titanZ = -34;
  const moonUniforms = {rimColour: {value: new THREE.Color()}};
  const titan = buildTitan(metal, buildIronMaterial(moonUniforms), buildRandom(seed + 7));
  titan.position.set(0, 0, plan.titanZ);
  const birds = buildBirds(buildRandom(seed + 8));
  const farLights = buildFarLights(army.filter((one, number) => !one.yard && number % 2 === 0), buildRandom(seed + 9));
  const litter = buildLitter(buildRandom(seed + 10), metal);
  const bolts = buildBolts(buildRandom(seed + 11));
  scene.add(titan, birds, farLights, litter, ...bolts);

  // the titan's own drum lights his side that the moon leaves dark
  const drumLight = new THREE.PointLight(0xff2a0c, 0, 520, 1.0);
  drumLight.position.copy(TITAN_DRUM.centre).addScaledVector(TITAN_DRUM.normal, 46).add(new THREE.Vector3(-20, 0, plan.titanZ));
  scene.add(drumLight);

  // ---------- the drummers in the wave of the flood: drawn alone on a layer of their own, and seen through it ----------
  const waveTroop = buildTroop(buildPartDict(false), 30, {shadow: false});
  const waveSkins = buildSkins(30, 8, 20);
  scene.add(waveSkins);
  for (const part of [...waveTroop.children, waveSkins]) part.layers.set(1);
  const clearBefore = new THREE.Color();

  // ---------- the light of the jets: seen bent through the glass, thrown on the floor, and on the iron round them ----------
  const drawn = renderer.getDrawingBufferSize(new THREE.Vector2());
  const behind = new THREE.WebGLRenderTarget(Math.ceil(drawn.x / 2), Math.ceil(drawn.y / 2), {type: THREE.HalfFloatType});
  LIQUID_UNIFORMS.behind.value = behind.texture;
  LIQUID_UNIFORMS.seenSize.value.copy(drawn);
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vAt; varying vec3 vColour; void main() { vAt = position.xz; vColour = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vAt; varying vec3 vColour; void main() { float near_ = max(0.0, 1.0 - dot(vAt, vAt)); gl_FragColor = vec4(vColour * near_ * near_, 1.0); }"}), COLUMNS);
  pools.setColorAt(0, new THREE.Color());
  pools.frustumCulled = false;
  pools.renderOrder = 1;
  const jetLights = [-1, 1].map((side) => Object.assign(new THREE.PointLight(0xff4a14, 0, 75, 1.3), {userData: {side}}));
  scene.add(pools, ...jetLights);
  const within = new THREE.WebGLRenderTarget(behind.width, behind.height, {type: THREE.HalfFloatType});
  LIQUID_UNIFORMS.within.value = within.texture;
  for (const light of [hemi, key, back, lamp, torch, drumLight, ...jetLights]) light.layers.enable(1);

  // ---------- sparks where the first drummer strikes ----------
  const sparkList = [];
  for (const [number, list] of plan.strikeDict[0].entries()) {
    for (const t of list) {
      if (t >= plan.endAt) continue;
      sparkList.push({t, x: (number ? 1 : -1) * 1.4, y: 9.4, z: HERO_Z + plan.walk(t).body + 4.1, colour: 0xff5a1c, count: 16, speed: 13, life: 0.55, size: 0.5, lift: 0.8});
    }
  }
  const sparks = buildSparks(sparkList, buildRandom(seed + 4), {drag: 2.5, fall: 22});
  scene.add(sparks);

  // ---------- small helpers ----------
  const poseCache = new Map();
  const root = new THREE.Matrix4(), matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion(), euler = new THREE.Euler();
  const vector = new THREE.Vector3(), scale = new THREE.Vector3(), sphere = new THREE.Sphere(), frustum = new THREE.Frustum();
  const heroPose = buildPose();
  const colourA = new THREE.Color(), colourB = new THREE.Color(), puffColour = new THREE.Color();

  function mixLook(state) {
    const one = LOOKS[state.from], two = LOOKS[state.name], share = state.share;
    const blend = (a, b, into = new THREE.Color()) => into.set(a).lerp(colourB.set(b), share);
    blend(one.zenith, two.zenith, SKY_UNIFORMS.zenith.value);
    blend(one.horizon, two.horizon, SKY_UNIFORMS.horizon.value);
    blend(one.cloud, two.cloud, SKY_UNIFORMS.cloud.value);
    blend(one.lit, two.lit, SKY_UNIFORMS.lit.value);
    scene.fog.color.copy(SKY_UNIFORMS.horizon.value).multiplyScalar(state.name === "march" ? 0.78 : 0.55);
    scene.fog.density = mix(one.haze, two.haze, share) * 0.78;
    scene.background.copy(SKY_UNIFORMS.horizon.value);
    blend(one.key[0], two.key[0], key.color);
    blend(one.back[0], two.back[0], back.color);
    blend(one.hemi[0], two.hemi[0], hemi.color);
    blend(one.hemi[1], two.hemi[1], hemi.groundColor);
    key.intensity = mix(one.key[1], two.key[1], share);
    back.intensity = mix(one.back[1], two.back[1], share);
    hemi.intensity = mix(one.hemi[2], two.hemi[2], share) * 1.15;
    sunWay.set(...one.sun).lerp(scale.set(...two.sun), share).normalize();
    blend(one.rim, two.rim, metalUniforms.rimColour.value);
    scene.environment = surroundDict[share < 0.5 ? state.from : state.name];
    scene.environmentIntensity = 1.1;
    blend(one.ember, two.ember, sky.embers.material.uniforms.colour.value);
    FORT_UNIFORMS.torchShine.value = mix(one.torch, two.torch, share);
    return {red: mix(one.red, two.red, share)};
  }

  // the three hammers' heights at a moment: every strike is led by one arm, the other comes half as high
  function readKinds(t, beat) {
    return [0, 1, 2].map((kind) => {
      const reach = kind === 2 ? 0.72 : 1;
      const lift = [0, 1].map((hand) => {
        const list = plan.strikeDict[kind][hand];
        const read = plan.readHammer(list, t, reach);
        const lead = kind === 0 ? (list.indexOf(read.next) + hand) % 2 === 0 : true;
        return {lift: read.lift * (lead ? 1 : 0.5), age: read.age};
      });
      const age = Math.min(lift[0].age, lift[1].age);
      return {lift: [lift[0].lift, lift[1].lift], age, power: kind === 0 ? 0.6 + 0.4 * beat.s : kind === 1 ? 0.85 : 0.7};
    });
  }

  // the pose of an army drummer: the same for all of a kind and height that are as far awake and in the same wave
  function troopPose(kind, level, size, wave, hand, walk) {
    const code = `${kind} ${level} ${size} ${wave}`;
    let found = poseCache.get(code);
    if (!found) poseCache.set(code, found = {matrixList: buildPose(), frame: -1});
    if (found.frame !== walk.frame) {
      const wake = level / 10;
      const much = [1, 0.74, 0.48][wave];              // a wave of high and low hammers runs through the ranks, all landing on the beat
      const lift = [hand.lift[0] * much, hand.lift[1] * much];
      pose(found.matrixList, {kind, lift, wake, drop: walk.drop * wake, lean: (walk.isWalking ? 0.09 : 0.03) + 0.05 * (1 - (lift[0] + lift[1]) / 2),
                              twist: (lift[0] - lift[1]) * 0.42, nod: 0.1 - 0.16 * (lift[0] + lift[1]) / 2,
                              // the feet stand in the yard's measure: a taller drummer takes them in its own, so that none slides
                              feet: walk.feet.map(([y, z]) => [y / size, z / size]), wide: 1.9});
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
    const around = (angle, radius, high, look, fov) => aimCamera([look[0] + Math.sin(angle) * radius * far, high, look[2] + Math.cos(angle) * radius * far], look, fov);
    const tz = plan.titanZ;
    // where the walls still stand, the titan is seen from over them
    const over = (x, y, z) => [x, titanEvent.from < march.from && (Math.abs(z) > YARD - 12 || Math.abs(x) > YARD - 12) ? Math.max(y, 96) : y, z];
    const ofChest = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(heroChest).toArray();
    camera.near = 0.6;
    switch (shot.type) {
      case "alone": around(s * (0.62 - u * 0.75), 47 - u * 14, 2.4 + u * 2, [0, 8.8, hz], 42); break;
      case "inside": {
        camera.near = 0.08;
        const roll = s * (u - 0.5) * 0.5;
        if (!isTall) {
          // from the floor of the drum straight up at its skin, turning slowly
          const eye = DRUM.centre.clone().addScaledVector(DRUM.normal, -1.84 + u * 0.22).add(vector.set(s * (0.35 - u * 0.25), 0, 0)).applyMatrix4(heroChest);
          const look = DRUM.centre.clone().addScaledVector(DRUM.normal, 0.2).applyMatrix4(heroChest);
          aimCamera(eye.toArray(), look.toArray(), 100, [Math.sin(roll), 0.6 * Math.cos(roll), -0.8 * Math.cos(roll)]);
          break;
        }
        // a tall picture is too narrow for that: from low in the drum across it, the skin above and the staves below
        const low = DRUM.centre.clone().addScaledVector(DRUM.normal, -1.75 + u * 0.2).add(vector.set(s * 0.25, -1.1, 1.45)).applyMatrix4(heroChest);
        const across = DRUM.centre.clone().addScaledVector(DRUM.normal, -0.4).add(vector.set(0, 0.42, -0.56)).applyMatrix4(heroChest);
        aimCamera(low.toArray(), across.toArray(), 70, DRUM.normal.toArray());
        break;
      }
      // the helmet's slit, close, from a little below
      case "slit": aimCamera([s * (5.5 - u * 2.5), 12.4 + u * 1.2, hz + (13 - u * 2.5) * far], [s * 0.2, 13.2, hz], 30); break;
      // beside the rim of the skin: the leading hammer comes down at the lens
      case "hammer": aimCamera(ofChest(s * (1.6 - u * 0.6), 4.0, 10.2 * far), ofChest(s * 3.0, 5.0, 1.0), 64); break;
      case "splash": around(s * (0.75 - u * 0.3), 22 - u * 3, 14 - u, [0, 10.4, hz + 2], 36); break;
      case "hero": around(s * (0.85 - u * 0.8), 31 - u * 5, 2.6, [0, 9.8, hz], 50); break;
      // over his shoulder onto the ranks behind him
      case "shoulder": aimCamera([s * (10 - u * 3), 18.5 - u * 1.5, hz + 12 * far], [s * -5, 6, hz - 30], 56); break;
      case "alongwall": aimCamera([s * (YARD - 9), 24 - u * 6, hz + 34 - u * 22], [s * (YARD - 72), 7, hz - 26], 56); break;
      case "waking": aimCamera([s * (30 - u * 14), 24 - u * 5, hz + 40 * far], [0, 5, hz - 22], 50); break;
      case "row": {
        const x = s * (60 - u * 30);
        aimCamera([x, 13, hz - 15 + 13 * far], [x - s * 30, 9, hz - 18], isTall ? 50 : 46);
        break;
      }
      case "feet": aimCamera([s * (6.2 - u * 1.5), 1.3 + u * 1.4, hz + (17 - u * 3) * far], [s * 0.6, 7.4, hz - 3], 68); break;
      case "rampart": aimCamera([s * (52 - u * 36), 34 - u * 9, Math.min(YARD - 8, hz + 58)], [0, 6, hz - 34], 52); break;
      case "piano": aimCamera([s * (18 - u * 28), 4.5 + u * 5, hz + 56 * far], [0, 12, hz], 48); break;
      case "orbit": around(s * (1.35 - u * 1.8), 34, 16 - u * 9, [0, 9.4, hz], 46); break;
      case "horizon": aimCamera([s * (44 - u * 34), 52 + u * 22, hz + 76], [0, 4, hz - 150], 54); break;
      case "floodRise": aimCamera([s * (50 - u * 16), 30 - u * 6, hz + 92 * far], [0, 19, hz - 40], 52); break;
      case "floodRush": aimCamera([s * (11 - u * 3), 9, hz + 58], [0, 17, hz - 6], 56); break;
      case "floodInside": around(s * (0.55 - u * 0.9), 31 - u * 6, 7 + u * 4, [0, 9.5, hz], 56); break;
      case "floodDrain": aimCamera([s * (34 - u * 10), 46, hz + 70 * far], [0, 5, hz - 30], 52); break;
      case "marchFeet": aimCamera([s * (8 - u * 3), 0.9 + u * 0.6, hz + (15.5 - u * 2) * far], [s * 0.5, 6.2, hz - 2], 76); break;
      // outside the wall, nearly in its line, so that it is seen from the side as it bellies out and falls this way
      case "marchWall": aimCamera([wreckSide * (YARD + 38 - u * 3), 9 + u * 10, wreckZ + (118 - u * 8) * far], [wreckSide * (YARD + 13), 21, wreckZ - 4], 47); break;
      case "marchAbove": aimCamera([s * (110 - u * 160), 500 + u * 90, 350 - u * 40], [0, 0, 30], isTall ? 58 : 41); break;
      case "titanClimb": aimCamera(over(s * (150 - u * 30), 12, tz + 205 * far), [0, 70 + u * 70, tz], 70); break;
      case "titanRise": aimCamera(over(s * (70 - u * 26), 7, tz + (196 + u * 14) * far), [0, 176, tz], 84); break;
      case "titanGather": aimCamera(over(s * (240 - u * 80), 30, tz + 420), [0, 178, tz], 54); break;
      case "titanStrike": aimCamera(over(s * (150 - u * 110), 16, tz + 340 - u * 20), [0, 190, tz], 64); break;
      case "titanSky": aimCamera([s * (430 - u * 130), 250 - u * 60, tz + 540], [0, 185, tz], 56); break;
      case "gate": aimCamera([s * (17 - u * 15), 4.5 + u * 5, YARD - (74 - u * 14) * far], [0, 12.5, YARD], 40); break;
      default: around(0, 40, 8, [0, 9, hz], 44);
    }
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  }

  // ---------- the titan's measures at a moment ----------
  function readTitan(t) {
    const strikes = titanEvent.strikes;
    const next = strikes.find((second) => second > t) ?? 1e9;
    const last = strikes.findLast((second) => second <= t) ?? -99;
    const isFirst = last < 0;
    const from = isFirst ? titanEvent.gatherFrom : last + 0.25;
    const coming = next < 1e8 ? clamp((t - from) / (next - 0.22 - from)) : 0;
    const down = next - t < 0.22 ? ((t - (next - 0.22)) / 0.22) ** 2.2 : 0;
    const rise = coming * coming * (3 - 2 * coming);
    const rest = isFirst ? mix(0.35, 0.3, smooth(titanEvent.from, titanEvent.gatherFrom, t)) : 0.3 * smooth(last + 0.1, last + 0.5, t);
    const raised = mix(rest, 1, rise) * (1 - down);
    const leadLeft = strikes.findIndex((second) => second > t) % 2 === 0;
    // the light goes out while he gathers himself, long before the first blow, shorter before the others
    const dark = next < 1e8 ? (isFirst ? smooth(titanEvent.gatherFrom, next - 0.4, t) * 0.8 : rise * 0.45) : 0;
    // between two blows the leading arm starts low and travels the whole way; the other stays down, and the trunk follows late
    const lead = isFirst ? raised : mix(0.05, 1, rise) * (1 - down), other = (isFirst ? raised * 0.22 : mix(0.24, 0.1, rise)) * (1 - down);
    const late = smooth(0.2, 1, coming) * (1 - down) * 0.5;
    return {lift: leadLeft ? [lead, other] : [other, lead], sink: rise * (1 - down) + Math.exp(-(t - last) * 4) * 0.7,
            turnBy: leadLeft ? -late : late, strike: t - last, shine: 1 - dark, swell: next < 1e8 ? rise : 0, last};
  }

  // ---------- one frame ----------
  function draw(t, now) {
    const shot = plan.shotAt(t);
    const beat = plan.beatAt(t);
    const kick = Math.exp(-beat.age * 8) * (0.4 + 0.6 * beat.s);
    const isEnd = shot.type === "gate";
    const walkState = plan.walk(t);
    const marching = t >= march.from && t < march.to;
    const titanOn = t >= titanEvent.from && t < titanEvent.to;
    const floodAge = t - floodEvent.from;
    const flooding = floodAge >= 0 && floodAge < floodEvent.to - floodEvent.from;
    const hz = isEnd ? YARD : HERO_Z + walkState.body;
    const lookState = plan.lookAt(t);
    const look = mixLook(lookState);
    const giant = titanOn ? readTitan(t) : null;
    const strikeAge = giant ? giant.strike : 99;
    SKY_UNIFORMS.time.value = t;
    LIQUID_UNIFORMS.time.value = t;
    FORT_UNIFORMS.time.value = t;

    // 1. The steps as each drummer makes them
    const walk = {frame: Math.round(t * 6000), isWalking: walkState.isWalking, drop: kick * (marching ? 0.85 : 0.34) + (walkState.isWalking ? 0.2 : 0),
                  feet: walkState.feet.map((foot) => [foot.y, foot.z - walkState.body])};
    const kindList = readKinds(t, beat);

    // 2. The first drummer: as the others, but the last view has one slow soft hit
    let heroHand = kindList[0];
    let heroWalk = walk;
    if (isEnd) {
      const rise = smooth(plan.lastSoft - 1.5, plan.lastSoft - 0.16, t);
      const lift = t < plan.lastSoft - 0.16 ? mix(0.3, 0.85, rise) : t < plan.lastSoft ? 0.85 * (1 - ((t - plan.lastSoft + 0.16) / 0.16) ** 2) : 0.22 * smooth(plan.lastSoft, plan.lastSoft + 0.7, t);
      // the other hammer hangs by the drum: two arms held level and alike would draw one shape of four limbs
      heroHand = {lift: [0, lift * 0.8], age: t >= plan.lastSoft ? t - plan.lastSoft : 9, power: 0.4};
      heroWalk = {drop: 0.1, feet: [[0, 0.5], [0, -0.5]], isWalking: false};
    }
    pose(heroPose, {lift: heroHand.lift, drop: heroWalk.drop, lean: heroWalk.isWalking ? 0.08 : 0.02, twist: (heroHand.lift[0] - heroHand.lift[1]) * 0.4,
                    nod: 0.08 - 0.14 * (heroHand.lift[0] + heroHand.lift[1]) / 2, feet: heroWalk.feet});
    // at the end he has turned round in the gate: the last drop is seen to leave the skin of his drum
    const heroRoot = new THREE.Matrix4().makeTranslation(0, 0, hz);
    if (isEnd) heroRoot.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    const heroChest = new THREE.Matrix4().multiplyMatrices(heroRoot, heroPose[1]);

    // 3. The view
    setView(shot, t, hz, heroChest);
    let shake = 0;
    if (marching) shake = Math.exp(-beat.age * 9) * (shot.type === "marchAbove" ? 4 : 0.9);
    shake += Math.exp(-strikeAge * 4) * 4.5 + (flooding && floodAge < 0.7 ? Math.exp(-floodAge * 5) * 1.2 : 0);
    camera.position.x += Math.sin(t * 71) * shake * 0.6;
    camera.position.y += Math.sin(t * 93 + 1) * shake;
    camera.position.y = Math.max(0.9, camera.position.y - (shot.type === "inside" ? 0 : kick * 0.12));
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const lensFov = isTall ? Math.min(95, camera.fov * 1.35) : camera.fov;
    const test = new THREE.PerspectiveCamera(lensFov, camera.aspect, camera.near, 9000);
    test.updateProjectionMatrix();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(test.projectionMatrix, camera.matrixWorldInverse));

    // from high above, the dawn haze would hide the fallen walls; a low sun draws long shadows over a calm floor
    const fromAbove = shot.type === "marchAbove";
    FORT_UNIFORMS.calm.value = fromAbove ? 1 : 0;
    if (fromAbove) {
      scene.fog.density *= 0.1;
      key.intensity *= 1.9;
      hemi.intensity *= 0.55;
      back.intensity *= 0.3;
      sunWay.set(0.86, 0.36, 0.36).normalize();
    }

    // 4. The flood
    let floodState = {};
    if (flooding) {
      const rise = 1 - (1 - clamp(floodAge / 1.1)) ** 3;
      const rush = clamp((floodAge - 2.3) / 2.7);
      const front = mix(hz - 62, hz + 150, rush ** 1.5);
      const level = 36 * smooth(2.4, 4.2, floodAge) * (1 - smooth(7.2, 9.2, floodAge));
      const inside = camera.position.y < level + 1 ? smooth(camera.position.z - 9, camera.position.z + 3, front) : 0;
      floodState = {high: 54 * rise * (1 - smooth(4.6, 5.4, floodAge)), front, curl: smooth(0.6, 1.4, floodAge) * (0.4 + rush), level, inside: inside * (1 - smooth(7.1, 7.8, floodAge)),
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
    slabs.start();
    for (const mesh of tinyList) mesh.count = 0;
    smoke.start();
    flames.start();
    const showOuter = t >= 143.9 && !isEnd;
    const titanGrown = titanOn ? smooth(titanEvent.from + 0.4, titanEvent.from + 3.2, t) : 0;
    const fallen = t > fallAt + 1.4;
    const visibleList = [];
    // seen from high above after the march, they stand in rings round the middle of the yard, and the red of their skins runs
    // outwards ring by ring on every beat
    if (fromAbove) {
      const beatLong = 60 / 136;
      for (let ring = 0; ring < 7; ring += 1) {
        const radius = 24 + ring * 19, much = Math.floor((Math.PI * 2 * radius) / 15.5);
        const age = (((beat.age - ring * 0.055) % beatLong) + beatLong) % beatLong;
        for (let number = 0; number < much; number += 1) {
          const a = ((number + (ring % 2) * 0.5) / much) * Math.PI * 2, kind = ring % 3;
          root.compose(vector.set(Math.sin(a) * radius, 0, Math.cos(a) * radius), quaternion.setFromEuler(euler.set(0, a, 0, "XYZ")), scale.setScalar(1.15));
          const list = troopPose(kind, 10, 1, 0, kindList[kind], walk);
          farTroop.put(kind, list, root, 1, kind);
          matrix.multiplyMatrices(root, list[13]);
          farSkins.put(matrix, {aAge: age, aPower: 1, aWake: 1});
          if (age < 0.3) crowns.put(matrix, {aAge: age, aPower: 1.3, aSeed: a + ring});
        }
      }
      quaternion.identity();
    }
    for (let rank = 1; rank < army.length && !isEnd && !fromAbove; rank += 1) {
      const one = army[rank];
      if (!one.yard && !showOuter) continue;
      const z = one.z + (one.yard ? walkState.body : 0);
      if (titanOn && Math.hypot(one.x, z - plan.titanZ) < 108 * titanGrown) continue;
      // no drummer stands under a fallen wall, or between the lens and the one that bursts
      const out_ = Math.max(Math.abs(one.x), Math.abs(z));
      if (fallen && out_ > YARD - 4 && out_ < YARD + 58) continue;
      if (shot.type === "marchWall" && one.x * wreckSide > YARD - 30 && one.x * wreckSide < YARD + 110 && z > wreckZ - 55 && z < wreckZ + 140) continue;
      sphere.center.set(one.x, 9, z);
      sphere.radius = 13 * one.size;
      const distance = Math.hypot(one.x - camera.position.x, 9 - camera.position.y, z - camera.position.z);
      if (!frustum.intersectsSphere(sphere) && distance > 45) continue;
      visibleList.push({one, z, distance});
    }
    visibleList.sort((one, two) => one.distance - two.distance);
    let nearCount = 0, farCount = 0;
    const lastStep = plan.stepList.findLast((step) => step.to <= t);
    const landed = lastStep ? t - lastStep.to : 9;
    for (const {one, z, distance} of visibleList) {
      const wake = clamp((t - one.wake) / 1.3);
      const hand = kindList[one.kind];
      if (distance < 9 && shot.type !== "row") continue;
      // until its part of the song a drummer waits under the floor, and rises out of it as it wakes
      if (t < one.wake) continue;
      const up = -((1 - wake) ** 2) * 17;
      // the wave that runs from rank to rank, a third further on every beat
      const wave = (((beat.place - Math.round((z - hz) / SPACE_Z) - Math.round(one.x / 40)) % 3) + 3) % 3;
      const isNear = distance < 110 && nearCount < 68;
      if (isNear || (distance < 330 && farCount < 415)) {
        const troop = isNear ? nearTroop : farTroop;
        const skins = isNear ? nearSkins : farSkins;
        if (isNear) nearCount += 1;
        else farCount += 1;
        root.compose(vector.set(one.x, up, z), quaternion.identity(), scale.setScalar(one.size));
        const list = troopPose(one.kind, Math.round(wake * 10), one.size, wave, hand, walk);
        troop.put(one.kind, list, root, wake, one.head);
        matrix.multiplyMatrices(root, list[13]);
        skins.put(matrix, {aAge: crownAge(hand.age), aPower: wake >= 1 ? hand.power : 0, aWake: wake});
        if (wake >= 1 && distance < 210) crowns.put(matrix, {aAge: crownAge(hand.age), aPower: hand.power * (flooding && floodAge < 2.6 ? 2.6 : [1.2, 1, 0.8][wave]), aSeed: (one.x + one.z) % 6.28});
        // the hats' brass flashes where it is struck
        if (one.kind === 2 && distance < 70 && hand.age < 0.12 && wake >= 1) {
          for (const side of [-1, 1]) flames.put(one.x + side * 2.95 * one.size, 9.9 * one.size - 0.6, z + 3.2 * one.size, 2.4, colourA.set(0xffc040), 0.9 * (1 - hand.age / 0.12), one.x + side);
        }
      } else {
        // far off: two shapes are enough, the hammers up or down, and the whole drummer jumps with the stamp
        const mesh = tinyList[hand.age < 0.13 ? 1 : 0];
        const hop = marching ? Math.sin(Math.PI * clamp(beat.age / 0.44)) * 2.2 * ((Math.round(one.x / 14) + beat.place) % 2 ? 1 : 0.35) : 0;
        mesh.setMatrixAt(mesh.count, root.compose(vector.set(one.x, hop + up, z), quaternion.identity(), scale.setScalar(one.size)));
        mesh.count += 1;
      }
      // dust where a foot has just come down, and in the march the plates of the floor jump
      if (distance < 110 && landed < 0.6 && wake >= 1) {
        puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(marching ? 0.42 : 0.2);
        const share = landed / 0.6;
        for (const side of marching ? [-1, 1] : [beat.place % 2 ? 1 : -1]) {
          smoke.put(one.x + side * (2.4 + share * 3), 0.6 + share * 2.4, z + 1.5, 2.5 + share * (marching ? 8 : 6), puffColour, (marching ? 0.45 : 0.2) * (1 - share), one.x + side);
        }
        if (marching && distance < 75) {
          for (let number = 0; number < 6; number += 1) {
            const a = number * 1.05 + one.x;
            const jump = Math.sin(Math.PI * clamp(landed / 0.42)) * (1.2 + (number % 3) * 0.7);
            slabs.put(one.x + Math.sin(a) * (3.4 + (number % 2) * 1.6), 0.1 + jump, z + Math.cos(a) * 3.8 + 1, jump * 0.35 * Math.sin(a * 3), a, jump * 0.35 * Math.cos(a * 5), 0.55 + (number % 3) * 0.2);
          }
        }
      }
      // dust and light hang between the ranks, so that each figure stands clear of those behind
      if (distance > 24 && distance < 170 && Math.abs(Math.round(one.x / SPACE_X)) % 4 === 1 && !titanOn && !flooding && shot.type !== "inside" && wake >= 1) {
        puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(0.5);
        smoke.put(one.x + 6, 3.0 + Math.sin(t * 0.4 + one.x) * 1.5, z - 6, 15, puffColour, lookState.name === "void" ? 0.02 : 0.08, one.x + one.z);
      }
    }
    for (const mesh of tinyList) mesh.instanceMatrix.needsUpdate = true;

    // two rows of tall drummers stand in the wave, on their feet and drumming: drawn apart and seen through the liquid
    const inWave = flooding && floodState.high > 4;
    LIQUID_UNIFORMS.peopled.value = inWave ? 1 : 0;
    flames.userData.line.value = hz - 74;                     // a flame farther than the front row is behind the wave's drummers
    waveTroop.start();
    waveSkins.start();
    for (let number = 0; number < 16 && inWave; number += 1) {
      const row = number % 2, odd = (Math.floor(number / 2) + beat.place) % 2, kind = Math.floor(number / 2) % 3;
      const phase = Math.min(1, beat.age / (60 / 136));
      const lift = phase < 0.78 ? smooth(0, 0.78, phase) : 1 - ((phase - 0.78) / 0.22) ** 2;
      const hand = {lift: [lift * (odd ? 1 : 0.4), lift * (odd ? 0.4 : 1)]};
      // wide apart, so that each figure has liquid and light all round it
      root.compose(vector.set((Math.floor(number / 2) - 3.75) * 52 + row * 26, 7 + row * 6, hz - 76 - row * 60), quaternion.identity(), scale.setScalar(2.7));
      const list = troopPose(kind, 10, 2.7 + odd * 0.001, 0, hand, walk);
      waveTroop.put(kind, list, root, 1, kind);
      matrix.multiplyMatrices(root, list[13]);
      waveSkins.put(matrix, {aAge: beat.age, aPower: 1, aWake: 1});
    }
    waveTroop.finish();
    waveSkins.finish();

    // the first drummer, always with all its parts
    const heroShown = !(titanOn && titanGrown > 0.3) && !fromAbove;
    if (heroShown) {
      nearTroop.put(0, heroPose, heroRoot, 1);
      matrix.multiplyMatrices(heroRoot, heroPose[13]);
      const age = shot.type === "splash" && heroHand.age < 1 ? heroHand.age * 0.6 : crownAge(heroHand.age);
      nearSkins.put(matrix, {aAge: age, aPower: heroHand.power, aWake: 1});
      if (!isEnd && shot.type !== "inside") crowns.put(matrix, {aAge: age, aPower: heroHand.power * (flooding && floodAge < 2.6 ? 2.4 : 1.15), aSeed: 1.3});
    }
    nearSkins.material.uniforms.shadowLift.value.set(...heroHand.lift);
    nameHold.visible = heroShown;
    nameHold.matrix.copy(heroChest);
    nameHold.matrixWorldNeedsUpdate = true;
    nearTroop.finish();
    farTroop.finish();

    // 6. The equalizer: a jet of red on each long drum
    columns.start();
    pools.count = 0;
    const lit = [0, 0];
    const showColumns =!titanOn && !isEnd && !["inside", "splash", "slit", "hammer", "feet", "marchFeet", "marchWall", "marchAbove"].includes(shot.type);
    carriages.visible = wheels.visible = showColumns;
    if (showColumns) {
      const awake = smooth(5, 13, t);
      columnSpot.forEach((spot, number) => {
        const z = hz + spot.z;
        carriages.setMatrixAt(number, matrix.makeTranslation(spot.x, 0.25 - kick * 0.25, z));
        euler.set(walkState.body / 0.6, 0, 0, "XYZ");
        for (const [half, shift] of [[0, -1.05], [1, 1.05]]) wheels.setMatrixAt(number * 2 + half, matrix.compose(vector.set(spot.x, 0.6, z + shift), quaternion.setFromEuler(euler), scale.setScalar(0.76)));
        let value = 0;
        for (let step = 0; step < 6; step += 1) value = Math.max(value, song.bandAt(Math.max(0, t - step / 30), number / (COLUMNS - 1)) * Math.exp(-step * 0.22));
        const high = (0.6 + Math.pow(value, 1.5) * 23) * awake * (t > plan.endAt - 0.05 ? 0 : 1);
        if (high < 0.5) return;
        columns.put(matrix.compose(vector.set(spot.x, 2.6, z), quaternion.identity(), scale.set(0.95, 1, 0.95)), {aHigh: high, aSeed: number * 1.7});
        lit[number < COLUMNS / 2 ? 0 : 1] += high / (COLUMNS / 2);
        const share = Math.min(1, high / 16);
        pools.setColorAt(pools.count, colourA.setRGB(1, 0.16, 0.035).multiplyScalar(0.06 + share * 0.34));
        pools.setMatrixAt(pools.count, matrix.compose(vector.set(spot.x, 0.3, z + 0.8), quaternion.identity(), scale.setScalar(3.6 + share * 3.5)));
        pools.count += 1;
        const hand = kindList[number % 3];
        matrix.compose(vector.set(spot.x, 2.6, z), quaternion, scale.setScalar(0.46));
        crowns.put(matrix, {aAge: crownAge(hand.age), aPower: 0.6 + value, aSeed: number});
      });
      carriages.instanceMatrix.needsUpdate = true;
      wheels.instanceMatrix.needsUpdate = true;
    }
    columns.finish();
    pools.instanceMatrix.needsUpdate = true;
    pools.instanceColor.needsUpdate = true;
    jetLights.forEach((light, number) => {
      light.position.set(light.userData.side * 27, 8, hz + 13);
      light.intensity = lit[number] * 14;
    });

    // 7. The wave's crest
    if (flooding && floodState.high > 4) {
      for (let number = 0; number < 30; number += 1) {
        const x = -174 + number * 12 + Math.sin(number * 7.3) * 4;
        const age = floodAge < 1.1 ? floodAge * 0.2 : floodAge < 2.3 ? 0.22 : 0.22 + (floodAge - 2.3) * 0.12;
        matrix.compose(vector.set(x, floodState.high * 0.88, floodState.front + floodState.curl * 17), quaternion.setFromEuler(euler.set(0.5 * floodState.curl, number * 1.9, 0, "XYZ")),
                       scale.set(3.6, 4.2 + Math.sin(number * 3.1) * 1.4, 3.6));
        bigCrowns.put(matrix, {aAge: age, aPower: 1, aSeed: number * 2.1});
      }
    }

    // 8. The titan
    titan.visible = titanOn && titanGrown > 0.001;
    birds.visible = farLights.visible = titanOn;
    SKY_UNIFORMS.ringAge.value = 9;
    SKY_UNIFORMS.ringRed.value = 0;
    SKY_UNIFORMS.deck.value = 0;
    sky.deck.visible = false;
    flash.material.uniforms.much.value = 0;
    let shockAt = null;
    drumLight.intensity = titanOn ? titanGrown * (260 + 420 * giant.swell + 450 * Math.exp(-strikeAge * 5) + 120 * kick) : 0;
    if (titanOn) {
      // the darker it grows, the harder the moon draws the edge of his shoulders, arms and hammers
      moonUniforms.rimColour.value.setRGB(0.22, 0.55, 1.25).multiplyScalar(0.9 + 3.6 * (1 - giant.shine));
      titan.set({age: t - titanEvent.from, lift: giant.lift, sink: giant.sink, strike: giant.strike, beat, shine: giant.shine, t, swell: giant.swell, turnBy: giant.turnBy});
      birds.set(t, 0, plan.titanZ);
      // the light goes out: the sky, the lamps and what the iron mirrors
      const dim = 0.16 + 0.84 * giant.shine;
      for (const name of ["zenith", "horizon", "cloud", "lit"]) SKY_UNIFORMS[name].value.multiplyScalar(dim);
      scene.fog.color.multiplyScalar(dim);
      key.intensity *= dim;
      back.intensity *= 0.3 + 0.7 * giant.shine;
      hemi.intensity *= dim;
      scene.environmentIntensity *= dim;
      // clouds hang at his chest, and one bank of smoke low before him
      for (let number = 0; number < 70; number += 1) {
        const a = number * 2.39996 + t * 0.012, radius = 165 + ((number * 47) % 210);
        const x = Math.sin(a) * radius, z = plan.titanZ + Math.cos(a) * radius;
        const before_ = (x * camera.position.x + (z - plan.titanZ) * (camera.position.z - plan.titanZ)) / (radius * Math.hypot(camera.position.x, camera.position.z - plan.titanZ));
        const push = strikeAge < 3 ? Math.min(1, strikeAge * 2.5) * 150 * (1 - smooth(1.4, 3, strikeAge)) : 0;
        puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(0.62);
        smoke.put(x * (1 + push / radius), 176 + ((number * 31) % 70), plan.titanZ + (z - plan.titanZ) * (1 + push / radius), 90 + ((number * 13) % 70), puffColour,
                  0.62 * smooth(0.5, 2.5, t - titanEvent.from) * (before_ > 0.82 ? 0.25 : 1), number);
      }
      for (let number = 0; number < 30; number += 1) {
        puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(0.42);
        const rise = (t * 0.05 + number * 0.137) % 1;
        smoke.put(Math.sin(number * 2.4) * (95 + (number % 5) * 22), 8 + rise * 60, plan.titanZ + Math.cos(number * 2.4) * (95 + (number % 5) * 22), 34 + rise * 40, puffColour, 0.45 * Math.sin(Math.PI * rise), number + 3);
      }
      if (giant.last > 0) {
        SKY_UNIFORMS.ringAge.value = strikeAge;
        SKY_UNIFORMS.ringWay.value.set(0, 250, plan.titanZ).sub(camera.position).normalize();
        shockAt = [0, plan.titanZ, strikeAge, 1.6];
        // the sheet is added before the tone curve, so a small share already reads as white
        flash.material.uniforms.much.value = 0.16 * Math.exp(-strikeAge * 12);
        // the ground lifts in a ring that runs outwards
        for (let number = 0; number < 520 && strikeAge < 1.7; number += 1) {
          const a = number * 2.39996, ring = 60 + strikeAge * 250 + ((number * 17) % 40);
          const jump = Math.sin(Math.PI * clamp(strikeAge / 1.5)) * (4 + ((number * 7) % 19));
          slabs.put(Math.sin(a) * ring, jump, plan.titanZ + Math.cos(a) * ring, strikeAge * ((number % 5) - 2), a, strikeAge * ((number % 3) - 1) * 2, 1.4 + (number % 4) * 0.7);
        }
      }
    }
    if (flooding && floodAge < 2) shockAt = [0, hz, floodAge * 0.6, 1.8];
    if (marching) shockAt = [camera.position.x * 0.3, hz - 20, beat.age, 0.5];
    if (shot.type === "marchAbove") shockAt = [0, 0, beat.age, 0.9];
    FORT_UNIFORMS.shock.value.set(...(shockAt ?? [0, 0, 100, 0]));

    // 9. The fortress: the red runs out, climbs, boils on the bass; the walls crack, belly out, burst and fall
    FORT_UNIFORMS.flow.value = t < 14 ? t * 1.2 : mix(17, 100, smooth(14, 47, t)) + smooth(47, 99, t) * 140 + smooth(99, 101, t) * 300;
    FORT_UNIFORMS.boil.value = clamp(now.bass * 1.5 - 0.25) * smooth(20, 40, t) * (isEnd ? 0 : 1);
    FORT_UNIFORMS.climb.value = isEnd ? 0.12 : 0.2 * smooth(30, 50, t) + 0.3 * smooth(70, 99, t) + 0.5 * smooth(99, 103, t);
    FORT_UNIFORMS.crack.value = 0.12 * smooth(20, 26, t) + 0.14 * smooth(47, 50, t) + 0.14 * smooth(73, 76, t) + 0.16 * smooth(99, 101, t) + 0.16 * smooth(127, 131, t) + 0.28 * smooth(march.from, march.from + 2, t);
    FORT_UNIFORMS.redShine.value = look.red * (0.75 + kick * 0.45) * (isEnd ? 0.3 : 1);
    // the belly of a wall: out with every stamp, more each time, and back with a shiver
    const bend = marching ? Math.exp(-beat.age * 3.6) * Math.cos(beat.age * 15) * (0.3 + 0.4 * smooth(march.from, burstAt, t)) : kick * 0.05 * smooth(99, 101, t);
    // the one wall that will burst swells like a skin: out with every step, and back a little less each time
    const steps = beat.place - plan.beatAt(march.from + 3.3).place;
    let belly = 0;
    if (marching && steps >= 0 && t < burstAt) {
      const rest = Math.min(0.72, 0.13 * (steps + smooth(0, 0.12, beat.age)));
      belly = rest + 0.42 * smooth(0, 0.07, beat.age) * Math.exp(-Math.max(0, beat.age - 0.07) * 6.5);
    }
    FORT_UNIFORMS.belly.value.set(wreckSide * YARD, wreckZ, 1.5 * (YARD * 2 / 12) + 2, belly);
    fort.show(t, {fallAt, bend, gone: t >= burstAt ? gone : null, still: gone});
    // dust shoots out of the joints at each step, further as the belly grows
    for (let number = 0; number < 70 && belly > 0; number += 1) {
      const along = (((number * 0.618) % 1) - 0.5) * 80, high = 4 + ((number * 7.4) % 37);
      const out_ = belly * 17 * Math.sin((Math.PI * high) / WALL_HIGH) * Math.cos((Math.PI * along) / 100) + 3 + beat.age * (14 + (number % 5) * 5);
      puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(0.75);
      smoke.put(wreckSide * (YARD + out_), high, wreckZ + along, 1.6 + beat.age * 14, puffColour, 0.6 * Math.max(0, 1 - beat.age / 0.42), number);
    }
    wreck.set(t - burstAt, wreckSide, wreckZ);
    SKY_UNIFORMS.fire.value = 0;

    // braziers in their baskets on the standing walls, each with its smoke; fire and dust where a wall has torn away
    const flameColour = colourA.set(0xff6a14);
    const flameShine = FORT_UNIFORMS.torchShine.value;
    fort.segmentList.forEach((spot, number) => {
      const age = t - (gone.has(number) ? burstAt : fallAt + spot.fallAfter);
      const out_ = [Math.sin(spot.yaw), Math.cos(spot.yaw)];
      if (age < 0) {
        const x = spot.x - out_[0] * 6.2, z = spot.z - out_[1] * 6.2;
        flames.put(x, 43.2, z, 3.0 + kick * 1.2, flameColour, 0.4 + 0.5 * flameShine, number * 3.7);
        for (let puff = 0; puff < 2; puff += 1) {
          const rise = (t * 0.22 + number * 0.31 + puff * 0.5) % 1;
          puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(0.3);
          smoke.put(x + rise * 4, 48 + rise * 17, z, 4 + rise * 9, puffColour, 0.34 * Math.sin(Math.PI * rise), number + puff * 7);
        }
      } else if (age < 9) {
        if (age < 1.6 && !gone.has(number)) {
          for (let jet = 0; jet < 3; jet += 1) flames.put(spot.x + (spot.z * (jet - 1) * 9) / YARD, 3, spot.z - (spot.x * (jet - 1) * 9) / YARD, 8 * Math.sin((Math.PI * age) / 1.6), flameColour, 0.5, number + jet);
        }
        const late = gone.has(number) ? 0.1 : 1.1;
        if (age > late) {
          puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(0.55);
          for (let puff = 0; puff < 3; puff += 1) {
            smoke.put(spot.x * (1.1 + puff * 0.05) + (puff - 1) * 10, 4 + (age - late) * (2 + puff * 1.5), spot.z * (1.1 + puff * 0.05), 18 + (age - late) * 8 + puff * 6, puffColour,
                      (shot.type === "marchAbove" ? 0.03 : 0.5) * (1 - smooth(3, 8, age)) * smooth(late, late + 0.4, age), number + puff);
          }
        }
      }
    });
    // the dust in the low sun of the dawn
    if (marching && shot.type !== "marchAbove") {
      for (let number = 0; number < 60; number += 1) {
        puffColour.copy(SKY_UNIFORMS.lit.value).multiplyScalar(0.7);
        const drift = (t * 0.03 + number * 0.173) % 1;
        smoke.put(camera.position.x + Math.sin(number * 2.4) * (30 + (number % 7) * 14), 2 + (number % 5) * 3.5, hz - 20 - ((number * 37) % 130) + drift * 12, 18 + (number % 4) * 8, puffColour, 0.16 * Math.sin(Math.PI * drift), number);
      }
    }
    for (const mesh of [nearSkins, farSkins, crowns, bigCrowns, slabs]) mesh.finish();

    // 10. One guest a view, by how loud the song is and by chance
    const loud = now.intensity > 0.45;
    const state = lookState.name;
    const guest = isEnd || titanOn || flooding || marching ? "none" : state === "white" || state === "search" ? "beams" : state === "magenta" ? "smoke" : state === "void" || state === "storm" ? "none"
      : (loud ? ["beams", "vents", "smoke"] : ["smoke", "embers", "beams"])[Math.floor(shot.pick * 3)];
    sky.beams.list.forEach((beam, number) => {
      beam.visible = guest === "beams" && shot.type !== "inside";
      const side = number % 2 ? 1 : -1;
      beam.position.set(side * (YARD - 8), WALL_HIGH, -YARD + 30 + Math.floor(number / 2) * 68);
      beam.rotation.set(0.35 * Math.sin(t * 0.7 + number * 2.1), 0, side * (0.45 + 0.3 * Math.sin(t * 0.53 + number)) + side * kick * 0.06);
    });
    sky.beams.material.uniforms.power.value = (0.17 + kick * 0.16) * (state === "search" ? 2.1 : 1);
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
    for (const side of [-1, 1]) flames.put(side * 13, 6.2, YARD - 7, 2.6 + kick * 0.6, colourA.set(0xff7a20), isEnd ? 0.7 : 0.45 * flameShine, side * 5);
    smoke.finish();
    flames.finish();

    // lightning in the storm: a fork somewhere before the view on every second beat
    let lightning = 0;
    for (const bolt of bolts) bolt.visible = false;
    if (state === "storm" && beat.place % 2 === 0 && beat.age < 0.24) {
      const bolt = bolts[(beat.place / 2) % bolts.length];
      const ahead = camera.getWorldDirection(vector).setY(0).normalize();
      const swing = (((beat.place * 0.618) % 1) - 0.5) * (isTall ? 0.5 : 1.3);
      bolt.position.set(camera.position.x + (ahead.x * Math.cos(swing) - ahead.z * Math.sin(swing)) * 620, 0, camera.position.z + (ahead.z * Math.cos(swing) + ahead.x * Math.sin(swing)) * 620);
      bolt.rotation.set(0, Math.atan2(-ahead.x, -ahead.z), 0);
      bolt.visible = beat.age < 0.08 || beat.age > 0.13;
      lightning = bolt.visible ? 1 - beat.age / 0.24 : 0;
      key.color.lerp(colourB.set(0xffffff), lightning);
      key.intensity += lightning * 4;
      hemi.intensity += lightning * 1.6;
      SKY_UNIFORMS.lit.value.lerp(colourB.set(0xe8fff4), lightning * 0.8);
    }

    // 11. Embers: rising with the battle, falling like snow at the end
    const embers = sky.embers.material.uniforms;
    embers.middle.value.set(camera.position.x, 0, camera.position.z - 30);
    embers.rise.value = isEnd ? -0.75 : 1.4 + now.intensity * 2;
    embers.power.value = isEnd ? 1.3 : guest === "embers" ? 1.4 : marching ? 0.25 : 0.55;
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
      drop.position.z -= 1.2 * (1 - Math.exp(-dropAge * 1.6));
      drop.scale.set(0.62, 0.62 * (1 + 0.9 * Math.exp(-dropAge * 3)) + 0.06 * Math.sin(t * 9), 0.62);
    }
    // the thread it drew up out of the skin, thinning, with beads left on it: one sees where the drop comes from
    thread.visible = drop.visible;
    if (thread.visible) {
      const foot = DRUM.centre.clone().applyMatrix4(heroChest), way = drop.position.clone().sub(foot), long_ = Math.max(0.01, way.length());
      const thin = 0.06 + 0.3 * Math.exp(-dropAge * 0.9);
      thread.position.copy(foot);
      thread.quaternion.setFromUnitVectors(vector.set(0, 1, 0), way.normalize());
      thread.children[0].scale.set(thin, long_, thin);
      thread.children.slice(1).forEach((bead, number) => {
        bead.position.y = long_ * [0.2, 0.43, 0.63, 0.82][number];
        bead.scale.setScalar(thin * (1.5 + 0.5 * Math.sin(number * 2.4 + t * 6)));
      });
    }
    // a broken hammer lying at the lens would hide the stamping feet
    litter.visible = !(titanOn && titanGrown > 0.3) && shot.type !== "marchFeet";

    // 13. Lamps that stand where the view looks
    const towards = titanOn ? vector.set(0, 170, plan.titanZ)
      : shot.type === "marchWall" ? vector.set(wreckSide * YARD, 10, wreckZ) : vector.set(0, 9, isEnd ? YARD : shot.type === "marchAbove" ? 20 : hz);
    const wide = titanOn ? 300 : shot.type === "marchAbove" ? 330 : marching ? 150 : 75;
    key.target.position.copy(towards);
    // the low sun of the march stands where it rakes along the wall that bursts
    const sun = shot.type === "marchWall" ? scale.set(wreckSide * 0.8, 0.3, 0.52).normalize() : scale.copy(sunWay);
    key.position.copy(towards).addScaledVector(sun, wide * 2);
    const shadow = key.shadow.camera;
    shadow.left = shadow.bottom = -wide;
    shadow.right = shadow.top = wide;
    shadow.far = wide * 4.5;
    shadow.updateProjectionMatrix();
    back.target.position.copy(towards);
    const behind = scale.subVectors(towards, camera.position).setY(0).normalize();
    back.position.copy(towards).add(sphere.center.set(behind.x * 60 - behind.z * 25, 38, behind.z * 60 + behind.x * 25));
    const hit = Math.exp(-heroHand.age * 9) * heroHand.power;
    if (shot.type === "inside") {
      // under the skin: the light comes through it and lies on the staves
      lamp.position.copy(DRUM.centre).addScaledVector(DRUM.normal, -0.75).applyMatrix4(heroChest);
      lamp.intensity = 4 + 14 * hit;
    } else {
      lamp.position.set(0, 13, hz + (isEnd ? -7 : 6));
      // only where the view is close to him: from far off its mirror image reads as a red ball lying on the floor or a wall
      lamp.intensity = heroShown ? (18 + 200 * hit) * (1 - smooth(32, 62, camera.position.distanceTo(vector.set(0, 9, hz)))) : 0;
    }
    torch.position.set(shot.side * 40, 22, hz - 34);
    torch.intensity = isEnd || titanOn ? 0 : (130 + kick * 260) * flameShine;

    LIQUID_UNIFORMS.fogColour.value.copy(scene.fog.color);
    LIQUID_UNIFORMS.fogThick.value = scene.fog.density;
    LIQUID_UNIFORMS.glowUp.value = (0.82 + kick * 0.3) * mix(1, 1.15, look.red - 1);
    // a low glow: hundreds of lights on polished iron add up, and the drummers must not melt into white fog
    stage.bloom.strength = 0.24 + kick * 0.08 + (flooding && floodAge < 0.6 ? 0.5 * (1 - floodAge / 0.6) : 0) + Math.exp(-strikeAge * 7) * 0.14;
    drawWithin();
    drawBehind();
    stage.render(t, now.drop + Math.exp(-strikeAge * 6) + (marching ? kick * 0.4 : 0));
  }

  // everything but the splashes, the jets and the sheets laid over the view, from the eye the stage will use
  function drawBehind() {
    if (!(columns.count || crowns.count || bigCrowns.count)) return;
    const hidden = [crowns, bigCrowns, columns, flood, flash].filter((part) => part.visible);
    for (const part of hidden) part.visible = false;
    drawAside(behind);
    for (const part of hidden) part.visible = true;
  }

  // the drummers of the wave alone, on clear ground, for the wall to show through itself
  function drawWithin() {
    if (!LIQUID_UNIFORMS.peopled.value) return;
    const ground = scene.background, alpha = renderer.getClearAlpha();
    renderer.getClearColor(clearBefore);
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    camera.layers.set(1);
    drawAside(within);
    camera.layers.set(0);
    renderer.setClearColor(clearBefore, alpha);
    scene.background = ground;
  }

  function drawAside(target) {
    const fov = camera.fov;
    if (isTall) camera.fov = Math.min(95, fov * 1.35);
    camera.updateProjectionMatrix();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  const drop = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshPhysicalMaterial({color: 0x9a0008, emissive: 0x7a0004, emissiveIntensity: 1.6, roughness: 0.05, metalness: 0.1, clearcoat: 1}));
  drop.visible = false;
  const thread = new THREE.Group();
  thread.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.6, 1, 10, 1, true).translate(0, 0.5, 0), drop.material),
             ...[0, 1, 2, 3].map(() => new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), drop.material)));
  thread.visible = false;
  scene.add(drop, thread);

  // for the checks: how far the first drummer's hammers are from the skin, and where its feet stand in the world
  function probe(t) {
    const walk = plan.walk(t);
    const hand = readKinds(t, plan.beatAt(t))[0];
    const contact = placeHammer(new THREE.Vector3(), 1, 0);
    const spot = placeHammer(new THREE.Vector3(), 1, hand.lift[1]);
    return {gap: spot.distanceTo(contact), feet: walk.feet.map((foot) => [foot.y, HERO_Z + foot.z]), body: HERO_Z + walk.body, chest: CHEST_HIGH, drum: TITAN_DRUM.radius};
  }

  return {draw, probe, plan: {flood: floodEvent, events: plan.eventList.map(({name, from, to}) => ({name, from, to})), endAt: plan.endAt, lastSoft: plan.lastSoft,
                              titanStrikes: titanEvent.strikes, burstAt, wreckSide, shots: plan.shotList.map((shot) => [+shot.from.toFixed(2), shot.type])}};
}
