// What the three extreme events are made of: the great cell whose lid cracks, the wall of black honey and the light inside it;
// the ropes of honey that braid up out of the lake into one colossal bee and fall back as rain; and the great wall that melts,
// winds into marble and builds anew.
import * as THREE from "three";
import {buildBee} from "./honey-bee.js";
import {buildComb, buildWaxMaterial, waxed} from "./honey-comb.js";
import {waxTube} from "./honey-forms.js";
import {NOISE, TAU, addThickness, buildHoneyMaterial, buildMotes, buildTube, vec} from "./honey-common.js";
import {buildDrop, buildRain} from "./honey-liquid.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

// Where the honey presses against the lid, off its middle: every crack starts here
const PRESS = [2.3, -1.7];
// The cracks run from there to the edge, each at its own angle; `cutList` says where a crack across breaks the piece after one in two
const crackList = [0.15, 1.0, 1.62, 2.75, 3.5, 4.55, 5.45];
const cutList = [[0.42, 0.64], null, [0.72, 0.47], [0.3, 0.52], [0.63, 0.78], null, [0.57, 0.36]];

// The lid of the great cell: an uneven dome of folded wax that reaches over the comb round it, and the curved cracks in it
function buildLidShape(radius) {
  const rimAt = (angle) => radius * (1 + 0.07 * Math.sin(angle * 3 + 1.1) + 0.05 * Math.sin(angle * 7 + 4) + 0.035 * Math.sin(angle * 13 + 2));
  // how far it is from the pressed point to the edge in one direction
  const findReach = (angle) => {
    let low = 0, high = radius * 2.5;
    for (let step = 0; step < 24; step += 1) {
      const middle = (low + high) / 2, x = PRESS[0] + Math.cos(angle) * middle, y = PRESS[1] + Math.sin(angle) * middle;
      if (Math.hypot(x, y) < rimAt(Math.atan2(y, x))) low = middle; else high = middle;
    }
    return low;
  };
  // the direction of crack `k` at the share `s` of its way out: it wanders as a crack in an egg shell does
  const findCrackAngle = (k, s) => {
    const n = k % crackList.length;
    return crackList[n] + (k - n) / crackList.length * TAU + 0.17 * Math.sin(s * Math.PI * (1.1 + n * 0.23)) * Math.sin(n * 2.6 + 1)
      + 0.075 * Math.sin(s * (9 + n * 1.7) + n) * Math.min(1, s * 3) - 0.075 * Math.sin(n) * Math.max(0, 1 - s * 3)
      + 0.022 * Math.sin(s * (31 + n * 5) + n * 4) * Math.min(1, s * 5);
  };
  const findPoint = (angle, s) => {
    const far = s * findReach(angle);
    return [PRESS[0] + Math.cos(angle) * far, PRESS[1] + Math.sin(angle) * far];
  };
  // folds, and the small lumps of the cells that were closed under it
  const findLumps = (x, y) => Math.sin(x * 1.9 + Math.sin(y * 1.3) * 1.4) * Math.sin(y * 2.2 - x * 0.5);
  const findHeight = (x, y) => 2.4 * Math.max(0, 1 - (x * x + y * y) / rimAt(Math.atan2(y, x)) ** 2)
    + 0.6 * Math.sin(x * 0.62 + 1.7 * Math.sin(y * 0.33)) * Math.sin(y * 0.5 + x * 0.21) + 0.24 * findLumps(x, y);
  // how far the honey behind lifts the lid at a point, most where it presses
  const findBulge = (x, y) => Math.max(0, 1 - (x * x + y * y) / (radius * radius))
    * (0.7 + 0.6 * Math.exp(-((x - PRESS[0]) ** 2 + (y - PRESS[1]) ** 2) / 30));

  return {findCrackAngle, findPoint, findLumps, findHeight, findBulge};
}

