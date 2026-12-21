import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { examples as seed } from "./examples.mjs";
import {
  commands,
  jobs,
  today,
  now,
  clientData,
  carData,
  canSell,
} from "../dist/bubelo.js";
import { requireOk } from "./auth.mjs";
import { deadline, purge, saveFiles, filesFor } from "./media.mjs";

const site = (db) => ({
  identity: db.identity,
  services: db.services.map(({ id, name, detail }) => ({ id, name, detail })),
  cases: [],
});
function privateQuote(db, token) {
  const c = db.cases.find((c) => c.quotes.at(-1)?.token === token);
  const q = c?.quotes.at(-1);
  if (!token || !q || q.expires < today() || (c.closed && !q.decision))
    return null;
  const { client, car, decision, ...data } = q;
  return {
    id: c.id,
    quotes: [
      {
        ...data,
        client: { name: client.name },
        car: {
          brand: car.brand,
          model: car.model,
          plate: car.plate,
          year: car.year,
        },
        decision: decision && {
          at: decision.at,
          status: decision.status,
          selected: decision.selected,
        },
      },
    ],
  };
}
function project(db, user) {
  const { intakes, ...visible } = db;
  if (canSell(user.role)) visible.intake = intakes?.[user.id];
  if (user.id === 1) return visible;
  const copy = structuredClone(visible);
  copy.audit = [];
  copy.clicks = [];
  if (user.role === "Recepción") {
    for (const { order: o } of copy.cases)
      if (o) {
        o.movements = o.movements.filter((v) => !v.cost);
        delete o.costsComplete;
      }
    return copy;
  }
  const tech = user.role === "Técnico";
  copy.cases = jobs(copy, user.role, user.id);
  copy.cars = [];
  copy.clients = [];
  copy.reminders = [];
  copy.template = "";
  for (const c of copy.cases) {
    const o = c.order;
    c.history = [];
    c.client = { name: c.client.name };
    delete c.draft;
    delete c.claim;
    c.quotes = c.quotes.map((q) =>
      tech
        ? {
            number: q.number,
            zones: q.zones,
            items: q.items.map((t) => ({ name: t.name })),
            total: 0,
          }
        : { number: q.number, total: q.total },
    );
    if (tech) {
      o.movements = [];
      delete o.authorization;
      delete o.costsComplete;
      if (o.delivery) o.delivery = { date: o.delivery.date };
    } else {
      delete o.receipt;
      o.exam = { files: [] };
      o.tasks = [];
      delete o.appointment;
    }
  }
  return copy;
}
function prospect(db, input) {
  const s = (v, n = 150) => {
    requireOk(
      typeof v === "string" && v.length <= n,
      "Revisa los datos de la solicitud.",
      400,
    );
    return v.trim();
  };
  const { client, car } = input;
  const service = db.services.find((x) => x.id === input.service?.id);
  requireOk(
    service &&
      /^[a-f0-9-]{36}$/.test(input.key) &&
      /^\+?[0-9 ()-]{9,20}$/.test(client.phone),
    "Revisa el servicio y el teléfono.",
    400,
  );
  const c = commands.register(
    { db, role: "Visitante" },
    {
      key: input.key,
      client: {
        ...clientData(),
        name: s(client.name),
        phone: s(client.phone),
        source: s(client.source),
        email: s(client.email),
        contact: false,
      },
      car: {
        ...carData(),
        brand: s(car.brand),
        model: s(car.model),
        plate: s(car.plate),
        year: s(car.year),
      },
      pickup: input.pickup === true,
      reason: s(input.reason, 500),
      description: s(input.description, 3000),
      service,
      owner: "Recepción",
      next: today(),
      step: "Confirmar contacto",
    },
  );
  return {
    id: c.id,
    car: { brand: c.car.brand, model: c.car.model },
    reason: c.reason,
  };
}
export function store(dir) {
  const sql = new DatabaseSync(join(dir, "taller.sqlite"));
  sql.exec(`PRAGMA secure_delete=ON; PRAGMA journal_mode=DELETE;
 CREATE TABLE IF NOT EXISTS records (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, orderId TEXT NOT NULL,mime TEXT NOT NULL, data BLOB NOT NULL);`);
  const save = (db) =>
    sql
      .prepare("INSERT OR REPLACE INTO records VALUES(1,?)")
      .run(JSON.stringify(db));
  if (!sql.prepare("SELECT id FROM records WHERE id=1").get()) save(seed(sql));
  function read() {
    return JSON.parse(
      sql.prepare("SELECT data FROM records WHERE id=1").get().data,
    );
  }
  function transaction(fn) {
    sql.exec("BEGIN IMMEDIATE");
    try {
      const value = fn();
      sql.exec("COMMIT");
      return value;
    } catch (error) {
      sql.exec("ROLLBACK");
      throw error;
    }
  }
  function clean(time = Date.now()) {
    const removed = transaction(() => {
      const db = read();
      if (purge(sql, db, time)) {
        db.revision = randomUUID();
        save(db);
        return true;
      }
      return false;
    });
    if (removed) sql.exec("VACUUM");
    return removed;
  }
  function run(route, data, user, files = new Map()) {
    return transaction(() => {
      const db = read();
      if (route === "site") return { db: site(db) };
      if (route === "quote") {
        const c = privateQuote(db, data.token);
        return { db: { ...site(db), cases: c ? [c] : [] } };
      }
      if (route === "state") return { user, db: project(db, user) };
      let value = null;
      if (route === "request") value = prospect(db, data.args[0]);
      else if (route === "click") {
        commands.click({ db, role: "Visitante" });
        save(db);
        return {};
      } else if (route === "decision") {
        const [token, result, selected, comment] = data.args;
        requireOk(
          privateQuote(db, token) &&
            typeof comment === "string" &&
            comment.length <= 1500,
          "Enlace vencido o no disponible.",
          410,
        );
        commands.registrarAprobacion(
          { db, role: "Cliente" },
          token,
          result,
          selected,
          comment,
          "Enlace privado",
        );
      } else {
        requireOk(user);
        requireOk(
          data.revision === db.revision,
          "Hay cambios nuevos. Vuelve a abrir la ficha antes de guardar.",
          409,
        );
        if (route === "reset") {
          requireOk(user.id === 1);
          sql.exec("DELETE FROM media");
          const fresh = seed(sql);
          save(fresh);
          return { db: fresh };
        }
        const { name, args } = data;
        const tx = { db, role: user.role, by: user.name, userId: user.id };
        requireOk(Array.isArray(args) && args.length < 12);
        const c = db.cases.find((c) => c.id === args[0]);
        const previous = c?.history.length || 0;
        if (name === "assign") {
          requireOk(user.id === 1 && c?.order && !c.order.delivery);
          const tech = sql
            .prepare(
              "SELECT id,name FROM staff WHERE id=? AND role='Técnico' AND enabled=1",
            )
            .get(args[1]);
          requireOk(tech, "Elige un técnico activo.", 400);
          c.order.tech = tech.name;
          c.order.techId = tech.id;
          c.order.exam.by = tech.name;
          c.history.unshift({
            by: user.name,
            at: now(),
            text: "Técnico asignado · " + tech.name,
          });
        } else {
          requireOk(Object.hasOwn(commands, name) && name !== "click");
          if (name === "deliver")
            requireOk(
              deadline(args[1].date) <= Date.now() + 86400000,
              "La salida no puede estar en el futuro.",
              400,
            );
          if (name === "register")
            requireOk(canSell(user.role) && !args[0].order && !args[0].draft);
          if (name === "evaluate") {
            const before = c?.order?.exam.files || [];
            requireOk(
              before.every((f, i) => args[1].files[i]?.id === f.id),
              "No se pueden sustituir adjuntos anteriores.",
              400,
            );
            args[1].files.splice(0, before.length, ...before);
          }
          const result = commands[name](tx, ...args);
          if (result?.id) value = { id: result.id };
          else if (result?.number) value = { number: result.number };
          if (c)
            for (const e of c.history.slice(0, c.history.length - previous))
              e.by = user.name;
          if (["receive", "addPhotos", "evaluate"].includes(name))
            saveFiles(sql, c.order, files, user);
        }
      }
      purge(sql, db);
      db.revision = randomUUID();
      save(db);
      if (route === "request") return { value };
      if (route === "decision")
        return { db: { ...site(db), cases: [privateQuote(db, data.args[0])] } };
      return { db: project(db, user), value };
    });
  }
  function file(id, user) {
    requireOk(user.role !== "Caja");
    const db = read();
    requireOk(
      jobs(db, user.role, user.id).some((c) =>
        filesFor(c.order).some((f) => f.id === id && !f.removed),
      ),
      "Archivo no disponible",
      404,
    );
    const row = sql.prepare("SELECT mime,data FROM media WHERE id=?").get(id);
    requireOk(row, "Archivo no disponible", 404);
    return row;
  }
  return { sql, run, clean, file };
}
