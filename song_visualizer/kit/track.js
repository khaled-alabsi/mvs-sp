// A marble run as long as the song: its way through the air, the white gutter the marbles roll in, and the lights along its edges.
// Everything stands at a way along the track, `s`, and the song says which `s` the first marble has reached at a moment.
import * as THREE from "three";
import {clamp, smooth} from "./song.js";

const SPEED = 20;            // of the first marble, for each second of the song's `travelled`, which runs faster while it is loud
const STEP = 0.5;            // between two known points of the way
const BEFORE = 160;          // of track behind the first marble when the song starts
const AFTER = 320;           // of track ahead of it when the song ends
const SECTION_BEATS = 16;
const LOOP_RADIUS = 10;
const PUSH = 0.32;           // how much faster than on average everything is right after a beat
const JUMP_BEATS = 8;        // from one gap in the gutter to the next; the marbles take off on one beat and land on the next
const JUMP_LANDS_ON = 4;
const EDGE_TURN = 1.38;      // how far up its sides the gutter reaches, from its lowest line
export const GUTTER = 3.1;   // its radius; the first marble's is 1

// Where each bend, spiral, loop and dive stands. Spirals and loops stay out of the loudest parts, where the giant marble needs room
function planSections(song, random, extremeList, placeAt, pulseList) {
  const startList = pulseList.filter((_, number) => number % SECTION_BEATS === 0).map((pulse) => pulse.t);
  if (!startList.length || startList[0] > 1) startList.unshift(0);
  let bag = [];

  return startList.map((t, number) => {
    const end = startList[number + 1] ?? song.seconds;
    const from = placeAt(t);
    const length = placeAt(end) - from;
    const isExtreme = extremeList.some((span) => t < span.to + 1 && end > span.from - 1);
    if (!bag.length) bag = ["spiral", "loop", "bends", "dive"].map((kind) => [random(), kind]).sort().map(([, kind]) => kind);
    let kind = isExtreme ? (number % 2 ? "bends" : "dive") : bag.pop();
    if ((kind === "loop" && length < 100) || (kind === "spiral" && length < 90)) kind = "bends";
    if (length < 70) kind = "straight";        // a bend squeezed into a short piece tears the gutter
    return {kind, from, length, side: random() < 0.5 ? -1 : 1};
  });
}

// What is painted on the gutter for every 8 of the way: seams with bolts, two thin lines and an arrow, so the speed is seen from close by
function buildSurface() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 1024});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, 512, 1024);
  pen.fillStyle = "#8d86a8";
  for (const y of [0, 512]) pen.fillRect(0, y, 512, 7);
  pen.fillStyle = "#c9a26a";
  for (const y of [22, 490, 534, 1002]) for (let x = 26; x < 512; x += 46) { pen.beginPath(); pen.arc(x, y, 5, 0, 7); pen.fill(); }
  pen.fillStyle = "#ff8a5c";
  for (const x of [120, 384]) pen.fillRect(x, 0, 8, 1024);
  pen.strokeStyle = "#5b6cff";
  pen.lineWidth = 26;
  for (const y of [300, 380]) { pen.beginPath(); pen.moveTo(196, y - 60); pen.lineTo(256, y); pen.lineTo(316, y - 60); pen.stroke(); }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 16;

  return texture;
}

