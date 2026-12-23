// The event `street`: the whole street rolls up like a wave behind them, with its lamps, cars and house fronts, breaks over them, and they
// race through its tube, up its walls, while bricks fly, until it bursts into sparks.
import * as THREE from "three";
import {NOISE} from "./burnout-fire.js";
import {buildLoft} from "./burnout-shapes.js";
import {buildSparks} from "./stage.js";
import {clamp, mix, smooth} from "./song.js";

const ORIGIN = -9000;
const RADIUS = 9;                    // of the tube; a street this wide closes round it
const HALF = Math.PI * RADIUS - 0.3;
const SPEED = 30;
const REACH = 46;                    // over so many units the flat street turns into the tube
const BRICKS = 340;
const BREAK = 0.87;                  // the share of the event at which it bursts

const MOOD = {sky: 0x0c0626, low: 0x6a2a8a, fog: 0x1c0e36, thick: 0.0048, key: 0xffd0a0, keyPower: 4, rim: 0x30d0ff, tint: 0xff2a90, other: 0x30d0ff, lamp: 0xffb060, stone: 0x171226};

// The bend, in the shader and for the riders: a place across `x` and above `y` goes round the axis of the tube
const BEND = `
  uniform float front, rise, squash;
  float curlAt(float z) { return rise * smoothstep(0.0, 1.0, (front - z) / ${REACH.toFixed(1)}); }
  vec3 bend(vec3 spot, inout vec3 side) {
    float curl = curlAt(spot.z);
    if (curl < 0.0005) return spot;
    float radius = ${RADIUS.toFixed(1)} / curl, angle = spot.x / radius;
    float high = spot.y * (1.0 - curl * squash);
    side = vec3(side.x * cos(angle) - side.y * sin(angle), side.x * sin(angle) + side.y * cos(angle), side.z);
    return vec3(sin(angle) * (radius - high), radius - cos(angle) * (radius - high), spot.z);
  }`;

