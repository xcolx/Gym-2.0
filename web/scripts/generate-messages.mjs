// Writes src/lib/i18n/messages/ios.json, the translations of the String Catalog of the iOS app
// (ios/Gym 2.0/Resources/Localizable.xcstrings), so the web app says the same as the iOS app. Run it with
// `npm run messages` after the catalog changed and commit the file: the web's Docker build has no ios/ folder.
// See "Languages" in ARCHITECTURE.md.
//
// Per language, a key (the English text in the format of the catalog, e.g. "Remove %@ from the group?") maps to
// - a string: the translation
// - { plural: { one, other, ... } }: a text with one count, its forms by the plural rules of the language
// - { value, substitutions: { name: { argNum, plural } } }: a text with several values, one of them a count (%#@name@)
// English only has the keys with plural forms, the key itself is the English text otherwise.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CATALOG = join(root, "../ios/Gym 2.0/Resources/Localizable.xcstrings");
const OUTPUT = join(root, "src/lib/i18n/messages/ios.json");
const LANGUAGES = ["en", "de", "es", "fr", "ar"];

const catalog = JSON.parse(readFileSync(CATALOG, "utf8"));

function plural(variations) {
  return Object.fromEntries(Object.entries(variations.plural).map(([form, { stringUnit }]) => [form, stringUnit.value]));
}

function entry(localization, language) {
  if (localization.substitutions) {
    const substitutions = Object.fromEntries(
      Object.entries(localization.substitutions).map(([name, { argNum, variations }]) => [name, { argNum, plural: plural(variations) }]),
    );
    return { value: localization.stringUnit.value, substitutions };
  }
  if (localization.variations?.plural) return { plural: plural(localization.variations) };
  // English texts are the keys
  if (language === "en" || !localization.stringUnit) return undefined;
  return localization.stringUnit.value;
}

const output = Object.fromEntries(LANGUAGES.map((language) => [language, {}]));
for (const key of Object.keys(catalog.strings).sort()) {
  const { shouldTranslate, localizations } = catalog.strings[key];
  if (shouldTranslate === false || !localizations) continue;
  for (const language of LANGUAGES) {
    const localization = localizations[language];
    const value = localization && entry(localization, language);
    if (value !== undefined) output[language][key] = value;
  }
}

writeFileSync(OUTPUT, `${JSON.stringify(output, null, 2)}\n`);
console.log(`${OUTPUT}: ${LANGUAGES.map((language) => `${language} ${Object.keys(output[language]).length}`).join(", ")}`);
