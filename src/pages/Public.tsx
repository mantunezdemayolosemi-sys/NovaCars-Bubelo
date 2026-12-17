import { RequestForm } from "./Request";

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
  ArrowDownRight,
  X,
} from "lucide-react";
import { studio } from "../components/studio.js";
import workshop from "../assets/taller.webp";
import photo from "../assets/diagnostico.jpg";
import { useApp } from "../context/app";
import { Brand, Chat, Missing } from "../components/UI";
import { points, type Service } from "../services";

import { ClientQuote } from "./Quotes";
function Studio() {
  useEffect(() => {
    const ctrl = new AbortController();
    void studio(ctrl.signal).catch(() => {
      const canvas = document.querySelector("canvas");
      if (!ctrl.signal.aborted && canvas) {
        canvas.tabIndex = -1;
        canvas.closest(".stage")?.classList.add("fallback");
      }
    });
    return () => ctrl.abort();
  }, []);
  return (
    <div className="stage" role="group" aria-label="Del taller a la entrega">
      <div className="platform">
        <div className="beam" aria-hidden="true" />
        <canvas
          tabIndex={0}
          aria-label="Vehículo en 3D. Usa las flechas para girar."
        />
      </div>
      <div className="turn">
        <div className="scenes">
          <button id="work" aria-pressed="false">
            <b>01</b>Reparación
          </button>
          <span className="track" aria-hidden="true">
            <i />
          </span>
          <button id="finish" aria-pressed="true">
            <b>02</b>Listo para entrega
          </button>
        </div>
        <div className="rotation">
          <Rotate3D aria-hidden="true" />
          <span>Vista 360°</span>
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
          <output id="deg" aria-live="off">
            000°
          </output>
        </div>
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
function About({ full = false }: { full?: boolean }) {
  const { db } = useApp();
  return (
    <>
      <section className="workshop">
        <div className="wrap workshop-inner">
          <div className="workshop-copy">
            <div className="eyebrow">El taller · Lima</div>
            {full ? <h1>Sobre nosotros</h1> : <h2>Sobre nosotros</h2>}
            <p>
              En {db.identity.name} nos especializamos en el diagnóstico,
              mantenimiento y reparación de vehículos de alta gama.
            </p>
            <p>
              Un ruido al frenar, una vibración en el volante o una luz en el
              tablero. Lo primero es escucharte para entender qué cambió en tu
              auto y en qué momento lo notas.
            </p>
            {full ? (
              <a href="#/evaluacion" className="btn gold">
                Solicitar cotización <ArrowUpRight />
              </a>
            ) : (
              <a href="#/sobre-nosotros" className="link">
                Conoce el taller <ArrowRight />
              </a>
            )}
          </div>
          <figure>
            <img
              src={workshop}
              width="1536"
              height="1024"
              loading={full ? "eager" : "lazy"}
              alt="Técnico inspeccionando el motor con una lámpara de mano"
            />
            <figcaption>Imagen ilustrativa</figcaption>
          </figure>
        </div>
      </section>
      {full && (
        <section className="wrap section workshop-detail">
          <h2>Tu auto, en detalle</h2>
          <div>
            <p>
              Desde el recojo en tu domicilio, registramos el kilometraje y el
              estado de tu vehículo. En el taller contrastamos lo que nos
              contaste con las pruebas de diagnóstico.
            </p>
            <p>
              Te explicamos qué encontramos, qué conviene atender primero y
              cuánto cuesta cada trabajo. Tú decides qué autorizar. Si surge
              algo más, volvemos a consultarte antes de continuar.
            </p>
            <a className="link" href="#/como-trabajamos">
              Cómo trabajamos <ArrowRight />
            </a>
          </div>
        </section>
      )}
    </>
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
              ["sobre-nosotros", "Sobre nosotros"],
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
          <Chat
            publicChat
            title="Hablar con un asesor"
            text="Hola, quisiera consultar sobre mi vehículo."
          />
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
              <div className="intro">
                <div className="eyebrow">Taller especializado · Lima</div>
                <h1>
                  Mecánica de
                  <br />
                  <span>alta gama.</span>
                </h1>
                <p>
                  Recogemos tu vehículo, te mostramos el diagnóstico y reparamos
                  solo lo que autorices.
                </p>
                <a className="btn gold" href="#/evaluacion">
                  Solicitar cotización <ArrowUpRight />
                </a>
              </div>
              <Studio />
              <a className="discover" href="#/servicios">
                <ArrowDownRight />
                Servicios del taller
              </a>
            </div>
          </section>
          <Services />
          <About />
          <Process />
        </>
      ) : section === "servicios" ? (
        <Services full />
      ) : section === "como-trabajamos" ? (
        <Process full />
      ) : section === "sobre-nosotros" ? (
        <About full />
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
