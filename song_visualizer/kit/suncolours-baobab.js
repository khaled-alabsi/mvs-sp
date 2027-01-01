// The baobab of Two Suns, One River: a trunk like a jar, boughs like roots that hold up the sky, small hands of leaves, and great white blossoms that hang on long stalks and open.
import * as THREE from "three";
import {buildWoodGeometry} from "./lampwater-tree.js";
import {buildPlants} from "./plant-sheets.js";
import {buildRandom} from "./song.js";
import {AIR, NOISE, THROUGH_FLOOR} from "./suncolours-land.js";
import {RIVER} from "./suncolours-plants.js";

const TAU = Math.PI * 2;

// Five narrow leaves that spread from one point like a hand
const LEAF = {
  sheets: (fine) => Array.from({length: 5}, (_, number) => ({kind: 1, number, own: (number * 0.618) % 1, rows: fine ? 14 : 7, cols: fine ? 6 : 2})),
  place: `
    uniform float wind;
    vec3 findPlace(float u, float v) {
      float seed = aOwn.z, nod = 0.12 * sin(time * 1.4 + seed * 50.0) + 0.08 * wind * sin(time * 2.9 + seed * 90.0), spread = (position.z - 2.0) * 0.62 * open_; vec3 out_ = normalize(vec3(sin(spread), 0.35 - 0.65 * seed + nod, cos(spread))), side = normalize(cross(out_, vec3(0.0, 1.0, 0.0))), over = cross(side, out_);
      return (vec3(0.0, 0.05 * u, 0.25) + out_ * u * (0.95 - 0.12 * abs(position.z - 2.0)) + side * v * 0.17 * leafWidth(u, 0.55, 0.6) * 1.9 - over * (0.32 * u * u - 0.10 * abs(v))) * mix(0.3, 1.0, open_) * grown;
    }`,
  paint: "float rib = smoothstep(0.10, 0.0, abs(v)); own = tone * (0.80 + 0.35 * rib * near_ + 0.25 * own_) * (isBack ? 1.12 : 1.0); thin = 0.8; gloss = isBack ? 0.0 : 0.35;",
};

