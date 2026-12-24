// The bell itself: a strong curved wall of dark steel with raised ornament, hammer marks and soot. Where it was struck, it keeps the colours
// steel takes from heat: straw, gold, rose, violet. Its inside is warm. Its clapper hangs apart, since it swings by itself.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./bell-light.js";

export const RADIUS = 13, HIGH = 21, HANG = 25, MOST_MARKS = 10;           // HANG: from the lip up to the axle it swings on
const TAU = Math.PI * 2;

// share of the height -> share of the radius, outside and inside
const OUTSIDE = [[0, 0.955], [0.012, 0.99], [0.035, 1.0], [0.075, 0.985], [0.12, 0.93], [0.18, 0.85], [0.26, 0.765], [0.36, 0.695], [0.48, 0.64], [0.6, 0.6], [0.72, 0.572], [0.8, 0.555], [0.86, 0.535], [0.905, 0.495], [0.94, 0.43], [0.965, 0.34], [0.985, 0.22], [1.0, 0.0]];
const INSIDE = [[0, 0.955], [0.02, 0.9], [0.07, 0.83], [0.14, 0.775], [0.24, 0.69], [0.36, 0.63], [0.5, 0.58], [0.66, 0.545], [0.8, 0.51], [0.87, 0.45], [0.915, 0.34], [0.94, 0.18], [0.95, 0.0]];
const curveOf = (list) => new THREE.CatmullRomCurve3(list.map(([h, r]) => new THREE.Vector3(r, h, 0)), false, "centripetal");

/** How far the outer wall stands from the middle at a share of the height. */
export function wallAt(h) {
  const n = Math.max(1, OUTSIDE.findIndex(([high]) => high >= h)), [h0, r0] = OUTSIDE[n - 1], [h1, r1] = OUTSIDE[n];
  return (r0 + ((r1 - r0) * (h - h0)) / (h1 - h0)) * RADIUS;
}

