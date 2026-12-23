// The beast of "Devour": a wolf's shoulders and a crocodile's jaw built from scrap. It faces +z, stands on y = 0, and its withers are about 10
// units high; the world is what changes size round it. `show(pose)` puts head, neck, body, legs and tail where the pose says, so any moment is
// drawn alone. The legs bend at real joints: elbow back, knee forward, hock back.
import * as THREE from "three";
import {UP, addCable, addChain, addRam, addRod, addScrapSkin, box, buildForm, buildGear, buildMetalMaterial, buildPile, buildPlate, buildSaw, buildTooth, pickPlate, span} from "./maw-parts.js";
import {buildGlow} from "./maw-places.js";
import {clamp, mix} from "./song.js";

export const CHEST_Y = 7.2;                 // the middle of the body above the ground
export const BODY_Z = -1;                   // the body turns about this place
export const HEAD_REST = new THREE.Vector3(0, 10.6, 9.6);
const JAW_AT = new THREE.Vector3(0, -0.15, -0.1);
export const MOUTH = new THREE.Vector3(0, -0.75, 4.7);        // in the head: where what it bites is held
const SHOULDER = [2.55, -0.5, 4.1], HIP = [2.0, -0.1, -4.1];        // in the body: where the legs hang, the right side (+x)
const FORE = {upper: 3.7, lower: 3.5, meta: 1.7, lean: -0.22};
const HIND = {upper: 3.6, lower: 3.5, meta: 2.5, lean: -0.5};
export const PAW_REST = [[2.9, 3.6], [-2.9, 3.6], [2.6, -5.0], [-2.6, -5.0]];        // x, z of the feet: front right, front left, hind right, hind left
const NECK_PARTS = 9;
const TAIL_PARTS = 9;

const torsoSections = [
  {z: -6.6, w: 0.5, y: 0.5, top: 0.6, bot: 0.6},
  {z: -5.2, w: 1.9, y: 0.25, top: 1.7, bot: 1.4},
  {z: -3.4, w: 1.9, y: 0.2, top: 1.45, bot: 1.2},
  {z: -1.4, w: 1.55, y: 0.2, top: 1.25, bot: 1.0},
  {z: 1.0, w: 2.6, y: 0.0, top: 2.0, bot: 2.7},
  {z: 3.2, w: 3.05, y: 0.2, top: 3.1, bot: 3.2},
  {z: 5.0, w: 2.3, y: 0.2, top: 2.5, bot: 2.4},
  {z: 6.3, w: 1.2, y: 0.6, top: 1.2, bot: 1.0},
];

const headSections = [
  {z: -1.4, w: 1.0, y: 0.5, top: 0.9, bot: 0.6},
  {z: 0.0, w: 2.15, y: 0.55, top: 1.35, bot: 0.55},
  {z: 1.6, w: 1.95, y: 0.5, top: 1.45, bot: 0.45},
  {z: 3.0, w: 1.15, y: 0.25, top: 0.85, bot: 0.25},
  {z: 4.6, w: 0.92, y: 0.15, top: 0.62, bot: 0.2},
  {z: 6.0, w: 1.02, y: 0.18, top: 0.7, bot: 0.24},
  {z: 7.0, w: 0.55, y: 0.05, top: 0.45, bot: 0.18},
];

const jawSections = [
  {z: -0.6, w: 1.7, y: -0.6, top: 0.4, bot: 0.8},
  {z: 1.0, w: 1.55, y: -0.65, top: 0.2, bot: 0.75},
  {z: 3.0, w: 0.98, y: -0.62, top: 0.16, bot: 0.5},
  {z: 5.0, w: 0.8, y: -0.56, top: 0.16, bot: 0.4},
  {z: 6.5, w: 0.56, y: -0.45, top: 0.14, bot: 0.3},
];

