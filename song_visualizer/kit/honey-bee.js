// A bee as a jewel of the night: a velvet coat of thousands of hairs, black and gold rings that lie over each other, great glossy eyes,
// jointed legs and wings of clear glass with veins. `buildBee` makes one; `pose` moves its legs, wings and feelers for a moment.
import * as THREE from "three";
import {LAMPS, NOISE, SKY, TAU, addThickness, buildHoneyMaterial, vec} from "./honey-common.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

// Where the abdomen's rings lie, from the waist (x 0) to the tip, and how thick it is there
const ABDOMEN = [[0, 0.09], [0.12, 0.27], [0.3, 0.4], [0.52, 0.47], [0.76, 0.47], [1.0, 0.41], [1.2, 0.3], [1.36, 0.17], [1.46, 0.03]];
const radiusAt = (x) => {
  const after = ABDOMEN.findIndex(([at]) => at >= x);
  if (after <= 0) return ABDOMEN[0][1];
  const [a, ra] = ABDOMEN[after - 1], [b, rb] = ABDOMEN[after];
  return ra + (rb - ra) * smooth(0, 1, (x - a) / (b - a));
};
const GOLD = new THREE.Color(0.75, 0.36, 0.025), BLACK = new THREE.Color(0.016, 0.01, 0.007), BROWN = new THREE.Color(0.13, 0.05, 0.01);
const RING = 0.25;    // the length of one ring of the abdomen

// How much of a ring at the share `s` of its length is gold: the front of each ring is gold, its rear black
const goldAt = (x) => {
  const ring = Math.floor(x / RING), share = x / RING - ring;
  if (ring >= 5) return 0;
  return smooth(0.02, 0.14, share) * (1 - smooth(0.5 - ring * 0.04, 0.66 - ring * 0.04, share));
};

function chitinMaterial(shared, {shine = 1, velvet = 0.3, facets = 0} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {...shared, uShine: {value: shine}, uVelvet: {value: velvet}, uFacets: {value: facets}},
    vertexColors: true,
    vertexShader: `varying vec3 vAt, vNormal_, vColour, vLocal;
      void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vLocal = position; vNormal_ = mat3(modelMatrix) * normal; vColour = color;
        gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `uniform float uShine, uVelvet, uFacets; varying vec3 vAt, vNormal_, vColour, vLocal;
      ${NOISE}${SKY}${LAMPS}
      void main() {
        vec3 view = normalize(cameraPosition - vAt), n = normalize(vNormal_);
        if (uFacets > 0.0) {
          vec3 p = vLocal * 62.0; p.x += step(1.0, mod(p.y, 2.0)) * 0.5;
          vec3 f = fract(p) - 0.5;
          n = normalize(n + f * 0.3 * clamp(1.2 - fwidth(p.x) * 1.5, 0.0, 1.0));
        }
        float facing = clamp(dot(n, view), 0.0, 1.0);
        vec3 way = reflect(-view, n);
        float sun = max(dot(n, uSunDir), 0.0), moon = max(dot(n, uMoonDir), 0.0);
        vec3 light = uSunCol * (sun * 0.9 + 0.1) + uMoonCol * moon * 0.9 + lampLight(vAt, n) + vec3(0.16, 0.11, 0.08);
        float grain = 0.82 + 0.36 * noise3(vLocal * 46.0);
        vec3 colour = vColour * light * grain;
        float fresnel = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
        colour += skyAt(way) * fresnel * uShine * 0.55;
        colour += uSunCol * pow(max(dot(way, uSunDir), 0.0), 60.0) * uShine * 1.2 + uMoonCol * pow(max(dot(way, uMoonDir), 0.0), 40.0) * uShine;
        colour += lampShine(vAt, way, 40.0) * uShine;
        colour += (uSunCol * 0.34 + uMoonCol * 0.2) * pow(1.0 - facing, 2.6) * uVelvet * (0.3 + vColour.r);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
}

// Hairs as thin curved blades that stand on a surface; each takes its colour from the place where it grows
function hairMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vAt, vColour; varying float vUp;
      void main() {
        vec4 local = instanceMatrix * vec4(position, 1.0); vUp = position.y; vColour = instanceColor;
        vec4 at = modelMatrix * local; vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `varying vec3 vAt, vColour; varying float vUp; ${NOISE}${SKY}${LAMPS}
      void main() {
        vec3 view = normalize(cameraPosition - vAt);
        float back = pow(max(dot(-view, uSunDir), 0.0), 3.0), rim = pow(max(dot(-view, uMoonDir), 0.0), 3.0);
        vec3 light = uSunCol * (0.32 + back * 1.1) + uMoonCol * (0.45 + rim * 2.0) + lampLight(vAt, view) * 0.7 + 0.12;
        gl_FragColor = vec4(vColour * light * (0.35 + vUp * 1.05), 1.0);
      }`,
  });
}

