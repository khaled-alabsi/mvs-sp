// A spaceship flies through a canyon of equalizer towers and shoots. It fires early enough that each drone bursts exactly on a drum hit. In the
// loudest parts of the song it uses its heavy weapons (kit/arsenal.js).
import * as THREE from "three";
import {buildArsenal} from "../kit/arsenal.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildBars, buildLight, buildSparks, buildStage, buildStars} from "../kit/stage.js";

const SPEED = 62;            // units for one step of the song's way
const ROW_GAP = 7;
const ROWS = 44;
const CANYON = 17;           // from the middle to the first tower
const BOLT_S = 0.26;         // how long a shot flies
const DRONE_S = 2.6;         // how long before its end a drone is seen
const ROUND_BARS = 120;

const shipX = (t) => Math.sin(t * 0.9) * 5.5 + Math.sin(t * 2.3 + 1) * 1.8;
const shipY = (t) => 6.4 + Math.sin(t * 1.25) * 1.7;

function buildFighter() {
  const ship = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({color: 0xb9c4d8, metalness: 0.75, roughness: 0.32, flatShading: true});
  const dark = new THREE.MeshStandardMaterial({color: 0x232a3d, metalness: 0.8, roughness: 0.4, flatShading: true});
  const add = (geometry, material, x, y, z, turn = [0, 0, 0], scale = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...turn);
    mesh.scale.set(...scale);
    ship.add(mesh);
    return mesh;
  };
  add(new THREE.ConeGeometry(0.75, 5.4, 6), hull, 0, 0, -1.9, [-Math.PI / 2, 0, 0], [1, 1, 0.62]);
  add(new THREE.CylinderGeometry(0.75, 0.95, 2.6, 6), hull, 0, 0, 2.1, [-Math.PI / 2, 0, 0], [1, 1, 0.62]);
  add(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshStandardMaterial({color: 0x0b2a4a, emissive: 0x1d7fd8, emissiveIntensity: 0.7, roughness: 0.1}),
      0, 0.42, -0.5, [0, 0, 0], [0.8, 0.7, 1.9]);
  for (const side of [-1, 1]) {
    const wing = new THREE.Shape([[0, -1.4], [3.9, 1.5], [3.9, 2.5], [0, 2.7]].map(([x, y]) => new THREE.Vector2(x * side, -y)));
    add(new THREE.ExtrudeGeometry(wing, {depth: 0.14, bevelEnabled: false}), hull, side * 0.55, -0.05, 0, [-Math.PI / 2, side * 0.12, 0]);
    add(new THREE.CylinderGeometry(0.11, 0.11, 3.6, 8), dark, side * 4.35, 0.42, 0.7, [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(0.12, 1.5, 1.5), dark, side * 1.15, 0.72, 2.5, [0.35, 0, -side * 0.35]);
    add(new THREE.CylinderGeometry(0.46, 0.56, 1.7, 14), dark, side * 0.98, 0, 2.9, [Math.PI / 2, 0, 0]);
  }
  const flameList = [-1, 1].flatMap((side) => [[0.42, 0xff7a1a, 1], [0.24, 0xfff2c8, 0.62]].map(([width, colour, share]) => {
    const flame = add(new THREE.ConeGeometry(width, 1, 14, 1, true).translate(0, 0.5, 0), buildLight(colour, 0.85), side * 0.98, 0, 3.7, [Math.PI / 2, 0, 0]);
    return {flame, share};
  }));

  return {ship, flameList};
}

