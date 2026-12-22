// The superhero: a man of 1.9 units who looks to -z, in a costume of our own: light armour cloth with black plates, lines of gold light, graphite
// boots and gloves, a mask, and a violet cape in two tails. PJ ABSI stands on his chest and on the cape. His origin is between his hips.
import * as THREE from "three";
import {sculpt} from "./sculpture.js";
import {clamp, mix, smooth} from "./song.js";

export const HIP = 0.98;                     // how high the hips are when he stands
export const LANDED_HIP = 0.385;              // and when he kneels after a landing
const CAPE = {wide: 17, long: 26, length: 1.42};
const CAPE_LAG = 0.16;                       // seconds until the cape's end follows what the shoulders do
const EYE = [0.032, 0.099, -0.083];          // from the head's joint
const BONES = {hips: [null, 0, 0.98, 0], spine: ["hips", 0, 1.1, 0], chest: ["spine", 0, 1.28, 0], neck: ["chest", 0, 1.56, 0.01], head: ["neck", 0, 1.66, 0],
               armR: ["chest", 0.2, 1.5, 0], foreR: ["armR", 0.5, 1.5, 0], handR: ["foreR", 0.76, 1.5, 0], legR: ["hips", 0.1, 0.96, 0], shinR: ["legR", 0.14, 0.52, 0], footR: ["shinR", 0.17, 0.08, 0]};

const egg = (bone, middle, size, soft, kind) => ({bone, middle, size, soft, kind});
const limb = (bone, from, to, wide, soft, kind) => ({bone, from, to, wide, soft, kind});
const BODY = [
  egg("hips", [0, 1, 0.005], [0.15, 0.11, 0.1]), egg("hips", [0.075, 0.945, 0.05], [0.082, 0.095, 0.082]),
  egg("spine", [0, 1.14, 0], [0.122, 0.15, 0.085]), egg("spine", [0.105, 1.11, -0.01], [0.038, 0.09, 0.06]),
  ...[1.065, 1.135, 1.205].map((high) => egg("spine", [0.036, high, -0.08], [0.033, 0.031, 0.02], 0.012)),
  egg("chest", [0, 1.35, 0], [0.168, 0.18, 0.112]), egg("chest", [0.085, 1.415, -0.07], [0.088, 0.07, 0.044], 0.03), egg("chest", [0.138, 1.31, 0.03], [0.058, 0.14, 0.06]),
  limb("chest", [0, 1.6, 0.02], [0.17, 1.525, 0.015], [0.045, 0.034]), egg("chest", [0.08, 1.45, 0.07], [0.08, 0.09, 0.045]),
  limb("neck", [0, 1.53, 0.01], [0, 1.6, 0.004], [0.067, 0.066]),
  egg("armR", [0.232, 1.512, 0], [0.088, 0.078, 0.078]), limb("armR", [0.2, 1.5, 0], [0.5, 1.5, 0], [0.058, 0.044]), egg("armR", [0.365, 1.503, -0.022], [0.09, 0.046, 0.046], 0.02),
  egg("armR", [0.35, 1.494, 0.026], [0.1, 0.044, 0.04], 0.02),
  limb("foreR", [0.5, 1.5, 0], [0.76, 1.5, 0], [0.043, 0.031]), egg("foreR", [0.575, 1.5, 0], [0.1, 0.05, 0.05]), limb("foreR", [0.65, 1.5, 0], [0.735, 1.5, 0], [0.054, 0.041], 0.008),
  egg("handR", [0.83, 1.5, 0], [0.056, 0.047, 0.05], 0.015), ...[-0.03, -0.01, 0.01, 0.03].map((side) => egg("handR", [0.872, 1.502, side], [0.019, 0.036, 0.0135], 0.007)),
  limb("handR", [0.8, 1.49, -0.045], [0.862, 1.478, -0.034], [0.017, 0.014], 0.008),
  limb("legR", [0.1, 0.95, 0], [0.14, 0.52, 0], [0.088, 0.056]), egg("legR", [0.118, 0.76, -0.03], [0.072, 0.17, 0.062]), egg("legR", [0.092, 0.79, 0.032], [0.06, 0.15, 0.052]),
  egg("shinR", [0.14, 0.52, -0.014], [0.05, 0.055, 0.052]), limb("shinR", [0.14, 0.52, 0], [0.17, 0.09, 0.008], [0.052, 0.037]), egg("shinR", [0.155, 0.375, 0.026], [0.054, 0.11, 0.052]),
  limb("shinR", [0.146, 0.44, 0], [0.152, 0.4, 0.002], [0.069, 0.06], 0.008),
  limb("footR", [0.17, 0.065, 0.012], [0.182, 0.036, -0.155], [0.045, 0.032]), egg("footR", [0.17, 0.045, 0.035], [0.041, 0.045, 0.047]),
];
const FACE = [
  egg("head", [0, 1.775, 0.008], [0.076, 0.1, 0.094]), egg("head", [0, 1.702, -0.026], [0.057, 0.054, 0.064]), egg("head", [0, 1.671, -0.073], [0.026, 0.017, 0.018], 0.02),
  egg("head", [0.038, 1.678, -0.04], [0.024, 0.022, 0.035], 0.02), egg("head", [0, 1.782, -0.077], [0.055, 0.013, 0.018], 0.014), egg("head", [0.045, 1.742, -0.062], [0.021, 0.015, 0.025], 0.018),
  limb("head", [0, 1.771, -0.086], [0, 1.731, -0.112], [0.0085, 0.0125], 0.012), egg("head", [0.0095, 1.727, -0.1], [0.009, 0.007, 0.01], 0.006),
  egg("head", [0, 1.7045, -0.09], [0.024, 0.0055, 0.012], 0.005), egg("head", [0, 1.694, -0.088], [0.02, 0.006, 0.012], 0.005), egg("head", [0.081, 1.746, 0.005], [0.012, 0.03, 0.018], 0.008),
  limb("neck", [0, 1.56, 0.01], [0, 1.69, -0.002], [0.063, 0.056], 0.03),
  egg("head", [0, 1.818, 0.022], [0.083, 0.076, 0.098], 0.006, 1), egg("head", [0, 1.852, -0.045], [0.07, 0.034, 0.05], 0.03, 1), egg("head", [0, 1.868, -0.03], [0.05, 0.026, 0.06], 0.03, 1), egg("head", [0.073, 1.79, 0.012], [0.015, 0.04, 0.05], 0.014, 1),
  egg("head", [0, 1.752, 0.07], [0.062, 0.072, 0.04], 0.008, 1),
];

