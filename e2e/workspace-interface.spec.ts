import { expect, test } from "@playwright/test";

test("keyboard commands navigate and provide feedback on theme changes", async ({
  page,
}) => {
  await page.goto("/workspace");
  await page.getByRole("heading", { name: "Overview" }).waitFor();
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  const input = palette.getByRole("combobox", { name: "Search commands" });
  await expect(input).toBeFocused();
  await input.fill("evidence");
  await expect(
    palette.getByRole("option", { name: /Evidence Explorer/ }),
  ).toBeVisible();
  await input.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Evidence Explorer" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }),
  ).toContainText("Evidence Explorer");
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(page.getByText("Dark theme enabled")).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  await expect(
    page.getByRole("button", { name: "Toggle sidebar" }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("landing architecture and preview work on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Verification gate" }).click();
  await expect(
    page.getByText("Independent checks before plan release."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Verification", exact: true }).click();
  await expect(
    page.getByText(/independent checks · synthetic source/),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});
