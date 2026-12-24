// The glass dial: printed lines and numbers over a lamp-lit sheet, 64 strips of light that grow by their band, a red pointer that glides
// over them with its echoes, three little lamps, and the maker's name in gold where a maker is named.
import * as THREE from "three";
import {buildCanvasTexture, buildEcho, buildGlass, buildGlow, mesh, TAU} from "./magiceye-common.js";

export const DIAL_WIDE = 12, DIAL_HIGH = 5;

const paintPrint = (pen, width, height) => {
  pen.clearRect(0, 0, width, height);
  pen.strokeStyle = pen.fillStyle = "#1c0d05";
  const line = (x1, y1, x2, y2, thick) => { pen.lineWidth = thick; pen.beginPath(); pen.moveTo(x1, y1); pen.lineTo(x2, y2); pen.stroke(); };
  const rows = [{y: 190, from: 530, step: 7.2, every: 100}, {y: 560, from: 150, step: 1.7, every: 25}];
  for (const row of rows) {
    line(160, row.y, width - 160, row.y, 7);
    for (let k = 0; k <= 150; k += 1) {
      const x = 160 + k * (width - 320) / 150;
      line(x, row.y, x, row.y - (k % 10 === 0 ? 46 : k % 5 === 0 ? 32 : 18), k % 10 === 0 ? 7 : 3.5);
    }
    pen.font = "600 58px Georgia, serif";
    pen.textAlign = "center";
    for (let k = 0; k <= 10; k += 1) pen.fillText(String(Math.round(row.from + k * row.every * (row.from > 200 ? 1.07 : 1))), 160 + k * (width - 320) / 10, row.y - 66);
  }
  line(160, 330, width - 160, 330, 3);
  pen.font = "italic 46px Georgia, serif";
  pen.fillText("metres", width / 2, 390);
  for (let k = 0; k < 11; k += 1) pen.fillText(String([2000, 1500, 1000, 600, 500, 400, 300, 250, 220, 200, 190][k]), 190 + k * (width - 380) / 10, 310);

  // the maker's name, in gold with a dark edge, in an engraved frame
  pen.lineWidth = 5;
  pen.strokeStyle = "#8a5a18";
  pen.beginPath();
  pen.ellipse(width / 2, 735, 330, 85, 0, 0, TAU);
  pen.stroke();
  pen.beginPath();
  pen.ellipse(width / 2, 735, 312, 70, 0, 0, TAU);
  pen.stroke();
  pen.font = "italic 700 112px Georgia, serif";
  const gold = pen.createLinearGradient(0, 690, 0, 780);
  gold.addColorStop(0, "#c8902c");
  gold.addColorStop(0.45, "#7c4a0c");
  gold.addColorStop(1, "#b07818");
  pen.lineWidth = 12;
  pen.strokeStyle = "#241004";
  pen.strokeText("PJ ABSI", width / 2, 772);
  pen.fillStyle = gold;
  pen.fillText("PJ ABSI", width / 2, 772);
};

