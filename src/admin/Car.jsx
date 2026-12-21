import { useId } from "react";
// Original miniature side elevations. Illustrative silhouettes and colors, not paint records.
const paint = [
  ["#f7f8f9", "#aeb6be", "#48515c"],
  ["#b3bdc9", "#454c56", "#141820"],
  ["#aabfda", "#345880", "#122a43"],
  ["#eb8b7c", "#982e2e", "#440d12"],
  ["#fefefe", "#e7e6e3", "#818794"],
  ["#bfcfce", "#50716d", "#1b3233"],
];
export function Car({ v }) {
  const id = useId().replaceAll(":", ""),
    ref = (n) => "url(#" + id + n + ")";
  const [a, b, c] = paint[v.color % 6] || paint[0];
  const suv = v.kind === "suv",
    coupe = v.kind === "coupe";
  const roof = suv
    ? "M13 61 Q15 50 19 47 Q42 40 73 37 L112 13 Q122 8 151 8 L215 10 L238 13 L234 17 L251 39 L255 43 L257 63 L251 72"
    : coupe
      ? "M9 62 Q13 53 25 48 L75 40 L117 19 Q134 13 157 16 Q182 19 221 38 L249 41 Q256 47 254 58 L251 69"
      : "M10 62 Q11 53 19 48 L40 43 L78 38 L116 16 Q124 12 144 12 L172 13 Q185 13 224 36 L250 40 L253 45 L255 63 L250 70";
  const glass = suv
    ? "M83 36 L116 16 Q124 12 150 12 L211 14 L234 34 Z"
    : coupe
      ? "M84 39 L119 22 Q147 11 197 36 Z"
      : "M86 37 L119 19 Q125 16 146 16 L169 17 Q179 17 209 35 Z";
  return (
    <svg viewBox="0 0 266 99" aria-hidden="true" className="auto">
      <defs>
        {[
          ["p", [a, b, a, b, c, c]],
          ["glass", ["#49525a", "#1f2831", "#0f1115"]],
          ["hub", ["#e5e7ea", "#505558", "#d7d6d2"]],
        ].map(([n, list]) => (
          <linearGradient
            key={n}
            id={id + n}
            x2={n === "glass" ? ".28" : "0"}
            y2="1"
          >
            {list.map((f, i) => (
              <stop key={i} offset={i / (list.length - 1)} stopColor={f} />
            ))}
          </linearGradient>
        ))}
        <radialGradient id={id + "s"}>
          <stop stopOpacity=".47" />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="134" cy="87" rx="132" ry="8" fill={ref("s")} />
      <path
        d={roof + " L225 75 H43 L12 71 Z"}
        stroke={c}
        strokeWidth="1.2"
        fill={ref("p")}
      />
      <path d={glass} fill={ref("glass")} stroke="#161b20" strokeWidth="2" />
      <path
        d="M145 13L138 37M188 15L185 36"
        stroke={coupe ? "none" : "#17191c"}
        strokeWidth="5"
      />
      <path
        d="M80 42 L233 38 M81 67 L187 63"
        stroke="white"
        opacity=".64"
        strokeWidth="1.7"
      />
      <path
        d="M92 39L88 51L92 69H178L191 48L189 37M141 39L139 55L142 68"
        fill="none"
        stroke={c}
        strokeWidth=".87"
        opacity=".8"
      />
      <path d="M14 55L38 49L32 55L14 58Z" fill="#fff" stroke="#50535b" />
      <path d="M255 44L233 42L241 49L255 50Z" fill="#b2221d" />
      <path
        d="M11 62L28 60L23 67H12M252 60L244 61L247 66H253M69 71H197V76H69Z"
        fill="#202128"
      />
      <path d="M89 39Q82 31 93 30L100 34L99 39Z" fill={c} />
      <path
        d="M124 46h8m43 -2h8"
        stroke={c}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {[56, 214].map((x) => (
        <g key={x} transform={"translate(" + x + " 68)"}>
          <path
            d="M-24 6C-27 -35 27 -35 24 6"
            fill="#121316"
            stroke={c}
            strokeWidth="2"
          />
          <circle r="20" fill="#1d1e20" />
          <circle r="14" stroke="#b4b4b4" strokeWidth="2" fill="#292b2d" />
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              transform={"rotate(" + 36 * i + ")"}
              d="M-2 0 L-1 -14 L1 -13 L2 0Z"
              fill={ref("hub")}
            />
          ))}
          <circle r="4" stroke="#999" fill="#24272b" />
        </g>
      ))}
    </svg>
  );
}
