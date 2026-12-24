// Each part of the song has a time and a weather of its own: the sky, one sun, a second colour from the other side, the
// skyline, what runs in the joints, and what falls. Lights change the things; nothing is only tinted.
import * as THREE from "three";
import {buildPuffs} from "./chess-land.js";
import {hash} from "./chess-mat.js";
import {clamp, mix} from "./song.js";

const MOODS = {
  dawn: {top: 0x45699a, low: 0xc6d0da, cloudLight: 0xf4ece6, cloudDark: 0x7f8ca4, cover: 0.42, high: 0.3, stars: 0, disc: 0, glow: 0x5a4a40,
    sun: [-0.85, 0.3, 0.42], light: 0xffe6cc, power: 2.6, skyLight: 0xbcd2f2, floorLight: 0x687084, fill: 1.0, back: 0x8fb0ff, backPower: 1.2,
    fog: 0xaeb8c8, thick: 0.0036, skyline: "downs", rock: 0x76849a, earth: 0x646268, joint: [0x061626, 0x1c5a86, 0x9ad0e8], wet: 0.2, snow: 0, mud: 0},
  noon: {top: 0x1159bd, low: 0xb4dcf6, cloudLight: 0xffffff, cloudDark: 0x9ab4d4, cover: 0.62, high: 0.6, stars: 0, disc: 0, glow: 0x6a6450,
    sun: [-0.32, 0.86, 0.4], light: 0xfff4e0, power: 4.3, skyLight: 0x8ab8ff, floorLight: 0x8a7450, fill: 0.55, back: 0xffffff, backPower: 0.5,
    fog: 0xc4dcf0, thick: 0.0014, skyline: "peaks", rock: 0x96684a, earth: 0xb08a5c, joint: [0x290501, 0xff4d08, 0xffc040], wet: 0, snow: 0, mud: 0},
  evening: {top: 0x1f3f70, low: 0xf59a62, cloudLight: 0xffb880, cloudDark: 0x6b4557, cover: 0.5, high: 0.55, stars: 0, disc: 1, glow: 0x99481c,
    sun: [-0.78, 0.22, -0.2], light: 0xff9a58, power: 3.6, skyLight: 0x7a90d8, floorLight: 0x8a3a1c, fill: 0.8, back: 0x5a7aff, backPower: 1.1,
    fog: 0xb4706a, thick: 0.003, skyline: "mesas", rock: 0x5a3448, earth: 0x6a3c30, joint: [0x290501, 0xff4d08, 0xffc040], wet: 0, snow: 0, mud: 0},
  night: {top: 0x081030, low: 0x2c3c80, cloudLight: 0x7484c4, cloudDark: 0x141c44, cover: 0.55, high: 0.45, stars: 1, disc: 1, glow: 0x556a9a,
    sun: [-0.5, 0.5, 0.45], light: 0xa4bcff, power: 2.6, skyLight: 0x6a80d8, floorLight: 0x9a4418, fill: 1.15, back: 0xff6a20, backPower: 2.0,
    fog: 0x1c2450, thick: 0.0028, skyline: "mesas", rock: 0x20223e, earth: 0x2e2838, joint: [0x3a0800, 0xff5a0a, 0xffd050], wet: 0.15, snow: 0, mud: 0, fires: 1},
  rain: {top: 0x2c3c4c, low: 0x93a8ae, cloudLight: 0xaabcc4, cloudDark: 0x2c3844, cover: 0.24, high: 0.95, stars: 0, disc: 0, glow: 0x222a30,
    sun: [-0.6, 0.55, 0.45], light: 0xd0e4f4, power: 2.2, skyLight: 0xa8c8d8, floorLight: 0x4a463a, fill: 1.15, back: 0xbfe0ff, backPower: 0.7,
    fog: 0x74888e, thick: 0.0062, skyline: "peaks", rock: 0x42545c, earth: 0x3c362c, joint: [0x081418, 0x285058, 0x90b8c0], wet: 1, snow: 0, mud: 1, rain: 1},
  snow: {top: 0x6272a6, low: 0xe8dfec, cloudLight: 0xfff4f8, cloudDark: 0x8a88b0, cover: 0.34, high: 0.8, stars: 0, disc: 1, glow: 0x6a4a5a,
    sun: [0.7, 0.34, 0.5], light: 0xffdce4, power: 2.5, skyLight: 0xc8d4ff, floorLight: 0x7a7088, fill: 0.85, back: 0x8ab0ff, backPower: 0.9,
    fog: 0xc6c4da, thick: 0.0042, skyline: "peaks", rock: 0xc4cadf, earth: 0xc8cada, joint: [0x0a1a34, 0x3a6ea0, 0xcfeaff], wet: 0, snow: 0.72, mud: 0, flakes: 1},
  gold: {top: 0x3672b8, low: 0xffdc98, cloudLight: 0xfff0c0, cloudDark: 0xc08460, cover: 0.52, high: 0.5, stars: 0, disc: 1, glow: 0xb88028,
    sun: [-0.55, 0.36, 0.72], light: 0xffd27a, power: 3.9, skyLight: 0xb4d4ff, floorLight: 0xa86c2c, fill: 0.8, back: 0xffe0a0, backPower: 1.0,
    fog: 0xecc48c, thick: 0.0026, skyline: "downs", rock: 0xa47a4c, earth: 0x9c7442, joint: [0x3a1800, 0xe88a10, 0xffe080], wet: 0, snow: 0, mud: 0},
};
export const MOOD_PLAN = [[0, "dawn"], [18.588, "noon"], [29.78, "evening"], [57.377, "night"], [70.577, "rain"], [86.587, "noon"], [109.761, "snow"], [134.177, "night"], [150.581, "gold"]];

