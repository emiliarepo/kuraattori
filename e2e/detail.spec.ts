import { t } from "../src/i18n/fi";
import { e2eToday } from "./clock";
import { expect, test } from "./fixtures";

const kiasmaMapDestination =
  /(?:maps\.apple\.com\/\?q=|google\.com\/maps\/search\/\?api=1&query=)Nykytaiteen%20museo%20Kiasma%2C%20Mannerheiminaukio%202%2C%2000100%20Helsinki/;

test("exhibition detail page shows a TimeBar and similar exhibitions", async ({
  page,
  assertPageClean,
}) => {
  await page.goto("/feed");
  await page
    .getByRole("link", { name: /Oliver Beer/ })
    .first()
    .click();

  await expect(
    page.getByRole("heading", { name: /Oliver Beer/, level: 1 }),
  ).toBeVisible();
  await expect(page.locator("aside").getByRole("progressbar")).toBeVisible();
  await expect(page.locator("aside")).toContainText(
    "Mannerheiminaukio 2, 00100 Helsinki",
  );
  await expect(
    page.getByRole("link", {
      name: "Näytä kartalla: Nykytaiteen museo Kiasma",
    }),
  ).toHaveAttribute("href", kiasmaMapDestination);

  const similar = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Samankaltaisia" }) });
  await expect(similar.getByRole("link").first()).toBeVisible();

  const visit = page.getByRole("region", { name: t.pages.detail.visitInfo });
  await expect(visit).toContainText("Mannerheiminaukio");
  await visit.getByRole("link", { name: t.pages.detail.planWith }).click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === "/trip/day" &&
      url.searchParams.get("city") === "Helsinki" &&
      (url.searchParams.get("date") ?? "") > e2eToday(),
  );
  await expect(
    page.getByRole("checkbox", { name: /Oliver Beer/ }),
  ).toBeChecked();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(1);

  assertPageClean();
});

test("museum page shows its visit address and map link", async ({
  page,
  assertPageClean,
}) => {
  await page.goto("/museums/nykytaiteen-museo-kiasma");
  await expect(
    page.getByText("Mannerheiminaukio 2, 00100 Helsinki"),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "Näytä kartalla: Nykytaiteen museo Kiasma",
    }),
  ).toHaveAttribute("href", kiasmaMapDestination);
  assertPageClean();
});

test("the venue under the exhibition title opens the museum without changing the dark canvas", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/feed");
  await page
    .getByRole("link", { name: /Oliver Beer/ })
    .first()
    .click();
  const link = page
    .locator(".detail-intro")
    .getByRole("link", { name: "Nykytaiteen museo Kiasma", exact: true });
  await expect(link).toBeVisible();
  const canvas = () =>
    page.locator("html").evaluate((el) => getComputedStyle(el).backgroundColor);
  const background = await canvas();
  await link.click();
  await expect(page).toHaveURL(/\/museums\/nykytaiteen-museo-kiasma$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Nykytaiteen museo Kiasma" }),
  ).toBeVisible();
  expect(await canvas()).toEqual(background);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.goBack();
  await expect(link).toBeVisible();
});
