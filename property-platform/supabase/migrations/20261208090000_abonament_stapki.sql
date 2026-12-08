-- Пътят към абонамента: всяка стъпка от „видя кутията“ до „плати“.
--
-- САМО ДОБАВЯНЕ: нова таблица, таблица за изключени тестови профили и
-- функция за админ страницата. Нищо съществуващо не се пипа.
--
-- Пише само сървърът със service role ключа (/api/funiya, действието за
-- плащане и уебхукът на Stripe). Браузърът няма права нито да пише, нито
-- да чете; админът чете обобщението през admin_funiya().

create table if not exists public.abonament_stapki (
  id uuid primary key default gen_random_uuid(),
  koga timestamptz not null default now(),
  stapka text not null check (stapka in (
    'vidya_kutiya', 'klik_kutiya', 'klik_menu', 'otvori_abonament',
    'nujna_registraciya', 'registriran_ot_abonament', 'natisna_plati',
    'varna_se_bez_plashtane', 'iztekla_bez_plashtane', 'otkazana_karta',
    'platil'
  )),
  posetitel text,
  user_id uuid,
  listing_id uuid,
  iztochnik text,
  checkout_session_id text
);

create index if not exists abonament_stapki_koga_idx
  on public.abonament_stapki (koga desc);
create index if not exists abonament_stapki_dedupe_idx
  on public.abonament_stapki (stapka, posetitel, koga desc);

alter table public.abonament_stapki enable row level security;
revoke all on public.abonament_stapki from anon, authenticated;

-- Тестовите профили на собственика (не се броят в пътя). Попълва се ръчно.
create table if not exists public.funiya_izklyucheni (
  user_id uuid primary key,
  belezhka text
);
alter table public.funiya_izklyucheni enable row level security;
revoke all on public.funiya_izklyucheni from anon, authenticated;

-- Обобщение за /admin/statistika. p_ot е началото на периода.
-- Уникален човек = идентификаторът на браузъра, иначе профилът, иначе
-- плащането в Stripe. За дните преди новото броене (преди първия запис
-- в abonament_stapki) „отворили /abonament“ идва от poseshteniya,
-- „натиснали Плати“ от abonament_saglasie, а „платили“ от subscriptions.
create or replace function public.admin_funiya(p_ot timestamptz)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  nachalo timestamptz;
  rez jsonb;
begin
  if not exists (select 1 from public.profiles me where me.id = auth.uid() and me.is_admin) then
    raise exception 'not authorized';
  end if;

  select coalesce(min(koga), now()) into nachalo from public.abonament_stapki;

  with izkl as (
    select id user_id from public.profiles where is_admin
    union select user_id from public.funiya_izklyucheni
  ),
  -- Браузъри, в които е бил влязъл изключен профил.
  izkl_br as (
    select distinct s.posetitel from public.abonament_stapki s
     where s.posetitel is not null and s.user_id in (select user_id from izkl)
  ),
  novi as (
    select s.stapka,
           coalesce(s.posetitel, 'u:' || s.user_id::text, 'c:' || s.checkout_session_id) chovek,
           s.koga
      from public.abonament_stapki s
     where s.koga >= p_ot
       and (s.user_id is null or s.user_id not in (select user_id from izkl))
       and (s.posetitel is null or s.posetitel not in (select posetitel from izkl_br))
  ),
  stari as (
    select 'otvori_abonament' stapka, v.posetitel chovek, v.zapochna koga
      from public.poseshteniya v
     where v.pat = '/abonament' and v.zapochna >= p_ot and v.zapochna < nachalo
    union all
    select 'natisna_plati', 'u:' || g.user_id::text, g.koga
      from public.abonament_saglasie g
     where g.koga >= p_ot and g.koga < nachalo
       and g.user_id not in (select user_id from izkl)
    union all
    select 'platil', 'u:' || b.user_id::text, b.created_at
      from public.subscriptions b
     where b.stripe_subscription_id is not null
       and b.created_at >= p_ot and b.created_at < nachalo
       and b.user_id not in (select user_id from izkl)
  ),
  vsichki as (
    select stapka, chovek, koga, false star from novi
    union all select stapka, chovek, koga, true from stari
  )
  select jsonb_build_object(
    'nachalo', nachalo,
    'stapki', (select coalesce(jsonb_object_agg(stapka, hora), '{}') from (
        select stapka, count(distinct chovek) hora from vsichki group by stapka) t),
    'dni', (select coalesce(jsonb_agg(d order by d.den desc), '[]') from (
        select den, jsonb_object_agg(stapka, hora) stapki, bool_or(star) star
          from (select (koga at time zone 'Europe/Sofia')::date den, stapka,
                       count(distinct chovek) hora, bool_or(star) star
                  from vsichki group by 1, 2) x
         group by den) d)
  ) into rez;
  return rez;
end;
$$;

revoke execute on function public.admin_funiya(timestamptz) from public, anon;
grant execute on function public.admin_funiya(timestamptz) to authenticated;
