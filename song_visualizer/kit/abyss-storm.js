// The storm at the surface, seen from above the water: steep waves with foam on their crests, driving rain, torn clouds and forked lightning.
import * as THREE from "three";
import {clamp} from "./song.js";

// Each wave: [direction x, direction z, length, height]
const WAVES = [[0.93, 0.36, 31, 1.25], [0.5, 0.87, 19, 0.75], [0.99, -0.12, 12, 0.45], [-0.2, 0.98, 7.5, 0.24], [0.7, -0.71, 4.6, 0.13]];

// How high the sea is at a place and moment, as the shader draws it
export function stormHeight(x, z, t) {
  return WAVES.reduce((sum, [dx, dz, long, high]) => {
    const phase = (x * dx + z * dz) * 6.283 / long - t * Math.sqrt(61.7 / long);
    return sum + (Math.exp(Math.sin(phase) - 1) * 2 - 0.93) * high;
  }, 0);
}

const NOISE = `float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(chance(i), chance(i + vec2(1.0, 0.0)), f.x), mix(chance(i + vec2(0.0, 1.0)), chance(i + vec2(1.0, 1.0)), f.x), f.y); }
  float layers(vec2 p) { return soft(p) * 0.52 + soft(p * 2.1) * 0.27 + soft(p * 4.3) * 0.14 + soft(p * 8.7) * 0.07; }`;

const SKY = `vec3 sky(vec3 way, float now, float flash, vec3 boltWay) {
    float up = clamp(way.y, 0.0, 1.0);
    vec2 roof = way.xz / (up + 0.16);
    float cloud = layers(roof * 1.3 + vec2(now * 0.12, now * 0.05) + layers(roof * 2.0 - now * 0.08) * 1.3);
    vec3 colour = mix(vec3(0.16, 0.24, 0.29), vec3(0.025, 0.04, 0.07), smoothstep(0.0, 0.45, up));
    colour = mix(colour, vec3(0.008, 0.012, 0.024), smoothstep(0.45, 0.75, cloud));
    colour += vec3(0.09, 0.14, 0.17) * smoothstep(0.5, 0.3, cloud) * smoothstep(0.02, 0.3, up);
    float near = pow(max(dot(way, boltWay), 0.0), 9.0);
    return colour + vec3(0.55, 0.66, 0.95) * flash * (near * 0.85 + 0.07) * (0.35 + cloud);
  }`;

const VERTEX = "varying vec3 vWorld; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }";

// A forked bolt as tubes along a jagged line, from the clouds to the sea
function buildBolt(random) {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({color: new THREE.Color(4.5, 5.2, 7), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false});
  const walk = (from, to, wide, pieces) => {
    const spots = [from];
    for (let number = 1; number <= pieces; number += 1) {
      const spot = from.clone().lerp(to, number / pieces);
      if (number < pieces) spot.add(new THREE.Vector3((random() - 0.5) * 6, (random() - 0.5) * 3, (random() - 0.5) * 6));
      spots.push(spot);
    }
    for (let number = 0; number < pieces; number += 1) {
      const line = new THREE.LineCurve3(spots[number], spots[number + 1]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(line, 1, wide * (1 - number / pieces * 0.6), 6), material));
      if (wide > 0.2 && random() < 0.4) walk(spots[number], spots[number].clone().add(new THREE.Vector3((random() - 0.5) * 26, -8 - random() * 14, (random() - 0.5) * 16)), wide * 0.42, 6);
    }
  };
  walk(new THREE.Vector3(0, 62, 0), new THREE.Vector3(3, -1, 1), 0.42, 16);
  return group;
}

