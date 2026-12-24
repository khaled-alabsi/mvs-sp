// The first set of the effect `silentfilm`: a moon of painted wood on a wire, card clouds, a paper steam ship, and a sea of 64 cut wooden
// waves that slide on rails, each as high as its band. Where sound has passed, the moon is the moon and the waves are water with foam.
import * as THREE from "three";
import {alive, ALIVE_GLSL, aliveAt} from "./silentfilm-film.js";
import {brush, canvas, cutout, painted, planks, plyEdge, rope, ropePaint, twoFaced} from "./silentfilm-paint.js";

const ACROSS = 8;
const DEEP = 8;
const WIDE = 24;                 // of the sea
const NEAR = 5.2;
const FAR = -9;

// painted by hand on the disc: seas and craters as a scene painter does them, with no face
function moonPicture(random, isReal) {
  return canvas(1024, 1024, (pen) => {
    pen.fillStyle = isReal ? "#efe6cc" : "#d8d2c0";
    pen.fillRect(0, 0, 1024, 1024);
    brush(pen, random, {colour: isReal ? 0xe8dcb8 : 0xcac4b0, count: 700, wide: 1024, high: 1024, long: 90, thick: 26, wild: 3});
    for (const [x, y, r] of [[360, 330, 190], [640, 420, 130], [470, 660, 160], [700, 700, 90], [250, 560, 80]]) {
      for (let n = 0; n < 90; n += 1) {
        const [a, out] = [random() * 6.3, Math.sqrt(random()) * r];
        pen.fillStyle = isReal ? "rgba(120,112,118,0.16)" : "rgba(110,104,92,0.14)";
        pen.beginPath(); pen.arc(x + Math.cos(a) * out, y + Math.sin(a) * out * 0.85, 14 + random() * 40, 0, 7); pen.fill();
      }
    }
    for (let number = 0; number < (isReal ? 260 : 70); number += 1) {
      const [x, y] = [random() * 1024, random() * 1024];
      const r = 5 + random() ** 3 * (isReal ? 44 : 60);
      pen.lineWidth = r * 0.28;
      pen.strokeStyle = "rgba(255,252,235,0.75)";
      pen.beginPath(); pen.arc(x, y, r, 2.2, 5.6); pen.stroke();
      pen.strokeStyle = "rgba(90,82,70,0.55)";
      pen.beginPath(); pen.arc(x, y, r, -0.9, 2.2); pen.stroke();
    }
    if (!isReal) {
      // the joints of the three boards it is glued of show through the paint
      for (const x of [341, 682]) { pen.fillStyle = "rgba(70,50,30,0.35)"; pen.fillRect(x, 0, 4, 1024); }
      for (let n = 0; n < 26; n += 1) {
        const a = (n / 26) * 6.283;
        pen.fillStyle = "#4a4038"; pen.beginPath(); pen.arc(512 + Math.cos(a) * 478, 512 + Math.sin(a) * 478, 8, 0, 7); pen.fill();
      }
    }
  });
}

// a curling wave cut out of a board
const WAVE = [[-1.9, -1.4], [-1.9, -0.25], [-1.35, 0.05], [-0.75, 0.55], [-0.1, 0.92], [0.55, 0.95], [1.05, 0.66], [1.2, 0.28], [0.98, 0.1], [0.72, 0.22], [0.76, 0.46], [0.48, 0.55], [0.22, 0.32], [0.38, -0.05], [0.95, -0.28], [1.9, -0.25], [1.9, -1.4]];

function wavePicture(random, shade) {
  return canvas(512, 384, (pen) => {
    pen.fillStyle = shade;
    pen.fillRect(0, 0, 512, 384);
    brush(pen, random, {colour: new THREE.Color(shade).getHex(), count: 170, x: -40, wide: 560, high: 384, long: 70, thick: 18, turn: -0.15, wild: 0.5});
    // the foam painted along the curl, as a scene painter does it: the face's own outline in white
    pen.lineCap = "round";
    const toSheet = ([x, y]) => [((x + 1.9) / 3.8) * 512, (1 - (y + 1.4) / 2.36) * 384];
    for (const [width, alpha, down] of [[26, 0.95, 8], [6, 0.75, 34], [4, 0.6, 56]]) {
      pen.strokeStyle = `rgba(244,242,230,${alpha})`;
      pen.lineWidth = width;
      pen.beginPath();
      WAVE.slice(1, 14).forEach((point, n) => { const [x, y] = toSheet(point); pen[n ? "lineTo" : "moveTo"](x, y + down); });
      pen.stroke();
    }
    for (let number = 0; number < 70; number += 1) {
      const [x, y] = toSheet(WAVE[2 + Math.floor(random() * 9)]);
      pen.fillStyle = `rgba(246,244,232,${0.4 + random() * 0.6})`;
      pen.beginPath(); pen.arc(x + (random() - 0.5) * 70, y + 20 + random() * 40, 2 + random() * 6, 0, 7); pen.fill();
    }
  });
}

