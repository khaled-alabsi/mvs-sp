// The serpent of the effect `serpent`: a viper's flat broad head with its jaws, fangs, eyes and pits, and a body of black glass that is laid
// anew along any path for every frame.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {buildSkin, venom} from "./serpent-glsl.js";
import {buildMouth} from "./serpent-mouth.js";

export const HEAD_LONG = 8;              // from the neck to the snout, in units of the head's own shape
export const HEAD_SIZE = 1.3;            // how much larger than its own shape the head is shown
export const WIDE = 1.85;                // how much broader the head is when it gapes fully
const HINGE = new THREE.Vector3(1.1, -0.42, 0);
const UP = new THREE.Vector3(0, 1, 0);
const FORWARD_AXIS = new THREE.Vector3(0, 0, 1);          // the axis the jaws turn round

// The head's outline along its length: share of the length, half width, height of the crown, height of the mouth's line, depth of the lower jaw
const OUTLINE = [
  [0, 1.32, 1.12, -0.33, -1.02], [0.1, 2.05, 1.28, -0.42, -1.45], [0.22, 2.75, 1.36, -0.46, -1.75], [0.35, 2.62, 1.34, -0.4, -1.6],
  [0.5, 1.95, 1.22, -0.32, -1.55], [0.62, 1.66, 1.22, -0.3, -1.42], [0.74, 1.34, 1.0, -0.26, -1.25], [0.86, 1.1, 0.86, -0.2, -1.08],
  [0.94, 0.9, 0.74, -0.13, -0.86], [0.985, 0.6, 0.52, -0.06, -0.55], [1, 0.04, 0.14, 0.02, -0.12],
];

// The outline at `u`, smoothed through its neighbours
function readOutline(u) {
  const place = Math.max(0, OUTLINE.findLastIndex((row) => row[0] <= u));
  const [one, two] = [OUTLINE[place], OUTLINE[Math.min(place + 1, OUTLINE.length - 1)]];
  const share = two === one ? 0 : (u - one[0]) / (two[0] - one[0]);
  const before = OUTLINE[Math.max(0, place - 1)];
  const after = OUTLINE[Math.min(place + 2, OUTLINE.length - 1)];
  const [, width, crown, lip, deep] = one.map((value, column) => {
    const p0 = before[column], p1 = value, p2 = two[column], p3 = after[column];
    return 0.5 * (2 * p1 + (p2 - p0) * share + (2 * p0 - 5 * p1 + 4 * p2 - p3) * share * share + (3 * p1 - p0 - 3 * p2 + p3) * share ** 3);
  });

  return {width, crown, lip, deep};
}

const gauss = (value, middle, wide) => Math.exp(-(((value - middle) / wide) ** 2));

// A point of the upper head. `u` along, `angle` from the right lip (0) over the crown to the left lip (π)
function upperPoint(u, angle, into = new THREE.Vector3()) {
  const {width, crown, lip} = readOutline(u);
  const c = Math.cos(angle), s = Math.max(0, Math.sin(angle));
  const side = angle < Math.PI / 2 ? angle : Math.PI - angle;           // the same on both halves
  let z = width * Math.sign(c) * Math.abs(c) ** 0.72;
  let y = lip + (crown - lip) * s ** 0.62;
  // the sharp edge from the snout to the brow, the brow that overhangs the eye, the socket under it, the swelling of the venom glands
  const ridge = gauss(side, 0.82, 0.14) * smooth(0.5, 0.66, u) * smooth(1.0, 0.9, u) * 0.16;
  const brow = gauss(side, 0.86, 0.17) * gauss(u, 0.635, 0.065) * 0.42;
  const socket = gauss(side, 0.42, 0.22) * gauss(u, 0.63, 0.05) * 0.24;
  const gland = gauss(side, 0.4, 0.34) * gauss(u, 0.25, 0.13) * 0.28;
  const furrow = gauss(side, Math.PI / 2, 0.3) * smooth(0.3, 0.55, u) * smooth(0.95, 0.8, u) * 0.08;
  const roll = gauss(side, 0.09, 0.08) * 0.08;
  const swell = 1 + (ridge + brow + gland + roll - socket) / Math.max(0.6, width);
  z *= swell;
  y = lip + (y - lip) * swell - furrow + brow * 0.25;

  return into.set(u * HEAD_LONG, y, z);
}

