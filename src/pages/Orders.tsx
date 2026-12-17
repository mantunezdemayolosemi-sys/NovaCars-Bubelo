import { cmd } from "../services/commands";
import { useState } from "react";
import { ArrowRight, Camera, Plus } from "lucide-react";
import {
  canSell,
  canWork,
  canPay,
  jobs,
  stages,
  task,
  type Role,
  type Job,
} from "../services";
import { order, lead, panel, go, useApp } from "../context/app";
import {
  Badge,
  Row,
  Title,
  Empty,
  Field,
  Check,
  Chat,
  Form,
  Missing,
  Log,
  useSearch,
  Filters,
} from "../components/UI";
import {
  today,
  now,
  fmt,
  uid,
  balance,
  carName,
  finished,
  match,
  money,
} from "../utils/core";
import { Photos, Reception, Evaluation, Delay } from "./Reception";
import { Versions } from "./Quotes";
import { Payments } from "./Reports";
function nextStep(c: Job, role: Role) {
  const o = c.order;
  if (role === "Caja") return ["cobros", "Ver cobros y costos"];
  if (
    o.stage === "Lista para entregar" &&
    canPay(role) &&
    balance(c) > 0 &&
    !o.authorization
  )
    return ["cobros", "Registrar el pago"];
  const steps: Record<typeof o.stage, string[]> = {
    "Cotización inicial aceptada": ["recepcion", "Coordinar el recojo"],
    "Recojo coordinado": ["recepcion", "Recibir el vehículo"],
    Recibida: ["evaluacion", "Evaluar el vehículo"],
    "Evaluación en ruta y taller": ["evaluacion", "Continuar la evaluación"],
    "Confirmación final": ["cotizaciones", "Revisar la cotización"],
    "En trabajo": ["trabajo", "Abrir el checklist"],
    "Control de calidad": ["trabajo", "Revisar la calidad"],
    "En espera": ["trabajo", "Revisar el retraso"],
    "Lista para entregar": ["entrega", "Preparar la entrega"],
    "Devolución pendiente": ["entrega", "Registrar la devolución"],
    Entregada:
      balance(c) > 0 && canPay(role) ? ["cobros", "Revisar el saldo"] : [],
    Cancelada: [],
  };
  return steps[o.stage];
}
function OrderRows({ list }: { list: Job[] }) {
  const { role } = useApp();
  if (!list.length) return <Empty />;
  return (
    <div className="orders">
      <div className="legend">
        <span>Orden</span>
        <span>Vehículo</span>
        <span>Cliente</span>
        <span>Estado</span>
        <span>{canPay(role) ? "Saldo" : "Técnico"}</span>
      </div>
      {list.map((c) => {
        const o = c.order;
        return (
          <a className="orderline" key={o.id} href={order(o.id)}>
            <code>{o.id}</code>
            <div>
              <strong>
                {c.car.brand} {c.car.model}
              </strong>
              <small>
                <code>{c.car.plate || "Sin placa"}</code>
              </small>
            </div>
            <span>{c.client.name}</span>
            <Badge warn={!!o.delay}>{o.stage}</Badge>
            <b>{canPay(role) ? (o.final ? money(balance(c)) : "—") : o.tech}</b>
          </a>
        );
      })}
    </div>
  );
}
export function Orders() {
  const { role, db, path, params } = useApp(),
    { val, search, filter } = useSearch(),
    checklist = path[1] === "checklist";
  const all = jobs(db, role);
  if (path[2]) {
    const c = all.find((a) => a.order.id === path[2]);
    return c ? (
      <Detail c={c} />
    ) : (
      <Missing message="Orden inexistente o sin acceso" to={panel("ordenes")} />
    );
  }
  const list = all.filter(
    (c) =>
      match(val("q"), c.order.id, carName(c), c.client.name, c.order.stage) &&
      (!val("estado") || c.order.stage === val("estado")) &&
      (!val("grupo") ||
        (val("grupo") === "activas" && !finished(c.order)) ||
        (val("grupo") === "saldo" && balance(c) > 0)),
  );
  const diagnosis = checklist && params.get("tipo") === "evaluacion";
  const filtering = ["q", "estado", "grupo"].some((k) => !!val(k));
  const showAll = params.get("todas") === "1";
  const applicable = list.filter((c) =>
    diagnosis ? c.order.receipt : c.order.final,
  );
  const queue = applicable.filter((c) =>
    diagnosis
      ? !c.order.exam.closed
      : ["En trabajo", "Control de calidad", "En espera"].includes(
          c.order.stage,
        ),
  );
  const visible = showAll || filtering ? applicable : queue;
  return (
    <>
      <Title
        actions={
          !checklist &&
          canSell(role) && (
            <a className="btn" href={panel("solicitudes?estado=Cotizada")}>
              Abrir desde solicitud
            </a>
          )
        }
      >
        {checklist ? "Checklist del taller" : "Órdenes"}
      </Title>
      {checklist && (
        <>
          <nav aria-label="Tipo de checklist" className="tabs">
            <a aria-current={!diagnosis} href={panel("checklist")}>
              Trabajo y calidad
            </a>
            <a
              aria-current={diagnosis}
              href={panel("checklist?tipo=evaluacion")}
            >
              Evaluación de 9 puntos
            </a>
          </nav>
          <p>
            {diagnosis
              ? "Elige un vehículo para registrar las pruebas en ruta y en el taller."
              : "Elige un vehículo para marcar las tareas y revisar la calidad del trabajo."}
          </p>
        </>
      )}
      <Filters
        search={search}
        active={["estado", "grupo"].some((k) => !!val(k))}
      >
        {filter("estado", "Estado", stages)}
        {filter(
          "grupo",
          "Grupo",
          canPay(role) ? ["activas", "saldo"] : ["activas"],
        )}
      </Filters>
      {checklist ? (
        <>
          {!filtering && (
            <div className="line checklist-title">
              <h2>{showAll ? "Todas las órdenes" : "Por completar"}</h2>
              <a
                className="link"
                href={panel(
                  "checklist?" +
                    (diagnosis ? "tipo=evaluacion&" : "") +
                    "todas=" +
                    (showAll ? 0 : 1),
                )}
              >
                {showAll ? "Ver pendientes" : "Ver todas"}
              </a>
            </div>
          )}
          {!visible.length && (
            <Empty>
              {filtering
                ? "No hay resultados para esta búsqueda."
                : "No hay órdenes en esta lista."}
            </Empty>
          )}
          {visible.map((c) => (
            <Row
              key={c.id}
              href={order(c.order.id, diagnosis ? "evaluacion" : "trabajo")}
            >
              <div>
                <b>
                  {c.car.brand} {c.car.model}
                </b>
                <small>
                  <code>{c.car.plate || "Sin placa"}</code>
                </small>
              </div>
              <div>
                {c.client.name}
                <small>
                  <code>{c.order.id}</code>
                </small>
              </div>
              <Badge warn={!!c.order.delay}>
                {diagnosis
                  ? c.order.exam.closed
                    ? "Evaluación cerrada"
                    : c.order.exam.phase
                  : c.order.stage}
              </Badge>
              <strong>
                {diagnosis
                  ? c.order.exam.closed
                    ? "Ver evaluación"
                    : "Evaluar"
                  : c.order.quality
                    ? "Ver checklist"
                    : "Abrir checklist"}
              </strong>
            </Row>
          ))}
          {role === "Administración" && (
            <a
              className="link edit-template"
              href={panel("configuracion?plantillas=1")}
            >
              Editar plantillas de trabajo
            </a>
          )}
        </>
      ) : (
        <OrderRows list={list} />
      )}
    </>
  );
}
function Detail({ c }: { c: Job }) {
  const { role, path, save, team } = useApp(),
    o = c.order,
    id = o.id,
    tab = path[3] || "resumen";
  const tabs = [
    ["resumen", "Resumen"],
    ...(role === "Caja"
      ? []
      : [
          ["recepcion", "Recepción"],
          ["fotos", "Fotos y anotaciones"],
          ["evaluacion", "Evaluación"],
        ]),
    ...(canSell(role) ? [["cotizaciones", "Cotizaciones"]] : []),
    ...(role === "Caja"
      ? []
      : [
          ["trabajo", "Checklist de trabajo"],
          ["entrega", "Entrega"],
        ]),
    ...(canPay(role) ? [["cobros", "Cobros y costos"]] : []),
    ...(role === "Administración" || role === "Recepción"
      ? [["historial", "Historial"]]
      : []),
  ];
  const [key, instruction] = nextStep(c, role);
  const next =
    tabs.some((t) => t[0] === key) &&
    key !== tab &&
    !(tab === "entrega" && key === "cobros") &&
    (role !== "Técnico" || ["evaluacion", "trabajo"].includes(key));
  if (!tabs.some((t) => t[0] === tab))
    return <Missing message="Sección sin acceso" to={order(id)} />;
  return (
    <>
      <Title
        back={tab === "resumen" ? panel("ordenes") : order(id)}
        backText={
          tab === "resumen" ? "Ver todas las órdenes" : "Resumen de la orden"
        }
      >
        {id} · {c.car.plate || c.car.model}
      </Title>
      <div className="line">
        <p>
          {c.client.name} · {c.car.brand} {c.car.model} · {c.service.name}
        </p>
        <Badge warn={!!o.delay}>{o.stage}</Badge>
      </div>
      <div className="order-step">
        <label>
          Sección de la orden
          <select value={tab} onChange={(e) => go(order(id, e.target.value))}>
            {tabs.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {next && (
          <a className="btn" href={order(id, key)}>
            {instruction}
            <ArrowRight />
          </a>
        )}
      </div>
      {tab === "fotos" && <Photos c={c} />}
      {tab === "resumen" && (
        <>
          {role !== "Caja" && (
            <a className="photo-link" href={order(id, "fotos")}>
              <Camera />
              Fotos y anotaciones <ArrowRight />
            </a>
          )}
          {role === "Administración" && !o.delivery && (
            <details className="assign">
              <summary>Asignar técnico</summary>
              {team.some((t) => t.enabled && t.role === "Técnico") ? (
                <Form
                  submit="Asignar"
                  onSave={(f) =>
                    save(() => ({
                      name: "assign",
                      args: [c.id, Number(f.tech)],
                    }))
                  }
                >
                  <label>
                    Técnico responsable
                    <select name="tech" required defaultValue={o.techId || ""}>
                      <option value="">Seleccionar</option>
                      {team
                        .filter((t) => t.enabled && t.role === "Técnico")
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} · {t.username}
                          </option>
                        ))}
                    </select>
                  </label>
                </Form>
              ) : (
                <a className="link" href={panel("personal")}>
                  Crear una cuenta de técnico
                </a>
              )}
            </details>
          )}
          <div className="facts">
            <div>
              Responsable<b>{o.tech}</b>
            </div>
            <div>
              Recojo<b>{o.appointment?.status || "Por coordinar"}</b>
              {fmt(o.appointment?.date)}
            </div>
            <div>
              Tareas finalizadas
              <b>
                {o.tasks.filter((t) => t.done).length} de {o.tasks.length}
              </b>
            </div>
            {canPay(role) && (
              <div>
                Saldo<b>{o.final ? money(balance(c)) : "Sin total final"}</b>
              </div>
            )}
          </div>
          {o.delay && (
            <p className="note">
              En espera · {o.delay.reason} · Próxima revisión{" "}
              {fmt(o.delay.review)}
            </p>
          )}
          {canSell(role) && (
            <div className="buttons">
              <a className="link" href={lead(c.id)}>
                Solicitud {c.id}
              </a>
              <a className="link" href={panel("vehiculos/" + c.car.id)}>
                Ficha del vehículo
              </a>
              <Chat
                text={
                  "Hola, " +
                  c.client.name +
                  ". El estado de tu vehículo es " +
                  o.stage +
                  "."
                }
              />
            </div>
          )}
          {o.delivery?.authorization && canPay(role) && <Authorization c={c} />}
          {finished(o) && canSell(role) && <Aftercare c={c} />}
          {!finished(o) && canSell(role) && (
            <details className="block">
              <summary>Cancelar atención</summary>
              <Form
                submit={o.receipt ? "Coordinar devolución" : "Cancelar orden"}
                onSave={(f) =>
                  save(
                    () => cmd("cambiarEstado", c.id, "Cancelada", f.reason),
                    () => go(order(id, o.receipt ? "entrega" : "")),
                  )
                }
              >
                <Field label="Motivo" name="reason" required />
              </Form>
            </details>
          )}
        </>
      )}
      {tab === "recepcion" && <Reception c={c} />}
      {tab === "evaluacion" && <Evaluation c={c} />}
      {tab === "cotizaciones" && <Versions c={c} />}
      {tab === "trabajo" && <Work c={c} />}
      {tab === "entrega" && <Delivery c={c} />}
      {tab === "cobros" && <Payments c={c} />}
      {tab === "historial" && <Log events={c.history} />}
    </>
  );
}
function Work({ c }: { c: Job }) {
  const { role, save, by } = useApp(),
    o = c.order,
    [list, set] = useState(() => structuredClone(o.tasks));
  const active = canWork(role) && o.stage === "En trabajo",
    done = list.filter((t) => t.done).length;
  return (
    <>
      <section className="block">
        <div className="line">
          <h2>Checklist de trabajo</h2>
          <Badge>
            {done} de {list.length} tareas
          </Badge>
        </div>
        {!o.final && (
          <p className="note">
            Falta completar el diagnóstico y confirmar el alcance final.
          </p>
        )}
        {o.issue && <p className="note">Observación de calidad · {o.issue}</p>}
        <Form
          wide
          onSave={(_, btn) =>
            save(() => cmd("tasks", c.id, list, btn === "review"))
          }
        >
          {list.map((t, i) => {
            const edit = (p: Partial<typeof t>) =>
              set(list.map((v, j) => (i === j ? { ...t, ...p } : v)));
            return (
              <div key={t.id} className="workrow">
                <div>
                  <Check
                    name={t.id}
                    checked={!!t.done}
                    disabled={!active}
                    onChange={(e) =>
                      edit({
                        done: e.target.checked ? now() : "",
                        result: e.target.checked
                          ? t.result || "Conforme"
                          : t.result,
                      })
                    }
                  >
                    {o.tasks.some((v) => v.id === t.id)
                      ? t.name
                      : "Nueva tarea"}
                  </Check>
                  {!o.tasks.some((v) => v.id === t.id) && (
                    <Field
                      label="Descripción"
                      value={t.name}
                      onChange={(e) => edit({ name: e.target.value })}
                      required
                    />
                  )}
                  <small>
                    {t.done
                      ? fmt(t.done)
                      : t.item
                        ? "Trabajo autorizado"
                        : "Pendiente"}
                  </small>
                </div>
                <Field
                  label="Responsable"
                  required
                  disabled={!active}
                  value={t.by}
                  onChange={(e) => edit({ by: e.target.value })}
                />
                <Field
                  label="Resultado"
                  disabled={!active}
                  value={t.result}
                  onChange={(e) => edit({ result: e.target.value })}
                />
              </div>
            );
          })}
          {active && (
            <div className="buttons">
              <button
                className="link"
                type="button"
                onClick={() => set([...list, task("", o.tech)])}
              >
                <Plus />
                Añadir tarea
              </button>
              <button className="btn outline" value="save">
                Guardar avance
              </button>
              <button className="btn" value="review">
                Pasar a control de calidad
              </button>
            </div>
          )}
        </Form>
      </section>
      <section className="block">
        <h2>Revisión final obligatoria</h2>
        {o.quality ? (
          <p>
            Completada por {o.quality.by} · {fmt(o.quality.date)} ·{" "}
            {o.quality.notes}
          </p>
        ) : o.stage === "Control de calidad" && canWork(role) ? (
          <Form
            onSave={(f, btn) =>
              save(
                () =>
                  cmd("quality", c.id, f.by, f.notes, f.issue, btn === "issue"),
                () => go(order(o.id, btn === "issue" ? "trabajo" : "entrega")),
              )
            }
          >
            <Field name="by" label="Revisor" required defaultValue={by} />
            <Field name="notes" label="Recomendaciones" />
            <Field
              name="issue"
              label="Observación pendiente"
              placeholder="Dejar vacío si todo está conforme"
            />
            <div className="span buttons">
              <button className="btn" value="ok">
                Lista para entregar
              </button>
              <button className="btn outline" value="issue">
                Devolver a trabajo
              </button>
            </div>
          </Form>
        ) : (
          <p>Pendiente del cierre de todas las tareas y la revisión técnica.</p>
        )}
      </section>
      {["En espera", "En trabajo"].includes(o.stage) && <Delay c={c} />}
    </>
  );
}
function Authorization({ c }: { c: Job }) {
  const a = c.order.delivery?.authorization || c.order.authorization;
  return a ? (
    <div className="note">
      <b>
        {balance(c) === 0
          ? "Compromiso pagado"
          : a.due < today()
            ? "Compromiso vencido"
            : "Entrega autorizada"}{" "}
        · {fmt(a.due)}
      </b>
      <p>
        Autorizó {a.by} · {a.reason} · Importe autorizado {money(a.amount)} ·
        Saldo actual {money(balance(c))}
      </p>
    </div>
  ) : null;
}
function Delivery({ c }: { c: Job }) {
  const { db, save, role, by } = useApp(),
    o = c.order,
    r = o.receipt,
    ret = o.stage === "Devolución pendiente";
  const summary =
    "Trabajos realizados: " +
    (o.tasks
      .filter((t) => t.item && t.done)
      .map((t) => t.name + " · " + t.result)
      .join(", ") || "Sin trabajos") +
    ". Recomendaciones: " +
    (o.quality?.notes || "Sin recomendaciones.");
  return (
    <section className="stack">
      <h2>Entrega y conformidad</h2>
      <p>{summary}</p>
      {r && (
        <p>
          Llaves · {r.keys} / Pertenencias · {r.objects}
        </p>
      )}
      {canSell(role) && (
        <Chat
          text={ret ? "Coordinemos la devolución del vehículo." : summary}
        />
      )}
      {role !== "Técnico" && <Authorization c={c} />}
      {o.delivery ? (
        <p>
          {fmt(o.delivery.date)} · {o.delivery.by} · {o.delivery.feedback}
        </p>
      ) : !ret && o.stage !== "Lista para entregar" ? (
        <p className="note">
          Completa el checklist y la revisión final antes de entregar.
        </p>
      ) : (
        canSell(role) && (
          <>
            {!!balance(c) && (
              <div className="block">
                <h3>Saldo pendiente · {money(balance(c))}</h3>
                <p>
                  Se requiere el pago completo o una autorización vigente de
                  Administración.
                </p>
                {role === "Administración" && (
                  <div className="buttons">
                    <a href={order(o.id, "cobros")} className="btn">
                      Registrar cobro
                    </a>
                    <a href={panel("configuracion")} className="link">
                      Configurar excepciones
                    </a>
                  </div>
                )}
                {role === "Administración" && db.allowExceptions && (
                  <Form
                    submit="Autorizar entrega con saldo"
                    onSave={(f) =>
                      save(() =>
                        cmd("authorizeDelivery", c.id, f.reason, f.due),
                      )
                    }
                  >
                    <Field label="Motivo" name="reason" required />
                    <Field
                      label="Compromiso de pago"
                      name="due"
                      type="date"
                      min={today()}
                      required
                    />
                  </Form>
                )}
              </div>
            )}
            <Form
              submit={ret ? "Registrar devolución" : "Confirmar entrega"}
              onSave={(f) =>
                save(() =>
                  cmd(
                    "deliver",
                    c.id,
                    { date: f.date, by: f.by, feedback: f.feedback },
                    !!f.keys,
                    !!f.objects,
                  ),
                )
              }
            >
              <Field
                label="Fecha de salida"
                name="date"
                type="datetime-local"
                required
                defaultValue={now().slice(0, 16)}
              />
              <Field label="Responsable" name="by" defaultValue={by} required />
              <Check name="keys" required>
                Llaves devueltas
              </Check>
              <Check name="objects" required>
                Pertenencias verificadas y devueltas
              </Check>
              <Field
                label="Conformidad u observaciones"
                name="feedback"
                required
              />
            </Form>
          </>
        )
      )}
    </section>
  );
}
function Aftercare({ c }: { c: Job }) {
  const { db, save } = useApp();
  return (
    <section className="block">
      <h2>Posventa</h2>
      {c.order.stage === "Entregada" && (
        <>
          <p>{c.claim}</p>
          <Form
            submit={c.claim ? "Resolver incidencia" : "Registrar incidencia"}
            onSave={(f) => save(() => cmd("claim", c.id, f.text, !!c.claim))}
          >
            <Field
              label={c.claim ? "Resolución" : "Incidencia"}
              name="text"
              required
            />
          </Form>
        </>
      )}
      <Form
        submit="Iniciar nueva atención"
        onSave={(f) =>
          save(
            () =>
              cmd(
                "revisit",
                c.id,
                f.reason,
                db.services.find((s) => s.name === f.service)!,
                uid(),
              ),
            (n) => go(lead(n.id)),
          )
        }
      >
        <Field name="reason" label="Nuevo motivo" required />
        <Field
          name="service"
          label="Servicio"
          options={db.services.map((v) => v.name)}
        />
        <Check required name="coverage">
          Revisar precios vigentes y cobertura de garantía por separado.
        </Check>
      </Form>
    </section>
  );
}
