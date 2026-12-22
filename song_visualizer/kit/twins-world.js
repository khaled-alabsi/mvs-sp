// The world of the song "War Inside", torn in two: at the left of the edge cold light (white marble, silver water, ice, a pale blue sky fire), at
// the right embers (black basalt, lava, smoke, an orange and crimson sky). The edge itself is alive: it runs through ground and sky, throws
// lightning and lifts broken stone. It stands along z near x = `edgeX`, which the song pushes from side to side.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {clamp, mix} from "./song.js";

export const RINGS = 8;                        // shock rings that can run over the ground at once
export const PILLARS = 20;                     // in each of the two rows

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
const SKY_COLOUR = `
  vec3 skyColour(vec3 d, float t, float edgeX, float beat, float flash) {
    float high = clamp(d.y, 0.0, 1.0);
    float around = atan(d.x, -d.z);
    // the tear in the sky: jagged, and it wanders
    float jag = (fbm2(vec2(d.y * 7.0 - t * 0.35, t * 0.5 + d.z * 2.0)) - 0.5) * 0.3 + (noise2(vec2(d.y * 34.0 + t * 2.0, t * 3.0)) - 0.5) * 0.05;
    float from = d.x - edgeX / 160.0 * (1.0 - high) + jag;
    float warm = smoothstep(-0.012, 0.012, from);
    vec2 flat_ = vec2(around * 2.6, d.y * 7.0);
    // cold: a deep blue above, pale towards the ground, curtains of blue fire and thin high cloud
    vec3 cold = mix(vec3(0.5, 0.72, 0.86), vec3(0.035, 0.085, 0.22), pow(high, 0.5));
    float curtain = fbm2(vec2(around * 7.0 + fbm2(flat_ * 1.3 + t * 0.12) * 3.0, d.y * 2.2 - t * 0.45));
    cold += vec3(0.12, 0.62, 0.95) * pow(smoothstep(0.45, 0.82, curtain), 2.0) * smoothstep(0.02, 0.2, high) * (1.0 - smoothstep(0.55, 0.95, high)) * (0.75 + beat * 0.6);
    float wisp = fbm2(vec2(around * 3.0 - t * 0.05, d.y * 15.0 + fbm2(flat_) * 2.0));
    cold = mix(cold, vec3(0.72, 0.84, 0.95), smoothstep(0.52, 0.85, wisp) * 0.55 * (1.0 - high));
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
    vec3 side = mix(vec3(0.2, 0.55, 1.5), vec3(1.6, 0.4, 0.08), warm);
    colour += (side * exp(-away * 17.0) * 0.8 + vec3(1.6, 1.5, 1.7) * exp(-away * 130.0) + mix(side, vec3(1.5), 0.5) * arms) * (flicker + beat * 0.6) * smoothstep(-0.02, 0.05, d.y);
    return colour + flash * mix(vec3(0.45, 0.6, 0.9), vec3(0.95, 0.5, 0.25), warm);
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
        uniform float uTime, uBeat, uEdge, uFlash; uniform vec4 uRings[${RINGS}]; uniform vec4 uRingKinds[2]; uniform vec4 uShadows[4]; varying vec3 vAt;
        ${NOISE} ${EDGE}
        float groundHigh, warm, pool, lava, gap_, from;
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
          diffuseColor.rgb = mix(vec3(0.25, 0.3, 0.4), vec3(0.62, 0.66, 0.72), smoothstep(0.25, 0.75, cloud)) * (0.7 + cell.z * 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.3, 0.46), vein * 0.6);
          diffuseColor.rgb *= 1.0 - joint * 0.55;
          float wet = fbm2(vAt.xz * 0.055 + 3.0);
          pool = smoothstep(0.55, 0.62, wet) * smoothstep(2.5, 6.0, away);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.8, 0.95), pool);
          // ripples run over the silver water, and it glints
          float ripple = noise2(vAt.xz * 1.3 + vec2(uTime * 0.9, uTime * 0.4)) + noise2(vAt.xz * 2.7 - vec2(uTime * 0.6, uTime * 1.1)) * 0.5;
          float ring = sin(wet * 190.0 - uTime * 3.0) * 0.5 + 0.5;
          glowAdd += pool * (vec3(0.08, 0.24, 0.42) * (0.3 + ripple * 0.5) + vec3(0.6, 0.95, 1.3) * smoothstep(1.0, 1.25, ripple) * (0.4 + uBeat)
                     + vec3(0.2, 0.55, 0.8) * pow(ring, 12.0) * (0.2 + uBeat * 0.6));
          glowAdd += vec3(0.75, 0.9, 1.0) * (1.0 - smoothstep(0.0, 0.012, abs(wet - 0.55))) * 0.35 * smoothstep(2.5, 6.0, away);       // the bright lip of a pool
          groundHigh = (-joint * 0.08 + cloud * 0.03 + cell.z * 0.06) * (1.0 - pool) * sharp + pool * ripple * 0.09 * sharp;
          glowAdd += vec3(0.1, 0.4, 0.8) * joint * exp(-away * 0.12) * (0.25 + uBeat * 0.9) * (1.0 - pool);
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
        diffuseColor.rgb *= 1.0 - smoothstep(2.6, 0.6, away) * 0.55;
        groundHigh += lip * (noise2(vAt.xz * 2.2) * 0.45);
        float zap = 1.0 - smoothstep(0.0, 0.05, abs(fbm2(vec2(from * 1.3, vAt.z * 0.8 - uTime * 4.0)) - 0.5));
        vec3 side = warm > 0.5 ? vec3(2.2, 0.55, 0.06) : vec3(0.25, 0.8, 2.2);
        glowAdd += side * (exp(-away * 2.6) * (0.55 + uBeat * 0.9) + zap * exp(-away * 0.8) * 0.8) + vec3(2.6, 2.3, 2.5) * smoothstep(0.42, 0.06, away) * (0.7 + 0.5 * noise2(vec2(vAt.z * 1.5 - uTime * 14.0, 0.0)));
        // rings of the strikes: (x, z, how old, how strong), and which side each belongs to
        for (int i = 0; i < ${RINGS}; i++) {
          vec4 ring = uRings[i];
          if (ring.w <= 0.0) continue;
          float kind = uRingKinds[i / 4][i - (i / 4) * 4];
          float far = length(vAt.xz - ring.xy) + (noise2(vAt.xz * 0.8) - 0.5) * 1.6;
          float reach = 3.0 + ring.z * 34.0;
          float band = exp(-pow((far - reach) / (0.45 + ring.z * 1.4), 2.0)) + smoothstep(reach, reach - 9.0, far) * step(far, reach) * 0.16;
          vec3 tint = kind < 0.5 ? (warm > 0.5 ? vec3(2.2, 0.7, 0.08) : vec3(0.18, 0.6, 1.5)) : kind < 1.5 ? vec3(0.22, 0.7, 1.5) : vec3(2.4, 0.6, 0.06);
          glowAdd += tint * band * min(ring.w, 1.4) * exp(-ring.z * 2.2);
        }
        // the shade under what stands: (x, z, how wide, how dark)
        for (int i = 0; i < 4; i++) {
          vec4 shade = uShadows[i];
          if (shade.w > 0.0) diffuseColor.rgb *= 1.0 - shade.w * exp(-dot(vAt.xz - shade.xy, vAt.xz - shade.xy) / (shade.z * shade.z));
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = warm > 0.5 ? 0.78 : mix(0.62, 0.22, pool);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = warm > 0.5 ? 0.15 : mix(0.08, 0.92, pool);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec3 spot = -vViewPosition, side_ = normal;
          vec3 dx = dFdx(spot), dy = dFdy(spot);
          vec3 r1 = cross(dy, side_), r2 = cross(side_, dx);
          float det = dot(dx, r1);
          vec3 bent = abs(det) * side_ - sign(det) * (dFdx(groundHigh) * r1 + dFdy(groundHigh) * r2);
          if (length(bent) > 1e-9) normal = normalize(bent);
        }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += glowAdd + uFlash * vec3(0.12, 0.1, 0.12);")
      // the cold half keeps its own light: the glow of the embers does not turn its marble pink
      .replace("#include <opaque_fragment>", `if (warm < 0.5) {
          vec3 lit = outgoingLight - totalEmissiveRadiance;
          outgoingLight = totalEmissiveRadiance + mix(lit, dot(lit, vec3(0.3, 0.55, 0.15)) * vec3(0.72, 0.95, 1.32), 0.85);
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

// The far mountains: needles of ice to the left, black volcanic ridges with veins of fire to the right and one great cone that burns
export function buildMountains(uniforms, random) {
  const group = new THREE.Group();
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 spot; void main() { spot = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0); }",
    fragmentShader: `uniform float uTime, uBeat, uEdge, uFlash; varying vec3 spot; ${NOISE} ${SKY_COLOUR}
      void main() {
        vec3 face = normalize(cross(dFdx(spot), dFdy(spot)));
        float warm = step(0.0, spot.x - uEdge);
        float grain = fbm2(vec2(spot.x + spot.z, spot.y * 1.7) * 0.11);
        // gullies and ridges break the flat faces
        float gully = fbm2(vec2((spot.x - spot.z) * 0.22 + fbm2(spot.xy * 0.07) * 4.0, spot.y * 0.045));
        float crag = fbm2(vec2(spot.x + spot.z, spot.y) * 0.34);
        face = normalize(face + vec3((gully - 0.5) * 2.6, (crag - 0.5) * 1.8, (0.5 - gully) * 1.6));
        float light = max(dot(face, normalize(vec3(warm > 0.5 ? -0.6 : 0.6, 0.55, 0.5))), 0.0);
        vec3 colour;
        if (warm < 0.5) {
          colour = mix(vec3(0.04, 0.1, 0.24), vec3(0.72, 0.87, 1.0), light * (0.35 + grain * 0.9));
          colour = mix(colour, vec3(0.86, 0.94, 1.02), smoothstep(0.5, 0.66, crag + spot.y * 0.003) * 0.6);
          colour += vec3(0.1, 0.45, 0.7) * pow(smoothstep(0.55, 0.8, grain), 2.0) * (0.3 + uBeat * 0.5);
        } else {
          colour = vec3(0.045, 0.02, 0.025) * (0.6 + grain) + vec3(0.2, 0.05, 0.02) * light;
          float vein = 1.0 - smoothstep(0.0, 0.025, abs(fbm2(vec2((spot.x + spot.z) * 0.06, spot.y * 0.05 + uTime * 0.02) ) - 0.5));
          colour += vec3(2.0, 0.4, 0.03) * vein * smoothstep(75.0, 8.0, spot.y) * (0.5 + uBeat);
        }
        vec3 way = normalize(spot - cameraPosition);
        vec3 haze = skyColour(normalize(vec3(way.x, 0.03, way.z)), uTime, uEdge, uBeat, uFlash);
        gl_FragColor = vec4(mix(colour, haze, clamp(0.55 - spot.y * 0.006, 0.12, 0.6)), 1.0);
      }`,
  });
  const peak = (x, z, high, wide, sides, isCone) => {
    const levels = 24;
    sides *= 3;
    const geometry = new THREE.CylinderGeometry(wide * (isCone ? 0.14 : 0.01), wide, high, sides, levels, true);
    const spotList = geometry.attributes.position;
    const seed = random() * 50;
    for (let index = 0; index < spotList.count; index += 1) {
      const px = spotList.getX(index);
      const py = spotList.getY(index);
      const pz = spotList.getZ(index);
      const round = Math.atan2(pz, px);
      const up = py / high + 0.5;
      const rough = 1 + 0.28 * Math.sin(round * 3 + seed + up * 7) + 0.18 * Math.sin(round * 7 - seed * 2 + up * 19) + (up > 0.99 ? 0 : 0.14 * Math.sin(round * 11 + up * 41 + seed)
                    + 0.2 * Math.abs(Math.sin(round * 5 - up * 11 + seed * 3)) + 0.07 * Math.sin(round * 23 + up * 87));
      spotList.setXYZ(index, px * rough, py + (up > 0.02 && up < 0.98 ? Math.sin(round * 5 + up * 23 + seed) * high * 0.025 : 0), pz * rough);
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, high / 2 - 3, z);
    group.add(mesh);
  };
  for (let number = 0; number < 110; number += 1) {
    const angle = (number / 110) * Math.PI * 2 + random() * 0.08;
    const far = 250 + random() * 130;
    const x = Math.sin(angle) * far;
    const z = Math.cos(angle) * far;
    const isIce = x < 0;
    const high = (14 + random() ** 2 * 52) * (Math.abs(x) < 40 ? 0.4 : 1);
    peak(x, z, high * (isIce ? 1.2 : 0.9), high * (isIce ? 0.45 : 0.95) + 8, isIce ? 7 : 11, false);
    if (isIce && number % 2) peak(x + random() * 20 - 10, z + random() * 20, high * 0.7, high * 0.16 + 3, 5, false);
  }
  peak(150, -300, 92, 120, 40, true);
  // the fire in the throat of the great cone and the smoke it sends up
  const crater = new THREE.Mesh(new THREE.CircleGeometry(15, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(3, 0.7, 0.06)}));
  crater.position.set(150, 89.5, -300);
  group.add(crater);

  return group;
}

