import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fixture } from "./fixture.mjs";
import { store } from "../server/store.mjs";
import { deadline } from "../server/media.mjs";
import { today, now } from "../dist/bubelo.js";
const test = await fixture();
const { base, password } = test;
let admin = "";
async function call(path, data = {}, cookie = admin, status = 200) {
  const r = await fetch(base + "/api/" + path, {
    method: "POST",
    headers: {
      origin: base,
      cookie,
      "x-bubelo": "1",
      "content-type": "application/json",
    },
    body: JSON.stringify(data),
  });
  const json = await r.json();
  assert.equal(r.status, status, path + " · " + (json.error || ""));
  if (path === "staff/login") return r.headers.get("set-cookie").split(";")[0];
  return json;
}
try {
  await call("staff/state", {}, "", 401);
  const { db: site } = await call("site");
  assert.deepEqual(site.cases, []);
  assert.equal(site.clients, undefined);
  admin = await call("staff/login", { username: "admin", password });
  const { db } = await call("staff/state");
  const ref = db.cases.find((c) => c.id === "SOL-0012").quotes[0];
  const { db: personal } = await call("quote", { token: ref.token }, "");
  assert.equal(personal.cases.length, 1);
  assert.equal(personal.cases[0].history, undefined);
  assert.equal(personal.cases[0].quotes[0].client.phone, undefined);
  const expired = db.cases.find((c) => c.id.startsWith("HIS-")).quotes[0];
  assert.equal(
    (await call("quote", { token: expired.token }, "")).db.cases.length,
    0,
  );
  await call(
    "decision",
    { args: [expired.token, "Aprobada", [], "ok"] },
    "",
    410,
  );
  await call("decision", { args: [ref.token, "Aprobada", [], "ok"] }, "");
  await call("decision", { args: [ref.token, "Aprobada", [], "ok"] }, "", 400);
  const details = {
    name: "Prueba",
    username: "test",
    role: "Técnico",
    enabled: true,
    password,
  };
  const user = (await call("staff/user", details)).at(-1);
  const login = () => call("staff/login", { username: "test", password }, "");
  const tech = await login();
  await call("staff/users", {}, tech, 403);
  const run = (name, args, session = admin, status = 200) =>
    call("staff/state", {}, session).then(({ db }) =>
      call(
        "staff/execute",
        { name, args, revision: db.revision },
        session,
        status,
      ),
    );
  assert.equal((await call("staff/state", {}, tech)).db.cases.length, 0);
  const draft = {
    key: "test",
    step: 2,
    client: db.clients[0],
    car: db.cars[0],
    serviceId: "",
    reason: "",
    description: "",
    next: "",
    pickup: true,
  };
  await run("saveIntake", [draft]);
  const ownerState = (await call("staff/state")).db;
  assert.equal(ownerState.intake.key, draft.key);
  assert.equal(ownerState.intakes, undefined);
  const restrictedState = (await call("staff/state", {}, tech)).db;
  assert.equal(restrictedState.intake, undefined);
  assert.equal(restrictedState.intakes, undefined);
  await run("saveIntake", [draft], tech, 400);
  await run("startService", [draft], tech, 400);
  await run("saveIntake", [null]);
  await run("assign", ["SOL-0006", user.id]);
  const restricted = (await call("staff/state", {}, tech)).db;
  assert.equal(restricted.cases.length, 1);
  assert.equal(restricted.cases[0].quotes[0].token, undefined);
  assert.deepEqual(restricted.cases[0].order.movements, []);
  await run("configureDelivery", [true], tech, 400);
  await run("assign", ["SOL-0007", user.id], tech, 403);
  await call("staff/user", {
    ...details,
    id: user.id,
    role: "Caja",
    password: "",
  });
  await call("staff/state", {}, tech, 401);
  const cashier = await login();
  await call("staff/media", { id: randomUUID() }, cashier, 403);
  await call("staff/user", {
    ...details,
    id: user.id,
    enabled: false,
    password: "",
  });
  await call("staff/state", {}, cashier, 401);
  const local = store(test.dir);
  const main = { id: 1, name: "Andrea", role: "Administración" };
  const row = () => local.run("state", {}, main).db;
  const id = randomUUID(),
    pdfId = randomUUID(),
    diagId = randomUUID();
  const info = {
    id,
    mime: "image/png",
    name: "puerta.png",
    note: "Marca en la puerta",
    at: now(),
    by: main.name,
  };
  const buf = readFileSync("src/assets/top.png");
  local.run(
    "execute",
    { name: "addPhotos", args: ["SOL-0009", [info]], revision: row().revision },
    main,
    new Map([[id, buf]]),
  );
  assert.equal(local.file(id, main).data.length, buf.length);
  const state = row(),
    o = state.cases.find((c) => c.id === "SOL-0009").order;
  const delivery = now().slice(0, 16);
  o.delivery = { date: delivery, by: "Andrea", feedback: "Prueba" };
  o.stage = "Entregada";
  o.exam.files = [
    { ...info, id: pdfId, mime: "application/pdf" },
    { ...info, id: diagId },
  ];
  for (const f of o.exam.files)
    local.sql
      .prepare("INSERT INTO media VALUES(?,?,?,?)")
      .run(f.id, o.id, f.mime, buf);
  local.sql
    .prepare("UPDATE records SET data=? WHERE id=1")
    .run(JSON.stringify(state));
  const at = Date.parse(delivery + "-05:00") + 86400000;
  assert.equal(deadline(delivery), at);
  local.clean(at - 1);
  assert.ok(local.file(id, main));
  local.clean(at);
  assert.throws(() => local.file(id, main));
  assert.throws(() => local.file(diagId, main));
  assert.ok(local.file(pdfId, main));
  assert.equal(
    local.sql
      .prepare("SELECT COUNT(*) AS n FROM media WHERE orderId='OS-0009'")
      .get().n,
    1,
  );
  assert.equal(
    row().cases.find((c) => c.id === "SOL-0009").order.receipt.photos[0].note,
    info.note,
  );
  local.sql.close();
  console.log(
    "Sesiones, permisos, enlaces, decisión única y retención a las 24 h verificados.",
  );
} finally {
  await test.close();
}
