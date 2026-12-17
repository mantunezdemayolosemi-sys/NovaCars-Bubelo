import { useState, useEffect, type FormEvent } from "react";
import { api, type Staff } from "../services/api";
import { panel, useApp } from "../context/app";
import { Title, Field } from "../components/UI";
import { ArrowRight, LogOut, UserPlus } from "lucide-react";
function useRequest() {
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    fail("");
    wait(true);
    try {
      await fn();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return {
    busy,
    run,
    alert: error ? (
      <p className="danger" role="alert">
        {error}
      </p>
    ) : null,
  };
}
const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
export function Login() {
  const [identity, brand] = useState<{ name: string; logo: string }>();
  useEffect(() => {
    api("site")
      .then((v) => brand(v.db.identity))
      .catch(() => {});
  }, []);
  const { busy, run, alert } = useRequest();
  return (
    <main className="login">
      <form
        className="stack"
        onSubmit={(e) => {
          const data = values(e);
          void run(async () => {
            await api("staff/login", data);
            location.reload();
          });
        }}
      >
        <div className="signin-brand">
          {identity?.logo && <img src={identity.logo} alt="" />}
          {identity?.name}
        </div>
        <h1>Acceso al taller</h1>
        <p>Solo para personal autorizado.</p>
        <Field
          name="username"
          autoComplete="username"
          label="Usuario"
          autoCapitalize="none"
          required
        />
        <Field
          name="password"
          type="password"
          autoComplete="current-password"
          label="Contraseña"
          required
        />
        {alert}
        <button className="btn" disabled={busy}>
          {busy ? "Comprobando…" : "Iniciar sesión"}
          <ArrowRight />
        </button>
      </form>
    </main>
  );
}
export function Account() {
  const { by, role } = useApp(),
    { busy, run, alert } = useRequest();
  return (
    <>
      <Title
        back={panel()}
        actions={
          <button
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("staff/logout");
                history.replaceState(null, "", location.pathname);
                location.reload();
              })
            }
          >
            <LogOut />
            Cerrar sesión
          </button>
        }
      >
        Mi cuenta
      </Title>
      <p>
        {by} · {role}
      </p>
      {role === "Administración" && (
        <a href={panel("personal")} className="link">
          Gestionar personal y permisos <ArrowRight />
        </a>
      )}
      <form
        className="block stack"
        onSubmit={(e) => {
          const data = values(e);
          void run(async () => {
            if (data.password !== data.repeat)
              throw Error("Las contraseñas no coinciden.");
            await api("staff/password", data);
            location.reload();
          });
        }}
      >
        <h2>Cambiar contraseña</h2>
        <Field
          name="old"
          label="Contraseña actual"
          type="password"
          autoComplete="current-password"
          required
        />
        <Field
          name="password"
          label="Nueva contraseña (12 caracteres como mínimo)"
          minLength={12}
          type="password"
          autoComplete="new-password"
          required
        />
        <Field
          name="repeat"
          label="Repite la nueva contraseña"
          type="password"
          autoComplete="new-password"
          required
        />
        <p>Se cerrarán tus sesiones al guardar.</p>
        {alert}
        <button disabled={busy} className="btn">
          Guardar contraseña
        </button>
      </form>
    </>
  );
}
const rights = {
  Recepción:
    "Gestiona consultas, clientes, cotizaciones, recepción y entregas.",
  Técnico:
    "Solo ve sus órdenes asignadas, las fotos, la evaluación y el checklist.",
  Caja: "Consulta órdenes y registra cobros y costos. No tiene acceso a fotos.",
};
export function Team() {
  const { team, setTeam, notify } = useApp();
  const [edit, set] = useState<Partial<Staff>>(),
    { busy, alert, run } = useRequest();
  const [role, choose] = useState<keyof typeof rights>("Recepción");
  const open = (person: Partial<Staff>) => {
    set(person);
    choose((person.role as keyof typeof rights) || "Recepción");
  };
  return (
    <>
      <Title
        back={panel("configuracion")}
        actions={
          !edit && (
            <button className="btn" onClick={() => open({})}>
              <UserPlus />
              Añadir persona
            </button>
          )
        }
      >
        Personal y permisos
      </Title>
      {edit ? (
        <form
          className="block stack"
          onSubmit={(e) => {
            const data = values(e);
            void run(async () => {
              const result = await api("staff/user", {
                ...data,
                id: edit.id,
                role,
                enabled: !!data.enabled,
              });
              setTeam(result);
              set(undefined);
              notify("Cuenta guardada");
            });
          }}
        >
          <h2>{edit.id ? "Editar acceso" : "Nueva cuenta"}</h2>
          <Field label="Nombre" name="name" defaultValue={edit.name} required />
          <Field
            label="Usuario"
            name="username"
            defaultValue={edit.username}
            autoCapitalize="none"
            minLength={3}
            required
          />
          <label>
            Perfil y permisos
            <select
              value={role}
              onChange={(e) => choose(e.target.value as keyof typeof rights)}
            >
              {Object.keys(rights).map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <p>{rights[role]}</p>
          <Field
            label={
              edit.id
                ? "Nueva contraseña (opcional)"
                : "Contraseña inicial (mínimo 12 caracteres)"
            }
            type="password"
            name="password"
            minLength={12}
            autoComplete="new-password"
            required={!edit.id}
          />
          <label className="check">
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={edit.enabled !== 0}
            />
            Permitir inicio de sesión
          </label>
          {edit.id && (
            <p>Al guardar se cerrarán las sesiones de esta persona.</p>
          )}
          {alert}
          <div className="buttons">
            <button className="btn" disabled={busy}>
              Guardar cuenta
            </button>
            <button
              type="button"
              className="link"
              onClick={() => set(undefined)}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <>
          <p>
            Solo la administración principal puede crear, cambiar o desactivar
            accesos. Asigna técnicos desde el resumen de cada orden.
          </p>
          {team.map((u) =>
            u.id === 1 ? (
              <div className="block" key={1}>
                <b>{u.name}</b> · Administrador principal
              </div>
            ) : (
              <button className="record" key={u.id} onClick={() => open(u)}>
                <b>{u.name}</b>
                <span>{u.username}</span>
                <span>{u.role}</span>
                <span>{u.enabled ? "Activo" : "Desactivado"}</span>
                <ArrowRight />
              </button>
            ),
          )}
        </>
      )}
    </>
  );
}
