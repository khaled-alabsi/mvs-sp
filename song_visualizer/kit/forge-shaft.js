// The shaft itself: its riveted and broken wall, rings and ribs, the glass channels of molten iron and the furnace doors that are the equalizer,
// gear wheels, chains, bridges, pipes and the bones of old beasts. It is built once for the whole depth of the ride, in chunks of which only
// those near the camera are drawn.
import * as THREE from "three";
import {BANDS, BUMP_GLSL, CHUNK_TIERS, FOCUS_GLSL, FOCUS_UNIFORMS, HAZE_GLSL,HAZE_UNIFORMS, LEVELS, NOISE_GLSL, SHAFT, TIER, box, buildChainGeometry, buildGear, buildGlow, buildIron, drum,
        rivetRow, weld} from "./forge-common.js";

const CHUNK = CHUNK_TIERS * TIER;
const GAUGES = 64;
const RIBS = 16;
const UP = new THREE.Vector3(0, 1, 0);

// Where a thing on the wall stands: `angle` round the shaft, its front turned to the axis
export const wallTurn = (angle) => Math.atan2(-Math.cos(angle), -Math.sin(angle));
const dummy = new THREE.Object3D();
const onWall = (angle, y, radius, size = 1) => {
  dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
  dummy.rotation.set(0, wallTurn(angle), 0);
  dummy.scale.setScalar(size);
  dummy.updateMatrix();
  return dummy.matrix.clone();
};

// The wall: iron lining in riveted plates, torn open here and there to the rock behind, with slag that glows in the deep
function buildWallMaterial(level, clock) {
  const {iron, rust, rock, glow} = LEVELS[level];
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.75, metalness: 0.3, side: THREE.BackSide});
  const colour = (value) => ({value: new THREE.Color(value)});
  const uniforms = {wallIron: colour(iron), wallRust: colour(rust), wallRock: colour(rock), wallGlow: colour(glow),
                    seams: {value: level >= 3 ? 0.6 : level === 0 ? 0 : 0.2}, wet: {value: level === 0 ? 1 : 0}, ...clock, ...FOCUS_UNIFORMS};
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 wallSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nwallSpot = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 wallSpot; uniform vec3 wallIron, wallRust, wallRock, wallGlow; uniform float seams, wet, now, beat;
        float wallHigh, wallIsRock, wallHot, wallShine;
        ${NOISE_GLSL}
        ${BUMP_GLSL}
        ${FOCUS_GLSL}`)
      .replace("#include <fog_fragment>", "gl_FragColor.rgb *= focusShade(-vViewPosition);\n#include <fog_fragment>")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float round_ = atan(wallSpot.z, wallSpot.x) / 6.2831853 + 0.5;
        float row = floor(wallSpot.y / 4.5);
        vec2 cell = vec2(round_ * 40.0 + fChance(vec3(row, 1.0, 2.0)), wallSpot.y / 4.5);
        vec2 inside = fract(cell);
        vec2 edge = min(inside, 1.0 - inside) * vec2(6.6, 4.5);
        float near_ = min(edge.x, edge.y);
        float fine = length(fwidth(wallSpot));
        float cellChance = fChance(vec3(floor(cell), 5.0));
        float broad = fNoise(wallSpot * 0.055) * 0.65 + fNoise(wallSpot * 0.16) * 0.35;
        wallIsRock = smoothstep(0.555, 0.575, broad + (fNoise(wallSpot * 0.9) - 0.5) * 0.09);
        float seam = 1.0 - smoothstep(0.08, 0.14 + fine, near_);
        vec2 corner = abs(edge - vec2(0.55, 0.55));
        float rivet = (1.0 - smoothstep(0.16, 0.24 + fine, length(min(inside, 1.0 - inside) * vec2(6.6, 4.5) - 0.55))) * step(0.3, cellChance);
        rivet = max(rivet, (1.0 - smoothstep(0.14, 0.22 + fine, length(vec2(edge.x - 0.55, mod(wallSpot.y, 0.9) - 0.45)))));
        float drip = fNoise(vec3(wallSpot.x * 0.9, wallSpot.y * 0.07, wallSpot.z * 0.9));
        float blotch = fCloud(wallSpot * 0.3);
        float rusty = smoothstep(0.5, 0.75, blotch * 0.6 + drip * 0.5);
        float grime = fNoise(wallSpot * 2.6);
        vec3 ironColour = wallIron * (0.55 + cellChance * 0.65) * (0.7 + grime * 0.5);
        ironColour = mix(ironColour, wallRust * (0.4 + fNoise(wallSpot * 5.0) * 0.8), rusty * 0.85);
        ironColour *= 1.0 - seam * 0.7;
        ironColour += rivet * wallIron * 0.5;
        float strata = fNoise(vec3(wallSpot.x * 0.08, wallSpot.y * 0.75 + fNoise(wallSpot * 0.2) * 3.0, wallSpot.z * 0.08));
        float crag = fCloud(wallSpot * 0.55);
        vec3 rockColour = wallRock * (0.45 + strata * 0.9) * (0.6 + crag * 0.8);
        diffuseColor.rgb = mix(ironColour, rockColour, wallIsRock);
        float crack = abs(fNoise(wallSpot * vec3(0.33, 0.2, 0.33)) - 0.5) + abs(fNoise(wallSpot * 1.1) - 0.5) * 0.28;
        wallHot = (1.0 - smoothstep(0.012, 0.055, crack)) * wallIsRock * seams;
        wallShine = (1.0 - wallIsRock) * (wet * smoothstep(0.5, 0.75, drip));
        wallHigh = mix(rivet * 0.16 - seam * 0.14 + fNoise(wallSpot * 3.0) * 0.025 + rusty * 0.04, crag * 1.9 + strata * 0.5 + fNoise(wallSpot * 2.2) * 0.22, wallIsRock);
        diffuseColor.rgb *= 1.0 - wet * 0.25 * drip;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.68, 0.95, wallIsRock) - wallShine * 0.35;")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - wallIsRock;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = fBump(-vViewPosition, normal, wallHigh);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += wallGlow * wallHot * (0.55 + beat * 1.5 + 0.35 * sin(now * 2.0 + wallSpot.y * 0.3));`);
  };
  material.customProgramCacheKey = () => "forge wall";

  return material;
}

