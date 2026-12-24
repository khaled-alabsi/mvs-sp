// "Kein Herz aus Glas": a colossal steel bell between two cliffs. Everything strikes it, and each blow only makes it sound and shine.
import * as THREE from "three";
import {HANG, buildClapper, buildForm, buildHeadstock} from "../kit/bell-form.js";
import {GLSL_LIGHT, GLSL_NOISE, HOURS, buildLight, setHour} from "../kit/bell-light.js";
import {buildLand} from "../kit/bell-land.js";
import {buildStage} from "../kit/stage.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildBell({renderer, song, random, study = ""}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.3, glowRadius: 0.6, glowFrom: 0.9, tallWider: 1.35, contrast: 0.25});
  const {scene, camera} = stage, light = buildLight();
  camera.far = 2000;
  const form = buildForm(light), headstock = buildHeadstock(light), clapper = buildClapper(light), swing = new THREE.Group();
  clapper.position.y = -5.6;
  swing.add(form, headstock, clapper);
  swing.position.y = HANG;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({uniforms: light, side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }",
    fragmentShader: `${GLSL_NOISE} ${GLSL_LIGHT} varying vec3 vWay; void main() { gl_FragColor = vec4(aroundOf(normalize(vWay), 0.0), 1.0); }`}));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  const land = buildLand(light, random);
  scene.add(sky, land, swing);
  const names = Object.keys(HOURS), lands = ["gorge", "lake", "snow", "desert", "wood", "ice", "meadow", "lake"];

  return {
    draw(t, now) {
      const n = Math.floor(t / 10) % names.length;
      setHour(light, names[n]);
      light.uTime.value = t;
      form.own.uSoot.value = [0.7, 0.4, 0.1, 0][Math.floor(t) % 4];
      form.own.uMarks.value[0].set(0.33, 0.3, Math.floor(t) % 4 > 1 ? (t % 1) * 4 : -1, 1);
      swing.rotation.x = 0.16;
      land.set(lands[n]);
      land.own.uBands.value.set(now.bands.slice(0, 64));
      land.own.uLean.value.set(0, -4);
      land.strings.own.uPluck.value.set([0.8, 0.5, 0.2, 0.6, 0.3, 0.1]);
      light.uRings.value[0].set(0, 0, 0.8, 1); light.uRings.value[1].set(0, 0, 2.2, 1);
      const [eye, aim] = {side: [V(12, 6, 88), V(0, 4, 0)], high: [V(60, 60, 90), V(0, -14, 0)], strings: [V(-14, 36, 14), V(12, 26, -4)], far: [V(-90, -8, 190), V(0, 6, 0)], near: [V(4, 10, 24), V(1, 9, 0)], low: [V(9, -12, 22), V(0, 6, 0)]}[study || "side"];
      camera.position.copy(eye);
      camera.lookAt(aim);
      stage.render(t, 0);
    },
    facts: () => ({}),
    check: (t) => ({t, lens: 1, head: 1, paw: 0}),
  };
}
