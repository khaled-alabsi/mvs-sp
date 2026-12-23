// The papers of the sketchbook, each with its own pens, the equalizer drawn as hatching, and the pen strokes that are no figure
import {chanceOf, round} from "./doodle-pen.js";

// ink: the outline; colours: the six of the crowd; figure: what the two are filled with; pen: how a line looks; width: how thick
export const THEMES = {
  school: {pen: "ink", ink: "#1d2f9e", paper: "#fbf8ee", colours: ["#ef5f4e", "#55b4e8", "#f48fb8", "#7cc45c", "#ffd23f", "#b9a4ee"],
           figure: {heFill: "#ffd23f", heShoe: "#ef5f4e", sheFill: "#8fd3f4", sheShoe: "#f4609a"}, bars: ["#1d2f9e", "#e03a5a", "#1f9e74"]},
  kraft: {pen: "chalk", ink: "#fffaf0", paper: "#b0875a", colours: ["#c8402f", "#2f6f9f", "#d9628f", "#4d8b3a", "#e0a52c", "#7560a8"],
          figure: {heFill: "#d9902a", heShoe: "#c8402f", sheFill: "#2f7f9f", sheShoe: "#d9527f"}, bars: ["#fffaf0", "#ffe27a", "#bdf0ff"]},
  black: {pen: "gel", ink: "#6ff7ff", paper: "#1b1a2e", colours: ["#8c1f5c", "#155a80", "#6d2a90", "#1d7050", "#8a6412", "#3b3a9a"],
          figure: {heFill: "#8a5a10", heShoe: "#a01f5c", sheFill: "#135f86", sheShoe: "#a01f7c"}, bars: ["#ff5fd0", "#7dff6a", "#ffe14d"]},
  map: {pen: "ink", ink: "#3a2416", paper: "#efe3c4", colours: ["#e4572e", "#2e9ccb", "#e86fa0", "#5fa84a", "#f2b830", "#9a7fd1"],
        figure: {heFill: "#f2b830", heShoe: "#e4572e", sheFill: "#5cc3d9", sheShoe: "#e4578f"}, bars: ["#3a2416", "#c23b22", "#1c6f8c"]},
  music: {pen: "ink", ink: "#a61b2b", paper: "#f4e8ca", colours: ["#f0795f", "#7fbfd6", "#f2a7bd", "#a5c97a", "#f6cf5a", "#c3b0e0"],
          figure: {heFill: "#f6cf5a", heShoe: "#f0795f", sheFill: "#9fd4e4", sheShoe: "#ee6f97"}, bars: ["#a61b2b", "#1d5c8a", "#7a3f94"]},
  napkin: {pen: "ink", ink: "#123f6e", paper: "#f7f4ec", colours: ["#ff7a59", "#4fc0d0", "#ff8fc0", "#8ccf5a", "#ffc93c", "#a99cf0"],
           figure: {heFill: "#ffc93c", heShoe: "#ff6a4d", sheFill: "#7fe0d8", sheShoe: "#ff5f9e"}, bars: ["#123f6e", "#e2562f", "#14806e"]},
  water: {pen: "ink", ink: "#20235e", paper: "#eef4f4", colours: ["#f2705f", "#4aa8e0", "#f286c0", "#69bf7e", "#ffcb45", "#9d8ee8"],
          figure: {heFill: "#ffcb45", heShoe: "#f2705f", sheFill: "#74c6ee", sheShoe: "#f2609c"}, bars: ["#20235e", "#d93f77", "#1786a8"]},
};
export const THEME_ORDER = ["school", "kraft", "black", "map", "music", "napkin", "water"];

export const buildCanvas = (width, height) => Object.assign(document.createElement("canvas"), {width, height});

