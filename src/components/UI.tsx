import { cmd } from "../services/commands";
import {
  useState,
  useRef,
  useEffect,
  type ReactNode as Node,
  type ComponentProps,
} from "react";
import { ArrowLeft, ChevronRight, Copy, MessageCircle, X } from "lucide-react";
import { useApp, panel } from "../context/app";
import type { Event, Identity, Action } from "../services";
import { fmt } from "../utils/core";
export function Brand({
  identity,
  home = "#/",
}: {
  identity?: Identity;
  home?: string;
}) {
  const { db } = useApp(),
    id = identity || db.identity;
  return (
    <a className="brand" href={home} aria-label={id.name}>
      {id.logo ? (
        <img src={id.logo} alt="" />
      ) : (
        <svg viewBox="0 0 51 44" fill="currentColor" aria-hidden>
          <path
            fillRule="evenodd"
            d="M12 2H43L50 10L46 18L39 22L43 27L40 36L31 42H0L8 18H34L39 14L40 10H9ZM14 34H28L33 31L34 26H17Z"
          />
        </svg>
      )}
      {id.name === "Importaciones Bubelo S.A.C." ? (
        <span>
          BUBELO<small>IMPORTACIONES S.A.C.</small>
        </span>
      ) : (
        <span className="custom">{id.name}</span>
      )}
    </a>
  );
}
export function Title({
  children,
  actions,
  back,
  backText = "Volver",
}: {
  children: Node;
  actions?: Node;
  back?: string;
  backText?: string;
}) {
  return (
    <>
      {back && (
        <a className="back" href={back}>
          <ArrowLeft />
          {backText}
        </a>
      )}
      <div className="line heading">
        <h1>{children}</h1>
        <div className="buttons">{actions}</div>
      </div>
    </>
  );
}
export function Missing({
  message = "No encontramos esta página",
  to = panel(),
}: {
  message?: string;
  to?: string;
}) {
  return (
    <>
      <Title>{message}</Title>
      <a href={to} className="btn">
        Volver al inicio
      </a>
    </>
  );
}
export function Field({
  label,
  options,
  ...props
}: { label: string; options?: readonly string[] } & ComponentProps<"input">) {
  const { name, required, defaultValue, disabled } = props;
  return (
    <label>
      {label}
      {options ? (
        <select {...{ name, required, defaultValue, disabled }}>
          {options.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      ) : (
        <input {...props} />
      )}
    </label>
  );
}
export function Form({
  children,
  submit,
  onSave,
  wide = false,
}: {
  children: Node;
  submit?: string;
  onSave: (f: Record<string, string>, button: string) => unknown;
  wide?: boolean;
}) {
  return (
    <form
      className={wide ? "stack" : "form-grid"}
      onSubmit={(e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<
          string,
          string
        >;
        onSave(
          f,
          ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)
            ?.value || "",
        );
      }}
    >
      {children}
      {submit && (
        <div className="buttons span">
          <button className="btn">{submit}</button>
        </div>
      )}
    </form>
  );
}
export function Check({
  name,
  children,
  ...props
}: { name: string; children: Node } & ComponentProps<"input">) {
  return (
    <label className="check">
      <input name={name} type="checkbox" {...props} />
      {children}
    </label>
  );
}
export function Log({ events }: { events: Event[] }) {
  return (
    <div className="records">
      {events.map((e, i) => (
        <div className="record" key={i}>
          <div>
            <strong>{e.text}</strong>
            <small>
              {fmt(e.at)} · {e.by}
            </small>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Row({ href, children }: { href: string; children: Node }) {
  return (
    <a className="record" href={href}>
      {children}
      <ChevronRight />
    </a>
  );
}
export function Empty({
  children = "Sin resultados para esta selección.",
}: {
  children?: Node;
}) {
  return <p className="empty">{children}</p>;
}
export function Badge({
  children,
  warn = false,
}: {
  children: Node;
  warn?: boolean;
}) {
  return <span className={"badge" + (warn ? " warn" : "")}>{children}</span>;
}
export function Filters({
  search,
  children,
  active,
}: {
  search: Node;
  children: Node;
  active: boolean;
}) {
  const [open, show] = useState(active);
  return (
    <div className="filter-group">
      <div className="filter-query">
        {search}
        <button
          type="button"
          className="btn outline"
          aria-expanded={open}
          aria-controls="filter-options"
          onClick={() => show(!open)}
        >
          {open
            ? "Ocultar filtros"
            : active
              ? "Filtros activos"
              : "Más filtros"}
        </button>
      </div>
      {open && (
        <div id="filter-options" className="filters">
          {children}
        </div>
      )}
    </div>
  );
}
export function useSearch(defaults: Record<string, string> = {}) {
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const [, render] = useState(0);
  function update(key: string, value: string) {
    params.set(key, value);
    history.replaceState(
      null,
      "",
      location.hash.split("?")[0] + "?" + params.toString(),
    );
    render((n) => n + 1);
  }
  const val = (key: string) =>
    new URLSearchParams(location.hash.split("?")[1]).get(key) ??
    defaults[key] ??
    "";
  const search = (
    <label>
      Buscar
      <input
        type="search"
        placeholder="Código, nombre, placa…"
        value={val("q")}
        onChange={(e) => update("q", e.target.value)}
      />
    </label>
  );
  const filter = (key: string, title: string, values: readonly string[]) => (
    <label>
      {title}
      <select value={val(key)} onChange={(e) => update(key, e.target.value)}>
        <option value="">Todos</option>
        {[...new Set(values)].filter(Boolean).map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  );
  return { val, search, filter };
}
export function CopyText({
  text,
  label = "Copiar",
}: {
  text: string;
  label?: string;
}) {
  const [done, set] = useState("");
  return (
    <button
      type="button"
      className="btn outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set("Copiado");
        } catch {
          const input = document.createElement("textarea");
          input.value = text;
          document.body.append(input);
          input.select();
          set(
            document.execCommand("copy")
              ? "Copiado"
              : "Selecciona y copia el texto",
          );
          input.remove();
        }
      }}
    >
      <Copy />
      {done || label}
    </button>
  );
}
export function Chat({
  text,
  title = "Preparar WhatsApp",
  confirm,
  publicChat = false,
  disabled = false,
}: {
  text: string;
  title?: string;
  confirm?: (message: string) => Action;
  publicChat?: boolean;
  disabled?: boolean;
}) {
  const { save, db } = useApp(),
    ref = useRef<HTMLDialogElement>(null);
  const [content, set] = useState(""),
    [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [text]);
  return (
    <>
      <button
        type="button"
        className={publicChat ? "btn ghost" : "btn outline"}
        onClick={() => {
          set(text + (publicChat ? "" : "\n\n" + db.identity.name));
          ref.current?.showModal();
          if (publicChat)
            void save(() => cmd("click"), undefined, undefined, "");
        }}
      >
        <MessageCircle />
        {title}
      </button>
      <dialog
        ref={ref}
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.close();
        }}
      >
        <div className="stack">
          <div className="line">
            <h2>WhatsApp</h2>
            <button
              type="button"
              aria-label="Cerrar"
              onClick={() => ref.current?.close()}
            >
              <X />
            </button>
          </div>
          <p>
            Simulación local de {db.identity.name}. No se enviará ningún mensaje
            real.
          </p>
          <label>
            Mensaje
            <textarea
              rows={6}
              value={content}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <div className="buttons">
            <CopyText text={content} />
            {confirm && (
              <button
                disabled={disabled || !content.trim()}
                className="btn"
                type="button"
                onClick={async () =>
                  setFailed(
                    !(await save(
                      () => confirm(content),
                      () => ref.current?.close(),
                    )),
                  )
                }
              >
                Registrar envío simulado
              </button>
            )}
          </div>
          {failed && (
            <p role="alert">
              No se pudo registrar. Revisa el estado y los permisos de contacto.
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
