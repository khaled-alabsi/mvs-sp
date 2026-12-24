// "Kopf durch die Wand": a mountain ram goes through every wall there is, and behind each one lies another land.
import * as THREE from "three";
import {BONE, buildRams} from "../kit/ram-body.js";
import {buildGround, buildSky, buildThings} from "../kit/ram-land.js";
import {buildLight, buildShadows, setLands} from "../kit/ram-light.js";
import {SIZE, buildBones, buildPose, buildWay, poseOnWay, solve} from "../kit/ram-moves.js";
import {WALLS, buildWall} from "../kit/ram-walls.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildStage} from "../kit/stage.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function buildRam({renderer, song, random, study = ""}) {
  const stage = buildStage(renderer, {fov: 40, glow: 0.26, glowRadius: 0.6, glowFrom: 0.95, tallWider: 1.35, contrast: 0.25}), {scene, camera, isTall} = stage, light = buildLight(), shadow = buildShadows(renderer, light);
  camera.far = 1500; camera.near = 0.08;
  const own = {uBands: {value: new Float32Array(64)}, uDance: {value: 0}, uMiddle: {value: V()}, uBounce: {value: 0}, uKick: {value: 0}, uEven: {value: 0}};
  const rams = buildRams(light, 1), ground = buildGround(light, own), sky = buildSky(light), things = buildThings(light, own, random), wall = buildWall(light, own, random), pose = buildPose(), bones = buildBones();
  rams.show(1);
  scene.add(sky, ground, ...Object.values(things.groups), wall, rams);
  const step = 60 / song.tempo;

  // a study: the ram alone, or one blow
  const hit = 4.0, way = buildWay({from: 0, to: 10, beat: step, z: -1.72, zeroAt: hit, speedAt: (t) => (t < 1.8 ? 0 : t < hit ? 7.6 * smooth(1.8, 3.4, t) : 7.6 * (0.25 + 0.75 * Math.exp(-(t - hit) * 1.4)))});
  return {
    draw(t, now) {
      const [kind, land = "meadow", behind = "desert", view = "side"] = (study || "stone,meadow,desert,side").split(",");
      const far = kind === "alone" ? land : behind; setLands(light, land, far); things.show(land, far); light.uTime.value = t; own.uBands.value.set(now.bands.slice(0, 64)); own.uKick.value = now.kick; own.uEven.value = t / step;
      const isAlone = kind === "alone", low = isAlone ? 0 : smooth(2.4, 3.4, t) * (1 - smooth(hit + 0.4, hit + 1.1, t));
      poseOnWay(pose, way, isAlone ? 0.5 : t, {low}); if (isAlone) { pose.at.z = 0; pose.feet.forEach((foot) => { foot.spot.z -= way.placeAt(0.5); }); }
      solve(pose, bones); rams.set(0, bones, {drag: V(0, 0, -0.16 * (isAlone ? 0 : way.speedAt(t))), dust: isAlone ? 0.1 : smooth(hit, hit + 0.2, t) * 0.8});
      wall.visible = !isAlone; light.uParted.value = isAlone ? 0 : 1; light.uWallTop.value = 3.2;
      if (!isAlone) { wall.lay(kind, 1, {isNamed: kind === "stone"}); wall.uniforms.uSince.value = t - hit; wall.uniforms.uCrack.value = smooth(hit - 1.7, hit - 0.1, t); wall.uniforms.uPush.value = 0.22 * (1 - smooth(hit - 0.4, hit, t)); }
      const views = {side: [V(5.6, 1.9, -5.2), V(0, 1.2, -0.6), 44], front: [V(1.6, 1.5, 3.6), V(0, 1.0, 0.3), 36], three: [V(3.0, 1.5, 2.2), V(0, 0.95, 0.1), 38], flank: [V(4.2, 1.2, 0.1), V(0, 0.95, 0.1), 34], head: [V(1.35, 1.55, 1.75), V(0, 1.35, 0.8), 32], beyond: [V(2.6, 1.0, 6.4), V(0, 1.2, 0), 50], back: [V(0.9, 2.1, -6.8), V(0, 1.3, 0), 46]};
      const [eye, aim, fov] = views[isAlone ? behind : view]; camera.position.copy(eye); camera.fov = fov; camera.lookAt(aim); camera.updateMatrixWorld();
      shadow(scene, V(0, 1, 0), 13); stage.render(t, 0);
    },
    facts: () => ({kinds: Object.keys(WALLS), size: SIZE, bones: BONE, isTall, mix: mix(0, 1, clamp(1))}),
    check: (t) => ({t, lens: 9, head: 1, paw: 0}),
  };
}
