// What the scenes share: a stage with a glow, bars made of lights, sparks, and stars.
import * as THREE from "three";
import {EffectComposer} from "three/addons/postprocessing/EffectComposer.js";
import {GTAOPass} from "three/addons/postprocessing/GTAOPass.js";
import {OutputPass} from "three/addons/postprocessing/OutputPass.js";
import {RenderPass} from "three/addons/postprocessing/RenderPass.js";
import {ShaderPass} from "three/addons/postprocessing/ShaderPass.js";
import {UnrealBloomPass} from "three/addons/postprocessing/UnrealBloomPass.js";
import {SoftFocusPass} from "./soft-focus.js";

// A tall picture shows only a third of a wide one's width, so its camera sees `tallWider` times as much, but never more than this
const TALL_FOV_MOST = 95;

// Colours split at the edges on a hard hit, darker corners, a little grain
const LENS = {
  uniforms: {tDiffuse: {value: null}, split: {value: 0}, seed: {value: 0}, corner: {value: 0.9}, contrast: {value: 0}},
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float split, seed, corner, contrast; varying vec2 vUv;
    void main() {
      vec2 away = vUv - 0.5;
      vec2 shift = away * min(split, 1.0) * 0.011;
      vec3 colour = vec3(texture2D(tDiffuse, vUv + shift).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - shift).b);
      vec3 deep = clamp(colour, 0.0, 1.0);
      deep = deep * deep * (3.0 - 2.0 * deep);
      deep = mix(vec3(dot(deep, vec3(0.3, 0.59, 0.11))), deep, 1.12);
      colour = mix(colour, deep, contrast);
      colour *= 1.0 - corner * dot(away, away);
      float grain = fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor = vec4(colour + grain * 0.018, 1.0);
    }`,
};

// A shader's sum can end in "not a number" or without end on one graphics card and not on another. The glow spreads such a pixel over the whole
// picture, which turns black for as long as the pixel is seen. So each one takes the colour of its good neighbours before the glow is laid on.
export const REPAIR = {
  uniforms: {tDiffuse: {value: null}},
  vertexShader: LENS.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    bool isBad(vec4 one) { return any(isnan(one)) || any(isinf(one)) || !(dot(abs(one.rgb), vec3(1.0)) < 1.5e5); }
    void main() {
      vec4 colour = texture2D(tDiffuse, vUv);
      if (isBad(colour)) {
        vec3 sum = vec3(0.0); float count = 0.0;
        ivec2 last = textureSize(tDiffuse, 0) - 1, here = ivec2(gl_FragCoord.xy);
        for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
          vec4 beside = texelFetch(tDiffuse, clamp(here + ivec2(x, y), ivec2(0), last), 0);
          if (!isBad(beside)) { sum += beside.rgb; count += 1.0; }
        }
        colour = vec4(sum / max(count, 1.0), 1.0);
      }
      gl_FragColor = colour;
    }`,
};

