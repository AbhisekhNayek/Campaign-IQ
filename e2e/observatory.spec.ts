import { expect, test } from "@playwright/test";
test("observatory follows a real stream across navigation and expands the React Flow diagram", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = window.fetch;
    window.fetch = async (input, options) => {
      const result = await original(input, options);
      if (
        typeof input !== "string" ||
        input !== "/api/campaigns/run" ||
        !result.ok
      )
        return result;
      const raw = await result.text(),
        end = raw.indexOf("\n") + 1;
      const encoder = new TextEncoder();
      const gate = new Promise<void>((resolve) =>
        window.addEventListener("release-test-campaign", () => resolve(), {
          once: true,
        }),
      );
      return new Response(
        new ReadableStream({
          async start(controller) {
            controller.enqueue(encoder.encode(raw.slice(0, end)));
            await gate;
            controller.enqueue(encoder.encode(raw.slice(end)));
            controller.close();
          },
        }),
        { headers: result.headers, status: result.status },
      );
    };
  });
  await page.goto("/workspace/studio");
  await page.getByRole("button", { name: "Run campaign" }).click();
  await expect(page.getByText("Running", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Open Observatory" }).click();
  await expect(page.getByText("Streaming", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Execution timeline" }),
  ).toBeVisible();
  await page.evaluate(() =>
    window.dispatchEvent(new Event("release-test-campaign")),
  );
  await expect(page.getByText("Total execution duration")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Export trace" }),
  ).toBeEnabled();
  const inspect = page.getByRole("combobox", { name: "Inspect stage" });
  await inspect.selectOption("4");
  await expect(
    page.getByRole("heading", { name: "Deterministic TypeScript Engine" }),
  ).toBeVisible();
  await expect(
    page.getByText("rateBasis", { exact: false }).filter({ visible: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fullscreen", exact: true }).click();
  const modal = page.getByRole("dialog", {
    name: "Fullscreen execution architecture",
  });
  await expect(modal).toBeVisible();
  const minimap = modal.getByRole("img", { name: "Architecture minimap" });
  await expect(minimap).toBeVisible();
  await expect(minimap.locator("rect")).toHaveCount(10);
  await modal.getByRole("button", { name: "Fit diagram to view" }).click();
  await page.keyboard.press("Escape");
  await expect(modal).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "Fullscreen", exact: true }),
  ).toBeFocused();
});