// A long stalk with a round bud. It splits into five green tongues that roll back, five wide crumpled white sheets turn up over them, and a brush of threads hangs out below
const BLOSSOM = {
  sheets: (fine) => [{kind: 0, rows: 12, cols: 6}, {kind: 4, rows: 8, cols: 7}, ...Array.from({length: 5}, (_, number) => ({kind: 1, number, own: (number * 0.618) % 1, rows: fine ? 18 : 8, cols: fine ? 10 : 5})),
    ...Array.from({length: 5}, (_, number) => ({kind: 2, number, own: (number * 0.618 + 0.2) % 1, rows: fine ? 26 : 10, cols: fine ? 24 : 9})), ...Array.from({length: fine ? 130 : 26}, (_, number) => ({kind: 3, number, own: (number * 0.618) % 1, rows: fine ? 8 : 4, cols: 2})), {kind: 5, rows: 12, cols: 5}],
  place: `
    uniform float wind;
    vec3 findPlace(float u, float v) {
      float kind = aPart.x, own = aPart.y, number = position.z, a = v * 3.14159, swing = (0.05 + 0.06 * wind) * sin(time * 0.9 + aOwn.z * 40.0); vec3 down = normalize(vec3(swing, -1.0, 0.10 + 0.5 * swing)), first = normalize(cross(down, vec3(0.0, 0.0, 1.0))), second = cross(down, first), round_ = first * cos(a) + second * sin(a), foot = down * 0.62 * grown; float big = 0.55 * mix(0.5, 1.0, grown);
      if (kind < 0.5) return down * u * 0.62 * grown + round_ * mix(0.010, 0.016, u);
      if (kind > 4.5) { float bow = 0.10 * u * u; return foot + (down * u * 1.05 + first * bow + round_ * mix(0.010, 0.020, smoothstep(0.95, 1.0, u))) * big * step(0.02, open_) * open_; }
      if (kind > 3.5) return foot + (down * 0.60 * u * smoothstep(0.0, 0.6, open_) + round_ * mix(0.075, 0.050, u)) * big * step(0.02, open_);
      if (kind > 2.5) {
        // the brush: threads that leave the column's end to all sides of a ball
        float turn = number * 2.39996, rank = sqrt(own), out2 = rank * 1.55 * smoothstep(0.3, 1.0, open_); vec3 way = first * cos(turn) + second * sin(turn), side = cross(down, way); vec2 at = arc(out2, 0.35, u) * 0.27 * smoothstep(0.1, 0.8, open_); return foot + (down * (0.58 + at.x) + way * (0.045 * rank + at.y) + side * v * mix(0.0030, 0.0085, smoothstep(0.85, 0.92, u))) * big * step(0.05, open_);
      }
      // green tongues lie outside, white sheets inside; closed they make the ball of the bud
      bool isGreen = kind < 1.5; float angle = (number + (isGreen ? 0.5 : 0.0)) * 1.25664, ripe = isGreen ? smoothstep(0.0, 0.6, open_) : smoothstep(0.15, 1.0, open_); vec3 way = first * cos(angle) + second * sin(angle), side = cross(down, way); float w = 1.0 - pow(1.0 - u, 1.5);
      float lean = mix(1.10, isGreen ? 1.35 : 1.15, ripe), bend = mix(-1.95, isGreen ? 1.9 : 1.05 + 0.25 * own, ripe), long_ = isGreen ? 0.62 : mix(0.56, 0.78, ripe); vec2 at = arc(lean, bend, w) * long_; float t = lean + bend * w; vec3 inner = down * sin(t) - way * cos(t);
      float wide = isGreen ? 0.21 * pow(sin(3.14159 * pow(clamp(w * 0.92 + 0.06, 0.0, 1.0), 0.8)), 0.6) : mix(0.24, 0.47, ripe) * smoothstep(-0.12, 0.55, w) * pow(max(1.0 - pow(w, 5.0), 0.0), 0.5), crease = isGreen ? 0.0 : (0.030 * sin(v * 9.0 + own * 30.0) + 0.020 * sin(v * 17.0 + w * 9.0 + own * 60.0) + 0.016 * sin(w * 21.0 + v * 5.0)) * smoothstep(0.25, 1.0, max(w, abs(v))) * ripe;
      return foot + (down * (at.x + (isGreen ? 0.0 : 0.015)) + way * (0.02 + at.y) + side * v * wide + inner * (crease + 0.34 * v * v * wide - (isGreen ? 0.02 : 0.0))) * big;
    }`,
  paint: `
    if (vPart.x < 0.5) own = vec3(0.36, 0.46, 0.18);
    else if (vPart.x < 1.5) { own = isBack ? vec3(0.42, 0.52, 0.22) : vec3(0.86, 0.84, 0.62); own *= 0.92 + 0.12 * sin(v * 22.0); thin = 0.4; }
    else if (vPart.x < 2.5) { float vein = smoothstep(0.30, 0.05, abs(fract(v * 4.5 + 0.25 * sin(u * 9.0 + own_ * 20.0)) - 0.5)) * near_; float hollow = noise2(vec2(v * 3.0 + own_ * 20.0, u * 5.0)); own = mix(tone * vec3(0.52, 0.50, 0.26), tone, smoothstep(0.02, 0.62, u)) * (1.0 - 0.22 * vein) * (0.72 + 0.42 * hollow); own = mix(own, tone * vec3(0.94, 0.58, 0.52), 0.45 * smoothstep(0.72, 1.0, max(u, abs(v)))); thin = 0.55; gloss = 0.15; shine = vec3(0.10, 0.07, 0.05) * (0.1 + 2.2 * vLevel) * vOpen; }
    else if (vPart.x < 3.5) { own = mix(vec3(0.98, 0.95, 0.84), vec3(0.96, 0.70, 0.24), smoothstep(0.84, 0.90, u)); thin = 0.6; shine = vec3(0.30, 0.18, 0.05) * smoothstep(0.84, 0.90, u) * (0.2 + 1.6 * vLevel); }
    else own = vec3(0.94, 0.92, 0.78);`,
};

