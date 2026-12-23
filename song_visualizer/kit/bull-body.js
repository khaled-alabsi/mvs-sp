// The bull himself: a porcelain shell over a skeleton, the gold that fills his cracks, the holes that show the steel ribs and the great heart,
// horns, eyes, hooves and tail. `pose` sets him for one moment; nothing is remembered from the moment before.
import * as THREE from "three";
import {BONES, buildEyeGround, buildSkinShape, EYE, EYE_WAY, NOSTRIL} from "./bull-shape.js";

export const HOLES = 10;
export const HEART = new THREE.Vector3(1.6, 8.0, 0);

const NOISE = `
  float bHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  vec3 bHash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float bSoft(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(bHash(i), bHash(i + vec3(1,0,0)), f.x), mix(bHash(i + vec3(0,1,0)), bHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(bHash(i + vec3(0,0,1)), bHash(i + vec3(1,0,1)), f.x), mix(bHash(i + vec3(0,1,1)), bHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  // the plates of the glaze: how far to the nearest seam, a number of this plate, a number of the seam, and the plate's middle
  struct Plate { float edge; float own; float seam; vec3 middle; };
  Plate bPlate(vec3 p) {
    vec3 i = floor(p), f = fract(p), one = vec3(0), two = vec3(0);
    float first = 9.0, second = 9.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 g = vec3(x, y, z), spot = g + 0.12 + bHash3(i + g) * 0.76;
      float d = dot(spot - f, spot - f);
      if (d < first) { second = first; two = one; first = d; one = spot; } else if (d < second) { second = d; two = spot; }
    }
    // the true distance to the plane between the two middles, so a seam keeps one width
    float edge = dot((one + two) * 0.5 - f, normalize(two - one + 1e-5));
    return Plate(edge, bHash(i + one + 3.1), bHash(i * 2.0 + one + two + 7.7), i + one);
  }`;

const GOLD = new THREE.Color(1.0, 0.63, 0.19);

export function buildBullUniforms() {
  return {uClose: {value: 0}, uNow: {value: 0}, uFill: {value: 0}, uWet: {value: 0}, uNight: {value: 0}, uRim: {value: new THREE.Color(0x99bbff)}, uBeat: {value: 0},
          uNeutral: {value: 0.7}, uHoles: {value: Array.from({length: HOLES}, () => new THREE.Vector4(0, 0, 0, 0))}};
}

