import type { Metadata } from "next";
import { BookOpenCheck, HeartHandshake, ShieldCheck } from "lucide-react";
import { SITE } from "@/lib/constants";

export const metadata: Metadata = { title: "আমাদের সম্পর্কে" };

export default function AboutPage() {
  return (
    <div className="container max-w-3xl py-12">
      <h1 className="text-3xl font-bold">আমাদের সম্পর্কে</h1>
      <p className="mt-2 text-lg font-medium text-brand">{SITE.tagline}</p>
      <div className="mt-6 space-y-4 text-lg leading-relaxed text-ink-muted">
        <p>JayoVerse দশম শ্রেণির শিক্ষার্থীদের জন্য তৈরি একটি অনলাইন শিক্ষা প্ল্যাটফর্ম। আমাদের লক্ষ্য — জাতীয় শিক্ষাক্রম ও পাঠ্যপুস্তক বোর্ডের (NCTB) পাঠ্যক্রম অনুসরণ করে পড়াশোনা, অনুশীলন ও পরীক্ষার প্রস্তুতিকে এক জায়গায় গুছিয়ে দেওয়া।</p>
        <p>বিশেষ করে বাংলা মাধ্যমের শিক্ষার্থীরা যেন সহজ ভাষায় বুঝে পড়তে পারে, নিয়মিত পরীক্ষা দিয়ে নিজের অবস্থান জানতে পারে, আর দুর্বল জায়গাগুলোতে বেশি সময় দিতে পারে — সেভাবেই JayoVerse সাজানো।</p>
        <p>সব কনটেন্ট শিক্ষকরা অ্যাডমিন প্যানেল থেকে যোগ ও হালনাগাদ করেন। কোনো তথ্যে ভুল চোখে পড়লে আমাদের জানাও — দ্রুত সংশোধন করা হবে।</p>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          { icon: BookOpenCheck, t: "শিক্ষার্থী-কেন্দ্রিক", d: "সহজ নেভিগেশন ও পরিষ্কার বাংলা।" },
          { icon: ShieldCheck, t: "নিরাপদ", d: "তোমার তথ্য ও ফলাফল সুরক্ষিত।" },
          { icon: HeartHandshake, t: "শিক্ষকদের সঙ্গে", d: "শিক্ষকরা কনটেন্ট ও মূল্যায়ন পরিচালনা করেন।" },
        ].map((x) => (
          <div key={x.t} className="rounded-2xl bg-brand-soft p-5"><x.icon className="size-6 text-brand" /><h2 className="mt-3 font-bold">{x.t}</h2><p className="text-sm text-ink-muted">{x.d}</p></div>
        ))}
      </div>
    </div>
  );
}
