// A city at night: the lit windows of its towers are the equalizer, the water mirrors them, fireworks burst on the snares, and lightning
// strikes at the drop.
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {clamp, mix} from "../kit/song.js";
import {buildLight, buildSparks, buildStage} from "../kit/stage.js";

const FRONT = 54;            // towers of the front row, each one band
const BACK = 90;
const WINDOW = 1.15;

function buildTowers(count, front) {
  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const attributeDict = {aSize: 3, aLevel: 1, aSeed: 1};
  for (const [name, size] of Object.entries(attributeDict)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * size), size));
  const material = new THREE.ShaderMaterial({
    uniforms: {flash: {value: 0}, t: {value: 0}, front: {value: front ? 1 : 0}},
    vertexShader: `attribute vec3 aSize; attribute float aLevel, aSeed; varying vec3 at, side, size; varying float level, seed;
      void main() { at = position * aSize; side = normal; size = aSize; level = aLevel; seed = aSeed; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float flash, t, front; varying vec3 at, side, size; varying float level, seed;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed * 37.7) * 43758.5453); }
      void main() {
        vec2 wall = abs(side.x) > 0.5 ? vec2(at.z + size.z * 0.5, at.y) : vec2(at.x + size.x * 0.5, at.y);
        vec2 cell = floor(wall / ${WINDOW.toFixed(2)}), inside = fract(wall / ${WINDOW.toFixed(2)});
        float pane = step(0.2, inside.x) * step(inside.x, 0.8) * step(0.22, inside.y) * step(inside.y, 0.78);
        float share = at.y / size.y;
        float lit = step(share, level) * step(0.12, chance(cell));
        float home = step(0.93, chance(cell + 3.0)) * 0.35;
        vec3 low = vec3(0.1, 0.55, 1.0), mid = vec3(0.85, 0.25, 1.0), high = vec3(1.0, 0.62, 0.15);
        vec3 colour = share < 0.5 ? mix(low, mid, share * 2.0) : mix(mid, high, share * 2.0 - 1.0);
        float top = smoothstep(0.06, 0.0, abs(share - level)) * lit;
        vec3 body = vec3(0.012, 0.016, 0.035) + vec3(0.35, 0.42, 0.6) * flash * (abs(side.x) > 0.5 ? 0.3 : 0.75);
        if (abs(side.y) > 0.5) { gl_FragColor = vec4(body * 1.5, 1.0); return; }
        vec3 light = colour * lit * (1.0 + top * 1.8) + vec3(1.0, 0.75, 0.42) * home;
        gl_FragColor = vec4(body + light * pane * mix(0.26, 1.0, front), 1.0);
      }`});
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;

  return mesh;
}

// One stroke of lightning: a jagged way down, with arms
function buildBolt(random, x, z) {
  const bolt = new THREE.Group();
  const draw = (start, end, wide, arms) => {
    const pointList = Array.from({length: 15}, (_, place) => {
      const share = place / 14;
      const loose = Math.sin(share * Math.PI) * 7 + 0.4;
      return new THREE.Vector3(mix(start.x, end.x, share) + (random() - 0.5) * loose, mix(start.y, end.y, share), mix(start.z, end.z, share));
    });
    const line = new THREE.CatmullRomCurve3(pointList, false, "catmullrom", 0.05);
    bolt.add(new THREE.Mesh(new THREE.TubeGeometry(line, 80, wide, 5), new THREE.MeshBasicMaterial({color: new THREE.Color(3, 3.4, 4.6)})));
    for (let arm = 0; arm < arms; arm += 1) {
      const root = pointList[3 + Math.floor(random() * 8)];
      draw(root, new THREE.Vector3(root.x + (random() - 0.5) * 60, root.y - 14 - random() * 22, root.z), wide * 0.45, 0);
    }
  };
  draw(new THREE.Vector3(x + 14, 125, z), new THREE.Vector3(x, 30, z), 0.42, 5);

  return bolt;
}

