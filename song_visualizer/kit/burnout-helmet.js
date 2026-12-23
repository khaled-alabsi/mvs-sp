// A racing helmet: a shell with a gloss crown and matt sides, worn by scratches and dust, a chin guard with vents, a rubber edge round the
// visor, and the visor one dark curved mirror from ear to ear that shows one picture: the sky low over the skyline, bent by the curve, with a
// slow glint across it. It never shows two lights side by side.
import * as THREE from "three";
import {NOISE} from "./burnout-fire.js";
import {buildLoft, buildTube, paintCanvas} from "./burnout-shapes.js";

const [FROM_X, WIDE_X] = [Math.PI * 0.02, Math.PI * 0.96];          // of the visor, round the head
const [FROM_Y, HIGH_Y] = [Math.PI * 0.34, Math.PI * 0.27];          // and from the brow down

// A point of the visor's surface, or of a guard that lies on the shell the same way, `out` farther from the middle
const spotOn = (x, y, z, out = 1) => {
  const front = Math.max(0, z);
  return new THREE.Vector3(x * 0.1345 * out, (y * 0.146 + 0.012 - front * 0.008) * out, (z * (0.15 + 0.017 * front) - 0.002) * out);
};

// A piece of a sphere laid on the helmet
function buildPatch(fromX, wideX, fromY, highY, out, material, [across, down] = [56, 20]) {
  const geometry = new THREE.SphereGeometry(1, across, down, fromX, wideX, fromY, highY);
  const list = geometry.attributes.position;
  for (let index = 0; index < list.count; index += 1) {
    const spot = spotOn(list.getX(index), list.getY(index), list.getZ(index), out);
    list.setXYZ(index, spot.x, spot.y, spot.z);
  }
  geometry.computeVertexNormals();

  return new THREE.Mesh(geometry, material);
}

