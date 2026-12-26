// The giant himself: one picture of an athlete, cut out, on a sheet that breathes. The fire behind him lights his edges, his eyes burn.
// In the song's extreme moments he stands in another pose for a few beats. `POSES` names each picture in `assets/`, all with a see-through
// background, and where his eyes are in it (0,0 is the picture's lower left corner).
import * as THREE from "three";
import track from "./sportgiant-face-track.js";

const POSES = {
  stand: {file: "sportgiant.png", eyes: [[0.436, 0.858], [0.549, 0.864]]},
  fight: {file: "sportgiant-fight.png", eyes: [[0.443, 0.782], [0.566, 0.783]]},
  roar: {file: "sportgiant-roar.png", eyes: [[0.430, 0.852], [0.557, 0.853]]},
};
const HEIGHT = 22.8;          // how tall his picture stands in the scene: the hood just stays inside the frame
const CHEST = new THREE.Vector2(0.5, 0.42);     // what a breath lifts most
const BREATHS_A_SECOND = 0.27;                  // a big man between two sets
const LUNGE = 0.16;                             // how much larger he is in the moment he takes a new pose

const pictureDict = Object.fromEntries(await Promise.all(Object.entries(POSES).map(async ([name, {file}]) => {
  const picture = await new THREE.TextureLoader().loadAsync(new URL(`../assets/${file}`, import.meta.url).href);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  return [name, picture];
})));

// His living face: the frames of a clip in which he breathes, blinks and moves his head, side by side in sheets, and the head's moves
// (scripts/song-videos/pack_living_face.py of media-vibe-studio writes both)
const FACE_SQUARE = {left: 190 / 768, bottom: 1 - 380 / 1024, wide: 380 / 768, high: 380 / 1024};     // where the clip lies in his picture
const FACE_MIDDLE = new THREE.Vector2(0.495, 0.5);                 // the face inside the clip, 0,0 at its lower left corner ...
const FACE_REACH = new THREE.Vector2(0.235, 0.36);                 // ... and how far it reaches: the hood's shadow begins there
const FACE_SPEED = 0.85;                                           // a giant moves a little slower than a man
// A track that names no sheets leaves him his still face
const sheetList = await Promise.all(Array.from({length: track.sheets}, async (_, number) => {
  const sheet = await new THREE.TextureLoader().loadAsync(new URL(`../assets/sportgiant-face-${number}.jpg`, import.meta.url).href);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.generateMipmaps = false;                                  // smaller copies would mix neighbouring frames
  sheet.minFilter = THREE.LinearFilter;
  return sheet;
}));

// Which frame of the clip stands at a moment: forward to its end and backward again, so it never jumps
function findFaceFrame(t) {
  const last = track.frames - 1;
  if (!last) return 0;
  const place = (t * track.fps * FACE_SPEED) % (2 * last);
  return place <= last ? place : 2 * last - place;
}

function readHeadMove(frame) {
  const first = Math.floor(frame), next = Math.min(first + 1, track.frames - 1), share = frame - first;
  return [0, 1].map((axis) => track.moves[first][axis] * (1 - share) + track.moves[next][axis] * share);
}