// The glaze. Everything is painted in the place a point has when he stands, so cracks and ornament stay on him as he moves
function buildPorcelain(uniforms, {hasCracks = true, isLid = false} = {}) {
  const isHorn = !hasCracks && !isLid;
  const material = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.07, side: hasCracks || isLid ? THREE.DoubleSide : THREE.FrontSide});
  material.defines = {...material.defines, ...(hasCracks ? {HAS_CRACKS: ""} : {}), ...(isLid ? {IS_LID: ""} : {}), ...(isHorn ? {IS_HORN: ""} : {})};
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aCrack, aThin, aOpen; varying vec3 vBind; varying float vCrack, vThin, vOpen;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vBind = position; vCrack = aCrack; vThin = aThin; vOpen = aOpen;
        #ifdef HAS_CRACKS
          // on a beat the great muscles of hump, shoulder and thigh jump out
          vec3 side_ = vec3(position.x, position.y, abs(position.z));
          float jump = 0.0;
          vec3 d1 = (side_ - vec3(3.1, 8.6, 2.6)) / vec3(1.2, 2.0, 1.2), d2 = (side_ - vec3(-5.6, 7.8, 2.1)) / vec3(1.3, 1.8, 1.2), d3 = (side_ - vec3(4.2, 12.4, 1.2)) / vec3(1.9, 1.4, 1.4);
          jump = exp(-dot(d1, d1)) * 0.2 + exp(-dot(d2, d2)) * 0.17 + exp(-dot(d3, d3)) * 0.22;
          transformed += objectNormal * jump * clamp(uBeat, 0.0, 1.0);
        #endif`)
      .replace("#include <common>", "#include <common>\nuniform float uBeat;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uNow, uFill, uWet, uNight, uBeat, uNeutral, uClose; uniform vec3 uRim; uniform vec4 uHoles[${HOLES}];
        varying vec3 vBind; varying float vCrack, vThin, vOpen; ${NOISE}
        float gGold = 0.0, gHot = 0.0, gHigh = 0.0, gPaint = 0.0, gChip = 0.0;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vBind;
        float grain = bSoft(p * 2.3);
        vec3 warp = vec3(bSoft(p * 1.4), bSoft(p * 1.4 + 11.0), bSoft(p * 1.4 + 23.0)) - 0.5;
        vec3 fine = vec3(bSoft(p * 5.0), bSoft(p * 5.0 + 5.0), bSoft(p * 5.0 + 9.0)) - 0.5;
        float rimHole = 9.0;
        #ifdef HAS_CRACKS
          Plate chip = bPlate(p * 2.1 + warp * 0.8);
          for (int i = 0; i < ${HOLES}; i++) {
            if (uHoles[i].w <= 0.02) continue;
            float away = length(chip.middle / 2.1 - uHoles[i].xyz) - uHoles[i].w;
            if (away < 0.0) discard;
            rimHole = min(rimHole, length(p - uHoles[i].xyz) - uHoles[i].w);
          }
        #endif
        // warm ivory white, cooler where the glaze lies thick, with a faint craze of fine lines
        // black glazed porcelain, deep as lacquer: the little colour it has lies far down, blue here and violet there
        vec3 glaze = mix(vec3(0.0035, 0.004, 0.011), vec3(0.011, 0.005, 0.016), smoothstep(0.3, 0.7, bSoft(p * 0.5))) * (0.8 + grain * 0.4);
        #ifdef IS_HORN
          glaze = mix(vec3(0.62, 0.55, 0.42), vec3(0.8, 0.76, 0.66), bSoft(p * 2.3)) * (0.9 + bSoft(p * vec3(2.0, 14.0, 14.0)) * 0.2);       // the horns stay pale bone
          // the black of the skull runs up into each root, so the horn grows out of it
          float grown = smoothstep(0.85, 1.25, length(vec3(p.x, p.y, abs(p.z)) - vec3(8.35, 10.3, 2.05)) + (bSoft(p * 4.0) - 0.5) * 0.2);
          glaze = mix(vec3(0.005, 0.004, 0.013), glaze, grown);
        #endif
        // our own painted blue: curling stems and leaves on the saddle, rosettes on shoulder, haunch and brow
        float paint = 0.0;
        vec3 q = vec3(p.x, p.y, abs(p.z));
        float wide = max(fwidth(p.x) + fwidth(p.y), 0.012);
        #define STROKE(dist, thick) (1.0 - smoothstep((thick) * 1.5 - wide, (thick) * 1.5 + wide, abs(dist)))
        for (int i = 0; i < 4; i++) {
          vec3 c = i == 0 ? vec3(3.0, 9.3, 3.1) : i == 1 ? vec3(-5.7, 8.1, 2.6) : i == 2 ? vec3(9.5, 10.0, 0.0) : vec3(-1.0, 9.3, 2.5);
          float size = i == 0 ? 1.45 : i == 1 ? 1.6 : i == 2 ? 0.62 : 0.8;
          vec3 d = (q - c) / size;
          if (i == 2) d = vec3(p.z, p.y - c.y, p.x - c.x) / size;      // the brow looks forward: its rosette is drawn from the front
          float r = length(d.xy) + abs(d.z) * 0.25;
          if (r > 1.35) continue;
          float a = atan(d.y, d.x);
          float petal = r - (0.56 + 0.17 * abs(sin(a * 4.0)));
          paint = max(paint, STROKE(petal * size, 0.04));
          paint = max(paint, STROKE((r - 0.26 - 0.05 * sin(a * 8.0)) * size, 0.03));
          paint = max(paint, step(r, 0.11));
          paint = max(paint, step(abs(r - 0.43), 0.09) * STROKE(sin(a * 16.0 + r * 9.0) * 0.1, 0.022) * 0.75);
          paint = max(paint, STROKE((r - 0.98 - 0.2 * sin(a * 3.0 + r * 5.0)) * size, 0.028) * step(0.1, sin(a * 2.5 + 1.0)));
          paint = max(paint, step(abs(r - 0.92), 0.12) * step(0.82, sin(a * 11.0 + r * 8.0)) * 0.8);
        }
        float saddle = smoothstep(10.1, 10.7, p.y) * smoothstep(-6.5, -5.5, p.x) * smoothstep(6.8, 5.8, p.x);
        if (saddle > 0.0) {
          float stem = q.z - 0.75 - 0.32 * sin(p.x * 2.3);
          float leaf = sin(p.x * 9.2 - q.z * 5.0 * sign(stem));
          paint = max(paint, saddle * max(STROKE(stem, 0.045), step(abs(stem), 0.34) * smoothstep(0.75, 0.9, leaf) * 0.8));
          paint = max(paint, saddle * STROKE(q.z - 0.12, 0.03));
        }
        // a brush's touch: the colour lies in hairs along the stroke, pooled here and thin there
        float hairs = bSoft(p * vec3(5.0, 21.0, 9.0) + warp * 3.0);
        paint *= 0.62 + 0.38 * smoothstep(0.2, 0.62, hairs) + grain * 0.12;
        vec3 cobalt = mix(vec3(0.015, 0.07, 0.42), vec3(0.004, 0.012, 0.13), smoothstep(0.25, 0.75, bSoft(p * 3.3) * 0.7 + hairs * 0.3));
        #ifdef IS_HORN
          paint = 0.0;
        #endif
        // a thin gold line runs round every stroke of the cobalt
        float thread = smoothstep(0.08, 0.3, paint) * (1.0 - smoothstep(0.34, 0.62, paint));
        glaze = mix(glaze, cobalt, smoothstep(0.3, 0.7, paint));
        #ifdef HAS_CRACKS
          // what a near lens finds on an old glaze: a crackle of hair lines, chips down to the biscuit, pin holes and dust
          float near_ = 1.0 - smoothstep(0.02, 0.07, wide);
          if (near_ > 0.0) {
            Plate crackle = bPlate(p * 3.6 + warp * 1.6 + fine);
            float hairLine = (1.0 - smoothstep(0.006, 0.006 + wide * 4.0, crackle.edge)) * step(crackle.seam, 0.62);
            glaze += vec3(0.035, 0.032, 0.05) * hairLine * near_;
            float broke = bSoft(p * 2.0 + 31.0) * 0.66 + bSoft(p * 7.0) * 0.34;
            float spot = smoothstep(0.79, 0.805, broke) * near_;
            float ring = smoothstep(0.77, 0.788, broke) * (1.0 - spot) * near_;
            vec3 biscuit = mix(vec3(0.05, 0.035, 0.028), vec3(0.14, 0.11, 0.09), bSoft(p * 26.0));
            glaze = mix(glaze, biscuit, spot);
            glaze *= 1.0 - ring * 0.45;
            gChip = spot;
            gHigh -= spot * (0.035 + bSoft(p * 19.0) * 0.02);
            glaze *= 1.0 - smoothstep(0.87, 0.91, bSoft(p * 17.0)) * 0.35 * near_;       // pin holes
            float upward = smoothstep(10.2, 12.4, p.y) + smoothstep(9.6, 10.6, p.y) * step(7.5, p.x);
            float dust = smoothstep(0.62, 0.8, bSoft(p * 31.0) * 0.55 + bSoft(p * 2.4) * 0.45) * min(upward, 1.0) * near_;
            glaze = mix(glaze, vec3(0.16, 0.12, 0.1), dust * 0.4);
            gChip = max(gChip, dust * 0.5);
          }
        #endif
        float gold = thread * 0.85, dark = 0.0, leaf = 0.5, vein = 0.0;
        #ifdef HAS_CRACKS
          // where the porcelain plates of the legs and flanks meet, a hair of old gold
          if (p.y < 8.5 && abs(p.z) > 1.0) {
            Plate join_ = bPlate(p * vec3(1.15, 0.62, 1.15) + warp * 0.5 + 17.0);
            gold = max(gold, (1.0 - smoothstep(0.006, 0.006 + wide * 0.9, join_.edge)) * step(join_.seam, 0.5) * (1.0 - smoothstep(6.0, 8.5, p.y)) * 0.8);
          }
        #endif
        #ifdef HAS_CRACKS
          float since = uNow - vCrack;
          float open = smoothstep(0.0, 0.18, since);
          vec3 at = p * 0.7 + warp * 0.75 + fine * 0.13;
          float soft = fwidth(at.x) + fwidth(at.y) + 0.002;
          if (open > 0.0 || uFill > 0.01) {
            Plate big = bPlate(at);
            // a vein of metal in the crack, half round, swelling unevenly and wider the more he has taken
            float thick = (0.014 + min(uFill, 1.0) * 0.034) * (0.55 + bSoft(p * 1.9) * 0.9);
            float seam = open * step(big.seam, 0.86) * (1.0 - smoothstep(thick - soft, thick + soft, big.edge));
            float bead = seam * sqrt(max(0.0, 1.0 - pow(big.edge / thick, 2.0)));
            // only in the last part it floods the plates, one after another, until he is gold all over
            float creep = (uFill - 0.95 - big.own * 0.55) * 1.7 + (grain - 0.5) * 0.18;
            float plate = smoothstep(-soft, soft, creep - big.edge) * step(0.97, uFill);
            gold = max(gold, max(seam, plate));
            leaf = big.own;
            vein = bead;
            dark = open * step(big.seam, 0.86) * (1.0 - smoothstep(thick + 0.012, thick + 0.012 + soft, big.edge)) * (1.0 - seam) * (1.0 - plate) * 0.65;
            gHot = seam * exp(-max(since, 0.0) * 0.65);
            gHigh = bead * (0.05 + thick * 1.2);
          }
          if (since > 0.5) {
            Plate small = bPlate(p * 2.1 + warp * 0.8 + fine * 0.3);
            float fineThick = 0.02;
            float hair = step(small.seam, 0.24) *(1.0 - smoothstep(fineThick - soft, fineThick + soft * 2.0, small.edge)) * smoothstep(0.5, 1.6, since);
            gold = max(gold, hair);
            gHigh = max(gHigh, hair * sqrt(max(0.0, 1.0 - pow(small.edge / fineThick, 2.0))) * 0.03);
          }
          if (rimHole < 0.55) {      // where a piece broke out, a thick rounded lip of gold with runs hanging from it
            float wideLip = 0.2 + bSoft(p * 2.6) * 0.24;
            float lip = 1.0 - smoothstep(wideLip - 0.02, wideLip + 0.02, rimHole);
            gold = max(gold, lip);
            gHigh = max(gHigh, lip * sqrt(max(0.0, 1.0 - pow((rimHole - wideLip * 0.4) / (wideLip * 0.65), 2.0))) * 0.17);
            dark *= 1.0 - lip;
          }
          // round the eyes: folds of skin and a fine craze in the glaze
          vec3 fromEyeWay = vec3(p.x, p.y, abs(p.z)) - vec3(${EYE.x.toFixed(3)}, ${EYE.y.toFixed(3)}, ${EYE.z.toFixed(3)});
          float fromEye = length(fromEyeWay);
          float round_ = smoothstep(1.25, 0.45, fromEye);
          if (round_ > 0.0) {
            // long wrinkles that follow the brow and the lower lid, broken here and there, not rings
            float line_ = fromEyeWay.y * 2.3 - fromEyeWay.x * fromEyeWay.x * 1.6 + bSoft(p * 3.5) * 0.9;
            float fold = pow(abs(sin(line_ * 6.0)), 14.0) * smoothstep(0.35, 0.65, bSoft(p * 2.2 + 4.0));
            gHigh -= fold * 0.026 * round_ * smoothstep(0.24, 0.38, fromEye);
            glaze *= 1.0 - fold * 0.14 * round_;
            Plate craze = bPlate(p * 7.0 + warp);
            glaze *= 1.0 - 0.16 * round_ * (1.0 - smoothstep(0.006, 0.028, craze.edge)) * step(craze.seam, 0.55);
          }
        #endif
        #ifdef IS_LID
          Plate craze = bPlate(p * 11.0);
          glaze *= 1.0 - 0.18 * (1.0 - smoothstep(0.008, 0.035, craze.edge)) * step(craze.seam, 0.5);
          gold = smoothstep(0.0, 0.1, (uFill - 1.05) * 1.7 - bSoft(p * 3.0) * 0.7);        // the lids turn gold with the rest of him
          gold = max(gold, (1.0 - smoothstep(0.004, 0.014, bPlate(p * 4.0 + 2.0).edge)) * smoothstep(0.3, 0.8, uFill));
          // two fine gold lines follow the lids round the eye
          float ring = length(p.xy / vec2(0.74, p.y > 0.0 ? 0.64 : 0.52)) + (bSoft(p * 7.0) - 0.5) * 0.11;
          gold = max(gold, (1.0 - smoothstep(0.004, 0.01, abs(ring - 0.64))) * step(0.42, bSoft(p * 3.3 + 2.0)) * 0.9);
          gold = max(gold, (1.0 - smoothstep(0.003, 0.008, abs(ring - 0.87))) * step(0.55, bSoft(p * 4.1 + 7.0)) * 0.8);
        #endif
        gGold = gold;
        gPaint = min(paint, 1.0);
        vec3 goldColour = vec3(${GOLD.r.toFixed(3)}, ${GOLD.g.toFixed(3)}, ${GOLD.b.toFixed(3)});
        goldColour *= (1.0 - paint * 0.45) * (0.88 + leaf * 0.24);      // the painting can still be read through the leaf
        goldColour = mix(goldColour, vec3(1.0, 0.8, 0.36), vein * 0.5);
        diffuseColor.rgb = mix(mix(glaze, vec3(0.04, 0.025, 0.02), dark * (1.0 - gold)), mix(goldColour, vec3(0.13, 0.06, 0.012), dark), gold);
        if (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.025, 0.02, 0.025); gGold = 0.0; gHot = 0.0; }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float speck = smoothstep(0.62, 0.75, bSoft(vBind * 6.0));
        roughnessFactor = mix(mix(mix(0.24, 0.05, uWet * speck), 0.85, gChip), 0.1 + bSoft(vBind * 4.0) * 0.1, gGold);
        if (!gl_FrontFacing) roughnessFactor = 0.6;`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = gGold;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          float high = gHigh * 1.0 + bSoft(vBind * 1.7) * 0.012;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          float facing = clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
          vec3 goldGlow = vec3(1.0, 0.52, 0.1);
          totalEmissiveRadiance += goldGlow * (gHot * 2.2 + gGold * uNight * (0.1 + uBeat * 0.14));
          // light shines into the thin glaze at ears, fold and edges, and along the outline
          totalEmissiveRadiance += (1.0 - gGold) * (vThin * vThin * vec3(0.012, 0.005, 0.01) + uRim * pow(1.0 - facing, 4.0) * 0.12);
          if (!gl_FrontFacing) totalEmissiveRadiance = vec3(0.16, 0.05, 0.012) * (0.15 + uBeat) * smoothstep(4.0, 0.0, length(vBind - vec3(${HEART.x}, ${HEART.y}, 0.0)));
        }`)
      // His own neutral light: the coloured sky may tint the plain, but white porcelain stays white and gold stays gold
      .replace("#include <opaque_fragment>", `
        if (gl_FrontFacing) {
          float lum = dot(outgoingLight, vec3(0.3, 0.55, 0.15));
          float keep = uNeutral * (1.0 - gGold * 0.75) * (1.0 - gPaint * 0.7);
          outgoingLight = mix(outgoingLight, vec3(lum) * vec3(1.02, 1.0, 0.97), keep);
          float key = clamp(dot(normal, normalize(vec3(-0.5, 0.55, 0.66))) * 0.75 + 0.25, 0.0, 1.0);
          outgoingLight = outgoingLight * (1.0 - 0.3 * uNeutral) + diffuseColor.rgb * vec3(1.0, 0.97, 0.93) * key * key * uNeutral * mix(0.62, 0.4, gGold);
        }
        if (gGold > 0.0) {
          // polished metal: a mirror of dark ground, bright horizon and sky, and two hard lamps, whatever the mood's light
          vec3 back = reflect(-normalize(vViewPosition), normal);
          float up = dot(back, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
          float sky = mix(0.1, 1.5, smoothstep(-0.3, 0.02, up));
          sky = mix(sky, 0.42, smoothstep(0.06, 0.5, up));
          sky = mix(sky, 1.0, smoothstep(0.65, 0.95, up));
          float lamps = pow(max(dot(back, normalize(vec3(-0.55, 0.6, 0.55))), 0.0), 40.0) * 3.0 + pow(max(dot(back, normalize(vec3(0.8, 0.2, 0.4))), 0.0), 14.0) * 0.9;
          // in the last light the sky itself is bright, so the gold holds back and keeps its own dark and light
          vec3 metal = (diffuseColor.rgb * sky * 0.95 + mix(diffuseColor.rgb, vec3(1.0, 0.95, 0.8), 0.5) * lamps) * (1.0 - smoothstep(1.3, 1.7, uFill) * 0.24);
          outgoingLight = mix(outgoingLight, metal + totalEmissiveRadiance, gGold * 0.8);
        }
        #ifdef HAS_CRACKS
          outgoingLight *= mix(vec3(0.26, 0.24, 0.3), vec3(1.0), smoothstep(0.05, 0.95, vOpen));      // shade in the hollows, a little cool
        #endif
        #ifndef IS_HORN
        if (gl_FrontFacing && gGold < 1.0) {
          // the sky in the lacquer: a blue and violet sheen where the form turns away, and a hard bright line along his back
          // and every outline that looks up, so that he never melts into what is behind him
          vec3 eyeWay = normalize(vViewPosition);
          vec3 upWay = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float turned = 1.0 - clamp(abs(dot(eyeWay, normal)), 0.0, 1.0);
          float up = dot(normal, upWay);
          float mirrored = dot(reflect(-eyeWay, normal), upWay);
          vec3 tint = mix(vec3(0.03, 0.11, 0.62), vec3(0.34, 0.06, 0.6), smoothstep(0.35, 0.65, bSoft(vBind * 0.42 + 3.0)));
          tint = mix(tint, vec3(0.085, 0.075, 0.5), uClose);      // close up the lid and the skin round it are one glaze
          vec3 sheen = tint * (pow(turned, 2.6) * 0.3 + smoothstep(0.3, 0.9, mirrored) * 0.028);
          vec3 rim = (vec3(0.45, 0.55, 1.0) + uRim * 0.8) * pow(turned, 5.0) * (0.2 + smoothstep(-0.1, 0.6, up) * 1.9);
          // close to the eye the lens sees only him: there the lacquer takes more of the sky, so the picture is never black
          sheen += uClose * (tint * (0.035 + turned * 0.22) + vec3(0.35, 0.45, 0.9) * pow(max(up, 0.0), 3.0) * 0.09);
          // the flat ears would catch the whole sky at once and read as pale: they get little of it
          float ear = 1.0 - smoothstep(0.7, 1.3, length(vec3(vBind.x, vBind.y, abs(vBind.z)) - vec3(7.5, 8.3, 2.7)));
          outgoingLight *= 1.0 - ear * 0.45 * (1.0 - gGold);
          outgoingLight += (sheen + rim) * (1.0 - gGold) * (1.0 - ear * 0.8) * (0.1 + 0.9 * smoothstep(0.15, 0.75, vOpen));      // none deep in a slit
        }
        #endif
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => (hasCracks ? "bull-glaze" : isLid ? "bull-lid" : "bull-horn");

  return material;
}

const clampUnit = (value) => Math.min(1, Math.max(-1, value));

// The eyeball: a dark white at the rim, a wide brown iris with fibres, a level oblong pupil with a thin ember in it, and the
// plain and sky mirrored on its wet front. All of it is drawn from the place on the ball, x to the side and y up.
function buildEyeGlass(uniforms, ember) {
  const glass = new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.015});
  glass.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {uRim: uniforms.uRim, uEmber: {value: ember}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBall;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBall = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform vec3 uRim; uniform vec3 uEmber; varying vec3 vBall; ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 q = vBall.xy - vec2(0.0, 0.012);
        float soft = fwidth(q.x) + fwidth(q.y);
        float out_ = length(q / vec2(0.265, 0.205));                                  // 1 at the iris' rim
        float turn = atan(q.y * 1.3, q.x);
        float fibre = bSoft(vec3(turn * 9.0, out_ * 2.2, 1.0)) * 0.6 + bSoft(vec3(turn * 27.0, out_ * 5.0, 3.0)) * 0.4;
        vec3 iris = mix(vec3(0.05, 0.017, 0.004), vec3(0.28, 0.11, 0.02), smoothstep(0.25, 0.75, fibre));
        iris = mix(vec3(0.34, 0.16, 0.03) * (0.6 + fibre), iris, smoothstep(0.42, 0.7, out_));      // amber round the pupil
        iris = mix(iris, vec3(0.022, 0.008, 0.003), smoothstep(0.8, 1.0, out_));
        vec3 white = mix(vec3(0.05, 0.022, 0.014), vec3(0.3, 0.19, 0.15), smoothstep(1.3, 1.75, out_) * (0.4 + bSoft(vBall * 14.0) * 0.6));
        vec2 half_ = vec2(0.135, 0.05);
        vec2 past = abs(q) - half_ + 0.045;
        float toPupil = length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - 0.045 + (bSoft(vBall * 40.0) - 0.5) * 0.008;
        // the small dark grains that hang from a grazing animal's upper pupil edge
        toPupil = min(toPupil, length(vec2(mod(q.x + 0.016, 0.032) - 0.016, q.y - half_.y)) - 0.014 + smoothstep(0.05, 0.1, abs(q.x)));
        vec3 eyeColour = mix(white, iris, 1.0 - smoothstep(1.0 - 0.02, 1.04, out_));
        eyeColour = mix(vec3(0.002, 0.003, 0.006), eyeColour, smoothstep(-soft, soft, toPupil));
        float shade = 1.0 - smoothstep(0.02, 0.17, q.y - q.x * q.x * -0.6) * 0.6;       // the upper lid and lashes shade it
        diffuseColor.rgb = eyeColour * shade;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          totalEmissiveRadiance += diffuseColor.rgb * 0.18;
          totalEmissiveRadiance += uEmber * 0.4 * (1.0 - smoothstep(0.001, 0.012, length(vec2(max(abs(q.x) - 0.07, 0.0), q.y))));
          vec3 turned = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
          vec3 seen = mix(vec3(0.95, 0.66, 0.46) + uRim * 0.4, uRim * 0.3 + vec3(0.04, 0.07, 0.16), smoothstep(0.02, 0.45, turned.y));
          if (turned.y < 0.0) {
            Plate salt = bPlate(vec3(turned.xz / (0.16 - turned.y) * 1.7, 0.5));
            seen = mix(vec3(0.62, 0.58, 0.56), vec3(0.2, 0.17, 0.17), 1.0 - smoothstep(0.02, 0.09, salt.edge)) * (1.0 + turned.y * 0.9);
          }
          seen *= 1.0 - (1.0 - smoothstep(0.0, 0.05, abs(turned.y + 0.04))) * 0.6 * step(0.45, bSoft(vec3(turned.xz * 9.0, 2.0)));     // hills on the horizon
          float front = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          totalEmissiveRadiance += seen * (0.055 + pow(1.0 - front, 2.0) * 0.55) * (0.4 + shade * 0.6);
          // the sky's bright window high on the glass, and the sun as a small hard point
          vec2 pane = (vBall.xy - vec2(-0.12, 0.085)) * vec2(1.0, 1.7) + vec2(0.0, pow(vBall.x + 0.12, 2.0) * 3.0);
          float window = (1.0 - smoothstep(0.035, 0.06, length(pane))) * smoothstep(0.003, 0.007, abs(vBall.x + 0.115));
          totalEmissiveRadiance += (vec3(0.75, 0.82, 1.0) + uRim * 0.3) * window * 0.95 + vec3(2.2) * (1.0 - smoothstep(0.008, 0.016, length(vBall.xy - vec2(0.1, -0.05))));
        }`);
  };
  glass.customProgramCacheKey = () => "bull-eye";

  return glass;
}

