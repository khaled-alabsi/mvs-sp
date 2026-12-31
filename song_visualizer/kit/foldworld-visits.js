// One unbroken dive in which the camera leaves the middle: it swings to a thing far to the left, the right, above or below, flies to it and into its opening, in which the
// next world is seen from the start. Each world is a look of its own, as kit/foldworld-scene.js takes it: its own GLSL, colours and circle of worlds. All of them draw into one
// picture: first the next world, only where its opening lies, then the present one over it, which leaves out what one sees through the opening.
// While the camera flies aside, the world it leaves stops falling and growing, or the thing would run away from it.
import * as THREE from "three";
import {buildFoldPicture} from "./foldworld-render.js";
import {buildFoldScene} from "./foldworld-scene.js";
import {mapAt} from "./foldworld-math.js";
import {clamp, mix, smooth} from "./song.js";
import {NO_THING, THINGS} from "./visit-things.js";

export const WAY_S = 9;                 // from the first turn of the camera until one is through
const SEEN_S = 4;                       // so long before it the thing stands there
const STAY_S = 25;                      // from one visit to the next
const LAST_WAY_S = 19;                  // the last world is reached so long before the song ends, since the name comes there
const LONGEST_WAIT_S = 35;
const SIDES = {right: [1, 0], left: [-1, 0], above: [0, 1], below: [0, -1]};

// The seconds at which one is through: the beat nearest to each stay's end, or the start of a louder part close to it
export function findVisitTimes(song) {
  const beatList = song.buildPulse().map(({t}) => t), timeList = [];
  for (let wished = STAY_S; wished <= song.seconds - LAST_WAY_S; wished = timeList.at(-1) + STAY_S) {
    const part = song.parts.find(({t, level}, number) => number > 0 && level > song.parts[number - 1].level && Math.abs(t - wished) < 5);
    timeList.push(part?.t ?? beatList.reduce((best, t) => (Math.abs(t - wished) < Math.abs(best - wished) ? t : best), beatList[0]));
  }

  return timeList;
}

const basisOf = (gaze, up) => {
  const ahead = gaze.clone().normalize(), right = new THREE.Vector3().crossVectors(ahead, up).normalize();
  return new THREE.Matrix4().makeBasis(right, new THREE.Vector3().crossVectors(right, ahead), ahead.clone().negate());
};
const slerp = (one, two, share) => {
  const turn = new THREE.Quaternion().setFromUnitVectors(one.clone().normalize(), two.clone().normalize());
  return one.clone().normalize().applyQuaternion(new THREE.Quaternion().slerp(turn, share));
};

// Where the thing stands in the world at rest. A look from the eye to the wished side meets a body; the place is good when the body is large, when one sees it from aside and
// not from straight above, and when the way there is free. Returns null when that side has no such place
function findPlace(stand, side, thing) {
  const roomAt = (p) => mapAt(stand.w, p.toArray(), stand.deep);
  const aside = new THREE.Vector3().crossVectors(stand.gaze, stand.up).normalize(), above = new THREE.Vector3().crossVectors(aside, stand.gaze);
  const [sx, sy] = SIDES[side];
  let best = null;
  for (let far = 0.2; far <= 1.0; far += 0.05) {
    for (let across = -0.45; across <= 0.46; across += 0.05) {
      const way = stand.gaze.clone().addScaledVector(aside, sx * far + sy * across).addScaledVector(above, sy * far + sx * across).normalize();
      let t = 0.05, met = 0;
      for (let step = 0; step < 90 && t < 2.2; step += 1) {
        const [room, size] = roomAt(stand.eye.clone().addScaledVector(way, t));
        if (room < 0.002) { met = size; break; }
        t += room * 0.8;
      }
      if (!met || met < 0.16 || t < 0.3) continue;
      const at = stand.eye.clone().addScaledVector(way, t), e = 0.004;
      const n = new THREE.Vector3(...[[e, 0, 0], [0, e, 0], [0, 0, e]].map((off) => roomAt(at.clone().add(new THREE.Vector3(...off)))[0] - roomAt(at.clone().sub(new THREE.Vector3(...off)))[0])).normalize();
      const facing = -n.dot(way);
      if (facing < 0.1 || facing > 0.9) continue;
      const wide = clamp(met * thing.share, 0.012, 0.06), back = way.clone().negate();
      const y = thing.stands ? n : back.clone().addScaledVector(n, -back.dot(n)).normalize();
      const z = thing.stands ? back.clone().addScaledVector(n, -back.dot(n)).normalize() : n.clone();
      const middle = at.clone().addScaledVector(n, thing.high * wide - 0.05 * met);
      const [, , own, level] = roomAt(at), ground = new THREE.Vector4(...own, level + Math.floor(stand.fallen));
      const place = {side, wide, middle, x: new THREE.Vector3().crossVectors(y, z), y, z, met, ground, fallen: stand.fallen, w: stand.w};
      // The way there, looked at from step to step
      let free = 9;
      for (let share = 0.04; share < 1; share += 0.04) {
        const {eye, far: left} = flyAt(place, stand, share, thing.half, stand.lens, 1.78);
        if (left > 3 * wide) free = Math.min(free, roomAt(eye)[0] / left);
      }
      if (free < 0.08) continue;
      const score = Math.min(free, 0.35) * 2 + Math.min(met, 0.6) + 0.6 * y.dot(above) - Math.abs(facing - 0.35) - 0.35 * Math.abs(far - 0.45) - 0.4 * Math.abs(across) - 0.25 * Math.abs(t - 0.9);
      if (!best || score > best.score) best = {...place, score, free, away: t};
    }
  }
  return best;
}

