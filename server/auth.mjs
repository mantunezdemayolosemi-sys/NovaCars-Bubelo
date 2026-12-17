import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
export function requireOk(condition, message = "Sin permiso", status = 403) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
const secret = () => randomBytes(32).toString("base64url");
const digest = (s) => createHash("sha256").update(s).digest("hex");
const derive = async (password, salt) =>
  promisify(scrypt)(password, salt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 192 * 1024 * 1024,
  });
async function hash(password) {
  requireOk(
    typeof password === "string" &&
      password.trim().length >= 12 &&
      password.length <= 128,
    "Usa entre 12 y 128 caracteres.",
    400,
  );
  const salt = secret();
  return salt + "." + (await derive(password, salt)).toString("hex");
}
async function valid(password, encoded) {
  const [salt, key] = encoded.split(".");
  return timingSafeEqual(await derive(password, salt), Buffer.from(key, "hex"));
}
const loginName = (s) =>
  String(s || "")
    .trim()
    .toLowerCase();
const publicFields = "id, username, name, role, enabled";
export async function auth(sql, dir, initial) {
  sql.exec(`CREATE TABLE IF NOT EXISTS staff(id INTEGER PRIMARY KEY,username TEXT NOT NULL UNIQUE,name TEXT NOT NULL,role TEXT NOT NULL,enabled INTEGER NOT NULL,hash TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, person INTEGER NOT NULL, expires INTEGER NOT NULL);`);
  const credentials = join(dir, "Acceso.txt");
  if (!sql.prepare("SELECT id FROM staff WHERE id=1").get()) {
    const password = initial || secret().slice(0, 20);
    const encoded = await hash(password);
    if (!initial)
      writeFileSync(
        credentials,
        "Acceso inicial de la demo local de Importaciones Bubelo S.A.C.\nUsuario: admin\nContraseña: " +
          password +
          "\n\nCámbiala desde Mi cuenta al entrar. Este archivo se retirará al cambiar la contraseña.\n",
        { flag: "wx", mode: 0o600 },
      );
    sql
      .prepare(
        "INSERT INTO staff VALUES (1,'admin','Andrea','Administración',1,?)",
      )
      .run(encoded);
  }
  const attempts = new Map();
  const list = () =>
    sql.prepare("SELECT " + publicFields + " FROM staff ORDER BY id").all();
  const key = (req) =>
    digest(
      (req.headers.cookie || "").match(/(?:^|;\s*)bubelo=([\w-]+)/)?.[1] || "",
    );
  const current = (req) => {
    const user = sql
      .prepare(
        "SELECT " +
          publicFields +
          " FROM staff WHERE enabled=1 AND id=(SELECT person FROM sessions WHERE id=? AND expires>?)",
      )
      .get(key(req), Date.now());
    requireOk(user, "Inicia sesión para continuar.", 401);
    return user;
  };
  const cookie = (res, token, age) =>
    res.setHeader(
      "Set-Cookie",
      `bubelo=${token}; HttpOnly; SameSite=Strict; Path=/api/staff; Max-Age=${age}${process.env.SECURE_COOKIE === "1" ? "; Secure" : ""}`,
    );
  function throttle(ip) {
    const recent = (attempts.get(ip) || []).filter(
      (t) => Date.now() - t < 60000,
    );
    requireOk(
      recent.length < 10,
      "Demasiados intentos. Espera un minuto.",
      429,
    );
    attempts.set(ip, [...recent, Date.now()]);
  }
  async function login(req, res, { username, password }) {
    throttle(req.socket.remoteAddress);
    const person = sql
      .prepare("SELECT * FROM staff WHERE username=?")
      .get(loginName(username));
    const check = await valid(
      typeof password === "string" ? password.slice(0, 129) : "",
      person?.hash ||
        sql.prepare("SELECT hash FROM staff WHERE id=1").get().hash,
    );
    requireOk(
      check &&
        person?.enabled &&
        sql
          .prepare("SELECT id FROM staff WHERE id=? AND hash=? AND enabled=1")
          .get(person.id, person.hash),
      "Usuario o contraseña incorrectos.",
      401,
    );
    const token = secret();
    sql
      .prepare("DELETE FROM sessions WHERE expires<=? OR id=?")
      .run(Date.now(), key(req));
    sql
      .prepare("INSERT INTO sessions VALUES(?,?,?)")
      .run(digest(token), person.id, Date.now() + 28800000);
    cookie(res, token, 28800);
    return { ok: true };
  }
  function logout(req, res) {
    sql.prepare("DELETE FROM sessions WHERE id=?").run(key(req));
    cookie(res, "", 0);
    return { ok: true };
  }
  async function update(req, data) {
    requireOk(current(req).id === 1);
    const { id, name, role, password, enabled } = data;
    const username = loginName(data.username);
    requireOk(
      ["Recepción", "Técnico", "Caja"].includes(role) &&
        typeof name === "string" &&
        name.trim().length > 1 &&
        name.length < 70 &&
        /^[a-z0-9_.@-]{3,80}$/.test(username) &&
        typeof enabled === "boolean",
      "Verifica el nombre, el usuario y el perfil.",
      400,
    );
    const encoded = !id || password ? await hash(password) : null;
    requireOk(current(req).id === 1);
    requireOk(
      !sql
        .prepare("SELECT id FROM staff WHERE username=? AND id<>?")
        .get(username, id || 0),
      "El usuario ya existe.",
      409,
    );
    if (id) {
      requireOk(
        Number.isInteger(id) &&
          id > 1 &&
          sql.prepare("SELECT id FROM staff WHERE id=?").get(id),
      );
      sql
        .prepare(
          "UPDATE staff SET username=?,name=?,role=?,enabled=?,hash=COALESCE(?,hash) WHERE id=?",
        )
        .run(username, name.trim(), role, +enabled, encoded, id);
      sql.prepare("DELETE FROM sessions WHERE person=?").run(id);
    } else
      sql
        .prepare(
          "INSERT INTO staff(username,name,role,enabled,hash) VALUES(?,?,?,?,?)",
        )
        .run(username, name.trim(), role, +enabled, encoded);
    return list();
  }
  async function change(req, res, { old, password }) {
    const user = current(req);
    throttle(req.socket.remoteAddress);
    const saved = sql
      .prepare("SELECT hash FROM staff WHERE id=?")
      .get(user.id).hash;
    requireOk(
      typeof old === "string" && (await valid(old, saved)) && old !== password,
      "Comprueba la contraseña actual y usa una nueva diferente.",
      400,
    );
    const encoded = await hash(password);
    requireOk(current(req).id === user.id);
    sql.prepare("UPDATE staff SET hash=? WHERE id=?").run(encoded, user.id);
    sql.prepare("DELETE FROM sessions WHERE person=?").run(user.id);
    if (user.id === 1 && !initial) rmSync(credentials, { force: true });
    return logout(req, res);
  }
  return { current, login, logout, list, update, change };
}
