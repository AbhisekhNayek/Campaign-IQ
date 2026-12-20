import { expect, test } from "@playwright/test";
import { demoEvidence } from "../lib/demo";

test("opens every workspace destination and keeps campaign history session-only by default", async ({
  page,
}) => {
  await page.goto("/workspace");
  const destinations = [
    "Campaign Studio",
    "Campaign History",
    "Scenario Simulator",
    "Evidence Explorer",
    "Agent Workflow",
    "Independent Evaluator",
    "Temporal Time Machine",
    "Decision Integrity Lab",
    "Settings",
    "Overview",
  ];
  for (const label of destinations) {
    await page
      .getByRole("navigation", { name: "Workspace navigation" })
      .getByRole("link", { name: label, exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: label, exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("link", { name: "New campaign", exact: true }).click();
  await page.getByLabel("Campaign name").fill("Session-only campaign");
  await page.getByRole("button", { name: "Run campaign" }).click();
  await expect(page.getByText("Verified plan", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("ciq.history.v1")),
  ).toBeNull();
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Channel comparison" }),
  ).toBeVisible();
  await expect(page.locator(".recharts-wrapper")).toBeVisible();
  await page
    .getByRole("link", { name: "Campaign History", exact: true })
    .click();
  await expect(
    page.getByRole("cell", { name: /^Session-only campaign/ }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("cell", { name: /^Session-only campaign/ }),
  ).toHaveCount(0);
});

test("recovers from a planner failure and keeps evidence review bounded as users page and search", async ({
  page,
}) => {
  await page.route(
    "**/api/campaigns/run",
    (route) =>
      route.fulfill({
        status: 503,
        json: {
          error: { status: 503, message: "Service temporarily unavailable" },
        },
      }),
    { times: 1 },
  );
  await page.goto("/workspace/studio");
  const error = page.getByRole("alert").filter({ hasText: "Action needed" });
  const run = page.getByRole("button", { name: "Run campaign", exact: true });
  await run.click();
  await expect(error).toContainText("Service temporarily unavailable");
  await run.click();
  await expect(page.getByText("Verified plan", { exact: true })).toBeVisible();
  await page
    .getByRole("link", { name: "Evidence Explorer", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Evidence Explorer", exact: true }),
  ).toBeVisible();
  const file = page.getByLabel("Evidence file", { exact: true });
  await file.setInputFiles({
    name: "bad.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("id,spend\na,broken"),
  });
  await expect(error).toBeVisible();
  const records = Array.from({ length: 55 }, (_, index) => ({
    ...demoEvidence[0],
    id: "TEST-PAGE-" + index,
    source: "Report " + index,
    synthetic: false,
  }));
  await file.setInputFiles({
    name: "reports.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(records)),
  });
  await expect(page.getByText("1–50 of 55 records")).toBeVisible();
  await page.getByRole("button", { name: "Next records" }).click();
  await expect(page.getByText("51–55 of 55 records")).toBeVisible();
  await page.getByRole("button", { name: "Previous records" }).click();
  await expect(page.getByText("1–50 of 55 records")).toBeVisible();
  await page
    .getByRole("textbox", { name: "Search evidence" })
    .fill("TEST-PAGE-54");
  const table = page.getByRole("region", { name: "Evidence records" });
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table).toContainText("Report 54");
  await expect(error).toHaveCount(0);
});
