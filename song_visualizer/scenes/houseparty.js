// "Lauter": an old block of flats seen cut open, in which every thing has a part in the band.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {buildLamps, buildMaterials} from "../kit/houseparty-materials.js";
import {buildHouse, roomIndex} from "../kit/houseparty-house.js";
import {buildStage} from "../kit/stage.js";
import {clamp} from "../kit/song.js";

export function buildHouseparty({renderer, song, random, study = ""}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 40, glow: 0.35, glowRadius: 0.5, glowFrom: 0.92, contrast: 0.12, tallWider: 1.3, contactShade: 0.22});
  const {scene, camera, isTall} = stage;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const lamps = buildLamps();
  const materials = buildMaterials(lamps);
  const house = buildHouse(materials, lamps, Math.floor(random() * 1e6));
  scene.add(house.group);
  const pulse = song.buildPulse();

  scene.add(new THREE.HemisphereLight(0x8fa4e0, 0x5a3a2a, 0.55));
  const key = new THREE.DirectionalLight(0xbcccff, 0.8);
  key.position.set(-9, 22, 24);
  key.target.position.set(0, 4, -1);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, {left: -17, right: 17, top: 15, bottom: -15, near: 5, far: 65});
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  // the lamp of the room the eye is in, with its true shadow
  const spot = new THREE.SpotLight(0xffb870, 14, 9, 1.25, 0.7, 1.6);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0006;
  spot.shadow.normalBias = 0.015;
  spot.shadow.radius = 4;
  scene.add(spot, spot.target);

  const beatAt = (t) => Math.max(0, pulse.findLastIndex((beat) => beat.t <= t));
  const momentAt = (t) => {
    const n = beatAt(t), next = pulse[n + 1]?.t ?? pulse[n].t + 0.71;
    const phase = clamp((t - pulse[n].t) / (next - pulse[n].t));
    const now = song.at(t);
    return {t, beatIndex: n, phase, beats: n + phase, beat: pulse[n].s * Math.exp(-(t - pulse[n].t) * 8),
      kick: Math.max(now.kick, pulse[n].s * Math.exp(-(t - pulse[n].t) * 9)), snare: now.snare, hat: now.hat, bass: now.bass, loud: now.loud,
      band: (share) => song.bandAt(t, share)};
  };

  const eye = new THREE.Vector3(), aim = new THREE.Vector3();
  const draw = (t) => {
    const m = momentAt(t);
    house.move((room) => ({...m, on: 1, float: 0}));
    const focus = roomIndex(0, 2);
    house.light((room) => [room.index === focus ? 2.4 + m.beat * 1.2 : 3.2, 0.3]);
    const room = house.rooms[focus];
    spot.position.copy(room.lamp).add(room.home).add(new THREE.Vector3(0, -0.12, 0.25));
    spot.target.position.copy(room.home).add(new THREE.Vector3(-0.2, 0, -1.9));
    spot.intensity = 11 + m.beat * 4;
    // study of the kitchen: the whole room, the cupboard, the table and the stove
    const which = study.split(":")[1] ?? "room";
    const look = {room: [[0.1, 1.85, 4.2], [-0.05, 1.45, -2], 40], cups: [[-0.5, 1.95, -0.75], [-0.92, 1.68, -2.8], 46],
      low: [[1.6, 0.9, 0.7], [-0.4, 1.4, -2.2], 46]}[which];
    eye.set(...look[0]).add(room.home);
    aim.set(...look[1]).add(room.home);
    camera.fov = look[2] - m.beat * 1.2;
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.translateY(-m.beat * 0.02);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    stage.render(t, m.beat * 0.12);
  };

  return {draw, facts: () => ({}), check: (t) => ({t, near: 9, seen: 1, view: "study"})};
}
