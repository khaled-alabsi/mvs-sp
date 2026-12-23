// The world of the song "War Inside", torn in two: at the left of the edge cold light (white marble, silver water, ice, a pale blue sky fire), at
// the right embers (black basalt, lava, smoke, an orange and crimson sky). The edge itself is alive: it runs through ground and sky, throws
// lightning and lifts broken stone. It stands along z near x = `edgeX`, which the song pushes from side to side. Here are the sky and the ground;
// what stands on them is in twins-scenery.js.
import * as THREE from "three";
import {clamp} from "./song.js";

export const RINGS = 8;                        // shock rings that can run over the ground at once

// The same bends in the page and in the shaders
export const readEdge = (z, t, edgeX) => edgeX + 1.3 * Math.sin(z * 0.17 + t * 0.7) + 0.7 * Math.sin(z * 0.53 - t * 1.9) + 0.3 * Math.sin(z * 1.7 + t * 4.1);
const EDGE = `float edgeAt(float z, float t, float x) { return x + 1.3 * sin(z * 0.17 + t * 0.7) + 0.7 * sin(z * 0.53 - t * 1.9) + 0.3 * sin(z * 1.7 + t * 4.1); }`;

export const NOISE = `
  float hash2(vec2 p) { p = fract(p * vec2(0.3183099, 0.3678794) + vec2(0.71, 0.11)); p += dot(p, p.yx + 19.19); return fract(p.x * p.y * 95.43); }
  float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { float sum = 0.0, part = 0.5; for (int i = 0; i < 4; i++) { sum += noise2(p) * part; p = mat2(1.6, 1.2, -1.2, 1.6) * p; part *= 0.5; } return sum / 0.9375; }
  // the nearest and the second nearest of scattered points: cracks run where the two are alike
  vec3 cells(vec2 p) { vec2 i = floor(p), f = fract(p); float near = 8.0, next = 8.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 cell = i + vec2(x, y); vec2 at = vec2(x, y) + vec2(hash2(cell), hash2(cell + 37.2)) - f; float far = dot(at, at);
      if (far < near) { next = near; near = far; id = hash2(cell + 7.7); } else if (far < next) next = far; }
    return vec3(sqrt(near), sqrt(next), id); }`;

