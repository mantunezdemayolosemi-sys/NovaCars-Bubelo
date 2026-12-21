import { useState, useRef, useEffect } from "react";
import {
  Plus,
  Search,
  X,
  ChevronRight,
  ArrowLeft,
  FileText,
  CarFront,
  UserRound,
} from "lucide-react";
import { type Car, type Case, canSell } from "../services";
import { useApp, panel, quote, go } from "../context/app";
import { today, fmt } from "../utils/core";
import { find, matchesService, normalize, subject, label } from "./flow";
import { Car as Illustration } from "./Car";
export const day = (s: string) =>
  s === today()
    ? "Hoy"
    : s === today(-1)
      ? "Ayer"
      : s === today(1)
        ? "Mañana"
        : s
          ? fmt(s).slice(0, 5)
          : "—";
export const initials = (s: string) =>
  s
    .split(" ")
    .map((t) => t[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
export function Picture({ v }: { v: Car }) {
  const model = v.model || "";
  return (
    <Illustration
      v={{
        kind: /^(Q|X|GL|CX|NX|RX|XC|Cayenne|Macan|Tiguan|RAV|Range)/i.test(
          model,
        )
          ? "suv"
          : /911|718|coup/i.test(model)
            ? "coupe"
            : "sedan",
        color:
          Array.from(v.plate || model).reduce(
            (a, b) => a + b.charCodeAt(0),
            0,
          ) % 6,
      }}
    />
  );
}
export function Vehicle({ v, client }: { v: Car; client?: string }) {
  return (
    <span className="vehicle">
      <Picture v={v} />
      <span>
        <b>
          {v.brand} {v.model || "Vehículo"}
        </b>
        <small>
          <span className="plate">{v.plate || "Sin placa"}</span>
          {client && " · " + client}
        </small>
      </span>
    </span>
  );
}
export function New({ client = "", car = "" }) {
  const { role, db } = useApp();
  if (!canSell(role)) return null;
  return (
    <a
      className="btn primary"
      href={panel("nuevo" + (client ? "/" + client + "/" + car : ""))}
      onClick={(e) => {
        if (
          db.intake &&
          !confirm(
            "Hay un servicio sin terminar. ¿Abrir otro sin modificar el borrador?",
          )
        )
          e.preventDefault();
      }}
    >
      <Plus /> Nuevo servicio
    </a>
  );
}
export function Back({ to = panel("servicios"), text = "Servicios" }) {
  return (
    <a className="back" href={to}>
      <ArrowLeft />
      {text}
    </a>
  );
}
export function Tabs({
  names,
  index,
  change,
  compact = false,
  caption = "Estado",
}: {
  names: string[];
  index: number;
  change: (i: number) => void;
  compact?: boolean;
  caption?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = ref.current?.querySelector<HTMLElement>("[aria-current]");
    if (t && ref.current)
      ref.current.scrollLeft = Math.max(t.offsetLeft - 70, 0);
  }, [index]);
  return (
    <>
      <div className={"tabline " + (compact ? "many" : "")}>
        <div ref={ref} className="tabs">
          {names.map((n, i) => (
            <button
              key={n}
              aria-current={index === i ? "page" : undefined}
              onClick={() => change(i)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      {compact && (
        <label className="compacttabs">
          <span>{caption}</span>
          <select
            aria-label={caption === "Estado" ? "Filtrar por estado" : caption}
            value={index}
            onChange={(e) => change(+e.target.value)}
          >
            {names.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
export function Look({
  q,
  set,
  placeholder = "Buscar por placa, cliente o teléfono",
}: {
  q: string;
  set: (s: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="lookup">
      <Search />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {q && (
        <button type="button" aria-label="Limpiar" onClick={() => set("")}>
          <X />
        </button>
      )}
    </div>
  );
}
export function Global() {
  const { db, path, role } = useApp(),
    [q, set] = useState(""),
    [mobile, toggle] = useState(false),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bind = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        toggle(false);
        set("");
      }
      if (
        e.key === "/" &&
        !/INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault();
        toggle(true);
        requestAnimationFrame(() =>
          ref.current?.querySelector("input")?.focus(),
        );
      }
    };
    const doc = ref.current!.ownerDocument;
    doc.addEventListener("keydown", bind);
    return () => doc.removeEventListener("keydown", bind);
  }, []);
  const sell = canSell(role),
    results = q ? db.cases.filter((c) => matchesService(c, q)) : [],
    people =
      sell && q ? db.clients.filter((c) => find(q, c.name, c.phone)) : [],
    cars =
      sell && q
        ? db.cars.filter((v) => find(q, v.plate, v.brand + " " + v.model))
        : [];
  const target = (c: Case) =>
    sell && normalize(q).startsWith("cot") && c.quotes.length
      ? quote(
          c.id,
          String(
            c.quotes.find((v) => find(q, "COT-" + c.id + "-V" + v.number))
              ?.number || "",
          ),
        )
      : subject(c);
  const clear = () => {
    set("");
    toggle(false);
  };
  return (
    <div
      className={
        "global " + (mobile ? "expanded " : "") + (!path[1] ? "homepage" : "")
      }
      ref={ref}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) clear();
      }}
    >
      <button
        className="mobileSearch"
        aria-label="Buscar"
        onClick={() => {
          toggle(true);
          requestAnimationFrame(() =>
            ref.current?.querySelector("input")?.focus(),
          );
        }}
      >
        <Search />
      </button>
      <div className="searchbox">
        <Look
          q={q}
          set={set}
          placeholder={
            sell
              ? "Placa, cliente, teléfono, servicio o cotización"
              : "Buscar placa, cliente o servicio"
          }
        />
        {!q && <kbd>/</kbd>}
        {mobile && <button onClick={clear}>Cerrar</button>}
        {q.trim() && (
          <div
            className="results"
            onMouseDown={(e) => e.preventDefault()}
            onClick={clear}
          >
            {!results.length && !people.length && !cars.length && (
              <p className="empty">Sin coincidencias. Prueba otra placa.</p>
            )}
            {results.slice(0, 4).map((c) => (
              <a key={c.id} href={target(c)}>
                <FileText />
                <Vehicle v={c.car} client={c.client.name} />
                <span>
                  {c.order?.id || c.id}
                  <small>{label(c)}</small>
                </span>
                <ChevronRight />
              </a>
            ))}
            {results.length > 4 && (
              <button
                onClick={() =>
                  go(panel("servicios?q=" + encodeURIComponent(q)))
                }
              >
                Ver {results.length} servicios <ChevronRight />
              </button>
            )}
            {people.slice(0, 4).map((p) => (
              <a key={p.id} href={panel("clientes/" + p.id)}>
                <UserRound />
                {p.name}
                <small>{p.phone}</small>
                <ChevronRight />
              </a>
            ))}
            {cars.slice(0, 4).map((v) => (
              <a key={v.id} href={panel("vehiculos/" + v.id)}>
                <CarFront />
                {v.brand} {v.model} · {v.plate}
                <ChevronRight />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
