-- جدول الواجبات الشهرية (monthly_dues) لمجمع ديار الرحمة
-- شغّل هذا الملف داخل Supabase SQL Editor لتفعيل قسم "الواجبات الشهرية"

create table if not exists public.monthly_dues (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid references auth.users(id) on delete set null,
  resident_name text not null,
  building text,
  apartment text not null,
  billing_month text not null check (billing_month ~ '^\d{4}-\d{2}$'),
  amount_due numeric(10,2) not null default 0 check (amount_due >= 0),
  amount_paid numeric(10,2) not null default 0 check (amount_paid >= 0),
  status text not null default 'unpaid' check (status in ('paid','partial','unpaid','overdue')),
  due_date date,
  paid_date date,
  notes text,
  document_id uuid references public.documents(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_monthly_dues_month on public.monthly_dues (billing_month desc);
create index if not exists idx_monthly_dues_status on public.monthly_dues (status);

alter table public.monthly_dues enable row level security;

-- السكان المسجلون يمكنهم مشاهدة الواجبات المنشورة، أو يمكنك تقييدها بسجل الساكن فقط عند ربط resident_id
drop policy if exists "Residents can view monthly dues" on public.monthly_dues;
create policy "Residents can view monthly dues"
  on public.monthly_dues for select
  to authenticated
  using (true);

-- الإدارة والمكلفون فقط يمكنهم الإضافة والتعديل
drop policy if exists "Staff can insert monthly dues" on public.monthly_dues;
create policy "Staff can insert monthly dues"
  on public.monthly_dues for insert
  to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('staff','admin')
    )
  );

drop policy if exists "Staff can update monthly dues" on public.monthly_dues;
create policy "Staff can update monthly dues"
  on public.monthly_dues for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('staff','admin')
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('staff','admin')
    )
  );
