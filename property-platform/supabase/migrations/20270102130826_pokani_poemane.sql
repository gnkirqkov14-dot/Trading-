-- Лични покани за поемане на внесени обяви (от imot.bg).
-- Само админът прави покана за КОНКРЕТНИ обяви и я праща на човек, за
-- когото знае, че е собственикът. Няма публичен бутон „Това е моят
-- имот“, за да не може някой да си присвои чужда обява.
-- Линкът работи веднъж и изтича след 14 дни. Чете се и се пише само от
-- сървъра (service role), затова RLS е включен без правила.

create table if not exists public.pokani_poemane (
  token text primary key,
  listing_ids uuid[] not null,
  email text,
  telefon text,
  izpratena_ot uuid not null,
  created_at timestamptz not null default now(),
  izticha_na timestamptz not null default now() + interval '14 days',
  izpolzvana_na timestamptz,
  izpolzvana_ot uuid
);

alter table public.pokani_poemane enable row level security;

create index if not exists pokani_poemane_created_idx
  on public.pokani_poemane (created_at desc);
