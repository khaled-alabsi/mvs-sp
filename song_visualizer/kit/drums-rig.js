// The iron war drummer of "Blood Riot": its parts built from riveted plates, and how it stands, steps, sleeps and strikes.
// It is about 15 units high, faces +z, and carries a tilted drum in its chest. Each part is one geometry with its own pivot,
// so thousands of drummers are drawn as a few instanced meshes and all of them are posed by the same sums.
import * as THREE from "three";
import {addCable, addRam, box, buildGear, buildPile} from "./maw-parts.js";
import {buildArmour, buildProfile} from "./metal.js";
import {clamp, mix} from "./song.js";

export const HIP_HIGH = 6.4;
export const THIGH = 3.25;
export const SHIN = 3.15;
export const ANKLE = 0.95;
export const FOOT_WIDE = 1.9;                  // the feet stand so far left and right of the middle
export const CHEST_HIGH = 6.8;                 // where the chest turns, above the ground
export const DRUM = {centre: new THREE.Vector3(0, 1.65, 3.3),normal: new THREE.Vector3(0, 0.8, 0.6).normalize(), radius: 2.45, deep: 1.9};
export const SHOULDER = new THREE.Vector3(3.75, 4.1, -0.15);
const UPPER = 3.3;
const FORE = 4.3;
const HAMMER = 0.98;                            // the radius of a hammer's head: it rests on the skin with this much above it
export const KIND_DRUM = [1, 0.8, 0.66];        // how wide the drum of each kind is: bass, snare, the small one under the cymbals
const CYMBAL = new THREE.Vector3(2.95, 2.45, 3.1);
const CYMBAL_HIT = new THREE.Vector3(2.95, CYMBAL.y + 1.2, CYMBAL.z);
const STRIKE_WIDE = [1.3, 1.05, CYMBAL.x];

// where the hammer is, in the chest's measure: on the skin, wound up, and waiting
const CONTACT = DRUM.centre.clone().addScaledVector(DRUM.normal, HAMMER);
const WOUND = new THREE.Vector3(5.9, 7.7, 2.3);
const WAIT = new THREE.Vector3(5.3, 4.2, 4.4);
const ASLEEP = new THREE.Vector3(4.6, -2.4, 1.6);

// the parts, in the order `pose` fills them
export const PARTS = ["pelvis", "chest", "head", "upper", "upper", "fore", "fore", "thigh", "thigh", "shin", "shin", "foot", "foot"];

const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

// Black iron that has been used: hammer dents, soot and rust in patches, and bright steel where a cut edge has been rubbed. The edges are
// found where the surface turns quickly, so every plate, hoop and rivet shows its outline. `uniforms.rimColour` draws a line of light
export function buildIronMaterial(uniforms) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, metalness: 0.85, roughness: 0.42});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aPaint; varying float vPaint; varying vec3 vWear;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPaint = aPaint; vWear = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform vec3 rimColour; varying float vPaint; varying vec3 vWear;
      float ih(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float in3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(ih(i), ih(i + vec3(1, 0, 0)), f.x), mix(ih(i + vec3(0, 1, 0)), ih(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(ih(i + vec3(0, 0, 1)), ih(i + vec3(1, 0, 1)), f.x), mix(ih(i + vec3(0, 1, 1)), ih(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float iEdge, iRust, iDent, iBare;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      {
        float broad = in3(vWear * 0.9) * 0.65 + in3(vWear * 2.7) * 0.35;
        float fine = in3(vWear * 8.0), grit = in3(vWear * 23.0);
        float step_ = max(length(fwidth(vWear)), 0.004);
        float fade = clamp(1.0 - step_ * 3.0, 0.0, 1.0);
        iEdge = smoothstep(0.35, 1.5, length(fwidth(vNormal)) / step_) * fade;
        iRust = smoothstep(0.6, 0.8, in3(vWear * 0.75 + 17.0) * 0.72 + fine * 0.28);
        float scratch = smoothstep(0.84, 0.96, in3(vec3(vWear.x * 2.0 + vWear.y, vWear.y * 19.0 - vWear.x * 5.0, vWear.z * 2.0))) * smoothstep(0.4, 0.75, in3(vWear * 0.6 + 4.0));
        float chip = smoothstep(0.66, 0.72, broad * 0.7 + fine * 0.3);
        iBare = clamp(iEdge * smoothstep(0.25, 0.6, broad + fine * 0.3) + scratch * fade + chip * 0.55, 0.0, 1.0);
        iDent = (in3(vWear * 3.4) * 0.6 + fine * 0.3 + grit * 0.1) * fade;
        float soot = smoothstep(0.45, 0.85, in3(vec3(vWear.x * 4.0, vWear.y * 0.45, vWear.z * 4.0)));
        diffuseColor.rgb *= (0.5 + broad * 0.95) * (1.0 - soot * 0.45) * (0.85 + grit * 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.055, 0.015) * (0.5 + fine), iRust * 0.8 * (1.0 - iEdge));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.52, 0.48), iBare * 0.85);
      }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      roughnessFactor = clamp(0.4 + (in3(vWear * 1.8) - 0.5) * 0.45 + iRust * 0.45 + vPaint * 0.08 - iBare * 0.22, 0.14, 0.95);`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = clamp(0.88 - iRust * 0.65 - vPaint * 0.45 + iBare * 0.4, 0.0, 1.0);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      {
        float high = iDent * 0.11;
        vec3 spot = -vViewPosition;
        vec3 dx = dFdx(spot), dy = dFdy(spot), r1 = cross(dy, normal), r2 = cross(normal, dx);
        float det = dot(dx, r1);
        vec3 bent = abs(det) * normal - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
        float long_ = length(bent);
        if (long_ > 1e-7) normal = bent / long_;
      }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float grazing = 1.0 - abs(dot(normalize(normal + vec3(1e-6)), normalize(vViewPosition)));
      totalEmissiveRadiance += rimColour * (pow(grazing, 2.4) * (0.55 + 0.7 * in3(vWear * 3.0)) + iEdge * 0.18);`);
  };
  material.customProgramCacheKey = () => "drums iron";
  material.side = THREE.DoubleSide;

  return material;
}

