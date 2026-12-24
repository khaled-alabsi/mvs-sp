// Panes of glass that stand in their frames until a blow, then fly as splinters to a place and land there.
import * as THREE from "three";
import {buildGlass} from "./glassjaw-glass.js";

// a pane as a fan of triangles around the point where the stone strikes: rings of uneven shards. `corner(u, v)` gives a point of the flat pane.
function shardsOfPane(width, high, random, round) {
  const hit = [(random() - 0.5) * width * 0.3, (random() - 0.5) * high * 0.3];
  // the cracks run from the hit to the four corners and to two places along each side, so the pane stays a rectangle
  // (a round window has its twelve cracks run to the rim)
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x * width / 2, y * high / 2]);
  const edge = round ? Array.from({length: 14}, (_, n) => [Math.cos(n / 14 * Math.PI * 2) * width / 2 - hit[0], Math.sin(n / 14 * Math.PI * 2) * high / 2 - hit[1]]) : corners.flatMap((from, k) => {
    const to = corners[(k + 1) % 4];
    return [0, 0.33 + (random() - 0.5) * 0.2, 0.68 + (random() - 0.5) * 0.2].map((u) => [from[0] + (to[0] - from[0]) * u - hit[0], from[1] + (to[1] - from[1]) * u - hit[1]]);
  });
  const RAYS = edge.length;
  const ring = (n, share) => [hit[0] + edge[n % RAYS][0] * share, hit[1] + edge[n % RAYS][1] * share];
  const triangles = [];
  for (let n = 0; n < RAYS; n += 1) {
    const inner = 0.18 + random() * 0.12, outer = 0.52 + random() * 0.18;
    triangles.push([hit, ring(n, inner), ring(n + 1, inner)]);
    for (const [from, to] of [[inner, outer], [outer, 1]]) {
      triangles.push([ring(n, from), ring(n, to), ring(n + 1, to)], [ring(n, from), ring(n + 1, to), ring(n + 1, from)]);
    }
  }
  return {triangles, hit};
}

// `panes`: [{at: Vector3, facing: angle about y, tilt, width, high, colour, breaks: seconds (Infinity: never), land(random) -> [Vector3, seconds it lands]}]
export function buildPanes(panes, random) {
  const data = {position: [], normal: [], colour: [], aPlate: [], aEdge: [], aFrom: [], aTo: [], aFlight: []};
  const up = new THREE.Vector3(), side = new THREE.Vector3(), normal = new THREE.Vector3(), middle = new THREE.Vector3();
  for (const pane of panes) {
    const tilt = pane.tilt ?? 0;
    side.set(Math.cos(pane.facing), 0, -Math.sin(pane.facing));
    up.set(-Math.sin(pane.facing) * Math.sin(tilt), Math.cos(tilt), -Math.cos(pane.facing) * Math.sin(tilt));
    normal.crossVectors(side, up);
    const {triangles, hit} = shardsOfPane(pane.width, pane.high, random, pane.round);
    let number = 0;
    for (const triangle of triangles) {
      number += 1;
      const centre = [(triangle[0][0] + triangle[1][0] + triangle[2][0]) / 3, (triangle[0][1] + triangle[1][1] + triangle[2][1]) / 3];
      middle.copy(pane.at).addScaledVector(side, centre[0]).addScaledVector(up, centre[1]);
      const far = Math.hypot(centre[0] - hit[0], centre[1] - hit[1]);
      let to = middle, leaves = 1e9, lasts = 1;
      if (Number.isFinite(pane.breaks)) {
        const [target, lands] = pane.land(random);
        to = target;
        leaves = pane.breaks + far * 0.035;                      // the break runs outwards
        lasts = Math.max(0.3, lands - leaves);
      }
      // a rose window has its rim in a second colour: of the five pieces along each crack the last two are the outer ones
      const tint = pane.second && (number - 1) % 5 >= 3 ? pane.second : pane.colour;
      const bright = 0.85 + random() * 0.35, plate = [random(), 0, 0], turns = 0.3 + random() * 0.9, bow = random() * 1.5;
      for (const [x, y] of triangle) {
        data.position.push(side.x * (x - centre[0]) + up.x * (y - centre[1]), up.y * (y - centre[1]), side.z * (x - centre[0]) + up.z * (y - centre[1]));
        data.normal.push(normal.x, normal.y, normal.z);
        data.colour.push(tint.r * bright, tint.g * bright, tint.b * bright);
        data.aPlate.push(...plate);
        data.aEdge.push(1);
        data.aFrom.push(middle.x, middle.y, middle.z);
        data.aTo.push(to.x, to.y, to.z);
        data.aFlight.push(leaves, lasts, turns, bow);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["colour", 3], ["aPlate", 3], ["aEdge", 1], ["aFrom", 3], ["aTo", 3], ["aFlight", 4]]) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size));
  }
  const material = buildGlass({shards: true});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {mesh, material, show(t) { material.uniforms.uNow.value = t; }};
}

