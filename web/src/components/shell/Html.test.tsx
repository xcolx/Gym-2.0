// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { Html } from "./Html";

const path = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));

it.each([
  ["/", "en"],
  ["/exercises/12-squat", "en"],
  ["/de", "de"],
  ["/de/exercises", "de"],
  ["/de/exercises/12-kniebeuge", "de"],
  ["/es", "es"],
  ["/es/exercises/12-sentadilla", "es"],
  ["/fr", "fr"],
  ["/fr/exercises/12-squat", "fr"],
  ["/ar", "ar"],
  ["/ar/exercises/12-squat", "ar"],
  ["/home", "en"],
])("sends %s with the language %s", (pathname, language) => {
  path.current = pathname;
  expect(renderToStaticMarkup(<Html>{null}</Html>)).toContain(`<html lang="${language}"${language === "ar" ? ' dir="rtl"' : ""}>`);
});
