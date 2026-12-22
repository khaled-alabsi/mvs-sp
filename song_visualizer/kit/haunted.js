// What haunts a ship at night: a crew of pirates on its deck, ghosts that rise from the sea and circle it, and a flock of black birds.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, smooth} from "./song.js";

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const sizes = new THREE.Vector3();
const euler = new THREE.Euler();

// A skull over two crossed bones, drawn into a square of `size` round (x, y)
export function drawSkull(pen, x, y, size, tint, dark, hasBones = true) {
  pen.save();
  pen.translate(x, y);
  pen.scale(size / 100, size / 100);
  pen.strokeStyle = pen.fillStyle = tint;
  pen.lineCap = "round";
  pen.lineWidth = 9;
  for (const half of hasBones ? [-1, 1] : []) {
    pen.beginPath();
    pen.moveTo(half * -42, 14);
    pen.lineTo(half * 42, 46);
    pen.stroke();
    for (const [endX, endY] of [[-42, 9], [-45, 18], [42, 41], [40, 51]]) {
      pen.beginPath();
      pen.arc(half * endX, endY, 6.5, 0, 7);
      pen.fill();
    }
  }
  pen.beginPath();
  pen.ellipse(0, -12, 30, 29, 0, 0, 7);
  pen.fill();
  pen.beginPath();
  pen.roundRect(-17, 8, 34, 24, 7);
  pen.fill();
  pen.fillStyle = dark;
  for (const half of [-1, 1]) {
    pen.beginPath();
    pen.ellipse(half * 12, -9, 8.5, 9.5, half * 0.25, 0, 7);
    pen.fill();
  }
  pen.beginPath();
  pen.moveTo(0, 2);
  pen.lineTo(-4.5, 11);
  pen.lineTo(4.5, 11);
  pen.fill();
  for (const line of [-9, -3, 3, 9]) pen.fillRect(line - 1, 18, 2, 14);
  pen.restore();
}

