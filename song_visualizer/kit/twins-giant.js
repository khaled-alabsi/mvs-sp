// The winged giant of the song "War Inside", of our own design: one being twice. The one of light wears ivory and glass and has wings of long
// crystal feathers, the one of embers wears cooled lava with glowing cracks and has wings of burnt feathers. A full helmet with a lit slit in
// place of a face, a broad breast over a narrow waist, two legs, two arms with five fingers on each hand, a sword in one hand, and a core in the
// breast that beats. The merged giant takes one half of each.
//
// Places are the giant's own: y = 0 is the ground under its feet when it stands, +z is in front of it, side 0 is x < 0 and side 1 is x > 0.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {asPlate, buildBand, buildSheet, NOISE3} from "./colossus-armour.js";
import {clamp, mix} from "./song.js";

export const HIP_HIGH = 10.4;
const UPPER_ARM = 3.9;
const FORE_ARM = 3.7;
const THIGH = 4.95;
const SHIN = 4.85;
const ANKLE_HIGH = 0.75;                                   // of the ankle above the sole
export const BLADE_LONG = 10.5;
const UP = new THREE.Vector3(0, 1, 0);

// ---- Materials ----

const BUMP = `
  vec3 bumpBy(vec3 spot, vec3 side, float high) {
    vec3 dx = dFdx(spot), dy = dFdy(spot);
    vec3 r1 = cross(dy, side), r2 = cross(side, dx);
    float det = dot(dx, r1);
    vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
    vec3 bent = abs(det) * side - slope;
    float long_ = length(bent);
    return long_ > 1e-7 ? bent / long_ : side;
  }`;

// The one of light keeps its own colours in the glow of the embers: warm white where it is lit, ice blue where it is in shade, never grey
const OWN_COLOUR = `
  float greyed = dot(outgoingLight, vec3(0.3, 0.55, 0.15));
  vec3 own = pow(greyed, 1.38) * 0.9 * mix(vec3(0.36, 0.74, 1.6), vec3(1.14, 1.05, 0.9), smoothstep(0.14, 0.72, greyed));`;
export const KEEP_COLD = `${OWN_COLOUR}
  outgoingLight = min(mix(outgoingLight, own, 0.9), vec3(0.82, 0.92, 1.1));          // never a white patch that swallows a helm
  #include <opaque_fragment>`;

// His ivory stays warm in shade: the glow of the tear comes up to him from below, from its side and round his outline. The gold keeps its shine.
const KEEP_IVORY = `
  float greyed = dot(outgoingLight, vec3(0.3, 0.55, 0.15));
  vec3 outward = inverseTransformDirection(normal, viewMatrix);
  float grazing = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
  vec3 ivory = pow(greyed, 1.3) * 0.72 *mix(vec3(0.98, 0.95, 0.9), vec3(1.06, 1.05, 1.0), smoothstep(0.14, 0.72, greyed));
  ivory += diffuseColor.rgb * vec3(1.0, 0.8, 0.6) * (0.07 + 0.18 * max(-outward.y, 0.0) + 0.1 * max(outward.x, 0.0) + 0.24 * grazing);
  vec3 gold = vec3(dot(outgoingLight, vec3(0.3, 0.55, 0.15))) * vec3(1.25, 0.98, 0.52) + vec3(0.05, 0.035, 0.008);
  outgoingLight = mix(mix(outgoingLight, ivory, 0.88), gold, rimShare * 0.92);
  #include <opaque_fragment>`;

// Clear ice with light inside: deep blue where one looks into it, white at its rims, with veins that shine on the beat
function buildIceMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vSpot, vSide, vLook; void main() { vSpot = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSide = normalMatrix * normal; vLook = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float uBeat, uTime; varying vec3 vSpot, vSide, vLook; ${NOISE3}
      void main() {
        vec3 side = normalize(vSide), look = normalize(vLook);
        float facing = abs(dot(side, look));
        float inner = soft3(vSpot * 1.7 + side * 0.8 + look * 1.4 + vec3(0.0, -uTime * 0.35, 0.0));
        float vein = 1.0 - smoothstep(0.0, 0.035, abs(soft3(vSpot * 2.6 + look * 0.9) - 0.5));
        vec3 colour = mix(vec3(0.02, 0.13, 0.36), vec3(0.2, 0.68, 1.05), smoothstep(0.3, 0.8, inner));
        colour += vec3(0.75, 0.92, 1.0) * pow(1.0 - facing, 2.2) * 0.9;
        colour += vec3(0.7, 1.0, 1.2) * vein * (0.3 + uBeat * 0.8);
        colour += vec3(1.2, 1.15, 1.0) * pow(max(dot(reflect(-look, side), vec3(0.35, 0.7, 0.62)), 0.0), 40.0);
        colour *= 0.78 + 0.34 * abs(dot(side, vec3(-0.5, 0.6, 0.62)));
        gl_FragColor = vec4(colour * (0.85 + uBeat * 0.35), 1.0);
      }`,
  });
}

// Cloth woven of light that hangs at his hips and sways: warm white at the belt, ice blue and thin below
function buildClothMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime, uBeat; varying vec2 vOn; void main() {
        vOn = uv; vec3 place = position; float low = 1.0 - uv.y;
        place.z += sin(uTime * 2.3 + place.y * 1.1 + place.x * 2.0) * 0.38 * low + sin(uTime * 4.1 + place.y * 2.3) * 0.12 * low;
        place.x *= 1.0 + low * 0.25;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0); }`,
    fragmentShader: `uniform float uTime, uBeat; varying vec2 vOn; ${NOISE3}
      void main() {
        float low = 1.0 - vOn.y;
        float thread = pow(0.5 + 0.5 * sin(vOn.x * 34.0 + soft3(vec3(vOn * 5.0, uTime * 0.4)) * 9.0), 3.0);
        float torn = soft3(vec3(vOn.x * 9.0, vOn.y * 3.0 + uTime * 0.6, 2.0));
        float alpha = (0.85 - low * 0.55) * (0.55 + thread * 0.45) * smoothstep(0.0, 0.18, vOn.y - torn * 0.25 + 0.12) * smoothstep(0.0, 0.08, min(vOn.x, 1.0 - vOn.x));
        float hem = 1.0 - smoothstep(0.02, 0.09, min(vOn.x, 1.0 - vOn.x));
        vec3 colour = mix(vec3(1.05, 0.98, 0.82), vec3(0.22, 0.66, 1.15), smoothstep(0.05, 0.75, low)) * (0.62 + thread * 0.55 + uBeat * 0.25);
        colour = mix(colour, vec3(1.3, 1.0, 0.45), hem * 0.8);
        gl_FragColor = vec4(colour, alpha);
      }`,
  });
}

