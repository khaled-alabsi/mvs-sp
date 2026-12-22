// The place of the graveyard: a sky with a giant moon, a hill of wet earth, grass, stones of many shapes, iron fences, crypts, bare
// crooked trees, a ruined chapel, braziers and low fog lit from below.
import * as THREE from "three";
import {GLSL_NOISE, dent, join, noise3, roughen, tube} from "./bones.js";
import {mix, smooth} from "./song.js";

export const MOON_DIR = new THREE.Vector3(0.1, 0.235, -1).normalize();
export const TRACK = {x: 0, z: -30, radius: 42};            // the way round the hill on which the horde runs

export function heightAt(x, z) {
  const hill = 13 * Math.exp(-((x / 40) ** 2 + ((z + 92) / 30) ** 2));
  const rise = 2.4 * smooth(-8, -55, z);
  const uneven = (noise3(x * 0.07, 3.1, z * 0.07) - 0.5) * 1.7 + (noise3(x * 0.25, 9.1, z * 0.25) - 0.5) * 0.35;
  // far ridges against the sky, so the land does not end in a straight edge
  const far = Math.max(smooth(-150, -235, z), smooth(120, 200, Math.abs(x)));
  const ridge = far * (3 + noise3(x * 0.035, 4.2, z * 0.035) * 20 + noise3(x * 0.11, 8.8, z * 0.11) * 5);
  return hill + rise + ridge + uneven * smooth(-2, -12, z) + (noise3(x * 0.3, 1.1, z * 0.3) - 0.5) * 0.16;
}

// ------------------------------------------------------------------------------------------------ sky
export function buildSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {now: {value: 0}, moon: {value: MOON_DIR}, flash: {value: 0}, beat: {value: 0}, crack: {value: 0}, glow: {value: 0}, fires: {value: 0},
               skyLow: {value: new THREE.Color().setRGB(0.035, 0.13, 0.105)}, skyHigh: {value: new THREE.Color().setRGB(0.006, 0.022, 0.038)}, halo: {value: new THREE.Color().setRGB(0.11, 0.27, 0.2)}},
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${GLSL_NOISE} uniform float now, flash, beat, crack, glow, fires; uniform vec3 moon, skyLow, skyHigh, halo; varying vec3 way;
      float craters(vec3 p, float freq) {
        vec3 q = p * freq, cell = floor(q); float result = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
          vec3 c = cell + vec3(x, y, z);
          vec3 at = c + vec3(nHash(c), nHash(c + 7.0), nHash(c + 13.0));
          float size = 0.18 + nHash(c + 3.0) * 0.42;
          float far = length(q - at) / size;
          result += (smoothstep(1.25, 1.0, far) * smoothstep(0.75, 1.0, far) * 0.55 - smoothstep(1.0, 0.5, far) * 0.3) * step(0.55, nHash(c + 19.0));
        }
        return result;
      }
      void main() {
        vec3 d = normalize(way);
        float up = clamp(d.y, 0.0, 1.0);
        vec3 colour = mix(skyLow, skyHigh, smoothstep(0.0, 0.55, up));
        float toward = max(dot(d, moon), 0.0);
        colour += halo * pow(toward, 9.0) * (0.75 + beat * 0.45 + glow) + vec3(0.2, 0.34, 0.25) * pow(toward, 60.0) * (0.55 + beat * 0.2);
        // stars
        vec3 cell = floor(d * 260.0);
        float star = step(0.9965, nHash(cell)) * smoothstep(0.5, 0.0, length(fract(d * 260.0) - 0.5));
        colour += vec3(0.6, 0.8, 0.75) * star * smoothstep(0.03, 0.25, up) * (0.5 + 0.5 * sin(now * 3.0 + nHash(cell + 2.0) * 40.0));
        // the moon
        vec3 side = normalize(cross(moon, vec3(0.0, 1.0, 0.0))), top = cross(side, moon);
        const float SIZE = 0.135;
        vec2 at = vec2(dot(d, side), dot(d, top)) / SIZE;
        float far = length(at);
        float disc = 0.0;
        if (dot(d, moon) > 0.0 && far < 1.03) {
          disc = smoothstep(1.012, 0.988, far);
          float depth = sqrt(max(1.0 - far * far, 0.0));
          vec3 p = vec3(at, depth);
          float seas = smoothstep(0.42, 0.68, nFbm(p * 1.7 + 4.0));
          float surface = 0.86 - seas * 0.36 + (nFbm(p * 6.0) - 0.5) * 0.3 + craters(p, 3.2) * 0.42 + craters(p, 8.0) * 0.26 + (nSoft(p * 38.0) - 0.5) * 0.12;
          vec3 face = mix(vec3(0.55, 0.72, 0.56), vec3(0.93, 0.94, 0.78), clamp(surface, 0.0, 1.0)) * surface * (0.62 + 0.38 * pow(depth, 0.45)) * (0.98 + beat * 0.14);
          if (crack > 0.001) {
            float line = abs(nFbm(p * 2.4 + 1.0) - 0.5) + abs(at.x + (nSoft(p * 5.0) - 0.5) * 0.5) * 0.04;
            float reach = smoothstep(0.0, 0.2, crack - far * 0.6 + 0.3);
            float open = smoothstep(0.004 + crack * 0.012, 0.0, line) * reach;
            face *= 1.0 - smoothstep(0.02 + crack * 0.05, 0.0, line) * reach * 0.65;    // the stone parts, dark, round the light
            face = mix(face, vec3(0.35, 1.7, 0.6) * (1.0 + beat * 0.5), open);
          }
          colour = mix(colour, face, disc);
        }
        colour += halo * 1.35 * exp(-max(far - 1.0, 0.0) * 3.2) * (1.0 - disc) * step(0.0, dot(d, moon)) * (0.5 + beat * 0.25 + glow + crack * 0.15);
        // torn clouds, lit where they pass the moon
        vec2 flat_ = d.xz / (up + 0.16);
        float cloud = nFbm(vec3(flat_ * 1.15 + vec2(now * 0.028, now * 0.006), now * 0.012));
        cloud = smoothstep(0.48, 0.74, cloud + nSoft(vec3(flat_ * 5.0 + now * 0.05, 0.0)) * 0.1) * smoothstep(-0.02, 0.12, up);
        vec3 lit = mix(skyLow * 0.45, halo * 1.45, pow(toward, 14.0)) + vec3(0.35, 0.55, 0.6) * flash * (0.4 + nSoft(vec3(flat_ * 3.0, 1.0)));
        colour = mix(colour, lit, cloud * (0.82 - disc * 0.42));
        colour += vec3(0.1, 0.2, 0.22) * flash * (0.35 + 0.65 * smoothstep(0.5, 0.0, up));
        // the light of fires beyond the hill, in the low sky and under the clouds
        float burn = nFbm(vec3(d.x * 5.0, d.y * 9.0 - now * 0.7, d.z * 5.0 + now * 0.2));
        float low = smoothstep(0.34, 0.0, d.y + (0.5 - burn) * 0.16);
        colour += vec3(0.6, 0.16, 0.015) * fires * low * low * (0.35 + burn) * (1.0 - disc * 0.7) + vec3(0.12, 0.035, 0.005) * fires * cloud * smoothstep(0.6, 0.1, up);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), material);
  dome.renderOrder = -10;
  dome.frustumCulled = false;

  return dome;
}

