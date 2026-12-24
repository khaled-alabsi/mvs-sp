// The stone of the water palace and its pool: marble that can melt, columns, arched walls, rails, ribs, vaults, the sand of the beach,
// and the still basin every hall stands in, which mirrors it and holds the name laid in small tiles.
import * as THREE from "three";
import {TessellateModifier} from "three/addons/modifiers/TessellateModifier.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {NOISE, SKY} from "./waterstairs-glsl.js";

// How much of an amber lamp's light reaches a place: the cistern's lamps stand beside its columns, one every eight units
const LAMPS = `
  float lampAt(vec3 p) {
    vec3 q = vec3(abs(p.x) - 4.6, (p.y - 3.0) * 0.75, mod(p.z + 7.0, 8.0) - 4.0);
    return exp(-dot(q, q) * 0.34);                 // a pool of light round each lamp, and green dusk between them
  }
`;
// The sun that stands low behind the right arcade: 1 where it comes through an arch or over the wall
const ARCADE = `
  float arcadeSun(vec3 p, vec3 sun) {
    float way = (8.3 - p.x) / sun.x;
    if (way <= 0.0) return 1.0;
    vec3 q = p + sun * way;
    if (q.y > 12.0) return 1.0;
    float aside = mod(q.z, 6.0) - 3.0, high = mod(q.y, 6.0);
    float open = 2.25 - (high < 2.9 ? abs(aside) : length(vec2(aside, high - 2.9)));
    return smoothstep(-0.08, 0.18, open);
  }
`;

