-- Месечен абонамент през Stripe (29,90 €/месец).
--
-- САМО ДОБАВЯНЕ: нови колони, таблици и функция. Нищо не се трие и не се
-- сменя за живия сайт. Скриването на контактите е в отделна миграция
-- (20261206200000_kontakti_samo_za_abonati.sql), която тръгва чак със
-- сливането на PR-а.
--
-- Записите в тези таблици ги прави само сървърът със service role ключа
-- (уебхукът на Stripe и формите). Браузърът не може да пише в тях.

-- Клиентът в Stripe за всеки профил, за да не се прави нов при всяко плащане.
alter table public.profiles
  add column if not exists stripe_customer_id text unique;

-- Връзка на абонамента със Stripe.
alter table public.subscriptions
  add column if not exists stripe_subscription_id text unique,
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_price_id text,
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists subscriptions_user_id_idx
  on public.subscriptions (user_id);

-- Supabase по подразбиране дава на anon/authenticated INSERT, UPDATE,
-- DELETE и TRUNCATE върху таблицата. RLS ги спира, но пишещият тук е само
-- сървърът, затова правата се прибират изцяло (втора ключалка, ако някой
-- ден политика бъде добавена по погрешка). Четенето на собствения ред остава.
revoke insert, update, delete, truncate on public.subscriptions
  from anon, authenticated;

-- Всяко събитие от Stripe се обработва веднъж (Stripe праща повторно при
-- грешка или забавяне).
create table if not exists public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;
revoke all on public.stripe_events from anon, authenticated;

-- Изричното съгласие преди плащане: искам достъп веднага и знам, че губя
-- 14-дневното право на отказ, след като услугата е изцяло предоставена
-- (ЗЗП). Пази се кой, кога и с кой текст.
create table if not exists public.abonament_saglasie (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  koga timestamptz not null default now(),
  tekst text not null,
  versiya text not null,
  checkout_session_id text
);
create index if not exists abonament_saglasie_user_idx
  on public.abonament_saglasie (user_id);
alter table public.abonament_saglasie enable row level security;
revoke all on public.abonament_saglasie from anon, authenticated;

-- „Махнете контакта ми“: молби от собственици, които не искат телефонът
-- им да се показва.
create table if not exists public.mahni_kontakt_molbi (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  ime text,
  telefon text,
  email text,
  obyava text,
  belezhka text,
  user_id uuid references public.profiles (id) on delete set null,
  obraboteno_na timestamptz
);
alter table public.mahni_kontakt_molbi enable row level security;
revoke all on public.mahni_kontakt_molbi from anon, authenticated;

create policy "Админът чете молбите за махане на контакт"
  on public.mahni_kontakt_molbi for select
  to authenticated
  using (public.is_admin());
grant select on public.mahni_kontakt_molbi to authenticated;

-- Активен абонамент: статус active/trialing и периодът не е свършил.
-- Не се вика от браузъра: ползват я други функции и сървърът.
create or replace function public.ima_aktiven_abonament(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
     where s.user_id = p_user
       and s.status in ('active', 'trialing')
       and s.current_period_end > now()
  );
$$;
revoke execute on function public.ima_aktiven_abonament(uuid)
  from public, anon, authenticated;