const JEWELS = [0xff2030, 0xffb018, 0x2a6aff, 0x20e080, 0xffffff, 0xb050ff].map((value) => new THREE.Color(value));

// the stones that break the panes: each flies for 0.7 s and arrives as its pane breaks. `list`: [{to: Vector3, from: Vector3, t}]
export function buildStones(list, size = 0.55) {
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(size, 0), new THREE.MeshStandardMaterial({color: 0x8a7a70, roughness: 0.9, flatShading: true}), Math.max(1, list.length));
  stones.frustumCulled = false;
  const dummy = new THREE.Object3D();
  return {mesh: stones, show(t) {
    let used = 0;
    for (const stone of list) {
      const u = (t - stone.t + 0.7) / 0.7;
      if (u < 0 || u > 1.6) continue;
      // after the blow it drops into the water
      dummy.position.lerpVectors(stone.from, stone.to, Math.min(1, u));
      if (u > 1) dummy.position.y -= (u - 1) ** 2 * 18;
      else dummy.position.y += Math.sin(Math.PI * u) * 1.5;
      dummy.rotation.set(u * 9, u * 7, 0);
      dummy.updateMatrix();
      stones.setMatrixAt(used, dummy.matrix);
      used += 1;
    }
    stones.count = used;
    stones.instanceMatrix.needsUpdate = true;
  }};
}

