import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
export async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), "bubelo-test-"));
  const password = randomUUID();
  const processServer = spawn(process.execPath, ["server/start.mjs"], {
    env: {
      ...process.env,
      PORT: 0,
      BUBELO_ADMIN_PASSWORD: password,
      BUBELO_DATA: dir,
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const base = await new Promise((resolve, reject) => {
    processServer.stdout.on("data", (line) => {
      const m = line.toString().match(/http:\/\/localhost:\d+/);
      if (m) resolve(m[0]);
    });
    processServer.once("exit", () => reject(Error("No arrancó el servidor")));
  });
  return {
    base,
    password,
    dir,
    async close() {
      processServer.kill();
      await once(processServer, "exit");
      await rm(dir, { recursive: true, force: true });
    },
  };
}
