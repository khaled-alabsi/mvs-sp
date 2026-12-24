// The sky of `tornado`: a ceiling of storm cloud that turns round the dancer's crown and is lit from inside, a bright band at the horizon,
// thunder heads as large as mountains around the plain, and rain that hangs from them as a second equalizer.
import * as THREE from "three";
import {GLSL_LIGHT, GLSL_NOISE} from "./tornado-light.js";

export function buildSky(light) {
  const own = {uStars: {value: 0}, uBands: {value: new Float32Array(64)}, uRainWall: {value: 1}, uRumble: {value: new THREE.Vector4()}, uHole: {value: 0}, uSun: {value: 1}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({uniforms: {...light, ...own}, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; vec4 at = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * 400.0, 1.0); gl_Position = vec4(at.xy, at.w * 0.99999, at.w); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} uniform float uStars, uRainWall, uHole, uSun; uniform float uBands[64]; uniform vec4 uRumble; varying vec3 vWay;
      void main() {
        vec3 d = normalize(vWay); float up = d.y, round_ = atan(d.z, d.x);
        vec3 air = airOf(d);
        float sun = max(dot(d, uKeyDir), 0.0);
        // behind everything: the clear band, then the hour's own sky
        vec3 colour = mix(air * 1.05, uAbove, smoothstep(0.02, 0.5, up));
        colour += uKeyCol * (pow(sun, 260.0) * 2.2 + pow(sun, 18.0) * 0.32) * uSun;
        vec3 cell = floor(d * 210.0); colour += vec3(0.85, 0.9, 1.0) * step(0.9975, hash(cell)) * uStars * smoothstep(0.05, 0.4, up) * (0.6 + 0.4 * sin(uTime * 3.0 + hash(cell + 3.0) * 40.0));

        // far thunder heads: towers of cloud with bright rims, each lit from inside by its own rumble
        float ring = round_ * 3.0, tall = 0.1 + 0.26 * pow(noise(vec3(cos(round_) * 2.2 + 5.0, sin(round_) * 2.2, 2.0)), 1.6);
        vec3 q = vec3(cos(round_) * 5.5, up * 9.0 - uTime * 0.012, sin(round_) * 5.5);
        float puff = fbm(q * 1.4 + fbm(q * 2.6) * 0.8), head = smoothstep(0.02, -0.05, up - tall * (0.55 + puff * 0.95));
        if (up > -0.02 && head > 0.0) {
          vec3 q2 = q + vec3(uKeyDir.x, uKeyDir.y * 1.5, uKeyDir.z) * 0.3;
          float relief = puff - fbm(q2 * 1.4 + fbm(q2 * 2.6) * 0.8);
          float share = clamp(up / max(tall, 0.01), 0.0, 1.0);
          vec3 body = mix(uCloud * 1.5, mix(uAbove, uMist, 0.35) * 0.95, share) * (0.75 + relief * 3.0) + uKeyCol * max(relief, 0.0) * 1.3 * share * (0.35 + pow(sun, 2.0));
          float rumble = exp(-pow(sin((round_ - uRumble.x) * 0.5) * 5.0, 2.0)) * uRumble.y + exp(-pow(sin((round_ - uRumble.z) * 0.5) * 5.0, 2.0)) * uRumble.w;
          body += uGlow * rumble * (0.25 + puff * puff * 2.4) * (0.4 + share);
          colour = mix(colour, mix(body, air, exp(-up * 26.0) * 0.75), head * 0.96);
        }

        // rain that hangs from the ceiling to the plain, one curtain for each band of the song
        if (up > -0.03 && up < 0.4) {
          float lane = (round_ / 6.28318 + 0.5) * 128.0, f = fract(lane); int band = int(mod(floor(lane), 64.0)); if (mod(floor(lane / 64.0), 2.0) > 0.5) band = 63 - band;
          float level = uBands[band], cords = noise(vec3(lane * 9.0, up * 5.0 + uTime * 2.4, 3.0)) * 0.6 + noise(vec3(lane * 23.0, up * 11.0 + uTime * 5.0, 7.0)) * 0.4;
          float curtain = smoothstep(0.0, 0.18, f) * smoothstep(1.0, 0.82, f) * smoothstep(0.02 + level * 0.3, level * 0.12, up) * smoothstep(-0.02, 0.01, up);
          colour = mix(colour, mix(uMist, uGlow, 0.45) * (0.3 + cords * 0.9) * (0.45 + level), curtain * uRainWall * (0.15 + 0.5 * level));
        }

        // the ceiling: a plane above the plain, its cloud drawn round the crown of the storm like water round a drain
        if (up > 0.012) {
          vec3 at = cameraPosition + d * ((116.0 - cameraPosition.y) / up); vec2 p = at.xz - uTop.xz; float far = length(p);
          if (cameraPosition.y < 114.0) {
            // the middle turns faster than the rim. Two pictures of it take turns, each for 16 seconds, or the cloud would wind itself up to threads
            float broad = 0.0, fine = 0.0, body = 0.0, relief = 0.0;
            for (int k = 0; k < 2; k++) {
              float round2 = uTime / 16.0 + float(k) * 0.5, now = (fract(round2) - 0.5) * 16.0, part = 1.0 - abs(fract(round2) * 2.0 - 1.0);
              float turn = now * 0.42 * uWind / (1.0 + far * 0.03) + uTime * 0.03 + 2.6 * exp(-far / 80.0); vec2 w = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
              vec3 r = vec3(w * 0.0125, uTime * 0.02 + floor(round2) * 7.3 + float(k) * 3.1), r2 = r + vec3(uKeyDir.xz * 0.05, 0.0);
              float one = fbm(r + fbm(r * 1.9) * 1.2), small = fbm(r * 4.3 + one * 2.0), arms = sin(atan(w.y, w.x) * 3.0 + log(far + 9.0) * 5.0) * 0.5 + 0.5;
              broad += part * one; fine += part * small; body += part * (one * 0.7 + small * 0.3 + (arms - 0.5) * 0.16 * exp(-far / 160.0)); relief += part * (one - fbm(r2 + fbm(r2 * 1.9) * 1.2));
            }
            float cover = smoothstep(1.0 - uCover * 1.0, 1.25 - uCover * 1.0, body + 0.32) ;
            // its underside hangs in folds: dark hollows, edges that catch the light of the horizon
            vec3 under = mix(uCloud * 0.55, mix(uCloud, uAbove, 0.6) * 1.25, smoothstep(0.32, 0.72, body)) + airOf(d) * (0.1 + max(relief, 0.0) * 4.2) * (0.35 + 0.65 * exp(-far / 420.0)) * 0.75;
            float wall = exp(-pow(far / 46.0, 2.0)); under = mix(under, uCloud * (0.45 + fine * 0.9) + airOf(d) * max(relief, 0.0) * 1.4, wall * 0.75);
            vec2 toFlash = at.xz - uFlashAt.xz; under += uGlow * uFlash * exp(-dot(toFlash, toFlash) / 5200.0) * (0.15 + 1.7 * body * body) + uGlow * uKick * 0.12 * exp(-far / 60.0) * fine;
            float hole = uHole * smoothstep(34.0, 20.0, far + (fine - 0.5) * 16.0);
            colour = mix(colour, mix(under, air, smoothstep(260.0, 1500.0, far)), cover * (1.0 - hole) * smoothstep(0.045, 0.17, up + (fine - 0.5) * 0.09));
          }
        }
        // from above the storm: a sea of cloud in the light of the moon, a hole in it where she turns
        if (cameraPosition.y > 114.0 && up < 0.05 && uHole > 0.0) {
          float away = (104.0 - cameraPosition.y) / min(up, -0.004); vec2 at = cameraPosition.xz + d.xz * away, w = at - uTop.xz; float far = length(w), turn = uTime * 0.05 + 3.4 * exp(-far / 70.0);
          w = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * w;
          vec3 r = vec3(w * 0.016, uTime * 0.03), r2 = r + vec3(uKeyDir.xz * 0.12, 0.0);
          float a = fbm(r + fbm(r * 2.1) * 0.9) + 0.25 * fbm(r * 5.0), b = fbm(r2 + fbm(r2 * 2.1) * 0.9) + 0.25 * fbm(r2 * 5.0);
          float open_ = smoothstep(26.0, 12.0, far + (a - 0.6) * 20.0);
          vec3 sea = mix(uCloud * 0.9, uMist * 0.8, smoothstep(0.35, 0.85, a)) * (0.35 + uKeyCol * clamp(0.45 + (a - b) * 4.5, 0.0, 1.7)) + uGlow * (open_ * 0.9 + uFlash * exp(-far * far / 9000.0) * a * 1.3);
          // down in the hole her own wind turns, lit from below
          float deep = noise(vec3(w * 0.12, uTime * 0.4)) * 0.6 + noise(vec3(w * 0.31, uTime * 0.7)) * 0.4; sea = mix(sea, uCloud * 0.4 + uGlow * (0.08 + 0.5 * deep * deep + 0.7 * uFlash) * smoothstep(0.0, 22.0, far), open_ * 0.9);
          colour = mix(colour, mix(sea, air, 1.0 - exp(-away * 0.0012)), smoothstep(0.0, -0.03, up) * uHole);
        }
        else if (up < 0.0) colour = mix(colour, air * 0.8, smoothstep(0.0, -0.03, up));
        gl_FragColor = vec4(colour, 1.0);
      }`}));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return Object.assign(mesh, {own});
}
