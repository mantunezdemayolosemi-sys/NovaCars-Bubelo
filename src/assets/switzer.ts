// La compilación sin conexión usa IBM Plex Sans si no se pudo obtener Switzer.
const files = import.meta.glob<string>("./switzer*.woff2", {
  eager: true,
  query: "?url",
  import: "default",
});
const source = files["./switzer.woff2"];
if (source) {
  document.fonts.add(
    new FontFace("Switzer", `url("${source}") format("woff2")`, {
      weight: "100 900",
      display: "swap",
    }),
  );
}
