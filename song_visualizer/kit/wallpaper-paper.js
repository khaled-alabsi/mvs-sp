// The living wall: silk paper on a finely cut plane that swells like ribs under skin, pushes out 64 stripes by their bands and holds a bulge
// that moves behind it; the wainscot, border and mouldings that swell with it; and the pieces of the print that turn and come off it.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {PLACES, TILE} from "./wallpaper-print.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

export const TAU = Math.PI * 2;
export const DADO = 1.3;                    // the height of the dark wood under the paper

// What every wall of the house shares: how far it has drawn breath, the bands, how much of the print has left
export function buildLiving() {
  return {uBreath: {value: 0}, uBands: {value: new Float32Array(64)}, uPipe: {value: 0}, uGlow: {value: 0}, uPeel: {value: 0}, uNight: {value: 0}};
}

const SWELL = `
  uniform float uBreath, uPipe; uniform float uBands[64];
  uniform vec4 uWall;      // half the width, the height, how much it breathes, how much its stripes push
  uniform vec4 uBulge;     // where the thing behind the paper is, how far it pushes, the turn of its lumps
  float pipeAt(vec2 p) {
    if (uWall.w <= 0.0) return 0.0;
    float at = (p.x / uWall.x * 0.5 + 0.5) * 64.0;
    if (at < 0.0 || at >= 64.0) return 0.0;
    float band = clamp(uBands[int(at)], 0.0, 1.0);
    float top = ${DADO.toFixed(2)} + 0.12 + pow(band, 1.5) * (uWall.y - ${DADO.toFixed(2)} - 0.55);
    float round_ = pow(max(sin(fract(at) * 3.14159265), 0.0), 0.6);
    float along = (1.0 - smoothstep(top - 0.1, top + 0.08, p.y)) * smoothstep(${DADO.toFixed(2)}, ${(DADO + 0.2).toFixed(2)}, p.y);
    return round_ * along * (0.35 + 0.65 * band);
  }
  float lumpAt(vec2 p) {
    if (uBulge.z <= 0.001) return 0.0;
    vec2 q = (p - uBulge.xy) / vec2(0.95, 0.56);
    float lump = exp(-pow(dot(q, q), 1.7));
    vec2 a = q - vec2(0.45 * cos(uBulge.w), 0.28 * sin(uBulge.w * 1.3)), b = q + vec2(0.5 * cos(uBulge.w * 0.7), 0.3 * cos(uBulge.w));
    lump = lump * 0.8 + 0.34 * exp(-dot(a, a) * 7.0) + 0.3 * exp(-dot(b, b) * 9.0);
    return lump * smoothstep(0.2, 0.9, p.y) * (1.0 - smoothstep(uWall.y - 0.4, uWall.y, p.y));
  }
  float swell(vec2 p) {
    float across = clamp(abs(p.x) / uWall.x, 0.0, 1.0);
    float seal = (1.0 - pow(across, 6.0)) * smoothstep(0.0, 1.5, p.y);
    float belly = 0.55 + 0.45 * sin(clamp(p.y / uWall.y, 0.0, 1.0) * 3.14159265) * (0.75 + 0.25 * cos(p.x * 1.1));
    float rib = pow(max(0.5 + 0.5 * cos((p.y + 0.5 * across * across) * 8.4), 0.0), 2.5) * smoothstep(0.02, 0.4, across);
    float out_ = uBreath * uWall.z * seal * (0.34 * belly + 0.085 * rib);
    out_ += uPipe * uWall.w * pipeAt(p);
    out_ += uBulge.z * lumpAt(p);
    return out_;
  }`;

const PROJECT = `
  vec4 wallPoint = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wallPoint = instanceMatrix * wallPoint;
  #endif
  vWall = wallPoint.xy;
  wallPoint.z += swell(wallPoint.xy);
  vec4 mvPosition = modelViewMatrix * wallPoint;
  gl_Position = projectionMatrix * mvPosition;`;

