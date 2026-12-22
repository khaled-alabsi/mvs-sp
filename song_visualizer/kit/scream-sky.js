// The sky of `scream`: a storm painted on a huge dome of dark glass, which cracks from the point the scream hits and falls in pieces,
// and behind it another sky full of colour.
import * as THREE from "three";
import {NOISE} from "./scream-glsl.js";

export const DOME = 560;
const SHARDS = 110;

// The storm as a function of the direction, so the dome, its falling pieces and the fog of the ground agree
export const STORM = `
  uniform float now, flash, loud, beat; uniform vec3 flashAt;
  vec3 storm(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 p = d * vec3(3.1, 6.5, 3.1) + vec3(now * 0.05, 0.0, now * 0.02);
    vec3 warp = vec3(fbm3(p * 0.9), fbm3(p * 0.9 + 4.0), fbm3(p * 0.9 + 8.0)) - 0.5;
    float cloud = fbm3(p + warp * 2.2);
    float under = fbm3(p * 2.1 + warp * 3.0 + 13.0);
    vec3 colour = mix(vec3(0.052, 0.066, 0.096), vec3(0.2, 0.235, 0.31), smoothstep(0.34, 0.68, cloud));
    colour = mix(colour, vec3(0.016, 0.019, 0.038), smoothstep(0.46, 0.74, under) * 0.9);
    float low = 1.0 - smoothstep(0.02, 0.4, h);
    float side = d.x * 0.8 + d.z * 0.2;
    vec3 glowing = mix(vec3(0.85, 0.05, 0.34), vec3(1.0, 0.58, 0.04), smoothstep(-0.25, 0.35, side + (cloud - 0.5)));
    colour += glowing * low * low * smoothstep(0.42, 0.72, under) * (0.42 + 0.5 * loud);
    colour += glowing * pow(1.0 - smoothstep(0.0, 0.12, h), 2.0) * (0.14 + 0.1 * loud);
    float edge = smoothstep(0.025, 0.0, abs(cloud - 0.56)) * smoothstep(0.45, 0.6, under);
    colour += vec3(0.3, 0.34, 0.52) * edge * 0.5;
    float near_ = max(0.0, dot(d, flashAt));
    colour += vec3(0.75, 0.8, 1.0) * flash * (pow(near_, 14.0) * 1.1 + pow(near_, 3.0) * 0.14) * (0.25 + smoothstep(0.35, 0.7, cloud));
    return colour;
  }
`;

const fibonacci = (count, random) => Array.from({length: count}, (_, i) => {
  const y = 1 - (i / (count - 1)) * 1.25;               // the dome only reaches a little below the horizon
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const turn = i * 2.39996 + random() * 0.9;
  return new THREE.Vector3(Math.cos(turn) * r + (random() - 0.5) * 0.14, y + (random() - 0.5) * 0.1, Math.sin(turn) * r + (random() - 0.5) * 0.14).normalize();
});

