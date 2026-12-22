// What flies and burns round the black sun: ash and embers in the wind, long walls of fire that run over the sea, arcs of the sun's fire that
// strike it, lightning, and falling stars. All of it is placed by a formula of the time.
import * as THREE from "three";
import {HEIGHT, NOISE, WALLS} from "./eclipse.js";

// Flakes in a box round the camera: sparks that rise, and dark ash. With `isSnow` they are all pale ash that falls like snow.
// `show` moves them and says how many embers glow, 0 to 1
export function buildAsh(random, {count = 2200, isSnow = false} = {}) {
  const spotList = new Float32Array(count * 3);
  const kindList = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    spotList.set([random(), random(), random()], index * 3);
    kindList.set([random(), random(), random()], index * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spotList, 3));
  geometry.setAttribute("aKind", new THREE.BufferAttribute(kindList, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: {now: {value: 0}, way: {value: 0}, hot: {value: 0}, beat: {value: 0}, snow: {value: isSnow ? 1 : 0}},
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aKind; uniform float now, way, hot, beat, snow; varying vec3 vColour; varying float vCover, vTurn;
      void main() {
        vec3 size = mix(vec3(90.0, 40.0, 90.0), vec3(60.0, 30.0, 60.0), snow);
        float ember = step(aKind.x, 0.12 + hot * 0.5) * (1.0 - snow);
        vec3 place = position * size;
        place += vec3(2.4 * way + sin(now * 0.7 + aKind.y * 30.0) * 1.6, ember * (way * 3.0 + aKind.z * now * 1.4) - (1.0 - ember) * (way * 1.1 + snow * now * (1.1 + aKind.z)), way * 1.5);
        place = mod(place - cameraPosition + size * 0.5, size) - size * 0.5 + cameraPosition;
        vec4 seen = viewMatrix * vec4(place, 1.0);
        float flicker = 0.55 + 0.45 * sin(now * (6.0 + aKind.z * 14.0) + aKind.y * 50.0);
        vColour = ember > 0.5 ? mix(vec3(1.4, 0.2, 0.02), vec3(2.2, 1.0, 0.25), aKind.y * aKind.y) * flicker * (0.7 + beat * 1.4) : mix(vec3(0.02, 0.008, 0.012), vec3(0.22, 0.13, 0.15) * (0.5 + aKind.y + beat * 0.3), snow);
        vCover = smoothstep(2.0, 7.0, -seen.z) * smoothstep(45.0, 24.0, -seen.z) * (ember > 0.5 ? 1.0 : 0.75) * step(-0.5, place.y);
        vTurn = now * (aKind.y - 0.5) * 7.0 + aKind.z * 6.0;
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((ember > 0.5 ? 0.11 + aKind.z * 0.16 : 0.12 + aKind.y * 0.3) * (1.0 + beat * 0.5 * ember + snow * 0.25) * 700.0 / -seen.z, 1.0, 26.0);
      }`,
    fragmentShader: `varying vec3 vColour; varying float vCover, vTurn;
      void main() {
        vec2 at = gl_PointCoord - 0.5;
        at = mat2(cos(vTurn), -sin(vTurn), sin(vTurn), cos(vTurn)) * at;
        float far_ = length(at * vec2(1.0, 2.1)) * 2.0;
        gl_FragColor = vec4(vColour, smoothstep(1.0, 0.35, far_) * vCover);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  points.show = (t, way, {hot, beat}) => Object.entries({now: t, way, hot, beat}).forEach(([name, value]) => { material.uniforms[name].value = value; });

  return points;
}

// Long walls of fire that stand on the waves. `water`: the sea's own, so their feet follow it. A wall is {z, high, x, half}: it runs across at `z`,
// or, with `along`, away from the eye at x = `z` round z = `x`
export function buildFireWalls(count, water) {
  const geometry = new THREE.PlaneGeometry(1, 1, 260, 10).translate(0, 0.5, 0);
  const group = new THREE.Group();
  const list = Array.from({length: count}, (_, number) => {
    // their feet follow the waves, not the chasm's ridges, which would fold a wall into a zigzag line
    const uniforms = {...water, rift: {value: 0}, now: {value: 0}, wall: {value: new THREE.Vector4()}, along: {value: 0}, seed: {value: number * 17.3}};
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `#define NO_FLAME
        ${HEIGHT} ${WALLS}
        uniform vec4 wall; uniform float along; varying vec3 vAt; varying float vEnd;
        void main() {
          float run = wall.z + position.x * wall.w * 2.0;
          float across = wall.x + (along > 0.5 ? riftLine(run) : bendOf(run));      // along the chasm, or across the sea
          vec2 foot = along > 0.5 ? vec2(across, run) : vec2(run, across);
          float high = highAt(foot);
          vec3 place = vec3(foot.x, high - 0.4 + position.y * wall.y * 1.25, foot.y);
          vAt = vec3(run, position.y * 1.25, wall.y); vEnd = smoothstep(0.5, 0.34, abs(position.x));
          gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
        }`,
      fragmentShader: `${NOISE} ${WALLS}
        uniform float now, seed; varying vec3 vAt; varying float vEnd;
        void main() {
          vec3 fire = flameAt(vAt.x + seed, vAt.y, now);
          gl_FragColor = vec4(fire * vEnd * 0.72, 1.0);
        }`}));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    group.add(mesh);
    return {mesh, uniforms};
  });

  return {group, count, show(index, t, wall, {along = false} = {}) {
    const {mesh, uniforms} = list[index];
    mesh.visible = Boolean(wall) && wall.high > 0.15;
    if (!mesh.visible) return;
    uniforms.now.value = t;
    uniforms.wall.value.set(wall.z, wall.high, wall.x, wall.half);
    uniforms.along.value = along ? 1 : 0;
  }};
}

