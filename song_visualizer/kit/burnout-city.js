// The city the race runs through: towers whose lit floors rise and fall with the sound, stacks of loudspeakers that pump, flame bars on the
// kerbs, street lamps, signs with plain shapes, fire bowls on roofs and burning fountains. It is dark at first: each thing lights on the beat
// at which the riders pass it, and stays lit.
import * as THREE from "three";
import {NOISE, buildFlames, glowing} from "./burnout-fire.js";
import {HALF} from "./burnout-road.js";
import {buildLoft} from "./burnout-shapes.js";

export const BANDS = 24;

const FOG = `uniform vec3 fogColour; uniform float thick; vec3 hazed(vec3 colour, float far) { return mix(fogColour, colour, exp(-pow(far * thick, 1.6))); }`;

// Fronts of towers. Each instance has a band it listens to and the second from which its windows may glow
function buildTowers(list, shared) {
  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `attribute vec3 aTone; varying vec3 vTone, vSide; varying vec2 vWall; varying float vHigh, vFar;
      void main() {
        vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vWall = abs(normal.x) > 0.5 ? vec2((position.z + 0.5) * size.z, position.y * size.y) : vec2((position.x + 0.5) * size.x, position.y * size.y);
        vSide = normal; vTone = aTone; vHigh = size.y;
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vFar = -seen.z;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float now, beat, level[${BANDS}], sun; uniform vec3 tint, other, stone, skylight; varying vec3 vTone, vSide; varying vec2 vWall; varying float vHigh, vFar;
      ${NOISE} ${FOG}
      void main() {
        float roof = step(0.5, abs(vSide.y));
        vec2 pane = vec2(vWall.x / 1.5, vWall.y / 3.0), cell = floor(pane), in_ = fract(pane);
        vec2 soft = fwidth(pane) + 0.02;
        float window_ = smoothstep(0.14 - soft.x, 0.14 + soft.x, in_.x) * smoothstep(0.86 + soft.x, 0.86 - soft.x, in_.x)
                      * smoothstep(0.22 - soft.y, 0.22 + soft.y, in_.y) * smoothstep(0.84 + soft.y, 0.84 - soft.y, in_.y);
        float tiny = clamp((soft.x - 0.25) * 2.5, 0.0, 1.0);
        float chance = chance2(cell + vTone.x * 91.0);
        float lit = step(vTone.z, now);
        float share = mix(0.035, 0.34, lit);
        float one = step(1.0 - share, chance);
        // The equalizer of this front: every column of windows follows a band of its own
        float column = floor(vWall.x / 3.0);
        float band = fract(column * 0.137 + vTone.y);
        float reach = pow(level[int(band * ${BANDS - 1}.0)], 1.5) * (vHigh * 0.85);
        float bar = step(vWall.y, reach) * step(0.3, fract(vTone.x * 7.0)) * lit;
        vec3 wall = stone * (0.55 + 0.6 * soft2(vWall * vec2(0.21, 0.06) + vTone.x * 40.0)) * (vSide.x > 0.5 ? 1.0 : vSide.x < -0.5 ? 0.75 : 0.55);
        wall = wall * 1.7 + skylight * (0.035 + pow(clamp(vWall.y / vHigh, 0.0, 1.0), 2.0) * 0.16) * (vSide.x > 0.5 ? 1.0 : 0.6);
        wall += tint * exp(-vWall.y * 0.16) * 0.09 * (0.6 + beat);               // the light of the street on their feet
        float pier = smoothstep(0.82, 0.9, fract(vWall.x / 6.0 + vTone.x));
        wall *= 1.0 + pier * 0.7;
        wall += vec3(1.0, 0.55, 0.2) * sun * max(0.0, vSide.z) * 0.35;
        vec3 glass = stone * 0.3 + skylight * 0.05 * (0.5 + chance);
        vec3 warm = mix(vec3(1.0, 0.62, 0.3), vec3(0.55, 0.75, 1.0), step(0.6, fract(chance * 13.0))) * (0.25 + fract(chance * 7.0) * 0.7);
        vec3 bars = mix(tint, other, clamp(vWall.y / max(reach, 1.0), 0.0, 1.0)) * (0.8 + beat * 0.9);
        vec3 glow = mix(one * warm, bars, bar);
        vec3 colour = mix(wall, glass + glow, window_);
        colour = mix(colour, wall + (one * warm * 0.3 + bar * bars * 0.45) * (1.0 - bar * 0.2), tiny);
        float ledge = smoothstep(0.93, 0.97, fract(vWall.y / 15.0));
        colour += ledge * stone * 1.2 + step(vHigh - 0.35, vWall.y) * mix(stone, tint * (0.4 + beat), lit);
        colour = mix(colour, stone * 0.35, roof);
        gl_FragColor = vec4(hazed(colour, vFar), 1.0);
      }`,
  }), list.length);
  const holder = new THREE.Object3D();
  const toneList = new Float32Array(list.length * 3);
  list.forEach(({x, y, z, wide, high, deep, turn, seed, band, from}, index) => {
    holder.position.set(x, y, z);
    holder.rotation.set(0, turn, 0);
    holder.scale.set(wide, high, deep);
    holder.updateMatrix();
    mesh.setMatrixAt(index, holder.matrix);
    toneList.set([seed, band, from], index * 3);
  });
  geometry.setAttribute("aTone", new THREE.InstancedBufferAttribute(toneList, 3));
  mesh.frustumCulled = false;

  return mesh;
}

