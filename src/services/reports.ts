import { canPay, jobs, type Job, type Tx } from "./model";
import { check, balance, final, today } from "../utils/core";
import { margin } from "./operations";
export function receivables(list: Job[], end = today()) {
  return list.flatMap((c) => {
    const o = c.order;
    if (!o.approvedAt || o.approvedAt > end) return [];
    const amount = balance(c, end);
    if (amount <= 0) return [];
    const authorization =
      o.delivery && o.delivery.date.slice(0, 10) <= end
        ? o.delivery.authorization
        : undefined;
    return [
      {
        id: o.id,
        client: c.client.name,
        amount,
        authorization,
        overdue: !!authorization && authorization.due < end,
      },
    ];
  });
}
export function report(tx: Tx, start: string, end: string, service = "") {
  check(canPay(tx.role) && start <= end, "Verifica perfil y fechas.");
  const include = (date: string) => date >= start && date <= end;
  const list = jobs(tx.db, tx.role).filter(
    (c) => !service || c.service.id === service,
  );
  const movements = list.flatMap((c) =>
    c.order.movements
      .filter((m) => include(m.date))
      .map((m) => ({ ...m, order: c.order.id, service: c.service.name })),
  );
  const payments = movements.filter((m) => !m.cost);
  const approved = list.filter(
    (c) => c.order.approvedAt && include(c.order.approvedAt),
  );
  const delivered = list.filter(
    (c) =>
      c.order.stage === "Entregada" &&
      include(c.order.delivery!.date.slice(0, 10)),
  );
  const balances = receivables(list, end);
  const sum = (rows: { amount: number }[]) =>
    rows.reduce((s, v) => s + v.amount, 0);
  const group = (key: (m: (typeof payments)[number]) => string) => {
    const groups = new Map<string, number>();
    for (const m of payments)
      groups.set(key(m), (groups.get(key(m)) || 0) + m.amount);
    return [...groups.entries()].sort();
  };
  return {
    movements,
    approved,
    delivered,
    balances,
    overdue: balances.filter((b) => b.overdue),
    total: approved.reduce((s, c) => s + final(c.order, c)!.total, 0),
    received: sum(payments),
    pending: sum(balances),
    monthly: group((m) => m.date.slice(0, 7)),
    byService: group((m) => m.service),
    vehicles: new Set(delivered.map((c) => c.car.id)).size,
    margins:
      tx.role === "Administración"
        ? delivered.map((c) => ({ id: c.order.id, margin: margin(c) }))
        : [],
  };
}

export function conversion(tx: Tx, start: string, end: string) {
  check(
    tx.role === "Administración" && start <= end,
    "Se requiere Administración y fechas válidas.",
  );
  const people = new Map<
    string,
    { source: string; quoted: boolean; served: boolean }
  >();
  const uniquePhones = new Map<string, string>();
  for (const client of tx.db.clients)
    uniquePhones.set(
      client.phone,
      uniquePhones.has(client.phone) ? "" : client.id,
    );
  for (const c of tx.db.cases
    .filter((c) => c.created >= start && c.created <= end)
    .sort((a, b) => a.created.localeCompare(b.created))) {
    const key =
      c.client.id || uniquePhones.get(c.client.phone) || c.client.phone;
    const source = tx.db.clients.find((a) => a.id === key)?.source || c.source;
    const p = people.get(key) || { source, quoted: false, served: false };
    if (p.source === "Sin dato") p.source = source;
    p.quoted ||= c.quotes.some((q) => q.date <= end);
    p.served ||=
      c.order?.stage === "Entregada" &&
      c.order.delivery!.date.slice(0, 10) <= end;
    people.set(key, p);
  }
  const rows = [...people.values()];
  return [...new Set(rows.map((r) => r.source))].map((source) => {
    const group = rows.filter((r) => r.source === source),
      served = group.filter((r) => r.served).length;
    return {
      source,
      leads: group.length,
      quoted: group.filter((r) => r.quoted).length,
      served,
      rate: served / group.length,
    };
  });
}
