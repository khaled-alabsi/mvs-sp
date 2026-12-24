// The table without end: its sky, its cloth of snow hills that falls away into clouds, porcelain, silver, candles, steam
// and the sixty-four crystal glasses that stand full of light as high as their part of the sound.
import * as THREE from "three";
import {buildCrystal, buildFood, buildGlow, buildSoftTexture, NOISE} from "./feast-look.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, mid: {value: new THREE.Color()}, low: {value: new THREE.Color()}, cloud: {value: new THREE.Color()},
                    stars: {value: 1}, time: {value: 0}, flash: {value: 0},
                    moonWay: {value: V(0, 0.4, -1).normalize()}, moonSize: {value: 0}, moonGone: {value: 0},
                    sunWay: {value: V(0, 0.1, -1).normalize()}, sunSize: {value: 0}};
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, mid, low, cloud, moonWay, sunWay; uniform float stars, time, flash, moonSize, moonGone, sunSize; varying vec3 vWay;
      ${NOISE}
      float billow(vec3 p) { float sum = 0.0, much = 0.55; for (int i = 0; i < 5; i++) { sum += noise3(p) * much; p = p * 2.07 + 11.0; much *= 0.52; } return sum; }
      void main() {
        vec3 way = normalize(vWay);
        float up = way.y;
        vec3 colour = mix(low, mid, smoothstep(-0.02, 0.2, up));
        colour = mix(colour, top, smoothstep(0.16, 0.7, up));
        vec3 cell = way * 170.0; vec3 one = floor(cell);
        float star = step(0.985, hash3(one)) * smoothstep(0.32, 0.06, length(fract(cell) - 0.5));
        colour += vec3(0.8, 0.87, 1.0) * star * stars * smoothstep(0.02, 0.2, up) * (1.2 + sin(time * 3.0 + hash3(one.zyx) * 40.0) * 0.7);
        // Banks of whipped cloud along the horizon and thin ones higher, lit from below
        float bank = billow(way * vec3(4.0, 11.0, 4.0) + vec3(time * 0.012, 0.0, 0.0));
        float thick = smoothstep(0.42, 0.68, bank - up * 0.9 + 0.12);
        float lit = billow(way * vec3(4.0, 11.0, 4.0) + vec3(time * 0.012, 0.22, 0.0));
        colour = mix(colour, mix(cloud * 0.45, cloud * 1.3, smoothstep(0.35, 0.65, bank - lit + 0.5)), thick);
        float thin = smoothstep(0.55, 0.85, billow(way * vec3(2.5, 6.0, 2.5) - vec3(time * 0.008, 3.0, 0.0))) * smoothstep(0.05, 0.3, up);
        colour = mix(colour, cloud, thin * 0.45);
        if (moonSize > 0.0) {
          float far = length(way - moonWay) / moonSize;
          float mark = billow(way / moonSize * 1.6);
          if (moonGone < 0.5) {
            float disc = 1.0 - smoothstep(0.96, 1.0, far);
            colour = mix(colour, mix(vec3(1.5, 1.22, 0.75), vec3(0.85, 0.6, 0.35), smoothstep(0.4, 0.66, mark)) * (1.1 - far * far * 0.3), disc);
            colour += vec3(0.5, 0.36, 0.2) * exp(-max(far - 1.0, 0.0) * 1.6) * (1.0 - disc);
          } else {
            // Where the moon hung: a bite out of the sky, its edge in scallops, the next sky glowing behind it
            vec3 off = way - moonWay;
            float round_ = atan(off.y, off.x);
            // Seven round teeth marks, as a bite leaves them
            float edge = 0.95 + abs(sin(round_ * 7.0)) * 0.11 + sin(round_ * 2.0 + 1.0) * 0.05;
            float inside = 1.0 - smoothstep(edge - 0.02, edge, far);
            float veil = billow(way * 20.0 + vec3(0.0, time * 0.1, 0.0));
            float low_ = clamp(0.5 - off.y / moonSize * 0.6, 0.0, 1.0);
            vec3 next = mix(vec3(0.008, 0.0, 0.03), vec3(0.3, 0.035, 0.18), low_ * low_ * low_) + vec3(0.12, 0.02, 0.11) * smoothstep(0.45, 0.75, veil) * low_;
            next += vec3(1.0, 0.9, 1.0) * step(0.97, hash3(floor(way * 420.0)));
            colour = mix(colour, next, inside);
            // The broken edge: the thickness of the sky, bright where it was bitten through, dark behind it
            float lip = smoothstep(edge - 0.08, edge - 0.045, far) * inside;
            colour = mix(colour, vec3(1.25, 0.8, 0.45) * (0.7 + noise3(way * 300.0) * 0.6), lip);
            colour *= 1.0 - (1.0 - inside) * (1.0 - smoothstep(edge, edge + 0.14, far)) * 0.75;
            // Crumbs of sky that break off and fall
            vec2 flat_ = vec2(off.x, off.y) / moonSize;
            for (int i = 0; i < 18; i++) {
              float one = float(i);
              float age = fract(time * (0.16 + hash3(vec3(one, 2.0, 0.0)) * 0.2) + hash3(vec3(one, 5.0, 0.0)));
              vec2 at = vec2((hash3(vec3(one, 1.0, 0.0)) - 0.5) * 1.8 + sin(age * 6.0 + one) * 0.1, -0.8 - age * age * 2.8);
              vec2 to = flat_ - at;
              float turn = atan(to.y, to.x) + one + time * 2.0;
              float size = (0.05 + hash3(vec3(one, 3.0, 0.0)) * 0.11) * (1.0 - age * 0.5) * (0.8 + abs(sin(turn * 2.0)) * 0.45);
              float crumb = (1.0 - smoothstep(size * 0.8, size, length(to))) * (1.0 - age) * step(dot(way, moonWay), 1.1) * step(0.0, dot(way, moonWay));
              colour = mix(colour, mix(vec3(1.5, 0.95, 0.6), vec3(0.3, 0.14, 0.4), smoothstep(-0.3, 0.6, to.y / size)), crumb);
            }
          }
        }
        if (sunSize > 0.0) {
          float far = length(way - sunWay) / sunSize;
          // The sun has a small bite missing in it
          float bite = 1.0 - smoothstep(0.42, 0.46, length(way - sunWay - vec3(sunSize * 0.72, sunSize * 0.66, 0.0)) / sunSize
                                          - abs(sin(atan(way.y - sunWay.y - sunSize * 0.66, way.x - sunWay.x - sunSize * 0.72) * 6.0)) * 0.05);
          float disc = (1.0 - smoothstep(0.97, 1.0, far)) * (1.0 - bite);
          colour = mix(colour, vec3(1.6, 0.85, 0.16), disc);
          colour += vec3(0.8, 0.32, 0.08) * exp(-max(far - 1.0, 0.0) * 1.8) * 0.45 * (1.0 - disc) * (1.0 - bite);
        }
        gl_FragColor = vec4(colour * (1.0 + flash), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {mesh, uniforms};
}

// The height of the cloth: flat where the plates stand, creased, then snow hills that fall away into the clouds
export function findClothHeight(x, z) {
  const far = Math.hypot(x, z);
  const crease = Math.sin(x * 0.19 + Math.sin(z * 0.11) * 2) * Math.sin(z * 0.16 + x * 0.05) * 0.16 + Math.sin((x + z) * 0.47) * 0.035;
  const hills = Math.max(0, Math.min(1, (far - 52) / 40));
  const wave = Math.sin(x * 0.047 + 1.3) * Math.cos(z * 0.039) * 7 + Math.sin(x * 0.021 - z * 0.027) * 8 + 4;
  const fall = Math.pow(Math.max(0, far - 130) / 90, 2) * 30;
  return crease + wave * hills * hills - fall - 0.14;
}

export function buildCloth(bites) {
  const geometry = new THREE.PlaneGeometry(520, 520, 240, 240).rotateX(-Math.PI / 2);
  const place = geometry.attributes.position;
  for (let i = 0; i < place.count; i += 1) place.setY(i, findClothHeight(place.getX(i), place.getZ(i)));
  geometry.computeVertexNormals();
  // A woven damask border of flowers and lines
  const edge = {value: 1000};
  const material = buildFood(bites, "cloth", {colour: 0x8d9ccc, rough: 0.88, coat: 0, inside: 0xb8b4c8, sheen: 0.5, sheenColor: 0x6078c0, lamp: edge});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.userData.edge = edge;
  return mesh;
}

// The clouds the table ends in
export function buildCloudSea(random, soft) {
  const group = new THREE.Group();
  const materialList = [0, 1].map(() => new THREE.SpriteMaterial({map: soft, color: 0x8090d0, transparent: true, opacity: 0.55, depthWrite: false}));
  for (let number = 0; number < 130; number += 1) {
    const sprite = new THREE.Sprite(materialList[number % 2]);
    const turn = random() * Math.PI * 2;
    const far = 150 + random() * 170;
    sprite.position.set(Math.cos(turn) * far, -20 + random() * 16, Math.sin(turn) * far);
    sprite.scale.set(45 + random() * 60, 18 + random() * 20, 1);
    group.add(sprite);
  }
  // A bed of cloud just under the table's end, for the views from far off. Its measures are in shares of the table's reach
  const bed = new THREE.Group();
  const bedList = [0xffffff, 0xd8c8ff].map((colour) => new THREE.SpriteMaterial({map: soft, color: colour, transparent: true, opacity: 0.5, depthWrite: false}));
  for (let number = 0; number < 260; number += 1) {
    const sprite = new THREE.Sprite(bedList[number % 2]);
    const turn = random() * Math.PI * 2;
    const far = 1.02 + Math.pow(random(), 1.4) * 1.5;
    sprite.position.set(Math.cos(turn) * far, -0.04 - random() * 0.16, Math.sin(turn) * far);
    sprite.scale.set(0.45 + random() * 0.6, 0.18 + random() * 0.22, 1);
    bed.add(sprite);
  }
  const white = new THREE.Color(0xffffff);
  return {group, bed, colour(lower, upper) {
    materialList[0].color.set(lower);
    materialList[1].color.set(upper);
    bedList[0].color.set(upper).lerp(white, 0.55);
    bedList[1].color.set(lower).lerp(white, 0.3);
  }};
}

export function buildPlate(radius, tableware, {rim = "gold", deep = 0, glaze = "porcelain"} = {}) {
  const group = new THREE.Group();
  const outline = [[0, 0.2], [radius * 0.6, 0.2 - deep * 0.02], [radius * 0.72, 0.3], [radius * 0.9, 0.8 + deep], [radius, 0.98 + deep],
                   [radius * 1.005, 0.86 + deep], [radius * 0.92, 0.6 + deep], [radius * 0.7, 0.02], [radius * 0.62, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  // The outline runs from the middle outwards on top and back below, so it is turned round to face out
  const body = new THREE.Mesh(new THREE.LatheGeometry(outline.reverse(), 96), tableware[glaze]);
  body.receiveShadow = true;
  group.add(body);
  for (const [share, lift, thick] of [[0.992, 0.99 + deep, 0.13], [0.905, 0.83 + deep, 0.05], [0.72, 0.31, 0.045]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * share, thick, 10, 120), tableware[rim]);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = lift;
    group.add(ring);
  }
  return group;
}

function extrudeFlat(shape, thick) {
  // Drawn in x and y with its length along y; laid flat with its length along -z and its top up
  return new THREE.ExtrudeGeometry(shape, {depth: thick, bevelEnabled: true, bevelThickness: thick * 0.6, bevelSize: thick * 0.45, bevelSegments: 3, curveSegments: 24})
    .rotateX(-Math.PI / 2);
}

// A handle from y = 0 (its end) to y = `to`, waisted and then widening to a round end
function drawHandle(shape, to) {
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.9, 0.05, 0.85, 1.6, 0.5, 2.6);
  shape.bezierCurveTo(0.22, 3.6, 0.22, to - 1.6, 0.3, to);
}

// Fork, spoon and knife, each about 13 long, its end at the middle of the group and its working end towards -z
export function buildFork(material, engraved = false) {
  const shape = new THREE.Shape();
  drawHandle(shape, 7.4);
  shape.bezierCurveTo(0.45, 8.4, 1.25, 8.5, 1.28, 9.7);
  for (let tine = 0; tine < 4; tine += 1) {
    const right = 1.28 - tine * 0.705;
    shape.lineTo(right - 0.02, 11.6);
    shape.quadraticCurveTo(right - 0.2, 13.4, right - 0.22, 13.4);
    shape.quadraticCurveTo(right - 0.44, 12.4, right - 0.44, 9.9);
    if (tine < 3) shape.quadraticCurveTo(right - 0.57, 9.5, right - 0.69, 9.9);
  }
  shape.bezierCurveTo(-1.25, 8.5, -0.45, 8.4, -0.3, 7.4);
  shape.bezierCurveTo(-0.22, 5.8, -0.22, 3.6, -0.5, 2.6);
  shape.bezierCurveTo(-0.85, 1.6, -0.9, 0.05, 0, 0);
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(extrudeFlat(shape, 0.18), material);
  mesh.castShadow = true;
  group.add(mesh);
  if (engraved) group.add(buildEngraving());
  return group;
}

export function buildKnife(material) {
  const shape = new THREE.Shape();
  drawHandle(shape, 6.6);
  shape.lineTo(0.5, 7);
  shape.bezierCurveTo(1.15, 9, 1.1, 12, 0.1, 13.6);
  shape.quadraticCurveTo(-0.5, 12, -0.45, 7);
  shape.lineTo(-0.3, 6.6);
  shape.bezierCurveTo(-0.22, 5, -0.22, 3.6, -0.5, 2.6);
  shape.bezierCurveTo(-0.85, 1.6, -0.9, 0.05, 0, 0);
  const mesh = new THREE.Mesh(extrudeFlat(shape, 0.14), material);
  mesh.castShadow = true;
  return new THREE.Group().add(mesh);
}

export function buildSpoon(material, engraved = false) {
  const shape = new THREE.Shape();
  drawHandle(shape, 8.6);
  shape.quadraticCurveTo(0.7, 9.4, 0.5, 9.8);
  shape.lineTo(-0.5, 9.8);
  shape.quadraticCurveTo(-0.7, 9.4, -0.3, 8.6);
  shape.bezierCurveTo(-0.22, 7, -0.22, 3.6, -0.5, 2.6);
  shape.bezierCurveTo(-0.85, 1.6, -0.9, 0.05, 0, 0);
  const group = new THREE.Group();
  const handle = new THREE.Mesh(extrudeFlat(shape, 0.18), material);
  // The bowl: the lower part of a ball, long and shallow, with a rolled edge
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), material);
  bowl.scale.set(1.75, 1.0, 2.5);
  bowl.position.set(0, 0.25, -11.9);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 8, 64), material);
  edge.scale.set(1.75 * 0.998, 2.5 * 0.998, 1.6);
  edge.rotation.x = Math.PI / 2;
  edge.position.set(0, 0.19, -11.9);
  handle.castShadow = bowl.castShadow = true;
  group.add(handle, bowl, edge);
  if (engraved) group.add(buildEngraving());
  return group;
}

