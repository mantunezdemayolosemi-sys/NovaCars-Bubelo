import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { auth, requireOk } from "./auth.mjs";
import { store } from "./store.mjs";

process.umask(0o077);
const dir =
  process.env.BUBELO_DATA || join(homedir(), ".local/share/bubelo-demo");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const db = store(dir);
const users = await auth(db.sql, dir, process.env.BUBELO_ADMIN_PASSWORD);
const types = {
  js: "text/javascript",
  css: "text/css",
  woff: "font/woff",
  woff2: "font/woff2",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  glb: "model/gltf-binary",
  wasm: "application/wasm",
};
const port = Number(process.env.PORT ?? 4173);
const hosts = (process.env.BUBELO_ORIGINS || "").split(",").filter(Boolean);

const allowed = new Set();
const traffic = new Map();
async function body(req, staff) {
  const chunks = [];
  let n = 0;
  for await (const chunk of req) {
    n += chunk.length;
    requireOk(
      n <= (staff ? 43 * 1024 * 1024 : 32768),
      "Solicitud demasiado grande.",
      413,
    );
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  const files = new Map();
  if (staff && req.headers["content-type"]?.startsWith("multipart/form-data")) {
    const form = await new Response(bytes, {
      headers: { "content-type": req.headers["content-type"] },
    }).formData();
    for (const [id, file] of form)
      if (id !== "json") {
        requireOk(
          file.size <= 5242880 && file.size > 0,
          "Archivo inválido.",
          400,
        );
        files.set(id, Buffer.from(await file.arrayBuffer()));
      }
    return [JSON.parse(form.get("json")), files];
  }
  return [JSON.parse(bytes.toString() || "{}"), files];
}
const server = createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
  );
  const send = (value) => res.end(JSON.stringify(value));
  try {
    requireOk(allowed.has("http://" + req.headers.host));
    const path = req.url.split("?")[0];
    if (path === "/licenses.txt") {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      return res.end(
        readFileSync(new URL("../dist/licenses.txt", import.meta.url)),
      );
    }
    if (
      ["/", "/admin", "/admin/"].includes(path) ||
      /^\/assets\/[\w.-]+\.(js|css|woff|woff2|jpg|webp|png|glb|wasm)$/.test(
        path,
      )
    ) {
      const asset = path.startsWith("/assets/");
      const file = asset
        ? path.slice(1)
        : path === "/"
          ? "index.html"
          : "admin/index.html";
      const bytes = readFileSync(new URL("../dist/" + file, import.meta.url));
      res.setHeader(
        "Content-Type",
        asset ? types[path.split(".").at(-1)] : "text/html; charset=utf-8",
      );
      return res.end(bytes);
    }
    requireOk(path.startsWith("/api/"), "Página no encontrada.", 404);
    requireOk(
      req.method === "POST" &&
        req.headers["x-bubelo"] === "1" &&
        allowed.has(req.headers.origin),
    );
    const staff = path.startsWith("/api/staff/");
    const route = path.slice(staff ? 11 : 5);
    const user = staff && route !== "login" ? users.current(req) : null;
    if (!user) {
      const ip = req.socket.remoteAddress;
      const recent = (traffic.get(ip) || []).filter(
        (t) => Date.now() - t < 60000,
      );
      requireOk(
        recent.length < 100,
        "Espera un minuto y vuelve a intentar.",
        429,
      );
      traffic.set(ip, [...recent, Date.now()]);
    }
    const [data, files] = await body(req, !!user);
    if (user) requireOk(users.current(req).id === user.id);
    if (!staff) {
      requireOk(
        ["site", "request", "decision", "quote", "click"].includes(route),
      );
      return send(db.run(route, data));
    }
    if (route === "login") return send(await users.login(req, res, data));
    if (route === "logout") return send(users.logout(req, res));
    if (route === "password") return send(await users.change(req, res, data));
    if (route === "users") {
      requireOk(user.id === 1);
      return send(users.list());
    }
    if (route === "user") return send(await users.update(req, data));
    db.clean();
    if (route === "media") {
      const row = db.file(data.id, user);
      res.setHeader("Content-Type", row.mime);
      return res.end(row.data);
    }
    requireOk(["state", "execute", "reset"].includes(route));
    const response = db.run(route, data, user, files);
    if (user.id === 1) response.team = users.list();
    send(response);
  } catch (e) {
    res.statusCode =
      e.status || (e.code === "ENOENT" ? 404 : e.code ? "500" : 400);
    send({
      error:
        e.status || (e.constructor === Error && !e.code)
          ? e.message
          : "No se pudo procesar la solicitud.",
    });
  }
});
db.clean();
setInterval(() => {
  try {
    db.clean();
  } catch {
    console.error("Limpieza pendiente. Se reintentará en un minuto.");
  }
}, 60000).unref();
server.listen(port, "127.0.0.1", () => {
  const p = server.address().port;
  for (const host of ["localhost", "127.0.0.1"])
    allowed.add("http://" + host + ":" + p);
  console.log(
    "Bubelo http://localhost:" +
      p +
      " · Panel http://localhost:" +
      p +
      "/admin",
  );
  for (const origin of hosts) allowed.add(new URL(origin).origin);
  if (!process.env.BUBELO_ADMIN_PASSWORD)
    console.log("Acceso inicial en " + join(dir, "Acceso.txt"));
});
