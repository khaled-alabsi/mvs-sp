// What lies outside the room, new with each part: a grey courtyard, the roofs of a night city, a sea of cloud, a sky of slow oil and a
// field of stars drawn by sound waves. The house the room belongs to stands below it.
import * as THREE from "three";
import {ROOM, buildCanvas, buildGlow, chanceOf, textureOf} from "./oneroom-room.js";

export const WORLDS = ["courtyard", "roofs", "cloud", "oil", "stars"];

const SKY = `
uniform float time, kick, world, blend, before;
varying vec3 way;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
float soft(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1) * 0.29 + noise(p * 4.3) * 0.16; }
vec3 sky(float kind, vec3 d) {
  float up = clamp(d.y, -1.0, 1.0), around = atan(d.x, d.z);
  float across = d.x * 2.6 + d.z * 1.3;          // runs on round the sky without a seam
  vec2 p = vec2(across, up * 4.0 + d.z * 1.1);
  if (kind < 0.5) return mix(vec3(0.36, 0.40, 0.44), vec3(0.62, 0.68, 0.74), soft(p * 1.3 + vec2(time * 0.03, 0.0))) * (0.8 + up * 0.25);
  if (kind < 1.5) { vec3 c = mix(vec3(0.55, 0.28, 0.36), vec3(0.07, 0.09, 0.26), smoothstep(-0.05, 0.5, up));
    vec2 cell = floor(p * 26.0); float star = step(0.992, hash(cell)) * smoothstep(0.1, 0.4, up);
    return c + star * (0.5 + 0.5 * sin(time * 3.0 + hash(cell + 3.0) * 6.0)) + soft(p * 1.5 - vec2(time * 0.02, 0.0)) * 0.08; }
  if (kind < 2.5) { vec3 c = mix(vec3(1.0, 0.72, 0.52), vec3(0.22, 0.44, 0.78), smoothstep(-0.05, 0.55, up));
    float cloud = smoothstep(0.45, 0.85, soft(vec2(across * 2.0 + time * 0.02, up * 12.0)));
    float sea = smoothstep(0.08, -0.12, up);
    vec3 white = mix(vec3(0.62, 0.55, 0.72), vec3(1.0, 0.88, 0.78), soft(vec2(across * 3.5 - time * 0.05, up * 22.0 + d.z * 6.0)));
    return mix(c + cloud * 0.16 * smoothstep(0.4, 0.0, up), white, sea); }
  if (kind < 3.5) { vec2 q = p * 0.9;
    q += 1.3 * vec2(soft(q + time * 0.06), soft(q.yx + 4.0 - time * 0.05));
    q += 0.8 * vec2(soft(q * 1.7 - time * 0.04), soft(q * 1.7 + 9.0));
    float v = soft(q * 1.2);
    vec3 c = mix(vec3(0.12, 0.34, 0.45), vec3(0.85, 0.30, 0.38), smoothstep(0.3, 0.52, v));
    c = mix(c, vec3(0.98, 0.68, 0.22), smoothstep(0.52, 0.66, v));
    c = mix(c, vec3(0.45, 0.28, 0.70), smoothstep(0.66, 0.82, v));
    return c * (0.9 + 0.2 * soft(q * 6.0)); }
  vec3 c = mix(vec3(0.14, 0.11, 0.30), vec3(0.04, 0.07, 0.18), abs(up));
  for (int i = 0; i < 7; i++) { float n = float(i);
    float wave = up - (n - 2.0) * 0.13 - sin(around * (3.0 + n) + time * (0.3 + n * 0.07)) * (0.035 + kick * 0.03);
    float bead = 0.4 + 0.6 * smoothstep(0.55, 1.0, sin(around * (55.0 + n * 9.0) - time * 2.0 + n));
    c += (0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + n * 0.9)) * exp(-abs(wave) * 170.0) * bead; }
  return c + step(0.995, hash(floor(p * 40.0))) * 0.7;
}
void main() {
  vec3 d = normalize(way);
  vec3 c = sky(world, d);
  if (blend < 1.0) c = mix(sky(before, d), c, blend);
  gl_FragColor = vec4(c * (1.0 + kick * 0.07), 1.0);
  #include <colorspace_fragment>
}`;