// The maker's letters, cut into the broad end of a handle
function buildEngraving() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 160});
  const pen = canvas.getContext("2d");
  pen.font = "700 100px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineJoin = "round";
  // Dark letters on a plate of dull gold let into the silver, so that they read on a small screen
  pen.fillStyle = "#c89438";
  pen.beginPath();
  pen.roundRect(14, 20, 484, 120, 60);
  pen.fill();
  pen.fillStyle = "#1c0c02";
  pen.fillText("PJ ABSI", 256, 84);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.84), new THREE.MeshBasicMaterial({map: texture, transparent: true, depthWrite: false}));
  mesh.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  mesh.position.set(0, 0.32, -2.1);
  return mesh;
}

// A flame of light with a torn edge: two crossed cards
function buildFlame(seed) {
  const uniforms = {time: {value: 0}, seed: {value: seed}, strength: {value: 1}};
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time, seed, strength; varying vec2 vUv;
      ${NOISE}
      void main() {
        float y = vUv.y;
        float lean = (noise3(vec3(y * 3.0 - time * 4.0, seed, 0.0)) - 0.5) * 0.45 * y;
        float wide = 0.36 * sqrt(clamp(sin(min(y * 1.35 + 0.12, 1.0) * 3.14159) , 0.0, 1.0)) * (1.0 - y * y * 0.75);
        float tear = noise3(vec3(vUv.x * 7.0, y * 6.0 - time * 7.0, seed)) * 0.13 * y;
        float body = 1.0 - smoothstep(wide * 0.35, wide + 0.01, abs(vUv.x - 0.5 - lean) + tear);
        float heart = (1.0 - smoothstep(0.02, 0.14, abs(vUv.x - 0.5 - lean * 0.6))) * (1.0 - smoothstep(0.15, 0.55, y)) * smoothstep(0.03, 0.15, y);
        vec3 colour = mix(vec3(1.0, 0.62, 0.2), vec3(1.0, 0.22, 0.03), smoothstep(0.25, 0.85, y)) * body * 2.2 + vec3(1.0, 0.95, 0.75) * heart * 2.2;
        colour += vec3(0.1, 0.25, 1.0) * body * (1.0 - smoothstep(0.0, 0.18, y));
        gl_FragColor = vec4(colour * strength * (1.0 - smoothstep(0.86, 1.0, y)) * smoothstep(0.0, 0.05, y), 1.0);
      }`,
  });
  const group = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  for (const turn of [0, Math.PI / 2]) {
    const card = new THREE.Mesh(geometry, material);
    card.rotation.y = turn;
    group.add(card);
  }
  return {group, uniforms};
}

// A candle as high as a tower, in a silver holder, with wax that has run down it
export function buildCandle(height, radius, tableware, soft, random) {
  const group = new THREE.Group();
  const wax = new THREE.MeshPhysicalMaterial({color: 0xf0e2c4, roughness: 0.45, clearcoat: 0.3, emissive: 0x5a2c0a, emissiveIntensity: 0.35});
  const holder = [[0, 0], [radius * 2.6, 0], [radius * 2.5, 0.35], [radius * 1.2, 0.8], [radius * 0.55, 1.4], [radius * 0.75, 2.2], [radius * 0.45, 2.9],
                  [radius * 1.6, 3.3], [radius * 1.6, 3.6], [0, 3.6]].map(([x, y]) => new THREE.Vector2(x, y));
  const foot = new THREE.Mesh(new THREE.LatheGeometry(holder, 40), tableware.silver);
  const stick = new THREE.Mesh(new THREE.LatheGeometry([[radius, 0], [radius * 0.96, height - 0.3], [radius * 0.82, height], [radius * 0.4, height - 0.45], [0, height - 0.5]]
    .map(([x, y]) => new THREE.Vector2(x, y)), 32), wax);
  stick.position.y = 3.6;
  foot.castShadow = stick.castShadow = true;
  group.add(foot, stick);
  for (let number = 0; number < 9; number += 1) {
    const turn = random() * Math.PI * 2;
    const length = height * (0.08 + random() * 0.4);
    const drip = new THREE.Mesh(new THREE.CapsuleGeometry(radius * (0.1 + random() * 0.09), length, 4, 8), wax);
    drip.position.set(Math.cos(turn) * radius * 0.96, 3.6 + height - length / 2 - 0.35, Math.sin(turn) * radius * 0.96);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.2, 10, 8), wax);
    bead.position.set(drip.position.x, drip.position.y - length / 2, drip.position.z);
    group.add(drip, bead);
  }
  const flame = buildFlame(random() * 20);
  flame.group.position.y = 3.6 + height - 0.45;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({map: soft, color: 0xff8a28, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.45}));
  group.add(flame.group, halo);
  const top = 3.6 + height - 0.45;
  // `level` 0 to 1: how high its part of the sound stands
  group.userData.burn = (t, level) => {
    const tall = radius * (2.2 + level * 4.2);
    flame.uniforms.time.value = t;
    flame.group.scale.set(radius * 1.9, tall, radius * 1.9);
    halo.position.y = top + tall * 0.35;
    halo.scale.setScalar(radius * (6 + level * 7));
    halo.material.opacity = 0.22 + level * 0.3;
  };
  group.userData.top = top;
  group.userData.burn(0, 0.4);
  return group;
}

// The sixty-four glasses. `set(number, foot, size, level, ring)` puts one; `ring` 0 to 1 is the kick that shakes and spills it
export function buildGlasses(count, soft) {
  const outline = [[0.02, 0], [0.62, 0], [0.6, 0.07], [0.14, 0.16], [0.09, 0.4], [0.09, 1.15], [0.2, 1.3], [0.55, 1.55], [0.68, 2.1], [0.65, 2.8], [0.56, 3.3]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const shell = new THREE.InstancedMesh(new THREE.LatheGeometry(outline, 28), buildCrystal(0xaecbff, 0.9), count);
  const lip = new THREE.InstancedMesh(new THREE.TorusGeometry(0.56, 0.028, 6, 32).rotateX(Math.PI / 2).translate(0, 3.3, 0), buildGlow(0x9fb8ee, {opacity: 0.9}), count);
  const fill = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 0.62, 1, 24, 1, false).translate(0, 0.5, 0),
    new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.88}), count);
  const face = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xffffff}), count);
  const dropCount = 7;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff}), count * dropCount);
  const hueList = Array.from({length: count}, (_, number) => {
    const share = number / (count - 1);
    // From amber through rose to mint and blue, low to high
    return [new THREE.Color(1.7, 0.6, 0.06), new THREE.Color(1.6, 0.08, 0.5), new THREE.Color(0.1, 1.35, 0.8), new THREE.Color(0.25, 0.55, 2.0)]
      .reduce((mixed, colour, stop) => mixed.lerp(colour, Math.max(0, 1 - Math.abs(share * 3 - stop))), new THREE.Color(0, 0, 0));
  });
  const spot = new THREE.Object3D();
  const tone = new THREE.Color();
  const put = (mesh, number, x, y, z, sx, sy, sz) => {
    spot.position.set(x, y, z);
    spot.scale.set(sx, sy, sz);
    spot.updateMatrix();
    mesh.setMatrixAt(number, spot.matrix);
  };
  const meshList = [shell, lip, fill, face, drops];
  for (const mesh of meshList) mesh.frustumCulled = false;
  const group = new THREE.Group().add(...meshList);
  group.userData.set = (number, foot, size, level, ring, t) => {
    const [x, y, z] = foot;
    const shake = Math.sin(t * 80 + number) * ring * 0.05 * size;
    put(shell, number, x + shake, y, z, size, size, size);
    put(lip, number, x + shake, y, z, size, size, size);
    const high = 0.12 + Math.max(0, Math.min(1, level)) * 1.78;
    const wide = 0.53 * (high < 0.6 ? 0.8 + high * 0.33 : 1.04);
    put(fill, number, x + shake, y + 1.4 * size, z, wide * size, high * size, wide * size);
    put(face, number, x + shake, y + (1.4 + high) * size + 0.01, z, wide * size, size, wide * size);
    fill.setColorAt(number, tone.copy(hueList[number]).multiplyScalar(0.45 + level * 0.55));
    face.setColorAt(number, tone.copy(hueList[number]).multiplyScalar(1.0 + level).addScalar(0.1));
    for (let drop = 0; drop < dropCount; drop += 1) {
      const age = 1 - ring;
      const turn = drop / dropCount * Math.PI * 2 + number * 2.4;
      const reach = (0.55 + age * (1 + (drop % 3) * 0.4)) * size;
      const rise = (3.3 + Math.sin(Math.min(age * 1.3, 1) * Math.PI) * (0.9 + (drop % 2)) - age * age * 2.6) * size;
      const big = ring > 0.02 && level > 0.45 ? 0.1 * size * Math.min(1, ring * 2.2) : 0;
      put(drops, number * dropCount + drop, x + Math.cos(turn) * reach, y + rise, z + Math.sin(turn) * reach, big, big * 1.5, big);
      drops.setColorAt(number * dropCount + drop, tone.copy(hueList[number]).multiplyScalar(1.4));
    }
  };
  group.userData.finish = () => {
    for (const mesh of meshList) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
  return group;
}

// Steam that rises from hot food and curls
export function buildSteam(spotList, soft, random, {perSpot = 7, height = 11, size = 3, colour = 0xd8dcff, opacity = 0.17} = {}) {
  const group = new THREE.Group();
  const puffList = [];
  for (const [x, y, z] of spotList) {
    for (let number = 0; number < perSpot; number += 1) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: soft, color: colour, transparent: true, depthWrite: false}));
      group.add(sprite);
      puffList.push({sprite, x, y, z, phase: (number + random() * 0.6) / perSpot, seed: random() * 10});
    }
  }
  group.userData.rise = (t, strength = 1) => {
    for (const {sprite, x, y, z, phase, seed} of puffList) {
      const age = (t * 0.22 + phase) % 1;
      sprite.position.set(x + Math.sin(age * 5 + seed + t * 0.4) * age * 1.6, y + age * height, z + Math.cos(age * 4 + seed) * age * 1.2);
      sprite.scale.set(size * (0.35 + age * 1.1), size * (0.6 + age * 1.6), 1);
      sprite.material.opacity = opacity * strength * Math.sin(age * Math.PI);
    }
  };
  return group;
}
