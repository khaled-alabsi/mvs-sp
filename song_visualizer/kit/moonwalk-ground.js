// The moon of `moonwalk`: silver dust in many colours of light, true craters, a dune, rocks, a sky that is deep but never
// black, the blue earth, 64 crystals on the crater's rim (the equalizer) and rings of dust that lift with the bass.
import * as THREE from "three";
import {V, lump, mottle, paint, spot, surface} from "./campervan-stuff.js";
import {clamp, mix, smooth} from "./song.js";

export const EARTH_WAY = V(-0.22, 0.24, -0.95).normalize();

// Makes a material look like coloured glass with light in it: dim where one looks straight through, bright at its edges
export function giveGlow(material, inside, edge) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float glassEdge = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
      totalEmissiveRadiance += diffuseColor.rgb * ${inside.toFixed(2)} + mix(diffuseColor.rgb, vec3(1.0), 0.3) * glassEdge * ${edge.toFixed(2)};
      diffuseColor.rgb *= 0.45;
      diffuseColor.a *= mix(0.55, 1.0, glassEdge);`);
  };
  material.customProgramCacheKey = () => `moonglass${inside}:${edge}`;
  return material;
}

// Gives a material the skin of the moon: craters in three sizes and fine grain as true relief that the low sun lights, darker bowls, pale rims and grains that
// flash one by one. It is worked out from the place in the world, so a print and the ground it lies in are the same dust. `pits` 0 leaves the craters out
export function giveDust(material, pits = 1) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 dustAt;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 dustPlace = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          dustPlace = instanceMatrix * dustPlace;
        #endif
        dustAt = (modelMatrix * dustPlace).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 dustAt;
        float dustChance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float dustSoft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(dustChance(i), dustChance(i + vec2(1.0, 0.0)), f.x), mix(dustChance(i + vec2(0.0, 1.0)), dustChance(i + 1.0), f.x), f.y); }
        float dustPits(vec2 p) {
          vec2 cell = floor(p), in_ = fract(p);
          float h = 0.0;
          for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
            vec2 near_ = vec2(float(a), float(b));
            float who = dustChance(cell + near_), more = dustChance(cell + near_ + 37.0);
            if (who > 0.62) continue;
            float r = 0.10 + 0.40 * more * more, d = length(near_ + vec2(dustChance(cell + near_ + 5.0), dustChance(cell + near_ + 11.0)) - in_) / r;
            if (d < 1.9) h += r * ((d < 1.0 ? 0.42 * (d * d - 1.0) : 0.0) + 0.17 * exp(-pow((d - 1.0) * 4.2, 2.0)));
          }
          return h;
        }
        float dustHigh(vec2 p, float far) {
          float h = ${pits.toFixed(1)} * (dustPits(p * 0.23) * 4.3 + dustPits(p * 0.71 + 9.0) * 1.4 + (far < 55.0 ? dustPits(p * 2.1 + 21.0) * 0.45 : 0.0));
          h += 0.10 * dustSoft(p * 1.3);
          if (far < 40.0) h += (1.0 - far / 40.0) * (0.022 * dustSoft(mat2(0.80, -0.60, 0.60, 0.80) * p * 5.3 + 1.5 * dustSoft(p * 2.7)) + 0.007 * dustSoft(mat2(0.28, -0.96, 0.96, 0.28) * p * 17.1 + 2.0 * dustSoft(p * 6.1)) + 0.003 * dustSoft(mat2(0.96, 0.28, -0.28, 0.96) * p * 37.0));
          return h;
        }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float dustFar = length(vViewPosition), dustStep = 0.012 + dustFar * 0.0016;
        float dustHere = dustHigh(dustAt.xz, dustFar);
        vec2 dustSlope = vec2(dustHigh(dustAt.xz + vec2(dustStep, 0.0), dustFar), dustHigh(dustAt.xz + vec2(0.0, dustStep), dustFar)) - dustHere;
        dustSlope *= 1.05 / dustStep * smoothstep(320.0, 40.0, dustFar);
        normal = normalize(normal - mat3(viewMatrix) * vec3(dustSlope.x, 0.0, dustSlope.y));
        diffuseColor.rgb *= clamp(1.0 + 0.55 * dustHere, 0.5, 1.25) * (0.84 + 0.32 * dustSoft(dustAt.xz * 0.6));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        vec2 flake = dustAt.xz * 11.0;
        float flash = step(0.985, dustChance(floor(flake))) * smoothstep(0.30, 0.05, length(fract(flake) - 0.5)) * smoothstep(28.0, 6.0, length(vViewPosition));
        totalEmissiveRadiance += vec3(0.75, 0.85, 1.0) * flash * (0.25 + 0.75 * pow(0.5 + 0.5 * sin(dot(vViewPosition, vec3(1.7, 2.3, 1.1)) * 3.0 + dustChance(floor(flake) + 3.0) * 60.0), 6.0));`);
  };
  material.customProgramCacheKey = () => `moondust${pits}`;
  return material;
}