function buildWall(list, along, round, isInside) {
  const pointList = curveOf(list).getPoints(along), place = [], normal = [], share = [], index = [];
  pointList.forEach((point, n) => {
    const a = pointList[Math.max(0, n - 1)], b = pointList[Math.min(along, n + 1)], dr = (b.x - a.x) * RADIUS, dy = (b.y - a.y) * HIGH, long = Math.hypot(dr, dy) || 1, way = isInside ? -1 : 1;
    for (let k = 0; k <= round; k += 1) {
      const turn = (k / round) * TAU, c = Math.cos(turn), s = Math.sin(turn), r = Math.max(0, point.x) * RADIUS;
      place.push(c * r, point.y * HIGH, s * r);
      normal.push((c * dy * way) / long, (-dr * way) / long, (s * dy * way) / long);
      share.push(k / round, point.y, isInside ? 1 : 0);
      if (n < along && k < round) { const p = n * (round + 1) + k; index.push(p, p + round + 1, p + 1, p + 1, p + round + 1, p + round + 2); }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aShare", new THREE.Float32BufferAttribute(share, 3));
  geometry.setIndex(index);
  return geometry;
}

// The raised ornament, unrolled: ropes, waves that curl, a vine with leaves, small stars, and the name once. White stands highest.
function paintOrnament() {
  const wide = 8192, high = 2048, canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high}), pen = canvas.getContext("2d");
  const y = (h) => high * (1 - h);
  pen.fillStyle = "#000"; pen.fillRect(0, 0, wide, high);
  pen.lineCap = "round"; pen.lineJoin = "round";
  const line = (h, thick, tone = 210) => { pen.fillStyle = `rgb(${tone},${tone},${tone})`; pen.fillRect(0, y(h) - thick / 2, wide, thick); };
  for (const [h, thick] of [[0.13, 16], [0.146, 8], [0.262, 8], [0.278, 18], [0.545, 10], [0.56, 20], [0.575, 10], [0.775, 18], [0.792, 8], [0.866, 12]]) line(h, thick);
  // a rope: slanted strands side by side
  const rope = (h, thick) => { for (let n = 0; n < 256; n += 1) { const x = (n + 0.5) * (wide / 256); pen.strokeStyle = "#dcdcdc"; pen.lineWidth = 17; pen.beginPath(); pen.moveTo(x - 13, y(h) + thick / 2); pen.quadraticCurveTo(x, y(h), x + 13, y(h) - thick / 2); pen.stroke(); } };
  rope(0.108, 34); rope(0.82, 30);
  // waves that curl over, one after the other
  const WAVES = 24, step = wide / WAVES;
  for (let n = 0; n < WAVES; n += 1) {
    const x = n * step, base = y(0.158), tall = y(0.158) - y(0.25);
    pen.strokeStyle = "#e6e6e6"; pen.lineWidth = 26; pen.beginPath(); pen.moveTo(x, base);
    pen.bezierCurveTo(x + step * 0.35, base, x + step * 0.42, base - tall, x + step * 0.72, base - tall * 0.95); pen.stroke();
    pen.lineWidth = 20; pen.beginPath();
    for (let k = 0; k <= 40; k += 1) { const a = -Math.PI / 2 + (k / 40) * Math.PI * 2.7, r = tall * 0.36 * (1 - (k / 40) * 0.72); pen.lineTo(x + step * 0.72 + Math.cos(a) * r, base - tall * 0.59 + Math.sin(a) * r); }
    pen.stroke();
    pen.lineWidth = 10; pen.strokeStyle = "#a8a8a8"; pen.beginPath(); pen.moveTo(x + step * 0.1, base - 6); pen.bezierCurveTo(x + step * 0.45, base - 8, x + step * 0.5, base - tall * 0.45, x + step * 0.52, base - tall * 0.6); pen.stroke();
  }
  // a vine that swings up and down, a leaf in each bow, with its ribs
  const BOWS = 32, bow = wide / BOWS, mid = y(0.668), swing = (y(0.6) - y(0.74)) * 0.27;
  pen.strokeStyle = "#cfcfcf"; pen.lineWidth = 17; pen.beginPath();
  for (let k = 0; k <= 1024; k += 1) pen.lineTo((k / 1024) * wide, mid + Math.sin((k / 1024) * BOWS * Math.PI) * swing);
  pen.stroke();
  for (let n = 0; n < BOWS; n += 1) {
    const side = n % 2 ? 1 : -1, x = (n + 0.5) * bow, from = mid - side * swing * -1, long = swing * 2.6;
    pen.save(); pen.translate(x - bow * 0.16, from); pen.rotate(side > 0 ? -0.5 : 0.5); pen.scale(1, -side);
    pen.fillStyle = "#b4b4b4"; pen.beginPath(); pen.moveTo(0, 0);
    pen.bezierCurveTo(-long * 0.52, long * 0.25, -long * 0.42, long * 0.72, 0, long); pen.bezierCurveTo(long * 0.42, long * 0.72, long * 0.52, long * 0.25, 0, 0); pen.fill();
    pen.strokeStyle = "#f4f4f4"; pen.lineWidth = 9; pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(0, long * 0.94); for (const [s, w] of [[0.28, 0.3], [0.48, 0.32], [0.68, 0.22]]) for (const k of [-1, 1]) { pen.moveTo(0, long * (s - 0.1)); pen.lineTo(k * long * w, long * (s + 0.1)); } pen.stroke();
    pen.restore();
  }
  // small stars with seven rays between two ropes
  for (let n = 0; n < 40; n += 1) { pen.save(); pen.translate((n + 0.5) * (wide / 40), y(0.842)); pen.fillStyle = "#e8e8e8"; pen.beginPath(); for (let k = 0; k < 14; k += 1) { const r = k % 2 ? 10 : 24, a = (k / 14) * TAU; pen.lineTo(Math.cos(a) * r, Math.sin(a) * r); } pen.fill(); pen.restore(); }
  // the name, once, in the wide free field
  pen.font = "700 250px Georgia, serif"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillStyle = "#e4e4e4"; pen.fillText("PJ ABSI", wide * 0.75, y(0.41), 1150);
  // soft shoulders: a blurred copy under the sharp one
  const soft = Object.assign(document.createElement("canvas"), {width: wide, height: high}), brush = soft.getContext("2d");
  brush.filter = "blur(7px)"; brush.drawImage(canvas, 0, 0);
  brush.filter = "blur(2px)"; brush.globalAlpha = 0.45; brush.drawImage(canvas, 0, 0);
  const texture = new THREE.CanvasTexture(soft);
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

export const GLSL_STEEL = `
  // light on steel: the surrounding it mirrors, soft where it is rough, and the sun's own shine
  vec3 steel(vec3 base, vec3 n, vec3 view, vec3 at, float rough, float open_) {
    vec3 r = reflect(-view, n); float facing = max(dot(n, view), 0.0); vec3 f = base + (1.0 - base) * pow(1.0 - facing, 5.0) * (1.0 - rough * 0.7);
    vec3 h = normalize(uFrom + view); float a = rough * rough + 0.002, nh = max(dot(n, h), 0.0), d = a * a / (3.1416 * pow(nh * nh * (a * a - 1.0) + 1.0, 2.0));
    vec3 toFlash = uFlashAt - at; float far = dot(toFlash, toFlash); vec3 hf = normalize(normalize(toFlash) + view);
    return f * (aroundOf(r, rough) * open_ + uKey * min(d, 9.0) * max(dot(n, uFrom), 0.0) * 0.28 + uFlashCol * uFlash * (pow(max(dot(n, hf), 0.0), 24.0) * 3.0 + max(dot(n, normalize(toFlash)), 0.0) * 0.5) * 900.0 / (250.0 + far));
  }`;

export function buildForm(light) {
  const own = {uOrnament: {value: paintOrnament()}, uSoot: {value: 0.6}, uShake: {value: 0}, uBeatRing: {value: 0}, uGlow: {value: 0}, uClear: {value: 0}, uDome: {value: 0}, uClimbs: {value: [-1, -1, -1, -1]}, uHeat: {value: new THREE.Color(1, 0.45, 0.2)},
    // each mark: its turn, its height, its age, its strength
    uMarks: {value: Array.from({length: MOST_MARKS}, () => new THREE.Vector4(0, 0, -1, 0))}};
  const uniforms = {...light, ...own};
  const material = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, transparent: false,
    vertexShader: `${GLSL_NOISE} attribute vec3 aShare; uniform float uShake, uTime; varying vec3 vAt, vNormal_, vAlong, vRest; varying vec3 vShare;
      void main() {
        vShare = aShare; vRest = position; float a = aShare.x * ${TAU.toFixed(5)};
        // a struck bell bends into four waves round its lip
        float bends = uShake * cos(a * 4.0) * sin(uTime * 95.0) * smoothstep(0.75, 0.0, aShare.y); vec3 p = position; p.xz *= 1.0 + bends * 0.02;
        vec4 at = modelMatrix * vec4(p, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * normal; vAlong = mat3(modelMatrix) * vec3(-sin(a), 0.0, cos(a)); gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_STEEL} uniform sampler2D uOrnament; uniform float uSoot, uShake, uGlow, uBeatRing, uClear, uDome, uClimbs[4]; uniform vec3 uHeat; uniform vec4 uMarks[${MOST_MARKS}]; varying vec3 vAt, vNormal_, vAlong, vRest, vShare;
      float high(vec2 p) { return texture2D(uOrnament, vec2(1.0 - p.x, p.y)).r; }   // seen from outside it runs the other way round
      // the colours steel keeps from heat, from the cold rim inwards
      vec3 temper(float k) { vec3 c = mix(vec3(0.6, 0.6, 0.62), vec3(0.95, 0.78, 0.42), smoothstep(0.05, 0.3, k)); c = mix(c, vec3(0.93, 0.5, 0.42), smoothstep(0.3, 0.5, k)); c = mix(c, vec3(0.62, 0.36, 0.72), smoothstep(0.5, 0.72, k)); return mix(c, vec3(0.38, 0.55, 0.88), smoothstep(0.72, 0.95, k)); }
      void main() {
        bool inside = vShare.z > 0.5; vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); vec3 across = normalize(vAlong), up = normalize(cross(n, across)); if (up.y < 0.0) up = -up;
        float far = distance(cameraPosition, vAt), near = smoothstep(90.0, 14.0, far); vec2 uv = vec2(vShare.x, vShare.y);
        float relief = 0.0, cut = 1.0; vec2 slope = vec2(0.0);
        if (!inside) {
          float e = 0.0006 + far * 0.000012; relief = high(uv); slope = vec2(high(uv + vec2(e, 0.0)) - high(uv - vec2(e, 0.0)), high(uv + vec2(0.0, e * 3.6)) - high(uv - vec2(0.0, e * 3.6))) * (0.0006 / e) * 1.5;
          // the ground beside a raised edge lies in its shade
          float round_ = (high(uv + vec2(0.0022, 0.0)) + high(uv - vec2(0.0022, 0.0)) + high(uv + vec2(0.0, 0.008)) + high(uv - vec2(0.0, 0.008))) * 0.25; cut = 1.0 - clamp(round_ - relief, 0.0, 1.0) * 1.1;
        }
        // hammer marks: shallow bowls side by side; and the fine grain of cast steel
        vec3 q = vRest * (inside ? 0.75 : 1.05); vec2 dent = vec2(noise(q) - noise(q + across * 0.35), noise(q) - noise(q + vec3(0.0, 0.35, 0.0))) * 0.3; vec2 grain = vec2(noise(vRest * 9.0) - 0.5, noise(vRest * 9.0 + 7.0) - 0.5) * 0.05 * near;
        n = normalize(n - across * (slope.x + dent.x + grain.x) - up * (slope.y + dent.y + grain.y));
        float cloudy = fbm(vRest * 0.32), fine = noise(vRest * vec3(3.0, 1.2, 3.0));
        float rough = 0.24 + cloudy * 0.26 + fine * 0.08 - relief * 0.12; vec3 base = mix(vec3(0.4, 0.42, 0.46), vec3(0.6, 0.62, 0.66), smoothstep(0.3, 0.75, cloudy) + relief * 0.35);
        // soot lies in the depths first, and streaks run down from the crown
        float streak = noise(vec3(vShare.x * 90.0, vRest.y * 0.12, 1.0)), dirt = clamp(uSoot * 1.5 - 0.35 + (0.5 - relief) * 0.35 + (streak - 0.5) * 0.7 + (cloudy - 0.5) * 1.1, 0.0, 1.0) * step(0.001, uSoot);
        vec3 glow = vec3(0.0);
        for (int k = 0; k < ${MOST_MARKS}; k++) { vec4 one = uMarks[k]; if (one.z < 0.0 || inside) continue;
          float da = abs(fract(vShare.x - one.x + 0.5) - 0.5) * 6.2832 * 0.68 * ${RADIUS.toFixed(1)}, dh = (vShare.y - one.y) * ${HIGH.toFixed(1)}, r = length(vec2(da, dh)) + (cloudy - 0.5) * 2.2, size = 3.0 + 4.0 * one.w;
          float k2 = clamp(1.0 - r / size, 0.0, 1.0); if (k2 <= 0.0) continue; float come = smoothstep(0.0, 1.6, one.z);
          base = mix(base, temper(k2) * 0.82, smoothstep(0.0, 0.18, k2) * come * 0.85); dirt *= 1.0 - smoothstep(0.0, 0.25, k2) * smoothstep(0.0, 0.12, one.z); rough = mix(rough, 0.2, k2 * 0.5);
          glow += mix(vec3(1.0, 0.24, 0.05), vec3(1.0, 0.82, 0.5), k2) * k2 * k2 * exp(-one.z * 1.7) * one.w * 1.7; }
        base = mix(base, vec3(0.035, 0.032, 0.03), dirt * 0.9); rough = mix(rough, 0.72, dirt);
        float open_ = cut; vec3 c;
        if (inside) {
          // the hollow sees little of the sky: only what comes in at the lip, warm from wall to wall
          float deep = smoothstep(0.0, 0.8, vShare.y); base = mix(vec3(0.62, 0.45, 0.3), vec3(0.5, 0.34, 0.22), deep); c = steel(base, n, view, vAt, 0.5, 0.75 - 0.6 * deep) + base * uGroundCol * (0.35 - 0.25 * deep) + base * vec3(1.0, 0.55, 0.25) * 0.1;
          // while the eye is in here: rings of light climb from the lip to the crown, one after each blow, and light the wall round them
          if (uDome > 0.0) { c += base * vec3(1.0, 0.7, 0.42) * (0.35 + 0.35 * n.y * n.y + 0.5 * deep) * uDome; for (int k = 0; k < 4; k++) { if (uClimbs[k] < 0.0) continue; float at = uClimbs[k] * 0.95, d = (vShare.y - at) * 21.0 + 0.35 * sin(vShare.x * 6.2832 * 24.0 + uTime * 9.0) * (0.3 + uClimbs[k]), dim = exp(-uClimbs[k] * 0.7) * uDome; c += (vec3(1.0, 0.66, 0.28) * exp(-d * d * 0.35) * 0.55 + vec3(1.0, 0.9, 0.7) * exp(-d * d * 9.0) * 1.7) * dim * (0.65 + 0.7 * fine); } }
        } else c = steel(base, n, view, vAt, clamp(rough, 0.12, 0.9), open_) + base * airOf(n) * 0.12;
        // the sound in the wall: thin bright rings that climb from the lip, brightest on the ornament
        float climb = abs(fract(vShare.y * 1.0 - uBeatRing) - 0.5) * 2.0; c += uRing * uShake * smoothstep(0.93, 1.0, climb) * (0.25 + relief) * 0.9;
        c += uHeat * uGlow * (0.35 + 0.65 * relief + 0.3 * cloudy) * (0.5 + 0.8 * pow(1.0 - max(dot(n, view), 0.0), 2.0)) + glow;
        // full of sound the wall grows clear as glass, and its ribs stay
        float ribs = smoothstep(0.86, 1.0, abs(sin(vShare.x * 6.2832 * 12.0))) + smoothstep(0.9, 1.0, abs(sin(vShare.y * 26.0)));
        gl_FragColor = vec4(hazed(c, vAt), inside ? 1.0 - uClear * mix(0.86, 0.3, clamp(ribs + pow(1.0 - abs(dot(n, view)), 3.0), 0.0, 1.0)) : 1.0);
      }`});
  const group = new THREE.Group(), body = new THREE.Group();
  const outer = new THREE.Mesh(buildWall(OUTSIDE, 150, 256, false), material), inner = new THREE.Mesh(buildWall(INSIDE, 60, 160, true), material), clear = new THREE.Mesh(inner.geometry, material.clone());
  Object.assign(clear.material, {uniforms, transparent: true, depthWrite: false});
  clear.renderOrder = 12;
  clear.visible = false;
  body.add(clear);
  body.add(outer, inner);
  body.position.y = -HANG;
  group.add(body);
  return Object.assign(group, {own, body, outer, inner, material, setClear(share) { own.uClear.value = share; clear.visible = share > 0; outer.visible = inner.visible = share <= 0; }});
}

