import { ChevronDown } from "lucide-react";
import { api } from "../services/api";
import { cmd } from "../services/commands";
import { useState, useEffect } from "react";
import {
  evidence,
  canSell,
  canWork,
  type Job,
  type Evidence,
} from "../services";
import {
  today,
  now,
  fmt,
  complete,
  applicable,
  uid,
  latest,
  money,
} from "../utils/core";
import { useApp, order, go } from "../context/app";
import { Form, Field, Chat, Check } from "../components/UI";
import { Diagram } from "../components/Diagram";
type Upload = { info: Evidence; file: File };
function Preview({ info, file }: { info: Evidence; file?: Blob }) {
  const [url, set] = useState(""),
    [failed, fail] = useState(false);
  useEffect(() => {
    if (info.removed) {
      set("");
      return;
    }
    let active = true,
      path = "";
    Promise.resolve(file || api("staff/media", { id: info.id }))
      .then((blob) => {
        if (active) {
          path = URL.createObjectURL(blob);
          set(path);
        }
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      if (path) URL.revokeObjectURL(path);
    };
  }, [file, info.id, info.removed]);
  return (
    <figure>
      {info.removed ? (
        <small>Imagen eliminada por vencimiento</small>
      ) : failed ? (
        <small>Archivo no disponible</small>
      ) : url ? (
        <a href={url} target="_blank" rel="noreferrer">
          {info.mime !== "application/pdf" && (
            <img className="thumb" src={url} alt={info.note || info.name} />
          )}
          {info.name}
        </a>
      ) : (
        <small>Cargando archivo…</small>
      )}
      {!file && (
        <figcaption>
          <strong>{info.note || "Sin anotación"}</strong>
          <small>
            {info.by} · {fmt(info.at)}
          </small>
        </figcaption>
      )}
    </figure>
  );
}
function Uploads({
  files,
  update,
  hideExisting = false,
  existing = [],
  reports = false,
}: {
  files: Upload[];
  update: (v: Upload[]) => void;
  hideExisting?: boolean;
  existing?: Evidence[];
  reports?: boolean;
}) {
  const { by } = useApp(),
    [error, set] = useState(""),
    [pending, load] = useState(false);
  return (
    <section className="span">
      <label>
        {reports ? "Evidencia o informe PDF" : "Fotos de recepción"} · Máximo 8
        archivos de 5 MB
        <input
          type="file"
          multiple
          accept={
            "image/jpeg,image/webp,image/png" +
            (reports ? ",application/pdf" : "")
          }
          disabled={pending}
          onChange={async (e) => {
            const list = Array.from(e.target.files || []);
            e.target.value = "";
            load(true);
            const added = [...files],
              errors = [];
            for (const f of list) {
              if (added.length + existing.length >= 8) {
                errors.push("Límite de ocho archivos.");
                break;
              }
              try {
                added.push({
                  file: f,
                  info: await evidence(f, f.name, by, reports),
                });
              } catch (err) {
                errors.push(f.name + " · " + (err as Error).message);
              }
            }
            update(added);
            set(errors.join(" "));
            load(false);
          }}
        />
      </label>
      <small>
        Añade una anotación por foto. Las imágenes se borran 24 horas después de
        la entrega. Se conservan las notas y los informes PDF.
      </small>
      {pending && (
        <input className="busy" required aria-label="Cargando archivos" />
      )}
      {error && (
        <p role="alert">
          {error} Vuelve a seleccionar los archivos pendientes.
        </p>
      )}
      <div className="gallery">
        {!hideExisting &&
          existing.map((info) => <Preview key={info.id} info={info} />)}
        {files.map(({ file, info }, i) => (
          <div key={info.id}>
            <Preview file={file} info={info} />
            <label>
              Anotación
              <textarea
                rows={3}
                placeholder="Ej. Rayón en la puerta izquierda"
                maxLength={1000}
                value={info.note || ""}
                onChange={(e) =>
                  update(
                    files.map((v, j) =>
                      i === j
                        ? { file, info: { ...info, note: e.target.value } }
                        : v,
                    ),
                  )
                }
              />
            </label>
            <button
              type="button"
              className="link"
              onClick={() => update(files.filter((v) => v.info.id !== info.id))}
            >
              Quitar
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
const blobs = (a: Upload[]) => new Map(a.map((v) => [v.info.id, v.file]));
export function Photos({ c }: { c: Job }) {
  const { role, save } = useApp(),
    [files, update] = useState<Upload[]>([]);
  const o = c.order,
    r = o.receipt;
  const deadline = o.delivery
    ? new Date(
        Date.parse(
          (o.delivery.date.length === 10
            ? o.delivery.date + "T00:00"
            : o.delivery.date) + "-05:00",
        ) + 86400000,
      )
    : null;
  if (!r)
    return (
      <section className="block stack">
        <h2>Fotos y anotaciones</h2>
        <p>Las fotos del estado inicial se adjuntan al recibir el vehículo.</p>
        {canSell(role) && (
          <a className="btn" href={order(o.id, "recepcion")}>
            {o.appointment ? "Registrar recepción" : "Coordinar el recojo"}
          </a>
        )}
      </section>
    );
  return (
    <section className="stack">
      <h2>Fotos y anotaciones</h2>
      <p>
        {deadline
          ? (deadline.getTime() <= Date.now()
              ? "El plazo de conservación terminó el "
              : "Las imágenes se eliminan el ") +
            deadline.toLocaleString("es-PE", { timeZone: "America/Lima" }) +
            " (Lima)."
          : "Las fotos estarán disponibles hasta 24 horas después de la entrega."}{" "}
        Las notas y los PDF se conservan.
      </p>
      <div className="block stack">
        <h3>Estado al recibir el vehículo</h3>
        <p>{r.condition}</p>
        <p>
          <b>Llaves</b> · {r.keys}
          <br />
          <b>Pertenencias</b> · {r.objects}
        </p>
        {r.photos.length === 0 && <small>Sin fotos de recepción.</small>}
        <div className="gallery">
          {r.photos.map((info) => (
            <Preview info={info} key={info.id} />
          ))}
        </div>
        {!o.delivery && canSell(role) && r.photos.length < 8 && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (files.length)
                void save(
                  () =>
                    cmd(
                      "addPhotos",
                      c.id,
                      files.map((f) => f.info),
                    ),
                  () => update([]),
                  blobs(files),
                );
            }}
          >
            <Uploads
              files={files}
              existing={r.photos}
              hideExisting
              update={update}
            />
            {files.length > 0 && (
              <button className="btn">Guardar fotos y notas</button>
            )}
          </form>
        )}
      </div>
      {o.exam.files.length > 0 && (
        <>
          <h3>Diagnóstico</h3>
          <div className="gallery">
            {o.exam.files.map((info) => (
              <Preview key={info.id} info={info} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
export function Reception({ c }: { c: Job }) {
  const { save, role, by } = useApp(),
    o = c.order,
    r = o.receipt,
    a = o.appointment;
  const [zones, set] = useState(latest(c)?.zones || []),
    [files, update] = useState<Upload[]>([]),
    [none, without] = useState(false);
  if (r)
    return (
      <section className="stack">
        <h2>Recepción registrada</h2>
        <div className="facts">
          <div>
            {fmt(r.date)} · {r.by}
            <b>{r.km} km</b>
            {r.condition}
          </div>
          <div>
            Llaves y pertenencias
            <b>
              {r.keys} · {r.objects}
            </b>
            {r.reference}
          </div>
          {r.pickupBy && (
            <div>
              Recojo<b>{r.pickupBy}</b>
              {fmt(r.pickupAt)}
            </div>
          )}
        </div>
        <Diagram zones={r.zones} />
        <div className="gallery">
          {r.photos.map((info) => (
            <Preview info={info} key={info.id} />
          ))}
        </div>
        <Chat
          text={
            "Confirmamos la recepción de " +
            c.car.brand +
            " " +
            c.car.model +
            " con " +
            r.km +
            " km. " +
            r.condition +
            ". " +
            r.keys +
            " · " +
            r.objects
          }
        />
      </section>
    );
  if (!canSell(role) || o.stage === "Cancelada")
    return <p>Recepción pendiente de registro por el asesor.</p>;
  return (
    <>
      <section className="block">
        <div className="line">
          <h2>Coordinar recojo</h2>
          <Chat
            text={
              "Hola, " +
              c.client.name +
              ". Coordinemos el recojo de tu " +
              c.car.brand +
              " " +
              c.car.model +
              (a ? " el " + fmt(a.date) + " en " + a.place : "") +
              "."
            }
          />
        </div>
        <Form
          submit="Guardar cita"
          onSave={(f) =>
            save(() =>
              cmd("appointment", c.id, {
                date: f.date,
                place: f.place,
                status: f.status,
              }),
            )
          }
        >
          <Field
            label="Fecha y hora de Lima"
            name="date"
            required
            type="datetime-local"
            defaultValue={a?.date || today(1) + "T09:00"}
          />
          <Field
            label="Domicilio o punto acordado"
            name="place"
            required
            defaultValue={a?.place}
          />
          <Field
            label="Estado de la cita"
            options={[
              "Por coordinar",
              "Confirmada",
              "Reprogramada",
              "No asistió",
              "Cancelada",
            ]}
            name="status"
            defaultValue={a?.status || "Confirmada"}
          />
        </Form>
      </section>
      {o.stage === "Recojo coordinado" && (
        <section className="block">
          <h2>Recepción y evidencia</h2>
          <Form
            submit="Confirmar recepción"
            onSave={(f) =>
              save(
                () =>
                  cmd("receive", c.id, {
                    by: f.by,
                    date: f.date,
                    km: +f.km,
                    keys: f.keys,
                    objects: none ? "Sin pertenencias" : f.objects,
                    condition: f.condition,
                    reference: f.ref,
                    zones,
                    photos: files.map((v) => v.info),
                    pickupAt: f.at || "",
                    pickupBy: f.person || "",
                  }),
                () => go(order(o.id, "evaluacion")),
                blobs(files),
              )
            }
          >
            <Field
              name="date"
              label="Recepción"
              type="datetime-local"
              defaultValue={now().slice(0, 16)}
              required
            />
            <Field name="by" label="Responsable" defaultValue={by} required />
            {c.pickup && (
              <>
                <Field
                  name="at"
                  label="Fecha de recojo"
                  type="datetime-local"
                  defaultValue={now().slice(0, 16)}
                  required
                />
                <Field
                  name="person"
                  label="Responsable del recojo"
                  defaultValue="Sandro"
                  required
                />
              </>
            )}
            <Field
              name="km"
              label="Kilometraje"
              type="number"
              min="0"
              required
            />
            <Field label="Condición visible" name="condition" required />
            <Field label="Llaves" name="keys" required />
            <Field
              name="ref"
              label="Referencia de confirmación por WhatsApp"
              required
            />
            <Field
              label="Pertenencias"
              name="objects"
              disabled={none}
              required={!none}
            />
            <Check name="none" onChange={(e) => without(e.target.checked)}>
              Sin pertenencias
            </Check>
            <div className="span">
              <Diagram zones={zones} change={set} />
            </div>
            <Uploads files={files} update={update} />
          </Form>
        </section>
      )}
    </>
  );
}
const hints = [
  "Desgaste y posición",
  "Sonido y zona",
  "Resultado de revisión",
  "Humedad y ubicación",
  "Fugas y zona",
  "Humedad o motivo de exclusión",
  "Manguera afectada",
  "Fecha y fuente",
  "Resultado y valoración técnica",
];
export function Evaluation({ c }: { c: Job }) {
  const { role, save } = useApp(),
    o = c.order,
    [e, set] = useState(() => structuredClone(o.exam)),
    [files, update] = useState<Upload[]>([]);
  const editable =
    canWork(role) &&
    ["Recibida", "Evaluación en ruta y taller"].includes(o.stage);
  const edit = (p: Partial<typeof e>) => set({ ...e, ...p });
  if (!o.receipt) return <p>Primero registra la recepción.</p>;
  const progress =
    complete(e).length + " de " + applicable(e).length + " pruebas aplicables";
  if (!editable)
    return (
      <section className="stack">
        <h2>
          {e.closed ? "Diagnóstico cerrado" : "Evaluación"} · {progress}
        </h2>
        <p>
          {e.by} · {fmt(e.date)} · {e.km} km · {e.road}
        </p>
        {e.checks.map((t) => (
          <div key={t.id} className="line">
            <b>{t.name}</b>
            <span>
              {t.result} · {t.notes}
            </span>
          </div>
        ))}
        <p>
          {e.source} {e.last}
        </p>
        {e.readings.map((s, i) => (
          <p key={i}>{s}</p>
        ))}
        <div className="gallery">
          {o.exam.files.map((info) => (
            <Preview key={info.id} info={info} />
          ))}
        </div>
      </section>
    );
  return (
    <section className="block assessment">
      <Form
        wide
        onSave={(_, button) => {
          const close = button !== "save",
            same = button === "same",
            data = { ...e, files: [...e.files, ...files.map((v) => v.info)] };
          return save(
            () => cmd("evaluate", c.id, data, close, same),
            () => {
              set(data);
              update([]);
              if (close)
                go(
                  order(
                    o.id,
                    same
                      ? "trabajo"
                      : canSell(role)
                        ? "cotizaciones"
                        : "resumen",
                  ),
                );
            },
            blobs(files),
          );
        }}
      >
        <section className="examside">
          <h2>Durante el traslado</h2>
          <div className="fields">
            <Field
              label="Evaluador"
              value={e.by}
              onChange={(a) => edit({ by: a.target.value })}
              required
            />
            <Field
              type="date"
              label="Fecha"
              value={e.date}
              onChange={(a) => edit({ date: a.target.value })}
              required
            />
            <Field
              label="Kilometraje"
              type="number"
              min={0}
              value={e.km}
              onChange={(a) => edit({ km: +a.target.value })}
              required
            />
            <label>
              Etapa
              <select
                value={e.phase}
                onChange={(a) => edit({ phase: a.target.value })}
              >
                <option>En ruta</option>
                <option>Taller</option>
              </select>
            </label>
          </div>
          <label>
            Observaciones en ruta · Registra con el vehículo estacionado
            <textarea
              value={e.road}
              onChange={(a) => edit({ road: a.target.value })}
            />
          </label>
          <details>
            <summary>Croquis y evidencias</summary>
            <Diagram zones={o.receipt.zones} />
            <Uploads files={files} update={update} existing={e.files} reports />
          </details>
        </section>
        <section className="tests">
          <div className="line">
            <h2>Evaluación técnica</h2>
            <strong>{progress}</strong>
          </div>
          <progress
            aria-label="Pruebas completadas"
            max={applicable(e).length || 1}
            value={complete(e).length}
          />
          {e.checks.map((t, i) => {
            const original = o.exam.checks.find((a) => a.id === t.id);
            const updateTest = (p: Partial<typeof t>) =>
              edit({
                checks: e.checks.map((v) =>
                  v.id === t.id ? { ...v, ...p, by: e.by } : v,
                ),
              });
            return (
              <details
                className="examitem"
                key={t.id}
                open={!original || undefined}
              >
                <summary>
                  <span>
                    {i + 1}. {t.name || "Nueva prueba"}
                  </span>
                  <small>{t.result}</small>
                  <ChevronDown size={16} />
                </summary>
                <div className="testrow">
                  <Field
                    label={"Prueba " + (i + 1)}
                    value={t.name}
                    onChange={(a) => updateTest({ name: a.target.value })}
                  />
                  <label>
                    Resultado
                    <select
                      value={t.result}
                      onChange={(a) => updateTest({ result: a.target.value })}
                    >
                      {[
                        "Pendiente",
                        "Sin observaciones",
                        "Con hallazgo",
                        "No aplica",
                      ].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <Field
                    label="Observación"
                    placeholder={hints[i]}
                    value={t.notes}
                    onChange={(a) => updateTest({ notes: a.target.value })}
                  />
                  {original?.name !== t.name && (
                    <Field
                      label="Motivo del cambio"
                      value={t.reason}
                      onChange={(a) => updateTest({ reason: a.target.value })}
                    />
                  )}
                </div>
              </details>
            );
          })}
          <button
            type="button"
            className="link"
            onClick={() =>
              edit({
                checks: [
                  ...e.checks,
                  {
                    id: uid(),
                    name: "",
                    notes: "",
                    result: "Pendiente",
                    by: e.by,
                    reason: "",
                  },
                ],
              })
            }
          >
            + Agregar prueba
          </button>
        </section>
        <div className="examend">
          <div className="fields">
            <Field
              label="Último mantenimiento (si se conoce)"
              type="date"
              value={e.last}
              onChange={(a) => edit({ last: a.target.value })}
            />
            <Field
              label="Fuente o motivo de fecha desconocida"
              value={e.source}
              onChange={(a) => edit({ source: a.target.value })}
            />
          </div>
          {e.readings.map((s, i) => (
            <div key={i} className="line">
              <Field
                label="Sistema, temperatura, unidad, condición y valoración"
                value={s}
                onChange={(a) =>
                  edit({
                    readings: e.readings.map((r, j) =>
                      j === i ? a.target.value : r,
                    ),
                  })
                }
              />
              <button
                type="button"
                onClick={() =>
                  edit({ readings: e.readings.filter((_, j) => i !== j) })
                }
              >
                Quitar
              </button>
            </div>
          ))}
          <button
            className="link"
            type="button"
            onClick={() => edit({ readings: [...e.readings, ""] })}
          >
            + Registrar lectura de escaneo
          </button>
          <h3>Comparar con la propuesta inicial</h3>
          <p>
            {latest(c)
              ?.items.map((v) => v.name)
              .join(" · ")}{" "}
            {role !== "Técnico" && money(latest(c)!.total)}
          </p>
          <div className="buttons">
            <button value="save" className="btn outline">
              Guardar avance
            </button>
            <button value="same" className="btn">
              Cerrar y ratificar propuesta
            </button>
            <button value="new" className="btn">
              Cerrar y recotizar
            </button>
          </div>
        </div>
      </Form>
    </section>
  );
}
export function Delay({ c }: { c: Job }) {
  const { save, by } = useApp(),
    o = c.order,
    d = o.delay;
  if (d)
    return (
      <div className="block">
        <h2>En espera · {d.reason}</h2>
        <p>
          {d.by} · Revisión {fmt(d.review)} · Entrega prevista {fmt(d.eta)}
        </p>
        <Chat
          text={
            "Tu vehículo sigue en espera por " +
            d.reason +
            ". Nueva entrega estimada para el " +
            fmt(d.eta)
          }
          confirm={() => cmd("notifyDelay", c.id)}
        />
        {d.notified && <small>Avisado · {fmt(d.notified)}</small>}
        <Form
          submit="Reanudar trabajo"
          onSave={(f) =>
            save(() => cmd("cambiarEstado", c.id, d.previous, f.reason))
          }
        >
          <Field name="reason" label="Resolución" required />
        </Form>
      </div>
    );
  return (
    <details className="block">
      <summary>Registrar retraso</summary>
      <Form
        submit="Poner en espera"
        onSave={(f) =>
          save(() =>
            cmd("cambiarEstado", c.id, "En espera", f.reason, {
              reason: f.reason,
              by: f.by,
              review: f.review,
              eta: f.eta,
            }),
          )
        }
      >
        <Field label="Motivo" name="reason" required />
        <Field label="Responsable" name="by" defaultValue={by} required />
        <Field label="Próxima revisión" name="review" type="date" required />
        <Field label="Nueva entrega prevista" name="eta" type="date" required />
      </Form>
    </details>
  );
}
