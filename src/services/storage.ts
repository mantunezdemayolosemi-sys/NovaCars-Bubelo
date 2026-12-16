import { type Actor, type DB, type Evidence, type Tx } from "./model";
import { check, uid, now } from "../utils/core";
import { seed } from "../data/demo";

export interface Repository {
  read(): Promise<DB>;
  save(
    previous: string,
    next: DB,
    files?: Map<string, Blob>,
    reset?: boolean,
  ): Promise<void>;
  file(id: string): Promise<Blob | undefined>;
}
function request<T>(req: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function connect() {
  const open = indexedDB.open("bubelo-demo", 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore("records");
    open.result.createObjectStore("evidence");
  };
  return request(open);
}
function completed(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(
        tx.error || new Error("No se pudo guardar. Reintenta la operación."),
      );
  });
}
export const localRepository: Repository = {
  async read() {
    const db = await connect();
    try {
      const tx = db.transaction("records", "readwrite"),
        done = completed(tx),
        store = tx.objectStore("records");
      const data: DB | undefined = await request(store.get("data"));
      const result = data || seed();
      if (!data) store.add(result, "data");
      await done;
      check(result.schema === 1, "La versión guardada no es compatible.");
      return result;
    } finally {
      db.close();
    }
  },
  async save(previous, next, files = new Map(), reset = false) {
    const db = await connect();
    try {
      const tx = db.transaction(["records", "evidence"], "readwrite"),
        done = completed(tx),
        store = tx.objectStore("records"),
        media = tx.objectStore("evidence");
      const current: DB = await request(store.get("data"));
      if (previous !== current.revision) {
        await done;
        throw new Error(
          "Otra pestaña modificó la demo. Conserva tus cambios y vuelve a abrir la ficha.",
        );
      }
      if (reset) media.clear();
      for (const [id, blob] of files) media.add(blob, id);
      store.put(next, "data");
      await done;
    } finally {
      db.close();
    }
  },
  async file(id) {
    const db = await connect();
    try {
      return await request(
        db.transaction("evidence").objectStore("evidence").get(id),
      );
    } finally {
      db.close();
    }
  },
};
export async function commit<T>(
  repo: Repository,
  db: DB,
  role: Actor,
  fn: (tx: Tx) => T,
  files?: Map<string, Blob>,
) {
  const next = structuredClone(db);
  const value = fn({ db: next, role });
  next.revision = uid();
  await repo.save(db.revision, next, files);
  return { next, value };
}
export async function restore(repo: Repository, tx: Tx, confirmed: boolean) {
  check(
    confirmed && tx.role === "Administración",
    "Se requiere confirmación de Administración.",
  );
  const next = seed();
  await repo.save(tx.db.revision, next, new Map(), true);
  return next;
}
export async function evidence(
  file: File,
  name: string,
  by: string,
  report = false,
): Promise<Evidence> {
  check(
    file.size > 0 && file.size <= 5 * 1024 * 1024,
    "El archivo debe pesar hasta 5 MB y no estar vacío.",
  );
  if (report && file.type === "application/pdf")
    check(
      (await file.slice(0, 5).text()) === "%PDF-",
      "El informe PDF está dañado.",
    );
  else {
    check(
      ["image/jpeg", "image/webp", "image/png"].includes(file.type),
      "Usa una imagen JPEG, PNG o WebP.",
    );
    try {
      const image = await createImageBitmap(file);
      image.close();
    } catch {
      throw new Error("No se puede leer esta imagen. Selecciona otra.");
    }
  }
  return { id: uid(), name: name || file.name, mime: file.type, at: now(), by };
}
