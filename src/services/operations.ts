import {
  actors,
  canPay,
  canSell,
  canWork,
  jobs,
  type Tx,
  type Job,
  type Receipt,
  type Exam,
  type Movement,
  type Stage,
  type Order,
  type Reminder,
  type Task,
} from "./model";
import {
  balance,
  check,
  now,
  today,
  applicable,
  complete,
  finished,
  latest,
  final,
  uid,
  fmt,
  money,
} from "../utils/core";
import { approve, log } from "./sales";
export function job(
  tx: Tx,
  id: string,
  access: "sales" | "work" | "cash" | "team",
) {
  const ok =
    access === "sales"
      ? canSell(tx.role)
      : access === "work"
        ? canWork(tx.role)
        : access === "cash"
          ? canPay(tx.role)
          : canWork(tx.role) || canSell(tx.role);
  const c = jobs(tx.db, tx.role, tx.userId).find((a) => a.id === id);
  check(ok && c, "Perfil sin acceso a esta operación.");
  return c;
}
export function appointment(
  tx: Tx,
  id: string,
  a: NonNullable<Order["appointment"]>,
) {
  const c = job(tx, id, "sales"),
    o = c.order;
  check(
    !o.receipt && !o.delay && !finished(o) && a.date && a.place.trim(),
    "Indica fecha y domicilio antes de la recepción.",
  );
  o.appointment = a;
  o.stage = ["Confirmada", "Reprogramada"].includes(a.status)
    ? "Recojo coordinado"
    : "Cotización inicial aceptada";
  log(c, tx.role, [a.status, fmt(a.date), a.place].join(" · "));
}
export function receive(tx: Tx, id: string, r: Receipt) {
  const c = job(tx, id, "sales"),
    o = c.order;
  check(
    o.stage === "Recojo coordinado" &&
      r.by.trim() &&
      r.date &&
      r.condition.trim() &&
      r.keys.trim() &&
      r.objects.trim() &&
      r.reference.trim() &&
      (!c.pickup || (r.pickupAt && r.pickupBy.trim())),
    "Completa la recepción y la referencia de WhatsApp.",
  );
  check(
    Number.isInteger(r.km) && r.km >= 0 && r.photos.length <= 8,
    "Revisa kilometraje y fotos.",
  );
  o.receipt = r;
  o.stage = "Recibida";
  o.exam.km = r.km;
  const v = tx.db.cars.find((a) => a.id === c.car.id)!;
  v.km = r.km;
  v.readAt = now();
  log(c, tx.role, "Vehículo recibido · " + r.reference + " · " + r.by);
}
export function evaluate(
  tx: Tx,
  id: string,
  e: Exam,
  close: boolean,
  ratify = false,
) {
  const c = job(tx, id, "work"),
    o = c.order;
  check(
    ["Recibida", "Evaluación en ruta y taller"].includes(o.stage) &&
      e.by.trim() &&
      e.date &&
      Number.isInteger(e.km) &&
      e.km >= 0,
    "Verifica etapa, evaluador, fecha y kilometraje.",
  );
  for (const t of e.checks) {
    check(
      t.name.trim() &&
        (!["Con hallazgo", "No aplica"].includes(t.result) || t.notes.trim()),
      "Explica el resultado de " + t.name + ".",
    );
    const old = o.exam.checks.find((a) => a.id === t.id);
    if (
      !old ||
      old.name !== t.name ||
      (t.result === "No aplica" && old.result !== t.result)
    ) {
      check(
        t.reason.trim() || (t.result === "No aplica" && t.notes.trim()),
        "Indica el motivo de la adaptación.",
      );
      log(
        c,
        tx.role,
        (old?.name || "Nueva prueba") +
          " → " +
          t.name +
          " · " +
          t.result +
          " · " +
          (t.reason || t.notes) +
          " · " +
          e.by,
      );
    }
  }
  if (close) {
    check(
      e.road.trim() &&
        applicable(e).length > 0 &&
        complete(e).length === applicable(e).length,
      "Registra la marcha y completa todas las pruebas aplicables.",
    );
    if (applicable(e).some((a) => a.name === "Último mantenimiento"))
      check(
        e.source.trim(),
        "Indica la fuente del mantenimiento o explica por qué se desconoce.",
      );
    check(
      e.readings.every((s) => s.trim()),
      "Completa o retira las lecturas vacías.",
    );
  }
  o.exam = { ...e, closed: close, phase: close ? "Taller" : e.phase };
  o.stage = close ? "Confirmación final" : "Evaluación en ruta y taller";
  if (close && ratify) approve(c, o, latest(c)!.number);
  log(
    c,
    tx.role,
    close
      ? ratify
        ? "Diagnóstico cerrado y propuesta ratificada"
        : "Diagnóstico cerrado · Actualizar propuesta"
      : "Evaluación parcial · " + e.phase,
  );
}
export function cambiarEstado(
  tx: Tx,
  id: string,
  stage: Stage,
  reason: string,
  delay?: Omit<NonNullable<Order["delay"]>, "previous">,
) {
  const c = job(tx, id, "team"),
    o = c.order;
  check(
    reason.trim() && !finished(o),
    "Indica un motivo y verifica el estado.",
  );
  if (stage === "En espera") {
    check(
      !o.delay &&
        o.stage === "En trabajo" &&
        delay &&
        delay.by.trim() &&
        delay.review &&
        delay.eta,
      "Indica responsable, próxima revisión y plazo.",
    );
    o.delay = { ...delay, previous: o.stage };
  } else if (stage === "Cancelada" || stage === "Devolución pendiente") {
    check(canSell(tx.role), "Se requiere recepción.");
    stage = o.receipt ? "Devolución pendiente" : "Cancelada";
    delete o.delay;
    if (!o.receipt) c.closed = reason;
  } else {
    check(o.delay && stage === o.delay.previous, "Transición no disponible.");
    delete o.delay;
  }
  o.stage = stage;
  log(
    c,
    tx.role,
    [stage, reason, delay?.by, delay?.review, delay?.eta]
      .filter(Boolean)
      .join(" · "),
  );
}
export function tasks(tx: Tx, id: string, list: Task[], review = false) {
  const c = job(tx, id, "work"),
    o = c.order;
  check(
    o.stage === "En trabajo" &&
      o.final &&
      !o.reviewNeeded &&
      o.tasks.every((a) => list.some((b) => a.id === b.id)),
    "Falta aprobación final o hay tareas ausentes.",
  );
  check(
    list.every(
      (t) => t.name.trim() && t.by.trim() && (!t.done || t.result.trim()),
    ),
    "Indica responsable y resultado de las tareas terminadas.",
  );
  o.tasks = list;
  if (review) {
    check(
      list.length && list.every((t) => t.done),
      "Faltan tareas obligatorias.",
    );
    o.stage = "Control de calidad";
  }
  log(c, tx.role, review ? "En control de calidad" : "Tareas actualizadas");
}
export function quality(
  tx: Tx,
  id: string,
  by: string,
  notes: string,
  issue: string,
) {
  const c = job(tx, id, "work"),
    o = c.order;
  check(
    o.stage === "Control de calidad" &&
      by.trim() &&
      o.tasks.every((t) => t.done) &&
      final(o, c)?.decision?.status === "Aprobada",
    "Falta revisión de tareas o aprobación.",
  );
  o.issue = issue.trim();
  if (o.issue) {
    o.stage = "En trabajo";
    o.tasks.push({
      id: uid(),
      name: "Corregir · " + issue,
      result: "",
      by,
      done: "",
    });
  } else {
    o.stage = "Lista para entregar";
    o.quality = { by, date: now(), notes };
  }
  log(c, tx.role, o.stage + " · " + by + " · " + (issue || notes));
}
export function authorizeDelivery(
  tx: Tx,
  id: string,
  reason: string,
  due: string,
) {
  const c = job(tx, id, "sales"),
    o = c.order;
  check(
    tx.role === "Administración" && tx.db.allowExceptions,
    "Solo Administración puede autorizar excepciones habilitadas.",
  );
  check(
    o.stage === "Lista para entregar" && balance(c) > 0,
    "Verifica el saldo y el estado de entrega.",
  );
  check(
    reason.trim() &&
      /^\d{4}-\d{2}-\d{2}$/.test(due) &&
      due >= today() &&
      Number.isFinite(Date.parse(due)) &&
      new Date(due).toISOString().slice(0, 10) === due,
    "Indica motivo y una fecha de compromiso válida.",
  );
  o.authorization = {
    reason: reason.trim(),
    amount: balance(c),
    due,
    by: tx.by || actors["Administración"],
    at: now(),
  };
  log(
    c,
    tx.role,
    "Excepción autorizada · " +
      reason +
      " · " +
      money(balance(c)) +
      " · Compromiso " +
      fmt(due),
  );
}
export function deliver(
  tx: Tx,
  id: string,
  data: NonNullable<Order["delivery"]>,
  keys: boolean,
  objects: boolean,
) {
  const c = job(tx, id, "sales"),
    o = c.order,
    ret = o.stage === "Devolución pendiente";
  check(
    ret ||
      (o.stage === "Lista para entregar" &&
        o.quality &&
        !o.issue &&
        o.final &&
        !o.reviewNeeded),
    "Falta completar la revisión final.",
  );
  check(
    o.receipt &&
      keys &&
      objects &&
      data.by.trim() &&
      data.feedback.trim() &&
      data.date,
    "Confirma llaves, pertenencias y conformidad.",
  );
  const auth = balance(c) > 0 ? o.authorization : undefined;
  check(
    !balance(c) ||
      (tx.db.allowExceptions &&
        auth &&
        auth.amount === balance(c) &&
        auth.due >= today() &&
        auth.due >= data.date.slice(0, 10)),
    "Exige el pago completo o una excepción vigente de Administración para el saldo actual.",
  );
  o.delivery = { ...data, authorization: auth };
  delete o.authorization;
  o.stage = ret ? "Cancelada" : "Entregada";
  if (ret) c.closed = data.feedback;
  log(
    c,
    tx.role,
    o.stage +
      " · Llaves y pertenencias devueltas · " +
      data.by +
      " · " +
      data.feedback +
      (auth ? " · Saldo " + money(auth.amount) : ""),
  );
}
export function registrarPago(tx: Tx, id: string, m: Movement) {
  const c = job(tx, id, "cash"),
    o = c.order;
  if (o.movements.some((a) => a.id === m.id)) return;
  check(
    m.id &&
      m.by.trim() &&
      m.method &&
      m.date &&
      m.date <= today() &&
      Number.isSafeInteger(m.amount) &&
      m.amount > 0,
    "Verifica monto, fecha, medio y responsable.",
  );
  if (m.corrects) {
    const orig = o.movements.find(
      (a) => a.id === m.corrects && !a.corrects && !a.cost,
    );
    check(
      tx.role === "Administración" &&
        orig &&
        m.ref.trim() &&
        !o.movements.some((a) => a.corrects === orig.id),
      "Solo Administración puede anular una digitación una vez y con motivo.",
    );
    m = {
      ...m,
      amount: -orig.amount,
      date: orig.date,
      method: orig.method,
      cost: false,
    };
  } else if (!m.cost) {
    check(
      o.final &&
        !o.reviewNeeded &&
        m.date >= o.approvedAt! &&
        m.amount <= balance(c),
      "Verifica aprobación final, fecha y saldo disponible.",
    );
  } else {
    check(
      m.method !== "Traslado" ||
        !o.movements.some((a) => a.cost && a.method === "Traslado"),
      "El traslado ya se registró.",
    );
    o.costsComplete = false;
  }
  if (!m.cost) delete o.authorization;
  o.movements.push(m);
  log(
    c,
    tx.role,
    (m.cost ? "Costo" : m.corrects ? "Corrección" : "Cobro") +
      " · " +
      money(m.amount) +
      " · " +
      m.ref,
  );
}
export function reminderState(db: Tx["db"], r: Reminder) {
  const v = db.cars.find((a) => a.id === r.car)!;
  if (r.sent) return "Avisada";
  if (
    (r.date && r.date <= today()) ||
    (r.target && v.readAt > r.created && v.km >= r.target)
  )
    return "Vencida";
  return !r.date && v.readAt <= r.created ? "Pendiente de lectura" : "Próxima";
}
export function registrarAviso(tx: Tx, id: string, message: string) {
  const r = tx.db.reminders.find((a) => a.id === id);
  const owner = tx.db.cars.find((a) => a.id === r?.car)?.owner;
  check(
    canSell(tx.role) &&
      r &&
      !r.sent &&
      message.trim() &&
      tx.db.clients.find((a) => a.id === owner)?.contact,
    "Avisos desactivados o ya registrados.",
  );
  r.sent = {
    at: now(),
    by: actors[tx.role as keyof typeof actors],
    text: "WhatsApp · " + message,
  };
}
export function margin(c: Job) {
  const o = c.order,
    q = final(o, c);
  if (o.stage !== "Entregada" || !q || !o.costsComplete) return null;
  return (
    (q.tax === "Incluido"
      ? Math.round((q.total * 100) / (100 + q.rate))
      : q.subtotal) -
    o.movements.reduce((s, m) => s + (m.cost ? m.amount : 0), 0)
  );
}
