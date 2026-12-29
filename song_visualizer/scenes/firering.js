// Perfume of Fire: a dancer in a ring of fire between old standing stones at night. The ring is a tube of flames that plays the song: each flame stands as high as its own
// sound is loud. Metal salts colour the fire, as they do in real flames, and a ribbon of perfumed smoke winds up around her.
import * as THREE from "three";
import {buildDancer, findMoveStep, loadDances} from "../kit/dancing-dancer.js";
import {buildCircle, buildCrowd, change, file, findShot, one, readAt, row, trail} from "../kit/dancing-plan.js";
import {ADDED, buildGroundName, loadSurface, NOISE} from "../kit/dancing-stage.js";
import {SCENE_DICT} from "../kit/firering-scenes.js";
import {buildRandom, clamp, findBeatShare, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const FRAME_HIGH = 2.45;           // how high the clip's whole frame is in the place, so that she is about 1.75 high
const DANCERS = 40;                // the most that are seen at once
const JETS = 32, FAR_JETS = 16;    // the flames that are heard one by one: in the ring round her, and in the far ring before the stones
const FAR_RING = 11, STONES = 15, STONE_RING = 14.5;

// The moves: the seconds of a clip in which one begins and ends, and the beats of the song it lasts
const MOVE_DICT = {
  turn: {clip: "eva-turn", from: 0.4, to: 2.2, beats: 4},
  leg: {clip: "eva-turn", from: 2.2, to: 4.0, beats: 4},
  whirl: {clip: "eva-whirl", from: 0.4, to: 2.2, beats: 4},
  reach: {clip: "eva-whirl", from: 2.2, to: 4.0, beats: 4},
  open: {clip: "eva-open", from: 0.4, to: 2.2, beats: 4},
  bend: {clip: "eva-open", from: 2.2, to: 4.0, beats: 4},
  wave: {clip: "eva-hop", from: 0.4, to: 2.2, beats: 4},
  arms: {clip: "eva-hop", from: 2.2, to: 4.0, beats: 4},
  swing: {clip: "eva-near", from: 0.4, to: 2.2, beats: 4},
  hips: {clip: "eva-near", from: 2.2, to: 4.0, beats: 4},
  step: {clip: "eva-step", from: 0.4, to: 2.2, beats: 4},
  duck: {clip: "eva-step", from: 2.2, to: 4.0, beats: 4},
};

// `core` is the hottest part of a flame, `body` most of it, `tip` its ends; `scent` colours the ribbon of smoke
const COLOUR_DICT = {
  ember: {core: [1.7, 1.05, 0.38], body: [1.5, 0.42, 0.05], tip: [0.85, 0.09, 0.01], scent: [0.34, 0.16, 0.62], night: [0.010, 0.013, 0.030]},      // plain fire
  rose: {core: [1.7, 0.80, 0.85], body: [1.45, 0.14, 0.34], tip: [0.62, 0.03, 0.30], scent: [0.75, 0.42, 0.14], night: [0.016, 0.009, 0.026]},       // lithium and strontium burn red
  copper: {core: [0.75, 1.6, 1.25], body: [0.06, 1.05, 0.55], tip: [0.02, 0.35, 0.62], scent: [0.70, 0.20, 0.42], night: [0.006, 0.016, 0.026]},     // copper burns green and blue
  violet: {core: [1.35, 1.0, 1.75], body: [0.58, 0.20, 1.40], tip: [0.22, 0.05, 0.72], scent: [0.85, 0.45, 0.12], night: [0.012, 0.008, 0.030]},     // potassium burns violet
  gold: {core: [1.8, 1.45, 0.75], body: [1.55, 0.85, 0.16], tip: [1.05, 0.30, 0.03], scent: [0.50, 0.40, 0.75], night: [0.014, 0.013, 0.026]},       // sodium burns yellow
};

// ---- the light of the fire ----

// Every flame is a lamp: where it stands and how high it burns is the same for the flames one sees and for all they shine on
function buildLights() {
  return {core: {value: new THREE.Color()}, body: {value: new THREE.Color()}, tip: {value: new THREE.Color()}, scent: {value: new THREE.Color()}, night: {value: new THREE.Color()},
          jets: {value: new Float32Array(JETS)}, farJets: {value: new Float32Array(FAR_JETS)}, ring: {value: 3.2}, flash: {value: 0}, now: {value: 0}, dim: {value: 1}};
}

const LIGHT_CODE = `
  uniform vec3 core, body, tip, scent, night; uniform float jets[${JETS}], farJets[${FAR_JETS}]; uniform float ring, flash, now, dim;
  const float ROUND = 6.2831853;
  // what the flames shine on a point, and in w how much of them it mirrors towards the eye
  vec4 fireAt(vec3 p, vec3 n, vec3 bounce, float gloss) {
    float sum = 0.0, shine = 0.0;
    for (int k = 0; k < ${JETS}; k += 2) {
      float high = (jets[k] + jets[k + 1]) * 0.5, at = (float(k) + 0.5) / ${JETS}.0 * ROUND; if (high < 0.02) continue;
      vec3 way = vec3(sin(at) * ring, 0.12 + high * 0.42, cos(at) * ring) - p; float away = length(way); way /= away;
      float strong = high * (0.82 + 0.36 * grain(vec2(now * 7.0, float(k) * 3.7)));
      sum += strong * (0.10 + 0.90 * max(0.0, dot(n, way))) / (0.45 + away * away * 0.55);
      shine += strong * pow(max(0.0, dot(bounce, way)), gloss);
    }
    for (int k = 0; k < ${FAR_JETS}; k++) {
      float high = farJets[k], at = (float(k) + 0.5) / ${FAR_JETS}.0 * ROUND; if (high < 0.02) continue;
      vec3 way = vec3(sin(at) * ${FAR_RING}.0, 0.2 + high * 0.42, cos(at) * ${FAR_RING}.0) - p; float away = length(way); way /= away;
      float strong = high * (0.82 + 0.36 * grain(vec2(now * 6.0, 90.0 + float(k) * 5.1)));
      sum += strong * (0.10 + 0.90 * max(0.0, dot(n, way))) / (0.45 + away * away * 0.40);
      shine += strong * pow(max(0.0, dot(bounce, way)), gloss);
    }
    return vec4(mix(body, core, 0.35) * sum, shine);
  }
  vec3 intoNight(vec3 colour, vec3 p) {
    return mix(night * 1.6 + tip * flash * 0.02, colour, exp(-max(0.0, distance(p, cameraPosition) - 5.0) * 0.045)) * dim;
  }`;

// ---- the place ----

// The night: stars above, and the glow of the fire in the smoke that hangs over the stones
function buildNight(parent, lights) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({uniforms: lights, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vWay; ${NOISE} ${LIGHT_CODE}
      void main() {
        vec3 way = normalize(vWay); float high = max(0.0, way.y); float turn = atan(way.x, -way.z); vec2 at = vec2(turn * 2.0, way.y * 3.0);      // counted from behind her, so that the seam lies behind the camera
        float smoke = smoothstep(0.38, 0.85, cloud(at * vec2(1.3, 2.0) + vec2(now * 0.012, -now * 0.035)));
        vec2 field = vec2(turn * 60.0, asin(way.y) * 60.0), spot = floor(field);
        float star = step(0.985, chance(spot)) * smoothstep(0.22, 0.02, length(fract(field) - 0.5)) * (0.35 + 0.65 * chance(spot + 5.0)) * (0.75 + 0.25 * sin(now * 3.0 + chance(spot + 2.0) * 40.0));
        vec3 colour = night * (0.7 + 1.6 * exp(-high * 4.0)) + vec3(0.55, 0.62, 0.8) * star * smoothstep(0.05, 0.3, high) * (1.0 - smoke);
        colour += (body * 0.055 + tip * 0.05) * smoke * exp(-high * 2.6) * (0.35 + flash);
        gl_FragColor = vec4(colour * dim, 1.0);
      }`}));
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  parent.add(mesh);
}

// Worn basalt slabs, seen in a photo, that shine where the fire is mirrored in them
function buildGround(parent, lights, picture) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(40, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: {...lights, picture: {value: picture}},
    vertexShader: "varying vec3 vWhere; void main() { vWhere = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D picture; varying vec3 vWhere; ${NOISE} ${LIGHT_CODE}
      float highAt(vec2 at) { return dot(texture2D(picture, at).rgb, vec3(0.33)); }
      void main() {
        vec2 at = vWhere.xz / vec2(3.6, 2.06); vec3 own = texture2D(picture, at).rgb; float step_ = 0.0016, here = highAt(at);
        vec3 n = normalize(vec3((here - highAt(at + vec2(step_, 0.0))) * 1.5, 1.0, (here - highAt(at + vec2(0.0, step_))) * 1.5));
        vec3 eye = normalize(vWhere - cameraPosition), bounce = reflect(eye, normalize(vec3(n.x * 0.6, 1.0, n.z * 0.6)));
        vec4 fire = fireAt(vWhere, n, bounce, 90.0);
        float slant = pow(1.0 - max(0.0, -eye.y), 3.0), worn = smoothstep(0.06, 0.26, here);
        vec3 colour = own * own * 1.5 * fire.rgb + mix(body, core, 0.3) * fire.w * (0.03 + 0.34 * slant) * (0.25 + 0.75 * worn);
        // ash that glows where the ring burns
        float line = abs(length(vWhere.xz) - ring); colour += (body * 0.5 + tip) * exp(-line * 16.0) * (0.10 + 0.5 * flash) * cloud(vWhere.xz * 9.0 + now * 0.4);
        gl_FragColor = vec4(intoNight(colour, vWhere), 1.0);
      }`}));
  mesh.renderOrder = 0;
  parent.add(mesh);
}