const HOLE = `
  uniform vec4 uHole;      // an arched opening: middle, half width, height where the arch springs, 0 for none or 1 + the height of its sill
  bool inHole(vec2 p) {
    if (uHole.w < -0.5) return length(p - uHole.xz) < uHole.y * (1.0 + 0.07 * sin(atan(p.y - uHole.z, p.x - uHole.x) * 9.0));     // a throat: round
    if (uHole.w < 0.5) return false;
    float x = p.x - uHole.x;
    return p.y > uHole.w - 1.0 && abs(x) < uHole.y && (p.y < uHole.z || length(vec2(x, p.y - uHole.z)) < uHole.y);
  }
  uniform vec4 uWall; uniform float uBands[64];
  // the bright bead at the head of each stripe
  float capAt(vec2 p) {
    float at = (p.x / uWall.x * 0.5 + 0.5) * 64.0;
    if (uWall.w <= 0.0 || at < 0.0 || at >= 64.0) return 0.0;
    float band = clamp(uBands[int(at)], 0.0, 1.0);
    float top = ${DADO.toFixed(2)} + 0.12 + pow(band, 1.5) * (uWall.y - ${DADO.toFixed(2)} - 0.55);
    float across = fract(at) * 2.0 - 1.0;
    float bead = length(vec2(across * 0.06, (p.y - top + 0.03 * across * across) * 0.62));      // a bud that stands upright
    return (1.0 - smoothstep(0.03, 0.056, bead)) * (0.55 + 0.45 * band);
  }`;

