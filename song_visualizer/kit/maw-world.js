// The sky, the ground and the equalizers of "Devour": one sky and one ground whose look is set for each place of the song.
import * as THREE from "three";
import {buildBars} from "./stage.js";
import {clamp} from "./song.js";

const NOISE = `
float wh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
float wf(vec2 p) { return wn(p) * 0.53 + wn(p * 2.07) * 0.27 + wn(p * 4.3) * 0.13 + wn(p * 8.9) * 0.07; }`;

export function buildSky() {
  const colour = () => ({value: new THREE.Color()});
  const uniforms = {zenith: colour(), horizon: colour(), glow: colour(), cloud: colour(), time: {value: 0}, stars: {value: 1}, cover: {value: 0.5},
                    flash: {value: 0}, swirl: {value: 0}, swirlAt: {value: new THREE.Vector3(0, 0.3, 1)}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1600, 48, 32), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 zenith, horizon, glow, cloud, swirlAt; uniform float time, stars, cover, flash, swirl; varying vec3 way; ${NOISE}
      void main() {
        vec3 d = normalize(way);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 colour = mix(horizon, zenith, pow(h, 0.55));
        colour += glow * pow(1.0 - clamp(abs(d.y), 0.0, 1.0), 6.0);
        vec2 p = d.xz / (abs(d.y) + 0.22);
        if (swirl > 0.0) {                                    // the storm turns round the place his breath pulls to
          vec3 a = normalize(swirlAt), side = normalize(cross(a, vec3(0.0, 1.0, 0.0))), up = cross(side, a);
          vec2 q = vec2(dot(d, side), dot(d, up)); float r = length(q) + 0.05;
          float turn = atan(q.y, q.x) + swirl * (1.6 / r + time * 0.7);
          p = mix(p, vec2(cos(turn), sin(turn)) * (r * 2.0 + 0.6 * log(r)) + time * 0.1, swirl * clamp(dot(d, a) * 2.0, 0.0, 1.0));
        }
        float c = wf(p * 1.6 + vec2(time * 0.03, 0.0) + wf(p * 3.0) * 0.8);
        float much = smoothstep(1.0 - cover, 1.25 - cover * 0.6, c);
        float under = wf(p * 1.6 + vec2(time * 0.03 + 0.12, 0.1));
        colour = mix(colour, cloud * (0.5 + under) + glow * 0.35 * (1.0 - h) + vec3(0.7, 0.75, 1.0) * flash * (0.3 + under), much * smoothstep(-0.02, 0.15, d.y));
        vec2 grid = vec2(atan(d.z, d.x) * 130.0, d.y * 200.0);
        float star = step(0.985, wh(floor(grid))) * smoothstep(0.35, 0.05, length(fract(grid) - 0.5));
        colour += vec3(0.8, 0.85, 1.0) * star * stars * (1.0 - much) * smoothstep(0.02, 0.3, d.y) * (0.4 + 0.6 * sin(time * 3.0 + wh(floor(grid)) * 90.0) * 0.5 + 0.3);
        colour += vec3(0.5, 0.55, 0.8) * flash * 0.3;
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return {mesh, uniforms};
}

// kinds: 0 the dirt of the yard, 1 the motorway, 2 the gravel of the railway, 3 a city from high up, 4 the sea
export const GROUND = {yard: 0, motorway: 1, rail: 2, city: 3, sea: 4};

export function buildGround() {
  const uniforms = {kind: {value: 0}, scroll: {value: 0}, time: {value: 0}, beat: {value: 0}, lamp: {value: new THREE.Color()}, dark: {value: 0},
                    scale: {value: 1}, eaten: {value: new THREE.Vector4(0, 0, 0, 0)}, rings: {value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]}};
  const material = new THREE.MeshStandardMaterial({roughness: 0.9, metalness: 0});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot; uniform float kind, time;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 spot = modelMatrix * vec4(transformed, 1.0); vSpot = spot.xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform float kind, scroll, time, beat, dark, scale; uniform vec3 lamp; uniform vec4 eaten, rings[4]; varying vec3 vSpot; ${NOISE}
      vec3 groundColour; float groundRough, groundMetal, groundHigh; vec3 groundShine;
      void paintGround() {
        vec2 p = vec2(vSpot.x, vSpot.z) / scale + vec2(0.0, scroll);
        float big = wf(p * 0.07), fine = wf(p * 0.9), grit = wn(p * 6.0);
        groundShine = vec3(0.0); groundMetal = 0.0; groundHigh = 0.0;
        if (kind < 0.5) {
          groundColour = mix(vec3(0.055, 0.042, 0.032), vec3(0.115, 0.095, 0.072), big) * (0.6 + fine * 0.8);
          float stone = smoothstep(0.72, 0.8, wn(p * 1.7));
          groundColour = mix(groundColour, vec3(0.16, 0.15, 0.14) * (0.5 + grit), stone * 0.7);
          float puddle = smoothstep(0.57, 0.7, wf(p * 0.11 + 7.0)) * 0.85;
          groundColour = mix(groundColour, vec3(0.008, 0.012, 0.012), puddle);
          groundRough = mix(0.95, 0.1, puddle); groundMetal = puddle * 0.15;
          groundHigh = (1.0 - puddle) * (fine * 0.35 + stone * 0.25);
        } else if (kind < 1.5) {
          float wet = smoothstep(0.5, 0.75, wf(p * vec2(0.14, 0.03)));
          groundColour = vec3(0.028, 0.028, 0.032) * (0.7 + grit * 0.7) * (1.0 - wet * 0.45);
          float x = abs(vSpot.x / scale);
          float lane = smoothstep(0.3, 0.2, abs(x - 7.0)) * step(0.5, fract(p.y / 12.0)) + smoothstep(0.35, 0.25, abs(x - 19.0)) + smoothstep(0.3, 0.2, abs(x - 33.0));
          groundColour = mix(groundColour, vec3(0.62, 0.6, 0.52) * (0.6 + fine * 0.6), lane);
          float beside = smoothstep(35.0, 36.0, x);
          groundColour = mix(groundColour, vec3(0.03, 0.035, 0.022) * (0.4 + fine), beside);
          groundRough = mix(0.62, 0.16, wet) + beside * 0.4;
          groundHigh = grit * 0.08 + lane * 0.04;
        } else if (kind < 2.5) {
          float gravel = wn(p * 2.4) * 0.6 + grit * 0.4;
          groundColour = mix(vec3(0.03, 0.026, 0.024), vec3(0.14, 0.12, 0.11), gravel) * (0.6 + big * 0.8);
          float field = smoothstep(24.0, 30.0, abs(vSpot.z / scale - 15.0));
          groundColour = mix(groundColour, mix(vec3(0.02, 0.04, 0.035), vec3(0.075, 0.09, 0.055), step(0.5, wn(floor(p / 22.0)))) * (0.6 + fine * 0.7), field);
          groundRough = 0.92; groundHigh = gravel * 0.3 * (1.0 - field);
        } else if (kind < 3.5) {
          vec2 block = floor(p / 9.0), inside = fract(p / 9.0);
          float street = 1.0 - step(0.09, inside.x) * step(0.09, inside.y) * step(inside.x, 0.91) * step(inside.y, 0.91);
          vec2 roof = floor(inside * 4.0);
          groundColour = vec3(0.022, 0.025, 0.036) * (0.5 + wh(block * 3.1 + roof) * 1.4);
          groundColour = mix(groundColour, vec3(0.008, 0.008, 0.012), street);
          // the city's lights, out where he has drunk them
          float live = 1.0 - smoothstep(eaten.z + 4.0, eaten.z - 4.0, distance(block * 9.0, eaten.xy)) * step(0.01, eaten.z);
          float window = step(0.72, wh(floor(p * 1.7))) * step(0.3, fract(p.x * 1.7)) * step(0.35, fract(p.y * 1.7)) * (1.0 - street);
          float road = street * step(0.6, wn(p * 1.4)) * (0.6 + 0.4 * sin((p.x + p.y) * 0.7 - time * 6.0));
          groundShine = (mix(vec3(1.0, 0.62, 0.22), vec3(0.45, 0.75, 1.0), step(0.6, wh(block))) * window * (0.55 + beat * 0.45) + vec3(1.0, 0.45, 0.1) * road * 0.8) * live * (1.0 - dark);
          groundRough = 0.8;
        } else {
          vec2 flow = p * 0.35 + vec2(time * 0.4, -time * 0.25);
          float wave = wf(flow) + wf(flow * 2.3 - time * 0.6) * 0.5;
          groundColour = vec3(0.006, 0.016, 0.028);
          groundRough = 0.5; groundMetal = 0.35; groundHigh = wave * 0.7;
          groundShine = lamp * smoothstep(1.08, 1.25, wave) * 0.05;
        }
        for (int i = 0; i < 4; i++) {                       // rings of dust or foam from his feet and his bites
          if (rings[i].w <= 0.0) continue;
          float far = distance(vSpot.xz, rings[i].xy);
          float ring = smoothstep(1.8, 0.0, abs(far - rings[i].z)) * rings[i].w;
          groundShine += mix(lamp, vec3(0.5, 0.55, 0.65), step(3.5, kind)) * ring * (0.25 + 0.5 * wn(vSpot.xz * 1.3)) * (kind > 3.5 ? 0.25 : 0.55);
        }
        groundColour *= 1.0 - dark; groundShine *= 1.0 - dark;
      }`)
      .replace("#include <color_fragment>", "#include <color_fragment>\npaintGround(); diffuseColor.rgb = groundColour;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = groundRough;")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = groundMetal;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 one = cross(sy, normal), two = cross(normal, sx); float det = dot(sx, one);
          float high = groundHigh * scale * 0.6;
          vec3 bent = abs(det) * normal - sign(det) * (dFdx(high) * one + dFdy(high) * two);
          if (dot(bent, bent) > 1e-12) normal = normalize(bent); }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += groundShine;");
  };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(900, 96).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  return {mesh, uniforms};
}

// The far towers round the whole place, their lit windows the bands of the song: an equalizer in every view
export function buildSkyline(random) {
  const COUNT = 150;
  const list = Array.from({length: COUNT}, (_, i) => {
    const turn = (i / COUNT) * Math.PI * 2 + random() * 0.02;
    const far = 180 + (i % 3) * 30 + random() * 18;
    return {turn, far, x: Math.sin(turn) * far, z: Math.cos(turn) * far, wide: 6 + random() * 6, tall: 0.55 + random() * 0.6, band: Math.abs(((i * 7) % 48) / 24 - 1)};
  });
  const mesh = buildBars(COUNT, {lowColour: 0x2a5bff, midColour: 0x35d8ff, highColour: 0xd8f6ff, step: 3, fullHeight: 70, windows: 4, fogColour: 0x0a1020, fogNear: 120, fogFar: 520, gap: 0.3});
  mesh.show = (level, {high = 1, out = () => 0, turn = 0} = {}) => {
    list.forEach((tower, i) => {
      const gone = out(tower, i);
      const height = (6 + level(tower.band) * 74 * tower.tall) * high;
      mesh.set(i, tower.x, -0.5, tower.z, tower.wide, gone >= 1 ? 0.02 : height, tower.wide, {turnY: tower.turn + turn, shine: 0.55 * (1 - gone)});
    });
    mesh.finish();
  };
  mesh.tone = (low, mid, top, fog) => {
    mesh.material.uniforms.low.value.set(low);
    mesh.material.uniforms.mid.value.set(mid);
    mesh.material.uniforms.high.value.set(top);
    mesh.material.uniforms.fog.value.set(fog);
  };

  return mesh;
}

// Columns of light standing near him, one band each: along both sides of the road, round the yard, along the quay
export function buildColumns() {
  const COUNT = 44;
  const mesh = buildBars(COUNT, {lowColour: 0x0c8a3c, midColour: 0x6dff5a, highColour: 0xeaffb0, step: 0.9, fullHeight: 14, gap: 0.3});
  // those between the lens and him are left out, so the columns always stand behind him and never before him
  mesh.show = (level, spot, {shine = 1, lens} = {}) => {
    const far = Math.hypot(lens.x, lens.z) || 1;
    for (let i = 0; i < COUNT; i += 1) {
      const [x, z, wide, tall] = spot(i, COUNT);
      const share = clamp(Math.abs(((i % 22) / 21) * 1));
      const before = (x * lens.x + z * lens.z) / far > 14;
      mesh.set(i, x, -0.1, z, wide, before ? 0.02 : 1.8 + level(share) * tall, before ? 0.02 : wide, {shine});
    }
    mesh.finish();
  };
  mesh.tone = (low, mid, top) => {
    mesh.material.uniforms.low.value.set(low);
    mesh.material.uniforms.mid.value.set(mid);
    mesh.material.uniforms.high.value.set(top);
  };

  return mesh;
}