const hairShape = (() => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
    -0.5, 0, 0, 0.5, 0, 0, -0.3, 0.55, 0.12, 0.3, 0.55, 0.12, 0, 1, 0.34]), 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  return geometry;
})();

// `spot(chance)` returns {at, normal, colour, length} of one hair; hairs lean towards `lean`
function buildHair(material, count, spot, lean, chance) {
  const mesh = new THREE.InstancedMesh(hairShape, material, count);
  const dummy = new THREE.Object3D(), up = vec(0, 1, 0), way = vec(), colour = new THREE.Color();
  for (let k = 0; k < count; k += 1) {
    const hair = spot(chance);
    way.copy(hair.normal).addScaledVector(lean, 0.55 + chance() * 0.4).normalize();
    dummy.position.copy(hair.at);
    dummy.quaternion.setFromUnitVectors(up, way);
    dummy.rotateY(chance() * TAU);
    dummy.scale.set(0.011, hair.length * (0.6 + chance() * 0.7), hair.length * 0.6);
    dummy.updateMatrix();
    mesh.setMatrixAt(k, dummy.matrix);
    mesh.setColorAt(k, colour.copy(hair.colour).multiplyScalar(0.7 + chance() * 0.65));
  }
  mesh.frustumCulled = false;

  return mesh;
}

function paint(geometry, colourAt) {
  const positions = geometry.attributes.position;
  const list = new Float32Array(positions.count * 3);
  const at = vec();
  for (let k = 0; k < positions.count; k += 1) {
    const colour = colourAt(at.fromBufferAttribute(positions, k));
    list.set([colour.r, colour.g, colour.b], k * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(list, 3));

  return geometry;
}

const ball = (radius, scale, colour = BLACK) => paint(new THREE.SphereGeometry(radius, 36, 26).scale(...scale), () => colour);

// The abdomen along -x, each ring a little over the one behind it
function abdomenGeometry() {
  const points = [];
  for (let k = 0; k <= 110; k += 1) {
    const x = 1.46 * k / 110, share = (x / RING) % 1;
    points.push(new THREE.Vector2(Math.max(0.004, radiusAt(x) * (1 + 0.07 * smooth(0, 0.85, share) - 0.02)), x));
  }
  const geometry = new THREE.LatheGeometry(points, 48).rotateZ(Math.PI / 2);
  const mixed = new THREE.Color();

  return paint(geometry, (at) => mixed.copy(BLACK).lerp(GOLD, goldAt(-at.x)));
}

// A tube that gets thinner, from one point over a bend to another
function limb(points, from, to, colour) {
  const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.1);
  const geometry = new THREE.TubeGeometry(curve, 14, 1, 8, false);
  const positions = geometry.attributes.position, centre = vec(), at = vec();
  for (let i = 0; i <= 14; i += 1) {
    curve.getPointAt(i / 14, centre);
    const radius = from + (to - from) * (i / 14);
    for (let j = 0; j <= 8; j += 1) {
      const k = i * 9 + j;
      at.fromBufferAttribute(positions, k).sub(centre).multiplyScalar(radius).add(centre);
      positions.setXYZ(k, at.x, at.y, at.z);
    }
  }

  return paint(geometry, () => colour);
}

