// The last lighthouse: a rock that goes down as a needle, a tower of fitted stones with deep windows, an iron gallery, a lantern of glass in
// a lattice of slanted iron, a lens of stacked glass rings round the flame, a copper cap. The liquid climbs it in black veins and leaves scars.
import * as THREE from "three";
import {LIQUID, SKY} from "./lighthouse-glsl.js";

export const LAMP_HIGH = 33;
const FOOT = 5.4;                 // where the tower stands on the rock
const WALL_TOP = 29.2;
const WIDE_FOOT = 4.3;
const WIDE_TOP = 2.55;

const wideAt = (high) => WIDE_TOP + (WIDE_FOOT - WIDE_TOP) * Math.pow(1 - Math.min(1, Math.max(0, (high - FOOT) / (WALL_TOP - FOOT))), 1.6);

// One material for every solid part; `kind`: 0 rock, 1 stone wall, 2 iron, 3 copper, 4 dressed stone, 5 wood
function buildSkin(shared, own, kind, tone, more = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {...shared, ...own, uTone: {value: new THREE.Color(tone)}},
    defines: {KIND: kind},
    ...more,
    vertexShader: `varying vec3 vSpot, vNormal_, vLocal;
      void main() {
        vLocal = position;
        vec4 spot = modelMatrix * vec4(position, 1.0);
        vec3 way = normal;
        #ifdef USE_INSTANCING
          spot = modelMatrix * instanceMatrix * vec4(position, 1.0);
          way = mat3(instanceMatrix) * way;
        #endif
        vSpot = spot.xyz;
        vNormal_ = normalize(mat3(modelMatrix) * way);
        gl_Position = projectionMatrix * viewMatrix * spot;
      }`,
    fragmentShader: `${SKY}
      uniform vec3 uTone; uniform float uScar, uClimb, uShade;
      varying vec3 vSpot, vNormal_, vLocal;
      void main() {
        vec3 normal_ = normalize(vNormal_) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 view = normalize(cameraPosition - vSpot);
        vec3 colour = uTone;
        float shine = 0.08, gloss = 18.0;
        float turn = atan(vSpot.x, vSpot.z);
        #if KIND == 0
          float layer = fbm3(vec3(vSpot.x * 0.22, vSpot.y * 1.1 + fbm3(vSpot * 0.3) * 2.0, vSpot.z * 0.22));
          float grain = fbm3(vSpot * 1.7);
          colour *= 0.35 + layer * 1.15 + grain * 0.5;
          normal_ = normalize(normal_ + (vec3(noise3(vSpot * 2.1), noise3(vSpot * 2.1 + 9.0), noise3(vSpot * 2.1 + 21.0)) - 0.5) * 0.85);
          float wet = smoothstep(4.0, 0.2, vSpot.y);
          colour *= 1.0 - wet * 0.55;
          shine = 0.04 + wet * 0.35; gloss = 30.0;
        #endif
        #if KIND == 1
          // Courses of fitted blocks, each with its own shade, and mortar between
          float course = vSpot.y / 0.78;
          float row = floor(course);
          float along = turn / 6.2832 * 26.0 + mod(row, 2.0) * 0.5 + hash1(vec2(row, 3.0)) * 0.3;
          float block = hash1(vec2(row, floor(mod(along, 26.0))));
          float joint = max(smoothstep(0.42, 0.49, abs(fract(course) - 0.5)), smoothstep(0.455, 0.495, abs(fract(along) - 0.5)));
          joint = mix(joint, 0.12, smoothstep(0.02, 0.25, fwidth(course)));
          colour *= 0.72 + block * 0.5 + fbm3(vSpot * 2.4) * 0.28 - 0.14;
          colour *= 1.0 - joint * 0.55;
          float streak = smoothstep(0.45, 0.85, noise3(vec3(turn * 17.0, vSpot.y * 0.22, 1.0)));
          colour *= 1.0 - streak * 0.28;
          colour = mix(colour, vec3(0.09, 0.12, 0.08), smoothstep(10.0, 6.0, vSpot.y) * noise3(vSpot * 0.9) * 0.8);
          normal_ = normalize(normal_ + (vec3(noise3(vSpot * 5.0), noise3(vSpot * 5.0 + 9.0), noise3(vSpot * 5.0 + 21.0)) - 0.5) * 0.35 - vec3(0.0, (fract(course) - 0.5) * joint * 1.2, 0.0));
        #endif
        #if KIND == 2
          colour *= 0.7 + fbm3(vSpot * 3.0) * 0.7;
          colour = mix(colour, vec3(0.2, 0.08, 0.035), smoothstep(0.55, 0.75, fbm3(vSpot * 1.3)) * 0.7);
          shine = 0.8; gloss = 46.0;
        #endif
        #if KIND == 3
          float seam = smoothstep(0.44, 0.49, abs(fract(turn / 6.2832 * 16.0) - 0.5));
          colour = mix(colour, vec3(0.1, 0.24, 0.19), smoothstep(0.38, 0.7, fbm3(vSpot * 1.6)));
          colour *= 1.0 - seam * 0.45;
          shine = 0.55; gloss = 30.0;
        #endif
        #if KIND == 4
          colour *= 0.8 + fbm3(vSpot * 3.0) * 0.4;
        #endif
        #if KIND == 5
          colour *= 0.6 + noise3(vec3(vSpot.x * 9.0, vSpot.y * 0.6, vSpot.z * 9.0)) * 0.8;
          colour *= 1.0 - smoothstep(0.42, 0.49, abs(fract(vLocal.x * 2.2) - 0.5)) * 0.6;
        #endif

        // One strong light from one side, a second colour from the other, the sky from above and the sea's dark from below
        float one = max(dot(normal_, uKeyWay), 0.0);
        float two = max(dot(normal_, uOtherWay), 0.0);
        vec3 light = uKey * one * 1.25 + uOther * two * 0.75 + mix(uFog * 0.5 + 0.012, uHorizon * 0.55 + uZenith * 0.4, normal_.y * 0.5 + 0.5) * 0.85;
        light += vec3(0.75, 0.68, 1.0) * uFlash * (0.5 + 0.5 * normal_.y) * 1.3;
        // The lamp lights what is close to it
        vec3 toLamp = uLamp - vSpot;
        float near_ = length(toLamp);
        light += vec3(1.0, 0.6, 0.24) * uLampPower * max(dot(normal_, toLamp / near_) * 0.7 + 0.3, 0.0) * 9.0 / (4.0 + near_ * near_ * 0.55);
        colour *= light;
        float rim = pow(1.0 - max(dot(normal_, view), 0.0), 3.0);
        colour += (uGlow + uOther * 0.4) * rim * (0.12 + uBeat * 0.12) * (0.4 + shine);
        vec3 half_ = normalize(uKeyWay + view);
        colour += uKey * pow(max(dot(normal_, half_), 0.0), gloss) * shine;
        vec3 ray = reflect(-view, normal_);
        if (shine > 0.2) colour += skyColour(normalize(vec3(ray.x, abs(ray.y), ray.z))) * shine * 0.14;

        // Scars of the parts that are over, and black veins that climb now
        float crawl = fbm3(vec3(turn * 3.1, vSpot.y * 0.34, 3.0));
        float scarTop = 6.0 + uScar * 17.0;
        float scar = smoothstep(0.68, 0.72, crawl + 0.3 * smoothstep(scarTop, FOOT_HIGH, vSpot.y) - 0.34 * smoothstep(scarTop - 4.0, scarTop + 6.0, vSpot.y));
        float vein = 1.0 - smoothstep(0.02, 0.075, abs(fbm3(vec3(turn * 5.0 + noise3(vSpot * 0.6), vSpot.y * 0.19, 11.0)) - 0.5));
        float climbTop = FOOT_HIGH + uClimb * 22.0;
        float black = max(scar * step(0.001, uScar), vein * smoothstep(climbTop + 1.5, climbTop - 3.0, vSpot.y) * step(0.001, uClimb));
        if (KIND >= 1 && black > 0.0) {
          vec3 wet = vec3(0.004, 0.005, 0.01) + skyColour(normalize(vec3(ray.x, abs(ray.y), ray.z))) * 0.22 * (0.3 + rim);
          wet += (0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.62) + rim * 1.4 + crawl * 3.0))) * rim * 0.22;
          colour = mix(colour, wet, black);
        }
        // The shadow of the great wave falls over the tower from its top down
        colour *= 1.0 - 0.7 * uShade * smoothstep(34.0 - uShade * 40.0, 40.0 - uShade * 34.0, vSpot.y);
        gl_FragColor = vec4(mist(colour, vSpot, cameraPosition), 1.0);
      }`.replaceAll("FOOT_HIGH", FOOT.toFixed(1)),
  });
}