// the eye: a headlamp with its glass ribs and the hot wire
function paintEye() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 256, height: 256});
  const pen = canvas.getContext("2d");
  const glow = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
  glow.addColorStop(0, "#fff6d0"); glow.addColorStop(0.16, "#ffd35a"); glow.addColorStop(0.42, "#ff7a0a"); glow.addColorStop(0.75, "#b32a00"); glow.addColorStop(1, "#2a0500");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 256, 256);
  pen.strokeStyle = "rgba(60,8,0,0.45)";
  pen.lineWidth = 4;
  for (let r = 34; r < 128; r += 17) { pen.beginPath(); pen.arc(128, 128, r, 0, Math.PI * 2); pen.stroke(); }
  for (let x = 20; x < 256; x += 22) { pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x, 256); pen.lineWidth = 2; pen.stroke(); }
  pen.fillStyle = "#180200";                      // the slit that makes it a hunter's eye
  pen.beginPath(); pen.ellipse(128, 128, 9, 74, 0, 0, Math.PI * 2); pen.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildHead(random, material, glowMaterial) {
  const group = new THREE.Group();
  const skull = buildForm(headSections, 0.66);
  const pile = buildPile();
  const q = Math.PI / 2;
  // the upper jaw and skull: iron under, plates over
  addScrapSkin(pile, skull, random, {z0: -1.4, z1: 2.6, a0: -0.35, a1: Math.PI + 0.35, rows: 3, around: 6, thick: 0.16, tone: (row, c) => (c === 3 && row > 0 ? "red" : null)});
  addScrapSkin(pile, skull, random, {z0: 2.4, z1: 7.0, a0: -0.3, a1: Math.PI + 0.3, rows: 5, around: 4, thick: 0.13, lift: 0, tone: (row, c) => ["iron", "steel", "steel", "iron"][c] ?? "dark"});
  pile.add(buildPlate(skull.surface, -1.4, 7.0, -0.35, Math.PI + 0.35, {thick: 0.05, lift: -0.1, nu: 16, nv: 12}), "dark");
  // the roof of the mouth
  pile.add(box(2.0, 0.16, 5.6), "dark", {at: [0, -0.02, 3.0], size: [0.75, 1, 1]});
  for (let k = 0; k < 9; k += 1) pile.add(box(1.5 - k * 0.07, 0.12, 0.2), "iron", {at: [0, -0.14, 0.9 + k * 0.62]});
  // brow: a heavy blade of steel over each eye, low toward the nose so it glares
  for (const side of [-1, 1]) {
    // three overlapping leaves of a truck spring, and hooks on the outer edge
    for (let k = 0; k < 3; k += 1) pile.add(box(1.5 - k * 0.3, 0.17, 2.7 - k * 0.55, 0.07), k === 1 ? "iron" : "rust", {at: [side * (1.8 + k * 0.04), 1.82 + k * 0.17, 1.35 - k * 0.32], turn: [0.2, -side * 0.34, -side * 0.45]});
    for (let k = 0; k < 4; k += 1) pile.add(buildTooth(0.7 - k * 0.09, 0.2, {hook: -0.6, flat: 0.35}), "bright", {at: [side * (2.3 - k * 0.1), 1.72 + k * 0.11, 2.25 - k * 0.62], turn: [-0.75, 0, -side * 0.8]});
    pile.add(box(1.3, 0.3, 1.2), "dark", {at: [side * 1.5, 1.58, 0.6], turn: [0.1, -side * 0.3, -side * 0.42]});
    pile.add(box(0.35, 0.9, 2.2), "iron", {at: [side * 2.0, 0.75, 0.5], turn: [0.1, -side * 0.18, side * 0.14]});
    // cheek plate and the great gear the jaw hangs on
    pile.add(buildGear(1.12, 0.42, 13), "iron", {at: [side * 2.02, -0.2, -0.1], turn: [0, q, 0]});
    pile.add(buildGear(0.62, 0.62, 9), "brass", {at: [side * 2.05, -0.2, -0.1], turn: [0.2, q, 0]});
    pile.add(new THREE.CylinderGeometry(0.2, 0.2, 0.9, 10), "bright", {at: [side * 2.1, -0.2, -0.1], turn: [0, 0, q]});
    // ears: two cut blades of an old mower, swept back
    const ear = new THREE.Shape();
    ear.moveTo(-0.7, 0); ear.lineTo(0.7, 0); ear.quadraticCurveTo(0.1, 1.3, -1.5, 2.9); ear.quadraticCurveTo(-0.55, 1.4, -0.7, 0);
    const earShape = new THREE.ExtrudeGeometry(ear, {depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1}).rotateY(-q);
    pile.add(earShape, "steel", {at: [side * 1.35, 1.65, -0.5], turn: [-0.2, 0, -side * 0.42]});
    pile.add(earShape, "rust", {at: [side * 1.18, 1.6, -0.3], turn: [-0.3, 0, -side * 0.32], size: [1.2, 0.62, 0.7]});
    // nostrils: two short pipes on the tip of the snout
    pile.add(new THREE.TorusGeometry(0.24, 0.1, 8, 14), "bright", {at: [side * 0.42, 0.86, 6.35], turn: [-q + 0.25, 0, 0]});
    pile.add(new THREE.CircleGeometry(0.2, 12), "rubber", {at: [side * 0.42, 0.87, 6.36], turn: [-q + 0.25, 0, 0]});
    // a cable from brow to snout
    addCable(pile, [side * 1.9, 1.1, 0.2], [side * 0.9, 0.7, 4.4], -0.35, 0.09);
    addCable(pile, [side * 1.6, 1.7, -0.6], [side * 1.2, 0.9, -2.4], -0.5, 0.14, "red");
  }
  // a ridge of small blades along the snout
  for (let k = 0; k < 7; k += 1) pile.add(buildTooth(0.55 - k * 0.04, 0.24, {hook: -0.6, flat: 0.3}), "bright", {at: [0, 1.0 + (k < 2 ? 0.75 - k * 0.35 : 0) - k * 0.03, 2.2 + k * 0.6]});
  // the upper teeth: excavator teeth, long ones at the front and two great fangs
  for (const side of [-1, 1]) {
    for (let k = 0; k < 10; k += 1) {
      const z = 1.0 + k * 0.6;
      const long = (k === 7 ? 1.55 : k === 3 ? 1.15 : 0.55 + random() * 0.3) * (k % 2 ? 0.85 : 1);
      const w = skull.read(z, "w") * 0.83;
      pile.add(buildTooth(long, long * 0.27, {hook: 0.28}), "bright", {at: [side * w, 0.02, z], turn: [Math.PI, 0, side * 0.08]});
      pile.add(box(0.34, 0.24, 0.46, 0.06), "iron", {at: [side * w, 0.05, z]});
    }
  }
  for (let k = -1; k <= 1; k += 1) pile.add(buildTooth(0.8, 0.22, {hook: 0.2}), "bright", {at: [k * 0.34, -0.05, 6.85 - Math.abs(k) * 0.15], turn: [Math.PI, 0, 0]});
  group.add(pile.finish(material));

  // the lower jaw
  const jaw = new THREE.Group();
  jaw.position.copy(JAW_AT);
  const under = buildForm(jawSections, 0.7);
  const low = buildPile();
  addScrapSkin(low, under, random, {a0: Math.PI - 0.1, a1: Math.PI * 2 + 0.1, rows: 5, around: 4, thick: 0.13, lift: 0, tone: (row, c) => (row === 1 && (c === 0 || c === 3) ? "yellow" : ["iron", "steel", "iron", "dark"][(row + c) % 4])});
  low.add(buildPlate(under.surface, -0.6, 6.5, Math.PI - 0.1, Math.PI * 2 + 0.1, {thick: 0.05, lift: -0.08, nu: 12, nv: 8}), "dark");
  low.add(box(1.6, 0.14, 5.4), "dark", {at: [0, -0.62, 2.9], size: [0.8, 1, 1]});
  for (const side of [-1, 1]) {
    addRod(low, [side * 1.65, -0.45, -0.3], [side * 0.5, -0.4, 6.4], 0.2, "iron");
    for (let k = 0; k < 10; k += 1) {
      const z = 1.3 + k * 0.56;
      const long = (k === 8 ? 1.3 : k === 4 ? 1.0 : 0.45 + random() * 0.28) * (k % 2 ? 1 : 0.85);
      const w = under.read(z, "w") * 0.82;
      low.add(buildTooth(long, long * 0.27, {hook: -0.24}), "bright", {at: [side * w, -0.45, z], turn: [0, 0, -side * 0.12]});
    }
    addChain(low, [side * 1.5, -1.1, 0.4], [side * 0.9, -1.0, 3.4], 0.7, 0.17);
  }
  for (let k = -1; k <= 1; k += 1) low.add(buildTooth(0.7, 0.2, {hook: -0.2}), "bright", {at: [k * 0.34, -0.45, 6.45]});
  jaw.add(low.finish(material));
  group.add(jaw);

  // the throat: a furnace seen when the jaw opens
  const throat = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {t: {value: 0}, power: {value: 1}},
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t, power; varying vec2 vUv;
      void main() { vec2 p = vUv * 2.0 - 1.0; float r = length(p); float turn = atan(p.y, p.x);
        float flame = 0.6 + 0.4 * sin(turn * 7.0 + t * 9.0 + sin(r * 11.0 - t * 14.0) * 1.6);
        vec3 colour = mix(vec3(2.4, 1.25, 0.3), vec3(0.75, 0.06, 0.0), clamp(r * 1.35 * (1.2 - flame * 0.35), 0.0, 1.0));
        gl_FragColor = vec4(colour * power, clamp((1.0 - r) * 3.0, 0.0, 1.0)); }`}));
  throat.position.set(0, -0.35, 0.55);
  group.add(throat);
  const throatLight = new THREE.PointLight(0xff5a10, 0, 14, 1.2);
  throatLight.position.set(0, -0.5, 2.2);
  group.add(throatLight);

  // the two lamps: a ring of steel, a mirror cup and the glass that burns
  const eyeMaterial = new THREE.MeshBasicMaterial({map: paintEye(), toneMapped: false});
  const halo = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {power: {value: 1}},
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; vec4 mid = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); float size = length(modelMatrix[0].xyz);
      gl_Position = projectionMatrix * (mid + vec4(position.xy * size, 0.7, 0.0)); }`,
    fragmentShader: `uniform float power; varying vec2 vUv;
      void main() { vec2 p = vUv * 2.0 - 1.0; float r = length(p); float glow = pow(max(0.0, 1.0 - r), 2.6);
        float ray = pow(max(0.0, 1.0 - abs(p.y) * 14.0), 2.0) * max(0.0, 1.0 - abs(p.x));
        gl_FragColor = vec4(vec3(1.0, 0.42, 0.05) * (glow * 0.6 + ray * 0.35) * power, 1.0); }`});
  const lamps = [];
  for (const side of [-1, 1]) {
    const lamp = new THREE.Group();
    lamp.position.set(side * 2.05, 1.02, 1.8);
    lamp.rotation.set(-0.06, side * 0.62, 0);
    lamp.scale.setScalar(1.12);
    const casing = buildPile();
    casing.add(new THREE.TorusGeometry(0.6, 0.15, 10, 28), "bright", {at: [0, 0, 0.14]});
    casing.add(new THREE.TorusGeometry(0.78, 0.13, 8, 28), "iron", {at: [0, 0, -0.02]});
    casing.add(new THREE.CylinderGeometry(0.66, 0.45, 0.9, 24, 1, true), "steel", {at: [0, 0, -0.34], turn: [Math.PI / 2, 0, 0]});
    for (let k = 0; k < 8; k += 1) casing.add(new THREE.SphereGeometry(0.09, 6, 4), "brass", {at: [Math.cos(k * 0.785) * 0.78, Math.sin(k * 0.785) * 0.78, 0.1]});
    for (const y of [0.2, -0.24]) casing.add(box(1.3, 0.07, 0.08, 0.02), "iron", {at: [0, y * 1.7, 0.36]});        // the guard wires
    lamp.add(casing.finish(material));
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.8, 32, 10, 0, Math.PI * 2, 0, 0.82), eyeMaterial);
    const uv = glass.geometry.attributes.uv, spots = glass.geometry.attributes.position;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + spots.getX(i) / 1.17, 0.5 - spots.getZ(i) / 1.17);
    glass.rotation.x = Math.PI / 2;
    glass.position.z = -0.42;
    lamp.add(glass);
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), halo);
    shine.scale.setScalar(2.1);
    shine.position.z = 0.3;
    lamp.add(shine);
    group.add(lamp);
    lamps.push({lamp, shine});
  }

  return {group, jaw, throat, throatLight, lamps, eyeMaterial, halo};
}

