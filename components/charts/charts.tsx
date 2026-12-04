"use client";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const BRAND = "#176B45";
const LIGHT = "#36A269";
const GRID = "#DCEFE3";
const bnNum = (n: number) => new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 1 }).format(n);
const tooltipStyle = { borderRadius: 12, border: "1px solid #DCEFE3", fontFamily: '"Hind Siliguri", sans-serif', fontSize: 13 };

export function ScoreTrendChart({ data, height = 220 }: { data: { label: string; percentage: number }[]; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label={`শেষ ${data.length}টি পরীক্ষার শতকরা নম্বরের প্রবণতা`}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#7A867F" }} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" />
          <YAxis domain={[0, 100]} tickFormatter={(v) => `${bnNum(v)}%`} tick={{ fontSize: 11, fill: "#7A867F" }} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${bnNum(v)}%`, "নম্বর"]} />
          <Line type="monotone" dataKey="percentage" stroke={BRAND} strokeWidth={2.5} dot={{ r: 3.5, fill: BRAND }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AnswerBreakdownChart({ correct, incorrect, unanswered, pending = 0 }: { correct: number; incorrect: number; unanswered: number; pending?: number }) {
  const data = [
    { name: "সঠিক", value: correct, color: LIGHT },
    { name: "ভুল", value: incorrect, color: "#DC2626" },
    { name: "উত্তর দেওয়া হয়নি", value: unanswered, color: "#CBD5D0" },
    { name: "মূল্যায়নাধীন", value: pending, color: "#F59E0B" },
  ].filter((d) => d.value > 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="h-44 w-44 shrink-0" role="img" aria-label={`সঠিক ${correct}, ভুল ${incorrect}, উত্তরহীন ${unanswered}`}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2} stroke="none">
              {data.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n: string) => [bnNum(v), n]} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-2"><span className="size-3 rounded-full" style={{ background: d.color }} />{d.name}: <strong>{bnNum(d.value)}</strong></li>
        ))}
      </ul>
    </div>
  );
}

export function AccuracyBarChart({ data, height }: { data: { label: string; accuracy: number }[]; height?: number }) {
  const h = height ?? Math.max(160, data.length * 38);
  return (
    <div style={{ height: h }} role="img" aria-label="অধ্যায়ভিত্তিক সঠিক উত্তরের হার">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${bnNum(v)}%`} tick={{ fontSize: 11, fill: "#7A867F" }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="label" width={130} tick={{ fontSize: 12, fill: "#26332C" }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${bnNum(v)}%`, "সঠিকের হার"]} cursor={{ fill: "#F1F8F3" }} />
          <Bar dataKey="accuracy" radius={[0, 6, 6, 0]} barSize={18}>
            {data.map((d) => <Cell key={d.label} fill={d.accuracy < 50 ? "#F59E0B" : d.accuracy < 75 ? LIGHT : BRAND} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
