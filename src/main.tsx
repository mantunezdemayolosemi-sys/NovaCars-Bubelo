import { Global, initials } from "./admin/UI";
import { Compare } from "./admin/Compare";
import { Services } from "./admin/Services";
import { NewService } from "./admin/NewService";
import { Clients } from "./admin/Clients";
import { CaseHeader } from "./admin/CaseHeader";
import { api } from "./services/api";
import { LogOut, PanelsTopLeft, Building2, ShieldCheck } from "lucide-react";
import { Finance } from "./admin/Finance";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Users,
  Wrench,
  Wallet,
  ChevronDown,
  Settings as Cog,
  UserRound,
} from "lucide-react";
import { canPay, canSell } from "./services";
import { Provider, useApp, panel } from "./context/app";
import { Brand, Missing } from "./components/UI";
import { Account, Login, Team } from "./pages/Access";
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
import "./assets/console.css";
function App() {
  const { role, path, by, db, notify } = useApp(),
    [open, toggle] = useState(false);
  const sell = canSell(role),
    admin = role === "Administración";
  const routes = [
    ["", "Inicio", Dashboard, true],
    ["servicios", "Servicios", Services, true],
    ["nuevo", "Nuevo servicio", NewService, sell],
    ["finanzas", "Finanzas", Finance, canPay(role)],
    ["acceso", "Mi cuenta", Account, true],
    ["personal", "Personal", Team, admin],
    ["solicitudes", "Solicitudes", Leads, sell],
    ["pendientes", "Pendientes", Leads, sell],
    ["cotizaciones", "Cotizaciones", QuoteList, sell],
    ["ordenes", "Órdenes", Orders, true],
    ["checklist", "Checklist", Orders, role !== "Caja"],
    ["clientes", "Lista de clientes", Clients, sell],
    ["vehiculos", "Vehículos", Directory, sell],
    ["recordatorios", "Recordatorios", Reminders, sell],
    ["cobros", "Cobros y costos", Reports, canPay(role)],
    ["reportes", "Reportes", Reports, admin],
    ["configuracion", "Configuración", Settings, admin],
  ] as const;

  const section = path[1] || "",
    current = routes.find((r) => r[0] === section),
    Page = current?.[2];
  const active = ["vehiculos", "recordatorios"].includes(section)
    ? "clientes"
    : ["cobros", "reportes"].includes(section)
      ? "finanzas"
      : [
            "solicitudes",
            "pendientes",
            "cotizaciones",
            "ordenes",
            "checklist",
            "nuevo",
          ].includes(section)
        ? "servicios"
        : section;
  const menu = [
    ["", "Inicio", House, true],
    ["servicios", "Servicios", Wrench, true],
    ["clientes", "Clientes", Users, sell],
    ["finanzas", "Finanzas", Wallet, canPay(role)],
  ] as const;
  const own = ["", "servicios", "clientes", "nuevo", "finanzas"].includes(
    section,
  );
  const contextual = ["servicios", "clientes", "nuevo"].includes(section);
  const id = path[2],
    c =
      current?.[3] &&
      id &&
      ["solicitudes", "cotizaciones", "ordenes", "checklist"].includes(section)
        ? db.cases.find((a) =>
            ["ordenes", "checklist"].includes(section)
              ? a.order?.id === id
              : a.id === id,
          )
        : null;
  const content =
    Page && current?.[3] ? (
      <Page />
    ) : (
      <Missing
        message={
          Page
            ? "Tu perfil no tiene acceso a esta sección"
            : "Sección inexistente"
        }
      />
    );
  return (
    <div className={"bb " + (section || "inicio")}>
      <aside>
        <Brand home={panel()} />
        <nav id="main-menu" aria-label="Panel del taller">
          {menu.map(
            ([k, n, I, ok]) =>
              ok && (
                <a
                  key={k}
                  href={panel(k)}
                  aria-current={active === k ? "page" : undefined}
                >
                  <I />
                  {n}
                </a>
              ),
          )}
        </nav>
        <div className="preview">
          <span />
          Modo demostración
        </div>
      </aside>
      <section className="workspace">
        <header>
          {contextual ? (
            <div className="location">{current?.[1]}</div>
          ) : (
            <Global />
          )}
          <div
            className="profile"
            onKeyDown={(e) => e.key === "Escape" && toggle(false)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
            }}
          >
            <button
              aria-label="Perfil de administración"
              aria-expanded={open}
              onMouseDown={(e) => e.currentTarget.focus()}
              onClick={() => toggle(!open)}
            >
              <span className="avatar">{initials(by)}</span>
              <span>
                {by}
                <small>{role}</small>
              </span>
              <ChevronDown />
            </button>
            {open && (
              <div
                className="popover"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle(false)}
              >
                <a href={panel("acceso")}>
                  <UserRound />
                  Mi cuenta
                </a>
                {admin && (
                  <>
                    <a href={panel("configuracion")}>
                      <Cog />
                      Configuración
                    </a>
                    <a href={panel("personal")}>
                      <ShieldCheck />
                      Personal y permisos
                    </a>
                    <a href={panel("configuracion?empresa=1")}>
                      <Building2 />
                      Personalización de la empresa
                    </a>
                  </>
                )}
                {admin && !compare && (
                  <a href={"/admin?comparar=1" + location.hash}>
                    <PanelsTopLeft />
                    Comparar escritorio y celular
                  </a>
                )}
                <button
                  onClick={async () => {
                    try {
                      await api("staff/logout");
                      history.replaceState(null, "", "/admin");
                      location.reload();
                    } catch {
                      notify("No se pudo cerrar sesión. Inténtalo de nuevo.");
                    }
                  }}
                >
                  <LogOut />
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </header>
        <main tabIndex={-1}>
          {c && <CaseHeader c={c} />}
          {own ? content : <div className="legacy">{content}</div>}
        </main>
      </section>
    </div>
  );
}
const compare = new URLSearchParams(location.search).get("comparar") === "1";
createRoot(document.getElementById("root")!).render(
  <Provider login={<Login />}>
    {compare ? (
      <Compare>
        <App />
      </Compare>
    ) : (
      <App />
    )}
  </Provider>,
);
