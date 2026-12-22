// A flight through a tunnel whose walls are equalizer bars that point inward. The tunnel's shape changes at each part of the song.
import * as THREE from "three";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildBars, buildLight, buildSparks, buildStage} from "../kit/stage.js";

const RINGS = 34;
const BARS = 56;
const RING_GAP = 7;
const RADIUS = 15;
const SPEED = 40;
const MORPH_S = 0.7;
const GATES = 9;

// How far the wall stands from the middle, for a turn 0 to 1 round the tunnel
const cornered = (corners) => (turn) => Math.cos(Math.PI / corners) / Math.cos(((turn * corners) % 1) * ((2 * Math.PI) / corners) - Math.PI / corners);
const SHAPE_LIST = [() => 1, (turn) => cornered(3)(turn) * 1.45, (turn) => 0.95 + 0.26 * Math.cos(turn * Math.PI * 10), (turn) => cornered(4)(turn) * 1.2,
                    (turn) => 0.98 + 0.2 * Math.cos(turn * Math.PI * 6), (turn) => cornered(6)(turn) * 1.1];
const PAINT_LIST = [[0x0a3dff, 0x19d3ff, 0xeafcff], [0x6a00ff, 0xff2bd6, 0xffd0f4], [0x007a4d, 0x2bff9a, 0xf0ffd8], [0xff1a1a, 0xff8a1a, 0xfff2b0]];

