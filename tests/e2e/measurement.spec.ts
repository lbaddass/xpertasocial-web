import { expect, test } from "@playwright/test";

test("measurement stays off until a visitor chooses and can be changed", async ({ page, context }) => {
  const externalTags: string[] = [];
  page.on("request", (request) => {
    if (/googletagmanager\.com|facebook\.net|google-analytics\.com/.test(request.url())) {
      externalTags.push(request.url());
    }
  });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Preferencias de medición" })).toBeVisible();
  expect(externalTags).toEqual([]);
  await page.getByRole("button", { name: "Rechazar", exact: true }).click();
  expect((await context.cookies()).find((cookie) => cookie.name === "xs_measurement_consent")?.value).toBe("none");
  await page.getByRole("button", { name: "Preferencias de medición" }).click();
  await page.getByRole("checkbox", { name: "Estadísticas" }).check();
  await page.getByRole("button", { name: "Guardar selección" }).click();
  expect((await context.cookies()).find((cookie) => cookie.name === "xs_measurement_consent")?.value).toBe("a");
});
