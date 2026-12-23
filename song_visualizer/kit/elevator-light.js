// The light of the tower: what mirrors and brass see around them, the spots a mirror ball throws on everything, and a few shapes of light.
import * as THREE from "three";

// One ball of spots for the whole picture; every material that took `addSpots` shows them
export const spotLight = {
  ballPlace: {value: new THREE.Vector3()},
  ballTurn: {value: 0},
  ballPower: {value: 0},
  ballReach: {value: 9},
  ballColourA: {value: new THREE.Color(1.0, 0.82, 0.55)},
  ballColourB: {value: new THREE.Color(0.55, 0.72, 1.0)},
};

// For shaders of our own: declare it and add `readSpots(worldPlace)` to the colour
export const SPOT_SHADER = `
  uniform vec3 ballPlace, ballColourA, ballColourB; uniform float ballTurn, ballPower, ballReach; varying vec3 vSpotPlace;
  float spotChance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 readSpots(vec3 place) {
    vec3 away = place - ballPlace;
    float far = length(away);
    if (ballPower <= 0.0 || far > ballReach * 3.0 || far < 0.001) return vec3(0.0);
    vec3 way = away / far;
    float lat = asin(clamp(way.y, -1.0, 1.0)) * 9.0;
    float row = floor(lat);
    float count = max(3.0, floor(56.0 * cos((row + 0.5) / 9.0)));
    float lon = (atan(way.z, way.x) + ballTurn * (1.0 + 0.0 * row)) * count / 6.2831853;
    float col = floor(lon);
    vec2 cell = vec2(mod(col, count), row);
    vec2 jitter = vec2(spotChance(cell), spotChance(cell + 7.3)) - 0.5;
    vec2 at = vec2(fract(lon) - 0.5, fract(lat) - 0.5) - jitter * 0.42;
    float dot_ = smoothstep(0.27, 0.13, length(at * vec2(1.0, 1.0)));
    float fade = exp(-far * far / (ballReach * ballReach));
    vec3 tint = spotChance(cell + 3.1) < 0.55 ? ballColourA : ballColourB;
    return tint * dot_ * fade * ballPower * step(0.18, spotChance(cell + 1.7));
  }`;

// Adds the ball's spots to a material of three.js. `own` may change the shader before that
export function addSpots(material, own) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    own?.(shader);
    Object.assign(shader.uniforms, spotLight);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSpotPlace;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        { vec4 spotAt = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            spotAt = instanceMatrix * spotAt;
          #endif
          vSpotPlace = (modelMatrix * spotAt).xyz; }`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${SPOT_SHADER}`)
      .replace("#include <opaque_fragment>", "outgoingLight += readSpots(vSpotPlace) * (0.22 + diffuseColor.rgb * 0.9);\n#include <opaque_fragment>");
  };
  material.customProgramCacheKey = () => `spots ${own ? own.toString().length + (material.userData.key ?? "") : ""}`;

  return material;
}

// What mirrors and polished brass show: a dark room of blue and violet with soft windows of warm, rose and cool light and many small lamps
export function buildEnvironment(renderer) {
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 way; void main() { way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 way;
      void main() {
        float up = way.y;
        vec3 colour = mix(vec3(0.11, 0.065, 0.14), vec3(0.09, 0.11, 0.24), smoothstep(-0.3, 0.25, up));
        colour = mix(colour, vec3(0.2, 0.22, 0.42), smoothstep(0.35, 0.95, up));
        colour += vec3(0.5, 0.22, 0.16) * exp(-pow(up * 7.0, 2.0)) * 0.55;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  })));
  const panel = (colour, power, width, height, turn, rise) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide}));
    mesh.position.set(Math.sin(turn) * Math.cos(rise) * 30, Math.sin(rise) * 30, Math.cos(turn) * Math.cos(rise) * 30);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel(0xffc27a, 4.2, 9, 16, -0.9, 0.35);
  panel(0xff7fa8, 2.6, 6, 18, 1.5, 0.1);
  panel(0x7fb4ff, 3.0, 14, 7, 2.6, 0.7);
  panel(0xfff0d8, 2.2, 12, 5, 0.15, 0.95);
  panel(0x8fe8d0, 1.6, 4, 12, -2.2, -0.1);
  let state = 7;
  const chance = () => (state = (state * 16807) % 2147483647) / 2147483647;
  for (let number = 0; number < 90; number += 1) {
    const size = 0.5 + chance() * 1.3;
    panel([0xffe2b0, 0xffb060, 0xbfd8ff, 0xff90c0][number % 4], 2 + chance() * 6, size, size, chance() * Math.PI * 2, chance() * 1.9 - 0.7);
  }
  const environment = new THREE.PMREMGenerator(renderer).fromScene(scene, 0, 0.1, 100).texture;

  return environment;
}

// A round soft glow that always faces the camera: for lamps and stars of light
export function buildGlowTexture() {
  const canvas = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const pen = canvas.getContext("2d");
  const paint = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  paint.addColorStop(0, "rgba(255,255,255,1)");
  paint.addColorStop(0.18, "rgba(255,255,255,0.55)");
  paint.addColorStop(0.5, "rgba(255,255,255,0.13)");
  paint.addColorStop(1, "rgba(255,255,255,0)");
  pen.fillStyle = paint;
  pen.fillRect(0, 0, 128, 128);

  return new THREE.CanvasTexture(canvas);
}
