// The panther: one black body with a rim of light, its legs and neck each a single skin that is swept anew over the joints for every moment, so that
// no knee or neck shows a step. It faces +x and stands on y = 0; about 11 long and 6 high. `pose` sets gait, crouch, rear, lying and the opening of
// its eyes from one set of numbers, so any moment is drawn alone.
import * as THREE from "three";
import {buildGlassMaterial, buildTube, mergeTubes} from "./neonwire-glass.js";
import {buildHead} from "./neonwire-head.js";
import {clamp} from "./song.js";

export const RUN_SPEED = 22, WALK_SPEED = 2.9;    // at these the paws of the gallop and of the walk stand still on the ground

const WHITE = 0xffffff;
const THICK = 0.085;

// A closed skin through cross sections [x, y, high, wide]
function loft(sections, around = 20) {
  const spine = new THREE.CatmullRomCurve3(sections.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const radii = new THREE.CatmullRomCurve3(sections.map(([, , high, wide], n) => new THREE.Vector3(n, high, wide)));
  const rows = sections.length * 6, points = [], faces = [];
  for (let row = 0; row <= rows; row += 1) {
    const share = row / rows, at = spine.getPoint(share), size = radii.getPoint(share);
    for (let step = 0; step < around; step += 1) {
      const turn = step / around * Math.PI * 2;
      points.push(at.x, at.y + Math.cos(turn) * size.y, Math.sin(turn) * size.z);
    }
  }
  for (let row = 0; row < rows; row += 1) for (let step = 0; step < around; step += 1) {
    const a = row * around + step, b = row * around + (step + 1) % around;
    faces.push(a, b, a + around, b, b + around, a + around);
  }
  for (const [row, flip] of [[0, true], [rows, false]]) {
    const at = spine.getPoint(row / rows), centre = points.length / 3;
    points.push(at.x, at.y, 0);
    for (let step = 0; step < around; step += 1) {
      const a = row * around + step, b = row * around + (step + 1) % around;
      faces.push(centre, flip ? b : a, flip ? a : b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

// A skin of `rows` rings that is laid anew along any curve in the x-y plane: `set` takes the curve's points and the radius at each of them
function sweep(rows, around, material, squeeze = 1) {
  const count = (rows + 1) * around + 2;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const faces = [];
  for (let row = 0; row < rows; row += 1) for (let step = 0; step < around; step += 1) {
    const a = row * around + step, b = row * around + (step + 1) % around;
    faces.push(a, a + around, b, b, a + around, b + around);
  }
  geometry.setIndex(faces);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const at = new THREE.Vector3(), way = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(0, 0, 1);
  return {mesh, set(points, radii) {
    const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
    const place = geometry.attributes.position, normal = geometry.attributes.normal;
    for (let row = 0; row <= rows; row += 1) {
      const share = row / rows;
      curve.getPoint(share, at);
      curve.getTangent(share, way);
      up.crossVectors(side, way).normalize();
      const x = share * (radii.length - 1), n = Math.min(radii.length - 2, Math.floor(x)), u = x - n;
      const soft = u * u * (3 - 2 * u);
      // the ends are drawn to a round cap
      const cap = Math.min(1, Math.sqrt(Math.min(share, 1 - share) * rows / 2 + 0.12));
      const radius = (radii[n] + (radii[n + 1] - radii[n]) * soft) * cap;
      for (let step = 0; step < around; step += 1) {
        const turn = step / around * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn);
        const i = row * around + step;
        place.setXYZ(i, at.x + up.x * c * radius, at.y + up.y * c * radius, at.z + up.z * c * radius + s * radius * squeeze);
        normal.setXYZ(i, up.x * c, up.y * c, up.z * c + s / squeeze);
      }
    }
    place.needsUpdate = normal.needsUpdate = true;
  }};
}

// A glass line that is laid anew, in the same way
function line(rows, material, tint, along) {
  const made = sweep(rows, 6, material);
  const count = made.mesh.geometry.attributes.position.count, colour = new THREE.Color(tint);
  const tints = new Float32Array(count * 3), data = new Float32Array(count * 3);
  for (let n = 0; n < count; n += 1) { tints.set([colour.r, colour.g, colour.b], n * 3); data.set([2, 0, along], n * 3); }
  made.mesh.geometry.setAttribute("aTint", new THREE.BufferAttribute(tints, 3));
  made.mesh.geometry.setAttribute("aData", new THREE.BufferAttribute(data, 3));
  return made;
}

// Black iron that hides all behind it, with a rim of its own light round every edge. `fill` turns it into a body of light: a dark core, a bright rim
// and currents that run inside
function buildHide() {
  return new THREE.ShaderMaterial({uniforms: {rim: {value: new THREE.Color(0x2a7dff)}, fill: {value: 0}, power: {value: 1}, time: {value: 0}, planes: {value: 0}},
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vNormal_, vLook, vPlace, vTurned;
      void main() { vPlace = (modelMatrix * vec4(position, 1.0)).xyz; vTurned = mat3(modelMatrix) * normal;vec4 seen = modelViewMatrix * vec4(position, 1.0); vNormal_ = normalize(normalMatrix * normal); vLook = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform vec3 rim; uniform float fill, power, time, planes; varying vec3 vNormal_, vLook, vPlace, vTurned;
      float chance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(chance(i), chance(i + vec3(1, 0, 0)), f.x), mix(chance(i + vec3(0, 1, 0)), chance(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(chance(i + vec3(0, 0, 1)), chance(i + vec3(1, 0, 1)), f.x), mix(chance(i + vec3(0, 1, 1)), chance(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() {
        float facing = clamp(abs(dot(normalize(vNormal_), normalize(vLook))), 0.0, 1.0);
        float edge = pow(1.0 - facing, 3.2);
        vec3 colour = vec3(0.0015, 0.002, 0.005) + rim * edge * (0.4 + 0.7 * power);
        if (planes > 0.0) {                                       // a light from above and ahead and one from the side lay the planes open
          vec3 way = normalize(vTurned);
          float lit = max(way.y, 0.0);
          float aside = abs(dot(way, normalize(vec3(0.6, 0.15, 0.8))));
          colour += planes * (rim * 0.5 + 0.06) * (0.3 + 0.7 * min(power, 1.0)) * (pow(lit, 2.0) * 0.085 + pow(aside, 3.0) * 0.022);
        }
        if (fill > 0.0) {
          float vein = smoothstep(0.035, 0.0, abs(soft(vPlace * 0.75 + vec3(time * 2.3, -time * 3.1, time)) - 0.5));
          float fine = smoothstep(0.02, 0.0, abs(soft(vPlace * 1.9 - vec3(time * 4.0, time * 2.0, 0.0)) - 0.5));
          float spark = step(0.985, chance(floor(vPlace * 5.0) + floor(time * 14.0)));
          colour += fill * (rim * edge * 2.4 + rim * 0.035 + (rim * 0.6 + 0.5) * (vein * 0.95 + fine * 0.35) + vec3(2.2) * spark);
        }
        gl_FragColor = vec4(colour, 1.0);
      }`});
}

export function buildPanther({lights = true} = {}) {
  const glass = buildGlassMaterial(), whiskerGlass = buildGlassMaterial();
  const iron = buildHide();
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const tubesOn = (group, list) => { const mesh = new THREE.Mesh(mergeTubes(list), glass); mesh.frustumCulled = false; group.add(mesh); return mesh; };
  const solid = (group, geometry, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geometry, iron); mesh.position.set(x, y, z); mesh.frustumCulled = false; group.add(mesh); return mesh; };
  const skinOn = (group, sections) => solid(group, loft(sections.map(([x, y, high, wide]) => [x, y, high * 1.08, wide * 1.08])));
  const tube = (points, tint, along, radius = THICK) => buildTube(points, radius, tint, {along});
  const both = (points, tint, along, radius) => [1, -1].map((side) => tube(points.map(([x, y, z]) => [x, y, z * side]), tint, along, radius));
  const group = (parent, x, y, z = 0) => { const made = new THREE.Group(); made.position.set(x, y, z); parent.add(made); return made; };
  const red = 0xff3a28, main = WHITE;

  // ---- torso, one skin from the hips to the shoulders: long, a deep chest, the belly tucked up to narrow hips ----
  const torso = group(body, 0, 4.1);
  const TORSO = [[-4.35, 0.15, 0.45, 0.35], [-3.6, 0.22, 0.95, 0.8], [-2.5, 0.2, 0.92, 0.86], [-1.0, 0.27, 0.6, 0.6], [0.5, 0.05, 0.95, 0.76], [2.0, -0.3, 1.68, 0.98], [3.2, -0.12, 1.4, 0.86], [4.1, 0.25, 0.72, 0.56]];
  skinOn(torso, TORSO);
  const along = (share, out) => TORSO.map(([x, y, high, wide]) => [x, y + Math.cos(share) * (high * 1.08 + out), Math.sin(share) * (wide * 1.08 + out)]);
  tubesOn(torso, [
    tube(along(0, 0.05), main, 0.55, 0.11),                                   // the back line
    tube(along(Math.PI, 0.05).slice(0, 7), main, 0.55),                       // the belly
    ...[-0.8, -0.1, 0.6].flatMap((x, n) => both([[x + 0.55, 0.6, 0.6], [x + 0.2, 0.1, 0.78 + n * 0.04], [x - 0.25, -0.45, 0.62 + n * 0.05]], red, 0.48 + n * 0.03, 0.045)),       // ribs
  ]);
  // the lines of the shoulder and the haunch, which move with their leg
  const muscle = (x, y, z, long, high, tint, at, points) => {
    const made = group(torso, x, y, z);
    tubesOn(made, [tube(points.map(([a, b]) => [a * long, b * high, Math.sign(z) * 0.3 * Math.sqrt(Math.max(0.05, 1 - a * a - b * b))]), tint, at, 0.07)]);
    return made;
  };
  const muscles = [1, -1].map((side) => [
    muscle(2.25, -0.05, 0.86 * side, 1.0, 1.45, main, 0.62, [[-0.75, 0.2], [-0.35, 0.75], [0.3, 0.75], [0.7, 0.15], [0.5, -0.55]]),
    muscle(-2.85, 0.14, 0.76 * side, 1.15, 0.95, main, 0.4, [[0.75, 0.25], [0.3, 0.75], [-0.4, 0.7], [-0.75, 0.05], [-0.45, -0.65]]),
  ]);
  // the shoulder blades, which stand up over the back as the weight comes onto a fore leg
  const blades = [1, -1].map((side) => solid(torso, new THREE.SphereGeometry(1, 20, 14).scale(0.85, 0.5, 0.3), 2.2, 0.95, 0.42 * side));

  // ---- neck and head: one skin from the chest into the skull ----
  const neck = group(torso, 3.2, 0.35);
  const neckSkin = sweep(20, 24, iron, 0.86);
  const neckTop = line(16, glass, main, 0.72), neckUnder = line(16, glass, main, 0.72);
  torso.add(neckSkin.mesh, neckTop.mesh, neckUnder.mesh);
  const face = buildHide();                                   // the head's iron, lit in planes
  face.uniforms.planes.value = 1;
  const made = buildHead({face, glass, whiskerGlass});
  const {head, eyes, iris, whisker} = made;
  head.position.set(2.05, 0.32, 0);
  head.scale.setScalar(1.12);
  neck.add(head);

  // ---- legs: bones that only move; over each leg one skin, and a line of light down its front and its back ----
  const PAW = 0.76;                                           // how large the paws are
  const paw = (parent, long, alongAt) => {
    const made = group(parent, 0, -long);
    made.scale.setScalar(PAW);
    skinOn(made, [[-0.35, 0, 0.28, 0.4], [0.25, -0.02, 0.38, 0.54], [0.8, -0.1, 0.24, 0.46]]);
    for (const z of [-0.32, 0, 0.32]) solid(made, new THREE.SphereGeometry(0.22, 14, 10).scale(1.25, 1, 0.8), 0.9 - Math.abs(z) * 0.25, -0.18, z * 1.15);      // toes
    tubesOn(made, [...[-0.32, 0, 0.32].map((z) => tube([[0.66, 0.02, z * 1.15], [1.0, 0.04, z * 1.2], [1.2, -0.18, z * 1.2], [1.02, -0.38, z * 1.2]], main, alongAt, 0.05)),
      ...[-0.32, 0.32].map((z) => tube([[1.14, -0.2, z * 1.2], [1.34, -0.28, z * 1.22], [1.36, -0.46, z * 1.24]], red, alongAt, 0.035))]);
    return made;
  };
  const legs = [];
  for (const side of [1, -1]) {
    for (const front of [true, false]) {
      const upper = group(torso, front ? 2.4 : -3.0, front ? -0.2 : 0.05, (front ? 0.72 : 0.64) * side);
      const lower = group(upper, 0, front ? -1.82 : -1.72);
      const meta = front ? null : group(lower, 0, -1.42);
      const foot = paw(front ? lower : meta, front ? 1.68 : 0.92, front ? 0.64 : 0.27);
      const skin = sweep(36, 18, iron, 0.66);
      const outer = line(30, glass, main, front ? 0.6 : 0.3), inner = line(30, glass, main, front ? 0.62 : 0.3);
      torso.add(skin.mesh, outer.mesh, inner.mesh);
      legs.push({side, front, upper, lower, meta, foot, skin, outer, inner, radii: front ? [0.36, 0.7, 0.46, 0.38, 0.19, 0.23] : [0.42, 0.8, 0.54, 0.34, 0.19, 0.19, 0.22]});
    }
  }

  // ---- the tail: ten pieces, carried low and curled up at its end ----
  const tail = [];
  const tailBase = group(torso, -4.15, 0.45);
  let parent = tailBase;
  for (let n = 0; n < 11; n += 1) {
    const piece = n ? group(parent, -0.6, 0) : parent;
    tail.push(piece);
    parent = piece;
  }
  const tailSkin = sweep(44, 14, iron), tailLine = line(44, glass, main, 0.14);
  torso.add(tailSkin.mesh, tailLine.mesh);
  const tip = group(tail[10], -0.6, 0);

  // ---- its own light on the iron and the ground ----
  const lamps = (lights ? [[2.8, 4.4], [-2.6, 4.2], [6.4, 5.6]] : []).map(([x, y]) => { const lamp = new THREE.PointLight(0x4090ff, 0, 34, 1.5); lamp.position.set(x, y, 2.2); body.add(lamp); return lamp; });

  const smoothStep = (value) => value * value * (3 - 2 * value);
  const wrap = (value) => ((value % 1) + 1) % 1;
  // one leg's swing and fold at `q`, its place in the cycle: on the ground while q < duty
  const step = (q, duty) => {
    const share = wrap(q);
    if (share < duty) return {swing: 1 - 2 * share / duty, fold: 0, down: share / duty};
    const air = (share - duty) / (1 - duty);
    return {swing: -1 + 2 * smoothStep(air), fold: Math.sin(Math.PI * air), down: -1};
  };
  // legs in the order right front, right hind, left front, left hind. The gallop: the hind paws strike at 0 and 0.1 of the cycle, it flies
  // stretched, the fore paws strike at 0.45 and 0.55, and it flies gathered
  const WALK = {offsets: [0, 0.75, 0.5, 0.25], duty: 0.64}, RUN = {offsets: [0.55, 0.0, 0.45, 0.9], duty: 0.25};
  const bump = (p, from, to) => { const u = wrap(p - from) / wrap(to - from); return u < 1 ? Math.sin(Math.PI * u) : 0; };
  const point = new THREE.Vector3();
  const local = (object, x = 0, y = 0) => torso.worldToLocal(object.localToWorld(new THREE.Vector3(x, y, 0)));
  const planted = [];

  // where a paw is along its way at `q`, seen from the middle of its step: back at an even pace while it is down, then swung forward
  const path = (q, duty, long) => {
    const share = wrap(q);
    return share < duty ? long * (0.5 - share / duty) : long * (smoothStep((share - duty) / (1 - duty)) - 0.5);
  };
  // turns each leg at its top until its paw is on that way, whatever the body does above it, so that a paw that is down stands still on the
  // ground; `beat` is a beat's seconds: a walk takes four beats a cycle and a gallop two
  const plant = (cycle, run, weight, beat) => {
    if (weight <= 0) return;
    const walkLong = WALK_SPEED * WALK.duty * beat * 4, runLong = RUN_SPEED * RUN.duty * beat * 2;
    const where = (object) => root.worldToLocal(object.getWorldPosition(point)).clone();
    root.updateMatrixWorld(true);
    const goals = legs.map((leg, number) => {
      const way = path(cycle + WALK.offsets[number], WALK.duty, walkLong) * (1 - run) + path(cycle + RUN.offsets[number], RUN.duty, runLong) * run;
      const now = where(leg.foot).x;
      return now + ((leg.front ? 2.3 : -2.65) + way - now) * weight;
    });
    for (let round = 0; round < 4; round += 1) {
      root.updateMatrixWorld(true);
      legs.forEach((leg, number) => {
        const foot = where(leg.foot), turned = clamp((goals[number] - foot.x) / Math.max(1.5, where(leg.upper).y - foot.y), -0.5, 0.5);
        leg.upper.rotation.z += turned;
        leg.foot.rotation.z -= turned;
      });
    }
  };

  // `cycle` the steps gone, `run` 0 walk to 1 gallop, `stride` how much it steps at all, `crouch` 0..1, `lie` 0..1, `headUp` radians, `open` the jaw,
  // `turn` the head aside, `breath`, `eyes` 0 shut to 1 open
  function pose({cycle = 0, run = 0, stride = 0, crouch = 0, lie = 0, headUp = 0, open = 0.1, turn = 0, breath = 0, leap = 0, time = 0, paw: reach = 0, pawHigh = 0, eyes: lids = 1, beat = 0} = {}) {
    const p = wrap(cycle), gallops = run * stride;
    const flex = Math.cos((p - 0.4) * Math.PI * 2);           // 1 stretched out, -1 gathered
    torso.position.y = 4.1 - crouch * 1.1 - lie * 2.45 + breath * 0.07 - stride * (1 - run) * 0.08 * Math.abs(Math.cos(cycle * Math.PI * 2));
    torso.rotation.z = -gallops * 0.13 * Math.sin((p - 0.4) * Math.PI * 2) + leap * 0.12;
    torso.scale.set(1 + gallops * 0.1 * flex + leap * 0.08, 1 - gallops * 0.05 * flex + breath * 0.025, 1 + breath * 0.02);
    planted.length = 0;
    legs.forEach((leg, number) => {
      const walk = step(cycle + WALK.offsets[number], WALK.duty), gallop = step(cycle + RUN.offsets[number], RUN.duty);
      const swing = (walk.swing * 0.34 * (1 - run) + gallop.swing * (0.62 + 0.5 * gallop.fold) * run) * stride;
      const fold = (walk.fold * 0.75 * (1 - run) + gallop.fold * 1.45 * run) * stride;
      const bent = crouch * 0.85;
      const gait = run > 0.5 ? gallop : walk;
      leg.down = stride > 0.5 ? gait.down : 0.5;
      // lying: the elbows back on the ground with the forearms forward, the thighs forward along the flanks
      const down = (now, then) => now + (then - now) * lie;
      if (leg.front) {
        leg.upper.rotation.z = down(swing - 0.12 - bent * 0.75 + fold * 0.35 + leap * 0.95, -1.05);
        leg.lower.rotation.z = down(0.14 + bent * 1.6 - fold * 1.5 - leap * 0.25, 2.6);
        leg.foot.rotation.z = -(leg.upper.rotation.z + leg.lower.rotation.z) - fold * 0.6 - leap * 0.2;
      } else {
        leg.upper.rotation.z = down(swing + 0.55 + bent * 0.55 + fold * 0.25 - leap * 1.3, 1.4);
        leg.lower.rotation.z = down(-1.05 - bent * 1.15 - fold * 0.55 + leap * 0.55, -2.65);
        leg.meta.rotation.z = down(0.62 + bent * 0.7 + fold * 0.2 - leap * 0.6, 2.75);
        leg.foot.rotation.z = -(leg.upper.rotation.z + leg.lower.rotation.z + leg.meta.rotation.z) - fold * 0.5 - leap * 0.9;
      }
      const belly = muscles[leg.side > 0 ? 0 : 1][leg.front ? 0 : 1];
      belly.position.x = (leg.front ? 2.25 : -2.85) + swing * 0.42;
      belly.position.y = (leg.front ? -0.05 : 0.14) + Math.abs(swing) * 0.18;
      belly.rotation.z = swing * 0.45;
      if (leg.front) {                                          // the blade stands up while its leg carries, most in the stalking walk
        const carries = walk.down >= 0 ? Math.sin(Math.PI * walk.down) * stride * (1 - run) : 0;
        blades[leg.side > 0 ? 0 : 1].position.set(2.2 + swing * 0.35, 0.9 + 0.55 * carries + 0.18 * crouch - 0.2 * lie, 0.42 * leg.side);
      }
    });
    if (beat > 0) plant(cycle, run, stride * (1 - lie) * (1 - leap) * (1 - crouch), beat);
    if (reach > 0) {                                          // the fore leg on its outer side reaches up, the claw at the wire
      const leg = legs[2];
      leg.upper.rotation.z += (2.25 + pawHigh * 0.2 - leg.upper.rotation.z) * reach;
      leg.lower.rotation.z += (0.4 - leg.lower.rotation.z) * reach;
      leg.foot.rotation.z += (-0.9 - leg.foot.rotation.z) * reach;
    }
    tail.forEach((piece, n) => {
      // always an S: down from the hips, along, and curled up at the tip; at a run it streams out but keeps its curl
      const rest = n === 0 ? 0.62 : n < 4 ? 0.24 : n < 7 ? -0.18 : -0.42;
      const streaming = n === 0 ? 0.3 : n < 4 ? 0.08 : n < 7 ? -0.12 : -0.3;
      const lying = n === 0 ? 0.4 : n < 4 ? 0.1 : n < 8 ? -0.175 : -0.08;       // it lies along the ground, never through it
      const moving = rest + (streaming - rest) * gallops + Math.sin(time * 2.2 - n * 0.6) * 0.07 + Math.sin(cycle * Math.PI * 2 - n * 0.4) * run * 0.08;
      piece.rotation.z = moving + (lying + Math.sin(time * 1.3 - n * 0.6) * 0.02 - moving) * lie;
      piece.rotation.y = Math.sin(time * 1.6 - n * 0.55) * 0.12 + lie * (n > 3 ? 0.3 : 0.05);
    });
    const stalks = stride * (1 - run);                        // in the walk the neck comes down level with the back
    neck.rotation.set(0, turn * 0.5, headUp * 0.55 - crouch * 0.12 - lie * 0.2 - gallops * 0.07 * flex - stalks * 0.13);
    head.rotation.set(0, turn * 0.6, headUp * 0.45 - neck.rotation.z * 0.45 + stalks * 0.03);
    made.set(open, lids);

    // it stands on the lowest paw that is down; twice in a gallop all four are off the ground
    body.position.y = 0;
    root.updateMatrixWorld(true);
    const downs = legs.filter((leg) => leg.down >= 0);
    const low = Math.min(...(downs.length ? downs : legs).map((leg) => leg.foot.getWorldPosition(point).y)) - root.position.y;
    const air = gallops * (1.25 * bump(p, 0.78, 1.0) + 0.7 * bump(p, 0.34, 0.45));
    body.position.y = (0.42 * PAW * root.scale.y - low) / root.scale.y * (1 - leap) * (1 - lie) + air;
    root.updateMatrixWorld(true);

    // ---- the skins over the bones ----
    for (const leg of legs) {
      const shoulder = leg.upper.position;
      const high = new THREE.Vector3(shoulder.x + (leg.front ? -0.15 : 0.25), shoulder.y + 0.75, shoulder.z * 0.72);
      const joints = leg.front ? [local(leg.upper), local(leg.lower), local(leg.foot), local(leg.foot, 0.4, -0.05)]
        : [local(leg.upper), local(leg.lower), local(leg.meta), local(leg.foot), local(leg.foot, 0.4, -0.05)];
      for (const joint of joints) joint.z = shoulder.z;
      // a belly of muscle half way down the upper two bones
      const bellied = [high, joints[0], joints[0].clone().lerp(joints[1], 0.5), ...joints.slice(1)];
      bellied[2].x += leg.front ? -0.06 : -0.1;
      leg.skin.set(bellied, leg.radii);
      for (const [made, way] of [[leg.outer, 1], [leg.inner, -1]]) {
        const rail = bellied.slice(1, -1).map((joint, n, list) => {
          const from = list[Math.max(0, n - 1)], to = list[Math.min(list.length - 1, n + 1)];
          const across = new THREE.Vector3(-(to.y - from.y), to.x - from.x, 0).normalize().multiplyScalar(way);
          return joint.clone().addScaledVector(across, leg.radii[n + 1] * 0.96).setZ(joint.z + leg.side * leg.radii[n + 1] * 0.34);
        });
        made.set(rail, [0.04, 0.085, 0.085, 0.04]);
      }
    }
    const chest = new THREE.Vector3(2.0, 0.25, 0), base = new THREE.Vector3(3.15, 0.45, 0);
    const skull = local(head, -0.1, -0.02), mid = local(neck, 1.05, 0.14);
    neckSkin.set([chest, base, mid, skull], [1.15, 1.0, 0.82, 0.66]);
    for (const [made, way, far] of [[neckTop, 1, 1], [neckUnder, -1, 0.9]]) {
      made.set([[base, 1.03], [mid, 0.84], [skull, 0.68]].map(([at, r]) => at.clone().add(new THREE.Vector3(-0.28 * way, way * r * far, 0))), [0.05, 0.085, 0.05]);
    }
    const spine = [new THREE.Vector3(-3.8, 0.4, 0),...tail.map((piece) => local(piece)), local(tip)];
    tailSkin.set(spine, [0.42, 0.3, 0.27, 0.25, 0.22, 0.2, 0.2, 0.19, 0.18, 0.17, 0.16, 0.15, 0.13]);
    tailLine.set(spine.slice(1).map((joint, n, list) => {
      const from = list[Math.max(0, n - 1)], to = list[Math.min(list.length - 1, n + 1)];
      return joint.clone().add(new THREE.Vector3(to.y - from.y, -(to.x - from.x), 0).normalize().multiplyScalar(0.27 - n * 0.012));
    }), [0.09, 0.085, 0.07, 0.04]);
  }

  // `colour` of its tubes, `power`, `cut` the share from the tail's tip that has gone out, `bare` turns the body into light
  function shine({colour, share = 0.85, power = 1, cut = 0, bare = false, time = 0, lamp = 1, whisker: own = null}) {
    glass.uniforms.shift.value.set(colour);
    glass.uniforms.shiftShare.value = share;
    glass.uniforms.power.value = power;
    glass.uniforms.cut.value = cut <= 0 ? -1e9 : cut;
    glass.uniforms.time.value = whiskerGlass.uniforms.time.value = time;
    whiskerGlass.uniforms.power.value = own ?? (cut > 0.9 ? 0 : power);
    for (const skin of [iron, face]) {
      skin.uniforms.time.value = time;
      skin.uniforms.rim.value.set(colour);
      skin.uniforms.power.value = Math.min(power, 1.2) * (cut > 0.5 ? 1 - cut : 1);
      skin.uniforms.fill.value = bare ? 1 : 0;
    }
    iris.color.setRGB(1.7, 0.95, 0.06).multiplyScalar(cut > 0.9 ? 0.25 : 1);
    for (const one of lamps) { one.color.set(colour); one.intensity = 45 * power * lamp * (cut > 0.9 ? 0 : 1); }
  }

  // Where a part is now in the world: "mouth", "head", "eye", "claw", "chest", "hips"
  const spot = (name, into) => {
    if (name === "mouth") return head.localToWorld(into.set(1.35, -0.55, 0));
    if (name === "head") return head.localToWorld(into.set(0.4, 0, 0));
    if (name === "eye") return eyes[0].localToWorld(into.set(0, 0, 0));
    if (name === "claw") return legs[2].foot.localToWorld(into.set(1.25, -0.3, 0));
    if (name === "hips") return torso.localToWorld(into.set(-2.6, 0, 0));
    return torso.localToWorld(into.set(1.6, 0, 0));
  };
  // the four paws in the world, and how far each is through its time on the ground (-1 in the air)
  const feet = () => legs.map((leg) => ({at: leg.foot.getWorldPosition(new THREE.Vector3()), down: leg.down}));

  return {root, pose, shine, spot, feet, glass};
}

// One paw and one claw alone, for the deep drop: the claw of blue glass has its tip at the origin and points down; the paw and the leg go up and
// back along -x out of the picture
export function buildClaw() {
  const group = new THREE.Group();
  const iron = buildHide(), glass = buildGlassMaterial();
  iron.uniforms.power.value = 0.7;
  const skin = (sections) => { const mesh = new THREE.Mesh(loft(sections, 28), iron); mesh.frustumCulled = false; group.add(mesh); };
  const tubes = [];
  const tube = (points, tint, radius) => tubes.push(buildTube(points, radius, tint));
  // a thick leg in one piece down to a broad paw with three round toes side by side, each outlined, so that no one takes it for a tool
  const leg = sweep(40, 28, iron, 0.9);
  leg.set([[-11, 12], [-6.6, 8], [-4.4, 5.6], [-2.6, 3.9], [-1.4, 3.4]].map(([x, y]) => new THREE.Vector3(x, y, 0)), [1.9, 1.35, 1.0, 1.25, 1.1]);
  group.add(leg.mesh);
  for (const side of [1, -1]) tube([[-9.6, 9.9], [-6.5, 7.2], [-4.4, 5.2], [-2.8, 3.8]].map(([x, y]) => [x + side * 0.85, y + side * 0.85, 0.5]), 0xffffff, 0.09);
  skin([[-3.6, 3.9, 0.9, 1.0], [-2.3, 3.6, 1.5, 1.6], [-0.9, 3.3, 1.35, 1.6], [0.1, 3.0, 0.8, 1.3]]);           // the paw
  for (const [x, y] of [[0.35, 2.35], [-1.15, 2.05], [-2.65, 2.3]]) {
    skin([[x - 0.72, y, 0.25, 0.3], [x - 0.3, y, 0.7, 0.6], [x + 0.3, y, 0.7, 0.6], [x + 0.72, y, 0.25, 0.3]]);
    tube(Array.from({length: 11}, (_, n) => { const w = -0.25 - n / 10 * (Math.PI * 1.5); return [x + Math.cos(w) * 0.76, y + Math.sin(w) * 0.74, 0.55]; }), 0xffffff, 0.085);
  }
  for (const x of [-1.15, -2.65]) tube([[x + 0.1, 1.35, 0.3], [x + 0.35, 0.95, 0.3], [x + 0.1, 0.65, 0.3]], 0x6fd0ff, 0.11);        // the two claws drawn in
  // the one claw let out: a long hook of thick blue glass, its tip at the origin
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.55, 2.2, 0.1), new THREE.Vector3(1.25, 1.55, 0.1), new THREE.Vector3(1.05, 0.6, 0.05), new THREE.Vector3(0, 0, 0)]);
  const hook = new THREE.TubeGeometry(curve, 40, 0.26, 12);
  const place = hook.attributes.position, ringSize = 13;
  for (let n = 0; n < place.count; n += 1) {                  // thinned to a point
    const along = Math.floor(n / ringSize) / 40, centre = curve.getPointAt(along);
    const thin = 1 - 0.88 * along ** 1.6;
    place.setXYZ(n, centre.x + (place.getX(n) - centre.x) * thin, centre.y + (place.getY(n) - centre.y) * thin, centre.z + (place.getZ(n) - centre.z) * thin);
  }
  const claw = new THREE.Mesh(hook, new THREE.MeshBasicMaterial({color: new THREE.Color(0.25, 0.9, 2.2)}));
  const mesh = new THREE.Mesh(mergeTubes(tubes), glass);
  claw.frustumCulled = mesh.frustumCulled = false;
  group.add(mesh, claw);
  glass.uniforms.shiftShare.value = 0.85;
  glass.uniforms.shift.value.set(0x0a48ff);
  return {group, shine(beat, time) {
    glass.uniforms.power.value = 0.85 + 0.4 * beat;
    glass.uniforms.time.value = time;
    claw.material.color.setRGB(0.25, 0.9, 2.2).multiplyScalar(0.7 + 0.6 * beat);
  }};
}
