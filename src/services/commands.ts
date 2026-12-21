import {
  type Tx,
  type Intake,
  type Draft,
  type Evidence,
  canSell,
} from "./model";
import {
  sales,
  log,
  link,
  register,
  addCar,
  addClient,
  emitirCotizacion,
  registrarAprobacion,
  crearOrden,
  resumeScope,
} from "./sales";
import {
  appointment,
  receive,
  evaluate,
  cambiarEstado,
  tasks,
  quality,
  authorizeDelivery,
  deliver,
  registrarPago,
  registrarAviso,
  job,
} from "./operations";
import {
  attachRequest,
  closeLead,
  claim,
  revisit,
  follow,
  recommend,
  updateKm,
} from "./followup";
import {
  configureDelivery,
  configureIdentity,
  configureServices,
} from "./admin";
import { now, today, check, phone } from "../utils/core";

// Lista cerrada. El servidor construye Tx con la sesión autenticada.
export const commands = {
  saveIntake(tx: Tx, d: Intake | null) {
    check(canSell(tx.role) && tx.userId, "Sin acceso.");
    const drafts = (tx.db.intakes ??= {});
    if (!d) {
      delete drafts[tx.userId];
      return;
    }
    check(
      d.key &&
        Number.isInteger(d.step) &&
        d.step >= 1 &&
        d.step <= 4 &&
        JSON.stringify(d).length < 20000,
      "Verifica el borrador.",
    );
    check(
      !drafts[tx.userId] || drafts[tx.userId].key === d.key,
      "Hay otro borrador guardado. Revisa Inicio.",
    );
    drafts[tx.userId] = d;
  },
  // Executed inside the existing SQLite transaction. Never trust stored client snapshots.
  startService(tx: Tx, d: Intake) {
    check(canSell(tx.role) && tx.userId, "Sin acceso.");
    const db = tx.db;
    const old = db.cases.find((c) => c.key === d.key);
    if (old) return old;
    const client = d.client.id
      ? db.clients.find((p) => p.id === d.client.id)
      : d.client;
    const car = d.car.id ? db.cars.find((v) => v.id === d.car.id) : d.car;
    const service = db.services.find((s) => s.id === d.serviceId);
    check(
      client && car && service,
      "Comprueba los datos del cliente, vehículo y servicio.",
    );
    check(
      client.id ||
        !db.clients.some((p) => phone(p.phone) === phone(client.phone)),
      "Ya existe ese teléfono. Busca la ficha en el primer paso.",
    );
    check(
      !car.id || car.owner === client.id,
      "El vehículo no pertenece al cliente.",
    );
    const c = register(tx, {
      key: d.key,
      client,
      car,
      service,
      reason: d.reason,
      description: d.description,
      pickup: d.pickup,
      owner: tx.by || "Recepción",
      next: d.next || today(),
      step: "Preparar cotización",
    });
    link(tx, c.id, client, car, client.id, car.id);
    if (db.intakes?.[tx.userId]?.key === d.key) delete db.intakes[tx.userId];
    return c;
  },
  link,
  register,
  addCar,
  addClient,
  emitirCotizacion,
  registrarAprobacion,
  crearOrden,
  resumeScope,
  appointment,
  receive,
  evaluate,
  cambiarEstado,
  tasks,
  authorizeDelivery,
  deliver,
  registrarPago,
  updateKm,
  attachRequest,
  closeLead,
  claim,
  revisit,
  follow,
  recommend,
  registrarAviso,
  configureDelivery,
  configureIdentity,
  configureServices,
  quality(
    tx: Tx,
    id: string,
    by: string,
    notes: string,
    issue: string,
    returned: boolean,
  ) {
    check(
      returned ? issue.trim() : !issue.trim(),
      "Indica la observación para devolver el trabajo o resuélvela antes de entregar.",
    );
    quality(tx, id, by, notes, issue);
  },
  saveDraft(tx: Tx, id: string, d: Draft) {
    const c = sales(tx, id);
    c.draft = d;
    log(c, tx.role, "Borrador guardado");
  },
  sent(tx: Tx, id: string, version: number) {
    const c = sales(tx, id);
    c.quotes[version - 1].sent = today();
    log(c, tx.role, "Envío simulado V" + version);
  },
  notifyDelay(tx: Tx, id: string) {
    const c = job(tx, id, "team");
    c.order.delay!.notified = now();
    log(c, tx.role, "Retraso comunicado por WhatsApp");
  },
  costs(tx: Tx, id: string, v: boolean) {
    const c = job(tx, id, "cash");
    c.order.costsComplete = v;
    log(c, tx.role, v ? "Costos completos" : "Costos por completar");
  },
  consent(tx: Tx, id: string, v: boolean) {
    check(canSell(tx.role), "Sin acceso");
    tx.db.clients.find((c) => c.id === id)!.contact = v;
  },
  addPhotos(tx: Tx, id: string, photos: Evidence[]) {
    const c = job(tx, id, "sales"),
      r = c.order.receipt;
    check(
      r &&
        !c.order.delivery &&
        photos.length &&
        r.photos.length + photos.length <= 8,
      "Revisa la recepción y el límite de ocho fotos.",
    );
    r.photos.push(...photos);
    log(c, tx.role, "Se añadieron fotos de recepción");
  },
  click(tx: Tx) {
    tx.db.clicks.push(now());
  },
};
export type Action<T = unknown> = { name: string; args: unknown[]; result?: T };
type Ops = typeof commands;
type Args<F> = F extends (tx: Tx, ...args: infer P) => unknown ? P : never;
export function cmd<K extends keyof Ops>(
  name: K,
  ...args: Args<Ops[K]>
): Action<ReturnType<Ops[K]>> {
  return { name, args };
}
