-- Екран „Новости“ в админа (/admin/novosti): известия за предложенията
-- за цена и „Търся имот“ (кой на кого) и дали новите функции се ползват.
--
-- Посещенията и времето на страниците вече се пишат в poseshteniya.
-- Тук се добавят само действията вътре във функциите, които не оставят
-- следа другаде: отворена форма „Предложи цена“, сметната оценка,
-- ползван калкулатор, търсачка, обиколка с подсказки.
-- Анонимно: същият случаен идентификатор на браузъра, без IP.
--
-- Само добавя: нова таблица и нови функции. Нищо старо не се пипа.

create table if not exists public.funkcii_sabitiya (
  id bigint generated always as identity primary key,
  posetitel text not null,
  user_id uuid,
  funkciya text not null,
  deystvie text not null,
  detayl text,
  koga timestamptz not null default now()
);

create index if not exists funkcii_sabitiya_koga_idx on public.funkcii_sabitiya (koga desc);
create index if not exists funkcii_sabitiya_posetitel_idx on public.funkcii_sabitiya (posetitel, koga desc);

alter table public.funkcii_sabitiya enable row level security;
revoke all on public.funkcii_sabitiya from anon, authenticated;

create or replace function public.zapishi_sabitie(
  p_posetitel text, p_funkciya text, p_deystvie text, p_detayl text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_posetitel text := left(coalesce(p_posetitel, ''), 40);
  v_detayl text := nullif(left(coalesce(p_detayl, ''), 60), '');
begin
  if length(v_posetitel) < 8
     or p_funkciya not in ('predlozhi-cena', 'ocenka', 'nasledstvo', 'proverka',
                           'tarsachka', 'tur', 'tarsya-imot', 'karta', 'ceni')
     or coalesce(p_deystvie, '') !~ '^[a-z-]{2,30}$'
     or (v_detayl is not null and v_detayl !~ '^[a-z0-9/-]{1,60}$') then
    return;
  end if;

  -- Админът не е потребител.
  if exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    return;
  end if;

  -- Същото действие от същия човек в рамките на 10 минути: веднъж.
  if exists (select 1 from public.funkcii_sabitiya
              where posetitel = v_posetitel and funkciya = p_funkciya
                and deystvie = p_deystvie and detayl is not distinct from v_detayl
                and koga > now() - interval '10 minutes') then
    return;
  end if;

  -- Граници срещу пълнене: до 300 записа на човек на ден, до 600 на минута общо.
  if (select count(*) from public.funkcii_sabitiya
       where posetitel = v_posetitel and koga > now() - interval '1 day') >= 300
     or (select count(*) from public.funkcii_sabitiya
          where koga > now() - interval '1 minute') >= 600 then
    return;
  end if;

  insert into public.funkcii_sabitiya (posetitel, user_id, funkciya, deystvie, detayl)
  values (v_posetitel, auth.uid(), p_funkciya, p_deystvie, v_detayl);
end;
$$;

revoke all on function public.zapishi_sabitie(text, text, text, text) from public;
grant execute on function public.zapishi_sabitie(text, text, text, text) to anon, authenticated;

-- Ползване на новите функции за периода [p_ot, p_do).
-- Не се броят админите, тестовите профили (funiya_izklyucheni) и
-- браузърите, в които някога е бил влязъл такъв профил.
create or replace function public.admin_novosti(p_ot timestamptz, p_do timestamptz default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_do timestamptz := coalesce(p_do, 'infinity'::timestamptz);
  rez jsonb;
begin
  if not exists (select 1 from public.profiles me where me.id = auth.uid() and me.is_admin) then
    raise exception 'not authorized';
  end if;

  with izkl as (
    select id user_id from public.profiles where is_admin
    union select user_id from public.funiya_izklyucheni
  ),
  izkl_br as (
    select s.posetitel from public.abonament_stapki s
     where s.posetitel is not null and s.user_id in (select user_id from izkl)
    union select v.posetitel from public.polezno_videa v where v.user_id in (select user_id from izkl)
    union select f.posetitel from public.funkcii_sabitiya f where f.user_id in (select user_id from izkl)
  ),
  str as (
    select p.posetitel, p.sekundi,
           case
             when p.pat = '/karta' or p.pat like '/karta/%' then 'karta'
             when p.pat = '/tarsya-imot' or p.pat like '/tarsya-imot/%' then 'tarsya-imot'
             when p.pat = '/ocenka-na-imot' then 'ocenka'
             when p.pat = '/ceni' or p.pat like '/ceni/%' then 'ceni'
             when p.pat = '/proverka-na-imot' then 'proverka'
             when p.pat = '/polezno/kalkulator-nasledstvo' then 'nasledstvo'
             when p.pat = '/kak-raboti' then 'kak-raboti'
             when p.pat = '/dashboard/predlozheniya' then 'predlozheniya'
             when p.pat like '/listings/%' then 'obyavi'
           end kluch
      from public.poseshteniya p
     where p.zapochna >= p_ot and p.zapochna < v_do
       and (p.pat in ('/karta', '/tarsya-imot', '/ocenka-na-imot', '/ceni', '/proverka-na-imot',
                      '/polezno/kalkulator-nasledstvo', '/kak-raboti', '/dashboard/predlozheniya')
            or p.pat like '/karta/%' or p.pat like '/tarsya-imot/%' or p.pat like '/ceni/%'
            or p.pat like '/listings/%')
       and p.posetitel not in (select posetitel from izkl_br)
  ),
  po_str as (
    select kluch, count(distinct posetitel) hora, count(*) pregledi,
           coalesce(round(avg(sekundi)), 0) sredno_sek,
           coalesce(round(percentile_cont(0.5) within group (order by sekundi)), 0) mediana_sek
      from str where kluch is not null group by kluch
  ),
  sab as (
    select f.funkciya, f.deystvie, f.detayl, count(*) broy, count(distinct f.posetitel) hora
      from public.funkcii_sabitiya f
     where f.koga >= p_ot and f.koga < v_do
       and (f.user_id is null or f.user_id not in (select user_id from izkl))
       and f.posetitel not in (select posetitel from izkl_br)
     group by 1, 2, 3
  ),
  pr as (
    select * from public.predlozheniya_cena c
     where c.created_at >= p_ot and c.created_at < v_do
       and c.ot_user_id not in (select user_id from izkl)
  ),
  ts as (
    select * from public.tarseniya t
     where t.created_at >= p_ot and t.created_at < v_do
       and t.user_id not in (select user_id from izkl)
  )
  select jsonb_build_object(
    'stranici', coalesce((select jsonb_agg(to_jsonb(po_str)) from po_str), '[]'::jsonb),
    'sabitiya', coalesce((select jsonb_agg(to_jsonb(sab)) from sab), '[]'::jsonb),
    'predlozheniya', jsonb_build_object(
      'obshto', (select count(*) from pr),
      'kupuvachi', (select count(distinct ot_user_id) from pr),
      'obyavi', (select count(distinct listing_id) from pr),
      'novi', (select count(*) from pr where status = 'novo'),
      'prieti', (select count(*) from pr where status = 'prieto'),
      'otkazani', (select count(*) from pr where status = 'otkazano'),
      'ottegleni', (select count(*) from pr where status = 'ottegleno')
    ),
    'tarseniya', jsonb_build_object(
      'novi', (select count(*) from ts),
      'hora', (select count(distinct user_id) from ts),
      'aktivni_sega', (select count(*) from public.tarseniya t
                        where t.status = 'aktivno' and t.izticha_na > now()
                          and t.user_id not in (select user_id from izkl)),
      'saobshteniya', (select count(*) from public.tarsene_saobshteniya m
                        where m.created_at >= p_ot and m.created_at < v_do
                          and m.from_user_id not in (select user_id from izkl))
    )
  ) into rez;

  return rez;
end;
$$;

revoke all on function public.admin_novosti(timestamptz, timestamptz) from public;
grant execute on function public.admin_novosti(timestamptz, timestamptz) to authenticated;

-- Известията: последните предложения за цена, нови търсения и съобщения
-- по търсенията — кой на кого, най-новите отгоре. Тестовите профили се
-- показват, но са отбелязани (test = true), за да се вижда и проверката.
create or replace function public.admin_izvestiya(p_limit int default 60)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_limit int := least(greatest(coalesce(p_limit, 60), 1), 200);
  rez jsonb;
begin
  if not exists (select 1 from public.profiles me where me.id = auth.uid() and me.is_admin) then
    raise exception 'not authorized';
  end if;

  with izkl as (
    select id user_id from public.profiles where is_admin
    union select user_id from public.funiya_izklyucheni
  ),
  vsichki as (
    (select 'predlozhenie'::text vid, c.created_at koga, c.id,
            c.ot_user_id ot_id, ko.name ot_ime, ko.phone ot_telefon,
            c.sobstvenik_id do_id, so.name do_ime, so.phone do_telefon, coalesce(so.is_admin, false) do_admin,
            c.listing_id, l.title zaglavie, l.price iskana_cena, l.source_url is not null vnesena,
            c.cena, c.zabelezhka tekst, c.status, c.otgovoreno_na,
            null::text grad, null::text kvartali,
            c.ot_user_id in (select user_id from izkl) test
       from public.predlozheniya_cena c
       left join public.profiles ko on ko.id = c.ot_user_id
       left join public.profiles so on so.id = c.sobstvenik_id
       left join public.listings l on l.id = c.listing_id
      order by c.created_at desc limit v_limit)
    union all
    (select 'tarsene', t.created_at, t.id,
            t.user_id, u.name, u.phone,
            null, null, null, false,
            null, null, null, null,
            t.budzhet_do, t.iziskvaniya, t.status, null,
            ci.name,
            (select string_agg(n.name, ', ') from public.neighborhoods n where n.id = any(t.kvartali)),
            t.user_id in (select user_id from izkl)
       from public.tarseniya t
       left join public.profiles u on u.id = t.user_id
       left join public.cities ci on ci.id = t.city_id
      where t.status <> 'iztrito'
      order by t.created_at desc limit v_limit)
    union all
    (select 'tarsene-saobshtenie', m.created_at, m.id,
            m.from_user_id, fu.name, fu.phone,
            m.to_user_id, tu.name, tu.phone, false,
            null, null, null, null,
            null, left(m.content, 200), null, null,
            null, null,
            m.from_user_id in (select user_id from izkl)
       from public.tarsene_saobshteniya m
       left join public.profiles fu on fu.id = m.from_user_id
       left join public.profiles tu on tu.id = m.to_user_id
      order by m.created_at desc limit v_limit)
  )
  select coalesce(jsonb_agg(to_jsonb(x) order by x.koga desc), '[]'::jsonb) into rez
    from (select * from vsichki order by koga desc limit v_limit) x;

  return rez;
end;
$$;

revoke all on function public.admin_izvestiya(int) from public;
grant execute on function public.admin_izvestiya(int) to authenticated;
