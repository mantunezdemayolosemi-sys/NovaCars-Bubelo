import { useChoice } from "../admin/Compare";

import {
  Banknote,
  Timer,
  MessagesSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  ClipboardCheck,
  Bell,
  CarFront,
  Wrench,
} from "lucide-react";
import { useApp, panel } from "../context/app";
import { canSell, reminderState, today, type Car } from "../services";
import { action, group, subject } from "../admin/flow";
import { day, New, Tabs, Vehicle } from "../admin/UI";
export function Dashboard() {
  const { db, role } = useApp(),
    [filter, F] = useChoice("filter", 0),
    [all, A] = useChoice("all", false);
  const tasks: {
    v: Car;
    name: string;
    due: string;
    text: string;
    to: string;
    fresh: boolean;
    Icon: typeof Bell;
  }[] = [];
  for (const c of db.cases) {
    const { text, due, to, fresh, open } = action(c, role);
    if (!open) continue;
    const Icon = c.order?.delay
      ? Timer
      : to.endsWith("cobros")
        ? Banknote
        : fresh
          ? MessagesSquare
          : !c.order
            ? FileText
            : group(c) === 4
              ? CarFront
              : to.endsWith("trabajo")
                ? Wrench
                : ClipboardCheck;
    tasks.push({ v: c.car, name: c.client.name, due, text, to, fresh, Icon });
  }
  if (canSell(role))
    for (const r of db.reminders) {
      const v = db.cars.find((v) => v.id === r.car),
        p = db.clients.find((p) => p.id === v?.owner);
      if (!v || !p?.contact) continue;
      const state = reminderState(db, r);
      if (state === "Pendiente de lectura" || state === "Vencida")
        tasks.push({
          v,
          name: p.name,
          due: r.date || today(),
          text:
            state === "Vencida"
              ? "Avisar mantenimiento"
              : "Actualizar kilometraje",
          to:
            state === "Vencida"
              ? panel("recordatorios?car=" + v.id)
              : panel("vehiculos/" + v.id),
          fresh: false,
          Icon: Bell,
        });
    }
  const now = today(),
    late = (d: string) => !!d && d < now;
  const rows = tasks
    .filter((x) => [true, x.due === now, late(x.due), x.fresh][filter])
    .sort(
      (a, b) =>
        (a.due || "9999").localeCompare(b.due || "9999") ||
        Number(b.fresh) - Number(a.fresh),
    );
  const recent = [...db.cases]
    .sort((a, b) =>
      (b.history[0]?.at || b.created).localeCompare(
        a.history[0]?.at || a.created,
      ),
    )
    .slice(0, 3);
  return (
    <>
      <div className="line pageTitle">
        <div>
          <h1>Pendientes</h1>
          <p>
            {new Date().toLocaleDateString("es-PE", {
              timeZone: "America/Lima",
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
        </div>
        <New />
      </div>
      {db.intake && (
        <a className="resume" href={panel("nuevo/continuar")}>
          <FileText />
          Continuar servicio guardado ·{" "}
          {db.intake.client.name || db.intake.car.plate || "Borrador"}
          <ChevronRight />
        </a>
      )}
      <Tabs
        names={["Todos", "Hoy", "Vencidos", "Nuevos"]}
        index={filter}
        change={(i) => {
          F(i);
          A(false);
        }}
      />
      <div>
        {rows
          .slice(0, all ? undefined : 5)
          .map(({ v, name, due: d, text, to, fresh, Icon }, i) => (
            <a className="task" href={to} key={to + i}>
              <span className={"taskicon " + (late(d) ? "late" : "")}>
                <Icon />
              </span>
              <span className="taskname">
                <b>{text}</b>
                <small>{name || "Sin nombre"}</small>
              </span>
              <Vehicle v={v} />
              <span
                className={
                  "priority " + (late(d) ? "late" : fresh ? "fresh" : "")
                }
              >
                <span>
                  {late(d)
                    ? "Vencido"
                    : fresh
                      ? "Nuevo"
                      : d === now
                        ? "Hoy"
                        : d
                          ? "Programado"
                          : "En curso"}
                </span>
                {d && d !== now && <small>{day(d)}</small>}
              </span>
              <ChevronRight />
            </a>
          ))}
        {!rows.length && (
          <p className="empty">Sin pendientes en este filtro.</p>
        )}
      </div>
      {rows.length > 5 && (
        <button className="more" onClick={() => A(!all)}>
          {all
            ? "Mostrar menos"
            : "Ver todos los pendientes (" + rows.length + ")"}
          {all ? <ChevronUp /> : <ChevronDown />}
        </button>
      )}
      {!!recent.length && (
        <section className="recent">
          <h2>Atenciones recientes</h2>
          <div>
            {recent.map((c) => (
              <a key={c.id} href={subject(c)}>
                <Vehicle v={c.car} />
                <ChevronRight />
              </a>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
