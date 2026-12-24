// Builds the small world of `tornado` out of simple parts: every part keeps its colour, what it is made of, and how it moves in the wind.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./tornado-light.js";

// What a part is made of, as its shader reads it
export const MADE = {plaster: 0, wood: 1, tiles: 2, window: 3, cloth: 4, stone: 5, straw: 6, metal: 7};

const spot = new THREE.Vector3(), matrix = new THREE.Matrix4(), tint = new THREE.Color();

export class Builder {
  constructor() { Object.assign(this, {place: [], normal: [], colour: [], made: [], turn: [], item: []}); }

  /** Adds a geometry. `turn`: [x, z, kind, number] a hinge the part turns about; `item`: four numbers of the thing it belongs to. */
  add(geometry, {at = [0, 0, 0], rotate = [0, 0, 0], size = [1, 1, 1], colour = 0xffffff, made = "plaster", turn = [0, 0, 0, 0], item = [0, 0, 0, 0], frame = null}) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    matrix.makeRotationFromEuler(new THREE.Euler(...rotate)).scale(new THREE.Vector3(...size)).setPosition(...at);
    if (frame) matrix.premultiply(frame);
    const upright = new THREE.Matrix3().getNormalMatrix(matrix), {position, normal} = flat.attributes;
    tint.set(colour);
    for (let n = 0; n < position.count; n += 1) {
      this.place.push(...spot.fromBufferAttribute(position, n).applyMatrix4(matrix));
      this.normal.push(...spot.fromBufferAttribute(normal, n).applyMatrix3(upright).normalize());
      this.colour.push(tint.r, tint.g, tint.b);
      this.made.push(MADE[made]);
      this.turn.push(...turn);
      this.item.push(...item);
    }
    return this;
  }

  box(at, size, look = {}) { return this.add(new THREE.BoxGeometry(1, 1, 1), {...look, at, size}); }

  // a gabled roof over a house: `size` its length along x, its height, its depth
  roof(at, [long, high, deep], look = {}) {
    const a = long / 2, b = deep / 2, thick = 0.12, corners = (s) => [[-a, 0, s * b], [a, 0, s * b], [a, high, 0], [-a, high, 0]];
    for (const s of [-1, 1]) {
      const [p, q, r, o] = corners(s), geometry = new THREE.BufferGeometry(), list = s > 0 ? [p, q, r, p, r, o] : [q, p, r, r, p, o];
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(list.flat(), 3));
      geometry.computeVertexNormals();
      this.add(geometry, {...look, at});
      const under = new THREE.BufferGeometry();
      under.setAttribute("position", new THREE.Float32BufferAttribute([...list].reverse().map(([x, y, z]) => [x, y - thick, z]).flat(), 3));
      under.computeVertexNormals();
      this.add(under, {...look, at, colour: 0x2a211b, made: "wood"});
    }
    return this;
  }

  // the wall under a gable
  gable(at, [high, deep], look = {}, way = 1) {
    const geometry = new THREE.BufferGeometry(), b = deep / 2;
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(way > 0 ? [0, 0, b, 0, 0, -b, 0, high, 0] : [0, 0, -b, 0, 0, b, 0, high, 0], 3));
    geometry.computeVertexNormals();
    return this.add(geometry, {...look, at});
  }

  finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.place, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute("aColour", new THREE.Float32BufferAttribute(this.colour, 3));
    geometry.setAttribute("aMade", new THREE.Float32BufferAttribute(this.made, 1));
    geometry.setAttribute("aTurn", new THREE.Float32BufferAttribute(this.turn, 4));
    geometry.setAttribute("aItem", new THREE.Float32BufferAttribute(this.item, 4));
    return geometry;
  }
}

