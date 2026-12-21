export const roles = [
  "Administración",
  "Recepción",
  "Técnico",
  "Caja",
] as const;
export type Role = (typeof roles)[number];
export const actors: Record<Role, string> = {
  Administración: "Andrea",
  Recepción: "Lucía",
  Técnico: "Sandro",
  Caja: "Diego",
};
export const sources = [
  "Sin dato",
  "Instagram",
  "Facebook",
  "TikTok",
  "Google",
  "Recomendación",
  "Otro",
];
export const methods = ["Transferencia", "Efectivo", "Yape", "Plin", "Otro"];
export const stages = [
  "Cotización inicial aceptada",
  "Recojo coordinado",
  "Recibida",
  "Evaluación en ruta y taller",
  "Confirmación final",
  "En trabajo",
  "Control de calidad",
  "Lista para entregar",
  "Entregada",
  "En espera",
  "Devolución pendiente",
  "Cancelada",
] as const;
export type Stage = (typeof stages)[number];
export type Identity = {
  name: string;
  logo: string;
  colors: { ink: string; paper: string; accent: string };
};
export type Client = {
  id: string;
  name: string;
  phone: string;
  email: string;
  source: string;
  contact: boolean;
};
export type Car = {
  id: string;
  owner: string;
  brand: string;
  model: string;
  plate: string;
  year: string;
  km: number;
  readAt: string;
};
export type Service = {
  id: string;
  name: string;
  detail: string;
  tasks: string[];
};
export type Item = { name: string; kind: string; qty: number; price: number };
export type Draft = {
  items: Item[];
  tax: string;
  rate: number;
  advisor: string;
  scope: string;
  notes: string;
  zones: string[];
  expires: string;
  term: string;
};
export type Decision = {
  status:
    "Aprobada" | "Rechazada" | "Cambios solicitados" | "Pendiente de revisión";
  selected: number[];
  ref: string;
  channel: string;
  by: string;
  at: string;
};
export type Quote = Draft & {
  number: number;
  token: string;
  date: string;
  identity: Identity;
  client: Client;
  car: Car;
  total: number;
  subtotal: number;
  decision?: Decision;
  sent?: string;
  initial: boolean;
};
export type Evidence = {
  note?: string;
  removed?: boolean;
  id: string;
  name: string;
  mime: string;
  at: string;
  by: string;
};
export type Receipt = {
  date: string;
  by: string;
  km: number;
  condition: string;
  keys: string;
  objects: string;
  reference: string;
  zones: string[];
  photos: Evidence[];
  pickupAt: string;
  pickupBy: string;
};
export type Check = {
  id: string;
  name: string;
  result: string;
  notes: string;
  reason: string;
  by: string;
};
export type Exam = {
  by: string;
  date: string;
  km: number;
  road: string;
  phase: string;
  checks: Check[];
  readings: string[];
  last: string;
  source: string;
  files: Evidence[];
  closed: boolean;
};
export type Task = {
  id: string;
  name: string;
  by: string;
  done: string;
  result: string;
  item?: boolean;
};
export type Delay = {
  reason: string;
  by: string;
  review: string;
  eta: string;
  previous: Stage;
  notified?: string;
};
export type Movement = {
  id: string;
  amount: number;
  date: string;
  method: string;
  ref: string;
  by: string;
  corrects?: string;
  cost?: boolean;
};
export type Authorization = {
  reason: string;
  amount: number;
  due: string;
  by: string;
  at: string;
};
export type Order = {
  techId?: number;
  authorization?: Authorization;
  id: string;
  stage: Stage;
  tech: string;
  tasks: Task[];
  appointment?: { date: string; place: string; status: string };
  receipt?: Receipt;
  exam: Exam;
  final?: number;
  approvedAt?: string;
  delay?: Delay;
  movements: Movement[];
  costsComplete: boolean;
  quality?: { date: string; by: string; notes: string };
  issue?: string;
  delivery?: {
    date: string;
    by: string;
    feedback: string;
    authorization?: Authorization;
  };
  reviewNeeded?: boolean;
};
export type Event = { at: string; by: string; text: string };
export type Case = {
  id: string;
  key: string;
  client: Client;
  car: Car;
  source: string;
  channel: string;
  service: Service;
  reason: string;
  description: string;
  pickup: boolean;
  created: string;
  owner: string;
  next: string;
  step: string;
  contacted: string;
  closed: string;
  query: boolean;
  linked?: string;
  parent?: string;
  history: Event[];
  quotes: Quote[];
  draft?: Draft;
  order?: Order;
  claim?: string;
};
export type Job = Case & { order: Order };
export type Reminder = {
  id: string;
  car: string;
  service: string;
  last: string;
  km: number;
  date: string;
  target: number;
  created: string;
  sent?: Event;
};
export type Intake = {
  key: string;
  step: number;
  client: Client;
  car: Car;
  serviceId: string;
  reason: string;
  description: string;
  pickup: boolean;
  next: string;
};
export type DB = {
  intakes?: Record<number, Intake>;
  intake?: Intake; // Only the current staff member's draft is returned by the API.

  schema: 1;
  allowExceptions: boolean;
  audit: Event[];
  revision: string;
  identity: Identity;
  services: Service[];
  template: string;
  clients: Client[];
  cars: Car[];
  cases: Case[];
  reminders: Reminder[];
  clicks: string[];
};
export type Actor = Role | "Visitante" | "Cliente";
export type Tx = { db: DB; role: Actor; by?: string; userId?: number };
export const canSell = (r: Actor) =>
  r === "Administración" || r === "Recepción";
export const canPay = (r: Actor) => r === "Administración" || r === "Caja";
export const canWork = (r: Actor) => r === "Administración" || r === "Técnico";
export function isJob(c: Case): c is Job {
  return !!c.order;
}
export const jobs = (db: DB, r: Actor, userId?: number) =>
  db.cases
    .filter(isJob)
    .filter((c) =>
      r === "Técnico"
        ? userId
          ? c.order.techId === userId
          : !!c.order.techId || c.order.tech === actors[r]
        : canSell(r) || canPay(r),
    );