// Tall stones that lean a little, each another one; the fire runs its light up and down on them
function buildStones(parent, lights, picture) {
  const random = buildRandom(41);
  const material = new THREE.ShaderMaterial({uniforms: {...lights, picture: {value: picture}},
    vertexShader: `varying vec3 vWhere, vNormal_; varying vec2 vAt;
      void main() { vec4 place = modelMatrix * vec4(position, 1.0); vWhere = place.xyz; vNormal_ = normalize(mat3(modelMatrix) * normal); vAt = uv; gl_Position = projectionMatrix * viewMatrix * place; }`,
    fragmentShader: `uniform sampler2D picture; varying vec3 vWhere, vNormal_; varying vec2 vAt; ${NOISE} ${LIGHT_CODE}
      void main() {
        vec3 own = texture2D(picture, vAt).rgb, n = normalize(vNormal_); float high = dot(own, vec3(0.33));
        vec2 slope = vec2(dFdx(high), dFdy(high)); vec3 along = dFdx(vWhere), down = dFdy(vWhere);
        n = normalize(n - (along * slope.x + down * slope.y) / max(1e-6, dot(along, along) + dot(down, down)) * 0.09);
        vec4 fire = fireAt(vWhere, n, reflect(normalize(vWhere - cameraPosition), n), 20.0);
        vec3 colour = own * own * 4.0 * fire.rgb + body * fire.w * 0.010 + own * night * 3.0;
        gl_FragColor = vec4(intoNight(colour, vWhere), 1.0);
      }`});
  for (let number = 0; number < STONES; number += 1) {
    const at = ((number + 0.5) / STONES) * Math.PI * 2 + (random() - 0.5) * 0.12, high = 4.6 + random() * 3.6, wide = 1.5 + random() * 0.8, deep = 0.8 + random() * 0.4;
    const shape = new THREE.BoxGeometry(wide, high, deep, 10, 26, 6).translate(0, high / 2 - 0.3, 0), place = shape.attributes.position, own = random() * 50;
    for (let point = 0; point < place.count; point += 1) {      // a grown stone: narrower and broken at the top, no straight edge
      const x = place.getX(point), y = place.getY(point), z = place.getZ(point), share = y / high, narrow = 1 - 0.30 * share * share;
      const push = Math.sin(y * 2.3 + own + x * 1.7) * 0.07 + Math.sin(y * 5.1 + own * 2 + z * 3) * 0.035;
      const corner = 1 - 0.16 * Math.pow(Math.abs((2 * x) / wide), 4) * Math.pow(Math.abs((2 * z) / deep), 4);
      place.setXYZ(point, (x * narrow + push) * corner, y - Math.max(0, share - 0.86) * high * (0.35 + 0.5 * Math.sin(x * 2.4 + own)), (z * narrow + push * 0.8) * corner);
    }
    shape.computeVertexNormals();
    const stone = new THREE.Mesh(shape, material);
    stone.position.set(Math.sin(at) * STONE_RING, 0, Math.cos(at) * STONE_RING);
    stone.rotation.set((random() - 0.5) * 0.08, at + (random() - 0.5) * 0.3, (random() - 0.5) * 0.10);
    parent.add(stone);
  }
}

