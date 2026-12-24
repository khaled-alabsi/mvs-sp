// "Sirens in My Blood": two shoals of glass fish, one with red light in it and one with blue, race through the canals of a
// sleeping city of stone and wake it. Where they have been, the city stays lit. Every picture is made from the second alone.
import * as THREE from "three";
import {buildStage} from "../kit/stage.js";
import {clamp, mix, smooth} from "../kit/song.js";
import {buildCity} from "../kit/glassfish-city.js";
import {buildCaught, buildDrop, buildGate, buildGuests, buildNameBoat, buildWave, buildWhirl, buildWindow, buildWreck} from "../kit/glassfish-events.js";
import {buildPathTexture, buildShoal} from "../kit/glassfish-fish.js";
import {LIGHTS, buildShared, isSideCanal} from "../kit/glassfish-light.js";
import {BASIN, buildRoute, waveHeight, whirlDepth} from "../kit/glassfish-route.js";
import {buildBed, buildMotes, buildSky, buildWater} from "../kit/glassfish-water.js";

const {PI, sin, cos, exp, abs, floor, max, min, sign} = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RED = new THREE.Color(1, 0.07, 0.13);
const BLUE = new THREE.Color(0.1, 0.34, 1);
const VIOLET = new THREE.Color(0.5, 0.14, 1);
const FOG = 0.0062;
// Each place has its own night: the colour of its haze and of the light from above
const MOOD = {narrow: [0x2e2848, 0x7468a8], great: [0x26305c, 0x5a78c0], deep: [0x103438, 0x4aa090], basin: [0x2a2a62, 0x6a6ac8], weir: [0x2c4c64, 0x80b8d0],
              hall: [0x48362e, 0xc09468], harbour: [0x2a3460, 0x6a80b8]};
// and each its own way of swimming: how wide the shoal spreads, how high against how wide, how long it draws out
const SHAPE = {narrow: [0.85, 0.6, 1.35], great: [1.3, 0.2, 1], deep: [1.8, 0.14, 0.9], basin: [1.05, 1.05, 0.6], weir: [0.8, 0.9, 1.1], hall: [0.85, 0.55, 1.3],
               harbour: [1.3, 0.35, 1]};

