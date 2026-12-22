// The sky of `scream`: a storm painted on a huge dome of thick glass, which cracks from the point the scream hits and breaks into large
// clean pieces that fall, and behind it another sky full of colour. The scream tears the clouds open in front of her.
import * as THREE from "three";
import {NOISE} from "./scream-glsl.js";

export const DOME = 560;
const THICK = 11;
const SHARDS = 74;

// The storm as a function of the direction, so the dome, its falling pieces, the crystal of the colossus and the fog of the ground agree.
// `toneA` and `toneB` are the two colours of the light of what happens now
export const STORM = `
  uniform float now, flash, loud, beat, tear; uniform vec3 flashAt, tearAt, toneA, toneB;
  vec3 storm(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 p = d * vec3(3.1, 6.5, 3.1) + vec3(now * 0.05, 0.0, now * 0.02);
    // where the scream goes, the clouds are dragged apart into long rags
    float toward = max(0.0, dot(d, tearAt));
    vec3 away = d - tearAt * toward;
    p += normalize(away + vec3(0.0001)) * tear * pow(toward, 3.0) * 3.0;
    vec3 warp = vec3(fbm3(p * 0.9), fbm3(p * 0.9 + 4.0), fbm3(p * 0.9 + 8.0)) - 0.5;
    float cloud = fbm3(p + warp * 2.2);
    float under = fbm3(p * 2.1 + warp * 3.0 + 13.0);
    vec3 colour = mix(vec3(0.052, 0.066, 0.096), vec3(0.2, 0.235, 0.31), smoothstep(0.34, 0.68, cloud));
    colour = mix(colour, vec3(0.016, 0.019, 0.038), smoothstep(0.46, 0.74, under) * 0.9);
    float low = 1.0 - smoothstep(0.02, 0.4, h);
    float side = d.x * 0.8 + d.z * 0.2;
    vec3 glowing = mix(toneA * 0.85, toneB, smoothstep(-0.25, 0.35, side + (cloud - 0.5)));
    colour += glowing * low * low * smoothstep(0.42, 0.72, under) * (0.34 + 0.45 * loud);
    colour += glowing * pow(1.0 - smoothstep(0.0, 0.12, h), 2.0) * (0.11 + 0.08 * loud);
    float edge = smoothstep(0.025, 0.0, abs(cloud - 0.56)) * smoothstep(0.45, 0.6, under);
    colour += vec3(0.3, 0.34, 0.52) * edge * 0.45;
    if (tear > 0.0) {
      float ragged = toward + (cloud - 0.5) * 0.3 + (under - 0.5) * 0.14;
      float hole = smoothstep(0.83, 0.93, ragged) * tear;
      float lip = smoothstep(0.05, 0.0, abs(ragged - 0.84)) * tear;
      float streak = pow(noise3(normalize(away + vec3(0.0001)) * 14.0 + vec3(0.0, -now * 0.5, 0.0)), 2.0);
      vec3 open_ = mix(vec3(0.015, 0.02, 0.07), glowing, pow(toward, 14.0)) + vec3(0.8, 0.85, 1.0) * pow(toward, 60.0) * 0.7;
      open_ += glowing * streak * smoothstep(0.86, 0.96, toward) * 0.55;
      colour = mix(colour, open_, hole);
      colour += mix(glowing, vec3(1.0), 0.45) * lip * 0.55;
    }
    float near_ = max(0.0, dot(d, flashAt));
    colour += vec3(0.75, 0.8, 1.0) * flash * (pow(near_, 14.0) * 1.1 + pow(near_, 3.0) * 0.14) * (0.25 + smoothstep(0.35, 0.7, cloud));
    return colour;
  }
`;

const seedsRound = (count, random) => Array.from({length: count}, (_, i) => {
  const y = 1 - (i / (count - 1)) * 1.45;               // the dome reaches a little below the horizon
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const turn = i * 2.39996 + random() * 0.8;
  return new THREE.Vector3(Math.cos(turn) * r + (random() - 0.5) * 0.17, y + (random() - 0.5) * 0.12, Math.sin(turn) * r + (random() - 0.5) * 0.17).normalize();
});

// The straight-edged piece round one seed: a square in the plane that touches the sphere there, cut by the middle plane to every other seed
function pieceOf(seed, seeds) {
  const u = new THREE.Vector3(0, 1, 0).cross(seed).normalize();
  if (u.lengthSq() < 0.5) u.set(1, 0, 0);
  const v = seed.clone().cross(u).normalize();
  let corners = [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]];
  const planes = [];
  for (const other of seeds) {
    if (other === seed || other.dot(seed) < 0.3) continue;
    const n = seed.clone().sub(other).normalize();
    const value = ([a, b]) => n.dot(seed) + a * n.dot(u) + b * n.dot(v);
    const next = [];
    let isCut = false;
    for (let i = 0; i < corners.length; i += 1) {
      const one = corners[i], two = corners[(i + 1) % corners.length];
      const first = value(one), second = value(two);
      if (first >= 0) next.push(one);
      if (first >= 0 !== second >= 0) {
        const share = first / (first - second);
        next.push([one[0] + (two[0] - one[0]) * share, one[1] + (two[1] - one[1]) * share]);
        isCut = true;
      }
    }
    corners = next;
    if (isCut) planes.push(n);
  }
  return {corners: corners.map(([a, b]) => seed.clone().addScaledVector(u, a).addScaledVector(v, b).normalize()), planes};
}