// Darkens the places where solid parts stand close to each other or to the ground. Fire, smoke and lights have no solid side, so they are left out.
function buildContactShade(scene, camera, size, radius) {
  const pass = new GTAOPass(scene, camera, size.x, size.y);
  pass.updateGtaoMaterial({radius, distanceExponent: 1.4, thickness: radius, scale: 1.3, samples: 16});
  pass._overrideVisibility = () => scene.traverse((part) => {
    if (!part.visible || !(part.isPoints || part.isLine || part.material?.transparent)) return;
    part.visible = false;
    pass._visibilityCache.push(part);
  });
  // The pass only measures. The shade is laid on here, and not on what shines, so no part behind a fire draws dark lines over it
  pass.output = GTAOPass.OUTPUT.Off;
  pass.needsSwap = false;
  const lay = new ShaderPass({
    uniforms: {tDiffuse: {value: null}, shade: {value: null}},
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D tDiffuse, shade; varying vec2 vUv;
      void main() {
        vec4 colour = texture2D(tDiffuse, vUv);
        float shine = smoothstep(0.35, 0.85, max(colour.r, max(colour.g, colour.b)));
        gl_FragColor = vec4(colour.rgb * mix(texture2D(shade, vUv).r, 1.0, shine), colour.a);
      }`});
  lay.uniforms.shade.value = pass.pdRenderTarget.texture;

  return [pass, lay];
}

// `contactShade`: how far, in the scene's own measure, a part darkens what is beside it; 0 is none. `corner`: how much darker the corners are than the middle.
// `hasFocus`: the stage gets `setFocus({focus, much})` of kit/soft-focus.js, which the scene calls before it renders a moment
export function buildStage(renderer, {fov = 60, glow = 0.7, glowRadius = 0.6, glowFrom = 0.55, background = 0x000000, tallWider = 1.45, contrast = 0, contactShade = 0, corner = 0.9, hasFocus = false} = {}) {
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  const camera = new THREE.PerspectiveCamera(fov, size.x / size.y, 0.1, 900);
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4});
  if (hasFocus) target.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.FloatType);
  const composer = new EffectComposer(renderer, target), softFocus = hasFocus ? new SoftFocusPass(camera, size.x / size.y) : null;
  const bloom = new UnrealBloomPass(size, glow, glowRadius, glowFrom);
  const lens = new ShaderPass(LENS);
  lens.uniforms.contrast.value = contrast;
  lens.uniforms.corner.value = corner;
  composer.addPass(new RenderPass(scene, camera));
  if (softFocus) composer.addPass(softFocus);
  if (contactShade > 0) for (const pass of buildContactShade(scene, camera, size, contactShade)) composer.addPass(pass);
  composer.addPass(new ShaderPass(REPAIR));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(lens);

  return {scene, camera, bloom, isTall, setFocus: (lens_) => softFocus?.setFocus(lens_), render(t, split = 0) {
    lens.uniforms.split.value = split;
    lens.uniforms.seed.value = (t * 60) % 97;
    const sceneFov = camera.fov;
    if (isTall) camera.fov = Math.min(TALL_FOV_MOST, sceneFov * tallWider);
    camera.updateProjectionMatrix();
    composer.render();
    camera.fov = sceneFov;
  }};
}

// Many bars, each a stack of lights like a real equalizer. `set` places one: its foot, its size, its turn, and its colour by a share 0 to 1.
export function buildBars(count, {lowColour, midColour, highColour, step = 0.6, fullHeight = 12, fogColour = 0x000000, fogNear = 1e5, fogFar = 2e5, gap = 0.22, windows = 0}) {    // `windows`: so many beside each other on each floor of a tower
  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const heightList = new Float32Array(count);
  const shineList = new Float32Array(count).fill(1);
  geometry.setAttribute("aHeight", new THREE.InstancedBufferAttribute(heightList, 1));
  geometry.setAttribute("aShine", new THREE.InstancedBufferAttribute(shineList, 1));
  const colour = (value) => ({value: new THREE.Color(value)});
  const material = new THREE.ShaderMaterial({
    uniforms: {low: colour(lowColour), mid: colour(midColour), high: colour(highColour), fog: colour(fogColour), step_: {value: step},
               full: {value: fullHeight}, near_: {value: fogNear}, far_: {value: fogFar}, gap: {value: gap}, boost: {value: 1}, windows: {value: windows}},
    vertexShader: `attribute float aHeight, aShine; varying float vHigh, vShine, vFar; flat varying float vSeed; varying vec3 vNormal_; varying vec2 vUv;
      void main() {
        vHigh = position.y * aHeight; vShine = aShine; vNormal_ = normal; vUv = uv; vSeed = float(gl_InstanceID);
        vec4 place = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vFar = -place.z; gl_Position = projectionMatrix * place;
      }`,
    fragmentShader: `uniform vec3 low, mid, high, fog; uniform float step_, full, near_, far_, gap, boost, windows; flat varying float vSeed;
      varying float vHigh, vShine, vFar; varying vec3 vNormal_; varying vec2 vUv;
      float chance2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance2(i), chance2(i + vec2(1, 0)), f.x), mix(chance2(i + vec2(0, 1)), chance2(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float share = clamp(vHigh / full, 0.0, 1.0);
        vec3 colour = share < 0.5 ? mix(low, mid, share * 2.0) : mix(mid, high, share * 2.0 - 1.0);
        float side = abs(vNormal_.y) > 0.5 ? 1.15 : abs(vNormal_.x) > 0.5 ? 0.4 : 0.85;
        float soft = fwidth(vHigh / step_) * 1.2;
        float at = fract(vHigh / step_);
        float lit = abs(vNormal_.y) > 0.5 ? 1.0 : smoothstep(gap - soft, gap + soft, at) * (1.0 - smoothstep(1.0 - soft, 1.0, at));
        lit = mix(lit, 1.0 - gap, clamp(soft * 1.4 - 0.4, 0.0, 1.0));
        if (windows > 0.0) {
          vec2 pane = vec2(vUv.x * windows, vHigh / step_);
          float wide = fwidth(pane.x) * 1.2;
          float beside = smoothstep(0.16 - wide, 0.16 + wide, fract(pane.x)) * (1.0 - smoothstep(0.84 - wide, 0.84 + wide, fract(pane.x)));
          float one = fract(sin(dot(floor(pane) + vSeed * 3.7, vec2(12.9898, 78.233))) * 43758.5453);
          lit = abs(vNormal_.y) > 0.5 ? 0.12 : lit * mix(beside, 0.6, clamp(wide * 1.5, 0.0, 1.0)) * mix(0.1, 1.7, step(0.3, one)) * (0.6 + one * 0.7);
        }
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.0, 0.12, 1.0 - vUv.x);
        if (windows > 0.0) edge = 1.0;
        colour *= (0.05 + lit * (0.55 + 0.45 * edge) * side * (0.6 + share * 0.6)) * min(vShine * boost, 1.5);
        if (windows > 0.0) {    // a front of dirty concrete: ribs between the windows, a ledge every eighth floor, burnt holes that still glow
          vec2 wall = vec2(vUv.x * 8.0, vHigh);
          float dirt = grain2(wall * vec2(0.9, 0.12) + vSeed * 5.0) * 0.6 + grain2(wall * 1.7 + vSeed) * 0.4;
          float rib = smoothstep(0.3, 0.5, abs(fract(vUv.x * windows * 0.5) - 0.5));
          float ledge = smoothstep(0.86, 0.9, fract(vHigh / (step_ * 8.0)));
          vec3 concrete = vec3(0.13, 0.1, 0.105) * side * (0.35 + dirt * 0.9) * (0.75 + rib * 0.4 + ledge * 0.6);
          vec2 block = floor(vec2(vUv.x * windows * 0.5, vHigh / (step_ * 2.0)));    // whole windows are blown out, so a hole has straight edges
          float hurt = grain2(block * vec2(0.42, 0.3) + vSeed * 9.1) + (chance2(block + vSeed) - 0.5) * 0.3;
          float hole = step(0.86, hurt);
          float soot = smoothstep(0.55, 0.9, grain2(wall * vec2(0.36, 0.1) + vSeed * 9.1));
          colour = mix(concrete + colour * (1.0 - ledge), vec3(0.012, 0.008, 0.008), hole * 0.9) * (1.0 - soot * 0.5);
          colour += vec3(1.0, 0.26, 0.04) * hole * pow(grain2(wall * vec2(1.3, 0.7) + vSeed), 2.0) * 0.5 * (0.4 + vShine * 0.5);
        }
        gl_FragColor = vec4(mix(colour, fog, smoothstep(near_, far_, vFar)), 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  const place = new THREE.Object3D();
  mesh.set = (index, x, y, z, width, height, depth, {turnX = 0, turnY = 0, turnZ = 0, shine = 1} = {}) => {
    place.position.set(x, y, z);
    place.rotation.set(turnX, turnY, turnZ);
    place.scale.set(width, Math.max(height, 0.02), depth);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
    heightList[index] = height;
    shineList[index] = shine;
  };
  mesh.finish = () => {
    mesh.instanceMatrix.needsUpdate = true;
    geometry.attributes.aHeight.needsUpdate = true;
    geometry.attributes.aShine.needsUpdate = true;
  };

  return mesh;
}

// Sparks of all the song's hits at once: each flies by a formula from its moment on, so any moment can be drawn without the ones before.
// `eventList` holds {t, x, y, z, colour, count, speed, life, size}; `drag` slows them, `fall` pulls them down.
export function buildSparks(eventList, random, {drag = 2.2, fall = 0, drift = [0, 0, 0]} = {}) {
  const total = eventList.reduce((sum, event) => sum + event.count, 0) || 1;
  const attributeDict = {position: [3, new Float32Array(total * 3)], aSpeed: [3, new Float32Array(total * 3)], aColour: [3, new Float32Array(total * 3)],
                         aTime: [3, new Float32Array(total * 3)]};
  const colour = new THREE.Color();
  let index = 0;
  for (const event of eventList) {
    for (let number = 0; number < event.count; number += 1, index += 1) {
      const turn = random() * Math.PI * 2;
      const up = random() * 2 - 1;
      const speed = event.speed * (0.25 + 0.75 * Math.cbrt(random()));
      const flat = Math.sqrt(1 - up * up);
      attributeDict.position[1].set([event.x, event.y, event.z], index * 3);
      attributeDict.aSpeed[1].set([Math.cos(turn) * flat * speed, up * speed * (event.lift ?? 1), Math.sin(turn) * flat * speed], index * 3);
      colour.set(event.colour).offsetHSL((random() - 0.5) * 0.08, 0, (random() - 0.3) * 0.25);
      attributeDict.aColour[1].set([colour.r, colour.g, colour.b], index * 3);
      attributeDict.aTime[1].set([event.t, event.life * (0.5 + random() * 0.5), (event.size ?? 1) * (0.5 + random())], index * 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, [size, list]] of Object.entries(attributeDict)) geometry.setAttribute(name, new THREE.BufferAttribute(list, size));
  const material = new THREE.ShaderMaterial({
    uniforms: {now: {value: 0}, drag: {value: drag}, fall: {value: fall}, drift: {value: new THREE.Vector3(...drift)}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aSpeed, aColour, aTime; uniform float now, drag, fall; uniform vec3 drift; varying vec3 vColour; varying float vShine;
      void main() {
        float age = now - aTime.x; float share = age / aTime.y;
        vec3 place = position + aSpeed * (1.0 - exp(-drag * age)) / drag + drift * age - vec3(0.0, fall * age * age * 0.5, 0.0);
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        bool alive = age >= 0.0 && share < 1.0;
        vShine = alive ? pow(1.0 - share, 1.5) : 0.0; vColour = aColour;
        gl_Position = alive ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = clamp(aTime.z * 260.0 / -seen.z, 1.0, 60.0);
      }`,
    fragmentShader: `varying vec3 vColour; varying float vShine;
      void main() {
        float away = length(gl_PointCoord - 0.5) * 2.0;
        float shape = smoothstep(1.0, 0.0, away);
        gl_FragColor = vec4(vColour * vShine * (shape * shape * 2.2 + smoothstep(0.35, 0.0, away) * 1.5), 1.0);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.show = (t) => { material.uniforms.now.value = t; };

  return points;
}

// Stars in a box around the camera. `move` flies through them; those that pass come back far ahead.
export function buildStars(count, random, {spread = 160, depth = 400, size = 1.2, colour = 0xbfd6ff} = {}) {
  const list = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) list.set([(random() - 0.5) * spread * 2, (random() - 0.5) * spread * 1.4, -random() * depth], index * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(list, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: {way: {value: 0}, depth: {value: depth}, size: {value: size}, colour: {value: new THREE.Color(colour)}, shine: {value: 1}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float way, depth, size; varying float vShine;
      void main() {
        vec3 place = position; place.z = -mod(-place.z - way, depth);
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        vShine = smoothstep(depth, depth * 0.6, -seen.z) * (0.4 + 0.6 * fract(position.x * 7.13));
        gl_Position = projectionMatrix * seen; gl_PointSize = clamp(size * 200.0 / -seen.z, 1.2, 9.0);
      }`,
    fragmentShader: `uniform vec3 colour; uniform float shine; varying float vShine;
      void main() { float soft = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(colour * vShine * soft * shine, 1.0); }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.move = (way, shine = 1) => { material.uniforms.way.value = way; material.uniforms.shine.value = shine; };

  return points;
}

// A shape that only shines: for lasers, engines, rings and flashes
export const buildLight = (colour, opacity = 1) => new THREE.MeshBasicMaterial({color: colour, transparent: true, opacity, depthWrite: false,
                                                                                blending: THREE.AdditiveBlending, side: THREE.DoubleSide});
