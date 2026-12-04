import { Atom, BookOpen, BookText, Calculator, FlaskConical, Globe2, Heart, Languages, Leaf, Monitor, Sigma, SpellCheck, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  book: BookOpen, "book-text": BookText, languages: Languages, "spell-check": SpellCheck, calculator: Calculator,
  sigma: Sigma, atom: Atom, flask: FlaskConical, leaf: Leaf, globe: Globe2, monitor: Monitor, heart: Heart,
};
export const SUBJECT_ICON_KEYS = Object.keys(ICONS);

export function SubjectIcon({ name, className }: { name?: string | null; className?: string }) {
  const Icon = ICONS[name ?? ""] ?? BookOpen;
  return <Icon className={className} aria-hidden />;
}
