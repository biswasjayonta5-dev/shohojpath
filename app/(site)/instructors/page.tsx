import type { Metadata } from "next";
import { InstructorCards } from "@/components/site/instructor-panel";

export const metadata: Metadata = {
  title: "Instructor Panel",
  description: "JayoVerse-এর Instructor Panel — Jayonta Biswas ও Avijit Chakraborty।",
};

export default function InstructorsPage() {
  return (
    <div className="container py-12">
      <div className="mb-10 text-center">
        <p className="text-sm font-semibold text-brand-light">Teacher Panel</p>
        <h1 className="mt-1 text-3xl font-bold text-ink">আমাদের Instructor Panel</h1>
        <p className="mx-auto mt-3 max-w-xl text-ink-muted">
          যাদের কাছ থেকে শিখবে — JayoVerse-এর instructor-দের সঙ্গে পরিচিত হও।
        </p>
      </div>
      <InstructorCards />
    </div>
  );
}
