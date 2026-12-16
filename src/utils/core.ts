import type { Case, Draft, Job, Order, Quote, Exam } from "../services/model";
export const uid = () => crypto.randomUUID();
export const now = () =>
  new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 19);
export const today = (offset = 0) =>
  new Date(Date.now() - 5 * 3600000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
export const fmt = (s?: string) =>
  s
    ? s.slice(0, 10).split("-").reverse().join("/") + " " + s.slice(11, 16)
    : "—";
export const money = (n: number) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(
    n / 100,
  );
export const phone = (s: string) =>
  s.replace(/\D/g, "").replace(/^51(?=\d{9}$)/, "");
export const plate = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, "");
export const carName = (c: Case) =>
  [c.car.brand, c.car.model, c.car.plate].filter(Boolean).join(" ") ||
  "Sin vehículo";
export const code = (prefix: string, i: number) =>
  prefix + "-" + String(i + 1).padStart(4, "0");
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
export function cents(s: string) {
  check(
    /^\d+(\.\d{1,2})?$/.test(s),
    "Ingresa un importe positivo con hasta dos decimales.",
  );
  return Math.round(Number(s) * 100);
}
export function totals(d: Draft) {
  const subtotal = d.items.reduce((s, i) => s + i.qty * i.price, 0);
  const total =
    d.tax === "Agregar"
      ? subtotal + Math.round((subtotal * Math.round(d.rate * 100)) / 10000)
      : subtotal;
  return { subtotal, total };
}
export const latest = (c: Case) => c.quotes.at(-1);
export const final = (o: Order, c: Case) =>
  o.final ? c.quotes[o.final - 1] : undefined;
export const paid = (o: Order, end = "9999") =>
  o.movements.reduce(
    (s, m) => s + (!m.cost && m.date <= end ? m.amount : 0),
    0,
  );
export const balance = (c: Job, end = "9999") =>
  (final(c.order, c)?.total || 0) - paid(c.order, end);
export const status = (q?: Quote) =>
  !q
    ? "Sin cotización"
    : q.decision?.status ||
      (q.expires < today() ? "Vencida" : q.sent ? "Enviada" : "Emitida");
export function leadState(c: Case) {
  return c.closed
    ? "Cerrada"
    : c.order
      ? "Con orden"
      : c.quotes.length
        ? "Cotizada"
        : c.draft
          ? "En evaluación"
          : c.contacted
            ? "Contacto confirmado"
            : c.query
              ? "Consulta"
              : "Registrada";
}
export const applicable = (e: Exam) =>
  e.checks.filter((t) => t.result !== "No aplica");
export const complete = (e: Exam) =>
  applicable(e).filter((t) => t.result !== "Pendiente");
export const finished = (o: Order) =>
  ["Entregada", "Cancelada"].includes(o.stage);
export function match(q: string, ...values: string[]) {
  const clean = (v: string) =>
    v
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f\s-]/g, "");
  return values.some((v) => clean(v).includes(clean(q)));
}
