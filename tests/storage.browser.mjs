import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const browser = await chromium.launch({
  channel: process.env.CHROMIUM_CHANNEL || "chrome",
});
try {
  const context = await browser.newContext();
  const bundle = await readFile("dist/bubelo.js", "utf8");
  await context.route("**/*", (route) =>
    route.fulfill(
      route.request().url().endsWith("domain.js")
        ? { contentType: "text/javascript", body: bundle }
        : {
            contentType: "text/html",
            body: "<!doctype html><title>Pruebas de persistencia</title>",
          },
    ),
  );
  const page = await context.newPage();
  await page.goto("http://localhost:4180/");
  const saved = await page.evaluate(async () => {
    const {
      localRepository: repo,
      commit,
      configureDelivery,
    } = await import("/domain.js");
    const initial = await repo.read();
    const { next } = await commit(
      repo,
      initial,
      "Administración",
      (tx) => configureDelivery(tx, true),
      new Map([["a", new Blob(["archivo de prueba"])]]),
    );
    return { old: initial.revision, current: next.revision };
  });
  await page.reload();
  const result = await page.evaluate(async ({ old }) => {
    const {
      localRepository: repo,
      restore,
      evidence,
    } = await import("/domain.js");
    const db = await repo.read();
    const file = await (await repo.file("a")).text();
    let conflict = false,
      invalid = false;
    try {
      await repo.save(old, db);
    } catch {
      conflict = true;
    }
    try {
      await evidence(
        new File(["x"], "a.png", { type: "image/png" }),
        "",
        "Sandro",
      );
    } catch {
      invalid = true;
    }
    await restore(repo, { db, role: "Administración" }, true);
    return {
      current: db.revision,
      allowed: db.allowExceptions,
      conflict,
      invalid,
      file,
      reset: !(await repo.read()).allowExceptions && !(await repo.file("a")),
    };
  }, saved);
  assert.deepEqual(result, {
    current: saved.current,
    allowed: true,
    conflict: true,
    invalid: true,
    file: "archivo de prueba",
    reset: true,
  });
  console.log(
    "Chrome · Persistencia, conflicto, archivo inválido y restauración verificados.",
  );
} finally {
  await browser.close();
}
