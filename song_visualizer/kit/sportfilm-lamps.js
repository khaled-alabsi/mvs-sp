// The lamps of a place as an equalizer in which each lamp burns whole. A small picture says how much light lies on each point: a lamp and what is close to it
// follow the lamp's own sound, and water or stone between lamps follow the ones nearest to them. The lamps come from media-vibe-studio's
// scripts/song-videos/find_lamps.py, each as [x, y from below, half its width, half its height] in shares of the picture.
import * as THREE from "three";
import {clamp, mix, smooth} from "./song.js";

const WIDE = 224, HIGH = 128;           // points of the small picture
const NEAREST = 4;                      // so many lamps share the light of one point
const SOFT = 0.1;                       // how slowly a lamp wakes as its sound rises to it

// Which sound a lamp is and how high the sound must rise for it. Rows that would meet in the point `fan` above the picture's bottom keep one sound each
export function findLampSound([x, y], {seats: [low, high], vanish = 0.5, fan = 0}) {
  const aside = Math.abs(x - vanish) * (fan > 0 ? (fan - low) / Math.max(fan - y, 0.05) : 1);

  return {place: clamp(aside * 2, 0, 0.999), height: clamp((y - low) / (high - low))};
}

// The nearest lamps of one point and each one's share in its light: what lies on a lamp takes all its light from that lamp
export function shareLamps(x, y, lampList) {
  const near = lampList.map(([lampX, lampY, halfWide, halfHigh], number) => ({number, far: Math.max(1, Math.hypot((x - lampX) / halfWide, (y - lampY) / halfHigh))}))
    .sort((one, other) => one.far - other.far).slice(0, NEAREST);
  const shareList = near.map(({far}) => (near[0].far / far) ** (near[0].far < 1.6 ? 12 : 3)), whole = shareList.reduce((sum, share) => sum + share, 0);

  return near.map(({number}, place) => ({number, share: shareList[place] / whole}));
}

// `shot` holds the film's `seats`, `vanish` and `fan`
export function buildLampLight(lampList, shot) {
  const soundList = lampList.map((lamp) => findLampSound(lamp, shot)), light = new Uint8Array(WIDE * HIGH * 4);
  const pointList = Array.from({length: WIDE * HIGH}, (_, point) => shareLamps(((point % WIDE) + 0.5) / WIDE, (Math.floor(point / WIDE) + 0.5) / HIGH, lampList));
  const picture = new THREE.DataTexture(light, WIDE, HIGH, THREE.RGBAFormat);
  picture.magFilter = picture.minFilter = THREE.LinearFilter;

  // `barList`: how loud each sound is; `full`: 1 when every lamp burns
  return {picture, show(barList, full = 0) {
    const burnList = soundList.map(({place, height}) => {
      const at = place * (barList.length - 1), near = Math.floor(at), loud = mix(barList[near], barList[near + 1], at - near);
      return Math.max(full, smooth(height - SOFT, height + SOFT, loud * 1.1 - 0.02));
    });
    pointList.forEach((shares, point) => { light[point * 4] = Math.round(255 * shares.reduce((sum, {number, share}) => sum + burnList[number] * share, 0)); });
    picture.needsUpdate = true;
  }};
}
