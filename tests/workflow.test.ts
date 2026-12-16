import { expect, it, describe } from "vitest";
import { emptyDB, sampleCase, seed } from "../src/data/demo";
import { configureDelivery, configureIdentity } from "../src/services/admin";
import { jobs, type Tx, type Movement } from "../src/services/model";
import {
  draft,
  emitirCotizacion,
  crearOrden,
  item,
  registrarAprobacion,
  resumeScope,
} from "../src/services/sales";
import {
  appointment,
  authorizeDelivery,
  cambiarEstado,
  deliver,
  evaluate,
  quality,
  receive,
  registrarAviso,
  registrarPago,
  tasks,
} from "../src/services/operations";
import { report } from "../src/services/reports";
import { balance, now, today, uid } from "../src/utils/core";
import { commit, restore, type Repository } from "../src/services/storage";
const admin = (): Tx => ({ db: seed(), role: "Administración" });
function ready() {
  const tx = admin(),
    c = jobs(tx.db, tx.role).find(
      (v) => v.order.stage === "Lista para entregar",
    )!;
  return { tx, c, id: c.id };
}
const payment = (amount: number): Movement => ({
  id: uid(),
  date: today(),
  by: "Diego",
  method: "Yape",
  amount,
  ref: "",
});
const exit = { date: now(), by: "Lucía", feedback: "Conforme" };
describe("Entrega con saldo", () => {
  it("exige pago total por defecto, incluso para Administración", () => {
    const { tx, id, c } = ready();
    expect(() => authorizeDelivery(tx, id, "Motivo", today(1))).toThrow();
    expect(() => deliver(tx, id, exit, true, true)).toThrow();
    registrarPago(tx, id, payment(balance(c)));
    expect(() => deliver(tx, id, exit, true, false)).toThrow();
    deliver({ ...tx, role: "Recepción" }, id, exit, true, true);
    expect(c.order.stage).toBe("Entregada");
  });
  it("impide excepciones de recepción y exige motivo, vigencia e importe actualizado", () => {
    const { tx, id, c } = ready(),
      reception: Tx = { ...tx, role: "Recepción" };
    expect(() => configureDelivery(reception, true)).toThrow();
    configureDelivery(tx, true);
    expect(() =>
      authorizeDelivery(reception, id, "Pedido", today(2)),
    ).toThrow();
    expect(() => authorizeDelivery(tx, id, " ", today(2))).toThrow();
    expect(() => authorizeDelivery(tx, id, "Pedido", today(-1))).toThrow();
    authorizeDelivery(tx, id, "Pedido", today(1));
    registrarPago(tx, id, payment(20000));
    expect(() => deliver(reception, id, exit, true, true)).toThrow();
    authorizeDelivery(tx, id, "Pedido", today(1));
    deliver(reception, id, exit, true, true);
    expect(c.order.delivery?.authorization).toMatchObject({
      by: "Andrea",
      amount: 75000,
      due: today(1),
      reason: "Pedido",
    });
    configureDelivery(tx, false);
    expect(
      report(tx, today(), today(1)).overdue.some((a) => a.id === c.order.id),
    ).toBe(false);
    expect(
      report(tx, today(), today(2)).overdue.find((a) => a.id === c.order.id)
        ?.amount,
    ).toBe(75000);
  });
  it("mantiene el saldo al corte y alerta hasta completar el pago", () => {
    const tx = admin(),
      c = jobs(tx.db, tx.role).find((v) => v.order.stage === "Entregada")!;
    const view = () => report(tx, today(), today());
    expect(view().overdue[0].amount).toBe(40000);
    const op = payment(25000);
    registrarPago(tx, c.id, op);
    registrarPago(tx, c.id, op);
    expect(view().received).toBe(25000);
    expect(view().overdue[0].amount).toBe(15000);
    expect(() => registrarPago(tx, c.id, payment(15001))).toThrow();
    registrarPago(tx, c.id, payment(15000));
    expect(view().overdue).toHaveLength(0);
    expect(c.order.delivery?.authorization?.amount).toBe(40000);
    expect(() =>
      registrarPago({ ...tx, role: "Caja" }, c.id, {
        ...payment(1),
        corrects: op.id,
        ref: "Error",
      }),
    ).toThrow();
    registrarPago(tx, c.id, {
      ...payment(1),
      corrects: op.id,
      ref: "Error de digitación",
    });
    expect(view().overdue[0].amount).toBe(25000);
  });
});
it("reproduce el recorrido de 950 a 1000, con margen de 400", () => {
  const tx: Tx = { db: emptyDB(), role: "Administración" },
    c = sampleCase(tx, 0),
    id = c.id;
  const q = emitirCotizacion(tx, id, draft(c));
  expect(q.total).toBe(95000);
  expect(() => crearOrden(tx, id)).toThrow();
  registrarAprobacion(tx, q.token, "Aprobada", [], "Mensaje", "WhatsApp");
  const o = crearOrden(tx, id);
  expect(() => crearOrden(tx, id)).toThrow();
  expect(() => registrarPago(tx, id, payment(1))).toThrow();
  expect(report(tx, today(), today()).pending).toBe(0);
  appointment(tx, id, { date: now(), place: "Prueba", status: "Confirmada" });
  receive(tx, id, {
    by: "Andrea",
    date: now(),
    km: 1234,
    condition: "Rayón",
    keys: "Una",
    objects: "Sin pertenencias",
    reference: "W1",
    zones: ["capot"],
    photos: [],
    pickupAt: now(),
    pickupBy: "Sandro",
  });
  const e = structuredClone(o.exam);
  e.road = "Ruido";
  e.source = "Sin registro anterior";
  e.checks.forEach((t) => (t.result = "Sin observaciones"));
  e.checks[5].result = "No aplica";
  e.checks[5].notes = "Sin caja de transferencia";
  e.checks.push(
    ...["Luces", "Batería"].map((name) => ({
      ...e.checks[0],
      id: uid(),
      name,
      reason: "Revisión solicitada",
    })),
  );
  e.checks.at(-1)!.result = "Pendiente";
  expect(() => evaluate(tx, id, e, true)).toThrow();
  e.checks.at(-1)!.result = "Sin observaciones";
  evaluate(tx, id, e, true);
  const d = draft(c);
  d.items.push(item("Filtro", 5000), item("Luces", 10000));
  const q2 = emitirCotizacion(tx, id, d, true);
  expect(q2.total).toBe(110000);
  registrarAprobacion(
    { ...tx, role: "Cliente" },
    q2.token,
    "Pendiente de revisión",
    [0, 1],
    "Selección",
    "Enlace",
  );
  expect(() => tasks(tx, id, o.tasks)).toThrow();
  expect(() => emitirCotizacion(tx, id, draft(c))).toThrow();
  const q3 = emitirCotizacion(tx, id, draft(c), true);
  expect(() =>
    registrarAprobacion(tx, q2.token, "Aprobada", [], "Prueba", "Enlace"),
  ).toThrow();
  registrarAprobacion(tx, q3.token, "Aprobada", [], "Prueba", "Enlace");
  expect(report(tx, today(), today())).toMatchObject({
    total: 100000,
    received: 0,
    pending: 100000,
  });
  cambiarEstado(tx, id, "En espera", "Falta repuesto", {
    reason: "Falta repuesto",
    by: "Sandro",
    review: today(),
    eta: today(1),
  });
  cambiarEstado(tx, id, "En trabajo", "Recibido");
  const finish = () =>
    tasks(
      tx,
      id,
      o.tasks.map((t) => ({ ...t, done: now(), result: "Terminado" })),
      true,
    );
  finish();
  quality(tx, id, "Sandro", "", "Revisar luces");
  expect(() => deliver(tx, id, exit, true, true)).toThrow();
  finish();
  quality(tx, id, "Sandro", "Conforme", "");
  registrarPago(tx, id, { ...payment(60000), method: "Traslado", cost: true });
  expect(() =>
    registrarPago(tx, id, { ...payment(1000), method: "Traslado", cost: true }),
  ).toThrow();
  o.costsComplete = true;
  registrarPago(tx, id, payment(100000));
  deliver(tx, id, exit, true, true);
  expect(report(tx, today(), today())).toMatchObject({
    total: 100000,
    received: 100000,
    pending: 0,
    margins: [{ margin: 40000 }],
  });
});
it("conserva el alcance cuando se rechaza un adicional y confirma su viabilidad", () => {
  const tx = admin(),
    c = jobs(tx.db, tx.role).find((v) => v.order.stage === "En trabajo")!;
  const d = draft(c);
  d.items.push(item("Adicional", 5000));
  const q = emitirCotizacion(tx, c.id, d, true);
  registrarAprobacion(
    tx,
    q.token,
    "Rechazada",
    [],
    "No deseo el adicional",
    "Enlace",
  );
  expect(c.order.stage).toBe("Confirmación final");
  resumeScope(tx, c.id);
  expect(balance(c)).toBe(95000);
  expect(c.order.stage).toBe("En trabajo");
});
it.each([
  ["Incluido", 3],
  ["Agregar", 4],
  ["No aplica", 3],
] as const)("calcula IGV %s y protege la identidad histórica", (tax, total) => {
  const tx: Tx = { db: emptyDB(), role: "Administración" },
    c = sampleCase(tx, 1),
    d = draft(c);
  d.items = [item("A", 1), item("B", 2)];
  d.tax = tax;
  const q = emitirCotizacion(tx, c.id, d);
  configureIdentity(tx, { ...tx.db.identity, name: "Otra marca" });
  expect(q.total).toBe(total);
  expect(q.identity.name).toBe("Importaciones Bubelo S.A.C.");
  q.expires = today(-1);
  expect(() =>
    registrarAprobacion(tx, q.token, "Aprobada", [], "Vencida", "Enlace"),
  ).toThrow();
});
it("restringe al técnico y bloquea los avisos sin preferencia de contacto", () => {
  const { tx, c } = ready(),
    tech: Tx = { ...tx, role: "Técnico" };
  expect(() => report(tech, today(), today())).toThrow();
  expect(() => registrarPago(tech, c.id, payment(100))).toThrow();
  tx.db.clients[0].contact = false;
  expect(() => registrarAviso(tx, tx.db.reminders[0].id, "Hola")).toThrow();
});
it("no cambia la copia local si falla el guardado ni reinicia sin confirmación", async () => {
  const tx = admin(),
    repo: Repository = {
      read: async () => tx.db,
      file: async () => undefined,
      save: async () => {
        throw new Error("Sin espacio");
      },
    };
  await expect(
    commit(repo, tx.db, tx.role, (t) => configureDelivery(t, true)),
  ).rejects.toThrow("Sin espacio");
  expect(tx.db.allowExceptions).toBe(false);
  await expect(restore(repo, tx, false)).rejects.toThrow("confirmación");
});

