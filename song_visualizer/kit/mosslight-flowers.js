// The flowers of The Forest Learned My Name, three kinds that are built in three ways: a tall arching stem with hanging glass bells, a pale orchid with a spotted lip that
// lives on wood, and a ball of small stars on thin rays. Each one is a set of numbers, bent into shape by the graphics card, and opens when the light has come to it.
import * as THREE from "three";
import {AIR, NOISE} from "./mosslight-wood.js";

const TAU = Math.PI * 2, BELLS = 9, BLOOMS = 6, STARS = 110;

// Sheets of the size rows x cols. `part`: [which part, its number, its own chance]
function buildGeometry(sheetList) {
  const spot = [], part = [], list = [];
  for (const {kind, number = 0, own = 0, rows, cols} of sheetList) {
    const start = spot.length / 3;
    for (let row = 0; row <= rows; row += 1) for (let col = 0; col <= cols; col += 1) { spot.push(row / rows, col / cols * 2 - 1, number); part.push(kind, own); }
    for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) { const at = start + row * (cols + 1) + col; list.push(at, at + 1, at + cols + 1, at + 1, at + cols + 2, at + cols + 1); }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 2));
  geometry.setIndex(list);

  return geometry;
}

const BEND = `
  // a place on a bent arc of length one that starts with the lean a: x along the axis, y away from it
  vec2 arc(float a, float k, float u) { k = abs(k) < 0.01 ? 0.01 : k; return vec2(sin(a + k * u) - sin(a), cos(a) - cos(a + k * u)) / k; }
  float leafWidth(float u, float root, float tip) { return pow(u + 0.003, root) * pow(max(1.0 - u, 0.0), tip); }`;

