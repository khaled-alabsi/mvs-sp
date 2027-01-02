// A bed of flowers that look like photos, close round a dancer: low blossoms before her, high ones at both sides and behind her. Each is a picture of one plant, cut out by
// media-vibe-studio's cut_out_bed_plants.sh, that always turns to the camera, leans in the wind and grows out of the ground on its own beat.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

const hash = (number) => { const value = Math.sin(number * 91.345 + 0.137) * 47453.5453; return value - Math.floor(value); };
const ROWS = 14;                       // bends of one plant in the wind, from its foot to its tip
const SUNK = 0.03;                     // the share of a plant's height that goes into the ground, where it ends in uneven tufts
const BODY = [1.9, 3.2];               // how far from her middle a plant's near edge is seen, when it is gone and when it is whole: it never stands before her body
const SHINS = [1.5, 0.8];              // a plant before her may stand there when its top is seen no higher on her than this
const LIVING_ROOM = 3.4;               // no plant of the bed stands nearer to a living one
const NEAREST = [4.5, 7.5];           // so near to the camera a plant is gone, and so far it is whole

// `bedDict` is what pack_flower_bed.py wrote: {id: {size, stem}}
export async function loadBed(effect, bedDict) {
  const entryList = await Promise.all(Object.entries(bedDict).map(async ([id, plant]) => {
    const picture = await new THREE.TextureLoader().loadAsync(new URL(`../assets/${effect}-${id}.webp`, import.meta.url).href);
    picture.colorSpace = THREE.SRGBColorSpace;
    picture.minFilter = THREE.LinearMipmapLinearFilter;
    picture.anisotropy = 8;
    return [id, {...plant, picture}];
  }));

  return Object.fromEntries(entryList);
}

// Where the plants of `bedDict` stand round the middle: three rings, each with its kinds in turn. A plant wider than high is a low one, for the inner ring. `livingList`: the scene's
// living plants, which keep their room. A tall picture is narrow, so there the rings are pressed together at the sides
export function layBed({bedDict, isTall, seed = 1, livingList = []}) {
  const nameList = Object.keys(bedDict), isLow = (id) => bedDict[id].size[0] > bedDict[id].size[1], lowList = nameList.filter(isLow), tallList = nameList.filter((id) => !isLow(id)), ringList = [
    {kinds: lowList, count: 11, far: [5.0, 6.6], high: [1.9, 2.9]},
    {kinds: tallList, count: 11, far: [6.4, 8.0], high: [5.0, 7.6]},
    {kinds: tallList, count: 13, far: [9.0, 11.5], high: [6.5, 9.5]},
  ], aside = isTall ? 0.74 : 1.0;
  return ringList.flatMap(({kinds, count, far, high}, ring) => Array.from({length: count}, (_, number) => {
    const own = seed * 1000 + ring * 100 + number, way = (number + 0.55 * (hash(own) - 0.5) + ring * 0.37) / count * Math.PI * 2, out = mix(...far, hash(own + 31));
    return {kind: kinds[(number * (kinds.length % 2 ? 2 : 1) + ring) % kinds.length], x: Math.sin(way) * out * aside, z: Math.cos(way) * out, high: mix(...high, hash(own + 47)), isTurned: hash(own + 59) > 0.5, seed: hash(own + 71), wait: hash(own + 83)};
  })).filter(({x, z}) => livingList.every((one) => Math.hypot(one.aside[isTall ? 1 : 0] - x, one.z - z) > LIVING_ROOM));
}

// Gives `grownAt` for second `t`. `timeList`: [[from, to]], when the bed stands. Each plant comes on a slow beat of its own, and all sink together afterwards. `countAt`: from buildSlowBeat
export function findBedGrowth(t, timeList, countAt) {
  const stands = timeList.find(([from, to]) => t >= from && t < to + 2);

  return (_, wait) => stands ? smooth(0, 4, countAt(t) - countAt(stands[0]) - wait * 4.5) * (1 - smooth(stands[1], stands[1] + 1.6, t + wait * 0.5)) : 0;
}

