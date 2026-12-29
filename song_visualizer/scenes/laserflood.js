// Acid Basement: a dancer in a flooded concrete basement. Two banks of laser beams, one for the low sounds and one for the high ones, play the song and fight over her
// head. On a drop a flat sheet of laser light spreads above the dancers like a ceiling of liquid, and she changes her clothes on the beat.
import * as THREE from "three";
import {buildDancer, findMoveTime, loadDances} from "../kit/dancing-dancer.js";
import {SCENE_DICT} from "../kit/laserflood-scenes.js";
import {clamp, findBeatShare, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const FRAME_HIGH = 2.45;           // how high the clip's whole frame is in the basement, so that she is about 1.75 high
const DANCERS = 40;                // the most that are seen at once
const ROOF = 4.3;
const COLUMN_SIDES = [-7.6, -3.7, 3.7, 7.6], COLUMN_DEPTHS = [2.6, -2.2, -7.0, -11.8, -16.6], COLUMN_WIDE = 0.36;

// The moves: the seconds of a clip in which one begins and ends, and the beats of the song it lasts; `foot` is the share of the frame below her shoes
const MOVE_DICT = {
  run: {clip: "eva-run", from: 1.6, to: 3.2, beats: 4},
  spin: {clip: "eva-run", from: 0.7, to: 1.7, beats: 4},
  kick: {clip: "eva-run", from: 2.2, to: 3.6, beats: 4},
  whip: {clip: "eva-run", from: 3.4, to: 4.6, beats: 4, isBack: true},
  knee: {clip: "eva-knees", from: 0.4, to: 1.8, beats: 4},
  heel: {clip: "eva-knees", from: 1.9, to: 3.1, beats: 4},
  hop: {clip: "eva-jump", from: 0.6, to: 1.8, beats: 4},
  step: {clip: "eva-jump", from: 1.8, to: 3.4, beats: 4},
  swing: {clip: "eva-stance", from: 0.2, to: 1.1, beats: 4},
  low: {clip: "eva-stance", from: 1.6, to: 2.6, beats: 4},
  lean: {clip: "eva-cross", from: 0.3, to: 1.9, beats: 4},
  wide: {clip: "eva-cross", from: 1.9, to: 3.5, beats: 4},
  hair: {clip: "eva-near", from: 0.2, to: 1.8, beats: 4, high: 1.7, foot: -0.17},
  arms: {clip: "eva-near", from: 1.8, to: 3.2, beats: 4, high: 1.7, foot: -0.17},
};

// the beams of the low sounds, those of the high ones, the sheet of light, the smoke
const COLOUR_DICT = {
  acid: {left: [0.42, 1.5, 0.05], right: [1.45, 0.10, 0.95], sheet: [0.30, 1.25, 0.16], haze: [0.026, 0.040, 0.018]},
  sea: {left: [0.04, 0.85, 1.4], right: [0.35, 0.22, 1.7], sheet: [0.05, 0.70, 1.25], haze: [0.015, 0.045, 0.09]},
  ember: {left: [1.6, 0.42, 0.02], right: [1.45, 0.05, 0.16], sheet: [1.45, 0.30, 0.03], haze: [0.055, 0.02, 0.012]},
  poison: {left: [1.35, 1.15, 0.02], right: [0.10, 0.45, 1.6], sheet: [0.95, 1.15, 0.08], haze: [0.06, 0.055, 0.03]},
  white: {left: [1.05, 1.15, 1.2], right: [0.85, 0.95, 1.3], sheet: [0.75, 0.95, 1.15], haze: [0.04, 0.047, 0.06]},
};

const ADDED = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide};
const NOISE = `
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1.0, 0.0)), f.x), mix(chance(i + vec2(0.0, 1.0)), chance(i + vec2(1.0, 1.0)), f.x), f.y); }
  float cloud(vec2 p) { return grain(p) * 0.55 + grain(p * 2.1 + 7.0) * 0.3 + grain(p * 4.3 + 3.0) * 0.15; }`;
const LEFT_BANK = [-6.0, 1.0, -13.5], RIGHT_BANK = [6.0, 1.0, -13.5];

async function loadPicture(name, isTiled = true) {
  const picture = await new THREE.TextureLoader().loadAsync(new URL(`../assets/laserflood-${name}.webp`, import.meta.url).href);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  if (isTiled) picture.wrapS = picture.wrapT = THREE.MirroredRepeatWrapping;

  return picture;
}

// What lights the basement; every surface and the water read the same values
function buildLights() {
  return {left: {value: new THREE.Color()}, right: {value: new THREE.Color()}, sheet: {value: new THREE.Color()}, haze: {value: new THREE.Color()}, level: {value: new THREE.Vector2()},
          sheetHigh: {value: 2.4}, sheetPower: {value: 0}, strobe: {value: 0}, now: {value: 0}, dim: {value: 1}};
}

const LIGHT_CODE = `
  uniform vec3 left, right, sheet, haze; uniform vec2 level; uniform float sheetHigh, sheetPower, strobe, now, dim;
  vec3 oneBank(vec3 p, vec3 n, vec3 from, vec3 colour) {
    vec3 way = from - p; float far_ = length(way);
    return colour * (0.12 + 0.88 * max(0.0, dot(n, way / far_))) / (1.0 + far_ * far_ * 0.045);
  }
  vec3 lightAt(vec3 p, vec3 n) {
    vec3 sum = oneBank(p, n, vec3(${LEFT_BANK.map((value) => value.toFixed(1)).join()}), left) * level.x + oneBank(p, n, vec3(${RIGHT_BANK.map((value) => value.toFixed(1)).join()}), right) * level.y;
    // the sheet cuts a bright line into whatever stands in it, and lights what is just above and below
    float off = abs(p.y - sheetHigh);
    sum += sheet * sheetPower * (exp(-off * 2.2) * 0.24 + exp(-off * 34.0) * 1.7) * exp(-max(0.0, -p.z - 4.0) * 0.05);
    sum += vec3(0.85, 0.95, 1.1) * strobe * (0.2 + 0.8 * max(0.0, dot(n, normalize(vec3(0.0, 3.6, -9.0) - p)))) * 0.75;
    return sum + haze * 0.5;
  }
  vec3 throughSmoke(vec3 colour, vec3 p) {
    float seen = exp(-distance(p, cameraPosition) * 0.052);
    return mix(haze * (0.45 + level.x * 0.12 + level.y * 0.12 + strobe * 0.9), colour, seen) * dim;
  }`;

