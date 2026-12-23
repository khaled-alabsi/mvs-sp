// Two more parts of the ember garden: the large thing that grows close by while we watch, one in every view, and what the sunrise brings,
// mist on the pond, long shadows and the tree's green leaves.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {COLOURS, hash} from "./embergarden-plants.js";
import {NOISE, POND, groundAt, pondShare} from "./embergarden-light.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const GREEN = new THREE.Color(0x2c7a48), FRESH = new THREE.Color(0x63a83a), BUD = new THREE.Color(0x54804a);

// A climber is laid out in the picture itself: `place(x, y)` gives the point of the world seen at x -1..1 across and y -1..1 up, and `unit`
// is half the picture's height there. `path` holds its foot, its middle and where its head ends; `grow` 0..1 says how far it has come.
// kind: "stem" (leaves unroll as the head passes them), "frond" (a fern unrolling), "bough" (the tree pushing out a branch)
export function drawClimber(flesh, flame, motes, place, unit, {kind, path}, grow, t, beat) {
  const origin = place(0, 0);
  const right = place(0.1, 0).sub(origin).normalize(), up = place(0, 0.1).sub(origin).normalize();
  const along = (angle) => right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
  const [a, b, c] = path;
  const at = (share) => {
    const x = (1 - share) ** 2 * a[0] + 2 * share * (1 - share) * b[0] + share * share * c[0];
    const y = (1 - share) ** 2 * a[1] + 2 * share * (1 - share) * b[1] + share * share * c[1];
    return place(x + Math.sin(t * 0.8 + share * 4) * 0.018 * share, y);
  };
  const reach = Math.max(0.03, grow);
  const spine = Array.from({length: 41}, (_, step) => at(step / 40 * reach));
  const bough = kind === "bough", frond = kind === "frond";
  const colour = bough ? COLOURS.BARK : frond ? GREEN : BUD;
  const thick = unit * (bough ? 0.075 : frond ? 0.032 : 0.046);
  const tail = (share) => thick * (1 - share * 0.7) + unit * 0.004;
  flesh.tube(spine, tail, colour, {sides: 9, ridge: bough ? 0.35 : 0.08, glow: (share) => (bough ? 0.04 + 0.1 * Math.max(0, Math.sin(share * 30 - t * 4)) * beat : 0.05 + share * 0.1)});
  // a thread of ember light climbing inside it
  for (let number = 0; number < 26; number += 1) {
    const share = ((number / 26 + t * 0.22) % 1);
    const p = at(share * reach).addScaledVector(right, Math.sin(number * 7) * tail(share) * 0.9).addScaledVector(up, Math.cos(number * 5) * tail(share) * 0.6);
    motes.add(p.x, p.y, p.z, -unit * 0.016, 1.0, 0.62, 0.18, 0.55 + beat * 0.4);
  }

  // the head, rolled up tight and unrolling
  const end = spine[40], before = spine[38];
  const way = end.clone().sub(before);
  let angle = Math.atan2(way.dot(up), way.dot(right));
  const hand = a[0] > 0 ? 1 : -1;
  const coil = [end.clone()];
  const length = unit * (frond ? 0.75 : 0.4) * (1 - 0.55 * grow);
  for (let step = 1; step <= 36; step += 1) {
    angle += hand * (0.07 + step / 36 * 0.34);
    coil.push(coil[step - 1].clone().addScaledVector(along(angle), length / 36 * (1.35 - step / 36)));
  }
  flesh.tube(coil, (share) => tail(reach) * (1 - share * 0.75), colour, {sides: 7, glow: (share) => share * share * 0.8});
  const head = coil.at(-1);
  motes.add(head.x, head.y, head.z, unit * (0.2 + beat * 0.08), 1.0, 0.58, 0.14, 0.75);
  for (let number = 0; number < 22; number += 1) {
    const age = (hash(number) + t * 0.6) % 1, round = hash(number + 1) * 6.28;
    const p = head.clone().addScaledVector(along(round), age * unit * 0.2).addScaledVector(up, age * unit * 0.12);
    motes.add(p.x, p.y, p.z, -unit * 0.014, 1.0, 0.72, 0.26, 1 - age);
  }

  // a leaf that unrolls in the picture's own plane
  const leaf = (root, turn, long, wide, open, side, writer, tint, shine) => {
    if (open <= 0.02 || long <= 0) return;
    const rib = [root.clone()];
    for (let step = 1; step <= 14; step += 1) {
      const share = step / 14;
      const bend = turn - side * 0.5 * share + side * (1 - open) * share * share * 7 + Math.sin(t * 1.1 + turn * 3) * 0.05 * share;
      rib.push(rib[step - 1].clone().addScaledVector(along(bend), long / 14));
    }
    writer.sheet(14, 6, (u, v, into) => {
      const spot = u * 14, low = Math.min(13, Math.floor(spot));
      into.lerpVectors(rib[low], rib[low + 1], spot - low);
      const way2 = rib[low + 1].clone().sub(rib[low]);
      const across = along(Math.atan2(way2.dot(up), way2.dot(right)) + Math.PI / 2);
      const broad = wide * Math.sin(Math.PI * Math.min(0.97, u * 0.9 + 0.05)) * (0.35 + 0.65 * open);
      return into.addScaledVector(across, v * broad).addScaledVector(V().crossVectors(right, up), (Math.abs(v) - 0.4) * broad * 0.45);
    }, tint, shine);
  };
  // the veins and the edge of a new leaf are still warm from the embers
  const vein = (u, v) => (Math.abs(v) < 0.09 ? 0.65 : Math.abs(v) > 0.8 ? 0.55 : Math.abs(((u * 8 - Math.abs(v) * 1.7) % 1) - 0.5) < 0.08 ? 0.28 : 0.08);
  const angleAt = (share) => { const d = at(Math.min(1, share + 0.02)).sub(at(Math.max(0, share - 0.02))); return Math.atan2(d.dot(up), d.dot(right)); };

  if (frond) {
    for (let step = 1; step < 11; step += 1) {
      const share = step / 11.5;
      if (share >= reach) break;
      const open = smooth(share, share + 0.2, reach);
      for (const side of [-1, 1]) {
        leaf(at(share + side * 0.012), angleAt(share) + side * mix(0.3, 1.15, open), unit * 0.5 * (1 - share * 0.62) * (0.25 + 0.75 * open), unit * 0.055 * (1 - share * 0.4), open, side, flesh, FRESH, vein);
      }
    }
  } else if (!bough) {
    for (let number = 0; number < 8; number += 1) {
      const share = 0.08 + number * 0.112;
      if (share >= reach) break;
      const open = smooth(share, share + 0.2, reach), side = number % 2 ? 1 : -1;
      leaf(at(share), angleAt(share) + side * mix(0.2, 1.05, open), unit * 0.66 * (1 - share * 0.45) * (0.25 + 0.75 * open), unit * 0.14 * (1 - share * 0.4), open, side, flesh, GREEN, vein);
      if (number % 3 === 2) {
        // a flower of flame at this joint
        const bloom = smooth(share + 0.1, share + 0.38, reach);
        const heart = at(share).addScaledVector(along(angleAt(share) - side * 1.3), unit * 0.09);
        for (let petal = 0; petal < 6 && bloom > 0; petal += 1) {
          leaf(heart, petal * 1.047 + number, unit * 0.19 * bloom, unit * 0.06 * bloom, 0.45 + 0.55 * bloom, 1, flame, {r: number > 3 ? 0.6 : 0, g: hash(petal + number), b: 0}, () => 0);
        }
      }
    }
  } else {
    for (let number = 0; number < 7; number += 1) {
      const share = 0.1 + number * 0.125;
      if (share >= reach) break;
      const open = smooth(share, share + 0.3, reach), side = number % 2 ? 1 : -1;
      const turn = angleAt(share) + side * 0.85;
      const twig = [at(share)];
      for (let step = 1; step <= 12; step += 1) twig.push(twig[step - 1].clone().addScaledVector(along(turn + side * -0.5 * step / 12), unit * 0.52 * (1 - share * 0.4) * open / 12));
      flesh.tube(twig, (s) => thick * 0.4 * (1 - s * 0.8) * (0.4 + 0.6 * open), COLOURS.BARK, {sides: 6, ridge: 0.3, glow: (s) => s * s * 0.25});
      for (let one = 0; one < 9; one += 1) {
        const spot = twig[3 + one];
        const unfold = smooth(share + 0.04 + one * 0.022, share + 0.2 + one * 0.022, reach);
        leaf(spot, turn + (one % 2 ? 1 : -1) * 0.9, unit * 0.15 * unfold * (1 + beat * 0.12), unit * 0.042 * unfold, unfold, one % 2 ? 1 : -1, flame,
             {r: hash(one + number) * 0.14, g: hash(one * 3 + number), b: 0}, () => 0);
      }
    }
  }
}

