// What everything at the night's table is made of: glazed and baked things that can be bitten, silver, porcelain, crystal.
// A bite is a ball of nothing: what lies inside it is gone, the inside of the thing shows, and warm light leaks from the cut.
import * as THREE from "three";

export const BITES_MOST = 20;

// The bites of one set: `list` holds {t, x, y, z, r} by the song's time. `show(t)` opens those that have happened
export function buildBites(list = []) {
  const uniforms = {bites: {value: Array.from({length: BITES_MOST}, () => new THREE.Vector4(0, -1e4, 0, 0))}};
  const show = (t) => {
    uniforms.bites.value.forEach((spot, number) => {
      const bite = list[number];
      // It snaps open in a twentieth of a second, a little past its size
      const open = bite ? Math.max(0, Math.min(1, (t - bite.t) / 0.07)) : 0;
      spot.set(bite?.x ?? 0, bite?.y ?? -1e4, bite?.z ?? 0, open > 0 ? bite.r * (open + Math.sin(open * Math.PI) * 0.08) : 0);
    });
  };
  return {list, uniforms, show};
}

// Noise for every shader here
export const NOISE = `
  float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

// The kinds of surface a food can have; each returns colour, shine and its own light from the place `p` in the thing
const SKINS = {
  plain: "",
  // Baked and lacquered: mottled browning, blisters
  crust: "float brown = noise3(p * 0.55) * 0.7 + noise3(p * 2.3) * 0.3; diffuseColor.rgb *= 0.45 + brown * 1.1; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.45, 0.25, 0.18), smoothstep(0.6, 0.85, noise3(p * 1.1 + 7.0)));",
  // Dark chocolate glaze over a house, with rows of lit windows in it
  block: `diffuseColor.rgb *= 0.85 + noise3(p * 1.7) * 0.3;
    if (abs(n.y) < 0.5) { float along = abs(n.x) > abs(n.z) ? p.z : p.x;
      vec2 cell = vec2(along / 0.9, p.y / 1.15), in_ = fract(cell);
      float pane = step(0.24, in_.x) * step(in_.x, 0.74) * step(0.28, in_.y) * step(in_.y, 0.76) * step(0.7, p.y);
      float one = hash3(vec3(floor(cell), floor(along * 0.05)));
      own += mix(vec3(1.0, 0.56, 0.18), vec3(1.0, 0.8, 0.45), hash3(vec3(floor(cell).yx, 3.0))) * pane * step(0.52, one) * (0.9 + lamp * 1.1);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.08, 0.16), pane * (1.0 - step(0.52, one))); gloss = mix(gloss, 0.08, pane); }`,
  // The cut face of a cake: sponge full of holes, cream, jam, in wavering layers
  cake: `float wave = p.y + noise3(p * vec3(0.8, 0.0, 0.8)) * 0.28;
    float layer = fract(wave / 2.3);
    float pores = smoothstep(0.62, 0.8, noise3(p * 6.0)) * 0.6 + noise3(p * 17.0) * 0.25;
    vec3 sponge = mix(vec3(0.93, 0.6, 0.24), vec3(0.62, 0.3, 0.09), pores);
    float cream = smoothstep(0.6, 0.64, layer) * (1.0 - smoothstep(0.8, 0.84, layer));
    float jam = smoothstep(0.84, 0.87, layer);
    diffuseColor.rgb = mix(mix(sponge, vec3(1.0, 0.9, 0.7), cream), vec3(0.55, 0.008, 0.05), jam);
    gloss = mix(0.85, 0.12, jam); own += vec3(0.4, 0.0, 0.03) * jam;
    // Rooms baked into the sponge: a lit window with a frame, a floor and a lamp
    float along = length(p.xz - vec2(0.0, 6.25));
    vec2 room = vec2(along / 2.1, wave / 2.3), at = fract(room);
    float taken = step(0.45, hash3(vec3(floor(room), 7.0)));
    float frame = step(0.2, at.x) * step(at.x, 0.82) * step(0.07, at.y) * step(at.y, 0.55) * taken;
    float pane = step(0.25, at.x) * step(at.x, 0.77) * step(0.11, at.y) * step(at.y, 0.51) * taken * (1.0 - step(abs(at.x - 0.51), 0.015));
    vec3 lit = mix(vec3(1.0, 0.62, 0.2), vec3(1.0, 0.82, 0.5), hash3(vec3(floor(room).yx, 2.0)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.08, 0.02), frame);
    if (pane > 0.5 && abs(n.y) < 0.5) {
      // Behind the pane is a room with depth: the eye's ray is followed to its walls, floor or ceiling, past a table and a chair in its middle
      vec3 ray = normalize(vWorld - cameraPosition);
      vec3 side = normalize(vec3(n.z, 0.0, -n.x));
      if (dot(side, vec3(p.x, 0.0, p.z - 6.25)) < 0.0) side = -side;
      vec3 way = vec3(dot(ray, side) / 2.1, ray.y / 2.3, max(abs(dot(ray, n)), 0.05));
      float toBack = 1.5 / way.z;
      float toSide = ((way.x > 0.0 ? 0.86 : 0.16) - at.x) / (abs(way.x) < 1e-4 ? 1e-4 : way.x);
      float toFloor = ((way.y > 0.0 ? 0.57 : 0.08) - at.y) / (abs(way.y) < 1e-4 ? 1e-4 : way.y);
      float far = min(toBack, min(toSide, toFloor));
      vec2 hit = at + way.xy * far;
      vec3 wall = lit * (far == toBack ? 0.75 + 0.12 * step(0.5, fract(hit.x * 14.0)) : far == toSide ? 0.45 : way.y > 0.0 ? 0.3 : 0.2);
      if (far == toBack) {
        float picture = step(abs(hit.x - 0.67), 0.065) * step(abs(hit.y - 0.38), 0.07);
        wall = mix(wall, mix(vec3(0.3, 0.1, 0.03), vec3(0.1, 0.5, 0.6), step(abs(hit.x - 0.67), 0.047) * step(abs(hit.y - 0.38), 0.048)), picture);
        float bed = step(abs(hit.x - 0.33), 0.12) * step(hit.y, 0.17);
        wall = mix(wall, vec3(0.65, 0.04, 0.12), bed);
      }
      float toMiddle = 0.65 / way.z;
      if (toMiddle < far) {
        vec2 q = at + way.xy * toMiddle;
        float table_ = step(abs(q.x - 0.57), 0.13) * step(abs(q.y - 0.215), 0.014) + step(abs(abs(q.x - 0.57) - 0.1), 0.012) * step(q.y, 0.21);
        float chair = step(abs(q.x - 0.34), 0.012) * step(q.y, 0.3) + step(abs(q.x - 0.38), 0.05) * step(abs(q.y - 0.17), 0.012);
        float cup = step(length((q - vec2(0.54, 0.25)) * vec2(2.1, 2.3)), 0.07);
        float shade = step(abs(q.x - 0.47), 0.06 - (q.y - 0.42) * 0.5) * step(abs(q.y - 0.455), 0.035);
        if (table_ + chair > 0.0) wall = vec3(0.16, 0.05, 0.015);
        if (cup > 0.0) wall = vec3(0.9, 0.95, 1.0);
        if (shade > 0.0) wall = vec3(2.6, 1.9, 0.9);
      }
      diffuseColor.rgb = vec3(0.02); gloss = 0.5;
      own += wall * (0.72 + lamp * 0.45);
    }`,
  // Streets of the town on a cake: caramel that shines between blocks of glaze
  street: `vec2 lane = vec2(p.x + sin(p.z * 0.5) * 0.35, p.z + sin(p.x * 0.7) * 0.3) / 2.15;
    vec2 off = abs(fract(lane) - 0.5);
    float road = smoothstep(0.38, 0.43, max(off.x, off.y));
    float dash = step(0.55, fract((lane.x + lane.y) * 4.0));
    diffuseColor.rgb = mix(diffuseColor.rgb * (0.8 + noise3(p * 3.0) * 0.4), vec3(0.75, 0.33, 0.04), road); own += vec3(1.0, 0.45, 0.08) * road * (0.28 + lamp * 0.5 + dash * 0.25);`,
  sponge: "float pores = smoothstep(0.55, 0.8, noise3(p * 3.0)); diffuseColor.rgb *= 1.0 - pores * 0.45 + noise3(p * 9.0) * 0.2;",
  cheese: "float holes = smoothstep(0.7, 0.74, noise3(p * 0.42)); diffuseColor.rgb *= 1.0 - holes * 0.5 + noise3(p * 3.0) * 0.14 - 0.07;",
  sugar: "float frost = step(0.82, noise3(p * 11.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), frost * 0.75); own += vec3(0.5) * frost * lamp;",
  leaf: "float vein = smoothstep(0.1, 0.0, abs(fract((p.x + p.z) * 1.3 + noise3(p) * 0.6) - 0.5)); diffuseColor.rgb *= 0.7 + noise3(p * 1.4) * 0.6; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.85, 0.3), vein * 0.3);",
  // Damask: woven flowers that show only by their shine, and a fine weave that is gone far off
  cloth: `vec2 bloom_ = fract(p.xz / 9.0 + vec2(0.5 * step(1.0, mod(p.z / 9.0, 2.0)), 0.0)) - 0.5;
    float petal = length(bloom_) - 0.2 - 0.09 * abs(sin(atan(bloom_.y, bloom_.x) * 4.0));
    float flower = smoothstep(0.02, -0.02, petal) - smoothstep(-0.09, -0.11, petal) + smoothstep(0.075, 0.05, length(bloom_));
    float fade = 1.0 - smoothstep(30.0, 90.0, length(p.xz));
    diffuseColor.rgb *= 1.0 + flower * 0.22 * fade + (noise3(p * 0.35) - 0.5) * 0.18; gloss -= flower * 0.42 * fade;
    // Far off, the table ends: \`lamp\` is how far out, and a gold hem runs round it
    float edge = lamp + sin(atan(p.z, p.x) * 46.0) * 1.3;
    if (length(p.xz) > edge) discard;
    own += vec3(1.3, 0.75, 0.22) * step(edge - 1.1, length(p.xz)) * step(lamp, 500.0);`,
  concrete: "float speck = step(0.78, noise3(p * 5.0)); diffuseColor.rgb *= 0.75 + noise3(p * 0.7) * 0.4 + noise3(p * 2.6) * 0.2 - speck * 0.25; gloss -= smoothstep(0.55, 0.75, noise3(p * 0.3)) * 0.4;",
  porcelain: "diffuseColor.rgb *= 0.96 + noise3(p * 0.6) * 0.08;",
};

// A material that the night can bite. `skin`: one of SKINS; `inside`: what shows where it is bitten; `coat`: how wet its glaze is
export function buildFood(bites, skin, {colour = 0xffffff, rough = 0.5, coat = 0.6, metal = 0, inside = 0xe9a857, emissive = 0x000000, glowCut = 1,lamp = {value: 0.5}, side = THREE.DoubleSide, ...rest} = {}) {
  const material = new THREE.MeshPhysicalMaterial({color: colour, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: 0.12, emissive, side, ...rest});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, bites.uniforms, {inside: {value: new THREE.Color(inside)}, lamp, glowCut: {value: glowCut}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWorld, vThing, vSide;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vThing = position; vSide = normal;
        #ifdef USE_INSTANCING
          vThing = (instanceMatrix * vec4(position, 1.0)).xyz; vSide = mat3(instanceMatrix) * normal;
        #endif`)
      .replace("#include <project_vertex>", `#include <project_vertex>
        { vec4 spot = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            spot = instanceMatrix * spot;
          #endif
          vWorld = (modelMatrix * spot).xyz; }`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform vec4 bites[${BITES_MOST}]; uniform vec3 inside; uniform float lamp, glowCut; varying vec3 vWorld, vThing, vSide;
      ${NOISE}
      float fromBite(vec3 at) { float near = 1e3;
        for (int i = 0; i < ${BITES_MOST}; i++) { vec4 b = bites[i]; if (b.w <= 0.0) continue;
          vec3 to = at - b.xyz; float far = length(to);
          if (far > b.w * 1.6) continue;
          // The clean scallops of one set of teeth that nobody sees
          vec3 way = to / max(far, 1e-4);
          float scallop = abs(sin(atan(way.z, way.x) * 8.0)) * 0.5 + abs(sin(asin(clamp(way.y, -1.0, 1.0)) * 8.0)) * 0.5;
          near = min(near, far - b.w * (0.93 + scallop * 0.09)); }
        return near; }`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        float biteAway = fromBite(vWorld);
        if (biteAway < 0.0) discard;`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec3 p = vThing; vec3 n = normalize(vSide); vec3 own = vec3(0.0); float gloss = roughness;
        ${SKINS[skin]}
        if (!gl_FrontFacing) { float crumb = noise3(vWorld * 2.6) * 0.6 + noise3(vWorld * 8.0) * 0.4; diffuseColor.rgb = inside * (0.3 + crumb * 0.95); gloss = 0.9; own = inside * 0.16; }
        float rim = 1.0 - smoothstep(0.0, 0.7, biteAway);
        own += vec3(1.0, 0.55, 0.16) * rim * rim * 1.5 * glowCut;
        if (!gl_FrontFacing) own += vec3(1.0, 0.45, 0.1) * (1.0 - smoothstep(0.0, 3.2, biteAway)) * 0.45;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = gloss;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += own;");
  };
  material.customProgramCacheKey = () => `feast-food-${skin}`;
  return material;
}

