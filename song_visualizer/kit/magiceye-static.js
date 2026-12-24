// Between two stations: noise, and noise is a place. A storm of light points in which the things of the stations nearly come together and
// go again, a long glass scale that runs into the distance, and the red pointer that glides along it, turns back, and carries a snail.
import * as THREE from "three";
import {buildCanvasTexture, buildEcho, buildPoints, mesh, TAU} from "./magiceye-common.js";
import {buildTeapot} from "./magiceye-meadow.js";
import {buildWorld} from "./magiceye-world.js";
import {buildRandom, clamp} from "./song.js";

const MOST = 26000;

// So many points from the corners of a thing's parts, in its own measure
function sampleShape(object, count, random) {
  const pointList = [];
  object.updateMatrixWorld(true);
  object.traverse((part) => {
    if (!part.isMesh || part.isInstancedMesh) return;
    const spot = part.geometry.attributes.position;
    for (let k = 0; k < spot.count; k += 1) pointList.push(new THREE.Vector3().fromBufferAttribute(spot, k).applyMatrix4(part.matrixWorld));
  });
  return Array.from({length: count}, () => pointList[Math.floor(random() * pointList.length)]);
}

export function buildStatic(renderer, materials, {makeChair, makeFish, makeSnail}) {
  const random = buildRandom(83);
  const world = buildWorld(renderer, {top: 0x07061c, mid: 0x2c2048, low: 0x1c0a06, cloud: 0x6a5a88, cover: 0.62, sun: 0xff7030, sunDir: [0.3, 0.05, -1],
    key: 0xffb870, keyPower: 3, keyDir: [-0.5, 0.6, 0.6], second: 0x50ff90, secondPower: 1.6, hemi: 0.8, fog: 0x241a38, fogNear: 14, fogFar: 70, env: 0.9}, {reach: 10});
  const {scene} = world;

  // the things that nearly appear, each made of points
  const porcelain = new THREE.MeshStandardMaterial();
  const chair = makeChair();
  chair.scale.setScalar(1.7);
  const fish = makeFish(0);
  fish.scale.setScalar(2.6);
  const pot = buildTeapot(porcelain, porcelain);
  pot.scale.setScalar(2);
  const snail = makeSnail(1, 1);
  snail.scale.setScalar(1.5);
  const shapeList = [chair, fish, pot, snail].map((thing) => sampleShape(thing, 3200, random));
  const places = [[-4.2, 0.4, -5], [4.6, 2.6, -7], [-3.6, 2.0, -9], [4.0, 0.3, -5.5]];
  const snow = buildPoints(MOST);
  const flakeList = Array.from({length: MOST}, () => [(random() - 0.5) * 34, (random() - 0.5) * 20, -30 + random() * 38, random() * 10, 0.3 + random()]);
  scene.add(snow);

  // the long scale that runs ahead: brass rails and numbered marks of glass
  const label = (text) => buildCanvasTexture(256, 128, (pen, width, height) => {
    pen.clearRect(0, 0, width, height);
    pen.font = "600 72px Georgia, serif";
    pen.textAlign = "center";
    pen.fillStyle = "#ffe0a8";
    pen.fillText(text, width / 2, 88);
  });
  const labels = ["530", "600", "700", "850", "1000", "1200", "1400", "1600"].map((text) => new THREE.MeshBasicMaterial({map: label(text), transparent: true, depthWrite: false}));
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 1, 0.04), new THREE.MeshBasicMaterial({color: 0xffb860}), 180);
  marks.frustumCulled = false;
  scene.add(marks);
  for (const y of [-2.2, -1.2]) {
    const rail = mesh(new THREE.CylinderGeometry(0.06, 0.06, 90, 16).rotateZ(Math.PI / 2), materials.brass, 0, y, 0);
    scene.add(rail);
  }
  const signList = Array.from({length: 24}, (_, k) => {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), labels[k % 8]);
    sign.position.set(-24 + k * 2.1, -2.75, 0.05);
    scene.add(sign);
    return sign;
  });

  const needle = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({color: 0xe02a18, emissive: 0xb01c08, roughness: 0.3, metalness: 0.35});
  needle.add(mesh(new THREE.CylinderGeometry(0.045, 0.075, 6.6, 14), red));
  needle.add(mesh(new THREE.ConeGeometry(0.2, 0.6, 18), red, 0, 3.55, 0));
  needle.add(mesh(new THREE.BoxGeometry(0.8, 0.5, 0.36), materials.brass, 0, -1.7, 0));
  needle.add(mesh(new THREE.TorusGeometry(0.34, 0.09, 14, 40), materials.brass, 0, -0.4, 0));
  let pointerAt = () => 0;
  const echo = buildEcho(needle, (object, t) => object.position.set(pointerAt(t), 0.2, 0), {gap: 0.14, strength: 0.8});
  scene.add(echo);
  const rider = makeSnail(3, 0);
  rider.scale.setScalar(0.66);
  scene.add(rider);
  const lamp = new THREE.PointLight(0xff6030, 14, 12, 1.5);
  scene.add(lamp);
  const dummy = new THREE.Object3D();

  return {world, scene,
    // `from`: when this noise began; `long`: how long it lasts
    draw(ctx) {
      const {t, age, now, beat, camera, isTall, from = t, long = 4, variant = 0} = ctx;
      // the pointer glides, passes, turns back
      pointerAt = (time) => {
        const share = clamp((time - from) / long, -0.2, 1.2);
        return Math.sin(share * Math.PI * 1.75) * 4.2 - 1.5 + share * 2;
      };
      echo.pose(t);
      const x = pointerAt(t);
      const way = Math.sign(pointerAt(t + 0.1) - x) || 1;
      rider.position.set(x + 0.02, -1.45, 0.3);
      rider.rotation.y = way > 0 ? -0.35 : Math.PI + 0.35;
      rider.play(t, now.mid, beat.hit);
      lamp.position.set(x, 1, 1.2);
      for (let k = 0; k < 180; k += 1) {
        const px = -27 + k * 0.3, band = now.bands[Math.floor((k % 90) / 90 * 64)];
        const near = Math.exp(-((px - x) ** 2) * 0.9);
        dummy.position.set(px, -1.7, 0);
        dummy.scale.set(1, (k % 5 ? 0.3 : 0.7) + near * 1.6 + band * 0.5, 1);
        dummy.updateMatrix();
        marks.setMatrixAt(k, dummy.matrix);
      }
      marks.instanceMatrix.needsUpdate = true;
      // the snow: a slow storm that whirls faster with the loudness; some of it gathers into a form and lets go again
      let spare = 0;
      const which = Math.floor(t / 1.7) % shapeList.length;
      const share = (t / 1.7) % 1;
      const form = Math.pow(Math.sin(share * Math.PI), 1.4) * 0.97;
      const shape = shapeList[which], [sx, sy, sz] = places[which];
      const turn = Math.sin(t * 0.8) * 0.5 + 0.4;
      const cos = Math.cos(turn), sin = Math.sin(turn);
      for (let k = 0; k < MOST; k += 1) {
        const [fx, fy, fz, phase, speed] = flakeList[k];
        let px = ((fx + t * speed * (1.5 + now.loud * 4) + 17) % 34) - 17;
        let py = fy + Math.sin(t * speed * 2 + phase) * 0.8 + Math.sin(px * 0.3 + t * 2) * 0.7;
        let pz = fz + Math.cos(t * speed + phase * 2) * 0.6;
        let size = 0.02 + 0.045 * (phase % 1);
        const flicker = 0.25 + 0.5 * Math.abs(Math.sin(t * 13 * speed + phase * 7)) + beat.hit * 0.3;
        let r = flicker * 0.9, g = flicker * 0.75, b = flicker * 0.7;
        if (k < shape.length) {
          const point = shape[k];
          const gather = clamp(form * 1.25 - (phase % 1) * 0.25);
          px += (sx + point.x * cos + point.z * sin + Math.sin(t * 9 + k) * 0.03 - px) * gather;
          py += (sy + point.y - py) * gather;
          pz += (sz - point.x * sin + point.z * cos - pz) * gather;
          r = r * (1 - gather) + 0.35 * gather;
          g = g * (1 - gather) + 0.95 * gather;
          b = b * (1 - gather) + 0.55 * gather;
          size = size * (1 - gather) + 0.045 * gather;
        }
        snow.set(spare++, px, py, pz, size, r * 0.9, g * 0.9, b * 0.95);
      }
      snow.finish(spare);
      let fov = 52;
      if (variant % 3 === 0) {                                      // beside it
        const far = isTall ? 12 : 8.4;
        const round = Math.sin(age * 0.35) * 0.35 - 0.25;
        camera.position.set(Math.sin(round) * far + x * 0.35, 0.6 + Math.sin(age * 0.5) * 0.6, Math.cos(round) * far);
        camera.lookAt(x * 0.55, 0.1, -1);
      } else if (variant % 3 === 1) {                               // along the scale, close behind the pointer's runner
        camera.position.set(x - 4.6 + age * 0.25, 0.1 + age * 0.08, isTall ? 4.4 : 3.3);
        camera.lookAt(x + 1.8, -0.4, -1.4);
        fov = 60;
      } else {                                                      // from below, the pointer high over the eye
        camera.position.set(x * 0.6 + 2.6 - age * 0.3, -3.1 + age * 0.12, isTall ? 8 : 5.4);
        camera.lookAt(x * 0.9, 0.5, -1);
        fov = 56;
      }
      world.follow(new THREE.Vector3(x, 0, 0));
      return fov;
    }};
}