// One piece of the broken lid, between two cracks from the pressed point and from the share `from(u)` to `to(u)` of the way out
function buildLidPiece(shape, sector, from, to) {
  const ACROSS = 20, ALONG = 20;
  const positions = [], indexList = [];
  for (let j = 0; j <= ALONG; j += 1) {
    for (let i = 0; i <= ACROSS; i += 1) {
      const u = i / ACROSS, s = mix(from(u), to(u), j / ALONG);
      const [x, y] = shape.findPoint(mix(shape.findCrackAngle(sector, s), shape.findCrackAngle(sector + 1, s), u), s);
      positions.push(x, y, shape.findHeight(x, y) + 0.35);
    }
  }
  const at = (i, j) => j * (ACROSS + 1) + i;
  for (let j = 0; j < ALONG; j += 1) {
    for (let i = 0; i < ACROSS; i += 1) indexList.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
  }
  // its broken edge has the thickness of the wax
  const edge = [
    ...Array.from({length: ACROSS}, (_, i) => at(i, 0)), ...Array.from({length: ALONG}, (_, j) => at(ACROSS, j)),
    ...Array.from({length: ACROSS}, (_, i) => at(ACROSS - i, ALONG)), ...Array.from({length: ALONG}, (_, j) => at(0, ALONG - j)),
  ];
  const first = positions.length / 3;
  for (const k of edge) positions.push(positions[k * 3], positions[k * 3 + 1], positions[k * 3 + 2] - 0.8);
  edge.forEach((k, n) => {
    const next = (n + 1) % edge.length;
    indexList.push(k, edge[next], first + n, edge[next], first + next, first + n);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();

  // cream and amber in large soft patches, darker in the hollows of the lumps
  return waxed(geometry, {
    tone: (p) => 0.4 + 1.1 * Math.sin(p.x * 0.45 + 2 * Math.sin(p.y * 0.3)) * Math.sin(p.y * 0.37 + p.x * 0.2 + 1),
    deep: (p) => Math.max(0, -shape.findLumps(p.x, p.y)) * 0.4,
  });
}

// The breach: a ring of thick wax round one great cell and its lid, which bulges, cracks like a shell, breaks and lets black honey out
export function buildBreach(shared, material, {radius = 9} = {}) {
  const chance = buildRandom(19);
  const group = new THREE.Group();
  const around = buildComb(shared, material, {wide: 70, high: 52, cell: 2.1, seed: 33, tone: 1.4, ragged: false, hole: [0, 0, radius + 1.2], honey: 0.12,
    surface: (x, y) => vec(x, y, Math.sin(x * 0.21) * 1.3 + Math.sin(y * 0.3 + x * 0.1) - 0.5 + (x * x) * 0.003)});
  group.add(around);
  // the wax rim of the cell itself, no true circle, seen once the lid is gone
  const ring = new THREE.TorusGeometry(radius, 1.0, 16, 96);
  const ringList = ring.attributes.position;
  for (let k = 0; k < ringList.count; k += 1) {
    const angle = Math.atan2(ringList.getY(k), ringList.getX(k));
    const uneven = 1 + 0.05 * Math.sin(angle * 3 + 2) + 0.035 * Math.sin(angle * 8) + 0.02 * Math.sin(angle * 17 + 1);
    ringList.setXYZ(k, ringList.getX(k) * uneven, ringList.getY(k) * uneven, ringList.getZ(k) - 1.3);
  }
  ring.computeVertexNormals();
  group.add(new THREE.Mesh(waxed(ring, {tone: 1.2}), material));

  // the pale lid stands in the warm light of the hive: under the cold lamps round it, it would turn grey
  const warm = buildWaxMaterial({...shared,
    uMoonCol: {value: new THREE.Color(0xb0a084)}, uSkyHigh: {value: new THREE.Color(0x342a16)}, uSkyLow: {value: new THREE.Color(0x42321a)},
    uLampCol: {value: [new THREE.Color(2.3, 1.9, 1.15), new THREE.Color(1.1, 0.8, 0.38), new THREE.Color(1.2, 1.0, 0.62), new THREE.Color(0)]},
  });
  const shape = buildLidShape(radius * 1.28);
  const pieceList = cutList.flatMap((cut, sector) => {
    if (!cut) return [[sector, () => 0, () => 1]];
    const findCut = (u) => mix(cut[0], cut[1], u) + 0.06 * Math.sin(u * 7 + sector * 2) * Math.sin(u * Math.PI) + 0.022 * Math.sin(u * 23 + sector);
    return [[sector, () => 0, findCut], [sector, findCut, () => 1]];
  });
  const pieces = pieceList.map(([sector, from, to]) => {
    const geometry = buildLidPiece(shape, sector, from, to);
    geometry.computeBoundingBox();
    const middle = geometry.boundingBox.getCenter(vec());
    const rest = geometry.attributes.position.array.slice();
    const liftList = Array.from({length: rest.length / 3}, (_, k) => shape.findBulge(rest[k * 3], rest[k * 3 + 1]));
    geometry.translate(-middle.x, -middle.y, 0);
    const mesh = new THREE.Mesh(geometry, warm);
    mesh.frustumCulled = false;
    group.add(mesh);
    const away = Math.hypot(middle.x - PRESS[0], middle.y - PRESS[1]);
    return {
      mesh, rest, liftList, cx: middle.x, cy: middle.y, awayX: (middle.x - PRESS[0]) / away, awayY: (middle.y - PRESS[1]) / away,
      spin: vec(chance() - 0.5, chance() - 0.5, chance() - 0.5), speed: 0.7 + chance(), loose: 0.6 + chance() * 0.8,
    };
  });

  // behind the lid the black honey, heavy and smooth
  const dome = new THREE.SphereGeometry(1, 96, 48, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const rest = dome.attributes.position.array.slice();
  addThickness(dome, 3.2);
  const skin = new THREE.Mesh(dome, buildHoneyMaterial(shared, {wrinkle: 0.14, bump: 0.05, bend: 0.5}));
  skin.layers.set(1);
  skin.frustumCulled = false;
  group.add(skin);
  // honey that wells out of the cracks and runs down, from the pressed point first: [crack, share of its way out, width, length]
  const spill = [[0, 0, 0.48, 9],[5, 0.3, 0.45, 7], [4, 0.55, 0.62, 12], [6, 0.72, 0.36, 6], [5, 0.86, 0.8, 15], [0, 0.4, 0.3, 4], [3, 0.62, 0.42, 9]]
    .map(([crack, share, big, long]) => {
      const tube = buildTube(skin.material, 60, 14);
      group.add(tube);
      const [x, y] = shape.findPoint(shape.findCrackAngle(crack, share), share);
      return {tube, x, y, big, long, late: chance()};
    });
  // `swell` 0 to 1: how far the honey pushes out. `burst`: seconds since the lid gave way, below 0 before it
  group.show = (t, swell, burst) => {
    const age = Math.max(0, burst);
    const deep = 1 + swell * 3.6 + age * 6;
    const positions = dome.attributes.position;
    for (let k = 0; k < positions.count; k += 1) {
      const x = rest[k * 3], y = rest[k * 3 + 1], z = rest[k * 3 + 2];
      // a heavy mass that sags: thick folds run down it, its weight low
      const lump = 1 + (Math.sin(x * 5.5 + Math.sin(y * 3 - t * 1.6)) * 0.13 + Math.sin(y * 7 + t * 2.2 + x * 3) * 0.06) * swell * z;
      positions.setXYZ(k, x * radius * 0.98, y * radius * 0.98 - (1 - x * x - y * y) * swell * 3.4, z * deep * lump * (1 - y * 0.4) - 1.2);
    }
    positions.needsUpdate = true;
    dome.computeVertexNormals();
    for (const {mesh, rest: restList, liftList, cx, cy, awayX, awayY, spin, speed, loose} of pieces) {
      // the whole lid bulges as one, so its cracks open only a little, each piece slipping its own way from the pressed point
      const list = mesh.geometry.attributes.position;
      for (let k = 0; k < list.count; k += 1) list.setZ(k, restList[k * 3 + 2] + swell * 4.2 * liftList[k]);
      list.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      const slip = (0.11 + swell * swell * 0.36) * loose;
      // then the pieces are flung aside, out of the eye's way
      mesh.position.set(cx + awayX * slip + cx * age * (speed + 1.4), cy + awayY * slip + cy * age * speed - age * age * 3.5, age * speed * 5);
      mesh.rotation.set(spin.x * (swell * 0.05 + age * 3), spin.y * (swell * 0.05 + age * 3), spin.z * (swell * 0.02 + age * 2));
    }
    for (const {tube, x, y, big, long, late} of spill) {
      // it wells out from the first moment; what began on the lid goes with it
      const kept = y > -7 ? 1 - smooth(0, 0.5, age) : 1;
      const run = clamp(0.16 + swell * 1.3 - late * 0.35) + age * 0.5;
      tube.visible = kept > 0.05;
      if (!tube.visible) continue;
      tube.set((s, out) => {
        const across = x + Math.sin(s * 4 + x) * 0.7 * s, down = y - s * run * long;
        return out.set(across, down, Math.max(1.2, shape.findHeight(across, down) + swell * 4.2 * shape.findBulge(across, down)) + 0.45);
      },
      // a small swelling where it breaks out, a neck, and a full drop at its end
      (s) => big * kept * (0.45 + 0.6 * Math.exp(-s * 14) + 0.18 * Math.sin(s * 13 - t * 3 + x) + 0.75 * smooth(0.72, 0.92, s))
        * (0.55 + 0.45 * run) * (s > 0.92 ? Math.sqrt(Math.max(0, 1 - ((s - 0.92) / 0.08) ** 2)) + 0.05 : 1)
        * smooth(-0.02, 0.05, s));
    }
  };

  return group;
}

// The wave: one heavy wall of black honey with a thick rolling edge, lit from inside as it goes. It stands at z = 0 and looks along +z
export function buildWave(shared, material) {
  const group = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(1, 1, 200, 120);
  const uv = geometry.attributes.uv.array.slice();
  addThickness(geometry, 3);
  // smooth, so that it mirrors a few large lights and no glitter
  const honey = buildHoneyMaterial(shared, {wrinkle: 0.07, thickness: 8, bend: 0.3, bump: 0.12, gloss: 0.35});
  const mesh = new THREE.Mesh(geometry, honey);
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  group.add(mesh);
  const roll = buildTube(buildHoneyMaterial(shared, {wrinkle: 0.1, thickness: 3, bump: 0.12, bend: 0.3, gloss: 0.5}), 200, 32);
  group.add(roll);
  // what it takes along: long pieces of bridge and lamps of glowing wax, tumbling on its face
  const chance = buildRandom(23);
  const bridges = Array.from({length: 3}, (_, k) => {
    const piece = buildComb(shared, material, {wide: 18 + chance() * 6, high: 4.6, cell: 1.2, seed: 70 + k, tone: 0.5 + k * 0.5, honey: 0.12, ragged: false,
      keep: (x, y) => Math.abs(y) < 1.6 + (x / 10) ** 2, surface: (x, y) => vec(x, y + (x / 9) ** 2 * 2, Math.sin(x * 0.4) * 0.8)});
    piece.scale.setScalar(1.35);
    piece.userData = {x: -20 + k * 19, at: 0.25 + chance() * 0.4, spin: chance() - 0.5, phase: chance() * TAU};
    group.add(piece);
    return piece;
  });
  const lampShape = new THREE.SphereGeometry(1.15, 24, 18).scale(1, 1.3, 1);
  const lampGlow = new THREE.MeshBasicMaterial({color: new THREE.Color(1.7, 1.05, 0.4)});
  const lampRim = waxed(new THREE.TorusGeometry(1.3, 0.34, 10, 24), {tone: 0.4});
  const lamps = Array.from({length: 7}, (_, k) => {
    const lamp = new THREE.Group();
    lamp.add(new THREE.Mesh(lampShape, lampGlow), new THREE.Mesh(lampRim, material));
    lamp.scale.setScalar(1.35);
    lamp.userData = {x: (k - 3) * 9 + chance() * 5, at: 0.15 + chance() * 0.6, spin: chance() * 3 - 1.5, phase: chance() * TAU};
    group.add(lamp);
    return lamp;
  });
  // the inside of the wave: broad veins of gold light that run up through the black
  const fire = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: {...shared, uPower: {value: 0}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vAt; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; gl_Position.z -= 0.0006 * gl_Position.w; }",
    fragmentShader: `uniform float uTime, uPower, uKick; varying vec3 vAt; ${NOISE}
      void main() {
        vec3 p = vAt * vec3(0.065, 0.045, 0.065) + vec3(0.0, -uTime * 0.7, 0.0);
        p += vec3(fbm3(p * 1.3), fbm3(p * 1.3 + 5.0), 0.0) * 1.6;
        float vein = pow(clamp(1.0 - abs(noise3(p * 1.4) - 0.5) * 4.0, 0.0, 1.0), 3.0);
        float deep = smoothstep(0.35, 0.8, fbm3(p * 0.7));
        gl_FragColor = vec4(mix(vec3(0.55, 0.16, 0.004), vec3(1.0, 0.52, 0.03), vein) * (vein * 0.8 + deep * 0.35) * uPower * (0.8 + uKick * 0.6), 1.0);
      }`}));
  fire.layers.set(1);
  fire.frustumCulled = false;
  group.add(fire);
  const crestAt = (x, high, t) => high * (1 + 0.07 * Math.sin(x * 0.09 + t * 1.2) + 0.04 * Math.sin(x * 0.21 - t * 1.8));
  group.show = (t, {high = 30, wide = 90, power = 0.3} = {}) => {
    fire.material.uniforms.uPower.value = power;
    const positions = geometry.attributes.position, thick = geometry.attributes.aThick;
    for (let k = 0; k < positions.count; k += 1) {
      const u = uv[k * 2], v = uv[k * 2 + 1];
      const x = (u - 0.5) * wide;
      const crest = crestAt(x, high, t);
      // up the face, hollow below, and out over at the top
      const y = v * crest;
      const z = -(1 - v) * (1 - v) * -8 - 9 * v * (1 - v) + smooth(0.72, 1, v) ** 2 * high * 0.14
        + Math.sin(x * 0.17 + v * 4 - t * 2.2) * 1.3 + Math.sin(x * 0.07 - t * 1.4) * 1.8;
      positions.setXYZ(k, x, y - 3, z);
      thick.setX(k, 3 - v * 2.2);
    }
    positions.needsUpdate = thick.needsUpdate = true;
    geometry.computeVertexNormals();
    roll.set((s, out) => {
      const x = (s - 0.5) * wide;
      return out.set(x, crestAt(x, high, t) - 3.6, high * 0.14 + Math.sin(x * 0.17 + 4 - t * 2.2) * 1.3 + Math.sin(x * 0.07 - t * 1.4) * 1.8 + 0.6);
    }, (s) => high * 0.075 * (1 + 0.28 * Math.sin(s * 31 - t * 3) * Math.sin(s * 11 + t)));
    for (const piece of bridges) {
      const {x, at, spin, phase} = piece.userData;
      piece.position.set(x + Math.sin(t + phase) * 2, high * (at + 0.1 * Math.sin(t * 1.5 + phase)), 8);
      piece.rotation.set(Math.sin(t * 1.2 + phase) * 0.6, Math.sin(t * 0.8 + phase) * 0.5, t * spin + phase);
    }
    for (const lamp of lamps) {
      const {x, at, spin, phase} = lamp.userData;
      lamp.position.set(x + Math.sin(t * 1.3 + phase) * 1.5, high * (at + 0.08 * Math.sin(t * 2 + phase)), 8.5 + Math.sin(t + phase));
      lamp.rotation.set(t * spin * 0.6, phase, Math.sin(t * 2 + phase) * 0.8);
    }
  };

  return group;
}

