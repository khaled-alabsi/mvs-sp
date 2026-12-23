// The heart: a smooth heart with real depth, covered with small hand set mirror tiles, broken into pieces whose seams are filled with gold.
// The tiles are one instanced mesh, placed anew for each moment, so they can leave the heart, take another shape and come back.
import * as THREE from "three";
import {clamp, smooth} from "./song.js";

export const HEART_SIZE = 4.6;        // of one unit of the heart's formula in the world: about 10.5 wide and high, 6 deep
const LIFT = 0.12;                    // the formula's middle lies this far above its zero
export const TILE = 0.31;             // the side of a mirror tile
const PIECES = 15;                    // the heart breaks into so many
const SEAM = 0.17;                    // half the width of a seam, in world units

const fieldAt = (x, y, z) => { const core = x * x + 2.25 * z * z + y * y - 1; return core * core * core - x * x * y * y * y - 0.1125 * z * z * y * y * y; };

// The point of the heart's skin in the direction `way` from its middle, in world units
export function findSkin(way, out = new THREE.Vector3()) {
  let low = 0, high = 0.05;
  while (high < 2 && fieldAt(way.x * high, way.y * high + LIFT, way.z * high) < 0) { low = high; high += 0.04; }
  for (let step = 0; step < 16; step += 1) {
    const half = (low + high) / 2;
    if (fieldAt(way.x * half, way.y * half + LIFT, way.z * half) < 0) low = half; else high = half;
  }
  return out.copy(way).multiplyScalar(low * HEART_SIZE);
}

export function findNormal(point, out = new THREE.Vector3()) {
  const x = point.x / HEART_SIZE, y = point.y / HEART_SIZE + LIFT, z = point.z / HEART_SIZE, step = 0.002;
  return out.set(fieldAt(x + step, y, z) - fieldAt(x - step, y, z), fieldAt(x, y + step, z) - fieldAt(x, y - step, z),
                 fieldAt(x, y, z + step) - fieldAt(x, y, z - step)).normalize();
}

// The pieces: each owns the skin nearest to its own direction. The directions are bent by waves, so no break runs straight
function buildPieces(random) {
  const seedList = [];
  for (let number = 0; number < PIECES; number += 1) {
    const y = 1 - (number + 0.5) * (2 / PIECES);
    const round = number * 2.39996 + random() * 0.7;
    const flat = Math.sqrt(1 - y * y);
    seedList.push(new THREE.Vector3(Math.cos(round) * flat + (random() - 0.5) * 0.3, y + (random() - 0.5) * 0.3, Math.sin(round) * flat + (random() - 0.5) * 0.3).normalize());
  }
  const bent = new THREE.Vector3();
  // Which piece a direction belongs to, and how far from the nearest seam, in world units
  return {seedList, read(way) {
    bent.set(way.x + 0.09 * Math.sin(way.y * 9 + way.z * 4) + 0.035 * Math.sin(way.z * 23 + way.y * 17),
             way.y + 0.09 * Math.sin(way.z * 8 + way.x * 5) + 0.035 * Math.sin(way.x * 21 + way.z * 19),
             way.z + 0.09 * Math.sin(way.x * 7 + way.y * 6) + 0.035 * Math.sin(way.y * 25 + way.x * 15)).normalize();
    let first = 9, second = 9, piece = 0;
    seedList.forEach((seed, number) => {
      const angle = Math.acos(clamp(bent.dot(seed), -1, 1));
      if (angle < first) { second = first; first = angle; piece = number; }
      else if (angle < second) second = angle;
    });
    return {piece, seam: (second - first) * 0.5 * HEART_SIZE};
  }};
}

