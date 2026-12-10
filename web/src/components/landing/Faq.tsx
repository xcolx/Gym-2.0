import { ChevronDown } from "lucide-react";

import { SectionTitle } from "./SectionTitle";

// Keep the answers in line with public/llms.txt
const QUESTIONS: { question: string; answer: string }[] = [
  {
    question: "Is Gym 2.0 really free?",
    answer:
      "Yes. There are no ads, no subscription and no paid features, neither in the iPhone app nor in the web app. The app does not need to be profitable since it's a hobby project.",
  },
  {
    question: "Do I need an account?",
    answer:
      "Yes, a free one with your email address. It keeps your workouts in sync between your iPhone and the browser.",
  },
  {
    question: "Does it work offline?",
    answer:
      "Yes. Once you're logged in, you can track your workouts without a connection. They are stored on your device and synced when you're back online. Logging in and Gym-AI need a connection.",
  },
  {
    question: "Is there an Android version?",
    answer:
      "There is no app in the Google Play Store, but the web app runs on Android. Install it from the browser and it opens from your home screen like an app.",
  },
  {
    question: "Can I import and export my workouts?",
    answer:
      "You can export your workouts as a JSON or CSV file anytime and import such a file again. Files from other workout apps can't be imported.",
  },
  {
    question: "Is it open source, and can I host it myself?",
    answer:
      "Yes. The source code of the apps and the server is on GitHub under the AGPL v3 with additional terms. The server and the web app run with Docker.",
  },
];

/** Native <details>, so it works without JavaScript and the answers are in the page for crawlers */
export function Faq() {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-24 md:px-6 md:pt-32">
      <SectionTitle eyebrow="FAQ" title="Questions? Answers." />
      <div className="mt-12 flex flex-col gap-3">
        {QUESTIONS.map(({ question, answer }) => (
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