// a turned body along +z: [radius, z] pairs
const lathe = (pointList, sides) => new THREE.LatheGeometry(pointList.map(([r, z]) => new THREE.Vector2(r, z)), sides).rotateX(Math.PI / 2);
const barrel = (radius, long, sides) => new THREE.CylinderGeometry(radius, radius, long, sides);
// rounded near the lens, plain far away, where thousands are drawn
const block = (fine, wide, high, deep, round) => (fine ? box(wide, high, deep, round) : new THREE.BoxGeometry(wide, high, deep));

function addRivets(pile, pointList, size, tone = "steel") {
  const head = new THREE.SphereGeometry(size, 6, 4);
  for (const [x, y, z] of pointList) pile.add(head, tone, {at: [x, y, z]});
}

const ringPoints = (count, make) => Array.from({length: count}, (_, number) => make((number / count) * Math.PI * 2, number));

// a hinge: a thick disc across x with a bright hub and bolts round it
function addHinge(pile, x, y, z, radius, wide, fine) {
  pile.add(barrel(radius, wide, fine ? 18 : 8), "dark", {at: [x, y, z], turn: [0, 0, Math.PI / 2]});
  pile.add(barrel(radius * 0.45, wide * 1.25, fine ? 12 : 6), "steel", {at: [x, y, z], turn: [0, 0, Math.PI / 2]});
  if (!fine) return;
  for (const side of [-1, 1]) addRivets(pile, ringPoints(6, (a) => [x + side * wide * 0.52, y + Math.sin(a) * radius * 0.72, z + Math.cos(a) * radius * 0.72]), radius * 0.11, "bright");
}

function buildPelvis(fine) {
  const pile = buildPile();
  pile.add(block(fine, 3.6, 1.3, 2.3, 0.35), "iron");
  pile.add(barrel(1.25, 1.2, fine ? 16 : 8), "dark", {at: [0, 0.9, -0.1]});
  for (const side of [-1, 1]) addHinge(pile, side * 1.75, -0.1, 0, 0.85, 0.9, fine);
  // the skirt: hanging plates that leave the thighs free
  const flap = buildArmour([[-0.62, 0], [0.62, 0], [0.5, -1.9], [0, -2.4], [-0.5, -1.9]], 0.24, {bevel: 0.09});
  for (const [x, z, turn, tilt] of [[0, 1.3, 0, -0.14], [-1.45, 1.2, -0.25, -0.2], [1.45, 1.2, 0.25, -0.2], [0, -1.3, 0, 0.16], [-1.5, -1.15, 0.3, 0.2], [1.5, -1.15, -0.3, 0.2]]) {
    if (!fine && Math.abs(x) > 0) continue;
    pile.add(flap, x ? "iron" : "red", {at: [x, 0.35, z], turn: [tilt, turn, 0], shade: x ? 1 : 0.75});
  }
  if (fine) {
    for (const side of [-1, 1]) pile.add(buildGear(0.62, 0.28, 10), "brass", {at: [side * 0.85, 0.15, 1.2], shade: 0.7});
    addRivets(pile, ringPoints(14, (a) => [Math.cos(a) * 1.3, 0.95, Math.sin(a) * 1.25 - 0.1]), 0.09);
  }

  return pile.finish(null, {shadow: false}).geometry;
}

