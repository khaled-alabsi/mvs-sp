// The rings of tape in the air round the chair. Each layer of the song lays one down; all turn once in the same four bars, and where a ring
// passes its reading head, its sound flares. The teeth on the rings are the equalizer: 64 of them, low bands inside, high ones outside.
import * as THREE from "three";
import {buildCanvas, buildGlow, chanceOf, rod, textureOf} from "./oneroom-room.js";
import {clamp, mix, smooth} from "./song.js";

export const RING_COLOURS = ["#f0d9a8", "#e08a48", "#46d4ae", "#c9d6e6", "#a27cf0", "#48c8e0", "#f2c14a", "#ee6f8c"];

// Where each ring hangs: its radius, its height and how it leans once the solo has begun
const PLACES = [{radius: 1.75, height: 0.75, lean: 0.1}, {radius: 2.25, height: 1.25, lean: -0.14}, {radius: 2.75, height: 1.8, lean: 0.2}, {radius: 3.2, height: 2.4, lean: -0.24},
                {radius: 3.65, height: 3.0, lean: 0.3}, {radius: 2.5, height: 3.55, lean: -0.34}, {radius: 4.05, height: 1.5, lean: -0.4}, {radius: 3.4, height: 3.95, lean: 0.44}];

const metal = (colour, roughness = 0.3, more = {}) => new THREE.MeshStandardMaterial({color: colour, metalness: 0.95, roughness, ...more});
const matte = (colour, more = {}) => new THREE.MeshStandardMaterial({color: colour, roughness: 0.75, side: THREE.DoubleSide, ...more});

function buildShapes() {
  const paper = matte("#f3e6c4");
  const red = matte("#c4483c");
  const wood = matte("#b98550", {roughness: 0.45});
  const copper = metal("#d07a44");
  const silver = metal("#dfe6f0", 0.2);
  const brass = metal("#e0b152", 0.24);
  const violet = metal("#9a78e8", 0.3);
  const glass = new THREE.MeshStandardMaterial({color: "#53d0c0", roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.62});
  const leaf = new THREE.Shape();
  leaf.moveTo(0, -0.3);
  leaf.quadraticCurveTo(0.2, -0.04, 0, 0.32);
  leaf.quadraticCurveTo(-0.2, -0.04, 0, -0.3);
  const leafGeometry = new THREE.ExtrudeGeometry(leaf, {depth: 0.012, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1}).scale(0.68, 0.68, 0.68);
  const bellProfile = [[0.19, -0.2], [0.14, -0.14], [0.11, 0], [0.09, 0.12], [0.04, 0.17], [0, 0.18]].map(([x, y]) => new THREE.Vector2(x, y));
  const bellGeometry = new THREE.LatheGeometry(bellProfile, 20);
  const bottleProfile = [[0, -0.24], [0.1, -0.24], [0.11, 0.02], [0.04, 0.12], [0.038, 0.26], [0.05, 0.27]].map(([x, y]) => new THREE.Vector2(x, y));
  const bottleGeometry = new THREE.LatheGeometry(bottleProfile, 16);
  const discGeometry = new THREE.LatheGeometry([[0, 0.05], [0.07, 0.045], [0.09, 0.012], [0.26, -0.02], [0.262, -0.035], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 26);
  const fanShape = new THREE.Shape();
  fanShape.moveTo(0, -0.18);
  for (let number = 0; number <= 8; number += 1) {
    const angle = Math.PI * (0.18 + (number / 8) * 0.64);
    fanShape.lineTo(Math.cos(angle) * (number % 2 ? 0.46 : 0.41), -0.18 + Math.sin(angle) * (number % 2 ? 0.46 : 0.41));
  }
  const fanGeometry = new THREE.ShapeGeometry(fanShape);
  const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
    const made = new THREE.Mesh(geometry, material);
    made.position.set(x, y, z);
    return made;
  };
  const group = (...parts) => {
    const made = new THREE.Group();
    made.add(...parts);
    return made;
  };
  const lip = new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  // One thing of each ring, standing on its tape, its face outwards along z
  return [
    (number) => (number % 2 ? group(mesh(lip, paper, 0, 0.23, 0), mesh(lip, red, 0, 0.19, 0).rotateX(Math.PI), mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 22), red, 0, 0.21, 0).rotateX(Math.PI / 2))
                          : group(rod([-0.07, 0, 0], [-0.11, 0.42, 0], 0.035, wood, 0.06), rod([0.07, 0, 0], [0.13, 0.4, 0], 0.035, wood, 0.06))),
    (number) => {
      const long = 0.34 + (number % 4) * 0.11;
      return group(mesh(new THREE.CylinderGeometry(0.075, 0.075, long, 16, 1, true), copper, 0, long / 2, 0), mesh(new THREE.TorusGeometry(0.078, 0.016, 8, 18), copper, 0, long, 0).rotateX(Math.PI / 2));
    },
    () => group(rod([-0.16, 0, 0], [-0.16, 0.5, 0], 0.022, brass), rod([0.16, 0, 0], [0.16, 0.5, 0], 0.022, brass), rod([-0.18, 0.5, 0], [0.18, 0.5, 0], 0.028, brass),
                ...[-0.09, -0.03, 0.03, 0.09].map((x) => rod([x, 0, 0], [x, 0.5, 0], 0.007, silver))),
    (number) => group(rod([0, 0, 0], [0, 0.14, 0], 0.014, silver), mesh(leafGeometry, silver, 0, 0.34, 0).rotateZ((number % 3 - 1) * 0.4).rotateY((number % 2) * 0.7)),
    () => group(rod([0, 0, 0], [0, 0.46, 0], 0.016, violet), mesh(bellGeometry, violet, 0, 0.3, 0)),
    (number) => mesh(bottleGeometry, glass, 0, 0.25, 0).rotateZ((number % 3 - 1) * 0.12),
    () => group(rod([0, 0, 0], [0, 0.3, 0], 0.018, brass), mesh(discGeometry, brass, 0, 0.32, 0).rotateX(0.22)),
    (number) => mesh(fanGeometry, number % 2 ? red : paper, 0, 0.18, 0),
  ];
}

