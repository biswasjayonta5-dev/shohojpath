import type { Metadata } from "next";
import "katex/dist/katex.min.css";
import { MentorChat } from "@/components/site/mentor-chat";

export const metadata: Metadata = {
  title: "AI Mentor",
  description: "যেকোনো SSC প্রশ্ন AI শিক্ষককে জিজ্ঞেস করো — ধাপে ধাপে সহজ বাংলায় উত্তর।",
};

export default function MentorPage() {
  return (
    <div className="container py-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold md:text-3xl">AI Mentor</h1>
        <p className="mt-1 text-ink-muted">
          গণিত, পদার্থ, ইংরেজি—যেকোনো SSC প্রশ্ন জিজ্ঞেস করো। AI শিক্ষক ধাপে ধাপে বুঝিয়ে উত্তর দেবেন।
        </p>
        <MentorChat />
      </div>
    </div>
  );
}
