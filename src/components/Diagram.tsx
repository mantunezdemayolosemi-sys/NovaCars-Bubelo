import { zoneShapes } from "../data/zones";
import angles from "../assets/angles.png";
import top from "../assets/top.png";
export function Diagram({
  zones,
  change,
}: {
  zones: string[];
  change?: (zones: string[]) => void;
}) {
  const labels = new Map(
    Object.values(zoneShapes)
      .flat()
      .map(([id, name]) => [id, name]),
  );
  return (
    <section className="diagram">
      <h3>Croquis del vehículo</h3>
      {change && <p>Selecciona una zona para marcarla o quitarla.</p>}
      <div className="views">
        {(
          [
            ["angles", angles, "587 280"],
            ["top", top, "471 167"],
          ] as const
        ).map(([v, img, size]) => (
          <svg
            key={v}
            viewBox={"0 0 " + size}
            aria-label={
              v === "top" ? "Vista superior" : "Vistas frontales y laterales"
            }
          >
            <image href={img} width="100%" height="100%" />
            {zoneShapes[v].map(([id, label, d]) => {
              const active = zones.includes(id),
                toggle = () =>
                  change?.(
                    active ? zones.filter((x) => x !== id) : [...zones, id],
                  );
              return (
                <path
                  key={id}
                  d={d}
                  tabIndex={change ? 0 : undefined}
                  role={change ? "button" : undefined}
                  aria-label={label}
                  aria-pressed={active}
                  onClick={toggle}
                  onKeyDown={(e) => {
                    if (e.key === " " || e.key === "Enter") {
                      e.preventDefault();
                      toggle();
                    }
                  }}
                >
                  <title>{label}</title>
                </path>
              );
            })}
          </svg>
        ))}
      </div>
      <small>
        {zones.map((k) => labels.get(k)).join(" · ") || "Sin marcas"}
      </small>
    </section>
  );
}
