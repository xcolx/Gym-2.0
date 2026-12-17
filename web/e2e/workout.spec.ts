import { expect, test, type Page } from "@playwright/test";

import { api, createUser, deviceOf, logIn } from "./helpers";

/** null is a value that wasn't entered */
type SetValues = (number | null)[];

interface ServerWorkouts {
  workouts: { name: string; in_progress: boolean; exercises: { reps: SetValues | null; weights: SetValues | null }[] }[];
}

/** Starts a free workout with Bench Press and opens it */
async function startBenchPress(page: Page, name: string) {
  await page.goto("/workout/free");
  await page.getByLabel("Name of the workout").fill(name);
  await page.getByRole("button", { name: "Add exercises" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Add Bench Press, verified" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Add 1 exercise" }).click();
  await page.getByRole("button", { name: "Start workout" }).click();
  await expect(page).toHaveURL(/\/workout\/active\//);
}

async function enterSet(page: Page, set: number, reps: string, kilograms: string) {
  await page.getByLabel(`Reps of set ${set}`).fill(reps);
  await page.getByLabel(`kg of set ${set}`).fill(kilograms);
}

async function endWorkout(page: Page) {
  await page.getByRole("tab", { name: "Finish" }).click();
  await page.getByRole("button", { name: "Finish workout" }).click();
  await expect(page).toHaveURL(/\/workout$/);
}

const serverWorkout = async (page: Page, name: string) =>
  (await api<ServerWorkouts>(page, "/workouts?nullable_sets=true")).workouts.find((workout) => workout.name === name);

test("logs a workout that reaches the server and the user's other devices", async ({ page, browser, request }) => {
  const user = await createUser(request);
  await logIn(page, user);

  await startBenchPress(page, "Push Day");
  await enterSet(page, 1, "10", "60");
  await page.getByRole("button", { name: "Add set" }).click();
  await enterSet(page, 2, "8", "62.5");
  await endWorkout(page);

  await expect.poll(() => serverWorkout(page, "Push Day")).toMatchObject({
    in_progress: false,
    exercises: [{ reps: [10, 8], weights: [60, 62.5] }],
  });

  // The other device loads it with its first sync
  const phone = await deviceOf(browser, user);
  await phone.goto("/stats");
  // the tiles are links named by their value and label, e.g. "1 Workouts", not "Past workouts"
  const total = (label: string) => phone.getByRole("link", { name: new RegExp(`${label}$`) });
  await expect(total("Workouts")).toContainText("1");
  await expect(total("Reps")).toContainText("18");
});

test("keeps a failed attempt apart from values that weren't entered", async ({ page, browser, request }) => {
  const user = await createUser(request);
  await logIn(page, user);

  await startBenchPress(page, "Max Out");
  await enterSet(page, 1, "1", "100");
  await page.getByRole("button", { name: "Add set" }).click();
  await enterSet(page, 2, "0", "110");
  await page.getByRole("button", { name: "Add set" }).click();
  await page.getByLabel("Reps of set 3").fill("5");
  await endWorkout(page);

  await expect.poll(() => serverWorkout(page, "Max Out")).toMatchObject({
    in_progress: false,
    exercises: [{ reps: [1, 0, 5], weights: [100, 110, null] }],
  });

  // The failed attempt is shown on the other device, but it is no record there
  const phone = await deviceOf(browser, user);
  await phone.goto("/stats/exercises");
  await phone.getByText("Bench Press").first().click();
  await expect(phone.getByText("0x, 110.0 kg")).toBeVisible();
  await expect(phone.getByRole("definition").filter({ hasText: "1x 100.0 kg" })).toBeVisible();
  await expect(phone.getByLabel("Personal record")).toHaveCount(1);
});

test("keeps the sets entered offline and uploads them once online", async ({ page, context, request }) => {
  const user = await createUser(request);
  await logIn(page, user);
  await startBenchPress(page, "Offline Day");

  await context.setOffline(true);
  const failedPush = page.waitForEvent("requestfailed", (request) => request.url().includes("/api/v1/workouts"));
  await enterSet(page, 1, "12", "50");
  await failedPush;
  // Nothing of the sets reached the server, maybe not even the workout
  expect((await serverWorkout(page, "Offline Day"))?.exercises[0]?.reps ?? []).toEqual([]);
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));

  await expect.poll(() => serverWorkout(page, "Offline Day")).toMatchObject({
    in_progress: true,
    exercises: [{ reps: [12], weights: [50] }],
  });
});

test("continues a workout after a reload", async ({ page, request }) => {
  const user = await createUser(request);
  await logIn(page, user);
  await startBenchPress(page, "Reload Day");
  await enterSet(page, 1, "5", "100");
  // Pushed before the reload, the page loads it from the device again
  await expect.poll(async () => (await serverWorkout(page, "Reload Day"))?.exercises[0]?.reps).toEqual([5]);

  await page.reload();

  await expect(page.getByLabel("Reps of set 1")).toHaveValue("5");
  await expect(page.getByLabel("kg of set 1")).toHaveValue("100");
});