// The eye on its way to the opening, `share` 0 to 1: the thing grows evenly, so the way left falls the faster the farther one is
function flyAt({middle, wide, y, z}, {eye, gaze, up}, share, [halfWide, halfHigh], lens, aspect) {
  const to = eye.clone().sub(middle), first = to.length();
  const last = 0.86 * wide * Math.min(halfWide / (lens * aspect), halfHigh / lens);
  const gone = share * share * (2 - share);
  const left = Math.exp(mix(Math.log(first), Math.log(last), gone));
  const way = slerp(to, z, smooth(0.1, 0.9, share));
  return {eye: middle.clone().addScaledVector(way, left), gaze: slerp(gaze, way.clone().negate(), smooth(0, 0.42, share)), up: slerp(up, y, smooth(0.05, 0.8, share)), far: left, near: Math.min(1, left / first)};
}

// `lookList`: one look for each world, in order, after the last one the first again; look.stage of the first one counts for all.
// `visitList`: [{at: the second one is through, side: left, right, above or below, thing: its name in kit/visit-things.js}]
export function buildVisitedDive(parts, lookList, visitList) {
  const {renderer, random} = parts, size = renderer.getSize(new THREE.Vector2()), aspect = size.x / size.y;
  const pictureList = [];
  const readyList = lookList.map((look, number) => {
    const things = [...new Set(visitList.filter((_, place) => place % lookList.length === number).map(({thing}) => thing))];
    if (things.length > 1) throw new Error(`the look ${number} holds two things: ${things}`);
    const whole = {...look, hasVisits: true, glsl: `${look.glsl}\n${things.length ? THINGS[things[0]].glsl : NO_THING}`};
    pictureList.push(buildFoldPicture(renderer, whole, pictureList[0] ?? null));
    return whole;
  });
  const eventOrder = [0, 1, 2].map((kind) => [random(), kind]).sort(([one], [two]) => one - two).map(([, kind]) => kind);
  let isFirst = true, split = 0, current = 0, lensNow = 1, turnNow = new THREE.Matrix4();
  const placeList = [], turnList = [];

  const sceneList = Array.from({length: visitList.length + 1}, (_, number) => {
    const picture = pictureList[number % lookList.length], leave = visitList[number], arrival = visitList[number - 1];
    const shared = {uniforms: picture.uniforms, isTall: picture.isTall, render: (t, value) => { split = value; picture.march(isFirst); }};
    const port = picture.uniforms;

    function steerEye(stand) {
      port.portWide.value = 0;
      port.nearBy.value = 1;
      port.crop.value.set(0, 0, 0, 0);
      if (leave && placeList[number]) port.portOwn.value.copy(placeList[number].ground); else port.portOwn.value.set(0, 0, 0, -1);
      if (current !== number) return seenThrough(stand);
      let {eye, gaze, up, lens} = stand;
      if (arrival) lens = mix(turnList[number - 1].lens, lens, smooth(arrival.at, arrival.at + 6, stand.t));
      const place = placeList[number];
      if (leave && place && stand.t > leave.at - WAY_S - SEEN_S) {
        const now = moveWithWorld(place, stand.fallen), grown = smooth(leave.at - WAY_S - SEEN_S, leave.at - WAY_S - SEEN_S + 1.5, stand.t);
        const {half} = THINGS[leave.thing];
        const flown = flyAt(now, {eye, gaze, up}, clamp((stand.t - leave.at + WAY_S) / WAY_S), half, lens, aspect);
        ({eye, gaze, up} = flown);
        port.nearBy.value = flown.near;
        port.portAt.value.copy(now.middle);
        port.portWide.value = now.wide * grown;
        port.portTurn.value.set(...now.x.toArray(), ...now.y.toArray(), ...now.z.toArray());
        const [, , haze, fire] = pictureList[(number + 1) % lookList.length].uniforms.tints.value;       // the next world's light at this moment: it was drawn just before
        port.portTint.value.copy(haze).add(fire).multiplyScalar(0.045);
      }
      lensNow = lens;
      turnNow = basisOf(gaze, up);
      return {eye, gaze, up, lens};
    }

    // The next world, seen through the opening: it turns with the camera, and stands as one will find it once one is through
    function seenThrough(stand) {
      const last = turnList[number - 1], there = basisOf(stand.gaze, stand.up).multiply(last.turn.clone().transpose()).multiply(turnNow);
      const place = moveWithWorld(placeList[number - 1], last.fallenNow), {half} = THINGS[arrival.thing];
      const to = place.middle.clone().sub(last.eye).applyMatrix4(turnNow.clone().transpose()), reach = Math.hypot(...half) * place.wide, ahead = -to.z;
      if (ahead > 2 * reach) port.crop.value.set(to.x / ahead / lensNow, to.y / ahead / lensNow, (1.25 * reach) / (ahead - reach) / lensNow, 0);
      const e = there.elements;
      return {gaze: new THREE.Vector3(-e[8], -e[9], -e[10]), up: new THREE.Vector3(e[4], e[5], e[6]), lens: lensNow};
    }

    return buildFoldScene(parts, {...readyList[number % lookList.length], picture: shared, eventOrder, firstHour: number * 2, hasNoPlate: Boolean(leave),
                                  stopAt: leave && leave.at - WAY_S, arriveAt: arrival?.at, steerEye});
  });

  // The place of a thing at a moment while the world still falls: it turns and grows with it
  function moveWithWorld(place, fallen) {
    const gone = fallen - place.fallen, grown = place.w.turn.grow ** gone, axis = new THREE.Vector3(...place.w.turn.axis), angle = place.w.turn.angle * gone;
    const turned = (v) => v.clone().applyAxisAngle(axis, angle);
    return {...place, middle: turned(place.middle).multiplyScalar(grown), wide: place.wide * grown, x: turned(place.x), y: turned(place.y), z: turned(place.z)};
  }

  visitList.forEach((visit, number) => {
    const stand = sceneList[number].standAt(visit.at - WAY_S + 3), thing = THINGS[visit.thing];
    const order = [visit.side, ...Object.keys(SIDES).filter((side) => side !== visit.side && side !== placeList[number - 1]?.side)];
    let place = null;
    for (const side of order) place ??= findPlace(stand, side, thing);
    if (!place) throw new Error(`the world ${number} has no place for a ${visit.thing} at ${visit.at.toFixed(1)} s`);
    placeList.push(place);
    // How the camera looks when it is through: along the way into the opening
    turnList.push({turn: basisOf(place.z.clone().negate(), place.y), lens: sceneList[number].standAt(visit.at).lens});
  });

  function draw(t) {
    const passed = visitList.filter(({at}) => at <= t).length, leave = visitList[passed];
    current = passed;
    isFirst = true;
    if (leave && t > leave.at - WAY_S - SEEN_S) {
      // Where the present camera is must be known before the next world is drawn, so the present world's camera is worked out first
      const stand = sceneList[passed].standAt(t), last = turnList[passed], place = moveWithWorld(placeList[passed], stand.fallen);
      const lens = passed ? mix(turnList[passed - 1].lens, stand.lens, smooth(visitList[passed - 1].at, visitList[passed - 1].at + 6, t)) : stand.lens;
      const flown = flyAt(place, stand, clamp((t - leave.at + WAY_S) / WAY_S), THINGS[leave.thing].half, lens, aspect);
      [turnNow, lensNow, last.eye, last.fallenNow] = [basisOf(flown.gaze, flown.up), lens, flown.eye, stand.fallen];
      sceneList[passed + 1].draw(t);
      isFirst = false;
    }
    sceneList[passed].draw(t);
    pictureList[0].show(t, split);
  }

  // What a checker must know: each visit with its side and thing, and what is wrong with the row of them
  function findFaults() {
    const faultList = [];
    placeList.forEach(({side}, number) => { if (side === placeList[number - 1]?.side) faultList.push(`the visits ${number} and ${number + 1} go to the same side: ${side}`); });
    visitList.forEach(({thing}, number) => { if (visitList.findIndex((visit) => visit.thing === thing) < number) faultList.push(`the ${thing} comes twice`); });
    [0, ...visitList.map(({at}) => at)].forEach((from, number) => { const to = visitList[number]?.at; if (to - from > LONGEST_WAIT_S) faultList.push(`no visit from ${from.toFixed(1)} to ${to.toFixed(1)} s`); });
    return faultList;
  }
  const rounded = (value) => +value.toFixed(3);
  return {draw, facts: () => ({visits: placeList.map(({side, wide, met, free, away}, number) => ({at: rounded(visitList[number].at), thing: visitList[number].thing, side, wide: rounded(wide), body: rounded(met), free: rounded(free), away: rounded(away)})),
                               faults: findFaults()})};
}
