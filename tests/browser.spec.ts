import { test, expect, type Page } from "@playwright/test";
import { unzipSync } from "fflate";
import { readFileSync } from "node:fs";
test.use({ channel: "chrome" });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const click = (page: Page, name: string) => button(page, name).click();
const shots = async (page: Page, name: string) => {
  await expect(page.locator(".poster img")).toHaveCount(2, { timeout: 20000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((x) => x.decode()));
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    animations: "disabled",
    path: ".playwright-cli/" + name + ".png",
    fullPage: true,
  });
};
for (const [width, height] of [
  [1440, 960],
  [390, 844],
]) {
  test("handover " + width, async ({ page: a }) => {
    test.setTimeout(90000);
    await a.setViewportSize({ width, height });
    await a.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:5173");
    const size = width === 390 ? "phone" : "desktop";
    await row(a, "Monsoon Press Fest").click();
    await shots(a, size);
    const artwork = a.waitForEvent("download");
    await click(a, "Download v2");
    expect(
      readFileSync(await (await artwork).path()).equals(
        readFileSync("artwork/v2.png"),
      ),
    ).toBeTruthy();
    await click(a, "Preview graduation");
    await expect(a.getByRole("dialog")).toContainText("Only the outgoing");
    await a.keyboard.press("Escape");
    await expect(button(a, "Preview graduation")).toBeFocused();
    await click(a, "Preview graduation");
    const pending = a.waitForEvent("popup");
    await a.getByRole("dialog").getByText("Open incoming tab").click();
    const b = await pending;
    await b.setViewportSize({ width, height });
    await expect(button(b, "Printer brief")).toBeDisabled();
    await b.reload();
    await expect(b.locator(".person")).toContainText("Incoming");
    await a.bringToFront();
    await expect(a.locator(".person")).toContainText("Outgoing");
    await click(a, "Share with design leads");
    await click(a, "Confirm share");
    await expect(
      a.getByText("Rehearsal needed", { exact: true }),
    ).toBeVisible();
    await b.bringToFront();
    await b.evaluate(() => window.dispatchEvent(new Event("focus")));
    await click(b, "Printer brief");
    await expect(b.getByRole("dialog")).toContainText("120 copies");
    await click(b, "Close");
    await b.locator(".resources button").last().click();
    await expect(b.getByRole("dialog")).toContainText(
      "Approved for print — v2",
    );
    await click(b, "Close");
    await click(b, "Select v3");
    await click(b, "Create print pack");
    await expect(b.getByRole("alert")).toContainText(
      "signed approval names v2",
    );
    await click(b, "Select v2");
    async function pack(v: string) {
      const file = b.waitForEvent("download");
      await click(b, "Create print pack");
      const zip = unzipSync(readFileSync(await (await file).path()));
      expect(Object.keys(zip)).toEqual([
        "monsoon-" + v + ".png",
        "printer-brief.txt",
        "approval-" + v + ".txt",
      ]);
      expect(
        readFileSync("artwork/" + v + ".png").equals(
          zip["monsoon-" + v + ".png"],
        ),
      ).toBeTruthy();
      expect(Buffer.from(zip["approval-" + v + ".txt"]).toString()).toContain(
        "Approved for print — " + v,
      );
      expect(Buffer.from(zip["printer-brief.txt"]).toString()).toContain(
        "120 copies",
      );
      await expect(b.locator(".status")).toHaveText("Rehearsed");
    }
    await pack("v2");
    await shots(b, size + "-rehearsed");
    await a.bringToFront();
    await a.reload();
    await expect(a.locator(".status")).toHaveText("Rehearsed");
    await click(a, "Change approval");
    await a.getByRole("button", { name: /Approve v3/ }).click();
    await expect(a.locator(".status")).toHaveText("Rehearsal needed");
    await b.reload();
    await expect(b.getByText("Approval changed. Run again.")).toBeVisible();
    await click(b, "Select v3");
    await pack("v3");
    await b.reload();
    await expect(b.locator(".status")).toHaveText("Rehearsed");
    await click(b, "History (2)");
    await expect(b.getByRole("dialog")).toContainText("Past");
    await click(b, "Close");
    await b.locator(".person").click();
    await click(b, "Fresh demo");
    await click(b, "Start fresh demo");
    await row(b, "Monsoon Press Fest").click();
    await expect(b.locator(".status")).toHaveText("Access blocked");
    await a.reload();
    await expect(a.locator(".status")).toHaveText("Rehearsed");
  });
}
test("duplicate, edit and switch without changing the source", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:5173");
  await row(page, "Monsoon Press Fest").click();
  await click(page, "Edit or duplicate task");
  await click(page, "Duplicate task");
  await page.getByLabel("New fictional task name").fill("Orbit Poster Night");
  await page.getByLabel("Incoming role").fill("Studio lead");
  await page.getByLabel("Handover note").fill("Check the trim.");
  await page.getByLabel("Approved poster").selectOption("v3");
  await click(page, "Create task");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Orbit Poster Night",
  );
  await expect(page.locator(".sub")).toContainText("Studio lead");
  await expect(page.locator(".record")).toContainText("v3");
  await click(page, "Edit or duplicate task");
  await page.getByLabel("Replacement brief").fill("60 copies on matte paper.");
  await click(page, "Save changes");
  await click(page, "Printer brief");
  await expect(page.getByRole("dialog")).toContainText("60 copies");
  await click(page, "Close");
  await click(page, "Handover vault");
  await click(page, "Monsoon Press Fest");
  await expect(page.locator(".record")).toContainText("v2");
  await expect(page.locator(".sub")).toContainText("Design lead");
});
const row = (p: Page, name: string) =>
  p.locator(".row").filter({ hasText: name });