// ---- the fire ----

// A wall of flames round the middle. `ringName` is its row of heights; several walls close behind each other give the fire its depth
function buildFlames(parent, lights, {count, ringName, radius, most, order, layers}) {
  for (let layer = 0; layer < layers; layer += 1) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 180, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({...ADDED, uniforms: {...lights, layer: {value: layer}},
      vertexShader: `uniform float ring; varying vec3 vWhere; varying float vTurn, vHigh;
        void main() {
          float wide = ${radius ? radius.toFixed(1) : "ring"} + ${(layer * 0.16).toFixed(2)}; vTurn = atan(position.x, position.z); vHigh = position.y * ${most.toFixed(1)};
          vWhere = vec3(position.x * wide, vHigh, position.z * wide); gl_Position = projectionMatrix * viewMatrix * vec4(vWhere, 1.0);
        }`,
      fragmentShader: `uniform float layer; varying vec3 vWhere; varying float vTurn, vHigh; ${NOISE} ${LIGHT_CODE}
        void main() {
          float turn = atan(vWhere.x, vWhere.z), place = fract(turn / ROUND + 1.0) * ${count}.0 - 0.5, share = fract(place); int first = int(mod(floor(place) + ${count}.0, ${count}.0)), next = int(mod(float(first) + 1.0, ${count}.0));
          float high = mix(${ringName}[first], ${ringName}[next], share * share * (3.0 - 2.0 * share));
          if (high < 0.015) discard;
          // the flames stay as wide as they are when the ring opens: they are counted along its line
          float along = atan(vWhere.x, -vWhere.z) * length(vWhere.xz) + layer * 13.7, own = layer * 5.3;
          float reach = high * (0.55 + 0.95 * cloud(vec2(along * 1.5 + own, now * 1.7)));
          float sway = (cloud(vec2(along * 0.9, vHigh * 1.2 - now * 2.2 + own)) - 0.5) * vHigh * 0.9;
          float lick = cloud(vec2((along + sway) * 4.2, vHigh * 1.9 / (0.5 + high * 0.5) - now * 3.6 + own)), part = vHigh / reach;
          float hot = lick * 1.15 + 0.42 - part * 1.12 - 0.12 * layer;
          float seen = smoothstep(0.12, 0.62, hot) * smoothstep(0.0, 0.03, vHigh);
          vec3 colour = mix(tip, body, smoothstep(0.15, 0.55, hot)); colour = mix(colour, core, smoothstep(0.55, 1.05, hot) * (1.0 - 0.6 * part));
          colour = mix(colour, vec3(0.05, 0.16, 0.85), exp(-vHigh * 22.0) * 0.75);      // where the gas comes out it burns blue
          gl_FragColor = vec4(colour * seen * (0.52 - 0.13 * layer) * dim, 0.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = order + 0.01 * (layers - layer);
    parent.add(mesh);
  }
}

const EMBERS = 1500;

// Sparks that leave the flames, turn in the hot air and go out
function buildEmbers(parent, lights) {
  const random = buildRandom(7), geometry = new THREE.BufferGeometry(), own = new Float32Array(EMBERS * 4);
  for (let number = 0; number < own.length; number += 1) own[number] = random();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(EMBERS * 3), 3));
  geometry.setAttribute("aOwn", new THREE.BufferAttribute(own, 4));
  const uniforms = {...lights, tall: {value: 1}, heat: {value: 0}};
  const mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({...ADDED, uniforms,
    vertexShader: `attribute vec4 aOwn; varying float vBright; uniform float ring, now, tall, heat;
      void main() {
        float life = 2.4 + aOwn.y * 3.0, age = fract(now / life + aOwn.x), at = aOwn.z * 6.2831853 + age * (aOwn.w - 0.5) * 1.6;
        float wide = (aOwn.w < 0.62 ? ring : ${FAR_RING}.0) + sin(age * 9.0 + aOwn.x * 30.0) * 0.35 * age;
        vec3 place = vec3(sin(at) * wide, 0.1 + age * (2.2 + aOwn.y * 4.0), cos(at) * wide) + vec3(sin(now * 1.3 + aOwn.x * 20.0), 0.0, cos(now * 1.1 + aOwn.y * 20.0)) * 0.12 * age;
        vec4 seen = viewMatrix * vec4(place, 1.0); gl_Position = projectionMatrix * seen;
        vBright = (1.0 - age) * smoothstep(0.0, 0.05, age) * step(aOwn.x * 1.02, heat) * (0.55 + 0.45 * sin(now * 14.0 + aOwn.z * 60.0));
        gl_PointSize = min(tall * 0.0085, tall * (0.008 + 0.014 * aOwn.y) / max(0.4, -seen.z));
      }`,
    fragmentShader: `varying float vBright; ${NOISE} ${LIGHT_CODE}
      void main() { float off = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(mix(body, core, vBright) * smoothstep(1.0, 0.15, off) * vBright * 1.9 * dim, 0.0); }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3.6;
  parent.add(mesh);

  return {show(heat, tall) { uniforms.heat.value = heat; uniforms.tall.value = tall; }};
}

// ---- the perfume ----

const RIBBONS = 3, RIBBON_STEPS = 220;

// Ribbons of smoke that wind up around her, half of each before her and half behind
function buildPerfume(parent, lights) {
  const place = [], index = [];
  for (let step = 0; step <= RIBBON_STEPS; step += 1) for (const side of [-1, 1]) place.push(step / RIBBON_STEPS, side, 0);
  for (let step = 0; step < RIBBON_STEPS; step += 1) index.push(step * 2, step * 2 + 1, step * 2 + 2, step * 2 + 2, step * 2 + 1, step * 2 + 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(place), 3));
  geometry.setIndex(index);
  const strength = {value: 0};
  for (const isFront of [0, 1]) {
    for (let ribbon = 0; ribbon < RIBBONS; ribbon += 1) {
      const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({...ADDED, uniforms: {...lights, strength, own: {value: ribbon}, isFront: {value: isFront}},
        vertexShader: `uniform float now, own; varying float vAge, vSide, vFront, vSeen;
          vec3 pathAt(float age) {
            float at = own * ${((Math.PI * 2) / RIBBONS).toFixed(4)} + age * (5.4 + own) - now * 1.15, wide = 0.42 + age * 0.62 + 0.10 * sin(age * 11.0 - now * 1.7 + own * 2.0);
            return vec3(sin(at) * wide, 0.05 + age * 2.9 + 0.08 * sin(age * 17.0 - now * 2.0 + own), cos(at) * wide);
          }
          void main() {
            // where the ribbon runs straight at the eye it has no side to show: it is narrow there and fades
            float age = position.x; vec3 here = pathAt(age), way = normalize(pathAt(age + 0.004) - here), across = cross(way, normalize(here - cameraPosition)); float open = length(across);
            vec3 place = here + across / max(open, 0.05) * position.y * (0.03 + age * 0.26) * smoothstep(0.05, 0.6, open);
            vSeen = smoothstep(0.12, 0.6, open); vAge = age; vSide = position.y; vFront = dot(normalize(vec2(cameraPosition.x, cameraPosition.z)), here.xz); gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
          }`,
        fragmentShader: `uniform float strength, own, isFront; varying float vAge, vSide, vFront, vSeen; ${NOISE} ${LIGHT_CODE}
          void main() {
            if ((vFront > 0.0) != (isFront > 0.5)) discard;
            float thread = cloud(vec2(vAge * 26.0 - now * 2.4, vSide * 1.7 + own * 9.0 + sin(vAge * 20.0 - now) * 0.4)), line = pow(1.0 - abs(2.0 * cloud(vec2(vAge * 7.0 - now * 0.8, vSide * 2.4 + own * 4.0)) - 1.0), 5.0);
            float seen = (0.30 * thread + 0.75 * line) * pow(1.0 - vSide * vSide, 1.4) * smoothstep(0.0, 0.05, vAge) * pow(1.0 - vAge, 1.1) * vSeen;
            gl_FragColor = vec4((scent * 1.25 + body * 0.16) * seen * strength * dim, 0.0);
          }`}));
      mesh.frustumCulled = false;
      mesh.renderOrder = isFront ? 3.4 : 2.7;
      parent.add(mesh);
    }
  }

  return {show(power) { strength.value = power; }};
}