export function buildStorm(random) {
  const group = new THREE.Group();
  const uniforms = {now: {value: 0}, flash: {value: 0}, boltWay: {value: new THREE.Vector3(0, 0.3, -1).normalize()}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(390, 48, 32), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: VERTEX, fragmentShader: `uniform float now, flash; uniform vec3 boltWay; varying vec3 vWorld; ${NOISE} ${SKY}
      void main() { gl_FragColor = vec4(sky(normalize(vWorld - cameraPosition), now, flash, boltWay), 1.0); }`}));
  dome.renderOrder = -10;
  const heights = WAVES.map(([dx, dz, long, high]) => `{ float phase = dot(p, vec2(${dx}, ${dz})) * ${(6.283 / long).toFixed(4)} - now * ${Math.sqrt(61.7 / long).toFixed(4)};
      float crest = exp(sin(phase) - 1.0); sum += vec3((crest * 2.0 - 0.93) * ${high.toFixed(3)}, vec2(${dx}, ${dz}) * crest * cos(phase) * ${(2 * high * 6.283 / long).toFixed(4)}); }`).join("\n");
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 220, 440, 440).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({fog: false, uniforms, side: THREE.DoubleSide,
    vertexShader: `uniform float now; varying vec3 vWorld; varying vec3 vWave;
      vec3 swell(vec2 p) { vec3 sum = vec3(0.0); ${heights} return sum; }
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWave = swell(world.xz);
        world.y += vWave.x * smoothstep(105.0, 60.0, length(position.xz));
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform float now, flash; uniform vec3 boltWay; varying vec3 vWorld, vWave; ${NOISE} ${SKY}
      void main() {
        vec3 away = vWorld - cameraPosition;
        float far = length(away);
        vec3 way = away / max(far, 0.001);
        vec2 p = vWorld.xz;
        float e = 0.12;
        vec2 q = p * 1.1 + vec2(now * 1.3, now * 0.7);
        float here = layers(q);
        vec2 chop = vec2(layers(q + vec2(e, 0.0)) - here, layers(q + vec2(0.0, e)) - here) / e;
        vec3 normal = normalize(vec3(-vWave.y - chop.x * 0.22, 1.0, -vWave.z - chop.y * 0.22));
        vec3 back = reflect(way, normal);
        back.y = abs(back.y);
        float mirror = 0.04 + 0.96 * pow(clamp(1.0 - dot(-way, normal), 0.0, 1.0), 4.0);
        vec3 deep = vec3(0.004, 0.035, 0.05) + vec3(0.02, 0.16, 0.16) * smoothstep(0.2, 2.0, vWave.x);
        vec3 colour = mix(deep, sky(back, now, flash, boltWay), mirror);
        float foam = smoothstep(1.05, 1.9, vWave.x + layers(p * 0.7 + now * 0.6) * 1.1 - 0.5);
        foam = max(foam, smoothstep(0.72, 0.86, layers(p * 0.33 + vec2(now * 0.9, 0.0))) * smoothstep(0.2, 1.2, vWave.x));
        float lace = smoothstep(0.35, 0.75, layers(p * 4.0 - now * 0.8));
        colour = mix(colour, vec3(0.34, 0.45, 0.5) * (0.55 + flash * 1.6), foam * (0.35 + lace * 0.65));
        colour += vec3(0.5, 0.6, 0.9) * flash * pow(max(dot(back, boltWay), 0.0), 20.0) * 1.4;
        colour = mix(colour, sky(normalize(vec3(way.x, 0.01, way.z)), now, flash, boltWay), smoothstep(45.0, 108.0, far));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  // Rain: thin slanting strokes in a box that goes with the camera
  const DROPS = 2600;
  const spots = new Float32Array(DROPS * 6);
  const ends = new Float32Array(DROPS * 2);
  for (let index = 0; index < DROPS; index += 1) {
    const one = [random() * 40, random() * 30, random() * 40];
    spots.set([...one, ...one], index * 6);
    ends.set([0, 1], index * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  geometry.setAttribute("aEnd", new THREE.BufferAttribute(ends, 1));
  const rain = new THREE.LineSegments(geometry, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `attribute float aEnd; uniform float now; varying float vShine;
      void main() {
        vec3 p = mod(position + vec3(now * 9.0, -now * 34.0, now * 2.0) - cameraPosition + vec3(20.0, 15.0, 20.0), vec3(40.0, 30.0, 40.0)) - vec3(20.0, 15.0, 20.0) + cameraPosition;
        p += vec3(-0.28, 1.05, -0.06) * aEnd;
        vec4 seen = viewMatrix * vec4(p, 1.0);
        vShine = (1.0 - aEnd * 0.8) * smoothstep(1.5, 5.0, -seen.z) * smoothstep(34.0, 8.0, -seen.z);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: "uniform float flash; varying float vShine; void main() { gl_FragColor = vec4(vec3(0.45, 0.6, 0.75) * vShine * (0.3 + flash * 0.7), 1.0); }"}));
  const bolts = [buildBolt(random), buildBolt(random)];
  group.add(dome, sea, rain, ...bolts);
  group.traverse((part) => { part.frustumCulled = false; });

  return {group,
    // `strikes`: [{t, x, z}], where and when the lightning comes down
    show(t, eye, strikes) {
      uniforms.now.value = t;
      dome.position.copy(eye);
      let flash = 0;
      bolts.forEach((bolt, number) => {
        const strike = strikes[number];
        const age = strike ? t - strike.t : -1;
        bolt.visible = age >= 0 && age < 0.45 && !(age > 0.12 && age < 0.18);
        if (!strike) return;
        bolt.position.set(strike.x, 0, strike.z);
        if (age >= 0 && age < 0.9) {
          const power = Math.exp(-age * 4.5) * (age > 0.12 && age < 0.18 ? 0.25 : 1);
          if (power > flash) {
            flash = power;
            uniforms.boltWay.value.set(strike.x - eye.x, 18, strike.z - eye.z).normalize();
          }
        }
      });
      uniforms.flash.value = clamp(flash);
      return flash;
    },
  };
}