// `shared`: {uMelt, uOil, uTime, uBass, uLampOn}. `kind`: 0 veined marble, 1 small glazed pieces of many blues, 2 sand
export function buildStoneMaterial(shared, {colour = 0xe8e4da, vein = 0x6f9a8e, roughness = 0.42, kind = 0, envIntensity = 0.75} = {}) {
  const material = new THREE.MeshStandardMaterial({color: colour, roughness, metalness: 0.0, envMapIntensity: envIntensity});
  const own = {uVein: {value: new THREE.Color(vein)}, uKind: {value: kind}};
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        uniform float uMelt, uTime; varying vec3 vStone; ${NOISE}`)
      .replace("#include <project_vertex>", `
        vec4 placed = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          placed = instanceMatrix * placed;
        #endif
        placed = modelMatrix * placed;
        vStone = placed.xyz;
        if (uMelt > 0.0) {                       // the stone gives in: it runs down like wax, in long drips
          float drip = noise3(vec3(placed.x * 0.28, placed.z * 0.28, 0.0));
          float high = max(placed.y, 0.0);
          // all of it sags, some places sooner than others, and gathers in round feet on the floor
          float sink = uMelt * uMelt * (5.0 + 8.0 * drip);
          float left = high - sink;
          float low = 0.12 + high * 0.035;
          float soft = 0.5 * (left + low + sqrt((left - low) * (left - low) + 0.8 * uMelt));
          float pooled = clamp((low + 1.2 - left) / 2.4, 0.0, 1.0) * uMelt;
          placed.y = mix(high, soft, step(0.001, uMelt)) + min(placed.y, 0.0);
          placed.x += uMelt * sin(high * 1.4 + placed.z * 0.9 - uTime * 2.2) * 0.22 + (noise3(vec3(placed.x * 1.1, high * 0.7, placed.z * 1.1)) - 0.5) * pooled * 2.2;
          placed.z += uMelt * sin(high * 1.2 + placed.x * 0.9 - uTime * 1.9) * 0.22 + (noise3(vec3(placed.z * 1.1, high * 0.7, placed.x * 1.1 + 5.0)) - 0.5) * pooled * 2.2;
        }
        vec4 mvPosition = viewMatrix * placed;
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uMelt, uOil, uTime, uBass, uKind, uLampOn; uniform vec3 uVein; varying vec3 vStone; ${NOISE} ${LAMPS}
        vec3 oilColour(float x) { return 0.5 + 0.48 * cos(6.2832 * (x + vec3(0.0, 0.33, 0.62))); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        {
          vec3 p = vStone;
          if (uKind < 0.5) {
            vec3 warp = p * 0.55 + 1.7 * vec3(fbm3(p * 0.4), fbm3(p * 0.4 + 5.0), fbm3(p * 0.4 + 9.0));
            float line = pow(1.0 - abs(noise3(warp * 1.9) * 2.0 - 1.0), 16.0) * smoothstep(0.3, 0.7, noise3(p * 0.7 + 3.0));
            float fine = pow(1.0 - abs(noise3(warp * 5.0) * 2.0 - 1.0), 14.0);
            float cloud = fbm3(p * 0.9);
            diffuseColor.rgb *= 0.82 + 0.3 * cloud;
            diffuseColor.rgb = mix(diffuseColor.rgb, uVein, clamp(line * 0.75 + fine * 0.35, 0.0, 1.0) * (1.0 - 0.88 * uLampOn));
            // where a lamp's light falls, the stone shows pale and warm
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.62, 0.42) * (0.75 + 0.35 * cloud), uLampOn * clamp(lampAt(p) * 1.4, 0.0, 0.9));
          } else if (uKind < 1.5) {                // glazed pieces, each cut by hand: no two alike
            vec3 q = p * 3.4 + 0.7 * vec3(noise3(p * 1.1), noise3(p * 1.1 + 4.0), noise3(p * 1.1 + 8.0));
            vec3 cell = floor(q); float best = 9.0, next = 9.0; vec3 id = cell;
            for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
              vec3 c = cell + vec3(x, y, z);
              vec3 spot = c + vec3(hash31(c), hash31(c + 7.0), hash31(c + 13.0));
              float d = length(q - spot);
              if (d < best) { next = best; best = d; id = c; } else next = min(next, d);
            }
            float h = hash31(id + 3.0);
            float wave = sin(p.y * 1.5 + sin(p.z * 0.8 + p.x) * 2.0);
            vec3 glaze = mix(diffuseColor.rgb, uVein, smoothstep(0.2, 0.75, wave));
            glaze = mix(glaze * (0.55 + 0.9 * h), vec3(0.75, 0.72, 0.55), step(0.94, h));
            float far = clamp(length(vViewPosition) * 0.05, 0.0, 1.0);
            diffuseColor.rgb = mix(mix(vec3(0.25, 0.28, 0.3), glaze, smoothstep(0.02, 0.1, next - best)), glaze * 0.95, far);
          } else {
            float grain = fbm3(p * 7.0);
            float ripple = sin(p.z * 5.0 + fbm3(p * 0.6) * 7.0);
            float near = clamp(1.0 - length(vViewPosition) * 0.028, 0.0, 1.0);
            diffuseColor.rgb *= 0.85 + 0.25 * grain + 0.2 * ripple * near;
            diffuseColor.rgb *= 0.78 + 0.42 * smoothstep(0.3, 0.7, fbm3(vec3(p.x * 0.35, p.y, p.z * 0.6)));        // long drifts of darker and paler sand
            float shell = step(0.93, noise3(p * 9.0)) * near;                                                          // broken shell
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.84, 0.76), shell);
            diffuseColor.rgb = mix(diffuseColor.rgb * 0.55, diffuseColor.rgb, smoothstep(0.05, 0.5, p.y));
          }
          if (uOil > 0.0) {
            vec3 w = p * 0.33; w += 1.2 * vec3(noise3(w + uTime * 0.13), noise3(w + 4.0 - uTime * 0.11), noise3(w + 8.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, oilColour(fbm3(w) * 2.4 + uTime * 0.04) * (0.35 + 0.75 * diffuseColor.g), uOil * 0.88);
          }
          if (uMelt > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.2, 0.2), uMelt * 0.85);
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.12, uMelt);`)
      .replace("#include <opaque_fragment>", `
        if (uLampOn > 0.0) {
          outgoingLight += vec3(1.0, 0.5, 0.14) * lampAt(vStone) * uLampOn * (0.12 + diffuseColor.rgb * 1.5);
          // the net of light lives only near the water, and is gone at about a man's height
          float low = 1.0 - smoothstep(0.2, 1.9, vStone.y);
          outgoingLight += vec3(0.25, 0.9, 0.7) * caustic(vec2(vStone.x + vStone.z, vStone.y * 1.3) * 1.6, uTime * 1.1) * low * uLampOn * 0.32;
        }
        if (uMelt > 0.0) {                                 // molten: a skin of water with a rainbow at its edge, beating with the bass
          float edge = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 1.6);
          outgoingLight += oilColour(edge * 1.3 + vStone.y * 0.12 - uTime * 0.2) * edge * uMelt * (0.35 + 1.5 * uBass);
          outgoingLight += vec3(0.4, 1.0, 0.85) * caustic(vStone.xy * 1.4 + vStone.z, uTime * 1.5) * uMelt * 0.35;
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "waterstairs-stone";
  return material;
}

