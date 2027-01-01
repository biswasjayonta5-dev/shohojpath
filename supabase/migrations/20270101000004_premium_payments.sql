-- Premium PDF bKash payment + admin-confirm unlock.
-- Student pays by bKash Send Money, submits sender number (+ optional TrxID);
-- admin confirms in /admin/payments; approval grants an entitlement row that
-- unlocks that one premium file for that one student at the storage layer.
-- Price / bKash number / instructions live in site_settings (admin-set);
-- nothing is seeded, so no invented price or number ever shows.

-- Optional per-book price override; null = site default price.
alter table public.study_materials
  add column if not exists premium_price numeric(10,2)
  check (premium_price is null or premium_price > 0);

create table if not exists public.premium_payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  material_id uuid not null references public.study_materials (id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  sender_number text not null check (sender_number ~ '^01[3-9][0-9]{8}$'),
  trx_id text check (trx_id is null or char_length(trx_id) between 4 and 40),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists premium_payment_requests_status_idx
  on public.premium_payment_requests (status, created_at desc);
create index if not exists premium_payment_requests_user_idx
  on public.premium_payment_requests (user_id, material_id);
-- One open request per student per book.
create unique index if not exists premium_payment_requests_one_pending
  on public.premium_payment_requests (user_id, material_id) where status = 'pending';

create table if not exists public.premium_entitlements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  material_id uuid not null references public.study_materials (id) on delete cascade,
  payment_request_id uuid references public.premium_payment_requests (id) on delete set null,
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, material_id)
);

alter table public.premium_payment_requests enable row level security;
alter table public.premium_entitlements enable row level security;

-- Students see only their own requests; only admin sees/reviews all.
-- No student INSERT policy: requests are created solely through
-- submit_premium_payment() so the amount is always server-computed.
drop policy if exists premium_requests_read on public.premium_payment_requests;
create policy premium_requests_read on public.premium_payment_requests for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists premium_requests_admin on public.premium_payment_requests;
create policy premium_requests_admin on public.premium_payment_requests for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists premium_entitlements_read on public.premium_entitlements;
create policy premium_entitlements_read on public.premium_entitlements for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists premium_entitlements_admin on public.premium_entitlements;
create policy premium_entitlements_admin on public.premium_entitlements for all
  using (public.is_admin()) with check (public.is_admin());

-- Effective price for a premium material: per-book override, else default.
create or replace function public.premium_price_for(p_material_id uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(
    (select premium_price from public.study_materials where id = p_material_id),
    (select nullif(value #>> '{}', '')::numeric from public.site_settings
      where key = 'premium_default_price')
  )
$$;

create or replace function public.submit_premium_payment(
  p_material_id uuid, p_sender_number text, p_trx_id text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_amount numeric;
  v_id uuid;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if p_sender_number is null or p_sender_number !~ '^01[3-9][0-9]{8}$' then
    raise exception 'INVALID_NUMBER';
  end if;
  if not exists (select 1 from public.study_materials
                 where id = p_material_id and is_published and is_premium) then
    raise exception 'NOT_PREMIUM';
  end if;
  if exists (select 1 from public.premium_entitlements
             where user_id = v_uid and material_id = p_material_id) then
    raise exception 'ALREADY_UNLOCKED';
  end if;
  if exists (select 1 from public.premium_payment_requests
             where user_id = v_uid and material_id = p_material_id and status = 'pending') then
    raise exception 'ALREADY_PENDING';
  end if;
  v_amount := public.premium_price_for(p_material_id);
  if v_amount is null or v_amount <= 0 then raise exception 'PRICE_NOT_SET'; end if;
  if coalesce((select nullif(value #>> '{}', '') from public.site_settings
               where key = 'premium_bkash_number'), '') = '' then
    raise exception 'BKASH_NOT_SET';
  end if;
  insert into public.premium_payment_requests (user_id, material_id, amount, sender_number, trx_id)
  values (v_uid, p_material_id, v_amount, p_sender_number,
          nullif(trim(coalesce(p_trx_id, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.review_premium_payment(p_request_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  r public.premium_payment_requests%rowtype;
begin
  if not public.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  select * into r from public.premium_payment_requests where id = p_request_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.status <> 'pending' then raise exception 'ALREADY_REVIEWED'; end if;
  update public.premium_payment_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request_id;
  if p_approve then
    insert into public.premium_entitlements (user_id, material_id, payment_request_id, granted_by)
    values (r.user_id, r.material_id, r.id, auth.uid())
    on conflict (user_id, material_id) do nothing;
  end if;
  return case when p_approve then 'approved' else 'rejected' end;
end;
$$;

revoke all on function public.submit_premium_payment(uuid, text, text) from public, anon;
revoke all on function public.review_premium_payment(uuid, boolean) from public, anon;
grant execute on function public.submit_premium_payment(uuid, text, text) to authenticated;
grant execute on function public.review_premium_payment(uuid, boolean) to authenticated;
grant execute on function public.premium_price_for(uuid) to anon, authenticated;

-- Storage: premium file readable by staff, by anyone if not premium,
-- or by the student who holds an entitlement for that material.
alter policy materials_storage_read on storage.objects
  using (
    bucket_id = 'materials'
    and (
      public.is_staff()
      or not exists (
        select 1 from public.study_materials m
        where m.file_path = storage.objects.name and m.is_premium
      )
      or exists (
        select 1
        from public.study_materials m
        join public.premium_entitlements e on e.material_id = m.id
        where m.file_path = storage.objects.name and e.user_id = auth.uid()
      )
    )
  );
