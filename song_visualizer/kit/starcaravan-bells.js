// The sixty-four bells of Caravan of Stars: small brass bells on one plaited rope, each with a pitch of its own. The rope hangs in a bow between each two of the places it is tied to.
import * as THREE from "three";
import {AIR, NOISE} from "./starcaravan-air.js";
import {THROUGH_LAKE} from "./starcaravan-land.js";

export const BELLS = 64;
const ROPE = 480;

// The outline of a bell from its loop to its rim and back inside; the clapper is a second small shape
function buildBellShape() {
  const outline = [[0.0, 0.02], [0.10, 0.0], [0.17, -0.04], [0.215, -0.13], [0.235, -0.26], [0.26, -0.42], [0.31, -0.56], [0.375, -0.66], [0.40, -0.70], [0.385, -0.715], [0.35, -0.70], [0.27, -0.55], [0.22, -0.38], [0.19, -0.20], [0.10, -0.08], [0.0, -0.07]].map(([x, y]) => new THREE.Vector2(x, y));
  const partList = [new THREE.LatheGeometry(new THREE.SplineCurve(outline).getPoints(60), 48), new THREE.TorusGeometry(0.085, 0.026, 10, 22).translate(0, 0.085, 0), new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8).translate(0, -0.36, 0), new THREE.SphereGeometry(0.075, 16, 12).translate(0, -0.68, 0)];
  const spot = [], normal = [], kind = [], list = [];
  partList.forEach((part, number) => { const start = spot.length / 3; spot.push(...part.attributes.position.array); normal.push(...part.attributes.normal.array); for (let one = 0; one < part.attributes.position.count; one += 1) kind.push(number); for (const at of part.index.array) list.push(start + at); });
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1));
  geometry.setIndex(list);

  return geometry;
}

