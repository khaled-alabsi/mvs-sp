// The eruption, an underwater volcano: a white-yellow core torn into tongues and sheets of lava, wrapped in rolling clouds of steam and ash
// that glow from inside and open like a mushroom. The clouds are a volume the view looks through, so they have no surface and no hard edge.
// Round it: broken plates of the floor, rocks that fly past the lens, curved streams of embers and bubbles, rings of shock and lightning.
import * as THREE from "three";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {fbm, noise} from "./abyss-common.js";
import {clamp, smooth} from "./song.js";

const DRAWS = 4868;          // numbers the accepted version took from `random` here (240*6 + 46*8 + 300*6 + 420*3); the picks made later depend on it
const SOLID = 1;             // the layer whose meshes hide the clouds behind them

// A repeatable chance from two numbers, for what needs no draw from `random`
const chance = (one, two = 0) => {
  const value = Math.sin(one * 127.1 + two * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

function lumps(seed, detail, much) {
  const shape = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute("normal").deleteAttribute("uv"), 1e-4);
  const spots = shape.attributes.position;
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const far = 1 + (fbm(x * 2 + seed, y * 2, z * 2) - 0.5) * much - Math.abs(noise(x * 5, y * 5 + seed, z * 5) - 0.5) * much * 0.35;
    spots.setXYZ(index, x * far, y * far, z * far);
  }
  shape.computeVertexNormals();
  return shape;
}

// Four channels of noise in a box that repeats without a seam
function buildNoiseBox(size = 64) {
  const data = new Uint8Array(size ** 3 * 4);
  const soft = (v) => v * v * (3 - 2 * v);
  for (let channel = 0; channel < 4; channel += 1) {
    const layers = [[4, 0.58], [8, 0.28], [16, 0.14]].map(([cells, much], number) => ({cells, much, value: Float32Array.from({length: cells ** 3}, (_, at) => chance(at + 1, channel * 7 + number + 0.5))}));
    const field = new Float32Array(size ** 3);
    let [low, high] = [1, 0];
    for (let index = 0; index < field.length; index += 1) {
      const spot = [index % size, Math.floor(index / size) % size, Math.floor(index / size / size)];
      for (const {cells, much, value} of layers) {
        const at = spot.map((v) => v / size * cells);
        const cell = at.map(Math.floor);
        const part = at.map((v, axis) => soft(v - cell[axis]));
        let sum = 0;
        for (let corner = 0; corner < 8; corner += 1) {
          const [x, y, z] = [0, 1, 2].map((axis) => (cell[axis] + ((corner >> axis) & 1)) % cells);
          sum += value[x + y * cells + z * cells * cells] * [0, 1, 2].reduce((weight, axis) => weight * (((corner >> axis) & 1) ? part[axis] : 1 - part[axis]), 1);
        }
        field[index] += sum * much;
      }
      low = Math.min(low, field[index]);
      high = Math.max(high, field[index]);
    }
    for (let index = 0; index < field.length; index += 1) data[index * 4 + channel] = Math.round((field[index] - low) / (high - low) * 255);
  }
  const box = new THREE.Data3DTexture(data, size, size, size);
  box.wrapS = box.wrapT = box.wrapR = THREE.RepeatWrapping;
  box.magFilter = box.minFilter = THREE.LinearFilter;
  box.needsUpdate = true;
  return box;
}

