import {
  useState,
  useLayoutEffect,
  useRef,
  createContext,
  useContext,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from "react";
import { createPortal } from "react-dom";
import { useApp } from "../context/app";

// Share view choices, not form events or API commands, between the two viewports.
type Controls = {
  values: Record<string, unknown>;
  write: Dispatch<SetStateAction<Record<string, unknown>>>;
};
const Shared = createContext<Controls | null>(null);
export function useChoice<T>(
  key: string,
  initial: T | (() => T),
): [T, Dispatch<SetStateAction<T>>] {
  const local = useState<T>(initial),
    shared = useContext(Shared);
  if (!shared) return local;
  const value = (shared.values[key] ?? local[0]) as T;
  return [
    value,
    (next) =>
      shared.write((old) => ({
        ...old,
        [key]:
          typeof next === "function"
            ? (next as (v: T) => T)((old[key] ?? value) as T)
            : next,
      })),
  ];
}
function View({
  width,
  scale,
  children,
  title,
}: {
  width: number;
  scale: number;
  children: ReactNode;
  title: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null),
    [target, mount] = useState<HTMLElement>();
  const { db } = useApp();
  const height = width === 390 ? 844 : 910;
  useLayoutEffect(() => {
    const doc = frame.current!.contentDocument!;
    doc.documentElement.lang = "es";
    doc.title = title;
    document
      .querySelectorAll('link[rel="stylesheet"],style')
      .forEach((node) => doc.head.appendChild(node.cloneNode(true)));
    const route = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      const h = a?.getAttribute("href");
      if (!e.defaultPrevented && h?.startsWith("#/")) {
        e.preventDefault();
        location.hash = h;
      }
    };
    doc.addEventListener("click", route);
    mount(doc.body);
    return () => doc.removeEventListener("click", route);
  }, [title]);
  const colors = db.identity.colors;
  return (
    <section style={{ width: width * scale }}>
      <p>{title}</p>
      <div
        style={{
          width: width * scale,
          height: height * scale,
          overflow: "hidden",
        }}
      >
        <iframe
          ref={frame}
          title={title}
          style={{
            width,
            height,
            transform: "scale(" + scale + ")",
            transformOrigin: "top left",
          }}
        />
        {target &&
          createPortal(
            <div
              style={
                {
                  "--ink": colors.ink,
                  "--paper": colors.paper,
                  "--gold": colors.accent,
                } as React.CSSProperties
              }
            >
              {children}
            </div>,
            target,
          )}
      </div>
    </section>
  );
}
export function Compare({ children }: { children: ReactNode }) {
  const [[width, height], set] = useState([
      window.innerWidth,
      window.innerHeight,
    ]),
    [values, write] = useState<Record<string, unknown>>({});
  useLayoutEffect(() => {
    const handler = () => set([window.innerWidth, window.innerHeight]);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  const scale = Math.min(
    1.1,
    (width - 60) / 1740,
    Math.max(0.54, (height - 116) / 910),
  );
  return (
    <Shared.Provider value={{ values, write }}>
      <div className="comparison">
        <div>
          <b>Comparación de pantallas</b>
          <span>Misma sesión · Los cambios se guardan en la demo</span>
          <a href={"/admin" + location.hash}>Volver al panel</a>
        </div>
        <article>
          <View width={1350} scale={scale} title="Escritorio">
            {children}
          </View>
          <View width={390} scale={scale} title="Celular">
            {children}
          </View>
        </article>
      </div>
    </Shared.Provider>
  );
}
