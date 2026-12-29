// Draws a song's video: opens visualizer_page.html in headless Chromium, draws every frame of the song, sends each to FFmpeg and lays the
// song under it.
//
// Usage: node render_visualizer.mjs --song song.flac --features song.json
//             --scenes ship | ship,city | random  [--seed 1] --output ship.mp4 [--stills 3,12.5] [--size 1920x1080] [--smear 4]
// --smear 4 draws every frame from 4 moments, so fast things are smeared as in a film; it takes about 4 times as long.
// --stills writes only pictures of these seconds. One scene fills the video; several change at the song's parts.
// --part 120-125 draws only these seconds of the song, to look at a part in motion or to measure how long a video takes.
// --look "hue=h=30:s=1.2" colours the video with these filters of FFmpeg.
// --card "RTX 5060 Ti" draws on that graphics card (Windows only); a video larger than 1920x1080 is encoded in H.265 by an NVIDIA card there.
import {execFileSync, spawn} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdir, readFile, readdir, rename, rm, writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
import path from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {parseArgs} from "node:util";
import {drawHeldPictures} from "./held_pictures.mjs";

const FOLDER = path.dirname(fileURLToPath(import.meta.url));
const END_FADE_S = 1.2;
const PIECE_FRAMES = 300;    // of a video larger than 1920x1080, 10 seconds: about 4 minutes of drawing in 8K
const SHORT_MOST_S = 179.5;  // YouTube shows a tall video as a Short only when it lasts less than 180 s
const {values: options} = parseArgs({options: {song: {type: "string"}, features: {type: "string"},
  scenes: {type: "string"}, seed: {type: "string", default: "1"}, output: {type: "string"}, stills: {type: "string", default: ""},
  size: {type: "string", default: "1920x1080"}, smear: {type: "string", default: "1"}, card: {type: "string", default: ""}, part: {type: "string", default: ""},
  look: {type: "string", default: ""}}});
const smear = Number(options.smear);
if (!Number.isInteger(smear) || smear < 1) throw new Error("--smear is a whole number from 1 on");
for (const name of ["song", "features", "scenes", "output"]) if (!options[name]) throw new Error(`--${name} is missing`);

const repo = path.dirname(FOLDER);  // its node_modules hold three.js and Playwright
const {chromium} = createRequire(path.join(repo, "package.json"))("playwright");
const [width, height] = options.size.split("x").map(Number);
const features = JSON.parse(await readFile(options.features, "utf8"));
if (height > width && features.seconds > SHORT_MOST_S) {
  features.seconds = SHORT_MOST_S;                       // the end fade below closes the picture and the song together
  features.frames = Math.floor(SHORT_MOST_S * features.fps);
}
const [partStart, partEnd] = options.part ? options.part.split("-").map(Number) : [0, features.seconds];
if (!(partStart >= 0 && partStart < partEnd && partEnd <= features.seconds)) throw new Error(`--part is two seconds of the song, such as 120-125, up to ${features.seconds}`);
const firstFrame = Math.round(partStart * features.fps);
const endFrame = options.part ? Math.min(features.frames, Math.round(partEnd * features.fps)) : features.frames;
const output = path.resolve(options.output);
await mkdir(path.dirname(output), {recursive: true});

// The page finds three.js through an import map, which only a copy of it with the repository's real folder can hold
const threeFolder = pathToFileURL(path.join(repo, "node_modules/three")).href;
const importMap = {imports: {three: `${threeFolder}/build/three.module.js`, "three/addons/": `${threeFolder}/examples/jsm/`}};
const pageFile = path.join(FOLDER, "visualizer_page.built.html");
await writeFile(pageFile, (await readFile(path.join(FOLDER, "visualizer_page.html"), "utf8"))
  .replace("<!--IMPORT MAP-->", `<script type="importmap">${JSON.stringify(importMap)}</script>`));

