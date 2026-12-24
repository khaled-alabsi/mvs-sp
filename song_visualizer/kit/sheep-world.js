// Sky, moon, ground, grass and mist of the effect `sheep`. All of them read the light the flock reads. The ground also
// darkens under each sheep, long towards the side that faces away from the moon.
import * as THREE from "three";
import {LIGHT_GLSL} from "./sheep-flock.js";
import {buildRandom} from "./song.js";

export const SHADOWS = 72;

// ---------- the sky ----------
export function buildSky(light) {
  const uniforms = {...light, uTop: {value: new THREE.Color()}, uMid: {value: new THREE.Color()}, uLow: {value: new THREE.Color()},
    uMoon: {value: new THREE.Vector3(0, 0.3, -1).normalize()}, uMoonSize: {value: 0.07}, uStars: {value: 1}, uCloud: {value: new THREE.Color()},
    uCloudy: {value: 0.5}, uSun: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${LIGHT_GLSL}
      uniform vec3 uTop, uMid, uLow, uMoon, uCloud; uniform float uMoonSize, uStars, uCloudy, uSun; varying vec3 vDir;
      float puffs(vec3 p) { return grain(p) * 0.55 + grain(p * 2.3) * 0.28 + grain(p * 5.1) * 0.12 + grain(p * 11.0) * 0.05; }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 colour = mix(uLow, uMid, smoothstep(-0.02, 0.2, h));
        colour = mix(colour, uTop, smoothstep(0.18, 0.75, h));
        float toMoon = dot(d, uMoon);
        float cloud = smoothstep(0.52, 0.8, puffs(vec3(d.x * 2.4, d.y * 8.0, d.z * 2.4) + vec3(uTime * 0.012, 0.0, 0.0))) * smoothstep(-0.02, 0.1, h) * (1.0 - smoothstep(0.45, 0.8, h));
        // stars, each a small soft point
        vec3 cell = d * 130.0;
        float spark = hashed(floor(cell));
        float star = step(0.985, spark) * smoothstep(0.34, 0.05, length(fract(cell) - 0.5));
        colour += vec3(0.75, 0.85, 1.0) * star * uStars * (0.35 + 0.65 * fract(spark * 57.0)) * (0.7 + 0.3 * sin(uTime * 3.0 + spark * 900.0)) * smoothstep(0.02, 0.2, h) * (1.0 - cloud);
        // the moon or the rising sun
        float r = acos(clamp(toMoon, -1.0, 1.0)) / uMoonSize;
        if (r < 1.0) {
          vec3 side = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0))), top = cross(side, uMoon);
          vec3 q = vec3(dot(d, side), dot(d, top), 0.0) / uMoonSize;
          float seas = smoothstep(0.45, 0.68, puffs(q * 2.1 + 3.0)), pits = puffs(q * 7.0);
          vec3 face = vec3(0.93, 0.93, 0.86) * (0.82 - 0.26 * seas + 0.22 * (pits - 0.5)) * (1.0 - 0.3 * r * r * r);
          face = mix(face, vec3(1.25, 0.72, 0.34) * (1.1 - 0.25 * r * r), uSun);
          colour = mix(colour, face, smoothstep(1.0, 0.975, r));
        }
        vec3 halo = mix(vec3(0.3, 0.42, 0.65), vec3(1.0, 0.45, 0.15), uSun);
        colour += halo * (exp(-max(r - 1.0, 0.0) * 1.1) * 0.22 + pow(max(toMoon, 0.0), 14.0) * 0.14) * step(1.0, r);
        colour = mix(colour, uCloud + halo * pow(max(toMoon, 0.0), 30.0) * 0.55, cloud * uCloudy);
        colour += (hashed(vec3(gl_FragCoord.xy, 1.0)) - 0.5) * 0.006;
        gl_FragColor = vec4(max(colour, 0.0), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  mesh.uniforms = uniforms;
  return mesh;
}

// ---------- the ground ----------
export const GROUND = {meadow: 0, lawn: 1, tiles: 2, gravel: 3, earth: 4, sand: 5, paving: 6};

