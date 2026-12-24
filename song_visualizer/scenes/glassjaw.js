// Glass Teeth: out of the broken windows of a flooded glass palace grows a crocodile of coloured glass. It wades through the halls, bites on the
// beat, leaps through the great dome, rolls the hall over with a beam in its jaws, and swallows the eye into a kaleidoscope. Every moment is a
// function of t alone.
import * as THREE from "three";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage, buildSparks} from "../kit/stage.js";
import {LIGHT, buildGlass, buildLead} from "../kit/glassjaw-glass.js";
import {BODY, buildCroc} from "../kit/glassjaw-croc.js";
import {buildHalls, frondGeometries, FLOOR, WALL} from "../kit/glassjaw-hall.js";
import {buildBites, buildKaleidoscope, buildPanes, buildPour, buildStones} from "../kit/glassjaw-events.js";
import {buildBell, buildGoldfish} from "../kit/glassjaw-guests.js";

// the place of each part of the song, in the order of the parts
const PLACE_OF_PART = ["palm", "palm", "palm", "gallery", "mirrors", "mirrors", "dome", "cellar", "cellar", "cellar", "dome", "mirrors", "garden", "garden", "palm"];
const RING = 15;                                                    // the radius of the circle it wades
const UP = new THREE.Vector3(0, 1, 0);
const vector = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildGlassjaw({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 42, glow: 0.3, glowRadius: 0.4, glowFrom: 0.93, background: 0x88bbdd, tallWider: 1.45, contrast: 0.45});
  const {scene, camera, isTall} = stage;
  // the order of the three great events is the seed's first choice, so that nothing made after it can change it
  const names = ["dome", "roll", "kaleido"];
  for (let n = names.length - 1; n > 0; n -= 1) { const k = Math.floor(random() * (n + 1)); [names[n], names[k]] = [names[k], names[n]]; }
  const halls = buildHalls(random);
  const croc = buildCroc(random);
  scene.add(halls.group, croc.group, ...halls.lights, camera);

  // ---------- the times ----------
  const pulse = song.buildPulse(), beats = pulse.map((beat) => beat.t);
  const snap = (t) => beats.reduce((best, beat) => (Math.abs(beat - t) < Math.abs(best - t) ? beat : best), beats[0]);
  const parts = song.parts.map((part, n) => ({from: part.t, to: song.parts[n + 1]?.t ?? song.seconds, level: part.level, place: PLACE_OF_PART[Math.min(n, PLACE_OF_PART.length - 1)]}));
  const partAt = (t) => Math.max(0, parts.findLastIndex((part) => part.from <= t));
  const breath = parts[7], smile = parts[11], ending = parts.at(-1);

  // the three great events: the first two loud spans whole, and the loudest twelve seconds of the long last one
  const spans = song.findExtremeSpans(0.8);
  const eventSpans = spans.slice(0, 2).map((span) => [snap(span.from), Math.min(13, Math.max(9, span.to - span.from))]);
  const last = spans.at(-1);
  let best = null;
  for (let from = last.from + 6; from + 12 < last.to - 5; from += 0.5) {
    let sum = 0;
    for (let k = 0; k < 24; k += 1) sum += song.read(song.intensity, from + k * 0.5) + song.read(song.loudness, from + k * 0.5);
    if (!best || sum > best.sum) best = {from, sum};
  }
  eventSpans.push([snap(best.from), 12]);
  const events = eventSpans.map(([from, long], n) => ({name: names[n], from, long, to: from + long}));
  const eventAt = (t) => events.find((event) => t >= event.from && t < event.to);
  const event = Object.fromEntries(events.map((one) => [one.name, one]));
  const domeLands = event.dome.from + event.dome.long * 0.8;

  // ---------- how it wades ----------
  const STEP = 1 / 30, travel = [0];
  for (let n = 1; n <= Math.ceil(song.seconds * 30) + 60; n += 1) {
    const t = n * STEP;
    let fast = 1 + 3 * song.read(song.intensity, t);
    if (t < parts[1].from) fast = 0.35;
    if (t >= breath.from && t < breath.to) fast = 0.1;
    if (t >= smile.from && t < smile.to) fast = 0.25;
    if (t >= ending.from - 3) fast *= 1 - smooth(ending.from - 3, ending.from, t);
    if (t >= event.roll.from && t < event.roll.to) fast = 0;
    travel.push(travel.at(-1) + fast * STEP);
  }
  const distAt = (t) => {
    const x = clamp(t / STEP, 0, travel.length - 2), n = Math.floor(x);
    return mix(travel[n], travel[n + 1], x - n);
  };
  const sizeAt = (t) => 1 + 0.06 * smooth(parts[4].from, parts[4].from + 1.5, t) + 0.05 * smooth(parts[6].from, parts[6].from + 2, t)
    + 0.22 * smooth(domeLands - 0.6, domeLands + 0.3, t) + 0.05 * smooth(parts[12].from, parts[12].from + 2, t);
  const bornKeys = [[0, 0.034], [4, 0.068], [15, 0.075], [20, 0.15], [parts[3].from, 0.26], [36, 0.41], [44, 0.75], [parts[4].from, 1.05], [parts[5].from, 2]];
  const bornAt = (t) => {
    const n = bornKeys.findIndex((key) => key[0] > t);
    if (n < 0) return 2;
    if (n === 0) return bornKeys[0][1];
    return mix(bornKeys[n - 1][1], bornKeys[n][1], (t - bornKeys[n - 1][0]) / (bornKeys[n][0] - bornKeys[n - 1][0]));
  };

  // ---------- the bites: on a beat, with a ball of glass thrown into its jaws ----------
  const shots = [];
  {
    const marks = new Set([0, song.seconds]);
    for (let n = 0; n < beats.length; n += 8) marks.add(beats[n]);
    const fixed = [...parts.map((part) => part.from), ...events.flatMap((one) => [one.from, one.to])];
    for (const t of fixed) marks.add(t);
    const sorted = [...marks].sort((a, b) => a - b).filter((t, n, all) => fixed.includes(t) || !fixed.some((other) => Math.abs(other - t) < 1.4) || n === 0 || n === all.length - 1);
    for (let n = 0; n < sorted.length - 1; n += 1) if (sorted[n + 1] - sorted[n] > 0.05) shots.push({from: sorted[n], to: sorted[n + 1]});
  }
  const bites = [];
  shots.forEach((shot, n) => {
    const part = parts[partAt(shot.from + 0.01)];
    if (eventAt(shot.from + 0.01) || shot.from < parts[4].from || part === breath || part === smile || shot.from >= ending.from - 4 || part.level < 0.4) return;
    if (shot.to - shot.from < 2.2 || n % 2) return;
    const t = snap(shot.from + Math.min(1.9, (shot.to - shot.from) * 0.65));
    shot.bite = t;
    bites.push({t});
  });
  const biteAt = (t) => bites.find((bite) => t > bite.t - 1.2 && t < bite.t + 0.9);

  // ---------- where the body is ----------
  const leapAt = (t) => clamp((t - event.dome.from - event.dome.long * 0.3) / (event.dome.long * 0.5));
  function spineAt(t) {
    const dist = distAt(t), size = sizeAt(t), long = BODY * size;
    const bite = biteAt(t);
    const lift = bite ? 2.4 * smooth(bite.t - 1.1, bite.t - 0.05, t) * (1 - smooth(bite.t + 0.15, bite.t + 0.85, t)) : 0;
    const leaping = t >= event.dome.from && t < event.dome.to ? leapAt(t) : 0;
    const roll = t >= event.roll.from && t < event.roll.to ? event.roll : null;
    const spin = roll ? rollTurn(t) * 2 : 0;
    const hold = roll ? smooth(roll.from, roll.from + 0.4, t) * (1 - smooth(roll.to - 0.5, roll.to, t)) : 0;
    const sunk = smooth(breath.from, breath.from + 0.8, t) * (1 - smooth(breath.to - 0.5, breath.to, t));
    const settle = smooth(ending.from - 1, ending.from + 2.5, t);
    return (s, into) => {
      const angle = (dist - s * long) / RING;
      const out = RING + Math.sin(s * 9 - dist * 0.8) * 1.5 * Math.max(0, s - 0.22) * size;
      let y = 0.15 * size - s * 0.5;
      const front = Math.max(0, 1 - s / 0.3) ** 2;
      y += (lift + hold * 2.6) * front;
      // while it is only teeth and jaw it is held clear of the dark basin
      y += 1.25 * (1 - smooth(parts[3].from - 3, parts[3].from + 12, t)) * Math.max(0, 1 - s / 0.4);
      // and higher still in the first dark seconds, so that the lower row lies only just in the water
      y += 0.8 * (1 - smooth(parts[1].from - 1.5, parts[1].from + 2, t)) * Math.max(0, 1 - s / 0.3);
      if (leaping > 0 && leaping < 1) y += 14 * Math.sin(Math.PI * clamp((leaping - s * 0.3) / 0.7));
      y -= sunk * (1.32 + 2.2 * smooth(0, 0.14, s)) * size;
      y -= settle * 1.15 * size;
      into.set(Math.sin(angle) * out, y, Math.cos(angle) * out);
      if (!spin) return UP;
      const tangent = vector(Math.cos(angle), 0, -Math.sin(angle)), roller = spin * (1 - s * 0.3);
      return vector(0, Math.cos(roller), 0).addScaledVector(tangent.cross(UP), Math.sin(roller));
    };
  }
  // the turn of the hall in the roll event: three half turns, each beat a new heave, and a dead stop upside down
  function rollTurn(t) {
    const roll = event.roll, u = clamp((t - roll.from) / (roll.long - 1.6));
    const heave = Math.sin(u * Math.PI * 14) * 0.012 * (1 - u);
    return Math.PI * 3 * clamp(u * u * (1.6 - 0.6 * u) + heave);
  }
  // the neck, the way it looks, and outwards from the middle of the hall
  function headAt(t) {
    const spot = spineAt(t), size = sizeAt(t), neck = vector(), behind = vector();
    spot(0, neck);
    spot(0.05, behind);
    const forward = neck.clone().sub(behind).normalize();
    const out = vector(neck.x, 0, neck.z).normalize();
    return {neck, forward, out, size, centre: neck.clone().addScaledVector(forward, 3.4 * size), spot};
  }
  const pointAt = (t, s) => { const at = vector(); spineAt(t)(s, at); return at; };

  // ---------- the panes that break and fly to its body ----------
  const hits = song.pickHits(song.kicks, 0.55, 0.3);
  const paneSets = [], stoneList = [];
  const TINTS = [0x2a62d8, 0xc81828, 0xe89a14, 0x1d9a6a, 0xdfeaf0, 0x8a3ab0].map((value) => new THREE.Color(value));
  const frameIron = new THREE.MeshStandardMaterial({color: 0xc89a58, roughness: 0.4, metalness: 0.55});
  const PANES = 28;                                                  // the radius they stand at, outside every near view
  const segments = [[0, parts[3].from], [parts[3].from, parts[4].from], [parts[4].from, parts[6].from], [parts[6].from, breath.from], [breath.to, parts[10].from], [parts[10].from, smile.from], [smile.to, ending.from]];
  segments.forEach(([from, to], number) => {
    const panes = [], COUNT = 12;
    const wanted = Array.from({length: COUNT}, (_, n) => mix(from + (from < 1 ? 3.5 : 1), to - 1.8, n / COUNT));
    const stands = new THREE.Group();
    wanted.forEach((when, n) => {
      const hit = hits.find((one) => one.t >= when && one.t < to - 1) ?? {t: when};
      const angle = (n * 5 % COUNT) / COUNT * Math.PI * 2 + number * 0.23;
      const at = vector(Math.sin(angle) * PANES, 2.4, Math.cos(angle) * PANES);
      const lands = hit.t + 1.7;
      panes.push({at, facing: angle + Math.PI, width: 3.6, high: 6, colour: TINTS[(n + number) % TINTS.length], breaks: hit.t,
        land: (r) => {
          const born = bornAt(lands), head = headAt(lands);
          if (born < 0.34) return [head.neck.clone().addScaledVector(head.forward, (0.5 + r() * 6) * head.size).add(vector((r() - 0.5) * 0.8, (r() - 0.4) * 0.8, (r() - 0.5) * 0.8)), lands + r() * 0.3];
          const s = born < 1.5 ? clamp((born - 0.34) / 0.66 - r() * 0.15) : r() * 0.7;
          return [pointAt(lands, s).add(vector((r() - 0.5) * 2, 0.8 + r() * 0.8, (r() - 0.5) * 2)), lands + r() * 0.3];
        }});
      stoneList.push({t: hit.t, to: at.clone(), from: at.clone().multiplyScalar(1.25).add(vector(0, 8, 0))});
      // the iron frame that is left standing
      const stand = new THREE.Group();
      for (const [x, y, wide, high] of [[-1.95, -1.4, 0.24, 9], [1.95, -1.4, 0.24, 9], [0, 3.1, 4.1, 0.24], [0, -3.1, 4.1, 0.24]]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 7), frameIron);
        if (wide > high) { bar.rotation.z = Math.PI / 2; bar.scale.set(0.18, wide, 0.18); }
        else bar.scale.set(0.17, high, 0.17);
        bar.position.set(x, y, 0);
        stand.add(bar);
      }
      const knob = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.09, 7, 24, Math.PI), frameIron);
      knob.position.y = 3.1;
      stand.add(knob);
      stand.position.copy(at);
      stand.rotation.y = angle + Math.PI;
      stands.add(stand);
    });
    const made = buildPanes(panes, random);
    const group = new THREE.Group();
    group.add(made.mesh, stands);
    scene.add(group);
    paneSets.push({from, to, group, made, panes});
  });
  const stones = buildStones(stoneList);
  scene.add(stones.mesh);

  // the jaws' place at each bite
  for (const bite of bites) {
    const head = headAt(bite.t);
    bite.at = head.neck.clone().addScaledVector(head.forward, 5.4 * head.size);
    bite.at.y -= 0.35;
  }
  const thrown = buildBites(bites, random);
  scene.add(thrown.group);
  const splashes = buildSparks([...bites.map((bite) => ({t: bite.t, x: bite.at.x, y: 0.2, z: bite.at.z, colour: 0xbff4ff, count: 130, speed: 13, life: 1.4, size: 1.1, lift: 1.4})),
    {t: domeLands, x: pointAt(domeLands, 0.2).x, y: 0.3, z: pointAt(domeLands, 0.2).z, colour: 0xd8fbff, count: 900, speed: 26, life: 2, size: 1.6, lift: 1.5}], random, {drag: 1.4, fall: 12});
  scene.add(splashes);

  // ---------- the great dome ----------
  const domePanes = [];
  const DOME = 27;                                                   // its radius: the eye stands inside it
  const PALE = [0x7fb4e8, 0x9ad0e8, 0x6c9cd8].map((value) => new THREE.Color(value));
  for (let ring = 0; ring < 6; ring += 1) {
    const lat = 0.16 + ring * 0.23, count = Math.max(4, Math.round(2 * Math.PI * DOME * Math.cos(lat) / 6));
    for (let n = 0; n < count; n += 1) {
      const angle = (n + (ring % 2) * 0.5) / count * Math.PI * 2;
      const breaks = event.dome.from + 2.45 + ring * 0.09 * (5 - ring) * 0.3 + random() * 0.6;
      domePanes.push({at: vector(Math.sin(angle) * Math.cos(lat) * DOME, Math.sin(lat) * DOME, Math.cos(angle) * Math.cos(lat) * DOME), facing: angle, tilt: -lat,
        // pane against pane: clear pale glass, with a band of amber at the foot and at the crown
        width: 2 * Math.PI * DOME * Math.cos(lat) / count * 1.02, high: 6.3, colour: ring === 0 || ring === 5 ? TINTS[2] : PALE[(ring + n) % 3], breaks,
        land: (r) => [pointAt(domeLands, r() * 0.62).add(vector((r() - 0.5) * 2.4, 1 + r() * 1.6, (r() - 0.5) * 2.4)), domeLands + (r() - 0.5) * 0.5]});
    }
  }
  const dome = buildPanes(domePanes, random);
  dome.material.uniforms.uGalaxy.value = 1;
  dome.material.transparent = true;
  scene.add(dome.mesh);
  // its iron ribs and rings, which stay standing
  const ribs = new THREE.Group();
  {
    const iron = new THREE.MeshStandardMaterial({color: 0x20344c, roughness: 0.4, metalness: 0.6}), reach = DOME - 0.15;
    for (let n = 0; n < 16; n += 1) {
      const angle = n / 16 * Math.PI * 2 + 0.1;
      const curve = new THREE.CatmullRomCurve3(Array.from({length: 9}, (_, k) => { const lat = k / 8 * 1.47; return vector(Math.sin(angle) * Math.cos(lat) * reach, Math.sin(lat) * reach, Math.cos(angle) * Math.cos(lat) * reach); }));
      ribs.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.28, 7), iron));
    }
    for (let k = 0; k < 7; k += 1) {
      const lat = 0.045 + k * 0.23, ring = new THREE.Mesh(new THREE.TorusGeometry(reach * Math.cos(lat), 0.22, 7, 96), iron);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = reach * Math.sin(lat);
      ribs.add(ring);
    }
  }
  scene.add(ribs);
  const domeStones = buildStones(domePanes.filter((_, n) => n % 7 === 0).map((pane) => ({t: pane.breaks, to: pane.at, from: pane.at.clone().multiplyScalar(1.6).add(vector(0, 5, 0))})), 1.3);
  scene.add(domeStones.mesh);

  // ---------- the roll: the beam in its jaws and rings of panes that burst ----------
  const rollHead = headAt(event.roll.from + 1);
  const beam = new THREE.Group();
  {
    // a short piece of the main beam, torn out, its ends jagged
    const iron = new THREE.MeshStandardMaterial({color: 0x8a5a30, roughness: 0.35, metalness: 0.7});
    beam.scale.set(0.7, 0.75, 0.7);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 8, 12), iron);
    beam.add(bar);
    for (const end of [-4, 4]) {
      const jag = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.3, 5), iron);
      jag.position.y = end + Math.sign(end) * 0.6;
      jag.rotation.z = end < 0 ? Math.PI : 0;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.15, 8, 18), iron);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = end * 0.75;
      beam.add(jag, collar);
    }
    beam.position.copy(rollHead.neck).addScaledVector(rollHead.forward, 3.6 * rollHead.size);
    beam.position.y += 0.1;
    beam.quaternion.setFromUnitVectors(UP, rollHead.out);
    scene.add(beam);
  }
  const rollMiddle = pointAt(event.roll.from + 1, 0.2);
  const rollWay = rollHead.out.clone().multiplyScalar(-0.65).addScaledVector(rollHead.forward, 0.76).normalize();    // from the middle towards the eye
  const pour = buildPour(random);
  scene.add(pour.mesh);
  // what hangs and stands behind him and swings as the hall turns: lamps on chains, palms, loose stones
  const swung = new THREE.Group(), lamps = [], rocking = [], loose = [];
  {
    const aside = vector().crossVectors(UP, rollWay).normalize(), back = rollMiddle.clone().addScaledVector(rollWay, -8);
    const chainIron = new THREE.MeshStandardMaterial({color: 0x2c3a48, roughness: 0.4, metalness: 0.6});
    for (let n = 0; n < 6; n += 1) {
      const lamp = new THREE.Group();
      lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6, 6).translate(0, -3, 0), chainIron));
      lamp.add(new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12).translate(0, -6.4, 0), new THREE.MeshBasicMaterial({color: new THREE.Color(n % 2 ? 0xffb040 : 0x60e0ff).multiplyScalar(1.3)})));
      lamp.add(new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.8, 8, 1, true).translate(0, -5.6, 0), chainIron));
      lamp.position.copy(back).addScaledVector(aside, (n - 2.5) * 4.6).setY(10 + (n % 2) * 1.5);
      swung.add(lamp);
      lamps.push(lamp);
    }
    const trunk = new THREE.MeshStandardMaterial({color: 0x9a6a34, roughness: 0.9}), leaf = new THREE.MeshStandardMaterial({color: 0x2f9a3a, roughness: 0.7, side: THREE.DoubleSide});
    for (const reach of [-12, 0, 12]) {
      const palm = new THREE.Group();
      palm.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, 9, 9).translate(0, 4.5, 0), trunk));
      for (let n = 0; n < 9; n += 1) for (const part of frondGeometries(random, 5.5, 1, 1.5)) palm.add(new THREE.Mesh(part.rotateY(n / 9 * Math.PI * 2).translate(0, 9, 0), leaf));
      palm.position.copy(back).addScaledVector(rollWay, -4).addScaledVector(aside, reach).setY(FLOOR);
      swung.add(palm);
      rocking.push(palm);
    }
    const rock = new THREE.MeshStandardMaterial({color: 0xd8d0c0, roughness: 0.9, flatShading: true});
    for (let n = 0; n < 16; n += 1) {
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35 + random() * 0.5, 0), rock);
      swung.add(stone);
      loose.push({stone, x: (random() - 0.5) * 24, z: -3 - random() * 8, phase: random()});
    }
  }
  scene.add(swung);
  const ringPanes = [];
  {
    const side = vector().crossVectors(UP, rollWay).normalize();
    for (let ring = 0; ring < 3; ring += 1) {
      const radius = 8 + ring * 4.6, count = 9 + ring * 4;
      for (let n = 0; n < count; n += 1) {
        const a = n / count * Math.PI * 2 + ring;
        const at = rollMiddle.clone().addScaledVector(rollWay, -9).addScaledVector(side, Math.cos(a) * radius).addScaledVector(UP, Math.sin(a) * radius);
        const breaks = snap(event.roll.from + 0.5 + ring * 2.4) + (n / count) * 0.9;
        ringPanes.push({at, facing: Math.atan2(rollWay.x, rollWay.z), width: 3.8, high: 3.8, round: true, colour: TINTS[[2, 1, 2, 3][(ring + n % 2 * 2) % 4]], second: TINTS[[0, 5, 3, 0][(ring + n % 2) % 4]], breaks,
          land: (r) => [at.clone().add(at.clone().sub(rollMiddle).multiplyScalar(0.7 + r() * 0.8)), breaks + 3 + r() * 1.5]});
      }
    }
  }
  const rings = buildPanes(ringPanes, random);
  rings.material.uniforms.uGlow.value = 0.2;
  scene.add(rings.mesh);

  // ---------- the shaft of sun over the dark basin, its breath at the end, the leaves by the lens in the palm house ----------
  const shaftLook = {uStrength: {value: 0}};
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 3.2, 34, 40, 1, true).translate(0, 17, 0), new THREE.ShaderMaterial({uniforms: shaftLook, transparent: true, depthWrite: false,
    side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vAt, vNormal_; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `uniform float uStrength; varying vec3 vAt, vNormal_;
      void main() { float soft = pow(abs(dot(normalize(vNormal_), normalize(cameraPosition - vAt))), 2.5);
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.55) * soft * uStrength * smoothstep(30.0, 4.0, vAt.y) * smoothstep(0.0, 2.5, vAt.y) * 0.2, 1.0); }`}));
  shaft.renderOrder = 6;
  scene.add(shaft);
  const bubbleGlass = new THREE.MeshStandardMaterial({color: 0xcff4ff, roughness: 0.05, metalness: 0.7, emissive: 0x2a5a70, transparent: true, opacity: 0.72});
  const bubbles = Array.from({length: 46}, () => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), bubbleGlass);
    mesh.renderOrder = 7;
    scene.add(mesh);
    return {mesh, born: random() * 1.6, size: 0.24 + random() ** 2 * 0.65, x: random() - 0.5, z: random() - 0.5};
  });
  const nearLeaves = [];
  {
    const leaf = new THREE.MeshStandardMaterial({color: 0x1d6a30, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x08240e});
    for (const [x, y, turn] of [[-1.08, 0.82, -0.5], [1.1, 0.95, 3.6], [1.12, -0.9, 2.6]]) {
      const hold = new THREE.Group();
      for (const part of frondGeometries(random, 4.6, 0.6, 1.5)) hold.add(new THREE.Mesh(part.rotateX(Math.PI / 2.4), leaf));
      camera.add(hold);
      nearLeaves.push({hold, x, y, turn});
    }
  }

  // ---------- the kaleidoscope, the guests ----------
  const kaleido = buildKaleidoscope();
  scene.add(kaleido.mesh);
  const goldfish = buildGoldfish(random);
  scene.add(goldfish.group);
  const bell = buildBell(random);
  bell.group.position.set(-9, FLOOR, 24);
  scene.add(bell.group);

  // ---------- feet that are set down and stay ----------
  const STRIDE = 4.5, DUTY = 0.68, PHASE = [0, 0.5, 0.5, 0];
  const whenDist = (d) => {                                          // the first time the path has reached d
    let low = 0, high = travel.length - 1;
    while (low < high) { const middle = (low + high) >> 1; if (travel[middle] < d) low = middle + 1; else high = middle; }
    return low * STEP;
  };
  function footPlant(k, n) {
    const {s, side} = croc.legs[k], dist = (n - PHASE[k] + 0.34) * STRIDE, size = sizeAt(whenDist(Math.max(0, dist)));
    const angle = (dist - s * BODY * size) / RING, out = RING - side * 3.1 * size;
    return vector(Math.sin(angle) * out, FLOOR + 0.42 * size, Math.cos(angle) * out);
  }
  function footAt(t, k) {
    const u = distAt(t) / STRIDE + PHASE[k], n = Math.floor(u), f = u - n;
    if (f < DUTY) return {at: footPlant(k, n), planted: true, stride: n, toe: null};
    const share = (f - DUTY) / (1 - DUTY), at = footPlant(k, n).lerp(footPlant(k, n + 1), smooth(0, 1, share));
    at.y += Math.sin(Math.PI * share) * 1.1;
    return {at, planted: false, stride: n};
  }

  // ---------- the looks ----------
  const jawAt = (t) => {
    let open = 0.1 + 0.09 * song.pulse(song.snares, t, 9);
    // in the dark the mouth stands open and its two rows close towards each other on every beat
    const night = 1 - smooth(parts[1].from - 1.5, parts[1].from + 2, t);
    open = mix(open, 0.5 - 0.34 * song.pulse(pulse, t, 5), night);
    const bite = biteAt(t);
    if (bite) open = t < bite.t - 0.09 ? mix(open, 0.85, smooth(bite.t - 1.1, bite.t - 0.3, t)) : mix(0.85, 0.02, clamp((t - bite.t + 0.09) / 0.09));
    if (t >= smile.from && t < smile.to) open = 0.06 + 0.5 * smooth(smile.from, smile.to - 1, t);
    const now = eventAt(t);
    if (now?.name === "dome") open = 0.15 + 0.7 * smooth(now.from + 2.8, now.from + 4, t) * (1 - smooth(domeLands - 0.1, domeLands + 0.05, t));
    if (now?.name === "roll") open = 0.17;
    if (now?.name === "kaleido") open = 0.85 * (1 - smooth(now.from + 0.4, snap(now.from + 2.4), t)) + 0.05;
    if (t >= ending.from) open = 0.05 + 0.2 * Math.sin(clamp((t - ending.from - 2) / 2.5) * Math.PI);
    return open;
  };

  // the views; each gives the eye, what it looks at and the field of view
  const view = {
    side: (h, u) => [h.centre.clone().addScaledVector(h.out, 14.5 * h.size).addScaledVector(h.forward, 2 - u * 4).add(vector(0, 1.3, 0)), h.centre.clone().addScaledVector(h.forward, -2), 42],
    front: (h, u) => [h.centre.clone().addScaledVector(h.forward, (13 - u * 2.5) * h.size).addScaledVector(h.out, 4).add(vector(0, 2.6, 0)), h.centre.clone().add(vector(0, -0.2, 0)), 38],
    inner: (h, u) => [h.centre.clone().addScaledVector(h.out, -12 * h.size).addScaledVector(h.forward, 5 - u * 4).add(vector(0, 6.5, 0)), h.centre.clone().addScaledVector(h.forward, -3), 42],
    teeth: (h, u) => [h.neck.clone().addScaledVector(h.forward, (9.6 - u) * h.size).addScaledVector(h.out, 2.3 * h.size).add(vector(0, -0.1, 0)), h.neck.clone().addScaledVector(h.forward, 4.2 * h.size).add(vector(0, -0.3, 0)), 36],
    eye: (h, u) => {
      const eye = h.neck.clone().addScaledVector(h.forward, 1.27 * h.size).addScaledVector(h.out, 0.86 * h.size).add(vector(0, 0.93 * h.size, 0));
      return [eye.clone().addScaledVector(h.out, (5 - u) * h.size).addScaledVector(h.forward, 2.4).add(vector(0, 0.8, 0)), eye, 36];
    },
    under: (h, u) => [h.centre.clone().addScaledVector(h.out, -5.5).addScaledVector(h.forward, 5 - u * 5).setY(FLOOR + 0.35), h.centre.clone().addScaledVector(h.forward, -2).add(vector(0, 0.7, 0)), 62],
    top: (h, u, t) => { const middle = pointAt(t, 0.25); return [middle.clone().add(vector(0.1, 36 - u * 7, 1.5)), middle, 44]; },
    back: (h, u, t) => [pointAt(t, 0.62).add(vector(0, 6.5 - u, 0)).addScaledVector(h.out, 2.5), h.centre.clone(), 46],
    // the row of teeth, large
    row: (h, u) => { const middle = h.neck.clone().addScaledVector(h.forward, 4.2 * h.size).add(vector(0, -0.7, 0)); return [middle.clone().addScaledVector(h.out, 10.4 - u).addScaledVector(h.forward, 2.4 - u * 3).add(vector(0, 2.3, 0)), middle, 36]; },
    rowfront: (h, u) => { const middle = h.neck.clone().addScaledVector(h.forward, 4.4 * h.size).add(vector(0, -0.7, 0)); return [middle.clone().addScaledVector(h.out, 7.6).addScaledVector(h.forward, 7 - u * 1.5).add(vector(0, 2.6, 0)), middle, 36]; },
    // the goldfish near the lens, the crocodile behind it
    fish: (h, u) => { const at = fishSpot(h, u); return [at.clone().addScaledVector(h.out, 6.5).addScaledVector(h.forward, 1.5 - u * 2).add(vector(0, 3.2, 0)), at.clone().addScaledVector(h.out, -1.6), 40]; },
    // close on the jaws while they are still being made
    close: (h, u) => { const middle = h.neck.clone().addScaledVector(h.forward, 4.6 * h.size); return [middle.clone().addScaledVector(h.out, (10.5 - u * 2) * h.size).addScaledVector(h.forward, 3 - u * 4).add(vector(0, 2.4, 0)), middle, 38]; },
    young: (h, u) => { const middle = h.neck.clone().addScaledVector(h.forward, 4 * h.size); return [middle.clone().addScaledVector(h.forward, (10 - u * 2) * h.size).addScaledVector(h.out, -5).add(vector(0, 3.4, 0)), middle, 36]; },
    far: (h, u, t) => { const middle = pointAt(t, 0.3); return [vector(-middle.x * 0.95, 13 - u * 3, -middle.z * 0.95), middle, 44]; },
    // across the water towards the long wall
    wall: (h, u) => [vector(h.centre.x * 0.7 + (u - 0.5) * 3, 4.2, Math.min(24.5, Math.max(h.centre.z + 19, 10))), vector(h.centre.x * 0.7, 3.6, h.centre.z - 4), 46],
  };
  const fishSpot = (h, u) => h.centre.clone().addScaledVector(h.out, 6).addScaledVector(h.forward, 3 - u * 4).setY(0.15);
  const CYCLE = ["wall", "top", "eye", "side", "far", "under", "wall", "back", "teeth", "inner"];
  {
    let next = 0;
    for (const shot of shots) {
      if (shot.bite) { shot.view = bites.indexOf(bites.find((bite) => bite.t === shot.bite)) % 2 ? "front" : "side"; continue; }
      shot.view = CYCLE[next % CYCLE.length];
      next += 1;
    }
    // while only teeth, jaw and head are there the eye stays near them or watches a pane break
    let young = 0;
    for (const shot of shots) if (shot.from < 40) shot.view = ["close", "pane", "young", "close", "teeth", "young", "close", "front", "young", "close", "teeth"][young++ % 11];
    let dark = 0;
    for (const shot of shots) if (shot.from < parts[1].from - 1) shot.view = dark++ % 2 ? "rowfront" : "row";
    for (const shot of shots) if (shot.from > 18.5 && shot.from < 22) shot.view = "name";
    const fishShot = shots.find((shot) => shot.from >= parts[4].from + 4 && !shot.bite && !eventAt(shot.from));
    if (fishShot) fishShot.view = "fish";
  }
  const shotAt = (t) => shots[Math.max(0, shots.findLastIndex((shot) => shot.from <= t))];

  // the eye of the moment: {eye, look, fov, roll, name}
  function lookAt(t) {
    const head = headAt(t), now = eventAt(t), shot = shotAt(t), u = clamp((t - shot.from) / (shot.to - shot.from));
    let eye, look, fov, roll = 0, name = shot.view;
    if (now?.name === "dome") {
      const p = (t - now.from) / now.long, middle = pointAt(t, 0.25);
      name = p < 0.8 ? "dome" : "domeland";
      // round about under the dome, looking up; then close on the splinters it came down with
      const angle = Math.atan2(middle.x, middle.z) + 0.9 + p * 1.3;
      const far = mix(22.5, 20.5, smooth(0, 0.4, p));
      eye = vector(Math.sin(angle) * far, mix(3, 2.2, smooth(0, 0.5, p)), Math.cos(angle) * far);
      look = vector(0, 13, 0).lerp(middle, smooth(0.26, 0.48, p));
      fov = mix(74, 46, smooth(0.28, 0.62, p));
      const near = smooth(0.8, 0.9, p);
      eye.lerp(head.centre.clone().addScaledVector(head.forward, 6.5 * head.size).addScaledVector(head.out, 3.5).add(vector(0, 6 - 2.5 * smooth(0.9, 1, p), 0)), near);
      look.lerp(pointAt(t, 0.08), near);
    } else if (now?.name === "roll") {
      name = "roll";
      const p = (t - now.from) / now.long, middle = rollMiddle;
      eye = middle.clone().addScaledVector(rollWay, mix(14.5, 18, smooth(0, 0.8, p))).add(vector(0, 3.4, 0));
      look = middle.clone().add(vector(0, 0.6, 0));
      fov = 52;
      roll = rollTurn(t);
      const stop = t - (now.from + now.long - 1.6);
      if (stop > 0) eye.add(vector(Math.sin(stop * 50), Math.cos(stop * 61), Math.sin(stop * 47)).multiplyScalar(0.5 * Math.exp(-stop * 5)));
    } else if (now?.name === "kaleido") {
      const since = t - now.from, shut = snap(now.from + 2.4) - now.from, left = now.to - t;
      if (since < shut + 0.7) {                                     // inside its mouth, looking out between the teeth
        name = "mouth";
        const dip = Math.sin(jawAt(t)) * 0.6;
        eye = head.neck.clone().addScaledVector(head.forward, (1.3 + smooth(shut - 0.3, shut + 0.7, since) * 3.2) * head.size).add(vector(0, -0.22 - dip, 0));
        look = eye.clone().addScaledVector(head.forward, 8).add(vector(0, -0.1 - dip * 0.25, 0));
        fov = 78;
      } else if (left > 3) {
        name = "kaleido";
        eye = head.neck.clone().addScaledVector(head.forward, 9 * head.size);
        look = eye.clone().addScaledVector(head.forward, 5);
        fov = 60;
      } else {                                                      // out through its eye
        name = "outofeye";
        const back = smooth(3, 0.2, left);
        const lamp = head.neck.clone().addScaledVector(head.forward, 1.27 * head.size).addScaledVector(head.out, 0.86 * head.size).add(vector(0, 0.93 * head.size, 0));
        const way = head.out.clone().addScaledVector(head.forward, 0.55).add(vector(0, 0.25, 0)).normalize();
        eye = lamp.clone().addScaledVector(way, mix(1.1, 15, back * back));
        look = lamp.clone().lerp(head.centre, back);
        fov = 44;
      }
    } else if (t >= breath.from && t < breath.to) {
      name = "lamps";
      const p = (t - breath.from) / (breath.to - breath.from);
      eye = head.neck.clone().addScaledVector(head.forward, (15 - p * 6) * head.size).addScaledVector(head.out, 2).add(vector(0, 1.6 - head.neck.y + 0.4, 0));
      look = head.neck.clone().addScaledVector(head.forward, 1.5).setY(0.4);
      fov = 34;
    } else if (t >= smile.from && t < smile.to) {
      const p = (t - smile.from) / (smile.to - smile.from);
      name = p < 0.55 ? "smile" : "smilefront";
      if (p < 0.55) {
        eye = head.neck.clone().addScaledVector(head.forward, (8 - p * 6) * head.size).addScaledVector(head.out, 6.4 * head.size).add(vector(0, 0.3, 0));
        look = head.neck.clone().addScaledVector(head.forward, (5.4 - p * 4) * head.size).add(vector(0, -0.5, 0));
        fov = 34;
      } else {
        eye = head.neck.clone().addScaledVector(head.forward, (13 - (p - 0.55) * 6) * head.size).addScaledVector(head.out, 3.4).add(vector(0, 1.3, 0));
        look = head.neck.clone().addScaledVector(head.forward, 4 * head.size).add(vector(0, -0.6, 0));
        fov = 34;
      }
    } else if (t >= ending.from - 1) {
      name = "floor";
      // over his head, so that the breath from his nose is seen
      const p = clamp((t - ending.from + 1) / (song.seconds - ending.from + 1)), middle = head.neck.clone().addScaledVector(head.forward, 2.5 * head.size);
      eye = middle.clone().add(vector(0.1, 18 + p * 6, 9));
      look = middle;
      fov = 46;
    } else if (shot.view === "pane") {
      const set = paneSets.find((one) => t >= one.from && t < one.to) ?? paneSets[0];
      const pane = set.panes.find((one) => one.breaks > shot.from + 0.4) ?? set.panes.at(-1);
      const flat = vector(pane.at.x, 0, pane.at.z);
      // from beside and behind, far enough that the flying splinters do not fill the lens
      eye = flat.clone().multiplyScalar(1.08 - u * 0.03).add(vector(flat.z * 0.45, 6.5, -flat.x * 0.45));
      look = flat.clone().multiplyScalar(0.7).add(vector(0, 1, 0));
      fov = 46;
    } else if (shot.view === "name") {
      eye = vector(-3 + u * 4, 6, 9 - u * 3);
      look = vector(0, 8, -27);
      fov = 46;
    } else {
      // no bird's eye under the low vault, where the pipes would cross him, and only a low one inside the dome's ribs
      const place = parts[partAt(t)].place;
      if (place === "cellar" && name === "top") name = "back";
      [eye, look, fov] = view[name](head, u, t);
      if (place === "dome" && name === "top") { eye.y = look.y + 20 - u * 3; fov = 60; }
      // inside the ring of standing panes, never in one of them
      const out = Math.hypot(eye.x, eye.z);
      if (out > PANES - 2.5) { eye.x *= (PANES - 2.5) / out; eye.z *= (PANES - 2.5) / out; fov += 5; }
    }
    // never under the floor or through the wall
    eye.y = Math.max(eye.y, FLOOR + 0.3);
    const far = Math.hypot(eye.x, eye.z);
    if (far > WALL - 1.5) { eye.x *= (WALL - 1.5) / far; eye.z *= (WALL - 1.5) / far; }
    return {eye, look, fov, roll, name, head};
  }

  let spots = [];
  function draw(t) {
    const now = eventAt(t), part = parts[partAt(t)], placeName = now?.name === "dome" ? "dome" : part.place;
    const state = song.at(t);
    const beat = Math.max(song.pulse(song.kicks, t, 6), song.pulse(song.snares, t, 8) * 0.7);
    halls.show(placeName, t, beat, state);
    const sunk = smooth(breath.from, breath.from + 0.8, t) * (1 - smooth(breath.to - 0.5, breath.to, t));
    const settle = smooth(ending.from - 1, ending.from + 2.5, t);
    halls.water.uniforms.uCalm.value = 1 - 0.75 * Math.max(sunk, settle);
    // the song begins in the dark: a calm basin, one shaft of sun, the teeth in it
    const night = 1 - smooth(parts[1].from - 1.5, parts[1].from + 2, t);
    if (night > 0) {
      LIGHT.uTop.value.lerp(new THREE.Color(0x0c2c3c), night);
      LIGHT.uHorizon.value.lerp(new THREE.Color(0x184448), night);
      LIGHT.uGround.value.lerp(new THREE.Color(0x0a2a30), night);
      LIGHT.uSunColour.value.lerp(new THREE.Color(0x806a48), night);
      LIGHT.uWindows.value *= 1 - 0.9 * night;
      halls.water.uniforms.uWater.value.lerp(new THREE.Color(0x08262a), night);
      halls.floor.uniforms.uA.value.lerp(new THREE.Color(0x122a2c), night);
      halls.floor.uniforms.uB.value.lerp(new THREE.Color(0x0e2224), night);
      for (const key of ["uLow", "uMid", "uHigh"]) halls.wall.uniforms[key].value.multiplyScalar(1 - 0.72 * night);
    }
    halls.water.uniforms.uDeep.value = Math.max(sunk, 0.55 * night);
    // the wake behind its head, and the rings about its last steps
    const wading = sunk === 0 && night < 1 && now?.name !== "roll" && t < ending.from - 1 && t > parts[1].from;
    halls.water.uniforms.uWake.value.forEach((one, n) => {
      const age = n * 0.27, leaps = now?.name === "dome" && leapAt(t - age) > 0.05 && leapAt(t - age) < 0.93;
      if (!wading || leaps || t - age < 0) { one.set(0, 0, -1); return; }
      const at = headAt(t - age).centre;
      one.set(at.x, at.z, age);
    });
    halls.water.uniforms.uStep.value.forEach((one, k) => {
      const n = Math.floor(distAt(t) / STRIDE + PHASE[k]), since = t - whenDist(Math.max(0, (n - PHASE[k]) * STRIDE));
      if (!wading || bornAt(t) < (k < 2 ? 0.45 : 0.65) || since > 2.4) { one.set(0, 0, -1); return; }
      const at = footPlant(k, n);
      one.set(at.x, at.z, since);
    });
    const bitten = bites.findLast((bite) => bite.t <= t);
    if (bitten) halls.water.uniforms.uRing.value.set(bitten.at.x, bitten.at.z, t - bitten.t, 0.7);
    else halls.water.uniforms.uRing.value.set(0, 0, 9, 0);
    if (sunk > 0) {                                                 // the breath: evening blue, only the two lamps
      LIGHT.uTop.value.lerp(new THREE.Color(0x14336a), sunk);
      LIGHT.uHorizon.value.lerp(new THREE.Color(0x3a6aa8), sunk);
      LIGHT.uGround.value.lerp(new THREE.Color(0x10405a), sunk);
      LIGHT.uSunColour.value.lerp(new THREE.Color(0x40608a), sunk);
      LIGHT.uWindows.value *= 1 - sunk * 0.8;
    }
    if (t >= ending.from - 1) LIGHT.uSun.value.set(Math.cos((t - ending.from) * 0.4), 0.8, Math.sin((t - ending.from) * 0.4)).normalize();
    for (const light of halls.lights.slice(0, 2)) light.intensity = (light.isDirectionalLight ? 2.2 : 1.5) * (1 - 0.65 * sunk) * (1 - 0.7 * night);

    const size = sizeAt(t), born = bornAt(t);
    const spot = spineAt(t);
    croc.pose(spot, size);
    croc.open(jawAt(t));
    const afterDome = t >= domeLands;
    croc.crest.visible = afterDome;
    const quiet = 1 - Math.max(sunk, settle);
    // in the dark and in the smile one tooth after the other catches the light; at the start one step on every beat
    let glint = t >= smile.from && t < smile.to ? ((t - smile.from) / (smile.to - smile.from) * 34 - 2) : -99;
    if (night > 0.5) {
      const count = beats.findLastIndex((one) => one <= t);
      glint = ((count + smooth(0, 0.14, t - (beats[count] ?? 0))) * 2) % 32;
    }
    const lastPlate = smooth(ending.from + 1, ending.from + 3, t);
    croc.teeth.uniforms.uGlow.value = 0.04 + 0.2 * night;
    croc.show({born, time: t, glint, glow: 0.12 + 0.16 * beat * quiet,
      lift: (k) => (song.bandAt(t, k / 32) * 0.65 + song.bandAt(t - 0.05, k / 32) * 0.35) * 0.95 * quiet + (k === 8 ? lastPlate * 1.2 : 0)});

    // feet: set on the floor while it wades, drawn up while it flies or sinks
    const leaping = now?.name === "dome" ? smooth(0.02, 0.15, leapAt(t)) * (1 - smooth(0.85, 0.98, leapAt(t))) : 0;
    const tuck = Math.max(leaping, settle, sunk, now?.name === "roll" ? smooth(now.from, now.from + 0.5, t) * (1 - smooth(now.to - 0.4, now.to, t)) : 0);
    croc.legs.forEach(({s, side}, k) => {
      const frame = croc.frameAt(s), foot = footAt(t, k);
      const drawn = frame.at.clone().addScaledVector(frame.side, side * 3.2 * size).addScaledVector(frame.up, -1.7 * size + Math.sin(t * 6 + k * 2) * 0.4 * tuck).addScaledVector(frame.ahead, k < 2 ? 0.6 : -1.2);
      const toe = frame.ahead.clone().addScaledVector(frame.side, side * 0.35);
      toe.y = 0;
      croc.step(k, foot.at.lerp(drawn, tuck), toe.normalize());
    });

    // the light that falls through its body
    for (let n = 0; n < 8; n += 1) {
      const s = n / 8 * 0.8, at = vector();
      spot(s, at);
      const there = born > 0.34 + s * 0.66 || n === 0;
      halls.spots[n].set(at.x, at.z, there && born > 0.2 ? Math.max(1, croc.trunk[Math.min(croc.trunk.length - 1, n)][1]) * size : 0);
    }
    halls.inner.forEach((light, n) => {
      spot([0.08, 0.26, 0.5][n], light.position);
      light.position.y += 1.5;
      light.intensity = born > 0.6 ? (60 + 90 * beat) * quiet : 0;
    });

    // the windows fill to the height of their band
    halls.wall.show((share) => clamp((song.bandAt(t, share) * 0.7 + song.bandAt(t - 0.06, share) * 0.3) * 1.05) * (1 - 0.92 * sunk) * (1 - smooth(song.seconds - 3, song.seconds, t)));

    for (const set of paneSets) {
      set.group.visible = t >= set.from && t < set.to && now === undefined;
      if (set.group.visible) set.made.show(t);
    }
    stones.mesh.visible = !now;
    stones.show(t);
    thrown.show(t);
    splashes.show(t);
    dome.mesh.visible = ribs.visible = domeStones.mesh.visible = now?.name === "dome";
    dome.show(t);
    domeStones.show(t);
    // clear while it stands, solid glass once it flies
    const flying = now?.name === "dome" ? smooth(now.from + 2.4, now.from + 3.4, t) : 0;
    dome.material.uniforms.uAlpha.value = mix(0.5, 1, flying);
    dome.material.uniforms.uGlow.value = 0.12 * flying;
    dome.material.depthWrite = flying > 0.6;
    beam.visible = rings.mesh.visible = swung.visible = now?.name === "roll";
    rings.show(t);

    const fishShot = shotAt(t).view === "fish" && !now;
    const fishHere = (placeName === "mirrors" || placeName === "gallery") && !now && born > 0.3;
    goldfish.group.visible = fishHere || fishShot;
    goldfish.group.scale.setScalar(fishShot ? 1.3 : 1.1);
    if (fishShot) {
      const head = headAt(t), shot = shotAt(t), u = clamp((t - shot.from) / (shot.to - shot.from));
      goldfish.group.position.copy(fishSpot(head, u));
      goldfish.group.position.y += Math.sin(t * 2.4) * 0.15;
      goldfish.group.rotation.y = Math.atan2(-head.forward.z, head.forward.x);
      goldfish.show(t);
    } else if (fishHere) {
      // it swims in and out between the ribs and the legs
      const at = vector();
      spot(0.3 + 0.12 * Math.sin(t * 0.7), at);
      const out = vector(at.x, 0, at.z).normalize(), swing = Math.sin(t * 0.9) * 5.5;
      goldfish.group.position.copy(at).addScaledVector(out, swing);
      goldfish.group.position.y = -1.5 + Math.sin(t * 1.7) * 0.3;
      const way = out.multiplyScalar(Math.cos(t * 0.9) >= 0 ? 1 : -1);
      goldfish.group.rotation.y = Math.atan2(-way.z, way.x);
      goldfish.show(t);
    }
    bell.group.visible = placeName === "garden" && !now;
    bell.show(t, beat);

    const seen = lookAt(t);
    camera.position.copy(seen.eye);
    camera.up.set(0, 1, 0);
    camera.fov = seen.fov;
    if (isTall) {
      // a tall picture is framed on its own: the eye a little higher and farther, looking lower, so that water and tiles fill the foot of it
      const near = ["teeth", "eye", "mouth", "kaleido", "outofeye"].includes(seen.name);
      if (seen.name === "row" || seen.name === "rowfront" || seen.name === "fish") camera.position.sub(seen.look).multiplyScalar(1.3).add(seen.look);
      else if (!near) {
        camera.position.sub(seen.look).multiplyScalar(seen.name === "top" || seen.name === "floor" ? 0.95 : 1.02).add(seen.look);
        if (!["top", "floor", "under", "name", "roll"].includes(seen.name)) camera.position.y += 2.6;
        seen.look.y -= seen.name === "name" || seen.name === "roll" ? 0 : 0.9;
        const far = Math.hypot(camera.position.x, camera.position.z), most = seen.name === "pane" || seen.name === "dome" ? WALL - 1.2 : PANES - 2;
        if (far > most) { camera.position.x *= most / far; camera.position.z *= most / far; }
      }
      // the camera above the body looks along it, so the long animal runs up the tall picture
      if (seen.name === "top" || seen.name === "floor") camera.up.copy(seen.head.forward);
    }
    const forward = seen.look.clone().sub(camera.position).normalize();
    if (seen.roll) camera.up.applyAxisAngle(forward, seen.roll);
    camera.lookAt(seen.look);
    // every bite and blow shakes the picture
    const blow = bitten ? Math.exp(-(t - bitten.t) * 7) : 0, landed = t >= domeLands ? Math.exp(-(t - domeLands) * 4) : 0;
    const shake = blow * 0.28 + landed * 0.9;
    camera.position.x += Math.sin(t * 71) * shake;
    camera.position.y += Math.sin(t * 87) * shake;

    // the hall turns: its water swings up one side and pours across, and all that hangs keeps falling to the foot of the picture
    const rolling = now?.name === "roll" ? smooth(now.from, now.from + 0.6, t) * (1 - smooth(now.to - 0.3, now.to, t)) : 0;
    const water = halls.water.mesh;
    water.quaternion.setFromAxisAngle(rollWay, rolling * 0.42 * Math.sin(seen.roll));
    water.position.copy(rollMiddle).setY(0);
    water.position.sub(water.position.clone().applyQuaternion(water.quaternion));
    pour.mesh.visible = rolling > 0;
    if (rolling > 0) {
      pour.show(t, camera, seen.look, rolling * (Math.sin(seen.roll * 0.9 + 0.6)));
      const fall = vector(0, -1, 0).applyQuaternion(camera.quaternion);
      lamps.forEach((lamp, n) => {
        const way = fall.clone().addScaledVector(UP, -0.35).add(vector(Math.sin(t * 4 + n) * 0.18, 0, Math.cos(t * 3.4 + n) * 0.18)).normalize();
        lamp.quaternion.setFromUnitVectors(vector(0, -1, 0), way);
      });
      rocking.forEach((palm, n) => { palm.quaternion.setFromAxisAngle(rollWay, Math.sin(seen.roll + n * 0.8) * 0.55 * rolling); });
      const right = vector(1, 0, 0).applyQuaternion(camera.quaternion);
      for (const {stone, x, z, phase} of loose) {
        const u = (t * 0.55 + phase) % 1;
        stone.position.copy(seen.look).addScaledVector(rollWay, z).addScaledVector(right, x * (1 - u * 0.2)).addScaledVector(fall, -10 + u * 22);
        stone.rotation.set(t * 3 + phase * 9, t * 2, 0);
        stone.visible = stone.position.y > FLOOR;
      }
    }
    // the shaft over the basin at the start
    const jaws = headAt(t);
    shaft.visible = night > 0;
    shaft.position.copy(jaws.neck).addScaledVector(jaws.forward, 4.6 * jaws.size).setY(0);
    shaftLook.uStrength.value = night * (0.9 + 0.25 * beat);
    halls.water.uniforms.uShaft.value.set(shaft.position.x, shaft.position.z, night);
    // one breath at the end: bubbles rise from its nose
    for (const bubble of bubbles) {
      const since = t - ending.from - 1.6 - bubble.born;
      bubble.mesh.visible = since > 0 && since < 2.4;
      if (!bubble.mesh.visible) continue;
      bubble.mesh.position.copy(jaws.neck).addScaledVector(jaws.forward, 6.6 * jaws.size);
      bubble.mesh.position.x += bubble.x * (0.6 + since * 1.6) + Math.sin(since * 5 + bubble.born * 7) * 0.2;
      bubble.mesh.position.z += bubble.z * (0.6 + since * 1.6);
      bubble.mesh.position.y = jaws.neck.y + 0.4 + since * 2.6;
      bubble.mesh.scale.setScalar(bubble.size * smooth(0, 0.3, since) * (1 - smooth(1.9, 2.4, since)));
    }
    // big palm leaves by the lens
    const leafy = placeName === "palm" && night < 0.5 && t < ending.from - 1 && !["top", "name", "pane", "teeth", "eye"].includes(seen.name);
    const tall = isTall ? Math.min(95, camera.fov * 1.45) : camera.fov, high = Math.tan(tall * Math.PI / 360) * 9;
    for (const leaf of nearLeaves) {
      // they stay in the corners: in the tall picture only above, and farther out, so that they never cover him
      leaf.hold.visible = leafy && !(isTall && leaf.y < 0);
      leaf.hold.position.set(leaf.x * high * camera.aspect * (isTall ? 1.45 : 1.08), leaf.y * high * 1.12, -9);
      leaf.hold.rotation.z = leaf.turn +Math.sin(t * 0.9 + leaf.turn) * 0.05 + beat * 0.02;
      leaf.hold.scale.setScalar(high / (isTall ? 8 : 5));
    }

    // the kaleidoscope stands behind the teeth, then fills everything, then closes to the ring of its eye
    kaleido.mesh.visible = false;
    if (now?.name === "kaleido") {
      const since = t - now.from, shut = snap(now.from + 2.4) - now.from, left = now.to - t;
      const inMouth = since < shut + 0.7;
      if (inMouth || left > 2.4) {
        kaleido.mesh.visible = true;
        const through = smooth(shut - 0.6, shut - 0.15, since);
        const distance = mix(9, 1, through);
        camera.updateMatrixWorld();
        kaleido.mesh.position.copy(camera.position).addScaledVector(camera.getWorldDirection(vector()), distance);
        kaleido.mesh.quaternion.copy(camera.quaternion);
        kaleido.mesh.scale.setScalar(distance * (isTall ? 0.5 : 0.42));
        kaleido.mesh.material.depthTest = through < 0.25;
        const count = beats.filter((one) => one > now.from && one <= t).length, lastBeat = beats.findLast((one) => one <= t) ?? now.from;
        kaleido.uniforms.uFold.value = count - 1 + smooth(0, 0.18, t - lastBeat) + since * 0.12;
        kaleido.uniforms.uFlight.value = since * 1.1 + (count + smooth(0, 0.25, t - lastBeat)) * 0.35;
        kaleido.uniforms.uBeat.value = song.pulse(pulse, t, 7);
        kaleido.uniforms.uOpen.value = mix(0.02, 7, smooth(2.4, 3.6, left)) * (inMouth ? 1 : 1);
      }
    }
    const flash = now ? Math.exp(-(t - now.from) * 5) * 0.8 : 0;
    stage.render(t, Math.min(1, blow * 0.7 + flash + landed));
  }

  return {
    draw: (t) => draw(t),
    plan: {events: events.map((one) => [one.name, +one.from.toFixed(2), +one.to.toFixed(2)]), bites: bites.map((bite) => +bite.t.toFixed(2)), shots: shots.map((shot) => `${shot.from.toFixed(1)} ${shot.view}`)},
    // for the checks: how near the eye is to anything solid at t, and how a planted foot moves
    check(t) {
      draw(t);
      const seen = lookAt(t), eye = camera.position, size = sizeAt(t), born = bornAt(t);
      let distance = eye.y - FLOOR, nearest = "floor";
      const near = (d, what) => { if (d < distance) { distance = d; nearest = what; } };
      near(WALL - Math.hypot(eye.x, eye.z), "wall");
      for (let n = 0; n <= 20; n += 1) {
        const s = n / 20;
        if (born < 0.34 + s * 0.66) continue;
        near(eye.distanceTo(croc.frameAt(s).at) - Math.max(...[1.3, 1.5, 2, 2.25, 1.8, 1.1, 0.6, 0.3].slice(Math.floor(s * 7), Math.floor(s * 7) + 1)) * size, "body");
      }
      const head = seen.head;
      for (const x of [1.5, 3, 4.5, 6, 7]) if (born > 0.3) near(eye.distanceTo(head.neck.clone().addScaledVector(head.forward, x * size)) - (x < 2 ? 1.4 : 0.7) * size, "head");
      let slide = 0, planted = 0;
      if (!eventAt(t) && t < ending.from - 1 && !(t >= breath.from - 1 && t < breath.to + 1)) for (let k = 0; k < 4; k += 1) {
        const a = footAt(t, k), b = footAt(t + 0.02, k);
        if (a.planted && b.planted && a.stride === b.stride) {
          // where the foot is drawn, not where it was asked to be: the leg may be too short to reach
          const reach = (at, when) => { draw(when); const made = footAt(when, k).at; croc.step(k, made, vector(1, 0, 0)); return croc.footPlace(k); };
          const one = reach(a.at, t), two = reach(b.at, t + 0.02);
          slide = Math.max(slide, one.distanceTo(two) / 0.02);
          planted += 1;
        }
      }
      return {distance, nearest, view: seen.name, slide, planted};
    },
  };
}
