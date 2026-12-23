// What happens on the sketchbook when: the beat, the papers, the two, the crowd that grows, and the one line of the quiet part.
// Everything is read from the second alone, so any frame can be drawn by itself.
import {buildPen, chanceOf, round} from "./doodle-pen.js";
import {MOVE, chooseMoves, drawLead, readPose} from "./doodle-leads.js";
import {drawCrowd, dressOf, heightOf} from "./doodle-crowd.js";
import {THEMES, THEME_ORDER, buildCanvas, buildPaper, drawEqualizer, drawNote, drawRope, ropeAt, scribble} from "./doodle-paper.js";
import {clamp, mix, smooth} from "./song.js";

export const LEAD_SIZE = {wide: 1.3, tall: 1.55};

export function buildStory(song, isTall, random) {
  const [width, height] = isTall ? [1100, 1600] : [1600, 1100];
  const size = isTall ? LEAD_SIZE.tall : LEAD_SIZE.wide;
  const ground = height * (isTall ? 0.665 : 0.695);
  const pulse = song.buildPulse();
  const most = Math.max(...song.parts.map((part) => part.level));
  const parts = song.parts.map((part, place) => ({...part, to: song.parts[place + 1]?.t ?? song.seconds}));

  // 1. The beat: its number and the share of it that has passed
  const beatAt = (t) => {
    let low = 0;
    let high = pulse.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (pulse[middle].t <= t) low = middle;
      else high = middle - 1;
    }
    const long = (pulse[low + 1]?.t ?? pulse[low].t + 0.49) - pulse[low].t;

    return low + clamp((t - pulse[low].t) / long, 0, 0.999);
  };
  const timeOfBeat = (beat) => pulse[clamp(Math.floor(beat), 0, pulse.length - 1)].t;

  // 2. The quiet part in the song's second half, the loud ones, and the paper of each section
  const quiet = parts.filter((part) => part.t > song.seconds * 0.3 && part.t < song.seconds * 0.9 && part.to - part.t >= 6).sort((one, two) => one.level - two.level)[0];
  const calm = {from: quiet?.t ?? song.seconds * 0.74, to: quiet?.to ?? song.seconds * 0.79};
  const chorusList = song.findExtremeSpans(0.9);
  const sections = [{t: 0}];
  parts.forEach((part) => ((part.t - sections.at(-1).t >= 7 && part.to - part.t >= 3) || part.t === calm.from) && sections.push({t: part.t}));
  sections.forEach((section, place) => {
    section.theme = THEME_ORDER[place % THEME_ORDER.length];
    section.kind = place;
    if (Math.abs(section.t - calm.from) < 4) section.theme = "water";
  });
  const sectionAt = (t) => sections.findLast((section) => section.t <= t) ?? sections[0];
  const paperDict = new Map();
  const paperOf = (theme) => {
    if (!paperDict.has(theme)) paperDict.set(theme, buildPaper(theme, width, height, 2));
    return paperDict.get(theme);
  };
  const lastFrom = chorusList.at(-1)?.from ?? song.seconds * 0.8;
  const isChorus = (t) => chorusList.some((span) => t >= span.from && t < span.to);

  // 3. The two
  const driftOf = (block) => (chanceOf(block, 41) - 0.5) * (isTall ? 70 : 190);
  function leadsAt(t) {
    const beat = beatAt(t);
    const block = Math.floor(beat / 8);
    const isCalm = t >= calm.from && t < calm.to;
    const isLast = t >= lastFrom + 8 && t < song.seconds - 7;
    let [his, hers] = chooseMoves(block, {isLast, isCalm});
    if (t > song.seconds - 19 && t < song.seconds - 7) [his, hers] = block % 2 ? [MOVE.stumble, MOVE.stumble] : [MOVE.cartwheel, MOVE.cartwheel];
    const drift = mix(driftOf(block), driftOf(block + 1), smooth(0.75, 1, beat / 8 - block));
    const gap = (isTall ? 228 : 300) - (isCalm ? 90 : 0);
    const late = t < sections[2]?.t && block % 3 !== 1 ? 0.3 : 0;            // in the first verse he is behind the beat
    const make = (who, x, move, at) => ({who, x, pose: readPose(at, move), move});

    return [make("he", width / 2 - gap + drift, his, Math.max(0, beat - late)), make("she", width / 2 + gap + drift * 0.6, hers, beat)];
  }

  // 4. The crowd's places: a first row of large ones and a second of small ones between them, never where the two dance
  const isFree = (x, y) => !(x > width * 0.17 && x < width * 0.83 && y > height * (isTall ? 0.31 : 0.31) && y < height * 0.76);
  const slots = [];
  const addLayer = (stepX, stepY, shiftX, shiftY, much, layer) => {
    for (let row = 0; row * stepY + shiftY < height * 0.775; row += 1) {
      for (let column = 0; column * stepX + shiftX < width - 40; column += 1) {
        const x = column * stepX + shiftX + (chanceOf(column + layer * 37, row) - 0.5) * stepX * 0.36;
        const y = row * stepY + shiftY + (chanceOf(row + layer * 53, column) - 0.5) * stepY * 0.2;
        if (y < 90 || !isFree(x, y)) continue;
        slots.push({x, y, size: much * (0.92 + chanceOf(x, y) * 0.18), layer, order: layer + random() * 0.9});
      }
    }
  };
  addLayer(150, 150, 92, 150, 1.12, 0);
  addLayer(150, 150, 167, 222, 0.66, 1);
  addLayer(75, 75, 55, 112, 0.4, 2);
  addLayer(75, 75, 93, 150, 0.32, 3);
  slots.sort((one, two) => one.order - two.order);
  // One a bar, two a bar in a loud part, and in the last chorus all that are left
  const appear = [];
  for (let beat = 0; beat < pulse.length && appear.length < slots.length; beat += 4) {
    const t = pulse[beat].t;
    if (t < 9) continue;
    if (t >= lastFrom) break;
    const many = (isChorus(t) ? 2 : 1) + (chorusList.some((span) => Math.abs(span.from - t) < 1.6) ? 4 : 0);
    for (let number = 0; number < many; number += 1) appear.push(t + number * 0.24);
  }
  const left = slots.length - appear.length;
  const end = song.seconds - 9;
  for (let number = 0; number < left; number += 1) appear.push(lastFrom + Math.pow(number / left, 0.8) * (end - lastFrom));
  appear.sort((one, two) => one - two);
  slots.forEach((slot, place) => Object.assign(slot, {born: appear[place] ?? Infinity, place, ...dressOf(place)}));

  // Each of the crowd is drawn once for every hand (three) and step of its dance (four), and kept
  const spriteDict = new Map();
  const SPRITE = {width: 190, height: 290, x: 95, y: 275, scale: 1.7};
  function spriteOf(place, theme, hand, step, share = 1) {
    const key = `${place}:${theme}:${hand}:${step}:${share}`;
    const found = spriteDict.get(key);
    if (found) return found;
    const slot = slots[place] ?? {...dressOf(place)};
    const canvas = buildCanvas(SPRITE.width * SPRITE.scale, SPRITE.height * SPRITE.scale);
    const context = canvas.getContext("2d");
    context.scale(SPRITE.scale, SPRITE.scale);
    const look = THEMES[theme];
    // On the black paper each one is drawn in its own light and thicker, so it is seen from far
    const ink = look.pen === "gel" ? ["#8ffcff", "#fff27a", "#9dff8c", "#ff9ce6", "#ffffff", "#ffbe7a"][place % 6] : look.ink;
    const pen = buildPen(context, {style: look.pen, colour: ink, width: 3.4, seed: place + 3, time: hand / 8 + 0.01, upTo: share < 1 ? share * 34 : Infinity});
    drawCrowd(pen, slot.number, {ink, colours: look.pen === "gel" ? ["#d8328a", "#1f86c8", "#9c44d0", "#28a870", "#d09418", "#5a58d8"] : look.colours, paper: look.paper},
              {x: SPRITE.x, y: SPRITE.y, size: heightOf(slot.number) > 170 ? 0.9 : 1, swing: step / 4 + 0.02, hat: slot.hat, glasses: slot.glasses, tie: slot.tie, turn: slot.turn});
    spriteDict.set(key, canvas);
    if (spriteDict.size > 1100) spriteDict.delete(spriteDict.keys().next().value);

    return canvas;
  }

  function drawCrowdOne(context, slot, t, theme, {x = slot.x, y = slot.y, lean = 0, alpha = 1} = {}) {
    const beat = beatAt(t);
    const own = beat + (slot.place % 2) * 0.5;
    const share = own - Math.floor(own);
    const age = t - slot.born;
    const drawnShare = age < 0.9 ? Math.ceil(clamp(age / 0.9) * 8) / 8 : 1;
    const sprite = spriteOf(slot.place, theme, Math.floor(t * 8) % 3, Math.floor(share * 4), drawnShare);
    const hop = Math.sin(share * Math.PI) * 14 * slot.size;
    const squash = Math.exp(-share * 7) * 0.14;
    context.save();
    context.globalAlpha = alpha;
    context.translate(x, y - (drawnShare < 1 ? 0 : hop));
    context.rotate(lean + Math.sin((Math.floor(beat) + share) * Math.PI + slot.place) * 0.07);
    context.scale(slot.size * slot.mirror * (1 + squash), slot.size * (1 - squash));
    context.drawImage(sprite, -SPRITE.x, -SPRITE.y, SPRITE.width, SPRITE.height);
    context.restore();
  }

  // 5. The one line that draws them holding each other, then the horizon, the moon and the sea
  // In the order the pencil goes: the ground, his big shoe, his leg, his bean with its hairs and shut eyes, his arm round her back to its
  // hand, her springs and shoes, her teapot with the spout over his shoulder and the lid, her shut eyes; then the ground again
  const oneLine = [[-590, 215], [-460, 207], [-330, 216],
                   [-250, 215], [-60, 215], [-38, 190], [-60, 164], [-118, 156], [-158, 130], [-214, 142], [-240, 178], [-232, 212], [-196, 200], [-168, 150], [-140, 138],                   // shoe
                   [-130, 112], [-124, 86], [-176, 66], [-228, 4], [-242, -70], [-232, -134],                                                                                               // leg, left side
                   [-196, -188], [-140, -214], [-150, -262], [-126, -218], [-112, -274], [-98, -218], [-62, -260], [-70, -208], [-18, -182], [16, -130],                                    // top, hairs
                   [2, -98],
                   [-30, -132], [-40, -106], [-54, -92], [-68, -88], [-82, -92], [-96, -106], [-106, -132],                                                                                 // eye shut
                   [-120, -156],
                   [-134, -132], [-144, -106], [-158, -92], [-172, -88], [-186, -92], [-200, -106], [-210, -132],                                                                           // eye shut
                   [-214, -90], [-176, -58], [-126, -44], [-74, -62],                                                                                                                       // smile
                   [-30, -48], [-12, -6], [20, 24], [50, 34], [44, 68], [80, 92], [132, 104], [192, 96], [232, 70], [250, 36],                                                              // arm into her side, her belly
                   [236, 8], [216, -4], [240, -10], [230, -34], [254, -18], [264, -42], [272, -16], [300, -20], [282, 4], [294, 24], [268, 32], [254, 52],                                  // his hand on her far side
                   [236, 82], [220, 104],
                   [156, 126], [222, 142], [160, 160], [222, 176], [184, 188], [176, 214], [272, 214], [262, 194], [220, 186],                                                              // right spring
                   [196, 130], [172, 104], [118, 102],
                   [58, 122], [118, 138], [60, 156], [116, 172], [76, 188], [42, 194], [38, 214], [132, 214], [138, 196], [104, 188],                                                       // left spring
                   [120, 140], [90, 104], [40, 86], [-6, 66], [-46, 72], [-78, 96], [-98, 100], [-60, 64], [4, 44],                                                                         // his arm's lower side
                   [6, 8], [-34, -18], [-66, -34], [-96, -22], [-92, -2], [-68, -4], [-38, 4], [-8, 30], [26, 26],                                                                          // her spout over his shoulder
                   [38, -28], [30, -84], [16, -130], [54, -160], [92, -170], [112, -188], [106, -214], [132, -226], [152, -206], [134, -188], [168, -176], [210, -146], [236, -110],        // head on head, lid
                   [296, -130], [326, -86], [300, -52], [250, -60], [236, -96],                                                                                                             // handle
                   [226, -124], [212, -116], [202, -100], [188, -90], [174, -87], [160, -90], [146, -100], [136, -124],                                                                     // her eye shut, a flick of lash
                   [124, -148],
                   [110, -124], [100, -100], [86, -90], [72, -87], [58, -90], [44, -100], [26, -106], [44, -110], [38, -130],                                                               // her eye shut
                   [46, -78], [86, -48], [138, -44], [186, -64], [226, -68],                                                                                                                // smile
                   [290, -48], [332, 6], [342, 116], [356, 208], [396, 206], [420, 60], [424, -150], [392, -200], [398, -258], [446, -290], [498, -268], [516, -214],
                   [488, -172], [436, -176], [470, -208], [478, -150], [480, 60], [488, 196], [560, 204], [590, 232], [520, 262], [430, 236], [340, 268], [250, 240], [150, 272], [50, 242],
                   [-60, 274], [-170, 244], [-290, 278], [-400, 246], [-520, 272]];
  const oneScale = isTall ? width / 1220 : 1.3;
  const oneAt = (share) => [width / 2 + share[0] * oneScale, height * (isTall ? 0.48 : 0.47) + share[1] * oneScale * (isTall ? 1.3 : 1)];
  const oneList = oneLine.map(oneAt);
  const oneLengths = oneList.map((spot, number) => (number ? Math.hypot(spot[0] - oneList[number - 1][0], spot[1] - oneList[number - 1][1]) : 0));
  const oneWhole = oneLengths.reduce((sum, long) => sum + long, 0);
  // Done two seconds before the part ends, so the embrace is seen whole
  const oneShare = (t) => clamp((t - calm.from - 0.2) / (calm.to - calm.from - 2.2));
  function tipAt(t) {
    let rest = oneShare(t) * oneWhole;
    for (let number = 1; number < oneList.length; number += 1) {
      if (rest <= oneLengths[number]) return [0, 1].map((axis) => mix(oneList[number - 1][axis], oneList[number][axis], rest / oneLengths[number]));
      rest -= oneLengths[number];
    }
    return oneList.at(-1);
  }

  // 6. The page as it lies there at a moment. `hide` leaves out what stands up or is drawn by an event
  function drawPage(context, t, {theme, hide = {}, mapCrowd = null, extra = null} = {}) {
    const look = THEMES[theme];
    const section = sectionAt(t);
    const heard = song.at(t);
    context.drawImage(paperOf(theme), 0, 0, width, height);
    const pen = (seed, more = {}) => buildPen(context, {style: look.pen, colour: look.ink, width: 6, seed, time: t, ...more});
    const rope = {ground, width, bass: heard.bass, kick: heard.kick};
    if (!hide.equalizer) {
      drawEqualizer(pen(11), song, t, {left: width * 0.04, right: width * 0.96, base: height * 0.968, tall: height * (isTall ? 0.15 : 0.18), kind: section.kind, colours: look.bars});
    }
    if (!hide.corners) {
      const corner = pen(23);
      corner.hatch([[0, 0], [150, 0], [96, 40], [0, 150]], {gap: 17, width: 3, colour: look.colours[1]});
      corner.hatch([[width, 0], [width - 190, 0], [width - 80, 60], [width, 130]], {gap: 21, width: 3, colour: look.colours[2], angle: 0.8});
      scribble(corner, width - 230, 30 + (section.kind % 3) * 12, 26, section.kind * 5 + 1, look.ink);
      scribble(corner, 120, height * 0.022, 18, section.kind * 9 + 2, look.ink);
    }
    if (!hide.crowd) {
      for (const slot of slots.filter((one) => one.born <= t).sort((one, two) => one.y - two.y)) {
        const moved = mapCrowd ? mapCrowd(slot) : {};
        if (moved) drawCrowdOne(context, slot, t, theme, moved);
      }
    }
    if (!hide.rope) drawRope(pen(31), t, rope, look.bars[1]);
    const beat = beatAt(t);
    if (!hide.notes && t > 4) {
      // Notes that float up from the two, a new one each beat
      const note = pen(41);
      for (let back = 0; back < 5; back += 1) {
        const born = Math.floor(beat) - back;
        const age = beat - born;
        const side = born % 2 ? 1 : -1;
        const x = width / 2 + side * (50 + chanceOf(born, 3) * 90) + Math.sin(age * 2 + born) * 22;
        const y = ground - 250 - age * 58 - chanceOf(born, 5) * 60;
        if (born > 6 && age < 4.6) drawNote(note, x, y, 0.75 + chanceOf(born, 7) * 0.5 + (age < 0.3 ? 0.5 * (0.3 - age) : 0), look.colours[born % 6], side * 0.3);
      }
    }
    extra?.(context, pen);
    if (!hide.leads) {
      for (const lead of leadsAt(t)) {
        const y = ropeAt(lead.x, t, rope);
        context.save();
        context.globalAlpha = 0.16;
        context.fillStyle = "#3a2a10";
        context.beginPath();
        context.ellipse(lead.x + 30, y + 8, 110 * size, 17 * size, 0, 0, 7);
        context.fill();
        context.restore();
        drawLead(pen(lead.who === "he" ? 51 : 61, {width: 6}), lead.who, lead.pose, {x: lead.x, y, size, look: {ink: look.ink, ...look.figure}});
      }
    }
  }

  return {width, height, size, ground, isTall, pulse, beatAt, timeOfBeat, parts, most, calm, sections, sectionAt, chorusList, isChorus, lastFrom, leadsAt, slots, spriteOf, SPRITE, drawCrowdOne, paperOf, drawPage, tipAt, oneList, oneShare};
}