// Inside the honey: gold all round, shafts of light, bubbles that rise, and a bee that swims in the light as in amber
export function buildDepth(shared) {
  const group = new THREE.Group();
  const around = new THREE.Mesh(new THREE.SphereGeometry(70, 64, 48), new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.BackSide,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uTime, uKick; varying vec3 vWay; ${NOISE}
      void main() {
        vec3 d = normalize(vWay);
        float up = d.y * 0.5 + 0.5;
        vec3 colour = mix(vec3(0.008, 0.0015, 0.0004), vec3(0.24, 0.07, 0.002), pow(up, 2.4));
        colour += vec3(1.0, 0.56, 0.06) * pow(max(dot(d, normalize(vec3(0.25, 0.75, -0.6))), 0.0), 9.0) * (0.6 + uKick * 0.5);
        vec3 p = d * 3.0 + vec3(fbm3(d * 2.0 + uTime * 0.11), fbm3(d * 2.0 - uTime * 0.13), 0.0) * 2.4;
        float fold = fbm3(p + vec3(0.0, -uTime * 0.18, 0.0));
        colour *= 0.35 + 1.2 * smoothstep(0.3, 0.75, fold);
        colour += vec3(1.0, 0.48, 0.03) * pow(1.0 - abs(fold - 0.55) * 2.0, 12.0) * 0.5 * up;
        float ray = noise3(vec3(atan(d.x, d.z) * 14.0, uTime * 0.6, 0.0));
        colour += vec3(1.0, 0.6, 0.12) * pow(ray, 4.0) * smoothstep(0.0, 0.8, d.y) * 0.45;
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  group.add(around);
  const chance = buildRandom(61);
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 18), new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vN, vV, vAt; void main() { vec4 at = modelMatrix * instanceMatrix * vec4(position, 1.0); vAt = at.xyz;
      vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; vV = cameraPosition - at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `uniform vec3 uSunCol; varying vec3 vN, vV, vAt;
      void main() {
        vec3 n = normalize(vN), v = normalize(vV);
        float rim = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.2);
        float spot = pow(max(dot(reflect(-v, n), normalize(vec3(0.2, 0.8, -0.3))), 0.0), 60.0) + 0.5 * pow(max(dot(reflect(-v, n), normalize(vec3(-0.5, -0.6, 0.4))), 0.0), 40.0);
        vec3 colour = vec3(1.0, 0.68, 0.16) * (rim * 1.3 + 0.04) + vec3(1.0, 0.92, 0.7) * spot * 2.4;
        gl_FragColor = vec4(colour, clamp(rim * 0.85 + spot + 0.05, 0.0, 1.0));
      }`}), 140);
  bubbles.frustumCulled = false;
  group.add(bubbles);
  const list = Array.from({length: 140}, () => ({x: (chance() - 0.5) * 26, y: chance() * 24, z: -chance() * 24 + 5, size: 0.06 + chance() ** 3 * 0.9, speed: 0.7 + chance() * 1.8}));
  const bee = buildBee(shared, {hairs: 6000, seed: 8});
  group.add(bee);
  const dust = buildMotes(500, {size: 0.7, colour: 0xffd070, seed: 62});
  group.add(dust);
  const dummy = new THREE.Object3D();
  group.show = (t, age) => {
    list.forEach((one, k) => {
      dummy.position.set(one.x + Math.sin(t * 1.3 + k) * 0.25, (one.y + age * one.speed * 2) % 24 - 12, one.z);
      dummy.scale.setScalar(one.size);
      dummy.updateMatrix();
      bubbles.setMatrixAt(k, dummy.matrix);
    });
    bubbles.instanceMatrix.needsUpdate = true;
    bee.scale.setScalar(1.7);
    // it rises with the eye towards the light
    bee.position.set(mix(-3.4, 1.4, smooth(0, 4, age)), -0.6 + Math.sin(age * 1.6) * 0.4 + smooth(2.2, 3.6, age) * 2.6, -1.5);
    bee.rotation.set(0.25 + Math.sin(age) * 0.15, -0.35 - age * 0.12, 0.3);
    bee.pose(t, {fly: 1, walk: 0.5, slow: Math.sin(t * 3.4) * 0.7});
    dust.move(t, (k, time, out) => out.set(Math.sin(k * 12.9) * 11, ((k * 0.37 + time * (0.5 + (k % 5) * 0.2)) % 20) - 10, Math.cos(k * 4.7) * 9 - 6), 0.8);
  };

  return group;
}