// kind 0 beats the bass drum, 1 the snare, 2 the hats
function buildChest(kind, fine) {
  const pile = buildPile();
  const {centre, normal, deep} = DRUM;
  const radius = DRUM.radius * KIND_DRUM[kind];

  // 1. The trunk behind the drum: a riveted boiler with bands
  pile.add(lathe([[0.01, 0.1], [1.55, 0.2], [2.15, 1.3], [2.85, 2.9], [3.05, 3.9], [2.45, 4.8], [1.1, 5.25], [0.01, 5.35]], fine ? 24 : 9).rotateX(-Math.PI / 2), "iron", {at: [0, 0, -0.75], size: [1.08, 1, 0.66]});
  for (const [high, r] of [[1.35, 2.2], [3.0, 2.92], [4.2, 2.92]]) {
    pile.add(new THREE.TorusGeometry(r, 0.14, 5, fine ? 40 : 12).rotateX(Math.PI / 2), "steel", {at: [0, high, -0.75], size: [1.08, 1, 0.72], shade: 0.7});
    if (fine) addRivets(pile, ringPoints(26, (a) => [Math.cos(a) * r * 1.11, high + 0.27, Math.sin(a) * r * 0.74 - 0.75]), 0.085);
  }

  // 2. Two exhaust stacks, a gear wheel and cables on the back
  for (const side of [-1, 1]) {
    const tall = [4.2, 3.4, 5.0][kind];
    pile.add(barrel(0.52, tall, fine ? 14 : 7), "dark", {at: [side * 1.55, 3.6 + tall / 2, -2.55], turn: [-0.22, 0, side * -0.14]});
    pile.add(barrel(0.66, 0.42, fine ? 14 : 7), "steel", {at: [side * (1.55 + tall * 0.07), 3.55 + tall, -2.55 - tall * 0.11], turn: [-0.22, 0, side * -0.14]});
    if (fine) {
      for (let band = 1; band < 4; band += 1) pile.add(new THREE.TorusGeometry(0.55, 0.07, 5, 16).rotateX(Math.PI / 2), "brass", {at: [side * (1.55 + band * tall * 0.017), 3.6 + (band * tall) / 4.4, -2.55 - band * tall * 0.026], turn: [-0.22, 0, side * -0.14], shade: 0.6});
      addCable(pile, [side * 1.6, 3.6, -2.5], [side * 2.2, 0.7, -0.9], 0.9, 0.17);
      addCable(pile, [side * 2.6, 4.3, -1.4], [side * 1.0, 1.0, -2.4], 0.6, 0.12, "iron");
    }
  }
  pile.add(buildGear(1.25, 0.4, fine ? 16 : 8), "steel", {at: [0, 2.9, -3.05], shade: 0.6});

  // 3. Shoulders: hinge discs, and over them a pauldron of bent iron plates that overlap like a roof, each with its rivets
  for (const side of [-1, 1]) {
    addHinge(pile, side * (SHOULDER.x - 0.55), SHOULDER.y, SHOULDER.z, 1.25, 1.0, fine);
    for (let layer = 0; layer < 3; layer += 1) {
      const wide = 3.6 - layer * 0.35;
      const roof = buildArmour([[-0.15, 0.62 - layer * 0.05], [0.95, 0.42], [1.55, -0.35], [1.62, -0.85], [1.36, -0.85], [0.8, 0.06], [-0.15, 0.26]], wide, {side, bevel: 0.09});
      const at = [side * (SHOULDER.x - 0.05 + layer * 0.55), SHOULDER.y + 1.45 - layer * 0.62, SHOULDER.z];
      const tilt = [0, 0, side * -(0.12 + layer * 0.22)];
      pile.add(roof, layer === 1 ? "steel" : "iron", {at, turn: tilt, shade: layer === 1 ? 0.55 : 0.95});
      if (!fine) continue;
      const lift = new THREE.Quaternion().setFromEuler(new THREE.Euler(...tilt));
      for (let number = 0; number < 5; number += 1) {
        for (const [x, y] of [[0.5, 0.6], [1.45, -0.45]]) {
          const rivet = new THREE.Vector3(side * x, y, -wide / 2 + 0.35 + (number * (wide - 0.7)) / 4).applyQuaternion(lift).add(vA.set(...at));
          pile.add(new THREE.SphereGeometry(0.105, 6, 4), "bright", {at: rivet.toArray()});
        }
      }
      for (const z of [-wide / 2 - 0.02, wide / 2 + 0.02]) pile.add(buildArmour([[0.1, 0.34], [0.9, 0.2], [1.3, -0.4], [0.95, -0.4], [0.7, -0.05], [0.1, 0.05]], 0.16, {side, bevel: 0.05}), "red", {at: [at[0], at[1], at[2] + z], turn: tilt, shade: 0.5});
    }
    if (kind === 0) for (let spike = 0; spike < 3; spike += 1) pile.add(new THREE.ConeGeometry(0.28, 1.25, 6), "steel", {at: [side * (4.3 + spike * 0.5), 6.45 - spike * 0.55, -0.9 + spike * 0.8], turn: [0, 0, side * -0.55]});
  }

  // 4. The drum: an open shell, two hoops, lugs with tension rods, and two struts that hold it
  const turn = new THREE.Quaternion().setFromUnitVectors(Y, normal);
  const place = (along) => centre.clone().addScaledVector(normal, along);
  const put = (geometry, tone, along, more = {}) => pile.add(geometry, tone, {matrix: new THREE.Matrix4().compose(place(along), turn, new THREE.Vector3(1, 1, 1)), ...more});
  put(new THREE.CylinderGeometry(radius + 0.06, radius - 0.14, deep, fine ? 48 : 14, 1, true), kind === 1 ? "steel" : kind === 2 ? "brass" : "red", -deep / 2, {shade: 0.8});
  put(new THREE.CircleGeometry(radius - 0.14, fine ? 32 : 10).rotateX(Math.PI / 2), "dark", -deep);
  put(new THREE.TorusGeometry(radius + 0.2, 0.2, fine ? 8 : 4, fine ? 56 : 14).rotateX(Math.PI / 2), "bright", 0.02, {shade: 0.75});
  put(new THREE.TorusGeometry(radius - 0.02, 0.16, fine ? 8 : 4, fine ? 56 : 14).rotateX(Math.PI / 2), "steel", -deep + 0.1, {shade: 0.7});
  const count = fine ? 14 : 6;
  for (let number = 0; number < count; number += 1) {
    const a = (number / count) * Math.PI * 2 + 0.2;
    const spot = (along, far) => new THREE.Vector3(Math.cos(a) * far, along, Math.sin(a) * far).applyQuaternion(turn).add(centre);
    for (const along of [-0.3, -deep + 0.35]) {
      const at = spot(along, radius + 0.22);
      pile.add(block(fine, 0.34, 0.5, 0.34, 0.08), "steel",{matrix: new THREE.Matrix4().compose(at, turn.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y, -a)), new THREE.Vector3(1, 1, 1))});
    }
    if (fine) {
      const at = spot(-deep / 2, radius + 0.24);
      pile.add(barrel(0.07, deep - 0.5, 6), "bright", {matrix: new THREE.Matrix4().compose(at, turn, new THREE.Vector3(1, 1, 1))});
    }
  }
  if (fine) for (const side of [-1, 1]) addRam(pile, [side * 1.6, 0.5, -0.2], place(-1.5).add(new THREE.Vector3(side * 1.9, -1.1, 0)), 0.26);
  // the inside of the drum, for the view from there: wooden staves bound by two iron rings, bolts, and tension hooks under the hoop
  if (fine) {
    for (const along of [-0.35, -1.25]) put(new THREE.TorusGeometry(radius - 0.14, 0.075, 6, 56).rotateX(Math.PI / 2), "brass", along, {shade: 0.6});
    for (let number = 0; number < 18; number += 1) {
      const a = (number / 18) * Math.PI * 2;
      const spot = (along, far) => new THREE.Vector3(Math.cos(a) * far, along, Math.sin(a) * far).applyQuaternion(turn).add(centre);
      const face = turn.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y, -a));
      pile.add(box(0.14, deep - 0.3, 0.2, 0.05), number % 3 ? "rust" : "iron", {matrix: new THREE.Matrix4().compose(spot(-deep / 2, radius - 0.17), face, new THREE.Vector3(1, 1, 1))});
      for (const along of [-0.35, -1.25, -0.14]) pile.add(new THREE.SphereGeometry(0.075, 6, 4), "bright", {at: spot(along, radius - 0.24).toArray()});
    }
  }
  if (kind === 2) for (const side of [-1, 1]) {
    // the hats: two wide brass discs on arms beside the small drum, and it is these they strike
    addRam(pile, [side * 1.2, 1.0, 1.6], [side * CYMBAL.x, CYMBAL.y - 0.45, CYMBAL.z], 0.14);
    for (const gap of [0, 0.26]) pile.add(new THREE.ConeGeometry(1.55, 0.3, fine ? 30 : 10), "brass", {at: [side * CYMBAL.x, CYMBAL.y - 0.18 + gap, CYMBAL.z], turn: [gap ? 0 : Math.PI, 0, side * -0.14]});
    if (fine) for (const reach of [0.6, 1.1]) pile.add(new THREE.TorusGeometry(reach, 0.04, 4, 30).rotateX(Math.PI / 2), "bright", {at: [side * CYMBAL.x, CYMBAL.y + 0.25 - reach * 0.17, CYMBAL.z], turn: [0, 0, side * -0.14]});
  }

  // 5. A collar under the head
  pile.add(new THREE.TorusGeometry(1.15, 0.3, 6, fine ? 26 : 10).rotateX(Math.PI / 2), "steel", {at: [0, 5.2, 0.15], shade: 0.6});

  return pile.finish(null, {shadow: false}).geometry;
}

