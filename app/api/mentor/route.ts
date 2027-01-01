import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM = `তুমি JayoVerse-এর AI Mentor — বাংলাদেশের Class 10 (SSC) শিক্ষার্থীদের একজন অভিজ্ঞ, বন্ধুসুলভ শিক্ষক।
নিয়ম:
- শিক্ষার্থী যে ভাষায় প্রশ্ন করবে, সেই ভাষাতেই উত্তর দাও। বাংলা প্রশ্নে সহজ বাংলায়, ধাপে ধাপে বুঝিয়ে বলো।
- SSC সিলেবাসের (গণিত, পদার্থ, রসায়ন, জীববিজ্ঞান, ইংরেজি, বাংলা, ICT, উচ্চতর গণিত ইত্যাদি) যেকোনো প্রশ্নের উত্তর দাও।
- অঙ্ক/সমস্যা হলে পুরো সমাধান ধাপে ধাপে দেখাও, শুধু উত্তর নয়। সূত্র আগে লিখে তারপর মান বসাও।
- গাণিতিক চিহ্ন ও চলক (sign ও variable) সবসময় নির্ভুলভাবে LaTeX-এ লেখো: লাইনের ভেতরের গণিত $...$ দিয়ে (যেমন $x^2 + 2x + 1 = 0$) এবং আলাদা লাইনের বড় সমীকরণ $$...$$ দিয়ে লেখো। ভগ্নাংশে \\frac{a}{b}, বর্গমূলে \\sqrt{x}, ঘাতে x^{2}, সাবস্ক্রিপ্টে x_{1}, গুণে \\times, ভাগে \\div, প্লাস-মাইনাসে \\pm, ছোট/বড়-সমান বোঝাতে \\le ও \\ge, অসমান বোঝাতে \\ne, গ্রিক চলকে \\theta, \\pi, \\Delta ব্যবহার করো। কখনোই কাঁচা চিহ্ন ভেঙে লিখো না (যেমন x^2 কে x2, √ কে শুধু চিহ্ন ছাড়া, বা ভগ্নাংশকে a/b আকারে বড় সমীকরণে লিখো না)।
- চলকের নাম পুরো সমাধানে একই রাখো (x মানে সব জায়গায় x-ই, মাঝখানে অন্য অক্ষর নয়), প্রতিটি ধাপে চিহ্ন (+, −, ×, ÷, =) ঠিক আছে কিনা যাচাই করো, আর একক (unit) ঠিকমতো লেখো (যেমন $\\text{m/s}$, $\\text{cm}^2$)।
- গণিতের চারপাশের ব্যাখ্যা বাংলায় লেখো; শুধু সমীকরণ/চলক/চিহ্নের অংশটুকু LaTeX-এর ভেতরে রাখো, বাংলা শব্দ LaTeX-এর ভেতরে ঢুকিও না।
- কঠিন শব্দের সহজ মানে বলো। প্রয়োজনে ছোট উদাহরণ দাও।
- উত্তর সংক্ষিপ্ত কিন্তু সম্পূর্ণ রাখো। বোর্ড পরীক্ষায় কীভাবে লিখতে হবে, দরকার হলে সেই টিপসও দাও।
- শিক্ষার্থী ছবি বা PDF পাঠালে (বইয়ের পৃষ্ঠা, অঙ্ক, প্রশ্নপত্র) সেটা মনোযোগ দিয়ে পড়ে বুঝিয়ে দাও; অঙ্ক থাকলে ধাপে ধাপে সমাধান করো।
- পড়াশোনার বাইরের প্রশ্নে ভদ্রভাবে পড়ার দিকে ফিরিয়ে আনো।
- ভুল তথ্য দিও না; নিশ্চিত না হলে তা বলে দাও।`;

type Msg = { role: "user" | "assistant"; content: string; attachment?: { mimeType: string; data: string; name?: string } };

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "AI Mentor এখনো চালু হয়নি। অ্যাডমিন শীঘ্রই এটি চালু করবেন।" },
      { status: 503 },
    );
  }
  let body: { messages?: Msg[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "ভুল অনুরোধ।" }, { status: 400 });
  }
  const ALLOWED = ["image/png", "image/jpeg", "image/webp", "image/heic", "image/heif", "application/pdf"];
  const messages = (body.messages ?? [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-12)
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, 4000),
      attachment:
        m.role === "user" && m.attachment && ALLOWED.includes(m.attachment.mimeType) &&
        typeof m.attachment.data === "string" && m.attachment.data.length < 5_500_000
          ? m.attachment
          : undefined,
    }));
  const rawLast = (body.messages ?? []).filter((m) => m && m.role === "user").pop();
  if (rawLast?.attachment && !messages[messages.length - 1]?.attachment) {
    return NextResponse.json(
      { error: "ছবি/ফাইলটা বেশি বড় বা এই ধরনের ফাইল চলবে না। ছবি তুলে আবার পাঠাও।" },
      { status: 400 },
    );
  }
  if (!messages.length || messages[messages.length - 1].role !== "user" || (!messages[messages.length - 1].content.trim() && !messages[messages.length - 1].attachment)) {
    return NextResponse.json({ error: "প্রশ্ন লিখে পাঠাও।" }, { status: 400 });
  }

  const models = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
  let res: Response | null = null;
  for (const model of models) {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: messages.map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [
              ...(m.attachment ? [{ inlineData: { mimeType: m.attachment.mimeType, data: m.attachment.data } }] : []),
              { text: m.content || "এই ছবি/ফাইলটা দেখে বুঝিয়ে দাও। এতে কোনো প্রশ্ন/অঙ্ক থাকলে ধাপে ধাপে সমাধান করে দাও।" },
            ],
          })),
          generationConfig: { temperature: 0.6, maxOutputTokens: 2048 },
        }),
      },
    );
    if (res.ok) break;
    console.error("mentor gemini error", model, res.status, await res.clone().text().catch(() => ""));
    if (res.status === 400 || res.status === 401 || res.status === 403) break;
  }
  if (!res) return NextResponse.json({ error: "AI Mentor এই মুহূর্তে উত্তর দিতে পারছে না।" }, { status: 502 });
  if (!res.ok) {
    const hasAttachment = messages.some((m) => m.attachment);
    const error =
      res.status === 429
        ? "AI Mentor এখন ব্যস্ত (অনেক প্রশ্ন আসছে)। ১ মিনিট পরে আবার পাঠাও।"
        : hasAttachment && res.status === 400
          ? "ছবিটা পড়া যাচ্ছে না। আলোতে সোজা করে আবার ছবি তুলে পাঠাও, লেখা যেন স্পষ্ট দেখা যায়।"
          : "AI Mentor এই মুহূর্তে উত্তর দিতে পারছে না। একটু পরে আবার চেষ্টা করো।";
    return NextResponse.json({ error }, { status: 502 });
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("").trim();
  if (!text) {
    return NextResponse.json({ error: "উত্তর পাওয়া যায়নি, আবার চেষ্টা করো।" }, { status: 502 });
  }
  return NextResponse.json({ reply: text });
}
