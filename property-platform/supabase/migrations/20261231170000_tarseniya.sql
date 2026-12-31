-- 31.12.2026: обяви „Търся имот“.
--
-- Купувач (или наемател) казва какво търси и къде: вид сделка, вид имот,
-- населено място, квартали, бюджет (по желание) и изисквания. Собственик,
-- който се колебае дали да пусне имота си, вижда търсенето и се свързва
-- с купувача ПРЕЗ САЙТА.
--
-- Само добавя: две нови таблици и нови функции. Нищо съществуващо не се
-- пипа (обявите, съобщенията по обяви и правилата им остават същите).
--
-- Ключалката: телефонът на купувача и писането до него минават през
-- tarsene_otklyuchen(), която пита ima_aktiven_abonament(). Днес това значи
-- „влязъл е“ (20261218100000_dostap_bez_abonament.sql), т.е. безплатно за
-- всеки регистриран. Когато абонаментът се върне, ima_aktiven_abonament()
-- отново проверява абонамента и ключалката тръгва сама, без нова миграция.

-- 1) Търсенията ---------------------------------------------------------------
create table if not exists public.tarseniya (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  vid_sdelka public.listing_deal_type not null,
  vid_imot public.property_type not null,
  city_id uuid not null references public.cities (id),
  -- Празно = цялото населено място.
  kvartali uuid[] not null default '{}',
  budzhet_do numeric check (budzhet_do is null or budzhet_do > 0),
  plosht_ot numeric check (plosht_ot is null or plosht_ot > 0),
  stai_ot smallint check (stai_ot is null or stai_ot between 1 and 20),
  iziskvaniya text not null default ''
    check (char_length(iziskvaniya) <= 1500),
  status text not null default 'aktivno'
    check (status in ('aktivno', 'zatvoreno', 'skrito')),
  izticha_na timestamptz not null default now() + interval '60 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cardinality(kvartali) <= 10)
);

create index if not exists tarseniya_user_idx
  on public.tarseniya (user_id, created_at desc);
create index if not exists tarseniya_created_idx
  on public.tarseniya (created_at desc);
create index if not exists tarseniya_city_idx
  on public.tarseniya (city_id, created_at desc);

alter table public.tarseniya enable row level security;

-- Всеки чете, пише и трие само своите. Чуждите се виждат само през
-- tarseniya_spisak()/tarsene(), които не връщат кой е купувачът.
drop policy if exists "Своите търсения" on public.tarseniya;
create policy "Своите търсения" on public.tarseniya
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- Добавянето и промените са само през функциите по-долу (проверки, лимит).
revoke insert, update, delete on public.tarseniya from anon, authenticated;
grant select on public.tarseniya to authenticated;

