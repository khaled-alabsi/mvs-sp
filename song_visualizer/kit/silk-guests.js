// The guests, one a view at most: a moth with dusty wings, a paper aeroplane, a slow train of lights far away, a cup that steams.
import * as THREE from "three";
import {NOISE} from "./silk-light.js";
import {buildBent, buildSolid, buildTurned} from "./silk-things.js";

const paintWing = (random, isFront) => {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 512});
  const pen = canvas.getContext("2d");
  const outline = isFront ? [[20, 300], [120, 120], [320, 40], [496, 70], [470, 190], [350, 290], [180, 340]] : [[20, 200], [200, 210], [360, 260], [390, 370], [290, 470], [150, 440], [60, 320]];
  pen.beginPath();
  pen.moveTo(...outline[0]);
  for (let number = 1; number <= outline.length; number += 1) {
    const [x, y] = outline[number % outline.length];
    const [px, py] = outline[number - 1];
    pen.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
  }
  pen.closePath();
  pen.clip();
  const ground = pen.createRadialGradient(30, 270, 20, 60, 270, 460);
  ground.addColorStop(0, "#5a3a26");
  ground.addColorStop(0.45, "#b08a60");
  ground.addColorStop(0.75, "#d8bc8c");
  ground.addColorStop(1, "#7a5236");
  pen.fillStyle = ground;
  pen.fillRect(0, 0, 512, 512);
  pen.strokeStyle = "rgba(60,32,20,0.45)";
  for (let number = 0; number < 11; number += 1) {
    pen.lineWidth = 2.5;
    pen.beginPath();
    pen.moveTo(20, isFront ? 300 : 210);
    pen.quadraticCurveTo(200, 150 + number * 25, 510, number * 52);
    pen.stroke();
  }
  for (const [radius, tint] of [[34, "#3a1c10"], [24, "#e8c070"], [13, "#2a2240"], [4, "#f4e8d0"]]) {
    pen.fillStyle = tint;
    pen.beginPath();
    pen.arc(isFront ? 320 : 250, isFront ? 140 : 350, radius, 0, Math.PI * 2);
    pen.fill();
  }
  for (let number = 0; number < 9000; number += 1) {
    pen.fillStyle = random() < 0.5 ? "rgba(255,240,210,0.35)" : "rgba(50,26,14,0.3)";
    pen.fillRect(random() * 512, random() * 512, 2, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

function buildMoth(light, random) {
  const moth = new THREE.Group();
  const fur = buildSolid(light, {colour: 0x8a6a4a, gloss: 0.1, mirror: 0.03, grain: 2, scale: 14, glow: 0x140a04});
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), fur);
  body.scale.set(0.8, 0.8, 2.6);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), fur);
  head.position.z = -0.55;
  moth.add(body, head);
  for (const side of [-1, 1]) moth.add(buildBent(fur, [[side * 0.07, 0.08, -0.65], [side * 0.3, 0.32, -0.95], [side * 0.55, 0.36, -1.15]], 0.018, {along: 16, around: 5}));
  const textures = [paintWing(random, true), paintWing(random, false)];
  const wingList = [-1, 1].map((side) => {
    const wing = new THREE.Group();
    textures.forEach((map, number) => {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2).translate(0.82, 0, 0),
                                   new THREE.MeshBasicMaterial({map, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: 0xc8b8a8}));
      sheet.position.set(0, -number * 0.02, number * 0.38 - 0.2);
      sheet.scale.x = number ? 0.82 : 1;
      wing.add(sheet);
    });
    wing.scale.x = side;
    moth.add(wing);
    return {wing, side};
  });
  moth.flap = (now) => { for (const {wing, side} of wingList) wing.rotation.z = side * (0.25 + 0.75 * Math.sin(now * 17)); };
  return moth;
}

function buildPlane(light) {
  const paper = buildSolid(light, {colour: 0xe8d8c0, gloss: 0.15, mirror: 0.05, glow: 0x241810, side: THREE.DoubleSide, grain: 2, scale: 3});
  const geometry = new THREE.BufferGeometry();
  const nose = [0, 0, -1.6], tail = [0, 0.02, 1], keel = [0, -0.5, 1];
  const spots = [nose, [-1.15, 0.22, 1], [-0.12, 0.02, 1], nose, [0.12, 0.02, 1], [1.15, 0.22, 1], nose, [-0.12, 0.02, 1], keel, nose, keel, [0.12, 0.02, 1], nose, tail, keel];
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots.flat(), 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, paper);
}

