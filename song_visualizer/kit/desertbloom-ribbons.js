// The two rivers of cloth that wind round the dancer of Rain Remembers Me, one violet and one gold, each with a curtain of coloured drops under it, and the flat stone
// beside the water that carries the artist's name.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const LONG = 220, ACROSS = 12, DROPS = 900;
const TONE_LIST = [[0.42, 0.16, 0.86], [0.95, 0.58, 0.10]];
const HIGHEST_BEFORE = 1.8;                 // in front of her a ribbon stays at her knees, however high it winds behind her

export function buildRibbons(scene, light, motes) {
  const ribbonList = TONE_LIST.map((tone, number) => {
    const count = (LONG + 1) * (ACROSS + 1), geometry = new THREE.BufferGeometry(), spot = new Float32Array(count * 3), along = new Float32Array(count * 2), list = [];
    for (let step = 0; step <= LONG; step += 1) for (let col = 0; col <= ACROSS; col += 1) along.set([step / LONG, col / ACROSS * 2 - 1], (step * (ACROSS + 1) + col) * 2);
    for (let step = 0; step < LONG; step += 1) for (let col = 0; col < ACROSS; col += 1) { const at = step * (ACROSS + 1) + col; list.push(at, at + 1, at + ACROSS + 1, at + 1, at + ACROSS + 2, at + ACROSS + 1); }
    geometry.setAttribute("position", new THREE.BufferAttribute(spot, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("along", new THREE.BufferAttribute(along, 2));
    geometry.setIndex(list);
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: {...light, tone: {value: new THREE.Color(...tone)}, otherTone: {value: new THREE.Color(...TONE_LIST[1 - number])}}, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: "attribute vec2 along; varying vec2 vAlong; varying vec3 vWorld; void main() { vAlong = along; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float now, glow; uniform vec3 tone, otherTone, sunWay, sunColour, skyColour; varying vec2 vAlong; varying vec3 vWorld;
        void main() {
          vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld))), view = normalize(cameraPosition - vWorld); if (dot(n, view) < 0.0) n = -n;
          // thin silk that goes over into the other ribbon's colour, as her own scarves do: long folds, light that shines through, and a soft gloss
          float turn = smoothstep(0.25, 0.75, 0.5 + 0.5 * sin(vAlong.x * 19.0 + vAlong.y * 0.7)), day = dot(n, sunWay), far = length(cameraPosition - vWorld);
          float bend = vAlong.y * 7.0 + sin(vAlong.x * 31.0 - now * 0.9) * 1.6 + sin(vAlong.x * 13.0 + 2.0) * 2.0, fold = 0.5 + 0.5 * sin(bend), fine = 0.5 + 0.5 * sin(bend * 2.7 + 1.3);
          vec3 own = mix(tone, otherTone, turn * 0.85), colour = own * (0.42 + 0.75 * fold + 0.2 * fine) * (skyColour * (0.8 + 0.3 * n.y) + sunColour * (max(day, 0.0) * 0.8 + max(-day, 0.0) * 0.65));
          colour += sunColour * (pow(max(dot(n, normalize(sunWay + view)), 0.0), 24.0) * 0.35 + pow(fold, 10.0) * 0.12) + own * glow * 0.35;
          // where the cloth lies flat one sees through it, and close to the camera it is nearly gone, for there it would be a plain band across the picture
          float thick = mix(0.50, 0.94, 1.0 - fold * 0.75) * smoothstep(1.0, 0.86, abs(vAlong.y) + 0.06 * sin(vAlong.x * 90.0)), near = smoothstep(5.5, 10.5, far);
          gl_FragColor = vec4(colour, thick * near * smoothstep(0.0, 0.06, vAlong.x) * smoothstep(1.0, 0.95, vAlong.x));
          if (gl_FragColor.a < 0.01) discard;
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 4.5;
    scene.add(mesh);

    return {mesh, spot, geometry, tone, number};
  });

  // A place on a ribbon: it comes in over the water, circles her two times and rises behind her back. `s` from its tail at 0 to its head at 1
  function findPlace(s, number, t, toEye) {
    const way = s * 12.2 + number * Math.PI + t * 0.42, far = mix(11.5, 3.9, smooth(0, 0.62, s)) + Math.sin(s * 8 + t * 0.6 + number) * 0.45;
    const high = 0.55 + s * s * 9.4 + Math.sin(s * 11 - t * 0.9 + number * 2) * 0.35, before = smooth(-0.9, 0.6, Math.cos(way) * toEye.x + Math.sin(way) * toEye.z);

    return V(Math.cos(way) * far, mix(high, HIGHEST_BEFORE * Math.tanh(high / HIGHEST_BEFORE), before), Math.sin(way) * far);
  }

  // `eye`: where the camera stands, so that no ribbon lies over her face
  function draw(t, {isShown, from, to, eye}) {
    for (const {mesh} of ribbonList) mesh.visible = isShown;
    if (!isShown) return;
    const share = clamp((t - from) / (to - from)), grown = Math.max(0.02, smooth(0, 0.45, share)), gone = smooth(0.86, 1, share) * 0.98, toEye = eye.clone().setY(0).normalize();
    for (const {spot, geometry, tone, number} of ribbonList) {
      for (let step = 0; step <= LONG; step += 1) {
        const own = step / LONG, s = gone + own * Math.max(0.001, grown - gone), at = findPlace(s, number, t, toEye), next = findPlace(s + 0.004, number, t, toEye), way = next.sub(at).normalize();
        // the cloth hangs, leans outward and turns over on itself now and then
        const roll = Math.sin(s * 9 - t * 1.1 + number * 1.7) * 0.75, out = V(at.x, 0, at.z).normalize(), wide = (0.36 + 0.14 * Math.sin(s * 23 - t * 0.8 + number * 2)) * Math.sin(Math.PI * clamp(own * 0.94 + 0.03)) ** 0.5;
        const side = V(0, 1, 0).multiplyScalar(Math.cos(roll)).addScaledVector(out, Math.sin(roll)), lean = side.sub(way.multiplyScalar(side.dot(way))).normalize();
        for (let col = 0; col <= ACROSS; col += 1) {
          const v = col / ACROSS * 2 - 1, fold = Math.sin(v * 4 + s * 30 - t * 2) * 0.09;
          spot.set([at.x + lean.x * v * wide + out.x * fold, at.y + lean.y * v * wide, at.z + lean.z * v * wide + out.z * fold], (step * (ACROSS + 1) + col) * 3);
        }
      }
      geometry.attributes.position.needsUpdate = true;
      // the curtain of coloured drops that falls from it
      for (let drop = 0; drop < DROPS; drop += 1) {
        const chance = drop + number * 1000, s = gone + hash(chance) * Math.max(0, grown - gone), age = (hash(chance + 1) + t * 0.55) % 1, at = findPlace(s, number, t - age * 0.5, toEye), high = at.y - 0.3 - age * age * 5.5;
        if (high > 0.05) motes.add(at.x + (hash(chance + 2) - 0.5) * 0.3, high, at.z + (hash(chance + 3) - 0.5) * 0.3, -(0.028 + 0.035 * hash(chance + 4)), tone[0] * 0.75 + 0.05, tone[1] * 0.75 + 0.05, tone[2] * 0.75 + 0.05, 0.9 * (1 - age));
      }
    }
  }

  return {draw};
}

