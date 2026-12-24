// The lands the town runs through: the light of each, the earth it treads, the sky and the water. What stands on the earth is in
// runtown-lands.js.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {clamp, mix, smooth} from "./song.js";

const {PI, sin, cos, exp, abs, floor, max, min} = Math;
export const HILL_X = -46;

// Each land: the sky, the one strong light, the second colour from the other side, the haze and the earth
export const LANDS = {
  hill: {top: 0x0a1436, low: 0x3b549c, sunWay: [-0.45, 0.55, 0.7], sun: 0xb4ccff, sunPower: 4.4, sky: 0x8098e0, floor: 0x6c5450, fill: 2.5, fog: 0x1c2a58, thick: 0.0042,
         earthA: 0x8c8a94, earthB: 0x55704a, stars: 1, disc: 0xdfe8ff, discSize: 1.4, cloud: 0.35, scenery: "hill"},
  wheat: {top: 0x081030, low: 0x445a8c, sunWay: [0.35, 0.42, 0.75], sun: 0xc0d4ff, sunPower: 3.1, sky: 0x7088c8, floor: 0x4a3a20, fill: 1.3, fog: 0x2a3a66, thick: 0.0032,
          earthA: 0x6a5430, earthB: 0x4c4426, stars: 1, disc: 0xfff1cf, discSize: 2.2, cloud: 0.25, scenery: "wheat"},
  lake: {top: 0x1a1648, low: 0x8a6a9c, sunWay: [-0.6, 0.35, 0.6], sun: 0xffd0c0, sunPower: 2.6, sky: 0x8a80c8, floor: 0x6a5260, fill: 1.5, fog: 0x5a4a78, thick: 0.0024,
         earthA: 0x8c7c84, earthB: 0x6e6478, stars: 0.6, disc: 0xffe8e0, discSize: 1.3, cloud: 0.45, scenery: "lake"},
  snow: {top: 0x16244c, low: 0x7a96c4, sunWay: [0.5, 0.45, 0.65], sun: 0xdcebff, sunPower: 2.8, sky: 0x9ab4e4, floor: 0x596684, fill: 1.4, fog: 0x56709c, thick: 0.0045,
         earthA: 0xc2cfe4, earthB: 0x97a8c8, stars: 0.3, disc: 0xf0f6ff, discSize: 1.1, cloud: 0.6, scenery: "snow"},
  city: {top: 0x0c0c2c, low: 0x93486a, sunWay: [-0.4, 0.4, 0.75], sun: 0xc4ccff, sunPower: 2.2, sky: 0x8070b8, floor: 0x6a3a28, fill: 1.5, fog: 0x4a2c56, thick: 0.0038,
         earthA: 0x4c4650, earthB: 0x343038, stars: 0.3, disc: 0xffd8c0, discSize: 1, cloud: 0.5, scenery: "city"},
  coast: {top: 0x32508c, low: 0xf0b0a0, sunWay: [0.75, 0.2, 0.55], sun: 0xffc4a0, sunPower: 3.2, sky: 0xa0b4e8, floor: 0x80584c, fill: 1.5, fog: 0xa08098, thick: 0.0022,
          earthA: 0x66703c, earthB: 0xb0946a, stars: 0, disc: 0xffe0b0, discSize: 1.6, cloud: 0.45, scenery: "coast"},
  sunrise: {top: 0x4a74b4, low: 0xffc49c, sunWay: [0.8, 0.3, 0.42], sun: 0xffc090, sunPower: 3.4, sky: 0xb4c8f0, floor: 0x8c6450, fill: 1.5, fog: 0xc89cA0, thick: 0.0016,
            earthA: 0x5c7a38, earthB: 0x86864a, stars: 0, disc: 0xfff0c0, discSize: 2.6, cloud: 0.5, scenery: "sunrise"},
};

// The last hill: flat terraces one above the other that look down on the bay. `rise` is how far above the sea level of the way
export const TERRACE = {step: 3.6, depth: 11.5, front: -20};
export const terraceAt = (z) => {
  const share = clamp((z - TERRACE.front) / TERRACE.depth, 0, 4.6);
  return (floor(share) + smooth(0.68, 1, share - floor(share))) * TERRACE.step;
};

