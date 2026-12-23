// "doodle" for "Two Left Feet": a sketchbook on a desk. The two are drawn by hand and dance through the whole song on changing papers,
// a crowd joins them bar by bar, in the choruses they stand up from the page, and at the end the book shuts.
import * as THREE from "three";
import {buildPen, round} from "../kit/doodle-pen.js";
import {MOVE, drawLead, readPose} from "../kit/doodle-leads.js";
import {THEMES, buildCanvas, ropeAt} from "../kit/doodle-paper.js";
import {buildStory} from "../kit/doodle-page.js";
import {buildDesk, buildStandee, textureOf} from "../kit/doodle-desk.js";
import {buildEvents, findEvents} from "../kit/doodle-events.js";
import {clamp, mix, smooth} from "../kit/song.js";

const PAGE_PIXELS = 2048;
const HIGH_MOVES = [MOVE.jump, MOVE.kick, MOVE.cartwheel];

export function buildDoodle({renderer, song, random}) {
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const story = buildStory(song, isTall, random);
  const {width, height} = story;
  const world = (x, y, up = 0) => new THREE.Vector3((x - width / 2) / 100, up, (y - height / 2) / 100);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#3b2416");
  const camera = new THREE.PerspectiveCamera(32, size.x / size.y, 0.2, 200);
  renderer.shadowMap.enabled = true;
  const desk = buildDesk(scene, story);

  const pageCanvas = buildCanvas(PAGE_PIXELS, PAGE_PIXELS);
  const pageContext = pageCanvas.getContext("2d");
  const pageTexture = textureOf(pageCanvas);
  const flat = new THREE.PlaneGeometry(1, 1);
  flat.rotateX(-Math.PI / 2);
  const page = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({map: pageTexture, toneMapped: false}));
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(width / 100, height / 100), new THREE.ShadowMaterial({opacity: 0.25, depthWrite: false}));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = 0.006;
  catcher.receiveShadow = true;
  scene.add(page, catcher);

  // 1. What stands up in a chorus: the two, and a dozen of the crowd
  const leadBox = 540;
  const standing = ["he", "she"].map(() => buildStandee(scene, {pixels: [760, 760], size: [(leadBox * story.size) / 100, (leadBox * story.size) / 100], foot: 0.9}));
  const friends = Array.from({length: 14}, () => buildStandee(scene, {pixels: [300, 440], size: [2.1, 3.08], foot: 0.95, rimWide: 5}));
  const friendSlots = story.slots.filter((slot) => slot.layer === 0 && (slot.y < height * 0.45 || Math.abs(slot.x - width / 2) > width * 0.32)).sort((one, two) => one.born - two.born);

  // 2. The page that turns over when the paper changes
  const turnGeometry = new THREE.PlaneGeometry(1, 1, 48, 1);
  const turnCanvas = buildCanvas(1024, 1024);
  const turnTexture = textureOf(turnCanvas);
  const turning = new THREE.Mesh(turnGeometry, new THREE.MeshBasicMaterial({map: turnTexture, side: THREE.DoubleSide, toneMapped: false}));
  turning.castShadow = true;
  turning.frustumCulled = false;
  scene.add(turning);
  let turnShows = -1;
  function turnPage(t) {
    const place = story.sections.indexOf(story.sectionAt(t));
    const age = t - story.sections[place].t;
    turning.visible = place > 0 && age < 0.55;
    if (!turning.visible) return;
    if (turnShows !== place) {
      turnShows = place;
      const context = turnCanvas.getContext("2d");
      context.setTransform(1024 / width, 0, 0, 1024 / height, 0, 0);
      story.drawPage(context, story.sections[place].t - 0.02, {theme: story.sections[place - 1].theme});
      turnTexture.needsUpdate = true;
    }
    const share = smooth(0, 0.55, age);
    const [w, h] = [width / 100, height / 100];
    const spot = turnGeometry.attributes.position;
    const uv = turnGeometry.attributes.uv;
    const long = isTall ? h : w;
    for (let number = 0; number < spot.count; number += 1) {
      const u = (number % 49) / 48;
      const side = number < 49 ? 0 : 1;
      let [at, up] = [0, 0.02];
      for (let step = 0; step < Math.round(u * 48); step += 1) {
        const angle = clamp(share * Math.PI * 1.35 - (1 - step / 48) * 1.1 * (1 - share), 0, Math.PI);
        at += (Math.cos(angle) * long) / 48;
        up += (Math.sin(angle) * long) / 48;
      }
      if (isTall) {
        spot.setXYZ(number, (side - 0.5) * w, up, -h / 2 + at);
        uv.setXY(number, side, 1 - u);
      } else {
        spot.setXYZ(number, -w / 2 + at, up, (side - 0.5) * h);
        uv.setXY(number, u, 1 - side);
      }
    }
    spot.needsUpdate = uv.needsUpdate = true;
  }

  // 3. A torn hole a pen has poked, to look through
  const holeShape = new THREE.Shape([[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([x, y]) => new THREE.Vector2(x, y)));
  const torn = new THREE.Path(Array.from({length: 48}, (_, number) => {
    const reach = 0.93 + (number % 2) * 0.07 + Math.sin(number * 2.3) * 0.04;
    return new THREE.Vector2(Math.cos(-(number / 48) * Math.PI * 2) * reach, Math.sin(-(number / 48) * Math.PI * 2) * reach);
  }));
  holeShape.holes.push(torn);
  const peephole = new THREE.Group();
  const holeRim = new THREE.Mesh(new THREE.ShapeGeometry(holeShape), new THREE.MeshBasicMaterial({color: "#f1e9d6", depthTest: false, toneMapped: false}));
  const holeEdge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(torn.getPoints()), new THREE.LineBasicMaterial({color: "#7a6a4c", depthTest: false}));
  holeRim.renderOrder = 8;
  holeEdge.renderOrder = 9;
  peephole.add(holeRim, holeEdge);
  camera.add(peephole);
  scene.add(camera);

  // 4. The small one that looks out of the shut book
  const peeker = buildStandee(scene, {pixels: [320, 320], size: [1.7, 1.7], foot: 0.92, rimWide: 6});

  // 5. The camera: where it looks on the page (in the page's pixels), how much it takes in, and from how high
  function aim({x, y, wide, tall = 0, high = 60, turn = 0, up = 0}) {
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const elevation = THREE.MathUtils.degToRad(high);
    const far = Math.max(wide / 100 / (2 * half * camera.aspect), (tall / 100) * Math.sin(elevation) / (2 * half));
    const target = world(x, y, up);
    camera.position.set(target.x + far * Math.cos(elevation) * Math.sin(turn), target.y + far * Math.sin(elevation), target.z + far * Math.cos(elevation) * Math.cos(turn));
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }

  // The part of the page the camera sees: only that is drawn, so a close view stays sharp
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  function seenRect() {
    let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const sx of [-1.04, 0, 1.04]) {
      for (const sy of [-1.04, 0, 1.04]) {
        ray.setFromCamera(new THREE.Vector2(sx, sy), camera);
        const found = ray.ray.intersectPlane(ground, hit);
        const [x, y] = found ? [hit.x * 100 + width / 2, hit.z * 100 + height / 2] : [sx * 1e5, -1e5];
        [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
      }
    }
    [left, right, top, bottom] = [clamp(left, 0, width - 40), clamp(right, 40, width), clamp(top, 0, height - 40), clamp(bottom, 40, height)];

    return {x: left, y: top, w: Math.max(40, right - left), h: Math.max(40, bottom - top)};
  }

  const whole = {x: width / 2, y: height / 2, wide: width * (isTall ? 1.02 : 1.08), tall: height * 1.08, high: isTall ? 76 : 66};

  function shotAt(t, heard) {
    const beat = story.beatAt(t);
    const block = Math.floor(beat / 8);
    const share = (beat - block * 8) / 8;
    const [he, she] = story.leadsAt(t);
    const mid = (he.x + she.x) / 2;
    const chorus = story.isChorus(t);
    const list = chorus ? ["low", "duo", "above", "low", "whole", "foot"] : ["duo", "crowd", "whole", "foot", "hole", "above", "low", "crowd"];
    let name = list[block % list.length];
    if (t < 16 && ["crowd", "low"].includes(name)) name = "duo";
    // A jump, a kick or a cartwheel is never shown in a view that cuts the two
    if (["crowd", "foot"].includes(name) && [he, she].some((lead) => HIGH_MOVES.includes(lead.move))) name = "duo";
    const turn = (block % 2 ? 1 : -1) * (0.09 - share * 0.14);
    const push = 1 - share * 0.07;
    const shots = {
      whole: {...whole, high: (isTall ? 70 : 58) + share * 8, turn},
      duo: {x: mid, y: story.ground - (chorus ? 215 : 190) * story.size, wide: (isTall ? 860 : 1040) * story.size * (chorus ? 0.88 : 0.77) * push, tall: (chorus ? 640 : 480) * story.size, high: 55, turn},
      foot: {x: he.x + 60 * story.size, y: story.ground - 70, wide: (isTall ? 480 : 600) * push, high: 40 + share * 8, turn: turn * 2.4},
      low: {x: mid, y: story.ground - (chorus ? 210 : 90) - (isTall ? 120 : 0), wide: width * (isTall ? 0.84 : 0.86) * push, high: (isTall ? 46 : 27) + share * 7, turn: turn * 1.8, up: chorus ? 1 : 0},
      crowd: {x: width * mix(block % 2 ? 0.72 : 0.28, block % 2 ? 0.28 : 0.72, share), y: height * 0.2, wide: isTall ? 640 : 780, high: 52, turn: turn * 1.5},
      above: {...whole, wide: width * (isTall ? 1.18 : 1.55) * push, tall: height * (isTall ? 1.16 : 1.3), high: 82, turn: turn * 2},
      hole: {x: mid, y: story.ground - 190 * story.size, wide: (isTall ? 920 : 1300) * push, high: 62, turn},
    };

    return {name, share, ...shots[name]};
  }

  // The corners of the room a figure needs: its width, and its height with the leaps of its move
  function leadCorners(visibleOnly) {
    const corners = [];
    for (const standee of standing) {
      if (!standee.group.visible) continue;
      standee.group.updateMatrixWorld(true);
      for (const x of [-190, 190]) for (const y of [0, 450]) corners.push(new THREE.Vector3((x * story.size) / 100, (y * story.size) / 100, 0).applyMatrix4(standee.group.matrixWorld));
    }
    return visibleOnly ?? corners;
  }

  // Moves the camera up or back just so far that every corner lies inside the frame, with room above
  function keepWhole(corners, margin = 0.94) {
    if (!corners.length) return;
    camera.updateMatrixWorld();
    const tall = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const seen = corners.map((corner) => corner.clone().setY(Math.max(0, corner.y)).applyMatrix4(camera.matrixWorldInverse));
    const [top, bottom] = [margin - 0.04, margin + 0.02];
    let back = Math.max(0, ...seen.map((spot) => Math.abs(spot.x) / (tall * camera.aspect * margin) + spot.z));
    const lowest = () => Math.max(...seen.map((spot) => spot.y - top * tall * (back - spot.z)));
    const highest = () => Math.min(...seen.map((spot) => spot.y + bottom * tall * (back - spot.z)));
    back += Math.max(0, lowest() - highest()) / ((top + bottom) * tall);
    camera.translateY(clamp(0, lowest(), highest()));
    camera.translateZ(back);
    camera.updateMatrixWorld();
  }

  // 6. The pencil draws the two, and first gets one of them wrong
  function drawBirth(context, t, theme) {
    const look = THEMES[theme];
    const leads = story.leadsAt(3.6);
    let tip = null;
    const penFor = (seed, from, to, draw) => {
      if (t < from) return;
      const make = (upTo) => buildPen(context, {style: look.pen, colour: look.ink, width: 6, seed, time: t, upTo});
      const share = clamp((t - from) / (to - from));
      const dry = make(0);
      context.save();
      context.globalAlpha = 0;
      draw(dry);
      context.restore();
      const pen = make(share >= 1 ? Infinity : share * (dry.count + 1));
      draw(pen);
      if (share < 1) tip = pen.tip;
    };
    const wrongX = isTall ? width * 0.3 : width * 0.17;
    const wrongY = isTall ? height * 0.27 : height * 0.33;
    if (t < 16) {
      penFor(7, 3.6, 4.5, (pen) => {
        pen.line(round(wrongX, wrongY, 62, 88, {seed: 21, lumps: 0.1}), {width: 6});
        pen.dot(wrongX - 18, wrongY - 24, 9);
        pen.line([[wrongX - 20, wrongY + 86], [wrongX - 34, wrongY + 150], [wrongX - 70, wrongY + 148]], {width: 6});
      });
      penFor(9, 4.6, 5.1, (pen) => pen.line([[wrongX - 90, wrongY - 80], [wrongX + 80, wrongY - 40], [wrongX - 80, wrongY + 10], [wrongX + 90, wrongY + 50], [wrongX - 70, wrongY + 110], [wrongX + 60, wrongY + 140]], {width: 9, colour: look.colours[0], sharp: true}));
    }
    leads.forEach((lead, place) => {
      const pose = readPose(0.6, MOVE.step);
      penFor(51 + place * 10, place ? 7.2 : 5.1, place ? 9.4 : 7.2, (pen) => drawLead(pen, lead.who, pose, {x: lead.x, y: story.ground, size: story.size, look: {ink: look.ink, ...look.figure}}));
    });

    return tip;
  }

  function lamplight(context, dim) {
    context.save();
    context.globalCompositeOperation = "multiply";
    const glow = context.createRadialGradient(width * 0.28, height * 0.22, width * 0.15, width * 0.4, height * 0.4, Math.hypot(width, height) * 0.72);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.55, "#fdf0da");
    glow.addColorStop(1, "#d3b793");
    context.fillStyle = glow;
    context.fillRect(-width, -height, width * 3, height * 3);
    if (dim > 0) {
      context.fillStyle = `rgb(${Math.round(255 - 130 * dim)},${Math.round(255 - 150 * dim)},${Math.round(255 - 135 * dim)})`;
      context.fillRect(-width, -height, width * 3, height * 3);
    }
    context.restore();
  }

  // One of the two painted on a sheet of cut paper
  function paintLead(standee, lead, place, theme, t) {
    const look = THEMES[theme];
    standee.paint((context, [wide]) => {
      const scale = wide / leadBox;
      context.scale(scale, scale);
      const pen = buildPen(context, {style: look.pen, colour: theme === "kraft" ? "#3a2416" : look.ink, width: 6.5, seed: 51 + place * 10, time: t});
      // A cut-out never turns fully edge-on, where it would be a sliver
      const pose = {...lead.pose, turn: Math.sign(lead.pose.turn || 1) * Math.max(0.78, Math.abs(lead.pose.turn))};
      drawLead(pen, lead.who, pose, {x: leadBox / 2 - pose.x * 0.4, y: leadBox * 0.9, size: 1, look: {ink: pen.colour, ...look.figure}});
    }, look.pen === "gel" ? "#20204a" : "#fffdf6");
  }

  function placeStandees(t, rise, turn, high) {
    const heard = song.at(t);
    const theme = story.sectionAt(t).theme;
    const rope = {ground: story.ground, width, bass: heard.bass, kick: heard.kick};
    // Seen from above they lean far back, so they never shrink to slivers
    const upright = Math.min(Math.PI / 2 - 0.1, Math.PI / 2 - THREE.MathUtils.degToRad(high) * 0.78);
    const lean = -Math.PI / 2 + rise * upright;
    story.leadsAt(t).forEach((lead, place) => {
      const standee = standing[place];
      standee.group.visible = rise > 0.01;
      if (rise <= 0.01) return;
      paintLead(standee, lead, place, theme, t);
      standee.group.position.copy(world(lead.x, ropeAt(lead.x, t, rope), 0.03));
      standee.group.rotation.set(lean, turn * 0.6, Math.sin(story.beatAt(t) * Math.PI) * 0.03, "YXZ");
    });
    let number = 0;
    for (const slot of friendSlots) {
      if (number >= friends.length || slot.born > t - 1 || rise <= 0.01) break;
      const standee = friends[number];
      const own = clamp((rise - number * 0.025) / 0.65);
      const beat = story.beatAt(t) + (number % 2) * 0.5;
      const share = beat - Math.floor(beat);
      standee.paint((context, [wide, tall]) => {
        const sprite = story.spriteOf(slot.place, theme === "kraft" ? "school" : theme, Math.floor(t * 8) % 3, Math.floor(share * 4));
        context.drawImage(sprite, wide / 2 - (story.SPRITE.x * 1.35), tall * 0.95 - story.SPRITE.y * 1.35, story.SPRITE.width * 1.35, story.SPRITE.height * 1.35);
      }, theme === "black" ? "#20204a" : "#fffdf6");
      standee.group.visible = true;
      standee.group.position.copy(world(slot.x, slot.y, 0.03 + Math.sin(share * Math.PI) * 0.22 * own));
      standee.group.rotation.set(-Math.PI / 2 + own * upright, turn * 0.6, Math.sin((Math.floor(beat) + share) * Math.PI + number) * 0.1, "YXZ");
      standee.group.scale.setScalar(slot.size);
      number += 1;
    }
    for (let rest = number; rest < friends.length; rest += 1) friends[rest].group.visible = false;

    return new Set(friendSlots.slice(0, number).map((slot) => slot.place));
  }

  const eventList = findEvents(story, song, random);
  const events = buildEvents({scene, camera, story, song, desk, world, aim, standing, paintLead, lamplight});

  function draw(t) {
    const heard = song.at(t);
    const event = eventList.find((one) => t >= one.from && t < one.to);
    const keptTone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    const section = story.sectionAt(t);
    const beat = story.beatAt(t);
    const isCalm = t >= story.calm.from && t < story.calm.to;
    const span = story.chorusList.find((one) => t >= one.from && t < one.to && one.to - one.from > 6);
    const rise = span ? smooth(span.from + 0.5, span.from + 2.2, t) - smooth(span.to - 0.7, span.to, t) : 0;
    const end = song.seconds - 6.8;
    const dim = smooth(end, end + 2, t) * 0.62;
    const closing = smooth(end + 1.6, end + 3.2, t);

    // The camera
    let shot = shotAt(t, heard);
    let tipPage = null;
    if (t < 3.6) {
      const out = smooth(0.4, 3.4, t);
      shot = {name: "open", x: width * 0.5, y: mix(height * 0.43, height * 0.5, out), wide: mix(width * (isTall ? 0.86 : 0.7), whole.wide * 1.15, out), high: mix(74, 62, out), turn: mix(-0.14, 0.04, out)};
    } else if (t < 9.6) {
      const [he, she] = story.leadsAt(3.6);
      const across = smooth(6.6, 7.8, t);
      const out = smooth(8.8, 9.6, t);
      const start = smooth(3.6, 5, t);
      shot = {name: "birth", x: mix(mix(mix(width * 0.2, he.x, start), she.x, across), width / 2, out), y: story.ground - 170 * story.size - (1 - start) * 100, wide: mix(isTall ? 760 : 920, whole.wide, out), high: mix(52, 62, out), turn: mix(-0.1, 0.1, smooth(3.6, 9.6, t))};
    } else if (isCalm) {
      const [x, y] = story.tipAt(t);
      const out = smooth(story.calm.to - 3, story.calm.to - 0.8, t);
      shot = {name: "line", x: mix(mix(x, width / 2, 0.25), width / 2, out), y: mix(y, height / 2, out), wide: mix(isTall ? 620 : 800, whole.wide, out), high: mix(54, 70, out), turn: Math.sin(t * 0.5) * 0.1};
    } else if (t >= end) {
      const near = smooth(end + 3.4, end + 5.4, t);
      shot = {name: "end", x: mix(width / 2, width * 0.53, near), y: mix(height / 2, height * (isTall ? 0.76 : 0.74), near), wide: mix(mix(shot.wide, whole.wide * 1.2, smooth(end, end + 1.6, t)), width * (isTall ? 1.02 : 0.9), near), high: mix(56, 38, near), turn: mix(0, -0.1, near)};
    }
    aim(shot);
    // An event places the camera itself and draws the page its own way
    let hidden = null;
    if (!event) hidden = placeStandees(t, rise, shot.turn ?? 0, shot.high);
    else friends.forEach((friend) => (friend.group.visible = false));
    const staged = events.show(event, t);
    camera.position.x += Math.sin(t * 47) * heard.kick * 0.018;
    camera.position.y += Math.cos(t * 39) * heard.kick * 0.012;
    camera.updateMatrixWorld();
    // The two stay whole
    if (event) keepWhole(staged.keep ?? leadCorners());
    else if (!["open", "birth", "line", "end", "crowd", "foot"].includes(shot.name)) {
      const flatCorners = () => story.leadsAt(t).flatMap((lead) => [-190, 190].flatMap((x) => [0, 450].map((y) => world(lead.x + x * story.size, story.ground - y * story.size))));
      keepWhole(rise > 0.01 ? leadCorners() : flatCorners(), shot.name === "hole" ? 0.74 : 0.94);
    }

    // The page
    const rect = seenRect();
    const theme = section.theme;
    pageContext.setTransform(PAGE_PIXELS / rect.w, 0, 0, PAGE_PIXELS / rect.h, (-rect.x * PAGE_PIXELS) / rect.w, (-rect.y * PAGE_PIXELS) / rect.h);
    pageContext.lineJoin = pageContext.lineCap = "round";
    const born = t < 9.6;
    if (staged) staged.page(pageContext);
    else if (isCalm) {
      story.drawPage(pageContext, t, {theme, hide: {leads: true, crowd: true, rope: true, notes: true}});
      const pen = buildPen(pageContext, {style: THEMES[theme].pen, colour: THEMES[theme].ink, width: 8, seed: 5, time: t});
      pen.line(story.oneList, {drawn: story.oneShare(t)});
      tipPage = story.oneShare(t) < 1 ? story.tipAt(t) : null;
    } else {
      story.drawPage(pageContext, t, {theme, hide: {leads: born || rise > 0.01, rope: born, notes: born || t >= end}, mapCrowd: rise > 0.01 ? (slot) => (hidden.has(slot.place) ? null : {}) : null});
      if (born && t >= 3.6) {
        const tip = drawBirth(pageContext, t, theme);
        if (tip) tipPage = [(tip[0] / PAGE_PIXELS) * rect.w + rect.x, (tip[1] / PAGE_PIXELS) * rect.h + rect.y];
      }
    }
    lamplight(pageContext, dim);
    pageTexture.needsUpdate = true;
    page.scale.set(rect.w / 100, 1, rect.h / 100);
    page.position.copy(world(rect.x + rect.w / 2, rect.y + rect.h / 2));
    turnPage(t);
    if (event) turning.visible = false;

    // The desk and what lies and stands on it
    desk.setCover(t < end ? smooth(2.1, 3.5, t) : 1 - closing);
    desk.writing.visible = Boolean(tipPage);
    if (tipPage) {
      desk.writing.position.copy(world(...tipPage, 0.02));
      desk.writing.rotation.set(0.5, 0, -0.55 + Math.sin(t * 17) * 0.05);
    }
    desk.lamp.intensity = 1.9 * (1 - dim * 0.8);
    desk.ambient.intensity = 1.7 * (1 - dim * 0.55);
    desk.bulb.material.color.set("#ffedb8").multiplyScalar(1 - dim * 1.2);
    desk.setDim(dim);
    desk.setChalk(Math.floor(t * 8), true, dim);
    peephole.visible = shot.name === "hole" && !event;
    if (peephole.visible) {
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const open = 1 + smooth(0.75, 1, shot.share) * 2.4 + heard.kick * 0.04;
      peephole.position.set(0, 0, -1);
      peephole.scale.set(half * camera.aspect * 0.98 * open, half * 0.98 * open, 1);
      peephole.rotation.z = Math.sin(t * 0.9) * 0.05;
    }
    peeker.group.visible = t > end + 3.6;
    if (peeker.group.visible) {
      const out = smooth(end + 3.6, end + 4.3, t);
      const share = beat - Math.floor(beat);
      peeker.paint((context) => {
        const pen = buildPen(context, {colour: "#1d2f9e", width: 8, seed: 71, time: t});
        const body = round(160, 168, 66, 84, {seed: 6, lumps: 0.05});
        pen.fill(body, "#ffd23f");
        pen.line(body);
        for (const x of [136, 184]) {
          if (share < 0.12) pen.line([[x - 12, 146], [x + 12, 146]]);
          else pen.dot(x + Math.sin(t * 1.3) * 4, 144, 11);
        }
        pen.line([[140, 180], [162, 194], [188, 176]]);
        const tap = Math.max(0, Math.sin(share * Math.PI * 2)) * 34;
        pen.line([[134, 244], [126, 272], [112, 290]]);
        pen.line([[96, 293], [128, 292]], {width: 16});
        pen.line([[188, 244], [198, 270], [212, 288 - tap]]);
        pen.line([[208, 290 - tap], [252, 290 - tap * 1.6]], {width: 16});
        for (const x of [70, 252]) if (share < 0.3) pen.line([[x, 90], [x + (x < 160 ? -26 : 26), 66]], {width: 6});
      });
      peeker.group.scale.setScalar(1.5);
      peeker.group.position.copy(world(width * 0.56, height + 30, mix(-2.6, -0.62, out)));
      peeker.group.rotation.set(-0.12, 0, Math.sin(beat * Math.PI) * 0.06);
    }

    renderer.render(scene, camera);
    renderer.toneMapping = keptTone;
  }

  // Every paper, picture and page is made before the first frame: the events' own, then one look at each part of the song
  events.prepare(renderer);
  const rehearsal = [8, 31, (story.calm.from + story.calm.to) / 2, song.seconds - 2, ...story.sections.map((one) => one.t + 0.1),
                     ...eventList.flatMap((one) => [0.02, 0.2, 0.4, 0.6, 0.9].map((u) => mix(one.from, one.to, u)))];
  rehearsal.forEach(draw);

  const seconds = (value) => +value.toFixed(1);
  const plan = {events: eventList.map((one) => [one.name, seconds(one.from), seconds(one.to)]), sections:story.sections.map((one) => [seconds(one.t), one.theme]), calm: [story.calm.from, story.calm.to], choruses: story.chorusList.map((one) => [seconds(one.from), seconds(one.to)]), crowd: story.slots.filter((slot) => Number.isFinite(slot.born)).length};

  return {draw, plan};
}