// The water that pours across the turning hall: one sheet leaves one side of the picture, falls in an arc to its foot on the other,
// with a bright edge above and below, and foams where it lands.
export function buildPour(random) {
  const ALONG = 48, ACROSS = 8, FOAM = 220;
  const sheet = new THREE.PlaneGeometry(1, 1, ALONG, ACROSS);         // its uv says where each point lies; the points are placed every frame
  const uniforms = {uNow: {value: 0}, uAlpha: {value: 0}};
  const water = new THREE.Mesh(sheet, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uNow, uAlpha; varying vec2 vAt;
      void main() {
        float fromEdge = 0.5 - abs(vAt.y - 0.5);
        float edge = 1.0 - smoothstep(0.035, 0.09, fromEdge);
        float run = sin(vAt.x * 34.0 - uNow * 13.0 + sin(vAt.y * 7.0 + vAt.x * 9.0) * 2.2);
        float fold = smoothstep(0.55, 1.0, run) * smoothstep(0.08, 0.3, fromEdge);
        float foot = smoothstep(0.78, 0.98, vAt.x);
        vec3 colour = mix(vec3(0.16, 0.5, 0.62), vec3(0.42, 0.74, 0.82), fold);
        colour = mix(colour, vec3(0.82, 0.93, 0.95), max(edge, foot));
        float alpha = mix(mix(0.46, 0.6, fold), 0.92, max(edge, foot * 0.8));
        gl_FragColor = vec4(colour, alpha * uAlpha * smoothstep(0.0, 0.05, vAt.x));
      }`}));
  const foam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({color: 0xd9eef2, transparent: true, opacity: 0.85, depthWrite: false}), FOAM);
  const mesh = new THREE.Group();
  water.frustumCulled = foam.frustumCulled = false;
  water.renderOrder = 8;
  foam.renderOrder = 9;
  mesh.add(water, foam);
  const seeds = Array.from({length: FOAM}, () => [random(), random() - 0.5, random() - 0.5, random()]);
  const right = new THREE.Vector3(), up = new THREE.Vector3(), ahead = new THREE.Vector3(), dummy = new THREE.Object3D();
  return {mesh,
    // `from`: -1 to 1, which side it pours from and how much
    show(t, camera, middle, from) {
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      camera.getWorldDirection(ahead);
      const much = Math.min(1, Math.abs(from) * 1.4), side = from < 0 ? -1 : 1;
      const wide = Math.min(1, Math.max(0.42, camera.aspect / 1.78));   // a tall picture is narrow: the arc stays inside it
      const place = (point, x, y, deep) => point.copy(middle).addScaledVector(right, x * wide).addScaledVector(up, y).addScaledVector(ahead, deep);
      const points = sheet.attributes.position, uv = sheet.attributes.uv;
      for (let n = 0; n < points.count; n += 1) {
        const u = uv.getX(n), v = uv.getY(n) - 0.5;
        const wave = Math.sin(u * 17 - t * 9) * 0.22 + Math.sin(u * 31 - t * 15 + v * 4) * 0.1;
        const x = side * (-3 + 11 * u), y = 9 - 16 * u * u;
        const tilt = -32 * u, long = Math.hypot(11, tilt);              // the sheet's width lies across the way it falls
        const half = (0.7 + 0.9 * u) * (0.35 + 0.65 * much) + wave;
        const spot = place(dummy.position, x - side * tilt / long * v * 2 * half, y + 11 / long * v * 2 * half, 1 + Math.sin(u * 8 - t * 6 + v * 5) * 0.4);
        points.setXYZ(n, spot.x, spot.y, spot.z);
      }
      points.needsUpdate = true;
      uniforms.uNow.value = t;
      uniforms.uAlpha.value = much;
      foam.count = Math.round(FOAM * much);
      for (let n = 0; n < foam.count; n += 1) {
        const [phase, jitter, depth, kind] = seeds[n], u = (t * 1.3 + phase) % 1;
        place(dummy.position, side * (8 + jitter * (2.5 + u * 5)), -7 + Math.sin(Math.PI * u) * (0.3 + kind * kind * 2.4), 1 + depth * 2);
        dummy.scale.setScalar((0.1 + kind * 0.3) * (1 - u * 0.75));
        dummy.updateMatrix();
        foam.setMatrixAt(n, dummy.matrix);
      }
      foam.instanceMatrix.needsUpdate = true;
    }};
}

// The great balls of coloured glass the jaws shut on. Each is thrown down into the mouth and bursts on the beat.
export function buildBites(list, random) {                          // list: [{t, at: Vector3}]
  const group = new THREE.Group();
  const ball = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.08, metalness: 0.55, flatShading: true}));
  const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.17, 1), new THREE.MeshBasicMaterial({color: 0x101418, wireframe: true}));
  ball.add(core, cage);
  group.add(ball);
  const SHARDS = 150;
  const triangle = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0.5, 0, -0.22, -0.3, 0, 0.3, -0.18, 0], 3));
  const shards = new THREE.InstancedMesh(triangle, new THREE.MeshBasicMaterial({side: THREE.DoubleSide}), SHARDS);
  shards.frustumCulled = false;
  const flights = Array.from({length: SHARDS}, (_, n) => ({way: new THREE.Vector3(random() - 0.5, random() - 0.35, random() - 0.5).normalize(), fast: 4 + random() * 11, spin: 4 + random() * 9, size: 0.45 + random() * 0.9, colour: n % JEWELS.length}));
  flights.forEach((flight, n) => shards.setColorAt(n, JEWELS[flight.colour]));
  group.add(shards);
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  return {group, show(t) {
    ball.visible = false;
    let used = 0;
    list.forEach((bite, number) => {
      const before = bite.t - t;
      if (before > 0 && before < 1.3) {
        ball.visible = true;
        ball.position.copy(bite.at);
        ball.position.y += before * before * 7 + before * 1.5;
        ball.rotation.set(t * 3, t * 2, 0);
        core.material.color.copy(JEWELS[number % 4]);
        core.material.emissive.copy(JEWELS[number % 4]).multiplyScalar(0.35);
      }
      const since = -before;
      if (since < 0 || since > 1.6) return;
      flights.forEach((flight, n) => {
        dummy.position.copy(bite.at).addScaledVector(flight.way, flight.fast * (1 - Math.exp(-since * 2.2)) / 1.4);
        dummy.position.y -= since * since * 5;
        dummy.rotation.set(since * flight.spin, since * flight.spin * 0.7, n);
        dummy.scale.setScalar(flight.size * (1 - since / 1.6));
        dummy.updateMatrix();
        shards.setMatrixAt(used, dummy.matrix);
        shards.setColorAt(used, tint.copy(JEWELS[(flight.colour + number) % JEWELS.length]).multiplyScalar(0.8 + 0.8 * Math.max(0, Math.sin(since * flight.spin * 2 + n))));
        used += 1;
      });
    });
    shards.count = used;
    shards.instanceMatrix.needsUpdate = true;
    if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
  }};
}

// The kaleidoscope behind its teeth: folds of coloured glass without end, flown into, turning on every beat, with suns that come at the eye.
export function buildKaleidoscope() {
  const uniforms = {uFlight: {value: 0}, uFold: {value: 0}, uBeat: {value: 0}, uOpen: {value: 3}};
  const material = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, transparent: true,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uFlight, uFold, uBeat, uOpen; varying vec2 vAt;
      vec2 chance(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      vec3 jewel(float pick) { return pick < 0.2 ? vec3(0.95, 0.05, 0.12) : pick < 0.4 ? vec3(1.0, 0.62, 0.02) : pick < 0.6 ? vec3(0.05, 0.3, 0.95) : pick < 0.76 ? vec3(0.02, 0.75, 0.4) : pick < 0.88 ? vec3(0.55, 0.1, 0.85) : vec3(0.8, 0.95, 1.0); }
      void main() {
        float r = length(vAt) + 1e-4;
        if (r > uOpen) discard;
        float slice = 6.2831853 / 10.0;
        float a = abs(mod(atan(vAt.y, vAt.x) + uFold * 0.55 + r * sin(uFold) * 0.6, slice * 2.0) - slice);
        vec2 q = vec2(log(r + 0.015) * 3.4 - uFlight, a * 6.5 + sin(uFold * 1.7 + log(r + 0.015) * 2.0) * 0.8);
        vec2 cell = floor(q), f = fract(q); float best = 9.0, second = 9.0; vec2 pick = vec2(0.0), toBest = vec2(0.0);
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 other = cell + vec2(x, y), h = chance(other);
          vec2 way = vec2(x, y) + h - f; float d = length(way);
          if (d < best) { second = best; best = d; pick = chance(other + 7.0); toBest = way; } else second = min(second, d);
        }
        vec3 glass = jewel(pick.x);
        float lead = smoothstep(0.02, 0.09, second - best);
        vec3 colour = glass * glass * (0.2 + 0.7 * (1.0 - best) + 0.2 * pick.y + uBeat * 0.35);
        colour += vec3(0.4) * pow(max(0.0, 1.0 - length(toBest + vec2(0.18, -0.2)) * 2.6), 3.0);
        colour *= 0.12 + 0.88 * lead;
        for (int k = 0; k < 4; k++) {
          float share = fract(uFlight * 0.11 + float(k) * 0.25);
          float far = 0.03 * exp(share * 3.6), turn = float(k) * 2.4 + uFold * 0.3;
          vec2 sun = vec2(cos(turn), sin(turn)) * far;
          float wide = 0.07 + far * 0.42;
          vec3 light = k % 3 == 0 ? vec3(1.0, 0.1, 0.15) : k % 3 == 1 ? vec3(1.0, 0.6, 0.05) : vec3(0.1, 0.4, 1.0);
          float d = length(vAt - sun) / wide;
          float rays = pow(abs(cos(atan(vAt.y - sun.y, vAt.x - sun.x) * 7.0 + uFlight)), 8.0);
          float there = smoothstep(0.0, 0.2, share) * smoothstep(1.0, 0.75, share);
          colour = mix(colour, light * 1.15 + exp(-d * d * 5.0) * 0.8, clamp(exp(-d * d * d) + rays * exp(-d * 1.3) * 0.7, 0.0, 1.0) * there);
        }
        colour += vec3(1.0, 0.8, 0.4) * exp(-r * 9.0);
        // the rim of the opening is the amber of its eye
        colour = mix(colour, vec3(1.5, 0.8, 0.1), smoothstep(uOpen - 0.09, uOpen - 0.02, r));
        gl_FragColor = vec4(colour, 1.0);
      }`});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 30;
  return {mesh, uniforms};
}
