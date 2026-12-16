import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Menu,
  Pause,
  Play,
  Rotate3D,
  UserRound,
  X,
} from "lucide-react";
import { studio } from "../components/studio.js";
import photo from "../assets/diagnostico.jpg";
import { useApp, panel, go, lead } from "../context/app";
import {
  Brand,
  Chat,
  Check,
  CopyText,
  Field,
  Form,
  Title,
  Missing,
} from "../components/UI";
import {
  register,
  clientData,
  carData,
  points,
  sources,
  message,
  type Case,
  type Service,
} from "../services";
import { today, uid } from "../utils/core";
import { ClientQuote } from "./Quotes";
function Studio() {
  useEffect(() => {
    const ctrl = new AbortController();
    void studio(ctrl.signal).catch(() => {
      const canvas = document.querySelector("canvas");
      if (canvas) canvas.tabIndex = -1;
    });
    return () => ctrl.abort();
  }, []);
  return (
    <div className="stage">
      <div className="platform">
        <canvas
          tabIndex={0}
          aria-label="Vehículo en 3D. Usa las flechas para girar."
        />
      </div>
      <div className="turn">
        <span>
          <Rotate3D /> Vista 360°
        </span>
        <div>
          <button id="prev" aria-label="Girar a la izquierda">
            <ChevronLeft />
          </button>
          <button id="motion" aria-label="Pausar giro">
            <Pause />
            <Play />
          </button>
          <button id="next" aria-label="Girar a la derecha">
            <ChevronRight />
          </button>
        </div>
        <output id="deg">000°</output>
      </div>
    </div>
  );
}
const steps = [
  [
    "Consulta y propuesta inicial",
    "Cuéntanos qué notas en tu vehículo. Revisamos tu solicitud contigo y preparamos una cotización antes de coordinar el recojo.",
  ],
  [
    "Recojo y evaluación",
    "Acordamos fecha y domicilio por WhatsApp. Registramos kilometraje, estado, llaves y pertenencias. Evaluamos la marcha y completamos las pruebas en el taller.",
  ],
  [
    "Diagnóstico y autorización",
    "Te explicamos los hallazgos. Puedes aceptar la propuesta, seleccionar trabajos o solicitar cambios. Confirmamos el total antes de empezar.",
  ],
  [
    "Control de calidad y entrega",
    "Revisamos los trabajos autorizados, te explicamos el resultado y coordinamos la entrega. El recojo y la devolución no generan un cargo adicional.",
  ],
];
function Actions({ service }: { service?: Service }) {
  return (
    <div className="actions">
      <div>
        <a
          className="btn gold"
          href={"#/evaluacion" + (service ? "?s=" + service.id : "")}
        >
          Solicitar cotización <ArrowUpRight />
        </a>
        <small>
          Déjanos los datos del vehículo para preparar tu presupuesto.
        </small>
      </div>
      <div>
        <Chat
          publicChat
          title="Hablar con un asesor"
          text={
            service
              ? "Hola, quisiera consultar sobre " + service.name + "."
              : "Hola, tengo una consulta sobre mi auto. ¿Podrían orientarme?"
          }
        />
        <small>Cuéntanos por WhatsApp qué le pasa a tu auto.</small>
      </div>
    </div>
  );
}
function Services({ full = false }: { full?: boolean }) {
  const { db } = useApp();
  return (
    <section className="wrap section">
      <div className="line">
        {full ? <h1>Servicios</h1> : <h2>Nuestros servicios</h2>}
        {!full && (
          <a className="link" href="#/servicios">
            Ver servicios <ArrowRight />
          </a>
        )}
      </div>
      <div className="catalog">
        <figure>
          <img src={photo} alt="Lectura de diagnóstico junto al motor" />
          <figcaption>Imagen ilustrativa</figcaption>
        </figure>
        <div>
          {db.services
            .filter((s) => full || s.id !== "guia")
            .map((s) => (
              <article key={s.id}>
                <h3>{s.name}</h3>
                <p>{s.detail}</p>
                {full ? (
                  <Actions service={s} />
                ) : (
                  <a className="link" href={"#/evaluacion?s=" + s.id}>
                    Cotizar servicio <ArrowUpRight />
                  </a>
                )}
              </article>
            ))}
        </div>
      </div>
    </section>
  );
}
function Process({ full = false }: { full?: boolean }) {
  return (
    <section className="wrap section">
      {full ? <h1>Cómo trabajamos</h1> : <h2>Cómo trabajamos</h2>}
      <div className="process">
        {steps.map(([name, text], i) => (
          <article key={name}>
            <code>0{i + 1}</code>
            <h3>{name}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
      <h2>Evaluación del vehículo</h2>
      <p>
        Adaptamos estas nueve pruebas al modelo de tu auto y documentamos los
        hallazgos relevantes.
      </p>
      <ol className="points">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
      {full ? (
        <Actions />
      ) : (
        <a className="link" href="#/como-trabajamos">
          Conocer el proceso <ArrowRight />
        </a>
      )}
    </section>
  );
}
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
        Modo demostración. Utiliza solo datos ficticios. Los registros se
        guardan únicamente en este navegador.
      </p>
      <Form
        submit={
          internal
            ? asQuery
              ? "Registrar consulta"
              : "Crear solicitud"
            : "Registrar solicitud y continuar por WhatsApp"
        }
        onSave={(f) =>
          save(
            (tx) =>
              register(
                tx,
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
            internal ? undefined : "Visitante",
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
export function Public() {
  const { path } = useApp(),
    [open, toggle] = useState(false);
  const section = path[0] || "inicio";
  if (section === "cotizacion") return <ClientQuote token={path[1]} />;
  return (
    <main className="site" tabIndex={-1}>
      <header>
        <div className="wrap top">
          <Brand />
          <nav className={open ? "show" : ""}>
            {[
              ["inicio", "Inicio"],
              ["servicios", "Servicios"],
              ["como-trabajamos", "Cómo trabajamos"],
            ].map(([id, name]) => (
              <a
                key={id}
                href={"#/" + id}
                onClick={() => toggle(false)}
                aria-current={section === id ? "page" : undefined}
              >
                {name}
              </a>
            ))}
          </nav>
          <a className="access" href={panel()}>
            <UserRound />
            Acceso al panel
          </a>
          <button
            className="burger"
            aria-label="Menú"
            aria-expanded={open}
            onClick={() => toggle(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {section === "inicio" ? (
        <>
          <section className="hero">
            <div className="wrap hero-inner">
              <h1>
                Evaluación y<br />
                reparación de
                <br /> vehículos de
                <br />
                <span>alta gama</span>
              </h1>
              <p>
                Coordinamos el recojo, documentamos el diagnóstico y revisamos
                contigo cada trabajo antes de empezar.
              </p>
              <Studio />
              <Actions />
            </div>
          </section>
          <Services />
          <Process />
        </>
      ) : section === "servicios" ? (
        <Services full />
      ) : section === "como-trabajamos" ? (
        <Process full />
      ) : section === "evaluacion" ? (
        <RequestForm />
      ) : (
        <div className="wrap section">
          <Missing to="#/" />
        </div>
      )}
      <footer>
        <div className="wrap line">
          <Brand />
          <span>
            Modelo 3D{" "}
            <a href="https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6">
              Ferrari 458 Italia de vicent091036
            </a>{" "}
            ·{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>{" "}
            · Materiales e iluminación adaptados.
          </span>
        </div>
      </footer>
    </main>
  );
}