function growBaobab(seed, high) {
  const random = buildRandom(seed), boughList = [], tuftList = [], V = (x, y, z) => new THREE.Vector3(x, y, z), crown = V(0, high * 0.66, 0);
  const grow = (from, way, long, thickAt, level, born, rise = 0) => {
    const steps = [26, 20, 12, 7][level], pointList = [], at = from.clone(), heading = way.clone().normalize(), turn = V(0, 0, 0);
    for (let number = 0; number <= steps; number += 1) {
      const share = number / steps; pointList.push({at: at.clone(), thick: thickAt(share), born: born + share * [0.25, 0.35, 0.22, 0.12][level]});
      turn.add(V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar([0.01, 0.24, 0.42, 0.5][level])).multiplyScalar(0.70); heading.add(turn); if (level === 0) heading.lerp(V(0, 1, 0), 0.5); heading.y += rise / steps; heading.normalize(); at.addScaledVector(heading, long / steps);
    }
    boughList.push({pointList, level, seed: random()});

    return pointList;
  };
  // the jar: broad at the ground, widest at a third, then drawn in under the crown
  const trunk = grow(V(0, -0.6, 0), V(0.03, 1, 0.02), high * 0.56, (s) => high * (0.108 + 0.030 * Math.exp(-(((s - 0.34) / 0.30) ** 2)) + 0.05 * Math.exp(-s * 14) - 0.066 * Math.max(0, (s - 0.62) / 0.38) ** 1.3), 0, 0), BOUGHS = 12;
  for (let bough = 0; bough < BOUGHS; bough += 1) {
    const share = bough / (BOUGHS - 1), start = trunk[Math.round(20 + share * 6)], round = bough * 2.39996 + random() * 0.4, thick = high * (0.040 - 0.010 * share), out = V(Math.cos(round), 0.35 + 1.0 * share * share, Math.sin(round)), main = grow(start.at.clone().addScaledVector(V(out.x, 0, out.z).normalize(), start.thick * 0.35), out, high * (0.46 - 0.10 * share) * (0.85 + 0.3 * random()), (s) => thick * (1 - 0.84 * s ** 0.8), 1, start.born, 0.9);
    for (let side = 0; side < 7; side += 1) {
      const place = main[Math.round(6 + side * 2.1)], next = main[Math.min(main.length - 1, Math.round(7 + side * 2.1))], along = next.at.clone().sub(place.at).normalize(), aside = V(-along.z, 0.25 + 0.6 * random(), along.x); if (side % 2) { aside.x *= -1; aside.z *= -1; }
      const branchThick = Math.max(0.06, place.thick * 0.55), branch = grow(place.at, along.multiplyScalar(0.7).add(aside), high * (0.155 - side * 0.008) * (0.8 + 0.4 * random()), (s) => branchThick * (1 - 0.82 * s), 2, place.born, 0.5);
      for (let twig = 0; twig < 4; twig += 1) {
        const from = branch[4 + twig * 2], twigThick = Math.max(0.035, from.thick * 0.5), end = grow(from.at, V(random() - 0.5, 0.5 * random(), random() - 0.5).normalize().add(from.at.clone().sub(branch[0].at).normalize().multiplyScalar(0.7)), high * (0.040 + 0.030 * random()), (s) => twigThick * (1 - 0.8 * s), 3, from.born);
        for (const spot of [3, 5, 7]) tuftList.push({at: end[spot].at, born: end[spot].born, isTip: spot === 7});
      }
    }
  }
  for (let number = 0; number < 9; number += 1) {
    const round = number / 9 * TAU + random() * 0.4, pointList = [];
    for (let step = 0; step <= 12; step += 1) { const share = step / 12, bent = round + Math.sin(share * 3 + number) * 0.25, far = high * (0.07 + share * (0.15 + 0.05 * random())); pointList.push({at: V(Math.cos(bent) * far, high * 0.075 * (1 - share) ** 2.2 - 0.25, Math.sin(bent) * far), thick: high * 0.036 * (1 - share) + 0.08, born: 0}); }
    boughList.push({pointList, level: 1, seed: random()});
  }

  return {boughList, tuftList, crown};
}

