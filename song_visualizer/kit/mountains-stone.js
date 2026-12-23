// What the things of this world look like: the air that lies between near and far, and the rock with its layers, veins, lichen, snow and gold.
import * as THREE from "three";

export const NOISE = `
  float mountChance(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.27, 0.43)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float mountNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(mountChance(i), mountChance(i + vec3(1, 0, 0)), f.x), mix(mountChance(i + vec3(0, 1, 0)), mountChance(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(mountChance(i + vec3(0, 0, 1)), mountChance(i + vec3(1, 0, 1)), f.x), mix(mountChance(i + vec3(0, 1, 1)), mountChance(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float mountClouds(vec3 p) { return mountNoise(p) * 0.55 + mountNoise(p * 2.13) * 0.28 + mountNoise(p * 4.37) * 0.17; }
`;

const colour = () => ({value: new THREE.Color()});
// One set for every material, the sky's too, so that the far end of the land is the colour of the sky behind it
export const air = {
  airColour: colour(), airSun: colour(), airDensity: {value: 0.004}, mistColour: colour(), mistAmount: {value: 0.5}, mistTop: {value: 6},
  sunDir: {value: new THREE.Vector3(0.6, 0.5, 0.6).normalize()}, airTime: {value: 0},
  cloudShadow: {value: 0},                          // how dark the shadows of the clouds are that wander over the land
};
export const AIR = `
  uniform vec3 airColour, airSun, mistColour, sunDir; uniform float airDensity, mistAmount, mistTop, airTime;
  vec3 mountHaze(vec3 way) { return mix(airColour, airSun, pow(max(dot(way, sunDir), 0.0), 5.0)); }
  vec3 mountAir(vec3 colour, vec3 place) {
    vec3 way = place - cameraPosition; float far = length(way); way /= far;
    float drift = mountClouds(vec3(place.x * 0.045 + airTime * 0.05, place.y * 0.11, place.z * 0.045));
    float low = smoothstep(mistTop, mistTop * 0.15, place.y + (drift - 0.5) * 7.0);
    float mist = clamp(mistAmount * low * (1.0 - exp(-far * 0.022)) * (0.35 + drift), 0.0, 0.92);
    colour = mix(colour, mistColour, mist);
    float high = exp(-max(place.y, 0.0) * 0.012);
    return mix(colour, mountHaze(way), clamp(1.0 - exp(-far * airDensity * (0.45 + 0.55 * high)), 0.0, 0.93));
  }
`;

// Puts the air over a standard material. `change` may rewrite more of its shader
export function airy(material, change = null, key = "") {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air);
    shader.vertexShader = `varying vec3 vPlace;\n${shader.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      vec4 mountSpot = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mountSpot = instanceMatrix * mountSpot;
      #endif
      vPlace = (modelMatrix * mountSpot).xyz;`);
    shader.fragmentShader = `varying vec3 vPlace;\nuniform float cloudShadow;\n${NOISE}${AIR}${shader.fragmentShader}`.replace("#include <opaque_fragment>", `#include <opaque_fragment>
      gl_FragColor.rgb *= 1.0 - cloudShadow * smoothstep(0.46, 0.6, mountClouds(vec3(vPlace.xz * 0.028 + vec2(airTime * 0.13, airTime * 0.05), 1.0)));
      gl_FragColor.rgb = mountAir(gl_FragColor.rgb, vPlace);`);
    change?.(shader);
  };
  material.customProgramCacheKey = () => `mountains${key}`;
  return material;
}

export const rock = {
  rockDark: colour(), rockWarm: colour(), rockPale: colour(), lichen: colour(), snowColour: colour(), snowLine: {value: 22}, snowAmount: {value: 1},
  wetLine: {value: -10}, rimColour: colour(), gold: {value: new THREE.Color(1, 0.56, 0.12)}, flame: {value: 0}, flameRun: {value: 0}, greens: {value: 1},
  rimGain: {value: 0.5},                            // how strong the light along the edges is
};