// What the sunrise brings. `update(strength, t)` fades it in
export function buildDawn(plants) {
  const group = new THREE.Group();
  const uniforms = {time: {value: 0}, strength: {value: 0}};
  // mist in layers on the pond
  const mist = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vDisc; varying vec3 vWorld; void main() { vDisc = position.xz; vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float time, strength; varying vec2 vDisc; varying vec3 vWorld; ${NOISE}
      void main() {
        vec2 p = vWorld.xz * vec2(0.07, 0.16) + vec2(time * 0.09 + vWorld.y * 3.1, vWorld.y * 7.0);
        float puff = smoothstep(0.34, 0.75, fbm2(p + fbm2(p * 2.3 - time * 0.05)));
        float edge = 1.0 - smoothstep(0.55, 1.0, length(vDisc));
        gl_FragColor = vec4(1.0, 0.66, 0.34, puff * puff * edge * strength * 0.24);
      }`,
  });
  const sheets = [0.1, 0.8, 1.6, 2.6].map((height, number) => {
    const sheet = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), mist);
    sheet.position.set(POND.x + (number % 2 ? 4 : -4), height, POND.z);
    sheet.scale.set(POND.wide * (1.15 - number * 0.08), 1, POND.deep * (1.2 - number * 0.06));
    group.add(sheet);
    return sheet;
  });
  // the long shadows of a low sun behind the garden, one lying towards us from the foot of every plant and of the tree
  const shade = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: "varying vec2 vAt; void main() { vAt = vec2(position.x * 2.0, position.z); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float strength; varying vec2 vAt;
      void main() { float soft = (1.0 - smoothstep(0.35, 1.0, abs(vAt.x))) * (1.0 - smoothstep(0.35, 1.0, vAt.y)); gl_FragColor = vec4(0.06, 0.03, 0.09, soft * strength * 0.62); }`,
  });
  const strip = new THREE.PlaneGeometry(1, 1, 1, 8).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const casters = [...plants.filter((one) => pondShare(one.x, one.z) > 1.15).map((one) => ({x: one.x, z: one.z, wide: 1.5 * one.size, long: 15 * one.size})),
                   {x: 0, z: 0, wide: 9, long: 13}, ...Array.from({length: 26}, (_, number) => ({x: (hash(number) - 0.5) * 40, z: -4 - hash(number + 3) * 8, wide: 2.5, long: 14}))];
  const shadows = new THREE.InstancedMesh(strip, shade, casters.length);
  const one = new THREE.Object3D();
  casters.forEach((caster, number) => {
    one.position.set(caster.x, groundAt(caster.x, caster.z) + 0.22, caster.z);
    one.rotation.set(0, -0.14 - caster.x * 0.004, 0);
    one.scale.set(caster.wide, 1, caster.long);
    one.updateMatrix();
    shadows.setMatrixAt(number, one.matrix);
  });
  shadows.frustumCulled = false;
  group.add(shadows);

  return {group, update(strength, t) {
    group.visible = strength > 0.01;
    uniforms.strength.value = strength;
    uniforms.time.value = t;
    sheets.forEach((sheet, number) => { sheet.position.x = POND.x + Math.sin(t * 0.11 + number * 2) * 6; });
  }};
}