const drawnBy = {darwin: "metal", win32: "d3d11"}[process.platform] ?? "gl";       // how Chromium reaches the graphics card
const cardArguments = [];
if (options.card) {
  // Windows gives each card a new number at every start of the machine, 0 for a card that is no longer in it
  const ask = `Get-ChildItem HKLM:\\SOFTWARE\\Microsoft\\DirectX | ForEach-Object { Get-ItemProperty $_.PSPath } | Where-Object { $_.Description -like '*${options.card}*' -and $_.AdapterLuid } | ForEach-Object { $_.AdapterLuid }`;
  const number = BigInt(execFileSync("powershell", ["-NoProfile", "-Command", ask], {encoding: "utf8"}).trim().split(/\s+/)[0] || 0);
  if (!number) throw new Error(`there is no graphics card named ${options.card}`);
  cardArguments.push(`--use-adapter-luid=${number >> 32n},${number & 0xffffffffn}`);
}
const browser = await chromium.launch({args: ["--allow-file-access-from-files", `--use-angle=${drawnBy}`, "--enable-gpu", "--ignore-gpu-blocklist", ...cardArguments]});
const page = await browser.newPage({viewport: {width, height}});
const errorList = [];
const pageFailed = new Promise((resolve) => {        // a script with a mistake in it never starts, so nobody waits for it
  page.on("pageerror", (error) => { errorList.push(error.stack || String(error)); resolve(); });
});
page.on("console", (message) => message.type() === "error" && errorList.push(message.text()));
const stopOnError = async () => {
  if (!errorList.length) return;
  await browser.close();
  console.error(errorList.join("\n"));
  process.exit(1);
};
await page.addInitScript(() => window.addEventListener("webglcontextlost", () => { window.hasLostCard = true; }, true));

// Opens the page and builds the scenes; gives the plan of the shots
async function startPage() {
  // a machine that has just started reads the page's files slowly
  await page.goto(pathToFileURL(pageFile).href, {timeout: 180000});
  await Promise.race([pageFailed, page.waitForFunction(() => window.visualizer, null, {timeout: 300000}).catch(() => errorList.push("the page did not start"))]);
  await stopOnError();
  const shots = await page.evaluate(([song, scenes, seed]) => window.visualizer.load(song, scenes, seed), [features, options.scenes, Number(options.seed)])
    .catch((error) => errorList.push(error.message));
  await stopOnError();

  return shots;
}
const plan = await startPage();
console.log("plan", JSON.stringify(plan));
const isCardLost = () => page.evaluate(() => Boolean(window.hasLostCard) || [...document.querySelectorAll("canvas")].some((canvas) => canvas.getContext("webgl2")?.isContextLost()));

// The shutter of a film camera is open for half of each frame
const drawAt = (second) => page.evaluate(([time, open, count]) => (count > 1 ? window.visualizer.drawSmeared(time, open, count) : window.visualizer.draw(time)),
                                         [second, 0.5 / features.fps, smear]);
if (options.stills) {
  for (const second of options.stills.split(",").map(Number)) {
    await drawAt(second);
    await page.screenshot({path: output.replace(/\.mp4$/, `-${String(second).padStart(5, "0")}.jpg`), type: "jpeg", quality: 88});
  }
  await stopOnError();
  await browser.close();
  process.exit(0);
}

const started = Date.now();
const fadeStart = Math.max(0, partEnd - partStart - END_FADE_S);
const lookList = options.look ? [options.look] : [];         // before the fade, so grain and brightness go dark with the picture
const isLarge = width * height > 1920 * 1080;
const largeRate = Math.round((100 * width * height) / (7680 * 4320));          // megabits a second: YouTube asks for 80 to 160 for an 8K video of 30 frames
const largeCodec = process.platform === "win32" ? ["-c:v", "hevc_nvenc", "-preset", "p5", "-rc", "vbr", "-cq", "22"] : ["-c:v", "libx265", "-preset", "fast", "-crf", "20"];
const codecArguments = isLarge
  ? [...largeCodec, "-tag:v", "hvc1", "-maxrate", `${largeRate}M`, "-bufsize", `${2 * largeRate}M`, "-pix_fmt", "yuv420p"]
  : ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "10M", "-bufsize", "20M", "-pix_fmt", "yuv420p"];
const pictureInput = ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(features.fps), "-c:v", "mjpeg", "-i", "-"];
const songSound = ["-af", `afade=t=out:st=${fadeStart}:d=${END_FADE_S}`, "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart"];

// A drawing that was frozen for a while (pause_drawing.sh of Media Vibe Studio) wakes up in a picture whose time has run out: it takes that picture once more
async function takePicture() {
  const wish = {type: "jpeg", quality: 94};
  try {
    return await page.screenshot(wish);
  } catch (error) {
    if (error.name !== "TimeoutError") throw error;
    console.log("a picture took too long and is taken once more");
    return page.screenshot(wish);
  }
}