const lathe = (points, segments = 40) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);

// A column of height 1 units as given: plinth, mouldings, a fluted shaft that swells a little, a capital that flares
export function buildColumnGeometry(height, radius = 0.36) {
  const r = radius;
  const points = [[0.001, 0], [r * 1.85, 0], [r * 1.85, 0.16], [r * 1.62, 0.2], [r * 1.72, 0.3], [r * 1.58, 0.4], [r * 1.18, 0.46], [r * 1.3, 0.54], [r * 1.08, 0.62]];
  for (let k = 0; k <= 30; k += 1) {                  // many rings, so it runs down smoothly in a melt
    const share = k / 30;
    points.push([r * (1 - share * 0.2 + Math.sin(share * Math.PI) * 0.06), 0.66 + share * (height - 1.56)]);
  }
  points.push([r * 0.92, height - 0.86], [r * 0.98, height - 0.8], [r * 0.82, height - 0.72], [r * 0.95, height - 0.55], [r * 1.35, height - 0.34], [r * 1.75, height - 0.24],
              [r * 1.7, height - 0.18], [r * 1.9, height - 0.14], [r * 1.9, height], [0.001, height]);
  const geometry = lathe(points, 48);
  const position = geometry.attributes.position;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index), y = position.getY(index), z = position.getZ(index);
    if (y < 0.64 || y > height - 0.88) continue;
    const flute = 1 - 0.085 * Math.abs(Math.sin(Math.atan2(z, x) * 8));
    position.setXYZ(index, x * flute, y, z * flute);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A bay of wall with an arched opening and a moulding round the arch: width along x, from y 0 to `height`
export function buildBayGeometry(width = 6, height = 6, thick = 0.55) {
  const half = width / 2, open = half - 0.75, spring = height - open - 0.85;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-open, 0);
  shape.lineTo(-open, spring);
  shape.absarc(0, spring, open, Math.PI, 0, true);
  shape.lineTo(open, 0);
  shape.lineTo(half, 0);
  shape.lineTo(half, height);
  shape.lineTo(-half, height);
  shape.closePath();
  const wall = new THREE.ExtrudeGeometry(shape, {depth: thick, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 28}).translate(0, 0, -thick / 2);
  const partList = [wall];
  for (const [grow, tube] of [[0.06, 0.1], [0.3, 0.055]]) {
    for (const side of [1, -1]) partList.push(new THREE.TorusGeometry(open + grow, tube, 8, 40, Math.PI).translate(0, spring, side * (thick / 2 + 0.06)));
  }
  for (const side of [1, -1]) {
    for (const y of [spring, height - 0.12]) partList.push(new THREE.CylinderGeometry(0.09, 0.09, y === spring ? 0.75 : width, 8).rotateZ(Math.PI / 2).translate(y === spring ? side * (open + 0.37) : 0, y, thick / 2 + 0.03));
    // a round sunk medallion in each corner of the arch
    partList.push(new THREE.TorusGeometry(0.26, 0.05, 8, 28).translate(side * (half - 0.6), height - 0.68, thick / 2 + 0.06));
    partList.push(new THREE.SphereGeometry(0.13, 16, 10).scale(1, 1, 0.45).translate(side * (half - 0.6), height - 0.68, thick / 2 + 0.05));
  }
  // the wide flat faces are cut small, so a melt bends them into drips and not into shards
  partList[0] = new TessellateModifier(0.5, 7).modify(wall);
  return mergeGeometries(partList.map((part) => (part.index ? part.toNonIndexed() : part)));
}