async function capture(p: Page, name: string) {
  await p.evaluate(async () => {
    await document.fonts.ready;
  });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  await p.screenshot({
    animations: "disabled",
    path: ".playwright-cli/" + name + ".png",
  });
}
const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:5173";
for (const width of [1366, 390])
  test("society " + width, async ({ page: a }) => {
    test.setTimeout(75000);
    const viewport = { width, height: width === 390 ? 844 : 768 };
    await a.setViewportSize(viewport);
    await a.goto(origin);
    await expect(a.locator(".row")).toHaveCount(3, { timeout: 20000 });
    await expect(a.locator(".overview")).toContainText(
      "2 blocked · 1 ready · 0 complete",
    );
    await capture(a, "overview-" + width);
    await click(a, "Preview graduation");
    await expect(a.getByRole("dialog")).toContainText("Mira must share access");
    await expect(
      a.getByRole("dialog").getByText("Open incoming tab"),
    ).toBeVisible();
    await a.keyboard.press("Escape");
    await expect(button(a, "Preview graduation")).toBeFocused();
    await click(a, "Share for Sponsor follow-up");
    await expect(a.getByRole("dialog")).toContainText(
      "Orbit delivery instructions",
    );
    await a.keyboard.press("Escape");
    await row(a, "Sponsor follow-up").click();
    await expect(a.locator(".inspector")).toBeVisible();
    await capture(a, "sponsor-" + width);
    if (width === 390) await a.locator(".person").click();
    else await click(a, "Preview graduation");
    const popup = a.waitForEvent("popup");
    await a.getByRole("dialog").getByText("Open incoming tab").click();
    const b = await popup;
    await b.setViewportSize(viewport);
    await expect(b.locator(".inspector")).toContainText("Private record");
    await expect(b.locator("body")).not.toContainText(
      "Orbit delivery instructions",
    );
    await a.bringToFront();
    await click(a, "Share club copy");
    await click(a, "Confirm share");
    await expect(a.locator(".success")).toContainText("Club copy shared");
    await b.bringToFront();
    await b.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(b.locator(".dependencies")).toContainText(
      "Orbit delivery instructions",
    );
    await b.locator(".dependencies button").first().click();
    await expect(b.getByRole("dialog")).toContainText("partnership desk");
    await click(b, "Close");
    for (const item of await b.getByRole("checkbox").all()) await item.check();
    await b
      .getByLabel("Handover note")
      .fill("Send the close-up to Orbit and keep the signed proof.");
    await click(b, "Accept handover");
    await expect(b.locator(".proof")).toContainText("Accepted by Dev");
    await b.reload();
    await expect(b.locator(".proof")).toContainText("signed proof");
    if (width === 390) await click(b, "Back to handover");
    await expect(b.locator(".overview")).toContainText(
      "1 blocked · 1 ready · 1 complete",
    );
    await row(b, "Workshop venue").click();
    await b.locator(".dependencies button").first().click();
    await expect(b.getByRole("dialog")).toContainText(
      "Faculty coordinator · 7 days",
    );
    await click(b, "Close");
    await b.getByLabel("Approval route").selectOption("Faculty coordinator");
    await b.getByLabel("Lead time").selectOption("3");
    await click(b, "Prepare venue request");
    await expect(b.getByRole("alert")).toContainText("Check the approval");
    await b.getByLabel("Lead time").selectOption("7");
    await click(b, "Prepare venue request");
    await expect(b.locator(".proof")).toContainText("Studio 3");
    await capture(b, "venue-" + width);
    await a.bringToFront();
    await a.getByRole("link", { name: "Vault" }).click();
    await a.getByLabel("Search vault").fill("no matches xyz");
    await expect(a.locator(".library")).toContainText("No records found");
    await a.getByLabel("Search vault").fill("Sponsor commitments");
    await a.locator(".library button").click();
    await click(a, "Edit record");
    await a
      .getByLabel("Contents")
      .fill("Keep a second close-up for the annual report.");
    await click(a, "Save record");
    await expect(a.locator(".success")).toBeVisible();
    await b.bringToFront();
    await b.evaluate(() => window.dispatchEvent(new Event("focus")));
    await b
      .getByRole("navigation", { name: "Society" })
      .getByRole("link", { name: "Handover" })
      .click();
    await expect(row(b, "Sponsor")).toContainText("Inputs changed");
    await expect(row(b, "Workshop")).toContainText("Venue draft validated");
    await capture(b, "review-" + width);
    await b.getByRole("link", { name: "Activity" }).click();
    await expect(b.locator(".library")).toContainText("Accepted");
    await expect(b.locator(".library")).toContainText("Rehearsed");
    await capture(b, "activity-" + width);
  });
