// What every place of the effect `silk` is made with: a material for solid things that stands in the silk's light, the sky round the world,
// soft dots of light, and lathe and tube shapes.
import * as THREE from "three";
import {NOISE, ROOM} from "./silk-light.js";

// `grain`: 0 none, 1 wood along x, 2 mottled. `mirror`: how much of the room it throws back
export function buildSolid(light, {colour = 0x808080, gloss = 0.3, sharp = 40, mirror = 0.1, glow = 0x000000, grain = 0, scale = 1, side = THREE.FrontSide, deep = 0} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {...light, colour: {value: new THREE.Color(colour)}, gloss: {value: gloss}, sharp: {value: sharp}, mirror: {value: mirror},
               glow: {value: new THREE.Color(glow)}, grain: {value: grain}, scale: {value: scale}, deep: {value: deep}},
    side,
    vertexShader: `varying vec3 vPlace, vNormal_, vTint, vOwn;
      void main() {
        vec4 own = vec4(position, 1.0);
        vec3 normal_ = normal;
        vTint = vec3(1.0);
        #ifdef USE_INSTANCING
          own = instanceMatrix * own;
          normal_ = mat3(instanceMatrix) * normal_;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vTint = instanceColor;
        #endif
        vOwn = position;
        vec4 world = modelMatrix * own;
        vPlace = world.xyz;
        vNormal_ = normalize(mat3(modelMatrix) * normal_);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform vec3 colour, glow; uniform float gloss, sharp, mirror, grain, scale, deep;
      varying vec3 vPlace, vNormal_, vTint, vOwn;
      ${NOISE}
      ${ROOM}
      void main() {
        vec3 normal = normalize(vNormal_) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 look = normalize(cameraPosition - vPlace);
        vec3 base = colour * vTint;
        float rough = 1.0;
        if (grain > 1.5) { float m = cloud(vOwn.xy * scale + vOwn.z * scale * 0.7); base *= 0.6 + m * 0.8; rough = 0.6 + cloud(vOwn.zx * scale * 3.0) * 0.8; }
        else if (grain > 0.5) { float m = cloud(vec2(vOwn.x * 0.35, vOwn.z * 4.0 + vOwn.y * 4.0) * scale + cloud(vOwn.xz * 0.4) * 2.0); base *= 0.45 + m * 1.1; }
        vec3 lit = base * mix(groundColour, skyColour, normal.y * 0.5 + 0.5) * 1.8;
        lit += base * keyColour * max(dot(normal, keyDir), 0.0);
        lit += base * rimColour * max(dot(normal, rimDir), 0.0);
        lit += base * fillColour * max(dot(normal, look), 0.0) * 0.5;
        lit += keyColour * pow(max(dot(normal, normalize(keyDir + look)), 0.0), sharp) * gloss * rough;
        lit += rimColour * pow(max(dot(normal, normalize(rimDir + look)), 0.0), sharp * 0.6) * gloss * rough;
        float facing = clamp(dot(normal, look), 0.0, 1.0);
        lit += roomSeen(reflect(-look, normal), 1.0) * mirror * (0.4 + 1.6 * pow(1.0 - facing, 3.0)) * mix(vec3(1.0), base * 2.0, 0.6) * rough;
        lit += glow * vTint * (0.4 + 0.6 * facing);
        // A horn darkens towards its throat, seen from inside
        if (deep > 0.0 && !gl_FrontFacing) lit *= 0.04 + 0.96 * pow(clamp(vOwn.y / deep, 0.0, 1.0), 1.6);
        gl_FragColor = vec4(fogged(lit, distance(cameraPosition, vPlace)), 1.0);
      }`,
  });
}