// A balustrade along x: turned balusters between a foot and a round handrail
export function buildRailGeometry(length) {
  const partList = [new THREE.BoxGeometry(length, 0.09, 0.22).translate(0, 0.045, 0), new THREE.CylinderGeometry(0.09, 0.09, length, 12).rotateZ(Math.PI / 2).translate(0, 0.86, 0)];
  const baluster = lathe([[0.001, 0.08], [0.075, 0.08], [0.075, 0.16], [0.04, 0.22], [0.095, 0.36], [0.085, 0.44], [0.035, 0.62], [0.03, 0.72], [0.065, 0.78], [0.065, 0.82], [0.001, 0.82]], 12);
  for (let x = -length / 2 + 0.2; x < length / 2; x += 0.34) partList.push(baluster.clone().translate(x, 0, 0));
  return mergeGeometries(partList.map((part) => (part.index ? part.toNonIndexed() : part)));
}

// A rib that leaps over the hall: half a ring of moulded stone
export function buildRibGeometry(radius, tube = 0.24) {
  const partList = [new THREE.TorusGeometry(radius, tube, 10, 72, Math.PI)];
  for (const side of [1, -1]) partList.push(new THREE.TorusGeometry(radius - tube * 0.9, tube * 0.35, 8, 72, Math.PI).translate(0, 0, side * tube * 0.8));
  return mergeGeometries(partList);
}

