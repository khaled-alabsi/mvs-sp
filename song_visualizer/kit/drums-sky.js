// Over the fortress of "Blood Riot": the night sky with its clouds and the ring a great strike blows into them, the fire on the
// horizon, the cloud deck round the titan, searchlights, smoke, dust and flames as soft cards, and embers.
import * as THREE from "three";

export const SKY_UNIFORMS = {time: {value: 0}, zenith: {value: new THREE.Color()}, horizon: {value: new THREE.Color()}, cloud: {value: new THREE.Color()},
                             lit: {value: new THREE.Color()}, fire: {value: 0}, ringAge: {value: 9}, ringWay: {value: new THREE.Vector3(0, 0.3, -1).normalize()},
                             ringRed: {value: 0}, deck: {value: 0}, deckHole: {value: 0}};

const NOISE = `
  float sc(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float sn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(sc(i), sc(i + vec2(1, 0)), f.x), mix(sc(i + vec2(0, 1)), sc(i + vec2(1, 1)), f.x), f.y); }
  float sfbm(vec2 p) { float sum = 0.0, much = 0.5; for (int i = 0; i < 5; i++) { sum += sn(p) * much; p = mat2(1.7, 1.2, -1.2, 1.7) * p; much *= 0.5; } return sum; }`;

function buildDome() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3800, 48, 32), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, uniforms: SKY_UNIFORMS,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float time, fire, ringAge, ringRed; uniform vec3 zenith, horizon, cloud, lit, ringWay; varying vec3 vWay; ${NOISE}
      void main() {
        vec3 way = normalize(vWay);
        float h = way.y;
        vec3 colour = mix(horizon, zenith, pow(clamp(h * 1.7, 0.0, 1.0), 0.65));
        vec2 at = way.xz / (max(h, 0.0) + 0.16);
        vec2 drift = vec2(time * 0.018, time * 0.007);
        float warp = sfbm(at * 0.7 - drift);
        float thick = sfbm(at * 1.3 + warp * 1.6 + drift);
        float heap = smoothstep(0.42, 0.72, thick);
        float under = smoothstep(0.42, 0.72, sfbm(at * 1.3 + warp * 1.6 + drift + vec2(0.0, 0.14)));
        // the ring a strike blows: the clouds are gone inside it and heaped bright on its edge
        float off = acos(clamp(dot(way, ringWay), -1.0, 1.0));
        float wide = ringAge * 1.5;
        float open_ = ringAge < 4.0 ? (1.0 - smoothstep(wide - 0.2, wide, off)) * (1.0 - smoothstep(1.6, 3.4, ringAge)) : 0.0;
        float edge = ringAge < 4.0 ? exp(-pow((off - wide) * 9.0, 2.0)) * exp(-ringAge * 1.1) : 0.0;
        heap *= (1.0 - open_) * smoothstep(-0.02, 0.12, h);
        vec3 body = mix(cloud, lit, clamp(under - heap + 0.45, 0.0, 1.0) * (1.0 - clamp(h, 0.0, 1.0) * 0.6));
        colour = mix(colour, body, heap * 0.92);
        colour += vec3(3.0, 0.55, 0.22) * edge * (0.6 + warp) + vec3(0.5, 0.01, 0.0) * ringRed * (0.35 + heap);
        float low = exp(-max(h, 0.0) * 9.0);
        float tongue = sfbm(vec2(atan(way.z, way.x) * 22.0, h * 26.0 - time * 1.6));
        colour += fire * low * (vec3(2.1, 0.42, 0.04) * pow(tongue, 2.0) * 2.2 + vec3(0.55, 0.07, 0.01));
        float star = step(0.9975, sc(floor(vec2(atan(way.z, way.x) * 420.0, way.y * 420.0)))) * smoothstep(0.1, 0.4, h) * (1.0 - heap);
        colour += star * 0.6 * (1.0 - fire);
        if (h < 0.0) colour = mix(horizon, horizon * 0.35, clamp(-h * 9.0, 0.0, 1.0)) + fire * vec3(0.3, 0.05, 0.01);
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  return mesh;
}