// The mirror: `uniforms.dawn` 0 shows the night's city, 1 the low sun over the skyline
function buildVisor(tint) {
  const uniforms = {now: {value: 0}, dawn: {value: 0}, tint: {value: new THREE.Color(tint)}};
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; varying vec3 vSide, vLook; void main() { vUv = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSide = normalMatrix * normal; vLook = -seen.xyz; gl_Position = projectionMatrix * seen; }",
    fragmentShader: `uniform float now, dawn; uniform vec3 tint; varying vec2 vUv; varying vec3 vSide, vLook;
      ${NOISE}
      void main() {
        float side = vUv.x * 2.0 - 1.0;
        float across = asin(clamp(side, -0.999, 0.999)) * 1.4;                    // the curve draws the picture's sides together
        float low = 0.42 - side * side * 0.2;                                     // and bends its horizon down to the ears
        float up = vUv.y - low;
        vec3 sky = mix(mix(vec3(0.05, 0.07, 0.17), vec3(0.008, 0.012, 0.04), smoothstep(0.0, 0.5, up)),
                       mix(vec3(1.15, 0.42, 0.09), vec3(0.04, 0.05, 0.16), smoothstep(0.0, 0.42, up)), dawn);
        sky += mix(vec3(0.3, 0.1, 0.16), vec3(0.9, 0.3, 0.05), dawn) * exp(-abs(up) * 11.0);
        vec2 sun = vec2((across - 0.42) * 0.42, up - 0.085);
        float far = length(sun);
        sky += dawn * (vec3(3.2, 1.9, 0.7) * smoothstep(0.075, 0.062, far) + vec3(1.2, 0.5, 0.1) * exp(-far * 9.0));
        // The skyline: blocks of different heights, a few windows alight
        float column = floor(across * 8.0 + 40.0);
        float roof = 0.03 + chance2(vec2(column, 3.0)) * 0.17 * (0.4 + 0.6 * smoothstep(0.1, 0.5, abs(across - 0.42))) + step(0.82, chance2(vec2(column, 9.0))) * 0.09;
        vec3 colour = sky;
        if (up < roof) {
          colour = mix(vec3(0.012, 0.012, 0.028), vec3(0.07, 0.022, 0.018), dawn) * (0.6 + chance2(vec2(column, 1.0)));
          if (up > 0.0) {
            vec2 pane = vec2(across * 40.0, up * 70.0);
            colour += mix(vec3(0.9, 0.5, 0.15), vec3(0.2, 0.45, 0.9), step(0.7, chance2(floor(pane) + 5.0))) * step(0.86, chance2(floor(pane))) * step(0.3, fract(pane.x)) * step(0.35, fract(pane.y)) * (1.0 - dawn * 0.7);
          } else {
            // Below: roofs in rows, and the streets with their lines of light running to the horizon
            float deep = -up;
            float street = exp(-pow(abs(fract(across * 0.9 / (deep + 0.14) + 0.5) - 0.5) * 9.0, 2.0));
            float run = 0.55 + 0.45 * sin(deep * 60.0 - now * 9.0 * (1.0 - dawn));
            colour += mix(tint * 0.5, vec3(1.1, 0.34, 0.03), dawn) * street * run * smoothstep(0.02, 0.12, deep);
          }
        }
        // A slow glint crosses the whole visor, slanted
        float sweep = fract(now * 0.09) * 3.4 - 1.7;
        colour += vec3(0.8, 0.86, 1.0) * (exp(-pow((side + vUv.y * 0.55 - 0.3 - sweep) * 9.0, 2.0)) * 0.2 + smoothstep(0.83, 0.97, vUv.y) * 0.07);
        float face = abs(dot(normalize(vSide), normalize(vLook)));
        colour = colour * mix(vec3(1.0), 0.35 + tint * 0.9, 0.55) * (0.45 + 0.55 * face) + tint * pow(1.0 - face, 3.0) * 0.18;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  material.uniforms = uniforms;

  return material;
}

// The paint of the shell: how rough it is and where the clear coat lies, with scratches and dust
function paintWear(random) {
  return paintCanvas(512, 256, (pen) => {
    pen.fillStyle = "#ffffff";
    pen.fillRect(0, 0, 512, 256);
    // The sides and the underside are matt; the seam of the loft lies underneath, so the crown is in the middle
    pen.fillStyle = "#404040";
    pen.fillRect(0, 0, 148, 256);
    pen.fillRect(364, 0, 148, 256);
    for (let number = 0; number < 260; number += 1) {
      pen.strokeStyle = `rgba(90,90,90,${0.3 + random() * 0.5})`;
      pen.lineWidth = 0.5 + random();
      const [x, y, turn] = [random() * 512, random() * 256, -0.35 + random() * 0.7];
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.sin(turn) * (4 + random() * 26), y + Math.cos(turn) * (4 + random() * 26));
      pen.stroke();
    }
    for (let number = 0; number < 2400; number += 1) {
      pen.fillStyle = `rgba(60,60,60,${random() * 0.6})`;
      pen.fillRect(random() * 512, random() * random() * 256, 1 + random() * 2, 1 + random() * 2);
    }
  }, {isColour: false});
}

export function buildHelmet(random, {helmet, mark, visor: tint}) {
  const head = new THREE.Group();
  const wear = paintWear(random);
  const roughness = paintWear(random);
  const shell = new THREE.MeshPhysicalMaterial({color: helmet, roughness: 0.62, metalness: 0.3, clearcoat: 1, clearcoatMap: wear, clearcoatRoughness: 0.2, map: null});
  shell.onBeforeCompile = (shader) => {
    shader.uniforms.wear = {value: roughness};
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vWear;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWear = uv;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D wear; varying vec2 vWear;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat worn_ = texture2D(wear, vWear).r;\ndiffuseColor.rgb *= 0.55 + worn_ * 0.45;\ndiffuseColor.rgb += (1.0 - step(0.3, worn_)) * 0.012;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.78, 0.26, smoothstep(0.3, 0.95, worn_));");
  };
  shell.customProgramCacheKey = () => "burnout shell";
  const rubber = new THREE.MeshStandardMaterial({color: 0x0a0a0c, roughness: 0.7, metalness: 0.2});
  const matt = new THREE.MeshStandardMaterial({color: 0x17181d, roughness: 0.62, metalness: 0.35});
  const mesh = new THREE.MeshStandardMaterial({color: 0x6a6e76, roughness: 0.45, metalness: 0.9});
  const stripe = new THREE.MeshPhysicalMaterial({color: mark, roughness: 0.3, metalness: 0.2, clearcoat: 1});

  const body = buildLoft([[-0.142, 0.012, 0.035, 0.045, 2, 2], [-0.112, 0.012, 0.096, 0.108, 2.2, 2], [-0.05, 0.012, 0.127, 0.138, 2.2, 2.2], [0.03, 0.006, 0.129, 0.138, 2.2, 2.5],
                          [0.095, -0.012, 0.11, 0.118, 2.2, 2.8], [0.142, -0.032, 0.08, 0.082, 2.3, 3], [0.168, -0.05, 0.035, 0.03, 2, 2]], {round: 56, fine: 6});
  head.add(new THREE.Mesh(body, shell));
  const visor = buildVisor(tint);
  head.add(buildPatch(FROM_X, WIDE_X, FROM_Y, HIGH_Y, 1.075, visor, [64, 24]));

  // The edge of rubber all round the visor
  const rim = [];
  const at = (share, down) => {
    const [phi, theta] = [FROM_X + WIDE_X * share, FROM_Y + HIGH_Y * down];
    const spot = spotOn(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta), 1.082);
    rim.push([spot.x, spot.y, spot.z]);
  };
  for (let step = 0; step <= 24; step += 1) at(step / 24, 0);
  for (let step = 1; step < 6; step += 1) at(1, step / 6);
  for (let step = 0; step <= 24; step += 1) at(1 - step / 24, 1);
  for (let step = 5; step >= 0; step -= 1) at(0, step / 6);
  head.add(buildTube(rim, 0.0065, rubber, {steps: 160, round: 8}));

  // The chin guard stands out under the visor, with a mouth vent of bars and two side vents
  head.add(buildPatch(Math.PI * 0.12, Math.PI * 0.76, FROM_Y + HIGH_Y + 0.03, Math.PI * 0.16, 1.17, matt, [48, 10]));
  head.add(buildPatch(Math.PI * 0.36, Math.PI * 0.28, Math.PI * 0.65, Math.PI * 0.09, 1.19, rubber, [20, 6]));
  for (let bar = 0; bar < 4; bar += 1) {
    const theta = Math.PI * (0.665 + bar * 0.022);
    const list = [-0.12, -0.06, 0, 0.06, 0.12].map((turn) => {
      const phi = Math.PI * (0.5 + turn);
      const spot = spotOn(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta), 1.2);
      return [spot.x, spot.y, spot.z];
    });
    head.add(buildTube(list, 0.0028, mesh, {steps: 16, round: 6}));
  }
  for (const turn of [-1, 1]) for (let slot = 0; slot < 3; slot += 1) {
    const list = [0.66, 0.71, 0.76].map((down) => {
      const phi = Math.PI * (0.5 + turn * (0.22 + slot * 0.045));
      const theta = Math.PI * down;
      const spot = spotOn(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta), 1.185);
      return [spot.x, spot.y, spot.z];
    });
    head.add(buildTube(list, 0.004, rubber, {steps: 8, round: 6}));
  }
  for (const side of [-1, 1]) {
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.012, 24).rotateZ(Math.PI / 2), matt);
    pivot.position.set(side * 0.133, 0.004, 0.012);
    head.add(pivot);
  }
  head.add(buildTube([[0, 0.11, 0.105], [0, 0.152, 0.02], [0, 0.156, -0.06], [0, 0.128, -0.13], [0, 0.105, -0.175]], 0.014, stripe, {steps: 30, round: 10, taper: (u) => 0.25 + Math.sin(u * Math.PI) * 0.75}));
  head.add(buildTube([[-0.11, -0.085, -0.04], [-0.07, -0.11, -0.1], [0, -0.12, -0.12], [0.07, -0.11, -0.1], [0.11, -0.085, -0.04]], 0.013, rubber, {steps: 24, round: 8}));

  return {head, visor};
}
