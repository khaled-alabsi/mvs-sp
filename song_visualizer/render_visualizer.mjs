// Draws a song's video: opens visualizer_page.html in headless Chromium, draws every frame of the song, sends each to FFmpeg and lays the
// song under it.
//
// Usage: node render_visualizer.mjs --song song.flac --features song.json
//             --scenes ship | ship,city | random  [--seed 1] --output ship.mp4 [--stills 3,12.5] [--size 1920x1080] [--smear 4]
// --smear 4 draws every frame from 4 moments, so fast things are smeared as in a film; it takes about 4 times as long.
// --stills writes only pictures of these seconds. One scene fills the video; several change at the song's parts.
// --part 120-125 draws only these seconds of the song, to look at a part in motion or to measure how long a video takes.
// --card "RTX 5060 Ti" draws on that graphics card (Windows only); a video larger than 1920x1080 is encoded in H.265 by an NVIDIA card there.
import {execFileSync, spawn} from "node:child_process";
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
  size: {type: "string", default: "1920x1080"}, smear: {type: "string", default: "1"}, card: {type: "string", default: ""}, part: {type: "string", default: ""}}});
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
// a machine that has just started reads the page's files slowly
await page.goto(pathToFileURL(pageFile).href, {timeout: 180000});
await Promise.race([pageFailed, page.waitForFunction(() => window.visualizer, null, {timeout: 300000}).catch(() => errorList.push("the page did not start"))]);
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
const fadeStart = Math.max(0, partEnd - partStart - END_FADE_S);
const isLarge = width * height > 1920 * 1080;
const largeRate = Math.round((100 * width * height) / (7680 * 4320));          // megabits a second: YouTube asks for 80 to 160 for an 8K video of 30 frames
const largeCodec = process.platform === "win32" ? ["-c:v", "hevc_nvenc", "-preset", "p5", "-rc", "vbr", "-cq", "22"] : ["-c:v", "libx265", "-preset", "fast", "-crf", "20"];
const codecArguments = isLarge
  ? [...largeCodec, "-tag:v", "hvc1", "-maxrate", `${largeRate}M`, "-bufsize", `${2 * largeRate}M`, "-pix_fmt", "yuv420p"]
  : ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "10M", "-bufsize", "20M", "-pix_fmt", "yuv420p"];
const encoder = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(features.fps), "-c:v", "mjpeg", "-i", "-",
  "-ss", String(partStart), "-i", options.song, "-map", "0:v", "-map", "1:a", "-vf", `fade=t=out:st=${fadeStart}:d=${END_FADE_S}`,
  "-af", `afade=t=out:st=${fadeStart}:d=${END_FADE_S}`, ...codecArguments,
  "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", output], {stdio: ["pipe", "inherit", "inherit"]});
const encoded = new Promise((resolve, reject) => encoder.on("close", (code) => (code ? reject(new Error(`ffmpeg ended with ${code}`)) : resolve())));
for (let frame = firstFrame; frame < endFrame; frame += 1) {
  await drawAt(frame / features.fps);
  const picture = await page.screenshot({type: "jpeg", quality: 94});
  if (!encoder.stdin.write(picture)) await new Promise((resolve) => encoder.stdin.once("drain", resolve));
  if (frame % 300 === 0) console.log(`frame ${frame} of ${endFrame}`);
  await stopOnError();
}
encoder.stdin.end();
await encoded;
await browser.close();
const seconds = (Date.now() - started) / 1000;
const record = {video: path.basename(output), scenes: options.scenes, seed: Number(options.seed), plan, size: options.size,
                videoSeconds: partEnd - partStart, renderSeconds: Math.round(seconds), madeAt: new Date().toISOString()};
await writeFile(output.replace(/\.mp4$/, ".json"), JSON.stringify(record, null, 1));
console.log(`${(partEnd - partStart).toFixed(1)} s of video in ${seconds.toFixed(0)} s: ${output}`);