// The world's far wall: three colours from below to above, soft round lamps far away, small stars
export function buildSky() {
  const colour = () => ({value: new THREE.Color()});
  const uniforms = {low: colour(), middle: colour(), high: colour(), lampOne: colour(), lampTwo: colour(), lamps: {value: 0}, stars: {value: 0}, now: {value: 0}, beat: {value: 0}, mist: {value: 0}, city: {value: 0}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `uniform vec3 low, middle, high, lampOne, lampTwo; uniform float lamps, stars, now, beat, mist, city; varying vec3 vWay;
      ${NOISE}
      void main() {
        vec3 way = normalize(vWay);
        vec3 colour = way.y < 0.02 ? mix(middle, low, smoothstep(0.02, -0.3, way.y)) : mix(middle, high, smoothstep(0.02, 0.32, way.y));
        // Long thin clouds that hold the last light
        colour = mix(colour, colour * 0.5 + high * 0.5, smoothstep(0.45, 0.75, cloud(vec2(atan(way.x, -way.z) * 3.0 + now * 0.004, way.y * 38.0))) * smoothstep(0.02, 0.1, way.y) * smoothstep(0.45, 0.15, way.y) * mist);
        float round_ = atan(way.x, -way.z);        // its seam lies behind the eye
        colour *= 0.8 + 0.45 * cloud(vec2(way.x * 3.5 + way.z * 1.3, way.y * 5.0 + way.z * 2.0) + now * 0.008) * (1.0 + mist);
        // The town far off: dark fronts of many heights, a few windows still lit
        if (city > 0.0 && way.y > -0.01) {
          for (int row = 0; row < 2; row++) {
            float column = round_ * (row == 0 ? 17.0 : 29.0);
            float own_ = chance(vec2(floor(column), float(row) * 7.0 + 1.0));
            float high_ = (row == 0 ? 0.07 : 0.03) + own_ * own_ * (row == 0 ? 0.3 : 0.14);
            float inside = step(way.y, high_) * step(0.07, fract(column)) * step(fract(column), 0.93);
            vec2 pane = vec2(column * 7.0, way.y * 130.0);
            float lit = step(0.83, chance(floor(pane) + float(row) * 31.0)) * step(0.22, fract(pane.x)) * step(fract(pane.x), 0.78) * step(0.25, fract(pane.y)) * step(fract(pane.y), 0.7);
            vec3 front = mix(middle * 0.3, high, row == 0 ? 0.25 : 0.0) * (0.7 + 0.5 * own_);
            front += mix(vec3(1.0, 0.5, 0.14), vec3(0.3, 0.5, 0.9), step(0.8, chance(floor(pane) + 5.0))) * lit * 0.42 * city * (0.85 + 0.15 * beat);
            colour = mix(colour, front, inside * city);
          }
        }
        // Lamps out of focus, low over the ground
        for (int layer = 0; layer < 2; layer++) {
          float size = layer == 0 ? 34.0 : 61.0;
          vec2 at = vec2(round_, way.y) * size;
          vec2 cell = floor(at);
          float own = chance(cell + float(layer) * 17.0);
          vec2 middle_ = vec2(0.3) + 0.4 * vec2(chance(cell + 3.0), chance(cell + 9.0));
          float far = length(fract(at) - middle_);
          float disc = smoothstep(0.34, 0.26, far) * (0.65 + 0.35 * smoothstep(0.12, 0.3, far));
          float band = smoothstep(0.13, 0.0, abs(way.y - 0.015));
          colour += (chance(cell + 5.0) < 0.6 ? lampOne : lampTwo) * disc * band * step(0.8, own) * lamps * 0.6 * (0.5 + 0.5 * sin(now * 0.7 + own * 40.0) + beat * 0.6);
        }
        vec2 spot = vec2(round_, way.y) * 150.0;
        float star = step(0.985, chance(floor(spot))) * smoothstep(0.22, 0.05, length(fract(spot) - 0.5));
        colour += vec3(1.0, 0.92, 0.8) * star * stars * smoothstep(0.05, 0.3, way.y) * (0.6 + 0.4 * sin(now * 1.7 + chance(floor(spot)) * 60.0));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  mesh.paint = ({low, middle, high, lampOne = 0, lampTwo = 0, lamps = 0, stars = 0, mist = 0, city = 0}, now, beat) => {
    uniforms.city.value = city;
    for (const [name, value] of Object.entries({low, middle, high, lampOne, lampTwo})) uniforms[name].value.set(value);
    Object.assign(uniforms.lamps, {value: lamps});
    uniforms.stars.value = stars;
    uniforms.mist.value = mist;
    uniforms.now.value = now;
    uniforms.beat.value = beat;
  };

  return mesh;
}

// Soft dots that drift: dust in the light, fireflies, sparks. `size` is in the world's units
export function buildMotes(count, random, {spread = [30, 14, 20], middle = [0, 1, 0], colour = 0xffd9a0, size = 0.07, drift = [0.1, 0.12, 0]} = {}) {
  const spots = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    spots.set([0, 1, 2].map((axis) => (random() - 0.5) * spread[axis]), index * 3);
    seeds[index] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 1));
  const uniforms = {now: {value: 0}, colour: {value: new THREE.Color(colour)}, size: {value: size}, drift: {value: new THREE.Vector3(...drift)},
                    spread: {value: new THREE.Vector3(...spread)}, middle: {value: new THREE.Vector3(...middle)}, shine: {value: 1}, tall: {value: 1080}};
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float seed; uniform float now, size, tall, shine; uniform vec3 drift, spread, middle; varying float vShine;
      void main() {
        vec3 place = mod(position + drift * now * (0.5 + seed) + vec3(sin(now * 0.3 + seed * 40.0), sin(now * 0.23 + seed * 70.0), 0.0) * 0.4 + spread * 0.5, spread) - spread * 0.5 + middle;
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        gl_Position = projectionMatrix * seen;
        float wide = size * (0.4 + seed * 1.2) * projectionMatrix[1][1] * tall * 0.5 / -seen.z;
        gl_PointSize = clamp(wide, 1.0, 40.0);
        vShine = shine * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(now * (0.6 + seed) + seed * 90.0), 2.0)) * min(wide, 1.0) * (1.0 - smoothstep(20.0, 60.0, wide) * 0.8);
      }`,
    fragmentShader: `uniform vec3 colour; varying float vShine;
      void main() { float soft = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(colour * vShine * soft * soft, 1.0); }`,
  }));
  points.frustumCulled = false;
  points.show = (now, shine = 1, tall = 1080) => Object.assign(uniforms.now, {value: now}) && (uniforms.shine.value = shine) !== null && (uniforms.tall.value = tall);

  return points;
}

// A turned body from [radius, height] places
export const buildTurned = (material, line, {around = 48, smooth = 60} = {}) =>
  new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(line.map(([wide, high]) => new THREE.Vector2(wide, high))).getPoints(smooth), around), material);

export const buildBent = (material, spotList, thick, {along = 60, around = 12} = {}) =>
  new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spotList.map((spot) => new THREE.Vector3(...spot))), along, thick, around), material);
