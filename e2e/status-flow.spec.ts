import { expect, test } from "./fixtures";
import { devSignIn, uniqueEmail } from "./dev-sign-in";
import { t } from "../src/i18n/fi";

const EXHIBITION_TITLE = "Intervallum";

test("heart from a rail, then mark Käyty on the detail page", async ({
  page,
  assertPageClean,
  resetPageClean,
}) => {
  await devSignIn(page, uniqueEmail("status-flow"), "/");
  resetPageClean();

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("userExhibition.setStatus") &&
        response.request().method() === "POST",
    ),
    page
      .getByRole("button", {
        name: new RegExp(`Kiinnostaa: ${EXHIBITION_TITLE}`),
      })
      .first()
      .click(),
  ]);

  await page.goto("/my/interested");
  await expect(
    page.getByRole("link", { name: new RegExp(EXHIBITION_TITLE) }),
  ).toBeVisible();

  await page
    .getByRole("link", { name: new RegExp(EXHIBITION_TITLE) })
    .first()
    .click();
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("userExhibition.setStatus") &&
        response.request().method() === "POST",
    ),
    page
      .getByRole("button", { name: t.ui.status.visited, exact: true })
      .click(),
  ]);
  await expect(
    page.getByRole("button", { name: t.ui.status.visited, exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.goto("/my/interested");
  await expect(
    page.getByRole("link", { name: new RegExp(EXHIBITION_TITLE) }),
  ).toHaveCount(0);

  await page.goto("/my/visited");
  await expect(
    page.getByRole("link", { name: new RegExp(EXHIBITION_TITLE) }),
  ).toBeVisible();

  assertPageClean();
});

test("empty lists lead to discovery and logged visits lead to the passport and year", async ({
  page,
}) => {
  await devSignIn(page, uniqueEmail("empty-to-visit"), "/my/interested");
  await expect(page.getByText(t.pages.my.saveHint)).toBeVisible();
  await page.getByRole("link", { name: t.landing.browse }).click();
  await expect(page).toHaveURL("/exhibitions");

  await page.goto("/my/visited");
  await expect(page.getByText(t.pages.my.visitHint)).toBeVisible();
  await page.getByRole("link", { name: t.pages.my.findVisited }).click();
  await expect(page).toHaveURL("/exhibitions");
  await page
    .getByRole("searchbox", { name: t.pages.browse.search, exact: true })
    .fill(EXHIBITION_TITLE);
  await expect(page).toHaveURL("/exhibitions?q=Intervallum");
  await page
    .getByRole("link", { name: /Intervallum/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: t.ui.status.visited, exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: t.pages.detail.addVisit, exact: true }),
  ).toBeVisible();

  await page.goto("/my/visited");
  const history = page.getByRole("region", { name: t.pages.my.savings.label });
  await expect(history.locator('a[href^="/my/year/"]')).toHaveAttribute(
    "href",
    /^\/my\/year\/\d{4}$/,
  );
  await history.getByRole("link", { name: t.pages.my.seePassport }).click();
  await expect(page).toHaveURL("/my/passport");
  await expect(page.getByText(/^1 \/ \d+ museota$/)).toBeVisible();
});