// Molten iron in a glass channel: it stands as high as its frequency is loud
function buildGaugeMaterial(level, levelList, clock) {
  const hotList = ["#8fdcff", "#ffb040", "#ffd060", "#ff8018", "#ffa850", "#ffe0b0"];
  const lowList = ["#1c4a7a", "#8a1c06", "#0f6a58", "#701002", "#5a1a6a", "#8a3418"];

  return new THREE.ShaderMaterial({
    uniforms: {levelList: {value: levelList}, hot: {value: new THREE.Color(hotList[level])}, low: {value: new THREE.Color(lowList[level])}, ...clock, ...HAZE_UNIFORMS, ...FOCUS_UNIFORMS},
    vertexShader: `attribute float aBand; uniform float levelList[${BANDS}]; varying vec2 at; varying float high, far_, shineAt; varying vec3 seenAt;
      void main() {
        at = uv; high = levelList[int(aBand)];
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        seenAt = seen.xyz;
        vec3 turned = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
        shineAt = clamp(abs(dot(turned, normalize(-seen.xyz))), 0.0, 1.0);
        far_ = -seen.z; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `uniform vec3 hot, low; uniform float now, beat; varying vec2 at; varying float high, far_, shineAt; varying vec3 seenAt; ${NOISE_GLSL} ${HAZE_GLSL} ${FOCUS_GLSL}
      void main() {
        float fill = 0.06 + clamp(high, 0.0, 1.0) * 0.92;
        float wave = fill + (fNoise(vec3(at.x * 7.0, now * 3.0, high * 9.0)) - 0.5) * 0.025;
        float inMetal = 1.0 - smoothstep(wave - 0.006, wave + 0.006, at.y);
        float flow = fCloud(vec3(at.x * 9.0, at.y * 16.0 - now * 2.2, now * 0.4));
        vec3 metal = mix(low, hot, smoothstep(0.25, 0.85, at.y / max(wave, 0.1) * 0.6 + flow * 0.5)) * (0.55 + flow * 0.9) * (1.0 + beat * 0.6);
        metal += vec3(1.0, 0.92, 0.75) * smoothstep(0.05, 0.0, wave - at.y) * 1.4;
        vec3 glass = low * 0.07 + hot * 0.16 * smoothstep(0.2, 0.0, at.y - wave) + vec3(0.012, 0.016, 0.026);
        vec3 colour = mix(glass, metal * 1.45, inMetal);
        float face = clamp(shineAt, 0.001, 1.0), edge_ = clamp(1.0 - face, 0.001, 1.0);
        colour *= 0.35 + 0.65 * pow(face, 0.7);
        colour += vec3(0.55, 0.7, 0.9) * pow(face, 30.0) * 0.14 + vec3(0.3, 0.45, 0.65) * edge_ * edge_ * edge_ * 0.35;
        gl_FragColor = vec4(haze(colour * mix(1.0, focusShade(seenAt), 0.65), far_ * 0.75), 1.0);
      }`,
  });
}

// The fire far back in a furnace: a bed of coals, low flames over it and black above them
function buildFireMaterial(levelList, clock) {
  return new THREE.ShaderMaterial({
    uniforms: {levelList: {value: levelList}, ...clock, ...HAZE_UNIFORMS, ...FOCUS_UNIFORMS},
    vertexShader: `attribute float aBand; uniform float levelList[${BANDS}]; varying vec2 at; varying float high, far_, seed; varying vec3 seenAt;
      void main() { at = position.xy; high = levelList[int(aBand)]; seed = aBand;
        vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); seenAt = seen.xyz; far_ = -seen.z; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float now, beat; varying vec2 at; varying float high, far_, seed; varying vec3 seenAt; ${NOISE_GLSL} ${HAZE_GLSL} ${FOCUS_GLSL}
      void main() {
        vec3 p = vec3(at.x * 1.5 + seed * 3.0, at.y * 0.8 - now * 2.8, now * 0.7);
        float flame = fCloud(p + fNoise(p * 1.7) * 1.3);
        float low_ = clamp((-0.2 - at.y) * 0.42, -1.0, 1.0);
        float heat = clamp((flame - 0.5) * 2.6 + low_ * (0.55 + high * 0.6), 0.0, 1.0);
        vec3 colour = mix(vec3(0.012, 0.003, 0.002), vec3(0.75, 0.13, 0.008), smoothstep(0.05, 0.6, heat));
        colour = mix(colour, vec3(1.7, 0.85, 0.2), smoothstep(0.65, 1.0, heat));
        float coals = smoothstep(-2.2, -2.9, at.y + fNoise(vec3(at.x * 2.2, seed, 0.0)) * 0.7);
        colour = mix(colour, mix(vec3(0.05, 0.01, 0.005), vec3(2.6, 1.0, 0.15), smoothstep(0.45, 0.75, fNoise(vec3(at * 3.6, now * 0.8 + seed)))), coals);
        gl_FragColor = vec4(haze(colour * (0.45 + high * 0.8 + beat * 0.25) * mix(1.0, focusShade(seenAt), 0.55), far_ * 0.75), 1.0);
      }`,
  });
}

// The light that falls out of a furnace onto its sill and the wall under it
function buildSpillMaterial(levelList, clock) {
  return new THREE.ShaderMaterial({
    uniforms: {levelList: {value: levelList}, ...clock},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aBand; uniform float levelList[${BANDS}]; varying vec2 at; varying float high, far_;
      void main() { at = position.xy; high = levelList[int(aBand)]; vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0); far_ = -seen.z; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform float beat; varying vec2 at; varying float high, far_;
      void main() {
        float body = max(0.0, 1.0 - length(vec2(at.x / (3.0 + max(0.0, -at.y - 4.0) * 0.45), (at.y + 5.2) / 4.6)));
        gl_FragColor = vec4(vec3(1.0, 0.32, 0.04) * body * body * (0.2 + high * 0.55 + beat * 0.2) * exp(-far_ * 0.008), 1.0);
      }`,
  });
}

