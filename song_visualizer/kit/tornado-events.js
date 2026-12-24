// The three great moments of `tornado`: `lake` (she draws the lake up into a spire of glass that opens as a chandelier of rain), `troupe`
// (twelve storms dance a round over the whole plain) and `eye` (the camera is taken into her, where it is still, and thrown out above the clouds).
import * as THREE from "three";
import {FIGURES, HIGH, SAMPLES, finishLine} from "./tornado-dance.js";
import {buildLakeLife} from "./tornado-things.js";
import {buildWind} from "./tornado-wind.js";
import {clamp, mix, smooth} from "./song.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

// each dancer of the troupe has a colour and a build of her own
const TROUPE = [[0xffa27a, 0xffd9c4, 0.95], [0x6fd8c8, 0xc8f4ec, 0.82], [0xf2c95a, 0xfff0c0, 1.05], [0xd77ad0, 0xf6d2f2, 0.78], [0x7aa0ff, 0xd4e0ff, 0.98], [0xf07a7a, 0xffd0d0, 0.86], [0x9ad86a, 0xe2f6d0, 0.9], [0xffffff, 0xeef4ff, 0.74], [0xc89a6a, 0xf0dcc4, 1.08], [0x8a7af0, 0xdcd6ff, 0.88], [0xff9ac0, 0xffe0ec, 0.8]];

export const PLACE_OF = {lake: "lake", troupe: "open", eye: "field"}, HOUR_OF = {lake: "hail", troupe: "red", eye: "night"};