// A train at night, very far: a row of warm windows and one lamp ahead
function buildTrain() {
  const train = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(90, 2.6);
  train.add(new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vAt; ${NOISE}
      void main() {
        float car = floor((vAt.x + 45.0) / 11.0), in_ = fract((vAt.x + 45.0) / 11.0);
        float window_ = smoothstep(0.1, 0.25, abs(fract(vAt.x * 0.62) - 0.5)) * smoothstep(0.55, 0.3, abs(vAt.y)) * step(0.05, in_) * step(in_, 0.95);
        vec3 colour = vec3(1.5, 0.85, 0.35) * (1.0 - window_) * 0.0 + vec3(1.5, 0.85, 0.35) * window_ * (0.5 + 0.7 * chance(vec2(floor(vAt.x * 0.62), car)));
        colour += vec3(2.0, 1.6, 1.1) * exp(-length(vAt - vec2(44.0, -0.4)) * 1.6);
        gl_FragColor = vec4(colour * smoothstep(-45.0, -20.0, vAt.x), 1.0);
      }`,
  })));
  return train;
}

function buildCup(light) {
  const cup = new THREE.Group();
  const china = buildSolid(light, {colour: 0xd8c4a8, gloss: 1, sharp: 80, mirror: 0.35, side: THREE.DoubleSide});
  const gold = buildSolid(light, {colour: 0xc8902c, gloss: 1, mirror: 0.7});
  cup.add(buildTurned(china, [[0.01, 0.08], [0.55, 0.08], [0.62, 0], [0.8, 0.05], [1, 0.4], [1.12, 1], [1.18, 1.5], [1.12, 1.52], [1.05, 1.05], [0.9, 0.5], [0.01, 0.3]]),
          buildTurned(china, [[0.01, -0.12], [1.3, -0.12], [1.9, 0.08], [1.86, 0.14], [1.2, 0], [0.01, 0]]),
          buildBent(china, [[1.08, 1.2, 0], [1.6, 1.25, 0], [1.7, 0.8, 0], [1.35, 0.45, 0], [0.95, 0.45, 0]], 0.11, {along: 32, around: 10}));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.035, 8, 64), gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.52;
  const tea = new THREE.Mesh(new THREE.CircleGeometry(1.08, 48).rotateX(-Math.PI / 2), buildSolid(light, {colour: 0x3a1404, gloss: 0.8, sharp: 100, mirror: 0.3}));
  tea.position.y = 1.3;
  cup.add(rim, tea);
  const uniforms = {now: {value: 0}};
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6, 1, 1).translate(0, 4.4, 0), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vAt; void main() { vAt = vec2(position.x / 1.3, (position.y - 1.4) / 6.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float now; varying vec2 vAt; ${NOISE}
      void main() {
        float sway = sin(vAt.y * 7.0 - now * 1.4) * 0.28 * vAt.y + (cloud(vec2(vAt.y * 3.0 - now * 0.5, 2.0)) - 0.5) * vAt.y;
        float thread = 0.0;
        for (int i = 0; i < 2; i++) thread += exp(-abs(vAt.x - sway - (float(i) - 0.5) * 0.3 * sin(vAt.y * 4.0 - now)) * 9.0);
        float fade_ = smoothstep(0.0, 0.15, vAt.y) * smoothstep(1.0, 0.35, vAt.y) * cloud(vec2(vAt.x * 3.0, vAt.y * 5.0 - now * 0.9));
        gl_FragColor = vec4(vec3(0.75, 0.62, 0.55) * thread * fade_ * 0.3, 1.0);
      }`,
  }));
  cup.add(steam);
  cup.steam = (now) => { uniforms.now.value = now; };
  return cup;
}

export function buildGuests(light, random) {
  const group = new THREE.Group();
  const guests = {moth: buildMoth(light, random), plane: buildPlane(light), train: buildTrain(), cup: buildCup(light)};
  group.add(...Object.values(guests));
  const ahead = new THREE.Vector3();
  // `name`: who is here, `since`: seconds since the view began, `floor`: where a cup can stand
  group.show = (name, now, since, floor, tall) => {
    for (const [own, guest] of Object.entries(guests)) guest.visible = own === name;
    const narrow = tall ? 0.42 : 1;
    if (name === "moth") {
      const spot = (t) => new THREE.Vector3((Math.sin(t * 0.5) * 9 + 3) * narrow, 4.5 + Math.sin(t * 1.3) * 1.2 + (tall ? 5 : 0), 3 + Math.cos(t * 0.5) * 3);
      guests.moth.position.copy(spot(since));
      guests.moth.lookAt(ahead.copy(spot(since)).multiplyScalar(2).sub(spot(since + 0.1)));
      guests.moth.rotateX(0.5);
      guests.moth.scale.setScalar(0.85);
      guests.moth.flap(now);
    } else if (name === "plane") {
      const spot = (t) => new THREE.Vector3((-17 + t * 3.4) * narrow, 5.5 + Math.sin(t * 0.8) * 1.6 + (tall ? 5 : 0), 2 - Math.sin(t * 0.5) * 4);
      guests.plane.position.copy(spot(since));
      guests.plane.lookAt(ahead.copy(spot(since)).multiplyScalar(2).sub(spot(since + 0.15)));
      guests.plane.rotateZ(Math.sin(since * 1.1) * 0.35);
      guests.plane.rotateX(-0.25);
    } else if (name === "train") {
      guests.train.position.set((-70 + since * 5) * narrow, floor + 3.5, -120);
    } else if (name === "cup") {
      guests.cup.position.set(tall ? 3 : 8, floor, tall ? 6 : 4);
      guests.cup.scale.setScalar(1.1);
      guests.cup.rotation.y = 0.5;
      guests.cup.steam(now);
    }
  };

  return group;
}
