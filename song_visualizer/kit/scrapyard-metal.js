// The scrapyard's one metal: paint in four colours flaking over primer and rust, pits, scratches, oil that runs, rubber, brass, cracked
// glass and weld beads, all worked out from the place on the part, and a polish that turns it to chrome with every dent and seam still in it.
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

export const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };

export const PAINT = {yellow: 0xc8921c, red: 0xa62a1a, teal: 0x1d6f70, cream: 0xbfae86, blue: 0x2a4a86, green: 0x4c6b2a, orange: 0xc4561a, iron: 0x54504c, dark: 0x2a2826, brass: 0xc09040, rubber: 0x161514, glass: 0x1c3034};
// what a surface is made of
export const KIND = {paint: 0, iron: 1, rubber: 2, brass: 3, glass: 4, weld: 5, fur: 6};

const colour = new THREE.Color();

// Gives a shape its paint, its kind and a number of its own, and sets it in place
export function part(geometry, paint, {kind = KIND.paint, at = [0, 0, 0], turn = [0, 0, 0], size = 1, seed = 0} = {}) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry;
  const count = shape.attributes.position.count;
  if (!shape.attributes.normal) shape.computeVertexNormals();
  colour.set(paint);
  const tone = new Float32Array(count * 3), made = new Float32Array(count), own = new Float32Array(count);
  for (let index = 0; index < count; index += 1) { tone.set([colour.r, colour.g, colour.b], index * 3); made[index] = kind; own[index] = seed; }
  for (const name of Object.keys(shape.attributes)) if (name !== "position" && name !== "normal") shape.deleteAttribute(name);
  shape.setAttribute("color", new THREE.BufferAttribute(tone, 3));
  shape.setAttribute("kind", new THREE.BufferAttribute(made, 1));
  shape.setAttribute("seed", new THREE.BufferAttribute(own, 1));
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3().setScalar(size));
  shape.applyMatrix4(matrix);
  return shape;
}

// One shape out of many, so that a whole piece is drawn at once
export const join = (list) => mergeGeometries([list].flat(Infinity), false);

const NOISE3 = `
  float chance3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float soft3(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(chance3(i), chance3(i + vec3(1, 0, 0)), f.x), mix(chance3(i + vec3(0, 1, 0)), chance3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(chance3(i + vec3(0, 0, 1)), chance3(i + vec3(1, 0, 1)), f.x), mix(chance3(i + vec3(0, 1, 1)), chance3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float cloud3(vec3 p) { return soft3(p) * 0.55 + soft3(p * 2.17 + 3.1) * 0.29 + soft3(p * 4.6 + 7.7) * 0.16; }`;

