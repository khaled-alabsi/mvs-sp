// Dust: the puffs the kick's wave knocks out of the joints of the street, and the motes that hang in the evening sun.
import * as THREE from "three";

// How fast the wave runs over the street, as the ground itself heaves
const WAVE_SPEED = 34;
const PUFF_SECONDS = 0.5;
const PUFFS = 1400, MOTES = 700;

export function buildDust(random) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext("2d");
  const soft = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  soft.addColorStop(0, "rgba(255,255,255,1)");
  soft.addColorStop(1, "rgba(255,255,255,0)");
  pen.fillStyle = soft;
  pen.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);

  const cloud = (count, size) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 4), 4));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({size, map, transparent: true, depthWrite: false, vertexColors: true}));
    points.frustumCulled = false;
    return points;
  };
  const puffs = cloud(PUFFS, 0.42);
  const motes = cloud(MOTES, 0.09);
  const group = new THREE.Group();
  group.add(puffs, motes);

  // The puffs rise along lines, as joints run
  const seats = Array.from({length: PUFFS}, (_, number) => {
    const along = random() * 70 - 45, across = random() * 26 - 13;
    const line = Math.round((number % 2 ? along : across) / 2.94) * 2.94;
    return {x: number % 2 ? across : line, z: number % 2 ? line : along, high: 0.25 + random() ** 2 * 1.1, drift: random() * 6};
  });
  const specks = Array.from({length: MOTES}, () => ({x: random() * 30 - 15, y: random() * 14, z: random() * 30 - 15, turn: random() * 6}));

  // `age`: seconds since the last beat; `strength`: how hard that beat was, 0..1; `evening`: how much the motes are seen
  group.show = (t, {age, strength, eye, evening}) => {
    const place = puffs.geometry.attributes.position, tint = puffs.geometry.attributes.color;
    seats.forEach((seat, number) => {
      const since = age - Math.hypot(seat.x, seat.z + 10) / WAVE_SPEED;
      const share = since / PUFF_SECONDS;
      const isUp = share > 0 && share < 1;
      place.setXYZ(number, seat.x + Math.sin(seat.drift) * share * 0.3, isUp ? 0.08 + Math.sin(share * Math.PI * 0.5) * seat.high * strength : -20, seat.z + Math.cos(seat.drift) * share * 0.3);
      // Near the lens a puff would be a white blot, so those are not drawn
      const clear = THREE.MathUtils.smoothstep(Math.hypot(seat.x - eye.x, seat.z - eye.z), 6, 12);
      tint.setXYZW(number, 0.42, 0.38, 0.34, isUp ? (1 - share) * 0.34 * clear * Math.min(1, strength * 1.6) : 0);
    });
    place.needsUpdate = tint.needsUpdate = true;

    motes.visible = evening > 0.01;
    if (!motes.visible) return;
    const at = motes.geometry.attributes.position, glint = motes.geometry.attributes.color;
    specks.forEach((speck, number) => {
      // They hang in the world and drift; the box of them goes along with the eye
      const wrap = (value, middle) => middle + ((((value - middle) % 30) + 45) % 30) - 15;
      const x = wrap(speck.x + Math.sin(t * 0.21 + speck.turn) * 1.4, eye.x);
      const z = wrap(speck.z + t * 0.3, eye.z - 12);
      at.setXYZ(number, x, speck.y + Math.sin(t * 0.33 + speck.turn * 2) * 0.6, z);
      // None hangs right before the lens, where it would be a great blot
      const clear = THREE.MathUtils.smoothstep(Math.hypot(x - eye.x, z - eye.z), 3, 6);
      glint.setXYZW(number, 1, 0.78, 0.45, evening * clear * (0.45 + 0.55 * Math.sin(t * 1.7 + speck.turn * 5) ** 2));
    });
    at.needsUpdate = glint.needsUpdate = true;
  };
  return group;
}
