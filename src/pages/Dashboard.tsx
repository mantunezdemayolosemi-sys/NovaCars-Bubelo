import { useState } from "react";
import {
  ArrowRight,
  Search,
  FileText,
  ClipboardCheck,
  Plus,
  Wallet,
  ClipboardList,
  Car,
  ChevronRight,
  CircleAlert,
  Timer,
  MessagesSquare,
  Bell,
  ChartNoAxesCombined,
  X,
  type LucideIcon,
} from "lucide-react";
import { useApp, order, panel, lead, quote } from "../context/app";
import {
  canPay,
  canSell,
  jobs,
  report,
  reminderState,
  pending,
} from "../services";
import {
  today,
  fmt,
  money,
  finished,
  match,
  carName,
  leadState,
  latest,
} from "../utils/core";
import { Empty } from "../components/UI";

type Entry = {
  title: string;
  detail: string;
  to: string;
  icon: LucideIcon;
  warning?: boolean;
};
function Entries({ items }: { items: Entry[] }) {
  return (
    <div className="entries">
      {items.map(({ title, detail, to, icon: Icon, warning }) => (
        <a href={to} key={to} className={warning ? "late" : undefined}>
          <Icon />
          <span>
            <strong>{title}</strong>
            <small>{detail}</small>
          </span>
          <ChevronRight />
        </a>
      ))}
    </div>
  );
}

function Lookup({ query }: { query: string }) {
  const { db, role } = useApp();
  const sell = canSell(role);
  const results: Entry[] = [];
  const cases = sell ? db.cases : jobs(db, role);
  for (const c of cases) {
    if (
      !match(
        query,
        c.client.name,
        carName(c),
        c.order?.id || "",
        sell ? c.id : "",
      )
    )
      continue;
    results.push({
      title: (c.order?.id || c.id) + " · " + (c.client.name || "Sin nombre"),
      detail: carName(c) + " · " + (c.order?.stage || leadState(c)),
      to: c.order
        ? order(c.order.id, role === "Caja" ? "cobros" : "")
        : lead(c.id),
      icon: c.order ? ClipboardList : MessagesSquare,
    });
  }
  if (sell) {
    for (const c of db.clients)
      if (match(query, c.name))
        results.push({
          title: c.name,
          detail: "Ficha del cliente",
          to: panel("clientes/" + c.id),
          icon: MessagesSquare,
        });
    for (const v of db.cars)
      if (match(query, v.plate, v.brand, v.model))
        results.push({
          title: [v.brand, v.model, v.plate].join(" "),
          detail: "Ficha del vehículo",
          to: panel("vehiculos/" + v.id),
          icon: Car,
        });
  }
  return (
    <section className="lookup">
      <h2 aria-live="polite">
        {results.length === 1 ? "1 resultado" : results.length + " resultados"}
      </h2>
      {!results.length && (
        <Empty>Revisa la placa o escribe solo una parte del nombre.</Empty>
      )}
      <Entries items={results} />
    </section>
  );
}