// ------------------------------------------------------------------------------------------------ ground, grass, pebbles
// `pit`: {x, z, wide, long} of the grave that is left open in the ground
export function buildGround(random, pit = null) {
  const geometry = new THREE.PlaneGeometry(440, 340, 330, 260).rotateX(-Math.PI / 2).translate(0, 0, -90);
  const spots = geometry.attributes.position;
  const data = new Float32Array(spots.count * 3);
  const colour = new THREE.Color();
  const [earth, moss] = [new THREE.Color(0x1f211a), new THREE.Color(0x26351f)];
  for (let index = 0; index < spots.count; index += 1) {
    const [x, z] = [spots.getX(index), spots.getZ(index)];
    spots.setY(index, heightAt(x, z));
    colour.copy(earth).lerp(moss, smooth(0.42, 0.62, noise3(x * 0.13, 5, z * 0.13))).toArray(data, index * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(data, 3));
  geometry.computeVertexNormals();
  const ringList = Array.from({length: 6}, () => new THREE.Vector4(0, 0, -100, 0));
  const glowUniforms = {ringList: {value: ringList}, trackGlow: {value: 0}, now: {value: 0}, beat: {value: 0}, moonTint: {value: new THREE.Color(0.8, 0.9, 0.75)}};
  const material = roughen(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.92}), {
    freq: 1.7, bump: 0.09, crack: 0.45, stain: 0x191810, much: 0.8, uniforms: glowUniforms, head: "uniform vec4 ringList[6]; uniform float trackGlow, now, beat; uniform vec3 moonTint;",
    glow: `
      ${pit ? `if (abs(vWorld.x - ${pit.x.toFixed(2)}) < ${pit.wide.toFixed(2)} && abs(vWorld.z - ${pit.z.toFixed(2)}) < ${pit.long.toFixed(2)}) discard;` : ""}
      // puddles: a rim of soft mud, then dark water that shows the sky at a flat angle and the moon as one broken path
      float pool = nFbm(vec3(vWorld.xz * 0.19, 2.0)) + (nSoft(vec3(vWorld.xz * 1.5, 5.0)) - 0.5) * 0.08;
      float mud = smoothstep(0.47, 0.56, pool);
      float wet = smoothstep(0.545, 0.615, pool);
      diffuseColor.rgb *= (1.0 - mud * 0.4) * (1.0 - wet * 0.9);
      roughnessFactor = mix(mix(roughnessFactor, 0.82, mud), 1.0, wet);
      vec3 toEye = normalize(vWorld - cameraPosition);
      vec2 slope = vec2(nSoft(vec3(vWorld.xz * 2.1, now * 0.6)) - 0.5, nSoft(vec3(vWorld.xz * 2.1 + 7.0, now * 0.6)) - 0.5) * 0.08;
      // rings that run over the water on the beat
      vec2 cell = floor(vWorld.xz * 0.5);
      vec2 from = vWorld.xz - (cell + 0.25 + 0.5 * vec2(nHash(vec3(cell, 1.0)), nHash(vec3(cell, 2.0)))) / 0.5;
      float away_ = length(from);
      slope += from / max(away_, 0.01) * sin(away_ * 24.0 - now * 12.0) * exp(-away_ * 2.4) * (0.02 + beat * 0.2);
      vec3 back = reflect(toEye, normalize(vec3(slope.x, 1.0, slope.y)));
      float fres = 0.03 + 0.97 * pow(1.0 - clamp(-toEye.y, 0.0, 1.0), 5.0);
      totalEmissiveRadiance += wet * fogColor * (0.22 + fres * 1.7) * (1.0 + slope.y * 5.0 + slope.x * 3.0);
      // the path of the moon: short flickering dashes of light in a narrow lane toward it, never one sheet
      float off = back.y - ${MOON_DIR.y.toFixed(4)};
      float lane = smoothstep(0.9945, 0.9999, dot(normalize(back.xz + vec2(1e-4)), normalize(vec2(${MOON_DIR.x.toFixed(4)}, ${MOON_DIR.z.toFixed(4)}))));
      vec2 dash = vec2(vWorld.x * 3.2 + sin(vWorld.z * 2.1 + now) * 0.7 + sin(vWorld.z * 5.3) * 0.5, vWorld.z * 7.0 - now * 1.4 + sin(vWorld.x * 1.7) * 0.9 + sin(vWorld.x * 4.1 + vWorld.z) * 0.6);
      float spark = step(0.6, fract(sin(dot(floor(dash), vec2(12.9898, 78.233)) + floor(now * 7.0 + dash.x) * 3.7) * 4375.85));
      vec2 inside_ = abs(fract(dash) - 0.5);
      float shape = smoothstep(0.5, 0.2, inside_.x) * smoothstep(0.4, 0.1, inside_.y);
      totalEmissiveRadiance += wet * moonTint * lane * exp(-off * off * 14.0) * spark * shape * 0.95;
      float trod = 1.0 - smoothstep(2.0, 5.5, abs(length(vWorld.xz - vec2(${TRACK.x.toFixed(1)}, ${TRACK.z.toFixed(1)})) - ${TRACK.radius.toFixed(1)}));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.5, 1.25, 0.9), trod * 0.6);
      for (int i = 0; i < 6; i++) {
        float away = length(vWorld.xz - ringList[i].xy) - ringList[i].z;
        float band = exp(-away * away * (away < 0.0 ? 0.12 : 1.6));
        totalEmissiveRadiance += vec3(0.08, 1.0, 0.45) * band * ringList[i].w * (0.45 + nSoft(vec3(vWorld.xz * 1.3, ringList[i].z * 0.2)) * 1.1);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.ringList = ringList;
  mesh.water = (t, beat, colour) => {
    glowUniforms.now.value = t;
    glowUniforms.beat.value = beat;
    glowUniforms.moonTint.value.copy(colour);
  };

  return mesh;
}

export function buildGrass(random, isFree) {
  const spots = [];
  const colours = [];
  for (let blade = 0; blade < 14; blade += 1) {
    const [x, z] = [(random() - 0.5) * 0.5, (random() - 0.5) * 0.5];
    const [tx, tz] = [x + (random() - 0.5) * 0.35, z + (random() - 0.5) * 0.35];
    const high = 0.14 + random() * 0.34;
    const turn = random() * Math.PI;
    const [wx, wz] = [Math.cos(turn) * 0.017, Math.sin(turn) * 0.017];
    spots.push(x - wx, 0, z - wz, x + wx, 0, z + wz, tx, high, tz);
    colours.push(0.012, 0.024, 0.014, 0.012, 0.024, 0.014, 0.13 + random() * 0.08, 0.2 + random() * 0.08, 0.09);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  for (let index = 0; index < normals.count; index += 1) normals.setXYZ(index, 0, 1, 0);
  const most = 9000;
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, side: THREE.DoubleSide}), most);
  const place = new THREE.Object3D();
  let index = 0;
  for (let tries = 0; index < most && tries < most * 4; tries += 1) {
    const x = (random() - 0.5) * 150;
    const z = 42 - random() ** 1.4 * 145;
    if (!isFree(x, z) || noise3(x * 0.16, 2, z * 0.16) < 0.42) continue;
    place.position.set(x, heightAt(x, z) - 0.02, z);
    place.rotation.y = random() * 6.3;
    place.scale.setScalar(0.6 + random() * 1.1);
    place.updateMatrix();
    mesh.setMatrixAt(index++, place.matrix);
  }
  mesh.count = index;
  mesh.receiveShadow = true;

  return mesh;
}

export function buildPebbles(random, isFree = () => true) {
  const geometry = dent(new THREE.IcosahedronGeometry(0.16, 1), 0.055, 9);
  const material = roughen(new THREE.MeshStandardMaterial({color: 0x34382e, roughness: 0.8, flatShading: true}), {freq: 9, bump: 0.02, crack: 0.3, much: 0.5});
  const mesh = new THREE.InstancedMesh(geometry, material, 2600);
  const place = new THREE.Object3D();
  for (let index = 0; index < mesh.count; index += 1) {
    const x = (random() - 0.5) * 140;
    const z = 40 - random() ** 1.5 * 140;
    place.position.set(x, heightAt(x, z) + (isFree(x, z) ? 0.02 : -3), z);
    place.rotation.set(random() * 6, random() * 6, random() * 6);
    place.scale.set(0.3 + random() ** 3 * 1.8, 0.25 + random() * 0.6, 0.3 + random() ** 3 * 1.8);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  }
  mesh.receiveShadow = true;

  return mesh;
}

// ------------------------------------------------------------------------------------------------ tombstones
function slabShape(kind, wide, high) {
  const half = wide / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  if (kind === "round") {
    shape.lineTo(half, high - half);
    shape.absarc(0, high - half, half, 0, Math.PI, false);
  } else if (kind === "gothic") {
    shape.lineTo(half, high - wide * 0.75);
    shape.quadraticCurveTo(half, high - wide * 0.2, 0, high);
    shape.quadraticCurveTo(-half, high - wide * 0.2, -half, high - wide * 0.75);
  } else if (kind === "shoulder") {
    shape.lineTo(half, high - wide * 0.45);
    shape.quadraticCurveTo(half * 0.62, high - wide * 0.45, half * 0.62, high - wide * 0.3);
    shape.absarc(0, high - wide * 0.3, half * 0.62, 0, Math.PI, false);
    shape.quadraticCurveTo(-half * 0.62, high - wide * 0.45, -half, high - wide * 0.45);
  } else {          // broken
    shape.lineTo(half, high * 0.82);
    shape.lineTo(half * 0.45, high * 0.66);
    shape.lineTo(half * 0.15, high * 0.74);
    shape.lineTo(-half * 0.25, high * 0.55);
    shape.lineTo(-half * 0.55, high * 0.95);
    shape.lineTo(-half, high * 0.88);
  }
  shape.lineTo(-half, 0);

  return shape;
}

const bevel = (depth, size, curveSegments = 10) => ({depth, bevelEnabled: true, bevelSize: size, bevelThickness: size, bevelSegments: 2, curveSegments});

// A carved slab with a raised frame and a plinth; its foot is at y 0 and its face looks to +z
export function buildSlab(kind, wide = 1, high = 1.6, thick = 0.22) {
  const body = new THREE.ExtrudeGeometry(slabShape(kind, wide, high), bevel(thick, 0.035)).translate(0, 0, -thick / 2);
  const outer = slabShape(kind, wide * 0.84, high * 0.92);
  const inner = slabShape(kind, wide * 0.7, high * 0.84);
  outer.holes.push(new THREE.Path(inner.getPoints(10).map((point) => new THREE.Vector2(point.x, point.y + high * 0.035))));
  const frame = new THREE.ExtrudeGeometry(outer, bevel(0.02, 0.008)).translate(0, 0.02, thick / 2 + 0.025);
  const plinth = new THREE.BoxGeometry(wide * 1.22, 0.24, thick * 2.1, 6, 2, 3).translate(0, 0.08, 0);
  dent(plinth, 0.025, 7);

  return join([body, frame, plinth]);
}

function buildCross(high = 2.2) {
  const arm = high * 0.3;
  const thick = 0.17;
  const bar = high * 0.07;
  const shape = new THREE.Shape([[-bar * 1.2, 0], [bar * 1.2, 0], [bar, high * 0.62], [arm, high * 0.62], [arm, high * 0.76], [bar, high * 0.76], [bar * 1.15, high],
                                 [-bar * 1.15, high], [-bar, high * 0.76], [-arm, high * 0.76], [-arm, high * 0.62], [-bar, high * 0.62]].map(([x, y]) => new THREE.Vector2(x, y)));
  const body = new THREE.ExtrudeGeometry(shape, bevel(thick, 0.035)).translate(0, 0, -thick / 2);
  const ring = new THREE.TorusGeometry(high * 0.17, high * 0.032, 6, 32).translate(0, high * 0.69, 0);
  const boss = new THREE.SphereGeometry(high * 0.045, 12, 8).scale(1, 1, 0.6).translate(0, high * 0.69, thick / 2 + 0.03);
  const plinth = new THREE.BoxGeometry(high * 0.34, 0.28, 0.5, 5, 2, 3).translate(0, 0.1, 0);
  dent(plinth, 0.025, 7);

  return join([body, ring, boss, plinth]);
}

function buildObelisk() {
  const shaft = new THREE.CylinderGeometry(0.19, 0.3, 2.4, 4, 8).rotateY(Math.PI / 4).translate(0, 1.6, 0);
  const tip = new THREE.ConeGeometry(0.19, 0.38, 4).rotateY(Math.PI / 4).translate(0, 2.99, 0);
  const base = new THREE.BoxGeometry(0.8, 0.45, 0.8, 4, 3, 4).translate(0, 0.2, 0);
  const cap = new THREE.BoxGeometry(0.56, 0.12, 0.56).translate(0, 0.47, 0);
  dent(base, 0.02, 6);

  return join([shaft, tip, base, cap]);
}

export function stoneMaterial(more = {}) {
  return roughen(new THREE.MeshStandardMaterial({color: 0x848f80, roughness: 0.86, vertexColors: true}),
                 {freq: 4.2, bump: 0.035, crack: 0.8, stain: 0x20241a, much: 0.75, moss: 0x2c4a1e, ...more});
}

export function buildTombstones(random, isFree) {
  const shapes = [buildSlab("round", 1, 1.6), buildSlab("gothic", 0.95, 1.85), buildSlab("shoulder", 1.15, 1.6), buildSlab("broken", 1, 1.5), buildCross(2.2), buildObelisk()];
  const material = stoneMaterial();
  const spotList = [];
  for (let row = 0; row < 24; row += 1) for (let column = -17; column <= 17; column += 1) {
    const x = column * 4.1 + (random() - 0.5) * 2 + (row % 2) * 1.4;
    const z = 34 - row * 5.6 + (random() - 0.5) * 2.2;
    if (random() < 0.34 || !isFree(x, z, 1.2)) continue;
    spotList.push({x, z, kind: Math.floor(random() ** 1.2 * shapes.length), size: 0.7 + random() * 0.6, turn: (random() - 0.5) * 0.45, leanX: (random() - 0.5) * 0.3, leanZ: (random() - 0.5) * 0.34,
                   shade: 0.6 + random() * 0.55, warm: random()});
  }
  const group = new THREE.Group();
  const place = new THREE.Object3D();
  const colour = new THREE.Color();
  shapes.forEach((shape, kind) => {
    const list = spotList.filter((spot) => spot.kind === kind);
    const mesh = new THREE.InstancedMesh(shape, material, list.length);
    list.forEach((spot, index) => {
      place.position.set(spot.x, heightAt(spot.x, spot.z) - 0.12, spot.z);
      place.rotation.set(spot.leanX, spot.turn, spot.leanZ);
      place.scale.setScalar(spot.size);
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
      mesh.setColorAt(index, colour.setRGB(spot.shade * (0.92 + spot.warm * 0.14), spot.shade, spot.shade * (1.02 - spot.warm * 0.14)));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  group.spotList = spotList;

  return group;
}

// The one stone that carries the artist's name, carved: the letters are cut in, darker, with a breath of green in the cut
export function buildNameStone() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 640});
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 512, 640);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineJoin = "round";
  const write = (text, y, font) => {
    pen.font = font;
    pen.filter = "blur(2px)";
    pen.fillStyle = "#fff";
    pen.fillText(text, 256, y);
  };
  write("PJ ABSI", 250, "bold 118px Georgia, 'Times New Roman', serif");
  write("\u2014 \u2020 \u2014", 355, "64px Georgia, serif");
  write("NEVER ENDS", 440, "48px Georgia, serif");
  const map = new THREE.CanvasTexture(canvas);
  const material = stoneMaterial({moss: null, crack: 0.45});
  const stone = new THREE.Mesh(buildSlab("gothic", 1.7, 2.5, 0.3), material);
  const carving = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, alphaMap: map, color: 0x020604}));
  carving.position.set(0, 1.18, 0.225);
  const light = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, alphaMap: map, color: new THREE.Color(0.25, 1.1, 0.55), blending: THREE.AdditiveBlending}));
  light.position.set(0.008, 1.172, 0.228);
  stone.castShadow = true;
  stone.receiveShadow = true;
  const group = new THREE.Group();
  group.add(stone, carving, light);
  group.light = light.material;

  return group;
}

// ------------------------------------------------------------------------------------------------ iron fence, trees
export function buildFence(random, lineList) {
  const parts = [];
  for (let post = 0; post < 7; post += 1) {
    const x = -1.2 + post * 0.4;
    const high = post % 3 === 0 ? 1.95 : 1.65;
    parts.push(new THREE.CylinderGeometry(0.028, 0.033, high, 6).translate(x, high / 2, 0));
    parts.push(new THREE.ConeGeometry(0.075, 0.24, 4).translate(x, high + 0.11, 0));
    parts.push(new THREE.SphereGeometry(0.052, 8, 6).translate(x, high - 0.03, 0));
  }
  for (const y of [0.3, 1.38]) parts.push(new THREE.BoxGeometry(2.8, 0.06, 0.045).translate(0, y, 0));
  for (let ring = 0; ring < 6; ring += 1) parts.push(new THREE.TorusGeometry(0.1, 0.016, 5, 14).translate(-1 + ring * 0.4, 1.24, 0));
  const geometry = join(parts);
  const material = roughen(new THREE.MeshStandardMaterial({color: 0x232a27, roughness: 0.5, metalness: 0.7, vertexColors: true}), {freq: 9, bump: 0.01, rust: 0x45210c, much: 0.4});
  const list = lineList.flatMap(([x1, z1, x2, z2]) => {
    const long = Math.hypot(x2 - x1, z2 - z1);
    return Array.from({length: Math.floor(long / 2.8)}, (_, number) => {
      const share = (number + 0.5) * 2.8 / long;
      return {x: mix(x1, x2, share), z: mix(z1, z2, share), turn: -Math.atan2(z2 - z1, x2 - x1)};
    });
  }).filter(() => random() > 0.1);
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  const place = new THREE.Object3D();
  list.forEach(({x, z, turn}, index) => {
    place.position.set(x, heightAt(x, z) - 0.1, z);
    place.rotation.set((random() - 0.5) * (random() < 0.12 ? 0.8 : 0.12), turn, (random() - 0.5) * 0.08, "YXZ");
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  });
  mesh.castShadow = true;
  mesh.frustumCulled = false;

  return mesh;
}

function buildTree(random) {
  const parts = [];
  const grow = (from, way, long, thick, depth) => {
    const bend = new THREE.Vector3(random() - 0.5, random() - 0.35, random() - 0.5).multiplyScalar(long * 0.55);
    const middle = from.clone().addScaledVector(way, long * 0.5).add(bend);
    const end = from.clone().addScaledVector(way, long).addScaledVector(bend, 0.35 + random() * 0.6);
    parts.push(tube([from.toArray(), middle.toArray(), end.toArray()], (share) => thick * (1 - share * 0.4) * (1 + Math.sin(share * 19 + depth) * 0.07), depth < 2 ? 10 : 5, depth < 2 ? 12 : 5));
    if (depth >= 5) return;
    const count = depth === 0 ? 3 : 2 + (random() < 0.35 ? 1 : 0);
    for (let child = 0; child < count; child += 1) {
      const out = new THREE.Vector3(random() - 0.5, random() * 0.75 - (depth > 2 ? 0.35 : 0.1), random() - 0.5).normalize();
      const next = way.clone().multiplyScalar(0.45).add(out).normalize();
      const start = child === 0 ? end : from.clone().lerp(end, 0.55 + random() * 0.45);
      grow(start, next, long * (0.6 + random() * 0.22), thick * (child === 0 ? 0.6 : 0.46), depth + 1);
    }
  };
  grow(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3((random() - 0.5) * 0.4, 1, (random() - 0.5) * 0.4).normalize(), 3.6, 0.52, 0);
  for (let root = 0; root < 6; root += 1) {
    const turn = root * 1.05 + random();
    parts.push(tube([[0, 0.7, 0], [Math.cos(turn) * 0.6, 0.12, Math.sin(turn) * 0.6], [Math.cos(turn) * 1.5, -0.12, Math.sin(turn) * 1.5]], (share) => 0.22 * (1 - share * 0.85), 6, 8));
  }

  return join(parts);
}

export function buildTrees(random, spotList) {       // `spotList`: [x, z, size]
  const material = roughen(new THREE.MeshStandardMaterial({color: 0x2b2a22, roughness: 0.9, vertexColors: true}), {freq: 5, bump: 0.05, crack: 0.7, stain: 0x131008, moss: 0x243a1a, much: 0.6});
  const shapes = [buildTree(random), buildTree(random), buildTree(random)];
  const group = new THREE.Group();
  const place = new THREE.Object3D();
  shapes.forEach((shape, kind) => {
    const list = spotList.filter((_, number) => number % shapes.length === kind);
    const mesh = new THREE.InstancedMesh(shape, material, list.length);
    list.forEach(([x, z, size], index) => {
      place.position.set(x, heightAt(x, z), z);
      place.rotation.set(0, random() * 6.3, (random() - 0.5) * 0.14);
      place.scale.setScalar(size);
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
    });
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  });

  return group;
}

// ------------------------------------------------------------------------------------------------ crypts and chapel
const block = (x, y, z, wide, high, deep) => new THREE.BoxGeometry(wide, high, deep, Math.ceil(wide * 1.5), Math.ceil(high * 1.5), Math.ceil(deep * 1.5)).translate(x, y, z);

// Stone laid in courses
function masonry(more = {}) {
  return stoneMaterial({freq: 1.4, bump: 0.11, crack: 0.65, moss: 0x243a1c, body: `
    float course = floor(vObj.y * 1.9);
    float along = (abs(vObjNormal.x) > 0.5 ? vObj.z : vObj.x) * 0.95 + course * 0.47;
    float joint = max(1.0 - smoothstep(0.02, 0.09, fract(vObj.y * 1.9)), 1.0 - smoothstep(0.02, 0.07, fract(along)));
    diffuseColor.rgb *= (0.7 + nHash(vec3(floor(along), course, 3.0)) * 0.6) * (1.0 - joint * 0.6);`, ...more});
}

function buildCrypt(material, door) {
  const group = new THREE.Group();
  const parts = [block(0, 0.2, 0, 5.4, 0.4, 6), block(0, 0.55, -0.1, 4.8, 0.35, 5.4), block(0, 2.2, -0.6, 4, 3, 3.8), block(0, 3.95, -0.1, 4.9, 0.45, 5.2)];
  for (const x of [-1.85, -0.95, 0.95, 1.85]) {
    parts.push(new THREE.CylinderGeometry(0.2, 0.24, 2.75, 12, 6).translate(x, 2.2, 2.1), block(x, 0.82, 2.1, 0.6, 0.22, 0.6), block(x, 3.62, 2.1, 0.6, 0.22, 0.6));
  }
  const gable = new THREE.Shape([[-2.55, 0], [2.55, 0], [0, 1.35]].map(([x, y]) => new THREE.Vector2(x, y)));
  parts.push(new THREE.ExtrudeGeometry(gable, bevel(4.9, 0.08)).translate(0, 4.17, -2.55));
  parts.push(block(0, 5.95, 2.1, 0.16, 1.1, 0.16), block(0, 6.15, 2.1, 0.66, 0.15, 0.16));
  const stone = new THREE.Mesh(join(parts), material);
  const arch = new THREE.Shape();
  arch.moveTo(-0.62, 0);
  arch.lineTo(0.62, 0);
  arch.lineTo(0.62, 1.6);
  arch.quadraticCurveTo(0.62, 2.15, 0, 2.45);
  arch.quadraticCurveTo(-0.62, 2.15, -0.62, 1.6);
  const mouth = new THREE.Mesh(new THREE.ShapeGeometry(arch, 10), door);
  mouth.position.set(0, 0.72, 1.32);
  const bars = new THREE.Mesh(join(Array.from({length: 6}, (_, number) => new THREE.CylinderGeometry(0.035, 0.035, 2.3, 6).translate(-0.55 + number * 0.22, 1.85, 1.4))),
                              new THREE.MeshStandardMaterial({color: 0x0c100e, metalness: 0.7, roughness: 0.5}));
  stone.castShadow = true;
  stone.receiveShadow = true;
  group.add(stone, mouth, bars);

  return group;
}

export function buildCrypts(spotList) {            // [x, z, turn]
  const material = masonry();
  const door = new THREE.ShaderMaterial({uniforms: {now: {value: 0}, beat: {value: 0}}, side: THREE.DoubleSide,
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${GLSL_NOISE} uniform float now, beat; varying vec3 at;
      void main() {
        float fire = nFbm(vec3(at.x * 2.4, at.y * 1.7 - now * 1.6, now * 0.6));
        float low = smoothstep(2.3, 0.0, at.y);
        gl_FragColor = vec4(vec3(1.0, 0.3, 0.03) * pow(low * (0.4 + fire), 2.4) * (0.7 + beat * 0.8) + vec3(0.012, 0.004, 0.0), 1.0);
      }`});
  const group = new THREE.Group();
  for (const [x, z, turn] of spotList) {
    const crypt = buildCrypt(material, door);
    crypt.position.set(x, heightAt(x, z) - 0.2, z);
    crypt.rotation.y = turn;
    group.add(crypt);
  }
  group.show = (t, beat) => { door.uniforms.now.value = t; door.uniforms.beat.value = beat; };

  return group;
}

