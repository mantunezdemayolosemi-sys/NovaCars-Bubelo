import { useChoice } from "./Compare";

import { ChevronRight, Phone, Mail, ArrowRight } from "lucide-react";
import { useApp, go, panel, quote, order } from "../context/app";
import { CarForm, Prospects } from "../pages/Sales";
import { Check, Empty, Field, Form, Row } from "../components/UI";
import {
  type Client,
  canPay,
  isJob,
  cmd,
  clientData,
  sources,
} from "../services";
import { Back, Vehicle, New, Look, Tabs, initials, day } from "./UI";
import { group, find } from "./flow";
import { ServiceRow } from "./Services";
import { balance, fmt, money, status, latest } from "../utils/core";
export function Clients() {
  const { role, db, path, save } = useApp(),
    [q, Q] = useChoice("q", ""),
    [f, F] = useChoice("f", 0),
    [n, N] = useChoice("n", 20);
  const sell = canPay(role);
  const clients = new Map(
    db.clients.map((p) => [
      p.id,
      { p, cars: [] as typeof db.cars, list: [] as typeof db.cases },
    ]),
  );
  for (const v of db.cars) clients.get(v.owner)?.cars.push(v);
  for (const c of db.cases) clients.get(c.client.id)?.list.push(c);
  const filters = [
    "Todos",
    "Activos",
    ...(sell ? ["Con saldo"] : []),
    "Prospectos",
  ];
  const rows = Array.from(clients.values()).filter(
    ({ p, cars, list }) =>
      (find(q, p.name, p.phone, p.email) ||
        cars.some((v) => find(q, v.brand + " " + v.model, v.plate))) &&
      (f === 0 ||
        (f === 1 && list.some((c) => group(c) < 5)) ||
        (filters[f] === "Con saldo" &&
          list.some((c) => isJob(c) && balance(c) > 0))),
  );
  const selected = clients.get(path[2]);
  if (selected) return <ClientFile client={selected.p} />;
  return (
    <>
      <div className="line pageTitle">
        <h1>Clientes</h1>
        <New />
      </div>
      <Look
        q={q}
        set={Q}
        placeholder="Buscar cliente, teléfono, placa o vehículo"
      />
      <Tabs names={filters} index={f} change={F} />
      {filters[f] === "Prospectos" ? (
        <div className="legacy">
          <Prospects query={q} />
          {!db.cases.some((c) => !c.closed && !c.client.id) && (
            <Empty>Sin prospectos nuevos.</Empty>
          )}
        </div>
      ) : (
        <>
          <div className="drow tablehead">
            <span>Cliente</span>
            <span>Teléfono</span>
            <span>Vehículos</span>
            <span>Última atención</span>
          </div>
          {rows.slice(0, n).map(({ p, cars, list }) => (
            <a className="drow" key={p.id} href={panel("clientes/" + p.id)}>
              <span className="contact">
                <span className="avatar">{initials(p.name)}</span>
                <b>{p.name}</b>
              </span>
              <span>{p.phone}</span>
              <span>
                {cars.map((v) => (
                  <span key={v.id} className="carname">
                    {v.brand} {v.model}
                    <span className="plate">{v.plate}</span>
                  </span>
                ))}
              </span>
              <span>{day(list[0]?.created)}</span>
              <ChevronRight />
            </a>
          ))}
          {!rows.length && (
            <p className="empty">
              Sin coincidencias. Prueba otra placa o revisa Prospectos.
            </p>
          )}
          {rows.length > n && (
            <button className="more" onClick={() => N(n + 20)}>
              Ver más
            </button>
          )}
        </>
      )}
      <div className="legacy">
        <details className="block">
          <summary>Nuevo cliente</summary>
          <Form
            submit="Crear cliente"
            onSave={(f) =>
              save(
                () => cmd("addClient", { ...clientData(), ...f }),
                (p) => go(panel("clientes/" + p.id)),
              )
            }
          >
            <Field label="Nombre" name="name" required />
            <Field label="WhatsApp" name="phone" required />
            <Field label="Correo" name="email" type="email" />
            <Field label="Origen" name="source" options={sources} />
          </Form>
        </details>
      </div>
      <details className="aux">
        <summary>Otras consultas</summary>
        <a href={panel("vehiculos")}>
          Buscar vehículos <ArrowRight />
        </a>
        <a href={panel("recordatorios")}>
          Revisar avisos de mantenimiento <ArrowRight />
        </a>
      </details>
    </>
  );
}
function ClientFile({ client: p }: { client: Client }) {
  const { role, save, db, params } = useApp(),
    [f, F] = useChoice("f", params.has("cotizaciones") ? 2 : 0);
  const vehicles = db.cars.filter((v) => v.owner === p.id),
    cases = db.cases.filter((c) => c.client.id === p.id);
  const balances = cases.filter(isJob).filter((c) => balance(c) > 0);
  const versions = cases
    .flatMap((c) => c.quotes.map((q) => ({ q, c })))
    .sort(
      (a, b) => b.q.date.localeCompare(a.q.date) || b.q.number - a.q.number,
    );
  return (
    <>
      <Back to={panel("clientes")} text="Clientes" />
      <div className="line pageTitle">
        <h1>{p.name}</h1>
        <New client={p.id} />
      </div>
      <div className="contactinfo">
        <span>
          <Phone />
          {p.phone}
        </span>
        {p.email && (
          <span>
            <Mail />
            {p.email}
          </span>
        )}
        <span>{p.source}</span>
      </div>
      <Tabs
        names={[
          "Vehículos",
          "Servicios",
          "Cotizaciones",
          ...(canPay(role) ? ["Saldos"] : []),
        ]}
        index={f}
        change={F}
      />
      {!f && (
        <>
          {vehicles.map((v) => {
            const r = db.reminders
              .filter((a) => a.car === v.id && !a.sent)
              .sort((a, b) => a.date.localeCompare(b.date))[0];
            return (
              <section className="vehicleDetail" key={v.id}>
                <div>
                  <Vehicle v={v} />
                  <small>
                    {v.year} · {v.km} km
                  </small>
                </div>
                <div>
                  <h3>Próximo mantenimiento</h3>
                  <p>
                    {r
                      ? [r.date && fmt(r.date), r.target && r.target + " km"]
                          .filter(Boolean)
                          .join(" · ")
                      : "Sin programar"}
                  </p>
                  <a className="back" href={panel("recordatorios?car=" + v.id)}>
                    Configurar aviso
                  </a>
                </div>
                <a className="back" href={panel("vehiculos/" + v.id)}>
                  Ver vehículo
                  <ChevronRight />
                </a>
              </section>
            );
          })}
          <div className="legacy">
            <Check
              name="contact"
              checked={p.contact}
              onChange={(e) => {
                const active = e.target.checked;
                void save(() => cmd("consent", p.id, active));
              }}
            >
              Permitir avisos de mantenimiento
            </Check>
            <CarForm owner={p.id} />
          </div>
          <h2>Últimos servicios</h2>
        </>
      )}
      {f < 2 &&
        cases
          .slice(0, f ? undefined : 3)
          .map((c) => <ServiceRow key={c.id} c={c} />)}
      {f === 2 && (
        <div className="legacy">
          <h2>Cotizaciones ({versions.length})</h2>
          {cases
            .filter((c) => c.draft)
            .map((c) => (
              <Row key={c.id} href={quote(c.id, "editar")}>
                <b>Borrador · {c.car.plate}</b>
                <span>Seguir editando</span>
              </Row>
            ))}
          {versions.map(({ c, q }) => (
            <Row key={q.token} href={quote(c.id, String(q.number))}>
              <div>
                <b>{fmt(q.date)}</b>
                <small>
                  {c.id} · V{q.number}
                </small>
              </div>
              <div>
                {c.car.brand} {c.car.model} · {c.car.plate}
                <small>{c.service.name}</small>
              </div>
              <div>
                {q.number !== latest(c)?.number ? "Sustituida · " : ""}
                {status(q)}
                <small>Hasta {fmt(q.expires)}</small>
              </div>
              <strong>{money(q.total)}</strong>
            </Row>
          ))}
          {!versions.length && <Empty>Sin cotizaciones emitidas.</Empty>}
        </div>
      )}
      {f === 3 && (
        <div className="legacy">
          {!balances.length && <Empty>Sin saldos pendientes.</Empty>}
          {balances.map((c) => (
            <Row key={c.id} href={order(c.order.id, "cobros")}>
              <b>{c.order.id}</b>
              <span>{c.car.plate}</span>
              <strong>{money(balance(c))}</strong>
            </Row>
          ))}
        </div>
      )}
    </>
  );
}