// The queen of honey: black gold ropes climb out of the lake and braid round an empty middle, in which she rises; then she falls as rain
export function buildQueen(shared) {
  const group = new THREE.Group();
  const honey = buildHoneyMaterial(shared, {wrinkle: 0.2, thickness: 5, bump: 0.2, bend: 0.3, gloss: 0.4});
  const thin = buildHoneyMaterial(shared, {wrinkle: 0.6, thickness: 0.6, bump: 0.05});
  const chance = buildRandom(29);
  const ropes = Array.from({length: 7}, (_, k) => {
    const tube = buildTube(honey, 240, 18);
    group.add(tube);
    return {tube, k, phase: k / 7 * TAU + chance() * 0.4, way: k % 2 ? -0.55 : 1, big: [1.25, 0.45, 0.85, 0.35, 1.05, 0.6, 0.75][k], top: 0.78 + chance() * 0.3};
  });
  const threads = Array.from({length: 24}, (_, k) => {
    const tube = buildTube(thin, 24, 6);
    group.add(tube);
    return {tube, from: k % 7, to: (k * 3 + 2) % 7, at: 0.12 + (k * 0.618) % 1 * 0.7, sag: 1 + chance() * 3};
  });
  const bee = buildBee(shared, {honey: true, seed: 4});
  group.add(bee);
  const rain = buildRain(shared, 520, {seed: 14, size: 0.3});
  group.add(rain);
  const point = (rope, s, t, grow, sunk, out) => {
    const angle = rope.phase + rope.way * s * 4.2 + t * 0.8;
    // in and out as they climb, so that they pass over and under one another; wide enough to leave the middle empty
    const wide = mix(17, 12, smooth(0, 0.6, s)) + Math.sin(s * 9 + rope.k * 2.1 - t * 1.2) * 2.6 - s * s * 2 + sunk * 8;
    // those that pass in front of her stay low, so her body is seen between them
    const front = smooth(0.2, 0.9, Math.sin(angle));
    return out.set(Math.cos(angle) * wide * 1.12, s * grow * rope.top * 34 * (1 - front * 0.45) * (1 - sunk) - 0.4, Math.sin(angle) * wide * 1.12);
  };
  const a = vec(), b = vec();
  // `grow`: the ropes climb. `rise`: she comes up out of the lake. `fall`: seconds since she came apart. `stroke`: her wings, -1 to 1
  group.show = (t, {grow, rise, fall, stroke}) => {
    const sunk = smooth(0, 1.8, fall);
    for (const rope of ropes) {
      rope.tube.visible = grow > 0.02 && fall < 1.6;
      if (!rope.tube.visible) continue;
      rope.tube.set((s, out) => point(rope, s, t, grow, sunk, out),
        (s) => rope.big * (1.45 - s * 0.85 + 0.3 * Math.sin(s * 21 - t * 5 + rope.k)) * (1 - sunk * 0.6)
          * (s > 0.96 ? Math.sqrt(Math.max(0, 1 - ((s - 0.96) / 0.04) ** 2)) + 0.05 : 1));
    }
    for (const {tube, from, to, at, sag} of threads) {
      tube.visible = grow > at + 0.1 && fall < 0.8;
      if (!tube.visible) continue;
      point(ropes[from], at, t, grow, sunk, a);
      point(ropes[to], Math.min(1, at + 0.07), t, grow, sunk, b);
      tube.set((s, out) => out.lerpVectors(a, b, s).setY(mix(a.y, b.y, s) - Math.sin(s * Math.PI) * sag), (s) => 0.13 + 0.3 * (Math.abs(s - 0.5) * 2) ** 4);
    }
    bee.visible = rise > 0.01 && fall < 0.9;
    bee.scale.set(16 * (1 + sunk * 0.3), 16 * (1 - sunk * 0.75), 16 * (1 + sunk * 0.3));
    // head high, she faces the one who looks, and rises from the first moment so that her shape is guessed early
    bee.position.set(0, mix(-13, 23, rise) - sunk * 21 + stroke * 1.4 * (1 - sunk), 0);
    bee.rotation.set(0, -Math.PI / 2, 0.9 - sunk * 0.4, "YZX");
    bee.pose(t, {fly: smooth(0.6, 1, rise), slow: stroke * 0.95, nod: -0.3});
    rain.visible = fall > 0;
    rain.show(Math.max(0, fall) * 22, {centre: vec(0, 17, 0), wide: 44, high: 34, long: 2.6, shine: 0.5 + smooth(0, 0.6, fall)});
  };

  return group;
}