// One part of a limb, unit long along -y from its joint: beams, a ram, plates, a gear at the joint
function buildLimb(random, material, length, top, bottom, {tone, gear = true, ram = true, plates = true} = {}) {
  const pile = buildPile();
  const sections = [{z: 0, w: top, y: 0, top: top * 1.25, bot: top * 1.25}, {z: length * 0.35, w: top * 1.08, y: 0, top: top * 1.35, bot: top * 1.2},
    {z: length * 0.75, w: (top + bottom) * 0.45, y: 0, top: (top + bottom) * 0.5, bot: (top + bottom) * 0.5}, {z: length, w: bottom, y: 0, top: bottom, bot: bottom}];
  const form = buildForm(sections, 0.72);
  const lay = new THREE.Matrix4().makeRotationX(Math.PI / 2);        // the form's z runs down the limb
  const skin = buildPile();
  if (plates) {
    addScrapSkin(skin, form, random, {a0: -0.9, a1: Math.PI + 0.9, rows: 2, around: 4, thick: 0.14, z0: 0.05, z1: length * 0.95, tone});
    addScrapSkin(skin, form, random, {a0: Math.PI + 0.9, a1: Math.PI * 2 - 0.9, rows: 2, around: 2, thick: 0.1, lift: -0.06, z0: 0.15, z1: length * 0.8, tone: () => "iron", bolts: false});
  }
  const sheet = skin.finish(material);
  pile.add(sheet.geometry.attributes.position.count ? sheet.geometry : box(0.01, 0.01, 0.01), "steel", {matrix: lay});
  // keep the plates' own colours
  const group = new THREE.Group();
  sheet.geometry.applyMatrix4(lay);
  group.add(sheet);
  const core = buildPile();
  addRod(core, [0, 0, 0], [0, -length, 0], (top + bottom) * 0.24, "dark");
  addRod(core, [top * 0.55, -length * 0.1, -top * 0.3], [bottom * 0.5, -length * 0.95, -bottom * 0.3], bottom * 0.22, "iron");
  if (ram) addRam(core, [0, -length * 0.08, -top * 1.3], [0, -length * 0.86, -bottom * 1.05], bottom * 0.3);
  addCable(core, [-top * 0.6, -0.2, -top * 0.7], [-bottom * 0.5, -length + 0.2, -bottom * 0.5], -0.1, 0.11, random() < 0.5 ? "red" : "rubber");
  if (gear) {
    core.add(buildGear(top * 0.98, top * 2.35, 11), "iron", {turn: [0, Math.PI / 2, 0]});
    core.add(new THREE.CylinderGeometry(top * 0.34, top * 0.34, top * 2.75, 12), "bright", {turn: [0, 0, Math.PI / 2]});
  }
  group.add(core.finish(material));

  return group;
}

