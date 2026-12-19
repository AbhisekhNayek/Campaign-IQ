import { test, expect } from "@playwright/test";

test("shows computed what-if and historical differences", async ({ page }) => {
  await page.goto("/workspace/simulator");
  await page.getByRole("button", { name: "Compare scenarios" }).click();
  await expect(
    page.getByRole("heading", { name: "Scenario B vs Scenario A" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Channel allocation changes" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Temporal Time Machine" }).click();
  await page.getByRole("button", { name: "Reconstruct decisions" }).click();
  await expect(
    page.getByRole("heading", { name: "Changes across cutoffs" }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Filter temporal evidence" })
    .selectOption("new");
  const evidence = page.getByRole("region", {
    name: "Temporal evidence comparison",
  });
  await expect(evidence.getByRole("cell", { name: /^SYN-LATE/ })).toBeVisible();
});

test("replays a saved decision and tests a corrupted copy without overwriting it", async ({
  page,
}) => {
  await page.goto("/workspace/studio");
  await page.getByRole("button", { name: "Run campaign" }).click();
  await expect(page.getByText("Verified plan", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Decision Fingerprint", exact: true })
    .click();
  await page.getByRole("button", { name: "Replay decision" }).click();
  await expect(page.getByText("Deterministic replay matched")).toBeVisible();
  const original = await page.evaluate(() =>
    localStorage.getItem("ciq.history.v1"),
  );
  await page.getByRole("link", { name: "Decision Integrity Lab" }).click();
  await page
    .getByRole("combobox", { name: "Trial modification" })
    .selectOption("future");
  await page.getByRole("button", { name: "Evaluate modified copy" }).click();
  await expect(page.getByText("Trial rejected", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("cell", { name: /temporal cutoff/ }).first(),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("ciq.history.v1")),
  ).toBe(original);
});

test("creative upload form gives actionable variant feedback", async ({
  page,
}) => {
  await page.goto("/workspace/evidence");
  await page
    .getByLabel("Variant B image (optional)", { exact: true })
    .setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from("test"),
    });
  await page.getByRole("button", { name: "Analyze with Gemini" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Upload Variant A" }),
  ).toBeVisible();
});
