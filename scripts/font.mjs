import { existsSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const file = "docs/propuestas/v2/assets/switzer.woff2";
if (!existsSync(file)) {
  try {
    const get = (url) =>
      execFileSync("curl", ["-fsSL", "--max-time", "15", url]);
    const css = get(
      "https://api.fontshare.com/v2/css?f%5B%5D=switzer@1&display=swap",
    ).toString();
    const src = css.match(/\/\/cdn\.fontshare\.com\/[A-Z0-9/]+\.woff2/i)?.[0];
    if (!src) throw Error();
    writeFileSync(file, get("https:" + src));
  } catch {
    console.warn("Switzer sin conexión. Se usará IBM Plex Sans.");
  }
}