// `shared`: {polish, wet, time, heat} uniforms of the whole scene. `own`: how much of the polish reaches these surfaces
export function buildMetalMaterial(shared, {own = 1, tone = 1} = {}) {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.6, metalness: 0.3});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {polish: shared.polish, wet: shared.wet, time: shared.time, heat: shared.heat, centre: shared.centre, share: {value: own}, tone: {value: tone}});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
      attribute float kind, seed; varying vec3 vSpot, vPlace; varying float vKind, vSeed;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vSpot = position; vKind = kind; vSeed = seed;
        #ifdef USE_INSTANCING
          vPlace = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform float polish, wet, time, heat, share, tone; uniform vec3 centre; varying vec3 vSpot, vPlace; varying float vKind, vSeed; ${NOISE3}
      float chromeAt, roughAt, metalAt, highAt, glowAt, hotAt;
      vec3 tilt(vec3 spot, vec3 side, float high) {
        vec3 dx = dFdx(spot), dy = dFdy(spot), r1 = cross(dy, side), r2 = cross(side, dx);
        float det = dot(dx, r1);
        vec3 bent = abs(det) * side - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
        float long_ = length(bent);
        return long_ > 1e-7 ? bent / long_ : side;
      }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        {
          vec3 p = vSpot + vSeed * 17.31;
          float fine = clamp(1.6 - length(fwidth(vSpot)) * 9.0, 0.0, 1.0);        // the smallest marks leave as the part goes far
          float big = cloud3(p * 0.62), mid = cloud3(p * 2.4), pit = mix(0.5, soft3(p * 13.0), fine), grain = mix(0.5, soft3(p * 34.0), fine);
          float dent = soft3(p * 0.9 + 11.0);
          float scratch = smoothstep(0.83, 0.93, soft3(vec3(dot(p, vec3(1.3, 0.8, 0.2)), dot(p, vec3(-9.0, 14.0, 3.0)), p.z * 1.4))) * smoothstep(0.42, 0.66, soft3(p * 1.1 + 5.0)) * fine;
          float run = soft3(vec3(p.x * 5.0, p.y * 0.42, p.z * 5.0));
          float oil = smoothstep(0.66, 0.8, run * 0.65 + big * 0.45);
          vec3 base = diffuseColor.rgb;
          vec3 rust = mix(vec3(0.075, 0.028, 0.012), vec3(0.3, 0.095, 0.022), smoothstep(0.3, 0.72, mid));
          rust = mix(rust, vec3(0.5, 0.22, 0.05), smoothstep(0.62, 0.85, grain) * 0.7) * (0.65 + pit * 0.75);
          vec3 result = base; roughAt = 0.5; metalAt = 0.2; highAt = dent * 0.09; glowAt = 0.0;
          if (vKind > 5.5) {                                                       // fur: its own colour, streaked with hairs, no shine
            float hair = soft3(vec3(p.x * 26.0, p.y * 26.0, p.z * 7.0));
            result = base * (0.62 + 0.75 * hair) * (0.82 + 0.36 * mid);
            roughAt = 0.95; metalAt = 0.0; highAt = hair * 0.035;
            oil = 0.0;
          } else if (vKind < 0.5) {
            float held = big * 0.68 + mid * 0.32 + (grain - 0.5) * 0.09;
            float paint = smoothstep(0.43, 0.455, held), primer = smoothstep(0.39, 0.415, held) - paint;
            float chip = smoothstep(0.7, 0.73, soft3(p * 6.5) * 0.7 + pit * 0.3) * fine;
            paint *= 1.0 - chip;
            primer = max(primer, chip * 0.6);
            // an older coat of another colour shows where the top one has gone
            float which = fract(vSeed * 7.13);
            vec3 older = which < 0.25 ? vec3(0.02, 0.17, 0.18) : which < 0.5 ? vec3(0.55, 0.45, 0.24) : which < 0.75 ? vec3(0.36, 0.05, 0.03) : vec3(0.07, 0.11, 0.3);
            vec3 faded = base * (0.72 + 0.5 * mid) * (0.9 + 0.2 * grain);
            result = mix(rust, older, clamp(primer, 0.0, 1.0));
            result = mix(result, faded, paint);
            result = mix(result, rust, smoothstep(0.56, 0.7, soft3(vec3(p.x * 6.5, p.y * 0.55, p.z * 6.5)) * 0.7 + (1.0 - held) * 0.4) * 0.6);   // rust tears down the paint
            result = mix(result, vec3(0.42, 0.4, 0.38), scratch * 0.75);
            roughAt = mix(0.86 - scratch * 0.5, 0.4, paint);
            metalAt = mix(0.22, 0.12, paint) + scratch * 0.7;
            highAt += paint * 0.028 + primer * 0.012 + (1.0 - paint) * pit * 0.02 - scratch * 0.008;
          } else if (vKind < 1.5 || vKind > 4.5) {
            vec3 steel = base * (1.25 + 0.8 * mid);
            float bare = smoothstep(0.36, 0.52, big + (grain - 0.5) * 0.25);
            result = mix(rust, steel, bare * 0.85);
            result = mix(result, vec3(0.5, 0.48, 0.45), scratch);
            roughAt = mix(0.82, 0.36, bare); metalAt = mix(0.3, 0.9, bare);
            highAt += (1.0 - bare) * pit * 0.028;
            if (vKind > 4.5) {                                                     // a bead of weld, its scales and its heat colours
              float scale_ = abs(sin(dot(vSpot, vec3(11.0, 13.0, 9.0))));
              highAt += scale_ * 0.05;
              result = mix(steel, vec3(0.1, 0.09, 0.2), smoothstep(0.35, 0.7, mid)) * (0.8 + scale_ * 0.5);
              result = mix(result, vec3(0.36, 0.2, 0.05), smoothstep(0.55, 0.8, big) * 0.6);
              roughAt = 0.36; metalAt = 0.85;
              glowAt = heat;
            }
          } else if (vKind < 2.5) {
            result = vec3(0.012, 0.011, 0.01) * (0.6 + mid) + vec3(0.09, 0.065, 0.045) * smoothstep(0.55, 0.8, big) * pit;
            roughAt = 0.78; metalAt = 0.0; highAt = pit * 0.022 + grain * 0.008;
          } else if (vKind < 3.5) {
            result = mix(base, vec3(0.04, 0.16, 0.11), smoothstep(0.55, 0.75, big + pit * 0.12)) * (0.7 + 0.6 * mid);
            result = mix(result, vec3(0.8, 0.6, 0.25), scratch * 0.6);
            roughAt = mix(0.3, 0.7, smoothstep(0.55, 0.75, big)); metalAt = 0.95;
          } else {
            float crack = 1.0 - smoothstep(0.012, 0.03 + length(fwidth(vSpot)), abs(soft3(p * 2.1) - 0.5) + 0.02 * soft3(p * 9.0));
            result = base + vec3(0.55, 0.65, 0.7) * crack * smoothstep(0.5, 0.75, big);
            roughAt = 0.07 + crack * 0.4; metalAt = 0.75; highAt = 0.0;
          }
          float slick = oil * (vKind > 3.5 ? 0.0 : 1.0);
          result = mix(result, vec3(0.018, 0.012, 0.006), slick * 0.82);
          roughAt = mix(roughAt, 0.12, slick);

          // the polish: it starts at the engine and runs out over the machine; dents, seams and a little oil stay to be seen
          float way = length((vPlace - centre) * vec3(0.066, 0.075, 0.062)) + (soft3((vPlace - centre) * 0.45) - 0.5) * 0.22;
          float front = polish * 1.45 * share - 0.12;
          chromeAt = vKind > 1.5 && vKind < 2.5 || vKind > 3.5 && vKind < 4.5 || vKind > 5.5 ? 0.0 :smoothstep(way - 0.03, way + 0.03, front);
          hotAt = exp(-pow((way - front) * 55.0, 2.0)) * step(0.02, polish) * step(polish, 0.995) * step(0.5, share);
          if (vKind > 1.5 && vKind < 2.5 || vKind > 3.5 && vKind < 4.5 || vKind > 5.5) hotAt = 0.0;
          if (chromeAt > 0.0) {
            vec3 mirror = vKind > 2.5 && vKind < 3.5 ? vec3(0.8, 0.56, 0.22) : vec3(0.52, 0.56, 0.64);
            mirror = mix(mirror, mirror * (0.55 + base * 1.1), 0.22);
            mirror *= 1.0 - smoothstep(0.55, 0.8, mid) * 0.22 - slick * 0.55 - scratch * 0.15;
            result = mix(result, mirror, chromeAt);
            roughAt = mix(roughAt, 0.23 + smoothstep(0.5, 0.8, big) * 0.18 + pit * 0.05 + slick * 0.1, chromeAt);
            metalAt = mix(metalAt, 1.0, chromeAt);
            highAt = mix(highAt, dent * 0.13 - scratch * 0.006 + (vKind > 4.5 ? abs(sin(dot(vSpot, vec3(11.0, 13.0, 9.0)))) * 0.05 : 0.0), chromeAt);
          }
          // rain lies on it
          if (wet > 0.0) {
            float drop = smoothstep(0.72, 0.8, soft3(vec3(p.x * 9.0, p.y * 9.0 + time * 0.4, p.z * 9.0))) * fine;
            float stream = smoothstep(0.7, 0.85, soft3(vec3(p.x * 7.0, p.y * 0.8 + time * 1.7, p.z * 7.0)));
            roughAt = mix(roughAt, 0.2, wet * (0.3 + 0.5 * max(drop, stream)));
            highAt += wet * (drop * 0.008 + stream * 0.005);
            result *= 1.0 - wet * 0.18 * (1.0 - chromeAt);
          }
          diffuseColor.rgb = result * tone;
          if (tone < 0.9) { roughAt = max(roughAt, 0.42); metalAt *= 0.7; }
        }`)
      // no glint burns out: above a knee the light is pressed together, so the shape under it stays
      .replace("#include <opaque_fragment>", `float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        if (peak > 0.75) outgoingLight *= (0.75 + (peak - 0.75) / (1.0 + (peak - 0.75) * 1.5)) / peak;
        #include <opaque_fragment>`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughAt, 0.05, 1.0);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = clamp(metalAt, 0.0, 1.0);")
      .replace("#include <normal_fragment_maps>", "normal = tilt(-vViewPosition, normal, highAt);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.36, 0.06) * glowAt * 2.2 + vec3(0.3, 0.55, 1.0) * hotAt * 0.55;`);
  };
  material.customProgramCacheKey = () => "scrapyard metal";

  return material;
}

