// The colossal rabbit made of thousands of rabbits. It is built of parts that move (head, ears, jaw, legs, tail), each a dark core covered by crawling
// rabbits, so a part moves and its rabbits go with it. It looks along +z and stands on y = 0; ten units of it are one unit of a rabbit.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {MeshSurfaceSampler} from "three/addons/math/MeshSurfaceSampler.js";
import {ball, buildEar, buildPack, buildRabbitGeometry, buildRabbitMaterial, loft, paint, readEarWidth} from "./swarm-rabbit.js";
import {smooth} from "./song.js";

const DARK = [0.05, 0.036, 0.03];
const EAR_LONG = 5.2;
const EAR_WIDE = 0.85;

// Stations are in the rabbit's own measure and are drawn ten times as large
const big = (stationList) => stationList.map((station) => station.map((value) => value * 10));
const tube = (stationList, sides = 16) => paint(loft(big(stationList), {sides, steps: 4}), DARK);

export function buildGiant(look, random) {
  const coreMaterial = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, side: THREE.DoubleSide});
  const rabbitMaterial = buildRabbitMaterial(look);
  const rabbitShape = buildRabbitGeometry(1);
  const partList = [];
  const fromY = -30;

  // One moving part: its joint, its core pieces in the body's measure, and how many rabbits cover it
  const buildPart = (parent, joint, pieceList, count, rabbitSize = 1) => {
    const group = new THREE.Group();
    group.position.set(...joint).multiplyScalar(10);
    const offset = group.position.clone();
    for (let up = parent; up && up.userData.joint; up = up.parent) offset.sub(up.position);
    if (parent.userData.joint) group.position.sub(parent.userData.joint);
    group.userData.joint = new THREE.Vector3(...joint).multiplyScalar(10);
    parent.add(group);
    const shape = mergeGeometries(pieceList).translate(-joint[0] * 10, -joint[1] * 10, -joint[2] * 10);
    group.add(new THREE.Mesh(shape, coreMaterial));
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(shape)).setRandomGenerator(random).build();
    const pack = buildPack(rabbitShape, rabbitMaterial, count);
    const spot = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const rabbitList = Array.from({length: count}, () => {
      sampler.sample(spot, normal);
      const forward = new THREE.Vector3((random() - 0.5) * 0.7, (random() - 0.5) * 0.5 - 0.15, 1);        // they run along the body, so its outline stays clean
      forward.addScaledVector(normal, -forward.dot(normal)).normalize();
      const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(normal, forward), normal.clone(), forward);
      return {spot: spot.clone().addScaledVector(normal, -0.16), turn: new THREE.Quaternion().setFromRotationMatrix(basis), normal: normal.clone(), forward, size: (0.62 + random() * 0.55) * rabbitSize, seed: random()};
    });
    partList.push({group, pack, rabbitList});
    group.add(pack);
    return group;
  };

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const trunk = buildPart(body, [0, 0.3, 0], [
    tube([[0, 0.25, -0.47, 0.05, 0.06], [0, 0.3, -0.36, 0.17, 0.18], [0, 0.33, -0.15, 0.22, 0.24], [0, 0.31, 0.06, 0.175, 0.19], [0, 0.32, 0.2, 0.14, 0.16], [0, 0.36, 0.3, 0.09, 0.1]]),
  ], 2700);
  const head = buildPart(trunk, [0, 0.35, 0.25], [
    tube([[0, 0.35, 0.2, 0.09, 0.1], [0, 0.4, 0.3, 0.13, 0.135], [0, 0.415, 0.41, 0.148, 0.148], [0, 0.395, 0.5, 0.128, 0.122], [0, 0.372, 0.57, 0.098, 0.088], [0, 0.36, 0.612, 0.06, 0.052], [0, 0.355, 0.628, 0.014, 0.014]]),
  ], 1700, 0.4);
  // Long ears: a thin membrane that the light shines through, with rabbits all round its edge
  const membrane = new THREE.MeshStandardMaterial({color: 0x341410, roughness: 0.7, emissive: 0x160402, side: THREE.DoubleSide});
  for (const half of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(half * 0.62, 5.0, 3.3).sub(head.userData.joint);
    ear.rotation.set(-0.42, half * 0.5, -half * 0.2);
    ear.add(new THREE.Mesh(buildEar(EAR_LONG, EAR_WIDE, {rows: 26, columns: 10}), membrane));
    // rabbits all along its edge and more that crawl up its back, so the ear is made of them too; the open side keeps its bare skin
    const count = 330;
    const rim = buildPack(rabbitShape, rabbitMaterial, count);
    ear.add(rim);
    const rabbitList = Array.from({length: count}, (_, number) => {
      const onEdge = number < 200;
      const edge = number % 2 ? 1 : -1;
      const share = onEdge ? (number / 200) * 0.985 : random() * 0.93;
      const width = EAR_WIDE * readEarWidth(share);
      const across = onEdge ? edge * (0.96 + random() * 0.1) : random() * 1.8 - 0.9;
      const slope = onEdge ? (readEarWidth(share + 0.01) - readEarWidth(share)) * EAR_WIDE * edge / (0.01 * EAR_LONG) : 0;        // how the edge runs in or out there
      const forward = new THREE.Vector3(THREE.MathUtils.clamp(slope, -4, 4), 1, -share * 0.28).normalize();
      const normal = onEdge ? new THREE.Vector3(edge, -forward.x * edge, 0) : new THREE.Vector3(across * 0.8, -share * 0.28, -1);
      normal.addScaledVector(forward, -normal.dot(forward)).normalize();
      const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(normal, forward), normal, forward);
      const spot = new THREE.Vector3(across * width, share * EAR_LONG, across * across * width * 0.7 - share * share * EAR_LONG * 0.14 - (onEdge ? 0 : 0.04));
      return {spot, turn: new THREE.Quaternion().setFromRotationMatrix(basis), normal, forward, size: 0.3 + random() * 0.16, seed: random()};
    });
    partList.push({group: ear, pack: rim, rabbitList, isEar: true, half});
    head.add(ear);
  }
  const jaw = buildPart(head, [0, 0.31, 0.36], [
    tube([[0, 0.305, 0.34, 0.095, 0.047], [0, 0.278, 0.43, 0.08, 0.038], [0, 0.27, 0.51, 0.054, 0.028], [0, 0.275, 0.555, 0.018, 0.013]], 12),
  ], 150, 0.45);
  const legList = [];
  for (const half of [-1, 1]) {
    legList.push(buildPart(trunk, [half * 0.11, 0.3, -0.2], [tube([[half * 0.09, 0.31, -0.22, 0.08, 0.12], [half * 0.21, 0.21, -0.17, 0.1, 0.15], [half * 0.25, 0.08, -0.08, 0.055, 0.065], [half * 0.26, -0.03, -0.3, 0.038, 0.04], [half * 0.27, -0.075, -0.18, 0.045, 0.032], [half * 0.28, -0.08, 0.12, 0.042, 0.024]], 10)], 420, 0.6));
    legList.push(buildPart(trunk, [half * 0.1, 0.28, 0.14], [tube([[half * 0.09, 0.28, 0.14, 0.055, 0.08], [half * 0.19, 0.17, 0.13, 0.055, 0.065], [half * 0.21, 0.06, 0.18, 0.038, 0.038], [half * 0.2, -0.04, 0.29, 0.034, 0.034], [half * 0.2, -0.07, 0.37, 0.046, 0.03], [half * 0.2, -0.075, 0.43, 0.03, 0.02]], 10)], 280, 0.5));
  }
  const tail = buildPart(trunk, [0, 0.31, -0.45], [paint(ball(0.95, 0, 3.5, -5.1, 18, 14), DARK)], 230, 0.5);        // a round ball of them

  // Burning eyes, teeth and whiskers on the head
  const headOffset = head.userData.joint;
  // an eye like a coal: a hot heart, a dark rim and a network of glowing veins, so it reads as a ball and not as a lamp
  const eyeMaterial = new THREE.ShaderMaterial({
    vertexShader: "varying vec3 vAt, vSide, vLook; void main() { vAt = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSide = normalMatrix * normal; vLook = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `varying vec3 vAt, vSide, vLook;
      void main() {
        float facing = clamp(dot(normalize(vSide), normalize(vLook)), 0.0, 1.0);
        float veins = abs(sin(vAt.x * 23.0 + sin(vAt.y * 17.0) * 2.0) * sin(vAt.y * 29.0 + sin(vAt.z * 19.0) * 2.0));
        float slit = smoothstep(0.03, 0.09, abs(vAt.z + vAt.x * 0.2)) * 0.85 + 0.15;
        vec3 colour = mix(vec3(0.09, 0.004, 0.0), vec3(1.3, 0.16, 0.0), facing * facing) + vec3(1.6, 0.7, 0.08) * pow(facing, 5.0) * slit;
        gl_FragColor = vec4(colour * (0.55 + 0.75 * veins) * mix(1.0, slit, facing), 1.0);
      }`,
  });
  const glowMaterial = new THREE.SpriteMaterial({map: buildGlowPicture(), color: 0xff5a18, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false});
  const eyeList = [-1, 1].map((half) => {
    const eye = new THREE.Mesh(ball(0.46, 0, 0, 0, 20, 14), eyeMaterial);
    eye.position.set(half * 1.24, 4.5, 4.6).sub(headOffset);
    const glow = new THREE.Sprite(glowMaterial);
    glow.scale.setScalar(2.6);
    eye.add(glow);
    head.add(eye);
    return eye;
  });
  const ivory = new THREE.MeshStandardMaterial({color: 0xcfc3a0, roughness: 0.3, emissive: 0x141210});
  const hair = new THREE.MeshStandardMaterial({color: 0x9a8a84, roughness: 0.6});
  const tooth = (parent, joint, stationList, material = ivory) => {
    const mesh = new THREE.Mesh(loft(big(stationList), {sides: 10, steps: 5}), material);
    mesh.position.sub(joint);
    parent.add(mesh);
  };
  const nose = new THREE.Mesh(ball(0.3, 0, 0, 0, 16, 12).scale(1.3, 0.9, 0.9).translate(0, 3.74, 6.2), membrane);
  nose.position.sub(headOffset);
  head.add(nose);
  // Two broad front teeth above, a shorter pair below, and whiskers
  for (const half of [-1, 1]) {
    tooth(head, headOffset, [[half * 0.021, 0.32, 0.585, 0.021, 0.012], [half * 0.021, 0.255, 0.608, 0.021, 0.01], [half * 0.02, 0.2, 0.6, 0.018, 0.004]]);
    tooth(jaw, jaw.userData.joint, [[half * 0.016, 0.275, 0.525, 0.015, 0.01], [half * 0.016, 0.31, 0.545, 0.014, 0.007], [half * 0.015, 0.335, 0.538, 0.011, 0.002]]);
    for (let number = 0; number < 5; number += 1) {
      const lift = (number - 2) * 0.02;
      tooth(head, headOffset, [[half * 0.085, 0.355 + lift * 0.4, 0.58, 0.0018, 0.0018], [half * 0.17, 0.365 + lift * 1.4, 0.57 - number * 0.015, 0.0012, 0.0012], [half * 0.25, 0.33 + lift * 2.1, 0.51 - number * 0.025, 0.0003, 0.0003]], hair);
    }
  }
  const mouth = new THREE.Object3D();
  mouth.position.set(0, 3.0, 5.2).sub(headOffset);
  head.add(mouth);

  const rest = partList.map(({group}) => group.position.clone());
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const size = new THREE.Vector3();

  return {group: root, head, mouth, eyeList,
    // gather: 0 nothing but rabbits streaming up from the ground, 1 whole. walk: the step of its climb. open: its jaws.
    // first: how whole the head and the ear `firstEar` (-1 or 1) are already, so it rises head first
    pose(t, {gather = 1, walk = 0, open = 0, nod = 0, turn = 0, roll = 0, beat = 0, first = 0, firstEar = 1} = {}) {
      const headGather = Math.max(gather, first);
      head.rotation.set(nod, turn, roll);
      jaw.rotation.x = open * 0.62;
      legList.forEach((leg, number) => { leg.rotation.x = Math.sin(walk + [0, 2.6, 3.14, 5.7][number]) * 0.42; });
      tail.rotation.set(0.15 + beat * 0.35, Math.sin(t * 5) * 0.2, 0);
      trunk.scale.set(1 + beat * 0.035, 1 + beat * 0.035, 1);
      glowMaterial.opacity = smooth(0.8, 1, headGather) * (0.3 + beat * 0.3);
      for (const eye of eyeList) eye.scale.setScalar(Math.max(0.001, smooth(0.75, 1, headGather) * (1 + beat * 0.4)));
      partList.forEach(({group, pack, rabbitList, isEar, half}, place) => {
        const core = group.children[0];
        const have = group === head || group === jaw || (isEar && half === firstEar) ? headGather : gather;
        const whole = smooth(0.55, 0.95, have);
        core.visible = whole > 0.02;
        if (isEar) {                                           // laid back while it roars, up again after, twitching on the beat
          group.visible = have > 0.6;
          group.rotation.set(-0.3 - open * 0.12 + Math.sin(t * 1.7 + half) * 0.06, half * 0.5, -half * (0.2 + beat * 0.14));
        } else {
          group.position.copy(rest[place]);
          core.scale.setScalar(0.4 + 0.58 * whole);
          for (const child of group.children) if (child !== core && child !== pack && !child.userData.joint) child.visible = have > 0.8;
        }
        pack.begin();
        for (const rabbit of rabbitList) {
          const own = smooth(rabbit.seed * 0.55, rabbit.seed * 0.55 + 0.45, have);
          if (own <= 0) continue;
          const crawl = Math.sin(t * (3 + rabbit.seed * 4) + rabbit.seed * 40);
          spot.copy(rabbit.spot).addScaledVector(rabbit.normal, Math.max(0, crawl) * 0.1 + beat * rabbit.seed * 0.35);
          spot.addScaledVector(rabbit.forward, Math.sin(t * (1.6 + rabbit.seed * 2) + rabbit.seed * 77) * (isEar ? 0.12 : 0.55));        // they run to and fro over it
          if (own < 1) {
            spot.x += Math.sin(rabbit.seed * 91) * 26 * (1 - own);
            spot.z += Math.cos(rabbit.seed * 57) * 26 * (1 - own);
            spot.y = spot.y * own + fromY * (1 - own);
          }
          matrix.compose(spot, rabbit.turn, size.setScalar(rabbit.size));
          pack.add(matrix, t * 9 + rabbit.seed * 60, 0.35 + (1 - own) * 0.65, rabbit.seed);
        }
        pack.end();
      });
    }};
}

// A soft round light, for eyes, flames and lamps
export function buildGlowPicture() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const pen = canvas.getContext("2d");
  const glow = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, strength] of [[0, 1], [0.2, 0.55], [0.5, 0.14], [1, 0]]) glow.addColorStop(at, `rgba(255,255,255,${strength})`);
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
