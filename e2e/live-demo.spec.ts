import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type { Trace } from "../lib/model";
import type { TemporalComparison } from "../lib/scenarios";

test("the mobile demo skips to content and recovers from a platform error", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(
    "**/api/demo",
    (route) =>
      route.fulfill({
        status: 504,
        contentType: "text/plain",
        body: "FUNCTION_INVOCATION_TIMEOUT",
      }),
    { times: 1 },
  );
  await page.goto("/demo");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main#main")).toBeFocused();
  await expect(
    page.getByRole("alert").filter({ hasText: "Action needed" }),
  ).toContainText("The service is temporarily unavailable.");
  await page.getByRole("button", { name: "Retry case" }).click();
  await expect(
    page.getByText("Plan independently verified", { exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("landing demo runs without Gemini and tours, compares, prints and exports a computed plan", async ({
  page,
}) => {
  const aiRequests: string[] = [];
  await page.route("**/api/ai/**", (route) => {
    aiRequests.push(route.request().url());
    return route.abort();
  });
  await page.addInitScript(() => {
    window.print = () => {
      document.body.dataset.printInvoked = "true";
    };
  });
  await page.goto("/");
  const started = page.waitForResponse((response) =>
    response.url().endsWith("/api/demo"),
  );
  await page.getByRole("link", { name: "Try Live Demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Marketing request" }),
  ).toBeVisible();
  const response = await started;
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("application/x-ndjson");
  expect(response.request().postDataJSON()).toEqual({
    operation: "run",
    caseId: "growth",
  });
  const constraints = page.getByRole("region", {
    name: "Channel spending constraints",
  });
  for (const label of ["Google Ads", "Meta Ads", "Email", "Display"])
    await expect(constraints.getByText(label, { exact: true })).toBeVisible();
  const next = page.getByRole("button", { name: "Next" });
  await next.click();
  await expect(
    page
      .getByRole("region", { name: "Synthetic evidence selection" })
      .getByRole("row"),
  ).toHaveCount(9);
  await next.click();
  await expect(
    page.getByText("Final campaign plan · Completed", { exact: false }),
  ).toBeVisible();
  await page
    .getByText("Final campaign plan · Completed", { exact: false })
    .click();
  const trace: Trace = JSON.parse(
    await page
      .locator("#demo-step-2")
      .locator("..")
      .locator("pre")
      .last()
      .innerText(),
  );
  expect(trace.status).toBe("Completed");
  expect(trace.outputs.allocated).toBe(10_000_000);
  expect(trace.inputs.verified).toBe(true);
  await next.click();
  await expect(
    page
      .getByRole("region", { name: "Demo budget allocation" })
      .getByRole("row"),
  ).toHaveCount(5);
  await next.click();
  await expect(
    page.getByText("Original plan verified", { exact: true }),
  ).toBeVisible();
  await next.click();
  await page.getByLabel("Comparison budget (INR)").fill("80000");
  await page.getByRole("button", { name: "Compare budgets" }).click();
  const changes = page.getByRole("region", {
    name: "Channel allocation changes",
  });
  await expect(changes.getByRole("row")).toHaveCount(5);
  await expect(page.getByText(/−?\$?₹20,000\.00/).first()).toBeVisible();
  await next.click();
  await expect(
    page.getByRole("heading", { name: "Temporal analysis" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Finish tour" }).click();
  await expect(
    page.getByRole("heading", { name: "Explore the results" }),
  ).toBeVisible();

  const downloaded = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export verification report" })
    .click();
  const report = await downloaded;
  expect(report.suggestedFilename()).toBe("campaigniq-demo-verification.json");
  const json = JSON.parse(await readFile(await report.path(), "utf8"));
  expect(json).toMatchObject({
    synthetic: true,
    executionId: trace.executionId,
    verified: true,
    fingerprint: trace.fingerprint,
    request: { currency: "INR", budget: 10_000_000 },
  });
  expect(json.checks).toContainEqual(
    expect.objectContaining({ name: "Budget conservation", status: "Passed" }),
  );
  await page.getByRole("button", { name: "Print campaign plan" }).click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-print-invoked",
    "true",
  );
  await page.emulateMedia({ media: "print" });
  const print = page.getByRole("article", { name: "Printable campaign plan" });
  await expect(
    print.getByRole("heading", { name: "Growth Campaign" }),
  ).toBeVisible();
  await expect(
    print.getByRole("region", { name: "Printable allocation" }),
  ).toBeVisible();
  await expect(print).toContainText(trace.fingerprint);
  await expect(page.getByRole("button", { name: "Reset demo" })).toBeHidden();
  expect(aiRequests).toEqual([]);
});

test("temporal case excludes late reports and reconstructs a different allocation after publication", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Temporal Safety" }).click();
  await expect(page.getByText("Excluded at original cutoff")).toBeVisible();
  const compared = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/demo") &&
      response.request().postDataJSON().operation === "timeline",
  );
  await page.getByRole("button", { name: "Compare evidence cutoffs" }).click();
  const timeline: TemporalComparison = await (await compared).json();
  expect(timeline.newlyAvailable).toEqual(["DEMO-D03", "DEMO-M03"]);
  const rows = page.getByRole("region", { name: "Evidence at both cutoffs" });
  for (const id of timeline.newlyAvailable) {
    const row = rows.getByRole("row").filter({ hasText: id });
    await expect(row.getByRole("cell").nth(1)).toHaveText(
      "Source was unavailable at decision time",
    );
    await expect(row.getByRole("cell").nth(2)).toHaveText("Included");
  }
  const [earlier, later] = timeline.snapshots;
  if (!earlier.result || !later.result)
    throw Error("Both cutoffs must produce plans");
  expect(
    earlier.result.plan.allocations.flatMap((row) => row.refs),
  ).not.toContain("DEMO-D03");
  expect(later.result.plan.allocations.flatMap((row) => row.refs)).toContain(
    "DEMO-D03",
  );
  expect(
    later.result.plan.allocations.find((row) => row.channel === "Display")
      ?.amount,
  ).toBeGreaterThan(
    earlier.result.plan.allocations.find((row) => row.channel === "Display")
      ?.amount ?? 0,
  );
  expect(
    earlier.result.evaluation.verified && later.result.evaluation.verified,
  ).toBe(true);
  await expect(
    page.getByRole("heading", { name: "Decision changes across cutoffs" }),
  ).toBeVisible();
});

test("integrity case checks multiple corruptions without changing the original, and resets on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo");
  await page.evaluate(() =>
    localStorage.setItem("ciq.history.v1", '[{"sentinel":true}]'),
  );
  await page.getByRole("button", { name: "Decision Integrity" }).click();
  await expect(
    page.getByText("Original plan verified", { exact: true }),
  ).toBeVisible();
  async function exportReport() {
    const downloaded = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Export verification report" })
      .click();
    return JSON.parse(await readFile(await (await downloaded).path(), "utf8"));
  }
  const original = await exportReport();
  expect(original).toMatchObject({
    verified: true,
    request: { name: "Decision Integrity" },
  });
  const evaluate = page.getByRole("button", { name: "Evaluate modified copy" });
  await evaluate.click();
  await expect(page.getByText("Trial rejected", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Independent evaluation checks" }).last(),
  ).toContainText("Budget conservation");
  await page.getByLabel("Trial modification").selectOption("future");
  await evaluate.click();
  await expect(page.getByText("Trial rejected", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Independent evaluation checks" }).last(),
  ).toContainText(/Temporal/i);
  expect(await exportReport()).toEqual(original);
  await page.getByRole("button", { name: "Restart tour" }).click();
  await expect(
    page.getByRole("heading", { name: "Marketing request" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(
    page.getByRole("heading", { name: "Budget allocation" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(
    page.getByRole("button", { name: "Growth Campaign" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("heading", { name: "Marketing request" }),
  ).toBeVisible();
  await expect(
    page.getByText("Plan independently verified", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("ciq.history.v1")),
  ).toBe('[{"sentinel":true}]');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
