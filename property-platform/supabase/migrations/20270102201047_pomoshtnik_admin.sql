-- Админ страница /admin/pomoshtnik: колко се ползва „Питай тук“.
-- 1) При всеки свободен въпрос пазим и колко милисекунди е отнел
--    отговорът, и анонимен знак за човека (хеш на профила, не самия
--    профил), за да се вижда колко РАЗЛИЧНИ хора питат.
-- 2) Отваряния на балончето: колко време е стояло отворено и колко
--    готови теми / свободни въпроса е имало. Пише само сървърът
--    (app/api/pomoshtnik/sesiya), браузърът няма достъп до таблицата.
-- 3) admin_pomoshtnik(p_ot, p_do): всичко за страницата, само за админ.

alter table public.pomoshtnik_vaprosi
  add column if not exists ms integer,
  add column if not exists chovek text;

create table if not exists public.pomoshtnik_sesii (
  id bigint generated always as identity primary key,
  koga timestamptz not null default now(),
  posetitel text not null,
  vlyazal boolean not null default false,
  admin boolean not null default false,
  sekundi integer not null,
  gotovi integer not null default 0,
  svobodni integer not null default 0
);
create index if not exists pomoshtnik_sesii_koga_idx on public.pomoshtnik_sesii (koga desc);
alter table public.pomoshtnik_sesii enable row level security;
revoke all on public.pomoshtnik_sesii from anon, authenticated;

