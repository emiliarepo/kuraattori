import { expect, test } from "./fixtures";
import { devSignIn, uniqueEmail } from "./dev-sign-in";
import { t } from "../src/i18n/fi";

test.use({ viewport: { width: 390, height: 844 } });

test("profile tabs scroll sideways only", async ({ page }) => {
  await devSignIn(page, uniqueEmail("profile-tabs"), "/settings/interests");
  const tabs = page.getByRole("navigation", { name: t.ui.nav.profile });
  const overflow = await tabs.evaluate(
    (nav) => nav.scrollHeight - nav.clientHeight,
  );
  expect(overflow).toBe(0);
});

test("the bottom bar adds no extra padding outside the installed app", async ({
  page,
}) => {
  await page.goto("/feed");
  const paddingBottom = await page
    .locator("nav")
    .filter({ has: page.getByRole("link", { name: t.ui.nav.browse }) })
    .last()
    .evaluate((nav) => getComputedStyle(nav).paddingBottom);
  expect(paddingBottom).toBe("0px");
});

test("Omat tabs fit or scroll sideways, never vertically", async ({ page }) => {
  await devSignIn(page, uniqueEmail("my-tabs"), "/my/visited");
  const tabs = page.getByRole("navigation", { name: t.ui.nav.mine });
  const box = await tabs.evaluate((nav) => ({
    vertical: nav.scrollHeight - nav.clientHeight,
    right: nav.getBoundingClientRect().right,
  }));
  expect(box.vertical).toBe(0);
  expect(box.right).toBeLessThanOrEqual(390);
  await page.goto("/my/hidden");
  const active = tabs.locator('[aria-current="page"]');
  await expect(active).toHaveAttribute("href", "/my/hidden");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [390, 320, 412, 375]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(active).toBeInViewport({ ratio: 0.99 });
  }
});

test("mobile tabs distinguish the current destination and leave the poster controls clear", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: t.ui.nav.main });
  const tabs = nav.getByRole("link");
  await expect(tabs).toHaveCount(5);
  for (const name of [
    t.ui.nav.home,
    t.ui.nav.browse,
    t.ui.nav.trip,
    t.ui.nav.mine,
    t.ui.nav.profile,
  ]) {
    const link = nav.getByRole("link", { name, exact: true });
    await expect(link).toHaveText(name);
    await expect(link.locator("svg")).toBeVisible();
  }
  await expect(nav.getByRole("link", { name: t.ui.nav.home })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const next = page.getByRole("button", { name: t.pages.home.nextExhibition });
  await expect(next).toBeVisible();
  const box = (await next.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual((await nav.boundingBox())!.y);
  const browse = nav.getByRole("link", { name: t.ui.nav.browse });
  await browse.click();
  await expect(browse).toHaveAttribute("aria-current", "page");
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
});
