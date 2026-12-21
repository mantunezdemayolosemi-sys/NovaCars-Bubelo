import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
const test = await fixture();
const b = await chromium.launch({
  channel: process.env.CHROMIUM_CHANNEL || "chrome",
});
const p = await b.newPage({ viewport: { width: 1540, height: 950 } });
p.setDefaultTimeout(process.env.CI ? 30000 : 6500);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("dialog", (d) => d.accept());
let saves = 0;
p.on("request", (r) => {
  if (r.url().endsWith("/staff/execute")) saves++;
});
async function snapshot() {
  const response = await p.request.post(test.base + "/api/staff/state", {
    data: {},
    headers: { "X-Bubelo": "1", Origin: test.base },
  });
  const { db } = await response.json();
  return [db.clients.length, db.cars.length, db.cases.length, db.intake?.step];
}
try {
  await p.goto(test.base + "/admin");
  await p.locator("[name=username]").fill("admin");
  await p.locator("[name=password]").fill(test.password);
  await p.getByText("Iniciar sesión").click();
  await p.getByLabel("Perfil de administración").click();
  await p.getByText("Comparar escritorio y celular").click();
  const large = p.frameLocator('iframe[title="Escritorio"]'),
    small = p.frameLocator('iframe[title="Celular"]');
  const click = (frame, name) =>
    frame.getByRole("button", { name, exact: true }).click();
  const open = (frame, name) =>
    frame.getByRole("link", { name, exact: true }).click();
  for (const frame of [small, large]) {
    await frame.getByRole("heading", { name: "Pendientes" }).waitFor();
    assert.equal(await frame.locator("nav a").count(), 4);
    assert.ok(
      await frame
        .locator("body")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
  }
  const [clients, cars, cases] = await snapshot();
  await open(small, "Servicios");
  await click(large, "Tablero");
  await small.locator(".lane").first().waitFor();
  await open(large, "Nuevo servicio");
  await small.locator(".formbox").getByRole("searchbox").fill("DEM006");
  await large.locator(".pick").filter({ hasText: "DEM006" }).click();
  await click(small, "Continuar");
  await large.locator(".chosen").waitFor();
  await click(large, "Continuar");
  await small.locator(".formbox select").selectOption({ index: 1 });
  await large
    .locator(".formbox input[required]")
    .fill("Revisión de suspensión");
  await click(small, "Guardar y salir");
  await large.getByText("Continuar servicio guardado").waitFor();
  await p.reload();
  await small.getByText("Continuar servicio guardado").click();
  await large.locator(".formbox input[required]").waitFor();
  assert.equal(
    await large.locator(".formbox input[required]").inputValue(),
    "Revisión de suspensión",
  );
  assert.deepEqual(await snapshot(), [clients, cars, cases, 4]);
  await click(large, "Crear y cotizar");
  for (const f of [small, large])
    await f.getByText("Presupuesto inicial").waitFor();
  assert.deepEqual(await snapshot(), [clients, cars, cases + 1, undefined]);
  assert.equal(saves, 2);
  assert.deepEqual(errors, []);
  await p.getByText("Volver al panel").click();
  await p.getByText("Presupuesto inicial").waitFor();
  console.log(
    "Comparación, navegación, borrador y alta única con cliente y vehículo existentes verificados.",
  );
} catch (e) {
  console.log(
    p.url(),
    errors,
    await p.locator("[role=alert]").allTextContents(),
  );
  throw e;
} finally {
  await b.close();
  await test.close();
}
