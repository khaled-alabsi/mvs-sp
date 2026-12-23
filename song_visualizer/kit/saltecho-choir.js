// The choir as standing sails of salt: tall thin curved sheets grown from the flat like frozen spray or the ribs of a shell,
// open at the top, their edges broken into fine crystals, the light shining through where they are thin. Each sung line runs up
// a sail as a wave of light and loose grains, and comes back later and weaker in the sails that stand behind.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";
import {NOISE_GLSL, buildDust} from "./saltecho-grains.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => (((Math.sin(number * 127.1) * 43758.5453) % 1) + 1) % 1;

// A point of one blade: `u` across from -1 to 1, `v` from the water to its broken top
function bladeAt(blade, u, v) {
  const {high, wide, cup, lean, side, twist, peak, phase} = blade;
  // the top is a slanting, ragged line that rises to one point off the middle
  // an open crown: several tongues of different height with deep gaps between, as spray frozen in the air
  const tip = 0.95 - Math.abs(u - peak) * 0.16 + Math.sin(u * 4.2 + phase) * 0.09 - Math.abs(Math.sin(u * 7.5 + phase * 1.7)) ** 0.5 * 0.2 + Math.abs(Math.sin(u * 23 + phase * 2)) * 0.05 + (hash(Math.round(u * 40) + phase) - 0.5) * 0.04;
  const height = high * Math.max(0.35, tip) * v;
  // broad at the foot, a slim waist, a little wider again above; the edges are never straight
  const broad = wide * (0.62 + 0.55 * (1 - v) ** 3 + 0.22 * Math.sin(Math.PI * v) - 0.18 * v * v) * (1 + Math.sin(v * 19 + u * 3 + phase) * 0.05 * Math.abs(u));
  const rib = Math.sin(u * 11 + phase + Math.sin(v * 3) * 1.2) * 0.16 * (0.4 + v) + Math.sin(u * 23 - v * 5) * 0.05;
  const flat = V(u * broad + side * v * v * high, height, (u * u - 0.4) * cup * broad + rib + lean * v * v * high);
  return flat.applyAxisAngle(V(0, 1, 0), twist * v);
}

