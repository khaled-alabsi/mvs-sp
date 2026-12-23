// The institution the boots walk through: a polished floor with painted lines, a mirror in it, the sky, and six places with rules.
// Props stand still in the world. A place repeats along the way, so it never ends.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {addBigThings, buildPainting} from "./boots-props.js";
import {clamp, mix, smooth} from "./song.js";

export const hash = (number) => { const value = Math.sin(number * 91.73 + 0.77) * 24634.6345; return value - Math.floor(value); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// the trail's colours, one after another
export const TRAIL = [0xff2a86, 0xff8416, 0x22d67a, 0x2a8cff];

// ---------- the floor ----------
export function buildFloor() {
  const uniforms = {
    time: {value: 0}, passed: {value: 0}, race: {value: 0}, raceColour: {value: new THREE.Color(TRAIL[0])}, oldColour: {value: new THREE.Color(0xd8a818)},
    trail: {value: new THREE.Color(TRAIL[0])}, stone: {value: new THREE.Color(0x8b8e94)}, lines: {value: 1}, single: {value: 0}, singleAt: {value: 0},
    landing: {value: Array.from({length: 8}, () => new THREE.Vector4(0, 0, -99, 1))}, landingColour: {value: Array.from({length: 8}, () => new THREE.Color())},
  };
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.42, metalness: 0, envMapIntensity: 0.55});
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWorld;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform float time, passed, race, lines, single, singleAt; uniform vec3 raceColour, oldColour, trail, stone; uniform vec4 landing[8]; uniform vec3 landingColour[8];
      varying vec3 vWorld;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      float band(float value, float at, float half_) { float wide = fwidth(value) * 1.2 + 1e-4; return 1.0 - smoothstep(half_ - wide, half_ + wide, abs(value - at)); }`)
      .replace("#include <map_fragment>", `
      // slabs of unlike lengths, laid in rows of unlike widths
      vec2 p = vWorld.xz;
      float row = floor((p.x + 2.6 + sin(floor(p.x / 17.0)) * 2.0) / 8.6);
      float long_ = 9.0 + chance(vec2(row, 3.0)) * 8.0;
      float along = (p.y + chance(vec2(row, 7.0)) * 40.0) / long_;
      vec2 slab = vec2(row, floor(along));
      float joint = min(abs(fract((p.x + 2.6 + sin(floor(p.x / 17.0)) * 2.0) / 8.6) - 0.5) * 8.6 - 4.24, abs(fract(along) - 0.5) * long_ - long_ * 0.5 + 0.06);
      float far = smoothstep(60.0, 220.0, length(vWorld - cameraPosition));
      float vein = soft(p * 0.16 + soft(p * 0.07) * 5.0), cloud = soft(p * 0.045 + 11.0), grain = soft(p * 2.3);
      vec3 base = stone * (0.82 + chance(slab) * 0.2 + cloud * 0.22 - 0.1);
      base += stone * (smoothstep(0.035, 0.0, abs(vein - 0.52)) * 0.3 + (grain - 0.5) * 0.14) * (1.0 - far);
      base *= 1.0 - smoothstep(-0.05, 0.02, joint) * 0.3 * (1.0 - far);
      vec3 glow = vec3(0.0);
      // the slabs under and round each step light up, and fade
      for (int i = 0; i < 8; i++) {
        float age = time - landing[i].z;
        if (age < 0.0 || age > 1.6) continue;
        vec2 middle = vec2((row + 0.5) * 8.6 - 2.6 - sin(floor(p.x / 17.0)) * 2.0, (floor(along) + 0.5) * long_ - chance(vec2(row, 7.0)) * 40.0);
        float away = length((p - landing[i].xy) / landing[i].w);
        float lit = smoothstep(15.0, 2.0, length((middle - landing[i].xy) / landing[i].w)) * 0.5 + exp(-pow(away - age * 14.0, 2.0) * 0.5) * 0.9;
        glow += landingColour[i] * lit * exp(-age * 3.2) * smoothstep(0.02, -0.12, joint) * 0.5;
      }
      // the painted lines: under the soles, and two more on each side; dashes across every so often
      float wear = 0.72 + 0.28 * smoothstep(0.3, 0.6, soft(p * 1.3));
      float inner = max(band(p.x, -2.15, 0.2), band(p.x, 2.15, 0.2));
      float outer = max(max(band(p.x, -8.0, 0.24), band(p.x, 8.0, 0.24)), max(band(p.x, -17.0, 0.3), band(p.x, 17.0, 0.3)));
      float across = band(mod(p.y, 41.0), 20.0, 0.22) * step(abs(p.x), 8.0) * step(2.6, abs(p.x));
      float behind = 1.0 - smoothstep(passed - 0.5, passed + 0.5, p.y);
      float raced = 1.0 - smoothstep(race - 1.0, race + 1.0, p.y);
      vec3 yellow = vec3(0.62, 0.42, 0.03);
      vec3 innerColour = mix(oldColour, raceColour, raced);
      vec3 outerColour = mix(yellow, trail, behind);
      base = mix(base, innerColour * 0.85, inner * wear * lines);
      base = mix(base, outerColour * 0.85, max(outer, across) * wear * lines);
      glow += innerColour * inner * lines * (step(passed - 900.0, p.y)) * (0.16 + 0.9 * exp(-pow((p.y - race) * 0.12, 2.0))) * wear;
      glow += trail * max(outer, across) * behind * lines * 0.25 * wear;
      // the one line of the breath
      float one = band(p.y, singleAt, 0.32) * single;
      base = mix(base, vec3(0.75, 0.52, 0.04), one * wear);
      glow += vec3(0.5, 0.32, 0.02) * one;
      // paint is carried behind the boots: soft splashes of the trail's colour
      float splash = smoothstep(0.66, 0.82, soft(p * 0.42 + 31.0) * 0.7 + soft(p * 1.7) * 0.3) * behind * smoothstep(12.0, 4.0, abs(p.x)) * lines;
      base = mix(base, trail * 0.7, splash * 0.75);
      diffuseColor.rgb = base;`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughness + (soft(vWorld.xz * 0.09) - 0.5) * 0.3, 0.12, 0.9);");
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  return {mesh, uniforms};
}

// what the polished floor mirrors, laid thinly over it: stronger the flatter one looks
export function buildMirror(size) {
  const mirror = new Reflector(new THREE.PlaneGeometry(1400, 1400), {textureWidth: Math.round(size.x * 0.6), textureHeight: Math.round(size.y * 0.6), clipBias: 0.02});
  mirror.material.fragmentShader = `uniform sampler2D tDiffuse; uniform float strength; varying vec4 vUv; varying vec3 vSeen;
    void main() {
      vec2 at = vUv.xy / vUv.w, step_ = vec2(0.0016, 0.0024);
      vec3 sum = texture2D(tDiffuse, at).rgb * 0.36;
      for (int i = 0; i < 4; i++) sum += texture2D(tDiffuse, at + step_ * vec2(i < 2 ? 1.0 : -1.0, i == 0 || i == 2 ? 1.0 : -1.0) * 1.6).rgb * 0.16;
      float flatness = 1.0 - clamp(normalize(vSeen).y, 0.0, 1.0);
      gl_FragColor = vec4(sum, (0.1 + 0.55 * pow(flatness, 2.5)) * strength);
    }`;
  mirror.material.vertexShader = `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vSeen;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vSeen = cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;
  mirror.material.uniforms.strength = {value: 1};
  mirror.material.transparent = true;
  mirror.material.depthWrite = false;
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = 0.012;
  return mirror;
}