// Two rows of pillars along the tear, ice on one side and basalt on the other, mirrored: each rises with its own frequency band
export function buildPillars(uniforms) {
  const group = new THREE.Group();
  const rowList = [0, 1].map((side) => {
    const shaft = new THREE.CylinderGeometry(0.82, 1, 1, 6, 1, true).translate(0, 0.5, 0);
    const head = new THREE.ConeGeometry(0.82, 1, 6, 1, true).translate(0, 0.5, 0);
    const material = new THREE.ShaderMaterial({
      uniforms: {...uniforms, isEmber: {value: side}},
      vertexShader: `attribute float aLevel, aTall; uniform float isEmber; varying vec3 spot; varying float up, level, tall;
        void main() { level = aLevel; tall = aTall; up = position.y; spot = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0); }`,
      fragmentShader: `uniform float uTime, uBeat, isEmber; varying vec3 spot; varying float up, level, tall; ${NOISE}
        void main() {
          vec3 face = normalize(cross(dFdx(spot), dFdy(spot)));
          float light = abs(dot(face, normalize(vec3(isEmber > 0.5 ? -0.7 : 0.7, 0.35, 0.62))));
          float grain = fbm2(vec2(spot.x * 2.0 + spot.z * 2.0, spot.y * 0.8));
          float step_ = spot.y / 0.62;
          float soft = fwidth(step_) * 1.3;
          float slot = smoothstep(0.22 - soft, 0.22 + soft, fract(step_)) * (1.0 - smoothstep(0.82 - soft, 0.82 + soft, fract(step_)));
          slot = mix(slot, 0.6, clamp(soft * 1.6 - 0.5, 0.0, 1.0));
          float share = clamp(spot.y / 15.0, 0.0, 1.0);
          vec3 colour;
          if (isEmber > 0.5) {
            colour = vec3(0.04, 0.028, 0.03) * (0.5 + grain * 1.3) + vec3(0.2, 0.07, 0.03) * light * light;
            colour += mix(vec3(1.7, 0.14, 0.01), vec3(2.6, 1.15, 0.12), share) * slot * (0.55 + level * 0.8 + uBeat * 0.3) * smoothstep(0.25, 0.75, light + grain * 0.4);
          } else {
            colour = mix(vec3(0.1, 0.22, 0.42), vec3(0.62, 0.8, 0.95), light * light * 0.8 + grain * 0.3);
            colour += mix(vec3(0.05, 0.5, 1.5), vec3(1.0, 1.7, 2.2), share) * slot * (0.4 + level * 0.9 + uBeat * 0.3) * smoothstep(0.25, 0.75, light + grain * 0.4);
          }
          gl_FragColor = vec4(colour, 1.0);
        }`,
    });
    const caps = new THREE.MeshBasicMaterial({color: side ? new THREE.Color(2.6, 0.75, 0.08) : new THREE.Color(0.8, 1.8, 2.6)});
    const level = new THREE.InstancedBufferAttribute(new Float32Array(PILLARS), 1);
    const tall = new THREE.InstancedBufferAttribute(new Float32Array(PILLARS), 1);
    shaft.setAttribute("aLevel", level);
    shaft.setAttribute("aTall", tall);
    const shafts = new THREE.InstancedMesh(shaft, material, PILLARS);
    const tips = new THREE.InstancedMesh(head, caps, PILLARS);
    shafts.frustumCulled = tips.frustumCulled = false;
    group.add(shafts, tips);
    return {shafts, tips, level, tall, side};
  });
  const place = new THREE.Object3D();

  // `readBand(number)` 0 to 1, `sink` 0 standing to 1 gone into the ground
  group.show = (t, edgeX, readBand, sink) => {
    for (const {shafts, tips, level, tall, side} of rowList) {
      for (let number = 0; number < PILLARS; number += 1) {
        const z = -10 - number * 5.2;
        const loud = clamp(readBand(number));
        const high = (1.6 + loud ** 1.6 * 16) * (1 - sink);
        const wide = 1.35 + (number % 3) * 0.2;
        const x = readEdge(z, t, edgeX) + (side ? 1 : -1) * (6.5 + number * 0.6);
        place.position.set(x, -0.2 - sink * 2, z);
        place.rotation.set(0, number * 0.7, (side ? -1 : 1) * 0.04);
        place.scale.set(wide, Math.max(0.05, high), wide);
        place.updateMatrix();
        shafts.setMatrixAt(number, place.matrix);
        level.setX(number, loud);
        tall.setX(number, high);
        place.position.y += high;
        place.scale.set(wide, sink > 0.95 ? 0.01 : 1.1, wide);
        place.updateMatrix();
        tips.setMatrixAt(number, place.matrix);
      }
      shafts.instanceMatrix.needsUpdate = tips.instanceMatrix.needsUpdate = true;
      level.needsUpdate = tall.needsUpdate = true;
    }
  };

  return group;
}

