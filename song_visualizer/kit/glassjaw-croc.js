// The crocodile of glass plates in dark lead: a head with a long uneven snout, clear long teeth and amber lamps for eyes, a body that follows any
// spine given to it, scutes on its back that stand up by the bands, and four short legs whose feet go where they are told.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {buildGlass, buildLead, buildPlates} from "./glassjaw-glass.js";

export const BODY = 22, HEAD = 7.2;                                 // the length of each
const COUNT = 64;
const hex = (value) => new THREE.Color(value);
const GREEN = [hex(0x0f7a3c), hex(0x1d9a50), hex(0x0b6b52), hex(0x4aa12e)], SIDE = [hex(0x0e8f86), hex(0x1763b8), hex(0xd08a12), hex(0x2f9a3a), hex(0x6a3fb0)];
const MILK = [hex(0xe9f0e4), hex(0xd8e8f0), hex(0xf4ecd2)], RUBY = [hex(0xc0101c), hex(0xe0283a)], AMBER = hex(0xe89a14);

// a value of the table [x, ...values] at x
const look = (table, x, k) => {
  let n = 0;
  while (n < table.length - 2 && x > table[n + 1][0]) n += 1;
  const a = table[n], b = table[n + 1], u = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
  return a[k] + (b[k] - a[k]) * u * u * (3 - 2 * u) * 0.5 + (b[k] - a[k]) * u * 0.5;
};
// the body: [share of its length, half width, half height, how far its middle sits below the spine]
const TRUNK = [[0, 1.3, 0.95, 0], [0.08, 1.55, 1.15, 0.05], [0.2, 2.1, 1.45, 0.15], [0.34, 2.25, 1.55, 0.2], [0.48, 1.8, 1.35, 0.1], [0.6, 1.1, 1.1, 0], [0.75, 0.62, 0.95, 0], [0.9, 0.3, 0.6, 0], [1, 0.05, 0.12, 0]];
// the skull: [x, top, bottom, half width]; the lower jaw: the same
const SKULL = [[0, 0.95, 0.35, 1.42], [1.0, 1.02, 0.3, 1.55], [1.8, 0.82, 0.2, 1.22], [2.7, 0.55, 0.16, 0.82], [4.0, 0.42, 0.14, 0.6], [5.3, 0.38, 0.14, 0.52], [6.2, 0.45, 0.15, 0.68], [6.8, 0.46, 0.15, 0.6], [7.2, 0.26, 0.1, 0.36], [7.36, 0.04, 0.02, 0.04]];
const JAW = [[0, 0.1, 0.95, 1.38], [1.2, 0.05, 0.9, 1.38], [2.4, 0.02, 0.62, 0.95], [4.0, 0, 0.42, 0.56], [5.4, 0, 0.36, 0.48], [6.4, 0.02, 0.4, 0.6], [7.0, 0, 0.26, 0.38], [7.15, 0, 0.03, 0.04]];
const HINGE = new THREE.Vector3(0.45, -0.3, 0);

// one thick plate of the back, standing along the spine: two broad faces and a rim, lit at its upper edge; `long` is its length in shares of
// the body, so that a band can lift its top (the corners with an edge of 1)
function slab(data, {u, aside, base, long, high, thick, tint, born, band, seed, lean = 0.12}) {
  const outline = [[-0.55, 0, 0], [-0.42, 0.72, 1], [0.12, 1, 1], [0.6, 0.62, 1], [0.55, 0, 0]].map(([x, y, top]) => [u + (x + y * lean) * long, y * high, top]);
  const corner = (k, side) => { const [x, y, top] = outline[k]; return [[x, aside + side * thick / 2 * (1 - top * 0.45), base + y], top]; };
  const push = (triangle, normal, shade) => {
    for (const [point, edge] of triangle) {
      data.position.push(...point);
      data.normal.push(...normal);
      data.colour.push(tint.r * shade, tint.g * shade, tint.b * shade);
      data.aPlate.push(seed, born, band);
      data.aEdge.push(edge);
    }
  };
  for (const side of [-1, 1]) {
    const middle = [[u + lean * 0.5 * long, aside + side * thick * 0.55, base + high * 0.45], 0.7];
    for (let k = 0; k < 5; k += 1) push([corner(k, side), corner((k + 1) % 5, side), middle], [0.1, side, 0.3], 1.15);
  }
  for (let k = 0; k < 4; k += 1) {
    const normal = [(k - 1.5) * 0.4, 0, 1];
    push([corner(k, -1), corner(k + 1, -1), corner(k + 1, 1)], normal, 1.6);
    push([corner(k, -1), corner(k + 1, 1), corner(k, 1)], normal, 1.6);
  }
}