// ---------- the sky ----------
export function buildSky() {
  const uniforms = {top: {value: new THREE.Color()}, low: {value: new THREE.Color()}, glow: {value: new THREE.Color()}, way: {value: V(0, 0.1, -1)}, time: {value: 0}, clouds: {value: 1}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top, low, glow, way; uniform float time, clouds; varying vec3 vAt;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(vAt);
        float high = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(low, top, pow(high + 1e-4, 0.55));
        // round the sky without a seam: the clouds are read by the direction itself, never by its angle
        vec2 q = vec2(d.x * 3.4 + d.z * 1.3 + time * 0.02, d.y * 11.0 + d.z * 2.2);
        float cloud = soft(q) * 0.6 + soft(q * 2.7 + 4.0) * 0.4;
        c = mix(c, mix(low, glow, 0.35) * 1.15, smoothstep(0.52, 0.85, cloud) * smoothstep(0.0, 0.12, high) * smoothstep(0.7, 0.15, high) * clouds);
        c += glow * pow(max(dot(d, normalize(way)), 0.0) + 1e-5, 14.0) * 0.55;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return {mesh, uniforms};
}

// ---------- materials of the props ----------
const speckled = (base, spread, size = 256) => {
  const picture = Object.assign(document.createElement("canvas"), {width: size, height: size});
  const pen = picture.getContext("2d");
  pen.fillStyle = `rgb(${base},${base},${base})`;
  pen.fillRect(0, 0, size, size);
  for (let n = 0; n < 900; n += 1) {
    const tone = Math.round(base + (hash(n + 2) - 0.6) * spread);
    pen.strokeStyle = pen.fillStyle = `rgba(${tone},${tone},${tone},0.5)`;
    const x = hash(n) * size, y = hash(n + 1) * size;
    if (n % 3) pen.fillRect(x, y, 1 + hash(n + 3) * 3, 1 + hash(n + 4) * 3);
    else { pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + (hash(n + 5) - 0.5) * 60, y + (hash(n + 6) - 0.5) * 8); pen.lineWidth = 1; pen.stroke(); }
  }
  const map = new THREE.CanvasTexture(picture);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};
export const buildMaterials = () => {
  const marks = speckled(205, 160);
  const metal = (color, roughness) => new THREE.MeshStandardMaterial({color, metalness: 0.92, roughness, roughnessMap: marks, envMapIntensity: 1.1});
  const paint = (color, roughness = 0.45) => new THREE.MeshPhysicalMaterial({color, roughness, map: marks, clearcoat: 0.5, clearcoatRoughness: 0.3});
  return {
    brass: metal(0xc8953a, 0.42), steel: metal(0xb9bcc2, 0.4), iron: metal(0x3d3f45, 0.6), gold: metal(0xd9a64a, 0.34),
    red: paint(0xb8121c), white: paint(0xdedbd2), yellow: paint(0xd99a08), dark: paint(0x24262c, 0.6),
    velvet: new THREE.MeshPhysicalMaterial({color: 0x7a0a18, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xff6070), sheenRoughness: 0.4}),
    wall: new THREE.MeshStandardMaterial({color: 0x767b85, roughness: 0.82, map: speckled(215, 90)}),
    wallWarm: new THREE.MeshStandardMaterial({color: 0x5c1a22, roughness: 0.85, map: speckled(215, 90)}),
    marble: new THREE.MeshPhysicalMaterial({color: 0xd9cfc0, roughness: 0.25, map: speckled(225, 110), clearcoat: 0.6}),
    tube: new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 2.9, 3.4)}),
    warm: new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 2.2, 0.9)}),
    night: new THREE.MeshBasicMaterial({color: new THREE.Color(0.35, 0.7, 1.15)}),
    glass: new THREE.MeshPhysicalMaterial({color: 0xbfd8e8, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false}),
  };
};

