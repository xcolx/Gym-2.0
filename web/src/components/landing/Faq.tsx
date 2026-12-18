import { ChevronDown } from "lucide-react";

import { translator, type Language, type Translate } from "@/lib/i18n";

import { SectionTitle } from "./SectionTitle";

// Keep the answers in line with public/llms.txt
function questions(t: Translate): { question: string; answer: string }[] {
  return [
    {
      question: t`Is Gym 2.0 really free?`,
      answer: t`Yes. There are no ads, no subscription and no paid features, neither in the iPhone app nor in the web app. The app does not need to be profitable since it's a hobby project.`,
    },
    {
      question: t`Do I need an account?`,
      answer: t`Yes, a free one with your email address. It keeps your workouts in sync between your iPhone and the browser.`,
    },
    {
      question: t`Does it work offline?`,
      answer: t`Yes. Once you're logged in, you can track your workouts without a connection. They are stored on your device and synced when you're back online. Logging in and Gym-AI need a connection.`,
    },
    {
      question: t`Is there an Android version?`,
      answer: t`There is no app in the Google Play Store, but the web app runs on Android. Install it from the browser and it opens from your home screen like an app.`,
    },
    {
      question: t`Can I import and export my workouts?`,
      answer: t`You can export your workouts as a JSON or CSV file anytime and import such a file again. Files from other workout apps can't be imported.`,
    },
    {
      question: t`Is it open source, and can I host it myself?`,
      answer: t`Yes. The source code of the apps and the server is on GitHub under the AGPL v3 with additional terms. The server and the web app run with Docker.`,
    },
  ];
}

/** Native <details>, so it works without JavaScript and the answers are in the page for crawlers */
export function Faq({ language }: { language: Language }) {
  const t = translator(language);
  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-24 md:px-6 md:pt-32">
      <SectionTitle eyebrow={t`FAQ`} title={t`Questions? Answers.`} />
      <div className="mt-12 flex flex-col gap-3">
        {questions(t).map(({ question, answer }) => (
          <details key={question} className="group rounded-3xl border border-separator bg-grouped/60">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-3xl p-5 md:px-6 [&::-webkit-details-marker]:hidden">
              <h3 className="text-[17px] font-bold">{question}</h3>
              <ChevronDown
                size={20}
                className="shrink-0 text-secondary-label transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <p className="px-5 pb-5 text-[15px] leading-6 text-secondary-label md:px-6">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