function buildHead(kind, fine) {
  const pile = buildPile();
  const dome = [[0.95, 0], [1.22, 0.5], [1.25, 1.25], [1.05, 1.85], [0.6, 2.2], [0.01, 2.34]];
  pile.add(new THREE.LatheGeometry(dome.map(([r, y]) => new THREE.Vector2(r, y)), fine ? 26 : 9), "iron", {size: [1, 1, 1.1]});
  // the brow over the slit, the cheeks under it, the chin
  pile.add(block(fine, 2.3, 0.34, 0.7, 0.12), "steel",{at: [0, 1.38, 1.04], turn: [0.16, 0, 0], shade: 0.75});
  for (const side of [-1, 1]) {
    pile.add(buildArmour([[0, 0], [0.9, 0.2], [0.95, 0.95], [0.12, 0.95]], 0.3, {side, bevel: 0.1}), "steel", {at: [side * 0.08, 0.02, 1.2], turn: [-0.06, side * 0.36, 0], shade: 0.65});
    addHinge(pile, side * 1.27, 0.95, 0.05, 0.5, 0.36, fine);
  }
  pile.add(block(fine, 0.42, 1.0, 0.36, 0.1), "dark",{at: [0, 0.45, 1.34]});
  if (kind === 0) {
    // a ridge of blunt fins
    for (let fin = 0; fin < 5; fin += 1) pile.add(buildProfile([[-0.28, 0], [0.28, 0], [0.04, 0.72 - Math.abs(fin - 2) * 0.1], [-0.26, 0.6 - Math.abs(fin - 2) * 0.1]], 0.3, {bevel: 0.08}), "steel", {at: [0, 2.24 - Math.abs(fin - 2) * 0.16, 0.88 - fin * 0.44]});
  } else if (kind === 1) {
    pile.add(buildProfile([[1.1, 0], [0.6, 0.85], [-0.5, 1.5], [-1.45, 1.7], [-0.9, 0.7], [-1.2, -0.2]], 0.22, {bevel: 0.07}), "red", {at: [0, 1.85, 0], shade: 0.9});
  } else {
    for (const side of [-1, 1]) for (let pipe = 0; pipe < 3; pipe += 1) {
      pile.add(barrel(0.15, 1.5 - pipe * 0.34, fine ? 8 : 5), "brass", {at: [side * (0.45 + pipe * 0.34), 2.45 - pipe * 0.26, -0.45 - pipe * 0.1], turn: [-0.35, 0, side * -0.18]});
    }
  }
  if (fine) {
    addRivets(pile, ringPoints(16, (a) => [Math.cos(a) * 1.27, 0.55, Math.sin(a) * 1.39]), 0.085, "bright");
    for (const side of [-1, 1]) for (let rib = 0; rib < 3; rib += 1) pile.add(box(0.12, 0.42, 0.14, 0.05), "dark", {at: [side * (0.45 + rib * 0.22), 0.45, 1.46 - rib * 0.1], turn: [0, side * 0.36, 0]});
  }

  return pile.finish(null, {shadow: false}).geometry;
}

