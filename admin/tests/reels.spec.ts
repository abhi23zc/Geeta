import { test, expect } from "@playwright/test";
import { emptyReels } from "../../shared/reels";
test("bulk import, duplicate reporting, visibility, ordering and explicit publication", async ({
  page,
}) => {
  let live = emptyReels(),
    draft = emptyReels();
  const metadata: Record<string, unknown> = {};
  await page.route("**/api/reels/admin/**", async (route) => {
    const operation = route.request().url().split("/").at(-1),
      body = route.request().postDataJSON();
    let result: unknown = {};
    if (operation === "load")
      result = { catalog: draft, releaseId: live.releaseId, metadata };
    if (operation === "lookup") {
      const ids = [
        ...new Set(
          (body.links as string[]).map((link) => link.split("/").at(-1)),
        ),
      ];
      const rows = ids.map((videoId) => ({
        videoId,
        title: `Teaching ${videoId}`,
        channel: "Wisdom teacher",
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        durationSeconds: 60,
        embeddable: true,
        fetchedAt: new Date().toISOString(),
      }));
      for (const row of rows) metadata[row.videoId!] = row;
      result = { metadata: rows, errors: [], invalid: [] };
    }
    if (operation === "draft") {
      draft = body.catalog;
      result = { saved: true };
    }
    if (operation === "publish") {
      live = { ...body.catalog, releaseId: "release-one" };
      draft = live;
      result = { catalog: live, releaseId: live.releaseId };
    }
    await route.fulfill({ json: result });
  });
  await page.goto("/tests/reels-fixture.html");
  await expect(page.getByRole("status")).toContainText("Ready");
  await page
    .getByLabel("YouTube links")
    .fill(
      "https://youtu.be/M7lc1UVf-VE\nhttps://youtu.be/abcdefghijk\nhttps://youtu.be/M7lc1UVf-VE",
    );
  await page
    .getByRole("button", { name: "Fetch details & add to draft" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Added 2. Skipped 1 duplicate",
  );
  await expect(page.locator(".reels-editor-list > li")).toHaveCount(2);
  expect(live.reels).toHaveLength(0);
  await page
    .getByRole("button", { name: "Move Teaching abcdefghijk up" })
    .click();
  await expect(page.locator(".reels-editor-list > li").first()).toContainText(
    "Teaching abcdefghijk",
  );
  await page.getByLabel("Visible", { exact: true }).first().uncheck();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Draft saved");
  expect(draft.reels[0].visible).toBe(false);
  expect(live.reels).toHaveLength(0);
  await page.getByRole("button", { name: "Review & publish" }).click();
  await expect(
    page.getByRole("heading", { name: "Publish Reels", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Publish now" }).click();
  await expect(page.getByRole("status")).toContainText("Reels published");
  expect(live.reels).toHaveLength(2);
  expect(live.reels[0].visible).toBe(false);
  await page.screenshot({
    path: "/private/tmp/geeta-reels-admin.png",
    fullPage: true,
  });
});
test("partial import errors remain visible and failed publication retains draft", async ({
  page,
}) => {
  await page.route("**/api/reels/admin/**", async (route) => {
    const operation = route.request().url().split("/").at(-1);
    if (operation === "publish") {
      await route.fulfill({
        status: 409,
        json: {
          error:
            "Another admin published first. Reload and review your changes.",
        },
      });
      return;
    }
    await route.fulfill({
      json:
        operation === "load"
          ? { catalog: emptyReels(), releaseId: null, metadata: {} }
          : {
              metadata: [],
              errors: [
                {
                  videoId: "abcdefghijk",
                  error: "Video is unavailable or embedding is disabled",
                },
              ],
              invalid: [{ link: "bad", error: "Invalid YouTube video link" }],
            },
    });
  });
  await page.goto("/tests/reels-fixture.html");
  await expect(page.getByRole("status")).toContainText("Ready");
  await page
    .getByLabel("YouTube links")
    .fill("https://youtu.be/abcdefghijk\nbad");
  await page
    .getByRole("button", { name: "Fetch details & add to draft" })
    .click();
  await expect(page.getByRole("status")).toContainText("embedding is disabled");
  await expect(page.getByRole("status")).toContainText("Invalid YouTube");
  await page.getByRole("button", { name: "Review & publish" }).click();
  await page.getByRole("button", { name: "Publish now" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Another admin published first",
  );
  await expect(
    page.getByRole("button", { name: "Keep editing" }),
  ).toBeVisible();
});
