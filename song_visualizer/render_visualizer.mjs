// Draws a song's video: opens visualizer_page.html in headless Chromium, draws every frame of the song, sends each to FFmpeg and lays the
// song under it.
//
// Usage: node render_visualizer.mjs --song song.flac --features song.json
//             --scenes ship | ship,city | random  [--seed 1] --output ship.mp4 [--stills 3,12.5] [--size 1920x1080] [--smear 4]
// --smear 4 draws every frame from 4 moments, so fast things are smeared as in a film; it takes about 4 times as long.
// --stills writes only pictures of these seconds. One scene fills the video; several change at the song's parts.
import {spawn} from "node:child_process";
import {mkdir, readFile, writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
import path from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {parseArgs} from "node:util";

const FOLDER = path.dirname(fileURLToPath(import.meta.url));
const END_FADE_S = 1.2;
const SHORT_MOST_S = 179.5;  // YouTube shows a tall video as a Short only when it lasts less than 180 s
const {values: options} = parseArgs({options: {song: {type: "string"}, features: {type: "string"},
  scenes: {type: "string"}, seed: {type: "string", default: "1"}, output: {type: "string"}, stills: {type: "string", default: ""},
  size: {type: "string", default: "1920x1080"}, smear: {type: "string", default: "1"}}});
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
const output = path.resolve(options.output);
await mkdir(path.dirname(output), {recursive: true});

// The page finds three.js through an import map, which only a copy of it with the repository's real folder can hold
const threeFolder = pathToFileURL(path.join(repo, "node_modules/three")).href;
const importMap = {imports: {three: `${threeFolder}/build/three.module.js`, "three/addons/": `${threeFolder}/examples/jsm/`}};
const pageFile = path.join(FOLDER, "visualizer_page.built.html");
await writeFile(pageFile, (await readFile(path.join(FOLDER, "visualizer_page.html"), "utf8"))
  .replace("<!--IMPORT MAP-->", `<script type="importmap">${JSON.stringify(importMap)}</script>`));

const drawnBy = {darwin: "metal", win32: "d3d11"}[process.platform] ?? "gl";       // how Chromium reaches the graphics card
const browser = await chromium.launch({args: ["--allow-file-access-from-files", `--use-angle=${drawnBy}`, "--enable-gpu", "--ignore-gpu-blocklist"]});
const page = await browser.newPage({viewport: {width, height}});
const errorList = [];
page.on("pageerror", (error) => errorList.push(error.stack ?? String(error)));
page.on("console", (message) => message.type() === "error" && errorList.push(message.text()));
const stopOnError = async () => {
  if (!errorList.length) return;
  await browser.close();
  console.error(errorList.join("\n"));
  process.exit(1);
};
await page.goto(pathToFileURL(pageFile).href);
await page.waitForFunction(() => window.visualizer, null, {timeout: 300000}).catch(() => errorList.push("the page did not start"));
await stopOnError();
const plan = await page.evaluate(([song, scenes, seed]) => window.visualizer.load(song, scenes, seed), [features, options.scenes, Number(options.seed)])
  .catch((error) => errorList.push(error.message));
await stopOnError();
console.log("plan", JSON.stringify(plan));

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
const fadeStart = Math.max(0, features.seconds - END_FADE_S);
const encoder = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(features.fps), "-c:v", "mjpeg", "-i", "-",
  "-i", options.song, "-map", "0:v", "-map", "1:a", "-vf", `fade=t=out:st=${fadeStart}:d=${END_FADE_S}`,
  "-af", `afade=t=out:st=${fadeStart}:d=${END_FADE_S}`, "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "10M", "-bufsize", "20M", "-pix_fmt", "yuv420p",
  "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", output], {stdio: ["pipe", "inherit", "inherit"]});
const encoded = new Promise((resolve, reject) => encoder.on("close", (code) => (code ? reject(new Error(`ffmpeg ended with ${code}`)) : resolve())));
for (let frame = 0; frame < features.frames; frame += 1) {
  await drawAt(frame / features.fps);
  const picture = await page.screenshot({type: "jpeg", quality: 94});
  if (!encoder.stdin.write(picture)) await new Promise((resolve) => encoder.stdin.once("drain", resolve));
  if (frame % 300 === 0) console.log(`frame ${frame} of ${features.frames}`);
  await stopOnError();
}
encoder.stdin.end();
await encoded;
await browser.close();
const seconds = (Date.now() - started) / 1000;
const record = {video: path.basename(output), scenes: options.scenes, seed: Number(options.seed), plan, size: options.size,
                videoSeconds: features.seconds, renderSeconds: Math.round(seconds), madeAt: new Date().toISOString()};
await writeFile(output.replace(/\.mp4$/, ".json"), JSON.stringify(record, null, 1));
console.log(`${features.seconds.toFixed(1)} s of video in ${seconds.toFixed(0)} s: ${output}`);
