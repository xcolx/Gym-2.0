import { expect, test } from "@playwright/test";

import { PASSWORD, createUser, logIn, newUsername, passwordResetToken, skipTutorial, verificationLink } from "./helpers";

test("signs up, verifies the email with the link and is logged in on both pages", async ({ page, request }) => {
  const username = newUsername("signup");
  const email = `${username}@e2e.gym2.app`;

  await page.goto("/auth");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Username").fill(username);
  await page.getByPlaceholder("Password", { exact: true }).fill(PASSWORD);
  await page.getByPlaceholder("Repeat password").fill(PASSWORD);
  await page.getByRole("checkbox", { name: "I'm at least 16 years old and accept the Terms of Use" }).click();
  await page.getByRole("checkbox", { name: "I accept the Privacy Policy" }).click();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  // Logging in before the email is verified shows the hint again
  await page.getByRole("button", { name: "Go to log in" }).click();
  await page.getByPlaceholder("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Didn't get it? Send it again" })).toBeVisible();

  // The link of the email in another tab logs in, the tab with the hint follows
  const { userId, token } = await verificationLink(request, email);
  const linkPage = await page.context().newPage();
  await skipTutorial(linkPage);
  await linkPage.goto(`/verify-email?user_id=${userId}&token=${encodeURIComponent(token)}`);
  await linkPage.getByRole("button", { name: "Verify email" }).click();
  await expect(linkPage).toHaveURL(/\/home$/);
  await expect(linkPage.getByText(username)).toBeVisible();
  await expect(page).toHaveURL(/\/home$/);
});

test("sets a new password with the link of the email", async ({ page, request }) => {
  const user = await createUser(request);
  await page.goto("/auth");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByPlaceholder("Email").fill(user.email);
  await page.getByRole("button", { name: "Send link" }).click();
  const token = await passwordResetToken(request, user.email);

  await page.goto(`/reset-password?token=${encodeURIComponent(token)}`);
  await page.getByPlaceholder("New password", { exact: true }).fill("New-E2e-Passw0rd");
  await page.getByPlaceholder("Repeat new password").fill("New-E2e-Passw0rd");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByText("Your password has been changed.")).toBeVisible();

  await page.getByRole("button", { name: "Go to log in" }).click();
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByPlaceholder("Email").fill(user.email);
  await page.getByPlaceholder("Password").fill("New-E2e-Passw0rd");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test("refuses a wrong password", async ({ page, request }) => {
  const user = await createUser(request);

  await page.goto("/auth");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByPlaceholder("Email").fill(user.email);
  await page.getByPlaceholder("Password").fill("Wrong-Passw0rd");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByText(/invalid|incorrect|wrong/i)).toBeVisible();
  await expect(page).toHaveURL(/\/auth$/);
});

test("logs out", async ({ page, request }) => {
  await logIn(page, await createUser(request));

  await page.goto("/settings");
  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByRole("dialog", { name: "Log out?" }).getByRole("button", { name: "Log out" }).click();
  await expect(page).not.toHaveURL(/\/settings$/);

  // The pages of the app lead to the login again
  await page.goto("/home");
  await expect(page).not.toHaveURL(/\/home$/);
});