export function buildDial(materials) {
  const group = new THREE.Group();
  const {brass, walnut, darkSteel, bakelite} = materials;

  // 1. The lit sheet behind: parchment, warmest where a lamp burns
  const sheet = new THREE.ShaderMaterial({
    uniforms: {uLamp: {value: new THREE.Vector3(1, 1, 1)}, uBeat: {value: 0}},
    vertexShader: "varying vec2 vPlace; void main() { vPlace = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uLamp; uniform float uBeat; varying vec2 vPlace;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5453); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 amber = vec3(1.0, 0.5, 0.14), green = vec3(0.16, 0.95, 0.4);
        float left = exp(-length((vPlace - vec2(-3.9, -0.3)) * vec2(0.42, 0.55)) * 1.4) * uLamp.x;
        float middle = exp(-length((vPlace - vec2(0.0, -0.3)) * vec2(0.5, 0.55)) * 1.5) * uLamp.y;
        float right = exp(-length((vPlace - vec2(3.9, -0.3)) * vec2(0.42, 0.55)) * 1.4) * uLamp.z;
        float fibre = 0.86 + 0.2 * grain(vPlace * 9.0) + 0.1 * grain(vPlace * vec2(60.0, 14.0));
        vec3 colour = vec3(0.09, 0.035, 0.012) + amber * (left + right) * 0.6 + mix(amber, green, 0.82) * middle * 0.55;
        gl_FragColor = vec4(colour * fibre * (1.0 + 0.14 * uBeat), 1.0);
      }`,
  });
  group.add(new THREE.Mesh(new THREE.PlaneGeometry(DIAL_WIDE, DIAL_HIGH), sheet)).children.at(-1).position.z = -0.5;

  // 2. The 64 strips of light, the equalizer behind the glass
  const barGeometry = new THREE.BoxGeometry(0.075, 1, 0.075).translate(0, 0.5, 0);
  const bars = new THREE.InstancedMesh(barGeometry, new THREE.MeshBasicMaterial({color: 0xffffff}), 64);
  const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.062, 10, 8), new THREE.MeshBasicMaterial({color: 0xffffff}), 64);
  bars.frustumCulled = tips.frustumCulled = false;
  group.add(bars, tips);

  // 3. The print on the glass, the glass itself
  const print = buildCanvasTexture(2304, 960, paintPrint);
  const printed = new THREE.Mesh(new THREE.PlaneGeometry(DIAL_WIDE, DIAL_HIGH), new THREE.MeshBasicMaterial({map: print, transparent: true, depthWrite: false}));
  printed.renderOrder = 2;
  group.add(printed);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(DIAL_WIDE, DIAL_HIGH, 48, 20), buildGlass(0x8a7050, 0.35));
  const spot = pane.geometry.attributes.position;
  for (let k = 0; k < spot.count; k += 1) spot.setZ(k, 0.03 + 0.14 * (1 - (spot.getX(k) / 6) ** 2) * (1 - (spot.getY(k) / 2.5) ** 2));
  pane.geometry.computeVertexNormals();
  pane.renderOrder = 3;
  group.add(pane);

  // 4. The frame of brass, the walnut round it, the screws
  const rail = (wide, high, deep, radius, material, x, y, z) => {
    const shape = new THREE.Shape();
    const w = wide / 2 - radius, h = high / 2 - radius;
    shape.absarc(w, h, radius, 0, Math.PI / 2);
    shape.absarc(-w, h, radius, Math.PI / 2, Math.PI);
    shape.absarc(-w, -h, radius, Math.PI, Math.PI * 1.5);
    shape.absarc(w, -h, radius, Math.PI * 1.5, TAU);
    const made = mesh(new THREE.ExtrudeGeometry(shape, {depth: deep, bevelEnabled: true, bevelSize: radius * 0.6, bevelThickness: radius * 0.6, bevelSegments: 4, curveSegments: 10}), material, x, y, z);
    group.add(made);
    return made;
  };
  for (const side of [-1, 1]) {
    rail(DIAL_WIDE + 0.5, 0.26, 0.3, 0.09, brass, 0, side * (DIAL_HIGH / 2 + 0.12), -0.12);
    rail(0.26, DIAL_HIGH + 0.3, 0.3, 0.09, brass, side * (DIAL_WIDE / 2 + 0.12), 0, -0.12);
    rail(DIAL_WIDE + 4.6, 1.9, 0.5, 0.3, walnut, 0, side * (DIAL_HIGH / 2 + 1.25), -0.65);
    rail(1.9, DIAL_HIGH + 0.5, 0.5, 0.3, walnut, side * (DIAL_WIDE / 2 + 1.25), 0, -0.65);
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) group.add(mesh(new THREE.SphereGeometry(0.11, 16, 10, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), darkSteel, x * 6.12, y * 2.62, 0.3));
  for (const x of [-4.4, 4.4]) {                                      // the two knobs below, fluted
    const knob = new THREE.Group();
    const body = new THREE.CylinderGeometry(0.62, 0.7, 0.5, 96, 1).rotateX(Math.PI / 2);
    const corner = body.attributes.position;
    for (let k = 0; k < corner.count; k += 1) {
      const px = corner.getX(k), py = corner.getY(k), cut = 1 - 0.05 * Math.abs(Math.sin(Math.atan2(py, px) * 18));
      corner.setXY(k, px * cut, py * cut);
    }
    body.computeVertexNormals();
    knob.add(mesh(body, bakelite), mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.08, 48).rotateX(Math.PI / 2), brass, 0, 0, 0.28));
    knob.position.set(x, -3.75, 0.1);
    group.add(knob);
    (group.knobList ??= []).push(knob);
  }

  // the front goes on above and below: the loudspeaker's cloth behind rings and bars of brass
  for (const side of [-1, 1]) {
    group.add(mesh(new THREE.PlaneGeometry(17, 7), materials.cloth, 0, side * 7.9, -0.55));
    for (const [radius, thick] of [[2.7, 0.2], [1.9, 0.07], [1.1, 0.07]]) group.add(mesh(new THREE.TorusGeometry(radius, thick, 14, 96), brass, 0, side * 7.6, -0.4));
    for (let k = -6; k <= 6; k += 1) group.add(mesh(new THREE.CapsuleGeometry(0.07, 6, 6, 12), brass, k * 1.25, side * 7.9, -0.5));
    rail(17, 0.24, 0.2, 0.08, brass, 0, side * 4.75, -0.35);
  }

  // 5. The pointer, red, on its brass runner, and its echoes
  const needle = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({color: 0xe02a18, emissive: 0x9a1408, roughness: 0.35, metalness: 0.3});
  needle.add(mesh(new THREE.CylinderGeometry(0.018, 0.035, 4.7, 10), red));
  needle.add(mesh(new THREE.ConeGeometry(0.09, 0.3, 12), red, 0, 2.44, 0));
  needle.add(mesh(new THREE.BoxGeometry(0.34, 0.2, 0.14), brass, 0, -2.36, 0));
  needle.add(mesh(new THREE.TorusGeometry(0.09, 0.028, 10, 24), brass, 0, -2.52, 0));
  let pointerAt = () => 0;
  const echo = buildEcho(needle, (object, t) => object.position.set(pointerAt(t), 0, 0.24), {gap: 0.13, strength: 0.8});
  group.add(echo);

  // 6. The three lamps under the scale; the green one in the middle
  const lampList = [-3.9, 0, 3.9].map((x, number) => {
    const colour = number === 1 ? 0x52ff7a : 0xffa030;
    const lamp = new THREE.Group();
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshBasicMaterial({color: colour}));
    const glow = buildGlow(colour, 1.2, 0.8);
    lamp.add(bulb, glow, mesh(new THREE.TorusGeometry(0.2, 0.05, 10, 32), brass));
    lamp.position.set(x, -1.95, 0.2);
    lamp.bulb = bulb;
    lamp.glow = glow;
    lamp.colour = new THREE.Color(colour);
    group.add(lamp);
    return lamp;
  });
  const snail = null;

  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  // `lamps`: how bright each of the three burns; `pointer(t)`: where the pointer stands, -5.6 to 5.6
  group.show = (t, song, now, beat, lamps, pointer) => {
    pointerAt = pointer;
    echo.pose(t);
    const bands = song.bandsAt(t);
    const needleX = pointer(t);
    for (let k = 0; k < 64; k += 1) {
      const x = -5.6 + k * 11.2 / 63;
      const band = bands[k];
      const near = Math.exp(-((x - needleX) ** 2) * 2.2);
      const height = 0.08 + Math.pow(band, 1.4) * 2.5 + near * 0.18;
      const lampShare = x < -1.9 ? lamps[0] : x > 1.9 ? lamps[2] : lamps[1];
      dummy.position.set(x, -1.55, -0.3);
      dummy.scale.set(1, height, 1);
      dummy.updateMatrix();
      bars.setMatrixAt(k, dummy.matrix);
      const green = Math.max(0, 1 - Math.abs(x) / 2.2);
      colour.setRGB(1.0 - green * 0.85, 0.2 + green * 0.68, 0.015 + green * 0.16).multiplyScalar((0.3 + band * 0.8 + near * 0.5) * (0.25 + 0.75 * lampShare));
      bars.setColorAt(k, colour);
      dummy.position.y = -1.55 + height;
      dummy.scale.setScalar(0.8 + band * 0.8);
      dummy.updateMatrix();
      tips.setMatrixAt(k, dummy.matrix);
      tips.setColorAt(k, colour.multiplyScalar(1.5));
    }
    for (const set of [bars, tips]) { set.instanceMatrix.needsUpdate = true; set.instanceColor.needsUpdate = true; }
    sheet.uniforms.uLamp.value.set(...lamps);
    sheet.uniforms.uBeat.value = beat.hit;
    lampList.forEach((lamp, number) => {
      const power = lamps[number] * (0.75 + 0.45 * beat.hit);
      lamp.bulb.material.color.copy(lamp.colour).multiplyScalar(0.08 + power * 1.3);
      lamp.glow.material.opacity = power * 0.75;
    });
    for (const knob of group.knobList) knob.rotation.z = pointer(t) * (knob.position.x > 0 ? 0.7 : -0.25);
  };
  group.snail = snail;
  return group;
}
