// Finds everything a scene is drawn from, so that a drawing which broke off never goes on with pictures made from other files.
import {readFile, readdir, stat} from "node:fs/promises";
import path from "node:path";

const IMPORTED = /(?:from|import)\s*\(?\s*"(\.{1,2}\/[^"]+\.m?js)"/g;

// The scene's file and every file it loads, also those the loaded ones load, each once, in the order of their names
export async function findLoadedFiles(sceneFile) {
  const foundSet = new Set([path.resolve(sceneFile)]);
  for (const file of foundSet) {                       // a set hands out what is added while it is read
    for (const [, name] of (await readFile(file, "utf8")).matchAll(IMPORTED)) foundSet.add(path.resolve(path.dirname(file), name));
  }

  return [...foundSet].sort();
}

// One text that changes with every change of these scenes: what their files hold, and the size of each of their own pictures in `assets`
export async function describeDrawnFiles(folder, sceneList) {
  const fileSet = new Set();
  for (const scene of sceneList) for (const file of await findLoadedFiles(path.join(folder, "scenes", `${scene}.js`))) fileSet.add(file);
  const textList = await Promise.all([...fileSet].sort().map((file) => readFile(file, "utf8")));
  const pictureList = (await readdir(path.join(folder, "assets"))).filter((name) => sceneList.some((scene) => name.startsWith(scene))).sort();
  const sizeList = await Promise.all(pictureList.map(async (name) => `${name} ${(await stat(path.join(folder, "assets", name))).size}`));

  return [...textList, ...sizeList].join("\n");
}

// Starts a drawing, and starts it once more when one of its files changed while they were being read: a new scene that arrives in these seconds
// would otherwise leave the old one in the page for the whole video. `describe` gives the text above, `start` what the caller wants back.
export async function startWithSteadyFiles(describe, start, tries = 20) {
  for (let count = 1; count <= tries; count += 1) {
    const before = await describe();
    const started = await start();
    if (await describe() === before) return started;
    console.log("a file changed while the page was loading, it is loaded once more");
  }
  throw new Error("the files of this scene change all the time");
}
