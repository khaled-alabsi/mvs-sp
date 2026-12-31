// The glass butterflies: a pane that has come loose folds in its middle into two wings of coloured glass, held by thin lead. And the panes that hang on threads between the windows,
// one for each pitch of the song, which turn and shine when it sounds.
import * as THREE from "three";
import {AIR, NOISE, THROUGH_FLOOR, WINDOW_LIST} from "./windowmeadow-land.js";

const FLOATS = 4;
const VIEW = "vec3 view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - there);";

// `most`: how many can be in the air. `add({x, y, z}, {size, heading, lean, roll, flap, shape, colour, glow})` once for each and each picture, between `clear()` and `finish()`.
// `heading`: the way its head points, `lean`: head up, `flap`: the angle of the wings (0 flat, 1.4 shut over its back), `shape`: 0 still a pane, 1 a butterfly
export function buildWings(air, most, {isFine = true} = {}) {
  const ROWS = isFine ? 12 : 7, COLS = isFine ? 22 : 12, spot = [], list = [];
  for (const side of [-1, 1]) {
    const start = spot.length / 3;
    for (let row = 0; row <= ROWS; row += 1) for (let col = 0; col <= COLS; col += 1) spot.push(row / ROWS, col / COLS * 2 - 1, side);
    for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) { const at = start + row * (COLS + 1) + col; list.push(at, at + 1, at + COLS + 1, at + 1, at + COLS + 2, at + COLS + 1); }
  }
  const body = spot.length / 3;
  for (let row = 0; row <= 10; row += 1) for (let col = 0; col <= 6; col += 1) spot.push(row / 10, col / 6 * 2 - 1, 0);
  for (let row = 0; row < 10; row += 1) for (let col = 0; col < 6; col += 1) { const at = body + row * 7 + col; list.push(at, at + 1, at + 7, at + 1, at + 8, at + 7); }
  const geometry = new THREE.InstancedBufferGeometry(), nameList = ["aSpot", "aWay", "aTone"], valueList = nameList.map(() => new Float32Array(most * FLOATS));
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setIndex(list);
  nameList.forEach((name, place) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(valueList[place], FLOATS).setUsage(THREE.DynamicDrawUsage)));
  geometry.instanceCount = 0;
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `uniform float flip; attribute vec4 aSpot, aWay, aTone; varying vec3 vWorld, vNormal_, vTone; varying vec4 vAt; varying float vGlow;
        // how far a wing reaches in the direction a, measured from straight aside: a long fore wing and a round hind wing with a notch between them
        float reachAt(float a) { float fore = 0.22 + 0.86 * pow(max(cos((a - 0.62) * 1.25), 0.0), 1.5), hind = 0.20 + 0.60 * pow(max(cos((a + 0.66) * 1.35), 0.0), 1.1) + 0.12 * exp(-pow((a + 1.02) * 7.0, 2.0)); return max(fore, hind); }
        vec3 findPlace(float u, float v) {
          float shape = aWay.w - 2.0 * floor(aWay.w / 2.0), flap = aWay.z, side = position.z;
          if (abs(side) < 0.5) { float a = v * 3.14159, thick = 0.050 * sin(3.14159 * pow(u, 0.7)) * (0.75 + 0.35 * step(0.55, u)) * shape; return vec3(cos(a) * thick, sin(a) * thick + 0.012, (u - 0.52) * 0.92); }
          float a = v * 1.46, far = u * mix(0.62 + 0.05 * sin(a * 6.0), reachAt(a), shape), out_ = cos(a) * far + 0.012, along = sin(a) * far, bow = 0.10 * u * u * shape; return vec3(side * (out_ * cos(flap) - bow * sin(flap)), out_ * sin(flap) + bow * cos(flap), along);
        }
        void main() {
          float u = position.x, v = position.y, du = u > 0.5 ? -0.04 : 0.04, dv = v > 0.0 ? -0.04 : 0.04; vec3 p = findPlace(u, v), n = cross((findPlace(u, v + dv) - p) / dv, (findPlace(u + du, v) - p) / du); n = length(n) > 1e-8 ? normalize(n) : vec3(0.0, 1.0, 0.0);
          float roll = floor(aWay.w / 2.0) / 100.0 - 3.2, cr = cos(roll), sr = sin(roll), cl = cos(aWay.y), sl = sin(aWay.y), ch = cos(aWay.x), sh = sin(aWay.x);
          mat3 turn = mat3(ch, 0.0, -sh, 0.0, 1.0, 0.0, sh, 0.0, ch) * mat3(1.0, 0.0, 0.0, 0.0, cl, sl, 0.0, -sl, cl) * mat3(cr, sr, 0.0, -sr, cr, 0.0, 0.0, 0.0, 1.0);
          vWorld = aSpot.xyz + turn * p * aSpot.w; vWorld.y *= flip; vNormal_ = turn * n; vAt = vec4(u, v, position.z, aWay.w - 2.0 * floor(aWay.w / 2.0)); vTone = aTone.rgb; vGlow = aTone.w; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_, vTone; varying vec4 vAt; varying float vGlow;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 there = vWorld * vec3(1.0, flip, 1.0); ${VIEW} vec3 n = normalize(vNormal_); if (dot(n, view) < 0.0) n = -n; vec3 sun = sunAt(there), colour; float solid = 1.0;
          if (abs(vAt.z) < 0.5) colour = lightIt(vec3(0.10, 0.09, 0.09), n, sun) + pow(max(dot(reflect(-view, n), sunWay), 0.0), 12.0) * sun * 0.4;
          else {
            float u = vAt.x, a = vAt.y * 1.46, isFore = step(-0.10, a), local = isFore > 0.5 ? (a + 0.10) / 1.56 : (a + 1.46) / 1.36, rays = isFore > 0.5 ? 4.0 : 3.0;
            // the lead: ribs that run out from the body, two rows across them and the rim. As a pane it has only its rim
            float wave = local * rays + 0.16 * sin(u * 4.0 + a * 2.0), rib = abs(fract(wave) - 0.5), row = u * 2.6 + 0.35 * rib + 0.3 * hash2(vec2(floor(wave), isFore)), ring = abs(fract(row) - 0.5), e = fwidth(u) * 1.3, near_ = 0.030 / max(u, 0.15);
            float lead = max(smoothstep(0.5 - 0.055 - near_, 0.5 - 0.025 - near_ * 0.6, rib), smoothstep(0.425, 0.46, ring) * step(0.25, u)) * vAt.w; lead = max(lead, smoothstep(0.970 - e, 0.978, u)); lead = max(lead, smoothstep(0.05, 0.02, abs(a + 0.10)) * vAt.w * step(0.1, u));
            float own = hash2(vec2(floor(wave) + isFore * 7.0, floor(row))); vec3 glass = clamp(vTone * (0.70 + 0.65 * own) + (vTone.brg - vTone) * 0.42 * step(0.72, own) * vAt.w, 0.0, 1.0); glass = mix(glass, vec3(1.0, 0.92, 0.66), 0.55 * step(0.90, own) * vAt.w); glass *= 0.86 + 0.22 * noise2(vec2(u * 7.0, a * 5.0));
            // the sky and the sun shine through the glass, and its skin throws the sky back
            float toSun = max(dot(-view, sunWay), 0.0), glance = 0.04 + 0.75 * pow(1.0 - abs(dot(n, view)), 4.0); vec3 back = reflect(-view, n);
            colour = glass * (airAt(vec3(-view.x, abs(view.y) * 0.6 + 0.16, -view.z), 0.0) * 0.62 + sun * (0.32 + 0.55 * pow(toSun, 3.0) + 0.30 * abs(dot(n, sunWay))) + vGlow); colour += airAt(vec3(back.x, abs(back.y), back.z), 0.0) * glance * 0.6 + sun * pow(max(dot(back, sunWay), 0.0), 60.0) * 1.4;
            // a bright streak along each small pane, where the glass is thicker
            colour += glass * sun * 0.55 * smoothstep(0.30, 0.05, abs(rib - 0.22)) * smoothstep(0.45, 0.1, ring) * vAt.w;
            colour = mix(colour, vec3(0.055, 0.052, 0.050) + sun * 0.10 * pow(max(dot(back, sunWay), 0.0), 8.0), lead); solid = mix(0.80 + 0.2 * glance, 1.0, max(lead, 1.0 - vAt.w));
          }
          gl_FragColor = vec4(intoAir(colour, vWorld), solid);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
  let count = 0;

  return {meshList, clear() { count = 0; }, count: () => count,
    add({x, y, z}, {size = 0.6, heading = 0, lean = 0, roll = 0, flap = 0, shape = 1, colour, glow = 0}) {
      if (count >= most || size <= 0) return;
      const at = count * FLOATS, turned = Math.atan2(Math.sin(roll), Math.cos(roll));
      valueList[0].set([x, y, z, size], at);
      // the roll and the shape share one number: the roll in hundredths, counted in twos
      valueList[1].set([heading, lean, flap, Math.round((turned + 3.2) * 100) * 2 + Math.min(0.999, Math.max(0, shape))], at);
      valueList[2].set([colour.r, colour.g, colour.b, glow], at);
      count += 1;
    },
    finish() { geometry.instanceCount = count; for (const name of nameList) geometry.attributes[name].needsUpdate = true; }};
}

// Threads that hang from slack wires between the tops of the windows, each with a pane of glass at its end. `setLevels(list)`: how strongly each pitch sounds; it turns its pane to the light
export function buildChimes(air, {count = 64, colourList}) {
  // the wires run from the shoulder of one window to that of the next, so that no pane hangs before the glass
  const shoulder = ({x, z, turn, wide, high, sill, shape}, side) => { const [out, up] = shape === "wheel" ? [wide * 0.40 + 0.34, high * 0.80] : [wide / 2 + 0.44, high - wide * 0.52]; return new THREE.Vector3(x + side * out * Math.cos(turn), sill + up, z - side * out * Math.sin(turn)); };
  const gaps = WINDOW_LIST.length - 1, each = count / gaps, paneSpot = [], paneMore = [], paneTone = [], placeList = [], wire = [];
  for (let gap = 0; gap < gaps; gap += 1) {
    const from = shoulder(WINDOW_LIST[gap], 1), to = shoulder(WINDOW_LIST[gap + 1], -1), at = (share) => from.clone().lerp(to, share).add(new THREE.Vector3(0, -4 * 0.55 * share * (1 - share), 0));
    for (let step = 0; step < 24; step += 1) wire.push([at(step / 24), at((step + 1) / 24)]);
    for (let one = 0; one < each; one += 1) { const number = gap * each + one, hook = at((one + 0.9) / (each + 0.8)), long = 1.1 + 2.3 * Math.abs(Math.sin(number * 1.7 + 0.4)) + 0.6 * Math.sin(number * 0.7); placeList.push({hook, long, number}); }
  }
  const geometry = new THREE.InstancedBufferGeometry(), levels = new Float32Array(count);
  for (const [x, y] of [[0, 0], [0.5, 0.32], [0.5, 0.86], [0.18, 1], [-0.18, 1], [-0.5, 0.86], [-0.5, 0.32]]) { paneSpot.push(x, y, 0); }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(paneSpot, 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6]);
  for (const {hook, long, number} of placeList) { paneMore.push(hook.x, hook.y, hook.z, long); const tone = new THREE.Color(colourList[number % colourList.length]); paneTone.push(tone.r, tone.g, tone.b, (number * 0.618) % 1); }
  geometry.setAttribute("aHook", new THREE.InstancedBufferAttribute(new Float32Array(paneMore), 4));
  geometry.setAttribute("aTone", new THREE.InstancedBufferAttribute(new Float32Array(paneTone), 4));
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = count;
  const swing = "float seed = aTone.w, sway = (0.05 + 0.10 * aLevel) * sin(time * (1.2 + seed) + seed * 40.0);", meshList = [];
  const line = new THREE.InstancedBufferGeometry();
  line.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  line.setIndex([0, 1, 2, 0, 2, 3]);
  for (const name of ["aHook", "aTone", "aLevel"]) line.setAttribute(name, geometry.attributes[name]);
  line.instanceCount = count;
  const cable = new THREE.BufferGeometry(), cableSpot = [], cableList = [];
  for (const [one, two] of wire) { const start = cableSpot.length / 3; for (const [point, up] of [[one, -1], [two, -1], [two, 1], [one, 1]]) cableSpot.push(point.x, point.y + up * 0.018, point.z); cableList.push(start, start + 1, start + 2, start, start + 2, start + 3); }
  cable.setAttribute("position", new THREE.Float32BufferAttribute(cableSpot, 3));
  cable.setIndex(cableList);
  for (const flip of [1, -1]) {
    const add = (shape, vertexShader, fragment) => {
      const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: {...air, flip: {value: flip}}, side: THREE.DoubleSide, vertexShader: `uniform float flip, time; attribute vec4 aHook, aTone; attribute float aLevel; varying vec3 vWorld, vNormal_, vTone; varying vec2 vAt; varying float vLevel; ${vertexShader}`,
        fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip; varying vec3 vWorld, vNormal_, vTone; varying vec2 vAt; varying float vLevel; void main() { if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 there = vWorld * vec3(1.0, flip, 1.0); ${VIEW} vec3 colour; ${fragment} gl_FragColor = vec4(intoAir(colour, vWorld), 1.0); }`}));
      mesh.frustumCulled = false;
      mesh.renderOrder = flip < 0 ? -5 : 0;
      meshList.push(mesh);
    };
    const END = "vNormal_ = vec3(0.0); vTone = vec3(0.0); vAt = vec2(0.0); vLevel = 0.0; vWorld.y *= flip; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);", DARK = "colour = vec3(0.10, 0.10, 0.11) * skyLow;";
    add(cable, `void main() { vWorld = position; ${END} }`, DARK);
    add(line, `void main() { ${swing} vWorld = aHook.xyz + vec3(position.x * 0.009 + sway * position.y * aHook.w, -position.y * aHook.w, 0.0); ${END} }`, DARK);
    add(geometry, `void main() {
        ${swing} float big = 0.40 + 0.28 * seed, turn = (0.9 - 0.8 * aLevel) * sin(time * (0.5 + 0.6 * seed) + seed * 60.0) + 0.25, c = cos(turn), s = sin(turn); vec2 at = vec2(position.x * 0.78, position.y - 1.0) * big;
        vWorld = aHook.xyz + vec3(sway * aHook.w, -aHook.w, 0.0) + vec3(at.x * c, at.y, -at.x * s); vNormal_ = vec3(s, 0.0, c); vTone = aTone.rgb; vAt = position.xy; vLevel = aLevel; vWorld.y *= flip; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`, `vec3 n = vNormal_ * sign(dot(vNormal_, view) + 0.0001), sun = sunAt(there), back = reflect(-view, n); float edge = max(smoothstep(0.42, 0.45, abs(vAt.x)), max(smoothstep(0.955, 0.97, vAt.y), smoothstep(0.03, 0.0, vAt.y - abs(vAt.x) * 0.64)));
        colour = vTone * (0.80 + 0.35 * noise2(vAt * 5.0 + vTone.xy * 9.0)) * (airAt(vec3(-view.x, abs(view.y) + 0.12, -view.z), 0.0) * 0.55 + sunColour * (1.0 - 0.8 * clouds) * 0.45 + vLevel * 1.5) + airAt(vec3(back.x, abs(back.y), back.z), 0.0) * 0.10 + sunColour * vLevel * vLevel * 0.45 * pow(max(1.0 - length(vAt - vec2(0.12, 0.62)) * 1.6, 0.0), 2.0); colour = mix(colour, vec3(0.06), edge);`);
  }

  return {meshList, placeList, setLevels(list) { levels.set(list); geometry.attributes.aLevel.needsUpdate = true; }};
}