// How high the earth stands. The way of the town is level; the hill it wakes on, the hill it ends on and the hills at the sides are not
export function buildGround(endX) {
  const state = {roll: 0, now: 0, sea: false, flat: false, home: false, gorge: null};      // over the dry lake everything is level
  const height = (x, z) => {
    // by the coast the land on one side drops under the sea
    const shore = -z + sin(x * 0.071) * 4.5 + sin(x * 0.19 + 2) * 2 + sin(x * 0.53) * 0.8;      // no coast is a straight line
    const side = state.flat ? 0 : state.sea && z < -22 ? -smooth(28, 40, shore) * 3
      : smooth(26, 70, abs(z)) * (4.5 + 3.5 * sin(x * 0.037 + z * 0.05) + 2 * sin(x * 0.11 - z * 0.09));
    const start = 9 * exp(-(((x - HILL_X) / 27) ** 2)) * (1 - 0.35 * smooth(10, 30, abs(z)));
    const end = state.home ? terraceAt(z) * exp(-(((x - endX) / 46) ** 4)) : 0;
    const wave = state.roll * (sin(x * 0.16 - state.now * 6 + z * 0.07) * 1.7 + sin(x * 0.071 + state.now * 3.1 - z * 0.13) * 0.9);
    // the cliffs of a gorge end at the height of the way, so the land beside it lies level with them
    const level = state.gorge ? smooth(0, 30, max(state.gorge[0] - x, x - state.gorge[1])) : 1;
    return ((state.home && z > -20 ? max(side * 0.3, 0) : side) + start + end + wave) * level;
  };
  return {height, state};
}

