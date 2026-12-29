// The place of a sport film: a photo with nobody in it, whose ground rushes past. The ground is the photo itself: on a road that runs to the horizon every point
// flies away from (or back to) the point where the road ends, and seen from the side every row of the ground slides by, the nearer the faster.
import * as THREE from "three";
import {buildSheet, VIEW_GLSL} from "./sportfilm-view.js";

export const BARS = 24;                 // so many beams of light stand on the horizon on each side
const TRAVEL = {none: 0, along: 1, across: 2};
const HILL = [0.05, 0.12, 0.2, 0.26, 0.2, 0.12, 0.05];

// A line of paint for the road: black where nothing is, white where the paint lies
function buildPaint(text) {
  const pen = Object.assign(document.createElement("canvas"), {width: 1024, height: 256}).getContext("2d");
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 1024, 256);
  pen.fillStyle = "#fff";
  pen.font = "900 220px Arial Black, Arial";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(text, 512, 138, 980);
  const paint = new THREE.CanvasTexture(pen.canvas);
  paint.anisotropy = 8;

  return paint;
}

export function buildPlace(viewUniforms) {
  const uniforms = {...viewUniforms, place: {value: null}, now: {value: 0}, travel: {value: 0}, way: {value: 0}, haste: {value: 0}, horizon: {value: 0.5}, vanish: {value: 0.5},
                    bars: {value: new Float32Array(BARS)}, hills: {value: new Float32Array(BARS)}, beams: {value: 0}, glow: {value: new THREE.Color(1, 0.42, 0.1)}, lamp: {value: 0}, light: {value: 1}, tint: {value: new THREE.Color(1, 1, 1)},
                    lit: {value: null}, lampLight: {value: null}, hasLamps: {value: false}, seats: {value: new THREE.Vector3(0, 1, 0)}, isLanes: {value: false}, curtain: {value: 0}, fan: {value: 0}, stairs: {value: new THREE.Vector3(0, 0, 0)}, depth: {value: new THREE.Vector3(0, 0, 1)}, full: {value: 0}, loudness: {value: 0},
                    walker: {value: new THREE.Vector3(0.5, 0, 0)}, turned: {value: 0}, walkerBob: {value: 0},
                    foot: {value: new THREE.Vector4(0.5, 0.05, 0.1, 0)}, paintGlow: {value: 0.25}, paint: {value: buildPaint("PJ ABSI")}, paintAt: {value: new THREE.Vector4(1.15, 0.6, 0.6, 0)}};
  const sheet = buildSheet(uniforms, `uniform sampler2D place, paint, lit, lampLight; uniform vec3 seats, stairs, depth; uniform bool isLanes, hasLamps; uniform float curtain, fan, full, loudness, paintGlow, now, way, haste, horizon, vanish, beams, lamp, light, bars[${BARS}], hills[${BARS}]; uniform int travel; uniform vec3 glow, tint;
    uniform vec4 foot, paintAt; uniform vec3 walker; uniform float turned, walkerBob; varying vec2 vAt; ${VIEW_GLSL}
    const float STEP_SHARE = 1.9;        // how much larger the ground grows until its second copy takes over
    vec3 readAlong(vec2 p) {
      vec2 end = vec2(vanish, horizon), away = p - end;
      vec3 sum = vec3(0.0);
      for (int turn = 0; turn < 2; turn++) {
        float share = fract(way + float(turn) * 0.5), much = 1.0 - abs(2.0 * share - 1.0);
        vec3 seen = vec3(0.0);
        for (int i = 0; i < 9; i++) seen += texture2D(place, end + away * pow(STEP_SHARE, -(share + haste * float(i) / 9.0))).rgb;
        sum += seen / 9.0 * much;
      }
      return sum;
    }
    vec3 readAcross(vec2 p) {
      float deep = max(0.0, horizon - p.y) * 1.7;
      vec3 sum = vec3(0.0);
      for (int i = 0; i < 12; i++) sum += texture2D(place, vec2(p.x + deep * (way + haste * float(i) / 12.0), p.y)).rgb;
      return sum / 12.0;
    }
    void main() {
      vec2 p = findPlace(vAt, 0.72);
      vec3 colour = texture2D(place, p).rgb;
      // somebody far off who is part of the photo walks: he and the light round him are turned about his own middle on every step
      if (walker.y > 0.0) {
        float near_ = smoothstep(walker.y * 3.4, walker.y, abs(p.x - walker.x) * SHAPE) * smoothstep(walker.z - 0.04, walker.z, p.y);
        vec2 stepped = vec2(p.x, p.y - walkerBob);
        vec3 step_ = mix(texture2D(place, stepped).rgb, texture2D(place, vec2(2.0 * walker.x - stepped.x, stepped.y)).rgb, turned);
        colour = mix(colour, step_, near_);
      }
      if (travel == 1) colour = mix(colour, readAlong(p), smoothstep(horizon + 0.05, horizon - 0.01, p.y));
      if (travel == 2) colour = mix(colour, readAcross(p), step(p.y, horizon));
      // into the depth: rows or frames of lights stand one behind the other down to one point. Each is a sound of its own, the deep ones near us, and
      // where its sound is loud the other photo takes the place of this one, so a red light turns green
      if (depth.x > 0.0) {
        // on the wet ground a light stands as an upright streak under itself, so there only the way to the side counts
        float off = max(max(abs(p.x - vanish) * SHAPE, (p.y - horizon) * depth.z), 0.0001);
        float place_ = clamp(log(off / depth.x) / log(depth.y / depth.x), 0.0, 0.999) * float(${BARS - 1});
        int near_ = int(floor(place_));
        float among = mix(bars[near_], bars[near_ + 1], fract(place_));
        vec3 other = texture2D(lit, p).rgb, still_ = texture2D(place, p).rgb, gain_ = other - still_;
        // only what a lamp makes lighter, and a lamp of the dark photo itself, follows its own sound. The sky has another blue in the other photo, so it
        // follows the whole music: with its own sound for each frame, square frames would hang in the air
        float lighter_ = max(gain_.r, max(gain_.g, gain_.b)), lamp_ = max(smoothstep(0.2, 0.5, lighter_), smoothstep(0.6, 0.8, max(still_.r, max(still_.g, still_.b))));
        // the mist round the lamps follows its sound and the neighbouring ones, so it ends softly and not at an upright edge
        float mist_ = smoothstep(0.1, 0.5, mix(hills[near_], hills[near_ + 1], fract(place_)));
        float burning = max(mix(mix(smoothstep(0.1, 0.5, loudness), mist_, smoothstep(0.0, 0.05, lighter_)), smoothstep(0.14, 0.55, among), lamp_), full) * seats.z;
        colour = mix(colour, other, burning);
        colour += max(vec3(0.0), other - 0.45) * burning * (0.4 + among);
      }
      // each lamp burns whole with its own sound, and what lies between lamps follows the nearest ones (sportfilm-lamps.js)
      else if (hasLamps && seats.z > 0.0) {
        float burning = texture2D(lampLight, clamp(p, 0.0, 1.0)).r;
        vec3 other = texture2D(lit, p).rgb;
        colour = mix(colour, other, burning * seats.z);
        colour += max(vec3(0.0), other - 0.45) * burning * seats.z * 0.7;
      }
      // the seats as an equalizer: the same photo with a light on every seat shows through as high as each sound reaches, the deep sounds in the middle
      else if (seats.z > 0.0) {
        // on lanes that run to one point each lane is a sound of its own, and its light shoots out of that point towards us
        vec2 lane = vec2(abs(p.x - vanish) * 1.75, horizon - p.y);
        // on stairs each step is a sound of its own, the deep ones below, and its light runs out from the middle to both sides
        bool isStairs = stairs.x > 0.0;
        float high_ = (p.y - seats.x) / (seats.y - seats.x), aside_ = abs(p.x - vanish);
        // on a hill whose rows would meet in a point above it each sound follows its rows: a place high up counts as the foot of its own row
        // (0.65: the rows that begin beside the picture come into it higher up and hold the highest sounds)
        if (fan > 0.0) aside_ *= 0.65 * (fan - seats.x) / max(fan - p.y, 0.05);
        float place_ = min(isStairs ? clamp(high_, 0.0, 1.0) : isLanes ? atan(lane.x, max(lane.y, 0.0)) / 1.5708 * 0.7 : aside_ * 2.0, 0.999) * float(${BARS - 1});
        int near_ = int(floor(place_));
        float among = mix(bars[near_], bars[near_ + 1], smoothstep(0.35, 0.65, fract(place_)));
        // a sky is a hanging curtain: neighbouring sounds flow into one another, thin rays stand in it, and its upper end fades out into the dark
        if (curtain > 0.0 || fan > 0.0) among = 0.55 * mix(bars[near_], bars[near_ + 1], fract(place_)) + 0.6 * mix(hills[near_], hills[near_ + 1], fract(place_));
        float ray_ = curtain > 0.0 ? (billow(vec2(p.x * 34.0 + now * 0.25, now * 0.4)) - 0.5) * 0.3 : 0.0;
        float reach = mix(isStairs ? 0.06 + among * 1.3 : isLanes ? 0.12 + among * 1.5 : among * 1.1 + ray_, 1.3 + curtain, full), soft_ = max(0.05, curtain);
        // ropes hang free in the air, so their light fades out above the highest and below the lowest one (stairs.z: how far)
        float edge_ = isStairs && stairs.z > 0.0 ? smoothstep(-stairs.z, 0.0, high_) * smoothstep(1.0 + stairs.z, 1.0, high_) : 1.0;
        if (fan > 0.0) edge_ *= smoothstep(-0.12, -0.03, high_);      // what lies before the hill stays dark
        float row = isStairs ? (stairs.z > 0.0 || high_ > 0.0 && high_ < 1.04 ? max(aside_ / mix(stairs.x, stairs.y, clamp(high_, 0.0, 1.0)), 0.001) : 9.0) : isLanes ? max(length(lane), 0.001) : high_;
        // on the floor lies the glow of what burns above it
        float burning = (row > 0.0 ? smoothstep(reach + soft_, reach - soft_, row) : clamp(reach, 0.0, 1.0)) * edge_;
        vec3 other = texture2D(lit, p).rgb;
        colour = mix(colour, max(colour, other), burning * seats.z);
        colour += max(vec3(0.0), other - 0.45) * burning * seats.z * (0.5 + among);
      }
      float bright = max(colour.r, max(colour.g, colour.b));

      // the beams: light that stands on the horizon as over a far city, the deep sounds in the middle, each beam as high as its own sound
      if (beams > 0.0) {
        float aside = abs(p.x - vanish) * SHAPE, place_ = aside / 0.036;
        int near_ = int(clamp(floor(place_), 0.0, float(${BARS - 1}))), next_ = int(clamp(floor(place_) + 1.0, 0.0, float(${BARS - 1})));
        float own = bars[near_], among = mix(hills[near_], hills[next_], fract(place_));
        float side_ = floor(place_) + (p.x > vanish ? 40.0 : 0.0);                    // no two rays stand or shine alike
        float core = exp(-pow((fract(place_) - 0.3 - 0.4 * chance(vec2(side_, 3.0))) / (0.1 + 0.16 * chance(vec2(side_, 7.0))), 2.0)) * chance(vec2(side_, 11.0)), up = p.y - horizon;
        // a wide glow whose upper edge is the sound, and in it a thin soft ray for each beam; on the ground only a faint gleam
        float haze = up > 0.0 ? exp(-up / (0.01 + among * 0.11)) : 0.22 * exp(up / (0.01 + among * 0.05));
        float ray = up > 0.0 ? exp(-up / (0.012 + own * 0.17)) : 0.0;
        colour += glow * (haze * among * 0.75 + ray * core * own * 0.5) * beams * exp(-aside * 1.2);
      }
      // the lamps in the photo burn brighter on each kick
      colour *= 1.0 + lamp * 1.3 * smoothstep(0.4, 0.95, bright);
      colour *= tint * light;

      // the shadow falls from the athlete's feet towards us, since the light stands behind him
      vec2 under = (p - foot.xy) / vec2(foot.z / SHAPE, foot.z * 0.2);
      float shade = exp(-dot(under, under) * 1.2) + 0.5 * exp(-pow((p.x - foot.x) * SHAPE / (foot.z * (0.5 + max(0.0, foot.y - p.y) * 3.0)), 2.0)) * smoothstep(foot.y + 0.01, foot.y - 0.05, p.y);
      colour *= 1.0 - foot.w * min(shade, 1.0);

      // the name, painted on the road and worn by it
      if (paintAt.w > 0.0 && p.y < horizon) {
        float far = 0.5 / (horizon - p.y);
        vec2 inPaint = vec2((p.x - vanish) * SHAPE * far / paintAt.z + 0.5, (far - paintAt.x) / paintAt.y);
        if (all(greaterThan(inPaint, vec2(0.0))) && all(lessThan(inPaint, vec2(1.0)))) {
          // bare asphalt under the letters, so the road's white line does not run through the name
          vec3 bare = texture2D(place, p + vec2(0.07, 0.0)).rgb * tint * light;
          if (depth.x > 0.0 || isLanes) bare = mix(bare, texture2D(lit, p + vec2(0.07, 0.0)).rgb * tint * light, full);
          colour = mix(colour, bare, paintAt.w * smoothstep(0.0, 0.12, inPaint.y) * smoothstep(1.0, 0.88, inPaint.y) * smoothstep(0.24, 0.16, abs(inPaint.x - 0.5)));
          float worn = smoothstep(0.25, 0.6, billow(inPaint * vec2(60.0, 22.0)) + 0.25);
          colour = mix(colour, vec3(0.8, 0.76, 0.7) * (paintGlow + bright * 1.4) * light, texture2D(paint, inPaint).r * worn * paintAt.w);
        }
      }
      gl_FragColor = vec4(colour, 1.0);
    }`, 0);

  // `travel`: "along" the road, "across" the picture, or "none"; `way` is how far it has gone and `haste` how much of it one picture smears
  // `walker`: [his middle, half his width, where his feet are] of somebody in the photo; `turned` goes from 0 to 1 and back with each of his steps
  sheet.show = ({picture, t, travel = "none", way = 0, haste = 0, horizon = 0.5, vanish = 0.5, barList = null, beams = 0, lamp = 0, light = 1, foot = null, shade = 0, paint = 0, walker = null, turned = 0, walkerBob = 0,
                 litPicture = null, lampLight = null, seats = null, isLanes = false, curtain = 0, fan = 0, stairs = null, depth = null, full = 0, paintSpot = [1.15, 0.6, 0.6], paintGlow = 0.25}) => {
    // `paintGlow`: how light the name's paint is where the ground is black
    // `litPicture`: the same photo with its seats lit; `seats`: [lowest row, highest row, how much they shine]; `isLanes`: the lights are lines that run to
    // the point (`vanish`, `horizon`); `stairs`: the lights lie on the edges of steps or on ropes, [half the width of the lowest lit one, of the highest,
    // how softly the light ends above and below them, 0 or left out: at once];
    // `depth`: the lights stand one behind the other down to the point, [how far from it the nearest are, the farthest, how many times wider than
    // high a frame of lights is (1 when left out)], in shares of the picture's height; `full`: 1 when every seat burns
    // `lampLight`: how much light lies on each point of the photo, from sportfilm-lamps.js
    uniforms.lit.value = litPicture;
    uniforms.lampLight.value = lampLight;
    uniforms.hasLamps.value = Boolean(lampLight);
    uniforms.depth.value.set(...(litPicture && depth ? [depth[0], depth[1], depth[2] ?? 1] : [0, 0, 1]));
    uniforms.stairs.value.set(...(stairs ?? [0, 0]), ...(stairs?.length === 3 ? [] : [0]));
    uniforms.isLanes.value = isLanes;
    uniforms.curtain.value = curtain;                // the lights are a sky: how softly each part of it ends upwards, in shares of its height
    uniforms.fan.value = fan;                        // the lights lie in rows up a hill: how high above the picture's bottom the rows would meet, over `vanish`
    uniforms.seats.value.set(...(litPicture && seats ? seats : [0, 1, 0]));
    uniforms.full.value = full;
    uniforms.paintGlow.value = paintGlow;
    uniforms.walker.value.set(...(walker ?? [0.5, 0, 0]));
    Object.entries({place: picture, now: t, travel: TRAVEL[travel], way, haste, horizon, vanish, beams: barList ? beams : 0, lamp, light, turned, walkerBob}).forEach(([name, value]) => { uniforms[name].value = value; });
    if (barList) {
      uniforms.bars.value.set(barList);
      uniforms.loudness.value = barList.reduce((sum, bar) => sum + bar, 0) / barList.length;
      // the wide glow follows the sounds as soft hills: each point is what it and three neighbours on each side show
      uniforms.hills.value.set(barList.map((_, place) => HILL.reduce((sum, share, number) => sum + share * barList[Math.min(BARS - 1, Math.abs(place + number - 3))], 0)));
    }
    if (foot) uniforms.foot.value.set(foot[0], foot[1], foot[2], shade);
    else uniforms.foot.value.w = 0;
    uniforms.paintAt.value.set(...paintSpot, paint);
  };

  return sheet;
}
