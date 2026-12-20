import { test, expect } from "@playwright/test";
import { demoEvidence } from "../lib/demo";
test("public preview, campaign run, verification, exports and device history", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Marketing intelligence",
  );
  await page
    .getByRole("button", { name: "Evidence sources", exact: true })
    .click();
  await expect(page.getByText(/12 cited records/)).toBeVisible();
  await page.getByRole("link", { name: "Launch workspace" }).first().click();
  await expect(page.getByText("Your first decision starts here")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "New campaign" }),
  ).toHaveAttribute("href", "/workspace/studio");
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page
    .getByRole("checkbox", {
      name: "Save synthetic-ledger campaigns on this device",
    })
    .check();
  await page
    .getByRole("link", { name: "Campaign Studio", exact: true })
    .click();
  await page.getByLabel("Campaign name").fill("Browser allocation test");
  await page.getByRole("button", { name: "Run campaign" }).click();
  await expect(page.getByText("Verified plan", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Evaluation", exact: true }).click();
  await expect(
    page.getByText("Allocation efficiency", { exact: true }),
  ).toBeVisible();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Allocation CSV" }).click();
  expect((await pending).suggestedFilename()).toMatch(/csv$/);
  await page
    .getByRole("link", { name: "Campaign History", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Campaign History" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("cell", { name: /^Browser allocation test/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Actions for Browser allocation test" })
    .click();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(page.getByLabel("Campaign name")).toHaveValue(
    "Browser allocation test (copy)",
  );
  await page.getByRole("link", { name: "Agent Workflow", exact: true }).click();
  await page.getByLabel("Inspect stage").selectOption("6");
  await expect(page.locator("pre")).toContainText("executionId");
  await page
    .getByRole("link", { name: "Independent Evaluator", exact: true })
    .click();
  await page.getByRole("button", { name: "Re-evaluate" }).click();
  await expect(page.getByText("Budget conservation")).toBeVisible();
});
test("simulates scenarios and reports an infeasible budget", async ({
  page,
}) => {
  await page.goto("/workspace/simulator");
  await page.getByLabel("Total budget", { exact: true }).nth(1).fill("1");
  await page.getByRole("button", { name: "Compare scenarios" }).click();
  await expect(page.getByText("Verified", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: "minimum" }),
  ).toBeVisible();
});
test("imported evidence is inspected and kept out of browser history", async ({
  page,
}) => {
  await page.goto("/workspace/evidence");
  const rows = demoEvidence.map((e) => ({
    ...e,
    source: "Private ledger",
    synthetic: false,
  }));
  await page.getByLabel("Evidence file", { exact: true }).setInputFiles({
    name: "local.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(rows)),
  });
  await expect(
    page.getByRole("cell", { name: /^Private ledger/ }).first(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Inspect SYN-101", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Private ledger");
  await page.getByRole("button", { name: "Close details" }).click();
  await page
    .getByRole("link", { name: "Campaign Studio", exact: true })
    .click();
  await page.getByRole("button", { name: "Run campaign" }).click();
  await expect(page.getByText("Verified plan", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("ciq.history.v1") ?? "[]"),
    ),
  ).toEqual([]);
});
test("mobile workspace navigation and theme persist", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Theme", exact: true })
    .selectOption("dark");
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});
