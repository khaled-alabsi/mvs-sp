// A wall of loudspeakers. Each cone moves to its own band with a ring of lights about it, and at the drop the camera is thrown back from one
// cone to the whole wall.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildSparks, buildStage} from "../kit/stage.js";

// The big ones (columns and rows from the middle) are each as large as nine. In a tall picture the wall stands upright, so all of it is seen
const WIDE_WALL = {columns: 13, rows: 7, bigList: [[-3, -1], [3, -1], [0, 1]]};
const TALL_WALL = {columns: 7, rows: 13, bigList: [[-1, -4], [1, 0], [-1, 4]]};
const CELL = 6;
const LIGHTS = 28;           // round one speaker
const LOUD_VIEW_S = 6.2;     // how long the camera keeps a view in a loud part
const VIEW_ORDER = [0, 1, 3, 0, 2];        // 0 the whole wall, 1 along the wall, 2 close to a big cone, 3 from its foot or its side

export function buildSpeakers({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 50, glow: 0.6, glowRadius: 0.5, glowFrom: 0.7, background: 0x040407, tallWider: 1.4});
  const {scene, camera, isTall} = stage;
  const {columns: COLUMNS, rows: ROWS, bigList: BIG_LIST} = isTall ? TALL_WALL : WIDE_WALL;
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;

  // 1. Which speaker stands where: three big ones for the bass, small ones round them
  const speakerList = BIG_LIST.map(([column, row], place) => ({x: column * CELL, y: row * CELL, size: 3, band: 0.02 + place * 0.045, bass: true}));
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const [x, y] = [column - (COLUMNS - 1) / 2, row - (ROWS - 1) / 2];
      if (BIG_LIST.some(([bigX, bigY]) => Math.abs(x - bigX) < 1.9 && Math.abs(y - bigY) < 1.9 && !(Math.abs(x - bigX) > 1.4 || Math.abs(y - bigY) > 1.4))) continue;
      speakerList.push({x: x * CELL, y: y * CELL, size: 1, band: clamp(0.14 + (Math.abs(isTall ? y : x) / 6) * 0.6 + (((isTall ? column : row) * 5) % 7) * 0.035), bass: false});
    }
  }
  const count = speakerList.length;
  const wood = new THREE.MeshStandardMaterial({color: 0x14151b, metalness: 0.25, roughness: 0.6});
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wood, count);
  const rim = new THREE.InstancedMesh(new THREE.TorusGeometry(2.42, 0.17, 12, 56), new THREE.MeshStandardMaterial({color: 0x6f7682, metalness: 1, roughness: 0.38}), count);
  const profile = [[0.0, -0.62], [0.72, -0.62], [0.8, -0.72], [1.95, -0.05], [2.06, 0.1], [2.2, 0.12], [2.36, 0.0]].map(([x, y]) => new THREE.Vector2(x, y));
  const cones = new THREE.InstancedMesh(new THREE.LatheGeometry(profile, 56).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x2a2c36, metalness: 0.2, roughness: 0.55, side: THREE.DoubleSide}), count);
  const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.85, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6),
                                       new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 0.9, roughness: 0.22}), count);
  const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({color: 0xffffff}), count * LIGHTS);
  for (const mesh of [boxes, rim, cones, caps, lights]) {
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  const place = new THREE.Object3D();
  const set = (mesh, index, x, y, z, scale, deep = scale) => {
    place.position.set(x, y, z);
    place.scale.set(scale, scale, deep);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  };
  const front = (speaker) => (speaker.bass ? 0.7 : 0);
  speakerList.forEach((speaker, index) => {
    place.position.set(speaker.x, speaker.y, front(speaker) - 1.55);
    place.scale.set(CELL * speaker.size - 0.16, CELL * speaker.size - 0.16, 3);
    place.updateMatrix();
    boxes.setMatrixAt(index, place.matrix);
    set(rim, index, speaker.x, speaker.y, front(speaker) + 0.02, speaker.size, 1);
    speaker.hue = (0.56 + speaker.band * 0.55) % 1;
    for (let light = 0; light < LIGHTS; light += 1) {
      const turn = (light / LIGHTS) * Math.PI * 2;
      set(lights, index * LIGHTS + light, speaker.x + Math.sin(turn) * 2.76 * speaker.size, speaker.y - Math.cos(turn) * 2.76 * speaker.size, front(speaker) + 0.05, speaker.bass ? 2.1 : 1);
    }
  });

  // 2. Dust jumps off the big cones on each kick, and lamps move over the wall
  const dust = buildSparks(song.pickHits(song.kicks, 0.25, 0.3).map((hit, number) => {
    const big = speakerList[number % 3];
    return {t: hit.t, x: big.x, y: big.y, z: 2.5, colour: 0xffc27a, count: Math.round(70 + hit.s * 160), speed: 22, life: 1.2, size: 0.7};
  }), random, {drag: 2.1, fall: 10});
  const blow = buildSparks(song.drops.flatMap((drop) => speakerList.slice(0, 3).map((big) => ({t: drop, x: big.x, y: big.y, z: 3, colour: 0xff7a2d, count: 1500, speed: 90, life: 2, size: 1.3}))), random, {drag: 2.2, fall: 6});
  scene.add(dust, blow);
  const lampList = [0xff2d6a, 0x2d7bff, 0xffb02d].map((colour) => {
    const lamp = new THREE.SpotLight(colour, 0, 120, 0.42, 0.7, 1.6);
    scene.add(lamp, lamp.target);
    return lamp;
  });
  const colour = new THREE.Color();
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const other = new THREE.Vector3();

  // Where the camera of a loud view stands (x, y, z), where it looks (x, y, z), and how much it leaves the drift of the quiet parts
  const loudView = (number, t) => {
    const turn = Math.floor(number / VIEW_ORDER.length);
    const side = turn % 2 ? -1 : 1;
    const sway = Math.sin(t * 0.35);
    const rise = Math.sin(t * 0.27);
    const big = speakerList[((turn % 3) + 3) % 3];
    const kind = VIEW_ORDER[((number % VIEW_ORDER.length) + VIEW_ORDER.length) % VIEW_ORDER.length];
    if (kind === 1) return isTall ? [sway * 7, side * 30, 25, sway * 3, side * 5, 0, 1] : [side * 30, rise * 5, 23, side * 7, rise * 3, 0, 1];
    if (kind === 2) return [big.x + sway * 9, big.y - 6 + rise * 5, 21, big.x, big.y, 1, 1];
    if (kind === 3) return isTall ? [side * 24, rise * 16, 44, side * -2, rise * 5, 0, 1] : [sway * 14, -24, 32, sway * 5, 1, 0, 1];
    return isTall ? [sway * 13, rise * 20, 55, sway * 1.5, rise * 4, 0, 1] : [sway * 24, rise * 7, 46, sway * 5, 0, 0, 1];
  };

  return {draw(t, now) {
    // 1. Cones and lights: a cone swings at a speed you can see, as far as its band is loud
    speakerList.forEach((speaker, index) => {
      const sound = speaker.bass ? Math.max(song.bandAt(t, speaker.band), now.kick * 0.9) : song.bandAt(t, speaker.band);
      const swing = (sound ** 1.4 * (0.55 + 0.45 * Math.sin(t * (speaker.bass ? 46 : 70) + index)) - 0.12) * (speaker.bass ? 0.75 : 0.62);
      set(cones, index, speaker.x, speaker.y, front(speaker) + swing, speaker.size, speaker.size * 0.8);
      set(caps, index, speaker.x, speaker.y, front(speaker) + swing - 0.42 * speaker.size, speaker.size);
      caps.setColorAt(index, colour.setHSL(speaker.hue, 0.85, 0.22 + sound * 0.4));
      const lit = sound * (LIGHTS / 2 + 1);
      for (let light = 0; light < LIGHTS; light += 1) {
        const high = Math.min(light, LIGHTS - light);            // the ring fills from its foot up both sides
        const share = high / (LIGHTS / 2);
        const on = clamp(lit - high);
        lights.setColorAt(index * LIGHTS + light, colour.setHSL((speaker.hue + share * 0.16) % 1, 1, 0.5).multiplyScalar(0.05 + on * (1.5 + share)));
      }
    });
    for (const mesh of [cones, caps]) mesh.instanceMatrix.needsUpdate = true;
    caps.instanceColor.needsUpdate = true;
    lights.instanceColor.needsUpdate = true;
    dust.show(t);
    blow.show(t);
    lampList.forEach((lamp, number) => {
      lamp.position.set(Math.sin(t * 0.5 + number * 2.1) * 34, 22 - number * 20, 34);
      lamp.target.position.set(Math.sin(t * 0.8 + number * 2.1) * 26, Math.cos(t * 0.63 + number) * 11, 0);
      lamp.intensity = 420 + now.intensity * 600 + now.snare * 900;
    });

    // 2. The camera drifts from speaker to speaker while it is quiet, and is thrown back at the drop
    const step = t / 3.7;
    const spotOf = (number) => speakerList[[2, 0, 19, 1, 44, 2, 30][((number % 7) + 7) % 7] % count];
    const [here, next] = [spotOf(Math.floor(step)), spotOf(Math.floor(step) + 1)];
    const slide = smooth(0.55, 1, step % 1);
    look.set(mix(here.x, next.x, slide), mix(here.y, next.y, slide), 0);
    const near = mix(11 + here.size * 5, 11 + next.size * 5, slide);
    eye.set(look.x + Math.sin(t * 0.6) * 9, look.y + Math.cos(t * 0.47) * 4.5, near);
    const lastDrop = song.drops.findLast((drop) => drop <= t);
    // In the loud parts it flies from view to view: the whole wall, along the wall, close to a big cone, the wall from its foot
    const thrown = lastDrop === undefined ? 0 : 1 - Math.exp(-(t - lastDrop) * 5) * (t - lastDrop < 2 ? 1 : 0);
    const loud = smooth(0.4, 0.62, now.intensity);
    const number = Math.floor(t / LOUD_VIEW_S);
    const flown = smooth(0, 1.4, t - number * LOUD_VIEW_S);
    const [before, view] = [loudView(number - 1, t), loudView(number, t)];
    const mixed = view.map((value, place) => mix(before[place], value, flown));
    const wide = Math.max(loud * mixed[6], thrown * (t - lastDrop < 3 ? 1 : 0));
    const whole = t - (lastDrop ?? -9) < 3 ? loudView(0, t) : mixed;
    eye.lerp(other.set(whole[0], whole[1], whole[2] - now.kick * 1.4), wide);
    look.lerp(other.set(whole[3], whole[4], whole[5]), wide);
    camera.position.copy(eye);
    const shake = now.drop * 0.5 + now.kick * 0.09;
    camera.position.x += Math.sin(t * 67) * shake;
    camera.position.y += Math.cos(t * 59) * shake;
    camera.lookAt(look);
    camera.rotation.z += Math.sin(t * 0.33) * 0.07;
    stage.render(t, now.kick * 0.25 + now.drop * 0.9);
  }};
}
