// "Brennt die Brücke": a hare made of embers runs over one endless bridge that is all bridges, and behind it everything burns away.
import * as THREE from "three";
import {buildBridges} from "../kit/firehare-bridge.js";
import {buildHare, buildLight} from "../kit/firehare-coat.js";
import {buildEvents} from "../kit/firehare-events.js";
import {buildFire, buildPrints} from "../kit/firehare-fire.js";
import {buildCrow, buildLetters} from "../kit/firehare-guests.js";
import {buildLand} from "../kit/firehare-land.js";
import {buildMeadow, buildMilestone} from "../kit/firehare-meadow.js";
import {buildWay} from "../kit/firehare-way.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Where each part of the way leads: its bridge, its land and the light
const ZONES = [
  {bridge: "rope", land: "heath"}, {bridge: "stone", land: "town"}, {bridge: "iron", land: "works"}, {bridge: "houses", land: "town"}, {bridge: "glass", land: "ice"},
  {bridge: "marble", land: "coast"}, {bridge: "rope", land: "gorge"}, {bridge: "stone", land: "heath"}, {bridge: "rope", land: "ice"}, {bridge: "iron", land: "gorge"}, {bridge: "glass", land: "coast"},
];

// Every view is a function of its own share `u`, of the hare's place `x` and of the picture's shape; it returns where the eye is and what it looks at
const VIEWS = {
  beside: (u, x, tall) => ({eye: V(x + mix(1.1, -0.3, u), 1.15, tall ? 3.7 : 3.2), aim: V(x + (tall ? 0 : -0.15), tall ? 0.5 : 0.62, 0), fov: 36}),
  low: (u, x, tall) => ({eye: V(x + mix(2.7, 2.1, u), 0.24, 0.98), aim: V(x - 0.1, tall ? 0.75 : 0.74, 0), fov: tall ? 40 : 46}),
  ahead: (u, x, tall) => ({eye: V(x + mix(4.0, 2.9, u), mix(0.75, 1.0, u), mix(0.75, -0.55, u)), aim: V(x - 1.2, tall ? 0.95 : 0.85, 0), fov: 38}),
  ears: (u, x, tall) => ({eye: V(x - mix(2.3, 1.7, u), mix(1.55, 1.3, u), 0.28), aim: V(x + 3.2, tall ? 0.15 : 0.45, -0.05), fov: 46}),
  above: (u, x, tall) => ({eye: V(x - 0.2, mix(4.6, 3.8, u), 0.5), aim: V(x - (tall ? 0.4 : 0.9), 0, 0), fov: tall ? 40 : 44, up: V(tall ? 1 : 0.35, 0, tall ? 0 : -1)}),
  under: (u, x, tall) => ({eye: V(x + mix(2.6, 1.6, u), mix(-0.75, -0.5, u), tall ? 2.5 : 2.3), aim: V(x - 0.1, tall ? 0.75 : 0.5, 0), fov: 42}),
  far: (u, x, tall) => ({eye: V(x + mix(8, 4.5, u), mix(1.6, 2.6, u), tall ? 9 : 10), aim: V(x - (tall ? 1.6 : 3.4), tall ? 0.2 : 0.6, 0), fov: tall ? 40 : 38}),
  over: (u, x, tall) => ({eye: V(x + mix(2.4, 0.6, u), mix(2.5, 2.2, u), tall ? 2.5 : 2.3), aim: V(x - (tall ? 0.1 : 0.4), tall ? 0.35 : 0.4, 0), fov: 44}),
  print: (u, x, tall) => ({eye: V(x + mix(0.6, -1.7, u), 0.42, 0.95), aim: V(x + mix(-0.3, -2.4, u), 0.06, 0), fov: 44}),
  // the places where it stands: at the bridge's head, in the breath, in the meadow
  face: (u, x, tall) => ({eye: V(x + mix(2.5, 1.9, u), mix(0.75, 0.95, u), mix(0.55, 0.35, u)), aim: V(x + 0.15, tall ? 0.78 : 0.82, 0), fov: 38}),
  tall: (u, x, tall) => ({eye: V(x + mix(3.3, 2.8, u), mix(0.95, 1.15, u), mix(0.55, 0.4, u)), aim: V(x + 0.1, tall ? 1.0 : 1.08, 0), fov: 40}),          // while it stands upright, its ears in the picture
  stone: (u, x, tall) => ({eye: V(x + mix(3.0, 2.8, u), mix(1.15, 1.55, u), tall ? 2.0 : 1.9), aim: V(x + 0.3, mix(0.6, 0.98, smooth(0.15, 0.6, u)), -0.3), fov: mix(38, 44, u)}),
  alone: (u, x, tall) => ({eye: V(x + mix(4.2, 5.6, u), mix(1.0, 1.5, u), tall ? 2.4 : 2.7), aim: V(x - mix(0.4, 1.4, u), tall ? 0.95 : 0.95, 0), fov: 42}),
  back: (u, x, tall) => ({eye: V(x - mix(2.4, 3.0, u), mix(1.0, 1.4, u), 0.75), aim: V(x + 2.4, tall ? 0.75 : 0.85, -0.2), fov: 44}),
  home: (u, x, tall) => ({eye: V(x + mix(2.6, 2.0, u), mix(0.45, 0.6, u), tall ? 2.0 : 1.7), aim: V(x + 0.05, tall ? 0.6 : 0.58, 0), fov: 42}),
};
// which views each bridge lets the eye have: walls and houses hide the hare from the side
const SIGHTS = {
  rope: ["beside", "ahead", "under", "far", "ears", "print", "above"], stone: ["ahead", "above", "low", "ears", "over"], iron: ["ahead", "low", "above", "ears"],
  houses: ["ahead", "ears", "low", "above"], glass: ["under", "beside", "ahead", "far", "low"], marble: ["ahead", "over", "low", "ears"],
};