function buildBlade(blade) {
  const [ACROSS, UP] = [80, 110];
  const spots = [];
  const places = [];
  const faces = [];
  for (let row = 0; row <= UP; row += 1) {
    for (let column = 0; column <= ACROSS; column += 1) {
      const [u, v] = [column / ACROSS * 2 - 1, row / UP];
      const point = bladeAt(blade, u, v);
      spots.push(point.x, point.y, point.z);
      places.push(u, v);
      if (row < UP && column < ACROSS) {
        const one = row * (ACROSS + 1) + column;
        faces.push(one, one + 1, one + ACROSS + 1, one + 1, one + ACROSS + 2, one + ACROSS + 1);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  shape.setAttribute("aPlace", new THREE.Float32BufferAttribute(places, 2));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
}

// Salt that light comes through: turquoise low, violet in the middle, sunrise toward the top, white at the broken edges
function buildSheetMaterial(uniforms) {
  const material = new THREE.MeshStandardMaterial({color: 0xbcaaa8, side: THREE.DoubleSide, transparent: true, roughness: 0.4, metalness: 0.05, envMapIntensity: 0.35});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aPlace; varying vec2 vPlace;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = aPlace;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float voice; uniform vec3 hue; varying vec2 vPlace; ${NOISE_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 q = vec2(vPlace.x * 9.0, vPlace.y * 16.0);
        float grainy = grain(q * 7.0);
        float bed = fbm(vec2(vPlace.x * 3.0, vPlace.y * 26.0 + fbm(q) * 2.0));         // the layers it grew in
        float vein = pow(1.0 - abs(fbm(q * 0.9 + 4.0) - 0.5) * 2.0, 9.0);
        float thick = clamp(fbm(vec2(vPlace.x * 2.2, vPlace.y * 3.4) + 11.0) * 1.5 - 0.25, 0.0, 1.0);
        float edge = max(smoothstep(0.72, 0.99, abs(vPlace.x)), smoothstep(0.82, 0.995, vPlace.y));
        diffuseColor.rgb *= 0.35 + bed * 0.6 + grainy * 0.25;
        diffuseColor.a *= clamp(0.5 + thick * 0.35 + edge * 0.5 + (1.0 - smoothstep(0.0, 0.25, vPlace.y)) * 0.3, 0.0, 1.0);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float height = vPlace.y + (fbm(q * 0.5) - 0.5) * 0.3;
        vec3 through = mix(vec3(0.02, 0.72, 0.68), vec3(0.52, 0.22, 0.95), smoothstep(0.12, 0.45, height));
        through = mix(through, vec3(1.0, 0.45, 0.2), smoothstep(0.42, 0.75, height));
        float facing = abs(dot(normalize(vViewPosition), normal));
        totalEmissiveRadiance += through * (1.0 - thick * 0.75) * (0.26 + 0.34 * facing) * (0.5 + bed * 1.0);
        totalEmissiveRadiance += vec3(1.0, 0.95, 0.92) * (edge * (0.08 + grainy * 0.28) + vein * 0.1 + step(0.992, chance(floor(q * 9.0))) * 0.55);
        // a sung line runs up the sail as a band of light
        float run = vPlace.y - (1.0 - voice) * 1.15;
        totalEmissiveRadiance += mix(hue, vec3(1.0), 0.3) * voice * (exp(-run * run * 90.0) * 1.3 + exp(-pow(run + 0.16, 2.0) * 160.0) * 0.5);`);
  };
  return material;
}

export function buildSinger(random, number, hue = new THREE.Color([0x7fe8dc, 0xff9c86, 0xffc867, 0xb99cff, 0x7fc4ff][number % 5]), tall = 0) {
  const figure = new THREE.Group();
  const uniforms = {voice: {value: 0}, hue: {value: hue}};
  const material = buildSheetMaterial(uniforms);
  const turn = number % 2 ? 1 : -1;
  const high = tall || 10 + [4.5, 1.5, 7, 0, 3.5, 6, 2, 5, 1][number % 9] + random();
  const main = {high, wide: 2.1 + random() * 1.2, cup: (0.8 + random() * 0.8) * turn, lean: (random() - 0.5) * 0.5, side: turn * (0.1 + random() * 0.24),
                twist: (random() - 0.5) * 2.2, peak: (random() - 0.5) * 1.1, phase: random() * 9};
  // one tall blade and two low ones at its foot, standing apart like the ribs of a shell
  const blades = [main, ...[-1, 1].map((way) => ({...main, high: high * (0.22 + random() * 0.25), wide: main.wide * (0.4 + random() * 0.25), cup: main.cup * 1.4,
                                                     side: way * (0.12 + random() * 0.2), twist: way * 0.9, peak: way * 0.5, phase: random() * 9, away: way * (main.wide * 1.15), back: (random() - 0.5) * 1.6}))];
  const CRYSTALS = 900;
  const crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({color: 0xfff4ee, flatShading: true, roughness: 0.1, metalness: 0.3, emissive: 0x8a6a7a}), CRYSTALS);
  const spot = new THREE.Object3D();
  const edges = [];
  blades.forEach((blade, which) => {
    const mesh = new THREE.Mesh(buildBlade(blade), material);
    mesh.position.set(blade.away ?? 0, 0, blade.back ?? 0);
    mesh.castShadow = true;
    figure.add(mesh);
    const count = which ? CRYSTALS * 0.2 : CRYSTALS * 0.6;
    const first = which ? CRYSTALS * (0.6 + 0.2 * (which - 1)) : 0;
    for (let index = 0; index < count; index += 1) {
      // along the top and the two sides, with a crust where it leaves the water
      const along = random();
      const [u, v] = along < 0.4 ? [random() * 2 - 1, 1] : along < 0.86 ? [index % 2 ? 1 : -1, random()] : [random() * 2 - 1, random() ** 3 * 0.08];
      const point = bladeAt(blade, u, v).add(mesh.position);
      const size = 0.035 + random() ** 3 * 0.16 * (which ? 0.8 : 1);
      spot.position.copy(point).add(V((random() - 0.5) * 0.25, (random() - 0.5) * 0.25, (random() - 0.5) * 0.25));
      spot.rotation.set(random() * 6, random() * 6, random() * 6);
      spot.scale.set(size * 0.7, size * (1 + random() * 2.2), size * 0.7);
      spot.updateMatrix();
      crystals.setMatrixAt(first + index, spot.matrix);
      if (!which && along < 0.86 && index % 2 === 0) edges.push({u, offset: random(), point: V(), out: V((random() - 0.5) * 2, random(), (random() - 0.5) * 2)});
    }
  });
  crystals.boundingSphere = new THREE.Sphere(V(0, high / 2, 0), high);
  figure.add(crystals);
  return {figure, material, uniforms, edges, main, high, pose(voice) { uniforms.voice.value = clamp(voice); }};
}

// One tall sail alone, for the rain
export function buildSoloist(random) {
  return buildSinger(random, 2, new THREE.Color(0xffc0a0), 11);
}

// Five sails in front and four behind them in the gaps, with free water between
const PLACES = [[-1.15, 31], [-0.6, 33], [0, 30], [0.6, 33], [1.15, 31], [-0.88, 42], [-0.3, 42], [0.3, 42], [0.88, 42]];

export function buildChoir(random) {
  const group = new THREE.Group();
  const PER = 320;
  const dust = buildDust(PLACES.length * PER, {size: 0.16, glow: false});
  const colour = new THREE.Color();
  const list = PLACES.map(([angle, away], number) => {
    const singer = buildSinger(random, number);
    const home = V(Math.sin(angle) * away, -0.3, -Math.cos(angle) * away);
    singer.figure.position.copy(home);
    singer.figure.rotation.y = -angle;
    singer.figure.userData.singer = true;
    group.add(singer.figure);
    return {singer, home, angle};
  });
  group.add(dust);
  // `voiceAt(number, second)` for the front five; `gone` 0 to 1: the tide takes them
  function show(voiceAt, t, echo, gone = 0) {
    list.forEach(({singer, home, angle}, number) => {
      // a sail behind takes up what its two neighbours in front sang, later and weaker
      const voice = number < 5 ? voiceAt(number, t) : 0.6 * Math.max(voiceAt(number - 5, t - echo), voiceAt(number - 4, t - echo));
      const away = clamp(gone * 2.2 - number / 9);
      singer.pose(voice);
      singer.material.opacity = 1 - away * 0.6;
      singer.figure.position.y = home.y - away * 19;
      // loose grains run up its edges with the light
      const [cos, sin] = [Math.cos(-angle), Math.sin(-angle)];
      const climb = (1 - voice) * 1.15;
      colour.copy(singer.uniforms.hue.value).lerp(new THREE.Color(0xffffff), 0.6);
      for (let index = 0; index < PER; index += 1) {
        const one = singer.edges[index % singer.edges.length];
        const life = (one.offset + index * 0.137 + t * 0.9) % 1;
        const v = clamp(climb + (life - 0.5) * 0.2);
        const point = bladeAt(singer.main, one.u, v);
        const x = point.x + one.out.x * life * 1.4;
        const z = point.z + one.out.z * life * 1.4;
        dust.put(number * PER + index, home.x + x * cos + z * sin, singer.figure.position.y + point.y + one.out.y * life * 1.8, home.z - x * sin + z * cos,
                 climb < 1.05 ? (1 - life) * voice * 2.0 * (1 - away) : 0, colour, 1);
      }
    });
    dust.finish();
  }
  return {group, show, spots: list.map((one) => one.home)};
}
