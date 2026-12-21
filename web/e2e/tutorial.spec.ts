import { devices, expect, test } from "@playwright/test";

import { WEB_URL } from "./env";
import { api, createUser, logIn } from "./helpers";

test("shows a new user the tutorial once, on all devices", async ({ page, browser, request }) => {
  const user = await createUser(request);
  await logIn(page, user, { skipsTutorial: false });
  const skip = page.getByRole("button", { name: "Skip", exact: true });
  await expect(page.getByRole("heading", { name: "Welcome to Gym 2.0" })).toBeVisible();

  await skip.click();

  await expect(page.getByText(user.username)).toBeVisible();
  await expect.poll(async () => (await api<{ tutorial_seen: boolean }>(page, "/users/me")).tutorial_seen).toBe(true);
  await page.reload();
  await expect(page.getByText(user.username)).toBeVisible();
  await expect(skip).toBeHidden();

  const other = await (await browser.newContext({ ...devices["Pixel 7"], baseURL: WEB_URL })).newPage();
  await logIn(other, user, { skipsTutorial: false });
  await expect(other.getByText(user.username)).toBeVisible();
  await expect(other.getByRole("button", { name: "Skip", exact: true })).toBeHidden();
});
