// The middle of `emptyarena`: a lifter's platform under one lamp, a loaded bar that lifts itself, bends, falls and slams, the chalk it throws up, and the beam above.
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

const {PI, cos, floor, random: never, sin, sqrt} = Math;

// A picture painted on a canvas and laid on a surface
function paint(width, height, draw) {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function paintBoards(random, isRough) {
  return paint(1024, 1024, (pen, w, h) => {
    const boards = 9;
    for (let n = 0; n < boards; n += 1) {
      const x = (n * w) / boards, tone = 0.75 + random() * 0.4;
      pen.fillStyle = isRough ? `rgb(0,${floor(110 + random() * 40)},0)` : `rgb(${floor(150 * tone)},${floor(96 * tone)},${floor(52 * tone)})`;
      pen.fillRect(x, 0, w / boards, h);
      for (let k = 0; k < 90; k += 1) {
        pen.strokeStyle = isRough ? `rgba(0,${floor(150 + random() * 60)},0,0.25)` : `rgba(${floor(60 + random() * 40)},${floor(32 + random() * 20)},14,${0.05 + random() * 0.16})`;
        pen.lineWidth = 0.6 + random() * 1.6;
        const at = x + random() * (w / boards), sway = random() * 8;
        pen.beginPath();
        pen.moveTo(at, 0);
        pen.bezierCurveTo(at + sway, h * 0.3, at - sway, h * 0.7, at + sway * 0.4, h);
        pen.stroke();
      }
      pen.fillStyle = isRough ? "rgb(0,230,0)" : "rgba(20,10,5,0.9)";
      pen.fillRect(x, 0, 2.5, h);
    }
    // chalk trodden into the wood, scratches of iron
    for (let k = 0; k < 260; k += 1) {
      const x = w * (0.5 + (random() - 0.5) * 0.7), y = h * (0.5 + (random() - 0.5) * 0.5), r = 6 + random() * 50, haze = pen.createRadialGradient(x, y, 0, x, y, r);
      haze.addColorStop(0, isRough ? "rgba(0,235,0,0.12)" : `rgba(232,226,214,${random() * 0.16})`);
      haze.addColorStop(1, "rgba(0,0,0,0)");
      pen.fillStyle = haze;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
}

function paintRubber(random) {
  return paint(512, 512, (pen, w, h) => {
    pen.fillStyle = "#17171a";
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 9000; k += 1) { const tone = random(); pen.fillStyle = tone > 0.97 ? "rgba(120,130,150,0.5)" : `rgba(${floor(tone * 60)},${floor(tone * 60)},${floor(tone * 66)},0.5)`; pen.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 3); }
  });
}

// The name, cast into the iron of the plates
function paintPlate() {
  return paint(1024, 1024, (pen, w) => {
    pen.fillStyle = "#808080";
    pen.fillRect(0, 0, w, w);
    pen.translate(w / 2, w / 2);
    pen.strokeStyle = "#ececec";
    pen.lineWidth = 16;
    for (const r of [488, 300, 122]) { pen.beginPath(); pen.arc(0, 0, r, 0, 2 * PI); pen.stroke(); }
    pen.fillStyle = "#f4f4f4";
    pen.font = "800 118px Arial, sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    for (const [text, from] of [["PJ ABSI", 0], ["PJ ABSI", PI]]) [...text].forEach((letter, n) => { pen.save(); pen.rotate(from + (n - 3) * 0.29); pen.fillText(letter, 0, -396); pen.restore(); });
  });
}

function buildSurroundings(renderer) {
  const scene = new THREE.Scene(), add = (x, y, z, w, h, colour, power) => { const one = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide})); one.position.set(x, y, z); one.lookAt(0, 0, 0); scene.add(one); };
  scene.background = new THREE.Color(0x06070b);
  add(0, 9, 0, 3, 3, 0xffe2bd, 30);
  add(-9, 3, 4, 3, 7, 0x5f86ff, 3.2);
  add(9, 3, -4, 3, 7, 0xff5a24, 3.2);
  add(0, 2, 10, 14, 1.2, 0xffb070, 1.6);
  const maker = new THREE.PMREMGenerator(renderer), map = maker.fromScene(scene, 0.03).texture;
  maker.dispose();
  return map;
}

