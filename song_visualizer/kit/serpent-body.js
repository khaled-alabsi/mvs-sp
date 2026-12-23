// The serpent of the effect `serpent`: a viper's flat broad head with its jaws, fangs, eyes and pits, and a body of black glass that is laid
// anew along any path for every frame.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {buildSkin, venom} from "./serpent-glsl.js";

export const HEAD_LONG = 8;              // from the neck to the snout, in units of the head's own shape
export const HEAD_SIZE = 1.3;            // how much larger than its own shape the head is shown
const HINGE = new THREE.Vector3(1.1, -0.42, 0);
const UP = new THREE.Vector3(0, 1, 0);

// The head's outline along its length: share of the length, half width, height of the crown, height of the mouth's line, depth of the lower jaw
const OUTLINE = [
  [0, 1.32, 1.12, -0.33, -1.02], [0.1, 2.05, 1.28, -0.42, -1.45], [0.22, 2.75, 1.36, -0.46, -1.75], [0.35, 2.62, 1.34, -0.4, -1.6],
  [0.5, 1.95, 1.22, -0.32, -1.25], [0.62, 1.66, 1.22, -0.3, -1.08], [0.74, 1.34, 1.0, -0.26, -0.94], [0.86, 1.1, 0.86, -0.2, -0.8],
  [0.94, 0.9, 0.74, -0.13, -0.62], [0.985, 0.6, 0.52, -0.06, -0.4], [1, 0.04, 0.14, 0.02, -0.12],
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
        vec3 colour = iris * (0.45 + 0.75 * fire) * smoothstep(-0.1, 0.5, vAt.z);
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

  // the inside of the mouth: a ribbed, wet, violet flesh that glows from the throat
  const flesh = new THREE.ShaderMaterial({
    uniforms: {one: venom.one, two: venom.two, fire: {value: 0.6}},
    side: THREE.DoubleSide,
    vertexShader: "attribute vec2 aCoord; varying vec2 vCoord; varying vec3 vN, vV; void main() { vCoord = aCoord; vN = normalMatrix * normal; vec4 seen = modelViewMatrix * vec4(position, 1.0); vV = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform vec3 one, two; uniform float fire; varying vec2 vCoord; varying vec3 vN, vV;
      void main() {
        float along = -vCoord.x / ${HEAD_LONG.toFixed(1)};
        float across = vCoord.y;
        float ridge = 0.5 + 0.5 * sin(along * 46.0 + sin(across * 18.0) * 1.5);
        float middle = exp(-pow((across - 0.5) * 5.0, 2.0));
        vec3 colour = mix(vec3(0.07, 0.0, 0.035), vec3(0.42, 0.06, 0.14), smoothstep(0.1, 0.9, along)) * (0.55 + ridge * 0.45);
        colour *= (0.4 + 0.6 * abs(dot(normalize(vN), normalize(vV)))) * (0.4 + 0.6 * smoothstep(0.06, 0.45, along + abs(across - 0.5) * 0.3));
        // the gullet: a round dark way down, ringed by the venom's light
        float gullet = length(vec2((along - 0.16) / 0.13, (across - 0.5) / 0.2));
        colour *= 0.42 + 0.58 * smoothstep(0.3, 1.5, gullet);
        colour += vec3(0.07, 0.008, 0.06) * (0.6 + ridge * 0.6);          // never black, seen from inside
        colour += one * middle * smoothstep(0.96, 1.0, sin(across * 60.0)) * 0.12 * fire * smoothstep(0.7, 0.3, along);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const inside = (u, column, top) => {
    const {width, lip} = readOutline(u);
    const c = Math.cos(column * Math.PI), s = Math.sin(column * Math.PI);
    const deep = smooth(0.2, 1.7, width);                 // shallow where the head is narrow, so it never breaks through the snout
    const y = top ? lip + 0.34 * s * deep + 0.01 : lip - 0.06 - 0.36 * s * deep;
    return new THREE.Vector3(u * HEAD_LONG * (top ? 1 : 0.965), y, width * (top ? 0.975 : 0.9) * Math.sign(c) * Math.abs(c) ** 0.8);
  };
  const mouthData = (row, column) => [-ease(row) * HEAD_LONG, column];
  const roof = add(upper, buildSheet(40, 24, (row, column) => inside(ease(row), column, true), mouthData), flesh);
  const floor = add(lower, buildSheet(40, 24, (row, column) => inside(ease(row), column, false), mouthData, {flip: true}), flesh);

  // teeth and fangs
  const ivory = new THREE.MeshPhysicalMaterial({color: 0xe8e4d0, roughness: 0.18, clearcoat: 1, emissive: 0x20300c});
  const tooth = buildSpike([[0, 0, 0], [0, 0.22, 0], [-0.1, 0.45, 0]], 0.07, 7, 8);
  const mouthList = [];                 // teeth and flesh, which are inside a shut mouth and are hidden then
  for (const half of [-1, 1]) {
    for (let number = 0; number < 11; number += 1) {
      const u = 0.34 + number * 0.055;
      const {width, lip} = readOutline(u);
      const low = add(lower, tooth, ivory);
      low.position.add(new THREE.Vector3(u * HEAD_LONG * 0.965, lip - 0.12, half * width * 0.93 * 0.84));
      low.scale.setScalar(0.8 + (number % 3) * 0.2);
      const high = add(upper, tooth, ivory);
      high.position.add(new THREE.Vector3(u * HEAD_LONG, lip + 0.08, half * width * 0.6));
      high.scale.set(0.9, -0.9, 0.9);
      mouthList.push(low, high);
    }
  }
  const fangShape = buildSpike([[0, 0, 0], [0.28, -0.75, 0], [0.2, -1.65, 0], [-0.18, -2.45, 0]], 0.24, 14, 30);
  const tipMaterial = new THREE.MeshBasicMaterial({color: 0xffffff});
  const fangList = [-1, 1].map((half) => {
    const fang = new THREE.Group();
    const {lip} = readOutline(0.84);
    fang.position.set(0.84 * HEAD_LONG, lip + 0.16, half * 0.62).sub(HINGE);
    const bone = new THREE.Mesh(fangShape, ivory);
    const sheath = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 10), flesh);
    sheath.scale.set(1, 0.9, 0.8);
    sheath.geometry.setAttribute("aCoord", new THREE.Float32BufferAttribute(new Float32Array(sheath.geometry.attributes.position.count * 2).fill(0.5), 2));
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), tipMaterial);
    bead.position.set(-0.18, -2.45, 0);
    fang.add(bone, sheath, bead);
    upper.add(fang);
    return {fang, bead};
  });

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
  const tongueMaterial = new THREE.MeshPhysicalMaterial({color: 0x14061c, roughness: 0.25, clearcoat: 1, emissive: 0x0c0214});
  const tongue = new THREE.Group();
  tongue.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(2.4, 0, 0)), 8, 0.13, 8), tongueMaterial));
  for (const half of [-1, 1]) {
    const tine = new THREE.Mesh(buildSpike([[0, 0, 0], [0.7, 0.05, half * 0.3], [1.4, 0, half * 0.75]], 0.13, 8, 14), tongueMaterial);
    tine.position.x = 2.4;
    tongue.add(tine);
  }
  group.add(tongue);

  // the skin that stretches at the corners of the open mouth
  const webMaterial = new THREE.MeshPhysicalMaterial({color: 0x4a0a22, roughness: 0.3, clearcoat: 1, emissive: 0x200414, side: THREE.DoubleSide});
  const webList = [-1, 1].map((half) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(10 * 2 * 3), 3));
    const index = [];
    for (let n = 0; n < 9; n += 1) index.push(n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 2, n * 2 + 1, n * 2 + 3);
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, webMaterial);
    mesh.frustumCulled = false;
    group.add(mesh);
    return {geometry, half, mesh};
  });

  group.traverse((part) => { part.frustumCulled = false; });
  const at = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 0, 1);

  group.pose = ({open = 0, shut = 0, tongue: flick = 0, fire = 1, time = 0} = {}) => {
    upper.rotation.z = open * 0.5;
    lower.rotation.z = -open * 0.92;
    for (const part of [roof, floor, ...mouthList, ...webList.map((web) => web.mesh)]) part.visible = open > 0.04;
    flesh.uniforms.fire.value = (0.35 + open * 0.75) * fire;
    for (const {fang, bead} of fangList) {
      fang.rotation.z = mix(-1.5, 0.12, smooth(0.08, 0.75, open));
      fang.visible = open > 0.06;
      bead.material.color.copy(venom.one.value).multiplyScalar(1.6 * fire);
    }
    eyeMaterial.uniforms.fire.value = fire;
    for (const {lidList} of eyeList) {
      for (const {lid, end} of lidList) lid.rotation.x = end > 0 ? mix(-0.5, 1.05, shut) : mix(Math.PI + 0.5, Math.PI - 1.05, shut);
    }
    tongue.visible = flick > 0.02 && open < 0.15;
    tongue.position.set(HEAD_LONG * 0.93 - 2.2 * (1 - flick), -0.14, 0);
    tongue.rotation.z = Math.sin(time * 23) * 0.22 * flick;
    for (const {geometry, half} of webList) {
      const spots = geometry.attributes.position;
      for (let n = 0; n < 10; n += 1) {
        const u = 0.05 + n * 0.017;
        const {width, lip} = readOutline(u);
        at.set(u * HEAD_LONG, lip + 0.04, half * width * 0.95).sub(HINGE).applyAxisAngle(axis, upper.rotation.z).add(HINGE);
        spots.setXYZ(n * 2, at.x, at.y, at.z);
        at.set(u * HEAD_LONG * 0.965, lip - 0.08, half * width * 0.9).sub(HINGE).applyAxisAngle(axis, lower.rotation.z).add(HINGE);
        spots.setXYZ(n * 2 + 1, at.x, at.y, at.z);
      }
      spots.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  };
  group.pose();
  // where a fang's tip is in the world, for the drop that falls from it
  group.readFang = (into) => fangList[1].bead.getWorldPosition(into);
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