// ---------- what each kind looks like: where the point (u, v) of a part lies, in the plant's own measure ----------
const KIND_DICT = {
  // An arching stem as high as she is, with bells that hang on thin threads: the lowest is open first
  bell: {
    sheets: (fine) => [{kind: 0, rows: 26, cols: 7}, ...Array.from({length: 5}, (_, number) => ({kind: 1, number, own: (number * 0.618) % 1, rows: fine ? 16 : 8, cols: 4})),
      ...Array.from({length: BELLS}, (_, number) => [{kind: 2, number, own: (number * 0.618) % 1, rows: fine ? 18 : 9, cols: fine ? 40 : 20}, {kind: 3, number, own: 0, rows: 5, cols: 2}, {kind: 4, number, own: 0, rows: 5, cols: 8}]).flat()],
    place: `
      vec3 stemAt(float s) { float bent = 0.62; vec2 at = s < bent ? vec2(s, 0.05 * s * s) : vec2(bent, 0.05 * bent * bent) + arc(0.06, 4.6 + 0.9 * fract(aOwn.z * 7.0), s - bent); float sway = 0.035 * sin(time * 0.6 + aOwn.z * 30.0 + s) * s * s; return vec3(at.y * 1.15 + sway, at.x * 1.10 * grown, sway * 0.6) * mix(0.25, 1.0, grown); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z;
        if (kind < 0.5) { float a = v * 3.14159; return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.017, 0.005, u); }
        if (kind < 1.5) {
          float turn = number / 5.0 * 6.283 + own; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.22 + 0.2 * own, 1.3 + own * 0.6, u) * (0.46 + 0.16 * own) * grown;
          float wide = 0.075 * leafWidth(u, 0.45, 0.7) * 1.7; return out_ * at.y + vec3(0.0, at.x, 0.0) + side * v * wide + vec3(0.0, abs(v) * wide * 0.6, 0.0);
        }
        float s = 0.42 + 0.57 * number / ${(BELLS - 1).toFixed(1)}, share = number / ${(BELLS - 1).toFixed(1)}, ripe = clamp(open_ * 1.7 - share * 0.7, 0.0, 1.0), big = mix(0.112, 0.052, share) * mix(0.40, 1.0, ripe) * (0.92 + 0.16 * own);
        // a bell swings on its thread, a little to the left and the right of the stem in turn
        float side_ = mod(number, 2.0) * 2.0 - 1.0, swing = 0.13 * sin(time * 0.9 + number * 1.7 + aOwn.z * 20.0) + 0.05 * sin(time * 2.1 + number); vec3 hook = stemAt(s), down = normalize(vec3(swing + 0.16 + 0.75 * (1.0 - smoothstep(0.0, 0.5, share)), -1.0, side_ * 0.62 + swing * 0.6)), first = normalize(cross(down, vec3(0.0, 0.0, 1.0))), second = cross(down, first);
        float thread = big * 0.55; vec3 crown = hook + down * thread;
        if (kind < 2.5) {
          // from its crown to a rim of five lobes that rolls outward
          float a = v * 3.14159, lobe = 0.5 + 0.5 * cos(a * 5.0), rim = smoothstep(0.66, 1.0, u), wide = 0.36 * pow(smoothstep(-0.02, 0.34, u), 0.6) + 0.05 * u + rim * rim * mix(-0.10, 0.34, ripe) * (0.65 + 0.35 * lobe) + 0.012 * cos(a * 5.0) * u;
          float along = u * 1.02 + rim * 0.10 * lobe - rim * rim * 0.20 * ripe + 0.018 * rim * sin(a * 25.0 + own * 20.0);
          return crown + (down * along + (first * cos(a) + second * sin(a)) * wide) * big;
        }
        if (kind < 3.5) return mix(hook, crown, u) + first * v * 0.0035;
        float a = v * 3.14159, polar = u * 3.14159; return crown + (down * (0.82 - 0.085 * cos(polar)) + (first * cos(a) + second * sin(a)) * sin(polar) * 0.075) * big * smoothstep(0.1, 0.6, ripe);
      }`,
    paint: `
      if (vPart.x < 0.5) own = mix(vec3(0.16, 0.24, 0.10), vec3(0.20, 0.13, 0.22), u);
      else if (vPart.x < 1.5) { own = mix(vec3(0.07, 0.17, 0.08), vec3(0.16, 0.30, 0.12), u) * (1.0 - 0.22 * smoothstep(0.5, 0.1, abs(fract(v * 4.0) - 0.5)) * near_); thin = 0.4; }
      else if (vPart.x < 2.5) {
        // glassy skin with ribs, darker at the crown, spots at its throat, and the small lamp inside shines through
        float a = v * 3.14159, rib = pow(abs(cos(a * 2.5)), 18.0), net = smoothstep(0.82, 0.98, 1.0 - abs(noise2(vec2(v * 26.0, u * 9.0 + own_ * 40.0)) * 2.0 - 1.0));
        own = mix(tone * vec3(0.45, 0.45, 0.70), tone, smoothstep(0.0, 0.55, u)); own = mix(own, vec3(0.96, 0.95, 1.0), smoothstep(0.72, 1.0, u) * 0.60); own *= 1.0 - 0.30 * rib - 0.16 * net * near_;
        if (isBack) own = mix(own, vec3(0.93, 0.92, 0.98), 0.35) * (1.0 - 0.55 * smoothstep(0.42, 0.30, length(fract(vec2(v * 14.0, u * 11.0)) - 0.5)) * step(0.45, hash2(floor(vec2(v * 14.0, u * 11.0)))) * smoothstep(0.30, 0.6, u) * near_);
        own *= 0.78; thin = 0.6; shine = own * inside * (isBack ? 0.95 : 0.50) * exp(-pow((u - 0.72) * 2.3, 2.0)) * (1.0 - 0.45 * rib) + inside * 0.10 * pow(1.0 - abs(dot(n, view)), 2.0);
      } else if (vPart.x < 3.5) own = vec3(0.14, 0.16, 0.10);
      else { own = vec3(0.95, 0.85, 0.50); shine = inside * 1.5; }`},
  // An orchid on a bent stem: three narrow petals behind, two wide ones at the sides, and a frilled lip with dots
  orchid: {
    sheets: (fine) => [{kind: 0, rows: 22, cols: 6}, ...Array.from({length: 4}, (_, number) => ({kind: 1, number, own: (number * 0.618) % 1, rows: 12, cols: 4})),
      ...Array.from({length: BLOOMS}, (_, bloom) => [...Array.from({length: 6}, (__, petal) => ({kind: 2, number: bloom * 8 + petal, own: ((bloom * 5 + petal) * 0.618) % 1, rows: fine ? 16 : 7, cols: fine ? 12 : 5})), {kind: 3, number: bloom * 8, own: 0, rows: 6, cols: 10}]).flat()],
    place: `
      vec3 stemAt(float s) { vec2 at = arc(0.18, 1.75, s); float sway = 0.03 * sin(time * 0.55 + aOwn.z * 30.0 + s) * s * s; return vec3(at.y + sway, at.x * 1.05, 0.10 * sin(s * 5.0 + aOwn.z * 9.0) * s + sway) * mix(0.2, 1.0, grown); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z;
        if (kind < 0.5) { float a = v * 3.14159; return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.014, 0.006, u); }
        if (kind < 1.5) {
          float turn = number / 4.0 * 6.283 + own + 0.8; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.65 + 0.2 * own, 0.95, u) * 0.44 * grown;
          float wide = 0.115 * leafWidth(u, 0.40, 0.45) * 1.5; return out_ * at.y + vec3(0.0, at.x, 0.0) + side * v * wide + vec3(0.0, abs(v) * wide * 0.45, 0.0);
        }
        // the blossoms stand in two rows along the stem and all look the same way
        float bloom = floor(number / 8.0 + 0.01), petal = number - bloom * 8.0, share = bloom / ${(BLOOMS - 1).toFixed(1)}, s = 0.50 + 0.48 * share, ripe = clamp(open_ * 1.8 - share * 0.8, 0.0, 1.0), big = mix(0.165, 0.085, share) * mix(0.35, 1.0, ripe), row = mod(bloom, 2.0) * 2.0 - 1.0;
        vec3 face = normalize(vec3(0.35, -0.10 + 0.05 * sin(time * 0.7 + bloom), 1.0) + vec3(row * 0.32, 0.0, 0.0)), up_ = normalize(vec3(0.0, 1.0, 0.0) - face * face.y), aside = cross(up_, face), at0 = stemAt(s) + face * 0.055 + aside * row * 0.05 - up_ * 0.02;
        if (kind > 2.5) { float a = v * 3.14159, polar = u * 1.6; return at0 + (face * (0.10 + 0.20 * cos(polar)) + (aside * cos(a) * 0.75 + up_ * (sin(a) + 0.35)) * 0.105 * sin(polar)) * big; }
        float angle = petal < 0.5 ? 1.571 : petal < 1.5 ? -2.36 : petal < 2.5 ? -0.78 : petal < 3.5 ? 2.83 : petal < 4.5 ? 0.31 : -1.571, isWide = step(2.5, petal) * step(petal, 4.5), isLip = step(4.5, petal);
        vec3 way = aside * cos(angle) + up_ * sin(angle), side = cross(face, way); float long_ = mix(mix(0.98, 1.0, isWide), 0.86, isLip);
        float lean = mix(0.10, mix(1.42 - isWide * 0.10, 0.62, isLip) + (own - 0.5) * 0.18, ripe), bend = mix(0.0, mix(0.22 + 0.25 * (own - 0.5), 1.75, isLip), ripe); vec2 at = arc(lean, bend, u) * long_; float a = lean + bend * u; vec3 inner = way * -cos(a) + face * sin(a);
        float wide = mix(mix(0.30 * leafWidth(u, 0.60, 0.42) * 1.75, 0.62 * leafWidth(u, 0.95, 0.34) * 1.95, isWide), 0.40 * (0.35 * exp(-pow((u - 0.22) * 6.0, 2.0)) * 1.8 + leafWidth(u, 1.5, 0.20) * 1.75), isLip) * mix(0.45, 1.0, ripe);
        float frill = (0.020 + 0.05 * isLip) * u * abs(v) * sin((u * 5.0 + v * 4.0 + own * 9.0) * mix(1.6, 5.0, isLip));
        return at0 + (face * at.x + way * at.y + side * v * wide + inner * (v * v * wide * mix(0.22, 0.75, isLip) + frill)) * big;
      }`,
    paint: `
      if (vPart.x < 0.5) own = vec3(0.20, 0.25, 0.11);
      else if (vPart.x < 1.5) { own = mix(vec3(0.05, 0.14, 0.07), vec3(0.11, 0.24, 0.10), u) * (1.0 - 0.25 * smoothstep(0.12, 0.02, abs(v))); thin = 0.2; gloss = 0.6; }
      else if (vPart.x < 2.5) {
        float petal = mod(vNumber + 0.01, 8.0), isLip = step(4.5, petal); float fan = v * 6.0 * (1.0 - 0.35 * u), vein = smoothstep(0.22, 0.04, abs(fract(fan + 0.2 * sin(u * 6.0) + 0.5) - 0.5)) * smoothstep(1.0, 0.5, u);
        own = mix(vec3(0.97, 0.95, 0.86), tone, 0.35 + 0.4 * smoothstep(0.5, 0.0, u)) * (1.0 - 0.11 * vein * near_);
        // the lip: gold in its throat, plum dots that lie in rows, and a white edge
        vec2 cell = vec2(v * 7.0, u * 9.0), spot = fract(cell + vec2(0.5 * mod(floor(cell.y), 2.0), 0.0)) - 0.5; float dots = smoothstep(0.36, 0.24, length(spot) + 0.22 * hash2(floor(cell) + own_ * 9.0));
        vec3 lip = mix(vec3(0.98, 0.74, 0.20), vec3(0.97, 0.94, 0.80), smoothstep(0.15, 0.62, u)); lip = mix(lip, vec3(0.24, 0.05, 0.30), dots * smoothstep(0.98, 0.70, u) * 0.92); own = mix(own, lip, isLip);
        own = mix(own, vec3(0.24, 0.05, 0.30), (1.0 - isLip) * dots * smoothstep(0.42, 0.10, u) * 0.55); thin = 0.75; gloss = 0.25; own *= 0.85; shine = own * inside * (0.16 + 0.55 * exp(-u * 2.0));
      } else { own = vec3(0.98, 0.90, 0.55); shine = own * inside * 0.45; }`},
  // A ball of small six-pointed stars, each on a thin ray
  star: {
    sheets: (fine) => [{kind: 0, rows: 14, cols: 7}, ...Array.from({length: 4}, (_, number) => ({kind: 1, number, own: (number * 0.618) % 1, rows: 12, cols: 4})),
      ...Array.from({length: STARS}, (_, star) => [{kind: 3, number: star, own: 0, rows: 3, cols: 1}, ...Array.from({length: 6}, (__, petal) => ({kind: 2, number: star, own: petal / 6, rows: fine ? 5 : 3, cols: 2}))]).flat()],
    place: `
      vec3 stemAt(float s) { float sway = 0.045 * sin(time * 0.65 + aOwn.z * 30.0) * s * s; return vec3((0.10 * sin(aOwn.z * 40.0) + sway) * s * s, s * 0.86 * grown, (0.10 * cos(aOwn.z * 23.0) + sway * 0.7) * s * s); }
      vec3 findPlace(float u, float v) {
        float kind = aPart.x, own = aPart.y, number = position.z;
        if (kind < 0.5) { float a = v * 3.14159; return stemAt(u) + vec3(cos(a), 0.0, sin(a)) * mix(0.015, 0.011, u); }
        if (kind < 1.5) {
          float turn = number / 4.0 * 6.283 + own; vec3 out_ = vec3(cos(turn), 0.0, sin(turn)), side = vec3(-out_.z, 0.0, out_.x); vec2 at = arc(0.30, 1.9, u) * 0.50 * grown;
          float wide = 0.034 * leafWidth(u, 0.15, 0.6) * 1.2; return out_ * at.y + vec3(0.0, at.x, 0.0) + side * v * wide;
        }
        // the rays go out to all sides, spread like the seeds of a sunflower
        float high = 1.0 - 2.0 * (number + 0.5) / ${STARS.toFixed(1)}, round_ = number * 2.39996, flat_ = sqrt(1.0 - high * high), chance = fract(number * 0.618), ripe = clamp(open_ * 1.6 - 0.6 * (0.5 - 0.5 * high) - 0.1 * chance, 0.0, 1.0);
        vec3 way = vec3(cos(round_) * flat_, high, sin(round_) * flat_), first = normalize(cross(way, abs(way.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), second = cross(way, first), middle = stemAt(1.0);
        float ray = mix(0.045, 0.150 + 0.022 * chance, smoothstep(0.0, 0.8, open_)); if (kind > 2.5) return middle + way * ray * u + first * v * 0.0016;
        float angle = own * 6.283 + chance * 5.0; vec3 out_ = first * cos(angle) + second * sin(angle), side = cross(way, out_); vec2 at = arc(mix(0.05, 1.18, ripe), mix(0.0, 0.42, ripe), u) * 0.056 * mix(0.55, 1.0, ripe);
        return middle + way * (ray + at.x) + out_ * at.y + side * v * 0.0105 * leafWidth(u, 0.5, 0.6) * 1.9;
      }`,
    paint: `
      if (vPart.x < 0.5) own = vec3(0.17, 0.26, 0.12);
      else if (vPart.x < 1.5) { own = mix(vec3(0.08, 0.18, 0.09), vec3(0.17, 0.30, 0.13), u); thin = 0.3; }
      else if (vPart.x < 2.5) { own = mix(tone * vec3(0.75, 0.95, 0.70), mix(tone, vec3(1.0), 0.55), smoothstep(0.0, 0.5, u)) * (1.0 - 0.30 * smoothstep(0.22, 0.05, abs(v)) * (1.0 - u)); thin = 0.7; own *= 0.72; shine = own * inside * (0.10 + 0.50 * exp(-u * 3.5)); }
      else { own = vec3(0.22, 0.32, 0.16); shine = own * inside * 0.5; }`},
};