export function buildFirehare({renderer, song, random, study = ""}) {
  const stage = buildStage(renderer, {fov: 38, glow: 0.42, glowRadius: 0.6, glowFrom: 0.85, tallWider: 1.5, contrast: 0.3});
  const {scene, camera, isTall} = stage;
  const high = renderer.getSize(new THREE.Vector2()).y;
  const pulse = song.buildPulse();

  // 1. the song's parts: the first loud one, the breath after the middle, the last one
  const quiet = song.parts.findIndex((part, n) => n > 1 && part.t > song.seconds * 0.4 && part.level < 0.35);
  const back = song.parts.findIndex((part, n) => n > quiet && part.level > 0.5);
  const start = song.parts[1].t - 1.5, rest = {from: song.parts[quiet].t, to: song.parts[back].t}, home = song.seconds - 10.5;
  const snap = (t) => pulse.reduce((best, one) => (Math.abs(one.t - t) < Math.abs(best - t) ? one.t : best), 0);
  const way = buildWay(song, pulse, {start, rest, home});

  // 2. the bridges, the land, the fire, the hare
  const light = buildLight(), bridges = buildBridges(light), {shared} = bridges;
  shared.uArrive.value = way.texture;
  const land = buildLand(light), fire = buildFire(light, shared, random), prints = buildPrints(light, shared, way.stepList, random), hare = buildHare(light);
  fire.own.uSize.value = high;
  prints.uniforms.uSize.value = high;
  scene.add(land, bridges, fire, prints, hare);

  // 3. the zones between the breath and the ends, and in each the cuts, all on the beat
  const zoneList = [];
  const lay = (from, to, zones) => zones.forEach((zone, n) => zoneList.push({...zone, from: n ? snap(mix(from, to, n / zones.length)) : from, to: n === zones.length - 1 ? to : snap(mix(from, to, (n + 1) / zones.length)), seed: zoneList.length * 3.7}));
  lay(0, rest.from, ZONES.slice(0, 8));
  lay(rest.from, rest.to, [ZONES[8]]);
  lay(rest.to, home, ZONES.slice(9));
  zoneList.push({bridge: "rope", land: "green", from: home, to: song.seconds + 1, seed: 40});
  const loud = [[mix(start, rest.from, 0.27 + random() * 0.05), 11.6], [mix(start, rest.from, 0.72 + random() * 0.06), 12], [mix(rest.to, home, 0.36 + random() * 0.06), 12.4]];
  const events = buildEvents({scene, light, bridges, stepList: way.stepList, random, way, spans: loud.map(([from, long]) => ({from: snap(from), to: snap(from + long)}))});
  const headOfMeadow = way.x(home) + 3.5, meadow = buildMeadow(light, land, random), milestone = buildMilestone(light, 3);
  scene.add(meadow, milestone);

  const cutList = [];
  const addCuts = (number, list) => list.forEach(([from, view, side], n) => cutList.push({from, to: list[n + 1]?.[0] ?? zoneList[number].to, view, side, zone: number}));
  zoneList.forEach((zone, number) => {
    if (zone.from === rest.from) return addCuts(number, [[rest.from, "alone", 1], [rest.from + 4.6, "tall", -1], [rest.from + 9.2, "back", 1]]);
    if (zone.from === home) return addCuts(number, [[home, "home", 1], [home + 3.4, "beside", -1], [home + 6.9, "face", 1]]);
    if (!number) addCuts(0, [[0, "stone", 1], [start - 1.9, "tall", 1]]);
    const begin = number ? zone.from : snap(start + 1.4), long = zone.to - begin, count = Math.max(1, Math.round(long / 4.6)), sights = SIGHTS[zone.bridge], first = Math.floor(random() * sights.length);
    let last = begin;
    for (let n = 0; n < count; n += 1) {
      const to = n === count - 1 ? zone.to : snap(mix(begin, zone.to, (n + 1) / count));
      cutList.push({from: last, to, view: sights[(first + n) % sights.length], zone: number, side: random() < 0.5 ? -1 : 1});
      last = to;
    }
  });

  // 4. the guests: letters all along the way, and a crow in up to four views where nothing stands beside the bridge
  const letters = buildLetters(light, shared, {from: way.x(start) + 14, until: headOfMeadow - 12, random}), crow = buildCrow(light);
  const free = cutList.filter((cut) => ["beside", "ahead", "far"].includes(cut.view) && ["rope", "glass", "stone", "marble"].includes(zoneList[cut.zone].bridge) && cut.from > start + 5 && cut.to <= home && cut.to - cut.from > 2.5
    && !events.list.some((one) => cut.from < one.to && cut.to > one.from));
  const flights = [0.1, 0.4, 0.65, 0.95].map((share) => free[Math.round(share * (free.length - 1))]).filter((cut, n, all) => cut && all.indexOf(cut) === n);
  scene.add(letters, crow);

  const matrix = new THREE.Matrix4(), aim = V(0, 0, 0), crowMatrix = new THREE.Matrix4();
  const [mode, kind = "run", viewName = "beside", zoneName = ""] = study.split(":");

  function place(t) {
    const cut = cutList.findLast((one) => one.from <= t) ?? cutList[0];
    const event = events.at(t);
    const zone = mode === "bridge" ? {...ZONES.find((one) => one.bridge === kind), seed: 2} : event ? events.zone(event) : zoneList[cut.zone];
    return {cut, zone, event, view: mode === "bridge" ? viewName : cut.view, u: smooth(cut.from, cut.to, t) * 0.5 + 0.5 * clamp((t - cut.from) / (cut.to - cut.from))};
  }

  return {
    draw(t, now) {
      const {cut, zone, view, u, event} = place(t), x = way.x(t), running = way.run(t), isHome = t >= home;
      light.uTime.value = t;
      light.uKick.value = now.kick;
      shared.uBands.value.set(now.bands.slice(0, 64));
      const front = x - 0.4;
      shared.uFront.value = front;

      bridges.show(zone.bridge, x);
      shared.uLampGlow.value = 1;
      land.set(zone.land, {x, front, seed: zone.seed, dawn: smooth(home - 0.5, home + 5, t)});
      light.uFireCol.value.setRGB(2.3, 0.85, 0.23).multiplyScalar((0.8 + 0.5 * now.kick) * (event?.kind === "sea" ? 0.55 : 1));
      fire.own.uHeight.value = 0.75 + now.loud * 0.7;
      fire.own.uWide.value = zone.bridge === "rope" ? 0.85 : 1.15;
      fire.own.uSmoke.value = 1;
      fire.own.uEmbers.value = 0.35 + 0.65 * now.loud;
      fire.put(front);

      const pose = way.pose(t);
      const sideways = running * Math.sin(way.phase(t) * 0.7) * 0.16;            // it hooks a little from side to side
      const lean = running * Math.cos(way.phase(t) * 0.7) * -0.05;
      hare.show(pose, matrix.makeRotationY(lean).setPosition(x, 0, sideways));
      hare.own.uWind.value = way.pace(t) * running;
      hare.own.uGlow.value = 0.65 + 0.5 * now.loud + 0.5 * now.kick;
      hare.own.uWork.value.set(0.55 + 0.6 * now.snare, 0.6 + 0.6 * now.kick, 0.5 + 0.5 * now.mid);
      shared.uHareAt.value.set(x, 0.55 + pose.y, sideways);
      shared.uHareGlow.value = 0.5 + 0.7 * now.kick;
      events.set(t, now, {x, pose, land, fire, event});

      const flight = mode === "bridge" ? undefined : flights.find((one) => t >= one.from && t < one.to);
      crow.visible = Boolean(flight);
      if (flight) {
        const share = (t - flight.from) / (flight.to - flight.from), isAhead = flight.view === "ahead";
        crow.show(crowMatrix.makeRotationFromEuler(new THREE.Euler(Math.sin(t * 1.3) * 0.18, Math.sin(t * 0.8) * 0.08, 0.1)).scale(V(1.35, 1.35, 1.35))
          .setPosition(x + (isAhead ? mix(-4.5, -1.0, smooth(0, 1, share)) : mix(-1.9, 1.3, smooth(0, 1, share))), 1.5 + Math.sin(t * 1.1) * 0.14 + share * share * 0.2, -cut.side * (isAhead ? 1.25 : 1.75)), way.phase(t));
      }

      // the bridge ends in the meadow: the fire stays on it, and life climbs up the hare from its paws
      const life = smooth(home + 1.2, home + 7.6, t);
      meadow.visible = isHome;
      milestone.visible = t < 20;
      land.own.uMeadow.value = isHome ? headOfMeadow : 1e5;
      if (isHome) {
        shared.uTo.value = headOfMeadow + 0.3;
        meadow.own.uMiddle.value.set(x + 1, 0);
        meadow.own.uHareSpot.value.set(x, 0, sideways);
        fire.own.uSmoke.value = 1 - life * 0.7;
      }
      hare.own.uLife.value = life;
      hare.own.uWet.value = life;
      hare.own.uGlow.value *= 1 - life;
      shared.uHareGlow.value *= 1 - life;
      prints.uniforms.uPrints.value = 1 - smooth(home, home + 2.5, t);

      const shot = event ? events.view(event, t, x, isTall) : VIEWS[view](u, x, isTall), shake = now.kick * 0.012 * running;
      if (!event && cut.side < 0 && mode !== "bridge") { shot.eye.z *= -1; shot.aim.z *= -1; }
      camera.up.copy(shot.up ?? V(0, 1, 0));
      camera.position.copy(shot.eye).add(V(Math.sin(t * 31) * shake, Math.sin(t * 27 + 1) * shake, 0));
      camera.fov = shot.fov - now.kick * 0.8;
      camera.lookAt(aim.copy(shot.aim));
      // looked at along the bridge, all flames stand behind each other and would melt into one white spot
      const along = Math.hypot(shot.aim.x - shot.eye.x, shot.aim.y - shot.eye.y) / shot.aim.distanceTo(shot.eye);
      fire.own.uFire.value = mix(1, 0.3, along ** 3) * (event?.kind === "sea" ? 0.6 : 1);
      stage.render(t, now.snare * 0.25);
    },
    facts: () => ({start, rest, home, events: events.list, crow: flights.map((cut) => `${cut.from.toFixed(1)} to ${cut.to.toFixed(1)} ${cut.view}`), cuts: cutList.map((cut) => `${cut.from.toFixed(1)} ${zoneList[cut.zone].bridge}/${zoneList[cut.zone].land} ${cut.view}`), way: way.x(song.seconds)}),
    check(t) {
      this.draw(t, song.at(t));
      camera.updateMatrixWorld();
      const headAt = V(0.6, 0.85, 0).applyMatrix4(hare.bones[4]).applyMatrix4(hare.body.matrix), lens = headAt.distanceTo(camera.position), seen = headAt.clone().project(camera);
      const pose = way.pose(t), still = way.run(t) < 0.05;
      // while it stands, the tips of its ears belong to the picture too
      const tips = [-1, 1].map((side) => V(0.42, 1.3, side * 0.06).applyMatrix4(hare.bones[side < 0 ? 6 : 8]).applyMatrix4(hare.body?.matrix ?? hare.matrix).project(camera));
      return {t, lens, head: [seen, ...(still ? tips : [])].every((one) => Math.abs(one.x) < 1 && Math.abs(one.y) < 0.98 && one.z < 1) ? 1 : 0, paw: Math.min(...pose.paws.map((paw) => paw.y - 0.026))};
    },
  };
}