const one = new THREE.Color(), two = new THREE.Color();
const blend = (target, a, b, share) => target.copy(one.set(a)).lerp(two.set(b), share);

// `stage`: {scene, sun, hemi, back, sky, land, far}; gives back the name, the sun's way and what falls
export const applyMood = (stage, t) => {
  let n = 0;
  while (n + 1 < MOOD_PLAN.length && MOOD_PLAN[n + 1][0] <= t) n += 1;
  const now = MOODS[MOOD_PLAN[n][1]], before = MOODS[MOOD_PLAN[Math.max(0, n - 1)][1]];
  const share = n === 0 ? 1 : clamp((t - MOOD_PLAN[n][0] + 0.15) / 0.5);
  const number = (key) => mix(before[key] ?? 0, now[key] ?? 0, share);
  const {scene, sun, hemi, back, sky, board, far} = stage;
  const u = sky.uniforms;
  for (const key of ["top", "low", "cloudLight", "cloudDark", "glow"]) blend(u[key].value, before[key], now[key], share);
  u.cover.value = number("cover"); u.high_.value = number("high"); u.stars.value = number("stars"); u.disc.value = number("disc"); u.time.value = t;
  const way = new THREE.Vector3(...before.sun).lerp(new THREE.Vector3(...now.sun), share).normalize();
  u.sun.value.copy(way);
  blend(sun.color, before.light, now.light, share); sun.intensity = number("power");
  blend(hemi.color, before.skyLight, now.skyLight, share); blend(hemi.groundColor, before.floorLight, now.floorLight, share); hemi.intensity = number("fill");
  blend(back.color, before.back, now.back, share); back.intensity = number("backPower");
  blend(scene.fog.color, before.fog, now.fog, share); scene.fog.density = number("thick");
  blend(far.rock.color, before.rock, now.rock, share); blend(far.earth.color, before.earth, now.earth, share);
  for (const [name, mesh] of Object.entries(far.skylines)) mesh.visible = name === now.skyline;
  for (const [k, key] of ["deep", "mid", "hot"].entries()) blend(board.flow[key].value, before.joint[k], now.joint[k], share);
  board.state.wet.value = number("wet"); board.state.snow.value = number("snow"); board.state.mud.value = number("mud");
  return {name: MOOD_PLAN[n][1], way, rain: number("rain"), flakes: number("flakes"), fires: number("fires"), since: t - MOOD_PLAN[n][0]};
};

