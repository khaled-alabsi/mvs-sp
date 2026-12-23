// "oneroom" for "One Room Orchestra": a small white room in which nobody plays. Every layer of the song lays down a ring of tape round a
// crooked chair, until the room is a clockwork of music that tears off its house and flies.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {ROOM, buildGlow, buildGuitar, buildRoom, chanceOf, glowTexture, rod} from "../kit/oneroom-room.js";
import {buildRings} from "../kit/oneroom-rings.js";
import {MOODS, buildOutside} from "../kit/oneroom-outside.js";
import {buildEvents, findEvents} from "../kit/oneroom-events.js";
import {clamp, mix, smooth} from "../kit/song.js";

const FLIGHT = 9;                                                     // how high the room rises above its house

export function buildOneroom({renderer, song, random}) {
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(isTall ? 58 : 42, size.x / size.y, 0.15, 700);
  renderer.shadowMap.enabled = true;
  const glow = glowTexture();
  const room = buildRoom(glow);
  const rings = buildRings(glow);
  const guitar = buildGuitar(glow);
  room.group.add(rings.group, guitar.group);
  scene.add(room.group);
  const outside = buildOutside(scene, glow);

  // What the metals and the lacquer mirror
  const maker = new THREE.PMREMGenerator(renderer);
  scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;
  const sky = new THREE.HemisphereLight("#d6e6ff", "#8a7668", 1.6);
  const rainLight = new THREE.DirectionalLight("#b9d2f4", 1.9);
  rainLight.position.set(3, 8, -11);
  rainLight.castShadow = true;
  rainLight.shadow.mapSize.set(2048, 2048);
  Object.assign(rainLight.shadow.camera, {left: -9, right: 9, top: 11, bottom: -9, near: 1, far: 34});
  rainLight.shadow.bias = -0.001;
  const fill = new THREE.DirectionalLight("#eef0ff", 0.6);
  fill.position.set(6, 6, 9);
  // A bright edge from behind whatever the camera looks at, and the glow that lights the flying room from inside at night
  const rim = new THREE.DirectionalLight("#a8c0ff", 2);
  const inner = new THREE.PointLight("#ffb060", 0, 16, 1.6);
  inner.position.set(0, 2.2, 0.4);
  scene.add(sky, rainLight, fill, rim);
  room.group.add(inner);
  const tones = Object.fromEntries(["sky", "floor", "key", "rim"].map((name) => [name, new THREE.Color()]));
  function lightBy(one, two, share) {
    for (const [name, colour] of Object.entries(tones)) colour.set(MOODS[one][name]).lerp(new THREE.Color(MOODS[two][name]), share);
    const value = (name) => mix(MOODS[one][name], MOODS[two][name], share);
    const from = new THREE.Vector3(...MOODS[one].from).lerp(new THREE.Vector3(...MOODS[two].from), share);
    return {value, from};
  }

  // 1. The timing: beats, when each ring is laid and stops, when the room flies, the worlds outside
  const pulse = song.buildPulse();
  const beatAt = (t) => {
    const place = Math.max(0, pulse.findLastIndex((one) => one.t <= t));
    const long = (pulse[place + 1]?.t ?? pulse[place].t + 0.58) - pulse[place].t;
    return place + clamp((t - pulse[place].t) / long, 0, 0.999);
  };
  const timeOfBeat = (beat) => pulse[clamp(Math.floor(beat), 0, pulse.length - 1)].t;
  const turnAt = (t) => (beatAt(t) / 16) * Math.PI * 2;
  const most = Math.max(...song.parts.map((part) => part.level));
  const ending = song.parts.find((part) => part.t > song.seconds * 0.8 && part.level < most * 0.55)?.t ?? song.seconds - 12;
  const starts = [0.2];
  for (const part of song.parts) if (starts.length < 8 && part.t - starts.at(-1) >= 7) starts.push(part.t);
  while (starts.length < 8) starts.push(starts.at(-1) + 6);
  rings.rings.forEach((ring, number) => {
    ring.born = starts[number];
    ring.stop = ending + (7 - number) * 1.15;
  });
  const spans = [];
  for (const span of song.findExtremeSpans(0.56)) {
    if (spans.length && span.from - spans.at(-1).to < 7) spans.at(-1).to = span.to;
    else spans.push({...span});
  }
  const flights = spans.filter((span) => span.to - span.from > 10);
  const liftAt = (t) => Math.max(0, ...flights.map((span) => smooth(span.from, span.from + 6, t) - smooth(Math.min(span.to, ending), Math.min(span.to, ending) + 7, t))) * FLIGHT;
  const sections = [{t: 0, world: "courtyard"}];
  const sky4 = ["roofs", "cloud", "oil", "stars"];
  let flown = 0;
  for (const part of song.parts) {
    if (part.t - sections.at(-1).t < 13) continue;
    const flying = liftAt(part.t + 6) > 3;
    const world = part.t >= ending ? "courtyard" : flying ? sky4[flown++ % 4] : flown ? "roofs" : "courtyard";
    if (world !== sections.at(-1).world) sections.push({t: part.t, world});
  }

  const eventList = findEvents(song, pulse, random);
  const events = buildEvents({scene, room, rings, glow});

  // 2. The guests, one a view: a moth at the lamp, paw prints of light across the floor, a paper plane
  const moth = new THREE.Group();
  const dust = new THREE.MeshStandardMaterial({color: "#b9a684", roughness: 0.9, side: THREE.DoubleSide});
  const wings = [-1, 1].map((side) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.34, 0.24, 0.42, 0.05);
    shape.quadraticCurveTo(0.3, -0.04, 0.24, -0.2);
    shape.quadraticCurveTo(0.08, -0.16, 0, 0);
    const wing = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), dust);
    wing.scale.x = side;
    moth.add(wing);
    return wing;
  });
  moth.add(rod([0, 0, -0.14], [0, 0, 0.16], 0.04, dust));
  const prints = Array.from({length: 14}, () => {
    const print = new THREE.Group();
    for (const [x, z, much] of [[0, 0.04, 0.34], [-0.13, -0.11, 0.15], [-0.045, -0.17, 0.15], [0.05, -0.17, 0.15], [0.135, -0.11, 0.15]]) {
      const pad = buildGlow(glow, "#ffd9a0", much);
      pad.position.set(x, 0.06, z);
      print.add(pad);
    }
    return print;
  });
  const plane = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({color: "#f4f0e2", roughness: 0.7, side: THREE.DoubleSide, emissive: "#33302a"});
  for (const side of [-1, 1]) {
    const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0.55), new THREE.Vector3(side * 0.42, 0.04, -0.4), new THREE.Vector3(0, 0, -0.3), new THREE.Vector3(0, 0, 0.55), new THREE.Vector3(0, 0, -0.3), new THREE.Vector3(0, -0.17, -0.34)]);
    geometry.computeVertexNormals();
    plane.add(new THREE.Mesh(geometry, paper));
  }
  room.group.add(moth, plane, ...prints);
  // Dust that hangs in the lamp light
  const motes = Array.from({length: 90}, (_, number) => {
    const mote = buildGlow(glow, "#ffe0b0", 0.035 + chanceOf(number, 81) * 0.04);
    room.group.add(mote);
    return mote;
  });

  // 3. The camera: a new view every eight beats, reached by moving there, never by a jump
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  function viewOf(name, t, share, block) {
    const side = block % 2 ? 1 : -1;
    const drift = (share - 0.5) * side;
    const spin = turnAt(t) * 0.22 * side;
    const grown = smooth(starts[3], starts[5], t);                   // as the rings grow the close views stand back and look over them
    const round = (angle, reach, height) => v(Math.sin(angle) * reach, height, Math.cos(angle) * reach);
    const way = share - 0.5;
    switch (name) {
      case "skim": return {position: round(side * (way * 1.7 + 0.2), 8.6, 1.5 + share * 0.9), look: v(0, 1.7, 0)};
      case "rise": return {position: round(side * 0.7 + way * 0.5, 9.8 - share * 1.4, 1.3 + share * 5), look: v(0, 1.8, -0.4)};
      case "push": return {position: round(side * (0.9 - share * 0.4), 13.5 - share * 5, 4.6 - share), look: v(0, 1.9, -1.5)};
      case "cup": return {position: v(6.4 - drift, 4.6, 8.2 - share), look: v(1.5, 1.3, 1.1)};
      case "pedals": return {position: v(-1.4 + drift * 2, 2.1, 5.6), look: v(0.1, 0.5, 1.5)};
      case "strings": return {position: round(0.4 + drift * 0.3, mix(5.8, 8.6, grown) - share * 0.4, mix(2.7, 6.2, grown)), look: v(0.3, 1.7, 0.7)};
      case "chair": return {position: round(drift * 1.2, mix(6.4, 9.6, grown), mix(3.6, 6.4, grown)), look: v(0, 1.6, 0)};
      case "window": return {position: round(-0.5 + drift * 0.25, mix(5.9, 9.2, grown) - share * 0.4, mix(3.1, 6.2, grown)), look: v(0.8, 2.4, -4)};
      case "top": return {position: v(Math.sin(spin) * 3, 14.5 - share * 2, Math.cos(spin) * 3), look: v(0, 0.8, 0)};
      case "corner": return {position: v(side * 9.5, 7, 9 + drift * 2), look: v(0, 1.8, -0.5)};
      case "under": return {position: v(side * 9 + drift * 4, -4, 10.5), look: v(0, 0.8, 0)};
      case "far": return {position: round(way * 1.4 + side * 0.5, 17.5, 6.5), look: v(0, 0.8, 0)};
      case "flight": return {position: round(spin * 2.5, 8.2, 3.4 + Math.sin(spin * 2) * 1.6), look: v(Math.sin(spin * 2.5 + 1.5 * side) * 1.5, 1.8, Math.cos(spin * 2.5 + 1.5 * side) * 1.5)};
      default: return {position: v(Math.sin(drift * 0.8 + side * 0.35) * 14, 7.4, Math.cos(drift * 0.8 + side * 0.35) * 14), look: v(0, 1.7, 0)};
    }
  }
  const lists = {early: ["cup", "open", "pedals", "strings", "chair", "window"], mid: ["skim", "window", "corner", "push", "strings", "rise"],
                 flying: ["under", "open", "skim", "far", "rise", "corner"], wild: ["flight", "skim", "push", "flight", "rise", "under"]};
  // The view straight down on the rings comes twice in the song: when the last ring is laid, and late in the solo
  const overhead = [starts[7] + 5, song.seconds * 0.82].map((t) => Math.floor(beatAt(t) / 8));
  const nameOf = (block) => {
    const t = timeOfBeat(block * 8 + 4);
    const level = song.parts.findLast((part) => part.t <= t)?.level ?? 0;
    const list = t >= ending ? ["corner", "far", "open", "chair"] : t < 28 ? lists.early : level >= most * 0.72 ? lists.wild : liftAt(t) > 4 ? lists.flying : lists.mid;
    return block === 0 ? "cup" : overhead.includes(block) ? "top" : list[block % list.length];
  };
  const poseAt = (block, t) => viewOf(nameOf(block), t, clamp((beatAt(t) - block * 8) / 8, 0, 1.3), block);

  // From one place to another round the room and never through it: angle, distance from the middle and height each on their own
  // `guess` is how far round the move has to go, followed from where it began, so it cannot flip over in the middle
  const angleOf = (place) => Math.atan2(place.x, place.z);
  const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
  function around(from, to, share, guess) {
    const [one, two] = [angleOf(from), angleOf(to)];
    const angle = one + (guess + wrap(two - one - guess)) * share;
    const reach = mix(Math.hypot(from.x, from.z), Math.hypot(to.x, to.z), share);
    return v(Math.sin(angle) * reach, mix(from.y, to.y, share), Math.cos(angle) * reach);
  }

  // The view outside the events: each block's own, reached from the one before
  function basePose(t) {
    const block = Math.floor(beatAt(t) / 8);
    const from = timeOfBeat(block * 8);
    const share = smooth(from, from + 4.2, t);
    const pose = poseAt(block, t);
    if (block > 0 && share < 1) {
      const last = poseAt(block - 1, t);
      pose.position = around(last.position, pose.position, share, wrap(angleOf(poseAt(block, from).position) - angleOf(poseAt(block - 1, from).position)));
      pose.look.lerpVectors(last.look, pose.look, share);
    }
    return pose;
  }
  // How far a moving place has turned round the room between two moments
  const turnedOver = (placeAt, from, to) => {
    let [sum, before] = [0, angleOf(placeAt(from))];
    for (let step = 1; step <= 48; step += 1) {
      const next = angleOf(placeAt(mix(from, to, step / 48)));
      [sum, before] = [sum + wrap(next - before), next];
    }
    return sum;
  };

  function cameraAt(t, staged, event) {
    const pose = basePose(t);
    if (staged) {
      const weight = smooth(event.from, event.from + 2.4, t) * (1 - smooth(event.to - 2.4, event.to, t));
      const leaving = t > (event.from + event.to) / 2;
      const edge = leaving ? event.to : event.from;
      // Both views may turn during the hand-over: each is followed from that edge, so a half circle stays one
      const edgeU = leaving ? 1 : 0;
      const guess = wrap(angleOf(events.cameraOf(event, edgeU).position) - angleOf(basePose(edge).position)) +
                    turnedOver((u) => events.cameraOf(event, u).position, edgeU, staged.u) - turnedOver((moment) => basePose(moment).position, edge, t);
      pose.position = around(pose.position, staged.camera.position, weight, guess);
      pose.look.lerp(staged.camera.look, weight);
    }
    // Below the top of the rings it stays outside them
    const reach = Math.hypot(pose.position.x, pose.position.z);
    const least = 5.5 * (1 - smooth(4.6, 7, pose.position.y));
    if (reach < least) pose.position.multiply(v(least / Math.max(0.01, reach), 1, least / Math.max(0.01, reach)));
    // A tall frame stands farther back, so the same things fit across it
    const back = isTall ? 1.34 : 1;
    camera.position.copy(pose.position).sub(pose.look).multiplyScalar(back).add(pose.look);
    camera.position.y += liftAt(t);
    camera.lookAt(pose.look.x, pose.look.y + liftAt(t), pose.look.z);
    camera.updateMatrixWorld();
    outside.dome.position.copy(camera.position);                     // the sky is always all round, however far the view stands
    outside.eye.copy(camera.position);
  }

  function draw(t) {
    const heard = song.at(t);
    const beat = beatAt(t);
    const share = beat - Math.floor(beat);
    const hop = Math.exp(-share * 7);
    const event = eventList.find((one) => t >= one.from && t < one.to);
    const lift = liftAt(t);
    const still = smooth(ending + 8, ending + 11, t);

    room.group.position.y = lift + (lift > 0.5 ? Math.sin(beat * Math.PI * 0.5) * 0.12 + hop * 0.08 : 0);
    room.group.rotation.z = lift > 0.5 ? Math.sin(beat * Math.PI * 0.25) * 0.012 * Math.min(1, lift / 4) : 0;
    room.under.visible = lift > 0.3;
    const turn = turnAt(t);
    const wild = smooth(0.62, 0.8, (song.parts.findLast((part) => part.t <= t)?.level ?? 0) / most);
    const staged = events.show(event, eventList, t, {turn, beat, level: room.group.position.y, bass: heard.bass});
    cameraAt(t, staged, event);

    // The room answers: walls breathe, cracks fill with light, boards lift, the chair rocks, pedals press themselves
    const breathe = heard.kick * 0.05 * (1 - still);
    for (const wall of room.walls) wall.hinge.position.copy(wall.at).addScaledVector(wall.inward, -breathe);
    for (const material of room.lightList) material.opacity = clamp(Math.pow(heard.intensity, 2) * 0.5 + heard.kick * heard.intensity * 0.5) * (1 - still);
    room.boards.forEach((board, number) => (board.position.y = -0.1 + Math.pow(song.bandAt(t, number / (room.boards.length - 1)), 1.6) * (0.1 + lift * 0.02) * (1 - still)));
    const rock = Math.floor(beat) % 2 ? 1 : -1;
    const lastRock = smooth(song.seconds - 3.5, song.seconds - 3, t) * Math.sin((t - song.seconds + 3.5) * 3.2) * Math.exp(-(t - song.seconds + 3.5) * 0.7);
    room.rocker.rotation.z = rock * Math.sin(share * Math.PI) * 0.05 * clamp(t / 4) * (1 - still) + lastRock * 0.09;
    room.rocker.position.y = Math.sin(share * Math.PI) * 0.03 * (1 - still);
    room.pedals.forEach((pedal, number) => {
      const down = (Math.floor(beat) + number) % 4 === 0 ? hop : 0;
      pedal.plate.position.y = 0.17 - down * 0.06;
      pedal.plate.rotation.x = down * 0.25;
      pedal.lamp.material.opacity = 0.15 + down * 0.85;
    });
    const heardIn = smooth(starts[1], starts[2] + 2, t);
    guitar.group.visible = t > starts[2] - 0.5 && t < ending + 7;
    guitar.group.position.set(0.25, 1.75 + Math.sin(beat * Math.PI * 0.5) * 0.09 + hop * 0.05, 0.85);
    // Its strung face turns with the lens, so wood and strings show from wherever we look; it only sways a little on its own
    room.group.updateMatrixWorld();
    guitar.group.lookAt(camera.position);
    guitar.group.rotateY(Math.sin(beat * 0.2) * 0.28);
    guitar.group.rotateZ(-0.95 + Math.sin(beat * Math.PI) * 0.04);
    guitar.group.scale.setScalar(Math.max(0.01, smooth(starts[2] - 0.5, starts[2] + 1.5, t) * heardIn * (1 - smooth(ending + 5, ending + 7, t))));
    guitar.pluck(t, song);
    // The rings last: they read where this frame's boards and guitar stand
    const near = camera.position.clone();
    near.y -= room.group.position.y;
    rings.update(t, song, heard, {turn, beat, wild: Math.max(wild * 0.8, smooth(starts[6], starts[7] + 4, t) * (1 - smooth(ending, ending + 4, t)) * 0.8), turnAt, eye: near, boards: room.boards, keep: guitar.group.position});
    room.drawRain(t, heard.snare, 1 - smooth(ending + 6, ending + 11, t));
    room.drawCoffee(song.kicks.filter((kick) => kick.t <= t && t - kick.t < 1.1).map((kick) => [t - kick.t, kick.s]));
    // Outside, and the light it throws in: dusk, night or storm by the part of the song
    const place = Math.max(0, sections.findLastIndex((one) => one.t <= t));
    const [world, before] = [sections[place].world, sections[Math.max(0, place - 1)].world];
    const blend = smooth(sections[place].t, sections[place].t + 1.2, t);
    // Lightning in the storms: on some bars, a double flicker
    const bar = Math.floor(beat / 4);
    const since = t - timeOfBeat(bar * 4);
    const stormy = world === "courtyard" || world === "oil";
    const flash = stormy && chanceOf(bar, 91) > 0.62 ? Math.exp(-since * 11) + 0.6 * Math.exp(-Math.abs(since - 0.24) * 22) : 0;
    outside.update(t, {world, before, blend, kick: heard.kick, beat, lift, flash});
    const flying = clamp(lift / FLIGHT);
    const {value, from} = lightBy(before, world, blend);
    sky.color.copy(tones.sky);
    sky.groundColor.copy(tones.floor);
    sky.intensity = value("hemi") * (1 + heard.loud * 0.25) + flash * 1.4;
    rainLight.color.copy(tones.key);
    rainLight.intensity = value("strength") + flash * 4;
    rainLight.position.copy(from);
    scene.environmentIntensity = value("env");
    fill.intensity = value("fill");
    room.warm.intensity = value("lamp") * (1 + heard.kick * 0.3 + heard.loud * 0.15) * (1 - still * 0.3);
    room.bulbGlow.material.opacity = 0.55 + heard.kick * 0.35;
    inner.intensity = flying * (13 + heard.kick * 9);
    rim.color.copy(tones.rim);
    rim.intensity = value("edge");
    const away = camera.position.clone().setY(0).normalize();
    rim.position.set(-away.x * 9 + away.z * 4, 5.5, -away.z * 9 - away.x * 4);

    // Guests
    const guest = Math.floor(beat / 8) % 4;
    moth.visible = guest === 0;
    moth.position.set(-3.35 + Math.sin(t * 2.1) * 0.55, 3 + Math.sin(t * 3.7) * 0.25, -3.75 + Math.cos(t * 2.6) * 0.55);
    moth.rotation.y = -t * 2.3;
    wings.forEach((wing, number) => (wing.rotation.z = Math.sin(t * 24) * 0.8 * (number ? 1 : -1)));
    plane.visible = guest === 2;
    const fly = t * 0.9;
    plane.position.set(Math.sin(fly) * 3.6, 3.4 + Math.sin(fly * 1.7) * 0.5, Math.cos(fly) * 3.4);
    plane.rotation.set(Math.sin(fly * 1.7) * -0.2, fly + Math.PI / 2, 0.35);
    prints.forEach((print, number) => {
      const age = (beat * 2) % 16 - number;
      print.visible = guest === 1 && age > 0 && age < 6;
      print.position.set(-3.6 + number * 0.55, 0.08, 3.1 - number * 0.12 + (number % 2) * 0.35);
      print.rotation.y = -1.8;
      print.children.forEach((pad) => (pad.material.opacity = clamp(1 - age / 6)));
    });
    motes.forEach((mote, number) => {
      const rise = (chanceOf(number, 82) * 3.6 + t * (0.05 + chanceOf(number, 83) * 0.1)) % 3.6;
      mote.position.set(-3 + (chanceOf(number, 84) - 0.5) * 3 + Math.sin(t * 0.4 + number) * 0.2, 0.3 + rise, -3.1 + (chanceOf(number, 85) - 0.5) * 3);
    });

    // A wall between the camera and the room is taken away, as in a doll's house
    const eye = camera.position.clone();
    eye.y -= room.group.position.y;
    for (const wall of room.walls) wall.hinge.visible = wall.fold.rotation.x < -0.5 || wall.inward.dot(eye.clone().sub(wall.at)) > 0.9;

    renderer.render(scene, camera);
  }

  // Everything is made and handed to the graphics card before the first frame: a look at each part and each event
  const rehearsal = [...sections.map((one) => one.t + 2), ...eventList.flatMap((one) => [0.2, 0.5, 0.8].map((u) => mix(one.from, one.to, u)))];
  rehearsal.forEach(draw);

  const seconds = (value) => +value.toFixed(1);
  const plan = {events: eventList.map((one) => [one.name, seconds(one.from), seconds(one.to)]), rings: starts.map(seconds), flights: flights.map((one) => [seconds(one.from), seconds(one.to)]),
                worlds: sections.map((one) => [seconds(one.t), one.world]), ending: seconds(ending)};

  return {draw, plan, eye: () => camera.position.toArray()};
}