// 1. The pirates: hat, coat, boots, one arm that swings a sword or a lantern. `spotList`: [x, y, z, the way he looks]
export function buildPirates(spotList, random) {
  const group = new THREE.Group();
  const paint = (colour, rest = {}) => new THREE.MeshStandardMaterial({color: colour, roughness: 0.75, ...rest});
  const [skin, black, gold, leather] = [paint(0xb98a68), paint(0x14120f), paint(0xe0a63c, {metalness: 0.8, roughness: 0.35}), paint(0x3b2314)];
  const steel = new THREE.MeshStandardMaterial({color: 0xdfe8ee, metalness: 0.95, roughness: 0.18});
  const light = new THREE.MeshBasicMaterial({color: new THREE.Color(3, 1.5, 0.4)});
  const coatList = [0x6e1218, 0x1d2c4a, 0x24361f, 0x4a2a10].map((colour) => paint(colour, {side: THREE.DoubleSide}));
  const add = (parent, geometry, material, x, y, z, turn = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...turn);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const coatShape = new THREE.LatheGeometry([[0.46, 0], [0.4, 0.35], [0.27, 0.75], [0.34, 1.12], [0.3, 1.28], [0.1, 1.36]].map(([wide, high]) => new THREE.Vector2(wide, high)), 14);
  const hatShape = new THREE.ConeGeometry(0.52, 0.34, 3, 1).rotateY(Math.PI / 6).scale(1, 1, 0.85);
  const bladeShape = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0, 0.6, 0.06), new THREE.Vector3(0, 1.1, -0.2)), 10, 0.045, 5).scale(0.4, 1, 1.5);
  const crew = spotList.map(([x, y, z, way], number) => {
    const man = new THREE.Group();
    man.position.set(x, y, z);
    man.rotation.y = way;
    for (const half of [-1, 1]) add(man, new THREE.CylinderGeometry(0.11, 0.13, 0.5, 8), leather, half * 0.17, 0.25, 0);
    const body = new THREE.Group();
    body.position.y = 0.4;
    man.add(body);
    add(body, coatShape, coatList[number % coatList.length], 0, 0, 0);
    add(body, new THREE.TorusGeometry(0.29, 0.05, 6, 16), gold, 0, 0.72, 0, [Math.PI / 2, 0, 0]);
    add(body, new THREE.SphereGeometry(0.23, 16, 12), skin, 0, 1.52, 0);
    add(body, new THREE.ConeGeometry(0.17, 0.4, 10), black, 0, 1.3, 0.15, [Math.PI - 0.3, 0, 0]);           // the beard
    add(body, hatShape, black, 0, 1.76, 0);
    add(body, new THREE.TorusGeometry(0.33, 0.035, 5, 3), gold, 0, 1.66, 0, [Math.PI / 2, 0, Math.PI / 2]);
    const armList = [-1, 1].map((half) => {
      const arm = new THREE.Group();
      arm.position.set(half * 0.33, 1.16, 0);
      add(arm, new THREE.CylinderGeometry(0.075, 0.1, 0.72, 8), coatList[number % coatList.length], 0, 0.34, 0);
      add(arm, new THREE.SphereGeometry(0.095, 10, 8), skin, 0, 0.74, 0);
      body.add(arm);
      return arm;
    });
    if (number % 3 === 2) {
      add(armList[1], new THREE.SphereGeometry(0.17, 12, 10), light, 0, 1.02, 0).castShadow = false;
      add(armList[1], new THREE.CylinderGeometry(0.05, 0.2, 0.14, 8), gold, 0, 1.2, 0);
    } else {
      add(armList[1], bladeShape, steel, 0, 0.72, 0);
      add(armList[1], new THREE.TorusGeometry(0.12, 0.03, 6, 12), gold, 0, 0.78, 0, [Math.PI / 2, 0, 0]);
    }
    man.scale.setScalar(1.12 + random() * 0.16);
    group.add(man);
    return {man, body, armList, y, odd: number % 2, phase: random() * 6};
  });

  // On its beat each man jumps and throws his sword up; between the beats he sways
  return {group, show(t, {number, age, power}) {
    for (const {man, body, armList, y, odd, phase} of crew) {
      const own = (number + odd) % 2 === 0 ? power * Math.exp(-age * 5) : 0;
      man.position.y = y + own * 0.42;
      body.rotation.set(Math.sin(t * 2 + phase) * 0.06 - own * 0.16, Math.sin(t * 1.1 + phase) * 0.3, Math.sin(t * 1.7 + phase) * 0.07);
      armList[1].rotation.set(0.9 - own * 0.9 + Math.sin(t * 2.4 + phase) * 0.12, 0, -0.35 + own * 0.2);
      armList[0].rotation.set(2.5 - own * 1.9, 0, 0.4 + own * 0.3);
    }
  }};
}

