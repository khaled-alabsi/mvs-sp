// Seven spinning tops as large as houses, and all they touch becomes a spiral. They stand, lean, circle, clash and stagger on a workbench, a
// salt desert, a black lake, a stone arena, a table of green cloth, a snow field and the inside of a shell; where a foot runs, the ground draws
// its spiral. The rings of the broadest top and a circle of curled shavings are the equalizer. In the loudest parts they pile into one tower,
// drill through the world, or fling their light into a galaxy, and each of these leaves its mark on every sky after it.
import * as THREE from "three";
import {buildEnvironment, buildGlow, buildPipeline, buildPoints, buildSky, mesh, TAU} from "../kit/tops-common.js";
import {buildDrill, buildGalaxy, buildTower} from "../kit/tops-events.js";
import {buildGuests} from "../kit/tops-guests.js";
import {buildCurlGeometry, buildCurls, buildGround,buildThings, LANDS, MOST_SPOTS} from "../kit/tops-lands.js";
import {buildTop, radiusAt, TOP_KINDS, topSize} from "../kit/tops-top.js";
import {buildRandom, clamp, mix, smooth} from "../kit/song.js";

// What this song shows: from which second (moved to the nearest beat), on which land, and what happens there
const PROGRAM = [
  [0, "bench", "open"], [5.4, "bench", "run"], [9.7, "bench", "axis"], [13.9, "bench", "clash"], [19.6, "bench", "spirals"],
  [26, "salt", "rose"], [30.8, "salt", "rings"], [35.8, "salt", "foot"],
  [40.6, "lake", "stagger"], [44, "lake", "rings"], [47.4, "lake", "glass"], [53, "arena", "round"], [59, "arena", "clash"],
  [66, "arena", "run"],                                                    // shown only when no event takes it
  [72.8, "arena", "spirals"], [74.5, "table", "sleep"], [83, "table", "paw"],
  [88, "snow", "draw"], [94, "snow", "ladybird"], [99.5, "snow", "spirals"], [106, "snow", "rings"],
  [113.5, "shell", "stagger"], [118.7, "shell", "clash"], [123.4, "shell", "glass"],
  [128.4, "arena", "lie"], [134.2, "arena", "sidelong"], [139.6, "arena", "nudge"], [145.4, "arena", "rise"],
  [151, "salt", "spirals"], [157, "shell", "rings"],                        // shown only when no event takes them
  [163.6, "lake", "round"], [168.5, "table", "end"],
];

// the colour of the shavings that are the second equalizer, per land: low and high
const RING_COLOURS = {bench: [0xd87820, 0xffe890], salt: [0xff5070, 0xffd8a0], lake: [0x20c0d0, 0xff60c0], arena: [0xe04820, 0xffd060],
  table: [0x20a060, 0xffd070], snow: [0x3070ff, 0x60ffb0], shell: [0xd050a0, 0x80e0ff]};

