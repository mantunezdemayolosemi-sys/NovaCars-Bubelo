import { useChoice } from "../admin/Compare";

import {
  ChevronDown,
  ChevronRight,
  ArrowUpDown,
  Columns3,
  List,
  ArrowRight,
} from "lucide-react";
import { useApp, go, panel } from "../context/app";
import { type Case, canSell } from "../services";
import { stages, group, subject, action, label, matchesService } from "./flow";
import { Look, Vehicle, day, New, Tabs } from "./UI";
export function ServiceRow({ c }: { c: Case }) {
  const { role } = useApp(),
    a = action(c, role);
  return (
    <a className="srow" href={subject(c)}>
      <Vehicle v={c.car} />
      <span className="clientname">{c.client.name || "Sin nombre"}</span>
      <span className={"status g" + group(c)}>{label(c)}</span>
      <span className="step">{a.text}</span>
      <span className="when">
        {day(a.due || c.order?.delivery?.date.slice(0, 10) || c.created)}
      </span>
      <ChevronRight />
    </a>
  );
}
export function Services() {
  const { db, role, params } = useApp();
  const [q, Q] = useChoice("q", params.get("q") || ""),
    [sort, S] = useChoice("sort", "Más recientes"),
    [limit, N] = useChoice("limit", 12),
    [board, B] = useChoice("board", params.has("tablero")),
    [f, F] = useChoice("f", 0);
  const list = db.cases
    .filter((c) => (!f || group(c) === f) && matchesService(c, q))
    .map((c) => ({ c, a: action(c, role) }))
    .sort(({ c: x, a }, { c: y, a: b }) =>
      sort === "Más recientes"
        ? y.created.localeCompare(x.created)
        : sort === "Próxima fecha"
          ? (a.due || "9999").localeCompare(b.due || "9999")
          : x.client.name.localeCompare(y.client.name),
    );
  const more = (n: number) =>
    n > limit ? (
      <button className="more" onClick={() => N(limit + 12)}>
        Ver más ({n - limit})<ChevronDown />
      </button>
    ) : null;
  return (
    <>
      <div className="line pageTitle">
        <h1>Servicios</h1>
        <New />
      </div>
      <div className="tools">
        <Look q={q} set={Q} placeholder="Buscar servicio, placa o cliente" />
        <label className="sort">
          <ArrowUpDown />
          <select
            aria-label="Ordenar servicios"
            value={sort}
            onChange={(e) => S(e.target.value)}
          >
            {["Más recientes", "Próxima fecha", "Cliente"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <div className="switch">
          <button
            aria-label="Lista"
            aria-pressed={!board}
            onClick={() => B(false)}
          >
            <List />
            <span>Lista</span>
          </button>
          <button
            aria-label="Tablero"
            aria-pressed={board}
            onClick={() => B(true)}
          >
            <Columns3 />
            <span>Tablero</span>
          </button>
        </div>
      </div>
      <Tabs
        names={stages}
        index={f}
        change={(i) => {
          F(i);
          N(12);
        }}
        compact
      />
      {!list.length ? (
        <p className="empty">
          Sin resultados. Prueba con otra placa o cambia de estado.
        </p>
      ) : board ? (
        <div className={"board " + (f ? "single" : "")}>
          {stages.map((n, i) => {
            if (!i || (f && i !== f)) return null;
            const rows = list.filter(({ c }) => group(c) === i);
            return (
              <section key={n} className="lane">
                <h3>
                  {n}
                  <small>{rows.length}</small>
                </h3>
                {rows.slice(0, limit).map(({ c, a }) => (
                  <button key={c.id} onClick={() => go(subject(c))}>
                    <Vehicle v={c.car} />
                    <small>
                      {c.client.name} · {day(a.due || c.created)}
                    </small>
                    <span>
                      {a.text}
                      <ChevronRight />
                    </span>
                  </button>
                ))}
                {more(rows.length)}
              </section>
            );
          })}
        </div>
      ) : (
        <>
          <div className="srow tablehead">
            <span>Vehículo</span>
            <span>Cliente</span>
            <span>Estado</span>
            <span>Próxima acción</span>
            <span>Fecha</span>
          </div>
          {list.slice(0, limit).map(({ c }) => (
            <ServiceRow key={c.id} c={c} />
          ))}
          {more(list.length)}
        </>
      )}
      <details className="aux">
        <summary>Consultas y filtros avanzados</summary>
        {[
          [canSell(role), "solicitudes", "Solicitudes y consultas"],
          [canSell(role), "pendientes", "Seguimiento comercial"],
          [canSell(role), "cotizaciones", "Buscar por cotización"],
          [true, "ordenes", "Órdenes por estado técnico"],
          [role !== "Caja", "checklist", "Revisar checklist por orden"],
        ].map(
          ([ok, url, name]) =>
            ok && (
              <a key={String(url)} href={panel(String(url))}>
                {name}
                <ArrowRight />
              </a>
            ),
        )}
      </details>
    </>
  );
}