// Many shapes as one, so hundreds of lashes are one draw
function mergeShapes(shapeList) {
  const placeList = [];
  const normalList = [];
  const indexList = [];
  for (const shape of shapeList) {
    const from = placeList.length / 3;
    placeList.push(...shape.attributes.position.array);
    normalList.push(...shape.attributes.normal.array);
    indexList.push(...[...shape.index.array].map((index) => index + from));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normalList, 3));
  geometry.setIndex(indexList);

  return geometry;
}

// One eye in its own space: z looks out of the head, y is up, `front` is the x that points to the nose.
const EYE_BALL = 0.43;
function buildEye(front, ground, {glass, lidPaint, margin, lash, flesh, plain}) {
  const eye = new THREE.Group();
  const centre = 0.065 - EYE_BALL;
  const ballAt = (x, y) => centre + Math.sqrt(Math.max(0.004, EYE_BALL * EYE_BALL - x * x - y * y));
  // the opening between the lids: an almond with pointed corners, the corner at the nose a little lower
  const edge = (angle) => {
    const x = Math.cos(angle) * 0.345;
    const high = Math.sin(angle);
    return [x, Math.sign(high) * Math.abs(high) ** 1.3 * (high > 0 ? 0.185 : 0.135) - (x / 0.345) * front * 0.035];
  };

  const ball = new THREE.Mesh(new THREE.SphereGeometry(EYE_BALL, 96, 72), glass);
  ball.position.z = centre;
  eye.add(ball);

  // the lids are one piece round the opening: a thick rounded rim that lies on the ball, then folds, then it sinks into the head
  const around = 128;
  const rowList = [-0.06, -0.02, 0, 0.025, 0.05, 0.08, 0.11, 0.15, ...Array.from({length: 34}, (_, number) => 0.175 + number * 0.025)];
  const placeList = [];
  const indexList = [];
  for (let i = 0; i <= around; i += 1) {
    const angle = (i / around) * Math.PI * 2;
    const [x, y] = edge(angle);
    const up = Math.max(0, Math.sin(angle));
    const outer = [Math.cos(angle) * 0.74, Math.sin(angle) * (Math.sin(angle) > 0 ? 0.64 : 0.52)];
    for (const v of rowList) {
      const share = Math.max(0, v);
      const px = x + (outer[0] - x) * share;
      const py = y + (outer[1] - y) * share;
      // from the ball's surface out to the skin itself, so the lid grows out of the head with no rim round it
      const inner = Math.min(ballAt(px, py), 0.08);
      const blend = Math.min(1, share / 0.6) ** 2 * (3 - 2 * Math.min(1, share / 0.6));
      const rest = inner + (ground(px, py) - 0.012 - inner) * blend;
      const rim = 0.05 * Math.sin(Math.min(1, share / 0.2) * Math.PI * 0.55) * (1 - blend);
      const swell = Math.sin(Math.min(1, share) * Math.PI) * (0.045 + up * 0.05);
      const fold = Math.max(0, Math.sin((share - 0.2) * 17 + Math.sin(angle * 3) * 0.6)) ** 0.6 - 0.5;
      const crease = fold * (0.022 + up * 0.034) * Math.min(1, Math.max(0, (share - 0.2) * 6)) * (1 - share);
      // never under the skin while it is away from the rim, or the skin's cut edge would show through
      const made = rest + rim + swell + crease;
      // it never dips under the skin: the edge one sees is then its own smooth outline, not where two surfaces cross
      const least = ground(px, py) + 0.03 - Math.max(0, share - 0.72) * 0.07;
      placeList.push(px, py, v < 0 ? ballAt(px, py) - 0.02 - v * -0.2 : share < 0.2 ? made : Math.max(made, least));
    }
  }
  const rows = rowList.length;
  for (let i = 0; i < around; i += 1) for (let j = 0; j < rows - 1; j += 1) {
    const a = i * rows + j;
    const b = a + rows;
    indexList.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const lids = new THREE.BufferGeometry();
  lids.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  lids.setIndex(indexList);
  lids.computeVertexNormals();
  eye.add(new THREE.Mesh(plain(lids), lidPaint));

  // the dark wet margin of the lids
  const spotAt = (angle, lift) => {
    const [x, y] = edge(angle);
    return [x, y, ballAt(x, y) + lift];
  };
  eye.add(new THREE.Mesh(buildTaper(Array.from({length: 49}, (_, number) => spotAt((number / 48) * Math.PI * 2, 0.022)), () => 0.02, {steps: 160, around: 10}), margin));

  // lashes: long ones hang from the upper lid over the eye, short ones stand out from the lower
  const lashList = [];
  for (const [count, from, to, long, hang] of [[64, 0.12, 0.88, 0.2, 1], [34, 1.18, 1.82, 0.07, -0.35]]) {
    for (let number = 0; number < count; number += 1) {
      const chance = Math.abs(Math.sin(number * 12.9898 + long * 78.233) * 43758.5453) % 1;
      const angle = Math.PI * (from + ((number + chance * 0.8) / count) * (to - from));
      const [x, y, z] = spotAt(angle, 0.05);
      const reach = long * (0.65 + chance * 0.55) * (0.55 + Math.abs(Math.sin(angle)) * 0.45);
      const aside = x * 0.45 + (chance - 0.5) * 0.05;
      lashList.push(buildTaper([[x, y + 0.004, z], [x + aside * reach * 2, y + reach * 0.12 * hang, z + reach * 0.6], [x + aside * reach * 4.4, y - reach * 0.42 * hang, z + reach * 0.82]],
        (share) => 0.0085 * (1 - share) + 0.0008, {steps: 10, around: 5}));
    }
  }
  eye.add(new THREE.Mesh(mergeShapes(lashList), lash));

  // the tear duct in the corner by the nose
  const duct = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16).scale(0.062, 0.038, 0.035), flesh);
  const [x, y] = edge(front > 0 ? 0 : Math.PI);
  duct.position.set(x * 0.93, y, ballAt(x * 0.93, y) + 0.008);
  duct.rotation.z = -front * 0.35;
  eye.add(duct);

  return eye;
}

