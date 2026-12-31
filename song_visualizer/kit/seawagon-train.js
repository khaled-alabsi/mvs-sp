// The train of Slow Train Across the Water: eight open wagons of dark wood and copper with a garden on each roof, 64 round lamps along each side, and a great lamp before the first one.
// Every wagon is drawn from one shape. The card carries it to its place on the rails, and the gardens ride with it (`CARRY`).
import * as THREE from "three";
import {AIR, NOISE, trackAt} from "./seawagon-sea.js";

export const WAGONS = 8, LAMPS = 64, ROOF = 13.05;            // ROOF: the height of the earth in a roof garden
const LONG = 20, REACH = 22, TAU = Math.PI * 2, WOOD = 0, BOARDS = 1, COPPER = 2, IRON = 3, GLASS = 4, EARTH = 5, FRONT = 6;

// Takes a point from a wagon's own measure (x along it, y from the sea's surface, z across) into the world
export const CARRY = `
  uniform vec4 wagonAt[${WAGONS}]; uniform float wagonTilt[${WAGONS}];
  void carryAlong(inout vec3 p, inout vec3 n, float carrier) {
    int one = int(carrier + 0.5); vec4 at = wagonAt[one]; float t = wagonTilt[one]; mat2 lean = mat2(cos(t), sin(t), -sin(t), cos(t)); p.xy = lean * p.xy; n.xy = lean * n.xy;
    float c = cos(at.w), s = sin(at.w); p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z) + at.xyz; n = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
  }`;

