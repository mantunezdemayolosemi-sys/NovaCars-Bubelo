import { ArrowUpRight, CalendarDays, ChevronRight } from "lucide-react";
import { useApp, panel, order } from "../context/app";
import { report, today } from "../services";
import { money, fmt } from "../utils/core";
import { Reports } from "../pages/Reports";
import { Tabs } from "./UI";
import { useChoice } from "./Compare";

export function Finance() {
  const { db, role } = useApp(),
    now = today(),
    [tab, T] = useChoice("finance", 0),
    [period, P] = useChoice("period", "Mes"),
    [range, R] = useChoice("range", [today(-29), now]),
    [limit, N] = useChoice("limit", 20);
  const start =
    period === "Día"
      ? now
      : period === "Semana"
        ? today(-6)
        : period === "Mes"
          ? now.slice(0, 7) + "-01"
          : period === "Año"
            ? now.slice(0, 4) + "-01-01"
            : range[0];
  const end = period === "Rango" ? range[1] : now;
  const names = [
    "Resumen",
    "Movimientos",
    "Saldos pendientes",
    ...(role === "Administración" ? ["Reportes"] : []),
  ];
  const valid = start && end && start <= end && end <= now;
  const data = valid ? report({ db, role }, start, end) : null;
  const previous = (offset: number) =>
    new Date(Date.parse(start) - 86400000 * offset).toISOString().slice(0, 10);
  const prev = data
    ? report(
        { db, role },
        previous(1 + (Date.parse(end) - Date.parse(start)) / 86400000),
        previous(1),
      ).received
    : 0;
  const count = new Set(
    data?.movements.filter((m) => !m.cost && m.amount > 0).map((m) => m.order),
  ).size;
  const methods = new Map<string, number>();
  for (const m of data?.movements || [])
    if (!m.cost) methods.set(m.method, (methods.get(m.method) || 0) + m.amount);
  const size = tab === 1 ? data?.movements.length : data?.balances.length;
  function breakdown(title: string, rows: [string, number][]) {
    return (
      <div>
        <h2>{title}</h2>
        {rows
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => (
            <div className="breakdown" key={k}>
              <div className="line">
                {k}
                <b>{money(v)}</b>
              </div>
              <progress
                max={Math.max(data?.received || 0, 1)}
                value={Math.max(0, v)}
              />
            </div>
          ))}
        {!rows.length && <p className="empty">Sin cobros en el período.</p>}
      </div>
    );
  }
  return (
    <>
      <div className="line pageTitle">
        <h1>Finanzas</h1>
        <label className="field">
          <select
            aria-label="Período"
            value={period}
            onChange={(e) => P(e.target.value)}
          >
            {["Día", "Semana", "Mes", "Año", "Rango"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      {period === "Rango" && (
        <div className="buttons">
          <label className="field">
            Desde
            <input
              type="date"
              value={start}
              max={end}
              onChange={(e) => R([e.target.value, end])}
            />
          </label>
          <label className="field">
            Hasta
            <input
              type="date"
              value={end}
              min={start}
              max={now}
              onChange={(e) => R([start, e.target.value])}
            />
          </label>
        </div>
      )}
      <Tabs names={names} index={tab} change={T} />
      {!data ? (
        <p role="alert">Comprueba el rango de fechas.</p>
      ) : (
        <>
          {tab !== 3 && (
            <div className="line">
              <p className="period">
                <CalendarDays />
                {tab === 2 ? "Pendiente al " : fmt(start) + " — "}
                {fmt(end)}
              </p>
              {tab > 0 && (
                <a className="back" href={panel("cobros/registrar")}>
                  Registrar un cobro
                </a>
              )}
            </div>
          )}
          {!tab && (
            <>
              <div className="stats">
                <div>
                  <span>Ingresos cobrados</span>
                  <strong>{money(data.received)}</strong>
                  <small>
                    {prev
                      ? ((data.received / prev - 1) * 100).toFixed(1) +
                        " % vs. período anterior"
                      : "Sin cobros previos"}
                  </small>
                </div>
                <button onClick={() => T(2)}>
                  <span>
                    Pendiente de cobro <ArrowUpRight />
                  </span>
                  <strong>{money(data.pending)}</strong>
                  <small>{data.balances.length} servicios con saldo</small>
                </button>
                <div>
                  <span>Ticket promedio</span>
                  <strong>
                    {money(count ? Math.round(data.received / count) : 0)}
                  </strong>
                  <small>Por servicio con cobros</small>
                </div>
              </div>
              <Chart end={end} />
              <div className="split charts">
                {breakdown("Métodos de pago", [...methods])}
                {breakdown("Ingresos por servicio", data.byService)}
              </div>
            </>
          )}
          {tab === 1 &&
            [...data.movements]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, limit)
              .map((m) => (
                <a className="pick" key={m.id} href={order(m.order, "cobros")}>
                  <span>
                    {m.service}
                    <small>
                      {fmt(m.date)} · {m.order} · {m.cost ? "Costo" : m.method}
                    </small>
                  </span>
                  <b>
                    {m.cost ? "− " : ""}
                    {money(m.amount)}
                  </b>
                  <ChevronRight />
                </a>
              ))}
          {tab === 2 &&
            [...data.balances]
              .sort((a, b) => Number(b.overdue) - Number(a.overdue))
              .slice(0, limit)
              .map((b) => (
                <a className="pick" href={order(b.id, "cobros")} key={b.id}>
                  <span>
                    {b.client}
                    <small className={b.overdue ? "late" : ""}>
                      {b.id} ·{" "}
                      {b.overdue
                        ? "Compromiso vencido"
                        : b.authorization
                          ? "Vence"
                          : "Por cobrar"}{" "}
                      {b.authorization && fmt(b.authorization.due)}
                    </small>
                  </span>
                  <b>{money(b.amount)}</b>
                  <ChevronRight />
                </a>
              ))}
          {(tab === 1 || tab === 2) &&
            (!size ? (
              <p className="empty">Sin registros en el período.</p>
            ) : (
              size > limit && (
                <button className="more" onClick={() => N(limit + 20)}>
                  Ver más
                </button>
              )
            ))}
          {tab === 3 && role === "Administración" && (
            <div className="legacy">
              <Reports
                embedded={{
                  start,
                  end,
                  change: (a, b) => {
                    P("Rango");
                    R([a, b]);
                  },
                }}
              />
            </div>
          )}
        </>
      )}
    </>
  );
}
function Chart({ end }: { end: string }) {
  const { db, role } = useApp(),
    [selected, I] = useChoice("month", 11);
  const cells = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(end + "T12:00");
    d.setDate(1);
    d.setMonth(d.getMonth() - 11 + i);
    const key =
      d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    return {
      key,
      name: d.toLocaleDateString("es", { month: "short" }).slice(0, 3),
      amount: 0,
    };
  });
  const totals = new Map(
    report({ db, role }, cells[0].key + "-01", end).monthly,
  );
  for (const c of cells) c.amount = totals.get(c.key) || 0;
  const max = Math.max(1, ...cells.map((c) => c.amount)),
    current = cells[selected];
  return (
    <div className="chart">
      <div className="line">
        <h2>Ingresos mensuales</h2>
        <b aria-live="polite">
          {current.name} {current.key.slice(0, 4)} · {money(current.amount)}
        </b>
      </div>
      <div className="plot">
        {cells.map((c, i) => (
          <button
            key={c.key}
            aria-label={c.key + " · " + money(c.amount)}
            onFocus={() => I(i)}
            onMouseEnter={() => I(i)}
            onClick={() => I(i)}
            aria-pressed={selected === i}
          >
            <span
              style={{ height: (Math.max(0, c.amount) / max) * 92 + "%" }}
            />
            <small>{c.name}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
