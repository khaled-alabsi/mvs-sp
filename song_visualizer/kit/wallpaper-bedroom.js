// The first room: four papered walls that breathe, the window with its curtains on the left, the mirror and clock on the right, the bed against
// the far wall, rug, chairs, lamp, chandelier, and a ceiling that comes down. Its far wall stands at z = 0, its near wall at z = ROOM.deep.
import * as THREE from "three";
import {buildPrint, buildWall, swellAt, TAU} from "./wallpaper-paper.js";
import {buildBeam, buildDust, buildFlames} from "./wallpaper-light.js";
import {buildFallen, buildFlock} from "./wallpaper-flock.js";
import {sconce} from "./wallpaper-rooms.js";
import {buildBed, buildChair,buildChandelier, buildClock, buildCurtain, buildFloor, buildLampTable, buildMirror, buildMoth, buildPainting, buildSpider, buildToy, mesh} from "./wallpaper-things.js";
import {buildRandom, clamp, mix, smooth} from "./song.js";

export const ROOM = {wide: 9, high: 5.2, deep: 9.4};
const WINDOW = {z: 3.4, half: 0.95, sill: 1.45, spring: 3.35};
const DOORWAY = {x: -2.4, half: 0.95, spring: 2.7};

// The night outside the window, a moon in it, and the curved leads of the glass
function buildNight(matter) {
  const group = new THREE.Group();
  const sky = new THREE.ShaderMaterial({
    uniforms: {power: {value: 1}, dawn: {value: 0}},
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float power, dawn; varying vec2 vUv;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 colour = mix(vec3(0.19, 0.3, 0.55), vec3(0.03, 0.06, 0.18), smoothstep(0.0, 0.9, vUv.y));
        colour = mix(colour, mix(vec3(0.75, 0.66, 0.6), vec3(0.36, 0.44, 0.58), vUv.y), dawn);
        float moon = length((vUv - vec2(0.62, 0.72)) * vec2(1.9, 2.9));
        colour += vec3(0.95, 0.97, 1.0) * (smoothstep(0.17, 0.155, moon) * (0.85 + 0.25 * grain(vUv * 40.0)) + 0.3 * exp(-moon * 4.0)) * (1.0 - dawn);
        float cloud = smoothstep(0.45, 0.85, grain(vUv * vec2(4.0, 9.0)) * 0.7 + grain(vUv * vec2(11.0, 23.0)) * 0.3);
        colour = mix(colour, vec3(0.12, 0.17, 0.32) + 0.3 * dawn, cloud * 0.55);
        float tree = smoothstep(0.02, -0.02, vUv.y - 0.14 - 0.12 * grain(vec2(vUv.x * 9.0, 2.0)) - 0.05 * grain(vec2(vUv.x * 41.0, 7.0)));
        colour = mix(colour, vec3(0.012, 0.022, 0.035), tree);
        gl_FragColor = vec4(colour * power, 1.0);
      }`});
  group.add(mesh(new THREE.PlaneGeometry(3.4, 4.4), sky, 0, 2.9, -0.45, {cast: false, receive: false}));
  const {half, sill, spring} = WINDOW;
  const arch = [[-half, sill, 0], [-half, (sill + spring) / 2, 0], [-half, spring, 0], ...Array.from({length: 11}, (_, k) => {
    const turn = Math.PI * (1 - (k + 1) / 12);
    return [Math.cos(turn) * half, spring + Math.sin(turn) * half, 0];
  }), [half, spring, 0], [half, (sill + spring) / 2, 0], [half, sill, 0]];
  const curve = (points, radius) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.2), 96, radius, 8);
  group.add(mesh(curve(arch, 0.09), matter.wood, 0, 0, 0.02), mesh(curve(arch.map(([x, y]) => [x * 0.91, y + 0.02, 0]), 0.025), matter.gilt, 0, 0, 0.07));
  group.add(mesh(new THREE.BoxGeometry(half * 2 + 0.3, 0.12, 0.34), matter.wood, 0, sill - 0.04, 0.02));
  // leads that rise like reeds and bend apart at the head
  for (const k of [-2, -1, 0, 1, 2]) {
    group.add(mesh(curve([[k * 0.34, sill, 0], [k * 0.3, (sill + spring) / 2, 0], [k * 0.34, spring, 0], [k * 0.46 + 0.08 * Math.sign(k), spring + Math.sqrt(Math.max(0, half * half - (k * 0.46) ** 2)) - 0.04, 0]], 0.014), matter.iron, 0, 0, -0.04));
  }
  for (const y of [2.25, 3.05]) group.add(mesh(curve([[-half, y - 0.12, 0], [-half / 2, y + 0.07, 0], [0, y - 0.05, 0], [half / 2, y + 0.07, 0], [half, y - 0.12, 0]], 0.012), matter.iron, 0, 0, -0.04));
  group.sky = sky;
  return group;
}

// The ceiling: old painted plaster, rings of gilt round the chandelier, dark beams set unevenly
export function buildCeiling(matter, paper, wide, deep, roseZ) {
  const group = new THREE.Group();
  const map = paper.bare.clone();
  map.repeat.set(1, 1);
  const geometry = new THREE.PlaneGeometry(wide, deep, 4, 4).rotateX(Math.PI / 2).translate(0, 0, deep / 2);
  const uv = geometry.attributes.uv;
  for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getX(k) * wide / 3.4, uv.getY(k) * deep / 4.8);
  group.add(mesh(geometry, new THREE.MeshStandardMaterial({map, color: 0xc8b8a4, roughness: 0.85}), 0, 0, 0, {cast: false}));
  for (const [radius, thick] of [[0.55, 0.03], [0.95, 0.018], [1.55, 0.05], [1.7, 0.015]]) group.add(mesh(new THREE.TorusGeometry(radius, thick, 8, 96).rotateX(Math.PI / 2), matter.gilt, 0, -0.02, roseZ, {cast: false}));
  for (let k = 0; k < 28; k += 1) {
    const turn = k / 28 * TAU;
    const petal = mesh(new THREE.SphereGeometry(1, 12, 8).scale(0.07, 0.035, k % 2 ? 0.3 : 0.21), matter.gilt, Math.sin(turn) * 1.22, -0.015, roseZ + Math.cos(turn) * 1.22, {cast: false});
    petal.rotation.y = turn;
    group.add(petal);
  }
  for (const z of [0.55, 2.0, 6.65, 8.2]) group.add(mesh(new THREE.BoxGeometry(wide, 0.2, 0.24), matter.wood, 0, -0.1, z), mesh(new THREE.BoxGeometry(wide, 0.035, 0.05), matter.gilt, 0, -0.21, z + 0.13, {cast: false}));
  return group;
}

export function buildBedroom(matter, house, maps, size) {
  const group = new THREE.Group();
  const {paper, border, mark, pieces} = maps;
  const {wide, high, deep} = ROOM;

  // 1. The four walls, each with its own print
  const make = (width, options, seed) => {
    const wall = buildWall(house, {wide: width, high, paper, border, wood: maps.woodPaint, ...options});
    wall.print = buildPrint(house, wall, pieces, {wide: width, high, hole: options.hole, seed});
    group.add(wall);
    return wall;
  };
  const back = make(wide, {pipes: 1, mark, markAt: 2.15}, 11);
  const left = make(deep, {pipes: 0.6, hole: {x: deep / 2 - WINDOW.z, half: WINDOW.half, spring: WINDOW.spring, bottom: WINDOW.sill}}, 12);
  left.rotation.y = Math.PI / 2;
  left.position.set(-wide / 2, 0, deep / 2);
  const right = make(deep, {pipes: 0.6}, 13);
  right.rotation.y = -Math.PI / 2;
  right.position.set(wide / 2, 0, deep / 2);
  const front = make(wide, {hole: {x: -DOORWAY.x, half: DOORWAY.half, spring: DOORWAY.spring}}, 14);
  front.rotation.y = Math.PI;
  front.position.set(0, 0, deep);
  const wallList = [back, left, right, front];

  // 2. Window, curtains, the moon's beam
  const night = buildNight(matter);
  night.rotation.y = Math.PI / 2;
  night.position.set(-wide / 2, 0, WINDOW.z);
  group.add(night);
  const curtains = [-1, 1].map((side) => {
    const curtain = buildCurtain(matter, 0.95, 4.25);
    curtain.rotation.y = Math.PI / 2;
    curtain.position.set(-wide / 2 + 0.3, 4.42, WINDOW.z - side * 1.1);
    curtain.side = side;
    group.add(curtain);
    return curtain;
  });
  // the arch in the near wall, hung with two curtains
  const arch = [-1, 1].map((side) => {
    const curtain = buildCurtain(matter, 0.72, 3.55);
    curtain.rotation.y = Math.PI;
    curtain.position.set(DOORWAY.x + side * 0.8, 3.62, deep - 0.24);
    curtain.side = -side;
    group.add(curtain);
    return curtain;
  });
  const dark = mesh(new THREE.PlaneGeometry(2.4, 4), new THREE.MeshBasicMaterial({color: 0x120a18}), DOORWAY.x, 2, deep + 0.35, {cast: false});
  dark.rotation.y = Math.PI;
  group.add(dark);
  const beam = buildBeam();
  beam.position.set(-wide / 2 + 0.1, 0, WINDOW.z);
  group.add(beam);
  const dust = buildDust(420, 3, {wide: 7, high: 4.4, deep: 8});
  group.add(dust);

  // 3. Floor, rug, ceiling
  const floor = buildFloor(matter, wide, deep);
  group.add(floor);
  const rugGeometry = new THREE.PlaneGeometry(4.3, 5.2, 48, 72).rotateX(-Math.PI / 2);
  const rugRest = rugGeometry.attributes.position.array.slice();
  const rug = mesh(rugGeometry, new THREE.MeshStandardMaterial({map: maps.rug.map, normalMap: maps.rug.normalMap, roughness: 0.96, metalness: 0}), -0.3, 0.014, 5.35, {cast: false});
  rug.frustumCulled = false;
  group.add(rug);
  const ceiling = buildCeiling(matter, paper, wide, deep, 4.3);
  group.add(ceiling);

  // 4. Furniture. Each keeps the place it stands in, so the great breath can drag it and let it back
  const movers = [];
  const place = (thing, x, y, z, turn = 0) => {
    thing.position.set(x, y, z);
    thing.rotation.y = turn;
    thing.home = {x, y, z, turn};
    group.add(thing);
    movers.push(thing);
    return thing;
  };
  const bed = place(buildBed(matter), -0.35, 0, 0.55);
  const table = place(buildLampTable(matter), 2.05, 0, 1.25);
  const chairs = [place(buildChair(matter), 3.2, 0, 4.0, -1.15), place(buildChair(matter), -3.15, 0, 5.9, 1.9)];
  const chandelier = buildChandelier(matter);
  chandelier.position.set(0, high - 1.45, 4.3);
  group.add(chandelier);
  const clock = buildClock(matter);
  const mirror = buildMirror(matter, size);
  const painting = buildPainting(matter);
  const smallPainting = buildPainting(matter, 0.8, 1.0);
  group.add(clock, mirror, painting, smallPainting);

  // the vine that grows on over the painting's frame: a stem round it and leaves that open along it
  const vineCurve = new THREE.CatmullRomCurve3([[-1.55, -0.95], [-1.05, -0.55], [-0.95, 0.15], [-0.72, 0.72], [-0.1, 0.66], [0.42, 0.78], [0.92, 0.55], [0.82, 0.05], [1.02, -0.3], [0.8, -0.62], [0.36, -0.52]]
    .map(([x, y], k) => new THREE.Vector3(x, y, 0.17 + (k % 2) * 0.04)));
  const vine = new THREE.Group();
  const stemGeometry = new THREE.TubeGeometry(vineCurve, 160, 0.022, 7);
  vine.add(mesh(stemGeometry, matter.gilt));
  const leafMaterial = new THREE.MeshStandardMaterial({map: pieces.leaf.map, normalMap: pieces.leaf.normalMap, roughnessMap: pieces.leaf.finishMap,
    metalnessMap: pieces.leaf.finishMap, metalness: 1, alphaTest: 0.5, side: THREE.DoubleSide});
  const leaves = Array.from({length: 22}, (_, k) => {
    const share = (k + 0.6) / 23;
    const at = vineCurve.getPointAt(share), way = vineCurve.getTangentAt(share);
    const leaf = mesh(new THREE.PlaneGeometry(0.19, 0.34, 4, 6).translate(0, 0.15, 0), leafMaterial, at.x, at.y, at.z + 0.01);
    leaf.rotation.set(0.25, (k % 3 - 1) * 0.3, Math.atan2(way.y, way.x) - Math.PI / 2 + (k % 2 ? 0.95 : -0.95));
    leaf.share = share;
    vine.add(leaf);
    return leaf;
  });
  painting.add(vine);

  // 5. Guests: one at a view
  const moth = buildMoth();
  const toy = buildToy(matter);
  toy.scale.setScalar(1.35);
  const spider = buildSpider();
  const candle = new THREE.Group();
  candle.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.34, 14), matter.wax, 0, 0.17, 0), mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.03, 24), matter.brass, 0, 0.012, 0));
  const candleFlame = buildFlames([[0, 0.35, 0]], 0.17);
  candle.add(candleFlame);
  const smoke = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.36, 0], [0.03, 0.5, 0.01], [-0.04, 0.66, 0], [0.05, 0.86, -0.02], [-0.02, 1.05, 0]].map((p) => new THREE.Vector3(...p))), 40, 0.006, 5),
    new THREE.MeshBasicMaterial({color: 0x8fa0c8, transparent: true, depthWrite: false}), 0, 0, 0, {cast: false});
  candle.add(smoke);
  candle.position.set(1.78, 1.07, 1.45);
  group.add(moth, toy, spider, candle);

  // a thing hung on a wall moves out and back with it
  const hang = (thing, wall, x, y, breath, out = 0.02) => {
    const z = swellAt(wall, breath, x, y) + out;
    thing.position.set(x, y, z).applyEuler(wall.rotation).add(wall.position);
    thing.rotation.set(0, wall.rotation.y, 0);
  };

  // the one leaf that hangs the wrong way in the morning: the printed one nearest a bare piece of the far wall
  const wrong = back.print.list.filter((one) => one.name === "leaf").sort((one, two) => Math.hypot(one.x - 1.4, one.y - 3.15) - Math.hypot(two.x - 1.4, two.y - 3.15))[0];
  group.wrong = wrong;
  // it has come off the paper and hangs by its stalk, its gold back to the room
  const turned = leafMaterial.clone();
  turned.color.set(0xffd488);
  turned.emissive.set(0x2a1c08);
  // (its stalk is at the foot of the painted leaf: turned half round, the stalk is the point it hangs by)
  const cupped = new THREE.PlaneGeometry(0.3, 0.54, 6, 10).translate(0, 0.25, 0);
  const bendAt = cupped.attributes.position;
  for (let k = 0; k < bendAt.count; k += 1) bendAt.setZ(k, bendAt.getX(k) ** 2 * 2.4 + Math.abs(bendAt.getX(k)) * 0.16 + bendAt.getY(k) ** 2 * 0.22);
  cupped.computeVertexNormals();
  const wrongLeaf = mesh(cupped, turned);
  const stalk = mesh(new THREE.SphereGeometry(0.016, 10, 8), matter.gilt);
  group.add(wrongLeaf, stalk);

  // the near wall: two lamps of two candles and a picture beside its arch
  const sconces = [sconce(matter), sconce(matter)];
  const nearPainting = buildPainting(matter, 1.0, 0.8);
  group.add(...sconces, nearPainting);
  // what the night does: birds that leave the paper for a while, and leaves that fall and stay
  const flock = buildFlock(back, pieces);
  const fallen = buildFallen(pieces.leaf);
  group.add(flock, fallen);

  group.walls = wallList;
  group.back = back;
  group.movers = movers;
  group.things = {bed, table, chairs, chandelier, clock, mirror, painting, night, curtains, floor, rug, ceiling, beam};

  // `breath` -0.3..1; `pull`: how far the far wall has drawn everything towards it (0 none); `guest`: which one is out
  group.set = (t, {breath, bands, beat, guest = "", clockTime = t, vine: grown = 0, floorLift = 0, lift = 0, look = 0, deepOut = 3.2, keep = null, stir = null, hangWrong = false,
    lean = 0, pull = 0, dawn = 0, boards = 0, eye}) => {
    const changed = t >= 113.4 && t < 168;                        // what the long night has done, until the grey morning
    flock.set(t, breath, beat, eye);
    fallen.visible = changed;
    for (const picture of [painting, smallPainting, nearPainting]) picture.moon(!changed);
    sconces.forEach((one, number) => {
      hang(one, front, number ? -3.25 : -0.35, 2.75, breath, 0.05);
      one.flames.set(t + number * 3, lean * 0.4, 0.2);
      one.flames.visible = dawn < 0.5;
    });
    hang(nearPainting, front, -1.78, 2.85, breath, 0.03);
    // an eye that stands by the near wall would have these right before it
    for (const one of [...sconces, nearPainting]) one.visible = eye.z < deep - 2.2;
    for (const wall of wallList) wall.print.set(t, {lift: wall === front ? lift * 0.4 : lift, look, deep: deepOut, keep: wall === back ? keep : null, stir: wall === back ? stir : null,
      });
    wrongLeaf.visible = stalk.visible = hangWrong;
    const wrongZ = swellAt(back, breath, wrong.x, wrong.y) + 0.05;
    wrongLeaf.position.set(wrong.x, wrong.y + 0.2, wrongZ);
    wrongLeaf.rotation.set(0.16, Math.sin(t * 0.9) * 0.22, Math.PI + Math.sin(t * 1.4) * 0.07);
    stalk.position.set(wrong.x, wrong.y + 0.21, wrongZ);
    ceiling.position.y = high - Math.max(0, breath) * 0.2 - pull * 0.5;
    chandelier.position.set(0, high - 1.45 - Math.max(0, breath) * 0.2, 4.3);
    chandelier.rotation.set(Math.sin(t * 1.3) * 0.02 + pull * 0.55, 0, Math.sin(t * 0.9) * 0.025);
    chandelier.set(t, bands, 0, lean * 0.7, 1 - dawn);                   // in the morning its candles are out
    floor.set(boards, floorLift);
    const position = rugGeometry.attributes.position;
    for (let k = 0; k < position.count; k += 1) {
      const z = rugRest[k * 3 + 2] + 5.35;
      position.setY(k, Math.pow(Math.max(0, Math.sin(boards - z * 1.05)), 3) * floorLift * 0.8 + Math.sin(rugRest[k * 3] * 7 + z * 5) * 0.004);
    }
    position.needsUpdate = true;
    rugGeometry.computeVertexNormals();
    for (const curtain of curtains) curtain.set(t, breath * 0.7 - 0.12 + pull * 0.6, {gather: 0.35, side: curtain.side});
    for (const curtain of arch) curtain.set(t, breath * 0.3, {gather: 0.55, side: curtain.side});
    table.flame.set(t, lean, lean * 0.5);
    table.flame.visible = dawn < 0.5;
    // the pictures on the far wall rest on its stripes when they stand out
    hang(painting, back, 2.75, 2.95, breath, 0.03 + house.uPipe.value);
    hang(smallPainting, back, -3.65, 2.75, breath, 0.03 + house.uPipe.value);
    hang(clock, right, -2.7, 3.45, breath);
    hang(mirror, right, 0.2, 2.75, breath);
    clock.set(clockTime);
    stemGeometry.setDrawRange(0, Math.floor(160 * clamp(grown)) * 7 * 6);
    vine.visible = grown > 0;
    for (const leaf of leaves) {
      const open = smooth(0, 0.09, grown - leaf.share);
      leaf.visible = open > 0;
      leaf.scale.setScalar(open);
    }
    night.sky.uniforms.dawn.value = dawn;
    beam.power(1 + beat * 0.25 - dawn * 0.4);
    dust.set(t, 1);
    // guests
    moth.visible = guest === "moth";
    if (moth.visible) {
      moth.position.set(2.05 + Math.sin(t * 2.3) * 0.42, 2.05 + Math.sin(t * 3.7) * 0.18, 1.45 + Math.cos(t * 2.3) * 0.34);
      moth.rotation.set(-0.5, Math.atan2(Math.cos(t * 2.3) * 0.97, -Math.sin(t * 2.3) * 0.78), 0);
      moth.set(t);
    }
    toy.visible = guest === "toy";
    toy.position.set(1.86, 0, 1.5);
    toy.base = 1.07;
    toy.rotation.y = -0.5 + Math.sin(t * 0.7) * 0.3;
    toy.set(t);
    spider.visible = guest === "spider";
    if (spider.visible) {
      spider.position.set(0.86, chandelier.position.y - 0.15, 4.75);
      spider.set(t, 0.55 + Math.sin(t * 0.45) * 0.3);
    }
    candle.visible = guest === "candle";
    // it goes out, smokes, and lights again
    const round = (t % 6.2) / 6.2;
    const burns = round < 0.45 ? 1 : round < 0.7 ? 0 : smooth(0.7, 0.76, round);
    candleFlame.set(t, lean, 0, () => burns);
    candleFlame.visible = burns > 0.02;
    smoke.material.opacity = round > 0.45 && round < 0.7 ? 0.6 * (1 - (round - 0.45) / 0.25) : 0;
    group.burns = burns;
  };
  return group;
}
