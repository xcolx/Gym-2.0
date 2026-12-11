import { expect, test } from "@playwright/test";

import { api, createUser, logIn } from "./helpers";

interface Me {
  accepted_tos: string | null;
  accepted_privacy: string | null;
}

test("asks an account without a recorded acceptance to accept the terms once", async ({ page, request }) => {
  await logIn(page, await createUser(request, "legal", { acceptsLegal: false }));

  const accept = page.getByRole("button", { name: "Accept and continue" });
  await expect(accept).toBeDisabled();
  await expect(page.getByRole("link", { name: "Workout" })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "I accept the Terms of Use" }).click();
  await page.getByRole("checkbox", { name: "I accept the Privacy Policy" }).click();
  await accept.click();
  await expect(accept).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Workout" }).first()).toBeVisible();

  const me = await api<Me>(page, "/users/me");
  expect(me.accepted_tos).not.toBeNull();
  expect(me.accepted_privacy).not.toBeNull();

  // Not asked again
  const checked = page.waitForResponse((response) => response.url().endsWith("/api/v1/legal"));
  await page.reload();
  await checked;
  await expect(page.getByRole("link", { name: "Workout" }).first()).toBeVisible();
  await expect(accept).toHaveCount(0);
});

test("doesn't ask after accepting the terms at the sign up", async ({ page, request }) => {
  const checked = page.waitForResponse((response) => response.url().endsWith("/api/v1/legal"));
  await logIn(page, await createUser(request, "legal"));
  await checked;

  await expect(page.getByRole("link", { name: "Workout" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept and continue" })).toHaveCount(0);
});
