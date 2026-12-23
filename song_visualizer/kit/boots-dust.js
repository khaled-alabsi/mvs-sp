// Soft things in the air, drawn as flat pictures that turn to the eye: dust thrown up by a step, low clouds, and the light a
// step lays on the floor. Every place of them is worked out from the second asked, so any second can be drawn alone.
import * as THREE from "three";

const hash = (number) => { const value = Math.sin(number * 57.31 + 1.7) * 19341.117; return value - Math.floor(value); };

// a soft round spot, broken up a little so it reads as dust and not as a ball
export const buildPuffMap = (broken = 1) => {
  const picture = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const pen = picture.getContext("2d");
  for (let n = 0; n < 40; n += 1) {
    const turn = hash(n) * 6.283, far = hash(n + 0.3) * 34 * broken, x = 64 + Math.cos(turn) * far, y = 64 + Math.sin(turn) * far;
    const r = 14 + hash(n + 0.6) * 18;
    const fade = pen.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, "rgba(255,255,255,0.2)");
    fade.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(picture);
};

// `count` pictures of one material; `set(n, x, y, z, size, turn)` places one facing the eye, size 0 hides it
export const buildCards = (map, colour, count, {opacity = 1, glow = false} = {}) => {
  const material = new THREE.MeshBasicMaterial({map, color: colour, transparent: true, opacity, depthWrite: false, fog: true, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending});
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, count);
  mesh.frustumCulled = false;
  const one = new THREE.Object3D(), roll = new THREE.Quaternion(), forward = new THREE.Vector3(0, 0, 1);
  const set = (n, x, y, z, size, eye, turn = 0) => {
    one.position.set(x, y, z);
    one.quaternion.copy(eye.quaternion).multiply(roll.setFromAxisAngle(forward, turn));
    one.scale.setScalar(size);
    one.updateMatrix();
    mesh.setMatrixAt(n, one.matrix);
  };
  const done = () => { mesh.instanceMatrix.needsUpdate = true; };
  return {mesh, material, set, done};
};

// dust thrown out by a landing at `hit` {at, x, z, size}: the cards from `first` on, `many` of them, live two seconds
export const burstDust = (cards, first, many, hit, t, eye, seed) => {
  const age = hit ? t - hit.at : -1;
  for (let n = 0; n < many; n += 1) {
    if (age < 0 || age > 2) { cards.set(first + n, 0, -50, 0, 0, eye); continue; }
    const turn = hash(seed + n) * 6.283, speed = 1.6 + hash(seed + n + 0.2) * 3.2;
    const out = hit.size * (1.8 + speed * (1 - Math.exp(-age * 2.4)) * 1.1);
    const high = hit.size * (0.3 + hash(seed + n + 0.4) * 1.1 * (1 - Math.exp(-age * 1.8)));
    const big = hit.size * (1.1 + age * 1.6) * (0.6 + hash(seed + n + 0.6)) * Math.min(1, age * 9) * (1 - (age / 2) ** 2);
    cards.set(first + n, hit.x + Math.cos(turn) * out, high, hit.z + Math.sin(turn) * out * 1.3, big, eye, turn + age * 0.4);
  }
};