// The face of a house at night or by day, with windows that can be lit
function facadeCanvas(seed, wall) {
  const canvas = buildCanvas(256, 512);
  const lit = buildCanvas(256, 512);
  const [context, light] = [canvas.getContext("2d"), lit.getContext("2d")];
  context.fillStyle = wall;
  context.fillRect(0, 0, 256, 512);
  light.fillStyle = "#000";
  light.fillRect(0, 0, 256, 512);
  for (let number = 0; number < 1500; number += 1) {
    context.fillStyle = number % 2 ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.07)";
    context.fillRect(chanceOf(number, seed) * 256, chanceOf(number, seed + 1) * 512, 7, 3);
  }
  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      const [x, y] = [28 + column * 80, 24 + row * 70];
      context.fillStyle = "#d9d0bc";
      context.fillRect(x - 5, y - 5, 50, 56);
      context.fillStyle = "#2b3440";
      context.fillRect(x, y, 40, 46);
      context.fillStyle = "#d9d0bc";
      context.fillRect(x + 18, y, 4, 46);
      if (chanceOf(row * 3 + column, seed + 2) > 0.55) {
        light.fillStyle = ["#ffc56a", "#ffdca0", "#9fd0ff", "#ffa860"][(row + column + seed) % 4];
        light.fillRect(x, y, 18, 46);
        light.fillRect(x + 22, y, 18, 46);
      }
    }
  }
  return {canvas, lit};
}

