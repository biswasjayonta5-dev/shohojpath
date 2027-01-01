-- Premium PDF unlock by PASSWORD ONLY (replaces bKash payment flow).
-- Admin sets one global premium password; only its bcrypt hash is stored,
-- in a private table with RLS on and NO policies, so no client (anon,
-- student, or even admin via PostgREST) can read the hash. All access is
-- through the security-definer functions below.
-- Student enters the password on a premium book -> per-book entitlement
-- for that account (existing premium_entitlements + storage policy).
-- Rate limit: 5 wrong tries in 15 minutes locks further tries for
-- 15 minutes from the last wrong try.

create extension if not exists pgcrypto;

create table if not exists public.premium_password_settings (
  id boolean primary key default true check (id),
  password_hash text,
  updated_at timestamptz,
  updated_by uuid references public.profiles (id) on delete set null
);
insert into public.premium_password_settings (id) values (true)
on conflict (id) do nothing;
alter table public.premium_password_settings enable row level security;
-- Intentionally no policies: hash is never client-readable.

create table if not exists public.premium_password_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  material_id uuid references public.study_materials (id) on delete set null,
  success boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists premium_password_attempts_user_idx
  on public.premium_password_attempts (user_id, created_at desc);
alter table public.premium_password_attempts enable row level security;
-- No policies: only the unlock function writes/reads attempts.

-- Is a premium password set? (Boolean only — safe for anon.)
create or replace function public.premium_password_is_set()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select password_hash is not null
                   from public.premium_password_settings where id), false)
$$;

-- Admin status: set or not + when last changed. Never the hash/plaintext.
create or replace function public.premium_password_status()
returns table (is_set boolean, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  return query select s.password_hash is not null, s.updated_at
               from public.premium_password_settings s where s.id;
end;
$$;

-- Admin sets/changes the global premium password (stored bcrypt-hashed).
create or replace function public.set_premium_password(p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if p_password is null or char_length(p_password) < 4 then
    raise exception 'PASSWORD_TOO_SHORT';
  end if;
  if char_length(p_password) > 128 then raise exception 'PASSWORD_TOO_LONG'; end if;
  update public.premium_password_settings
     set password_hash = crypt(p_password, gen_salt('bf', 10)),
         updated_at = now(), updated_by = auth.uid()
   where id;
end;
$$;

-- Admin removes the password (premium unlock pauses until a new one is set).
create or replace function public.clear_premium_password()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  update public.premium_password_settings
     set password_hash = null, updated_at = now(), updated_by = auth.uid()
   where id;
end;
$$;

-- Student unlocks one premium book with the global password.
-- Returns a status string instead of raising for wrong/locked/not-set,
-- so the failed-attempt row is committed (a raise would roll it back).
create or replace function public.unlock_premium_with_password(
  p_material_id uuid, p_password text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_hash text;
  v_recent_failures int;
  v_last_failure timestamptz;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if not exists (select 1 from public.study_materials
                 where id = p_material_id and is_published and is_premium) then
    raise exception 'NOT_PREMIUM';
  end if;
  if exists (select 1 from public.premium_entitlements
             where user_id = v_uid and material_id = p_material_id) then
    return 'already_unlocked';
  end if;
  select password_hash into v_hash
    from public.premium_password_settings where id;
  if v_hash is null then return 'not_set'; end if;

  -- Rate limit: 5 failures within 15 min -> locked until 15 min
  -- after the most recent failure.
  select count(*), max(created_at) into v_recent_failures, v_last_failure
    from public.premium_password_attempts
   where user_id = v_uid and not success
     and created_at > now() - interval '15 minutes';
  if v_recent_failures >= 5
     and v_last_failure > now() - interval '15 minutes' then
    return 'locked';
  end if;

  if p_password is not null and crypt(p_password, v_hash) = v_hash then
    insert into public.premium_password_attempts (user_id, material_id, success)
    values (v_uid, p_material_id, true);
    insert into public.premium_entitlements (user_id, material_id)
    values (v_uid, p_material_id)
    on conflict (user_id, material_id) do nothing;
    return 'unlocked';
  end if;

  insert into public.premium_password_attempts (user_id, material_id, success)
  values (v_uid, p_material_id, false);
  return 'wrong_password';
end;
$$;

revoke all on function public.premium_password_is_set() from public;
revoke all on function public.premium_password_status() from public, anon;
revoke all on function public.set_premium_password(text) from public, anon;
revoke all on function public.clear_premium_password() from public, anon;
revoke all on function public.unlock_premium_with_password(uuid, text) from public, anon;
grant execute on function public.premium_password_is_set() to anon, authenticated;
grant execute on function public.premium_password_status() to authenticated;
grant execute on function public.set_premium_password(text) to authenticated;
grant execute on function public.clear_premium_password() to authenticated;
grant execute on function public.unlock_premium_with_password(uuid, text) to authenticated;

-- bKash flow retired: its RPCs can no longer be called by anyone.
-- Tables are kept harmless (old rows, if any, stay for record);
-- entitlements already granted keep working.
revoke all on function public.submit_premium_payment(uuid, text, text) from public, anon, authenticated;
revoke all on function public.review_premium_payment(uuid, boolean) from public, anon, authenticated;