function wingTexture(isFore) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 384;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 1024, 384);
  pen.strokeStyle = "#fff";
  pen.lineCap = "round";
  const line = (width, ...points) => {
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(points[0], points[1]);
    pen.quadraticCurveTo(points[2], points[3], points[4], points[5]);
    pen.stroke();
  };
  // the strong front edge, two long veins from the root, and the cells between them
  line(14, 0, 180, 420, 20, 900, 92);
  line(9, 0, 196, 400, 130, 760, 110);
  line(7, 0, 205, 380, 230, 700, 215);
  line(6, 0, 215, 300, 320, 600, 300);
  line(4, 700, 215, 850, 220, 960, 170);
  line(4, 600, 300, 760, 320, 860, 300);
  for (const [x1, y1, x2, y2] of [[300, 90, 330, 175], [470, 68, 455, 140], [610, 70, 645, 122], [760, 78, 800, 150], [330, 175, 420, 236],
    [455, 140, 700, 215], [520, 145, 500, 232], [420, 236, 470, 285], [640, 213, 610, 298], [800, 150, 960, 170], [760, 110, 700, 215]]) {
    line(4, x1, y1, (x1 + x2) / 2 + 12, (y1 + y2) / 2, x2, y2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.userData.isFore = isFore;

  return texture;
}

function wingShape(length, width) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(length * 0.25, width * 0.5, length * 0.8, width * 0.68, length * 0.98, width * 0.18);
  shape.bezierCurveTo(length * 1.04, -width * 0.2, length * 0.7, -width * 0.5, length * 0.42, -width * 0.48);
  shape.bezierCurveTo(length * 0.2, -width * 0.45, length * 0.06, -width * 0.14, 0, 0);
  const geometry = new THREE.ShapeGeometry(shape, 24);
  const positions = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let k = 0; k < positions.count; k += 1) uv.setXY(k, positions.getX(k) / length, positions.getY(k) / width / 1.2 + 0.5);

  return geometry.rotateX(-Math.PI / 2);
}

