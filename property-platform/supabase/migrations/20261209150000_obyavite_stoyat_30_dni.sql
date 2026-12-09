-- Обявите на хората стоят 30 дни без потвърждение (досега 14).
-- Почти 4 от 10 обяви падаха, защото собственикът не е натиснал бутона
-- навреме. Новият ред: ден 23 - писмо, ден 30 - скрива се ("Неактуална"),
-- ден 37 - архив.

create or replace function public.process_listing_reminders(p_secret text)
returns table(listing_id uuid, owner_email text, owner_name text, listing_title text, stage smallint)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_sega timestamptz := now();
  v_pauza interval := interval '6 days 12 hours';
begin
  if p_secret is null or not exists (
    select 1 from private.settings s
    where s.key = 'reminders_secret' and length(s.value) >= 32 and s.value = p_secret
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Отзад напред: обява, преместена в това пускане, не се хваща от
  -- следващата стъпка.
  return query
    update public.listings l
    set reminder_count = 3, status = 'archived', last_reminder_at = v_sega
    from auth.users u, public.profiles p
    where l.user_id = u.id and l.user_id = p.id
      and not p.is_admin
      and l.developer_id is null
      and l.status in ('active', 'expired') and l.reminder_count = 2
      and l.last_confirmed_at <= v_sega - interval '37 days'
      and (l.last_reminder_at is null or l.last_reminder_at <= v_sega - v_pauza)
    returning l.id, u.email::text, p.name, l.title, 3::smallint;

  return query
    update public.listings l
    set reminder_count = 2, status = 'expired', last_reminder_at = v_sega
    from auth.users u, public.profiles p
    where l.user_id = u.id and l.user_id = p.id
      and not p.is_admin
      and l.developer_id is null
      and l.status in ('active', 'expired') and l.reminder_count = 1
      and l.last_confirmed_at <= v_sega - interval '30 days'
      and (l.last_reminder_at is null or l.last_reminder_at <= v_sega - v_pauza)
    returning l.id, u.email::text, p.name, l.title, 2::smallint;

  return query
    update public.listings l
    set reminder_count = 1, last_reminder_at = v_sega
    from auth.users u, public.profiles p
    where l.user_id = u.id and l.user_id = p.id
      and not p.is_admin
      and l.developer_id is null
      and l.status = 'active' and l.reminder_count = 0
      and l.last_confirmed_at <= v_sega - interval '23 days'
    returning l.id, u.email::text, p.name, l.title, 1::smallint;
end;
$function$;

-- Скритите по старото правило, които по новото още имат време, се връщат.
-- Архивираните не се пипат. Писмото ще дойде наново на ден 23.
update public.listings l
set status = 'active', reminder_count = 0, last_reminder_at = null
from public.profiles p
where p.id = l.user_id and not p.is_admin
  and l.developer_id is null
  and l.status = 'expired' and l.reminder_count = 2
  and l.last_confirmed_at > now() - interval '30 days';

-- Получилите първото писмо по старото правило (ден 7) започват отначало,
-- за да получат предупреждение седмица преди скриването.
update public.listings l
set reminder_count = 0, last_reminder_at = null
from public.profiles p
where p.id = l.user_id and not p.is_admin
  and l.developer_id is null
  and l.status = 'active' and l.reminder_count = 1
  and l.last_confirmed_at > now() - interval '23 days';
