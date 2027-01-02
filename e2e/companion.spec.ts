import { expect, test } from "./fixtures";
import { devSignIn, uniqueEmail } from "./dev-sign-in";
import { companionText as t, t as messages } from "../src/i18n/fi";

test("the companion requires sign-in and records a rated visit without toggling it off", async ({
  page,
  assertPageClean,
  resetPageClean,
}) => {
  await page.goto("/companion");
  await expect(page).toHaveURL(/\/sign-in/);
  await devSignIn(page, uniqueEmail("companion"), "/companion");
  resetPageClean();
  await page.getByLabel(t.query).fill("Intervallum");
  await page.getByRole("button", { name: t.search }).click();
  const show = page
    .getByRole("article")
    .filter({ hasText: "Intervallum" })
    .first();
  await expect(show).toBeVisible();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      if (process.env.COMPANION_SCREENSHOTS)
        await page.screenshot({
          path: `/tmp/kura-${width}-${colorScheme}.png`,
        });
    }
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    await show.locator("summary").click();
    if (!attempt) await show.getByLabel(t.rating).selectOption("5");
    await show.getByRole("button", { name: t.visit }).click();
    await expect(show.getByRole("status")).toContainText(t.saved);
    await page.reload();
    await expect(show).toContainText(t.visited);
  }
  await page.goto("/my/visited");
  await expect(page.getByRole("link", { name: /Intervallum/ })).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: messages.ui.rating.stars("5"),
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  assertPageClean();
});

test("production-style Worker has no companion access by default", async ({
  request,
}) => {
  const response = await request.post("/api/companion", {
    data: { action: "profile" },
  });
  expect(response.status()).toBe(404);
  expect(response.headers()["cache-control"]).toContain("no-store");
});
