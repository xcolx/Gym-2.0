import { licensesMetadata } from "@/components/legal/legal-routes";
import { ThirdPartyLicenses } from "@/components/legal/ThirdPartyLicenses";

// The other languages are at /de/licenses (app/[lang]/licenses)

export const metadata = licensesMetadata("en");

export default function LicensesPage() {
  return <ThirdPartyLicenses language="en" />;
}