// ---------- a wagon's shape ----------
// Lays many small shapes into one. `hub`: {x, y}: the middle round which the part rolls
function buildPile() {
  const spot = [], normal = [], look = [], hubs = [], point = new THREE.Vector3(), way = new THREE.Vector3(), turn = new THREE.Matrix3();
  return {
    add(shape, material, {x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, number = 0, hub = null} = {}) {
      const flat = shape.index ? shape.toNonIndexed() : shape, matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), {position, normal: own} = flat.attributes;
      turn.getNormalMatrix(matrix);
      for (let one = 0; one < position.count; one += 1) {
        point.fromBufferAttribute(position, one).applyMatrix4(matrix); way.fromBufferAttribute(own, one).applyMatrix3(turn).normalize();
        spot.push(point.x, point.y, point.z); normal.push(way.x, way.y, way.z); look.push(material, number); hubs.push(hub?.x ?? 0, hub?.y ?? 0, hub ? 1 : 0);
      }
    },
    finish() {
      const geometry = new THREE.InstancedBufferGeometry();
      for (const [name, list, size] of [["position", spot, 3], ["normal", normal, 3], ["aLook", look, 2], ["aHub", hubs, 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
      return geometry;
    },
  };
}
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const round = (r, long, sides = 20) => new THREE.CylinderGeometry(r, r, long, sides);

// A board whose lower edge is cut into small arcs, `count` of them
function scallops(long, high, deep, count) {
  const shape = new THREE.Shape(), step = long / count;
  shape.moveTo(-long / 2, high); shape.lineTo(long / 2, high); shape.lineTo(long / 2, 0);
  for (let one = count - 1; one >= 0; one -= 1) shape.absarc(-long / 2 + (one + 0.5) * step, 0, step / 2 * 0.96, 0, Math.PI, true);
  shape.lineTo(-long / 2, high);

  return new THREE.ExtrudeGeometry(shape, {depth: deep, bevelEnabled: false, curveSegments: 7}).translate(0, 0, -deep / 2);
}

function buildWagon() {
  const pile = buildPile(), POSTS = [-9.7, -4.85, 0, 4.85, 9.7];
  // the frame, the wheels and their axles
  for (const z of [-2.7, 2.7]) pile.add(box(LONG + 0.6, 0.62, 0.34), IRON, {y: 2.62, z});
  for (const x of [-9.9, -5.6, 0, 5.6, 9.9]) pile.add(box(0.34, 0.5, 6.2), IRON, {x, y: 2.6});
  for (const x of [-7.6, -3.7, 3.7, 7.6]) {
    const hub = {x, y: 1.28};
    pile.add(round(0.17, 4.6, 12), IRON, {...hub, rx: Math.PI / 2});
    for (const z of [-1.95, 1.95]) {
      pile.add(new THREE.TorusGeometry(1.52, 0.17, 10, 44), IRON, {...hub, z, hub}); pile.add(new THREE.TorusGeometry(1.36, 0.07, 8, 40), COPPER, {...hub, z: z + Math.sign(z) * 0.12, hub});
      for (let spoke = 0; spoke < 5; spoke += 1) pile.add(box(2.86, 0.17, 0.16), IRON, {...hub, z, rz: spoke / 5 * Math.PI, hub});
      pile.add(round(0.34, 0.5, 16), COPPER, {...hub, z, rx: Math.PI / 2, hub});
    }
  }
  for (const side of [-1, 1]) for (const x of [-5.65, 5.65]) pile.add(new THREE.TorusGeometry(3.1, 0.10, 6, 24, 1.5), COPPER, {x, y: -0.35, z: side * 2.45, rz: Math.PI / 2 - 0.75});
  pile.add(box(REACH - LONG + 0.4, 0.34, 0.5), IRON, {x: LONG / 2 + 0.9, y: 2.6});

  // the floor, the low walls with their upright boards, and the benches
  pile.add(box(LONG, 0.26, 7.2), WOOD, {y: 3.06, number: 1});
  for (const side of [-1, 1]) {
    pile.add(box(LONG, 2.4, 0.18), BOARDS, {y: 4.38, z: side * 3.55, number: side > 0 ? 1 : 0});
    pile.add(box(LONG + 0.2, 0.20, 0.44), COPPER, {y: 5.66, z: side * 3.55}); pile.add(box(LONG + 0.2, 0.26, 0.28), COPPER, {y: 3.24, z: side * 3.60});
    pile.add(box(LONG - 1.6, 0.16, 1.3), WOOD, {y: 4.5, z: side * 2.55, number: 2});
    // the outer edge of the roof, cut like lace, and the copper gutter on it
    pile.add(scallops(LONG + 0.6, 0.78, 0.14, 26), WOOD, {y: 11.12, z: side * 3.98, number: 3}); pile.add(round(0.17, LONG + 0.8, 12), COPPER, {y: 11.98, z: side * 4.02, rz: Math.PI / 2});
    for (const x of POSTS) {
      pile.add(box(0.36, 5.9, 0.36), WOOD, {x, y: 8.55, z: side * 3.55, number: 4});
      for (const y of [6.15, 10.4]) pile.add(box(0.48, 0.16, 0.48), COPPER, {x, y, z: side * 3.55});
      for (const go of [-1, 1]) if (Math.abs(x + go) < 10) pile.add(new THREE.TorusGeometry(1.55, 0.085, 7, 16, Math.PI / 2), COPPER, {x: x + go * 1.73, y: 9.75, z: side * 3.55, rz: go > 0 ? Math.PI / 2 : 0});
    }
  }
  for (const x of [-LONG / 2, LONG / 2]) { pile.add(box(0.18, 1.5, 7.0), BOARDS, {x, y: 3.95, number: 2}); pile.add(box(0.3, 0.18, 7.2), COPPER, {x, y: 4.76}); pile.add(scallops(8.0, 0.78, 0.14, 10), WOOD, {x, y: 11.12, ry: Math.PI / 2, number: 3}); }

  // the roof with its beams below, the planted box and its earth
  pile.add(box(LONG + 0.9, 0.24, 8.1), WOOD, {y: 11.98, number: 5});
  for (let beam = -4; beam <= 4; beam += 1) pile.add(box(0.26, 0.3, 7.2), WOOD, {x: beam * 2.3, y: 11.70, number: 4});
  for (const side of [-1, 1]) { pile.add(box(LONG + 0.3, 0.95, 0.20), BOARDS, {y: 12.56, z: side * 3.72, number: 3}); pile.add(box(0.20, 0.95, 7.4), BOARDS, {x: side * (LONG / 2 + 0.05), y: 12.56, number: 3}); pile.add(box(LONG + 0.5, 0.10, 0.34), COPPER, {y: 13.06, z: side * 3.72}); }
  const earth = new THREE.PlaneGeometry(LONG, 7.2, 40, 14).rotateX(-Math.PI / 2), spot = earth.attributes.position;
  for (let one = 0; one < spot.count; one += 1) spot.setY(one, 0.36 * (1 - (spot.getZ(one) / 3.6) ** 2) + 0.10 * Math.sin(spot.getX(one) * 1.3) * Math.cos(spot.getZ(one) * 1.7));
  earth.computeVertexNormals();
  pile.add(earth, EARTH, {y: ROOF - 0.15});

  return pile;
}

// The lamps hang on short wires under the edge of the roof, eight on each side of a wagon
function buildLamps() {
  const pile = buildPile();
  for (const z of [-3.98, 3.98]) for (let lamp = 0; lamp < 8; lamp += 1) {
    const x = -8.55 + lamp * 2.443;
    pile.add(round(0.025, 0.5, 6), IRON, {x, y: 10.95, z}); pile.add(new THREE.SphereGeometry(0.20, 14, 8, 0, TAU, 0, 1.6), COPPER, {x, y: 10.56, z}); pile.add(new THREE.SphereGeometry(0.40, 22, 16), GLASS, {x, y: 10.24, z, number: lamp});
  }

  return pile;
}

function buildFront() {
  const pile = buildPile(), x = LONG / 2 + 1.3;
  pile.add(new THREE.CylinderGeometry(1.35, 1.0, 1.5, 40, 1, true), COPPER, {x, y: 6.9, rz: -Math.PI / 2}); pile.add(new THREE.TorusGeometry(1.38, 0.16, 12, 44), COPPER, {x: x + 0.76, y: 6.9, ry: Math.PI / 2}); pile.add(new THREE.CircleGeometry(1.32, 40), FRONT, {x: x + 0.66, y: 6.9, ry: Math.PI / 2});
  pile.add(new THREE.CylinderGeometry(0.2, 0.55, 0.7, 20), COPPER, {x: x - 0.1, y: 8.45}); pile.add(box(1.9, 0.3, 0.3), IRON, {x: x - 0.7, y: 5.4});
  // a bow of bent copper that parts the water
  for (const side of [-1, 1]) for (let rib = 0; rib < 6; rib += 1) pile.add(box(4.0, 0.14, 0.14), COPPER, {x: x - 0.4, y: 0.75 + rib * 0.42, z: side * 1.55, ry: side * 0.80});
  pile.add(box(0.26, 2.7, 0.26), COPPER, {x: x + 1.05, y: 1.85});

  return pile;
}

function drawName() {
  const pen = Object.assign(document.createElement("canvas"), {width: 2048, height: 512}).getContext("2d");
  pen.fillStyle = "#fff"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = "700 400px Georgia, serif"; pen.letterSpacing = "40px";
  pen.fillText("PJ ABSI", 1044, 276, 1960);
  const sheet = new THREE.CanvasTexture(pen.canvas);
  Object.assign(sheet, {anisotropy: 8, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});

  return sheet;
}

// ---------- the train ----------
export const NAMED = 3;                                      // the wagon that carries the name on the wall towards the camera
// `ride(head, {isSpiral, lift})`: sets the first wagon's nose `head` units along the rails; `lift(s)`: how high the way lies there. `setLevels`: the light of the 64 pitches in the lamps
export function buildTrain(air) {
  const wagonAt = {value: Array.from({length: WAGONS}, () => new THREE.Vector4())}, wagonTilt = {value: new Float32Array(WAGONS)}, roll = {value: 0}, levels = {value: new Float32Array(LAMPS)}, named = {value: 0}, letters = {value: drawName()};
  const carried = {wagonAt, wagonTilt};
  const buildPart = (pile, count) => {
    const geometry = pile.finish();
    geometry.setAttribute("aWagon", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({length: count}, (_, number) => number)), 1));
    geometry.instanceCount = count;

    return [1, -1].map((flip) => {
      const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...air, ...carried, roll, levels, named, letters, flip: {value: flip}}, side: THREE.DoubleSide,
        vertexShader: `uniform float flip, roll; attribute vec2 aLook; attribute vec3 aHub; attribute float aWagon; varying vec3 vWorld, vNormal_, vOwn, vSide; varying vec2 vLook; varying float vWagon; ${CARRY}
          void main() {
            vec3 p = position, n = normal; vOwn = p; vSide = n; vLook = aLook; vWagon = aWagon;
            if (aHub.z > 0.5) { float c = cos(roll), s = sin(roll); mat2 turn = mat2(c, -s, s, c); p.xy = aHub.xy + turn * (p.xy - aHub.xy); n.xy = turn * n.xy; }
            carryAlong(p, n, aWagon); vWorld = p * vec3(1.0, flip, 1.0); vNormal_ = n; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
          }`,
        fragmentShader: `${NOISE} ${AIR} uniform float flip, levels[${LAMPS}], named; uniform sampler2D letters; varying vec3 vWorld, vNormal_, vOwn, vSide; varying vec2 vLook; varying float vWagon;
          void main() {
            vec3 at = vWorld * vec3(1.0, flip, 1.0); if (at.y < 0.0) discard; vec3 n = normalize(vNormal_), view = normalize(cameraPosition * vec3(1.0, flip, 1.0) - at), q = vOwn, side = abs(vSide), shine = vec3(0.0); if (dot(n, view) < 0.0) n = -n;
            float kind = floor(vLook.x + 0.5), number = floor(vLook.y + 0.5), metal = 0.0; vec3 own; vec2 on = side.y > 0.6 ? q.xz : side.z > 0.6 ? q.xy : q.zy; float seed = vWagon * 13.0;
            if (kind < 0.5) {
              // old oiled wood, whose grain runs along each beam; the floor and the roof are laid of planks
              if (number > 3.5 && number < 4.5) on = side.y > 0.6 ? q.xz : vec2(q.y, q.x + q.z); float plank = number > 0.5 && number < 2.5 || number > 4.5 ? on.y / 0.72 : 0.0, cell = floor(plank), gap = plank == 0.0 ? 0.0 : smoothstep(0.44, 0.49, abs(fract(plank) - 0.5)), grain = noise2(vec2(on.x * 0.7 + cell * 7.0 + seed, on.y * 13.0)) * 0.6 + noise2(vec2(on.x * 3.0 + cell * 3.0, on.y * 34.0)) * 0.4;
              own = mix(vec3(0.13, 0.066, 0.036), vec3(0.40, 0.225, 0.125), 0.68 * grain + 0.32 * hash2(vec2(cell, seed + number))) * (1.0 - 0.75 * gap); metal = 0.10;
            } else if (kind < 1.5) {
              // upright boards with a groove between them, dark green paint worn off at their edges
              float board = on.x / 0.80 + 0.5, cell = floor(board), edge = abs(fract(board) - 0.5), gap = smoothstep(0.43, 0.49, edge), grain = noise2(vec2(on.x * 17.0, on.y * 0.9 + cell * 5.0)); vec3 wood = mix(vec3(0.15, 0.08, 0.045), vec3(0.42, 0.25, 0.145), grain), paint = mix(vec3(0.045, 0.125, 0.115), vec3(0.075, 0.195, 0.170), 0.5 * grain + 0.5 * hash2(vec2(cell, seed)));
              float worn = 0.80 * smoothstep(0.68, 0.84, noise2(vec2(on.x * 7.0 + seed, on.y * 2.2)) * 0.50 + noise2(vec2(on.x * 26.0, on.y * 5.0)) * 0.36 + 0.24 * smoothstep(0.34, 0.46, edge)); own = mix(paint, wood, worn) * (1.0 - 0.72 * gap); metal = 0.16 * (1.0 - worn);
              if (number > 0.5 && number < 1.5) {
                float frame = smoothstep(0.075, 0.045, abs(max(abs(q.x) - 7.4, abs(q.y - 4.42) - 0.86))); vec3 gilt = mix(vec3(0.70, 0.40, 0.18), vec3(1.0, 0.74, 0.40), noise2(on * 7.0)); own = mix(own, gilt, frame * 0.85); metal = mix(metal, 0.8, frame);
                if (abs(vWagon - ${NAMED.toFixed(1)}) < 0.5) { vec2 seat = vec2(q.x / 7.6 + 0.5, (q.y - 4.42) / 1.9 + 0.5); float in_ = seat.x > 0.0 && seat.x < 1.0 && seat.y > 0.0 && seat.y < 1.0 ? texture2D(letters, seat).a * named : 0.0; own = mix(own, gilt, in_); metal = mix(metal, 0.9, in_); shine += vec3(1.0, 0.70, 0.34) * in_ * 0.30; }
              }
            } else if (kind < 2.5) {
              float spot_ = fbm2(vec2(q.x * 0.9 + q.z * 0.7, q.y * 1.3 + q.z * 0.4) + seed), fine = noise2(vec2(q.x * 15.0 + q.z * 11.0, q.y * 15.0)); own = mix(vec3(0.42, 0.185, 0.095), vec3(0.90, 0.50, 0.285), smoothstep(0.34, 0.60, spot_)) * (0.86 + 0.22 * fine); own = mix(own, vec3(0.34, 0.50, 0.41), 0.50 * smoothstep(0.60, 0.80, spot_ + 0.10 * (fine - 0.5) + 0.05 * step(q.y, 3.5))); metal = 0.85;
            } else if (kind < 3.5) { float rust = fbm2(vec2(q.x * 1.8 + q.z, q.y * 2.0 + q.z * 0.6) + seed); own = mix(vec3(0.085, 0.080, 0.082), vec3(0.34, 0.165, 0.080), smoothstep(0.48, 0.68, rust)); metal = 0.35; }
            else if (kind < 4.5) {
              float level = levels[int(vWagon * 8.0 + number + 0.5)], edge = pow(1.0 - max(dot(n, view), 0.0), 1.5), flame = exp(-pow(length(vOwn.xy - vec2(-8.55 + number * 2.443, 10.18)) / 0.24, 2.0)); own = mix(vec3(0.72, 0.66, 0.52), vec3(0.90, 0.88, 0.80), edge) * 0.5; metal = 0.5; shine = mix(vec3(1.0, 0.56, 0.20), vec3(1.0, 0.84, 0.52), flame) * lamps * (0.60 + 0.45 * flame + 0.35 * edge) * (0.55 + 1.35 * level);
            } else if (kind < 5.5) { float moss = fbm2(q.xz * 1.6 + seed), blade = noise2(q.xz * 24.0); own = mix(vec3(0.075, 0.120, 0.045), vec3(0.17, 0.26, 0.085), 0.55 * moss + 0.45 * blade) * (0.72 + 0.40 * noise2(q.xz * 9.0)); }
            else { float r = length(vec2(q.y - 6.9, q.z)), ring = 0.5 + 0.5 * cos(r * 24.0); own = vec3(0.5, 0.46, 0.38); metal = 0.7; shine = mix(vec3(1.0, 0.66, 0.30), vec3(1.0, 0.92, 0.72), smoothstep(0.9, 0.1, r)) * (0.30 + 0.85 * lamps) * (0.75 + 0.25 * ring) * (1.0 + 0.25 * beat); }
            // the lamps light the wagon from inside and from its edge
            float inner = smoothstep(4.4, 3.2, abs(q.z)) * smoothstep(3.0, 4.6, q.y) * smoothstep(12.2, 11.4, q.y), low = smoothstep(2.6, 0.0, at.y); vec3 warm = vec3(1.0, 0.60, 0.27) * lamps * (0.95 * inner * (0.55 + 0.45 * smoothstep(4.0, 10.5, q.y)) + 0.60 * smoothstep(5.5, 0.0, abs(q.y - 9.6)) * smoothstep(3.0, 4.0, abs(q.z)));
            own *= (1.0 - 0.42 * inner) * (1.0 - 0.35 * low); vec3 colour = lightIt(own, n, at) + own * warm * 1.35; vec3 back = reflect(-view, n); colour = mix(colour, own * 1.5 * airAt(normalize(vec3(back.x, abs(back.y), back.z)), 0.0) + own * warm * 0.9, metal * 0.62); colour += own * sunColour * pow(max(dot(back, sunWay), 0.0), 26.0) * metal * 1.4;
            gl_FragColor = vec4(intoAir(colour + shine, vWorld), 1.0);
          }`}));
      mesh.frustumCulled = false;
      mesh.renderOrder = flip < 0 ? -5 : 0;

      return mesh;
    });
  };
  const meshList = [...buildPart(buildWagon(), WAGONS), ...buildPart(buildLamps(), WAGONS), ...buildPart(buildFront(), 1)];

  // The place on a wagon in the world: for the light of its lamps and for a camera that rides along
  const placeOn = (wagon, x, y, z) => { const {x: ax, y: ay, z: az, w} = wagonAt.value[wagon]; return new THREE.Vector3(ax + Math.cos(w) * x + Math.sin(w) * z, ay + y, az - Math.sin(w) * x + Math.cos(w) * z); };

  return {meshList, carried, placeOn, setLevels(list) { levels.value.set(list); }, setName(much) { named.value = much; },
    ride(head, {isSpiral = false, lift = () => 0, second = 0} = {}) {
      for (let wagon = 0; wagon < WAGONS; wagon += 1) {
        const s = head - LONG / 2 - 3 - wagon * REACH, {x, z, yaw} = trackAt(s, isSpiral), before = lift(s + 5), after = lift(s - 5);
        wagonAt.value[wagon].set(x, lift(s) + 0.05 * Math.sin(second * 2.1 + wagon * 1.3), z, yaw);
        wagonTilt.value[wagon] = Math.atan2(before - after, 10) + 0.0035 * Math.sin(second * 1.7 + wagon * 2.1);
      }
      roll.value = head / 1.6;
      air.trainSpan.value.set(head - WAGONS * REACH - 3, head);
      air.spiral.value = isSpiral ? 1 : 0;
    }};
}
