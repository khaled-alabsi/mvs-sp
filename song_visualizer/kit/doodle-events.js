// The three big events of the sketchbook, each five bars long: the ink that spills and becomes a city of light, the drawings that run over
// the page's edge and fill the room, and the pages that fly past and then stand round the camera
import * as THREE from "three";
import {buildPen, chanceOf, round} from "./doodle-pen.js";
import {MOVE, drawLead, readPose} from "./doodle-leads.js";
import {THEMES, buildCanvas, drawNote} from "./doodle-paper.js";
import {buildStandee, inkIt, textureOf} from "./doodle-desk.js";
import {clamp, mix, smooth} from "./song.js";

const NAMES = ["spill", "escape", "flipbook"];

// Three loud places, apart from one another, and which event comes at which by chance
export function findEvents(story, song, random) {
  const found = [];
  const candidates = story.parts.filter((part) => part.level >= story.most * 0.9 && part.t > 25 && part.t < song.seconds - 20).sort((one, two) => two.level - one.level);
  for (const part of [...candidates, ...story.parts.filter((one) => one.t > 25 && one.t < song.seconds - 20).sort((one, two) => two.level - one.level)]) {
    if (found.length >= 3) break;
    const from = story.timeOfBeat(story.beatAt(part.t + 0.2));
    const to = story.timeOfBeat(story.beatAt(from + 0.1) + 20);
    if (found.every((one) => from > one.to + 6 || to < one.from - 6) && (to <= story.calm.from || from >= story.calm.to)) found.push({from, to});
  }
  const names = [...NAMES];
  for (let place = names.length - 1; place > 0; place -= 1) {
    const other = Math.floor(random() * (place + 1));
    [names[place], names[other]] = [names[other], names[place]];
  }

  return found.sort((one, two) => one.from - two.from).map((one, place) => ({...one, name: names[place]}));
}

const NEON = ["#ff5fd0", "#6ff7ff", "#7dff6a", "#ffe14d", "#ff8a4d", "#b58cff"];

