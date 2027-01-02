import { type Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { devSignIn, uniqueEmail } from "./dev-sign-in";
import { t } from "../src/i18n/fi";

const EXHIBITION_TITLE = "Intervallum";

function rated(page: Page) {
  return page.waitForResponse(
    (response) =>
      response.url().includes("userExhibition.setRating") && response.ok(),
  );
}

test("rate a visit on the detail page, then change and clear it in Käydyt", async ({
  page,
  assertPageClean,
  resetPageClean,
}) => {
  await devSignIn(page, uniqueEmail("visit-rating"), "/");
  resetPageClean();
  await page
    .getByRole("link", { name: new RegExp(EXHIBITION_TITLE) })
    .first()
    .click();
  await Promise.all([
    page.waitForResponse((response) =>
      response.url().includes("userExhibition.setStatus"),
    ),
    page
      .getByRole("button", { name: t.pages.detail.logVisit, exact: true })
      .click(),
  ]);

  const five = page.getByRole("button", {
    name: t.ui.rating.stars("5"),
    exact: true,
  });
  const two = page.getByRole("button", {
    name: t.ui.rating.stars("2"),
    exact: true,
  });
  const group = page.getByRole("group", {
    name: t.ui.rating.group,
    exact: true,
  });
  await expect(group.getByRole("button")).toHaveCount(5);
  const saved = rated(page);
  await five.click();
  await expect(five).toHaveAttribute("aria-pressed", "true");
  await saved;
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(five).toBeVisible();
      expect(
        await group.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      await expect(group.locator('svg[fill="currentColor"]')).toHaveCount(5);
    }
  }
  await page.reload();
  await expect(five).toHaveAttribute("aria-pressed", "true");

  await page.goto("/my/visited");
  await expect(five).toHaveAttribute("aria-pressed", "true");
  await Promise.all([rated(page), two.click()]);
  await expect(two).toHaveAttribute("aria-pressed", "true");
  await expect(five).toHaveAttribute("aria-pressed", "false");
  await Promise.all([rated(page), two.click()]);
  await expect(two).toHaveAttribute("aria-pressed", "false");

  await page.reload();
  await expect(five).toHaveAttribute("aria-pressed", "false");
  await expect(two).toHaveAttribute("aria-pressed", "false");

  assertPageClean();
});
