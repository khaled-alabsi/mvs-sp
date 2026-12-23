// How the shapes of the effect `fractal` are marched and lit: wet stone with a glow of its own in every fold, the red heart at the far
// end, one drop of water, the door from the planet into the shaft, and the mouth in a wall in which the whole shaft opens again.
import {BANDS, COMMON, PERIOD, WALL} from "./fractal-forms.js";

export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

export const FRAGMENT = `${COMMON}
uniform vec3 eye, eye2;
uniform mat3 turn, turn2;
uniform float lens, heartGain, portalScale, diving, hueStep, hueBase, runAge, runPower, glory;
uniform vec3 colourA, colourB, colourC, oldA, oldB, oldC, dropAt;
uniform float frontAt;
uniform vec4 echoAge;
vec3 cA, cB, cC;
float hueTurn = 0.0;
bool sank = false;                  // the last ray went down to the heart
uniform float dropWide, named;
uniform int bodyFirst, behind;

const vec3 HEART = vec3(1.0, 0.035, 0.02);

// The colours at a depth: a new part's colours come up out of the depth and run through the walls towards the eye
void coloursAt(float depth) {
  float fresh = smoothstep(-0.2, 0.2, depth - frontAt);
  cA = mix(oldA, colourA, fresh);
  cB = mix(oldB, colourB, fresh);
  cC = mix(oldC, colourC, fresh);
}
// The three colours as one ring: a runs into b, b into c, c into a. Each world inside a world takes them one step on
vec3 ringOf(float s) {
  s = fract(s + hueTurn) * 3.0;
  return s < 1.0 ? mix(cA, cB, smoothstep(0.25, 0.75, s)) : s < 2.0 ? mix(cB, cC, smoothstep(1.25, 1.75, s)) : mix(cC, cA, smoothstep(2.25, 2.75, s));
}
// Echoes of each strong kick, a flower of light that runs down the shaft and fades
float echoes(float depth, float phi) {
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    float age = echoAge[i];
    float off = depth + 0.09 * sin(phi * 6.0 + age * 1.5) + 0.04 * sin(phi * 18.0) - age * 1.5 + 0.2;
    sum += exp(-off * off * 70.0) * exp(-age * 0.8);
  }
  return sum;
}

vec3 normalAt(vec3 p, float e) {
  vec4 t;
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e, e, t) + k.yyx * map(p + k.yyx * e, e, t) + k.yxy * map(p + k.yxy * e, e, t) + k.xxx * map(p + k.xxx * e, e, t));
}

// Six glows for the hall, where all colours burn at once: the part's three and each of them turned round the colour wheel
vec3 glowOf(int number) {
  int n = number - 6 * (number / 6);
  if (n == 0) return colourA;
  if (n == 1) return colourC.brg;
  if (n == 2) return colourB;
  if (n == 3) return colourA.brg;
  if (n == 4) return colourC;
  return colourB.gbr;
}

// What lies where no stone is
vec3 beyond(vec3 rd, mat3 look) {
  if (body == 1) {
    coloursAt(3.0);
    float off = length(rd - vec3(0.0, 0.0, -1.0));
    vec3 colour = HEART * (0.06 + beat * 1.5) * heartGain * exp(-off * off * 38.0) + HEART * (0.025 + beat * 0.12) * heartGain * exp(-off * 4.0);
    // Round the heart its shape again and again, each echo smaller, drawn in without end
    float ang = atan(rd.y, rd.x);
    float ring = log(max(off, 0.002) * (1.0 + 0.14 * sin(ang * 6.0 + time * 0.4) + 0.05 * sin(ang * 18.0 - time * 0.7)));
    float line = pow(0.5 + 0.5 * cos(ring * 11.0 + zoom * ${(2 * Math.PI / PERIOD).toFixed(6)} + time * 0.8), 8.0);
    colour += ringOf(ring * 0.55 + time * 0.05) * line * smoothstep(0.05, 0.14, off) * smoothstep(0.75, 0.25, off) * (0.22 + beat * 0.3) * heartGain;
    // Farther from the heart the light of more shaft, so a gap is never a black hole
    float more = soft(rd * 7.0 + vec3(0.0, 0.0, time * 0.1), vec3(512.0));
    colour += mix(mix(cA, cB, 0.5 + 0.5 * rd.y) * 0.06, ringOf(more * 2.0) * 0.16, pow(0.5 + 0.5 * sin(more * 34.0 - time * 2.0), 4.0)) * smoothstep(0.1, 0.5, off);
    return colour;
  }
  if (body == 2) {
    float haze = soft(rd * 3.0 + time * 0.1, vec3(512.0));
    float off = length(rd - look[2]);
    return mix(colourA, colourB, haze) * (0.11 + glory * (0.06 + haze * 0.14)) + HEART * (0.04 + beat * 0.5) * exp(-off * 5.0)
           + mix(colourC, vec3(1.0, 0.8, 0.55), 0.4) * glory * (0.3 + beat * 0.4) * exp(-off * 3.0);
  }
  // Space round the planet: a mist of two colours, cold stars
  float haze = soft(rd * 2.3 + 7.0, vec3(512.0)) * 0.65 + soft(rd * 6.0, vec3(512.0)) * 0.35;
  vec3 sky = mix(vec3(0.006, 0.008, 0.02), colourB * 0.22, pow(haze, 2.6)) + colourA * 0.15 * pow(soft(rd * 3.1 + 3.0, vec3(512.0)), 4.0);
  vec3 cell = floor(rd * 260.0);
  sky += vec3(0.7, 0.8, 1.0) * step(0.9975, chance(cell)) * smoothstep(0.5, 0.1, length(fract(rd * 260.0) - 0.5)) * 0.8;
  return sky;
}

// One ray through the body that is marched now, from \`start\` as far as \`limit\`. \`reached\` is false where nothing was met
vec3 trace(vec3 ro, vec3 rd, mat3 look, float pixel, float start, float limit, out bool reached) {
  float t = max(start, 0.005), d = 0.0, near = 1e5, glowNear = 0.0;
  vec4 trap;
  bool hit = false;
  sank = false;
  float far = min(limit, body == 0 ? 9.0 : body == 1 ? start + 3.2 : 14.0);
  eyeNow = ro;
  for (int i = 0; i < 140; i++) {
    vec3 p = ro + rd * t;
    d = map(p, t * pixel, trap);
    if (d < t * pixel * (body == 0 ? 0.9 : 0.85)) { hit = true; break; }
    if (body == 1) {
      glowNear += exp(-max(ribDistance, 0.0) / length(p) * 500.0) * 0.0012 * smoothstep(0.15, 0.6, t);
      if (length(p) < 0.018) { sank = true; break; }
    }
    near = min(near, d / t);
    t += d * 0.82;
    if (t > far) break;
  }
  // A ray that ran out of steps beside stone still shows that stone
  if (!hit && t < far && body != 0 && d < t * pixel * 8.0) hit = true;
  reached = hit;
  if (!hit) {
    vec3 colour = beyond(rd, look);
    if (body == 0) {
      float halo = exp(-max(near, 0.0) * 60.0);
      colour += mix(colourA, colourB, 0.5) * halo * 0.3 + HEART * halo * beat * 0.4;
    }
    return colour + colourA * glowNear;
  }
  vec3 p = ro + rd * t;
  float eps = max(t * pixel * (body == 0 ? 1.4 : 0.7), body == 0 ? 0.0004 : 0.0001);
  vec3 n = normalAt(p, eps);
  vec4 here;
  map(p, eps, here);
  bool isRib = body == 1 && ribDistance < eps * 3.0;
  bool isTooth = body == 1 && biteDistance < eps * 3.0;
  bool isLid = body == 1 && lidDistance < eps * 3.0;
  bool isMouth = body == 1 && mouthDistance < eps * 3.0;
  bool isFrame = body == 0 && frameDistance < eps * 3.0;
  // The stone's own coordinates, for its grain
  vec3 q = body == 0 ? p * 6.0 : p * 2.0;
  vec3 wrap = vec3(512.0);
  float depth = 0.0, theta = 0.0, phi = 0.0, r = length(p);
  if (body == 1) {
    q = unrolled(p, r, theta, phi);
    depth = -log(r);
    wrap = vec3(2.0, 512.0, 2.0);
  }
  float grain = soft(q * 6.0, wrap * 6.0) * 0.55 + soft(q * 18.0, wrap * 18.0) * 0.3 + soft(q * 54.0, wrap * 54.0) * 0.15;
  float footprint = t * pixel / (body == 1 ? r : 1.0) * (body == 0 ? 6.0 : ${(4 / (Math.PI * Math.sin(WALL))).toFixed(5)});
  float sharp = 1.0 - smoothstep(0.004, 0.03, footprint);
  grain = mix(0.5, grain, sharp);
  float pore = smoothstep(0.72, 0.8, soft(q * 14.0 + 3.0, wrap * 14.0)) * sharp;
  vec3 bump = vec3(soft(q * 24.0 + 1.0, wrap * 24.0), soft(q * 24.0 + 11.0, wrap * 24.0), soft(q * 24.0 + 21.0, wrap * 24.0)) - 0.5;
  n = normalize(n + bump * (body == 0 ? 0.25 : 0.45) * sharp);

  float ao = 0.0, reach = body == 0 ? 0.012 : body == 1 ? 0.012 * r : 0.04;
  vec4 spare;
  for (int i = 1; i <= 3; i++) {
    float h = reach * float(i) * 1.65;
    ao += clamp(map(p + n * h, h * 0.15, spare) / h, 0.0, 1.0) / 3.0;
  }
  ao = 0.18 + 0.82 * ao * ao;

  // The lamp that travels with the eye, a step ahead and to the side, and its long shadows. In a dive every world has it at one place
  vec3 lampAt = body == 0 ? ro * 1.35 + look * vec3(-1.5, 1.3, 0.0) : ro + look * vec3(0.13, 0.17, 0.2);
  if (body == 1) lampAt = mix(lampAt, vec3(0.11, 0.15, 1.18), diving);
  vec3 toLamp = lampAt - p;
  float away = length(toLamp);
  vec3 l = toLamp / away;
  float shade = 1.0, s = eps * 8.0;
  // What faces away from the lamp is dark already and casts no ray
  for (int i = 0; i < 10 && dot(n, l) > 0.03; i++) {
    float h = map(p + n * eps * 3.0 + l * s, s * 0.03, spare);
    shade = min(shade, 7.0 * h / s);
    s += clamp(h, eps * 6.0, away * 0.22);
    if (shade < 0.05 || s > min(away, body == 0 ? 1.2 : 0.7)) break;
  }
  shade = clamp(shade, 0.0, 1.0);

  coloursAt(body == 1 ? depth : 3.0);
  // Wet mineral; its own hue is faint, its colour comes from what glows
  vec3 base = body == 0 ? vec3(0.085, 0.075, 0.1) * (0.6 + 0.8 * soft(p * 5.0, wrap)) : vec3(0.062, 0.055, 0.075);
  base *= 0.5 + grain * 1.15;
  base *= 1.0 - pore * 0.6;
  float crack = 1.0 - smoothstep(0.0, 0.035, abs(soft(q * 3.0 + 9.0, wrap * 3.0) - 0.5));
  base *= 1.0 - crack * 0.5 * sharp;
  float facing = clamp(dot(n, -rd), 0.0, 1.0);
  float strength = body == 0 ? 4.6 : lamp * (body == 1 ? 3.3 : 4.6 * (1.0 + glory * 0.35)) /(1.0 + away * away * (body == 1 ? 1.2 : 0.3 * (1.0 - glory * 0.8)));
  vec3 lampColour = vec3(1.0, 0.86, 0.75) * strength;
  vec3 colour = base * lampColour * max(dot(n, l), 0.0) * shade * ao * 2.0;
  colour += base * (cB * (0.5 + 0.5 * n.y) + cA * (0.5 - 0.5 * n.x)) * ao * 1.8;
  // Two coloured lights from two sides, so every form has a warm and a cold flank
  vec3 sideways = body == 1 ? normalize(vec3(cos(time * 0.21), sin(time * 0.21), -0.55)) : look * vec3(0.85, -0.45, -0.25);
  vec3 opposite = body == 1 ? sideways * vec3(-1.0, -1.0, 1.0) : look * vec3(-0.4, 0.85, -0.3);
  colour += (base + 0.02) * (cA * pow(max(dot(n, sideways), 0.0), 1.6) + cB * pow(max(dot(n, opposite), 0.0), 1.6)) * ao * 2.8;
  float wet = smoothstep(0.35, 0.75, soft(q * 2.0 + 5.0, wrap * 2.0));
  vec3 half_ = normalize(l - rd);
  float rim = pow(1.0 - facing, 3.0);
  // A skin of oil on the wet stone: its hue runs through the three colours as it turns from the eye
  vec3 film = ringOf(facing * 1.3 + soft(q * 2.5 + 1.0, wrap * 2.5) * 0.9 + time * 0.03);
  colour += mix(lampColour, film * strength * 1.3, 0.55) * pow(max(dot(n, half_), 0.0), mix(24.0, 200.0, wet)) * shade * ao * mix(0.12, 1.0, wet);
  colour += film * rim * (0.22 + wet * 0.5) * ao;

  // Colour flows through the walls in marbled streams, bent by their own noise, moving with the bass
  float along = body == 1 ? q.x * PI : length(p) * 9.0;
  float pulse = 0.65 + 0.35 * sin(along - flow * 2.0);
  float warp = body == 1 ? soft(q * 1.5 + 2.0, wrap * 1.5) + 0.5 * soft(q * 3.0 + 9.0, wrap * 3.0) : soft(p * 2.0 + 4.0, wrap) + 0.5 * soft(p * 4.5, wrap);
  float stream = (body == 1 ? q.x * 0.5 + q.y * 0.3 : length(p) * 1.4) + warp * 1.6 - flow * 0.07;
  float vein = pow(0.5 + 0.5 * sin(stream * 37.69911), 3.0);             // six streams to each round of the three colours
  float field = smoothstep(0.55, 1.0, warp);
  if (body != 2) colour += ringOf(stream) * (vein * (0.08 + 0.36 * field) + field * 0.07) * (0.6 + 0.5 * pulse) * (0.3 + 0.7 * ao) * (0.5 + grain);

  // And every fold has a glow of its own
  float level = here.x, inner = here.y, own = here.z;
  if (body == 1 && !isRib) {
    if (level >= 0.0 && level < 8.0) {
      // A hole is lit from deep inside: rings of its own colour round its middle, breathing
      float strong = level == 0.0 ? 0.55 : level == 1.0 ? 1.05 : 1.3;
      vec3 tint = ringOf(own * 3.0 + inner * 0.45 - time * 0.04);
      float rings = 0.55 + 0.45 * pow(0.5 + 0.5 * cos(inner * 19.0 - flow * 3.0 + own * 9.0), 2.0);
      colour += tint * smoothstep(1.02, 0.1, inner) * rings * strong * (0.18 + own * own * 1.3) * (0.55 + 0.45 * pulse) * (0.75 + grain * 0.5);
    } else if (level == 9.0) {
      // What juts out carries lights as deep sea animals do: spots, and soft bands running along it
      float spot = smoothstep(0.34, 0.12, length(fract(q * 7.0) - 0.5)) * step(0.55, soft(q * 7.0, wrap * 7.0)) * sharp;
      float stripe = smoothstep(0.1, 0.0, abs(soft(q * 4.0 + 8.0, wrap * 4.0) - 0.5));
      colour += cC * spot * 1.5 + ringOf(q.x * 0.5 + own) * stripe * (0.3 + 0.7 * pulse) * 0.55;
    }
  }
  if (body == 1) {
    colour += cC * echoes(depth, phi) * (0.18 + rim * 0.6) * ao;
    // On a loud beat light runs from the eye down the whole shaft
    float off = depth + 0.3 - runAge * 4.6 + 0.08 * sin(phi * 9.0);
    colour += mix(ringOf(depth * 0.4), vec3(1.0, 0.85, 0.65), 0.35) * exp(-off * off * 6.0) * runPower * (0.1 + 0.5 * ao) * (0.5 + grain);
  }
  if (body == 0) {
    if (here.z > 0.5) return mix(beyond(rd, look), HEART * (1.2 + beat * 3.5) * (0.4 + 1.2 * soft(p * 14.0 + time * 0.4, wrap)), 0.96);      // the heart itself
    float crevice = smoothstep(0.62, 0.12, here.x) * (1.0 - ao * 0.6);
    colour += HEART * (0.2 + beat * 2.2) * crevice;
    colour += ringOf(here.x * 1.2 - flow * 0.05) * smoothstep(0.2, 0.0, here.y) * (1.0 - crevice) * (0.3 + 0.5 * pulse) * smoothstep(0.3, 0.8, warp);
  }
  if (body == 2) {
    // Where a vault lies gives its colour, one flowing into the next
    float vault = soft(p * 1.3 + 5.0, vec3(512.0)) * 14.0;
    int one = int(mod(floor(here.x * 23.0 + here.z * 17.0), 6.0));
    colour += glowOf(one) * (smoothstep(0.22, 0.02, here.w) * 1.2 + smoothstep(0.06, 0.0, here.x) * 0.5) * (0.6 + 0.4 * pulse + beat);
    colour += glowOf(one + 2) * smoothstep(0.07, 0.0, here.z) * 0.8 * (0.6 + beat);
    colour += (base + 0.04) * mix(glowOf(int(vault)), glowOf(int(vault) + 1), smoothstep(0.3, 0.7, fract(vault))) * ao * (2.6 + glory * 0.4);
  }
  if (isRib) {
    // A rib is grown stone with light inside: it breaks out in thin uneven seams and at the tip
    float turns = (phi / (2.0 * PI) + 0.5) * ${BANDS}.0;
    float slot = floor(turns);
    int band = bandOf(slot);
    float inside = theta - (WALL + open - 0.035 - chance(vec3(slot, 3.0, 1.0)) * 0.02 - bands[band] * 0.17);
    float seam = smoothstep(0.09, 0.0, abs(soft(vec3(turns * 4.0, theta * 75.0, q.x * 40.0), vec3(${BANDS * 4}.0, 512.0, 80.0)) - 0.5));
    float glowTip = exp(-max(inside, 0.0) * 75.0);
    vec3 tint = ringOf(abs(slot / ${BANDS}.0 - 0.5) * 1.3 + q.x * 0.5 - time * 0.04);
    colour += tint * (seam * (0.3 + glowTip * 1.2) + glowTip * glowTip * 0.5) * (0.3 + bands[band] * 2.2) * smoothstep(0.1, 0.45, t);
  }
  if (isTooth) {
    // Pale bone among the dark colours, darker towards the root, its edge lit by the glow behind
    float seam = smoothstep(0.06, 0.0, abs(soft(vec3(phi * 9.0, theta * 30.0, log(r) * 12.0), vec3(512.0)) - 0.5));
    float grown = clamp((theta - gap) / max(WALL - gap, 0.05), 0.0, 1.0);
    vec3 bone = mix(vec3(0.85, 0.8, 0.66), mix(cA, cB, 0.5) * 0.12, smoothstep(0.3, 0.9, grown)) * (0.6 + grain * 0.8);
    colour = bone * (0.22 + 1.2 * max(dot(n, l), 0.0) * shade + 0.55 * facing * facing) * ao * lamp + cB * rim * 0.8;
    colour += cA * seam * (0.08 + beat * 1.0) * grown + HEART * beat * 0.4 * smoothstep(0.3, 0.1, theta);
  }
  if (isLid) {
    // An eyelid of skin, nearly black against the colours, its lash edge burning
    float over = theta - lidWide - 0.028 * abs(sin(phi * 9.0));
    float fold = pow(0.5 + 0.5 * cos(over * 120.0 + sin(phi * 18.0) * 1.5), 6.0);
    colour = colour * 0.12 + ringOf(over * 2.0 - time * 0.1) * fold * 0.3 * smoothstep(0.25, 0.0, over);
    colour += (mix(cB, vec3(1.0, 0.85, 0.6), 0.35) * smoothstep(0.035, 0.0, over) * 1.8 + HEART * smoothstep(0.012, 0.0, over) * 1.5) * (0.8 + beat);
  }
  if (isMouth) {
    // The wreath round the mouth in the wall: dark stone, lights running from knot to knot
    vec3 m = portalInto * (p - portalAt);
    float ang = atan(m.y, m.x);
    float bead = pow(0.5 + 0.5 * cos(ang * 12.0 - time * 4.0), 6.0);
    colour = colour * 0.4 + ringOf(ang / (2.0 * PI) * 3.0 + time * 0.1) * (bead * (1.6 + beat) + rim * 1.2 + 0.12) * ao;
  }
  if (isFrame) {
    // The name pressed into the cast concrete of the door
    vec3 v = p - doorAt;
    vec2 at = vec2(dot(v, doorX), dot(v, doorY)) / (doorWide * 4.3) + 0.5;
    vec3 concrete = vec3(0.07, 0.055, 0.1) * (0.5 + grain) * (1.0 - pore * 0.6);
    concrete += ringOf(length(vec2(dot(v, doorX), dot(v, doorY))) * 5.0 - time * 0.2) * pow(0.5 + 0.5 * sin(atan(dot(v, doorY), dot(v, doorX)) * 24.0 + length(v) * 90.0), 8.0) * 0.16;
    float press = texture2D(carved, at).r * named;
    float lit = texture2D(carved, at + vec2(0.004, -0.004)).r * named;
    colour = concrete * (0.5 + lampColour * max(dot(n, l), 0.0) * 0.16 * (0.4 + 0.6 * shade)) * ao;
    colour *= 1.0 - press * 0.75;
    colour += vec3(0.25, 0.22, 0.2) * max(press - lit, 0.0) + colourA * press * (0.12 + beat * 0.3);
  }
  if (body == 1) colour += HEART * beat * heartGain * (0.04 + 0.5 * pow(max(dot(n, vec3(0.0, 0.0, -1.0)), 0.0), 1.5)) * smoothstep(0.2, 2.6, depth) * ao * 0.55;

  // In the hall the colours change from vault to vault and with the distance, so near and far never match
  if (body == 2) {
    float turned = fract(soft(p * 0.8, vec3(512.0)) * 1.7 + t * 0.3 - time * 0.08 + here.x * 0.9) * 6.0;
    vec3 tone = mix(glowOf(int(turned)), glowOf(int(turned) + 1), smoothstep(0.3, 0.7, fract(turned)));
    colour = mix(colour, dot(colour, vec3(0.3, 0.55, 0.15)) * 1.35 * tone / max(dot(tone, vec3(0.33)), 0.12), 0.75);
  }

  // Depth: the walls sink towards black with a little of their colour, and at the very end into the glow
  if (body == 1) colour = mix(beyond(rd, look), colour, exp(-max(depth - 0.3, 0.0) * 0.62));
  if (body == 2) colour = mix(beyond(rd, look), colour, exp(-max(t - 1.5, 0.0) * 0.18 * (1.0 - glory * 0.7)));
  return colour + cA * glowNear * (0.5 + beat);
}

// How far along the ray the round opening lies at \`at\` that looks along \`facingTo\`, or nowhere
float openingAt(vec3 ro, vec3 rd, vec3 at, vec3 facingTo, float wide, float from) {
  float facing = dot(rd, facingTo);
  if (facing > -0.001) return 1e5;
  float t = dot(at - ro, facingTo) / facing;
  return t > from - 0.001 && length(ro + rd * t - at) < wide ? max(t, 0.0) : 1e5;
}

void main() {
  vec2 at = (2.0 * gl_FragCoord.xy - size) / size.y;
  float pixel = 2.0 * lens / size.y;
  vec3 ro = eye;
  vec3 rd = normalize(turn * vec3(at * lens, 1.0));
  mat3 look = turn;
  body = bodyFirst;
  vec3 extra = vec3(0.0);
  float kept = 1.0;

  // 1. One drop of water: the ray bends through it and sees the shaft upside down
  if (dropWide > 0.0) {
    vec3 v = ro - dropAt;
    vec3 stretch = vec3(1.0, 1.0, 0.72);            // it is drawn out along its fall
    vec3 a = v * stretch, b = rd * stretch;
    float A = dot(b, b), B = dot(a, b), C = dot(a, a) - dropWide * dropWide;
    float D = B * B - A * C;
    if (D > 0.0 && -B - sqrt(D) > 0.0) {
      float t = (-B - sqrt(D)) / A;
      vec3 n = normalize((v + rd * t) * stretch * stretch);
      float facing = clamp(dot(n, -rd), 0.0, 1.0);
      float fresnel = pow(1.0 - facing, 3.0);
      extra = mix(colourA, colourB, 0.5 + 0.5 * n.y) * fresnel * 0.9 + vec3(1.0, 0.95, 0.9) * pow(max(dot(reflect(rd, n), normalize(vec3(-0.5, 0.6, 0.6))), 0.0), 60.0) * 1.5
              + HEART * (0.15 + beat * 0.8) * pow(max(dot(n, vec3(0.0, 0.0, 1.0)), 0.0), 8.0);
      ro = ro + rd * t;
      rd = normalize(mix(rd, -n, 0.75));
      kept = 0.85;
    }
  }

  // 2. The ray goes from world to world: through the planet's door into the shaft, through the mouth in a wall into the shaft again,
  //    and through the gaps of an open or lace shaft into the hall behind it
  float start = 0.0;
  int world = 0;
  vec3 colour = vec3(0.0);
  for (int pass = 0; pass < 6; pass++) {
    float limit = 1e5;
    if (body == 0 && doorWide > 0.0) limit = openingAt(ro, rd, doorAt, doorN, doorWide * 1.05, start);
    if (body == 1 && portalWide > 0.0 && pass < 5) limit = openingAt(ro, rd, portalAt, portalN, portalWide, start);
    hueTurn = body == 1 ? hueBase + float(world) * hueStep : 0.0;
    bool reached;
    colour = trace(ro, rd, look, pixel, start, limit, reached);
    if (reached || pass == 5) break;
    if (limit < 1e4) {
      // Into the measure of the shaft inside: the opening is where the eye stands when it has flown in
      float scale = body == 0 ? 0.4 / doorWide : portalScale;
      mat3 into = body == 0 ? mat3(doorX.x, doorY.x, doorN.x, doorX.y, doorY.y, doorN.y, doorX.z, doorY.z, doorN.z) : portalInto;
      ro = into * (ro - (body == 0 ? doorAt : portalAt)) * scale + vec3(0.0, 0.0, 1.0);
      rd = into * rd;
      look = mat3(into * look[0], into * look[1], into * look[2]);
      start = limit * scale;
      if (body == 1) world += 1;
      body = 1;
    } else if (body == 1 && behind >= 0 && !sank) {
      body = behind;
      if (open == 0.0) kept *= 0.7;             // seen through lace, the hall stays behind it
      ro = eye2;
      rd = normalize(turn2 * vec3(at * lens, 1.0));
      look = turn2;
      start = 0.0;
    } else break;
  }
  gl_FragColor = vec4(max(colour * kept + extra, 0.0), 1.0);
}`;
