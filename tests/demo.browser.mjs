import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
const test = await fixture();
const { base, password } = test;
const b = await chromium.launch({
  channel: process.env.CHROMIUM_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const p = await b.newPage({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(process.env.CI ? 45000 : 12000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("401"))
      errors.push(m.text().slice(0, 190));
  });
  p.on("request", (r) => {
    if (r.url().startsWith("http") && !r.url().startsWith(base + "/"))
      errors.push("Solicitud externa inesperada");
  });
  const at = async (s) => {
    const admin = s.startsWith("panel");
    const url = base + (admin ? "/admin#/" : "/#/") + (admin ? s.slice(6) : s);
    if (p.url().split("#")[0] !== url.split("#")[0]) await p.goto(url);
    else await p.evaluate((u) => (location.href = u), url);
    await p.locator("h1").first().waitFor();
    await p.waitForTimeout(120);
  };
  const btn = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const link = (name) =>
    p.getByRole("link", { name, exact: true }).first().click();
  const field = (key, value) =>
    p
      .locator('[name="' + key + '"]')
      .first()
      .fill(value);
  const visible = (name) =>
    p.getByText(name, { exact: false }).first().waitFor({ state: "visible" });
  const idle = async () => {
    await p.waitForSelector("[aria-busy=false]");
    assert.equal(
      await p.locator("[role=alert]").count(),
      0,
      await p
        .locator("[role=alert]")
        .allTextContents()
        .then((x) => x.join()),
    );
  };
  try {
    await p.goto(base);
    await p.waitForSelector(".stage.loaded", { timeout: 45000 });
    // Con movimiento reducido, la entrega aparece quieta y ambas escenas se eligen a mano.
    const stage = p.locator(".stage");
    const phase = () => stage.getAttribute("data-phase");
    assert.equal(await phase(), "ready");
    await p.locator("#work").click();
    assert.equal(await phase(), "repair");
    assert.equal(await p.locator("#work").getAttribute("aria-pressed"), "true");
    await p.locator("#finish").click();
    assert.equal(await phase(), "ready");
    await btn("Iniciar giro");
    await p.waitForFunction(
      () => document.querySelector("#deg").textContent !== "000°",
    );
    await p.getByRole("button", { name: "Pausar giro" }).press("Space");
    await p.getByRole("button", { name: "Iniciar giro" }).waitFor();
    await p.setViewportSize({ width: 1440, height: 960 });
    assert.equal(await p.locator(".workshop, .workshop-detail").count(), 0);
    await link("Sobre nosotros");
    await p
      .getByRole("heading", { name: "Sobre nosotros", level: 1 })
      .waitFor();
    await p.locator(".workshop img").evaluate((img) => img.decode());
    await link("Servicios");
    await p.locator(".catalog .gold").first().click();
    await field("name", "Cliente Prueba");
    await field("phone", "000000099");
    await field("brand", "BMW");
    await field("model", "320i");
    await field("plate", "DEMO98");
    await field("reason", "Mantenimiento con recojo");
    await p.locator("[name=pickup]").check();
    await btn("Enviar solicitud");
    await visible("Solicitud registrada");
    await btn("Continuar por WhatsApp");
    await p.keyboard.press("Escape");
    assert.equal(await p.getByText("Acceso al panel").count(), 0);
    await p.goto(base + "/admin");
    await field("username", "admin");
    await field("password", password);
    await btn("Iniciar sesión");
    await visible("Pendientes");
    await link("Servicios");
    await btn("Solicitudes");
    await p.locator(".srow").filter({ hasText: "Cliente Prueba" }).click();
    await field("summary", "Confirmado");
    await p.locator("[name=confirm]").check();
    await btn("Guardar seguimiento");
    await idle();
    await btn("Vincular y preparar cotización");
    await visible("Presupuesto inicial");
    await p.locator('path[aria-label="Capó"]').first().press("Enter");
    await btn("Emitir cotización");
    await p.locator(".print").waitFor();
    await p.getByRole("button", { name: "Imprimir o guardar PDF" }).waitFor();
    await p.locator(".print .facts").waitFor();
    await p.emulateMedia({ media: "print" });
    await p.evaluate(() => document.fonts.ready);
    const print = await p.pdf({ preferCSSPageSize: true });
    await p.emulateMedia({ media: "screen" });
    assert.ok(print.length > 10000);
    assert.equal(
      print.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length,
      1,
    );
    const guest = await b.newPage();
    guest.setDefaultTimeout(8000);
    guest.on("pageerror", (e) => errors.push(e.message));
    const privateLink = async () =>
      p.getByText("Vista del cliente", { exact: true }).getAttribute("href");
    const first = await privateLink();
    await guest.goto(first);
    await guest.getByText("Aprobar todo", { exact: true }).click();
    await guest.getByText("Respuesta registrada").waitFor();
    await p.reload();
    await btn("Crear orden");
    await field("place", "Domicilio de muestra");
    await btn("Guardar cita");
    await field("km", "81000");
    await field("condition", "Sin daños");
    await field("keys", "Una llave");
    await field("ref", "Confirmación simulada");
    await p.locator("[name=none]").check();
    await p.locator("input[type=file]").setInputFiles("src/assets/top.png");
    await p.locator(".thumb").first().waitFor();
    await p.getByLabel("Anotación").fill("Rayón en puerta izquierda");
    await btn("Confirmar recepción");
    await visible("Evaluación técnica");
    await p.locator("textarea").first().fill("Marcha estable");
    for (const item of await p.locator(".examitem summary").all())
      await item.click();
    for (const select of await p.locator(".testrow select").all())
      await select.selectOption("Sin observaciones");
    await p.getByLabel("Fuente o motivo").fill("Registro del cliente");
    await btn("Cerrar y recotizar");
    await link("Crear revisión");
    for (const [i, name, price] of [
      [1, "Filtro", "50"],
      [2, "Ajuste", "100"],
    ]) {
      await btn("Agregar ítem");
      await p.locator(".itemline").nth(i).getByLabel("Descripción").fill(name);
      await p.locator(".itemline").nth(i).getByLabel("Precio").fill(price);
    }
    await p.locator("[name=validated]").check();
    await btn("Emitir cotización");
    const second = await privateLink();
    assert.notEqual(first, second);
    await guest.goto(second);
    await guest.locator("[name=check0]").check();
    await guest.locator("[name=check1]").check();
    await guest.getByText("Enviar selección", { exact: true }).click();
    await guest.getByText("Respuesta registrada").waitFor();
    await guest
      .getByText("Enviar selección", { exact: true })
      .waitFor({ state: "hidden" });
    await guest.goto(first);
    await guest.getByText("El enlace ya no está vigente").waitFor();
    await guest.close();
    await p.reload();
    await link("Duplicar y editar");
    await p.locator(".itemline").first().waitFor();
    assert.equal(await p.locator(".itemline").count(), 2);
    await p.locator("[name=validated]").check();
    await btn("Emitir cotización");
    await fieldByLabel("Referencia de respaldo", "Confirmado por WhatsApp");
    async function fieldByLabel(label, text) {
      await p.getByLabel(label).first().fill(text);
    }
    await btn("Aprobar todo");
    await idle();
    await btn("Resumen");
    await link("Abrir el checklist");
    await p.locator(".workrow").first().waitFor();
    for (const box of await p.locator(".workrow input[type=checkbox]").all())
      await box.check();
    await btn("Guardar avance");
    await idle();
    await p.reload();
    await btn("Pasar a control de calidad");
    await btn("Lista para entregar");
    await link("Registrar cobro");
    await p
      .locator("form")
      .filter({ hasText: "Guardar costo" })
      .getByLabel("Importe")
      .fill("600");
    await btn("Guardar costo");
    await idle();
    await p.locator("input[name=complete]").click();
    await idle();
    await p.locator("input[name=complete]:checked").waitFor();
    await btn("Registrar cobro");
    await visible("Pago completo");
    await link("Preparar la entrega");
    await p.locator("[name=keys]").check();
    await p.locator("[name=objects]").check();
    await field("feedback", "Conforme");
    await btn("Confirmar entrega");
    await idle();
    await link("Finanzas");
    await btn("Reportes");
    await visible("Margen directo");
    await p
      .locator(".record")
      .filter({ hasText: "OS-0023" })
      .filter({ hasText: "400.00" })
      .first()
      .waitFor();
    console.log(
      "Recorrido completo · solicitud, croquis, recepción, foto, selección, revisión, checklist, costo, cobro, entrega y margen.",
    );
    for (const width of [360, 390, 768, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      for (const route of [
        "inicio",
        "servicios",
        "como-trabajamos",
        "sobre-nosotros",
        "evaluacion",
        "panel",
        "panel/servicios",
        "panel/servicios?tablero=1",
        "panel/nuevo",
        "panel/finanzas",
        "panel/solicitudes",
        "panel/pendientes",
        "panel/clientes",
        "panel/vehiculos",
        "panel/ordenes",
        "panel/checklist",
        "panel/cotizaciones/nueva",
        "panel/ordenes/OS-0006/trabajo",
        "panel/ordenes/OS-0003/evaluacion",
        "panel/cobros",
        "panel/cobros/registrar",
        "panel/reportes",
        "panel/recordatorios",
        "panel/configuracion",
      ]) {
        await at(route);
        assert.ok(await p.locator("h1").count(), route);
        assert.equal(
          await p.evaluate(() => document.body.scrollWidth),
          width,
          route,
        );
      }
    }
    await at("panel/checklist?tipo=evaluacion");
    await p.locator(".record").filter({ hasText: "OS-0003" }).click();
    await visible("Evaluación técnica");
    await at("panel");
    const menu = p.locator("#main-menu");
    assert.deepEqual(await menu.locator("a").allTextContents(), [
      "Inicio",
      "Servicios",
      "Clientes",
      "Finanzas",
    ]);
    assert.equal(await menu.locator(".nav-group a:visible").count(), 0);
    await p.getByRole("searchbox").fill("DE-M006");
    await p.locator(".results a").filter({ hasText: "OS-0006" }).click();
    await link("Abrir el checklist");
    await p.locator(".workrow").first().waitFor();
    await btn("Historial");
    await p.waitForURL("**/OS-0006/historial");
    await p.setViewportSize({ width: 360, height: 820 });
    await link("Servicios");
    await btn("Tablero");
    await p.locator(".lane").first().waitFor();
    await btn("Lista");
    await p.getByRole("searchbox").fill("OS-0006");
    await p.locator(".srow[href]").click();
    await p
      .getByLabel("Sección del servicio")
      .selectOption({ label: "Trabajos" });
    await p.locator(".workrow").first().waitFor();
    await link("Finanzas");
    await btn("Saldos pendientes");
    await link("Registrar un cobro");
    await p.locator("main").getByRole("searchbox").fill("DEM008");
    await p.locator(".record").filter({ hasText: "OS-0008" }).click();
    await visible("Compromiso vencido");
    await link("Inicio");
    await link("Nuevo servicio");
    await visible("Buscar cliente o vehículo");
    await p.setViewportSize({ width: 1440, height: 900 });
    await at("panel/ordenes");
    await p.locator("main").getByRole("searchbox").fill("OS-0006");
    await p.locator(".orderline").first().waitFor();
    assert.equal(await p.locator(".orderline").count(), 1);
    await at("panel/ordenes/OS-0023/fotos");
    await p.locator(".thumb").waitFor();
    await visible("Rayón en puerta izquierda");
    await at("panel/cotizaciones");
    await link("Carpetas por cliente");
    await p
      .locator(".record")
      .filter({ hasText: "Cliente Prueba" })
      .first()
      .click();
    await btn("Cotizaciones");
    await visible("Cotizaciones (3)");
    await at("panel/reportes");
    assert.equal(await p.locator(".months button").count(), 12);
    await p.locator(".months button:enabled").first().click();
    assert.ok((await p.getByLabel("Desde").inputValue()).endsWith("-01-01"));
    await at("panel/personal");
    await btn("Añadir persona");
    await field("username", "tecnico");
    await field("name", "Sandro");
    await field("password", password);
    await p.getByLabel("Perfil y permisos").selectOption("Técnico");
    await btn("Guardar cuenta");
    await visible("Cuenta guardada");
    await at("panel/acceso");
    await btn("Cerrar sesión");
    await field("username", "tecnico");
    await field("password", password);
    await btn("Iniciar sesión");
    await visible("Pendientes");
    await at("panel/cobros");
    await visible("Tu perfil no tiene acceso");
    await at("panel/configuracion");
    await visible("Tu perfil no tiene acceso");
    assert.deepEqual(errors, []);
    console.log(
      "Rutas y anchos verificados. Permisos del técnico verificados.",
    );
  } catch (e) {
    console.log(
      "En",
      p.url(),
      errors,
      await p
        .locator("body")
        .innerText()
        .then((t) => t.slice(-780)),
    );
    throw e;
  }
} finally {
  await b.close();
  await test.close();
}
