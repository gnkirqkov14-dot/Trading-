/**
 * Отзиви от потребители.
 *
 * Два пътя към един и същ отзив:
 *  - бутон „Остави отзив“ (най-долу на сайта, в профила, в приложението);
 *  - въпрос при сваляне/изтриване на обява: „Беше ли ти полезна
 *    платформата за целта ти?“ (продажба, наем, наддаване, търсене).
 *    Не питаме дали е продал през нас.
 * И в двата случая: звездички 1–5 + едно изречение „какво да подобрим“.
 *
 * Публично се показват само отзиви от влезли потребители, с 4–5 звезди
 * и с написан текст, които админът не е скрил. Средната оценка и броят
 * се смятат от всички нескрити отзиви на влезли потребители (честно,
 * не само от доволните).
 *
 * Писането и четенето са само през RPC-та; таблицата е затворена.
 * Без външен ключ към auth.users и listings: триенето на профил или обява
 * не трябва да се спъва в отзива (при изтриване на обява отзивът остава).
 */

create table if not exists public.otzivi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  ime text check (ime is null or char_length(ime) <= 60),
  zvezdi smallint not null check (zvezdi between 1 and 5),
  tekst text check (tekst is null or char_length(tekst) <= 300),
  iztochnik text not null default 'sait'
    check (iztochnik in ('sait', 'prilozhenie', 'svalyane')),
  cel text check (cel is null or cel in ('prodazhba', 'naem', 'naddavane', 'tarsene')),
  polezna text check (polezna is null or polezna in ('da', 'otchasti', 'ne')),
  listing_id uuid,
  skrit boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists otzivi_created_idx on public.otzivi (created_at desc);
create index if not exists otzivi_user_idx on public.otzivi (user_id, created_at desc);

alter table public.otzivi enable row level security;

create policy otzivi_admin_chetene on public.otzivi
  for select to authenticated
  using ((select public.is_admin()));

revoke all on public.otzivi from anon, authenticated;
grant select on public.otzivi to authenticated;

/**
 * Записва отзив. Гост също може (но отзивът му не се показва публично).
 * Лимити срещу спам: влязъл до 5 на ден, гости общо до 200 на ден.
 * Един отзив на човек на обява при сваляне (повторно сваляне го обновява).
 */
create or replace function public.ostavi_otziv(
  p_zvezdi int,
  p_tekst text default null,
  p_iztochnik text default 'sait',
  p_cel text default null,
  p_polezna text default null,
  p_listing uuid default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_tekst text := nullif(btrim(coalesce(p_tekst, '')), '');
  v_ime text;
  v_broy int;
  v_id uuid;
begin
  if p_zvezdi is null or p_zvezdi < 1 or p_zvezdi > 5 then
    raise exception 'Избери от 1 до 5 звезди.';
  end if;
  if v_tekst is not null and char_length(v_tekst) > 300 then
    raise exception 'Текстът е твърде дълъг. Най-много 300 знака.';
  end if;
  if p_iztochnik not in ('sait', 'prilozhenie', 'svalyane') then
    raise exception 'Грешен източник.';
  end if;
  if p_cel is not null and p_cel not in ('prodazhba', 'naem', 'naddavane', 'tarsene') then
    raise exception 'Грешна цел.';
  end if;
  if p_polezna is not null and p_polezna not in ('da', 'otchasti', 'ne') then
    raise exception 'Грешен отговор.';
  end if;

  if uid is null then
    select count(*) into v_broy from public.otzivi
     where user_id is null and created_at > now() - interval '1 day';
    if v_broy >= 200 then
      raise exception 'Твърде много отзиви днес. Опитай пак утре.';
    end if;
    -- Гост не може да говори от името на обява.
    p_listing := null;
  else
    select count(*) into v_broy from public.otzivi
     where user_id = uid and created_at > now() - interval '1 day';
    if v_broy >= 5 then
      raise exception 'Вече остави няколко отзива днес. Благодарим!';
    end if;

    if p_listing is not null and not exists (
      select 1 from public.listings l where l.id = p_listing and l.user_id = uid
    ) then
      p_listing := null;
    end if;

    -- Показвано име: първото име + първа буква от фамилията („Иван П.“).
    select nullif(btrim(p.name), '') into v_ime from public.profiles p where p.id = uid;
    if v_ime is not null then
      v_ime := split_part(v_ime, ' ', 1)
        || case when split_part(v_ime, ' ', 2) <> ''
                then ' ' || left(split_part(v_ime, ' ', 2), 1) || '.'
                else '' end;
      v_ime := left(v_ime, 60);
    end if;

    if p_listing is not null then
      select id into v_id from public.otzivi
       where user_id = uid and listing_id = p_listing
       limit 1;
    end if;
  end if;

  if v_id is not null then
    update public.otzivi
       set zvezdi = p_zvezdi, tekst = v_tekst, cel = p_cel,
           polezna = p_polezna, ime = v_ime, created_at = now()
     where id = v_id;
    return v_id;
  end if;

  insert into public.otzivi
    (user_id, ime, zvezdi, tekst, iztochnik, cel, polezna, listing_id)
  values
    (uid, v_ime, p_zvezdi, v_tekst, p_iztochnik, p_cel, p_polezna, p_listing)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.ostavi_otziv(int, text, text, text, text, uuid) from public;
grant execute on function public.ostavi_otziv(int, text, text, text, text, uuid)
  to anon, authenticated;

/**
 * Публичните отзиви: { sredno, broy, otzivi: [{ ime, zvezdi, tekst, cel, data }] }.
 */
create or replace function public.otzivi_publichni(p_limit int default 12)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'sredno', (
      select round(avg(zvezdi)::numeric, 1) from public.otzivi
       where not skrit and user_id is not null
    ),
    'broy', (
      select count(*) from public.otzivi
       where not skrit and user_id is not null
    ),
    'otzivi', coalesce((
      select jsonb_agg(jsonb_build_object(
               'ime', coalesce(o.ime, 'Потребител'),
               'zvezdi', o.zvezdi,
               'tekst', o.tekst,
               'cel', o.cel,
               'data', o.created_at
             ) order by o.created_at desc)
        from (
          select * from public.otzivi
           where not skrit and user_id is not null
             and zvezdi >= 4 and tekst is not null
           order by created_at desc
           limit least(greatest(coalesce(p_limit, 12), 1), 100)
        ) o
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.otzivi_publichni(int) from public;
grant execute on function public.otzivi_publichni(int) to anon, authenticated;

/** Админът скрива/показва отзив. */
create or replace function public.admin_skriy_otziv(p_id uuid, p_skrit boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Само за админ.'; end if;
  update public.otzivi set skrit = coalesce(p_skrit, true) where id = p_id;
end;
$$;

revoke all on function public.admin_skriy_otziv(uuid, boolean) from public;
grant execute on function public.admin_skriy_otziv(uuid, boolean) to authenticated;
