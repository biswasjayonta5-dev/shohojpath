import { redirect } from "next/navigation";

// Retired: premium unlock is password-only now.
export default function AdminPaymentsRedirect() {
  redirect("/admin/premium-password");
}
