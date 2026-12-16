import "@fontsource/barlow-semi-condensed/latin-600.css";
import "@fontsource/barlow-semi-condensed/latin-700.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "../../../src/assets/switzer";
import "./preview.css";
import {
  createIcons,
  UserRound,
  Menu,
  ArrowUpRight,
  ArrowLeft,
  MessageCircle,
  Rotate3d,
  Pause,
  Play,
  ChevronRight,
  ChevronLeft,
  Plus,
  CalendarDays,
  LayoutDashboard,
  Inbox,
  Clock3,
  Users,
  Car,
  ClipboardList,
  Wallet,
  ChartNoAxesCombined,
  Bell,
  Settings,
  X,
  CircleAlert,
  Timer,
  FileText,
} from "lucide";
import { studio } from "./studio";
import { seed } from "../../../src/data/demo";
import { jobs } from "../../../src/services/model";
import { report } from "../../../src/services/reports";
import {
  balance,
  fmt,
  money,
  today,
  latest,
  finished,
} from "../../../src/utils/core";
import photo from "../../../src/assets/diagnostico.jpg";
const $ = (s) => document.querySelector(s);
const icons = {
  UserRound,
  Menu,
  ArrowUpRight,
  ArrowLeft,
  MessageCircle,
  Rotate3d,
  Pause,
  Play,
  ChevronRight,
  ChevronLeft,
  Plus,
  CalendarDays,
  LayoutDashboard,
  Inbox,
  Clock3,
  Users,
  Car,
  ClipboardList,
  Wallet,
  ChartNoAxesCombined,
  Bell,
  Settings,
  X,
  CircleAlert,
  Timer,
  FileText,
};
const refresh = () => createIcons({ icons });
document
  .querySelectorAll(".brand")
  .forEach((el) => el.append($("#identity").content.cloneNode(true)));
$("figure img").src = photo;
const db = seed(),
  list = jobs(db, "Administración");
const numbers = report({ db, role: "Administración" }, today(-29), today());
const active = list.filter((c) => !finished(c.order));
const waiting = db.cases.filter((c) => latest(c) && !latest(c).decision);
const ready = active.filter((c) => c.order.stage === "Lista para entregar");
const amounts = (v) => money(v).replace(/\.00$/, "");
const dialog = $("dialog");
function show(title, body) {
  $("dialog h2").textContent = title;
  $("dialog article").innerHTML = body;
  dialog.showModal();
}
const reference = (c) => c.order?.id || c.id;
function inspect(c) {
  const o = c.order,
    a = o?.delivery?.authorization;
  show(
    reference(c),
    `<h3>${c.car.brand} ${c.car.model} · ${c.car.plate}</h3><p>${c.client.name} · ${c.service.name}</p><p>${o?.stage || "Cotizada"}</p><p>${o?.final ? "Saldo " + money(balance(c)) : "Sin total final"}</p>${a ? `<hr><h3>Compromiso de pago</h3><p>${fmt(a.due)} · ${money(a.amount)}</p><p>${a.reason}</p><p>Autorizó ${a.by}</p>` : ""}${o?.delay ? "<p>" + o.delay.reason + " · " + o.delay.by + " · " + fmt(o.delay.review) + "</p>" : ""}`,
  );
}
function collection(title, values) {
  show(
    title,
    values.length
      ? values.map((v) => `<p>${v}</p>`).join("")
      : "<p>Sin registros en esta muestra.</p>",
  );
}
const name = (c) =>
  reference(c) +
  " · " +
  c.car.brand +
  " " +
  c.car.model +
  " · " +
  c.client.name;
const nav = [
  ["layout-dashboard", "Resumen"],
  ["inbox", "Solicitudes", db.cases.filter((c) => !c.order).map(name)],
  ["clock-3", "Pendientes", waiting.map(name)],
  ["users", "Clientes", db.clients.map((c) => c.name)],
  [
    "car",
    "Vehículos",
    db.cars.map((c) => c.plate + " · " + c.brand + " " + c.model),
  ],
  ["clipboard-list", "Órdenes", list.map(name)],
  [
    "wallet",
    "Cobros",
    numbers.movements
      .filter((m) => !m.cost)
      .map((m) => m.order + " · " + m.method + " · " + money(m.amount)),
  ],
  [
    "chart-no-axes-combined",
    "Reportes",
    [
      "Aprobado " + money(numbers.total),
      "Cobrado " + money(numbers.received),
      "Por cobrar " + money(numbers.pending),
    ],
  ],
  [
    "bell",
    "Recordatorios",
    db.reminders.map(
      (r) => r.service + " · " + (r.date ? fmt(r.date) : r.target + " km"),
    ),
  ],
  [
    "settings",
    "Configuración",
    [
      db.identity.name,
      "Pago completo obligatorio",
      "Excepciones desactivadas",
      "Vista preliminar de solo lectura",
    ],
  ],
];
for (const [icon, title, values] of nav) {
  const button = document.createElement("button");
  button.innerHTML = `<i data-lucide="${icon}"></i>${title}`;
  button.onclick = () => {
    closeMenus();
    if (values) collection(title, values);
    else window.scrollTo(0, 0);
  };
  $("#links").append(button);
}
for (const [label, total, records] of [
  ["Órdenes activas", active.length, active.map(name)],
  ["Por aprobar", waiting.length, waiting.map(name)],
  ["Listas para entregar", ready.length, ready.map(name)],
  ["Cobrado", amounts(numbers.received), nav[6][2]],
  [
    "Por cobrar",
    amounts(numbers.pending),
    numbers.balances.map(
      (x) => x.id + " · " + x.client + " · " + money(x.amount),
    ),
  ],
]) {
  const b = document.createElement("button");
  b.innerHTML = label + "<strong>" + total + "</strong>";
  b.onclick = () => collection(label, records);
  $("#stats").append(b);
}
const groups = [
  ["Coordinación y recojo", 0, 1],
  ["Recepción y diagnóstico", 2, 3],
  ["Confirmación final", 4],
  ["En trabajo y control", 5, 6],
  ["En espera", 9],
  ["Listas para entregar", 7],
];
import { stages } from "../../../src/services/model";
for (const [label, ...indices] of groups) {
  const group = active.filter((c) =>
    indices.some((i) => stages[i] === c.order.stage),
  );
  const b = document.createElement("button");
  b.innerHTML = `<span>${label}</span><div><i style="width:${(group.length / active.length) * 100}%"></i></div><b>${group.length}</b>`;
  b.onclick = () => collection(label, group.map(name));
  $("#chart").append(b);
}
const due = numbers.overdue[0],
  held = active.find((c) => c.order.delay);