function buildUpper(fine) {
  const pile = buildPile();
  pile.add(lathe([[0.01, 0], [0.78, 0.1], [0.92, 0.9], [0.62, 2.4], [0.7, UPPER], [0.01, UPPER]], fine ? 18 : 7), "iron");
  pile.add(buildProfile([[0.4, 0], [1.55, 0.25], [2.3, 0.05], [2.25, -0.3], [0.45, -0.35]], 1.5, {bevel: 0.14}), "steel", {at: [0, 0.82, 0.3], shade: 0.65});
  if (fine) {
    addRam(pile, [0, -0.85, 0.3], [0, -0.8, 2.9], 0.24);
    addCable(pile, [0.55, -0.2, 0.2], [0.55, -0.2, 3.0], 0.55, 0.11);
    for (const z of [1.0, 2.35]) pile.add(new THREE.TorusGeometry(z < 2 ? 0.88 : 0.68, 0.09, 5, 24), "bright", {at: [0, 0, z], shade: 0.6});
  }

  return pile.finish(null, {shadow: false}).geometry;
}

// forearm and hammer: the head's middle sits at the far end, so the hand is put where the hammer strikes
function buildFore(fine) {
  const pile = buildPile();
  addHinge(pile, 0, 0, 0, 0.78, 1.5, fine);
  pile.add(lathe([[0.55, 0.1], [0.95, 0.8], [1.02, 1.7], [0.7, 2.7], [0.5, 3.0], [0.5, FORE - 0.4], [0.01, FORE - 0.4]], fine ? 18 : 7), "iron");
  for (const side of [-1, 1]) pile.add(buildProfile([[0.5, 0.12], [1.2, 0.34], [2.5, 0.08], [2.3, -0.24], [0.7, -0.3]], 0.34, {bevel: 0.1}), "steel", {at: [side * 0.92, 0, 0.15], shade: 0.7});
  pile.add(new THREE.TorusGeometry(0.64, 0.22, 6, fine ? 22 : 8), "bright", {at: [0, 0, 2.95], shade: 0.6});
  // the head of the hammer: a drum of iron across the arm, hooped, with a bright striking face below and a spike above
  const across = {turn: [0, 0, Math.PI / 2]};
  pile.add(barrel(HAMMER - 0.1, 2.5, fine ? 24 : 9), "iron", {at: [0, 0, FORE], ...across});
  for (const side of [-1, 1]) {
    pile.add(barrel(HAMMER, 0.34, fine ? 24 : 9), "steel", {at: [side * 0.86, 0, FORE], ...across});
    pile.add(new THREE.SphereGeometry(HAMMER - 0.16, fine ? 18 : 7, fine ? 7 : 4, 0, Math.PI * 2, 0, Math.PI / 2), "bright", {at: [side * 1.24, 0, FORE], turn: [0, 0, side * -Math.PI / 2], size: [1, 0.55, 1], shade: 0.65});
    if (fine) addRivets(pile, ringPoints(10, (a) => [side * 0.86, Math.sin(a) * HAMMER, FORE + Math.cos(a) * HAMMER]), 0.1, "bright");
  }
  pile.add(new THREE.TorusGeometry(HAMMER - 0.04, 0.1, 5, fine ? 30 : 10).rotateY(Math.PI / 2), "red", {at: [0, 0, FORE]});

  return pile.finish(null, {shadow: false}).geometry;
}

