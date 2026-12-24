// The first and the last place of `firehare`: the milestone at the bridge's head, the things she left there, and the meadow she comes to.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./firehare-coat.js";

const BLADES = 46000, FIELD = 34;

// Grass on fixed spots of the ground: the field is laid again round the eye in steps, so no blade moves with the hare
export function buildMeadow(light, land, random) {
  const geometry = new THREE.InstancedBufferGeometry(), place = [], index = [];
  for (let k = 0; k <= 4; k += 1) place.push(-1, k / 4, 0, 1, k / 4, 0);
  for (let k = 0; k < 4; k += 1) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  const spot = new Float32Array(BLADES * 4), look = new Float32Array(BLADES * 4);
  for (let n = 0; n < BLADES; n += 1) { spot.set([random(), random(), random(), random()], n * 4); look.set([random(), random(), random(), random()], n * 4); }
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spot, 4));
  geometry.setAttribute("aLook", new THREE.InstancedBufferAttribute(look, 4));
  geometry.instanceCount = BLADES;
  const own = {uMiddle: {value: new THREE.Vector2()}, uHareSpot: {value: new THREE.Vector3()}, uMeadow: land.own.uMeadow};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...light, ...own}, side: THREE.DoubleSide,
    vertexShader: `${GLSL_NOISE} attribute vec4 aSpot, aLook; uniform vec2 uMiddle; uniform vec3 uHareSpot; uniform float uTime, uKick, uMeadow; varying vec3 vAt, vN; varying float vAlong, vTone, vFlower;
      void main() {
        float field = ${FIELD.toFixed(1)};
        vec2 at = uMiddle + mod(aSpot.xy * field - uMiddle, field) - field * 0.5;
        float away = distance(at, uMiddle), s = position.y;
        vFlower = step(0.965, aLook.w);
        float ground = -0.02 + (noise(vec3(at * 0.09, 8.0)) - 0.5) * 0.5 * smoothstep(1.2, 8.0, abs(at.y));
        float high = (0.1 + 0.2 * aLook.x * noise(vec3(at * 0.8, 1.0)) * 1.6 + vFlower * 0.12) * smoothstep(field * 0.5, field * 0.34, away) * smoothstep(uMeadow + 0.4, uMeadow + 2.2, at.x);
        float turn = aSpot.z * 6.28; vec2 side = vec2(cos(turn), sin(turn));
        float gust = sin(at.x * 0.7 + at.y * 0.4 - uTime * 2.2) * 0.5 + 0.5;
        vec2 lean = vec2(-side.y, side.x) * (0.25 + aLook.y * 0.5) + vec2(-0.3, 0.1) * gust * 0.7;
        vec2 press = at - uHareSpot.xz; float near = exp(-dot(press / vec2(0.5, 0.24), press / vec2(0.5, 0.24)));       // it lies down under the hare
        lean += normalize(press + 1e-4) * near * 2.0; high *= 1.0 - near * 0.65;
        float wide = (0.006 + 0.005 * aLook.z) * (1.0 + away * 0.05) * (1.0 - s * s) + vFlower * 0.018 * smoothstep(0.8, 1.0, s);
        vec3 p = vec3(at.x, ground, at.y) + vec3(side.x, 0.0, side.y) * position.x * wide + vec3(lean.x * s * s, s, lean.y * s * s) * high;
        vAt = p; vN = normalize(vec3(-side.y + side.x * position.x * 0.6, 0.55, side.x + side.y * position.x * 0.6)); vAlong = s; vTone = aLook.y;
        gl_Position = high < 0.012 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `${GLSL_LIGHT} varying vec3 vAt, vN; varying float vAlong, vTone, vFlower;
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), view = normalize(cameraPosition - vAt);
        vec3 green = mix(vec3(0.05, 0.085, 0.028), vec3(0.2, 0.255, 0.085), vAlong * (0.6 + vTone * 0.6));
        vec3 petal = vTone < 0.4 ? vec3(0.85, 0.8, 0.7) : vTone < 0.7 ? vec3(0.8, 0.5, 0.05) : vec3(0.42, 0.25, 0.7);
        vec3 albedo = mix(green, petal, vFlower * smoothstep(0.82, 0.88, vAlong));
        float through = pow(max(dot(-view, uKeyDir), 0.0), 3.0);
        vec3 colour = albedo * (uKeyCol * (max(dot(n, uKeyDir), 0.0) * 1.3 + 0.35 + through * 2.2 * vAlong) + mix(uLandCol, uSkyCol, 0.7) * 1.1) * (0.3 + 0.7 * vAlong);
        colour += uKeyCol * pow(max(dot(reflect(-view, n), uKeyDir), 0.0), 26.0) * 0.12 * vAlong;                          // dew
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`}));
  mesh.frustumCulled = false;
  return Object.assign(mesh, {own});
}

// The milestone at the head of the bridge, and beside it a ring that lies in embers
export function buildMilestone(light, x) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 512, height: 256}), pen = canvas.getContext("2d");
  pen.fillStyle = "#000"; pen.fillRect(0, 0, 512, 256);
  pen.fillStyle = "#fff"; pen.font = "700 92px Georgia, serif"; pen.textAlign = "center"; pen.textBaseline = "middle";
  pen.fillText("PJ ABSI", 256, 128);
  const words = new THREE.CanvasTexture(canvas);
  words.anisotropy = 8;
  const shape = new THREE.Shape();
  shape.moveTo(-0.24, 0); shape.lineTo(0.24, 0); shape.lineTo(0.235, 0.42); shape.quadraticCurveTo(0.2, 0.6, 0, 0.62); shape.quadraticCurveTo(-0.2, 0.6, -0.235, 0.42); shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: 0.13, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 3, curveSegments: 14});
  const stone = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...light, uWords: {value: words}},
    vertexShader: "varying vec3 vAt, vN, vRest; void main() { vRest = position; vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform sampler2D uWords; varying vec3 vAt, vN, vRest;
      void main() {
        vec3 n = normalize(vN);
        vec2 at = vec2(vRest.x / 0.42 + 0.5, (vRest.y - 0.34) / 0.21 + 0.5);
        float carved = vRest.z > 0.1 && at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0 ? texture2D(uWords, at).r : 0.0;
        float grit = noise(vRest * 90.0), stain = fbm(vRest * 9.0);
        vec3 albedo = mix(vec3(0.17, 0.165, 0.155), vec3(0.34, 0.32, 0.29), stain) * (0.75 + grit * 0.4);
        albedo = mix(albedo, vec3(0.09, 0.12, 0.05), smoothstep(0.5, 0.7, noise(vRest * 7.0 + 3.0)) * smoothstep(0.35, 0.0, vRest.y) * 0.8);
        albedo *= 1.0 - carved * 0.82;
        vec3 colour = albedo * (uKeyCol * max(dot(n, uKeyDir), 0.0) * 1.9 + uFireCol * smoothstep(-0.2, 1.0, dot(n, uFireDir)) * 0.16 + mix(uLandCol, uSkyCol, n.y * 0.5 + 0.5) * 1.6);
        gl_FragColor = vec4(hazed(colour, vAt), 1.0);
      }`}));
  stone.position.set(x + 0.55, 0.0, -0.72);
  stone.rotation.set(-0.05, 0.42, 0.03);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.009, 10, 40), new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 0.75, 0.2)}));
  ring.position.set(x + 0.62, 0.03, 0.42);
  ring.rotation.set(1.25, 0.2, 0);
  const group = new THREE.Group();
  group.add(stone, ring);
  return group;
}
