import { publicUrl } from "../services/api";
import { cmd } from "../services/commands";
import { useState, useRef } from "react";
import { FolderOpen, FileText, Plus, Printer, Trash2 } from "lucide-react";
import {
  type Case,
  type Quote,
  type Decision,
  type Draft,
  draft,
  item,
} from "../services";
import {
  carName,
  finished,
  fmt,
  latest,
  match,
  money,
  status,
  today,
  totals,
} from "../utils/core";
import { useApp, go, quote, lead, panel, order } from "../context/app";
import {
  Brand,
  Title,
  Row,
  Field,
  Check,
  Missing,
  Chat,
  CopyText,
  useSearch,
  Empty,
  Badge,
} from "../components/UI";
import { Diagram } from "../components/Diagram";
export const canIssue = (c: Case) =>
  !c.closed &&
  !!c.client.id &&
  (!c.order ||
    (!finished(c.order) &&
      !c.order.delay &&
      c.order.stage !== "Devolución pendiente" &&
      c.order.exam.closed));
function picker(c: Case) {
  return c.id + " · " + c.client.name + " · " + carName(c);
}
export function QuoteList() {
  const { db, path } = useApp(),
    { search, val, filter } = useSearch();
  const ready = db.cases
    .filter(canIssue)
    .sort((a, b) => a.quotes.length - b.quotes.length);
  const current = db.cases.find((c) => c.id === path[2]);
  if (path[2] === "nueva")
    return ready.length ? (
      <Editor c={ready[0]} choices={ready} />
    ) : (
      <Missing
        message="Primero vincula una solicitud a un vehículo"
        to={panel("solicitudes")}
      />
    );
  if (path[2]) {
    if (!current)
      return (
        <Missing message="Cotización inexistente" to={panel("cotizaciones")} />
      );
    if (path[3] === "editar")
      return canIssue(current) ? (
        <Editor c={current} choices={ready} />
      ) : (
        <Missing
          message="Revisa la ficha y la etapa antes de cotizar"
          to={lead(current.id)}
        />
      );
    const q = current.quotes[Number(path[3]) - 1] || latest(current);
    return q ? (
      <Version c={current} q={q} />
    ) : (
      <Editor c={current} choices={ready} />
    );
  }
  const folders = path[1] === "cotizaciones" && val("vista") === "clientes";
  const rows = db.cases
    .filter((c) => c.draft || c.quotes.length)
    .filter(
      (c) =>
        match(val("q"), c.id, c.client.name, carName(c), c.order?.id || "") &&
        (!val("estado") ||
          val("estado") === (c.draft ? "Borrador" : status(latest(c)))),
    );
  return (
    <>
      <Title
        actions={
          <>
            <a
              className="link"
              href={panel(
                folders ? "cotizaciones" : "cotizaciones?vista=clientes",
              )}
            >
              <FolderOpen />
              {folders ? "Ver por solicitud" : "Carpetas por cliente"}
            </a>
            <a className="btn" href={quote("nueva")}>
              <FileText />
              Abrir plantilla
            </a>
          </>
        }
      >
        {folders ? "Carpetas por cliente" : "Cotizaciones"}
      </Title>
      <div className="filters">
        {search}
        {!folders &&
          filter("estado", "Estado", [
            "Borrador",
            "Emitida",
            "Enviada",
            "Aprobada",
            "Rechazada",
            "Pendiente de revisión",
            "Cambios solicitados",
            "Vencida",
          ])}
      </div>
      {!rows.length && <Empty />}
      {folders
        ? [...new Set(rows.map((c) => c.client.id))].map((id) => {
            const cases = db.cases.filter((c) => c.client.id === id);
            const versions = cases.flatMap((c) => c.quotes);
            const date = versions
              .map((q) => q.date)
              .sort()
              .at(-1);
            return (
              <Row key={id} href={panel("clientes/" + id)}>
                <b>
                  <FolderOpen /> {cases[0].client.name}
                </b>
                <span>{cases[0].client.phone}</span>
                <span>
                  {versions.length === 1
                    ? "1 cotización"
                    : versions.length + " cotizaciones"}
                </span>
                <span>{date ? fmt(date) : "Borrador"}</span>
              </Row>
            );
          })
        : rows.map((c) => (
            <Row key={c.id} href={quote(c.id, c.draft ? "editar" : "")}>
              <div>
                <code>{c.id}</code>
                <small>{c.order?.id || "Inicial"}</small>
              </div>
              <div>
                <b>{c.client.name}</b>
                <small>{carName(c)}</small>
                <small>{fmt(latest(c)?.date || c.created)}</small>
              </div>
              <div>
                <Badge>{c.draft ? "Borrador" : status(latest(c))}</Badge>
                <small>
                  {c.quotes.length === 1
                    ? "1 versión"
                    : c.quotes.length + " versiones"}
                </small>
              </div>
              <strong>
                {money(c.draft ? totals(c.draft).total : latest(c)!.total)}
              </strong>
            </Row>
          ))}
    </>
  );
}
function Editor({ c, choices }: { c: Case; choices: Case[] }) {
  const { save } = useApp(),
    [d, set] = useState<Draft>(() => structuredClone(c.draft || draft(c))),
    [checked, validate] = useState(false);
  const change = (data: Partial<Draft>) => set({ ...d, ...data });
  const rowKeys = useRef(d.items.map(() => crypto.randomUUID()));
  const sums = totals(d),
    q = latest(c),
    findings =
      c.order?.exam.checks.filter((t) => t.result === "Con hallazgo") || [];
  const target = c.order ? order(c.order.id, "cotizaciones") : lead(c.id);
  return (
    <>
      <Title
        back={panel("cotizaciones")}
        actions={
          <a className="link" href={panel("solicitudes/nueva?tipo=solicitud")}>
            Registrar nueva solicitud
          </a>
        }
      >
        Plantilla de cotización
      </Title>
      <label>
        Solicitud u orden
        <select
          value={c.id}
          onChange={(e) => go(quote(e.target.value, "editar"))}
        >
          {choices.map((a) => (
            <option key={a.id} value={a.id}>
              {picker(a)}
            </option>
          ))}
        </select>
      </label>
      <form
        className="sheet stack"
        onSubmit={(e) => {
          e.preventDefault();
          void save(
            () => cmd("emitirCotizacion", c.id, d, checked),
            (v) => go(quote(c.id, String(v.number))),
          );
        }}
      >
        <div className="line">
          <h2>
            {c.order ? "Revisión del servicio" : "Presupuesto inicial"} · V
            {c.quotes.length + 1}
          </h2>
          <a className="link" href={target}>
            Ver ficha
          </a>
        </div>
        <div className="facts">
          <div>
            Cliente<b>{c.client.name}</b>
            {c.client.phone}
          </div>
          <div>
            Vehículo<b>{carName(c)}</b>
            {c.car.year}
          </div>
          <div>
            Fecha<b>{fmt(today())}</b>
          </div>
        </div>
        {q?.decision && (
          <p className="note">
            Última respuesta · {q.decision.status} · {q.decision.ref}{" "}
            {q.decision.selected.map((i) => q.items[i].name).join(", ")}
          </p>
        )}
        <div className="fields">
          <Field
            label="Asesor"
            required
            value={d.advisor}
            onChange={(e) => change({ advisor: e.target.value })}
          />
          <Field
            label="Vigencia"
            type="date"
            min={today()}
            required
            value={d.expires}
            onChange={(e) => change({ expires: e.target.value })}
          />
          <Field
            label="Plazo estimado"
            required
            value={d.term}
            onChange={(e) => change({ term: e.target.value })}
          />
        </div>
        <label>
          Alcance
          <textarea
            required
            value={d.scope}
            onChange={(e) => change({ scope: e.target.value })}
          />
        </label>
        <h3>Trabajos y repuestos</h3>
        {d.items.map((row, i) => {
          const edit = (p: Partial<typeof row>) =>
            change({
              items: d.items.map((a, j) => (i === j ? { ...a, ...p } : a)),
            });
          return (
            <div
              className="itemline"
              key={(rowKeys.current[i] ??= crypto.randomUUID())}
            >
              <label>
                Tipo
                <select
                  value={row.kind}
                  onChange={(e) => edit({ kind: e.target.value })}
                >
                  <option>Mano de obra</option>
                  <option>Repuesto</option>
                </select>
              </label>
              <Field
                label="Descripción"
                value={row.name}
                required
                onChange={(e) => edit({ name: e.target.value })}
              />
              <Field
                label="Cantidad"
                type="number"
                min={1}
                required
                defaultValue={row.qty}
                onChange={(e) => edit({ qty: +e.target.value })}
                onBlur={(e) => (e.target.value = String(row.qty))}
              />
              <Field
                label="Precio (S/)"
                type="number"
                step=".01"
                min={0}
                required
                defaultValue={(row.price / 100).toFixed(2)}
                onChange={(e) =>
                  edit({ price: Math.round(+e.target.value * 100) })
                }
              />
              <strong>{money(row.qty * row.price)}</strong>
              <button
                type="button"
                aria-label={"Quitar ítem " + (i + 1)}
                onClick={() => {
                  rowKeys.current.splice(i, 1);
                  change({ items: d.items.filter((_, j) => i !== j) });
                }}
              >
                <Trash2 />
              </button>
            </div>
          );
        })}
        <div className="buttons">
          <button
            type="button"
            className="btn outline"
            onClick={() => change({ items: [...d.items, item()] })}
          >
            <Plus />
            Agregar ítem
          </button>
          {findings.map((t) => (
            <button
              className="link"
              key={t.id}
              type="button"
              onClick={() =>
                change({ items: [...d.items, item(t.name + " · " + t.notes)] })
              }
            >
              Añadir hallazgo de {t.name}
            </button>
          ))}
        </div>
        <div className="fields">
          <label>
            IGV
            <select
              value={d.tax}
              onChange={(e) => change({ tax: e.target.value })}
            >
              <option>No aplica</option>
              <option>Incluido</option>
              <option>Agregar</option>
            </select>
          </label>
          {d.tax !== "No aplica" && (
            <Field
              type="number"
              label="Tasa (%)"
              min={0.01}
              max={100}
              step=".01"
              value={d.rate}
              onChange={(e) => change({ rate: +e.target.value })}
              required
            />
          )}
          <div className="sum">
            Subtotal {money(sums.subtotal)}
            <small>IGV adicional {money(sums.total - sums.subtotal)}</small>
            <strong>Total {money(sums.total)}</strong>
          </div>
        </div>
        <Diagram zones={d.zones} change={(zones) => change({ zones })} />
        <label>
          Notas y observaciones del vehículo
          <textarea
            value={d.notes}
            onChange={(e) => change({ notes: e.target.value })}
          />
        </label>
        {(q || c.parent) && (
          <Check
            name="validated"
            required
            checked={checked}
            onChange={(e) => validate(e.target.checked)}
          >
            Revisé precios y dependencias del alcance propuesto.
          </Check>
        )}
        <div className="buttons">
          <button className="btn">Emitir cotización</button>
          <button
            type="button"
            className="btn outline"
            onClick={() => save(() => cmd("saveDraft", c.id, d))}
          >
            Guardar borrador
          </button>
        </div>
      </form>
    </>
  );
}
export function Versions({ c }: { c: Case }) {
  const q = latest(c);
  return (
    <section className="stack">
      <div className="line">
        <h2>Cotizaciones</h2>
        {canIssue(c) && (
          <a className="btn" href={quote(c.id, "editar")}>
            {c.draft
              ? "Editar borrador"
              : q
                ? "Crear revisión"
                : "Preparar cotización"}
          </a>
        )}
      </div>
      {!c.client.id && (
        <p>Vincula los datos del cliente y el vehículo antes de cotizar.</p>
      )}
      {[...c.quotes].reverse().map((v) => (
        <Row key={v.token} href={quote(c.id, String(v.number))}>
          <strong>
            V{v.number} · {v.initial ? "Inicial" : "Revisión"}
          </strong>
          <span>
            {status(v)} {c.order?.final === v.number ? "· Final" : ""}
          </span>
          <b>{money(v.total)}</b>
        </Row>
      ))}
      {!q && !c.draft && <Empty>Sin cotizaciones emitidas.</Empty>}
    </section>
  );
}
export function ClientQuote({ token }: { token: string }) {
  const { db } = useApp(),
    c = db.cases.find((a) => latest(a)?.token === token);
  return (
    <main tabIndex={-1} className="wrap section narrow">
      {c ? (
        <Version c={c} q={latest(c)!} external />
      ) : (
        <Missing message="El enlace ya no está vigente" to="#/" />
      )}
    </main>
  );
}
function Version({
  c,
  q,
  external = false,
}: {
  c: Case;
  q: Quote;
  external?: boolean;
}) {
  const { save } = useApp(),
    [selected, choose] = useState<number[]>([]),
    [ref, setRef] = useState(""),
    [channel, setChannel] = useState("WhatsApp");
  const active = q.token === latest(c)?.token,
    decision = q.decision,
    available = active && !decision && !c.closed && q.expires >= today();
  const url = publicUrl + "/#/cotizacion/" + q.token;
  const link = c.order ? order(c.order.id, "cotizaciones") : lead(c.id);
  function decide(result: Decision["status"]) {
    const value = external ? ref || result : ref;
    void save(
      () =>
        cmd(
          "registrarAprobacion",
          q.token,
          result,
          result === "Pendiente de revisión" ? selected : [],
          value,
          external ? "Enlace privado" : channel,
        ),
      undefined,
      undefined,

      "Respuesta registrada",
    );
  }
  return (
    <>
      <Title
        back={external ? undefined : panel("cotizaciones")}
        actions={
          <>
            <button className="btn outline" onClick={() => window.print()}>
              <Printer />
              Imprimir o guardar PDF
            </button>
            {!external && (
              <a className="btn" href={link}>
                {c.order ? "Ver orden" : "Ver solicitud"}
              </a>
            )}
          </>
        }
      >
        Cotización · V{q.number}
      </Title>
      <div className="buttons no-print">
        <Badge>
          {!active ? "Sustituida · " : ""}
          {status(q)}
        </Badge>
        {!external && c.client.id && (
          <a className="link" href={panel("clientes/" + c.client.id)}>
            Carpeta del cliente
          </a>
        )}
        {!external && active && (
          <>
            {q.expires >= today() && (
              <>
                <a href={url} target="_blank" rel="noreferrer" className="link">
                  Vista del cliente
                </a>
                <CopyText text={url} label="Copiar enlace privado" />
                <small>Enlace válido hasta el {fmt(q.expires)} (Lima)</small>
              </>
            )}
            {canIssue(c) && (
              <a className="link" href={quote(c.id, "editar")}>
                Duplicar y editar
              </a>
            )}
          </>
        )}
        {!external && active && decision?.status === "Aprobada" && !c.order && (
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
        {!external &&
          active &&
          decision?.status === "Rechazada" &&
          c.order?.final &&
          c.order.reviewNeeded && (
            <button
              className="btn"
              onClick={() =>
                save(
                  () => cmd("resumeScope", c.id),
                  () => go(link),
                )
              }
            >
              Confirmar viabilidad y retomar alcance
            </button>
          )}
      </div>
      <article
        className="sheet print stack"
        style={{ "--gold": q.identity.colors.accent } as React.CSSProperties}
      >
        <div className="line">
          <Brand identity={q.identity} home={external ? "#/" : panel()} />
          <strong>
            DEMOSTRACIÓN · {c.id} / V{q.number}
          </strong>
        </div>
        <h2>Presupuesto {q.initial ? "inicial" : "revisado"}</h2>
        <div className="facts">
          <div>
            Cliente<b>{q.client.name}</b>
            {q.client.phone} {q.client.email}
          </div>
          <div>
            Vehículo
            <b>
              {q.car.brand} {q.car.model}
            </b>
            {q.car.plate} {q.car.year}
          </div>
          <div>
            Asesor<b>{q.advisor}</b>
            {fmt(q.date)}
          </div>
        </div>
        <p>{q.scope}</p>
        <table>
          <thead>
            <tr>
              <th>Concepto</th>
              <th>Cant.</th>
              <th>Unidad</th>
              <th>Importe</th>
            </tr>
          </thead>
          <tbody>
            {q.items.map((t, i) => (
              <tr key={i}>
                <td>
                  {available && q.items.length > 1 ? (
                    <Check
                      name={"check" + i}
                      className="choice"
                      checked={selected.includes(i)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? [...selected, i]
                            : selected.filter((k) => k !== i),
                        )
                      }
                    >
                      {t.name}
                    </Check>
                  ) : (
                    t.name
                  )}
                  <small>{t.kind}</small>
                </td>
                <td>{t.qty}</td>
                <td>{money(t.price)}</td>
                <td>{money(t.qty * t.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="line">
          <div>
            Vigencia · {fmt(q.expires)}
            <br />
            Plazo · {q.term}
          </div>
          <div className="sum">
            Subtotal {money(q.subtotal)}
            <small>
              IGV · {q.tax} {q.tax === "Agregar" && money(q.total - q.subtotal)}
            </small>
            <strong>Total {money(q.total)}</strong>
          </div>
        </div>
        <Diagram zones={q.zones} />
        <p>Observaciones · {q.notes || "Sin observaciones"}</p>
      </article>
      {decision && (
        <div className="note">
          {decision.status} · {fmt(decision.at)}{" "}
          {decision.selected.map((i) => q.items[i].name).join(", ")}{" "}
          {!external && (
            <p>
              {decision.by} · {decision.channel} · {decision.ref}
            </p>
          )}
        </div>
      )}
      {available && (
        <section className="stack block">
          <h2>{external ? "Tu decisión" : "Registrar decisión del cliente"}</h2>
          {q.items.length > 1 && (
            <p>
              Marca los trabajos en la tabla para pedir una revisión parcial.
              Subtotal seleccionado{" "}
              <b>
                {money(
                  q.items.reduce(
                    (s, i, j) =>
                      s + (selected.includes(j) ? i.qty * i.price : 0),
                    0,
                  ),
                )}
              </b>
            </p>
          )}
          <div className="fields">
            {!external && (
              <label>
                Canal
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                >
                  <option>WhatsApp</option>
                  <option>Presencial</option>
                  <option>Correo</option>
                </select>
              </label>
            )}
            <Field
              label={
                external ? "Comentario (opcional)" : "Referencia de respaldo"
              }
              value={ref}
              onChange={(e) => setRef(e.target.value)}
            />
          </div>
          <div className="buttons">
            {(
              [
                "Aprobada",
                "Pendiente de revisión",
                "Cambios solicitados",
                "Rechazada",
              ] as const
            ).map((s, i) =>
              i === 1 && q.items.length < 2 ? null : (
                <button
                  key={s}
                  className={"btn " + (i ? "outline" : "")}
                  disabled={
                    i === 1 &&
                    (!selected.length || selected.length === q.items.length)
                  }
                  onClick={() => decide(s)}
                >
                  {
                    [
                      "Aprobar todo",
                      "Enviar selección",
                      "Solicitar cambios",
                      "Rechazar",
                    ][i]
                  }
                </button>
              ),
            )}
          </div>
        </section>
      )}
      {active && q.expires >= today() && (
        <div className="buttons no-print">
          <Chat
            publicChat={external}
            title={external ? "Consultar por WhatsApp" : "Preparar envío"}
            text={
              external
                ? "Tengo una consulta sobre " + c.id
                : "Hola, " +
                  q.client.name +
                  ". Revisa la cotización V" +
                  q.number +
                  " por " +
                  money(q.total) +
                  ".\n" +
                  url
            }
            confirm={external ? undefined : () => cmd("sent", c.id, q.number)}
          />
          {external && (
            <a href="#/" className="link">
              Ir al inicio
            </a>
          )}
        </div>
      )}
    </>
  );
}