// What both the sky and the things far off are coloured with
export const SKY_COLOUR = `
  vec3 skyColour(vec3 d, float t, float edgeX, float beat, float flash) {
    float high = clamp(d.y, 0.0, 1.0);
    float around = atan(d.x, -d.z);
    // the tear in the sky: jagged, and it wanders
    float jag = (fbm2(vec2(d.y * 7.0 - t * 0.35, t * 0.5 + d.z * 2.0)) - 0.5) * 0.3 + (noise2(vec2(d.y * 34.0 + t * 2.0, t * 3.0)) - 0.5) * 0.05;
    float from = d.x - edgeX / 160.0 * (1.0 - high) + jag;
    float warm = smoothstep(-0.012, 0.012, from);
    vec2 flat_ = vec2(around * 2.6, d.y * 7.0);
    // cold: a deep blue above, pale towards the ground, curtains of blue fire and thin high cloud
    vec3 cold = mix(vec3(0.34, 0.6, 0.8), vec3(0.028, 0.07, 0.2), pow(high, 0.5));
    float curtain = fbm2(vec2(around * 7.0 + fbm2(flat_ * 1.3 + t * 0.12) * 3.0, d.y * 2.2 - t * 0.45));
    cold += vec3(0.1, 0.55, 0.9) * pow(smoothstep(0.45, 0.82, curtain), 2.0) * smoothstep(0.02, 0.2, high) * (1.0 - smoothstep(0.55, 0.95, high)) * (0.7 + beat * 0.5);
    float wisp = fbm2(vec2(around * 3.0 - t * 0.05, d.y * 15.0 + fbm2(flat_) * 2.0));
    cold = mix(cold, vec3(0.6, 0.75, 0.9), smoothstep(0.52, 0.85, wisp) * 0.5 * (1.0 - high));
    float star = step(0.9965, hash2(floor(vec2(around * 190.0, d.y * 190.0)))) * smoothstep(0.25, 0.6, high);
    cold += vec3(0.8, 0.9, 1.0) * star;
    // embers: orange along the ground, crimson above, heavy smoke that is lit from below
    vec3 hot = mix(vec3(1.05, 0.4, 0.07), vec3(0.2, 0.018, 0.035), pow(high, 0.42));
    vec2 roll = vec2(around * 2.4 + t * 0.06, d.y * 6.5 - t * 0.16);
    float smoke = fbm2(roll + vec2(fbm2(roll * 2.2 - t * 0.1), fbm2(roll * 1.7 + 4.0)) * 1.3);
    float lit = fbm2(roll * 2.1 + 11.0 - vec2(0.0, t * 0.2));
    vec3 cloud = mix(vec3(0.075, 0.025, 0.03), vec3(0.85, 0.2, 0.03), smoothstep(0.45, 0.8, lit) * (1.0 - high * 0.75) * (0.7 + beat * 0.6));
    hot = mix(hot, cloud, smoothstep(0.46, 0.68, smoke) * 0.92);
    hot += vec3(1.4, 0.55, 0.08) * pow(1.0 - high, 9.0) * 0.55;
    vec3 colour = mix(cold, hot, warm);
    // the edge itself burns: white in its middle, blue to one side, orange to the other, with arms of lightning
    float away = abs(from);
    float flicker = 0.7 + 0.3 * sin(t * 31.0) * sin(t * 17.0 + d.y * 9.0);
    float arm = abs(fbm2(vec2(from * 16.0, d.y * 13.0 - t * 2.3)) - 0.5);
    float arms = (1.0 - smoothstep(0.0, 0.028, arm)) * exp(-away * 9.0) * step(0.35, noise2(vec2(floor(t * 9.0), d.y * 4.0)));
    vec3 side = mix(vec3(0.1, 0.36, 1.1), vec3(1.6, 0.4, 0.08), warm);
    colour += (side * exp(-away * mix(30.0, 17.0, warm)) * mix(0.55, 0.8, warm) + vec3(1.4, 1.35, 1.55) * exp(-away * 150.0) + mix(side, vec3(1.4), 0.5) * arms) * (flicker + beat * 0.5) * smoothstep(-0.02, 0.05, d.y);
    return colour + flash * mix(vec3(0.25, 0.36, 0.6), vec3(0.95, 0.5, 0.25), warm);
  }`;