export function buildCity({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 46, glow: 0.55, glowRadius: 0.5, glowFrom: 0.6});
  const {scene, camera} = stage;
  scene.background = null;

  // The sky
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(900, 800), new THREE.ShaderMaterial({
    uniforms: {t: {value: 0}, flash: {value: 0}, loud: {value: 0}},
    vertexShader: "varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t, flash, loud; varying vec2 at;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      // For the stars: chance() repeats along slanted lines when only its highest values are kept, and they stood in dotted rows
      float scatter(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float up = clamp((at.y + 60.0) / 180.0, 0.0, 1.0);
        vec3 colour = mix(vec3(0.16, 0.045, 0.2), vec3(0.008, 0.012, 0.05), pow(up, 0.55)) * (0.8 + loud * 0.5);
        vec2 p = at * 0.017 + vec2(t * 0.02, 0.0);
        float cloud = soft(p) * 0.55 + soft(p * 2.1 + 5.0) * 0.3 + soft(p * 4.3) * 0.15;
        float veil = smoothstep(0.42, 0.8, cloud);
        vec2 star = floor(at * 1.1);
        colour += step(0.9965, scatter(star)) * smoothstep(0.5, 0.0, length(fract(at * 1.1) - 0.5)) * (1.0 - veil) * (0.5 + 0.5 * sin(t * 3.0 + scatter(star + 1.0) * 40.0));
        colour += veil * (vec3(0.035, 0.025, 0.06) + vec3(0.55, 0.6, 0.95) * flash);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  sky.position.set(0, 60, -190);
  scene.add(sky);

  // The towers. The low sounds stand in the middle of the front row
  const front = buildTowers(FRONT, true);
  const back = buildTowers(BACK, false);
  scene.add(front, back);
  const place = new THREE.Object3D();
  const build = (mesh, count, row) => {
    for (let index = 0; index < count; index += 1) {
      const middle = 1 - Math.abs((index / (count - 1)) * 2 - 1);
      const wide = WINDOW * (row ? 4 + Math.floor(random() * 4) : 3 + Math.floor(random() * 2));
      const tall = WINDOW * Math.round(row ? 14 + random() * 26 + middle * 14 : 15 + random() * 17 + middle * 22);
      place.position.set(((index - (count - 1) / 2)) * 5.05 + (random() - 0.5) * (row ? 3 : 0.6), 0.5, row ? -42 - random() * 45 : -random() * 6);
      place.scale.set(wide, tall, wide);
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
      mesh.geometry.attributes.aSize.setXYZ(index, wide, tall, wide);
      mesh.geometry.attributes.aSeed.setX(index, random());
    }
  };
  build(front, FRONT, 0);
  build(back, BACK, 1);
  const quay = new THREE.Mesh(new THREE.BoxGeometry(600, 0.8, 30), new THREE.MeshBasicMaterial({color: 0x05060c}));
  quay.position.set(0, 0.2, -8);
  scene.add(quay);

  // The water
  const water = new Reflector(new THREE.PlaneGeometry(900, 200), {textureWidth: 1920, textureHeight: 1080, clipBias: 0.003, multisample: 4, shader: {
    name: "water", uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, t: {value: 0}, rough: {value: 0}},
    vertexShader: "uniform mat4 textureMatrix; varying vec4 spot; varying vec3 at; void main() { spot = textureMatrix * vec4(position, 1.0); at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D tDiffuse; uniform float t, rough; varying vec4 spot; varying vec3 at;
      void main() {
        float wave = sin(at.y * 2.3 + t * 2.1 + sin(at.x * 0.35 + t) * 1.4) + sin(at.y * 5.1 - t * 3.0 + at.x * 0.22) * 0.5 + sin(at.x * 1.1 + at.y * 1.7 + t * 1.6) * 0.4;
        vec2 uv = spot.xy / spot.w;
        float loose = 0.0016 + rough * 0.004;
        vec3 colour = texture2D(tDiffuse, uv + vec2(wave * loose, wave * loose * 1.6)).rgb * 0.5 + texture2D(tDiffuse, uv + vec2(-wave * loose, wave * loose * 3.4)).rgb * 0.3;
        gl_FragColor = vec4(colour * vec3(0.72, 0.85, 1.0) + vec3(0.002, 0.005, 0.014), 1.0);
      }`}});
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0, 106);
  scene.add(water);

  // Fireworks, and the rocket that climbs before each
  const paint = [0xff4d6d, 0xffc53d, 0x5dffb0, 0x59b8ff, 0xd67bff];
  const rocketList = song.pickHits(song.snares, 0.55, 0.45).map((hit, number) => ({t: hit.t, x: (number % 2 ? 1 : -1) * (8 + random() * 58), y: 66 + random() * 22, z: -30, colour: paint[number % 5], strong: hit.s}));
  const show = buildSparks(rocketList.flatMap((rocket) => [
    {...rocket, count: Math.round(420 + rocket.strong * 320), speed: 74, life: 2.4, size: 6.5},
    {...rocket, colour: 0xffffff, count: 90, speed: 30, life: 0.8, size: 7}]), random, {drag: 2.7, fall: 9});
  scene.add(show);
  const tailList = Array.from({length: 5}, () => {
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.02, 9, 6), buildLight(0xffd9a0, 0.9));
    scene.add(tail);
    return tail;
  });
  const strikeList = song.drops.flatMap((drop) => [0, 0.42, 0.95, 1.7].map((later, number) => {
    const bolt = buildBolt(random, [-22, 34, -58, 8][number], -60);
    scene.add(bolt);
    return {t: drop + later, bolt};
  }));

  return {draw(t, now) {
    // 1. The windows
    const level = front.geometry.attributes.aLevel;
    for (let index = 0; index < FRONT; index += 1) {
      const share = Math.abs((index / (FRONT - 1)) * 2 - 1);
      level.setX(index, clamp(0.05 + song.bandAt(t, 0.01 + share * 0.94) ** 1.15 * 1.02));
    }
    level.needsUpdate = true;
    const far = back.geometry.attributes.aLevel;
    for (let index = 0; index < BACK; index += 1) far.setX(index, clamp(0.12 + song.bandAt(t - 0.12, ((index * 37) % BACK) / BACK) * 0.9));
    far.needsUpdate = true;

    // 2. The lightning flickers twice, then goes out
    let flash = 0;
    for (const strike of strikeList) {
      const age = t - strike.t;
      const shine = age >= 0 && age < 0.42 ? (age < 0.07 || (age > 0.12 && age < 0.2) ? 1 : Math.max(0, 0.45 - age)) : 0;
      strike.bolt.visible = shine > 0.12;
      flash = Math.max(flash, shine);
    }
    for (const mesh of [front, back]) mesh.material.uniforms.flash.value = flash;
    sky.material.uniforms.flash.value = flash;
    sky.material.uniforms.t.value = t;
    sky.material.uniforms.loud.value = now.loud;

    // 3. The fireworks
    show.show(t);
    const climbList = rocketList.filter((rocket) => rocket.t > t && rocket.t - t < 0.75).slice(0, tailList.length);
    tailList.forEach((tail, number) => {
      const rocket = climbList[number];
      tail.visible = Boolean(rocket);
      if (!rocket) return;
      const left = (rocket.t - t) / 0.75;
      tail.position.set(rocket.x + Math.sin(left * 9) * 0.5, rocket.y * (1 - left ** 1.8) - 4, rocket.z);
      tail.material.opacity = 0.9 * (1 - left * 0.4);
    });
    water.material.uniforms.t.value = t;
    water.material.uniforms.rough.value = now.bass;

    // 4. The camera glides along the water, near it while the song is quiet
    const glide = Math.sin(t * 0.13 + 0.6) * 34;
    camera.position.set(glide, 9 + Math.sin(t * 0.19) * 4 + now.intensity * 6, 104 - now.intensity * 8 - now.drop * 7);
    camera.lookAt(glide * 0.35, 30 + now.drop * 5, -10);
    camera.rotation.z += Math.sin(t * 0.21) * 0.02;
    stage.render(t, now.drop * 0.8 + now.kick * 0.12);
  }};
}