const archPath = (path, x, foot, wide, high) => {
  path.moveTo(x - wide / 2, foot);
  path.lineTo(x + wide / 2, foot);
  path.lineTo(x + wide / 2, foot + high - wide * 0.8);
  path.quadraticCurveTo(x + wide / 2, foot + high - wide * 0.25, x, foot + high);
  path.quadraticCurveTo(x - wide / 2, foot + high - wide * 0.25, x - wide / 2, foot + high - wide * 0.8);
  path.lineTo(x - wide / 2, foot);
  return path;
};

// A wall with a jagged broken top and pointed window holes
function wall(topList, windowList, thick = 1) {
  const shape = new THREE.Shape(topList.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x, foot, wide, high] of windowList) shape.holes.push(archPath(new THREE.Path(), x, foot, wide, high));

  return new THREE.ExtrudeGeometry(shape, bevel(thick, 0.12, 8)).translate(0, 0, -thick / 2);
}

export function buildChapel(x, z) {
  const material = masonry();
  const group = new THREE.Group();
  const parts = [];
  // the front with the great window, the side walls and the broken back
  const front = [[-7, 0], [7, 0], [7, 9.5], [5.8, 10.6], [5, 10], [2.2, 13.6], [1.2, 13], [0, 15], [-1.6, 13.4], [-2.4, 13.9], [-5.4, 10.2], [-7, 10.4]];
  const frontWall = wall(front, [[0, 4.2, 3.6, 7], [-4.6, 2.2, 1.5, 4.6], [4.6, 2.2, 1.5, 4.6], [0, 0, 2.6, 3.7]]);
  parts.push(frontWall.translate(0, 0, 8));
  for (const side of [-1, 1]) {
    const flank = wall([[-8, 0], [8, 0], [8, 9.6], [5.6, 9.2], [4.8, 7.4], [2.6, 8.8], [0.4, 6.2], [-2.2, 8.6], [-3.4, 9.5], [-8, 9.3]].map(([a, y]) => [a * side, y]),
                       [[-5.2, 2.4, 1.6, 4.6], [-1.2, 2.4, 1.6, 4.6], [2.8, 2, 1.6, 3.6], [6, 2.4, 1.4, 4.4]].map(([a, ...rest]) => [a * side, ...rest]), 0.9);
    parts.push(flank.rotateY(Math.PI / 2).translate(side * 6.6, 0, 0));
    for (const at of [7.6, 3, -1.6, -6.4]) {
      const buttress = new THREE.Shape([[0, 0], [2.1, 0], [2.1, 2.6], [1.2, 3.6], [1.2, 6], [0, 7.6]].map(([a, y]) => new THREE.Vector2(a, y)));
      const solid = new THREE.ExtrudeGeometry(buttress, bevel(0.8, 0.08)).translate(0, 0, -0.4);
      parts.push((side < 0 ? solid.rotateY(Math.PI) : solid).translate(side * 7, 0, at));
    }
  }
  parts.push(wall([[-7, 0], [7, 0], [7, 6], [4, 8.4], [2, 5.2], [-1, 9.6], [-3, 7.4], [-7, 8]], [[0, 2.4, 2.6, 5]]).translate(0, 0, -8));
  // the tower, its bell openings and what is left of the spire
  for (const [turn, dx, dz] of [[0, 0, 2.7], [Math.PI, 0, -2.7], [Math.PI / 2, 2.7, 0], [-Math.PI / 2, -2.7, 0]]) {
    const face = wall([[-3, 0], [3, 0], [3, 22], [2.2, 23.4], [1.2, 22.4], [0, 25], [-1.4, 22.6], [-3, 23]], [[0, 16.5, 2.2, 4.4], [0, 9, 1.1, 3]], 0.7);
    parts.push(face.rotateY(turn).translate(-9 + dx, 0, 5 + dz));
  }
  for (const [y, size] of [[0.3, 7.4], [8, 6.8], [15.4, 6.8]]) parts.push(block(-9, y, 5, size, 0.6, size));
  for (const [dx, dz, high] of [[-2.8, -2.8, 6], [2.8, -2.8, 4.2], [-2.8, 2.8, 3.4], [2.8, 2.8, 5]]) parts.push(new THREE.ConeGeometry(0.55, high, 4).rotateY(Math.PI / 4).translate(-9 + dx, 22 + high / 2, 5 + dz));
  for (let rib = 0; rib < 4; rib += 1) {
    const turn = rib * Math.PI / 2 + Math.PI / 4;
    const reach = rib === 1 ? 0.55 : 1;
    parts.push(tube([[-9 + Math.cos(turn) * 2.6, 23, 5 + Math.sin(turn) * 2.6], [-9 + Math.cos(turn) * 2.6 * (1 - 0.6 * reach), 23 + 6 * reach, 5 + Math.sin(turn) * 2.6 * (1 - 0.6 * reach)],
                     [-9 + Math.cos(turn) * 2.6 * (1 - reach), 23 + 10 * reach, 5 + Math.sin(turn) * 2.6 * (1 - reach)]], (share) => 0.26 * (1 - share * 0.6), 5, 10));
  }
  // the tracery of the great window, roof beams that still hang, and fallen blocks
  for (const at of [-0.6, 0.6]) parts.push(block(at, 7.2, 8, 0.2, 5.6, 0.3));
  parts.push(new THREE.TorusGeometry(1.15, 0.13, 6, 30).translate(0, 9.3, 8), block(0, 6.7, 8, 3.6, 0.18, 0.3));
  for (const [at, broken] of [[5, 1], [1, 0.62], [-3.5, 0.45]]) {
    parts.push(tube([[-6.4, 9, at], [mix(-6.4, 0, broken), mix(9, 13.6, broken), at]], () => 0.24, 6, 4));
    parts.push(tube([[6.4, 9, at], [mix(6.4, 0, broken * 0.8), mix(9, 13.6, broken * 0.8), at]], () => 0.24, 6, 4));
  }
  for (let number = 0; number < 24; number += 1) {
    const rock = block(0, 0, 0, 0.7 + noise3(number, 1, 2) * 1.6, 0.5 + noise3(number, 3, 1) * 0.9, 0.8);
    parts.push(rock.rotateZ((noise3(number, 5, 5) - 0.5) * 2).rotateY(number).translate((noise3(number, 7, 1) - 0.5) * 24, 0.3, 9 + noise3(number, 2, 9) * 4 - (number % 3) * 2));
  }
  const stone = new THREE.Mesh(join(parts), material);
  stone.castShadow = true;
  stone.receiveShadow = true;
  group.add(stone);
  group.position.set(x, heightAt(x, z) - 0.8, z);
  group.scale.setScalar(1.05);
  // Coloured glass still stands in six windows, and each fills with light as high as its own frequency is loud
  const paneList = [[-9, 9, 7.62, 1.1, 3], [-4.6, 2.2, 7.7, 1.5, 4.6], [-9, 16.5, 7.62, 2.2, 4.4], [0, 4.2, 7.7, 3.6, 7], [4.6, 2.2, 7.7, 1.5, 4.6], [0, 0, 7.7, 2.6, 3.7]];
  const tone = new THREE.Color(0.2, 1, 0.5);
  const levels = paneList.map(([px, foot, pz, wide, high]) => {
    const level = {value: 0};
    const pane = new THREE.Mesh(new THREE.ShapeGeometry(archPath(new THREE.Shape(), 0, 0, wide, high), 10), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {level, tone: {value: tone}},     // seen from outside only
      vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `${GLSL_NOISE} uniform float level; uniform vec3 tone; varying vec3 at;
        void main() {
          vec2 glass = vec2(at.x * 2.6 + at.y * 1.3, at.y * 2.6 - at.x * 1.3);
          float lead = smoothstep(0.02, 0.09, min(fract(glass.x), fract(glass.y)));
          float one = nHash(vec3(floor(glass), 2.0));
          float lit = step(at.y / ${high.toFixed(2)}, level);
          gl_FragColor = vec4(tone * lead * (0.45 + one * 0.9) * (lit * 0.95 + 0.03), 1.0);
        }`,
    }));
    pane.position.set(px, foot, pz);
    group.add(pane);
    return level;
  });
  group.show = (readLevel, colour) => {
    tone.copy(colour);
    levels.forEach((level, number) => { level.value = readLevel(number); });
  };

  return group;
}

