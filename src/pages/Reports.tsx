import { useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CircleAlert,
  FileText,
  ClipboardCheck,
  Timer,
  Bell,
} from "lucide-react";
import {
  canPay,
  canSell,
  jobs,
  methods,
  report,
  conversion,
  registrarPago,
  job,
  log,
  reminderState,
  type Job,
} from "../services";
import { useApp, order, panel, quote } from "../context/app";
import {
  today,
  fmt,
  money,
  cents,
  uid,
  balance,
  paid,
  final,
  latest,
  finished,
} from "../utils/core";
import { Title, Row, Form, Field, Empty, Check } from "../components/UI";
import { OrderRows } from "./Orders";
export function Dashboard() {
  const { role, db, by } = useApp(),
    list = jobs(db, role),
    active = list.filter((c) => !finished(c.order)),
    ready = active.filter((c) => c.order.stage === "Lista para entregar"),
    pending = db.cases.filter(
      (c) => !c.closed && latest(c) && !latest(c)!.decision,
    );
  const info = canPay(role) ? report({ db, role }, today(-29), today()) : null,
    held = active.filter((c) => c.order.delay);
  const states = [...new Set(active.map((c) => c.order.stage))];
  const reminders = db.reminders.filter(
    (r) => reminderState(db, r) === "Vencida",
  );
  return (
    <>
      <Title
        actions={
          <span className="date">
            <CalendarDays />
            Últimos 30 días
          </span>
        }
      >
        Resumen
      </Title>
      <div className="stats">
        <a href={panel("ordenes?grupo=activas")}>
          Órdenes activas<strong>{active.length}</strong>
        </a>
        {canSell(role) && (
          <a href={panel("pendientes")}>
            Por aprobar<strong>{pending.length}</strong>
          </a>
        )}
        <a href={panel("ordenes?estado=Lista+para+entregar")}>
          Listas para entregar<strong>{ready.length}</strong>
        </a>
        {info && (
          <>
            <a href={panel("cobros")}>
              Cobrado<strong>{money(info.received).replace(".00", "")}</strong>
            </a>
            <a href={panel("ordenes?grupo=saldo")}>
              Por cobrar
              <strong>{money(info.pending).replace(".00", "")}</strong>
            </a>
          </>
        )}
      </div>
      {role !== "Caja" && (
        <div className="tools">
          {canSell(role) && (
            <a href={quote("nueva")}>
              <FileText />
              Plantilla de cotización
              <ArrowUpRight />
            </a>
          )}
          <a href={panel("checklist")}>
            <ClipboardCheck />
            Checklist de trabajo
            <ArrowUpRight />
          </a>
          {canSell(role) && (
            <a href={panel("recordatorios")}>
              <Bell />
              Recordatorios · {reminders.length}{" "}
              {reminders.length === 1 ? "vencido" : "vencidos"}
              <ArrowUpRight />
            </a>
          )}
        </div>
      )}
      <div className="split">
        <section>
          <h2>Estado de las órdenes</h2>
          {!active.length && <Empty />}
          {states.map((s) => {
            const count = active.filter((c) => c.order.stage === s).length;
            return (
              <a
                className="bar"
                key={s}
                href={panel("ordenes?estado=" + encodeURIComponent(s))}
              >
                {s}
                <div>
                  <i style={{ width: (100 * count) / active.length + "%" }} />
                </div>
                <code>{count}</code>
              </a>
            );
          })}
        </section>
        <section className="urgent">
          <h2>Atención prioritaria</h2>
          {info?.overdue.map((v) => (
            <a href={order(v.id, "cobros")} key={v.id} className="danger">
              <CircleAlert />
              <span>
                Compromiso vencido
                <small>
                  {v.id} · {money(v.amount)}
                </small>
              </span>
            </a>
          ))}
          {held.map((c) => (
            <a
              href={order(c.order.id, role === "Caja" ? "resumen" : "trabajo")}
              key={c.id}
            >
              <Timer />
              <span>
                {c.order.delay!.reason}
                <small>
                  {c.order.id} · {fmt(c.order.delay!.review)}
                </small>
              </span>
            </a>
          ))}
          {canSell(role) &&
            pending.map((c) => (
              <a key={c.id} href={quote(c.id)}>
                <FileText />
                <span>
                  Aprobación pendiente
                  <small>
                    {c.id} · {c.client.name}
                  </small>
                </span>
              </a>
            ))}
          {!held.length &&
            !info?.overdue.length &&
            (!canSell(role) || !pending.length) && (
              <Empty>Sin alertas para {by}.</Empty>
            )}
        </section>
      </div>
      <div className="line">
        <h2>Órdenes recientes</h2>
        <a className="link" href={panel("ordenes")}>
          Ver todas <ArrowUpRight />
        </a>
      </div>
      <OrderRows list={list.slice(0, 5)} />
    </>
  );
}
export function Payments({ c }: { c: Job }) {
  const { role, by, save } = useApp(),
    [key, renew] = useState(uid),
    o = c.order,
    due = balance(c),
    auth = o.delivery?.authorization;
  return (
    <>
      <div className="facts">
        <div>
          Total aprobado
          <b>{o.final ? money(final(o, c)!.total) : "Sin total final"}</b>
        </div>
        <div>
          Cobrado<b>{money(paid(o))}</b>
        </div>
        <div>
          Saldo<b>{o.final ? money(due) : "—"}</b>
        </div>
      </div>
      {auth && (
        <p className="note">
          {!due
            ? "Compromiso pagado"
            : auth.due < today()
              ? "Compromiso vencido"
              : "Compromiso vigente"}{" "}
          · {fmt(auth.due)} · Autorizó {auth.by} por {money(auth.amount)} ·{" "}
          {auth.reason}
        </p>
      )}
      {[false, true].map((cost) =>
        !cost && (!due || o.reviewNeeded) ? (
          <p key="payment">
            {!o.final || o.reviewNeeded
              ? "Se requiere una cotización final aprobada para cobrar."
              : "Pago completo."}
          </p>
        ) : (
          <section key={String(cost)} className="block">
            <h2>{cost ? "Costos directos" : "Registrar cobro"}</h2>
            <p>
              {cost
                ? "Registra importes comparables sin impuesto y el traslado una sola vez."
                : "Solo registra un pago recibido fuera de la web."}
            </p>
            <Form
              key={key}
              submit={cost ? "Guardar costo" : "Registrar cobro"}
              onSave={(f) =>
                save(
                  (tx) =>
                    registrarPago(tx, c.id, {
                      id: key,
                      amount: cents(f.amount),
                      method: f.method,
                      date: f.date,
                      ref: f.ref,
                      by: f.by,
                      cost,
                    }),
                  () => renew(uid()),
                )
              }
            >
              <Field
                label="Importe (S/)"
                name="amount"
                type="number"
                min=".01"
                max={!cost ? due / 100 : undefined}
                step=".01"
                defaultValue={!cost ? (due / 100).toFixed(2) : undefined}
                required
              />
              <Field
                label={cost ? "Tipo de costo" : "Medio de pago"}
                name="method"
                options={
                  cost
                    ? ["Mano de obra", "Repuestos", "Traslado", "Otro"]
                    : methods
                }
              />
              <Field
                name="date"
                type="date"
                label="Fecha"
                defaultValue={today()}
                max={today()}
                required
              />
              <Field name="by" label="Responsable" defaultValue={by} required />
              <Field name="ref" label="Referencia opcional" />
            </Form>
          </section>
        ),
      )}
      <Check
        name="complete"
        checked={o.costsComplete}
        onChange={(e) => {
          const v = e.target.checked;
          void save((tx) => {
            const a = job(tx, c.id, "cash");
            a.order.costsComplete = v;
            log(a, tx.role, v ? "Costos completos" : "Costos por completar");
          });
        }}
      >
        Todos los costos están registrados
      </Check>
      <h2>Movimientos</h2>
      {o.movements.length === 0 && <Empty />}
      {o.movements.map((m) => (
        <div key={m.id} className="block">
          <div className="line">
            <span>
              {m.cost ? "Costo" : m.corrects ? "Corrección" : "Cobro"} ·{" "}
              {m.method} · {fmt(m.date)}
            </span>
            <b>{money(m.amount)}</b>
          </div>
          <small>
            {m.by} · {m.ref}
          </small>
          {role === "Administración" &&
            !m.cost &&
            !m.corrects &&
            !o.movements.some((a) => a.corrects === m.id) && (
              <details>
                <summary>Corregir digitación</summary>
                <Form
                  submit="Anular registro"
                  onSave={(f) =>
                    save((tx) =>
                      registrarPago(tx, c.id, {
                        id: uid(),
                        by,
                        ref: f.ref,
                        method: m.method,
                        date: m.date,
                        amount: m.amount,
                        corrects: m.id,
                      }),
                    )
                  }
                >
                  <Field name="ref" label="Motivo de la corrección" required />
                </Form>
              </details>
            )}
        </div>
      ))}
    </>
  );
}
export function Reports() {
  const { db, role, path } = useApp(),
    [start, from] = useState(today(-29)),
    [end, to] = useState(today()),
    [service, choose] = useState("");
  const full = path[1] === "reportes";
  const data =
    start && end && start <= end
      ? report({ db, role }, start, end, service)
      : null;
  return (
    <>
      <Title>{full ? "Reportes" : "Cobros y costos"}</Title>
      <div className="filters">
        <Field
          label="Desde"
          type="date"
          value={start}
          onChange={(e) => from(e.target.value)}
        />
        <Field
          label="Hasta"
          type="date"
          value={end}
          onChange={(e) => to(e.target.value)}
        />
        <label>
          Servicio
          <select value={service} onChange={(e) => choose(e.target.value)}>
            <option value="">Todos</option>
            {db.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!data ? (
        <Empty>Revisa las fechas del período.</Empty>
      ) : (
        <>
          <div className="stats">
            {[
              ["Aprobado", data.total, "approved"],
              ["Cobrado", data.received, "payments"],
              ["Saldo al corte", data.pending, "balances"],
            ].map(([name, value, id]) => (
              <button
                key={id}
                onClick={() =>
                  document.getElementById(String(id))?.scrollIntoView()
                }
              >
                {name}
                <strong>{money(+value)}</strong>
              </button>
            ))}
          </div>
          <h2 id="balances">Saldos por cliente</h2>
          <p>Abre una orden para registrar el cobro.</p>
          {!data.balances.length && <Empty />}
          {data.balances.map((b) => (
            <Row key={b.id} href={order(b.id, "cobros")}>
              <code>{b.id}</code>
              <b>{b.client}</b>
              <span className="danger">
                {b.overdue ? "Compromiso vencido" : ""}
              </span>
              <strong>{money(b.amount)}</strong>
            </Row>
          ))}
          <h2 id="payments">Movimientos del período</h2>
          {!data.movements.length && <Empty />}
          {data.movements.map((m) => (
            <Row key={m.id} href={order(m.order, "cobros")}>
              <code>{m.order}</code>
              <span>{fmt(m.date)}</span>
              <span>
                {m.cost ? "Costo" : "Cobro"} · {m.method}
              </span>
              <b>{money(m.amount)}</b>
            </Row>
          ))}
          <h2 id="approved">Cotizaciones finales aprobadas</h2>
          {!data.approved.length && <Empty />}
          {data.approved.map((c) => (
            <Row key={c.id} href={order(c.order.id, "cobros")}>
              <code>{c.order.id}</code>
              <b>{c.client.name}</b>
              <span>{money(final(c.order, c)!.total)}</span>
            </Row>
          ))}
          {full && (
            <>
              <div className="split">
                {[data.monthly, data.byService].map((list, i) => (
                  <section key={i}>
                    <h2>{i ? "Cobros por servicio" : "Evolución mensual"}</h2>
                    {list.map(([k, v]) => (
                      <div className="bar" key={k}>
                        {k}
                        <div>
                          <i
                            style={{
                              width:
                                (100 * v) /
                                  Math.max(1, ...list.map((a) => a[1])) +
                                "%",
                            }}
                          />
                        </div>
                        <b>{money(v)}</b>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
              <h2>Margen directo · {data.vehicles} vehículos entregados</h2>
              {data.margins.map((m) => (
                <Row key={m.id} href={order(m.id, "cobros")}>
                  <code>{m.id}</code>
                  <b>
                    {m.margin === null ? "Margen pendiente" : money(m.margin)}
                  </b>
                </Row>
              ))}
              <h2>Conversión por origen</h2>
              <p>
                {
                  db.clicks.filter(
                    (s) => s.slice(0, 10) >= start && s.slice(0, 10) <= end,
                  ).length
                }{" "}
                aperturas de WhatsApp ·{" "}
                {
                  db.cases.filter(
                    (c) =>
                      c.contacted &&
                      c.contacted.slice(0, 10) >= start &&
                      c.contacted.slice(0, 10) <= end,
                  ).length
                }{" "}
                contactos confirmados. Se consideran todos los servicios.
              </p>
              {conversion({ db, role }, start, end).map((v) => (
                <div className="record" key={v.source}>
                  <b>{v.source}</b>
                  <span>{v.leads} potenciales</span>
                  <span>{v.quoted} cotizados</span>
                  <strong>
                    {v.served} atendidos · {Math.round(v.rate * 100)}%
                  </strong>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </>
  );
}
