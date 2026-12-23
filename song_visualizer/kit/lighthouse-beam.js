// The lamp as a weapon and the weather it fights in: the bright cone to the water and the one to the horizon, dust turning in them, the glare
// when a beam sweeps over the lens, steam where it strikes. Also lightning, rain, and the drops and stones that fly.
import * as THREE from "three";
import {NOISE} from "./lighthouse-glsl.js";
import {POOL_AWAY} from "./lighthouse-sea.js";

// A round soft picture for sprites: full in the middle, gone at the rim
function paintSoft(stopList) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 128, height: 128});
  const pen = canvas.getContext("2d");
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, strength] of stopList) fade.addColorStop(at, `rgba(255, 255, 255, ${strength})`);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);

  return new THREE.CanvasTexture(canvas);
}

const DUST = 900;

export function buildBeams(shared, random) {
  // `floor_`: how much of its light the cone still carries at its far end
  const material = (strength, floor_) => new THREE.ShaderMaterial({
    uniforms: {...shared, uStrength: {value: strength}, uPower: {value: 1}, uFloor: {value: floor_}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vSpot, vNormal_, vAxis; varying float vAlong;
      void main() {
        vAlong = position.z;
        vAxis = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        vec4 spot = modelMatrix * vec4(position, 1.0);
        vSpot = spot.xyz;
        vNormal_ = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * spot;
      }`,
    fragmentShader: `uniform float uNow, uPower, uStrength, uBeat, uFloor; uniform vec3 uLamp;
      varying vec3 vSpot, vNormal_, vAxis; varying float vAlong;
      ${NOISE}
      void main() {
        vec3 view = normalize(cameraPosition - vSpot);
        float facing = abs(dot(view, normalize(vNormal_)));
        float body = pow(facing, 2.2);
        // Mist drifts through the cone and rain falls through it
        float thin = 0.55 + pow(fbm3(vSpot * 0.12 + vec3(uNow * 0.9, -uNow * 0.35, 0.0)), 2.0) * 2.3;
        float rain = pow(noise3(vec3(vSpot.x * 1.4 + vSpot.y * 0.25, vSpot.y * 0.16 + uNow * 9.0, vSpot.z * 1.4)), 6.0) * 2.2;
        float fade = (uFloor + (1.0 - uFloor) * pow(1.0 - vAlong, 1.3)) * smoothstep(0.0, 0.012, vAlong) * smoothstep(1.0, 0.85, vAlong) * smoothstep(1.0, 8.0, length(cameraPosition - vSpot));
        float head_ = 1.0 - smoothstep(0.86, 0.99, abs(dot(vAxis, view)));
        float core = pow(facing, 9.0);
        float shine = (body * (thin + rain) * 0.75 + core * 0.5) * fade * head_ * uPower * uStrength;
        gl_FragColor = vec4(mix(vec3(1.0, 0.66, 0.3), vec3(1.0, 0.93, 0.78), core) * shine, 1.0);
      }`,
  });
  // A cone from the lamp along +z, one unit long and one unit wide at its end
  const cone = new THREE.CylinderGeometry(1, 0.03, 1, 48, 60, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const down = new THREE.Mesh(cone, material(0.9, 0.8));
  const level = new THREE.Mesh(cone, material(0.7, 0.35));

  // Dust in the air of the beams: it drifts, and shows only where the light is
  const motes = new Float32Array(DUST * 3);
  const seeds = new Float32Array(DUST);
  for (let number = 0; number < DUST; number += 1) {
    const share = random() ** 0.7;
    const round = random() * Math.PI * 2;
    const out = Math.sqrt(random());
    motes.set([Math.cos(round) * out, Math.sin(round) * out, share], number * 3);
    seeds[number] = random();
  }
  const dustShape = new THREE.BufferGeometry();
  dustShape.setAttribute("position", new THREE.BufferAttribute(motes, 3));
  dustShape.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  const dustMaterial = new THREE.ShaderMaterial({
    uniforms: {...shared, uPower: {value: 1}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uNow, uPower; varying float vShine;
      void main() {
        vec3 place = position;
        place.z = fract(place.z + uNow * (0.01 + aSeed * 0.025));
        float wide = 0.03 + place.z * 0.97;
        place.xy = place.xy * wide + vec2(sin(uNow * 1.3 + aSeed * 40.0), cos(uNow * 1.1 + aSeed * 70.0)) * 0.04;
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        vShine = uPower * (1.0 - place.z) * (0.3 + pow(aSeed, 3.0));
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((2.0 + aSeed * 3.0) * 38.0 / -seen.z, 1.0, 7.0);
      }`,
    fragmentShader: "varying float vShine; void main() { float soft = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(vec3(1.0, 0.8, 0.52) * soft * vShine, 1.0); }",
  });
  const dust = [down, level].map((beam) => {
    const points = new THREE.Points(dustShape, dustMaterial);
    points.frustumCulled = false;
    beam.add(points);
    return points;
  });

  // The glare over the lens, and a long thin streak through it
  const soft = paintSoft([[0, 1], [0.08, 0.75], [0.3, 0.2], [1, 0]]);
  const buildGlare = () => new THREE.Sprite(new THREE.SpriteMaterial({map: soft, color: 0xffd9a0, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending}));
  const glare = buildGlare();
  const streak = buildGlare();
  glare.renderOrder = streak.renderOrder = 20;

  // Steam that rises where the pool has just been
  const puffTexture = paintSoft([[0, 0.55], [0.45, 0.3], [1, 0]]);
  // Added light, so the steam glows where the beam catches it
  const puffs = Array.from({length: 46}, () => new THREE.Sprite(new THREE.SpriteMaterial({map: puffTexture, color: 0xffb877, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})));
  const group = new THREE.Group();
  group.add(down, level, glare, streak, ...puffs);
  const target = new THREE.Vector3();
  const way = new THREE.Vector3();
  const toEye = new THREE.Vector3();

  // `aim`: a place the first beam holds instead of its turn, to cut the great wave. `turnAt`: the beam's turn at any moment, for the steam
  return {group, down, level, glare, show({t, turn, power, lamp, aim, eye, turnAt, steam}) {
    down.position.copy(lamp);
    level.position.copy(lamp);
    if (aim) target.copy(aim); else target.set(Math.cos(turn) * POOL_AWAY, 0, Math.sin(turn) * POOL_AWAY);
    down.lookAt(target);
    const long = lamp.distanceTo(target) * (aim ? 1.5 : 1.28);
    down.scale.set(aim ? 3 : 7, aim ? 3 : 7, long);
    // The second beam runs out over the sea to the horizon, on the other side
    level.lookAt(target.set(lamp.x - Math.cos(turn) * 300, lamp.y - 14, lamp.z - Math.sin(turn) * 300));
    level.scale.set(17, 17, 300);
    down.visible = power > 0.01;
    level.visible = power > 0.01 && !aim;
    level.material.uniforms.uPower.value = dustMaterial.uniforms.uPower.value = power;
    // A cone that points down at the lens would fill the picture with white: it is thinned then, and the glare says it instead
    const atLens = Math.max(0, ((eye.x - lamp.x) * Math.cos(turn) + (eye.z - lamp.z) * Math.sin(turn)) / Math.max(1, Math.hypot(eye.x - lamp.x, eye.z - lamp.z)));
    down.material.uniforms.uPower.value = power * (1 - (aim ? 0 : 0.72 * atLens ** 4));
    for (const points of dust) points.visible = power > 0.01;

    // The glare: how straight a beam points at the lens
    toEye.copy(eye).sub(lamp);
    const flat = Math.hypot(toEye.x, toEye.z);
    const straight = flat > 6 ? Math.abs((toEye.x * Math.cos(turn) + toEye.z * Math.sin(turn)) / flat) : 0;
    const flash = straight ** 40 * Math.min(power, 1.6);
    way.copy(toEye).normalize();
    glare.position.copy(lamp).addScaledVector(way, 3);
    streak.position.copy(glare.position);
    const far = toEye.length();
    glare.scale.setScalar(far * (0.07 + flash * 0.2));
    glare.material.opacity = Math.min(1, power * 0.4 + flash * 0.4);
    streak.scale.set(far * (0.2 + flash * 0.9), far * 0.01 * (0.4 + flash), 1);
    streak.material.opacity = Math.min(1, flash * 0.6);
    glare.visible = streak.visible = power > 0.01;

    puffs.forEach((puff, number) => {
      const age = number * 0.045 + (t * 1.0) % 0.045;
      puff.visible = steam > 0.01;
      if (!puff.visible) return;
      const then = turnAt(t - age);
      const wobble = Math.sin(number * 12.7 + Math.floor(t / 0.045 - number) * 2.3);
      // They leave the boiling edge of the pool, all round it
      const round = Math.floor(t / 0.045 - number) * 2.39996;
      const out = POOL_AWAY + Math.cos(round) * 11;
      const beside = Math.sin(round) * 5.5;
      puff.position.set(Math.cos(then) * out - Math.sin(then) * beside, 0.8 + age * (4.2 + wobble), Math.sin(then) * out + Math.cos(then) * beside);
      puff.scale.setScalar(2.4 + age * 4);
      puff.material.opacity = steam * 0.3 * (1 - number / puffs.length) * Math.min(1, number / 3);
    });
  }};
}

// The glass of the lens itself: drops of spray that stand on it and run down, and a flood of light that fills the whole picture
export function buildGlass() {
  const material = new THREE.ShaderMaterial({
    uniforms: {uWet: {value: 0}, uFlood: {value: 0}, uAge: {value: 0}, uAspect: {value: 1}, uFrom: {value: new THREE.Vector2(0.5, 0.5)}},
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform float uWet, uFlood, uAge, uAspect; uniform vec2 uFrom; varying vec2 vUv;
      float hash1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float soft1(float x) { float i = floor(x), f = fract(x); return mix(hash1(vec2(i, 3.0)), hash1(vec2(i + 1.0, 3.0)), f * f * (3.0 - 2.0 * f)); }
      // Lines where cells of broken ice meet: 0 on the line
      float cracks(vec2 p) {
        vec2 cell = floor(p), part = fract(p); float one = 8.0, two = 8.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 beside = vec2(float(x), float(y));
          vec2 spot = beside + vec2(hash1(cell + beside), hash1(cell + beside + 19.7)) - part;
          float away = dot(spot, spot);
          if (away < one) { two = one; one = away; } else if (away < two) two = away;
        }
        return sqrt(two) - sqrt(one);
      }
      void main() {
        vec3 light = vec3(0.0);
        float cover = 0.0;
        vec2 p = vUv * vec2(uAspect, 1.0);
        for (int layer = 0; layer < 3; layer++) {
          float step_ = 0.17 - float(layer) * 0.05;
          vec2 moved = p + vec2(float(layer) * 0.37, uAge * (0.02 + float(layer) * 0.015));
          vec2 cell = floor(moved / step_);
          float one = hash1(cell + float(layer) * 17.0);
          if (one < 0.84) continue;
          vec2 middle = (cell + 0.3 + 0.4 * vec2(hash1(cell + 3.1), hash1(cell + 7.7))) * step_;
          float size = step_ * (0.1 + 0.2 * hash1(cell + 11.3));
          // A drop: not quite round, heavier below, with a short wet trail above it
          vec2 from = (moved - middle) / size;
          from.y *= from.y > 0.0 ? 0.62 : 0.95;
          float away = length(from) + 0.2 * sin(atan(from.y, from.x) * 3.0 + one * 40.0);
          float inside = smoothstep(1.0, 0.8, away);
          float rim = smoothstep(0.5, 0.92, away) * inside * smoothstep(0.5, -0.6, from.y);
          float glint = smoothstep(0.3, 0.08, length(from - vec2(-0.3, 0.3)));
          float trail = smoothstep(0.35, 0.05, abs(from.x)) * smoothstep(0.5, 1.2, from.y) * smoothstep(4.5, 1.2, from.y);
          light += (vec3(0.5, 0.66, 0.82) * (rim * 0.35 + trail * 0.07) + vec3(0.03, 0.05, 0.07) * inside + glint * 0.55) * uWet;
          cover = max(cover, inside * 0.3 * uWet);
        }
        // The burst of the lamp: a hard heart of light, rays of unlike width out of it, and cracks that run through the air
        if (uFlood > 0.0) {
          vec2 way = (vUv - uFrom) * vec2(uAspect, 1.0);
          float far_ = length(way);
          float turn = atan(way.y, way.x);
          float rays = pow(soft1(turn * 11.0 + 40.0), 3.0) * 1.6 + pow(soft1(turn * 29.0 + uAge * 6.0 + 90.0), 4.0);
          float line = exp(-cracks(way * 5.0 + 3.0) * 22.0) * smoothstep(1.3, 0.15, far_);
          float heart = exp(-far_ * 9.0);
          light += (vec3(1.0, 0.95, 0.84) * heart * 1.7 + vec3(1.0, 0.72, 0.34) * (rays * exp(-far_ * 1.5) * 0.85 + line * 1.1) + vec3(0.5, 0.3, 0.14) * exp(-far_ * 1.2) * 0.3) * uFlood;
          cover = max(cover, min(1.0, heart * 1.3) * uFlood * 0.6);
        }
        gl_FragColor = vec4(light, cover);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 40;
  // `from`: where the lamp stands on the picture, from -1 to 1
  mesh.show = ({wet, flood, age, aspect, from}) => {
    mesh.visible = wet > 0.01 || flood > 0.01;
    material.uniforms.uFrom.value.set(from.x * 0.5 + 0.5, from.y * 0.5 + 0.5);
    material.uniforms.uWet.value = wet;
    material.uniforms.uFlood.value = flood;
    material.uniforms.uAge.value = age;
    material.uniforms.uAspect.value = aspect;
  };

  return mesh;
}

// Jagged bolts from the sky to the sea, far off, one on a strong snare
export function buildLightning(random, hitList) {
  const material = new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 2.7, 4.6), fog: false});
  const group = new THREE.Group();
  // `faced`: where a bolt must stand, when a view asks for it; else anywhere round the sea
  const buildBolt = (faced) => {
    const bolt = new THREE.Group();
    const turn = faced?.turn ?? -Math.PI / 2 + (random() - 0.5) * 6.2;
    const away = faced?.away ?? 210 + random() * 170;
    let point = new THREE.Vector3(Math.cos(turn) * away, faced ? 80 : 130 + random() * 50, Math.sin(turn) * away);
    const points = [point];
    while (point.y > (faced?.floor ?? 0)) {
      point = point.clone().add(new THREE.Vector3((random() - 0.5) * 22, -8 - random() * 12, (random() - 0.5) * 14));
      points.push(point);
    }
    const addLine = (list, wide) => {
      const path = new THREE.CurvePath();
      for (let number = 1; number < list.length; number += 1) path.add(new THREE.LineCurve3(list[number - 1], list[number]));
      bolt.add(new THREE.Mesh(new THREE.TubeGeometry(path, list.length * 4, wide, 5), material));
    };
    addLine(points, 0.55);
    for (let number = 2; number < points.length - 2; number += 3) {
      const branch = [points[number]];
      for (let step = 0; step < 4; step += 1) branch.push(branch.at(-1).clone().add(new THREE.Vector3((random() - 0.3) * 20, -4 - random() * 8, (random() - 0.5) * 14)));
      addLine(branch, 0.22);
    }
    group.add(bolt);
    return bolt;
  };
  const list = hitList.map(({t, turn}) => ({t, bolt: buildBolt(turn)}));

  return {group, show(t, seen) {
    let flash = 0;
    for (const item of list) {
      const age = t - item.t;
      item.bolt.visible = seen && age >= 0 && age < 0.26 && !(age > 0.08 && age < 0.13);
      if (seen && age >= 0 && age < 1) flash = Math.max(flash, Math.exp(-age * 8));
    }
    return flash;
  }};
}

