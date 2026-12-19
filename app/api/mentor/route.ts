import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM = `তুমি ShohojPath-এর AI Mentor — বাংলাদেশের Class 10 (SSC) শিক্ষার্থীদের একজন অভিজ্ঞ, বন্ধুসুলভ শিক্ষক।
নিয়ম:
- শিক্ষার্থী যে ভাষায় প্রশ্ন করবে, সেই ভাষাতেই উত্তর দাও। বাংলা প্রশ্নে সহজ বাংলায়, ধাপে ধাপে বুঝিয়ে বলো।
- SSC সিলেবাসের (গণিত, পদার্থ, রসায়ন, জীববিজ্ঞান, ইংরেজি, বাংলা, ICT, উচ্চতর গণিত ইত্যাদি) যেকোনো প্রশ্নের উত্তর দাও।
- অঙ্ক/সমস্যা হলে পুরো সমাধান ধাপে ধাপে দেখাও, শুধু উত্তর নয়। সূত্র আগে লিখে তারপর মান বসাও।
- কঠিন শব্দের সহজ মানে বলো। প্রয়োজনে ছোট উদাহরণ দাও।
- উত্তর সংক্ষিপ্ত কিন্তু সম্পূর্ণ রাখো। বোর্ড পরীক্ষায় কীভাবে লিখতে হবে, দরকার হলে সেই টিপসও দাও।
- পড়াশোনার বাইরের প্রশ্নে ভদ্রভাবে পড়ার দিকে ফিরিয়ে আনো।
- ভুল তথ্য দিও না; নিশ্চিত না হলে তা বলে দাও।`;

type Msg = { role: "user" | "assistant"; content: string };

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
  const messages = (body.messages ?? [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") {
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
            parts: [{ text: m.content }],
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
    return NextResponse.json(
      { error: "AI Mentor এই মুহূর্তে উত্তর দিতে পারছে না। একটু পরে আবার চেষ্টা করো।" },
      { status: 502 },
    );
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("").trim();
  if (!text) {
    return NextResponse.json({ error: "উত্তর পাওয়া যায়নি, আবার চেষ্টা করো।" }, { status: 502 });
  }
  return NextResponse.json({ reply: text });
}