// Draws the frames from `from` up to `to` and gives each to one run of FFmpeg
async function drawInto(ffmpegArguments, from, to) {
  const encoder = spawn("ffmpeg", ffmpegArguments, {stdio: ["pipe", "inherit", "inherit"]});
  const encoded = new Promise((resolve, reject) => encoder.on("close", (code) => (code ? reject(new Error(`ffmpeg ended with ${code}`)) : resolve())));
  await drawHeldPictures({from, to, isCardLost,
    async drawPicture(frame) {
      await drawAt(frame / features.fps);
      return takePicture();
    },
    startAgain() {
      errorList.length = 0;                // what the page said while it had no card
      return startPage();
    },
    async send(picture, frame) {
      await stopOnError();
      if (!encoder.stdin.write(picture)) await new Promise((resolve) => encoder.stdin.once("drain", resolve));
      if (frame % 300 === 0) console.log(`frame ${frame} of ${endFrame}`);
    }});
  await stopOnError();
  encoder.stdin.end();
  await encoded;
}

// An 8K video takes over an hour, so it is drawn in pieces that stay on the disk until it is whole: a drawing that broke off goes on after its
// last whole piece. The folder's name holds a sum of all the pieces are made from, so pieces of another drawing are never taken. The song is laid
// under it at the end; `-shortest` beside the pictures would hold ten seconds of raw 8K pictures in memory, about 16 GB.
async function drawInPieces() {
  const sum = createHash("sha256").update(JSON.stringify([features, options.scenes, options.seed, options.size, smear, options.part, ...lookList]));
  for (const folder of ["scenes", "kit"]) {
    const isOwn = (name) => folder === "kit" || options.scenes.split(",").includes(name.replace(/\.js$/, ""));
    for (const name of (await readdir(path.join(FOLDER, folder))).filter((name) => name.endsWith(".js") && isOwn(name)).sort()) {
      const text = await readFile(path.join(FOLDER, folder, name), "utf8");
      if (folder === "scenes" || options.scenes.split(",").some((scene) => name.startsWith(scene))) sum.update(text);
    }
  }
  const pieceFolder = output.replace(/\.mp4$/, `-pieces-${sum.digest("hex").slice(0, 10)}`);
  await mkdir(pieceFolder, {recursive: true});
  const lastStart = Math.max(firstFrame, endFrame - Math.ceil((END_FADE_S + 1) * features.fps));      // the fade lies whole in the last piece
  const startList = [];
  for (let frame = firstFrame; frame < lastStart; frame += PIECE_FRAMES) startList.push(frame);
  startList.push(lastStart);
  const nameList = startList.map((frame) => `piece-${String(frame).padStart(6, "0")}.mp4`);
  const doneList = new Set(await readdir(pieceFolder));
  for (const [number, from] of startList.entries()) {
    if (doneList.has(nameList[number])) continue;
    const to = startList[number + 1] ?? endFrame;
    const fade = to === endFrame ? [`fade=t=out:st=${Math.max(0, (to - from) / features.fps - END_FADE_S)}:d=${END_FADE_S}`] : [];
    const filterList = [...lookList, ...fade];
    const filters = filterList.length ? ["-vf", filterList.join(",")] : [];
    const unfinished = path.join(pieceFolder, "unfinished.mp4");
    await drawInto([...pictureInput, ...filters, ...codecArguments, "-an", unfinished], from, to);
    await rename(unfinished, path.join(pieceFolder, nameList[number]));
  }
  const listFile = path.join(pieceFolder, "pieces.txt");
  await writeFile(listFile, nameList.map((name) => `file '${name}'\n`).join(""));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listFile, "-ss", String(partStart), "-t", String((endFrame - firstFrame) / features.fps),
                          "-i", options.song, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-tag:v", "hvc1", ...songSound, output], {stdio: "inherit"});
  await rm(pieceFolder, {recursive: true});
}

if (isLarge) await drawInPieces();
else await drawInto([...pictureInput, "-ss", String(partStart), "-i", options.song, "-map", "0:v", "-map", "1:a", "-vf", [...lookList, `fade=t=out:st=${fadeStart}:d=${END_FADE_S}`].join(","),
                     ...codecArguments, ...songSound, "-shortest", output], firstFrame, endFrame);
await browser.close();
const seconds = (Date.now() - started) / 1000;
const record = {video: path.basename(output), scenes: options.scenes, seed: Number(options.seed), plan, size: options.size,
                videoSeconds: partEnd - partStart, renderSeconds: Math.round(seconds), madeAt: new Date().toISOString()};
await writeFile(output.replace(/\.mp4$/, ".json"), JSON.stringify(record, null, 1));
console.log(`${(partEnd - partStart).toFixed(1)} s of video in ${seconds.toFixed(0)} s: ${output}`);
