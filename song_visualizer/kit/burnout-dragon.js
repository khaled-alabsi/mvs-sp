// The event `dragon`: the burning tracks rise from the asphalt, join into a dragon of flame as long as a district that chases the race, bites
// the road away behind it, and at last takes the riders on its neck and climbs into the sky with them.
import * as THREE from "three";
import {NOISE, buildSmoke, glowing} from "./burnout-fire.js";
import {buildLoft, buildTube} from "./burnout-shapes.js";
import {clamp, mix, smooth} from "./song.js";

const LENGTH = 105;
const RINGS = 150;
const ROUND = 28;
const WISPS = 90;
const TAIL = 16;                     // points of one rising streak
const CHUNKS = 260;

const MOOD = {sky: 0x12030a, low: 0x8a2410, fog: 0x32100e, thick: 0.0062, key: 0xffa060, keyPower: 2, rim: 0x3a6aff, tint: 0xff4a10, other: 0xffb020, lamp: 0xff8a30, stone: 0x1a0f12};

// Skin of the dragon: dark glowing scales with bright seams, white hot where it bends to the light
const skinMaterial = (uniforms, isHead) => new THREE.ShaderMaterial({
  uniforms,
  side: THREE.DoubleSide,
  vertexShader: `attribute float aAlong; varying vec3 vSide, vLook, vAt; varying vec2 vUv; varying float vAlong;
    void main() {
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      vSide = normalize(normalMatrix * normal); vLook = -seen.xyz; vAt = position; vUv = uv; vAlong = ${isHead ? "0.0" : "aAlong"};
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: `uniform float now, beat; varying vec3 vSide, vLook, vAt; varying vec2 vUv; varying float vAlong;
    ${NOISE}
    void main() {
      vec2 at = ${isHead ? "vec2(vAt.z * 2.1 + vAt.x * 1.3, vAt.y * 2.4 + vAt.x)" : "vec2(vUv.x * 24.0, vUv.y * 110.0)"};
      vec2 cell = at + vec2(0.5 * mod(floor(at.y), 2.0), 0.0) + (torn(at * 0.7) - 0.5) * 0.7;
      vec2 in_ = fract(cell) - 0.5;
      float scale = max(abs(in_.x) * 1.1 + max(in_.y, 0.0) * 0.7, -in_.y);
      float seam = smoothstep(0.3, 0.52, scale);
      float flow = torn(vec2(at.x * 0.3, at.y * 0.22 + now * 3.5));
      float face = abs(dot(normalize(vSide), normalize(vLook)));
      float heat = seam * (0.15 + flow * 0.65) * (0.8 + beat * 0.6);
      // Each scale is a raised plate: dark, lit at its upper edge, glowing only in the seams where the fire inside flows
      float plate = (1.0 - seam) * clamp(0.5 + in_.y * 1.3 + in_.x * 0.4, 0.0, 1.0);
      vec3 colour = vec3(0.11, 0.012, 0.01) * (0.3 + face * 0.7) + vec3(0.42, 0.09, 0.03) * plate * plate * (0.5 + torn(at * 1.9));
      float river = smoothstep(0.42, 0.72, torn(vec2(at.x * 0.16, at.y * 0.09 + now * 1.4)));
      colour += fireColour(clamp(heat * (0.35 + river), 0.0, 1.0)) * heat * (0.25 + river * 0.95);
      colour += vec3(1.3, 0.28, 0.02) * pow(1.0 - face, 2.5) * (0.55 + beat * 0.5);
      gl_FragColor = vec4(colour, 1.0);
    }`,
});

// The flames that stand off the skin
const flameMaterial = (uniforms) => glowing({
  uniforms,
  vertexShader: `uniform float now; varying vec2 vUv; varying float vFace;
    void main() {
      vec3 spot = position + normal * (0.7 + 0.65 * sin(position.x * 2.1 + now * 9.0) * sin(position.z * 1.7 - now * 7.0));
      vec4 seen = modelViewMatrix * vec4(spot, 1.0);
      vFace = abs(dot(normalize(normalMatrix * normal), normalize(-seen.xyz))); vUv = uv;
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: `uniform float now, beat; varying vec2 vUv; varying float vFace;
    ${NOISE}
    void main() {
      float tongue = torn(vec2(vUv.x * 22.0, vUv.y * 46.0 + now * 6.0));
      float heat = clamp((tongue * 2.5 - 1.0) * (1.0 - vFace * 0.55), 0.0, 1.0);
      gl_FragColor = vec4(fireColour(heat) * heat * (0.3 + beat * 0.3), 1.0);
    }`,
});

function buildHead(uniforms) {
  const skin = skinMaterial(uniforms, true);
  const bone = new THREE.MeshBasicMaterial({color: new THREE.Color(1.7, 1.05, 0.55)});
  const dark = new THREE.MeshBasicMaterial({color: new THREE.Color(0.12, 0.012, 0.008)});
  const eyeSkin = new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 3.0, 1.2)});
  const group = new THREE.Group();
  // Skull and upper jaw: brow ridges, a long snout with a hooked nose
  group.add(new THREE.Mesh(buildLoft([[-1.6, 0.2, 1.25, 1.1, 2, 2], [-0.4, 0.55, 1.55, 1.15, 2.6, 1.8], [0.7, 0.65, 1.35, 0.95, 2.2, 2.4], [1.7, 0.35, 0.85, 0.6, 2.4, 3], [2.9, 0.25, 0.68, 0.46, 2.6, 3.5],
                                      [3.8, 0.32, 0.6, 0.5, 2, 3], [4.35, 0.18, 0.28, 0.3, 2, 2]], {round: 44}), skin));
  const jaw = new THREE.Group();
  jaw.add(new THREE.Mesh(buildLoft([[-0.3, -0.1, 0.9, 0.35, 2, 2], [0.9, -0.22, 0.85, 0.34, 3, 2], [2.3, -0.2, 0.55, 0.24, 3, 2], [3.5, -0.12, 0.38, 0.2, 2.4, 2], [3.95, 0.0, 0.12, 0.1, 2, 2]], {round: 36}), skin));
  jaw.position.set(0, -0.35, -0.3);
  group.add(jaw);
  const tooth = (parent, x, y, z, high, down) => {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(high * 0.17, high, 7).translate(0, high / 2, 0), bone);
    mesh.position.set(x, y, z);
    mesh.rotation.set(down ? Math.PI - 0.18 : -0.18, 0, 0);
    parent.add(mesh);
  };
  for (let number = 0; number < 8; number += 1) {
    const z = 1.2 + number * 0.38;
    const wide = 0.72 - number * 0.06;
    const high = number === 7 ? 0.85 : number % 3 === 0 ? 0.6 : 0.36;
    for (const side of [-1, 1]) {
      tooth(group, side * wide, -0.02, z, high, true);
      tooth(jaw, side * wide * 0.82, 0.05, z + 0.3, high * 0.75, false);
    }
  }
  const throat = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 0.9, 0.12)}));
  throat.scale.set(1, 0.5, 1.5);
  throat.position.set(0, -0.3, 0.3);
  group.add(throat);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), eyeSkin);
    eye.scale.set(0.6, 0.55, 1.2);
    eye.position.set(side * 1.12, 0.82, 0.95);
    eye.rotation.y = side * 0.42;
    group.add(eye);
    group.add(buildTube([[side * 0.8, 1.15, 1.75], [side * 1.28, 1.28, 0.85], [side * 1.45, 1.25, -0.1]], 0.24, skin, {steps: 16, taper: (u) => 0.35 + Math.sin(u * Math.PI) * 0.75}));
    // Two swept horns on each side and whiskers of flame
    group.add(buildTube([[side * 0.9, 1.25, 0.0], [side * 1.6, 2.15, -1.3], [side * 1.85, 2.5, -3.2], [side * 1.55, 3.3, -4.7]], 0.36, dark, {steps: 36, taper: (u) => 1 - u * 0.94}));
    group.add(buildTube([[side * 1.3, 0.65, -0.6], [side * 2.3, 0.85, -1.9], [side * 2.7, 0.6, -3.4]], 0.22, dark, {steps: 24, taper: (u) => 1 - u * 0.93}));
    for (let spike = 0; spike < 4; spike += 1) group.add(buildTube([[side * (1.3 - spike * 0.1), -0.1 - spike * 0.22, 0.1 - spike * 0.2], [side * (2.0 - spike * 0.1), -0.3 - spike * 0.35, -1.0 - spike * 0.2]], 0.15, skin, {steps: 8, taper: (u) => 1 - u * 0.95}));
    group.add(buildTube([[side * 0.55, 0.35, 3.9], [side * 1.6, 0.9, 3.0], [side * 2.4, 0.45, 1.3], [side * 3.3, 1.1, -0.6]], 0.075, bone, {steps: 40, round: 8, taper: (u) => 1 - u * 0.9}));
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), eyeSkin);
    nostril.position.set(side * 0.3, 0.68, 4.0);
    group.add(nostril);
  }
  group.scale.setScalar(1.35);
  group.traverse((part) => { part.frustumCulled = false; });

  return {group, jaw};
}