export function buildRockMaterial() {
  // flat faces: broken rock has edges, a smoothed surface looks like wax
  const material = new THREE.MeshStandardMaterial({roughness: 0.92, metalness: 0, flatShading: true});
  return airy(material, (shader) => {
    Object.assign(shader.uniforms, rock);
    shader.vertexShader = `attribute float aOpen; varying vec3 vRest; varying float vOpen;\n${shader.vertexShader}`
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vRest = position; vOpen = aOpen;");
    shader.fragmentShader = `varying vec3 vRest; varying float vOpen;
      uniform vec3 rockDark, rockWarm, rockPale, lichen, snowColour, rimColour, gold;
      uniform float snowLine, snowAmount, wetLine, flame, flameRun, greens, rimGain;
      ${shader.fragmentShader}`
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vRest;
        float wander = mountClouds(p * 0.16);
        float fine = mountClouds(p * 1.7);
        float layer = p.y * 0.62 + p.x * 0.09 + wander * 1.2;
        float band = mountNoise(vec3(layer * 0.8, 3.1, 0.0));
        float patch_ = mountClouds(p * 0.55 + 51.0);
        vec3 stone = mix(rockDark, rockWarm, smoothstep(0.3, 0.75, band * 0.45 + patch_ * 0.55));
        stone = mix(stone, rockPale, smoothstep(0.6, 0.74, mountClouds(p * 1.1 + 13.0)) * 0.5);
        float streak = mountNoise(vec3(p.x * 2.6, p.y * 0.22, p.z * 2.6));              // water has run down and stained it
        float grain = mountNoise(p * 5.5), speck = mountNoise(p * 14.0);              // still there when the eye is near
        stone *= 0.6 + 0.4 * fine + 0.24 * streak + 0.2 * grain + 0.16 * speck;
        float joint = 1.0 - smoothstep(0.0, 0.03, abs(mountNoise(p * vec3(1.3, 0.8, 1.3) + mountNoise(p * 2.9) * 0.5) - 0.5));
        stone *= 1.0 - joint * 0.45;                                                  // the joints between the broken blocks
        float fresh = smoothstep(0.66, 0.74, mountClouds(p * 0.47 + 7.0));               // where a piece has broken off
        stone = mix(stone, rockPale * 1.25, fresh * 0.55);
        float quartz = (1.0 - smoothstep(0.0, 0.012, abs(mountClouds(p * vec3(0.3, 0.55, 0.3) + 21.0) - 0.5))) * smoothstep(0.52, 0.68, mountNoise(p * 0.42 + 31.0));
        stone = mix(stone, vec3(0.5, 0.48, 0.46), quartz * 0.45);
        #ifdef FLAT_SHADED
          float flat_ = normalize(cross(dFdx(vPlace), dFdy(vPlace))).y;
        #else
          float flat_ = inverseTransformDirection(normalize(vNormal), viewMatrix).y;
        #endif
        float moss = greens * smoothstep(0.25, 0.65, flat_) * smoothstep(0.42, 0.62, mountClouds(p * 0.6 + 3.0) + fine * 0.2) * smoothstep(19.0, 6.0, vPlace.y);
        stone = mix(stone, lichen * (0.6 + fine * 0.8), moss);
        stone = mix(stone, lichen * 1.7, greens * smoothstep(0.66, 0.78, mountClouds(p * 2.6 + 11.0)) * 0.35);
        float high = vPlace.y + (wander - 0.5) * 16.0 + (fine - 0.5) * 6.0;
        float snow = snowAmount * smoothstep(snowLine - 1.5, snowLine + 2.5, high) * smoothstep(0.16, 0.52, flat_ + (fine - 0.5) * 0.55 + (1.0 - vOpen) * 0.22);
        float gully = snowAmount * smoothstep(snowLine - 9.0, snowLine + 2.0, high) * smoothstep(0.6, 0.3, vOpen) * smoothstep(0.45, 0.7, streak);
        snow = clamp(snow + gully * 0.75, 0.0, 1.0);
        float wet = smoothstep(wetLine + 1.5, wetLine - 0.5, vPlace.y + (wander - 0.5) * 2.0);
        stone *= 1.0 - wet * 0.55;
        // Gold sits in the cracks between the layers: a few seams, each thick in places and thin in others, and broken off
        float seam = p.y * 0.21 + p.x * 0.018 + (mountClouds(p * 0.3 + 61.0) - 0.5) * 0.75;
        float off = abs(fract(seam) - 0.5);
        float thick = smoothstep(0.42, 0.75, mountNoise(p * 0.33 + 71.0));
        float there = smoothstep(0.3, 0.46, mountNoise(p * vec3(0.17, 0.11, 0.17) + 81.0));
        float wide_ = (0.016 + 0.055 * thick) * there;                                   // deep cracks, seen from far off
        float seamCore = smoothstep(wide_, wide_ * 0.3, off) * step(0.001, there);
        float upright = 1.0 - smoothstep(0.0, 0.012 + 0.012 * thick, abs(mountClouds(p * vec3(0.45, 0.16, 0.45) + 17.0) - 0.5));
        seamCore = max(seamCore, upright * smoothstep(0.07, 0.01, off) * there);
        float lips = smoothstep(wide_ * 3.0 + 0.012, wide_, off) * step(0.001, there);
        diffuseColor.rgb = mix(stone, snowColour * (0.9 + fine * 0.2), snow) * (0.3 + 0.82 * vOpen) * (1.0 - min(flame * 3.0, 1.0) * lips * 0.7 * (1.0 - snow));`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(roughnessFactor, 0.3, wet), 0.6, snow);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          float bumpHigh = (mountNoise(p * 1.3) * 0.5 + mountNoise(p * 3.1) * 0.22 + mountNoise(p * vec3(2.0, 7.0, 2.0)) * 0.1 + mountNoise(p * 8.3) * 0.07) * (1.0 - snow * 0.82);
          vec3 across = dFdx(-vViewPosition), down = dFdy(-vViewPosition);
          vec3 r1 = cross(down, normal), r2 = cross(normal, across);
          float det = dot(across, r1);
          vec3 slope = sign(det) * (dFdx(bumpHigh) * r1 + dFdy(bumpHigh) * r2);
          normal = normalize(abs(det) * normal - 0.85 * slope);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          float runs = 0.6 + 0.4 * sin(p.y * 0.9 - flameRun * 6.2831);
          float heart = smoothstep(wide_ * 0.6, 0.0, off);                             // white-hot in the depth of the crack
          totalEmissiveRadiance += (gold * 4.5 + vec3(2.0, 1.2, 0.4) * heart) * flame * seamCore * runs * (1.0 - snow * 0.7);
          float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
          vec3 worldNormal = inverseTransformDirection(normal, viewMatrix);
          totalEmissiveRadiance += rimColour * rim * clamp(dot(worldNormal, sunDir) * 0.6 + 0.55, 0.0, 1.0) * (0.25 + 0.75 * vOpen) * rimGain;
        }`);
  }, "rock");
}