// The plates of the merged giant's body: ivory and lava that flow through each other along the middle
export function buildFusedMaterial(uniforms) {
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.42, metalness: 0.3, clearcoat: 0.4});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aEdge; varying vec3 vSpot; varying float vEdge;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position; vEdge = aEdge;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float uBeat, uTime; varying vec3 vSpot; varying float vEdge; ${NOISE3}
        float molten, seam, rimShare;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vSpot;
        float swirl = soft3(p * 0.85 + vec3(0.0, -uTime * 0.55, 0.0)) * 0.65 + soft3(p * 2.1 + vec3(3.0, -uTime * 0.9, 0.0)) * 0.35;
        float flow = p.x * 0.6 + (swirl - 0.5) * 3.6 + sin(p.y * 3.1 + swirl * 5.0 + uTime * 1.2) * 0.75;        // long tongues of each reach into the other
        molten = smoothstep(-0.1, 0.1, flow);
        seam = exp(-abs(flow) * 7.0);
        rimShare = smoothstep(0.5, 0.62, vEdge) * smoothstep(0.25, 0.6, abs(p.x));
        float cloud = soft3(p * 3.3);
        diffuseColor.rgb = mix(vec3(0.66, 0.7, 0.76) * (0.7 + cloud * 0.5), vec3(0.03, 0.022, 0.02) * (0.6 + cloud), molten);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.75, 0.58, 0.26), vec3(0.3, 0.13, 0.05), molten), rimShare);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float crack = 1.0 - smoothstep(0.006, 0.04, abs(soft3(vSpot * 1.7 + vec3(0.0, -uTime * 0.2, 0.0)) - 0.5));
        totalEmissiveRadiance += mix(vec3(0.12, 0.45, 1.05), vec3(1.8, 0.42, 0.02), molten) * crack * (0.55 + uBeat * 1.3);
        totalEmissiveRadiance += vec3(2.0, 1.55, 0.85) * seam * (0.6 + uBeat * 0.9);
        totalEmissiveRadiance += mix(vec3(0.3, 0.24, 0.1), vec3(0.75, 0.16, 0.02), molten) * rimShare * (0.3 + uBeat * 0.5);`);
  };
  material.customProgramCacheKey = () => "twins fused plate";

  return material;
}

// Plates of one of the two. `aEdge` of the geometry marks the rolled rims: there the light one is pale blue silver and the ember one still glows
function buildPlateMaterial(isEmber, uniforms) {
  const material = new THREE.MeshPhysicalMaterial(isEmber ? {color: 0x1b1412, roughness: 0.55, metalness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.45}
                                                           : {color: 0xe2d8c4, roughness: 0.55, metalness: 0.04, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.7});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aEdge; varying vec3 vSpot; varying float vEdge;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position; vEdge = aEdge;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float uBeat, uTime; varying vec3 vSpot; varying float vEdge;
        ${NOISE3}${BUMP}
        float plateHigh, rimShare, lineShare, fadeFine;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vSpot;
        fadeFine = clamp(1.4 - length(fwidth(p)) * 4.0, 0.0, 1.0);
        rimShare = ${isEmber ? "smoothstep(0.5, 0.62, vEdge)" : "smoothstep(0.73, 0.78, vEdge)"};        // his gold is a fine line
        float cloud = soft3(p * 1.1) * 0.6 + soft3(p * 3.3) * 0.4;
        float grit = soft3(p * 9.0);
        ${isEmber ? `
        float crackA = abs(soft3(p * 1.25 + soft3(p * 3.1) * 0.55) - 0.5);
        float crackB = abs(soft3(p * 3.4 + 11.0) - 0.5);
        float wide = smoothstep(0.34, 0.72, soft3(p * 0.6 + 4.0));
        lineShare = max(1.0 - smoothstep(0.004, 0.022 + wide * 0.03, crackA), (1.0 - smoothstep(0.004, 0.022, crackB)) * wide * 0.7 * fadeFine);
        plateHigh = soft3(p * 2.2) * 0.09 + grit * 0.025 * fadeFine - lineShare * 0.05 + rimShare * 0.02;
        diffuseColor.rgb *= 0.55 + cloud * 1.1;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.13, 0.125), smoothstep(0.62, 0.85, soft3(p * 2.6 + 30.0)) * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.17, 0.07), rimShare);
        ` : `
        // engraved scrollwork, fine cracks as in old ice, and frost that has grown in from the edges
        // two lines cut along each plate's rim, and between them and the middle a row of curls, each the mirror of its neighbour
        float inset = max(1.0 - smoothstep(0.008, 0.02, abs(vEdge - 0.42)), 1.0 - smoothstep(0.008, 0.02, abs(vEdge - 0.34)));
        vec2 grid = vec2(p.x + p.z, p.y) * 1.7;
        vec2 curl = fract(grid) - 0.5;
        curl.x *= mod(floor(grid.x) + floor(grid.y), 2.0) * 2.0 - 1.0;
        float spiral = abs(fract(length(curl) * 4.0 - atan(curl.y, curl.x + 1e-4) / 6.2832) - 0.5);
        float scroll = (1.0 - smoothstep(0.08, 0.18, spiral)) * (1.0 - smoothstep(0.34, 0.46, length(curl)));
        float engraved = max(inset, scroll * smoothstep(0.1, 0.16, vEdge) * (1.0 - smoothstep(0.26, 0.31, vEdge))) * fadeFine;
        float crack = (1.0 - smoothstep(0.004, 0.018, abs(soft3(p * 3.6 + soft3(p * 8.0) * 0.5 + 21.0) - 0.5))) * smoothstep(0.45, 0.65, soft3(p * 1.3 + 9.0)) * fadeFine;
        float frost = smoothstep(0.62, 0.8, soft3(p * 2.0 + 17.0) * 0.6 + soft3(p * 7.0) * 0.25 + vEdge * 0.4);
        lineShare = engraved;
        // the lines are cut into the ivory, old cracks cross it and its edges are worn and chipped
        float worn = smoothstep(0.55, 0.72, vEdge) * smoothstep(0.45, 0.7, soft3(p * 6.0 + 5.0));
        plateHigh = -engraved * 0.11 - crack * 0.04 - worn * 0.05 + frost * soft3(p * 16.0) * 0.03 * fadeFine + rimShare * 0.02;
        diffuseColor.rgb *= 0.82 + cloud * 0.34;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.95, 1.0), frost * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.2, 0.11), max(engraved * 0.75, max(crack * 0.85, worn * 0.6)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.64, 0.25), rimShare);
        `}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(${isEmber ? "roughness + (cloud - 0.5) * 0.45 - rimShare * 0.2" : "roughness + (cloud - 0.5) * 0.2 - rimShare * 0.3"}, 0.16, 1.0);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalness, 0.9, rimShare);`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = bumpBy(-vViewPosition, normal, plateHigh);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        ${isEmber ? `
        float flow = 0.55 + 0.9 * soft3(p * 1.6 + vec3(0.0, -uTime * 0.9, 0.0));
        totalEmissiveRadiance += mix(vec3(1.5, 0.2, 0.01), vec3(2.2, 0.85, 0.12), lineShare * flow * 0.6) * lineShare * flow * (0.85 + uBeat * 1.5);
        totalEmissiveRadiance += vec3(0.75, 0.16, 0.02) * rimShare * (0.3 + uBeat * 0.7);
        ` : `
        totalEmissiveRadiance += vec3(0.2, 0.65, 1.3) * lineShare * uBeat * 0.7 + vec3(0.5, 0.36, 0.14) * rimShare * uBeat * 0.3;
        `}`);
    if (!isEmber) shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", KEEP_IVORY);
  };
  material.customProgramCacheKey = () => (isEmber ? "twins ember plate" : "twins light plate");

  return material;
}

// The feathers, one instance each. `aGlow` is how loud the frequency of the feather is now: along a wing from the lowest sound to the highest
function buildFeatherMaterial(isEmber, uniforms) {
  const material = new THREE.MeshStandardMaterial({color: isEmber ? 0x241a17 : 0xc4dcf2, roughness: isEmber ? 0.6 : 0.42, metalness: isEmber ? 0.25 : 0.5,side: THREE.DoubleSide});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aGlow, aAcross; varying float vGlow; varying vec2 vOn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow; vOn = vec2(position.x, aAcross);");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uBeat, uTime; varying float vGlow; varying vec2 vOn;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float quill = 1.0 - smoothstep(0.03, 0.11, abs(vOn.y));
        float barbAt = vOn.x * 26.0 - abs(vOn.y) * 7.0;
        float barb = mix(0.5 + 0.5 * sin(barbAt * 6.2831), 0.5, clamp(fwidth(barbAt) * 2.0, 0.0, 1.0));
        float edge = smoothstep(0.45, 0.95, abs(vOn.y));
        float tip = smoothstep(0.35, 1.0, vOn.x);
        diffuseColor.rgb *= 0.72 + barb * 0.5 + quill * 0.35;
        ${isEmber ? "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.17, 0.165), edge * (1.0 - tip) * 0.5) * (0.45 + 0.55 * smoothstep(0.0, 0.4, vOn.x));"
                  : "diffuseColor.rgb *= mix(vec3(0.5, 0.68, 0.95), vec3(1.08), smoothstep(0.0, 0.6, vOn.x));"}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float loud = vGlow * vGlow;
        float upTo = 1.0 - smoothstep(vGlow * 1.05, vGlow * 1.05 + 0.1, vOn.x);
        ${isEmber ? `
        float spark = step(0.93, fract(sin(dot(floor(vec2(vOn.x * 40.0, vOn.y * 6.0)), vec2(12.9, 78.2))) * 43758.5));
        totalEmissiveRadiance += vec3(1.8, 0.42, 0.03) * (edge * tip * (0.3 + loud * 2.2) + quill * upTo * (0.15 + loud * 1.6) + tip * tip * tip * loud * 1.2 + spark * loud * 1.2);
        ` : `
        totalEmissiveRadiance += vec3(0.35, 0.8, 1.6) * (quill * upTo * (0.15 + loud * 1.5) + edge * (0.05 + loud * 0.35) + tip * tip * loud * 0.9);
        `}`);
    if (!isEmber) shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", KEEP_COLD);
  };
  material.customProgramCacheKey = () => (isEmber ? "twins ember feather" : "twins light feather");

  return material;
}

// The materials of one of the two
export function buildKind(isEmber, uniforms) {
  const glow = (r, g, b) => new THREE.MeshBasicMaterial({color: new THREE.Color(r, g, b)});

  return {
    isEmber,
    plate: buildPlateMaterial(isEmber, uniforms),
    feather: buildFeatherMaterial(isEmber, uniforms),
    under: new THREE.MeshStandardMaterial(isEmber ? {color: 0x17100f, roughness: 0.5, metalness: 0.7, flatShading: true} : {color: 0x1d3c6e, roughness: 0.75, metalness: 0.2, flatShading: true, emissive: 0x06162e}),
    ice: isEmber ? null : buildIceMaterial(uniforms),
    cloth: isEmber ? null : buildClothMaterial(uniforms),
    inner: isEmber ? null : glow(1.7, 1.15, 0.55),           // the light that shows in the gaps between his plates
    glow:isEmber ? glow(3.2, 0.95, 0.12) : glow(0.7, 2.1, 3.4),
    blade: isEmber ? new THREE.MeshStandardMaterial({color: 0x191210, roughness: 0.3, metalness: 0.8, flatShading: true, emissive: 0x3a0a02})
                   : new THREE.MeshPhysicalMaterial({color: 0x86c2f0, roughness: 0.1, metalness: 0.6, clearcoat: 1, flatShading: true, emissive: 0x0c3058, iridescence: 0.5}),
  };
}

// ---- Shapes ----

const at = new THREE.Vector3();
const round = (value, square) => Math.sign(value) * Math.abs(value) ** square;