const LETTERS = "900 150px 'Arial Black', 'Helvetica Neue', Impact, sans-serif";
function paintLetters(wide, high, draw) {
  const canvas = Object.assign(document.createElement("canvas"), {width: wide, height: high});
  const pen = canvas.getContext("2d");
  Object.assign(pen, {textAlign: "center", textBaseline: "middle", font: LETTERS});
  draw(pen);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;

  return texture;
}
const writeWide = (pen, text, x, y, wide, high) => {
  pen.save();
  pen.translate(x, y);
  const long = pen.measureText(text).width;
  pen.scale(wide / long, high / 110);
  pen.fillText(text, 0, 6);
  pen.restore();
};

// The costume, painted by where a point of the skin is while he stands with his arms out
function buildSuit(live) {
  const chest = paintLetters(1024, 256, (pen) => { pen.fillStyle = "#fff"; writeWide(pen, "PJ ABSI", 512, 128, 960, 190); });
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.42, metalness: 0.25, clearcoat: 0.25, clearcoatRoughness: 0.45});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live, {chest: {value: chest}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest, vRestSide;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position; vRestSide = normal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vRest, vRestSide; uniform float glow; uniform sampler2D chest;
      float goldAt, blackAt, shineAt;
      float line(float far_, float wide) { float loose = length(fwidth(vRest)) * 0.6 + 0.0004; return 1.0 - smoothstep(wide, wide + loose, abs(far_)); }
      void readSuit() {
        vec3 p = vRest; float ax = abs(p.x); bool isArm = ax > 0.21 && p.y > 1.38, isFront = vRestSide.z < 0.0;
        goldAt = 0.0; blackAt = 0.0; shineAt = 0.0;
        // Boots and gloves, each with a band of light at its edge
        float boot = p.y - 0.425 + (isFront ? 0.05 * smoothstep(0.05, 0.0, abs(ax - 0.148)) * -1.0 : 0.0), glove = 0.652 - ax;
        if (!isArm) { blackAt = max(blackAt, step(boot, 0.0)); shineAt = max(shineAt, line(boot, 0.006)); }
        else { blackAt = max(blackAt, step(glove, 0.0)); shineAt = max(shineAt, line(glove, 0.005)); }
        // The black plate over the breast, down to a point, and the sides of the body
        float low = 1.225 + ax * 0.62, plate = min(p.y - low, 1.475 - p.y - ax * 0.12);
        if (!isArm && ax < 0.185 && isFront) { blackAt = max(blackAt, step(0.0, plate)); shineAt = max(shineAt, line(plate, 0.0035)); }
        float flank = abs(p.z - 0.01) - 0.03 - max(0.0, 1.2 - p.y) * 0.09;
        if (!isArm && p.y > 0.98 && p.y < 1.36 && ax > 0.09) blackAt = max(blackAt, step(flank, 0.0));
        if (!isArm && p.y < 0.93 && p.y > 0.5 && ax > 0.12) { blackAt = max(blackAt, step(abs(p.z) - 0.022, 0.0)); shineAt = max(shineAt, line(abs(p.z) - 0.022, 0.002)); }
        if (isArm && vRestSide.y > 0.0) { blackAt = max(blackAt, step(abs(p.z) - 0.02, 0.0)); shineAt = max(shineAt, line(abs(p.z) - 0.02, 0.002)); }
        // The belt with its buckle
        float belt = abs(p.y - 1.018 - (isFront ? 0.0 : 0.012)) - 0.02;
        if (!isArm && belt < 0.0) { goldAt = 1.0; blackAt = 0.0; if (isFront && ax < 0.034) shineAt = max(shineAt, step(max(ax / 0.034, abs(p.y - 1.018) / 0.02), 0.72)); }
        // The collar
        float collar = length(p.xz - vec2(0.0, 0.008)) - 0.09;
        if (p.y > 1.5) { blackAt = max(blackAt, step(collar, 0.0)); shineAt = max(shineAt, line(collar, 0.0018)); }
        // His name
        vec2 at = vec2(-p.x / 0.27 + 0.5, (p.y - 1.362) / 0.074);
        if (isFront && !isArm && all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(1.0)))) { float letter = texture2D(chest, at).r; shineAt = max(shineAt, letter * 1.2); }
      }
      float weave() { vec2 p = vRest.xy * 330.0 + vRest.z * 200.0; return 0.5 + 0.5 * sin(p.x) * sin(p.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        readSuit();
        diffuseColor.rgb = mix(vec3(0.33, 0.355, 0.41), vec3(0.018, 0.02, 0.028), blackAt);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.62, 0.17), goldAt);
        diffuseColor.rgb *= mix(0.86 + 0.14 * weave(), 1.0, clamp(length(fwidth(vRest)) * 500.0 - 0.6, 0.0, 1.0));`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(0.46, 0.4, blackAt), 0.22, goldAt);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(mix(0.12, 0.55, blackAt), 0.95, goldAt);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.56, 0.13) * shineAt * glow;");
  };
  material.customProgramCacheKey = () => "suit of the hero";

  return material;
}

// Skin, hair, mask and the eyes behind it
function buildFace(live) {
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.5, metalness: 0});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aKind; varying float vKind; varying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position; vKind = aKind;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying float vKind; varying vec3 vRest; uniform float glow, heat;
      float hairAt, maskAt, edgeAt, eyeAt;
      void readFace() {
        vec3 p = vRest; float ax = abs(p.x);
        hairAt = smoothstep(0.4, 0.6, vKind);
        float over = p.y - (1.783 + ax * 0.16 - 0.006 * smoothstep(0.012, 0.0, ax)), under = (1.741 + 0.018 * smoothstep(0.03, 0.0, ax) + max(0.0, ax - 0.05) * 0.5) - p.y;
        float mask = max(max(over, under), p.z - 0.004);
        maskAt = step(mask, 0.0); edgeAt = 1.0 - smoothstep(0.0012, 0.0024, abs(mask));
        vec2 eye = vec2((ax - 0.0335) / 0.0165, (p.y - 1.7595 - (ax - 0.0335) * 0.3) / 0.0068);
        eyeAt = p.z < -0.03 ? 1.0 - smoothstep(0.8, 1.05, length(eye)) : 0.0;
      }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        readFace();
        float ax = abs(vRest.x);
        vec3 skin = vec3(0.6, 0.33, 0.22);
        float lips = smoothstep(1.0, 0.6, length(vec2(ax / 0.023, (vRest.y - 1.6995) / 0.0095))) * step(vRest.z, -0.05);
        float beard = smoothstep(1.735, 1.69, vRest.y) * smoothstep(1.64, 1.67, vRest.y);
        skin = mix(skin * (1.0 - beard * 0.28), vec3(0.42, 0.17, 0.14), lips * 0.7);
        vec3 hair = vec3(0.022, 0.017, 0.016) * (0.6 + 0.8 * pow(0.5 + 0.5 * sin(vRest.x * 900.0 + sin(vRest.z * 60.0) * 5.0 + vRest.y * 90.0), 2.0));
        diffuseColor.rgb = mix(skin, hair, hairAt);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.022, 0.032), maskAt * (1.0 - hairAt));`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(0.52, 0.34, hairAt), 0.28, maskAt * (1.0 - hairAt));")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += (1.0 - hairAt) * (vec3(1.0, 0.56, 0.13) * edgeAt * glow * 0.35 * step(vRest.z, 0.004));
        totalEmissiveRadiance += mix(vec3(0.95, 0.9, 0.8), vec3(9.0, 1.3, 0.5), heat) * eyeAt * (0.8 + heat);
        totalEmissiveRadiance += vec3(1.1, 0.11, 0.03) * heat * exp(-length(vec2(ax - 0.0335, vRest.y - 1.7595)) * 75.0) * step(vRest.z, -0.02);`);
  };
  material.customProgramCacheKey = () => "face of the hero";

  return material;
}

function buildCape(live) {
  const {wide, long} = CAPE;
  const letters = paintLetters(1024, 1024, (pen) => {
    pen.fillStyle = "#fff";
    writeWide(pen, "PJ", 512, 268, 300, 190);
    writeWide(pen, "ABSI", 512, 480, 470, 190);
    pen.strokeStyle = "#fff";
    pen.lineWidth = 9;
    pen.beginPath();
    pen.moveTo(16, 0);
    for (const [x, y] of [[16, 1008], [430, 1008], [512, 632], [594, 1008], [1008, 1008], [1008, 0]]) pen.lineTo(x, y);
    pen.stroke();
  });
  const geometry = new THREE.PlaneGeometry(1, 1, wide - 1, long - 1);
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.55, metalness: 0.1, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(0.55, 0.25, 0.9), side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, live, {letters: {value: letters}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = uv;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vAt; uniform float glow; uniform sampler2D letters;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float down = 1.0 - vAt.y;
        if (abs(vAt.x - 0.5) < (down - 0.635) * 0.178) discard;              // the two tails
        bool isOut = gl_FrontFacing;
        float thread = 0.9 + 0.1 * sin(vAt.x * 900.0) * sin(vAt.y * 1100.0);
        diffuseColor.rgb = (isOut ? mix(vec3(0.2, 0.035, 0.46), vec3(0.06, 0.012, 0.2), down) : vec3(0.09, 0.012, 0.16)) * thread;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float letter = texture2D(letters, vAt).r * (isOut || down > 0.66 || abs(vAt.x - 0.5) > 0.47 ? 1.0 : 0.0);
        totalEmissiveRadiance += vec3(1.0, 0.56, 0.13) * letter * glow * 0.9;`);
  };
  material.customProgramCacheKey = () => "cape of the hero";
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;

  return mesh;
}

