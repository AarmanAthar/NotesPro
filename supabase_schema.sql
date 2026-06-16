-- ============================================================
-- NotesPro — Supabase Schema
-- Run this in Supabase > SQL Editor
-- ============================================================

-- 1. profiles table (extends Supabase auth.users)
create table public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  email text not null,
  is_paid boolean not null default false,
  created_at timestamptz default now()
);

-- Auto-create a profile row when a user signs up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. subjects table
create table public.subjects (
  id serial primary key,
  name text not null,
  year text not null,        -- e.g. '1st Year'
  semester text not null,    -- e.g. 'Sem 5'
  created_at timestamptz default now()
);

-- 3. notes table
create table public.notes (
  id serial primary key,
  title text not null,
  unit text not null,        -- e.g. 'Unit 1'
  subject_id integer references public.subjects(id) on delete cascade,
  file_url text not null,    -- Supabase Storage public URL
  created_at timestamptz default now()
);

-- ============================================================
-- Row Level Security
-- ============================================================

alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.notes enable row level security;

-- profiles: users can only read their own row
create policy "Users read own profile"
  on public.profiles for select
  using (auth.uid() = id);

-- subjects: only paid users can read, admin can insert/update/delete
create policy "Paid users read subjects"
  on public.subjects for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_paid = true
    )
  );

create policy "Admin manage subjects"
  on public.subjects for all
  using (
    auth.jwt() ->> 'email' = 'your_admin_email@example.com'
  )
  with check (
    auth.jwt() ->> 'email' = 'your_admin_email@example.com'
  );

-- notes: only paid users can read, admin can insert/update/delete
create policy "Paid users read notes"
  on public.notes for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_paid = true
    )
  );

create policy "Admin manage notes"
  on public.notes for all
  using (
    auth.jwt() ->> 'email' = 'your_admin_email@example.com'
  )
  with check (
    auth.jwt() ->> 'email' = 'your_admin_email@example.com'
  );

-- ============================================================
-- Supabase Storage
-- ============================================================
-- 1. Go to Storage > Create bucket: "notes-pdfs"
-- 2. Set bucket to PRIVATE
-- 3. Add policy: allow read for authenticated users where is_paid = true
--    (handle this via signed URLs in the API route, see lib/supabase-admin.ts)

-- ============================================================
-- Sample data (optional, delete before production)
-- ============================================================
insert into public.subjects (name, year, semester) values
  ('Data Structures', '3rd Year', 'Sem 5'),
  ('DBMS', '3rd Year', 'Sem 5'),
  ('Computer Networks', '3rd Year', 'Sem 6'),
  ('Theory of Computation', '3rd Year', 'Sem 5');

insert into public.notes (title, unit, subject_id, file_url) values
  ('DS Unit 1 Notes', 'Unit 1', 1, 'https://YOUR_SUPABASE_URL/storage/v1/object/sign/notes-pdfs/ds-unit1.pdf'),
  ('DS Unit 2 Notes', 'Unit 2', 1, 'https://YOUR_SUPABASE_URL/storage/v1/object/sign/notes-pdfs/ds-unit2.pdf');
