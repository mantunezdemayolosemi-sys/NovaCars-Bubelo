import {
  actors,
  canSell,
  type Case,
  type Tx,
  type Reminder,
  type Role,
  type Service,
} from "./model";
import {
  check,
  now,
  today,
  latest,
  uid,
  phone,
  plate,
  finished,
} from "../utils/core";
import { sales, log, register } from "./sales";
import { job } from "./operations";

export function matches(tx: Tx, number: string, registration: string) {
  check(canSell(tx.role), "Sin acceso a las fichas.");
  const clients = tx.db.clients.filter((a) => a.phone === phone(number));
  const cars = tx.db.cars.filter(
    (a) => a.plate && a.plate === plate(registration),
  );
  return {
    clients,
    cars,
    review:
      clients.length > 1 ||
      cars.some((v) => !clients.some((a) => a.id === v.owner)),
  };
}
export function follow(
  tx: Tx,
  id: string,
  summary: string,
  step: string,
  next: string,
  owner: string,
  confirmed: boolean,
) {
  const c = sales(tx, id);
  check(
    !c.closed &&
      summary.trim() &&
      owner.trim() &&
      step.trim() &&
      next >= today(),
    "Completa el seguimiento y la fecha de revisión.",
  );
  if (confirmed) c.contacted = now();
  c.step = step;
  c.next = next;
  c.owner = owner;
  log(
    c,
    tx.role,
    [
      confirmed ? "Contacto confirmado" : "Seguimiento",
      summary,
      step,
      next,
      owner,
    ].join(" · "),
  );
}
export function attachRequest(tx: Tx, id: string, target: string) {
  const source = sales(tx, id),
    dest = sales(tx, target);
  check(
    source.query &&
      !source.closed &&
      !dest.query &&
      !dest.closed &&
      source.client.phone === dest.client.phone,
    "Selecciona la solicitud del mismo teléfono.",
  );
  source.linked = dest.id;
  source.closed = "Vinculada a " + dest.id;
  if (dest.source === "Sin dato") dest.source = source.source;
  dest.owner = source.owner;
  log(source, tx.role, source.closed);
  log(
    dest,
    tx.role,
    "Consulta vinculada · " + source.id + " · " + source.reason,
  );
}
export function closeLead(tx: Tx, id: string, reason: string) {
  const c = sales(tx, id);
  check(
    !c.order && !c.closed && reason.trim(),
    "Revisa el estado y registra el motivo.",
  );
  c.closed = reason;
  log(c, tx.role, "Cierre · " + reason);
}
export function pending(c: Case) {
  if (c.closed || (c.order && finished(c.order))) return "";
  if (c.order?.delay) return "Retraso";
  const q = latest(c);
  if (q && !q.decision)
    return q.expires < today()
      ? "Presupuesto vencido"
      : "Presupuesto sin respuesta";
  if (
    q?.decision &&
    ["Cambios solicitados", "Pendiente de revisión"].includes(q.decision.status)
  )
    return "Cambios solicitados";
  if (c.order) return "";
  if (q?.decision?.status === "Aprobada") return "Abrir orden";
  if (c.next && c.next < today()) return "Contacto vencido";
  return !c.contacted ? "Sin atender" : "Seguimiento";
}
export function message(c: Case) {
  return (
    "Hola, registré la solicitud " +
    c.id +
    " para mi " +
    c.car.brand +
    " " +
    c.car.model +
    ".\nQuisiera conversar con un asesor sobre " +
    c.reason +
    "."
  );
}
export function claim(tx: Tx, id: string, text: string, resolved = false) {
  const c = job(tx, id, "sales");
  check(
    c.order.stage === "Entregada" && text.trim() && (!resolved || c.claim),
    "Indica la incidencia o su resolución en la orden entregada.",
  );
  c.claim = resolved ? "" : text;
  log(c, tx.role, (resolved ? "Resolución" : "Incidencia") + " · " + text);
}
export function revisit(
  tx: Tx,
  id: string,
  reason: string,
  service: Service,
  key: string,
) {
  const c = job(tx, id, "sales");
  check(finished(c.order), "Primero cierra la orden anterior.");
  const existing = tx.db.cases.find((a) => a.key === key);
  if (existing) return existing;
  const client = tx.db.clients.find((a) => a.id === c.client.id)!,
    car = tx.db.cars.find((a) => a.id === c.car.id)!;
  const next = register(tx, {
    client,
    car,
    service,
    reason,
    description: "",
    step: "Revisar precios y cobertura",
    owner: c.owner,
    next: today(),
    pickup: c.pickup,
    key,
    parent: c.order.id,
  });
  log(c, tx.role, "Nueva atención · " + next.id);
  log(
    next,
    tx.role,
    "Antecedente · " + c.order.id + " · Recotizar a precios vigentes",
  );
  return next;
}
export function recommend(
  tx: Tx,
  data: Pick<Reminder, "car" | "service" | "last" | "km" | "date" | "target">,
) {
  check(
    canSell(tx.role) && tx.db.cars.some((c) => c.id === data.car),
    "Verifica perfil y vehículo.",
  );
  check(
    data.last &&
      data.last <= today() &&
      data.service.trim() &&
      Number.isInteger(data.km) &&
      data.km >= 0,
    "Verifica el último mantenimiento.",
  );
  check(
    (data.date || data.target) &&
      (!data.date || data.date >= data.last) &&
      (!data.target ||
        (Number.isInteger(data.target) && data.target > data.km)),
    "Indica una fecha o un kilometraje posterior.",
  );
  const r = { ...data, created: now(), id: uid() };
  tx.db.reminders.push(r);
  return r;
}
export function updateKm(tx: Tx, id: string, km: number) {
  const car = tx.db.cars.find((v) => v.id === id);
  check(
    canSell(tx.role) && car && Number.isSafeInteger(km) && km >= car.km,
    "Revisa el vehículo y la lectura de kilometraje.",
  );
  car.km = km;
  car.readAt = now();
  tx.db.audit.unshift({
    at: car.readAt,
    by: actors[tx.role as Role],
    text: "Lectura · " + car.id + " · " + km + " km",
  });
}