for (const [icon, title, desc, c] of [
  [
    "circle-alert",
    "Compromiso vencido",
    due.id + " · " + money(due.amount),
    list.find((c) => c.order.id === due.id),
  ],
  [
    "timer",
    "Repuesto pendiente",
    name(held).split(" · ").slice(0, 2).join(" · "),
    held,
  ],
  [
    "file-text",
    "Aprobación pendiente",
    name(waiting[0]).split(" · ").slice(0, 2).join(" · "),
    waiting[0],
  ],
]) {
  const b = document.createElement("button");
  b.innerHTML = `<i data-lucide="${icon}"></i><span>${title}<code>${desc}</code></span><i data-lucide="chevron-right"></i>`;
  b.onclick = () => inspect(c);
  $("#warnings").append(b);
}
function rows(all = false) {
  $("#rows").innerHTML =
    '<div class="head"><span>Orden</span><span>Vehículo</span><span>Cliente</span><span>Estado</span><span>Saldo</span></div>';
  for (const c of list.slice(0, all ? undefined : 5)) {
    const b = document.createElement("button");
    b.innerHTML = `<code>${reference(c)}</code><span>${c.car.brand} ${c.car.model}<code>${c.car.plate}</code></span><span>${c.client.name}</span><span class="state s${stages.indexOf(c.order.stage)}">${c.order.stage}</span><b>${c.order.final ? money(balance(c)) : "—"}</b>`;
    b.onclick = () => inspect(c);
    $("#rows").append(b);
  }
  $("#all").innerHTML =
    (all ? "Ver menos" : "Ver todas") + ' <i data-lucide="arrow-up-right"></i>';
  $("#all").onclick = () => rows(!all);
  refresh();
}
rows();
function closeMenus() {
  document.querySelectorAll(".burger").forEach((b) => {
    b.parentElement.classList.remove("open");
    b.setAttribute("aria-expanded", "false");
  });
}
document
  .querySelectorAll(".burger")
  .forEach(
    (b) =>
      (b.onclick = () =>
        b.setAttribute(
          "aria-expanded",
          String(b.parentElement.classList.toggle("open")),
        )),
  );
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMenus();
});
document
  .querySelectorAll("a")
  .forEach((a) => a.addEventListener("click", closeMenus));
function route() {
  const panel = location.hash === "#panel";
  $("#home").hidden = panel;
  $("#board").hidden = !panel;
  document.title = (panel ? "Resumen" : "Inicio") + " · Bubelo · Propuesta";
  const section = ["#servicios", "#proceso"].includes(location.hash)
    ? $(location.hash)
    : null;
  if (section) section.scrollIntoView();
  else window.scrollTo(0, 0);
  closeMenus();
}
addEventListener("hashchange", route);
route();
$('[data-dialog="quote"]').onclick = () =>
  show(
    "Solicitar cotización",
    '<p>Vista previa del formulario · Solo datos ficticios.</p><label>Nombre<input placeholder="Nombre y apellido"></label><label>WhatsApp<input inputmode="tel" placeholder="+51"></label><label>Marca y modelo<input placeholder="BMW 320i"></label><label>Motivo<textarea placeholder="¿Qué necesitas revisar?"></textarea></label><p>Esta propuesta de diseño no registra solicitudes.</p>',
  );
$('[data-dialog="whatsapp"]').onclick = () =>
  show(
    "Hablar con un asesor",
    "<label>Mensaje de WhatsApp<textarea>Hola, tengo una consulta sobre mi auto. ¿Podrían orientarme?</textarea></label><p>Simulación sin envío de mensajes.</p>",
  );
studio().catch((err) => {
  $("canvas").tabIndex = -1;
  console.warn("Vista estática del vehículo", err);
});