// Thick splinters of the broken sky that tumble down over the whole plain, their edges bright
function buildFall(random, live, count = 130) {
  // a jagged pane: its two faces and its broken sides; `aBary` is 0 along an edge of a face
  const corners = [[-0.55, -0.35], [0.5, -0.5], [0.15, 0.65]];
  const position = [], bary = [];
  const push = ([x, y], z, b) => { position.push(x, y, z); bary.push(...b); };
  for (const z of [-0.035, 0.035]) corners.forEach((corner, i) => push(corner, z, [i === 0, i === 1, i === 2].map(Number)));
  corners.forEach((one, i) => {
    const two = corners[(i + 1) % 3];
    for (const [c, z] of [[one, -0.035], [two, -0.035], [one, 0.035], [one, 0.035], [two, -0.035], [two, 0.035]]) push(c, z, [0, 0, 0]);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aBary", new THREE.Float32BufferAttribute(bary, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: live, side: THREE.DoubleSide, transparent: true,
    vertexShader: `attribute vec3 aBary; varying vec3 vBary, vAt;
      void main() { vBary = aBary; vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0); vAt = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }`,
    fragmentShader: `uniform float beat; uniform vec3 toneA, toneB; varying vec3 vBary, vAt; ${NOISE}
      void main() {
        float rim = smoothstep(0.075, 0.0, min(vBary.x, min(vBary.y, vBary.z)));
        float band = pow(noise3(vAt * 0.07), 4.0);
        vec3 colour = vec3(0.05, 0.1, 0.17) + mix(toneA, toneB, step(0.5, noise3(vAt * 0.02))) * band * 1.6 + vec3(0.75, 0.93, 1.0) * rim * (1.0 + 0.6 * beat);
        gl_FragColor = vec4(colour, 0.62 + 0.38 * rim);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.visible = false;
  const list = Array.from({length: count}, () => ({turn: random() * Math.PI * 2, far: 45 + Math.sqrt(random()) * 230, off: random(), size: 4 + random() ** 2 * 22, spin: [random() * 6, random() * 6, random() * 6], pace: 0.7 + random() * 0.7}));
  const place = new THREE.Object3D();
  return {mesh, show(age, heal) {
    mesh.visible = age > 0 && heal < 0.99;
    if (!mesh.visible) return;
    list.forEach(({turn, far, off, size, spin, pace}, i) => {
      const down = age * 62 * pace - off * 260;
      place.position.set(Math.sin(turn) * far, 330 - (((down % 340) + 340) % 340), Math.cos(turn) * far);
      place.rotation.set(spin[0] + age * pace, spin[1] + age * 0.7, spin[2] + age * pace * 1.3);
      place.scale.setScalar(down > 0 ? size * (1 - heal) : 0.0001);
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }};
}

export function buildDome(random, live) {
  const uniforms = {...live, hit: {value: new THREE.Vector3(0, 0.34, -1).normalize()}, crack: {value: 0}, fallAge: {value: 0}, heal: {value: 0}};
  const seeds = seedsRound(SHARDS, random);
  const position = [], center = [], luck = [], rim = [], face = [], normal = [];
  for (const seed of seeds) {
    const {corners, planes} = pieceOf(seed, seeds);
    const chance = [random(), random(), random()];
    // the border, finely divided so that its arc and that of the neighbour are the same line
    const border = [];
    corners.forEach((one, i) => {
      const two = corners[(i + 1) % corners.length];
      const steps = Math.max(1, Math.ceil(one.angleTo(two) / 0.02));
      for (let k = 0; k < steps; k += 1) border.push(one.clone().lerp(two, k / steps).normalize());
    });
    const rimOf = (d) => planes.reduce((least, n) => Math.min(least, Math.abs(d.dot(n))), 9) * 2;
    const push = (d, radius, kind, rimValue, way) => {
      position.push(d.x * radius, d.y * radius, d.z * radius);
      center.push(seed.x, seed.y, seed.z);
      luck.push(...chance);
      rim.push(rimValue);
      face.push(kind);
      normal.push(way.x, way.y, way.z);
    };
    const RINGS = [0, 0.3, 0.55, 0.78, 0.92, 0.975, 1];
    const at = (p, share) => seed.clone().lerp(p, share).normalize();
    for (const [radius, kind] of [[DOME, 0], [DOME + THICK, 2]]) {
      for (let r = 0; r < RINGS.length - 1; r += 1) for (let i = 0; i < border.length; i += 1) {
        const quad = [at(border[i], RINGS[r]), at(border[(i + 1) % border.length], RINGS[r]), at(border[i], RINGS[r + 1]), at(border[(i + 1) % border.length], RINGS[r + 1])];
        for (const k of r ? [0, 2, 1, 1, 2, 3] : [0, 2, 3]) push(quad[k], radius, kind, rimOf(quad[k]), quad[k].clone().multiplyScalar(kind ? 1 : -1));
      }
    }
    // the broken edge: the thickness of the glass
    for (let i = 0; i < border.length; i += 1) {
      const one = border[i], two = border[(i + 1) % border.length];
      const way = one.clone().add(two).multiplyScalar(0.5).sub(seed).normalize();
      for (const [d, radius, deep] of [[one, DOME, 0], [two, DOME, 0], [one, DOME + THICK, 1], [one, DOME + THICK, 1], [two, DOME, 0], [two, DOME + THICK, 1]]) push(d, radius, 1, deep, way);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [["position", position, 3], ["normal", normal, 3], ["aCenter", center, 3], ["aLuck", luck, 3], ["aRim", rim, 1], ["aFace", face, 1]]) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  }
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aCenter, aLuck; attribute float aRim, aFace; uniform float fallAge, heal; uniform vec3 hit;
      varying vec3 vDir, vSeen, vTurned; varying float vRim, vLoose, vFace; varying vec3 vLuck;
      vec3 spin(vec3 v, vec3 axis, float angle) { return v * cos(angle) + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - cos(angle)); }
      void main() {
        vDir = normalize(position); vRim = aRim; vLuck = aLuck; vFace = aFace;
        float start = acos(clamp(dot(aCenter, hit), -1.0, 1.0)) * 1.5 + aLuck.x * 1.1;
        float age = max(0.0, fallAge - start) * (1.0 - heal);
        vLoose = clamp(age * 2.5, 0.0, 1.0);
        vec3 pivot = aCenter * ${DOME.toFixed(1)};
        vec3 axis = normalize(aLuck * 2.0 - 1.0 + vec3(0.001));
        float turned = age * (0.12 + 0.24 * aLuck.y);
        vec3 place = pivot + spin(position - pivot, axis, turned);
        place.y -= age * age * (3.6 + 4.0 * aLuck.z) + age * 7.0;
        place.xz *= 1.0 - min(0.5, age * 0.035 * (0.4 + aLuck.y));
        vTurned = spin(normal, axis, turned);
        vec4 seen = viewMatrix * vec4(place, 1.0);
        vSeen = place - cameraPosition;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${NOISE} ${STORM}
      uniform vec3 hit; uniform float crack, heal;
      varying vec3 vDir, vSeen, vTurned; varying float vRim, vLoose, vFace; varying vec3 vLuck;
      void main() {
        vec3 d = normalize(vDir);
        float loose = vLoose * (1.0 - heal);
        if (vFace > 0.5 && loose <= 0.0 && crack <= 0.0) discard;       // the thickness shows only once the glass has broken
        vec3 colour = storm(d);
        float away = acos(clamp(dot(d, hit), -1.0, 1.0));
        vec3 bright = mix(vec3(0.85, 0.96, 1.0), toneA, 0.3);
        // long cracks race from where the scream hit: along the borders of the pieces to be, and straight out like rays
        if (crack > 0.0 && vFace < 0.5) {
          float reach = crack * 3.3;
          float grown = smoothstep(reach, reach - 0.3, away) * (1.0 - loose);
          vec3 side = normalize(cross(hit, vec3(0.0, 1.0, 0.0))), up = cross(side, hit);
          float angle = atan(dot(d, up), dot(d, side));
          float turn = angle * 2.55 + noise3(d * 4.0) * 0.35;
          float rays = abs(fract(turn) - 0.5) / 2.55 * sin(away);
          float line = max(smoothstep(0.0075, 0.0012, vRim), smoothstep(0.0034, 0.0004, rays) * smoothstep(1.5, 0.3, away));
          float tip = smoothstep(0.24, 0.0, abs(away - reach));
          colour += bright * line * grown * (0.9 + 1.8 * tip) + bright * smoothstep(0.03, 0.0, vRim) * grown * 0.16;
          colour += vec3(1.0, 0.95, 1.0) * exp(-away * away * 90.0) * (1.0 - smoothstep(0.6, 1.0, crack) * 0.8) * 1.1;
        }
        if (loose > 0.0 || vFace > 0.5) {
          vec3 n = normalize(vTurned), look = normalize(vSeen);
          if (dot(n, look) > 0.0) n = -n;
          float glance = pow(1.0 - abs(dot(n, look)), 2.0);
          vec3 back = reflect(look, n);
          if (vFace > 0.5) {
            // the broken side of a thick pane: green-blue glass full of light, its two rims bright
            float rims = smoothstep(0.16, 0.0, vRim) + smoothstep(0.84, 1.0, vRim);
            float deep = noise3(d * 140.0 + vec3(0.0, vRim * 2.0, 0.0));
            colour = mix(vec3(0.02, 0.09, 0.13), toneA * 0.5 + vec3(0.1, 0.35, 0.45), deep) * (0.55 + glance) + bright * rims * 1.25 + bright * pow(deep, 8.0) * 1.4;
          } else {
            // the face of a falling pane: dark clear glass with the storm still in it, a broad reflection that slides over it
            vec3 glass = vec3(dot(colour, vec3(0.3, 0.55, 0.15))) * vec3(0.55, 0.72, 1.15) * (0.28 + 0.3 * vLuck.y) + vec3(0.006, 0.012, 0.03);
            float band = pow(max(0.0, sin(back.x * 3.5 + back.y * 6.0 + vLuck.x * 6.0)), 14.0);
            glass += vec3(0.55, 0.75, 1.0) * band * 0.45 + mix(toneA, toneB, vLuck.z) * pow(max(0.0, back.x * 0.8 + 0.2), 3.0) * 0.3;
            glass += vec3(0.4, 0.55, 0.9) * glance * 0.4;
            glass += vec3(0.9, 0.97, 1.0) * pow(max(0.0, dot(back, normalize(vec3(0.3, 0.7, 0.4)))), 40.0) * 1.3;
            glass += bright * (smoothstep(0.0028, 0.0006, vRim) * 1.6 + smoothstep(0.016, 0.0, vRim) * 0.22);
            colour = mix(colour, glass, loose);
          }
        }
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(geometry, material);
  dome.frustumCulled = false;
  dome.renderOrder = -2;

  // The other sky behind the glass
  const behind = new THREE.Mesh(new THREE.SphereGeometry(DOME * 1.45, 48, 32), new THREE.ShaderMaterial({
    uniforms: live, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now, beat; varying vec3 vDir; ${NOISE}
      void main() {
        vec3 d = normalize(vDir);
        vec3 p = d * 2.6 + vec3(0.0, -now * 0.06, now * 0.03);
        vec3 warp = vec3(fbm3(p), fbm3(p + 4.0), fbm3(p + 9.0)) - 0.5;
        float a = fbm3(p * 1.3 + warp * 3.0), b = fbm3(p * 2.4 + warp * 4.0 + 7.0);
        vec3 colour = vec3(0.07, 0.0, 0.2);
        colour = mix(colour, vec3(0.95, 0.03, 0.45), smoothstep(0.4, 0.62, a));
        colour = mix(colour, vec3(1.0, 0.68, 0.02), smoothstep(0.52, 0.72, b));
        colour = mix(colour, vec3(0.02, 0.8, 0.9), smoothstep(0.48, 0.68, fbm3(p * 1.7 - warp * 3.0 + 21.0)));
        float ribbon = smoothstep(0.035, 0.0, abs(b - 0.5));
        colour += vec3(1.0, 0.85, 0.9) * ribbon * 0.45;
        vec3 sun = normalize(vec3(-0.15, 0.55, -0.82));
        float to = max(0.0, dot(d, sun));
        colour += vec3(1.0, 0.75, 0.5) * (pow(to, 80.0) * 0.7 + pow(to, 600.0) * 2.2) * (1.0 + 0.4 * beat);
        float ray = pow(noise3(vec3(atan(d.x - sun.x, d.y - sun.y) * 11.0, now * 0.4, 1.0)), 3.0);
        colour += vec3(0.6, 0.85, 1.0) * ray * pow(to, 4.0) * 0.55;
        colour += step(0.9975, hash13(floor(d * 260.0))) * 1.2;
        gl_FragColor = vec4(colour * (0.62 + 0.2 * beat), 1.0);
      }`,
  }));
  behind.frustumCulled = false;
  behind.renderOrder = -3;
  behind.visible = false;

  const fall = buildFall(random, live);
  const group = new THREE.Group();
  group.add(behind, dome, fall.mesh);
  return {group, uniforms, behind,
    // `age`: seconds since the break began, below 0 before it; `heal`: 0 to 1 while the pieces rise back
    show({age, heal}) {
      uniforms.crack.value = age > 0 ? Math.min(1, age / 2.4) * (1 - heal) : 0;
      uniforms.fallAge.value = Math.max(0, age - 2.0);
      uniforms.heal.value = heal;
      behind.visible = age > 1.9;
      fall.show(age - 2.0, heal);
    },
  };
}