/** The look of everything built. `moves`: GLSL that may change `p` (place) and `n` (normal) with `aTurn` and `aItem` at hand. */
export const makeBuiltMaterial = (uniforms, moves = "", head = "") => new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
  vertexShader: `${GLSL_NOISE} ${head} attribute vec3 aColour; attribute float aMade; attribute vec4 aTurn, aItem; varying vec3 vAt, vNormal_, vRest, vColour, vRestNormal; varying float vMade, vNumber;
    void main() {
      vec3 p = position, n = normal; vRest = position; vRestNormal = normal; vColour = aColour; vMade = aMade; vNumber = aTurn.w;
      ${moves}
      vec4 at = modelMatrix * vec4(p, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * n;
      gl_Position = projectionMatrix * viewMatrix * at;
    }`,
  fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uLamps, uShut; varying vec3 vAt, vNormal_, vRest, vColour, vRestNormal; varying float vMade, vNumber;
    void main() {
      vec3 n = normalize(vNormal_), r = vRest; if (dot(n, cameraPosition - vAt) < 0.0) n = -n;
      float far = distance(cameraPosition, vAt), near = smoothstep(110.0, 25.0, far);
      vec2 wall = abs(vRestNormal.x) > 0.6 ? r.zy : abs(vRestNormal.y) > 0.8 ? r.xz : r.xy;
      float grime = fbm(vec3(wall * 0.55, 2.0)), fine = mix(0.5, noise(vec3(wall * vec2(7.0, 7.0), 5.0)), near);
      vec3 albedo = vColour * (0.62 + grime * 0.65); float shine = 0.0; vec3 glow = vec3(0.0);
      if (vMade < 0.5) {                                                      // plaster: runs of rain, darker at the foot
        albedo *= 0.85 + 0.3 * noise(vec3(wall.x * 3.0, wall.y * 0.35, 8.0)); albedo *= mix(0.65, 1.0, smoothstep(0.0, 1.4, r.y + grime));
      } else if (vMade < 1.5) {                                               // boards
        float board = wall.x * 2.6, seam = smoothstep(0.42, 0.5, abs(fract(board) - 0.5)); float tone = hash(vec3(floor(board), 3.0, 1.0));
        float grain = noise(vec3(wall.x * 22.0, wall.y * 1.4 + tone * 9.0, 1.0));
        albedo *= (0.7 + tone * 0.5) * mix(1.0, 0.65 + grain * 0.6, near) * (1.0 - seam * 0.65 * near);
      } else if (vMade < 2.5) {                                               // tiles in rows
        float row = r.y * 3.4 + r.z * 0.0, inRow = fract(row), one = r.x * 2.6 + mod(floor(row), 2.0) * 0.5;
        albedo *= mix(1.0, (0.55 + 0.55 * inRow) * (0.75 + 0.5 * hash(vec3(floor(one), floor(row), 4.0))) * (1.0 - 0.4 * smoothstep(0.4, 0.5, abs(fract(one) - 0.5))), near); albedo = mix(albedo, vec3(0.1, 0.12, 0.05), smoothstep(0.58, 0.8, grime) * 0.6); shine = 0.15;
      } else if (vMade < 3.5) {                                               // a pane with a lamp behind it
        float on = step(hash(vec3(vNumber, 1.0, 2.0)), uLamps); vec2 g = abs(fract(wall * vec2(1.6, 1.3)) - 0.5);
        albedo = vec3(0.02, 0.025, 0.035); shine = 0.8; glow = vec3(1.0, 0.56, 0.2) * on * (0.75 + 0.5 * grime) * 1.25;
      } else if (vMade < 4.5) { albedo *= 0.85 + 0.3 * sin(wall.x * 9.0 + grime * 6.0) * near; }
      else if (vMade < 5.5) {                                                 // field stones
        vec2 cell = wall * vec2(1.5, 2.2) + vec2(mod(floor(wall.y * 2.2), 2.0) * 0.5, 0.0); vec2 g = abs(fract(cell) - 0.5);
        albedo *= (0.7 + 0.6 * hash(vec3(floor(cell), 7.0))) * (1.0 - 0.55 * smoothstep(0.38, 0.5, max(g.x, g.y)) * near);
      } else if (vMade < 6.5) { albedo *= 0.55 + 0.8 * noise(vec3(r * vec3(14.0, 3.0, 14.0))); } else { shine = 0.7; }
      albedo *= 0.85 + fine * 0.3;
      vec3 view = normalize(cameraPosition - vAt);
      vec3 colour = lit(albedo, n, vAt, 1.0) + glow + uKeyCol * pow(max(dot(n, normalize(uKeyDir + view)), 0.0), 40.0) * shine * 0.7 + airOf(reflect(-view, n)) * shine * 0.12;
      gl_FragColor = vec4(hazed(colour, vAt), 1.0);
    }`});
