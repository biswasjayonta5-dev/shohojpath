import type { Metadata } from "next";
import { SITE } from "@/lib/constants";

export const metadata: Metadata = { title: "গোপনীয়তা নীতি" };

// Template text — have it reviewed before launch.
export default function PrivacyPage() {
  return (
    <div className="container max-w-3xl py-12">
      <h1 className="text-3xl font-bold">গোপনীয়তা নীতি</h1>
      <div className="mt-6 space-y-5 leading-relaxed text-ink-muted">
        <section><h2 className="mb-1 text-lg font-bold text-ink">আমরা যে তথ্য সংগ্রহ করি</h2><p>রেজিস্ট্রেশনের সময় তোমার নাম, ইমেইল, মোবাইল নম্বর ও স্কুলের নাম; এবং প্ল্যাটফর্ম ব্যবহারের সময় পরীক্ষার উত্তর, ফলাফল ও পড়ার অগ্রগতি।</p></section>
        <section><h2 className="mb-1 text-lg font-bold text-ink">তথ্যের ব্যবহার</h2><p>শুধু তোমাকে পড়াশোনা ও পরীক্ষার সুবিধা দিতে, ফলাফল বিশ্লেষণ দেখাতে এবং শিক্ষকদের মূল্যায়নের জন্য। আমরা তোমার তথ্য বিক্রি করি না।</p></section>
        <section><h2 className="mb-1 text-lg font-bold text-ink">লিডারবোর্ড</h2><p>লিডারবোর্ডে শুধু তোমার প্রদর্শন নাম ও স্কুলের নাম দেখানো হয়। প্রোফাইল থেকে চাইলে লিডারবোর্ডে না দেখানোর অপশন বেছে নিতে পারো।</p></section>
        <section><h2 className="mb-1 text-lg font-bold text-ink">নিরাপত্তা</h2><p>পাসওয়ার্ড কখনো সাধারণ লেখায় সংরক্ষণ করা হয় না। ডেটাবেসে প্রতিটি শিক্ষার্থী শুধু নিজের তথ্য দেখতে পারে।</p></section>
        <section><h2 className="mb-1 text-lg font-bold text-ink">যোগাযোগ</h2><p>অ্যাকাউন্ট মুছে ফেলা বা তথ্য সংক্রান্ত যেকোনো প্রশ্নে লেখো: {SITE.email}</p></section>
      </div>
    </div>
  );
}
