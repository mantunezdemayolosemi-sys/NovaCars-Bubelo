import { build } from "vite";
import { readFile, writeFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const root = fileURLToPath(new URL(".", import.meta.url));
process.chdir(root);
try {
  await access("assets/switzer.woff2");
} catch {
  const get = (url) => execFileSync("curl", ["-fsSL", "--retry", "2", url]);
  const css = get(
    "https://api.fontshare.com/v2/css?f%5B%5D=switzer@1&display=swap",
  ).toString();
  const src = css.match(/\/\/cdn\.fontshare\.com\/[A-Z0-9/]+\.woff2/i)?.[0];
  if (!src) throw Error("No se pudo resolver Switzer en Fontshare.");
  await writeFile("assets/switzer.woff2", get("https:" + src));
}
const { output } = await build({
  configFile: false,
  root,
  base: "./",
  build: {
    write: false,
    assetsInlineLimit: 10000000,
    cssCodeSplit: false,
    rollupOptions: {
      input: root + "preview.js",
      output: { inlineDynamicImports: true },
    },
  },
});
const js = output.find((f) => f.type === "chunk").code;
const css = output.find((f) => f.fileName.endsWith("css")).source;
const libraries = [
  "three",
  "lucide",
  "@fontsource/ibm-plex-sans",
  "@fontsource/ibm-plex-mono",
  "@fontsource/barlow-semi-condensed",
];
const notices = await Promise.all(
  libraries.map(
    async (name) =>
      name +
      "\n" +
      (await readFile("../../../node_modules/" + name + "/LICENSE", "utf8")),
  ),
);
notices.push(
  "Draco · Google\n" + (await readFile("draco-LICENSE.txt", "utf8")),
);
const page = (await readFile("preview.html", "utf8")).replace(
  "</body>",
  () =>
    '<script type="text/plain" id="licenses">' +
    notices.join("\n\n") +
    "</script></body>",
);
await writeFile(
  "Bubelo-v2.html",
  page
    .replace("<!--styles-->", () => "<style>" + css + "</style>")
    .replace(
      "<!--app-->",
      () =>
        '<script type="module">' +
        js.replaceAll("</script", "<\\/script") +
        "</script>",
    ),
);
