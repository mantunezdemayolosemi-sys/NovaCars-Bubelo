import { cmd } from "../services/commands";
import { useState } from "react";
import { Plus } from "lucide-react";
import { lead, panel, order, quote, useApp, go } from "../context/app";
import {
  Title,
  Row,
  Badge,
  Form,
  Field,
  Log,
  Check,
  Chat,
  Empty,
  useSearch,
  Filters,
  Missing,
} from "../components/UI";
import {
  carData,
  clientData,
  matches,
  pending,
  sources,
  type Case,
} from "../services";
import {
  today,
  carName,
  fmt,
  leadState,
  match,
  latest,
  money,
  status,
} from "../utils/core";
import { RequestForm } from "./Request";
import { Versions } from "./Quotes";
export function Leads() {
  const { db, path } = useApp(),
    { val, filter, search } = useSearch(),
    isPending = path[1] === "pendientes",
    delays = path[2] === "retrasos";
  if (path[2] === "nueva") return <RequestForm internal />;
  if (path[2] && !delays) {
    const c = db.cases.find((a) => a.id === path[2]);
    return c ? (
      <Lead c={c} />
    ) : (
      <Missing message="Solicitud inexistente" to={panel("solicitudes")} />
    );
  }
  const list = db.cases.filter(
    (c) =>
      !isPending || (!!pending(c) && (pending(c) === "Retraso") === delays),
  );
  const state = (c: Case) => (isPending ? pending(c) : leadState(c));
  const filtered = list.filter(
    (c) =>
      match(val("q"), c.id, c.client.name, c.client.phone, carName(c)) &&
      (!val("estado") || state(c) === val("estado")) &&
      (!val("origen") || c.source === val("origen")) &&
      (!val("asesor") || c.owner === val("asesor")) &&
      (!val("prioridad") ||
        ((c.order?.delay?.review || c.next) < today()
          ? "Vencida"
          : "Vigente") === val("prioridad")),
  );
  return (
    <>
      <Title
        actions={
          <a className="btn" href={panel("solicitudes/nueva")}>
            <Plus />
            Registrar consulta
          </a>
        }
      >
        {isPending ? "Pendientes" : "Solicitudes"}
      </Title>
      {isPending && (
        <nav className="tabs">
          <a aria-current={!delays} href={panel("pendientes")}>
            Seguimiento comercial
          </a>
          <a aria-current={delays} href={panel("pendientes/retrasos")}>
            Retrasos
          </a>
        </nav>
      )}
      <Filters
        search={search}
        active={["estado", "asesor", "prioridad", "origen"].some(
          (k) => !!val(k),
        )}
      >
        {filter("estado", "Estado", list.map(state))}
        {filter(
          "asesor",
          "Responsable",
          list.map((c) => c.owner),
        )}
        {isPending
          ? filter("prioridad", "Prioridad", ["Vencida", "Vigente"])
          : filter("origen", "Origen", sources)}
      </Filters>
      {!filtered.length && <Empty />}
      {filtered.map((c) => (
        <Row
          key={c.id}
          href={delays ? order(c.order!.id, "trabajo") : lead(c.id)}
        >
          <div>
            <code>{c.id}</code>
            <small>
              {c.source} · {c.channel}
            </small>
          </div>
          <div>
            <b>{c.client.name || c.client.phone}</b>
            <small>{carName(c)}</small>
          </div>
          <div>
            {c.order?.delay?.reason || c.reason}
            <small>
              {c.owner} · {fmt(c.order?.delay?.review || c.next)}
            </small>
          </div>
          <div>
            <Badge warn={!c.closed && c.next < today()}>{state(c)}</Badge>
            {isPending && <small>Contacto · {fmt(c.contacted)}</small>}
          </div>
        </Row>
      ))}
    </>
  );
}
function Lead({ c }: { c: Case }) {
  const { db, save } = useApp();
  const { clients, cars } = matches(
    { db, role: "Recepción" },
    c.client.phone,
    c.car.plate,
  );
  const [client, choose] = useState(""),
    [car, pick] = useState("");
  const active = !c.closed && !c.order,
    approved = latest(c)?.decision?.status === "Aprobada";
  return (
    <>
      <Title
        back={panel("solicitudes")}
        actions={
          <>
            {c.order && (
              <a className="btn" href={order(c.order.id)}>
                Ver orden
              </a>
            )}
            {active && approved && (
              <button
                className="btn"
                onClick={() =>
                  save(
                    () => cmd("crearOrden", c.id),
                    (o) => go(order(o.id, "recepcion")),
                  )
                }
              >
                Crear orden
              </button>
            )}
            <Chat
              text={
                "Hola, " +
                (c.client.name || "buen día") +
                ". Te escribimos por " +
                c.reason +
                "."
              }
            />
          </>
        }
      >
        {c.id} · {c.client.name || "Consulta"}
      </Title>
      <div className="facts">
        <div>
          {c.client.phone}
          <b>{carName(c)}</b>
          {c.source} · {c.channel}
        </div>
        <div>
          {c.service.name}
          <b>{c.reason}</b>
          {c.description}
        </div>
        <div>
          <Badge>{leadState(c)}</Badge>
          <b>
            {c.owner} · {fmt(c.next)}
          </b>
          {c.closed || c.step}
        </div>
      </div>
      {c.linked && (
        <a className="link" href={lead(c.linked)}>
          Abrir solicitud vinculada
        </a>
      )}
      {active && !c.client.id && (
        <section className="block">
          <h2>
            {c.query ? "Crear solicitud" : "Confirmar cliente y vehículo"}
          </h2>
          {(clients.length > 0 || cars.length > 0) && (
            <p className="note">
              Hay coincidencias de teléfono o placa. Revisa las fichas antes de
              continuar.
            </p>
          )}
          <Form
            submit={
              c.query ? "Crear solicitud" : "Vincular y preparar cotización"
            }
            onSave={(f) =>
              save(
                () =>
                  cmd(
                    "link",
                    c.id,
                    { ...c.client, name: f.name },
                    {
                      ...c.car,
                      brand: f.brand,
                      model: f.model,
                      plate: f.plate,
                    },
                    client,
                    car,
                  ),
                () => go(quote(c.id, "editar")),
              )
            }
          >
            <label>
              Ficha del cliente
              <select
                value={client}
                onChange={(e) => {
                  choose(e.target.value);
                  pick("");
                }}
              >
                <option value="">Crear cliente</option>
                {db.clients
                  .filter(
                    (a) =>
                      clients.includes(a) || cars.some((v) => v.owner === a.id),
                  )
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {a.phone}
                    </option>
                  ))}
              </select>
            </label>
            {!client && (
              <Field
                name="name"
                label="Nombre"
                defaultValue={c.client.name}
                required
              />
            )}
            <label>
              Vehículo
              <select value={car} onChange={(e) => pick(e.target.value)}>
                <option value="">Crear vehículo</option>
                {db.cars
                  .filter((a) => a.owner === client)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.brand} {a.model} · {a.plate}
                    </option>
                  ))}
              </select>
            </label>
            {!car && (
              <>
                <Field
                  label="Marca"
                  name="brand"
                  defaultValue={c.car.brand}
                  required
                />
                <Field
                  name="model"
                  label="Modelo"
                  defaultValue={c.car.model}
                  required
                />
                <Field name="plate" label="Placa" defaultValue={c.car.plate} />
              </>
            )}
          </Form>
          {c.query &&
            db.cases
              .filter(
                (a) =>
                  a.client.phone === c.client.phone && !a.closed && !a.query,
              )
              .map((a) => (
                <button
                  className="link"
                  key={a.id}
                  onClick={() =>
                    save(
                      () => cmd("attachRequest", c.id, a.id),
                      () => go(lead(a.id)),
                    )
                  }
                >
                  Vincular a {a.id}
                </button>
              ))}
        </section>
      )}
      {active && (
        <details className="block" open={!c.contacted}>
          <summary>Contacto y seguimiento</summary>
          <Form
            submit="Guardar seguimiento"
            onSave={(f) =>
              save(() =>
                cmd(
                  "follow",
                  c.id,
                  f.summary,
                  f.step,
                  f.next,
                  f.owner,
                  !!f.confirm,
                ),
              )
            }
          >
            <Field name="summary" label="Resumen de la conversación" required />
            <Field
              label="Siguiente paso"
              name="step"
              required
              defaultValue={c.step}
            />
            <Field
              label="Responsable"
              name="owner"
              defaultValue={c.owner}
              required
            />
            <Field
              label="Seguimiento"
              name="next"
              type="date"
              min={today()}
              defaultValue={today()}
              required
            />
            <Check name="confirm">Confirmar contacto por WhatsApp</Check>
          </Form>
        </details>
      )}
      <Versions c={c} />
      {active && (
        <details className="block">
          <summary>Cerrar atención</summary>
          <Form
            submit="Cerrar con motivo"
            onSave={(f) => save(() => cmd("closeLead", c.id, f.reason))}
          >
            <Field label="Motivo" name="reason" required />
          </Form>
        </details>
      )}
      <h2>Historial</h2>
      <Log events={c.history} />
    </>
  );
}
export function Directory() {
  const { db, path, save } = useApp(),
    { val, search } = useSearch(),
    cars = path[1] === "vehiculos",
    id = path[2];
  const people = db.clients.filter((c) =>
      match(val("q"), c.name, c.phone, c.email),
    ),
    vehicles = db.cars.filter((v) =>
      match(
        val("q"),
        v.brand,
        v.model,
        v.plate,
        db.clients.find((a) => a.id === v.owner)?.name || "",
      ),
    );
  const person = db.clients.find((c) => c.id === id),
    vehicle = db.cars.find((c) => c.id === id);
  const carRow = (c: (typeof db.cars)[number]) => (
    <Row key={c.id} href={panel("vehiculos/" + c.id)}>
      <code>{c.plate || "Sin placa"}</code>
      <b>
        {c.brand} {c.model}
      </b>
      <span>{db.clients.find((a) => a.id === c.owner)?.name}</span>
      <span>{c.km} km</span>
    </Row>
  );
  const history = person
    ? db.cases
        .filter((c) => c.client.id === person.id)
        .flatMap((c) => c.quotes.map((q) => ({ q, c })))
        .sort(
          (a, b) => b.q.date.localeCompare(a.q.date) || b.q.number - a.q.number,
        )
    : [];
  if (person)
    return (
      <>
        <Title back={panel("clientes")}>{person.name}</Title>
        <p>
          {person.phone} · {person.email} · {person.source}
        </p>
        <Check
          name="contact"
          checked={person.contact}
          onChange={(e) => {
            const active = e.target.checked;
            void save(() => cmd("consent", id, active));
          }}
        >
          Permitir avisos de mantenimiento
        </Check>
        <h2>Cotizaciones ({history.length})</h2>
        {db.cases
          .filter((c) => c.client.id === person.id && c.draft)
          .map((c) => (
            <Row key={c.id} href={quote(c.id, "editar")}>
              <b>Borrador</b>
              <span>{carName(c)}</span>
              <code>{c.id}</code>
              <span>Seguir editando</span>
            </Row>
          ))}
        {!history.length && (
          <Empty>Esta ficha aún no tiene cotizaciones emitidas.</Empty>
        )}
        {history.map(({ q, c }) => (
          <Row key={q.token} href={quote(c.id, String(q.number))}>
            <div>
              <b>{fmt(q.date)}</b>
              <small>
                {c.id} · V{q.number}
              </small>
            </div>
            <div>
              {carName(c)}
              <small>{c.service.name}</small>
            </div>
            <div>
              {q.number !== latest(c)?.number ? "Sustituida · " : ""}
              {status(q)}
              <small>Vigencia hasta {fmt(q.expires)}</small>
            </div>
            <strong>{money(q.total)}</strong>
          </Row>
        ))}
        <h2>Vehículos</h2>
        {db.cars.filter((c) => c.owner === id).map(carRow)}
        <CarForm owner={id} />
      </>
    );
  if (vehicle)
    return (
      <>
        <Title back={panel("vehiculos")}>
          {vehicle.brand} {vehicle.model} · {vehicle.plate}
        </Title>
        <a className="link" href={panel("clientes/" + vehicle.owner)}>
          {db.clients.find((a) => a.id === vehicle.owner)?.name}
        </a>
        <Form
          submit="Actualizar lectura"
          onSave={(f) => save(() => cmd("updateKm", id, +f.km))}
        >
          <Field
            label="Kilometraje"
            name="km"
            type="number"
            min={vehicle.km}
            required
            defaultValue={vehicle.km}
          />
        </Form>
        <h2>Historial de servicios</h2>
        {db.cases
          .filter((c) => c.car.id === id)
          .map((c) => (
            <Row key={c.id} href={c.order ? order(c.order.id) : lead(c.id)}>
              <code>{c.order?.id || c.id}</code>
              <b>{c.service.name}</b>
              <span>{c.order?.stage || leadState(c)}</span>
            </Row>
          ))}
        <a className="link" href={panel("recordatorios?car=" + id)}>
          Programar mantenimiento
        </a>
      </>
    );
  if (id) return <Missing />;
  return (
    <>
      <Title>{cars ? "Vehículos" : "Clientes"}</Title>
      {cars ? (
        <CarForm />
      ) : (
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
      )}
      <div className="filters">{search}</div>
      {!cars && <Prospects query={val("q")} />}
      {!cars && <h2>Fichas de clientes</h2>}
      {!(cars ? vehicles : people).length && <Empty />}
      {cars
        ? vehicles.map(carRow)
        : people.map((c) => (
            <Row key={c.id} href={panel("clientes/" + c.id)}>
              <b>{c.name}</b>
              <span>{c.phone}</span>
              <span>{c.source}</span>
              <span>
                {db.cars.filter((v) => v.owner === c.id).length} vehículos
              </span>
            </Row>
          ))}
    </>
  );
}
function CarForm({ owner }: { owner?: string }) {
  const { db, save } = useApp();
  return (
    <details className="block">
      <summary>Nuevo vehículo</summary>
      <Form
        submit="Crear vehículo"
        onSave={(f) =>
          save(
            () => cmd("addCar", { ...carData(), ...f }),
            (v) => go(panel("vehiculos/" + v.id)),
          )
        }
      >
        <label>
          Cliente
          <select name="owner" required defaultValue={owner}>
            {db.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <Field label="Marca" name="brand" required />
        <Field label="Modelo" name="model" required />
        <Field label="Placa" name="plate" />
        <Field label="Año" name="year" />
      </Form>
    </details>
  );
}

function Prospects({ query }: { query: string }) {
  const { db } = useApp();
  const entries = db.cases.filter(
    (c) =>
      !c.client.id &&
      !c.closed &&
      match(query, c.client.name, c.client.phone, carName(c)),
  );
  if (!entries.length) return null;
  return (
    <>
      <h2>Prospectos ({entries.length})</h2>
      <p>
        Abre la solicitud para confirmar la identidad o vincularla a una ficha
        existente.
      </p>
      {entries.map((c) => (
        <Row key={c.id} href={lead(c.id)}>
          <b>{c.client.name || c.client.phone}</b>
          <span>{carName(c)}</span>
          <span>{fmt(c.created)}</span>
          <code>{c.id}</code>
        </Row>
      ))}
    </>
  );
}