export function buildGround(light) {
  const uniforms = {...light, uKind: {value: 0}, uOne: {value: new THREE.Color()}, uTwo: {value: new THREE.Color()},
    uShadow: {value: Array.from({length: SHADOWS}, () => new THREE.Vector4())}, uCount: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vAt; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${LIGHT_GLSL}
      uniform int uKind, uCount; uniform vec3 uOne, uTwo; uniform vec4 uShadow[${SHADOWS}]; varying vec3 vAt;
      void main() {
        vec3 p = vAt;
        float far = distance(cameraPosition, p);
        float near = 1.0 - smoothstep(6.0, 26.0, far);
        float broad = grain(vec3(p.xz * 0.23, 1.0)) * 0.65 + grain(vec3(p.xz * 0.71, 2.0)) * 0.35;
        vec3 albedo = mix(uOne, uTwo, smoothstep(0.32, 0.68, broad));
        float fine = mix(0.5, grain(vec3(p.xz * 14.0, 0.0)) * 0.6 + grain(vec3(p.xz * 47.0, 3.0)) * 0.4, near);
        vec3 n = vec3(0.0, 1.0, 0.0);
        if (uKind == ${GROUND.meadow} || uKind == ${GROUND.lawn}) {
          albedo *= 0.55 + fine * 0.9;
          if (uKind == ${GROUND.lawn}) albedo *= 1.0 + 0.1 * smoothstep(0.4, 0.6, abs(fract(p.x * 0.55) - 0.5) * 2.0);
        } else if (uKind == ${GROUND.tiles}) {
          // rows of rounded tiles, each row laid over the next, none quite like its neighbour
          float row = floor(p.z / 0.34), x = p.x / 0.27 + mod(row, 2.0) * 0.5 + (hashed(vec3(row, 0.0, 0.0)) - 0.5) * 0.2;
          float down = fract(p.z / 0.34), across = fract(x) - 0.5;
          float one = hashed(vec3(floor(x), row, 2.0));
          n = normalize(vec3(across * 0.9, 1.0, -down * 0.6 * near));
          float edge = smoothstep(0.0, 0.16, down) * (1.0 - 0.6 * smoothstep(0.4, 0.5, abs(across)));
          albedo *= mix(0.9, (0.7 + one * 0.6) * (0.35 + 0.65 * edge), near) * (0.85 + fine * 0.3);
        } else if (uKind == ${GROUND.paving}) {
          vec2 q = p.xz * 1.6 + vec2(grain(vec3(p.xz, 4.0)), grain(vec3(p.xz, 5.0))) * 0.5;
          float joint = smoothstep(0.02, 0.09, min(fract(q.x + floor(q.y) * 0.37), fract(q.y)));
          albedo *= mix(0.9, (0.55 + 0.45 * joint) * (0.75 + 0.5 * hashed(vec3(floor(q.x + floor(q.y) * 0.37), floor(q.y), 1.0))), near) * (0.8 + fine * 0.4);
        } else {
          albedo *= 0.6 + fine * 0.8;
        }
        float shade = 1.0;
        for (int k = 0; k < uCount; k++) {
          vec4 one = uShadow[k];
          vec2 to = p.xz - one.xy;
          vec2 away = -normalize(uKeyDir.xz + 1e-4);
          float along = dot(to, away), across = dot(to, vec2(-away.y, away.x));
          float high = max(one.w, 0.0);
          float contact = length(vec2(across / one.z, along / (one.z * 1.25)));
          float thrown = length(vec2(across / one.z, (along - one.z * 1.1) / (one.z * 2.4)));
          shade *= 1.0 - (0.7 * (1.0 - smoothstep(0.25, 1.25, contact)) + 0.32 * (1.0 - smoothstep(0.4, 1.2, thrown))) / (1.0 + high * 1.5);
        }
        vec3 colour = albedo * (uKeyCol * max(dot(n, uKeyDir), 0.0) + uSkyCol * 0.85 + uRimCol * 0.12 + lamps(p, n));
        // the wet shine of the grass towards the moon
        vec3 view = normalize(cameraPosition - p);
        colour += uRimCol * pow(max(dot(reflect(-view, n), uRimDir), 0.0), 6.0) * (0.012 + 0.03 * fine * fine);
        colour *= max(shade, 0.15);
        gl_FragColor = vec4(fogged(colour, p), 1.0);
      }`,
  });
  const geometry = new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.uniforms = uniforms;
  // `list` of [x, z, radius, height over the ground]
  mesh.shade = (list) => {
    uniforms.uCount.value = Math.min(list.length, SHADOWS);
    for (let n = 0; n < uniforms.uCount.value; n += 1) uniforms.uShadow.value[n].set(...list[n]);
  };
  return mesh;
}

// ---------- grass and what grows in it ----------
export function buildGrass(light, count = 60000, seed = 4) {
  const random = buildRandom(seed);
  const blade = new THREE.PlaneGeometry(1, 1, 1, 4).translate(0, 0.5, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = blade.index;
  geometry.setAttribute("position", blade.attributes.position);
  const spot = [], form = [];
  for (let n = 0; n < count; n += 3) {
    // clumps of three blades, thick near the middle of the place
    const radius = 17 * random() ** 0.8, turn = random() * Math.PI * 2;
    const x = Math.cos(turn) * radius, z = Math.sin(turn) * radius;
    const high = 0.028 + random() ** 3 * 0.09, flower = random() < 0.004 ? 1 : 0;
    for (let k = 0; k < 3; k += 1) {
      spot.push(x + (random() - 0.5) * 0.09, z + (random() - 0.5) * 0.09, random() * Math.PI, random());
      form.push(high * (0.7 + random() * 0.6) * (flower && k === 0 ? 1.7 : 1), 0.006 + random() * 0.006, (random() - 0.5) * 0.9, k === 0 ? flower : 0);
    }
  }
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(spot), 4));
  geometry.setAttribute("aForm", new THREE.InstancedBufferAttribute(new Float32Array(form), 4));
  geometry.instanceCount = spot.length / 4;
  const uniforms = {...light, uOne: {value: new THREE.Color()}, uTall: {value: 1}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime, uKick, uTall; attribute vec4 aSpot, aForm; varying vec3 vAt, vNormal_; varying float vHigh, vOne, vFlower;
      void main() {
        float s = position.y, high = aForm.x * uTall;
        float wind = sin(uTime * 1.7 + aSpot.x * 0.8 + aSpot.y * 0.5) * 0.25 + aForm.z + uKick * 0.18 * sin(aSpot.w * 6.28);
        vec2 face = vec2(cos(aSpot.z), sin(aSpot.z));
        float wide = aForm.y * (1.0 - s * s * 0.9);
        if (aForm.w > 0.5) wide = aForm.y * (0.35 + 2.6 * smoothstep(0.62, 0.8, s) * (1.0 - smoothstep(0.82, 1.0, s)));
        vec3 at = vec3(aSpot.x, 0.0, aSpot.y);
        at.xz += face * position.x * wide * 2.0 + vec2(-face.y, face.x) * s * s * high * wind * 0.8;
        at.y = s * high * (1.0 - 0.25 * s * wind * wind);
        vAt = at; vNormal_ = normalize(vec3(-face.y, 0.7, face.x)); vHigh = s; vOne = aSpot.w; vFlower = aForm.w * smoothstep(0.66, 0.78, s);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `${LIGHT_GLSL} uniform vec3 uOne; varying vec3 vAt, vNormal_; varying float vHigh, vOne, vFlower;
      void main() {
        vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt);
        if (dot(n, view) < 0.0) n = vec3(-n.x, n.y, -n.z);
        vec3 albedo = uOne * (0.6 + vOne * 0.8) * (0.35 + 0.85 * vHigh);
        albedo = mix(albedo, vec3(0.42, 0.42, 0.36), vFlower);
        vec3 colour = albedo * (uKeyCol * max(dot(n, uKeyDir) * 0.7 + 0.3, 0.0) + uSkyCol * 0.9 + lamps(vAt, n));
        colour += uRimCol * albedo * pow(max(dot(-view, uRimDir), 0.0), 2.0) * vHigh * 1.4;
        gl_FragColor = vec4(fogged(colour, vAt), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.uniforms = uniforms;
  return mesh;
}

// ---------- clouds as thick as wool ----------
// Each puff is a flat card that faces the eye, shaded as a lumpy ball with a torn edge: lit from the moon's side, in
// shadow underneath. `list` of [x, y, z, radius, flatness]
export function buildClouds(light, list) {
  const geometry = new THREE.InstancedBufferGeometry();
  const card = new THREE.PlaneGeometry(2, 2);
  geometry.index = card.index;
  geometry.setAttribute("position", card.attributes.position);
  geometry.setAttribute("aPuff", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((one) => one.slice(0, 4))), 4));
  geometry.setAttribute("aFlat", new THREE.InstancedBufferAttribute(new Float32Array(list.map((one) => one[4] ?? 0.62)), 1));
  geometry.instanceCount = list.length;
  const material = new THREE.ShaderMaterial({
    uniforms: {...light},
    vertexShader: `attribute vec4 aPuff; attribute float aFlat; varying vec2 vCard; varying vec3 vAt, vRight, vUp; varying float vSeed;
      void main() {
        vec3 centre = (modelMatrix * vec4(aPuff.xyz, 1.0)).xyz;
        vec3 away = normalize(cameraPosition - centre);
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), away) + vec3(1e-5, 0.0, 0.0)), up = cross(away, right);
        vec3 at = centre + (right * position.x + up * position.y * aFlat) * aPuff.w;
        vCard = position.xy; vAt = at; vRight = right; vUp = up; vSeed = float(gl_InstanceID);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `${LIGHT_GLSL} varying vec2 vCard; varying vec3 vAt, vRight, vUp; varying float vSeed;
      float curls(vec3 p) { return grain(p) * 0.55 + grain(p * 2.3) * 0.3 + grain(p * 5.7) * 0.15; }
      void main() {
        vec3 p = vec3(vCard * 2.6, vSeed * 1.37);
        float torn = curls(p);
        float edge = length(vCard) + (torn - 0.5) * 0.85 + (grain(p * 5.0) - 0.5) * 0.12;
        edge += smoothstep(0.74, 0.98, length(vCard));
        if (edge > 0.93) discard;
        vec2 bump = vec2(curls(p + vec3(0.22, 0.0, 0.0)), curls(p + vec3(0.0, 0.22, 0.0))) - torn;
        vec3 view = normalize(cameraPosition - vAt);
        vec3 n = normalize(vRight * (vCard.x - bump.x * 2.6) + vUp * (vCard.y - bump.y * 2.6) + view * sqrt(max(1.0 - dot(vCard, vCard), 0.06)));
        float lit = smoothstep(-0.35, 0.95, dot(n, normalize(uRimDir + uKeyDir * 0.5)));
        float belly = smoothstep(-0.75, 0.5, vCard.y);
        vec3 colour = uSkyCol * (0.45 + 0.55 * belly) * (0.7 + 0.6 * torn) + uRimCol * lit * lit * 0.11 * (0.35 + 0.65 * belly);
        colour += uRimCol * smoothstep(0.55, 0.93, edge) * clamp(dot(n, uRimDir) + 0.5, 0.0, 1.0) * 0.09;
        // a little noise in the edge's thickness, or its few steps would show as rings
        float dither = hashed(vec3(gl_FragCoord.xy, vSeed)) - 0.5;
        gl_FragColor = vec4(fogged(colour, vAt), clamp(1.0 - smoothstep(0.62, 0.93, edge) + dither * 0.24, 0.0, 1.0));
      }`,
  });
  material.alphaToCoverage = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

// ---------- banks of mist ----------
export function buildMist(light, seed = 8) {
  const random = buildRandom(seed);
  const material = new THREE.ShaderMaterial({
    uniforms: {...light, uMuch: {value: 0.5}}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${LIGHT_GLSL} uniform float uMuch; varying vec2 vUv; varying vec3 vAt;
      void main() {
        float cloud = grain(vec3(vAt.x * 0.45 + uTime * 0.09, vAt.y * 2.0, vAt.z)) * 0.65 + grain(vec3(vAt.x * 1.3 - uTime * 0.07, vAt.y * 4.0, vAt.z)) * 0.35;
        float soft = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.4, 1.0, vUv.y)) * smoothstep(0.0, 0.2, vUv.x) * (1.0 - smoothstep(0.8, 1.0, vUv.x));
        float near = smoothstep(2.0, 6.0, distance(cameraPosition, vAt));
        gl_FragColor = vec4(uFogCol * 1.5 + uRimCol * 0.05, soft * smoothstep(0.35, 0.75, cloud) * uMuch * near);
      }`,
  });
  const group = new THREE.Group();
  for (let n = 0; n < 14; n += 1) {
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(22 + random() * 16, 0.8 + random() * 1.1), material);
    bank.position.set((random() - 0.5) * 30, 0.35 + random() * 0.3, -6 - n * 2.4 + (n % 3 === 0 ? 20 : 0));
    group.add(bank);
  }
  group.uniforms = material.uniforms;
  return group;
}