export function buildTunnel({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 78, glow: 0.28, glowRadius: 0.45, glowFrom: 0.72});
  const {scene, camera} = stage;
  const paintList = PAINT_LIST.map((paint) => paint.map((colour) => new THREE.Color(colour)));
  const bars = buildBars(RINGS * BARS, {lowColour: 0xffffff, midColour: 0xffffff, highColour: 0xffffff, step: 0.72, fullHeight: 9.5, fogNear: 15, fogFar: 165, fogColour: 0x02020a});
  const world = new THREE.Group();
  world.add(bars);
  scene.add(world);
  const bendX = (far) => Math.sin(far * 0.011) * 26 + Math.sin(far * 0.027 + 2) * 7;
  const bendY = (far) => Math.cos(far * 0.013 + 1) * 17;
  const away = (t) => song.read(song.travelled, t) * SPEED;
  const startShape = Math.floor(random() * SHAPE_LIST.length);
  const startPaint = Math.floor(random() * PAINT_LIST.length);

  // The light at the end, and the gates that come at each kick
  const goal = new THREE.Mesh(new THREE.CircleGeometry(9, 48), buildLight(0xffffff, 0.8));
  world.add(goal);
  const gateHitList = song.pickHits(song.kicks, 0.4, 0.35);
  const gateShape = new THREE.TorusGeometry(RADIUS * 0.8, 0.22, 8, 72);
  const gateList = Array.from({length: GATES}, () => {
    const gate = new THREE.Mesh(gateShape, buildLight(0xffffff));
    world.add(gate);
    return gate;
  });
  const at = (t, ahead, turn, share) => {
    const far = away(t) + ahead;
    return {x: bendX(far) + Math.sin(turn) * RADIUS * share, y: bendY(far) + Math.cos(turn) * RADIUS * share, z: -far};
  };
  const sparks = buildSparks([
    ...song.pickHits(song.snares, 0.22, 0.3).flatMap((hit) => {
      const turn = random() * Math.PI * 2;
      return [0, 1, 2].map((part) => ({t: hit.t, ...at(hit.t, 48, turn + (part * Math.PI * 2) / 3, 0.62), colour: [0xff5db8, 0x5dd7ff, 0xffe45d][part], count: 110, speed: 24, life: 1.1, size: 1.2}));
    }),
    ...song.drops.flatMap((drop) => Array.from({length: 10}, (_, number) => ({t: drop + number * 0.12, ...at(drop + number * 0.12, 70, number * 2.4, 0.4), colour: 0xffc04d, count: 420, speed: 60, life: 1.6, size: 1.8})))],
  random, {drag: 2.6});
  world.add(sparks);
  const colourNow = [0, 1, 2].map(() => new THREE.Color());

  return {draw(t, now) {
    const way = away(t);
    world.position.z = way;
    const morph = smooth(0, MORPH_S, t - (song.parts[now.partIndex]?.t ?? 0));
    const shapeOf = (step) => SHAPE_LIST[(startShape + step + SHAPE_LIST.length) % SHAPE_LIST.length];
    const paintOf = (step) => paintList[(startPaint + step + paintList.length) % paintList.length];
    const [shapeNow, shapeLast] = [shapeOf(now.partIndex), shapeOf(Math.max(0, now.partIndex - 1))];
    colourNow.forEach((colour, place) => colour.lerpColors(paintOf(Math.max(0, now.partIndex - 1))[place], paintOf(now.partIndex)[place], morph));
    bars.material.uniforms.low.value.copy(colourNow[0]);
    bars.material.uniforms.mid.value.copy(colourNow[1]);
    bars.material.uniforms.high.value.copy(colourNow[2]);
    bars.material.uniforms.boost.value = 0.62 + now.kick * 0.3;

    // 1. The rings: a ring farther away shows the sound of a moment ago, so each hit runs down the tunnel
    const first = Math.ceil((way - 6) / RING_GAP);
    for (let ring = 0; ring < RINGS; ring += 1) {
      const number = first + ring;
      const far = number * RING_GAP;
      const then = Math.max(0, t - Math.max(0, far - way) / 420);
      const spin = Math.sin(number * 0.11 + t * 0.3) * 0.55;
      const deep = number % 4 ? 1.3 : 2.6;
      for (let bar = 0; bar < BARS; bar += 1) {
        const share = bar / BARS;
        const wall = RADIUS * mix(shapeLast(share), shapeNow(share), morph);
        const turn = share * Math.PI * 2 + spin;
        const sound = song.bandAt(then, 0.02 + Math.abs(((share * 4) % 2) - 1) * 0.9);
        const high = 0.6 + sound ** 1.4 * 9.5;
        bars.set(ring * BARS + bar, bendX(far) + Math.sin(turn) * wall, bendY(far) + Math.cos(turn) * wall, -far, 1.25, high, deep,
                 {turnZ: Math.PI - turn, shine: 0.65 + sound * 0.8});
      }
    }
    bars.finish();

    // 2. The gates: the camera flies through each exactly on its kick
    const nextList = gateHitList.filter((hit) => hit.t > t - 0.05 && hit.t < t + 4).slice(0, GATES);
    gateList.forEach((gate, place) => {
      const hit = nextList[place];
      gate.visible = Boolean(hit);
      if (!hit) return;
      const far = away(hit.t);
      gate.position.set(bendX(far), bendY(far), -far);
      gate.rotation.z = t * 0.8;
      gate.material.color.copy(colourNow[1]);
      gate.material.opacity = 0.25 + 0.75 * clamp(1 - (hit.t - t) / 1.4);
    });
    goal.position.set(bendX(way + 232), bendY(way + 232), -(way + 232));
    goal.scale.setScalar(0.4 + now.bass * 0.5 + now.drop * 1.2);
    goal.material.color.copy(colourNow[2]);
    sparks.show(t);

    // 3. The camera flies along the bend and rolls
    camera.position.set(bendX(way) + Math.sin(t * 0.7) * 2.4, bendY(way) + Math.cos(t * 0.9) * 2, 0);
    camera.lookAt(bendX(way + 46), bendY(way + 46), -46);
    camera.rotation.z += Math.sin(t * 0.26) * 0.7;
    camera.fov = 74 + now.intensity * 10 + now.drop * 26 + now.kick * 2;
    camera.updateProjectionMatrix();
    stage.render(t, now.kick * 0.35 + now.drop * 1.3);
  }};
}
