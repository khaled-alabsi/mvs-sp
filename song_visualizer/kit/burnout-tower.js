// The event `tower`: they ride straight up a skyscraper, the glass bursts under their wheels floor by floor, the building burns behind them;
// at the top they shoot into the sky, turn over above the clouds and fall onto a second tower.
import * as THREE from "three";
import {NOISE, buildFlames, buildSmoke} from "./burnout-fire.js";
import {buildSparks} from "./stage.js";
import {clamp, mix, smooth} from "./song.js";

const ORIGIN = 9000;                 // far from the road, so nothing of the two is seen together
const WIDE = 2.4;                    // of a pane
const HIGH = 3.1;
const COLUMNS = 17;
const CLIMB = 0.55;                  // shares of the event: up the wall until here, in the sky until FALL, then on the second roof
const FALL = 0.86;
const SHARDS = 9;

const MOOD = {sky: 0x040826, low: 0x35468c, fog: 0x18204a, thick: 0.0022, key: 0xcfdcff, keyPower: 2.6, rim: 0xff7a28, tint: 0x2a7bff, other: 0xff5a20, lamp: 0xffb060, stone: 0x141728};

export function buildTowerEvent({random, pulseList, beatPower, isTall}, {from, to}) {
  const group = new THREE.Group();
  group.position.set(ORIGIN, 0, 0);
  const long = to - from;
  const climbLong = long * CLIMB;
  const beats = pulseList.filter((pulse) => pulse.t >= from && pulse.t < to).map((pulse) => pulse.t);

  // How high the climb is after `age` seconds: a surge on every beat
  const climbAt = (age) => {
    let high = age * 17;
    for (const beat of beats) {
      const since = from + age - beat;
      if (since > 0 && beat - from < climbLong) high += 4.2 * (1 - Math.exp(-since * 7));
    }
    return high;
  };
  const TOP = climbAt(climbLong) + 2;
  const ROOF = TOP + 14;                                       // of the second tower
  const laneOf = (number) => (number - 1) * 2.9;
  const lagOf = (number) => [1.6, 0, 3.4][number];
  const heightAt = (number, t) => climbAt(t - from) - lagOf(number);

  // 1. The glass front. Each pane knows when a wheel reaches it
  const rows = Math.ceil((TOP + 70) / HIGH);
  const burstList = [];
  const paneGeometry = new THREE.PlaneGeometry(WIDE - 0.1, HIGH - 0.16).rotateY(Math.PI);
  const when = new Float32Array(rows * COLUMNS);
  const tone = new Float32Array(rows * COLUMNS);
  const uniforms = {now: {value: 0}, beat: {value: 0}};
  const panes = new THREE.InstancedMesh(paneGeometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute float aWhen, aTone; varying float vWhen, vTone, vFar; varying vec2 vUv; varying vec3 vAt;
      void main() { vUv = uv; vWhen = aWhen; vTone = aTone; vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0); vAt = world.xyz; vec4 seen = viewMatrix * world; vFar = -seen.z; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float now, beat; varying float vWhen, vTone, vFar; varying vec2 vUv; varying vec3 vAt;
      ${NOISE}
      void main() {
        vec3 away = normalize(vAt - cameraPosition);
        vec3 mirrored = vec3(away.x, away.y, -away.z);
        vec3 sky = mix(vec3(0.16, 0.09, 0.13), vec3(0.012, 0.02, 0.07), smoothstep(-0.3, 0.6, mirrored.y));
        float cloud = torn(mirrored.xy / (abs(mirrored.z) + 0.4) * 3.0);
        sky += vec3(0.1, 0.14, 0.3) * smoothstep(0.55, 0.8, cloud) * 0.7;
        vec3 colour = sky * (0.6 + vTone * 0.7) + vec3(0.25, 0.4, 0.9) * pow(max(0.0, 1.0 - abs(vUv.x - vUv.y * 0.45 - 0.2 - vTone * 0.4) * 5.0), 2.0) * 0.1;
        if (vTone > 0.77) colour += (vTone > 0.9 ? vec3(0.55, 0.75, 1.0) : vec3(1.0, 0.6, 0.25)) * (0.16 + 0.2 * torn(vUv * 3.0 + vTone * 30.0));
        float since = now - vWhen;
        if (since > 0.0) {
          // Burst: a torn hole with jagged glass left in the frame and fire inside
          vec2 at = vUv - 0.5;
          float edge = 0.33 + (torn(vec2(atan(at.y, at.x) * 2.4, vTone * 60.0)) - 0.5) * 0.45;
          if (max(abs(at.x), abs(at.y)) < edge + 0.06) {
            float flame = torn(vec2(vUv.x * 3.0 + vTone * 19.0, vUv.y * 2.4 - now * 3.0));
            float heat = clamp((flame * 1.7 - vUv.y * 0.9 - 0.15) * exp(-since * 0.22), 0.0, 1.0);
            colour = vec3(0.03, 0.008, 0.006) + fireColour(heat) * heat * 1.3;
          } else colour += vec3(0.5, 0.14, 0.02) * exp(-since * 0.8);
        }
        float fog = exp(-pow(vFar * 0.0045, 1.6));
        gl_FragColor = vec4(mix(vec3(0.06, 0.07, 0.17), colour, fog), 1.0);
      }`,
  }), rows * COLUMNS);
  const holder = new THREE.Object3D();
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < COLUMNS; column += 1) {
    const index = row * COLUMNS + column;
    const x = (column - (COLUMNS - 1) / 2) * WIDE;
    const y = -60 + row * HIGH;
    holder.position.set(x, y, 0.05);
    holder.updateMatrix();
    panes.setMatrixAt(index, holder.matrix);
    tone[index] = random();
    when[index] = 1e6;
    for (const number of [0, 1, 2]) {
      if (Math.abs(x - laneOf(number)) > WIDE * 0.62 || y > TOP - 2 || y < 2) continue;
      for (let t = from; t < from + climbLong; t += 1 / 30) {
        if (heightAt(number, t) + 0.8 < y) continue;
        if (t < when[index]) when[index] = t;
        break;
      }
    }
    if (when[index] < 1e5) burstList.push({x, y, t: when[index]});
  }
  paneGeometry.setAttribute("aWhen", new THREE.InstancedBufferAttribute(when, 1));
  paneGeometry.setAttribute("aTone", new THREE.InstancedBufferAttribute(tone, 1));
  panes.frustumCulled = false;
  group.add(panes);

  // Floors, ribs and the corners of the tower
  const frameSkin = new THREE.MeshStandardMaterial({color: 0x252a3c, metalness: 0.85, roughness: 0.28});
  const bar = (wide, high, deep, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep), frameSkin);
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  const half = COLUMNS * WIDE / 2;
  for (let row = 0; row < rows; row += 1) bar(half * 2, 0.16, 0.14, 0, -60 + (row + 0.5) * HIGH, 0.02);
  // The front is no grid of one tile: deep ledges, service floors with slats, balconies and pipes beside the wheels' path
  for (let row = 3; row < rows; row += 5) {
    const y = -60 + (row + 0.5) * HIGH;
    if (y > TOP - 3) continue;
    const side = row % 2 ? 1 : -1;
    const wide = 7 + random() * 8;
    bar(wide, 0.5, 1.3, side * (half - wide / 2), y, -0.5);
    bar(wide * 0.5, 0.3, 0.8, -side * (half - wide * 0.25), y + HIGH, -0.3);
    for (let slat = 0; slat < 6; slat += 1) bar(WIDE * 2.8, 0.16, 0.3, -side * (6.5 + random() * 0.2 + WIDE * 1.4), y - 2 * HIGH + slat * 0.45, -0.12);
    for (let post = 0; post < wide / 1.2; post += 1) bar(0.07, 1, 0.07, side * (half - post * 1.2), y + 0.75, -1.1);
    bar(wide, 0.08, 0.1, side * (half - wide / 2), y + 1.25, -1.1);
  }
  for (const x of [-12.3, 9.9, 14.7]) bar(0.34, TOP + 60, 0.34, x, TOP / 2 - 30, -0.35);
  for (let column = 0; column <= COLUMNS; column += 1) bar(0.09, TOP + 60, column % 4 === 0 ? 0.5 : 0.12, -half + column * WIDE, TOP / 2 - 30, 0.0);
  for (const side of [-1, 1]) {
    bar(1.6, TOP + 62, 2.4, side * (half + 0.6), TOP / 2 - 30, 0.6);
    for (let y = 8; y < TOP - 8; y += HIGH * 6) {
      bar(3.4, 0.6, 3.6, side * (half + 1.2), y, 0.4);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.6, 0.3), new THREE.MeshBasicMaterial({color: new THREE.Color(side < 0 ? 0.3 : 2, side < 0 ? 1 : 0.3, side < 0 ? 2.4 : 1.2)}));
      lamp.position.set(side * (half + 1.6), y + 2, -0.7);
      group.add(lamp);
    }
  }
  bar(half * 2 + 3, 1.2, 3, 0, TOP + 0.2, 1.2);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 2.8, 0.14, 0.14), new THREE.MeshBasicMaterial({color: new THREE.Color(2.4, 0.9, 0.2)}));
  crown.position.set(0, TOP + 0.9, -0.35);
  group.add(crown);

  // 2. Glass that flies, each piece by its own formula from the moment its pane bursts
  const shard = new THREE.BufferGeometry();
  shard.setAttribute("position", new THREE.Float32BufferAttribute([-0.3, -0.2, 0, 0.42, -0.05, 0.02, -0.02, 0.36, 0], 3));
  const flying = new THREE.InstancedBufferGeometry().copy(shard);
  const startList = new Float32Array(burstList.length * SHARDS * 4);
  const speedList = new Float32Array(burstList.length * SHARDS * 4);
  burstList.forEach((burst, place) => {
    for (let number = 0; number < SHARDS; number += 1) {
      const index = (place * SHARDS + number) * 4;
      startList.set([burst.x + (random() - 0.5) * WIDE, burst.y + (random() - 0.5) * HIGH, -0.1, burst.t + random() * 0.05], index);
      speedList.set([(random() - 0.5) * 11, (random() - 0.2) * 9, -3 - random() * 13, 0.35 + random() * random() * 1.3], index);
    }
  });
  flying.setAttribute("aStart", new THREE.InstancedBufferAttribute(startList, 4));
  flying.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(speedList, 4));
  flying.instanceCount = burstList.length * SHARDS;
  const glass = new THREE.Mesh(flying, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aStart, aSpeed; uniform float now; varying float vGlint, vAge;
      void main() {
        float age = now - aStart.w;
        float a = age * (3.0 + aSpeed.w * 4.0) + aStart.x, b = age * 5.0 + aStart.y;
        vec3 spot = position * aSpeed.w;
        spot = vec3(spot.x * cos(a) - spot.y * sin(a), spot.x * sin(a) + spot.y * cos(a), spot.x * sin(b) * 0.7);
        spot += aStart.xyz + aSpeed.xyz * (1.0 - exp(-age)) - vec3(0.0, 6.0 * age * age, 0.0);
        vGlint = pow(abs(sin(a * 1.3 + b)), 12.0); vAge = age;
        gl_Position = age > 0.0 && age < 2.6 ? projectionMatrix * modelViewMatrix * vec4(spot, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `varying float vGlint, vAge;
      void main() { vec3 colour = mix(vec3(0.3, 0.5, 0.75), vec3(2.2, 1.6, 1.0), vGlint); gl_FragColor = vec4(colour, (0.35 + vGlint * 0.6) * smoothstep(2.6, 1.6, vAge)); }`,
  }));
  glass.frustumCulled = false;
  group.add(glass);

  // Fire that stands out of the burst floors, and the line of fire each wheel leaves on the glass
  const flameList = burstList.filter((_, index) => index % 2 === 0).map((burst) => ({x: ORIGIN * 0 + burst.x + (random() - 0.5), y: burst.y - 1.5, z: -0.8, wide: 2.6 + random() * 2.4, high: 3.5 + random() * 4, from: burst.t + 0.35}));
  for (const number of [0, 1, 2]) for (let t = from; t < from + climbLong; t += 0.045) {
    flameList.push({x: laneOf(number), y: heightAt(number, t) - 2, z: -0.25, wide: 0.55, high: 2.2, from: t + 0.06});
  }
  const flames = buildFlames(flameList);
  flames.material.uniforms.far.value = 500;
  group.add(flames);
  const sparks = buildSparks(burstList.filter((_, index) => index % 2 === 0).map((burst) => ({t: burst.t, x: burst.x, y: burst.y, z: -0.6, colour: "#ffb040", count: 36, speed: 14, life: 0.9, size: 0.3})), random, {drag: 1.6, fall: 12});
  group.add(sparks);

  // 3. Down below: the city, and above it a floor of cloud with a large moon
  const cityShape = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const windows = document.createElement("canvas");
  Object.assign(windows, {width: 64, height: 256});
  const pen = windows.getContext("2d");
  pen.fillStyle = "#05060c";
  pen.fillRect(0, 0, 64, 256);
  for (let x = 4; x < 60; x += 8) for (let y = 4; y < 250; y += 9) {
    if (random() > 0.3) continue;
    pen.fillStyle = random() < 0.65 ? "#c8823a" : "#5a8ac8";
    pen.fillRect(x, y, 4, 5);
  }
  const windowMap = new THREE.CanvasTexture(windows);
  windowMap.colorSpace = THREE.SRGBColorSpace;
  const towers = new THREE.InstancedMesh(cityShape, new THREE.MeshBasicMaterial({map: windowMap}), 420);
  for (let index = 0; index < towers.count; index += 1) {
    const x = (random() - 0.5) * 520;
    const z = -30 - random() * 330 + (index % 3 === 0 ? 390 : 0);
    holder.position.set(x, -90, z);
    holder.scale.set(8 + random() * 14, 20 + random() ** 2 * 95, 8 + random() * 14);
    holder.updateMatrix();
    towers.setMatrixAt(index, holder.matrix);
  }
  holder.scale.set(1, 1, 1);
  const streets = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x0b0d1c}));
  streets.position.y = -90;
  group.add(towers, streets);
  const clouds = buildSmoke(520, 0x6672a8);
  const cloudList = Array.from({length: 520}, (_, index) => {
    const turn = random() * Math.PI * 2;
    const far = 14 + Math.sqrt(random()) * 230;
    return {x: ORIGIN * 0 + Math.cos(turn) * far, y: TOP + 3 + random() * 7 + (index % 9 === 0 ? 7 : 0), z: -40 + Math.sin(turn) * far, size: 9 + random() * 19, alpha: 0.45, seed: random()};
  }).filter((puff) => Math.abs(puff.x) > 24 || puff.z < -55);
  group.add(clouds);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(26, 48, 32), new THREE.ShaderMaterial({
    vertexShader: "varying vec3 at, side; void main() { at = position; side = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 at, side; ${NOISE}
      void main() {
        float seas = torn(at.xy * 0.11) * 0.6 + torn(at.yz * 0.3) * 0.4;
        float lit = 0.35 + 0.65 * max(0.0, dot(normalize(side), normalize(vec3(-0.5, 0.4, -0.75))));
        gl_FragColor = vec4(vec3(0.8, 0.86, 1.05) * (0.55 + smoothstep(0.35, 0.7, seas) * 0.45) * lit, 1.0);
      }`,
  }));
  moon.position.set(-105, TOP + 80, 230);
  group.add(moon);

  // The second tower: a roof with a helipad ring, ribs of light down its sides
  const second = new THREE.Group();
  const roofSkin = new THREE.MeshStandardMaterial({color: 0x2a2d3c, metalness: 0.5, roughness: 0.24});
  const slab = new THREE.Mesh(new THREE.BoxGeometry(22, 1.2, 46), roofSkin);
  slab.position.y = -0.6;
  second.add(slab);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(19, 120, 42), new THREE.MeshStandardMaterial({color: 0x11131f, metalness: 0.8, roughness: 0.2, emissive: 0xffffff, emissiveMap: windowMap, emissiveIntensity: 0.5}));
  shaft.position.y = -61;
  second.add(shaft);
  const gold = new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 0.9, 0.2)});
  for (const x of [-10.8, 10.8]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 45.6), gold);
    line.position.set(x, 0.08, 0);
    second.add(line);
    for (let z = -20; z <= 20; z += 8) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.3, 10), roofSkin);
      post.position.set(x, 0.65, z);
      second.add(post);
    }
  }
  for (const radius of [4.2, 6.4]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.12, 8, 90).rotateX(Math.PI / 2), gold);
    ring.position.set(0, 0.05, -6);
    second.add(ring);
  }
  second.position.set(0, ROOF - 0.05, -48);
  group.add(second);

  // 4. The riders
  const basis = new THREE.Matrix4();
  const onWall = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)));
  const turn = new THREE.Quaternion();
  const AXIS = new THREE.Vector3(1, 0, 0);
  const spotOf = (number, t, into) => {
    const share = (t - from) / long;
    const x = ORIGIN + laneOf(number);
    if (share < CLIMB) return into.set(x, heightAt(number, t), 0);
    const startHigh = heightAt(number, from + climbLong);
    const sky = clamp((share - CLIMB - lagOf(number) * 0.006) / (FALL - CLIMB));
    const air = Math.sin(sky * Math.PI);
    if (share < FALL) return into.set(x * 1 + (number - 1) * air * 1.6, mix(startHigh, ROOF, sky) + air * 22 + (sky < 0.01 ? (share - CLIMB) * long * 20 : 0), -sky * (30 + lagOf(number)));
    const run = (share - FALL) / (1 - FALL);
    return into.set(x, ROOF, -30 - lagOf(number) - run * 30);
  };

  const pose = (number, t, state) => {
    const share = (t - from) / long;
    spotOf(number, t, state.spot);
    state.way = state.spot.y * 1.4 - state.spot.z;
    state.bend = 0;
    state.power = 1;
    const beat = beatPower(t);
    if (share < CLIMB) {
      state.quaternion.copy(onWall);
      state.quaternion.multiply(turn.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(t * 3 + number * 2) * 0.09));
      state.dive = beat * 0.035;
      state.squat = beat * 0.05;
      state.pose = {shift: Math.sin(t * 3 + number * 2) * 0.3, tuck: 0.95, stand: 0.25 * beat, back: -0.3};
      return;
    }
    // In the sky: one slow turn over backwards, from nose up to level
    const sky = clamp((share - CLIMB - lagOf(number) * 0.006) / (FALL - CLIMB));
    const nose = mix(Math.PI / 2, Math.PI * 2, smooth(0, 1, sky));
    state.quaternion.setFromAxisAngle(AXIS, nose);
    // Level on the roof they ride towards -z
    state.quaternion.premultiply(turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI * smooth(0.55, 1, sky)));
    const landed = share > FALL ? Math.exp(-(share - FALL) * long * 4) : 0;
    state.dive = landed * 0.12;
    state.squat = landed * 0.1;
    state.pose = {tuck: share < FALL ? 0.35 : 0.6, stand: share < FALL ? 0.9 * Math.sin(sky * Math.PI) : landed, back: 0.2};
  };

  // The trails of fire they draw across the sky
  const trailList = [];
  for (const number of [0, 1, 2]) for (let t = from + climbLong; t < from + long * FALL; t += 0.022) {
    const at = spotOf(number, t, new THREE.Vector3());
    trailList.push({t, x: at.x - ORIGIN, y: at.y, z: at.z, colour: number === 1 ? "#ffb428" : "#ff6a10", count: 18, speed: 1.3, life: 0.85, size: 0.4});
  }
  const trails = buildSparks(trailList, random, {drag: 2, fall: 0.6});
  group.add(trails);

  // 5. The views, each from a beat on
  const snap = (share) => beats.reduce((best, beat) => (Math.abs(beat - (from + long * share)) < Math.abs(best - (from + long * share)) ? beat : best), from + long * share);
  const cuts = [[from, "below"], [snap(0.15), "side"], [snap(0.28), "wall"], [snap(0.42), "down"], [snap(CLIMB), "leap"], [snap(0.62), "moon"], [snap(FALL - 0.02), "land"]];
  const hero = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const away = new THREE.Vector3();
  const moonHome = moon.position.clone();

  const camera = (t, {eye, look, up}) => {
    const [start, name] = cuts.findLast(([at]) => at <= t) ?? cuts[0];
    const since = t - start;
    spotOf(1, t, hero);
    up.set(0, 1, 0);
    let fov = 55;
    let roll = 0;
    moon.position.copy(moonHome);
    moon.scale.setScalar(1);
    if (name === "below") {
      eye.set(ORIGIN + 3.4 - since * 0.4, hero.y - 6.2, -3.3 - since * 0.3);
      look.set(ORIGIN, hero.y + 2.4, 0.2);
      up.set(0, 0, -1);
      fov = isTall ? 56 : 64;
      roll = 0.12;
    } else if (name === "side") {
      eye.set(ORIGIN + (isTall ? 9 : 10) - since, hero.y - 0.5, -5 - since * 0.8);
      look.set(ORIGIN, hero.y - 0.4, -0.6);
      fov = 52;
      roll = -0.45;
    } else if (name === "wall") {
      eye.set(ORIGIN - 9 + since * 3, hero.y + 7, -30 - since * 2);
      look.set(ORIGIN, hero.y - 5, 0);
      fov = 58;
    } else if (name === "down") {
      eye.set(ORIGIN - 3.2, hero.y + 8 - since, -4.6);
      look.set(ORIGIN, hero.y - 5, -0.3);
      up.set(0, 0.4, -1).normalize();
      fov = 66;
    } else if (name === "leap") {
      eye.set(ORIGIN + 22, TOP + 2 + since * 2, -18 - since);
      look.copy(hero).lerp(eye, 0.0);
      fov = isTall ? 50 : 46;
    } else if (name === "moon") {
      // Close before the three as they turn over, the moon behind them filling half the picture
      centre.set(0, 0, 0);
      for (const number of [0, 1, 2]) centre.addScaledVector(spotOf(number, t, away), 1 / 3);
      const yaw = 0.72 - since * 0.1;
      away.set(Math.sin(yaw), 0.16, Math.cos(yaw)).normalize();
      eye.copy(centre).addScaledVector(away, -((isTall ? 10 : 7.4) - since * 0.35));
      look.copy(centre);
      look.y += 0.4;
      moon.position.copy(eye).addScaledVector(away, 95);
      moon.position.x -= ORIGIN;
      moon.position.y += 9;
      moon.scale.setScalar(1.18);
      fov = 48;
      roll = 0.2 - since * 0.12;
    } else {
      // Low on the roof before them, as they come down and ride at the lens
      spotOf(1, from + long * FALL, hero);
      spotOf(1, t, look);
      eye.set(ORIGIN + 5.5 - since * 1.5, ROOF + 0.9 + since * 0.5, look.z - 9 + since * 1.5);
      look.y += 1.1;
      fov = isTall ? 58 : 52;
      roll = -0.07;
    }
    return {fov, roll};
  };

  return {
    group, mood: MOOD, pose, camera,
    keyWay: new THREE.Vector3(12, 8, -18),
    shake: (t) => ((t - from) / long < CLIMB ? beatPower(t) * 0.06 : 0) + ((t - from) / long > FALL ? Math.exp(-((t - from) / long - FALL) * long * 5) * 0.3 : 0),
    flash: (t) => ((t - from) / long > FALL ? 0.5 * Math.exp(-((t - from) / long - FALL) * long * 6) : 0),
    draw(t, now, {beat}) {
      uniforms.now.value = t;
      uniforms.beat.value = beat;
      flames.show(t, beat);
      sparks.show(t);
      trails.show(t);
      clouds.show(cloudList);
    },
  };
}