const CLOUD_FRAGMENT = `precision highp sampler3D;
  uniform sampler3D box; uniform sampler2D depthMap;
  uniform vec2 size; uniform float near, far, now, base, head, wide, heat, thick, reach, surface;
  uniform vec3 forward, murk, hero; uniform vec4 flash[3];
  varying vec3 vWorld;

  // What stands at a place: x the cloud's thickness, y the fire of the core and of the sheets of lava, z how much of the fire's light reaches it
  vec3 stuff(vec3 p, out vec4 big) {
    float h = p.y - base, tall = head - base, r = length(p.xz), turn = atan(p.z, p.x);
    big = texture(box, vec3(p.x, p.y - now * 11.0, p.z) * 0.0165);
    float tube = wide * 0.82, ringAt = wide * 0.92, capY = head - tube * 0.75;
    vec2 cap = vec2(r - ringAt, (p.y - capY) * 1.2);
    float stemWide = wide * (0.55 + 0.4 * big.b) + wide * 1.6 * exp(-h / (6.0 + tall * 0.12));
    // Each part is below 0 outside itself, so the noise makes no cloud there
    float stem = min(1.0 - r / stemWide, (tall - tube * 0.3 - h) / (tube * 0.7));
    float crown = 1.0 - length(cap) / tube;
    float ground = min(1.0 - r / (wide * 2.5), (6.0 + big.g * 14.0 - h) / 8.0);
    float shape = max(max(stem, crown), ground);
    float cloud = 0.0;
    if (shape > -0.5) {
      // The head rolls outward and under, the stem boils upward
      vec3 q;
      if (crown > stem) {
        float a = now * 1.7; mat2 roll = mat2(cos(a), sin(a), -sin(a), cos(a));
        vec2 rolled = roll * cap;
        q = vec3(rolled.x, rolled.y, turn * ringAt);
      } else q = vec3(p.x, p.y - now * 19.0, p.z);
      vec4 mid = texture(box, q * 0.047 + big.rgb * 0.35);
      float small = texture(box, q * 0.13 + mid.rgb * 0.3).a;
      cloud = clamp((shape + 0.1 + (big.r - 0.52) * 0.6 + (mid.g - 0.5) * 1.1 + (small - 0.5) * 0.55) * 4.5, 0.0, 1.0);
      // Gaps in the clouds round the stem, where the fire shows between them
      if (crown <= stem) cloud *= 1.0 - smoothstep(0.52, 0.36, mid.r) * 0.85 * smoothstep(4.0, 16.0, h);
    }
    float fire = 0.0;
    float top = tall + 7.0;                                                // it shoots out over the cloud's head
    float coreWide = wide * 0.3 * (1.0 + 1.3 * exp(-h / 9.0)) * (0.75 + 0.5 * big.g);
    if (r < wide * 1.6 && h < top + 9.0) {
      vec4 flame = texture(box, vec3(p.x * 0.075, p.y * 0.028 - now * 1.7, p.z * 0.075));
      vec4 rag = texture(box, vec3(p.x * 0.17, p.y * 0.075 - now * 4.1, p.z * 0.17) + flame.rgb * 0.25);
      // Tongues: the core's edge is torn, and its upper end breaks into pieces instead of closing
      float body = 1.0 - r / coreWide + (flame.r - 0.5) * 2.0 + (rag.g - 0.5) * 1.3;
      float end = 1.0 - smoothstep(top - 6.0, top + 5.0, h + (flame.b - 0.5) * 22.0 + (rag.r - 0.5) * 10.0);
      fire = clamp(body, 0.0, 1.0) * end;
      // Sheets thrown out of the head that fall back like the petals of a flower
      float out_ = max(r - coreWide * 0.6, 0.0);
      float petalY = head + 4.0 - out_ * out_ / (wide * 0.55) + (flame.g - 0.5) * 5.0;
      float petal = pow(abs(cos(turn * 3.5 + flame.a * 4.0 + now * 0.7)), 3.0) * smoothstep(wide * 1.45, wide * 0.7, r) * smoothstep(coreWide * 0.8, coreWide * 2.0, r);
      fire = max(fire, petal * (1.0 - smoothstep(0.6, 2.4, abs(p.y - petalY))) * smoothstep(0.36, 0.62, rag.b) * 0.8);
      // Ragged sheets along the flanks
      float sheet = pow(1.0 - abs(rag.a - 0.5) * 2.0, 10.0) * smoothstep(coreWide * 2.6, coreWide * 1.3, r) * smoothstep(coreWide * 0.7, coreWide, r);
      fire = max(fire, sheet * smoothstep(0.42, 0.7, flame.a) * (1.0 - smoothstep(top - 6.0, top, h)) * 0.75);
    }
    float inside = exp(-max(r - coreWide, 0.0) / (wide * 0.65)) * (1.0 - smoothstep(tall - 2.0, tall + 12.0, h));
    float ring = exp(-dot(cap, cap) / (tube * tube * 0.9));
    cloud *= 1.0 - clamp(fire * 1.5, 0.0, 0.85);                          // the clouds give way where the fire breaks through
    return vec3(cloud, fire, max(inside, ring * 0.85) * (0.75 + 0.25 * exp(-h / 45.0)));
  }

  void main() {
    vec3 way = normalize(vWorld - cameraPosition);
    vec2 flatEye = cameraPosition.xz, flatWay = way.xz;
    float a = max(dot(flatWay, flatWay), 1e-6), b = dot(flatEye, flatWay), c = dot(flatEye, flatEye) - reach * reach;
    float root = b * b - a * c;
    if (root <= 0.0) discard;
    float enter = max((-b - sqrt(root)) / a, 0.0), leave = (-b + sqrt(root)) / a;
    float low = (base - 1.0 - cameraPosition.y) / way.y, high = (head + 14.0 - cameraPosition.y) / way.y;
    enter = max(enter, min(low, high)); leave = min(leave, max(low, high));
    float depth = texture2D(depthMap, gl_FragCoord.xy / size).x;
    if (depth < 1.0) leave = min(leave, (2.0 * near * far / (far + near - (depth * 2.0 - 1.0) * (far - near))) / dot(way, forward));
    if (leave <= enter) discard;

    const int STEPS = 96;
    float step_ = (leave - enter) / float(STEPS);
    float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 sum = vec3(0.0); float cover = 0.0, seenAt = 0.0;
    vec3 toHero = hero - cameraPosition; float heroLong = dot(toHero, toHero);
    for (int number = 0; number < STEPS; number += 1) {
      float t = enter + (float(number) + jitter) * step_;
      vec3 p = cameraPosition + way * t;
      // Nothing thick stands between the view and him
      float share = clamp(dot(p - cameraPosition, toHero) / heroLong, 0.0, 0.93);
      // Thinned and not emptied, or it shows as a round hole in the cloud
      float clear = (0.22 + 0.78 * smoothstep(0.6 + share, 5.5 + share * 3.0, length(p - cameraPosition - toHero * share))) * smoothstep(1.5, 9.0, t);
      if (clear <= 0.01) continue;
      vec4 big;
      vec3 here = stuff(p, big);
      here.x *= clear; here.y *= clear;
      if (here.x < 0.004 && here.y < 0.004) continue;
      float h = p.y - base;
      // Fire: white-yellow where it is whole, orange and red where it is torn
      vec3 flame = mix(vec3(0.6, 0.035, 0.008), vec3(1.7, 0.45, 0.025), smoothstep(0.1, 0.65, here.y));
      flame = mix(flame, vec3(2.8, 2.0, 0.65), smoothstep(0.68, 1.0, here.y) * (0.7 + 0.3 * exp(-h / 40.0)));
      float burn = (1.0 - exp(-here.y * step_ * 0.55)) * heat;
      sum += (1.0 - cover) * flame * burn;
      cover += (1.0 - cover) * burn * 0.8;
      if (here.x >= 0.004) {
        // Ash is dark, steam pale; lit orange from inside, turquoise from above, violet from the water round it
        float steam = smoothstep(0.42, 0.72, big.a);
        vec4 above; vec3 over = stuff(p + vec3(0.0, 3.5, 0.0), above);
        float open = clamp(here.x - over.x + 0.12, 0.0, 1.0);
        vec3 colour = mix(vec3(0.006, 0.004, 0.01), vec3(0.04, 0.045, 0.08), steam);
        colour += vec3(0.008, 0.005, 0.035) + mix(vec3(0.1, 0.07, 0.4), vec3(0.08, 0.5, 0.45), surface) * open * open * open * (0.3 + 0.7 * steam) * (0.7 + surface * 0.6);
        float pocket = smoothstep(0.3, 0.78, texture(box, vec3(p.x, p.y - now * 15.0, p.z) * 0.032).b);
        // The ash stays dark and glows in patches, where the fire inside comes near its skin
        colour += mix(vec3(0.5, 0.07, 0.02), vec3(2.4, 0.8, 0.07), here.z) * here.z * (0.03 + pocket * pocket * pocket * 2.3) * (1.0 - steam * 0.3) * (1.0 - open * 0.6) * heat;
        for (int strike = 0; strike < 3; strike += 1) {
          vec3 off = p - flash[strike].xyz;
          colour += vec3(0.25, 0.45, 1.8) * flash[strike].w * exp(-dot(off, off) / 80.0);
        }
        float taken = 1.0 - exp(-here.x * step_ * 0.42);
        sum += (1.0 - cover) * colour * taken;
        cover += (1.0 - cover) * taken;
      }
      if (seenAt == 0.0 && cover > 0.25) seenAt = t;
      if (cover > 0.97) break;
    }
    if (seenAt == 0.0) seenAt = leave;
    float veil = (1.0 - exp(-pow(seenAt * thick, 2.0))) * 0.35;
    sum = mix(sum, murk * cover, veil);
    gl_FragColor = vec4(sum, cover);
  }`;