// One loudspeaker: a rim, a ring of light, a cone and a dome that pump with the kick. It looks along +z
function buildSpeakers(list, shared) {
  const profile = [[0, 0.1], [0.2, 0.08], [0.28, 0.0], [0.36, -0.02], [0.75, 0.12], [0.82, 0.19], [0.9, 0.21], [0.97, 0.16], [1.0, 0.1], [1.12, 0.13], [1.17, 0.02], [1.17, -0.1]];
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40).rotateX(Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aTone; uniform float kick, level[${BANDS}]; varying vec3 vSpot, vSide, vTone; varying float vFar, vPush;
      void main() {
        float far = length(position.xy);
        float push = (kick * 0.5 + pow(level[int(aTone.y * ${BANDS - 1}.0)], 2.0) * 0.3) * smoothstep(0.9, 0.2, far);
        vec3 spot = position + vec3(0.0, 0.0, push);
        vSpot = position; vSide = normalize(mat3(instanceMatrix) * normal); vTone = aTone; vPush = push;
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(spot, 1.0); vFar = -seen.z;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float now, beat; uniform vec3 tint, other, stone, skylight; varying vec3 vSpot, vSide, vTone; varying float vFar, vPush;
      ${FOG}
      void main() {
        float far = length(vSpot.xy), lit = step(vTone.z, now);
        float side = 0.45 + 0.55 * abs(dot(normalize(vSide), normalize(vec3(0.3, 0.7, 0.5))));
        vec3 colour = (far > 1.0 ? vec3(0.09, 0.09, 0.11) : far > 0.8 ? vec3(0.018) : vec3(0.05, 0.045, 0.05)) * side + skylight * 0.025 * side;
        colour += skylight * pow(max(0.0, 1.0 - abs(far - 0.55) * 3.0), 3.0) * 0.07;
        float ring = smoothstep(0.035, 0.0, abs(far - 1.1));
        colour += mix(tint, other, vTone.x) * ring * (0.08 + lit * (0.5 + beat * 2.2));
        colour += mix(tint, other, vTone.x) * smoothstep(0.3, 0.0, far) * vPush * lit * 1.4;
        gl_FragColor = vec4(hazed(colour, vFar), 1.0);
      }`,
  }), Math.max(1, list.length));
  const holder = new THREE.Object3D();
  const toneList = new Float32Array(Math.max(1, list.length) * 3);
  list.forEach(({x, y, z, size, turn, seed, band, from}, index) => {
    holder.position.set(x, y, z);
    holder.rotation.set(0, turn, 0);
    holder.scale.setScalar(size);
    holder.updateMatrix();
    mesh.setMatrixAt(index, holder.matrix);
    toneList.set([seed, band, from], index * 3);
  });
  mesh.count = list.length;
  geometry.setAttribute("aTone", new THREE.InstancedBufferAttribute(toneList, 3));
  mesh.frustumCulled = false;

  return mesh;
}

// Signs: a dark board with a plain shape of light: 0 ring, 1 triangle, 2 chevrons, 3 wave lines, 4 half suns
function buildSigns(list, shared) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aTone; varying vec3 vTone; varying vec2 vUv; varying float vFar;
      void main() { vUv = uv; vTone = aTone; vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vFar = -seen.z; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float now, beat; varying vec3 vTone; varying vec2 vUv; varying float vFar;
      ${FOG}
      void main() {
        vec2 at = vUv * 2.0 - 1.0;
        float kind = floor(vTone.x * 4.99), far;
        if (kind < 0.5) far = abs(length(at) - 0.55);
        else if (kind < 1.5) far = abs(max(abs(at.x) * 0.87 + at.y * 0.5, -at.y) - 0.34);
        else if (kind < 2.5) far = abs(fract((at.y + abs(at.x)) * 1.4) - 0.5) * 0.5 + step(0.72, abs(at.x)) + step(0.72, abs(at.y));
        else if (kind < 3.5) far = abs(fract((at.y + sin(at.x * 5.0 + now * 4.0) * 0.16) * 1.6) - 0.5) * 0.45 + step(0.75, abs(at.x)) + step(0.6, abs(at.y));
        else far = min(abs(length(at - vec2(0.0, -0.35)) - 0.42), abs(length(at - vec2(0.0, -0.35)) - 0.72)) + step(at.y, -0.35);
        float since = now - vTone.z, lit = step(0.0, since);
        float flicker = 1.0 - 0.8 * step(since, 0.35) * step(0.5, fract(since * 13.0));
        vec3 ink = fract(vTone.y * 3.0) < 0.34 ? vec3(1.0, 0.1, 0.5) : fract(vTone.y * 3.0) < 0.67 ? vec3(0.1, 0.75, 1.0) : vec3(1.0, 0.45, 0.05);
        float tube = smoothstep(0.075, 0.03, far), halo = exp(-far * 9.0);
        vec3 colour = vec3(0.012, 0.012, 0.018) + ink * mix(0.035 * tube, (tube * 1.8 + halo * 0.3) * flicker * (0.8 + beat * 0.8), lit);
        float frame = step(0.92, max(abs(at.x), abs(at.y)));
        colour = mix(colour, vec3(0.05, 0.05, 0.07), frame);
        gl_FragColor = vec4(hazed(colour, vFar), 1.0);
      }`,
  }), list.length);
  const holder = new THREE.Object3D();
  const toneList = new Float32Array(list.length * 3);
  list.forEach(({x, y, z, size, turn, shape, colour, from}, index) => {
    holder.position.set(x, y, z);
    holder.rotation.set(0, turn, 0);
    holder.scale.set(size, size, 1);
    holder.updateMatrix();
    mesh.setMatrixAt(index, holder.matrix);
    toneList.set([shape, colour, from], index * 3);
  });
  geometry.setAttribute("aTone", new THREE.InstancedBufferAttribute(toneList, 3));
  mesh.frustumCulled = false;

  return mesh;
}

