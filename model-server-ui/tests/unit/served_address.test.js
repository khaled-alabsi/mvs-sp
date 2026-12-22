// The address the page shows as its model server is the one `npm run dev` and `npm run preview` pass its requests to.
import path from "node:path";
import {afterEach, describe, expect, it, vi} from "vitest";

const OTHER_SERVER_URL = "http://127.0.0.1:12345";
const CONFIG_PATH = path.resolve(process.cwd(), "vite.config.mjs");

// Defect: with MODEL_SERVER_URL set to another server, the page's requests went there while the page still named http://127.0.0.1:8791.
// Fix: vite.config.mjs answers /api-config.json with the address it passes the requests to, in place of the file in public/.
describe("the model server's address in /api-config.json", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(["dev", "preview"])("is the one MODEL_SERVER_URL names under npm run %s defect", async (way) => {
    vi.stubEnv("MODEL_SERVER_URL", OTHER_SERVER_URL);
    const vite = await import("vite");
    const place = {host: "127.0.0.1", port: 0, strictPort: false};
    const server = way === "dev"
      ? await (await vite.createServer({configFile: CONFIG_PATH, logLevel: "error", server: place})).listen()
      : await vite.preview({configFile: CONFIG_PATH, logLevel: "error", preview: place, build: {outDir: "public"}});
    try {
      const {port} = server.httpServer.address();
      const answer = await fetch(`http://127.0.0.1:${port}/api-config.json`);
      expect(answer.headers.get("content-type")).toContain("application/json");
      expect(await answer.json()).toEqual({modelServerUrl: OTHER_SERVER_URL});
    } finally {
      await server.close();
    }
  });
});
