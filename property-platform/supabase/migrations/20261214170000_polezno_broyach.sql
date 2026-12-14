-- Броене за раздел „Полезно“ (/polezno) в /admin/statistika.
--
-- Посещенията на страниците вече се пишат в poseshteniya (общият брояч,
-- components/broyach.tsx). Тук се добавя само гледането на видеата:
-- пуснато, стигнато до 25 %, 50 %, 75 % и до края. Пише браузърът през
-- функцията polezno_video (без сървъра на сайта, както общия брояч).
-- Анонимно: същият случаен идентификатор на браузъра, без IP.
--
-- Само добавя: нова таблица и нови функции. Нищо старо не се пипа.

create table if not exists public.polezno_videa (
  id bigint generated always as identity primary key,
  posetitel text not null,
  user_id uuid,
  slug text not null,
  -- Къде е пуснато: "tema" (страницата на темата) или "biblioteka" (/polezno).
  mesto text not null,
  stapka text not null check (stapka in ('pusna', '25', '50', '75', 'kraj')),
  koga timestamptz not null default now()
);

create index if not exists polezno_videa_koga_idx on public.polezno_videa (koga desc);
create index if not exists polezno_videa_posetitel_idx on public.polezno_videa (posetitel, koga desc);

alter table public.polezno_videa enable row level security;
revoke all on public.polezno_videa from anon, authenticated;

create or replace function public.polezno_video(
  p_posetitel text, p_slug text, p_mesto text, p_stapka text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_posetitel text := left(coalesce(p_posetitel, ''), 40);
  v_slug text := left(coalesce(p_slug, ''), 80);
  v_mesto text := case when p_mesto = 'biblioteka' then 'biblioteka' else 'tema' end;
begin
  if length(v_posetitel) < 8
     or v_slug !~ '^[a-z0-9-]{2,80}$'
     or p_stapka not in ('pusna', '25', '50', '75', 'kraj') then
    return;
  end if;

  -- Същото видео, същата стъпка, същият човек в рамките на 30 минути: веднъж.
  if exists (select 1 from public.polezno_videa
              where posetitel = v_posetitel and slug = v_slug and stapka = p_stapka
                and koga > now() - interval '30 minutes') then
    return;
  end if;

  -- Граници срещу пълнене: до 200 записа на човек на ден, до 600 на минута общо.
  if (select count(*) from public.polezno_videa
       where posetitel = v_posetitel and koga > now() - interval '1 day') >= 200
     or (select count(*) from public.polezno_videa
          where koga > now() - interval '1 minute') >= 600 then
    return;
  end if;

  insert into public.polezno_videa (posetitel, user_id, slug, mesto, stapka)
  values (v_posetitel, auth.uid(), v_slug, v_mesto, p_stapka);
end;
$$;

revoke all on function public.polezno_video(text, text, text, text) from public;
grant execute on function public.polezno_video(text, text, text, text) to anon, authenticated;

-- Обобщение за /admin/statistika, блок „Полезно“. Периодът е [p_ot, p_do).
-- Не се броят: админите, тестовите профили (funiya_izklyucheni) и
-- браузърите, в които някога е бил влязъл такъв профил.
create or replace function public.admin_polezno(p_ot timestamptz, p_do timestamptz default null)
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
    union
    select v.posetitel from public.polezno_videa v
     where v.user_id in (select user_id from izkl)
  ),
  -- Страниците на раздела. slug: "" = /polezno, иначе частта след /polezno/.
  str as (
    select p.posetitel, p.sekundi, p.zapochna koga, p.iztochnik,
           coalesce(nullif(split_part(substr(p.pat, 10), '/', 1), ''), '') slug
      from public.poseshteniya p
     where (p.pat = '/polezno' or p.pat like '/polezno/%')
       and p.zapochna >= p_ot and p.zapochna < v_do
       and p.posetitel not in (select posetitel from izkl_br)
  ),
  vid as (
    select v.posetitel, v.slug, v.mesto, v.stapka, v.koga
      from public.polezno_videa v
     where v.koga >= p_ot and v.koga < v_do
       and (v.user_id is null or v.user_id not in (select user_id from izkl))
       and v.posetitel not in (select posetitel from izkl_br)
  ),
  po_str as (
    select slug, count(distinct posetitel) hora, count(*) pregledi,
           coalesce(round(avg(sekundi)), 0) sredno_sek
      from str group by slug
  ),
  po_vid as (
    select slug,
           count(distinct posetitel) filter (where stapka = 'pusna') pusnali,
           count(distinct posetitel) filter (where stapka = '50') polovina,
           count(distinct posetitel) filter (where stapka = 'kraj') kraj,
           count(distinct posetitel) filter (where stapka = 'pusna' and mesto = 'biblioteka') ot_biblioteka
      from vid group by slug
  )
  select jsonb_build_object(
    'obshto', jsonb_build_object(
      'hora', (select count(distinct posetitel) from str),
      'pregledi', (select count(*) from str),
      'gledali', (select count(distinct posetitel) from vid where stapka = 'pusna'),
      'pusknania', (select count(*) from vid where stapka = 'pusna'),
      'do_kraya', (select count(*) from vid where stapka = 'kraj')
    ),
    'temi', (select coalesce(jsonb_agg(t order by t.hora desc, t.pusnali desc), '[]') from (
        select coalesce(s.slug, v.slug) slug,
               coalesce(s.hora, 0) hora, coalesce(s.pregledi, 0) pregledi,
               coalesce(s.sredno_sek, 0) sredno_sek,
               coalesce(v.pusnali, 0) pusnali, coalesce(v.polovina, 0) polovina,
               coalesce(v.kraj, 0) kraj, coalesce(v.ot_biblioteka, 0) ot_biblioteka
          from po_str s full outer join po_vid v on v.slug = s.slug) t),
    'iztochnici', (select coalesce(jsonb_agg(i order by i.hora desc), '[]') from (
        select coalesce(nullif(iztochnik, ''), 'директно') iztochnik, count(distinct posetitel) hora
          from str group by 1 order by 2 desc limit 8) i),
    'dni', (select coalesce(jsonb_agg(d order by d.den desc), '[]') from (
        select den, sum(hora)::int hora, sum(gledali)::int gledali from (
          select (koga at time zone 'Europe/Sofia')::date den, count(distinct posetitel) hora, 0 gledali
            from str group by 1
          union all
          select (koga at time zone 'Europe/Sofia')::date, 0, count(distinct posetitel)
            from vid where stapka = 'pusna' group by 1) x
         group by den) d)
  ) into rez;
  return rez;
end;
$$;

revoke execute on function public.admin_polezno(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_polezno(timestamptz, timestamptz) to authenticated;