// A soft dark place under each dancer, so that she stands on the stones
function buildFootShade(parent) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 0.75).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false, depthTest: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vAt; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.72 * pow(max(0.0, 1.0 - length(vAt)), 1.3)); }"}), DANCERS);
  const place = new THREE.Matrix4();
  mesh.frustumCulled = false;
  mesh.renderOrder = 1.5;
  parent.add(mesh);

  return {show(list) {
    list.forEach(({x, z}, number) => mesh.setMatrixAt(number, place.makeTranslation(x, 0.004, z)));
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
  }};
}

// ---- what is danced ----

// One in the middle, then one more beside or behind her with each four beats
function stepIn(beat, isTall) {
  const placeList = [[0, 0], [-1, -0.5], [1, -0.5], [-2, -1.1], [2, -1.1], [-0.5, -1.6], [0.5, -1.6]], gap = isTall ? 0.66 : 1.35, moveList = ["wave", "open", "step", "whirl", "duck", "turn", "arms"];

  return placeList.map(([x, z], number) => {
    const age = beat - number * 4 + 4;
    return {x: x * gap, z, move: moveList[number], body: smooth(0.5, 3, age), rim: smooth(0, 2, age), sparks: smooth(0, 0.6, age) * (1 - smooth(1.5, 4, age)), whole: smooth(0, 0.4, age), isTurned: number % 2 === 1};
  });
}

