import { existsSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const file = new URL("../src/assets/switzer.woff2", import.meta.url);
if (!existsSync(file)) {
  try {
    const get = (url) =>
      execFileSync("curl", ["-fsSL", "--max-time", "15", url]);
    const css = get(
      "https://api.fontshare.com/v2/css?f%5B%5D=switzer@1&display=swap",
    ).toString();
    const src = css.match(/\/\/cdn\.fontshare\.com\/[A-Z0-9/]+\.woff2/i)?.[0];
    if (!src) throw Error();
    const data = get("https:" + src);
    if (data.toString("ascii", 0, 4) !== "wOF2") throw Error();
    writeFileSync(file, data);
  } catch {
    console.warn("Switzer sin conexión. Se usará IBM Plex Sans.");
  }
}
