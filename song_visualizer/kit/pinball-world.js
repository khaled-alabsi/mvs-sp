// What the pinball table of the effect `pinball` lies in: the night sky, the lit land far below, the wet street with its painted arrows, the side
// rails, the lamps in the road whose light jumps band by band (the first equalizer), the town of houses and towers, the score signs on the
// skyline, and the one shop that carries the artist's name.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {LOW_KINDS, TALL_KINDS, buildHouses} from "./pinball-buildings.js";
import {ball, bar, box, buildBin, can, gloss, lamp, lathe, letters, matte, metal, picture, ring, tube} from "./pinball-shapes.js";
import {AVENUE, BACK, FRONT, HALF_WIDE, QUARTERS, ROAD, readLoop, readWay, findBumpers} from "./pinball-course.js";
import {clamp, mix} from "./song.js";

export const BANDS = 56;

// The light of each quarter: sky above and at the edge, the one strong light, the one from the other side
export const MOODS = [
  {name: "diner", top: 0x05103a, edge: 0x5a2a6e, key: 0xffc894, rim: 0x6a9cff, pink: 0xff5a8a, warm: 0xffc070},
  {name: "harbour", top: 0x021428, edge: 0x14486a, key: 0xd8e8ff, rim: 0xff9040, pink: 0xff8a2a, warm: 0xffd8a0},
  {name: "theatre", top: 0x14062e, edge: 0x7a1e52, key: 0xffc0cc, rim: 0x6a7dff, pink: 0xff2a9a, warm: 0xffc890},
  {name: "hill", top: 0x070b2c, edge: 0x2a3f8a, key: 0xe0e4ff, rim: 0xffc24a, pink: 0xffb020, warm: 0xfff0d0},
  {name: "fair", top: 0x10082e, edge: 0x8a3a2a, key: 0xffd8a0, rim: 0x7090ff, pink: 0xff4a5a, warm: 0xffb060},
];