export function buildDragonEvent({random, pulseList, beatPower, course, wayAt, sideAt, isTall, findBeat}, {from, to}) {
  const group = new THREE.Group();
  const long = to - from;
  const uniforms = {now: {value: 0}, beat: {value: 0}};
  const shareOf = (t) => (t - from) / long;

  // How far the head is behind the race; less than nothing once it has passed under them
  const gapAt = (t) => {
    const u = shareOf(t);
    const chase = mix(62, 19, smooth(0, 0.24, u)) + Math.sin(t * 1.7) * 3 - beatPower(t) * 5 * smooth(0.15, 0.3, u);
    return mix(chase, -10, smooth(0.63, 0.8, u));
  };
  const headAt = (t) => wayAt(t) - gapAt(t);
  const climbAt = (t) => smooth(0.72, 1, shareOf(t)) * 30;

  const frame = course.frame(0);
  // A point of the spine, `d` behind the head
  const spine = (d, t, into) => {
    course.frame(headAt(t) - d, frame);
    const free = smooth(3, 30, d);
    const rise = climbAt(t) * (1 - smooth(8, 95, d) * 0.8);
    return into.copy(frame.spot).addScaledVector(frame.up, 4.6 + rise + Math.sin(d * 0.13 - t * 4.2) * 2.6 * free - smooth(70, 105, d) * 3)
      .addScaledVector(frame.right, Math.sin(d * 0.082 - t * 2.9) * 4.6 * free);
  };
  const radiusAt = (d) => (1.35 + Math.sin(clamp((d - 5) / 45) * Math.PI) * 1.15) * (1 - smooth(35, LENGTH, d) * 0.9);

  // 1. The body: a skin that follows the spine, with a ridge of blades along its back
  const spots = new Float32Array(RINGS * (ROUND + 1) * 3);
  const uvList = [];
  const alongList = [];
  const indexList = [];
  for (let ring = 0; ring < RINGS; ring += 1) for (let step = 0; step <= ROUND; step += 1) {
    uvList.push(step / ROUND, ring / RINGS);
    alongList.push(ring / RINGS);
    if (ring < RINGS - 1 && step < ROUND) {
      const at = ring * (ROUND + 1) + step;
      indexList.push(at, at + ROUND + 1, at + 1, at + 1, at + ROUND + 1, at + ROUND + 2);
    }
  }
  const bodyShape = new THREE.BufferGeometry();
  bodyShape.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  bodyShape.setAttribute("uv", new THREE.Float32BufferAttribute(uvList, 2));
  bodyShape.setAttribute("aAlong", new THREE.Float32BufferAttribute(alongList, 1));
  bodyShape.setIndex(indexList);
  const body = new THREE.Mesh(bodyShape, skinMaterial(uniforms, false));
  const shell = new THREE.Mesh(bodyShape, flameMaterial(uniforms));
  const FINS = 46;
  const finSpots = new Float32Array(FINS * 9);
  const finShape = new THREE.BufferGeometry();
  finShape.setAttribute("position", new THREE.BufferAttribute(finSpots, 3));
  const fins = new THREE.Mesh(finShape, new THREE.MeshBasicMaterial({color: new THREE.Color(0.75, 0.13, 0.012), side: THREE.DoubleSide}));
  for (const mesh of [body, shell, fins]) mesh.frustumCulled = false;
  const head = buildHead(uniforms);
  group.add(body, shell, fins, head.group);

  // 2. Streaks of fire that rise from the tracks and become the body
  const wispSpots = new THREE.BufferAttribute(new Float32Array(WISPS * TAIL * 3), 3);
  const wispLooks = new THREE.BufferAttribute(new Float32Array(WISPS * TAIL), 1);
  const wispShape = new THREE.BufferGeometry();
  wispShape.setAttribute("position", wispSpots);
  wispShape.setAttribute("aShine", wispLooks);
  const wisps = new THREE.Points(wispShape, glowing({
    vertexShader: "attribute float aShine; varying float vShine; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); vShine = aShine * smoothstep(1.0, 5.0, -seen.z); gl_Position = projectionMatrix * seen; gl_PointSize = clamp(aShine * 1600.0 / -seen.z, 1.5, 90.0); }",
    fragmentShader: `varying float vShine; ${NOISE} void main() { float soft = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(fireColour(clamp(vShine, 0.0, 1.0)) * soft * soft * vShine, 1.0); }`,
  }));
  wisps.frustumCulled = false;
  group.add(wisps);
  const wispList = Array.from({length: WISPS}, (_, index) => ({start: from + 0.1 + (index / WISPS) * long * 0.2, across: (index % 3 - 1) * 3.3, behind: random() * 45, d: random() * 85, turn: random() * 6.3}));

  // 3. The road it bites off: blocks that fall where the bite passes
  const chunkShape = new THREE.DodecahedronGeometry(1, 0).scale(1.3, 0.45, 1);
  const chunks = new THREE.InstancedMesh(chunkShape, new THREE.MeshStandardMaterial({color: 0x2a2126, roughness: 0.6, metalness: 0.3, emissive: 0x7a1c02, emissiveIntensity: 0.55, flatShading: true}), CHUNKS);
  chunks.frustumCulled = false;
  group.add(chunks);
  const goneAt = (t) => headAt(t) + 1.5;
  const chunkList = [];
  const [first, last] = [goneAt(from + long * 0.18), goneAt(from + long * 0.66)];
  for (let index = 0; index < CHUNKS; index += 1) {
    const s = first + ((last - first) * index) / CHUNKS;
    let when = from + long * 0.18;
    while (when < to && goneAt(when) < s) when += 1 / 30;
    chunkList.push({s, t: when, across: (random() - 0.5) * 13, size: 0.6 + random() * 1.2, spin: random() * 6, throw_: random()});
  }
  const holder = new THREE.Object3D();
  const smoke = buildSmoke(90, 0x5a2018);
  group.add(smoke);

  const [one, two, three, side, over] = Array.from({length: 5}, () => new THREE.Vector3());
  const basis = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);

  function shapeBody(t, grown) {
    for (let ring = 0; ring < RINGS; ring += 1) {
      const d = (ring / (RINGS - 1)) * LENGTH;
      spine(d, t, one);
      spine(d + 1, t, two);
      three.subVectors(one, two).normalize();
      side.crossVectors(three, UP).normalize();
      over.crossVectors(side, three);
      const radius = radiusAt(d) * clamp(grown * 1.4 - (d / LENGTH) * 0.4) + 0.001;
      for (let step = 0; step <= ROUND; step += 1) {
        const turn = (step / ROUND) * Math.PI * 2;
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
        const at = (ring * (ROUND + 1) + step) * 3;
        const belly = sin < -0.3 ? 0.82 : 1;
        spots[at] = one.x + (side.x * cos + over.x * sin * belly) * radius;
        spots[at + 1] = one.y + (side.y * cos + over.y * sin * belly) * radius;
        spots[at + 2] = one.z + (side.z * cos + over.z * sin * belly) * radius;
      }
    }
    bodyShape.attributes.position.needsUpdate = true;
    bodyShape.computeVertexNormals();
    for (let fin = 0; fin < FINS; fin += 1) {
      const d = 4 + fin * 2.1;
      spine(d, t, one);
      spine(d + 1, t, two);
      three.subVectors(one, two).normalize();
      const radius = radiusAt(d) * clamp(grown * 1.4 - (d / LENGTH) * 0.4);
      // Blades stand up and sweep back; none where the riders sit
      const tall = radius * (0.6 + 0.3 * Math.sin(fin * 2.4 + t * 8)) * (d > 6 && d < 22 ? 0.12 : 1);
      one.y += radius * 0.85;
      finSpots.set([one.x + three.x, one.y, one.z + three.z, one.x - three.x * 1.1, one.y - 0.1, one.z - three.z * 1.1, one.x - three.x * 2.2, one.y + tall, one.z - three.z * 2.2], fin * 9);
    }
    finShape.attributes.position.needsUpdate = true;
  }

  const pose = (number, t, state) => {
    const u = shareOf(t);
    const carried = smooth(0.66, 0.8, u);
    if (carried <= 0) return;
    const d = 9 + [3.6, 0, 7][number];
    spine(d, t, one);
    spine(d - 1.5, t, two);
    three.subVectors(two, one).normalize();
    side.crossVectors(UP, three).normalize();
    over.crossVectors(three, side);
    one.addScaledVector(over, radiusAt(d) * 1.02).addScaledVector(side, (number - 1) * 0.5);
    const lift = Math.sin(carried * Math.PI) * 5;
    state.spot.lerp(one, carried);
    state.spot.y += lift;
    const onBack = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(side, over, three));
    state.quaternion.slerp(onBack, carried);
    state.power = 1;
    state.pose = {...state.pose, shift: state.pose.shift * (1 - carried), kneeOut: 0, tuck: mix(state.pose.tuck, 0.3, carried), stand: 0.6 * Math.sin(carried * Math.PI), back: 0};
  };

  const beats = pulseList.filter((pulse) => pulse.t >= from && pulse.t < to).map((pulse) => pulse.t);
  const snap = (share) => beats.reduce((best, beat) => (Math.abs(beat - (from + long * share)) < Math.abs(best - (from + long * share)) ? beat : best), from + long * share);
  const cuts = [[from, "rise"], [snap(0.2), "back"], [snap(0.34), "maw"], [snap(0.47), "above"], [snap(0.58), "flank"], [snap(0.68), "take"], [snap(0.82), "crown"], [snap(0.92), "sky"]];
  const look_ = course.frame(0);

  const camera = (t, {eye, look, up, middle}) => {
    const [start, name] = cuts.findLast(([at]) => at <= t) ?? cuts[0];
    const since = t - start;
    course.frame(wayAt(t), look_);
    const {ahead, right} = look_;
    const set = (target, base, high, forward, across) => target.copy(base).addScaledVector(UP, high).addScaledVector(ahead, forward).addScaledVector(right, across);
    up.set(0, 1, 0);
    let fov = 58;
    let roll = 0;
    if (name === "rise") {
      set(eye, middle, 6 + since * 2, 9 - since, 6);
      set(look, middle, 3, -16, 0);
      fov = 64;
    } else if (name === "back") {
      set(eye, middle, 1.1 + since * 0.35, 9.5 - since * 0.6, isTall ? 1.6 : 2.8);
      set(look, middle, 3.4, -10, 0);
      fov = isTall ? 58 : 56;
      roll = 0.07;
    } else if (name === "maw") {
      spine(0, t, one);
      set(eye, one, 0.5 + since * 0.3, 14 - since * 1.2, -5.5);
      set(look, one, 0.3, 0, 0);
      fov = 52;
      roll = -0.14;
    } else if (name === "above") {
      spine(22, t, one);
      set(eye, one, 34 + since * 3, -14, 9);
      set(look, one, -3, 12, 0);
      fov = 62;
    } else if (name === "flank") {
      spine(9, t, one);
      set(eye, one, 2 - since, 8, isTall ? 13 : 13.5);
      set(look, one, -0.5, -4, 0);
      fov = 66;
      roll = 0.1;
    } else if (name === "take") {
      set(eye, middle, 5 - since, -13, -9);
      set(look, middle, 0.5, 4, 0);
      fov = 60;
    } else if (name === "crown") {
      // Beside the neck, where the three sit, the head before them
      spine(10, t, one);
      set(eye, one, 6 - since * 0.6, 5.5 - since * 2, isTall ? 8 : 6.5);
      set(look, one, 1.6, 0, 0);
      fov = 58;
      roll = -0.1;
    } else {
      spine(13, t, one);
      set(eye, one, 6.5 + since * 3, -8 - since * 3, -6.5);
      set(look, one, 0.5, 4, 0);
      fov = 60;
    }
    return {fov, roll};
  };

  return {
    group, mood: MOOD, pose, camera,
    showsRoad: true,
    gone: (t) => (shareOf(t) > 0.18 ? Math.min(goneAt(t), goneAt(from + long * 0.66)) : -1e6),
    shake: (t) => beatPower(t) * 0.1 * smooth(0.2, 0.3, shareOf(t)) * smooth(0.75, 0.65, shareOf(t)),
    flash: (t) => 0.35 * Math.exp(-Math.abs(t - from - long * 0.2) * 5),
    draw(t, now, {beat, camera: lens}) {
      const u = shareOf(t);
      const grown = smooth(0.05, 0.3, u);
      uniforms.now.value = t;
      uniforms.beat.value = beat;
      body.visible = shell.visible = fins.visible = grown > 0.02;
      if (body.visible) shapeBody(t, grown);

      // The head, looking along the spine, its jaws snapping with the beat
      spine(0, t, one);
      spine(5, t, two);
      head.group.visible = u > 0.14;
      head.group.position.copy(one);
      head.group.lookAt(three.copy(one).multiplyScalar(2).sub(two));
      head.group.scale.setScalar(1.35 * smooth(0.14, 0.3, u));
      head.jaw.rotation.x = 0.12 + beat * 0.62 + smooth(0.9, 0.96, u) * 0.3;

      wispList.forEach((wisp, index) => {
        for (let step = 0; step < TAIL; step += 1) {
          const then = t - step * 0.022;
          const share = clamp((then - wisp.start) / 1.7);
          const at = index * TAIL + step;
          if (share <= 0 || share >= 1) { wispLooks.setX(at, 0); continue; }
          course.place(wayAt(wisp.start) - wisp.behind, wisp.across, 0.2, one);
          spine(wisp.d, then, two);
          one.lerp(two, share * share);
          const swirl = Math.sin(share * Math.PI) * 4;
          one.x += Math.cos(wisp.turn + share * 9) * swirl;
          one.y += Math.sin(share * Math.PI) * 5 + Math.sin(wisp.turn + share * 9) * swirl * 0.5;
          wispSpots.setXYZ(at, one.x, one.y, one.z);
          wispLooks.setX(at, (1 - step / TAIL) * 0.8 * Math.sin(share * Math.PI) ** 0.4);
        }
      });
      wispSpots.needsUpdate = wispLooks.needsUpdate = true;

      chunkList.forEach((chunk, index) => {
        const age = t - chunk.t;
        if (age < 0 || age > 2.4) { holder.scale.setScalar(0); }
        else {
          course.place(chunk.s, chunk.across * (1 + age * 0.35 * chunk.throw_), -0.4 - age * age * 7 + age * (3 + chunk.throw_ * 7), holder.position);
          holder.scale.setScalar(chunk.size);
          holder.rotation.set(age * chunk.spin, age * 2, chunk.spin);
        }
        holder.updateMatrix();
        chunks.setMatrixAt(index, holder.matrix);
      });
      chunks.instanceMatrix.needsUpdate = true;

      const puffList = [];
      if (u > 0.18 && u < 0.68) for (let index = 0; index < 90; index += 1) {
        const age = (t * 1.3 + index * 0.137) % 1.6;
        course.place(headAt(t - age) + 1 + Math.sin(index * 5) * 3, Math.sin(index * 2.7) * 8, age * 3 - 1, one);
        if (one.distanceTo(lens.position) > 7) puffList.push({x: one.x, y: one.y, z: one.z, size: 1.2 + age * 3, alpha: 0.3 * (1 - age / 1.6), seed: (index * 0.31) % 1});
      }
      smoke.show(puffList);
    },
  };
}
