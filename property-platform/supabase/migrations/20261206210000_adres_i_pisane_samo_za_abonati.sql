-- Точният адрес (и мястото на картата) и писането до собственика — само
-- за абонати. Собственикът и админът виждат и пишат както досега.
--
-- Нищо не се трие: две функции се заменят. Тръгва към живата база със
-- сливането (workflow-ът „Supabase migrations“).

-- 1) Адресът и координатите. Описанието остава за всеки регистриран.
create or replace function public.obyava_kontakti(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  uid uuid := auth.uid();
  l public.listings%rowtype;
  svoya boolean;
  abonat boolean;
  v_chas integer;
  v_den integer;
begin
  if uid is null then return null; end if;

  select * into l from public.listings where id = p_id;
  if not found then return null; end if;

  svoya := l.user_id = uid or public.is_admin();

  if not svoya then
    if l.status not in ('active', 'expired') then return null; end if;
    if not exists (
      select 1 from public.profiles p where p.id = uid and p.phone is not null
    ) then
      return null;
    end if;

    delete from public.kontakt_pregledi
     where user_id = uid and koga < now() - interval '1 day';

    -- Повторно отваряне на същата обява в рамките на денонощието е безплатно.
    if not exists (
      select 1 from public.kontakt_pregledi
       where user_id = uid and listing_id = p_id
    ) then
      select count(*) filter (where koga > now() - interval '1 hour'), count(*)
        into v_chas, v_den
        from public.kontakt_pregledi where user_id = uid;

      if v_chas >= 40 or v_den >= 120 then
        return jsonb_build_object('limit', true);
      end if;

      insert into public.kontakt_pregledi (user_id, listing_id)
      values (uid, p_id);
    end if;
  end if;

  abonat := svoya or public.ima_aktiven_abonament(uid);

  return jsonb_build_object(
    'description', l.description,
    'address', case when abonat then l.address end,
    'phone', case when svoya then l.phone end,
    'lat', case when abonat then l.lat end,
    'lng', case when abonat then l.lng end
  );
end;
$function$;

-- 2) Съобщенията. Купувач пише на собственик само с активен абонамент.
--    Собственикът отговаря без абонамент; старите разговори се четат.
create or replace function public.saobshtenie_pravila()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  uid uuid := auth.uid();
  sobstvenik uuid;
  v_chas int;
  v_den int;
  v_poluchateli int;
begin
  if uid is null or public.is_admin() then
    return new;
  end if;

  new.content := btrim(new.content);
  if new.content = '' then
    raise exception 'Съобщението не може да е празно.';
  end if;
  if char_length(new.content) > 2000 then
    raise exception 'Съобщението е твърде дълго. Най-много 2000 знака.';
  end if;
  if new.from_user_id = new.to_user_id then
    raise exception 'Не можеш да пишеш сам на себе си.';
  end if;

  select l.user_id into sobstvenik
    from public.listings l where l.id = new.listing_id;
  if sobstvenik is null then
    raise exception 'Обявата не е намерена.';
  end if;

  -- Внесените обяви се водят на админа. Съобщение по тях стига до него,
  -- не до истинския собственик, затова там се звъни на телефона.
  if sobstvenik = new.to_user_id and exists (
    select 1 from public.profiles p where p.id = sobstvenik and p.is_admin
  ) then
    raise exception 'По тази обява се обади на телефона в нея.';
  end if;

  if sobstvenik = new.from_user_id then
    -- Собственикът отговаря: другият трябва вече да му е писал за тази обява.
    if not exists (
      select 1 from public.messages m
       where m.listing_id = new.listing_id
         and m.from_user_id = new.to_user_id
         and m.to_user_id = new.from_user_id
    ) then
      raise exception 'Можеш да отговаряш само на хора, които са ти писали.';
    end if;
  elsif sobstvenik <> new.to_user_id then
    raise exception 'Съобщението трябва да е до собственика на обявата.';
  elsif not public.ima_aktiven_abonament(uid) then
    raise exception 'Писането на собственика е само за абонати.';
  end if;

  select count(*) filter (where created_at > now() - interval '1 hour'),
         count(*),
         count(distinct to_user_id)
    into v_chas, v_den, v_poluchateli
    from public.messages
   where from_user_id = new.from_user_id
     and created_at > now() - interval '1 day';

  if v_chas >= 60 or v_den >= 200 then
    raise exception 'Изпрати твърде много съобщения. Опитай пак по-късно.';
  end if;
  if v_poluchateli >= 30 and not exists (
    select 1 from public.messages m
     where m.from_user_id = new.from_user_id
       and m.to_user_id = new.to_user_id
       and m.created_at > now() - interval '1 day'
  ) then
    raise exception 'Писа на твърде много хора днес. Опитай пак утре.';
  end if;

  return new;
end;
$function$;