// Wax and honey wound into one another as marbled paper: smooth bands of black, cream and gold that turn round an open eye
function marbleVeil(shared) {
  const uniforms = {...shared, uAge: {value: 0}, uOpen: {value: 0}, uClose: {value: 0}};
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(220, 200), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vAt; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `uniform float uAge, uOpen, uClose, uKick, uTime; uniform vec3 uSunCol, uMoonCol; varying vec3 vAt; ${NOISE}
      // the height of the skin, 0 to 1 in one band's turn
      vec3 bands(vec2 p) {
        float r = length(p);
        float turn = atan(p.y, p.x) + uAge * (17.0 / (r + 9.0) + 0.45);
        vec2 q = vec2(cos(turn), sin(turn)) * (1.0 + r * 0.07);
        // one slow wave of noise, so the bands stay smooth
        float warp = noise3(vec3(q * 0.75, r * 0.025 + uTime * 0.03));
        float phase = turn * 3.0 / 6.2831853 + log(r + 6.0) * 1.6 + warp * 0.55;
        return vec3(fract(phase), r, warp);
      }
      void main() {
        vec2 p = vAt.xy;
        vec3 here = bands(p);
        float r = here.y;
        // ragged only once it is wide: it starts as one round eye
        float edge = noise3(vec3(p * 0.08, 2.0)) * 9.0 * smoothstep(8.0, 45.0, uOpen);
        if (r + edge > uOpen || (uClose > 0.0 && r + edge * 0.5 < uClose)) discard;
        // sharp bands, as paint lies on water; the width of a pixel is capped where one turn of the bands meets the next
        float b = here.x, soft = 0.006 + min(fwidth(b), 0.02);
        vec3 black = vec3(0.016, 0.008, 0.004), cream = vec3(0.8, 0.74, 0.6), gold = vec3(0.6, 0.29, 0.015), amber = vec3(0.17, 0.05, 0.003);
        vec3 colour = mix(black, amber, smoothstep(0.38 - soft, 0.38 + soft, b));
        colour = mix(colour, gold, smoothstep(0.5 - soft, 0.5 + soft, b));
        colour = mix(colour, cream, smoothstep(0.63 - soft, 0.63 + soft, b));
        colour = mix(colour, gold, smoothstep(0.83 - soft, 0.83 + soft, b));
        colour = mix(colour, black, smoothstep(0.92 - soft, 0.92 + soft, b));
        // thin veins drawn along the cream, as a comb draws marbled paper
        colour = mix(colour, black, (1.0 - smoothstep(0.012, 0.012 + soft, abs(b - 0.73))) * 0.85);
        colour = mix(colour, gold, (1.0 - smoothstep(0.01, 0.01 + soft, abs(b - 0.2))) * 0.9);
        colour = mix(colour, cream, (1.0 - smoothstep(0.006, 0.006 + soft, abs(b - 0.3))) * 0.7);
        // a soft swelling of each band catches gold light from one side and the moon from the other
        vec3 n = normalize(vec3(-(cos(6.2831853 * bands(p + vec2(0.5, 0.0)).x) - cos(6.2831853 * b)), -(cos(6.2831853 * bands(p + vec2(0.0, 0.5)).x) - cos(6.2831853 * b)), 1.6));
        float sun = max(dot(n, normalize(vec3(-0.5, 0.6, 0.6))), 0.0), moon = max(dot(n, normalize(vec3(0.7, -0.35, 0.55))), 0.0);
        colour *= 0.28 + sun * 0.7;
        colour += uSunCol * pow(sun, 30.0) * 0.55 + uMoonCol * (pow(moon, 8.0) * 0.45);
        // the open eye in the middle, its rim of gold
        float eye = 5.4 + sin(atan(p.y, p.x) * 3.0 + uAge * 2.0) * 0.4;
        colour = mix(vec3(0.02, 0.008, 0.002) + amber * smoothstep(eye, 0.0, r) * 0.5, colour, smoothstep(eye - 0.4, eye + 0.4, r));
        colour += vec3(1.2, 0.62, 0.05) * exp(-pow((r - eye) * 1.3, 2.0));
        colour += vec3(1.4, 0.75, 0.08) * exp(-pow((r + edge - uOpen) * 0.5, 2.0)) * step(uOpen, 120.0);
        if (uClose > 0.0) colour += vec3(1.4, 0.75, 0.08) * exp(-pow((r + edge * 0.5 - uClose) * 0.6, 2.0));
        gl_FragColor = vec4(colour * (1.0 + uKick * 0.12), 1.0);
      }`}));
  veil.position.z = 15;
  veil.frustumCulled = false;
  veil.show = (age, open, close) => {
    veil.visible = open > 0;
    uniforms.uAge.value = age;
    uniforms.uOpen.value = open;
    uniforms.uClose.value = close;
  };

  return veil;
}