// ------------------------------------------------------------------------------------------------ fire
// Flames as turned cards: `spotList` of {x, y, z, size}. `show(t, power)`
export function buildFlames(spotList, random) {
  const each = 4;
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.copy(new THREE.PlaneGeometry(1, 1.9).translate(0, 0.72, 0));
  const spots = new Float32Array(spotList.length * each * 3);
  const looks = new Float32Array(spotList.length * each * 2);
  spotList.forEach((spot, number) => {
    for (let card = 0; card < each; card += 1) {
      const index = number * each + card;
      spots.set([spot.x + (random() - 0.5) * spot.size * 0.34, spot.y - card * 0.02, spot.z + (random() - 0.5) * spot.size * 0.34], index * 3);
      looks.set([spot.size * (0.65 + random() * 0.5), random() * 20], index * 2);
    }
  });
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spots, 3));
  geometry.setAttribute("aLook", new THREE.InstancedBufferAttribute(looks, 2));
  geometry.instanceCount = spotList.length * each;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {now: {value: 0}, power: {value: 1}},
    vertexShader: `attribute vec3 aSpot; attribute vec2 aLook; uniform float power; varying vec2 at; varying float seed;
      void main() {
        at = uv; seed = aLook.y;
        vec4 seen = viewMatrix * vec4(aSpot, 1.0);
        seen.xy += position.xy * aLook.x * vec2(1.0, power) * mix(0.3, 1.0, smoothstep(5.0, 18.0, -seen.z));    // a fire close to the lens stays small
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${GLSL_NOISE} uniform float now; varying vec2 at; varying float seed;
      void main() {
        float rise = now * 3.2 + seed;
        float wild = nFbm(vec3(at.x * 4.0, at.y * 3.4 - rise, seed)) - 0.5;
        float x = (at.x - 0.5) * 2.0 + wild * 1.1 * at.y;
        float tongue = 1.0 - abs(x) / max(0.02, (1.0 - at.y) * 0.9 + 0.05) ;
        float body = smoothstep(0.0, 0.55, tongue + wild * 0.9) * smoothstep(0.0, 0.14, at.y) * smoothstep(1.0, 0.55, at.y - wild * 0.6);
        vec3 colour = mix(vec3(0.75, 0.05, 0.0), vec3(1.0, 0.45, 0.02), smoothstep(0.2, 0.7, body));
        colour = mix(colour, vec3(1.5, 1.1, 0.4), smoothstep(0.72, 1.0, body) * smoothstep(0.5, 0.1, at.y));
        gl_FragColor = vec4(colour * body * 0.9, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.show = (t, power = 1) => { material.uniforms.now.value = t; material.uniforms.power.value = power; };
  // the flame `number` of the list goes to another place
  const offsets = spots.slice();
  spotList.forEach((spot, number) => {
    for (let card = 0; card < each; card += 1) {
      const index = (number * each + card) * 3;
      offsets[index] -= spot.x;
      offsets[index + 1] -= spot.y;
      offsets[index + 2] -= spot.z;
    }
  });
  mesh.put = (number, x, y, z) => {
    for (let card = 0; card < each; card += 1) {
      const index = number * each + card;
      geometry.attributes.aSpot.setXYZ(index, x + offsets[index * 3], y + offsets[index * 3 + 1], z + offsets[index * 3 + 2]);
    }
    geometry.attributes.aSpot.needsUpdate = true;
  };
  // the flame `number` of the list goes to another height
  mesh.raise = (number, y) => {
    for (let card = 0; card < each; card += 1) geometry.attributes.aSpot.setY(number * each + card, y - card * 0.02);
    geometry.attributes.aSpot.needsUpdate = true;
  };

  return mesh;
}

export function buildBraziers(spotList, random) {       // [x, z]
  const bowl = new THREE.LatheGeometry([[0.02, 0], [0.45, 0.02], [0.14, 0.14], [0.09, 1.15], [0.2, 1.28], [0.52, 1.55], [0.62, 1.82], [0.55, 1.8], [0.4, 1.62], [0, 1.6]].map(([a, b]) => new THREE.Vector2(a, b)), 18);
  const material = roughen(new THREE.MeshStandardMaterial({color: 0x2a2620, roughness: 0.45, metalness: 0.75}), {freq: 8, bump: 0.015, rust: 0x4a200a});
  const mesh = new THREE.InstancedMesh(bowl, material, spotList.length);
  const place = new THREE.Object3D();
  spotList.forEach(([x, z], index) => {
    place.position.set(x, heightAt(x, z), z);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  });
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const flames = buildFlames(spotList.map(([x, z]) => ({x, y: heightAt(x, z) + 1.6, z, size: 1.15})), random);
  const group = new THREE.Group();
  group.add(mesh, flames);
  group.show = flames.show;

  return group;
}

// ------------------------------------------------------------------------------------------------ fog
// `spot(index)` gives where a cloud of it lies, `size` how large they are from the smallest to the largest
export function buildFog(random, {count = 420, size = [3.5, 10], spot = null} = {}) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.copy(new THREE.PlaneGeometry(2, 2));
  const spots = new Float32Array(count * 3);
  const looks = new Float32Array(count * 2);
  for (let index = 0; index < count; index += 1) {
    const x = (random() - 0.5) * 170;
    const z = 30 - random() * 140;
    spots.set(spot ? spot(index) : [x, heightAt(x, z) + 0.2 + random() * 0.7, z], index * 3);
    looks.set([mix(size[0], size[1], random()), random() * 40], index * 2);
  }
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spots, 3));
  geometry.setAttribute("aLook", new THREE.InstancedBufferAttribute(looks, 2));
  geometry.instanceCount = count;
  const ringList = Array.from({length: 6}, () => new THREE.Vector4(0, 0, -100, 0));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {now: {value: 0}, beat: {value: 0}, thick: {value: 1}, ringList: {value: ringList}, colHigh: {value: new THREE.Color(0.045, 0.12, 0.1)}, colLow: {value: new THREE.Color(0.1, 0.42, 0.22)}},
    vertexShader: `attribute vec3 aSpot; attribute vec2 aLook; uniform float now, beat; uniform vec4 ringList[6]; varying vec2 at; varying float seed, high, far_, ring;
      void main() {
        at = position.xy; seed = aLook.y;
        vec3 spot = aSpot + vec3(sin(now * 0.11 + seed) * 5.0 + sin(now * 0.31 + seed * 2.0) * 1.4, 0.0, cos(now * 0.09 + seed) * 2.0);
        ring = 0.0;
        for (int i = 0; i < 6; i++) { float away = length(spot.xz - ringList[i].xy) - ringList[i].z; ring += exp(-away * away * 0.06) * ringList[i].w; }
        vec4 seen = viewMatrix * vec4(spot, 1.0);
        seen.xy += position.xy * aLook.x * vec2(1.0, 0.34);
        far_ = -seen.z;
        vec3 world = spot + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * position.y * aLook.x * 0.34;
        high = world.y - aSpot.y;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${GLSL_NOISE} uniform float now, beat, thick; uniform vec3 colLow, colHigh; varying vec2 at; varying float seed, high, far_, ring;
      void main() {
        float cloud = nFbm(vec3(at.x * 2.2 + now * 0.1, at.y * 1.3 - now * 0.06, seed));
        float body = smoothstep(1.0, 0.1, length(at)) * smoothstep(0.3, 0.72, cloud);
        float low = smoothstep(1.6, -1.2, high);
        vec3 colour = mix(colHigh, colLow, low * (0.6 + beat * 0.55)) + colLow * 2.6 * ring * (0.3 + cloud);
        float near = smoothstep(3.0, 14.0, far_) * (1.0 - smoothstep(110.0, 180.0, far_) * 0.6);
        gl_FragColor = vec4(colour, clamp(body * (0.3 + ring * 0.25) * near * thick, 0.0, 0.8));
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.ringList = ringList;
  mesh.colours = [material.uniforms.colLow.value, material.uniforms.colHigh.value];
  mesh.show = (t, beat, thick = 1) => { material.uniforms.now.value = t; material.uniforms.beat.value = beat; material.uniforms.thick.value = thick; };

  return mesh;
}
