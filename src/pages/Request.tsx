import { useState } from "react";
import { cmd } from "../services/commands";
import { useApp, panel, go, lead } from "../context/app";
import { Chat, Check, CopyText, Field, Form, Title } from "../components/UI";
import { clientData, carData, sources, message, type Case } from "../services";
import { today, uid } from "../utils/core";
export function RequestForm({ internal = false }: { internal?: boolean }) {
  const { db, params, by, save } = useApp();
  const [key] = useState(uid),
    [sent, set] = useState<Case>(),
    [number, setNumber] = useState(""),
    [asQuery, setAsQuery] = useState(
      internal && params.get("tipo") !== "solicitud",
    );
  const chosen = internal ? "guia" : params.get("s") || "guia";
  if (sent)
    return (
      <section className="wrap section narrow">
        <Title>Solicitud registrada</Title>
        <h2>{sent.id}</h2>
        <p>
          Guarda este código. Tu solicitud ya está registrada aunque cierres
          WhatsApp.
        </p>
        <div className="buttons">
          <Chat
            text={message(sent)}
            title="Continuar por WhatsApp"
            publicChat
          />
          <CopyText text={message(sent)} label="Copiar mensaje" />
        </div>
        <a className="link" href="#/">
          Volver al inicio
        </a>
      </section>
    );
  return (
    <section className={internal ? "" : "wrap section narrow"}>
      <Title back={internal ? panel("solicitudes") : "#/"}>
        {internal
          ? asQuery
            ? "Registrar consulta"
            : "Nueva solicitud"
          : "Solicitar cotización"}
      </Title>
      <p>
        Demo local. Usa datos ficticios. Guardaremos la solicitud para que el
        taller pueda contactarte.
      </p>
      <Form
        submit={
          internal
            ? asQuery
              ? "Registrar consulta"
              : "Crear solicitud"
            : "Enviar solicitud"
        }
        onSave={(f) =>
          save(
            () =>
              cmd(
                "register",
                {
                  key,
                  client: {
                    ...clientData(),
                    name: f.name,
                    phone: f.phone,
                    source: f.source,
                    email: f.email,
                  },
                  car: {
                    ...carData(),
                    brand: f.brand,
                    model: f.model,
                    year: f.year,
                    plate: f.plate,
                  },
                  service: db.services.find((s) => s.id === f.service)!,
                  reason: f.reason,
                  description: f.description,
                  owner: f.owner || "Lucía",
                  next: f.next || today(),
                  step: f.step || "Confirmar contacto",
                  pickup: !!f.pickup,
                },
                asQuery,
              ),
            (c) => (internal ? go(lead(c.id)) : set(c)),
            undefined,
            internal ? undefined : "Solicitud recibida",
          )
        }
      >
        {internal && (
          <Check
            name="request"
            checked={!asQuery}
            onChange={(e) => setAsQuery(!e.target.checked)}
          >
            Crear directamente una solicitud
          </Check>
        )}
        <Field
          label="WhatsApp"
          type="tel"
          required
          name="phone"
          pattern="[+0-9 \(\)\-]{9,20}"
          placeholder="000 000 001"
          onChange={(e) =>
            setNumber(e.target.value.replace(/\D/g, "").slice(-9))
          }
        />
        <Field label="Nombre" name="name" required={!asQuery} />
        {internal &&
          number.length === 9 &&
          db.clients
            .filter((c) => c.phone === number)
            .map((c) => (
              <a key={c.id} className="link" href={panel("clientes/" + c.id)}>
                Ficha existente · {c.name}
              </a>
            ))}
        <Field label="Marca" name="brand" required={!asQuery} />
        <Field label="Modelo" name="model" required={!asQuery} />
        <label>
          Servicio
          <select name="service" defaultValue={chosen}>
            {db.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Motivo"
          name="reason"
          required
          placeholder="Ej. Ruido al frenar"
        />
        <Field label="Placa (opcional)" name="plate" />
        <Field
          label="Año (opcional)"
          name="year"
          type="number"
          min="1900"
          max="2100"
        />
        <Field label="Correo (opcional)" name="email" type="email" />
        <Field
          label="¿Cómo nos conociste? (opcional)"
          name="source"
          options={sources}
        />
        <label className="span">
          {internal ? "Resumen" : "Descripción (opcional)"}
          <textarea name="description" required={internal} />
        </label>
        <Check name="pickup">Solicitar recojo a domicilio</Check>
        {internal && (
          <>
            <Field
              label="Responsable"
              name="owner"
              defaultValue={by}
              required
            />
            <Field label="Próximo paso" name="step" required />
            <Field
              label="Seguimiento"
              name="next"
              type="date"
              defaultValue={today()}
              required
            />
          </>
        )}
      </Form>
      {!internal && (
        <Chat
          title="Hablar con un asesor"
          publicChat
          text="Hola, tengo una consulta sobre mi auto. ¿Podrían orientarme?"
        />
      )}
    </section>
  );
}