const BAR = {long: 2.2, thin: 0.0145}, PLATE = 0.225;

export function buildPlatform(renderer, random, slamList) {
  const group = new THREE.Group(), surround = buildSurroundings(renderer);
  const iron = (options) => new THREE.MeshPhysicalMaterial({envMap: surround, envMapIntensity: 0.9, metalness: 1, roughness: 0.32, ...options});

  // 1. The floor and the platform
  const floorMap = paintRubber(random);
  floorMap.repeat.set(26, 26);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(15.4, 96), new THREE.MeshPhysicalMaterial({color: 0x9a9aa0, map: floorMap, roughness: 0.9, metalness: 0, envMap: surround, envMapIntensity: 0.05, specularIntensity: 0.25}));
  ground.rotation.x = -PI / 2;
  ground.receiveShadow = true;
  const boards = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.12, 2.6, 3, 0.015), new THREE.MeshPhysicalMaterial({map: paintBoards(random, false), roughnessMap: paintBoards(random, true), roughness: 1, envMap: surround, envMapIntensity: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.4}));
  boards.position.y = 0.06;
  const sideMap = paintRubber(random);
  sideMap.repeat.set(2, 5);
  const pads = [-1, 1].map((side) => { const pad = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.13, 2.6, 3, 0.02), new THREE.MeshPhysicalMaterial({map: sideMap, roughness: 0.85, envMap: surround, envMapIntensity: 0.2})); pad.position.set(side * 1.69, 0.065, 0); return pad; });
  const frame = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.035, 10, 4, 2 * PI), iron({color: 0x55585f, roughness: 0.5}));
  frame.visible = false;
  for (const part of [boards, ...pads]) { part.receiveShadow = true; part.castShadow = true; }
  group.add(ground, boards, ...pads, frame);

  // 2. The bar: it bends under its plates, in the shader, by `bend`
  const bend = {value: 0}, bar = new THREE.Group(), bends = (material, isPlate) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.bend = bend;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float bend;")
        .replace("#include <begin_vertex>", isPlate ? "vec3 transformed = position;" : "vec3 transformed = position; transformed.y -= bend * (pow(abs(position.x) / 1.1, 2.0) - 0.12);");
    };
    return material;
  };
  const rod = new THREE.CylinderGeometry(BAR.thin, BAR.thin, 1.31, 20, 60).rotateZ(PI / 2);
  const grip = paint(64, 512, (pen, w, h) => { pen.fillStyle = "#777"; pen.fillRect(0, 0, w, h); for (let k = -20; k < 140; k += 1) for (const turn of [1, -1]) { pen.strokeStyle = "rgba(30,30,30,0.8)"; pen.beginPath(); pen.moveTo(0, k * 6); pen.lineTo(w, k * 6 + turn * w); pen.stroke(); } });
  grip.repeat.set(3, 6);
  bar.add(new THREE.Mesh(rod, bends(iron({color: 0xc9ccd2, bumpMap: grip, bumpScale: 1.2, roughness: 0.28}), false)));
  const castMap = paintPlate(), ends = [-1, 1].map((side) => {
    const end = new THREE.Group(), sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 32).rotateZ(PI / 2), iron({color: 0x8d9096, roughness: 0.42}));
    sleeve.position.x = side * 0.88;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 32).rotateZ(PI / 2), iron({color: 0xe6e8ec, roughness: 0.12}));
    collar.position.x = side * 0.665;
    end.add(sleeve, collar);
    [0x8a0d12, 0x8a0d12, 0x14171d, 0x14171d].forEach((colour, n) => {
      const thick = n < 2 ? 0.06 : 0.045, big = PLATE, x = side * (0.715 + n * 0.062);
      const profile = [[0.026, -0.5], [0.05, -0.5], [0.056, -0.36], [big * 0.66, -0.3], [big * 0.7, -0.5], [big * 0.97, -0.5], [big, -0.36], [big, 0.36], [big * 0.97, 0.5], [big * 0.7, 0.5], [big * 0.66, 0.3], [0.056, 0.36], [0.05, 0.5], [0.026, 0.5]].map(([r, z]) => new THREE.Vector2(r, z * thick));
      const plate = new THREE.Mesh(new THREE.LatheGeometry(profile, 72).rotateZ(-PI / 2), new THREE.MeshPhysicalMaterial({color: colour, envMap: surround, envMapIntensity: 0.6, roughness: 0.42, metalness: 0.15, clearcoat: 0.5, clearcoatRoughness: 0.3}));
      plate.position.x = x;
      end.add(plate);
      if (n === 3) {
        const face = new THREE.Mesh(new THREE.RingGeometry(0.052, big * 0.985, 72, 1), new THREE.MeshPhysicalMaterial({color: 0x2a2d34, bumpMap: castMap, bumpScale: 5, map: castMap, envMap: surround, envMapIntensity: 0.8, roughness: 0.4, metalness: 0.6}));
        face.rotation.y = (side * PI) / 2;
        face.position.x = x + side * (thick * 0.5 + 0.001);
        end.add(face);
      }
    });
    bar.add(end);
    return end;
  });
  bar.traverse((part) => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
  bar.scale.setScalar(1.35);                         // a little more than life, since it is the only one who trains here
  group.add(bar);

  // 3. The lamp above, its beam in the dusty air
  const lamp = new THREE.SpotLight(0xffe0ba, 900, 40, 0.3, 0.55, 2);
  lamp.position.set(0.8, 13, 1.2);
  lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.camera.near = 6;
  lamp.shadow.camera.far = 16;
  const cool = new THREE.DirectionalLight(0x6f92ff, 0.35), warm = new THREE.DirectionalLight(0xff7a3a, 0.3);
  cool.position.set(-6, 4, 5);
  warm.position.set(7, 3, -5);
  group.add(lamp, lamp.target, cool, warm);
  const beamUniforms = {time: {value: 0}, power: {value: 1}, tint: {value: new THREE.Vector3(1, 0.87, 0.72)}};
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 3.9, 13, 64, 1, true).translate(0, 6.5, 0), new THREE.ShaderMaterial({uniforms: beamUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vAt, vSide; void main() { vAt = position; vSide = normalize(normalMatrix * normal); vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float time, power; uniform vec3 tint; varying vec3 vAt, vSide; float h(vec3 p) { p = fract(p * vec3(0.1031, 0.113, 0.137)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() { float soft = pow(abs(normalize(vSide).z), 2.2), smoke = 0.45 + 0.9 * n3(vAt * 0.9 + vec3(time * 0.12, -time * 0.2, 0.0)); gl_FragColor = vec4(tint * power * soft * smoke * mix(0.045, 0.2, smoothstep(0.0, 13.0, vAt.y)) * smoothstep(0.0, 1.5, vAt.y), 1.0); }`}));
  beam.position.set(0, 0, 0);
  beam.rotation.set(0.05, 0, -0.03);
  beam.renderOrder = 4;
  group.add(beam);

  // 4. Chalk: at each slam a ring of dust shoots over the boards and stands in the light
  const DUST = 420, spots = [], ways = [], times = [];
  for (const slam of slamList) for (let n = 0; n < DUST; n += 1) {
    const side = random() < 0.5 ? -1 : 1, turn = random() * 2 * PI, fast = 0.5 + 2.6 * random() * random();
    spots.push(side * (1.0 + random() * 0.35), 0.14, (random() - 0.5) * 0.3);
    ways.push(cos(turn) * fast, 0.25 + random() * random() * 1.7, sin(turn) * fast);
    times.push(slam.t, 0.9 + random() * 2.2, (0.4 + random()) * (0.5 + 0.5 * slam.s));
  }
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute("position", new THREE.Float32BufferAttribute(spots.length ? spots : [0, 0, 0], 3));
  cloud.setAttribute("aWay", new THREE.Float32BufferAttribute(ways.length ? ways : [0, 0, 0], 3));
  cloud.setAttribute("aTime", new THREE.Float32BufferAttribute(times.length ? times : [0, 1, 0], 3));
  const chalk = {now: {value: 0}, high: {value: renderer.getSize(new THREE.Vector2()).y}, power: {value: 1}};
  const dust = new THREE.Points(cloud, new THREE.ShaderMaterial({uniforms: chalk, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aWay, aTime; uniform float now, high; varying float vShow;
      void main() { float age = now - aTime.x, share = age / aTime.y; vec3 p = position + aWay * (1.0 - exp(-3.2 * age)) / 3.2 * 1.6; p.y = max(p.y - 0.09 * age * age, 0.13); vec4 seen = modelViewMatrix * vec4(p, 1.0); bool on = age >= 0.0 && share < 1.0;
        vShow = on ? (1.0 - share) * (1.0 - share) * smoothstep(0.0, 0.04, age) * aTime.z : 0.0; gl_Position = on ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = clamp((0.05 + 0.32 * share) * aTime.z * high / max(-seen.z, 0.3), 1.0, high * 0.14); }`,
    fragmentShader: "uniform float power; varying float vShow; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.93, 0.84) * power * vShow * pow(max(1.0 - r, 0.0), 1.6) * 0.17, 1.0); }"}));
  dust.frustumCulled = false;
  dust.renderOrder = 5;
  group.add(dust);

  // 5. Motes that hang in the beam all the time
  const MOTES = 900, mote = new Float32Array(MOTES * 3);
  for (let n = 0; n < MOTES; n += 1) { const r = sqrt(random()) * 3, a = random() * 2 * PI; mote.set([cos(a) * r, random() * 9, sin(a) * r], n * 3); }
  const moteShape = new THREE.BufferGeometry();
  moteShape.setAttribute("position", new THREE.BufferAttribute(mote, 3));
  const motes = new THREE.Points(moteShape, new THREE.ShaderMaterial({uniforms: chalk, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "uniform float now, high; varying float vShow; void main() { vec3 p = position; p.y = mod(p.y - now * (0.05 + 0.06 * fract(p.x * 7.3)), 9.0); p.x += 0.15 * sin(now * 0.4 + position.z * 9.0); vec4 seen = modelViewMatrix * vec4(p, 1.0); vShow = 0.3 + 0.7 * fract(position.z * 13.7); gl_Position = projectionMatrix * seen; gl_PointSize = clamp(0.012 * high / max(-seen.z, 0.3), 1.0, 9.0); }",
    fragmentShader: "uniform float power; varying float vShow; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.9, 0.76) * power * vShow * max(1.0 - r, 0.0) * 0.5, 1.0); }"}));
  motes.frustumCulled = false;
  group.add(motes);

  // `lift`: {high: the bar over the floor in metres, bend, tilt, turn}
  function show(t, lift, power) {
    bar.position.set(0, 0.13 + PLATE * 1.35 + lift.high, 0);
    bar.rotation.set(0, 0, lift.tilt);
    bend.value = lift.bend;
    ends.forEach((end, n) => { const side = n ? 1 : -1; end.position.y = -lift.bend * 0.42; end.rotation.set(lift.turn, 0, -side * lift.bend * 1.05); });
    lamp.intensity = 900 * power;
    beamUniforms.power.value = power;
    beamUniforms.time.value = t;
    chalk.now.value = t;
    chalk.power.value = power;
  }

  return {group, show, beam, lamp, cool, warm};
}