// The great wall of the third event, with the vaults' wax that hangs down in long tongues as it softens
export function buildMelt(shared, material) {
  const group = new THREE.Group();
  const wall = buildComb(shared, material, {wide: 110, high: 96, cell: 2.5, seed: 47, tone: 0.9, toneSpread: 1.3, honey: 0, capped: 0.14, ragged: false,
    surface: (x, y) => vec(x, y, Math.sin(x * 0.11) * 3 + Math.sin(y * 0.13 + x * 0.05) * 2)});
  group.add(wall);
  const chance = buildRandom(77);
  // every other tongue is black honey that pours, the rest amber wax gone soft
  const dark = buildHoneyMaterial(shared, {wrinkle: 0.3, thickness: 3, bump: 0.1, gloss: 0.6});
  const tongues = Array.from({length: 11}, (_, k) => {
    const tube = k % 2 ? buildTube(dark, 90, 20) : waxTube(material, (s, out) => out.set(0, -s, 0), () => 1, {tone: 1.2 + (k % 3) * 0.4, steps: 90, sides: 20});
    group.add(tube);
    return {tube, x: -40 + k * 8 + chance() * 4, top: 26 + chance() * 12, long: 18 + chance() * 34, big: 1.3 + chance() * 1.9, late: chance() * 0.35, z: 8 + chance() * 5};
  });
  const eye = buildDrop(shared, {wrinkle: 0.3});
  const veil = marbleVeil(shared);
  const bees = buildMotes(300, {size: 2, colour: 0xffd070, seed: 16});
  group.add(eye, veil, bees);
  // `age` seconds into the event; `sag` 0 to 1 the tongues; `open` and `close` the radius of the marble; `rebuilt` shows the bees
  group.show = (t, {age, sag, open, close, rebuilt}) => {
    for (const {tube, x, top, long, big, late, z} of tongues) {
      const down = smooth(0, 1, clamp((sag - late * 0.5) / (1 - late * 0.5)));
      tube.visible = down > 0.01 && open < 60;
      if (!tube.visible) continue;
      tube.set((s, out) => out.set(x + Math.sin(s * 3 + x) * 1.6 * s + Math.sin(age * 3 + x) * s * s, top - s * long * down, z + Math.sin(s * Math.PI) * 3),
        (s) => big * (1.6 * Math.exp(-s * 7) + 0.55 + 0.75 * smooth(0.6, 0.93, s)) * (s > 0.93 ? Math.sqrt(Math.max(0, 1 - ((s - 0.93) / 0.07) ** 2)) + 0.04 : 1));
    }
    veil.show(Math.max(0, age - 2.3), open, close);
    eye.visible = open > 30 && close < 4;
    if (eye.visible) eye.show(vec(0, 4.6, 16.5), 2.2 + Math.sin(age * 3) * 0.1, 3 + Math.sin(age * 1.4) * 0.7, age, true);
    bees.move(t, (k, time, out) => {
      const angle = k * 2.39 + time * (0.5 + (k % 4) * 0.2), wide = 6 + (k % 37);
      return out.set(Math.cos(angle) * wide, Math.sin(angle) * wide, 8 + (k % 5));
    }, rebuilt);
  };

  return group;
}