export function buildRings(glow) {
  const group = new THREE.Group();
  const shapes = buildShapes();
  // The tape: brown and glossy with one coloured edge
  const tapeCanvas = buildCanvas(1024, 64);
  {
    const context = tapeCanvas.getContext("2d");
    context.fillStyle = "#4a2c1c";
    context.fillRect(0, 0, 1024, 64);
    for (let number = 0; number < 500; number += 1) {
      context.fillStyle = number % 2 ? "rgba(255,200,150,0.12)" : "rgba(0,0,0,0.2)";
      context.fillRect(chanceOf(number, 1) * 1024, chanceOf(number, 2) * 64, 10 + chanceOf(number, 3) * 60, 1);
    }
  }
  const tapeTexture = textureOf(tapeCanvas);

  const rings = PLACES.map((place, number) => {
    const ring = new THREE.Group();
    const spin = new THREE.Group();
    ring.add(spin);
    const colour = new THREE.Color(RING_COLOURS[number]);
    const tape = new THREE.Mesh(new THREE.CylinderGeometry(place.radius, place.radius, 0.15, 128, 1, true), new THREE.MeshStandardMaterial({map: tapeTexture, roughness: 0.28, metalness: 0.35, side: THREE.DoubleSide}));
    spin.add(tape);
    for (const y of [-0.085, 0.085]) {
      const edge = new THREE.Mesh(new THREE.TorusGeometry(place.radius, 0.014, 6, 160), new THREE.MeshStandardMaterial({color: colour, emissive: colour, emissiveIntensity: 0.55, roughness: 0.4}));
      edge.rotation.x = Math.PI / 2;
      edge.position.y = y;
      spin.add(edge);
    }
    const count = Math.round(place.radius * 5.5);
    const items = Array.from({length: count}, (_, one) => {
      const angle = (one / count) * Math.PI * 2;
      const holder = new THREE.Group();
      holder.position.set(Math.sin(angle) * place.radius, 0.07, Math.cos(angle) * place.radius);
      holder.rotation.y = angle;
      const thing = shapes[number](one);
      holder.add(thing);
      spin.add(holder);
      return {holder, thing, angle, rest: thing.position.y};
    });
    // Eight teeth between the things: the equalizer
    const toothMaterial = new THREE.MeshStandardMaterial({color: colour, emissive: colour, emissiveIntensity: 0.4, roughness: 0.3, metalness: 0.4});
    const teeth = Array.from({length: 8}, (_, one) => {
      const angle = ((one + 0.5 / (count / 8)) / 8) * Math.PI * 2 + 0.13;
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1, 5), toothMaterial);
      tooth.geometry.translate(0, 0.5, 0);
      tooth.position.set(Math.sin(angle) * (place.radius + 0.12), -0.05, Math.cos(angle) * (place.radius + 0.12));
      spin.add(tooth);
      return tooth;
    });
    // The reading head stands at the front, with its own flare
    const head = new THREE.Group();
    const brass = metal("#caa25a", 0.35);
    head.add(rod([-0.2, -0.3, 0], [-0.2, 0.2, 0], 0.035, brass), rod([0.2, -0.3, 0], [0.2, 0.2, 0], 0.035, brass), rod([-0.24, -0.3, 0], [0.24, -0.3, 0], 0.06, brass));
    const headAngle = ((number * 3) % 8 - 3.5) * 0.6;               // apart from one another, so each flash has a place of its own
    head.position.set(Math.sin(headAngle) * (place.radius + 0.03), 0, Math.cos(headAngle) * (place.radius + 0.03));
    head.rotation.y = headAngle;
    const flare = buildGlow(glow, colour, 1);
    flare.position.set(Math.sin(headAngle) * place.radius, 0.36, Math.cos(headAngle) * place.radius);
    const waves = [0, 1].map(() => {
      const wave = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 40), new THREE.MeshBasicMaterial({color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
      wave.position.copy(flare.position);
      wave.rotation.y = headAngle;
      ring.add(wave);
      return wave;
    });
    // The piece of tape under the head lights up with the sound: solid, so it reads against a pale floor too
    const arc = 0.62;
    const lit = new THREE.Mesh(new THREE.TorusGeometry(place.radius, 0.085, 8, 32, arc).rotateZ(Math.PI / 2 - headAngle - arc / 2).rotateX(Math.PI / 2),
                               new THREE.MeshBasicMaterial({color: colour.clone().lerp(new THREE.Color("#ffffff"), 0.35), transparent: true, depthWrite: false}));
    ring.add(head, flare, lit);
    ring.traverse((one) => one.isMesh && !one.material.transparent && (one.castShadow = true));
    group.add(ring);
    return {ring, spin, items, teeth, flare, lit, waves, place, headAngle, born: Infinity, stop: Infinity};
  });

  // What each ring listens to
  const soundOf = (number, heard) => [heard.kick, heard.bass * 1.1, heard.mid * 1.2, Math.max(heard.mid, heard.snare * 0.7), heard.snare, heard.hat * 1.4, heard.high * 1.6, heard.loud][number];

  // Each sound is measured against its own range over the whole song, so a quiet band still flashes its ring
  let ranges = null;
  function rangesOf(song) {
    const samples = Array.from({length: Math.floor(song.seconds * 8)}, (_, step) => song.at(step / 8));
    return PLACES.map((place, number) => {
      const sorted = samples.map((one) => soundOf(number, one)).sort((one, two) => one - two);
      const [low, high] = [sorted[Math.floor(sorted.length * 0.5)], sorted[Math.floor(sorted.length * 0.96)]];
      return [low, Math.max(low + 0.05, high)];
    });
  }

  // `turn` is the angle all rings share, `wild` how far they lean into a clockwork
  function update(t, song, heard, {turn, beat, wild, spread = 0, turnAt}) {
    ranges ??= rangesOf(song);
    rings.forEach((ring, number) => {
      const age = t - ring.born;
      ring.ring.visible = age > 0 && t < ring.stop + 1.4;
      if (!ring.ring.visible) return;
      const laid = smooth(0, 1.6, age);
      const fold = smooth(ring.stop, ring.stop + 1.4, t);
      const own = t < ring.stop ? turn : turnAt(ring.stop);
      const way = number % 2 ? -1 : 1;
      ring.ring.position.y = ring.place.height * (1 - fold * 0.95) + Math.sin(beat * Math.PI * 0.5 + number) * 0.05 + spread * (number - 3) * 0.9;
      ring.ring.rotation.set(ring.place.lean * wild * Math.sin(beat * 0.11 + number), 0, ring.place.lean * wild * Math.cos(beat * 0.09 + number * 2));
      ring.ring.scale.setScalar(Math.max(0.001, (0.25 + 0.75 * laid) * (1 - fold * 0.9) * (1 + spread * 0.25)));
      ring.spin.rotation.y = own * way + number * 0.7;
      const sound = clamp(soundOf(number, heard)) * (1 - fold);
      for (const item of ring.items) {
        const at = item.angle + ring.spin.rotation.y - ring.headAngle;
        const near = Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(at), Math.cos(at))) / 0.55);
        const laidItem = clamp(age * 0.9 - (item.angle / 6.283) * 0.6);
        item.thing.position.y = item.rest + near * near * sound * 0.34;
        item.holder.scale.setScalar(Math.max(0.001, laidItem * (1 + near * (0.25 + sound * 0.7))));
      }
      ring.teeth.forEach((tooth, one) => {
        const value = song.bandAt(t, (number * 8 + one) / 63);
        tooth.scale.set(1.35, 0.08 + Math.pow(value, 1.5) * 1.7 * laid, 1.35);
      });
      const struck = smooth(...ranges[number], soundOf(number, heard)) * (1 - fold);
      ring.flare.material.opacity = clamp(0.15 + struck) * laid;
      ring.flare.scale.setScalar(0.6 + struck * 2.8);
      ring.lit.material.opacity = struck * laid;
      ring.lit.visible = struck > 0.02;
      ring.lit.scale.y = 0.4 + struck * 1.3;
      ring.waves.forEach((wave, one) => {
        const share = (beat * 0.5 + one / 2 + number * 0.13) % 1;
        wave.scale.setScalar(0.4 + share * 2);
        wave.material.opacity = (1 - share) * sound * 0.7 * laid;
      });
    });
  }

  return {group, rings, update, mix};
}
