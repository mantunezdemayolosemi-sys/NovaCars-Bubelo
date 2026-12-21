import { ArrowRight, ChevronRight, Camera } from "lucide-react";
import { canPay, canSell, type Case } from "../services";
import { panel, order, lead, useApp, go } from "../context/app";
import { action, group, label, subject } from "./flow";
import { Back, Picture, Tabs } from "./UI";
export function CaseHeader({ c }: { c: Case }) {
  const { role, path, params } = useApp(),
    o = c.order,
    v = c.car,
    a = action(c, role),
    sell = canSell(role);
  const tab =
    path[1] === "cotizaciones" ? "cotizaciones" : path[3] || "resumen";
  const link = (name: string) =>
    o ? order(o.id, name) : lead(c.id) + "/" + name;
  const links = [
    ["resumen", "Resumen"],
    ...(sell && c.client.id ? [["cotizaciones", "Cotización"]] : []),
    ...(role !== "Caja" && o?.receipt ? [["evaluacion", "Evaluación"]] : []),
    ...(role !== "Caja" && o && (o.final || o.delay || tab === "trabajo")
      ? [["trabajo", "Trabajos"]]
      : []),
    ...(canPay(role) && o?.final ? [["cobros", "Cobros"]] : []),
    ...(sell ? [["historial", "Historial"]] : []),
  ];
  const selected = links.findIndex((x) => x[0] === tab);
  const main =
    a.open &&
    a.to !== subject(c) &&
    a.to !== location.hash &&
    tab !== "cotizaciones" &&
    !(tab === "entrega" && a.to.endsWith("cobros"));
  return (
    <>
      <div className="line">
        <Back />
        <span className="mono">
          {params.has("nuevo") ? "Paso 5 de 5 · " : ""}
          {o?.id || c.id}
        </span>
      </div>
      <div className="detailhead">
        <Picture v={v} />
        <div>
          <div className="line">
            <h1>
              {v.brand} {v.model || "Consulta"}
            </h1>
            <span className="plate">{v.plate || "Sin placa"}</span>
          </div>
          {sell && c.client.id ? (
            <a className="customerLink" href={panel("clientes/" + c.client.id)}>
              {c.client.name}
              <ChevronRight />
            </a>
          ) : (
            <p>{c.client.name || c.client.phone}</p>
          )}
        </div>
        <div>
          <span className={"status g" + group(c)}>{label(c)}</span>
          {main && (
            <a href={a.to} className="btn primary">
              {a.text}
              <ArrowRight />
            </a>
          )}
        </div>
      </div>
      <Tabs
        compact={links.length > 4}
        caption="Sección del servicio"
        names={links.map((x) => x[1])}
        index={selected < 0 ? 0 : selected}
        change={(i) => go(i ? link(links[i][0]) : subject(c))}
      />
      {o && role !== "Caja" && (
        <div className="subactions">
          {(tab === "resumen" ||
            tab === "fotos" ||
            tab === "recepcion" ||
            tab === "entrega") && <a href={link("recepcion")}>Recepción</a>}
          {["resumen", "fotos", "evaluacion", "recepcion"].includes(tab) && (
            <a href={link("fotos")}>
              <Camera />
              Fotos y anotaciones
            </a>
          )}
          {["resumen", "entrega", "cobros"].includes(tab) &&
            (o.quality ||
              o.delivery ||
              o.stage === "Devolución pendiente" ||
              o.stage === "Lista para entregar") && (
              <a href={link("entrega")}>Entrega</a>
            )}
          {o.delivery && sell && (
            <a href={panel("recordatorios?car=" + v.id)}>
              Próximo mantenimiento
            </a>
          )}
        </div>
      )}
    </>
  );
}
