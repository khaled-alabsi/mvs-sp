// The end: the machines stand with ticking engines on the highest roof at first light, the burnt tracks smoke in the streets below, and one
// visor mirrors the sun.
import * as THREE from "three";
import {buildSmoke, glowing} from "./burnout-fire.js";
import {clamp, smooth} from "./song.js";

const ORIGIN_Z = -9000;
const MOOD = {sky: 0x26366e, low: 0xff9a52, fog: 0x8a5a5c, thick: 0.0028, key: 0xffc078, keyPower: 3.6, rim: 0x6a90ff, tint: 0xffb030, other: 0xfff0b0, lamp: 0xffd090, stone: 0x2a2228, sun: 1};
const STAND = [{x: 0, z: 2.2, turn: 0.2}, {x: -2.9, z: 0.8, turn: 0.75}, {x: 3.1, z: 0.4, turn: -0.65}];

export function buildRoofEvent({random, isTall}, {from, to}) {
  const group = new THREE.Group();
  group.position.set(0, 0, ORIGIN_Z);
  const holder = new THREE.Object3D();

  // The roof: a wet slab with a low rim, vents and masts with red lamps
  const slabSkin = new THREE.MeshStandardMaterial({color: 0x39343c, roughness: 0.58, metalness: 0.3});
  const block = (wide, high, deep, x, y, z, skin = slabSkin) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep), skin);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  block(22, 2, 20, 0, -1, 0);
  for (const x of [-10.7, 10.7]) block(0.6, 0.55, 20, x, 0.27, 0);
  block(22, 0.55, 0.6, 0, 0.27, 9.7);
  block(20, 120, 18, 0, -62, 0, new THREE.MeshStandardMaterial({color: 0x15131c, roughness: 0.25, metalness: 0.8}));
  const gold = new THREE.MeshBasicMaterial({color: new THREE.Color(1.8, 0.8, 0.25)});
  block(21.4, 0.08, 0.08, 0, 0.58, 9.42, gold);
  for (const [x, z] of [[-8, -5], [-7.6, -2.6], [8.2, 4], [7.5, -6]]) {
    block(1.7, 0.9, 1.7, x, 0.45, z);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.25, 24), slabSkin);
    drum.position.set(x, 1.0, z);
    group.add(drum);
  }
  const red = new THREE.MeshBasicMaterial({color: new THREE.Color(3, 0.15, 0.08)});
  for (const [x, z, high] of [[-9.5, 8.4, 6], [9.6, -8, 9]]) {
    block(0.14, high, 0.14, x, high / 2, z);
    block(0.24, 0.24, 0.24, x, high + 0.1, z, red);
  }

  // The city below, and the race drawn into its streets as glowing lines
  const panes = document.createElement("canvas");
  Object.assign(panes, {width: 64, height: 256});
  const pen = panes.getContext("2d");
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, 64, 256);
  for (let x = 4; x < 60; x += 8) for (let y = 4; y < 250; y += 8) {
    pen.fillStyle = random() < 0.12 ? "#ffb060" : random() < 0.5 ? "#231a26" : "#000000";
    pen.fillRect(x, y, 5, 4);
  }
  const paneMap = new THREE.CanvasTexture(panes);
  paneMap.colorSpace = THREE.SRGBColorSpace;
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
                                         new THREE.MeshStandardMaterial({color: 0x4a3844, roughness: 0.42, metalness: 0.5, emissive: 0xffffff, emissiveMap: paneMap, emissiveIntensity: 0.9}), 700);
  for (let index = 0; index < towers.count; index += 1) {
    let x = (random() - 0.5) * 640;
    let z = -90 + random() * 520;
    if (Math.abs(x) < 34 && z < 40) x += 60 * Math.sign(x || 1);
    holder.position.set(x, -122, z);
    holder.scale.set(8 + random() * 13, 12 + random() ** 2 * 82, 8 + random() * 13);
    holder.updateMatrix();
    towers.setMatrixAt(index, holder.matrix);
  }
  group.add(towers);
  const ground = block(2400, 1, 2400, 0, -123, 0, new THREE.MeshStandardMaterial({color: 0x1d161c, roughness: 0.6, metalness: 0.3}));
  ground.receiveShadow = false;
  const trackSkin = glowing({
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; void main() { float ember = 0.55 + 0.45 * sin(vUv.x * 410.0) * sin(vUv.x * 173.0); gl_FragColor = vec4(vec3(2.2, 0.55, 0.05) * ember, 1.0); }",
  });
  const smokeSpots = [];
  for (let number = 0; number < 3; number += 1) {
    const curve = new THREE.CatmullRomCurve3(Array.from({length: 12}, (_, index) => new THREE.Vector3(
      Math.sin(index * 1.15 + number * 0.5) * (50 + number * 9) + (number - 1) * 7, -74, -60 + index * 44 + Math.sin(index * 2 + number) * 12)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.8, 6, false), trackSkin));
    for (let index = 0; index < 60; index += 1) smokeSpots.push({spot: curve.getPointAt(index / 60), seed: random()});
  }
  const smoke = buildSmoke(720, 0xb08a86);
  group.add(smoke);
  // The sun in the visor
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), glowing({
    depthTest: false,
    vertexShader: "varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 at;
      void main() {
        float far = length(at);
        float star = exp(-abs(at.y) * 34.0) * (1.0 - abs(at.x)) + exp(-abs(at.x) * 34.0) * max(0.0, 0.45 - abs(at.y));
        gl_FragColor = vec4(vec3(2.6, 1.6, 0.6) * (exp(-far * far * 38.0) + exp(-far * 5.0) * 0.25) + vec3(1.2, 0.7, 0.3) * max(0.0, star - 0.02 * far) * 0.0, 1.0);
      }`,
  }));
  glint.renderOrder = 9;
  group.add(glint);
  towers.frustumCulled = false;

  const pose = (number, t, state) => {
    const {x, z, turn} = STAND[number];
    state.spot.set(x, 0, ORIGIN_Z + z);
    state.quaternion.setFromEuler(new THREE.Euler(0, turn, 0.07));
    state.way = 0.4 + number;
    state.bend = 0.25 * (number - 1);
    state.dive = Math.sin(t * 11 + number) * 0.002;
    state.squat = Math.sin(t * 9 + number * 2) * 0.002;
    state.power = smooth(from + 2.5, from, t) * 0.7;
    state.pose = {tuck: 0.02, back: 0.35, look: number === 1 ? 0.1 : (1 - number) * 0.6, stand: 0.02 * Math.sin(t * 1.7 + number)};
  };

  const long = to - from;
  const camera = (t, {eye, look, up, riders}) => {
    const share = clamp((t - from) / long);
    up.set(0, 1, 0);
    glint.visible = false;
    if (share < 0.36) {
      const since = share / 0.36;
      eye.set(-4 + since * 1.6, 2 - since * 0.3, ORIGIN_Z - 6.5 + since * 1.2);
      look.set(0, 0.9, ORIGIN_Z + 2);
      return {fov: isTall ? 50 : 46};
    }
    if (share < 0.68) {
      // Close to the visor of the middle rider, the sun in it
      const head = riders[0].rider.head;
      head.updateWorldMatrix(true, false);
      const spot = head.getWorldPosition(new THREE.Vector3());
      const since = (share - 0.36) / 0.32;
      eye.set(spot.x + 0.9 - since * 0.5, spot.y + 0.05, spot.z + 1.35 - since * 0.2);
      look.set(spot.x, spot.y - 0.02, spot.z);
      // It sits on the glass and wanders as the lens moves
      const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
      glint.position.copy(spot).addScaledVector(ahead, 0.175).add(new THREE.Vector3(0.055 - since * 0.07, 0.022, -ORIGIN_Z));
      glint.lookAt(eye);
      glint.scale.setScalar(0.8 + Math.sin(since * Math.PI) * 0.6);
      glint.visible = true;
      return {fov: isTall ? 30 : 34};
    }
    const since = (share - 0.68) / 0.32;
    eye.set(6 + since * 6, 5 + since * 12, ORIGIN_Z - 16 - since * 12);
    look.set(0, 0.5 - since * 7, ORIGIN_Z + 14 + since * 30);
    return {fov: 54};
  };

  return {
    group, mood: MOOD, pose, camera,
    keyWay: new THREE.Vector3(16, 8, 3),
    draw(t) {
      smoke.show(smokeSpots.map(({spot, seed}) => {
        const age = (t * 0.22 + seed * 7) % 1;
        return {x: spot.x + age * 9, y: spot.y + 2 + age * 30, z: spot.z, size: 3 + age * 9, alpha: 0.45 * (1 - age), seed};
      }));
    },
  };
}