// Soft round specks, so the ground shows no squares
function buildNoiseTexture(random) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const context = canvas.getContext("2d");
  context.fillStyle = "#b4b4b4";
  context.fillRect(0, 0, 512, 512);
  for (let index = 0; index < 5200; index += 1) {
    const tone = 80 + ((random() * 175) | 0);
    const [x, y, wide] = [random() * 512, random() * 512, 2 + random() ** 4 * 34];
    for (const shiftX of [-512, 0, 512]) for (const shiftY of [-512, 0, 512]) {
      if (x + shiftX < -wide || x + shiftX > 512 + wide || y + shiftY < -wide || y + shiftY > 512 + wide) continue;
      const soft = context.createRadialGradient(x + shiftX, y + shiftY, 0, x + shiftX, y + shiftY, wide);
      soft.addColorStop(0, `rgba(${tone},${tone},${tone},0.5)`);
      soft.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
      context.fillStyle = soft;
      context.fillRect(x + shiftX - wide, y + shiftY - wide, wide * 2, wide * 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// The earth round the town, moved along with it. `gorge` [from, to] is cut out of it
export function buildEarth(ground, random, cobble) {
  const [across, deep, stepX, stepZ] = [260, 160, 1.6, 1.5];
  const geometry = new THREE.PlaneGeometry(across * stepX, deep * stepZ, across, deep).rotateX(-PI / 2);
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3));
  const noise = buildNoiseTexture(random);
  const gorge = {value: new THREE.Vector2(0, 0)};
  const bite = {value: 0};      // how far the near rim has broken back
  const material = new THREE.MeshStandardMaterial({vertexColors: true, map: noise, roughness: 0.95});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.gorge = gorge;
    shader.uniforms.bite = bite;
    shader.vertexShader = `varying float vAlongX, vAlongZ;\n${shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n vAlongX = position.x + modelMatrix[3][0]; vAlongZ = position.z;")}`;
    shader.fragmentShader = `uniform vec2 gorge; uniform float bite; varying float vAlongX, vAlongZ;\n${shader.fragmentShader.replace("#include <clipping_planes_fragment>",
      `float ragged = sin(vAlongZ * 0.31) * 3.0 + sin(vAlongZ * 1.13) * 1.2;
       float broken = bite * smoothstep(14.0, 8.0, abs(vAlongZ) + sin(vAlongZ * 2.3) * 2.0);
       if (vAlongX > gorge.x + ragged - broken &&vAlongX < gorge.y + ragged * 0.6) discard;
       #include <clipping_planes_fragment>`)}`;
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const home = geometry.attributes.position.array.slice();
  const colourA = new THREE.Color();
  const colourB = new THREE.Color();
  const colour = new THREE.Color();
  const rut = new THREE.Color();
  const show = (centreX, land, landName) => {
    const centre = Math.round(centreX / (stepX * 4)) * stepX * 4;
    mesh.position.x = centre;
    const place = geometry.attributes.position;
    const colourList = geometry.attributes.color;
    const isStreet = landName === "city";
    const hasRoad = landName === "hill" || landName === "wheat" || landName === "coast";
    material.map = isStreet ? cobble : noise;
    colourA.set(land.earthA);
    colourB.set(land.earthB);
    for (let index = 0; index < place.count; index += 1) {
      const x = home[index * 3] + centre;
      const z = home[index * 3 + 2];
      const height = ground.height(x, z);
      place.setY(index, height);
      const patch = clamp(0.5 + 0.5 * sin(x * 0.07 + sin(z * 0.09) * 2) * sin(z * 0.11 + sin(x * 0.05) * 2) + sin(x * 0.41 + z * 0.33) * 0.12);
      // the trodden way down the middle is its own colour
      const way = 1 - smooth(7, 13, abs(z + sin(x * 0.06) * 2));
      colour.copy(colourA).lerp(colourB, isStreet ? smooth(9, 18, abs(z)) : mix(patch, 0.15, way));
      if (isStreet) colour.multiplyScalar(2.6 - 0.7 * patch);
      if (hasRoad) {      // a road of pale earth with two deep ruts, on the town's own hill a paved one
        const off = z + sin(x * 0.045) * 1.6;
        const road = 1 - smooth(4.2, 6, abs(off) + sin(x * 0.9 + z) * 0.35);
        const wheel = 1 - smooth(0.2, 0.9, abs(abs(off) - 2.4));
        rut.set(landName === "hill" ? 0x97909c : 0x9a7e58).multiplyScalar(1 - wheel * 0.45 - patch * 0.18);
        colour.lerp(rut, road);
      }
      if (ground.state.home && height > 0.4 && abs((z - TERRACE.front) % TERRACE.depth - 2.6) < 1.7) colour.set(0xa89a86).multiplyScalar(0.8 + patch * 0.3);      // the streets of the terraces
      colourList.setXYZ(index, colour.r, colour.g, colour.b);
    }
    geometry.attributes.uv.array.forEach((_, index) => {
      geometry.attributes.uv.array[index] = (index % 2 ? -home[(index >> 1) * 3 + 2] : home[(index >> 1) * 3] + centre) / (isStreet ? 8 : 23);
    });
    geometry.attributes.uv.needsUpdate = place.needsUpdate = colourList.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  return {mesh, show, gorge, bite};
}

export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, low: {value: new THREE.Color()}, disc: {value: new THREE.Color()}, discSize: {value: 1},
                    sunWay: {value: new THREE.Vector3(0, 1, 0)}, stars: {value: 1}, cloud: {value: 0.3}, now: {value: 0}, flare: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `uniform vec3 top, low, disc, sunWay; uniform float discSize, stars, cloud, now, flare; varying vec3 vWay;
      float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float sum = 0.0, much = 0.5; for (int i = 0; i < 4; i++) { sum += grain(p) * much; p = p * 2.07 + 1.3; much *= 0.5; } return sum; }
      void main() {
        vec3 way = normalize(vWay);
        float up = max(way.y, 0.0);
        vec3 colour = mix(low, top, smoothstep(0.0, 0.42, up));
        float s = max(dot(way, sunWay), 0.0);
        vec2 q = way.xz / (up + 0.18) * 1.6 + vec2(now * 0.012, 0.0);
        float thick = smoothstep(0.42, 0.78, fbm(q + fbm(q * 1.9) * 0.7)) * smoothstep(0.0, 0.09, up) * cloud * 1.5;
        colour += disc * (pow(s, 12.0) * 0.14 + pow(s, 90.0) * 0.25) * (1.0 + flare);
        // the moon, or the sun, with a face of soft patches
        float edge = 1.0 - 0.00016 * discSize * discSize;
        float inside = smoothstep(edge, edge + 0.00003, s);
        float patches = 0.82 + 0.18 * grain(way.xy * 170.0 / discSize);
        colour = mix(colour, disc * 1.25 * patches, inside);
        // stars: small round points, each somewhere of its own inside its cell
        vec2 cell = vec2(atan(way.z, way.x) * 90.0, way.y * 95.0);
        vec2 id = floor(cell);
        vec2 off = fract(cell) - 0.25 - 0.5 * vec2(chance(id + 3.1), chance(id + 7.7));
        colour += stars * step(0.93, chance(id)) * smoothstep(0.13, 0.02, length(off)) * step(0.04, way.y) * (0.4 + chance(id + 1.3) * 0.7) * (1.0 - thick);
        vec3 lit = mix(low * 0.75, disc, 0.18 + pow(s, 6.0) * 0.6);
        colour = mix(colour, lit, clamp(thick, 0.0, 0.85));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), material);
  mesh.frustumCulled = false;
  return {mesh, uniforms};
}

// The dry lake's thin sheet of water: the town stands on its own mirror image, and each step breaks it in rings
export function buildMirror(size) {
  const uniforms = {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, now: {value: 0}, tint: {value: new THREE.Color()}};
  const mirror = new Reflector(new THREE.PlaneGeometry(500, 260), {textureWidth: size.x >> 1, textureHeight: size.y >> 1, shader: {
    name: "runtownMirror",
    uniforms,
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vSeen; varying vec3 vAt;
      void main() { vSeen = textureMatrix * vec4(position, 1.0); vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float now; uniform vec3 color, tint; varying vec4 vSeen; varying vec3 vAt;
      float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float wave = sin(vAt.z * 2.6 + grain(vAt.xz * 0.3) * 6.0 - now * 2.0) * 0.004 / (1.0 + length(vAt - cameraPosition) * 0.02);
        vec3 seen = texture2D(tDiffuse, vSeen.xy / vSeen.w + vec2(wave, wave * 2.0)).rgb;
        // dry crust stands out of the water in patches, broken into plates
        float crust = smoothstep(0.6, 0.68, grain(vAt.xz * 0.09) * 0.7 + grain(vAt.xz * 0.5) * 0.3);
        float crack = smoothstep(0.0, 0.07, abs(grain(vAt.xz * 0.8 + 4.0) - 0.5));
        gl_FragColor = vec4(mix(seen * 0.82 + tint * 0.05, tint * (0.35 + 0.2 * grain(vAt.xz * 0.7)) * (0.5 + 0.5 * crack), crust * 0.85), 1.0);
      }`,
  }});
  mirror.rotateX(-PI / 2);
  mirror.visible = false;
  return mirror;
}