// A flat stone at the edge of the water, with PJ ABSI cut into its top
export function buildNameStone(light) {
  const sheet = Object.assign(document.createElement("canvas"), {width: 1024, height: 512}), pen = sheet.getContext("2d");
  pen.fillStyle = "#808080";
  pen.fillRect(0, 0, 1024, 512);
  pen.font = "600 150px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "#000";
  pen.fillText("PJ ABSI", 512, 262, 560);
  const cut = new THREE.CanvasTexture(sheet), geometry = new THREE.SphereGeometry(1, 64, 40), spot = geometry.attributes.position;
  for (let number = 0; number < spot.count; number += 1) {
    const x = spot.getX(number), y = spot.getY(number), z = spot.getZ(number), round_ = Math.atan2(z, x), bump = 1 + 0.07 * Math.sin(round_ * 3 + 1) + 0.04 * Math.sin(round_ * 7);
    spot.setXYZ(number, x * bump, Math.sign(y) * Math.abs(y) ** 0.32, z * bump);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: {...light, cut: {value: cut}},
    vertexShader: "varying vec3 vOwn, vNormal_, vWorld; void main() { vOwn = position; vNormal_ = normalize(mat3(modelMatrix) * (normal / vec3(1.0))); vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }",
    fragmentShader: `uniform sampler2D cut; uniform vec3 sunWay, sunColour, skyColour, groundColour; varying vec3 vOwn, vNormal_, vWorld;
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
      float deep(vec2 p) { return 1.0 - texture2D(cut, vec2(0.5 + p.x * 0.5, 0.5 - p.y * 0.5)).r * 2.0; }
      void main() {
        vec3 n = normalize(vNormal_); vec2 p = vOwn.xz; float top = smoothstep(0.45, 0.65, vOwn.y);
        float grain = noise2(vWorld.xz * 9.0) * 0.5 + noise2(vWorld.xz * 31.0 + vWorld.y * 20.0) * 0.5, band = noise2(vec2(vWorld.y * 14.0, vWorld.x * 0.8));
        vec3 own = mix(vec3(0.50, 0.36, 0.27), vec3(0.72, 0.55, 0.42), grain * 0.7 + band * 0.3);
        // the letters are cut into the stone: dark at their ground, and their lower edge catches the sun
        float here = deep(p) * top, edge = (deep(p + vec2(0.006, -0.010)) - deep(p - vec2(0.006, -0.010))) * top;
        own *= 1.0 - 0.72 * here;
        vec3 colour = own * (skyColour * (0.6 + 0.4 * n.y) + groundColour * 0.3 + sunColour * max(dot(n, sunWay), 0.0));
        colour += sunColour * own * clamp(edge, -0.4, 0.6) * 0.5;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  }));
  // it leans towards the last place of the camera
  mesh.scale.set(1.75, 0.45, 1.05);
  mesh.position.set(4.3, 0.35, 18.0);
  mesh.rotation.set(0.62, 0, 0);
  mesh.frustumCulled = false;

  return mesh;
}