// A paw: a flat heavy pad and three toes with bucket teeth for claws. Its joint is `0.75` above the ground
function buildPaw(random, material, size) {
  const pile = buildPile();
  pile.add(box(1.7, 0.7, 1.6, 0.3), "iron", {at: [0, -0.32, 0.25]});
  pile.add(box(1.4, 0.4, 1.0, 0.2), pickPlate(random), {at: [0, 0.08, 0.15], turn: [0.2, 0, 0]});
  pile.add(new THREE.CylinderGeometry(0.4, 0.4, 1.7, 10), "bright", {turn: [0, 0, Math.PI / 2]});
  for (let k = -1; k <= 1; k += 1) {
    const x = k * 0.62;
    pile.add(box(0.52, 0.55, 1.15, 0.2), "steel", {at: [x, -0.42, 1.28 - Math.abs(k) * 0.18], turn: [0.12, k * 0.14, 0]});
    pile.add(new THREE.CylinderGeometry(0.2, 0.2, 0.62, 8), "dark", {at: [x, -0.32, 1.0], turn: [0, 0, Math.PI / 2]});
    pile.add(buildTooth(0.95, 0.27, {hook: 0.45}), "bright", {at: [x * 1.1, -0.42, 1.75 - Math.abs(k) * 0.18], turn: [1.65, k * 0.14, 0]});
  }
  pile.add(buildTooth(0.7, 0.2, {hook: 0.4}), "bright", {at: [0, -0.15, -0.55], turn: [-2.1, 0, 0]});
  const mesh = pile.finish(material);
  mesh.geometry.scale(size, size, size);

  return mesh;
}

