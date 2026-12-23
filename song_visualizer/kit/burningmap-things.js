// The solid things of the map: the brass compass, the walls of ink that show the sound, the roads that stand up like ropes,
// the storm of torn-off roads, and the guests (a moth of burnt paper, a paper ship, a lost shoe, a crow).
import * as THREE from "three";

const {sin, cos, PI} = Math;
const clamp01 = (value) => Math.min(1, Math.max(0, value));

function buildCanvasTexture(wide, high, draw) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, {width: wide, height: high});
  draw(canvas.getContext("2d"));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// old brass: scratches and dark spots
function buildWear(random, base, marks) {
  return buildCanvasTexture(512, 512, (pen) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, 512, 512);
    for (let number = 0; number < 900; number += 1) {
      pen.strokeStyle = marks[number % marks.length];
      pen.lineWidth = random() * 1.6;
      pen.beginPath();
      const [x, y, turn, long] = [random() * 512, random() * 512, random() * PI, random() ** 3 * 90];
      pen.moveTo(x, y);
      pen.lineTo(x + cos(turn) * long, y + sin(turn) * long);
      pen.stroke();
      pen.fillStyle = "rgba(60,35,10,0.14)";
      pen.beginPath();
      pen.arc(random() * 512, random() * 512, random() ** 3 * 22, 0, PI * 2);
      pen.fill();
    }
  });
}

export const COMPASS_RADIUS = 3.4;

