import { Trash2 } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import type { ActionState } from "@/lib/action-state";

export function DeleteButton({ action, label = "মুছে ফেলো", confirm = "নিশ্চিতভাবে মুছে ফেলতে চাও? এটি আর ফেরানো যাবে না।", size = "sm" }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>; label?: string; confirm?: string; size?: "sm" | "default";
}) {
  return (
    <ActionForm action={action} confirmMessage={confirm}>
      <SubmitButton variant="ghost" size={size} className="text-red-600 hover:bg-red-50 hover:text-red-700"><Trash2 /> {label}</SubmitButton>
    </ActionForm>
  );
}

export function Table({ head, children, minWidth = 640 }: { head: React.ReactNode[]; children: React.ReactNode; minWidth?: number }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-brand-100 bg-white">
      <table className="w-full text-sm" style={{ minWidth }}>
        <thead className="bg-brand-soft text-left text-ink-muted"><tr>{head.map((h, i) => <th key={i} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-brand-100">{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ children, className }: { children: React.ReactNode; className?: string }) => <td className={`px-4 py-3 align-top ${className ?? ""}`}>{children}</td>;
