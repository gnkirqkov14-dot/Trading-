/**
 * „Отзиви от потребители“ показва и отзивите само със звезди (без
 * изречение), по желание на собственика. По един отзив на човек (последния),
 * за да не се трупат повторни оценки от един и същ профил. Средната оценка
 * и броят също са по един на човек.
 */
create or replace function public.otzivi_publichni(p_limit int default 12)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with posledni as (
    select distinct on (user_id) *
      from public.otzivi
     where not skrit and user_id is not null
     order by user_id, created_at desc
  )
  select jsonb_build_object(
    'sredno', (select round(avg(zvezdi)::numeric, 1) from posledni),
    'broy', (select count(*) from posledni),
    'otzivi', coalesce((
      select jsonb_agg(jsonb_build_object(
               'ime', coalesce(o.ime, 'Потребител'),
               'zvezdi', o.zvezdi,
               'tekst', o.tekst,
               'cel', o.cel,
               'data', o.created_at
             ) order by o.created_at desc)
        from (
          select * from posledni
           where zvezdi >= 4
           order by created_at desc
           limit least(greatest(coalesce(p_limit, 12), 1), 100)
        ) o
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.otzivi_publichni(int) from public;
grant execute on function public.otzivi_publichni(int) to anon, authenticated;