// the clouds the titan stands up into: a broken deck, open round its head after a strike
function buildDeck() {
  const group = new THREE.Group();
  for (const [high, shift] of [[232, 0], [262, 13]]) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {...SKY_UNIFORMS, shift: {value: shift}, middle: {value: new THREE.Vector2()}},
      vertexShader: "varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }",
      fragmentShader: `uniform float time, deck, deckHole, shift, ringAge; uniform vec3 cloud, lit; uniform vec2 middle; varying vec3 vAt; ${NOISE}
        void main() {
          vec2 at = vAt.xz - middle;
          float far_ = length(at);
          float thick = sfbm(at * 0.011 + shift + vec2(time * 0.06, 0.0) + sfbm(at * 0.02) * 1.4);
          float alpha = smoothstep(0.36, 0.72, thick) * (1.0 - smoothstep(700.0, 1250.0, far_)) * deck;
          float wide = ringAge * 420.0;
          float open_ = ringAge < 5.0 ? (1.0 - smoothstep(wide - 60.0, wide, far_)) * (1.0 - smoothstep(1.5, 3.2, ringAge)) : 0.0;
          float edge = ringAge < 5.0 ? exp(-pow((far_ - wide) / 45.0, 2.0)) * exp(-ringAge * 0.9) : 0.0;
          alpha *= (1.0 - open_) * smoothstep(deckHole * 0.6, deckHole, far_);
          vec3 colour = mix(lit, cloud, smoothstep(0.45, 0.8, thick)) + vec3(2.2, 0.35, 0.12) * edge;
          gl_FragColor = vec4(colour, clamp(alpha * 0.88 + edge * 0.6 * deck, 0.0, 0.95));
        }`}));
    mesh.position.y = high;
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    group.add(mesh);
  }
  group.set = (x, z) => {
    for (const mesh of group.children) mesh.material.uniforms.middle.value.set(x, z);
    group.visible = SKY_UNIFORMS.deck.value > 0.01;
  };

  return group;
}

// Cards that always face the view: smoke and dust (laid over), or flames and glows (added). Placed anew for every frame
// `screen` = {within, peopled}: the picture of figures drawn apart from the depth test (those in the flood's wave). A flame
// that stands farther than `userData.line.value` (world z) is hidden where such a figure is
export function buildCards(count, {flame = false, screen = null} = {}) {
  const line = {value: -1e6};
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute("position", quad.attributes.position);
  geometry.setAttribute("uv", quad.attributes.uv);
  geometry.setIndex(quad.index);
  const spot = new Float32Array(count * 4), look = new Float32Array(count * 4), seed = new Float32Array(count);
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spot, 4).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("aLook", new THREE.InstancedBufferAttribute(look, 4).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: flame ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {time: SKY_UNIFORMS.time, line, ...screen},
    vertexShader: `attribute vec4 aSpot, aLook; attribute float aSeed; varying vec2 vUv; varying vec4 vLook; varying float vSeed;
      ${screen ? "uniform float line; varying vec2 vScreen; varying float vBeyond;" : ""}
      void main() {
        vUv = uv; vLook = aLook; vSeed = aSeed;
        vec4 seen = modelViewMatrix * vec4(aSpot.xyz, 1.0);
        seen.xy += position.xy * aSpot.w * vec2(1.0, ${flame ? "1.9" : "1.0"});
        ${flame ? "seen.y += position.y > -0.4 ? aSpot.w * 0.5 : 0.0;" : ""}
        gl_Position = projectionMatrix * seen;
        ${screen ? "vScreen = gl_Position.xy / gl_Position.w * 0.5 + 0.5; vBeyond = step(aSpot.z, line);" : ""}
      }`,
    fragmentShader: `uniform float time; varying vec2 vUv; varying vec4 vLook; varying float vSeed; ${NOISE}
      ${screen ? "uniform sampler2D within; uniform float peopled; varying vec2 vScreen; varying float vBeyond;" : ""}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float clear = 1.0;
        ${screen ? `if (vBeyond * peopled > 0.5) {
          // the widest of a few looks round the place: the figure's edge swims a little in the liquid
          float covered = texture2D(within, vScreen).a;
          for (int tap = 0; tap < 8; tap++) covered = max(covered, texture2D(within, vScreen + vec2(cos(float(tap) * 0.7854), sin(float(tap) * 0.7854)) * 0.0025).a);
          clear = 1.0 - smoothstep(0.05, 0.5, covered);
        }` : ""}
        ${flame ? `
        float n = sfbm(vec2(p.x * 2.2 + vSeed, p.y * 1.6 - time * 2.6 - vSeed * 3.0));
        float shape = 1.0 - smoothstep(0.25, 0.95, length(vec2(p.x * (1.2 + max(p.y, 0.0) * 1.6), p.y * 0.8 + 0.1)) + (n - 0.5) * 1.1);
        vec3 colour = mix(vLook.rgb, vec3(1.0, 0.85, 0.55) * max(vLook.r, vLook.g), pow(shape, 3.0) * 0.7);
        gl_FragColor = vec4(colour * shape * 1.7, vLook.a * clear);` : `
        float n = sfbm(p * 1.7 + vSeed * 9.0 + vec2(0.0, -time * 0.16));
        float shape = (1.0 - smoothstep(0.25, 1.0, length(p) + (n - 0.5) * 0.9)) * smoothstep(0.2, 0.65, n);
        gl_FragColor = vec4(vLook.rgb * (0.65 + 0.7 * sfbm(p * 3.1 + vSeed)) * (1.0 + p.y * 0.3), shape * vLook.a);`}
      }`});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = flame ? 9 : 8;
  mesh.userData.line = line;
  let used = 0;
  mesh.start = () => { used = 0; };
  mesh.put = (x, y, z, size, colour, alpha, own = 0) => {
    if (used >= count || alpha <= 0.003) return;
    spot.set([x, y, z, size], used * 4);
    look.set([colour.r, colour.g, colour.b, alpha], used * 4);
    seed[used] = own % 17;
    used += 1;
  };
  mesh.finish = () => {
    geometry.instanceCount = used;
    for (const name of ["aSpot", "aLook", "aSeed"]) geometry.attributes[name].needsUpdate = true;
  };

  return mesh;
}

