-- Premium PDF section: mark materials premium, lock their files at storage layer.
alter table public.study_materials
  add column if not exists is_premium boolean not null default false;

create index if not exists study_materials_premium_idx
  on public.study_materials (is_premium) where is_premium;

-- Existing full practice books become the premium catalogue.
-- Chapter PDFs, notes, videos and the free Biology book stay free.
update public.study_materials
set is_premium = true
where is_published and title ilike '%Practice Book%';

-- Premium files: only staff can read from storage (signed URLs included).
-- Free materials keep opening logged-out exactly as before.
alter policy materials_storage_read on storage.objects
  using (
    bucket_id = 'materials'
    and (
      public.is_staff()
      or not exists (
        select 1 from public.study_materials m
        where m.file_path = storage.objects.name and m.is_premium
      )
    )
  );
