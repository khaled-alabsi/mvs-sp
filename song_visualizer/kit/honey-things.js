// The smaller things of the hive and round it: leaves, the wax seal with the maker's name, and the guests
// (a dandelion seed, an ant with a crumb).
import * as THREE from "three";
import {LAMPS, NOISE, SKY, TAU, addThickness, buildHoneyMaterial, vec} from "./honey-common.js";
import {waxed} from "./honey-comb.js";
import {buildRandom, clamp, smooth} from "./song.js";

// A leaf lit by the moon from above and by gold from behind, with a midrib and side veins. `spoon` makes a cupped round end on a long stalk.
// `leaf.tip` is the point at its far end, in its own measure
export function buildLeaf(shared, {long = 9, wide = 4.2, spoon = false} = {}) {
  const geometry = new THREE.PlaneGeometry(1, 1, 140, 80);
  const positions = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let k = 0; k < positions.count; k += 1) {
    const u = uv.getX(k), v = uv.getY(k) * 2 - 1;
    const half = spoon
      ? wide * 0.5 * (u < 0.55 ? 0.05 + 0.05 * u : Math.max(0.05, Math.sqrt(Math.max(0, 1 - ((u - 0.78) / 0.225) ** 2))))
      : wide * 0.5 * Math.sin(Math.PI * Math.min(1, u ** 0.8)) * (1 - 0.25 * u) + 0.02;
    const tooth = spoon ? 1 : 1 + 0.035 * Math.abs(Math.sin(u * 60));
    const bowl = spoon && u > 0.55 ? -Math.sqrt(Math.max(0, 1 - ((u - 0.78) / 0.23) ** 2)) * (1 - v * v) * wide * 0.2 : 0;
    const cup = Math.abs(v) ** 1.6 * half * 0.32 - Math.exp(-v * v * 40) * 0.12;
    positions.setXYZ(k, (u - 0.5) * long, cup + bowl - ((u - 0.35) ** 2) * long * 0.09 + Math.sin(u * 9 + v * 3) * 0.06, v * half * tooth);
  }
  geometry.computeVertexNormals();
  const material = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vAt, vNormal_; varying vec2 vUv;
      void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vUv = uv; vNormal_ = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `varying vec3 vAt, vNormal_; varying vec2 vUv; uniform vec3 uFog; ${NOISE}${SKY}${LAMPS}
      void main() {
        vec3 view = normalize(cameraPosition - vAt), n = normalize(vNormal_);
        if (dot(n, view) < 0.0) n = -n;
        float v = vUv.y * 2.0 - 1.0;
        float rib = exp(-abs(v) * 45.0) * (1.0 - vUv.x * 0.6);
        float along = (vUv.x - abs(v) * 0.32) * 11.0;
        float veins = exp(-abs(fract(along) - 0.5) * 16.0) * (1.0 - smoothstep(0.6, 1.0, abs(v)));
        float net = exp(-abs(noise3(vec3(vUv * vec2(60.0, 28.0), 1.0)) - 0.5) * 18.0);
        float vein = clamp(rib + veins * 0.7 + net * 0.18, 0.0, 1.0);
        float mottle = fbm3(vAt * 1.7);
        vec3 albedo = mix(vec3(0.035, 0.055, 0.012), vec3(0.13, 0.11, 0.012), mottle);
        albedo = mix(albedo, vec3(0.34, 0.27, 0.035), vein);
        n = normalize(n + vec3(0.0, (net - 0.3) * 0.25, veins * sign(v) * 0.3));
        float moon = max(dot(n, uMoonDir), 0.0), sun = max(dot(n, uSunDir), 0.0);
        vec3 colour = albedo * (uMoonCol * moon * 1.8 + uSunCol * sun * 0.6 + uSkyHigh * 0.8 + lampLight(vAt, n) + 0.05);
        colour += uSunCol * albedo * (0.5 + vein) * pow(max(dot(-view, uSunDir), 0.0), 2.0) * 1.4;
        vec3 way = reflect(-view, n);
        colour += uMoonCol * pow(max(dot(way, uMoonDir), 0.0), 14.0) * 0.8 * (0.5 + mottle);
        colour += skyAt(way) * pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 4.0) * 0.45;
        colour += vec3(0.12, 0.2, 0.5) * pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
        // the far leaves go soft into the night
        colour = mix(colour, skyAt(-view) * 0.55, smoothstep(24.0, 75.0, length(cameraPosition - vAt)));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const leaf = new THREE.Mesh(geometry, material);
  leaf.frustumCulled = false;
  leaf.tip = vec(long / 2, -(0.65 ** 2) * long * 0.09, 0);

  return leaf;
}

// A wax seal of deep amber, its rim pushed out unevenly, the maker's name raised in pale wax
export function buildSeal(material, {radius = 4} = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 768;
  const pen = canvas.getContext("2d");
  const letters = (blur) => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, 768, 768);
    pen.filter = `blur(${blur}px)`;
    pen.fillStyle = "#fff";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = "bold 250px Georgia, 'Times New Roman', serif";
    pen.fillText("PJ", 384, 262);
    pen.font = "bold 186px Georgia, 'Times New Roman', serif";
    pen.fillText("ABSI", 384, 490);
    return pen.getImageData(0, 0, 768, 768).data;
  };
  const soft = letters(5), sharp = letters(1);
  const read = (data, x, y) => data[(clamp(Math.round((0.5 - y / 2 / radius) * 767), 0, 767) * 768 + clamp(Math.round((0.5 + x / 2 / radius) * 767), 0, 767)) * 4] / 255;
  const edge = (angle) => radius * (1.12 + 0.09 * Math.sin(angle * 3 + 1) + 0.05 * Math.sin(angle * 7) + 0.025 * Math.sin(angle * 13 + 2));
  const geometry = new THREE.RingGeometry(0.001, 1, 360, 220);
  const positions = geometry.attributes.position;
  const tones = new Float32Array(positions.count);
  for (let k = 0; k < positions.count; k += 1) {
    const angle = Math.atan2(positions.getY(k), positions.getX(k)), share = Math.hypot(positions.getX(k), positions.getY(k));
    const far = share * edge(angle);
    const x = Math.cos(angle) * far, y = Math.sin(angle) * far;
    const rim = Math.exp(-(((far - radius * 0.93) / (radius * 0.075)) ** 2));
    const lip = smooth(0.9, 1, share);
    const ink = read(soft, x, y);
    positions.setXYZ(k, x, y, 0.45 + rim * 0.34 + ink * 0.3 - lip * lip * 0.75);
    tones[k] = read(sharp, x, y) > 0.45 ? 0.05 : rim > 0.55 ? 1.0 : 2.1;
  }
  geometry.computeVertexNormals();
  waxed(geometry, {tone: 1});
  geometry.setAttribute("aTone", new THREE.BufferAttribute(tones, 1));
  const seal = new THREE.Mesh(geometry, material);
  seal.frustumCulled = false;

  return seal;
}

// A dandelion seed: a small brown husk, a thin stalk and a crown of fine hairs that catch the light
export function buildSeed() {
  const chance = buildRandom(12);
  const group = new THREE.Group();
  const lines = [0, -0.8, 0, 0, 0.25, 0];
  for (let k = 0; k < 110; k += 1) {
    const angle = chance() * TAU, rise = 0.25 + chance() * 0.75, long = 0.65 + chance() * 0.2;
    const flat = Math.cos(rise * 1.1);
    const mid = vec(Math.cos(angle) * flat * long * 0.55, 0.25 + Math.sin(rise * 1.1) * long * 0.65, Math.sin(angle) * flat * long * 0.55);
    lines.push(0, 0.25, 0, mid.x, mid.y, mid.z, mid.x, mid.y, mid.z, mid.x * 1.85, mid.y + (mid.y - 0.25) * 0.5, mid.z * 1.85);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
  group.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({color: 0xffe6b0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false})));
  const husk = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10).scale(1, 3, 1), new THREE.MeshBasicMaterial({color: 0x6a3c10}));
  husk.position.y = -0.85;
  group.add(husk);

  return group;
}

// An ant of dark amber that carries a crumb of pollen; its six legs step
export function buildAnt(shared) {
  const group = new THREE.Group();
  const shell = addThickness(new THREE.SphereGeometry(1, 28, 20), 1.4);
  const amber = buildHoneyMaterial(shared, {wrinkle: 3});
  const part = (x, y, sx, sy, sz) => {
    const mesh = new THREE.Mesh(shell, amber);
    mesh.position.set(x, y, 0);
    mesh.scale.set(sx, sy, sz);
    mesh.layers.set(1);
    group.add(mesh);
  };
  part(-0.62, 0.42, 0.42, 0.3, 0.3);
  part(-0.14, 0.36, 0.09, 0.09, 0.09);
  part(0.14, 0.42, 0.28, 0.19, 0.18);
  part(0.55, 0.55, 0.23, 0.2, 0.21);
  const dark = new THREE.MeshBasicMaterial({color: 0x1c0d04});
  const rod = (from, to, radius, parent = group) => {
    const long = from.distanceTo(to);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.7, radius, long, 7), dark);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(vec(0, 1, 0), to.clone().sub(from).normalize());
    parent.add(mesh);
  };
  const legs = [];
  for (const side of [-1, 1]) {
    for (const [k, x] of [0.28, 0.12, -0.04].entries()) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.38, side * 0.12);
      const knee = vec((1 - k) * 0.25, 0.22, side * 0.34), foot = vec((1 - k) * 0.5, -0.38, side * 0.55);
      rod(vec(), knee, 0.035, leg);
      rod(knee, foot, 0.028, leg);
      group.add(leg);
      legs.push({leg, phase: (k + (side > 0 ? 1 : 0)) % 2, side});
    }
    rod(vec(0.68, 0.66, side * 0.09), vec(0.9, 0.93, side * 0.22), 0.018);
    rod(vec(0.9, 0.93, side * 0.22), vec(1.18, 0.78, side * 0.3), 0.014);
    rod(vec(0.72, 0.45, side * 0.08), vec(0.9, 0.42, side * 0.02), 0.02);
  }
  const crumb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), new THREE.MeshBasicMaterial({color: new THREE.Color(1.1, 0.62, 0.08)}));
  const places = crumb.geometry.attributes.position;
  for (let k = 0; k < places.count; k += 1) {
    const by = 0.8 + 0.4 * Math.abs(Math.sin(places.getX(k) * 31 + places.getY(k) * 57 + places.getZ(k) * 17));
    places.setXYZ(k, places.getX(k) * by, places.getY(k) * by, places.getZ(k) * by);
  }
  crumb.position.set(1.04, 0.52, 0);
  group.add(crumb);
  group.pose = (t) => {
    for (const {leg, phase, side} of legs) {
      const step = t * 9 + phase * Math.PI;
      leg.rotation.y = Math.sin(step) * 0.25 * side;
      leg.position.y = 0.38 + Math.max(0, Math.cos(step)) * 0.06;
    }
  };

  return group;
}
