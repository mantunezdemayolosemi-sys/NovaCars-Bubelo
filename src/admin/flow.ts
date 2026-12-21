import {
  type Role,
  type Job,
  type Case,
  canPay,
  canSell,
  isJob,
  pending,
} from "../services";
import { balance, latest, today } from "../utils/core";
import { order, quote, lead } from "../context/app";
export function nextStep(c: Job, role: Role) {
  const o = c.order;
  if (role === "Caja") return ["cobros", "Ver cobros y costos"];
  if (
    o.stage === "Lista para entregar" &&
    canPay(role) &&
    balance(c) > 0 &&
    !o.authorization
  )
    return ["cobros", "Registrar el pago"];
  const steps: Record<typeof o.stage, string[]> = {
    "Cotización inicial aceptada": ["recepcion", "Coordinar el recojo"],
    "Recojo coordinado": ["recepcion", "Recibir el vehículo"],
    Recibida: ["evaluacion", "Evaluar el vehículo"],
    "Evaluación en ruta y taller": ["evaluacion", "Continuar la evaluación"],
    "Confirmación final": ["cotizaciones", "Revisar la cotización"],
    "En trabajo": ["trabajo", "Abrir el checklist"],
    "Control de calidad": ["trabajo", "Revisar la calidad"],
    "En espera": ["trabajo", "Revisar el retraso"],
    "Lista para entregar": ["entrega", "Preparar la entrega"],
    "Devolución pendiente": ["entrega", "Registrar la devolución"],
    Entregada:
      balance(c) > 0 && canPay(role) ? ["cobros", "Revisar el saldo"] : [],
    Cancelada: [],
  };
  return steps[o.stage];
}

export const stages = [
  "Todos",
  "Solicitudes",
  "Cotizados",
  "En proceso",
  "Listos para entregar",
  "Finalizados",
  "Cancelados",
];
export function group(c: Case) {
  if (c.closed || c.order?.stage === "Cancelada") return 6;
  if (!c.order) return c.quotes.length ? 2 : 1;
  switch (c.order.stage) {
    case "Cotización inicial aceptada":
      return 2;
    case "Lista para entregar":
      return 4;
    case "Entregada":
      return 5;
    default:
      return 3;
  }
}
export const subject = (c: Case) => (c.order ? order(c.order.id) : lead(c.id));
export const label = (c: Case) =>
  c.order?.stage ||
  (c.closed
    ? "Cerrada"
    : c.draft
      ? "Borrador"
      : latest(c)?.decision?.status ||
        (c.quotes.length
          ? "Cotizada"
          : c.client.id
            ? "Por cotizar"
            : c.channel === "Web"
              ? "Solicitud web"
              : "Solicitud"));
export const normalize = (s = "") =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");
export function find(q: string, ...values: (string | undefined)[]) {
  const token = normalize(q);
  return !token || values.some((v) => normalize(v).includes(token));
}
export function matchesService(c: Case, q: string) {
  return find(
    q,
    c.id,
    c.order?.id,
    c.client.name,
    c.client.phone,
    c.car.plate,
    c.car.brand + " " + c.car.model,
    ...c.quotes.map((v) => "COT-" + c.id + "-V" + v.number),
  );
}
export function action(c: Case, role: Role) {
  const q = latest(c),
    o = c.order,
    step = pending(c),
    pay = canPay(role),
    sell = canSell(role);
  let due = (
    o?.delay?.review ||
    o?.delivery?.authorization?.due ||
    (!o?.receipt && o?.appointment?.date) ||
    (!o && c.next) ||
    ""
  ).slice(0, 10);
  const fresh = !o && !c.contacted && !q && !c.client.id;
  const result = (text: string, to: string, open = true) => ({
    text,
    to,
    due,
    fresh,
    open,
  });
  if (group(c) === 6) return result("Ver ficha", subject(c), false);
  if (isJob(c)) {
    const id = c.order.id;
    if (c.order.delivery || role === "Caja") {
      if (pay && c.order.final && balance(c) > 0)
        return result("Cobrar saldo pendiente", order(id, "cobros"));
      return result("Ver ficha", subject(c), false);
    }
    if (
      sell &&
      c.order.stage === "Confirmación final" &&
      q &&
      !q.initial &&
      !q.decision
    ) {
      due = q.expires;
      return result("Registrar aprobación", quote(c.id));
    }
    const [key, text] = nextStep(c, role);
    if (
      !key ||
      (role === "Técnico" && !["trabajo", "evaluacion"].includes(key))
    )
      return result("Ver ficha", subject(c), false);
    return result(text, order(id, key));
  }
  if (fresh)
    return result(
      c.channel === "Web" ? "Responder solicitud" : "Confirmar datos",
      lead(c.id),
    );
  if (!c.client.id) return result("Confirmar cliente", lead(c.id));
  if (q?.decision?.status === "Aprobada")
    return result("Coordinar recojo", lead(c.id));
  if (c.draft || !q)
    return result(
      c.draft ? "Continuar cotización" : "Preparar cotización",
      quote(c.id, "editar"),
    );
  if (step === "Cambios solicitados" || q.expires < today())
    return result("Actualizar presupuesto", quote(c.id, "editar"));
  return result("Hacer seguimiento", lead(c.id));
}