export function buildDome(random, live) {
  const uniforms = {...live, hit: {value: new THREE.Vector3(0, 0.34, -1).normalize()}, crack: {value: 0}, fallAge: {value: 0}, heal: {value: 0}};
  const base = new THREE.IcosahedronGeometry(DOME, 70).toNonIndexed();
  const position = base.attributes.position;
  // every corner is moved a little, the same way in each triangle that shares it: the pieces break along uneven lines, not along a saw
  const wobble = (x, y, z, n) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + n * 4.71) * 43758.5453; return v - Math.floor(v) - 0.5; };
  for (let i = 0; i < position.count; i += 1) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)].map((value) => Math.round(value * 10) / 10);
    position.setXYZ(i, x + wobble(x, y, z, 1) * 6.5, y + wobble(x, y, z, 2) * 6.5, z + wobble(x, y, z, 3) * 6.5);
  }
  const seeds = fibonacci(SHARDS, random);
  const chance = seeds.map(() => [random(), random(), random()]);
  const center = new Float32Array(position.count * 3), luck = new Float32Array(position.count * 3), rim = new Float32Array(position.count * 3);
  const spot = new THREE.Vector3(), corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let tri = 0; tri < position.count / 3; tri += 1) {
    spot.set(0, 0, 0);
    corner.forEach((c, i) => spot.add(c.fromBufferAttribute(position, tri * 3 + i)));
    spot.normalize();
    let best = 0, most = -2;
    seeds.forEach((s, i) => { const d = s.dot(spot); if (d > most) { most = d; best = i; } });
    for (let i = 0; i < 3; i += 1) {
      seeds[best].toArray(center, (tri * 3 + i) * 3);
      luck.set(chance[best], (tri * 3 + i) * 3);
      // how near a corner lies to the border of its piece
      const d = corner[i].clone().normalize();
      let one = -2, two = -2;
      seeds.forEach((s) => { const v = s.dot(d); if (v > one) { two = one; one = v; } else if (v > two) two = v; });
      rim[(tri * 3 + i) * 3] = Math.acos(Math.min(1, two)) - Math.acos(Math.min(1, one));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", position);
  geometry.setAttribute("aCenter", new THREE.BufferAttribute(center, 3));
  geometry.setAttribute("aLuck", new THREE.BufferAttribute(luck, 3));
  geometry.setAttribute("aRim", new THREE.BufferAttribute(rim, 3));
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aCenter, aLuck, aRim; uniform float fallAge, heal; uniform vec3 hit;
      varying vec3 vDir, vSeen, vTurned; varying float vRim, vLoose; varying vec3 vLuck;
      vec3 spin(vec3 v, vec3 axis, float angle) { return v * cos(angle) + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - cos(angle)); }
      void main() {
        vDir = normalize(position); vRim = aRim.x; vLuck = aLuck;
        float start = acos(clamp(dot(aCenter, hit), -1.0, 1.0)) * 1.5 + aLuck.x * 1.1;
        float age = max(0.0, fallAge - start) * (1.0 - heal);
        vLoose = clamp(age * 2.5, 0.0, 1.0);
        vec3 pivot = aCenter * ${DOME.toFixed(1)};
        vec3 axis = normalize(aLuck * 2.0 - 1.0 + vec3(0.001));
        vec3 local = spin(position - pivot, axis, age * (0.1 + 0.22 * aLuck.y));
        vec3 place = pivot + local;
        float drop = age * age * (3.6 + 4.0 * aLuck.z) + age * 7.0;
        place.y -= drop;
        place.xz *= 1.0 - min(0.5, age * 0.035 * (0.4 + aLuck.y));
        vTurned = spin(-vDir, axis, age * (0.1 + 0.22 * aLuck.y));
        vec4 seen = viewMatrix * vec4(place, 1.0);
        vSeen = place - cameraPosition;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${NOISE} ${STORM}
      uniform vec3 hit; uniform float crack, heal;
      varying vec3 vDir, vSeen, vTurned; varying float vRim, vLoose; varying vec3 vLuck;
      void main() {
        vec3 d = normalize(vDir);
        vec3 colour = storm(d);
        // panes of the dome, seen as faint seams and long reflections
        vec3 near;
        vec3 pane = cells(d * 7.0, near);
        float seam = smoothstep(0.018, 0.0, pane.y);
        colour += vec3(0.22, 0.27, 0.42) * seam * (0.025 + 0.3 * pow(max(0.0, sin(d.x * 4.0 + d.y * 7.0 + now * 0.12)), 8.0));
        colour += vec3(0.16, 0.2, 0.32) * pow(noise3(d * vec3(2.0, 9.0, 2.0) + 5.0), 4.0) * (pane.z - 0.3) * 0.6;
        // cracks that race from where the scream hit
        float away = acos(clamp(dot(d, hit), -1.0, 1.0));
        float reach = crack * 3.3;
        if (crack > 0.0) {
          vec3 warped = d + (vec3(noise3(d * 17.0), noise3(d * 17.0 + 5.0), noise3(d * 17.0 + 9.0)) - 0.5) * 0.055;
          vec3 side = normalize(cross(hit, vec3(0.0, 1.0, 0.0))), up = cross(side, hit);
          float angle = atan(dot(warped, up), dot(warped, side));
          float rays = abs(fract(angle * 2.7 + noise3(warped * 9.0) * 0.8) - 0.5) * away;
          float web = cells(warped * 15.0, near).y;
          float big = cells(warped * 6.2, near).y;
          float grown = smoothstep(reach, reach - 0.25, away);
          float line = max(max(smoothstep(0.009, 0.001, rays) * smoothstep(1.9, 0.2, away), smoothstep(0.03, 0.003, web) * smoothstep(0.8, 0.1, away) * 0.7),
                           smoothstep(0.014, 0.002, big) * (0.35 + 0.65 * smoothstep(2.6, 0.4, away)));
          float tip = smoothstep(0.22, 0.0, abs(away - reach));
          colour += (vec3(0.8, 0.88, 1.0) * (0.75 + 1.8 * tip) + vec3(1.0, 0.1, 0.5) * 0.3) * line * grown * (1.0 - vLoose * 0.82);
          colour += vec3(1.0, 0.9, 1.0) * exp(-away * away * 90.0) * (1.0 - smoothstep(0.6, 1.0, crack) * 0.8) * 1.1;
        }
        // a piece that has broken off shines at its edges and mirrors the light
        float loose = vLoose * (1.0 - heal);
        if (loose > 0.0) {
          vec3 n = normalize(vTurned), look = normalize(vSeen);
          float glance = pow(1.0 - abs(dot(n, look)), 2.0);
          vec3 back = reflect(look, n);
          // a falling pane is dark glass: it keeps only a shade of the storm, and light runs along it
          colour = mix(colour, vec3(dot(colour, vec3(0.3, 0.55, 0.15))) * vec3(0.7, 0.8, 1.25) * (0.2 + 0.32 * vLuck.y) + vec3(0.6, 0.05, 0.4) * pow(max(0.0, back.x), 2.0) * 0.3 + vec3(0.9, 0.55, 0.05) * pow(max(0.0, -back.x), 4.0) * 0.12, loose);
          colour += vec3(0.3, 0.45, 0.85) * glance * 0.28 * loose;
          colour += vec3(0.85, 0.95, 1.0) * pow(max(0.0, dot(back, normalize(vec3(0.3, 0.7, 0.4)))), 30.0) * 1.0 * loose;
          colour += mix(vec3(1.0, 0.95, 1.0), vec3(1.0, 0.3, 0.65), vLuck.z) * smoothstep(0.008, 0.001, vRim) * 1.7 * loose;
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
        colour = mix(colour, vec3(0.02, 0.8, 0.9), smoothstep(0.55, 0.72, fbm3(p * 1.7 - warp * 3.0 + 21.0)));
        float ribbon = smoothstep(0.035, 0.0, abs(b - 0.5));
        colour += vec3(1.0, 0.85, 0.9) * ribbon * 0.45;
        vec3 sun = normalize(vec3(-0.15, 0.55, -0.82));
        float to = max(0.0, dot(d, sun));
        colour += vec3(1.0, 0.75, 0.5) * (pow(to, 80.0) * 0.7 + pow(to, 600.0) * 2.2) * (1.0 + 0.4 * beat);
        float ray = pow(noise3(vec3(atan(d.x - sun.x, d.y - sun.y) * 11.0, now * 0.4, 1.0)), 3.0);
        colour += vec3(1.0, 0.45, 0.6) * ray * pow(to, 4.0) * 0.55;
        float star = step(0.9975, hash13(floor(d * 260.0)));
        colour += star * 1.2;
        gl_FragColor = vec4(colour * (0.66 + 0.2 * beat), 1.0);
      }`,
  }));
  behind.frustumCulled = false;
  behind.renderOrder = -3;
  behind.visible = false;

  const group = new THREE.Group();
  group.add(behind, dome);
  return {group, uniforms, behind,
    // `age`: seconds since the break began, below 0 before it; `heal`: 0 to 1 while the pieces rise back
    show({age, heal}) {
      uniforms.crack.value = age > 0 ? Math.min(1, age / 2.6) * (1 - heal) : 0;
      uniforms.fallAge.value = Math.max(0, age - 2.2);
      uniforms.heal.value = heal;
      behind.visible = age > 2.1;
    },
  };
}