export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, edge: {value: new THREE.Color()}, t: {value: 0}, flash: {value: 0}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 32), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, edge; uniform float t, flash; varying vec3 at;
      float chance(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(chance(i), chance(i + vec3(1, 0, 0)), f.x), mix(chance(i + vec3(0, 1, 0)), chance(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(chance(i + vec3(0, 0, 1)), chance(i + vec3(1, 0, 1)), f.x), mix(chance(i + vec3(0, 1, 1)), chance(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() {
        vec3 way = normalize(at);
        float high = clamp(way.y, 0.0, 1.0);
        vec3 colour = mix(edge, top, smoothstep(0.0, 0.45, high));
        float cloud = soft(way * vec3(3.0, 9.0, 3.0) + vec3(t * 0.02, 0, 0)) * 0.65 + soft(way * vec3(8.0, 24.0, 8.0)) * 0.35;
        colour = mix(colour, colour * 1.9 + edge * 0.2, smoothstep(0.52, 0.8, cloud) * smoothstep(0.0, 0.12, way.y) * (1.0 - smoothstep(0.35, 0.7, way.y)));
        vec3 cell = floor(way * 260.0);
        float star = step(0.9965, chance(cell)) * (1.0 - smoothstep(0.1, 0.45, length(fract(way * 260.0) - 0.5)));
        colour += vec3(0.8, 0.88, 1.0) * star * (0.5 + 0.5 * sin(t * 3.0 + chance(cell + 3.0) * 30.0)) * smoothstep(0.08, 0.3, way.y) * 1.6;
        float moon = dot(way, normalize(vec3(-0.35, 0.3, -0.89)));
        float face = 0.72 + 0.28 * soft(way * 90.0);
        colour = mix(colour, vec3(1.25, 1.18, 0.98) * face, smoothstep(0.99935, 0.99948, moon));
        colour += vec3(0.5, 0.55, 0.75) * pow(clamp(moon, 0.0, 1.0), 400.0) * 0.35;
        colour = mix(colour, edge * 0.35, smoothstep(0.0, -0.25, way.y));
        gl_FragColor = vec4(colour * (1.0 + flash * 0.5), 1.0);
      }`,
  }));
  dome.frustumCulled = false;
  return {dome, uniforms};
}

// The land far under the table, which stays level when the table is lifted: a lit town with avenues, parks and a river
export function buildBelow(random) {
  const group = new THREE.Group();
  const [left, top, wide] = [-900, -1300, 1800];              // of the painted square, in metres
  const size = 2048;
  const paint = picture(size, size, (pen) => {
    pen.scale(size / wide, size / wide);
    pen.translate(-left, -top);
    pen.fillStyle = "#1c2048";
    pen.fillRect(left, top, wide, wide);
    for (let x = left; x < left + wide; x += 45) for (let z = top; z < top + wide; z += 45) {
      pen.fillStyle = random() < 0.1 ? "#14483c" : ["#2a2a5a", "#382850", "#242e60", "#40304a"][Math.floor(random() * 4)];
      pen.fillRect(x + 4, z + 4, 37, 37);
      for (let number = 0; number < 14; number += 1) {
        pen.fillStyle = ["#ffc468", "#ffe0a8", "#ff6a9c", "#48e8e0", "#9ab0ff"][Math.floor(random() ** 1.7 * 5)];
        pen.fillRect(x + 6 + random() * 32, z + 6 + random() * 32, 2.4, 2.4);
      }
    }
    for (let at = left; at < left + wide; at += 180) {          // avenues with their lamps and the lights of cars
      for (const [x, z, w, h] of [[at, top, 9, wide], [left, at + 500, wide, 9]]) {
        pen.fillStyle = "#c87830"; pen.fillRect(x, z, w, h);
        pen.fillStyle = "#ffe4a0";
        for (let number = 0; number < 260; number += 1) pen.fillRect(x + (w > 9 ? random() * w : 3), z + (h > 9 ? random() * h : 3), w > 9 ? 9 : 3, h > 9 ? 9 : 3);
      }
    }
    pen.strokeStyle = "#0a3a6a"; pen.lineWidth = 90; pen.lineCap = "round";
    pen.beginPath(); pen.moveTo(left, -120); pen.bezierCurveTo(-300, -520, 200, -200, left + wide, -760); pen.stroke();
    pen.strokeStyle = "rgba(150,210,255,0.5)"; pen.lineWidth = 3; pen.setLineDash([14, 22]);
    for (const off of [-26, 0, 24]) { pen.beginPath(); pen.moveTo(left, -120 + off); pen.bezierCurveTo(-300, -520 + off, 200, -200 + off, left + wide, -760 + off); pen.stroke(); }
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: paint, fog: false}));
  plane.position.set(left + wide / 2, -72, top + wide / 2);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x161a3c, fog: false}));
  far.position.set(0, -73, -400);
  const count = 1500;
  const house = buildBin();
  const shade = new THREE.MeshBasicMaterial();
  house.add(box(1, 1, 1), shade, {y: 0.5});
  const windows = picture(64, 64, (pen) => {
    pen.fillStyle = "#30356a"; pen.fillRect(0, 0, 64, 64);
    for (let x = 4; x < 64; x += 12) for (let y = 4; y < 64; y += 10) if (random() < 0.35) { pen.fillStyle = random() < 0.8 ? "#ffd080" : "#70e0ff"; pen.fillRect(x, y, 6, 4); }
  });
  const blocks = new THREE.InstancedMesh(house.finish(new THREE.Group()).children[0].geometry, new THREE.MeshBasicMaterial({map: windows, fog: false}), count);
  const holder = new THREE.Object3D();
  const colour = new THREE.Color();
  for (let number = 0; number < count; number += 1) {
    holder.position.set((random() - 0.5) * 760, -72, -950 + random() * 1200);
    holder.scale.set(9 + random() * 14, 6 + random() ** 3 * 30, 9 + random() * 14);
    holder.updateMatrix();
    blocks.setMatrixAt(number, holder.matrix);
    blocks.setColorAt(number, colour.setHSL(0.55 + random() * 0.45, 0.45, 0.55 + random() * 0.3));
  }
  blocks.frustumCulled = false;
  group.add(far, plane, blocks);
  return group;
}

// What shines in the car's paint and on the chrome: the sky's colours and many lamps round about, warm ones first so the red stays red
export function buildSurround(renderer, random) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x0c1236);
  const add = (x, y, z, wide, high, colour, power) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), lamp(colour, power, {side: THREE.DoubleSide}));
    panel.position.set(x, y, z);
    panel.lookAt(0, 1, 0);
    room.add(panel);
  };
  add(0, 14, 0, 12, 7, 0x8aa0ff, 1.1);
  add(-12, 6, 4, 3, 7, 0xff4a94, 2.4);
  add(12, 5, -3, 3, 7, 0x7a8cff, 1.8);
  add(0, 1, -16, 30, 2.4, 0xffb060, 1.6);
  add(4, 3, 14, 9, 0.8, 0xfff0d0, 4);
  for (let number = 0; number < 44; number += 1) {
    const at = random() * Math.PI * 2;
    add(Math.cos(at) * 13, 0.3 + random() * 7, Math.sin(at) * 13, 0.5 + random() * 0.6, 0.5 + random() * 1.4, [0xffc46a, 0xffd9a0, 0xff5aa0, 0xffd9a0, 0xffffff][number % 5], 2 + random() * 3);
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), lamp(0x141830, 1));
  floor.position.y = -1;
  room.add(floor);
  return new THREE.PMREMGenerator(renderer).fromScene(room, 0.015).texture;
}

const PER_METRE = 7;

// The paint of the ground and the light that lies on it, both seen from above. `inserts` are the arrows and rings a pinball table has
function paintGround(random, pools, inserts) {
  const wide = HALF_WIDE * 2 * PER_METRE;
  const long = Math.min(5760, Math.round((FRONT - BACK) * PER_METRE));
  const scaleY = long / ((FRONT - BACK) * PER_METRE);
  const enter = (pen) => { pen.scale(PER_METRE, PER_METRE * scaleY); pen.translate(HALF_WIDE, -BACK); };
  const drawInserts = (pen, share) => {
    for (const {x, z, turn, colour, ring: isRing, size = 1} of inserts) {
      pen.save(); pen.translate(x, z); pen.rotate(-turn); pen.scale(size, size);
      pen.globalAlpha = share;
      if (isRing) { pen.strokeStyle = colour; pen.lineWidth = 0.28 / size; pen.beginPath(); pen.arc(0, 0, 1, 0, 7); pen.stroke(); }
      else { pen.fillStyle = colour; pen.beginPath(); pen.moveTo(0, 1.7); pen.lineTo(1.25, -0.3); pen.lineTo(0.5, -0.3); pen.lineTo(0.5, -1.4); pen.lineTo(-0.5, -1.4); pen.lineTo(-0.5, -0.3); pen.lineTo(-1.25, -0.3); pen.fill(); }
      pen.restore();
    }
  };
  const ground = picture(wide, long, (pen) => {
    enter(pen);
    pen.fillStyle = "#2b2b45";
    pen.fillRect(-HALF_WIDE, BACK, HALF_WIDE * 2, FRONT - BACK);
    for (let z = BACK; z < FRONT; z += 3.2) {                // paving
      for (let x = -HALF_WIDE; x < HALF_WIDE; x += 3.2) {
        pen.fillStyle = `rgba(${random() < 0.5 ? "90,86,128" : "10,8,24"},${0.1 + random() * 0.25})`;
        pen.fillRect(x + 0.1, z + 0.1, 3, 3);
      }
    }
    const spot = new THREE.Vector3();
    const stroke = (quarter, width, colour, dash = []) => {
      pen.beginPath();
      for (let along = 0; along <= 10.001; along += 0.05) {
        readLoop(quarter, along, spot);
        if (along === 0) pen.moveTo(spot.x, spot.z);
        else pen.lineTo(spot.x, spot.z);
      }
      pen.lineWidth = width;
      pen.strokeStyle = colour;
      pen.setLineDash(dash);
      pen.lineCap = "round";
      pen.lineJoin = "round";
      pen.stroke();
      pen.setLineDash([]);
    };
    const straight = (x, from, to, width, colour, dash = []) => {
      pen.beginPath(); pen.moveTo(x, from); pen.lineTo(x, to); pen.lineWidth = width; pen.strokeStyle = colour; pen.setLineDash(dash); pen.stroke(); pen.setLineDash([]);
    };
    for (let quarter = 0; quarter < QUARTERS; quarter += 1) {
      stroke(quarter, ROAD * 2 + 1.1, "#9d9cb4");
      stroke(quarter, ROAD * 2 + 0.6, "#c9404e", [2, 2]);
      stroke(quarter, ROAD * 2, "#16161f");
      stroke(quarter, 0.2, "#e8dfc0", [2.4, 2.8]);
    }
    straight(0, AVENUE[0] + 8, AVENUE[1], 14, "#14141d");
    for (const x of [-7.3, 7.3]) straight(x, AVENUE[0] + 8, AVENUE[1], 0.6, "#9d9cb4");
    straight(0, AVENUE[0] + 8, AVENUE[1], 0.25, "#e8c24a", [3, 3]);
    for (const x of [-3.5, 3.5]) straight(x, AVENUE[0] + 8, AVENUE[1], 0.15, "#c8c4b0", [2, 4]);
    for (let number = 0; number < 1600; number += 1) {       // patches, drains, lids
      const x = (random() - 0.5) * 100;
      const z = mix(BACK, FRONT, random());
      pen.fillStyle = `rgba(4,4,10,${0.15 + random() * 0.3})`;
      pen.beginPath(); pen.ellipse(x, z, 0.3 + random() * 1.1, 0.2 + random() * 0.8, random() * 3, 0, 7); pen.fill();
    }
    for (let quarter = 0; quarter < QUARTERS; quarter += 1) {  // rubber left in the bends
      for (const bumper of findBumpers(quarter)) {
        for (const off of [-0.8, 0.8]) {
          pen.beginPath();
          for (let along = bumper.bend - 0.3; along <= bumper.bend + 0.25; along += 0.03) {
            readLoop(quarter, along, spot);
            const way = readWay(quarter, along);
            pen.lineTo(spot.x - way.z * off, spot.z + way.x * off);
          }
          pen.lineWidth = 0.28; pen.strokeStyle = "rgba(2,2,4,0.55)"; pen.stroke();
        }
        const {middle, radius} = bumper;
        const shade = pen.createRadialGradient(middle.x, middle.z, radius * 0.7, middle.x, middle.z, radius + 2);
        shade.addColorStop(0, "rgba(0,0,0,0.75)"); shade.addColorStop(1, "rgba(0,0,0,0)");
        pen.fillStyle = shade; pen.fillRect(middle.x - radius - 2, middle.z - radius - 2, radius * 2 + 4, radius * 2 + 4);
      }
    }
    drawInserts(pen, 1);
  });
  const light = picture(wide / 2, long / 2, (pen) => {
    pen.scale(0.5, 0.5);
    enter(pen);
    pen.fillStyle = "#000";
    pen.fillRect(-HALF_WIDE, BACK, HALF_WIDE * 2, FRONT - BACK);
    pen.globalCompositeOperation = "lighter";
    for (const {x, z, radius, colour, power} of pools) {
      const shine = pen.createRadialGradient(x, z, 0, x, z, radius);
      const tint = new THREE.Color(colour).convertLinearToSRGB().multiplyScalar(power);
      const [r, g, b] = [tint.r, tint.g, tint.b].map((value) => Math.round(clamp(value) * 255));
      shine.addColorStop(0, `rgb(${r},${g},${b})`); shine.addColorStop(1, "#000");
      pen.fillStyle = shine;
      pen.fillRect(x - radius, z - radius, radius * 2, radius * 2);
    }
    drawInserts(pen, 0.5);
  });
  return {ground, light};
}

export function buildStreet(renderer, random, pools, inserts) {
  const {ground, light} = paintGround(random, pools, inserts);
  const size = renderer.getSize(new THREE.Vector2());
  const shader = {
    name: "wet", uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, ground: {value: null}, glowMap: {value: null},
                            ambient: {value: new THREE.Color()}, haze: {value: new THREE.Color()}},
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vProj; varying vec2 vUv; varying vec3 vSeen, vFace;
      void main() {
        vUv = uv; vProj = textureMatrix * vec4(position, 1.0);
        vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; vFace = normalMatrix * normal;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform sampler2D tDiffuse, ground, glowMap; uniform vec3 ambient, haze; varying vec4 vProj; varying vec2 vUv; varying vec3 vSeen, vFace;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 world = vUv * vec2(${(HALF_WIDE * 2).toFixed(1)}, ${(FRONT - BACK).toFixed(1)});
        float away = length(vSeen);
        float near = 1.0 - smoothstep(25.0, 90.0, away);
        float puddle = smoothstep(0.42, 0.7, soft(world * 0.11) * 0.7 + soft(world * 0.37) * 0.3);
        float grit = mix(0.5, soft(world * 7.0), near);
        vec3 paint = texture2D(ground, vUv).rgb;
        vec3 lit = texture2D(glowMap, vUv).rgb;
        vec3 colour = paint * (ambient + lit * 2.6) * (0.75 + grit * 0.5) * (1.0 - puddle * 0.45) + lit * 0.035;
        vec2 ripple = (vec2(soft(world * 2.3), soft(world * 2.3 + 17.0)) - 0.5) * 0.012 * (1.0 - puddle * 0.7) + (grit - 0.5) * 0.006;
        vec2 at = vProj.xy / vProj.w + ripple;
        float blur = mix(0.02, 0.003, puddle);
        vec3 mirror = vec3(0.0);
        for (int i = -3; i <= 3; i++) mirror += min(texture2D(tDiffuse, at + vec2(0.0, float(i) * blur * 0.6)).rgb, vec3(1.5)) * (1.0 - abs(float(i)) * 0.22);
        mirror /= 4.36;
        float glance = pow(1.0 - abs(dot(normalize(vFace), normalize(-vSeen))), 4.0);
        colour += mirror * clamp(0.07 + glance * 0.5 + puddle * 0.25, 0.0, 0.62);
        gl_FragColor = vec4(mix(colour, haze, smoothstep(140.0, 900.0, away) * 0.85), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
  const mirror = new Reflector(new THREE.PlaneGeometry(HALF_WIDE * 2, FRONT - BACK), {shader, textureWidth: Math.round(size.x / 2), textureHeight: Math.round(size.y / 2), multisample: 0, clipBias: 0.003});
  mirror.material.uniforms.ground.value = ground;
  mirror.material.uniforms.glowMap.value = light;
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.z = (FRONT + BACK) / 2;
  return {mirror, uniforms: mirror.material.uniforms};
}

// The cabinet: its side walls with lamps and chrome, the front rail with its enamel board, and the big lamps that show its edge from far off
export function buildRails() {
  const group = new THREE.Group();
  const bin = buildBin();
  const wood = gloss(0x7a1c3c, {roughness: 0.35});
  const chrome = metal(0xdfe6f2, 0.12);
  const brass = metal(0xe0a846, 0.22);
  const stripe = gloss(0x14b8b0);
  const cream = gloss(0xf4e6c4);
  const bulbList = [lamp(0xffc860, 2.2), lamp(0xff4a98, 2), lamp(0x7a9cff, 2)];
  const long = FRONT - BACK;
  const middle = (FRONT + BACK) / 2;
  for (const half of [-1, 1]) {
    const x = half * HALF_WIDE;
    bin.add(box(2.2, 16, long, 0.6), wood, {x: x + half * 1.1, y: -5, z: middle});
    bin.add(can(0.55, 0.55, long, 20), chrome, {x, y: 3.5, z: middle, rx: Math.PI / 2});
    for (const [paint, y, high] of [[stripe, 1.7, 0.7], [cream, 0.9, 0.25]]) for (const off of [-half * 0.05, half * 2.25]) bin.add(box(0.2, high, long), paint, {x: x + off, y, z: middle});
    for (let z = BACK + 4; z < FRONT; z += 8) {
      bin.add(ball(0.42, 12, 8), bulbList[Math.floor((z - BACK) / 8) % 3], {x: x - half * 0.2, y: 2.7, z});
      bin.add(lathe([[0.7, 0], [0.5, 0.3], [0.42, 1.2], [0.55, 1.5], [0.001, 2]], 14), brass, {x: x + half * 0.2, y: 3.6, z: z + 4});
    }
    for (let z = BACK + 10; z < FRONT; z += 24) bin.add(ball(1.5, 12, 8), bulbList[Math.abs(Math.round(z / 24)) % 3], {x: x + half * 2.6, y: -4, z});
    for (let z = BACK + 20; z < FRONT; z += 40) bin.add(box(0.3, 9, 16, 0.1), chrome, {x: x + half * 2.3, y: -6, z});
  }
  for (const [z, turn] of [[FRONT, 1], [BACK, -1]]) {
    bin.add(box(HALF_WIDE * 2 + 4.4, 16, 2.4, 0.6), wood, {y: -5.4, z: z + turn * 1.2});
    bin.add(can(0.5, 0.5, HALF_WIDE * 2 + 4, 20), chrome, {y: 2.9, z, rz: Math.PI / 2});
    for (let x = -HALF_WIDE; x <= HALF_WIDE; x += 12) bin.add(ball(1.3, 12, 8), bulbList[Math.abs(x / 12) % 3 | 0], {x, y: -3, z: z + turn * 2.6});
  }
  bin.finish(group);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(20, 4.4), new THREE.MeshBasicMaterial({color: 0xb0b0b0, map: picture(1024, 225, (pen, wide, high) => {
    pen.fillStyle = "#0d6e78"; pen.fillRect(0, 0, wide, high);
    pen.strokeStyle = "#f4e6c4"; pen.lineWidth = 14; pen.strokeRect(14, 14, wide - 28, high - 28);
    letters(pen, "HIT THE LIGHTS", wide / 2, high / 2 + 6, high * 0.5, wide * 0.85, {colour: "#f8efd8", edge: "#8e1226"});
  })}));
  board.position.set(0, 4.6, FRONT + 0.2);
  board.rotation.y = Math.PI;
  group.add(board);
  return group;
}

// The table's lamps: round, set beside the road, each with a column of light for its band
export function buildEqualizer(song) {
  const spotList = [];
  const spot = new THREE.Vector3();
  for (let quarter = 0; quarter < QUARTERS; quarter += 1) {
    for (let number = 0; number < BANDS; number += 1) {
      const along = (number + 0.5) / BANDS * 10;
      readLoop(quarter, along, spot);
      const way = readWay(quarter, along);
      const off = (number % 2 ? 1 : -1) * 3.4;
      spotList.push({x: spot.x - way.z * off, y: spot.y + 0.06, z: spot.z + way.x * off, band: number / (BANDS - 1)});
    }
  }
  for (let number = 0; number < 96; number += 1) {
    spotList.push({x: (number % 2 ? 1 : -1) * 8.6, y: 0.06, z: AVENUE[0] - Math.floor(number / 2) * 5.4, band: (Math.floor(number / 2) * 5 % 48) / 47});
  }
  const count = spotList.length;
  const geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1, true).translate(0, 0.5, 0);
  const column = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying float vHigh; varying vec3 vColour, vSide, vLook;
      void main() { vHigh = position.y; vColour = instanceColor; vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vSide = normalMatrix * mat3(instanceMatrix) * normal; vLook = -seen.xyz; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `varying float vHigh; varying vec3 vColour, vSide, vLook;
      void main() {
        float face = abs(dot(normalize(vSide), normalize(vLook)));
        float steps = smoothstep(0.1, 0.28, fract(vHigh * 7.0)) * 0.55 + 0.45;
        float shine = pow(face, 1.8) * (1.0 - vHigh * 0.8) * steps * smoothstep(1.0, 0.9, vHigh) * smoothstep(5.0, 24.0, length(vLook));
        gl_FragColor = vec4(vColour * shine * 0.65, 1.0);
      }`}), count);
  const cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.52, 0.56, 0.1, 18), new THREE.MeshBasicMaterial(), count);
  const rim = new THREE.InstancedMesh(new THREE.TorusGeometry(0.64, 0.11, 8, 24).rotateX(Math.PI / 2), metal(0xd8b060, 0.2), count);
  const holder = new THREE.Object3D();
  const colour = new THREE.Color();
  spotList.forEach((item, number) => {
    item.tint = new THREE.Color().setHSL((0.92 + item.band * 0.62) % 1, 0.95, 0.55);
    holder.position.set(item.x, item.y, item.z);
    holder.scale.set(1, 1, 1);
    holder.updateMatrix();
    cap.setMatrixAt(number, holder.matrix);
    rim.setMatrixAt(number, holder.matrix);
    cap.setColorAt(number, item.tint);
    column.setColorAt(number, item.tint);
  });
  for (const mesh of [column, cap, rim]) mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(column, cap, rim);
  group.show = (t, car) => {
    const bands = song.bandsAt(t);
    spotList.forEach((item, number) => {
      const level = bands[Math.floor(item.band * (bands.length - 1))] ** 1.4;
      const near = car ? clamp((Math.hypot(item.x - car.x, item.z - car.z) - 3) / 8, 0.12, 1) : 1;
      holder.position.set(item.x, item.y, item.z);
      holder.scale.set(1, 0.2 + level * 6.5 * near, 1);
      holder.updateMatrix();
      column.setMatrixAt(number, holder.matrix);
      cap.setColorAt(number, colour.copy(item.tint).multiplyScalar(0.35 + level * 1.7));
    });
    column.instanceMatrix.needsUpdate = true;
    cap.instanceColor.needsUpdate = true;
  };
  return group;
}

// Towers along both walls and along the main street: the second equalizer stands in their windows
export function buildTowers(song, random) {
  const spotList = [];
  const add = (x, z, turn) => {
    const number = spotList.length;
    spotList.push({kind: TALL_KINDS[(number * 3 + Math.floor(random() * 2)) % TALL_KINDS.length], x, z, turn, size: 0.93 + random() * 0.14, tall: 0.75 + random() * 0.5,
                   band: (Math.floor((z - BACK) / 9.4) * 5 + (x > 0 ? 17 : 0)) % 40 / 39});
  };
  for (let z = BACK + 7; z < FRONT - 4; z += 9.4) {
    for (const half of [-1, 1]) {
      add(half * (52 + random() * 2.5), z + random() * 1.5, -half * Math.PI / 2);
      if (z < AVENUE[0] + 4) add(half * (20 + random() * 2.5), z + 1 + random() * 1.5, -half * Math.PI / 2);
      if (z < AVENUE[0] + 4 && random() < 0.8) add(half * (31 + random() * 9), z + 3, -half * Math.PI / 2);
    }
  }
  const group = buildHouses(spotList, random);
  return {group, show: (t) => group.show(song.bandsAt(t))};
}

// Houses, street lamps and trees wherever the table has room. Every house turns its front to the nearest road
export function buildTown(random, findRoad, takenList) {
  const pools = [];
  const houseList = [];
  const postList = [];
  const treeList = [];
  const isFree = (x, z, radius) => takenList.every((other) => Math.hypot(other.x - x, other.z - z) > other.radius + radius);
  for (let z = AVENUE[0] + 7; z < FRONT - 5; z += 7.4) {
    for (let x = -44; x <= 45; x += 7.4) {
      const [px, pz] = [x + random() * 1.4 - 0.7, z + random() * 1.4 - 0.7];
      const road = findRoad(px, pz);
      if (road > 9.8 && isFree(px, pz, 3) && random() < 0.88) {
        const turnList = Array.from({length: 8}, (_, number) => number * Math.PI / 4);
        const turn = turnList.reduce((best, at) => (findRoad(px + Math.sin(at) * 5, pz + Math.cos(at) * 5) < findRoad(px + Math.sin(best) * 5, pz + Math.cos(best) * 5) ? at : best), 0);
        houseList.push({kind: LOW_KINDS[Math.floor(random() * LOW_KINDS.length)], x: px, z: pz, turn: turn + (random() - 0.5) * 0.2, size: 0.82 + random() * 0.16, tall: 0.82 + random() * 0.3});
      } else if (road > 6.4 && isFree(px, pz, 1.2) && random() < 0.55) (random() < 0.55 ? postList : treeList).push({x: px, z: pz, size: 0.8 + random() * 0.4});
    }
  }
  for (let z = AVENUE[0]; z > AVENUE[1]; z -= 13) for (const x of [-10.6, 10.6]) postList.push({x, z, size: 1.1});
  const group = new THREE.Group();
  const houses = buildHouses(houseList, random);
  group.add(houses);
  for (const house of houseList) pools.push({x: house.x + Math.sin(house.turn) * 3.5, z: house.z + Math.cos(house.turn) * 3.5, radius: 4.5, colour: 0xffa040, power: 0.5});
  const holder = new THREE.Object3D();
  const addMany = (list, geometry, material) => {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((item, number) => {
      holder.position.set(item.x, 0, item.z);
      holder.rotation.set(0, (number * 2.4) % 6.28, 0);
      holder.scale.setScalar(item.size);
      holder.updateMatrix();
      mesh.setMatrixAt(number, holder.matrix);
    });
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const post = buildBin();
  const iron = metal(0x2a4a58, 0.4);
  post.add(lathe([[0.3, 0], [0.2, 0.25], [0.11, 0.5], [0.075, 3.9], [0.13, 4.0], [0.001, 4.05]], 10), iron);
  post.add(lathe([[0.12, 4.05], [0.34, 4.5], [0.001, 4.52]], 12), iron, {y: 0.45});
  addMany(postList, post.finish(new THREE.Group()).children[0].geometry, iron);
  addMany(postList, ball(0.25, 12, 10).translate(0, 4.55, 0), lamp(0xffd590, 2.4));
  const leaves = buildBin();                                 // a crown of many small leaves, thick in clumps
  const leaf = new THREE.CircleGeometry(0.2, 5);
  const green = matte(0x1f6a52, {roughness: 0.6, side: THREE.DoubleSide});
  for (let clump = 0; clump < 11; clump += 1) {
    const middle = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(0.75);
    for (let number = 0; number < 46; number += 1) {
      const off = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(0.62 * (0.6 + random() * 0.4));
      leaves.add(leaf, green, {x: middle.x + off.x, y: 2.5 + middle.y * 0.85 + off.y, z: middle.z + off.z, rx: random() * 6, ry: random() * 6});
    }
  }
  addMany(treeList, can(0.14, 0.2, 1.6, 8).translate(0, 0.8, 0), matte(0x4a3020));
  addMany(treeList, leaves.finish(new THREE.Group()).children[0].geometry, green);
  for (const item of postList) pools.push({x: item.x, z: item.z, radius: 9, colour: 0xffc878, power: 0.85});
  // what a camera must pass over: {x, z, radius, high}
  const obstacles = [...houseList.map((item) => ({x: item.x, z: item.z, radius: 3.4 * item.size, high: houses.highOf(item)})),
                     ...treeList.map((item) => ({x: item.x, z: item.z, radius: 1.5 * item.size, high: 4 * item.size})),
                     ...postList.map((item) => ({x: item.x, z: item.z, radius: 0.5, high: 5 * item.size}))];
  return {group, pools, obstacles, show: (bands) => houses.show(bands)};
}

// Score signs as big as houses, up on two masts over the roofs: brass drums that count up on the kicks
export function buildScoreSigns(song, spotList) {
  const digits = picture(96, 960, (pen) => {
    for (let digit = 0; digit < 10; digit += 1) {
      pen.fillStyle = digit % 2 ? "#efe3c0" : "#f7eed4"; pen.fillRect(0, digit * 96, 96, 96);
      pen.fillStyle = "#8a6a30"; pen.fillRect(0, digit * 96, 96, 3);
      pen.save(); pen.translate(48, digit * 96 + 48); pen.rotate(Math.PI / 2);
      letters(pen, String(digit), 0, 3, 84, 90, {colour: "#1a1430"});
      pen.restore();
    }
  });
  const drumShape = new THREE.CylinderGeometry(2.6, 2.6, 2.7, 48, 1, true);
  const uvs = drumShape.attributes.uv;
  for (let index = 0; index < uvs.count; index += 1) { const [u, v] = [uvs.getX(index), uvs.getY(index)]; uvs.setXY(index, v, 1 - u); }
  drumShape.rotateZ(Math.PI / 2);
  const drumPaint = new THREE.MeshStandardMaterial({map: digits, roughness: 0.4, emissiveMap: digits, emissive: 0xffffff, emissiveIntensity: 0.62});
  const group = new THREE.Group();
  const brass = metal(0xd9a040, 0.2);
  const teal = gloss(0x12606a);
  const red = gloss(0xb8182c);
  const word = new THREE.MeshBasicMaterial({color: 0xd0d0d0, map: picture(1024, 160, (pen) => {
    pen.fillStyle = "#3a0c28"; pen.fillRect(0, 0, 1024, 160);
    letters(pen, "S C O R E", 512, 86, 120, 900, {colour: "#ffd66a", edge: "#b01830"});
  })});
  const drumList = [];
  const bulbSets = [[], []];
  const bulbPaints = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()];
  for (const {x, z, turn = 0, size = 1} of spotList) {
    const own = new THREE.Group();
    own.scale.setScalar(size);
    const bin = buildBin();
    for (const side of [-10, 10]) {
      for (const deep of [-0.8, 0.8]) bin.add(bar([side * 1.2, 0, deep * 2], [side, 14, deep], 0.35, 10), teal);
      for (let y = 1.5; y < 13; y += 3.4) bin.add(bar([side * 1.17, y, 1.4], [side * 1.02, y + 3, -1.2], 0.12, 6), brass);
    }
    for (const y of [14.2, 21.4]) bin.add(box(22, 0.8, 3.4, 0.3), red, {y});
    for (const side of [-10.6, 10.6]) bin.add(box(1, 7.2, 3.4, 0.3), red, {x: side, y: 17.8});
    bin.add(box(20.4, 6.4, 0.3), teal, {y: 17.8, z: -1.4});
    bin.add(box(13, 2.9, 0.6, 0.2), red, {y: 23.3});
    for (let number = 0; number <= 40; number += 1) {
      const share = number / 40;
      for (const y of [14.2, 21.9]) bin.add(ball(0.24, 8, 6), bulbPaints[number % 2], {x: -10.6 + share * 21.2, y, z: 1.75});
    }
    bin.finish(own, {isShadowed: false});
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 2.4), word);
    sign.position.set(0, 23.3, 0.32);
    own.add(sign);
    for (let number = 0; number < 6; number += 1) {
      const drum = new THREE.Mesh(drumShape, drumPaint);
      drum.position.set((number - 2.5) * 3.2, 17.8, 0);
      own.add(drum);
      drumList.push({drum, place: 5 - number});
    }
    own.position.set(x, 0, z);
    own.rotation.y = turn;
    group.add(own);
  }
  group.show = (t, beatNumber) => {
    let count = 0;
    let last = -9;
    for (const hit of song.kicks) {
      if (hit.t > t) break;
      count += 1;
      last = hit.t;
    }
    const value = (count - 1 + clamp((t - last) / 0.18)) * 370 + 120;
    bulbPaints.forEach((paint, number) => paint.color.set(0xffd070).multiplyScalar((number + beatNumber) % 2 ? 2.4 : 0.4));
    for (const {drum, place} of drumList) {
      const unit = 10 ** place;
      const share = value / unit;
      const digit = Math.floor(share) % 10;
      const roll = place === 0 ? share % 1 : clamp((share % 1 - 1 + 1 / unit * 10) * unit / 10);
      drum.rotation.x = -((digit + roll + 0.5) / 10) * Math.PI * 2 + Math.PI / 2;
    }
  };
  return group;
}

// The one shop with the artist's name: a record shop with a big enamel sign in a frame of bulbs. Its front is +z
export function buildNameShop() {
  const bin = buildBin();
  const wall = matte(0x2a2650, {roughness: 0.8});
  const trim = gloss(0xf4e6c4);
  const red = gloss(0xb8182c);
  const bulb = lamp(0xffd070, 2);
  bin.add(box(10.6, 7.6, 3.6, 0.2), wall, {y: 3.8, z: -1.9});
  bin.add(box(11.2, 0.4, 4.2, 0.12), trim, {y: 7.75, z: -1.9});
  bin.add(box(11, 0.3, 0.6, 0.1), trim, {y: 3.45});
  for (const x of [-3.4, 3.4]) {
    bin.add(box(3, 2.4, 0.1), lamp(0xffb060, 0.7), {x, y: 1.6, z: -0.08});
    for (const at of [-0.75, 0.75]) { bin.add(can(0.62, 0.62, 0.06, 28), matte(0x0a0a10), {x: x + at, y: 1.5, z: 0, rx: Math.PI / 2}); bin.add(can(0.2, 0.2, 0.08, 16), red, {x: x + at, y: 1.5, z: 0, rx: Math.PI / 2}); }
    for (const at of [-1.55, 0, 1.55]) bin.add(box(0.1, 2.5, 0.16), trim, {x: x + at, y: 1.6, z: 0.02});
  }
  bin.add(box(1.7, 2.8, 0.14, 0.05), red, {y: 1.4, z: -0.02});
  bin.add(ball(0.09, 10, 8), bulb, {x: 0.6, y: 1.4, z: 0.12});
  for (let number = 0; number < 14; number += 1) bin.add(new THREE.BoxGeometry(0.74, 0.07, 1.3), number % 2 ? trim : red, {x: -4.81 + number * 0.74, y: 3.2, z: 0.55, rx: 0.4});
  for (let x = -4.8; x <= 4.81; x += 0.6) for (const y of [4.1, 6.9]) bin.add(ball(0.11, 8, 6), bulb, {x, y, z: 0.12});
  for (let y = 4.55; y < 6.8; y += 0.56) for (const x of [-4.8, 4.8]) bin.add(ball(0.11, 8, 6), bulb, {x, y, z: 0.12});
  const group = bin.finish(new THREE.Group());
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.3, 2.55), new THREE.MeshBasicMaterial({color: 0xd4d4d4, map: picture(1024, 280, paintName)}));
  sign.position.set(0, 5.5, 0.04);
  group.add(sign);
  return group;
}

function paintName(pen, wide, high) {
  pen.fillStyle = "#0d6e78"; pen.fillRect(0, 0, wide, high);
  pen.strokeStyle = "#f4e6c4"; pen.lineWidth = 12; pen.strokeRect(12, 12, wide - 24, high - 24);
  letters(pen, "PJ ABSI", wide / 2, high / 2 + 8, high * 0.72, wide * 0.86, {colour: "#fff6dc", edge: "#8e1226"});
}
