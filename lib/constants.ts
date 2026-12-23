export const SITE = {
  name: "JayoVerse",
  nameEn: "JayoVerse",
  tagline: "শেখা হোক সহজ, প্রস্তুতি হোক সম্পূর্ণ।",
  email: "support@shohojpath.example",
};

export const EXAM_CATEGORIES: Record<string, string> = {
  chapter: "অধ্যায়ভিত্তিক",
  subject: "বিষয়ভিত্তিক",
  model_test: "মডেল টেস্ট",
  weekly: "সাপ্তাহিক পরীক্ষা",
  practice: "অনুশীলন কুইজ",
  mock_ssc: "মক SSC পরীক্ষা",
};

export const QUESTION_TYPES: Record<string, string> = {
  mcq_single: "MCQ (একটি সঠিক)",
  mcq_multi: "MCQ (একাধিক সঠিক)",
  short: "সংক্ষিপ্ত প্রশ্ন",
  descriptive: "বর্ণনামূলক / সৃজনশীল",
};

export const SUBJECT_GROUPS: Record<string, string> = {
  common: "সকল বিভাগ",
  science: "বিজ্ঞান",
  humanities: "মানবিক",
  business: "ব্যবসায় শিক্ষা",
  optional: "ঐচ্ছিক",
};

export const STUDENT_GROUPS: Record<string, string> = {
  science: "বিজ্ঞান",
  humanities: "মানবিক",
  business: "ব্যবসায় শিক্ষা",
};

export const SECTION_KINDS: Record<string, string> = {
  explanation: "বিষয়ভিত্তিক ব্যাখ্যা",
  concept: "গুরুত্বপূর্ণ ধারণা",
  example: "উদাহরণ",
  short_question: "সংক্ষিপ্ত প্রশ্ন",
  creative_question: "সৃজনশীল প্রশ্ন",
};

export const ROLES: Record<string, string> = { student: "শিক্ষার্থী", teacher: "শিক্ষক", admin: "অ্যাডমিন" };

export const VISIBILITY: Record<string, string> = {
  immediate: "জমা দেওয়ার পরপরই",
  after_end: "পরীক্ষার সময় শেষ হলে",
  never: "দেখানো হবে না",
};

/** Human-readable messages for errors raised by database functions. */
export const DB_ERRORS: Record<string, string> = {
  AUTH_REQUIRED: "এই কাজের জন্য লগইন করতে হবে।",
  EXAM_NOT_AVAILABLE: "পরীক্ষাটি এখন পাওয়া যাচ্ছে না।",
  EXAM_NOT_STARTED: "পরীক্ষা এখনো শুরু হয়নি।",
  EXAM_ENDED: "পরীক্ষার সময় শেষ হয়ে গেছে।",
  EXAM_HAS_NO_QUESTIONS: "এই পরীক্ষায় এখনো কোনো প্রশ্ন যোগ করা হয়নি।",
  MAX_ATTEMPTS_REACHED: "তুমি এই পরীক্ষার সর্বোচ্চ সংখ্যক বার অংশ নিয়েছ।",
  ATTEMPT_NOT_FOUND: "পরীক্ষার তথ্য পাওয়া যায়নি।",
  ATTEMPT_CLOSED: "এই পরীক্ষা ইতোমধ্যে জমা হয়েছে।",
  TIME_UP: "সময় শেষ। উত্তর আর পরিবর্তন করা যাবে না।",
  FORBIDDEN: "তোমার এই কাজের অনুমতি নেই।",
  INVALID_MARKS: "নম্বর সঠিক সীমার মধ্যে নয়।",
  LEADERBOARD_DISABLED: "লিডারবোর্ড বর্তমানে বন্ধ আছে।",
  ROLE_CHANGE_FORBIDDEN: "ভূমিকা পরিবর্তনের অনুমতি নেই।",
  CANNOT_CHANGE_OWN_ROLE: "নিজের ভূমিকা নিজে পরিবর্তন করা যাবে না।",
  CORRECT_OPTION_NOT_IN_OPTIONS: "সঠিক উত্তরটি অপশনের মধ্যে থাকতে হবে।",
};

export function dbErrorMessage(message: string | undefined | null, fallback = "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করো।") {
  if (!message) return fallback;
  for (const [code, text] of Object.entries(DB_ERRORS)) if (message.includes(code)) return text;
  if (message.includes("row-level security") || message.includes("permission denied")) return DB_ERRORS.FORBIDDEN;
  if (message.includes("duplicate key")) return "একই তথ্য আগে থেকেই আছে।";
  if (message.includes("violates check constraint")) return "দেওয়া তথ্য সঠিক নয়। ঘরগুলো আবার দেখো।";
  return fallback;
}
