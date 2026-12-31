// What stands in the lake of Lanterns Under the Lake: the houses of a sunken town with golden windows and no door, water weeds that sway before them, and round lanterns
// that rise through the water and fly.
import * as THREE from "three";
import {BURNS, DEPTH, NOISE, SINK, SWAY} from "./lampwater-lake.js";

// One house as a set of numbers: four walls and a roof whose ridge may shrink to the tip of a tower. `aFace`: which face (0 to 3 a wall, 4 the roof), and where on it
function buildHouseGeometry() {
  const spot = [], face = [], list = [];
  const addQuad = (kind, corners, places) => {
    const at = spot.length / 3;
    corners.forEach((corner, number) => { spot.push(...corner); face.push(kind, ...places[number]); });
    list.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  const square = [[0, 0], [1, 0], [1, 1], [0, 1]], h = 0.5;
  // y from 0 to 1 is wall, 2 is the ridge of the roof
  addQuad(0, [[-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h]], square);
  addQuad(1, [[h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h]], square);
  addQuad(2, [[h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h]], square);
  addQuad(3, [[-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h]], square);
  const e = 0.58;                                            // the roof stands out over the walls
  addQuad(4, [[-e, 0.97, e], [e, 0.97, e], [0.52, 2, 0], [-0.52, 2, 0]], square);
  addQuad(4, [[e, 0.97, -e], [-e, 0.97, -e], [-0.52, 2, 0], [0.52, 2, 0]], square);
  addQuad(5, [[h, 1, h], [h, 1, -h], [h, 2, 0], [h, 2, 0]], [[0, 0], [1, 0], [0.5, 1], [0.5, 1]]);
  addQuad(5, [[-h, 1, -h], [-h, 1, h], [-h, 2, 0], [-h, 2, 0]], [[0, 0], [1, 0], [0.5, 1], [0.5, 1]]);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aFace", new THREE.Float32BufferAttribute(face, 3));
  geometry.setIndex(list);

  return geometry;
}

// `houseList`: [{x, z, wide, high, deep, roof, tip, turn, seed, isLast}]. `tip` 1 makes the roof a spire; the house with `isLast` keeps its light when all others go out
export function buildHouses(air, houseList) {
  const geometry = buildHouseGeometry(), place = new Float32Array(houseList.length * 4), size = new Float32Array(houseList.length * 4), more = new Float32Array(houseList.length * 3);
  houseList.forEach(({x, z, wide, high, deep, roof, tip = 0, turn, seed, isLast = false}, number) => {
    place.set([x, z, turn, seed], number * 4);
    size.set([wide, high, deep, roof], number * 4);
    more.set([tip, isLast ? 1 : 0, 0], number * 3);
  });
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(place, 4));
  geometry.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 4));
  geometry.setAttribute("aMore", new THREE.InstancedBufferAttribute(more, 3));
  geometry.instanceCount = houseList.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: air, side: THREE.DoubleSide,
    vertexShader: `${SWAY} uniform float time; attribute vec3 aFace, aMore; attribute vec4 aPlace, aSize;
      varying vec3 vWorld, vFace; varying vec2 vMetres; varying float vSeed, vFar, vLast, vHigh;
      void main() {
        vec3 p = position; float roof = max(p.y - 1.0, 0.0); p.xz *= mix(1.0, 1.0 - aMore.x, roof);
        vec3 at = vec3(p.x * aSize.x, min(p.y, 1.0) * aSize.y + roof * aSize.w, p.z * aSize.z); float c = cos(aPlace.z), s = sin(aPlace.z);
        vWorld = vec3(aPlace.x + at.x * c + at.z * s, ${DEPTH.toFixed(1)} + at.y, aPlace.y - at.x * s + at.z * c);
        vFace = aFace; vMetres = aFace.yz * vec2(aFace.x < 3.5 && mod(aFace.x, 2.0) > 0.5 || aFace.x > 4.5 ? aSize.z : aSize.x, aFace.x < 3.5 ? aSize.y : aSize.w);
        vSeed = aPlace.w; vFar = length(aPlace.xy); vLast = aMore.y; vHigh = aSize.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(swayed(vWorld, time), 1.0);
      }`,
    fragmentShader: `${NOISE} ${SINK} ${BURNS} uniform float time, beat; uniform vec3 lampColour; varying vec3 vWorld, vFace; varying vec2 vMetres; varying float vSeed, vFar, vLast, vHigh;
      void main() {
        // a wall seen exactly from its edge has no normal: without the small number one pixel breaks, and the glow makes a white spot of it
        vec3 flat_ = cross(dFdx(vWorld), dFdy(vWorld)), n = flat_ / max(length(flat_), 1e-9), view = normalize(cameraPosition - vWorld); if (dot(n, view) < 0.0) n = -n;
        vec3 dim = deepColour * 3.2 * (0.55 + 0.45 * n.y); float street = max(burns(vFar, 0.1), vLast);
        vec3 own, shine = vec3(0.0);
        if (vFace.x < 3.5) {
          // plaster and stone, darker and mossy at the foot
          own = mix(vec3(0.34, 0.32, 0.29), vec3(0.42, 0.36, 0.30), hash2(vec2(vSeed, 3.0))) * (0.65 + 0.5 * fbm2(vMetres * 1.7 + vSeed * 30.0)); own = mix(own, vec3(0.10, 0.17, 0.13), smoothstep(1.4, 0.0, vMetres.y + noise2(vMetres * 2.0)));
          // windows with a cross of wood, from above a man's height up: no door is seen on any house
          vec2 cell = vec2(vMetres.x / 1.25, (vMetres.y - 1.5) / 1.75), spot = floor(cell), in_ = fract(cell); float one = hash2(spot + vSeed * 57.0 + vFace.x * 13.0);
          float wall = max(vFace.x < 0.5 || abs(vFace.x - 2.0) < 0.5 ? 1.0 : 1.0, 0.0), fits = step(0.0, cell.y) * step((spot.y + 1.0) * 1.75 + 1.5, vHigh + 0.2) * wall;
          vec2 o = abs(in_ - vec2(0.5, 0.46)); float pane = step(o.x, 0.25) * step(o.y, 0.33) * fits, frame = step(o.x, 0.32) * step(o.y, 0.39) * fits - pane, bar = pane * max(step(o.x, 0.022), step(abs(in_.y - 0.55), 0.018));
          float on = max(burns(vFar, one), vLast * step(0.55, one)) * step(0.22, hash2(spot + vSeed * 91.0 + vFace.x)), flicker = 0.86 + 0.14 * sin(time * (1.5 + one * 2.0) + one * 40.0);
          vec3 glass = lampColour * vec3(1.0, 0.86 + 0.2 * one, 0.75 + 0.5 * one) * (1.6 + 0.9 * (1.0 - smoothstep(0.0, 0.4, length(in_ - vec2(0.5, 0.35)))) + beat * 0.7) * flicker;
          own = mix(own, vec3(0.20, 0.16, 0.12), frame); shine = glass * (pane - bar) * on; own = mix(own, vec3(0.02, 0.05, 0.07), pane * (1.0 - on));
          shine += own * lampColour * on * 0.5 * exp(-max(length(max(o - vec2(0.25, 0.33), 0.0)) * 5.0, 0.0)) * fits * (1.0 - pane);
        } else if (vFace.x < 4.5) {
          float row = vMetres.y * 2.6, col = vMetres.x * 2.2 + 0.5 * mod(floor(row), 2.0), one = hash2(vec2(floor(row), floor(col)) + vSeed * 20.0);
          own = mix(vec3(0.24, 0.15, 0.12), vec3(0.20, 0.22, 0.24), step(0.5, hash2(vec2(vSeed, 8.0)))) * (0.6 + 0.6 * one) * (0.55 + 0.45 * smoothstep(0.0, 0.35, fract(row)));
          own = mix(own, vec3(0.08, 0.15, 0.11), smoothstep(0.5, 0.8, fbm2(vMetres * 0.9 + vSeed * 40.0)));
        } else own = vec3(0.34, 0.30, 0.27) * (0.7 + 0.4 * noise2(vMetres * 3.0));
        // the lamps of the street light the walls from below
        vec3 colour = own * (dim + lampColour * street * 0.75 * exp(-max(vWorld.y - ${DEPTH.toFixed(1)}, 0.0) * 0.22) * (0.5 + 0.5 * max(-n.y, 0.0) + 0.3 * abs(n.x))) + shine;
        // on a wall seen from its edge a pixel can lie far outside the wall, and its numbers run away: nothing here is brighter than a window
        gl_FragColor = vec4(clamp(sink(colour, vWorld), 0.0, 4.0), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;

  return mesh;
}

// Long ribbons of weed. `spotList`: [{x, z, high, wide, seed}]
export function buildWeeds(air, spotList) {
  const spot = [], list = [], STEPS = 14;
  for (let step = 0; step <= STEPS; step += 1) spot.push(-1, step / STEPS, 0, 1, step / STEPS, 0);
  for (let step = 0; step < STEPS; step += 1) { const at = step * 2; list.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); }
  const geometry = new THREE.InstancedBufferGeometry(), place = new Float32Array(spotList.length * 4), wide = new Float32Array(spotList.length);
  spotList.forEach((one, number) => { place.set([one.x, one.z, one.high, one.seed], number * 4); wide[number] = one.wide; });
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(place, 4));
  geometry.setAttribute("aWide", new THREE.InstancedBufferAttribute(wide, 1));
  geometry.setIndex(list);
  geometry.instanceCount = spotList.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: air, side: THREE.DoubleSide,
    vertexShader: `uniform float time; attribute vec4 aPlace; attribute float aWide; varying vec3 vWorld; varying vec2 vAt; varying float vSeed, vFar;
      void main() {
        float u = position.y, turn = aPlace.w * 6.283 + u * 1.6 + sin(time * 0.5 + aPlace.w * 20.0) * 0.4, lean = u * u * aPlace.z * 0.22;
        vec2 drift = vec2(sin(time * 0.55 + u * 2.6 + aPlace.x * 0.3), cos(time * 0.42 + u * 2.1 + aPlace.y * 0.3)) * lean + vec2(sin(aPlace.w * 50.0), cos(aPlace.w * 31.0)) * lean * 0.6;
        float half_ = aWide * (0.35 + 0.65 * sin(3.14159 * min(0.96, u * 0.8 + 0.12))) * (1.0 + 0.25 * sin(u * 24.0 + aPlace.w * 9.0));
        vWorld = vec3(aPlace.x + drift.x, ${DEPTH.toFixed(1)} + u * aPlace.z, aPlace.y + drift.y) + vec3(cos(turn), 0.0, sin(turn)) * position.x * half_;
        vAt = vec2(position.x, u); vSeed = aPlace.w; vFar = length(aPlace.xy);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `${NOISE} ${SINK} ${BURNS} uniform vec3 lampColour; varying vec3 vWorld; varying vec2 vAt; varying float vSeed, vFar;
      void main() {
        vec3 own = mix(vec3(0.06, 0.16, 0.10), vec3(0.17, 0.26, 0.12), vAt.y * 0.7 + 0.3 * hash2(vec2(vSeed, 2.0))) * (0.75 + 0.35 * noise2(vec2(vAt.x * 2.0, vAt.y * 30.0 + vSeed * 50.0)));
        own *= 1.0 - 0.3 * smoothstep(0.16, 0.0, abs(vAt.x));
        float on = burns(vFar, 0.3);
        gl_FragColor = vec4(clamp(sink(own * (deepColour * 4.0 + lampColour * on * (0.9 * exp(-max(vAt.y, 0.0) * 2.4) + 0.12)), vWorld), 0.0, 1.0), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;

  return mesh;
}

// Round paper lanterns. `set(list)` places them for this moment: [{x, y, z, size, bright, tone}]. A second mesh holds their mirror images in the water
export function buildLanterns(air, most) {
  const sphere = new THREE.SphereGeometry(1, 20, 14), geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", sphere.attributes.position);
  geometry.setIndex(sphere.index);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage), glow = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("aPlace", place);
  geometry.setAttribute("aGlow", glow);
  const build = (flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: {...air, flip: {value: flip}}, transparent: flip < 0, depthWrite: flip > 0, blending: flip < 0 ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: "uniform float flip; attribute vec4 aPlace; attribute vec2 aGlow; varying vec3 vWorld, vOwn; varying vec2 vGlow; void main() { vOwn = position; vec3 p = position * vec3(1.0, 0.88, 1.0); vWorld = aPlace.xyz + p * aPlace.w; vWorld.y *= flip; vGlow = aGlow; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${SINK} uniform float flip, beat; uniform vec3 lampColour; varying vec3 vWorld, vOwn; varying vec2 vGlow;
        void main() {
          if (flip < 0.0 && vWorld.y > 0.0) discard;
          // paper over thin rings of wood, open at the top, brightest where the flame stands behind it
          float edge = abs(fract(vOwn.y * 5.0) - 0.5), wood = smoothstep(0.05, 0.0, edge - 0.02), face = abs(dot(normalize(vOwn), normalize(cameraPosition - vWorld)));
          vec3 paper = lampColour * mix(vec3(1.0, 0.86, 0.72), vec3(1.0, 0.62, 0.42), vGlow.y) * (0.45 + 0.9 * exp(-dot(vOwn - vec3(0.0, -0.25, 0.0), vOwn - vec3(0.0, -0.25, 0.0)) * 0.8) + 0.45 * face) * (0.94 + 0.12 * noise2(vOwn.xz * 14.0 + vOwn.y * 9.0));
          vec3 colour = paper * vGlow.x * (1.0 + beat * 0.25) * (1.0 - 0.42 * wood) * (1.0 - 0.75 * smoothstep(0.86, 0.95, abs(vOwn.y)));
          gl_FragColor = flip < 0.0 ? vec4(colour * 0.45, 1.0) : vec4(sink(colour, vWorld), 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? 1.2 : 0;

    return mesh;
  };

  return {mesh: build(1), mirrored: build(-1), set(lanternList) {
    lanternList.slice(0, most).forEach(({x, y, z, size, bright, tone = 0}, number) => { place.array.set([x, y, z, size], number * 4); glow.array.set([bright, tone], number * 2); });
    geometry.instanceCount = Math.min(most, lanternList.length);
    place.needsUpdate = glow.needsUpdate = true;
  }};
}

// The last lantern, which floats on the water and carries the artist's name on its paper
export function buildNameLantern(air) {
  const sheet = Object.assign(document.createElement("canvas"), {width: 2048, height: 512}), pen = sheet.getContext("2d");
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, 2048, 512);
  pen.fillStyle = "#000";
  pen.font = "600 120px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", 1024, 268, 430);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({
    uniforms: {...air, sheet: {value: new THREE.CanvasTexture(sheet)}, bright: {value: 1}},
    vertexShader: "varying vec3 vOwn, vWorld; void main() { vOwn = position; vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `${NOISE} uniform sampler2D sheet; uniform vec3 lampColour, skyLow; uniform float bright, beat; varying vec3 vOwn, vWorld;
      void main() {
        // the middle of the sheet looks at the viewer (+z)
        vec2 at = vec2(0.5 + atan(vOwn.x, vOwn.z) / 6.28318, 0.5 + asin(clamp(vOwn.y, -1.0, 1.0)) / 3.14159); float ink = 1.0 - texture2D(sheet, at).r, wood = smoothstep(0.05, 0.0, abs(fract(vOwn.y * 5.0) - 0.5) - 0.02), face = abs(dot(normalize(vOwn), normalize(cameraPosition - vWorld)));
        vec3 colour = lampColour * vec3(1.0, 0.88, 0.74) * (0.50 + 0.55 * exp(-dot(vOwn - vec3(0.0, -0.3, 0.6), vOwn - vec3(0.0, -0.3, 0.6)) * 0.9) + 0.30 * face) * (0.94 + 0.12 * noise2(vOwn.xz * 14.0 + vOwn.y * 9.0)) * bright;
        colour *= (1.0 - 0.32 * wood * (1.0 - ink)) * (1.0 - 0.75 * smoothstep(0.88, 0.95, abs(vOwn.y)));
        gl_FragColor = vec4(mix(colour, vec3(0.09, 0.04, 0.02), ink * 0.92), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;

  return mesh;
}