// A great rock torn out of the ground: a broken flat top and a long ragged root below, with veins that glow
function buildIslandShape(random) {
  const geometry = new THREE.IcosahedronGeometry(1, 5);
  const spotList = geometry.attributes.position;
  const seed = random() * 40;
  const spot = new THREE.Vector3();
  for (let index = 0; index < spotList.count; index += 1) {
    spot.fromBufferAttribute(spotList, index);
    const crag = 1 + 0.2 * Math.sin(spot.x * 4 + seed) * Math.sin(spot.z * 5 - seed) + 0.12 * Math.abs(Math.sin(spot.y * 9 + spot.x * 7 + seed)) + 0.07 * Math.sin(spot.z * 17 + spot.y * 13);
    const root = spot.y < 0 ? 1 + (-spot.y) ** 2 * (1.1 + 0.6 * Math.sin(spot.x * 6 + seed)) : 0.55;
    spotList.setXYZ(index, spot.x * crag * (1 - Math.max(0, -spot.y) * 0.35), spot.y * crag * root, spot.z * crag * (1 - Math.max(0, -spot.y) * 0.35));
  }
  geometry.computeVertexNormals();

  return geometry;
}

// A lumpy rock with flat faces
function buildRockShape(random, detail = 1) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const spotList = geometry.attributes.position;
  const seed = random() * 40;
  const spot = new THREE.Vector3();
  for (let index = 0; index < spotList.count; index += 1) {
    spot.fromBufferAttribute(spotList, index);
    spot.multiplyScalar(1 + 0.45 * Math.sin(spot.x * 3.1 + seed) * Math.sin(spot.y * 4.3 + seed * 2) + 0.3 * Math.sin(spot.z * 6.7 + spot.x * 2 + seed));
    spotList.setXYZ(index, spot.x, spot.y * 0.75, spot.z);
  }
  geometry.computeVertexNormals();

  return geometry;
}

