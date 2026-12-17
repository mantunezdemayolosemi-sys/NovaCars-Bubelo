import { type Tx, type Draft, type Evidence, canSell } from "./model";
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
import { now, today, check } from "../utils/core";

// Lista cerrada. El servidor construye Tx con la sesión autenticada.
export const commands = {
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
