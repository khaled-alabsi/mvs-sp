// The workbench against the real model server, for a person to run by hand:
//   npm run build && npm run preview &        (serves the page on 8796 and passes /api to MODEL_SERVER_URL, default 127.0.0.1:8791)
//   MSUI_LIVE_URL=http://127.0.0.1:8796 npx playwright test --config playwright.config.js --project=desktop-1440
// It reads (the model list, a model's facts, the voices), speaks one short line with Kokoro, which is small, and draws one short song
// video, which needs no model. It never calls the image, SVG, points or music endpoints, nor the presenter clip: those take minutes and
// gigabytes of memory. MSUI_LIVE_SONG=<file> draws the video of that song in place of the 6 seconds of drum the test makes itself.
import {execFileSync} from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {expect, test} from "@playwright/test";
import {press, SCREENSHOT_DIR, TOOL_TITLE_DICT, waitForModels} from "./helpers.js";
import {expectInScreen} from "./page_checks.js";

const BLOCKED_PATH = /\/api\/v1\/(images|audio\/music|videos)/;
const SAMPLE_RATE = 44100;
const DRAW_TIMEOUT_MS = 600000;

// A WAV file of a drum that hits twice a second: the shortest song the visualizer finds a beat in.
function makeDrumSong(durationS) {
  const sampleCount = SAMPLE_RATE * durationS;
  const wav = Buffer.alloc(44 + sampleCount * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + sampleCount * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);                  // plain samples
  wav.writeUInt16LE(1, 22);                  // one channel
  wav.writeUInt32LE(SAMPLE_RATE, 24);
  wav.writeUInt32LE(SAMPLE_RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(sampleCount * 2, 40);
  for (let index = 0; index < sampleCount; index++) {
    const sinceHitS = (index % (SAMPLE_RATE / 2)) / SAMPLE_RATE;
    wav.writeInt16LE(Math.round(26000 * Math.exp(-sinceHitS * 18) * Math.sin(2 * Math.PI * 70 * sinceHitS)), 44 + index * 2);
  }
  return wav;
}

// What ffprobe reads from a media file: its length in seconds, and the width and height of its picture and whether it has a sound.
function readMediaFacts(filePath) {
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", filePath]));
  const picture = probe.streams.find((stream) => stream.codec_type === "video");
  return {
    durationS: Number(probe.format.duration), width: picture?.width, height: picture?.height,
    hasSound: probe.streams.some((stream) => stream.codec_type === "audio"),
  };
}

test.describe("the workbench against the real model server", () => {
  test.beforeEach(async ({page}) => {
    await page.route(BLOCKED_PATH, (route) => route.abort("blockedbyclient"));
  });

  test("every tool opens and the Models screen lists the models the server has, with where they are", async ({page}) => {
    await page.goto("/#/models");
    await expect(page.getByRole("heading", {level: 1, name: TOOL_TITLE_DICT.models})).toBeVisible();
    const rows = page.getByRole("table", {name: "Models"}).getByRole("row");
    await expect(rows.nth(1)).toBeVisible();
    const live = await page.evaluate(async () => (await fetch("./api/v1/models?installed=all")).json());
    expect(await rows.count()).toBe(live.data.length + 1);
    for (const toolId of Object.keys(TOOL_TITLE_DICT)) {
      await page.goto(`/#/${toolId}`);
      await expect(page.getByRole("heading", {level: 1, name: TOOL_TITLE_DICT[toolId]})).toBeVisible();
    }
  });

  test("the (i) facts of Kokoro, ACE-Step 1.5 and HeartMuLa 3B show the server's own licence and reason", async ({page}) => {
    await page.goto("/#/music");
    await page.getByRole("button", {name: /^Model:/}).click();
    await page.getByRole("button", {name: "About ACE-Step 1.5 (2B turbo)"}).click();
    await expect(page.getByTestId("model-info-ace-step-1.5")).toContainText("MIT");
    await page.getByRole("button", {name: "About HeartMuLa 3B (with the HeartCodec decoder)"}).click();
    await expect(page.getByTestId("model-info-heartmula-3b")).toContainText("Apache 2.0");
    const heart = page.getByRole("option", {name: /HeartMuLa 3B/});
    await expect(heart).toBeDisabled();
    await expect(heart).toContainText("NVIDIA");
  });

  test("speaks one short line with Kokoro and shows the sound", async ({page}) => {
    await page.goto("/#/speak");
    await page.getByRole("button", {name: /^Voice engine:/}).click();
    await page.getByRole("option", {name: /Kokoro-82M/}).click();   // loads Kokoro into memory and frees the other speech models (Swap)
    await expect(page.getByRole("button", {name: /^Voice engine: Kokoro/})).toBeVisible({timeout: 60000});
    await page.getByRole("textbox", {name: "Text"}).fill("Hello from the workbench.");
    await expect(page.getByRole("button", {name: "Run"})).toBeEnabled({timeout: 60000});
    await page.getByRole("button", {name: "Run"}).click();
    await expect(page.getByRole("heading", {name: "Spoken text"})).toBeVisible({timeout: 120000});
    await expect(page.getByRole("link", {name: "Download .wav"})).toHaveAttribute("href", /^blob:/);
  });
});

test("draws a tall video of a whole song on the real server and gives it back to the page", async ({page}, testInfo) => {
  test.setTimeout(DRAW_TIMEOUT_MS);
  fs.mkdirSync(SCREENSHOT_DIR, {recursive: true});
  const songPath = process.env.MSUI_LIVE_SONG ?? path.join(SCREENSHOT_DIR, "live-drum-song.wav");
  if (!process.env.MSUI_LIVE_SONG) {
    fs.writeFileSync(songPath, makeDrumSong(6));
  }
  await page.goto("/#/song-video");
  await waitForModels(page);
  await page.locator("#song-video-audio").setInputFiles(songPath);
  await press(page.locator("#song-video-effect"));
  await press(page.getByRole("option", {name: "Kraken"}));
  await press(page.getByText("Tall", {exact: true}));
  await expect(page.locator("video.clip")).toHaveCount(0);
  await press(page.getByRole("button", {name: "Run"}));

  await expect(page.getByText(/^Drawing the video, \d+ s so far$/)).toBeVisible();
  const clip = page.locator("video.clip");
  await expect(clip).toBeVisible({timeout: DRAW_TIMEOUT_MS});
  await expectInScreen(clip, "the video");
  await page.screenshot({path: path.join(SCREENSHOT_DIR, `${testInfo.project.name}-live-song-video.png`)});

  const downloading = page.waitForEvent("download");
  await press(page.getByRole("link", {name: "Download .mp4"}));
  const videoPath = path.join(SCREENSHOT_DIR, "live-song-video.mp4");
  await (await downloading).saveAs(videoPath);
  const video = readMediaFacts(videoPath);
  expect([video.width, video.height, video.hasSound]).toEqual([1080, 1920, true]);
  expect(Math.abs(video.durationS - readMediaFacts(songPath).durationS)).toBeLessThan(0.2);
});
