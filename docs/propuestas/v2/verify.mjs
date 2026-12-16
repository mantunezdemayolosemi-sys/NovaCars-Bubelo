import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: process.env.CHROMIUM_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const url = new URL("./Bubelo-v2.html", import.meta.url).href;
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 180));
  });
  page.on("request", (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url());
  });
  await page.goto(url);
  await page.waitForSelector(".stage.loaded");
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() =>
    Array.from(document.fonts)
      .filter((f) => f.status === "loaded")
      .map((f) => f.family.replaceAll('"', "")),
  );
  for (const name of ["Switzer", "Barlow Semi Condensed", "IBM Plex Mono"])
    assert.ok(fonts.includes(name), name);
  const angle = () => page.locator("#deg").innerText();
  assert.equal(await angle(), "000°");
  for (const width of [1440, 768, 390, 360]) {
    await page.setViewportSize({ width, height: width > 1000 ? 960 : 930 });
    await page.waitForTimeout(350);
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    if (process.env.CAPTURE)
      await page.screenshot({ path: "home" + width + ".jpg", quality: 93 });
    if (width <= 900) await page.locator(".top .burger").click();
    await page.locator(".access").click();
    await page.waitForSelector("#board:visible");
    await page.evaluate(() => document.fonts.ready);
    assert.ok(
      await page.evaluate(() =>
        Array.from(document.fonts).some(
          (f) => f.family.includes("IBM Plex Sans") && f.status === "loaded",
        ),
      ),
    );
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    if (process.env.CAPTURE)
      await page.screenshot({
        path: "dashboard" + width + ".jpg",
        quality: 93,
      });
    await page.locator("#warnings button").first().click();
    assert.match(await page.locator("dialog").innerText(), /400.00/);
    await page.keyboard.press("Escape");
    await page.locator("aside .identity").click();
    await page.waitForSelector("#home:visible");
  }
  await page.locator("#motion").click();
  await page.waitForFunction(
    () => document.querySelector("#deg").textContent !== "000°",
  );
  await page.locator("#motion").click();
  const paused = await angle();
  await page.waitForTimeout(250);
  assert.equal(await angle(), paused);
  await page.locator("canvas").press("ArrowLeft");
  assert.notEqual(await angle(), paused);
  const before = await angle();
  const box = await page.locator("canvas").boundingBox();
  await page.mouse.move(box.x + 80, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 60, { steps: 5 });
  await page.mouse.up();
  assert.notEqual(await angle(), before);
  assert.deepEqual(errors, []);
  console.log(
    "Propuesta verificada · Fuentes, navegación, saldo, movimiento reducido, pausa, teclado, arrastre y cuatro anchos sin solicitudes externas.",
  );
} finally {
  await browser.close();
}