-- Новата версия на записа: с време за отговор и знак за човека.
create or replace function public.pomoshtnik_ai_zapishi2(
  p_vapros text,
  p_otgovor text,
  p_rezultat text,
  p_vhod integer,
  p_izhod integer,
  p_usd numeric,
  p_ms integer,
  p_chovek text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_den date := (now() at time zone 'Europe/Sofia')::date;
begin
  if p_rezultat in ('ai', 'greshka') then
    insert into public.pomoshtnik_ai_razhod as r (den, vaprosi, tokeni_vhod, tokeni_izhod, razhod_usd)
    values (v_den, 1, coalesce(p_vhod, 0), coalesce(p_izhod, 0), coalesce(p_usd, 0))
    on conflict (den) do update set
      vaprosi = r.vaprosi + 1,
      tokeni_vhod = r.tokeni_vhod + excluded.tokeni_vhod,
      tokeni_izhod = r.tokeni_izhod + excluded.tokeni_izhod,
      razhod_usd = r.razhod_usd + excluded.razhod_usd;
  end if;

  insert into public.pomoshtnik_vaprosi (vapros, otgovor, rezultat, razhod_usd, ms, chovek)
  values (left(coalesce(p_vapros, ''), 500), left(p_otgovor, 2000), p_rezultat, coalesce(p_usd, 0),
          case when p_ms between 0 and 600000 then p_ms end,
          case when p_chovek ~ '^[0-9a-f]{16}$' then p_chovek end);

  if random() < 0.01 then
    delete from public.pomoshtnik_vaprosi where sazdaden < now() - interval '90 days';
  end if;
end;
$$;

-- Едно отваряне на балончето (при затваряне или напускане на страницата).
create or replace function public.pomoshtnik_zapishi_sesiya(
  p_posetitel text,
  p_vlyazal boolean,
  p_admin boolean,
  p_sekundi integer,
  p_gotovi integer,
  p_svobodni integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(p_posetitel, '') !~ '^[0-9a-f-]{8,40}$' or p_sekundi is null or p_sekundi < 1 then
    return;
  end if;
  -- Граници срещу пълнене.
  if (select count(*) from public.pomoshtnik_sesii
       where posetitel = p_posetitel and koga > now() - interval '1 day') >= 100
     or (select count(*) from public.pomoshtnik_sesii where koga > now() - interval '1 minute') >= 300 then
    return;
  end if;
  insert into public.pomoshtnik_sesii (posetitel, vlyazal, admin, sekundi, gotovi, svobodni)
  values (p_posetitel, coalesce(p_vlyazal, false), coalesce(p_admin, false),
          least(p_sekundi, 3600), least(greatest(coalesce(p_gotovi, 0), 0), 200),
          least(greatest(coalesce(p_svobodni, 0), 0), 200));
  if random() < 0.01 then
    delete from public.pomoshtnik_sesii where koga < now() - interval '180 days';
  end if;
end;
$$;

revoke all on function public.pomoshtnik_ai_zapishi2(text, text, text, integer, integer, numeric, integer, text) from public, anon, authenticated;
revoke all on function public.pomoshtnik_zapishi_sesiya(text, boolean, boolean, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.pomoshtnik_ai_zapishi2(text, text, text, integer, integer, numeric, integer, text) to service_role;
grant execute on function public.pomoshtnik_zapishi_sesiya(text, boolean, boolean, integer, integer, integer) to service_role;

-- Всичко за /admin/pomoshtnik за периода [p_ot, p_do). Само за админ.
create or replace function public.admin_pomoshtnik(p_ot timestamptz, p_do timestamptz default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_do timestamptz := coalesce(p_do, 'infinity'::timestamptz);
  v_den date := (now() at time zone 'Europe/Sofia')::date;
  rez jsonb;
begin
  if not exists (select 1 from public.profiles me where me.id = auth.uid() and me.is_admin) then
    raise exception 'not authorized';
  end if;

  with v as (
    select * from public.pomoshtnik_vaprosi where sazdaden >= p_ot and sazdaden < v_do
  ),
  s as (
    select * from public.pomoshtnik_sesii where koga >= p_ot and koga < v_do and not admin
  ),
  dni as (
    select (sazdaden at time zone 'Europe/Sofia')::date den,
           count(*) vaprosi,
           count(*) filter (where rezultat = 'ai') ai,
           count(*) filter (where rezultat in ('akaunt', 'ip')) limit_chovek,
           count(*) filter (where rezultat = 'tavan') tavan,
           count(*) filter (where rezultat = 'greshka') greshki,
           count(distinct chovek) hora,
           round(sum(razhod_usd), 4) razhod_usd,
           round(avg(ms) filter (where rezultat = 'ai')) sredno_ms
      from v group by 1
  ),
  sdni as (
    select (koga at time zone 'Europe/Sofia')::date den,
           count(*) otvaryaniya, count(distinct posetitel) hora,
           round(avg(sekundi)) sredno_sek, sum(gotovi) gotovi
      from s group by 1
  )
  select jsonb_build_object(
    'razhod_dnes', coalesce((select razhod_usd from public.pomoshtnik_ai_razhod where den = v_den), 0),
    'razhod_mesec', coalesce((select sum(razhod_usd) from public.pomoshtnik_ai_razhod
                               where den >= date_trunc('month', v_den)::date), 0),
    'ai_dnes', coalesce((select vaprosi from public.pomoshtnik_ai_razhod where den = v_den), 0),
    'max_chovek_dnes', coalesce((select max(broy) from public.pomoshtnik_ai_broy
                                  where den = v_den and kluch like 'u:%'), 0),
    'hora_dnes', (select count(*) from public.pomoshtnik_ai_broy where den = v_den and kluch like 'u:%'),
    'obshto', jsonb_build_object(
      'vaprosi', (select count(*) from v),
      'ai', (select count(*) from v where rezultat = 'ai'),
      'limit_chovek', (select count(*) from v where rezultat in ('akaunt', 'ip')),
      'tavan', (select count(*) from v where rezultat = 'tavan'),
      'greshki', (select count(*) from v where rezultat = 'greshka'),
      'hora', (select count(distinct chovek) from v),
      'razhod_usd', coalesce((select sum(razhod_usd) from v), 0),
      'sredno_ms', (select round(avg(ms)) from v where rezultat = 'ai'),
      'otvaryaniya', (select count(*) from s),
      'hora_otvorili', (select count(distinct posetitel) from s),
      'sredno_sek', (select round(avg(sekundi)) from s),
      'mediana_sek', (select round(percentile_cont(0.5) within group (order by sekundi)) from s),
      'gotovi', coalesce((select sum(gotovi) from s), 0),
      'vlyazli', (select count(*) from s where vlyazal)
    ),
    'dni', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.den desc) from (
        select coalesce(d.den, sd.den) den, coalesce(d.vaprosi, 0) vaprosi, coalesce(d.ai, 0) ai,
               coalesce(d.limit_chovek, 0) limit_chovek, coalesce(d.tavan, 0) tavan,
               coalesce(d.greshki, 0) greshki, coalesce(d.hora, 0) hora,
               coalesce(d.razhod_usd, 0) razhod_usd, d.sredno_ms,
               coalesce(sd.otvaryaniya, 0) otvaryaniya, coalesce(sd.hora, 0) hora_otvorili,
               sd.sredno_sek, coalesce(sd.gotovi, 0) gotovi
          from dni d full join sdni sd on sd.den = d.den
      ) x), '[]'::jsonb),
    'posledni', coalesce((
      select jsonb_agg(to_jsonb(y) order by y.sazdaden desc) from (
        select sazdaden, vapros, left(otgovor, 600) otgovor, rezultat, razhod_usd, ms
          from v order by sazdaden desc limit 50
      ) y), '[]'::jsonb)
  ) into rez;
  return rez;
end;
$$;

revoke all on function public.admin_pomoshtnik(timestamptz, timestamptz) from public;
grant execute on function public.admin_pomoshtnik(timestamptz, timestamptz) to authenticated;