// the lie of the land, worked out from the walk: flat where the prints go, a crater round the dance, a dune for the slide
export function buildLand(plan, random) {
  const {steps, dance, slide} = plan;
  const cells = new Map(), CELL = 14;
  for (const one of steps) {
    const key = `${Math.floor(one.x / CELL)}:${Math.floor(one.z / CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(one);
  }
  const fromPath = (x, z) => {
    let best = CELL;
    const i = Math.floor(x / CELL), k = Math.floor(z / CELL);
    for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (const one of cells.get(`${i + a}:${k + b}`) ?? []) best = Math.min(best, Math.hypot(one.x - x, one.z - z));
    return best;
  };
  const box = steps.reduce((b, one) => ({left: Math.min(b.left, one.x), right: Math.max(b.right, one.x), far: Math.min(b.far, one.z), near: Math.max(b.near, one.z)}), {left: 0, right: 0, far: 0, near: 0});
  const craters = [{x: dance.x, z: dance.z, r: 21, deep: 1.6, rim: 3}];
  for (let n = 0; craters.length < 150 && n < 6000; n += 1) {
    const x = mix(box.left - 150, box.right + 150, random()), z = mix(box.far - 170, box.near + 90, random());
    const r = 2 + random() ** 3 * 26;
    if (Math.hypot(x - dance.x, z - dance.z) < r + 26) continue;
    let clear = true;
    for (const one of steps) if (Math.hypot(one.x - x, one.z - z) < r * 1.25 + 3) { clear = false; break; }
    if (clear) craters.push({x, z, r, deep: r * (0.16 + random() * 0.1), rim: r * (0.09 + random() * 0.07)});
  }
  const line = slide.from && {x: slide.to.x - slide.from.x, z: slide.to.z - slide.from.z};
  const long = line ? Math.hypot(line.x, line.z) : 1;
  const dune = (x, z) => {
    if (!line) return 0;
    const u = ((x - slide.from.x) * line.x + (z - slide.from.z) * line.z) / (long * long);
    const aside = ((x - slide.from.x) * line.z - (z - slide.from.z) * line.x) / long;
    return 9 * smooth(-0.55, 0, u) * (1 - smooth(0, 1, u)) * Math.exp(-((aside / 17) ** 2));
  };
  // the ground of one place
  const height = (x, z) => {
    const open = smooth(2.5, 13, fromPath(x, z));
    let y = Math.sin(x * 0.045) * Math.sin(z * 0.037 + 1) * 1.7 + Math.sin(x * 0.11 + z * 0.07) * 0.55 + dune(x, z);
    y += open * (Math.sin(x * 0.19 - z * 0.13) * 0.5 + Math.sin(x * 0.33) * Math.sin(z * 0.29) * 0.35);
    for (const c of craters) {
      const dx = x - c.x, dz = z - c.z;
      if (Math.abs(dx) > c.r * 1.7 || Math.abs(dz) > c.r * 1.7) continue;
      const d = Math.hypot(dx, dz) / c.r;
      y += (d < 1 ? -c.deep * (1 - d * d) : 0) + c.rim * Math.exp(-(((d - 1) / 0.22) ** 2));
    }
    // far out the land rises to mountains, so that the sky never meets a flat edge
    const away = Math.max(box.left - x, x - box.right, box.far - z, z - box.near, 0);
    return y + smooth(45, 130, away) * (9 + Math.sin(x * 0.043) * 6 + Math.sin(z * 0.061 + x * 0.02) * 5 + Math.abs(Math.sin((x + z) * 0.09)) * 4);
  };
  const normal = (x, z) => V(height(x - 0.3, z) - height(x + 0.3, z), 0.6, height(x, z - 0.3) - height(x, z + 0.3)).normalize();
  return {height, normal, craters, box, fromPath};
}

export function buildGround(stuff, scene, land, plan, random) {
  const group = new THREE.Group();
  scene.add(group);
  const {height, box, craters, fromPath} = land;
  // soft patches in the dust, drawn once and laid over all; its relief comes from `giveDust`
  const grain = paint((pen, rand, w, h) => mottle(pen, rand, w, h, "#d6d2da", ["#b4acc0", "#f0eef4", "#c8bcc8"], 2600, 16, 0.3), {width: 1024, height: 1024, repeat: [1, 1]});
  const tints = [[0.56, 0.53, 0.66], [0.7, 0.66, 0.66], [0.46, 0.52, 0.68], [0.66, 0.52, 0.62]];
  const sheet = (left, right, far, near, step) => {
    const cols = Math.ceil((right - left) / step), rows = Math.ceil((near - far) / step);
    const geometry = surface(cols, rows, (u, v) => { const x = mix(left, right, u), z = mix(far, near, v); return V(x, height(x, z), z); });
    const position = geometry.attributes.position, uv = geometry.attributes.uv, colours = new Float32Array(position.count * 3);
    for (let n = 0; n < position.count; n += 1) {
      const x = position.getX(n), z = position.getZ(n);
      uv.setXY(n, x / 17, z / 17);
      // broad soft patches of four dusts, so that no stretch of ground is one grey
      const a = 0.5 + 0.5 * Math.sin(x * 0.07 + Math.sin(z * 0.05) * 2.6), b = 0.5 + 0.5 * Math.sin(z * 0.083 + Math.sin(x * 0.041 + 2) * 2.2);
      const c = 0.9 + 0.1 * Math.sin(x * 0.9 + z * 0.4) * Math.sin(z * 0.7 - x * 0.3);
      for (let k = 0; k < 3; k += 1) colours[n * 3 + k] = mix(mix(tints[0][k], tints[1][k], a), mix(tints[2][k], tints[3][k], a), b) * c;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    if (geometry.attributes.normal.getY(Math.floor(position.count / 2)) < 0) {
      const index = geometry.index.array;
      for (let n = 0; n < index.length; n += 3) [index[n + 1], index[n + 2]] = [index[n + 2], index[n + 1]];
      geometry.computeVertexNormals();
    }
    return geometry;
  };
  const dustMaterial = giveDust(new THREE.MeshStandardMaterial({map: grain, vertexColors: true, roughness: 0.95}));
  const floor = new THREE.Mesh(sheet(box.left - 55, box.right + 55, box.far - 55, box.near + 55, 0.7), dustMaterial);
  floor.receiveShadow = floor.castShadow = true;
  group.add(floor);
  // the far land, coarser, a little lower where the near sheet lies over it
  const outer = sheet(box.left - 260, box.right + 260, box.far - 260, box.near + 220, 3.2);
  const position = outer.attributes.position;
  for (let n = 0; n < position.count; n += 1) {
    const x = position.getX(n), z = position.getZ(n);
    if (x > box.left - 50 && x < box.right + 50 && z > box.far - 50 && z < box.near + 50) position.setY(n, position.getY(n) - 6);
  }
  outer.computeVertexNormals();
  group.add(new THREE.Mesh(outer, dustMaterial));

  // rocks of every size, off the path
  const stone = new THREE.MeshStandardMaterial({map: stuff.map.rock, color: 0xa49cb4, roughness: 0.95, flatShading: true});
  const shapes = [0, 1, 2].map(() => lump(1, 0.22, random, 3));
  const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler();
  for (const shape of shapes) {
    const mesh = new THREE.InstancedMesh(shape, stone, 800);
    for (let n = 0; n < 800; n += 1) {
      let x = 0, z = 0;
      do { x = mix(box.left - 80, box.right + 80, random()); z = mix(box.far - 90, box.near + 60, random()); } while (fromPath(x, z) < 4.5);
      const size = 0.12 + random() ** 4 * 2.4;
      euler.set(random() * 3, random() * 6, random() * 3);
      mesh.setMatrixAt(n, at.compose(V(x, height(x, z) + size * 0.25, z), turn.setFromEuler(euler), V(size, size * (0.5 + random() * 0.6), size * (0.7 + random() * 0.6))));
    }
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  // ---------- the first equalizer: 64 crystals on the rim of the dancing crater ----------
  const {x: cx, z: cz, r} = craters[0];
  const facet = new THREE.CylinderGeometry(0.32, 0.55, 1, 6, 1).translate(0, 0.5, 0);
  const tip = new THREE.ConeGeometry(0.32, 0.55, 6).translate(0, 0.27, 0);
  const glassOf = giveGlow(new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.8, envMapIntensity: 2.4, flatShading: true}), 0.10, 0.75);
  const shafts = new THREE.InstancedMesh(facet, glassOf, 64), points = new THREE.InstancedMesh(tip, glassOf, 64);
  const cores = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.2, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({color: 0xffffff}), 64);
  const colour = new THREE.Color();
  const seats = Array.from({length: 64}, (_, n) => {
    const a = (n / 64) * 6.2832, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    euler.set((random() - 0.5) * 0.24, random() * 3, (random() - 0.5) * 0.24);
    shafts.setColorAt(n, colour.setHSL((n / 64 + 0.55) % 1, 0.85, 0.55));
    points.setColorAt(n, colour);
    return {spot: V(x, height(x, z) - 0.4, z), turn: new THREE.Quaternion().setFromEuler(euler), share: 0.6 + random() * 0.7};
  });
  shafts.frustumCulled = points.frustumCulled = cores.frustumCulled = false;
  group.add(shafts, points, cores);

  // ---------- the second: rings of dust round the walker that lift with the bass ----------
  const soft = spot();
  const dustRings = [0, 1, 2].map((n) => {
    const count = 700 + n * 300, radius = 4.5 + n * 3.4;
    const geometry = new THREE.BufferGeometry();
    const list = new Float32Array(count * 3), seeds = Array.from({length: count}, () => [random() * 6.283, radius + (random() - 0.5) * 0.9, random()]);
    geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
    const points3 = new THREE.Points(geometry, new THREE.PointsMaterial({color: [0xc8a0ff, 0x80d8ff, 0xffb0c8][n], size: 0.17, map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    points3.frustumCulled = false;
    group.add(points3);
    return {points3, geometry, list, seeds, n};
  });

  return {group, crystals: {x: cx, z: cz, r},
    update(t, {beat, bands, walker, bass}) {
      seats.forEach((seat, n) => {
        const band = Math.min(1, bands[n] ?? 0), tall = (0.9 + band * 5.5 + beat * 0.5) * seat.share;
        shafts.setMatrixAt(n, at.compose(seat.spot, seat.turn, V(1.3, tall, 1.3)));
        const top = V(0, tall, 0).applyQuaternion(seat.turn).add(seat.spot);
        points.setMatrixAt(n, at.compose(top, seat.turn, V(1.3, 1.3, 1.3)));
        cores.setMatrixAt(n, at.compose(seat.spot, seat.turn, V(1, tall * 0.96, 1)));
        cores.setColorAt(n, colour.setHSL((n / 64 + 0.55) % 1, 0.9, 0.6).multiplyScalar(0.35 + band * 1.3 + beat * 0.25));
      });
      for (const mesh of [shafts, points, cores]) mesh.instanceMatrix.needsUpdate = true;
      cores.instanceColor.needsUpdate = true;
      for (const {points3, geometry, list, seeds, n} of dustRings) {
        const lift = clamp(bass * 1.6 - n * 0.18) * (0.5 + beat * 0.8);
        points3.material.opacity = 0.18 + lift * 0.6;
        seeds.forEach(([a, r2, s], k) => {
          const round = a + t * 0.07 * (n % 2 ? -1 : 1), x = walker.x + Math.cos(round) * r2, z = walker.z + Math.sin(round) * r2;
          list.set([x, height(x, z) + 0.12 + lift * (0.3 + s * 1.6) * (0.6 + 0.4 * Math.sin(a * 9 + t * 3)), z], k * 3);
        });
        geometry.attributes.position.needsUpdate = true;
      }
    }};
}

// ---------- the sky: deep colours, two soft rivers of light, stars, the small hard sun, and the earth ----------
const NOISE = `
  float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5453); }
  float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fbm(vec3 p) { float sum = 0.0, size = 0.5; for (int n = 0; n < 5; n++) { sum += size * noise(p); p = p * 2.03 + 11.7; size *= 0.5; } return sum; }`;

export function buildSky() {
  const uniforms = {low: {value: new THREE.Color()}, top: {value: new THREE.Color()}, one: {value: new THREE.Color()}, two: {value: new THREE.Color()},
    sunWay: {value: V(0, 1, 0)}, time: {value: 0}, beat: {value: 0}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 d0; void main() { d0 = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 low, top, one, two, sunWay; uniform float time, beat; varying vec3 d0;
      ${NOISE}
      void main() {
        vec3 d = normalize(d0);
        vec3 colour = mix(low, top, smoothstep(-0.02, 0.55, d.y));
        // two rivers of coloured light that cross the sky, torn and slowly turning
        vec3 q = d * 2.3 + vec3(time * 0.006, 0.0, 0.0);
        float torn = fbm(q * 2.2 + fbm(q * 3.0) * 1.6);
        float a = exp(-pow((d.y - 0.34 - d.x * 0.22 + (fbm(q) - 0.5) * 0.5) * 3.6, 2.0));
        float b = exp(-pow((d.y - 0.12 + d.z * 0.3 + (fbm(q + 7.0) - 0.5) * 0.6) * 4.6, 2.0));
        colour += one * a * smoothstep(0.3, 0.75, torn) * 1.5 + two * b * smoothstep(0.35, 0.8, fbm(q * 3.1 + 4.0)) * 1.4;
        for (int k = 0; k < 2; k++) {
          vec3 cell = d * (k == 0 ? 260.0 : 110.0), id = floor(cell), at = fract(cell) - 0.5;
          float seed = hash(id);
          float lit = step(k == 0 ? 0.975 : 0.988, seed) * smoothstep(k == 0 ? 0.4 : 0.3, 0.05, length(at));
          colour += mix(vec3(0.7, 0.85, 1.0), vec3(1.0, 0.85, 0.65), hash(id + 5.0)) * lit * (0.7 + 0.45 * sin(time * 2.6 + seed * 90.0) + beat * 0.25);
        }
        float near = max(0.0, dot(d, sunWay));
        colour += vec3(1.0, 0.72, 0.45) * (pow(near, 900.0) * 2.0 + pow(near, 40.0) * 0.22);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  const earthUniforms = {time: {value: 0}, sunWay: uniforms.sunWay};
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), buildEarthMaterial(earthUniforms));
  earth.renderOrder = -9;
  return {dome, earth, uniforms,
    set(t, mood, eye, beat) {
      for (const key of ["low", "top", "one", "two"]) uniforms[key].value.copy(mood[key]);
      uniforms.time.value = earthUniforms.time.value = t;
      uniforms.beat.value = beat;
      dome.position.copy(eye);
      earth.position.copy(EARTH_WAY).multiplyScalar(640).add(eye);
      earth.scale.setScalar(52);
      earth.rotation.y = t * 0.02;
    }};
}

// seas, lands, white swirls of cloud and a blue breath at the rim; used for the earth and for the great marble
export function buildEarthMaterial(uniforms) {
  return new THREE.ShaderMaterial({uniforms, fog: false,
    vertexShader: "varying vec3 p, n, away; void main() { p = position; n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); away = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float time; uniform vec3 sunWay; varying vec3 p, n, away;
      ${NOISE}
      void main() {
        vec3 q = normalize(p);
        vec3 swirl = q * 2.4 + vec3(fbm(q * 2.0 + time * 0.03), fbm(q * 2.0 + 5.0), fbm(q * 2.0 + 9.0 - time * 0.025)) * 1.4;
        float ground = smoothstep(0.5, 0.56, fbm(swirl * 1.15));
        vec3 sea = mix(vec3(0.015, 0.09, 0.36), vec3(0.03, 0.34, 0.6), fbm(q * 6.0));
        vec3 soil = mix(vec3(0.07, 0.3, 0.09), vec3(0.5, 0.36, 0.14), smoothstep(0.4, 0.65, fbm(swirl * 3.0)));
        vec3 colour = mix(sea, soil, ground);
        float cloud = smoothstep(0.52, 0.78, fbm(swirl * 2.1 + vec3(time * 0.04, 0.0, 0.0) + fbm(q * 7.0)));
        colour = mix(colour, vec3(0.92, 0.95, 1.0), cloud * 0.92);
        float light = 0.42 + 0.75 * smoothstep(-0.35, 0.8, dot(n, normalize(sunWay + vec3(0.2, 0.5, 0.7))));
        float rim = pow(1.0 - clamp(abs(dot(n, normalize(-away))), 0.0, 1.0), 2.4);
        gl_FragColor = vec4(colour * light + vec3(0.2, 0.55, 1.0) * rim * 0.95, 1.0);
      }`});
}