// A point of the lower jaw. `angle` from the right lip (0) under the chin to the left lip (π)
function lowerPoint(u, angle, into = new THREE.Vector3()) {
  const {width, lip, deep} = readOutline(u);
  const c = Math.cos(angle), s = Math.max(0, Math.sin(angle));
  const side = angle < Math.PI / 2 ? angle : Math.PI - angle;
  const roll = 1 + gauss(side, 0.1, 0.09) * 0.05;

  return into.set(u * HEAD_LONG * 0.965, lip - 0.05 - (lip - 0.05 - deep) * s ** 0.75, width * 0.93 * Math.sign(c) * Math.abs(c) ** 0.75 * roll);
}

// A surface from rows and columns of points: `point(row, column)` gives a Vector3, `data(row, column)` gives [along, round, belly, lip]
function buildSheet(rows, columns, point, data, {flip = false} = {}) {
  const position = [], coord = [], tone = [], index = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const at = point(row / rows, column / columns);
      position.push(at.x, at.y, at.z);
      const [along, round, belly = 0, lip = 0] = data(row / rows, column / columns, at);
      coord.push(along, round);
      tone.push(belly, lip, 0);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const one = row * (columns + 1) + column, two = one + columns + 1;
      if (flip) index.push(one, two, one + 1, two, two + 1, one + 1);
      else index.push(one, one + 1, two, two, one + 1, two + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aCoord", new THREE.Float32BufferAttribute(coord, 2));
  geometry.setAttribute("aTone", new THREE.Float32BufferAttribute(tone, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  return geometry;
}

// A horn-like tube along `spotList`, `thick` at the root and a point at the end
function buildSpike(spotList, thick, sides = 12, steps = 24) {
  const curve = new THREE.CatmullRomCurve3(spotList.map((spot) => new THREE.Vector3(...spot)));
  const geometry = new THREE.TubeGeometry(curve, steps, thick, sides, false);
  const spots = geometry.attributes.position;
  const middle = new THREE.Vector3(), at = new THREE.Vector3();
  for (let row = 0; row <= steps; row += 1) {
    curve.getPointAt(row / steps, middle);
    const share = Math.max(0.02, 1 - (row / steps) ** 1.6);
    for (let column = 0; column <= sides; column += 1) {
      const number = row * (sides + 1) + column;
      at.fromBufferAttribute(spots, number).sub(middle).multiplyScalar(share).add(middle);
      spots.setXYZ(number, at.x, at.y, at.z);
    }
  }
  geometry.computeVertexNormals();

  return geometry;
}

// The eye: a wet ball with a burning iris and a standing slit of a pupil. Its own z looks outwards
function buildEyeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {one: venom.one, fire: {value: 1}, time: {value: 0}},
    vertexShader: `varying vec3 vAt, vNormal_, vView;
      void main() { vAt = normalize(position); vNormal_ = normalMatrix * normal; vec4 seen = modelViewMatrix * vec4(position, 1.0); vView = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float fire, time; varying vec3 vAt, vNormal_, vView;
      void main() {
        vec3 n = normalize(vNormal_), view = normalize(vView);
        float out_ = length(vAt.xy);
        float angle = atan(vAt.y, vAt.x);
        float streak = 0.72 + 0.28 * sin(angle * 37.0 + sin(angle * 11.0) * 3.0) * sin(out_ * 19.0 + angle * 5.0);
        vec3 iris = mix(vec3(1.0, 0.86, 0.12), vec3(1.0, 0.28, 0.0), smoothstep(0.2, 0.75, out_)) * streak;
        iris = mix(iris, vec3(0.35, 0.9, 0.05), smoothstep(0.28, 0.0, out_) * 0.5);
        iris *= 1.0 - smoothstep(0.68, 0.9, out_) * 0.92;
        float wide = 0.13 * sqrt(max(0.0, 1.0 - vAt.y * vAt.y / 0.62));
        float slit = 1.0 - smoothstep(wide * 0.7, wide + 0.015, abs(vAt.x));
        iris *= 1.0 - slit * 0.97 * step(0.0, vAt.z);
        vec3 colour = iris * (0.7 + 1.05 * fire) * smoothstep(-0.1, 0.5, vAt.z);
        // what is mirrored in its wet skin: the moon, the pale columns, the water's line
        vec3 bounce = reflect(-view, n);
        colour += vec3(1.3, 1.4, 1.5) * smoothstep(0.962, 0.985, dot(bounce, normalize(vec3(0.35, 0.6, 0.72))));
        colour += vec3(0.5, 0.6, 0.7) * smoothstep(0.985, 0.995, dot(bounce, normalize(vec3(-0.5, -0.25, 0.83))));
        float columns = smoothstep(0.55, 0.8, sin(atan(bounce.x, bounce.z) * 16.0)) * smoothstep(-0.3, -0.05, bounce.y) * smoothstep(0.45, 0.15, bounce.y);
        colour += vec3(0.16, 0.2, 0.24) * columns;
        colour += vec3(0.2, 0.3, 0.4) * pow(1.0 - max(dot(n, view), 0.0), 3.0);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
}

// The whole head. It looks along +x, its crown is +y, and x = 0 is where the neck goes in. `pose({open, shut, tongue, time})`
export function buildHead() {
  const group = new THREE.Group();
  const skin = buildSkin({scale: 0.56, round: 28, side: THREE.DoubleSide});
  const upper = new THREE.Group(), lower = new THREE.Group();
  upper.position.copy(HINGE);
  lower.position.copy(HINGE);
  group.add(upper, lower);
  const add = (parent, geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(HINGE).negate();
    parent.add(mesh);
    return mesh;
  };
  const ease = (row) => 1 - (1 - row) ** 1.35;                  // closer rows towards the snout
  const lipTone = (u, angle, u0 = 0.14) => (angle < 0.24 || angle > Math.PI - 0.24 ? smooth(u0, u0 + 0.06, u) : 0);

  add(upper, buildSheet(110, 72, (row, column) => upperPoint(ease(row), column * Math.PI), (row, column) => {
    const u = ease(row), angle = column * Math.PI;
    return [-u * HEAD_LONG, column * 0.5, 0, lipTone(u, angle)];
  }, {flip: true}), skin);
  add(lower, buildSheet(90, 56, (row, column) => lowerPoint(ease(row), column * Math.PI), (row, column) => {
    const u = ease(row), angle = column * Math.PI;
    return [-u * HEAD_LONG, 1 - column * 0.5, angle > 0.9 && angle < Math.PI - 0.9 ? 1 : 0, lipTone(u, angle)];
  }), skin);

  const mouth = buildMouth({outline: readOutline, long: HEAD_LONG, hinge: HINGE, group, upper, lower, add});

  // eyes with lids, heat pits, nostrils
  const eyeMaterial = buildEyeMaterial();
  const lidMaterial = buildSkin({scale: 0.16, round: 30, side: THREE.DoubleSide});
  const dark = new THREE.MeshStandardMaterial({color: 0x010102, roughness: 0.5});
  const eyeList = [-1, 1].map((half) => {
    const angle = half > 0 ? 0.46 : Math.PI - 0.46;            // half > 0 is +z, which is the angle near 0
    const spot = upperPoint(0.63, angle);
    const out = new THREE.Vector3(0.3, 0.14, half).normalize();
    const socket = new THREE.Group();
    socket.position.copy(spot).addScaledVector(out, -0.2).sub(HINGE);
    socket.lookAt(socket.position.clone().add(out));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.52, 36, 28), eyeMaterial);
    const lidList = [1, -1].map((end) => {
      const cap = new THREE.SphereGeometry(0.56, 32, 14, 0, Math.PI * 2, 0, 1.25);
      const count = cap.attributes.position.count;
      const coordList = new Float32Array(count * 2);
      for (let number = 0; number < count; number += 1) coordList.set([-5 + cap.attributes.position.getY(number), cap.attributes.uv.getX(number)], number * 2);
      cap.setAttribute("aCoord", new THREE.BufferAttribute(coordList, 2));
      cap.setAttribute("aTone", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      const lid = new THREE.Mesh(cap, lidMaterial);
      socket.add(lid);
      return {lid, end};
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.09, 10, 48), dark);
    rim.position.z = 0.02;
    socket.add(ball, rim);
    upper.add(socket);
    for (const [u, turn, size] of [[0.83, 0.34, 0.2], [0.945, 0.62, 0.13]]) {
      const hole = upperPoint(u, half > 0 ? turn : Math.PI - turn);
      const pit = new THREE.Mesh(new THREE.SphereGeometry(size, 14, 10), dark);
      pit.position.copy(hole).sub(HINGE);
      pit.scale.set(1.2, 0.8, 0.45);
      pit.lookAt(pit.position.clone().add(new THREE.Vector3(0.5, 0.2, half)));
      const lipRing = new THREE.Mesh(new THREE.TorusGeometry(size, size * 0.3, 8, 24), lidMaterial.clone());
      lipRing.material = new THREE.MeshPhysicalMaterial({color: 0x2a2418, roughness: 0.25, clearcoat: 1});
      lipRing.position.copy(pit.position);
      lipRing.quaternion.copy(pit.quaternion);
      lipRing.scale.set(1.2, 0.8, 0.8);
      upper.add(pit, lipRing);
    }
    return {socket, lidList};
  });

  // the forked tongue
  const tongueMaterial = new THREE.MeshPhysicalMaterial({color: 0x351052, roughness: 0.25, clearcoat: 1, emissive: 0x1c0430});
  const tongue = new THREE.Group();
  tongue.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.8, 0.28, 0.1], [1.6, 0.12, -0.08], [2.4, 0, 0]].map((spot) => new THREE.Vector3(...spot))), 24, 0.14, 10), tongueMaterial));
  for (const half of [-1, 1]) {
    const tine = new THREE.Mesh(buildSpike([[0, 0, 0], [0.7, 0.05, half * 0.3], [1.4, 0, half * 0.75]], 0.13, 8, 14), tongueMaterial);
    tine.position.x = 2.4;
    tongue.add(tine);
  }
  group.add(tongue);
  group.traverse((part) => { part.frustumCulled = false; });

  // `lift` raises the upper jaw further, for a mouth seen from below
  group.pose = ({open = 0, shut = 0, tongue: flick = 0, fire = 1, time = 0, lift = 0} = {}) => {
    // as it gapes a viper's head spreads into a broad triangle; the upper jaw stays nearly level, so its scales and eyes are seen above the
    // mouth, and the lower one, shorter, drops
    const spread = smooth(0.12, 0.85, open);
    const wide = mix(1, WIDE, spread);
    upper.rotation.z = open * (0.16 + lift);
    lower.rotation.z = -open * 0.92;
    upper.scale.set(1, 1, wide);
    lower.scale.set(mix(1, 0.82, spread), 1, wide);
    for (const {socket} of eyeList) socket.scale.set(1 + spread * 0.3, 1 + spread * 0.3, 1 / mix(1, 1.45, spread));          // the eyes start out of a gaping head
    group.wide = wide;
    mouth.pose(open, fire, time, wide);
    eyeMaterial.uniforms.fire.value = fire;
    for (const {lidList} of eyeList) {
      for (const {lid, end} of lidList) lid.rotation.x = end > 0 ? mix(-0.5, 1.05, shut) : mix(Math.PI + 0.5, Math.PI - 1.05, shut);
    }
    tongue.visible = flick > 0.02 && open < 0.15;
    tongue.position.set(HEAD_LONG * 0.93 - 2.2 * (1 - flick), -0.14, 0);
    tongue.rotation.z = Math.sin(time * 23) * 0.22 * flick;
    // when the mouth gapes the forked tongue reaches out over the lower jaw
    if (open >= 0.15) {
      tongue.visible = true;
      tongue.position.set(HEAD_LONG * 0.5, -0.68, 0).sub(HINGE).applyAxisAngle(FORWARD_AXIS, lower.rotation.z).add(HINGE);
      tongue.rotation.z = lower.rotation.z + 0.13 + Math.sin(time * 11) * 0.07;
    }
    tongue.scale.set(open >= 0.15 ? 1.05 : 1, 1, open >= 0.15 ? 1.6 : 1);
  };
  group.pose();
  // where a fang's tip is in the world, for the drop that falls from it
  group.readFang = (into) => mouth.bead.getWorldPosition(into);
  group.readEye = (half, into) => eyeList[half > 0 ? 1 : 0].socket.getWorldPosition(into);

  return group;
}

// How thick the body is `s` units behind the head
const THICK = [[0, 1.3], [2.6, 1.72], [4.5, 1.75], [13, 2.25], [30, 2.75], [90, 2.85], [150, 2.1], [200, 1.15], [235, 0.36], [250, 0.04]];
export function radiusAt(s) {
  const place = Math.max(0, THICK.findLastIndex(([from]) => from <= s));
  const [from, one] = THICK[place];
  const [to, two] = THICK[Math.min(place + 1, THICK.length - 1)];

  return mix(one, two, smooth(0, 1, to === from ? 0 : clamp((s - from) / (to - from))));
}

// The body as a skin over a path. `lay(pointAt, {girth, breath, time})`: `pointAt(s, into)` gives the middle of the body `s` units behind the head.
// After `lay`, `centres`, `ups` and `sides` hold each ring's frame, and `sList` its place
export function buildBody({long = 250, rings = 620, sides = 44, skin = buildSkin(), thick = radiusAt} = {}) {
  const count = (rings + 1) * (sides + 1);
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), coord = new Float32Array(count * 2), tone = new Float32Array(count * 3);
  const sList = Array.from({length: rings + 1}, (_, number) => long * (number / rings) ** 1.2);
  const index = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    for (let side = 0; side <= sides; side += 1) {
      const number = ring * (sides + 1) + side;
      const down = Math.sin((side / sides) * Math.PI * 2);
      coord.set([sList[ring], side / sides], number * 2);
      tone.set([smooth(-0.62, -0.8, down), 0, 0], number * 3);
      // wound so that the outer side is the front
      if (ring < rings && side < sides) index.push(number, number + 1, number + sides + 1, number + 1, number + sides + 2, number + sides + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [["position", position, 3], ["normal", normal, 3], ["aCoord", coord, 2], ["aTone", tone, 3]]) {
    geometry.setAttribute(name, new THREE.BufferAttribute(list, size));
  }
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, skin);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;

  const centres = Array.from({length: rings + 1}, () => new THREE.Vector3());
  const ups = Array.from({length: rings + 1}, () => new THREE.Vector3(0, 1, 0));
  const acrossList = Array.from({length: rings + 1}, () => new THREE.Vector3(0, 0, 1));
  const radiusList = new Float32Array(rings + 1);
  const forward = new THREE.Vector3(), up = new THREE.Vector3(), flat = new THREE.Vector3(), at = new THREE.Vector3(), out = new THREE.Vector3();

  const lay = (pointAt, {girth = 1, breath = 0, time = 0, headUp = UP} = {}) => {
    for (let ring = 0; ring <= rings; ring += 1) pointAt(sList[ring], centres[ring]);
    up.copy(headUp);
    for (let ring = 0; ring <= rings; ring += 1) {
      forward.subVectors(centres[Math.max(0, ring - 1)], centres[Math.min(rings, ring + 1)]).normalize();
      up.addScaledVector(forward, -up.dot(forward)).normalize();
      // where the body lies or runs level, its back turns up again; where it stands, the frame is only carried on
      flat.copy(UP).addScaledVector(forward, -forward.y);
      const level = flat.length();
      if (level > 0.2) up.lerp(flat.divideScalar(level), 0.16 * smooth(0.2, 0.9, level)).normalize();
      ups[ring].copy(up);
      acrossList[ring].crossVectors(forward, up).normalize();
    }
    for (let ring = 0; ring <= rings; ring += 1) {
      const s = sList[ring];
      const ribs = 1 + (Math.sin(s * 2.3) * 0.012 + Math.sin(s * 0.21 - time * 2.4) * 0.05 * breath * smooth(6, 20, s)) ;
      const radius = thick(s) * girth * ribs;
      radiusList[ring] = radius;
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side / sides) * Math.PI * 2;
        const c = Math.cos(angle), sn = Math.sin(angle);
        const keel = Math.exp(-(((sn - 1) / 0.035) ** 2)) * 0.07;
        const wide = radius * 1.14 * c;
        const high = radius * (sn > 0 ? (0.94 + keel) * sn : 0.74 * -((-sn) ** 0.8));
        at.copy(centres[ring]).addScaledVector(acrossList[ring], wide).addScaledVector(ups[ring], high);
        const number = (ring * (sides + 1) + side) * 3;
        position[number] = at.x;
        position[number + 1] = at.y;
        position[number + 2] = at.z;
        out.copy(acrossList[ring]).multiplyScalar(c / 1.14).addScaledVector(ups[ring], sn / (sn > 0 ? 0.94 : 0.74)).normalize();
        normal[number] = out.x;
        normal[number + 1] = out.y;
        normal[number + 2] = out.z;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
  };
  // the ring nearest to `s`
  const ringAt = (s) => Math.min(rings, Math.round(rings * clamp(s / long) ** (1 / 1.2)));

  return {mesh, skin, lay, centres, ups, acrossList, radiusList, sList, ringAt};
}

// Long scales along the neck that stand up in bands of the music: each pair hears one frequency, the lowest by the head
export function buildHood(random, pairs = 15) {
  const group = new THREE.Group();
  const blade = new THREE.ConeGeometry(0.42, 3.4, 5).translate(0, 1.7, 0).scale(1, 1, 0.35);
  const glass = new THREE.MeshPhysicalMaterial({color: 0x080a10, metalness: 0.4, roughness: 0.12, clearcoat: 1, flatShading: true});
  const edge = new THREE.ConeGeometry(0.14, 2.3, 4).translate(0, 2.3, 0).scale(1, 1, 1.3);
  const light = new THREE.MeshBasicMaterial({color: 0xffffff});
  const blades = new THREE.InstancedMesh(blade, glass, pairs * 2);
  const cores = new THREE.InstancedMesh(edge, light, pairs * 2);
  for (const mesh of [blades, cores]) { mesh.frustumCulled = false; group.add(mesh); }
  const part = new THREE.Object3D(), matrix = new THREE.Matrix4();
  const out = new THREE.Vector3(), back = new THREE.Vector3(), colour = new THREE.Color();

  group.show = (body, bandOf, {rise = 1, girth = 1} = {}) => {
    for (let pair = 0; pair < pairs; pair += 1) {
      const s = 1.6 + pair * 1.15;
      const ring = body.ringAt(s);
      const level = bandOf(pair / pairs * 0.85 + 0.04);
      const radius = body.radiusList[ring];
      back.subVectors(body.centres[Math.min(ring + 3, body.centres.length - 1)], body.centres[Math.max(0, ring - 3)]).normalize();
      [-1, 1].forEach((half, number) => {
        out.copy(body.acrossList[ring]).multiplyScalar(half).addScaledVector(body.ups[ring], 0.55).normalize();
        part.position.copy(body.centres[ring]).addScaledVector(out, radius * 0.8);
        const lift = (0.12 + level ** 1.5 * 1.25) * rise;          // how far it stands off the neck
        const way = back.clone().multiplyScalar(Math.cos(lift)).addScaledVector(out, Math.sin(lift)).normalize();
        part.quaternion.setFromUnitVectors(UP, way);
        part.scale.setScalar((0.2 + level * 1.05) * girth * (0.55 + 0.45 * Math.sin(Math.PI * (pair + 1.5) / (pairs + 2))));
        part.updateMatrix();
        matrix.copy(part.matrix);
        blades.setMatrixAt(pair * 2 + number, matrix);
        cores.setMatrixAt(pair * 2 + number, matrix);
        cores.setColorAt(pair * 2 + number, colour.copy(venom.one.value).lerp(venom.two.value, pair / pairs).multiplyScalar((0.12 + level ** 2 * 2.6) * venom.glow.value));
      });
    }
    blades.instanceMatrix.needsUpdate = cores.instanceMatrix.needsUpdate = true;
    if (cores.instanceColor) cores.instanceColor.needsUpdate = true;
  };

  return group;
}