export function buildEruption(random, floor, size) {
  const drawn = Array.from({length: DRAWS}, random);
  let used = 0;
  const next = () => drawn[used++ % DRAWS];
  const group = new THREE.Group();
  const solid = new THREE.Group();
  group.add(solid);

  // The clouds and the fire in them
  const depthMap = new THREE.DepthTexture(size.x, size.y);
  const depthTarget = new THREE.WebGLRenderTarget(size.x, size.y, {depthTexture: depthMap});
  const depthOnly = new THREE.MeshBasicMaterial({colorWrite: false, side: THREE.DoubleSide});
  const uniforms = {box: {value: buildNoiseBox()}, depthMap: {value: depthMap}, size: {value: size.clone()}, near: {value: 0.1}, far: {value: 900}, forward: {value: new THREE.Vector3()},
                    now: {value: 0}, base: {value: floor}, head: {value: floor}, wide: {value: 10}, heat: {value: 1}, thick: {value: 0.004}, reach: {value: 30}, surface: {value: 0},
                    murk: {value: new THREE.Color()}, hero: {value: new THREE.Vector3()}, flash: {value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]}};
  const cloud = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, false), new THREE.ShaderMaterial({uniforms, side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec3 vWorld; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: CLOUD_FRAGMENT}));
  cloud.frustumCulled = false;
  cloud.renderOrder = -5;
  group.add(cloud);

  // The floor's plates, broken and thrown up round the throat
  const slabStone = new THREE.MeshStandardMaterial({color: 0x3a2c30, roughness: 0.85, flatShading: true, emissive: 0x3a0c02});
  const slabs = Array.from({length: 46}, (_, number) => {
    const round = number / 46 * 6.28 + next() * 0.3;
    const far = 13 + next() * 24;
    const mesh = new THREE.Mesh(lumps(number, 3, 0.7), slabStone);
    mesh.scale.set(3 + next() * 5, 0.7 + next() * 1.1, 2.5 + next() * 4);
    solid.add(mesh);
    return {mesh, round, far, lift: 3 + next() * 14 * (1 - far / 45), tilt: 0.5 + next() * 0.9, late: next() * 0.35};
  });

  // Round, cracked rocks: dark above, glowing on the side that faces the fire below
  const rockMaterial = new THREE.ShaderMaterial({uniforms: {thick: uniforms.thick, murk: uniforms.murk, box: uniforms.box, heat: uniforms.heat},
    vertexShader: `varying vec3 vLocal, vN, vSeen, vFire; void main() { mat4 place = modelMatrix * instanceMatrix; vec3 middle = place[3].xyz;
      vLocal = position + vec3(instanceMatrix[0].x, instanceMatrix[1].y, instanceMatrix[2].z) * 3.0; vFire = vec3(-middle.x, -14.0, -middle.z);
      vN = normalize(mat3(place) * normal); vec4 seen = viewMatrix * place * vec4(position, 1.0); vSeen = seen.xyz; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D box; uniform float thick, heat; uniform vec3 murk; varying vec3 vLocal, vN, vSeen, vFire;
      void main() {
        vec4 grain = texture(box, vLocal * 0.19);
        float crack = pow(1.0 - abs(texture(box, vLocal * 0.33 + grain.rgb * 0.12).a - 0.5) * 2.0, 12.0);
        vec3 n = normalize(vN);
        float lit = smoothstep(0.25, 0.95, dot(n, normalize(vFire)));          // one bright side, towards the fire
        vec3 colour = vec3(0.028, 0.018, 0.028) * (0.35 + grain.g * 1.5) + vec3(0.03, 0.08, 0.2) * max(n.y, 0.0);
        colour += vec3(1.3, 0.34, 0.03) * lit * (0.2 + grain.r * 0.8) * heat + vec3(1.7, 0.55, 0.05) * crack * heat * 0.7;
        gl_FragColor = vec4(mix(murk, colour, exp(-pow(length(vSeen) * thick, 2.0))), 1.0);
      }`});
  const FLYING = 150;
  const flying = new THREE.InstancedMesh(lumps(9, 4, 0.55), rockMaterial, FLYING);
  const embers = new THREE.InstancedMesh(lumps(4, 3, 0.45), rockMaterial, FLYING);
  flying.frustumCulled = embers.frustumCulled = false;
  const flyList = Array.from({length: FLYING * 2}, () => ({x: (next() - 0.5) * 34, z: (next() - 0.5) * 34, at: next() * 44, speed: 17 + next() * 30, size: 0.08 + next() ** 3 * 0.8, spin: (next() - 0.5) * 8}));
  solid.add(flying, embers);

  // Curved streams of embers and of bubbles that climb round him, each a head and a soft tail
  const STREAMS = 90;
  const TAIL = 70;
  const count = STREAMS * TAIL;
  const seedList = new Float32Array(count * 4);
  const tailList = new Float32Array(count * 2);
  for (let index = 0; index < count; index += 1) {
    const stream = Math.floor(index / TAIL);
    seedList.set([chance(stream, 1), chance(stream, 2), chance(stream, 3), chance(stream, 4)], index * 4);
    tailList.set([(index % TAIL) / TAIL, stream % 2], index * 2);
  }
  const streamShape = new THREE.BufferGeometry();
  streamShape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  streamShape.setAttribute("aSeed", new THREE.BufferAttribute(seedList, 4));
  streamShape.setAttribute("aTail", new THREE.BufferAttribute(tailList, 2));
  const streamUniforms = {now: uniforms.now, shine: {value: 0}, middle: {value: new THREE.Vector3()}, high: {value: size.y}};
  const streams = new THREE.Points(streamShape, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: streamUniforms,
    vertexShader: `attribute vec4 aSeed; attribute vec2 aTail; uniform float now, shine, high; uniform vec3 middle; varying float vShine, vBubble;
      void main() {
        float u = fract(aSeed.x + now * (0.34 + aSeed.y * 0.3)) - aTail.x * 0.14;
        float turn = aSeed.z * 6.283 + (u * (3.0 + aSeed.w * 3.0)) * (aSeed.y > 0.5 ? 1.0 : -1.0) + sin(u * 11.0 + aSeed.x * 20.0) * 0.3;
        float out_ = 5.5 + aSeed.w * 15.0 + u * u * 13.0;
        vec3 p = vec3(middle.x + cos(turn) * out_, middle.y - 30.0 + u * 52.0, middle.z + sin(turn) * out_);
        vBubble = aTail.y;
        float fade = 1.0 - aTail.x;
        // A wake of bubbles scatters and differs in size; an ember draws one soft line that thins out
        vec3 odd = fract(sin(vec3(aTail.x * 731.0, aTail.x * 419.0, aTail.x * 977.0) + aSeed.xyz * 57.0) * 43758.5453);
        p += (odd - 0.5) * vBubble * (0.35 + aTail.x * 1.8);
        float bulk = mix(0.5 * (0.4 + 0.6 * fade), 0.08 + odd.x * odd.x * odd.x * 0.6, vBubble);
        float shown = mix(fade * fade * 0.3, fade * step(0.62, odd.y), vBubble);
        vec4 seen = viewMatrix * vec4(p, 1.0);
        vShine = shine * shown * smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.8, u) * smoothstep(5.0, 12.0, -seen.z);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = min(projectionMatrix[1][1] * high * 0.5 * bulk / max(-seen.z, 1.0), 30.0);
      }`,
    fragmentShader: `varying float vShine, vBubble;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float soft = 1.0 - d * d;
        vec3 colour = vBubble > 0.5 ? vec3(0.45, 0.85, 1.0) * (soft * 0.35 + smoothstep(0.45, 0.8, d) * soft * 1.6) : vec3(2.2, 0.72, 0.1) * soft * soft;
        gl_FragColor = vec4(colour * vShine, 1.0);
      }`}));
  streams.frustumCulled = false;
  group.add(streams);

  // His own trail of bubbles, and the bright point of his lamp seen from far off
  const TRAIL = 110;
  const trailSpots = new Float32Array(TRAIL * 3);
  const trailSize = new Float32Array(TRAIL);
  const trailShape = new THREE.BufferGeometry();
  trailShape.setAttribute("position", new THREE.BufferAttribute(trailSpots, 3));
  trailShape.setAttribute("aSize", new THREE.BufferAttribute(trailSize, 1));
  const trail = new THREE.Points(trailShape, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {high: streamUniforms.high},
    vertexShader: "attribute float aSize; uniform float high; void main() { vec4 seen = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen; gl_PointSize = min(projectionMatrix[1][1] * high * 0.5 * aSize / max(-seen.z, 1.0), 34.0); }",
    fragmentShader: `void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
      float glint = 1.0 - smoothstep(0.0, 0.35, length(gl_PointCoord - vec2(0.36, 0.34)));
      gl_FragColor = vec4(vec3(0.55, 0.85, 1.0) * (smoothstep(0.55, 0.82, d) * (1.0 - smoothstep(0.85, 1.0, d)) * 0.6 + glint * 0.6 + 0.04), 1.0); }`}));
  trail.frustumCulled = false;
  group.add(trail);
  const lampMaterial = new THREE.ShaderMaterial({transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: {shine: {value: 0}, wide: {value: 1}},
    vertexShader: "uniform float wide; varying vec2 vAt; void main() { vAt = position.xy * 2.0; vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); seen.xy += position.xy * wide; gl_Position = projectionMatrix * seen; }",
    fragmentShader: "uniform float shine; varying vec2 vAt; void main() { float d = length(vAt); gl_FragColor = vec4((vec3(1.0, 0.95, 0.8) * exp(-d * d * 26.0) * 2.6 + vec3(0.5, 0.75, 1.0) * exp(-d * d * 4.0) * 0.3) * shine, 1.0); }"});
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lampMaterial);
  lamp.frustumCulled = false;
  group.add(lamp);

  // Shock waves: a thin shell that races out through the water, and a bright ring across it, over the floor for the ones born there
  const waves = Array.from({length: 3}, () => {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {shine: {value: 0}},
      vertexShader: "varying vec3 vN, vSeen; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * seen; }",
      fragmentShader: "uniform float shine; varying vec3 vN, vSeen; void main() { float side = clamp(1.0 - abs(dot(normalize(vN), normalize(-vSeen))), 0.0, 1.0); float edge = pow(side, 3.0) * (1.0 - smoothstep(0.55, 1.0, side)) * 1.6; gl_FragColor = vec4(vec3(0.6, 0.85, 1.0) * edge * shine * smoothstep(2.0, 10.0, length(vSeen)), 1.0); }"}));
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {shine: {value: 0}},
      vertexShader: "varying vec2 vAt; varying vec3 vSeen; varying float vSteep; void main() { vAt = position.xz; vec4 world = modelMatrix * vec4(position, 1.0); vSteep = abs(normalize(cameraPosition - world.xyz).y); vec4 seen = viewMatrix * world; vSeen = seen.xyz; gl_Position = projectionMatrix * seen; }",
      fragmentShader: `uniform float shine; varying vec2 vAt; varying vec3 vSeen; varying float vSteep;
        void main() { float d = length(vAt); if (d > 1.0) discard;
          // Seen edge on it would be a hard white line, so it fades there
          float band = (exp(-pow((d - 0.89) / 0.05, 2.0)) * 1.2 + smoothstep(0.5, 0.9, d) * smoothstep(1.0, 0.9, d) * 0.3) * smoothstep(0.04, 0.3, vSteep);
          float ripple = 0.85 + 0.15 * sin(atan(vAt.y, vAt.x) * 23.0 + d * 40.0);
          gl_FragColor = vec4(vec3(0.85, 0.95, 0.9) * band * ripple * shine * 0.75 * smoothstep(3.0, 14.0, length(vSeen)), 1.0); }`}));
    shell.frustumCulled = ring.frustumCulled = false;
    group.add(shell, ring);
    return {shell, ring};
  });

  // Blue-white lightning in the ash
  const BOLTS = 3;
  const KNOTS = 14;
  const boltSpots = new Float32Array(BOLTS * KNOTS * 2 * 3);
  const boltSides = new Float32Array(BOLTS * KNOTS * 2);
  const boltIndex = [];
  for (let bolt = 0; bolt < BOLTS; bolt += 1) {
    for (let knot = 0; knot < KNOTS; knot += 1) {
      const at = (bolt * KNOTS + knot) * 2;
      boltSides.set([-1, 1], at);
      if (knot < KNOTS - 1) boltIndex.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
    }
  }
  const boltShape = new THREE.BufferGeometry();
  boltShape.setAttribute("position", new THREE.BufferAttribute(boltSpots, 3));
  boltShape.setAttribute("aSide", new THREE.BufferAttribute(boltSides, 1));
  boltShape.setIndex(boltIndex);
  const bolts = new THREE.Mesh(boltShape, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "attribute float aSide; varying float vSide, vFar; void main() { vSide = aSide; vec4 seen = modelViewMatrix * vec4(position, 1.0); vFar = -seen.z; gl_Position = projectionMatrix * seen; }",
    // One right before the lens would be a sharp bright line across the picture
    fragmentShader: "varying float vSide, vFar; void main() { float d = abs(vSide); gl_FragColor = vec4((vec3(0.75, 0.88, 1.0) * exp(-d * d * 22.0) * 2.6 + vec3(0.2, 0.3, 1.0) * (1.0 - d) * 0.6) * smoothstep(14.0, 28.0, vFar), 1.0); }"}));
  bolts.frustumCulled = false;
  group.add(bolts);

  const stand = new THREE.Object3D();
  const along = new THREE.Vector3();
  const off = new THREE.Vector3();
  const hides = (spot, size_, eye, keep) => {
    along.copy(keep).sub(eye);
    const share = clamp(off.copy(spot).sub(eye).dot(along) / along.lengthSq(), 0, 1.02);
    return off.copy(eye).addScaledVector(along, share).distanceTo(spot) < size_ + 1.2 + share * 1.8;
  };

  // The strikes of a moment: each slot of a seventh of a second may hold one in the head of the cloud
  const strike = (t, eye, head, wide) => {
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let bolt = 0; bolt < BOLTS; bolt += 1) {
      const long = 0.21 + bolt * 0.05;
      const slot = Math.floor((t + bolt * 0.11) / long);
      const age = (t + bolt * 0.11) / long - slot;
      const shine = chance(slot, bolt + 9) < 0.55 ? (1 - age) * (age > 0.3 && age < 0.45 ? 0.3 : 1) : 0;
      const turn = chance(slot, bolt + 1) * 6.283;
      const one = new THREE.Vector3(Math.cos(turn) * wide * 0.5, head - 4 - chance(slot, bolt + 2) * wide, Math.sin(turn) * wide * 0.5);
      const two = new THREE.Vector3(Math.cos(turn + chance(slot, bolt + 3) - 0.5) * wide * 1.35, one.y - 6 - chance(slot, bolt + 4) * 14, Math.sin(turn + chance(slot, bolt + 3) - 0.5) * wide * 1.35);
      uniforms.flash.value[bolt].set((one.x + two.x) / 2, (one.y + two.y) / 2, (one.z + two.z) / 2, shine);
      const knot = (number) => {
        const v = number / (KNOTS - 1);
        const spread = Math.sin(v * Math.PI) * 4.5;
        return one.clone().lerp(two, v).add(new THREE.Vector3((chance(slot + number, bolt + 5) - 0.5) * spread, (chance(slot + number, bolt + 6) - 0.5) * spread, (chance(slot + number, bolt + 7) - 0.5) * spread));
      };
      const points = Array.from({length: KNOTS}, (_, number) => knot(number));
      points.forEach((point, number) => {
        a.copy(points[Math.min(number + 1, KNOTS - 1)]).sub(points[Math.max(number - 1, 0)]);
        b.copy(eye).sub(point);
        c.crossVectors(a, b).normalize().multiplyScalar(shine > 0.04 ? (0.3 + shine * 0.55) * (1 - number / KNOTS * 0.6) : 0);
        const at = (bolt * KNOTS + number) * 6;
        boltSpots.set([point.x - c.x, point.y - c.y, point.z - c.z, point.x + c.x, point.y + c.y, point.z + c.z], at);
      });
    }
    boltShape.attributes.position.needsUpdate = true;
  };

  return {group, solid,
    // Draws the depth of what is solid, so the clouds stand behind rocks, walls and the diver; `camera` has the lens of the picture
    readDepth(renderer, scene, camera) {
      camera.getWorldDirection(uniforms.forward.value);
      uniforms.near.value = camera.near;
      uniforms.far.value = camera.far;
      const before = renderer.getRenderTarget();
      scene.overrideMaterial = depthOnly;
      camera.layers.set(SOLID);
      renderer.setRenderTarget(depthTarget);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
      camera.layers.set(0);
      scene.overrideMaterial = null;
    },
    // Marks the solid meshes under `root` as ones that hide the clouds
    hidesClouds(root) {
      root.traverse((one) => { if (one.isMesh && !one.material.transparent && one.material.depthWrite && one.material.side !== THREE.BackSide) one.layers.enable(SOLID); });
    },
    // `from`: when it breaks open; `head`: the height of the column's head; `wide`: its width; `blasts`: [{t, y}] of the shock waves;
    // `hero`: the diver's middle; `trailAt(t)`: where he was; `lampAt`: his lamp; `beacon`: how strongly its point shows
    show(t, {from, head, wide, heat, eye, keep, blasts, murk, thick, climbing, surface, hero, trailAt, lampAt, beacon}) {
      group.visible = t >= from - 0.02 && heat > 0.01;
      if (!group.visible) return;
      const top = Math.max(floor + 1 + smooth(from, from + 1.2, t) * 16, head);
      const broad = wide * smooth(from - 0.05, from + 0.9, t) * 0.92;
      uniforms.now.value = t;
      uniforms.head.value = top;
      uniforms.wide.value = Math.max(broad, 0.5);
      uniforms.heat.value = heat;
      uniforms.murk.value.copy(murk);
      uniforms.thick.value = thick;
      uniforms.surface.value = surface;
      uniforms.hero.value.copy(hero);
      uniforms.reach.value = broad * 2.75;
      cloud.scale.set(broad * 2.75, top + 14 - floor + 1, broad * 2.75);
      cloud.position.set(0, (top + 14 + floor - 1) / 2, 0);
      strike(t, eye, top, broad);
      for (const slab of slabs) {
        const open = smooth(from + slab.late, from + 1.8 + slab.late, t);
        const far = slab.far * (1 + open * 0.3);
        slab.mesh.position.set(Math.cos(slab.round) * far, floor - 0.8 + open * slab.lift + Math.sin(t * 2 + slab.round * 5) * 0.4 * open, Math.sin(slab.round) * far);
        slab.mesh.rotation.set(Math.sin(slab.round) * slab.tilt * open, slab.round, -Math.cos(slab.round) * slab.tilt * open, "XZY");
        slab.mesh.visible = slab.mesh.position.distanceTo(eye) > 9 && !hides(slab.mesh.position, 3, eye, keep);
      }
      flyList.forEach((one, index) => {
        const mesh = index < FLYING ? flying : embers;
        stand.position.set(eye.x * 0.5 + keep.x * 0.5 + one.x, keep.y - 22 + ((one.at + t * one.speed) % 44), eye.z * 0.5 + keep.z * 0.5 + one.z);
        const bulk = one.size * (index < FLYING ? 1.25 : 0.55) * smooth(from, from + 0.6, t) * heat;
        stand.rotation.set(t * one.spin * 0.3, t * one.spin * 0.2, one.at);
        // A rock close to the lens is drawn smaller, so that none covers the column
        const gap = stand.position.distanceTo(eye);
        stand.scale.setScalar(Math.min(bulk, gap * 0.032));
        if (gap < 4 || hides(stand.position, bulk, eye, keep) || stand.position.y < floor) stand.scale.setScalar(0);
        stand.updateMatrix();
        mesh.setMatrixAt(index % FLYING, stand.matrix);
      });
      flying.instanceMatrix.needsUpdate = embers.instanceMatrix.needsUpdate = true;
      streamUniforms.middle.value.copy(keep);
      streamUniforms.shine.value = climbing * 0.8;
      for (let number = 0; number < TRAIL; number += 1) {
        const born = Math.floor(t * 50 - number) / 50;
        const age = t - born;
        const spot = trailAt(born);
        const wobble = 0.25 + age * 1.1;
        trailSpots.set([spot.x + Math.sin(born * 91 + age * 7) * wobble, spot.y - 1.2 + age * 2.2 + Math.sin(born * 57) * 0.5, spot.z + Math.cos(born * 73 + age * 6) * wobble], number * 3);
        trailSize[number] = born > from ? (0.12 + chance(Math.round(born * 50), 3) ** 3 * 0.55) * clamp(1.4 - age / 1.6) : 0;
      }
      trailShape.attributes.position.needsUpdate = trailShape.attributes.aSize.needsUpdate = true;
      lamp.position.copy(lampAt);
      lampMaterial.uniforms.shine.value = beacon * (0.6 + 0.1 * Math.sin(t * 9));
      lampMaterial.uniforms.wide.value = Math.min(3.4, eye.distanceTo(lampAt) * 0.048);
      lamp.visible = beacon > 0.01;
      waves.forEach(({shell, ring}, number) => {
        const blast = blasts.filter((one) => t >= one.t && t < one.t + 1.9).slice(-waves.length)[number];
        shell.visible = ring.visible = Boolean(blast);
        if (!blast) return;
        const share = (t - blast.t) / 1.9;
        const out = 5 + 120 * (1 - (1 - share) ** 2);
        shell.position.set(0, blast.y, 0);
        shell.scale.setScalar(out);
        shell.material.uniforms.shine.value = (1 - share) ** 2 * 0.09;
        ring.position.set(0, blast.y < floor + 20 ? floor + 2.5 : blast.y, 0);
        ring.scale.set(out / 0.9, 1, out / 0.9);
        ring.material.uniforms.shine.value = (1 - share) ** 1.4 * (blast.power ?? 1) * (blast.y < floor + 20 ? 0.6 : 1);
      });
    },
  };
}