export function buildTableware(bites) {
  return {
    silver: buildFood(bites, "plain", {colour: 0xdfe4ee, rough: 0.14, coat: 0.3, metal: 1, inside: 0x8a8e9a, envMapIntensity: 1.5}),
    pewter: buildFood(bites, "plain", {colour: 0xaeb4c4, rough: 0.48, coat: 0, metal: 0.85, inside: 0x8a8e9a}),
    gold: buildFood(bites, "plain", {colour: 0xf2b84a, rough: 0.2, coat: 0.2, metal: 1, inside: 0x8a6a20, envMapIntensity: 1.4}),
    porcelain: buildFood(bites, "porcelain", {colour: 0xeef0f6, rough: 0.14, coat: 1, inside: 0xc8c4bc}),
    cobalt: buildFood(bites, "porcelain", {colour: 0x0e1c5e, rough: 0.36, coat: 0.45, inside: 0xc8c4bc}),
  };
}

// Crystal: clear in the middle, bright where it turns away, with the sky's and the candles' light on it
export function buildCrystal(tint = 0xbfd8ff, strength = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {tint: {value: new THREE.Color(tint)}, strength: {value: strength}},
    vertexShader: `varying vec3 vNormal_, vView, vPlace;
      void main() { vec4 spot = vec4(position, 1.0); vec3 side = normal;
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot; side = mat3(instanceMatrix) * side;
        #endif
        vec4 seen = modelViewMatrix * spot; vView = -seen.xyz; vNormal_ = normalMatrix * side; vPlace = position; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform vec3 tint; uniform float strength; varying vec3 vNormal_, vView, vPlace;
      void main() {
        vec3 n = normalize(vNormal_), v = normalize(vView);
        float turn = 1.0 - abs(dot(n, v));
        float rim = pow(clamp(turn, 0.0, 1.0), 2.5);
        float glint = pow(clamp(dot(reflect(-v, n), normalize(vec3(-0.4, 0.7, 0.5))), 0.0, 1.0), 40.0);
        float facet = pow(abs(sin(atan(vPlace.z, vPlace.x) * 9.0)), 12.0) * 0.18;
        gl_FragColor = vec4(tint * (0.25 + rim * 1.5 + facet) + vec3(glint * 2.5), clamp(0.08 + rim * 0.75 + glint + facet * 0.4, 0.0, 0.95) * strength);
      }`,
  });
}

// A light that only shines, for flames, liquid light and glows
export function buildGlow(colour, {opacity = 1, side = THREE.DoubleSide} = {}) {
  return new THREE.MeshBasicMaterial({color: colour, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side});
}

// A round soft light for sprites: steam, halos, flame hearts
export function buildSoftTexture() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 64, height: 64});
  const pen = canvas.getContext("2d");
  const fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.45, "rgba(255,255,255,0.45)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