// The bare paper of a theme, `scale` canvas pixels to one of the page's
export function buildPaper(name, width, height, scale = 2) {
  const canvas = buildCanvas(width * scale, height * scale);
  const context = canvas.getContext("2d");
  const theme = THEMES[name];
  context.scale(scale, scale);
  context.fillStyle = theme.paper;
  context.fillRect(0, 0, width, height);
  const line = (points, colour, wide) => {
    context.strokeStyle = colour;
    context.lineWidth = wide;
    context.beginPath();
    points.forEach(([x, y], number) => (number ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.stroke();
  };
  const blot = (x, y, radius, colour) => {
    const shade = context.createRadialGradient(x, y, 0, x, y, radius);
    shade.addColorStop(0, colour);
    shade.addColorStop(0.75, colour);
    shade.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = shade;
    context.beginPath();
    context.arc(x, y, radius, 0, 7);
    context.fill();
  };
  if (name === "school") {
    for (let x = 22; x < width; x += 38) line([[x, 0], [x, height]], "rgba(90,150,210,0.3)", 1.4);
    for (let y = 18; y < height; y += 38) line([[0, y], [width, y]], "rgba(90,150,210,0.3)", 1.4);
    line([[96, 0], [96, height]], "rgba(225,80,90,0.55)", 2.4);
  }
  if (name === "map") {
    for (let number = 0; number < 9; number += 1) {
      const [x, y] = [chanceOf(number, 1) * width, chanceOf(number, 2) * height];
      for (const [ring, colour] of [[1, "rgba(120,180,120,0.2)"], [0.62, "rgba(170,160,100,0.18)"], [0.3, "rgba(150,110,80,0.18)"]]) {
        context.fillStyle = colour;
        context.beginPath();
        for (let step = 0; step < 24; step += 1) {
          const angle = (step / 24) * Math.PI * 2;
          const reach = (110 + chanceOf(number, 3) * 140) * ring * (0.75 + chanceOf(number * 30 + step, 4) * 0.5);
          context[step ? "lineTo" : "moveTo"](x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * 0.7);
        }
        context.fill();
      }
    }
    for (let number = 0; number < 14; number += 1) {
      const across = number % 2;
      const start = chanceOf(number, 7) * (across ? width : height);
      const path = Array.from({length: 12}, (_, step) => {
        const along = (step / 11) * (across ? height : width);
        const aside = start + Math.sin(step * 0.9 + number) * 40 + (chanceOf(number, step) - 0.5) * 60;
        return across ? [aside, along] : [along, aside];
      });
      line(path, number < 4 ? "rgba(60,140,200,0.4)" : number < 9 ? "rgba(200,100,60,0.35)" : "rgba(90,80,70,0.22)", number < 4 ? 7 : 2.5);
    }
  }
  if (name === "music") {
    for (let top = 70; top < height - 60; top += 150) {
      for (let row = 0; row < 5; row += 1) line([[50, top + row * 15], [width - 50, top + row * 15]], "rgba(70,50,30,0.33)", 1.6);
      for (let x = 130; x < width - 80; x += 46) {
        const row = Math.floor(chanceOf(x, top) * 9);
        const y = top + row * 7.5;
        context.fillStyle = "rgba(60,40,25,0.3)";
        context.beginPath();
        context.ellipse(x, y, 9, 6.5, -0.4, 0, 7);
        context.fill();
        line([[x + 8, y], [x + 8, y - 40]], "rgba(60,40,25,0.3)", 2);
        if (chanceOf(x, top + 1) < 0.18) line([[x + 24, top], [x + 24, top + 60]], "rgba(70,50,30,0.3)", 2);
      }
    }
  }
  if (name === "napkin") {
    for (let x = 0; x < width; x += 22) for (let y = 0; y < height; y += 22) blot(x + ((y / 22) % 2) * 11, y, 4, "rgba(150,140,120,0.09)");
    line([[55, 55], [width - 55, 55], [width - 55, height - 55], [55, height - 55], [55, 55]], "rgba(150,140,120,0.25)", 10);
    for (const [x, y, radius] of [[width * 0.82, height * 0.17, 120], [width * 0.1, height * 0.8, 84]]) {
      context.strokeStyle = "rgba(140,84,40,0.4)";
      for (const [off, wide] of [[0, 12], [5, 4], [-9, 2]]) {
        context.lineWidth = wide;
        context.beginPath();
        context.arc(x + off * 0.4, y, radius + off, 0.3 + off * 0.1, 6.1);
        context.stroke();
      }
      blot(x, y, radius * 0.95, "rgba(160,100,50,0.08)");
    }
  }
  if (name === "water") {
    const washes = ["rgba(90,190,230,0.17)", "rgba(250,140,180,0.15)", "rgba(255,200,80,0.16)", "rgba(140,210,140,0.14)", "rgba(160,140,240,0.14)"];
    for (let number = 0; number < 60; number += 1) {
      const [x, y] = [chanceOf(number, 11) * width, chanceOf(number, 12) * height];
      blot(x, y, 60 + chanceOf(number, 13) * 190, washes[number % washes.length]);
      line(round(x, y, 50 + chanceOf(number, 14) * 60, 40 + chanceOf(number, 15) * 50, {seed: number, lumps: 0.2}), washes[number % washes.length], 3);
    }
  }
  if (name === "black") {
    for (let number = 0; number < 900; number += 1) blot(chanceOf(number, 21) * width, chanceOf(number, 22) * height, 1 + chanceOf(number, 23) * 2, "rgba(190,190,255,0.14)");
  }
  // Grain and fibres
  for (let number = 0; number < 14000; number += 1) {
    const [x, y] = [chanceOf(number, 31) * width, chanceOf(number, 32) * height];
    const dark = chanceOf(number, 33) < (name === "black" ? 0.3 : 0.65);
    const much = name === "kraft" ? 2.2 : 1;
    line([[x, y], [x + (chanceOf(number, 34) - 0.5) * 9 * much, y + (chanceOf(number, 35) - 0.5) * 6]], dark ? `rgba(60,35,10,${0.07 * much})` : `rgba(255,255,255,${0.09 * much})`, 1.2);
  }
  // Folds: a crease with light on one side
  if (name !== "school" && name !== "black") {
    for (const at of name === "napkin" || name === "map" ? [0.333, 0.667] : [0.5]) {
      for (const [off, colour] of [[-5, "rgba(80,50,20,0.1)"], [2, "rgba(255,255,255,0.35)"]]) line([[width * at + off, 0], [width * at + off + 6, height]], colour, 7);
      line([[0, height * (at + 0.04)], [width, height * (at + 0.03)]], "rgba(80,50,20,0.07)", 6);
    }
  }
  // The edges a little darker, one of them torn
  for (const [x0, y0, x1, y1] of [[0, 0, 60, 0], [width, 0, width - 60, 0], [0, 0, 0, 60], [0, height, 0, height - 60]]) {
    const shade = context.createLinearGradient(x0, y0, x1, y1);
    shade.addColorStop(0, "rgba(60,30,0,0.18)");
    shade.addColorStop(1, "rgba(60,30,0,0)");
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height);
  }

  return canvas;
}

const barShape = ["skyline", "grass", "comb", "teeth", "piano"];

// The equalizer: a row of 52 hatched things, one a band, redrawn with every boil. `kind` changes with the part of the song
export function drawEqualizer(pen, song, t, {left, right, base, tall, kind, colours}) {
  const count = 52;
  const step = (right - left) / count;
  const sort = barShape[kind % barShape.length];
  for (let number = 0; number < count; number += 1) {
    const value = song.bandAt(t, number / (count - 1));
    const high = 14 + Math.pow(value, 1.35) * tall;
    const x = left + number * step;
    const mid = x + step / 2;
    const colour = colours[Math.floor((number / count) * colours.length)];
    const lean = (chanceOf(number, pen.boil) - 0.5) * 3;
    if (sort === "skyline" || sort === "piano") {
      const top = base - high;
      const wide = step * (sort === "piano" ? 0.9 : 0.78);
      const zigzag = [];
      for (let y = base - 4, side = 0; y > top + 4; y -= 9, side += 1) zigzag.push([x + (side % 2 ? wide - 3 : 3), y]);
      if (zigzag.length > 1) pen.line(zigzag, {colour, width: 3.4, sharp: true, over: 0, pool: false});
      pen.line([[x, base], [x + lean, top], [x + wide + lean, top], [x + wide, base]], {colour, width: 4, sharp: true, pool: false});
      if (sort === "piano" && ![2, 6].includes(number % 7)) pen.line([[x + wide + 2, top], [x + wide + 2, top + high * 0.55]], {colour, width: 9, over: 0, pool: false});
      if (sort === "skyline" && number % 5 === 2) pen.line([[mid, top], [mid + lean, top - 18]], {colour, width: 3, pool: false});
    } else if (sort === "grass") {
      for (const [bend, share] of [[-1, 0.7], [0.1, 1], [1, 0.55]]) {
        pen.line([[mid + bend * 5, base], [mid + bend * 9, base - high * share * 0.55], [mid + bend * 16 + lean * 3, base - high * share]], {colour, width: 4.5, over: 0.4, pool: false});
      }
      if (number % 9 === 4) pen.line(round(mid + 16 + lean * 3, base - high * 0.55 - 8, 7, 7, {seed: number}), {colour: colours[(number + 1) % colours.length], width: 4});
    } else if (sort === "comb") {
      for (const off of [-4, 3]) pen.line([[mid + off, base - 16], [mid + off + lean, base - high]], {colour, width: 5.5, pool: false});
      if (number % 13 === 0) pen.line([[x, base - 14], [Math.min(right, x + step * 13), base - 14]], {colour, width: 9, pool: false});
    } else {
      pen.line([[x, base], [mid + lean, base - high], [x + step, base]], {colour, width: 4.5, sharp: true, pool: false});
      for (let share = 0.2; share < 0.8; share += 0.2) pen.line([[x + step * share, base - 3], [mid + lean, base - high * (1 - share * 0.6)]], {colour, width: 1.8, over: 0, pool: false});
    }
  }
  pen.line([[left - 14, base + 6], [(left + right) / 2, base + 9], [right + 14, base + 5]], {colour: colours[0], width: 5});
}

// The second equalizer: the bass as a wavy line the two dance on like a rope
export function ropeAt(x, t, {ground, width, bass, kick}) {
  const hold = Math.min(1, Math.max(0, Math.min(x, width - x) / 120));
  return ground + (Math.sin(x * 0.019 - t * 9) * (bass * 22 + kick * 14) + Math.sin(x * 0.043 + t * 6) * bass * 9) * hold;
}

export function drawRope(pen, t, how, colour) {
  const points = Array.from({length: 73}, (_, number) => {
    const x = (number / 72) * (how.width + 40) - 20;
    return [x, ropeAt(x, t, how) + 6];
  });
  pen.line(points, {colour, width: 7});
}

// A note that floats: a head, a stem and a flag
export function drawNote(pen, x, y, size, colour, lean = 0) {
  pen.fill(round(x, y, 11 * size, 8 * size, {seed: 3, tilt: -0.4}), colour, {shift: 0});
  pen.line([[x + 10 * size, y - 2 * size], [x + (11 + lean * 6) * size, y - 46 * size]], {colour, width: 4.5 * size});
  pen.line([[x + (11 + lean * 6) * size, y - 46 * size], [x + 26 * size, y - 34 * size], [x + 24 * size, y - 18 * size]], {colour, width: 4.5 * size});
}

const LETTERS = {
  P: [[[0, 1], [0, 0], [0.7, 0.05], [0.75, 0.42], [0, 0.52]]],
  J: [[[0.15, 0.02], [0.95, 0]], [[0.62, 0], [0.62, 0.78], [0.4, 1], [0.08, 0.82]]],
  A: [[[0, 1], [0.42, 0], [0.88, 1]], [[0.16, 0.64], [0.72, 0.62]]],
  B: [[[0.02, 0], [0, 1]], [[0, 0.02], [0.62, 0.1], [0.55, 0.42], [0.04, 0.5], [0.72, 0.62], [0.68, 0.92], [0, 1]]],
  S: [[[0.76, 0.14], [0.42, 0], [0.08, 0.22], [0.3, 0.47], [0.68, 0.6], [0.72, 0.86], [0.38, 1], [0.02, 0.86]]],
  I: [[[0.2, 0], [0.18, 1]]],
};

// The one name of the video, written by hand on the book's label
export function writeName(pen, x, y, size) {
  let at = x;
  for (const letter of "PJ ABSI") {
    if (letter === " ") {
      at += size * 0.55;
      continue;
    }
    for (const stroke of LETTERS[letter]) pen.line(stroke.map(([px, py]) => [at + px * size * 0.72, y + py * size]), {width: size * 0.11, sharp: stroke.length < 3});
    at += size * (letter === "I" ? 0.45 : 0.92);
  }
}

// Numbers nobody can read, as written quickly in a corner
export function scribble(pen, x, y, size, seed, colour) {
  for (let number = 0; number < 4; number += 1) {
    const points = Array.from({length: 6}, (_, step) => [x + number * size + chanceOf(seed + number, step) * size * 0.7, y + chanceOf(seed + step, number + 9) * size]);
    pen.line(points, {colour, width: size * 0.09, over: 0.4});
  }
}