// ---- the basement ----

// Columns, roof beams, roof and walls in photographed concrete, wet and darker near the water
function buildRoom(parent, lights, wallPicture, columnPicture) {
  const buildConcrete = (picture, tile) => new THREE.ShaderMaterial({uniforms: {...lights, picture: {value: picture}, tile: {value: new THREE.Vector2(...tile)}}, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vWhere, vNormal_; varying vec2 vAt;
      void main() {
        mat4 place = modelMatrix;
        #ifdef USE_INSTANCING
          place = modelMatrix * instanceMatrix;
        #endif
        vec4 where_ = place * vec4(position, 1.0); vWhere = where_.xyz; vNormal_ = normalize(mat3(place) * normal); vAt = uv; gl_Position = projectionMatrix * viewMatrix * where_;
      }`,
    fragmentShader: `uniform sampler2D picture; uniform vec2 tile; varying vec3 vWhere, vNormal_; varying vec2 vAt; ${NOISE} ${LIGHT_CODE}
      void main() {
        vec3 n = normalize(vNormal_), own = texture2D(picture, vAt * tile).rgb;
        // the photo's own light and dark gives the surface its small bumps
        float high = dot(own, vec3(0.33)); vec2 slope = vec2(dFdx(high), dFdy(high));
        n = normalize(n - (dFdx(vWhere) * slope.x + dFdy(vWhere) * slope.y) / max(1e-6, dot(dFdx(vWhere), dFdx(vWhere)) + dot(dFdy(vWhere), dFdy(vWhere))) * 0.05);
        float wet = smoothstep(1.1, 0.0, vWhere.y + cloud(vWhere.xz * 1.3 + vWhere.y) * 0.8 - 0.4);
        vec3 colour = own * own * mix(1.25, 0.55, wet) * lightAt(vWhere, n) * 2.1;
        // wet concrete shines where a bank of beams is mirrored in it
        vec3 eye = normalize(vWhere - cameraPosition), bounce = reflect(eye, n);
        colour += (left * level.x * pow(max(0.0, dot(bounce, normalize(vec3(-6.0, 1.0, -13.5) - vWhere))), 24.0) + right * level.y * pow(max(0.0, dot(bounce, normalize(vec3(6.0, 1.0, -13.5) - vWhere))), 24.0)) * (0.15 + wet * 0.5) * high;
        gl_FragColor = vec4(throughSmoke(colour, vWhere), 1.0);
      }`});
  const place = new THREE.Object3D();
  const columns = new THREE.InstancedMesh(new THREE.CylinderGeometry(COLUMN_WIDE, COLUMN_WIDE, ROOF, 40, 1, true).translate(0, ROOF / 2, 0), buildConcrete(columnPicture, [1.5, 2.2]), COLUMN_SIDES.length * COLUMN_DEPTHS.length);
  COLUMN_DEPTHS.forEach((z, row) => COLUMN_SIDES.forEach((x, file) => {
    place.position.set(x, 0, z);
    place.rotation.y = row * 1.7 + file * 2.3;
    place.updateMatrix();
    columns.setMatrixAt(row * COLUMN_SIDES.length + file, place.matrix);
  }));
  const beams = new THREE.InstancedMesh(new THREE.BoxGeometry(24, 0.42, 0.46), buildConcrete(wallPicture, [6, 0.25]), COLUMN_DEPTHS.length);
  COLUMN_DEPTHS.forEach((z, row) => beams.setMatrixAt(row, new THREE.Matrix4().makeTranslation(0, ROOF - 0.2, z)));
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(24, 34).rotateX(Math.PI / 2).translate(0, ROOF, -8), buildConcrete(wallPicture, [3.5, 7]));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(24, ROOF).translate(0, ROOF / 2, -21), buildConcrete(wallPicture, [3.4, 1]));
  const sides = [-1, 1].map((side) => new THREE.Mesh(new THREE.PlaneGeometry(34, ROOF).rotateY((-side * Math.PI) / 2).translate(side * 11.4, ROOF / 2, -8), buildConcrete(wallPicture, [4.8, 1])));
  for (const mesh of [columns, beams, roof, back, ...sides]) {
    mesh.frustumCulled = false;
    parent.add(mesh);
  }
}

// ---- the lasers ----

const BEAMS = 26;                  // in each bank

// Thin beams from two banks behind the dancers. Each plays one pitch: the louder it is, the brighter the beam burns and the higher it rises
function buildBeams(parent) {
  const count = BEAMS * 2, geometry = new THREE.InstancedBufferGeometry();
  geometry.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1);
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
  const from = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3), to = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3), look = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  geometry.setAttribute("aFrom", from);
  geometry.setAttribute("aTo", to);
  geometry.setAttribute("aLook", look);          // how bright, and which bank
  geometry.instanceCount = count;
  const uniforms = {left: {value: new THREE.Color()}, right: {value: new THREE.Color()}, now: {value: 0}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({...ADDED, uniforms,
    vertexShader: `attribute vec3 aFrom, aTo; attribute vec2 aLook; varying float vAcross, vAlong, vBright, vBank, vWide; varying vec3 vWhere;
      void main() {
        vec3 way = aTo - aFrom, place = aFrom + way * position.y, side = normalize(cross(way, place - cameraPosition));
        vWide = 0.13; place += side * position.x * vWide;
        vAcross = position.x; vAlong = position.y * length(way); vBright = aLook.x; vBank = aLook.y; vWhere = place; gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: `uniform vec3 left, right; uniform float now; varying float vAcross, vAlong, vBright, vBank, vWide; varying vec3 vWhere; ${NOISE}
      void main() {
        float off = abs(vAcross) * vWide, fine = fwidth(off), core = smoothstep(0.007 + fine * 1.5, 0.002, off), halo = exp(-off * 34.0) * smoothstep(1.0, 0.5, abs(vAcross));
        // the beam is only seen where smoke hangs in it, and the smoke moves
        float smoke = 0.30 + 1.25 * cloud(vWhere.xz * 1.1 + vec2(vWhere.y * 2.0 + now * 0.35, now * 0.22));
        vec3 colour = mix(left, right, vBank);
        gl_FragColor = vec4((colour * (core * 1.25 + halo * 0.22) + vec3(core * 0.22)) * smoke * vBright * (1.0 + 2.2 * exp(-vAlong * 2.0)), 0.0);
      }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2.4;
  parent.add(mesh);

  return {
    show(song, t, beat, colours, {strength, open = 1}) {
      const levelList = Array.from({length: count}, (_, number) => {
        const inBank = (number % BEAMS) / (BEAMS - 1), pitch = number < BEAMS ? inBank * 0.5 : 0.42 + inBank * 0.58;
        return Math.max(song.bandAt(t, pitch), song.bandAt(t - 0.06, pitch) * 0.8);
      });
      for (let number = 0; number < count; number += 1) {
        const bank = number < BEAMS ? 0 : 1, inBank = (number % BEAMS) / (BEAMS - 1), side = bank ? 1 : -1, start = bank ? RIGHT_BANK : LEFT_BANK, level = levelList[number];
        // measured against the loudest beam of its bank, so that in a loud part too only some of them burn
        const loudest = Math.max(0.05, ...levelList.slice(bank * BEAMS, (bank + 1) * BEAMS));
        const sweep = Math.sin((beat * Math.PI) / 8 + bank * 1.3) * 1.6;
        from.setXYZ(number, start[0] + (inBank - 0.5) * 0.9, start[1], start[2]);
        // a bank's beams open like a fan across the whole basement, and cross those of the other bank
        to.setXYZ(number, -side * (mix(-5.5, 11.5, inBank) * open + sweep), 1.7 + level * 4.6 + Math.sin(inBank * 5 + (beat * Math.PI) / 4) * 0.35 * open, 6.5);
        look.setXY(number, strength * (0.03 + Math.pow(level / loudest, 3) * Math.min(1, level * 1.3) * 1.25), bank);
      }
      for (const attribute of [from, to, look]) attribute.needsUpdate = true;
      uniforms.left.value.setRGB(...colours.left);
      uniforms.right.value.setRGB(...colours.right);
      uniforms.now.value = t;
    },
  };
}

// The sheet: one flat fan of laser light that lies in the air, in which one sees the smoke turn like oil on water
function buildSheet(parent, lights) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(23, 28, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -7), new THREE.ShaderMaterial({...ADDED, uniforms: lights,
    vertexShader: "varying vec3 vWhere; void main() { vec4 place = modelMatrix * vec4(position, 1.0); vWhere = place.xyz; gl_Position = projectionMatrix * viewMatrix * place; }",
    fragmentShader: `varying vec3 vWhere; ${NOISE} ${LIGHT_CODE}
      void main() {
        vec2 p = vWhere.xz, from = p - vec2(0.0, -15.5); float turn = atan(from.x, from.y), away = distance(vWhere, cameraPosition);
        // smoke that is pulled along by itself: each reading bends the place of the next one
        vec2 bend = vec2(cloud(p * 0.55 + now * 0.10), cloud(p * 0.55 + 9.0 - now * 0.08)) - 0.5;
        float smoke = cloud(p * 0.8 + bend * 3.4 + vec2(0.0, now * 0.28)), vein = 1.0 - abs(2.0 * cloud(p * 1.5 + bend * 5.0 - vec2(now * 0.16, 0.0)) - 1.0);
        float rays = 0.65 + 0.35 * grain(vec2(turn * 60.0, now * 5.0));
        float light = (pow(smoke, 4.0) * 1.5 + pow(vein, 9.0) * 0.62) * rays * exp(-away * 0.055) * smoothstep(0.5, 2.2, away);
        // seen from its edge the sheet is one bright line, so it is thinned there
        float slant = abs(normalize(vWhere - cameraPosition).y);
        gl_FragColor = vec4(mix(sheet, mix(left, right, step(0.0, p.x)), 0.28 * smoke) * light * sheetPower * mix(0.55, 1.25, smoothstep(0.02, 0.3, slant)) * dim, 0.0);
      }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2.5;
  parent.add(mesh);

  return {show(high, power) { mesh.position.y = high; mesh.visible = power > 0.004; }};
}

// Banks of smoke that stand between the columns
function buildSmoke(parent, lights) {
  for (const [number, z] of [-3.4, -6.2, -9.6, -14.4].entries()) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(24, ROOF).translate(0, ROOF / 2, z), new THREE.ShaderMaterial({...ADDED, uniforms: {...lights, own: {value: number * 3.7}},
      vertexShader: "varying vec3 vWhere; void main() { vWhere = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float own; varying vec3 vWhere; ${NOISE} ${LIGHT_CODE}
        void main() {
          float smoke = cloud(vWhere.xy * vec2(0.34, 0.62) + vec2(own + now * 0.07, -now * 0.05 + own)); smoke = smoothstep(0.35, 0.95, smoke);
          vec3 lit = left * level.x * exp(-abs(vWhere.x + 5.0) * 0.20) + right * level.y * exp(-abs(vWhere.x - 5.0) * 0.20) + vec3(0.7, 0.8, 0.95) * strobe * 0.6 + sheet * sheetPower * exp(-abs(vWhere.y - sheetHigh) * 3.2) * 0.35;
          gl_FragColor = vec4(lit * smoke * 0.065 * smoothstep(0.0, 0.5, vWhere.y) * smoothstep(${ROOF.toFixed(1)}, 3.2, vWhere.y) * dim, 0.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2.2 + 0.01 * (3 - number);
    parent.add(mesh);
  }
}

// ---- the water ----

const RINGS = 5;                   // the rings of the last kicks that are still seen

// Ankle-deep black water that mirrors the whole basement; each kick sends a ring out from her shoes, which bends the mirror image
function buildWater(stage, renderer, lights) {
  const size = renderer.getSize(new THREE.Vector2()), target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4});
  const mirrorCamera = stage.camera.clone(), mirrorMatrix = new THREE.Matrix4(), aim = new THREE.Vector3();
  const uniforms = {...lights, mirror: {value: target.texture}, mirrorMatrix: {value: mirrorMatrix}, ringList: {value: Array.from({length: RINGS}, () => new THREE.Vector2(9, 0))}, middle: {value: new THREE.Vector2()}};
  const water = new THREE.Mesh(new THREE.PlaneGeometry(24, 34).rotateX(-Math.PI / 2).translate(0, 0, -7), new THREE.ShaderMaterial({uniforms,
    vertexShader: "varying vec3 vWhere; void main() { vWhere = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D mirror; uniform mat4 mirrorMatrix; uniform vec2 ringList[${RINGS}], middle; varying vec3 vWhere; ${NOISE} ${LIGHT_CODE}
      float highAt(vec2 p) {
        float high = (cloud(p * 1.6 + vec2(now * 0.22, now * 0.13)) - 0.5) * 0.10 + (cloud(p * 5.0 - vec2(now * 0.4, 0.0)) - 0.5) * 0.022, away = length(p - middle);
        for (int n = 0; n < ${RINGS}; n++) {
          float reach = away - ringList[n].x * 3.6, wide = 0.10 + ringList[n].x * 0.16;
          high += sin(reach * 15.0 / (1.0 + ringList[n].x)) * exp(-reach * reach / (wide * wide)) * ringList[n].y * exp(-ringList[n].x * 2.4) * 0.085;
        }
        return high;
      }
      void main() {
        vec2 p = vWhere.xz; float here = highAt(p); vec2 slope = vec2(highAt(p + vec2(0.02, 0.0)) - here, highAt(p + vec2(0.0, 0.02)) - here) / 0.02;
        vec3 eye = vWhere - cameraPosition; float away = length(eye), flat_ = 1.0 - abs(eye.y) / away;
        slope *= 1.0 / (1.0 + away * 0.10);
        vec4 seen = mirrorMatrix * vec4(vWhere, 1.0); vec2 at = seen.xy / seen.w * 0.5 + 0.5;
        // a wave draws a mirror image out in height more than sideways
        vec2 bend = slope * vec2(0.05, 0.13);
        vec3 image = (texture2D(mirror, at + bend).rgb * 2.0 + texture2D(mirror, at + bend * 1.6 + vec2(0.0, 0.004)).rgb + texture2D(mirror, at + bend * 0.5 - vec2(0.0, 0.004)).rgb) * 0.25;
        vec3 colour = image * mix(0.32, 0.90, pow(flat_, 2.0));
        // the lit sides of the waves
        vec3 n = normalize(vec3(-slope.x * 2.2, 1.0, -slope.y * 2.2));
        colour += lightAt(vWhere, n) * (0.012 + 0.16 * smoothstep(0.10, 0.55, length(slope)));
        gl_FragColor = vec4(mix(throughSmoke(colour, vWhere), colour * dim, 0.6), 1.0);
      }`}));
  water.frustumCulled = false;
  stage.scene.add(water);

  return {
    show(song, t, strength, [x, z]) {
      const last = song.kicks.findLastIndex((kick) => kick.t <= t);
      uniforms.ringList.value.forEach((ring, number) => {
        const kick = song.kicks[last - number];
        ring.set(kick ? Math.min(t - kick.t, 9) : 9, kick ? kick.s * strength : 0);
      });
      uniforms.middle.value.set(x, z);
    },
    // Draws the basement as the water sees it: from as far below the water as the camera is above it
    drawMirror(aimList) {
      water.visible = false;
      mirrorCamera.copy(stage.camera);
      mirrorCamera.position.y *= -1;
      mirrorCamera.lookAt(aim.set(aimList[0], -aimList[1], aimList[2]));
      mirrorCamera.updateMatrixWorld();
      mirrorCamera.updateProjectionMatrix();
      mirrorMatrix.multiplyMatrices(mirrorCamera.projectionMatrix, mirrorCamera.matrixWorldInverse);
      renderer.setRenderTarget(target);
      renderer.render(stage.scene, mirrorCamera);
      renderer.setRenderTarget(null);
      water.visible = true;
    },
  };
}

// The artist's name, small on the water in the last seconds
function buildName(parent) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 256}), pen = canvas.getContext("2d");
  pen.font = "600 150px Helvetica, Arial, sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "#fff";
  pen.letterSpacing = "30px";
  pen.fillText("PJ ABSI", 527, 132);
  const picture = new THREE.CanvasTexture(canvas);
  picture.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375).rotateX(-Math.PI / 2).translate(0, 0.006, 0.95), new THREE.MeshBasicMaterial({map: picture, transparent: true, depthWrite: false, opacity: 0}));
  mesh.renderOrder = 2.6;
  parent.add(mesh);

  return mesh;
}

// ---- what is danced ----

// Each part begins on a beat of the song. Its shots last 8 beats, or their own `beats`, and come one after the other; `lay` says who dances where, `eye` where the camera is.
// In both: `beat` counts from the part's first beat, `inShot` from the shot's, `share` runs from 0 to 1 through the shot.
const one = (own) => [{x: 0, z: 0, ...own}];
const row = (count, gap, own = () => ({})) => Array.from({length: count}, (_, number) => ({x: (number - (count - 1) / 2) * gap, z: -Math.abs(number - (count - 1) / 2) * 0.45, ...own(number)}));
// Older pictures of her that stay in the air as light, the oldest the weakest
const trail = (count, step, colours, own = {}) => Array.from({length: count}, (_, number) => {
  const age = count - number, colour = age % 2 ? colours.left : colours.right;
  return {x: 0, z: -0.02 * age, late: age * step, body: 0, rim: 0, ghost: 0.42 * (1 - (age - 1) / count), ghostColour: colour, ...own};
});
// The same step in the next clothes with every `beats` beats
const change = (nameList, beat, beats) => nameList[Math.floor(beat / beats) % nameList.length];
// One behind the other between the columns, each a little later: the dance runs away into the dark
const file = (count, own) => Array.from({length: count}, (_, number) => ({x: 0, z: 0.3 - number * 1.75, late: number * 0.5, body: 1 - number * 0.07, ...own(number)}));

// Rows of dancers that fill the basement, none of them inside a column
function buildCrowd(isTall, own) {
  const list = [], countList = isTall ? [3, 4, 5, 6, 7] : [5, 6, 7, 8, 9], gap = isTall ? 0.95 : 1.42;
  countList.forEach((count, rank) => {
    for (let place = 0; place < count; place += 1) list.push({x: (place - (count - 1) / 2) * gap, z: 0.5 - rank * 1.25, body: 1 - rank * 0.08, ...own(rank, place)});
  });

  return list.filter(({x, z}) => !COLUMN_DEPTHS.some((depth) => Math.abs(depth - z) < 0.55 && COLUMN_SIDES.some((side) => Math.abs(side - x) < 0.75)));
}

// A circle of dancers round the middle, which turns by a quarter each four beats
function buildCircle(count, radius, beat, own) {
  const turn = (beat / 16) * Math.PI;

  return Array.from({length: count}, (_, number) => {
    const at = turn + (number / count) * Math.PI * 2;
    return {x: Math.sin(at) * radius, z: Math.cos(at) * radius * 0.8 - 1.2, ...own(number)};
  });
}

// One in the middle, then one more beside or behind her with each four beats; the laser line draws each new one from the water up
function stepIn(beat, isTall) {
  const placeList = [[0, 0], [-1, -0.5], [1, -0.5], [-2, -1.1], [2, -1.1], [-0.5, -1.6], [0.5, -1.6]], gap = isTall ? 0.66 : 1.35, moveList = ["low", "hop", "heel", "swing", "knee", "run", "step"];

  return placeList.map(([x, z], number) => {
    const age = beat - number * 4 + 4;
    return {x: x * gap, z, move: moveList[number], body: smooth(0.5, 3, age) * 0.95, rim: smooth(0, 2, age), slices: smooth(0, 0.6, age) * (1 - smooth(1.5, 4, age)), whole: smooth(0, 0.4, age), isTurned: number % 2 === 1};
  });
}

const EYES = {
  far: ({share, isTall}) => ({away: mix(7.0, 6.2, share) * (isTall ? 0.95 : 1), high: 1.0, look: 1.15, turn: mix(-0.08, 0.10, share)}),
  whole: ({share, isTall}) => ({away: mix(4.6, 4.2, share) * (isTall ? 1.12 : 1), high: 0.85, look: 1.0, turn: mix(0.16, -0.06, share)}),
  near: ({share, isTall}) => ({away: mix(2.7, 2.4, share) * (isTall ? 1.12 : 1), high: 1.30, look: 1.32, turn: mix(-0.14, 0.06, share)}),
  low: ({share, isTall}) => ({away: mix(4.3, 3.7, share) * (isTall ? 1.2 : 1), high: 0.24, look: 1.12, turn: mix(-0.22, 0.05, share)}),
  round: ({share, isTall}) => ({away: isTall ? 4.8 : 4.3, high: mix(0.5, 1.5, share), look: 1.0, turn: mix(-0.5, 0.5, share)}),
  wide: ({share, isTall}) => ({away: mix(6.7, 5.9, share) * (isTall ? 1.05 : 1), high: mix(0.55, 1.15, share), look: 1.15, turn: mix(0.12, -0.12, share)}),
  rise: ({share, isTall}) => ({away: mix(5.2, 6.9, share) * (isTall ? 1.05 : 1), high: mix(0.5, 3.4, smooth(0, 1, share)), look: mix(1.1, 0.7, share), turn: mix(-0.14, 0.2, share)}),
};

const SHOW = ["knee", "kick", "wide"], CHANGE = ["hop", "run", "lean"];      // each name in the row is a step in other clothes: orange, silver, yellow

// `lights`: the beams; `sheet`: how strong the sheet of light is, or a function of the beat; `sheetHigh`: how high it lies
// (a tall picture is too narrow for five beside each other, so it gets rows of three and smaller circles)
const PART_LIST = [
  {from: 0, colours: "sea", lights: 0.25, shots: [
    {eye: "far", lay: () => one({move: "low", body: 0.02, rim: 0.55})},
    {eye: "whole", lay: ({inShot, colours}) => one({move: "low", body: 0.05, rim: 0.6, scan: 1, scanAt: 1.85 * findUpAndDown(inShot / 8), ghostColour: colours.left})}]},
  {from: 16, colours: "sea", lights: 0.4, shots: [
    {eye: "whole", lay: () => one({move: "swing", body: 0.75})},
    {eye: "low", lay: () => one({move: "low", body: 0.75})}]},
  {from: 32, colours: "acid", lights: 0.5, shots: [
    {eye: "near", lay: () => one({move: "arms"})},
    {eye: "round", lay: () => one({move: "heel"})}]},
  {from: 48, colours: "acid", lights: 0.65, shots: [
    {eye: "whole", lay: ({colours}) => [...trail(5, 0.18, colours, {move: "swing"}), ...one({move: "swing"})]},
    {eye: "whole", lay: ({colours}) => [...trail(6, 0.22, colours, {move: "lean"}), ...one({move: "lean"})]}]},
  {from: 64, colours: "poison", lights: 0.5, shots: [      // one more of her steps in with every four beats, until the drop
    {eye: "whole", lay: ({beat, isTall}) => stepIn(beat, isTall)}, {eye: "wide", lay: ({beat, isTall}) => stepIn(beat, isTall)},
    {eye: "low", lay: ({beat, isTall}) => stepIn(beat, isTall)}, {eye: "wide", lay: ({beat, isTall}) => stepIn(beat, isTall)}]},
  {from: 96, colours: "acid", lights: 1.15, sheet: (beat) => 1.1 * smooth(-0.1, 0.4, beat), sheetHigh: (beat) => mix(0.1, 2.35, 1 - Math.pow(1 - clamp(beat / 3), 3)), shots: [      // great moment 1: the sheet of light rises over five of her
    {eye: "wide", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.9 : 1.4, (number) => ({move: SHOW[(number + 1) % 3], late: Math.abs(number - 2)}))},
    {eye: "low", lay: ({colours}) => [...trail(6, 0.2, colours, {move: "kick"}), ...one({move: "kick"})]},
    {eye: "whole", lay: ({beat}) => one({move: change(CHANGE, beat, 2), flash: 0.5})},
    {eye: "wide", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.9 : 1.4, (number) => ({move: SHOW[number % 3], late: number * 0.5, isTurned: number > 2}))}]},
  {from: 128, colours: "ember", lights: 1.1, sheet: 0.5, sheetHigh: 2.5, shots: [
    {eye: "whole", lay: ({isTall}) => row(2, isTall ? 0.95 : 1.7, (number) => ({move: number ? "lean" : "knee", isTurned: number === 1}))},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(7, 0.14, colours, {move: "hair"}), ...one({move: "hair"})]},
    {eye: "low", beats: 4, lay: ({colours}) => [...trail(7, 0.16, colours, {move: "hop"}), ...one({move: "hop"})]},
    {eye: "rise", lay: ({isTall}) => row(3, isTall ? 0.95 : 1.6, (number) => ({move: ["step", "run", "wide"][number], isTurned: number === 2}))},
    {eye: "round", lay: ({colours}) => [...trail(6, 0.25, colours, {move: "spin"}), ...one({move: "spin"})]}]},
  {from: 160, colours: "acid", lights: 1.25, sheet: 0.9, sheetHigh: 2.3, shots: [
    {eye: "whole", lay: ({beat}) => one({move: change(SHOW, beat, 1), flash: 0.6})},                      // other clothes on every beat
    {eye: "wide", lay: ({beat, isTall}) => buildCircle(isTall ? 6 : 9, isTall ? 1.15 : 2.3, beat, (number) => ({move: SHOW[number % 3]}))},
    {eye: "low", lay: ({isTall}) => row(3, isTall ? 0.95 : 1.6, (number) => ({move: CHANGE[number], isTurned: number === 0}))},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.13, colours, {move: "arms", isTurned: true}), ...one({move: "arms", isTurned: true})]},
    {eye: "low", beats: 4, lay: ({colours}) => [...trail(8, 0.16, colours, {move: "kick", isTurned: true}), ...one({move: "kick", isTurned: true})]}]},
  {from: 192, colours: "poison", lights: 0.9, sheet: 0.35, sheetHigh: 2.5, shots: [
    {eye: "round", lay: ({colours}) => [...trail(5, 0.3, colours, {move: "heel"}), ...one({move: "heel"})]},
    {eye: "whole", lay: ({isTall}) => row(3, isTall ? 0.95 : 1.6, (number) => ({move: "swing", late: number * 0.5}))}]},
  {from: 208, colours: "white", lights: 0.2, sheet: 0, shots: [      // great moment 2: time nearly stands still, and she is made of level lines of laser light
    {eye: "round", lay: () => one({move: "kick", pace: 0.25, isSoft: true, body: 0.0, rim: 0.08, slices: 1})},
    {eye: "near", lay: ({share}) => one({move: "hair", pace: 0.25, isSoft: true, body: share * 0.25, rim: 0.1 + share * 0.3, slices: 1 - share * 0.4})}]},
  {from: 224, colours: "ember", lights: 1.3, sheet: 0.95, sheetHigh: 2.35, shots: [
    {eye: "low", lay: ({isTall}) => file(isTall ? 6 : 6, (number) => ({move: "knee", x: number % 2 ? 0.42 : -0.42, late: number * 0.5}))},
    {eye: "wide", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.9 : 1.4, (number) => ({move: "lean", late: Math.abs(number - 2) * 0.5, isTurned: number > 2}))},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.13, colours, {move: "hair", isTurned: true}), ...one({move: "hair", isTurned: true})]},
    {eye: "whole", beats: 4, lay: ({beat}) => one({move: change(CHANGE, beat, 1), flash: 0.6})},
    {eye: "low", lay: ({colours}) => [...trail(8, 0.2, colours, {move: "run"}), ...one({move: "run"})]}]},
  {from: 256, colours: "sea", lights: 1.25, sheet: 0.8, sheetHigh: 2.45, shots: [
    {eye: "wide", lay: ({beat, isTall}) => buildCircle(isTall ? 6 : 9, isTall ? 1.15 : 2.4, beat, (number) => ({move: CHANGE[number % 3], late: (number % 3) * 0.5}))},
    {eye: "whole", lay: ({colours}) => [...trail(7, 0.22, colours, {move: "wide", isTurned: true}), ...one({move: "wide", isTurned: true})]},
    {eye: "low", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.9 : 1.4, (number) => ({move: "swing", late: number * 0.25}))},
    {eye: "round", lay: ({isTall}) => row(2, isTall ? 0.95 : 1.7, (number) => ({move: "hop", isTurned: number === 1}))}]},
  {from: 288, colours: "acid", lights: 1.35, sheet: 1.05, sheetHigh: (beat) => 2.25 + 0.25 * Math.sin((beat * Math.PI) / 8), shots: [
    {eye: "rise", lay: ({isTall}) => row(isTall ? 3 : 7, isTall ? 0.9 : 1.15, (number) => ({move: SHOW[number % 3], late: Math.abs(number - 3) * 0.5}))},
    {eye: "low", lay: ({isTall}) => file(isTall ? 6 : 6, (number) => ({move: "run", x: number % 2 ? 0.45 : -0.45, isTurned: number % 2 === 1}))},
    {eye: "whole", beats: 4, lay: ({beat}) => one({move: change(SHOW, beat, 1), flash: 0.6, isTurned: true})},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.13, colours, {move: "arms"}), ...one({move: "arms"})]},
    {eye: "wide", lay: ({beat, isTall}) => buildCircle(isTall ? 6 : 9, isTall ? 1.15 : 2.3, -beat, (number) => ({move: ["heel", "kick", "lean"][number % 3]}))}]},
  {from: 320, colours: "sea", lights: 0.25, sheet: (beat) => 0.75 * smooth(0, 6, beat), sheetHigh: 0.42, shots: [      // alone, and she wades in a sea of light
    {eye: "round", lay: () => one({move: "swing", pace: 0.5, isSoft: true, body: 0.4, rim: 0.7})},
    {eye: "whole", lay: () => one({move: "low", body: 0.55, rim: 0.7})},
    {eye: "near", lay: ({colours}) => [...trail(5, 0.3, colours, {move: "hair", ghost: 0.16}), ...one({move: "hair", body: 0.7})]},
    {eye: "far", lay: ({isTall}) => row(3, isTall ? 0.95 : 1.7, (number) => ({move: ["heel", "low", "swing"][number], body: 0.7, whole: number === 1 ? 1 : 0.999}))}]},
  {from: 352, colours: "acid", lights: 1.45, sheet: 0.95, sheetHigh: 2.3, shots: [      // great moment 3: the crowd
    {eye: "rise", lay: ({isTall}) => buildCrowd(isTall, (rank, place) => ({move: SHOW[(rank + place) % 3]}))},
    {eye: "low", lay: ({isTall}) => buildCrowd(isTall, (rank, place) => ({move: CHANGE[(rank + place) % 3]}))},
    {eye: "whole", beats: 4, lay: ({beat}) => one({move: change(CHANGE, beat, 1), flash: 0.7})},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.13, colours, {move: "hair"}), ...one({move: "hair"})]},
    {eye: "wide", lay: ({isTall}) => buildCrowd(isTall, (rank) => ({move: "swing", late: rank * 0.5}))}]},
  {from: 384, colours: "ember", lights: 1.45, sheet: 1.1, sheetHigh: 2.35, shots: [
    {eye: "wide", lay: ({isTall}) => buildCrowd(isTall, (rank, place) => ({move: "knee", isTurned: (rank + place) % 2 === 1}))},
    {eye: "low", lay: ({colours}) => [...trail(9, 0.18, colours, {move: "kick"}), ...one({move: "kick"})]},
    {eye: "rise", lay: ({isTall}) => buildCrowd(isTall, (rank, place) => ({move: SHOW[(rank + place) % 3], late: rank * 0.5}))},
    {eye: "wide", lay: ({isTall}) => buildCrowd(isTall, (rank, place) => ({move: CHANGE[place % 3]}))}]},
  {from: 416, colours: "sea", lights: 0.2, sheet: 0, shots: [
    {eye: "whole", beats: 16, lay: ({beat}) => one({move: "low", pace: 0.5, isSoft: true, body: 0.08, rim: 0.9 * (1 - smooth(6, 10, beat))})}]},
];

// 0 at both ends and 1 in the middle
function findUpAndDown(share) {
  return 0.5 - 0.5 * Math.cos(share * Math.PI * 2);
}

// The shot of a part that is seen `beat` beats after its start, how many beats it has run, and how far it has come; after the last one the first comes again
function findShot(shotList, beat) {
  const longList = shotList.map((shot) => shot.beats ?? 8);
  let left = beat % longList.reduce((sum, long) => sum + long, 0);
  const number = longList.findIndex((long) => (left -= long) < 0);

  return {shot: shotList[number], inShot: longList[number] + left, share: 1 + left / longList[number]};
}

const readAt = (value, beat, otherwise) => (typeof value === "function" ? value(beat) : value ?? otherwise);

export async function buildLaserflood({renderer, song}) {
  const stage = buildStage(renderer, {fov: 35, glow: 0.20, glowRadius: 0.45, glowFrom: 0.85, tallWider: 1});
  const [danceDict, wallPicture, columnPicture] = await Promise.all([loadDances("laserflood", SCENE_DICT), loadPicture("wall"), loadPicture("column")]);
  const lights = buildLights();
  buildRoom(stage.scene, lights, wallPicture, columnPicture);
  buildSmoke(stage.scene, lights);
  const beams = buildBeams(stage.scene), sheet = buildSheet(stage.scene, lights), water = buildWater(stage, renderer, lights), name = buildName(stage.scene);
  const dancerList = Array.from({length: DANCERS}, () => buildDancer(stage.scene));
  const beatList = song.buildPulse().map((beat) => beat.t);
  const {isTall} = stage;

  const draw = (t, now) => {
    const beat = findBeatShare(beatList, t), part = PART_LIST[Math.max(0, PART_LIST.findLastIndex((entry) => entry.from <= beat + 1e-3))], inPart = Math.max(0, beat - part.from);
    const {shot, inShot, share} = findShot(part.shots, inPart), colours = COLOUR_DICT[part.colours], kick = now.kick;
    const isEnd = part === PART_LIST.at(-1), dark = (isEnd ? 1 - smooth(3, 10, inPart) : 1) * smooth(-0.2, 1.2, t), sheetPower = readAt(part.sheet, inPart, 0) * (0.82 + 0.3 * kick) * dark, sheetHigh = readAt(part.sheetHigh, inPart, 2.4);

    // 1. the light in the basement: each bank lights its side as loud as its sounds are
    const lowLoud = clamp((song.bandAt(t, 0.05) + song.bandAt(t, 0.18) + song.bandAt(t, 0.32)) / 1.6), highLoud = clamp((song.bandAt(t, 0.55) + song.bandAt(t, 0.7) + song.bandAt(t, 0.88)) / 1.6);
    lights.left.value.setRGB(...colours.left);
    lights.right.value.setRGB(...colours.right);
    lights.sheet.value.setRGB(...colours.sheet);
    lights.haze.value.setRGB(...colours.haze.map((value) => value * (0.35 + part.lights * 0.75)));
    const roomLight = 0.25 + Math.min(part.lights, 0.75);
    lights.level.value.set((0.25 + lowLoud * 1.2) * roomLight, (0.25 + highLoud * 1.2) * roomLight);
    lights.sheetHigh.value = sheetHigh;
    lights.sheetPower.value = sheetPower;
    lights.strobe.value = part.lights > 0.45 ? now.snare * 0.42 * Math.min(1, part.lights) : 0;
    lights.now.value = t;
    lights.dim.value = Math.max(dark, isEnd ? 0.12 * (1 - smooth(9, 11.5, inPart)) : 0);

    // 2. the camera: it comes a little closer on each kick
    const view = EYES[shot.eye]({share, isTall}), away = view.away * (1 - 0.018 * kick * part.lights);
    stage.camera.position.set(Math.sin(view.turn) * away, view.high, Math.cos(view.turn) * away);
    stage.camera.lookAt(0, view.look, 0);

    // 3. who dances; those in front are drawn last
    const danceList = shot.lay({beat: inPart, inShot, share, isTall, colours}).map((entry) => ({...entry, deep: Math.hypot(entry.x - stage.camera.position.x, entry.z - stage.camera.position.z)}))
      .sort((first, second) => second.deep - first.deep).slice(-DANCERS);
    dancerList.forEach((dancer, number) => {
      const entry = danceList[number];
      if (!entry) return dancer.hide();
      const {move, late = 0, pace = 1, body = 1, rim = 1, flash = 0.22, scan = 0, scanAt = 0, ghostColour, ...own} = entry, step = MOVE_DICT[move];
      const isInSheet = sheetPower > 0.02 && sheetHigh < 1.95;
      return dancer.show({clip: danceDict[step.clip], second: findMoveTime(step, inPart * pace - late * pace), high: step.high ?? FRAME_HIGH, foot: step.foot ?? 0.07, left: colours.left, right: colours.right,
                          top: colours.sheet.map((value) => value * (0.35 + sheetPower)), body: body * (0.66 + 0.34 * kick * Math.min(1.2, part.lights)) * dark, rim: rim * (0.42 + 0.22 * part.lights + 0.32 * kick) * (isEnd ? 1 : dark),
                          flash: flash * now.snare * Math.min(1, part.lights + 0.2) * 1.6 * dark, scan: isInSheet ? sheetPower : scan * dark, scanAt: isInSheet ? sheetHigh : scanAt, ghostColour: ghostColour ?? colours.sheet,
                          mirror: 0, seed: t, eye: stage.camera.position, ...own});
    });

    // 4. the lasers, the water, and the picture
    beams.show(song, t, beat, colours, {strength: Math.min(part.lights, 0.6 + part.lights * 0.35) * dark, open: 0.35 + 0.65 * Math.min(1, part.lights)});
    sheet.show(sheetHigh, sheetPower);
    water.show(song, t, 0.35 + part.lights * 0.75, [0, 0.1]);
    name.material.opacity = isEnd ? smooth(3, 5.5, inPart) * 0.8 : 0;
    water.drawMirror([0, view.look, 0]);
    stage.render(t, part.lights > 1 ? kick * 0.16 : 0);
  };

  return {draw, facts: () => ({beats: beatList.length, parts: PART_LIST.map((part) => `${part.from}:${beatList[part.from]?.toFixed(2)}`).join(" ")})};
}