// A lathe shape pushed in and out by lumps: the rock and the needle it stands on
function buildRock(random, profile, {round = 150, lump = 1}) {
  const geometry = new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([wide, high]) => new THREE.Vector2(wide, high))).getPoints(150), round);
  const spots = geometry.attributes.position;
  const waves = Array.from({length: 9}, (_, number) => ({turn: 2 + Math.floor(random() * 4) + number, high: 0.1 + random() * (0.2 + number * 0.12), phase: random() * 6.28, power: 0.9 / (1 + number * 0.55)}));
  for (let index = 0; index < spots.count; index += 1) {
    const [x, y, z] = [spots.getX(index), spots.getY(index), spots.getZ(index)];
    const turn = Math.atan2(x, z);
    let push = 0;
    for (const wave of waves) push += Math.asin(Math.sin(turn * wave.turn + y * wave.high * 2.3 + wave.phase + Math.sin(y * 0.6 + wave.phase) * 1.3)) * wave.power * 0.11;
    const ledge = Math.floor(y / 1.7 + Math.sin(turn * 3) * 0.6) % 2 ? 0.05 : -0.05;
    const share = 1 + (push + ledge) * lump * (y > FOOT - 0.4 && y < FOOT + 0.4 ? 0.3 : 1);
    spots.setXYZ(index, x * share, y + Math.sin(turn * 5 + y) * 0.25 * (y < FOOT - 0.5 ? 1 : 0), z * share);
  }
  const rough = geometry.toNonIndexed();
  rough.computeVertexNormals();

  return rough;
}