// 2. The ghosts: veils of cold light with a skull's face. They rise from the water round the ship and dance together: a step to the side that
// lands on each beat, one arm up and then the other, and a whole turn with both arms up on every fourth beat
const FLOOR = [[-0.72, 14, 5], [0.72, 14, 5], [2.75, 17, 11], [-2.3, 20, 9]];         // of the dance: round the ship from where the camera stands, how far, how high
export function buildGhosts(count, random) {
  // A hood that ends in a point, shoulders, and a robe that runs out into a tail; two sleeves reach forward, with long fingers
  const outline = [[0.02, 2.75], [0.24, 2.45], [0.6, 2.05], [0.82, 1.5], [0.74, 1], [1.02, 0.62], [1.18, 0], [1.02, -0.9], [0.8, -2], [0.5, -3.3], [0.16, -4.8]].map(([wide, high]) => new THREE.Vector2(wide, high));
  const partList = [new THREE.LatheGeometry(new THREE.SplineCurve(outline).getPoints(60), 44)];
  for (const half of [-1, 1]) {
    partList.push(new THREE.CylinderGeometry(0.2, 0.46, 1.9, 16, 8, true).rotateX(Math.PI / 2 - 0.25).translate(half * 1.05, 0.62, 1.15));
    for (const finger of [-1.5, -0.5, 0.5, 1.5]) partList.push(new THREE.ConeGeometry(0.05, 0.85, 6).rotateX(Math.PI / 2 + 0.35).rotateY(finger * 0.2).translate(half * 1.05 + finger * 0.12, 0.8, 2.35));
  }
  partList.forEach((part, number) => {                            // which arm a part belongs to: -1, 1, or 0 for the robe
    const arm = number === 0 ? 0 : number <= 5 ? -1 : 1;
    part.setAttribute("aArm", new THREE.BufferAttribute(new Float32Array(part.attributes.position.count).fill(arm), 1));
  });
  const shape = mergeGeometries(partList);
  const face = Object.assign(document.createElement("canvas"), {width: 256, height: 256});      // the skull, without its bones
  const pen = face.getContext("2d");
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, 256, 256);
  drawSkull(pen, 128, 118, 330, "#ffffff", "#000000", false);
  const uniforms = {now: {value: 0}, beat: {value: 0}, arms: {value: new THREE.Vector2()}, step_: {value: 0}, face: {value: new THREE.CanvasTexture(face)}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float now, step_; uniform vec2 arms; attribute float aSeed, aSeen, aArm; varying vec3 vSpot, vSide, vEye; varying float vSeen, vSeed;
      void main() {
        vec3 spot = position;
        float low = smoothstep(0.4, -4.8, spot.y);
        float round = atan(spot.x, spot.z + 0.0001);
        spot.xz *= 1.0 + smoothstep(1.0, -1.0, spot.y) * 0.24 * sin(round * 6.0 + now * 3.0 + aSeed * 9.0);       // folds
        spot.z -= low * low * 3.4 + low * 0.7 * sin(spot.y * 1.5 + now * 4.0 + aSeed * 7.0);      // the tail trails behind
        spot.x += low * 0.95 * sin(spot.y * 1.2 - now * 3.2 + aSeed * 5.0);
        if (aArm != 0.0) {                                                                          // an arm turns up round its shoulder
          float lift = aArm < 0.0 ? arms.x : arms.y;
          vec2 from = position.zy - vec2(0.2, 0.62);
          spot = vec3(position.x - aArm * lift * 0.16, 0.62 + from.y * cos(lift) + from.x * sin(lift), 0.2 + from.x * cos(lift) - from.y * sin(lift));
        }
        spot.x -= step_ * (0.35 * smoothstep(-0.5, 2.5, spot.y) - 1.6 * low);                      // the hood leans into the step, the tail comes after
        vSpot = position; vSeen = aSeen; vSeed = aSeed;
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(spot, 1.0);
        vSide = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal + vec3(0.00001));
        vEye = normalize(-seen.xyz);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform float now, beat; uniform sampler2D face; varying vec3 vSpot, vSide, vEye; varying float vSeen, vSeed;
      void main() {
        float rim = pow(clamp(1.0 - abs(dot(normalize(vSide), normalize(vEye))), 0.0, 1.0), 1.7);
        float fade = smoothstep(-4.8, 0.6, vSpot.y);
        float folds = 0.6 + 0.4 * sin(atan(vSpot.x, vSpot.z) * 9.0 + vSpot.y * 1.5 + now * 1.5 + vSeed * 8.0);
        vec3 colour = mix(vec3(0.05, 0.55, 0.5), vec3(0.45, 1.0, 0.85), rim) * (0.12 + rim * 0.95 + fade * 0.16 * folds) * (0.25 + 0.75 * fade);
        // The face in the dark of the hood: a skull whose jaw falls on the beat, with fire in its eyes
        vec2 at = vec2(vSpot.x, vSpot.y - 1.5);
        float hood = (1.0 - smoothstep(0.75, 1.05, length(at / vec2(0.66, 0.78)))) * step(0.0, vSpot.z) * step(vSpot.z, 1.0);
        vec2 jaw = at; if (jaw.y < -0.2) jaw.y = min(jaw.y + beat * 0.16, -0.2);
        float bone = texture2D(face, jaw / 1.5 + 0.5).r;
        vec2 eye = vec2(abs(at.x) - 0.2, at.y - 0.1);
        colour = mix(colour * (1.0 - 0.6 * smoothstep(1.3, 0.8, length(at / vec2(0.66, 0.78)))), vec3(0.8, 1.0, 0.92) * bone * 1.3, hood);
        colour += vec3(4.5, 0.7, 0.1) * exp(-dot(eye, eye) * 150.0) * hood * (0.7 + beat * 1.8);
        gl_FragColor = vec4(colour * vSeen * (0.4 + beat * 0.25), 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(shape, material, count);
  const seenList = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  const seedList = new THREE.InstancedBufferAttribute(Float32Array.from({length: count}, () => random()), 1);
  shape.setAttribute("aSeen", seenList).setAttribute("aSeed", seedList);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  const side = new THREE.Vector3();

  // `seen`: 0 under the water, 1 all of them in the air. `number` and `share` say which beat it is and how much of it is over. `highAt` is the sea's
  mesh.show = (t, {beat, number, share, seen, eye, highAt}) => {
    mesh.visible = seen > 0.01;
    if (!mesh.visible) return;
    const isOdd = Math.abs(number) % 2 === 1;
    const go = smooth(0.4, 1, share);                               // each move is under way in the beat and ends on the next one
    const isTurn = (number + 400) % 4 === 3;
    const step = (isOdd ? -1 : 1) * (1 - 2 * go);
    const high = isTurn ? Math.sin(go * Math.PI) : 0;               // both arms are up in the turn
    uniforms.now.value = t;
    uniforms.beat.value = beat;
    uniforms.step_.value = step;
    uniforms.arms.value.set(Math.max(1.35 * clamp(0.5 - step * 0.5), high * 1.6), Math.max(1.35 * clamp(0.5 + step * 0.5), high * 1.6));
    const watch = Math.atan2(eye.z, eye.x);
    for (let index = 0; index < count; index += 1) {
      const [off, far, up_] = FLOOR[index % FLOOR.length];
      const up = smooth(index / count * 0.45, index / count * 0.45 + 0.55, seen);
      const round = watch + off;
      place.set(Math.cos(round) * far, 0, Math.sin(round) * far);
      const facing = Math.atan2(eye.x - place.x, eye.z - place.z);
      side.set(Math.cos(facing), 0, -Math.sin(facing));
      const hop = Math.sin(go * Math.PI) * 1.1;
      place.y = highAt(place.x, place.z) - 4 + up * (up_ + 4) + hop - beat * 0.5;
      place.addScaledVector(side, step * 1.9);
      euler.set(0.1, facing + (isTurn ? go * Math.PI * 2 : 0), -step * 0.2, "YXZ");              // it looks at whoever watches
      matrix.compose(place, quaternion.setFromEuler(euler), sizes.set(1.35 + beat * 0.16, 1.35 - beat * 0.14, 1.35 + beat * 0.16));
      mesh.setMatrixAt(index, matrix);
      seenList.setX(index, up * smooth(5, 11, place.distanceTo(eye)));
    }
    mesh.instanceMatrix.needsUpdate = seenList.needsUpdate = true;
  };

  return mesh;
}

// 3. The birds: black, with torn wings and red eyes. All wings come down on the beat
export function buildBirds(count, random) {
  const skin = new THREE.MeshStandardMaterial({color: 0x0d0c12, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide, emissive: 0x1a2436, emissiveIntensity: 0.5});
  const body = mergeGeometries([new THREE.SphereGeometry(0.42, 14, 10).scale(0.62, 0.6, 1.9), new THREE.SphereGeometry(0.25, 12, 10).translate(0, 0.14, 0.92),
                                new THREE.ConeGeometry(0.1, 0.55, 8).rotateX(Math.PI / 2 + 0.2).translate(0, 0.08, 1.36), new THREE.ConeGeometry(0.4, 1.1, 5).scale(1, 1, 0.16).rotateX(Math.PI / 2).translate(0, 0, -1.2)]);
  // One wing: an arm with long feathers whose ends stand apart
  const outline = new THREE.Shape([[0, 0.45], [0.9, 0.72], [1.9, 0.55], [3.1, 0.05], [2.55, -0.05], [2.75, -0.5], [2.1, -0.32], [2.15, -0.85], [1.5, -0.5], [1.4, -1], [0.85, -0.6], [0, -0.6]].map(([x, z]) => new THREE.Vector2(x, z)));
  const wing = new THREE.ShapeGeometry(outline).rotateX(Math.PI / 2);
  const bend = wing.attributes.position;
  for (let index = 0; index < bend.count; index += 1) bend.setY(index, 0.3 * Math.sin(Math.min(1, bend.getX(index) / 1.6) * Math.PI / 2) - 0.09 * bend.getX(index) ** 2 * 0.6);
  wing.computeVertexNormals();
  const eyes = mergeGeometries([-1, 1].map((half) => new THREE.SphereGeometry(0.07, 8, 6).translate(half * 0.17, 0.2, 1.04)));
  const eyePaint = new THREE.MeshBasicMaterial({color: new THREE.Color(5, 0.35, 0.1)});
  const parts = [[body, skin], [wing, skin], [wing.clone().scale(-1, 1, 1), skin], [eyes, eyePaint]].map(([shape, material]) => {
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.frustumCulled = false;
    return mesh;
  });
  const group = new THREE.Group();
  group.add(...parts);
  const birdList = Array.from({length: count}, (_, number) => ({round: random() * Math.PI * 2, far: 13 + random() * 24, high: 15 + random() * 17, fast: 0.42 + random() * 0.3, phase: random() * 6, size: 0.75 + random() * 0.6, turn: number % 5 === 0 ? -1 : 1}));
  const own = new THREE.Matrix4();
  const wingTurn = new THREE.Matrix4();
  const none = new THREE.Matrix4().makeScale(0, 0, 0);

  // `middle` is what they circle, `wide` how far from it (1 is their own distance), `amount` how many of them are there
  group.show = (t, {share, power, middle, wide = 1, amount = 1, eye}) => {
    group.visible = amount > 0.01;
    if (!group.visible) return;
    const flap = Math.cos(share * Math.PI * 2);                     // 1 on the beat: the wings are down
    birdList.forEach((bird, index) => {
      const round = bird.round + t * bird.fast * bird.turn;
      const far = bird.far * wide * (1 + 0.18 * Math.sin(t * 0.7 + bird.phase));
      place.set(middle.x + Math.cos(round) * far, middle.y + bird.high * (0.6 + wide * 0.4) + Math.sin(t * 0.9 + bird.phase) * 2.4 + flap * power * 0.5, middle.z + Math.sin(round) * far);
      const isSeen = index < amount * count && place.distanceTo(eye) > 13;
      euler.set(0.1 * Math.sin(t + bird.phase), Math.atan2(-Math.sin(round) * bird.turn, Math.cos(round) * bird.turn), bird.turn * 0.5, "YXZ");
      own.compose(place, quaternion.setFromEuler(euler), sizes.setScalar(bird.size));
      const angle = 0.15 - (flap - 0.1 * Math.sin(bird.phase)) * (0.45 + clamp(power) * 0.35);
      parts[0].setMatrixAt(index, isSeen ? own : none);
      parts[1].setMatrixAt(index, isSeen ? matrix.multiplyMatrices(own, wingTurn.makeRotationZ(angle)) : none);
      parts[2].setMatrixAt(index, isSeen ? matrix.multiplyMatrices(own, wingTurn.makeRotationZ(-angle)) : none);
      parts[3].setMatrixAt(index, isSeen ? own : none);
    });
    for (const part of parts) part.instanceMatrix.needsUpdate = true;
  };

  return group;
}
