// "Black Lipstick": a lipstick as large as a rocket paints its war paint over a perfect pastel world. A room for each part of the song, each
// crossed out at its end; at every stop of the song all freezes in mid air and the lipstick clicks shut; three great events in the loud parts,
// in an order picked by `random`; at the end the black print of a kiss on the rim of a coffee cup.
import * as THREE from "three";
import {buildStage} from "../kit/stage.js";
import {buildDaylight} from "../kit/lipstick-light.js";
import {buildLipstick as buildStick, buildTubePaint} from "../kit/lipstick-tube.js";
import {holdAtTip, newTip} from "../kit/lipstick-stroke.js";
import {buildKit} from "../kit/lipstick-things.js";
import {V, buildRooms, paintRoom, tipAt} from "../kit/lipstick-rooms.js";
import {EVENT_LONG, buildBooksEvent, buildCityEvent, buildGumEvent} from "../kit/lipstick-events.js";
import {clamp, mix, smooth} from "../kit/song.js";

const UP = V(0, 1, 0);

export function buildLipstick({renderer, song, random}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const stage = buildStage(renderer, {fov: 38, glow: 0.12, glowRadius: 0.4, glowFrom: 2.2, tallWider: 1.35, contrast: 0.2});
  const {scene, camera, isTall} = stage;
  const light = buildDaylight(renderer, scene);
  Object.assign(light.sun.shadow.camera, {left: -36, right: 36, top: 36, bottom: -36, far: 110});
  light.sun.shadow.camera.updateProjectionMatrix();
  const kit = buildKit(random);
  const paint = buildTubePaint(random);
  const star = buildStick(random, paint);
  scene.add(star);
  const BAR = 4 * 60 / song.tempo;

  // ---- when what is shown ----
  const stops = song.parts.map((part, n) => ({from: part.t, to: song.parts[n + 1]?.t ?? song.seconds, level: part.level})).filter((one) => one.level < 0.3 && one.from > 30 && one.from < 170);
  const spans = song.findExtremeSpans(0.8).filter((span) => span.to - span.from > 9);
  const starts = spans.length >= 3 ? [spans[0].to - EVENT_LONG, spans[1].from, spans[2].from + 11.8] : [66.8, 125, 154.8];
  const names = ["books", "gum", "city"];
  for (let n = names.length - 1; n > 0; n -= 1) {
    const other = Math.floor(random() * (n + 1));
    [names[n], names[other]] = [names[other], names[n]];
  }
  const room = (name, from, to) => ({name, from, to});
  const parts = [room("table", 0, 26.4), room("books", 26.4, 44.3), room("pillars", 44.3, starts[0]),
    {name: names[0], isEvent: true, from: starts[0], to: stops[1]?.to ?? starts[0] + EVENT_LONG},
    room("mirror", stops[1]?.to ?? starts[0] + EVENT_LONG, 101.5), room("sweets", 101.5, 112.3), room("garden", 112.3, starts[1]),
    {name: names[1], isEvent: true, from: starts[1], to: starts[1] + 13.4}, room("ties", starts[1] + 13.4, 143.05), room("levels", 143.05, starts[2]),
    {name: names[2], isEvent: true, from: starts[2], to: starts[2] + EVENT_LONG}, room("wedding", starts[2] + EVENT_LONG, 172.9), room("end", 172.9, song.seconds + 1)];

  const rooms = buildRooms({scene, kit, random, BAR, paint, starPaint: paint, isTall});
  const builders = {books: buildBooksEvent, gum: buildGumEvent, city: buildCityEvent};
  const events = {};
  for (const name of names) {
    events[name] = builders[name]({scene, kit, random, shell: rooms.shell, pile: rooms.pile, isTall});
    events[name].group.visible = false;
  }

  // ---- what hangs in the air at a stop ----
  const toss = new THREE.Group();
  scene.add(toss);
  const tossed = [];
  const thrown = (thing, dx, dy, dz, spin) => {
    toss.add(thing);
    tossed.push({thing, dx, dy, dz, spin});
  };
  const flyingCup = kit.cup({material: kit.M.pink});
  flyingCup.scale.setScalar(0.62);
  thrown(flyingCup, -0.2, 0.12, 0, [0.9, 0.4, 0.8]);
  const page = new THREE.PlaneGeometry(1.1, 1.5, 6, 1);
  for (let n = 0; n < page.attributes.position.count; n += 1) page.attributes.position.setZ(n, page.attributes.position.getX(n) ** 2 * 0.5);
  page.computeVertexNormals();
  for (let n = 0; n < 9; n += 1) thrown(kit.mesh(page, kit.M.soft(0xfbf8f2, {side: THREE.DoubleSide})), (random() - 0.5) * 0.9, (random() - 0.3) * 0.55, (random() - 0.5) * 4, [random() * 3, random() * 3, random() * 3]);
  for (let n = 0; n < 14; n += 1) {
    const drop = kit.ball(0.12 + random() * 0.2, kit.M.ink);
    drop.scale.set(1, 1.5, 1);
    // the coffee and the black fly out of the cup in an arc
    thrown(drop, -0.17 + n * 0.022 + random() * 0.03, 0.17 + Math.sin(n / 14 * 3) * 0.1, random() - 0.5, [0, 0, -0.9 + n * 0.08]);
  }

  const tip = newTip();
  const other = newTip();
  const stopAt = (t) => stops.find((one) => t >= one.from && t < one.to);
  // the room's own clock: it stands still at a stop
  const clock = (part, t) => stops.reduce((u, stop) => (stop.from >= part.from && stop.from < part.to ? u - clamp(t - stop.from, 0, stop.to - stop.from) : u), t - part.from);

  const followed = (one, u) => {
    const sum = V(0, 0, 0);
    for (let n = 0; n < 5; n += 1) {
      tipAt(one, Math.max(0, u - n * 0.17), other);
      sum.add(other.spot);
    }
    return sum.multiplyScalar(0.2);
  };

  function cameraIn(one, u, t, part, body = V(0.8, 3, 0)) {
    const number = Math.floor(u / (BAR * 2));
    const shot = one.shots[number % one.shots.length];
    const into = u / (BAR * 2) - number;
    const near = followed(one, u);
    if (isTall) {
      // a narrow picture cannot trail behind a fast stroke
      tipAt(one, u, other);
      near.lerp(other.spot, 0.85);
    }
    let pos;
    let look;
    if (shot.tip) {
      look = near;
      pos = look.clone().add(V(...shot.tip).multiplyScalar(1.12 - into * 0.14));
      if (isTall) {
        // the whole lipstick stands above its tip
        look = look.clone().addScaledVector(body, 0.75);
        pos.sub(look).multiplyScalar(1.24).add(look);
      }
    } else {
      look = V(...shot.wide[1]);
      pos = V(...shot.wide[0]).sub(look).multiplyScalar(1.05 - into * 0.1).add(look);
      pos.x += Math.sin(t * 0.23) * 1.2;
      if (isTall) {
        // a tall picture is narrow: it goes where the lipstick is
        // the cake is the sight in its room: the picture leaves it only a little
        const by = one.name === "wedding" ? clamp(near.x + 1.2 - look.x, -4, 4) : near.x + 1.2 - look.x;
        look.x += by;
        pos.x += by * 0.9;
        // and it looks down or up to it, so that no edge cuts it
        look.y = near.y < look.y ? mix(look.y, near.y + 2.5, 0.75) : mix(look.y, near.y + 1.5, 0.35);
        pos.sub(look).multiplyScalar(1.12).add(look);
        pos.y = Math.max(pos.y, look.y + 2.5);
      }
    }
    if (one.name === "table" && u < 5.6 * BAR) {
      const k = smooth(0, 5.6 * BAR, u);
      look = V(0, mix(9.6, 9, k), 4);
      pos = V(mix(-5, 7, k), mix(9, 13, k), mix(isTall ? 26 : 20, isTall ? 31 : 25, k));
    }
    if (one.name === "mirror" && u > 5.5 * BAR) {
      // the whole name, held to the end of the room
      look = V(0, 15.5, -16.8);
      pos = V(Math.sin(u * 0.4) * 2, 15.5, isTall ? 46 : 21);
    }
    if (one.name === "levels" && isTall) {
      // straight on, going along the wall with the lipstick
      look = V(near.x + body.x * 0.5, 13.5, -17);
      pos = V(look.x + Math.sin(t * 0.4) * 4, 9 + Math.sin(t * 0.23) * 3, 24);
    }
    if (one.name === "end") {
      const k = smooth(0, 6, u);
      look = V(mix(1.6, 0.6, k), mix(9.6, 9.2, k), 1);
      pos = V(mix(-4, 1.6, k), mix(15, 12.4, k), mix(isTall ? 34 : 24, isTall ? 29 : 19, k));
    }
    // while all stands still the camera goes round it
    const stop = stopAt(t);
    if (stop) pos.sub(look).applyAxisAngle(UP, (t - stop.from) * 0.05).multiplyScalar(1 - (t - stop.from) * 0.015).add(look);
    pos.x = clamp(pos.x, -34, 34);
    pos.y = Math.max(1.4, pos.y);
    pos.z = Math.max(-11, pos.z);
    return [pos, look];
  }

  const upright = (spot, turn = 0) => {
    star.position.copy(spot);
    star.rotation.set(0, turn, 0);
    star.scale.setScalar(1);
  };

  function draw(t) {
    const part = parts.findLast((one) => t >= one.from) ?? parts[0];
    for (const one of Object.values(rooms)) if (one.group) one.group.visible = !part.isEvent && one.name === part.name;
    for (const [name, one] of Object.entries(events)) one.group.visible = Boolean(part.isEvent) && name === part.name;
    const s = song.at(t);
    const stop = stopAt(t);
    // the cap: shut with a click at a stop
    let open = 1;
    if (stop) open = 1 - smooth(stop.from, stop.from + 0.14, t) + smooth(stop.to - 0.2, stop.to, t);
    let out = 1;
    let pos;
    let look;
    let sky;
    let night = 0;
    star.visible = true;
    if (part.isEvent) {
      const v = Math.min(t, stop?.from ?? t) - part.from;
      const got = events[part.name].update(v, stop ? song.at(stop.from) : s);
      [pos, look] = got.camera;
      sky = got.sky;
      night = got.night ?? 0;
      // down in the street there is no room to step back
      if (isTall) pos.sub(look).multiplyScalar(got.night > 0 ? 1 : 1.3).add(look);
      if (stop) pos.sub(look).applyAxisAngle(UP, (t - stop.from) * 0.11).add(look);
      star.visible = got.star;
      star.show({out: 1, open});
      got.tip.up.normalize();
      holdAtTip(star, got.tip, {lean: got.lean, scale: got.scale, spin: got.spin});
    } else {
      const one = rooms[part.name];
      const u = clock(part, t);
      sky = one.sky;
      paintRoom(one, u);
      for (const move of one.moves) move(u, stop ? song.at(stop.from) : s, t);
      const {spin} = tipAt(one, u, tip);
      if (part.name === "table") {
        // it wakes: the cap flies off on the beat, the wax turns up
        open = smooth(2 * BAR, 2 * BAR + 0.35, u);
        out = smooth(2.5 * BAR, 4 * BAR, u);
      }
      if (part.name === "end") {
        out = 1 - smooth(175.4, 176.7, t);
        open = 1 - smooth(176.95, 177.45, t) ** 3;
      }
      star.show({out, open});
      holdAtTip(star, tip, {lean: -0.7, spin});
      // how far the middle of the lipstick stands from its tip, for the narrow picture
      const body = V(0, 3.6, 0).applyQuaternion(star.quaternion).add(star.position).sub(tip.spot);
      [pos, look] = cameraIn(one, u, t, part, body);
      if (part.name === "table" && u < 6 * BAR) {
        const k = smooth(5 * BAR, 6 * BAR, u);
        const turn = star.quaternion.clone();
        const spot = star.position.clone();
        upright(V(0, 6.05 + s.kick * 0.25, 4), u * 0.3 - 0.9);
        star.position.lerp(spot, k).y += Math.sin(Math.PI * k) * 3;
        star.quaternion.slerp(turn, k);
      }
      if (part.name === "end") upright(V(5.6, 6.02 + (t > 177.45 ? Math.exp(-(t - 177.45) * 9) * Math.sin((t - 177.45) * 30) * 0.3 : 0), 1.6), -0.6);
    }
    if (stop) {
      star.visible = true;
      // shut, it stands up in front of the frozen room
      const k = smooth(stop.from, stop.from + 0.4, t) * (1 - smooth(stop.to - 0.35, stop.to, t));
      const way = look.clone().sub(pos);
      const far = way.length();
      way.normalize();
      const side = way.clone().cross(UP).normalize();
      const rise = side.clone().cross(way);
      const near = Math.min(far * 0.72, 26);
      const spot = pos.clone().addScaledVector(way, near).addScaledVector(side, near * (isTall ? 0.09 : 0.17)).addScaledVector(rise, -near * 0.2);
      const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, (t - stop.from) * 0.5, -0.22));
      star.position.lerp(spot, k);
      star.quaternion.slerp(turn, k);
      star.scale.setScalar(mix(star.scale.x, near / 26, k));
    }
    // the cup, the pages and the drops fly up, hang, and fall when the song goes on
    const thrownAt = stops.find((one) => t > one.from - 0.55 && t < one.to + 1.4);
    toss.visible = Boolean(thrownAt) && !part.isEvent;
    if (toss.visible) {
      const w = t < thrownAt.from ? t - thrownAt.from + 0.55 : t < thrownAt.to ? 0.55 : 0.55 + t - thrownAt.to;
      const rise = w < 0.55 ? Math.sin(w / 0.55 * Math.PI / 2) : 1 - ((w - 0.55) / 0.7) ** 2;
      const [from, at] = cameraIn(rooms[part.name], clock(part, Math.max(part.from, thrownAt.from)), thrownAt.from, part);
      const way = at.clone().sub(from);
      const far = way.length();
      way.normalize();
      const side = way.clone().cross(UP).normalize();
      const high = side.clone().cross(way);
      const wide = isTall ? 0.42 : 1;
      for (const {thing, dx, dy, dz, spin} of tossed) {
        thing.position.copy(from).addScaledVector(way, far * 0.74 + dz).addScaledVector(side, dx * far * 0.8 * wide).addScaledVector(high, (dy - (1 - rise) * 0.7) * far * 0.6);
        thing.rotation.set(spin[0] * (0.6 + w), spin[1] * (0.6 + w), spin[2] * (0.4 + w));
      }
    }

    // the light: day, and the dusk of the wet street
    scene.background.setHex(sky);
    light.sun.intensity = 1.7 * (1 - night * 0.82);
    light.sky.intensity = 0.3 * (1 - night * 0.3);
    light.hard.intensity = 1.3 + night * 1.2 + s.snare * 0.5;
    scene.environmentIntensity = 0.55 * (1 - night * 0.25);

    // the camera: blows shake it in the loud parts
    const loud = stop ? 0 : smooth(0.45, 0.75, s.intensity);
    camera.position.copy(pos);
    camera.position.x += Math.sin(t * 61) * s.kick * loud * 0.16;
    camera.position.y += Math.sin(t * 47 + 1) * s.kick * loud * 0.2;
    camera.lookAt(look);
    camera.fov = 38 - s.kick * loud * 1.3;
    camera.updateProjectionMatrix();
    stage.render(t, s.kick * loud * 0.18);
  }

  const covered = parts.filter((one) => one.isEvent).map((one) => [one.name, +one.from.toFixed(1), +(one.from + EVENT_LONG).toFixed(1)]);
  return {draw, plan: {events: covered, spans: spans.map((one) => [one.from, one.to]), stops: stops.map((one) => [one.from, one.to]), parts: parts.map((one) => [one.name, +one.from.toFixed(1)])}};
}
