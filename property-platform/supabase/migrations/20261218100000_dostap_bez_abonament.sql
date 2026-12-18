-- 18.12.2026: плащанията са спрени (решение на собственика) и сайтът се връща
-- към стария начин: всеки влязъл потребител вижда обявите изцяло (снимки,
-- описание, адрес, телефон, име, писане на собственика), без абонамент.
--
-- Всички проверки в базата (obyava_kontakti, obyava_telefon, ime_na_profil,
-- проверката на съобщенията) минават през тази функция, затова се сменя само
-- тя. Сега значи „има достъп“: влязъл ли е.
--
-- За да се върне абонаментът: пусни отново тялото от
-- 20261206135518_stripe_abonament.sql (exists ... subscriptions ...).
create or replace function public.ima_aktiven_abonament(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null;
$$;
revoke execute on function public.ima_aktiven_abonament(uuid)
  from public, anon, authenticated;