function paintName() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 128});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#8d8575";
  pen.fillRect(0, 0, 512, 128);
  pen.strokeStyle = "#4a4438";
  pen.lineWidth = 8;
  pen.strokeRect(10, 10, 492, 108);
  pen.font = "bold 70px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "#d8d0ba";
  pen.fillText("PJ  ABSI", 259, 70);
  pen.fillStyle = "#1b1812";
  pen.fillText("PJ  ABSI", 256, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return texture;
}

export function buildTower(shared, random) {
  const own = {uScar: {value: 0}, uClimb: {value: 0}, uShade: {value: 0}, uDim: {value: 1}};
  const group = new THREE.Group();
  const stone = buildSkin(shared, own, 1, 0xc9c2b4);
  const dressed = buildSkin(shared, own, 4, 0x9d968a);
  const iron = buildSkin(shared, own, 2, 0x23262b, {side: THREE.DoubleSide});
  const copper = buildSkin(shared, own, 3, 0x6a4b36);
  const wood = buildSkin(shared, own, 5, 0x3a2418);
  const rockSkin = buildSkin(shared, own, 0, 0x4a4a52);
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const lathe = (points, material, round = 96) => add(new THREE.LatheGeometry(points.map(([wide, high]) => new THREE.Vector2(wide, high)), round), material);
  // Set something on the wall: at a turn round the tower, facing outward
  const onWall = (object, turn, high, out = 0) => {
    const wide = wideAt(high) + out;
    object.position.set(Math.sin(turn) * wide, high, Math.cos(turn) * wide);
    object.rotation.y = turn;
    group.add(object);
    return object;
  };

  // 0. The rock, and under it the needle of stone the whirl lays bare
  add(buildRock(random, [[13, -9], [12.2, -3], [10.6, 0.2], [9.2, 2.2], [7.2, 3.4], [6.6, 4.6], [5.6, 5.3], [0.01, 5.5]], {lump: 1.25}), rockSkin);
  const needle = add(buildRock(random, [[15, -175], [10, -150], [8.5, -105], [8, -62], [8, -32], [12.6, -8], [12.8, -6]], {round: 96, lump: 0.8}), rockSkin);
  for (let number = 0; number < 34; number += 1) {
    const turn = random() * Math.PI * 2;
    const out = 9 + random() * 5.5;
    const boulder = add(new THREE.IcosahedronGeometry(0.7 + random() ** 2 * 2.4, 0), rockSkin, Math.sin(turn) * out, -0.6 + random() * 1.3 + (14 - out) * 0.12, Math.cos(turn) * out);
    boulder.rotation.set(random() * 3, random() * 3, random() * 3);
    boulder.scale.set(1, 0.55 + random() * 0.7, 0.7 + random() * 0.6);
  }

  // 1. The wall of stone with its footing and belts
  lathe([[WIDE_FOOT + 1, FOOT - 0.5], [WIDE_FOOT + 0.85, FOOT + 0.8], [WIDE_FOOT + 0.25, FOOT + 1.1], ...Array.from({length: 24}, (_, number) => {
    const high = FOOT + 1.2 + (WALL_TOP - FOOT - 1.2) * (number / 23);
    return [wideAt(high), high];
  })], stone);
  for (const high of [12.6, 20.4]) lathe([[wideAt(high) - 0.1, high - 0.25], [wideAt(high) + 0.2, high - 0.2], [wideAt(high) + 0.24, high + 0.12], [wideAt(high) - 0.1, high + 0.3]], dressed);
  // Corbels carry the gallery
  lathe([[WIDE_TOP, WALL_TOP - 0.7], [WIDE_TOP + 0.35, WALL_TOP - 0.2], [WIDE_TOP + 0.3, WALL_TOP]], dressed);
  const corbel = new THREE.ExtrudeGeometry(new THREE.Shape([[0, -1], [0.25, -0.9], [0.9, -0.15], [0.95, 0.15], [0, 0.15]].map(([x, y]) => new THREE.Vector2(x, y))), {depth: 0.28, bevelEnabled: false})
    .translate(0, 0, -0.14).rotateY(-Math.PI / 2);
  for (let number = 0; number < 20; number += 1) onWall(new THREE.Mesh(corbel, dressed), (number / 20) * Math.PI * 2, WALL_TOP, -0.04);

  // 2. Windows with arched stone frames and warm glass, and the door with the name over it
  const arch = (wide, high) => {
    const shape = new THREE.Shape();
    shape.moveTo(-wide, 0);
    shape.lineTo(wide, 0);
    shape.lineTo(wide, high);
    shape.absarc(0, high, wide, 0, Math.PI, false);
    shape.lineTo(-wide, 0);
    return shape;
  };
  const frameOf = (wide, high, edge) => {
    const shape = arch(wide + edge, high);
    shape.holes.push(new THREE.Path(arch(wide, high).getPoints(12)));
    return new THREE.ExtrudeGeometry(shape, {depth: 0.42, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1});
  };
  const windows = [];
  const windowFrame = frameOf(0.3, 0.9, 0.22);
  const windowGlass = new THREE.ShapeGeometry(arch(0.3, 0.9), 12);
  [[0.5, 11], [2.6, 15.6], [-1.7, 18.6], [0.9, 23.4], [-2.9, 26], [3.6, 9.5], [-0.6, 25.6]].forEach(([turn, high]) => {
    onWall(new THREE.Mesh(windowFrame, dressed), turn, high, -0.2);
    const warm = new THREE.MeshBasicMaterial({color: new THREE.Color(1.7, 0.82, 0.25)});
    windows.push(warm);
    onWall(new THREE.Mesh(windowGlass, warm), turn, high, 0.03);
    onWall(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.42), dressed), turn, high - 0.08, 0.16);
  });
  const door = new THREE.Group();
  const doorDepth = 0.75;
  const doorFrame = new THREE.Mesh(frameOf(0.85, 1.55, 0.36), dressed);
  const leaf = new THREE.Mesh(new THREE.ShapeGeometry(arch(0.85, 1.55), 14), wood);
  leaf.position.z = 0.3;
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.72, 0.2), [dressed, dressed, dressed, dressed, new THREE.MeshBasicMaterial({map: paintName(), color: 0xb9b0a0}), dressed]);
  sign.position.set(0, 3.45, 0.36);
  const porch = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.3, 1.4), dressed);
  porch.position.set(0, -0.1, 0.2);
  door.add(doorFrame, leaf, sign, porch);
  for (let step = 0; step < 5; step += 1) {
    const stair = new THREE.Mesh(new THREE.BoxGeometry(2.3 - step * 0.05, 0.3, 0.55), dressed);
    stair.position.set(0, -0.38 - step * 0.27, 1.05 + step * 0.45);
    door.add(stair);
  }
  door.position.set(0, FOOT + 1.05, wideAt(FOOT + 2) + 0.82 - doorDepth);
  group.add(door);

  // 3. The gallery: a deck, posts and two rails
  lathe([[0, WALL_TOP], [WIDE_TOP + 1.15, WALL_TOP], [WIDE_TOP + 1.2, WALL_TOP + 0.32], [0, WALL_TOP + 0.34]], iron);
  const RAIL = WIDE_TOP + 1.05;
  const post = new THREE.CylinderGeometry(0.05, 0.065, 1.25, 6);
  const gallery = new THREE.Group();
  group.add(gallery);
  for (let number = 0; number < 40; number += 1) {
    const turn = (number / 40) * Math.PI * 2;
    gallery.add(add(post, iron, Math.sin(turn) * RAIL, WALL_TOP + 0.95, Math.cos(turn) * RAIL));
  }
  for (const high of [WALL_TOP + 1.57, WALL_TOP + 1.0]) gallery.add(add(new THREE.TorusGeometry(RAIL, high > WALL_TOP + 1.2 ? 0.08 : 0.04, 6, 90).rotateX(Math.PI / 2), iron, 0, high, 0));

  // 4. The lantern: a low iron wall, glass between straight upright bars, and the cap
  const GLASS = 2.15;
  const [sill, head] = [WALL_TOP + 1.35, WALL_TOP + 5.5];
  lathe([[GLASS + 0.12, WALL_TOP + 0.3], [GLASS + 0.14, sill - 0.12], [GLASS + 0.26, sill], [GLASS - 0.06, sill + 0.05]], iron, 64);
  const bar = new THREE.CylinderGeometry(0.05, 0.05, head - sill, 8);
  for (let number = 0; number < 14; number += 1) {
    const turn = (number / 14) * Math.PI * 2;
    add(bar, iron, Math.sin(turn) * GLASS, (sill + head) / 2, Math.cos(turn) * GLASS);
  }
  add(new THREE.CylinderGeometry(GLASS - 0.02, GLASS - 0.02, head - sill, 64, 1, true), new THREE.ShaderMaterial({
    uniforms: {...shared}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vSpot, vNormal_; void main() { vec4 spot = modelMatrix * vec4(position, 1.0); vSpot = spot.xyz; vNormal_ = normal; gl_Position = projectionMatrix * viewMatrix * spot; }",
    fragmentShader: `${SKY}
      varying vec3 vSpot, vNormal_;
      void main() {
        vec3 view = normalize(cameraPosition - vSpot);
        vec3 normal_ = normalize(vNormal_);
        float facing = abs(dot(view, normal_));
        vec3 ray = reflect(-view, normal_ * sign(dot(view, normal_)));
        vec3 colour = skyColour(normalize(vec3(ray.x, abs(ray.y), ray.z))) * pow(1.0 - facing, 2.0) * 0.45;
        colour += vec3(1.0, 0.62, 0.26) * 0.05 * uLampPower;
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  lathe([[GLASS - 0.05, head - 0.05], [GLASS + 0.28, head], [GLASS + 0.3, head + 0.35], [GLASS + 0.05, head + 0.45]], iron, 64);
  lathe([[GLASS + 0.55, head + 0.42], [GLASS + 0.1, head + 0.8], [1.75, head + 1.55], [1.05, head + 2.15], [0.42, head + 2.45], [0.36, head + 2.95], [0.5, head + 3.05], [0.14, head + 3.35], [0.001, head + 3.4]], copper, 64);
  add(new THREE.SphereGeometry(0.34, 20, 14), copper, 0, head + 3.6, 0);

  // 5. The lens of a lighthouse: a belt of smooth glass with rings of cut prisms above and below, in a brass frame that turns. What is seen
  // through it stands upside down, split into its colours at every edge
  const lensGlass = new THREE.ShaderMaterial({
    uniforms: {...shared, uDim: own.uDim}, side: THREE.DoubleSide,
    vertexShader: "varying vec3 vSpot; void main() { vec4 spot = modelMatrix * vec4(position, 1.0); vSpot = spot.xyz; gl_Position = projectionMatrix * viewMatrix * spot; }",
    fragmentShader: `${SKY}
      ${LIQUID}
      uniform float uDim;
      varying vec3 vSpot;
      // The world behind the glass: sky above, the black sea with its mirrored light below
      float through(vec3 way, int channel) {
        way = normalize(way);
        if (way.y > 0.0) return mirrorSky(way)[channel];
        float wave = noise3(vec3(way.xz / (0.06 - way.y) * 0.9, uNow * 0.8));
        return mirrorSky(vec3(way.x, -way.y * 0.6 + (wave - 0.5) * 0.22 + 0.02, way.z))[channel] * (0.12 + 0.55 * smoothstep(0.45, 0.8, wave)) * smoothstep(-0.6, -0.02, way.y)
               + mirrorSky(vec3(way.x, 0.01, way.z))[channel] * 0.12;
      }
      void main() {
        vec3 view = normalize(cameraPosition - vSpot);
        vec3 normal_ = normalize(cross(dFdx(vSpot), dFdy(vSpot)));
        if (dot(normal_, view) < 0.0) normal_ = -normal_;
        float facing = clamp(dot(view, normal_), 0.0, 1.0);
        vec3 ray = -view;
        vec3 flip = vec3(ray.x, -ray.y, ray.z);
        vec3 bend = normal_ - ray * dot(ray, normal_);
        vec3 colour = vec3(through(flip + bend * 0.30, 0), through(flip + bend * 0.40, 1), through(flip + bend * 0.52, 2)) * 1.25;
        colour *= vec3(0.82, 0.98, 0.95);
        // Each cut edge is a little prism: a narrow band of the rainbow where the glass turns away
        float edge = pow(1.0 - facing, 2.2);
        vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + facing * 2.6 + vSpot.y * 0.8));
        colour += rainbow * rainbow * edge * 0.16;
        // Cut glass: each prism is a thin ring with a bright lip, a clear flank and a dark groove, and the lip splits the light
        float prism = fract((vSpot.y - uLamp.y + 1.4) / 0.098);
        float cutRing = step(0.42, abs(vSpot.y - uLamp.y));
        colour *= 1.0 - cutRing * (smoothstep(0.62, 0.95, prism) * 0.72);
        float lip = exp(-pow((prism - 0.24) * 9.0, 2.0)) * cutRing;
        colour += mix(vec3(0.75, 0.9, 0.95), rainbow * 1.2, 0.65 * smoothstep(0.75, 0.25, facing)) * lip * (0.16 + 0.3 * pow(0.5 + 0.5 * sin(atan(vSpot.z, vSpot.x) * 3.0 - uNow * 1.5), 4.0));
        float line = pow(max(dot(reflect(ray, normal_), vec3(-0.45, 0.7, 0.55)), 0.0), 60.0);
        line += pow(max(dot(reflect(ray, normal_), vec3(0.6, 0.35, -0.72)), 0.0), 90.0);
        colour += vec3(1.1) * line;
        // The flame in the middle burns through the belt
        vec3 toFlame = uLamp - cameraPosition;
        float straight = max(dot(normalize(toFlame), -view), 0.0);
        float turn = atan(vSpot.z, vSpot.x) - uBeamTurn;
        float bull = pow(abs(cos(turn)), 30.0) * smoothstep(0.55, 0.1, abs(vSpot.y - uLamp.y));
        colour += vec3(1.0, 0.62, 0.22) * (pow(straight, 260.0) * 1.6 + pow(straight, 40.0) * 0.22 + bull * 0.55 + edge * 0.08) * uLampPower * uDim * (0.8 + uBeat * 0.4);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const lens = new THREE.Group();
  const bellyAt = (high) => 1.12 * Math.cos(high * 0.72);
  const profile = [[0.55, -1.42]];
  for (let high = -1.4; high < -0.45; high += 0.098) profile.push([bellyAt(high) - 0.035, high], [bellyAt(high) + 0.07, high + 0.022], [bellyAt(high) - 0.035, high + 0.092]);
  profile.push([bellyAt(0.4) - 0.04, -0.4], [bellyAt(0) + 0.08, -0.15], [bellyAt(0) + 0.1, 0], [bellyAt(0) + 0.08, 0.15], [bellyAt(0.4) - 0.04, 0.4]);
  for (let high = 0.45; high < 1.38; high += 0.098) profile.push([bellyAt(high) - 0.035, high], [bellyAt(high) + 0.07, high + 0.07], [bellyAt(high) - 0.035, high + 0.092]);
  profile.push([0.55, 1.42]);
  lens.add(new THREE.Mesh(new THREE.LatheGeometry(profile.map(([wide, high]) => new THREE.Vector2(wide, high)), 72), lensGlass));
  const frame = new THREE.Group();
  const brass = buildSkin(shared, own, 3, 0xd09a3c);
  for (let number = 0; number < 3; number += 1) {
    const turn = (number / 3) * Math.PI * 2;
    const rib = Array.from({length: 17}, (_, step) => {
      const high = -1.45 + step * (2.9 / 16);
      return new THREE.Vector3(Math.sin(turn) * (bellyAt(high) + 0.17), high, Math.cos(turn) * (bellyAt(high) + 0.17));
    });
    frame.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib), 32, 0.045, 7), brass));
  }
  for (const high of [-1.47, -0.96, -0.43, 0.43, 0.96, 1.47]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(bellyAt(high) + 0.15, Math.abs(high) > 1.4 ? 0.09 : 0.038, 8, 64).rotateX(Math.PI / 2), brass);
    hoop.position.y = high;
    frame.add(hoop);
  }
  lens.add(frame);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), new THREE.MeshBasicMaterial({color: 0xffffff}));
  flame.scale.set(1, 2.1, 1);
  lens.add(flame);
  lens.position.y = LAMP_HIGH;
  group.add(lens);
  add(new THREE.CylinderGeometry(0.34, 0.6, LAMP_HIGH - 1.45 - WALL_TOP, 16), copper, 0, (WALL_TOP + LAMP_HIGH - 1.45) / 2, 0);

  return {group, needle, lens, show({scar, climb, power, beat, isInside, turn, shade, lit}) {
    own.uScar.value = scar;
    own.uClimb.value = climb;
    own.uShade.value = shade;
    // Seen from inside the lantern the lens would burn the picture white, so it is turned down there
    own.uDim.value = isInside ? 0.55 : 1;
    frame.rotation.y = turn * 0.25;
    gallery.visible = !isInside;       // its posts and rails would cross the lantern's bars
    flame.material.color.setRGB(5.5 * power + 0.05, 3.1 * power + 0.03, 1.2 * power + 0.02).multiplyScalar((1 + beat * 0.5) * (isInside ? 0.55 : 1));
    windows.forEach((glass, number) => {
      const on = power * lit(number);
      glass.color.setRGB(1.6 * on + 0.015, 0.76 * on + 0.012, 0.23 * on + 0.018).multiplyScalar(0.9 + beat * 0.4);
    });
  }};
}
