// Two stations. A sea of green grass where armchairs graze as sheep, with woolly upholstery, a sheep's head and four turned legs. And a tea
// party on the moon, where tubes and light bulbs sit round a long table under a ringed world.
import * as THREE from "three";
import {MeshSurfaceSampler} from "three/addons/math/MeshSurfaceSampler.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {buildCanvasTexture, buildEcho, buildGlass, buildGlow, buildPipe, buildPoints, lathe, mesh, TAU} from "./magiceye-common.js";
import {buildGround, buildWorld, lumps} from "./magiceye-world.js";
import {buildRandom, clamp, smooth} from "./song.js";

const physical = (settings) => new THREE.MeshPhysicalMaterial(settings);
const standard = (settings) => new THREE.MeshStandardMaterial(settings);

// ---- the armchair that is a sheep, facing +z ----

export function buildChairMaker(materials, random) {
  const fleece = standard({color: 0xf1e6d0, roughness: 0.95, emissive: 0x2a2018});
  const velvetList = [0xd9b27c, 0xc2566a, 0x3f8f8a, 0xd8a12c, 0x8a5aa8].map((color) => physical({color, roughness: 0.85, sheen: 1, sheenColor: 0xffe8d0, sheenRoughness: 0.5}));
  const button = standard({color: 0x4a2a18, roughness: 0.4, metalness: 0.5});
  let made = 0;
  const face = standard({color: 0x3b2a22, roughness: 0.75});
  const eye = physical({color: 0x080604, roughness: 0.05, clearcoat: 1});
  const glint = new THREE.MeshBasicMaterial({color: 0xffffff});
  const tuft = new THREE.IcosahedronGeometry(1, 2);
  const corner = tuft.attributes.position;
  for (let k = 0; k < corner.count; k += 1) {
    const x = corner.getX(k), y = corner.getY(k), z = corner.getZ(k);
    const curl = 1 + 0.2 * Math.sin(x * 7 + y * 3) * Math.sin(y * 8 - z * 2) * Math.sin(z * 7 + x * 4);
    corner.setXYZ(k, x * curl, y * curl, z * curl);
  }
  tuft.computeVertexNormals();
  const parts = [                                        // [geometry, place, turn about x]
    [new RoundedBoxGeometry(1.34, 0.42, 1.3, 5, 0.2), [0, 1.12, 0.06], 0],            // the cushion
    [new RoundedBoxGeometry(1.45, 1.6, 0.42, 6, 0.2), [0, 1.86, -0.66], -0.2],        // the back
    [new THREE.CapsuleGeometry(0.29, 0.94, 8, 24).rotateX(Math.PI / 2), [-0.84, 1.5, -0.02], 0],
    [new THREE.CapsuleGeometry(0.29, 0.94, 8, 24).rotateX(Math.PI / 2), [0.84, 1.5, -0.02], 0],
    [new RoundedBoxGeometry(0.34, 0.66, 1.32, 4, 0.12), [-0.8, 1.14, -0.05], 0],
    [new RoundedBoxGeometry(0.34, 0.66, 1.32, 4, 0.12), [0.8, 1.14, -0.05], 0],
    [new RoundedBoxGeometry(1.6, 0.3, 1.46, 4, 0.1), [0, 0.84, 0], 0],                // the rail under all
  ];
  const bodyList = parts.map(([geometry, place, turn]) => {
    const one = new THREE.Mesh(geometry, velvetList[0]);
    one.position.set(...place);
    one.rotation.x = turn;
    one.updateMatrix();
    return one;
  });
  // the fleece: curls sown over every face of the chair
  const curlList = [];
  const dummy = new THREE.Object3D();
  {                                   // a thick ruff along the crest of the back and down its two sides
    const place = new THREE.Vector3();
    for (let k = 0; k < 120; k += 1) {
      const share = k / 119, angle = share * Math.PI;
      place.set(-Math.cos(angle) * 0.66 + (random() - 0.5) * 0.12, 0.45 + Math.pow(Math.sin(angle), 0.45) * 0.38 + (random() - 0.5) * 0.12, (random() - 0.5) * 0.34);
      place.applyMatrix4(bodyList[1].matrix);
      dummy.position.copy(place);
      dummy.rotation.set(random() * 6, random() * 6, random() * 6);
      dummy.scale.setScalar(0.09 + random() * 0.065);
      dummy.updateMatrix();
      curlList.push(dummy.matrix.clone());
    }
  }
  const legShape = lathe([[0, 0], [0.11, 0], [0.12, 0.14], [0.08, 0.17], [0.06, 0.3], [0.1, 0.5], [0.075, 0.56], [0.12, 0.72], [0.13, 0.82]], 20);
  const hoof = lathe([[0, -0.001], [0.135, 0], [0.12, 0.09], [0.09, 0.15], [0, 0.15]], 20);

  return () => {
    const chair = new THREE.Group(), trunk = new THREE.Group();
    const velvet = velvetList[made++ % velvetList.length];
    for (const body of bodyList) {
      const one = mesh(body.geometry, velvet);
      one.position.copy(body.position);
      one.rotation.copy(body.rotation);
      trunk.add(one);
    }
    // the buttons of the back, in a diamond; rows of brass nails on the arms' fronts
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 3 - (row % 2); column += 1) {
        const x = (column - (2 - (row % 2)) / 2) * 0.4, y = 1.62 + row * 0.3;
        trunk.add(mesh(new THREE.SphereGeometry(0.055, 12, 8), button, x, y, -0.43 - (y - 1.86) * 0.2));
      }
    }
    for (const side of [-1, 1]) {
      trunk.add(mesh(new THREE.TorusGeometry(0.2, 0.026, 8, 40), materials.brass, side * 0.84, 1.5, 0.71));
      trunk.add(mesh(new THREE.SphereGeometry(0.075, 14, 10), materials.brass, side * 0.84, 1.5, 0.73));
    }
    const curls = new THREE.InstancedMesh(tuft, fleece, curlList.length);
    curlList.forEach((matrix, k) => curls.setMatrixAt(k, matrix));
    curls.castShadow = curls.receiveShadow = true;
    curls.frustumCulled = false;
    trunk.add(curls);
    // the head: a long dark face, drooping ears, two wet eyes, a crown of curls
    const head = new THREE.Group();
    const skull = mesh(lathe([[0, -0.3], [0.19, -0.27], [0.27, -0.14], [0.29, 0.04], [0.22, 0.22], [0.16, 0.38], [0.15, 0.5], [0.1, 0.57], [0, 0.59]], 36), face);
    skull.rotation.x = Math.PI * 0.64;
    skull.scale.set(1, 1, 0.9);
    head.add(skull);
    for (const side of [-1, 1]) {
      const ear = mesh(new THREE.SphereGeometry(0.2, 20, 14), face, side * 0.33, 0.07, -0.05);
      ear.scale.set(1.35, 0.3, 0.6);
      ear.rotation.z = -side * 0.55;
      head.add(ear);
      head.add(mesh(new THREE.SphereGeometry(0.075, 18, 14), eye, side * 0.215, 0.085, 0.17));
      head.add(mesh(new THREE.SphereGeometry(0.018, 8, 6), glint, side * 0.245, 0.12, 0.225));
      const nostril = mesh(new THREE.SphereGeometry(0.032, 10, 8), eye, side * 0.065, -0.15, 0.49);
      nostril.scale.set(1, 0.6, 0.6);
      head.add(nostril);
    }
    for (let k = 0; k < 26; k += 1) {
      const curl = mesh(tuft, fleece, (random() - 0.5) * 0.36, 0.22 + random() * 0.13, -0.14 + random() * 0.24);
      curl.scale.setScalar(0.08 + random() * 0.035);
      head.add(curl);
    }
    head.position.set(0, 1.42, 1.02);
    head.scale.setScalar(1.5);
    trunk.add(head);
    const tail = new THREE.Group();
    for (let k = 0; k < 22; k += 1) {
      const curl = mesh(tuft, fleece, (random() - 0.5) * 0.26, (random() - 0.5) * 0.24, (random() - 0.5) * 0.2);
      curl.scale.setScalar(0.1 + random() * 0.05);
      tail.add(curl);
    }
    tail.position.set(0, 1.2, -0.98);
    trunk.add(tail);
    chair.add(trunk);
    const legList = [[-0.62, 0.55], [0.62, 0.55], [-0.62, -0.62], [0.62, -0.62]].map(([x, z]) => {
      const leg = new THREE.Group();
      const shaft = mesh(legShape, materials.walnut, 0, -0.82, 0);
      const foot = mesh(hoof, materials.bakelite, 0, -0.9, 0);
      leg.add(shaft, foot);
      leg.position.set(x, 0.9, z);
      chair.add(leg);
      return leg;
    });
    // `walk`: the step's phase in radians; `graze`: 0 head up, 1 head in the grass; `hop`: how high on the beat
    chair.pose = (walk, graze, hop, stride) => {
      legList.forEach((leg, k) => {
        const phase = walk + [0, Math.PI, Math.PI, 0][k];
        leg.rotation.x = Math.sin(phase) * 0.42 * stride;
        leg.position.y = 0.9 + Math.max(0, Math.cos(phase)) * 0.14 * stride + hop * 0.8;
      });
      trunk.position.y = hop + Math.abs(Math.sin(walk)) * 0.05 * stride;
      trunk.rotation.z = Math.sin(walk) * 0.03 * stride;
      head.position.set(0, 1.42 - graze * 0.75, 1.02 + graze * 0.12);
      head.rotation.x = graze * 0.75 - hop * 0.9;
      tail.rotation.y = Math.sin(walk * 2) * 0.3;
    };
    chair.pose(0, 0, 0, 0);
    return chair;
  };
}