/** Beams, straps, the axle and the clapper: solid things of iron and old oak. `kind` 0 iron, 1 oak, 2 rope. */
export function buildFrameMaterial(light, more = {}) {
  return new THREE.ShaderMaterial({uniforms: {...light, ...more}, side: THREE.DoubleSide,
    vertexShader: "attribute float aKind; varying vec3 vAt, vNormal_, vRest; varying float vKind; void main() { vKind = aKind; vRest = position; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vNormal_ = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} ${GLSL_STEEL} varying vec3 vAt, vNormal_, vRest; varying float vKind;
      void main() { vec3 n = normalize(vNormal_), view = normalize(cameraPosition - vAt); if (dot(n, view) < 0.0) n = -n; vec3 c;
        if (vKind < 0.5) { float rust = smoothstep(0.45, 0.7, fbm(vRest * 0.7)); vec3 q = vRest * 2.2; n = normalize(n + (vec3(noise(q), noise(q + 5.0), noise(q + 9.0)) - 0.5) * 0.35); c = mix(steel(vec3(0.3, 0.31, 0.33), n, view, vAt, 0.42, 0.9), lit(vec3(0.3, 0.13, 0.06) * (0.6 + noise(vRest * 5.0) * 0.7), n, vAt, 1.0), rust * 0.7); }
        else { float grain = noise(vRest * vec3(0.9, 9.0, 9.0)), long_ = noise(vRest * vec3(0.25, 3.0, 3.0)); vec3 wood = mix(vec3(0.2, 0.13, 0.08), vec3(0.42, 0.29, 0.18), long_) * (0.6 + grain * 0.6); n = normalize(n + vec3(0.0, grain - 0.5, (long_ - 0.5)) * 0.4); c = lit(wood, n, vAt, 1.0); }
        gl_FragColor = vec4(hazed(c, vAt), 1.0); }`});
}

export function joinParts(partList) {
  const place = [], normal = [], kind = [], spot = new THREE.Vector3(), matrix = new THREE.Matrix4();
  for (const [geometry, {at = [0, 0, 0], rotate = [0, 0, 0], size = [1, 1, 1], made = 0}] of partList) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    matrix.makeRotationFromEuler(new THREE.Euler(...rotate)).scale(new THREE.Vector3(...size)).setPosition(...at);
    const upright = new THREE.Matrix3().getNormalMatrix(matrix);
    for (let n = 0; n < flat.attributes.position.count; n += 1) {
      place.push(...spot.fromBufferAttribute(flat.attributes.position, n).applyMatrix4(matrix));
      normal.push(...spot.fromBufferAttribute(flat.attributes.normal, n).applyMatrix3(upright).normalize());
      kind.push(made);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1));
  return geometry;
}

const box = new THREE.BoxGeometry(1, 1, 1), rod = (r0, r1, long, round = 20) => new THREE.CylinderGeometry(r0, r1, long, round, 1);

/** The headstock that turns with the bell: a great oak beam in iron straps, and the loops that hold the crown. All measured from the axle. */
export function buildHeadstock(light) {
  const list = [[box, {at: [0, 0.6, 0], size: [15, 3.4, 3.6], made: 1}], [rod(0.75, 0.75, 27), {rotate: [0, 0, Math.PI / 2]}]];
  for (const x of [-6.4, -3.2, 3.2, 6.4]) list.push([box, {at: [x, 0.6, 0], size: [0.7, 3.75, 3.95]}], [new THREE.SphereGeometry(0.3, 10, 8), {at: [x, 0.6, 2.05]}], [new THREE.SphereGeometry(0.3, 10, 8), {at: [x, 0.6, -2.05]}]);
  for (let n = 0; n < 6; n += 1) { const a = (n / 6) * TAU + 0.5; list.push([new THREE.TorusGeometry(1.75, 0.42, 12, 24), {at: [Math.cos(a) * 1.7, -3.1, Math.sin(a) * 1.7], rotate: [0, -a, 0], size: [0.8, 1.15, 1]}]); }
  list.push([rod(2.6, 3.2, 1.0, 32), {at: [0, -4.35, 0]}]);
  return new THREE.Mesh(joinParts(list), buildFrameMaterial(light));
}

/** The clapper, as large as a house, hung just under the crown inside. */
export function buildClapper(light) {
  const list = [[rod(0.55, 0.85, 13), {at: [0, -6.5, 0]}], [new THREE.SphereGeometry(2.5, 32, 24), {at: [0, -14, 0], size: [1, 1.12, 1]}], [rod(1.0, 0.7, 2.4), {at: [0, -17.4, 0]}], [new THREE.TorusGeometry(0.9, 0.3, 12, 20), {at: [0, 0.2, 0]}], [new THREE.TorusGeometry(1.7, 0.28, 10, 32), {at: [0, -11.9, 0], rotate: [Math.PI / 2, 0, 0], size: [1, 1, 1]}]];
  return new THREE.Mesh(joinParts(list), buildFrameMaterial(light));
}