// Street lamps: a curved pole over the road, a head, and light that comes on with a flare
function buildLamps(list, shared) {
  const group = new THREE.Group();
  const pole = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -1, 0], [0, 4, 0], [0, 6.2, 0.3], [0, 6.9, 1.2], [0, 6.8, 2.1]].map((spot) => new THREE.Vector3(...spot))), 24, 0.09, 8, false);
  const poles = new THREE.InstancedMesh(pole, new THREE.MeshStandardMaterial({color: 0x3a3d46, metalness: 0.8, roughness: 0.3}), list.length);
  const heads = new THREE.InstancedMesh(buildLoft([[1.75, 6.8, 0.06, 0.05], [2.0, 6.82, 0.2, 0.11, 3, 2], [2.5, 6.78, 0.22, 0.09, 3, 2], [2.8, 6.74, 0.08, 0.03]], {round: 16}), poles.material, list.length);
  const holder = new THREE.Object3D();
  const glowSpot = [];
  const whenList = [];
  list.forEach(({x, y, z, turn, from}, index) => {
    holder.position.set(x, y, z);
    holder.rotation.set(0, turn, 0);
    holder.updateMatrix();
    poles.setMatrixAt(index, holder.matrix);
    heads.setMatrixAt(index, holder.matrix);
    const spot = new THREE.Vector3(0, 6.66, 2.3).applyMatrix4(holder.matrix);
    glowSpot.push(spot.x, spot.y, spot.z);
    whenList.push(from);
  });
  const glowShape = new THREE.BufferGeometry();
  glowShape.setAttribute("position", new THREE.Float32BufferAttribute(glowSpot, 3));
  glowShape.setAttribute("aFrom", new THREE.Float32BufferAttribute(whenList, 1));
  const points = new THREE.Points(glowShape, glowing({
    uniforms: shared,
    vertexShader: `attribute float aFrom; uniform float now, beat, high; varying float vShine;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        float since = now - aFrom;
        vShine = since < 0.0 ? 0.0 : (0.75 + beat * 0.5 + 2.0 * exp(-since * 4.0)) * smoothstep(260.0, 60.0, -seen.z) * smoothstep(2.0, 9.0, -seen.z);
        gl_Position = projectionMatrix * seen; gl_PointSize = clamp(high * 1.9 / -seen.z, 2.0, high * 0.16);
      }`,
    fragmentShader: `uniform vec3 lampColour; varying float vShine;
      void main() { float far = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(lampColour * vShine * (smoothstep(0.22, 0.05, far) * 1.6 + pow(max(0.0, 1.0 - far), 3.0) * 0.5), 1.0); }`,
  }));
  for (const part of [poles, heads, points]) part.frustumCulled = false;
  group.add(poles, heads, points);

  return group;
}