// Spray that leaps up round the foot of each stone on every beat. `footList`: the sea's own, {x, y as z, z as how wide}
export function buildSpray(footList, random, each = 110) {
  const count = footList.value.length * each;
  const lotList = Float32Array.from({length: count * 3}, () => random());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(lotList, 3));
  geometry.setAttribute("aFoot", new THREE.BufferAttribute(Float32Array.from({length: count}, (_, number) => Math.floor(number / each)), 1));
  const uniforms = {footList, age: {value: 9}, power: {value: 0}};
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aFoot; uniform vec3 footList[${footList.value.length}]; uniform float age, power; varying float vShine;
      void main() {
        vec3 foot = footList[int(aFoot + 0.5)];
        float old = age - position.z * 0.08;
        float turn = position.x * 6.2832;
        float out_ = foot.z * (0.85 + position.y * 0.35) + max(old, 0.0) * (1.0 + position.z * 3.5);
        float high = max(old, 0.0) * (3.0 + position.y * position.y * 11.0) * (0.4 + power * 0.8) - old * old * 13.0;
        vec4 seen = viewMatrix * vec4(foot.x + cos(turn) * out_, high + 0.2, foot.y + sin(turn) * out_, 1.0);
        bool alive = foot.z > 0.0 && old >= 0.0 && high > -0.3;
        vShine = alive ? power * (1.0 - smoothstep(0.2, 0.75, old)) : 0.0;
        gl_Position = alive ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = clamp((0.09 + position.z * position.z * 0.22) * 700.0 / -seen.z, 1.0, 14.0);
      }`,
    fragmentShader: "varying float vShine; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.75, 0.24, 0.13) * smoothstep(1.0, 0.1, d) * vShine, 1.0); }"}));
  points.frustumCulled = false;
  points.show = (age, power) => Object.assign(uniforms.age, {value: age}) && Object.assign(uniforms.power, {value: power});

  return points;
}

// Arcs of the sun's fire: each a tube of boiling light along a curve. `show(index, points, {head, tail, wide})`; head and tail are shares of the way
export function buildArcs(count) {
  const group = new THREE.Group();
  const shape = new THREE.CylinderGeometry(1, 1, 1, 18, 160, true).translate(0, 0.5, 0);
  const list = Array.from({length: count}, (_, number) => {
    const uniforms = {now: {value: 0}, head: {value: 0}, tail: {value: 0}, wide: {value: 1}, seed: {value: number * 7.3},
                      p0: {value: new THREE.Vector3()}, p1: {value: new THREE.Vector3()}, p2: {value: new THREE.Vector3()}, p3: {value: new THREE.Vector3()}};
    const layers = [[1, 1], [3.1, 0]].map(([thick, isCore]) => {
      const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: {...uniforms, thick: {value: thick}, isCore: {value: isCore}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: `${NOISE} uniform float now, head, tail, wide, seed, thick; uniform vec3 p0, p1, p2, p3; varying float vAlong; varying vec3 vSide, vLook, vSpot;
          void main() {
            float s = mix(tail, max(head, tail + 0.001), position.y), r = 1.0 - s;
            vec3 centre = p0 * r * r * r + p1 * 3.0 * r * r * s + p2 * 3.0 * r * s * s + p3 * s * s * s;
            vec3 way = normalize((p1 - p0) * 3.0 * r * r + (p2 - p1) * 6.0 * r * s + (p3 - p2) * 3.0 * s * s + vec3(0.0, 0.001, 0.0));
            vec3 one = normalize(cross(way, vec3(0.0, 0.0, 1.0) + vec3(0.001, 0.0, 0.0))), two = cross(way, one);
            vec3 out_ = one * position.x + two * position.z;
            float swell = 0.55 + soft(vec3(s * 26.0 - now * 9.0, seed, 0.0)) * 0.9;
            float loose = sin(s * 17.0 - now * 7.0 + seed) * (1.0 - s) * s * 5.0;
            vec3 place = centre + one * loose + out_ * wide * thick * swell * (0.45 + s * 0.75) * smoothstep(0.0, 0.08, position.y) * smoothstep(1.0, 0.94, position.y);
            vAlong = s; vSide = out_; vSpot = vec3(position.x * 2.0, s * 30.0 - now * 11.0, position.z * 2.0) + seed; vLook = cameraPosition - place;
            gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
          }`,
        fragmentShader: `${NOISE} uniform float isCore; varying float vAlong; varying vec3 vSide, vLook, vSpot;
          void main() {
            float face = abs(dot(normalize(vSide + vec3(0.0001)), normalize(vLook)));
            float boil = heap(vSpot * 1.6);
            vec3 colour = isCore > 0.5 ? fireRamp(0.78 - boil * boil * 1.25) * (0.15 + boil * boil * 1.7) * pow(face, 0.8) : vec3(0.75, 0.09, 0.02) * pow(face, 3.0) * boil * 0.9;
            gl_FragColor = vec4(colour * (0.55 + vAlong * 0.55), 1.0);
          }`}));
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      group.add(mesh);
      return mesh;
    });
    return {uniforms, layers};
  });

  return {group, count, show(index, t, pointList, {head, tail, wide}) {
    const {uniforms, layers} = list[index];
    for (const mesh of layers) mesh.visible = Boolean(pointList) && head > tail + 0.002;
    if (!pointList) return;
    uniforms.now.value = t;
    uniforms.head.value = head;
    uniforms.tail.value = tail;
    uniforms.wide.value = wide;
    [uniforms.p0, uniforms.p1, uniforms.p2, uniforms.p3].forEach((uniform, number) => uniform.value.copy(pointList[number]));
  }};
}

// A torn bolt of lightning from high up down to the sea, standing at x = 0 and z = 0: a thin white heart with side arms
export function buildBolt(random) {
  const material = new THREE.MeshBasicMaterial({color: new THREE.Color(2.6, 2.1, 4.2), fog: false});
  const group = new THREE.Group();
  // each piece is broken in its middle again and again, so it is jagged at every size
  const tear = (from, to, spread, rounds) => {
    if (!rounds) return [from, to];
    const middle = from.clone().lerp(to, 0.4 + random() * 0.2).add(new THREE.Vector3((random() - 0.5) * spread, (random() - 0.5) * spread * 0.4, (random() - 0.5) * spread));
    return [...tear(from, middle, spread * 0.55, rounds - 1), ...tear(middle, to, spread * 0.55, rounds - 1).slice(1)];
  };
  const addArm = (from, to, wide, spread, rounds) => {
    const cornerList = tear(from, to, spread, rounds);
    cornerList.slice(1).forEach((corner, number) => {
      const way = corner.clone().sub(cornerList[number]);
      const thick = wide * (1 - (number / cornerList.length) * 0.6);
      const piece = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, way.length(), 4, 1, true), material);
      piece.position.copy(cornerList[number]).addScaledVector(way, 0.5);
      piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
      group.add(piece);
    });
    return cornerList;
  };
  const cornerList = addArm(new THREE.Vector3((random() - 0.5) * 40, 170, 0), new THREE.Vector3(0, -4, 0), 0.5, 62, 6);
  for (const share of [0.22, 0.45, 0.66]) {
    const foot = cornerList[Math.floor(share * cornerList.length)];
    addArm(foot, foot.clone().add(new THREE.Vector3((random() - 0.5) * 110, -30 - random() * 45, (random() - 0.5) * 40)), 0.2, 24, 4);
  }

  return group;
}

// Falling stars: long streaks high and far. `eventList` holds {t, from, way, long, life}
export function buildMeteors(eventList, most = 10) {
  const group = new THREE.Group();
  const shape = new THREE.CylinderGeometry(1, 0.05, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5);
  for (let number = 0; number < most; number += 1) {
    group.add(new THREE.Mesh(shape, new THREE.ShaderMaterial({uniforms: {shine: {value: 0}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "varying float vAlong; void main() { vAlong = 1.0 + position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform float shine; varying float vAlong; void main() { gl_FragColor = vec4(mix(vec3(1.0, 0.12, 0.05), vec3(2.6, 1.6, 0.8), pow(clamp(vAlong, 0.0, 1.0), 4.0)) * pow(clamp(vAlong, 0.0, 1.0), 1.6) * shine, 1.0); }"})));
  }

  return {group, show(t) {
    const seenList = eventList.filter((event) => t >= event.t && t < event.t + event.life).slice(-most);
    group.children.forEach((mesh, number) => {
      const event = seenList[number];
      mesh.visible = Boolean(event);
      if (!event) return;
      const share = (t - event.t) / event.life;
      mesh.position.copy(event.from).addScaledVector(event.way, share * event.long * 2.4);
      mesh.lookAt(mesh.position.x + event.way.x, mesh.position.y + event.way.y, mesh.position.z + event.way.z);
      mesh.scale.set(1.5, 1.5, event.long * 1.5 * Math.min(1, share * 3));
      mesh.material.uniforms.shine.value = Math.sin(Math.PI * share) ** 0.7;
    });
  }};
}