export function buildMeadow(renderer, materials) {
  const random = buildRandom(7);
  const world = buildWorld(renderer, {top: 0x1c2c90, mid: 0xd87890, low: 0x1a4020, cloud: 0xffd0b0, cover: 0.46, sun: 0xffb060, sunDir: [-0.5, 0.2, -0.8],
    key: 0xffc880, keyPower: 3, keyDir: [-0.75, 0.5, 0.4], second: 0x5a70ff, secondPower: 1.6, hemi: 0.45, fog: 0x9a6a98, fogNear: 26, fogFar: 130, env: 0.35}, {reach: 18});
  const {scene} = world;
  const high = (x, z) => (lumps(x * 0.8, z * 0.8) * 1.3 + lumps(x * 0.21 + 9, z * 0.21) * 4) * smooth(5, 20, Math.hypot(x, z * 0.6)) * 0.8 + lumps(x * 2.1, z * 2.1) * 0.08;
  scene.add(buildGround(220, 220, high, (x, z, y, colour) => colour.setHSL(0.27 + lumps(x * 0.5, z * 0.5) * 0.045, 0.62, 0.22 + 0.06 * lumps(x * 1.3 + 4, z * 1.1)), standard({vertexColors: true, roughness: 0.95})));

  // the grass: bent blades that sway, thick near the path
  const blade = new THREE.PlaneGeometry(0.09, 1, 1, 4).translate(0, 0.5, 0);
  const spot = blade.attributes.position;
  for (let k = 0; k < spot.count; k += 1) {
    const y = spot.getY(k);
    spot.setXYZ(k, spot.getX(k) * (1 - y * 0.92), y, y * y * 0.34);
  }
  blade.computeVertexNormals();
  const wind = {uTime: {value: 0}, uGust: {value: 0}};
  const grassMaterial = standard({color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide});
  grassMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind);
    shader.vertexShader = "uniform float uTime, uGust; varying float vUp;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec3 root = instanceMatrix[3].xyz;
      float sway = sin(uTime * 2.1 + root.x * 0.5 + root.z * 0.35) + 0.5 * sin(uTime * 5.3 + root.x * 1.7);
      transformed.x += sway * position.y * position.y * (0.14 + uGust * 0.22);
      vUp = position.y;`);
    shader.fragmentShader = "varying float vUp;\n" + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      diffuseColor.rgb *= 0.45 + vUp * 1.15;`);
  };
  const count = 16000;
  const grass = new THREE.InstancedMesh(blade, grassMaterial, count);
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  for (let k = 0; k < count; k += 1) {
    const r = Math.pow(random(), 0.7) * 34, angle = random() * TAU;
    const x = Math.cos(angle) * r, z = Math.sin(angle) * r - 6;
    dummy.position.set(x, high(x, z) - 0.04, z);
    dummy.rotation.set(0, random() * TAU, (random() - 0.5) * 0.3);
    dummy.scale.set(1.1, 0.25 + random() * 0.4 + Math.max(0, lumps(x, z)) * 0.3, 1);
    dummy.updateMatrix();
    grass.setMatrixAt(k, dummy.matrix);
    grass.setColorAt(k, colour.setHSL(0.24 + random() * 0.11, 0.65, 0.3 + random() * 0.14));
  }
  grass.receiveShadow = true;
  scene.add(grass);

  // the equalizer of the meadow: a long bed of tall flowers with glowing heads, one of each band
  const stemGeometry = new THREE.CylinderGeometry(0.035, 0.055, 1, 8).translate(0, 0.5, 0);
  const stems = new THREE.InstancedMesh(stemGeometry, standard({color: 0x3a7a30, roughness: 0.8}), 40);
  const petal = new THREE.SphereGeometry(0.2, 12, 8);
  petal.scale(1.5, 0.22, 0.7).translate(0.26, 0, 0);
  const petals = new THREE.InstancedMesh(petal, physical({color: 0xffffff, roughness: 0.55, emissive: 0x401018}), 40 * 8);
  const hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshBasicMaterial(), 40);
  for (const set of [stems, petals, hearts]) { set.frustumCulled = false; set.castShadow = true; scene.add(set); }

  const makeChair = buildChairMaker(materials, random);
  // each sheep goes its own round: [x, z, radius, speed, phase, size]. No round crosses another or the bed of flowers
  // the others keep clear of the ground the camera takes round the first one
  const rounds = [[0.4, -2.8, 2.3, 0.34, 0.4, 1.05], [-10.4, -4, 2.3, -0.26, 2.2, 0.95], [11, -3.6, 2.3, 0.3, 4.1, 1], [-2.6, -14, 2.8, -0.22, 1.2, 0.9], [-9, 4.4, 1.3, -0.3, 3.4, 0.7],
    [-16, -8, 2, 0.28, 5.0, 0.85], [15.6, -10, 1.8, -0.24, 0.9, 0.9],[-10.5, -19, 2.6, 0.2, 2.9, 1], [4.4, -15, 2.6, 0.18, 5.6, 1.1], [13, -23, 2.8, -0.2, 3.0, 1]];
  let travelAt = (t) => t;
  const flock = rounds.map(([cx, cz, radius, speed, phase, size], number) => {
    const chair = makeChair();
    chair.scale.setScalar(size);
    const pose = (object, t) => {
      const gone = travelAt(t);
      const angle = phase + gone * speed;
      const x = cx + Math.cos(angle) * radius, z = cz + Math.sin(angle) * radius;
      const stride = 1;
      const walk = gone * Math.abs(speed) * radius / size * 4.4;
      const hop = object.hopAt?.(t) ?? 0;
      object.position.set(x, high(x, z), z);
      // the head leads: the face points along the way the sheep goes
      object.rotation.y = Math.atan2(-Math.sin(angle) * Math.sign(speed), Math.cos(angle) * Math.sign(speed));
      const graze = smooth(0.3, 0.8, Math.sin(t * 0.45 + number * 2.1));
      object.pose?.(walk, number === 0 ? 0 : graze, hop, stride);
    };
    if (number < 3) {
      const echo = buildEcho(chair, pose, {count: 3, gap: 0.42, strength: 0.4});
      scene.add(echo);
      return echo;
    }
    chair.pose_ = chair.pose;
    scene.add(chair);
    return {pose: (t) => pose(chair, t), chair};
  });

  const pollen = buildPoints(300);
  const moteList = Array.from({length: 300}, () => [(random() - 0.5) * 30, 0.5 + random() * 6, -18 + random() * 24, random() * 10]);
  scene.add(pollen);

  return {world, scene, makeChair, high,
    draw(ctx) {
      const {t, age, now, beat, camera, travel, view, song, isTall} = ctx;
      travelAt = ctx.travelAt;
      wind.uTime.value = t;
      wind.uGust.value = now.loud * 0.6 + beat.hit * 0.8;
      flock.forEach((one, number) => {
        const chair = one.chair ?? one.children[0];
        chair.hopAt = () => Math.sin(Math.min(1, beat.share * 1.8) * Math.PI) * (0.08 + now.loud * 0.3) * ((beat.number + number) % 2);
        one.pose(t);
      });
      for (let k = 0; k < 40; k += 1) {
        const x = (k - 19.5) * 0.52, z = -7.6 - (x * x) * 0.05, band = song.bandsAt(t)[k + Math.floor(k * 0.6)];
        const tall = 0.45 + Math.pow(band, 1.4) * 3.6;
        const base = high(x, z);
        const lean = Math.sin(t * 2 + k * 0.7) * 0.07;
        dummy.position.set(x, base, z);
        dummy.rotation.set(0, 0, lean);
        dummy.scale.set(1, tall, 1);
        dummy.updateMatrix();
        stems.setMatrixAt(k, dummy.matrix);
        const headX = x - Math.sin(lean) * tall, headY = base + Math.cos(lean) * tall;
        for (let n = 0; n < 8; n += 1) {
          dummy.position.set(headX, headY, z);
          dummy.rotation.set(0.95, 0, 0);
          dummy.rotateY(n / 8 * TAU + t * 0.3);
          dummy.scale.setScalar(0.55 + band * 0.65);
          dummy.updateMatrix();
          petals.setMatrixAt(k * 8 + n, dummy.matrix);
          petals.setColorAt(k * 8 + n, colour.setHSL((0.92 + k * 0.006) % 1, 0.85, 0.5 + band * 0.2));
        }
        dummy.position.set(headX, headY + 0.03, z + 0.03);
        dummy.scale.setScalar(0.55 + band * 0.7);
        dummy.updateMatrix();
        hearts.setMatrixAt(k, dummy.matrix);
        hearts.setColorAt(k, colour.setRGB(1, 0.75, 0.2).multiplyScalar(0.5 + band * 1.8));
      }
      for (const set of [stems, petals, hearts]) { set.instanceMatrix.needsUpdate = true; if (set.instanceColor) set.instanceColor.needsUpdate = true; }
      moteList.forEach(([x, y, z, phase], k) => pollen.set(k, x + Math.sin(t * 0.5 + phase) * 1.2, y + Math.sin(t * 0.8 + phase * 2) * 0.4, z, 0.045, 0.6, 0.5, 0.22));
      pollen.finish();

      const lead = flock[0].children[0].position;
      let fov = 52;
      if (view % 3 === 0) {                                      // from a sheep's height, beside the leader
        // a quarter in front of its head, going along with it
        const heading = flock[0].children[0].rotation.y;
        const round = heading + 0.75 - age * 0.09;
        camera.position.set(lead.x + Math.sin(round) * (isTall ? 6.4 : 5), lead.y + (isTall ? 3.8 : 2.7) + age * 0.06, lead.z + Math.cos(round) * (isTall ? 6.4 : 5));
        camera.lookAt(lead.x, lead.y + 1.15, lead.z);
      } else if (view % 3 === 1) {                               // over the flowers, gliding
        camera.position.set(-6 + (travel % 40) * 0.45, 4.3 - age * 0.12, 6.5 - age * 0.25);
        camera.lookAt(-2 + (travel % 40) * 0.3, 1.2, -8);
        fov = 56;
      } else {                                                   // low through the grass towards the flock
        camera.position.set(1.8 - age * 0.15, 1.05 + age * 0.05, 8.5 - age * 0.7);
        camera.lookAt(0, 1.7, -6);
        fov = 58;
      }
      world.follow(new THREE.Vector3(0, 0, -5));
      return fov;
    }};
}