// ---------- the pieces the props are made of ----------
export const turned = (points, sides = 20) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
export const tubeOf = (points, radius, parts = 40, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), parts, radius, sides, false);
export const slab = (outline, deep, bevel = 0.08) => {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, {depth: deep, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2}).translate(0, 0, -deep / 2);
};
export const meshOf = (geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

export const postGeometry = () => mergeGeometries([turned([[0, 0], [1.15, 0], [1.15, 0.12], [0.85, 0.3], [0.32, 0.55], [0.22, 0.9], [0.2, 4.4], [0.3, 4.55], [0.2, 4.7], [0.34, 4.95], [0.4, 5.25], [0.28, 5.55], [0, 5.65]], 24)]);

// the warning sign of our own: a red ring, a white bar and a raised flat hand. Its back shows a flower
const signPicture = (back) => {
  const picture = Object.assign(document.createElement("canvas"), {width: 512, height: 512});
  const pen = picture.getContext("2d");
  const circle = (x, y, r, fill) => { pen.fillStyle = fill; pen.beginPath(); pen.arc(x, y, r, 0, Math.PI * 2); pen.fill(); };
  circle(256, 256, 254, back ? "#1c4f9a" : "#b01018");
  circle(256, 256, 204, back ? "#2a8cff" : "#e9e5da");
  if (back) {
    for (let n = 0; n < 9; n += 1) {
      const turn = n / 9 * Math.PI * 2;
      pen.save(); pen.translate(256, 256); pen.rotate(turn); pen.fillStyle = n % 2 ? "#ff2a86" : "#ff5aa0";
      pen.beginPath(); pen.ellipse(0, -104, 46, 92, 0, 0, Math.PI * 2); pen.fill(); pen.restore();
    }
    circle(256, 256, 70, "#ffc61a");
    circle(240, 240, 22, "#fff0b0");
  } else {
    pen.fillStyle = "#17161a";
    pen.lineCap = "round";
    pen.strokeStyle = "#17161a";
    pen.lineWidth = 36;
    [[190, 262, 176, 150], [232, 250, 228, 112], [276, 250, 282, 116], [318, 262, 334, 150], [190, 330, 128, 268]].forEach(([x, y, a, b]) => { pen.beginPath(); pen.moveTo(x, y); pen.lineTo(a, b); pen.stroke(); });
    pen.beginPath(); pen.ellipse(256, 300, 86, 70, 0, 0, Math.PI * 2); pen.fill();
    pen.fillRect(108, 384, 296, 42);
    pen.fillStyle = "#e9e5da";
    pen.fillRect(124, 395, 264, 18);
  }
  // scratches
  for (let n = 0; n < 160; n += 1) {
    pen.strokeStyle = `rgba(${hash(n) > 0.5 ? "255,255,255" : "60,50,45"},0.28)`;
    pen.lineWidth = 1 + hash(n + 1) * 2;
    const x = hash(n + 2) * 512, y = hash(n + 3) * 512;
    pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + (hash(n + 4) - 0.5) * 70, y + (hash(n + 5) - 0.5) * 20); pen.stroke();
  }
  const map = new THREE.CanvasTexture(picture);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};
export const buildSignMaker = (materials) => {
  const [front, back] = [false, true].map((side) => new THREE.MeshStandardMaterial({map: signPicture(side), emissiveMap: signPicture(side), emissive: 0x555555, roughness: 0.34, metalness: 0.1}));
  const disc = new THREE.CircleGeometry(1.7, 48), rim = new THREE.TorusGeometry(1.7, 0.11, 10, 48), edge = new THREE.CylinderGeometry(1.7, 1.7, 0.16, 48, 1, true).rotateX(Math.PI / 2);
  return () => {
    const group = new THREE.Group();
    group.add(meshOf(disc, front, [0, 0, 0.09]), meshOf(disc, back, [0, 0, -0.09], [0, Math.PI, 0]), meshOf(edge, materials.steel), meshOf(rim, materials.steel));
    return group;
  };
};

