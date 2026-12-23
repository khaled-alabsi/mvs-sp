// The end: the machines stand big before the lens on the highest roof at first light, long shadows from a low sun, heat over the engines and
// smoke off the tyres, the city below with the race still burnt into its streets; then one visor close, with the sun and the city in it.
import * as THREE from "three";
import {placeHouses} from "./burnout-build.js";
import {NOISE, buildSmoke, glowing} from "./burnout-fire.js";
import {clamp, smooth} from "./song.js";

const ORIGIN_Z = -9000;
const DEEP = -62;                    // the streets below the roof
const MOOD = {sky: 0x26366e, low: 0xff9448, fog: 0x8a5658, thick: 0.0026, key: 0xffb260, keyPower: 4.4, rim: 0xffd090, tint: 0xffb030, other: 0xfff0b0, lamp: 0xffc080, stone: 0x2a2228, sun: 1};
const STAND = [{x: 0.1, z: 0, turn: 2.45}, {x: -2.5, z: 1.7, turn: 2.05}, {x: 2.7, z: 1.4, turn: -2.3}];

export function buildRoofEvent({random, isTall, kit, renderer, scene}, {from, to}) {
  const group = new THREE.Group();
  group.position.set(0, 0, ORIGIN_Z);

  // 1. The roof: tar felt in lengths, a parapet with copings, vents, ducts, a water tank, masts
  const felt = new THREE.MeshStandardMaterial({color: 0x57484a, roughness: 0.86, metalness: 0.05});
  felt.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vAt;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float fine_ = clamp(1.0 - fwidth(vAt.x) * 14.0, 0.0, 1.0);
        float seam_ = 1.0 - smoothstep(0.012, 0.03, abs(fract(vAt.x / 1.15 + soft2(vec2(vAt.z * 0.3, 1.0)) * 0.04) - 0.5) * 1.15);
        diffuseColor.rgb *= (0.62 + torn(vAt.xz * 0.45) * 0.7 + (chance2(floor(vAt.xz * 38.0)) - 0.5) * 0.5 * fine_) * (1.0 - seam_ * 0.55);
        float pond = smoothstep(0.62, 0.72, soft2(vAt.xz * vec2(0.5, 0.33) + 4.0));
        diffuseColor.rgb *= 1.0 - pond * 0.45;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.16, pond);");
  };
  const stone = new THREE.MeshStandardMaterial({color: 0x8a7464, roughness: 0.7});
  const zinc = new THREE.MeshStandardMaterial({color: 0x8a8c94, roughness: 0.34, metalness: 0.85});
  const wood = new THREE.MeshStandardMaterial({color: 0x5a3a26, roughness: 0.75});
  const add = (geometry, skin, x, y, z, turnZ = 0, turnY = 0) => {
    const mesh = new THREE.Mesh(geometry, skin);
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, turnY, turnZ);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const box = (wide, high, deep, x, y, z, skin, turnY) => add(new THREE.BoxGeometry(wide, high, deep), skin, x, y, z, 0, turnY);
  box(20, 1, 19, 0, -0.5, 0, felt);
  for (const [wide, deep, x, z] of [[0.5, 19, -9.9, 0], [0.5, 19, 9.9, 0], [20.3, 0.5, 0, 9.4]]) {
    box(wide, 0.75, deep, x, 0.37, z, stone);
    box(wide + 0.18, 0.12, deep + 0.18, x, 0.8, z, zinc);
  }
  box(19.4, -DEEP, 18.4, 0, DEEP / 2 - 1, 0, new THREE.MeshStandardMaterial({color: 0x3a2428, roughness: 0.8}));
  for (const [x, z] of [[-7.6, 3.5], [-6.2, 3.5], [7.8, -2], [6.4, 6.8]]) {
    add(new THREE.CylinderGeometry(0.28, 0.28, 0.9, 16), zinc, x, 0.45, z);
    add(new THREE.ConeGeometry(0.5, 0.3, 16), zinc, x, 1.05, z);
  }
  box(3.2, 0.6, 0.8, 7.2, 0.5, 3.4, zinc);
  box(0.8, 0.6, 3.4, 8.4, 0.5, 5.1, zinc);
  box(1.8, 1.2, 1.4, -7.4, 0.6, -2.4, zinc, 0.2);
  for (const [dx, dz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) box(0.16, 2.6, 0.16, -6.8 + dx, 1.3, 7.2 + dz, zinc);
  add(new THREE.CylinderGeometry(1.6, 1.6, 2.6, 28), wood, -6.8, 3.9, 7.2);
  for (const y of [3.0, 3.9, 4.8]) add(new THREE.TorusGeometry(1.62, 0.04, 6, 40).rotateX(Math.PI / 2), zinc, -6.8, y, 7.2);
  add(new THREE.ConeGeometry(1.8, 0.9, 28), felt, -6.8, 5.65, 7.2);
  for (const [x, z, high] of [[-9.2, 8.6, 5], [9, 8.4, 7.5]]) {
    box(0.09, high, 0.09, x, high / 2, z, zinc);
    for (const [y, long] of [[0.95, 1.2], [0.85, 0.9], [0.75, 0.6]]) box(long, 0.04, 0.04, x, high * y, z, zinc);
  }

  // 2. The city below, house by house, and between them the streets the race burnt its way through
  const curves = [0, 1, 2].map((number) => new THREE.CatmullRomCurve3(Array.from({length: 11}, (_, index) => new THREE.Vector3(
    Math.sin(index * 1.05 + number * 0.55) * (30 + number * 6) + (number - 1) * 5, DEEP + 0.6, -40 + index * 34 + Math.sin(index * 2 + number) * 9))));
  const onTrack = curves.flatMap((curve) => curve.getSpacedPoints(160));
  const houseList = [];
  for (let gx = -15; gx <= 15; gx += 1) for (let gz = -5; gz <= 24; gz += 1) {
    const x = gx * 15 + (random() - 0.5) * 5;
    const z = gz * 15 + (random() - 0.5) * 5;
    if (Math.abs(x) < 24 && z < 30 && z > -30) continue;
    if (onTrack.some((spot) => (spot.x - x) ** 2 + (spot.z - z) ** 2 < 170)) continue;
    const house = random() < 0.16 ? 10 + Math.floor(random() * 3) : Math.floor(random() * 10);
    houseList.push({house, x, y: DEEP, z, turn: Math.floor(random() * 4) * Math.PI / 2, scale: house > 9 ? 0.6 + random() * 0.35 : 0.9 + random() * 0.35, seed: random() * 0.6, band: random(), from: random() < 0.6 ? 0 : 1e6});
  }
  group.add(placeHouses(houseList, kit.houses, kit.materials));
  add(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x241a20, roughness: 0.6, metalness: 0.3}), 0, DEEP - 0.1, 0).castShadow = false;
  const trackSkin = glowing({
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; void main() { float ember = 0.55 + 0.45 * sin(vUv.x * 410.0) * sin(vUv.x * 173.0); gl_FragColor = vec4(vec3(2.6, 0.65, 0.05) * ember, 1.0); }",
  });
  for (const curve of curves) {
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 500, 0.75, 6, false).scale(1, 0.15, 1).translate(0, (DEEP + 0.6) * 0.85, 0), trackSkin);
    group.add(tube);
  }
  const trackSmoke = curves.flatMap((curve) => curve.getSpacedPoints(55).map((spot) => ({spot, seed: random()})));
  const smoke = buildSmoke(720, 0xb8908a);
  const heat = buildSmoke(200, 0xffc8a0);
  group.add(smoke, heat);

  // 3. The sun in the visor
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), glowing({
    depthTest: false,
    vertexShader: "varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 at;
      void main() {
        float far = length(at);
        gl_FragColor = vec4(vec3(2.4, 1.5, 0.55) * (exp(-far * far * 60.0) + exp(-far * 6.0) * 0.18 + exp(-abs(at.y) * 40.0) * max(0.0, 0.8 - abs(at.x)) * 0.35), 1.0);
      }`,
  }));
  glint.renderOrder = 9;
  group.add(glint);
  group.traverse((part) => { if (part.isInstancedMesh) part.frustumCulled = false; });

  const mirrorBox = new THREE.WebGLCubeRenderTarget(256, {type: THREE.HalfFloatType});
  const mirrorLens = new THREE.CubeCamera(0.2, 900, mirrorBox);

  const pose = (number, t, state) => {
    const {x, z, turn} = STAND[number];
    state.spot.set(x, 0, ORIGIN_Z + z);
    state.quaternion.setFromEuler(new THREE.Euler(0, turn, 0.07));
    state.way = 0.4 + number;
    state.bend = 0.25 * (number - 1);
    state.dive = Math.sin(t * 34 + number) * 0.0025;                    // the engines tick over
    state.squat = Math.sin(t * 31 + number * 2) * 0.0025;
    state.power = smooth(from + 2.5, from, t) * 0.7;
    state.pose = {tuck: 0.02, back: 0.35, look: [-0.3, -0.7, 0.5][number], stand: 0.02 * Math.sin(t * 1.7 + number)};
  };

  const long = to - from;
  const camera = (t, {eye, look, up, riders}) => {
    const share = clamp((t - from) / long);
    up.set(0, 1, 0);
    glint.visible = false;
    if (share < 0.42) {
      const since = share / 0.42;
      eye.set(-2.3 + since * 1.7, 0.5 + since * 0.35, ORIGIN_Z - (isTall ? 4.6 : 3.3) + since * 0.3);
      look.set(-0.1, 0.82, ORIGIN_Z + 0.5);
      return {fov: isTall ? 50 : 46, roll: -0.04};
    }
    if (share < 0.7) {
      const head = riders[0].rider.head;
      head.updateWorldMatrix(true, false);
      const spot = head.getWorldPosition(new THREE.Vector3());
      const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
      const side = new THREE.Vector3().crossVectors(up, ahead).normalize();
      const since = (share - 0.42) / 0.28;
      eye.copy(spot).addScaledVector(ahead, 0.95 - since * 0.16).addScaledVector(side, 0.34 - since * 0.55);
      eye.y += 0.02;
      look.copy(spot);
      glint.position.copy(spot).addScaledVector(ahead, 0.172).addScaledVector(side, 0.05 - since * 0.07);
      glint.position.y += 0.026;
      glint.position.z -= ORIGIN_Z;
      glint.lookAt(eye);
      glint.scale.setScalar(0.8 + Math.sin(since * Math.PI) * 0.7);
      glint.visible = true;
      return {fov: isTall ? 38 : 32};
    }
    const since = (share - 0.7) / 0.3;
    eye.set(-1.5 - since * 3, 1.9 + since * 9, ORIGIN_Z - 5.5 - since * 8);
    look.set(0.5, 0.4 - since * 9, ORIGIN_Z + 6 + since * 40);
    return {fov: 52 + since * 6};
  };

  return {
    group, mood: MOOD, pose, camera,
    keyWay: new THREE.Vector3(17, 4.6, 7),
    draw(t, now, {riders, sky}) {
      for (const {rider} of riders) {
        rider.visor.envMap = mirrorBox.texture;
        rider.visor.envMapIntensity = 1.35;
        rider.visor.roughness = 0.04;
        rider.visor.emissiveIntensity = 0;
        rider.visor.color.set(0xffd0a0);
      }
      smoke.show(trackSmoke.map(({spot, seed}) => {
        const age = (t * 0.16 + seed * 7) % 1;
        return {x: spot.x + age * 8, y: DEEP + 2 + age * 22, z: spot.z, size: 2 + age * 8, alpha: 0.34 * (1 - age), seed};
      }));
      // Over every engine the air trembles, and smoke creeps from the tyres
      const puffList = [];
      STAND.forEach(({x, z, turn}, number) => {
        const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
        for (let index = 0; index < 34; index += 1) {
          const age = (t * 0.55 + index / 34 + number * 0.3) % 1;
          const isTyre = index % 2 === 0;
          const along = isTyre ? (index % 4 ? 0.85 : -0.82) : 0.05;
          const drift = Math.sin(t * 2 + index) * 0.12 + age * (isTyre ? 0.5 : 0.25);
          puffList.push({x: x + sin * along + drift, y: (isTyre ? 0.12 : 0.85) + age * (isTyre ? 0.45 : 0.9), z: z + cos * along, size: (isTyre ? 0.12 : 0.1) + age * (isTyre ? 0.45 : 0.28),
                         alpha: (isTyre ? 0.3 : 0.09) * (1 - age) * Math.min(1, age * 6), seed: (index * 0.31 + number * 0.1) % 1});
        }
      });
      heat.show(puffList);

      // What the visors mirror is this roof and its sky, drawn each frame and after its smoke, so a picture depends on its time alone
      const lensSpot = sky.position.clone();
      const shown = riders.map(({machine}) => machine.group.visible);
      riders.forEach(({machine}) => { machine.group.visible = false; });
      mirrorLens.position.set(0, 1.5, ORIGIN_Z);
      sky.position.copy(mirrorLens.position);
      mirrorLens.update(renderer, scene);
      mirrorBox.texture.needsPMREMUpdate = true;
      riders.forEach(({machine}, number) => { machine.group.visible = shown[number]; });
      sky.position.copy(lensSpot);
    },
  };
}
