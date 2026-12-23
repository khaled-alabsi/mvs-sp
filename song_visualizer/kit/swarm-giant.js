// The colossal rat made of thousands of rats. It is built of parts that move (head, jaw, legs, tail), each a dark core covered by crawling rats,
// so a part moves and its rats go with it. It looks along +z and stands on y = 0; one unit of it is one rat's body length times `SIZE`.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {MeshSurfaceSampler} from "three/addons/math/MeshSurfaceSampler.js";
import {ball, buildPack, buildRatGeometry, buildRatMaterial, loft, paint} from "./swarm-rat.js";
import {smooth} from "./song.js";

const DARK = [0.035, 0.025, 0.022];

// Stations are in the rat's own measure and are drawn ten times as large
const big = (stationList) => stationList.map((station) => station.map((value) => value * 10));
const tube = (stationList, sides = 16) => paint(loft(big(stationList), {sides, steps: 4}), DARK);

export function buildGiant(look, random) {
  const coreMaterial = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, side: THREE.DoubleSide});
  const ratMaterial = buildRatMaterial(look);
  const ratShape = buildRatGeometry(1);
  const partList = [];
  const fromY = -30;

  // One moving part: its joint, its core pieces in the body's measure, and how many rats cover it
  const buildPart = (parent, joint, pieceList, count, ratSize = 1) => {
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
    const pack = buildPack(ratShape, ratMaterial, count);
    const spot = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const ratList = Array.from({length: count}, () => {
      sampler.sample(spot, normal);
      const forward = new THREE.Vector3((random() - 0.5) * 0.7, (random() - 0.5) * 0.5 - 0.15, 1);        // they run along the body, so its outline stays clean
      forward.addScaledVector(normal, -forward.dot(normal)).normalize();
      const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(normal, forward), normal.clone(), forward);
      return {spot: spot.clone().addScaledVector(normal, -0.16), turn: new THREE.Quaternion().setFromRotationMatrix(basis), normal: normal.clone(), forward, size: (0.62 + random() * 0.55) * ratSize, seed: random()};
    });
    partList.push({group, pack, ratList});
    group.add(pack);
    return group;
  };

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const trunk = buildPart(body, [0, 0.3, 0], [
    tube([[0, 0.24, -0.46, 0.05, 0.06], [0, 0.29, -0.34, 0.16, 0.18], [0, 0.32, -0.14, 0.215, 0.235], [0, 0.3, 0.06, 0.175, 0.19], [0, 0.3, 0.2, 0.15, 0.17], [0, 0.31, 0.3, 0.085, 0.1]]),
  ], 2700);
  const head = buildPart(trunk, [0, 0.3, 0.24], [
    tube([[0, 0.29, 0.2, 0.09, 0.1], [0, 0.32, 0.3, 0.12, 0.13], [0, 0.325, 0.4, 0.122, 0.12], [0, 0.29, 0.52, 0.072, 0.07], [0, 0.272, 0.66, 0.042, 0.038], [0, 0.265, 0.8, 0.022, 0.022], [0, 0.262, 0.85, 0.008, 0.008]]),
  ], 1700, 0.4);
  // Big round ears: a thin membrane that the light shines through, with rats all round its edge
  const membrane = new THREE.MeshStandardMaterial({color: 0x341410, roughness: 0.7, emissive: 0x160402, side: THREE.DoubleSide});
  for (const half of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(half * 1.75, 5.55, 2.7).sub(head.userData.joint);
    ear.rotation.set(-0.12, half * 0.75, -half * 0.32);
    const dish = new THREE.SphereGeometry(1.95, 32, 12, 0, Math.PI * 2, 0, 0.7).rotateX(-Math.PI / 2).translate(0, 0, 1.43);
    ear.add(new THREE.Mesh(dish, membrane));
    // rats all round its edge and more that crawl over the dish, so the ear is made of them too
    const rim = buildPack(ratShape, ratMaterial, 230);
    ear.add(rim);
    const ratList = Array.from({length: 230}, (_, number) => {
      const turn = (number / 150) * Math.PI * 2 + (number < 150 ? 0 : random() * 6);
      const normal = new THREE.Vector3(Math.cos(turn), Math.sin(turn), 0);
      const forward = new THREE.Vector3(-Math.sin(turn), Math.cos(turn), 0);
      const radius = number < 150 ? 1.2 + random() * 0.3 : 1.2 * Math.sqrt(random());
      const up = number < 150 ? normal : new THREE.Vector3(0, 0, 1);
      const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, forward), up, forward);
      const deep = number < 150 ? (random() - 0.5) * 0.35 : 1.43 - Math.sqrt(Math.max(0, 3.8 - radius * radius)) + 0.04;
      return {spot: new THREE.Vector3(normal.x * radius, normal.y * radius, deep), turn: new THREE.Quaternion().setFromRotationMatrix(basis), normal: up, forward, size: 0.28 + random() * 0.14, seed: random()};
    });
    partList.push({group: ear, pack: rim, ratList, isEar: true, half});
    head.add(ear);
  }
  const jaw = buildPart(head, [0, 0.245, 0.34], [
    tube([[0, 0.235, 0.33, 0.075, 0.04], [0, 0.205, 0.45, 0.062, 0.032], [0, 0.195, 0.57, 0.036, 0.022], [0, 0.198, 0.63, 0.012, 0.01]], 12),
  ], 150, 0.45);
  const legList = [];
  for (const half of [-1, 1]) {
    legList.push(buildPart(trunk, [half * 0.11, 0.3, -0.2], [tube([[half * 0.09, 0.31, -0.2, 0.07, 0.11], [half * 0.23, 0.2, -0.13, 0.08, 0.12], [half * 0.27, 0.09, -0.07, 0.042, 0.05], [half * 0.28, -0.02, -0.26, 0.032, 0.034], [half * 0.29, -0.07, -0.17, 0.034, 0.028], [half * 0.3, -0.08, 0.02, 0.03, 0.02]], 10)], 380, 0.6));
    legList.push(buildPart(trunk, [half * 0.1, 0.28, 0.14], [tube([[half * 0.09, 0.28, 0.14, 0.055, 0.08], [half * 0.22, 0.17, 0.11, 0.055, 0.065], [half * 0.25, 0.06, 0.17, 0.036, 0.036], [half * 0.24, -0.04, 0.3, 0.028, 0.028], [half * 0.24, -0.07, 0.38, 0.042, 0.022]], 10),
      ...[-1, 0, 1].map((toe) => tube([[half * 0.24 + toe * 0.025, -0.068, 0.37, 0.015, 0.012], [half * 0.24 + toe * 0.072, -0.07, 0.47, 0.011, 0.01], [half * 0.24 + toe * 0.098, -0.09, 0.52, 0.002, 0.002]], 6))], 300, 0.5));
  }
  const tail = [];
  const tailLine = [[0, 0.22, -0.42], [0, 0.17, -0.66], [0, 0.12, -0.9], [0, 0.11, -1.14], [0, 0.13, -1.38], [0, 0.19, -1.6]];
  tailLine.slice(0, -1).forEach((from, place) => {
    const to = tailLine[place + 1];
    const [wide, thin] = [0.075 - place * 0.012, 0.064 - place * 0.012];
    tail.push(buildPart(place ? tail[place - 1] : trunk, from, [tube([[...from, wide, wide], [0, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2, (wide + thin) / 2, (wide + thin) / 2], [...to, thin, thin]], 10)], 110 - place * 14, 0.45));
  });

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
    const eye = new THREE.Mesh(ball(0.34, 0, 0, 0, 16, 12), eyeMaterial);
    eye.position.set(half * 1.12, 3.5, 4.55).sub(headOffset);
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
  const nose = new THREE.Mesh(ball(0.3, 0, 2.64, 8.45, 16, 12), membrane);
  nose.position.sub(headOffset);
  head.add(nose);
  // Claws on the front paws
  for (const half of [-1, 1]) for (const toe of [-1, 0, 1]) {
    const x = half * 0.24 + toe * 0.096;
    tooth(trunk, trunk.userData.joint, [[x, -0.075, 0.505, 0.012, 0.012], [x + toe * 0.012, -0.06, 0.56, 0.008, 0.008], [x + toe * 0.022, -0.11, 0.6, 0.001, 0.001]]);
  }
  for (const half of [-1, 1]) {
    tooth(head, headOffset, [[half * 0.02, 0.255, 0.74, 0.017, 0.012], [half * 0.022, 0.19, 0.775, 0.013, 0.01], [half * 0.018, 0.13, 0.75, 0.002, 0.002]]);
    tooth(jaw, jaw.userData.joint, [[half * 0.018, 0.2, 0.59, 0.012, 0.01], [half * 0.018, 0.24, 0.62, 0.009, 0.007], [half * 0.016, 0.275, 0.605, 0.001, 0.001]]);
    for (let number = 0; number < 5; number += 1) {
      const lift = (number - 2) * 0.02;
      tooth(head, headOffset, [[half * 0.045, 0.27 + lift * 0.4, 0.66, 0.0018, 0.0018], [half * 0.19, 0.29 + lift * 1.6, 0.65 - number * 0.02, 0.0012, 0.0012], [half * 0.33, 0.22 + lift * 2.6, 0.56 - number * 0.04, 0.0003, 0.0003]], hair);
    }
  }
  const mouth = new THREE.Object3D();
  mouth.position.set(0, 2.25, 5.7).sub(headOffset);
  head.add(mouth);

  const rest = partList.map(({group}) => group.position.clone());
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const size = new THREE.Vector3();

  return {group: root, head, mouth, eyeList,
    // gather: 0 nothing but rats streaming up from the ground, 1 whole. walk: the step of its climb. open: its jaws.
    // first: how whole the head and the ear `firstEar` (-1 or 1) are already, so it rises head first
    pose(t, {gather = 1, walk = 0, open = 0, nod = 0, turn = 0, roll = 0, beat = 0, first = 0, firstEar = 1} = {}) {
      const headGather = Math.max(gather, first);
      head.rotation.set(nod, turn, roll);
      jaw.rotation.x = open * 0.62;
      legList.forEach((leg, number) => { leg.rotation.x = Math.sin(walk + [0, 2.6, 3.14, 5.7][number]) * 0.42; });
      tail.forEach((piece, number) => { piece.rotation.set([0.75, 0.5, 0.15, -0.45, -0.6][number] + Math.sin(t * 1.3 - number) * 0.1, Math.sin(t * 1.9 - number * 0.9) * 0.24, 0); });        // it rises in a long curve
      trunk.scale.set(1 + beat * 0.035, 1 + beat * 0.035, 1);
      glowMaterial.opacity = smooth(0.8, 1, headGather) * (0.3 + beat * 0.3);
      for (const eye of eyeList) eye.scale.setScalar(Math.max(0.001, smooth(0.75, 1, headGather) * (1 + beat * 0.4)));
      partList.forEach(({group, pack, ratList, isEar, half}, place) => {
        const core = group.children[0];
        const have = group === head || group === jaw || (isEar && half === firstEar) ? headGather : gather;
        const whole = smooth(0.55, 0.95, have);
        core.visible = whole > 0.02;
        if (isEar) group.visible = have > 0.6;
        else {
          group.position.copy(rest[place]);
          core.scale.setScalar(0.4 + 0.58 * whole);
          for (const child of group.children) if (child !== core && child !== pack && !child.userData.joint) child.visible = have > 0.8;
        }
        pack.begin();
        for (const rat of ratList) {
          const own = smooth(rat.seed * 0.55, rat.seed * 0.55 + 0.45, have);
          if (own <= 0) continue;
          const crawl = Math.sin(t * (3 + rat.seed * 4) + rat.seed * 40);
          spot.copy(rat.spot).addScaledVector(rat.normal, Math.max(0, crawl) * 0.1 + beat * rat.seed * 0.35);
          spot.addScaledVector(rat.forward, Math.sin(t * (1.6 + rat.seed * 2) + rat.seed * 77) * (isEar ? 0.25 : 0.55));        // they run to and fro over it
          if (own < 1) {
            spot.x += Math.sin(rat.seed * 91) * 26 * (1 - own);
            spot.z += Math.cos(rat.seed * 57) * 26 * (1 - own);
            spot.y = spot.y * own + fromY * (1 - own);
          }
          matrix.compose(spot, rat.turn, size.setScalar(rat.size));
          pack.add(matrix, t * 9 + rat.seed * 60, 0.35 + (1 - own) * 0.65, rat.seed);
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
