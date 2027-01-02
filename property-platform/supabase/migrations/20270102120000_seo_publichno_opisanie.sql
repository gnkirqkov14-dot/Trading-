-- 02.01.2027 (готово на 21.12.2026): SEO. Google вижда сайта без вход. Досега страницата на обява
-- без вход показваше само заглавие, цена, град и първата снимка, без
-- описание, и Google броеше хиляди почти празни страници.
--
-- Решение на собственика: описанието и всички снимки се виждат без вход;
-- адресът, картата, телефонът и името остават след регистрация. Обявите,
-- внесени от imot.bg (source_url не е null), не се показват в Google
-- (noindex + извън sitemap-а), защото са копие на оригинала там.
--
-- Нищо не се трие и не се сменя: само две нови функции.

-- Публичната част на една обява: описанието и дали е внесена отвън.
-- Само активни и изтекли обяви (като obyava_kontakti).
create or replace function public.obyava_publichno(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'description', l.description,
    'vnesena', l.source_url is not null
  )
  from public.listings l
  where l.id = p_id and l.status in ('active', 'expired');
$$;
revoke execute on function public.obyava_publichno(uuid) from public;
grant execute on function public.obyava_publichno(uuid) to anon, authenticated;

-- Обявите за sitemap-а: активните, без внесените от imot.bg.
create or replace function public.obyavi_za_sitemap()
returns table (id uuid, city_id uuid, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.city_id, l.updated_at
  from public.listings l
  where l.status = 'active' and l.source_url is null
  order by l.id;
$$;
revoke execute on function public.obyavi_za_sitemap() from public;
grant execute on function public.obyavi_za_sitemap() to anon, authenticated;