function wingMaterial(shared, texture) {
  return new THREE.ShaderMaterial({
    uniforms: {...shared, uMap: {value: texture}, uFade: {value: 1}},
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vAt, vNormal_; varying vec2 vUv;
      void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vUv = uv; vNormal_ = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uFade; varying vec3 vAt, vNormal_; varying vec2 vUv; ${NOISE}${SKY}
      void main() {
        vec3 view = normalize(cameraPosition - vAt), n = normalize(vNormal_);
        if (dot(n, view) < 0.0) n = -n;
        n = normalize(n + (vec3(noise3(vAt * 9.0), noise3(vAt * 9.0 + 5.0), noise3(vAt * 9.0 + 9.0)) - 0.5) * 0.2);
        float facing = clamp(dot(n, view), 0.0, 1.0);
        float vein = texture2D(uMap, vUv).r;
        vec3 way = reflect(-view, n);
        float film = facing * 9.0 + noise3(vAt * 3.0) * 4.0 + vUv.x * 5.0;
        vec3 rainbow = 0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + film);
        vec3 glass = skyAt(way) * (0.06 + pow(1.0 - facing, 3.0)) * 0.6 + skyAt(-view) * 0.08 + rainbow * vec3(0.09, 0.09, 0.14) + vec3(0.03, 0.045, 0.08);
        glass += uSunCol * pow(max(dot(way, uSunDir), 0.0), 60.0) * 0.35 + uMoonCol * pow(max(dot(way, uMoonDir), 0.0), 18.0) * 0.9;
        vec3 dark = vec3(0.07, 0.035, 0.012) + uSunCol * 0.05;
        float alpha = mix(0.2 + 0.45 * pow(1.0 - facing, 2.0) + dot(glass, vec3(0.08)), 0.93, vein);
        gl_FragColor = vec4(mix(glass, dark, vein), clamp(alpha, 0.0, 0.95) * uFade);
      }`,
  });
}

// A wing of the honey queen: a whole see-through sheet of honey with veins and a gold edge. Only its rim tears, and closes again
function honeyWingMaterial(shared, texture) {
  return new THREE.ShaderMaterial({
    uniforms: {...shared, uMap: {value: texture}},
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vAt, vNormal_; varying vec2 vUv;
      void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vUv = uv; vNormal_ = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uTime; varying vec3 vAt, vNormal_; varying vec2 vUv; ${NOISE}${SKY}
      void main() {
        float edge = length((vUv - vec2(0.55, 0.53)) * vec2(1.9, 2.1));
        float torn = noise3(vec3(vUv * vec2(9.0, 7.0), uTime * 1.3)) * 0.65 + noise3(vec3(vUv * 23.0, uTime * 2.0)) * 0.35;
        float tear = smoothstep(0.62, 1.0, edge) * (0.5 + 0.5 * sin(uTime * 2.9 + vUv.x * 5.0));
        if (torn > 1.0 - tear * 0.55) discard;
        vec3 view = normalize(cameraPosition - vAt), n = normalize(vNormal_);
        if (dot(n, view) < 0.0) n = -n;
        n = normalize(n + (vec3(noise3(vAt * 0.3), noise3(vAt * 0.3 + 5.0), noise3(vAt * 0.3 + 9.0)) - 0.5) * 0.25);
        float facing = clamp(dot(n, view), 0.0, 1.0);
        float vein = texture2D(uMap, vUv).r;
        vec3 way = reflect(-view, n);
        float ripple = fbm3(vec3(vUv * vec2(5.0, 9.0), uTime * 0.4));
        vec3 colour = vec3(0.95, 0.48, 0.025) * (0.35 + ripple * ripple * 1.6) + skyAt(way) * (0.06 + pow(1.0 - facing, 3.0)) * 0.8;
        colour += uSunCol * pow(max(dot(way, uSunDir), 0.0), 90.0) * 2.0 + uMoonCol * pow(max(dot(way, uMoonDir), 0.0), 60.0) * 1.6;
        colour = mix(colour, vec3(0.03, 0.012, 0.002), smoothstep(0.15, 0.6, vein));
        float rim = smoothstep(0.82, 0.99, edge);
        colour += vec3(1.3, 0.62, 0.05) * rim;
        gl_FragColor = vec4(colour, clamp(0.42 + vein * 0.55 + rim * 0.5 + pow(1.0 - facing, 2.0) * 0.3, 0.0, 0.97));
      }`,
  });
}

