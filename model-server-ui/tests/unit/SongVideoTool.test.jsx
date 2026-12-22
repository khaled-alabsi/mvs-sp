import {screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {afterEach, describe, expect, it} from "vitest";
import {buildEffectList, SongVideoTool} from "../../src/tools/SongVideoTool.jsx";
import {pollSeam, waitWithSignal} from "../../src/video_job_poller.js";
import {installFakeFetch} from "./fake_fetch.js";
import {makeFile, renderInApp} from "./render.jsx";

afterEach(() => {
  pollSeam.wait = waitWithSignal;
});

async function giveSong(user) {
  await screen.findByRole("button", {name: "Model: Song Visualizer"});
  await user.upload(document.getElementById("song-video-audio"), makeFile("song.flac", "audio/flac"));
}

describe("the Song video tool", () => {
  it("keeps Run off until a song is given", async () => {
    installFakeFetch();
    renderInApp(<SongVideoTool />);
    const user = userEvent.setup();
    const run = await screen.findByRole("button", {name: "Run"});
    await screen.findByRole("button", {name: "Model: Song Visualizer"});
    expect(run.disabled).toBe(true);
    await giveSong(user);
    expect(run.disabled).toBe(false);
  });

  it("offers the effects the server names, says what the chosen one shows, and sends the song, the effect and the shape", async () => {
    const {callList} = installFakeFetch();
    pollSeam.wait = () => Promise.resolve();
    renderInApp(<SongVideoTool />);
    const user = userEvent.setup();
    await giveSong(user);
    expect(screen.getByText("Shows a spaceship battle.")).toBeTruthy();
    await user.click(document.getElementById("song-video-effect"));
    await user.click(await screen.findByRole("option", {name: "Marbles", hidden: true}));
    expect(screen.getByText("Shows hundreds of balls that jump through pins.")).toBeTruthy();
    await user.click(screen.getByRole("radio", {name: "Tall"}));
    await user.click(screen.getByRole("button", {name: "Run"}));
    await screen.findByLabelText("The song video");
    const start = callList.find((call) => call.method === "POST" && call.path === "/videos");
    expect(start.bodyText).toBe(["name=\"audio\"; filename=\"song.flac\"", "name=\"model\"\nsong-visualizer", "name=\"effect\"\nmarbles",
                                 "name=\"size\"\n1080x1920"].join("\n"));
    expect(callList.filter((call) => call.path === "/videos/video_1/content")).toHaveLength(1);
    expect(screen.getByRole("link", {name: "Download .mp4"}).getAttribute("download")).toBe("song-video.mp4");
  });

  it("shows the server's reason when the video could not be drawn, and no video", async () => {
    installFakeFetch({failures: {"GET /v1/videos/video_1": {status: 200, body: JSON.stringify({id: "video_1", status: "failed", error: "FFmpeg is not installed"})}}});
    pollSeam.wait = () => Promise.resolve();
    renderInApp(<SongVideoTool />);
    const user = userEvent.setup();
    await giveSong(user);
    await user.click(screen.getByRole("button", {name: "Run"}));
    expect((await screen.findByRole("alert")).textContent).toBe("The model failed: FFmpeg is not installed.");
    expect(screen.queryByLabelText("The song video")).toBeNull();
  });

  it("lists no effect when the server's record names none", () => {
    expect(buildEffectList(undefined)).toEqual([]);
    expect(buildEffectList({ship: "a spaceship battle"})).toEqual([{value: "ship", label: "Ship"}]);
  });
});