export function buildEvents(kit) {
  const {scene, camera, story, song, desk, world, aim, standing, paintLead, lamplight} = kit;
  const {width, height, isTall, size} = story;
  const [w, h] = [width / 100, height / 100];
  const groups = Object.fromEntries(NAMES.map((name) => [name, new THREE.Group()]));
  Object.values(groups).forEach((group) => scene.add(group));
  const degrees = THREE.MathUtils.degToRad;

  // Camera from one place to another, both in the scene's units; a tall frame stands farther back
  const fly = (eye, look, back = 1) => {
    const far = isTall ? back : 1;
    camera.position.set(look[0] + (eye[0] - look[0]) * far, look[1] + (eye[1] - look[1]) * far, look[2] + (eye[2] - look[2]) * far);
    camera.lookAt(...look);
    camera.updateMatrixWorld();
  };
  const between = (keys, u) => {
    let place = keys.findIndex((key) => key[0] > u);
    if (place <= 0) place = place === 0 ? 1 : keys.length - 1;
    const [one, two] = [keys[place - 1], keys[place]];
    const share = smooth(0, 1, (u - one[0]) / (two[0] - one[0]));
    return [1, 2].map((part) => one[part].map((value, axis) => mix(value, two[part][axis], share)));
  };

  // ---------------------------------------------------------------- 1. The spilled ink
  const spillFrom = [width * 0.13, height * 0.17];
  const glass = new THREE.Group();
  const glassBody = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.7, 2.1, 28, 1, true), new THREE.MeshStandardMaterial({color: "#cfe8ff", transparent: true, opacity: 0.38, side: THREE.DoubleSide, roughness: 0.08}));
  glassBody.position.y = 1.05;
  const glassInk = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.66, 1.4, 28), new THREE.MeshStandardMaterial({color: "#2433a8", roughness: 0.2}));
  glassInk.position.y = 0.73;
  const glassRim = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 8, 32), new THREE.MeshStandardMaterial({color: "#eef8ff", roughness: 0.1}));
  glassRim.rotation.x = Math.PI / 2;
  glassRim.position.y = 2.1;
  glass.add(glassBody, glassInk, glassRim);
  glass.children.forEach((part) => (part.castShadow = true));
  // Drawn like the page: the glass is its two rims, its sides and two strokes of light
  inkIt(glassBody, {hull: false});
  inkIt(glassInk);
  inkIt(glassRim, {thick: 0.035, hatch: false});
  const stroke = (from, to, thick, colour) => {
    const [one, two] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const line = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, one.distanceTo(two), 6), new THREE.MeshBasicMaterial({color: colour, toneMapped: false}));
    line.position.copy(one).add(two).multiplyScalar(0.5);
    line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), two.sub(one).normalize());
    glass.add(line);
  };
  for (const angle of [0, 1, 2, 3, 4, 5]) stroke([Math.cos(angle * 1.05) * 0.7, 0, Math.sin(angle * 1.05) * 0.7], [Math.cos(angle * 1.05) * 0.85, 2.1, Math.sin(angle * 1.05) * 0.85], 0.022, "#22183a");
  stroke([0.35, 0.45, 0.72], [0.45, 1.75, 0.74], 0.05, "#ffffff");
  stroke([0.58, 0.55, 0.55], [0.62, 1.0, 0.57], 0.05, "#ffffff");
  groups.spill.add(glass);

  // The wave: a curl of ink along an arc round the glass, white at its lip
  const [ARC, CURL] = [90, [[-1.5, 0], [-0.8, 0.35], [-0.2, 0.85], [0.35, 1.15], [0.8, 1.05], [0.95, 0.75], [0.72, 0.55]]];
  const waveGeometry = new THREE.BufferGeometry();
  const wavePlaces = new Float32Array(ARC * CURL.length * 3);
  const waveSpots = new Float32Array(ARC * CURL.length * 2);
  const faces = [];
  for (let a = 0; a < ARC; a += 1) {
    for (let c = 0; c < CURL.length; c += 1) {
      waveSpots.set([a / (ARC - 1), c / (CURL.length - 1)], (a * CURL.length + c) * 2);
      if (a < ARC - 1 && c < CURL.length - 1) {
        const at = a * CURL.length + c;
        faces.push(at, at + CURL.length, at + 1, at + 1, at + CURL.length, at + CURL.length + 1);
      }
    }
  }
  waveGeometry.setAttribute("position", new THREE.BufferAttribute(wavePlaces, 3));
  waveGeometry.setAttribute("uv", new THREE.BufferAttribute(waveSpots, 2));
  waveGeometry.setIndex(faces);
  // Its face is drawn: flat blues, pen strokes, scallops of foam and a line of ink along the lip
  const waveCanvas = buildCanvas(3072, 384);
  {
    const context = waveCanvas.getContext("2d");
    const row = (share) => 384 * (1 - share);
    for (const [from, to, colour] of [[0, 0.36, "#1c2a8c"], [0.36, 0.62, "#3553d0"], [0.62, 1, "#eef4ff"]]) {
      context.fillStyle = colour;
      context.fillRect(0, row(to), 3072, row(from) - row(to));
    }
    const pen = buildPen(context, {colour: "#141042", width: 12, seed: 801});
    const along = (share, sway, long) => Array.from({length: 97}, (_, number) => [(number * 3072) / 96, row(share) + Math.sin(number * long) * sway]);
    for (let number = 0; number < 46; number += 1) {
      const x = number * 68 + chanceOf(number, 3) * 30;
      pen.line([[x, row(0.04)], [x + 36, row(0.2)], [x + 80, row(0.32)]], {width: 7, colour: "#7fa0ff"});
      pen.line(Array.from({length: 9}, (_, step) => [x + Math.cos(Math.PI + step * 0.39) * 34 + 30, row(0.62) + Math.sin(Math.PI + step * 0.39) * 40 + 24]), {width: 10, colour: "#ffffff"});
      pen.line(Array.from({length: 12}, (_, step) => [x + Math.cos(step * 0.55) * (26 - step * 1.8), row(0.8) + Math.sin(step * 0.55) * (26 - step * 1.8)]), {width: 8, colour: "#3553d0"});
    }
    pen.line(along(0.36, 9, 1.3), {width: 9});
    pen.line(along(0.63, 12, 1.9), {width: 14});
    pen.line(along(0.97, 6, 2.3), {width: 24});
    pen.line(along(0.02, 3, 1.1), {width: 20});
  }
  const wave = new THREE.Mesh(waveGeometry, new THREE.MeshBasicMaterial({map: textureOf(waveCanvas), side: THREE.DoubleSide, toneMapped: false}));
  wave.frustumCulled = false;
  wave.castShadow = true;
  groups.spill.add(wave);
  const drops = Array.from({length: 70}, (_, number) => {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.06 + chanceOf(number, 2) * 0.14, 8, 6), new THREE.MeshBasicMaterial({color: number % 4 ? "#2a42bd" : "#a9c6ff", toneMapped: false}));
    inkIt(drop, {thick: 0.04, hatch: false});
    groups.spill.add(drop);
    return drop;
  });

  const floodRadius = (u) => 120 + Math.pow(smooth(0.09, 0.47, u), 1.25) * Math.hypot(width, height) * 1.02;
  const frontAt = (angle, reach, t) => reach * (1 + Math.sin(angle * 11 + t * 7) * 0.035 + Math.sin(angle * 23 - t * 11) * 0.018);

  function drawInk(context, u, t) {
    const reach = floodRadius(u);
    const edge = Array.from({length: 121}, (_, number) => {
      const angle = -0.7 + (number / 120) * 3;
      const far = frontAt(angle, reach, t);
      return [spillFrom[0] + Math.cos(angle) * far, spillFrom[1] + Math.sin(angle) * far];
    });
    context.fillStyle = "#19247a";
    context.beginPath();
    context.moveTo(spillFrom[0] - 90, spillFrom[1] - 90);
    edge.forEach((spot) => context.lineTo(...spot));
    context.closePath();
    context.fill();
    const pen = buildPen(context, {colour: "#5f86f0", width: 9, seed: 301, time: t});
    for (let ring = 1; ring < 9; ring += 1) {
      const far = reach - ring * 150 + Math.sin(t * 3 + ring) * 30;
      if (far < 90) break;
      for (let piece = 0; piece < 4; piece += 1) {
        const from = -0.4 + piece * 0.62 + chanceOf(ring, piece) * 0.3 + t * 0.12;
        pen.line(Array.from({length: 7}, (_, number) => {
          const angle = from + number * 0.055;
          const out = far + Math.sin(number * 1.9 + t * 8) * 13;
          return [spillFrom[0] + Math.cos(angle) * out, spillFrom[1] + Math.sin(angle) * out];
        }), {colour: ring % 3 ? "#4b6ee0" : "#a9c6ff", width: 11 - ring * 0.7});
      }
    }
    // Curls and foam at the front
    for (let number = 0; number < 26; number += 1) {
      const angle = -0.35 + number * 0.092;
      const far = frontAt(angle, reach, t) - 16;
      const [x, y] = [spillFrom[0] + Math.cos(angle) * far, spillFrom[1] + Math.sin(angle) * far];
      pen.line(Array.from({length: 16}, (_, step) => [x + Math.cos(angle + step * 0.48 + t * 4) * (38 - step * 2.1), y + Math.sin(angle + step * 0.48 + t * 4) * (38 - step * 2.1)]), {colour: "#e8f1ff", width: 6});
    }
  }

  // The city that is drawn out of the dark ink, in pens of light
  const towers = Array.from({length: 18}, (_, number) => {
    const side = number % 2 ? 1 : -1;
    const row = Math.floor(number / 2);
    // In a tall frame the street is wide enough that no tower stands before the two
    return {x: width / 2 + side * (width * (isTall ? 0.42 : 0.27) + (row % 3) * width * 0.055), y: height * (0.14 + row * 0.092), wide: 1.7 + chanceOf(number, 61) * 0.9, tall: 2.6 + chanceOf(number, 62) * 3.4,
            colour: NEON[number % NEON.length], born: row * 0.018 + chanceOf(number, 63) * 0.04};
  });
  const cityStandees = towers.map(() => buildStandee(groups.spill, {pixels: [240, 640], size: [1, 1], foot: 0.985, rimWide: 4}));

  function paintTower(standee, tower, number, t) {
    standee.paint((context, [wide, tall]) => {
      const pen = buildPen(context, {style: "gel", colour: tower.colour, width: 8, seed: 400 + number, time: t});
      const top = 60 + (number % 3) * 34;
      const roof = number % 4 === 0 ? [[22, top + 40], [wide / 2, top - 30], [wide - 22, top + 40]] : number % 4 === 1 ? [[22, top], [wide * 0.4, top], [wide * 0.4, top - 36], [wide - 22, top - 36]] : [[22, top], [wide - 22, top]];
      const outline = [[18, tall - 14], ...roof, [wide - 18, tall - 14]];
      pen.fill(outline, "#1d1f52", {sharp: true, shift: 0});
      pen.line(outline, {sharp: true});
      const lit = Math.floor(story.beatAt(t));
      for (let row = 0; row < 8; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          const [x, y] = [48 + column * 58, top + 64 + row * 58];
          if (y > tall - 70) continue;
          const on = chanceOf(number * 31 + row * 5 + column, lit % 7) > 0.45;
          if (number % 3 === 2) pen.line(round(x + 14, y + 14, 15, 15, {seed: row * 3 + column, count: 8}), {width: 4, colour: on ? NEON[(number + row) % 6] : "#4a4c8a"});
          else pen.line([[x, y], [x + 30, y + 1], [x + 29, y + 28], [x, y + 27], [x, y]], {sharp: true, width: 4, colour: on ? NEON[(number + column + 3) % 6] : "#4a4c8a"});
        }
      }
    }, "#2b2d6e");
  }

  function drawCity(context, u, t) {
    const grow = smooth(0.54, 0.74, u);
    context.fillStyle = "#171b50";
    context.fillRect(0, 0, width, height);
    const pen = buildPen(context, {style: "gel", colour: "#6ff7ff", width: 8, seed: 501, time: t});
    const road = width * (isTall ? 0.2 : 0.16);
    for (const side of [-1, 1]) pen.line([[width / 2 + side * road, height + 20], [width / 2 + side * road * 0.9, height * 0.5], [width / 2 + side * road, -20]], {drawn: grow * 1.6, colour: "#ff5fd0"});
    for (let number = 0; number < 14; number += 1) {
      const y = height - ((number * 100 + t * 260) % (height + 80));
      pen.line([[width / 2, y], [width / 2 + 3, y + 46]], {colour: "#ffe14d", drawn: grow * 2 - number * 0.06, width: 9});
    }
    // Blocks of houses, streets and lit windows seen from above, out to the edges
    for (let number = 0; number < 70; number += 1) {
      const x = 40 + chanceOf(number, 71) * (width - 190);
      if (Math.abs(x + 60 - width / 2) < road + 90) continue;
      const y = 20 + chanceOf(number, 72) * (height - 130);
      const [bw, bh] = [60 + chanceOf(number, 73) * 90, 46 + chanceOf(number, 74) * 70];
      const colour = NEON[number % 6];
      const own = grow * 1.8 - chanceOf(number, 75) * 0.8;
      pen.line([[x, y], [x + bw, y + 3], [x + bw - 2, y + bh], [x + 2, y + bh - 3], [x, y]], {sharp: true, drawn: own, colour, width: 5});
      if (own > 0.7) for (let lamp = 0; lamp < 3; lamp += 1) pen.line([[x + 14 + lamp * bw * 0.26, y + bh * 0.4], [x + 24 + lamp * bw * 0.26, y + bh * 0.4 + 2]], {colour: NEON[(number + lamp + 2) % 6], width: 7});
    }
    const moon = round(width * 0.82, height * 0.12, 90, 90, {seed: 4, count: 16});
    pen.line(moon, {colour: "#ffe14d", drawn: grow * 1.4 - 0.3, width: 9});
    const beat = story.beatAt(t);
    for (let number = 0; number < 14; number += 1) {
      const share = (beat * 0.25 + number / 14) % 1;
      if (grow > 0.5) drawNote(pen, 80 + chanceOf(number, 81) * (width - 160), height * (0.9 - share * 0.85), 1.1, NEON[number % 6], 0.3);
    }
  }

  function spillFrame(event, t, u) {
    const reach = floodRadius(u);
    const tipped = smooth(0.02, 0.12, u);
    const city = u >= 0.55;
    glass.visible = !city;
    glass.position.copy(world(spillFrom[0] - 60, spillFrom[1] - 60, 0.55 * tipped));
    glass.rotation.set(0, degrees(-45), -tipped * 1.9 + Math.sin(t * 26) * 0.05 * (1 - tipped) * smooth(0, 0.03, u), "YXZ");
    glassInk.scale.y = 1 - tipped * 0.8;
    glassInk.position.y = 0.73 - tipped * 0.5;
    wave.visible = !city && u > 0.1;
    const rise = smooth(0.1, 0.18, u) * (1 - smooth(0.46, 0.55, u));
    for (let a = 0; a < ARC; a += 1) {
      const angle = -0.6 + (a / (ARC - 1)) * 2.8;
      const far = frontAt(angle, reach, t);
      const [x, y] = [spillFrom[0] + Math.cos(angle) * far, spillFrom[1] + Math.sin(angle) * far];
      const inside = smooth(-90, 60, Math.min(x, width - x, y, height - y));
      const tall = (1.15 + 0.5 * Math.sin(angle * 9 - t * 6) + 0.3 * Math.sin(angle * 17 + t * 9)) * rise * inside * (1 + song.at(t).kick * 0.3);
      CURL.forEach(([out, up], c) => {
        const at = world(x + Math.cos(angle) * out * 90 * inside, y + Math.sin(angle) * out * 90 * inside, up * tall * 1.5 + 0.02);
        at.toArray(wavePlaces, (a * CURL.length + c) * 3);
      });
    }
    waveGeometry.attributes.position.needsUpdate = true;
    drops.forEach((drop, number) => {
      const life = (t * (0.9 + chanceOf(number, 5)) + chanceOf(number, 6)) % 1;
      const angle = -0.3 + chanceOf(number, 7) * 2.2;
      const far = reach + life * 190 - 40;
      const [x, y] = [spillFrom[0] + Math.cos(angle) * far, spillFrom[1] + Math.sin(angle) * far];
      drop.visible = !city && u > 0.12 && x > 0 && x < width && y > 0 && y < height;
      drop.position.copy(world(x, y, Math.sin(life * Math.PI) * (1 + chanceOf(number, 8) * 1.8) + 0.05));
    });

    // The two surf on the front, then dive, then dance in the street of light
    const heading = Math.atan2(height * 0.66 - spillFrom[1], width * 0.56 - spillFrom[0]);
    const ride = Math.min(reach, Math.hypot(width * 0.56 - spillFrom[0], height * 0.66 - spillFrom[1])) + 70;
    const surf = [spillFrom[0] + Math.cos(heading) * ride, spillFrom[1] + Math.sin(heading) * ride];
    const dive = smooth(0.49, 0.55, u);
    const caught = smooth(0.13, 0.3, u);
    const go = smooth(0.56, 0.86, u);
    const beat = story.beatAt(t);
    const move = city ? (Math.floor(beat / 4) % 2 ? MOVE.kick : MOVE.cartwheel) : u < 0.2 ? MOVE.point : MOVE.slide;
    ["he", "she"].forEach((who, place) => {
      const standee = standing[place];
      standee.group.visible = true;
      const side = place ? 1 : -1;
      const home = [width * 0.5 + side * (isTall ? 210 : 280), story.ground];
      let at = [mix(home[0], surf[0] + side * (isTall ? 150 : 210), caught), mix(home[1], surf[1] - side * 70, caught)];
      let up = caught * (1.3 + Math.sin(t * 7 + place * 2) * 0.3) - dive * 2.6 + Math.sin(dive * Math.PI) * 3.6;
      if (city) {
        at = [width / 2 + side * width * (isTall ? 0.15 : 0.11), mix(height * 0.56, height * 0.08, go)];
        up = 0.05 + Math.sin((beat % 1) * Math.PI) * 0.5;
      }
      paintLead(standee, {who, pose: readPose(beat + place * 0.5, move)}, place, city ? "black" : story.sectionAt(event.from).theme, t);
      standee.group.position.copy(world(at[0], at[1], up));
      standee.group.rotation.set(-0.22, 0, city ? 0 : side * 0.1 + Math.sin(t * 6 + place) * 0.12 - dive * side * 2.6);
      standee.group.scale.setScalar(city ? 0.72 : 0.9);
    });

    towers.forEach((tower, number) => {
      const up = smooth(0.58 + tower.born, 0.68 + tower.born, u);
      const standee = cityStandees[number];
      standee.group.visible = up > 0.01;
      if (up <= 0.01) return;
      paintTower(standee, tower, number, t);
      const hop = 1 + Math.exp(-(beat % 1) * 6) * 0.07 * (number % 2 === Math.floor(beat) % 2);
      standee.group.position.copy(world(tower.x, tower.y, 0.02));
      standee.group.scale.set(tower.wide, tower.tall * 1.4 * up * hop, 1);
      standee.group.rotation.set(0, 0, 0);
    });

    const at = (x, y, up = 0) => world(x, y, up).toArray();
    const lead = [surf[0], surf[1]];
    if (u < 0.13) fly(at(width * 0.24, height * 0.66, 4.2), at(width * 0.16, height * 0.2, 0.9), 1.3);
    else if (u < 0.29) aim({x: width / 2, y: height / 2, wide: width * (isTall ? 1.12 : 1.06), tall: height, high: 66, turn: mix(-0.25, 0.05, smooth(0.13, 0.29, u))});
    else if (u < 0.46) aim({x: lead[0], y: lead[1] - 60, wide: isTall ? 760 : 1150, high: 17 + (u - 0.29) * 30, turn: degrees(36), up: 1.6});
    else if (u < 0.55) aim({x: lead[0], y: lead[1], wide: isTall ? 900 : 1300, high: 52, turn: mix(0.3, -0.2, smooth(0.46, 0.55, u)), up: 0.6});
    else if (u < 0.85) {
      fly(at(width / 2 + Math.sin(go * 4) * 140, mix(height * 1.34, height * 0.84, go), mix(8.2, 5.4, go)), at(width / 2, mix(height * 0.5, height * 0.02, go), 0.9), 1.12);
    } else aim({x: width / 2, y: height * 0.48, wide: width * (isTall ? 1.35 : 1.2), tall: height * 1.2, high: mix(34, 52, smooth(0.85, 1, u)), turn: mix(-0.4, 0.3, smooth(0.85, 1, u)), up: 1});

    const theme = story.sectionAt(event.from).theme;
    return {
      page(context) {
        if (city) return drawCity(context, u, t);
        const flee = (slot) => {
          const [dx, dy] = [slot.x - spillFrom[0], slot.y - spillFrom[1]];
          const far = Math.hypot(dx, dy);
          const front = reach + 50 + (slot.place % 7) * 34;
          if (far > front + 180) return {};
          const push = far > front ? far + (front + 180 - far) * 0.5 : front;
          const [x, y] = [spillFrom[0] + (dx / far) * push, spillFrom[1] + (dy / far) * push];
          if (x > width - 30 || y > height - 20) return null;
          return {x, y: y - Math.abs(Math.sin(t * 14 + slot.place)) * 22, lean: 0.3 * Math.sign(dx)};
        };
        story.drawPage(context, t, {theme, hide: {leads: true, rope: u > 0.2, notes: true}, mapCrowd: flee});
        if (u > 0.08) drawInk(context, u, t);
      },
    };
  }

  // ---------------------------------------------------------------- 2. The drawings leave the page
  const stickerDict = new Map();
  const stickerMaterial = (number, variant) => {
    const key = number * 8 + variant;
    if (!stickerDict.has(key)) {
      const canvas = story.spriteOf(number, "school", variant % 2, variant % 4 < 2 ? 0 : 2);
      stickerDict.set(key, new THREE.MeshBasicMaterial({map: textureOf(canvas), transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, toneMapped: false}));
    }
    return stickerDict.get(key);
  };
  const stickerShape = new THREE.PlaneGeometry(story.SPRITE.width / 100, story.SPRITE.height / 100);
  stickerShape.translate(0, (story.SPRITE.y - story.SPRITE.height / 2) / 100, 0);
  const stickers = [];
  const addSticker = (position, rotation, scale, born) => {
    const number = (stickers.length * 29) % 48;
    const mesh = new THREE.Mesh(stickerShape, stickerMaterial(number, 0));
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.visible = false;
    groups.escape.add(mesh);
    stickers.push({mesh, number, scale: scale * 1.25, born, phase: chanceOf(stickers.length, 91)});
  };

  // The room: a wall behind with an arched window, a wall at the left
  const backZ = -h / 2 - 4.6;
  const leftX = -w / 2 - 7;
  const wallPaint = (colour) => new THREE.MeshBasicMaterial({color: colour, toneMapped: false});
  const plane = (wide, tall, material, x, y, z, turn = 0) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    groups.escape.add(mesh);
    return mesh;
  };
  plane(60, 30, wallPaint("#f1dfbd"), 0, 14.3, backZ);
  plane(44, 30, wallPaint("#e8d2ac"), leftX, 14.3, backZ + 22, Math.PI / 2);
  plane(60, 0.7, wallPaint("#b9895c"), 0, -0.3, backZ + 0.03);
  const view = buildCanvas(512, 640);
  {
    const context = view.getContext("2d");
    const sky = context.createLinearGradient(0, 0, 0, 640);
    sky.addColorStop(0, "#5aa9ee");
    sky.addColorStop(1, "#cdeeff");
    context.fillStyle = sky;
    context.beginPath();
    context.moveTo(0, 640);
    context.lineTo(0, 256);
    context.arc(256, 256, 256, Math.PI, 0);
    context.lineTo(512, 640);
    context.fill();
    const pen = buildPen(context, {colour: "#1d2f9e", width: 9, seed: 601});
    const hill = [[0, 520], [110, 430], [230, 500], [350, 400], [512, 500], [512, 640], [0, 640]];
    pen.fill(hill, "#7cc45c", {shift: 0});
    pen.line(hill.slice(0, 5));
    pen.fill(round(360, 160, 60, 60, {seed: 3}), "#ffd23f");
    pen.line(round(360, 160, 60, 60, {seed: 3}));
    for (const [x, y] of [[130, 210], [190, 330]]) pen.line([[x - 60, y], [x - 40, y - 34], [x - 4, y - 44], [x + 26, y - 24], [x + 56, y - 26], [x + 70, y], [x - 60, y]], {colour: "#ffffff", width: 14});
    pen.line([[8, 638], [8, 256], [50, 120], [140, 36], [256, 8], [372, 36], [462, 120], [504, 256], [504, 638], [8, 638]], {colour: "#8a5a32", width: 26});
    for (const x of [172, 340]) pen.line([[x, 26], [x + 4, 320], [x, 636]], {colour: "#8a5a32", width: 16});
  }
  const windowAt = [w * 0.18, 6.2];
  plane(7, 8.75, new THREE.MeshBasicMaterial({map: textureOf(view), alphaTest: 0.5, toneMapped: false}), windowAt[0], windowAt[1], backZ + 0.05);

  // On the desk, outward from the book
  for (let row = 0; row < 15; row += 1) {
    for (let column = 0; column < 19; column += 1) {
      const x = -15.3 + column * 1.75 + (chanceOf(column, row) - 0.5) * 0.9;
      const z = backZ + 1.8 + row * 1.55 + (chanceOf(row, column) - 0.5) * 0.6;
      if (Math.abs(x) < w / 2 + 0.7 && Math.abs(z) < h / 2 + 0.6) continue;
      if (x < leftX + 0.8) continue;
      const far = Math.max(Math.abs(x) - w / 2, Math.abs(z) - h / 2);
      addSticker([x, -0.58, z], [-Math.PI / 2 + 0.02, 0, (chanceOf(column * 3, row) - 0.5) * 0.7], 0.55 + chanceOf(row * 7, column) * 0.3, 0.04 + clamp(far / 11) * 0.3);
    }
  }
  // Up the wall and along the left one, and over the glass of the window
  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < 20; column += 1) {
      const x = leftX + 1.3 + column * 1.55 + (chanceOf(column, row + 30) - 0.5) * 0.7 + (row % 2) * 0.7;
      const y = -0.3 + row * 1.9 + (chanceOf(row, column + 30) - 0.5) * 0.5;
      if (Math.abs(x - windowAt[0]) < 4.3 && y > 0.6 && y < 10.8) continue;
      addSticker([x, y, backZ + 0.08], [0, 0, (chanceOf(column * 5, row) - 0.5) * 0.6], 0.6 + chanceOf(row, column * 7) * 0.32, 0.36 + row * 0.055 + chanceOf(column, row) * 0.05);
    }
  }
  for (let row = 0; row < 6; row += 1) {
    for (let column = 0; column < 11; column += 1) {
      const z = backZ + 1.4 + column * 1.8 + (row % 2) * 0.8;
      addSticker([leftX + 0.08, -0.3 + row * 2, z], [0, Math.PI / 2, (chanceOf(column, row + 50) - 0.5) * 0.6], 0.65 + chanceOf(row, column + 50) * 0.3, 0.38 + row * 0.05 + column * 0.008);
    }
  }
  for (let number = 0; number < 12; number += 1) {
    const x = windowAt[0] - 2.4 + (number % 4) * 1.6;
    const y = windowAt[1] - 3.9 + Math.floor(number / 4) * 2.2;
    addSticker([x, y, backZ + 0.12], [0, 0, (chanceOf(number, 95) - 0.5) * 0.5], 0.6, 0.66 + chanceOf(number, 96) * 0.14);
  }
  // Round the lamp's shade and foot
  const lampFoot = [-w / 2 - 2.6, -h / 2 - 0.6];
  for (let number = 0; number < 16; number += 1) {
    const angle = (number / 16) * Math.PI * 2;
    const [ring, y] = number % 2 ? [1.22, 4.55] : [0.85, 5.3];
    addSticker([lampFoot[0] + 1.9 + Math.sin(angle) * ring, y - 0.2, lampFoot[1] + Math.cos(angle) * ring], [-0.4, angle, 0], 0.3, 0.42 + number * 0.008);
  }

  // The running ink lines that carry them there
  const trails = Array.from({length: 18}, (_, number) => {
    const toLeft = number % 4 === 0;
    const start = new THREE.Vector3((chanceOf(number, 101) - 0.5) * w * 0.9, 0.05, -h / 2 + 0.4);
    const end = toLeft ? new THREE.Vector3(leftX + 0.06, 3 + chanceOf(number, 102) * 7, backZ + 2 + chanceOf(number, 103) * 14) : new THREE.Vector3(-13 + chanceOf(number, 102) * 27, 4 + chanceOf(number, 103) * 9, backZ + 0.06);
    const foot = toLeft ? new THREE.Vector3(leftX + 0.3, -0.55, end.z + 1) : new THREE.Vector3(end.x * 0.8, -0.55, backZ + 0.25);
    const points = [start, new THREE.Vector3(start.x * 1.2, -0.55, -h / 2 - 0.5), new THREE.Vector3((start.x + foot.x) / 2 + Math.sin(number * 3) * 2, -0.55, (start.z + foot.z) / 2 + Math.cos(number * 5)), foot];
    for (let step = 1; step <= 5; step += 1) {
      const share = step / 5;
      const swing = Math.sin(share * Math.PI * 3 + number) * 0.9 * (step < 5 ? 1 : 0);
      points.push(new THREE.Vector3(mix(foot.x, end.x, share) + (toLeft ? 0 : swing), mix(foot.y, end.y, share), mix(foot.z, end.z, share) + (toLeft ? swing : 0)));
    }
    const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 140, 0.07, 5);
    const mesh = new THREE.Mesh(geometry, wallPaint(["#1d2f9e", "#e03a5a", "#1f9e74", "#e08a1c"][number % 4]));
    groups.escape.add(mesh);
    return {mesh, count: geometry.index.count, born: 0.06 + chanceOf(number, 104) * 0.2};
  });

  function escapeFrame(event, t, u) {
    const beat = story.beatAt(t);
    const boil = Math.floor(t * 8) % 2;
    for (const sticker of stickers) {
      const age = (u - sticker.born) * (event.to - event.from);
      sticker.mesh.visible = age > 0;
      if (age <= 0) continue;
      const share = (beat + sticker.phase) % 1;
      const pop = Math.min(1, age * 4) * (1 + Math.max(0, Math.sin(Math.min(1, age * 3) * Math.PI)) * 0.35);
      sticker.mesh.material = stickerMaterial(sticker.number, boil + (share < 0.5 ? 0 : 2));
      sticker.mesh.scale.set(sticker.scale * pop * (1 + Math.exp(-share * 7) * 0.14), sticker.scale * pop * (1 - Math.exp(-share * 7) * 0.14 + Math.sin(share * Math.PI) * 0.1), 1);
    }
    for (const trail of trails) trail.mesh.geometry.setDrawRange(0, Math.floor((trail.count / 3) * smooth(trail.born, trail.born + 0.45, u)) * 3);

    // The two go along: over the edge, over the desk, up the wall to the window
    // In a tall frame they keep to the right of the lamp, which would hide him
    const places = [[0, [-2.4, 0.05, 1.6], 0], [0.16, [-3, 0.05, h / 2 - 0.5], 0], [0.3, [-4, -0.55, h / 2 + 2], 0], [0.46, [isTall ? -2.2 : leftX + 7, -0.55, -2.5], 0], [0.62, [isTall ? -1.8 : -7, 0.2, backZ + 0.5], 0],
                    [0.8, [windowAt[0] - (isTall ? 3.4 : 5.6), 3.2, backZ + 0.3], 0], [1, [windowAt[0] - 1.6, 2.6, backZ + 0.4], 0]];
    const after = Math.max(1, places.findIndex((key) => key[0] >= u));
    const [one, two] = [places[after - 1], places[after]];
    const share = smooth(one[0], two[0], u);
    const atWall = smooth(0.46, 0.62, u);                            // there they stand upright and turn less
    ["he", "she"].forEach((who, place) => {
      const standee = standing[place];
      standee.group.visible = true;
      const move = [MOVE.jump, MOVE.kick, MOVE.spin, MOVE.mill][Math.floor(beat / 4) % 4];
      paintLead(standee, {who, pose: readPose(beat + place * 0.5, move)}, place, "school", t);
      standee.group.position.set(mix(one[1][0], two[1][0], share) + place * 3.6, mix(one[1][1], two[1][1], share) + Math.sin((beat % 1) * Math.PI) * 0.6, mix(one[1][2], two[1][2], share) + place * 0.3);
      standee.group.rotation.set(mix(-0.18, 0, atWall), 0, Math.sin(beat * Math.PI + place) * 0.08);
      standee.group.scale.setScalar(0.85);
    });

    if (u < 0.2) {
      const go = u / 0.2;
      fly([mix(-8, 1, go), 4.6, h / 2 + 12], [mix(-3, 0, go), 1.4, h / 2 - 1], 1.25);
    } else if (u < 0.4) {
      const go = smooth(0.2, 0.4, u);
      fly([mix(4, -2, go), mix(19, 23, go), mix(12, 9, go)], [mix(-1, 0, go), 0, -0.5], 1.25);
    } else if (u < 0.55) {
      const go = smooth(0.4, 0.55, u);
      fly([mix(-2.5, -4, go), mix(2.5, 7, go), mix(3.5, 1.5, go)], [lampFoot[0] + 1.2, mix(2, 4.8, go), lampFoot[1]], 1.3);
    } else {
      const [eye, look] = between([[0.55, [9, 6, 17], [-2, 3.5, -5]], [0.8, [-4, 9, 21], [0, 4.5, backZ]], [1, [windowAt[0], windowAt[1] - 1, backZ + 13], [windowAt[0], windowAt[1] - 0.8, backZ]]], u);
      fly(eye, look, 1.35);
    }
    // The cut-outs turn their faces to whoever looks
    for (const {group} of standing) {
      group.rotation.y = Math.atan2(camera.position.x - group.position.x, camera.position.z - group.position.z) * mix(0.8, 0.3, atWall);
      // A cut-out that leans or turns beside the wall sinks into it and loses its head there: every corner stays in front of the wall, of
      // the friends stuck on it and of the ink lines running up it
      group.updateMatrixWorld();
      const paper = group.children[0].geometry.attributes.position;
      const deepest = Math.min(...Array.from({length: paper.count}, (_, corner) => new THREE.Vector3().fromBufferAttribute(paper, corner).applyMatrix4(group.matrixWorld).z));
      group.position.z += Math.max(0, backZ + 0.45 - deepest);
    }

    return {
      page(context) {
        story.drawPage(context, t, {theme: "school", hide: {leads: true, notes: true}});
      },
    };
  }

  // ---------------------------------------------------------------- 3. The flipbook
  const WORLDS = 14;
  // Only the light papers: one page after another stays as bright, so nothing flickers
  const FLIP_THEMES = ["school", "map", "music", "napkin", "water"];
  const worldDict = new Map();

  // A place drawn on a page: the ground, what stands there and what is in its sky
  function worldOf(kind) {
    const found = worldDict.get(kind);
    if (found) return found;
    const theme = FLIP_THEMES[kind % FLIP_THEMES.length];
    const look = THEMES[theme];
    const canvas = buildCanvas(width, height);
    const context = canvas.getContext("2d");
    context.drawImage(story.paperOf(theme), 0, 0, width, height);
    const pen = buildPen(context, {style: look.pen, colour: look.ink, width: 9, seed: 700 + kind});
    const colour = (place) => look.colours[(place + kind) % 6];
    const shape = (points, place, sharp = false) => {
      pen.fill(points, colour(place), {sharp});
      pen.line([...points, points[0]], {sharp});
    };
    const blob = (x, y, rx, ry, place, seed = 1) => shape(round(x, y, rx, ry, {seed: seed + kind}), place);
    const floor = height * 0.74;
    const W = width;
    const H = height;
    const many = (count, make) => Array.from({length: count}, (_, number) => make(number, (number + 0.5) / count));
    pen.line([[-20, floor + 14], [W * 0.3, floor - 6], [W * 0.62, floor + 10], [W + 20, floor - 4]], {width: 10});
    const sort = kind % WORLDS;
    if (sort === 0) {                                  // the sea
      blob(W * 0.8, H * 0.18, 100, 100, 4);
      many(14, (number) => pen.line([[W * 0.8 + Math.cos(number * 0.45) * 130, H * 0.18 + Math.sin(number * 0.45) * 130], [W * 0.8 + Math.cos(number * 0.45) * 180, H * 0.18 + Math.sin(number * 0.45) * 180]]));
      many(5, (row) => pen.line(many(17, (number) => [(number * W) / 16, floor + 50 + row * 55 + (number % 2) * 30]), {colour: colour(1)}));
      shape([[W * 0.12, H * 0.42], [W * 0.34, H * 0.42], [W * 0.29, H * 0.5], [W * 0.17, H * 0.5]], 0, true);
      shape([[W * 0.23, H * 0.4], [W * 0.23, H * 0.18], [W * 0.34, H * 0.39]], 2, true);
    } else if (sort === 1) {                           // mountains
      many(5, (number, at) => {
        const top = H * (0.2 + chanceOf(number, kind) * 0.2);
        shape([[at * W - 260, floor], [at * W, top], [at * W + 260, floor]], number, true);
        pen.line([[at * W - 70, top + 90], [at * W - 30, top + 60], [at * W, top + 100], [at * W + 34, top + 58], [at * W + 74, top + 94]]);
      });
    } else if (sort === 2) {                           // a town
      many(9, (number, at) => {
        const top = H * (0.22 + chanceOf(number, kind) * 0.28);
        shape([[at * W - 70, floor], [at * W - 70, top], [at * W + 70, top], [at * W + 70, floor]], number, true);
        many(12, (pane) => pen.line(round(at * W - 30 + (pane % 2) * 60, top + 40 + Math.floor(pane / 2) * 60, 16, 18, {seed: pane, count: 7}), {width: 5}));
      });
    } else if (sort === 3) {                           // space
      many(3, (number) => {
        const [x, y] = [W * (0.18 + number * 0.32), H * (0.2 + (number % 2) * 0.14)];
        blob(x, y, 90 - number * 14, 90 - number * 14, number, number);
        pen.line(round(x, y, 170 - number * 20, 34, {seed: number, tilt: -0.3, count: 18}), {colour: colour(number + 3) });
      });
      many(50, (number) => pen.dot(chanceOf(number, 3) * W, chanceOf(number, 4) * floor, 5 + chanceOf(number, 5) * 6, colour(number)));
    } else if (sort === 4) {                           // a forest
      many(11, (number, at) => {
        const top = H * (0.28 + chanceOf(number, kind) * 0.22);
        pen.line([[at * W, floor], [at * W + 6, top + 60]], {width: 16});
        blob(at * W + 4, top, 76, 110, number % 2 ? 3 : 1, number);
      });
    } else if (sort === 5) {                           // a desert
      blob(W * 0.2, H * 0.2, 120, 120, 4);
      many(4, (number, at) => {
        const x = at * W + 60;
        pen.line([[x, floor], [x, floor - 240]], {width: 40, colour: colour(3)});
        pen.line([[x, floor - 120], [x - 70, floor - 140], [x - 70, floor - 220]], {width: 26, colour: colour(3)});
        pen.line([[x, floor - 170], [x + 66, floor - 180], [x + 64, floor - 260]], {width: 26, colour: colour(3)});
      });
      pen.line([[0, floor - 90], [W * 0.25, floor - 190], [W * 0.5, floor - 70], [W * 0.75, floor - 210], [W, floor - 80]], {colour: colour(0)});
    } else if (sort === 6) {                           // sweets
      many(6, (number, at) => {
        const y = H * (0.25 + (number % 3) * 0.08);
        pen.line([[at * W, floor], [at * W, y + 80]], {width: 14});
        blob(at * W, y, 90, 90, number, number);
        pen.line(many(40, (step) => [at * W + Math.cos(step * 0.5) * step * 2, y + Math.sin(step * 0.5) * step * 2]), {colour: colour(number + 2)});
      });
    } else if (sort === 7) {                           // under the water
      many(9, (number) => {
        const [x, y] = [chanceOf(number, 7) * W, H * 0.12 + chanceOf(number, 8) * H * 0.45];
        const way = number % 2 ? 1 : -1;
        blob(x, y, 66, 40, number, number);
        shape([[x - way * 62, y], [x - way * 112, y - 34], [x - way * 112, y + 34]], number, true);
        pen.dot(x + way * 30, y - 8, 9);
        pen.line(round(x + way * 100, y - 46, 14, 14, { seed: number }), {width: 5});
      });
      many(9, (number, at) => pen.line(many(8, (step) => [at * W + Math.sin(step * 1.4 + number) * 26, H - step * 46]), {colour: colour(3), width: 14}));
    } else if (sort === 8) {                           // snow
      many(110, (number) => pen.dot(chanceOf(number, 9) * W, chanceOf(number, 10) * H, 5 + chanceOf(number, 11) * 9, colour(1)));
      for (const x of [W * 0.14, W * 0.86]) {
        blob(x, floor - 90, 110, 100, 5, 1);
        blob(x, floor - 240, 76, 70, 5, 2);
        pen.dot(x - 24, floor - 250, 10);
        pen.dot(x + 24, floor - 250, 10);
        shape([[x, floor - 232], [x + 80, floor - 218], [x, floor - 208]], 0, true);
        shape([[x - 50, floor - 300], [x + 50, floor - 300], [x + 36, floor - 390], [x - 36, floor - 390]], 2, true);
      }
    } else if (sort === 9) {                           // a circus tent
      shape([[W * 0.1, H * 0.36], [W * 0.5, H * 0.08], [W * 0.9, H * 0.36]], 0, true);
      many(9, (number, at) => shape([[W * (0.1 + (at - 0.056) * 0.8), H * 0.36], [W * (0.1 + (at + 0.056) * 0.8), H * 0.36], [W * (0.1 + at * 0.8), H * 0.42]], number % 2 ? 4 : 1, true));
      for (const x of [W * 0.13, W * 0.87]) pen.line([[x, H * 0.36], [x, floor]], {width: 16});
      pen.line([[W * 0.5, H * 0.08], [W * 0.5, H * 0.02], [W * 0.57, H * 0.04], [W * 0.5, H * 0.06]], {colour: colour(2)});
    } else if (sort === 10) {                          // balloons
      many(10, (number, at) => {
        const y = H * (0.12 + chanceOf(number, 12) * 0.3);
        pen.line([[at * W, y + 90], [at * W - 20, y + 180], [at * W + 10, y + 270]], {width: 5});
        blob(at * W, y, 70, 92, number, number);
      });
    } else if (sort === 11) {                          // a meadow
      many(16, (number, at) => {
        const y = floor - 40 - chanceOf(number, 13) * 200;
        pen.line([[at * W, floor], [at * W + 14, (floor + y) / 2], [at * W, y]], {colour: colour(3)});
        many(6, (petal) => blob(at * W + Math.cos(petal) * 34, y + Math.sin(petal) * 34, 22, 22, number % 3, petal));
        blob(at * W, y, 20, 20, 4, number);
      });
    } else if (sort === 12) {                          // music in the air
      many(5, (row) => pen.line(many(13, (number) => [(number * W) / 12, H * 0.14 + row * 36 + Math.sin(number * 0.7) * 60]), {width: 5}));
      many(11, (number, at) => drawNote(pen, at * W, H * 0.2 + Math.sin(at * 8) * 70 + chanceOf(number, 14) * 120, 2.2, colour(number)));
    } else {                                           // a fair wheel of seats and lamps
      pen.line(round(W * 0.5, H * 0.38, 330, 330, {count: 30, lumps: 0.01}));
      many(10, (number) => {
        const angle = (number / 10) * Math.PI * 2;
        const [x, y] = [W * 0.5 + Math.cos(angle) * 330, H * 0.38 + Math.sin(angle) * 330];
        pen.line([[W * 0.5, H * 0.38], [x, y]], {width: 6});
        blob(x, y + 30, 46, 34, number, number);
      });
      pen.line([[W * 0.34, floor], [W * 0.5, H * 0.38], [W * 0.66, floor]], {width: 14});
    }
    worldDict.set(kind, canvas);
    return canvas;
  }

  // The two on a world's page
  function drawPair(context, kind, beat, t, x = width / 2) {
    const look = THEMES[FLIP_THEMES[kind % FLIP_THEMES.length]];
    const move = [MOVE.jump, MOVE.kick, MOVE.spin, MOVE.clap, MOVE.mill, MOVE.cartwheel, MOVE.slide][kind % 7];
    ["he", "she"].forEach((who, place) => {
      const pen = buildPen(context, {style: look.pen, colour: look.ink, width: 7, seed: 51 + place * 10, time: t});
      drawLead(pen, who, readPose(beat + place * 0.5, move), {x: x + (place ? 1 : -1) * (isTall ? 240 : 320), y: height * 0.74, size: size * 1.12, look: {ink: pen.colour, ...look.figure}});
    });
  }

  // The leaf that is in the air over the page
  const leafGeometry = new THREE.PlaneGeometry(1, 1, 24, 1);
  const leafTexture = textureOf(buildCanvas(width / 2, height / 2));
  const leaf = new THREE.Mesh(leafGeometry, new THREE.MeshBasicMaterial({map: leafTexture, side: THREE.DoubleSide, toneMapped: false}));
  leaf.frustumCulled = false;
  leaf.castShadow = false;
  groups.flipbook.add(leaf);
  function bendLeaf(share) {
    const spot = leafGeometry.attributes.position;
    const uv = leafGeometry.attributes.uv;
    const long = isTall ? h : w;
    for (let number = 0; number < spot.count; number += 1) {
      const u = (number % 25) / 24;
      const side = number < 25 ? 0 : 1;
      let [at, up] = [0, 0.03];
      for (let step = 0; step < Math.round(u * 24); step += 1) {
        const angle = clamp(share * Math.PI * 1.3 - (1 - step / 24) * 1.0 * (1 - share), 0, Math.PI);
        at += (Math.cos(angle) * long) / 24;
        up += (Math.sin(angle) * long) / 24;
      }
      if (isTall) {
        spot.setXYZ(number, (side - 0.5) * w, up, -h / 2 + at);
        uv.setXY(number, side, 1 - u);
      } else {
        spot.setXYZ(number, -w / 2 + at, up, (side - 0.5) * h);
        uv.setXY(number, u, 1 - side);
      }
    }
    spot.needsUpdate = uv.needsUpdate = true;
  }

  // Fourteen pages that stand in a ring, each with its own place and its own step
  const RADIUS = 11;
  const ring = new THREE.Group();
  groups.flipbook.add(ring);
  const leafShape = new THREE.PlaneGeometry(4.6, 6.4);
  let cards = null;
  function buildCards() {
    cards = Array.from({length: WORLDS}, (_, kind) => {
      const canvas = buildCanvas(690, 960);
      const context = canvas.getContext("2d");
      const look = THEMES[FLIP_THEMES[kind % FLIP_THEMES.length]];
      const cut = height * (690 / 960);
      context.scale(960 / height, 960 / height);
      context.drawImage(worldOf(kind), (width - cut) / 2, 0, cut, height, 0, 0, cut, height);
      const move = [MOVE.jump, MOVE.kick, MOVE.point, MOVE.clap, MOVE.mill, MOVE.cartwheel, MOVE.toe][kind % 7];
      const pen = buildPen(context, {style: look.pen, colour: look.ink, width: 8, seed: 61 + kind, time: kind / 8});
      drawLead(pen, kind % 2 ? "she" : "he", readPose(kind + 0.7, move), {x: cut / 2, y: height * 0.8, size: size * (isTall ? 1.15 : 1.2), look: {ink: pen.colour, ...look.figure}});
      const card = new THREE.Mesh(leafShape, new THREE.MeshBasicMaterial({map: textureOf(canvas), side: THREE.DoubleSide, toneMapped: false}));
      card.castShadow = true;
      ring.add(card);
      return card;
    });
  }

  function flipFrame(event, t, u) {
    const beat = story.beatAt(t);
    // One page a beat
    const page = Math.floor(beat);
    const share = beat - page;
    const flat = u < 0.55;
    ring.visible = !flat;
    leaf.visible = flat;
    const kind = page % WORLDS;
    const x = width / 2 + Math.sin(beat * Math.PI * 0.5) * (isTall ? 30 : 140);
    if (flat) {
      const before = (kind + WORLDS - 1) % WORLDS;
      const context = leafTexture.image.getContext("2d");
      context.setTransform(0.5, 0, 0, 0.5, 0, 0);
      context.drawImage(worldOf(before), 0, 0);
      drawPair(context, before, beat - 1, t, x);
      lamplight(context, 0);                                          // the leaf in the air is as bright as the page under it
      leafTexture.needsUpdate = true;
      bendLeaf(smooth(0, 0.72, share));
      leaf.visible = share < 0.75;
      standing.forEach((standee) => (standee.group.visible = false));
      const step = Math.floor(u / 0.11);
      const views = [{wide: width * 1.1, high: 66, turn: -0.12}, {wide: width * 0.8, high: 42, turn: 0.3}, {wide: width * 1.45, high: 80, turn: 0.12}, {wide: width * 0.72, high: 30, turn: -0.3}, {wide: width * 1.05, high: 52, turn: 0.2}];
      const view = views[step % views.length];
      aim({x: width / 2, y: height * (view.high < 45 ? 0.56 : 0.5), tall: view.wide > width ? height * 1.05 : 0, ...view, wide: view.wide * (isTall ? 1.02 : 1) * (1 - ((u / 0.11) % 1) * 0.06), up: view.high < 45 ? 1.4 : 0});
      // The two are on the paper here: their boxes, so the camera leaves them whole
      const keep = [-1, 1].flatMap((side) => [-1, 1].flatMap((edge) => [0, 1].map((up) => world(x + side * (isTall ? 240 : 320) + edge * 190 * size * 1.12, height * 0.74 - up * 440 * size * 1.12))));
      return {keep, page(target) {
        target.drawImage(worldOf(kind), 0, 0);
        drawPair(target, kind, beat, t, x);
      }};
    }
    if (!cards) buildCards();
    const go = (u - 0.55) / 0.45;
    const up = smooth(0.66, 0.95, go);
    const born = go * (event.to - event.from);
    const turn = go * 1.7 + Math.floor(beat) * 0.11 + smooth(0.7, 1, beat % 1) * 0.11;
    cards.forEach((card, number) => {
      const angle = (number / WORLDS) * Math.PI * 2 + turn * 0.7;
      const own = clamp(0.45 + born * 2.2 - number * 0.06);
      const hop = Math.sin((beat % 1) * Math.PI) * (number % 2 === Math.floor(beat) % 2 ? 0.55 : 0.1);
      card.visible = own > 0;
      card.position.set(Math.sin(angle) * RADIUS * mix(0.3, 1, own), mix(0.1, 3.4, own) + hop, Math.cos(angle) * RADIUS * mix(0.3, 1, own));
      card.rotation.set(mix(-Math.PI / 2, 0, own), angle + Math.PI, Math.sin(beat * Math.PI + number) * 0.04, "YXZ");
    });
    standing.forEach((standee, place) => {
      standee.group.visible = true;
      const who = place ? "she" : "he";
      paintLead(standee, {who, pose: readPose(beat + place * 0.5, Math.floor(beat / 4) % 2 ? MOVE.spin : MOVE.jump)}, place, "school", t);
      // They stand a little past the middle of the ring, side by side as the camera sees them
      const [aside, ahead, facing] = [(place ? -1 : 1) * (isTall ? 0.9 : 2.1), 4.4 * (1 - up), -turn * 0.5];
      standee.group.position.set(Math.sin(facing) * ahead + Math.cos(facing) * aside, 0.05, Math.cos(facing) * ahead - Math.sin(facing) * aside);
      standee.group.rotation.set(-0.1 - up * 0.7, facing + Math.PI, 0, "YXZ");
      standee.group.scale.setScalar(isTall ? 0.34 : 0.56);
    });
    // Inside the ring looking out and round, then up over it
    const angle = -turn * 0.5;
    const inside = [[-Math.sin(angle) * (isTall ? 7.6 : 5.4), 4.2, -Math.cos(angle) * (isTall ? 7.6 : 5.4)], [Math.sin(angle) * RADIUS, 2.7, Math.cos(angle) * RADIUS]];
    const above = [[Math.sin(angle) * -9, isTall ? 46 : 27, Math.cos(angle) * -16], [0, 0, 0]];
    fly(inside[0].map((value, axis) => mix(value, above[0][axis], up)), inside[1].map((value, axis) => mix(value, above[1][axis], up)), 1);

    // No correction of the camera here: moved back, it would leave the ring through a page
    return {keep: [], page(target) {
      story.drawPage(target, t, {theme: "school", hide: {leads: true, notes: true, rope: true}});
    }};
  }

  const frames = {spill: spillFrame, escape: escapeFrame, flipbook: flipFrame};

  function show(event, t) {
    for (const name of NAMES) groups[name].visible = event?.name === name;
    // A light wall behind the flipbook: a dark one would flash between its bright pages
    scene.background.set(event?.name === "flipbook" ? "#e6c99a" : "#3b2416");
    desk.stand.visible = desk.bulb.visible = !(event?.name === "flipbook");
    for (const standee of standing) standee.group.scale.setScalar(1);
    if (!event) return null;
    return frames[event.name](event, t, clamp((t - event.from) / (event.to - event.from)));
  }

  // The pictures the events need, made and handed to the graphics card ahead of time
  function prepare(renderer) {
    for (let number = 0; number < 48; number += 1) for (let variant = 0; variant < 4; variant += 1) renderer.initTexture(stickerMaterial(number, variant).map);
    if (!cards) buildCards();
    for (let kind = 0; kind < WORLDS; kind += 1) worldOf(kind);
    cards.forEach((card) => renderer.initTexture(card.material.map));
  }

  return {show, prepare};
}