// `hairs`: how many hairs it wears in all. `honey`: the whole bee is made of black gold honey, its wings sheets that tear
export function buildBee(shared, {hairs = 9000, seed = 3, honey = false} = {}) {
  const chance = buildRandom(seed);
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const honeyMaterial = honey ? buildHoneyMaterial(shared, {wrinkle: 0.14, thickness: 1.3, bump: 0.1}) : null;
  const coat = honey ? null : chitinMaterial(shared, {shine: 0.7, velvet: 0.5});
  const gloss = honey ? null : chitinMaterial(shared, {shine: 1.5, velvet: 0.1});
  const eyeMaterial = honey ? null : chitinMaterial(shared, {shine: 2.6, velvet: 0.1, facets: 1});
  const part = (geometry, material, parent = body, thick = 0.2) => {
    const mesh = new THREE.Mesh(geometry, material);
    if (honey) {
      addThickness(geometry, thick);
      mesh.material = honeyMaterial;
      mesh.layers.set(1);
    }
    parent.add(mesh);
    return mesh;
  };

  // thorax, waist, head
  part(ball(0.4, [1.08, 0.98, 1], BROWN), coat, body, 0.4).position.set(0.1, 0.02, 0);
  part(ball(0.12, [1.4, 1, 1]), gloss, body, 0.1).position.set(-0.33, -0.06, 0);
  const tail = new THREE.Group();
  tail.position.set(-0.38, -0.08, 0);
  body.add(tail);
  // of honey, the gold rings are thin and glow, the black ones deep
  part(abdomenGeometry(), coat, tail, (at) => mix(0.55, 0.03, goldAt(-at.x)));
  const head = new THREE.Group();
  head.position.set(0.72, 0.01, 0);
  body.add(head);
  part(ball(0.27, [0.85, 1.08, 1.12]), coat, head, 0.27);
  for (const side of [-1, 1]) {
    const eye = part(ball(0.19, [0.78, 1.45, 0.66], new THREE.Color(0.02, 0.011, 0.008)), eyeMaterial, head, 0.15);
    eye.position.set(0.06, 0.04, side * 0.235);
    eye.rotation.set(side * 0.2, side * 0.42, 0.12);
    const jaw = part(limb([vec(0.16, -0.2, side * 0.11), vec(0.27, -0.31, side * 0.09), vec(0.27, -0.36, side * 0.01)], 0.05, 0.015, BROWN), gloss, head, 0.05);
    jaw.name = "jaw";
  }
  const tongue = part(limb([vec(0.18, -0.24, 0), vec(0.3, -0.42, 0), vec(0.27, -0.62, 0)], 0.028, 0.01, BROWN), gloss, head, 0.03);
  for (const [x, y] of [[0.04, 0.3], [0.1, 0.28], [0.1, 0.31]]) part(ball(0.028, [1, 1, 1], new THREE.Color(0.05, 0.02, 0.01)), eyeMaterial, head, 0.02).position.set(x, y, (y - 0.29) * 2);

  // feelers: a long first joint and a bent whip of many small ones
  const feelers = [-1, 1].map((side) => {
    const feeler = new THREE.Group();
    feeler.position.set(0.21, 0.09, side * 0.07);
    head.add(feeler);
    part(limb([vec(), vec(0.1, 0.17, side * 0.09), vec(0.17, 0.3, side * 0.17)], 0.025, 0.022, BLACK), gloss, feeler, 0.03);
    const whip = [vec(0.17, 0.3, side * 0.17), vec(0.36, 0.38, side * 0.27), vec(0.55, 0.3, side * 0.36), vec(0.68, 0.15, side * 0.42)];
    part(limb(whip, 0.027, 0.019, BLACK), gloss, feeler, 0.03);
    const curve = new THREE.CatmullRomCurve3(whip);
    for (let k = 1; k <= 9; k += 1) part(ball(0.0245 - k * 0.0006, [1.5, 1, 1]), gloss, feeler, 0.03).position.copy(curve.getPointAt(k / 9));
    feeler.side = side;
    return feeler;
  });

  // six legs: hip, thigh, knee, shin and a foot of small joints
  const legs = [];
  for (const side of [-1, 1]) {
    for (const [index, hipX] of [0.33, 0.08, -0.18].entries()) {
      const leg = new THREE.Group();
      leg.position.set(hipX, -0.27, side * 0.19);
      body.add(leg);
      const reach = [0.42, 0.08, -0.4][index], wide = [0.52, 0.72, 0.62][index], long = index === 2 ? 1.15 : 1;
      const knee = vec(reach * 0.55, 0.02, side * wide * 0.62);
      const ankle = vec(reach * 0.95, -0.45 * long, side * wide * 0.86);
      const toe = vec(reach * 1.3 + 0.06, -0.57, side * wide);
      part(limb([vec(), vec(reach * 0.25, -0.03, side * wide * 0.32), knee], 0.085, 0.055, BLACK), coat, leg, 0.07);
      part(limb([knee, knee.clone().lerp(ankle, 0.5).add(vec(0, 0.02, side * 0.04)), ankle], index === 2 ? 0.075 : 0.052, index === 2 ? 0.05 : 0.036, index === 2 ? BROWN : BLACK), gloss, leg, 0.05);
      part(limb([ankle, ankle.clone().lerp(toe, 0.55).add(vec(0, -0.04, 0)), toe], 0.036, 0.016, BROWN), gloss, leg, 0.03);
      part(ball(0.06, [1, 1, 1]), gloss, leg, 0.05).position.copy(knee);
      part(ball(0.042, [1, 1, 1]), gloss, leg, 0.04).position.copy(ankle);
      for (const turn of [-1, 1]) part(limb([toe, toe.clone().add(vec(0.05, -0.02, turn * 0.035)), toe.clone().add(vec(0.075, -0.06, turn * 0.045))], 0.013, 0.004, BLACK), gloss, leg, 0.01);
      Object.assign(leg, {side, index, knee, ankle});
      legs.push(leg);
    }
  }

  // wings: a long fore wing and a short hind wing on each side
  const textures = [wingTexture(true), wingTexture(false)];
  const wings = [];
  for (const side of [-1, 1]) {
    for (const [index, [length, width, x]] of [[1.75, 0.56, 0.2], [1.2, 0.4, -0.02]].entries()) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.34 - index * 0.04, side * 0.22);
      const geometry = wingShape(length, width);
      const mesh = new THREE.Mesh(geometry, honey ? honeyWingMaterial(shared, textures[index]) : wingMaterial(shared, textures[index]));
      mesh.renderOrder = 5;
      if (honey) mesh.layers.set(1);
      if (side < 0) mesh.scale.z = -1;
      pivot.add(mesh);
      body.add(pivot);
      Object.assign(pivot, {side, index, mesh});
      wings.push(pivot);
      // two faint blades behind a wing that beats fast, as the eye would see it
      if (!honey) {
        pivot.ghosts = [1, 2].map((step) => {
          const ghost = new THREE.Mesh(geometry, wingMaterial(shared, textures[index]));
          ghost.material.uniforms.uFade.value = 0.34 / step;
          ghost.scale.z = mesh.scale.z;
          ghost.renderOrder = 5;
          const holder = new THREE.Group();
          holder.position.copy(pivot.position);
          holder.add(ghost);
          body.add(holder);
          return holder;
        });
      }
    }
  }

  if (!honey && hairs) {
    const material = hairMaterial(shared);
    const onBall = (centre, radii, colour, length, keep = () => true) => (random) => {
      for (;;) {
        const y = random() * 2 - 1, turn = random() * TAU, flat = Math.sqrt(1 - y * y);
        const normal = vec(flat * Math.cos(turn), y, flat * Math.sin(turn));
        if (!keep(normal)) continue;
        const at = vec(normal.x * radii[0], normal.y * radii[1], normal.z * radii[2]).add(centre);
        return {at, normal, colour, length};
      }
    };
    const fur = new THREE.Color(0.52, 0.27, 0.035), dark = new THREE.Color(0.1, 0.055, 0.02);
    body.add(buildHair(material, Math.round(hairs * 0.5), onBall(vec(0.1, 0.02, 0), [0.425, 0.385, 0.395], fur, 0.082), vec(-1, 0.1, 0), chance));
    // short hair on every leg, so none of them is a bare pipe
    for (const leg of legs) {
      leg.add(buildHair(material, Math.round(hairs * 0.02), (random) => {
        const share = random(), from = share < 0.5 ? vec() : leg.knee, to = share < 0.5 ? leg.knee : leg.ankle;
        const normal = vec(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
        return {at: from.clone().lerp(to, (share * 2) % 1).addScaledVector(normal, 0.045), normal, colour: dark, length: 0.05};
      }, vec(0.2, -0.5, 0), chance));
    }
    head.add(buildHair(material, Math.round(hairs * 0.13), onBall(vec(), [0.22, 0.285, 0.29], dark, 0.085, (n) => Math.abs(n.z) < 0.55), vec(0.2, 0.4, 0), chance));
    head.add(buildHair(material, Math.round(hairs * 0.04), onBall(vec(), [0.225, 0.29, 0.3], fur, 0.1, (n) => n.y > 0.55 && Math.abs(n.z) < 0.5), vec(-0.3, 0.6, 0), chance));
    const pale = new THREE.Color(0.95, 0.66, 0.22), black = new THREE.Color(0.05, 0.03, 0.015);
    tail.add(buildHair(material, Math.round(hairs * 0.41), (random) => {
      const x = 0.03 + random() * 1.4, turn = random() * TAU, share = (x / RING) % 1;
      const r = radiusAt(x) * (1 + 0.07 * smooth(0, 0.85, share) - 0.02);
      const normal = vec(0, Math.cos(turn), Math.sin(turn));
      // a pale fringe at the front of each ring, short dark hairs elsewhere, longer ones under the belly
      const fringe = share < 0.24;
      const colour = fringe ? pale : goldAt(x) > 0.5 ? fur : black;
      return {at: vec(-x, normal.y * r, normal.z * r), normal, colour, length: (fringe ? 0.085 : 0.045) * (normal.y < -0.4 ? 1.7 : 1)};
    }, vec(-1, 0, 0), chance));
    // fur on the thighs
    for (const leg of legs) {
      leg.add(buildHair(material, Math.round(hairs * 0.008), (random) => {
        const share = random(), at = leg.knee.clone().multiplyScalar(share * 0.9);
        const normal = vec(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
        return {at: at.addScaledVector(normal, 0.065), normal, colour: fur, length: 0.07};
      }, vec(0.3, -0.3, 0), chance));
    }
  }

  // `beat`: how hard the wings work now, 0 folded on the back to 1 flying. A hard kick holds them for a blink
  // `slow`: the wings' stroke from -1 to 1, given from outside for a bee so great that it beats once a bar
  group.pose = (t, {fly = 0, walk = 0, stopped = 0, nod = 0, waggle = 0, slow = null} = {}) => {
    const run = 1 - clamp(stopped);
    for (const wing of wings) {
      const set = (holder, time) => {
        const stroke = slow ?? Math.sin(time * 71) * run + 0.4 * (1 - run);
        const sweep = slow === null ? Math.cos(time * 71) * run : 0;
        const open = clamp(fly * 3);
        // how far the wing stands out from the body: folded ones lie back over the abdomen, flying ones stand out and beat
        const out = (1 - open) * (0.2 + wing.index * 0.1) + open * (1.3 - wing.index * 0.35 + sweep * 0.18);
        const lift = (1 - open) * (0.07 - wing.index * 0.04) + open * (0.4 + stroke * 0.75 * fly);
        holder.rotation.order = "YXZ";
        holder.rotation.set(wing.side * open * sweep * 0.3, Math.PI + wing.side * out, lift);
      };
      set(wing, t);
      wing.ghosts?.forEach((ghost, k) => {
        ghost.visible = fly > 0.5 && run > 0.5;
        set(ghost, t - (k + 1) * 0.0155);
      });
    }
    for (const leg of legs) {
      // two sets of three legs step in turn
      const phase = t * 7 + ((leg.index + (leg.side > 0 ? 1 : 0)) % 2) * Math.PI;
      leg.rotation.set(0, Math.sin(phase) * 0.22 * walk * leg.side, 0);
      leg.position.y = -0.27 + Math.max(0, Math.cos(phase)) * 0.07 * walk;
    }
    for (const feeler of feelers) feeler.rotation.set(Math.sin(t * 2.3 + feeler.side * 2) * 0.14, Math.sin(t * 1.7 + feeler.side) * 0.18, Math.sin(t * 3.1 + feeler.side * 3) * 0.12);
    head.rotation.z = nod;
    tail.rotation.set(0, Math.sin(t * 24) * 0.3 * waggle, -0.1 + Math.sin(t * 3.3) * 0.05);
    body.rotation.x = Math.sin(t * 24) * 0.09 * waggle;
  };
  group.tongue = tongue;
  group.pose(0);

  return group;
}
