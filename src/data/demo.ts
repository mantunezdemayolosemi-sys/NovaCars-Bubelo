import { type DB, type Stage, type Tx } from "../services/model";
import {
  clientData,
  carData,
  register,
  link,
  crearOrden,
  draft,
  emitirCotizacion,
  registrarAprobacion,
  task,
} from "../services/sales";
import { today, uid } from "../utils/core";
export function emptyDB(): DB {
  return {
    schema: 1,
    revision: uid(),
    allowExceptions: false,
    audit: [],
    identity: {
      name: "Importaciones Bubelo S.A.C.",
      logo: "",
      colors: { ink: "#171718", paper: "#FAF7F2", accent: "#E4C397" },
    },
    services: [
      {
        id: "mant",
        name: "Mantenimiento preventivo",
        detail:
          "Revisamos fluidos, filtros y desgaste según el kilometraje y las indicaciones del fabricante.",
        tasks: [
          "Revisar niveles y filtros",
          "Comprobar el funcionamiento en marcha",
        ],
      },
      {
        id: "diag",
        name: "Diagnóstico y reparación",
        detail:
          "Investigamos ruidos, alertas o cambios en la marcha. Te explicamos los hallazgos antes de cotizar la reparación.",
        tasks: [
          "Verificar la causa del síntoma",
          "Comprobar el resultado de la intervención",
        ],
      },
      {
        id: "guia",
        name: "Necesito orientación",
        detail:
          "Cuéntanos qué notas en tu vehículo para definir con un asesor qué revisar.",
        tasks: ["Verificar el motivo de consulta"],
      },
    ],
    template:
      "Hola, {nombre}. Te escribimos de {empresa} para coordinar el próximo mantenimiento de tu {vehiculo}.",
    clients: [],
    cars: [],
    cases: [],
    reminders: [],
    clicks: [],
  };
}
const examples: [string, string, string, Stage][] = [
  ["María Paz", "Audi", "Q5", "Cotización inicial aceptada"],
  ["Daniel Vega", "BMW", "X3", "Recojo coordinado"],
  ["Isabel Sol", "Mercedes-Benz", "GLC", "Recibida"],
  ["Mateo Díaz", "Volvo", "XC60", "Evaluación en ruta y taller"],
  ["Ana Bravo", "Lexus", "NX", "Confirmación final"],
  ["Pedro Rey", "BMW", "320i", "En trabajo"],
  ["Sofía Luna", "Audi", "A4", "Control de calidad"],
  ["Rosa Mar", "Porsche", "Cayenne", "Entregada"],
  ["Emilio León", "Volvo", "S60", "Lista para entregar"],
  ["Clara Peña", "BMW", "X5", "En espera"],
];
export function sampleCase(tx: Tx, i: number) {
  const [name, brand, model] = examples[i % examples.length];
  const c = register(tx, {
    key: uid(),
    client: {
      ...clientData(),
      name,
      phone: "000" + String(i + 1).padStart(6, "0"),
      source: ["Instagram", "Recomendación", "Sin dato"][i % 3],
    },
    car: {
      ...carData(),
      brand,
      model,
      plate: "DEM" + String(i + 1).padStart(3, "0"),
    },
    service: tx.db.services[i % 2],
    reason: i % 2 ? "Vibración al frenar" : "Cambio de aceite y filtros",
    description: "",
    owner: "Lucía",
    pickup: true,
    next: today(),
    step: "Confirmar contacto",
  });
  link(tx, c.id, c.client, c.car, "", "");
  return c;
}
export function seed() {
  const db = emptyDB(),
    tx: Tx = { db, role: "Administración" };
  examples.forEach(([, , , stage], i) => {
    const c = sampleCase(tx, i),
      start = today(-10),
      at = start + "T09:00";
    c.contacted = at;
    c.created = start;
    const q = emitirCotizacion(tx, c.id, draft(c));
    registrarAprobacion(
      tx,
      q.token,
      "Aprobada",
      [],
      "Aceptación de prueba",
      "WhatsApp",
    );
    const o = crearOrden(tx, c.id);
    q.date = start;
    q.decision!.at = at;
    o.stage = stage;
    c.history.forEach((a) => (a.at = at));
    if (i < 1) return;
    o.appointment = {
      date: at,
      place: "Domicilio de prueba " + (i + 1),
      status: "Confirmada",
    };
    if (i < 2) return;
    o.receipt = {
      by: "Lucía",
      date: at,
      condition: "Sin daños visibles",
      keys: "1 llave",
      objects: "Sin pertenencias",
      km: 42000,
      zones: [],
      photos: [],
      reference: "Mensaje de prueba",
      pickupAt: at,
      pickupBy: "Sandro",
    };
    o.exam.km = 42000;
    o.exam.date = start;
    if (i < 4) return;
    o.exam.closed = true;
    o.exam.phase = "Taller";
    o.exam.road = "Marcha estable";
    o.exam.source = "Registro de prueba";
    o.exam.last = today(-180);
    o.exam.checks.forEach((t) => (t.result = "Sin observaciones"));
    if (i === 4) {
      const d = draft(c);
      d.items.push({
        kind: "Repuesto",
        name: "Filtro de aire",
        qty: 1,
        price: 5000,
      });
      emitirCotizacion(tx, c.id, d, true);
      return;
    }
    o.final = 1;
    o.approvedAt = today(-9);
    o.tasks.push({ ...task(c.service.name), item: true });
    if (stage === "En espera")
      o.delay = {
        by: "Sandro",
        previous: "En trabajo",
        reason: "Repuesto pendiente",
        review: today(-1),
        eta: today(2),
      };
    if (i < 6 || i > 8) return;
    o.tasks.forEach((t) => {
      t.done = today(-7);
      t.result = "Conforme";
    });
    if (i === 6) return;
    o.quality = { date: today(-6), by: "Sandro", notes: "Revisión conforme" };
    if (stage === "Entregada") {
      o.delivery = {
        date: today(-5),
        by: "Lucía",
        feedback: "Conforme",
        authorization: {
          amount: 40000,
          at: today(-5) + "T10:00",
          by: "Andrea",
          due: today(-1),
          reason: "Compromiso de prueba anterior al cambio de política",
        },
      };
      o.movements = [
        {
          id: uid(),
          amount: 55000,
          date: today(-5),
          by: "Diego",
          method: "Transferencia",
          ref: "Prueba",
        },
        {
          id: uid(),
          amount: 60000,
          cost: true,
          date: today(-7),
          by: "Diego",
          method: "Mano de obra",
          ref: "Prueba",
        },
      ];
      o.costsComplete = true;
      c.history.unshift({
        at: today(-5) + "T10:00",
        by: "Andrea",
        text:
          "Excepción histórica autorizada por S/ 400 · compromiso " + today(-1),
      });
    }
  });
  sampleCase(tx, 11);
  sampleCase(tx, 10);
  emitirCotizacion(tx, db.cases[0].id, draft(db.cases[0]));
  register(
    { ...tx, role: "Visitante" },
    {
      key: uid(),
      client: { ...clientData(), name: "Julia Robles", phone: "000000012" },
      car: { ...carData(), brand: "BMW", model: "X1" },
      service: db.services[2],
      reason: "Ruido al arrancar",
      description: "",
      owner: "Lucía",
      pickup: false,
      next: today(-1),
      step: "Confirmar contacto",
    },
  );
  db.reminders = db.cars
    .slice(0, 3)
    .map((v, i) => ({
      id: uid(),
      car: v.id,
      service: db.services[0].name,
      last: today(-178),
      km: 35000,
      date: [today(-1), today(7), ""][i],
      target: 45000,
      created: today(-10),
    }));
  return db;
}
