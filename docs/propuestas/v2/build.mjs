import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import "../../../scripts/font.mjs";
const root = fileURLToPath(new URL(".", import.meta.url));
process.chdir(root);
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
