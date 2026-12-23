// The hand of the effect `doodle`: every line is a stroke with pressure that swells and thins, a small tremble, ends that overshoot and ink that
// pools where the pen rested. The tremble is drawn anew eight times a second, as in a film drawn by hand.
import {clamp} from "./song.js";

export const BOIL_HZ = 8;

export function chanceOf(one, two = 0) {
  const value = Math.sin(one * 127.1 + two * 311.7 + 17.31) * 43758.5453;
  return value - Math.floor(value);
}

// Smooth noise along a line, -1 to 1
function wobble(seed, at) {
  const place = Math.floor(at);
  const share = at - place;
  const eased = share * share * (3 - 2 * share);
  return (chanceOf(seed, place) * (1 - eased) + chanceOf(seed, place + 1) * eased) * 2 - 1;
}

// A smooth way through the points, cut into short steps
function sample(pointList, isSharp, step) {
  const made = [];
  const count = pointList.length;
  for (let number = 0; number < count - 1; number += 1) {
    const before = pointList[Math.max(0, number - 1)];
    const from = pointList[number];
    const to = pointList[number + 1];
    const after = pointList[Math.min(count - 1, number + 2)];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const pieces = Math.max(1, Math.ceil(long / step));
    for (let piece = 0; piece < pieces; piece += 1) {
      const s = piece / pieces;
      if (isSharp) {
        made.push([from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s]);
        continue;
      }
      made.push([0, 1].map((axis) => 0.5 * (2 * from[axis] + (to[axis] - before[axis]) * s + (2 * before[axis] - 5 * from[axis] + 4 * to[axis] - after[axis]) * s * s
                                          + (3 * from[axis] - before[axis] - 3 * to[axis] + after[axis]) * s * s * s)));
    }
  }
  made.push([...pointList.at(-1)]);

  return made;
}