// the board shows only where no sound has made it water
function dryOnly(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, alive);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("#include <project_vertex>", "#include <project_vertex>\n vSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSpot; ${ALIVE_GLSL}`)
      .replace("#include <map_fragment>", "if (aliveAt(vSpot) > 0.5) discard;\n#include <map_fragment>");
  };
  material.customProgramCacheKey = () => "dryOnly";
  return material;
}

function buildWater() {
  const uniforms = {...alive, heights: {value: new Float32Array(ACROSS * DEEP)}, time: {value: 0}};
  const geometry = new THREE.PlaneGeometry(WIDE + 3, NEAR - FAR + 1.6, 220, 160).rotateX(-Math.PI / 2);
  geometry.translate(0, 0, (NEAR + FAR) / 2);
  const material = new THREE.MeshStandardMaterial({color: 0x0a6a82, roughness: 0.12, metalness: 0.25, envMapIntensity: 1.4});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
      uniform float heights[${ACROSS * DEEP}]; uniform float time; varying vec3 vSpot; varying float vHigh;
      float bandAt_(vec2 p) {
        float x = clamp((p.x / ${WIDE.toFixed(1)} + 0.5) * ${ACROSS}.0 - 0.5, 0.0, ${ACROSS - 1}.0), z = clamp((p.y - ${FAR.toFixed(1)}) / ${(NEAR - FAR).toFixed(1)} * ${DEEP}.0 - 0.5, 0.0, ${DEEP - 1}.0);
        int a = int(x), b = int(z), c = min(a + 1, ${ACROSS - 1}), d = min(b + 1, ${DEEP - 1});
        float fx = fract(x), fz = fract(z);
        return mix(mix(heights[b * ${ACROSS} + a], heights[b * ${ACROSS} + c], fx), mix(heights[d * ${ACROSS} + a], heights[d * ${ACROSS} + c], fx), fz);
      }
      float sea_(vec2 p) {
        float roll = sin(p.y * 2.9 - time * 3.1 + sin(p.x * 0.7) * 1.4);
        return 0.25 + bandAt_(p) * 1.7 * (0.55 + 0.45 * pow(roll * 0.5 + 0.5, 2.0)) + pow(1.0 - abs(sin(p.x * 1.3 + p.y * 0.7 + time * 1.7)), 3.0) * 0.16
             + sin(p.x * 3.7 - time * 2.3 + p.y * 2.1) * 0.05 + sin(p.x * 7.3 + p.y * 5.9 + time * 4.0) * 0.022;
      }`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        vec2 p_ = position.xz; float h_ = sea_(p_);
        objectNormal = normalize(vec3(h_ - sea_(p_ + vec2(0.08, 0.0)), 0.08, h_ - sea_(p_ + vec2(0.0, 0.08))));`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.y = sea_(position.xz); vHigh = transformed.y; vSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform float time; varying vec3 vSpot; varying float vHigh; ${ALIVE_GLSL}
      float chance_(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float soft_(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance_(i), chance_(i + vec2(1, 0)), f.x), mix(chance_(i + vec2(0, 1)), chance_(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        if (aliveAt(vSpot) <= 0.5) discard;
        float foam_ = smoothstep(0.75, 1.5, vHigh + soft_(vSpot.xz * 3.0 + time) * 0.45 - 0.2) * smoothstep(0.25, 0.7, soft_(vSpot.xz * 7.0 - time * 1.5));
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.6 + vHigh * 0.7), vec3(0.85, 0.93, 0.95), foam_);`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.0, 0.09, 0.11) * smoothstep(0.4, 1.6, vHigh);");
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return {mesh, uniforms};
}

export function buildSeaSet(random) {
  const group = new THREE.Group();
  const edge = plyEdge(random);
  const ropes = ropePaint();

  // 1. The moon on its wire
  const moon = new THREE.Group();
  const circle = Array.from({length: 48}, (_, n) => [Math.cos((n / 48) * 6.283) * 2.8, Math.sin((n / 48) * 6.283) * 2.8]);
  const card = cutout(circle, twoFaced(moonPicture(random, false), moonPicture(random, false), {roughness: 0.9}), edge, {deep: 0.4});
  const realMap = moonPicture(random, true);
  const real = new THREE.Mesh(new THREE.SphereGeometry(2.8, 64, 40), new THREE.MeshStandardMaterial({map: realMap, emissiveMap: realMap, emissive: 0xfff0cc, emissiveIntensity: 0.75, roughness: 1, bumpMap: realMap, bumpScale: 2}));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({map: canvas(256, 256, (pen) => {
    const fade = pen.createRadialGradient(128, 128, 50, 128, 128, 128);
    fade.addColorStop(0, "rgba(255,236,180,0.55)"); fade.addColorStop(1, "rgba(255,200,120,0)");
    pen.fillStyle = fade; pen.fillRect(0, 0, 256, 256);
  }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  halo.scale.setScalar(11);
  halo.position.z = -0.6;
  moon.add(card, real, halo, rope([0, 2.8, 0], [0, 14, 0], {thick: 0.035, material: ropes}));
  moon.position.set(5.4, 9.6, -9.5);
  group.add(moon);

  // 2. Card clouds on strings, painted with curls
  const curls = (shade, line) => painted(random, shade, {turn: 0, wild: 0.6, extra: (pen, size) => {
    pen.strokeStyle = line; pen.lineWidth = 9; pen.lineCap = "round";
    for (const [x, y, r] of [[130, 260, 74], [260, 200, 100], [400, 270, 70], [200, 360, 56], [340, 355, 60]]) {
      pen.beginPath(); pen.arc(x, y, r, 3.3, 6.6); pen.arc(x + r * 0.25, y + 6, r * 0.45, 0.3, 4.4); pen.stroke();
    }
  }});
  const cloudPaint = twoFaced(curls(0xc8c4bc, "rgba(90,86,84,0.75)"), curls(0xf2b8c0, "rgba(150,60,110,0.8)"));
  const PUFF = [[-3, -0.7], [-2.7, 0.2], [-1.9, 0.35], [-1.5, 1.1], [-0.5, 1.35], [0.3, 0.95], [1.1, 1.25], [2, 0.8], [2.2, 0.15], [3, -0.1], [2.8, -0.75], [1.4, -0.95], [0, -0.8], [-1.5, -1]];
  const clouds = [[-6.8, 10.4, -11, 1.25], [1.2, 12.2, -12.5, 0.85], [9.8, 7.4, -10.6, 0.9], [-11, 7, -8, 0.7]].map(([x, y, z, size], number) => {
    const own = new THREE.Group();
    own.add(cutout(PUFF, cloudPaint, edge, {deep: 0.14}), rope([-1.6, 1, 0], [-1.6, 12, 0], {thick: 0.02, material: ropes}), rope([1.6, 1, 0], [1.6, 12, 0], {thick: 0.02, material: ropes}));
    own.position.set(x, y, z);
    own.scale.setScalar(size);
    group.add(own);
    return {own, x, y, number};
  });

  // 3. The paper steam ship: a hull with portholes, a deck house, two funnels and their puffs of cotton. No mast, no yard
  const ship = new THREE.Group();
  const hullPaint = (top, bottom, trim) => canvas(1024, 256, (pen) => {
    pen.fillStyle = top; pen.fillRect(0, 0, 1024, 256);
    brush(pen, random, {colour: new THREE.Color(top).getHex(), count: 160, wide: 1024, high: 256, long: 80, thick: 18, turn: 0, wild: 0.2});
    pen.fillStyle = bottom; pen.fillRect(0, 170, 1024, 86);
    pen.fillStyle = trim; pen.fillRect(0, 158, 1024, 14); pen.fillRect(0, 14, 1024, 12);
    for (let x = 90; x < 960; x += 84) {
      pen.fillStyle = trim; pen.beginPath(); pen.arc(x, 92, 24, 0, 7); pen.fill();
      pen.fillStyle = "#1a1a22"; pen.beginPath(); pen.arc(x, 92, 16, 0, 7); pen.fill();
      pen.fillStyle = "#cfe4f0"; pen.beginPath(); pen.arc(x - 5, 86, 5, 0, 7); pen.fill();
    }
  });
  ship.add(cutout([[-2.9, 0.5], [-2.3, -0.7], [2.1, -0.7], [3.3, 0.75], [1.5, 0.55], [-1.5, 0.55]], twoFaced(hullPaint("#4a464a", "#2a282c", "#d8d4c8"), hullPaint("#1c3a6a", "#a8201c", "#f0d890")), edge, {deep: 0.7}));
  const house_ = cutout([[-1.6, 0], [1.3, 0], [1.3, 0.75], [-1.6, 0.75]], twoFaced(hullPaint("#d8d4cc", "#a8a49c", "#5a564e"), hullPaint("#f4ecd8", "#d8b888", "#8a3020")), edge, {deep: 0.5});
  house_.position.y = 0.55;
  ship.add(house_);
  const funnelPaint = twoFaced(painted(random, 0x8a8684, {extra: (pen) => { pen.fillStyle = "#222"; pen.fillRect(0, 0, 512, 90); }}), painted(random, 0xd8442a, {extra: (pen) => { pen.fillStyle = "#181418"; pen.fillRect(0, 0, 512, 90); pen.fillStyle = "#f0e0b0"; pen.fillRect(0, 120, 512, 40); }}));
  const cotton = new THREE.MeshStandardMaterial({color: 0xf4f0ea, roughness: 1, flatShading: true});
  const puffShape = new THREE.IcosahedronGeometry(1, 2);
  const at_ = puffShape.attributes.position;
  for (let number = 0; number < at_.count; number += 1) {
    const by = 1 + 0.22 * Math.sin(at_.getX(number) * 7) * Math.sin(at_.getY(number) * 9 + 1) * Math.sin(at_.getZ(number) * 8 + 2);
    at_.setXYZ(number, at_.getX(number) * by, at_.getY(number) * by, at_.getZ(number) * by);
  }
  puffShape.computeVertexNormals();
  const puffs = [];
  for (const x of [-0.8, 0.5]) {
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.15, 24), funnelPaint);
    funnel.position.set(x, 1.85, 0);
    funnel.rotation.z = 0.1;
    funnel.castShadow = true;
    ship.add(funnel);
    for (let n = 0; n < 3; n += 1) {
      const puff = new THREE.Mesh(puffShape, cotton);
      puff.castShadow = true;
      ship.add(puff);
      puffs.push({puff, x, n});
    }
  }
  group.add(ship);

  // 4. The sea: boards on rails, and the water they become
  const boards = [["#8a8682", "#2a6a9a"], ["#6a6664", "#14507e"], ["#a09c96", "#2a8a96"]].map(([grey, colour]) => dryOnly(new THREE.MeshStandardMaterial({map: wavePicture(random, grey), roughness: 0.8})));
  const rail = planks(random, {colour: 0x5a3a24, boards: 1});
  rail.repeat.set(1, 8);
  const railPaint = new THREE.MeshStandardMaterial({map: rail, roughness: 0.6});
  const waves = [];
  const dryEdge = dryOnly(edge.clone());
  for (let row = 0; row < DEEP; row += 1) {
    const z = FAR + ((row + 0.5) / DEEP) * (NEAR - FAR);
    const track = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 1.5, 0.14, 0.3), dryOnly(railPaint.clone()));
    track.position.set(0, 0.07, z - 0.25);
    track.receiveShadow = true;
    group.add(track);
    for (let n = 0; n < ACROSS; n += 1) {
      const own = cutout(WAVE, boards[(row + n) % 3], dryEdge, {deep: 0.14});
      own.scale.set(0.86, 1, 1);
      group.add(own);
      // the lowest sounds in front and in the middle
      waves.push({own, row, n, z, x: -WIDE / 2 + ((n + 0.5) / ACROSS) * WIDE + (row % 2 ? 0.7 : -0.7), band: ((DEEP - 1 - row) * ACROSS + [6, 4, 2, 0, 1, 3, 5, 7][n]) / (ACROSS * DEEP - 1)});
    }
  }
  const water = buildWater();
  group.add(water.mesh);

  group.show = (t, song, pulse) => {
    const moonAlive = aliveAt(moon.position);
    card.visible = moonAlive < 0.5;
    real.visible = halo.visible = !card.visible;
    real.rotation.y = -1.57 + t * 0.03;
    moon.rotation.z = Math.sin(t * 0.9) * 0.035 + pulse * 0.02;
    moon.position.y = 9.6 + pulse * 0.25;
    for (const {own, x, y, number} of clouds) {
      own.position.set(x + Math.sin(t * 0.3 + number * 2) * 1.1, y + pulse * (number % 2 ? 0.3 : -0.3) + Math.sin(t * 0.8 + number) * 0.12, own.position.z);
      own.rotation.z = Math.sin(t * 0.6 + number) * 0.04;
    }
    const shipX = -13 + ((t * 0.75 + 7) % 26);
    ship.position.set(shipX, 2.05 + Math.sin(t * 2.1) * 0.18 + pulse * 0.2, -3.9);
    ship.rotation.z = Math.sin(t * 1.7) * 0.07;
    for (const {puff, x, n} of puffs) {
      const age = (t * 0.8 + n / 3 + x) % 1;
      puff.position.set(x - age * 1.5, 2.55 + age * 1.7, 0);
      puff.scale.setScalar((0.12 + age * 0.42) * (1 - age ** 5));
    }
    for (const wave of waves) {
      const level = song.bandAt(t, wave.band) ** 1.25;
      water.uniforms.heights.value[wave.row * ACROSS + wave.n] = level * (1 + pulse * 0.3);
      const slide = Math.sin(t * 2.2 + wave.row * 1.9) * 0.55;
      wave.own.position.set(wave.x + slide, 0.25 + level * 1.7 + pulse * 0.1, wave.z);
      wave.own.rotation.z = Math.cos(t * 2.2 + wave.row * 1.9) * 0.05;
    }
    water.uniforms.time.value = t;
  };
  return group;
}