// A compass as large as a cart wheel. It stands on its rim, its face looks along the group's +z, and `dial` turns as it rolls
export function buildCompass(random) {
  const wear = buildWear(random, "#c9973f", ["rgba(255,235,180,0.5)", "rgba(90,55,15,0.5)"]);
  const brass = new THREE.MeshStandardMaterial({map: wear, metalness: 0.85, roughness: 0.32, side: THREE.DoubleSide});
  const darkBrass = new THREE.MeshStandardMaterial({map: wear, color: 0x8a6a3a, metalness: 0.8, roughness: 0.45});
  const wheel = new THREE.Group();
  const profile = [[0, -0.85], [2.6, -0.85], [2.95, -0.75], [3.1, -0.9], [3.34, -0.72], [3.4, -0.4], [3.27, -0.26], [3.4, -0.1], [3.4, 0.45], [3.25, 0.8], [3.05, 0.9], [2.88, 0.72], [2.74, 0.9], [2.62, 0.84], [2.56, 0.4]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  wheel.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 80).rotateX(PI / 2), brass));
  for (let number = 0; number < 28; number += 1) {                          // the notched grip round the rim
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.5), darkBrass);
    const angle = number / 28 * PI * 2;
    notch.position.set(cos(angle) * 3.4, sin(angle) * 3.4, 0.16);
    notch.rotation.z = angle;
    wheel.add(notch);
  }
  const face = buildCanvasTexture(1024, 1024, (pen) => {
    const shade = pen.createRadialGradient(512, 512, 40, 512, 512, 512);
    shade.addColorStop(0, "#f2e3bc");
    shade.addColorStop(1, "#b9965c");
    pen.fillStyle = shade;
    pen.fillRect(0, 0, 1024, 1024);
    pen.strokeStyle = pen.fillStyle = "#3a200e";
    for (const radius of [490, 420, 190]) { pen.lineWidth = 5; pen.beginPath(); pen.arc(512, 512, radius, 0, PI * 2); pen.stroke(); }
    for (let mark = 0; mark < 120; mark += 1) {
      pen.lineWidth = mark % 5 ? 3 : 8;
      pen.beginPath();
      pen.moveTo(512 + cos(mark / 120 * PI * 2) * 420, 512 + sin(mark / 120 * PI * 2) * 420);
      pen.lineTo(512 + cos(mark / 120 * PI * 2) * (mark % 5 ? 455 : 480), 512 + sin(mark / 120 * PI * 2) * (mark % 5 ? 455 : 480));
      pen.stroke();
    }
    pen.font = "bold 92px Georgia";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    ["N", "E", "S", "W"].forEach((letter, place) => {
      const angle = place * PI / 2 - PI / 2;
      pen.fillText(letter, 512 + cos(angle) * 340, 512 + sin(angle) * 340);
      pen.beginPath();
      pen.moveTo(512 + cos(angle + PI / 4) * 410, 512 + sin(angle + PI / 4) * 410);
      pen.lineTo(512 + cos(angle + PI / 4 + 0.3) * 80, 512 + sin(angle + PI / 4 + 0.3) * 80);
      pen.lineTo(512 + cos(angle + PI / 4 - 0.3) * 80, 512 + sin(angle + PI / 4 - 0.3) * 80);
      pen.fill();
    });
    for (let spot = 0; spot < 90; spot += 1) {
      pen.fillStyle = "rgba(110,70,20,0.12)";
      pen.beginPath();
      pen.arc(random() * 1024, random() * 1024, random() ** 2 * 60, 0, PI * 2);
      pen.fill();
    }
  });
  const dial = new THREE.Mesh(new THREE.CircleGeometry(2.6, 72), new THREE.MeshStandardMaterial({map: face, roughness: 0.7}));
  dial.position.z = 0.42;
  wheel.add(dial);
  const needle = new THREE.Group();
  for (const [way, colour] of [[1, 0xc4361c], [-1, 0x2c3a48]]) {
    const shape = new THREE.Shape([new THREE.Vector2(0, way * 2.25), new THREE.Vector2(0.27, 0), new THREE.Vector2(-0.27, 0)]);
    needle.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {depth: 0.05, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05}),
      new THREE.MeshStandardMaterial({color: colour, metalness: 0.6, roughness: 0.3})));
  }
  needle.position.z = 0.56;
  wheel.add(needle);
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), brass);
  pin.position.z = 0.66;
  wheel.add(pin);
  const scratches = buildCanvasTexture(512, 512, (pen) => {
    pen.strokeStyle = "rgba(255,255,255,0.45)";
    for (let number = 0; number < 70; number += 1) {
      pen.lineWidth = random() * 1.5;
      pen.beginPath();
      const [x, y] = [random() * 512, random() * 512];
      pen.moveTo(x, y);
      pen.quadraticCurveTo(x + random() * 60 - 30, y + random() * 60 - 30, x + random() * 100 - 50, y + random() * 100 - 50);
      pen.stroke();
    }
    pen.lineWidth = 5;                                                       // one crack
    pen.beginPath();
    pen.moveTo(90, 120);
    for (const [x, y] of [[180, 170], [200, 250], [290, 280], [330, 390], [430, 440]]) pen.lineTo(x, y);
    pen.stroke();
  });
  const glass = new THREE.Mesh(new THREE.SphereGeometry(5.6, 48, 12, 0, PI * 2, 0, 0.485).rotateX(PI / 2),
    new THREE.MeshStandardMaterial({map: scratches, transparent: true, opacity: 0.34, roughness: 0.05, metalness: 0.2, depthWrite: false}));
  glass.position.z = 0.78 - 5.6 * cos(0.485);
  wheel.add(glass);
  return {wheel, needle, glass};
}