export function buildOutside(scene, glow) {
  const uniforms = {time: {value: 0}, kick: {value: 0}, world: {value: 0}, before: {value: 0}, blend: {value: 1}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 32), new THREE.ShaderMaterial({uniforms, side: THREE.BackSide, depthWrite: false, vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: SKY}));
  dome.frustumCulled = false;
  dome.renderOrder = -1;                                           // drawn first, so it never paints over something farther than itself
  scene.add(dome);
  const groups = Object.fromEntries(WORLDS.map((name) => [name, new THREE.Group()]));
  Object.values(groups).forEach((group) => scene.add(group));
  const GROUND = -17;

  const walls = [["#8d8b86", 3], ["#a2785f", 11], ["#6f7f86", 23], ["#98917c", 37]].map(([colour, seed]) => {
    const {canvas, lit} = facadeCanvas(seed, colour);
    return new THREE.MeshStandardMaterial({map: textureOf(canvas), emissiveMap: textureOf(lit), emissive: "#ffffff", emissiveIntensity: 0.9, roughness: 0.9});
  });
  const slate = new THREE.MeshStandardMaterial({color: "#4a4652", roughness: 0.7});
  const brick = new THREE.MeshStandardMaterial({color: "#8a4a38", roughness: 0.9});
  const gable = (wide, rise, deep) => {
    const shape = new THREE.Shape([new THREE.Vector2(-wide / 2 - 0.2, 0), new THREE.Vector2(wide / 2 + 0.2, 0), new THREE.Vector2(0, rise)]);
    return new THREE.ExtrudeGeometry(shape, {depth: deep + 0.3, bevelEnabled: false}).translate(0, 0, -(deep + 0.3) / 2);
  };
  function house(parent, x, z, wide, high, deep, number, roofed = true) {
    const made = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep), walls[number % 4]);
    body.position.y = high / 2;
    made.add(body);
    if (roofed) {
      const roof = new THREE.Mesh(gable(wide, 1.2 + chanceOf(number, 4) * 2, deep), slate);
      roof.position.y = high;
      made.add(roof);
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.2, 8), brick);
      chimney.position.set(wide * 0.28, high + 1.3, deep * 0.2);
      made.add(chimney);
    }
    made.position.set(x, GROUND, z);
    made.rotation.y = (chanceOf(number, 5) - 0.5) * 0.5;
    parent.add(made);
    return made;
  }

  // The house the room sits on: its walls up to the floor of the room
  const home = new THREE.Group();
  scene.add(home);
  const own = house(home, 0, 0, ROOM.half * 2 + 0.5, -GROUND - 0.55, ROOM.half * 2 + 0.5, 0, false);
  own.rotation.y = 0;
  // The ground of the town: wet streets between dark yards, lamps along them
  const [town, lamps] = [buildCanvas(1024, 1024), buildCanvas(1024, 1024)];
  {
    const [context, light] = [town.getContext("2d"), lamps.getContext("2d")];
    context.fillStyle = "#4a4641";
    context.fillRect(0, 0, 1024, 1024);
    light.fillStyle = "#000";
    light.fillRect(0, 0, 1024, 1024);
    for (let number = 0; number < 1400; number += 1) {
      context.fillStyle = ["#5a4a40", "#3c4238", "#55504a", "#35333a"][number % 4];
      context.fillRect(chanceOf(number, 91) * 1024, chanceOf(number, 92) * 1024, 10 + chanceOf(number, 93) * 40, 10 + chanceOf(number, 94) * 30);
    }
    for (let street = 0; street < 14; street += 1) {
      const from = [chanceOf(street, 95) * 1024, 0];
      const to = [chanceOf(street, 96) * 1024, 1024];
      context.save();
      context.translate(512, 512);
      context.rotate(street % 2 ? Math.PI / 2 : 0);
      context.translate(-512, -512);
      context.strokeStyle = "#2a2c34";
      context.lineWidth = 13;
      context.beginPath();
      context.moveTo(...from);
      context.lineTo(...to);
      context.stroke();
      context.restore();
      light.save();
      light.translate(512, 512);
      light.rotate(street % 2 ? Math.PI / 2 : 0);
      light.translate(-512, -512);
      light.fillStyle = "#ffcb7a";
      for (let step = 0.02; step < 1; step += 0.045) light.fillRect(from[0] + (to[0] - from[0]) * step, step * 1024, 4, 4);
      light.restore();
    }
  }
  const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 48), new THREE.MeshStandardMaterial({map: textureOf(town), emissiveMap: textureOf(lamps), emissive: "#ffffff", roughness: 0.6}));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND;
  home.add(ground);

  // The courtyard: houses close on two sides, their windows going on; one with a dancing shadow
  for (let number = 0; number < 9; number += 1) {
    const x = -22 + number * 5.6;
    house(groups.courtyard, x, -17 - (number % 2) * 1.5, 5.4, 18 + chanceOf(number, 1) * 6, 4, number);
    if (number < 5) house(groups.courtyard, -18 - (number % 2), -12 + number * 6, 4, 17 + chanceOf(number, 2) * 5, 5.6, number + 2);
  }
  const shadow = buildCanvas(128, 160);
  const shadowTexture = textureOf(shadow);
  const neighbour = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.25), new THREE.MeshBasicMaterial({map: shadowTexture}));
  neighbour.position.set(1.6, 2.6, -14.4);
  groups.courtyard.add(neighbour);
  function dance(beat) {
    const context = shadow.getContext("2d");
    context.fillStyle = "#ffcf7a";
    context.fillRect(0, 0, 128, 160);
    const swing = Math.sin(beat * Math.PI);
    context.strokeStyle = context.fillStyle = "#4a2a1a";
    context.lineCap = "round";
    context.lineWidth = 16;
    const line = (points) => {
      context.beginPath();
      points.forEach(([x, y], number) => (number ? context.lineTo(x, y) : context.moveTo(x, y)));
      context.stroke();
    };
    line([[64 + swing * 8, 70], [64 - swing * 4, 110]]);
    line([[64 - swing * 4, 110], [44 - swing * 10, 165]]);
    line([[64 - swing * 4, 110], [86 - swing * 4, 165]]);
    line([[64 + swing * 8, 74], [30, 66 - swing * 30], [24, 40 - swing * 24]]);
    line([[64 + swing * 8, 74], [98, 66 + swing * 30], [104, 40 + swing * 24]]);
    context.beginPath();
    context.arc(64 + swing * 12, 48, 17, 0, 7);
    context.fill();
    context.fillStyle = "#6b4a30";
    context.fillRect(60, 0, 7, 160);
    shadowTexture.needsUpdate = true;
  }

  // The night city: many roofs, lower and farther
  for (let number = 0; number < 150; number += 1) {
    const angle = chanceOf(number, 31) * Math.PI * 2;
    const far = 16 + Math.pow(chanceOf(number, 32), 0.7) * 90;
    house(groups.roofs, Math.sin(angle) * far, Math.cos(angle) * far, 3 + chanceOf(number, 33) * 4, 4 + chanceOf(number, 34) * 9, 3 + chanceOf(number, 35) * 4, number);
  }

  // The sea of cloud: soft heaps far below and beside
  const puffCanvas = buildCanvas(256, 256);
  {
    const context = puffCanvas.getContext("2d");
    for (let number = 0; number < 160; number += 1) {
      const [x, y, radius] = [128 + (chanceOf(number, 41) - 0.5) * 140, 138 + (chanceOf(number, 42) - 0.5) * 54, 20 + chanceOf(number, 43) * 36];
      const shade = context.createRadialGradient(x, y - radius * 0.3, 0, x, y, radius);
      shade.addColorStop(0, "rgba(255,244,234,0.2)");
      shade.addColorStop(0.6, "rgba(226,208,222,0.1)");
      shade.addColorStop(1, "rgba(200,185,210,0)");
      context.fillStyle = shade;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  }
  const puffTexture = textureOf(puffCanvas);
  const puffs = Array.from({length: 130}, (_, number) => {
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({map: puffTexture, depthWrite: false, transparent: true, color: ["#ffffff", "#ffd9c4", "#d9d2f4"][number % 3]}));
    const angle = chanceOf(number, 44) * Math.PI * 2;
    const far = 17 + chanceOf(number, 45) * 70;
    puff.position.set(Math.sin(angle) * far, -14 - chanceOf(number, 46) * 5 + (number % 11 === 0 ? 12 : 0), Math.cos(angle) * far);
    const wide = 18 + chanceOf(number, 47) * 20;
    puff.scale.set(wide, wide * 0.5, 1);
    puff.userData.home = puff.position.x;
    groups.cloud.add(puff);
    return puff;
  });
  // Drifting lights in the oil sky and among the stars
  const motes = ["oil", "stars"].flatMap((name, place) => Array.from({length: 60}, (_, number) => {
    const mote = buildGlow(glow, new THREE.Color().setHSL(chanceOf(number, 51 + place), 0.7, 0.65), 0.4 + chanceOf(number, 52) * 1.2);
    const angle = chanceOf(number, 53 + place) * Math.PI * 2;
    const far = 14 + chanceOf(number, 54) * 30;
    mote.position.set(Math.sin(angle) * far, -12 + chanceOf(number, 55) * 30, Math.cos(angle) * far);
    mote.userData.home = mote.position.y;
    groups[name].add(mote);
    return mote;
  }));

  // `lift` is how high the room has flown: the house and the city sink away below it
  function update(t, {world, before, blend, kick, beat, lift}) {
    uniforms.time.value = t;
    uniforms.kick.value = kick;
    uniforms.world.value = WORLDS.indexOf(world);
    uniforms.before.value = WORLDS.indexOf(before);
    uniforms.blend.value = blend;
    for (const name of WORLDS) groups[name].visible = name === world;
    groups.courtyard.position.y = groups.roofs.position.y = -lift;
    home.position.y = -lift;
    home.visible = world === "courtyard" || world === "roofs";
    walls.forEach((material, number) => (material.emissiveIntensity = world === "roofs" ? 1 + kick * 0.3 : 0.35 + 0.55 * ((Math.floor(beat / 8) + number) % 3 === 0)));
    if (world === "courtyard") dance(beat);
    if (world === "cloud") puffs.forEach((puff, number) => (puff.position.x = puff.userData.home + Math.sin(t * 0.12 + number) * 2));
    motes.forEach((mote, number) => (mote.position.y = mote.userData.home + Math.sin(t * 0.6 + number) * 1.5));
  }

  return {update, dome, groups, home};
}