// beams that swing from the towers
function buildBeams(count) {
  const geometry = new THREE.CylinderGeometry(16, 1.4, 420, 24, 1, true).translate(0, 210, 0);
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {colour: {value: new THREE.Color(0xdfe8ff)}, power: {value: 0}},
    vertexShader: `varying vec3 vSeen, vNormal_; varying float vUp;
      void main() { vUp = position.y / 420.0; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; vNormal_ = normalMatrix * normal; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `uniform vec3 colour; uniform float power; varying vec3 vSeen, vNormal_; varying float vUp;
      void main() {
        float soft = pow(abs(dot(normalize(vNormal_), normalize(vSeen))), 2.2);
        gl_FragColor = vec4(colour * soft * pow(1.0 - vUp, 1.3) * power, 1.0);
      }`});
  const list = Array.from({length: count}, () => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 7;
    return mesh;
  });

  return {list, material};
}

function buildEmbers(count, random) {
  const position = new Float32Array(count * 3), own = new Float32Array(count);
  for (let number = 0; number < count; number += 1) {
    position.set([(random() - 0.5) * 2, random(), (random() - 0.5) * 2], number * 3);
    own[number] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("aOwn", new THREE.BufferAttribute(own, 1));
  const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {time: SKY_UNIFORMS.time, middle: {value: new THREE.Vector3()}, box: {value: new THREE.Vector3(90, 60, 90)}, rise: {value: 1},
               colour: {value: new THREE.Color(0xff6a20)}, power: {value: 1}, height: {value: 1080}},
    vertexShader: `attribute float aOwn; uniform float time, rise, height; uniform vec3 middle, box; varying float vShine;
      void main() {
        vec3 place = position * box;
        place.y = mod(position.y * box.y + time * rise * (1.5 + aOwn * 4.0), box.y);
        place.x += sin(time * (0.4 + aOwn) + aOwn * 40.0) * 2.5;
        place.z += cos(time * (0.3 + aOwn) + aOwn * 71.0) * 2.5;
        place.xz += middle.xz;
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        vShine = (0.5 + 0.5 * sin(time * (3.0 + aOwn * 9.0) + aOwn * 100.0)) * smoothstep(0.0, 4.0, place.y) * smoothstep(box.y, box.y * 0.6, place.y) * smoothstep(3.0, 14.0, -seen.z);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((0.14 + aOwn * aOwn * 0.34) * height * 0.9 / -seen.z, 1.0, 14.0);
      }`,
    fragmentShader: `uniform vec3 colour; uniform float power; varying float vShine;
      void main() { float soft = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(colour * vShine * soft * power * 2.6, 1.0); }`});
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 10;

  return points;
}

export function buildSky(random) {
  const group = new THREE.Group();
  const dome = buildDome();
  const deck = buildDeck();
  const beams = buildBeams(10);
  const embers = buildEmbers(2600, random);
  group.add(dome, deck, embers, ...beams.list);

  return {group, dome, deck, beams, embers};
}