// Rows of places on the skin, set by hand as it were: none nearer to another than a tile
function setTiles(pieces, random) {
  const candidateList = [];
  const way = new THREE.Vector3();
  for (let number = 0; number < 70000; number += 1) {
    const y = 1 - (number + 0.5) / 35000;
    const round = number * 2.39996;
    const flat = Math.sqrt(1 - y * y);
    candidateList.push(findSkin(way.set(Math.cos(round) * flat, y, Math.sin(round) * flat)).clone());
  }
  const rowOf = (point) => Math.round(point.y / (TILE * 1.08));
  candidateList.sort((one, two) => rowOf(two) - rowOf(one) || Math.atan2(one.z, one.x) - Math.atan2(two.z, two.x));
  const cells = new Map();
  const least = TILE * 1.06;
  const key = (x, y, z) => `${x},${y},${z}`;
  const tileList = [];
  for (const point of candidateList) {
    const [cx, cy, cz] = [point.x, point.y, point.z].map((value) => Math.floor(value / least));
    let isFree = true;
    for (let dx = -1; dx <= 1 && isFree; dx += 1) for (let dy = -1; dy <= 1 && isFree; dy += 1) for (let dz = -1; dz <= 1 && isFree; dz += 1) {
      isFree = !(cells.get(key(cx + dx, cy + dy, cz + dz)) ?? []).some((other) => other.distanceToSquared(point) < least * least);
    }
    if (!isFree) continue;
    const cell = key(cx, cy, cz);
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell).push(point);
    const read = pieces.read(way.copy(point).normalize());
    if (read.seam < SEAM + TILE * 0.3) continue;                      // the gold shows here
    const normal = findNormal(point);
    const side = new THREE.Vector3(0, 1, 0).cross(normal);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    const up = normal.clone().cross(side);
    // Hand set: each tile leans a little its own way, so each mirrors another spot of the room
    const lean = new THREE.Vector3((random() - 0.5) * 0.17, (random() - 0.5) * 0.17, (random() - 0.5) * 0.17);
    const front = normal.clone().add(lean).normalize();
    side.copy(up.clone().cross(front)).normalize();
    up.copy(front.clone().cross(side));
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, front));
    tileList.push({home: point.clone().addScaledVector(normal, 0.07), normal, turn, piece: read.piece, chance: random()});
  }
  return tileList;
}