// Every pose: where each part of a limb points while he stands and looks to -z (x to his right, y up, z behind him), and how the body bends
const pair = (dict) => Object.fromEntries(Object.entries(dict).flatMap(([name, [x, y, z]]) => [[`${name}R`, [x, y, z]], [`${name}L`, [-x, y, z]]]));
const STAND = {...pair({arm: [0.45, -0.88, 0.08], fore: [0.2, -0.95, -0.2], leg: [0.12, -1, -0.02], shin: [0.06, -1, 0.06], foot: [0.12, -0.15, -1]}), lean: 0, twist: 0, tilt: 0, up: 0, look: 0};
export const POSES = {
  stand: STAND,
  // one fist ahead, over the head, and the other arm along the body
  fly: {...STAND, armR: [0.12, 1, -0.12], foreR: [-0.05, 1, 0], armL: [-0.42, -0.9, 0.12], foreL: [-0.16, -0.98, -0.1], legR: [0.06, -1, 0.04], legL: [-0.06, -1, -0.12], shinR: [0.03, -1, 0.1], shinL: [-0.03, -0.92, 0.42],
        footR: [0.02, -1, -0.12], footL: [-0.02, -1, 0.05], lean: -0.16, up: 1.15},
  // both fists ahead
  dash: {...STAND, ...pair({arm: [0.2, 1, -0.1], fore: [-0.1, 1, 0.02], leg: [0.05, -1, 0.06], shin: [0.02, -1, 0.14], foot: [0.02, -1, -0.1]}), lean: -0.2, up: 1.2},
  // he stands in the air, his chest out, his fists low
  hover: {...STAND, ...pair({arm: [0.62, -0.76, 0.16], fore: [0.3, -0.88, -0.34]}), legR: [0.1, -0.86, -0.5], legL: [-0.1, -1, 0.06], shinR: [0.02, -0.78, 0.62], shinL: [-0.03, -0.97, 0.22], footR: [0.02, -0.96, -0.1], footL: [-0.02, -0.98, -0.18], lean: -0.14, up: 0.02},
  // his arms thrown back while his eyes burn
  gaze: {...STAND, ...pair({arm: [0.74, -0.6, 0.36], fore: [0.42, -0.86, -0.12], leg: [0.2, -0.96, 0.06], shin: [0.06, -0.92, 0.38], foot: [0.06, -0.96, -0.2]}), lean: 0.08, up: -0.04},
  // something heavy over his head
  lift: {...STAND, ...pair({arm: [0.42, 0.9, -0.12], fore: [0.02, 1, 0.03]}), legR: [0.1, -0.94, -0.3], legL: [-0.1, -1, 0.05], shinR: [0.02, -0.82, 0.56], shinL: [-0.03, -0.97, 0.22], footR: [0.02, -0.96, -0.1], footL: [-0.02, -0.98, -0.18], lean: -0.12, up: 0.3},
  // and thrown away
  throw: {...STAND, ...pair({arm: [0.24, 0.12, -1], fore: [0.02, 0.05, -1]}), legR: [0.1, -0.9, 0.42], legL: [-0.1, -0.9, -0.42], shinR: [0.02, -0.7, 0.7], shinL: [-0.03, -0.97, 0.22], footR: [0.02, -0.96, -0.1], footL: [-0.02, -0.98, -0.18], lean: 0.34, up: 0},
  // one knee and one fist on the ground, the other arm behind him
  land: {...STAND, armR: [0.1, -0.98, -0.18], foreR: [-0.06, -1, -0.02], armL: [-0.72, 0.26, 0.64], foreL: [-0.5, 0.42, 0.76], legR: [0.24, -0.75, 0.55], shinR: [0.08, -0.04, 1], footR: [0.05, -0.55, 0.83],
         legL: [-0.3, 0.3, -0.95], shinL: [-0.02, -1, 0.1], footL: [-0.12, -0.1, -1], lean: 1.5, twist: -0.2, up: 1.15},
};
// A blow with the right arm (half 1) or the left one, while he flies: `reach` 0 is the fist drawn back, 1 the arm straight ahead
const PUNCH_ARM = [[0.72, -0.12, 0.68], [0.12, 0.99, -0.12]];
const PUNCH_FORE = [[0.05, 0.98, -0.2], [-0.04, 1, 0]];

