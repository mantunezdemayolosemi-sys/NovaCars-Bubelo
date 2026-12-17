import {
  actors,
  canSell,
  type Case,
  type Tx,
  type Draft,
  type Decision,
  type Quote,
  type Service,
  type Client,
  type Car,
  type Order,
  type Item,
  type Task,
} from "./model";
import {
  check,
  uid,
  today,
  now,
  phone,
  plate,
  latest,
  final,
  paid,
  totals,
  code,
  finished,
} from "../utils/core";
export function log(c: Case, role: Tx["role"], text: string) {
  const by = role === "Cliente" || role === "Visitante" ? role : actors[role];
  c.history.unshift({ at: now(), by, text });
}
export function record(tx: Tx, id: string) {
  const c = tx.db.cases.find((a) => a.id === id);
  check(c, "No se encontró la solicitud.");
  return c;
}
export function sales(tx: Tx, id: string) {
  check(canSell(tx.role), "Se requiere acceso de recepción.");
  return record(tx, id);
}
export function clientData() {
  return {
    id: "",
    name: "",
    phone: "",
    email: "",
    source: "Sin dato",
    contact: true,
  };
}
export function carData() {
  return {
    id: "",
    owner: "",
    brand: "",
    model: "",
    plate: "",
    year: "",
    km: 0,
    readAt: "",
  };
}
export function addClient(tx: Tx, data: Client) {
  check(
    canSell(tx.role) && data.name.trim() && phone(data.phone).length >= 9,
    "Revisa nombre y teléfono.",
  );
  const client = { ...data, id: uid(), phone: phone(data.phone) };
  tx.db.clients.push(client);
  return client;
}
export function addCar(tx: Tx, data: Car) {
  check(
    canSell(tx.role) &&
      data.brand.trim() &&
      data.model.trim() &&
      tx.db.clients.some((v) => v.id === data.owner),
    "Falta cliente, marca o modelo.",
  );
  const p = plate(data.plate);
  check(
    !p || !tx.db.cars.some((v) => v.plate === p),
    "La placa ya existe. Reutiliza la ficha de vehículo.",
  );
  const car = { ...data, id: uid(), plate: p };
  tx.db.cars.push(car);
  return car;
}
export function register(
  tx: Tx,
  data: {
    key: string;
    client: Client;
    car: Car;
    service: Service;
    reason: string;
    description: string;
    pickup: boolean;
    owner: string;
    next: string;
    step: string;
    parent?: string;
  },
  query = false,
) {
  check(
    canSell(tx.role) || (!query && tx.role === "Visitante"),
    "Perfil sin acceso.",
  );
  const db = tx.db,
    old = db.cases.find((v) => v.key === data.key);
  if (old) return old;
  check(
    data.key && data.reason.trim() && phone(data.client.phone).length >= 9,
    "Verifica el teléfono y el motivo.",
  );
  check(
    query ||
      (data.client.name.trim() &&
        data.car.brand.trim() &&
        data.car.model.trim()),
    "Completa nombre, marca y modelo.",
  );
  const c: Case = {
    ...structuredClone(data),
    channel: tx.role === "Visitante" ? "Web" : "WhatsApp",
    source: data.client.source,
    id: code(
      query ? "CON" : "SOL",
      db.cases.filter((a) => a.id.startsWith(query ? "CON" : "SOL")).length,
    ),
    created: today(),
    contacted: "",
    closed: "",
    query,
    history: [],
    quotes: [],
  };
  c.client.phone = phone(c.client.phone);
  c.car.plate = plate(c.car.plate);
  log(c, tx.role, query ? "Consulta registrada" : "Solicitud registrada");
  db.cases.unshift(c);
  return c;
}
export function link(
  tx: Tx,
  id: string,
  client: Client,
  car: Car,
  clientId: string,
  carId: string,
) {
  const c = sales(tx, id);
  check(
    !c.quotes.length && !c.order && !c.closed,
    "La ficha ya está vinculada.",
  );
  const cl =
    tx.db.clients.find((a) => a.id === clientId) || addClient(tx, client);
  if (cl.source === "Sin dato") cl.source = c.source;
  const v =
    tx.db.cars.find((a) => a.id === carId) ||
    addCar(tx, { ...car, owner: cl.id });
  check(
    v.owner === cl.id,
    "El vehículo pertenece a otra ficha. Confirma el cliente.",
  );
  c.client = { ...cl };
  c.car = { ...v };
  c.query = false;
  log(c, tx.role, "Solicitud vinculada a " + cl.name + " · " + v.plate);
}
export function item(name = "", price = 0): Item {
  return { kind: "Mano de obra", name, qty: 1, price };
}
export function draft(c: Case): Draft {
  const q = latest(c),
    r = c.order?.receipt;
  return {
    advisor: q?.advisor || c.owner,
    scope:
      q?.scope ||
      c.service.name +
        ". El alcance se confirma tras la evaluación. Recojo y entrega sin cargo adicional.",
    notes: q && !q.initial ? q.notes : r?.condition || q?.notes || "",
    zones: q && !q.initial ? q.zones : r?.zones || q?.zones || [],
    expires: today(15),
    term: q?.term || "2 días hábiles",
    rate: q?.rate ?? 18,
    tax: q?.tax || "No aplica",
    items: q
      ? structuredClone(
          q.items.filter(
            (_, i) =>
              q.decision?.status !== "Pendiente de revisión" ||
              q.decision.selected.includes(i),
          ),
        )
      : [item(c.service.name, 95000)],
  };
}
export function emitirCotizacion(
  tx: Tx,
  id: string,
  d: Draft,
  validated = false,
): Quote {
  const c = sales(tx, id),
    o = c.order;
  check(
    c.client.id &&
      c.car.id &&
      !c.closed &&
      (!o ||
        (!finished(o) &&
          !o.delay &&
          o.stage !== "Devolución pendiente" &&
          o.exam.closed)),
    "Vincula la ficha y verifica la etapa de la atención.",
  );
  check(
    !c.quotes.length || validated,
    "Confirma las dependencias, precios y tareas del nuevo alcance.",
  );
  check(
    d.items.length &&
      d.items.every(
        (i) =>
          i.name.trim() &&
          Number.isSafeInteger(i.qty) &&
          i.qty > 0 &&
          Number.isSafeInteger(i.price) &&
          i.price >= 0,
      ),
    "Revisa las cantidades, descripciones y precios.",
  );
  check(
    ["Agregar", "Incluido", "No aplica"].includes(d.tax) &&
      (d.tax === "No aplica" || (d.rate > 0 && d.rate <= 100)),
    "Verifica la modalidad y tasa de IGV.",
  );
  const sums = totals(d);
  check(
    Number.isSafeInteger(sums.total) &&
      sums.total >= (o ? paid(o) : 0) &&
      /^\d{4}-\d{2}-\d{2}$/.test(d.expires) &&
      new Date(d.expires).toISOString().slice(0, 10) === d.expires &&
      d.expires >= today() &&
      d.term.trim() &&
      d.scope.trim() &&
      d.advisor.trim(),
    "Verifica total, vigencia, alcance, asesor y plazo. El total debe cubrir los cobros previos.",
  );
  const q = structuredClone({
    items: d.items,
    tax: d.tax,
    rate: d.rate,
    advisor: d.advisor,
    scope: d.scope,
    notes: d.notes,
    zones: d.zones,
    expires: d.expires,
    term: d.term,
    ...sums,
    identity: tx.db.identity,
    client: c.client,
    car: c.car,
    number: c.quotes.length + 1,
    date: today(),
    token: uid(),
    initial: !o,
  });
  c.quotes.push(q);
  delete c.draft;
  if (o) {
    o.stage = "Confirmación final";
    delete o.quality;
    o.reviewNeeded = true;
  }
  log(
    c,
    tx.role,
    "Emitida versión " +
      q.number +
      (validated ? " · Dependencias revisadas" : ""),
  );
  return q;
}
export function task(name: string, by = "Sandro"): Task {
  return { id: uid(), name, by, done: "", result: "" };
}
export function approve(c: Case, o: Order, n: number) {
  const q = c.quotes[n - 1];
  check(
    q?.decision?.status === "Aprobada" && o.exam.closed,
    "Falta aprobación o diagnóstico.",
  );
  o.final = n;
  o.approvedAt = today();
  o.reviewNeeded = false;
  const before = o.tasks.filter((t) => t.item);
  o.tasks = o.tasks.filter((t) => !t.item);
  for (const i of q.items) {
    const index = before.findIndex((t) => t.name === i.name);
    o.tasks.push(
      index < 0
        ? { ...task(i.name, o.tech), item: true }
        : before.splice(index, 1)[0],
    );
  }
  o.stage = "En trabajo";
}
export function registrarAprobacion(
  tx: Tx,
  token: string,
  status: Decision["status"],
  selected: number[],
  ref: string,
  channel: string,
) {
  check(canSell(tx.role) || tx.role === "Cliente", "Sin permiso para decidir.");
  const c = tx.db.cases.find((a) => latest(a)?.token === token);
  check(c && !c.closed, "El enlace ya no está disponible.");
  const q = latest(c)!;
  check(
    !q.decision &&
      q.expires >= today() &&
      ref.trim() &&
      channel.trim() &&
      (q.initial ? !c.order : c.order?.stage === "Confirmación final"),
    "Versión vencida, resuelta o sin respaldo.",
  );
  check(
    [
      "Aprobada",
      "Rechazada",
      "Cambios solicitados",
      "Pendiente de revisión",
    ].includes(status) &&
      Array.isArray(selected) &&
      selected.every(Number.isInteger) &&
      (status === "Pendiente de revisión" || !selected.length),
    "Decisión no válida.",
  );
  if (status === "Pendiente de revisión")
    check(
      selected.length &&
        new Set(selected).size === selected.length &&
        selected.length < q.items.length &&
        selected.every((i) => q.items[i]),
      "Elige algunos trabajos o aprueba el total.",
    );
  q.decision = {
    status,
    selected,
    ref,
    channel,
    at: now(),
    by:
      tx.role === "Cliente"
        ? "Cliente"
        : actors[tx.role as keyof typeof actors],
  };
  log(
    c,
    tx.role,
    "V" + q.number + " · " + status + " · " + channel + " · " + ref,
  );
  c.step = status === "Aprobada" ? "Coordinar atención" : "Revisar respuesta";
  if (c.order && status === "Aprobada") approve(c, c.order, q.number);
  if (status === "Rechazada") {
    if (!c.order) c.closed = ref;
    else if (!c.order.final) c.order.stage = "Devolución pendiente";
  }
}
export const points = [
  "Neumáticos",
  "Suspensión",
  "Frenos",
  "Motor",
  "Caja de cambios",
  "Caja de transferencia",
  "Mangueras de refrigeración",
  "Último mantenimiento",
  "Escaneo integral",
];
export function crearOrden(tx: Tx, id: string) {
  const c = sales(tx, id);
  check(
    !c.order && !c.closed && latest(c)?.decision?.status === "Aprobada",
    "Se requiere una propuesta inicial aprobada y sin orden previa.",
  );
  const o: Order = {
    id: code("OS", tx.db.cases.filter((a) => a.order).length),
    stage: "Cotización inicial aceptada",
    tech: "Sandro",
    tasks: c.service.tasks.map((t) => task(t)),
    movements: [],
    costsComplete: false,
    exam: {
      by: "Sandro",
      date: today(),
      km: 0,
      road: "",
      phase: "En ruta",
      closed: false,
      last: "",
      source: "",
      readings: [],
      files: [],
      checks: points.map((name) => ({
        name,
        id: uid(),
        result: "Pendiente",
        notes: "",
        reason: "",
        by: "Sandro",
      })),
    },
  };
  c.order = o;
  log(c, tx.role, "Orden creada · " + o.id);
  return o;
}
export function resumeScope(tx: Tx, id: string) {
  const c = sales(tx, id),
    o = c.order;
  check(
    o?.stage === "Confirmación final" &&
      o.final &&
      latest(c)?.decision?.status === "Rechazada",
    "No hay un alcance previo que reanudar.",
  );
  check(final(o, c), "Sin versión previa.");
  o.stage = "En trabajo";
  o.reviewNeeded = false;
  log(c, tx.role, "Viabilidad confirmada · Se retoma V" + o.final);
}
