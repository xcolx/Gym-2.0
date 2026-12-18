import { landingMetadata, LandingRoute } from "@/components/landing/landing-route";

// The landing page in English, in the other languages at /de (app/[lang]/page.tsx)

export const metadata = landingMetadata("en");

export default function LandingPage() {
  return <LandingRoute language="en" />;
}
