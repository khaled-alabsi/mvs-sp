// Plants that are alive: each one is filmed, cut out of its clip like a dancer and set on the ground of a 3D world, where it slowly turns its head and breathes.
import {buildDancer} from "./dancing-dancer.js";
import {clamp, mix, smooth} from "./song.js";

const REST = 0.18;          // the share of a way in which a plant rests at each end of its move, before it goes back
const FOOT = 0.04;          // the share of a clip's frame that goes into the ground
const SUNK = 0.15;          // so deep a plant's foot lies under the ground; right over the ground it ends in uneven tufts
const NEVER = 1e6;        // a second no song reaches; not Infinity, of which a share cannot be computed

// The second of the clip at the time `t`: to and fro between `from` and `to`, one way in `long` seconds, slow at both ends.
// With `opens` the clip plays once instead, from its beginning at the second `comes` on, in `opens` seconds, and its last picture stays: a bud that opens does not close again
export function findPlantSecond({from = 0.1, to = 4.8, long = 7, phase = 0, opens = 0, comes = 0}, t) {
  if (opens > 0) return mix(from, to, smooth(comes, comes + opens, t));
  const way = ((t / long + phase * 2) % 2 + 2) % 2, share = way < 1 ? way : 2 - way;
  return mix(from, to, smooth(REST, 1 - REST, share));
}

// A scene's list of living plants as spots for buildLivingPlants: `aside` of each is how far from the middle it stands, first in a wide picture, then in a tall one,
// and `groundAt(x, z)` gives the height of the ground there. The foot of a plant goes a little into the ground.
// `moved`: [{from, to, aside}] gives it another place for one shot in which it would stand behind the dancer; both seconds lie on a change of picture, or one sees it jump
// `water`: the height of a pool before the plants. No part of a clip goes below it, or its lowest strip would be seen again through the water before the bank
export function placeLivingPlants(plantList, {isTall, groundAt, water = -Infinity}) {
  const findPlace = ({high, foot = FOOT}, aside, z) => { const x = aside[isTall ? 1 : 0], y = groundAt(x, z) - SUNK; return {x, y, foot: Math.max(0, Math.min(foot, (y - water) / high))}; };
  return plantList.map(({aside, z, moved = [], ...plant}) => ({...plant, ...findPlace(plant, aside, z), z, isHeadKept: !isTall, moved: moved.map(({from, to, aside: other}) => ({from, to, ...findPlace(plant, other, z)}))}));
}

// The spot at the time `t`, with the place it takes for the shot that runs then
function findSpot({moved = [], ...spot}, t) {
  const other = moved.find(({from, to}) => t >= from && t < to);
  return other ? {...spot, x: other.x, y: other.y, foot: other.foot} : spot;
}

// The heads of the living plants that stand at the time `t`, as places for the `dancers` of a flower bed's show: no plant of the bed then stands before such a head.
// `room`: how many times as wide as a dancer a head is, `head`: the share of a plant's height at which its head begins
export function findHeadPlaces(spotList, t, {room = 1.3, head = 0.5} = {}) {
  return spotList.filter(({comes = -1, goes = NEVER}) => t > comes && t < goes).map((spot) => { const {x, y, z, high} = findSpot(spot, t); return {x, z, room, above: y + high * head}; });
}

// `dances`: from loadDances. `spotList`: [{clip, x, y, z, high, foot, from, to, long, phase, opens, isTurned, comes, goes, body, mirror}]: `mirror` is how strong its image in the water is, `clip` is the name of the filmed plant, `high` how
// high the whole frame of its clip stands in the world, `foot` the share of the frame below its ground. It grows out of the ground at the second `comes` and sinks back at `goes`.
// Returns {show(t, {eye, left, right, top, body}), hide(), findHeads(t)}. The furthest one is drawn first, since they all are soft at their edges.
// `findHeads` is for the flower bed, which keeps its plants from before these heads in a wide picture (`isHeadKept`); in a tall one there is too little room beside the dancer
export function buildLivingPlants(parent, dances, spotList, {order = 2} = {}) {
  for (const {clip} of spotList) if (!dances[clip]) globalThis.watchMissingClip?.(clip);         // left out while it is not filmed yet; check_dancer_places.mjs names it
  const plantList = spotList.filter(({clip}) => dances[clip]).map((spot) => ({spot, picture: buildDancer(parent, {order})}));

  return {
    count: plantList.length,
    hide() { for (const {picture} of plantList) picture.hide(); },
    findHeads: (t) => findHeadPlaces(spotList.filter(({isHeadKept}) => isHeadKept), t),
    show(t, {eye, left, right, top, body = 1, rim = 0.5}) {
      // for check_dancer_places.mjs, which names a plant that stands behind the dancer, also one that is not filmed yet
      if (globalThis.watchPlants) globalThis.watchPlants(eye, spotList.filter(({comes = -1, goes = NEVER}) => t > comes + 2 && t < goes - 1).map((spot) => { const {clip, x, z, high} = findSpot(spot, t); return {clip, x, z, high}; }));
      const byDistance = plantList.map(({spot, picture}) => ({spot: findSpot(spot, t), picture})).toSorted((one, two) => Math.hypot(two.spot.x - eye.x, two.spot.z - eye.z) - Math.hypot(one.spot.x - eye.x, one.spot.z - eye.z));
      byDistance.forEach(({spot, picture}, place) => {
        const {clip, x, y = 0, z, high, foot = FOOT, isTurned = false, comes = -1, goes = NEVER} = spot;
        const grown = smooth(comes, comes + 3.5, t) * (1 - smooth(goes - 2, goes, t));
        if (grown < 0.004) { picture.hide(); return; }
        picture.show({clip: dances[clip], second: findPlantSecond(spot, t), isSoft: true, x, z, lift: y, high: high * mix(0.55, 1, grown), foot, isTurned, left, right, top, rim, isRimMild: true, mirror: spot.mirror ?? 0,
          body: body * (spot.body ?? 1), whole: clamp(grown * 1.6), edge: 14, root: foot + SUNK / high, eye});
        picture.setOrder(order + place * 0.01);
      });
    },
  };
}