// A plate round a limb that hangs down from its joint: `radius(v)` for the share v of its length
const buildSleeve = (length, radius, {from = 0, to = length, deep = 1, z = () => 0, a0 = -Math.PI, a1 = Math.PI, nu = 22, nv = 9, thick = 0.12, rim = 0.06} = {}) => {
  const ring = a1 - a0 > Math.PI * 1.99;

  return buildSheet((u, v) => {
    const angle = mix(a0, a1, u);
    const wide = radius(v);
    return at.set(Math.sin(angle) * wide, -mix(from, to, v), Math.cos(angle) * wide * deep + z(v));
  }, {nu, nv, thick, rim, ring, middle: (spot) => new THREE.Vector3(0, spot.y, z(0.5))});
};

// A cap like a shell, for shoulders, elbows and knees
const buildCap = (wide, high, deep, {from = 0, to = 0.62, a0 = -Math.PI, a1 = Math.PI, rim = 0.07, thick = 0.14} = {}) => {
  const ring = a1 - a0 > Math.PI * 1.99;

  return buildSheet((u, v) => {
    const angle = mix(a0, a1, u);
    const down = mix(Math.max(from, 0.02), to, v) * Math.PI;
    return at.set(Math.sin(down) * Math.sin(angle) * wide, Math.cos(down) * high, Math.sin(down) * Math.cos(angle) * deep);
  }, {nu: 24, nv: 8, thick, rim, ring, middle: () => new THREE.Vector3(0, -high * 0.2, 0)});
};

// A thin blade or fin: an outline in the plane x, y, `thick` with sharp edges
const buildFin = (pointList, thick = 0.1) => {
  const shape = new THREE.Shape(pointList.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: thick, bevelEnabled: true, bevelSize: thick * 0.5, bevelThickness: thick * 0.6, bevelSegments: 1});

  return asPlate(geometry.translate(0, 0, -thick / 2), 0.3);
};

const buildEgg = (wide, high, deep, detail = 2) => asPlate(new THREE.IcosahedronGeometry(1, detail).scale(wide, high, deep), 0.1);

// A crystal with six flat sides and a long point, from `from` towards `towards`
function buildCrystal(from, towards, length, radius) {
  const shaft = new THREE.CylinderGeometry(radius * 0.8, radius, length * 0.62, 6, 1, true).translate(0, length * 0.31, 0);
  const point = new THREE.ConeGeometry(radius * 0.8, length * 0.38, 6, 1, true).translate(0, length * 0.81, 0);
  const geometry = mergeGeometries([shaft, point]).toNonIndexed();
  geometry.computeVertexNormals();                        // flat sides
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...towards).normalize()));

  return asPlate(geometry.translate(...from), 0.1);
}

// One layer of the shoulder of the one of light: a long arched leaf of ivory that runs out to a point
const buildLeaf = (side, {from, long, wide, high, drop}) => buildSheet((u, v) => {
  const across = u * 2 - 1;
  const half = wide * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.12))) * (1 - v ** 4 * 0.94);
  return at.set(side * (from + v * long), high + Math.cos(across * Math.PI / 2) * 0.62 * (1 - v * 0.6) - drop * v * v, across * half);
}, {nu: 14, nv: 10, thick: 0.13, rim: 0.075, middle: (spot) => new THREE.Vector3(spot.x, spot.y - 3, 0)});

// The cloth of light: a panel that hangs from the belt
function buildPanel(material, {wide, long, x, z, turn}) {
  const geometry = new THREE.PlaneGeometry(wide, long, 10, 22).translate(0, -long / 2, 0);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, 0.1, z);
  mesh.rotation.y = turn;
  mesh.renderOrder = 2;

  return mesh;
}
const buildRodOf = (top, foot) => asPlate(new THREE.CylinderGeometry(top, foot, 1, 9, 1, false), 0);
const limbUnder = (length, top, foot) => asPlate(new THREE.CylinderGeometry(top, foot, length, 10, 1, true).translate(0, -length / 2, 0), 0);
const buildRing = (radius, thick) => asPlate(new THREE.TorusGeometry(radius, thick, 8, 24), 0.8);

// A line of light that runs round a body part, seen in the gap between two of its plates
const buildSeam = (wide, deep, y, thick = 0.07, from = 0, arc = Math.PI * 2) =>
  asPlate(new THREE.TorusGeometry(1, thick / wide, 6, 28, arc).rotateX(Math.PI / 2).rotateY(from).scale(wide, 1, deep).translate(0, y, 0), 0);

// The arm, the belly and the back of the one of light: thick plates one over another, their gold edges fine, with light in the gaps
const LIGHT_PLATE = {thick: 0.2, rim: 0.035};
function buildLightUpperArm() {
  return [[0.55, 1.65, 0.7, 0.82], [1.78, 2.6, 0.64, 0.77], [2.73, 3.45, 0.57, 0.72]]
    .map(([from, to, top, foot]) => buildSleeve(UPPER_ARM, (v) => mix(top, foot, v * v), {from, to, nv: 5, ...LIGHT_PLATE}));
}
function buildLightForeArm() {
  const shell = (a0, a1) => buildSleeve(FORE_ARM, (v) => 0.6 + Math.sin(Math.min(1, v * 1.5) * Math.PI) * 0.22 - v * 0.14, {from: 0.3, to: 2.75, a0, a1, nv: 8, ...LIGHT_PLATE});

  return [shell(-Math.PI + 0.16, -0.16), shell(0.16, Math.PI - 0.16),
          buildSleeve(FORE_ARM, (v) => 0.5 + v * 0.22, {from: 2.9, to: 3.66, nv: 4, ...LIGHT_PLATE}),
          buildSleeve(FORE_ARM, (v) => 0.66 + v * 0.14, {from: -0.05, to: 0.75, nv: 3, ...LIGHT_PLATE})];
}
function buildLightBack(side) {
  return [0, 1, 2, 3].map((number) => buildSheet((u, v) => {
    const x = side * mix(0.12, 2.1 - number * 0.28, u);
    const y = 3.5 - number * 0.82 - v * 0.95 - u * 0.25;
    return at.set(x, y, -(1.42 - number * 0.09 + v * 0.3) + (Math.abs(x) / 2.5) ** 2 * 0.8);
  }, {nu: 9, nv: 4, middle: (spot) => new THREE.Vector3(spot.x * 0.4, spot.y, 1), ...LIGHT_PLATE}));
}

// What the merged one carries more than each of the two: ledges like the courses of a wall on the breast, and battlements round the neck
function buildBastion(side) {
  const ledgeList = [0, 1, 2].map((number) => buildSheet((u, v) => {
    const x = side * mix(0.16, 2.5 - number * 0.45, u);
    const y = 3.35 - number * 0.85 - v * 0.5 + u * 0.25;
    return at.set(x, y, 2.3 - number * 0.2 + v * 0.22 - (Math.abs(x) / 3) ** 2 * 1.1);
  }, {nu: 9, nv: 3, thick: 0.24, rim: 0.05, middle: (spot) => new THREE.Vector3(spot.x * 0.4, spot.y, -1)}));
  const merlonList = [0.35, 0.85, 1.35, 1.85, 2.3].map((angle, number) =>
    asPlate(new THREE.BoxGeometry(0.42, 0.75 + (number % 2) * 0.45, 0.3).rotateY(side * angle).translate(side * Math.sin(angle) * 1.75, 4.35 + (number % 2) * 0.22, Math.cos(angle) * 1.2 - 0.1), 0.5));

  return [...ledgeList, ...merlonList];
}

// The one great sword of both, along +x from the fist at the guard: one half of the blade ice, the other cooled lava
function buildGreatSword(kindList) {
  const group = new THREE.Group();
  kindList.forEach((kind, index) => {
    const half = index ? -1 : 1;
    const blade = new THREE.Mesh(buildFin([[1.3, 0], [1.3, half * 0.95], [3.2, half * 0.7], [6.5, half * 0.85], [10.2, half * 1.08], [11.6, half * 0.62], [14, 0]], 0.26), kind.blade);
    blade.castShadow = true;
    const edge = new THREE.CatmullRomCurve3([[1.4, half * 0.99], [3.2, half * 0.74], [6.5, half * 0.89], [10.2, half * 1.12], [11.6, half * 0.66], [14, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "catmullrom", 0.05);
    group.add(blade, new THREE.Mesh(new THREE.TubeGeometry(edge, 40, 0.075, 6, false), kind.glow));
    fill(group, kind.plate, [buildFin([[0.7, 0], [0.9, half * 1.0], [0.3, half * 2.6], [1.9, half * 1.8], [1.5, half * 0.6], [1.9, 0]], 0.5),
                             asPlate(new THREE.CylinderGeometry(0.26, 0.28, 3.6, 8, 1, true, index ? 0 : Math.PI, Math.PI).rotateZ(Math.PI / 2).translate(-1.1, 0, 0), 0.15),
                             buildRing(0.3, 0.06).rotateY(Math.PI / 2).translate(index ? -0.75 : -1.25, 0, 0), buildEgg(0.42, 0.4, 0.4, 1).translate(-3.05 - index * 0.05, 0, 0)]);
  });
  group.add(new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.12, 0.72).translate(7, 0, 0), new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 2.0, 1.1)})));

  return group;
}

// A vein of light or of fire that leaves its own half over the breast and runs far into the other one
function buildVein(colour, towards, y, rise) {
  const way = new THREE.CatmullRomCurve3([[-1.0, 0], [-0.35, 0.3], [0.15, -0.12], [0.9, 0.38], [1.7, 0.1], [2.6, 0.55]].map(([x, up]) => {
    const spot = towards * x;
    return new THREE.Vector3(spot, y + up * rise, 2.62 - (spot / 2.6) ** 2 * 1.1);        // before the breast is broadened
  }));

  return new THREE.Mesh(new THREE.TubeGeometry(way, 40, 0.085, 6, false), new THREE.MeshBasicMaterial({color: new THREE.Color(...colour)}));
}