// ---- the tea party on the moon ----

const paintPorcelain = (pen, width, height, random) => {
  pen.fillStyle = "#f4efe2";
  pen.fillRect(0, 0, width, height);
  pen.strokeStyle = pen.fillStyle = "#1c3a8a";
  for (const y of [height * 0.3, height * 0.68]) {
    pen.lineWidth = 7;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(width, y);
    pen.stroke();
  }
  for (let k = 0; k < 12; k += 1) {
    const x = (k + 0.5) * width / 12, y = height * 0.49;
    for (let n = 0; n < 6; n += 1) {
      pen.beginPath();
      pen.ellipse(x + Math.cos(n / 6 * TAU) * 17, y + Math.sin(n / 6 * TAU) * 17, 14, 6, n / 6 * TAU, 0, TAU);
      pen.fill();
    }
    pen.lineWidth = 3;
    pen.beginPath();
    pen.arc(x + width / 24, y, 14 + random() * 10, 0, TAU * 0.8);
    pen.stroke();
  }
};

export function buildTeapot(porcelain, brass) {
  const pot = new THREE.Group();
  pot.add(mesh(lathe([[0, 0], [0.45, 0], [0.5, 0.1], [0.46, 0.16], [0.72, 0.38], [0.82, 0.66], [0.74, 0.95], [0.5, 1.14], [0.4, 1.18], [0.43, 1.24], [0.38, 1.27]], 64), porcelain));
  pot.add(mesh(lathe([[0.4, 1.24], [0.36, 1.34], [0.18, 1.44], [0.06, 1.46], [0.05, 1.53], [0.11, 1.6], [0.08, 1.68], [0, 1.69]], 48), porcelain));
  const curve = new THREE.CatmullRomCurve3([[0.66, 0.42, 0], [1.05, 0.58, 0], [1.2, 0.95, 0], [1.46, 1.18, 0]].map((p) => new THREE.Vector3(...p)));
  const spout = new THREE.TubeGeometry(curve, 30, 0.17, 20);
  const spot = spout.attributes.position;
  for (let k = 0; k < spot.count; k += 1) {
    const share = Math.floor(k / 21) / 30, centre = curve.getPointAt(share), thin = 1.2 - share * 0.72;
    spot.setXYZ(k, centre.x + (spot.getX(k) - centre.x) * thin, centre.y + (spot.getY(k) - centre.y) * thin, spot.getZ(k) * thin);
  }
  spout.computeVertexNormals();
  pot.add(mesh(spout, porcelain));
  pot.add(buildPipe([[-0.7, 0.92, 0], [-1.12, 1.02, 0], [-1.2, 0.68, 0], [-1.0, 0.4, 0], [-0.66, 0.36, 0]], 0.09, porcelain, {segments: 40, sides: 14}));
  for (const [radius, y] of [[0.43, 1.22], [0.5, 0.09]]) pot.add(mesh(new THREE.TorusGeometry(radius, 0.022, 8, 64).rotateX(Math.PI / 2), brass, 0, y, 0));
  return pot;
}

