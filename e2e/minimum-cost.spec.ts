import { expect, test } from "@playwright/test";
test("structured Campaign Studio minimizes spend for an outcome requirement", async ({
  page,
}) => {
  await page.goto("/workspace/studio");
  await page
    .getByRole("spinbutton", { name: "Minimum conversions target" })
    .fill("1000");
  await page.getByRole("button", { name: "Run campaign" }).click();
  await expect(page.getByText("Verified plan", { exact: true })).toBeVisible();
  await expect(page.getByText(/Minimum-cost target/)).toBeVisible();
  await expect(
    page.getByText("Unallocated budget", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Evaluation", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "Minimum cost", exact: true }),
  ).toBeVisible();
});
