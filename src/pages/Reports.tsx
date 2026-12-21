import { Annual } from "../components/Annual";
import { cmd } from "../services/commands";
import { useState } from "react";
import { methods, jobs, report, conversion, type Job } from "../services";
import { useApp, order, panel } from "../context/app";
import {
  today,
  match,
  carName,
  fmt,
  money,
  cents,
  uid,
  balance,
  paid,
  final,
} from "../utils/core";
import {
  Title,
  useSearch,
  Row,
  Form,
  Field,
  Empty,
  Check,
} from "../components/UI";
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
                  () =>
                    cmd("registrarPago", c.id, {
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
          void save(() => cmd("costs", c.id, v));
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
                    save(() =>
                      cmd("registrarPago", c.id, {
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
function PaymentPicker() {
  const { db, role } = useApp();
  const { val, search } = useSearch();
  const list = jobs(db, role).filter(
    (c) =>
      balance(c) > 0 && match(val("q"), c.client.name, c.order.id, carName(c)),
  );
  return (
    <>
      <Title back={panel()}>Registrar un cobro</Title>
      <p>
        Elige la orden del cliente. Solo aparecen los vehículos con saldo
        pendiente.
      </p>
      <div className="filters">{search}</div>
      {!list.length && (
        <Empty>
          {val("q")
            ? "No encontramos saldos pendientes para esta búsqueda."
            : "Todos los pagos están al día."}
        </Empty>
      )}
      {list.map((c) => (
        <Row key={c.id} href={order(c.order.id, "cobros")}>
          <b>{c.client.name}</b>
          <span>{carName(c)}</span>
          <code>{c.order.id}</code>
          <strong>{money(balance(c))}</strong>
        </Row>
      ))}
      <a className="link edit-template" href={panel("cobros")}>
        Ver todos los cobros y costos
      </a>
    </>
  );
}
export function Reports({
  embedded,
}: {
  embedded?: {
    start: string;
    end: string;
    change: (a: string, b: string) => void;
  };
} = {}) {
  const { db, role, path } = useApp(),
    [ownStart, from] = useState(
      path[1] === "reportes" ? today().slice(0, 4) + "-01-01" : today(-29),
    ),
    [ownEnd, to] = useState(today()),
    [service, choose] = useState("");
  if (path[1] === "cobros" && path[2] === "registrar") return <PaymentPicker />;
  const full = !!embedded || path[1] === "reportes";
  const start = embedded?.start || ownStart,
    end = embedded?.end || ownEnd;
  const data =
    start && end && start <= end
      ? report({ db, role }, start, end, service)
      : null;
  return (
    <>
      {!embedded && (
        <Title
          actions={
            !full && (
              <a className="btn" href={panel("cobros/registrar")}>
                Registrar un cobro
              </a>
            )
          }
        >
          {full ? "Reportes" : "Cobros y costos"}
        </Title>
      )}{" "}
      {full && (
        <Annual
          start={start}
          end={end}
          service={service}
          range={(a, b) => {
            if (embedded) return embedded.change(a, b);
            from(a);
            to(b);
          }}
        />
      )}
      <div className="filters">
        {!embedded && (
          <>
            {" "}
            <Field
              label="Desde"
              type="date"
              value={start}
              onChange={(e) => from(e.target.value)}
            />
            <Field
              max={today()}
              label="Hasta"
              type="date"
              value={end}
              onChange={(e) => to(e.target.value)}
            />
          </>
        )}{" "}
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
          <div className="stats finance">
            {[
              [
                "Trabajos aprobados",
                data.total,
                "approved",
                "Importe final autorizado por los clientes en estas fechas, aunque todavía no hayan pagado.",
              ],
              [
                "Pagos recibidos",
                data.received,
                "payments",
                "Dinero que entró en estas fechas, incluidos los pagos de órdenes anteriores y sus correcciones.",
              ],
              [
                "Deuda pendiente",
                data.pending,
                "balances",
                "Lo que aún debían los clientes el " +
                  fmt(end).trim() +
                  ", incluso por trabajos anteriores.",
              ],
            ].map(([name, value, id, explanation]) => (
              <button
                key={id}
                onClick={() =>
                  document.getElementById(String(id))?.scrollIntoView()
                }
              >
                {name}
                <strong>{money(+value)}</strong>
                <small>{explanation}</small>
              </button>
            ))}
          </div>
          <p>
            La deuda incluye saldos anteriores. No siempre equivale a lo
            aprobado menos lo recibido en estas fechas.
          </p>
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
              <h2>Cobros por servicio</h2>
              {data.byService.map(([k, v]) => (
                <div className="bar" key={k}>
                  {k}
                  <div>
                    <i
                      style={{
                        width:
                          (100 * v) /
                            Math.max(1, ...data.byService.map((t) => t[1])) +
                          "%",
                      }}
                    />
                  </div>
                  <b>{money(v)}</b>
                </div>
              ))}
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