// The sea beside the coast
export function buildWater() {
  const uniforms = {now: {value: 0}, low: {value: new THREE.Color()}, top: {value: new THREE.Color()}, disc: {value: new THREE.Color()}, sunWay: {value: new THREE.Vector3()}};
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vAt; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vAt = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform float now; uniform vec3 low, top, disc, sunWay; varying vec3 vAt;
      void main() {
        vec3 see = normalize(vAt - cameraPosition);
        float far_ = length(vAt - cameraPosition);
        float calm = 1.0 / (1.0 + far_ * 0.012);
        vec2 p = vAt.xz;
        vec2 slope = vec2(sin(p.x * 0.7 + p.y * 0.31 + now * 1.7) + sin(p.x * 1.9 - p.y * 1.3 - now * 2.3) * 0.6 + sin(p.x * 0.23 + p.y * 0.61 + now) * 0.8,
                          cos(p.y * 0.9 + p.x * 0.23 + now * 1.3) + sin(p.y * 2.3 + p.x * 1.1 + now * 2.9) * 0.6 + cos(p.y * 0.31 - p.x * 0.17 - now * 0.7) * 0.8) * 0.1 * calm;
        // broken up, so the swell does not stand in straight bars
        slope *= 0.55 + 0.9 * abs(sin(p.x * 0.113 + sin(p.y * 0.171) * 3.0) * sin(p.y * 0.097 + sin(p.x * 0.083) * 3.0));
        slope += vec2(sin(p.x * 3.1 + p.y * 2.3 + now * 3.0), sin(p.y * 3.7 - p.x * 1.7 - now * 2.6)) * 0.05 * calm;
        vec3 normal = normalize(vec3(slope.x, 1.0, slope.y));
        vec3 back = reflect(see, normal);
        vec3 colour = mix(low * 0.8, top, clamp(back.y * 2.6, 0.0, 1.0)) * 0.62 + vec3(0.02, 0.09, 0.14);
        float s = max(dot(back, sunWay), 0.0);
        colour += disc * (pow(s, 220.0) * 2.2 + pow(s, 24.0) * 0.3);
        gl_FragColor = vec4(mix(colour, low, smoothstep(220.0, 480.0, far_)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 420).rotateX(-PI / 2), material);
  mesh.visible = false;
  return {mesh, uniforms};
}