// The merged one is built broad: a breast like a fortress, great limbs, legs set wide, its wings rooted far back
function broaden({hips, waist, chest, neck, armList, legList, wingList, lowerList, coreList}) {
  const widen = (group, x, y, z) => {
    for (const item of group.children) {
      if (item.isMesh && !coreList.includes(item)) {
        item.scale.set(x, y, z);
        item.position.x *= x;
        item.position.z *= z;
      }
    }
  };
  widen(chest, 1.5, 1.08, 1.45);
  widen(waist, 1.6, 1, 1.45);
  widen(hips, 1.6, 1.05, 1.4);
  widen(neck, 1.55, 2.4, 1.45);
  neck.position.y += 1.75;                                  // the helm stands clear above the breast
  neck.position.z += 0.7;
  for (const core of coreList) core.position.z = 3.75;
  for (const arm of armList) {
    arm.shoulder.position.x *= 1.45;
    arm.pauldron.scale.setScalar(1.5);
    widen(arm.upper, 1.55, 1, 1.55);
    widen(arm.fore, 1.65, 1, 1.65);
    arm.hand.scale.setScalar(1.55);
  }
  for (const leg of legList) {
    leg.far = 2.3;
    widen(leg.thigh, 1.75, 1, 1.75);
    widen(leg.shin, 1.8, 1, 1.8);
    leg.foot.scale.setScalar(1.7);
  }
  for (const wing of [...wingList, ...lowerList]) {
    wing.position.x *= 1.5;
    wing.position.z -= 1.2;
  }
}

// Meshes of one bone: all its pieces of one material in one mesh
function fill(group, material, pieceList) {
  if (!pieceList.length) return;
  const mesh = new THREE.Mesh(mergeGeometries(pieceList), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

// A hand: a palm, four fingers of three parts and a thumb. It hangs down from the wrist; the fingers close round an axis along x
function buildHand(curl) {
  const pieceList = [buildEgg(0.56, 0.52, 0.3, 2).translate(0, -0.5, 0), buildSleeve(0.5, (v) => mix(0.42, 0.5, v), {from: -0.1, to: 0.34, deep: 0.62, nv: 3})];
  const bone = (from, to, thick) => {
    const way = to.clone().sub(from);
    const piece = asPlate(new THREE.CapsuleGeometry(thick, way.length(), 3, 8), 0.15);
    piece.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.normalize()));
    return piece.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  };
  const finger = (x, start, lengthList, turnList, thick) => {
    let from = start.clone().setX(x);
    let turn = 0;
    lengthList.forEach((length, place) => {
      turn += turnList[place];
      const to = from.clone().add(new THREE.Vector3(0, -Math.cos(turn) * length, Math.sin(turn) * length));
      pieceList.push(bone(from, to, thick * (1 - place * 0.16)));
      from = to;
    });
    pieceList.push(buildEgg(thick * 1.25, thick * 1.1, thick * 1.25, 1).translate(x, start.y - 0.04, start.z + 0.12));
  };
  for (const [place, x] of [-0.39, -0.13, 0.13, 0.39].entries()) finger(x, new THREE.Vector3(x, -0.92, 0.04), [0.44, 0.36, 0.3].map((length) => length * [0.92, 1.05, 1, 0.82][place]), [curl, curl * 1.25, curl], 0.115);
  const thumbFrom = new THREE.Vector3(-0.46, -0.3, 0.12);
  const thumbMid = new THREE.Vector3(-0.66, -0.72, 0.36 + curl * 0.1);
  pieceList.push(bone(thumbFrom, thumbMid, 0.15), bone(thumbMid, new THREE.Vector3(-0.54 + curl * 0.22, -1.06, 0.48 + curl * 0.12), 0.12));

  return pieceList;
}

// The sword, along +x from the grip
function buildSword(kind) {
  const group = new THREE.Group();
  const lengthList = [0.75, 1.2, 2.5, 4.5, 6.5, 8.6, 9.6, BLADE_LONG + 0.7];
  const wideList = kind.isEmber ? [0.34, 0.62, 0.46, 0.6, 0.5, 0.7, 0.44, 0.02] : [0.34, 0.6, 0.48, 0.44, 0.42, 0.56, 0.36, 0.02];
  const position = [];
  const ringAt = (place) => {
    const x = lengthList[place];
    const wide = wideList[place];
    return [new THREE.Vector3(x, wide, 0), new THREE.Vector3(x, 0, 0.11), new THREE.Vector3(x, -wide, 0), new THREE.Vector3(x, 0, -0.11)];
  };
  for (let place = 0; place < lengthList.length - 1; place += 1) {
    const [one, two] = [ringAt(place), ringAt(place + 1)];
    for (let side = 0; side < 4; side += 1) {
      const next = (side + 1) % 4;
      for (const spot of [one[side], one[next], two[next], one[side], two[next], two[side]]) position.push(spot.x, spot.y, spot.z);
    }
  }
  const blade = new THREE.BufferGeometry();
  blade.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  blade.computeVertexNormals();
  const bladeMesh = new THREE.Mesh(blade, kind.blade);
  bladeMesh.castShadow = true;
  group.add(bladeMesh);
  // the lit groove and the two edges
  const lit = [new THREE.BoxGeometry(7.6, 0.1, 0.25).translate(5, 0, 0)];
  for (const half of [-1, 1]) {
    const line = new THREE.CatmullRomCurve3(lengthList.slice(1).map((x, place) => new THREE.Vector3(x, half * wideList[place + 1], 0)));
    lit.push(new THREE.TubeGeometry(line, 30, 0.028, 4, false).toNonIndexed());
  }
  group.add(new THREE.Mesh(mergeGeometries(lit.map((piece) => (piece.index ? piece.toNonIndexed() : piece))), kind.glow));
  const guard = [buildFin([[0.3, 0.3], [0.55, 1.05], [0.2, 1.75], [1.25, 1.2], [0.95, 0.35], [1.25, 0], [0.95, -0.35], [1.25, -1.2], [0.2, -1.75], [0.55, -1.05], [0.3, -0.3]], 0.3),
                 asPlate(new THREE.CylinderGeometry(0.17, 0.2, 1.7, 10).rotateZ(Math.PI / 2).translate(-0.25, 0, 0), 0.15),
                 buildEgg(0.34, 0.3, 0.3, 1).translate(-1.3, 0, 0)];
  for (let number = 0; number < 4; number += 1) guard.push(buildRing(0.2, 0.035).rotateY(Math.PI / 2).translate(-0.85 + number * 0.38, 0, 0));
  fill(group, kind.plate, guard);
  group.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.26).translate(0.72, 0, 0.24), kind.glow), new THREE.Mesh(new THREE.OctahedronGeometry(0.26).translate(0.72, 0, -0.24), kind.glow));

  return group;
}

// ---- Wings ----