// `passed(s)`: the second of the beat at which the race passes a distance, `liftAt(s)`: how high the road is there
export function buildCity(course, random, passed, height) {
  const shared = {now: {value: 0}, beat: {value: 0}, kick: {value: 0}, level: {value: new Float32Array(BANDS)}, sun: {value: 0}, high: {value: height},
                  tint: {value: new THREE.Color(0x1f6bff)}, other: {value: new THREE.Color(0xff3aa0)}, lampColour: {value: new THREE.Color(0xffb060)},
                  stone: {value: new THREE.Color(0x14151f)}, skylight: {value: new THREE.Color(0x3a4a80)}, fogColour: {value: new THREE.Color(0x141a33)}, thick: {value: 0.006}};
  const towerList = [];
  const speakerList = [];
  const signList = [];
  const lampList = [];
  const flameList = [];
  const bowlList = [];
  const fountainList = [];
  const frame = course.frame(0);
  const spot = new THREE.Vector3();
  const flat = (s, across) => {
    course.frame(s, frame);
    const turn = Math.atan2(frame.ahead.x, frame.ahead.z);
    return {x: frame.spot.x - Math.cos(turn) * across, z: frame.spot.z + Math.sin(turn) * across, y: frame.spot.y, turn};
  };
  // Places are taken along the ground, so a loop in the road does not put up its own towers twice
  let lastGround = -99;
  let station = 0;
  for (let s = 0; s < course.length; s += 1) {
    const ground = course.groundAt(s);
    if (ground - lastGround < 6.5) continue;
    lastGround = ground;
    station += 1;
    const from = passed(s);
    for (const half of [-1, 1]) {
      if (station % 2 === 0) {
        const isSpeaker = random() < 0.3;
        const wide = 9 + random() * 4;
        const far = 17 + random() * 5 + (isSpeaker ? 0 : random() * 4);
        const {x, z, turn} = flat(s, half * (far + 4));
        const high = isSpeaker ? 15 + random() * 14 : 20 + random() ** 2 * 55;
        const seed = random();
        towerList.push({x, y: 0, z, wide: 8, high, deep: wide, turn, seed, band: random(), from});
        if (isSpeaker) {
          // Their faces look at the road
          const face = turn + half * Math.PI / 2;
          for (let row = 0; row < Math.floor((high - 1) / 5); row += 1) for (const along of [-0.24, 0.24]) {
            const front = flat(s, half * (far - 0.1));
            speakerList.push({x: front.x + Math.sin(turn) * along * wide, y: 3.2 + row * 5, z: front.z + Math.cos(turn) * along * wide, size: row % 3 === 2 ? 1.25 : 1.9, turn: face,
                              seed: random(), band: (row % 5) / 5 + random() * 0.15, from});
          }
        }
        if (random() < 0.3 && high > 30) bowlList.push({x, y: high, z, wide: 3.4, high: 5 + random() * 4, from: from + random() * 0.4});
        if (!isSpeaker && random() < 0.55) {
          const front = flat(s + random() * 4, half * (far - 0.3));
          signList.push({x: front.x, y: 4.5 + random() * 9, z: front.z, size: 2.6 + random() * 2.6, turn: front.turn + half * Math.PI / 2 * 0.62 + Math.PI * (half < 0 ? 0 : 0), shape: random(), colour: random(), from});
        }
      }
      if (station % 4 === 1) {
        // A second row far behind, so no gap shows the empty night
        const {x, z, turn} = flat(s, half * (42 + random() * 30));
        towerList.push({x, y: 0, z, wide: 14 + random() * 8, high: 35 + random() ** 2 * 75, deep: 14 + random() * 10, turn: turn + random() * 0.4, seed: random(), band: random(), from: from + 1});
      }
    }
    if (station % 3 === 0) {
      const half = station % 6 === 0 ? 1 : -1;
      const {x, y, z, turn} = flat(s, half * (HALF + 0.9));
      course.frame(s, frame);
      if (frame.up.y > 0.95) lampList.push({x, y, z, turn: turn + half * Math.PI / 2, from});
    }
    if (station % 37 === 20) {
      const half = random() < 0.5 ? -1 : 1;
      const {x, z} = flat(s, half * 12);
      fountainList.push({x, z, from});
      for (let jet = 0; jet < 14; jet += 1) {
        const round = (jet / 14) * Math.PI * 2;
        flameList.push({x: x + Math.cos(round) * 2.3, y: 1, z: z + Math.sin(round) * 2.3, wide: 1.4, high: 5, band: jet / 14, from});
      }
      flameList.push({x, y: 2.4, z, wide: 2.8, high: 7, band: 0.05, from});
    }
  }
  // Flame bars on both kerbs, each with its own frequency
  for (let s = 0, number = 0; s < course.length; s += 3.2, number += 1) {
    for (const half of [-1, 1]) {
      course.place(s, half * (HALF + 0.25), 0.3, spot);
      course.frame(s, frame);
      if (frame.up.y > 0.93) flameList.push({x: spot.x, y: spot.y, z: spot.z, wide: 1.15, high: 1.9, band: ((number % 24) / 23), from: passed(s)});
    }
  }

  const group = new THREE.Group();
  const bars = buildFlames(flameList, {bands: BANDS});
  const bowls = buildFlames(bowlList, {bands: BANDS});
  bowls.material.uniforms.far.value = 420;
  const basin = new THREE.LatheGeometry([[0, 0], [3, 0], [3.3, 0.7], [3, 1.1], [2.6, 0.8], [0.7, 0.9], [0.5, 2], [1.5, 2.3], [1.2, 2.5], [0, 2.3]].map(([r, y]) => new THREE.Vector2(r, y)), 48);
  const stoneSkin = new THREE.MeshStandardMaterial({color: 0x2c2a33, roughness: 0.45, metalness: 0.4});
  for (const {x, z} of fountainList) {
    const mesh = new THREE.Mesh(basin, stoneSkin);
    mesh.position.set(x, 0, z);
    group.add(mesh);
  }
  // The ground between the towers: dark, with side streets that glow faintly
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12000, 14000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: "varying vec3 at; varying float vFar; void main() { at = (modelMatrix * vec4(position, 1.0)).xyz; vec4 seen = viewMatrix * vec4(at, 1.0); vFar = -seen.z; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float beat; uniform vec3 stone, tint; varying vec3 at; varying float vFar;
      ${NOISE} ${FOG}
      void main() {
        vec2 block = at.xz / 46.0 + vec2(soft2(at.xz * 0.011), soft2(at.zx * 0.009)) * 0.7;
        vec2 away = abs(fract(block) - 0.5);
        float soft = fwidth(block.x) + fwidth(block.y);
        float street = max(smoothstep(0.035 + soft, 0.0, 0.5 - away.x), smoothstep(0.035 + soft, 0.0, 0.5 - away.y));
        float dots = step(0.72, soft2(at.xz * 0.33));
        vec3 colour = stone * (0.3 + 0.4 * soft2(at.xz * 0.04)) + vec3(1.0, 0.5, 0.18) * street * (0.05 + dots * 0.12) + tint * street * beat * 0.05;
        gl_FragColor = vec4(hazed(colour, vFar), 1.0);
      }`,
  }));
  ground.position.set(0, -1.05, course.length / 3);
  const towers = buildTowers(towerList, shared);
  group.add(towers, buildSpeakers(speakerList, shared), buildSigns(signList, shared), buildLamps(lampList, shared), bars, bowls, ground);

  group.shared = shared;
  group.show = (t, {beat, kick, level}) => {
    shared.now.value = t;
    shared.beat.value = beat;
    shared.kick.value = kick;
    shared.level.value.set(level);
    bars.show(t, beat, level);
    bowls.show(t, beat, level);
  };

  return group;
}
