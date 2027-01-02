/**
 * Дали влезлият потребител вече е оставил отзив — за поканата „Остави
 * отзив“ след една минута (components/otzivi/otziv-pokana.tsx). Връща само
 * да/не за самия него; гост получава false.
 */
create or replace function public.imam_otziv()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.otzivi where user_id = (select auth.uid())
  );
$$;

revoke all on function public.imam_otziv() from public;
grant execute on function public.imam_otziv() to authenticated;
