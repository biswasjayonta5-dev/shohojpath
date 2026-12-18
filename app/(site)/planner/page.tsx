import type { Metadata } from "next";
import { StudyPlanner } from "@/components/planner/study-planner";

export const metadata: Metadata = {
  title: "AI Study Planner",
  description:
    "SSC পরীক্ষার তারিখ, প্রতিদিনের পড়ার সময় ও দুর্বল বিষয় অনুযায়ী ৭ দিনের স্মার্ট পড়ার রুটিন তৈরি করো।",
};

export default function PlannerPage() {
  return <StudyPlanner />;
}