// One cut mirror: a flat face with four slanted edges, each catching another light
export function buildTileShape(size = TILE, thick = 0.09) {
  const out = size / 2, in_ = size * 0.36;
  const front = [[-in_, -in_, thick / 2], [in_, -in_, thick / 2], [in_, in_, thick / 2], [-in_, in_, thick / 2]];
  const back = [[-out, -out, -thick / 2], [out, -out, -thick / 2], [out, out, -thick / 2], [-out, out, -thick / 2]];
  const quadList = [front];
  for (let side = 0; side < 4; side += 1) quadList.push([back[side], back[(side + 1) % 4], front[(side + 1) % 4], front[side]]);
  quadList.push([back[1], back[0], back[3], back[2]]);
  const places = [];
  for (const [a, b, c, d] of quadList) places.push(...a, ...b, ...c, ...a, ...c, ...d);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The body under the tiles: dark red lacquer, and along every seam a raised bead of gold
function buildCore(pieces) {
  const geometry = new THREE.SphereGeometry(1, 420, 280);
  const places = geometry.attributes.position;
  const seamList = new Float32Array(places.count);
  const pieceList = new Float32Array(places.count);
  const way = new THREE.Vector3(), point = new THREE.Vector3(), normal = new THREE.Vector3();
  for (let number = 0; number < places.count; number += 1) {
    way.fromBufferAttribute(places, number).normalize();
    findSkin(way, point);
    findNormal(point, normal);
    const {seam, piece} = pieces.read(way);
    pieceList[number] = piece;
    const bead = seam < SEAM ? Math.sqrt(1 - (seam / SEAM) ** 2) : 0;
    point.addScaledVector(normal, -0.13 + bead * 0.26);
    places.setXYZ(number, point.x, point.y, point.z);
    seamList[number] = Math.min(seam, 2);
  }
  geometry.setAttribute("aSeam", new THREE.BufferAttribute(seamList, 1));
  geometry.setAttribute("aPiece", new THREE.BufferAttribute(pieceList, 1));
  geometry.computeVertexNormals();
  const uniforms = {fill: {value: 1}, open: {value: 0}, pulse: {value: 0}, inside: {value: 0}, beatTime: {value: 0}, missing: {value: -1}};
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 1, roughness: 0.25, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "attribute float aSeam, aPiece; varying float vSeam, vPiece; varying vec3 vPlace;\n" + shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n vSeam = aSeam; vPiece = aPiece; vPlace = position;");
    shader.fragmentShader = "uniform float fill, open, pulse, inside, beatTime, missing; varying float vSeam, vPiece; varying vec3 vPlace;\n" + shader.fragmentShader
      // The gold runs in from the lower tip and climbs; seen from inside, the middle of each seam stands open
      .replace("#include <color_fragment>", `#include <color_fragment>
        float line = 1.0 - smoothstep(${(SEAM * 0.88).toFixed(3)}, ${SEAM.toFixed(3)}, vSeam);
        float reach = -6.0 + fill * 13.0 + 0.5 * sin(vPlace.x * 2.3 + vPlace.z * 3.1);
        float gold = line * step(vPlace.y, reach);
        float front = line * smoothstep(1.1, 0.0, abs(vPlace.y - reach)) * step(fill, 0.995) * step(0.005, fill);
        // From inside, the seams stand wide open to the room, with a broad rim of gold each
        float gap = 0.11 + open * 0.18;
        if (inside > 0.5) {
          // One whole piece is out: the gap the eye looks through
          if (vSeam < gap || abs(vPiece - missing) < 0.5) discard;
          gold = 1.0 - smoothstep(gap + 0.09, gap + 0.11, vSeam);
        }
        diffuseColor.rgb = mix(vec3(0.085, 0.006, 0.022), vec3(1.0, 0.64, 0.2), gold);
        // and the inner side is lined with small mirrors too, set in rows that lean
        vec3 cell = vPlace * 2.3 + 0.35 * sin(vPlace.yzx * 1.7);
        float chance = fract(sin(dot(floor(cell), vec3(12.99, 78.23, 37.71))) * 43758.5453);
        vec3 edge3 = abs(fract(cell) - 0.5);
        float joint = smoothstep(0.43, 0.49, max(edge3.x, max(edge3.y, edge3.z)));
        float lining = inside * (1.0 - gold);
        vec3 tint = chance < 0.55 ? vec3(0.75, 0.8, 0.95) : chance < 0.7 ? vec3(1.0, 0.7, 0.3) : chance < 0.85 ? vec3(1.0, 0.35, 0.55) : vec3(0.3, 0.85, 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, tint * (0.14 + chance * 0.38) * (1.0 - joint * 0.85), lining);`)
      .replace("#include <metalness_fragment>", "float metalnessFactor = mix(0.25, 1.0, max(gold, inside));")
      .replace("#include <roughnessmap_fragment>", `float ripple = sin(vPlace.x * 17.0 + sin(vPlace.y * 11.0)) * sin(vPlace.z * 19.0 + vPlace.y * 7.0);
        float roughnessFactor = mix(0.42, 0.2 + 0.12 * ripple, gold);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float heat = smoothstep(${(SEAM * 0.8).toFixed(3)}, 0.0, vSeam);
        totalEmissiveRadiance += gold * vec3(1.0, 0.36, 0.06) * (0.07 + heat * heat * (0.18 + pulse * 1.3 + open * 0.8)) * (1.0 - inside * 0.75);
        totalEmissiveRadiance += front * vec3(1.0, 0.55, 0.15) * 2.2;
        totalEmissiveRadiance += (1.0 - gold) * (1.0 - inside) * vec3(0.5, 0.03, 0.12) * (0.08 + 0.2 * pulse) * smoothstep(1.4, 0.2, vSeam);
        float twinkle = pow(0.5 + 0.5 * sin(chance * 80.0 + beatTime * 3.0), 12.0);
        totalEmissiveRadiance += lining * diffuseColor.rgb * (0.12 + twinkle * (0.5 + pulse));`);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "core";
  return {mesh, material, uniforms};
}

const SILVER = [0.86, 0.89, 0.95];
const TINTS = [SILVER, SILVER, SILVER, SILVER, [1.0, 0.78, 0.42], [1.0, 0.56, 0.66], [0.5, 0.92, 0.94], [0.74, 0.6, 1.0]];

export function buildHeart(random) {
  const pieces = buildPieces(random);
  const tileList = setTiles(pieces, random);
  const count = tileList.length;
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, metalness: 1, roughness: 0.06, envMapIntensity: 1.35});
  const tiles = new THREE.InstancedMesh(buildTileShape(), material, count);
  tiles.frustumCulled = false;
  const colour = new THREE.Color();
  tileList.forEach((tile, number) => {
    const tint = TINTS[Math.floor(tile.chance * TINTS.length)];
    const shade = 0.8 + random() * 0.2;
    tiles.setColorAt(number, colour.setRGB(tint[0] * shade, tint[1] * shade, tint[2] * shade));
  });
  const core = buildCore(pieces);
  const group = new THREE.Group();
  const turner = new THREE.Group();          // the core turns with it; the tiles are placed in the world's own places
  turner.add(core.mesh);
  group.add(turner, tiles);

  const placeList = tileList.map(() => new THREE.Vector3());
  const quaternionList = tileList.map(() => new THREE.Quaternion());
  const home = new THREE.Vector3(), normal = new THREE.Vector3(), lift = new THREE.Vector3(), bend = new THREE.Vector3(), target = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3();
  const spin = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(), matrix = new THREE.Matrix4();
  const formTurn = new THREE.Quaternion(), formSize = new THREE.Vector3();

  // `turn`: the angle round the chain. `open`: the pieces stand so far off, and light comes out. `gone`: 0 the heart is whole, 1 every
  // tile has reached its place in `form`. `fill`: how far the gold has run into the seams. `missing`: a piece that is out of the heart
  const show = (t, {at, turn = 0, open = 0, pulse = 0, gone = 0, form = null, formAt = 0, fill = 1, size = 1, inside = false, lone = -1, missing = -1}) => {
    spin.setFromAxisAngle(up, turn);
    turner.position.copy(at);                  // the tiles hold their height in their own places
    turner.quaternion.copy(spin);
    turner.scale.setScalar(size * (1 - smooth(0.02, 0.3, gone)) + 1e-4);
    core.mesh.visible = gone < 0.3 && lone < 0;
    Object.assign(core.uniforms.fill, {value: fill});
    core.uniforms.open.value = open;
    core.uniforms.pulse.value = pulse;
    core.uniforms.inside.value = inside ? 1 : 0;
    core.uniforms.beatTime.value = t;
    core.uniforms.missing.value = missing;
    for (let number = 0; number < count; number += 1) {
      const tile = tileList[number];
      const seed = pieces.seedList[tile.piece];
      home.copy(tile.home).addScaledVector(seed, open * 0.5 * (0.6 + ((tile.piece * 7) % 5) * 0.2)).multiplyScalar(size).applyQuaternion(spin);
      normal.copy(tile.normal).applyQuaternion(spin);
      const turnNow = quaternionList[number].copy(spin).multiply(tile.turn);
      const place = placeList[number].copy(home);
      one.setScalar(size);
      if (gone > 0 && form) {
        // The mirrors leave the heart in streams and follow each other along one curved way, to land one after the other
        const {id, rank} = form.stream(number);
        const share = smooth(0, 1, clamp((gone - rank * 0.46 - (id % 3) * 0.03) / 0.48));
        if (share > 0) {
          form.read(number, formAt, target, formTurn, formSize);
          form.bend(id, bend);
          const rest = 1 - share;
          if (form.ends) {
            // One narrow river for each stream: the mirror joins its stream's way, rides in it, and steps out to its own spot
            form.ends(id, from, to);
            from.multiplyScalar(size).applyQuaternion(spin);
            lift.copy(from).multiplyScalar(2.6);
            const leave = 1 - smooth(0, 0.3, share), land = smooth(0.7, 1, share), ride = Math.sin(Math.PI * share);
            place.sub(from).multiplyScalar(leave).addScaledVector(from, rest * rest * rest).addScaledVector(lift, 3 * rest * rest * share)
                 .addScaledVector(bend, 3 * rest * share * share).addScaledVector(to, share * share * share).addScaledVector(target.sub(to), land);
            target.add(to);
            place.x += (tile.chance - 0.5) * 0.55 * ride;
            place.y += (((tile.chance * 7.3) % 1) - 0.5) * 0.55 * ride;
            one.multiplyScalar(1 - 0.2 * ride);
          } else {
            lift.copy(home).addScaledVector(normal, 3.5);
            bend.x += (tile.chance - 0.5) * 0.7;
            place.multiplyScalar(rest * rest * rest).addScaledVector(lift, 3 * rest * rest * share).addScaledVector(bend, 3 * rest * share * share).addScaledVector(target, share * share * share);
          }
          turnNow.slerp(formTurn, smooth(0.15, 0.85, share));
          one.lerp(formSize, smooth(0.55, 1, share));
        }
      }
      // The last tile alone hangs at the middle, far larger than on the heart
      if (lone >= 0) {
        one.setScalar(number === lone ? 4.5 : 0);
        if (number === lone) { place.set(0, 0, 0); turnNow.copy(spin); }
      }
      // The piece that is out has left the heart
      if (missing === tile.piece) one.setScalar(0);
      place.add(at);
      one.set(Math.max(one.x, 1e-4), Math.max(one.y, 1e-4), Math.max(one.z, 1e-4));
      tiles.setMatrixAt(number, matrix.compose(place, turnNow, one));
    }
    tiles.instanceMatrix.needsUpdate = true;
  };
  // Where a tile is now and which way its mirror looks
  const readTile = (number, place, front) => {
    place.copy(placeList[number]);
    front.set(0, 0, 1).applyQuaternion(quaternionList[number]);
  };

  // A long seam on the side the heart faces: points on the skin where two pieces meet, for the eye to run along
  const findSeam = () => {
    const first = pieces.seedList.reduce((best, seed, number) => (seed.z - Math.abs(seed.y) * 0.5 > pieces.seedList[best].z - Math.abs(pieces.seedList[best].y) * 0.5 ? number : best), 0);
    const second = pieces.seedList.reduce((best, seed, number) => (number !== first && (best < 0 || seed.distanceTo(pieces.seedList[first]) < pieces.seedList[best].distanceTo(pieces.seedList[first])) ? number : best), -1);
    const a = pieces.seedList[first], b = pieces.seedList[second];
    const middle = a.clone().add(b).normalize(), across = b.clone().sub(a).normalize(), run = new THREE.Vector3().crossVectors(middle, across).normalize();
    const way = new THREE.Vector3();
    let offset = 0;
    return Array.from({length: 25}, (_, step) => {
      // Stay with the seam: of the places near the last one, the one nearest to the break
      let best = offset, least = 9;
      for (let shift = -0.07; shift <= 0.07; shift += 0.007) {
        const seam = pieces.read(way.copy(middle).addScaledVector(run, (step - 12) * 0.032).addScaledVector(across, offset + shift).normalize()).seam;
        if (seam < least) { least = seam; best = offset + shift; }
      }
      offset = best;
      return findSkin(way.copy(middle).addScaledVector(run, (step - 12) * 0.032).addScaledVector(across, offset).normalize()).clone();
    });
  };

  return {group, tiles, core, tileList, count, show, readTile, placeList, findSeam, seedList: pieces.seedList, setEnvironment(texture) {
    material.envMap = texture;
    core.material.envMap = texture;
    material.needsUpdate = core.material.needsUpdate = true;
  }};
}