// Where the camera is: how far away, how high, what height it looks at, and how far it has gone round her
const EYES = {
  far: ({share, isTall}) => ({away: mix(7.4, 6.4, share) * (isTall ? 0.95 : 1), high: 1.1, look: 1.25, turn: mix(-0.10, 0.14, share)}),
  whole: ({share, isTall}) => ({away: mix(4.7, 4.2, share) * (isTall ? 1.12 : 1), high: 0.9, look: 1.02, turn: mix(0.20, -0.10, share)}),
  near: ({share, isTall}) => ({away: mix(2.9, 2.6, share) * (isTall ? 1.12 : 1), high: 1.32, look: 1.30, turn: mix(-0.18, 0.10, share)}),
  low: ({share, isTall}) => ({away: mix(4.4, 3.8, share) * (isTall ? 1.2 : 1), high: 0.22, look: 1.15, turn: mix(-0.28, 0.08, share)}),
  round: ({share, isTall}) => ({away: isTall ? 4.9 : 4.4, high: mix(0.5, 1.7, share), look: 1.0, turn: mix(-0.9, 0.9, share)}),
  wide: ({share, isTall}) => ({away: mix(6.9, 6.0, share) * (isTall ? 1.05 : 1), high: mix(0.6, 1.3, share), look: 1.2, turn: mix(0.18, -0.18, share)}),
  rise: ({share, isTall}) => ({away: mix(5.4, 8.4, share) * (isTall ? 1.05 : 1), high: mix(0.5, 4.6, smooth(0, 1, share)), look: mix(1.15, 0.6, share), turn: mix(-0.2, 0.3, share)}),
};

const SHOW = ["turn", "wave", "open"], CHANGE = ["whirl", "step", "bend"];      // each name in a row is a step in other clothes: red, black and gold, ash white

const INTRO_BEATS = 12;                                                                   // the bowed string before the first drum; the parts count from there
const LAST_BURST = (beat) => (beat < 16 ? 0 : 1.2 * Math.exp((16 - beat) * 0.45));       // the song's last hit, after the ring has gone out

