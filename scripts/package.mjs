import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
const read = (p) => readFile(p, "utf8");
let page = await read("dist/index.html");
const js = await read("dist/" + page.match(/src="\.\/([^"]+\.js)"/)[1]);
const css = await read("dist/" + page.match(/href="\.\/([^"]+\.css)"/)[1]);
const licenses = await Promise.all(
  [
    "three",
    "react",
    "react-dom",
    "lucide-react",
    "@fontsource-variable/saira",
    "@fontsource/ibm-plex-mono",
    "@fontsource/ibm-plex-sans",
  ].map(
    async (name) =>
      name + "\n" + (await read("node_modules/" + name + "/LICENSE")),
  ),
);
licenses.push(await read("docs/propuestas/v2/draco-LICENSE.txt"));
page = page
  .replace(/<script[^>]*src="[^"]+\.js"[^>]*><\/script>/, "")
  .replace(/<link[^>]*\.css"[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    "</body>",
    () =>
      '<script type="text/plain" id="licenses">' +
      licenses.join("\n") +
      '</script><script type="module">' +
      js.replaceAll("</script", "<\\/script") +
      "</script></body>",
  );
await writeFile("Bubelo.html", page);
await writeFile(
  "Panel.html",
  `<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="0;url=./Bubelo.html#/panel">
<title>Panel del taller</title><a href="./Bubelo.html#/panel">Abrir el panel del taller</a></html>`,
);
await build({
  configFile: false,
  build: {
    emptyOutDir: false,
    lib: {
      entry: "src/services/index.ts",
      formats: ["es"],
      fileName: "bubelo",
    },
  },
});
