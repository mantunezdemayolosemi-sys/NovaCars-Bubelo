import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { DB, Role, Action } from "../services";
import { api, RequestError, type Staff } from "../services/api";
export const go = (path: string) => {
  location.hash = path;
};
export const panel = (p = "") => "#/" + p;
export const order = (id: string, tab = "") =>
  panel("ordenes/" + id + (tab ? "/" + tab : ""));
export const quote = (id: string, version = "") =>
  panel("cotizaciones/" + id + (version ? "/" + version : ""));
export const lead = (id: string) => panel("solicitudes/" + id);
type Save = <T>(
  action: () => Action<T>,
  after?: (v: T) => void,
  files?: Map<string, Blob>,
  notice?: string,
) => Promise<boolean>;
type State = {
  db: DB;
  role: Role;
  by: string;
  team: Staff[];
  setTeam: (people: Staff[]) => void;
  save: Save;
  reset: () => void;
  path: string[];
  params: URLSearchParams;
  notify: (text: string) => void;
};
const Context = createContext<State | null>(null);
export const useApp = () => useContext(Context)!;
export function Provider({
  children,
  login,
}: {
  children: ReactNode;
  login?: ReactNode;
}) {
  const admin = !!login;
  const [db, setDb] = useState<DB>(),
    [user, setUser] = useState<Staff>(),
    [team, setTeam] = useState<Staff[]>([]),
    [hash, setHash] = useState(location.hash),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [pending, setPending] = useState(false),
    [locked, lock] = useState(false);
  const saving = useRef(false),
    generation = useRef(0);
  const [route, query] = hash.replace(/^#\/?/, "").split("?");
  const path = admin ? ["panel", ...route.split("/")] : route.split("/"),
    params = new URLSearchParams(query);
  const token = !admin && path[0] === "cotizacion" ? path[1] || "missing" : "";
  function clear() {
    generation.current++;
    lock(true);
    setUser(undefined);
    setDb(undefined);
    setTeam([]);
  }
  async function read(force = false) {
    if (saving.current && !force) return;
    const seq = ++generation.current;
    try {
      const result = await api(
        admin ? "staff/state" : token ? "quote" : "site",
        { token },
      );
      if (seq !== generation.current) return;
      if (result.user) setUser(result.user);
      if (result.team) setTeam(result.team);
      if (
        !db ||
        !admin ||
        db.revision !== result.db.revision ||
        result.user?.id !== user?.id
      )
        setDb(result.db);
    } catch (e) {
      if (
        seq === generation.current &&
        !(e instanceof RequestError && e.status === 401)
      )
        setError("No se pudo conectar al servidor del taller.");
    }
  }
  useEffect(() => {
    const navigate = () => {
      setHash(location.hash);
      setError("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("session-ended", clear);
    window.addEventListener("hashchange", navigate);
    return () => {
      window.removeEventListener("session-ended", clear);
      window.removeEventListener("hashchange", navigate);
    };
  }, []);
  useEffect(() => {
    if (locked) return;
    if (!admin) setDb(undefined);
    setNotice("");
    void read(true);
    return () => {
      generation.current++;
    };
  }, [token, locked]);
  useEffect(() => {
    if (!db || locked || (!admin && !token)) return;
    const refresh = () => {
      if (!document.hidden) void read();
    };
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      window.removeEventListener("focus", refresh);
      clearInterval(timer);
    };
  }, [db, token, locked]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 3200);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    document.title =
      (admin ? path[1] || "Taller" : path[0] || "Inicio") +
      " · " +
      (db?.identity.name || "Bubelo");
    document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
  }, [route, db?.identity.name]);
  if (locked) return <>{login}</>;
  if (!db)
    return (
      <div className="loading">
        {error || "Abriendo Bubelo…"}
        {error && <button onClick={() => read()}>Reintentar</button>}
      </div>
    );
  const save: Save = async (fn, after, files, msg = "Cambios guardados") => {
    if (saving.current) return false;
    saving.current = true;
    setPending(true);
    setError("");
    const seq = ++generation.current;
    try {
      const command = fn();
      const endpoint = admin
        ? "staff/execute"
        : command.name === "register"
          ? "request"
          : command.name === "click"
            ? "click"
            : "decision";
      const result = await api(
        endpoint,
        { ...command, revision: db.revision },
        files,
      );
      if (seq !== generation.current) return false;
      if (result.db) setDb(result.db);
      if (result.team) setTeam(result.team);
      setNotice(msg);
      after?.(result.value);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      saving.current = false;
      setPending(false);
    }
  };
  async function reset() {
    if (
      !confirm(
        "¿Restaurar los ejemplos? Se eliminarán los registros y archivos de esta demo. Las cuentas se mantienen.",
      )
    )
      return;
    try {
      setDb((await api("staff/reset", { revision: db!.revision })).db);
      go(panel());
      setNotice("Demo restaurada");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const colors = db.identity.colors;
  return (
    <Context.Provider
      value={{
        db,
        role: user?.role || "Recepción",
        by: user?.name || "",
        team,
        setTeam,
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
        <div key={(user?.id || "public") + route}>{children}</div>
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