// `spotList`: [{x, y, z, size, turn, way, seed, tone}]: `size` is about how high the plant grows, `way` the way of the light at which it begins to open (compared with `light.bloom`).
// `setLevels(list)` lets each one shine with its pitch. Returns {meshList, setLevels}: upright, and upside down below the water
export function buildFlowers(air, kind, spotList, light, {isFine = true, tones = [0x5a62f0, 0xb07cf0]} = {}) {
  const {sheets, place, paint} = KIND_DICT[kind], geometry = buildGeometry(sheets(isFine)), levels = new Float32Array(spotList.length);
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(spotList.flatMap(({x, y, z, size}) => [x, y, z, size])), 4));
  geometry.setAttribute("aOwn", new THREE.InstancedBufferAttribute(new Float32Array(spotList.flatMap(({turn, way, seed, tone}) => [turn, way, seed, tone])), 4));
  geometry.setAttribute("aLevel", new THREE.InstancedBufferAttribute(levels, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = spotList.length;
  const [tone0, tone1] = tones.map((tone) => ({value: new THREE.Color(tone)}));
  const meshList = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...light, tone0, tone1, flip: {value: flip}}, side: THREE.DoubleSide,
      vertexShader: `uniform float flip, time, bloom; attribute vec2 aPart; attribute vec4 aSpot, aOwn; attribute float aLevel; varying vec3 vWorld, vNormal_; varying vec2 vAt, vPart; varying float vNumber, vOpen, vLevel, vTone; float grown, open_; ${BEND} ${place}
        void main() {
          float come = bloom - aOwn.y; grown = smoothstep(0.0, 7.0, come); grown = 1.0 - (1.0 - grown) * (1.0 - grown); open_ = clamp(smoothstep(4.0, 14.0, come) + aLevel * 0.08 * step(6.0, come), 0.0, 1.0);
          float u = position.x, v = position.y, du = u > 0.5 ? -0.02 : 0.02, dv = v > 0.0 ? -0.02 : 0.02; vec3 p = findPlace(u, v), n = cross((findPlace(u, v + dv) - p) / dv, (findPlace(u + du, v) - p) / du);
          n = length(n) > 1e-9 ? normalize(n) : vec3(0.0, 1.0, 0.0); float c = cos(aOwn.x), s = sin(aOwn.x); mat2 spin = mat2(c, s, -s, c); p.xz = spin * p.xz; n.xz = spin * n.xz;
          vWorld = aSpot.xyz + p * aSpot.w; if (come <= 0.0) vWorld = vec3(0.0, -900.0, 0.0);
          vWorld.y *= flip; vNormal_ = n * vec3(1.0, flip, 1.0); vAt = vec2(u, v); vPart = aPart; vNumber = position.z; vOpen = open_; vLevel = aLevel; vTone = aOwn.w; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${NOISE} ${AIR} uniform float flip, glow; uniform vec3 tone0, tone1; varying vec3 vWorld, vNormal_; varying vec2 vAt, vPart; varying float vNumber, vOpen, vLevel, vTone;
        void main() {
          if (flip < 0.0 && vWorld.y > 0.0) discard;
          vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_); bool isBack = dot(n, view) < 0.0; if (isBack) n = -n;
          float u = vAt.x, v = vAt.y, own_ = vPart.y, near_ = 1.0 - smoothstep(8.0, 30.0, length(cameraPosition - vWorld)), thin = 0.0, gloss = 0.0; vec3 tone = mix(tone0, tone1, vTone), own, shine = vec3(0.0);
          vec3 inside = mix(vec3(1.0, 0.90, 0.62), tone * 1.6 + 0.25, 0.42) * glow * smoothstep(0.15, 0.8, vOpen) * (0.55 + 0.30 * beat + 1.5 * vLevel);
          ${paint}
          // light of the wood from above and from the lamps, and what of it goes through a thin petal
          vec3 colour = lightIt(own * 1.35, n, vWorld) + lightIt(own, -n, vWorld) * thin * 0.8 + own * gapColour * 0.20 + shine;
          colour += gloss * mix(gapColour, lampColour, 0.5) * pow(max(dot(n, normalize(view + vec3(0.0, 1.0, 0.0))), 0.0), 40.0) * 0.6;
          gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -1 : 0;

    return mesh;
  });

  return {meshList, setLevels(list) { levels.set(list); geometry.attributes.aLevel.needsUpdate = true; }};
}

export const buildFlowerLight = () => ({bloom: {value: 0}, glow: {value: 1}});
export const turnTo = (x, z, eyeX, eyeZ) => Math.atan2(-(eyeZ - z), eyeX - x) % TAU;