// Makes a material live on a wall. `uniforms` holds the house's and the wall's own; `paper` gives the bare silk under the print
function bend(material, uniforms, {bare, holed = true, flat = true, key}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (bare) shader.uniforms.uBare = {value: bare};
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${SWELL}\nvarying vec2 vWall; varying float vPipe, vLump;`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        {
          vec2 p = position.xy;
          #ifdef USE_INSTANCING
            p = (instanceMatrix * vec4(position, 1.0)).xy;
          #endif
          vPipe = pipeAt(p) * min(uPipe * uWall.w * 12.0, 1.0);
          vLump = lumpAt(p) * min(uBulge.z * 2.0, 1.0);
          ${flat ? `float e = 0.018;
          float dx = (swell(p + vec2(e, 0.0)) - swell(p - vec2(e, 0.0))) / (2.0 * e);
          float dy = (swell(p + vec2(0.0, e)) - swell(p - vec2(0.0, e))) / (2.0 * e);
          objectNormal = normalize(objectNormal - vec3(dx, dy, 0.0) * objectNormal.z);` : ""}
        }`)
      .replace("#include <project_vertex>", PROJECT)
      .replace("#include <worldpos_vertex>", "vec4 worldPosition = modelMatrix * wallPoint;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${HOLE}\nvarying vec2 vWall; varying float vPipe, vLump; uniform float uGlow, uPeel, uPipe, uNight;${bare ? " uniform sampler2D uBare;" : ""}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${holed ? "if (inHole(vWall)) discard;" : ""}`)
      .replace("#include <map_fragment>", bare ? `diffuseColor *= mix(texture2D(map, vMapUv), texture2D(uBare, vMapUv), uPeel);` : "#include <map_fragment>")
      // the stretched silk is dark round the foot of the lump and catches the light on its crown
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb *= 1.0 - 0.7 * smoothstep(0.0, 0.14, vLump) * (1.0 - smoothstep(0.14, 0.55, vLump)) + 0.45 * smoothstep(0.45, 1.0, vLump);
        ${bare ? `{                               // after the long night the green has gone out of the paper: it is violet, the gold and red stay
          vec3 c = diffuseColor.rgb;
          float green = smoothstep(0.0, 0.012, c.g - c.r) * uNight;
          diffuseColor.rgb = mix(c, vec3(c.g * 0.8 + c.r, c.r * 0.4 + c.g * 0.16, c.g * 1.35 + c.b * 0.3), green);
        }` : ""}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        #ifdef USE_METALNESSMAP
        {
          float gilt = texture2D(metalnessMap, vMetalnessMapUv).b;
          totalEmissiveRadiance += vec3(1.0, 0.56, 0.14) * vPipe * (0.13 + smoothstep(0.35, 0.85, gilt) * 0.65) * uGlow;
          totalEmissiveRadiance += vec3(1.0, 0.5, 0.11) * capAt(vWall) * uGlow * min(uPipe * 45.0, 1.0) * 1.4;
        }
        #endif`);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

function bendDepth(uniforms, map) {
  const material = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: map ?? null, alphaTest: map ? 0.5 : 0, side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${SWELL}\nvarying vec2 vWall;`)
      .replace("#include <project_vertex>", PROJECT);
  };
  material.customProgramCacheKey = () => (map ? "wall-depth-cut" : "wall-depth");
  return material;
}

export const paperMaterial = (maps, extra = {}) => new THREE.MeshStandardMaterial({map: maps.map, normalMap: maps.normalMap,
  roughnessMap: maps.finishMap, metalnessMap: maps.finishMap, roughness: 1, metalness: 1, envMapIntensity: 1.15, ...extra});

const plane = (x0, x1, y0, y1, z, across, up, tileWide, tileHigh, shiftX = 0) => {
  const geometry = new THREE.PlaneGeometry(x1 - x0, y1 - y0, across, up).translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  const position = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let k = 0; k < position.count; k += 1) uv.setXY(k, (position.getX(k) - shiftX) / tileWide, (tileHigh === null ? (position.getY(k) - y0) / (y1 - y0) : position.getY(k) / tileHigh));
  return geometry;
};

// The frame of a panel: a moulding that runs round a rectangle with soft corners
function frame(wide, high, thick) {
  const path = new THREE.CurvePath();
  const x = wide / 2, y = high / 2, r = 0.05;
  const corners = [[-x + r, -y, x - r, -y, x, -y, x, -y + r], [x, -y + r, x, y - r, x, y, x - r, y], [x - r, y, -x + r, y, -x, y, -x, y - r], [-x, y - r, -x, -y + r, -x, -y, -x + r, -y]];
  for (const [ax, ay, bx, by, cx, cy, dx, dy] of corners) {
    path.add(new THREE.LineCurve3(new THREE.Vector3(ax, ay, 0), new THREE.Vector3(bx, by, 0)));
    path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(bx, by, 0), new THREE.Vector3(cx, cy, 0), new THREE.Vector3(dx, dy, 0)));
  }
  return new THREE.TubeGeometry(path, 96, thick, 8, true);
}

// A wall of the house. Its own measure: x along it from -wide/2 to wide/2, y up from the floor, z out into the room.
export function buildWall(house, {wide, high, paper, border, wood, mark = null, markAt = 0, hole = null, breathes = 1, pipes = 0, panels = true}) {
  const group = new THREE.Group();
  const own = {uWall: {value: new THREE.Vector4(wide / 2, high, breathes, pipes)}, uBulge: {value: new THREE.Vector4(0, 2, 0, 0)},
    uHole: {value: hole ? new THREE.Vector4(hole.x, hole.half, hole.spring, 1 + (hole.bottom ?? 0)) : new THREE.Vector4(0, 0, 0, 0)}};
  const uniforms = {...house, ...own};
  const depth = bendDepth(uniforms);
  const add = (geometry, material, shadow = false) => {
    const part = new THREE.Mesh(geometry, material);
    part.receiveShadow = true;
    part.castShadow = shadow;
    part.customDepthMaterial = depth;
    part.frustumCulled = false;
    group.add(part);
    return part;
  };

  const paperOne = bend(paperMaterial(paper), uniforms, {bare: paper.bare, key: "wall-paper"});
  add(plane(-wide / 2, wide / 2, 0, high, 0, Math.round(wide * 58), Math.round(high * 30), TILE.wide, TILE.high, -wide / 2), paperOne);
  const borderOne = bend(paperMaterial(border), uniforms, {key: "wall-gilt"});
  add(plane(-wide / 2, wide / 2, high - 0.52, high - 0.16, 0.014, Math.round(wide * 26), 10, 1.44, null, -wide / 2), borderOne);
  if (mark) add(plane(markAt - 0.34, markAt + 0.34, high - 0.47, high - 0.215, 0.03, 40, 10, 0.68, null, markAt - 0.34), bend(paperMaterial(mark), uniforms, {key: "wall-gilt"}));

  if (wood) {
    const woodOne = bend(paperMaterial(wood, {envMapIntensity: 0.7}), uniforms, {key: "wall-gilt"});
    const giltOne = bend(new THREE.MeshStandardMaterial({color: 0xb98a3c, metalness: 0.9, roughness: 0.36, envMapIntensity: 1.2}), uniforms, {key: "wall-metal"});
    const parts = [];
    const bar = (y, tall, deep, x0 = -wide / 2, x1 = wide / 2) => parts.push(new THREE.BoxGeometry(x1 - x0, tall, deep, Math.round((x1 - x0) * 14), 2, 1).translate((x0 + x1) / 2, y, deep / 2));
    // the pieces of wainscot left and right of an opening
    const runList = hole && (hole.bottom ?? 0) < DADO ?[[-wide / 2, hole.x - hole.half], [hole.x + hole.half, wide / 2]] : [[-wide / 2, wide / 2]];
    const beads = [];
    for (const [x0, x1] of runList) {
      if (x1 - x0 < 0.3) continue;
      add(plane(x0, x1, 0, DADO, 0.02, Math.round((x1 - x0) * 24), 26, 1.1, 2.2), woodOne);
      bar(0.11, 0.22, 0.09, x0, x1);
      bar(0.245, 0.05, 0.11, x0, x1);
      bar(DADO, 0.085, 0.12, x0, x1);
      bar(DADO - 0.085, 0.035, 0.075, x0, x1);
      if (panels) {
        const count = Math.max(1, Math.round((x1 - x0) / 1.25));
        const each = (x1 - x0) / count;
        for (let k = 0; k < count; k += 1) {
          const x = x0 + (k + 0.5) * each;
          parts.push(new THREE.BoxGeometry(each - 0.42, 0.55, 0.05, 12, 10, 1).translate(x, 0.73, 0.035));
          parts.push(frame(each - 0.27, 0.72, 0.028).translate(x, 0.73, 0.045));
          beads.push(frame(each - 0.36, 0.63, 0.007).translate(x, 0.73, 0.062));
        }
      }
      beads.push(new THREE.CylinderGeometry(0.014, 0.014, x1 - x0, 8, Math.round((x1 - x0) * 14)).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, DADO + 0.05, 0.115));
    }
    // the cornice under the ceiling, with its row of small teeth
    bar(high - 0.11, 0.09, 0.16);
    bar(high - 0.035, 0.07, 0.24);
    for (let x = -wide / 2 + 0.08; x < wide / 2; x += 0.13) parts.push(new THREE.BoxGeometry(0.06, 0.07, 0.08).translate(x, high - 0.185, 0.07));
    beads.push(new THREE.CylinderGeometry(0.016, 0.016, wide, 8, Math.round(wide * 14)).rotateZ(Math.PI / 2).translate(0, high - 0.54, 0.035));
    const merged = mergeGeometries(parts);
    const uv = merged.attributes.uv, position = merged.attributes.position;
    for (let k = 0; k < uv.count; k += 1) uv.setXY(k, position.getY(k) * 0.9 + position.getZ(k), position.getX(k) * 0.45);
    add(merged, woodOne, true);
    add(mergeGeometries(beads), giltOne);
  }
  group.living = own;
  return group;
}

// How far a wall stands out at a point of its measure, for the things that hang on it: the same swell as in the shader, without the bulge
export function swellAt(wall, breath, x, y) {
  const {x: half, y: high, z: breathes} = wall.living.uWall.value;
  const across = clamp(Math.abs(x) / half);
  const seal = (1 - across ** 6) * smooth(0, 1.5, y);
  const belly = 0.55 + 0.45 * Math.sin(clamp(y / high) * Math.PI) * (0.75 + 0.25 * Math.cos(x * 1.1));
  return breath * breathes * seal * (0.34 * belly + 0.05);
}

// ---- the print as things of its own ----
const FLAT = new THREE.Matrix4().makeScale(0, 0, 0);

// A thin sheet cut to a piece's room, cupped by `cup`; `flip` mirrors it
function sheet(piece, flip, cup = 0) {
  const paint = TILE.wide / TILE.pixelWide;
  const geometry = new THREE.PlaneGeometry(piece.wide * paint, piece.high * paint, 6, 8)
    .translate((piece.wide / 2 - piece.x) * paint, (piece.y - piece.high / 2) * paint, 0);
  const position = geometry.attributes.position;
  for (let k = 0; k < position.count; k += 1) {
    const x = position.getX(k), y = position.getY(k);
    position.setZ(k, cup * (x * x * 3.2 - y * y * 0.9 + Math.abs(x) * 0.18));
    if (flip < 0) position.setX(k, -x);
  }
  if (flip < 0) {
    const index = geometry.index.array;
    for (let k = 0; k < index.length; k += 3) [index[k], index[k + 1]] = [index[k + 1], index[k]];
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Where every piece of the print lies on a wall of this size: [{name, x, y, turn, size, flip}] in the wall's measure
function placeOnWall(wide, high, hole) {
  const list = [];
  const paint = TILE.wide / TILE.pixelWide;
  for (let i = 0; i < Math.ceil(wide / TILE.wide); i += 1) {
    for (let j = 0; j < Math.ceil(high / TILE.high); j += 1) {
      for (const place of PLACES) {
        const wrapX = (place.x + TILE.pixelWide) % TILE.pixelWide, wrapY = (place.y + TILE.pixelHigh) % TILE.pixelHigh;
        const x = -wide / 2 + i * TILE.wide + wrapX * paint, y = (j + 1) * TILE.high - wrapY * paint;
        if (x < -wide / 2 + 0.12 || x > wide / 2 - 0.12 || y < DADO + 0.14 || y > high - 0.66) continue;
        if (hole && Math.abs(x - hole.x) < hole.half + 0.15 && y < hole.spring + hole.half + 0.15 && y > (hole.bottom ?? 0) - 0.2) continue;
        list.push({name: place.name, x, y, turn: place.turn, size: place.size, flip: place.flip});
      }
    }
  }
  return list;
}

// The pieces of one wall. The birds' heads are always there; all the others wait until they stir or come away.
export function buildPrint(house, wall, pieces, {wide, high, hole = null, seed = 1}) {
  const random = buildRandom(seed);
  const uniforms = {...house, ...wall.living};
  const list = placeOnWall(wide, high, hole).map((place) => ({...place, delay: random(), out: random(), up: random(), spin: random(), grow: random(), mark: random()}));
  const meshList = [];
  const build = (name, flip, cup, members) => {
    if (!members.length) return null;
    const piece = pieces[name];
    const material = bend(paperMaterial(piece, {alphaTest: 0.5, side: THREE.DoubleSide, envMapIntensity: 1.3}), uniforms, {holed: false, flat: false, key: "wall-piece"});
    const mesh = new THREE.InstancedMesh(sheet(piece, flip, cup), material, members.length);
    mesh.customDepthMaterial = bendDepth(uniforms, piece.map);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    wall.add(mesh);
    return mesh;
  };
  for (const name of ["leaf", "fruit", "body", "head", "face"]) {
    for (const flip of [1, -1]) {
      const from = name === "face" ? "head" : name;
      const members = list.filter((one) => one.name === from && one.flip === flip);
      const cup = name === "leaf" ? 0.55 : name === "fruit" ? 0.35 : 0.12;
      const mesh = build(name, flip, cup, members);
      if (mesh) meshList.push({mesh, members, name});
    }
  }
  const object = new THREE.Object3D();
  const turn = new THREE.Quaternion(), tilt = new THREE.Quaternion(), euler = new THREE.Euler();

  return {
    list,
    // lift: 0 the print lies on the wall, 1 it stands in the room. look: 0 the birds look along, 1 they all look out.
    // stir(place): how far one piece moves by itself. keep: a tube of air [x, y] that lifted pieces leave free for the eye.
    set(t, {lift = 0, look = 0, deep = 3.2, keep = null, stir = null, hang = null} = {}) {
      for (const {mesh, members, name} of meshList) {
        const isHead = name === "head" || name === "face";
        mesh.visible = isHead || lift > 0.001 || !!stir || !!hang;
        if (!mesh.visible) continue;
        members.forEach((place, number) => {
          const up = smooth(0, 1, clamp(lift * 1.7 - place.delay * 0.7));
          const moved = stir ? stir(place) : 0;
          const hung = hang && hang(place);
          const faced = name === "face" ? look > 0.5 : name === "head" ? look <= 0.5 : true;
          if (!faced || (!isHead && up <= 0.001 && moved <= 0.001 && !hung)) { mesh.setMatrixAt(number, FLAT); return; }
          let x = place.x, y = place.y, z = 0.008 + (isHead ? 0.004 : 0) + moved * 0.09;
          euler.set(0, 0, -place.turn * (hung ? 1 : 1) + (hung ? Math.PI : 0));
          turn.setFromEuler(euler);
          let size = place.size;
          if (up > 0) {
            const reach = Math.pow(place.out, 1.4) * deep;
            z += up * (0.12 + reach);
            x += up * Math.sin(t * 0.5 + place.spin * TAU) * 0.22;
            y += up * ((place.up - 0.5) * 0.9 + Math.sin(t * 0.7 + place.delay * TAU) * 0.1);
            if (keep) {
              const dx = x - keep[0], dy = y - keep[1];
              const near = Math.hypot(dx, dy) || 1;
              const push = Math.max(0, 1 - near / 1.25) * 1.3 * up;
              x += dx / near * push;
              y += dy / near * push;
            }
            y = Math.max(0.25, y);
            size *= 1 + up * (0.25 + place.grow * (name === "leaf" ? 1.7 : 0.7));
            euler.set(Math.sin(t * 0.8 + place.spin * 9) * 0.45 * up + (place.up - 0.5) * 1.1 * up, (place.spin - 0.5) * 2.2 * up + Math.sin(t * 0.6 + place.delay * 7) * 0.3 * up,
              (place.grow - 0.5) * 0.9 * up);
            tilt.setFromEuler(euler);
            turn.premultiply(tilt);
          }
          if (moved > 0 && !isHead) {
            euler.set(0, moved * Math.PI * 0.92, 0);
            tilt.setFromEuler(euler);
            turn.multiply(tilt);
            z += moved * 0.05;
          }
          // a head that turns grows thin and comes back as a face
          const squeeze = isHead ? Math.max(0.12, Math.abs(Math.cos(clamp(look) * Math.PI))) : 1;
          object.position.set(x, y, z);
          object.quaternion.copy(turn);
          object.scale.set(size * squeeze, size * (name === "face" ? mix(1, 1.12, smooth(0.5, 1, look)) : 1), size);
          object.updateMatrix();
          mesh.setMatrixAt(number, object.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