// Broken matter along the tear, white stone on one side and black on the other, that lifts off and turns; and great rocks that float as a guest
export function buildRubble(random) {
  const group = new THREE.Group();
  const shardShape = buildRockShape(random, 0).scale(0.75, 1.5, 0.55);
  const islandShape = buildIslandShape(random);
  const stone = [new THREE.MeshStandardMaterial({color: 0x8b9ab4, roughness: 0.45, metalness: 0.35, flatShading: true, emissive: 0x0c1a30}),
                 new THREE.MeshStandardMaterial({color: 0x3a2a26, roughness: 0.75, metalness: 0.2, flatShading: true, emissive: 0x3a0c02})];
  const listOf = (shape, count, make) => stone.map((material, side) => {
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return {mesh, side, pieceList: Array.from({length: count}, make)};
  });
  const small = listOf(shardShape, 110,() => ({z: 40 - random() * 190, out: random() ** 2 * 3.4 + 0.4, high: random(), size: 0.1 + random() ** 3 * 0.6,turn: random() * 6, speed: 0.1 + random() * 0.45}));
  const great = listOf(islandShape, 7, () => ({x: 16 + random() * 34, y: 8 + random() * 22, z: -20 - random() * 60, size: 1.4 + random() * 2.6, turn: random() * 6}));
  const place = new THREE.Object3D();

  group.show = (t, edgeX, lift, guest) => {
    for (const {mesh, side, pieceList} of small) {
      pieceList.forEach((piece, number) => {
        const up = (piece.high + t * piece.speed * 0.13) % 1;
        const z = piece.z;
        place.position.set(readEdge(z, t, edgeX) + (side ? 1 : -1) * (piece.out + up * up * 3), up * (3 + lift * 16) + 0.15, z);
        place.rotation.set(t * piece.speed * 2 + piece.turn, t * piece.speed + piece.turn * 2, piece.turn);
        place.scale.setScalar(piece.size * Math.sin(Math.PI * Math.min(1, up * 1.05)) ** 0.5 * (1 - up * 0.3) + 0.001);
        place.updateMatrix();
        mesh.setMatrixAt(number, place.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const {mesh, side, pieceList} of great) {
      mesh.visible = guest > 0.01;
      pieceList.forEach((piece, number) => {
        place.position.set(edgeX + (side ? 1 : -1) * piece.x, piece.y * guest + Math.sin(t * 0.7 + piece.turn) * 0.9 - 4 * (1 - guest), piece.z);
        place.rotation.set(Math.sin(t * 0.23 + piece.turn) * 0.16, t * 0.12 + piece.turn * 2, Math.sin(t * 0.31 + piece.turn * 3) * 0.14);        // upright: the root hangs down
        place.scale.setScalar(piece.size);
        place.updateMatrix();
        mesh.setMatrixAt(number, place.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  return group;
}

// A standing stone with PJ ABSI cut into it
export function buildNamedStone(random) {
  const paint = (isHigh) => {
    const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 640});
    const pen = canvas.getContext("2d");
    pen.fillStyle = isHigh ? "#b0b0b0" : "#000";
    pen.fillRect(0, 0, 512, 640);
    if (isHigh) {
      for (let number = 0; number < 9000; number += 1) {
        const tone = 130 + Math.floor(random() * 90);
        pen.fillStyle = `rgba(${tone},${tone},${tone},0.5)`;
        pen.fillRect(random() * 512, random() * 640, 1 + random() * 6, 1 + random() * 6);
      }
    }
    pen.strokeStyle = pen.fillStyle = isHigh ? "#101010" : "#fff";
    pen.font = "bold 92px Georgia, serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText("PJ ABSI", 256, 250);
    pen.lineWidth = 7;
    for (const [y, wide] of [[180, 190], [322, 190]]) {
      pen.beginPath();
      pen.moveTo(256 - wide, y);
      pen.lineTo(256 + wide, y);
      pen.stroke();
    }
    // two wings under the name
    for (const half of [-1, 1]) {
      for (let feather = 0; feather < 5; feather += 1) {
        pen.beginPath();
        pen.moveTo(256 + half * 14, 430 + feather * 9);
        pen.quadraticCurveTo(256 + half * 90, 370 + feather * 22, 256 + half * (190 - feather * 24), 360 + feather * 34);
        pen.stroke();
      }
    }
    return new THREE.CanvasTexture(canvas);
  };
  // a raw standing crystal of blue rock, broken at its head, never a grave
  const shape = new THREE.Shape([[-1.85, 0], [-1.6, 1.3], [-1.95, 2.3], [-1.55, 4.2], [-1.0, 4.6], [-0.75, 5.9], [-0.15, 5.0], [0.55, 6.9], [1.05, 4.7], [1.75, 4.3], [1.55, 2.4], [2.0, 1.1], [1.75, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  const slab = new THREE.ExtrudeGeometry(shape, {depth: 0.6, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.2, bevelSegments: 1}).translate(0, 0, -0.3);
  const group = new THREE.Group();
  const stoneMaterial = new THREE.MeshStandardMaterial({color: 0x3c5a86, roughness: 0.7, metalness: 0.2, flatShading: true, emissive: 0x0a1c34});
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.75), new THREE.MeshStandardMaterial({color: 0x5c7cac,roughness: 0.7, metalness: 0.15, map: paint(true), bumpMap: paint(true), bumpScale: 3,
                                                                                            emissiveMap: paint(false), emissive: new THREE.Color(0.7, 0.85, 1.2), emissiveIntensity: 0.6}));
  face.position.set(0, 2.05, 0.512);
  group.add(new THREE.Mesh(slab, stoneMaterial), face);
  const shard = new THREE.ConeGeometry(0.42, 2.6, 5).translate(0, 1.3, 0);
  for (const [x, z, size, lean] of [[-2.1, 0.1, 1.1, 0.35], [-1.6, 0.7, 0.55, 0.6], [2.15, 0, 0.9, -0.4], [1.5, 0.8, 0.4, -0.7], [2.6, 0.5, 0.45, -0.9], [-0.2, -0.8, 1.6, 0.12]]) {
    const rock = new THREE.Mesh(shard, stoneMaterial);
    rock.position.set(x, -0.1, z);
    rock.scale.setScalar(size);
    rock.rotation.set(z * 0.3, x * 3, lean);
    group.add(rock);
  }
  group.traverse((part) => { part.castShadow = true; part.receiveShadow = true; });
  group.glow = (power) => { face.material.emissiveIntensity = power; };

  return group;
}

// A single flower: the petals of one half are frozen to glass, those of the other half burn
export function buildFlower() {
  const group = new THREE.Group();
  const petal = (long, wide, bend) => {
    const geometry = new THREE.PlaneGeometry(1, 1, 8, 10);
    const spotList = geometry.attributes.position;
    for (let index = 0; index < spotList.count; index += 1) {
      const u = spotList.getX(index) * 2;
      const v = spotList.getY(index) + 0.5;
      const half = Math.sin(Math.PI * clamp(v * 0.86 + 0.07)) ** 0.7 * (1 - v ** 6 * 0.7);
      spotList.setXYZ(index, u * half * wide * 0.5, v * long, -bend * (v * v) * long + u * u * half * 0.22 * wide + Math.sin(u * 9) * 0.012);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const skin = [new THREE.MeshPhysicalMaterial({color: 0x86b8ee, roughness: 0.12, metalness: 0.45, clearcoat: 1, side: THREE.DoubleSide, emissive: 0x123a6a, emissiveIntensity: 0.5, iridescence: 0.6}),
                new THREE.MeshStandardMaterial({color: 0x74101c, roughness: 0.42, metalness: 0.2, side: THREE.DoubleSide, emissive: 0x5a1002, emissiveIntensity: 0.55})];
  // a thin line of light along the rim of every petal
  const rimColour = [new THREE.LineBasicMaterial({color: new THREE.Color(1.3, 1.9, 2.4)}), new THREE.LineBasicMaterial({color: new THREE.Color(2.4, 0.8, 0.1)})];
  const rimOf = (shape) => {
    const spotList = shape.attributes.position;
    const rim = [];
    for (let row = 0; row <= 10; row += 1) rim.push(new THREE.Vector3().fromBufferAttribute(spotList, row * 9));
    for (let row = 10; row >= 0; row -= 1) rim.push(new THREE.Vector3().fromBufferAttribute(spotList, row * 9 + 8));
    return new THREE.BufferGeometry().setFromPoints(rim);
  };
  const head = new THREE.Group();
  head.position.y = 2.5;
  head.rotation.x = 0.5;
  [[11, 1.25, 0.72, 1.3, 0.42], [9, 1.05, 0.66, 0.92, 0.22], [7, 0.82, 0.56, 0.56, 0.08], [5, 0.58, 0.42, 0.24, -0.02]].forEach(([count, long, wide, open, bend], ring) => {
    const shape = petal(long, wide, bend);
    for (let number = 0; number < count; number += 1) {
      const turn = (number / count) * Math.PI * 2 + ring * 0.4;
      const side = Math.cos(turn) > 0 ? 0 : 1;
      const mesh = new THREE.Mesh(shape, skin[side].clone());
      mesh.material.color.offsetHSL(0, 0, (ring - 1.5) * 0.07);
      mesh.add(new THREE.Line(rimOf(shape), rimColour[side]));
      mesh.rotation.set(0, Math.PI / 2 - turn, 0, "YXZ");
      mesh.rotateX(open);
      mesh.userData.open = open;
      mesh.castShadow = true;
      head.add(mesh);
    }
  });
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 1.8, 0.7)}));
  heart.position.y = 0.12;
  head.add(heart);
  const green = new THREE.MeshStandardMaterial({color: 0x24382c, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x08140e});
  const stem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.12, 0.8, 0.05], [-0.05, 1.7, -0.04], [0, 2.52, 0]].map((point) => new THREE.Vector3(...point))), 24, 0.08, 7), green);
  group.add(head, stem);
  for (const [y, turn] of [[0.55, 0.3], [1.15, 3.4]]) {
    const leaf = new THREE.Mesh(petal(1.2, 0.5, 0.3), green);
    leaf.position.y = y;
    leaf.rotation.set(0, turn, 0, "YXZ");
    leaf.rotateX(1.1);
    group.add(leaf);
  }
  group.bloom = (beat) => {
    for (const mesh of head.children) {
      if (mesh.userData.open === undefined) continue;
      mesh.rotation.x = 0;
      mesh.rotation.z = 0;
      mesh.rotation.y = mesh.userData.turn ??= mesh.rotation.y;
    }
    head.children.forEach((mesh) => {
      if (mesh.userData.open === undefined) return;
      mesh.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), mesh.userData.turn);
      mesh.rotateX(mesh.userData.open * (1 + beat * 0.09));
    });
    heart.scale.setScalar(1 + beat * 0.8);
  };
  head.children.forEach((mesh) => { mesh.userData.turn = new THREE.Euler().setFromQuaternion(mesh.quaternion, "YXZ").y; });

  return group;
}