export function buildSky(uniforms) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uTime, uBeat, uEdge, uFlash; varying vec3 way; ${NOISE} ${SKY_COLOUR}
      void main() { gl_FragColor = vec4(skyColour(normalize(way), uTime, uEdge, uBeat, uFlash), 1.0); }`,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  return mesh;
}

// The ground: marble flags and silver pools, basalt plates and lava in the cracks between them, the burning tear, and the rings that run out
export function buildGround(uniforms) {
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.6, metalness: 0.1});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        uniform float uTime, uBeat, uEdge, uFlash, uVoid; uniform vec4 uRings[${RINGS}]; uniform vec4 uRingKinds[2]; uniform vec4 uShadows[4]; varying vec3 vAt;
        ${NOISE} ${EDGE}
        float groundHigh, warm, pool, lava, from;
        vec3 glowAdd;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float fine = length(fwidth(vAt.xz));
        from = vAt.x - edgeAt(vAt.z, uTime, uEdge) + (fbm2(vAt.xz * 0.7) - 0.5) * 1.4;
        warm = step(0.0, from);
        float away = abs(from);
        float sharp = clamp(1.5 - fine * 1.6, 0.0, 1.0);
        glowAdd = vec3(0.0);
        pool = 0.0; lava = 0.0;
        if (warm < 0.5) {
          vec3 cell = cells(vAt.xz * 0.21 + (fbm2(vAt.xz * 0.3) - 0.5) * 0.35);
          float joint = 1.0 - smoothstep(0.02, 0.05 + fine * 0.2, cell.y - cell.x);
          float vein = 1.0 - smoothstep(0.0, 0.06 + fine * 0.1, abs(fbm2(vAt.xz * 0.16 + vec2(fbm2(vAt.xz * 0.5), 0.0) * 1.8) - 0.5));
          float cloud = fbm2(vAt.xz * 0.9);
          diffuseColor.rgb = mix(vec3(0.13, 0.19, 0.32), vec3(0.5, 0.56, 0.66), smoothstep(0.25, 0.75, cloud)) * (0.65 + cell.z * 0.55);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.12, 0.28), vein * 0.7);
          diffuseColor.rgb *= 1.0 - joint * 0.7;
          float wet = fbm2(vAt.xz * 0.055 + 3.0);
          pool = smoothstep(0.55, 0.62, wet) * smoothstep(2.5, 6.0, away);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.62, 0.82), pool);
          // ripples run over the silver water, and it glints
          float ripple = noise2(vAt.xz * 1.3 + vec2(uTime * 0.9, uTime * 0.4)) + noise2(vAt.xz * 2.7 - vec2(uTime * 0.6, uTime * 1.1)) * 0.5;
          float ring = sin(wet * 190.0 - uTime * 3.0) * 0.5 + 0.5;
          glowAdd += pool * (vec3(0.01, 0.06, 0.15) * (0.3 + ripple * 0.5) + vec3(0.22, 0.4, 0.65) * smoothstep(1.05, 1.3, ripple) * (0.25 + uBeat * 0.5)
                     + vec3(0.05, 0.2, 0.36) * pow(ring, 12.0) * (0.2 + uBeat * 0.4));
          glowAdd += vec3(0.2, 0.3, 0.42) * (1.0 - smoothstep(0.0, 0.012, abs(wet - 0.55))) * 0.3 * smoothstep(2.5, 6.0, away);       // the lip of a pool
          groundHigh = (-joint * 0.1 + cloud * 0.03 + cell.z * 0.07) * (1.0 - pool) * sharp + pool * ripple * 0.09 * sharp;
          glowAdd += vec3(0.02, 0.13, 0.34) * joint * exp(-away * 0.14) * (0.15 + uBeat * 0.55) * (1.0 - pool);
        } else {
          vec2 p = vAt.xz * 0.36 + (fbm2(vAt.xz * 0.45) - 0.5) * 0.7;
          vec3 cell = cells(p);
          float hot = smoothstep(0.42, 0.68, fbm2(vAt.xz * 0.07 + vec2(0.0, uTime * 0.03))) + exp(-away * 0.22);
          float crack = 1.0 - smoothstep(0.02 + hot * 0.04, 0.09 + hot * 0.15 + fine * 0.2, cell.y - cell.x);
          float cloud = fbm2(vAt.xz * 1.5);
          diffuseColor.rgb = mix(vec3(0.028, 0.022, 0.024), vec3(0.13, 0.1, 0.095), cloud * cell.z + cloud * 0.35);
          float flow = fbm2(vAt.xz * 0.6 + vec2(uTime * 0.11, -uTime * 0.23));
          lava = max(crack * clamp(hot, 0.12, 1.0), smoothstep(0.62, 0.68, fbm2(vAt.xz * 0.06 + 9.0)) * smoothstep(2.0, 5.0, away));
          float melt = smoothstep(0.25, 0.8, flow) * (1.0 - smoothstep(0.55, 0.75, fbm2(vAt.xz * 1.1 - uTime * 0.2)) * 0.8);
          glowAdd += mix(vec3(0.75, 0.05, 0.004), vec3(2.3, 0.66, 0.05), melt) * lava * (0.55 + uBeat * 0.7);
          diffuseColor.rgb *= 1.0 - lava * 0.8;
          groundHigh = ((smoothstep(0.0, 0.32, cell.y - cell.x) * 0.22 + cloud * 0.09 + cell.z * 0.12) - lava * 0.05) * sharp;
        }
        // the tear: a ragged crack of light, broken lips at both sides
        float lip = smoothstep(1.9, 0.9, away) * smoothstep(0.25, 0.7, away);
        diffuseColor.rgb *= 1.0 - smoothstep(2.6, 0.6, away) * 0.6;
        groundHigh += lip * (noise2(vAt.xz * 2.2) * 0.45);
        float zap = 1.0 - smoothstep(0.0, 0.05, abs(fbm2(vec2(from * 1.3, vAt.z * 0.8 - uTime * 4.0)) - 0.5));
        float alive = 0.7 + 0.5 * noise2(vec2(vAt.z * 1.5 - uTime * 14.0, 0.0));
        // the cold side glows far less than the hot one, so that its floor stays to be seen
        if (warm > 0.5) glowAdd += vec3(2.2, 0.55, 0.06) * (exp(-away * 2.6) * (0.55 + uBeat * 0.9) + zap * exp(-away * 0.8) * 0.8);
        else glowAdd += vec3(0.02, 0.15, 0.55) * (exp(-away * 4.6) * (0.35 + uBeat * 0.4) + zap * exp(-away * 1.8) * 0.35);
        glowAdd += vec3(1.5, 1.35, 1.5) * smoothstep(0.22, 0.04, away) * alive;
        // rings of the strikes: (x, z, how old, how strong), and which side each belongs to
        for (int i = 0; i < ${RINGS}; i++) {
          vec4 ring = uRings[i];
          if (ring.w <= 0.0) continue;
          float kind = uRingKinds[i / 4][i - (i / 4) * 4];
          float far = length(vAt.xz - ring.xy) + (noise2(vAt.xz * 0.8) - 0.5) * 1.6;
          float reach = 3.0 + ring.z * 34.0;
          float band = exp(-pow((far - reach) / (0.45 + ring.z * 1.4), 2.0)) + smoothstep(reach, reach - 9.0, far) * step(far, reach) * 0.1;
          vec3 tint = warm > 0.5 ? (kind > 0.5 && kind < 1.5 ? vec3(0.22, 0.7, 1.5) : vec3(2.2, 0.66, 0.07)) : (kind > 1.5 ? vec3(0.6, 0.18, 0.02) : vec3(0.03, 0.2, 0.55));
          glowAdd += tint * band * min(ring.w, 1.2) * exp(-ring.z * 2.2);
        }
        // the shade under what stands: (x, z, how wide, how dark)
        for (int i = 0; i < 4; i++) {
          vec4 shade = uShadows[i];
          if (shade.w > 0.0) diffuseColor.rgb *= 1.0 - shade.w * exp(-dot(vAt.xz - shade.xy, vAt.xz - shade.xy) / (shade.z * shade.z));
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = warm > 0.5 ? 0.78 : mix(0.65, 0.24, pool);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = warm > 0.5 ? 0.15 : mix(0.05, 0.85, pool);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec3 spot = -vViewPosition, side_ = normal;
          vec3 dx = dFdx(spot), dy = dFdy(spot);
          vec3 r1 = cross(dy, side_), r2 = cross(side_, dx);
          float det = dot(dx, r1);
          vec3 bent = abs(det) * side_ - sign(det) * (dFdx(groundHigh) * r1 + dFdy(groundHigh) * r2);
          if (length(bent) > 1e-9) normal = normalize(bent);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        // when the world breaks apart the floor goes dark and violet, and only its cracks still burn
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.34, 0.2, 0.62), uVoid);
        totalEmissiveRadiance += glowAdd * mix(vec3(1.0), vec3(0.85, 0.45, 1.25), uVoid) + uFlash * vec3(0.08, 0.07, 0.08) * (warm + 0.3);`)
      // the cold half keeps its own light: the glow of the embers does not turn its marble pink, and no lamp is mirrored in it as a round spot
      .replace("#include <opaque_fragment>", `if (warm < 0.5) {
          vec3 lit = outgoingLight - totalEmissiveRadiance - (reflectedLight.directSpecular * 0.96 + reflectedLight.indirectSpecular * 0.5 * (1.0 - pool));
          outgoingLight = totalEmissiveRadiance + mix(lit, dot(lit, vec3(0.3, 0.55, 0.15)) * vec3(0.6, 0.93, 1.45), 0.85);
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "twins ground";
  const geometry = new THREE.PlaneGeometry(900, 900, 300, 300).rotateX(-Math.PI / 2);
  const spotList = geometry.attributes.position;
  for (let index = 0; index < spotList.count; index += 1) {
    const x = spotList.getX(index);
    const z = spotList.getZ(index);
    const out = clamp((Math.hypot(x, z) - 45) / 90);
    spotList.setY(index, out * (Math.sin(x * 0.047) * Math.sin(z * 0.061) * 5 + Math.sin(x * 0.11 + z * 0.083) * 2.2 + 2.4));
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  return mesh;
}
