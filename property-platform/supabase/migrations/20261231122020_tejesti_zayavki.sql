-- Тестови заявки за проверка на тежести ("Провери имот лесно", само админ).
-- rezultat е кратък текст без лични данни (без имена, ЕГН, адреси).
create table if not exists public.tejesti_zayavki (
  id uuid primary key default gen_random_uuid(),
  cadnum text not null check (cadnum ~ '^\d{5}(\.\d{1,4}){2,4}$'),
  status text not null default 'chaka' check (status in ('chaka', 'gotovo', 'otkaz')),
  rezultat text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  gotovo_at timestamptz
);
create index if not exists tejesti_zayavki_cadnum_idx on public.tejesti_zayavki (cadnum, created_at desc);
alter table public.tejesti_zayavki enable row level security;
revoke all on public.tejesti_zayavki from anon;
create policy "Admin reads tejesti" on public.tejesti_zayavki for select to authenticated using (public.is_admin());
create policy "Admin adds tejesti" on public.tejesti_zayavki for insert to authenticated with check (public.is_admin());
create policy "Admin updates tejesti" on public.tejesti_zayavki for update to authenticated using (public.is_admin()) with check (public.is_admin());
