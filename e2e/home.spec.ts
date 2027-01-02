import { devSignIn, uniqueEmail } from "./dev-sign-in";
import { expect, test } from "./fixtures";
import { t } from "../src/i18n/fi";

test("anonymous feed renders every rail", async ({ page, assertPageClean }) => {
  await page.goto("/feed");

  await expect(page.getByText(t.pages.signIn.home)).toBeVisible();

  for (const title of [
    t.pages.home.endingSoon,
    t.pages.home.new,
    t.pages.home.upcoming,
  ]) {
    const section = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: title }) });
    await expect(section.getByRole("link").first()).toBeVisible();
  }

  assertPageClean();
});

test("poster controls wrap and link to the exhibition on screen", async ({
  page,
}) => {
  await page.goto("/feed");
  const home = t.pages.home;
  const poster = page.getByRole("region", { name: home.featured });
  const open = poster.getByRole("link", { name: home.openExhibition });
  const first = await open.getAttribute("href");
  const steps = poster.getByRole("button", { pressed: false });
  await expect(steps.first()).toBeVisible();
  const next = poster.getByRole("button", { name: home.nextExhibition });
  const previous = poster.getByRole("button", {
    name: home.previousExhibition,
  });
  await previous.click();
  await expect(open).not.toHaveAttribute("href", first!);
  await next.click();
  await expect(open).toHaveAttribute("href", first!);
  await next.press("ArrowRight");
  await expect(open).not.toHaveAttribute("href", first!);
  await steps.first().click();
  await expect(open).toHaveAttribute("href", first!);
  await next.click();
  const selected = await poster
    .getByRole("button", { pressed: true })
    .getAttribute("aria-label");
  await expect(
    poster.getByRole("heading", { name: selected!, exact: true }),
  ).toBeVisible();
  await open.click();
  await expect(
    page.getByRole("heading", { level: 1, name: selected!, exact: true }),
  ).toBeVisible();
});

test("swiping the poster changes the sign-in return destination", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const home = t.pages.home;
  const poster = page.getByRole("region", { name: home.featured });
  const open = poster.getByRole("link", { name: home.openExhibition });
  const first = await open.getAttribute("href");
  await page.waitForLoadState("networkidle");
  await poster.evaluate((target) => {
    const touch = (clientX: number) =>
      new Touch({ identifier: 1, target, clientX, clientY: 120 });
    target.dispatchEvent(
      new TouchEvent("touchstart", { bubbles: true, touches: [touch(300)] }),
    );
    target.dispatchEvent(
      new TouchEvent("touchmove", { bubbles: true, touches: [touch(200)] }),
    );
    if (!target.hasAttribute("data-dragging"))
      throw new Error("Deck did not follow swipe");
    target.dispatchEvent(
      new TouchEvent("touchend", {
        bubbles: true,
        changedTouches: [touch(40)],
      }),
    );
  });
  await expect(poster).not.toHaveAttribute("data-dragging");
  await expect(open).not.toHaveAttribute("href", first!);
  const destination = await open.getAttribute("href");
  await poster
    .getByRole("link", { name: new RegExp(home.signInToSave) })
    .click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === "/sign-in" &&
      url.searchParams.get("callbackUrl") === destination,
  );
});

test("a saved poster stays marked when returning to the feed", async ({
  page,
}) => {
  await devSignIn(page, uniqueEmail("saved-poster"), "/feed");
  const poster = page.getByRole("region", { name: t.pages.home.featured });
  const heart = poster.getByRole("button", {
    name: new RegExp(t.ui.status.interested),
  });
  await expect(heart).toHaveAttribute("aria-pressed", "false");
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("userExhibition.setStatus") && response.ok(),
    ),
    heart.click(),
  ]);
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
});

for (const width of [390, 1280]) {
  test(`switching exhibitions keeps the deck controls and following content in place at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const poster = page.getByRole("region", { name: t.pages.home.featured });
    const next = poster.getByRole("button", {
      name: t.pages.home.nextExhibition,
    });
    const gallery = page.getByRole("heading", {
      name: t.pages.home.endingSoon,
    });
    const top = async () => [
      await next.evaluate((el) => el.getBoundingClientRect().top + scrollY),
      await gallery.evaluate((el) => el.getBoundingClientRect().top + scrollY),
    ];
    await expect(gallery).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const initial = await top();
    for (const step of await poster.locator("button[aria-pressed]").all()) {
      await step.click();
      await expect(step).toHaveAttribute("aria-pressed", "true");
      expect(await top()).toEqual(initial);
    }
  });
}

for (const width of [390, 1280]) {
  test(`ticket faces meet their stubs in grids and rails at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    for (const selector of [".ticket-grid", ".card-rail"]) {
      const row = page.locator(selector).first();
      await expect(row.locator(".ticket").nth(1)).toBeAttached();
      const bounds = await row.evaluate((list) => {
        const tickets = Array.from(list.querySelectorAll(".ticket")).slice(
          0,
          2,
        );
        tickets[0]!.querySelector(".ticket-title")!.textContent = "Taide";
        tickets[1]!.querySelector(".ticket-title")!.textContent =
          "Värejä ja siveltimen kulkua – maalauksia kokoelmasta";
        return tickets.map((el) => {
          const rect = (selector: string) =>
            el.querySelector(selector)!.getBoundingClientRect();
          return [
            rect(".ticket-copy").bottom,
            rect(".ticket-stub").top,
            rect(".ticket-title").top,
          ];
        });
      });
      for (const [bottom, top] of bounds)
        expect(Math.abs(bottom! - top!)).toBeLessThan(1);
      expect(bounds[0]).toEqual(bounds[1]);
    }
  });
}