// A tube that narrows from its foot to its tip
export function buildTaper(spots, radiusAt, {steps = 40, around = 16} = {}) {
  const curve = new THREE.CatmullRomCurve3(spots.map((spot) => new THREE.Vector3(...spot)), false, "centripetal");
  const frames = curve.computeFrenetFrames(steps, false);
  const placeList = [];
  const indexList = [];
  const point = new THREE.Vector3();
  for (let i = 0; i <= steps; i += 1) {
    const share = i / steps;
    const middle = curve.getPointAt(share);
    for (let j = 0; j <= around; j += 1) {
      const turn = (j / around) * Math.PI * 2;
      point.copy(middle).addScaledVector(frames.normals[i], Math.cos(turn) * radiusAt(share)).addScaledVector(frames.binormals[i], Math.sin(turn) * radiusAt(share));
      placeList.push(point.x, point.y, point.z);
    }
  }
  for (let i = 0; i < steps; i += 1) for (let j = 0; j < around; j += 1) {
    const a = i * (around + 1) + j;
    const b = a + around + 1;
    indexList.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(placeList, 3));
  geometry.setIndex(indexList);
  geometry.computeVertexNormals();
  geometry.userData.curve = curve;

  return geometry;
}

// The maker's mark, on the gold ring of one horn
function paintMark() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 1024, height: 128});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#d9a53e";
  pen.fillRect(0, 0, 1024, 128);
  pen.fillStyle = "#14276e";
  pen.fillRect(0, 6, 1024, 8);
  pen.fillRect(0, 114, 1024, 8);
  pen.font = "bold 68px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (const x of [256, 768]) pen.fillText("PJ ABSI", x, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return texture;
}