const DROPS = 5200;

// Slanting rain in a box round the lens, which it never leaves
export function buildRain(shared, random) {
  const spots = new Float32Array(DROPS * 6);
  const ends = new Float32Array(DROPS * 2);
  for (let number = 0; number < DROPS; number += 1) {
    const spot = [random() * 70, random() * 50, random() * 70];
    spots.set([...spot, ...spot], number * 6);
    ends[number * 2 + 1] = 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  geometry.setAttribute("aEnd", new THREE.BufferAttribute(ends, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {uNow: shared.uNow, uFlash: shared.uFlash, uAmount: {value: 0}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aEnd; uniform float uNow, uFlash, uAmount; varying float vShine;
      void main() {
        vec3 wind = vec3(9.0, -34.0, 4.0);
        vec3 place = mod(position + wind * uNow - cameraPosition + vec3(35.0, 25.0, 35.0), vec3(70.0, 50.0, 70.0)) - vec3(35.0, 25.0, 35.0) + cameraPosition;
        place -= wind * 0.035 * aEnd;
        vec4 seen = viewMatrix * vec4(place, 1.0);
        vShine = uAmount * (1.0 - aEnd) * smoothstep(1.5, 6.0, -seen.z) * smoothstep(48.0, 14.0, -seen.z) * (0.3 + uFlash * 1.4);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: "varying float vShine; void main() { gl_FragColor = vec4(vec3(0.62, 0.74, 0.95) * vShine, 1.0); }",
  });
  const rain = new THREE.LineSegments(geometry, material);
  rain.frustumCulled = false;
  rain.show = (amount) => {
    material.uniforms.uAmount.value = amount;
    rain.visible = amount > 0.01;
  };

  return rain;
}

// Stone torn from the tower: grey, lit from one side by the sky and from below by nothing
export function buildStone(shared) {
  return new THREE.ShaderMaterial({
    uniforms: {uKey: shared.uKey, uKeyWay: shared.uKeyWay, uFog: shared.uFog, uFlash: shared.uFlash},
    vertexShader: `varying vec3 vSpot; void main() { vec4 spot = instanceMatrix * vec4(position, 1.0); vSpot = spot.xyz; gl_Position = projectionMatrix * viewMatrix * spot; }`,
    fragmentShader: `uniform vec3 uKey, uKeyWay, uFog; uniform float uFlash; varying vec3 vSpot;
      void main() {
        vec3 normal_ = normalize(cross(dFdx(vSpot), dFdy(vSpot)));
        vec3 colour = vec3(0.34, 0.31, 0.28) * (uKey * max(dot(normal_, uKeyWay), 0.0) * 1.2 + uFog * 0.5 + 0.08 + uFlash);
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
}

// Many drops of the liquid or lumps of stone, each by a formula from its moment on. `list`: {t, x, y, z, vx, vy, vz, size, life}
export function buildFlying(list, material, {fall = 14, shape = new THREE.IcosahedronGeometry(1, 1), most = 1400, isRound = false} = {}) {
  const mesh = new THREE.InstancedMesh(shape, material, most);
  mesh.frustumCulled = false;
  const sorted = [...list].sort((one, two) => one.t - two.t);
  const longest = Math.max(1, ...sorted.map((one) => one.life));
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const way = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const axis = new THREE.Vector3(0.6, 0.5, 0.62).normalize();
  mesh.show = (t, eye) => {
    let low = 0;
    let high = sorted.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (sorted[middle].t < t - longest) low = middle + 1; else high = middle;
    }
    let number = 0;
    for (let index = low; index < sorted.length && number < most; index += 1) {
      const one = sorted[index];
      if (one.t > t) break;
      const age = t - one.t;
      if (age > one.life) continue;
      place.set(one.x + one.vx * age, one.y + one.vy * age - fall * age * age * 0.5, one.z + one.vz * age);
      way.set(one.vx, one.vy - fall * age, one.vz);
      const speed = way.length();
      // A drop that would fill the lens as a dark disc is not drawn
      const wide = one.size * Math.min(1, (one.life - age) * 3) * THREE.MathUtils.smoothstep(place.distanceTo(eye), 7, 16);
      if (isRound) {
        turned.setFromAxisAngle(axis, age * 5 + index);
        size.set(wide, wide * 0.6, wide * 0.85);
      } else {
        turned.setFromUnitVectors(up, way.divideScalar(Math.max(speed, 1e-4)));
        size.set(wide * 0.6, wide * (1.3 + speed * 0.1), wide * 0.6);
      }
      matrix.compose(place, turned, size);
      mesh.setMatrixAt(number, matrix);
      number += 1;
    }
    mesh.count = number;
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}
