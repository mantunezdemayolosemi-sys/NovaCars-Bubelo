import { actors, type Tx, type Identity, type Service } from "./model";
import { check, now } from "../utils/core";
function admin(tx: Tx, action: string) {
  check(tx.role === "Administración", "Se requiere Administración.");
  tx.db.audit.unshift({ at: now(), by: actors[tx.role], text: action });
}
export function configureDelivery(tx: Tx, enabled: boolean) {
  admin(
    tx,
    "Excepciones de entrega con saldo " +
      (enabled ? "habilitadas" : "deshabilitadas"),
  );
  tx.db.allowExceptions = enabled;
  if (!enabled)
    for (const c of tx.db.cases) if (c.order) delete c.order.authorization;
}
export function configureIdentity(tx: Tx, identity: Identity) {
  check(
    identity.name.trim() &&
      [
        identity.colors.ink,
        identity.colors.paper,
        identity.colors.accent,
      ].every((v) => /^#[a-f0-9]{6}$/i.test(v)),
    "Revisa nombre y colores.",
  );
  check(
    !identity.logo ||
      (/^data:image\/(png|jpeg|webp);base64,/.test(identity.logo) &&
        identity.logo.length <= 1398130),
    "El logo debe ser PNG, JPEG o WebP de hasta 1 MB.",
  );
  admin(tx, "Identidad actualizada · " + identity.name);
  tx.db.identity = structuredClone(identity);
}
export function configureServices(
  tx: Tx,
  services: Service[],
  template: string,
) {
  check(
    services.length &&
      services.every(
        (s) =>
          s.name.trim() &&
          s.detail.trim() &&
          s.tasks.length &&
          s.tasks.every((t) => t.trim()),
      ) &&
      template.trim(),
    "Revisa servicios, tareas y aviso.",
  );
  admin(tx, "Catálogo y avisos actualizados");
  tx.db.services = structuredClone(services);
  tx.db.template = template;
}