// `fire`: how high the ring burns; `far`: the same for the flames before the stones; `ring`: how wide the ring is; `lit`: how much of the ring burns; `scent`: the ribbon of smoke
const PART_LIST = [
  {from: -99, colours: "ember", fire: 0.22, far: 0, ring: 3.0, lit: (beat) => smooth(87, 99, beat) * 0.4, scent: 0.35, shots: [
    {eye: "far", beats: 999, lay: () => one({move: "open", pace: 0.5, isSoft: true, body: 0.03, rim: 0.7})}]},
  {from: 0, colours: "ember", fire: 0.35, far: 0, ring: 3.0, lit: (beat) => 0.4 + 0.6 * smooth(0, 30, beat), scent: 0.8, shots: [
    {eye: "whole", lay: () => one({move: "open", pace: 0.5, isSoft: true, body: 0.25, rim: 0.9})},
    {eye: "near", lay: () => one({move: "bend", pace: 0.5, isSoft: true, body: 0.6})},
    {eye: "round", lay: () => one({move: "wave", body: 0.8})},
    {eye: "low", lay: () => one({move: "arms"})}]},
  {from: 32, colours: "ember", fire: 0.5, far: 0.1, ring: 3.0, scent: 0.8, shots: [      // one more of her steps in with every four beats, until the drop
    {eye: "whole", lay: ({beat, isTall}) => stepIn(beat, isTall)}, {eye: "wide", lay: ({beat, isTall}) => stepIn(beat, isTall)},
    {eye: "low", lay: ({beat, isTall}) => stepIn(beat, isTall)}, {eye: "wide", lay: ({beat, isTall}) => stepIn(beat, isTall)}]},
  {from: 64, colours: "ember", fire: 1.1, far: 0.9, ring: (beat) => mix(1.2, 4.6, 1 - Math.pow(1 - clamp(beat / 4), 3)), shots: [      // great moment 1: the ring bursts open round five of her
    {eye: "rise", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: SHOW[(number + 1) % 3], late: Math.abs(number - 2)}))},
    {eye: "low", lay: ({colours}) => [...trail(6, 0.22, colours, {move: "whirl"}), ...one({move: "whirl"})]},
    {eye: "whole", lay: ({beat}) => one({move: change(CHANGE, beat, 2)})},
    {eye: "wide", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: "wave", late: number * 0.5, isTurned: number > 2}))}]},
  {from: 96, colours: "rose", fire: 1.0, far: 0.7, ring: 3.6, scent: 0.5, shots: [
    {eye: "round", lay: ({colours}) => [...trail(6, 0.25, colours, {move: "turn"}), ...one({move: "turn"})]},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(7, 0.16, colours, {move: "hips"}), ...one({move: "hips"})]},
    {eye: "low", beats: 4, lay: ({colours}) => [...trail(7, 0.18, colours, {move: "leg"}), ...one({move: "leg"})]},
    {eye: "whole", lay: ({isTall}) => row(2, isTall ? 0.95 : 1.7, (number) => ({move: number ? "step" : "open", isTurned: number === 1}))},
    {eye: "wide", lay: ({beat, isTall}) => buildCircle(isTall ? 6 : 8, isTall ? 1.15 : 2.2, beat, (number) => ({move: SHOW[number % 3]}))}]},
  {from: 128, colours: "copper", fire: 0.95, far: 0.6, ring: 3.6, scent: 0.5, shots: [
    {eye: "whole", lay: ({beat}) => one({move: change(SHOW, beat, 2)})},
    {eye: "low", lay: ({isTall}) => row(3, isTall ? 0.95 : 1.6, (number) => ({move: CHANGE[number], isTurned: number === 0}))}]},
  {from: 144, colours: "copper", fire: 0.35, far: 0.2, ring: 3.0, scent: 1.1, shots: [      // the second verse: the fire falls, the perfume rises
    {eye: "near", lay: () => one({move: "bend", pace: 0.5, isSoft: true, body: 0.75})},
    {eye: "round", lay: () => one({move: "reach", pace: 0.5, isSoft: true, body: 0.7})}]},
  {from: 160, colours: "violet", fire: 1.1, far: 0.9, ring: 4.4, shots: [
    {eye: "wide", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: "leg", late: Math.abs(number - 2) * 0.5, isTurned: number > 2}))},
    {eye: "whole", beats: 4, lay: ({beat}) => one({move: change(SHOW, beat, 1)})},                       // other clothes on every beat
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.15, colours, {move: "swing"}), ...one({move: "swing"})]},
    {eye: "low", lay: ({isTall}) => file(6, (number) => ({move: "whirl", x: number % 2 ? 0.55 : -0.55, isTurned: number % 2 === 1}))},
    {eye: "round", lay: ({isTall}) => row(3, isTall ? 0.95 : 1.6, (number) => ({move: "step", late: number * 0.5}))}]},
  {from: 192, colours: "ember", fire: 1.15, far: 1.0, ring: 4.0, shots: [      // the guitar solo
    {eye: "low", lay: ({colours}) => [...trail(8, 0.22, colours, {move: "whirl", isTurned: true}), ...one({move: "whirl", isTurned: true})]},
    {eye: "wide", lay: ({beat, isTall}) => buildCircle(isTall ? 6 : 8, isTall ? 1.15 : 2.3, -beat, (number) => ({move: CHANGE[number % 3], late: (number % 3) * 0.5}))},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.15, colours, {move: "hips", isTurned: true}), ...one({move: "hips", isTurned: true})]},
    {eye: "whole", beats: 4, lay: ({beat}) => one({move: change(CHANGE, beat, 1), isTurned: true})},
    {eye: "rise", lay: ({isTall}) => row(3, isTall ? 0.95 : 1.6, (number) => ({move: SHOW[number], isTurned: number === 2}))}]},
  {from: 224, colours: "gold", fire: 1.05, far: 0.8, ring: 3.8, shots: [
    {eye: "round", lay: ({colours}) => [...trail(6, 0.3, colours, {move: "reach"}), ...one({move: "reach"})]},
    {eye: "wide", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: "duck", late: number * 0.25}))}]},
  {from: 240, colours: "ember", fire: 0.10, far: 0, ring: 2.6, scent: 1.3, shots: [      // great moment 2: time nearly stands still, and she is made of embers
    {eye: "round", lay: () => one({move: "leg", pace: 0.25, isSoft: true, body: 0, rim: 0.06, sparks: 1})},
    {eye: "near", lay: ({share}) => one({move: "open", pace: 0.25, isSoft: true, body: share * 0.5, rim: 0.1 + share * 0.4, sparks: 1 - share * 0.7})}]},
  {from: 256, colours: "rose", fire: 1.2, far: 1.1, ring: 4.6, shots: [
    {eye: "low", lay: ({isTall}) => row(isTall ? 3 : 5, isTall ? 0.95 : 1.4, (number) => ({move: SHOW[number % 3]}))},
    {eye: "whole", beats: 4, lay: ({beat}) => one({move: change(SHOW, beat, 1)})},
    {eye: "near", beats: 4, lay: ({colours}) => [...trail(8, 0.15, colours, {move: "swing", isTurned: true}), ...one({move: "swing", isTurned: true})]},
    {eye: "wide", lay: ({beat, isTall}) => buildCircle(isTall ? 6 : 9, isTall ? 1.15 : 2.4, beat, (number) => ({move: "whirl", late: (number % 3) * 0.5}))},
    {eye: "low", lay: ({colours}) => [...trail(8, 0.22, colours, {move: "turn"}), ...one({move: "turn"})]}]},
  {from: 288, colours: "ember", fire: 1.3, far: 1.3, ring: 8.6, shots: [      // great moment 3: the crowd inside a ring as wide as the place
    {eye: "rise", lay: ({isTall}) => buildCrowd(isTall, (rank, place) => ({move: SHOW[(rank + place) % 3]}))},
    {eye: "wide", lay: ({isTall}) => buildCrowd(isTall, (rank) => ({move: "wave", late: rank * 0.5}))}]},
  {from: 304, colours: "violet", fire: 0.4, far: 0.3, ring: 3.0, scent: 1.1, shots: [
    {eye: "near", lay: ({colours}) => [...trail(5, 0.3, colours, {move: "bend", ghost: 0.18}), ...one({move: "bend", pace: 0.5, isSoft: true, body: 0.8})]},
    {eye: "round", lay: () => one({move: "turn", pace: 0.5, isSoft: true, body: 0.85})}]},
  {from: 320, colours: "ember", fire: 1.35, far: 1.4, ring: 8.6, shots: [
    {eye: "low", lay: ({isTall}) => buildCrowd(isTall, (rank, place) => ({move: CHANGE[(rank + place) % 3]}))},
    {eye: "rise", lay: ({isTall}) => buildCrowd(isTall, (rank, place) => ({move: "whirl", isTurned: (rank + place) % 2 === 1, late: rank * 0.5}))}]},
  {from: 336, colours: "ember", fire: (beat) => 0.7 * (1 - smooth(4, 14, beat)) + LAST_BURST(beat), far: (beat) => LAST_BURST(beat), ring: 3.0, lit: (beat) => (beat < 16 ? 1 - smooth(4, 15, beat) : 1), scent: (beat) => 1 - smooth(12, 20, beat), shots: [
    {eye: "whole", beats: 99, lay: ({beat}) => one({move: "open", pace: 0.5, isSoft: true, body: 0.8 * (1 - 0.8 * smooth(3, 12, beat)) + 0.8 * LAST_BURST(beat), rim: 1})}]},
];