// How much of a plant may be seen from `eye`, 0 to 1, while she stands in `middle`: one between the eye and her body is gone. `middle` can also be another thing to keep in
// sight, such as letters far behind: `room` is how many times as wide as she it is, `above` how high over the ground it begins. `isBent`: her hands go
// down to the ground, so that no plant may stand before her shins either
export function findRoom({x, z, high, wide}, eye, {room = 1, above = 0, isBent = false, ...middle} = {x: 0, z: 0}) {
  const toX = eye.x - middle.x, toZ = eye.z - middle.z, far = Math.hypot(toX, toZ), before = ((x - middle.x) * toX + (z - middle.z) * toZ) / far, own = Math.hypot(eye.x - x, eye.z - z);
  const whole = smooth(...NEAREST, own);
  if (before <= 0.3 || whole === 0) return whole;
  const nearer = far / Math.max(0.5, far - before), aside = Math.abs((x - middle.x) * toZ - (z - middle.z) * toX) / far, edge = (aside - wide / 2) * nearer, top = eye.y + (high - eye.y) * nearer;

  return whole * smooth(0.48, 0.64, Math.max(smooth(...BODY, edge / room), isBent ? 0 : 1 - smooth(SHINS[1], SHINS[0], top - above)));
}

const VERTEX = `uniform float time, lean, seed, grown; varying vec2 vAt; varying float vHigh;
  void main() {
    vAt = uv; vHigh = position.y; vec3 p = position; float up = p.y * p.y;
    // a shut plant is narrow and low; it stands up first and spreads afterwards
    p.x *= mix(0.30, 1.0, smoothstep(0.25, 1.0, grown)); p.y *= mix(0.25, 1.0, smoothstep(0.0, 0.85, grown));
    p.x += lean * up * (0.030 * sin(time * 0.62 + seed * 40.0) + 0.016 * sin(time * 1.37 + seed * 90.0 + p.y * 2.0));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const FRAGMENT = `uniform sampler2D picture; uniform vec3 leftLight, rightLight, topLight, airColour; uniform float whole, body, glow, fade, isTurned, seed, airy; varying vec2 vAt; varying float vHigh;
  float chance(float spot) { return fract(sin(spot * 127.1 + seed * 311.7) * 43758.5453); }
  float tuft(float along) { float spot = floor(along), way = along - spot; return mix(chance(spot), chance(spot + 1.0), way * way * (3.0 - 2.0 * way)); }
  void main() {
    vec2 p = vec2(mix(vAt.x, 1.0 - vAt.x, isTurned), vAt.y); vec4 seen = texture2D(picture, p);
    vec3 lit = seen.rgb * body * (vec3(0.50) + 0.55 * mix(leftLight, rightLight, smoothstep(0.1, 0.9, vAt.x)) * 1.5 + 0.35 * topLight * vAt.y);
    // the petals, which have a colour, shine by themselves; moss and stalks do not
    float most = max(seen.r, max(seen.g, seen.b)), least = min(seen.r, min(seen.g, seen.b)), petal = smoothstep(0.25, 0.70, (most - least) / max(most, 0.02)) * smoothstep(0.10, 0.45, most) * (1.0 - smoothstep(0.02, 0.14, seen.g - max(seen.r, seen.b)));
    lit += seen.rgb * petal * glow;
    lit = mix(lit, airColour, airy);
    float ends = ${SUNK.toFixed(3)} * (0.45 + 0.50 * tuft(p.x * 19.0) + 0.30 * tuft(p.x * 67.0)), cover = seen.a * whole * exp(-fade * vHigh) * smoothstep(ends - 0.004, ends + 0.006, vAt.y);
    gl_FragColor = vec4(lit * cover, cover);
  }`;

// `bed`: from loadBed, `spotList`: from layBed, `time`: the world's uniform. `behind` and `before`: the drawing orders of the plants behind and before the dancer, who has 3.
// `mirror`: how strong their image in the ground is, `mirrorOrder` when it is drawn. `living`: from buildLivingPlants, whose heads stay free too.
// Returns {show(t, {eye, left, right, top, grownAt, ...}), hide(), count}. `grownAt(number, wait)` says how far each has grown, 0 to 1
export function buildFlowerBed(parent, bed, spotList, {time, middle = {x: 0, z: 0}, behind = 2.2, before = 3.6, mirror = 0.3, mirrorOrder = 1, living = null} = {}) {
  const shape = new THREE.PlaneGeometry(1, 1, 1, ROWS).translate(0, 0.5, 0);
  const plantList = spotList.map((spot) => {
    const {picture, size, stem} = bed[spot.kind], wide = spot.high * size[0] / size[1], foot = spot.isTurned ? 1 - stem : stem;
    const meshList = [1, -1].slice(0, mirror > 0 ? 2 : 1).map((flip) => {
      const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: {time, picture: {value: picture}, lean: {value: 1}, seed: {value: spot.seed}, grown: {value: 0}, leftLight: {value: new THREE.Color()}, rightLight: {value: new THREE.Color()}, topLight: {value: new THREE.Color()},
          airColour: {value: new THREE.Color()}, whole: {value: 1}, body: {value: 1}, glow: {value: 0}, fade: {value: flip < 0 ? 1.8 : 0}, isTurned: {value: spot.isTurned ? 1 : 0}, airy: {value: 0}}}));
      mesh.frustumCulled = false;
      parent.add(mesh);
      return mesh;
    });
    return {spot: {...spot, wide}, foot, meshList};
  });
  const hide = () => { for (const {meshList} of plantList) for (const mesh of meshList) mesh.visible = false; };

  return {
    count: plantList.length,
    hide,
    // `body`: how bright the plants are, `glow`: how much their petals shine by themselves, `air`: [colour, density] takes far plants into the air of the place.
    // `dancers`: where each dancer stands, when there is more than the one in the middle: no plant stands before any of them
    show(t, {eye, left, right, top, grownAt, body = 1, glow = 0.3, air = null, dancers = [middle]}) {
      const toX = eye.x - middle.x, toZ = eye.z - middle.z, far = Math.hypot(toX, toZ), freeList = [...dancers, ...living?.findHeads(t) ?? []];
      const seenList = plantList.map((plant, number) => {
        const {x, z} = plant.spot;
        // one that has little room fades at nearly its own size: a tiny one among large ones looks lost
        const room = Math.min(...freeList.map((place) => findRoom(plant.spot, eye, place)));
        return {...plant, room, grown: clamp(grownAt(number, plant.spot.wait)) * mix(0.7, 1, room), along: ((x - middle.x) * toX + (z - middle.z) * toZ) / far, own: Math.hypot(eye.x - x, eye.z - z)};
      }).toSorted((one, two) => two.own - one.own);
      seenList.forEach(({spot, foot, meshList, room, grown, along, own}, place) => meshList.forEach((mesh, image) => {
        const {uniforms} = mesh.material, flip = image ? -1 : 1, turn = Math.atan2(eye.x - spot.x, eye.z - spot.z), shift = (0.5 - foot) * spot.wide;
        mesh.visible = grown > 0.02 && room > 0.02;
        if (!mesh.visible) return;
        uniforms.grown.value = grown;
        uniforms.whole.value = smooth(0.02, 0.20, grown) * room * (image ? mirror : 1);
        uniforms.body.value = body;
        uniforms.glow.value = glow;
        uniforms.leftLight.value.setRGB(...left);
        uniforms.rightLight.value.setRGB(...right);
        uniforms.topLight.value.setRGB(...top);
        if (air) { uniforms.airColour.value.copy(air[0]); uniforms.airy.value = 1 - Math.exp(-own * air[1]); }
        mesh.renderOrder = image ? mirrorOrder : (along > 0 ? before : behind) + place * 0.01;
        mesh.position.set(spot.x + Math.cos(turn) * shift, -flip * SUNK * spot.high, spot.z - Math.sin(turn) * shift);
        mesh.scale.set(spot.wide, flip * spot.high, 1);
        mesh.rotation.y = turn;
      }));
    },
  };
}