// rain, snow with ash, and a hundred fires round the field
export const buildWeather = (map) => {
  const group = new THREE.Group(), object = new THREE.Object3D();
  const drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 3.6, 0.07), new THREE.MeshBasicMaterial({color: 0xcfe4f0, transparent: true, opacity: 0.42, depthWrite: false}), 2400);
  const flake = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({color: 0xf4f6ff}), 1400);
  const ash = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.3), new THREE.MeshBasicMaterial({color: 0x3a3440}), 300);
  for (const mesh of [drops, flake, ash]) { mesh.frustumCulled = false; group.add(mesh); }
  const fireAt = Array.from({length: 100}, (_, n) => {
    const a = hash(n) * Math.PI * 2, far = 66 + hash(n + 1) * 80;
    return new THREE.Vector3(Math.sin(a) * far, -9 + hash(n + 2) * 3, Math.cos(a) * far * (Math.cos(a) > 0 ? 0.9 : 1));
  });
  const flames = buildPuffs(map, 200, 0xff7a18, 0.9, true), coals = buildPuffs(map, 100, 0xff3a08, 0.5, true);
  group.add(flames, coals);
  let eye = new THREE.Vector3();
  const fall = (mesh, amount, t, speed, sway, wide, seed) => {
    mesh.visible = amount > 0.02;
    if (!mesh.visible) return;
    for (let n = 0; n < mesh.count; n += 1) {
      const s = seed + n * 3, down = (hash(s) * 90 + t * speed * (0.8 + hash(s + 1) * 0.4)) % 90;
      object.position.set((hash(s + 2) - 0.5) * wide + Math.sin(t * 1.3 + n) * sway, 84 - down, (hash(s + 3) - 0.5) * wide + Math.cos(t * 1.1 + n) * sway);
      object.rotation.set(sway ? t * 3 + n : 0, 0, sway ? t * 2 : 0.12);
      // none right before the eye, where one drop would be a white bar
      object.scale.setScalar(n < mesh.count * amount && object.position.distanceToSquared(eye) > 900 ? 1 : 0);
      object.updateMatrix();
      mesh.setMatrixAt(n, object.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  const set = (t, mood, song, from) => {
    eye = from;
    fall(drops, mood.rain, t, 95, 0, 190, 1);
    fall(flake, mood.flakes, t, 7, 2.4, 190, 5000);
    fall(ash, mood.flakes, t, 4, 4, 160, 9000);
    flames.visible = coals.visible = mood.fires > 0.02;
    if (!flames.visible) return;
    fireAt.forEach((at, n) => {
      const band = song.bandAt(t, (n % 16) / 15), high = (2.6 + band * 5) * (0.6 + hash(n + 5));
      for (let k = 0; k < 2; k += 1) {
        const sprite = flames.children[n * 2 + k], lick = Math.sin(t * 13 + n * 3 + k * 2);
        sprite.position.set(at.x + lick * 0.4 * k, at.y + high * (0.4 + k * 0.45), at.z);
        sprite.scale.set(high * (0.55 - k * 0.2), high * (1 - k * 0.25), 1);
        sprite.material.rotation = lick * 0.2;
        sprite.material.opacity = mood.fires * (0.85 - k * 0.3);
      }
      coals.children[n].position.set(at.x, at.y + 0.5, at.z);
      coals.children[n].scale.setScalar(high * 2.2);
      coals.children[n].material.opacity = 0.32 * mood.fires;
    });
  };
  return {group, set};
};