export function buildTrack(song, random, extremeList, pulseList, {bandCount = 32} = {}) {
  // Everything gets a push at each beat and slows down until the next, so the whole ride moves with the song
  const beatAt = (t) => {
    let [low, high] = [-1, pulseList.length - 1];
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (pulseList[middle].t <= t) low = middle;
      else high = middle - 1;
    }
    const start = pulseList[low]?.t ?? 0;
    const end = pulseList[low + 1]?.t ?? start + 60 / (song.tempo || 120);
    return {number: low, share: clamp((t - start) / Math.max(0.01, end - start)), start, end};
  };
  const placeAt = (t) => {
    const {share, start, end} = beatAt(t);
    if (t >= song.seconds || share >= 1) return SPEED * song.read(song.travelled, t);
    const pushed = share + PUSH * share * (1 - share);
    const [from, to] = [song.read(song.travelled, start), song.read(song.travelled, end)];
    return SPEED * (from + (to - from) * pushed);
  };
  const sectionList = planSections(song, random, extremeList, placeAt, pulseList);
  const last = placeAt(song.seconds) + AFTER;
  const count = Math.ceil((last + BEFORE) / STEP);
  const wayList = {p: new Float32Array(count * 3), f: new Float32Array(count * 3), u: new Float32Array(count * 3), r: new Float32Array(count * 3)};

  // 1. The way: a turn and a slope at each point, summed up from the start
  const turnAt = new Float32Array(count);
  const slopeAt = new Float32Array(count).fill(-0.1);
  const asideAt = new Float32Array(count);
  const loopList = [];
  for (const {kind, from, length, side} of sectionList) {
    const middle = from + length / 2 - Math.PI * LOOP_RADIUS;
    if (kind === "loop") loopList.push({from: middle, to: middle + 2 * Math.PI * LOOP_RADIUS, side});
    const rounds = Math.max(1, Math.floor(length / 105));
    for (let index = 0; index < count; index += 1) {
      const s = index * STEP - BEFORE;
      const share = (s - from) / length;
      if (kind === "spiral") turnAt[index] += side * 2 * Math.PI * rounds * smooth(0, 1, share);
      if (kind === "loop") {
        const round = clamp((s - middle) / (2 * Math.PI * LOOP_RADIUS));
        slopeAt[index] += 2 * Math.PI * round;
        asideAt[index] += side * 7.5 * smooth(0, 1, round);
      }
      if (share <= 0 || share >= 1) continue;
      const swell = Math.sin(Math.PI * share) ** 2;
      if (kind === "bends") turnAt[index] += side * 0.85 * Math.sin(share * Math.PI * 4) * swell;
      if (kind === "dive") {
        slopeAt[index] += -0.5 * Math.sin(share * Math.PI * 4 + 0.4) * swell - 0.1 * swell;
        turnAt[index] += side * 0.45 * Math.sin(share * Math.PI * 2) * swell;
      }
      if (kind === "spiral") slopeAt[index] -= 0.1 * swell;
    }
  }
  const here = new THREE.Vector3();
  const [f, u, r, plainUp, plainRight] = Array.from({length: 5}, () => new THREE.Vector3());
  for (let index = 0; index < count; index += 1) {
    const turn = turnAt[index];
    const slope = slopeAt[index];
    f.set(Math.sin(turn) * Math.cos(slope), Math.sin(slope), -Math.cos(turn) * Math.cos(slope));
    plainUp.set(-Math.sin(turn) * Math.sin(slope), Math.cos(slope), Math.cos(turn) * Math.sin(slope));
    plainRight.crossVectors(f, plainUp);
    const bend = (turnAt[Math.min(count - 1, index + 6)] - turnAt[Math.max(0, index - 6)]) / (12 * STEP);
    const lean = clamp(bend * 13, -0.75, 0.75);          // the track leans into its bends
    u.copy(plainUp).multiplyScalar(Math.cos(lean)).addScaledVector(plainRight, Math.sin(lean));
    r.crossVectors(f, u);
    here.addScaledVector(f, STEP);
    const aside = asideAt[index];
    wayList.p.set([here.x + Math.cos(turn) * aside, here.y, here.z + Math.sin(turn) * aside], index * 3);
    for (const [name, vector] of [["f", f], ["u", u], ["r", r]]) wayList[name].set([vector.x, vector.y, vector.z], index * 3);
  }

  // 2. The jumps: the gutter ends, and what flies over the gap lands on a drum at the very moment of a beat
  const isPlain = (s) => !sectionList.some((section) => (section.kind === "spiral" || section.kind === "loop") && s > section.from - 25 && s < section.from + section.length + 5);
  const jumpList = pulseList.map((pulse, number) => ({t: pulse.t, number, from: number ? placeAt(pulseList[number - 1].t) + 0.8 : 0, to: placeAt(pulse.t)}))
    .filter((jump) => jump.number % JUMP_BEATS === JUMP_LANDS_ON && jump.from > 8 && jump.to - jump.from > 5 && isPlain(jump.from) && isPlain(jump.to))
    .map((jump) => ({...jump, high: 1.6 + (jump.to - jump.from) * 0.17}));
  const jumpAt = (s) => jumpList.find((jump) => s > jump.from && s < jump.to);
  const liftAt = (s) => {
    const jump = jumpAt(s);
    if (!jump) return 0;
    const share = (s - jump.from) / (jump.to - jump.from);
    return jump.high * 4 * share * (1 - share);
  };

  const at = (s, spot = {p: new THREE.Vector3(), f: new THREE.Vector3(), u: new THREE.Vector3(), r: new THREE.Vector3()}) => {
    const place = clamp((s + BEFORE) / STEP, 0, count - 1.001);
    const low = Math.floor(place);
    const share = place - low;
    for (const name of ["p", "f", "u", "r"]) {
      const list = wayList[name];
      spot[name].set(list[low * 3] + (list[low * 3 + 3] - list[low * 3]) * share, list[low * 3 + 1] + (list[low * 3 + 4] - list[low * 3 + 1]) * share,
                     list[low * 3 + 2] + (list[low * 3 + 5] - list[low * 3 + 2]) * share);
      if (name !== "p") spot[name].normalize();
    }
    return spot;
  };
  // The way without its small turns, for a calm camera
  const calmSpot = at(0);
  const calmAt = (s, wide = 14, into = new THREE.Vector3()) => {
    into.set(0, 0, 0);
    for (let number = -3; number <= 3; number += 1) into.add(at(s + (number / 3) * wide, calmSpot).p);
    return into.multiplyScalar(1 / 7);
  };

  // 3. The gutter, and a tube of light along each edge
  const group = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({color: 0xffffff, map: buildSurface(), vertexColors: true, roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.16,
                                                side: THREE.DoubleSide, envMapIntensity: 1.1});
  const edgeLight = new THREE.ShaderMaterial({
    uniforms: {first: {value: 0}, kick: {value: 0}, age: {value: 9}, storm: {value: 0}, bands: {value: new Array(bandCount).fill(0)}},
    vertexShader: "attribute float aWay; varying float vWay; void main() { vWay = aWay; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float first, kick, age, storm, bands[${bandCount}]; varying float vWay;
      void main() {
        float ahead = vWay - first;
        int band = int(mod(floor(abs(ahead) / 2.5), ${bandCount}.0));
        float lamp = smoothstep(0.08, 0.2, fract(abs(ahead) / 2.5)) * smoothstep(1.0, 0.88, fract(abs(ahead) / 2.5));
        vec3 warm = 0.5 + 0.5 * cos(6.2832 * (vWay * 0.006 + vec3(0.0, 0.33, 0.62)));
        vec3 colour = mix(vec3(1.0, 0.45, 0.2), warm, 0.65);
        colour = mix(colour, vec3(0.75, 0.25, 1.0), storm * 0.5);
        float front = (abs(ahead) - age * 85.0) / 5.0;                  // each beat sends a light both ways along the edge
        float wave = exp(-front * front) * max(0.0, 1.0 - age * 1.7) * kick;
        gl_FragColor = vec4(colour * (0.16 + lamp * (pow(bands[band], 1.6) * 1.7 + exp(-abs(ahead) * 0.06) * kick * exp(-age * 9.0) * 1.4) + wave * 3.0), 1.0);
      }`});
  const inside = 12;                                        // pieces across the gutter
  const turnList = [...Array.from({length: inside + 1}, (_, number) => [-EDGE_TURN + (2 * EDGE_TURN * number) / inside, GUTTER, -1]),
                    ...Array.from({length: inside + 1}, (_, number) => [EDGE_TURN - (2 * EDGE_TURN * number) / inside, GUTTER + 0.32, 1])];
  const spot = at(0);
  const colour = new THREE.Color();
  const middle = new THREE.Vector3();
  const isOpen = (s) => jumpList.some((jump) => s > jump.from + 0.5 && s < jump.to - 2.5);
  const addPiece = (from, to) => {
    const ringCount = Math.round((to - from) / STEP) + 1;
    if (ringCount < 2) return;
    const listDict = {position: [], normal: [], color: [], uv: []};
    const lightDict = {position: [], aWay: []};
    const [faceList, lightFaceList] = [[], []];
    const across = turnList.length;
    for (let ring = 0; ring < ringCount; ring += 1) {
      const s = from + ring * STEP;
      at(s, spot);
      middle.copy(spot.p).addScaledVector(spot.u, GUTTER - 1);
      const drum = jumpList.some((jump) => s >= jump.to - 2.6 && s < jump.to + 3.2);
      const isStripe = Math.floor(s / 4) % 4 === 0;
      for (const [turn, radius, face] of turnList) {
        const [aside, down] = [Math.sin(turn), -Math.cos(turn)];
        for (const axis of ["x", "y", "z"]) {
          listDict.position.push(middle[axis] + radius * (spot.r[axis] * aside + spot.u[axis] * down));
          listDict.normal.push(face * (spot.r[axis] * aside + spot.u[axis] * down));
        }
        if (face > 0) colour.setHSL((0.93 + s * 0.0004) % 1, 0.75, 0.5);
        else if (drum) colour.set(0xff5a3c);
        else colour.set(isStripe && Math.abs(turn) > 0.55 ? 0xffc4b0 : 0xffffff);
        listDict.color.push(colour.r, colour.g, colour.b);
        listDict.uv.push(0.5 + turn / (2 * EDGE_TURN), s / 8);
      }
      for (const side of [-1, 1]) {
        for (let corner = 0; corner < 7; corner += 1) {
          const round = (corner / 6) * Math.PI * 2;
          const radius = GUTTER + 0.16 + Math.cos(round) * 0.27;
          const turn = side * (EDGE_TURN + (Math.sin(round) * 0.27) / GUTTER);
          for (const axis of ["x", "y", "z"]) lightDict.position.push(middle[axis] + radius * (spot.r[axis] * Math.sin(turn) - spot.u[axis] * Math.cos(turn)));
          lightDict.aWay.push(s);
        }
      }
      if (!ring) continue;
      const [now, before] = [ring * across, (ring - 1) * across];
      for (let place = 0; place < across; place += 1) {
        const next = (place + 1) % across;
        faceList.push(before + place, now + place, now + next, before + place, now + next, before + next);
      }
      for (let place = 0; place < 14; place += 1) {
        if (place % 7 === 6) continue;
        const [lightNow, lightBefore] = [ring * 14 + place, (ring - 1) * 14 + place];
        lightFaceList.push(lightBefore, lightNow, lightNow + 1, lightBefore, lightNow + 1, lightBefore + 1);
      }
    }
    const build = (dict, faces, material) => {
      const geometry = new THREE.BufferGeometry();
      for (const [name, list] of Object.entries(dict)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, {aWay: 1, uv: 2}[name] ?? 3));
      geometry.setIndex(faces);
      const mesh = new THREE.Mesh(geometry, material);
      group.add(mesh);
      return mesh;
    };
    const gutter = build(listDict, faceList, white);
    gutter.castShadow = true;
    gutter.receiveShadow = true;
    build(lightDict, lightFaceList, edgeLight).material.side = THREE.DoubleSide;
  };
  let from = -BEFORE + 1;
  for (let s = from; s < last - 2; s += STEP) {
    const wasOpen = isOpen(s);
    if (wasOpen || s - from >= 45) {
      addPiece(from, s);
      from = s;
      if (wasOpen) {
        while (isOpen(s)) s += STEP;
        from = s;
      }
    }
  }

  return {group, edgeLight, placeAt, beatAt, at, calmAt, liftAt, jumpList, loopList, sectionList, last,
          isLoopNear: (s, before = 26, after = 14) => loopList.find((loop) => s > loop.from - before && s < loop.to + after)};
}
