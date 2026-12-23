// What the parts of the effect `serpent` share: noise, the venom's colour and reach, and the two surfaces, black glass scales and white marble.
import * as THREE from "three";

export const NOISE = `
  float hash1(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash1(i), hash1(i + vec3(1, 0, 0)), f.x), mix(hash1(i + vec3(0, 1, 0)), hash1(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash1(i + vec3(0, 0, 1)), hash1(i + vec3(1, 0, 1)), f.x), mix(hash1(i + vec3(0, 1, 1)), hash1(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p) { return noise3(p) * 0.55 + noise3(p * 2.13 + 7.1) * 0.3 + noise3(p * 4.7 + 3.3) * 0.15; }`;

export const BUMP = `
  vec3 bumpBy(vec3 spot, vec3 side, float high) {
    vec3 dx = dFdx(spot), dy = dFdy(spot);
    vec3 r1 = cross(dy, side), r2 = cross(side, dx);
    float det = dot(dx, r1);
    vec3 bent = abs(det) * side - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
    float long_ = length(bent);
    return long_ > 1e-7 ? bent / long_ : side;
  }`;

// The venom and its world, set by the scene for every frame: its two colours, how far it has crept from the garden's middle (`reach`, in units),
// how strongly it glows, the beat (number plus share) that drives its pumping, the light on the snake's outline, and how far down the body
// the new skin of light has come (`shed`, in units of the body behind the neck, the snout at -8; -100 while the glass is whole)
export const venom = {
  one: {value: new THREE.Color(0.35, 1.0, 0.1)}, two: {value: new THREE.Color(0.75, 0.1, 1.0)}, reach: {value: 0}, glow: {value: 0},
  beats: {value: 0}, rim: {value: new THREE.Color(0.3, 0.5, 0.6)}, shed: {value: -100}, shine: {value: 1},
};