const buildCup = (porcelain, brass) => {
  const cup = new THREE.Group();
  cup.add(mesh(lathe([[0, 0.02], [0.3, 0.02], [0.52, 0.09], [0.54, 0.12], [0.3, 0.08], [0, 0.07]], 40), porcelain));
  cup.add(mesh(lathe([[0, 0.08], [0.15, 0.08], [0.17, 0.12], [0.29, 0.28], [0.33, 0.47], [0.3, 0.47], [0.26, 0.3], [0, 0.16]], 40), porcelain));
  cup.add(mesh(new THREE.TorusGeometry(0.12, 0.032, 10, 24, Math.PI * 1.3).rotateZ(-Math.PI * 0.65), porcelain, 0.33, 0.31, 0));
  cup.add(mesh(new THREE.TorusGeometry(0.325, 0.012, 8, 40).rotateX(Math.PI / 2), brass, 0, 0.47, 0));
  cup.add(mesh(new THREE.CircleGeometry(0.28, 32).rotateX(-Math.PI / 2), physical({color: 0x7a3408, roughness: 0.08, clearcoat: 1}), 0, 0.42, 0));
  return cup;
};

function buildBulb(materials, glass) {
  const bulb = new THREE.Group();
  bulb.add(mesh(lathe([[0, 0], [0.2, 0.02], [0.3, 0.1], [0.3, 0.16], [0.34, 0.2], [0.3, 0.26], [0.34, 0.32], [0.3, 0.38], [0.34, 0.44], [0.31, 0.52], [0, 0.53]], 40), materials.brass));
  bulb.add(new THREE.Mesh(lathe([[0.31, 0.52], [0.34, 0.72], [0.55, 1.02], [0.68, 1.36], [0.66, 1.66], [0.5, 1.92], [0.26, 2.06], [0, 2.1]], 56), glass));
  const wire = [];
  for (let k = 0; k <= 60; k += 1) wire.push(new THREE.Vector3((k / 60 - 0.5) * 0.56, 1.35 + Math.sin(k * 1.3) * 0.06, Math.cos(k * 1.3) * 0.06));
  const filament = buildPipe(wire, 0.018, new THREE.MeshBasicMaterial({color: 0xffc860}), {segments: 120, sides: 6});
  bulb.add(filament);
  for (const side of [-1, 1]) bulb.add(buildPipe([[side * 0.1, 0.5, 0], [side * 0.12, 0.9, 0], [side * 0.28, 1.35, 0]], 0.014, materials.steel, {segments: 12, sides: 6}));
  const shine = buildGlow(0xffb040, 2.4, 0.55);
  shine.position.y = 1.35;
  bulb.add(shine);
  bulb.light = (level) => {
    filament.material.color.setRGB(1, 0.62, 0.26).multiplyScalar(0.6 + level * 2.4);
    shine.material.opacity = 0.16 + level * 0.6;
  };
  return bulb;
}

