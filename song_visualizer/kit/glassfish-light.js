// What every part of the city shares: the moving red and blue light of the two shoals, the rings of light of the beating whirl,
// and the leaf of canals. All materials read the same uniforms, so the light sweeps over walls, bridges, roofs and water alike.
import * as THREE from "three";

export const LIGHTS = 12;

export function buildShared() {
  return {now: {value: 0}, kick: {value: 0}, glowAt: {value: Array.from({length: LIGHTS}, () => new THREE.Vector4())},
          glowHue: {value: Array.from({length: LIGHTS}, () => new THREE.Color())}, ringAt: {value: new THREE.Vector2()},
          ringList: {value: Array.from({length: 4}, () => new THREE.Vector2(9, 0))}, bandList: {value: new Float32Array(64)},
          headX: {value: 0}, heartAt: {value: new THREE.Vector2(-1e5, 0)}, violet: {value: 0}, dawn: {value: 0}, widthMap: {value: null},
          mapFrom: {value: 0}, mapLong: {value: 1}, dropAt: {value: new THREE.Vector4()}};          // dropAt: x, z, strength, age
}

export const LIGHT_GLSL = `
  uniform vec4 glowAt[${LIGHTS}]; uniform vec3 glowHue[${LIGHTS}]; uniform vec2 ringAt, ringList[4];
  vec3 shoalLight(vec3 p, vec3 n) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < ${LIGHTS}; i++) {
      vec3 d = glowAt[i].xyz - p;
      float far2 = dot(d, d);
      sum += glowHue[i] * glowAt[i].w * (0.25 + 0.75 * max(dot(n, d * inversesqrt(far2 + 0.01)), 0.0)) / (1.0 + far2 * 0.11);
    }
    return sum;
  }
  // each beat of the whirl sends a ring of light out to the horizon
  vec3 ringLight(vec3 p) {
    vec3 sum = vec3(0.0);
    float far_ = length(p.xz - ringAt);
    for (int i = 0; i < 4; i++) {
      float d = far_ - ringList[i].x * 75.0;
      sum += mix(vec3(1.0, 0.1, 0.16), vec3(0.14, 0.34, 1.0), ringList[i].y) * exp(-d * d * 0.06) * exp(-ringList[i].x * 0.9) * step(ringList[i].x, 4.0);
    }
    return sum;
  }`;

// The veins of the leaf: side canals that curve off the great canal and taper to their ends, and fine threads that branch off each
// of them. The same in shader and script. Veins come every VEIN_EVERY along the canal, those of the far bank half a step on
export const VEIN_EVERY = 46;
export const VEIN_END = 104;
export const veinBend = (out) => out * 0.3 + out * out * 0.0062;                     // how far along the canal a vein has swung
export const veinHalf = (out) => 3.4 - 2.2 * Math.min(1, Math.max(0, (out - 10) / 80));
// how far (x, z) lies from the middle of the nearest vein, along the canal; below 0 on its near side
export function veinAside(x, z) {
  const value = x - veinBend(Math.abs(z)) - (z > 0 ? 0 : 23);
  return ((((value + VEIN_EVERY / 2) % VEIN_EVERY) + VEIN_EVERY) % VEIN_EVERY) - VEIN_EVERY / 2;
}
export function isSideCanal(x, z) {
  const out = Math.abs(z);
  if (out > VEIN_END) return false;
  const aside = veinAside(x, z);
  if (Math.abs(aside) < veinHalf(out)) return true;
  const thread = out - Math.abs(aside) * 0.95 + (aside > 0 ? 7.5 : 0);
  return out > 17 && Math.abs(aside) < 19 && (((thread % 15) + 15) % 15) < 0.8;
}

export const CANAL_GLSL = `
  float veinAside(vec2 p) {
    float out_ = abs(p.y);
    return mod(p.x - (out_ * 0.3 + out_ * out_ * 0.0062) - (p.y > 0.0 ? 0.0 : 23.0) + 23.0, 46.0) - 23.0;
  }
  float veinHalf(float out_) { return 3.4 - 2.2 * clamp((out_ - 10.0) / 80.0, 0.0, 1.0); }
  bool isSideCanal(vec2 p) {
    float out_ = abs(p.y);
    if (out_ > ${VEIN_END}.0) return false;
    float aside = veinAside(p);
    if (abs(aside) < veinHalf(out_)) return true;
    return out_ > 17.0 && abs(aside) < 19.0 && mod(out_ - abs(aside) * 0.95 + (aside > 0.0 ? 7.5 : 0.0), 15.0) < 0.8;
  }`;

// Adds the shoals' light to a solid material, as beams that sweep over it, so its own colour stays between them. `cut` leaves
// the side canals open in it and paves its quays and lanes
export function lightUp(material, shared, {cut = false} = {}) {
  material.onBeforeCompile = (shader) => {
    for (const name of ["now", "glowAt", "glowHue", "ringAt", "ringList"]) shader.uniforms[name] = shared[name];
    shader.vertexShader = `varying vec3 vAtG, vNormalG;\n${shader.vertexShader.replace("#include <fog_vertex>", `#include <fog_vertex>
      vec4 atG = vec4(transformed, 1.0); vec3 normalG = objectNormal;
      #ifdef USE_INSTANCING
        atG = instanceMatrix * atG; normalG = mat3(instanceMatrix) * normalG;
      #endif
      vAtG = (modelMatrix * atG).xyz; vNormalG = mat3(modelMatrix) * normalG;`)}`;
    // the paved way along every canal, and lanes across between the rows of houses, lighter than the yards
    const paving = `#include <map_fragment>
      float outG = abs(vAtG.z), asideG = abs(veinAside(vAtG.xz)) - veinHalf(outG);
      float quayG = outG < ${VEIN_END}.0 ? 1.0 - smoothstep(1.3, 1.7, asideG) : 0.0;
      float laneG = 1.0 - smoothstep(0.7, 1.0, abs(mod(outG + asideG * 0.25, 13.0) - 6.5));
      diffuseColor.rgb *= 1.0 + quayG * 1.1 + laneG * 0.65;`;
    shader.fragmentShader = `uniform float now; varying vec3 vAtG, vNormalG;\n${LIGHT_GLSL}\n${cut ? CANAL_GLSL : ""}\n${shader.fragmentShader
      .replace("#include <clipping_planes_fragment>", `${cut ? "if (isSideCanal(vAtG.xz)) discard;" : ""}\n#include <clipping_planes_fragment>`)
      .replace("#include <map_fragment>", cut ? paving : "#include <map_fragment>")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float beamG = 0.12 + 1.25 * pow(0.5 + 0.5 * sin(vAtG.x * 0.55 + vAtG.y * 0.8 + vAtG.z * 0.35 - now * 6.0), 5.0);
        totalEmissiveRadiance += (diffuseColor.rgb * 0.85 + 0.003) * (shoalLight(vAtG, normalize(vNormalG)) * beamG + ringLight(vAtG) * 0.8);`)}`;
  };
  material.customProgramCacheKey = () => `glassfish-lit-${cut}`;
  return material;
}