// Birds that are white on the cold side and black over the embers, each beating its wings with the music
export function buildFlock(count, random) {
  const wing = new THREE.BufferGeometry();
  const outline = [[0, 0.22], [0.5, 0.34], [1.05, 0.22], [1.55, -0.12], [1.02, -0.04], [0.82, -0.22], [0.55, -0.1], [0.34, -0.3], [0, -0.18]];
  const position = [];
  for (let number = 1; number < outline.length - 1; number += 1) {
    for (const [x, z] of [outline[0], outline[number], outline[number + 1]]) position.push(x, 0, z);
  }
  wing.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  const body = new THREE.SphereGeometry(1, 8, 6).scale(0.11, 0.1, 0.52).toNonIndexed();
  body.deleteAttribute("normal");
  body.deleteAttribute("uv");
  const tail = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.3, -0.24, 0, -0.85, 0.24, 0, -0.85], 3));
  const material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
  const bodies = new THREE.InstancedMesh(mergeGeometries([body, tail]), material, count);
  const wings = [-1, 1].map(() => new THREE.InstancedMesh(wing, material, count));
  const meshList = [bodies, ...wings];
  const group = new THREE.Group();
  group.add(...meshList);
  for (const mesh of meshList) mesh.frustumCulled = false;
  const list = Array.from({length: count}, () => ({x: random() * 70, y: random() * 9, z: random() * 16, late: random() * 0.5, size: 0.7 + random() * 0.5}));
  const place = new THREE.Object3D();
  const half = new THREE.Object3D();
  const tint = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const flap = new THREE.Matrix4();

  // `way` -1 or 1: from which side to which they cross, `gone` how far they are on it, 0 to 1
  group.show = (t, {edgeX, gone, way, share, z, high}) => {
    list.forEach((bird, number) => {
      const x = way * (-58 + gone * 116 - bird.x * 0.6 + 21);
      place.position.set(edgeX + x, high + bird.y + Math.sin(t * 1.3 + number) * 0.6, z + bird.z);
      place.rotation.set(0, way * Math.PI / 2, 0);
      place.scale.setScalar(bird.size * 1.5);
      place.updateMatrix();
      bodies.setMatrixAt(number, place.matrix);
      const beat = Math.sin((share + bird.late) * Math.PI * 4) * 0.75;
      const over = clamp(x / 7 + 0.5);
      tint.setRGB(mix(1.25, 0.012, over), mix(1.3, 0.006, over), mix(1.45, 0.008, over));
      bodies.setColorAt(number, tint);
      wings.forEach((mesh, index) => {
        half.scale.set(index ? 1 : -1, 1, 1);
        half.updateMatrix();
        flap.makeRotationZ((index ? 1 : -1) * beat);
        matrix.copy(place.matrix).multiply(flap).multiply(half.matrix);
        mesh.setMatrixAt(number, matrix);
        mesh.setColorAt(number, tint);
      });
    });
    for (const mesh of meshList) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  };
  for (const mesh of meshList) for (let number = 0; number < count; number += 1) mesh.setColorAt(number, tint);

  return group;
}
