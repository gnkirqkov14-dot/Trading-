-- Помощникът (балончето долу вдясно): готовите отговори са безплатни и
-- не минават оттук. Само свободен въпрос без готов отговор, и то само от
-- ВЛЯЗЪЛ потребител, отива към евтин AI модел (app/api/pomoshtnik/route.ts)
-- и струва пари.
--
-- Спирачките за разхода (всички в една функция, броят се атомарно):
--   1) въпроси на профил на ден,
--   2) въпроси на IP на ден (по хеш, не самия адрес — GDPR),
--   3) дневен таван на разхода в долари за целия сайт,
--   4) месечен таван на разхода.
-- Стигне ли се таван, помощникът отговаря само с готовите отговори.
-- Плюс самите въпроси (без IP и без профил), за да се вижда какво питат
-- хората и кои готови отговори липсват.
--
-- Всичко е само за service_role (сървърът на сайта). Браузърът не може
-- нито да чете, нито да пише, нито да вика функциите.

create table if not exists public.pomoshtnik_ai_broy (
  kluch text not null,          -- 'u:<uuid>' или 'ip:<sha256>'
  den date not null,
  broy integer not null default 0,
  primary key (kluch, den)
);

create table if not exists public.pomoshtnik_ai_razhod (
  den date primary key,
  vaprosi integer not null default 0,
  tokeni_vhod bigint not null default 0,
  tokeni_izhod bigint not null default 0,
  razhod_usd numeric(12, 6) not null default 0
);

create table if not exists public.pomoshtnik_vaprosi (
  id bigint generated always as identity primary key,
  sazdaden timestamptz not null default now(),
  vapros text not null,
  otgovor text,
  -- 'ai' = отговори моделът; 'akaunt' / 'ip' / 'tavan' = спря лимит; 'greshka'
  rezultat text not null,
  razhod_usd numeric(12, 6) not null default 0
);

create index if not exists pomoshtnik_vaprosi_sazdaden_idx
  on public.pomoshtnik_vaprosi (sazdaden desc);

alter table public.pomoshtnik_ai_broy enable row level security;
alter table public.pomoshtnik_ai_razhod enable row level security;
alter table public.pomoshtnik_vaprosi enable row level security;
revoke all on public.pomoshtnik_ai_broy from anon, authenticated;
revoke all on public.pomoshtnik_ai_razhod from anon, authenticated;
revoke all on public.pomoshtnik_vaprosi from anon, authenticated;

-- Преди въпрос към модела. Връща 'ok', 'akaunt', 'ip' или 'tavan'.
create or replace function public.pomoshtnik_ai_mozhe_li(
  p_user uuid,
  p_ip text,
  p_na_akaunt integer,
  p_na_ip integer,
  p_tavan_den_usd numeric,
  p_tavan_mesec_usd numeric
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_den date := (now() at time zone 'Europe/Sofia')::date;
  v_den_razhod numeric;
  v_mesec_razhod numeric;
  v_akaunt integer;
  v_ip integer;
begin
  if p_user is null then
    raise exception 'invalid user';
  end if;
  if p_ip is null or p_ip !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid ip';
  end if;

  select coalesce(sum(razhod_usd) filter (where den = v_den), 0),
         coalesce(sum(razhod_usd), 0)
    into v_den_razhod, v_mesec_razhod
    from public.pomoshtnik_ai_razhod
   where den >= date_trunc('month', v_den)::date;

  if v_den_razhod >= p_tavan_den_usd or v_mesec_razhod >= p_tavan_mesec_usd then
    return 'tavan';
  end if;

  insert into public.pomoshtnik_ai_broy as b (kluch, den, broy)
  values ('u:' || p_user::text, v_den, 1)
  on conflict (kluch, den) do update set broy = b.broy + 1
  returning b.broy into v_akaunt;

  insert into public.pomoshtnik_ai_broy as b (kluch, den, broy)
  values ('ip:' || p_ip, v_den, 1)
  on conflict (kluch, den) do update set broy = b.broy + 1
  returning b.broy into v_ip;

  if random() < 0.02 then
    delete from public.pomoshtnik_ai_broy where den < v_den - 7;
  end if;

  if v_akaunt > p_na_akaunt then
    return 'akaunt';
  end if;
  if v_ip > p_na_ip then
    return 'ip';
  end if;
  return 'ok';
end;
$$;

-- След въпроса: записва разхода в деня и самия въпрос.
create or replace function public.pomoshtnik_ai_zapishi(
  p_vapros text,
  p_otgovor text,
  p_rezultat text,
  p_vhod integer,
  p_izhod integer,
  p_usd numeric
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

  insert into public.pomoshtnik_vaprosi (vapros, otgovor, rezultat, razhod_usd)
  values (left(coalesce(p_vapros, ''), 500), left(p_otgovor, 2000), p_rezultat, coalesce(p_usd, 0));

  -- Въпросите са свободен текст и може да съдържат лични данни: пазим ги 90 дни.
  if random() < 0.01 then
    delete from public.pomoshtnik_vaprosi where sazdaden < now() - interval '90 days';
  end if;
end;
$$;

revoke all on function public.pomoshtnik_ai_mozhe_li(uuid, text, integer, integer, numeric, numeric) from public, anon, authenticated;
revoke all on function public.pomoshtnik_ai_zapishi(text, text, text, integer, integer, numeric) from public, anon, authenticated;
grant execute on function public.pomoshtnik_ai_mozhe_li(uuid, text, integer, integer, numeric, numeric) to service_role;
grant execute on function public.pomoshtnik_ai_zapishi(text, text, text, integer, integer, numeric) to service_role;