// The tree's green leaves of the morning, at its outer twigs, with the low sun through them
export function drawSpringLeaves(into, spots, scale, strength, t) {
  into.clear();
  for (let number = 0; number < 2300 && strength > 0.02 && spots.length; number += 1) {
    const spot = spots[(number * 11 + 1) % spots.length];
    const at = V(spot.x + (hash(number + 191) - 0.5) * 4.6, spot.y + (hash(number + 192) - 0.5) * 3.6, spot.z + (hash(number + 193) - 0.5) * 4.6).divideScalar(scale);
    const turn = hash(number + 194) * 6.28 + Math.sin(t * 1.2 + number) * 0.22, tip = hash(number + 195) - 0.35;
    const long = (0.7 + 0.8 * hash(number + 196)) * strength;
    into.sheet(3, 2, (u, v, p) => {
      const broad = v * long * 0.34 * Math.sin(2.8 * u + 0.15);
      return p.set(at.x + Math.cos(turn) * u * long - Math.sin(turn) * broad, at.y + tip * u * long + broad * 0.5, at.z + Math.sin(turn) * u * long + Math.cos(turn) * broad);
    }, hash(number + 197) < 0.3 ? BUD : FRESH, () => 0.1 + 0.08 * hash(number));
  }
  into.finish();
}
