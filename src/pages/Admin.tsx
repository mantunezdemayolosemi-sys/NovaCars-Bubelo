import { cmd } from "../services/commands";
import { useState, useEffect } from "react";
import { reminderState } from "../services";
import { today, fmt, uid } from "../utils/core";
import { useApp, panel } from "../context/app";
import {
  Title,
  Field,
  Check,
  Form,
  Log,
  Badge,
  Chat,
  Brand,
} from "../components/UI";
export function Reminders() {
  const { db, params, save } = useApp();
  return (
    <>
      <Title
        back={
          params.get("car")
            ? panel("vehiculos/" + params.get("car"))
            : panel("clientes")
        }
      >
        Mantenimientos y avisos
      </Title>
      <details className="block" open={!!params.get("car")}>
        <summary>Nueva recomendación</summary>
        <Form
          submit="Programar mantenimiento"
          onSave={(f) =>
            save(() =>
              cmd("recommend", {
                car: f.car,
                service: f.service,
                last: f.last,
                km: +f.km,
                date: f.date,
                target: +f.target,
              }),
            )
          }
        >
          <label>
            Vehículo
            <select name="car" defaultValue={params.get("car") || ""}>
              {db.cars.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.brand} {v.model} · {v.plate}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Servicio"
            name="service"
            options={db.services.map((s) => s.name)}
          />
          <Field
            label="Último mantenimiento"
            name="last"
            type="date"
            max={today()}
            required
          />
          <Field
            label="Kilometraje anterior"
            name="km"
            type="number"
            min={0}
            required
          />
          <Field label="Próxima fecha" name="date" type="date" />
          <Field
            label="Próximo kilometraje"
            name="target"
            type="number"
            min={1}
          />
        </Form>
      </details>
      {db.reminders
        .filter((r) => !params.get("car") || params.get("car") === r.car)
        .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"))
        .map((r) => {
          const v = db.cars.find((a) => a.id === r.car)!,
            p = db.clients.find((a) => a.id === v.owner)!,
            state = reminderState(db, r);
          return (
            <section className="block" key={r.id}>
              <div className="line">
                <h3>
                  {p.name} · {v.brand} {v.model}
                </h3>
                <Badge warn={state === "Vencida"}>{state}</Badge>
              </div>
              <p>
                {r.service} · Último {fmt(r.last)} a los {r.km} km · Próximo{" "}
                {fmt(r.date)} {r.target ? " / " + r.target + " km" : ""}
              </p>
              <div className="buttons">
                <a className="link" href={panel("vehiculos/" + v.id)}>
                  Actualizar kilometraje
                </a>
                {r.sent ? (
                  <span>
                    {fmt(r.sent.at)} · {r.sent.by} · {r.sent.text}
                  </span>
                ) : p.contact ? (
                  <Chat
                    text={db.template
                      .replaceAll("{nombre}", p.name)
                      .replaceAll("{empresa}", db.identity.name)
                      .replaceAll("{vehiculo}", v.brand + " " + v.model)}
                    confirm={(msg) => cmd("registrarAviso", r.id, msg)}
                  />
                ) : (
                  <span>Avisos desactivados</span>
                )}
              </div>
            </section>
          );
        })}
    </>
  );
}
export function Settings() {
  const { db, save, reset, notify, params } = useApp(),
    [id, set] = useState(db.identity),
    [services, edit] = useState(() => structuredClone(db.services)),
    [text, change] = useState(db.template);
  useEffect(() => {
    if (params.get("plantillas"))
      requestAnimationFrame(() =>
        document.getElementById("templates")?.scrollIntoView(),
      );
  }, []);
  return (
    <>
      <Title
        actions={
          <a className="btn" href={panel("personal")}>
            Personal y permisos
          </a>
        }
      >
        {params.has("empresa")
          ? "Personalización de la empresa"
          : "Configuración"}
      </Title>
      <section className="block stack" hidden={!params.has("empresa")}>
        <h2>Identidad</h2>
        <div
          className="preview"
          style={
            {
              background: id.colors.ink,
              color: id.colors.paper,
              "--gold": id.colors.accent,
            } as React.CSSProperties
          }
        >
          <Brand identity={id} />
        </div>
        <div className="fields">
          <Field
            label="Nombre visible"
            value={id.name}
            onChange={(e) => set({ ...id, name: e.target.value })}
          />
          <Field
            type="file"
            label="Logo · PNG, JPEG o WebP de hasta 1 MB"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (
                file.size > 1048576 ||
                !["image/jpeg", "image/png", "image/webp"].includes(file.type)
              )
                return notify("Revisa el formato y tamaño del logo.");
              const r = new FileReader();
              r.onload = () =>
                set((old) => ({ ...old, logo: String(r.result) }));
              r.readAsDataURL(file);
            }}
          />
          {(["ink", "paper", "accent"] as const).map((k, i) => (
            <Field
              key={k}
              label={["Grafito", "Marfil", "Champán"][i]}
              type="color"
              value={id.colors[k]}
              onChange={(e) =>
                set({ ...id, colors: { ...id.colors, [k]: e.target.value } })
              }
            />
          ))}
        </div>
        <div className="buttons">
          <button
            className="btn"
            onClick={() => save(() => cmd("configureIdentity", id))}
          >
            Guardar identidad
          </button>
          <button className="link" onClick={() => set({ ...id, logo: "" })}>
            Quitar logo
          </button>
        </div>
      </section>
      {!params.has("empresa") && (
        <>
          {" "}
          <section className="block">
            <h2>Política de entrega</h2>
            <p>
              El pago completo es obligatorio. Solo Administración puede
              autorizar una excepción individual por el saldo vigente.
            </p>
            <Check
              name="exceptions"
              checked={db.allowExceptions}
              onChange={(e) => {
                const enabled = e.target.checked;
                void save(() => cmd("configureDelivery", enabled));
              }}
            >
              Habilitar excepciones con autorización administrativa
            </Check>
          </section>
          <section id="templates" className="block stack">
            <h2>Servicios y plantillas de checklist</h2>
            <p>
              Una tarea por línea. La revisión final es obligatoria para todas
              las órdenes.
            </p>
            {services.map((s, i) => (
              <div className="testrow" key={s.id}>
                <Field
                  label="Servicio"
                  value={s.name}
                  onChange={(e) =>
                    edit(
                      services.map((a, j) =>
                        i === j ? { ...s, name: e.target.value } : a,
                      ),
                    )
                  }
                />
                <label>
                  Descripción
                  <textarea
                    value={s.detail}
                    onChange={(e) =>
                      edit(
                        services.map((a, j) =>
                          i === j ? { ...s, detail: e.target.value } : a,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Tareas
                  <textarea
                    rows={4}
                    value={s.tasks.join("\n")}
                    onChange={(e) =>
                      edit(
                        services.map((a, j) =>
                          i === j
                            ? { ...s, tasks: e.target.value.split("\n") }
                            : a,
                        ),
                      )
                    }
                  />
                </label>
              </div>
            ))}
            <button
              className="link"
              onClick={() =>
                edit([
                  ...services,
                  { id: uid(), name: "", detail: "", tasks: [] },
                ])
              }
            >
              + Añadir servicio
            </button>
            <label>
              Aviso de mantenimiento
              <textarea value={text} onChange={(e) => change(e.target.value)} />
            </label>
            <button
              className="btn"
              onClick={() =>
                save(() => cmd("configureServices", services, text))
              }
            >
              Guardar plantillas
            </button>
          </section>
          <details className="block">
            <summary>Auditoría</summary>
            <Log
              events={[
                ...db.audit,
                ...db.cases.flatMap((c) =>
                  c.history.map((e) => ({ ...e, text: c.id + " · " + e.text })),
                ),
              ].sort((a, b) => b.at.localeCompare(a.at))}
            />
          </details>
          <button className="btn outline" onClick={reset}>
            Restaurar datos de demostración
          </button>
        </>
      )}
    </>
  );
}
