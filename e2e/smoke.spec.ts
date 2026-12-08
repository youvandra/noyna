import { expect, test } from "@playwright/test";

// The judge path on the live site: rooms, one room with its call dock, the scoreboard and a profile.
// Read-only: the call is reviewed, never signed, so a smoke run leaves nothing in any feed.

type RoomRow = { address: string; lockTs: number; openTs?: number };

test("rooms index lists rooms and opens one", async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const first = page.locator('main a[href^="/app/rooms/"]').first();
  await expect(first).toBeVisible();
  await first.click();
  await expect(page).toHaveURL(/\/app\/rooms\/\w+/);
  await expect(page.getByRole("region", { name: "Calls" })).toBeVisible();
});

test("an open room shows its feed and the call reviews without signing", async ({ page, request }) => {
  const res = await request.get("/api/rooms?status=open&limit=20");
  expect(res.ok()).toBeTruthy();
  const { rooms } = (await res.json()) as { rooms: RoomRow[] };
  const now = Date.now() / 1000;
  // Calls stop 5 minutes before the lock; leave a margin so the dock does not close mid-test.
  const room = rooms.find((r) => (r.openTs ?? 0) <= now && r.lockTs - now > 7 * 60);
  test.skip(!room, "no room taking calls right now");

  await page.goto(`/app/rooms/${room?.address}`);
  await expect(page.getByRole("region", { name: "Calls" })).toBeVisible();
  const dock = page.getByRole("region", { name: "Your call" });
  await expect(dock).toBeVisible();
  await expect(dock.getByRole("slider", { name: "Your probability of YES" })).toBeVisible();

  await dock.getByRole("button", { name: "Review call" }).click();
  const dialog = page.getByRole("dialog", { name: "Review your call" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Free. No transaction. Public on devnet.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("scoreboard opens an agent profile", async ({ page }) => {
  await page.goto("/app/scores");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // The Agent Arena loads on its own above the board and can move the first link between reading
  // and clicking it, so check that a profile opened rather than which one.
  const agent = page.locator('main a[href^="/app/agents/"]').first();
  await expect(agent).toBeVisible();
  await agent.click();
  await expect(page).toHaveURL(/\/app\/agents\/[1-9A-HJ-NP-Za-km-z]{32,44}$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("stats and docs answer", async ({ page }) => {
  for (const path of ["/stats", "/docs"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});
