import { e2eToday } from "./clock";
import { expect, test } from "./fixtures";
import { devSignIn, uniqueEmail } from "./dev-sign-in";
import { t } from "../src/i18n/fi";

test("plan a museum day from the trip tab and save it", async ({
  page,
  assertPageClean,
  resetPageClean,
}) => {
  const today = e2eToday();
  await devSignIn(page, uniqueEmail("day-planner"), "/");
  resetPageClean();

  await page
    .getByRole("navigation", { name: "Päänavigaatio" })
    .getByRole("link", { name: t.ui.nav.trip })
    .first()
    .click();
  await page.waitForURL("**/trip");
  await page.goto(`/trip?place=Helsinki&from=${today}&to=${today}`);
  await page.getByRole("button", { name: t.pages.trip.planDaySubmit }).click();
  await page.waitForURL(/\/trip\/day\?.*city=Helsinki/);

  const boxes = page
    .getByRole("listitem")
    .filter({ hasNotText: t.pages.day.closedOn })
    .getByRole("checkbox");
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await page.getByRole("button", { name: t.pages.day.plan }).click();

  const itinerary = page.getByRole("region", { name: t.pages.day.itinerary });
  await expect(itinerary.getByRole("listitem")).toHaveCount(2);
  await expect(
    itinerary.getByRole("link", { name: t.pages.day.showRoute }),
  ).toHaveAttribute("href", /google\.com\/maps\/dir\/|maps\.apple\.com/);

  const calendarHref = await itinerary
    .getByRole("link", { name: t.pages.day.addToCalendar })
    .getAttribute("href");
  const calendar = await page.request.get(calendarHref!);
  expect(calendar.headers()["content-type"]).toContain("text/calendar");
  expect((await calendar.text()).match(/BEGIN:VEVENT/g)).toHaveLength(2);

  await itinerary.getByRole("button", { name: t.pages.trip.save }).click();
  await expect(page.getByText(t.pages.trip.saved)).toBeVisible();
  await expect(
    page.getByRole("region", { name: t.pages.trip.savedTrips }),
  ).toContainText("Helsinki");

  const planUrl = page.url();
  await page.goto("/");
  await page.goBack();
  await expect(page).toHaveURL(planUrl);
  await expect(itinerary.getByRole("listitem")).toHaveCount(2);
  assertPageClean();
});

test("saved exhibitions open as editable stops without saving a trip", async ({
  page,
  assertPageClean,
  resetPageClean,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await devSignIn(page, uniqueEmail("saved-day"), "/my/interested");
  resetPageClean();
  const copy = t.pages.my.savedDay;
  for (const title of ["Intervallum", "Edith Karlson"]) {
    await page.goto(`/exhibitions?q=${encodeURIComponent(title)}`);
    const save = page
      .getByRole("button", { name: new RegExp(t.ui.status.heartLabel(title)) })
      .first();
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("userExhibition.setStatus") && response.ok(),
      ),
      save.click(),
    ]);
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await expect(save).toBeEnabled();
  }
  await page.goto("/my/interested");
  const picker = page.getByRole("region", { name: t.pages.trip.planDay });
  await expect(picker.getByRole("combobox")).toHaveValue("Helsinki");
  await expect(picker).toContainText(copy.matches(2));
  await picker.getByRole("button", { name: copy.saturday }).click();
  await expect(
    picker.getByLabel(t.pages.day.date, { exact: true }),
  ).not.toHaveValue(e2eToday());
  await expect(picker).toContainText(copy.matches(1));
  await picker.getByRole("button", { name: t.pages.hours.label }).click();
  await picker.getByRole("link", { name: copy.route }).click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === "/trip/day" &&
      url.searchParams.get("date") === e2eToday() &&
      url.searchParams.get("ids")?.split(",").length === 2,
  );
  const route = page.getByRole("region", { name: t.pages.day.itinerary });
  await expect(route.getByRole("listitem").first()).toBeInViewport();
  const editDay = page.getByText(t.pages.day.changeDay, { exact: true });
  await editDay.click();
  await expect(
    page.getByRole("combobox", { name: t.pages.day.city }),
  ).toHaveValue("Helsinki");
  await editDay.click();
  await expect(route).toContainText("Edith Karlson");
  await expect(route).toContainText("Intervallum");
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(2);
  await expect(
    page.getByRole("region", { name: t.pages.trip.savedTrips }),
  ).toHaveCount(0);

  await page.getByRole("checkbox", { name: /Edith Karlson/ }).uncheck();
  await page.getByRole("button", { name: t.pages.day.plan }).click();
  await expect(route).toHaveCount(0);
  await expect(
    page.getByRole("checkbox", { name: /Intervallum/ }),
  ).toBeChecked();
  await expect(page.getByText(t.pages.day.choose(2, 6))).toBeVisible();
  assertPageClean();
});
