import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
const read = (p) => readFile(p, "utf8");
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
await writeFile("dist/licenses.txt", licenses.join("\n\n"));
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

// Los accesos del escritorio local abren el servidor. No incluyen registros ni secretos.
for (const [name, route] of [
  ["Bubelo", "/"],
  ["Panel", "/admin"],
]) {
  const url = "http://localhost:" + Number(process.env.PORT || 4173) + route;
  await writeFile(
    name + ".html",
    `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${url}"><title>${name}</title><a href="${url}">Abrir ${name}</a></html>`,
  );
}