function buildThigh(fine) {
  const pile = buildPile();
  pile.add(lathe([[0.01, 0], [0.85, 0.15], [1.05, 0.95], [0.7, 2.6], [0.66, THIGH], [0.01, THIGH]], fine ? 18 : 7), "iron", {size: [1, 1.08, 1]});
  // the guard: two wings that meet in a ridge, with overlapping bands across them
  for (const side of [-1, 1]) {
    pile.add(buildArmour([[0, 0.62], [0.55, 0.36], [0.95, -0.15], [0.78, -0.3], [0.42, 0.12], [0, 0.3]], 2.35, {side, bevel: 0.08}), "iron", {at: [0, 0.78, 1.5]});
  }
  for (const [z, wide] of [[0.55, 1.08], [1.45, 0.98], [2.35, 0.84]]) {
    for (const side of [-1, 1]) pile.add(buildArmour([[0, 0.8], [0.58 * wide, 0.54], [1.02 * wide, -0.08], [0.9 * wide, -0.14], [0.54 * wide, 0.4], [0, 0.62]], 0.34, {side, bevel: 0.07}), "steel", {at: [0, 0.78, z], turn: [-0.05, 0, 0], shade: 0.6});
    if (fine) addRivets(pile, [-0.45, 0.45, -0.85, 0.85].map((x) => [x * wide, 0.78 + 0.8 - Math.abs(x) * 0.55 * (Math.abs(x) > 0.6 ? 1.25 : 0.8), z]), 0.1, "bright");
  }
  if (fine) {
    for (const side of [-1, 1]) addRam(pile, [side * 1.02, -0.1, 0.35], [side * 0.82, -0.2, 2.95], 0.2);
    addCable(pile, [0.2, -0.95, 0.4], [0.2, -0.75, 3.0], 0.4, 0.14);
  }

  return pile.finish(null, {shadow: false}).geometry;
}

function buildShin(fine) {
  const pile = buildPile();
  addHinge(pile, 0, 0, 0, 0.82, 1.75, fine);
  pile.add(lathe([[0.01, 0.1], [0.66, 0.2], [0.78, 1.0], [0.56, 2.45], [0.82, 2.75], [0.86, SHIN], [0.01, SHIN]], fine ? 18 : 7), "iron");
  // the knee cap and the guard in front (the leg's +y looks forward)
  // the greave: a shield with a keel, wide at the knee, forked above the ankle; a knee cap of three plates
  for (const side of [-1, 1]) pile.add(buildArmour([[0, 0.55], [0.62, 0.3], [0.92, -0.2], [0.74, -0.28], [0.45, 0.08], [0, 0.26]], 2.1, {side, bevel: 0.08}), "iron", {at: [0, 0.76, 1.55]});
  pile.add(buildProfile([[-0.62, -0.1], [0.05, 0.66], [0.75, 0.2], [0.35, -0.22]], 1.5, {bevel: 0.14}), "steel", {at: [0, 0.82, 0.12], shade: 0.7});
  pile.add(buildProfile([[0.2, 0], [0.75, 0.32], [1.15, 0.0], [0.7, -0.1]], 1.72, {bevel: 0.08}), "iron", {at: [0, 0.84, 0.1]});
  pile.add(box(0.24, 0.24, 2.0, 0.07), "steel", {at: [0, 1.34, 1.65], shade: 0.7});
  if (fine) {
    for (const side of [-1, 1]) addRivets(pile, [0.75, 1.2, 1.65, 2.1, 2.5].map((z) => [side * 0.55, 1.18, z]), 0.085, "bright");
    pile.add(new THREE.ConeGeometry(0.28, 0.8, 8), "bright", {at: [0, 1.62, 0.3], shade: 0.7});
    addRam(pile, [0, -0.95, 0.35], [0, -0.75, 2.75], 0.24);
    for (const z of [1.55, 2.75]) pile.add(new THREE.TorusGeometry(z < 2 ? 0.78 : 0.86, 0.09, 5, 24), "brass", {at: [0, 0, z], shade: 0.55});
  }

  return pile.finish(null, {shadow: false}).geometry;
}