export function Dashboard() {
  const { db, role } = useApp();
  const [text, search] = useState("");
  const [all, showAll] = useState(false);
  const sell = canSell(role);
  const list = jobs(db, role);
  const active = list.filter((c) => !finished(c.order));
  const ready = active.filter((c) => c.order.stage === "Lista para entregar");
  const info = canPay(role) ? report({ db, role }, today(-29), today()) : null;
  const awaiting = sell
    ? db.cases.filter((c) => !c.closed && latest(c) && !latest(c)?.decision)
    : [];
  const urgent: Entry[] = [];
  const tasks: Entry[] = [];
  if (sell)
    tasks.push(
      {
        title: "Registrar una solicitud",
        detail: "Anota los datos del cliente y su vehículo.",
        icon: Plus,
        to: panel("solicitudes/nueva?tipo=solicitud"),
      },
      {
        title: "Preparar una cotización",
        detail: "Abre la plantilla para calcular el presupuesto.",
        icon: FileText,
        to: quote("nueva"),
      },
    );
  if (role === "Técnico")
    tasks.push({
      title: "Evaluar un vehículo",
      detail: "Registra las pruebas en ruta y en el taller.",
      icon: Car,
      to: panel("checklist?tipo=evaluacion"),
    });
  if (role !== "Caja")
    tasks.push({
      title: "Abrir el checklist",
      detail: "Revisa las tareas y el control de calidad.",
      icon: ClipboardCheck,
      to: panel("checklist"),
    });
  if (info) {
    tasks.push({
      title: "Registrar un cobro",
      detail: "Elige la orden y anota el pago recibido.",
      icon: Wallet,
      to: panel("cobros/registrar"),
    });
    for (const v of info.overdue)
      urgent.push({
        title: "Pago vencido · " + money(v.amount),
        detail: v.client + " · " + v.id,
        to: order(v.id, "cobros"),
        icon: CircleAlert,
        warning: true,
      });
  }
  if (!sell)
    tasks.push({
      title: "Consultar órdenes",
      detail: "Busca el vehículo y revisa su estado.",
      icon: ClipboardList,
      to: panel("ordenes"),
    });
  if (role !== "Caja")
    for (const c of active)
      if (c.order.delay)
        urgent.push({
          title: c.order.delay.reason,
          detail: c.car.plate + " · Revisar el " + fmt(c.order.delay.review),
          to: order(c.order.id, "trabajo"),
          icon: Timer,
        });
  if (sell) {
    const open = db.cases.filter((c) => pending(c) && pending(c) !== "Retraso");
    const unhandled = open.filter((c) => pending(c) === "Sin atender").length;
    if (unhandled)
      urgent.push({
        title:
          unhandled === 1
            ? "1 solicitud sin atender"
            : unhandled + " solicitudes sin atender",
        detail: "Contacta al cliente y confirma sus datos.",
        icon: MessagesSquare,
        to: panel("pendientes?estado=Sin+atender"),
      });
    if (open.length > unhandled)
      urgent.push({
        title: "Revisar pendientes",
        detail: "Consulta las respuestas y cotizaciones pendientes.",
        icon: FileText,
        to: panel("pendientes"),
      });
    const due = db.reminders.filter(
      (r) => reminderState(db, r) === "Vencida",
    ).length;
    if (due)
      urgent.push({
        title:
          due === 1
            ? "1 recordatorio vencido"
            : due + " recordatorios vencidos",
        detail: "Revisa a quién avisar del mantenimiento.",
        icon: Bell,
        to: panel("recordatorios"),
      });
    if (ready.length)
      urgent.push({
        title:
          ready.length === 1
            ? "1 vehículo listo para entregar"
            : ready.length + " vehículos listos para entregar",
        detail: "Coordina la entrega con el cliente.",
        icon: Car,
        to: panel("ordenes?estado=Lista+para+entregar"),
      });
  } else if (info) {
    for (const v of info.balances.filter((v) => !v.overdue))
      urgent.push({
        title: v.client,
        detail: v.id + " · Saldo " + money(v.amount),
        to: order(v.id, "cobros"),
        icon: Wallet,
      });
  } else {
    for (const c of active.filter((c) => !c.order.delay))
      urgent.push({
        title: carName(c),
        detail: c.order.id + " · " + c.order.stage,
        to: order(c.order.id),
        icon: Car,
      });
  }
  const query = text.trim();
  return (
    <div className="start">
      <div className="start-head">
        <h1>Inicio del taller</h1>
        <div className="finder">
          <Search />
          <input
            type="search"
            aria-label="Buscar por placa, cliente u orden"
            placeholder="Buscar por placa, cliente u orden"
            value={text}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") search("");
            }}
          />
          {text && (
            <button
              aria-label="Limpiar búsqueda"
              onClick={(e) => {
                e.currentTarget.parentElement?.querySelector("input")?.focus();
                search("");
              }}
            >
              <X />
            </button>
          )}
        </div>
      </div>
      {query ? (
        <Lookup query={query} />
      ) : (
        <>
          <div className="priorities">
            <section className="tasks">
              <h2>¿Qué necesitas hacer?</h2>
              <Entries items={tasks} />
            </section>
            <section className="today">
              <h2>Por atender</h2>
              {urgent.length ? (
                <Entries items={all ? urgent : urgent.slice(0, 4)} />
              ) : (
                <Empty>Estás al día. No hay pendientes.</Empty>
              )}
              {urgent.length > 4 && (
                <button
                  className="link"
                  aria-expanded={all}
                  onClick={() => showAll(!all)}
                >
                  {all ? "Mostrar menos" : "Ver todos (" + urgent.length + ")"}
                  <ArrowRight />
                </button>
              )}
            </section>
          </div>
          <details className="overview">
            <summary>
              <ChartNoAxesCombined />
              Resumen del taller
              <span>
                {info
                  ? "Por cobrar · " + money(info.pending)
                  : active.length + " órdenes activas"}
              </span>
            </summary>
            <div className="stats">
              <a href={panel("ordenes?grupo=activas")}>
                Órdenes activas<strong>{active.length}</strong>
              </a>
              <a href={panel("ordenes?estado=Lista+para+entregar")}>
                Listas para entregar<strong>{ready.length}</strong>
              </a>
              {info && (
                <>
                  <a href={panel("cobros")}>
                    Cobrado en 30 días<strong>{money(info.received)}</strong>
                  </a>
                  <a href={panel("ordenes?grupo=saldo")}>
                    Por cobrar<strong>{money(info.pending)}</strong>
                  </a>
                </>
              )}
            </div>
            {role === "Administración" && (
              <a className="link" href={panel("reportes")}>
                Ver reportes
                <ArrowRight />
              </a>
            )}
            {awaiting.length > 0 && (
              <>
                <h3>Cotizaciones por aprobar ({awaiting.length})</h3>
                <Entries
                  items={awaiting.map((c) => ({
                    title: c.client.name,
                    detail: c.id + " · " + carName(c),
                    to: quote(c.id),
                    icon: FileText,
                  }))}
                />
              </>
            )}
            <h3>Órdenes por estado</h3>
            {!active.length && <Empty>No hay órdenes activas.</Empty>}
            {[...new Set(active.map((c) => c.order.stage))].map((stage) => {
              const count = active.filter(
                (c) => c.order.stage === stage,
              ).length;
              return (
                <a
                  className="bar"
                  key={stage}
                  href={panel("ordenes?estado=" + encodeURIComponent(stage))}
                >
                  {stage}
                  <div>
                    <i style={{ width: (100 * count) / active.length + "%" }} />
                  </div>
                  <code>{count}</code>
                </a>
              );
            })}
            <h3>Órdenes recientes</h3>
            <Entries
              items={list.slice(0, 5).map((c) => ({
                title: c.order.id + " · " + carName(c),
                detail: c.client.name + " · " + c.order.stage,
                to: order(c.order.id),
                icon: Car,
              }))}
            />
            {!list.length && <Empty />}
            <a className="link" href={panel("ordenes")}>
              Ver todas las órdenes
              <ArrowRight />
            </a>
          </details>
        </>
      )}
    </div>
  );
}