// Black glass scales. The geometry gives `aCoord` (units along the body from the snout, share round it: 0.25 is the back, 0.75 the belly)
// and `aTone` (belly, lip, hood). `scale` is a scale's length in units and `round` how many of them go round
export function buildSkin({scale = 0.62, round = 34, side = THREE.FrontSide} = {}) {
  const material = new THREE.MeshPhysicalMaterial({color: 0x07090c, metalness: 0.3, roughness: 0.26, clearcoat: 0.25, clearcoatRoughness: 0.34, side});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {venomOne: venom.one, venomTwo: venom.two, beats: venom.beats, glow_: venom.glow, rimColour: venom.rim, shed: venom.shed,
                                    scaleLong: {value: scale}, scaleRound: {value: round}});
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aCoord; attribute vec3 aTone; varying vec2 vCoord; varying vec3 vTone;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCoord = aCoord; vTone = aTone;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vCoord; varying vec3 vTone;
        uniform vec3 venomOne, venomTwo, rimColour; uniform float beats, glow_, shed, scaleLong, scaleRound;
        ${NOISE}\n${BUMP}
        float scaleHigh, scaleEdge, scaleChance, lightShare;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 at = vec2(vCoord.x / scaleLong, vCoord.y * scaleRound);
        float belly = vTone.x, lip = vTone.y;
        // diamond scales, every second row half a scale on; on the belly wide plates across, on the lips square shields
        vec2 cell = vec2(floor(at.x), 0.0);
        float shift = mod(cell.x, 2.0) * 0.5;
        cell.y = floor(at.y + shift);
        vec2 q = vec2(fract(at.x), fract(at.y + shift)) - 0.5;
        vec2 best = q; vec2 bestCell = cell;
        // a scale's rear half lies over the next one, so the rim between them is round
        float edge = abs(q.y) * 2.0 + max(q.x, 0.0) * max(q.x, 0.0) * 3.4;
        if (edge > 1.0 - max(q.x, 0.0) * 0.2) { bestCell = vec2(cell.x - 1.0, cell.y + (q.y > 0.0 ? 1.0 : 0.0)); }
        scaleEdge = smoothstep(0.62, 1.0, edge);
        float fade = clamp(1.6 - length(fwidth(at)) * 2.4, 0.0, 1.0);
        scaleChance = hash1(vec3(mod(bestCell, 97.0), 3.0));
        scaleHigh = (1.0 - scaleEdge * scaleEdge) * (0.55 + (q.x + 0.5) * 0.45) + (1.0 - smoothstep(0.0, 0.14, abs(q.y))) * 0.22 * (1.0 - belly);
        float plate = fract(vCoord.x / (scaleLong * 1.5));
        float plateHigh = smoothstep(0.0, 0.75, plate) * (1.0 - smoothstep(0.9, 1.0, plate));
        scaleHigh = mix(scaleHigh, plateHigh, belly);
        scaleEdge = mix(scaleEdge, smoothstep(0.86, 1.0, plate), belly);
        vec2 shield = vec2(vCoord.x / (scaleLong * 1.9), 0.0);
        float shieldEdge = smoothstep(0.38, 0.5, abs(fract(shield.x) - 0.5));
        scaleHigh = mix(scaleHigh, 1.0 - shieldEdge, lip);
        scaleEdge = mix(scaleEdge, shieldEdge, lip);
        scaleHigh = mix(0.5, scaleHigh, fade); scaleEdge = mix(0.25, scaleEdge, fade);
        // the hide: blue black glass, a bronze-dark diamond band down the back, smoke amber plates on the belly, ivory lips
        float saddle = abs(fract(vCoord.x / 11.0) - 0.5) * 2.0;
        float back = abs(vCoord.y - 0.25);
        float diamond = 1.0 - smoothstep(0.02, 0.05, abs(back - 0.02 - saddle * 0.16));
        diffuseColor.rgb = vec3(0.012, 0.016, 0.024) * (0.6 + scaleChance * 0.9);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.24, 0.1), diamond * 0.85 * (1.0 - belly) * (1.0 - lip));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.15, 0.085) * (0.7 + scaleChance * 0.3), belly);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.29, 0.18) * (0.75 + scaleChance * 0.3), lip);
        diffuseColor.rgb *= 1.0 - scaleEdge * 0.8;
        lightShare = shed > -50.0 ? 1.0 - smoothstep(shed - 2.0, shed, vCoord.x) : 0.0;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), lightShare);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        // each scale is satin in its middle and glossy only on a thin band before its rim, so the light draws thin lines, never spots
        float glossy = smoothstep(0.02, 0.3, scaleEdge) * (1.0 - smoothstep(0.34, 0.7, scaleEdge));
        roughnessFactor = clamp(0.55 + scaleChance * 0.14 - glossy * 0.34 + belly * 0.05 + lip * 0.05, 0.16, 0.9);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        // every scale leans a little its own way, so they flash one by one
        normal = bumpBy(-vViewPosition, normal, scaleHigh * scaleLong * 0.2);
        normal = normalize(normal + (vec3(scaleChance, hash1(vec3(scaleChance * 91.0, 1.0, 2.0)), 0.5) - 0.5) * 0.09 * fade);`)
      .replace("#include <clearcoat_normal_fragment_maps>", `#include <clearcoat_normal_fragment_maps>
        clearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.8));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          // veins inside the glass: two along the flanks and branches off them; a surge runs from the tail to the fangs on every beat
          vec2 deep = vec2(vCoord.x, vCoord.y) + vec2(noise3(vec3(vCoord.x * 0.6, vCoord.y * 9.0, 1.0)) - 0.5, (noise3(vec3(vCoord.x * 0.9, vCoord.y * 7.0, 8.0)) - 0.5) * 0.11);
          float round_ = fract(deep.y);
          float flank = min(abs(round_ - 0.06), min(abs(round_ - 0.44), abs(round_ - 1.06)));
          float trunk = 1.0 - smoothstep(0.004, 0.016 + 0.006 * sin(deep.x), flank);
          float twig = abs(noise3(vec3(deep.x * 0.42, sin(round_ * 6.2832) * 3.4, cos(round_ * 6.2832) * 3.4)) - 0.5);
          float branch = (1.0 - smoothstep(0.004, 0.035, twig)) * smoothstep(0.24, 0.05, flank);
          float surge = exp(-6.0 * fract(vCoord.x / 34.0 + beats));
          float vein = (trunk + branch * 0.7) * (1.0 - lip) * (1.0 - lightShare);
          vec3 tint = mix(venomOne, venomTwo, smoothstep(0.3, 0.7, noise3(vec3(vCoord.x * 0.07 - beats * 0.2, 2.0, 0.0))));
          totalEmissiveRadiance += tint * vein * glow_ * (0.3 + surge * 2.6) * (0.5 + 0.5 * facing) * (1.0 - scaleEdge * 0.65);
          totalEmissiveRadiance += tint * scaleEdge * glow_ * surge * 0.05 * (1.0 - belly);
          // the gold diamonds down the back are seen in any light, so it is a viper from above too
          float saddleNow = abs(fract(vCoord.x / 11.0) - 0.5) * 2.0;
          float diamondNow = 1.0 - smoothstep(0.015, 0.045, abs(abs(vCoord.y - 0.25) - 0.02 - saddleNow * 0.16));
          totalEmissiveRadiance += vec3(0.16, 0.105, 0.03) * diamondNow * (1.0 - scaleEdge) * (1.0 - lip) * (1.0 - lightShare) * step(0.0, vCoord.x);
          // the light round its outline
          totalEmissiveRadiance += rimColour * pow(1.0 - facing, 2.4) * (0.35 + (1.0 - scaleEdge) * 0.65) * (1.0 - lightShare);
          // the body of pure light under the burst glass: one sees into it, to the spine and the ribs, dark in the glow, and the light
          // leaves it between the scales
          float off = abs(fract(vCoord.y + 0.25) - 0.5);          // round the body from the middle of the back
          float spine = (1.0 - smoothstep(0.022, 0.042, off)) * (0.55 + 0.45 * step(0.3, fract(vCoord.x / 1.25)));
          float ribAt = abs(fract((vCoord.x - off * off * 26.0) / 2.1) - 0.5);
          float rib = (1.0 - smoothstep(0.05, 0.15, ribAt)) * smoothstep(0.03, 0.07, off) * (1.0 - smoothstep(0.3, 0.42, off));
          float bone = max(spine, rib) * step(2.0, vCoord.x);
          vec3 pure = mix(venomTwo * 0.75, vec3(1.0, 0.62, 0.16), smoothstep(0.2, 0.9, facing)) * (0.16 + pow(facing, 1.5) * 0.62) * (0.75 + scaleChance * 0.5) * (1.0 - bone * 0.93);
          pure += vec3(1.0, 0.92, 0.66) * scaleEdge * (0.25 + surge * 0.9) * (1.0 - bone * 0.9);
          pure += venomOne * (trunk + branch) * (0.2 + surge * 0.9) * (1.0 - bone);
          totalEmissiveRadiance += pure * lightShare;
          totalEmissiveRadiance += vec3(1.0) * lightShare * exp(-max(shed - vCoord.x, 0.0) * 0.25) * 1.6;
        }`);
  };
  material.customProgramCacheKey = () => "serpent skin";

  return material;
}

// White marble with grey veins. The venom climbs it in branching lines: everything nearer the middle than `venom.reach` is taken,
// and at the front the lines burn brightest. `lines` turns the veins of venom off for a part that has its own
export function buildMarble({colour = 0xc9cdd1, roughness = 0.42, lines = 1, side = THREE.FrontSide} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness, metalness: 0, side});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {venomOne: venom.one, venomTwo: venom.two, beats: venom.beats, glow_: venom.glow, reach: venom.reach, lineShare: {value: lines}});
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorld;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 worldAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          worldAt = instanceMatrix * worldAt;
        #endif
        vWorld = (modelMatrix * worldAt).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vWorld; uniform vec3 venomOne, venomTwo; uniform float beats, glow_, reach, lineShare;
        ${NOISE}\n${BUMP}
        float stoneHigh, takenAt, lineAt;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float fine = clamp(1.0 - length(fwidth(vWorld)) * 0.9, 0.0, 1.0);
        float cloud = fbm3(vWorld * 0.35);
        float grain = noise3(vWorld * 4.0) * fine;
        float seam = 1.0 - smoothstep(0.0, 0.06, abs(noise3(vWorld * vec3(0.5, 0.28, 0.5) + cloud * 2.4) - 0.5));
        float moss = smoothstep(0.55, 0.8, fbm3(vWorld * 0.9 + 4.0)) * smoothstep(3.5, 0.0, vWorld.y);
        stoneHigh = cloud * 0.5 + grain * 0.12 - smoothstep(0.7, 0.9, noise3(vWorld * 1.7)) * 0.35 * fine;
        diffuseColor.rgb *= 0.72 + cloud * 0.42 + grain * 0.1;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.18, 0.21), seam * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.1, 0.08), moss * 0.7);
        float far = length(vWorld.xz) + max(vWorld.y, 0.0) * 1.3 + (fbm3(vWorld * 0.22) - 0.5) * 14.0;
        takenAt = smoothstep(reach, reach - 4.0, far) * step(0.5, reach);
        vec3 warp = vWorld + vec3(noise3(vWorld * 0.8), noise3(vWorld * 0.8 + 9.0), noise3(vWorld * 0.8 + 21.0)) * 2.2;
        float thick = abs(noise3(warp * vec3(0.55, 0.3, 0.55)) - 0.5);
        float thin = abs(noise3(warp * 1.35 + 5.0) - 0.5);
        lineAt = ((1.0 - smoothstep(0.008, 0.03 + fwidth(thick), thick)) + (1.0 - smoothstep(0.004, 0.022 + fwidth(thin), thin)) * 0.55 * fine) * takenAt * lineShare;
        float front = exp(-abs(reach - 2.0 - far) * 0.3) * step(0.5, reach);
        lineAt *= 0.8 + front * 1.6;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.35, min(lineAt, 1.0));
        // glowing moss behind the venom
        lineAt += moss * takenAt * smoothstep(0.55, 0.75, noise3(vWorld * 5.0)) * 0.6 * lineShare;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        normal = bumpBy(-vViewPosition, normal, stoneHigh * 0.22);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float surge = exp(-4.0 * fract(beats - length(vWorld.xz) / 30.0));
        vec3 tint = mix(venomOne, venomTwo, smoothstep(0.35, 0.65, noise3(vWorld * 0.09)));
        totalEmissiveRadiance += tint * lineAt * glow_ * (0.45 + surge * 1.1);`);
  };
  material.customProgramCacheKey = () => "serpent marble";

  return material;
}
