import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  MessagesSquare,
  Users,
  Wrench,
  Wallet,
  ChevronDown,
  Settings as Cog,
  ArrowLeft,
  UserRound,
  Menu,
  X,
  ArrowRight,
} from "lucide-react";
import { actors, canPay, canSell, roles } from "./services";
import { Provider, useApp, panel } from "./context/app";
import { Brand, Missing } from "./components/UI";
import { Public } from "./pages/Public";
import { Dashboard } from "./pages/Dashboard";
import { Reports } from "./pages/Reports";
import { Leads, Directory } from "./pages/Sales";
import { QuoteList } from "./pages/Quotes";
import { Orders } from "./pages/Orders";
import { Reminders, Settings } from "./pages/Admin";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./assets/switzer";
import "./assets/app.css";
import "./assets/panel.css";
function App() {
  const { role, path, select, by } = useApp(),
    [open, toggle] = useState(false);
  const sell = canSell(role),
    admin = role === "Administración";
  const routes = [
    ["", "Inicio", Dashboard, true],
    ["solicitudes", "Solicitudes", Leads, sell],
    ["pendientes", "Pendientes", Leads, sell],
    ["cotizaciones", "Cotizaciones", QuoteList, sell],
    ["ordenes", "Órdenes", Orders, true],
    ["checklist", "Checklist", Orders, role !== "Caja"],
    ["clientes", "Lista de clientes", Directory, sell],
    ["vehiculos", "Vehículos", Directory, sell],
    ["recordatorios", "Recordatorios", Reminders, sell],
    ["cobros", "Cobros y costos", Reports, canPay(role)],
    ["reportes", "Reportes", Reports, admin],
    ["configuracion", "Configuración", Settings, admin],
  ] as const;
  const groups = [
    ["Atención", MessagesSquare, ["solicitudes", "cotizaciones", "pendientes"]],
    ["Taller", Wrench, ["ordenes", "checklist"]],
    ["Clientes", Users, ["clientes", "vehiculos", "recordatorios"]],
    ["Caja", Wallet, ["cobros", "reportes"]],
  ] as const;
  const section = path[1] || "",
    current = routes.find(([id]) => section === id),
    Page = current?.[2];
  const [expanded, expand] = useState<string | undefined>(
    () => groups.find(([, , ids]) => ids.some((id) => id === section))?.[0],
  );
  const active = (id: string) =>
    id === section ? ("page" as const) : undefined;
  if (path[0] !== "panel") return <Public />;
  if (section === "acceso")
    return (
      <main tabIndex={-1} className="wrap section narrow">
        <Brand />
        <h1>Acceso al panel</h1>
        <p>Modo demostración · Perfiles simulados en este navegador.</p>
        {roles.map((r, i) => (
          <button className="record" key={r} onClick={() => select(r)}>
            <b>{r}</b>
            <span>
              {
                [
                  "Gestión completa",
                  "Atención y cotizaciones",
                  "Evaluación y checklist",
                  "Cobros y costos",
                ][i]
              }
            </span>
            <span>{actors[r]}</span>
            <ArrowRight />
          </button>
        ))}
      </main>
    );
  return (
    <div className="panel">
      <aside
        className={open ? "show" : ""}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            toggle(false);
            document.getElementById("menu-toggle")?.focus();
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
        }}
      >
        <Brand home={panel()} />
        <button
          id="menu-toggle"
          className="burger"
          aria-controls="main-menu"
          aria-expanded={open}
          aria-label="Menú del panel"
          onClick={() => toggle(!open)}
        >
          {open ? <X /> : <Menu />} {open ? "Cerrar" : "Menú"}
        </button>
        <nav
          id="main-menu"
          aria-label="Panel del taller"
          onClick={(e) => {
            if ((e.target as Element).closest("a")) toggle(false);
          }}
        >
          <a href={panel()} aria-current={active("")}>
            <House />
            Inicio
          </a>
          {groups.map(([name, Icon, ids]) => {
            const items = routes.filter(
              ([id, , , allowed]) => allowed && ids.some((n) => id === n),
            );
            if (!items.length) return null;
            if (items.length === 1)
              return (
                <a
                  key={name}
                  href={panel(items[0][0])}
                  aria-current={active(items[0][0])}
                >
                  <Icon />
                  {items[0][1]}
                </a>
              );
            const show = expanded === name;
            const key = "menu-" + ids[0];
            return (
              <div key={name} className="nav-group">
                <button
                  aria-controls={key}
                  aria-expanded={show}
                  onClick={() => expand(show ? undefined : name)}
                >
                  <Icon />
                  {name}
                  <ChevronDown />
                </button>
                <div id={key} hidden={!show}>
                  {items.map(([id, title]) => (
                    <a key={id} href={panel(id)} aria-current={active(id)}>
                      {title}
                    </a>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="nav-footer">
            {admin && (
              <a
                href={panel("configuracion")}
                aria-current={active("configuracion")}
              >
                <Cog />
                Configuración
              </a>
            )}
            <a href="#/">
              <ArrowLeft />
              Ir a la web
            </a>
          </div>
        </nav>
      </aside>
      <main className="desk" tabIndex={-1}>
        <div className="account line">
          {section && (
            <a href={panel()} className="link home-link">
              <House />
              Inicio
            </a>
          )}
          <span>Modo demostración</span>
          <a className="link" href={panel("acceso")}>
            <UserRound />
            {by} · {role}
          </a>
        </div>
        {Page && current?.[3] ? (
          <Page />
        ) : (
          <Missing
            message={
              Page
                ? "Tu perfil no tiene acceso a esta sección"
                : "Sección inexistente"
            }
          />
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <Provider>
    <App />
  </Provider>,
);