export function buildShip({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 66, glow: 0.42, glowRadius: 0.5, glowFrom: 0.6, background: 0x05030f});
  const {scene, camera} = stage;
  const away = (t) => song.read(song.travelled, t) * SPEED;

  // The sky: stars, a dying sun, and a round equalizer about it
  const stars = buildStars(1500, random, {spread: 260, depth: 480, size: 1.3});
  scene.add(stars);
  const round = buildBars(ROUND_BARS, {lowColour: 0xff2d6f, midColour: 0xff8a3c, highColour: 0xfff0a0, step: 3.4, fullHeight: 60, gap: 0.24});
  const sun = new THREE.Mesh(new THREE.CircleGeometry(50, 72), new THREE.ShaderMaterial({
    uniforms: {bass: {value: 0}, t: {value: 0}},
    vertexShader: "varying vec2 at; void main() { at = position.xy / 50.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float bass, t; varying vec2 at;
      void main() {
        float line = smoothstep(0.0, 0.06, fract(at.y * 7.0 + t * 0.25) - 0.18 * (1.0 - at.y));
        vec3 colour = mix(vec3(1.0, 0.1, 0.38), vec3(1.0, 0.72, 0.25), at.y * 0.5 + 0.5);
        gl_FragColor = vec4(colour * (0.42 + bass * 0.75) * mix(0.12, 1.0, line), 1.0);
      }`}));
  sun.position.set(0, 46, -420);
  round.position.copy(sun.position);
  scene.add(sun, round);

  // The canyon
  const world = new THREE.Group();
  scene.add(world);
  const towers = buildBars(ROWS * 4, {lowColour: 0x1238ff, midColour: 0x12d8ff, highColour: 0xff3df0, step: 1.15, fullHeight: 34, fogColour: 0x0d0620,
                                      fogNear: 90, fogFar: 300});
  world.add(towers);
  const shapeList = Array.from({length: 512}, () => [random(), random()]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 700).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: {way: {value: 0}, kick: {value: 0}, bass: {value: 0}},
    vertexShader: "varying vec3 at; varying float far_; void main() { at = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); far_ = -seen.z; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float way, kick, bass; varying vec3 at; varying float far_;
      float line(float place) { float wide = fwidth(place); float near_ = abs(fract(place - 0.5) - 0.5); return 1.0 - smoothstep(wide * 0.6, wide * 1.9, near_); }
      void main() {
        float grid = max(line(at.x / 8.5), line((at.z - way) / 7.0));
        float fade = exp(-far_ / 110.0);
        float wave = exp(-pow((far_ - (1.0 - kick) * 160.0) / 14.0, 2.0)) * kick;
        vec3 colour = mix(vec3(0.05, 0.25, 1.0), vec3(1.0, 0.15, 0.8), wave);
        gl_FragColor = vec4(vec3(0.02, 0.008, 0.05) + colour * grid * fade * (0.35 + bass * 0.9 + wave * 3.0), 1.0);
      }`}));
  floor.position.z = -300;
  scene.add(floor);

  // The drones, and when each of them bursts
  const hitList = song.pickHits([...song.kicks, ...song.snares].sort((one, other) => one.t - other.t), 0.3, 0.3);
  const droneShape = new THREE.OctahedronGeometry(1.5);
  const ringShape = new THREE.TorusGeometry(2.4, 0.16, 8, 28);
  const droneList = hitList.map((hit, place) => {
    const side = place % 2 ? 1 : -1;
    const spot = new THREE.Vector3(side * (2 + random() * 9), 4 + random() * 13, -(away(hit.t) + 44 + random() * 26));
    const drone = new THREE.Group();
    drone.add(new THREE.Mesh(droneShape, new THREE.MeshStandardMaterial({color: 0x2a0d1c, emissive: 0xff1f3d, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3, flatShading: true})),
              new THREE.Mesh(ringShape, buildLight(0xff5533, 0.9)));
    world.add(drone);
    return {hit, spot, drone, side, turn: random() * 6};
  });
  const burst = buildSparks(droneList.flatMap(({hit, spot}) => [
    {t: hit.t, x: spot.x, y: spot.y, z: spot.z, colour: 0xff7a1e, count: 260, speed: 44, life: 1.0, size: 3.6},
    {t: hit.t, x: spot.x, y: spot.y, z: spot.z, colour: 0xffe08a, count: 40, speed: 16, life: 0.5, size: 9},
    {t: hit.t, x: spot.x, y: spot.y, z: spot.z, colour: 0x57c8ff, count: 70, speed: 80, life: 0.7, size: 2.2}]), random, {drag: 3.4, fall: 7});
  const arsenal = buildArsenal({song, random, away, shipX, shipY, rowGap: ROW_GAP, canyon: CANYON});
  world.add(arsenal.world);
  // At a drop both walls of the canyon go up in fire, one tower after the other; where an extreme part starts, the bomb does it
  const fire = buildSparks(song.drops.filter((drop) => !arsenal.isInside(drop)).flatMap((drop) => Array.from({length: 40}, (_, number) => {
    const t = drop + Math.floor(number / 4) * 0.21;
    return {t, x: (number % 2 ? 1 : -1) * (CANYON - 1), y: 4 + random() * 14, z: -(away(t) + 40 + (number % 4) * 22), colour: number % 3 ? 0xff4a12 : 0xffb52c,
            count: 330, speed: 48, life: 1.4, size: 7, lift: 1.7};
  })), random, {drag: 2.2, fall: 5});
  world.add(burst, fire);
  const flashList = Array.from({length: 4}, () => {
    const flash = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), buildLight(0xffd9a0));
    world.add(flash);
    return flash;
  });
  const boltList = Array.from({length: 12}, () => {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1, 8).rotateX(Math.PI / 2), buildLight(0x6dffc8));
    scene.add(bolt);
    return bolt;
  });

  // The ship
  const {ship, flameList} = buildFighter();
  scene.add(ship);
  scene.add(new THREE.HemisphereLight(0x7fa0ff, 0x301040, 1.3));
  const key = new THREE.DirectionalLight(0xffb38a, 2.6);
  key.position.set(3, 9, 12);
  const back = new THREE.DirectionalLight(0xff4f9a, 0.7);
  back.position.set(0, 8, -20);
  const blast = new THREE.PointLight(0xffa040, 0, 90, 1.2);
  scene.add(key, back, blast);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();

  return {draw(t, now) {
    const way = away(t);
    world.position.z = way;
    stars.move(way * 0.35, 0.7 + now.high);

    // 1. The towers: the near ones move to the bass, the far ones to the high sounds
    const first = Math.ceil(way / ROW_GAP) - 2;
    for (let row = 0; row < ROWS; row += 1) {
      const number = first + row;
      const share = clamp((number * ROW_GAP - way) / (ROWS * ROW_GAP));
      const sound = song.bandAt(t, 0.02 + share * 0.9);
      for (let lane = 0; lane < 4; lane += 1) {
        const side = lane % 2 ? 1 : -1;
        const outer = lane > 1 ? 1 : 0;
        const [one, two] = shapeList[(((number * 4 + lane) % 512) + 512) % 512];
        const stands = arsenal.readTower(number, side, outer, t);
        const high = (1.5 + (4 + sound ** 1.25 * 30) * (0.55 + one * 0.65) * (outer ? 1.25 : 0.8)) * stands;
        towers.set(row * 4 + lane, side * (CANYON + outer * 8.5 + two * 2), 0, -number * ROW_GAP, 4.6, high, 4.6,
                   {turnZ: -side * (1 - stands) * 0.35, turnX: (one - 0.5) * (1 - stands) * 0.7, shine: (0.75 + sound * 0.7 + now.kick * 0.25) * mix(0.3, 1, stands)});
      }
    }
    towers.finish();
    floor.material.uniforms.way.value = way;
    floor.material.uniforms.kick.value = now.kick;
    floor.material.uniforms.bass.value = now.bass;
    sun.material.uniforms.bass.value = now.bass;
    sun.material.uniforms.t.value = t;
    for (let bar = 0; bar < ROUND_BARS; bar += 1) {
      const turn = (bar / ROUND_BARS) * Math.PI * 2 + t * 0.05;
      const share = Math.abs((bar / ROUND_BARS) * 2 - 1);
      round.set(bar, Math.sin(turn) * 56, Math.cos(turn) * 56, 0, 2.1, 3 + song.bandAt(t, share) ** 1.3 * 58, 1, {turnZ: -turn, shine: 0.95});
    }
    round.finish();

    // 2. The ship leans into its turns and kicks back when it fires
    const x = shipX(t);
    const y = shipY(t);
    const lean = (shipX(t + 0.05) - shipX(t - 0.05)) * 10;
    let recoil = 0;

    // 3. The drones, the shots at them and the flash of each hit
    let boltNumber = 0;
    let flashNumber = 0;
    blast.intensity = 0;
    for (const {hit, spot, drone, side, turn} of droneList) {
      const left = hit.t - t;
      drone.visible = left > 0 && left < DRONE_S;
      if (drone.visible) {
        const come = smooth(DRONE_S, DRONE_S - 0.7, left);
        drone.position.set(mix(spot.x + side * 30, spot.x, come), spot.y + Math.sin(t * 3 + turn) * 0.7 * smooth(0, 0.6, left), spot.z);
        drone.rotation.set(t * 1.7 + turn, t * 2.3, 0);
        drone.scale.setScalar(1.35 + now.kick * 0.25);
      }
      if (left > 0 && left < BOLT_S) {
        const share = 1 - left / BOLT_S;
        recoil = Math.max(recoil, 1 - share);
        for (const gun of [-1, 1]) {
          if (boltNumber >= boltList.length) break;
          const bolt = boltList[boltNumber];
          from.set(x + gun * 4.35, y + 0.4, -1.5);
          to.set(spot.x, spot.y, spot.z + way);
          bolt.position.lerpVectors(from, to, share);
          bolt.lookAt(to);
          bolt.scale.set(1.5, 1.5, 9);
          bolt.visible = true;
          boltNumber += 1;
        }
      }
      if (left <= 0 && left > -0.45 && flashNumber < flashList.length) {
        const flash = flashList[flashNumber];
        flash.position.copy(spot);
        flash.scale.setScalar(2 - left * 46);
        flash.material.opacity = (1 + left / 0.45) ** 2;
        flash.visible = true;
        flashNumber += 1;
        blast.position.set(spot.x, spot.y, spot.z + way + 6);
        blast.intensity = Math.max(blast.intensity, 900 * (1 + left / 0.45) ** 2);
      }
    }
    for (; boltNumber < boltList.length; boltNumber += 1) boltList[boltNumber].visible = false;
    for (; flashNumber < flashList.length; flashNumber += 1) flashList[flashNumber].visible = false;
    burst.show(t);
    fire.show(t);
    ship.position.set(x, y, recoil * 0.35);
    ship.rotation.set(Math.cos(t * 1.25) * 0.07 + now.drop * 0.1, -lean * 0.022, -lean * 0.085);
    for (const {flame, share} of flameList) flame.scale.set(1, (1.6 + now.intensity * 3.6 + now.kick * 2 + now.drop * 5) * share, 1);

    // 4. The camera follows a little late, swings round the ship, and shakes on the drop
    const swing = Math.sin(t * 0.42) * (stage.isTall ? 3 : 7);
    const blastNow = arsenal.draw(t, camera);
    const shake = Math.max(now.drop * 0.6, blastNow.shake * 1.1) + now.kick * 0.07;
    stage.bloom.strength = 0.42 + blastNow.flash * 0.9;
    camera.position.set(shipX(t - 0.22) * 0.75 + swing + Math.sin(t * 61) * shake, y + 3.6 + Math.sin(t * 0.31) * 2 + Math.cos(t * 53) * shake, 15.5 - now.drop * 3);
    camera.lookAt(x * (stage.isTall ? 1.1 : 0.55), y + 3.4, -34);
    camera.rotation.z += -lean * 0.012;
    camera.fov = 60 + now.intensity * 9 + now.drop * 16;
    camera.updateProjectionMatrix();
    stage.render(t, now.drop * 0.9 + now.kick * 0.22);
  }};
}