export function buildTops({renderer, song, random, study}) {
  renderer.shadowMap.enabled = false;
  const size = renderer.getSize(new THREE.Vector2());
  const isTall = size.y > size.x;
  const aspect = size.x / size.y;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 1400);
  const sky = buildSky();
  scene.add(sky);
  scene.environment = buildEnvironment(renderer);
  scene.fog = new THREE.Fog(0x000000, 80, 250);
  const key = new THREE.DirectionalLight(0xffffff, 3), fill = new THREE.DirectionalLight(0xffffff, 1.4), hemi = new THREE.HemisphereLight(0xffffff, 0x302018, 0.8);
  scene.add(key, fill, hemi);

  const ground = buildGround();
  ground.renderOrder = -5;
  scene.add(ground);
  const things = buildThings(buildRandom(29));
  for (const group of Object.values(things)) scene.add(group);

  // ---- the seven, and their mirror images in the lake ----
  const tops = Object.fromEntries(TOP_KINDS.map((kind) => [kind, buildTop(kind)]));
  const mirrorList = TOP_KINDS.map((kind) => {
    const holder = new THREE.Group();
    holder.scale.y = -1;
    const twin = tops[kind].clone(true);
    holder.add(twin);
    scene.add(tops[kind], holder);
    return {top: tops[kind], holder, twin};
  });
  const sizes = Object.fromEntries(TOP_KINDS.map((kind) => [kind, topSize(kind)]));
  // how far a top leans when it lies on its side, its point still on the ground
  const lying = Object.fromEntries(TOP_KINDS.map((kind) => {
    let widest = 0;
    for (let k = 3; k <= 100; k += 1) {
      const high = k / 100 * sizes[kind].height;
      widest = Math.max(widest, Math.atan2(radiusAt(kind, high), high));
    }
    return [kind, Math.PI / 2 - widest];
  }));

  // the rings of the broadest top: 64 bands from its foot to its crown
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.0055, 6, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial(), 64);
  rings.frustumCulled = false;
  tops.broad.add(rings);
  const ringCurls = buildCurls(64, {glows: true, geometry: buildCurlGeometry({turns: 3.4, wide: 0.17, taper: 0.5})});
  const chips = buildCurls(140);
  const dots = buildPoints(7200);
  scene.add(ringCurls, chips, dots);
  const droplet = mesh(new THREE.SphereGeometry(0.2, 32, 20), new THREE.MeshPhysicalMaterial({color: 0xcfe8ff, roughness: 0.02, metalness: 0.4, clearcoat: 1, envMapIntensity: 3}));
  const dropGlow = buildGlow(0xfff0d0, 1.3, 0.8);
  scene.add(droplet, dropGlow);
  const guests = buildGuests();
  scene.add(guests.group);

  const events = {tower: buildTower(tops), drill: buildDrill(tops), galaxy: buildGalaxy(tops)};
  for (const event of Object.values(events)) scene.add(event.group);
  const pipeline = buildPipeline(renderer, scene, camera);

  // ---- time ----
  const pulseList = song.buildPulse();
  const beatNumber = (t) => {
    let low = 0, high = pulseList.length;
    while (low < high) { const middle = (low + high) >> 1; if (pulseList[middle].t <= t) low = middle + 1; else high = middle; }
    return low - 1;
  };
  const beatAt = (t) => {
    const number = beatNumber(t);
    const start = pulseList[number]?.t ?? 0;
    const end = pulseList[number + 1]?.t ?? start + 0.418;
    const power = pulseList[number]?.s ?? 0.3;
    const age = number < 0 ? 9 : t - start;
    return {number, share: clamp((t - start) / (end - start)), age, power, hit: power * Math.exp(-age * 9)};
  };
  const onBeat = (t) => pulseList.reduce((best, pulse) => (Math.abs(pulse.t - t) < Math.abs(best - t) ? pulse.t : best), 0);
  const travelAt = (t) => song.read(song.travelled, t);

  // ---- the extreme events: one in each of the three long loud parts after the first, the last of them at the climax ----
  const spanList = song.findExtremeSpans(0.8).filter((span) => span.to - span.from >= 13 && span.from > 42).slice(-3);
  const kindList = ["tower", "drill", "galaxy"].map((kind) => [random(), kind]).sort().map(([, kind]) => kind);
  const eventList = spanList.map((span, number) => {
    const to = onBeat(span.to - 1.5);
    return {kind: kindList[number], from: onBeat(Math.max(span.from, to - 12.6)), to};
  });

  const planList = PROGRAM.map(([from, land, view]) => ({from: from ? onBeat(from) : 0, land, view}));
  const free = planList.filter((entry) => !eventList.some((event) => entry.from >= event.from - 1.2 && entry.from < event.to - 0.3));
  for (const event of eventList) {
    const before = planList.findLast((entry) => entry.from <= event.from);
    free.push({from: event.from, land: before.land, view: "event", event});
    const under = planList.findLast((entry) => entry.from <= event.to + 0.3);
    const next = free.filter((entry) => entry.from >= event.to - 0.01).sort((one, two) => one.from - two.from)[0];
    if (under && (!next || next.from - event.to > 1.4)) free.push({...under, from: event.to});
  }
  const timeline = free.sort((one, two) => one.from - two.from);
  timeline.forEach((entry, number) => { entry.to = timeline[number + 1]?.from ?? song.seconds; });

  // ---- posing the tops ----
  const spotList = ground.uniforms.uSpot.value, shadeList = ground.uniforms.uShade.value;
  let spots = 0, shades = 0;
  const addSpot = (x, z, a, turned) => { if (spots < MOST_SPOTS && turned > 0) spotList[spots++].set(x, z, a, turned); };

  // one top: where its foot is, how it leans and which way, and how fast it spins (1 full speed, 0 still)
  function put(ctx, kind, x, z, {lean = 0.04, around = null, y = 0, speed = 1, face = null, glow = null, scale = 1, shift = null, spinAngle = 0} = {}) {
    const top = tops[kind];
    const {t, beat} = ctx;
    const order = TOP_KINDS.indexOf(kind);
    const way = around ?? t * (1.3 + order * 0.17) + order * 2;
    top.visible = true;
    top.position.set(x, y, z);
    top.scale.setScalar(scale);
    top.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(way), 0, -Math.sin(way)), lean);
    if (spinAngle) top.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spinAngle));
    // the engraved band runs backwards on the beat, and every other bar it stands still
    const stands = Math.floor(beat.number / 8) % 2 === 1;
    const band = stands ? order * 0.1 : -(beat.number * 0.014 + Math.min(0.55, beat.share) * 0.075);
    const fast = t * (0.7 + order * 0.06) + order * 0.21;
    const turned = shift ?? (face === null ? fast : face);
    top.set({shift: turned, band: speed < 0.3 ? turned : band, blur: 0.2 * smooth(0.05, 0.9, speed), glow: glow ?? speed * (0.12 + beat.hit * 0.85),
      strength: speed * (0.75 + beat.hit * 0.8), turn: t * 15 * speed + order, t});
    // the shadow of a top that lies is under its middle, not under its point
    const along = lean > 0.8 ? sizes[kind].height * scale * 0.55 : 0;
    if (shades < MOST_SPOTS && y > -1) shadeList[shades++].set(x + Math.sin(way) * along, z + Math.cos(way) * along, sizes[kind].radius * scale * (lean > 0.8 ? 1.2 : 1), y);
    return top;
  }

  // a top that runs a spiral about a centre, drawing it into the ground: returns where its foot is now
  function run(ctx, {cx = 0, cz = 0, a = 1, most = 12, turned = 4, rate = 0.55}) {
    const angle = turned + (travelAt(ctx.t) - travelAt(ctx.from)) * rate;
    const drawn = Math.min(angle, most / a);
    addSpot(cx, cz, a, drawn);
    const far = Math.min(a * angle, most);
    return [cx + Math.cos(angle) * far, cz + Math.sin(angle) * far, angle];
  }

  // shavings, sand or drops thrown from a running foot
  let chipCount = 0, dotCount = 0;
  const chipColour = new THREE.Color();
  function throwFrom(ctx, x, z, angle, colour, number = 22, force = 1) {
    const {t, beat} = ctx;
    for (let k = 0; k < number && chipCount < 140; k += 1) {
      const seed = (k * 0.618034 + chipCount * 0.137) % 1;
      const life = (t * (1.3 + seed) + seed * 7) % 1;
      const out = angle - 1.3 + (seed - 0.5) * 1.6;
      const far = 0.4 + life * (3 + seed * 5) * force;
      const tone = chipColour.set(colour).multiplyScalar(0.75 + seed * 0.5);
      const shrink = 1 - life * life;
      chips.set(chipCount++, x + Math.cos(out) * far, 0.15 + Math.sin(life * Math.PI) * (0.6 + seed * 1.8) * force * (1 + beat.hit), z + Math.sin(out) * far,
        (0.12 + seed * 0.2) * shrink, (0.2 + seed * 0.3) * shrink, seed * 9 + t * 7, seed * 5 + t * 5, seed * 3, tone);
    }
  }
  function dot(x, y, z, s, colour, shine) {
    if (dotCount < 7200) dots.set(dotCount++, x, y, z, s, colour.r * shine, colour.g * shine, colour.b * shine);
  }

  // two tops that strike each other on every second beat, jump apart with sparks and come back
  const spark = new THREE.Color();
  function clash(ctx, one, two, {cx = 0, cz = 0, axis = 0, gap = 5} = {}) {
    const {t, beat} = ctx;
    const hitNumber = beat.number - (((beat.number % 2) + 2) % 2);
    const age = t - (pulseList[hitNumber]?.t ?? 0);
    const next = pulseList[hitNumber + 2]?.t ?? (pulseList[hitNumber]?.t ?? 0) + 0.84;
    const share = clamp(age / Math.max(0.3, next - (pulseList[hitNumber]?.t ?? 0)));
    const apart = Math.pow(Math.max(0, Math.sin(share * Math.PI)), 0.75) * gap;
    const reach = (sizes[one].radius + sizes[two].radius) * 0.96 + apart;
    const dx = Math.cos(axis), dz = Math.sin(axis);
    const jolt = Math.exp(-age * 5);
    const turned = travelAt(t) * 0.12;
    const mx = cx + Math.cos(turned) * 1.5, mz = cz + Math.sin(turned) * 1.5;
    put(ctx, one, mx - dx * reach * 0.5, mz - dz * reach * 0.5, {lean: 0.06 + jolt * 0.24, around: Math.atan2(-dx, -dz) + Math.sin(age * 22) * jolt * 0.6});
    put(ctx, two, mx + dx * reach * 0.5, mz + dz * reach * 0.5, {lean: 0.06 + jolt * 0.3, around: Math.atan2(dx, dz) - Math.sin(age * 19) * jolt * 0.6});
    addSpot(mx - dx * 6, mz - dz * 6, 0.9, 9 + turned);
    addSpot(mx + dx * 7, mz + dz * 7, 0.8, 8 + turned);
    const px = mx + dx * (sizes[one].radius - sizes[two].radius) * 0.48, pz = mz + dz * (sizes[one].radius - sizes[two].radius) * 0.48;
    const high = Math.min(sizes[one].height, sizes[two].height) * 0.5;
    const random_ = buildRandom(hitNumber + 500);
    for (let k = 0; k < 150; k += 1) {
      const side = random_() < 0.5 ? -1 : 1, forward = (random_() - 0.5) * 5, up = random_() * 9 - 1.5, speed = 7 + random_() * 16, life = 0.25 + random_() * 0.55;
      if (age > life) continue;
      const vx = -dz * side * speed + dx * forward, vz = dx * side * speed + dz * forward;
      for (let n = 0; n < 12; n += 1) {                            // each spark draws a short line
        const then = age - n * 0.004;
        if (then < 0) break;
        const slow = (1 - Math.exp(-2.5 * then)) / 2.5;
        spark.setRGB(1, Math.max(0.15, 0.62 - then), 0.12);
        dot(px + vx * slow, Math.max(0.1, high + up * then - 12 * then * then), pz + vz * slow, 0.085 - n * 0.005, spark, (1 - age / life) * 1.5);
      }
    }
    if (age < 0.1) { spark.setRGB(1, 0.7, 0.35); dot(px, high, pz, 2.0 * (1 - age / 0.1), spark, 1.0); }
    return {x: mx, z: mz, high, jolt};
  }

  // ---- the camera ----
  // frames a thing: `wide` and `high` are half its size, so it is whole in the wide and in the tall picture alike
  function frame(target, wide, high, azimuth, elevation, fov = 40) {
    const eff = isTall ? fov * 1.3 : fov;
    const tanV = Math.tan(eff * Math.PI / 360), tanH = tanV * aspect;
    const far = Math.max(high / tanV, wide / tanH);
    camera.position.set(target[0] + Math.sin(azimuth) * Math.cos(elevation) * far, target[1] + Math.sin(elevation) * far, target[2] + Math.cos(azimuth) * Math.cos(elevation) * far);
    camera.position.y = Math.max(0.5, camera.position.y);
    camera.lookAt(target[0], target[1], target[2]);
    return {fov: eff, far};
  }
  // inside the shell the camera crouches and looks up, so the wall winding overhead fills the upper half
  function crouch(made, share = 0.2) {
    camera.rotateX(made.fov * Math.PI / 180 * share);
    return made;
  }

  // the skin's turn that lays the walnut's name to the ground when it lies, so it is read only once, in the breath
  const nameUnder = (way, spun = 0) => 0.5 - (way + 0.95 - spun) / TAU;          // under it, and turned from the eye

  // ---- the places' happenings ----
  const HOME = {walnut: [0, 0], slim: [-9, 3], broad: [11, -7], tin: [-10, -9], glass: [8, 8], tiny: [3.5, 7], pearl: [-2, -13]};

  // all seven on their own spirals, seen from high and far
  function allRun(ctx, {lean = 0.05, spread = 1} = {}) {
    TOP_KINDS.forEach((kind, k) => {
      const [hx, hz] = HOME[kind];
      const [x, z, angle] = run(ctx, {cx: hx * spread, cz: hz * spread, a: 0.55 + (k % 3) * 0.2, most: 4.5 + (k % 2) * 2, turned: 7 + k, rate: 0.5 + (k % 4) * 0.12});
      put(ctx, kind, x, z, {lean: kind === "broad" ? 0.03 : lean});
      if (kind !== "tiny") throwFrom(ctx, x, z, angle, ctx.palette.chip, 8, 0.8);
    });
  }

  const VIEWS = {
    // the walnut top standing still on its point; it begins to turn
    open(ctx) {
      const {t, age} = ctx;
      const speed = smooth(2.4, 5.0, t);
      const az = -0.5 + age * 0.14;
      addSpot(0, 0, 0.5, speed * 16);
      put(ctx, "walnut", 0, 0, {lean: 0.015 + 0.1 * speed * (1 - speed) * 3, speed, face: -az / TAU + speed * speed * t * 0.9, glow: 0.08 + speed * 0.4});
      const near = smooth(0, 5.4, t);
      return frame([0, 3.4, 0], mix(3.6, 5.2, near), mix(3.9, 4.8, near), az, mix(0.1, 0.34, near), 36);
    },
    // at the height of the foot, chips flying
    run(ctx) {
      const [x, z, angle] = run(ctx, {a: 0.75, most: 9, turned: 6, rate: 1.1});
      put(ctx, ctx.land === "arena" ? "pearl" : "walnut", x, z, {lean: 0.13, around: angle});
      throwFrom(ctx, x, z, angle, ctx.palette.chip, 110, 1.3);
      const [bx, bz, back] = run(ctx, {cx: -13, cz: -12, a: 0.8, most: 5, turned: 8, rate: 0.6});
      put(ctx, "slim", bx, bz);
      throwFrom(ctx, bx, bz, back, ctx.palette.chip, 25);
      put(ctx, "tin", 14, -15);
      return frame([x, 3.1, z], 4.4, 4.3, angle * 0.22 + 0.5, 0.11, 46);
    },
    // straight down the axis into the turning pattern
    axis(ctx) {
      const {age} = ctx;
      addSpot(0, 0, 0.75, 14 + age);
      put(ctx, "broad", 0, 0, {lean: 0.015});
      for (const [kind, k] of [["slim", 0], ["pearl", 1], ["tiny", 2]]) {
        const angle = k * 2.1 + travelAt(ctx.t) * 0.3;
        put(ctx, kind, Math.cos(angle) * 9.5, Math.sin(angle) * 9.5);
      }
      const made = frame([0, 3, 0], 6.2 - age * 0.3, 6.2 - age * 0.3, 0, 1.54, 40);
      camera.rotateZ(age * 0.25);
      return made;
    },
    clash(ctx) {
      const {age} = ctx;
      const [one, two] = ctx.land === "shell" ? ["glass", "pearl"] : ctx.land === "arena" ? ["tin", "broad"] : ["walnut", "tin"];
      const az = 0.25 + age * 0.13;
      const found = clash(ctx, one, two, {axis: -az * 0.4 + (isTall ? 0.75 : 0.12), gap: isTall ? 2.6 : 4.5});
      put(ctx, ctx.land === "bench" ? "tiny" : "slim", -11, -13);
      const inShell = ctx.land === "shell";
      const made = frame([found.x, 3.0, found.z], sizes[one].radius + sizes[two].radius + 0.6, inShell ? 5.6 : 4.6, az, inShell ? 0.11 : 0.22 + 0.04 * Math.sin(age), 40);
      if (inShell) crouch(made, 0.15);
      camera.position.x += Math.sin(ctx.t * 47) * found.jolt * 0.25;
      camera.position.y += Math.cos(ctx.t * 41) * found.jolt * 0.25;
      return made;
    },
    // far off, with what they have drawn
    spirals(ctx) {
      const {age} = ctx;
      allRun(ctx, {spread: isTall ? 0.72 : 1});
      return frame([0, 1, -2], isTall ? 12.5 : 20, 14, -0.45 + age * 0.09, 0.66, 44);
    },
    // the broadest top close: its rings are the equalizer
    rings(ctx) {
      const {age} = ctx;
      addSpot(0, 0, 0.9, 12 + age);
      put(ctx, "broad", 0, 0, {lean: 0.035});
      for (const [kind, k] of [["walnut", 0], ["slim", 1], ["glass", 2], ["tin", 3]]) {
        const angle = k * 1.6 - 2.6 + travelAt(ctx.t) * 0.06;
        put(ctx, kind, Math.cos(angle) * 19, Math.sin(angle) * 9 - 11);
      }
      return frame([0, 3.2, 0], 7.2, 4.6, 0.3 - age * 0.14, 0.27 + age * 0.012, 40);
    },
    // the salt answers with roses of grooves; a feather in the wind of a top
    rose(ctx) {
      const {age, t} = ctx;
      const [x, z, angle] = run(ctx, {a: 1.0, most: 11, turned: 8, rate: 0.7});
      put(ctx, "pearl", x, z, {lean: 0.12, around: angle});
      throwFrom(ctx, x, z, angle, ctx.palette.chip, 70);
      for (const [kind, hx, hz, k] of [["walnut", -15, -10, 0], ["tin", 15, -14, 1], ["slim", 6, -24, 2]]) {
        const [px, pz, back] = run(ctx, {cx: hx, cz: hz, a: 0.75, most: 6.5, turned: 9 + k, rate: 0.55});
        put(ctx, kind, px, pz);
        throwFrom(ctx, px, pz, back, ctx.palette.chip, 14);
      }
      guests.feather(t, x, z, age);
      return frame([x * 0.6, 2, z * 0.6], 10, 6.5, -0.3 + age * 0.11, 0.5, 42);
    },
    // low beside the slim fast one
    foot(ctx) {
      const [x, z, angle] = run(ctx, {a: 0.8, most: 8, turned: 7, rate: 1.3});
      put(ctx, "slim", x, z, {lean: 0.2, around: angle + 1.57});
      throwFrom(ctx, x, z, angle, ctx.palette.chip, 90, 1.2);
      const [bx, bz] = run(ctx, {cx: -10, cz: -14, a: 0.9, most: 7, turned: 8, rate: 0.5});
      put(ctx, "glass", bx, bz);
      put(ctx, "broad", 17, -17);
      return frame([x, 3.2, z], 3.2, 3.8, angle * 0.15 - 0.3, 0.12, 46);
    },
    // the song grows quiet: they stagger, and each beat catches them again
    stagger(ctx) {
      const {age, beat, t} = ctx;
      const caught = 1 - beat.hit * 0.8;
      for (const [kind, x, z, k] of [["walnut", 0, 0, 0], ["slim", -8, 2, 1], ["pearl", 8, -3, 2], ["tin", -5, -11, 3], ["tiny", 4, 6, 4]]) {
        const lean = (0.2 + 0.17 * Math.sin(t * 1.7 + k * 2)) * caught * (kind === "tiny" ? 0.2 : 1);
        addSpot(x, z, 0.55, 9 + k + age * 0.5);
        put(ctx, kind, x + Math.cos(t * 1.1 + k) * lean * 4, z + Math.sin(t * 1.1 + k) * lean * 4, {lean, speed: 0.55 + beat.hit * 0.3, shift: travelAt(t) * 0.8 + k * 0.2});
      }
      const made = frame([0, 2.6, -1], 10, 6, 0.5 - age * 0.12, ctx.land === "shell" ? 0.11 : 0.24, 40);
      return ctx.land === "shell" ? crouch(made, 0.15) : made;
    },
    // through the glass one, its second top inside
    glass(ctx) {
      const {age} = ctx;
      addSpot(0, 0, 0.7, 10 + age);
      put(ctx, "glass", 0, 0, {lean: 0.05});
      const angle = travelAt(ctx.t) * 0.5;
      put(ctx, "walnut", -5 + Math.cos(angle) * 2, -10 + Math.sin(angle) * 2);
      put(ctx, "broad", 9, -13);
      put(ctx, "slim", Math.cos(angle * 0.7) * 9, -5 + Math.sin(angle * 0.7) * 5);
      if (ctx.land !== "shell") return frame([0, 3.4, 0], 3.7 - age * 0.12, 3.9 - age * 0.12, -0.25 + age * 0.1, 0.2, 40);
      return crouch(frame([0, 3.4, 0], 3.7 - age * 0.12, 5.1 - age * 0.12, -0.25 + age * 0.1, 0.1, 40), 0.15);
    },
    // round the arena: a marble is drawn into the orbit of a top
    round(ctx) {
      const {age, t} = ctx;
      addSpot(0, 0, 0.8, 16);
      const lean = 0.2;
      put(ctx, "tin", 0, 0, {lean, around: travelAt(t) * 1.6});
      for (const [kind, k] of [["walnut", 0], ["slim", 1], ["pearl", 2], ["glass", 3]]) {
        const angle = k * TAU / 4 + travelAt(t) * 0.33;
        const far = 12.5;
        addSpot(Math.cos(angle) * far, Math.sin(angle) * far, 0.6, 7 + age);
        put(ctx, kind, Math.cos(angle) * far, Math.sin(angle) * far, {lean: 0.12, around: -angle});
        throwFrom(ctx, Math.cos(angle) * far, Math.sin(angle) * far, angle + 1.57, ctx.palette.chip, 14);
      }
      if (ctx.land === "arena") guests.marble(t, age);
      return frame([0, 2.6, 0], isTall ? 8 : 12, 8, age * 0.2 - 0.4, 0.4, 44);
    },
    // one asleep, upright and silent, a drop of light on its shoulder; the name stands on its band
    sleep(ctx) {
      const {t, age, from, to} = ctx;
      const az = 0.15 + (t - (from + to) / 2) * 0.035;
      // it turns slowly: the name comes round, stays, and goes on
      const offset = -0.45 * (1 - smooth(from + 0.3, from + 2.2, t)) + 0.45 * smooth(from + 6.6, from + 8.4, t);
      addSpot(0, 0, 0.6, 20);
      put(ctx, "walnut", 0, 0, {lean: 0.008, speed: 0.02, shift: 0.5 - az / TAU + offset + (t - from - 4.4) * 0.006, glow: 0});
      const on = az - 0.62;
      const high = 4.45, far = radiusAt("walnut", high) + 0.12;
      droplet.visible = dropGlow.visible = true;
      droplet.position.set(Math.sin(on) * far, high - smooth(from + 3, to, t) * 0.7, Math.cos(on) * far);
      droplet.scale.set(1, 1.35, 1);
      dropGlow.position.copy(droplet.position);
      put(ctx, "tiny", -9, -12, {speed: 0.6, face: t * 0.3});
      return frame([0, 3.3, 0], 3.5 - age * 0.04, 3.7 - age * 0.05, az, 0.1, 36);
    },
    // a cat's paw comes in and thinks better of it
    paw(ctx) {
      const {age, t} = ctx;
      addSpot(0, 0, 0.7, 12 + age);
      const near = smooth(0.4, 2.0, age) * (1 - smooth(2.9, 3.5, age));
      put(ctx, "tiny", 0, 0, {lean: 0.08 + near * 0.18, around: t * 5, scale: 1.5});
      put(ctx, "slim", -8, -9, {speed: 0.8});
      put(ctx, "walnut", 9, -13, {speed: 0.3, lean: 0.12, face: 0.9});
      guests.paw(age);
      return frame([1.2, 2.2, 0], 6.5, 4.8, -0.15 + age * 0.04, 0.42, 40);
    },
    // in the snow they draw a galaxy
    draw(ctx) {
      const {age} = ctx;
      const [x, z, angle] = run(ctx, {a: 1.15, most: 14, turned: 7, rate: 0.85});
      put(ctx, "walnut", x, z, {lean: 0.1, around: angle});
      throwFrom(ctx, x, z, angle, ctx.palette.chip, 80);
      for (let k = 1; k <= 2; k += 1) {
        const turned = angle + k * TAU / 3;
        const far = Math.min(12, 1.15 * angle);
        const kind = k === 1 ? "slim" : "pearl";
        put(ctx, kind, Math.cos(turned) * (far + k), Math.sin(turned) * (far + k), {lean: 0.08});
        addSpot(Math.cos(turned) * (far + k), Math.sin(turned) * (far + k), 0.5, 8);
        throwFrom(ctx, Math.cos(turned) * (far + k), Math.sin(turned) * (far + k), turned, ctx.palette.chip, 20);
      }
      return frame([0, 2, 0], isTall ? 10 : 15, 9.5, 0.6 - age * 0.14, 0.36 + age * 0.02, 46);
    },
    // a ladybird on the crown of a top
    ladybird(ctx) {
      const {age} = ctx;
      addSpot(0, 0, 0.75, 12 + age);
      put(ctx, "walnut", 0, 0, {lean: 0.04, around: 0.6});
      for (const [kind, k] of [["tin", 0], ["broad", 1], ["glass", 2]]) {
        const angle = k * 1.3 + 2.6 + travelAt(ctx.t) * 0.12;
        put(ctx, kind, Math.sin(angle) * 17, Math.cos(angle) * 17);
      }
      guests.ladybird(ctx.t, tops.walnut, sizes.walnut.height);
      return frame([0, 5.7, 0], 3.0, 2.5, -0.5 + age * 0.17, 0.58, 40);
    },
    // the hole in the song: all lie on their sides; the tiny one still turns
    lie(ctx) {
      const {age, t} = ctx;
      TOP_KINDS.forEach((kind, k) => {
        const [hx, hz] = HOME[kind];
        addSpot(hx, hz, 0.6, 8 + k);
        if (kind === "tiny") return;
        const roll = Math.sin(t * 0.7 + k) * 0.14 * Math.exp(-age * 0.25);
        const way = k * 2.2 + roll, spun = roll * 4 + k;
        put(ctx, kind, hx * 1.05, hz * 1.05, {lean: lying[kind], around: way, speed: 0, spinAngle: spun, shift: kind === "walnut" ? nameUnder(way, spun) : k * 0.17, glow: 0.04});
      });
      const [tx, tz] = HOME.tiny;
      put(ctx, "tiny", tx, tz, {lean: 0.07, speed: 1, scale: 1.15});
      // the still field, straight from above, turning slowly
      const made = frame([0, 1, -2], (isTall ? 12.5 : 17) - age * 0.25, 13 - age * 0.3, 0.5, 1.36, 42);
      camera.rotateZ(-0.25 + age * 0.07);
      return made;
    },
    // close along the ground past one that lies on its side, the light on its band
    sidelong(ctx) {
      const {age, t, beat} = ctx;
      const share = smooth(0, ctx.to - ctx.from, age);
      addSpot(0, 0, 0.6, 10);
      const roll = Math.sin(t * 0.9) * 0.12;
      put(ctx, "tin", -3, 0, {lean: lying.tin, around: Math.PI / 2, speed: 0, spinAngle: share * 1.1 + roll, shift: 0.05, glow: 0.22 + beat.hit * 0.5});
      for (const [kind, x, z, way] of [["walnut", -7, -12, 4.0], ["slim", 9, -10, 1.2], ["pearl", -14, -3, 5.1]]) {
        addSpot(x, z, 0.5, 8);
        put(ctx, kind, x, z, {lean: lying[kind], around: way, speed: 0, shift: kind === "walnut" ? nameUnder(way) : 0.3, glow: 0.04});
      }
      put(ctx, "tiny", 7, -4, {lean: 0.08, speed: 1});
      return frame([mix(-1.6, 1.8, share), 2.3, 0], 3.5, 2.9, mix(-0.62, 0.5, share), mix(0.06, 0.16, share), 40);
    },
    // it nudges the next, and the next begins to turn
    nudge(ctx) {
      const {age, t, beat} = ctx;
      const hitAt = 2.6;
      const share = smooth(0, hitAt, age), after = Math.max(0, age - hitAt);
      const woken = smooth(0.2, 4.5, after);
      const bounce = after > 0 ? Math.exp(-after * 2) * Math.sin(Math.min(3, after * 4)) * 1.6 : 0;
      addSpot(3.5, 7, 0.5, 12);
      const x = mix(5.6, 1.55, share * share) + bounce, z = mix(9.5, 5.6, share);
      put(ctx, "tiny", x, z, {lean: 0.12 + (after > 0 ? Math.exp(-after * 3) * 0.3 : 0), scale: 1.15});
      const way = 1.0 + smooth(0.3, 5, after) * 7;
      put(ctx, "walnut", -2.6, 3.4, {lean: mix(lying.walnut, 0.14, smooth(0.6, 4.6, after)), around: way, speed: woken, shift: nameUnder(way) + woken * travelAt(t) * 0.9, glow: woken * (0.1 + beat.hit * 0.7)});
      put(ctx, "slim", -11, -2, {lean: mix(lying.slim, 0.3, smooth(2.6, 6, after)), around: 0.4 + smooth(2.6, 7, after) * 5, speed: smooth(2.6, 6, after), shift: travelAt(t) * smooth(2.6, 6, after)});
      put(ctx, "tin", 11, -8, {lean: lying.tin, around: 4.1, speed: 0, shift: 0.3});
      if (after > 0 && after < 0.5) {
        const random_ = buildRandom(901);
        for (let k = 0; k < 90; k += 1) {
          const turn = random_() * TAU, speed = 3 + random_() * 9, up = random_() * 6;
          spark.setRGB(1, 0.75, 0.35);
          dot(0.6 + Math.cos(turn) * speed * after, 1.4 + up * after - 9 * after * after, 5 + Math.sin(turn) * speed * after, 0.14, spark, (1 - after * 2) * 2);
        }
      }
      return frame([0.3, 2, 4.6], 6.2, 4.2, 0.1 + age * 0.05, 0.3, 40);
    },
    // the beat catches them all again
    rise(ctx) {
      const {age} = ctx;
      TOP_KINDS.forEach((kind, k) => {
        const [hx, hz] = HOME[kind];
        const up = smooth(k * 0.35, k * 0.35 + 2.2, age);
        addSpot(hx, hz, 0.7, 8 + k + age);
        const way = k * 2.2 + up * up * 9;
        put(ctx, kind, hx, hz, {lean: mix(lying[kind], 0.08, up), around: way, speed: up, shift: travelAt(ctx.t) * up + (kind === "walnut" ? nameUnder(way) : k * 0.17)});
        if (up > 0.1 && up < 1) throwFrom(ctx, hx, hz, k * 2.2 + up * 9, ctx.palette.chip, 18, 1.4);
      });
      return frame([0, 2.5, -2], isTall ? 11 : 16, 9, -0.3 + age * 0.14, 0.4, 44);
    },
    // the tiny one alone on an empty table, spinning, spinning
    end(ctx) {
      const {age, t} = ctx;
      const tired = smooth(174.5, song.seconds, t);
      addSpot(0, 0, 0.35, 6 + age * 1.6);
      put(ctx, "tiny", Math.cos(t * 0.8) * 0.3, Math.sin(t * 0.8) * 0.3, {lean: 0.04 + tired * 0.22, around: t * mix(5, 2.4, tired), speed: 1 - tired * 0.4, scale: 1.3, shift: travelAt(t) * 1.3});
      return frame([0, 1.7, 0], 2.6 + age * 0.36, 2.2 + age * 0.3, 0.2 + age * 0.06, 0.3 + age * 0.035, 40);
    },
  };

  // where the shavings, sand and drops of each land take their colour
  const CHIP = {bench: 0xe8a860, salt: 0xffd0c0, lake: 0x60d0ff, arena: 0xd8a060, table: 0x60b070, snow: 0xc8e0ff, shell: 0xffc8e0};

  function setLand(name, ctx, {showGround, night, done}) {
    const land = LANDS[name];
    const uniforms = sky.uniforms;
    uniforms.uTop.value.set(land.top);
    uniforms.uMid.value.set(land.mid);
    uniforms.uLow.value.set(land.low);
    uniforms.uCloud.value.set(land.cloud);
    uniforms.uSun.value.set(land.sun);
    uniforms.uSunDir.value.set(...land.sunDir).normalize();
    uniforms.uCover.value = land.cover;
    uniforms.uStars.value = Math.max(land.stars ?? 0, done.drill * 0.75);
    uniforms.uAurora.value = land.aurora ?? 0;
    uniforms.uShell.value = land.shell ?? 0;
    uniforms.uRings.value = done.tower;
    uniforms.uArms.value = done.galaxy;
    uniforms.uTime.value = ctx.t;
    uniforms.uBeat.value = ctx.beat.hit;
    uniforms.uTurn.value = (ctx.beat.number + smooth(0, 0.5, ctx.beat.share)) * 0.09;
    // after the drill every sky is a turning night
    const dark = Math.max(night, done.drill * 0.5);
    const deep = new THREE.Color(0x141050), rose = new THREE.Color(0x6a2870);
    uniforms.uTop.value.lerp(deep, dark);
    uniforms.uMid.value.lerp(rose, dark * 0.8);
    uniforms.uCloud.value.lerp(rose, dark * 0.6);
    if (night > 0) {
      uniforms.uStars.value = Math.max(uniforms.uStars.value, night * 1.2);
      uniforms.uCover.value *= 1 - night;
      uniforms.uShell.value *= 1 - night;
      // (the polar light would stand as hard bars under a galaxy seen from above)
      uniforms.uAurora.value *= (1 - night) ** 3;
      uniforms.uSun.value.multiplyScalar(1 - night);
      uniforms.uLow.value.lerp(new THREE.Color(0x2a1040), night);
    }
    key.color.set(land.key);
    key.intensity = land.keyPower * (1 + ctx.beat.hit * 0.3);
    key.position.set(...land.keyDir);
    fill.color.set(land.fill);
    fill.intensity = land.fillPower * (1 + ctx.beat.hit * 0.7);
    fill.position.set(-land.keyDir[0], 0.3, -land.keyDir[2]);
    hemi.color.set(land.mid);
    hemi.intensity = land.hemi;
    scene.fog.color.set(land.fog).lerp(deep, dark * 0.6);
    for (const [other, group] of Object.entries(things)) group.visible = showGround && other === name;
    ground.visible = showGround;
    const g = ground.uniforms;
    g.uLand.value = Object.keys(LANDS).indexOf(name);
    g.uTime.value = ctx.t;
    g.uBeat.value = ctx.beat.hit;
    g.uKey.value.copy(key.color).multiplyScalar(land.keyPower * 0.36 * (1 + ctx.beat.hit * 0.25));
    g.uKeyDir.value.set(...land.keyDir).normalize();
    g.uFill.value.copy(fill.color).multiplyScalar(land.fillPower * 0.5);
    g.uFog.value.copy(scene.fog.color);
    g.uTop.value.copy(uniforms.uTop.value);
    g.uMid.value.copy(uniforms.uMid.value);
    g.uAurora.value = land.aurora ?? 0;
    g.uLamp.value = name === "table" ? 1 : 0;
    g.uDyed.value = clamp((done.tower + done.drill + done.galaxy) * 0.34);
  }

  // the two equalizers
  const ringColour = new THREE.Color(), highColour = new THREE.Color(), dummy = new THREE.Object3D();
  function showEqualizers(ctx, land, shownCurls) {
    const {t, beat} = ctx;
    const bands = song.bandsAt(t);
    const tall = sizes.broad.height;
    for (let k = 0; k < 64; k += 1) {
      const share = (k + 0.5) / 64, band = bands[k];
      const high = tall * (0.04 + share * 0.92);
      const far = radiusAt("broad", high) + 0.1 + Math.pow(band, 2.4) * 3.4;
      dummy.position.set(0, high, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(far);
      dummy.updateMatrix();
      rings.setMatrixAt(k, dummy.matrix);
      ringColour.setHSL((0.95 + share * 1.9) % 1, 1, 0.52).multiplyScalar(0.3 + Math.pow(band, 2) * 1.1 + beat.hit * 0.2);
      rings.setColorAt(k, ringColour);
    }
    rings.instanceMatrix.needsUpdate = true;
    rings.instanceColor.needsUpdate = true;
    ringCurls.visible = shownCurls > 0;
    if (!ringCurls.visible) return;
    const [low, top] = RING_COLOURS[land];
    highColour.set(top);
    for (let k = 0; k < 64; k += 1) {
      const angle = k / 64 * TAU + Math.PI;
      const band = bands[k < 32 ? k * 2 : (63 - k) * 2 + 1];
      const high = (0.35 + Math.pow(band, 1.4) * 6.5 + beat.hit * 0.4) * shownCurls;
      ringColour.set(low).lerp(highColour, clamp(band * band * 1.3)).multiplyScalar(0.55 + band * 0.9);
      ringCurls.set(k, Math.sin(angle) * 23, 0.05, Math.cos(angle) * 23, 1.0, high,0, angle * 3 + t * 1.5, 0, ringColour);
    }
    ringCurls.finish();
  }

  const lookAt = (t) => timeline.findLast((one) => one.from <= t) ?? timeline[0];

  function draw(t, now) {
    const beat = beatAt(t);
    const entry = lookAt(t);
    const done = Object.fromEntries(["tower", "drill", "galaxy"].map((kind) => {
      const event = eventList.find((one) => one.kind === kind);
      return [kind, event && t >= event.to ? 1 : 0];
    }));
    const ctx = {t, now, beat, from: entry.from, to: entry.to, age: t - entry.from, land: entry.land, palette: {chip: CHIP[entry.land]}};
    spots = 0;
    shades = 0;
    chipCount = 0;
    dotCount = 0;
    camera.up.set(0, 1, 0);
    for (const kind of TOP_KINDS) tops[kind].visible = false;
    for (const event of Object.values(events)) event.group.visible = false;
    droplet.visible = dropGlow.visible = false;
    guests.hide();

    let drawn, showGround = true, night = 0;
    const event = entry.event;
    if (event) {
      events[event.kind].group.visible = true;
      drawn = events[event.kind].draw({...ctx, long: event.to - event.from, camera, isTall});
      showGround = drawn.ground;
      night = drawn.night ?? 0;
      if (showGround && event.kind === "drill") addSpot(0, 0, 0.9, 6 + ctx.age * 6);
      if (showGround && event.kind !== "drill") for (let k = 0; k < 7; k += 1) addSpot(Math.cos(k * 2.4) * k * 2.6, Math.sin(k * 2.4) * k * 2.6, 0.6, 10);
      if (event.kind === "tower" && showGround) shadeList[shades++].set(0, 0, 5, 0);
    } else drawn = VIEWS[study ?? entry.view](ctx);

    setLand(entry.land, ctx, {showGround, night, done});
    ground.uniforms.uSpots.value = spots;
    ground.uniforms.uShades.value = shades;
    sky.position.copy(camera.position);
    const curls = event ? 0 : smooth(19.4, 22, t) * (["open", "axis", "sleep", "paw", "sidelong", "nudge", "end", "ladybird"].includes(entry.view) ? 0 : 1);
    showEqualizers(ctx, entry.land, curls);
    rings.visible = !event && t > 13.9 && !["lie", "sidelong", "nudge"].includes(entry.view);
    for (const {top, holder, twin} of mirrorList) {
      holder.visible = !event && entry.land === "lake" && top.visible;
      twin.visible = true;
      twin.position.copy(top.position);
      twin.quaternion.copy(top.quaternion);
      twin.scale.copy(top.scale);
    }
    chips.visible = chipCount > 0;
    chips.finish(chipCount);
    dots.finish(dotCount);

    // the picture kicks in on each beat
    const push = beat.hit * (event ? 0.05 : 0.03);
    camera.fov = Math.min(100, event && isTall ? drawn.fov * 1.28 : drawn.fov) * (1 - push);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // the shell winds up into its eye ahead of us, high enough to be seen over the tops
    if (entry.land === "shell") {
      const ahead = camera.getWorldDirection(new THREE.Vector3());
      const up = Math.asin(clamp(ahead.y, -1, 1)) + camera.fov * Math.PI / 360 * (isTall ? 0.58 : 0.66);
      const way = Math.atan2(ahead.x, ahead.z) - (isTall ? 0.06 : 0.16);
      sky.uniforms.uShellEye.value.set(Math.sin(way) * Math.cos(up), Math.sin(up), Math.cos(way) * Math.cos(up));
    }
    let flash = 0;
    for (const one of eventList) for (const at of [one.from, one.to]) if (t >= at) flash = Math.max(flash, Math.exp(-(t - at) * 7) * 0.75);
    for (const one of eventList) if (t < one.from && t > one.from - 0.25) flash = Math.max(flash, smooth(one.from - 0.25, one.from, t) * 0.5);
    // (the walls of the drill's shaft fill the picture, so there the glow stays low and their colours strong)
    const inShaft = event?.kind === "drill" && !showGround && !night;
    pipeline.bloom.strength = inShaft ? 0.14 : 0.26 + 0.2 * now.kick + (event ? 0.06 : 0);
    pipeline.render(t, {split: now.snare * 0.25 + (event ? now.kick * 0.5 : 0), flash, gone: smooth(song.seconds - 1.7, song.seconds - 0.25, t),
      swirl: event ? beat.hit * 0.07 : beat.hit * 0.018});
  }

  return {draw, facts: () => ({
    events: eventList.map((event) => ({kind: event.kind, from: +event.from.toFixed(2), to: +event.to.toFixed(2)})),
    program: timeline.map((entry) => `${entry.from.toFixed(1)} ${entry.event ? entry.event.kind.toUpperCase() : entry.land + " " + entry.view}`),
  })};
}
