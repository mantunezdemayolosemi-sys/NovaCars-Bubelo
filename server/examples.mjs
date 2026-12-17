import { readFileSync } from "node:fs";
import { seed, today } from "../dist/bubelo.js";
import { randomUUID } from "node:crypto";
// Historial ficticio de servicios terminados. Los reportes siempre consultan órdenes y pagos.
export function examples(sql) {
  const db = seed();
  const [year, month] = today().split("-").map(Number);
  const base = db.cases.find((c) => c.order?.stage === "Entregada");
  const clients = db.cases.filter((c) => c.order);
  for (let i = 1; i <= 12; i++) {
    const day = new Date(Date.UTC(year, month - 1 - i, 10))
      .toISOString()
      .slice(0, 10);
    const src = clients[i % clients.length],
      c = structuredClone(base);
    const o = c.order,
      q = c.quotes[0],
      price =
        [1150, 820, 1640, 1350, 2290, 1960, 1770, 2380, 1490, 980, 1810, 1350][
          i - 1
        ] * 100;
    c.client = src.client;
    c.car = src.car;
    c.key = randomUUID();
    c.id = "HIS-" + day.slice(0, 7);
    c.created = day;
    c.contacted = day;
    c.next = day;
    c.history = [
      { at: day, by: "Andrea", text: "Servicio anterior de demostración" },
    ];
    o.id = "OS-H-" + day.slice(0, 7);
    o.appointment.date = day;
    o.receipt.date = day;
    o.receipt.pickupAt = day;
    o.exam.date = day;
    o.approvedAt = day;
    o.quality.date = day;
    o.delivery.date = day;
    delete o.delivery.authorization;
    for (const task of o.tasks) {
      task.id = randomUUID();
      task.done = day;
    }
    q.token = randomUUID();
    q.client = src.client;
    q.car = src.car;
    q.date = day;
    q.decision.at = day;
    q.expires = day;
    q.items[0].price = q.subtotal = q.total = price;
    for (const m of o.movements) {
      m.id = randomUUID();
      m.date = day;
      m.amount = m.cost ? Math.round(price * 0.58) : price;
    }
    db.cases.push(c);
  }
  const o = db.cases.find((c) => c.order?.id === "OS-0006").order;
  const photo = {
    id: randomUUID(),
    name: "Motor al ingreso · Ejemplo",
    at: o.receipt.date,
    by: o.receipt.by,
    mime: "image/jpeg",
    note: "Vista del motor antes de iniciar el diagnóstico. Sin daños visibles en la cubierta.",
  };
  o.receipt.photos.push(photo);
  sql
    .prepare("INSERT INTO media VALUES(?,?,?,?)")
    .run(
      photo.id,
      o.id,
      photo.mime,
      readFileSync(new URL("../src/assets/diagnostico.jpg", import.meta.url)),
    );
  return db;
}