// The steel heart: two ventricles that end in one point, two atria over them, thick arteries and veins, riveted bands whose seams alone glow.
// `squeeze` presses it together with a kick.
function buildHeart() {
  const steel = new THREE.MeshStandardMaterial({color: 0x97a3b6, metalness: 0.82, roughness: 0.34});
  const deep = new THREE.MeshStandardMaterial({color: 0x5a6274, metalness: 0.85, roughness: 0.4});
  const brass = new THREE.MeshStandardMaterial({color: 0xc9a26a, metalness: 0.95, roughness: 0.3});
  const seam = new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 0.5, 0.06)});
  const heart = new THREE.Group();
  const lower = new THREE.Group();
  const upper = new THREE.Group();
  heart.add(lower, upper);
  const rivetList = [];

  // a chamber: a ball drawn down to a point that leans to one side; its bands lie flat round it
  const chamber = (parent, [x, y, z], [wide, high, thick], point, paint, bandList) => {
    const at = (round, up) => {
      const flat = Math.sqrt(Math.max(0, 1 - up * up));
      const down = Math.max(0, -up);
      const taper = 1 - down * down * 0.55 * Math.min(1, Math.abs(point) * 3);
      return new THREE.Vector3(x + Math.cos(round) * flat * wide * taper + down * down * point, y + up * high * (up < 0 ? 1 + down * 0.25 : 1), z + Math.sin(round) * flat * thick * taper);
    };
    const shape = new THREE.SphereGeometry(1, 48, 32);
    const spots = shape.attributes.position;
    for (let index = 0; index < spots.count; index += 1) {
      const up = clampUnit(spots.getY(index));
      const spot = at(Math.atan2(spots.getZ(index), spots.getX(index)), up);
      spots.setXYZ(index, spot.x, spot.y, spot.z);
    }
    shape.computeVertexNormals();
    parent.add(new THREE.Mesh(shape, paint));
    for (const up of bandList) {
      const ring = Array.from({length: 33}, (_, number) => at((number / 32) * Math.PI * 2, up).toArray());
      parent.add(new THREE.Mesh(buildTaper(ring, () => 0.075, {steps: 96, around: 8}), brass));
      const glow = Array.from({length: 33}, (_, number) => at((number / 32) * Math.PI * 2, up + 0.09).toArray());
      parent.add(new THREE.Mesh(buildTaper(glow, () => 0.022, {steps: 96, around: 5}), seam));
      for (let number = 0; number < 20; number += 1) rivetList.push({parent, spot: at((number / 20) * Math.PI * 2, up).multiplyScalar(1).add(new THREE.Vector3(0, -0.02, 0))});
    }
  };
  chamber(lower, [-0.32, -0.15, 0], [0.92, 1.15, 0.86], 0.62, steel, [0.45, -0.1, -0.62]);
  chamber(lower, [0.5, 0.0, 0.18], [0.74, 0.95, 0.7], 0.15, deep, [0.35, -0.3]);
  chamber(upper, [-0.55, 0.98, -0.1], [0.6, 0.52, 0.6], 0, deep, [0.1]);
  chamber(upper, [0.62, 0.92, -0.05], [0.55, 0.48, 0.56], 0, steel, [0.05]);

  // the great vessels: the arch of the aorta, the pulmonary trunk, two hollow veins, and small vessels over the muscle
  for (const [parent, spotList, thick, paint] of [
    [upper, [[-0.15, 0.7, 0.15], [-0.1, 1.55, 0.25], [0.25, 2.05, 0.1], [0.85, 1.95, -0.2], [1.1, 1.2, -0.45], [1.15, 0.2, -0.55]], 0.3, steel],
    [upper, [[0.15, 0.65, 0.55], [0.0, 1.35, 0.7], [-0.55, 1.7, 0.45], [-1.3, 1.75, 0.2]], 0.24, deep],
    [upper, [[-0.8, 1.1, -0.2], [-0.95, 1.8, -0.25], [-1.0, 2.5, -0.3]], 0.2, steel],
    [upper, [[0.2, 2.0, 0.1], [0.2, 2.55, 0.15]], 0.12, deep],
    [upper, [[0.6, 2.05, -0.05], [0.75, 2.55, -0.1]], 0.11, deep],
    [lower, [[0.1, 0.75, 0.85], [-0.05, 0.1, 0.95], [-0.25, -0.5, 0.88], [0.05, -1.05, 0.55]], 0.085, brass],
    [lower, [[-0.02, 0.15, 0.96], [0.45, -0.2, 0.92], [0.7, -0.65, 0.6]], 0.055, brass],
    [lower, [[-0.2, -0.45, 0.9], [-0.7, -0.75, 0.6], [-0.75, -1.1, 0.25]], 0.05, brass],
  ]) {
    parent.add(new THREE.Mesh(buildTaper(spotList, (share) => thick * (1 - share * 0.22), {steps: 36, around: 14}), paint));
    for (const share of [0.99, 0.55]) {
      const curve = new THREE.CatmullRomCurve3(spotList.map((spot) => new THREE.Vector3(...spot)), false, "centripetal");
      const collar = new THREE.Mesh(new THREE.TorusGeometry(thick * (1 - share * 0.22) * 1.08, thick * 0.2, 8, 24), brass);
      collar.position.copy(curve.getPointAt(share));
      collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(share));
      parent.add(collar);
    }
  }
  const rivetShape = new THREE.SphereGeometry(0.052, 8, 6);
  for (const {parent, spot} of rivetList) {
    const rivet = new THREE.Mesh(rivetShape, steel);
    rivet.position.copy(spot).add(new THREE.Vector3(0, 0.11, 0));
    parent.add(rivet);
  }

  return {group: heart, squeeze(much) {
    lower.scale.set(1 - much * 0.17, 1 - much * 0.08, 1 - much * 0.17);
    upper.scale.setScalar(1 + much * 0.1);
    seam.color.setRGB(1.2 + much * 1.8, 0.35 + much * 0.65, 0.04 + much * 0.08);
  }};
}