// `hang(placeList, {sag, second, swing, size, levels})`: ties the rope to the places in their order. `sag`: how far a bow hangs down, as a share of its width; `swing`: how much the bells sway
export function buildBells(air) {
  const shape = buildBellShape(), hung = new THREE.InstancedBufferAttribute(new Float32Array(BELLS * 4), 4).setUsage(THREE.DynamicDrawUsage), sway = new THREE.InstancedBufferAttribute(new Float32Array(BELLS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  shape.setAttribute("aHung", hung);
  shape.setAttribute("aSway", sway);
  shape.instanceCount = BELLS;
  const ropeShape = new THREE.BufferGeometry(), ropeSpot = new THREE.Float32BufferAttribute(new Float32Array((ROPE + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage), ropeNext = new THREE.Float32BufferAttribute(new Float32Array((ROPE + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage), side = [], ropeList = [];
  for (let one = 0; one <= ROPE; one += 1) { side.push(-1, one, 1, one); if (one < ROPE) ropeList.push(one * 2, one * 2 + 1, one * 2 + 2, one * 2 + 1, one * 2 + 3, one * 2 + 2); }
  ropeShape.setAttribute("position", ropeSpot);
  ropeShape.setAttribute("aNext", ropeNext);
  ropeShape.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 2));
  ropeShape.setIndex(ropeList);
  const own = {thick: {value: 0.07}, silver: {value: 0}}, HIDE = "if (flip < 0.0 && !isInLake(vWorld)) discard;";

  const meshList = [1, -1].flatMap((flip) => {
    const uniforms = {...air, ...own, flip: {value: flip}};
    const bells = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
      vertexShader: `uniform float flip; attribute float aKind; attribute vec4 aHung, aSway; varying vec3 vWorld, vNormal_, vOwn; varying float vKind, vLevel;
        void main() { vec3 p = position, n = normal; float lean = aSway.x * (aKind > 1.5 ? 1.9 : 1.0), side = aSway.y * (aKind > 1.5 ? 1.7 : 1.0), c = cos(lean), s = sin(lean); p.xy = mat2(c, s, -s, c) * p.xy; n.xy = mat2(c, s, -s, c) * n.xy; c = cos(side); s = sin(side); p.zy = mat2(c, s, -s, c) * p.zy; n.zy = mat2(c, s, -s, c) * n.zy; c = cos(aSway.w); s = sin(aSway.w); p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz;
          vWorld = (aHung.xyz + p * aHung.w - vec3(0.0, 0.17 * aHung.w, 0.0)) * vec3(1.0, flip, 1.0); vNormal_ = n * vec3(1.0, flip, 1.0); vOwn = position; vKind = aKind; vLevel = aSway.z; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip, silver; varying vec3 vWorld, vNormal_, vOwn; varying float vKind, vLevel;
        void main() {
          ${HIDE} vec3 view = normalize(cameraPosition - vWorld), n = normalize(vNormal_); bool isInside = dot(n, view) < 0.0; if (isInside) n = -n; vec3 at = vWorld * vec3(1.0, flip, 1.0), up_ = n * vec3(1.0, flip, 1.0), eye = view * vec3(1.0, flip, 1.0);
          // brass with cut rings and small leaves round the shoulder, darker where hands do not polish it
          float way = atan(vOwn.z, vOwn.x), ring = max(smoothstep(0.014, 0.004, abs(vOwn.y + 0.50)), smoothstep(0.012, 0.004, abs(vOwn.y + 0.185))), leaf = smoothstep(0.012, 0.0, abs(vOwn.y + 0.34 - 0.075 * abs(sin(way * 6.0)))) * step(vKind, 0.5), worn = noise2(vec2(way * 5.0, vOwn.y * 14.0)), cut = max(ring, leaf) * step(vKind, 0.5);
          vec3 brass = mix(vec3(0.58, 0.31, 0.08), vec3(0.88, 0.58, 0.20), worn); brass = mix(brass, vec3(0.78, 0.84, 0.94), silver * 0.75); brass *= 1.0 - 0.62 * cut; if (isInside && vKind < 0.5) brass *= 0.35;
          vec3 back = reflect(-eye, up_), sky = airAt(normalize(vec3(back.x, abs(back.y) + 0.02, back.z)), 0.0); if (back.y < 0.0) sky = mix(hazeColour, vec3(0.44, 0.30, 0.20) * (skyLow + sunColour), 0.7) * 0.6; float edge = pow(1.0 - max(dot(up_, eye), 0.0), 4.0); vec3 colour = brass * sky * 1.25 + lightIt(brass, up_, at) * 0.45 + sunColour * pow(max(dot(back, sunWay), 0.0), 60.0) * 1.6 * brass + edge * sky * 0.5;
          if (vKind > 1.5) colour = lightIt(vec3(0.34, 0.24, 0.16), up_, at) + 0.3 * sky * vec3(0.4, 0.3, 0.2); float ring_ = smoothstep(-0.72, -0.35, -vOwn.y - 0.9); colour += mix(vec3(1.0, 0.66, 0.24), vec3(0.62, 0.80, 1.0), silver) * vLevel * (vKind > 1.5 ? 2.0 : 0.08 + 0.7 * smoothstep(0.30, 0.72, -vOwn.y) + (isInside ? 1.2 : 0.0)); gl_FragColor = vec4(intoAir(colour, vWorld), 1.0);
        }`}));
    const rope = new THREE.Mesh(ropeShape, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
      vertexShader: "uniform float flip, thick; attribute vec3 aNext; attribute vec2 aSide; varying vec3 vWorld, vAcross, vUp; varying vec2 vAt; void main() { vec3 p = position * vec3(1.0, flip, 1.0), next = aNext * vec3(1.0, flip, 1.0), to = normalize(cameraPosition - p), across = normalize(cross(next - p, to)); float wide = max(thick, 0.0011 * length(cameraPosition - p)); vWorld = p + across * aSide.x * wide; vAcross = across; vUp = to; vAt = aSide; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
      fragmentShader: `${NOISE} ${AIR} ${THROUGH_LAKE} uniform float flip; varying vec3 vWorld, vAcross, vUp; varying vec2 vAt; void main() { ${HIDE} vec3 n = normalize(vAcross * vAt.x + vUp * sqrt(max(1.0 - vAt.x * vAt.x, 0.0))) * vec3(1.0, flip, 1.0); float strand = fract(vAt.y * 1.6 + vAt.x * 0.5), dark = smoothstep(0.0, 0.25, strand) * smoothstep(1.0, 0.75, strand); vec3 own = mix(vec3(0.42, 0.10, 0.10), vec3(0.86, 0.66, 0.40), step(1.0, mod(vAt.y * 1.6 + vAt.x * 0.5, 2.0))) * (0.45 + 0.65 * dark); gl_FragColor = vec4(intoAir(lightIt(own, n, vWorld * vec3(1.0, flip, 1.0)), vWorld), 1.0); }`}));
    for (const mesh of [bells, rope]) { mesh.frustumCulled = false; mesh.renderOrder = flip < 0 ? -5 : 0; }

    return [bells, rope];
  });

  const at = {x: 0, y: 0, z: 0};
  function findRope(placeList, share, sag, sink) {
    const along = share * (placeList.length - 1), first = Math.min(placeList.length - 2, Math.floor(along)), part = along - first, a = placeList[first], b = placeList[first + 1], wide = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), low = 4 * part * (1 - part) * wide * sag * sink(first, part);
    at.x = a.x + (b.x - a.x) * part; at.y = a.y + (b.y - a.y) * part - low; at.z = a.z + (b.z - a.z) * part;

    return at;
  }

  return {meshList, silver: own.silver, hang(placeList, {sag = 0.16, second = 0, swing = 0.14, size = 0.9, levels = []} = {}) {
    meshList.forEach((mesh) => { mesh.visible = placeList.length > 1; });
    if (placeList.length < 2) return;
    // each bow swings a little by itself
    const sink = (bow, part) => 1 + swing * 0.35 * Math.sin(second * 2.1 + bow * 1.7) + swing * 0.10 * Math.sin(second * 3.7 + part * 9);
    const spots = [];
    for (let one = 0; one <= ROPE; one += 1) { const {x, y, z} = findRope(placeList, one / ROPE, sag, sink); spots.push([x, y, z]); }
    for (let one = 0; one <= ROPE; one += 1) { const next = one < ROPE ? spots[one + 1] : spots[one].map((value, axis) => value * 2 - spots[one - 1][axis]); for (const edge of [0, 1]) { ropeSpot.setXYZ(one * 2 + edge, ...spots[one]); ropeNext.setXYZ(one * 2 + edge, ...next); } }
    for (let bell = 0; bell < BELLS; bell += 1) {
      const {x, y, z} = findRope(placeList, (bell + 0.5) / BELLS, sag, sink), level = levels[bell] ?? 0, own_ = (bell * 0.618) % 1;
      hung.setXYZW(bell, x, y, z, size * (0.82 + 0.36 * own_));
      sway.setXYZW(bell, swing * (Math.sin(second * 3.1 + bell * 1.3) + 1.1 * level * Math.sin(second * 11 + bell)), swing * 0.8 * Math.sin(second * 2.6 + bell * 2.1), level, own_ * 6.28);
    }
    for (const one of [ropeSpot, ropeNext, hung, sway]) one.needsUpdate = true;
  }};
}