import { claim, revisit } from "../src/services/followup";
import { conversion } from "../src/services/reports";
it("distingue 76 vehículos de 77 órdenes entregadas y conserva el origen al volver", () => {
  const tx = admin();
  const model = jobs(tx.db, tx.role).find(
    (c) => c.order.stage === "Entregada",
  )!;
  tx.db = emptyDB();
  for (let i = 0; i < 76; i++) {
    const c = sampleCase(tx, i);
    const o = structuredClone(model.order);
    o.id = "OS-" + i;
    o.delivery!.date = today();
    c.order = o;
    c.quotes = structuredClone(model.quotes);
  }
  const c = tx.db.cases[0];
  claim(tx, c.id, "Revisar ruido");
  claim(tx, c.id, "Evaluación de garantía realizada", true);
  const n = revisit(tx, c.id, "Nueva revisión", tx.db.services[0], uid());
  expect(n.parent).toBe(c.order!.id);
  expect(n.quotes.length).toBe(0);
  expect(n.source).toBe("Instagram");
  n.order = { ...structuredClone(c.order!), id: "OS-76" };
  const totals = report(tx, today(), today());
  expect(totals.vehicles).toBe(76);
  expect(totals.delivered).toHaveLength(77);
  expect(
    conversion(tx, today(), today()).reduce((s, r) => s + r.leads, 0),
  ).toBe(76);
});
