import { requireOk } from "./auth.mjs";
export function deadline(date) {
  const stamp = Date.parse(
    (date.length === 10 ? date + "T00:00" : date) + "-05:00",
  );
  requireOk(Number.isFinite(stamp), "Fecha de entrega incorrecta.", 400);
  return stamp + 86400000;
}
export const filesFor = (o) => [...(o.receipt?.photos || []), ...o.exam.files];
export function purge(sql, db, time = Date.now()) {
  let changed = false;
  for (const { order: o } of db.cases) {
    if (!o?.delivery || deadline(o.delivery.date) > time) continue;
    for (const photo of filesFor(o)) {
      if (photo.removed || photo.mime === "application/pdf") continue;
      sql.prepare("DELETE FROM media WHERE id=?").run(photo.id);
      photo.removed = true;
      changed = true;
    }
  }
  return changed;
}
export function saveFiles(sql, o, parts, person) {
  const all = filesFor(o);
  requireOk(
    (o.receipt?.photos.length || 0) <= 8 &&
      o.exam.files.length <= 8 &&
      new Set(all.map((f) => f.id)).size === all.length,
    "Revisa la cantidad de archivos.",
    400,
  );
  for (const file of all) {
    const previous = sql
      .prepare("SELECT orderId,mime FROM media WHERE id=?")
      .get(file.id);
    if (previous) {
      requireOk(previous.orderId === o.id && previous.mime === file.mime);
      continue;
    }
    requireOk(
      !file.removed &&
        /^[a-f0-9-]{36}$/.test(file.id) &&
        typeof file.name === "string" &&
        file.name.length <= 255 &&
        (!file.note ||
          (typeof file.note === "string" && file.note.length <= 1000)),
      "Revisa la foto y la anotación.",
      400,
    );
    const bytes = parts.get(file.id);
    requireOk(
      bytes?.length && bytes.length <= 5242880,
      "Falta un archivo o supera 5 MB.",
      400,
    );
    const sig = bytes.subarray(0, 12).toString("hex");
    const mime = sig.startsWith("ffd8ff")
      ? "image/jpeg"
      : sig.startsWith("89504e470d0a1a0a")
        ? "image/png"
        : /^52494646.{8}57454250/.test(sig)
          ? "image/webp"
          : sig.startsWith("255044462d") && o.exam.files.includes(file)
            ? "application/pdf"
            : "";
    requireOk(
      mime && mime === file.mime,
      "El formato del archivo no coincide.",
      400,
    );
    file.by = person.name;
    sql
      .prepare("INSERT INTO media VALUES(?,?,?,?)")
      .run(file.id, o.id, mime, bytes);
    parts.delete(file.id);
  }
  requireOk(parts.size === 0, "El archivo no pertenece a la orden.", 400);
}