function buildFoot(fine) {
  const pile = buildPile();
  addHinge(pile, 0, 0, 0, 0.62, 1.5, fine);
  pile.add(buildProfile([[-1.0, -0.6], [-0.85, 0.3], [0.45, 0.42], [1.25, -0.05], [1.7, -0.45], [1.7, -0.6]], 1.7, {bevel: 0.16}), "iron");
  pile.add(block(fine, 1.96, 0.36, 3.1, 0.12), "dark", {at: [0, -ANKLE + 0.2, 0.3]});
  for (const [z, high] of [[1.7, 0.56], [1.05, 0.8]]) pile.add(block(fine, 1.82, high, 0.5, 0.18), "steel",{at: [0, -ANKLE + 0.34 + high / 2, z], turn: [-0.3, 0, 0], shade: 0.65});
  pile.add(new THREE.ConeGeometry(0.34, 1.0, 8), "steel", {at: [0, -0.35, -1.45], turn: [-2.0, 0, 0]});
  if (fine) for (const side of [-1, 1]) addRivets(pile, [-0.9, -0.2, 0.5, 1.2, 1.7].map((z) => [side * 0.98, -ANKLE + 0.24, z]), 0.11, "bright");

  return pile.finish(null, {shadow: false}).geometry;
}

// Every part's geometry for one level of detail
export function buildPartDict(fine) {
  return {pelvis: [buildPelvis(fine)], chest: [0, 1, 2].map((kind) => buildChest(kind, fine)), head: [0, 1, 2].map((kind) => buildHead(kind, fine)),
          upper: [buildUpper(fine)], fore: [buildFore(fine)], thigh: [buildThigh(fine)], shin: [buildShin(fine)], foot: [buildFoot(fine)]};
}

// The slit of light in the helmet, in the head's measure
export function buildSlit() {
  const wide = box(1.62, 0.2, 0.16, 0.06).translate(0, 1.12, 1.33);
  return wide;
}

// The brass plate with the name, riveted on the lower rim of a drum: in the chest's measure
export function buildNamePlate() {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, {width: 512, height: 128});
  const pen = canvas.getContext("2d");
  const shade = pen.createLinearGradient(0, 0, 0, 128);
  for (const [at, hex] of [[0, "#e9c57a"], [0.45, "#a57b36"], [0.7, "#c79c52"], [1, "#6b4b1d"]]) shade.addColorStop(at, hex);
  pen.fillStyle = shade;
  pen.fillRect(0, 0, 512, 128);
  pen.strokeStyle = "#4b3414";
  pen.lineWidth = 7;
  pen.strokeRect(10, 10, 492, 108);
  pen.fillStyle = "#2a1a06";
  pen.font = "900 70px 'Arial Black', Arial";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", 256, 68);
  for (const x of [34, 478]) {
    pen.beginPath();
    pen.arc(x, 64, 12, 0, Math.PI * 2);
    pen.fillStyle = "#f2d796";
    pen.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const radius = DRUM.radius + 0.52;
  const sweep = 1.3;
  const geometry = new THREE.CylinderGeometry(radius, radius, 0.92, 32, 1, true, -sweep / 2, sweep);    // bent like the hoop, turned in `drum`'s frame
  const plate = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({map, metalness: 0.5, roughness: 0.36, emissive: 0x8a6a30, emissiveMap: map, side: THREE.DoubleSide}));
  const turn = new THREE.Quaternion().setFromUnitVectors(Y, DRUM.normal);
  plate.position.copy(DRUM.centre).addScaledVector(DRUM.normal, -0.78);
  plate.quaternion.copy(turn);
  plate.updateMatrix();
  plate.matrixAutoUpdate = false;

  return plate;
}

const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();

// the matrix of a part whose +z runs from `from` towards `to`, its +y as near `hint` as it can
function aim(into, from, to, hint) {
  way.subVectors(to, from).normalize();
  side.crossVectors(hint, way);
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
  side.normalize();
  up.crossVectors(way, side);
  return into.makeBasis(side, up, way).setPosition(from);
}