export function buildInstances(geometry, material, placeList) {
  const mesh = new THREE.InstancedMesh(geometry, material, placeList.length);
  const dummy = new THREE.Object3D();
  placeList.forEach(([x, y, z, turnY = 0, scale = 1, turnZ = 0], index) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, turnY, turnZ);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

// The name laid in small tesserae, each a little turned: a canvas the basin reads from
function buildNameTexture(random) {
  const wide = 1024, high = 256;
  const letters = new OffscreenCanvas(wide, high);
  const pen = letters.getContext("2d", {willReadFrequently: true});
  pen.fillStyle = "#fff";
  pen.font = "bold 184px Georgia, 'Times New Roman', serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", wide / 2, high / 2 + 6);
  const cover = pen.getImageData(0, 0, wide, high).data;
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const paint = canvas.getContext("2d");
  const step = 11;
  for (let y = step / 2; y < high; y += step) {
    for (let x = step / 2; x < wide; x += step) {
      const isLetter = cover[(Math.floor(y) * wide + Math.floor(x)) * 4 + 3] > 110;
      const edge = y < 20 || y > high - 20 || x < 20 || x > wide - 20;
      paint.save();
      paint.translate(x + (random() - 0.5) * 1.5, y + (random() - 0.5) * 1.5);
      paint.rotate((random() - 0.5) * 0.3);
      const light = random() * 14;
      paint.fillStyle = isLetter ? `hsl(${40 + random() * 8}, 80%, ${55 + light}%)` : edge ? `hsl(${170 + random() * 14}, 55%, ${40 + light}%)` : `hsl(${212 + random() * 20}, 62%, ${14 + light}%)`;
      paint.fillRect(-step / 2 + 0.8, -step / 2 + 0.8, step - 1.6, step - 1.6);
      paint.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

// The shafts of the low sun: soft sheets of light that fall from each arch of the right arcade to the floor, along the sun's way
export function buildShafts(shared, sun) {
  const positions = [], uvs = [];
  const fall = sun.clone().normalize();
  for (let bay = -16; bay < 40; bay += 1) {
    const z = -3 - bay * 6;
    for (let level = 0; level < 2; level += 1) {
      for (const [aside, seed] of [[-1.35, 0.1], [0.05, 0.55], [1.3, 0.83]]) {
        const top = level * 6 + 2.9 + Math.sqrt(Math.max(0, 2.25 ** 2 - aside ** 2)) - 0.25, foot = level * 6 + 0.9;
        const corners = [top, foot].map((y) => [new THREE.Vector3(8.0, y, z + aside)]);
        for (const pair of corners) pair.push(pair[0].clone().addScaledVector(fall, -Math.min(pair[0].y / fall.y, 17)));
        const [[a, b], [c, d]] = corners;
        for (const [point, u, v] of [[a, seed, 0], [c, seed + 0.5, 0], [b, seed, 1], [c, seed + 0.5, 0], [d, seed + 0.5, 1], [b, seed, 1]]) {
          positions.push(point.x, point.y, point.z);
          uvs.push(u, v);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  const material = new THREE.ShaderMaterial({uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec2 vUv; varying vec3 vWorld; ${NOISE} ${SKY}
      void main() {
        float dust = 0.55 + 0.9 * noise3(vec3(vWorld.z * 2.6, vWorld.y * 0.6 + vWorld.x * 0.3, uTime * 0.25));
        float along = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        float away = length(vWorld - cameraPosition);
        float there = smoothstep(2.0, 8.0, away) * (1.0 - smoothstep(14.0, 36.0, away));      // far ones would pile up into a glare
        gl_FragColor = vec4(uSun * dust * along * there * 0.072 * uArcade, 1.0);
      }`});
  const shafts = new THREE.Mesh(geometry, material);
  shafts.frustumCulled = false;
  return shafts;
}

export const FEET_MOST = 24;

// The basin: still water over a floor of small stones. `shared` holds the hall's light and time; `mirror` is the hall seen from below
export function buildPool(shared, mirror, random) {
  const uniforms = {...shared, uMirror: {value: mirror}, uSize: {value: new THREE.Vector2(1, 1)}, uDeep: {value: new THREE.Color()}, uFloorA: {value: new THREE.Color()},
                    uFloorB: {value: new THREE.Color()}, uName: {value: buildNameTexture(random)}, uNameAt: {value: new THREE.Vector4(0, 0, 0, 0)},
                    uFeet: {value: Array.from({length: FEET_MOST}, () => new THREE.Vector3(0, 0, 0))}, uPeriod: {value: 1e5},
                    uRings: {value: Array.from({length: 4}, () => new THREE.Vector4(0, 0, 9, 0))}, uMirrorShare: {value: 0.2}, uPath: {value: 0}};
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `${NOISE} ${SKY} ${LAMPS} ${ARCADE}
      uniform sampler2D uMirror, uName; uniform vec2 uSize; uniform vec3 uDeep, uFloorA, uFloorB; uniform vec4 uNameAt, uRings[4];
      uniform vec3 uFeet[${FEET_MOST}]; uniform float uPeriod, uMirrorShare, uPath; varying vec3 vWorld;
      float heightAt(vec2 p) {
        float h = noise3(vec3(p * 0.9, uTime * 0.45)) * 0.05 + noise3(vec3(p * 2.4 + 9.0, uTime * 0.8)) * 0.016;
        for (int k = 0; k < 4; k++) {
          float age = uRings[k].z; if (age > 2.5) continue;
          float away = length(p - uRings[k].xy) - age * 4.2;
          h += uRings[k].w * 0.05 * exp(-age * 1.8) * exp(-away * away * 6.0) * cos(away * 9.0);
        }
        return h;
      }
      // the floor of small stones: every one its own shape and shade
      vec3 stones(vec2 p, float far) {
        vec2 q = p * 4.2 + vec2(noise3(vec3(p * 0.8, 1.0)), noise3(vec3(p * 0.8, 5.0))) * 1.6;
        vec2 cell = floor(q); float best = 9.0, next = 9.0; vec2 id = cell;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 c = cell + vec2(x, y);
          float d = length(q - c - vec2(hash21(c), hash21(c + 17.0)));
          if (d < best) { next = best; best = d; id = c; } else next = min(next, d);
        }
        // long waves of colour run through the laying, as a hand would lay them
        float run = sin(length(vec2(mod(p.x + 5.0, 10.0) - 5.0, mod(p.y + 6.0, 12.0) - 6.0)) * 2.1 + noise3(vec3(p * 0.4, 0.0)) * 3.0);
        vec3 tone = mix(uFloorA, uFloorB, smoothstep(-0.25, 0.25, run)) * (0.7 + 0.6 * hash21(id + 5.0));
        vec3 piece = mix(tone * 0.42, tone, smoothstep(0.02, 0.12, next - best));
        return mix(piece, mix(uFloorA, uFloorB, 0.5) * 0.95, far);
      }
      void main() {
        vec3 toEye = cameraPosition - vWorld; float away = length(toEye); vec3 v = toEye / away;
        vec2 p = vWorld.xz;
        float e = 0.06, h = heightAt(p);
        float calm = 1.0 / (1.0 + away * 0.05);
        vec3 n = normalize(vec3(-(heightAt(p + vec2(e, 0.0)) - h) / e * calm, 1.0, -(heightAt(p + vec2(0.0, e)) - h) / e * calm));
        vec2 seen = p - v.xz / max(v.y, 0.25) * 0.45 + n.xz * 0.45;
        vec3 floorColour = stones(seen, smoothstep(9.0, 34.0, away));
        if (uNameAt.w > 0.0) {
          vec2 at = (seen - uNameAt.xy) / vec2(uNameAt.z, uNameAt.z * 0.25) + 0.5;
          if (at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0) floorColour = mix(floorColour, texture2D(uName, vec2(at.x, 1.0 - at.y)).rgb * 1.15, uNameAt.w);
        }
        float shade = 1.0;
        float z = mod(p.y, uPeriod);
        for (int k = 0; k < ${FEET_MOST}; k++) {
          if (uFeet[k].z <= 0.0) continue;
          float d = length(vec2(p.x - uFeet[k].x, z - uFeet[k].y));
          shade *= 1.0 - 0.6 * (1.0 - smoothstep(uFeet[k].z * 0.8, uFeet[k].z * 2.6, d));
        }
        vec3 bed = floorColour * (uHorizon * 0.35 + uSun * 0.45 + 0.1) + floorColour * uSun * caustic(seen * 1.25, uTime * 0.9) * 0.75 * calm;
        float sunny = 1.0;
        if (uArcade > 0.0) {                 // long arches of warm light on the floor, blue shade between them
          sunny = arcadeSun(vec3(seen.x, 0.0, seen.y), uSunDir);
          bed = mix(bed, floorColour * (vec3(0.16, 0.26, 0.5) + uSun * sunny * 1.35) + floorColour * uSun * caustic(seen * 1.25, uTime * 0.9) * sunny * calm, uArcade);
        }
        bed = mix(bed, uDeep, 0.34);
        bed += vec3(1.0, 0.5, 0.14) * lampAt(vec3(p.x, 1.6, p.y)) * uLampOn * (0.08 + floorColour * 0.9);
        vec2 screen = gl_FragCoord.xy / uSize;
        vec3 mirrored = texture2D(uMirror, screen + n.xz * 0.22 / max(1.0, away * 0.12)).rgb;
        float fresnel = uMirrorShare + (1.0 - uMirrorShare) * pow(1.0 - max(dot(n, v), 0.0), 4.0);
        vec3 colour = mix(bed, mirrored, fresnel) * mix(1.0, shade, 0.85);
        colour += uSun * pow(max(dot(reflect(-v, n), uSunDir), 0.0), 420.0) * 0.7 * shade * (1.0 - uPath);
        if (uPath > 0.0) {                  // under a low sun a path of broken sparks on the water, never a second disc
          vec3 back = reflect(-v, normalize(n + vec3(noise3(vec3(p * 1.7, uTime)) - 0.5, 0.0, noise3(vec3(p * 1.7 + 7.0, uTime)) - 0.5) * 0.16));
          float along = pow(max(dot(normalize(back.xz), normalize(uSunDir.xz)), 0.0), 500.0);
          colour += uSun * along * smoothstep(0.55, 0.8, noise3(vec3(p * vec2(2.2, 6.0), uTime * 2.6))) * 1.5 * uPath;
        }
        gl_FragColor = vec4(applyFog(colour, vWorld, cameraPosition), 1.0);
      }`,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), material);
  pool.frustumCulled = false;
  return pool;
}
