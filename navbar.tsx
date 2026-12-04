import { getSession } from "@/lib/auth";
import { NavbarClient } from "./navbar-client";

export async function Navbar() {
  const { profile } = await getSession();
  return (
    <NavbarClient
      user={profile ? { name: profile.full_name || profile.email || "শিক্ষার্থী", role: profile.role } : null}
    />
  );
}
