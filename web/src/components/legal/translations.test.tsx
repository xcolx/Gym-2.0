import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LANGUAGES, TRANSLATED_LANGUAGES, type Language } from "@/lib/i18n";

import { PRIVACY_POLICIES, TERMS_OF_USE } from "./legal-routes";
import { ThirdPartyLicenses } from "./ThirdPartyLicenses";

vi.mock("next/navigation", () => ({ usePathname: () => "/", notFound: vi.fn() }));

const DOCUMENTS = { privacy: PRIVACY_POLICIES, tos: TERMS_OF_USE };
const ENGLISH_LINK = {
  de: "Englische Version lesen",
  es: "Leer la versión en inglés",
  fr: "Lire la version anglaise",
  ar: "قراءة النسخة الإنجليزية",
};

/**
 * What a translation has in common with the English text: per section the elements in their order, the links, the
 * numbers and the code. A paragraph, a list item or a period that was only changed in English shows up here.
 */
function structure(document: Record<Language, React.ComponentType>, language: Language) {
  const Text = document[language];
  const { container, unmount } = render(<Text />);
  const sections = [...container.querySelectorAll("main > section")].map((section) => ({
    elements: [...section.querySelectorAll("h2, h3, p, ul, li, address, code")].map((element) => element.tagName).join(" "),
    bold: section.querySelectorAll("b").length,
    links: [...section.querySelectorAll("a")].map((a) => a.getAttribute("href")!.replace(`gym2.app/${language}/`, "gym2.app/")).sort(),
    numbers: (section.textContent!.match(/\d+/g) ?? []).sort(),
  }));
  unmount();
  return sections;
}

describe.each(["privacy", "tos"] as const)("the translations of /%s", (name) => {
  it.each(TRANSLATED_LANGUAGES)("have the structure of the English version in %s", (language) => {
    const english = structure(DOCUMENTS[name], "en");
    expect(english.length).toBeGreaterThan(10);
    expect(structure(DOCUMENTS[name], language)).toEqual(english);
  });

  it.each(LANGUAGES)("link the binding English version at the top, except in English (%s)", (language) => {
    const Text = DOCUMENTS[name][language];
    const { container } = render(<Text />);
    const notice = container.querySelector("main > aside");
    if (language === "en") {
      expect(notice).toBeNull();
    } else {
      const link = notice!.querySelector("a")!;
      expect(link.textContent).toBe(ENGLISH_LINK[language]);
      expect(link.getAttribute("href")).toBe(`/${name}`);
      expect(notice!.compareDocumentPosition(container.querySelector("main > section")!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
  });
});

describe("the licences", () => {
  it.each(LANGUAGES)("have no notice about a binding version (%s)", (language) => {
    const { container } = render(<ThirdPartyLicenses language={language} />);
    expect(container.querySelector("main > aside")).toBeNull();
  });
});