// One pose of him on its own sheet. Only the standing one wears the living face, which was made from that picture
function buildPose(name) {
  const picture = pictureDict[name];
  const shape = picture.image.width / picture.image.height;
  const restList = POSES[name].eyes.map(([aside, up]) => new THREE.Vector2(aside, up));
  const eyeList = restList.map((eye) => eye.clone());
  const isFaceAlive = name === "stand" && sheetList.length > 0;
  const uniforms = {picture: {value: picture}, now: {value: 0}, breath: {value: 0}, strength: {value: 0}, kick: {value: 0}, burn: {value: 0}, eyes: {value: 0},
                    eyeList: {value: eyeList}, chest: {value: CHEST}, shape: {value: shape},
                    isFaceAlive: {value: isFaceAlive}, faceNow: {value: sheetList[0] ?? null}, faceNext: {value: sheetList[0] ?? null}, cellNow: {value: new THREE.Vector2()}, cellNext: {value: new THREE.Vector2()},
                    faceShare: {value: 0}, faceMiddle: {value: FACE_MIDDLE}, faceReach: {value: FACE_REACH},
                    square: {value: new THREE.Vector4(FACE_SQUARE.left, FACE_SQUARE.bottom, FACE_SQUARE.wide, FACE_SQUARE.high)}};
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float breath, now, kick; uniform vec2 chest; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec2 away = (uv - chest) * vec2(1.0, 1.35);
        float near = exp(-dot(away, away) * 9.0);
        vec3 at = position;
        at.xy += (uv - vec2(0.5, 0.1)) * near * breath * 0.62;                     // the chest fills
        at.y += smoothstep(0.35, 0.75, uv.y) * breath * 0.16;                       // the shoulders and the head rise with it
        float head = smoothstep(0.52, 0.72, uv.y);
        at.x += head * (sin(now * 0.43) * 0.1 + sin(now * 1.07) * 0.04);            // a head is never quite still
        at.y -= head * kick * 0.1;                                                 // and it nods on the kick
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `uniform sampler2D picture; uniform float now, strength, kick, burn, eyes, shape; uniform vec2 eyeList[2]; varying vec2 vUv;
      uniform sampler2D faceNow, faceNext; uniform vec2 cellNow, cellNext, faceMiddle, faceReach; uniform float faceShare; uniform vec4 square; uniform bool isFaceAlive;
      // a place of the clip in the sheet: half a pixel stays free at the cell's edge, or its neighbour shines in
      vec3 readFace(sampler2D sheet, vec2 cell, vec2 at) {
        return texture2D(sheet, (cell + clamp(at, 0.002, 0.998)) / ${track.columns}.0).rgb;
      }
      void main() {
        vec4 him = texture2D(picture, vUv);
        // the living face lies over the still one, and ends softly in the shadow of the hood
        vec2 inFace = (vUv - square.xy) / square.zw;
        float cover = smoothstep(1.0, 0.72, length((inFace - faceMiddle) / faceReach));
        if (isFaceAlive && cover > 0.0) him.rgb = mix(him.rgb, mix(readFace(faceNow, cellNow, inFace), readFace(faceNext, cellNext, inFace), faceShare), cover);
        // white cloth and teeth are no lamps: only his eyes and the fire may glow
        him.rgb *= mix(1.0, 0.5, smoothstep(0.42, 0.95, dot(him.rgb, vec3(0.3, 0.59, 0.11))));
        // the edge the fire lights: where the picture's own cover ends a little further out. Torn by the flicker of the flames
        float outside = 0.0;
        for (int turn = 0; turn < 12; turn++) {
          float angle = float(turn) * 0.5236;
          vec2 way = vec2(cos(angle), sin(angle) * shape);
          outside += (1.0 - texture2D(picture, vUv + way * 0.006).a) * 0.6 + (1.0 - texture2D(picture, vUv + way * 0.016).a) * 0.4;
        }
        outside /= 12.0;
        float flicker = 0.8 + 0.2 * sin(now * 13.0 + vUv.y * 21.0) * sin(now * 7.3 + vUv.x * 9.0);
        vec3 edge = vec3(1.5, 0.42, 0.06) * smoothstep(0.02, 0.5, outside) * flicker * (0.25 + strength * 1.3 + kick * strength * 0.9);
        vec3 colour = him.rgb * (0.5 + strength * 0.62 + kick * strength * 0.35) + edge * (0.35 + him.rgb * 1.5);
        // light from the beams falls on his cheeks and his hood
        float glow = 0.0, fire = 0.0, core = 0.0;
        for (int one = 0; one < 2; one++) {
          vec2 away = (vUv - eyeList[one]) * vec2(shape, 1.0) * vec2(0.62, 1.7);      // as wide as an eye, never a round spot
          fire += exp(-dot(away, away) * 15000.0);
          core += exp(-dot(away, away) * 52000.0);
          glow += exp(-length((vUv - eyeList[one]) * vec2(shape, 1.0)) * 34.0);
        }
        vec3 heat = mix(vec3(1.7, 0.36, 0.05), vec3(1.9, 0.9, 0.5), burn);
        colour += vec3(3.2, 2.1, 1.1) * core * min(eyes * 1.7, 1.6);
        colour += heat * (fire * eyes * 2.0 + glow * min(eyes, 0.7) * (0.04 + him.rgb * 0.6)) + him.rgb * vec3(1.4, 0.4, 0.15) * glow * burn * 0.8;
        // his picture ends at the waist: it sinks into the dark, never at a cut
        float low = smoothstep(0.0, 0.24, vUv.y);
        // his forearms run out of the picture at its sides: there he melts into the dark as well
        float side = smoothstep(0.0, 0.05, min(vUv.x, 1.0 - vUv.x));
        gl_FragColor = vec4(colour * mix(0.08, 1.0, low) * side, him.a * side);
      }`,
  });
  const giant = new THREE.Mesh(new THREE.PlaneGeometry(HEIGHT * shape, HEIGHT, 48, 64).translate(0, HEIGHT / 2, 0), material);
  giant.renderOrder = 2;
  giant.show = ({t, strength, kick, eyes, burn}) => {
    const breath = 0.5 - 0.5 * Math.cos(t * BREATHS_A_SECOND * Math.PI * 2);
    Object.entries({now: t, breath: breath ** 1.4, strength, kick, burn, eyes}).forEach(([name, value]) => { uniforms[name].value = value; });

    // the two frames of the living face around this moment, and his eyes where they are in them
    const frame = findFaceFrame(t);
    [["faceNow", "cellNow", Math.floor(frame)], ["faceNext", "cellNext", Math.min(Math.floor(frame) + 1, track.frames - 1)]].forEach(([sheet, cell, number]) => {
      const place = number % track.framesASheet;
      uniforms[sheet].value = sheetList[Math.floor(number / track.framesASheet)] ?? null;
      uniforms[cell].value.set(place % track.columns, track.columns - 1 - Math.floor(place / track.columns));      // a sheet's first row is its top
    });
    uniforms.faceShare.value = frame - Math.floor(frame);
    const [aside, down] = isFaceAlive ? readHeadMove(frame) : [0, 0];
    eyeList.forEach((eye, number) => eye.set(restList[number].x + aside * FACE_SQUARE.wide, restList[number].y - down * FACE_SQUARE.high));
  };
  giant.findEyes = () => eyeList.map((eye) => giant.localToWorld(new THREE.Vector3((eye.x - 0.5) * HEIGHT * shape, eye.y * HEIGHT, 0.1)));

  return giant;
}

// He in all his poses; one stands there at a time. `pose` is its name, `since` how many seconds ago he took it
export function buildGiant() {
  const group = new THREE.Group();
  const poseDict = Object.fromEntries(Object.keys(POSES).map((name) => [name, buildPose(name)]));
  group.add(...Object.values(poseDict));
  let standing = poseDict.stand;
  group.show = ({pose, since, ...rest}) => {
    standing = poseDict[pose];
    for (const one of Object.values(poseDict)) one.visible = one === standing;
    // he lunges towards the viewer as he takes a pose and settles within half a second; every kick drives him forward again
    const lunge = Math.exp(-since * 6);
    const push = pose === "stand" ? 0 : rest.kick * 0.035;
    standing.scale.setScalar(1 + lunge * LUNGE + push);
    standing.position.y = -HEIGHT * 0.45 * (lunge * LUNGE + push);        // he grows around his chest, not up from his feet
    standing.show(rest);
  };
  group.findEyes = () => standing.findEyes();

  return group;
}
