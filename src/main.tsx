import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Inbox,
  Clock3,
  Users,
  Car,
  ClipboardList,
  FileText,
  ClipboardCheck,
  Wallet,
  ChartNoAxesCombined,
  Bell,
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
import { Dashboard, Reports } from "./pages/Reports";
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
function App() {
  const { role, path, select, by } = useApp(),
    [open, toggle] = useState(false);
  if (path[0] !== "panel") return <Public />;
  const sell = canSell(role),
    admin = role === "Administración";
  const routes = [
    ["", "Resumen", LayoutDashboard, Dashboard, true],
    ["solicitudes", "Solicitudes", Inbox, Leads, sell],
    ["pendientes", "Pendientes", Clock3, Leads, sell],
    ["clientes", "Clientes", Users, Directory, sell],
    ["vehiculos", "Vehículos", Car, Directory, sell],
    ["cotizaciones", "Cotizaciones", FileText, QuoteList, sell],
    ["ordenes", "Órdenes", ClipboardList, Orders, true],
    ["checklist", "Checklist", ClipboardCheck, Orders, role !== "Caja"],
    ["cobros", "Cobros", Wallet, Reports, canPay(role)],
    ["reportes", "Reportes", ChartNoAxesCombined, Reports, admin],
    ["recordatorios", "Recordatorios", Bell, Reminders, sell],
    ["configuracion", "Configuración", Cog, Settings, admin],
  ] as const;
  const section = path[1] || "",
    current = routes.find(([id]) => section === id),
    Page = current?.[3];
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
      <aside className={open ? "show" : ""}>
        <Brand />
        <button
          className="burger"
          aria-expanded={open}
          aria-label="Menú del panel"
          onClick={() => toggle(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav>
          {routes.map(
            ([id, title, Icon, , allow]) =>
              allow && (
                <a
                  key={id}
                  aria-current={id === section ? "page" : undefined}
                  onClick={() => toggle(false)}
                  href={panel(id)}
                >
                  <Icon />
                  {title}
                </a>
              ),
          )}
          <a href="#/">
            <ArrowLeft />
            Volver al inicio
          </a>
        </nav>
      </aside>
      <main className="desk" tabIndex={-1}>
        <div className="account line">
          <span>Modo demostración</span>
          <a className="link" href={panel("acceso")}>
            <UserRound />
            {by} · {role}
          </a>
        </div>
        {Page && current?.[4] ? (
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
