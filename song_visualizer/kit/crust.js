// The black sun torn open: its crust is real broken plates with thickness and glowing edges that lift and drift apart, a knot of molten fire
// boils deep behind them, and shafts of light stream out through the cracks. It stands far off in the sun's direction and always faces the eye.
import * as THREE from "three";
import {NOISE} from "./eclipse.js";

const FAR = 560;                     // behind every stone, inside the sky
const PLATES = 46;
const THICK = 0.13;                  // of a plate, in radii of the sun

// The crust of a ball one unit round, broken into plates along ragged lines
function buildPlates(random) {
  const seedList = Array.from({length: PLATES}, (_, number) => {
    const y = 1 - (2 * (number + 0.5)) / PLATES;
    const turn = number * 2.39996 + random() * 0.8;
    const at = new THREE.Vector3(Math.cos(turn) * Math.sqrt(1 - y * y), y, Math.sin(turn) * Math.sqrt(1 - y * y));
    return {at: at.add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.3)).normalize(), lot: random()};
  });
  const ball = new THREE.IcosahedronGeometry(1, 68);                  // its triangles share no corners
  const spots = ball.attributes.position;
  const spot = new THREE.Vector3();
  const warped = new THREE.Vector3();
  const warp = (at) => warped.set(at.x + 0.085 * Math.sin(at.y * 13 + at.z * 7) + 0.024 * Math.sin(at.z * 31 + at.x * 19), at.y + 0.085 * Math.sin(at.z * 11 + at.x * 9) + 0.024 * Math.sin(at.x * 29 + at.y * 23),
                                  at.z + 0.085 * Math.sin(at.x * 12 + at.y * 8) + 0.024 * Math.sin(at.y * 27 + at.z * 21));
  // the two seeds nearest to a place, the nearest first
  const findPair = (at) => {
    warp(at);
    let [best, next] = [0, -1];
    for (let number = 1; number < seedList.length; number += 1) {
      const far = seedList[number].at.distanceToSquared(warped);
      if (far < seedList[best].at.distanceToSquared(warped)) [best, next] = [number, best];
      else if (next < 0 || far < seedList[next].at.distanceToSquared(warped)) next = number;
    }
    return [best, next];
  };
  // a corner on a crack is moved onto the line between its two plates, so a crack runs clean and not in the steps of the triangles
  const snappedDict = new Map();
  const snap = (at) => {
    const key = `${at.x.toFixed(4)},${at.y.toFixed(4)},${at.z.toFixed(4)}`;
    if (!snappedDict.has(key)) {
      const moved = at.clone();
      for (let round = 0; round < 3; round += 1) {
        const [best, next] = findPair(moved);
        const [one, two] = [seedList[best].at, seedList[next].at];
        const off = warped.distanceToSquared(one) - warped.distanceToSquared(two);
        const apart = two.clone().sub(one);
        moved.addScaledVector(apart, (-off / (2 * apart.lengthSq())) * 0.8).normalize();
      }
      snappedDict.set(key, moved.distanceTo(at) < 0.03 ? moved : at.clone());
    }
    return snappedDict.get(key);
  };
  const triangleList = [];
  for (let first = 0; first < spots.count; first += 3) {
    const cornerList = [0, 1, 2].map((step) => new THREE.Vector3().fromBufferAttribute(spots, first + step));
    spot.copy(cornerList[0]).add(cornerList[1]).add(cornerList[2]).normalize();
    triangleList.push({cornerList, plate: findPair(spot)[0]});
  }
  // an edge that only one triangle of a plate holds lies on the crack
  const keyOf = (one, two, plate) => [one, two].map((corner) => `${corner.x.toFixed(4)},${corner.y.toFixed(4)},${corner.z.toFixed(4)}`).sort().join("|") + `|${plate}`;
  const useDict = new Map();
  for (const {cornerList, plate} of triangleList) for (let step = 0; step < 3; step += 1) {
    const key = keyOf(cornerList[step], cornerList[(step + 1) % 3], plate);
    useDict.set(key, (useDict.get(key) ?? 0) + 1);
  }
  const rimSet = new Set();
  for (const {cornerList, plate} of triangleList) for (let step = 0; step < 3; step += 1) {
    const [one, two] = [cornerList[step], cornerList[(step + 1) % 3]];
    if (useDict.get(keyOf(one, two, plate)) === 1) for (const corner of [one, two]) rimSet.add(keyOf(corner, corner, plate));
  }
  const [positions, centres, marks] = [[], [], []];
  const add = (corner, depth, plate, isWall) => {
    const isRim = rimSet.has(keyOf(corner, corner, plate));
    const to = isRim ? snap(corner) : corner;
    const rough = 1 + 0.035 * Math.sin(to.x * 17 + to.y * 11) * Math.sin(to.z * 19 + to.x * 5);
    positions.push(to.x * depth * rough, to.y * depth * rough, to.z * depth * rough);
    const {at, lot} = seedList[plate];
    centres.push(at.x, at.y, at.z, lot);
    marks.push(isWall, isRim ? 1 : 0);
  };
  for (const {cornerList, plate} of triangleList) {
    for (const corner of cornerList) add(corner, 1, plate, 0);
    for (const step of [0, 2, 1]) add(cornerList[step], 1 - THICK, plate, 1);
    for (let step = 0; step < 3; step += 1) {
      const [one, two] = [cornerList[step], cornerList[(step + 1) % 3]];
      if (useDict.get(keyOf(one, two, plate)) !== 1) continue;
      for (const [corner, depth] of [[one, 1], [one, 1 - THICK], [two, 1], [two, 1], [one, 1 - THICK], [two, 1 - THICK]]) add(corner, depth, plate, depth < 1 ? 0.8 : 0.35);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aPlate", new THREE.Float32BufferAttribute(centres, 4));
  geometry.setAttribute("aMark", new THREE.Float32BufferAttribute(marks, 2));

  return geometry;
}

export function buildCrust(random) {
  const uniforms = {now: {value: 0}, opened: {value: 0}, beat: {value: 0}};
  const plates = new THREE.Mesh(buildPlates(random), new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aPlate; attribute vec2 aMark; uniform float now, opened, beat; varying vec3 vSpot, vSeen; varying vec2 vMark; varying float vOpen;
      vec3 turn(vec3 v, vec3 axis, float angle) { return v * cos(angle) + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - cos(angle)); }
      void main() {
        vec3 centre = aPlate.xyz;
        float lot = aPlate.w;
        float open_ = opened * (0.55 + 0.45 * lot) * (1.0 + beat * 0.16 + 0.04 * sin(now * 1.7 + lot * 30.0));
        float front = smoothstep(-0.35, 1.0, centre.z);
        // away from the middle of the face, outward, and tumbling a little about itself
        vec3 axis = normalize(cross(vec3(0.0, 0.0, 1.0), centre) + vec3(0.0001, 0.0, 0.0));
        vec3 place = centre + turn(position - centre, normalize(vec3(lot * 2.0 - 1.0, centre.y, 0.6 - lot)), open_ * (fract(lot * 7.3) - 0.5) * 1.5) * (1.0 - open_ * 0.1);
        float swing = open_ * front * 0.48;
        place = turn(place, axis, swing);
        place += turn(centre, axis, swing) * open_ * (0.03 + 0.17 * fract(lot * 3.7));
        vSpot = position; vMark = aMark; vOpen = open_;
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        vSeen = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${NOISE} uniform float now, opened, beat; varying vec3 vSpot, vSeen; varying vec2 vMark; varying float vOpen;
      void main() {
        vec3 across = cross(dFdx(vSeen), dFdy(vSeen));
        vec3 side = across / max(length(across), 0.0000001);
        vec3 toEye = normalize(-vSeen);
        if (dot(side, toEye) < 0.0) side = -side;
        vec3 grain = vSpot * 9.0;
        float base = heap(grain);
        vec3 rough = vec3(heap(grain + vec3(0.2, 0.0, 0.0)) - base, heap(grain + vec3(0.0, 0.2, 0.0)) - base, heap(grain + vec3(0.0, 0.0, 0.2)) - base) / 0.2;
        side = normalize(side - (rough - side * dot(rough, side)) * 0.55);
        float rim = pow(1.0 - max(dot(side, toEye), 0.0), 2.5);
        vec3 colour = vec3(0.006, 0.0018, 0.003) * (0.3 + base * 2.0);
        colour += vec3(0.16, 0.025, 0.006) * pow(max(dot(side, normalize(vec3(-0.5, 0.6, 0.6))), 0.0), 3.0) * (0.4 + base);
        colour += vec3(0.55, 0.09, 0.012) * rim * (0.25 + opened);
        float vein = pow(clamp(1.0 - abs(heap(vSpot * 5.5) - heap(vSpot * 6.0 + 7.0)) * 4.2, 0.0, 1.0), 16.0);
        colour += fireRamp(0.42) * vein * (0.1 + opened * 0.7 + beat * 0.4);
        float boil = heap(vSpot * 7.0 + vec3(0.0, now * 1.3, 0.0));
        // the broken sides: black rock at their outer edge, glowing hotter the deeper they go, split by grain
        float wall = smoothstep(0.1, 0.4, vMark.x);
        float deep = clamp((vMark.x - 0.35) / 0.45, 0.0, 1.0);
        float grit = heap(vSpot * 27.0);
        float seam = pow(clamp(1.0 - abs(heap(vSpot * 13.0) - heap(vSpot * 14.0 + 3.0)) * 4.0, 0.0, 1.0), 9.0);
        vec3 broken = vec3(0.02, 0.004, 0.003) * (0.4 + grit * 2.0) + fireRamp(0.88 - boil * boil * 0.9 - deep * 0.3) * (deep * deep * (0.15 + boil * 0.75) * smoothstep(0.3, 0.7, grit) + seam * 0.55);
        colour = mix(colour, broken, wall * smoothstep(0.02, 0.25, opened));
        colour += fireRamp(0.45) * pow(clamp(vMark.y, 0.0, 1.0), 9.0) * smoothstep(0.02, 0.3, vOpen) * (0.25 + beat * 0.35) * (0.3 + boil);
        gl_FragColor = vec4(clamp(colour, 0.0, 2.2), 1.0);       // one pixel far too bright becomes a great white ball in the glow
      }`}));
  // the knot of fire in its depth: its own skin boils, and it turns against the crust
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 40), new THREE.ShaderMaterial({uniforms,
    vertexShader: `${NOISE} uniform float now, beat; varying vec3 vSpot, vSide, vSeen;
      void main() {
        float swell = heap(position * 6.0 + vec3(0.0, now * 0.9, now * 0.4));
        vec3 place = position * (0.78 + swell * 0.55 + beat * 0.08);
        vSpot = position; vSide = normalize(normalMatrix * position); vec4 seen = modelViewMatrix * vec4(place, 1.0); vSeen = seen.xyz; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${NOISE} uniform float now, beat; varying vec3 vSpot, vSide, vSeen;
      void main() {
        float face = clamp(dot(vSide, normalize(-vSeen)), 0.0, 1.0);
        vec3 swirl = vSpot * 7.0 + heap(vSpot * 4.0 + now * 0.4) * 2.4;
        float boil = heap(swirl + vec3(now * 0.8, -now * 0.6, 0.0));
        float hot = pow(clamp(boil * 1.5 - 0.18, 0.0, 1.0), 2.0);
        vec3 colour = fireRamp(0.9 - hot * 1.05 - face * 0.08) * (0.08 + hot * 0.78) * (0.85 + beat * 0.4);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  // shafts of light out through the cracks, over sky, stones and sea
  const shafts = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    // so wide a sheet would be cut off in a straight line at the camera's far end; it is not depth tested, so its depth is set to the middle
    vertexShader: "varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = 0.0; }",
    fragmentShader: `${NOISE} uniform float now, opened, beat; varying vec2 at;
      void main() {
        float r = length(at);
        vec2 unit = at / max(r, 0.0001);
        float one = soft(vec3(unit * 6.0, now * 0.45)), two = soft(vec3(unit * 15.0 + 4.0, now * 0.8));
        float ray = pow(clamp(one * 1.55 - 0.42, 0.0, 1.0), 2.4) + pow(clamp(two * 1.6 - 0.55, 0.0, 1.0), 3.0) * 0.6;
        float reach = smoothstep(0.45, 1.25, r) * exp(-max(r - 1.0, 0.0) * 0.34) * smoothstep(13.0, 8.0, r);
        float dust = 0.7 + 0.6 * soft(vec3(at * 1.3, now * 0.5));
        gl_FragColor = vec4(vec3(1.0, 0.27, 0.05) * ray * reach * dust * opened * (0.24 + beat * 0.32), 1.0);
      }`}));
  shafts.renderOrder = 9;
  const ball = new THREE.Group();
  ball.add(plates, core);
  const group = new THREE.Group();
  group.add(ball, shafts);
  plates.frustumCulled = false;

  return {group, show(t, {eye, sunDir, sunR, opened, beat}) {
    group.visible = opened > 0.015;
    if (!group.visible) return;
    uniforms.now.value = t;
    uniforms.opened.value = opened;
    uniforms.beat.value = beat;
    group.position.copy(eye).addScaledVector(sunDir, FAR);
    group.lookAt(eye);
    group.scale.setScalar(FAR * sunR * 0.985);
    // the eye's own way round turns the ball a little, so the depth between plates and core is seen
    ball.rotation.set(Math.sin(t * 0.23) * 0.09, -eye.x * 0.007 + Math.sin(t * 0.31) * 0.1, 0);
    core.rotation.set(t * 0.21, -eye.x * 0.012 - t * 0.33, t * 0.13);
  }};
}
