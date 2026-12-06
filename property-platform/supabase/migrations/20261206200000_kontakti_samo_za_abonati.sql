-- Контактите на собственика (телефон, име) само за абонати.
--
-- ⚠️ Тази миграция тръгва към живата база със сливането на PR-а
-- (workflow-ът „Supabase migrations“). От този момент всеки без активен
-- абонамент спира да вижда телефона и името на собственика. Сливай чак
-- след теста на preview-то и след смяната на live ключовете в Stripe.
--
-- Нищо не се трие: функциите се заменят, правата се стесняват.
-- Изключения, които винаги виждат: самият собственик и админът.

-- 1) Телефонът. Чете се само от сървъра (иска тайния низ), но и тук се
--    проверява абонаментът, за да не зависи защитата само от кода.
create or replace function public.obyava_telefon(p_id uuid, p_secret text)
returns text
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  v_taen text;
  v_tel text;
  v_sobstvenik uuid;
begin
  if uid is null then return null; end if;

  select value into v_taen from private.settings where key = 'reminders_secret';
  if v_taen is null or p_secret is null or p_secret <> v_taen then
    raise exception 'forbidden';
  end if;

  select l.phone, l.user_id into v_tel, v_sobstvenik
    from public.listings l where l.id = p_id;
  if not found then return null; end if;

  if v_sobstvenik = uid or public.is_admin() then return v_tel; end if;

  -- Чужда обява: само с активен абонамент...
  if not public.ima_aktiven_abonament(uid) then return null; end if;

  -- ...и само ако контактите ѝ вече са отворени през obyava_kontakti,
  -- която пази лимита на профил и записва прегледа.
  if exists (
    select 1 from public.kontakt_pregledi k
     where k.user_id = uid and k.listing_id = p_id
       and k.koga > now() - interval '1 day'
  ) then
    return v_tel;
  end if;

  return null;
end;
$function$;

-- 2) Името на чужд профил. Досега всеки (и нелогнат) можеше да го прочете.
--    Вече: себе си, админ, абонат, или човек, с когото вече си пишеш.
create or replace function public.ime_na_profil(p_id uuid)
returns text
language sql
stable
security definer
set search_path to 'public'
as $function$
  select p.name
    from public.profiles p
   where p.id = p_id
     and auth.uid() is not null
     and (
       p_id = auth.uid()
       or public.is_admin()
       or public.ima_aktiven_abonament(auth.uid())
       or exists (
         select 1 from public.messages m
          where (m.from_user_id = auth.uid() and m.to_user_id = p_id)
             or (m.from_user_id = p_id and m.to_user_id = auth.uid())
       )
     );
$function$;
revoke execute on function public.ime_na_profil(uuid) from public, anon;
grant execute on function public.ime_na_profil(uuid) to authenticated;

-- 3) Анонимният ключ четеше колоната name на всички профили директно
--    (политиката „Anon reads public profile columns“). Кодът не я ползва.
--    Политиката остава, правото върху колоната се прибира.
revoke select (name) on public.profiles from anon;
