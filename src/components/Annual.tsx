import { useState } from "react";
import { useApp } from "../context/app";
import { report } from "../services";
import { money, today } from "../utils/core";
const months = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const metrics = {
  received: "Pagos recibidos",
  total: "Trabajos aprobados",
  pending: "Deuda pendiente",
};
export function Annual({
  start,
  end,
  range,
  service,
}: {
  start: string;
  end: string;
  range: (from: string, to: string) => void;
  service: string;
}) {
  const { db, role } = useApp();
  const date = today(),
    year = Number(end.slice(0, 4)) || Number(date.slice(0, 4));
  const [metric, pick] = useState<keyof typeof metrics>("received"),
    [hover, preview] = useState<number>();
  const years = new Set([
    year,
    Number(date.slice(0, 4)),
    Number(date.slice(0, 4)) - 1,
  ]);
  for (const c of db.cases)
    if (c.order) {
      if (c.order.approvedAt) years.add(Number(c.order.approvedAt.slice(0, 4)));
      for (const m of c.order.movements) years.add(Number(m.date.slice(0, 4)));
    }
  const series = months.map((name, i) => {
    const from = year + "-" + String(i + 1).padStart(2, "0") + "-01";
    const to = new Date(Date.UTC(year, i + 1, 0)).toISOString().slice(0, 10);
    const until = to > date ? date : to;
    const value =
      from > date ? null : report({ db, role }, from, until, service)[metric];
    return { from, to: until, name, value };
  });
  const peak = Math.max(1, ...series.map((v) => v.value || 0));
  const selected = series.findIndex((v) => v.from === start && v.to === end);
  const current = series[hover ?? selected];
  const yearEnd = year + "-12-31" > date ? date : year + "-12-31";
  const amount =
    metric === "pending"
      ? series.filter((v) => v.value !== null).at(-1)?.value || 0
      : series.reduce((s, v) => s + (v.value || 0), 0);
  const showYear = (y: number) =>
    range(y + "-01-01", y + "-12-31" > date ? date : y + "-12-31");
  return (
    <section className="annual">
      <div className="line">
        <h2>Evolución anual</h2>
        <div className="buttons">
          <select
            aria-label="Indicador"
            value={metric}
            onChange={(e) => pick(e.target.value as keyof typeof metrics)}
          >
            {Object.entries(metrics).map(([key, label]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Año"
            value={year}
            onChange={(e) => showYear(+e.target.value)}
          >
            {[...years]
              .filter((y) => y > 0 && y <= +date.slice(0, 4))
              .sort((a, b) => b - a)
              .map((y) => (
                <option key={y}>{y}</option>
              ))}
          </select>
        </div>
      </div>
      <div className="line chart-summary">
        <div aria-live="polite">
          <small>
            {current
              ? current.name + " de " + year
              : (metric === "pending"
                  ? "Al cierre del período"
                  : "Acumulado del año") +
                " · " +
                yearEnd.split("-").reverse().join("/")}
          </small>
          <strong>{money(current?.value ?? amount)}</strong>
        </div>
        <button
          className="link"
          onClick={() => {
            preview(undefined);
            showYear(year);
          }}
        >
          Ver año completo
        </button>
      </div>
      <div
        className="months"
        role="group"
        aria-label={metrics[metric] + " por mes"}
        onMouseLeave={() => preview(undefined)}
        key={year + metric + service}
      >
        {series.map(({ from, to, name, value }, i) => (
          <button
            key={from}
            aria-pressed={selected === i}
            className={hover === i ? "hover" : ""}
            disabled={value === null}
            aria-label={
              name + " · " + (value === null ? "Sin datos" : money(value))
            }
            onMouseEnter={() => {
              if (value !== null) preview(i);
            }}
            onFocus={() => preview(i)}
            onBlur={() => preview(undefined)}
            onClick={() => {
              preview(undefined);
              range(from, to);
            }}
          >
            <span>
              <i
                style={{
                  height: (100 * (value || 0)) / peak + "%",
                  animationDelay: i * 30 + "ms",
                }}
              />
            </span>
            <b>{name.slice(0, 3)}</b>
          </button>
        ))}
      </div>
      <small>
        Elige un mes para ver el detalle debajo.{" "}
        {metric === "pending"
          ? "La deuda se mide al final de cada mes y no se suma."
          : "La altura de cada barra representa el importe de ese mes."}
      </small>
    </section>
  );
}