export function buildGlassfish({renderer, song, random}) {
  const stage = buildStage(renderer, {fov: 55, glow: 0.5, glowRadius: 0.5, glowFrom: 0.76, background: 0x060c20, tallWider: 1.45, contrast: 0.1});
  const {scene, camera, isTall} = stage;
  camera.far = 900;
  const seconds = song.seconds;

  // 1. The way of the shoals, the places and the events
  const route = buildRoute(song, random);
  const {eventList, eventAt, drop, way, halfWidth, heartX, flyX, snap, beatList} = route;
  const [flood, fly, heart] = ["flood", "fly", "heart"].map((name) => eventList.find((event) => event.name === name));
  const shared = buildShared();
  shared.ringAt.value.set(heartX, 0);
  scene.fog = new THREE.FogExp2(0x26305c, FOG);

  // 2. The city and what stands round it
  const harbourT = seconds * 0.95;                                        // when the boat with the name is passed
  const boatX = way(harbourT) + 34;
  // no house stands close to the way through the open window, so no roof pokes into it
  const windowT = fly ? fly.from + 1.1 : -1e3;
  const avoid = fly ? Array.from({length: 12}, (_, index) => route.red(windowT - 1.4 + index * 0.2)) : [];
  const city = buildCity(shared, route, random, {fog: FOG, haze: scene.fog.color, clearX: boatX, rainX: way(139.5), avoid});
  const widthData = new Float32Array(2048 * 4);
  shared.mapFrom.value = -200;
  shared.mapLong.value = city.endX + 400;
  for (let index = 0; index < 2048; index += 1) {
    const x = -200 + ((index + 0.5) / 2048) * shared.mapLong.value;
    widthData.set([halfWidth(x), route.placeAt(x) === "deep" ? 13.3 : 5.2, 0, 1], index * 4);
  }
  const widthMap = new THREE.DataTexture(widthData, 2048, 1, THREE.RGBAFormat, THREE.FloatType);
  widthMap.magFilter = widthMap.minFilter = THREE.NearestFilter;
  widthMap.needsUpdate = true;
  shared.widthMap.value = widthMap;
  const size = renderer.getSize(new THREE.Vector2());
  const sky = buildSky(shared);
  const water = buildWater(shared, size, city.weirX);
  const bed = buildBed(shared);
  const wave = buildWave(shared);
  const whirl = buildWhirl(shared);
  whirl.mesh.position.set(heartX, 0, 0);
  const caught = buildCaught(shared);
  caught.group.position.set(heartX, 0, 0);
  const dropping = buildDrop(shared);
  const gate = buildGate(shared, random);
  const wreck = buildWreck(shared, random);
  const window_ = buildWindow(shared, random);
  const boat = buildNameBoat(shared, random);
  const guests = buildGuests(shared);
  const rain = buildMotes(shared, random, 2600, "rain");
  const falling = buildMotes(shared, random, 2200, "light");
  const spray = buildMotes(shared, random, 2400, "spray");
  const rimSpray = buildMotes(shared, random, 1800, "rim");
  const drips = buildMotes(shared, random, 700, "drip");
  const mist = buildMotes(shared, random, 130, "mist");
  for (const points of [rain, falling, spray, rimSpray, drips, mist]) points.material.uniforms.tall.value = size.y;
  city.lamps.material.uniforms.tall.value = size.y;

  // 3. The shoals: in each colour many small fish, fewer of a fair size, and nine great ones of clear glass among them
  const pathList = [buildPathTexture(route.red, seconds), buildPathTexture(route.blue, seconds)];
  const shoalList = [];
  pathList.forEach((path, side) => {
    const colour = side ? 0x2a6cff : 0xff2038;
    const great = (index) => [0.03 + (index / 9) * 0.72 + random() * 0.04, 0.45 + random() * 0.75, index * 2.4 + side * PI + random(), random()];
    for (const options of [{count: 340, size: 0.72, lagSpan: 2.6, mane: 1.7, detail: 0}, {count: 62, size: 1.45, lagSpan: 2.2, mane: 1.2, detail: 1},
                           {count: 9, size: 2.7, lagSpan: 1.9, mane: 0.4, detail: 2, slots: great}]) {
      shoalList.push({side, long: options.lagSpan, big: options.size, ...buildShoal({random, path, colour, ...options})});
    }
  });
  // the one blue fish of the drop, under a bridge in still water, going slowly on
  const dropBridge = city.bridgeList.reduce((best, x) => (abs(x - way(drop.from)) < abs(best - way(drop.from)) ? x : best), city.bridgeList[0]);
  const dropX = abs(dropBridge - way(drop.from)) < 60 ? dropBridge - 5 : way(drop.from);
  const loneX = (t) => dropX - 0.6 + (t - drop.from) * 0.16;
  const lonePath = buildPathTexture((t) => [loneX(t), -0.3, 0, 0], seconds);
  const lone = buildShoal({count: 1, random, path: lonePath, colour: 0x2a74ff, size: 5.8, lagSpan: 0, detail: 2, slots: () => [0, 0, 0, 0.4]});

  scene.add(sky, city.group, water.mesh, bed, wave.mesh, whirl.mesh, caught.group, dropping.group, gate.group, wreck.group, window_, boat,
            guests.heron, guests.cat, guests.lantern, guests.swan,rain, falling, spray, rimSpray, drips, mist, lone.mesh, ...shoalList.map((shoal) => shoal.mesh));

  const moon = new THREE.DirectionalLight(0x9ab8ff, 2.1);
  moon.position.set(30, 60, -45);
  const glowSide = new THREE.DirectionalLight(0x2f6a78, 0.8);
  glowSide.position.set(-40, 20, 50);
  const fill = new THREE.HemisphereLight(0x5a78c0, 0x1c2434, 1.5);
  scene.add(moon, glowSide, fill);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({color: 0xd8b0ff, transparent: true, depthWrite: false, fog: false}));
  scene.add(flash);

  // 4. The fixed places: the gate the flood breaks, the window of the flight, the boat with the name
  const gateT = flood ? flood.from + 1.1 : -1e3;
  gate.group.position.set(way(gateT) + 17, 0, 0);
  const [before, through, after] = [route.red(windowT - 0.1), route.red(windowT), route.red(windowT + 0.1)];
  window_.position.set(through[0], through[1], through[2]);
  window_.rotation.y = Math.atan2(after[0] - before[0], after[2] - before[2]);
  boat.position.set(boatX, 1.25, 10);

  // 5. The views, each cut on a beat
  const middle = (t) => {
    const [one, two] = [route.red(t), route.blue(t)];
    return V((one[0] + two[0]) / 2, (one[1] + two[1]) / 2, (one[2] + two[2]) / 2);
  };
  const calm = [[0, "leaf"], [6, "rise"], [10.5, "lane"], [15, "heron"], [19.5, "close"], [23, "under"], [25.5, "mirror"], [31, "houses"], [35.5, "mirror2"],
                [39.5, "band"], [43, "cat"], [48.5, "deep"], [53, "leaf"], [57, "pillars"], [62, "close"], [66.5, "basin"], [72, "keel"], [77.5, "swan"],
                [82.5, "weirfront"], [88, "weir"], [94, "hall"], [99.5, "columns"], [105, "stalls"], [110.5, "flight"], [115, "chase"],
                [drop.from, "drop"], [drop.to, "flight"], [drop.to + 3.5, "rain"], [142, "flight"], [150, "close"], [156, "mirror"],
                [162, "chase"], [168, "leaf"], [seconds * 0.95, "name"], [seconds * 0.95 + 3.6, "sea"]];
  const shots = calm.map(([from, view]) => ({from: from ? snap(from) : 0, view}))
    .filter((shot) => !eventList.some((event) => shot.from > event.from - 2.2 && shot.from < event.to) && (shot.view === "drop" || shot.from < drop.from - 1.5 || shot.from >= drop.to));
  for (const event of eventList) {
    shots.push({from: event.from, view: event.name});
    if (!shots.some((shot) => shot.from >= event.to - 0.1 && shot.from < event.to + 3.5)) shots.push({from: event.to, view: "chase"});
  }
  shots.sort((one, two) => one.from - two.from);

  const look = (ex, ey, ez, ax, ay, az, fov = 55, roll = 0) => {
    // near a bridge the lens rises over it, or, low on the water, keeps to the middle of its arch
    for (const bridge of city.bridgeList) {
      const near = 1 - smooth(2.6, 8, abs(ex - bridge));
      if (near <= 0 || abs(ez) > halfWidth(bridge) + 3 || ey < -1) continue;
      if (ey > 1.45) ey = mix(ey, max(ey, 8.5), near);
      else ez = mix(ez, clamp(ez, -halfWidth(bridge) * 0.4, halfWidth(bridge) * 0.4), near);
    }
    // and it passes beside a pier
    for (const pier of city.pierList) {
      if (abs(ex - pier) < 5 && ey < 5 && abs(ez) < 2.6) ez = mix(ez, ez < 0 ? -2.6 : 2.6, 1 - smooth(2.4, 5, abs(ex - pier)));
    }
    camera.position.set(ex, ey, ez);
    camera.up.set(sin(roll), cos(roll), 0);
    camera.fov = fov;
    camera.lookAt(ax, ay, az);
  };
  const inCanal = (x, z, room = 0.9) => clamp(z, -halfWidth(x) + room, halfWidth(x) - room);

  // Each guest has one view of its own: it stands clear of every bridge, and the lens comes to it
  const hostOf = (view) => {
    const index = shots.findIndex((shot) => shot.view === view);
    return index < 0 ? null : {shot: shots[index], end: shots[index + 1]?.from ?? seconds};
  };
  const stand = (view, out, side, ahead) => {
    const host = hostOf(view);
    if (!host) return V(0, -100, 0);
    let x = way(mix(host.shot.from, host.end, 0.5)) + ahead;
    for (const bridge of city.bridgeList) if (abs(bridge - x) < 9) x = bridge + (x < bridge ? -9 : 9);
    return V(x, 0, side * (halfWidth(x) + out));
  };
  const heronAt = stand("heron", -1.6, -1, 1);                             // the shoals go by below it in the middle of its view
  const catAt = stand("cat", 0.1, -1, 1);
  const swanAt = stand("swan", -12, 1, 4);
  guests.heron.position.set(heronAt.x, 1.0, heronAt.z);
  guests.heron.scale.setScalar(2.1);
  guests.heron.rotation.y = -1.15;
  guests.cat.position.set(catAt.x, 1.55, catAt.z);
  guests.cat.scale.setScalar(3.2);
  guests.cat.rotation.y = -0.12;                                       // it sits along the wall, so its tail stands free of the house
  guests.swan.position.set(swanAt.x, 0, swanAt.z);
  guests.swan.scale.setScalar(2.7);
  guests.swan.rotation.y = -2.3;                                       // side on to its view, its head a little to the lens
  guests.lantern.scale.setScalar(1.8);

  const views = {
    leaf: (t, u, shot) => {
      // the whole leaf from high up: the great canal its middle rib, the side canals curving off it
      const high = shot.from < 1 ? mix(150, 74, smooth(0, 1, u)) : 104 - u * 22;
      const x = way(t) + 6 + u * 10;
      camera.position.set(x - 4, high, 3);
      camera.up.set(isTall ? 1 : 0, 0, isTall ? 0 : -1);
      camera.fov = 56;
      camera.lookAt(x, 0, 0);
    },
    rise: (t, u) => {
      const at = middle(t - 0.5);
      look(at.x - 22 + u * 8, 22 - u * 16, 4 - u * 2, at.x + 6, 0.5, 0, 58);
    },
    lane: (t, u) => {
      const at = middle(t - 0.6);
      look(at.x - 11 + u * 2.5, 2 + u * 0.8, inCanal(at.x - 11, 2.6), at.x + 3, 2.3, 0, 62);
    },
    heron: (t, u) => look(heronAt.x - 7 + u * 1.2, 4, heronAt.z + 5.2, heronAt.x + 0.4, 2.8, heronAt.z + 0.8, 54),
    // the cat and the swan are long: a tall picture, which is narrow, aims at the middle of the animal
    cat: (t, u) => (isTall ? look(catAt.x - 6.2 + u * 0.8, 3.5, catAt.z + 6.9, catAt.x - 1, 2.2, catAt.z, 52)
                           : look(catAt.x - 6 + u * 1.2, 3.5, catAt.z + 7, catAt.x + 0.3, 2.1, catAt.z + 0.5, 52)),
    swan: (t, u) => (isTall ? look(swanAt.x - 8.6 + u * 0.8, 3.7, swanAt.z - 6.5, swanAt.x - 0.4, 1.4, swanAt.z + 0.35, 46)
                            : look(swanAt.x - 7.2 + u * 1.2, 3.4, swanAt.z - 5.6, swanAt.x, 1.4, swanAt.z + 0.1, 46)),
    flight: (t, u, shot) => {
      // low over the roofs along the great canal, the horizon and its towers in the upper part, the shoals large below
      const at = middle(t - 0.5);
      const side = shot.from < drop.from ? 1 : -1;
      if (route.placeAt(at.x) === "hall") {                                // above the market's vault
        look(at.x - 20 + u * 5, 19 - u * 3, side * (15 - u * 4), at.x + 12, 2, -side * 2, 62);
      } else if (shot.from >= drop.to + 5) {                               // before the open basin: across the roofs of one bank
        look(at.x - 12 + u * 4, 17 - u * 3, -side * (25 - u * 4), at.x + 5, 1, side * 2, 62);
      } else look(at.x - 13 + u * 5, 9.5 - u * 2, side * (2.8 - u), at.x + 14, 1.6, -side * 0.6, 64);
    },
    close: (t, u) => {
      // at the side of the red shoal's head, going with it: its great fish pass close by the lens
      const [p, q] = [route.red(t - 0.5), route.red(t - 0.75)];
      const z = inCanal(p[0], p[2] + (p[2] > 0 ? -1 : 1) * (4.6 - u), 0.7);
      look(p[0] + 2 - u * 1.5, max(p[1] + 1.1, 0.8), z, (p[0] + q[0]) / 2 - 0.5, p[1] + 0.1, (p[2] + q[2]) / 2, 46);
    },
    chase: (t, u) => {
      const [back, front] = [middle(t - 1.4), middle(t - 0.45)];
      const side = sin(u * 3 + 1) * 3.4;
      look(back.x - 3, max(1.0, back.y + 1.6 + u), inCanal(back.x - 3, back.z + side), front.x + 2, front.y + 0.2, front.z, 60, sin(t * 0.8) * 0.06);
    },
    under: (t, u) => {
      const at = middle(t - 0.7);
      look(at.x + 8 - u * 7, -3.6, inCanal(at.x, at.z + 5.5 - u * 2), at.x - 2, 0, at.z, 62);
    },
    // the 64 houses of the equalizer, square on across the canal, mirrored, the shoals going by before them
    mirror: (t, u) => {
      const x = middle(t - 0.6).x + 6 - u * 4;
      look(x, 3.2, halfWidth(x) - 1.2, x + 1, 5.4, -halfWidth(x) - 3.6, 62);
    },
    mirror2: (t, u) => {
      const x = middle(t - 0.6).x - 4 + u * 9;
      look(x, 2.2, -halfWidth(x) + 1.2, x + 3, 5.6, halfWidth(x) + 3.6, 66);
    },
    houses: (t, u) => {
      const at = middle(t - 0.7);
      const x = at.x - 2 + u * 6;
      look(x - 13, 4.6 - u, inCanal(x - 13, 7, 0.6), x + 9, 5.4, -halfWidth(at.x) - 3.6, 58);
    },
    band: (t, u) => {
      const at = middle(t - 0.6);
      look(at.x - 15 + u * 3, 1.5, 0.8, at.x + 14, 5.6, 0, 70);
    },
    deep: (t, u) => {
      // from the floor of the sunken hall: the shoals pass overhead as a ceiling
      const at = middle(t - 0.7);
      look(at.x + 5 - u * 6, -11.8 + u, inCanal(at.x, at.z + 3.5, 2.5), at.x - 1.5, at.y - 0.5, at.z, 72);
    },
    pillars: (t, u) => {
      const at = middle(t - 0.9);
      look(at.x - 15 + u * 5, -9.6, 1.5, at.x + 3, -6.8, 0, 62);
    },
    basin: (t, u) => {
      const at = middle(t - 0.8);
      look(at.x - 19 + u * 7, 6.5 - u * 3, inCanal(at.x, 4.5), at.x + 5, 1.6, 0, 62);
    },
    keel: (t, u, shot, end) => {
      // under water, across the shoals to the keel and the chains of the ship they pass under
      const reach = middle(mix(shot.from, end, 0.5) - 0.6).x;
      const ship = city.shipList.reduce((best, one) => (abs(one.x - reach) < abs(best.x - reach) ? one : best), city.shipList[0]);
      look(ship.x - 9 + u * 6, -4.3 + u * 0.5, ship.z - sign(ship.z) * 15, ship.x + 1, -0.9, ship.z, 70);
    },
    weir: (t, u) => look(city.weirX - 11 + u * 4, 2.8, inCanal(city.weirX - 8, 7.6), city.weirX - 0.5, 1.8, 0, 58),
    weirfront: (t, u) => look(city.weirX - 19 + u * 5, 2.4 - u * 0.6, 2.4, city.weirX + 1, 2.2, 0, 52),
    hall: (t, u) => {
      const at = middle(t - 0.8);
      look(at.x - 17 + u * 4, 5 - u * 1.4, 1.4, at.x + 8, 3.2, -0.4, 70);
    },
    columns: (t, u) => {
      const at = middle(t - 0.6);
      look(at.x - 9 + u * 3, 1.7, 0.6, at.x + 3, 0.9, at.z * 0.3, 70);
    },
    stalls: (t, u) => {
      const at = middle(t - 0.6);
      look(at.x - 11 + u * 3, 3.4, -2.4, at.x + 3, 1.9, halfWidth(at.x) - 1, 60);
    },
    rain: (t, u) => {
      const at = middle(t - 0.7);
      look(at.x - 12, 5.4 - u * 2, inCanal(at.x - 12, 3.5), at.x + 4, 2.4, -1, 62);
    },
    drop: (t, u) => {
      // side on to the one fish, its light going off and on; further off in a tall picture, which is narrower
      const back = isTall ? 1.95 : 1;
      const x = loneX(t);
      look(x - 0.5 + u * 0.6, (2.5 - u * 0.5) * back, (-4.6 + u * 0.4) * back, x + 0.15, -0.35, 0, 40);
    },
    name: (t, u) => {
      const {x, z} = boat.position;
      look(x + 8 - u * 2, 2.4, z + 9.5 - u * 1.5, x + 2.6, 0.9, z, 50);
    },
    sea: (t, u) => {
      const at = middle(t - 1);
      look(at.x - 26 - u * 6, 5 + u * 5, 8, at.x + 30, 3.5, -1, 55);
    },
    flood: (t, u) => {
      const x = way(t);
      const high = waveHeight(u);
      // over the water only, between the fronts, and above the hall's vault
      if (u < 0.24) look(x + 50 - u * 60, 8 + u * 20, inCanal(x + 40, 5, 1.5), x, 4 + high * 0.3, 0, 66);
      else if (u < 0.58) {      // in the curl
        const at = x + 19 - (u - 0.24) * 24;
        look(at, max(12.5, high * 0.55), inCanal(at, -9 + (u - 0.24) * 16, 1.2), x - 1, high * 0.5, 7, 80, 0.14);
      } else if (u < 0.8) look(x + 34, high + 19, 40 - (u - 0.58) * 40, x - 4, 6, 0, 55);
      else look(x - 30, 17, inCanal(x - 30, 7), x + 8, 4, 0, 58);
    },
    fly: (t, u) => {
      const centre = flyX;
      const at = middle(t - 0.3);
      if (u < 0.3) {            // in the shoal as it leaves the water, and on its heels through the open window
        const [p, q] = [route.red(t - 0.75), route.red(t - 0.2)];
        look(p[0], p[1] + 0.6, p[2], q[0], q[1], q[2], 72);
      } else if (u < 0.5) {
        const [back, now] = [route.red(t - 1.0), route.red(t - 0.3)];
        look(centre + (back[0] - centre) * 1.25, back[1] + 8, back[2] * 1.25, mix(centre, now[0], 0.55), now[1], now[2] * 0.55, 62, 0.14);
      } else if (u < 0.78) look(centre + 12 - (u - 0.5) * 30, 62, 32, centre, 12, 2, 57, (u - 0.5) * 0.8);
      else look(centre - 42 + (u - 0.78) * 20, 19, 30, centre, 24, 0, 62);      // above the roof gardens, whose beams stood before the lens
    },
    heart: (t, u) => {
      if (u < 0.25) look(heartX - 36 + u * 20, 22 - u * 12, 20, heartX, -3, 0, 56);
      else if (u < 0.5) look(heartX - 25 + (u - 0.25) * 8, 6, 9 - (u - 0.25) * 20, heartX + 2, -9, 0, 66);
      else if (u < 0.74) {
        const angle = (u - 0.5) * 3 + PI;
        const out = 13;
        look(heartX + cos(angle) * out, whirlDepth(out, u) + 5, sin(angle) * out, heartX - cos(angle) * 7, -13, -sin(angle) * 7, 76);
      } else look(heartX - 16, 66 + (u - 0.74) * 60, 12, heartX + 2, -4, 0, 58);
    },
  };

  // In each guest's view a small shoal of both colours crosses low in front of the animal, from side to side of the lens
  const crossList = ["heron", "cat", "swan"].map((view) => {
    const host = hostOf(view);
    if (!host) return null;
    const mid = (host.shot.from + host.end) / 2;
    views[view](mid, 0.5, host.shot, host.end);
    camera.updateMatrixWorld();
    const eye = camera.position.clone();
    const [right, up] = [V(), V()];
    camera.matrixWorld.extractBasis(right, up, V());
    const ray = camera.getWorldDirection(V()).addScaledVector(up, -0.6 * Math.tan((camera.fov * PI) / 360)).normalize();
    const far = min(8, max(3.5, (eye.y - 0.2) / max(0.05, -ray.y)));
    return {view, mid, from: host.shot.from, end: host.end, right: right.setY(0).normalize(), front: eye.addScaledVector(ray, far)};
  }).filter(Boolean);
  const crossing = [0, 1].map((side) => {
    const path = buildPathTexture((t) => {
      const one = crossList.find((cross) => t > cross.from - 3 && t < cross.end + 3);
      if (!one) return [0, -100, 0, 0];
      const along = (t - one.mid) * 2.1 + 1.2 - side * 1.6;
      return [one.front.x + one.right.x * along, max(-0.1, one.front.y) + side * 0.25, one.front.z + one.right.z * along, 0.55];
    }, seconds);
    return buildShoal({count: 24, random, path, colour: side ? 0x2a6cff : 0xff2038, size: 0.75, lagSpan: 1.5, detail: 1});
  });
  scene.add(...crossing.map((shoal) => shoal.mesh));

  // 6. The picture of one second
  const frameOf = (t) => {
    const index = max(0, shots.findLastIndex((shot) => shot.from <= t));
    const shot = shots[index];
    const end = shots[index + 1]?.from ?? seconds;
    return {shot, end, u: clamp((t - shot.from) / (end - shot.from))};
  };

  function place(t) {
    const frame = frameOf(t);
    views[frame.shot.view](t, frame.u, frame.shot, frame.end);
    camera.updateMatrixWorld();
    return frame;
  }

  const beatsBefore = (t, count) => beatList.filter((beat) => beat <= t).slice(-count);
  const colour = new THREE.Color();
  // the place the shoals are in, blended over four seconds, so their shape and the night change softly
  const around = (t, table) => {
    const sum = table.great.map(() => 0);
    for (let step = -4; step <= 4; step += 1) {
      table[route.placeAt(way(t + step * 0.5))].forEach((value, index) => { sum[index] += value / 9; });
    }
    return sum;
  };
  const tones = Object.fromEntries(Object.entries(MOOD).map(([name, list]) => [name, list.flatMap((hex) => new THREE.Color(hex).toArray())]));

  function paint(t, now, {shot}) {
    const event = eventAt(t);
    const u = event ? (t - event.from) / (event.to - event.from) : 0;
    const still = smooth(drop.from - 0.6, drop.from + 0.2, t) * (1 - smooth(drop.to - 0.5, drop.to + 0.2, t));
    const dawn = smooth(seconds * 0.92, seconds * 0.975, t);
    const violet = smooth(seconds * 0.9, seconds * 0.96, t);
    const view = camera.position;
    const high = smooth(10, 36, view.y);

    shared.now.value = t;
    shared.kick.value = now.kick;
    shared.dawn.value = dawn;
    shared.violet.value = violet;
    const bandList = shared.bandList.value;
    for (let index = 0; index < 64; index += 1) bandList[index] = max(song.bandsAt(t)[index], song.bandsAt(t - 0.07)[index] * 0.82);
    const flying = fly ? smooth(fly.from, fly.from + 3, t) : 0;
    shared.headX.value = way(t) + flying * 160 * (1 - smooth(fly?.to ?? 0, (fly?.to ?? 0) + 4, t)) + (fly && t > fly.to ? 30 : 0);

    // the shoals
    const flooding = event === flood && flood ? smooth(0, 0.2, u) * (1 - smooth(0.82, 1, u)) : 0;
    const soaring = event === fly && Boolean(fly);
    const whirling = event === heart && Boolean(heart);
    const shape = around(t, SHAPE);
    const middleX = middle(t - 0.8).x;
    const pier = city.pierList.find((x) => abs(x - middleX) < 30) ?? -1e5;
    const great = shot.view === "heart" || shot.view === "flight" ? 0.35 : 0;
    const guestView = crossList.some((one) => one.view === shot.view && one.from === shot.from);
    for (const {mesh, uniforms} of crossing) {
      mesh.visible = guestView;
      uniforms.now.value = t;
      uniforms.flare.value = now.kick;
      uniforms.shine.value = 0.9 + now.kick * 0.3;
      uniforms.bandList.value.set(bandList);
    }
    shoalList.forEach((shoal) => {
      const {uniforms} = shoal;
      uniforms.now.value = t;
      uniforms.flare.value = now.kick;
      uniforms.violet.value = violet * 0.75;
      uniforms.bandList.value.set(bandList);
      uniforms.shine.value = (1 - still) * (0.82 + now.kick * 0.22) * smooth(0, 5, t + 2) * (1 + flooding * 0.4);
      uniforms.gather.value = (event ? 1 : shape[0]) + now.snare * 0.3;
      uniforms.flat_.value = event ? 0.5 : shape[1];
      uniforms.lagSpan.value = shoal.long * (event ? 1 : shape[2]);
      uniforms.pierAt.value = event ? -1e5 : pier;
      uniforms.size.value = shoal.big * (1 + flooding * 0.9 + (soaring ? smooth(0.28, 0.45, u) * 0.9 : 0) + great);
    });
    const twinkle = still > 0 ? [1, 1, 0.04, 0.04, 1, 0.04, 1, 1][floor((t - drop.from) * 2.6) % 8] ?? 1 : 1;
    lone.mesh.visible = still > 0.01;
    lone.uniforms.now.value = t;
    lone.uniforms.shine.value = still * (0.5 + twinkle * 2.4);
    lone.uniforms.flare.value = twinkle * now.kick;
    lone.uniforms.bandList.value.set(bandList);

    // their light on the city
    for (let index = 0; index < LIGHTS; index += 1) {
      const side = index % 2;
      const share = floor(index / 2) / (LIGHTS / 2);
      const point = (side ? route.blue : route.red)(t - share * 2.1);
      shared.glowAt.value[index].set(point[0], point[1] + 0.4, point[2], (1 - still) * (0.34 + now.kick * 0.55 + now.loud * 0.2) * (1 - share * 0.4));
      shared.glowHue.value[index].copy(side ? BLUE : RED).lerp(VIOLET, violet * 0.8);
    }
    if (still > 0.01) {
      shared.glowAt.value[0].set(loneX(t), 0.1, 0, still * twinkle * 2.4);
      shared.glowHue.value[0].copy(BLUE);
    }

    // the night of this place, the haze to the horizon seen from above, and the morning at the end
    const mood = around(t, tones);
    scene.fog.color.setRGB(mood[0], mood[1], mood[2]).lerp(colour.setRGB(0.13, 0.12, 0.27), high).lerp(colour.set(0x9a6a74), dawn);
    scene.fog.density = view.y < 0 ? FOG * 4 : mix(FOG, 0.0046, high);
    city.setFog(scene.fog.density);
    const night = 1 + 0.95 * (1 - dawn);                                  // the houses lit a good part brighter until the morning
    moon.intensity = 2.1 * (1 - dawn) * night + high * 0.7;
    glowSide.color.set(0x2f6a78).lerp(colour.set(0xff9a60), dawn);
    glowSide.intensity = 0.8 * night + dawn * 1.1;
    glowSide.position.set(mix(-40, 60, dawn), mix(20, 10, dawn), mix(50, 0, dawn));
    fill.color.setRGB(mood[3], mood[4], mood[5]);
    fill.intensity = (1.6 + now.loud * 0.4) * night + dawn * 0.6 + high * 1.1;

    // the water and what lies under it
    shared.heartAt.value.set(whirling ? heartX : -1e5, 0);
    shared.ringAt.value.set(soaring ? flyX : heartX, 0);
    shared.dropAt.value.set(loneX(drop.from) + 3.2, 0.5, shot.view === "drop" ? still : 0, max(0, t - drop.from));
    water.uniforms.whirl.value = whirling ? 1 : 0;
    water.uniforms.calm.value = mix(1, 0.14, still) * (event === flood && flood ? 2.4 : 1);
    water.mesh.position.set(view.x, 0, 0);
    bed.position.set(Math.round(view.x / 2) * 2, 0, 0);
    bed.visible = view.y < 40;
    city.show(view.x, view.y > 40 ? 520 : 320);
    whirl.mesh.visible = whirling;
    caught.group.visible = whirling && u > 0.12;
    rimSpray.visible = whirling;
    if (whirling) {
      whirl.uniforms.deep.value = -whirlDepth(0, u) / 1.25;
      caught.show(t, u);
      rimSpray.material.uniforms.centre.value.set(heartX, 0, 0);
      rimSpray.material.uniforms.box.value.set(BASIN - 2, 1, 1);
      rimSpray.material.uniforms.shine.value = smooth(0.05, 0.25, u);
    }
    const rings = whirling || soaring ? beatsBefore(t, 4) : [];
    shared.ringList.value.forEach((ring, index) => {
      const beat = rings[index];
      ring.set(beat !== undefined && beat >= event.from + 2 ? t - beat : 9, beatList.indexOf(beat) % 2);
    });
    wave.mesh.visible = event === flood && Boolean(flood);
    wreck.group.visible = wave.mesh.visible;
    if (wave.mesh.visible) {
      wave.mesh.position.set(way(t) + 6, 0, 0);
      wave.uniforms.high.value = waveHeight(u);
      wreck.group.position.set(way(t) + 6, 0, 0);
      wreck.show(t, waveHeight(u));
    }
    gate.group.visible = Boolean(flood) && t > flood.from - 0.2 && t < flood.from + 5;
    if (gate.group.visible) gate.show(t - gateT);
    window_.visible = soaring && u < 0.42;

    // no washing hangs before a guest
    for (const wash of city.washList) {
      wash.visible = !(shot.view === "heron" && abs(wash.position.x - heronAt.x) < 14 || shot.view === "cat" && abs(wash.position.x - catAt.x) < 14);
    }

    // motes, and the gutters that run over only while it rains
    for (const spout of city.spoutList) spout.visible = shot.view === "rain";
    rain.visible = shot.view === "rain";
    rain.material.uniforms.centre.value.set(view.x + 8, -1, view.z);
    rain.material.uniforms.box.value.set(46, 22, 36);
    const after_ = flood ? smooth(flood.from + 8, flood.from + 10, t) * (1 - smooth(flood.to + 2.5, flood.to + 5, t)) : 0;
    falling.visible = after_ > 0;
    falling.material.uniforms.shine.value = after_;
    falling.material.uniforms.centre.value.set(view.x + 18, 0, 0);
    falling.material.uniforms.box.value.set(70, 34, 50);
    // white water at the weir, and the burst of the gate
    const burst = flood ? smooth(gateT, gateT + 0.15, t) * (1 - smooth(gateT + 1.4, gateT + 3, t)) : 0;
    spray.visible = abs(view.x - city.weirX) < 60 || burst > 0;
    spray.material.uniforms.shine.value = burst > 0 ? burst * 1.4 : 1;
    spray.material.uniforms.centre.value.set(burst > 0 ? gate.group.position.x - 2 : city.weirX - 6, 0, 0);
    spray.material.uniforms.box.value.set(1, 1, burst > 0 ? 22 : halfWidth(city.weirX) * 2);
    // drops that fall off the fish in the air
    drips.visible = soaring && u < 0.55;
    drips.material.uniforms.centre.value.copy(middle(t - 0.35));
    drips.material.uniforms.box.value.set(9, 6, 9);
    mist.visible = dawn > 0;
    mist.material.uniforms.shine.value = dawn;
    mist.material.uniforms.centre.value.set(way(seconds * 0.96) + 70, 0.3, 0);
    mist.material.uniforms.box.value.set(150, 7, 110);

    // the drop
    const since = t - drop.from;
    dropping.group.visible = still > 0.01;
    dropping.group.position.set(loneX(drop.from) + 3.2, 0, 0.5);
    dropping.show(((since % 2.3) + 2.3) % 2.3 + (since > 2.3 ? 0 : 0));

    // the guests, each in its one view
    for (const name of ["heron", "cat", "swan"]) guests[name].visible = shot.view === name && shot === hostOf(name)?.shot;
    guests.lantern.visible = shot.view === "rain";
    if (guests.cat.visible) {
      const fish = middle(t - 0.5).sub(guests.cat.position);
      // its head turns after the shoals as they go by
      guests.catHead.rotation.y = clamp(Math.atan2(-fish.z, fish.x) - guests.cat.rotation.y, -1.9, 1.9);
      // the tail swings along the wall, to one side on a beat and to the other on the next
      const count = beatList.findLastIndex((beat) => beat <= t);
      const [last, next] = [beatList[count] ?? 0, beatList[count + 1] ?? seconds];
      guests.catTail.rotation.z = 0.3 * cos(PI * (count + clamp((t - last) / (next - last))));
    }
    if (guests.lantern.visible) {
      const x = way(mix(shot.from, shot.from + 5, 0.5)) + 1;
      guests.lantern.position.set(x, 3.4 + sin(t * 1.7) * 0.25, -2.6);
      guests.lantern.rotation.z = sin(t * 1.3) * 0.12;
    }

    // one last flash far out, above the sea and beside the sun
    const last = t - snap(seconds - 2.2);
    flash.visible = last > 0;
    if (flash.visible) {
      flash.position.set(way(seconds * 0.96) + 190, 30, -34);
      flash.scale.setScalar(0.5 + 9 * exp(-last * 1.1) * min(1, last * 8));
      flash.material.opacity = exp(-last * 0.7);
    }
    boat.visible = shot.view !== "sea";                                    // past it the sea is empty, with no lamp at the picture's edge
  }

  function draw(t, now) {
    const frame = place(t);
    paint(t, now, frame);
    stage.render(t, now.kick * 0.3 + now.drop * 0.8);
  }

  // For the loader: is the camera inside something, and how much of the picture's width do the shoals fill
  function check(t) {
    const frame = place(t);
    // the lens as the stage will set it for the picture: wider in a tall one
    const fov = camera.fov;
    if (isTall) camera.fov = min(95, fov * 1.45);
    camera.updateProjectionMatrix();
    camera.fov = fov;
    const eye = camera.position;
    const solids = [];
    if (city.isInside(eye)) solids.push("house");
    if (abs(eye.z) > halfWidth(eye.x) + 0.05 && eye.y < 1.5 && !isSideCanal(eye.x, eye.z)) solids.push("quay");
    if (eye.y < -(route.placeAt(eye.x) === "deep" ? 13 : 4.8) && abs(eye.x - heartX) > BASIN) solids.push("bed");
    let [low, high] = [1, -1];
    const lonely = frame.shot.view === "drop";
    const pointList = [];
    if (lonely) pointList.push(V(loneX(t) - 2, -0.5, 0), V(loneX(t) + 2, -0.5, 0));
    else for (let lag = 0; lag <= 2.1; lag += 0.15) {
      for (const path of [route.red, route.blue]) {
        const [x, y, z, r] = path(t - lag);
        for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r], [0, 0]]) pointList.push(V(x + dx, y, z + dz));
      }
    }
    for (const point of pointList) {
      const seen = point.project(camera);
      if (seen.z > 1 || abs(seen.y) > 1.05 || abs(seen.x) > 1.4) continue;
      low = min(low, seen.x);
      high = max(high, seen.x);
    }
    return {view: frame.shot.view, solids, wide: max(0, clamp(high, -1, 1) - clamp(low, -1, 1)) / 2};
  }

  return {draw, shots, eventList, check};
}
