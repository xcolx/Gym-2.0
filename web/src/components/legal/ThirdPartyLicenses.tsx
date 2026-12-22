import { A, LegalPage, Section } from "@/components/ui/LegalPage";
import { LinkedText } from "@/components/ui/LinkedText";
import { LICENSES_ROUTE } from "@/lib/auth/routes";
import { translator, type Language } from "@/lib/i18n";

import packages from "./third-party-licenses.json";

// The licences and notices of the open source packages in the web app, which their licences require to be passed on
// with it. third-party-licenses.json is written by scripts/generate-licenses.mjs. The iOS app only uses Apple's
// frameworks, the backend isn't distributed. The licence texts themselves are shown as published in every language.

const SOURCE_CODE_URL = "https://github.com/xcolx/Gym-2.0";

export function ThirdPartyLicenses({ language }: { language: Language }) {
  const t = translator(language);
  return (
    <LegalPage language={language} route={LICENSES_ROUTE} title={t`Third-Party Licenses`}>
      <Section title="Gym 2.0">
        <p>
          <LinkedText
            text={t`Gym 2.0 is open source under the GNU Affero General Public License v3 with additional terms, see the [source code](${SOURCE_CODE_URL}). The web app contains the following open source packages. Their licenses and notices are reproduced below.`}
            href={SOURCE_CODE_URL}
            className="text-app underline-offset-2 hover:underline"
          />
        </p>
      </Section>

      <Section title={t`Packages`}>
        <ul className="flex flex-col divide-y divide-separator border-y border-separator">
          {packages.map((pkg) => (
            <li key={`${pkg.name}@${pkg.version}`}>
              <details className="group py-3">
                <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3">
                  <span className="font-semibold">
                    {pkg.name} <span className="font-normal text-secondary-label">{pkg.version}</span>
                  </span>
                  <span className="shrink-0 text-footnote text-secondary-label">{pkg.license}</span>
                </summary>
                <div className="mt-3 flex flex-col gap-3">
                  {pkg.repository && (
                    <p className="text-footnote">
                      <A href={pkg.repository}>{pkg.repository.replace(/^https:\/\//, "")}</A>
                    </p>
                  )}
                  {pkg.texts.length === 0 ? (
                    <p className="text-footnote text-secondary-label">
                      {pkg.repository
                        ? t`The package contains no license file. It is published under the ${pkg.license} license of its repository.`
                        : t`The package contains no license file. It is published under the ${pkg.license} license.`}
                    </p>
                  ) : (
                    pkg.texts.map((text, index) => (
                      <pre
                        key={index}
                        lang="en"
                        className="overflow-x-auto rounded-xl bg-field/40 p-3 font-mono text-[12px] leading-relaxed whitespace-pre-wrap"
                      >
                        {text}
                      </pre>
                    ))
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
      </Section>
    </LegalPage>
  );
}