function buildFeatherShape(isEmber) {
  const along = 18;
  const position = [];
  const across = [];
  const spot = (step, side) => {
    const x = step / along;
    let wide = 0.5 * Math.sin(Math.PI * clamp(x * 0.82 + 0.1)) ** 0.55 * (1 - x ** 5 * 0.9);
    if (step === along) wide = 0.004;
    if (isEmber && step > 5 && (step + (side > 0 ? 2 : 0)) % 4 === 0) wide *= 0.45;           // burnt notches
    if (isEmber && step === along - 1) wide *= 0.3;
    const y = side * wide * (side > 0 ? 0.72 : 1);
    return [x, y, side === 0 ? 0.035 * (1 - x) : -Math.abs(side) * 0.025 + x * x * 0.05, side];
  };
  for (let step = 0; step < along; step += 1) {
    for (const [low, high] of [[-1, 0], [0, 1]]) {
      for (const [x, y, z, side] of [spot(step, low), spot(step + 1, low), spot(step + 1, high), spot(step, low), spot(step + 1, high), spot(step, high)]) {
        position.push(x, y, z);
        across.push(side);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aAcross", new THREE.Float32BufferAttribute(across, 1));
  geometry.computeVertexNormals();

  return geometry;
}

// Where each feather sits: on which bone of the wing, how far along it, how long and wide, in which layer
function planFeathers() {
  const list = [];
  const row = (bone, count, make) => {
    for (let number = 0; number < count; number += 1) list.push({bone, along: count > 1 ? number / (count - 1) : 0, ...make(count > 1 ? number / (count - 1) : 0, number)});
  };
  row(2, 12, (k) => ({long: 6.4 + 3 * Math.sin(Math.PI * (k * 0.75 + 0.1)), wide: 1.15, turn: mix(-1.45, -0.04, k ** 1.3), layer: 0, glow: 0.68 + k * 0.32}));
  row(1, 13, (k) => ({long: 6.2 - k * 0.5 + (k % 0.17) * 2, wide: 1.25, turn: mix(-1.62, -1.45, k), layer: 0, glow: 0.3 + k * 0.38}));
  row(0, 7, (k) => ({long: 3.6 + k * 2.2, wide: 1.2, turn: mix(-2.0, -1.62, k), layer: 0, glow: k * 0.3}));
  row(1, 12, (k) => ({long: 3.5, wide: 1.1, turn: mix(-1.75, -1.35, k), layer: 1, glow: 0.3 + k * 0.38}));
  row(2, 11, (k) => ({long: 4.3 - k * 1.2, wide: 0.9, turn: mix(-1.35, -0.12, k), layer: 1, glow: 0.68 + k * 0.32}));
  row(0, 7, (k) => ({long: 2.8, wide: 1.1, turn: mix(-2.0, -1.65, k), layer: 1, glow: k * 0.3}));
  row(0, 7, (k) => ({long: 1.6, wide: 0.85, turn: mix(-1.9, -1.6, k), layer: 2, glow: k * 0.3}));
  row(1, 13, (k) => ({long: 1.8, wide: 0.85, turn: mix(-1.7, -1.25, k), layer: 2, glow: 0.3 + k * 0.38}));
  row(2, 9, (k) => ({long: 2 - k * 0.7, wide: 0.65, turn: mix(-1.25, -0.2, k), layer: 2, glow: 0.68 + k * 0.32}));

  return list;
}

const BONE_LONG = [3.6, 4.6, 3.4];
const BONE_FOLDED = [-0.75, 1.75, -1.75];              // the angle of each bone, from outward towards up
const BONE_SPREAD = [0.72, 0.62, -0.02];

function buildWing(kind, side) {
  const group = new THREE.Group();
  const featherList = planFeathers();
  const shape = buildFeatherShape(kind.isEmber);
  const glowList = new THREE.InstancedBufferAttribute(new Float32Array(featherList.length), 1);
  shape.setAttribute("aGlow", glowList);
  const feathers = new THREE.InstancedMesh(shape, kind.feather, featherList.length);
  feathers.frustumCulled = false;
  feathers.castShadow = true;
  group.add(feathers);
  // The arm of the wing: three armoured bones, each along +x with a length of 1
  const boneList = [[0.55, 0.36], [0.36, 0.25], [0.25, 0.05]].map(([thick, thin], number) => {
    const sheet = buildSheet((u, v) => at.set(v, Math.sin(u * Math.PI * 2) * mix(thick, thin, v) * (1 + 0.15 * Math.sin(v * Math.PI)), Math.cos(u * Math.PI * 2) * mix(thick, thin, v) * 0.8),
                             {nu: 10, nv: 6, thick: 0.08, rim: 0.07, ring: true, middle: (spot) => new THREE.Vector3(spot.x, 0, 0)});
    const mesh = new THREE.Mesh(sheet, kind.plate);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  });
  const claw = [buildFin([[0, 0.28], [0.9, 0.55], [1.7, 0.1], [1.05, 0.22], [0.4, -0.2], [0, -0.25]], 0.16), buildEgg(0.42, 0.42, 0.36, 1)];
  const joint = new THREE.Mesh(mergeGeometries(claw), kind.plate);
  group.add(joint);

  const U = new THREE.Vector3();
  const N = new THREE.Vector3();
  const axisX = new THREE.Vector3();
  const axisY = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const jointList = Array.from({length: 4}, () => new THREE.Vector2());
  const sizes = new THREE.Vector3();

  // `spread` 0 folded to 1 wide open, `raise` turns the whole wing up, `sweep` turns it backwards, `curl` bends its end back
  group.pose = ({spread, raise, sweep, curl, now, readGlow}) => {
    U.set(side * Math.cos(sweep), 0, -Math.sin(sweep));
    N.crossVectors(U, UP).multiplyScalar(side);
    const angleList = BONE_FOLDED.map((folded, place) => mix(folded, BONE_SPREAD[place], spread) + raise * [1, 1.15, 1.3][place]);
    jointList[0].set(0, 0);
    angleList.forEach((angle, place) => jointList[place + 1].set(jointList[place].x + Math.cos(angle) * BONE_LONG[place], jointList[place].y + Math.sin(angle) * BONE_LONG[place]));
    const place3 = (u, v, layer, into) => into.copy(U).multiplyScalar(u).addScaledVector(UP, v).addScaledVector(N, layer - curl * (Math.max(0, u) / 11) ** 2);

    boneList.forEach((bone, place) => {
      const from = jointList[place];
      const to = jointList[place + 1];
      place3(from.x, from.y, 0.12, bone.position);
      place3(to.x, to.y, 0.12, axisX).sub(bone.position);
      const length = axisX.length();
      axisX.divideScalar(length);
      axisY.crossVectors(N, axisX).normalize();
      bone.quaternion.setFromRotationMatrix(matrix.makeBasis(axisX, axisY, spot.crossVectors(axisX, axisY)));
      bone.scale.set(length, 1, 1);
    });
    place3(jointList[2].x, jointList[2].y, 0.15, joint.position);
    joint.rotation.set(0, side > 0 ? -sweep : Math.PI + sweep, angleList[1] + 0.5);

    featherList.forEach((feather, number) => {
      const from = jointList[feather.bone];
      const to = jointList[feather.bone + 1];
      const u = mix(from.x, to.x, feather.along);
      const v = mix(from.y, to.y, feather.along);
      // a folded wing hangs: every feather turns down and closes up
      const shiver = Math.sin(now * 3.1 + number * 0.7) * 0.018;
      const angle = mix(-1.62 + (feather.turn + 1.5) * 0.14, feather.turn + raise * 0.55 * (feather.bone === 2 ? 1.2 : 0.7), spread) + shiver;
      const layer = -feather.layer * -0.17 + (number % 2) * 0.035 + feather.along * 0.05;
      place3(u, v, layer, spot);
      place3(u + Math.cos(angle) * feather.long, v + Math.sin(angle) * feather.long, layer - 0.1, axisX).sub(spot);
      const length = axisX.length();
      axisX.divideScalar(length);
      axisY.crossVectors(N, axisX).normalize();
      matrix.makeBasis(axisX, axisY, sizes.crossVectors(axisX, axisY));
      matrix.scale(sizes.set(length, feather.wide * (0.8 + 0.2 * spread), 1));
      matrix.setPosition(spot);
      feathers.setMatrixAt(number, matrix);
      glowList.setX(number, readGlow(feather.glow));
    });
    feathers.instanceMatrix.needsUpdate = true;
    glowList.needsUpdate = true;
  };

  return group;
}

// ---- The body ----

// `kindList`: the materials of side 0 and side 1, the same one twice for one of the two, both for the merged giant. `swordSides`: in which hands.
// `fused`: the plates of a body in which the two run through each other; such a giant has four wings, the lower ones crosswise
export function buildGiant(kindList, {swordSides = [0], fused = null} = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();                        // turned and leaned as one
  const hips = new THREE.Group();
  const waist = new THREE.Group();
  const chest = new THREE.Group();
  const neck = new THREE.Group();
  const head = new THREE.Group();
  root.add(body);
  body.add(hips);
  hips.add(waist);
  waist.add(chest);
  chest.add(neck);
  neck.add(head);
  hips.position.y = HIP_HIGH;
  waist.position.y = 0.55;
  chest.position.y = 2.05;
  neck.position.y = 4.15;
  head.position.y = 1.15;

  const coreList = [];
  const armList = [];
  const legList = [];
  const wingList = [];
  const lowerList = [];
  [-1, 1].forEach((side, index) => {
    const kind = kindList[index];
    const body_ = fused ?? kind.plate;
    const isLight = !kind.isEmber;
    const half = index ? {from: 0, to: Math.PI} : {from: -Math.PI, to: 0};
    const band = (y0, y1, wide, deep, more = {}) => buildBand({y0, y1, wide, deep, ...half, ...more}, {nu: 16, nv: 9, thick: 0.16, rim: 0.085, ...more.sheet});

    // hips: a belt, two skirt plates and a tabard before and behind
    fill(hips, kind.under, [buildEgg(1.15, 1.0, 0.85).translate(side * 0.1, -0.1, 0)]);
    if (isLight) {
      for (const panel of [{wide: 1.15, long: 6.2, x: side * 0.72, z: 1.2, turn: side * 0.14}, {wide: 1.3, long: 7.4, x: side * 0.8, z: -1.3, turn: -side * 0.2}, {wide: 1.5, long: 6.6, x: side * 1.85, z: -0.25, turn: side * 1.45}]) hips.add(buildPanel(kind.cloth, panel));
    }
    fill(hips, body_, [band(0.05, 0.75, () => 1.42, () => 1.06),
                            band(-0.55, 0.2, (v) => mix(1.72, 1.45, v), (v) => mix(1.28, 1.08, v)),
                            band(-1.1, -0.35, (v) => mix(1.95, 1.66, v), (v) => mix(1.42, 1.24, v), {from: index ? 0.55 : -Math.PI + 0.55, to: index ? Math.PI - 0.55 : -0.55}),
                            buildFin([[0, 0.5], [side * 0.82, 0.2], [side * 0.55, -1.9], [side * 0.12, -3.4], [0, -3.7]], 0.16).translate(0, 0, 1.34),
                            buildFin([[0, 0.3], [side * 0.9, 0.1], [side * 0.6, -2.4], [0, -4.2]], 0.14).translate(0, 0, -1.36),
                            buildRing(0.36, 0.09).translate(0, 0.4, 1.13)]);
    // the waist: narrow lames one over another
    fill(waist, kind.under, [asPlate(new THREE.CylinderGeometry(0.95, 0.95, 2.6, 12, 1, true, index ? 0 : Math.PI, Math.PI).scale(1, 1, 0.75).translate(0, 1.2, 0), 0)]);
    fill(waist, body_, [0, 1, 2].map((number) => band(number * 0.68 - 0.1, number * 0.68 + (isLight ? 0.46 : 0.72), (v) => mix(1.2, 1.36, v) + number * 0.09, (v) => mix(0.93, 1.08, v) + number * 0.08,
                                                     {keel: 0.12, dip: 0.3, sheet: isLight ? LIGHT_PLATE : {}})));
    if (isLight) fill(waist, kind.inner, [0, 1, 2].map((number) => buildSeam(1.25 + number * 0.09, 0.98 + number * 0.08, number * 0.68 - 0.18, 0.07, 0, Math.PI)));
    if (isLight && !fused) fill(chest, body_, buildLightBack(side));
    if (fused) fill(chest, body_, buildBastion(side));
    // the breast: broad and bulged, with a second plate on it, and the closing over the shoulders
    fill(chest, kind.under, [buildEgg(1.7, 1.9, 1.05).translate(side * 0.35, 1.8, 0)]);
    if (isLight) {                                        // inlays of clear ice on the breast and shards at the collar
      fill(chest, kind.ice, [buildCrystal([side * 0.95, 2.45, 1.9], [side * 0.9, 0.45, 0.12], 1.5, 0.27), buildCrystal([side * 0.75, 1.25, 1.95], [side * 0.8, -0.5, 0.1], 1.15, 0.2),
                             buildCrystal([side * 1.35, 4.0, -0.6], [side * 0.55, 1, -0.3], 1.7, 0.24), buildCrystal([side * 0.85, 4.1, -0.7], [side * 0.2, 1, -0.4], 1.2, 0.17)]);
    }
    fill(chest, body_, [band(-0.25, 3.5,(v) => 1.55 + Math.sin(v * 2.1) * 1.15, (v) => 1.14 + Math.sin(v * 2.5) * 0.62, {keel: 0.34, dip: 0.55, sheet: {nu: 20, nv: 14}}),
                             band(3.42, 4.3, (v) => mix(2.35, 0.82, v ** 0.75), (v) => mix(1.36, 0.7, v ** 0.75), {keel: 0.1}),
                             // pectoral plates
                             buildSheet((u, v) => {
                               const x = side * mix(0.55, 2.35 - v * 0.0, u);
                               const y = mix(1.55 + u * 0.75, 3.35 - u * 0.25, v);
                               const z = 1.93 - (Math.abs(x) / 2.9) ** 2 * 0.95 - (v - 0.55) ** 2 * 0.55 + 0.12;
                               return at.set(x, y, z);
                             }, {nu: 10, nv: 8, thick: 0.18, rim: 0.085, middle: (spot) => new THREE.Vector3(spot.x * 0.4, spot.y, -1)}),
                             // ribs under them
                             ...[0, 1].map((number) => buildSheet((u, v) => {
                               const x = side * mix(0.45, 2.0 - number * 0.3, u);
                               const y = 1.05 - number * 0.55 + u * 0.7 + v * 0.34;
                               return at.set(x, y, 1.82 - number * 0.18 - (Math.abs(x) / 2.6) ** 2 * 0.95);
                             }, {nu: 8, nv: 2, thick: 0.14, rim: 0.06, middle: (spot) => new THREE.Vector3(spot.x * 0.4, spot.y, -1)})),
                             // back: a ridge of fins and the root of the wing
                             ...[0, 1, 2].map((number) => buildFin([[0, 0], [1.1 + number * 0.2, 0.55], [0.1, 0.85]], 0.14).rotateY(Math.PI / 2).translate(side * 0.16, 0.7 + number * 1.05, -1.45)),
                             buildEgg(0.75, 1.15, 0.6, 2).translate(side * 1.05, 2.75, -1.4),
                             // high collar plate behind the neck
                             buildFin([[0, 3.9], [side * 1.55, 4.0], [side * 2.0, 5.25], [side * 0.95, 4.65], [0, 5.0]], 0.18).translate(0, 0, -0.75),
                             // half of the ring that holds the core
                             asPlate(new THREE.TorusGeometry(0.62, 0.15, 8, 16, Math.PI), 0.85).rotateZ(index ? -Math.PI / 2 : Math.PI / 2).translate(0, 1.95, 2.02)]);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0).scale(0.9, 1.25, 0.75), kind.glow);
    core.position.set(side * 0.02, 1.95, 2.0);
    chest.add(core);
    coreList.push(core);

    // neck and head
    fill(neck, kind.under, [asPlate(new THREE.CylinderGeometry(0.52, 0.68, 1.5, 12, 1, true, index ? 0 : Math.PI, Math.PI).translate(0, 0.4, 0), 0)]);
    fill(neck, body_, [0, 1].map((number) => band(-0.05 + number * 0.38, 0.45 + number * 0.38, (v) => mix(0.8, 0.62, v) - number * 0.05, (v) => mix(0.76, 0.6, v) - number * 0.05, {sheet: {nu: 10, nv: 3, rim: 0.05, thick: 0.1}})));
    fill(head, kind.under, [buildEgg(0.66, 0.78, 0.7).translate(side * 0.04, 0.1, 0)]);
    fill(head, kind.plate, [
      // skull
      buildSheet((u, v) => {
        const angle = mix(half.from, half.to, u);
        const y = mix(0.2, 1.18, v);
        const wide = Math.sqrt(Math.max(0, 1 - ((y - 0.2) / 1.0) ** 2));
        return at.set(Math.sin(angle) * wide * 0.82, y, Math.cos(angle) * wide * 0.98 - v * v * 0.12);
      }, {nu: 14, nv: 9, thick: 0.1, rim: 0.05, middle: () => new THREE.Vector3(0, 0.2, 0)}),
      // the guard of the face: down to a pointed chin
      buildSheet((u, v) => {
        const angle = side * u * 2.05;
        const front = Math.max(0, Math.cos(angle));
        const y = mix(-0.95 - front ** 3 * 0.32 + u * 0.55, 0.06 - front ** 8 * 0.08, v);
        const wide = mix(0.46, 0.83, v ** 0.6);
        return at.set(Math.sin(angle) * wide, y, Math.cos(angle) * wide * 1.08 + front ** 6 * 0.22);
      }, {nu: 12, nv: 7, thick: 0.1, rim: 0.055, middle: (spot) => new THREE.Vector3(0, spot.y, -0.1)}),
      // brow
      buildSheet((u, v) => {
        const angle = side * u * 1.7;
        const front = Math.cos(angle * 0.9);
        return at.set(Math.sin(angle) * 0.89, 0.28 + v * 0.22 - u * 0.02 - Math.max(0, front) ** 6 * 0.14, Math.cos(angle) * 1.05 + Math.max(0, front) ** 6 * 0.2);
      }, {nu: 9, nv: 2, thick: 0.14, rim: 0.05, middle: (spot) => new THREE.Vector3(0, spot.y, 0)}),
    ]);
    // the crest: a row of blades from the brow back, and a swept plate at each side; of the one of light they are clear ice
    fill(head, isLight ? kind.ice : kind.plate, [
      buildFin([[0.9, 0.75], [0.35, 1.5], [-0.3, 1.75], [-1.75, 2.35], [-1.05, 1.4], [-1.9, 1.3], [-0.95, 0.72], [-0.2, 1.0]], 0.09).rotateY(-Math.PI / 2).translate(side * 0.055, 0, 0),
      buildFin([[0.1, -0.12], [-0.3, 0.35], [-1.8, 1.25], [-1.0, 0.25], [-1.55, 0.1], [-0.55, -0.35]], 0.09).rotateY(-Math.PI / 2 + side * 0.22).translate(side * 0.86, 0.12, 0),
    ]);
    if (fused && index === 0) {                            // the helm of the merged one is split down the middle by a line of white gold
      const split = new THREE.CatmullRomCurve3([[0, -1.25, 1.02], [0, -0.45, 1.2], [0, 0.3, 1.27], [0, 0.95, 0.86], [0, 1.22, 0.05], [0, 0.95, -0.75]].map((point) => new THREE.Vector3(...point)));
      head.add(new THREE.Mesh(new THREE.TubeGeometry(split, 24, 0.085, 6, false), new THREE.MeshBasicMaterial({color: new THREE.Color(3, 2.3, 1.2)})));
      for (const [towards, y, rise, colour] of [[1, 3.0, 0.9, [0.6, 1.7, 3.2]], [-1, 2.35, 0.8, [3.2, 0.9, 0.08]], [1, 1.05, -0.7, [0.6, 1.7, 3.2]], [-1, 0.45, -0.9, [3.2, 0.9, 0.08]]]) {
        chest.add(buildVein(colour, towards, y, rise));
      }
    }
    // the slit of light in place of eyes, and the breathing lines
    const slit = new THREE.CatmullRomCurve3([[side * 0.05, -0.01, 1.18], [side * 0.36, 0.11, 1.06], [side * 0.7, 0.3, 0.66]].map((point) => new THREE.Vector3(...point)));
    const lineList = [new THREE.TubeGeometry(slit, 14, 0.066, 6, false).toNonIndexed()];
    for (let number = 0; number < 3; number += 1) lineList.push(new THREE.BoxGeometry(0.045, 0.34 - number * 0.07, 0.06).toNonIndexed().translate(side * (0.12 + number * 0.14), -0.62 + number * 0.05, 1.1 - number * 0.14));
    head.add(new THREE.Mesh(mergeGeometries(lineList), kind.glow));

    // arm
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 3.0, 3.15, 0);
    chest.add(shoulder);
    const pauldron = new THREE.Group();
    chest.add(pauldron);
    if (isLight) {                                        // three leaves of ivory one over another, each ending in crystal
      fill(pauldron, kind.plate, [buildLeaf(side, {from: -1.15, long: 3.0, wide: 1.55, high: 0.55, drop: 0.75}), buildLeaf(side, {from: -0.5, long: 3.0, wide: 1.45, high: -0.05, drop: 1.25}),
                                  buildLeaf(side, {from: 0.0, long: 2.5, wide: 1.25, high: -0.65, drop: 1.55}), buildLeaf(side, {from: -1.0, long: 1.9, wide: 0.9, high: 1.15, drop: 0.35}),
                                  buildRing(0.3, 0.07).rotateX(-0.45).translate(side * 0.2, 1.05, 1.0)]);
      fill(pauldron, kind.ice, [buildCrystal([side * 1.75, -0.2, 0], [side, 0.35, 0], 2.1, 0.28), buildCrystal([side * 2.3, -0.95, 0.35], [side, -0.25, 0.2], 1.5, 0.2),
                                buildCrystal([side * 2.3, -0.95, -0.45], [side, -0.1, -0.35], 1.3, 0.18), buildCrystal([side * 0.35, 1.3, -0.3], [side * 0.55, 1, -0.2], 2.5, 0.3),
                                buildCrystal([side * 0.95, 1.05, -0.65], [side * 1, 0.8, -0.4], 1.8, 0.22), buildCrystal([side * -0.15, 1.3, -0.6], [side * 0.15, 1, -0.45], 1.5, 0.19)]);
    } else {
      fill(pauldron, kind.plate, [
        buildCap(1.55, 1.25, 1.55, {to: 0.52}).translate(0, 0.05, 0),
        buildCap(1.74, 1.3, 1.7, {from: 0.34, to: 0.58}).translate(side * 0.12, -0.3, 0),
        buildCap(1.82, 1.3, 1.76, {from: 0.44, to: 0.64}).translate(side * 0.2, -0.62, 0),
        buildCap(1.1, 1.05, 1.15, {to: 0.4}).translate(side * 0.05, 0.42, 0),
        buildFin([[0, 0], [side * 1.2, 0.35], [side * 2.2, 1.7], [side * 0.85, 0.95], [side * -0.1, 0.75]], 0.2).translate(side * 0.45, 0.75, 0),
        buildFin([[0, 0], [side * 1.0, 0.1], [side * 1.7, 0.85], [side * 0.55, 0.55]], 0.16).translate(side * 0.95, 0.15, -0.7),
        buildRing(0.34, 0.08).rotateX(-0.5).translate(side * 0.2, 0.85, 1.05),
      ]);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), kind.glow);
    gem.position.set(side * 0.2, isLight ? 1.05 : 0.85, isLight ? 1.05 : 1.1);
    pauldron.add(gem);
    const upper = new THREE.Group();
    const fore = new THREE.Group();
    const hand = new THREE.Group();
    root.add(upper, fore, hand);
    fill(upper, kind.under, [limbUnder(UPPER_ARM, 0.56, 0.44), buildEgg(...(isLight ? [0.48, 0.48, 0.48] : [0.7, 0.7, 0.7]), 1), buildEgg(0.46, 0.46, 0.46, 1).translate(0, -UPPER_ARM, 0)]);
    if (isLight) fill(fore, kind.ice, [buildCrystal([side * 0.1, -0.25, -0.5], [side * 0.3, 0.7, -0.8], 1.9, 0.22), buildCrystal([side * 0.55, -1.7, -0.1], [side, 0.55, -0.3], 1.0, 0.15)]);
    fill(upper, kind.plate, isLight ? buildLightUpperArm() : [buildSleeve(UPPER_ARM, (v) => 0.73 - v * 0.17 + Math.sin(v * Math.PI) * 0.08, {from: 0.7, to: 3.35}),
                                                              buildSleeve(UPPER_ARM, (v) => 0.62 + v * 0.06, {from: 3.0, to: 3.45, nv: 2, rim: 0.07})]);
    fill(fore, kind.under, [limbUnder(FORE_ARM, 0.46, 0.34)]);
    fill(fore, kind.plate, [...(isLight ? buildLightForeArm() : [buildSleeve(FORE_ARM, (v) => 0.55 + Math.sin(Math.min(1, v * 1.5) * Math.PI) * 0.22 - v * 0.14, {from: 0.3, to: 3.2}),
                                                                 buildSleeve(FORE_ARM, (v) => 0.45 + v * v * 0.24, {from: 2.95, to: 3.66, nv: 4})]),
                            buildCap(0.66, 0.62, 0.66, {to: 0.55}).rotateX(-Math.PI / 2).translate(0, 0, -0.15),
                            buildFin([[0, 0], [1.3, 0.75], [0.35, -0.75]], 0.12).rotateY(Math.PI / 2).translate(0, -0.1, -0.55)]);
    if (isLight) {
      fill(upper, kind.inner, [buildSeam(0.63, 0.63, -1.71), buildSeam(0.58, 0.58, -2.66)]);
      fill(fore, kind.inner, [buildSeam(0.56, 0.56, -2.83), buildSeam(0.62, 0.62, -0.8),
                              ...[-1, 1].map((half) => asPlate(new THREE.BoxGeometry(0.09, 2.2, 0.09).translate(0, -1.55, half * 0.66), 0))]);
    }
    const isArmed = swordSides.includes(index);
    fill(hand, kind.plate, buildHand(isArmed ? 1.45 : 0.42));
    let sword = null;
    if (isArmed && !(fused && index)) {                    // the merged one holds one great sword in both hands
      sword = fused ? buildGreatSword(kindList) : buildSword(kind);
      root.add(sword);
    }
    armList.push({side, index, shoulder, pauldron, upper, fore, hand, sword, holds: isArmed, wrist: new THREE.Vector3(), grip: new THREE.Vector3()});

    // leg
    const thigh = new THREE.Group();
    const shin = new THREE.Group();
    const foot = new THREE.Group();
    root.add(thigh, shin, foot);
    fill(thigh, kind.under, [limbUnder(THIGH, 0.72, 0.5), buildEgg(0.75, 0.75, 0.75, 1)]);
    if (isLight) {
      fill(thigh, kind.ice, [buildCrystal([0, -2.1, 0.85], [0, -1, 0.12], 1.9, 0.24), buildCrystal([side * 0.8, -1.3, 0.15], [side * 0.45, -1, 0], 1.6, 0.2)]);
      fill(shin, kind.ice, [buildCrystal([0, -0.55, 0.75], [0, 1, 0.55], 1.7, 0.24), buildCrystal([0, -1.1, 0.7], [0, -1, 0.06], 2.3, 0.18), buildCrystal([side * 0.55, -0.5, 0.2], [side, 0.7, -0.2], 1.1, 0.16)]);
    }
    fill(thigh, kind.plate, [buildSleeve(THIGH, (v) => 0.93 - v * 0.34 + Math.sin(v * Math.PI) * 0.09, {from: 0.55, to: 4.35, nv: 10}),
                             // the hip plate that goes with the leg
                             buildSleeve(THIGH, (v) => 1.02 + v * 0.14, {from: -0.1, to: 1.6, a0: side > 0 ? 0.2 : -2.4, a1: side > 0 ? 2.4 : -0.2, nv: 4, rim: 0.08}),
                             buildSleeve(THIGH, (v) => 1.04 + v * 0.1, {from: 1.3, to: 2.5, a0: side > 0 ? 0.4 : -2.0, a1: side > 0 ? 2.0 : -0.4, nv: 3, rim: 0.08})]);
    fill(shin, kind.under, [limbUnder(SHIN, 0.52, 0.34), buildEgg(0.55, 0.55, 0.55, 1)]);
    fill(shin, kind.plate, [buildSleeve(SHIN, (v) => 0.6 + Math.sin(Math.min(1, v * 1.7) * Math.PI) * 0.2 - v * 0.2, {from: 0.4, to: 4.55, z: (v) => -Math.sin(Math.min(1, v * 1.8) * Math.PI) * 0.16, nv: 12}),
                            buildCap(0.66, 0.78, 0.6, {to: 0.55}).rotateX(Math.PI / 2).translate(0, -0.05, 0.4),
                            buildFin([[0, 0], [0.75, 1.15], [0.18, 0.95], [-0.1, 0.4]], 0.14).rotateY(-Math.PI / 2).translate(0, -0.2, 0.75),
                            buildFin([[0, -0.6], [0.3, -1.6], [0.05, -4.1], [-0.05, -0.8]], 0.12).rotateY(-Math.PI / 2).translate(0, 0, 0.62),
                            buildSleeve(SHIN, (v) => 0.46 + v * 0.14, {from: 4.3, to: 4.85, nv: 3})]);
    fill(foot, kind.plate, [
      ...[0, 1, 2, 3].map((number) => buildSheet((u, v) => {
        const angle = mix(-Math.PI / 2, Math.PI / 2, u);
        const z = -0.45 + number * 0.5 + v * 0.6;
        const wide = 0.68 - number * 0.09 - v * 0.06;
        return at.set(Math.sin(angle) * wide, -ANKLE_HIGH + 0.1 + Math.cos(angle) * (0.82 - number * 0.15 - v * 0.08), z);
      }, {nu: 10, nv: 3, thick: 0.1, rim: 0.06, middle: (spot) => new THREE.Vector3(0, -ANKLE_HIGH, spot.z)})),
      buildFin([[0, 0], [0.95, 0.04], [0, 0.45]], 0.5).rotateY(-Math.PI / 2).translate(0, -ANKLE_HIGH + 0.02, 1.65),
      asPlate(new THREE.BoxGeometry(1.15, 0.22, 2.4).translate(0, -ANKLE_HIGH + 0.11, 0.45), 0.2),
      buildCap(0.62, 0.55, 0.66, {to: 0.7}).translate(0, -0.1, -0.08),
    ]);
    legList.push({side, thigh, shin, foot, far: 1.1});

    const wing = buildWing(kind, side);
    wing.position.set(side * 1.15, 2.9, -1.75);
    chest.add(wing);
    wingList.push(wing);
    if (fused) {
      const lower = buildWing(kindList[1 - index], side);
      lower.position.set(side * 0.9, 1.3, -2.0);
      chest.add(lower);
      lowerList.push(lower);
    }
  });

  if (fused) broaden({hips, waist, chest, neck, armList, legList, wingList, lowerList, coreList});

  const [from, to, target, way, bend, pole, axisX, axisY, axisZ, middle] =Array.from({length: 10}, () => new THREE.Vector3());
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const inverse = new THREE.Matrix4();

  // Turns a bone, which hangs along -y, from `top` towards `foot` with its front to `front`
  const aim = (bone, top, foot, front) => {
    axisY.subVectors(top, foot).normalize();
    axisZ.copy(front).addScaledVector(axisY, -front.dot(axisY));
    if (axisZ.lengthSq() < 1e-6) axisZ.set(1, 0, 0).addScaledVector(axisY, -axisY.x);
    axisZ.normalize();
    axisX.crossVectors(axisY, axisZ);
    bone.position.copy(top);
    bone.quaternion.setFromRotationMatrix(matrix.makeBasis(axisX, axisY, axisZ));
  };
  // Two bones from `start` to `end`, the joint between them pushed towards `towards`: the joint comes into `bend`, `end` is kept in reach
  const reach = (start, end, one, two, towards) => {
    way.subVectors(end, start);
    const distance = clamp(way.length(), Math.abs(one - two) + 0.05, one + two - 0.02);
    way.normalize();
    const cos = clamp((one * one + distance * distance - two * two) / (2 * one * distance), -1, 1);
    pole.copy(towards).addScaledVector(way, -towards.dot(way)).normalize();
    bend.copy(start).addScaledVector(way, one * cos).addScaledVector(pole, one * Math.sqrt(1 - cos * cos));
    end.copy(start).addScaledVector(way, distance);
  };
  const inRoot = (object, spot, out) => object.localToWorld(out.copy(spot)).applyMatrix4(inverse);
  const front = new THREE.Vector3();
  const bladeWay = new THREE.Vector3();
  const none = new THREE.Vector3();

  root.coreList = coreList;
  root.chest = chest;
  root.head = head;

  // `spot` of the feet's middle, `yaw`, `lean` forwards, `roll`, `twist` of the breast, `nod` of the head; `hands[side]` = {at, way}: where the fist is
  // and where its sword points, both in the world; `feet[side]`: where each foot stands, in the world, or null for hanging legs
  root.pose = ({spot, yaw, scale = 1, lean = 0, roll = 0, twist = 0, turn = 0, nod = 0, breathe = 0, hands, feet = null, wing, core = 1, now, readGlow, drop = 0, hip = 0, tumble = 0}) => {
    // `drop` lowers the hips, `hip` turns them, `tumble` throws the whole body forwards or back about its hips
    const high = HIP_HIGH - drop;
    root.scale.setScalar(scale);
    root.rotation.set(tumble, yaw, 0, "YXZ");
    root.position.set(0, high, 0).applyEuler(root.rotation).multiplyScalar(-scale).add(spot);
    root.position.y += high * scale;
    hips.position.y = high;
    hips.rotation.set(lean * 0.4, hip, roll * 0.5);
    waist.rotation.set(lean * 0.35, twist * 0.5, roll * 0.3);      // the twist is of the breast against the hips
    chest.rotation.set(lean * 0.3 - breathe * 0.04, twist * 0.5, roll * 0.2);
    neck.rotation.set(nod * 0.4, turn * 0.4, 0);
    head.rotation.set(nod * 0.6, turn * 0.6, 0);
    root.updateMatrixWorld(true);
    inverse.copy(root.matrixWorld).invert();
    front.set(0, 0, 1);

    for (const arm of armList) {
      const side = arm.side;
      inRoot(chest, arm.shoulder.position, from);
      const hand = hands[arm.index];
      target.copy(hand.at).applyMatrix4(inverse);
      // the wrist stands back from the middle of the fist
      middle.copy(target).sub(from).normalize();
      to.copy(target).addScaledVector(middle, -0.95);
      reach(from, to, UPPER_ARM, FORE_ARM, none.set(side * 1, fused ? -0.4 : -0.55, fused ? 0.15 : -0.75));
      arm.pauldron.position.copy(arm.shoulder.position).add(middle.set(side * 0.35, 0.3, 0));
      const raised = clamp((bend.y - from.y) / UPPER_ARM + 0.6, 0, 1.3);
      arm.pauldron.rotation.set(0, 0, side * (raised * 0.42 - 0.12));
      aim(arm.upper, from, bend, front);
      aim(arm.fore, bend, to, front);
      // the hand: its grip along the sword, the rest along the forearm
      bladeWay.copy(hand.way).transformDirection(inverse);
      way.subVectors(to, bend).normalize();
      if (arm.holds || hand.holds) {                        // `hand.holds`: the other fist has taken the grip too
        axisX.copy(bladeWay);
        axisY.copy(way).addScaledVector(axisX, -way.dot(axisX)).negate();
        if (axisY.lengthSq() < 1e-4) axisY.set(0, 1, 0).addScaledVector(axisX, -axisX.y);
        axisY.normalize();
        axisZ.crossVectors(axisX, axisY);
      } else {
        axisY.copy(way).negate();
        axisZ.set(-side, 0, 0.3).addScaledVector(axisY, side * axisY.x).normalize();
        axisX.crossVectors(axisY, axisZ);
      }
      arm.hand.position.copy(to);
      arm.hand.quaternion.setFromRotationMatrix(matrix.makeBasis(axisX, axisY, axisZ));
      arm.grip.set(0, -1.0, 0.3).multiplyScalar(arm.hand.scale.x).applyQuaternion(arm.hand.quaternion).add(to);
      if (arm.sword) {
        arm.sword.position.copy(arm.grip);
        if (hand.pull > 0) {                                // at a blow the blade goes through the spot where the two meet
          middle.copy(hand.through).applyMatrix4(inverse).sub(arm.grip).normalize();
          bladeWay.lerp(middle, hand.pull).normalize();
        }
        axisY.crossVectors(axisZ.set(0, 0, 1), bladeWay).normalize();
        if (axisY.lengthSq() < 1e-4) axisY.set(0, 1, 0);
        axisZ.crossVectors(bladeWay, axisY);
        arm.sword.quaternion.setFromRotationMatrix(matrix.makeBasis(bladeWay, axisY, axisZ));
        if (fused) arm.sword.scale.y = bladeWay.y < 0 ? -1 : 1;        // the ice half stays on the ice side
      }
    }

    for (const leg of legList) {
      inRoot(hips, middle.set(leg.side * leg.far, -0.35, 0), from);
      const stands = feet?.[leg.side > 0 ? 1 : 0];
      if (stands) to.copy(stands).applyMatrix4(inverse).setY(to.y + ANKLE_HIGH * leg.foot.scale.y);
      else to.set(leg.side * 1.5, from.y - 9.0 + (leg.side > 0 ? 0.9 : 0) + Math.sin(now * 1.7 + leg.side) * 0.25, leg.side > 0 ? 0.4 : -1.6);
      reach(from, to, THIGH, SHIN, none.set(leg.side * 0.22, 0, 1));
      aim(leg.thigh, from, bend, front.set(leg.side * 0.2, 0, 1));
      aim(leg.shin, bend, to, front);
      leg.foot.position.copy(to);
      leg.foot.rotation.set(stands ? 0 : 0.55, leg.side * 0.2, 0);
    }
    front.set(0, 0, 1);

    wingList.forEach((item) => {
      item.scale.setScalar(wing.size ?? 1);
      item.pose({...wing, now, readGlow});
    });
    lowerList.forEach((item) => {                          // the lower pair of the merged one sweeps out and back, clear of the legs
      item.scale.setScalar((wing.size ?? 1) * 0.8);
      item.pose({...wing, spread: wing.spread * 0.95, raise: wing.raise - 0.4, sweep: wing.sweep + 0.6, now: now + 0.4, readGlow});
    });
    for (const item of coreList) item.scale.setScalar(core);
    root.updateMatrixWorld(true);
  };

  // Where the middle of the breast and the tip of a sword are now, in the world
  root.readCore = (out) => chest.localToWorld(out.set(0, 1.95, 2.25));
  root.readTip = (side, out) => root.localToWorld(out.copy(armList[side].sword ? armList[side].sword.position : armList[side].grip)
    .add(at.set(BLADE_LONG, 0, 0).applyQuaternion(armList[side].sword?.quaternion ?? quaternion.identity())));

  return root;
}
