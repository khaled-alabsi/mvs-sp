// What the parts of the effect `wings` share: noise, and the two materials, used steel and weathered stone.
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

// The light on the outline and the heat of the whole bird; the scene sets them for each frame
export const birdLight = {rim: {value: new THREE.Color(0.5, 0.6, 0.7)}, heat: {value: 0}, glow: {value: new THREE.Color(1.0, 0.42, 0.08)}};

const PLACE = `
  varying vec3 vSpot, vScale, vNormalLocal, vWorld;
  #ifdef USE_INSTANCING
    attribute float aGlow;
  #endif
  varying float vGlow;`;
const SET_PLACE = `
  vScale = vec3(1.0); vGlow = 0.0;
  mat4 placed = modelMatrix;
  #ifdef USE_INSTANCING
    vScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vGlow = aGlow;
    placed = modelMatrix * instanceMatrix;
  #endif
  vSpot = position * vScale; vNormalLocal = normal;
  vWorld = (placed * vec4(position, 1.0)).xyz;`;

// Steel that has been used: brushed along its length, scratched to the bright metal, dirty in places, with a light on its outline.
// An instanced part can glow (`aGlow`), and every part glows orange with `birdLight.heat`.
export function buildSteel(colour, {metalness = 0.82, roughness = 0.34, rim = 1, side = THREE.FrontSide} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, metalness, roughness, side});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {rimColour: birdLight.rim, heat: birdLight.heat, glowColour: birdLight.glow, rimPower: {value: rim}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${PLACE}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${SET_PLACE}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vSpot, vScale, vNormalLocal, vWorld; varying float vGlow;
        uniform vec3 rimColour, glowColour; uniform float heat, rimPower;
        ${NOISE}\n${BUMP}
        float scratchAt, grimeAt, brushAt;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float fine = clamp(1.0 - length(fwidth(vSpot)) * 5.0, 0.0, 1.0);
        brushAt = (noise3(vSpot * vec3(26.0, 26.0, 1.6)) - 0.5) * fine;
        scratchAt = smoothstep(0.72, 0.86, noise3(vSpot * vec3(9.0, 9.0, 0.9) + 4.0)) * smoothstep(0.4, 0.7, noise3(vSpot * 1.9)) * fine;
        grimeAt = smoothstep(0.42, 0.82, fbm3(vSpot * 1.3 + 11.0));
        diffuseColor.rgb *= (0.86 + noise3(vSpot * 0.8) * 0.34 + brushAt * 0.3) * (1.0 - grimeAt * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.76, 0.72), scratchAt * 0.6);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + grimeAt * 0.35 + brushAt * 0.18 - scratchAt * 0.18, 0.12, 1.0);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        normal = bumpBy(-vViewPosition, normal, (noise3(vSpot * 3.1) * 0.014 + brushAt * 0.006 - scratchAt * 0.004));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        totalEmissiveRadiance += rimColour * rimPower * pow(1.0 - facing, 3.0) * (0.6 + 0.4 * (1.0 - grimeAt));
        totalEmissiveRadiance += glowColour * vGlow * (0.55 + 1.6 * smoothstep(0.2, 1.0, abs(vNormalLocal.y)) * smoothstep(0.5, 0.9, noise3(vSpot * vec3(5.0, 1.0, 1.1))) + pow(1.0 - facing, 2.0));
        totalEmissiveRadiance += vec3(1.0, 0.3, 0.05) * heat * (0.02 + pow(1.0 - facing, 2.6) * 1.1 + smoothstep(0.62, 0.86, fbm3(vSpot * 1.7)) * 0.8);`);
  };
  material.customProgramCacheKey = () => "wings steel";

  return material;
}

// The light on the outline of carved stone, and the glow of the lava in the depth; the scene sets them for each frame
// `indirect`: how much of the light from all round reaches stone; little of it keeps stone grey and its shadows deep
export const stoneLight = {rim: {value: new THREE.Color(0.2, 0.2, 0.2)}, lava: {value: new THREE.Color(1.0, 0.3, 0.03)}, indirect: {value: 0.3}};

// Weathered stone: grain, strata, rain streaks, cracks and dust on top. `edged` is for instanced unit boxes, whose edges are then worn and
// chipped; broken and carved shapes leave it out. `rim` lights the outline of a carved form against what is behind it
export function buildRock(colour, {roughness = 0.9, streak = 1, edged = true, rim = 0, side = THREE.FrontSide, flat = false} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness, metalness: 0, side, flatShading: flat});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.streak = {value: streak};
    shader.uniforms.edged = {value: edged ? 1 : 0};
    shader.uniforms.rimPower = {value: rim};
    shader.uniforms.rimColour = stoneLight.rim;
    shader.uniforms.lava = stoneLight.lava;
    shader.uniforms.indirect = stoneLight.indirect;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${PLACE}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${SET_PLACE}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vSpot, vScale, vNormalLocal, vWorld; uniform float streak, edged, rimPower, indirect; uniform vec3 rimColour, lava;
        ${NOISE}\n${BUMP}
        float stoneHigh, edgeAt, dustAt;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 room = vScale * 0.5 - abs(vSpot);
        vec3 facing_ = abs(vNormalLocal);
        float edgeFar = facing_.x > 0.6 ? min(room.y, room.z) : facing_.y > 0.6 ? min(room.x, room.z) : min(room.x, room.y);
        edgeFar = mix(99.0, edgeFar, edged);
        float wear = noise3(vWorld * 0.55) * 1.3 + noise3(vWorld * 2.1) * 0.45;
        edgeAt = 1.0 - smoothstep(0.1, 0.35 + wear * 0.9, edgeFar);
        float fine = clamp(1.0 - length(fwidth(vWorld)) * 0.45, 0.0, 1.0);
        float grain = fbm3(vWorld * 0.5) * 0.55 + fbm3(vWorld * 0.11 + 2.0) * 0.45;
        float speck = noise3(vWorld * 2.6) * fine;
        float running = smoothstep(0.5, 0.82, noise3(vec3(vWorld.x * 0.55, vWorld.y * 0.035, vWorld.z * 0.55))) * streak;
        float crack = 0.6 * (1.0 - smoothstep(0.0, 0.018,abs(noise3(vWorld * 0.19 + noise3(vWorld * 1.9) * 0.45) - 0.5))) * smoothstep(0.6, 0.75, noise3(vWorld * 0.06)) * fine;
        float layer_ = noise3(vec3(vWorld.x * 0.12, vWorld.y * 1.9, vWorld.z * 0.12)) * fine;
        stoneHigh = grain * 0.55 + speck * 0.5 + layer_ * 0.22 + noise3(vWorld * 6.3) * 0.16 * fine - crack * 0.8 - edgeAt * wear * 0.5;
        diffuseColor.rgb *= 0.86 + layer_ * 0.3;
        dustAt = smoothstep(0.55, 0.95, vNormalLocal.y) * (0.5 + grain);
        diffuseColor.rgb *= 0.72 + grain * 0.4 + speck * 0.24 + (noise3(floor(vScale * 3.0) + vWorld * 0.02) - 0.5) * 0.3;
        diffuseColor.rgb *= 1.0 - running * 0.5 - crack * 0.65;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.65 + 0.012, edgeAt * smoothstep(0.55, 1.1, wear));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45, (1.0 - smoothstep(0.0, 0.16 + length(fwidth(vWorld)), edgeFar)) * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.29, 0.25), dustAt * 0.3);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        normal = bumpBy(-vViewPosition, normal, stoneHigh * 0.45 * clamp(1.0 - length(fwidth(vWorld)) * 0.3, 0.0, 1.0));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += rimColour * rimPower * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        // the river shines on the walls that stand beside it
        float fromRiver = abs(vWorld.x - 72.0 * sin(vWorld.z * 0.0069813) - 30.0 * sin(vWorld.z * 0.0139626 + 1.3));
        totalEmissiveRadiance += lava * diffuseColor.rgb * 3.2 * exp(-max(fromRiver - 22.0, 0.0) / 46.0) * exp(-max(vWorld.y + 30.0, 0.0) / 75.0);`)
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= indirect; reflectedLight.indirectSpecular *= indirect;`);
  };
  material.customProgramCacheKey = () => "wings rock";

  return material;
}

// Many copies of one part. `list` holds {x, y, z, w, h, d, rx, ry, rz, colour, glow}; a size or a turn that is left out is 1 or 0
export function buildCopies(geometry, material, list, {shadow = false} = {}) {
  const mesh = new THREE.InstancedMesh(geometry.clone(), material, Math.max(list.length, 1));
  const glowList = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(list.length, 1)), 1);
  mesh.geometry.setAttribute("aGlow", glowList);
  const part = new THREE.Object3D();
  const colour = new THREE.Color();
  list.forEach(({x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0, colour: tint = 0xffffff, glow = 0}, number) => {
    part.position.set(x, y, z);
    part.rotation.set(rx, ry, rz, "YXZ");
    part.scale.set(w, h, d);
    part.updateMatrix();
    mesh.setMatrixAt(number, part.matrix);
    mesh.setColorAt(number, colour.set(tint));
    glowList.setX(number, glow);
  });
  if (!list.length) mesh.count = 0;
  mesh.castShadow = mesh.receiveShadow = shadow;
  mesh.computeBoundingSphere();
  mesh.glowList = glowList;

  return mesh;
}
