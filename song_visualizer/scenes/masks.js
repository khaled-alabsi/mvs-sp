// "Nobody Behind the Eyes": a theatre without end, full of masks, and there is nobody behind any of them. An old stage
// machine turns them all by one notch on every beat. In each silence all stand still and all look at the camera. In the
// loudest parts: a flight through eyes in eyes, an army of masks in the empty air, and the greatest one cracking open.
//
// Every moment is drawn from its own time alone, so any moment can be drawn without the ones before.
import * as THREE from "three";
import {buildArmy, buildCrack, buildHollow} from "../kit/masks-events.js";
import {buildBackdrop, buildMask, buildMotes, NOTCH} from "../kit/masks-hang.js";
import {buildLooks, buildMirror} from "../kit/masks-look.js";
import {buildAlone, buildGreatStage, buildHall, buildPaintShop, buildSquare, buildUnder, buildWardrobe} from "../kit/masks-rooms.js";
import {clamp, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const EVENT_MOST = 13, EVENT_LEAST = 9;
const CUT_BEATS = 10;                 // a calm view lasts so many beats
const ECHOES = 5;
const TALL_BACK = 1.2;                // a tall picture sees less to the sides, so its eye stands so much farther back
// views in which the eye stands inside something or looks up a shaft of things, so a tall picture does not step back
const KEEP_PLACE = new Set(["through", "up", "ring", "wheel", "follow", "ride"]);

// the sudden silences: where the low end falls away for two and a half seconds or more and the whole song goes soft with it,
// after the start and before the end (shorter or louder holes are only breaks in the beat)
const SILENCE_LEAST = 2.5, SILENCE_LOUD = 0.38;
function findSilences(song) {
  const low = song.bands.map((bands) => bands.slice(0, 8).reduce((sum, value) => sum + value, 0) / 8);
  const soft = low.map((_, n) => { const part = low.slice(Math.max(0, n - 2), n + 3); return part.reduce((sum, value) => sum + value, 0) / part.length; });
  const list = [];
  let from = null;
  soft.forEach((value, n) => {
    if (value < 0.14) from ??= n;
    else if (from !== null) {
      const long = (n - from) / song.fps, loud = song.loudness.slice(from, n).reduce((sum, one) => sum + one, 0) / (n - from);
      if (long >= SILENCE_LEAST && loud < SILENCE_LOUD && from / song.fps > 8 && n / song.fps < song.seconds - 5) list.push({from: from / song.fps, to: n / song.fps});
      from = null;
    }
  });
  // and the second in which the kick stops for good
  let last = soft.length - 1;
  while (last > 0 && soft[last] < 0.2) last -= 1;
  return {silences: list, stop: Math.min((last + 1) / song.fps, song.seconds - 2.8)};
}

// the three loud parts that hold an extreme event: at the highest share of the loudest level that gives three long enough
function findEventRooms(song) {
  let spans = [], share = 0.9;
  for (; share >= 0.6; share -= 0.05) {
    spans = song.findExtremeSpans(share).filter((span) => span.to - span.from >= EVENT_LEAST);
    if (spans.length >= 3) break;
  }
  const covered = song.findExtremeSpans(share).reduce((sum, span) => sum + span.to - span.from, 0);
  const peakOf = (span) => song.parts.filter((part) => part.t >= span.from - 0.01 && part.t < span.to).reduce((best, part) => (part.level > best.level ? part : best), {level: 0});
  const ranked = spans.map((span) => ({...span, peak: peakOf(span)})).sort((one, two) => two.peak.level - one.peak.level);
  const chosen = ranked.slice(0, 2);
  // the third: of those nearly as loud as the next one, the farthest from the two
  const rest = ranked.slice(2);
  if (rest.length) {
    const apart = (span) => Math.min(...chosen.map((other) => Math.abs((span.from + span.to) / 2 - (other.from + other.to) / 2)));
    chosen.push(rest.filter((span) => span.peak.level > rest[0].peak.level - 0.03).sort((one, two) => apart(two) - apart(one))[0]);
  }
  const rooms = chosen.map((span) => {
    const after = song.parts.find((part) => part.t > span.peak.t + 0.01)?.t ?? song.seconds;
    const to = Math.min(span.to, Math.max(after, span.from + EVENT_MOST));
    return {from: Math.max(span.from, to - EVENT_MOST), to};
  }).sort((one, two) => one.from - two.from);
  return {rooms, share: +share.toFixed(2), covered: +covered.toFixed(1)};
}

export function buildMasks({renderer, song, random, study = ""}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = buildStage(renderer, {fov: 40, glow: 0.3, glowRadius: 0.5, glowFrom: 1.05, contrast: 0.2, tallWider: 1.35});
  const {scene, camera, isTall} = stage;
  scene.environment = buildMirror(renderer);
  scene.environmentIntensity = 0.75;
  scene.fog = new THREE.FogExp2(0x241c2c, 0.012);

  // ---------- sky and light ----------
  const skyUniforms = {low: {value: new THREE.Color()}, mid: {value: new THREE.Color()}, high: {value: new THREE.Color()}};
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 low, mid, high; varying vec3 vAt;
      void main() {
        vec3 d = normalize(vAt);
        vec3 colour = d.y > 0.0 ? mix(mid, high, clamp(d.y * 1.6, 0.0, 1.0)) : mix(mid, low, clamp(-d.y * 2.2, 0.0, 1.0));
        float fold = sin(atan(d.x, d.z + 1e-5) * 38.0) * sin(atan(d.x, d.z + 1e-5) * 17.0 + 2.0);
        gl_FragColor = vec4(colour * (1.0 + fold * 0.07), 1.0);
      }`,
  }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  const hemi = new THREE.HemisphereLight(0x8a80b0, 0x4a1c22, 0.6);
  const key = new THREE.DirectionalLight(0xfff2e0, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, {left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 90});
  const rim = new THREE.DirectionalLight(0x46ffc0, 2);
  // a small light that travels with the eye, so what it looks into is never black
  const own = new THREE.PointLight(0xffe0c8, 0, 0, 2);
  scene.add(sky, hemi, key, key.target, rim, rim.target, own);

  // ---------- the rooms and the events ----------
  const looks = buildLooks();
  const kit = {looks, song, random};
  const rooms = {alone: buildAlone(kit), stage: buildGreatStage(kit), wardrobe: buildWardrobe(kit), hall: buildHall(kit), under: buildUnder(kit),
    paint: buildPaintShop(kit), square: buildSquare(kit)};
  const events = {hollow: buildHollow(kit), army: buildArmy(kit), crack: buildCrack(kit)};
  const backdrop = buildBackdrop(looks, song);
  for (const item of [...Object.values(rooms), ...Object.values(events)]) scene.add(item.group);
  scene.add(backdrop);
  const echo = Array.from({length: ECHOES + 1}, () => { const mask = buildMask(looks, "oval", "porcelain", "hi"); mask.castShadow = false; scene.add(mask); return mask; });
  const echoDust = buildMotes(300, [9, 7, 6], {size: 0.02});
  scene.add(echoDust);

  // ---------- when things happen ----------
  const pulse = song.buildPulse();
  const onBeat = (t) => pulse.reduce((best, beat) => (Math.abs(beat.t - t) < Math.abs(best - t) ? beat.t : best), pulse[0].t);
  const {silences, stop} = findSilences(song);
  const silenceAt = (t) => silences.find((one) => t >= one.from && t < one.to);
  const found = findEventRooms(song);
  const names = ["hollow", "army", "crack"].map((name) => [random(), name]).sort((one, two) => one[0] - two[0]).map(([, name]) => name);
  const slots = found.rooms.map((slot, n) => ({name: names[n], from: onBeat(slot.from + 0.05), to: Math.min(onBeat(slot.to), stop - 2)}));

  // the notch clock: one notch a beat; after a silence they stand turned away and go on from there
  const beats = pulse.map((beat) => beat.t).filter((t) => !silenceAt(t) && t < stop);
  const restarts = [{from: 0, base: 0}, ...silences.map((one) => ({from: one.to - 0.02, base: Math.PI}))];
  const clockAt = (t) => {
    const restart = restarts.findLast((one) => one.from <= t);
    const passed = beats.filter((beat) => beat > restart.from && beat <= t);
    const ease = passed.length ? smooth(0, 0.11, t - passed.at(-1)) : 0;
    return {angle: restart.base + NOTCH * Math.max(0, passed.length - 1 + ease), notches: Math.max(0, passed.length - 1 + ease)};
  };

  // which room stands where, then the views, cut on the beat
  const enter = onBeat(song.parts.find((part) => part.level >= song.parts[0].level + 0.2)?.t ?? 8);
  const [first, second, third, fourth, fifth] = silences;
  // in the last rise before the second silence the great stage comes back
  const rise = song.parts.find((part) => first && second && part.t > (first.to + second.from) / 2 && part.t < second.from - 5 && part.level >= 0.7)?.t;
  const anchors = [
    [0, "alone"], [enter, "stage"], [first?.from, "wardrobe"], [first && second ? onBeat((first.to + second.from) / 2) : undefined, "hall"],
    [rise === undefined ? undefined : onBeat(rise), "stage"], [second?.from, "hall"],
    [slots[0]?.to, "under"], [slots[1]?.to, "paint"], [third?.from, "square"], [fourth?.from, "stage"], [slots[2]?.to, "wardrobe"],
    [fifth?.from, "hall"], [fifth?.to, "stage"],
  ].filter(([at]) => at !== undefined).sort((one, two) => one[0] - two[0]);
  const roomAt = (t) => anchors.findLast(([at]) => at <= t + 1e-3)[1];

  const cuts = [];
  {
    const busy = [...slots.map((slot) => ({from: slot.from, to: slot.to, event: slot})), ...silences.map((one) => ({from: one.from, to: one.to, silence: one})), {from: stop, to: song.seconds, end: true}]
      .sort((one, two) => one.from - two.from);
    const turns = {};
    const calm = (from, to) => {
      const marks = [from, ...anchors.map(([at]) => at).filter((at) => at > from + 1.5 && at < to - 1.5), to];
      for (let m = 0; m + 1 < marks.length; m += 1) {
        let at = marks[m];
        while (at < marks[m + 1] - 0.05) {
          const name = roomAt(at + 0.5);
          const inside = beats.filter((beat) => beat > at + 0.05);
          let next = inside[CUT_BEATS - 1] ?? marks[m + 1];
          // the lone mask of the start is one unbroken look
          if (next > marks[m + 1] - 2.4 || name === "alone") next = marks[m + 1];
          if (name === "alone") cuts.push({from: at, room: name, view: "solo"});
          else {
            // the climax after the last silence shows the theatre at its largest
            const list = fifth && at >= fifth.to - 0.1 && name === "stage" ? "climax" : name;
            turns[list] = (turns[list] ?? -1) + 1;
            const views = list === "climax" ? ["wide", "up", "ring"] : rooms[name].calm;
            cuts.push({from: at, room: name, view: views[turns[list] % views.length]});
          }
          at = next;
        }
      }
    };
    let at = 0;
    for (const one of busy) {
      // a calm piece too short to be seen is left to the view before it
      if (one.from > at + (cuts.length ? 2 : 0.05)) calm(at, one.from);
      if (one.event) cuts.push({from: one.from, event: one.event});
      else if (one.end) cuts.push({from: one.from, room: "alone", view: "final"});
      else {
        const name = roomAt(one.from + 0.1);
        cuts.push({from: one.from, room: name === "alone" ? "stage" : name, view: "stare", silence: one.silence});
      }
      at = one.to;
    }
    if (at < stop) calm(at, stop);
    cuts.sort((one, two) => one.from - two.from);
    cuts.forEach((cut, n) => { cut.to = cuts[n + 1]?.from ?? song.seconds; });
  }

  // ---------- one moment ----------
  const forward = V(), right = V(), upward = V();
  let shown = null;
  const draw = (t) => {
    const end = t >= stop ? t - stop : null;
    // from the second the kick stops, nothing moves but the one mask its wire turns
    const tt = end === null ? t : stop;
    const cut = study ? {from: 0, to: song.seconds, room: study.split(":")[0], view: study.split(":")[1]} : cuts.findLast((one) => one.from <= t + 1e-4) ?? cuts[0];
    const at = song.at(tt);
    const last = pulse.findLast((beat) => beat.t <= tt);
    const silence = silenceAt(tt);
    const hit = last && !silence && end === null ? last.s * Math.exp(-(tt - last.t) * 8) : 0;
    const u = clamp((t - cut.from) / (cut.to - cut.from));
    const clock = clockAt(silence ? silence.from : tt);
    const ctx = {t: tt, u, beat: hit, isTall, angle: clock.angle, notches: Math.floor(clock.notches) + smooth(0, 1, clock.notches % 1), view: cut.view, end,
      still: silence ? smooth(silence.from, silence.from + 0.12, tt) : 0, stillFrom: silence?.from ?? 0, eye: V()};

    const event = cut.event ? events[cut.event.name] : null;
    const room = event ? null : rooms[cut.room];
    for (const item of Object.values(rooms)) item.group.visible = item === room;
    for (const item of Object.values(events)) item.group.visible = item === event;

    // ---- the camera ----
    let shot, look;
    if (event) {
      const share = clamp((t - cut.event.from) / (cut.event.to - cut.event.from));
      shot = event.draw(share, ctx, {from: cut.event.from, to: cut.event.to, beats});
      look = event.look;
    } else {
      const viewOf = room.views[cut.view] ?? room.views[room.calm?.[0] ?? "solo"];
      shot = viewOf(u, ctx);
      look = room.look;
    }
    const eye = shot.eye.clone(), aim = shot.aim.clone();
    if (isTall && !KEEP_PLACE.has(cut.view) && cut.event?.name !== "hollow") {
      eye.sub(aim).multiplyScalar(TALL_BACK).add(aim);
      eye.y = Math.max(cut.event ? eye.y : 0.6, eye.y);
    }
    ctx.eye.copy(eye);
    const reach = eye.distanceTo(aim);
    camera.fov = shot.fov - hit * 1.2;
    camera.near = shot.near ?? 0.08;
    camera.far = shot.far ?? 400;
    camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0);
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.rotateZ(shot.roll ?? 0);
    // the picture jumps on each beat
    camera.translateY(-hit * reach * 0.006);
    camera.translateX(Math.sin((last ? pulse.indexOf(last) : 0) * 2.4) * hit * reach * 0.0025);
    camera.updateMatrixWorld();
    if (room) room.update(ctx);

    // ---- the equalizers behind ----
    const place = room ? room.backdrop : cut.event.name === "crack" ? [0, -13, -20] : null;
    backdrop.visible = Boolean(place) && cut.view !== "final";
    if (backdrop.visible) {
      backdrop.position.set(...place);
      backdrop.userData.update({...ctx, eye});
    }

    // ---- "Nobody": the mask before the camera splits into itself, five times, each one a step later in its turn ----
    const stare = cut.silence;
    for (const mask of echo) mask.visible = Boolean(stare);
    echoDust.visible = Boolean(stare);
    if (stare) {
      const still = room.views.stare(0.5, ctx);
      if (isTall) still.eye.sub(still.aim).multiplyScalar(TALL_BACK).add(still.aim);
      forward.copy(still.aim).sub(still.eye).normalize();
      right.crossVectors(forward, camera.up.set(0, 1, 0)).normalize();
      upward.crossVectors(right, forward).normalize();
      const long = stare.to - stare.from;
      const split = long >= 2.4 ? smooth(stare.from + 0.6, stare.from + 1.5, t) * (1 - smooth(stare.to - 0.45, stare.to - 0.05, t)) : 0;
      echo.forEach((mask, k) => {
        const own_ = clamp(split * (ECHOES + 0.001) - (k - 1));
        const step = isTall ? upward : right;
        mask.position.copy(still.eye).addScaledVector(forward, 6 + k * 0.55 * split)
          .addScaledVector(step, ((k - ECHOES / 2) * (isTall ? 1.05 : 0.98) + 0.62) * split).addScaledVector(upward, isTall ? 0 : -0.35);
        // alone it is larger in a tall picture, where the five come out above it
        mask.scale.setScalar(isTall ? 0.9 - split * 0.32 : 0.78 - split * 0.08);
        mask.lookAt(eye);
        mask.rotateY(-k * NOTCH * own_);
        mask.visible = k === 0 || split > 0.001;
      });
      echoDust.position.copy(still.eye).addScaledVector(forward, 6).addScaledVector(upward, -3.5);
      echoDust.userData.update(tt);
    }

    // ---- light ----
    if (shown !== look) {
      shown = look;
      skyUniforms.low.value.setHex(look.sky[2]);
      skyUniforms.mid.value.setHex(look.sky[1]);
      skyUniforms.high.value.setHex(look.sky[0]);
      scene.fog.color.setHex(look.fog);
      hemi.color.setHex(look.hemi[0]);
      hemi.groundColor.setHex(look.hemi[1]);
      key.color.setHex(look.key[0]);
      rim.color.setHex(look.rim[0]);
    }
    scene.fog.density = look.density;
    hemi.intensity = look.hemi[2];
    key.intensity = look.key[1] * (1 + hit * 0.22 + ctx.still * 0.12);
    rim.intensity = look.rim[1] * (1 + at.snare * 0.6 * (1 - ctx.still));
    const around = event ? V(0, 0, cut.event.name === "army" ? -16 : 0) : V(aim.x, Math.min(aim.y, 6), aim.z);
    key.target.position.copy(around);
    key.position.copy(around).add(V(...look.key[2]).normalize().multiplyScalar(40));
    rim.target.position.copy(around);
    rim.position.copy(around).add(V(...look.rim[2]));
    // `lamp` is how far from the eye the mask it lights hangs, so the mask gets the same light at any distance
    const lamp = shot.lamp ?? 0;
    own.position.copy(eye).addScaledVector(right.set(1, 0, 0).applyQuaternion(camera.quaternion), lamp * 0.35);
    own.intensity = lamp * lamp * 1.1;
    sky.position.copy(camera.position);
    sky.scale.setScalar(camera.far * 0.6);

    stage.render(tt, hit * 0.4 + at.drop * 0.25);
  };

  const facts = () => ({
    silences: silences.map((one) => `${one.from.toFixed(2)}-${one.to.toFixed(2)}`),
    stop: +stop.toFixed(2),
    events: slots.map((slot) => `${slot.name} ${slot.from.toFixed(2)}-${slot.to.toFixed(2)}`),
    share: found.share, covered: found.covered,
    cuts: cuts.map((cut) => `${cut.from.toFixed(1)} ${cut.event ? cut.event.name : `${cut.room}:${cut.view}`}`),
    text: "PJ ABSI, Georgia bold, cut into the inside of the carver's wooden mask",
  });

  // what a moment does wrong: how near the lens a mask is, in its own size (`lens`; under 0.5 the eye is in it), and in a
  // silence how far, in radians, the mask that looks away most is turned from the eye (`away`)
  const check = (t) => {
    draw(t);
    let lens = 99, away = 0, masks = 0;
    const matrix = new THREE.Matrix4(), whole = new THREE.Matrix4(), at = V(), front = V(), size = V(), turn = new THREE.Quaternion();
    const silent = silenceAt(t) && t > silenceAt(t).from + 0.2;
    const measure = (world, isEcho) => {
      world.decompose(at, turn, size);
      masks += 1;
      const far = at.distanceTo(camera.position) / Math.max(1e-6, size.x);
      lens = Math.min(lens, far);
      if (silent && !isEcho) away = Math.max(away, front.set(0, 0, 1).applyQuaternion(turn).angleTo(camera.position.clone().sub(at)));
    };
    const walk = (object) => {
      if (!object.visible) return;
      if (object.geometry?.userData.isMask) {
        if (object.isInstancedMesh) for (let n = 0; n < object.count; n += 1) { object.getMatrixAt(n, matrix); measure(whole.multiplyMatrices(object.matrixWorld, matrix), false); }
        else measure(object.matrixWorld, echo.includes(object));
      }
      object.children.forEach(walk);
    };
    scene.updateMatrixWorld();
    walk(scene);
    return {t, lens, away, masks};
  };

  return {draw, facts, check};
}
