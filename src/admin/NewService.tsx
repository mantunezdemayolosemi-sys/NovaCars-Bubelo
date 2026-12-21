import { useChoice } from "./Compare";
import { useState } from "react";
import {
  CheckCircle2,
  Plus,
  Save,
  UserPlus,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import { useApp, panel, go, quote } from "../context/app";
import {
  type Intake,
  clientData,
  carData,
  cmd,
  sources,
  today,
} from "../services";
import { uid, phone, plate } from "../utils/core";
import { find, subject, group } from "./flow";
import { Back, Vehicle, Look, initials } from "./UI";
export function NewService() {
  const { db, save, path } = useApp(),
    [q, Q] = useChoice("q", ""),
    [error, E] = useState("");
  const [d, D] = useChoice<Intake>("d", () => {
    if (path[2] === "continuar" && db.intake) return db.intake;
    const client = db.clients.find((p) => p.id === path[2]),
      car = db.cars.find((v) => v.owner === client?.id && v.id === path[3]);
    return {
      step: car ? 4 : client ? 3 : 1,
      client: client || clientData(),
      car: car || carData(),
      key: uid(),
      serviceId: "",
      reason: "",
      description: "",
      pickup: true,
      next: today(),
    };
  });
  const set = (x: Partial<Intake>) => {
    E("");
    D({ ...d, ...x });
  };
  const { client: p, car: v, step } = d,
    vehicles = db.cars.filter((a) => a.owner === p.id);
  const matches = db.cars.filter((a) =>
    find(q, a.plate, a.brand + " " + a.model),
  );
  const clients = db.clients.filter(
    (c) =>
      find(q, c.name, c.phone, c.email) ||
      matches.some((a) => a.owner === c.id),
  );
  const [fresh, create] = useChoice(
    "fresh",
    !vehicles.length || (!!v.brand && !v.id),
  );
  const titles = [
    "Buscar cliente o vehículo",
    "Datos del cliente",
    "Seleccionar vehículo",
    "Motivo del servicio",
    "Cotización inicial",
  ];
  const other = db.intake && db.intake.key !== d.key;
  function proceed() {
    if (step === 2 && !p.id) {
      if (!p.name.trim() || phone(p.phone).length < 9)
        return E("Revisa el nombre y teléfono.");
      if (db.clients.some((c) => phone(p.phone) === phone(c.phone)))
        return E(
          "El teléfono ya está registrado. Busca al cliente en el paso anterior.",
        );
    }
    if (step === 3 && fresh && !v.id) {
      if (!v.model.trim() || !v.brand.trim())
        return E("Elige un vehículo o completa la marca y el modelo.");
      if (v.plate && db.cars.some((a) => a.plate === plate(v.plate)))
        return E("Esa placa ya existe. Busca la ficha en el primer paso.");
    }
    if (step === 3 && !fresh && !v.id)
      return E("Selecciona un vehículo o registra otro.");
    if (step < 4) return set({ step: step + 1 });
    const active =
      v.id && db.cases.find((c) => c.car.id === v.id && group(c) < 5);
    if (
      active &&
      !confirm(
        "Ya existe una atención abierta para esta placa. ¿Crear un servicio distinto?",
      )
    )
      return;
    void save(
      () => cmd("startService", d),
      (c) => go(quote(c.id, "editar") + "?nuevo=1"),
      undefined,
      "Servicio registrado",
    );
  }
  return (
    <div className="wizard">
      <div className="line">
        <Back />
        {other ? (
          <a href={panel("nuevo/continuar")}>Retomar borrador</a>
        ) : (
          <button
            className="btn ghost"
            type="button"
            onClick={() =>
              save(
                () => cmd("saveIntake", d),
                () => go(panel()),
                undefined,
                "Borrador guardado",
              )
            }
          >
            <Save />
            Guardar y salir
          </button>
        )}
      </div>
      <h1>Nuevo servicio</h1>
      <div className="progress">
        {["Buscar", "Cliente", "Vehículo", "Motivo", "Cotización"].map(
          (n, i) => (
            <button
              key={n}
              type="button"
              disabled={i >= step}
              className={i < step ? "filled" : ""}
              onClick={() => set({ step: i + 1 })}
            >
              {i + 1}. {n}
            </button>
          ),
        )}
      </div>
      <form
        className="formbox"
        onSubmit={(e) => {
          e.preventDefault();
          if (step > 1) proceed();
        }}
      >
        <small>Paso {step} de 5</small>
        <h2>{titles[step - 1]}</h2>
        {step === 1 && (
          <>
            <Look
              q={q}
              set={Q}
              placeholder="Buscar placa, cliente o teléfono"
            />
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                create(true);
                set({ client: clientData(), car: carData(), step: 2 });
              }}
            >
              <UserPlus />
              Registrar nuevo cliente
            </button>
            <h3>{q ? "Coincidencias" : "Clientes recientes"}</h3>
            {clients
              .slice()
              .reverse()
              .slice(0, q ? 20 : 4)
              .map((c) => (
                <button
                  key={c.id}
                  className="pick"
                  type="button"
                  onClick={() => {
                    create(!db.cars.some((a) => a.owner === c.id));
                    set({
                      step: 2,
                      client: c,
                      car:
                        (q && matches.find((a) => a.owner === c.id)) ||
                        carData(),
                    });
                  }}
                >
                  <span className="avatar">{initials(c.name)}</span>
                  <span>
                    {c.name}
                    <small>{c.phone}</small>
                  </span>
                  <small>
                    {db.cars
                      .filter((a) => a.owner === c.id)
                      .map((a) => a.plate)
                      .join(" · ")}
                  </small>
                  <ChevronRight />
                </button>
              ))}
            {!clients.length && (
              <p>No hay coincidencias. Puedes registrar al cliente aquí.</p>
            )}
            <details>
              <summary>Solo tengo el teléfono y la consulta</summary>
              <a href={panel("solicitudes/nueva")}>
                Registrar consulta breve <ArrowRight />
              </a>
            </details>
          </>
        )}
        {step === 2 &&
          (p.id ? (
            <div className="contact">
              <span className="avatar">{initials(p.name)}</span>
              <div>
                <b>{p.name}</b>
                <small>
                  {p.phone} · {p.email || p.source}
                </small>
              </div>
            </div>
          ) : (
            <>
              {(["name", "phone", "email"] as const).map((k, i) => (
                <label className="field" key={k}>
                  {["Nombre y apellido", "Teléfono", "Correo (opcional)"][i]}
                  <input
                    type={["text", "tel", "email"][i]}
                    required={i !== 2}
                    value={p[k]}
                    onChange={(e) =>
                      set({ client: { ...p, [k]: e.target.value } })
                    }
                  />
                </label>
              ))}
              <label className="field">
                Procedencia (opcional)
                <select
                  value={p.source}
                  onChange={(e) =>
                    set({ client: { ...p, source: e.target.value } })
                  }
                >
                  {sources.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={p.contact}
                  onChange={(e) =>
                    set({ client: { ...p, contact: e.target.checked } })
                  }
                />
                Permitir avisos de mantenimiento
              </label>
            </>
          ))}
        {step > 2 && (
          <p>
            {p.name}
            {step > 3 && " · " + v.brand + " " + v.model + " · " + v.plate}
          </p>
        )}
        {step === 3 && (
          <>
            {vehicles.map((a) => (
              <button
                className={"pick " + (v.id === a.id ? "chosen" : "")}
                key={a.id}
                type="button"
                onClick={() => {
                  create(false);
                  set({ car: a });
                }}
              >
                <Vehicle v={a} />
                {v.id === a.id && <CheckCircle2 />}
              </button>
            ))}
            {fresh ? (
              (["brand", "model", "plate", "year"] as const).map((k, i) => (
                <label className="field" key={k}>
                  {["Marca", "Modelo", "Placa", "Año"][i]}
                  <input
                    required={i < 2}
                    value={v[k]}
                    onChange={(e) =>
                      set({ car: { ...v, [k]: e.target.value } })
                    }
                  />
                </label>
              ))
            ) : (
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  create(true);
                  set({ car: carData() });
                }}
              >
                <Plus />
                Registrar otro vehículo
              </button>
            )}
          </>
        )}
        {step === 4 && (
          <>
            <label className="field">
              Servicio solicitado
              <select
                required
                value={d.serviceId}
                onChange={(e) => set({ serviceId: e.target.value })}
              >
                <option value="">Seleccionar</option>
                {db.services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Motivo
              <input
                required
                value={d.reason}
                onChange={(e) => set({ reason: e.target.value })}
              />
            </label>
            <details>
              <summary>Detalles de atención</summary>
              <label className="field">
                Observaciones
                <textarea
                  value={d.description}
                  onChange={(e) => set({ description: e.target.value })}
                />
              </label>
              <label className="field">
                Fecha de seguimiento
                <input
                  type="date"
                  value={d.next}
                  onChange={(e) => set({ next: e.target.value })}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={d.pickup}
                  onChange={(e) => set({ pickup: e.target.checked })}
                />
                Solicita recojo
              </label>
            </details>
            {v.id &&
              db.cases
                .filter((c) => c.car.id === v.id && group(c) < 5)
                .map((c) => (
                  <a className="resume" key={c.id} href={subject(c)}>
                    Servicio abierto · {c.order?.id || c.id} <ChevronRight />
                  </a>
                ))}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {step > 1 && (
          <div className="actions">
            <button
              type="button"
              className="btn ghost"
              onClick={() => set({ step: step - 1 })}
            >
              Atrás
            </button>
            <button className="btn primary" type="submit">
              {step === 4 ? "Crear y cotizar" : "Continuar"} <ArrowRight />
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
