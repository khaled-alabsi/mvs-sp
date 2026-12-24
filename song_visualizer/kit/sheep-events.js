// The three times the flock does what no fence expects: it builds a tower of sheep and falls over the fence, it is shot
// up to the moon, and it runs a wall of a thousand signs out of its nerve. Each is drawn from `u`, its own seconds.
// `ctx.emit(who, fill, frame)` puts sheep number `who` into the picture; `ctx.shot` takes the camera's place.
import * as THREE from "three";
import {SURFACE, buildBlock, buildLeaf, buildLump, buildPost} from "./sheep-props.js";
import {buildWalk, breathe, soar, stand, STAND} from "./sheep-moves.js";
import {buildClouds} from "./sheep-world.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FLOCK = 58;
const LEVEL = 0.36;
const MOONLING = 1.45;                 // how large the sheep are beside the moon

export function buildEvents(props, light) {
  const random = buildRandom(911);
  const dice = Array.from({length: 4000}, () => random());
  const roll = (n) => dice[((n % dice.length) + dice.length) % dice.length];
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), one = V(), unit = V(1, 1, 1);
  const frameAt = (x, y, z, rx, ry, rz) => matrix.compose(one.set(x, y, z), turn.setFromEuler(euler.set(rx, ry, rz, "YXZ")), unit).clone();

  // ---------- the tower ----------
  const places = Array.from({length: FLOCK}, (_, k) => {
    const level = Math.floor(k / 3), round = k * 2.1 + level * 1.3;
    const wide = 0.42 - level * 0.008;
    return {level, x: Math.cos(round) * wide, z: Math.sin(round) * wide * 0.7, heading: round + 1.2 + (roll(k) - 0.5), lean: (roll(k + 60) - 0.5) * 0.3};
  });
  const HIGH = Math.ceil(FLOCK / 3) * LEVEL;
  // where the column's level stands: it sways, then bends over towards +z like a tree
  const columnAt = (u, share) => {
    const sway = Math.sin((u - 4.2) * 2.6) * 0.55 * smooth(4, 4.8, u) * (1 - smooth(6.4, 7.4, u));
    const bend = smooth(6.3, 8.2, u) * 1.55;
    let y = 0, z = -1.9;
    const steps = 12;
    for (let n = 0; n < steps; n += 1) {
      const at = (n + 0.5) / steps * share, angle = bend * at ** 1.3;
      y += Math.cos(angle) * HIGH * share / steps;
      z += Math.sin(angle) * HIGH * share / steps;
    }
    return {x: sway * share * share, y: y + 0.3, z, angle: bend * share ** 1.3, lean: -Math.cos((u - 4.2) * 2.6) * 0.1 * sway};
  };
  const tower = (u, ctx) => {
    for (let k = 0; k < FLOCK; k += 1) {
      const place = places[k], share = place.level * LEVEL / HIGH;
      const arrives = 0.7 + k * 0.062, release = 8.25 + (1 - share) * 0.55 + roll(k + 7) * 0.15;
      const who = k === FLOCK - 1 ? 0 : k + 1;
      if (u < arrives - 0.55) {
        // running to the foot of the tower
        const far = (arrives - 0.55 - u) * 2.6 + 1.1, side = (roll(k + 11) - 0.5) * 2.6;
        if (far > 9) continue;
        ctx.emit(who, (p) => {
          const z = -1.9 - far, bounce = Math.abs(Math.sin(u * 9 + k));
          soar(p, {stretch: 0.3 + bounce * 0.5, seed: k, t: u});
          p.at.set(side * clamp(far / 4), STAND + bounce * 0.16, z);
          p.heading = 0; p.pitch = Math.sin(u * 9 + k) * 0.15;
          p.y = 0;
          soar(p, {stretch: bounce, seed: k, t: u});
        });
      } else if (u < release) {
        const spot = columnAt(u, share);
        const up = smooth(arrives - 0.55, arrives, u);
        const x = spot.x + place.x, y = spot.y + place.z * Math.sin(spot.angle) * -1, z = spot.z + place.z * Math.cos(spot.angle);
        ctx.emit(who, (p) => {
          soar(p, {stretch: up < 1 ? 1 - Math.abs(up * 2 - 1) : 0.08, seed: k, t: up < 1 ? u : u * 0.4});
          p.at.set(0, 0, 0); p.heading = 0; p.pitch = up < 1 ? -0.7 * (1 - up) : place.lean;
          soar(p, {stretch: up < 1 ? 0.6 : 0.05, seed: k, t: u * 0.5});
          if (up >= 1) { p.squash = 0.06 + Math.abs(Math.sin(u * 8.9 + place.level)) * 0.05; p.neck = -0.1 + Math.sin(u * 2 + k) * 0.25; p.head = 0.15; p.ears = 0.1; }
        }, frameAt(mix(x * 3, x, up), mix(STAND, y, up) + Math.sin(up * Math.PI) * 0.6, mix(-3, z, up), spot.angle * up, place.heading * up, spot.lean + place.lean * 0.3));
      } else {
        // let go: a long arc over the fence, legs stretched out
        const from = columnAt(release, share), age = u - release;
        const vy = 2.2 + share * 1.8 + roll(k + 3) * 1.2, vz = 2.0 + share * 2.6 + roll(k + 5) * 1.4, vx = (roll(k + 9) - 0.5) * 3 + place.x * 2;
        const x = from.x + place.x + vx * age, z = from.z + place.z + vz * age;
        let y = from.y + vy * age - 3.3 * age * age;
        const lands = (vy + Math.sqrt(vy * vy + 13.2 * (from.y - 0.55))) / 6.6;
        if (age < lands) {
          ctx.emit(who, (p) => { p.at.set(0, 0, 0); p.heading = 0; p.pitch = 0; p.roll = 0; soar(p, {stretch: smooth(0, 0.4, age), seed: k, t: u}); },
            frameAt(x, y, z, mix(from.angle, 0.2, smooth(0, 1, age)), place.heading * (1 - smooth(0, 0.8, age)), Math.sin(age * 3 + k) * 0.3));
        } else {
          y = 0;
          const after = age - lands, run = after * 2.2;
          ctx.emit(who, (p) => {
            stand(p, from.x + place.x + vx * lands, from.z + place.z + vz * lands + run * 0.2, vx * 0.15);
            p.y = STAND - 0.16 * Math.sin(clamp(after / 0.35) * Math.PI);
            p.roll = Math.sin(after * 34) * 0.14 * smooth(0.3, 0.45, after) * (1 - smooth(0.8, 1, after));
            p.squash = 0.14 * Math.sin(clamp(after / 0.3) * Math.PI);
          });
        }
      }
    }
    const top = columnAt(u, 1);
    if (u < 3.2) ctx.shot([5.5 - u * 0.5, 0.45, -8.2], [0, 1.4 + u * 0.55, -1.7], 48, {from: [4.6 - u * 0.4, 0.5, -8], to: [0, 1.8 + u * 0.6, -1.7], view: 44});
    else if (u < 6.3) ctx.shot([2.8, 0.35, -5.6 + (u - 3.2) * 0.1], [top.x * 0.5, 3.5 + (u - 3.2) * 0.25, -1.8], 62, {from: [2.6, 0.35, -6.4], to: [top.x * 0.5, 4 + (u - 3.2) * 0.25, -1.8], view: 52});
    else if (u < 8.6) ctx.shot([13, 2.4, -1.4 + (u - 6.3) * 0.4], [0, 3.8, 0], 50, {from: [10.5, 0.4, -0.6 + (u - 6.3) * 0.2], to: [0, 4.3, 0.1], view: 46});
    else {
      ctx.shot([2.5 - (u - 8.6) * 0.3, 0.5, 13.5], [0.3, 4.5 - (u - 8.6) * 0.9, 0], 56, {from: [1.4, 0.4, 11], to: [0.3, 4.7 - (u - 8.6) * 1.0, 0], view: 44});
      ctx.moon(V(-0.12, 0.36, -1), 0.2);
    }
    return {land: "meadow", fence: {kind: "tower", top: 5.2, from: ctx.from, grown: null, wide: 40}};
  };

  // ---------- the rocket ----------
  const group = new THREE.Group();
  const row = (shape, surface, list, parent) => {
    const made = props.row(shape, surface, list.length);
    list.forEach((item, n) => made.put(n, ...item));
    made.show();
    parent.add(made);
    return made;
  };
  // the trampoline, the plank and the mower
  const yard = new THREE.Group();
  const bed = new THREE.Group();
  row(new THREE.TorusGeometry(1, 0.07, 10, 48).rotateX(Math.PI / 2), SURFACE.metal, [[[0, 0.5, 0], [0.95, 1, 0.95], [0, 0, 0], 0x3060a0]], yard);
  row(new THREE.CircleGeometry(0.92, 48).rotateX(-Math.PI / 2), SURFACE.stone, [[[0, 0, 0], [1, 1, 1], [0, 0, 0], 0x1a1c22]], bed);
  row(buildPost(), SURFACE.metal, Array.from({length: 6}, (_, n) => [[Math.cos(n * 1.047) * 0.88, 0, Math.sin(n * 1.047) * 0.88], [0.07, 0.5, 0.07], [0, 0, 0], 0x808890]), yard);
  row(buildBlock(), SURFACE.wood, [[[1.9, 0.22, 0.3], [1.9, 0.06, 0.32], [0, 0.2, 0.19], 0x9a7448]], yard);
  row(buildLump(71, 0.1, 2), SURFACE.stone, [[[1.9, 0.1, 0.3], [0.14, 0.12, 0.2], [0, 0, 0], 0x55555c]], yard);
  row(buildBlock(), SURFACE.paint, [[[-2.0, 0.27, 0.4], [0.75, 0.22, 0.5], [0, 0.3, 0], 0xb02a1c], [[-2.0, 0.47, 0.36], [0.34, 0.2, 0.3], [0, 0.3, 0], 0x2c2c32],
    [[-2.55, 0.62, 0.56], [0.05, 0.85, 0.05], [0, 0.3, 0.7], 0x1c1c20], [[-2.83, 0.93, 0.65], [0.07, 0.05, 0.5], [0, 0.3, 0], 0x1c1c20]], yard);
  row(new THREE.CylinderGeometry(1, 1, 1, 18).rotateX(Math.PI / 2), SURFACE.metal, [[-2.34, 0.55], [-1.66, 0.34], [-2.29, 0.12], [-1.62, -0.1]].map(([x, z], n) => [[x, 0.13, 0.3 + z * 0.6 + (n % 2) * 0.1], [0.13, 0.13, 0.09], [0, 0.3, 0], 0x222226]), yard);
  yard.add(bed);
  group.add(yard);
  // clouds seen from above
  const high = new THREE.Group();
  high.add(buildClouds(light, Array.from({length: 2200}, (_, n) => {
    const turnAt = roll(n * 3) * 6.283, away = 1 + roll(n * 3 + 1) ** 0.75 * 58;
    return [Math.cos(turnAt) * away, 55.4 - roll(n * 3 + 2) * 2.6, Math.sin(turnAt) * away, 1.1 + roll(n + 2) * 2.4];
  })));
  group.add(high);
  // the moon with a fence round it
  const moon = new THREE.Group();
  const R = 3, MY = 300;
  row(new THREE.SphereGeometry(1, 96, 64), SURFACE.moon, [[[0, MY, 0], [R, R, R], [0.3, 0.6, 0], 0xb8b8ac, 0.13]], moon);
  const ringAt = (a) => V(Math.cos(a) * R, MY + Math.sin(a * 2) * 0.12, Math.sin(a) * R);
  row(buildBlock(), SURFACE.wood, Array.from({length: 150}, (_, n) => {
    const a = n / 150 * Math.PI * 2, at = ringAt(a), tall = 0.46 + (n % 7 === 0 ? 0.1 : 0);
    return [[at.x * (1 + tall / R / 2), at.y, at.z * (1 + tall / R / 2)], [tall, 0.07, 0.035], [0, -a, 0], 0xa07a50, 0.04];
  }), moon);
  row(new THREE.TorusGeometry(R + 0.16, 0.018, 8, 200).rotateX(Math.PI / 2), SURFACE.wood, [[[0, MY + 0.02, 0], [1, 1, 1], [0, 0, 0], 0x80603c, 0.03]], moon);
  const bellShape = new THREE.LatheGeometry([[0.001, 0], [0.04, -0.01], [0.055, -0.08], [0.085, -0.13], [0.075, -0.135], [0.001, -0.07]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const bells = props.row(bellShape, SURFACE.metal, 36);
  moon.add(bells);
  group.add(moon);

  const rocket = (u, ctx) => {
    yard.visible = u < 3.8;
    high.visible = u >= 3.8 && u < 6.4;
    moon.visible = u >= 6.4;
    if (u < 3.8) {
      let dip = 0;
      for (let k = 0; k < 26; k += 1) {
        const at = 0.25 + k * 0.18, age = u - at, who = k === 9 ? 0 : k + 1;
        if (age > -0.5) dip = Math.max(dip, Math.sin(clamp((age + 0.08) / 0.2) * Math.PI));
        if (age < 0) {
          // they wait in a half ring, each on its own spot, and hop in
          const round = Math.PI * (0.08 + 0.84 * ((k * 11) % 26) / 25), away = 2.5 + (k % 3) * 0.75;
          const wx = Math.cos(round) * away * 1.25, wz = -1.5 - Math.sin(round) * away;
          const hop = smooth(-0.45, 0, age), heading = Math.atan2(-wx, -1.5 - wz);
          ctx.emit(who, (p) => {
            stand(p, wx, wz, heading);
            if (hop <= 0) { breathe(p, u, k * 0.37); return; }
            p.at.set(mix(wx, 0, hop), mix(STAND, 1.0, hop) + Math.sin(hop * Math.PI) * 0.8, mix(wz, -1.5, hop));
            soar(p, {stretch: Math.sin(hop * Math.PI), seed: k, t: u});
          });
        } else {
          const y = 1.0 + age * 9.5 - age * age * 1.1, x = Math.sin(k * 2.4) * age * 1.3, z = -1.5 + Math.cos(k * 1.7) * age * 0.9;
          if (y < 26) ctx.emit(who, (p) => { p.at.set(0, 0, 0); p.heading = 0; p.pitch = 0; p.roll = 0; soar(p, {stretch: 1, seed: k, t: u}); },
            frameAt(x, y, z, -0.9 + Math.sin(age * 3 + k) * 0.5, k * 1.3 + age * (k % 3 - 1) * 2, Math.sin(age * 4 + k) * 0.4));
        }
      }
      bed.position.y = 0.5 - dip * 0.22;
      yard.position.z = -1.5;
      if (u < 2.1) ctx.shot([3.9 - u * 0.5, 0.95, 2.4], [0, 1.0 + u * 0.3, -1.5], 48);
      else ctx.shot([2.6, 0.35, 1.3], [0, 1.2 + (u - 2.1) * 2.6, -1.8], 62);
      return {land: "gardens", fence: {kind: "picket", from: null}};
    }
    if (u < 6.4) {
      const age = u - 3.8;
      for (let k = 0; k < 40; k += 1) {
        const who = k === 0 ? 0 : k;
        const y = 54 + (age + roll(k + 40) * 2.6 - 1.2) * 3.2, x = (roll(k + 80) - 0.5) * 9, z = (roll(k + 120) - 0.5) * 7;
        const at = k === 0 ? [0.3, 58.4 + age * 1.1, 1.2] : [x, y, z];
        ctx.emit(who, (p) => { p.at.set(0, 0, 0); p.heading = 0; p.pitch = 0; p.roll = 0; soar(p, {stretch: 0.5 + 0.5 * Math.sin(u * 4 + k), seed: k, t: u}); },
          frameAt(at[0], at[1], at[2], -0.5 + Math.sin(u * 2 + k) * 0.5, k * 2.4 + u * 0.4, Math.sin(u * 3 + k * 2) * 0.5));
      }
      ctx.shot([3.2, 61 + age * 0.9, 6.2 - age * 0.4], [0, 58.2 + age * 1.1, 0], 50);
      ctx.moon(V(-0.55, 0.12, -1), 0.1);
      return {land: null};
    }
    // on the moon: one after the other over its fence, slowly, and bells float by
    const age = u - 6.4;
    for (let k = 0; k < 16; k += 1) {
      // up the rim of the moon on both sides, so each is seen from its side with the sky behind
      const lane = [0.1, 3.04, 0.42, 2.72, -0.12][k % 5], begin = -2.4 + k * 0.52, step = (age - begin) * 0.36 - 0.55;
      if (step < -0.75 || step > 0.95) continue;
      const jump = Math.max(0, 1 - (step / 0.36) ** 2);
      // on the moon's ground: its feet point to the middle of the moon, and it walks up the face of it
      const lat = step * 1.1, away = R - 0.015;
      const up = V(Math.cos(lat) * Math.cos(lane), Math.sin(lat), Math.cos(lat) * Math.sin(lane));
      const ahead = V(-Math.sin(lat) * Math.cos(lane), Math.cos(lat), -Math.sin(lat) * Math.sin(lane));
      const basis = new THREE.Matrix4().makeBasis(V().crossVectors(up, ahead), up, ahead).scale(V(MOONLING, MOONLING, MOONLING)).setPosition(up.x * away, MY + up.y * away, up.z * away);
      ctx.emit(k === 3 ? 0 : k + 1, (p) => {
        stand(p, 0, 0, 0);
        const walk = step * 16 + k;
        if (jump > 0) {
          const high = jump * 0.62;
          p.at.y = high;
          p.pitch = -step * 1.5;
          p.neck = 0.15; p.head = -0.25; p.ears = 0.6; p.earFlap = 0.4;
          p.feet.forEach((foot, leg) => {
            foot.spot.y = high + 0.2 * jump;
            foot.spot.z += (leg < 2 ? 0.16 : -0.22) * jump;
            foot.tip = (leg < 2 ? -0.9 : -1.1) * jump;
          });
        } else {
          p.feet.forEach((foot, leg) => {
            const swing = Math.sin(walk + (leg === 0 || leg === 3 ? 0 : Math.PI));
            foot.spot.y = Math.max(0, swing) * 0.07;
            foot.spot.z += Math.cos(walk + (leg === 0 || leg === 3 ? 0 : Math.PI)) * 0.07;
          });
        }
      }, basis);
    }
    for (let n = 0; n < 36; n += 1) {
      const a = roll(n + 200) * 6.283 + age * 0.12, away = R + 0.7 + roll(n + 240) * 2;
      bells.put(n, [Math.cos(a) * away, MY + (roll(n + 280) - 0.5) * 5.5 + Math.sin(age + n) * 0.18, Math.sin(a) * away], [0.9, 0.9, 0.9],
        [Math.sin(age * 1.3 + n) * 0.6, 0, Math.cos(age + n * 2) * 0.6], 0xd8a840, 0.12);
    }
    bells.show();
    ctx.shot([2.6 - age * 0.55, MY + 1.3 - age * 0.12, 12.4 - age * 0.45], [0, MY + 0.2, 0], 40, {from: [1.6 - age * 0.3, MY + 1.2, 13 - age * 0.3], to: [0, MY + 0.1, 0], view: 42});
    ctx.moon(V(-0.8, 0.5, -0.6), 0.03);
    return {land: null};
  };

  // ---------- the wall of signs that loses its nerve ----------
  const wall = new THREE.Group();
  const COLS = 74, ROWS = 14;
  const boards = props.row(buildBlock(), SURFACE.sign, COLS * ROWS);
  const stakes = props.row(buildPost(), SURFACE.wood, COLS);
  const feet = props.row(buildLeaf(), SURFACE.wood, COLS * 2);
  const puffs = props.row(buildLump(81, 0.55, 2), SURFACE.cloud, 260);
  wall.add(boards, stakes, feet, puffs);
  group.add(wall);
  const TURN = 6.2;
  const gallops = Array.from({length: FLOCK}, (_, k) => {
    const x = ((k % 9) - 4) * 1.05 + (roll(k + 300) - 0.5) * 0.6, start = -13.5 - Math.floor(k / 9) * 1.5 - roll(k + 340) * 0.9;
    const speed = 2.5 + roll(k + 380) * 0.25;
    // once the wall runs, the flock swings after the half that flees to the left
    const path = (u) => {
      const late = Math.max(0, u - 7.4);
      return {x: x - 0.5 * late * late, y: 0, z: start + u * speed, heading: Math.atan2(-late, speed)};
    };
    return {path, pose: buildWalk(path, -0.5, 13.5, {period: 0.36, gait: "run"})};
  });
  // the end of it: the black one on the one sign that did not get away, chewing on another, the flock behind it, and the
  // last signs hopping over the hill
  const finale = new THREE.Group();
  row(buildLump(83, 0.18, 4), SURFACE.leaf, [[[3, -4.5, 30], [17, 9, 9], [0, 0, 0], 0x14343a], [[-19, -4, 32], [14, 8, 9], [0, 1, 0], 0x102c34]], finale);
  row(buildBlock(), SURFACE.sign, [[[0.05, 0.016, 5.78], [1.25, 0.82, 0.03], [-Math.PI / 2, Math.PI + 0.12, 0], 0x7c7c7c, 0]], finale);
  const held = props.row(buildBlock(), SURFACE.sign, 1);
  const runners = props.row(buildBlock(), SURFACE.sign, 9), legs = props.row(buildPost(), SURFACE.wood, 9);
  finale.add(held, runners, legs);
  group.add(finale);
  const ending = (u, ctx) => {
    const v = u - 8.9;
    finale.visible = true;
    wall.visible = false;
    const bones = ctx.emit(0, (p) => {
      stand(p, 0, 6, Math.PI + 0.55, {y: 0.032});
      p.ground = 0.032;
      breathe(p, u, 0.4, ctx.beat * 0.4);
      p.headYaw = 0.12; p.neckYaw = 0.1;
      p.neck = -0.12 + Math.sin(u * 3) * 0.04; p.head = 0.02;
      p.jaw = Math.max(0, Math.sin(u * 11)) * 0.28;
      p.headRoll = Math.sin(u * 5.5) * 0.12;
      p.ears = 0; p.earSize = 1.2;
    });
    const mouth = V(0, -0.062, 0.19).applyMatrix4(bones[2]);
    held.put(0, [mouth.x - 0.15, mouth.y - 0.08, mouth.z - 0.01], [0.38, 0.25, 0.03], [0, Math.PI + 0.2, 0.42 + Math.sin(u * 11) * 0.08], 0xd8d8d8);
    held.show();
    for (let k = 1; k < 24; k += 1) {
      const x = ((k % 8) - 3.5) * 0.95 + (roll(k + 900) - 0.5) * 0.4, z = 7.7 + Math.floor(k / 8) * 1.25 + roll(k + 940) * 0.5;
      ctx.emit(k, (p) => breathe(stand(p, x, z, Math.PI + (roll(k + 970) - 0.5) * 0.9), u, roll(k), ctx.beat));
    }
    for (let k = 0; k < 9; k += 1) {
      const z = 15 + v * 4.5 + k * 1.5, x = (k - 4) * 1.25 + Math.sin(k * 3) * 0.5;
      const ground = Math.max(0, 1 - ((z - 30) / 9) ** 2 - ((x - 3) / 17) ** 2);
      const hop = Math.abs(Math.sin(u * 8 + k * 1.7)) * 0.55, y = -0.1 + Math.sqrt(ground) * 4.6 + hop, lean = Math.sin(u * 8 + k * 1.7) * 0.2;
      legs.put(k, [x, y, z], [0.09, 1.2, 0.09], [0, 0, lean], 0x8a6e4c);
      runners.put(k, [x - Math.sin(lean) * 1.3, y + Math.cos(lean) * 1.3, z - 0.06], [1.0, 0.66, 0.05], [0, Math.PI, lean], 0xe0e0e0, 0.1);
    }
    legs.show();
    runners.show();
    const down = smooth(0, 1.5, v), close = smooth(1.5, 2.45, v);
    const go = (from, to) => from.map((value, n) => mix(value, to[n], down));
    ctx.shot(go([2.8, 3.8, 0.2], [1.0 - close * 0.25, 0.75, 3.7 + close * 0.2]), go([0, 0.8, 7], [-0.12, 0.66, 6]), 42,
      {from: go([1.8, 3.6, 0.6], [0.45, 0.95, 2.9 + close * 0.2]), to: go([0, 1.0, 7], [-0.12, 0.66, 5.9]), view: 40});
    ctx.moon(V(-0.45, 0.2, 1), 0.085);
    return {land: "meadow", fence: null};
  };

  const nerve = (u, ctx) => {
    finale.visible = false;
    if (u >= 8.9) return ending(u, ctx);
    for (let k = 0; k < FLOCK; k += 1) {
      const gallop = gallops[k], z = gallop.path(u).z;
      if (z > 16) continue;
      ctx.emit(k, (p) => {
        gallop.pose(u, p);
        const beat = u / 0.36 * Math.PI * 2 + k;
        p.y = STAND + Math.abs(Math.sin(beat / 2)) * 0.05;
        p.pitch = Math.sin(beat) * 0.1;
        p.neck = 0.2 + Math.sin(beat + 1) * 0.1; p.head = -0.1; p.ears = 0.3; p.earFlap = Math.sin(beat) * 0.4;
      });
    }
    // every column: turns its boards, then pulls up its foot and runs
    let b = 0;
    for (let c = 0; c < COLS; c += 1) {
      const x = (c - (COLS - 1) / 2) * 0.56, side = x < 0 ? -1 : 1;
      const late = Math.abs(x) * 0.06 + roll(c + 500) * 0.3;
      const flinch = smooth(TURN + late, TURN + late + 0.3, u);
      const flee = Math.max(0, u - TURN - late - 0.55);
      const hop = Math.abs(Math.sin(flee * 11 + c)) * 0.3 * smooth(0, 0.2, flee);
      const px = x + side * flee * flee * 1.5 + side * flee * 0.6, pz = flee * (1.2 + roll(c + 540) * 1.4) + flee * flee * 0.7, py = hop + flee * 0.12;
      const lean = side * -0.28 * smooth(0, 0.4, flee) + Math.sin(flee * 11 + c) * 0.16 * smooth(0, 0.2, flee);
      stakes.put(c, [px, py, pz - 0.05], [0.07, 5.5 + roll(c) * 1.2, 0.07], [0, 0, lean], 0x66503a);
      for (const half of [0, 1]) {
        const step = Math.sin(flee * 11 + c + half * Math.PI);
        feet.put(c * 2 + half, [px + (half - 0.5) * 0.22, py - 0.12 + Math.max(0, step) * 0.15 - (flee > 0 ? 0 : 0.4), pz + step * 0.15], [0.36, 0.36, 0.36], [0, Math.PI / 2 * side + step * 0.4, 0], 0x4a3626);
      }
      for (let r = 0; r < ROWS; r += 1, b += 1) {
        const y = 0.3 + r * 0.42 + roll(c * 20 + r) * 0.08, share = y / 6;
        const shake = u < TURN ? Math.sin(u * 30 + c + r) * 0.015 * smooth(2, TURN, u) : 0;
        boards.put(b, [px - Math.sin(lean) * y + shake + (roll(c * 7 + r) - 0.5) * 0.06, py + y * Math.cos(lean), pz + (r % 3) * 0.02], [0.55, 0.36, 0.035],
          [flinch * (roll(c + r * 31) - 0.5) * 0.5, Math.PI + flinch * Math.PI * (r % 2 ? 1 : -1), lean+ (roll(c * 13 + r) - 0.5) * 0.24 + flinch * (roll(r + c) - 0.5) * 0.5 * share], 0xffffff, 0);
      }
    }
    for (let n = 0; n < 260; n += 1) {
      // wool that flies where the flock pounds
      const born = 1 + roll(n + 700) * 9, age = u - born;
      const who = gallops[n % FLOCK].path(born);
      const size = age > 0 && age < 1.6 ? (0.01 + roll(n + 740) * 0.022) * smooth(0, 0.1, age) * (1 - smooth(1, 1.6, age)) : 0;
      puffs.put(n, [who.x + (roll(n + 780) - 0.5) * age * 2, 0.6 + age * (1 + roll(n + 820)) - age * age * 0.8, who.z - age * 0.4], [size, size * 0.7, size], [age * 3, n, age * 2], 0xd0ccc0);
    }
    boards.show(); stakes.show(); feet.show(); puffs.show();
    const lead = -13.5 + u * 2.6, shake = smooth(1, TURN, u) * (1 - smooth(TURN, TURN + 1, u)) * ctx.beat * 0.09;
    if (u < 2.6) ctx.shot([1.6, 0.3 + shake, lead + 3.4], [0, 1.0, lead - 1.2], 52, {from: [0.9, 2.4 + shake, lead + 2.6], to: [0, 0.2, lead - 2], view: 44});
    else if (u < 4.6) ctx.shot([9.5, 2.2 + shake, -7 + (u - 2.6)], [0, 1.6, -2.4], 54, {from: [6, 3.4 + shake, -8.5 + (u - 2.6)], to: [-0.4, 0.8, -3.6], view: 46});
    else ctx.shot([2.6 - (u - 4.6) * 0.3, 1.1 + shake, -10.5 + (u - 4.6) * 0.9], [0, 2.2, 0], 58, {from: [1.4 - (u - 4.6) * 0.2, 2.8 + shake, -10.4 + (u - 4.6) * 1.1], to: [0, 1.3, -2], view: 46});
    return {land: "meadow", fence: null};
  };

  const all = {tower, rocket, break: nerve};
  return {group, draw(name, u, ctx) {
    yard.visible = high.visible = moon.visible = finale.visible = false;
    wall.visible = name === "break";
    return all[name](u, ctx);
  }};
}