test("blank responsibility using a new record survives refresh", async ({
  page: a,
}) => {
  await a.goto(origin);
  await a.getByRole("link", { name: "Vault" }).click();
  await click(a, "New record");
  await a.getByLabel("Record title").fill("Ink shelf");
  await a.getByLabel("Contents").fill("Count the sealed tins on shelf four.");
  await a.getByLabel("Visibility").selectOption("club");
  await click(a, "Save record");
  await expect(a.locator(".library")).toContainText("Ink shelf");
  await capture(a, "vault");
  await a
    .getByRole("navigation", { name: "Society" })
    .getByRole("link", { name: "Handover" })
    .click();
  await click(a, "New task");
  await a.getByLabel("Task title").fill("Stock check");
  await a.getByLabel("Owner role").fill("Supply lead");
  await a
    .getByLabel("Instructions and lesson")
    .fill("Record the inventory on Friday.");
  await a.getByLabel("Ink shelf").check();
  await click(a, "Create task");
  await expect(a.locator(".inspector")).toContainText("Stock check");
  await a.reload();
  await expect(a.locator(".inspector")).toContainText("Supply lead");
  const popup = a.waitForEvent("popup");
  await a.locator(".inspector .primary").click();
  const b = await popup;
  await b.getByLabel("Ink shelf").check();
  await b
    .getByLabel("Handover note")
    .fill("Report the sealed tins to the club.");
  await b.getByLabel("I accept responsibility").check();
  await click(b, "Accept handover");
  await expect(b.locator(".proof")).toContainText("Accepted by Dev");
  await a.reload();
  await expect(a.locator(".proof")).toContainText("sealed tins");
});

