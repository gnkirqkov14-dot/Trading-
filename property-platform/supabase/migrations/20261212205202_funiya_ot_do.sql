-- Филтър по дати за „Път към абонамента“: същото като admin_funiya, но
-- с край на периода (p_do, без него = до сега). Старата admin_funiya(p_ot)
-- остава непокътната, за да работи сайтът и докато новият код се качва.

create or replace function public.admin_funiya_period(p_ot timestamptz, p_do timestamptz default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  nachalo timestamptz;
  v_do timestamptz := coalesce(p_do, 'infinity'::timestamptz);
  rez jsonb;
begin
  if not exists (select 1 from public.profiles me where me.id = auth.uid() and me.is_admin) then
    raise exception 'not authorized';
  end if;

  select coalesce(min(koga), now()) into nachalo from public.abonament_stapki;

  with izkl as (
    select id user_id from public.profiles where is_admin
    union select user_id from public.funiya_izklyucheni
  ),
  -- Браузъри, в които е бил влязъл изключен профил.
  izkl_br as (
    select distinct s.posetitel from public.abonament_stapki s
     where s.posetitel is not null and s.user_id in (select user_id from izkl)
  ),
  novi as (
    select s.stapka,
           coalesce(s.posetitel, 'u:' || s.user_id::text, 'c:' || s.checkout_session_id) chovek,
           s.koga
      from public.abonament_stapki s
     where s.koga >= p_ot and s.koga < v_do
       and (s.user_id is null or s.user_id not in (select user_id from izkl))
       and (s.posetitel is null or s.posetitel not in (select posetitel from izkl_br))
  ),
  stari as (
    select 'otvori_abonament' stapka, v.posetitel chovek, v.zapochna koga
      from public.poseshteniya v
     where v.pat = '/abonament' and v.zapochna >= p_ot and v.zapochna < least(nachalo, v_do)
    union all
    select 'natisna_plati', 'u:' || g.user_id::text, g.koga
      from public.abonament_saglasie g
     where g.koga >= p_ot and g.koga < least(nachalo, v_do)
       and g.user_id not in (select user_id from izkl)
    union all
    select 'platil', 'u:' || b.user_id::text, b.created_at
      from public.subscriptions b
     where b.stripe_subscription_id is not null
       and b.created_at >= p_ot and b.created_at < least(nachalo, v_do)
       and b.user_id not in (select user_id from izkl)
  ),
  vsichki as (
    select stapka, chovek, koga, false star from novi
    union all select stapka, chovek, koga, true from stari
  )
  select jsonb_build_object(
    'nachalo', nachalo,
    'stapki', (select coalesce(jsonb_object_agg(stapka, hora), '{}') from (
        select stapka, count(distinct chovek) hora from vsichki group by stapka) t),
    'dni', (select coalesce(jsonb_agg(d order by d.den desc), '[]') from (
        select den, jsonb_object_agg(stapka, hora) stapki, bool_or(star) star
          from (select (koga at time zone 'Europe/Sofia')::date den, stapka,
                       count(distinct chovek) hora, bool_or(star) star
                  from vsichki group by 1, 2) x
         group by den) d)
  ) into rez;
  return rez;
end;
$$;

revoke execute on function public.admin_funiya_period(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_funiya_period(timestamptz, timestamptz) to authenticated;