// `style`: "ink" (biro and felt), "chalk" (grainy), "gel" (glows on black paper)
// `upTo` is how many strokes are on the paper so far (the last one in part), for a drawing made while the viewer watches: `count` then says
// how many were asked for, and `tip` where the pencil stands on the canvas
export function buildPen(context, {colour = "#1c2038", width = 6, style = "ink", seed = 1, time = 0, upTo = Infinity} = {}) {
  const boil = Math.floor(time * BOIL_HZ);
  let strokeNumber = 0;

  // The outline of a stroke: two sides that drift apart and together with the pressure
  function ribbon(spotList, wide, strokeSeed, {taper = true} = {}) {
    const left = [];
    const right = [];
    let along = 0;
    let total = 0;
    for (let number = 1; number < spotList.length; number += 1) total += Math.hypot(spotList[number][0] - spotList[number - 1][0], spotList[number][1] - spotList[number - 1][1]);
    spotList.forEach((spot, number) => {
      const next = spotList[Math.min(number + 1, spotList.length - 1)];
      const last = spotList[Math.max(number - 1, 0)];
      if (number) along += Math.hypot(spot[0] - last[0], spot[1] - last[1]);
      let [dx, dy] = [next[0] - last[0], next[1] - last[1]];
      const long = Math.hypot(dx, dy) || 1;
      [dx, dy] = [dx / long, dy / long];
      const share = total ? along / total : 0;
      const press = 1 + 0.32 * wobble(strokeSeed + 7, along / (wide * 9));
      const ends = taper ? Math.min(1, 0.55 + share * 5) * Math.min(1, 0.3 + (1 - share) * 4) : 1;
      const half = (wide / 2) * press * ends;
      left.push([spot[0] - dy * half, spot[1] + dx * half]);
      right.push([spot[0] + dy * half, spot[1] - dx * half]);
    });
    context.beginPath();
    context.moveTo(...left[0]);
    for (const spot of left) context.lineTo(...spot);
    for (let number = right.length - 1; number >= 0; number -= 1) context.lineTo(...right[number]);
    context.closePath();
    context.fill();
  }

  const pen = {
    context, style, width, colour, boil, tip: null,
    get count() {
      return strokeNumber;
    },

    // One stroke through the points. `drawn` is the share of it that is on the paper so far
    line(pointList, {colour: own = pen.colour, width: wide = pen.width, drawn = 1, sharp = false, over = 1, pool = true} = {}) {
      strokeNumber += 1;
      drawn = Math.min(drawn, upTo - strokeNumber + 1);
      if (drawn <= 0 || pointList.length < 2) return null;
      const strokeSeed = seed * 131 + strokeNumber * 7919 + boil * 37;
      let spotList = sample(pointList, sharp, Math.max(3, wide * 1.6));
      if (over) {                                                     // the pen starts a little early and stops a little late
        const extend = (end, beside, much) => {
          const [dx, dy] = [end[0] - beside[0], end[1] - beside[1]];
          const long = Math.hypot(dx, dy) || 1;
          return [end[0] + (dx / long) * much, end[1] + (dy / long) * much];
        };
        spotList = [extend(spotList[0], spotList[1], wide * over * chanceOf(strokeSeed, 1) * 0.9), ...spotList, extend(spotList.at(-1), spotList.at(-2), wide * over * chanceOf(strokeSeed, 2) * 1.6)];
      }
      let along = 0;
      const shaken = spotList.map((spot, number) => {
        if (number) along += Math.hypot(spot[0] - spotList[number - 1][0], spot[1] - spotList[number - 1][1]);
        const much = wide * 0.34;
        return [spot[0] + wobble(strokeSeed, along / (wide * 5.5)) * much, spot[1] + wobble(strokeSeed + 3, along / (wide * 5.5)) * much];
      });
      const shown = drawn >= 1 ? shaken : shaken.slice(0, Math.max(2, Math.ceil(shaken.length * drawn)));
      context.fillStyle = own;
      if (pen.style === "gel") {
        context.globalAlpha = 0.2;
        ribbon(shown, wide * 3.2, strokeSeed, {taper: false});
        context.globalAlpha = 1;
        ribbon(shown, wide * 1.05, strokeSeed);
        context.fillStyle = "rgba(255,255,255,0.75)";
        ribbon(shown, wide * 0.34, strokeSeed);
      } else if (pen.style === "chalk") {
        context.globalAlpha = 0.5;
        ribbon(shown, wide * 1.3, strokeSeed);
        context.globalAlpha = 0.85;
        ribbon(shown.map(([x, y], number) => [x + (chanceOf(strokeSeed, number) - 0.5) * wide * 0.7, y + (chanceOf(strokeSeed + 1, number) - 0.5) * wide * 0.7]), wide * 0.55, strokeSeed + 5);
        for (let number = 0; number < shown.length; number += 1) {
          const [x, y] = shown[number];
          context.fillRect(x + (chanceOf(strokeSeed, number + 90) - 0.5) * wide * 2.2, y + (chanceOf(strokeSeed, number + 190) - 0.5) * wide * 2.2, wide * 0.22, wide * 0.22);
        }
        context.globalAlpha = 1;
      } else {
        context.globalAlpha = 0.94;
        ribbon(shown, wide, strokeSeed);
        context.globalAlpha = 1;
      }
      if (pool && pen.style === "ink" && chanceOf(strokeSeed, 5) > 0.45) {
        context.beginPath();
        context.arc(shown[0][0], shown[0][1], wide * 0.62, 0, 7);
        context.fill();
      }

      if (drawn < 1 && Number.isFinite(upTo)) {
        const at = context.getTransform();
        pen.tip = [at.a * shown.at(-1)[0] + at.c * shown.at(-1)[1] + at.e, at.b * shown.at(-1)[0] + at.d * shown.at(-1)[1] + at.f];
      }

      return shown.at(-1);
    },

    // A patch of colour that does not quite meet its outline
    fill(pointList, fillColour, {shift = 5, alpha = 1, sharp = false} = {}) {
      if (strokeNumber + 1 > upTo - 1) return;
      const spotList = sample([...pointList, pointList[0]], sharp, 9);
      context.globalAlpha = alpha;
      context.fillStyle = fillColour;
      context.beginPath();
      spotList.forEach(([x, y], number) => {
        const at = [x + shift + wobble(seed + boil * 11, number / 4) * 2.5, y + shift * 0.6 + wobble(seed + boil * 11 + 5, number / 4) * 2.5];
        if (number) context.lineTo(...at);
        else context.moveTo(...at);
      });
      context.closePath();
      context.fill();
      context.globalAlpha = 1;
    },

    // Slanted pen strokes that fill a shape
    hatch(pointList, {gap = 14, angle = -0.9, colour: own = pen.colour, width: wide = pen.width * 0.45, drawn = 1} = {}) {
      context.save();
      context.beginPath();
      sample([...pointList, pointList[0]], false, 9).forEach(([x, y], number) => (number ? context.lineTo(x, y) : context.moveTo(x, y)));
      context.clip();
      const xs = pointList.map(([x]) => x);
      const ys = pointList.map(([, y]) => y);
      const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      const reach = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      const count = Math.ceil((reach * 2) / gap);
      for (let number = 0; number < count * clamp(drawn); number += 1) {
        const off = -reach + (number + 0.5) * gap;
        pen.line([[cx - dy * off - dx * reach, cy + dx * off - dy * reach], [cx - dy * off, cy + dx * off], [cx - dy * off + dx * reach, cy + dx * off + dy * reach]], {colour: own, width: wide, over: 0, pool: false});
      }
      context.restore();
    },

    // A dot the pen turns round in: eyes, buttons
    dot(x, y, radius, own = pen.colour) {
      strokeNumber += 1;
      if (strokeNumber > upTo) return;
      const turn = chanceOf(seed + strokeNumber, boil);
      context.fillStyle = own;
      context.beginPath();
      context.ellipse(x + (turn - 0.5) * radius * 0.3, y + (chanceOf(turn, 3) - 0.5) * radius * 0.3, radius * (0.95 + turn * 0.2), radius * (1.1 - turn * 0.2), turn * 3, 0, 7);
      context.fill();
    },
  };

  return pen;
}

// The points of a lumpy round, a little more than once round so the ends cross
export function round(cx, cy, rx, ry, {lumps = 0.06, seed = 1, turns = 1.07, from = -1.9, count = 13, tilt = 0} = {}) {
  const made = [];
  const steps = Math.ceil(count * turns);
  for (let number = 0; number <= steps; number += 1) {
    const angle = from + (number / count) * Math.PI * 2;
    const lump = 1 + (chanceOf(seed, number % count) - 0.5) * lumps * 2 + (number > count ? 0.035 : 0);
    const [x, y] = [Math.cos(angle) * rx * lump, Math.sin(angle) * ry * lump];
    made.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }

  return made;
}