export function buildBeast(random) {
  const uniforms = {seam: {value: 0}, seamColour: {value: new THREE.Color(1.6, 0.55, 0.12)}};
  const material = buildMetalMaterial(uniforms);
  const group = new THREE.Group();

  // ---- the trunk ----
  const torso = new THREE.Group();
  group.add(torso);
  const form = buildForm(torsoSections, 0.74);
  const trunk = buildPile();
  const isOpen = (z, a) => {                    // the ribs lie bare on the lower flank, the furnace burns behind them
    const s = Math.sin(a);
    return z > -0.6 && z < 2.4 && s < 0.12 && s > -0.85;
  };
  addScrapSkin(trunk, form, random, {z0: -6.6, z1: 6.3, rows: 8, around: 11, thick: 0.24, lift: 0.05, skip: isOpen});
  // inner hull, dark, so no hole shows the world through it
  trunk.add(buildPlate((z, a, into) => { form.surface(z, a, into); into.x *= 0.62; into.y = (into.y - form.read(z, "y")) * 0.62 + form.read(z, "y"); return into; },
    form.from, form.to, 0, Math.PI * 2, {thick: 0.02, nu: 20, nv: 18}), "dark");
  // ribs: bent steel bars over the furnace
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k += 1) {
      const z = -0.5 + k * 0.56;
      const points = [0.25, -0.05, -0.35, -0.65, -0.98].map((a, i) => {
        const p = form.surface(z - i * 0.12, side > 0 ? a : Math.PI - a, new THREE.Vector3());
        p.x *= 1.04;
        return p;
      });
      trunk.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, 0.17, 7), k % 3 === 1 ? "bright" : "steel");
    }
    // cables and rams along the belly and over the shoulder
    addCable(trunk, [side * 1.7, -1.4, -3.8], [side * 2.2, -2.3, 2.8], 0.5, 0.16, "rubber");
    addCable(trunk, [side * 1.4, -1.0, -4.6], [side * 1.9, -1.7, 2.0], 0.9, 0.1, "red");
    addRam(trunk, [side * 2.4, 1.9, 2.0], [side * 2.75, -0.6, 4.3], 0.28);
    addRam(trunk, [side * 1.9, 1.5, -2.6], [side * 2.3, -0.2, -4.2], 0.24);
    addChain(trunk, [side * 2.3, -1.4, 5.2], [side * 0.3, -2.3, 5.9], 0.7, 0.3);
    // the shoulder: a great gear, the plate over it shaped like a mudguard
    trunk.add(buildGear(1.6, 0.5, 16), "iron", {at: [side * 2.85, -0.2, 3.9], turn: [0, Math.PI / 2, 0]});
    trunk.add(new THREE.TorusGeometry(1.95, 0.34, 8, 24, Math.PI * 1.15), side > 0 ? "red" : "yellow", {at: [side * 3.05, -0.05, 3.9], turn: [0, Math.PI / 2, -0.25]});
    trunk.add(buildGear(1.15, 0.45, 12), "iron", {at: [side * 2.25, 0, -4.1], turn: [0, Math.PI / 2, 0]});
    trunk.add(new THREE.TorusGeometry(1.45, 0.3, 8, 20, Math.PI), "iron", {at: [side * 2.45, 0.1, -4.1], turn: [0, Math.PI / 2, 0]});
  }
  torso.add(trunk.finish(material));

  // the saw blades along the back, the greatest over the withers
  const saws = [[-5.0, 0.9], [-3.3, 1.05], [-1.6, 1.15], [0.1, 1.45], [1.8, 1.95], [3.4, 2.3], [5.0, 1.6]].map(([z, r], k) => {
    const pile = buildPile();
    pile.add(buildSaw(r, {teeth: 14 + Math.round(r * 3), thick: 0.2}), k % 3 === 2 ? "bright" : "steel");
    pile.add(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.5, 10), "brass", {turn: [Math.PI / 2, 0, 0]});
    const mesh = pile.finish(material);
    mesh.rotation.y = Math.PI / 2;
    const holder = new THREE.Group();
    holder.position.set(0, form.read(z, "y") + form.read(z, "top") + r * 0.3, z);
    holder.add(mesh);
    torso.add(holder);
    return {holder, mesh, r, k};
  });

  // the furnace behind the ribs: a row of flames that shows the bands of the song
  const furnace = new THREE.InstancedMesh(new THREE.BoxGeometry(2.55, 1, 0.34).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({toneMapped: false}), 9);
  furnace.frustumCulled = false;
  torso.add(furnace);
  const furnaceLight = new THREE.PointLight(0xff5a14, 0, 18, 1.0);
  furnaceLight.position.set(0, -1.2, 0.8);
  torso.add(furnaceLight);

  // ---- neck ----
  const neck = Array.from({length: NECK_PARTS}, (_, i) => {
    const s = i / (NECK_PARTS - 1);
    const w = mix(1.85, 1.2, s), h = mix(2.15, 1.25, s);
    const ring = buildForm([{z: -0.65, w: w * 1.02, y: 0, top: h * 1.02, bot: h}, {z: 0, w, y: 0, top: h, bot: h * 0.95}, {z: 0.65, w: w * 0.9, y: 0, top: h * 0.9, bot: h * 0.85}], 0.8);
    const pile = buildPile();
    addScrapSkin(pile, ring, random, {rows: 1, around: 8, thick: 0.18, lift: 0.02, bolts: i % 2 === 0, tone: () => ["iron", "iron", "steel", "dark", "iron", "steel", "rust", "red"][Math.floor(random() * (i % 3 ? 7 : 8))]});
    pile.add(new THREE.CylinderGeometry(w * 0.62, w * 0.62, 1.3, 14), "dark", {turn: [Math.PI / 2, 0, 0]});
    if (i % 2 === 1) pile.add(new THREE.TorusGeometry(w * 0.84, 0.13, 6, 24), "rubber", {size: [1, h / w, 1], at: [0, 0, 0.55]});
    // the mane: blades that stand out backwards
    for (let k = -1; k <= 1; k += 1) pile.add(buildTooth(1.55 - Math.abs(k) * 0.4, 0.42, {hook: -0.35, flat: 0.22}), k ? "iron" : "bright", {at: [k * w * 0.42, h * (1 - Math.abs(k) * 0.12), 0], turn: [-0.75, 0, -k * 0.45]});
    const mesh = pile.finish(material);
    group.add(mesh);
    return mesh;
  });

  const lump = buildGlow(0xff9a30, 4.6, 1);
  group.add(lump);

  // ---- head ----
  const head = buildHead(random, material);
  group.add(head.group);
  // the rams from the cheek to the jaw, laid anew each moment
  const jawRams = [-1, 1].map((side) => {
    const sleeve = buildPile(), rod = buildPile();
    addRod(sleeve, [0, -0.5, 0], [0, 0.5, 0], 0.27, "dark");
    addRod(rod, [0, -0.5, 0], [0, 0.5, 0], 0.15, "bright");
    const one = sleeve.finish(material), two = rod.finish(material);
    one.matrixAutoUpdate = two.matrixAutoUpdate = false;
    head.group.add(one, two);
    return {side, one, two};
  });

  // ---- legs ----
  const legs = PAW_REST.map((rest, n) => {
    const isFront = n < 2;
    const size = isFront ? FORE : HIND;
    const side = rest[0] > 0 ? 1 : -1;
    const upper = buildLimb(random, material, size.upper, isFront ? 1.05 : 1.2, isFront ? 0.6 : 0.68);
    const lower = buildLimb(random, material, size.lower, isFront ? 0.72 : 0.62, isFront ? 0.55 : 0.45, {tone: () => ["steel", "iron", "iron", "yellow"][Math.floor(random() * 4)]});
    const meta = buildLimb(random, material, size.meta, 0.5, 0.45, {ram: false});
    const paw = buildPaw(random, material, isFront ? 1.08 : 0.98);
    group.add(upper, lower, meta, paw);
    return {isFront, side, size, upper, lower, meta, paw};
  });

  // ---- tail ----
  const tail = Array.from({length: TAIL_PARTS}, (_, i) => {
    const s = i / TAIL_PARTS;
    const r = mix(0.82, 0.24, s);
    const pile = buildPile();
    pile.add(box(r * 1.9, r * 1.6, 1.15, r * 0.35), i % 3 === 0 ? "steel" : i % 3 === 1 ? "iron" : "red");
    pile.add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, r * 2.4, 10), "dark", {at: [0, 0, 0.66], turn: [0, 0, Math.PI / 2]});
    pile.add(buildTooth(r * 1.7, r * 0.55, {hook: -0.6, flat: 0.25}), "bright", {at: [0, r * 0.7, 0], turn: [-0.5, 0, 0]});
    if (i === TAIL_PARTS - 1) for (let k = 0; k < 3; k += 1) pile.add(buildSaw(0.85, {teeth: 10, thick: 0.1}), "bright", {at: [0, 0, -0.9], turn: [0, Math.PI / 2 * (k === 0 ? 1 : 0), k * 1.05]});
    const mesh = pile.finish(material);
    group.add(mesh);
    return mesh;
  });

  // ---- where it all goes ----
  const place = new THREE.Object3D();
  const v = () => new THREE.Vector3();
  const base = v(), headBack = v(), c1 = v(), c2 = v(), point = v(), ahead = v(), over = v(), side = v(), joint = v(), wrist = v(), hip = v(), mid = v(), pole = v(), metaWay = v(), bend = v();
  const basis = new THREE.Matrix4();
  const curve = new THREE.CubicBezierCurve3(base, c1, c2, headBack);
  const colour = new THREE.Color();
  const orient = (object, from, to, hint) => {        // its -y along the limb, its x sideways
    over.subVectors(from, to).normalize();
    side.copy(hint).addScaledVector(over, -hint.dot(over)).normalize();
    ahead.crossVectors(side, over);
    object.position.copy(from);
    object.quaternion.setFromRotationMatrix(basis.makeBasis(side, over, ahead));
  };
  const twoBone = (from, to, a, b, towards, into) => {
    mid.subVectors(to, from);
    let far = mid.length();
    mid.divideScalar(far || 1);
    far = clamp(far, Math.abs(a - b) + 0.05, a + b - 0.02);
    to.copy(from).addScaledVector(mid, far);
    const along = (a * a - b * b + far * far) / (2 * far);
    const out = Math.sqrt(Math.max(0, a * a - along * along));
    pole.copy(towards).addScaledVector(mid, -towards.dot(mid)).normalize();
    into.copy(from).addScaledVector(mid, along).addScaledVector(pole, out);
  };

  const state = {mouth: v(), head: v(), snout: v(), eyes: [v(), v()], outline: Array.from({length: 7}, v), feet: [v(), v(), v(), v()]};

  // pose: {bodyY, pitch, roll, sway, head: Vector3, headPitch (+ nose down), headYaw, headRoll, jaw 0..1, paws: [4 Vector3, on the ground at y 0],
  //        tail: swing, tailLift, gulp: place of a swallowed lump 0..1 or -1, eye, seam, fire, bands(share), beat, t, breathe}
  function show(pose) {
    const t = pose.t;
    torso.position.set(pose.sway ?? 0, CHEST_Y + (pose.bodyY ?? 0), BODY_Z);
    torso.rotation.set(-(pose.pitch ?? 0), 0, pose.roll ?? 0);
    const breathe = pose.breathe ?? 0;
    torso.scale.set(1 + breathe * 0.02, 1 + breathe * 0.025, 1);
    torso.updateMatrix();

    head.group.position.copy(pose.head);
    head.group.rotation.set(pose.headPitch ?? 0, pose.headYaw ?? 0, pose.headRoll ?? 0, "YXZ");
    head.group.updateMatrix();
    const open = clamp(pose.jaw ?? 0, 0, 1.25);
    head.jaw.rotation.x = open * 0.92;
    for (const ram of jawRams) {
      point.set(ram.side * 1.75, -0.75, 1.5).sub(JAW_AT).applyAxisAngle(joint.set(1, 0, 0), open * 0.92).add(JAW_AT);
      mid.set(ram.side * 1.95, 0.7, -0.9);
      ram.one.matrix.copy(span(mid, c1.copy(mid).lerp(point, 0.6)));
      ram.two.matrix.copy(span(c2.copy(mid).lerp(point, 0.4), point));
    }
    head.throat.material.uniforms.t.value = t;
    head.throat.material.uniforms.power.value = 0.35 + open * 0.75 + (pose.fire ?? 0) * 0.5;
    head.throat.visible = open > 0.05;
    head.throatLight.intensity = open * (14 + (pose.beat ?? 0) * 26);
    const eye = pose.eye ?? 1;
    head.eyeMaterial.color.setScalar(eye * (1.05 + (pose.beat ?? 0) * 0.5));
    head.halo.uniforms.power.value = eye * (0.55 + (pose.beat ?? 0) * 0.6);

    // neck: armour rings along a bend from the chest to the back of the skull
    base.set(0, 1.1, 5.2).applyMatrix4(torso.matrix);
    headBack.set(0, 0.35, -0.9).applyMatrix4(head.group.matrix);
    ahead.set(0, 0, 1).applyQuaternion(head.group.quaternion);
    const far = base.distanceTo(headBack);
    over.set(0, 0.62, 0.78).applyQuaternion(torso.quaternion);
    c1.copy(base).addScaledVector(over, far * 0.42);
    c2.copy(headBack).addScaledVector(ahead, -far * 0.34);
    curve.updateArcLengths();
    neck.forEach((ring, i) => {
      const s = i / (NECK_PARTS - 1);
      curve.getPoint(mix(-0.02, 0.98, s), ring.position);
      curve.getTangent(clamp(s, 0.02, 0.98), point).normalize();
      over.copy(UP).applyQuaternion(head.group.quaternion).multiplyScalar(s).add(mid.set(0, 1, -0.5).applyQuaternion(torso.quaternion).multiplyScalar(1 - s));
      side.crossVectors(over, point).normalize();
      over.crossVectors(point, side);
      ring.quaternion.setFromRotationMatrix(basis.makeBasis(side, over, point));
      const bulge = pose.gulp >= 0 ? Math.exp(-(((1 - s) - pose.gulp) ** 2) * 28) : 0;
      ring.scale.set(1 + bulge * 0.8, 1 + bulge * 0.65, far > 9 ? far / 9 : 1);
    });
    // and the light of what he swallows goes down with the wave
    const gulping = pose.gulp >= 0 && pose.gulp <= 1;
    lump.visible = gulping;
    if (gulping) {
      curve.getPoint(clamp(1 - pose.gulp), lump.position);
      lump.material.uniforms.power.value = Math.sin(Math.PI * clamp(pose.gulp * 0.9 + 0.05)) * 1.1;
    }

    legs.forEach((leg, n) => {
      const {isFront, side: half, size} = leg;
      const root = isFront ? SHOULDER : HIP;
      hip.set(half * root[0], root[1], root[2]).applyMatrix4(torso.matrix);
      const foot = pose.paws[n];
      const lift = Math.max(0, foot.y);
      // the lower leg stands on the foot, leaning; a lifted paw folds back
      const lean = size.lean - (pose.curl?.[n] ?? clamp(lift / 2.5)) * (isFront ? 1.3 : 0.5);
      metaWay.set(0, Math.cos(lean), Math.sin(lean));
      wrist.copy(foot).setY(foot.y + (isFront ? 0.78 : 0.72)).addScaledVector(metaWay, size.meta);
      point.copy(wrist);
      // the way the joint bends is its own vector: twoBone uses `mid` for the line from hip to wrist
      twoBone(hip, wrist, size.upper, size.lower, bend.set(half * 0.18, 0, isFront ? -1 : 1), joint);
      orient(leg.upper, hip, joint, mid.set(1, 0, 0));
      orient(leg.lower, joint, wrist, mid.set(1, 0, 0));
      // when the leg cannot reach, the foot comes up to it
      c1.copy(wrist).addScaledVector(metaWay, -size.meta);
      orient(leg.meta, wrist, c1, mid.set(1, 0, 0));
      leg.paw.position.copy(c1);
      leg.paw.rotation.set(clamp(lift / 3) * 0.7 + (pose.toe?.[n] ?? 0), half * 0.08, 0);
      state.feet[n].copy(c1);
    });

    // tail: a heavy chain that swings against the step
    point.set(0, 0.7, -6.4).applyMatrix4(torso.matrix);
    const swing = pose.tail ?? 0, lift = pose.tailLift ?? 0;
    tail.forEach((part, i) => {
      const s = (i + 1) / TAIL_PARTS;
      const yaw = Math.sin(t * 2.1 - i * 0.55) * 0.16 * s + swing * s * 0.9;
      const down = -0.55 + s * 1.05 + lift * (0.5 + s * 0.6) + (pose.pitch ?? 0) * 0.4;
      mid.set(Math.sin(yaw) * Math.cos(down), Math.sin(down), -Math.cos(yaw) * Math.cos(down));
      const next = c1.copy(point).addScaledVector(mid, 1.12);
      next.y = Math.max(next.y, 0.5);
      part.position.copy(point).lerp(next, 0.5);
      part.lookAt(part.position.x * 2 - next.x, part.position.y * 2 - next.y, part.position.z * 2 - next.z);
      point.copy(next);
    });

    saws.forEach(({mesh, holder, r, k}) => {
      mesh.rotation.z = -t * (0.7 + (pose.spin ?? 0)) * (k % 2 ? 1.3 : 1) - k;
      holder.scale.setScalar(1 + (pose.beat ?? 0) * 0.12);
    });

    const fire = pose.fire ?? 0.5;
    for (let i = 0; i < 9; i += 1) {
      const z = -0.45 + i * 0.34;
      const level = pose.bands ? pose.bands(i / 9) : 0.5;
      place.position.set(0, -2.55, z);
      place.scale.set(0.7, 0.3 + level * 2.5, 0.7);
      place.updateMatrix();
      furnace.setMatrixAt(i, place.matrix);
      furnace.setColorAt(i, colour.setRGB(1.0 + fire * 0.8, 0.16 + level * 0.5, 0.02).multiplyScalar(0.35 + level * 0.8 + (pose.beat ?? 0) * 0.3));
    }
    furnace.instanceMatrix.needsUpdate = true;
    furnace.instanceColor.needsUpdate = true;
    furnaceLight.intensity = 10 + fire * 30 + (pose.beat ?? 0) * 25;
    uniforms.seam.value = pose.seam ?? 0;

    group.updateMatrixWorld(true);
    head.group.localToWorld(state.mouth.copy(MOUTH).setY(MOUTH.y - open * 0.9));
    head.group.localToWorld(state.head.set(0, 0.2, 2.2));
    head.group.localToWorld(state.snout.set(0, 0.3, 7));
    [-1, 1].forEach((half, i) => head.group.localToWorld(state.eyes[i].set(half * 2.2, 1.02, 2.1)));
    // nose, ears, chin, cheeks, brow
    [[0, 0.5, 7.4], [-2.4, 4.2, -2], [2.4, 4.2, -2], [-2.6, -0.2, 0], [2.6, -0.2, 0], [0, 2.6, 1.5]].forEach((p, i) => head.group.localToWorld(state.outline[i].set(...p)));
    head.jaw.localToWorld(state.outline[6].set(0, -1.4, 6.2));
  }

  return {group, torso, head, legs, neck, tail, material, uniforms, form, show, state, saws};
}
