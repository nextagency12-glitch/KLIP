import { expect, test, type Page } from "@playwright/test";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

function section(page: Page, name: string) {
  return page.getByRole("navigation", { name: "Workspace", exact: true }).getByRole("button", { name, exact: true }).click();
}

test("quick save, collection tools, filtering, favorites and trash", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("klip-dashboard-v1", JSON.stringify({
      collections: [
        { id: "unsorted", name: "Unsorted", style: "unsorted" },
        { id: "coding", name: "Coding Tutorials", style: "coding" },
      ],
      links: [{ id: "fixture-react", url: "https://react.dev/learn", title: "React: Learn the Fundamentals", domain: "react.dev", collection: "coding", createdAt: "2026-12-08T00:00:00.000Z" }],
    }));
  });
  await page.goto("/");
  await page.getByRole("textbox", { name: "Link to save" }).fill("bad URL");
  await button(page, "Add link from URL").click();
  await expect(page.locator("#quick-error")).toContainText("Enter a valid link");
  await page.getByRole("textbox", { name: "Link to save" }).fill("https://react.dev/learn");
  await button(page, "Add link from URL").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/Already saved/)).toBeVisible();
  await expect(button(page, "Save link")).toBeDisabled();
  await dialog.getByLabel("Save a copy").check();
  await expect(button(page, "Save link")).toBeEnabled();
  await button(page, "Close dialog").click();

  await button(page, "New collection").click();
  await dialog.getByLabel("Name", { exact: true }).fill("Release folder");
  await dialog.getByLabel("Description").fill("Bookmarks for the release");
  await dialog.getByRole("button", { name: "Watch Later" }).click();
  await button(page, "Create collection").click();
  await page.getByRole("button", { name: /^Release folder 0 links/ }).click();
  await expect(page.getByText("Bookmarks for the release")).toBeVisible();
  await button(page, "Pin").click();
  await expect(button(page, "Unpin")).toBeVisible();
  await button(page, "Subfolder").click();
  await dialog.getByLabel("Name", { exact: true }).fill("Review");
  await button(page, "Create collection").click();
  await page.getByRole("button", { name: /^Review 0 links/ }).click();

  await page.locator("main").getByRole("button", { name: "Add link", exact: true }).click();
  await expect(dialog.getByLabel("Collection", { exact: true }).locator("option:checked")).toHaveText("Review");
  await dialog.getByLabel("URL", { exact: true }).fill("https://example.org/release");
  await dialog.getByLabel("Title").fill("QA guide");
  await dialog.getByLabel("Notes", { exact: true }).fill("Verify layouts");
  await dialog.getByLabel("Tags").fill("frontend, release");
  await dialog.getByLabel("Progress", { exact: true }).selectOption("completed");
  await button(page, "Save link").click();
  await page.getByLabel("Filter by progress").selectOption("explore");
  await expect(page.getByText("No links match these filters.")).toBeVisible();
  await page.getByLabel("Filter by progress").selectOption("completed");
  await page.getByLabel("Sort links").selectOption("title");
  await page.getByLabel("Link layout").selectOption("compact");
  await expect(page.locator(".layout-compact")).toBeVisible();
  await button(page, "Manage QA guide").click();
  await expect(dialog.getByText("Verify layouts")).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Open link" })).toHaveAttribute("href", "https://example.org/release");
  await button(page, "Edit link").click();
  await dialog.getByLabel("Title").fill("Release guide");
  await button(page, "Save changes").click();
  await button(page, "Favorite: Release guide").click();
  await section(page, "Favorites");
  await expect(button(page, "Remove favorite: Release guide")).toBeVisible();

  await section(page, "All Links");
  await button(page, "Select links to move").click();
  await page.getByLabel("Release guide", { exact: true }).check();
  await page.getByLabel("Destination collection").selectOption({ label: "Release folder" });
  await button(page, "Move selected").click();
  await expect(page.getByText("1 link moved.")).toBeVisible();
  await section(page, "Collections");
  await page.getByRole("button", { name: /^Release folder 1 link/ }).click();
  await button(page, "Edit collection").click();
  await expect(dialog.getByLabel("Parent collection")).toHaveValue("");
  expect(await dialog.getByLabel("Parent collection").getByRole("option").allTextContents()).not.toContain("Review");
  await dialog.getByLabel("Name", { exact: true }).fill("Ready");
  await button(page, "Save changes").click();
  await expect(page.getByRole("heading", { name: "Ready" })).toBeVisible();
  await button(page, "Delete collection").click();
  await button(page, "Cancel").click();
  await expect(page.getByRole("heading", { name: "Ready" })).toBeVisible();
  await button(page, "Delete collection").click();
  await dialog.getByLabel("Move links to Trash").check();
  await dialog.getByRole("button", { name: "Delete collection" }).click();
  await expect(page.getByRole("button", { name: /^Review 0 links/ })).toBeVisible();
  await section(page, "Trash");
  await button(page, "Manage Release guide").click();
  await button(page, "Delete permanently").click();
  await button(page, "Cancel").click();
  await expect(button(page, "Manage Release guide")).toBeVisible();
  await button(page, "Empty trash").click();
  await button(page, "Delete permanently").click();
  await expect(page.getByText("No links here yet.")).toBeVisible();
});

test("short mobile dialogs scroll while close and navigation stay usable", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 440 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Mobile workspace" });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const previous = await page.evaluate(() => window.scrollY);
  expect(previous).toBeGreaterThan(0);
  await nav.getByRole("button", { name: "Add", exact: true }).click();
  const close = button(page, "Close dialog");
  const body = page.locator(".modal-body");
  expect(await body.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
  await body.evaluate(element => element.scrollTo(0, element.scrollHeight));
  await expect(button(page, "Save link")).toBeInViewport();
  await expect(close).toBeInViewport();
  await close.click();
  expect(await page.evaluate(() => window.scrollY)).toBe(previous);
  await nav.getByRole("button", { name: "Settings" }).click();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByRole("main")).toBeFocused();

  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 720 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("clipboard denial leaves the URL available for manual copy", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("klip-dashboard-v1", JSON.stringify({
      collections: [
        { id: "unsorted", name: "Unsorted", style: "unsorted" },
        { id: "coding", name: "Coding Tutorials", style: "coding" },
      ],
      links: [{ id: "fixture-react", url: "https://react.dev/learn", title: "React: Learn the Fundamentals", domain: "react.dev", collection: "coding", createdAt: "2026-12-08T00:00:00.000Z" }],
    }));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("Clipboard permission denied")) },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Manage React: Learn the Fundamentals" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Copy URL" }).click();
  await expect(dialog.getByRole("textbox", { name: "URL" })).toBeFocused();
  await expect(dialog.getByRole("status")).toContainText("Copy the selected URL manually");
});

test("recovers a browser collection that used itself as its parent", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("klip-dashboard-v1", JSON.stringify({
      collections: [
        { id: "unsorted", name: "Unsorted", style: "unsorted" },
        { id: "old-folder", name: "Recovered folder", parent: "old-folder", style: "coding" },
      ],
      links: [{ id: "old-link", url: "https://example.org/old", title: "Saved earlier", domain: "example.org", collection: "old-folder", createdAt: "2026-12-09T00:00:00.000Z" }],
    }));
  });
  await page.goto("/");
  await page.getByRole("button", { name: /^Recovered folder 1 link/ }).click();
  await expect(page.getByRole("link", { name: /Saved earlier/ })).toBeVisible();
});
