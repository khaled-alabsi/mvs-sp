// What stands behind the burnt film of the effect `silentfilm`: the same place, real, deep and in full colour. A storm sea under a true
// moon, the paper steam ship now a great steamer with plates, rivets and lit windows, smoke blown flat, forked lightning that lights the
// clouds from inside, foam, spray and driven rain. The camera flies low over the waves.
import * as THREE from "three";
import {canvas} from "./silentfilm-paint.js";
import {buildShip} from "./silentfilm-ship.js";
import {clamp, mix, smooth} from "./song.js";

// the sea is calmer close round the ship, so it is never lost behind a wave
const SEA = `
  uniform float time, rise;
  uniform vec2 shipAt, shipWay;
  float sea(vec2 p) {
    float h = 0.0, a = 4.0 * rise, f = 0.05;
    vec2 way = vec2(0.6, 0.8);
    for (int i = 0; i < 6; i++) {
      float s = sin(dot(p, way) * f + time * (0.9 + float(i) * 0.33) + sin(dot(p, way.yx) * f * 0.7));
      h += a * (pow(s * 0.5 + 0.5, 2.0) * 2.0 - 0.8);
      a *= 0.56; f *= 1.85;
      way = mat2(0.36, 0.93, -0.93, 0.36) * way;
    }
    vec2 d = p - shipAt;
    return h * (1.0 - 0.42 * exp(-dot(d, d) / 700.0));
  }`;

// the same in the program's own numbers, to set the ship and the camera on the water
function seaAt(x, z, time, rise, ship) {
  let [h, a, f, wx, wy] = [0, 4.0 * rise, 0.05, 0.6, 0.8];
  for (let i = 0; i < 6; i += 1) {
    const s = Math.sin((x * wx + z * wy) * f + time * (0.9 + i * 0.33) + Math.sin((x * wy + z * wx) * f * 0.7));
    h += a * ((s * 0.5 + 0.5) ** 2 * 2 - 0.8);
    a *= 0.56;
    f *= 1.85;
    [wx, wy] = [0.36 * wx - 0.93 * wy, 0.93 * wx + 0.36 * wy];
  }
  return h * (1 - 0.42 * Math.exp(-((x - ship.x) ** 2 + (z - ship.y) ** 2) / 700));
}

const NOISE = `
  float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
  float cloudy(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * soft(p); p = p * 2.13 + 7.0; a *= 0.52; } return v; }`;
const SKY = `
  uniform float time, flash;
  uniform vec3 boltWay, moonWay;
  ${NOISE}
  vec3 sky(vec3 to) {
    float high = max(to.y, 0.0);
    vec3 c = mix(vec3(0.02, 0.11, 0.17), vec3(0.003, 0.006, 0.045), pow(high, 0.4));
    float near = max(dot(to, moonWay), 0.0);
    c += vec3(1.0, 0.82, 0.55) * (pow(near, 250.0) * 0.3 + pow(near, 18.0) * 0.06);
    vec3 side = normalize(cross(moonWay, vec3(0, 1, 0))), up = cross(side, moonWay);
    vec2 q = vec2(dot(to, side), dot(to, up)) / 0.095;
    float r = length(q);
    if (dot(to, moonWay) > 0.0 && r < 1.0) {
      float body = sqrt(1.0 - r * r);
      float seas = cloudy(q * 2.1 + 3.0), pits = cloudy(q * 8.0);
      c = mix(c, vec3(0.98, 0.87, 0.64) * (0.35 + 0.65 * body) * (0.4 + smoothstep(0.38, 0.62, seas) * 0.6) * (0.7 + pits * 0.6), smoothstep(1.0, 0.95, r));
    }
    // two decks of torn cloud, their edges silver near the moon
    vec2 flat_ = to.xz / (high + 0.14);
    vec2 drift = vec2(time * 0.11, time * 0.03);
    float thick = cloudy(flat_ * 1.25 + drift + cloudy(flat_ * 2.6 - drift) * 0.9);
    float cloud = smoothstep(0.43, 0.72, thick) * smoothstep(0.0, 0.07, to.y);
    float rim = smoothstep(0.42, 0.52, thick) * (1.0 - smoothstep(0.52, 0.68, thick));
    float clear = dot(to, moonWay) > 0.0 ? 0.1 + 0.9 * smoothstep(0.9, 2.6, r) : 1.0;
    vec3 lit = mix(vec3(0.01, 0.01, 0.038), vec3(0.11, 0.07, 0.17), smoothstep(0.55, 0.85, cloudy(flat_ * 3.1 + drift)));
    lit += vec3(0.55, 0.3, 0.32) * rim * pow(near, 5.0) * 1.3;
    c = mix(c, lit, cloud * 0.95 * clear);
    // the lightning lights the cloud from inside, brightest round the bolt
    float round_ = pow(max(dot(to, boltWay), 0.0), 9.0);
    c += vec3(0.5, 0.55, 0.95) * flash * (round_ * (0.25 + 2.2 * cloud * cloudy(flat_ * 4.2 + 3.0)) + 0.1 * cloud);
    return c;
  }`;