export const blendPose = (from, to, share) => Object.fromEntries(Object.entries(from).map(([name, value]) => [name, typeof value === "number" ? mix(value, to[name], share) : value.map((one, axis) => mix(one, to[name][axis], share))]));
export function readPunch(half, reach) {
  const other = POSES.fly;
  const [own, rest] = half > 0 ? ["R", "L"] : ["L", "R"];
  const turn = ([x, y, z]) => [x * half, y, z];
  const [arm, fore] = [PUNCH_ARM, PUNCH_FORE].map(([low, high]) => turn(low.map((value, axis) => mix(value, high[axis], reach))));

  return {...other, [`arm${own}`]: arm, [`fore${own}`]: fore, [`arm${rest}`]: [-0.5 * half, -0.8, 0.3 - reach * 0.2], [`fore${rest}`]: [-0.1 * half, -0.5 - reach * 0.3, -0.8 + reach * 0.6],
          twist: half * mix(-0.55, 0.45, reach), lean: mix(-0.1, 0.05, reach), up: 1.05};
}

export function buildHero() {
  const live = {glow: {value: 1}, heat: {value: 0}};
  const nameList = Object.keys(BONES).flatMap((name) => (name.endsWith("R") ? [name, `${name.slice(0, -1)}L`] : [name]));
  const boneDict = {};
  const restDict = {};
  for (const name of nameList) {
    const half = name.endsWith("L") ? -1 : 1;
    const [parent, x, y, z] = BONES[half < 0 ? `${name.slice(0, -1)}R` : name];
    restDict[name] = new THREE.Vector3(x * half, y, z);
    const parentName = half < 0 && parent.endsWith("R") ? `${parent.slice(0, -1)}L` : parent;
    boneDict[name] = Object.assign(new THREE.Bone(), {name});
    boneDict[name].position.copy(restDict[name]);
    if (!parentName) continue;
    boneDict[name].position.sub(restDict[parentName]);
    boneDict[parentName].add(boneDict[name]);
  }
  const suit = new THREE.SkinnedMesh(sculpt(BODY, nameList, {low: [-0.924, -0.03, -0.231], high: [0.924, 1.67, 0.165], cell: 0.011}), buildSuit(live));
  const face = new THREE.SkinnedMesh(sculpt(FACE, nameList, {low: [-0.1, 1.58, -0.14], high: [0.1, 1.91, 0.14], cell: 0.004}), buildFace(live));
  suit.add(boneDict.hips);
  suit.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(nameList.map((name) => boneDict[name]));
  for (const mesh of [suit, face]) {
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  }
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.position.y = -HIP;
  inner.add(suit, face);
  group.add(inner);
  const cape = buildCape(live);

  // A limb turns by the shortest way from where it points to where it shall point, so no joint is wrung
  const [want, have] = [new THREE.Vector3(), new THREE.Vector3()];
  const step = new THREE.Quaternion();
  const turnLimb = (name, parentTurn, rest, aim) => {
    have.copy(rest).applyQuaternion(parentTurn);
    want.set(...aim).normalize();
    const whole = step.setFromUnitVectors(have, want).clone().multiply(parentTurn);
    boneDict[name].quaternion.copy(parentTurn).invert().multiply(whole);
    return whole;
  };
  const straight = new THREE.Quaternion();
  const bent = new THREE.Quaternion();
  const restOf = (from, to) => restDict[to].clone().sub(restDict[from]).normalize();
  const restLimbs = Object.fromEntries(["R", "L"].map((half) => [half, {arm: restOf(`arm${half}`, `fore${half}`), leg: restOf(`leg${half}`, `shin${half}`), shin: restOf(`shin${half}`, `foot${half}`), foot: new THREE.Vector3(0, -0.12, -1).normalize()}]));

  const spots = cape.geometry.attributes.position;
  const [spot, down, across, back, side, wind] = Array.from({length: 6}, () => new THREE.Vector3());
  const bodyTurn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const home = new THREE.Matrix4();

  return {
    group, cape,
    pose({armR, foreR, armL, foreL, legR, shinR, footR, legL, shinL, footL, lean, twist, tilt, up, look}) {
      boneDict.spine.rotation.set(-lean * 0.5, -twist * 0.4, tilt * 0.5);
      boneDict.chest.rotation.set(-lean * 0.5, -twist * 0.6, tilt * 0.5);
      boneDict.neck.rotation.set(up * 0.42, -look * 0.35, 0);
      boneDict.head.rotation.set(up * 0.58, -look * 0.65, 0);
      bent.copy(boneDict.spine.quaternion).multiply(boneDict.chest.quaternion);
      for (const [half, arm, fore, leg, shin, foot] of [["R", armR, foreR, legR, shinR, footR], ["L", armL, foreL, legL, shinL, footL]]) {
        const rest = restLimbs[half];
        turnLimb(`fore${half}`, turnLimb(`arm${half}`, bent, rest.arm, arm), rest.arm, fore);
        turnLimb(`foot${half}`, turnLimb(`shin${half}`, turnLimb(`leg${half}`, straight, rest.leg, leg), rest.shin, shin), rest.foot, foot);
      }
      group.updateMatrixWorld(true);
    },
    // `glow` is how bright the lines of light are, `heat` how much his eyes burn
    shine(glow, heat) {
      live.glow.value = glow;
      live.heat.value = heat;
    },
    // Where a point is that lies `off` away from a bone's joint
    readPoint: (bone, off, into) => boneDict[bone].localToWorld(into.set(...off)),
    readEye(half, into) { return boneDict.head.localToWorld(into.set(EYE[0] * half, EYE[1], EYE[2])); },
    // The cape. `readWind(late, into)` gives the wind he felt `late` seconds ago, in units a second; the cape hangs in the space of his parent
    showCape(t, readWind) {
      const {wide, long, length} = CAPE;
      boneDict.chest.getWorldQuaternion(bodyTurn);
      group.getWorldScale(size);
      back.set(0, 0, 1).applyQuaternion(bodyTurn);
      across.set(1, 0, 0).applyQuaternion(bodyTurn);
      const from = boneDict.chest.localToWorld(spot.set(0, 0.262, 0.1)).clone();
      const stepLong = (length / (long - 1)) * size.x;
      const line = from.clone();
      for (let row = 0; row < long; row += 1) {
        const share = row / (long - 1);
        readWind(share * CAPE_LAG, wind);
        const speed = wind.length();
        down.copy(wind).multiplyScalar(0.16);
        down.y -= 1.5;                                             // its weight
        down.addScaledVector(back, -Math.min(0, down.dot(back)) + down.length() * ((1 - share) * 0.16 + 0.07));        // never through his body
        down.normalize();
        side.crossVectors(down, across).normalize();
        const flutter = share ** 1.1 * (0.05 + clamp(speed / 60) * 0.1);
        const wideNow = mix(0.17, 0.5, smooth(0, 0.8, share)) * size.x;
        for (let place = 0; place < wide; place += 1) {
          const beside = (place / (wide - 1)) * 2 - 1;
          const wave = Math.sin(share * 7 - t * (7 + clamp(speed / 60) * 9) + beside * 1.7) * flutter + Math.sin(share * 12 - t * 17 + beside * 4) * flutter * 0.35;
          const fold = Math.cos(beside * 9.4) * 0.022 * (0.3 + share) - Math.abs(beside) ** 2 * mix(0.055, 0.02, share);
          spot.copy(line).addScaledVector(across, beside * wideNow).addScaledVector(side, (wave + fold) * size.x * -1);
          spots.setXYZ(row * wide + place, spot.x, spot.y, spot.z);
        }
        line.addScaledVector(down, stepLong);
      }
      cape.parent.updateWorldMatrix(true, false);
      home.copy(cape.parent.matrixWorld).invert();
      for (let index = 0; index < spots.count; index += 1) {
        spot.fromBufferAttribute(spots, index).applyMatrix4(home);
        spots.setXYZ(index, spot.x, spot.y, spot.z);
      }
      spots.needsUpdate = true;
      cape.geometry.computeVertexNormals();
    },
  };
}