export function buildBullBody(uniforms) {
  const boneList = BONES.map(([name]) => Object.assign(new THREE.Bone(), {name}));
  const bone = {};
  const rest = {};
  BONES.forEach(([name, parent, x, y, z], number) => {
    bone[name] = boneList[number];
    rest[name] = new THREE.Vector3(x, y, z);
    if (parent) {
      boneList[number].position.copy(rest[name]).sub(rest[parent]);
      bone[parent].add(boneList[number]);
    } else boneList[number].position.copy(rest[name]);
  });
  const group = new THREE.Group();
  const geometry = buildSkinShape();
  geometry.setAttribute("aCrack", new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(1e5), 1));
  const skin = new THREE.SkinnedMesh(geometry, buildPorcelain(uniforms));
  skin.add(bone.root);
  group.add(skin);
  group.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(boneList));
  skin.frustumCulled = false;
  skin.castShadow = true;
  skin.receiveShadow = true;

  // What rides on one bone, given in the standing pose's places
  const carry = (name, mesh, spot = null) => {
    mesh.position.copy(spot ?? new THREE.Vector3()).sub(rest[name]);
    mesh.traverse((part) => { part.castShadow = true; part.receiveShadow = true; });
    bone[name].add(mesh);
    return mesh;
  };
  const plain = (shape) => {
    const count = shape.attributes.position.count;
    shape.setAttribute("aCrack", new THREE.BufferAttribute(new Float32Array(count).fill(1e5), 1));
    shape.setAttribute("aThin", new THREE.BufferAttribute(new Float32Array(count), 1));
    shape.setAttribute("aOpen", new THREE.BufferAttribute(new Float32Array(count).fill(0.5), 1));      // as free as the skin round the eye
    return shape;
  };

  // 1. Horns: ivory porcelain with gold points, forward and up in a long curve
  const horn = buildPorcelain(uniforms, {hasCracks: false});
  const goldMetal = new THREE.MeshStandardMaterial({color: 0xe8ac42, metalness: 1, roughness: 0.24});
  const darkSteel = new THREE.MeshStandardMaterial({color: 0x2a2f3a, metalness: 0.9, roughness: 0.35});
  const tipList = [];
  for (const z of [-1, 1]) {
    // thick at the root, which lies inside the bone of the skull, then out, forward and up
    const spotList = [[8.45, 9.75, z * 0.9], [8.35, 10.3, z * 2.05], [8.85, 10.5, z * 3.15], [10.2, 11.05, z * 3.55], [11.45, 12.25, z * 3.25], [12.05, 13.75, z * 2.7]];
    // narrow at its open foot, which would else stick out of the bone as a flat black corner
    const radius = (share) => (0.84 * (1 - share) ** 0.78 + 0.025) * (0.4 + 0.6 * Math.min(1, share / 0.14));
    const shape = plain(buildTaper(spotList, radius, {steps: 56, around: 20}));
    carry("head", new THREE.Mesh(shape, horn));
    const curve = shape.userData.curve;
    const tip = buildTaper([0.74, 0.82, 0.9, 1].map((share) => curve.getPointAt(share).toArray()), (share) => radius(0.74 + share * 0.26) * 1.05, {steps: 20, around: 20});
    carry("head", new THREE.Mesh(tip, goldMetal));
    tipList.push(curve.getPointAt(1));
    // one thick gold band with an edge at each end; the one toward the camera's usual side carries the maker's mark
    const share = 0.3;
    const long = 0.55;
    const thick = radius(share) * 1.13;
    const way = curve.getTangentAt(share);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(thick * 0.97, thick * 1.04, long, 48, 1, true), z > 0
      ? new THREE.MeshStandardMaterial({map: paintMark(), metalness: 0.55, roughness: 0.3, emissive: 0x2a1c08}) : goldMetal);
    band.quaternion.copy(turn);
    carry("head", band, curve.getPointAt(share));
    for (const end of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.TorusGeometry(thick * (end < 0 ? 1.0 : 0.94), 0.1, 14, 56).rotateX(Math.PI / 2), goldMetal);
      edge.quaternion.copy(turn);
      carry("head", edge, curve.getPointAt(share).addScaledVector(way, (end * long) / 2));
    }
  }

  // 2. Eyes: large, dark and wet under a heavy porcelain lid with lashes; a thin ember in the pupil
  const ember = new THREE.MeshBasicMaterial({color: new THREE.Color(0.5, 0.14, 0.01)});
  const eyeParts = {
    glass: buildEyeGlass(uniforms, ember.color),
    lidPaint: buildPorcelain(uniforms, {hasCracks: false, isLid: true}),
    margin: new THREE.MeshPhysicalMaterial({color: 0x1b0c08, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08}),
    lash: new THREE.MeshStandardMaterial({color: 0x1a0d06, roughness: 0.5, metalness: 0.2}),
    flesh: new THREE.MeshPhysicalMaterial({color: 0x2c100e, roughness: 0.25, clearcoat: 1}),
    plain,
  };
  for (const z of [-1, 1]) {
    // smaller than a grazing animal's, under the brow
    const [size, ground] = [0.8, buildEyeGround(z, 0.02)];
    const eye = buildEye(z, (x, y) => ground(x * size, y * size) / size, eyeParts);
    eye.scale.setScalar(size);
    const way = new THREE.Vector3(EYE_WAY.x, EYE_WAY.y, z * EYE_WAY.z);
    eye.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(way, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
    carry("head", eye, new THREE.Vector3(EYE.x, EYE.y, z * EYE.z).addScaledVector(way, -0.02));
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({color: 0x120606, roughness: 0.8, emissive: 0x3a0e02}));
    carry("head", nostril, new THREE.Vector3(NOSTRIL.x - 0.14, NOSTRIL.y, z * NOSTRIL.z));
  }

  // the dark of the mouth with a glow deep in the throat, and a tongue that goes down with the jaw: seen only as it opens
  const throat = new THREE.MeshStandardMaterial({color: 0x1a0406, roughness: 0.7, emissive: 0x5a0e02, side: THREE.DoubleSide});
  const mouthList = [carry("head", new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16).scale(0.55, 0.18, 0.4), throat), new THREE.Vector3(9.35, 7.12, 0))];
  const tongue = new THREE.MeshStandardMaterial({color: 0x571416, roughness: 0.35});
  mouthList.push(carry("jaw", new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12).scale(0.48, 0.09, 0.3).rotateZ(-0.3), tongue), new THREE.Vector3(9.6, 6.82, 0)));

  // 3. Cloven hooves of dark steel with a gold band
  for (const [name, x, z] of [["fHoofL", 3.98, 2.2], ["fHoofR", 3.98, -2.2], ["rHoofL", -6.17, 1.9], ["rHoofR", -6.17, -1.9]]) {
    const hoof = new THREE.Group();
    hoof.scale.set(name.startsWith("f") ? 1.3 : 1.18, 1, name.startsWith("f") ? 1.3 : 1.18);
    for (const half of [-1, 1]) {
      // two toes with a cleft between them, their points turned a little outward
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.56, 0.74, 24, 1, false).scale(1.3, 1, 0.5), darkSteel);
      toe.position.set(0.06, 0.37, half * 0.27);
      toe.rotation.y = -half * 0.14;
      hoof.add(toe);
    }
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.07, 10, 36).rotateX(Math.PI / 2), goldMetal);
    band.position.y = 0.72;
    hoof.add(band);
    carry(name, hoof, new THREE.Vector3(x, 0, z));
  }

  // 4. The tassel of the tail: long strands
  const strand = new THREE.MeshStandardMaterial({color: 0x1c2a5c, metalness: 0.6, roughness: 0.35});
  const tassel = new THREE.Group();
  for (let number = 0; number < 46; number += 1) {
    const turn = number * 2.4;
    const out = 0.08 + (number % 7) * 0.045;
    const long = 1.5 + (number % 5) * 0.22;
    const hair = buildTaper([[0, 0.1, 0], [Math.cos(turn) * out * 1.6, -long * 0.45, Math.sin(turn) * out * 1.6], [Math.cos(turn) * out - 0.15, -long, Math.sin(turn) * out]],
                            (share) => 0.055 * (1 - share) + 0.008, {steps: 8, around: 5});
    tassel.add(new THREE.Mesh(hair, number % 5 ? strand : goldMetal));
  }
  carry("tail4", tassel, new THREE.Vector3(-9.7, 4.4, 0));

  // 5. Under the shell: ribs, spine and the heart
  const ribSteel = new THREE.MeshStandardMaterial({color: 0x333a47, metalness: 0.95, roughness: 0.42});
  for (const [number, x] of [-2.8, -1.7, -0.6, 3.5].entries()) {        // none before the heart
    const name = x < 0 ? "spine" : "chest";
    const [high, wide] = [[1.25, 1.55, 2.0, 1.9][number], [0.85, 1.15, 1.65, 1.6][number]];       // well inside the drawn-up flank
    for (const z of [-1, 1]) {
      const spotList = [0, 0.2, 0.4, 0.6, 0.8, 1].map((share) => {
        const turn = 0.12 + share * 2.6;
        return [x - share * 0.55, (x < 0 ? 9.5 : 9.1) + Math.cos(turn) * high, z * Math.sin(turn) * wide];
      });
      carry(name, new THREE.Mesh(buildTaper(spotList, (share) => 0.13 - share * 0.07, {steps: 26, around: 8}), ribSteel));
    }
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.14, 8, 18).rotateY(Math.PI / 2), ribSteel);
    carry(name, knot, new THREE.Vector3(x, x < 0 ? 10.3 : 10.9, 0));
  }
  const heart = buildHeart();
  carry("chest", heart.group, HEART);
  const heartLight = new THREE.PointLight(0xd5e2ff, 0, 8, 1.4);
  carry("chest", heartLight, HEART.clone().add(new THREE.Vector3(0.8, 1.0, 2.2)));
  heartLight.castShadow = false;

  const turnList = BONES.map(([name]) => name);
  const spotList = new THREE.Vector3();
  const topHigh = Object.fromEntries(["fScapL", "fScapR", "rThighL", "rThighR"].map((name) => [name, bone[name].position.y]));

  return {group, skin, bone, rest, tipList,
    // the ember in his pupils, 0 quiet to 1 loud
    setEmber(level) { ember.color.setRGB(0.35 + level * 1.5, 0.08 + level * 0.45, 0.01); },
    squeeze(much) { heart.squeeze(much); },
    // a point of the standing bull, given where it is now
    where(name, spot, into = spotList) {
      return bone[name].localToWorld(into.copy(spot).sub(rest[name]));
    },
    pose({x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0, neck = 0, head = 0, turn = 0, tilt = 0, jaw = 0, tail = 0, tailSide = 0, breath = 0, beat = 0, legs = []}) {
      for (const name of turnList) bone[name].rotation.set(0, 0, 0);
      group.position.set(x, y, z);
      group.rotation.set(roll, yaw, pitch, "YXZ");
      // he carries his head low and his horns forward, whatever else he does; the mouth opens only when he means it
      const [low, face] = [neck - 0.24, head - 0.05];
      bone.neck1.rotation.set(0, turn * 0.35, low * 0.55);
      bone.neck2.rotation.set(0, turn * 0.35, low * 0.45);
      bone.head.rotation.set(tilt, turn * 0.3, face);
      const open = Math.max(0, jaw - 0.15) * 1.6;
      bone.jaw.rotation.z = -open;
      for (const part of mouthList) part.visible = open > 0.03;
      bone.tail1.rotation.set(tailSide * 0.5, 0, -tail * 0.7);
      bone.tail2.rotation.set(tailSide * 0.4, 0, -tail * 0.45);
      bone.tail3.rotation.set(tailSide * 0.45, 0, -tail * 0.2);
      bone.tail4.rotation.set(tailSide * 0.5, 0, tail * 0.1);
      bone.chest.scale.set(1, 1 + breath * 0.025, 1 + breath * 0.055);
      bone.neck1.scale.set(1, 1 / (1 + breath * 0.025), 1 / (1 + breath * 0.055));
      ["fL", "fR", "rL", "rR"].forEach((key, number) => {
        const [swing = 0, bend = 0, spread = 0, drop = 0] = legs[number] ?? [];
        const [isFront, side, end] = [number < 2, number % 2 ? "R" : "L", number % 2 ? 1 : -1];
        const name = isFront ? `fScap${side}` : `rThigh${side}`;
        const top = bone[name];
        top.rotation.set(end * spread, 0, isFront ? swing * 0.4 : swing);
        top.position.y = topHigh[name] - drop;          // the shoulder sinks, so a swung leg still reaches the ground
        if (isFront) {
          bone[`fUp${side}`].rotation.z = swing * 0.6 + bend * 0.25;
          bone[`fCan${side}`].rotation.z = -bend * 1.35;
          bone[`fHoof${side}`].rotation.set(-end * spread, 0, -bend * 0.4);
        } else {
          bone[`rShin${side}`].rotation.z = -bend * 0.55;
          bone[`rCan${side}`].rotation.z = bend * 0.9;
          bone[`rHoof${side}`].rotation.set(-end * spread, 0, -swing * 0.5);
        }
      });
      group.updateMatrixWorld(true);
    },
    setHeartLight(power) { heartLight.intensity = power; },
  };
}