export function buildBurn(renderer, random) {
  const scene = new THREE.Scene();
  const size = renderer.getSize(new THREE.Vector2());
  const camera = new THREE.PerspectiveCamera(size.y > size.x ? 76 : 52, size.x / size.y, 0.5, 2000);
  const isTall = size.y > size.x;
  // where the moon stands: up and to the left of the funnels, in the narrow picture almost straight above and higher
  const MOON = (isTall ? new THREE.Vector3(0.04, 0.5, -1) : new THREE.Vector3(-0.23, 0.27, -1)).normalize();
  const uniforms = {time: {value: 0}, rise: {value: 1}, flash: {value: 0}, boltWay: {value: new THREE.Vector3(0, 0.3, -1)}, moonWay: {value: MOON},
    shipAt: {value: new THREE.Vector2()}, shipWay: {value: new THREE.Vector2(1, 0)}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${SKY} varying vec3 at; void main() { gl_FragColor = vec4(sky(normalize(at - cameraPosition * 0.0)), 1.0); }`}));
  dome.renderOrder = -1;
  scene.add(dome);
  const water = new THREE.PlaneGeometry(2, 2, 460, 460).rotateX(-Math.PI / 2);
  const spots = water.attributes.position;
  // fine near the camera, wide far off
  for (let number = 0; number < spots.count; number += 1) spots.setXYZ(number, Math.sign(spots.getX(number)) * Math.abs(spots.getX(number)) ** 2.4 * 700, 0, Math.sign(spots.getZ(number)) * Math.abs(spots.getZ(number)) ** 2.4 * 700);
  const sea = new THREE.Mesh(water, new THREE.ShaderMaterial({uniforms,
    vertexShader: `${SEA} varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.0); w.y = sea(w.xz); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${SKY} ${SEA.replace("uniform float time, rise;", "uniform float rise;")}
      varying vec3 at;
      void main() {
        vec2 p = at.xz;
        float far = length(at - cameraPosition);
        float e = 0.2 + far * 0.004;
        float h = sea(p);
        vec3 n = normalize(vec3(h - sea(p + vec2(e, 0.0)), e, h - sea(p + vec2(0.0, e))));
        float ripple = 1.0 / (1.0 + far * 0.018);
        vec2 r1 = vec2(soft(p * 0.9 + time * 1.1) - 0.5, soft(p * 0.9 - time * 0.9 + 4.0) - 0.5);
        vec2 r2 = vec2(soft(p * 2.7 - time * 1.6) - 0.5, soft(p * 2.7 + time * 1.4 + 9.0) - 0.5);
        n = normalize(n + vec3(r1.x * 0.5 + r2.x * 0.35, 0.0, r1.y * 0.5 + r2.y * 0.35) * ripple);
        vec3 look = normalize(at - cameraPosition);
        vec3 back = reflect(look, n);
        back.y = abs(back.y);
        float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(-look, n), 0.0), 5.0);
        float crest = clamp(h * 0.13 + 0.25, 0.0, 1.0);
        vec3 deep = mix(vec3(0.001, 0.012, 0.028), vec3(0.01, 0.17, 0.17), crest * crest);
        // the light comes through the thin tops of the waves
        deep += vec3(0.02, 0.32, 0.26) * pow(crest, 3.0) * (0.35 + 0.65 * max(dot(look, moonWay), 0.0)) * 0.7;
        vec3 c = mix(deep, sky(back), fresnel);
        float glint = max(dot(back, moonWay), 0.0);
        c += vec3(1.4, 1.05, 0.62) * (pow(glint, 160.0) * 2.2 + pow(glint, 22.0) * 0.1);
        // foam: on the crests, and torn into streaks down their backs
        float lace = smoothstep(0.38, 0.72, cloudy(p * 1.7 + vec2(time * 0.3, -time * 0.2)) + (cloudy(p * 6.0) - 0.5) * 0.45);
        float top = smoothstep(2.0, 4.6, h + (cloudy(p * 0.45 + time * 0.3) - 0.5) * 3.6);
        float streak = smoothstep(0.62, 0.85, cloudy(vec2(dot(p, vec2(0.6, 0.8)) * 0.9, dot(p, vec2(-0.8, 0.6)) * 0.12) + time * 0.15)) * smoothstep(-1.0, 3.0, h);
        float foam = clamp(top * lace * 1.3 + streak * 0.45 * lace, 0.0, 1.0);
        // the water the hull breaks
        vec2 d = p - shipAt;
        float along = clamp(dot(d, shipWay), -17.0, 19.0);
        float beside = length(d - shipWay * along);
        foam = max(foam, (1.0 - smoothstep(3.4, 7.5, beside + (cloudy(p * 1.4 - time) - 0.5) * 5.0)) * (0.35 + 0.65 * lace));
        c = mix(c, vec3(0.2, 0.33, 0.44) + vec3(0.45, 0.5, 0.65) * flash + vec3(0.25, 0.2, 0.12) * pow(glint, 8.0), foam * (0.4 + 0.6 * ripple));
        // warm light of the windows broken on the water
        // thin flickering strips that lie along her side
        float warm = exp(-max(beside - 4.0, 0.0) / 2.6) * smoothstep(0.6, 0.85, soft(vec2(dot(p, shipWay) * 0.8, beside * 2.4 - time * 2.6)));
        c += vec3(1.0, 0.55, 0.16) * (warm * 0.32 + exp(-max(beside - 4.0, 0.0) / 3.0) * 0.035);
        c = mix(c, sky(normalize(vec3(look.x, 0.012, look.z))), smoothstep(170.0, 640.0, far));
        gl_FragColor = vec4(c, 1.0);
      }`}));
  sea.frustumCulled = false;
  scene.add(sea);

  const ship = buildShip(random);
  scene.add(ship);
  const moonLight = new THREE.DirectionalLight(0xffe0b0, 3.4);
  moonLight.position.copy(MOON).multiplyScalar(100);
  const fill = new THREE.DirectionalLight(0x5a84ff, 1.5);
  fill.position.set(-40, 25, 60);
  const flashLight = new THREE.DirectionalLight(0xc8d4ff, 0);
  scene.add(moonLight, fill, flashLight, new THREE.HemisphereLight(0x6a7ac0, 0x14343c, 1.1));

  // spray thrown up at the bow, and drops of the foam it throws
  const puff = canvas(128, 128, (pen) => {
    const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 62);
    fade.addColorStop(0, "rgba(255,255,255,1)"); fade.addColorStop(0.45, "rgba(255,255,255,0.5)"); fade.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = fade; pen.fillRect(0, 0, 128, 128);
  });
  const SPRAY = 2400;
  const sprayShape = new THREE.BufferGeometry();
  sprayShape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPRAY * 3), 3));
  const spray = new THREE.Points(sprayShape, new THREE.PointsMaterial({map: puff, color: 0xc4dcf0, size: 1.15, transparent: true, opacity: 0.2, depthWrite: false}));
  spray.frustumCulled = false;
  scene.add(spray);
  const flung = Array.from({length: SPRAY}, (_, number) => ({burst: number % 3, out: (random() - 0.35) * 9, up: 4 + random() * 13, side: (random() - 0.5) * 9, lag: random() * 0.22, at: random() * 5 - 2}));

  // rain, driven slantwise
  const DROPS = 1400;
  const rain = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.01, 0.01, 1.5, 3), new THREE.MeshBasicMaterial({color: 0x9ab8d8, transparent: true, opacity: 0.3, depthWrite: false}), DROPS);
  rain.frustumCulled = false;
  scene.add(rain);
  const drops = Array.from({length: DROPS}, () => ({x: (random() - 0.5) * 80, y: random() * 40, z: -random() * 80}));
  const holder = new THREE.Object3D();

  // forked lightning: a jagged trunk that splits, and each arm splits again
  const core = new THREE.MeshBasicMaterial({color: new THREE.Color(1.15, 1.2, 1.4), fog: false});
  const glow = new THREE.MeshBasicMaterial({color: 0x7a8cff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false});
  function fork(group, from, way, steps, thick, depth) {
    let at = from.clone();
    const path = [at.clone()];
    for (let n = 0; n < steps; n += 1) {
      at = at.clone().add(new THREE.Vector3(way.x + (random() - 0.5) * 11, way.y * (0.6 + random() * 0.8), (random() - 0.5) * 6));
      path.push(at);
      if (depth < 2 && n > 0 && random() < 0.34) fork(group, at, new THREE.Vector3((random() < 0.5 ? -1 : 1) * (5 + random() * 5), way.y * 0.6, 0), 3 + Math.floor(random() * 3), thick * 0.5, depth + 1);
    }
    for (let n = 1; n < path.length; n += 1) {
      const narrow = thick * (1 - (n - 1) / path.length * 0.7);
      const line = new THREE.LineCurve3(path[n - 1], path[n]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(line, 1, narrow, 5), core), new THREE.Mesh(new THREE.TubeGeometry(line, 1, narrow * 4.5, 6), glow));
    }
  }
  // where each strikes: clear of the moon
  const bolts = [[35, 110], [-150, 120], [95, 105], [8, 125], [165, 130]].map(([x, high]) => {
    const group = new THREE.Group();
    fork(group, new THREE.Vector3(0, 0, 0), new THREE.Vector3((random() - 0.5) * 4, -10, 0), 13, 1.05, 0);
    group.position.set(x, high, -270);
    group.visible = false;
    scene.add(group);
    return group;
  });

  const aim = new THREE.Vector3();
  // `age`: seconds since the frame stopped; `long`: of the whole event
  return {scene, camera, show(age, long, t, song, pulse) {
    const rise = 0.9 + pulse * 0.12 + song.read(song.intensity, t) * 0.18;
    uniforms.time.value = t;
    uniforms.rise.value = rise;
    const u = clamp(age / long);
    // the ship rides the sea: her height and her tilt from the water under her bow and her stern
    const heading = -0.55 + Math.sin(t * 0.4) * 0.06;
    const [wayX, wayZ] = [Math.cos(heading), -Math.sin(heading)];
    const place = uniforms.shipAt.value.set(9, -34);
    uniforms.shipWay.value.set(wayX, wayZ);
    const under = (along) => seaAt(place.x + wayX * along, place.y + wayZ * along, t, rise, place);
    const [bow, middle, stern] = [under(14), under(0), under(-14)];
    ship.position.set(place.x, (bow + middle + stern) / 3 * 0.7 - 0.5, place.y);
    ship.rotation.set(Math.sin(t * 1.1) * 0.08, heading, clamp((bow - stern) / 28 * 0.5, -0.16, 0.16) + Math.sin(t * 0.9) * 0.02, "YZX");
    ship.updateMatrixWorld(true);
    ship.show(t, pulse);

    // low over the waves, towards her and past her bow
    const near = smooth(0.12, 0.9, u);
    // the narrow picture keeps her in the middle and stands further off
    camera.position.set(mix(-12, -5, near) + Math.sin(t * 0.5) * 2, 0, mix(isTall ? 46 : 40, isTall ? 14 : 1, near) - (u > 0.9 ? (u - 0.9) * 40 : 0));
    const under_ = Math.max(seaAt(camera.position.x, camera.position.z, t, rise, place), seaAt(camera.position.x + 1, camera.position.z - 7, t, rise, place), 0);
    camera.position.y = under_ * 0.8 + 4.6 + Math.sin(t * 1.3) * 0.5;
    aim.set(isTall ? 9 : mix(3, 6, near), mix(8.4, 7.6, near) + ship.position.y * 0.4 + (isTall ? 3 : 0), -34);
    camera.lookAt(aim);
    camera.rotateZ(Math.sin(t * 0.9) * 0.05 + pulse * 0.012);
    camera.updateMatrixWorld();

    const strike = Math.floor(age / 1.37);
    const since = age - strike * 1.37;
    const flash = since < 0.55 && age > 1 ? Math.exp(-since * 6) * (0.55 + 0.45 * Math.abs(Math.sin(since * 34))) : 0;
    uniforms.flash.value = flash;
    const which = (strike * 3 + 1) % bolts.length;
    bolts.forEach((bolt, number) => { bolt.visible = number === which && flash > 0.14; });
    uniforms.boltWay.value.set(bolts[which].position.x, bolts[which].position.y * 0.55, bolts[which].position.z).normalize();
    flashLight.intensity = flash * 3.5;
    flashLight.position.copy(uniforms.boltWay.value).multiplyScalar(100);

    const spots_ = sprayShape.attributes.position;
    const stem = new THREE.Vector3(17.5, 1, 0).applyMatrix4(ship.matrixWorld);
    flung.forEach(({burst, out, up, side, lag, at}, number) => {
      const life = ((t / 1.62 + burst / 3 - lag * 0.3) % 1) * 1.62;
      const x = stem.x + wayX * (at + out * life * 0.5) - wayZ * side * life * 0.7;
      const z = stem.z + wayZ * (at + out * life * 0.5) + wayX * side * life * 0.7;
      spots_.setXYZ(number, x, stem.y - 1 + up * life - 9 * life * life, z);
    });
    spots_.needsUpdate = true;
    drops.forEach(({x, y, z}, number) => {
      holder.position.set(camera.position.x + x - (t * 9) % 4, ((y - t * 34) % 40 + 40) % 40 - 6, camera.position.z + z);
      holder.rotation.set(0, 0, 0.38);
      holder.updateMatrix();
      rain.setMatrixAt(number, holder.matrix);
    });
    rain.instanceMatrix.needsUpdate = true;
  }};
}