export async function buildFirering({renderer, song}) {
  const stage = buildStage(renderer, {fov: 35, glow: 0.24, glowRadius: 0.5, glowFrom: 0.9, tallWider: 1});
  const [danceDict, groundPicture, stonePicture] = await Promise.all([loadDances("firering", SCENE_DICT), loadSurface("firering", "ground"), loadSurface("firering", "stone")]);
  const lights = buildLights(), tall = renderer.getSize(new THREE.Vector2()).y;
  buildNight(stage.scene, lights);
  buildGround(stage.scene, lights, groundPicture);
  buildStones(stage.scene, lights, stonePicture);
  buildFlames(stage.scene, lights, {count: FAR_JETS, ringName: "farJets", radius: FAR_RING, most: 6, order: 2.0, layers: 2});
  buildFlames(stage.scene, lights, {count: JETS, ringName: "jets", radius: 0, most: 4, order: 2.3, layers: 3});
  const embers = buildEmbers(stage.scene, lights), perfume = buildPerfume(stage.scene, lights), footShade = buildFootShade(stage.scene), name = buildGroundName(stage.scene, {colour: "#ffd9a8"});
  const dancerList = Array.from({length: DANCERS}, () => buildDancer(stage.scene));
  const beatList = song.buildPulse().map((beat) => beat.t);
  const {isTall} = stage;

  const draw = (t, now) => {
    const beat = findBeatShare(beatList, t) - INTRO_BEATS;
    const part = PART_LIST[Math.max(0, PART_LIST.findLastIndex((entry) => entry.from <= beat + 1e-3))], inPart = beat - part.from, isIntro = part === PART_LIST[0], isEnd = part === PART_LIST.at(-1);
    const {shot, inShot, share: ownShare} = findShot(part.shots, inPart), share = isIntro ? clamp(t / beatList[INTRO_BEATS]) : isEnd ? clamp(inPart / 24) : ownShare, colours = COLOUR_DICT[part.colours], kick = now.kick;
    const fire = readAt(part.fire, inPart, 0), far = readAt(part.far, inPart, 0), lit = readAt(part.lit, inPart, 1), dark = smooth(0, 2, t) * (isEnd ? 1 - smooth(19, 22.5, inPart) : 1);

    // 1. the camera: it comes a little closer on each kick
    const view = EYES[shot.eye]({share, isTall}), away = view.away * (1 - 0.016 * kick * fire);
    stage.camera.position.set(Math.sin(view.turn) * away, view.high, Math.cos(view.turn) * away);
    stage.camera.lookAt(0, view.look, 0);

    // 2. the flames: low sounds behind her in the middle, higher ones towards both sides, and an opening where the camera looks in
    const jetList = Array.from({length: JETS}, (_, number) => {
      const at = ((number + 0.5) / JETS) * Math.PI * 2, side = Math.abs(Math.atan2(Math.sin(at - view.turn - Math.PI), Math.cos(at - view.turn - Math.PI))) / Math.PI;      // 0 straight behind her, 1 at the camera
      const pitch = Math.min(0.98, side * 1.45);
      return {side, level: Math.max(song.bandAt(t, pitch), song.bandAt(t - 0.05, pitch) * 0.85)};
    });
    const loudest = Math.max(0.05, ...jetList.map(({level}) => level));      // measured against it, so that in a loud part too the flames stand unevenly
    jetList.forEach(({side, level}, number) => {
      const burns = smooth(0, 0.08, lit * 1.08 - ((number * 5) % JETS) / JETS);
      lights.jets.value[number] = burns * fire * (0.14 + Math.pow(level / loudest, 2.4) * Math.min(1, loudest * 1.3) * 2.5 + kick * 0.24) * (1 - smooth(0.60, 0.76, side));
    });
    for (let number = 0; number < FAR_JETS; number += 1) lights.farJets.value[number] = far * (0.15 + Math.pow(song.bandAt(t, 0.3 + 0.65 * Math.abs((2 * number) / FAR_JETS - 1)), 1.3) * 2.6 + now.snare * 0.9);
    for (const place of ["core", "body", "tip", "scent", "night"]) lights[place].value.setRGB(...colours[place]);
    lights.ring.value = readAt(part.ring, inPart, 3.2);
    lights.flash.value = fire * (0.35 + 0.65 * kick);
    lights.now.value = t;
    lights.dim.value = dark;
    embers.show(clamp(fire * 0.55 + kick * 0.25 * fire + (part.from === 240 ? 0.35 : 0)), tall);
    perfume.show(readAt(part.scent, inPart, 0) * (0.75 + 0.35 * kick));

    // 3. who dances; those in front are drawn last
    const left = colours.body, right = colours.body.map((value, place) => value * 0.55 + colours.scent[place] * 0.7), glow = {left: colours.body, right: colours.tip.map((value) => value * 1.4)};
    const danceList = shot.lay({beat: inPart, inShot, share, isTall, colours: glow}).map((entry) => ({...entry, deep: Math.hypot(entry.x - stage.camera.position.x, entry.z - stage.camera.position.z)}))
      .sort((first, second) => second.deep - first.deep).slice(-DANCERS);
    dancerList.forEach((dancer, number) => {
      const entry = danceList[number];
      if (!entry) return dancer.hide();
      const {move, late = 0, pace = 1, body = 1, rim = 1, ...own} = entry, step = MOVE_DICT[move];
      return dancer.show({clip: danceDict[step.clip], ...findMoveStep(step, inPart * pace - late * pace), high: step.high ?? FRAME_HIGH, foot: step.foot ?? 0.07, left, right, top: colours.tip,
                          body: body * (0.50 + 0.20 * Math.min(1.2, fire) + 0.26 * kick * fire) * dark, rim: rim * (0.40 + 0.30 * fire + 0.25 * kick) * dark, mirror: 0, seed: t, eye: stage.camera.position, ...own});
    });
    footShade.show(danceList.filter(({ghost = 0, sparks = 0}) => !ghost && sparks < 0.5));

    // 4. the picture
    name.material.opacity = isEnd ? smooth(3, 6, inPart) * (1 - smooth(16, 20, inPart)) * 0.85 : 0;
    stage.render(t, fire > 1 ? kick * 0.12 : 0);
  };

  return {draw, facts: () => ({beats: beatList.length, parts: PART_LIST.map((part) => `${part.from}:${beatList[part.from + INTRO_BEATS]?.toFixed(2)}`).join(" ")})};
}
