import { termsMetadata, TermsOfUsePage } from "@/components/legal/legal-routes";

// The other languages are at /de/tos (app/[lang]/tos)

export const metadata = termsMetadata("en");

export default function TermsPage() {
  return <TermsOfUsePage language="en" />;
}