// An arched door leaf that slides up as its frequency gets loud
function buildDoorMaterial(levelList) {
  const material = new THREE.MeshStandardMaterial({color: 0x3a3440, roughness: 0.6, metalness: 0.5});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.levelList = {value: levelList};
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nattribute float aBand; uniform float levelList[${BANDS}];`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y += 2.6 + clamp(levelList[int(aBand)] * 1.25 - 0.1, 0.0, 1.0) * 3.4;");
  };

  return material;
}

// The shapes every chunk shares
function buildShapes() {
  const R = SHAFT;
  const profile = [[R + 0.2, 1.1], [R - 3, 1.1], [R - 3, 0.5], [R - 1.2, 0.5], [R - 1.2, -0.5], [R - 2.5, -0.5], [R - 2.5, -1], [R + 0.2, -1]];
  const ringList = [];
  for (let place = 0; place < profile.length - 1; place += 1) {      // each face alone, so the edges stay sharp
    ringList.push(new THREE.LatheGeometry([new THREE.Vector2(...profile[place + 1]), new THREE.Vector2(...profile[place])], 160));
  }
  const studs = weld(Array.from({length: 180}, (_, number) => {
    const turn = (number / 180) * Math.PI * 2;
    return new THREE.SphereGeometry(0.24, 6, 4).translate(Math.cos(turn) * (R - 3.02), 0.8, Math.sin(turn) * (R - 3.02));
  }));

  const rib = weld([box(0.55, TIER, 2.4, 0, -TIER / 2, 0.9), box(2, TIER, 0.45, 0, -TIER / 2, 2.2), box(2.6, 1.4, 2.8, 0, -1.6, 1.1, 0.2), box(2.6, 1.4, 2.8, 0, -TIER + 1.8, 1.1, 0.2),
                    ...rivetRow([-0.7, -3, 2.45], [-0.7, -TIER + 3.4, 2.45], 16, 0.16), ...rivetRow([0.7, -3, 2.45], [0.7, -TIER + 3.4, 2.45], 16, 0.16)]);

  // Each channel is a glass tube in two iron cups, with a feed pipe on top: a gauge, not a window
  const gaugeFrame = weld([drum(1.45, 1.2, 1.2, 14, 0, 6.6, 0), drum(1.2, 1.55, 1.5, 14, 0, -6.8, 0), drum(0.3, 0.3, 2.6, 8, 0, 8.4, 0), box(0.7, 12.6, 0.5, 0, 0, -0.8),
                           new THREE.TorusGeometry(1.22, 0.16, 6, 20).rotateX(Math.PI / 2).translate(0, 5.9, 0), new THREE.TorusGeometry(1.3, 0.18, 6, 20).rotateX(Math.PI / 2).translate(0, -5.9, 0),
                           ...rivetRow([-0.8, -6.9, 1.35], [0.8, -6.9, 1.35], 3, 0.16), ...rivetRow([-0.8, 6.6, 1.3], [0.8, 6.6, 1.3], 3, 0.14)]);
  const tube = new THREE.CylinderGeometry(1.02, 1.02, 11.8, 16, 1, true);

  const arch = (wide, high) => {
    const shape = new THREE.Shape();
    shape.moveTo(-wide, -high);
    shape.lineTo(wide, -high);
    shape.lineTo(wide, high - wide);
    shape.absarc(0, high - wide, wide, 0, Math.PI, false);
    shape.lineTo(-wide, -high);
    return shape;
  };
  const frameShape = arch(3.9, 5);
  const hole = arch(2.8, 3.9);
  frameShape.holes.push(new THREE.Path(hole.getPoints(20)));
  // A deep recess: thick jambs from the fire at the back to the front, a sill, and bars half way in
  const frame = weld([new THREE.ExtrudeGeometry(frameShape, {depth: 4, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.22, bevelSegments: 1}).translate(0, 0, -0.6),
                      box(9, 0.9, 5.4, 0, -5.4, 1.9, 0.2), ...[-1.5, 0, 1.5].map((x) => box(0.3, 7.6, 0.3, x, -0.3, 1.7)), box(5.8, 0.32, 0.32, 0, -1.9, 1.75), box(5.8, 0.32, 0.32, 0, 1.2, 1.75),
                      ...Array.from({length: 15}, (_, number) => {
                        const turn = (number / 14) * Math.PI;
                        return new THREE.SphereGeometry(0.22, 6, 4).translate(Math.cos(turn) * 3.35, 1.1 + Math.sin(turn) * 3.35, 3.65);
                      })]);
  const spill = new THREE.PlaneGeometry(12, 12).translate(0, -4, 4.9);
  const ladder = weld([box(0.22, TIER, 0.22, -0.85, -TIER / 2, 0), box(0.22, TIER, 0.22, 0.85, -TIER / 2, 0), ...Array.from({length: 22}, (_, number) => box(1.7, 0.12, 0.12, 0, -0.4 - number * 0.82, 0))]);
  const rail = weld([new THREE.TorusGeometry(R - 3.1, 0.13, 4, 200).rotateX(Math.PI / 2).translate(0, 3, 0), new THREE.TorusGeometry(R - 3.1, 0.08, 4, 200).rotateX(Math.PI / 2).translate(0, 2.1, 0),
                     ...Array.from({length: 120}, (_, number) => {
                       const turn = (number / 120) * Math.PI * 2;
                       return box(0.18, 2.1, 0.18, Math.cos(turn) * (R - 3.1), 2.05, Math.sin(turn) * (R - 3.1));
                     })]);
  const fire = new THREE.ShapeGeometry(arch(2.85, 3.95), 16);
  const door = new THREE.ExtrudeGeometry(arch(2.9, 2.9), {depth: 0.35, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1});
  const doorPlate = weld([door, box(5.6, 0.5, 0.35, 0, -1.7, 0.5), box(5.6, 0.5, 0.35, 0, 0.3, 0.5), ...rivetRow([-2.4, -1.7, 0.72], [2.4, -1.7, 0.72], 8), ...rivetRow([-2.4, 0.3, 0.72], [2.4, 0.3, 0.72], 8),
                          new THREE.TorusGeometry(0.75, 0.18, 6, 16).translate(0, -0.7, 0.75)]).translate(0, -1, 0);

  const pipe = weld([drum(0.9, 0.9, CHUNK, 14, 0, -CHUNK / 2, 0),
                     ...Array.from({length: CHUNK_TIERS * 2}, (_, number) => drum(1.25, 1.25, 0.6, 14, 0, -number * (TIER / 2) - 4, 0)),
                     ...Array.from({length: CHUNK_TIERS}, (_, number) => new THREE.TorusGeometry(1.5, 0.45, 8, 14, Math.PI / 2).rotateY(Math.PI / 2).translate(0, -number * TIER - 7, -1.5))]);

  const walkway = weld([box(12, 0.45, 4.6, 0, 0, 2.1), box(12.2, 0.35, 0.35, 0, 2.6, 4.3), box(12.2, 0.22, 0.22, 0, 1.4, 4.3),
                        ...Array.from({length: 7}, (_, number) => box(0.3, 2.7, 0.3, -6 + number * 2, 1.35, 4.3)),
                        ...[-5, 5].map((x) => box(0.6, 0.6, 6, 0, 0, 0).rotateX(-0.75).translate(x, -2, 1.6))]);

  const beamAt = (x, y, z, long, turn) => box(long, 0.4, 0.4).rotateZ(turn).translate(x, y, z);
  const long = 56;
  const bridge = weld([box(long, 0.6, 6, 0, 0, 0), box(long, 0.7, 0.7, 0, -5, 2.7), box(long, 0.7, 0.7, 0, -5, -2.7), box(long, 0.35, 0.35, 0, 2.8, 2.9), box(long, 0.35, 0.35, 0, 2.8, -2.9),
                       ...Array.from({length: 15}, (_, number) => {
                         const x = -long / 2 + 2 + number * ((long - 4) / 14);
                         return [2.7, -2.7].map((z) => [box(0.45, 5, 0.45, x, -2.5, z), box(0.3, 2.8, 0.3, x, 1.4, z), ...(number < 14 ? [beamAt(x + 1.85, -2.5, z, 6.2, number % 2 ? 0.93 : -0.93)] : [])]);
                       }).flat(2),
                       ...rivetRow([-long / 2, -5, 3.1], [long / 2, -5, 3.1], 50, 0.2), ...rivetRow([-long / 2, 0, 3.05], [long / 2, 0, 3.05], 50, 0.2)]);

  return {ringList: weld(ringList), studs, rib, gaugeFrame, tube, frame, fire, doorPlate, pipe, walkway, bridge, spill, ladder, rail};
}

// A rib of an old beast: a curved, knotted bone that tapers, from the wall out into the shaft
function buildBone(random) {
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 3, 6), new THREE.Vector3(2.4, 1, 12), new THREE.Vector3(3, -5, 15), new THREE.Vector3(2.4, -11, 14)]);
  const tube = new THREE.TubeGeometry(curve, 60, 1.5, 14);
  const spot = tube.attributes.position;
  const middle = new THREE.Vector3();
  const at = new THREE.Vector3();
  const seed = random() * 10;
  for (let index = 0; index < spot.count; index += 1) {
    const share = Math.floor(index / 15) / 60;
    curve.getPointAt(share, middle);
    at.fromBufferAttribute(spot, index).sub(middle);
    const knot = (1.25 - share * 0.95) * (1 + 0.22 * Math.sin(share * 31 + seed) * Math.sin(share * 13) + 0.12 * Math.sin(at.x * 5 + at.y * 4 + seed)) + 0.9 * Math.exp(-((share - 0.02) ** 2) * 260);
    at.multiplyScalar(knot).add(middle);
    spot.setXYZ(index, at.x, at.y, at.z);
  }
  tube.computeVertexNormals();
  const joint = new THREE.IcosahedronGeometry(2.4, 2).scale(1.2, 1, 1);

  return weld([tube, joint, new THREE.ConeGeometry(0.7, 4.5, 8).rotateX(0.5).translate(1.4, 4.6, 6.4)]);
}

export function buildShaft({random, deepest, findLevel, clock}) {
  const group = new THREE.Group();
  const levelList = new Array(BANDS).fill(0);
  const shapes = buildShapes();
  const wallShape = new THREE.CylinderGeometry(SHAFT, SHAFT, CHUNK, 160, 1, true).translate(0, -CHUNK / 2, 0);
  const chainShapes = [buildChainGeometry(26), buildChainGeometry(44, 4.4)];
  const gearShapes = [buildGear(6, {teeth: 20}), buildGear(10, {teeth: 30, spokes: 6}), buildGear(15, {teeth: 44, spokes: 7, deep: 2.1})];
  const boneShape = buildBone(random);
  const fireMaterial = buildFireMaterial(levelList, clock);
  const doorMaterial = buildDoorMaterial(levelList);
  const chainMaterial = buildIron(0x3c3a42, {rust: 0x6a3418, much: 0.55, grain: 1.6});
  const boneMaterial = buildIron(0x5c4e44, {rust: 0x3a1a12, much: 0.65, roughness: 0.75, metalness: 0, grain: 0.8});

  const lookList = LEVELS.map(({iron, rust, glow}, level) => ({
    wall: buildWallMaterial(level, clock), iron: buildIron(iron, {rust, much: level === 2 ? 0.7 : 0.45, grain: 0.6}),
    dark: buildIron(new THREE.Color(iron).multiplyScalar(0.62), {rust, much: 0.35, roughness: 0.55, grain: 0.8}),
    gear: buildIron(level === 2 ? 0xa87a3a : new THREE.Color(iron).offsetHSL(0, 0, 0.08), {rust, much: level === 2 ? 0.5 : 0.6, roughness: 0.5, metalness: 0.65, grain: 0.7}),
    gauge: buildGaugeMaterial(level, levelList, clock), lamp: buildGlow(glow, level === 0 ? 1.2 : 2.6),
  }));

  const spillMaterial = buildSpillMaterial(levelList, clock);
  const chunkList = [];
  const chunkCount = Math.ceil((deepest + 220) / CHUNK) + 3;
  for (let number = -2; number < chunkCount; number += 1) {
    const top = -number * CHUNK;
    const level = findLevel(number * CHUNK + CHUNK / 2);
    const look = lookList[level];
    const chunk = {group: new THREE.Group(), depth: number * CHUNK, gearList: [], chainList: [], steamList: [], looseList: []};
    const add = (shape, material, matrixList, bandList) => {
      if (!matrixList.length) return null;
      const shared = bandList ? shape.clone() : shape;
      if (bandList) shared.setAttribute("aBand", new THREE.InstancedBufferAttribute(Float32Array.from(bandList), 1));
      const mesh = new THREE.InstancedMesh(shared, material, matrixList.length);
      matrixList.forEach((matrix, place) => mesh.setMatrixAt(place, matrix));
      mesh.computeBoundingSphere();
      chunk.group.add(mesh);
      return mesh;
    };
    const wall = new THREE.Mesh(wallShape, look.wall);
    wall.position.y = top;
    chunk.group.add(wall);

    const [ringList, ribList, gaugeList, tubeList, gaugeBands, frameList, fireList, doorList, fireBands, pipeList, walkList, bridgeList, boneList, lampList] = Array.from({length: 14}, () => []);
    for (let tier = 0; tier < CHUNK_TIERS; tier += 1) {
      const y = top - tier * TIER;
      const whole = number * CHUNK_TIERS + tier;
      ringList.push(new THREE.Matrix4().makeTranslation(0, y, 0));
      for (let rib = 0; rib < RIBS; rib += 1) {
        ribList.push(onWall((rib / RIBS) * Math.PI * 2, y, SHAFT - 1.2));
        if (rib % 4 === (whole & 3)) lampList.push(onWall((rib / RIBS) * Math.PI * 2, y - 5.2, SHAFT - 4.1));
      }
      if (((whole % 2) + 2) % 2 === 0) {                              // a storey of gauges
        for (let gauge = 0; gauge < GAUGES; gauge += 1) {
          const angle = ((gauge + 0.5) / GAUGES) * Math.PI * 2;
          const band = gauge < BANDS ? gauge : GAUGES - 1 - gauge;
          gaugeList.push(onWall(angle, y - TIER / 2, SHAFT - 1.7));
          tubeList.push(onWall(angle, y - TIER / 2 - 0.1, SHAFT - 1.75));
          gaugeBands.push(band);
        }
      } else {                                                        // a storey of furnaces, pipes and walkways
        for (let sector = 0; sector < RIBS; sector += 1) {
          const angle = ((sector + 0.5) / RIBS) * Math.PI * 2;
          const chance = random();
          if ((sector + whole) % 2 === 0) {
            frameList.push(onWall(angle, y - TIER / 2 - 0.6, SHAFT - 1.4));
            fireList.push(onWall(angle, y - TIER / 2 - 0.6, SHAFT - 1.05));
            doorList.push(onWall(angle, y - TIER / 2 - 0.6, SHAFT - 2.2));
            fireBands.push((sector * 5 + whole * 3 + 320) % BANDS);
          } else if (chance < 0.4) walkList.push(onWall(angle, y - TIER + 2.6, SHAFT - 0.6));
          else if (chance < 0.75 && level < 4) {
            const gear = new THREE.Mesh(gearShapes[0], look.gear);
            gear.position.set(Math.cos(angle) * (SHAFT - 2), y - 5 - random() * 6, Math.sin(angle) * (SHAFT - 2));
            gear.rotation.y = wallTurn(angle);
            gear.scale.setScalar(0.65 + random() * 0.35);
            chunk.group.add(gear);
            chunk.gearList.push({mesh: gear, turn: wallTurn(angle), speed: (random() < 0.5 ? -1 : 1) * (0.2 + random() * 0.5)});
          }
        }
      }
    }
    for (let pipe = 0; pipe < 5; pipe += 1) {
      const angle = random() * Math.PI * 2;
      pipeList.push(onWall(angle, top, SHAFT - 4));
      if (pipe < 3) chunk.steamList.push({angle, depth: number * CHUNK + random() * CHUNK, seed: random()});
    }
    // Great wheels, most of them in their own hall
    const wheels = level === 2 ? 6 : level === 0 ? 1 : level >= 4 ? 1 : 2;
    for (let wheel = 0; wheel < wheels; wheel += 1) {
      const angle = ((wheel + random() * 0.6) / wheels) * Math.PI * 2;
      const size = level === 2 && wheel % 2 === 0 ? 2 : 1;
      const mesh = new THREE.Mesh(gearShapes[size], look.gear);
      const out = SHAFT - 4.5 - (wheel % 3) * 1.7;
      mesh.position.set(Math.cos(angle) * out, top - 8 - random() * (CHUNK - 16), Math.sin(angle) * out);
      mesh.rotation.y = wallTurn(angle);
      mesh.castShadow = true;
      chunk.group.add(mesh);
      chunk.gearList.push({mesh, turn: wallTurn(angle), speed: (wheel % 2 ? -1 : 1) * (0.25 + random() * 0.3) * (size === 2 ? 0.7 : 1)});
    }
    for (let count = 0; count < (level === 2 ? 9 : 5); count += 1) {
      const angle = random() * Math.PI * 2;
      const out = SHAFT - 5 - random() * 5;
      const chain = new THREE.Mesh(chainShapes[count % 2], chainMaterial);
      chain.position.set(Math.cos(angle) * out, top - random() * CHUNK * 0.6, Math.sin(angle) * out);
      chunk.group.add(chain);
      chunk.chainList.push({mesh: chain, angle, phase: random() * 7});
    }
    const ladderList = [];
    for (let count = 0; count < 3; count += 1) {
      const angle = Math.floor(random() * RIBS) / RIBS * Math.PI * 2 + 0.07;
      for (let tier = 0; tier < CHUNK_TIERS; tier += 1) ladderList.push(onWall(angle, top - tier * TIER, SHAFT - 3.3));
    }
    {                                                                 // a bridge across one side of the shaft
      const angle = random() * Math.PI * 2;
      dummy.position.set(Math.cos(angle) * 31, top - 20 - random() * 30, Math.sin(angle) * 31);
      dummy.rotation.set(0, wallTurn(angle), 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bridgeList.push(dummy.matrix.clone());
      lampList.push(onWall(angle, dummy.position.y + 3.4, 27.8), onWall(angle + 0.45, dummy.position.y + 3.4, 33));
    }
    if (level === 4 || level === 5) {
      for (let pair = 0; pair < (level === 4 ? 5 : 2); pair += 1) {
        const angle = random() * Math.PI * 2;
        for (let rib = 0; rib < 4; rib += 1) {
          for (const half of [-1, 1]) {
            const matrix = onWall(angle + half * 0.19, top - 10 - pair * 13 - rib * 8, SHAFT - 1.5, 1.25 - rib * 0.1);
            if (half > 0) matrix.multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
            boneList.push(matrix);
          }
        }
      }
    }
    add(shapes.ringList, look.iron, ringList);
    add(shapes.studs, look.dark, ringList);
    add(shapes.rib, look.dark, ribList);
    add(shapes.gaugeFrame, look.iron, gaugeList);
    add(shapes.tube, look.gauge, tubeList, gaugeBands);
    add(shapes.frame, look.iron, frameList);
    add(shapes.fire, fireMaterial, fireList, fireBands);
    add(shapes.doorPlate, doorMaterial, doorList, fireBands);
    add(shapes.pipe, look.gear, pipeList);
    add(shapes.walkway, look.dark, walkList);
    for (const matrix of bridgeList) {                                  // alone too: it would fill the picture from close by
      const bridge = new THREE.Mesh(shapes.bridge, look.iron);
      bridge.applyMatrix4(matrix);
      chunk.group.add(bridge);
      chunk.looseList.push(bridge);
    }
    add(shapes.spill, spillMaterial, fireList, fireBands);
    add(shapes.ladder, look.gear, ladderList);
    add(shapes.rail, look.dark, ringList.filter((_, place) => place % 2 === 0));
    for (const matrix of boneList) {                                   // each bone alone, so one before the lens can be left out
      const bone = new THREE.Mesh(boneShape, boneMaterial);
      bone.applyMatrix4(matrix);
      chunk.group.add(bone);
      chunk.looseList.push(bone);
    }
    for (const {mesh} of [...chunk.gearList, ...chunk.chainList]) chunk.looseList.push(mesh);
    add(new THREE.SphereGeometry(0.55, 10, 8).scale(1, 1.35, 1), look.lamp, lampList);
    add(weld([new THREE.TorusGeometry(0.75, 0.1, 5, 12), new THREE.TorusGeometry(0.75, 0.1, 5, 12).rotateY(Math.PI / 2), drum(0.6, 0.3, 0.5, 8, 0, 1.2, 0), drum(0.12, 0.12, 2.4, 6, 0, 2.4, 0)]), look.dark, lampList);
    group.add(chunk.group);
    chunkList.push(chunk);
  }

  const axis = new THREE.Vector3();

  return {
    group, levelList, chunkList,
    // `depth`: how deep the camera is; `beat` 0 to 1 just after a beat
    // `clearAt`: the angle round the shaft the camera stands at when it must see past everything that juts out of the wall there
    show(t, depth, {beat = 0, clearAt = null, above_ = 130, below = 190, bare = false} = {}) {       // `bare`: nothing juts out anywhere
      for (const chunk of chunkList) {
        chunk.group.visible = chunk.depth + CHUNK > depth - above_ && chunk.depth < depth + below;
        if (!chunk.group.visible) continue;
        for (const mesh of chunk.looseList) {
          const away = clearAt === null ? Math.PI : Math.abs(Math.atan2(Math.sin(Math.atan2(mesh.position.z, mesh.position.x) - clearAt), Math.cos(Math.atan2(mesh.position.z, mesh.position.x) - clearAt)));
          mesh.visible = !bare && away > 1.5;
        }
        for (const {mesh, turn, speed} of chunk.gearList) {
          mesh.rotation.set(0, turn, 0);
          mesh.rotateZ(t * speed + beat * speed * 0.18);
        }
        for (const {mesh, angle, phase} of chunk.chainList) {
          axis.set(-Math.sin(angle), 0, Math.cos(angle));
          mesh.quaternion.setFromAxisAngle(axis, Math.sin(t * 1.3 + phase) * 0.05 + beat * 0.05 * Math.sin(phase * 5));
          mesh.rotateOnWorldAxis(UP, angle);
        }
      }
    },
  };
}