function bendMaterial(uniforms, {colour = 0xffffff, roughness = 0.6, metalness = 0.2, map = null, glow = null, glowPower = 1, road = false} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness, metalness, map, side: THREE.DoubleSide,
                                                   emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow, emissiveIntensity: glowPower});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vFlat;\n${BEND}`)
      .replace("#include <defaultnormal_vertex>", `
        vec3 flatSpot = position, flatSide = objectNormal;
        #ifdef USE_INSTANCING
          flatSpot = (instanceMatrix * vec4(position, 1.0)).xyz;
          flatSide = normalize(mat3(instanceMatrix) * objectNormal);
        #endif
        vFlat = flatSpot;
        vec3 bentSpot = bend(flatSpot, flatSide);
        vec3 transformedNormal = normalize(normalMatrix * flatSide);
        #ifdef FLIP_SIDED
          transformedNormal = -transformedNormal;
        #endif`)
      .replace("#include <project_vertex>", "vec4 mvPosition = modelViewMatrix * vec4(bentSpot, 1.0); gl_Position = projectionMatrix * mvPosition;")
      .replace("#include <worldpos_vertex>", "vec4 worldPosition = modelMatrix * vec4(bentSpot, 1.0);");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vFlat; uniform float gone, beat; uniform vec3 line;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float broken = torn(vFlat.xz * 0.23) * 0.75 + torn(vFlat.zx * 0.9) * 0.25 - gone;
        if (broken < 0.0) discard;
        ${road ? `diffuseColor.rgb *= 0.65 + soft2(vFlat.xz * vec2(0.3, 0.06)) * 0.7;
        float mark = (1.0 - smoothstep(0.12, 0.2, abs(abs(vFlat.x) - 3.0))) * step(fract(vFlat.z / 9.0), 0.45);
        mark = max(mark, 1.0 - smoothstep(0.1, 0.18, abs(abs(vFlat.x) - 9.0)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.42, 0.36), mark);` : ""}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.9, 0.55, 0.06) * smoothstep(0.03, 0.0, broken) * step(0.001, gone);
        ${road ? `float kerb = 1.0 - smoothstep(0.08, 0.2, abs(abs(vFlat.x) - 10.6));
        kerb = max(kerb, (1.0 - smoothstep(0.1, 0.3, abs(abs(vFlat.x) - 27.6))));
        totalEmissiveRadiance += line * kerb * (0.8 + beat * 2.0);
        totalEmissiveRadiance += line * beat * 0.5 * (1.0 - smoothstep(0.05, 0.12, abs(fract(vFlat.z / 14.0) - 0.5) * 3.0)) * step(abs(vFlat.x), 10.0);` : ""}`);
  };
  material.customProgramCacheKey = () => "bent" + road + Boolean(glow) + Boolean(map);
  return material;
}

export function buildStreetEvent({random, pulseList, beatPower, isTall}, {from, to}) {
  const group = new THREE.Group();
  group.position.set(ORIGIN, 0, 0);
  const long = to - from;
  const shareOf = (t) => (t - from) / long;
  const uniforms = {front: {value: -100}, rise: {value: 1}, squash: {value: 0.72}, gone: {value: 0}, beat: {value: 0}, line: {value: new THREE.Color(0xff2a90)}};

  const zAt = (t) => (t - from) * SPEED;
  // Where the wave is: it comes up from behind, passes over them and runs ahead
  const frontAt = (t) => zAt(t) + mix(-22, 95, smooth(0.1, 0.5, shareOf(t)));
  const riseAt = (t) => smooth(0.0, 0.14, shareOf(t));
  const curlAt = (t, z) => riseAt(t) * smooth(0, 1, (frontAt(t) - z) / REACH);
  const length = long * SPEED + 420;

  // 1. The street
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, length, 128, Math.round(length / 2.2)).rotateX(-Math.PI / 2).translate(0, 0, length / 2 - 160),
                               bendMaterial(uniforms, {colour: 0x2a2933, roughness: 0.34, metalness: 0.45, road: true}));
  group.add(floor);

  // 2. House fronts: canvas with their windows, doors and ledges
  const paint = (isGlow) => {
    const canvas = Object.assign(document.createElement("canvas"), {width: 256, height: 512});
    const pen = canvas.getContext("2d");
    pen.fillStyle = isGlow ? "#000000" : "#4a3a48";
    pen.fillRect(0, 0, 256, 512);
    if (!isGlow) for (let number = 0; number < 2600; number += 1) {
      pen.fillStyle = `rgba(${number % 2 ? "0,0,0" : "200,170,190"},0.14)`;
      pen.fillRect((number * 97) % 256, (number * 53) % 512, 9, 4);
    }
    for (let row = 0; row < 7; row += 1) for (let column = 0; column < 3; column += 1) {
      const [x, y] = [22 + column * 78, 24 + row * 66];
      const isLit = (row * 5 + column * 3) % 7 < 3;
      if (!isGlow) {
        pen.fillStyle = "#1a1420";
        pen.fillRect(x - 5, y - 5, 66, 52);
        pen.fillStyle = "#8a7080";
        pen.fillRect(x - 8, y + 45, 72, 6);
      }
      pen.fillStyle = isGlow ? (isLit ? ((row + column) % 3 ? "#ffb060" : "#70b8ff") : "#06060c") : "#2a2a40";
      pen.fillRect(x, y, 56, 40);
      pen.fillStyle = isGlow ? "#000000" : "#1a1420";
      pen.fillRect(x + 18, y, 4, 40);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const houseSkin = bendMaterial(uniforms, {map: paint(false), glow: paint(true), glowPower: 0.9, roughness: 0.7});
  const holder = new THREE.Object3D();
  const houseShape = new THREE.BoxGeometry(1, 1, 1, 6, 8, 6).translate(0, 0.5, 0);
  const houseList = [];
  for (const half of [-1, 1]) for (let z = -150; z < length - 180; z += 12.5) houseList.push({x: half * (21 + random() * 2.5), z: z + random() * 2, wide: 7 + random() * 3, high: 9 + random() * 7, deep: 9 + random() * 2.6});
  const houses = new THREE.InstancedMesh(houseShape, houseSkin, houseList.length);
  houseList.forEach(({x, z, wide, high, deep}, index) => {
    holder.position.set(x, 0, z);
    holder.scale.set(wide, high, deep);
    holder.updateMatrix();
    houses.setMatrixAt(index, holder.matrix);
  });
  group.add(houses);

  // 3. Lamps and cars
  const poleShape = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 4, 0], [-0.3, 5.6, 0], [-1.4, 6.1, 0], [-2.2, 5.9, 0]].map((spot) => new THREE.Vector3(...spot))), 24, 0.11, 8, false);
  const headShape = new THREE.BoxGeometry(0.9, 0.16, 0.4, 4, 1, 1).translate(-2.4, 5.86, 0);
  const steel = bendMaterial(uniforms, {colour: 0x55586a, metalness: 0.8, roughness: 0.3});
  const bulb = bendMaterial(uniforms, {colour: 0x000000, glow: new THREE.CanvasTexture(Object.assign(document.createElement("canvas"), {width: 1, height: 1})), glowPower: 1});
  bulb.emissiveMap = null;
  bulb.emissive.set(0xffb060);
  bulb.emissiveIntensity = 4;
  const lampCount = Math.ceil((length - 40) / 17) * 2;
  const poles = new THREE.InstancedMesh(poleShape, steel, lampCount);
  const bulbs = new THREE.InstancedMesh(headShape, bulb, lampCount);
  for (let index = 0; index < lampCount; index += 1) {
    const half = index % 2 ? 1 : -1;
    holder.position.set(half * 11.4, 0, -150 + Math.floor(index / 2) * 17);
    holder.rotation.set(0, half < 0 ? Math.PI : 0, 0);
    holder.scale.set(1, 1, 1);
    holder.updateMatrix();
    poles.setMatrixAt(index, holder.matrix);
    bulbs.setMatrixAt(index, holder.matrix);
  }
  group.add(poles, bulbs);
  const carBody = buildLoft([[-2.2, 0.62, 0.7, 0.22, 3, 3], [-1.9, 0.72, 0.9, 0.34, 4, 4], [-0.9, 0.78, 0.94, 0.38, 4, 4], [0.9, 0.74, 0.95, 0.36, 4, 4], [1.9, 0.62, 0.86, 0.26, 3, 3], [2.25, 0.55, 0.6, 0.14, 2, 2]], {round: 40});
  const carCabin = buildLoft([[-1.35, 1.1, 0.7, 0.05, 3, 3], [-0.8, 1.32, 0.78, 0.3, 3, 3], [0.15, 1.34, 0.76, 0.31, 3, 3], [0.95, 1.08, 0.7, 0.05, 3, 3]], {round: 32});
  const wheel = new THREE.CylinderGeometry(0.42, 0.42, 2, 20).rotateZ(Math.PI / 2);
  const carList = Array.from({length: Math.floor((length - 120) / 19)}, (_, index) => ({x: (index % 2 ? 1 : -1) * (13.6 + random() * 1.2), z: -130 + index * 19 + random() * 8, turn: random() < 0.5 ? 0 : Math.PI, tint: random()}));
  const carPaint = bendMaterial(uniforms, {colour: 0xffffff, metalness: 0.75, roughness: 0.2});
  const dark = bendMaterial(uniforms, {colour: 0x07080c, metalness: 0.9, roughness: 0.08});
  const tyre = bendMaterial(uniforms, {colour: 0x0a0a0c, roughness: 0.8});
  const tail = bulb.clone();
  tail.onBeforeCompile = bulb.onBeforeCompile;
  tail.customProgramCacheKey = bulb.customProgramCacheKey;
  tail.emissive.set(0xff1a10);
  const cars = [[carBody, carPaint, 0, 0], [carCabin, dark, 0, 0], [wheel, tyre, 0.42, -1.4], [wheel, tyre, 0.42, 1.4], [new THREE.BoxGeometry(1.5, 0.1, 0.06, 4, 1, 1), tail, 0.68, -2.22]].map(([shape, skin, y, along]) => {
    const mesh = new THREE.InstancedMesh(shape, skin, carList.length);
    carList.forEach(({x, z, turn, tint}, index) => {
      holder.position.set(x, y, z + Math.cos(turn) * along);
      holder.rotation.set(0, turn, 0);
      holder.updateMatrix();
      mesh.setMatrixAt(index, holder.matrix);
      if (skin === carPaint) mesh.setColorAt(index, new THREE.Color().setHSL(tint, 0.65, 0.26));
    });
    group.add(mesh);
    return mesh;
  });
  group.traverse((part) => { part.frustumCulled = false; });

  // 4. Bricks that tumble through the tube
  const bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.28, 0.3), new THREE.MeshStandardMaterial({color: 0x9a3a22, roughness: 0.75, emissive: 0x3a0a02, emissiveIntensity: 0.6}), BRICKS);
  bricks.frustumCulled = false;
  const brickList = Array.from({length: BRICKS}, () => ({z: random() * (long * SPEED + 60), angle: random() * Math.PI * 2, far: 0.25 + random() * 0.7, spin: 1 + random() * 5, swirl: (random() - 0.5) * 2, size: 0.5 + random() * random() * 1.6}));
  group.add(bricks);

  // 5. It bursts into sparks
  const eventList = [];
  const breakAt = from + long * BREAK;
  for (let index = 0; index < 340; index += 1) {
    const angle = random() * Math.PI * 2;
    const z = zAt(breakAt) - 30 + random() * 130;
    eventList.push({t: breakAt + random() * long * 0.08, x: Math.sin(angle) * RADIUS, y: RADIUS - Math.cos(angle) * RADIUS, z, colour: index % 3 === 0 ? "#40d8ff" : index % 3 === 1 ? "#ff3a90" : "#ffb030", count: 26, speed: 17, life: 1.5, size: 0.42});
  }
  const sparks = buildSparks(eventList, random, {drag: 1.4, fall: 6, drift: [0, 0, 8]});
  group.add(sparks);
  // A moon behind it all, and what lies far round the street
  const night = new THREE.Mesh(new THREE.PlaneGeometry(3000, 6000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x0d0818}));
  night.position.y = -3;
  group.add(night);
  const far = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({color: 0x1a1430, roughness: 0.4, metalness: 0.6, emissive: 0xffffff, emissiveMap: paint(true), emissiveIntensity: 0.55}), 300);
  for (let index = 0; index < far.count; index += 1) {
    holder.position.set((index % 2 ? 1 : -1) * (50 + random() * 170), -3, -200 + random() * (length + 200));
    holder.rotation.set(0, 0, 0);
    holder.scale.set(9 + random() * 15, 18 + random() ** 2 * 80, 9 + random() * 15);
    holder.updateMatrix();
    far.setMatrixAt(index, holder.matrix);
  }
  group.add(far);

  // 6. The riders: across the street, and up round the tube once it has closed
  const acrossOf = (number, t) => {
    const u = shareOf(t);
    const inside = smooth(0.38, 0.5, u) * smooth(BREAK, BREAK - 0.14, u);
    return (number - 1) * 3.6 + Math.sin((t - from) * 1.5 + number * 0.55) * 11 * inside;
  };
  const lagOf = (number) => [3.4, 0, 6.6][number];
  const turn = new THREE.Quaternion();
  const AHEAD = new THREE.Vector3(0, 0, 1);
  const pose = (number, t, state) => {
    const z = zAt(t) - lagOf(number);
    const x = acrossOf(number, t);
    const curl = curlAt(t, z);
    const angle = (x * curl) / RADIUS;
    if (curl > 0.0005) state.spot.set(Math.sin(angle) * RADIUS / curl, RADIUS / curl - Math.cos(angle) * RADIUS / curl, z);
    else state.spot.set(x, 0, z);
    state.spot.x += ORIGIN;
    const slope = (acrossOf(number, t + 0.05) - acrossOf(number, t - 0.05)) / 0.1;
    state.quaternion.setFromAxisAngle(AHEAD, angle);
    state.quaternion.multiply(turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(slope, SPEED)));
    state.quaternion.multiply(turn.setFromAxisAngle(AHEAD, clamp(-slope * 0.035, -0.5, 0.5)));
    state.way = z;
    state.bend = 0;
    state.power = 1;
    state.dive = beatPower(t) * 0.02;
    state.squat = beatPower(t - 0.08) * 0.035;
    state.pose = {shift: clamp(slope * 0.07, -1, 1), tuck: 0.85, look: clamp(slope * 0.05, -0.6, 0.6)};
  };

  const beats = pulseList.filter((pulse) => pulse.t >= from && pulse.t < to).map((pulse) => pulse.t);
  const snap = (share) => beats.reduce((best, beat) => (Math.abs(beat - (from + long * share)) < Math.abs(best - (from + long * share)) ? beat : best), from + long * share);
  const cuts = [[from, "rear"], [snap(0.17), "outside"], [snap(0.3), "over"], [snap(0.43), "tube"], [snap(0.56), "facing"], [snap(0.67), "wall"], [snap(0.77), "deep"], [snap(BREAK - 0.02), "burst"]];

  const camera = (t, {eye, look, up, riders}) => {
    const [start, name] = cuts.findLast(([at]) => at <= t) ?? cuts[0];
    const since = t - start;
    const z = zAt(t);
    up.set(0, 1, 0);
    let fov = 62;
    let roll = 0;
    if (name === "rear") {
      // Before them, looking back: the street stands up behind
      eye.set(ORIGIN + 4.5 - since, 1.3 + since * 0.4, z + 11);
      look.set(ORIGIN, 5.5 + since, z - 22);
      fov = isTall ? 62 : 68;
      roll = -0.08;
    } else if (name === "outside") {
      eye.set(ORIGIN + 41 - since * 3, 36 - since, z + 40);
      look.set(ORIGIN, 7, z - 8);
      fov = 52;
    } else if (name === "over") {
      eye.set(ORIGIN - 2, 2.2, z - 14 + since * 1.5);
      look.set(ORIGIN, 8, z + 16);
      fov = 72;
      roll = 0.12;
    } else if (name === "tube") {
      eye.set(ORIGIN, 3.4, z - 8.6 + since * 0.6);
      look.set(ORIGIN, 3, z + 12);
      fov = 68;
      roll = since * 0.35 - 0.3;
    } else if (name === "facing") {
      eye.set(ORIGIN + 1.8, 2.4, z + 5.5 - since * 0.5);
      look.set(ORIGIN, 2.8, z - 8);
      fov = 70;
      roll = -since * 0.25;
    } else if (name === "wall") {
      // Beside the middle rider, wherever on the wall he is
      const {spot, quaternion} = riders[1].state;
      const over = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);
      eye.copy(spot).addScaledVector(over, 1.4).addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion), 1.7);
      eye.z += 2.8 - since * 1.4;
      look.copy(spot).addScaledVector(over, 0.7);
      up.copy(over);
      fov = 56;
    } else if (name === "deep") {
      eye.set(ORIGIN - 2, 6.5, z - 9.5 + since);
      look.set(ORIGIN, 3, z + 4);
      fov = 68;
      roll = -0.4;
    } else {
      eye.set(ORIGIN + 3 + since * 3, 3 + since * 2, z + 13);
      look.set(ORIGIN, 7, z - 6);
      fov = 66;
    }
    return {fov, roll};
  };

  return {
    group, mood: MOOD, pose, camera,
    keyWay: new THREE.Vector3(-6, 14, 10),
    shake: (t) => beatPower(t) * 0.07 + 0.4 * Math.exp(-Math.abs(t - breakAt) * 4),
    flash: (t) => (t >= breakAt ? 0.6 * Math.exp(-(t - breakAt) * 3) : 0),
    draw(t, now, {beat, camera: lens}) {
      uniforms.front.value = frontAt(t);
      uniforms.rise.value = riseAt(t);
      uniforms.beat.value = beat;
      uniforms.gone.value = smooth(BREAK, 1.0, shareOf(t)) * 1.02;
      sparks.show(t);
      brickList.forEach((brick, index) => {
        const z = brick.z - 20 + Math.sin(t + index) * 2;
        const curl = curlAt(t, z);
        const angle = brick.angle + t * brick.swirl;
        holder.position.set(Math.sin(angle) * RADIUS * brick.far, RADIUS - Math.cos(angle) * RADIUS * brick.far, z);
        holder.rotation.set(t * brick.spin, t * brick.spin * 0.7, index);
        const isNear = Math.abs(z - (lens.position.z)) < 3 && Math.hypot(holder.position.x + ORIGIN - lens.position.x, holder.position.y - lens.position.y) < 2.5;
        holder.scale.setScalar(curl > 0.55 && !isNear ? brick.size * smooth(0.55, 0.85, curl) : 0);
        holder.updateMatrix();
        bricks.setMatrixAt(index, holder.matrix);
      });
      bricks.instanceMatrix.needsUpdate = true;
    },
  };
}
