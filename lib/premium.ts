import "server-only";

/**
 * Premium PDF unlock is password-only: the admin sets one global
 * password (bcrypt hash in a private table, never client-readable).
 * This only asks the DB whether a password is set — never the password.
 */
export async function premiumPasswordIsSet(supabase: any): Promise<boolean> {
  const { data, error } = await supabase.rpc("premium_password_is_set");
  return !error && data === true;
}