export function buildEvents({scene, light, wind, random, spans, beatAt}) {
  const kinds = ["lake", "troupe", "eye"].map((name) => [random(), name]).sort((a, b) => a[0] - b[0]).map(([, name]) => name);
  const list = spans.map((span, n) => ({...span, kind: kinds[n % 3]}));
  const life = buildLakeLife(light, wind.own, random), dancers = TROUPE.map(([low, high, scale]) => {
    const one = buildWind(light, random, {threads: 70, puffs: 60, grains: 500, skins: 5, round: 40, up: 70});
    one.visible = false;
    one.own.uScale.value = scale;
    return Object.assign(one, {low: new THREE.Color(low), high: new THREE.Color(high), build: scale});
  });
  scene.add(life, ...dancers);

  // the round: two circles that turn against each other, and now and then all come in to the middle and go out again
  const seatOf = (n, k, out) => {
    const isInner = n < 5, count = isInner ? 5 : 7, place = isInner ? n : n - 5, close = Math.cos((k / 8) * TAU) * 0.5 + 0.5, far = isInner ? mix(26, 48, close) : mix(68, 112, close), a = (place / count) * TAU + (isInner ? 1 : -1) * (k / 32) * TAU;
    return out.set(Math.cos(a) * far, 0, Math.sin(a) * far);
  };
  const STEPS = ["sway", "sweep", "spin", "coil"], spot = V(0, 0, 0);
  const poseAt = (one, n, k, turn, grown) => {
    for (let place = 0; place < SAMPLES; place += 1) {
      const s = place / (SAMPLES - 1), late = Math.max(0, k - s * 0.9), step = STEPS[(Math.floor(late / 8) + n) % 4], u = (late % 8) / 8, now = FIGURES[step].at(s, u, late % 8, n % 2 ? 1 : -1), join = smooth(0, 1.2, late % 8), before = STEPS[(Math.floor(late / 8) + n + 3) % 4], was = join < 1 ? FIGURES[before].at(s, 1, 8, n % 2 ? 1 : -1) : now;
      seatOf(n, late, spot);
      const x = mix(was.x, now.x, join), z = mix(was.z, now.z, join), c = Math.cos(turn), d = Math.sin(turn), r = mix(was.r, now.r, join);
      one.line.line[place].set(spot.x + (x * c - z * d) * one.build, mix((1 - grown) * HIGH, HIGH, s), spot.z + (x * d + z * c) * one.build, r * one.build * 0.85 * mix(smooth(0, 0.5, s), 1, grown));
    }
    finishLine(one.line);
  };

  const VIEWS = {
    lake: [
      [0, (u, f, tall) => ({eye: V(-40, 5, 92), aim: V(f.x * 0.5, mix(34, 44, u), f.z), fov: 46})],
      [0.2, (u, f, tall) => ({eye: V(f.x + mix(36, 24, u), mix(4, 9, u), f.z + 40), aim: V(f.x, mix(14, 40, u), f.z), fov: 50})],
      [0.42, (u, f, tall) => ({eye: V(f.x + mix(70, 52, u), mix(22, 40, u), f.z + mix(74, 66, u)), aim: V(f.x, mix(50, 72, u), f.z), fov: 58})],
      [0.62, (u, f, tall) => ({eye: V(mix(20, 40, u), 7, mix(128, 146, u)), aim: V(f.x, 52, f.z), fov: 48})],
      [0.84, (u, f, tall) => ({eye: V(f.x - 34, mix(16, 8, u), f.z + 62), aim: V(f.x, mix(46, 30, u), f.z), fov: 50})],
    ],
    troupe: [
      [0, (u, f, tall) => ({eye: V(mix(-30, 10, u), 9, 158), aim: V(0, 46, 0), fov: 50})],
      [0.24, (u, f, tall) => ({eye: V(Math.sin(u * 0.9) * 60, mix(70, 92, u), 150), aim: V(0, 26, 0), fov: 52})],
      [0.42, (u, f, tall) => ({eye: V(Math.sin(u * 1.2 + 0.4) * 34, mix(255, 290, u), Math.cos(u * 1.2 + 0.4) * 34), aim: V(0, 0, 0), fov: tall ? 52 : 50, up: V(-Math.sin(u * 1.2 + 0.4), 0, -Math.cos(u * 1.2 + 0.4))})],
      [0.68, (u, f, tall) => ({eye: V(Math.cos(u * 0.5 + 1.2) * 138, mix(5, 10, u), Math.sin(u * 0.5 + 1.2) * 138), aim: V(0, mix(40, 46, u), 0), fov: 60})],
      [0.85, (u, f, tall) => ({eye: V(0, mix(24, 60, u), mix(190, 215, u)), aim: V(0, 44, 0), fov: 50})],
    ],
    eye: [
      [0, (u, f, tall) => ({eye: V(f.x + mix(48, 34, u), mix(17, 14, u), f.z + mix(56, 40, u)), aim: V(f.x, mix(46, 26, u), f.z), fov: 50})],
      [0.17, (u, f, tall) => ({eye: V(f.x + Math.cos(u * 2) * 5, mix(9, 26, u), f.z + Math.sin(u * 2) * 5), aim: V(f.x + Math.cos(u * 2 + 2.4) * 20, mix(24, 50, u), f.z + Math.sin(u * 2 + 2.4) * 20), fov: 62})],
      [0.44, (u, f, tall) => ({eye: V(f.x, mix(26, 40, u), f.z), aim: V(f.x + 0.6, 140, f.z + 0.6), fov: 74, up: V(Math.cos(u * 1.6), 0, Math.sin(u * 1.6))})],
      [0.64, (u, f, tall) => ({eye: V(f.x + Math.cos(2 - u * 2.4) * 7, mix(42, 60, u), f.z + Math.sin(2 - u * 2.4) * 7), aim: V(f.x + Math.cos(-u * 2.4) * 20, mix(38, 66, u), f.z + Math.sin(-u * 2.4) * 20), fov: 60})],
      [0.8, (u, f, tall) => ({eye: V(f.x + mix(10, 66, u), mix(132, 172, u), f.z + mix(40, 120, u)), aim: V(f.x, mix(112, 112, u), f.z), fov: 52})],
    ],
  };

  return {list, at: (t) => list.find((one) => t >= one.from && t < one.to), life, dancers,
    /** What an event changes in the picture at `t`; called for every picture, also outside of events. */
    set(t, now, {event, line, things, sky, land, isStrong}) {
      const u = event ? (t - event.from) / (event.to - event.from) : 0, kind = event?.kind, k = event ? beatAt(t) - beatAt(event.from) : 0;
      const isWater = kind === "lake", drawn = isWater ? smooth(0.12, 0.4, u) : 0, broken = isWater ? smooth(0.82, 0.93, u) : 0;
      life.visible = isWater;
      life.own.uShow.value = drawn * (1 - smooth(0.93, 1, u));
      life.own.uFall.value = isWater ? (t - mix(event.from, event.to, 0.76)) : -1;
      wind.own.uClear.value = drawn;
      if (isWater) {
        // she grows wider as water, and her crown opens far over the lake
        const neck = line.line[Math.round(0.66 * (SAMPLES - 1))].clone();
        for (let n = 0; n < SAMPLES; n += 1) { const s = n / (SAMPLES - 1), one = line.line[n], level = drawn * smooth(0.66, 0.8, s); one.x = mix(one.x, neck.x, level); one.z = mix(one.z, neck.z, level); one.w = mix(one.w, one.w * 1.35 + 34 * smooth(0.72, 1, s) ** 2, drawn) * (1 - broken * smooth(1, 0, s) * 0.5); }
        finishLine(line);
        wind.own.uAmount.value *= 1 - broken * 0.9;
      }
      sky.own.uHole.value = kind === "eye" ? smooth(0.15, 0.2, u) : isWater ? drawn * 0.8 : 0;

      const isEye = kind === "eye", inside = isEye && u > 0.17 && u < 0.8, above = isEye && u >= 0.8;
      if (inside || (isEye && u <= 0.17)) {
        // she opens round the camera: a tower of turning wind with stars at its top; at the end it closes
        const open = inside ? 1 - smooth(0.74, 0.8, u) * 0.6 : smooth(0.1, 0.17, u) * 0.3;
        const foot = line.line[0].clone();
        for (let n = 0; n < SAMPLES; n += 1) { const s = n / (SAMPLES - 1), one = line.line[n], bend = Math.sin(s * 4 + t * 0.6) * 5 * s; one.x = mix(one.x, foot.x + bend, open); one.z = mix(one.z, foot.z + Math.cos(s * 3 + t * 0.5) * 5 * s, open); one.y = mix(one.y, s * HIGH, open); one.w = mix(one.w, 25 + 5 * Math.sin(s * 5 + 1) - 6 * smooth(0.5, 1, s), open); }
        finishLine(line);
      }
      wind.own.uEye.value = inside ? 1 : 0;
      things.own.uSlow.value = inside ? 1 : 0;
      wind.visible = !above;
      things.visible = !above && !isWater;
      land.visible = !above;
      sky.own.uStars.value = isEye ? 1 : isWater ? drawn : 0;

      const crowd = kind === "troupe";
      dancers.forEach((one, n) => {
        const from = n < 1 ? 0.0 : n < 4 ? 0.1 : 0.2, grown = crowd ? smooth(from, from + 0.12, u) * (1 - smooth(0.96, 1, u) * 0.2) : 0;
        one.visible = grown > 0.01;
        if (!one.visible) return;
        poseAt(one, n + 1, k + 8, n * 1.7, grown);
        one.own.uTurn.value = wind.own.uTurn.value * (0.9 + (n % 3) * 0.12) + n * 3;
        one.own.uSkirt.value = 0.9 * grown;
        one.own.uLow.value.copy(one.low); one.own.uHigh.value.copy(one.high);
        one.own.uAmount.value = 1.15;
        one.own.uSize.value = wind.own.uSize.value;
        one.own.uBeat.value.set((k * 0.5 + n * 0.2) % 1.3, 0.5 * isStrong, (k * 0.5 + n * 0.2 + 0.65) % 1.3, 0.4 * isStrong);
      });
      return {u, inside, above, crowd};
    },
    /** In the round she is one of the twelve. */
    join(t, event, line) {
      if (event?.kind !== "troupe") return;
      const k = beatAt(t) - beatAt(event.from) + 8;
      poseAt({line, build: 1.1}, 0, k, 0.4, 1);
    },
    view(event, t, foot, isTall) {
      const u = (t - event.from) / (event.to - event.from), views = VIEWS[event.kind], place = views.findLastIndex(([from]) => from <= u), from = views[place][0], to = views[place + 1]?.[0] ?? 1;
      return views[place][1](clamp((u - from) / (to - from)), foot, isTall);
    }};
}