export function buildMoonTea(renderer, materials, makeTube) {
  const random = buildRandom(19);
  const world = buildWorld(renderer, {top: 0x040a22, mid: 0x124048, low: 0x14161e, cloud: 0x3aa898, cover: 0.32, stars: 1.5, sun: 0xffe8c0, sunDir: [0.8, 0.35, -0.5],
    key: 0xffd8a0, keyPower: 2.7, keyDir: [0.75, 0.42, 0.4], second: 0x30c0c0, secondPower: 2, hemi: 0.4, fog: 0x124048, fogNear: 30, fogFar: 140, env: 0.6}, {reach: 16});
  const {scene} = world;
  const craters = Array.from({length: 90}, () => [(random() - 0.5) * 120, (random() - 0.5) * 120, 0.8 + random() ** 3 * 9]).filter(([x, z, r]) => Math.hypot(x, z) > r + 7);
  const high = (x, z) => {
    let y = lumps(x * 1.1, z * 1.1) * 0.25 * smooth(4, 9, Math.hypot(x, z * 1.6)) + lumps(x * 0.3, z * 0.3) * 1.8 * smooth(14, 30, Math.hypot(x, z)) + lumps(x * 4, z * 4) * 0.025;
    for (const [cx, cz, r] of craters) {
      const d = Math.hypot(x - cx, z - cz) / r;
      if (d < 1.7) y += r * (d < 1 ? (d * d - 1) * 0.22 : 0) + r * 0.09 * Math.exp(-((d - 1) ** 2) * 16);
    }
    return y - 0.05;
  };
  scene.add(buildGround(160, 320, high, (x, z, y, colour) => colour.setHSL(0.6, 0.07, clamp(0.2 + lumps(x * 0.6 + 2, z * 0.6) * 0.08 + y * 0.07, 0.06, 0.4)), standard({vertexColors: true, roughness: 1})));
  // boulders thrown out of the craters, round the party
  const rockShape = new THREE.IcosahedronGeometry(1, 3);
  const rockCorner = rockShape.attributes.position;
  for (let k = 0; k < rockCorner.count; k += 1) {
    const x = rockCorner.getX(k), y = rockCorner.getY(k), z = rockCorner.getZ(k);
    const rough = 1 + 0.28 * Math.sin(x * 3.1 + y * 5.3) * Math.sin(z * 4.7 - x * 2.2) + 0.1 * Math.sin(x * 11 + z * 9);
    rockCorner.setXYZ(k, x * rough, y * rough * 0.66, z * rough);
  }
  rockShape.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(rockShape, standard({color: 0x6a707c, roughness: 0.95, flatShading: true}), 90);
  const stonePlace = new THREE.Object3D();
  for (let k = 0; k < 90; k += 1) {
    const angle = random() * TAU, far = 7.6 + Math.pow(random(), 1.5) * 16;
    const x = Math.cos(angle) * far, z = Math.sin(angle) * far * 0.8;
    stonePlace.position.set(x, high(x, z), z);
    stonePlace.rotation.set(random() * 0.6, random() * 6, random() * 0.6);
    stonePlace.scale.setScalar(0.08 + random() ** 3 * 0.75);
    stonePlace.updateMatrix();
    rocks.setMatrixAt(k, stonePlace.matrix);
  }
  rocks.castShadow = rocks.receiveShadow = true;
  scene.add(rocks);
  // a ringed world low in the sky
  const planetSkin = buildCanvasTexture(512, 256, (pen, width, height, chance) => {
    const tones = ["#e8a060", "#c86848", "#f0d0a0", "#8a4a58", "#d88858"];
    for (let y = 0; y < height; y += 3) {
      pen.fillStyle = tones[Math.floor(chance() * tones.length)];
      pen.fillRect(0, y, width, 3 + chance() * 10);
    }
  });
  const planet = new THREE.Group();
  planet.add(new THREE.Mesh(new THREE.SphereGeometry(13, 64, 48), standard({map: planetSkin, roughness: 0.8, fog: false, emissive: 0x201008})));
  for (const [radius, wide, tone] of [[18, 1.6, 0xf0c890], [21.4, 1.0, 0xc8806a], [23.4, 0.4, 0xe0e0c8]]) {
    planet.add(new THREE.Mesh(new THREE.RingGeometry(radius - wide, radius + wide, 128), new THREE.MeshBasicMaterial({color: tone, transparent: true, opacity: 0.6, side: THREE.DoubleSide, fog: false})).rotateX(Math.PI / 2));
  }
  planet.position.set(-28, 30, -100);
  planet.rotation.set(0.45, 0, 0.35);
  scene.add(planet);

  // the long table with its cloth that falls in folds
  const linen = standard({color: 0xf2e4d0, roughness: 0.85, side: THREE.DoubleSide});
  const table = new THREE.Group();
  table.add(mesh(new RoundedBoxGeometry(9.4, 0.16, 2.9, 3, 0.07), linen, 0, 1.6, 0));
  const skirt = new THREE.CylinderGeometry(1, 1, 1, 240, 6, true);
  const spot = skirt.attributes.position;
  for (let k = 0; k < spot.count; k += 1) {
    const x = spot.getX(k), z = spot.getZ(k), down = 0.5 - spot.getY(k), angle = Math.atan2(z, x);
    const flare = 1 + down * (0.06 + 0.045 * Math.sin(angle * 38));
    const square = 1 / Math.pow(Math.pow(Math.abs(x), 6) + Math.pow(Math.abs(z), 6), 1 / 6);
    spot.setXYZ(k, x * square * 4.68 * flare, 1.62 - down * (0.9 + 0.07 * Math.sin(angle * 19)), z * square * 1.43 * (1 + down * (0.14 + 0.07 * Math.sin(angle * 38))));
  }
  skirt.computeVertexNormals();
  table.add(mesh(skirt, linen));
  table.add(mesh(new THREE.BoxGeometry(9.5, 0.025, 0.8), standard({color: 0x8a2438, roughness: 0.8}), 0, 1.695, 0));
  for (const x of [-4, 4]) for (const z of [-1, 1]) table.add(mesh(lathe([[0, 0], [0.16, 0], [0.09, 0.2], [0.15, 0.8], [0.1, 1.4], [0.18, 1.6]], 20), materials.walnut, x, 0, z));
  scene.add(table);
  const porcelain = physical({map: buildCanvasTexture(1024, 512, paintPorcelain), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05});
  const pot = buildTeapot(porcelain, materials.brass);
  pot.position.set(0, 1.71, 0);
  scene.add(pot);
  const cupList = [-3.3, -1.75, 1.85, 3.2].map((x, k) => {
    const cup = buildCup(porcelain, materials.brass);
    cup.position.set(x, 1.71, k % 2 ? 0.55 : -0.45);
    cup.rotation.y = k * 1.7;
    scene.add(cup);
    return cup;
  });
  const smallPot = buildTeapot(porcelain, materials.brass);
  smallPot.scale.setScalar(0.55);
  smallPot.position.set(-2.5, 1.71, 0.1);
  smallPot.rotation.y = 0.5;
  scene.add(smallPot);
  const cake = new THREE.Group();
  cake.add(mesh(lathe([[0, 0], [0.34, 0], [0.1, 0.1], [0.08, 0.4], [0.62, 0.5], [0.64, 0.54], [0, 0.55]], 40), porcelain));
  cake.add(mesh(lathe([[0, 0.55], [0.46, 0.55], [0.48, 0.72], [0.4, 0.82], [0.22, 0.9], [0, 0.92]], 40), standard({color: 0xe89ab0, roughness: 0.5})));
  cake.add(mesh(new THREE.SphereGeometry(0.11, 20, 14), physical({color: 0xb01428, roughness: 0.15, clearcoat: 1}), 0, 0.98, 0));
  cake.position.set(2.5, 1.71, -0.2);
  scene.add(cake);

  // the guests on their stools: bulbs and tubes in turn, round the far side and the ends
  const glass = buildGlass(0xd8ecff, 0.9);
  const guestList = [[-3.9, -2.2, "bulb"], [-1.5, -2.35, "tube"], [1.35, -2.35, "bulb"], [3.85, -2.2, "tube"], [-5.8, 0.2, "tube"], [5.8, 0.2, "bulb"]].map(([x, z, kind], number) => {
    const stool = new THREE.Group();
    stool.add(mesh(lathe([[0, 1.0], [0.62, 1.0], [0.66, 1.1], [0.55, 1.18], [0, 1.2]], 32), materials.walnut));
    for (let k = 0; k < 3; k += 1) stool.add(buildPipe([[Math.cos(k * 2.1) * 0.35, 1.0, Math.sin(k * 2.1) * 0.35], [Math.cos(k * 2.1) * 0.45, 0.55, Math.sin(k * 2.1) * 0.45], [Math.cos(k * 2.1) * 0.66, 0, Math.sin(k * 2.1) * 0.66]], 0.05, materials.brass, {segments: 14}));
    stool.position.set(x, 0, z);
    const guest = kind === "bulb" ? buildBulb(materials, glass) : makeTube(number % 2);
    guest.position.set(x, 1.19, z);
    if (kind === "tube") guest.scale.setScalar(0.82);
    // two little arms of brass wire, one of them holding the table's edge
    for (const side of [-1, 1]) guest.add(buildPipe([[side * 0.42, 0.5, 0], [side * 0.82, 0.55, 0.25], [side * 0.6, 0.62, 0.85]], 0.035, materials.brass, {segments: 16}));
    scene.add(stool, guest);
    guest.kind = kind;
    guest.seat = [x, z];
    return guest;
  });
  // the garland of little lamps over the table, the equalizer of this place
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial(), 48);
  const glows = buildPoints(48);
  beads.frustumCulled = false;
  scene.add(beads, glows);
  for (const x of [-7.4, 7.4]) scene.add(mesh(lathe([[0, 0], [0.4, 0], [0.12, 0.3], [0.07, 4.6], [0.16, 4.75], [0, 4.9]], 20), materials.brass, x, 0, -2.6));
  const hang = (share, low) => new THREE.Vector3(-7.4 + share * 14.8, 4.75 - Math.sin(share * Math.PI) * low, -2.6 + Math.sin(share * Math.PI) * 0.4);
  scene.add(buildPipe(Array.from({length: 24}, (_, k) => hang(k / 23, 1.2)), 0.018, materials.darkSteel, {segments: 60, sides: 5}));

  const steam = buildPoints(160);
  scene.add(steam);
  // what has been put down on the ground before the table: a great cup with its tube beside it, a pot, a fallen bulb. A tall picture
  // looks past them
  const litter = new THREE.Group();
  const bigCup = buildCup(porcelain, materials.brass);
  bigCup.scale.setScalar(2.1);
  bigCup.position.set(-4.3, 0, 3.3);
  const sitter = makeTube(1);
  sitter.scale.setScalar(0.72);
  sitter.position.set(-5.7, 0, 2.2);
  const groundPot = buildTeapot(porcelain, materials.brass);
  groundPot.scale.setScalar(0.85);
  groundPot.position.set(-2.3, 0, 3.4);
  groundPot.rotation.y = 2.4;
  const fallen = buildBulb(materials, glass);
  fallen.scale.setScalar(0.75);
  fallen.position.set(-3.6, 0.45, 5.0);
  fallen.rotation.set(0, 0.7, 1.5);
  litter.add(bigCup, sitter, groundPot, fallen);
  scene.add(litter);
  const dummy = new THREE.Object3D(), colour = new THREE.Color();

  return {world, scene, high,
    draw(ctx) {
      const {t, age, now, beat, camera, view, song, isTall} = ctx;
      const bands = song.bandsAt(t);
      planet.rotation.y = t * 0.03;
      // nearer the middle for a tall picture, which has its height to fill
      planet.position.set(isTall ? -4 : -28, isTall ? 34 : 30, -100);
      planet.scale.setScalar(isTall ? 0.8 : 1);
      for (let k = 0; k < 48; k += 1) {
        const band = bands[k + Math.floor(k / 3)];
        const place = hang((k + 0.5) / 48, 1.2);
        dummy.position.set(place.x, place.y - 0.1 - band * 0.45, place.z);
        dummy.scale.set(1, 1 + band * 1.2, 1);
        dummy.updateMatrix();
        beads.setMatrixAt(k, dummy.matrix);
        colour.setHSL(k % 2 ? 0.47 : 0.09, 0.95, 0.45).multiplyScalar(0.25 + band * 1.3);
        beads.setColorAt(k, colour);
        glows.set(k, dummy.position.x, dummy.position.y, dummy.position.z, 0.4 + band * 0.7, colour.r * band * 0.25, colour.g * band * 0.25, colour.b * band * 0.25);
      }
      beads.instanceMatrix.needsUpdate = beads.instanceColor.needsUpdate = true;
      glows.finish();
      guestList.forEach((guest, k) => {
        const level = Math.min(1, bands[4 + k * 9] * 1.1);
        const turn = (beat.number + k) % 2 ? 1 : -1;
        guest.lookAt(0, guest.position.y, 0.3);
        guest.rotateZ(Math.sin(beat.share * Math.PI) * 0.1 * turn);
        guest.rotateX(0.12 * beat.hit * (k % 2));
        guest.position.y = 1.19 + Math.sin(Math.min(1, beat.share * 2) * Math.PI) * 0.12 * (0.3 + now.loud) * (turn > 0 ? 1 : 0);
        if (guest.kind === "bulb") guest.light(level * 0.7 + beat.hit * 0.3);
        else guest.fire(t, 0.2 + level * 0.7);
      });
      cupList.forEach((cup, k) => { cup.position.y = 1.71 + beat.hit * ((beat.number + k) % 4 === 0 ? 0.28 : 0); cup.rotation.z = beat.hit * ((beat.number + k) % 4 === 0 ? 0.2 : 0); });
      pot.rotation.z = -beat.hit * 0.07;
      pot.position.y = 1.71 + beat.hit * 0.09;
      for (let k = 0; k < 160; k += 1) {
        const life = (t * 0.45 + k / 160 * 1.0 + (k % 7) * 0.13) % 1;
        const from = k < 80 ? [1.46, 2.9, 0] : [cupList[k % 4].position.x, 2.2, cupList[k % 4].position.z];
        const fade = Math.sin(life * Math.PI) * 0.045;
        steam.set(k, from[0] + Math.sin(life * 6 + k) * 0.18 * life + life * 0.3, from[1] + life * 1.5, from[2] + Math.cos(life * 5 + k * 2) * 0.12 * life, 0.22 + life * 0.5, fade, fade, fade);
      }
      steam.finish();
      let fov = 52;
      if (view % 3 === 0) {
        // a tall picture looks low along the table from nearer its end, past what lies on the ground, up to the planet
        const round = (isTall ? -0.95 : -0.35) + age * (isTall ? 0.05 : 0.085);
        const far = isTall ? 10 : 9.6;
        camera.position.set(Math.sin(round) * far, (isTall ? 3.5 : 4.2) - age * 0.08, Math.cos(round) * far);
        camera.lookAt(isTall ? -1.6 : 0, isTall ? 3.0 : 2.25, -0.6);
      } else if (view % 3 === 1) {                                 // along the table, past the pot
        camera.position.set(-6.6 + age * 0.75, isTall ? 4.4 : 3.15, (isTall ? 4.6 : 3.4) - age * 0.12);
        camera.lookAt(-1.2 + age * 0.55, isTall ? 2.1 : 2.35, -1);
        fov = 54;
      } else {
        camera.position.set(3.2 - age * 0.25, 2.6 + age * 0.1, 6.8 - age * 0.35);
        camera.lookAt(-0.8, 2.9, -3);
        fov = 56;
      }
      world.follow(new THREE.Vector3(0, 1, 0));
      return fov;
    }};
}
