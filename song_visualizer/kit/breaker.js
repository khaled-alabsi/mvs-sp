// A great wave that breaks over the camera: its back rises behind the eye, its lip curls over and hangs ahead with a torn fringe, the sun's
// red light shines through where the water is thin, and drops fall from it.
import * as THREE from "three";
import {SKY} from "./eclipse.js";

// The wave from its foot to its lip, as seen from the side: z back from the eye, y up
const CURVE = `vec3 waveAt(float x, float s, float curl, float now) {
    vec2 a = vec2(19.0, -2.5), b = vec2(10.0, 3.0), c = vec2(5.0, 11.5), d = vec2(-5.0 - curl * 4.0, 13.5 - curl), e = vec2(-9.0 - curl * 3.0, 10.0 - curl * 2.6);
    float r = 1.0 - s;
    vec2 p = a * r * r * r * r + b * 4.0 * r * r * r * s + c * 6.0 * r * r * s * s + d * 4.0 * r * s * s * s + e * s * s * s * s;
    // higher to one side, where it has not broken yet
    float high = 0.86 + 0.2 * sin(x * 0.045 + 1.0) + 0.1 * sin(x * 0.13 + now * 1.4) + smoothstep(8.0, 45.0, abs(x)) * -0.25;
    float ripple = sin(x * 0.62 + s * 9.0 - now * 4.0) * 0.28 + sin(x * 1.7 - s * 23.0 + now * 6.0) * 0.09;
    // to the right the lip has already come down to the sea, so the wave is a barrel with one side shut
    float shut = smoothstep(5.0, 17.0, x) * smoothstep(0.55, 1.0, s);
    return vec3(x, mix(p.y * high, -2.0, shut) + ripple * smoothstep(0.1, 0.5, s), p.x + ripple * 0.7 + sin(x * 0.08) * 2.0 - shut * 2.0);
  }`;

export function buildBreaker(light, random) {
  const uniforms = {...light, curl: {value: 0}};
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 420, 110), new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide,
    vertexShader: `uniform float curl, now; varying vec3 vPlace, vSide; varying vec2 vAt; ${CURVE}
      void main() {
        float x = position.x * 130.0, s = position.y + 0.5;
        vec3 here = waveAt(x, s, curl, now);
        vec3 side = cross(waveAt(x + 0.3, s, curl, now) - here, waveAt(x, s + 0.008, curl, now) - here);
        vec4 place = modelMatrix * vec4(here, 1.0);
        vPlace = place.xyz; vSide = side; vAt = vec2(x, s);
        gl_Position = projectionMatrix * viewMatrix * place;
      }`,
    fragmentShader: `${SKY} uniform float curl; varying vec3 vPlace, vSide; varying vec2 vAt;
      void main() {
        float fringe = soft(vec3(vAt.x * 0.55, now * 1.5, 2.0)) * 0.55 + soft(vec3(vAt.x * 2.4, now * 2.0, 4.0)) * 0.3 + soft(vec3(vAt.x * 7.0, vAt.y * 40.0 - now * 9.0, 4.0)) * 0.15;
        if (vAt.y > 1.0 - fringe * fringe * 0.11) discard;
        vec3 look = normalize(vPlace - cameraPosition);
        vec3 side = vSide / max(length(vSide), 0.000001);
        if (dot(side, look) > 0.0) side = -side;
        // streaks of water run down the face
        // water drawn out long by the fall: narrow ribs from the foot to the lip
        vec3 flow = vec3(vAt.x * 1.7, vAt.y * 3.5 - now * 1.6, now * 0.3);
        float base = heap(flow);
        vec3 fine = vec3(vAt.x * 6.5, vAt.y * 9.0 - now * 4.0, now);
        float small_ = soft(fine);
        side = normalize(side + vec3(heap(flow + vec3(0.25, 0.0, 0.0)) - base, 0.0, 0.0) * 2.4 + vec3(soft(fine + vec3(0.3, 0.0, 0.0)) - small_, 0.0, 0.0) * 0.8);
        float facing = clamp(-dot(look, side), 0.0, 1.0);
        vec3 mirror = reflect(look, side); mirror.y = abs(mirror.y);
        rough_ = 1.0;
        // black glass with the violet of the night in it; only where it is thin does the sun's red come through
        vec3 colour = vec3(0.002, 0.001, 0.008) + vec3(0.03, 0.02, 0.09) * (0.1 + 0.9 * pow(1.0 - facing, 3.0)) * (0.4 + base) + min(skyAt(normalize(mirror), 0.0), vec3(0.4, 0.12, 0.12)) * 0.22 * pow(1.0 - facing, 4.0);
        float thin = smoothstep(0.8, 0.99, vAt.y);
        colour += vec3(0.24, 0.012, 0.01) * thin * thin * (0.4 + base) * power * (0.8 + beat * 0.7);
        float glint = pow(clamp(small_ * 1.7 - 0.7, 0.0, 1.0), 3.0) * pow(clamp(base * 1.8 - 0.6, 0.0, 1.0), 1.5);
        colour += vec3(1.1, 0.42, 0.22) * glint * power * (0.6 + beat);
        float streak = pow(clamp(soft(vec3(vAt.x * 4.2, vAt.y * 2.6 - now * 1.8, 1.0)) * 1.6 - 0.62, 0.0, 1.0), 1.6);
        colour += vec3(0.26, 0.11, 0.12) * streak * smoothstep(0.45, 0.95, vAt.y) * power;
        float foam = smoothstep(0.9, 0.975, vAt.y + (heap(vec3(vAt.x * 2.2, vAt.y * 9.0 - now * 4.0, 3.0)) - 0.5) * 0.16);
        colour = mix(colour, vec3(0.62, 0.24, 0.17) * power * (0.5 + heap(vec3(vPlace.xz * 2.6, now * 3.0))), foam * smoothstep(0.36, 0.66, heap(vec3(vAt.x * 7.0, vAt.y * 70.0 - now * 9.0, 1.0))) * 0.9);
        colour += vec3(0.25, 0.27, 0.55) * bolt * thin;
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  sheet.frustumCulled = false;

  const count = 2600;
  const lotList = Float32Array.from({length: count * 3}, () => random());
  const drops = new THREE.BufferGeometry();
  drops.setAttribute("position", new THREE.BufferAttribute(lotList, 3));
  const spray = new THREE.Points(drops, new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float curl, now, beat; varying float vShine; ${CURVE}
      void main() {
        float x = (position.x - 0.5) * 80.0;
        float age = fract(now * (0.55 + position.z * 0.5) + position.y);
        vec3 place = waveAt(x, 0.9 + position.z * 0.1, curl, now);
        place.y -= age * age * 11.0; place.z -= age * (1.0 + position.z * 3.0); place.x += (position.z - 0.5) * age * 2.0;
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        vShine = (1.0 - age) * (0.45 + beat * 0.9) * step(0.0, place.y);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp((0.05 + position.y * 0.08) * 800.0 / -seen.z, 1.0, 9.0);
      }`,
    fragmentShader: "varying float vShine; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.85, 0.3, 0.16) * smoothstep(1.0, 0.2, d) * vShine, 1.0); }"}));
  spray.frustumCulled = false;
  const group = new THREE.Group();
  group.add(sheet, spray);

  // `at`: the eye's place; `share` 0 to 1 how far the wave has broken
  return {group, show(at, share) {
    group.visible = Boolean(at);
    if (!at) return;
    group.position.set(at.x, 0, at.z);
    uniforms.curl.value = share;
  }};
}
