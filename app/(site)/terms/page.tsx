import type { Metadata } from "next";

export const metadata: Metadata = { title: "ব্যবহারের শর্তাবলি" };

// Template text — have it reviewed before launch.
export default function TermsPage() {
  return (
    <div className="container max-w-3xl py-12">
      <h1 className="text-3xl font-bold">ব্যবহারের শর্তাবলি</h1>
      <ol className="mt-6 list-decimal space-y-3 pl-5 leading-relaxed text-ink-muted">
        <li>JayoVerse ব্যবহার করতে সঠিক তথ্য দিয়ে অ্যাকাউন্ট খুলতে হবে এবং পাসওয়ার্ড গোপন রাখতে হবে।</li>
        <li>অনলাইন পরীক্ষায় অসদুপায় অবলম্বন, অন্যের অ্যাকাউন্ট ব্যবহার বা সিস্টেমে অননুমোদিত প্রবেশের চেষ্টা নিষিদ্ধ।</li>
        <li>প্ল্যাটফর্মের নোট ও প্রশ্ন ব্যক্তিগত পড়াশোনার জন্য; অনুমতি ছাড়া বাণিজ্যিকভাবে বিতরণ করা যাবে না।</li>
        <li>অনলাইন পরীক্ষার ফলাফল অনুশীলনের জন্য; এটি বোর্ড পরীক্ষার ফলাফলের বিকল্প নয়।</li>
        <li>শর্ত ভঙ্গ করলে অ্যাকাউন্ট স্থগিত করা হতে পারে। শর্তাবলি সময়ে সময়ে হালনাগাদ হতে পারে।</li>
      </ol>
    </div>
  );
}
