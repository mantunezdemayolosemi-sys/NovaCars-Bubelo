import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  actors,
  commit,
  localRepository,
  restore,
  roles,
  type DB,
  type Tx,
  type Role,
  type Actor,
} from "../services";
import { now } from "../utils/core";
export const go = (path: string) => {
  location.hash = path;
};
export const panel = (p = "") => "#/panel" + (p ? "/" + p : "");
export const order = (id: string, tab = "") =>
  panel("ordenes/" + id + (tab ? "/" + tab : ""));
export const quote = (id: string, version = "") =>
  panel("cotizaciones/" + id + (version ? "/" + version : ""));
export const lead = (id: string) => panel("solicitudes/" + id);
type Save = <T>(
  action: (tx: Tx) => T,
  after?: (v: T) => void,
  files?: Map<string, Blob>,
  actor?: Actor,
  notice?: string,
) => Promise<boolean>;
type State = {
  db: DB;
  role: Role;
  by: string;
  select: (role: Role) => void;
  save: Save;
  reset: () => void;
  path: string[];
  params: URLSearchParams;
  notify: (text: string) => void;
};
const Context = createContext<State | null>(null);
export const useApp = () => useContext(Context)!;
export function Provider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(),
    [role, setRole] = useState<Role>(
      () =>
        roles.find((r) => r === sessionStorage.getItem("profile")) || roles[0],
    ),
    [hash, setHash] = useState(location.hash),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [pending, setPending] = useState(false);
  const lock = useRef(false);
  const [route, query] = hash.replace(/^#\/?/, "").split("?");
  const path = route.split("/"),
    params = new URLSearchParams(query);
  const select = (r: Role) => {
    sessionStorage.setItem("profile", r);
    setRole(r);
    go(panel());
  };
  function read() {
    localRepository
      .read()
      .then(setDb)
      .catch(() =>
        setError(
          "No se pudo abrir la base local. Habilita el almacenamiento del navegador y reintenta.",
        ),
      );
  }
  useEffect(() => {
    read();
    const onRoute = () => {
      setHash(location.hash);
      setError("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onRoute);
    return () => window.removeEventListener("hashchange", onRoute);
  }, []);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 3100);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    document.title =
      (path[1] || path[0] || "Inicio") +
      " · " +
      (db?.identity.name || "Bubelo");
    document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
  }, [route, db?.identity.name]);
  if (!db)
    return (
      <div className="loading">
        {error || "Abriendo la demo…"}
        {error && <button onClick={read}>Reintentar</button>}
      </div>
    );
  const save: Save = async (
    fn,
    after,
    files,
    actor = role,
    msg = "Cambios guardados",
  ) => {
    if (lock.current) return false;
    lock.current = true;
    setPending(true);
    setError("");
    try {
      const { next, value } = await commit(
        localRepository,
        db,
        actor,
        fn,
        files,
      );
      setDb(next);
      setNotice(msg);
      after?.(value);
      return true;
    } catch (e) {
      setError(
        (e as Error).message + " Revisa los datos e inténtalo de nuevo.",
      );
      return false;
    } finally {
      lock.current = false;
      setPending(false);
    }
  };
  async function reset() {
    if (
      !confirm(
        "¿Restaurar los ejemplos y borrar todos los cambios y archivos de esta demo local?",
      )
    )
      return;
    try {
      const next = await restore(localRepository, { db: db!, role }, true);
      setDb(next);
      setNotice("Demo restaurada");
      go(panel());
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const colors = db.identity.colors;
  return (
    <Context.Provider
      value={{
        db,
        role,
        by: actors[role],
        select,
        save,
        reset,
        path,
        params,
        notify: setNotice,
      }}
    >
      <div
        style={
          {
            "--ink": colors.ink,
            "--paper": colors.paper,
            "--gold": colors.accent,
          } as React.CSSProperties
        }
        aria-busy={pending}
      >
        <div key={role + route}>{children}</div>
        {error ? (
          <button
            role="alert"
            className="toast error"
            onClick={() => setError("")}
          >
            {error} ×
          </button>
        ) : notice ? (
          <div className="toast" role="status">
            {notice}
          </div>
        ) : null}
      </div>
    </Context.Provider>
  );
}
export function recordClick(tx: Tx) {
  tx.db.clicks.push(now());
}
