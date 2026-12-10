import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const desktopNav = (page: Page) => page.getByRole("navigation", { name: "Workspace", exact: true });

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const details = violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }));
  expect(details).toEqual([]);
}

test("keyboard navigation and accessibility on home, search, and settings", async ({ page }) => {
  await page.goto("/");
  await audit(page);
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  const search = page.getByRole("button", { name: "Search your links", exact: true });
  await search.focus();
  await page.keyboard.press("Enter");
  const combo = page.getByRole("combobox", { name: "Search saved links" });
  await expect(combo).toBeFocused();
  await combo.fill("React");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: /React/, selected: true })).toBeVisible();
  await expect(combo).toHaveAttribute("aria-activedescendant", /-0$/);
  await audit(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(search).toBeFocused();

  await desktopNav(page).getByRole("button", { name: "Settings" }).click();
  await audit(page);
});

test("saves, archives, restores and retains a link after reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Link to save" }).fill("https://example.org/qa");
  await page.getByRole("button", { name: "Add link from URL" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Release QA bookmark");
  await dialog.getByRole("button", { name: "Save link", exact: true }).click();
  const manage = page.getByRole("button", { name: "Manage Release QA bookmark" });
  await manage.click();
  await dialog.getByRole("button", { name: "Archive", exact: true }).click();
  await desktopNav(page).getByRole("button", { name: "Archive", exact: true }).click();
  await manage.click();
  await dialog.getByRole("button", { name: "Move to trash" }).click();
  await desktopNav(page).getByRole("button", { name: "Trash", exact: true }).click();
  await manage.click();
  await dialog.getByRole("button", { name: "Restore link" }).click();
  await page.reload();
  await desktopNav(page).getByRole("button", { name: "Archive", exact: true }).click();
  await expect(manage).toBeVisible();
});

test("mobile settings and import preview fit narrow screens", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Mobile workspace" }).getByRole("button", { name: "Profile" }).click();
  await audit(page);
  await page.getByLabel("Import a bookmark file").evaluate((element, content) => {
    const files = new DataTransfer();
    files.items.add(new File([content], "bookmark.csv", { type: "text/csv" }));
    const input = element as HTMLInputElement;
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, "url,title\nhttps://example.org/qa,QA import\nhttps://example.org/qa,Duplicate");
  await expect(page.getByRole("heading", { name: "bookmark.csv" })).toBeVisible();
  await expect(page.getByRole("definition").nth(0)).toHaveText("1");
  await expect(page.getByRole("definition").nth(2)).toHaveText("1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("button", { name: "Confirm import" }).click();
  await expect(page.getByText("Imported 1 links and created 0 collections.").first()).toBeVisible();
  await page.reload();
  const mobileNav = page.getByRole("navigation", { name: "Mobile workspace" });
  await mobileNav.getByRole("button", { name: "Profile" }).click();
  await page.getByLabel("Workspace section").selectOption("all");
  await expect(page.getByRole("link", { name: /QA import/ })).toBeVisible();
});

test("the browser workspace opens and saves offline", async ({ browserName, context, page }) => {
  test.skip(browserName !== "chromium", "Offline service-worker regression uses Chromium.");
  await page.goto("/");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/You’re offline/)).toBeVisible();
  await page.getByRole("textbox", { name: "Link to save" }).fill("https://example.org/offline");
  await page.getByRole("button", { name: "Add link from URL" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save link", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("link", { name: /example.org/ })).toBeVisible();
});