// ---------- the places ----------
// A thing that breaks its rule when the boots have passed: `react(share, t)` with 0 before and 1 after
export function buildPlaces(materials, random) {
  const signOf = buildSignMaker(materials);
  const post = postGeometry();
  const places = {};
  const PERIOD = 96;

  const make = (name, build) => {
    const group = new THREE.Group();
    const rules = [];                                                        // {node, z, react}
    // three copies of one stretch of the way, moved along as the boots go
    const copies = [-1, 0, 1, 2].map(() => {
      const copy = new THREE.Group();
      const rule = (z, react) => rules.push({copy, z, react});
      build(copy, rule);
      addBigThings(name, copy, rule, materials, PERIOD);
      group.add(copy);
      return copy;
    });
    // every part knows the side of the way it stands on, so a view from the side can leave out its own side
    const parts = copies.flatMap((copy) => copy.children.map((child) => ({child, x: new THREE.Box3().setFromObject(child).getCenter(V(0, 0, 0)).x})));
    const clear = (side) => {
      for (const {child, x} of parts) {
        const hidden = side !== 0 && x * side > 6;
        child.traverse((one) => one.layers.set(hidden ? 1 : 0));
      }
    };
    places[name] = {group, clear, update: (where, t, passed, beat, on) => {
      const first = Math.floor(where / PERIOD);
      copies.forEach((copy, n) => { copy.position.z = (first + n - 1) * PERIOD; });
      for (const rule of rules) {
        const at = rule.copy.position.z + rule.z;
        rule.react(smooth(at - 1, at + 9, passed), t, beat, on, at);
      }
    }};
  };

  // a rope between two posts: it sags, and once broken it flies up as a snake of light
  const rope = (copy, rule, x, z, span, colour) => {
    copy.add(meshOf(post, materials.brass, [x, 0, z]), meshOf(post, materials.brass, [x, 0, z + span]));
    const hung = meshOf(tubeOf([[x, 4.6, z], [x, 3.55, z + span / 2], [x, 4.6, z + span]], 0.3, 40, 12), materials.velvet);
    const hooks = [z + 0.35, z + span - 0.35].map((at) => meshOf(new THREE.TorusGeometry(0.34, 0.09, 8, 20), materials.gold, [x, 4.55, at]));
    const snake = new THREE.Mesh(tubeOf(Array.from({length: 17}, (_, n) => [Math.sin(n * 1.1) * 0.7, Math.cos(n * 0.9) * 0.5, n / 16 * span]), 0.2, 90, 8),
                                 new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(2.4)}));
    snake.position.set(x, 4.3, z);                                           // so that it counts to its side of the way from the start
    copy.add(hung, ...hooks, snake);
    rule(z + span / 2, (share, t) => {
      hung.visible = share <= 0;
      snake.visible = share > 0;
      snake.position.set(x + Math.sign(x) * share * 2.4, 4.3 + share * (3.2 + Math.sin(t * 2.6 + z) * 1.2), z);
      snake.rotation.z = Math.sin(t * 3.4 + z * 0.3) * 0.35 * share;
    });
  };
  // a red and white barrier on two feet: it folds flat once passed
  const barrier = (copy, rule, x, z, turn) => {
    const whole = new THREE.Group(), arm = new THREE.Group();
    for (const side of [-2.6, 2.6]) whole.add(meshOf(slab([[-0.2, 0], [0.2, 0], [0.14, 3.2], [-0.14, 3.2]], 0.3), materials.iron, [side, 0, 0]), meshOf(slab([[-0.9, 0], [0.9, 0], [0.3, 0.45], [-0.3, 0.45]], 0.5), materials.iron, [side, 0, 0], [0, Math.PI / 2, 0]));
    for (let n = 0; n < 8; n += 1) arm.add(meshOf(slab([[0, -0.55], [0.75, -0.55], [1.15, 0.55], [0.4, 0.55]], 0.34, 0.04), n % 2 ? materials.white : materials.red, [-3.4 + n * 0.75, 0, 0]));
    arm.position.set(0, 3.0, 0);
    whole.add(arm);
    whole.position.set(x, 0, z);
    whole.rotation.y = turn;
    copy.add(whole);
    rule(z, (share) => {
      whole.rotation.x = share * share * -1.45;
      arm.rotation.z = share * 0.3;
    });
  };
  const sign = (copy, rule, x, z, high = 7.2) => {
    copy.add(meshOf(new THREE.CylinderGeometry(0.2, 0.26, high, 14), materials.steel, [x, high / 2, z]), meshOf(turned([[0, 0], [1, 0], [0.8, 0.25], [0.3, 0.35]]), materials.iron, [x, 0, z]));
    const plate = signOf();
    plate.position.set(x, high + 1.4, z + 0.2);
    copy.add(plate);
    rule(z, (share) => { plate.rotation.y = -Math.sign(x) * 0.28 + Math.PI * share * 3; plate.rotation.z = Math.sin(share * Math.PI * 4) * 0.2 * (1 - share); });
  };
  const lamp = (copy, rule, x, z, high = 9) => {
    copy.add(meshOf(new THREE.CylinderGeometry(0.22, 0.34, high, 14), materials.iron, [x, high / 2, z]), meshOf(turned([[0.3, 0], [1.05, 0.1], [1.1, 0.5], [0.95, 0.7]]), materials.brass, [x, high, z]),
             meshOf(turned([[0.95, 1.85], [1.2, 1.9], [0.5, 2.5], [0, 2.6]]), materials.iron, [x, high, z]));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.78, 24, 16), new THREE.MeshBasicMaterial());
    bulb.position.set(x, high + 1.25, z);
    copy.add(bulb, meshOf(new THREE.SphereGeometry(0.95, 24, 16), materials.glass, [x, high + 1.25, z]));
    for (let n = 0; n < 6; n += 1) copy.add(meshOf(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6), materials.brass, [x + Math.cos(n) * 1.0, high + 1.25, z + Math.sin(n) * 1.0]));
    rule(z, (share, t, beat) => bulb.material.color.setRGB(mix(3.4, 0.2, share), mix(0.14, 2.8, share), mix(0.08, 0.7, share)).multiplyScalar(0.8 + beat * 0.5));
  };
  // a camera on a pole that turns after the boots
  const camera = (copy, rule, x, z, high = 10) => {
    copy.add(meshOf(new THREE.CylinderGeometry(0.18, 0.26, high, 12), materials.iron, [x, high / 2, z]), meshOf(tubeOf([[x, high - 0.4, z], [x - Math.sign(x) * 0.7, high + 0.2, z], [x - Math.sign(x) * 1.4, high, z]], 0.14, 14), materials.iron));
    const head = new THREE.Group();
    head.add(meshOf(new THREE.CapsuleGeometry(0.6, 1.3, 6, 18).rotateX(Math.PI / 2), materials.white), meshOf(slab([[-0.8, 0], [0.8, 0], [0.62, 0.18], [-0.62, 0.18]], 2.3), materials.dark, [0, 0.62, 0.15]),
             meshOf(new THREE.CylinderGeometry(0.42, 0.48, 0.5, 20).rotateX(Math.PI / 2), materials.dark, [0, 0, 1.35]), meshOf(new THREE.SphereGeometry(0.3, 18, 12), materials.night, [0, 0, 1.5]),
             meshOf(new THREE.SphereGeometry(0.09, 8, 6), materials.warm, [0.34, -0.3, 1.25]));
    head.position.set(x - Math.sign(x) * 1.6, high - 0.4, z);
    copy.add(head);
    rule(z, (share, t, beat, on, at) => { head.rotation.set(0.32, -Math.sign(x) * (1.3 + clamp((on - at) * 0.06, -1.1, 1.1)), 0, "YXZ"); });
  };
  const column = (copy, x, z, high, radius, material, capital) => {
    copy.add(meshOf(turned([[radius * 1.5, 0], [radius * 1.5, 0.6], [radius * 1.2, 1.1], [radius, 1.6], [radius * 0.86, high - 1.6], [radius * 1.05, high - 1.3], [radius * 0.92, high - 1], [radius * 1.5, high - 0.4], [radius * 1.6, high]], 22), material, [x, 0, z]));
    if (capital) copy.add(meshOf(new THREE.TorusGeometry(radius * 1.02, 0.14, 8, 30).rotateX(Math.PI / 2), capital, [x, high - 1.55, z]), meshOf(new THREE.TorusGeometry(radius * 1.1, 0.18, 8, 30).rotateX(Math.PI / 2), capital, [x, 1.45, z]));
  };
  const hanging = (copy, x, y, z, long, material) => copy.add(meshOf(new THREE.CapsuleGeometry(0.22, long, 4, 10).rotateX(Math.PI / 2), material, [x, y, z]),
    meshOf(slab([[-0.6, 0], [0.6, 0], [0.34, 0.45], [-0.34, 0.45]], long + 0.8), materials.iron, [x, y + 0.2, z]),
    ...[-0.4, 0.4].map((k) => meshOf(new THREE.CylinderGeometry(0.04, 0.04, 12, 5), materials.iron, [x, y + 6.5, z + long * k])));

  // 1. an office hall at night: tube lights, tall windows on the city, ropes, barriers, signs and watching cameras
  make("hall", (copy, rule) => {
    for (const hand of [-1, 1]) {
      for (let z = 0; z < PERIOD; z += 24) {
        column(copy, hand * 25, z, 30, 1.5, materials.wall, materials.steel);
        copy.add(meshOf(slab([[-9, 0], [9, 0], [9, 8], [-9, 8]], 0.8), materials.wall, [hand * 27, 0, z + 12], [0, Math.PI / 2, 0]));
        for (const off of [-5.6, 0, 5.6]) copy.add(meshOf(new THREE.PlaneGeometry(4.6, 13), materials.night, [hand * 27.6, 15, z + 12 + off], [0, -hand * Math.PI / 2, 0]));
        for (const off of [-8.4, -2.8, 2.8, 8.4]) copy.add(meshOf(new THREE.CylinderGeometry(0.22, 0.22, 14, 8), materials.iron, [hand * 27.3, 15, z + 12 + off]));
      }
      for (let z = 0; z < PERIOD; z += 16) hanging(copy, hand * 9, 21, z + 4, 9, materials.tube);
    }
    rope(copy, rule, -10.5, 8, 10, 0xff2a86);
    rope(copy, rule, 10.5, 30, 10, 0x2a8cff);
    rope(copy, rule, -10.5, 56, 10, 0x22d67a);
    barrier(copy, rule, 12.5, 66, -0.5);
    barrier(copy, rule, -13, 34, 0.45);
    sign(copy, rule, 9.5, 18);
    sign(copy, rule, -10, 72);
    lamp(copy, rule, -12, 20);
    lamp(copy, rule, 12, 82);
    camera(copy, rule, 14, 48);
    camera(copy, rule, -15, 90);
  });

  // 2. a frozen swimming hall: lane ropes with floats, starting blocks, ladders, round windows and ice light
  make("pool", (copy, rule) => {
    const floats = [materials.red, materials.white, materials.yellow];
    for (const x of [-12.5, 12.5, -21, 21]) {
      const list = [];
      for (let z = 0; z < PERIOD; z += 1.5) list.push({x, z});
      const ball = new THREE.TorusGeometry(0.55, 0.36, 8, 16);
      floats.forEach((material, kind) => {
        const mine = list.filter((_, n) => Math.floor(n / 4) % 3 === kind);
        const mesh = new THREE.InstancedMesh(ball, material, mine.length);
        const one = new THREE.Object3D();
        mine.forEach(({z}, n) => { one.position.set(x, 1.0, z); one.updateMatrix(); mesh.setMatrixAt(n, one.matrix); });
        mesh.castShadow = true;
        copy.add(mesh);
        rule(mine[0].z, (share, t) => { mesh.position.y = Math.sin(t * 2.2 + x) * 0.14 + 0.1; });
      });
      copy.add(meshOf(new THREE.CylinderGeometry(0.09, 0.09, PERIOD, 6).rotateX(Math.PI / 2), materials.steel, [x, 1.0, PERIOD / 2]));
    }
    for (const hand of [-1, 1]) {
      copy.add(meshOf(slab([[-PERIOD / 2, 0], [PERIOD / 2, 0], [PERIOD / 2, 2.2], [-PERIOD / 2, 2.2]], 6, 0.3), materials.marble, [hand * 30, 0, PERIOD / 2], [0, Math.PI / 2, 0]));
      for (let z = 8; z < PERIOD; z += 24) {
        copy.add(meshOf(new THREE.CircleGeometry(6.5, 40), materials.night, [hand * 36, 16, z], [0, -hand * Math.PI / 2, 0]), meshOf(new THREE.TorusGeometry(6.6, 0.6, 10, 40), materials.marble, [hand * 35.6, 16, z], [0, Math.PI / 2, 0]));
        for (const turn of [0.5, -0.5]) copy.add(meshOf(new THREE.CylinderGeometry(0.2, 0.2, 13, 6), materials.iron, [hand * 35.8, 16, z], [turn, 0, 0]));
        column(copy, hand * 33, z + 12, 28, 1.3, materials.marble, materials.steel);
      }
      for (const z of [14, 62]) for (const off of [-1, 1]) copy.add(meshOf(tubeOf([[hand * 26, 2.2, z + off], [hand * 26, 5.4, z + off], [hand * 27.2, 6, z + off], [hand * 28.4, 4.8, z + off], [hand * 28.4, 2.4, z + off]], 0.22), materials.steel));
      for (const z of [30, 46, 78]) {
        copy.add(meshOf(slab([[-1.6, 0], [1.6, 0], [1.3, 2.4], [-1.6, 2.9]], 2.6, 0.2), materials.white, [hand * 24, 0, z], [0, hand > 0 ? Math.PI : 0, 0]),
                 meshOf(tubeOf([[hand * 23, 2.6, z - 0.9], [hand * 22.4, 4, z - 0.9], [hand * 22.4, 4, z + 0.9], [hand * 23, 2.6, z + 0.9]], 0.13), materials.steel));
      }
      for (let z = 0; z < PERIOD; z += 24) hanging(copy, hand * 15, 24, z + 8, 7, materials.tube);
    }
    sign(copy, rule, -15.5, 40);
    sign(copy, rule, 15.5, 88);
    lamp(copy, rule, 17, 24, 7);
  });

  // 3. a museum: velvet ropes before empty gilded frames, each under its own lamp, and bare plinths under glass
  make("museum", (copy, rule) => {
    const frame = (wide, high) => {
      const group = new THREE.Group();
      const bar = (long, at, turn) => group.add(meshOf(new THREE.CylinderGeometry(0.34, 0.34, long, 10), materials.gold, at, turn), meshOf(new THREE.CylinderGeometry(0.16, 0.16, long - 0.5, 8), materials.gold, [at[0] * 0.9, at[1] * 0.9, at[2] + 0.24], turn));
      bar(wide + 0.6, [0, high / 2, 0], [0, 0, Math.PI / 2]);
      bar(wide + 0.6, [0, -high / 2, 0], [0, 0, Math.PI / 2]);
      bar(high + 0.6, [wide / 2, 0, 0], [0, 0, 0]);
      bar(high + 0.6, [-wide / 2, 0, 0], [0, 0, 0]);
      for (const x of [-1, 1]) for (const y of [-1, 1]) group.add(meshOf(new THREE.TorusKnotGeometry(0.42, 0.14, 40, 8, 2, 5), materials.gold, [x * wide / 2, y * high / 2, 0.15]));
      group.add(meshOf(new THREE.TorusGeometry(0.8, 0.22, 8, 20, Math.PI), materials.gold, [0, high / 2 + 0.3, 0]));
      const painting = buildPainting(wide - 0.5, high - 0.5, Math.round(wide + high));
      painting.mesh.position.z = -0.2;
      group.add(painting.mesh);
      group.userData.react = painting.react;
      return group;
    };
    for (const hand of [-1, 1]) {
      copy.add(meshOf(slab([[-PERIOD / 2, 0], [PERIOD / 2, 0], [PERIOD / 2, 24], [-PERIOD / 2, 24]], 1), materials.wallWarm, [hand * 32, 0, PERIOD / 2], [0, Math.PI / 2, 0]));
      copy.add(meshOf(new THREE.BoxGeometry(0.9, 0.8, PERIOD), materials.gold, [hand * 31.3, 4, PERIOD / 2]));
      [[6, 7, 9, 10], [20, 10, 8, 12], [34, 6, 6, 8], [50, 11, 9, 11], [66, 7, 11, 9], [82, 9, 7, 10]].forEach(([z, wide, high, y], n) => {
        const one = frame(wide, high);
        one.position.set(hand * 31, y, z + (hand > 0 ? 5 : 0));
        one.rotation.y = -hand * Math.PI / 2;
        copy.add(one);
        rule(z, (share) => { one.rotation.z = share * (n % 2 ? 0.22 : -0.16); one.userData.react(share); });
        copy.add(meshOf(new THREE.CapsuleGeometry(0.2, wide * 0.55, 3, 8).rotateX(Math.PI / 2), materials.warm, [hand * 30, y + high / 2 + 1.6, z + (hand > 0 ? 5 : 0)]));
      });
      for (const z of [14, 62]) {
        copy.add(meshOf(turned([[0, 0], [1.7, 0], [1.7, 0.4], [1.2, 0.8], [1.1, 3.4], [1.5, 3.9], [1.6, 4.2], [0, 4.2]]), materials.marble, [hand * 16, 0, z]),
                 meshOf(turned([[1.35, 0], [1.3, 2.2], [1.0, 3.0], [0.5, 3.4], [0, 3.5]]), materials.glass, [hand * 16, 4.2, z]));
      }
    }
    rope(copy, rule, -12, 4, 12, 0xff8416);
    rope(copy, rule, 12, 20, 12, 0xff2a86);
    rope(copy, rule, -12, 36, 12, 0x22d67a);
    rope(copy, rule, 12, 52, 12, 0x2a8cff);
    rope(copy, rule, -12, 68, 12, 0xff2a86);
    rope(copy, rule, 12, 82, 12, 0xff8416);
    sign(copy, rule, 9.6, 72, 6);
    camera(copy, rule, -17, 28, 12);
  });

  // 4. a parade ground at night: tall fences, flag masts with blank pennants, banks of lamps and turnstiles
  make("parade", (copy, rule) => {
    for (const hand of [-1, 1]) {
      for (let z = 0; z < PERIOD; z += 12) {
        copy.add(meshOf(turned([[0.4, 0], [0.3, 12], [0.55, 12.4], [0, 13]]), materials.iron, [hand * 28, 0, z]));
        for (const y of [2.4, 9.4]) copy.add(meshOf(new THREE.CylinderGeometry(0.16, 0.16, 12, 8).rotateX(Math.PI / 2), materials.iron, [hand * 28, y, z + 6]));
        for (let n = 1; n < 8; n += 1) copy.add(meshOf(turned([[0.1, 0], [0.1, 9.6], [0.22, 10], [0, 10.6]], 8), materials.steel, [hand * 28, 0.6, z + n * 1.5]));
      }
      for (let z = 6; z < PERIOD; z += 24) {
        copy.add(meshOf(new THREE.CylinderGeometry(0.2, 0.4, 24, 10), materials.steel, [hand * 19, 12, z]), meshOf(new THREE.SphereGeometry(0.5, 12, 8), materials.gold, [hand * 19, 24.3, z]));
        const cloth = new THREE.PlaneGeometry(9, 3.6, 18, 4).translate(4.5, 0, 0);
        const flag = meshOf(cloth, new THREE.MeshStandardMaterial({color: hand * (z % 48 < 24 ? 1 : -1) > 0 ? 0xc02030 : 0xd8d4c8, roughness: 0.75, side: THREE.DoubleSide}), [hand * 19, 21.6, z]);
        const rest = cloth.attributes.position.array.slice();
        copy.add(flag);
        rule(z, (share, t, beat) => {
          const list = cloth.attributes.position.array;
          for (let n = 0; n < list.length; n += 3) {
            const x = rest[n];
            list[n + 1] = rest[n + 1] * (1 - x / 13) + Math.sin(t * 6 - x * 0.9) * x * 0.05;
            list[n + 2] = Math.sin(t * 7 - x * 1.1 + z) * x * (0.11 + beat * 0.04);
          }
          cloth.attributes.position.needsUpdate = true;
          cloth.computeVertexNormals();
          flag.rotation.y = hand > 0 ? Math.PI * 0.62 : Math.PI * 0.38;
        });
      }
      for (let z = 0; z < PERIOD; z += 32) {
        copy.add(meshOf(new THREE.CylinderGeometry(0.5, 0.8, 30, 10), materials.iron, [hand * 36, 15, z + 16]));
        for (let n = 0; n < 9; n += 1) copy.add(meshOf(new THREE.SphereGeometry(0.75, 14, 10), materials.tube, [hand * 35.4, 29 + Math.floor(n / 3) * 1.8, z + 14.2 + (n % 3) * 1.8]),
                                                meshOf(new THREE.TorusGeometry(0.85, 0.16, 8, 18), materials.iron, [hand * 35.2, 29 + Math.floor(n / 3) * 1.8, z + 14.2 + (n % 3) * 1.8], [0, Math.PI / 2, 0]));
      }
    }
    barrier(copy, rule, -11, 12, 0.3);
    barrier(copy, rule, 11.5, 40, -0.4);
    barrier(copy, rule, -12, 68, 0.55);
    barrier(copy, rule, 12, 88, -0.2);
    sign(copy, rule, 13, 16);
    sign(copy, rule, -13.5, 50);
    lamp(copy, rule, 10, 62);
    camera(copy, rule, -15, 84);
  });

  // 5. a runway: rows of low lights, striped cones, wind socks, and a sunset behind hills
  make("runway", (copy, rule) => {
    for (const hand of [-1, 1]) {
      for (let z = 0; z < PERIOD; z += 6) {
        copy.add(meshOf(turned([[0, 0], [0.55, 0], [0.5, 0.35], [0.2, 0.5]], 14), materials.iron, [hand * 12.5, 0, z]));
        const bulb = meshOf(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshBasicMaterial(), [hand * 12.5, 0.75, z]);
        copy.add(bulb);
        rule(z, (share, t, beat) => {
          const running = Math.max(0, Math.sin(z * 0.26 - t * 9)) ** 4;
          bulb.material.color.set(share > 0.5 ? TRAIL[(Math.floor(z / 12) + 4) % 4] : 0xffe2a0).multiplyScalar(1 + running * 2.4 + beat * 0.8);
        });
      }
      for (let z = 9; z < PERIOD; z += 16) {
        const cone = new THREE.Group();
        cone.add(meshOf(turned([[1.0, 0.2], [0.62, 1.3], [0.5, 1.7]]), materials.red), meshOf(turned([[0.5, 1.7], [0.36, 2.4]]), materials.white), meshOf(turned([[0.36, 2.4], [0.12, 3.3], [0, 3.35]]), materials.red),
                 meshOf(slab([[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]], 0.22), materials.dark, [0, 0.11, 0], [Math.PI / 2, 0, 0]));
        cone.position.set(hand * 9.6, 0, z + (hand > 0 ? 6 : 0));
        copy.add(cone);
        rule(z, (share) => { cone.rotation.z = -hand * share * 1.35; cone.position.x = hand * (9.6 + share * 2.6); });
      }
      for (let z = 20; z < PERIOD; z += 48) {
        copy.add(meshOf(new THREE.CylinderGeometry(0.2, 0.3, 13, 10), materials.white, [hand * 22, 6.5, z]));
        const sock = new THREE.Group();
        for (let n = 0; n < 5; n += 1) sock.add(meshOf(new THREE.CylinderGeometry(1.15 - (n + 1) * 0.16, 1.15 - n * 0.16, 1.2, 16, 1, true).rotateZ(-Math.PI / 2), n % 2 ? materials.white : materials.red, [0.6 + n * 1.2, 0, 0]));
        sock.position.set(hand * 22, 13, z);
        copy.add(sock);
        rule(z, (share, t) => { sock.rotation.set(0, Math.PI / 2 + Math.sin(t * 1.7 + z) * 0.25, -0.12 + Math.sin(t * 5 + z) * 0.08); });
      }
    }
    barrier(copy, rule, -17, 30, 0.7);
    barrier(copy, rule, 17, 74, -0.7);
    sign(copy, rule, 16, 36);
    sign(copy, rule, -16, 84);
    lamp(copy, rule, -18, 58);
  });

  // 6. a palace: marble columns with gold, chandeliers, wide stairs climbing away on both sides, and ropes
  make("palace", (copy, rule) => {
    for (const hand of [-1, 1]) {
      for (let z = 0; z < PERIOD; z += 16) column(copy, hand * 18, z, 27, 1.25, materials.marble, materials.gold);
      for (let n = 0; n < 9; n += 1) {
        const width = 34, y = n * 1.5;
        copy.add(meshOf(slab([[-width / 2, 0], [width / 2, 0], [width / 2, 1.1], [-width / 2, 1.1]], 2.4, 0.2), materials.marble, [hand * (24 + n * 2.2), y, 48], [0, Math.PI / 2, 0]),
                 meshOf(new THREE.CylinderGeometry(0.14, 0.14, width, 8).rotateX(Math.PI / 2), materials.gold, [hand * (22.9 + n * 2.2), y + 1.2, 48]));
      }
      for (let z = 8; z < PERIOD; z += 32) {
        const chandelier = new THREE.Group();
        for (const [r, y] of [[3.2, 0], [2.0, 1.8], [1.0, 3.2]]) {
          chandelier.add(meshOf(new THREE.TorusGeometry(r, 0.18, 8, 36).rotateX(Math.PI / 2), materials.gold, [0, y, 0]));
          for (let n = 0; n < Math.round(r * 4); n += 1) {
            const turn = n / Math.round(r * 4) * Math.PI * 2;
            chandelier.add(meshOf(new THREE.SphereGeometry(0.2, 8, 6).scale(1, 2, 1), materials.warm, [Math.cos(turn) * r, y + 0.6, Math.sin(turn) * r]),
                           meshOf(new THREE.OctahedronGeometry(0.24).scale(1, 2.2, 1), materials.glass, [Math.cos(turn) * r * 0.96, y - 0.6, Math.sin(turn) * r * 0.96]));
          }
        }
        chandelier.add(meshOf(new THREE.CylinderGeometry(0.1, 0.1, 14, 6), materials.gold, [0, 9, 0]));
        chandelier.position.set(hand * 10, 19, z);
        copy.add(chandelier);
        rule(z, (share, t) => { chandelier.rotation.z = Math.sin(t * 2.4 + z) * 0.07 * share; chandelier.rotation.y = t * 0.15; });
      }
    }
    rope(copy, rule, -11, 6, 12, 0x2a8cff);
    rope(copy, rule, 11, 26, 12, 0xff2a86);
    rope(copy, rule, -11, 54, 12, 0xff8416);
    rope(copy, rule, 11, 72, 12, 0x22d67a);
    sign(copy, rule, 8.8, 46, 6);
    lamp(copy, rule, -9.5, 82, 7);
  });

  return places;
}
