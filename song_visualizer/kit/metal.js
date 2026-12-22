// Used metal: painted plates with seams, rivets, scratches down to the bare metal, and dirt that runs down. Everything is worked out from the place
// on the part, so no picture files are needed and every part differs.
import * as THREE from "three";

const SURFACE = `
  varying vec3 vSpot, vSide;
  uniform float plate, wear;
  float chance2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft2(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance2(i), chance2(i + vec2(1, 0)), f.x), mix(chance2(i + vec2(0, 1)), chance2(i + vec2(1, 1)), f.x), f.y);
  }
  float seamAt, bareAt, dirtAt, tintAt;
  void readSurface() {
    vec3 side = abs(vSide);
    vec2 at = side.x > side.y && side.x > side.z ? vSpot.zy : side.y > side.z ? vSpot.xz : vSpot.xy;
    at += vec2(3.7, 1.9);
    float row = floor(at.y / plate);
    vec2 cell = vec2(at.x / (plate * (1.1 + chance2(vec2(row, 4.0)) * 1.3)) + chance2(vec2(row, 9.0)), at.y / plate);
    vec2 inside = fract(cell);
    vec2 edge = min(inside, 1.0 - inside) * plate * vec2(1.5, 1.0);
    edge += step(0.5, vec2(chance2(floor(cell + vec2(0.5, 0.0)) + 21.0), chance2(vec2(floor(cell.y + 0.5), 33.0)))) * 9.0;    // half of the seams are left out
    float fine = max(length(fwidth(at)), 0.004);
    float near_ = min(edge.x, edge.y);
    seamAt = (1.0 - smoothstep(0.012, 0.02 + fine, near_)) * 0.75;
    float fade = clamp(1.0 - fine * 7.0, 0.0, 1.0);
    vec2 corner = min(inside, 1.0 - inside) * plate * vec2(1.5, 1.0) - 0.16;
    float rivet = (1.0 - smoothstep(0.03, 0.045 + fine, length(corner))) * step(0.6, chance2(floor(cell) + 7.0));
    seamAt = max(seamAt * (0.3 + 0.7 * fade), rivet * 0.45 * fade);
    tintAt = (chance2(floor(cell)) - 0.5) * 0.7;
    float cloud = soft2(at * 1.7) * 0.6 + soft2(at * 5.3) * 0.4;
    float scratch = smoothstep(0.8, 0.95, soft2(vec2(at.x * 1.3 + at.y * 0.7, at.y * 17.0 - at.x * 9.0))) * smoothstep(0.45, 0.7, soft2(at * 0.9 + 5.0));
    float chip = smoothstep(0.62, 0.74, soft2(at * 7.0) * 0.5 + soft2(at * 15.0) * 0.3 + (1.0 - smoothstep(0.0, 0.22, near_)) * 0.3);
    bareAt = clamp(scratch * 0.8 + chip, 0.0, 1.0) * wear * fade;
    dirtAt = clamp(smoothstep(0.35, 0.85, cloud) * 0.55 + smoothstep(0.55, 0.9, soft2(vec2(at.x * 6.0, at.y * 0.55))) * 0.4, 0.0, 1.0) * wear;
  }
  vec3 bumpBy(vec3 spot, vec3 side, float high) {
    vec3 dx = dFdx(spot), dy = dFdy(spot);
    vec3 r1 = cross(dy, side), r2 = cross(side, dx);
    float det = dot(dx, r1);
    vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
    vec3 bent = abs(det) * side - slope;
    float long_ = length(bent);
    return long_ > 1e-7 ? bent / long_ : side;    // at a grazing edge it is 0, and a broken value would spread through the glow
  }`;

// `plate` is how large a plate is, `wear` how used the paint is, 0 to 1
export function buildMetal(colour, {metalness = 0.5, roughness = 0.45, plate = 1.5, wear = 0.8, flatShading = false} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, metalness, roughness, flatShading});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.plate = {value: plate};
    shader.uniforms.wear = {value: wear};
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot, vSide;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position; vSide = normal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${SURFACE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        readSurface();
        diffuseColor.rgb *= 1.0 + tintAt * 0.22;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.3, 0.24, 0.2), dirtAt * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.57), bareAt * 0.85);
        diffuseColor.rgb *= 1.0 - seamAt * 0.85;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(roughnessFactor + dirtAt * 0.4 + tintAt * 0.15, 0.24, bareAt), 0.08, 1.0);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor * (1.0 - dirtAt * 0.6), 1.0, bareAt);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = bumpBy(-vViewPosition, normal, -seamAt * 0.05 - bareAt * 0.012);");
  };
  material.customProgramCacheKey = () => "used metal";

  return material;
}

// Rough stone with dark hollows and a dusty top
export function buildStone(colour) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness: 0.95, metalness: 0});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.plate = {value: 9};
    shader.uniforms.wear = {value: 0};
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot, vSide;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position * 2.2; vSide = normal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${SURFACE}\nfloat stoneHigh;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 at1 = vSpot.xy + vSpot.z * 0.7, at2 = vSpot.zy - vSpot.x * 0.6;
        stoneHigh = soft2(at1 * 2.0) * 0.5 + soft2(at2 * 4.3) * 0.3 + soft2(at1 * 9.0) * 0.2;
        stoneHigh = stoneHigh * 0.7 + soft2(at2 * 21.0) * 0.18 + soft2(at1 * 47.0) * 0.12;
        diffuseColor.rgb *= 0.65 + stoneHigh * 0.7;`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = bumpBy(-vViewPosition, normal, stoneHigh * 0.55);");
  };
  material.customProgramCacheKey = () => "stone";

  return material;
}

// A plate of armour: the outline seen from the front, `deep` thick, with cut edges that catch the light
export function buildArmour(pointList, deep, {side = 1, bevel = 0.16} = {}) {
  const outline = new THREE.Shape(pointList.map(([x, y]) => new THREE.Vector2(x * side, y)));

  return new THREE.ExtrudeGeometry(outline, {depth: deep, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1})
    .translate(0, 0, -deep / 2);
}

// The same with the outline seen from the side: each point is [towards the front, up], and `wide` is how thick it is from left to right
export const buildProfile = (pointList, wide, options) => buildArmour(pointList, wide, options).rotateY(Math.PI / 2);