const rounded = (value) => Math.sign(value) * Math.abs(value) ** 0.75;
const loftSurface = (table, long) => (u, v) => {
  const x = u * long, turn = v * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn);
  const ridge = 1 + 0.05 * Math.sin(x * 9) * Math.max(0, c);        // the knobbed back of the snout
  return new THREE.Vector3(x, c >= 0 ? rounded(c) * look(table, x, 1) * ridge : rounded(c) * look(table, x, 2), rounded(s) * look(table, x, 3));
};

// a plate set drawn as two meshes, glass over lead
function meshes(parts, glassMaterial, leadMaterial) {
  const group = new THREE.Group();
  for (const [geometry, material] of [[parts.glass, glassMaterial], [parts.lead, leadMaterial]]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}

// one long tooth of cut glass, six-sided and curved a little, from y 0 upwards
function toothGeometry(long, thick, number, born) {
  const geometry = new THREE.ConeGeometry(thick, long, 6, 4).translate(0, long / 2, 0).toNonIndexed();
  const place = geometry.attributes.position, count = place.count;
  for (let n = 0; n < count; n += 1) place.setX(n, place.getX(n) - (place.getY(n) / long) ** 2 * long * 0.16);
  geometry.computeVertexNormals();
  geometry.deleteAttribute("uv");
  geometry.setAttribute("colour", new THREE.Float32BufferAttribute(new Float32Array(count * 3).fill(0.95), 3));
  geometry.setAttribute("aPlate", new THREE.Float32BufferAttribute(Array.from({length: count}, () => [number * 0.37 % 1, born, number]).flat(), 3));
  geometry.setAttribute("aEdge", new THREE.Float32BufferAttribute(Array.from({length: count}, (_, n) => (n % 3 === 0 ? 0.05 : 1)), 1));
  return geometry;
}

export function buildCroc(random) {
  const spineData = new Float32Array(COUNT * 3 * 4);
  const spine = new THREE.DataTexture(spineData, COUNT, 3, THREE.RGBAFormat, THREE.FloatType);
  const glass = buildGlass({spine}), lead = buildLead({spine}), scutes = buildGlass({spine, scute: true});
  const headGlass = buildGlass(), headLead = buildLead(), legGlass = buildGlass(), legLead = buildLead(), teeth = buildGlass({clear: 0.85});
  teeth.uniforms.uGlow.value = 0.04;
  const materials = [glass, lead, scutes, headGlass, headLead, legGlass, legLead, teeth];
  const pick = (list) => list[Math.floor(random() * list.length)];
  const group = new THREE.Group();

  // ---- the body ----
  const trunk = (u, v) => {
    const turn = v * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn);
    return new THREE.Vector3(u, rounded(s) * look(TRUNK, u, 1), rounded(c) * look(TRUNK, u, 2) * (c < 0 ? 0.82 : 1) - look(TRUNK, u, 3));
  };
  const trunkPaint = (u, v) => {
    const c = Math.cos(v * Math.PI * 2);
    if (c > 0.45) return pick(GREEN);
    if (c < -0.55) return u < 0.14 ? pick(RUBY) : pick(MILK);
    return SIDE[Math.floor((Math.sin(u * 21 + v * 9) * 0.5 + 0.5 + random() * 0.45) * 3.4) % SIDE.length];
  };
  group.add(meshes(buildPlates(trunk, {along: 34, across: 18, paint: trunkPaint, born: (u) => 0.34 + u * 0.66, random, spine: BODY, raise: 0.07}), glass, lead));

  // two rows of scutes on the back and one crest on the tail; each listens to a frequency
  const data = {position: [], normal: [], colour: [], aPlate: [], aEdge: []};
  for (let n = 0; n < 32; n += 1) {
    const u = 0.03 + n / 32 * 0.93;
    for (const row of u > 0.62 ? [0] : [-1, 1]) {
      const aside = row * look(TRUNK, u, 1) * 0.36, base = look(TRUNK, u, 2) * (row ? 0.86 : 0.95) - look(TRUNK, u, 3);
      const high = 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.15)) + (row ? 0 : 0.35), long = 0.82 / BODY;
      slab(data, {u, aside, base: base - 0.12, long, high: high * 0.55, thick: 0.2, tint: pick(n % 5 === 0 ? [AMBER] : GREEN), born: 0.34 + u * 0.66, band: n, seed: random()});
    }
  }
  const scuteGeometry = new THREE.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["colour", 3], ["aPlate", 3], ["aEdge", 1]]) scuteGeometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size));
  const scuteMesh = new THREE.Mesh(scuteGeometry, scutes);
  scuteMesh.frustumCulled = false;
  group.add(scuteMesh);

  // ---- the head ----
  const head = new THREE.Group(), jaw = new THREE.Group();
  const mouth = new THREE.Color();
  head.add(meshes(buildPlates(loftSurface(SKULL, 7.36), {along: 22, across: 16, random, flip: true, born: (u) => 0.33 - u * 0.2, raise: 0.05,
    paint: (u, v) => { const c = Math.cos(v * Math.PI * 2); return c < -0.6 ? mouth.copy(RUBY[0]).lerp(AMBER, u * 0.7).clone() : c > 0.55 ? pick(GREEN) : random() < 0.25 ? AMBER : pick([...GREEN, SIDE[0]]); }}), headGlass, headLead));
  jaw.add(meshes(buildPlates(loftSurface(JAW, 7.15), {along: 20, across: 14, random, flip: true, born: (u) => 0.22 - u * 0.12, raise: 0.05,
    paint: (u, v) => { const c = Math.cos(v * Math.PI * 2); return c > 0.6 ? pick(RUBY) : c < -0.5 ? pick(MILK) : pick([SIDE[0], GREEN[1], MILK[2]]); }}), headGlass, headLead));
  jaw.children[0].position.set(-HINGE.x, 0, 0);
  jaw.position.copy(HINGE);
  head.add(jaw);
  // the teeth stand along both edges, unequal and interlocking
  const upper = [], lower = [];
  for (const side of [1, -1]) for (let n = 0; n < 15; n += 1) {
    const x = 1.75 + n * 0.355 + (n % 2) * 0.03, isUpper = n % 2 === 0, big = n === 2 || n === 3 || n === 12 || n === 13;
    // every tooth stands outside the other jaw, and a lower one ends below the top of the upper jaw, so none goes through bone
    const most = isUpper ? 2 : look(SKULL, x, 1) * 0.85 + 0.08;
    const long = Math.min(most, (big ? 1.15 : 0.55) + random() * 0.28), number = n * 2 + (side > 0 ? 0 : 1), born = 0.001 + Math.abs(n - 7) * 0.009;
    const tooth = toothGeometry(long, 0.08 + long * 0.05, number, born);
    const outside = Math.max(look(SKULL, x, 3), look(JAW, x, 3)) + 0.06;
    if (isUpper) upper.push(tooth.rotateX(Math.PI - side * 0.1).translate(x, -look(SKULL, x, 2) * 0.45, side * outside));
    else lower.push(tooth.rotateX(side * 0.1).translate(x - HINGE.x, -HINGE.y - 0.08, side * outside));
  }
  for (const [list, parent] of [[upper, head], [lower, jaw]]) {
    const mesh = new THREE.Mesh(mergeGeometries(list), teeth);
    mesh.frustumCulled = false;
    parent.add(mesh);
  }
  // before there is a jaw, the teeth stand in two curved gum lines of dim ruby glass set in lead, one above and one below
  const gumGlass = buildGlass(), gumLead = buildLead();
  gumGlass.uniforms.uGlow.value = 0.07;
  const gums = [[head, (x) => new THREE.Vector3(x, -look(SKULL, x, 2) * 0.45 + 0.16, 0)], [jaw, (x) => new THREE.Vector3(x - HINGE.x, -HINGE.y - 0.22, 0)]].map(([parent, root]) => {
    const along = [1.5, 2.2, 3, 3.8, 4.6, 5.4, 6.2, 6.9];
    const rail = (side) => along.map((x) => root(x).setZ(side * (Math.max(look(SKULL, x, 3), look(JAW, x, 3)) + 0.08)));
    const curve = new THREE.CatmullRomCurve3([...rail(1), root(7.3), ...rail(-1).reverse()]);
    const tube = (u, v) => {
      const at = curve.getPoint(u), aside = curve.getTangent(u).cross(new THREE.Vector3(0, 1, 0)).normalize(), turn = v * Math.PI * 2;
      return at.addScaledVector(aside, -Math.sin(turn) * 0.17).add(new THREE.Vector3(0, Math.cos(turn) * 0.2, 0));
    };
    const made = meshes(buildPlates(tube, {along: 44, across: 6, random, born: () => 0, paint: () => hex([0x520714, 0x3c040e, 0x66101c][Math.floor(random() * 3)]), raise: 0.02, inset: 0.12}), gumGlass, gumLead);
    parent.add(made);
    return made;
  });
  // the eyes: two plain round amber lamps on knobs above the skull, each under a lid of glass
  const lamp = new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.55, 0.18)}), rim = new THREE.MeshBasicMaterial({color: new THREE.Color(0.015, 0.012, 0.01)});
  const eyes = [1, -1].map((side) => {
    const eye = new THREE.Group();
    eye.position.set(1.62, 0.98, side * 0.86);
    eye.add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 18), lamp));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.07, 10, 28), rim);
    ring.lookAt(new THREE.Vector3(0.45, 0.25, side));
    eye.add(ring);
    head.add(eye);
    const lid = (u, v) => new THREE.Vector3(-0.55 + u * 1.15, 0.22 + 0.24 * Math.cos((v - 0.5) * 2.4) * (1 - (u - 0.45) ** 2 * 1.6), (v - 0.5) * 0.95);
    const made = meshes(buildPlates(lid, {along: 4, across: 4, random, closed: false, flip: true, born: () => 0.24, paint: () => pick(GREEN), raise: 0.06}), headGlass, headLead);
    made.position.copy(eye.position);
    head.add(made);
    return eye;
  });
  // the nostrils: two narrow slits of dark glass, set apart on the tip
  const dark = new THREE.MeshBasicMaterial({color: new THREE.Color(0.01, 0.05, 0.035)});
  for (const side of [1, -1]) {
    const slit = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), dark);
    slit.scale.set(1.5, 0.45, 0.35);
    slit.position.set(6.78, 0.5, side * 0.27);
    slit.rotation.y = side * 0.45;
    head.add(slit);
  }
  group.add(head);

  // ---- the legs ----
  const limb = (long, from, to, born) => (u, v) => {
    const turn = v * Math.PI * 2, wide = (from + (to - from) * u) * (1 + 0.22 * Math.sin(Math.PI * Math.min(1, u * 1.6))) * Math.min(1, 0.45 + Math.min(u, 1 - u) * 6);
    return new THREE.Vector3(u * long, Math.cos(turn) * wide, Math.sin(turn) * wide * 0.82);
  };
  const legPlates = (long, from, to, born) => meshes(buildPlates(limb(long, from, to), {along: 6, across: 9, random, flip: true, born: () => born,
    paint: (u, v) => (Math.cos(v * Math.PI * 2) > 0 ? pick(GREEN) : pick([SIDE[0], SIDE[2], MILK[2]])), raise: 0.05}), legGlass, legLead);
  // the crest it wears after it has risen through the dome: a middle row of broad thick plates of the dome's colours
  const crown = {position: [], normal: [], colour: [], aPlate: [], aEdge: []};
  const jewels = [hex(0xe0283a), hex(0xf2b41c), hex(0x2a62d8), hex(0x8a3ab0), hex(0xf2b41c), hex(0x2a9ad8)];
  for (let n = 0; n < 11; n += 1) {
    const u = 0.05 + n * 0.057;
    slab(crown, {u, aside: 0, base: look(TRUNK, u, 2) * 0.8 - look(TRUNK, u, 3), long: 1.2 / BODY, high: 0.6 + 0.55 * Math.sin(Math.PI * (n + 1) / 12), thick: 0.32,
      tint: jewels[n % jewels.length], born: 0.3, band: n * 2, seed: random(), lean: 0.3});
  }
  const crownGeometry = new THREE.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["colour", 3], ["aPlate", 3], ["aEdge", 1]]) crownGeometry.setAttribute(name, new THREE.Float32BufferAttribute(crown[name], size));
  const crest = new THREE.Mesh(crownGeometry, scutes);
  crest.frustumCulled = false;
  crest.visible = false;
  group.add(crest);

  const UPPER = 1.9, LOWER = 1.7;
  const legs = [[0.2, 1], [0.2, -1], [0.47, 1], [0.47, -1]].map(([s, side], number) => {
    const born = number < 2 ? 0.4 : 0.62;
    const upperLeg = legPlates(UPPER, 1.08, 0.76, born), lowerLeg = legPlates(LOWER, 0.8, 0.5, born), foot = new THREE.Group();
    foot.add(legPlates(1.15, 0.66, 0.42, born));
    for (let toe = 0; toe < 4; toe += 1) {
      const aside = (toe - 1.5) * 0.45;
      const digit = legPlates(1.25, 0.29, 0.16, born);
      digit.position.set(0.7, -0.06, aside * 0.7);
      digit.rotation.y = -aside * 0.8;
      foot.add(digit);
      const claw = new THREE.Mesh(toothGeometry(0.6, 0.14, 40 + toe, born).rotateZ(-Math.PI / 2 - 0.3), teeth);
      claw.position.set(0.7 + 1.2 * Math.cos(aside * 0.8), -0.06, aside * 0.7 + 1.2 * Math.sin(aside * 0.8));
      foot.add(claw);
    }
    group.add(upperLeg, lowerLeg, foot);
    return {s, side, upper: upperLeg, lower: lowerLeg, foot};
  });

  // ---- posing ----
  const point = new THREE.Vector3(), ahead = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), basis = new THREE.Matrix4();
  const frames = [];
  const X = new THREE.Vector3(1, 0, 0);
  let girth = 1;
  return {group, head, jaw, materials, teeth, scutes, crest, trunk: TRUNK, eyes, spine,
    frames,
    // the half width of the body at a share of its length
    wide: (s) => look(TRUNK, s, 1),
    high: (s) => look(TRUNK, s, 2),
    // `spot(s, into)` gives the spine's point at share s of the body and returns the up there; `size` scales the whole animal
    pose(spot, size = 1) {
      girth = size;
      const points = Array.from({length: COUNT}, (_, n) => { const at = new THREE.Vector3(); const upThere = spot(n / (COUNT - 1), at); return [at, upThere.clone()]; });
      for (let n = 0; n < COUNT; n += 1) {
        const [at, upThere] = points[n];
        ahead.copy(points[Math.min(COUNT - 1, n + 1)][0]).sub(points[Math.max(0, n - 1)][0]).normalize();     // tailwards
        side.crossVectors(ahead, upThere).normalize();
        up.crossVectors(side, ahead).normalize();
        spineData.set([at.x, at.y, at.z, 1], n * 4);
        spineData.set([side.x, side.y, side.z, 0], (COUNT + n) * 4);
        spineData.set([up.x, up.y, up.z, 0], (COUNT * 2 + n) * 4);
        frames[n] = {at, side: side.clone(), up: up.clone(), ahead: ahead.clone().negate()};
      }
      spine.needsUpdate = true;
      for (const material of [glass, lead, scutes]) material.uniforms.uGirth.value = size;
      const neck = frames[0];
      side.crossVectors(neck.ahead, neck.up);
      basis.makeBasis(neck.ahead, neck.up, side);
      head.quaternion.setFromRotationMatrix(basis);
      head.position.copy(neck.at).addScaledVector(neck.ahead, -0.35 * size).addScaledVector(neck.up, -0.05 * size);
      head.scale.setScalar(size);
      head.updateMatrixWorld(true);
    },
    // the jaw open in radians
    open(angle) { jaw.rotation.z = -angle; jaw.updateMatrixWorld(true); },
    // where the hip or shoulder of leg `n` is, and the frame of the body there
    frameAt(s) { return frames[Math.round(s * (COUNT - 1))]; },
    legs: legs.map(({s, side: half}) => ({s, side: half})),
    // the foot of leg `n` on `target`; `toe` is the way the toes point
    step(n, target, toe) {
      const leg = legs[n], frame = frames[Math.round(leg.s * (COUNT - 1))];
      const hip = frame.at.clone().addScaledVector(frame.side, leg.side * look(TRUNK, leg.s, 1) * 0.72 * girth).addScaledVector(frame.up, -0.45 * girth);
      const reach = target.clone().sub(hip), far = Math.min(reach.length(), (UPPER + LOWER) * girth * 0.98);
      const end = hip.clone().addScaledVector(reach.normalize(), far);
      // the elbow of a crocodile stands out to the side and a little up
      const along = (UPPER ** 2 - LOWER ** 2) * girth ** 2 / (2 * far) + far / 2, out = Math.sqrt(Math.max(0, (UPPER * girth) ** 2 - along ** 2));
      const bend = frame.side.clone().multiplyScalar(leg.side).addScaledVector(frame.up, 0.55).addScaledVector(frame.ahead, n < 2 ? -0.55 : 0.35);
      bend.addScaledVector(reach, -bend.dot(reach)).normalize();
      const knee = hip.clone().addScaledVector(reach, along).addScaledVector(bend, out);
      for (const [part, from, to] of [[leg.upper, hip, knee], [leg.lower, knee, end]]) {
        part.position.copy(from);
        part.quaternion.setFromUnitVectors(X, point.copy(to).sub(from).normalize());
        part.scale.setScalar(girth);
      }
      leg.foot.position.copy(end);
      leg.foot.rotation.set(0, Math.atan2(-toe.z, toe.x), 0);
      leg.foot.scale.setScalar(girth);
    },
    footPlace(n) { return legs[n].foot.position.clone(); },
    // how much of it there is yet (0 to 1.2 all), how high each scute stands, how strong the glint on which tooth
    show({born = 2, lift = null, glint = -99, glow = 0, time = 0} = {}) {
      for (const material of materials) material.uniforms.uBorn.value = born;
      if (lift) for (let n = 0; n < 32; n += 1) scutes.uniforms.uLift.value[n] = lift(n);
      teeth.uniforms.uGlint.value = glint;
      for (const material of [glass, headGlass, legGlass, scutes]) material.uniforms.uGlow.value = glow;
      for (const eye of eyes) eye.visible = born > 0.26;
      for (const gum of gums) gum.visible = born < 0.17;              // the jaw's own plates take their place
    },
  };
}
