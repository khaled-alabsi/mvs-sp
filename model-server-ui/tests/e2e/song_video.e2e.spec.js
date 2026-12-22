import {expect, test} from "@playwright/test";
import {FIXTURE_PATH_DICT} from "./fake_model_server.js";
import {checkAndShoot, openApp, openHistory, press, waitForModels} from "./helpers.js";
import {expectInScreen} from "./page_checks.js";

test.describe("the Song video tool", () => {
  test("draws a tall video of a song with the effect that was picked, shows it, and keeps it in the history", async ({page}, testInfo) => {
    const server = await openApp(page, "song-video");
    await waitForModels(page);
    await expect(page.getByRole("button", {name: "Run"})).toBeDisabled();
    await page.locator("#song-video-audio").setInputFiles(FIXTURE_PATH_DICT.speech);
    await press(page.locator("#song-video-effect"));
    await expectInScreen(page.getByRole("option", {name: "Marblerun"}), "the last effect");
    await checkAndShoot(page, testInfo, "song-video-effects-open");
    await press(page.getByRole("option", {name: "Marblerun"}));
    await expect(page.getByText(/^Shows glass marbles that race down a track/)).toBeVisible();
    await press(page.getByText("Tall", {exact: true}));
    await press(page.getByRole("button", {name: "More settings"}));
    await page.locator("#song-video-smear").fill("4");
    await checkAndShoot(page, testInfo, "song-video-filled");
    await press(page.getByRole("button", {name: "Run"}));
    await expect(page.getByText(/^Drawing the video, \d+ s so far$/)).toBeVisible();
    const clip = page.locator("video.clip");
    await expect(clip).toBeVisible({timeout: 20000});
    await expectInScreen(clip, "the video");
    const start = server.callList.find((call) => call.key === "POST /v1/videos");
    for (const [field, value] of [["model", "song-visualizer"], ["effect", "marblerun"], ["size", "1080x1920"], ["smear", "4"]]) {
      expect(start.bodyText).toMatch(new RegExp(`name="${field}"\\s+${value}`));
    }
    await expect(page.getByRole("link", {name: "Download .mp4"})).toHaveAttribute("download", "song-video.mp4");
    await checkAndShoot(page, testInfo, "song-video-result");
    await openHistory(page);
    await expect(page.getByRole("button", {name: /^Open the Song video result/})).toBeVisible();
  });
});