// `opens`: [the moment the first leaf comes, how long it takes until the last one does]; `blooms`: the same for the blossoms. `spotList` of what comes back: the blossoms
export function buildBaobab(air, light, {x, y = 0, z, turn = 0, high = 36, seed = 5, leaf = 0.036, perTuft = 7, blossoms = 90, opens = [0, 6], blooms = [0, 8], tones = [0x4f7a2a, 0x8c9c3a]}) {
  const {boughList, tuftList, crown} = growBaobab(seed, high), c = Math.cos(turn), s = Math.sin(turn), random = buildRandom(seed + 9), geometry = buildWoodGeometry(boughList, {folds: 0.45, twist: 0.06});
  const setSpot = ({at, born}, off, size, moments) => {
    const outward = at.clone().sub(crown).normalize(), way = Math.atan2(outward.x, outward.z) + (random() - 0.5) * 2.4, ax = at.x + (random() - 0.5) * off, ay = at.y + (random() - 0.5) * off, az = at.z + (random() - 0.5) * off;
    return {x: x + ax * c + az * s, y: y + ay, z: z - ax * s + az * c, size: high * size * (0.75 + 0.5 * random()), turn: -way - turn, way: moments[0] + moments[1] * Math.min(1, born * 0.8 + 0.25 * random()), seed: random(), tone: random()};
  };
  const wood = [1, -1].map((flip) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, stand: {value: new THREE.Vector4(x, y, z, turn)}, flip: {value: flip}, size: {value: high / 10}}, side: THREE.DoubleSide,
      vertexShader: `uniform vec4 stand; uniform float flip; attribute vec4 aMore; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() { float c = cos(stand.w), s = sin(stand.w); vec3 p = position, n = normal; vWorld = stand.xyz + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); vNormal_ = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); vWorld.y *= flip; vMore = aMore; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_FLOOR} uniform float flip, size; varying vec3 vWorld, vNormal_; varying vec4 vMore;
        void main() {
          if (flip < 0.0 && !isInFloor(vWorld)) discard; vec3 there = vWorld * vec3(1.0, flip, 1.0), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - there), n = normalize(vNormal_ + vec3(1e-6)); if (dot(n, view) < 0.0) n = -n;
          // smooth grey rose bark with long folds, like the skin of an old hand; both halves of the way round are alike, so no seam is seen
          vec2 at = vec2(abs(vMore.y - 0.5) * vMore.w, vMore.x / size); float bent = at.x + 0.35 * noise2(vec2(at.x * 0.8, at.y * 0.6)), fold = pow(abs(sin(bent * 2.6 + 1.3 * noise2(at * vec2(0.7, 0.35)))), 0.6), ring = smoothstep(0.02, 0.10, abs(fract(at.y * 0.8 + 0.5 * noise2(at * vec2(1.2, 0.5))) - 0.5)), grain = 0.62 * fold + 0.18 * ring + 0.20 * noise2(at * vec2(9.0, 3.0)); vec3 own = mix(vec3(0.24, 0.16, 0.14), vec3(0.66, 0.52, 0.45), grain);
          own = mix(own, vec3(0.74, 0.62, 0.50), 0.4 * smoothstep(0.55, 0.75, noise2(at * vec2(1.3, 0.8) + 7.0))); n = normalize(n + 0.30 * vec3(noise2(at * 4.0) - 0.5, 0.0, noise2(at * 4.0 + 5.0) - 0.5)); float edge = pow(1.0 - abs(dot(n, view)), 3.0);
          gl_FragColor = vec4(intoAir(lightIt(own, n, there) + own * edge * 0.6 * (colA + colB), vWorld), 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = flip < 0 ? -5 : 0;

    return mesh;
  });
  const leafList = tuftList.flatMap((tuft) => Array.from({length: perTuft}, () => setSpot(tuft, high * 0.028, leaf, opens))), low = tuftList.filter((tuft) => tuft.isTip).sort((one, two) => (one.at.y - two.at.y) - (Math.hypot(one.at.x, one.at.z) - Math.hypot(two.at.x, two.at.z)) * 0.8).slice(0, blossoms * 2), blossomList = low.filter((_, number) => number % 2 === 0).map((tuft) => setSpot({...tuft, at: tuft.at.clone().setY(tuft.at.y - high * 0.022)}, 0, 0.085, blooms));
  const leaves = buildPlants(air, LEAF, leafList, light, {isFine: false, tones, growing: 3, opening: [0.5, 3.5], world: RIVER}), flowers = buildPlants(air, BLOSSOM, blossomList, light, {tones: [0xf4e6cc, 0xf0cfc0], growing: 4, opening: [2, 8], world: RIVER});

  return {meshList: [...wood, ...leaves.meshList, ...flowers.meshList], spotList: blossomList, setLevels: flowers.setLevels};
}