// The skies the chrome mirrors, one for each place: a graded dome with lamps, bright strips and the black shapes of the yard
export function buildSkies(renderer) {
  const maker = new THREE.PMREMGenerator(renderer);
  const make = ({top, middle, low, ground, lamps}) => {
    const room = new THREE.Scene();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: {top: {value: new THREE.Color(top)}, middle: {value: new THREE.Color(middle)}, low: {value: new THREE.Color(low)}, ground: {value: new THREE.Color(ground)}},
      vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 top, middle, low, ground; varying vec3 way; ${NOISE3}
        void main() {
          vec3 w = normalize(way);
          vec3 c = mix(low, middle, smoothstep(0.0, 0.28, w.y));
          c = mix(c, top, smoothstep(0.25, 0.8, w.y));
          c *= 0.8 + 0.5 * cloud3(w * 4.0);
          float skyline = 0.07 + 0.13 * soft3(vec3(atan(w.x, w.z) * 7.0, 0.0, 0.0)) + 0.05 * soft3(vec3(atan(w.x, w.z) * 23.0, 2.0, 0.0));
          c = mix(c, ground * (0.5 + cloud3(w * 9.0)), smoothstep(skyline + 0.01, skyline - 0.01, w.y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    room.add(dome);
    for (const [hex, strength, round, high, wide, tall] of lamps) {
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({color: new THREE.Color(hex).multiplyScalar(strength), side: THREE.DoubleSide}));
      lamp.position.set(Math.sin(round) * Math.cos(high) * 80, Math.sin(high) * 80, Math.cos(round) * Math.cos(high) * 80);
      lamp.lookAt(0, 0, 0);
      room.add(lamp);
    }
    return maker.fromScene(room, 0.01, 1, 300).texture;
  };
  const ring = (hex, strength, count, high, wide, tall, from = 0) => Array.from({length: count}, (_, n) => [hex, strength, from + n / count * 6.283, high + hash(n) * 0.12, wide, tall]);

  return {
    rain: make({top: 0x0a1636, middle: 0x1e3a6e, low: 0x3c4a70, ground: 0x0c0a0c, lamps: [...ring(0xff9a30, 7, 6, 0.22, 7, 7, 0.4), [0x8fb4ff, 3, 2.6, 0.9, 50, 14], [0xffb050, 2.4, 0.3, 0.35, 40, 3]]}),
    press: make({top: 0x140608, middle: 0x42100c, low: 0x8a2a10, ground: 0x120604, lamps: [...ring(0xff5a18, 6, 5, 0.06, 16, 6), [0xffd0a0, 4, 0.6, 0.7, 30, 6], [0xff3010, 3, 3.6, 0.4, 24, 20], [0x5070a0, 1.6, 2.0, 0.8, 30, 12]]}),
    canal: make({top: 0x061a20, middle: 0x10505a, low: 0x6a3a70, ground: 0x07090a, lamps: [...ring(0x50ffd8, 3, 4, 0.18, 14, 3), ...ring(0xff50b0, 3, 4, 0.34, 10, 4, 0.8), ...ring(0xffc040, 5, 3, 0.1, 5, 5, 0.3), [0xd0e0ff, 3, 2.2, 0.95, 36, 10]]}),
    dawn: make({top: 0x2c4a90, middle: 0xc87888, low: 0xffb068, ground: 0x1a100c, lamps: [[0xffdca0, 5, 0.5, 0.12, 14, 10], [0xff8a70, 2.5, 3.4, 0.25, 70, 10], [0xbcd0ff, 2.2, 2.0, 0.85, 50, 20]]}),
    moon: make({top: 0x0a1c3c, middle: 0x1c4a68, low: 0x584080, ground: 0x07080c, lamps: [...ring(0xff9a30, 2.5, 4, 0.14, 6, 8), [0xc8e0ff, 3, 2.4, 0.7, 24, 24], [0x40ffd0, 1.4, 4.2, 0.2, 40, 4]]}),
    predawn: make({top: 0x141c56, middle: 0x744480, low: 0xe06a50, ground: 0x100a0c, lamps: [...ring(0xff9a30, 2, 4, 0.14, 6, 8), [0xff9070, 2.4, 3.4, 0.1, 60, 8], [0xa0b8ff, 2.4, 1.2, 0.8, 36, 12]]}),
    sunrise: make({top: 0x3a66b0, middle: 0xe89878, low: 0xffc860, ground: 0x241408, lamps: [[0xffd890, 4.5, 3.34, 0.1, 16, 12], [0xff7848, 2.2, 2.6, 0.08, 60, 7], [0xffa070, 1.8, 4.2, 0.1, 50, 8], [0xc8dcff, 2, 0.5, 0.85, 50, 24], [0xffb060, 2.8, 0.75, 0.16, 34, 9]]}),
    shine: make({top: 0x08123a, middle: 0x3a3888, low: 0xd07048, ground: 0x0a0808, lamps: [...ring(0xff9a30, 3.5, 7, 0.14, 6, 8), ...ring(0x60d0ff, 2.4, 3, 0.45, 26, 3, 1.1), [0xffffff, 2.6, 0.9, 0.75, 34, 8], [0xff50a0, 2, 4.0, 0.3, 30, 4]]}),
  };
}