// 64 walls of ink that lift off the paper in a long curve, one for each band of the sound
export function buildInkWalls() {
  const COUNT = 64, STEPS = 4;
  const positions = new Float32Array(COUNT * (STEPS + 1) * 2 * 3);
  const uvs = new Float32Array(COUNT * (STEPS + 1) * 2 * 2);
  const index = [];
  for (let wall = 0; wall < COUNT; wall += 1) {
    for (let step = 0; step <= STEPS; step += 1) {
      const first = (wall * (STEPS + 1) + step) * 2;
      uvs.set([(wall + step / STEPS) / COUNT, 0, (wall + step / STEPS) / COUNT, 1], first * 2);
      if (step < STEPS) index.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
  const material = new THREE.ShaderMaterial({
    uniforms: {shine: {value: 0}, night: {value: 0}}, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; varying float vFar; void main() { vUv = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); vFar = -seen.z; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float shine, night; varying vec2 vUv; varying float vFar;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float torn = grain(vec2(vUv.x * 520.0, 1.0)) * 0.14 + grain(vec2(vUv.x * 170.0, 4.0)) * 0.22;
        if (vUv.y > 1.0 - torn) discard;
        // strokes of a pen that run up the wall, lines of equal height across it, thin ink that lets paper show
        float stroke = smoothstep(0.35, 0.7, grain(vec2(vUv.x * 1400.0, vUv.y * 3.0)));
        float level = smoothstep(0.09, 0.0, abs(fract(vUv.y * 7.0 + grain(vUv * 60.0) * 0.4) - 0.5));
        float wash = grain(vUv * vec2(260.0, 9.0));
        vec3 colour = mix(vec3(0.3, 0.16, 0.06), vec3(0.045, 0.018, 0.012), clamp(stroke * 0.8 + level * 0.8 + wash * 0.5 - vUv.y * 0.1, 0.0, 1.0));
        colour += vec3(1.2, 0.5, 0.09) * smoothstep(0.82, 0.995, vUv.y + torn) * (0.7 + shine);
        colour = mix(colour, vec3(0.6, 0.55, 0.52), smoothstep(90.0, 250.0, vFar) * 0.7);
        gl_FragColor = vec4(colour * (1.0 - night * 0.5), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  // `footAt(share)` gives [x, y, z] along the curve, `highAt(share)` the height of that band
  const set = (footAt, highAt) => {
    for (let wall = 0; wall < COUNT; wall += 1) {
      // each wall runs on into its neighbours, so that they stand as one torn ridge of ink, never as posts
      const [before, high, after] = [-0.5, 0.5, 1.5].map((place) => highAt(clamp01((wall + place) / COUNT)));
      for (let step = 0; step <= STEPS; step += 1) {
        const within = step / STEPS;
        const share = (wall + within) / COUNT;
        const [x, y, z] = footAt(share);
        const top = within < 0.5 ? (before + high) / 2 + (high - (before + high) / 2) * within * 2 : high + ((high + after) / 2 - high) * (within * 2 - 1);
        const lean = sin(share * 31) * 0.9;
        positions.set([x, y - 0.6, z, x + lean, y + top, z + lean], (wall * (STEPS + 1) + step) * 6);
      }
    }
    geometry.attributes.position.needsUpdate = true;
  };
  return {mesh, set, material};
}

function buildRoadTexture(random) {
  return buildCanvasTexture(256, 1024, (pen) => {
    pen.fillStyle = "#d9b877";
    pen.fillRect(0, 0, 256, 1024);
    for (let number = 0; number < 2600; number += 1) {
      pen.fillStyle = number % 2 ? "rgba(255,240,200,0.25)" : "rgba(110,70,25,0.2)";
      pen.fillRect(random() * 256, random() * 1024, 2, 3 + random() * 16);
    }
    pen.strokeStyle = "#3a200e";
    pen.lineWidth = 13;
    for (const x of [62, 194]) { pen.beginPath(); for (let y = 0; y <= 1024; y += 16) pen[y ? "lineTo" : "moveTo"](x + sin(y * 0.024) * 8, y); pen.stroke(); }
    pen.setLineDash([48, 52]);
    pen.lineWidth = 9;
    pen.beginPath();
    pen.moveTo(128, 0);
    pen.lineTo(128, 1024);
    pen.stroke();
  });
}

// Roads that stand up on the horizon and lash like ropes, each by its own band
export function buildRopes(random) {
  const COUNT = 9, STEPS = 60;
  const material = new THREE.MeshStandardMaterial({map: buildRoadTexture(random), roughness: 0.9, side: THREE.DoubleSide});
  const group = new THREE.Group();
  const ropes = Array.from({length: COUNT}, () => {
    const geometry = new THREE.PlaneGeometry(1, 1, 1, STEPS);
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, lean: random() * 2 - 1, turn: random() * PI * 2, long: 0.7 + random() * 0.6};
  });
  // `footAt(share)` gives where rope `share` leaves the ground, `side` the way across the view
  const set = (t, footAt, side, levelAt, rise) => ropes.forEach((rope, number) => {
    const share = (number + 0.5) / COUNT;
    const [x, y, z] = footAt(share);
    const level = levelAt(share);
    const points = rope.mesh.geometry.attributes.position;
    for (let step = 0; step <= STEPS; step += 1) {
      const up = step / STEPS;
      const whip = sin(up * 7 - t * (4 + number % 3) + rope.turn) * up * (1.2 + level * 5.5) + rope.lean * up * up * 8;
      const height = up * (14 + level * 22) * rope.long * rise - up * up * up * 5;
      const thick = 1.9 * (1 - up * 0.2);
      const twist = sin(up * 5 + t * 2 + rope.turn) * 0.9;
      for (const [corner, edge] of [[0, -1], [1, 1]]) {
        points.setXYZ(step * 2 + corner, x + side[0] * (whip + edge * thick * cos(twist)), y + height, z + side[1] * (whip + edge * thick * cos(twist)) + edge * thick * sin(twist));
      }
    }
    points.needsUpdate = true;
    rope.mesh.geometry.computeVertexNormals();
  });
  return {group, set};
}

// Hundreds of torn-off pieces of road that rise, twist into a storm and lie down again as a new country
export function buildStorm(random) {
  const COUNT = 520;
  const geometry = new THREE.PlaneGeometry(2.1, 11, 2, 10).rotateX(-PI / 2);
  const points = geometry.attributes.position;
  for (let index = 0; index < points.count; index += 1) {
    const [x, z] = [points.getX(index), points.getZ(index)];
    points.setY(index, sin(z * 0.55) * 0.75 + x * sin(z * 0.3) * 0.25);
    if (Math.abs(z) > 5) points.setZ(index, z + (random() - 0.5) * 1.8);      // torn ends
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({map: buildRoadTexture(random), roughness: 0.85, side: THREE.DoubleSide}), COUNT);
  mesh.frustumCulled = false;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
  const list = Array.from({length: COUNT}, (_, number) => ({
    from: [(random() - 0.5) * 120, (random() - 0.5) * 120], to: [(random() - 0.5) * 150, (random() - 0.5) * 150], turn: random() * PI * 2, lastTurn: random() * PI * 2,
    radius: 9 + random() ** 0.7 * 34, high: random(), late: random(), spin: random() * 6 - 3, long: 0.55 + random() * 0.9, number}));
  const dummy = new THREE.Object3D();
  const ease = (value) => { const v = Math.min(1, Math.max(0, value)); return v * v * (3 - 2 * v); };
  // `share` goes 0 to 1 over the event, `spun` is how far the storm has turned, `groundAt(x, z)` the height there
  const set = (share, spun, groundAt) => {
    for (const piece of list) {
      const up = ease((share - piece.late * 0.18) / 0.18);
      const down = ease((share - 0.66 - piece.late * 0.14) / 0.2);
      const air = up * (1 - down);
      const angle = piece.turn + spun * (1.6 - piece.radius / 50) + piece.high * 3;
      const radius = piece.radius * (0.35 + piece.high * 0.9);
      const home = [piece.from[0] + (piece.to[0] - piece.from[0]) * down, piece.from[1] + (piece.to[1] - piece.from[1]) * down];
      const x = home[0] + (cos(angle) * radius - home[0]) * air;
      const z = home[1] + (sin(angle) * radius - home[1]) * air;
      const ground = groundAt(x, z) + 0.9;
      dummy.position.set(x, ground + (4 + piece.high * 48 - ground) * air, z);
      dummy.rotation.set(piece.spin * spun * air * 0.5 + air * 0.9, piece.turn + (piece.lastTurn - piece.turn) * down - angle * air, air * sin(spun * 2 + piece.number) * 1.1, "YXZ");
      dummy.scale.set(1, 1, piece.long);
      dummy.updateMatrix();
      mesh.setMatrixAt(piece.number, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return {mesh, set};
}

// A ragged wing of burnt paper, seen from above, its root at x = 0
function buildWing(random, wide, long, material) {
  const shape = new THREE.Shape();
  shape.moveTo(0, long * 0.3);
  for (let step = 1; step <= 18; step += 1) {
    const angle = PI * 0.55 - step / 18 * PI * 1.1;
    const r = 1 - (step % 2) * 0.1 - random() * 0.14;
    shape.lineTo(cos(angle) * wide * r, sin(angle) * long * r);
  }
  shape.lineTo(0, -long * 0.3);
  const geometry = new THREE.ShapeGeometry(shape).rotateX(-PI / 2);
  const points = geometry.attributes.position;
  for (let index = 0; index < points.count; index += 1) points.setY(index, sin(points.getX(index) * 2.2) * 0.14);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// The guests. Each is a group whose head is at +z, and `move(t)` works its limbs
export function buildGuests(random) {
  const burntPaper = new THREE.MeshStandardMaterial({color: 0xffffff, side: THREE.DoubleSide, roughness: 0.9, map: buildCanvasTexture(256, 256, (pen) => {
    pen.fillStyle = "#6a4a30";
    pen.fillRect(0, 0, 256, 256);
    for (let number = 0; number < 300; number += 1) {
      pen.fillStyle = ["#2a1a10", "#a8804c", "#e07018", "#3a2414"][number % 4];
      pen.beginPath();
      pen.arc(random() * 256, random() * 256, random() ** 3 * 26, 0, PI * 2);
      pen.fill();
    }
  })});
  burntPaper.map.repeat.set(0.35, 0.35);
  burntPaper.map.wrapS = burntPaper.map.wrapT = THREE.RepeatWrapping;

  const moth = new THREE.Group();
  const mothWings = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    const front = buildWing(random, 3.2, 1.9, burntPaper);
    front.position.z = 0.5;
    const back = buildWing(random, 2.0, 1.4, burntPaper);
    back.position.z = -1.0;
    hinge.add(front, back);
    hinge.scale.x = side;
    moth.add(hinge);
    return hinge;
  });
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 1.9, 6, 14).rotateX(PI / 2), burntPaper);
  moth.add(trunk);
  for (const side of [-1, 1]) {
    const feeler = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(side * 0.15, 0.1, 1.2), new THREE.Vector3(side * 0.5, 0.9, 2.0), new THREE.Vector3(side * 1.2, 0.7, 2.4)), 16, 0.05, 6), burntPaper);
    moth.add(feeler);
  }

  const crow = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({color: 0x1b1d2a, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide});
  const horn = new THREE.MeshStandardMaterial({color: 0x3a3430, roughness: 0.35});
  const bodyShape = [[0, -2.3], [0.25, -1.9], [0.62, -1.0], [0.78, -0.1], [0.66, 0.7], [0.4, 1.15], [0.52, 1.55], [0.46, 1.95], [0.2, 2.2], [0, 2.25]].map(([r, y]) => new THREE.Vector2(r, y));
  crow.add(new THREE.Mesh(new THREE.LatheGeometry(bodyShape, 24).rotateX(PI / 2), black));
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.0, 10).rotateX(PI / 2), horn);
  beak.position.z = 2.6;
  crow.add(beak);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({color: 0xc8a050, roughness: 0.15, metalness: 0.6}));
    eye.position.set(side * 0.42, 0.14, 1.8);
    crow.add(eye);
  }
  // feathers, one leaf after another: on each wing and in the fan of the tail
  const feather = (long, wide) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(long * 0.5, wide, long, wide * 0.15);
    shape.quadraticCurveTo(long * 0.6, -wide * 0.8, 0, -wide * 0.3);
    return new THREE.Mesh(new THREE.ShapeGeometry(shape, 8).rotateX(-PI / 2), black);
  };
  const crowWings = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    for (let number = 0; number < 13; number += 1) {        // short and swept back at the root, long fingers at the tip
      const tip = Math.max(0, number - 8);
      const one = feather(1.7 + tip * 0.45, tip ? 0.2 : 0.5);
      one.position.set(0.3 + Math.min(number, 8) * 0.34, number * 0.012, 0.55 - tip * 0.1);
      one.rotation.y = tip ? 0.85 - tip * 0.2 : 1.5 - number * 0.08;
      hinge.add(one);
    }
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 2.6, 4, 10).rotateZ(PI / 2), black);
    arm.position.set(1.6, 0.05, 0.6);
    hinge.add(arm);
    hinge.scale.x = side;
    crow.add(hinge);
    return hinge;
  });
  for (let number = -3; number <= 3; number += 1) {
    const one = feather(2.0 - Math.abs(number) * 0.15, 0.3);
    one.position.set(number * 0.06, -0.05, -1.7);
    one.rotation.y = PI / 2 + number * 0.13;
    crow.add(one);
  }

  // a ship folded from a piece of the map
  const sheet = new THREE.MeshStandardMaterial({color: 0xf0d9a4, side: THREE.DoubleSide, roughness: 0.85, flatShading: true, map: buildRoadTexture(random)});
  const ship = new THREE.Group();
  const triangles = (list) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(list.flat(2), 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(list.flatMap((face) => face.flatMap(([x, y, z]) => [x * 0.2 + z * 0.1 + 0.5, y * 0.2 + z * 0.15 + 0.3])), 2));
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, sheet);
  };
  const [bow, stern, keelFront, keelBack] = [[0, 1.3, 4.2], [0, 1.3, -4.2], [0, -0.7, 2.2], [0, -0.7, -2.2]];
  for (const side of [-1.5, 1.5]) ship.add(triangles([[bow, [side, 0.8, 0], keelFront], [keelFront, [side, 0.8, 0], keelBack], [keelBack, [side, 0.8, 0], stern]]));
  ship.add(triangles([[[0, 4.6, 0], [0, 0.4, 2.4], [0, 0.4, -2.4]]]));

  // one lost shoe: a sole, an upper of creased leather, a dark opening and a loose lace
  const shoe = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({color: 0x7a3c1c, roughness: 0.55, map: buildWear(random, "#b07048", ["rgba(60,25,10,0.6)", "rgba(230,170,120,0.35)"])});
  const upper = new THREE.SphereGeometry(1, 48, 32);
  const points = upper.attributes.position;
  for (let index = 0; index < points.count; index += 1) {
    const [x, y, z] = [points.getX(index), points.getY(index), points.getZ(index)];
    const ankle = Math.exp(-((z + 0.55) ** 2) * 6) * Math.max(0, y);
    const crease = sin(z * 14 + x * 3) * 0.05 * Math.exp(-((z - 0.2) ** 2) * 8);
    points.setXYZ(index, x * (1.0 - z * 0.08) * 1.15, Math.max(-0.15, y) * (0.95 - z * 0.3) + ankle * 1.0 + crease, z * 2.5);
  }
  upper.computeVertexNormals();
  shoe.add(new THREE.Mesh(upper, leather));
  const sole = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.2, 0.38, 40).scale(1, 1, 2.1), new THREE.MeshStandardMaterial({color: 0x2e2018, roughness: 0.8}));
  sole.position.y = -0.3;
  shoe.add(sole);
  const opening = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.13, 10, 36).rotateX(PI / 2), leather);
  opening.position.set(0, 1.62, -1.35);
  opening.rotation.x = 0.12;
  shoe.add(opening);
  const lace = new THREE.MeshStandardMaterial({color: 0xd8c8a0, roughness: 0.9});
  for (const way of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([[0, 1.15, -0.35], [way * 0.7, 1.3, 0.1], [way * 1.5, 0.3, 0.3], [way * 2.3, -0.4, 0.9 * way], [way * 2.9, -0.45, 0.2]].map((one) => new THREE.Vector3(...one)));
    shoe.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.07, 6), lace));
  }
  for (let row = 0; row < 4; row += 1) {
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8).rotateZ(PI / 2 + (row % 2 ? 0.35 : -0.35)), lace);
    cross.position.set(0, 1.02 - row * 0.12, -0.45 + row * 0.38);
    shoe.add(cross);
  }

  const move = (t) => {
    mothWings.forEach((hinge) => { hinge.rotation.z = hinge.scale.x * (sin(t * 11) * 0.45 + 0.12); });
    crowWings.forEach((hinge) => { hinge.rotation.z = hinge.scale.x * (sin(t * 7) * 0.45 + 0.1); });
  };
  return {groups: {moth, crow, ship, shoe}, move};
}