test("private resource editing, keyboard access and error recovery", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin);
  await page.getByRole("link", { name: "Vault" }).click();
  await page.getByLabel("Filter vault").selectOption("Delivery note");
  await page.locator(".library button").press("Enter");
  await click(page, "Edit record");
  await page.getByLabel("Contents").fill("Send a fictional note to Orbit.");
  await click(page, "Save record");
  await expect(page.locator(".success")).toHaveText("Vault record saved.");
  await page.locator(".library button").click();
  await expect(page.getByRole("dialog")).toContainText(
    "Private to Mira · rev 2",
  );
  await click(page, "Close");
  await page
    .getByRole("navigation", { name: "Society" })
    .getByRole("link", { name: "Handover" })
    .click();
  await click(page, "Share for Sponsor follow-up");
  await page.route(
    "**/api/transfer",
    (r) =>
      r.fulfill({ status: 503, json: { message: "Temporary interruption" } }),
    { times: 1 },
  );
  await click(page, "Confirm share");
  await expect(page.getByRole("alert")).toContainText("Temporary interruption");
  await click(page, "Confirm share");
  await expect(page.locator(".success")).toContainText("Club copy shared");
  await expect(row(page, "Sponsor")).toContainText("Ready for a handover note");
});
test("graduation preview stays read-only, adapts at each width and respects reduced motion", async ({
  page,
}) => {
  const events: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/transfer")) events.push(r.postDataJSON().op);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin);
  await expect(page.locator(".row")).toHaveCount(3);
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [375, 812],
    [360, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(
      page.getByRole("navigation", { name: "Society" }),
    ).toBeVisible();
    await expect(page.locator(".layersArt")).toBeVisible();
    await expect(page.locator(".flight")).toHaveCSS("animation-name", "none");
    const launch = button(page, "Preview graduation");
    await launch.focus();
    await page.keyboard.press("Enter");
    const preview = page.getByRole("dialog");
    await expect(preview).toContainText("6 of 8");
    const box = await preview.boundingBox();
    expect(
      box &&
        box.x >= 0 &&
        box.y >= 0 &&
        box.x + box.width <= width + 1 &&
        box.y + box.height <= height + 1,
    ).toBeTruthy();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(launch).toBeFocused();
  }
  expect(events.filter((op) => op !== "state")).toEqual(["start"]);
  const popup = page.waitForEvent("popup");
  await click(page, "Open Dev’s tab");
  const dev = await popup;
  await expect(dev.locator(".person")).toContainText("Incoming");
  await click(dev, "Preview graduation");
  await expect(dev.getByRole("dialog")).not.toContainText(
    "Orbit delivery instructions",
  );
  await dev.keyboard.press("Escape");
  await dev.getByRole("link", { name: "Vault" }).click();
  await dev.getByLabel("Search vault").fill("Orbit delivery instructions");
  await expect(dev.locator(".library")).toContainText("No records found");
  await click(page, "Share for Sponsor follow-up");
  await click(page, "Confirm share");
  await expect(page.locator(".success")).toBeVisible();
  await click(page, "Preview graduation");
  await expect(page.getByRole("dialog")).toContainText("7 of 8");
});
test("safe recovery from expired, private, missing, server and offline responses", async ({
  page,
}) => {
  test.setTimeout(65000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin);
  await expect(page.locator(".row")).toHaveCount(3);
  await page.goto(origin + "/#task/no-such-job");
  await expect(page.getByRole("alert")).toContainText("Lost in the handover");
  await click(page, "Return to Handover");
  for (const [status, title] of [
    [403, "This resource is private"],
    [404, "Lost in the handover"],
    [500, "Something interrupted the transfer"],
    [503, "Connection interrupted"],
    [0, "Connection interrupted"],
    [401, "Your session has ended"],
  ] as const) {
    await page.route(
      "**/api/transfer",
      (r) =>
        status === 0
          ? r.abort("internetdisconnected")
          : status === 500
            ? r.fulfill({
                status,
                contentType: "text/html",
                body: "<h1>internal sentinel</h1>",
              })
            : r.fulfill({
                status,
                json: { code: "private", message: "internal sentinel" },
              }),
      { times: 1 },
    );
    await page.reload();
    await expect(page.getByRole("alert")).toContainText(title);
    await expect(page.locator("body")).not.toContainText("internal sentinel");
    await capture(page, "recovery-" + status);
    if (status === 401) {
      await click(page, "Fresh demo");
      await click(page, "Start fresh demo");
    } else if (status === 403 || status === 404)
      await click(page, "Return to Handover");
    else await click(page, "Retry connection");
    await expect(page.locator(".row")).toHaveCount(3);
  }
});
test("conflict keeps unsaved record text, activity shows actual events and filters", async ({
  page,
}) => {
  await page.goto(origin);
  await page.getByRole("link", { name: "Vault" }).click();
  await click(page, "New record");
  await page.getByLabel("Record title").fill("Workshop materials");
  await page.getByLabel("Contents").fill("Keep spare inks");
  let attempts = 0;
  await page.route(
    "**/api/transfer",
    (r) => {
      attempts++;
      return r.fulfill({
        status: 409,
        json: { code: "stale", message: "Record changed" },
      });
    },
    { times: 1 },
  );
  await click(page, "Save record");
  await expect(page.getByRole("alert")).toContainText("Something changed");
  await expect(button(page, "Refresh and review")).toBeInViewport();
  await capture(page, "recovery-409");
  await click(page, "Refresh and review");
  await expect(page.getByLabel("Contents")).toHaveValue("Keep spare inks");
  expect(attempts).toBe(1);
  await click(page, "Close");
  await page
    .getByRole("navigation", { name: "Society" })
    .getByRole("link", { name: "Handover" })
    .click();
  await click(page, "Share for Sponsor follow-up");
  await click(page, "Confirm share");
  await expect(page.locator(".success")).toContainText("Club copy shared");
  await page.getByRole("link", { name: "Activity" }).click();
  await page.getByLabel("Filter activity").selectOption("Evidence");
  await expect(page.locator(".journal")).toContainText("No matching events");
  await page.getByLabel("Filter activity").selectOption("Access");
  await expect(page.locator(".journal")).toContainText("Shared a club copy");
  await click(page, "View responsibility");
  await expect(page.locator(".inspector")).toContainText("Sponsor follow-up");
  await page.goBack();
  await expect(page.locator(".journal")).toBeVisible();
  await page.goForward();
  await expect(page.locator(".inspector")).toBeVisible();
});
