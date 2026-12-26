// The giant himself: one picture of an athlete, cut out, on a sheet that breathes. The fire behind him lights his edges, his eyes burn.
// `assets/sportgiant.png` holds him with a see-through background, `EYES` where his eyes are in it (0,0 is the picture's lower left corner).
import * as THREE from "three";

const PICTURE = new URL("../assets/sportgiant.png", import.meta.url).href;
const HEIGHT = 22.8;          // how tall his picture stands in the scene: the hood just stays inside the frame
const EYES = [new THREE.Vector2(0.436, 0.858), new THREE.Vector2(0.549, 0.864)];
const CHEST = new THREE.Vector2(0.5, 0.42);     // what a breath lifts most
const BREATHS_A_SECOND = 0.27;                  // a big man between two sets

let picture = null;
try {
  picture = await new THREE.TextureLoader().loadAsync(PICTURE);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
} catch {
  // the picture is no part of the program: the other effects are drawn without it, and this one names what it lacks below
}

export function buildGiant() {
  if (!picture) throw new Error(`the effect sportgiant needs the cut-out picture ${PICTURE}`);
  const shape = picture.image.width / picture.image.height;
  const uniforms = {picture: {value: picture}, now: {value: 0}, breath: {value: 0}, strength: {value: 0}, kick: {value: 0}, burn: {value: 0}, eyes: {value: 0},
                    eyeList: {value: EYES}, chest: {value: CHEST}, shape: {value: shape}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float breath, now, kick; uniform vec2 chest; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec2 away = (uv - chest) * vec2(1.0, 1.35);
        float near = exp(-dot(away, away) * 9.0);
        vec3 at = position;
        at.xy += (uv - vec2(0.5, 0.1)) * near * breath * 0.62;                     // the chest fills
        at.y += smoothstep(0.35, 0.75, uv.y) * breath * 0.16;                       // the shoulders and the head rise with it
        float head = smoothstep(0.52, 0.72, uv.y);
        at.x += head * (sin(now * 0.43) * 0.1 + sin(now * 1.07) * 0.04);            // a head is never quite still
        at.y -= head * kick * 0.1;                                                 // and it nods on the kick
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `uniform sampler2D picture; uniform float now, strength, kick, burn, eyes, shape; uniform vec2 eyeList[2]; varying vec2 vUv;
      void main() {
        vec4 him = texture2D(picture, vUv);
        // the edge the fire lights: where the picture's own cover ends a little further out. Torn by the flicker of the flames
        float outside = 0.0;
        for (int turn = 0; turn < 12; turn++) {
          float angle = float(turn) * 0.5236;
          vec2 way = vec2(cos(angle), sin(angle) * shape);
          outside += (1.0 - texture2D(picture, vUv + way * 0.006).a) * 0.6 + (1.0 - texture2D(picture, vUv + way * 0.016).a) * 0.4;
        }
        outside /= 12.0;
        float flicker = 0.8 + 0.2 * sin(now * 13.0 + vUv.y * 21.0) * sin(now * 7.3 + vUv.x * 9.0);
        vec3 edge = vec3(1.5, 0.42, 0.06) * smoothstep(0.02, 0.5, outside) * flicker * (0.25 + strength * 1.3 + kick * strength * 0.9);
        vec3 colour = him.rgb * (0.5 + strength * 0.62 + kick * strength * 0.35) + edge * (0.35 + him.rgb * 1.5);
        // light from the beams falls on his cheeks and his hood
        float glow = 0.0, fire = 0.0, core = 0.0;
        for (int one = 0; one < 2; one++) {
          vec2 away = (vUv - eyeList[one]) * vec2(shape, 1.0) * vec2(0.62, 1.7);      // as wide as an eye, never a round spot
          fire += exp(-dot(away, away) * 15000.0);
          core += exp(-dot(away, away) * 52000.0);
          glow += exp(-length((vUv - eyeList[one]) * vec2(shape, 1.0)) * 34.0);
        }
        vec3 heat = mix(vec3(1.7, 0.36, 0.05), vec3(1.9, 0.9, 0.5), burn);
        colour += vec3(3.2, 2.1, 1.1) * core * min(eyes * 1.7, 1.6);
        colour += heat * (fire * eyes * 2.0 + glow * min(eyes, 0.7) * (0.04 + him.rgb * 0.6)) + him.rgb * vec3(1.4, 0.4, 0.15) * glow * burn * 0.8;
        // his picture ends at the waist: it sinks into the dark, never at a cut
        float low = smoothstep(0.0, 0.24, vUv.y);
        // his forearms run out of the picture at its sides: there he melts into the dark as well
        float side = smoothstep(0.0, 0.05, min(vUv.x, 1.0 - vUv.x));
        gl_FragColor = vec4(colour * mix(0.08, 1.0, low) * side, him.a * side);
      }`,
  });
  const giant = new THREE.Mesh(new THREE.PlaneGeometry(HEIGHT * shape, HEIGHT, 48, 64).translate(0, HEIGHT / 2, 0), material);
  giant.renderOrder = 2;
  giant.show = ({t, strength, kick, eyes, burn}) => {
    const breath = 0.5 - 0.5 * Math.cos(t * BREATHS_A_SECOND * Math.PI * 2);
    Object.entries({now: t, breath: breath ** 1.4, strength, kick, burn, eyes}).forEach(([name, value]) => { uniforms[name].value = value; });
  };
  giant.findEyes = () => EYES.map((eye) => giant.localToWorld(new THREE.Vector3((eye.x - 0.5) * HEIGHT * shape, eye.y * HEIGHT, 0.1)));

  return giant;
}