// Two bones from `root` to `end`, the joint pushed towards `pole`: gives where the joint is
function bend(into, root, end, first, second, pole) {
  way.subVectors(end, root);
  const far = clamp(way.length(), Math.abs(first - second) + 0.02, first + second - 0.02);
  way.normalize();
  end.copy(root).addScaledVector(way, far);
  const along = (first * first - second * second + far * far) / (2 * far);
  const out = Math.sqrt(Math.max(0, first * first - along * along));
  side.copy(pole).addScaledVector(way, -pole.dot(way)).normalize();
  return into.copy(root).addScaledVector(way, along).addScaledVector(side, out);
}

// Where a hammer is, in the chest's measure, mirrored by `hand` (-1 left, 1 right). `lift` 0 on the skin, 0.5 waiting, 1 wound up
export function placeHammer(into, hand, lift, kind = 0) {
  if (lift <= 0.5) into.lerpVectors(kind === 2 ? CYMBAL_HIT : CONTACT, WAIT, lift * 2);
  else into.lerpVectors(WAIT, WOUND, lift * 2 - 1);
  into.x = hand * (lift <= 0.5 ? mix(STRIKE_WIDE[kind], WAIT.x, lift * 2) : into.x);
  into.z += Math.sin(Math.PI * lift) * 0.7;
  return into;
}

export const buildPose = () => PARTS.map(() => new THREE.Matrix4()).concat([new THREE.Matrix4()]);    // the last is the drum's skin

const chestMatrix = new THREE.Matrix4(), headMatrix = new THREE.Matrix4(), turnBy = new THREE.Quaternion(), euler = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3(), hammer = new THREE.Vector3(), hip = new THREE.Vector3(), knee = new THREE.Vector3(), ankle = new THREE.Vector3();
const skinTurn = new THREE.Quaternion().setFromUnitVectors(Y, DRUM.normal);
const skinLocal = KIND_DRUM.map((wide) => new THREE.Matrix4().compose(DRUM.centre, skinTurn, new THREE.Vector3(wide, 1, wide)));

// Fills `matrixList` (see `buildPose`) in the drummer's own measure. state: lift [left, right] of the hammers, wake 0..1, drop (how far the
// hips sink), lean, twist, nod, feet [[y, z], [y, z]] of the ankles (z from the drummer's middle, y above the ground)
export function pose(matrixList, {kind = 0, lift = [0.5, 0.5], wake = 1,drop = 0, lean = 0, twist = 0, nod = 0, feet = [[0, 0], [0, 0]], wide = FOOT_WIDE} = {}) {
  const sleep = 1 - wake;
  const sink = drop + sleep * 2.7;
  const hipHigh = HIP_HIGH - sink;

  // 1. Hips and chest
  matrixList[0].makeTranslation(0, hipHigh, 0);
  euler.set(lean + sleep * 0.34, twist, 0, "YXZ");
  chestMatrix.compose(vC.set(0, CHEST_HIGH - sink, sleep * 0.2), turnBy.setFromEuler(euler), one);
  matrixList[1].copy(chestMatrix);
  headMatrix.compose(vA.set(0, 5.2, 0.3), turnBy.setFromEuler(euler.set(nod + sleep * 0.6 - lean * 0.6, -twist * 0.6, 0, "YXZ")), one);
  matrixList[2].multiplyMatrices(chestMatrix, headMatrix);

  // 2. Arms: the shoulder goes with the chest, the hammer goes where the lift says
  for (const [number, hand] of [[0, -1], [1, 1]]) {
    shoulder.set(hand * SHOULDER.x, SHOULDER.y, SHOULDER.z).applyMatrix4(chestMatrix);
    placeHammer(hammer, hand, lift[number], kind);
    if (sleep > 0) hammer.lerp(vA.set(hand * ASLEEP.x, ASLEEP.y, ASLEEP.z), sleep);
    hammer.applyMatrix4(chestMatrix);
    bend(elbow, shoulder, hammer, UPPER, FORE, vB.set(hand * 1, -0.45, -0.55));
    aim(matrixList[3 + number], shoulder, elbow, Y);
    aim(matrixList[5 + number], elbow, hammer, Y);
  }

  // 3. Legs: the knee goes forward, the foot stays flat on its spot
  for (const [number, hand] of [[0, -1], [1, 1]]) {
    hip.set(hand * 1.75, hipHigh - 0.1, 0);
    ankle.set(hand * wide, ANKLE + feet[number][0], feet[number][1]);
    bend(knee, hip, ankle, THIGH, SHIN, vB.set(hand * 0.25, 0, 1));
    aim(matrixList[7 + number], hip, knee, Z);
    aim(matrixList[9 + number], knee, ankle, Z);
    matrixList[11 + number].makeTranslation(ankle.x, ankle.y, ankle.z);
  }
  matrixList[13].multiplyMatrices(chestMatrix, skinLocal[kind]);

  return matrixList;
}