-- 2) Разговорите по търсене ---------------------------------------------------
create table if not exists public.tarsene_saobshteniya (
  id uuid primary key default gen_random_uuid(),
  tarsene_id uuid not null references public.tarseniya (id) on delete cascade,
  from_user_id uuid not null references auth.users (id) on delete cascade,
  to_user_id uuid not null references auth.users (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists tarsene_saobshteniya_tarsene_idx
  on public.tarsene_saobshteniya (tarsene_id, created_at);
create index if not exists tarsene_saobshteniya_from_idx
  on public.tarsene_saobshteniya (from_user_id, created_at desc);
create index if not exists tarsene_saobshteniya_to_idx
  on public.tarsene_saobshteniya (to_user_id, created_at desc);

alter table public.tarsene_saobshteniya enable row level security;

drop policy if exists "Участниците четат" on public.tarsene_saobshteniya;
create policy "Участниците четат" on public.tarsene_saobshteniya
  for select to authenticated
  using ((select auth.uid()) in (from_user_id, to_user_id));

revoke insert, update, delete on public.tarsene_saobshteniya
  from anon, authenticated;
grant select on public.tarsene_saobshteniya to authenticated;

-- 3) Ключалката ---------------------------------------------------------------
create or replace function public.tarsene_otklyuchen(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null
     and (public.is_admin() or public.ima_aktiven_abonament(p_user));
$$;
revoke execute on function public.tarsene_otklyuchen(uuid)
  from public, anon;
grant execute on function public.tarsene_otklyuchen(uuid) to authenticated;

-- 4) Публикуване и промяна на свое търсене -----------------------------------
create or replace function public.zapazi_tarsene(
  p_id uuid,
  p_vid_sdelka public.listing_deal_type,
  p_vid_imot public.property_type,
  p_city uuid,
  p_kvartali uuid[],
  p_budzhet numeric,
  p_plosht numeric,
  p_stai smallint,
  p_iziskvaniya text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_id uuid;
  v_kv uuid[] := coalesce(p_kvartali, '{}');
  v_text text := btrim(coalesce(p_iziskvaniya, ''));
begin
  if uid is null then
    raise exception 'Влез в профила си, за да публикуваш търсене.';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = uid and p.phone is not null
  ) then
    raise exception 'Добави телефон в профила си, за да публикуваш търсене.';
  end if;
  if not exists (select 1 from public.cities c where c.id = p_city) then
    raise exception 'Избери населено място.';
  end if;
  if cardinality(v_kv) > 10 then
    raise exception 'Избери най-много 10 квартала.';
  end if;
  if exists (
    select 1 from unnest(v_kv) k
     where not exists (
       select 1 from public.neighborhoods n
        where n.id = k and n.city_id = p_city
     )
  ) then
    raise exception 'Кварталът не е от избраното населено място.';
  end if;
  if char_length(v_text) > 1500 then
    raise exception 'Изискванията са твърде дълги. Най-много 1500 знака.';
  end if;
  if p_budzhet is not null and p_budzhet <= 0 then
    raise exception 'Бюджетът трябва да е положително число.';
  end if;

  if p_id is null then
    if (select count(*) from public.tarseniya t
         where t.user_id = uid and t.status = 'aktivno'
           and t.izticha_na > now()) >= 5 then
      raise exception 'Може да имаш най-много 5 активни търсения.';
    end if;
    if (select count(*) from public.tarseniya t
         where t.user_id = uid
           and t.created_at > now() - interval '1 day') >= 10 then
      raise exception 'Публикува твърде много търсения днес. Опитай утре.';
    end if;

    insert into public.tarseniya (
      user_id, vid_sdelka, vid_imot, city_id, kvartali,
      budzhet_do, plosht_ot, stai_ot, iziskvaniya
    ) values (
      uid, p_vid_sdelka, p_vid_imot, p_city, v_kv,
      p_budzhet, p_plosht, p_stai, v_text
    ) returning id into v_id;
  else
    update public.tarseniya t set
      vid_sdelka = p_vid_sdelka,
      vid_imot = p_vid_imot,
      city_id = p_city,
      kvartali = v_kv,
      budzhet_do = p_budzhet,
      plosht_ot = p_plosht,
      stai_ot = p_stai,
      iziskvaniya = v_text,
      updated_at = now()
     where t.id = p_id and t.user_id = uid and t.status <> 'skrito'
    returning t.id into v_id;
    if v_id is null then
      raise exception 'Търсенето не е намерено.';
    end if;
  end if;

  return v_id;
end;
$$;
revoke execute on function public.zapazi_tarsene(
  uuid, public.listing_deal_type, public.property_type, uuid, uuid[],
  numeric, numeric, smallint, text
) from public, anon;
grant execute on function public.zapazi_tarsene(
  uuid, public.listing_deal_type, public.property_type, uuid, uuid[],
  numeric, numeric, smallint, text
) to authenticated;

-- Затвори („намерих“), поднови с 60 дни или изтрий свое търсене.
-- Админът може да скрие чуждо (p_deystvie = 'skriy').
create or replace function public.tarsene_deystvie(p_id uuid, p_deystvie text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Влез в профила си.'; end if;

  if p_deystvie = 'skriy' then
    if not public.is_admin() then raise exception 'Само за админа.'; end if;
    update public.tarseniya set status = 'skrito', updated_at = now()
     where id = p_id;
    return;
  end if;

  if p_deystvie = 'zatvori' then
    update public.tarseniya set status = 'zatvoreno', updated_at = now()
     where id = p_id and user_id = uid and status <> 'skrito';
  elsif p_deystvie = 'podnovi' then
    update public.tarseniya
       set status = 'aktivno', izticha_na = now() + interval '60 days',
           updated_at = now()
     where id = p_id and user_id = uid and status <> 'skrito';
  elsif p_deystvie = 'iztriy' then
    delete from public.tarseniya where id = p_id and user_id = uid;
  else
    raise exception 'Непознато действие.';
  end if;

  if not found then raise exception 'Търсенето не е намерено.'; end if;
end;
$$;
revoke execute on function public.tarsene_deystvie(uuid, text)
  from public, anon;
grant execute on function public.tarsene_deystvie(uuid, text) to authenticated;

-- 5) Четене на чужди търсения (само за влезли) -------------------------------
-- Връща търсенията без купувача (без user_id, име, телефон). „moe“ казва
-- дали е твое, за да не си предлагаш имот сам на себе си.
create or replace function public.tarseniya_spisak(
  p_city uuid default null,
  p_kvartal uuid default null,
  p_vid_sdelka public.listing_deal_type default null,
  p_vid_imot public.property_type default null,
  p_limit int default 60,
  p_offset int default 0
) returns table (
  id uuid,
  vid_sdelka public.listing_deal_type,
  vid_imot public.property_type,
  city_id uuid,
  grad text,
  oblast text,
  e_selo boolean,
  kvartali jsonb,
  budzhet_do numeric,
  plosht_ot numeric,
  stai_ot smallint,
  iziskvaniya text,
  created_at timestamptz,
  moe boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.vid_sdelka, t.vid_imot, t.city_id, c.name, c.region,
         c.is_village,
         coalesce((
           select jsonb_agg(jsonb_build_object('id', n.id, 'name', n.name)
                            order by n.name)
             from public.neighborhoods n where n.id = any (t.kvartali)
         ), '[]'::jsonb),
         t.budzhet_do, t.plosht_ot, t.stai_ot, t.iziskvaniya, t.created_at,
         t.user_id = auth.uid()
    from public.tarseniya t
    join public.cities c on c.id = t.city_id
   where auth.uid() is not null
     and t.status = 'aktivno' and t.izticha_na > now()
     and (p_city is null or t.city_id = p_city)
     and (p_kvartal is null or p_kvartal = any (t.kvartali)
          or (cardinality(t.kvartali) = 0 and t.city_id = (
                select n.city_id from public.neighborhoods n
                 where n.id = p_kvartal)))
     and (p_vid_sdelka is null or t.vid_sdelka = p_vid_sdelka)
     and (p_vid_imot is null or t.vid_imot = p_vid_imot)
   order by t.created_at desc
   limit least(greatest(coalesce(p_limit, 60), 1), 200)
  offset greatest(coalesce(p_offset, 0), 0);
$$;
revoke execute on function public.tarseniya_spisak(
  uuid, uuid, public.listing_deal_type, public.property_type, int, int
) from public, anon;
grant execute on function public.tarseniya_spisak(
  uuid, uuid, public.listing_deal_type, public.property_type, int, int
) to authenticated;

-- Едно търсене + контакт (телефон и име) само ако ключалката е отворена.
create or replace function public.tarsene(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  t public.tarseniya%rowtype;
  moe boolean;
  otkl boolean;
  v_tel text;
  v_ime text;
begin
  if uid is null then return null; end if;
  select * into t from public.tarseniya where id = p_id;
  if not found then return null; end if;

  moe := t.user_id = uid;
  if not moe and not public.is_admin()
     and (t.status <> 'aktivno' or t.izticha_na <= now()) then
    return null;
  end if;

  otkl := moe or public.tarsene_otklyuchen(uid);
  if otkl then
    select p.phone, p.name into v_tel, v_ime
      from public.profiles p where p.id = t.user_id;
  end if;

  return jsonb_build_object(
    'id', t.id,
    'vid_sdelka', t.vid_sdelka,
    'vid_imot', t.vid_imot,
    'city_id', t.city_id,
    'grad', (select c.name from public.cities c where c.id = t.city_id),
    'oblast', (select c.region from public.cities c where c.id = t.city_id),
    'e_selo', (select c.is_village from public.cities c where c.id = t.city_id),
    'kvartali', coalesce((
      select jsonb_agg(jsonb_build_object('id', n.id, 'name', n.name)
                       order by n.name)
        from public.neighborhoods n where n.id = any (t.kvartali)
    ), '[]'::jsonb),
    'kvartali_ids', to_jsonb(t.kvartali),
    'budzhet_do', t.budzhet_do,
    'plosht_ot', t.plosht_ot,
    'stai_ot', t.stai_ot,
    'iziskvaniya', t.iziskvaniya,
    'status', t.status,
    'izticha_na', t.izticha_na,
    'created_at', t.created_at,
    'moe', moe,
    'otklyuchen', otkl,
    'kupuvach_id', case when moe or otkl then t.user_id end,
    'telefon', v_tel,
    'ime', coalesce(nullif(btrim(v_ime), ''), case when otkl then 'Купувач' end)
  );
end;
$$;
revoke execute on function public.tarsene(uuid) from public, anon;
grant execute on function public.tarsene(uuid) to authenticated;

-- Брой активни търсения по населено място и квартал — за картата и за
-- „В Кършияка търсят 5“. Само бройки, без съдържание, затова се вижда и
-- от нерегистрирани (покана да се регистрират). Търсене без квартал се
-- брои на ниво населено място (kvartal_id = null).
create or replace function public.tarseniya_po_kvartali(
  p_city uuid default null
) returns table (
  city_id uuid,
  grad text,
  kvartal_id uuid,
  kvartal text,
  lat double precision,
  lng double precision,
  broy bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with a as (
    select t.city_id, k.kv
      from public.tarseniya t
      left join lateral unnest(
        case when cardinality(t.kvartali) = 0 then array[null::uuid]
             else t.kvartali end
      ) as k(kv) on true
     where t.status = 'aktivno' and t.izticha_na > now()
       and (p_city is null or t.city_id = p_city)
  )
  select a.city_id, c.name, a.kv, n.name,
         coalesce(n.lat, c.lat), coalesce(n.lng, c.lng), count(*)
    from a
    join public.cities c on c.id = a.city_id
    left join public.neighborhoods n on n.id = a.kv
   group by a.city_id, c.name, a.kv, n.name, n.lat, c.lat, n.lng, c.lng
   order by count(*) desc, c.name, n.name;
$$;
revoke execute on function public.tarseniya_po_kvartali(uuid) from public;
grant execute on function public.tarseniya_po_kvartali(uuid)
  to anon, authenticated;

-- 6) Писане по търсене ---------------------------------------------------------
-- Собственик на имот пише на купувача (само с отворена ключалка).
-- Купувачът отговаря само на хора, които вече са му писали по това търсене.
-- Връща дали това е първото съобщение от пишещия в разговора (за имейла).
create or replace function public.pishi_po_tarsene(
  p_tarsene uuid,
  p_do uuid,
  p_text text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  t public.tarseniya%rowtype;
  v_do uuid;
  v_text text := btrim(coalesce(p_text, ''));
  v_parvo boolean;
  v_chas int;
  v_den int;
  v_poluchateli int;
begin
  if uid is null then raise exception 'Влез в профила си.'; end if;
  if v_text = '' then
    raise exception 'Съобщението не може да е празно.';
  end if;
  if char_length(v_text) > 2000 then
    raise exception 'Съобщението е твърде дълго. Най-много 2000 знака.';
  end if;

  select * into t from public.tarseniya where id = p_tarsene;
  if not found then raise exception 'Търсенето не е намерено.'; end if;

  if t.user_id = uid then
    -- Купувачът отговаря.
    v_do := p_do;
    if v_do is null or not exists (
      select 1 from public.tarsene_saobshteniya m
       where m.tarsene_id = t.id and m.from_user_id = v_do
         and m.to_user_id = uid
    ) then
      raise exception 'Можеш да отговаряш само на хора, които са ти писали.';
    end if;
  else
    v_do := t.user_id;
    if t.status <> 'aktivno' or t.izticha_na <= now() then
      raise exception 'Това търсене вече не е активно.';
    end if;
    if not exists (
      select 1 from public.profiles p where p.id = uid and p.phone is not null
    ) then
      raise exception 'Добави телефон в профила си, за да пишеш.';
    end if;
    if not public.tarsene_otklyuchen(uid) then
      raise exception 'Писането до купувача се отключва с абонамент.';
    end if;
  end if;

  if not public.is_admin() then
    select count(*) filter (where m.created_at > now() - interval '1 hour'),
           count(*),
           count(distinct m.to_user_id)
      into v_chas, v_den, v_poluchateli
      from public.tarsene_saobshteniya m
     where m.from_user_id = uid
       and m.created_at > now() - interval '1 day';
    if v_chas >= 40 or v_den >= 120 then
      raise exception 'Изпрати твърде много съобщения. Опитай пак по-късно.';
    end if;
    if v_poluchateli >= 20 and not exists (
      select 1 from public.tarsene_saobshteniya m
       where m.from_user_id = uid and m.to_user_id = v_do
         and m.created_at > now() - interval '1 day'
    ) then
      raise exception 'Писа на твърде много хора днес. Опитай пак утре.';
    end if;
  end if;

  v_parvo := not exists (
    select 1 from public.tarsene_saobshteniya m
     where m.tarsene_id = t.id and m.from_user_id = uid and m.to_user_id = v_do
  );

  insert into public.tarsene_saobshteniya
    (tarsene_id, from_user_id, to_user_id, content)
  values (t.id, uid, v_do, v_text);

  return jsonb_build_object('do', v_do, 'parvo', v_parvo);
end;
$$;
revoke execute on function public.pishi_po_tarsene(uuid, uuid, text)
  from public, anon;
grant execute on function public.pishi_po_tarsene(uuid, uuid, text)
  to authenticated;
