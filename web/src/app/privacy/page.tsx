import { privacyMetadata, PrivacyPolicyPage } from "@/components/legal/legal-routes";

// The other languages are at /de/privacy (app/[lang]/privacy)

export const metadata = privacyMetadata("en");

export default function PrivacyPage() {
  return <PrivacyPolicyPage language="en" />;
}
