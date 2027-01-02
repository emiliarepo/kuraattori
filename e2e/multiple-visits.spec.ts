import { type Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { e2eToday } from "./clock";
import { devSignIn, uniqueEmail } from "./dev-sign-in";
import { addDays } from "../src/domain/dates";
import { visitDate } from "../src/domain/visits";
import { t } from "../src/i18n/fi";

const EXHIBITION_TITLE = "Intervallum";
const detail = t.pages.detail;
const format = (day: string) =>
  new Intl.DateTimeFormat("fi-FI", {
    timeZone: "Europe/Helsinki",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).format(visitDate(day));

function responded(page: Page, procedure: string) {
  return page.waitForResponse(
    (response) => response.url().includes(procedure) && response.ok(),
  );
}

function nextConfirm(page: Page, accept: boolean) {
  return page.waitForEvent("dialog").then(async (dialog) => {
    const message = dialog.message();
    await (accept ? dialog.accept() : dialog.dismiss());
    return message;
  });
}

test("add, edit and remove visit days on the detail page, with a guard before clearing them", async ({
  page,
  assertPageClean,
  resetPageClean,
}) => {
  const today = e2eToday();
  const earlier = addDays(today, -3);
  await devSignIn(page, uniqueEmail("multiple-visits"), "/");
  resetPageClean();
  await page
    .getByRole("link", { name: new RegExp(EXHIBITION_TITLE) })
    .first()
    .click();
  await page.waitForURL(/\/exhibitions\//);
  const detailUrl = page.url();
  const visited = page.getByRole("button", {
    name: t.pages.detail.logVisit,
    exact: true,
  });
  await Promise.all([
    responded(page, "userExhibition.setStatus"),
    visited.click(),
  ]);
  await expect(page.getByText(detail.visitedOn(format(today)))).toBeVisible();
  await expect(
    page.getByRole("button", { name: detail.removeVisit, exact: true }),
  ).toHaveCount(0);

  const summary = `${detail.visitedOn(format(today))} · ${detail.visitCount(2)}`;
  const newVisit = page.getByRole("group", { name: detail.newVisit });
  async function addVisit(day: string, note: string) {
    await page.getByRole("button", { name: detail.addVisit }).click();
    await newVisit.getByLabel(detail.visitDate).fill(day);
    await newVisit.getByLabel(detail.visitNote).fill(note);
    await Promise.all([
      responded(page, "userExhibition.addVisit"),
      newVisit.getByRole("button", { name: detail.addVisit }).click(),
    ]);
    await expect(page.getByText(summary)).toBeVisible();
  }
  await addVisit(earlier, "Toinen kerta");

  await page.getByRole("button", { name: detail.addVisit }).click();
  await newVisit.getByLabel(detail.visitDate).fill(earlier);
  await newVisit.getByRole("button", { name: detail.addVisit }).click();
  await expect(newVisit.getByRole("alert")).toHaveText(detail.duplicateVisit);
  await newVisit.getByRole("button", { name: detail.cancelVisit }).click();

  await page.reload();
  const earlierVisit = page.getByRole("group", {
    name: detail.visitLegend(format(earlier)),
  });
  await expect(earlierVisit.getByLabel(detail.visitNote)).toHaveValue(
    "Toinen kerta",
  );
  await earlierVisit.getByLabel(detail.visitNote).fill("Toinen kerta, opas");
  await Promise.all([
    responded(page, "userExhibition.updateVisit"),
    earlierVisit.getByRole("button", { name: detail.saveVisit }).click(),
  ]);

  await page.goto("/my/visited");
  await expect(page.getByText(summary)).toBeVisible();
  await expect(page.getByText("Toinen kerta, opas")).toBeVisible();
  await page.goto(detailUrl);

  const removeConfirm = nextConfirm(page, true);
  await Promise.all([
    responded(page, "userExhibition.removeVisit"),
    earlierVisit
      .getByRole("button", { name: detail.removeVisit, exact: true })
      .click(),
  ]);
  expect(await removeConfirm).toBe(detail.removeVisitConfirm(format(earlier)));
  await expect(earlierVisit).toHaveCount(0);
  await expect(page.getByText(detail.visitedOn(format(today)))).toBeVisible();
  await expect(
    page.getByRole("button", { name: detail.removeVisit, exact: true }),
  ).toHaveCount(0);

  await addVisit(earlier, "");
  const interested = page.getByRole("button", {
    name: t.ui.status.interested,
    exact: true,
  });
  const dismissed = nextConfirm(page, false);
  await interested.click();
  expect(await dismissed).toBe(detail.clearVisitsConfirm(2));
  await expect(page.getByText(detail.logged, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(summary)).toBeVisible();

  const accepted = nextConfirm(page, true);
  await Promise.all([
    responded(page, "userExhibition.setStatus"),
    interested.click(),
  ]);
  await accepted;
  await page.reload();
  await expect(interested).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(detail.visitDate)).toHaveCount(0);

  assertPageClean();
});

test("logging, correcting and undoing a visit stays on the exhibition", async ({
  page,
}) => {
  await devSignIn(
    page,
    uniqueEmail("inline-visit"),
    "/exhibitions/intervallum-nakymia-kiertokulkuihin",
  );
  const url = page.url();
  const log = page.getByRole("button", { name: detail.logVisit, exact: true });
  await log.click();
  await expect(page.getByText(detail.logged, { exact: true })).toBeVisible();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    EXHIBITION_TITLE,
  );
  await page.getByRole("button", { name: detail.changeDay }).click();
  await page
    .getByLabel(detail.visitDate, { exact: true })
    .fill(addDays(e2eToday(), -2));
  await page
    .getByRole("button", { name: detail.cancelVisit, exact: true })
    .click();
  await page.getByRole("button", { name: detail.changeDay }).click();
  await expect(page.getByLabel(detail.visitDate, { exact: true })).toHaveValue(
    e2eToday(),
  );
  const yesterday = addDays(e2eToday(), -1);
  await page.getByLabel(detail.visitDate, { exact: true }).fill(yesterday);
  await page
    .getByRole("button", { name: detail.saveVisit, exact: true })
    .click();
  await expect(
    page.getByText(detail.visitedOn(format(yesterday))),
  ).toBeVisible();
  await page.getByRole("button", { name: detail.undoLog, exact: true }).click();
  await expect(log).toBeVisible();
  await expect(page).toHaveURL(url);
});

test("a logged visit keeps its ticket in the museum gallery", async ({
  page,
}) => {
  const path = "/exhibitions/intervallum-nakymia-kiertokulkuihin";
  await devSignIn(page, uniqueEmail("gallery-visit"), path);
  await Promise.all([
    responded(page, "userExhibition.setStatus"),
    page.getByRole("button", { name: detail.logVisit, exact: true }).click(),
  ]);
  await expect(page.getByText(detail.logged, { exact: true })).toBeVisible();
  await page.locator('main a[href^="/museums/"]').first().click();
  await expect(page).toHaveURL(/\/museums\//);
  await expect(
    page.locator('.ticket-grid a[href="' + path + '"]'),
  ).toBeVisible();
});
