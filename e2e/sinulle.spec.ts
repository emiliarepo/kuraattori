import { expect, test } from "./fixtures";
import { devSignIn, uniqueEmail } from "./dev-sign-in";
import { t } from "../src/i18n/fi";

test("dev sign-in, set an interest and a region, then Sinulle shows reasons", async ({
  page,
  assertPageClean,
  resetPageClean,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await devSignIn(page, uniqueEmail("sinulle"), "/settings/interests");
  resetPageClean();

  await expect(
    page.getByRole("heading", { name: t.profile.title }),
  ).toBeVisible();
  await page
    .getByRole("radiogroup", { name: "Taide", exact: true })
    .getByRole("radio", { name: t.ui.interest.interested })
    .click();
  await page.goto("/settings/regions");
  await page.getByRole("checkbox", { name: "Pääkaupunkiseutu" }).check();

  await page.goto("/");
  const next = page.getByRole("button", { name: t.pages.home.nextExhibition });
  const tabs = page.getByRole("navigation", { name: t.ui.nav.main });
  await expect(next).toBeVisible();
  expect(
    await next.evaluate((button) => button.getBoundingClientRect().bottom),
  ).toBeLessThanOrEqual(
    await tabs.evaluate((nav) => nav.getBoundingClientRect().top),
  );
  const forYou = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: t.pages.home.forYou }) });
  await expect(forYou.getByRole("link").first()).toBeVisible();
  await expect(forYou.getByText("Taide").first()).toBeVisible();
  const gallery = page.getByRole("heading", { name: t.pages.home.endingSoon });
  await expect(gallery).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const position = () =>
    gallery.evaluate((el) => el.getBoundingClientRect().top + scrollY);
  const initial = await position();
  const steps = page.locator(".deck-controls button[aria-pressed]");
  for (const step of await steps.all()) {
    await step.click();
    await expect(step).toHaveAttribute("aria-pressed", "true");
    expect(await position()).toEqual(initial);
  }

  assertPageClean();
});

test("Sinulle follows the region choice, and its Kaikki list shows the same picks", async ({
  page,
}) => {
  await devSignIn(page, uniqueEmail("sinulle-region"), "/settings/interests");
  await page
    .getByRole("radiogroup", { name: "Taide", exact: true })
    .getByRole("radio", { name: t.ui.interest.interested })
    .click();
  await expect(page.getByText(t.profile.saved)).toBeVisible();
  await page.goto("/settings/regions");
  await page.getByRole("checkbox", { name: "Pääkaupunkiseutu" }).check();
  await expect(page.getByText(t.profile.saved)).toBeVisible();

  await page.goto("/feed/for-you");
  const rows = page.getByRole("main").locator("ul > li");
  await expect(rows.first()).toBeVisible();
  for (const row of await rows.all())
    await expect(row).toContainText(/Helsinki|Espoo|Vantaa|Kauniainen/);
});

test("Uudet näyttelyt has a Kaikki list", async ({ page }) => {
  await page.goto("/feed");
  await page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: t.pages.home.new }) })
    .getByRole("link", { name: t.pages.home.seeAll })
    .click();
  await expect(page).toHaveURL(/\/feed\/new$/);
  await expect(page.getByRole("main").locator("ul > li").first()).toBeVisible();
});

test("optional formats and keywords persist and find an exhibition without onboarding", async ({
  page,
}) => {
  await devSignIn(page, uniqueEmail("discovery"), "/settings/interests");
  const copy = t.profile.formats;
  await page.locator("summary").filter({ hasText: copy.heading }).click();
  const media = page.getByRole("button", { name: copy.media, exact: true });
  await media.click();
  await page.getByLabel(copy.keywords).fill("Intervallum, intervallum");
  await page.getByRole("button", { name: copy.save }).click();
  await expect(page.getByText(t.profile.saved, { exact: true })).toBeVisible();
  await page.reload();
  await expect(media).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel(copy.keywords)).toHaveValue("Intervallum");
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
  await page.goto("/feed/for-you");
  await expect(
    page.getByText(copy.match("Intervallum"), { exact: false }).first(),
  ).toBeVisible();
});

test("Sinulle asks only on tap and restores the list on reset or denial", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let calls = 0;
    navigator.geolocation.getCurrentPosition = (success, failure) => {
      document.documentElement.dataset.located = String(++calls);
      if (calls === 1)
        success({
          coords: { latitude: 60.17, longitude: 24.94 },
        } as GeolocationPosition);
      else
        failure?.({
          code: 1,
          PERMISSION_DENIED: 1,
        } as GeolocationPositionError);
    };
  });
  await devSignIn(page, uniqueEmail("sinulle-geo"), "/settings/interests");
  await page
    .getByRole("radiogroup", { name: "Taide", exact: true })
    .getByRole("radio", { name: t.ui.interest.interested })
    .click();
  await expect(page.getByText(t.profile.saved)).toBeVisible();
  await page.goto("/feed/for-you");
  const setting = page.getByRole("switch", { name: t.profile.preferNearby });
  const tickets = page.locator("main .ticket-grid:visible .ticket-face");
  await expect(tickets.first()).toBeVisible();
  const before = await tickets.allTextContents();
  await expect(page.getByText(t.profile.preferNearby)).toHaveCount(0);
  await page.goto("/");
  await expect(
    page.getByRole("region", { name: t.pages.home.featured }),
  ).toBeVisible();
  await expect(page.getByText(t.profile.preferNearby)).toHaveCount(0);
  await page.goto("/settings/regions");
  await expect(setting).not.toBeChecked();
  expect(await page.locator("html").getAttribute("data-located")).toBeNull();
  await setting.click();
  await expect(setting).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-located", "1");
  const home = page
    .getByRole("navigation", { name: t.ui.nav.main })
    .getByRole("link", { name: t.ui.nav.home });
  await home.click();
  await expect(
    page.getByRole("region", { name: t.pages.home.featured }),
  ).toBeVisible();
  await page.goBack();
  await expect(setting).toBeChecked();
  await setting.click();
  await expect(setting).not.toBeChecked();
  await setting.click();
  await expect(page.getByText(t.pages.home.nearbyFailed)).toBeVisible();
  await expect(setting).not.toBeChecked();
  await home.click();
  await page
    .getByRole("link", {
      name: t.pages.home.seeAll + ": " + t.pages.home.forYou,
    })
    .click();
  await expect(page).toHaveURL(/\/feed\/for-you$/);
  await expect(tickets).toHaveCount(before.length);
  expect(await tickets.allTextContents()).toEqual(before);
});
